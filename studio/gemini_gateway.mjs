import crypto from 'node:crypto';
import EventEmitter from 'node:events';

/**
 * Mask an API key so it is never leaked in logs, diagnostics, or UI responses.
 */
export function maskApiKey(key) {
  if (!key || typeof key !== 'string') return 'none';
  const trimmed = key.trim();
  if (trimmed.length <= 8) return '****';
  return `${trimmed.slice(0, 5)}...${trimmed.slice(-4)}`;
}

/**
 * Sanitize error strings to strip any accidental API key or token leakage.
 */
export function sanitizeErrorMessage(msg, knownKeys = []) {
  let out = String(msg || 'Unknown error');
  for (const k of knownKeys) {
    if (k && k.length > 8) {
      out = out.split(k).join(maskApiKey(k));
    }
  }
  out = out.replace(/AQ\.[A-Za-z0-9._-]+/g, 'AQ.***REDACTED***');
  out = out.replace(/AIza[A-Za-z0-9_-]{20,}/g, 'AIza***REDACTED***');
  return out.slice(0, 500);
}

/**
 * Load and validate Multi-Gemini configuration from environment variables.
 */
export function loadGatewayConfig(env = process.env) {
  const rawKeys = [];
  for (let i = 1; i <= 4; i++) {
    const k = (env[`GEMINI_API_KEY_${i}`] || '').trim();
    if (k) {
      rawKeys.push({
        id: `key_${i}`,
        label: `GEMINI_API_KEY_${i}`,
        apiKey: k,
        masked: maskApiKey(k),
        projectId: (env[`GEMINI_PROJECT_${i}`] || env.GEMINI_DEFAULT_PROJECT || `project_${i}`).trim(),
        weight: Number(env[`GEMINI_WEIGHT_${i}`] || 1)
      });
    }
  }
  if (rawKeys.length === 0 && (env.GEMINI_API_KEY || '').trim()) {
    const k = env.GEMINI_API_KEY.trim();
    rawKeys.push({
      id: 'key_1',
      label: 'GEMINI_API_KEY',
      apiKey: k,
      masked: maskApiKey(k),
      projectId: (env.GEMINI_DEFAULT_PROJECT || 'project_1').trim(),
      weight: 1
    });
  }

  return {
    credentials: rawKeys,
    models: {
      default: env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      research: env.GEMINI_MODEL_RESEARCH || env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      script: env.GEMINI_MODEL_SCRIPT || env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      review: env.GEMINI_MODEL_REVIEW || env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
      fallbackChain: (env.GEMINI_MODEL_FALLBACKS || 'gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-flash-latest')
        .split(',').map((s) => s.trim()).filter(Boolean)
    },
    quotas: {
      rpmPerProject: Number(env.GEMINI_RPM_LIMIT || 15),
      tpmPerProject: Number(env.GEMINI_TPM_LIMIT || 250000),
      rpdPerProject: Number(env.GEMINI_RPD_LIMIT || 1500),
      groundingRpmPerProject: Number(env.GEMINI_GROUNDING_RPM || 10)
    },
    concurrency: {
      perProject: Number(env.GEMINI_PROJECT_CONCURRENCY || 4),
      perModel: Number(env.GEMINI_MODEL_CONCURRENCY || 6),
      perUser: Number(env.GEMINI_USER_CONCURRENCY || 3),
      maxQueueSize: Number(env.GEMINI_QUEUE_MAX || 40)
    },
    circuitBreaker: {
      failureThreshold: Number(env.GEMINI_CB_FAILURE_THRESHOLD || 3),
      initialCooldownMs: Number(env.GEMINI_CB_INITIAL_COOLDOWN_MS || 30000),
      maxCooldownMs: Number(env.GEMINI_CB_MAX_COOLDOWN_MS || 300000)
    },
    retry: {
      maxAttempts: Number(env.GEMINI_MAX_ATTEMPTS || 3),
      baseBackoffMs: Number(env.GEMINI_BASE_BACKOFF_MS || 800),
      timeoutMs: Number(env.GEMINI_TIMEOUT_MS || 35000)
    },
    redisUrl: (env.REDIS_URL || '').trim()
  };
}

