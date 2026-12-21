import { getGeminiGateway } from './gemini_gateway.mjs';
import { validateFictionScript } from './story_quality.mjs';

function parseJsonSafe(text) {
  const cleaned = (text || '').replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned);
}

/**
 * Stage 2: Fiction Comedy Scriptwriter (Natural Conversational Tenglish Only)
 * Generates the complete 6-scene What-If comedy storyboard in ONE structured Gemini call.
 */
export async function generateFictionStoryboard({
  topic,
  concept,
  contentMode = 'whatif_comedy',
  comedyIntensity = 4,
  absurdityLevel = 4,
  scientificRealism = 1,
  durationTarget = 35,
  priority = 'interactive',
  reelId = '',
  correctionNote = ''
}) {
  const gw = getGeminiGateway();
  if (!gw.validation.valid) {
    throw new Error('Gemini API Gateway not configured.');
  }

  const dur = [15, 30, 45, 60, 90].includes(Number(durationTarget)) ? Number(durationTarget) : 35;
  const temp = Math.min(1.0, Math.max(0.7, 0.72 + (Number(comedyIntensity) - 1) * 0.065));

  const systemInstruction = `You are a viral Telugu What-If comedy writer & short-form director for @manacontentbro.
Write EXCLUSIVELY in natural spoken Tenglish (Telugu written in English letters) — ZERO Telugu Unicode characters!
Style: Relatable Indian/Telugu everyday humor (family, traffic, exams, chai, neighbours, UPI, cricket, autos), crisp punchlines, zero documentary lectures.

STRICT RULES:
1. Never use documentary filler like "Ee vishayam gurinchi meeku telusaa?", "Scientists cheppina vishayam entante...", "Deeniki scientific reason undi".
2. Follow the exact 6-scene comedy progression:
   - Scene 1: Absurd hypothetical premise (instant visual hook!)
   - Scene 2: Immediate funny consequence
   - Scene 3: Escalating everyday chaos
   - Scene 4: Unexpected logical consequence (following the world rules)
   - Scene 5: Surprising fictional twist
   - Scene 6: Memorable comedy payoff
3. Maintain TWO synchronized narration fields for every scene:
   - "narrationTenglish": visible captions & storyboard (natural conversational Tenglish, ZERO Telugu Unicode).
   - "narration_tts": pronunciation-optimized casual Andhra Telugu Unicode for Satvik TTS (use Telugu script for loanwords like బ్రో, ఆఫీస్, ఫోన్, బాస్, ఫాలో, గ్రావిటీ, సెకండ్ so Telugu TTS pronounces them cleanly; avoid textbook Telugu).
   - "delivery_intent": brief tone guide (e.g. "excited curiosity", "panicked reaction", "sarcastic punchline").
4. Add a short, topic-relevant Tenglish follow CTA in "ctaLine" AND its Telugu TTS equivalent in "ctaTts" (mentioning "@manacontentbro" / "మన కంటెంట్ బ్రో").
5. Target ~${dur} seconds total (~${Math.round(dur * 2.1)} words across 6 scenes).`;

  const prompt = `Topic: "${topic}"
Content Mode: ${contentMode} (Comedy=${comedyIntensity}/5, Absurdity=${absurdityLevel}/5, Realism=${scientificRealism}/5)
World Rules: ${JSON.stringify(concept?.worldRuleSet || [])}
Hook Candidates: ${JSON.stringify(concept?.hookCandidates || [])}
Characters: ${JSON.stringify(concept?.characters || [])}
${correctionNote ? `\nFIX STRICTLY: ${correctionNote}\n` : ''}
Return ONLY valid JSON:
{
  "title": "",
  "topic": "${topic}",
  "contentMode": "${contentMode}",
  "worldRuleSet": ${JSON.stringify(concept?.worldRuleSet || [])},
  "characters": ${JSON.stringify(concept?.characters || [])},
  "ctaLine": "Short topic-relevant Tenglish CTA mentioning @manacontentbro",
  "ctaTts": "Same CTA in natural Andhra Telugu Unicode mentioning మన కంటెంట్ బ్రో",
  "scenes": [
    {
      "sceneNumber": 1,
      "comedicPurpose": "Absurd hypothetical premise",
      "setupOrPayoff": "setup|escalation|twist|payoff",
      "narrationTenglish": "",
      "narration_tts": "",
      "captionTenglish": "",
      "delivery_intent": "excited curiosity",
      "voice": "satvik",
      "language": "te",
      "storyEvent": "",
      "characterActions": [{ "characterId": "char_1", "action": "walk|run|jump|chase|fall|fly|float|point|talk|laugh|cry|panic|shock|sit|turn|look_around|react|interact", "expression": "happy|shocked|panicked|smug|angry|sad" }],
      "visualBeat": "",
      "cameraDirection": "establishing_shot|tracking|punch_in|whip_pan|reaction_closeup|callback",
      "soundDirection": "",
      "estimatedDurationSec": 5.5
    }
  ]
}`;

  const res = await gw.execute({
    taskType: correctionNote ? 'script_regeneration' : 'scriptwriting',
    priority,
    reelId,
    model: gw.config.models.script,
    estimatedTokens: 1600,
    contents: prompt,
    config: { systemInstruction, responseMimeType: 'application/json', temperature: temp, maxOutputTokens: 2400 }
  });

  const script = parseJsonSafe(res.response.text || '{}');
  script.tokenUsage = res.response.usageMetadata || null;
  script.gatewayMeta = { credentialId: res.credentialId, projectId: res.projectId, model: res.model, temperature: temp };

  const det = validateFictionScript(script);
  script.deterministicValidation = det;
  return script;
}
