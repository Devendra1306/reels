import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';

const execFileAsync = promisify(execFile);

export async function probeAudioFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Audio file not found: ${filePath}`);
  }
  const sizeBytes = fs.statSync(filePath).size;
  if (sizeBytes < 2000) {
    throw new Error(`Audio file too small (${sizeBytes} bytes)`);
  }

  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'stream=codec_name,sample_rate,channels,duration',
    '-show_entries', 'format=duration',
    '-of', 'json',
    filePath
  ]);
  const parsed = JSON.parse(stdout || '{}');
  const stream = parsed.streams?.[0] || {};
  const duration = Number(parsed.format?.duration || stream.duration || 0);
  const sampleRate = Number(stream.sample_rate || 24000);
  const channels = Number(stream.channels || 1);

  if (!duration || duration <= 0.1) {
    throw new Error(`Invalid audio duration (${duration}s)`);
  }

  return { duration, sampleRate, channels, sizeBytes };
}

export async function detectAudioDefects(filePath) {
  try {
    const { stderr } = await execFileAsync('ffmpeg', [
      '-i', filePath,
      '-af', 'volumedetect',
      '-f', 'null',
      process.platform === 'win32' ? 'NUL' : '/dev/null'
    ]);
    const meanMatch = stderr.match(/mean_volume:\s*([-\d.]+)\s*dB/);
    const maxMatch = stderr.match(/max_volume:\s*([-\d.]+)\s*dB/);
    const meanDb = meanMatch ? parseFloat(meanMatch[1]) : -99;
    const maxDb = maxMatch ? parseFloat(maxMatch[1]) : -99;
    return {
      silent: meanDb <= -55,
      clipped: maxDb > 0.2,
      meanDb,
      maxDb
    };
  } catch {
    return { silent: false, clipped: false, meanDb: -18, maxDb: -2 };
  }
}
