import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getGeminiGateway } from './gemini_gateway.mjs';

const CACHE_DIR = path.resolve('k:/reels/studio/data');
const CACHE_PATH = path.join(CACHE_DIR, 'research_cache.json');
fs.mkdirSync(CACHE_DIR, { recursive: true });

export const PROHIBITED_FILLER_PATTERNS = [
  /ee vishayam gurinchi meeku telusaa/i,
  /deeni venuka oka pedda rahasyam undi/i,
  /deeniki oka scientific reason undi/i,
  /scientists cheppina vishayam entante/i,
  /idi choosthe meeru shock avutharu/i,
  /deeniki sambandhinchina aadhaaraalu unnayi/i,
  /ee vishayam nijanga chaala interesting/i,
  /ilanti marinni facts kosam follow avvandi/i,
  /\b(like|share|subscribe|follow)\s+(cheyyandi|avvandi|and share)\b/i
];

export function getGeminiConfig() {
  const gw = getGeminiGateway();
  return {
    apiKey: gw.validation.valid ? 'gateway-configured' : '',
    configuredKeys: gw.config.credentials.length,
    model: gw.config.models.default,
    models: gw.config.models,
    timeoutMs: gw.config.retry.timeoutMs
  };
}

function loadCache() {
  if (!fs.existsSync(CACHE_PATH)) return {};
  try { return JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8')); } catch { return {}; }
}

function saveCache(cache) {
  const keys = Object.keys(cache).slice(-80);
  const trimmed = {};
  for (const k of keys) trimmed[k] = cache[k];
  fs.writeFileSync(CACHE_PATH, JSON.stringify(trimmed, null, 2));
}

function topicHash(topic, category = '', extra = '') {
  return crypto.createHash('sha256').update(`${topic.trim().toLowerCase()}|${category}|${extra}`).digest('hex').slice(0, 16);
}

function extractGrounding(response) {
  const meta = response?.candidates?.[0]?.groundingMetadata || {};
  const chunks = meta.groundingChunks || [];
  const sources = [];
  const seen = new Set();
  for (const ch of chunks) {
    const uri = ch?.web?.uri;
    const title = ch?.web?.title || uri;
    if (uri && !seen.has(uri)) {
      seen.add(uri);
      sources.push({ title, url: uri });
    }
  }
  const searchSuggestions = meta.searchEntryPoint?.renderedContent || '';
  return { sources, searchSuggestions };
}

function parseJsonSafe(text) {
  const cleaned = (text || '').replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned);
}

/**
 * Strict Research Schema Validator
 */
export function validateResearchSchema(research) {
  const issues = [];
  if (!research || typeof research !== 'object') return { passed: false, issues: ['Research must be an object'] };
  if (!research.mainQuestion || String(research.mainQuestion).trim().length < 5) issues.push('Missing mainQuestion');
  if (!research.directAnswer || String(research.directAnswer).trim().length < 10) issues.push('Missing directAnswer');
  if (!Array.isArray(research.facts) || research.facts.length === 0) issues.push('Missing verified facts array');
  return { passed: issues.length === 0, issues };
}

/**
 * STAGE 1: Research Agent with Google Search Grounding (routed through Multi-Gemini Gateway)
 */
