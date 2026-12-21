import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/**
 * Optional explicit Edge-TTS fallback (Telugu Male te-IN-MohanNeural only).
 * Never invoked automatically unless TTS_AUTO_FALLBACK=true is explicitly set by admin.
 */
export async function synthesizeWithEdgeTts({ text, voice = 'te-IN-MohanNeural', outputPath }) {
  const safeVoice = voice === 'te-IN-MohanNeural' ? voice : 'te-IN-MohanNeural';
  await execFileAsync('edge-tts', [
    '--voice', safeVoice,
    '--rate=+4%',
    '--text', text,
    '--write-media', outputPath
  ]);
  return { provider: 'edge-tts', voice: safeVoice, language: 'te', outputPath };
}
