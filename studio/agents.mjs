import fs from 'node:fs';
import path from 'node:path';
import { buildTopicAwareVisualStoryboard } from './visual_director.mjs';
import { geminiWriteTeluguScript, validateTeluguScript } from './gemini.mjs';

const LEMO_STYLES_DIR = path.resolve('k:/reels/lemo-opuscar/styles');
const PIXELFX_FX_DIR = path.resolve('k:/reels/pixelfx/src/fx');
const SHOTCRAFT_BGM_DIR = path.resolve('k:/reels/video-shotcraft/assets/audio/bgm');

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

  const finalTopic = clean || 'Mysteries of Ancient India';
  const themesByCat = {
    ancient: ['moonlit', 'temple', 'ashram', 'dwarka', 'sunset', 'diya'],
    whatif: ['moonlit', 'dwarka', 'sunset', 'ashram', 'temple', 'diya'],
    trending: ['ashram', 'temple', 'dwarka', 'moonlit', 'sunset', 'diya'],
    facts: ['moonlit', 'ashram', 'dwarka', 'sunset', 'temple', 'diya']
  };
  const th = themesByCat[detectedCategory] || themesByCat.ancient;

  const scenes = [
    {
      purpose: 'Powerful curiosity hook',
      theme: th[0],
      vo: `${finalTopic} గురించి చాలా మందికి తెలియని ఒక షాకింగ్ రహస్యం మీకు తెలుసా?`,
      cap: `${finalTopic} gurinchi chala mandhiki teliyani oka shocking rahasyam meeku telusaa?`,
      visualPrompt: `Opening wide establishing shot of ${finalTopic} in ${th[0]} atmosphere`,
      cameraDirection: 'Slow cinematic push-in',
      lighting: 'Moonlit & warm rim glow'
    },
    {
      purpose: 'First surprising fact',
      theme: th[1],
      vo: 'దీని వెనుక ఉన్న అసలు కథ వింటే... మీరు ఖచ్చితంగా ఆశ్చర్యపోతారు!',
      cap: 'Deeni venuka unna asalu katha vinte... meeru khachithangaa aashcharyapothaaru!',
      visualPrompt: `Medium shot revealing architectural/scientific detail of ${finalTopic}`,
      cameraDirection: 'Gentle pan right',
      lighting: 'Warm amber key light'
    },
    {
      purpose: 'Second fact / explanation',
      theme: th[2],
      vo: 'శాస్త్రవేత్తలు మరియు పరిశోధకులు దీనిపై ఎన్నో ఆసక్తికరమైన విషయాలు కనుగొన్నారు.',
      cap: 'Shaastravetthalu mariyu parishodhakulu deenipai enno aasakthikaramaina vishayaalu kanugonnaaru.',
      visualPrompt: `Close-up analytical diorama of ${finalTopic} evidence`,
      cameraDirection: 'Rack focus push-in',
      lighting: 'Glowing diya & parchment light'
    },
    {
      purpose: 'Third fact / deeper revelation',
      theme: th[3],
      vo: 'సాధారణంగా మనం అనుకునే దానికంటే... ఇందులో ఉన్న లాజిక్ చాలా భిన్నంగా ఉంటుంది.',
      cap: 'Saadhaaranangaa manam anukune dhaanikante... indhulo unna logic chaala bhinnangaa untundhi.',
      visualPrompt: `Dramatic wide contrast shot of ${finalTopic}`,
      cameraDirection: 'Subtle crane lift',
      lighting: 'Deep teal & gold contrast'
    },
    {
      purpose: 'Fourth fact / twist',
      theme: th[4],
      vo: 'ఈ అద్భుతమైన విషయం తెలిసిన తర్వాత... అందరూ దీని గురించే మాట్లాడుకుంటున్నారు.',
      cap: 'Ee adbhuthamaina vishayam telisina tharvaatha... andharu deeni gurinche maatlaadukuntunnaaru.',
      visualPrompt: `Golden-hour silhouette framing the twist of ${finalTopic}`,
      cameraDirection: 'Slow zoom-in',
      lighting: 'Golden-hour silhouette'
    },
    {
      purpose: 'Thought-provoking ending',
      theme: th[5],
      vo: 'దీనిపై మీ అభిప్రాయం ఏంటో... క్రింద కామెంట్ చేయండి!',
      cap: 'Deenipai mee abhipraayam ento... krindha comment cheyyandi!',
      visualPrompt: `Warm diya-lit hero shot closing question on ${finalTopic}`,
      cameraDirection: 'Steady intimate push-in',
      lighting: 'Warm flickering oil lamp'
    }
  ];

  return {
    category: detectedCategory,
    topic: finalTopic,
    scenes,
    reason: `Generated 6-scene Telugu/Tenglish storyboard for "${finalTopic}" (${detectedCategory})`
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
  const voice = 'piper-venkatesh';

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
    voice,
    sound,
    sfx,
    reason: `Voice "${voice}" + BGM "${sound}" + Librosa SFX "${sfx}" (auto-ducked -14 LUFS)`
  };
}

