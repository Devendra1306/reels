import { getGeminiGateway } from './gemini_gateway.mjs';
import { validateFictionScript } from './story_quality.mjs';
import { generateFictionStoryboard } from './fiction_writer.mjs';

function parseJsonSafe(text) {
  const cleaned = (text || '').replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned);
}

/**
 * Stage 3: Comedy Critic Agent
 * Reviews the 6-scene fictional script for humor, Tenglish naturalness, world logic, and punchline strength.
 * Performs at most 1 targeted regeneration if critical issues are found (never regenerates indefinitely).
 */
export async function reviewAndPolishFictionScript({
  topic,
  concept,
  script,
  contentMode = 'whatif_comedy',
  comedyIntensity = 4,
  absurdityLevel = 4,
  scientificRealism = 1,
  durationTarget = 35,
  priority = 'interactive',
  reelId = ''
}) {
  const gw = getGeminiGateway();
  let current = script;
  let det = validateFictionScript(current);

  let criticReport = { passed: det.passed, comedyScore: 8, issues: det.issues || [] };

  try {
    const res = await gw.execute({
      taskType: 'fact_checking',
      priority,
      reelId,
      model: gw.config.models.review,
      estimatedTokens: 700,
      contents: `You are a Telugu Comedy Critic. Evaluate this 6-scene Tenglish What-If script for "${topic}".
Check:
1. Is it genuinely funny with escalating everyday chaos & a real punchline in Scene 6?
2. Is narration 100% natural conversational Tenglish (ZERO Telugu Unicode, ZERO documentary filler)?
3. Do all 6 scenes follow the world rules and advance the story?
4. Is ctaLine short, topic-relevant, and includes @manacontentbro?

Script: ${JSON.stringify(current)}
Return JSON: {"passed": true/false, "comedyScore": 1-10, "issues": ["..."]}`,
      config: { responseMimeType: 'application/json', temperature: 0.15, maxOutputTokens: 380 }
    });
    const parsed = parseJsonSafe(res.response.text || '{}');
    criticReport = {
      passed: Boolean(parsed.passed) && det.passed,
      comedyScore: Number(parsed.comedyScore || 7),
      issues: [...new Set([...(det.issues || []), ...(!parsed.passed ? (parsed.issues || []) : [])])]
    };
  } catch {
    // Keep deterministic report if lightweight review call fails
  }

  // Bounded 1-time polish pass if validation or comedy score failed
  if (!det.passed || (!criticReport.passed && criticReport.comedyScore < 6)) {
    const fixNote = criticReport.issues.slice(0, 5).join('; ') || 'Make the Tenglish punchlines funnier and sharper.';
    current = await generateFictionStoryboard({
      topic,
      concept,
      contentMode,
      comedyIntensity,
      absurdityLevel,
      scientificRealism,
      durationTarget,
      priority,
      reelId,
      correctionNote: fixNote
    });
    det = validateFictionScript(current);
    criticReport = {
      passed: det.passed,
      comedyScore: det.passed ? Math.max(7, criticReport.comedyScore) : 4,
      issues: det.issues,
      polished: true
    };
  }

  if (!det.passed) {
    throw new Error(`Fiction script validation failed: ${det.issues.join('; ')}`);
  }

  return { script: current, criticReport };
}
