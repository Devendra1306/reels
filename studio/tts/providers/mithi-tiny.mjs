export const MITHI_MODEL_REVISION = 'Oomni/mithi-tiny@main';

export function getMithiConfig() {
  return {
    baseUrl: (process.env.MITHI_TTS_URL || 'http://127.0.0.1:8001').replace(/\/$/, ''),
    apiKey: (process.env.TTS_API_KEY || '').trim(),
    timeoutMs: Number(process.env.TTS_TIMEOUT_MS || 45000),
    maxAttempts: Number(process.env.TTS_MAX_ATTEMPTS || 3)
  };
}

export async function checkMithiHealth() {
  const cfg = getMithiConfig();
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(`${cfg.baseUrl}/health`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return { ok: false, ready: false, status: res.status, baseUrl: cfg.baseUrl };
    const data = await res.json();
    return { ...data, baseUrl: cfg.baseUrl };
  } catch (err) {
    return { ok: false, ready: false, error: err.message, baseUrl: cfg.baseUrl };
  }
}

export async function synthesizeWithMithi({ text, lang = 'te', voice = 'satvik', gap = 0.15, seed = 0, signal = null }) {
  if (voice !== 'satvik') {
    throw new Error(`Narrator locked to "satvik" (male). Requested "${voice}" rejected.`);
  }
  const cfg = getMithiConfig();
  let lastErr;

  for (let attempt = 1; attempt <= cfg.maxAttempts; attempt++) {
    if (signal?.aborted) throw new Error('TTS request cancelled');
    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => ctrl.abort(), cfg.timeoutMs);

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (cfg.apiKey) headers['x-tts-api-key'] = cfg.apiKey;

      const t0 = Date.now();
      const res = await fetch(`${cfg.baseUrl}/generate`, {
        method: 'POST',
        headers,
        signal: ctrl.signal,
        body: JSON.stringify({ text, lang, voice: 'satvik', gap, seed })
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Mithi TTS HTTP ${res.status}: ${errBody.slice(0, 200)}`);
      }
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('audio/wav')) {
        throw new Error(`Mithi TTS unexpected content-type: ${ct}`);
      }

      const wavBuffer = Buffer.from(await res.arrayBuffer());
      if (wavBuffer.length < 2000 || wavBuffer.toString('ascii', 0, 4) !== 'RIFF') {
        throw new Error('Invalid WAV header returned by Mithi TTS');
      }

      return {
        wavBuffer,
        sampleRate: Number(res.headers.get('x-sample-rate') || 24000),
        durationSeconds: Number(res.headers.get('x-duration-seconds') || 0),
        generationTimeMs: Number(res.headers.get('x-generation-ms') || (Date.now() - t0)),
        provider: 'mithi-tiny',
        voice: 'satvik',
        language: lang
      };
    } catch (err) {
      lastErr = err;
      if (attempt < cfg.maxAttempts && !signal?.aborted) {
        await new Promise((r) => setTimeout(r, 600 * attempt));
      }
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
    }
  }

  throw lastErr || new Error('Mithi Tiny synthesis failed');
}