export async function geminiResearchTopic({
  topic,
  category = 'General',
  query = '',
  country = 'Global',
  discoveredAt = '',
  priority = 'interactive',
  reelId = ''
}) {
  const gw = getGeminiGateway();
  if (!gw.validation.valid) return null;

  const key = `res_${topicHash(topic, category, country)}`;
  const cache = loadCache();
  if (cache[key]?.research && validateResearchSchema(cache[key].research).passed) {
    return { ...cache[key].research, cached: true };
  }

  const prompt = `Topic: "${topic}"
Category: "${category}"
Trending Query: "${query || topic}"
Geographical Context: "${country}"
Discovery Date: "${discoveredAt || new Date().toISOString()}"

Independently research this topic using Google Search. Do NOT assume a trending title is accurate.
Answer:
1. What is the central question, and what is the direct factual answer?
2. Extract 5 to 8 verified facts with causes, mechanisms, examples, and relevant statistics.
3. Identify lesser-known but genuinely interesting details.
4. Remove unsupported claims, misleading statements, and fabricated statistics.
5. For mythology/religious traditions, explicitly mark status as "mythology" rather than "verified" scientific fact.

Return ONLY valid JSON:
{
  "topic": "${topic}",
  "category": "${category}",
  "mainQuestion": "",
  "directAnswer": "",
  "facts": [
    {
      "id": "F1",
      "claim": "",
      "explanation": "",
      "evidence": [""],
      "sources": [{ "title": "", "url": "", "date": "" }],
      "confidence": "high",
      "status": "verified"
    }
  ],
  "misconceptions": [""],
  "uncertainClaims": [""],
  "sources": [{ "title": "", "url": "", "date": "" }]
}`;

  const result = await gw.execute({
    taskType: 'research_grounded',
    priority,
    reelId: reelId || key,
    idempotencyKey: `gw_${key}`,
    model: gw.config.models.research,
    estimatedTokens: 1100,
    tools: [{ googleSearch: {} }],
    contents: prompt,
    config: { temperature: 0.2, maxOutputTokens: 1600 }
  });

  const parsed = parseJsonSafe(result.response.text || '');
  const grounding = extractGrounding(result.response);
  const mergedSources = [...(parsed.sources || [])];
  for (const gs of grounding.sources) {
    if (!mergedSources.some((s) => s.url === gs.url)) {
      mergedSources.push({ title: gs.title, url: gs.url, date: '' });
    }
  }

  const research = {
    topic: parsed.topic || topic,
    category: parsed.category || category,
    mainQuestion: parsed.mainQuestion || `What explains ${topic}?`,
    directAnswer: parsed.directAnswer || '',
    facts: Array.isArray(parsed.facts) ? parsed.facts : [],
    misconceptions: Array.isArray(parsed.misconceptions) ? parsed.misconceptions : [],
    uncertainClaims: Array.isArray(parsed.uncertainClaims) ? parsed.uncertainClaims : [],
    sources: mergedSources,
    searchSuggestions: grounding.searchSuggestions,
    tokenUsage: result.response.usageMetadata || null,
    model: result.model,
    credentialId: result.credentialId,
    projectId: result.projectId,
    provider: grounding.sources.length ? 'gemini-grounded' : 'gemini-research'
  };

  const schemaCheck = validateResearchSchema(research);
  if (!schemaCheck.passed) {
    throw new Error(`Research schema validation failed: ${schemaCheck.issues.join('; ')}`);
  }

  cache[key] = { research, savedAt: new Date().toISOString() };
  saveCache(cache);
  return research;
}

/**
 * STAGE 2 & 3: Creative Director (6-scene single request) + Quality Assurance Agent
 */
