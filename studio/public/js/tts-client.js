/**
 * @manacontentbro Browser TTS Client
 * Supports both Server-side Mithi Tiny (POST /api/tts/generate) and
 * Browser ONNX Web Worker inference (Oomni/mithi-tiny-demo engine).
 */
export class MithiBrowserTTS {
  constructor({ modelBaseUrl = '/models/mithi-tiny/', workerUrl = '/js/mithi/worker.mjs' } = {}) {
    this.modelBaseUrl = modelBaseUrl;
    this.workerUrl = workerUrl;
    this.worker = null;
    this.ready = false;
    this.loading = false;
    this.reqId = 0;
  }

  init(onProgress) {
    if (this.ready) return Promise.resolve({ ready: true });
    if (this.initPromise) return this.initPromise;
    this.loading = true;
    this.worker = new Worker(this.workerUrl, { type: 'module' });

    this.initPromise = new Promise((resolve, reject) => {
      const onMsg = (e) => {
        const m = e.data;
        if (m.type === 'progress') {
          const pct = m.total ? Math.round((m.loaded / m.total) * 100) : 0;
          onProgress?.({ stage: m.stage, percent: pct, loaded: m.loaded, total: m.total });
        } else if (m.type === 'ready') {
          this.ready = true;
          this.loading = false;
          this.worker.removeEventListener('message', onMsg);
          resolve({ ready: true, seconds: m.seconds, threads: m.threads });
        } else if (m.type === 'error') {
          this.loading = false;
          this.worker.removeEventListener('message', onMsg);
          reject(new Error(m.message || 'Browser ONNX init failed'));
        }
      };
      this.worker.addEventListener('message', onMsg);
      this.worker.postMessage({ type: 'init', base: this.modelBaseUrl, threads: 2, frontend: true });
    });
    return this.initPromise;
  }

  async synthesizeSatvik(text, { onProgress } = {}) {
    await this.init(onProgress);
    const id = ++this.reqId;
    const chunks = [];
    const t0 = performance.now();

    return new Promise((resolve, reject) => {
      const onMsg = (e) => {
        const m = e.data;
        if (m.id !== id && m.type !== 'error') return;
        if (m.type === 'chunk' && m.audio) {
          chunks.push(m.audio);
        } else if (m.type === 'done') {
          this.worker.removeEventListener('message', onMsg);
          const totalLen = chunks.reduce((s, c) => s + c.length, 0);
          const merged = new Float32Array(totalLen);
          let off = 0;
          for (const c of chunks) { merged.set(c, off); off += c.length; }
          const wavBlob = encodeWav24k(merged);
          resolve({
            blob: wavBlob,
            url: URL.createObjectURL(wavBlob),
            durationSeconds: Number((totalLen / 24000).toFixed(2)),
            generationTimeMs: Math.round(performance.now() - t0),
            sampleRate: 24000,
            voice: 'satvik',
            language: 'te'
          });
        } else if (m.type === 'error') {
          this.worker.removeEventListener('message', onMsg);
          reject(new Error(m.message || 'Browser synthesis failed'));
        }
      };
      this.worker.addEventListener('message', onMsg);
      this.worker.postMessage({ type: 'synth', id, text, lang: 'te', voice: 'satvik', opts: {} });
    });
  }
}

export function encodeWav24k(samples) {
  const sr = 24000;
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF');
  v.setUint32(4, 36 + samples.length * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}
