import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GeminiGateway,
  RedisStateStore,
  loadGatewayConfig,
  validateGatewayConfig,
  classifyGeminiError,
  maskApiKey,
  sanitizeErrorMessage
} from '../gemini_gateway.mjs';
import { validateTenglishScript, validateResearchSchema } from '../gemini.mjs';

function makeConfig(overrides = {}) {
  const cfg = loadGatewayConfig({
    GEMINI_API_KEY_1: 'AQ.TEST_KEY_ONE_1111111111',
    GEMINI_API_KEY_2: 'AQ.TEST_KEY_TWO_2222222222',
    GEMINI_API_KEY_3: 'AQ.TEST_KEY_THREE_3333333',
    GEMINI_API_KEY_4: 'AQ.TEST_KEY_FOUR_44444444',
    GEMINI_PROJECT_1: 'proj_a',
    GEMINI_PROJECT_2: 'proj_b',
    GEMINI_PROJECT_3: 'proj_c',
    GEMINI_PROJECT_4: 'proj_d',
    GEMINI_RPM_LIMIT: '20',
    GEMINI_CB_FAILURE_THRESHOLD: '3',
    GEMINI_CB_INITIAL_COOLDOWN_MS: '50',
    GEMINI_BASE_BACKOFF_MS: '5'
  });
  return { ...cfg, ...overrides };
}

test('1. Equal-capacity Weighted Round Robin distributes fairly across 4 keys', async () => {
  const counts = {};
  const gw = new GeminiGateway({
    config: makeConfig(),
    clientFactory: async (apiKey, cred) => ({
      models: {
        generateContent: async () => {
          counts[cred.id] = (counts[cred.id] || 0) + 1;
          return { text: '{"ok":true}', usageMetadata: { totalTokenCount: 50 } };
        }
      }
    })
  });
  for (let i = 0; i < 8; i++) {
    await gw.execute({ taskType: 'classification', contents: `req ${i}` });
  }
  assert.deepEqual(counts, { key_1: 2, key_2: 2, key_3: 2, key_4: 2 });
});

test('2. Adaptive workload selection favors healthy lower-latency credential', async () => {
  let now = 1000;
  const gw = new GeminiGateway({ config: makeConfig(), nowFn: () => now });
  gw.credState.get('key_1').avgLatencyMs = 7000;
  gw.credState.get('key_2').avgLatencyMs = 6500;
  gw.credState.get('key_3').avgLatencyMs = 6000;
  gw.credState.get('key_4').avgLatencyMs = 120;
  const chosen = await gw.selectCredential({ model: 'gemini-3.5-flash-lite' });
  assert.equal(chosen.id, 'key_4');
});

test('3. Shared project quota exhaustion routes away from exhausted project', async () => {
  const cfg = makeConfig();
  cfg.credentials[0].projectId = 'shared_proj';
  cfg.credentials[1].projectId = 'shared_proj';
  cfg.quotas.rpmPerProject = 1;

  const used = [];
  const gw = new GeminiGateway({
    config: cfg,
    clientFactory: async (_k, cred) => ({
      models: {
        generateContent: async () => {
          used.push(cred.projectId);
          return { text: '{}', usageMetadata: { totalTokenCount: 10 } };
        }
      }
    })
  });
  await gw.execute({ contents: '1' });
  await gw.execute({ contents: '2' });
  await gw.execute({ contents: '3' });
  assert.equal(used.filter((p) => p === 'shared_proj').length, 1);
});

test('4. HTTP 429 handling parses retryDelay, cools down group, and fails over', async () => {
  let calls = 0;
  const gw = new GeminiGateway({
    config: makeConfig(),
    clientFactory: async (_k, cred) => ({
      models: {
        generateContent: async () => {
          calls++;
          if (cred.id === 'key_1') {
            throw new Error('{"error":{"code":429,"message":"RESOURCE_EXHAUSTED. Please retry in 15s"}}');
          }
          return { text: '{"ok":1}', usageMetadata: { totalTokenCount: 20 } };
        }
      }
    })
  });
  const res = await gw.execute({ contents: 'test' });
  assert.notEqual(res.credentialId, 'key_1');
  assert.equal(gw.credState.get('key_1').circuitState, 'OPEN');
  assert.ok(calls >= 2);
});

