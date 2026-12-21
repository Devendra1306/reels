import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './paths.mjs';
import { getGeminiGateway } from './gemini_gateway.mjs';

const CONCEPT_CACHE_PATH = path.join(DATA_DIR, 'fiction_cache.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

function loadCache() {
  if (!fs.existsSync(CONCEPT_CACHE_PATH)) return {};
  try { return JSON.parse(fs.readFileSync(CONCEPT_CACHE_PATH, 'utf8')); } catch { return {}; }
}

function saveCache(cache) {
  const keys = Object.keys(cache).slice(-80);
  const trimmed = {};
  for (const k of keys) trimmed[k] = cache[k];
  fs.writeFileSync(CONCEPT_CACHE_PATH, JSON.stringify(trimmed, null, 2));
}

function parseJsonSafe(text) {
  const cleaned = (text || '').replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned);
}

/**
 * Generates an internally consistent fictional World Rule Set + Comic Premise + Character Seeds.
 * Optionally generates 2 candidate hooks when comedyIntensity >= 4.
 */
export async function generateFictionalConcept({
  topic,
  contentMode = 'whatif_comedy',
  comedyIntensity = 4,
  absurdityLevel = 4,
  scientificRealism = 1,
  priority = 'interactive',
  reelId = ''
}) {
  const gw = getGeminiGateway();
  if (!gw.validation.valid) {
    throw new Error('Gemini API Gateway not configured. Set GEMINI_API_KEY_1..4 in .env.');
  }

  const hash = crypto.createHash('sha256')
    .update(`${topic.trim().toLowerCase()}|${contentMode}|${comedyIntensity}|${absurdityLevel}|${scientificRealism}`)
    .digest('hex')
    .slice(0, 16);

  const cache = loadCache();
  if (cache[`concept_${hash}`]) {
    return { ...cache[`concept_${hash}`], cached: true };
  }

  const temp = Math.min(1.0, Math.max(0.7, 0.72 + (Number(comedyIntensity) - 1) * 0.06));
  const candidateCount = Number(comedyIntensity) >= 4 ? 2 : 1;

  const prompt = `Create a hilarious, internally consistent fictional world bible for a Telugu/Tenglish What-If Comedy Reel.
Topic: "${topic}"
Content Mode: ${contentMode}
Comedy Intensity (1-5): ${comedyIntensity}
Absurdity Level (1-5): ${absurdityLevel}
Scientific Realism (1-5): ${scientificRealism}

Rules:
- Establish 3 clear fictional world rules so the comedy escalates logically from the premise.
- Design 2-3 recurring characters with stable IDs (e.g. "char_hero", "char_creature") and specific visual traits.
- Generate ${candidateCount} punchy Tenglish opening hook candidate(s) (no Telugu Unicode, no generic "meeku telusaa?" filler).

Return ONLY valid JSON:
{
  "topic": "${topic}",
  "contentMode": "${contentMode}",
  "worldRuleSet": ["rule 1", "rule 2", "rule 3"],
  "comicEscalationLogic": "",
  "hookCandidates": ["Tenglish hook 1"],
  "characters": [
    { "id": "char_1", "name": "", "species": "human|animal|insect|alien|robot|fantasy|object", "appearance": "", "outfit": "", "color": "#F59E0B" }
  ]
}`;

  const res = await gw.execute({
    taskType: 'topic_generation',
    priority,
    reelId: reelId || hash,
    idempotencyKey: `concept_${hash}`,
    model: gw.config.models.script,
    estimatedTokens: 650,
    contents: prompt,
    config: { responseMimeType: 'application/json', temperature: temp, maxOutputTokens: 900 }
  });

  const concept = parseJsonSafe(res.response.text || '{}');
  if (!Array.isArray(concept.worldRuleSet) || !concept.worldRuleSet.length) {
    throw new Error('Concept Engine failed to generate fictional world rules.');
  }

  cache[`concept_${hash}`] = concept;
  saveCache(cache);
  return concept;
}