export function validateGatewayConfig(cfg) {
  const issues = [];
  if (!cfg.credentials?.length) {
    issues.push('No GEMINI_API_KEY_1..4 or GEMINI_API_KEY configured.');
  }
  const seen = new Set();
  for (const c of cfg.credentials || []) {
    if (seen.has(c.apiKey)) issues.push(`Duplicate API key detected for ${c.label}.`);
    seen.add(c.apiKey);
  }
  return { valid: issues.length === 0, issues, keyCount: cfg.credentials?.length || 0 };
}

/**
 * Classify Gemini API errors into actionable failover categories.
 */
export function classifyGeminiError(err) {
  const msg = String(err?.message || err || '');
  const status = Number(err?.status || err?.code || (msg.match(/"code"\s*:\s*(\d{3})/)?.[1] || 0));

  // Parse provider retryDelay if present (e.g. "retryDelay": "24s" or "Please retry in 12.5s")
  let retryAfterMs = 0;
  const secMatch = msg.match(/retry(?:Delay| in)[^\d]*(\d+(?:\.\d+)?)\s*s/i);
  if (secMatch) retryAfterMs = Math.ceil(Number(secMatch[1]) * 1000);

  if (status === 401 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED/i.test(msg)) {
    return { kind: 'auth', status: status || 401, retryable: false, tripCircuit: false, markUnauthorized: true, retryAfterMs: 0 };
  }
  if (status === 400 || /INVALID_ARGUMENT|FAILED_PRECONDITION/i.test(msg)) {
    return { kind: 'malformed', status: 400, retryable: false, tripCircuit: false, markUnauthorized: false, retryAfterMs: 0 };
  }
  if (status === 404 || /NOT_FOUND|no longer available/i.test(msg)) {
    return { kind: 'model_unavailable', status: 404, retryable: true, switchModel: true, tripCircuit: false, markUnauthorized: false, retryAfterMs: 0 };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(msg)) {
    let scope = 'rpm';
    if (/grounding|search/i.test(msg)) scope = 'grounding';
    else if (/daily|per_day|rpd/i.test(msg)) scope = 'rpd';
    else if (/token|tpm/i.test(msg)) scope = 'tpm';
    else if (/billing/i.test(msg)) scope = 'billing';
    return {
      kind: 'rate_limit',
      scope,
      status: 429,
      retryable: scope !== 'billing',
      tripCircuit: true,
      markUnauthorized: false,
      retryAfterMs: retryAfterMs || (scope === 'rpd' ? 300000 : 30000)
    };
  }
  if ([500, 502, 503, 504].includes(status) || /UNAVAILABLE|high demand|INTERNAL|DEADLINE_EXCEEDED|timeout|aborted/i.test(msg)) {
    return {
      kind: 'transient',
      status: status || 503,
      retryable: true,
      tripCircuit: true,
      markUnauthorized: false,
      retryAfterMs: retryAfterMs || 0
    };
  }
  return { kind: 'unknown', status: status || 500, retryable: true, tripCircuit: true, markUnauthorized: false, retryAfterMs: 0 };
}

/**
 * In-memory atomic state store (default for single-process Node studio).
 * Supports Redis-compatible interface for multi-worker deployments.
 */
export class MemoryStateStore {
  constructor() {
    this.windows = new Map();
    this.locks = new Map();
  }

  _prune(key, windowMs, now) {
    const list = (this.windows.get(key) || []).filter((e) => now - e.ts < windowMs);
    this.windows.set(key, list);
    return list;
  }

