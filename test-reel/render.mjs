import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const FPS = 30;
const DURATION = 12.5;
const TOTAL_FRAMES = Math.round(FPS * DURATION);
const FRAMES_DIR = path.resolve('k:/reels/test-reel/frames');
const OUT_DIR = path.resolve('k:/reels/out');
const OUT_MP4 = path.join(OUT_DIR, 'daily-reel-test.mp4');
const HTML_URL = 'file:///k:/reels/test-reel/index.html';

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

execSync(
  `ffmpeg -y -framerate ${FPS} -i "${path.join(FRAMES_DIR, 'frame-%05d.png')}" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p "${OUT_MP4}"`,
  { stdio: 'inherit' }
);

const probe = execSync(
  `ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,duration -of default=noprint_wrappers=1 "${OUT_MP4}"`,
  { encoding: 'utf8' }
);

console.log('RENDER_SUCCESS');
console.log(probe.trim());