test('5. Transient 503 failure retries within bounded budget and succeeds', async () => {
  let attempts = 0;
  const gw = new GeminiGateway({
    config: makeConfig(),
    clientFactory: async () => ({
      models: {
        generateContent: async () => {
          attempts++;
          if (attempts < 3) throw new Error('503 UNAVAILABLE high demand');
          return { text: '{"ok":true}', usageMetadata: { totalTokenCount: 30 } };
        }
      }
    })
  });
  const res = await gw.execute({ contents: 'retry test' });
  assert.equal(res.attempt, 3);
  assert.equal(attempts, 3);
});

test('6. Invalid API credentials (401/403) mark key unauthorized without repeat auth retries', async () => {
  let key1Calls = 0;
  const gw = new GeminiGateway({
    config: makeConfig(),
    clientFactory: async (_k, cred) => ({
      models: {
        generateContent: async () => {
          if (cred.id === 'key_1') {
            key1Calls++;
            throw new Error('401 API_KEY_INVALID');
          }
          return { text: '{"ok":true}', usageMetadata: { totalTokenCount: 15 } };
        }
      }
    })
  });
  await gw.execute({ contents: 'a' });
  await gw.execute({ contents: 'b' });
  assert.equal(key1Calls, 1);
  assert.equal(gw.credState.get('key_1').unauthorized, true);
});

test('7. All APIs unavailable throws sanitized error without leaking keys', async () => {
  const gw = new GeminiGateway({
    config: makeConfig(),
    clientFactory: async (apiKey) => ({
      models: {
        generateContent: async () => {
          throw new Error(`503 failed for ${apiKey}`);
        }
      }
    })
  });
  await assert.rejects(() => gw.execute({ contents: 'fail' }), (err) => {
    assert.ok(!err.message.includes('TEST_KEY_ONE'));
    return true;
  });
});

test('8. Circuit breaker transitions CLOSED -> OPEN -> HALF_OPEN -> CLOSED', async () => {
  let now = 10000;
  const gw = new GeminiGateway({ config: makeConfig(), nowFn: () => now });
  const st = gw.credState.get('key_1');
  const cls = classifyGeminiError(new Error('503 UNAVAILABLE'));

  gw._onFailure(st, cls, '503');
  gw._onFailure(st, cls, '503');
  assert.equal(st.circuitState, 'CLOSED');
  gw._onFailure(st, cls, '503');
  assert.equal(st.circuitState, 'OPEN');

  now += 60;
  gw._refreshCircuit(st, now);
  assert.equal(st.circuitState, 'HALF_OPEN');

  gw._onSuccess(st, 100, { totalTokenCount: 40 });
  assert.equal(st.circuitState, 'CLOSED');
  assert.equal(st.consecutiveFailures, 0);
});

test('9. Duplicate request prevention coalesces identical in-flight idempotencyKey', async () => {
  let execCount = 0;
  const gw = new GeminiGateway({
    config: makeConfig(),
    clientFactory: async () => ({
      models: {
        generateContent: async () => {
          execCount++;
          await new Promise((r) => setTimeout(r, 30));
          return { text: '{"ok":true}', usageMetadata: { totalTokenCount: 25 } };
        }
      }
    })
  });
  const [r1, r2] = await Promise.all([
    gw.execute({ idempotencyKey: 'same_topic_1', contents: 'x' }),
    gw.execute({ idempotencyKey: 'same_topic_1', contents: 'x' })
  ]);
  assert.equal(execCount, 1);
  assert.equal(r1.response.text, r2.response.text);
});

