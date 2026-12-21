import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';
import {
  IS_SERVERLESS,
  PROJECT_ROOT,
  STUDIO_DIR,
  PUBLIC_DIR,
  JOBS_DIR,
  OUT_DIR,
  LEMO_STYLES_DIR,
  SHOTCRAFT_BGM_DIR,
  PIXELFX_SRC_DIR,
  RAPIER_DIR,
  CHROME_EXECUTABLE_PATH
} from './paths.mjs';

// Load backend .env files cleanly without overriding explicit process.env vars (local dev only)
if (!IS_SERVERLESS) {
  for (const envPath of [path.join(PROJECT_ROOT, '.env'), path.join(STUDIO_DIR, '.env')]) {
    if (fs.existsSync(envPath)) {
      for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
        if (m && !(m[1] in process.env)) {
          process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '').trim();
        }
      }
    }
  }
}
import { runAgentPipeline } from './agents.mjs';
import { getTrendingTopics, refreshTopics, pickWeightedTopic, getTopicHistory } from './topics.mjs';
import { researchAgent, factCheckAgent } from './research.mjs';
import { isFictionalMode } from './story_quality.mjs';
import { runProductionPipeline, resumeProductionPipeline, getJob, cancelJob, createProductionRecord } from './orchestrator.mjs';
import { buildTopicAwareHtml } from './scene_renderer.mjs';
import { getGeminiGateway } from './gemini_gateway.mjs';
import { geminiRegenerateScene } from './gemini.mjs';
import { generateVoice, getTtsHealth } from './tts/tts-gateway.mjs';

const PORT = Number(process.env.PORT || 3456);

const SHOTCRAFT_TRANSITIONS = ['whip-slide', 'iris-wipe', 'zoom-punch', 'crossfade'];

const SUITED_PIXELFX = {
  ancient: ['weather/fireflies', 'weather/god-rays', 'arcane/rune-circle', 'fire/spirit-flame', 'weather/falling-leaves'],
  whatif: ['weather/shooting-stars', 'weather/aurora', 'arcane/star-fall', 'arcane/portal', 'weather/storm'],
  trending: ['arcane/arcane-orb', 'arcane/portal', 'ui/confetti', 'fire/spirit-flame', 'weather/god-rays'],
  facts: ['weather/cherry-blossoms', 'weather/fireflies', 'weather/aurora', 'weather/god-rays', 'ui/confetti']
};

function getAvailablePixelfx() {
  const out = [];
  const fxRoot = path.join(PIXELFX_SRC_DIR, 'fx');
  if (!fs.existsSync(fxRoot)) return out;
  for (const cat of fs.readdirSync(fxRoot, { withFileTypes: true })) {
    if (!cat.isDirectory()) continue;
    for (const f of fs.readdirSync(path.join(fxRoot, cat.name))) {
      if (f.endsWith('.js') && !f.startsWith('_')) {
        out.push(`${cat.name}/${f.replace(/\.js$/, '')}`);
      }
    }
  }
  return out;
}

function pickSuitedPixelfx(category = 'ancient') {
  const pool = SUITED_PIXELFX[category] || SUITED_PIXELFX.ancient;
  const valid = pool.filter((id) => fs.existsSync(path.join(PIXELFX_SRC_DIR, 'fx', `${id}.js`)));
  return valid[Math.floor(Math.random() * valid.length)] || 'weather/fireflies';
}

const SUITED_STYLES = {
  ancient: ['shadow-puppet', 'gilded-illumination', 'woodcut', 'engraving', 'ink-wash', 'stained-glass', 'paper-lantern', 'ukiyoe', 'hd-2d'],
  whatif: ['scifi-toon', 'flat-space-explainer', 'flow-field', 'dark-documentary', 'hologram-hud', 'double-exposure', 'neon-tubes', 'cel-anime-80s'],
  trending: ['circuit-board', 'hologram-hud', 'swiss-motion', 'blueprint', 'ascii-crt', 'dark-keynote', 'neon-tubes', 'teardown'],
  facts: ['chalkboard', 'whiteboard', 'iso-infographic', 'risograph', 'sketchnote', 'watercolor', 'papercut-red', 'pop-art']
};

function getAllLemoStyles() {
  if (!fs.existsSync(LEMO_STYLES_DIR)) return [];
  return fs.readdirSync(LEMO_STYLES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== '_template')
    .map((d) => d.name);
}

function pickSuitedStyle(category = 'ancient') {
  const pool = SUITED_STYLES[category] || SUITED_STYLES.ancient;
  const available = pool.filter((s) => fs.existsSync(path.join(LEMO_STYLES_DIR, s)));
  const list = available.length ? available : getAllLemoStyles();
  return list[Math.floor(Math.random() * list.length)] || 'shadow-puppet';
}

