import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from '../paths.mjs';
import { normalizeNarrationForMithi } from './text-normalizer.mjs';
import { probeAudioFile, detectAudioDefects } from './audio-utils.mjs';
import { synthesizeWithMithi, checkMithiHealth, MITHI_MODEL_REVISION } from './providers/mithi-tiny.mjs';
import { synthesizeWithEdgeTts } from './providers/edge-tts.mjs';

const TTS_CACHE_DIR = path.join(DATA_DIR, 'tts_cache');
try { fs.mkdirSync(TTS_CACHE_DIR, { recursive: true }); } catch {}

export function getTtsConfig() {
  return {
    provider: process.env.TTS_PROVIDER || 'mithi-tiny',
    language: process.env.TTS_LANGUAGE || 'te',
    voice: process.env.TTS_VOICE || 'satvik',
    autoFallback: String(process.env.TTS_AUTO_FALLBACK || 'false').toLowerCase() === 'true',
    gap: Number(process.env.TTS_SENTENCE_GAP || 0.15)
  };
}

export async function getTtsHealth() {
  const cfg = getTtsConfig();
  const mithi = await checkMithiHealth();
  return {
    provider: cfg.provider,
    voice: 'satvik',
    gender: 'male',
    language: 'te',
    sampleRate: 24000,
    device: mithi.device || process.env.TTS_DEVICE || 'cpu',
    ready: Boolean(mithi.ready),
    mithiService: mithi,
    autoFallback: cfg.autoFallback
  };
}

/**
 * Reusable Node.js TTS Gateway.
 * Always enforces Satvik (Telugu Male) for Mithi Tiny, validates audio, caches by SHA-256,
 * and measures exact duration via FFprobe.
 */
export async function generateVoice({
  provider = 'mithi-tiny',
  language = 'te',
  voice = 'satvik',
  text = '',
  tenglish = '',
  gap = 0.15,
  jobId = 'preview',
  sceneId = 'scene-01',
  outputPath,
  signal = null
}) {
  const cfg = getTtsConfig();
  const activeProvider = provider || cfg.provider;
  const activeLang = language || cfg.language || 'te';
  const activeVoice = activeProvider === 'mithi-tiny' ? 'satvik' : (voice || 'satvik');

  const normalizedText = normalizeNarrationForMithi({ narration_tts: text, narration_tenglish: tenglish });
  if (!normalizedText) {
    throw new Error('Empty narration text for TTS generation');
  }

  const cacheKey = crypto.createHash('sha256')
    .update(`${MITHI_MODEL_REVISION}|${activeProvider}|${activeVoice}|${activeLang}|${gap}|${normalizedText}`)
    .digest('hex')
    .slice(0, 20);
  const cachedWav = path.join(TTS_CACHE_DIR, `${cacheKey}.wav`);

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  if (activeProvider === 'mithi-tiny' && fs.existsSync(cachedWav)) {
    fs.copyFileSync(cachedWav, outputPath);
    const meta = await probeAudioFile(outputPath);
    return {
      success: true,
      cached: true,
      provider: 'mithi-tiny',
      voice: 'satvik',
      language: activeLang,
      normalizedText,
      outputPath,
      durationSeconds: meta.duration,
      sampleRate: meta.sampleRate,
      generationTimeMs: 0,
      jobId,
      sceneId
    };
  }

  const t0 = Date.now();
  try {
    const res = await synthesizeWithMithi({
      text: normalizedText,
      lang: activeLang,
      voice: 'satvik',
      gap,
      signal
    });
    fs.writeFileSync(outputPath, res.wavBuffer);
    try { fs.writeFileSync(cachedWav, res.wavBuffer); } catch {}

    const meta = await probeAudioFile(outputPath);
    const defects = await detectAudioDefects(outputPath);
    if (defects.silent) {
      throw new Error(`Generated audio is silent (mean ${defects.meanDb} dB)`);
    }

    return {
      success: true,
      cached: false,
      provider: 'mithi-tiny',
      voice: 'satvik',
      language: activeLang,
      normalizedText,
      outputPath,
      durationSeconds: meta.duration,
      sampleRate: meta.sampleRate,
      generationTimeMs: res.generationTimeMs || (Date.now() - t0),
      defects,
      jobId,
      sceneId
    };
  } catch (err) {
    if (!cfg.autoFallback) {
      throw new Error(`Mithi Tiny (Satvik) TTS failed and autoFallback is disabled: ${err.message}`);
    }
    const mp3Path = outputPath.replace(/\.wav$/i, '.mp3');
    await synthesizeWithEdgeTts({ text: normalizedText, voice: 'te-IN-MohanNeural', outputPath: mp3Path });
    const meta = await probeAudioFile(mp3Path);
    return {
      success: true,
      cached: false,
      provider: 'edge-tts',
      voice: 'te-IN-MohanNeural',
      language: 'te',
      normalizedText,
      outputPath: mp3Path,
      durationSeconds: meta.duration,
      sampleRate: meta.sampleRate,
      generationTimeMs: Date.now() - t0,
      jobId,
      sceneId
    };
  }
}