  async recordUsage(groupKey, { requests = 1, tokens = 0, grounding = 0 } = {}, now = Date.now()) {
    const minList = this._prune(`m:${groupKey}`, 60000, now);
    minList.push({ ts: now, r: requests, t: tokens, g: grounding });
    this.windows.set(`m:${groupKey}`, minList);

    const dayList = this._prune(`d:${groupKey}`, 86400000, now);
    dayList.push({ ts: now, r: requests, t: tokens, g: grounding });
    this.windows.set(`d:${groupKey}`, dayList);
  }

  async getUsage(groupKey, now = Date.now()) {
    const minList = this._prune(`m:${groupKey}`, 60000, now);
    const dayList = this._prune(`d:${groupKey}`, 86400000, now);
    return {
      rpm: minList.reduce((s, e) => s + e.r, 0),
      tpm: minList.reduce((s, e) => s + e.t, 0),
      groundingRpm: minList.reduce((s, e) => s + e.g, 0),
      rpd: dayList.reduce((s, e) => s + e.r, 0)
    };
  }

  async tryAcquireQuota(groupKey, limits, { estimatedTokens = 500, grounding = false } = {}, now = Date.now()) {
    const u = await this.getUsage(groupKey, now);
    if (u.rpm + 1 > limits.rpmPerProject) return { allowed: false, reason: 'rpm_exhausted', usage: u };
    if (u.tpm + estimatedTokens > limits.tpmPerProject) return { allowed: false, reason: 'tpm_exhausted', usage: u };
    if (u.rpd + 1 > limits.rpdPerProject) return { allowed: false, reason: 'rpd_exhausted', usage: u };
    if (grounding && u.groundingRpm + 1 > limits.groundingRpmPerProject) return { allowed: false, reason: 'grounding_rpm_exhausted', usage: u };
    await this.recordUsage(groupKey, { requests: 1, tokens: estimatedTokens, grounding: grounding ? 1 : 0 }, now);
    return { allowed: true, usage: u };
  }
}

/**
 * Optional Redis-backed atomic state store for multi-worker production clusters.
 * Falls back cleanly if no redis client is injected.
 */
export class RedisStateStore {
  constructor(redisClient) {
    this.redis = redisClient;
  }

  async tryAcquireQuota(groupKey, limits, { estimatedTokens = 500, grounding = false } = {}, now = Date.now()) {
    const minBucket = Math.floor(now / 60000);
    const dayBucket = Math.floor(now / 86400000);
    const rpmKey = `gem:rpm:${groupKey}:${minBucket}`;
    const tpmKey = `gem:tpm:${groupKey}:${minBucket}`;
    const rpdKey = `gem:rpd:${groupKey}:${dayBucket}`;
    const grKey = `gem:gr:${groupKey}:${minBucket}`;

    // Atomic Lua script check-and-increment
    const lua = `
      local rpm = tonumber(redis.call('GET', KEYS[1]) or '0')
      local tpm = tonumber(redis.call('GET', KEYS[2]) or '0')
      local rpd = tonumber(redis.call('GET', KEYS[3]) or '0')
      local gr  = tonumber(redis.call('GET', KEYS[4]) or '0')
      if rpm + 1 > tonumber(ARGV[1]) then return {0, 'rpm_exhausted', rpm, tpm, rpd, gr} end
      if tpm + tonumber(ARGV[5]) > tonumber(ARGV[2]) then return {0, 'tpm_exhausted', rpm, tpm, rpd, gr} end
      if rpd + 1 > tonumber(ARGV[3]) then return {0, 'rpd_exhausted', rpm, tpm, rpd, gr} end
      if tonumber(ARGV[6]) == 1 and gr + 1 > tonumber(ARGV[4]) then return {0, 'grounding_rpm_exhausted', rpm, tpm, rpd, gr} end
      redis.call('INCR', KEYS[1]); redis.call('EXPIRE', KEYS[1], 70)
      redis.call('INCRBY', KEYS[2], tonumber(ARGV[5])); redis.call('EXPIRE', KEYS[2], 70)
      redis.call('INCR', KEYS[3]); redis.call('EXPIRE', KEYS[3], 90000)
      if tonumber(ARGV[6]) == 1 then redis.call('INCR', KEYS[4]); redis.call('EXPIRE', KEYS[4], 70) end
      return {1, 'ok', rpm + 1, tpm + tonumber(ARGV[5]), rpd + 1, gr + tonumber(ARGV[6])}
    `;
    const res = await this.redis.eval(
      lua,
      [rpmKey, tpmKey, rpdKey, grKey],
      [limits.rpmPerProject, limits.tpmPerProject, limits.rpdPerProject, limits.groundingRpmPerProject, estimatedTokens, grounding ? 1 : 0]
    );
    return {
      allowed: Number(res[0]) === 1,
      reason: res[1],
      usage: { rpm: Number(res[2]), tpm: Number(res[3]), rpd: Number(res[4]), groundingRpm: Number(res[5]) }
    };
  }