try {
  fs.mkdirSync(JOBS_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
} catch {}

const TOPIC_BANK = {
  ancient: [
    {
      topic: 'Lepakshi Temple Hanging Pillar (అంతరిక్షంలో వేలాడే స్తంభం)',
      scenes: [
        { theme: 'moonlit', vo: 'ఆంధ్రప్రదేశ్‌లోని లేపాక్షి గుడిలో... నేలను తాకకుండా గాలిలో వేలాడే స్తంభం ఉందని మీకు తెలుసా?', cap: 'Andhra Pradesh loni Lepakshi gudilo... nelanu thaakakunda gaalilo velaade sthambham undhani meeku telusaa?' },
        { theme: 'temple', vo: '16వ శతాబ్దంలో విజయనగర రాజులు ఈ అద్భుతమైన వీరభద్ర ఆలయాన్ని నిర్మించారు.', cap: '16th century lo Vijayanagara raajulu ee adbhuthamaina Veerabhadra aalayam nirminchaaru.' },
        { theme: 'ashram', vo: 'అక్కడ ఉన్న 70 స్తంభాలలో... ఒక స్తంభం కింద నుండి మనం ఒక గుడ్డను అటు ఇటు లాగవచ్చు!', cap: 'Akkada unna 70 sthambhaalalo... oka sthambham kindha nundi manam oka guddani atu itu laagavachu!' },
        { theme: 'dwarka', vo: 'బ్రిటిష్ ఇంజనీర్లు దీని రహస్యం తెలుసుకోవడానికి కదిలించగా... గుడి మొత్తం కదిలిందట.', cap: 'British engineers deeni rahasyam telusukovadaaniki kadhilinchagaa... gudi mottham kadhilindhata.' },
        { theme: 'sunset', vo: 'ఆ ఒక్క స్తంభం పైకప్పు బరువును బ్యాలెన్స్ చేసే విధంగా శిల్పులు డిజైన్ చేశారు.', cap: 'Aa okka sthambham paikappu baruvunu balance chese vidhangaa shilpulu design chesaaru.' },
        { theme: 'diya', vo: 'మన ప్రాచీన శిల్పుల ఈ ఇంజనీరింగ్‌కు... మీరు ఏమని పేరు పెడతారు?', cap: 'Mana praacheena shilpula ee engineering ku... meeru emani peru pedathaaru?' }
      ]
    },
    {
      topic: 'Konark Sun Temple Sundial (సూర్య గడియారం రహస్యం)',
      scenes: [
        { theme: 'sunset', vo: 'ఒడిశాలోని కోణార్క్ సూర్య దేవాలయం... కేవలం గుడి మాత్రమే కాదు, ఒక ఖచ్చితమైన గడియారం!', cap: 'Odisha loni Konark Surya Devalayam... kevalam gudi maathrame kaadhu, oka khachithamaina gadiyaaram!' },
        { theme: 'temple', vo: '800 ఏళ్ల క్రితమే రాతి చక్రాల నీడతో... నిమిషాలతో సహా సమయాన్ని చూపించేలా కట్టారు.', cap: '800 ella krithame raathi chakraala needatho... nimishaalatho saha samayaanni choopinchelaa kattaaru.' },
        { theme: 'ashram', vo: 'ఇందులో ఉన్న 24 చక్రాలు... రోజులోని 24 గంటలకు ప్రతీకలుగా ఉంటాయి.', cap: 'Indhulo unna 24 chakraalu... rojuloni 24 gantalaku pratheekalugaa untaayi.' },
        { theme: 'moonlit', vo: 'రాత్రిపూట కూడా చంద్రుడి వెలుగుతో... సమయం చూసేలా దీనిని నిర్మించారని చెప్తారు.', cap: 'Raathripoota kooda chandrudu velugutho... samayam chooselaa deenini nirminchaarani chepthaaru.' },
        { theme: 'dwarka', vo: 'ఎలాంటి బ్యాటరీ లేకుండా... వందల ఏళ్లుగా పనిచేసే ఏకైక స్టోన్ క్లాక్ ఇది.', cap: 'Elaanti battery lekundaa... vandhala ellugaa panichese ekaika stone clock idhi.' },
        { theme: 'diya', vo: 'మీరు ఎప్పుడైనా కోణార్క్ సూర్య దేవాలయాన్ని చూశారా? కామెంట్ చేయండి!', cap: 'Meeru eppudaina Konark Surya Devalayaanni choosaaraa? Comment cheyyandi!' }
      ]
    }
  ],
  whatif: [
    {
      topic: 'What If Earth Stopped Spinning for 1 Second? (భూమి 1 సెకను ఆగిపోతే?)',
      scenes: [
        { theme: 'moonlit', vo: 'ఒకవేళ మన భూమి... కేవలం ఒక్క సెకను తిరగడం ఆగిపోతే ఏం జరుగుతుందో తెలుసా?', cap: 'Okavela mana bhoomi... kevalam okka second thiragadam aagipothe em jaruguthundho telusaa?' },
        { theme: 'dwarka', vo: 'భూమి గంటకు 1600 కిలోమీటర్ల వేగంతో తిరుగుతోంది... కాబట్టి మనం ఒక్కసారిగా గాలిలోకి ఎగిరిపోతాం!', cap: 'Bhoomi gantaku 1600 km vegamtho thiruguthondhi... kaabatti manam okkasaarigaa gaaliloki egiripothaam!' },
        { theme: 'sunset', vo: 'సముద్రాలన్నీ భయంకరమైన సునామీలుగా మారి... నగరాలను ముంచేస్తాయి.', cap: 'Samudraalanni bhayankaramaina tsunamilaagaa maari... nagaraalanu munchesthaayi.' },
        { theme: 'ashram', vo: 'ఆకాశంలో గంటకు వేల కిలోమీటర్ల వేగంతో భయంకరమైన గాలులు వీస్తాయి.', cap: 'Aakaashamlo gantaku vela km vegamtho bhayankaramaina gaalulu veesthaayi.' },
        { theme: 'temple', vo: 'కానీ మనం రోజూ భూమి తిరుగుతున్నా... ఆ వేగాన్ని అస్సలు ఫీల్ అవ్వకపోవడం ఒక అద్భుతం.', cap: 'Kaani manam roju bhoomi thiruguthunnaa... aa vegaanni assalu feel avvakapovadam oka adbhutham.' },
        { theme: 'diya', vo: 'ప్రకృతి బ్యాలెన్స్ ఎంత పవర్‌ఫుల్‌గా ఉందో... ఒక్కసారి ఆలోచించండి!', cap: 'Prakruthi balance entha powerful gaa undho... okkasaari aalochinchandi!' }
      ]
    },
    {
      topic: 'What If Humans Never Needed Sleep? (మనిషికి నిద్ర అవసరం లేకపోతే?)',
      scenes: [
        { theme: 'moonlit', vo: 'ఒకవేళ మనుషులకు అస్సలు నిద్ర అవసరం లేకపోతే... మన జీవితం ఎలా ఉండేది?', cap: 'Okavela manushulaku assalu nidhra avasaram lekapothe... mana jeevitham elaa undedhi?' },
        { theme: 'ashram', vo: 'మనం జీవితంలో మూడో వంతు సమయం నిద్రపోతాం... అంటే మనకు అదనంగా 25 ఏళ్లు దొరికేవి!', cap: 'Manam jeevithamlo moodo vanthu samayam nidhrapothaam... ante manaku adhanangaa 25 ellu dorikevi!' },
        { theme: 'temple', vo: 'కానీ ఆఫీసుల్లో 8 గంటల బదులు... 16 గంటలు పని చేయాల్సి వచ్చేదేమో!', cap: 'Kaani office llo 8 gantala badhulu... 16 gantalu pani cheyaalsi vachedhemo!' },
        { theme: 'dwarka', vo: 'కలలు అనేవి ఉండేవి కావు... మన మెదడు కొత్త విషయాలను మర్చిపోకుండా గుర్తుంచుకునేది.', cap: 'Kalalu anevi undevi kaavu... mana medhadu kottha vishayaalanu marchipokundaa gurthunchukunedhi.' },
        { theme: 'sunset', vo: 'రాత్రిపూట కూడా నగరాలన్నీ పగలు లాగే బిజీగా ఉండేవి.', cap: 'Raathripoota kooda nagaraalanni pagalu laage busy gaa undevi.' },
        { theme: 'diya', vo: 'మీకు నిద్ర లేకుండా 24 గంటలూ మేల్కొని ఉండటం ఇష్టమేనా?', cap: 'Meeku nidhra lekundaa 24 gantaloo melkoni undatam ishtamenaa?' }
      ]
    }
  ],
  trending: [
    {
      topic: 'AI Agents & 2026 Agency Revolution (2026 AI ఏజెంట్ల విప్లవం)',
      scenes: [
        { theme: 'ashram', vo: '2026లో టెక్నాలజీ ప్రపంచాన్ని మార్చేస్తున్న పదం ఏంటో తెలుసా? ఏజెన్సీ!', cap: '2026 lo technology prapanchaanni maarchesthunna padham ento telusaa? Agency!' },
        { theme: 'temple', vo: 'ఇప్పటివరకు మనం చాట్‌బాట్‌లను ప్రశ్నలు అడిగితే... అవి కేవలం సమాధానాలు ఇచ్చేవి.', cap: 'Ippativaraku manam chatbots ni prashnalu adigithe... avi kevalam samaadhaanaalu ichevi.' },
        { theme: 'dwarka', vo: 'కానీ ఇప్పుడు వస్తున్న AI ఏజెంట్లు... సొంతంగా ప్లాన్ చేసి, పనిని పూర్తి చేస్తున్నాయి.', cap: 'Kaani ippudu vasthunna AI agents... sonthangaa plan chesi, panini poorthi chesthunnaayi.' },
        { theme: 'moonlit', vo: 'కోడింగ్ నుండి వీడియో ఎడిటింగ్ వరకు... అన్నీ ఆటోమేటిక్‌గా జరిగిపోతున్నాయి.', cap: 'Coding nundi video editing varaku... anni automatic gaa jarigipothunnaayi.' },
        { theme: 'sunset', vo: 'ఇదే కారణంతో 2026లో మెరియం-వెబ్‌స్టర్ "ఏజెన్సీ"ని వర్డ్ ఆఫ్ ది ఇయర్‌గా ప్రకటించింది.', cap: 'Idhe kaaranamtho 2026 lo Merriam-Webster "Agency" ni Word of the Year gaa prakatinchindhi.' },
        { theme: 'diya', vo: 'మీరు మీ రోజువారీ పనిలో ఏ AI టూల్ వాడుతున్నారో కామెంట్ చేయండి!', cap: 'Meeru mee rojuvaari panilo e AI tool vaaduthunnaaro comment cheyyandi!' }
      ]
    }
  ],
  facts: [
    {
      topic: 'Why Space Is Completely Silent (అంతరిక్షంలో శబ్దం ఎందుకు వినిపించదు?)',
      scenes: [
        { theme: 'moonlit', vo: 'అంతరిక్షంలో ఎంత పెద్ద పేలుడు జరిగినా... ఒక్క చిన్న శబ్దం కూడా వినిపించదని తెలుసా?', cap: 'Antharikshamlo entha peddha peludu jariginaa... okka chinna shabdham kooda vinipinchadhani telusaa?' },
        { theme: 'dwarka', vo: 'శబ్దం ప్రయాణించాలంటే గాలి లేదా నీరు లాంటి మాధ్యమం ఖచ్చితంగా ఉండాలి.', cap: 'Shabdham prayaaninchaalante gaali ledhaa neeru laanti maadhyamam khachithangaa undaali.' },
        { theme: 'ashram', vo: 'కానీ స్పేస్‌లో పూర్తిగా శూన్యం ఉంటుంది... అక్కడ గాలి అణువులు అస్సలు ఉండవు.', cap: 'Kaani space lo poorthigaa shoonyam untundhi... akkada gaali anuvulu assalu undavu.' },
        { theme: 'sunset', vo: 'అంటే మీ పక్కనే ఒక రాకెట్ వెళ్లినా... మీకు పూర్తి నిశ్శబ్దం మాత్రమే ఉంటుంది!', cap: 'Ante mee pakkane oka rocket vellinaa... meeku poorthi nishabdham maathrame untundhi!' },
        { theme: 'temple', vo: 'అందుకే ఆస్ట్రోనాట్స్ ఒకరితో ఒకరు మాట్లాడుకోవడానికి రేడియో తరంగాలు వాడతారు.', cap: 'Andhuke astronauts okaritho okaru maatlaadukovadaaniki radio tarangaalu vaadathaaru.' },
        { theme: 'diya', vo: 'ఇలాంటి మరిన్ని మైండ్ బ్లోయింగ్ ఫ్యాక్ట్స్ కోసం ఫాలో అవ్వండి!', cap: 'Ilaanti marinni mind-blowing facts kosam follow avvandi!' }
      ]
    }
  ]
};

const jobs = new Map();

function sanitizeSlug(str) {
  return (str || 'reel')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'reel';
}

function buildHtml({ watermark, lemoStyle = 'shadow-puppet', transition = 'zoom-punch', pixelfx = 'weather/fireflies', scenes, starts, ends, totalDuration }) {
  const scenesJson = JSON.stringify(scenes.map((s) => s.cap));
  const startsJson = JSON.stringify(starts);
  const endsJson = JSON.stringify(ends);

  const styleFilter = (() => {
    if (['woodcut', 'engraving', 'ink-wash', 'archive-lighttable'].includes(lemoStyle)) return 'sepia(0.28) contrast(1.14) saturate(0.88)';
    if (['blueprint', 'hologram-hud', 'circuit-board', 'ascii-crt'].includes(lemoStyle)) return 'hue-rotate(-10deg) contrast(1.12) saturate(1.22)';
    if (['neon-tubes', 'scifi-toon', 'pop-art', 'risograph'].includes(lemoStyle)) return 'contrast(1.16) saturate(1.35)';
    if (['watercolor', 'paper-lantern', 'stained-glass', 'gilded-illumination'].includes(lemoStyle)) return 'saturate(1.18) brightness(1.03)';
    return 'contrast(1.06) saturate(1.1)';
  })();

  const themeSvgs = {
    moonlit: `
      <defs>
        <linearGradient id="sky_{I}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#070B24"/><stop offset="55%" stop-color="#13204F"/><stop offset="100%" stop-color="#091128"/>
        </linearGradient>
        <radialGradient id="glow_{I}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FFF7D6" stop-opacity="1"/><stop offset="40%" stop-color="#FDE68A" stop-opacity="0.4"/><stop offset="100%" stop-color="#13204F" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1160" height="2000" fill="url(#sky_{I})"/>
      <circle cx="820" cy="400" r="240" fill="url(#glow_{I})"/><circle cx="820" cy="400" r="88" fill="#FFFBEB"/>
      <path d="M0 1180 Q280 1040 580 1140 T1160 1100 L1160 1400 L0 1400 Z" fill="#0B1330"/>
      <rect x="0" y="1320" width="1160" height="260" fill="#0D1F4A"/>
      <path d="M0 1510 Q540 1450 1160 1530 L1160 2000 L0 2000 Z" fill="#060A17"/>
      <circle cx="580" cy="1120" r="160" fill="url(#glow_{I})" opacity="0.3"/>`,
    temple: `
      <defs>
        <linearGradient id="sky_{I}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1E1436"/><stop offset="55%" stop-color="#5B2438"/><stop offset="100%" stop-color="#1A0F14"/>
        </linearGradient>
      </defs>
      <rect width="1160" height="2000" fill="url(#sky_{I})"/>
      <rect x="650" y="680" width="380" height="520" fill="#1B1026" opacity="0.8"/>
      <path d="M680 680 Q840 520 1000 680 Z" fill="#1B1026" opacity="0.8"/>
      <rect x="720" y="760" width="36" height="54" fill="#FBBF24"/><rect x="810" y="760" width="36" height="54" fill="#FBBF24"/><rect x="900" y="760" width="36" height="54" fill="#FBBF24"/>
      <path d="M0 1260 Q580 1180 1160 1280 L1160 2000 L0 2000 Z" fill="#140C10"/>
      <rect x="130" y="620" width="80" height="720" fill="#291B18"/><rect x="330" y="620" width="80" height="720" fill="#291B18"/>`,
    ashram: `
      <defs>
        <linearGradient id="sky_{I}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1A0E07"/><stop offset="60%" stop-color="#3B1D0E"/><stop offset="100%" stop-color="#120904"/>
        </linearGradient>
        <radialGradient id="glow_{I}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FBBF24" stop-opacity="0.75"/><stop offset="100%" stop-color="#F59E0B" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1160" height="2000" fill="url(#sky_{I})"/>
      <rect x="90" y="180" width="90" height="1700" fill="#2A1409"/><rect x="980" y="180" width="90" height="1700" fill="#2A1409"/>
      <circle cx="290" cy="480" r="130" fill="url(#glow_{I})"/><circle cx="870" cy="480" r="130" fill="url(#glow_{I})"/>
      <circle cx="580" cy="860" r="260" fill="url(#glow_{I})"/>`,
    dwarka: `
      <defs>
        <linearGradient id="sky_{I}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#051322"/><stop offset="50%" stop-color="#0D344E"/><stop offset="100%" stop-color="#041926"/>
        </linearGradient>
        <linearGradient id="gold_{I}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FEF08A"/><stop offset="50%" stop-color="#F59E0B"/><stop offset="100%" stop-color="#92400E"/>
        </linearGradient>
      </defs>
      <rect width="1160" height="2000" fill="url(#sky_{I})"/>
      <rect x="240" y="840" width="130" height="440" fill="url(#gold_{I})" opacity="0.85"/>
      <polygon points="240,840 305,710 370,840" fill="#FDE68A"/>
      <rect x="460" y="680" width="240" height="600" fill="url(#gold_{I})"/>
      <polygon points="460,680 580,470 700,680" fill="#FEF08A"/>
      <rect x="780" y="810" width="140" height="470" fill="url(#gold_{I})" opacity="0.85"/>
      <polygon points="780,810 850,670 920,810" fill="#FDE68A"/>
      <path d="M0 1240 Q290 1190 580 1240 T1160 1240 L1160 2000 L0 2000 Z" fill="#072B40" opacity="0.92"/>`,
    sunset: `
      <defs>
        <linearGradient id="sky_{I}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3B1518"/><stop offset="55%" stop-color="#D97706"/><stop offset="100%" stop-color="#FDE68A"/>
        </linearGradient>
      </defs>
      <rect width="1160" height="2000" fill="url(#sky_{I})"/>
      <path d="M0 0 L420 0 Q390 480 340 1350 L1160 1350 L1160 2000 L0 2000 Z" fill="#140806"/>
      <circle cx="800" cy="840" r="140" fill="none" stroke="#FFFBEB" stroke-width="6" stroke-dasharray="24 14" opacity="0.75"/>`,
    diya: `
      <defs>
        <linearGradient id="sky_{I}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#120918"/><stop offset="60%" stop-color="#2B1410"/><stop offset="100%" stop-color="#0D0608"/>
        </linearGradient>
        <radialGradient id="glow_{I}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FEF08A" stop-opacity="0.95"/><stop offset="40%" stop-color="#F59E0B" stop-opacity="0.45"/><stop offset="100%" stop-color="#2B1410" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1160" height="2000" fill="url(#sky_{I})"/>
      <path d="M180 1600 L180 620 Q580 340 980 620 L980 1600" fill="none" stroke="#92400E" stroke-width="38"/>
      <circle cx="580" cy="960" r="320" fill="url(#glow_{I})"/>
      <path d="M510 1010 Q580 1070 650 1010 Z" fill="#D97706"/>
      <path d="M580 910 Q610 970 580 1005 Q550 970 580 910 Z" fill="#FEF08A"/>
      <text x="580" y="760" text-anchor="middle" fill="#FDE68A" font-family="Impact" font-size="60" letter-spacing="3">${watermark.toUpperCase()}</text>`
  };

  const sceneHtml = scenes.map((s, i) => {
    const svg = (themeSvgs[s.theme] || themeSvgs.moonlit).replaceAll('{I}', String(i));
    return `<div class="scene" id="scene-${i}"><div class="cam" id="cam-${i}"><svg width="1160" height="2000" viewBox="0 0 1160 2000">${svg}<g id="particles-${i}"></g></svg></div></div>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="te"><head><meta charset="UTF-8"/><style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:1080px;height:1920px;overflow:hidden;background:#090A12;font-family:'Segoe UI',sans-serif}
  #stage{position:relative;width:1080px;height:1920px;overflow:hidden;filter:${styleFilter}}
  .scene{position:absolute;inset:0;width:1080px;height:1920px;overflow:hidden;opacity:0}
  .cam{position:absolute;inset:-40px;width:1160px;height:2000px;transform-origin:center center}
  #watermark{position:absolute;left:46px;top:46px;z-index:60;font-size:34px;font-weight:700;color:rgba(255,255,255,0.58);text-shadow:0 2px 10px rgba(0,0,0,0.85)}
  #caption-wrap{position:absolute;left:84px;right:84px;bottom:340px;z-index:60;text-align:center}
  #caption-text{font-size:42px;font-weight:800;line-height:1.38;color:#FFF;text-shadow:0 3px 8px rgba(0,0,0,0.98),0 0 18px rgba(0,0,0,0.9)}
  .w-active{color:#F59E0B}.w-done{color:#FFF}.w-next{color:rgba(255,255,255,0.82)}
  #vignette{position:absolute;inset:0;z-index:45;background:radial-gradient(circle at 50% 45%,transparent 48%,rgba(5,6,12,0.65) 100%)}
  #pixelfx-canvas{position:absolute;inset:0;width:1080px;height:1920px;z-index:48;pointer-events:none;mix-blend-mode:screen;opacity:0.72;image-rendering:pixelated}
</style></head><body>
  <div id="stage">
    <div id="watermark">${watermark}</div>
    ${sceneHtml}
    <div id="vignette"></div>
    <canvas id="pixelfx-canvas" width="180" height="320"></canvas>
    <div id="caption-wrap"><div id="caption-text"></div></div>
  </div>
  <script type="module">
    import { createFrame, clearFrame, createFx, composite } from '/pixelfx/core/index.js';
    let fxMod = null;
    try { fxMod = await import('/pixelfx/fx/${pixelfx}.js'); } catch (e) {}
    const fxCanvas = document.getElementById('pixelfx-canvas');
    const fxCtx = fxCanvas.getContext('2d');
    const fxFrame = createFrame(180, 320);
    const fxImg = new ImageData(180, 320);
    let fxInst = fxMod ? createFx(fxMod, { x: 90, y: 170 }) : null;
    let lastFxT = 0;

    const TOTAL_DURATION = ${totalDuration};
    const SCENE_STARTS = ${startsJson};
    const SCENE_ENDS = ${endsJson};
    const CAPTIONS = ${scenesJson};
    const clamp = (v, a=0, b=1) => Math.max(a, Math.min(b, v));
    const particles = [];
    for (let s = 0; s < ${scenes.length}; s++) {
      const g = document.getElementById('particles-' + s);
      for (let i = 0; i < 16; i++) {
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('r', String(3 + (i % 4)));
        c.setAttribute('fill', '#FDE68A');
        g.appendChild(c);
        particles.push({ el: c, s, bx: (i*197)%1080+40, by: 400+((i*251)%950), sp: 1.1+(i%4)*0.35, ph: i*0.8 });
      }
    }
    window.__SET_TIME__ = function(t) {
      t = clamp(t, 0, TOTAL_DURATION);
      let activeIdx = 0;
      for (let i = 0; i < SCENE_STARTS.length; i++) if (t >= SCENE_STARTS[i]) activeIdx = i;
      const transMode = '${transition}';
      for (let i = 0; i < SCENE_STARTS.length; i++) {
        const sc = document.getElementById('scene-' + i);
        const cam = document.getElementById('cam-' + i);
        if (i === activeIdx) {
          const dt = t - SCENE_STARTS[i];
          const k = clamp(dt / 0.32);
          const ease = 1 - Math.pow(1 - k, 3);
          sc.style.opacity = transMode === 'crossfade' ? ease.toFixed(3) : '1';
          if (transMode === 'iris-wipe' && i > 0) {
            sc.style.clipPath = \`circle(\${(ease * 130).toFixed(1)}% at 50% 50%)\`;
          } else if (transMode === 'whip-slide' && i > 0) {
            sc.style.transform = \`translateX(\${((1 - ease) * 1080).toFixed(1)}px)\`;
          } else {
            sc.style.clipPath = 'none';
            sc.style.transform = 'none';
          }
          const p = clamp(dt / (SCENE_ENDS[i] - SCENE_STARTS[i]));
          const punch = (transMode === 'zoom-punch' && i > 0) ? (1.14 - 0.14 * ease) : 1.0;
          cam.style.transform = \`scale(\${((1 + 0.075*p) * punch).toFixed(4)}) translateX(\${(Math.sin(p*Math.PI)*(i%2===0?-12:12)).toFixed(1)}px)\`;
        } else {
          sc.style.opacity = '0';
        }
      }
      for (const pt of particles) {
        if (pt.s !== activeIdx) continue;
        pt.el.setAttribute('cx', (pt.bx + Math.sin(t*pt.sp+pt.ph)*26).toFixed(1));
        pt.el.setAttribute('cy', (pt.by + Math.cos(t*pt.sp*0.8+pt.ph)*20).toFixed(1));
        pt.el.setAttribute('opacity', (0.25 + 0.7*Math.abs(Math.sin(t*2.4+pt.ph))).toFixed(2));
      }
      const words = CAPTIONS[activeIdx].split(' ');
      const dur = SCENE_ENDS[activeIdx] - SCENE_STARTS[activeIdx];
      const prog = clamp((t - SCENE_STARTS[activeIdx]) / (dur * 0.92));
      const aw = Math.min(words.length - 1, Math.floor(prog * words.length));
      document.getElementById('caption-text').innerHTML = words.map((w, idx) =>
        idx === aw ? \`<span class="w-active">\${w}</span>\` : idx < aw ? \`<span class="w-done">\${w}</span>\` : \`<span class="w-next">\${w}</span>\`
      ).join(' ');

      if (fxInst) {
        if (t < lastFxT) {
          fxInst = createFx(fxMod, { x: 90, y: 170 });
          lastFxT = 0;
        }
        const dt = Math.max(0.001, t - lastFxT);
        fxInst.update(dt);
        if (fxInst.done && fxInst.done()) fxInst = createFx(fxMod, { x: 90, y: 170 });
        lastFxT = t;
        clearFrame(fxFrame);
        fxInst.draw(fxFrame, 'back');
        fxInst.draw(fxFrame, 'front');
        composite(fxFrame, fxImg.data, null);
        fxCtx.putImageData(fxImg, 0, 0);
      }
    };
    window.__SET_TIME__(0);
  </script>
</body></html>`;
}

async function runRenderJob(jobId, payload) {
  const job = jobs.get(jobId);
  const jobDir = path.join(JOBS_DIR, jobId);
  const framesDir = path.join(jobDir, 'frames');
  fs.mkdirSync(framesDir, { recursive: true });

  const log = (msg) => {
    job.logs.push(`[${new Date().toLocaleTimeString()}] ${msg}`);
  };

  try {
    const { topic, scenes, voice = 'te-IN-MohanNeural', sound = 'tanpura', sfx = 'whoosh-impact', watermark = '@manacontentbro', lemoStyle = 'shadow-puppet', transition = 'zoom-punch', pixelfx = 'weather/fireflies' } = payload;
    job.status = 'voiceover';
    log(`Style: ${lemoStyle} | Cut: ${transition} | FX: ${pixelfx} | SFX: ${sfx} | Generating voiceover (${voice})...`);

    const durs = [];
    const voFiles = [];
    for (let i = 0; i < scenes.length; i++) {
      const voPath = path.join(jobDir, `vo-${i}.mp3`);
      execSync(`edge-tts --voice ${voice} --rate="+6%" --text "${scenes[i].vo.replace(/"/g, '')}" --write-media "${voPath}"`);
      const d = parseFloat(execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${voPath}"`, { encoding: 'utf8' }).trim());
      durs.push(d);
      voFiles.push(voPath);
    }

    const totalVo = durs.reduce((a, b) => a + b, 0);
    const totalDuration = Number((totalVo + 0.5).toFixed(3));
    const starts = [];
    const ends = [];
    let cur = 0;
    for (let i = 0; i < durs.length; i++) {
      starts.push(Number(cur.toFixed(3)));
      cur += durs[i];
      ends.push(Number((i === durs.length - 1 ? totalDuration : cur).toFixed(3)));
    }

    const concatList = voFiles.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n');
    const concatTxt = path.join(jobDir, 'concat.txt');
    const syncedVo = path.join(jobDir, 'voiceover-synced.mp3');
    fs.writeFileSync(concatTxt, concatList);
    execSync(`ffmpeg -y -f concat -safe 0 -i "${concatTxt}" -c copy "${syncedVo}"`);
    log(`Voiceover ready (${totalDuration}s). Building 2.5D HTML composition...`);

    const htmlPath = path.join(jobDir, 'index.html');
    fs.writeFileSync(htmlPath, buildHtml({ watermark, lemoStyle, transition, pixelfx, scenes, starts, ends, totalDuration }));

    job.status = 'rendering_frames';
    const FPS = 30;
    const totalFrames = Math.round(FPS * totalDuration);
    job.totalFrames = totalFrames;

    const launchOpts = { headless: true, args: ['--no-sandbox', '--disable-gpu-sandbox'] };
    const resolvedChrome = CHROME_EXECUTABLE_PATH || (process.platform === 'win32' && fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe') ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : '');
    if (resolvedChrome) launchOpts.executablePath = resolvedChrome;
    const { chromium } = await import('playwright-core');
    const browser = await chromium.launch(launchOpts);
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    await page.goto(`http://localhost:${PORT}/jobs/${jobId}/index.html`, { waitUntil: 'networkidle' });

    for (let i = 0; i < totalFrames; i++) {
      await page.evaluate((sec) => window.__SET_TIME__(sec), i / FPS);
      await page.screenshot({ path: path.join(framesDir, `frame-${String(i).padStart(5, '0')}.png`), type: 'png' });
      job.frame = i + 1;
    }
    await browser.close();
    log(`Captured ${totalFrames} frames. Encoding MP4 with -14 LUFS audio...`);

    job.status = 'encoding';
    const outName = `${sanitizeSlug(topic)}-${Date.now().toString().slice(-4)}.mp4`;
    const outPath = path.join(OUT_DIR, outName);

    const bgmFile = path.join(SHOTCRAFT_BGM_DIR, `${sound}.mp3`);
    const bgmArg = fs.existsSync(bgmFile) ? bgmFile : sound;
    const mixedWav = path.join(jobDir, 'mixed-audio.wav');
    const cutsArg = starts.slice(1).join(',');
    log(`Mixing voiceover + Librosa RMS ducking + ${sfx} cut SFX...`);
    execSync(
      `python "${path.join(STUDIO_DIR, 'audio_fx.py')}" --vo "${syncedVo}" --cuts "${cutsArg}" --duration ${totalDuration} --bgm "${bgmArg}" --sfx "${sfx}" --out "${mixedWav}"`
    );

    execSync(
      `ffmpeg -y -framerate ${FPS} -i "${path.join(framesDir, 'frame-%05d.png')}" -i "${mixedWav}" -af "loudnorm=I=-14:TP=-1.0:LRA=7" -map 0:v -map 1:a -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -t ${totalDuration} "${outPath}"`
    );

    job.status = 'done';
    job.output = `/out/${outName}`;
    job.filename = outName;
    markTopicPublished(topic, outName);
    log(`Done! Saved ${outName}`);
  } catch (err) {
    job.status = 'error';
    job.error = String(err.message || err);
    log(`Error: ${job.error}`);
  }
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      try { resolve(JSON.parse(data || '{}')); } catch (e) { reject(e); }
    });
  });
}

export async function handleRequest(req, res) {
  try {
    return await _handleRequestInner(req, res);
  } catch (err) {
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
    }
    return res.end(JSON.stringify({ error: err?.message || 'Internal server error' }));
  }
}