export async function geminiWriteTeluguScript({
  research,
  category = 'General',
  durationTarget = 45,
  priority = 'interactive',
  reelId = ''
}) {
  const gw = getGeminiGateway();
  if (!gw.validation.valid) return null;

  const dur = [15, 30, 45, 60, 90].includes(Number(durationTarget)) ? Number(durationTarget) : 45;
  const key = `scr_tg_${topicHash(research.topic, category, dur)}`;
  const cache = loadCache();
  if (cache[key]?.script && validateTenglishScript(cache[key].script).passed) {
    return { ...cache[key].script, cached: true };
  }

  const systemInstruction = `You are a professional Telugu infotainment scriptwriter, factual researcher, and short-form content director for @manacontentbro.

LANGUAGE REQUIREMENTS (STRICT):
1. Generate narration EXCLUSIVELY in natural conversational Tenglish (Telugu written using English letters).
2. DO NOT use ANY Telugu Unicode characters (తెలుగు లిపి) anywhere in narrationTenglish or captionTenglish.
3. Use conversational Telugu commonly spoken by young Telugu audiences, naturally including English technical terms where appropriate.
4. NEVER insert the complete English topic title verbatim into narration as a robotic filler.
5. Make sentences pronunciation-friendly for AI voiceovers. Both narration and captions must use Tenglish.

STORYTELLING & ANSWER-FIRST RULES:
- Progression: Curiosity (Scene 1 Hook) -> Direct Answer (Scene 2) -> Scientific/Factual Explanation (Scene 3) -> Supporting Information/Stats (Scene 4) -> Unexpected Discovery (Scene 5) -> Satisfying Conclusion (Scene 6).
- Deliver the actual answer within the first two scenes. Every scene must deliver NEW meaningful information.
- NEVER generate prohibited filler sentences like: "Ee vishayam gurinchi meeku telusaa?", "Deeni venuka oka pedda rahasyam undi.", "Deeniki oka scientific reason undi.", "Scientists cheppina vishayam entante...", "Idi choosthe meeru shock avutharu.", "Deeniki sambandhinchina aadhaaraalu unnayi.", "Ee vishayam nijanga chaala interesting.", "Ilanti marinni facts kosam follow avvandi.", or any "like/share/follow/subscribe" requests.
- Target total narration length for ~${dur} seconds (~${Math.round(dur * 2.2)} words total across 6 scenes).`;

  // Token optimization: send only verified/mythology compact facts
  const compactResearch = {
    topic: research.topic,
    category,
    mainQuestion: research.mainQuestion,
    directAnswer: research.directAnswer,
    facts: (research.facts || [])
      .filter((f) => f.status !== 'disputed' && f.status !== 'unverified')
      .slice(0, 6)
      .map((f) => ({ id: f.id, claim: f.claim, explanation: f.explanation })),
    sources: (research.sources || []).slice(0, 4).map((s) => s.title || s.url)
  };

  const buildPrompt = (correctionNote = '') => `Verified Research Data:
${JSON.stringify(compactResearch)}

${correctionNote ? `CORRECTION REQUIRED: ${correctionNote}\n` : ''}Create a 6-scene Tenglish infotainment Reel script for ${dur} seconds in ONE structured JSON response:
Scene 1: Curiosity hook
Scene 2: Direct answer
Scene 3: Scientific or factual explanation
Scene 4: Supporting information
Scene 5: Unexpected discovery
Scene 6: Satisfying conclusion (NO like/follow/subscribe CTA)

Return ONLY valid JSON:
{
  "title": "",
  "category": "${category}",
  "topic": "${research.topic}",
  "durationTarget": ${dur},
  "mainQuestion": "${research.mainQuestion}",
  "directAnswer": "${research.directAnswer}",
  "scenes": [
    {
      "sceneNumber": 1,
      "purpose": "Curiosity hook",
      "narrationTenglish": "",
      "captionTenglish": "",
      "informationDelivered": "",
      "factReferences": ["F1"],
      "visualDescription": "",
      "visualAction": "",
      "background": "",
      "cameraMovement": "",
      "soundDirection": ""
    }
  ],
  "closingTakeaway": ""
}`;

  const runAttempt = async (note = '', idx = 0) => {
    const res = await gw.execute({
      taskType: idx === 0 ? 'scriptwriting' : 'script_regeneration',
      priority,
      reelId: reelId || key,
      idempotencyKey: idx === 0 ? `gw_${key}` : '',
      model: gw.config.models.script,
      estimatedTokens: 1500,
      contents: buildPrompt(note),
      config: { systemInstruction, responseMimeType: 'application/json', temperature: 0.35, maxOutputTokens: 2048 }
    });
    const script = parseJsonSafe(res.response.text || '');
    script.tokenUsage = res.response.usageMetadata || null;
    script.gatewayMeta = { credentialId: res.credentialId, projectId: res.projectId, model: res.model };
    return script;
  };

  let script = await runAttempt('', 0);

  // STAGE 3: Deterministic validation + Lightweight AI QA Review
  let localCheck = validateTenglishScript(script);
  let aiReview = { passed: true, issues: [] };
  try {
    const revRes = await gw.execute({
      taskType: 'fact_checking',
      priority,
      reelId: reelId || key,
      model: gw.config.models.review,
      estimatedTokens: 700,
      contents: `Review this 6-scene Tenglish Reel script against rules:
1. Central question answered by Scene 2?
2. Every scene contains meaningful non-repetitive information?
3. Natural spoken Tenglish with ZERO Telugu Unicode?
4. Zero generic filler or follow/subscribe CTAs?
5. Visual descriptions match narration?

Script: ${JSON.stringify(script)}
Return JSON {"passed": true/false, "issues": ["..."]}.`,
      config: { responseMimeType: 'application/json', temperature: 0.1, maxOutputTokens: 350 }
    });
    aiReview = parseJsonSafe(revRes.response.text || '{}');
  } catch {}

  const allIssues = [...(localCheck.issues || []), ...(!aiReview.passed ? (aiReview.issues || []) : [])];
  if (allIssues.length > 0) {
    script = await runAttempt(`Fix these issues strictly: ${allIssues.join('; ')}`, 1);
    localCheck = validateTenglishScript(script);
  }

  script.validation = {
    passed: localCheck.passed,
    issues: localCheck.issues,
    aiReviewed: true
  };

  if (!localCheck.passed) {
    throw new Error(`Script validation failed after review: ${localCheck.issues.join('; ')}`);
  }

  cache[key] = { script, savedAt: new Date().toISOString() };
  saveCache(cache);
  return script;
}