test('10. RedisStateStore executes atomic Lua quota checks', async () => {
  let calls = 0;
  const mockRedis = {
    eval: async (_lua, _keys, _args) => {
      calls++;
      return calls === 1 ? [1, 'ok', 1, 500, 1, 0] : [0, 'rpm_exhausted', 1, 500, 1, 0];
    },
    mGet: async () => ['1', '500', '1', '0']
  };
  const store = new RedisStateStore(mockRedis);
  const first = await store.tryAcquireQuota('proj_a:m', { rpmPerProject: 1, tpmPerProject: 10000, rpdPerProject: 100, groundingRpmPerProject: 5 });
  const second = await store.tryAcquireQuota('proj_a:m', { rpmPerProject: 1, tpmPerProject: 10000, rpdPerProject: 100, groundingRpmPerProject: 5 });
  assert.equal(first.allowed, true);
  assert.equal(second.allowed, false);
  assert.equal(second.reason, 'rpm_exhausted');
});

test('11. HTTP 400 malformed request does not burn retry budget', async () => {
  let calls = 0;
  const gw = new GeminiGateway({
    config: makeConfig(),
    clientFactory: async () => ({
      models: {
        generateContent: async () => {
          calls++;
          throw new Error('400 INVALID_ARGUMENT bad schema');
        }
      }
    })
  });
  await assert.rejects(() => gw.execute({ contents: 'bad' }));
  assert.equal(calls, 1);
});

test('12. Retry budget strictly caps at 3 attempts', async () => {
  let calls = 0;
  const gw = new GeminiGateway({
    config: makeConfig(),
    clientFactory: async () => ({
      models: {
        generateContent: async () => {
          calls++;
          throw new Error('500 INTERNAL');
        }
      }
    })
  });
  await assert.rejects(() => gw.execute({ contents: 'always fail' }));
  assert.equal(calls, 3);
});

test('13. Script & Research schema validators reject Telugu Unicode and generic filler', () => {
  const badUnicode = validateTenglishScript({
    directAnswer: 'Valid direct answer here.',
    scenes: Array.from({ length: 6 }, (_, i) => ({
      narrationTenglish: i === 0 ? 'తెలుగు టెక్స్ట్ ఉండకూడదు' : `Valid Tenglish scene narration ${i} with real info.`,
      captionTenglish: `Valid Tenglish caption ${i}`,
      informationDelivered: `Fact ${i}`
    }))
  });
  assert.equal(badUnicode.passed, false);

  const badFiller = validateTenglishScript({
    directAnswer: 'Valid direct answer here.',
    scenes: Array.from({ length: 6 }, (_, i) => ({
      narrationTenglish: i === 0 ? 'Ee vishayam gurinchi meeku telusaa?' : `Valid Tenglish scene narration ${i} with real info.`,
      captionTenglish: `Valid Tenglish caption ${i}`,
      informationDelivered: `Fact ${i}`
    }))
  });
  assert.equal(badFiller.passed, false);

  assert.equal(validateResearchSchema({ mainQuestion: 'Why does this happen?', directAnswer: 'Because of physics.', facts: [{ id: 'F1' }] }).passed, true);
});

test('14. Secret leakage prevention masks keys in status and sanitized errors', () => {
  const key = 'AQ.FAKE_SAMPLE_KEY_FOR_MASKING_TEST_9999';
  assert.ok(!maskApiKey(key).includes('FAKE_SAMPLE'));
  const sanitized = sanitizeErrorMessage(`Failed with ${key}`, [key]);
  assert.ok(!sanitized.includes(key));

  const gw = new GeminiGateway({ config: makeConfig() });
  const statusStr = JSON.stringify(gw.getStatus());
  assert.ok(!statusStr.includes('TEST_KEY_ONE'));
  assert.equal(validateGatewayConfig(makeConfig()).valid, true);
});
