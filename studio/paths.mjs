import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
export const STUDIO_DIR = process.env.STUDIO_DIR ? path.resolve(process.env.STUDIO_DIR) : __dirname;
export const PROJECT_ROOT = process.env.REELS_ROOT ? path.resolve(process.env.REELS_ROOT) : path.resolve(STUDIO_DIR, '..');
const WRITABLE_BASE = IS_SERVERLESS ? path.join(os.tmpdir(), 'manacontentbro-reels') : STUDIO_DIR;

export const DATA_DIR = path.join(WRITABLE_BASE, 'data');
export const JOBS_DIR = path.join(WRITABLE_BASE, 'jobs');
export const VOICES_DIR = path.join(STUDIO_DIR, 'voices');
export const PUBLIC_DIR = path.join(STUDIO_DIR, 'public');
export const OUT_DIR = process.env.OUT_DIR ? path.resolve(process.env.OUT_DIR) : (IS_SERVERLESS ? path.join(WRITABLE_BASE, 'out') : path.join(PROJECT_ROOT, 'out'));
export const LEMO_STYLES_DIR = path.join(PROJECT_ROOT, 'lemo-opuscar', 'styles');
export const PIXELFX_SRC_DIR = path.join(PROJECT_ROOT, 'pixelfx', 'src');
export const SHOTCRAFT_BGM_DIR = path.join(PROJECT_ROOT, 'video-shotcraft', 'assets', 'audio', 'bgm');
export const RAPIER_DIR = path.join(PROJECT_ROOT, 'node_modules', '@dimforge', 'rapier3d-compat', 'dist');
export const CHROME_EXECUTABLE_PATH = process.env.CHROME_EXECUTABLE_PATH || process.env.PUPPETEER_EXECUTABLE_PATH || '';
