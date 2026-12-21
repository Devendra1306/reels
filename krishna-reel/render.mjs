import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const FPS = 30;
const DURATION = 48.10;
const TOTAL_FRAMES = Math.round(FPS * DURATION);
const FRAMES_DIR = path.resolve('k:/reels/krishna-reel/frames');
const OUT_DIR = path.resolve('k:/reels/out');
const OUT_MP4 = path.join(OUT_DIR, 'krishna-secrets-manacontentbro-devv.mp4');
const VO_WAV = path.resolve('k:/reels/krishna-reel/voiceover-devv.wav');
const HTML_URL = 'file:///k:/reels/krishna-reel/index.html';

fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
fs.mkdirSync(FRAMES_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu-sandbox']
});

const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.goto(HTML_URL, { waitUntil: 'load' });

for (let i = 0; i < TOTAL_FRAMES; i++) {
  const t = i / FPS;
  await page.evaluate((sec) => window.__SET_TIME__(sec), t);
  const framePath = path.join(FRAMES_DIR, `frame-${String(i).padStart(5, '0')}.png`);
  await page.screenshot({ path: framePath, type: 'png' });
}

await browser.close();

// Warm harmonic tanpura-like ambient pad ducked under natural Telugu voiceover, normalized to -14 LUFS
execSync(
  `ffmpeg -y -framerate ${FPS} -i "${path.join(FRAMES_DIR, 'frame-%05d.png')}" ` +
  `-i "${VO_WAV}" ` +
  `-f lavfi -t ${DURATION} -i "aevalsrc='0.18*sin(2*PI*130.81*t)+0.12*sin(2*PI*196.00*t)+0.08*sin(2*PI*261.63*t)*sin(2*PI*0.25*t)|0.18*sin(2*PI*130.81*t)+0.12*sin(2*PI*196.00*t)+0.08*sin(2*PI*261.63*t)*sin(2*PI*0.25*t)':s=44100" ` +
  `-filter_complex "[1:a]aresample=44100,aformat=channel_layouts=stereo,apad=pad_dur=0.5[vo];[2:a]volume=0.06[bg];[vo][bg]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-14:TP=-1.0:LRA=7[aout]" ` +
  `-map 0:v -map "[aout]" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -t ${DURATION} "${OUT_MP4}"`,
  { stdio: 'inherit' }
);

const probe = execSync(
  `ffprobe -v error -show_entries stream=codec_type,width,height,r_frame_rate,duration -of default=noprint_wrappers=1 "${OUT_MP4}"`,
  { encoding: 'utf8' }
);

console.log('RENDER_SUCCESS');
console.log(probe.trim());
