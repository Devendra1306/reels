import fs from 'node:fs';
import path from 'node:path';
import { LEMO_STYLES_DIR, PIXELFX_SRC_DIR, SHOTCRAFT_BGM_DIR } from './paths.mjs';
import { buildTopicAwareVisualStoryboard } from './visual_director.mjs';
import { geminiWriteTeluguScript, validateTenglishScript, getGeminiConfig } from './gemini.mjs';
import { isFictionalMode, validateFictionScript } from './story_quality.mjs';
import { generateFictionalConcept } from './concept_engine.mjs';
import { generateFictionStoryboard } from './fiction_writer.mjs';
import { reviewAndPolishFictionScript } from './comedy_critic.mjs';
import { buildCharacterBible } from './character_bible.mjs';
import { planVisualScenes } from './scene_planner.mjs';
import { validateScenePlans } from './scene_validator.mjs';

const PIXELFX_FX_DIR = path.join(PIXELFX_SRC_DIR, 'fx');

function existsStyle(slug) {
  return fs.existsSync(path.join(LEMO_STYLES_DIR, slug));
}

function existsFx(id) {
  return fs.existsSync(path.join(PIXELFX_FX_DIR, `${id}.js`));
}

function existsBgm(name) {
  return fs.existsSync(path.join(SHOTCRAFT_BGM_DIR, `${name}.mp3`));
}

/**
 * Agent 1: Topic & Storyboard Director
 * Analyzes topic keywords & category to infer sub-genre and scene themes.
 */
export function topicDirectorAgent(topic, category, topicBank) {
  const clean = (topic || '').trim();
  const low = clean.toLowerCase();

  let detectedCategory = category === 'global' ? 'facts' : (category || 'ancient');
  if (/what if|stopped|disappear|never|sleep|okavela|black hole|mars/.test(low)) detectedCategory = 'whatif';
  else if (/ai|tech|agent|robot|code|software|2026|nano|money|business|compound|wealth/.test(low)) detectedCategory = 'trending';
  else if (/space|earth|brain|science|silent|why|octopus|psychology|deja vu|longevity|zealandia|quantum|impression/.test(low)) detectedCategory = 'facts';
  else if (/temple|krishna|ramappa|lepakshi|konark|ancient|king|dynasty|history|antikythera|kailash|stoic|marcus/.test(low)) detectedCategory = 'ancient';

  const all = Object.values(topicBank).flat();
  const match = all.find((x) => x.topic.toLowerCase().includes(low) && low.length > 3);
  if (match) {
    return {
      category: detectedCategory,
      topic: match.topic,
      scenes: match.scenes,
      reason: `Matched curated storyboard for "${match.topic}" (${detectedCategory})`
    };
  }

  const finalTopic = clean || 'What if dogs started speaking Telugu?';
  return {
    category: detectedCategory,
    topic: finalTopic,
    scenes: null,
    reason: `Directed topic "${finalTopic}" (${detectedCategory})`
  };
}

/**
 * Agent 2: Visual Style & VFX Selector (Lemo-Opuscar + PixelFX)
 */