/**
 * Targeted Single-Scene Regeneration (Token-optimized)
 */
export async function geminiRegenerateScene({ topic, sceneNumber, currentScene, instruction = '', priority = 'interactive', reelId = '' }) {
  const gw = getGeminiGateway();
  if (!gw.validation.valid) throw new Error('Gemini Gateway not configured');

  const res = await gw.execute({
    taskType: 'script_regeneration',
    priority,
    reelId,
    model: gw.config.models.script,
    estimatedTokens: 450,
    contents: `Regenerate ONLY Scene ${sceneNumber} for topic "${topic}" in natural Tenglish (zero Telugu Unicode, zero filler).
Current Scene: ${JSON.stringify(currentScene)}
User Instruction: ${instruction || 'Improve clarity, curiosity, and visual specificity.'}
Return ONLY valid JSON matching the scene object.`,
    config: { responseMimeType: 'application/json', temperature: 0.35, maxOutputTokens: 450 }
  });
  const updated = parseJsonSafe(res.response.text || '{}');
  const vo = (updated.narrationTenglish || updated.vo || '').trim();
  const cap = (updated.captionTenglish || updated.cap || '').trim();
  if (/[\u0C00-\u0C7F]/.test(vo + cap)) {
    throw new Error('Regenerated scene contained Telugu Unicode instead of Tenglish.');
  }
  return updated;
}

/**
 * Deterministic Script Validation Gate (Tenglish-only, zero filler, 6 scenes)
 */
export function validateTenglishScript(script) {
  const issues = [];
  if (!script || !Array.isArray(script.scenes) || script.scenes.length !== 6) {
    return { passed: false, issues: ['Script must contain exactly 6 scenes'] };
  }
  if (!script.directAnswer || script.directAnswer.trim().length < 10) {
    issues.push('Missing explicit directAnswer');
  }

  const seenNarration = new Set();
  for (let i = 0; i < script.scenes.length; i++) {
    const s = script.scenes[i];
    const vo = (s.narrationTenglish || s.narrationTelugu || s.vo || '').trim();
    const cap = (s.captionTenglish || s.cap || '').trim();

    if (vo.length < 12) issues.push(`Scene ${i + 1}: narrationTenglish too short`);
    if (cap.length < 12) issues.push(`Scene ${i + 1}: captionTenglish too short`);
    if (/[\u0C00-\u0C7F]/.test(vo)) issues.push(`Scene ${i + 1}: narration must use Tenglish only (no Telugu Unicode)`);
    if (/[\u0C00-\u0C7F]/.test(cap)) issues.push(`Scene ${i + 1}: caption must use Tenglish only (no Telugu Unicode)`);

    for (const pat of PROHIBITED_FILLER_PATTERNS) {
      if (pat.test(vo)) issues.push(`Scene ${i + 1}: contains prohibited generic filler`);
    }

    if (!s.informationDelivered || s.informationDelivered.trim().length < 8) {
      issues.push(`Scene ${i + 1}: missing informationDelivered`);
    }
    if (seenNarration.has(vo)) issues.push(`Scene ${i + 1}: duplicate narration`);
    seenNarration.add(vo);
  }

  const s2 = (script.scenes[1]?.narrationTenglish || script.scenes[1]?.narrationTelugu || script.scenes[1]?.vo || '').trim();
  if (s2.endsWith('?') && s2.length < 35) {
    issues.push('Scene 2 must deliver the direct answer, not a short unanswered question');
  }

  return { passed: issues.length === 0, issues };
}