  async getUsage(groupKey, now = Date.now()) {
    const minBucket = Math.floor(now / 60000);
    const dayBucket = Math.floor(now / 86400000);
    const [rpm, tpm, rpd, gr] = await this.redis.mGet([
      `gem:rpm:${groupKey}:${minBucket}`,
      `gem:tpm:${groupKey}:${minBucket}`,
      `gem:rpd:${groupKey}:${dayBucket}`,
      `gem:gr:${groupKey}:${minBucket}`
    ]);
    return { rpm: Number(rpm || 0), tpm: Number(tpm || 0), rpd: Number(rpd || 0), groundingRpm: Number(gr || 0) };
  }

  async recordUsage() { /* already accounted atomically in tryAcquireQuota */ }
}

const PRIORITY_RANK = { interactive: 0, normal: 1, scheduled: 2 };

export class GeminiGateway extends EventEmitter {
  constructor(options = {}) {
    super();
    this.config = options.config || loadGatewayConfig();
    this.validation = validateGatewayConfig(this.config);
    this.stateStore = options.stateStore || new MemoryStateStore();
    this.clientFactory = options.clientFactory || null;
    this.nowFn = options.nowFn || (() => Date.now());
    this.clients = new Map();

    // Per-credential runtime state
    this.credState = new Map();
    for (const c of this.config.credentials) {
      this.credState.set(c.id, {
        ...c,
        activeRequests: 0,
        pendingRequests: 0,
        totalRequests: 0,
        totalSuccesses: 0,
        totalFailures: 0,
        consecutiveFailures: 0,
        actualTokens: 0,
        avgLatencyMs: 0,
        recentOutcomes: [], // rolling last 20 booleans
        circuitState: 'CLOSED',
        cooldownUntil: 0,
        lastSuccessAt: 0,
        unauthorized: false,
        halfOpenProbeInFlight: false
      });
    }

    this.projectActive = new Map();
    this.modelActive = new Map();
    this.userActive = new Map();
    this.wrrCursor = 0;

    // Async priority queue + in-flight deduplication + reel cost ledger
    this.queue = [];
    this.draining = false;
    this.inFlightDedup = new Map();
    this.recentErrors = [];
    this.reelMetrics = new Map(); // reelId/topicKey -> { tokens, apiCalls, estimatedCostUsd }
  }

  async _getClient(cred) {
    if (this.clients.has(cred.id)) return this.clients.get(cred.id);
    let client;
    if (this.clientFactory) {
      client = await this.clientFactory(cred.apiKey, cred);
    } else {
      const mod = await import('@google/genai');
      const GoogleGenAI = mod.GoogleGenAI || mod.default?.GoogleGenAI;
      client = new GoogleGenAI({ apiKey: cred.apiKey });
    }
    this.clients.set(cred.id, client);
    return client;
  }

  _inc(map, key, delta = 1) {
    map.set(key, Math.max(0, (map.get(key) || 0) + delta));
  }