export function visualStyleAgent(topic, category) {
  const low = (topic || '').toLowerCase();

  let stylePool = ['shadow-puppet', 'gilded-illumination', 'hd-2d', 'woodcut'];
  let fxPool = ['weather/fireflies', 'weather/god-rays', 'weather/falling-leaves'];

  if (/space|earth|moon|star|planet|universe/.test(low)) {
    stylePool = ['flat-space-explainer', 'dark-documentary', 'scifi-toon'];
    fxPool = ['weather/shooting-stars', 'weather/aurora', 'arcane/star-fall'];
  } else if (/krishna|ramappa|temple|konark|lepakshi|ancient|history/.test(low)) {
    stylePool = ['shadow-puppet', 'gilded-illumination', 'stained-glass', 'woodcut', 'hd-2d'];
    fxPool = ['weather/fireflies', 'weather/god-rays', 'arcane/rune-circle', 'fire/spirit-flame'];
  } else if (category === 'trending' || /ai|tech|code|robot|agent/.test(low)) {
    stylePool = ['circuit-board', 'neon-tubes', 'blueprint', 'ascii-crt', 'swiss-motion'];
    fxPool = ['arcane/arcane-orb', 'arcane/portal', 'ui/confetti'];
  } else if (category === 'whatif') {
    stylePool = ['scifi-toon', 'dark-documentary', 'flow-field', 'double-exposure'];
    fxPool = ['weather/shooting-stars', 'weather/aurora', 'arcane/star-fall'];
  } else if (category === 'facts') {
    stylePool = ['chalkboard', 'risograph', 'iso-infographic', 'watercolor'];
    fxPool = ['weather/cherry-blossoms', 'weather/aurora', 'weather/fireflies'];
  }

  const validStyles = stylePool.filter(existsStyle);
  const validFx = fxPool.filter(existsFx);
  const lemoStyle = validStyles[Math.floor(Math.random() * validStyles.length)] || 'shadow-puppet';
  const pixelfx = validFx[Math.floor(Math.random() * validFx.length)] || 'weather/fireflies';

  return {
    lemoStyle,
    pixelfx,
    reason: `Lemo-Opuscar "${lemoStyle}" + PixelFX "${pixelfx}" matched to topic atmosphere`
  };
}

/**
 * Agent 3: Edit & Cut Transition Selector (Video-Shotcraft)
 */
export function editCutAgent(category) {
  const map = {
    ancient: ['iris-wipe', 'crossfade'],
    whatif: ['zoom-punch', 'iris-wipe'],
    trending: ['whip-slide', 'zoom-punch'],
    facts: ['zoom-punch', 'whip-slide']
  };
  const pool = map[category] || ['zoom-punch', 'iris-wipe'];
  const transition = pool[Math.floor(Math.random() * pool.length)];
  return {
    transition,
    reason: `Shotcraft "${transition}" selected for ${category} pacing`
  };
}

/**
 * Agent 4: Sound, Voice & Librosa SFX Director
 */
export function soundDesignAgent(topic, category) {
  const low = (topic || '').toLowerCase();
  const voice = 'satvik';
  const ttsProvider = 'mithi-tiny';

  let sound = 'tanpura';
  let sfx = 'whoosh-impact';

  if (category === 'trending' || /ai|tech|code/.test(low)) {
    sound = existsBgm('bgm-tech-house') ? 'bgm-tech-house' : 'tech';
    sfx = 'glitch-pop';
  } else if (category === 'whatif' || /space|earth|sleep/.test(low)) {
    sound = existsBgm('house-vibez') ? 'house-vibez' : 'tanpura';
    sfx = 'whoosh-impact';
  } else if (category === 'ancient') {
    sound = 'tanpura';
    sfx = 'chime-rise';
  } else {
    sound = existsBgm('cat-walk') ? 'cat-walk' : 'tech';
    sfx = 'whoosh-impact';
  }

  return {
    provider: ttsProvider,
    voice,
    sound,
    sfx,
    reason: `Voice "${voice}" (${ttsProvider}, 24kHz Telugu Male) + BGM "${sound}" + Librosa SFX "${sfx}" (auto-ducked -14 LUFS)`
  };
}

/**
 * Master Orchestrator: Runs all 4 creative agents with shared Visual Bible
 */