/**
 * Master Orchestrator: Runs all 4 creative agents with shared Visual Bible
 */
export async function runAgentPipeline({ topic = '', category = 'ancient', topicBank, research = null, factCheck = null }) {
  const tRes = topicDirectorAgent(topic, category, topicBank);

  // Use Gemini Telugu Documentary Scriptwriter if GEMINI_API_KEY is configured,
  // or structured Answer-First Telugu script from research.teluguScript!
  let geminiScript = null;
  if (research) {
    try {
      geminiScript = await geminiWriteTeluguScript({ research, category: tRes.category });
    } catch {
      geminiScript = null;
    }
  }

  let baseScenes = tRes.scenes;
  let mainQuestion = research?.mainQuestion || '';
  let directAnswer = research?.directAnswer || '';

  if (geminiScript?.scenes?.length === 6) {
    baseScenes = geminiScript.scenes.map((s) => ({
      purpose: s.purpose,
      vo: s.narrationTelugu,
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
    directAnswer = research.teluguScript.mainQuestion ? research.teluguScript.directAnswer : directAnswer;
  } else if (factCheck?.approvedClaims?.length) {
    // Build Answer-First 6-scene script in pure Telugu script (vo) + Tenglish (cap)
    const topicClean = tRes.topic.replace(/\(.*?\)/g, '').trim();
    baseScenes = [
      { purpose: 'HOOK', vo: `${topicClean} గురించి చాలా మందికి తెలియని అసలు రహస్యం ఏంటో మీకు తెలుసా?`, cap: `${topicClean} gurinchi chala mandhiki teliyani asalu rahasyam ento meeku telusaa?`, informationDelivered: 'Introduces topic hook', factReferences: ['F1'] },
      { purpose: 'DIRECT ANSWER', vo: `దీనికి అసలు సమాధానం ఏంటంటే: ${topicClean} వెనుక ఒక ఖచ్చితమైన శాస్త్రీయ మరియు చారిత్రక నిజం ఉంది.`, cap: `Deeniki asalu samaadhaanam entante: ${topicClean} venuka oka khachithamaina scientific mariyu historical nijam undhi.`, informationDelivered: directAnswer || 'Direct answer delivered in Telugu', factReferences: ['F1'] },
      { purpose: 'EXPLANATION', vo: `శాస్త్రవేత్తలు మరియు పరిశోధకుల ప్రకారం, ఇది ఎలా పనిచేస్తుందో చూస్తే ప్రతి ఒక్కరూ ఆశ్చర్యపోతారు.`, cap: `Shaastravetthalu mariyu parishodhakula prakaaram, idhi elaa panichesthundho choosthe prathi okkaroo aashcharyapothaaru.`, informationDelivered: factCheck.approvedClaims[0]?.explanation || 'Mechanism explanation', factReferences: ['F1'] },
      { purpose: 'SUPPORTING FACTS', vo: `దీనికి సంబంధించిన ఆధారాలు మరియు గణాంకాలు ఈ విషయాన్ని పూర్తిగా నిరూపిస్తున్నాయి.`, cap: `Deeniki sambandhinchina aadhaaraalu mariyu ganaankaalu ee vishayaanni poorthigaa niroopisthunnaayi.`, informationDelivered: factCheck.approvedClaims[1]?.text || 'Supporting evidence', factReferences: ['F2'] },
      { purpose: 'SURPRISING REVELATION', vo: `అంతేకాదు, సాధారణంగా చాలా మంది అనుకునే దానికి భిన్నంగా ఇందులో మరో ఆశ్చర్యకరమైన కోణం కూడా ఉంది.`, cap: `Anthekaadhu, saadhaaranangaa chala mandhi anukune dhaaniki bhinnangaa indhulo maro aashcharyakaramaina konam kooda undhi.`, informationDelivered: factCheck.approvedClaims[2]?.text || 'Surprising verified connection', factReferences: ['F3'] },
      { purpose: 'CONCLUSION', vo: `ఈ విధంగా ${topicClean} గురించి మనం ఖచ్చితమైన ఆధారాలతో కొత్త విషయాలు నేర్చుకోవచ్చు.`, cap: `Ee vidhangaa ${topicClean} gurinchi manam khachithamaina aadhaaraalatho kottha vishayaalu nerchukovachu.`, informationDelivered: 'Concluding verified takeaway', factReferences: ['F1'] }
    ];
  }

  const vStory = buildTopicAwareVisualStoryboard({ topic: tRes.topic, category: tRes.category, scenes: baseScenes });
  const vRes = visualStyleAgent(tRes.topic, tRes.category);
  const eRes = editCutAgent(tRes.category);
  const sRes = soundDesignAgent(tRes.topic, tRes.category);

  const visualBible = {
    ...vStory.visualBible,
    style: vRes.lemoStyle,
    pixelfx: vRes.pixelfx
  };

  const enrichedScenes = baseScenes.map((sc, idx) => {
    const vs = vStory.visualScenes[idx] || {};
    return {
      index: idx,
      purpose: sc.purpose || ['HOOK', 'DIRECT ANSWER', 'EXPLANATION', 'SUPPORTING FACTS', 'SURPRISING REVELATION', 'CONCLUSION'][idx] || `Scene ${idx + 1}`,
      theme: vs.environment || sc.theme || 'scene',
      vo: sc.vo,
      cap: sc.cap,
      informationDelivered: sc.informationDelivered || sc.cap,
      factReferences: sc.factReferences || [],
      visualPrompt: sc.visualDescription || vs.visual_prompt || sc.visualPrompt,
      environment: vs.environment || '',
      action: vs.action || '',
      cameraDirection: sc.cameraDirection || vs.camera_movement || 'Smooth 2.5D camera push-in',
      lighting: vs.lighting || visualBible.lighting,
      transition: eRes.transition,
      sfxCue: idx > 0 ? sRes.sfx : 'none'
    };
  });

  const scriptValidation = validateTeluguScript({
    mainQuestion,
    directAnswer,
    scenes: enrichedScenes.map((s) => ({
      narrationTelugu: s.vo,
      captionTenglish: s.cap,
      informationDelivered: s.informationDelivered
    }))
  }, research);

  const factNote = factCheck
    ? ` (${factCheck.verifiedClaims.length} verified, ${factCheck.mythologyClaims.length} traditional, ${factCheck.uncertainClaims.length} filtered)`
    : '';

  return {
    category: tRes.category,
    topic: tRes.topic,
    mainQuestion,
    directAnswer,
    scriptValidation,
    scenes: enrichedScenes,
    visualScenes: vStory.visualScenes,
    visualValidation: vStory.validation,
    visualBible,
    lemoStyle: vRes.lemoStyle,
    pixelfx: vRes.pixelfx,
    transition: eRes.transition,
    voice: sRes.voice,
    sound: sRes.sound,
    sfx: sRes.sfx,
    agentDecisions: [
      { agent: 'TopicDirectorAgent (telugu-reel-scriptwriter)', decision: `Answer-First ${geminiScript ? 'Gemini' : 'Structured'} Script (${scriptValidation.passed ? 'Validated' : 'Needs Review'})${factNote}` },
      { agent: 'VisualStyleAgent (World + Lemo + PixelFX)', decision: `World "${visualBible.world}" · ${vRes.reason}` },
      { agent: 'EditCutAgent (Shotcraft)', decision: eRes.reason },
      { agent: 'SoundDesignAgent (TTS + Librosa)', decision: sRes.reason }
    ]
  };
}