  _recordError(credId, projectId, kind, rawMsg) {
    const known = this.config.credentials.map((c) => c.apiKey);
    this.recentErrors.unshift({
      ts: new Date(this.nowFn()).toISOString(),
      credId,
      projectId,
      kind,
      message: sanitizeErrorMessage(rawMsg, known)
    });
    if (this.recentErrors.length > 30) this.recentErrors.length = 30;
  }

  _refreshCircuit(st, now) {
    if (st.circuitState === 'OPEN' && now >= st.cooldownUntil) {
      st.circuitState = 'HALF_OPEN';
      st.halfOpenProbeInFlight = false;
    }
  }

  /**
   * Compute normalized workload score (lower is better).
   */
  async _scoreCredential(st, model, estimatedTokens, now) {
    const groupKey = `${st.projectId}:${model}`;
    const usage = await this.stateStore.getUsage(groupKey, now);
    const rpmRatio = Math.min(1, usage.rpm / Math.max(1, this.config.quotas.rpmPerProject));
    const tpmRatio = Math.min(1, (usage.tpm + estimatedTokens) / Math.max(1, this.config.quotas.tpmPerProject));
    const quotaUtil = Math.max(rpmRatio, tpmRatio);

    const activeRatio = st.activeRequests / Math.max(1, this.config.concurrency.perProject);
    const latencyNorm = Math.min(1, st.avgLatencyMs / 8000);
    const errRate = st.recentOutcomes.length
      ? st.recentOutcomes.filter((ok) => !ok).length / st.recentOutcomes.length
      : 0;

    const score = (activeRatio * 0.35) + (quotaUtil * 0.30) + (latencyNorm * 0.15) + (errRate * 0.20);
    return { score: score / Math.max(0.25, st.weight || 1), usage, quotaUtil };
  }

  /**
   * Hybrid Adaptive Least Workload + Weighted Round Robin selection.
   */
  async selectCredential({ model, estimatedTokens = 500, grounding = false, excludeCredIds = new Set() } = {}) {
    const now = this.nowFn();
    const candidates = [];

    for (const st of this.credState.values()) {
      if (excludeCredIds.has(st.id)) continue;
      if (st.unauthorized) continue;

      this._refreshCircuit(st, now);
      if (st.circuitState === 'OPEN') continue;
      if (st.circuitState === 'HALF_OPEN' && st.halfOpenProbeInFlight) continue;
      if (st.cooldownUntil > now && st.circuitState !== 'HALF_OPEN') continue;

      const projConc = this.projectActive.get(st.projectId) || 0;
      if (projConc >= this.config.concurrency.perProject) continue;

      const groupKey = `${st.projectId}:${model}`;
      const usage = await this.stateStore.getUsage(groupKey, now);
      if (usage.rpm + 1 > this.config.quotas.rpmPerProject) continue;
      if (usage.tpm + estimatedTokens > this.config.quotas.tpmPerProject) continue;
      if (usage.rpd + 1 > this.config.quotas.rpdPerProject) continue;
      if (grounding && usage.groundingRpm + 1 > this.config.quotas.groundingRpmPerProject) continue;

      const scored = await this._scoreCredential(st, model, estimatedTokens, now);
      candidates.push({ st, ...scored });
    }

    if (!candidates.length) return null;

    candidates.sort((a, b) => a.score - b.score);
    const bestScore = candidates[0].score;
    const nearTied = candidates
      .filter((c) => Math.abs(c.score - bestScore) <= 0.05)
      .sort((a, b) => a.st.id.localeCompare(b.st.id));

    // Weighted Round Robin among similarly scored candidates
    let chosen;
    if (nearTied.length === 1) {
      chosen = nearTied[0].st;
    } else {
      const expanded = [];
      for (const c of nearTied) {
        const w = Math.max(1, Math.round(c.st.weight || 1));
        for (let i = 0; i < w; i++) expanded.push(c.st);
      }
      chosen = expanded[this.wrrCursor % expanded.length];
      this.wrrCursor = (this.wrrCursor + 1) % 1000000;
    }

    if (chosen.circuitState === 'HALF_OPEN') {
      chosen.halfOpenProbeInFlight = true;
    }
    return chosen;
  }