async function _handleRequestInner(req, res) {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return fs.createReadStream(path.join(PUBLIC_DIR, 'index.html')).pipe(res);
  }

  if (req.method === 'GET' && url.pathname.startsWith('/js/')) {
    const rel = url.pathname.replace(/^\/js\//, '').replace(/\.\./g, '');
    const fp = path.join(PUBLIC_DIR, 'js', rel);
    if (!fs.existsSync(fp)) { res.writeHead(404); return res.end('Not found'); }
    const ct = fp.endsWith('.mjs') || fp.endsWith('.js') ? 'application/javascript; charset=utf-8'
      : fp.endsWith('.wasm') ? 'application/wasm'
      : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': ct, 'Access-Control-Allow-Origin': '*' });
    return fs.createReadStream(fp).pipe(res);
  }

  if (req.method === 'GET' && url.pathname.startsWith('/models/mithi-tiny/onnx/')) {
    const rel = url.pathname.replace(/^\/models\/mithi-tiny\/onnx\//, '').replace(/\.\./g, '');
    const fp = path.join(PROJECT_ROOT, 'models', 'mithi-tiny', 'onnx', rel);
    if (!fs.existsSync(fp)) { res.writeHead(404); return res.end('Not found'); }
    const ct = fp.endsWith('.json') ? 'application/json; charset=utf-8' : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': ct, 'Access-Control-Allow-Origin': '*' });
    return fs.createReadStream(fp).pipe(res);
  }

  if (req.method === 'GET' && url.pathname.startsWith('/pixelfx/')) {
    const rel = url.pathname.replace(/^\/pixelfx\//, '').replace(/\.\./g, '');
    const fp = path.join(PIXELFX_SRC_DIR, rel);
    if (!fs.existsSync(fp)) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': fp.endsWith('.js') ? 'application/javascript; charset=utf-8' : 'application/octet-stream' });
    return fs.createReadStream(fp).pipe(res);
  }

  if (req.method === 'GET' && url.pathname.startsWith('/rapier/')) {
    const rel = url.pathname.replace(/^\/rapier\//, '').replace(/\.\./g, '');
    const fp = path.join(RAPIER_DIR, rel);
    if (!fs.existsSync(fp)) { res.writeHead(404); return res.end('Not found'); }
    const ct = fp.endsWith('.js') ? 'application/javascript; charset=utf-8' : fp.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': ct });
    return fs.createReadStream(fp).pipe(res);
  }

  if (req.method === 'GET' && url.pathname.startsWith('/jobs/')) {
    const rel = url.pathname.replace(/^\/jobs\//, '').replace(/\.\./g, '');
    const fp = path.join(JOBS_DIR, rel);
    if (!fs.existsSync(fp)) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': fp.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
    return fs.createReadStream(fp).pipe(res);
  }

  if (req.method === 'GET' && url.pathname === '/api/health') {
    const gw = getGeminiGateway();
    const workerUrl = (process.env.RENDER_WORKER_URL || '').trim().replace(/\/$/, '');
    let workerStatus = { mode: IS_SERVERLESS ? (workerUrl ? 'hybrid-remote' : 'serverless-only') : 'local-node', connected: !IS_SERVERLESS };
    if (IS_SERVERLESS && workerUrl) {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 3500);
        const wr = await fetch(`${workerUrl}/api/health`, { signal: ctrl.signal });
        clearTimeout(t);
        workerStatus.connected = wr.ok;
      } catch {
        workerStatus.connected = false;
      }
    }
    let browserReady = false;
    let browserExe = '';
    if (!IS_SERVERLESS) {
      try {
        const { chromium } = await import('playwright-core');
        browserExe = CHROME_EXECUTABLE_PATH || chromium.executablePath();
        browserReady = Boolean(browserExe && fs.existsSync(browserExe));
      } catch {}
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      status: 'ok',
      version: '2.0.0',
      environment: IS_SERVERLESS ? 'vercel-serverless' : 'local-node',
      gemini: {
        configured: gw.validation.valid,
        configuredKeys: gw.config.credentials.length,
        defaultModel: gw.config.models.default
      },
      browser: { ready: browserReady, playwrightVersion: '1.66.0' },
      renderWorker: workerStatus,
      capabilities: {
        tenglishFictionWriter: gw.validation.valid,
        characterAnimation: true,
        localRenderAvailable: !IS_SERVERLESS || workerStatus.connected
      }
    }));
  }

  const workerUrl = (process.env.RENDER_WORKER_URL || '').trim().replace(/\/$/, '');
  const proxyToWorker = async (targetPath, method = req.method, rawBody = null) => {
    const headers = { 'Content-Type': req.headers['content-type'] || 'application/json' };
    if (process.env.RENDER_WORKER_SECRET) headers['x-worker-secret'] = process.env.RENDER_WORKER_SECRET;
    if (req.headers.range) headers['range'] = req.headers.range;
    const wRes = await fetch(`${workerUrl}${targetPath}`, {
      method,
      headers,
      body: rawBody ? JSON.stringify(rawBody) : undefined
    });
    const ct = wRes.headers.get('content-type') || 'application/json';
    res.writeHead(wRes.status, { 'Content-Type': ct });
    const buf = Buffer.from(await wRes.arrayBuffer());
    return res.end(buf);
  };

  if (req.method === 'GET' && url.pathname === '/api/videos') {
    if (IS_SERVERLESS && workerUrl) return proxyToWorker('/api/videos', 'GET');
    const files = fs.existsSync(OUT_DIR)
      ? fs.readdirSync(OUT_DIR)
          .filter((f) => f.endsWith('.mp4'))
          .map((f) => {
            const st = fs.statSync(path.join(OUT_DIR, f));
            return { name: f, url: `/out/${f}`, sizeMB: (st.size / 1048576).toFixed(1), mtime: st.mtimeMs };
          })
          .sort((a, b) => b.mtime - a.mtime)
      : [];
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ videos: files }));
  }

  if (req.method === 'GET' && url.pathname.startsWith('/out/')) {
    if (IS_SERVERLESS && workerUrl) return proxyToWorker(url.pathname, 'GET');
    const rel = path.normalize(url.pathname.replace(/^\/out\//, '')).replace(/^(\.\.(\/|\\|$))+/, '');
    const filePath = path.resolve(OUT_DIR, rel);
    if (!filePath.startsWith(path.resolve(OUT_DIR)) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404); return res.end('Not found');
    }
    const stat = fs.statSync(filePath);
    const ct = filePath.endsWith('.wav') ? 'audio/wav' : filePath.endsWith('.json') ? 'application/json' : 'video/mp4';
    const range = req.headers.range;
    if (range) {
      const [s, e] = range.replace(/bytes=/, '').split('-');
      const start = parseInt(s, 10);
      const end = e ? parseInt(e, 10) : stat.size - 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': ct
      });
      return fs.createReadStream(filePath, { start, end }).pipe(res);
    }
    res.writeHead(200, { 'Content-Length': stat.size, 'Content-Type': ct });
    return fs.createReadStream(filePath).pipe(res);
  }

  if (req.method === 'GET' && url.pathname === '/api/styles') {
    const bgmTracks = fs.existsSync(SHOTCRAFT_BGM_DIR)
      ? fs.readdirSync(SHOTCRAFT_BGM_DIR).filter((f) => f.endsWith('.mp3')).map((f) => f.replace(/\.mp3$/, ''))
      : ['cat-walk', 'tanpura', 'tech'];
    const lemo = getAllLemoStyles();
    const pfx = getAvailablePixelfx();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      styles: lemo.length ? lemo : SUITED_STYLES.whatif,
      suited: SUITED_STYLES,
      transitions: SHOTCRAFT_TRANSITIONS,
      bgmTracks,
      pixelfxList: pfx.length ? pfx : SUITED_PIXELFX.whatif
    }));
  }

  if (req.method === 'GET' && url.pathname === '/api/topics/trending') {
    try {
      const db = await getTrendingTopics();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        topics: db.topics || [],
        mode: db.mode,
        lastRefreshedAt: db.lastRefreshedAt,
        warnings: db.warnings || []
      }));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: e.message }));
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/topics/refresh') {
    try {
      const db = await refreshTopics({ forceLive: true });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        count: (db.topics || []).length,
        mode: db.mode,
        lastRefreshedAt: db.lastRefreshedAt,
        warnings: db.warnings || []
      }));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: e.message }));
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/topics/pick') {
    try {
      const body = await readJson(req).catch(() => ({}));
      const durationTarget = Number(body.durationTarget || 45);
      const picked = await pickWeightedTopic();
      const research = await researchAgent(picked.title, picked.globalCategory, {
        query: picked.query,
        country: picked.country,
        discoveredAt: picked.discoveredAt
      });
      const factCheck = factCheckAgent(research);
      const plan = await runAgentPipeline({
        topic: picked.title,
        category: picked.studioCategory || 'facts',
        durationTarget,
        topicBank: TOPIC_BANK,
        research,
        factCheck
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        ...plan,
        research,
        factCheck,
        picked: {
          title: picked.title,
          globalCategory: picked.globalCategory,
          studioCategory: picked.studioCategory,
          source: picked.source,
          country: picked.country,
          url: picked.url,
          interestScore: picked.interestScore,
          discoveredAt: picked.discoveredAt
        }
      }));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: e.message }));
    }
  }

  if (req.method === 'GET' && url.pathname === '/api/topics/history') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ history: getTopicHistory() }));
  }

  if (req.method === 'POST' && url.pathname === '/api/auto-direct') {
    try {
      const {
        topic = '',
        category = 'whatif',
        contentMode = 'whatif_comedy',
        comedyIntensity = 4,
        absurdityLevel = 4,
        scientificRealism = 1,
        durationTarget = 35
      } = await readJson(req);
      const fictional = isFictionalMode(contentMode);
      const research = fictional ? null : await researchAgent(topic, category);
      const factCheck = research ? factCheckAgent(research) : null;
      const plan = await runAgentPipeline({
        topic,
        category,
        contentMode,
        comedyIntensity: Number(comedyIntensity),
        absurdityLevel: Number(absurdityLevel),
        scientificRealism: Number(scientificRealism),
        durationTarget: Number(durationTarget),
        topicBank: TOPIC_BANK,
        research,
        factCheck
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ...plan, research, factCheck }));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: e.message }));
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/suggest-topic') {
    try {
      const { category = 'whatif', contentMode = 'whatif_comedy', comedyIntensity = 4, absurdityLevel = 4, scientificRealism = 1, durationTarget = 35 } = await readJson(req);
      const list = TOPIC_BANK[category] || TOPIC_BANK.whatif || TOPIC_BANK.ancient;
      const pick = list[Math.floor(Math.random() * list.length)];
      const fictional = isFictionalMode(contentMode);
      const research = fictional ? null : await researchAgent(pick.topic, category);
      const factCheck = research ? factCheckAgent(research) : null;
      const plan = await runAgentPipeline({
        topic: pick.topic,
        category,
        contentMode,
        comedyIntensity: Number(comedyIntensity),
        absurdityLevel: Number(absurdityLevel),
        scientificRealism: Number(scientificRealism),
        durationTarget: Number(durationTarget),
        topicBank: TOPIC_BANK,
        research,
        factCheck
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ...plan, research, factCheck }));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: e.message }));
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/generate-script') {
    try {
      const { topic = '', category = 'whatif', contentMode = 'whatif_comedy', comedyIntensity = 4, absurdityLevel = 4, scientificRealism = 1, durationTarget = 35 } = await readJson(req);
      const fictional = isFictionalMode(contentMode);
      const research = fictional ? null : await researchAgent(topic, category);
      const factCheck = research ? factCheckAgent(research) : null;
      const plan = await runAgentPipeline({
        topic,
        category,
        contentMode,
        comedyIntensity: Number(comedyIntensity),
        absurdityLevel: Number(absurdityLevel),
        scientificRealism: Number(scientificRealism),
        durationTarget: Number(durationTarget),
        topicBank: TOPIC_BANK,
        research,
        factCheck
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ...plan, research, factCheck }));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: e.message }));
    }
  }

  if (req.method === 'GET' && url.pathname === '/api/tts/health') {
    if (IS_SERVERLESS && workerUrl) return proxyToWorker('/api/tts/health', 'GET');
    const st = await getTtsHealth();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(st));
  }

  if (req.method === 'POST' && url.pathname === '/api/tts/generate') {
    try {
      const body = await readJson(req);
      if (IS_SERVERLESS && workerUrl) return proxyToWorker('/api/tts/generate', 'POST', body);
      if (IS_SERVERLESS) {
        res.writeHead(501, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          error: 'Server TTS requires Mithi Tiny worker (use Browser ONNX Preview or set RENDER_WORKER_URL).'
        }));
      }
      const safeJob = String(body.jobId || 'preview').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'preview';
      const safeScene = String(body.sceneId || 'scene-01').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32) || 'scene-01';
      const outPath = path.join(OUT_DIR, safeJob, 'voiceovers', `${safeScene}.wav`);
      const ttsRes = await generateVoice({
        provider: 'mithi-tiny',
        language: 'te',
        voice: 'satvik',
        text: body.text || '',
        tenglish: body.tenglish || '',
        gap: Number(body.gap ?? 0.15),
        jobId: safeJob,
        sceneId: safeScene,
        outputPath: outPath
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        success: true,
        provider: ttsRes.provider,
        voice: ttsRes.voice,
        language: ttsRes.language,
        audioUrl: `/out/${safeJob}/voiceovers/${safeScene}.wav`,
        durationSeconds: ttsRes.durationSeconds,
        sampleRate: ttsRes.sampleRate,
        generationTimeMs: ttsRes.generationTimeMs,
        cached: Boolean(ttsRes.cached)
      }));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: e.message }));
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/render') {
    const body = await readJson(req);
    if (IS_SERVERLESS) {
      if (workerUrl) return proxyToWorker('/api/render', 'POST', body);
      res.writeHead(501, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        error: 'Video rendering requires the local or Docker Node rendering worker (set RENDER_WORKER_URL on Vercel or run node studio/server.mjs locally).'
      }));
    }
    const expectedSecret = (process.env.RENDER_WORKER_SECRET || '').trim();
    if (expectedSecret && req.headers['x-worker-secret'] !== expectedSecret) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Invalid worker secret' }));
    }
    const jobId = `job-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    createProductionRecord(jobId);
    runProductionPipeline({ jobId, payload: body, topicBank: TOPIC_BANK, buildHtml: buildTopicAwareHtml, port: PORT });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ jobId }));
  }

  if (req.method === 'POST' && url.pathname.startsWith('/api/job/') && url.pathname.endsWith('/resume')) {
    if (IS_SERVERLESS && workerUrl) return proxyToWorker(url.pathname, 'POST');
    const parts = url.pathname.split('/');
    const id = parts[3];
    const job = getJob(id);
    if (!job) { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'Job not found' })); }
    resumeProductionPipeline({ jobId: id, buildHtml: buildTopicAwareHtml, port: PORT }).catch(() => {});
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ jobId: id, resumed: true }));
  }

  if (req.method === 'POST' && url.pathname.startsWith('/api/job/') && url.pathname.endsWith('/cancel')) {
    if (IS_SERVERLESS && workerUrl) return proxyToWorker(url.pathname, 'POST');
    const parts = url.pathname.split('/');
    const id = parts[3];
    const ok = cancelJob(id);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ cancelled: ok }));
  }

  if (req.method === 'GET' && url.pathname.startsWith('/api/job/')) {
    if (IS_SERVERLESS && workerUrl) return proxyToWorker(url.pathname, 'GET');
    const id = url.pathname.split('/').pop();
    const job = getJob(id);
    if (!job) { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'Job not found' })); }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(job));
  }

  const isAdminAuthorized = () => {
    const token = (process.env.ADMIN_API_TOKEN || '').trim();
    const host = req.socket?.remoteAddress || '';
    const isLocal = host === '127.0.0.1' || host === '::1' || host === '::ffff:127.0.0.1';
    if (!token && isLocal) return true;
    if (token && req.headers['x-admin-token'] === token) return true;
    return isLocal && !token;
  };

  if (req.method === 'GET' && url.pathname === '/api/gateway/status') {
    if (!isAdminAuthorized()) { res.writeHead(403); return res.end(JSON.stringify({ error: 'Admin access restricted' })); }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(getGeminiGateway().getStatus()));
  }

  if (req.method === 'GET' && url.pathname === '/api/gateway/stream') {
    if (!isAdminAuthorized()) { res.writeHead(403); return res.end(JSON.stringify({ error: 'Admin access restricted' })); }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    });
    const gw = getGeminiGateway();
    const send = (status) => {
      try { res.write(`data: ${JSON.stringify(status)}\n\n`); } catch {}
    };
    send(gw.getStatus());
    const onUpdate = (st) => send(st);
    gw.on('update', onUpdate);
    const heartbeat = setInterval(() => send(gw.getStatus()), 2500);
    req.on('close', () => {
      clearInterval(heartbeat);
      gw.off('update', onUpdate);
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/scene/regenerate') {
    try {
      const body = await readJson(req);
      const scene = await geminiRegenerateScene(body);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, scene }));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: e.message }));
    }
  }

  res.writeHead(404);
  res.end('Not found');
}

const server = http.createServer(handleRequest);

process.on('unhandledRejection', (err) => {
  console.error('[Server] Unhandled Rejection:', err?.message || err);
});
process.on('uncaughtException', (err) => {
  console.error('[Server] Uncaught Exception:', err?.message || err);
});

if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
  server.listen(PORT, () => {
    const gw = getGeminiGateway();
    console.log(`ManaContentBro Reel Studio running at http://localhost:${PORT}`);
    console.log(`[GeminiGateway] Configured keys: ${gw.config.credentials.length} (${gw.config.credentials.map((c) => `${c.id}:${c.masked}`).join(', ')})`);
  });
}