export async function runAgentPipeline({
  topic = '',
  category = 'whatif',
  contentMode = 'whatif_comedy',
  comedyIntensity = 4,
  absurdityLevel = 4,
  scientificRealism = 1,
  durationTarget = 35,
  topicBank,
  research = null,
  factCheck = null
}) {
  const tRes = topicDirectorAgent(topic, category, topicBank);
  const geminiCfg = getGeminiConfig();
  const fictional = isFictionalMode(contentMode);

  let baseScenes = null;
  let mainQuestion = research?.mainQuestion || '';
  let directAnswer = research?.directAnswer || '';
  let concept = null;
  let criticReport = null;
  let ctaLine = `Ilanti crazy What-If stories kosam @manacontentbro ni follow avvandi!`;
  let geminiScript = null;

  if (fictional) {
    if (!geminiCfg.apiKey) {
      throw new Error('Gemini Gateway not configured. Set GEMINI_API_KEY_1..4 to generate fictional What-If comedy scripts.');
    }
    concept = await generateFictionalConcept({
      topic: tRes.topic,
      contentMode,
      comedyIntensity,
      absurdityLevel,
      scientificRealism
    });
    const rawFiction = await generateFictionStoryboard({
      topic: tRes.topic,
      concept,
      contentMode,
      comedyIntensity,
      absurdityLevel,
      scientificRealism,
      durationTarget
    });
    const polished = await reviewAndPolishFictionScript({
      topic: tRes.topic,
      concept,
      script: rawFiction,
      contentMode,
      comedyIntensity,
      absurdityLevel,
      scientificRealism,
      durationTarget
    });
    geminiScript = polished.script;
    criticReport = polished.criticReport;
    ctaLine = geminiScript.ctaLine || ctaLine;

    baseScenes = geminiScript.scenes.map((s) => ({
      purpose: s.comedicPurpose || s.purpose,
      setupOrPayoff: s.setupOrPayoff || 'escalation',
      vo: s.narrationTenglish,
      narration_tts: s.narration_tts || '',
      delivery_intent: s.delivery_intent || 'storyteller',
      cap: s.captionTenglish,
      storyEvent: s.storyEvent,
      characterActions: s.characterActions || [],
      informationDelivered: s.storyEvent || s.captionTenglish,
      visualDescription: s.visualBeat || s.storyEvent,
      cameraDirection: s.cameraDirection || 'tracking',
      soundDirection: s.soundDirection || ''
    }));
  } else {
    if (research && geminiCfg.apiKey) {
      geminiScript = await geminiWriteTeluguScript({ research, category: tRes.category, durationTarget });
    }

    if (geminiScript?.scenes?.length === 6) {
      baseScenes = geminiScript.scenes.map((s) => ({
        purpose: s.purpose,
        vo: s.narrationTenglish || s.narrationTelugu,
        cap: s.captionTenglish,
        informationDelivered: s.informationDelivered,
        factReferences: s.factReferences || [],
        visualDescription: s.visualDescription || '',
        cameraDirection: s.cameraMovement || 'Smooth push-in'
      }));
      mainQuestion = geminiScript.mainQuestion || mainQuestion;
      directAnswer = geminiScript.directAnswer || directAnswer;
    } else if (research?.teluguScript?.scenes?.length === 6) {
      baseScenes = research.teluguScript.scenes.map((s) => ({
        purpose: s.purpose,
        vo: s.vo,
        cap: s.cap,
        informationDelivered: s.info,
        factReferences: s.refs || []
      }));
      mainQuestion = research.teluguScript.mainQuestion || mainQuestion;
      directAnswer = research.teluguScript.directAnswer || directAnswer;
    } else {
      throw new Error('Factual explainer requires verified research and configured Gemini API Gateway. Retry or switch to What-If Comedy mode.');
    }
  }

  const vStory = buildTopicAwareVisualStoryboard({ topic: tRes.topic, category: tRes.category, scenes: baseScenes });
  const vRes = visualStyleAgent(tRes.topic, tRes.category);
  const eRes = editCutAgent(tRes.category);
  const sRes = soundDesignAgent(tRes.topic, tRes.category);

  const characterBible = buildCharacterBible({
    topic: tRes.topic,
    rawCharacters: concept?.characters || []
  });
  const { scenePlans, warnings: plannerWarnings } = planVisualScenes({
    topic: tRes.topic,
    scenes: baseScenes,
    characterBible,
    defaultTransition: eRes.transition
  });
  const sceneValidation = validateScenePlans({
    topic: tRes.topic,
    contentMode,
    scenes: baseScenes,
    scenePlans,
    characterBible
  });

  const visualBible = {
    ...vStory.visualBible,
    world: fictional ? (scenePlans[0]?.environmentId || 'street_chaos') : vStory.visualBible.world,
    style: vRes.lemoStyle,
    pixelfx: vRes.pixelfx,
    characters: characterBible.characters,
    bibleHash: characterBible.bibleHash
  };

  const enrichedScenes = baseScenes.map((sc, idx) => {
    const vs = vStory.visualScenes[idx] || {};
    const sp = scenePlans[idx] || {};
    return {
      index: idx,
      purpose: sc.purpose || `Scene ${idx + 1}`,
      setupOrPayoff: sc.setupOrPayoff || '',
      theme: sp.environmentId || vs.environment || 'street_chaos',
      vo: sc.vo,
      narration_tts: sc.narration_tts || '',
      delivery_intent: sc.delivery_intent || 'storyteller',
      cap: sc.cap,
      storyEvent: sc.storyEvent || sc.informationDelivered || '',
      characterActions: sp.characters || sc.characterActions || [],
      informationDelivered: sc.informationDelivered || sc.cap,
      factReferences: sc.factReferences || [],
      visualPrompt: sc.visualDescription || vs.visual_prompt || '',
      environment: sp.environmentId || vs.environment || '',
      action: sp.characters?.[0]?.action || vs.action || '',
      cameraDirection: sp.cameraFraming || sc.cameraDirection || 'tracking',
      lighting: sp.lighting || visualBible.lighting,
      transition: sp.transition || eRes.transition,
      sfxCue: sp.sfxCue || (idx > 0 ? sRes.sfx : 'none'),
      scenePlan: sp
    };
  });

  const scriptValidation = fictional
    ? validateFictionScript({ ctaLine, scenes: enrichedScenes })
    : validateTenglishScript({
        mainQuestion,
        directAnswer,
        scenes: enrichedScenes.map((s) => ({
          narrationTenglish: s.vo,
          captionTenglish: s.cap,
          informationDelivered: s.informationDelivered
        }))
      });

  const factNote = !fictional && factCheck
    ? ` (${factCheck.verifiedClaims.length} verified, ${factCheck.mythologyClaims.length} traditional, ${factCheck.uncertainClaims.length} filtered)`
    : '';

  return {
    contentMode,
    fictional,
    category: tRes.category,
    topic: tRes.topic,
    concept,
    criticReport,
    ctaLine,
    mainQuestion,
    directAnswer,
    scriptValidation,
    scenes: enrichedScenes,
    scenePlans,
    characterBible,
    visualScenes: vStory.visualScenes,
    visualValidation: sceneValidation,
    visualWarnings: [...plannerWarnings, ...(sceneValidation.warnings || [])],
    visualBible,
    lemoStyle: vRes.lemoStyle,
    pixelfx: vRes.pixelfx,
    transition: eRes.transition,
    voice: sRes.voice,
    sound: sRes.sound,
    sfx: sRes.sfx,
    agentDecisions: [
      {
        agent: fictional ? 'FictionComedyWriter + ComedyCritic' : 'TopicDirectorAgent (factual)',
        decision: fictional
          ? `What-If Comedy (${contentMode}) · Score ${criticReport?.comedyScore || 8}/10 · ${scriptValidation.passed ? 'Validated' : 'Needs Review'}`
          : `Answer-First Script (${scriptValidation.passed ? 'Validated' : 'Needs Review'})${factNote}`
      },
      { agent: 'VisualStyleAgent (World + Lemo + PixelFX)', decision: `World "${visualBible.world}" · ${vRes.reason}` },
      { agent: 'EditCutAgent (Shotcraft)', decision: eRes.reason },
      { agent: 'SoundDesignAgent (TTS + Librosa)', decision: sRes.reason }
    ]
  };
}