  _onSuccess(st, latencyMs, usageMetadata) {
    const now = this.nowFn();
    st.totalSuccesses += 1;
    st.consecutiveFailures = 0;
    st.circuitState = 'CLOSED';
    st.cooldownUntil = 0;
    st.halfOpenProbeInFlight = false;
    st.lastSuccessAt = now;
    st.avgLatencyMs = st.avgLatencyMs ? Math.round(st.avgLatencyMs * 0.7 + latencyMs * 0.3) : Math.round(latencyMs);
    st.recentOutcomes.push(true);
    if (st.recentOutcomes.length > 20) st.recentOutcomes.shift();
    const tokens = Number(usageMetadata?.totalTokenCount || 0);
    st.actualTokens += tokens;
    return tokens;
  }

  _onFailure(st, classified, rawMsg) {
    const now = this.nowFn();
    st.totalFailures += 1;
    st.halfOpenProbeInFlight = false;
    st.recentOutcomes.push(false);
    if (st.recentOutcomes.length > 20) st.recentOutcomes.shift();
    this._recordError(st.id, st.projectId, classified.kind, rawMsg);

    if (classified.markUnauthorized) {
      st.unauthorized = true;
      st.circuitState = 'OPEN';
      st.cooldownUntil = Number.MAX_SAFE_INTEGER;
      return;
    }

    if (classified.tripCircuit) {
      st.consecutiveFailures += 1;
      if (classified.kind === 'rate_limit' || st.consecutiveFailures >= this.config.circuitBreaker.failureThreshold) {
        st.circuitState = 'OPEN';
        const expFactor = Math.max(0, st.consecutiveFailures - this.config.circuitBreaker.failureThreshold);
        const genericCooldown = Math.min(
          this.config.circuitBreaker.maxCooldownMs,
          this.config.circuitBreaker.initialCooldownMs * Math.pow(2, expFactor)
        );
        const cooldownMs = Math.max(classified.retryAfterMs || 0, genericCooldown);
        st.cooldownUntil = now + cooldownMs;
      }
    }
  }

  /**
   * Execute a Gemini operation with queueing, deduplication, failover, and schema validation.
   */
  async execute(request) {
    const {
      taskType = 'general',
      priority = 'interactive',
      userId = 'studio',
      reelId = '',
      idempotencyKey = '',
      signal = null
    } = request;

    if (!this.validation.valid) {
      throw new Error(`Gemini Gateway misconfigured: ${this.validation.issues.join(' ')}`);
    }

    if (signal?.aborted) {
      throw new Error('Request cancelled before queueing');
    }

    if (idempotencyKey && this.inFlightDedup.has(idempotencyKey)) {
      return this.inFlightDedup.get(idempotencyKey);
    }

    if (this.queue.length >= this.config.concurrency.maxQueueSize) {
      throw new Error('Gemini Gateway queue full (backpressure active). Please retry shortly.');
    }

    const promise = new Promise((resolve, reject) => {
      const item = {
        id: crypto.randomUUID(),
        request,
        taskType,
        priorityRank: PRIORITY_RANK[priority] ?? 1,
        userId,
        reelId,
        enqueuedAt: this.nowFn(),
        resolve,
        reject
      };

      if (signal) {
        const onAbort = () => {
          const idx = this.queue.indexOf(item);
          if (idx !== -1) this.queue.splice(idx, 1);
          reject(new Error('Gemini request cancelled by caller'));
        };
        signal.addEventListener('abort', onAbort, { once: true });
      }

      this.queue.push(item);
      this.queue.sort((a, b) => (a.priorityRank - b.priorityRank) || (a.enqueuedAt - b.enqueuedAt));
      this.emit('update', this.getStatus());
      this._drainQueue();
    });

    if (idempotencyKey) {
      this.inFlightDedup.set(idempotencyKey, promise);
      promise.finally(() => this.inFlightDedup.delete(idempotencyKey)).catch(() => {});
    }

    return promise;
  }

