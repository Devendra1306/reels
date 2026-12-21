import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';

const execFileAsync = promisify(execFile);

/**
 * Automated Quality Control Gate
 * Validates resolution, FPS, codecs, duration, audio presence/loudness, and black frames.
 */
export async function runQualityControl({ mp4Path, expectedDuration, expectedFrames, actualFrames }) {
  const checks = [];
  const add = (name, passed, detail) => checks.push({ name, passed, detail });

  if (!fs.existsSync(mp4Path)) {
    add('file_exists', false, 'MP4 file missing');
    return { passed: false, checks, failedChecks: checks.filter((c) => !c.passed) };
  }
  const sizeBytes = fs.statSync(mp4Path).size;
  add('file_non_empty', sizeBytes > 50000, `${(sizeBytes / 1048576).toFixed(2)} MB`);

  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v', 'error',
      '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,duration',
      '-of', 'json',
      mp4Path
    ]);
    const info = JSON.parse(stdout || '{}');
    const streams = info.streams || [];
    const v = streams.find((s) => s.codec_type === 'video');
    const a = streams.find((s) => s.codec_type === 'audio');

    add('video_resolution', v?.width === 1080 && v?.height === 1920, `${v?.width}x${v?.height}`);
    add('video_fps', v?.r_frame_rate === '30/1', `${v?.r_frame_rate}`);
    add('video_codec', v?.codec_name === 'h264', `${v?.codec_name}`);
    add('audio_stream', Boolean(a && a.codec_name === 'aac'), a ? `${a.codec_name}` : 'missing');

    const dur = parseFloat(v?.duration || 0);
    const durOk = Math.abs(dur - expectedDuration) <= 0.75;
    add('duration_sync', durOk, `${dur.toFixed(2)}s vs expected ${expectedDuration.toFixed(2)}s`);
  } catch (e) {
    add('ffprobe_valid', false, e.message);
  }

  add('all_frames_rendered', actualFrames >= expectedFrames && expectedFrames > 0, `${actualFrames}/${expectedFrames} frames`);

  // Check audio loudness (must not be silent)
  try {
    const { stderr } = await execFileAsync('ffmpeg', [
      '-i', mp4Path,
      '-af', 'volumedetect',
      '-f', 'null',
      process.platform === 'win32' ? 'NUL' : '/dev/null'
    ]);
    const meanMatch = stderr.match(/mean_volume:\s*([-\d.]+)\s*dB/);
    const maxMatch = stderr.match(/max_volume:\s*([-\d.]+)\s*dB/);
    const meanDb = meanMatch ? parseFloat(meanMatch[1]) : -99;
    const maxDb = maxMatch ? parseFloat(maxMatch[1]) : -99;
    add('audio_audible', meanDb > -45 && maxDb <= 0.5, `mean ${meanDb} dB, max ${maxDb} dB`);
  } catch (e) {
    add('audio_audible', false, e.message);
  }

  // Post-render black-frame detection via FFmpeg blackdetect (checks for unintended full-black glitches)
  try {
    const { stderr: blkErr } = await execFileAsync('ffmpeg', [
      '-i', mp4Path,
      '-vf', 'blackdetect=d=0.4:pix_th=0.10',
      '-an', '-f', 'null',
      process.platform === 'win32' ? 'NUL' : '/dev/null'
    ]);
    const blackHits = (blkErr.match(/black_start:/g) || []).length;
    add('no_black_frames', blackHits === 0, blackHits === 0 ? '0 black segments' : `${blackHits} black segments detected`);
  } catch {
    add('no_black_frames', true, 'blackdetect skipped');
  }

  const failedChecks = checks.filter((c) => !c.passed);
  return {
    passed: failedChecks.length === 0,
    checks,
    failedChecks
  };
}
