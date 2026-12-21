import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const CACHE_DIR = path.resolve('k:/reels/studio/data');
const CACHE_PATH = path.join(CACHE_DIR, 'research_cache.json');
fs.mkdirSync(CACHE_DIR, { recursive: true });

export function getGeminiConfig() {
  return {
    apiKey: process.env.GEMINI_API_KEY || '',
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    timeoutMs: Number(process.env.GEMINI_TIMEOUT_MS || 30000)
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

function topicHash(topic, category = '') {
  return crypto.createHash('sha256').update(`${topic.trim().toLowerCase()}|${category}`).digest('hex').slice(0, 16);
}

async function getGenAIClient(apiKey) {
  const mod = await import('@google/genai');
  const GoogleGenAI = mod.GoogleGenAI || mod.default?.GoogleGenAI;
  return new GoogleGenAI({ apiKey });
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
 * PHASE 2 & 4: Gemini Research Agent with Google Search Grounding
 */
export async function geminiResearchTopic({ topic, category = 'General', query = '', country = 'Global', discoveredAt = '' }) {
  const cfg = getGeminiConfig();
  if (!cfg.apiKey) return null;

  const key = `res_${topicHash(topic, category)}`;
  const cache = loadCache();
  if (cache[key]?.research) {
    return { ...cache[key].research, cached: true };
  }

  const ai = await getGenAIClient(cfg.apiKey);
  const prompt = `You are a rigorous factual researcher and fact-checker.
Topic: "${topic}"
Category: "${category}"
Trending Query: "${query || topic}"
Geographical Context: "${country}"
Discovery Date: "${discoveredAt || new Date().toISOString()}"

Independently research this topic using Google Search. Do NOT assume a trending title is accurate.
Answer:
1. What is the main question viewers have, and what is the direct factual answer?
2. Collect 5 to 8 verified, meaningful facts with explanations and supporting evidence.
3. Identify any common misconceptions or unverified/disputed claims.
4. For mythology/religious traditions, explicitly mark status as "mythology" rather than "verified" scientific fact.

Return ONLY valid JSON matching this exact structure:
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

  const response = await ai.models.generateContent({
    model: cfg.model,
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      temperature: 0.2
    }
  });

  const rawText = response.text || '';
  const parsed = parseJsonSafe(rawText);
  const grounding = extractGrounding(response);

  // Merge grounding sources without fabricating URLs
  const mergedSources = [...(parsed.sources || [])];
  for (const gs of grounding.sources) {
    if (!mergedSources.some((s) => s.url === gs.url)) {
      mergedSources.push({ title: gs.title, url: gs.url, date: '' });
    }
  }

  const research = {
    topic: parsed.topic || topic,
    category: parsed.category || category,
    mainQuestion: parsed.mainQuestion || `What is the real science/history behind ${topic}?`,
    directAnswer: parsed.directAnswer || '',
    facts: Array.isArray(parsed.facts) ? parsed.facts : [],
    misconceptions: Array.isArray(parsed.misconceptions) ? parsed.misconceptions : [],
    uncertainClaims: Array.isArray(parsed.uncertainClaims) ? parsed.uncertainClaims : [],
    sources: mergedSources,
    searchSuggestions: grounding.searchSuggestions,
    tokenUsage: response.usageMetadata || null,
    model: cfg.model,
    provider: 'gemini-grounded'
  };

  cache[key] = { research, savedAt: new Date().toISOString() };
  saveCache(cache);
  return research;
}

/**
 * PHASE 5 & 6: Gemini Telugu Documentary Scriptwriter (Answer-First Rule)
 */
export async function geminiWriteTeluguScript({ research, category = 'General' }) {
  const cfg = getGeminiConfig();
  if (!cfg.apiKey) return null;

  const key = `scr_${topicHash(research.topic, category)}`;
  const cache = loadCache();
  if (cache[key]?.script && validateTeluguScript(cache[key].script, research).passed) {
    return { ...cache[key].script, cached: true };
  }

  const ai = await getGenAIClient(cfg.apiKey);
  const systemInstruction = `You are a Telugu documentary scriptwriter for @manacontentbro, acting as an expert documentary writer, Telugu storyteller, science communicator, and short-form video producer (telugu-reel-scriptwriter skill).
MANDATORY SCRIPT RULE:
Never create curiosity without delivering knowledge.
Every video must answer its main question within the first two scenes, explain the mechanism or reason behind the answer, and provide at least three useful, supported facts whenever the evidence allows.
A viewer should finish the video knowing something they did not know before.
Questions may be used for hooks, but never as substitutes for answers.

SCRIPT STRUCTURE:
- Hook (0-3s) -> Curiosity & Direct Answer (3-10s) -> Main Explanation & Facts (10-35s) -> Interesting Revelation (35-45s) -> Memorable Ending (45-60s).
- Never invent statistics, never use misleading clickbait, and distinguish established facts from theories/mythology.

LANGUAGE & SUBTITLE RULE (STRICT):
1. "narrationTelugu" MUST be written in natural conversational Telugu Unicode script (తెలుగు లిపి) comfortable for TTS (Piper Venkatesh / Edge-TTS). Avoid robotic translations; keep only essential technical terms in English.
2. "captionTenglish" MUST be written in Tenglish (Romanized Telugu, e.g. "Deenini Waggle Dance antaaru"), matching the Telugu narration.
3. Visual Direction: For every scene provide topic-specific visualDescription, visualAction, background, cameraMovement, and soundDirection—never generic scenes.
4. Every scene must deliver NEW verified information—never repeat the same point or add unsupported claims.`;

  const buildPrompt = (correctionNote = '') => `Verified Research Data:
${JSON.stringify({
    topic: research.topic,
    mainQuestion: research.mainQuestion,
    directAnswer: research.directAnswer,
    facts: (research.facts || []).filter((f) => f.status !== 'disputed' && f.status !== 'unverified'),
    misconceptions: research.misconceptions,
    sources: research.sources
  }, null, 2)}

${correctionNote ? `CORRECTION REQUIRED: ${correctionNote}\n` : ''}
Create a 6-scene Telugu documentary Reel script (target 30-45 seconds) following this exact structure:
Scene 1: HOOK (curiosity hook + core premise)
Scene 2: DIRECT ANSWER (explicitly answer the main question!)
Scene 3: EXPLANATION (how/why it works)
Scene 4: SUPPORTING FACTS (verified details, dates, statistics)
Scene 5: SURPRISING REVELATION (verified twist or deeper connection)
Scene 6: CONCLUSION (useful takeaway + thoughtful closing)

Return ONLY valid JSON matching this schema:
{
  "title": "",
  "category": "${category}",
  "topic": "${research.topic}",
  "durationTarget": 40,
  "mainQuestion": "${research.mainQuestion}",
  "directAnswer": "${research.directAnswer}",
  "researchSummary": "",
  "factsUsed": ["F1"],
  "sources": [],
  "scenes": [
    {
      "sceneNumber": 1,
      "purpose": "HOOK",
      "narrationTelugu": "",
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
  "closingTakeaway": "",
  "endingQuestion": ""
}`;

  const runAttempt = async (note = '') => {
    const resp = await ai.models.generateContent({
      model: cfg.model,
      contents: buildPrompt(note),
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        temperature: 0.35
      }
    });
    const script = parseJsonSafe(resp.text || '');
    script.tokenUsage = resp.usageMetadata || null;
    return script;
  };

  let script = await runAttempt();
  let check = validateTeluguScript(script, research);
  if (!check.passed) {
    script = await runAttempt(`Fix these validation issues: ${check.issues.join('; ')}`);
    check = validateTeluguScript(script, research);
  }

  script.validation = check;
  if (check.passed) {
    cache[key] = { script, savedAt: new Date().toISOString() };
    saveCache(cache);
  }
  return script;
}

/**
 * PHASE 7: Script Validation Agent (10-point check)
 */
export function validateTeluguScript(script, research) {
  const issues = [];
  if (!script || !Array.isArray(script.scenes) || script.scenes.length !== 6) {
    issues.push('Script must contain exactly 6 scenes');
    return { passed: false, issues };
  }
  if (!script.directAnswer || script.directAnswer.trim().length < 10) {
    issues.push('Missing explicit directAnswer');
  }
  const seenNarration = new Set();
  for (let i = 0; i < script.scenes.length; i++) {
    const s = script.scenes[i];
    if (!s.narrationTelugu || s.narrationTelugu.trim().length < 12) {
      issues.push(`Scene ${i + 1}: empty or too short narrationTelugu`);
    }
    const teluguChars = (s.narrationTelugu.match(/[\u0C00-\u0C7F]/g) || []).length;
    const totalChars = s.narrationTelugu.replace(/\s+/g, '').length || 1;
    if (teluguChars / totalChars < 0.35) {
      issues.push(`Scene ${i + 1}: narrationTelugu must be in Telugu Unicode script (not English)`);
    }
    if (!s.captionTenglish || s.captionTenglish.trim().length < 12) {
      issues.push(`Scene ${i + 1}: empty or too short captionTenglish`);
    }
    if (!s.informationDelivered || s.informationDelivered.trim().length < 8) {
      issues.push(`Scene ${i + 1}: missing informationDelivered`);
    }
    const norm = (s.narrationTelugu || '').trim();
    if (seenNarration.has(norm)) {
      issues.push(`Scene ${i + 1}: duplicate narration`);
    }
    seenNarration.add(norm);
  }

  // Ensure Scene 2 delivers an answer (not just another unanswered question)
  const s2 = script.scenes[1]?.narrationTelugu || '';
  if (s2.trim().endsWith('?') && !(script.scenes[1]?.informationDelivered || '').length) {
    issues.push('Scene 2 must deliver the direct answer, not just ask another question');
  }

  return {
    passed: issues.length === 0,
    issues
  };
}