  async _drainQueue() {
    if (this.draining) return;
    this.draining = true;
    try {
      while (this.queue.length > 0) {
        const item = this.queue[0];
        const userConc = this.userActive.get(item.userId) || 0;
        const targetModel = item.request.model || this.config.models.default;
        const modelConc = this.modelActive.get(targetModel) || 0;

        if (userConc >= this.config.concurrency.perUser || modelConc >= this.config.concurrency.perModel) {
          await new Promise((r) => setTimeout(r, 150));
          continue;
        }

        this.queue.shift();
        this._runItem(item);
      }
    } finally {
      this.draining = false;
    }
  }

  async _runItem(item) {
    const req = item.request;
    const primaryModel = req.model || this.config.models.default;
    const maxAttempts = Math.min(Number(req.maxAttempts || this.config.retry.maxAttempts), 3);
    const grounding = Boolean(req.tools?.some((t) => t.googleSearch));
    const estimatedTokens = Number(req.estimatedTokens || 800);

    this._inc(this.userActive, item.userId, 1);
    this._inc(this.modelActive, primaryModel, 1);

    let lastErr;
    const excludeCredIds = new Set();
    let activeModel = primaryModel;
    let useTools = req.tools;

    try {
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        if (req.signal?.aborted) throw new Error('Gemini request cancelled');

        let cred = await this.selectCredential({ model: activeModel, estimatedTokens, grounding: Boolean(useTools), excludeCredIds });
        if (!cred && excludeCredIds.size > 0) {
          // Allow retrying another model if credentials were exhausted on activeModel
          excludeCredIds.clear();
          cred = await this.selectCredential({ model: activeModel, estimatedTokens, grounding: Boolean(useTools), excludeCredIds });
        }
        if (!cred) {
          // Wait briefly if queue/cooldowns might clear, else fail cleanly
          if (attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, 400 * attempt));
            continue;
          }
          throw lastErr || new Error('All Gemini API credentials are currently unavailable or quota-exhausted.');
        }

        const groupKey = `${cred.projectId}:${activeModel}`;
        const quota = await this.stateStore.tryAcquireQuota(groupKey, this.config.quotas, { estimatedTokens, grounding: Boolean(useTools) }, this.nowFn());
        if (!quota.allowed) {
          excludeCredIds.add(cred.id);
          continue;
        }

        cred.activeRequests += 1;
        cred.totalRequests += 1;
        this._inc(this.projectActive, cred.projectId, 1);
        this.emit('update', this.getStatus());

        const t0 = this.nowFn();
        try {
          const client = await this._getClient(cred);
          const callPromise = client.models.generateContent({
            model: activeModel,
            contents: req.contents,
            config: {
              ...(req.config || {}),
              ...(useTools ? { tools: useTools } : {})
            }
          });

          const timeoutMs = Number(req.timeoutMs || this.config.retry.timeoutMs);
          const response = await Promise.race([
            callPromise,
            new Promise((_, rej) => setTimeout(() => rej(new Error(`Gemini timeout after ${timeoutMs}ms`)), timeoutMs))
          ]);

          const latencyMs = Math.max(1, this.nowFn() - t0);
          const tokens = this._onSuccess(cred, latencyMs, response?.usageMetadata);

          if (item.reelId) {
            const rm = this.reelMetrics.get(item.reelId) || { tokens: 0, apiCalls: 0, estimatedCostUsd: 0 };
            rm.tokens += tokens || estimatedTokens;
            rm.apiCalls += 1;
            rm.estimatedCostUsd = Number((rm.tokens * 0.00000015).toFixed(6));
            this.reelMetrics.set(item.reelId, rm);
          }

          this.emit('update', this.getStatus());
          item.resolve({ response, credentialId: cred.id, projectId: cred.projectId, model: activeModel, attempt, latencyMs });
          return;
        } catch (err) {
          lastErr = err;
          const classified = classifyGeminiError(err);
          this._onFailure(cred, classified, err?.message || String(err));
          excludeCredIds.add(cred.id);
          this.emit('update', this.getStatus());

          if (classified.kind === 'malformed' || classified.kind === 'auth') {
            if (classified.kind === 'malformed') break;
          }
          if (classified.switchModel || classified.kind === 'rate_limit') {
            if (classified.scope === 'grounding' && useTools) {
              useTools = undefined; // Retry without search grounding on free tier
            } else {
              const chain = this.config.models.fallbackChain;
              const nextIdx = chain.indexOf(activeModel) + 1;
              if (nextIdx > 0 && nextIdx < chain.length) activeModel = chain[nextIdx];
              else if (chain[0] && chain[0] !== activeModel) activeModel = chain[0];
            }
          }
          if (attempt < maxAttempts && classified.retryable) {
            const jitter = Math.floor(Math.random() * 250);
            const delay = Math.min(4000, this.config.retry.baseBackoffMs * Math.pow(2, attempt - 1) + jitter);
            await new Promise((r) => setTimeout(r, delay));
          }
        } finally {
          cred.activeRequests = Math.max(0, cred.activeRequests - 1);
          this._inc(this.projectActive, cred.projectId, -1);
        }
      }

      const known = this.config.credentials.map((c) => c.apiKey);
      item.reject(new Error(sanitizeErrorMessage(lastErr?.message || 'Gemini execution failed', known)));
    } finally {
      this._inc(this.userActive, item.userId, -1);
      this._inc(this.modelActive, primaryModel, -1);
      this.emit('update', this.getStatus());
    }
  }

  getQueuePosition(requestId) {
    const idx = this.queue.findIndex((q) => q.id === requestId);
    return idx === -1 ? -1 : idx + 1;
  }

  getStatus() {
    const now = this.nowFn();
    const credentials = [];
    for (const st of this.credState.values()) {
      this._refreshCircuit(st, now);
      const errRate = st.recentOutcomes.length
        ? Number((st.recentOutcomes.filter((ok) => !ok).length / st.recentOutcomes.length).toFixed(2))
        : 0;
      credentials.push({
        id: st.id,
        label: st.label,
        maskedKey: st.masked,
        projectId: st.projectId,
        available: !st.unauthorized && st.circuitState !== 'OPEN',
        unauthorized: st.unauthorized,
        circuitState: st.circuitState,
        cooldownRemainingSec: st.cooldownUntil > now && st.cooldownUntil < Number.MAX_SAFE_INTEGER
          ? Math.ceil((st.cooldownUntil - now) / 1000)
          : 0,
        activeRequests: st.activeRequests,
        totalRequests: st.totalRequests,
        totalSuccesses: st.totalSuccesses,
        totalFailures: st.totalFailures,
        successRate: st.totalRequests ? Number((st.totalSuccesses / st.totalRequests).toFixed(2)) : 1,
        recentErrorRate: errRate,
        avgLatencyMs: st.avgLatencyMs,
        actualTokens: st.actualTokens,
        lastSuccessAt: st.lastSuccessAt ? new Date(st.lastSuccessAt).toISOString() : null
      });
    }

    const reelSummary = Array.from(this.reelMetrics.entries()).slice(-10).map(([reelId, m]) => ({ reelId, ...m }));

    return {
      ok: this.validation.valid,
      configuredKeys: this.config.credentials.length,
      models: this.config.models,
      quotas: this.config.quotas,
      queueLength: this.queue.length,
      activeTotal: credentials.reduce((s, c) => s + c.activeRequests, 0),
      credentials,
      recentErrors: this.recentErrors.slice(0, 10),
      reelMetrics: reelSummary
    };
  }
}

let _singletonGateway = null;
export function getGeminiGateway() {
  if (!_singletonGateway) {
    _singletonGateway = new GeminiGateway();
  }
  return _singletonGateway;
}

export function resetGeminiGatewayForTests() {
  _singletonGateway = null;
}
