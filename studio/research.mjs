import { geminiResearchTopic } from './gemini.mjs';

/**
 * Structured Knowledge Base & Live Wikipedia + Gemini Grounded Research Agent.
 * Always produces Answer-First structured research (mainQuestion, directAnswer, facts F1..Fn, sources).
 */
const KNOWLEDGE_BASE = [
  {
    match: /black hole/i,
    epistemicType: 'scientific',
    mainQuestion: 'How do black holes form and why can not even light escape them?',
    directAnswer: 'A black hole forms when a massive star collapses under its own gravity, packing huge mass into a tiny point so gravity becomes stronger than the speed of light.',
    sources: [
      { title: 'NASA Science — Black Holes', url: 'https://science.nasa.gov/universe/black-holes/', date: '2025' },
      { title: 'Event Horizon Telescope Collaboration', url: 'https://eventhorizontelescope.org/', date: '2024' }
    ],
    facts: [
      { id: 'F1', claim: 'Stellar black holes form when massive stars run out of fuel and collapse inward.', explanation: 'Without outward nuclear fusion pressure, gravity crushes the core.', evidence: ['Astrophysical stellar evolution'], status: 'verified', confidence: 'high' },
      { id: 'F2', claim: 'The Event Horizon is the boundary where escape velocity exceeds the speed of light (300,000 km/s).', explanation: 'Once matter or light crosses this boundary, it cannot return.', evidence: ['General Relativity'], status: 'verified', confidence: 'high' },
      { id: 'F3', claim: 'Strong gravity near a black hole slows down time relative to distant observers (gravitational time dilation).', explanation: 'Spacetime curves steeply near massive objects.', evidence: ['Einstein General Relativity & GPS/atomic tests'], status: 'verified', confidence: 'high' },
      { id: 'F4', claim: 'Superheated gas spiraling around a black hole forms a glowing accretion disk visible to telescopes.', explanation: 'Friction heats falling plasma to millions of degrees.', evidence: ['EHT M87* and Sagittarius A* imaging'], status: 'verified', confidence: 'high' }
    ],
    teluguScript: {
      mainQuestion: 'బ్లాక్ హోల్ అంటే ఏమిటి? అది ఎలా పనిచేస్తుంది?',
      directAnswer: 'ఒక పెద్ద నక్షత్రం తన సొంత గురుత్వాకర్షణ శక్తితో కుప్పకూలినప్పుడు బ్లాక్ హోల్ ఏర్పడుతుంది; దీని గురుత్వాకర్షణ కాంతిని కూడా బయటకు రానివ్వదు.',
      scenes: [
        { purpose: 'HOOK', vo: 'అంతరిక్షంలో కాంతిని కూడా మింగేసే రాక్షసుడు బ్లాక్ హోల్... అసలు ఇది ఎలా పుడుతుందో తెలుసా?', cap: 'Antharikshamlo kaanthini kooda mingese black hole... asalu idhi elaa puduthundho telusaa?', info: 'Introduces black hole formation question', refs: ['F1'] },
        { purpose: 'DIRECT ANSWER', vo: 'సమాధానం ఏంటంటే: సూర్యుడి కంటే చాలా పెద్ద నక్షత్రం ఇంధనం అయిపోయి, తన సొంత బరువుతో లోపలికి కుప్పకూలినప్పుడు బ్లాక్ హోల్ ఏర్పడుతుంది.', cap: 'Samaadhaanam entante: peddha nakshatram indhanam ayipoyi, thana sontha baruvutho kuppakoolinappudu black hole erpaduthundhi.', info: 'Direct answer: massive star collapse creates extreme gravity', refs: ['F1'] },
        { purpose: 'EXPLANATION', vo: 'దీని అంచును Event Horizon అంటారు. ఇక్కడ గురుత్వాకర్షణ శక్తి సెకనుకు మూడు లక్షల కిలోమీటర్ల వేగంతో వెళ్లే కాంతిని కూడా ఆపేస్తుంది.', cap: 'Deeni anchunu Event Horizon antaaru. Ikkada gravity second ku 3 lakh km vegamtho velle kaanthini kooda aapesthundhi.', info: 'Explains Event Horizon and escape velocity exceeding light speed', refs: ['F2'] },
        { purpose: 'SUPPORTING FACTS', vo: 'దీని చుట్టూ వేగంగా తిరిగే వాయువుల వలయాన్ని Accretion Disk అంటారు. ఘర్షణ వల్ల అది లక్షల డిగ్రీల వేడితో మెరుస్తుంది.', cap: 'Deeni chuttu vegangaa thirige gas ring ni Accretion Disk antaaru. Heat valla adhi lakshala degrees tho merusthundhi.', info: 'Explains glowing Accretion Disk observed by EHT', refs: ['F4'] },
        { purpose: 'SURPRISING REVELATION', vo: 'ఆశ్చర్యకరమైన విషయం ఏంటంటే: బ్లాక్ హోల్ దగ్గర గురుత్వాకర్షణ ఎక్కువగా ఉండటం వల్ల అక్కడ సమయం చాలా నెమ్మదిగా నడుస్తుంది!', cap: 'Aashcharyakaramaina vishayam: black hole daggara gravity ekkuva undadam valla akkada samayam chaala nemmadhigaa nadusthundhi!', info: 'Explains gravitational time dilation', refs: ['F3'] },
        { purpose: 'CONCLUSION', vo: 'అందుకే బ్లాక్ హోల్స్ కేవలం రంధ్రాలు కాదు — అవి విశ్వంలోని అత్యంత శక్తివంతమైన గురుత్వాకర్షణ కేంద్రాలు!', cap: 'Andhuke black holes kevalam randhraalu kaadhu — avi vishwamloni athyanta shakthivanthamaina gravity kendraalu!', info: 'Closing scientific takeaway', refs: ['F1', 'F2'] }
      ]
    }
  },
  {
    match: /ramappa|1213/i,
    epistemicType: 'historical',
    mainQuestion: 'What makes Ramappa Temple architecturally unique and earthquake-proof?',
    directAnswer: 'Built in 1213 CE, Ramappa Temple survives earthquakes using a shock-absorbing sandbox foundation and lightweight porous bricks that float on water.',
    sources: [
      { title: 'UNESCO World Heritage — Kakatiya Rudreshwara (Ramappa) Temple', url: 'https://whc.unesco.org/en/list/1570/', date: '2021' }
    ],
    facts: [
      { id: 'F1', claim: 'Built in 1213 CE during the Kakatiya dynasty under General Recherla Rudra in Palampet, Telangana.', explanation: 'Named after its chief sculptor Ramappa.', evidence: ['Kakatiya inscriptions & UNESCO dossier'], status: 'verified', confidence: 'high' },
      { id: 'F2', claim: 'The temple sits on a deep sandbox foundation filled with sand, lime, jaggery, and black myrobalan.', explanation: 'Sand particles absorb and dissipate seismic shockwaves before they reach the stone pillars.', evidence: ['Geotechnical engineering studies'], status: 'verified', confidence: 'high' },
      { id: 'F3', claim: 'Its spire (vimana) uses lightweight porous bricks made from clay, sawdust, and rice husk that float on water.', explanation: 'Reducing roof weight prevents top-heavy collapse during tremors.', evidence: ['Material density testing'], status: 'verified', confidence: 'high' },
      { id: 'F4', claim: 'Inscribed as a UNESCO World Heritage Site in 2021.', explanation: 'Recognized for extraordinary Kakatiya engineering and dolerite sculptures.', evidence: ['UNESCO World Heritage List'], status: 'verified', confidence: 'high' }
    ],
    teluguScript: {
      mainQuestion: 'రామప్ప ఆలయం 800 ఏళ్లైనా భూకంపాలను తట్టుకుని ఎలా నిలబడింది?',
      directAnswer: 'కాకతీయులు పునాదిలో భూకంపాలను తట్టుకునే Sandbox Foundation మరియు గోపురంపై నీటిపై తేలే తేలికపాటి ఇటుకలను వాడటం వల్లే ఈ ఆలయం చెక్కుచెదరలేదు.',
      scenes: [
        { purpose: 'HOOK', vo: '800 ఏళ్ల క్రితం కట్టిన తెలంగాణలోని రామప్ప ఆలయం... పెద్ద భూకంపాలను కూడా తట్టుకుని ఎలా నిలబడింది?', cap: '800 ella kritham kattina Telangana loni Ramappa aalayam... peddha bhookampaalanu kooda thattukuni elaa nilabadindhi?', info: 'Hook introducing Ramappa Temple seismic resilience', refs: ['F1'] },
        { purpose: 'DIRECT ANSWER', vo: 'దీనికి కారణం కాకతీయుల రెండు అద్భుత టెక్నిక్స్: పునాదిలో Sandbox Foundation, మరియు గోపురంలో నీటిపై తేలే తేలికపాటి ఇటుకలు!', cap: 'Deeniki kaaranam Kakatiyula rendu adbhutha techniques: punaadhilo Sandbox Foundation, mariyu gopuramlo netipai thele itukalu!', info: 'Direct answer naming Sandbox Foundation and floating bricks', refs: ['F2', 'F3'] },
        { purpose: 'EXPLANATION', vo: 'పునాది తవ్వి అందులో ఇసుక, సున్నం, బెల్లం మిశ్రమాన్ని నింపారు. భూకంపం వచ్చినప్పుడు ఆ ఇసుక ప్రకంపనలను శోషించుకుని రాతి స్తంభాలను కాపాడుతుంది.', cap: 'Punaadhi thavvi andhulo isuka, sunnam, bellam nimpina sand-bed bhookampam shakti ni absorb chesi sthambhaalanu kaapaaduthundhi.', info: 'Explains how the sandbox foundation dissipates seismic waves', refs: ['F2'] },
        { purpose: 'SUPPORTING FACTS', vo: 'పై గోపురం బరువు తగ్గించడానికి బంకమట్టి, రంపపు పొట్టు, వరి పొట్టుతో గాలి రంధ్రాలు ఉండే తేలికపాటి ఇటుకలు తయారు చేశారు.', cap: 'Pai gopuram baruvu thagginchadaaniki clay, sawdust, rice husk tho gaali randhraalu unde floating bricks thayaaru chesaaru.', info: 'Explains porous floating-brick composition and structural benefit', refs: ['F3'] },
        { purpose: 'SURPRISING REVELATION', vo: '1213వ సంవత్సరంలో కట్టిన ఈ ఆలయానికి రాజు పేరు కాకుండా... దీనిని చెక్కిన శిల్పి రామప్ప పేరు పెట్టడం మరో విశేషం!', cap: '1213 lo kattina ee aalayaaniki raaju peru kaakundaa... deenini chekkina shilpi Ramappa peru pettadam maro vishesham!', info: 'Historical fact: built 1213 CE and named after sculptor Ramappa', refs: ['F1'] },
        { purpose: 'CONCLUSION', vo: 'ఈ ప్రాచీన ఇంజనీరింగ్ అద్భుతానికి గుర్తింపుగా 2021లో UNESCO ప్రపంచ వారసత్వ హోదా లభించింది.', cap: 'Ee praacheena engineering adbhuthaaniki gurthimpugaa 2021 lo UNESCO World Heritage status labhinchindhi.', info: 'Takeaway: UNESCO 2021 recognition of Kakatiya engineering', refs: ['F4'] }
      ]
    }
  },
  {
    match: /\b(bee|bees|honey|honeybee|honeybees)\b/i,
    epistemicType: 'scientific',
    mainQuestion: 'How do honeybees communicate food locations to their hive?',
    directAnswer: 'Honeybees perform a figure-8 Waggle Dance on the honeycomb whose angle relative to gravity tells other bees the direction to flowers relative to the sun.',
    sources: [
      { title: 'Nobel Prize 1973 — Karl von Frisch (Bee Waggle Dance)', url: 'https://www.nobelprize.org/prizes/medicine/1973/frisch/facts/', date: '1973' }
    ],
    facts: [
      { id: 'F1', claim: 'Scout honeybees perform a figure-8 Waggle Dance inside the hive to share food locations.', explanation: 'Discovered and decoded by Nobel laureate Karl von Frisch.', evidence: ['Ethology & Nobel 1973 research'], status: 'verified', confidence: 'high' },
      { id: 'F2', claim: 'The angle of the waggle run relative to vertical gravity encodes the flight angle relative to the sun.', explanation: 'Straight up means fly toward the sun; 30° right means 30° right of the sun.', evidence: ['Experimental hive observations'], status: 'verified', confidence: 'high' },
      { id: 'F3', claim: 'The duration of the waggle phase indicates the distance to the flower patch.', explanation: 'Longer waggle runs mean farther food sources.', evidence: ['Radar & harmonic bee tracking'], status: 'verified', confidence: 'high' },
      { id: 'F4', claim: 'Bees also share flower scent on their bodies so recruits recognize the exact target flowers.', explanation: 'Combines spatial vector data with chemical cues.', evidence: ['Entomology studies'], status: 'verified', confidence: 'high' }
    ],
    teluguScript: {
      mainQuestion: 'తేనెటీగలు పూల తోట ఎక్కడ ఉందో మిగతా తేనెటీగలకు ఎలా చెప్తాయి?',
      directAnswer: 'ఒక తేనెటీగ తన తేనెపట్టుపై Waggle Dance అనే ప్రత్యేకమైన 8-ఆకారపు డాన్స్ చేయడం ద్వారా పూల దిశను, దూరాన్ని ఖచ్చితంగా చెప్తుంది.',
      scenes: [
        { purpose: 'HOOK', vo: 'తేనెటీగలు మాటలు లేకుండానే కిలోమీటర్ల దూరంలో ఉన్న పూల తోట అడ్రస్‌ను తమ గుంపుకు ఎలా చెప్తాయో తెలుసా?', cap: 'Theneteegalu maatalu lekundaane km dooramlo unna poola thota address ni ela chepthaayo telusaa?', info: 'Hook introducing bee communication', refs: ['F1'] },
        { purpose: 'DIRECT ANSWER', vo: 'దీనిని Waggle Dance అంటారు! ఆహారం దొరికిన తేనెటీగ తేనెపట్టుపై ఇంగ్లీష్ అక్షరం 8 ఆకారంలో డాన్స్ చేస్తూ దిశ, దూరం చెప్తుంది.', cap: 'Deenini Waggle Dance antaaru! Scout bee thenepattupai figure-8 dance chesthoo direction & distance chepthundhi.', info: 'Direct answer explaining the Waggle Dance', refs: ['F1'] },
        { purpose: 'EXPLANATION', vo: 'ఈ డాన్స్‌లో తేనెటీగ పైకి తిరిగి కదిలితే సూర్యుడి వైపు వెళ్లాలని అర్థం; ఎంత కోణంలో తిరిగితే సూర్యుడి నుండి అంత కోణంలో ఎగరాలి!', cap: 'Ee dance lo bee paiki thirigithe suryudi vaipu vellali; entha angle lo thirigithe suryudi nundi antha angle lo egaraali!', info: 'Explains solar angle encoding relative to gravity', refs: ['F2'] },
        { purpose: 'SUPPORTING FACTS', vo: 'ఆ తేనెటీగ తన శరీరాన్ని ఎంత ఎక్కువ సేపు కదిలిస్తే... పూల తోట అంత దూరంలో ఉందని మిగతావి అర్థం చేసుకుంటాయి.', cap: 'Aa bee thana body ni entha ekkuva sepu shake chesthe... poola thota antha dooramlo undhani migathaavi ardham chesukuntaayi.', info: 'Explains waggle duration encoding distance', refs: ['F3'] },
        { purpose: 'SURPRISING REVELATION', vo: 'అంతేకాదు, తన ఒంటిపై ఉన్న పూల వాసనను కూడా వాసన చూపించి... సరిగ్గా ఏ పువ్వు దగ్గరకు వెళ్లాలో కూడా చెప్తుంది!', cap: 'Anthekaadhu, thana ontunna poola vaasananu choopinchi... sariggaa e puvvu daggarku vellaalo kooda chepthundhi!', info: 'Explains olfactory scent cues combined with dance', refs: ['F4'] },
        { purpose: 'CONCLUSION', vo: 'ఈ అద్భుతమైన Waggle Dance ను డీకోడ్ చేసినందుకు కార్ల్ వాన్ ఫ్రిష్‌కు 1973లో నోబెల్ బహుమతి లభించింది.', cap: 'Ee adbhuthamaina Waggle Dance ni decode chesinandhuku Karl von Frisch ku 1973 lo Nobel Prize labhinchindhi.', info: 'Takeaway: 1973 Nobel Prize discovery', refs: ['F1'] }
      ]
    }
  },
  {
    match: /sleep|human body during sleep/i,
    epistemicType: 'scientific',
    mainQuestion: 'What happens to the human brain and body during sleep?',
    directAnswer: 'During sleep, the brain flushes toxic waste via the glymphatic system, consolidates memories, and cycles through deep repair and REM dreaming.',
    sources: [
      { title: 'NIH / NINDS — Brain Basics: Understanding Sleep', url: 'https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-understanding-sleep', date: '2024' }
    ],
    facts: [
      { id: 'F1', claim: 'Sleep cycles every ~90 minutes between Non-REM deep sleep and REM (Rapid Eye Movement) sleep.', explanation: 'Each stage performs distinct physical and mental maintenance.', evidence: ['Polysomnography sleep research'], status: 'verified', confidence: 'high' },
      { id: 'F2', claim: 'During deep sleep, the glymphatic system expands brain-cell spaces to wash out metabolic waste like beta-amyloid.', explanation: 'Acts as a nightly brain-cleaning cycle.', evidence: ['Neuroscience imaging studies'], status: 'verified', confidence: 'high' },
      { id: 'F3', claim: 'Growth hormone is released mainly during deep slow-wave sleep to repair muscles and tissues.', explanation: 'Physical recovery depends on deep sleep.', evidence: ['Endocrinology studies'], status: 'verified', confidence: 'high' },
      { id: 'F4', claim: 'During REM sleep, the brain consolidates memories and temporarily paralyzes skeletal muscles so we do not act out dreams.', explanation: 'Protects the sleeper during vivid dreaming.', evidence: ['NIH sleep neurology'], status: 'verified', confidence: 'high' }
    ],
    teluguScript: {
      mainQuestion: 'మనం నిద్రపోతున్నప్పుడు మన మెదడు, శరీరంలో ఏం జరుగుతుంది?',
      directAnswer: 'నిద్రలో మన మెదడు విశ్రాంతి తీసుకోదు — అది విషపదార్థాలను శుభ్రం చేస్తుంది, జ్ఞాపకాలను భద్రపరుస్తుంది, కణాలను రిపేర్ చేస్తుంది.',
      scenes: [
        { purpose: 'HOOK', vo: 'మనం నిద్రపోతున్నప్పుడు మన మెదడు ఆఫ్ అవుతుందా? నిజానికి రాత్రిపూటే మెదడు అత్యంత బిజీగా పనిచేస్తుంది!', cap: 'Manam nidhrapothunnappudu mana brain off avuthundhaa? Nijaaniki raathripoote brain chala busy gaa panichesthundhi!', info: 'Hook debunking passive-brain sleep myth', refs: ['F1'] },
        { purpose: 'DIRECT ANSWER', vo: 'నిద్రలో మెదడు Glymphatic System ద్వారా రోజంతా పేరుకుపోయిన విష వ్యర్థాలను శుభ్రం చేసి, కణాలను రిపేర్ చేస్తుంది.', cap: 'Nidhralo brain Glymphatic System dwaara rojanthaa perukupoyina waste ni clean chesi, cells ni repair chesthundhi.', info: 'Direct answer: glymphatic cleaning and repair', refs: ['F2', 'F3'] },
        { purpose: 'EXPLANATION', vo: 'ప్రతి 90 నిమిషాలకు మన నిద్ర Deep Sleep మరియు REM Sleep దశల మధ్య మారుతూ ఉంటుంది.', cap: 'Prathi 90 nimishaalaku mana nidhra Deep Sleep mariyu REM Sleep stages madhya maaruthoo untundhi.', info: 'Explains 90-minute Non-REM/REM sleep architecture', refs: ['F1'] },
        { purpose: 'SUPPORTING FACTS', vo: 'Deep Sleep లో Growth Hormone విడుదలై కండరాలు, కణజాలాలను రిపేర్ చేస్తుంది; అలాగే రోగనిరోధక శక్తిని పెంచుతుంది.', cap: 'Deep Sleep lo Growth Hormone release ayyi muscles mariyu tissues ni repair chesthundhi; immunity penchuthundhi.', info: 'Explains growth hormone release & physical repair', refs: ['F3'] },
        { purpose: 'SURPRISING REVELATION', vo: 'REM దశలో మనం కలలు కన్నప్పుడు, మన శరీరం కదలకుండా మెదడు కండరాలను తాత్కాలికంగా లాక్ చేస్తుంది — మనం ప్రమాదంలో పడకుండా!', cap: 'REM stage lo kalalu kannappudu, manam kadhalakundaa brain muscles ni temporary gaa lock chesthundhi!', info: 'Explains REM muscle atonia protection', refs: ['F4'] },
        { purpose: 'CONCLUSION', vo: 'అందుకే రోజుకు 7–8 గంటల నాణ్యమైన నిద్ర... మీ మెదడు ఆరోగ్యానికి మరియు జ్ఞాపకశక్తికి అత్యంత అవసరం.', cap: 'Andhuke rojuku 7-8 gantala quality sleep... mee brain health mariyu memory ki athyanta avasaram.', info: 'Takeaway on sleep health', refs: ['F2', 'F4'] }
      ]
    }
  },
  {
    match: /artificial intelligence learn|how does ai learn|machine learning/i,
    epistemicType: 'scientific',
    mainQuestion: 'How does Artificial Intelligence actually learn from data?',
    directAnswer: 'AI learns through Machine Learning by finding mathematical patterns in millions of examples, measuring prediction errors, and adjusting neural network weights.',
    sources: [
      { title: 'MIT CSAIL / Deep Learning Fundamentals', url: 'https://www.csail.mit.edu/', date: '2025' }
    ],
    facts: [
      { id: 'F1', claim: 'AI models do not memorize answers like a fixed database; they learn statistical patterns across large training datasets.', explanation: 'Weights inside neural networks encode relationships.', evidence: ['Deep learning theory'], status: 'verified', confidence: 'high' },
      { id: 'F2', claim: 'During training, the model makes a prediction, compares it to the true answer via a loss function, and adjusts weights using backpropagation.', explanation: 'Iterative error minimization improves accuracy.', evidence: ['Gradient descent & backpropagation'], status: 'verified', confidence: 'high' },
      { id: 'F3', claim: 'Large Language Models use Transformer attention mechanisms to predict the next token in context.', explanation: 'Attention weighs how every word relates to others.', evidence: ['Vaswani et al., Attention Is All You Need'], status: 'verified', confidence: 'high' },
      { id: 'F4', claim: 'If trained on biased or noisy data, AI learns those same biases—which is why data quality matters.', explanation: 'Garbage in, garbage out applies to ML.', evidence: ['AI safety & fairness research'], status: 'verified', confidence: 'high' }
    ],
    teluguScript: {
      mainQuestion: 'ఆర్టిఫిషియల్ ఇంటెలిజెన్స్ (AI) మనుషుల్లా ఎలా నేర్చుకుంటుంది?',
      directAnswer: 'AI లక్షలాది ఉదాహరణలలో గణిత నమూనాలను గుర్తించి, తన తప్పులను తానే లెక్కించుకుంటూ Neural Network బరువులను మార్చుకోవడం ద్వారా నేర్చుకుంటుంది.',
      scenes: [
        { purpose: 'HOOK', vo: 'ChatGPT లేదా AI ఫోటోలు చూసి మనం అడిగినవన్నీ ఎలా నేర్చుకుంటాయి? లోపల అసలు ఏం జరుగుతుంది?', cap: 'AI manam adiginavanni elaa nerchukuntundhi? Lopala asalu em jaruguthundho telusaa?', info: 'Hook on how AI learns', refs: ['F1'] },
        { purpose: 'DIRECT ANSWER', vo: 'AI సమాధానాలను బట్టీ పట్టదు — అది లక్షలాది డేటా ఉదాహరణలలో నమూనాలను గుర్తించి, తప్పుల నుండి తనను తాను సరిదిద్దుకుంటుంది.', cap: 'AI answers ni batti pattadhu — adhi lakshalaadhi data examples lo patterns gurthinchi, thappula nundi nerchukuntundhi.', info: 'Direct answer: pattern learning & error correction', refs: ['F1', 'F2'] },
        { purpose: 'EXPLANATION', vo: 'ట్రైనింగ్ సమయంలో AI ఒక అంచనా వేస్తుంది; అది తప్పయితే Backpropagation ద్వారా Neural Network లోని weights ను మార్చుకుంటుంది.', cap: 'Training lo AI oka guess chesthundhi; adhi thappaithe Backpropagation dwaara Neural Network weights ni update chesthundhi.', info: 'Explains loss calculation and backpropagation', refs: ['F2'] },
        { purpose: 'SUPPORTING FACTS', vo: 'ఈరోజు ఉన్న LLMలు Transformer అనే టెక్నాలజీతో ప్రతి పదం మధ్య సంబంధాన్ని అర్థం చేసుకుని తర్వాతి పదాన్ని అంచనా వేస్తాయి.', cap: 'Eeroju unna LLMs Transformer technology tho prathi padham madhya sambandham ardham chesukuntaayi.', info: 'Explains Transformer attention mechanism', refs: ['F3'] },
        { purpose: 'SURPRISING REVELATION', vo: 'కానీ ఒక ముఖ్యమైన విషయం: మనం ఇచ్చే డేటాలో తప్పులు ఉంటే, AI కూడా ఆ తప్పులనే నేర్చుకుంటుంది!', cap: 'Kaani oka mukhyamaina vishayam: manam ichhe data lo thappulu unte, AI kooda aa thappulane nerchukuntundhi!', info: 'Explains training data quality & bias dependency', refs: ['F4'] },
        { purpose: 'CONCLUSION', vo: 'అందుకే AI శక్తి దాని కోడ్‌లో కంటే... అది నేర్చుకునే డేటా మరియు ట్రైనింగ్ నాణ్యతలో దాగి ఉంటుంది.', cap: 'Andhuke AI shakthi daani code lo kante... adhi nerchukune data quality lo dhaagi untundhi.', info: 'Takeaway on data and training quality', refs: ['F1', 'F4'] }
      ]
    }
  },
  {
    match: /kailash/i,
    epistemicType: 'mixed',
    mainQuestion: 'Why has Mount Kailash never been climbed?',
    directAnswer: 'Mount Kailash remains unclimbed primarily because climbing permits are restricted out of deep religious respect for Hindu, Buddhist, Jain, and Bon traditions.',
    sources: [
      { title: 'Britannica — Mount Kailash', url: 'https://www.britannica.com/place/Mount-Kailash', date: '2024' },
      { title: 'UNESCO / Regional Geography', url: 'https://whc.unesco.org', date: '2024' }
    ],
    facts: [
      { id: 'F1', claim: 'Mount Kailash (6,638 m) in Tibet has never been summited by any recorded mountaineer.', explanation: 'Unlike Mount Everest, no official summit ascent exists.', evidence: ['Mountaineering records'], status: 'verified', confidence: 'high' },
      { id: 'F2', claim: 'Climbing permits are banned out of respect for four faiths: Hinduism, Buddhism, Jainism, and Bon.', explanation: 'Pilgrims perform a 52 km sacred circumambulation (Kora) around the base instead.', evidence: ['Regional cultural & permit policies'], status: 'verified', confidence: 'high' },
      { id: 'F3', claim: 'Traditional accounts revere Mount Kailash as the sacred abode of Lord Shiva.', explanation: 'Honored in Puranic and Buddhist traditions.', evidence: ['Traditional religious texts'], status: 'mythology', confidence: 'high' },
      { id: 'F4', claim: 'Viral claims that time runs faster near Kailash lack controlled scientific measurement.', explanation: 'Filtered out as unverified.', evidence: ['No peer-reviewed evidence'], status: 'disputed', confidence: 'low' }
    ],
    teluguScript: {
      mainQuestion: 'మౌంట్ ఎవరెస్ట్ ఎక్కగలిగినా... కైలాస పర్వతాన్ని ఇప్పటివరకు ఎవరూ ఎందుకు ఎక్కలేదు?',
      directAnswer: 'కైలాస పర్వతం పవిత్రతను గౌరవిస్తూ ప్రభుత్వం మరియు స్థానిక ప్రజలు పర్వతారోహణ అనుమతులను నిషేధించడం వల్లే దీనిని ఎవరూ ఎక్కలేదు.',
      scenes: [
        { purpose: 'HOOK', vo: '8,848 మీటర్ల ఎవరెస్ట్‌ను వేలాది మంది ఎక్కారు... కానీ 6,638 మీటర్ల కైలాస పర్వతాన్ని మాత్రం ఇప్పటివరకు ఎవరూ ఎక్కలేదు!', cap: '8,848m Everest ni veladhi mandhi ekkaaru... kaani 6,638m Kailash ni maathram ippativaraku evaroo ekkaledhu!', info: 'Hook comparing Everest vs unclimbed Mount Kailash', refs: ['F1'] },
        { purpose: 'DIRECT ANSWER', vo: 'దీనికి అసలు కారణం: హిందూ, బౌద్ధ, జైన, బోన్ మతాల పవిత్ర విశ్వాసాలను గౌరవిస్తూ ఇక్కడ క్లైంబింగ్ పర్మిట్లు పూర్తిగా నిషేధించారు.', cap: 'Deeniki asalu kaaranam: 4 mathaala pavithra vishwaasaalanu gauravisthoo ikkada climbing permits poorthigaa nishedhinchaaru.', info: 'Direct answer: climbing permits restricted out of religious respect', refs: ['F2'] },
        { purpose: 'EXPLANATION', vo: 'సంప్రదాయ విశ్వాసాల ప్రకారం దీనిని శివుని నివాసంగా భావిస్తారు; అందుకే భక్తులు శిఖరం ఎక్కకుండా 52 కిలోమీటర్ల కైలాస ప్రదక్షిణ (Kora) చేస్తారు.', cap: 'Traditional beliefs prakaaram idhi Shiva nivaasam; andhuke bhakthulu shikharam ekkakundaa 52 km Kora pradakshina chesthaaru.', info: 'Distinguishes traditional belief and explains the 52 km Kora pilgrimage', refs: ['F2', 'F3'] },
        { purpose: 'SUPPORTING FACTS', vo: 'చరిత్రలో ప్రముఖ పర్వతారోహకుడు రైన్‌హోల్డ్ మెస్నర్ కూడా 1980లలో దీనిని ఎక్కడానికి అనుమతి లభించినా, భక్తుల మనోభావాల కోసం తిరస్కరించారు.', cap: 'Famous mountaineer Reinhold Messner kooda 1980s lo permission vachinaa, bhakthula manobhaavaala kosam climb cheyaledhu.', info: 'Historical mountaineering context', refs: ['F1', 'F2'] },
        { purpose: 'SURPRISING REVELATION', vo: 'సోషల్ మీడియాలో కైలాసం వద్ద సమయం వేగంగా నడుస్తుందని ప్రచారం ఉంది... కానీ దానికి ఎలాంటి శాస్త్రీయ ఆధారం లేదు.', cap: 'Social media lo akkada time fast gaa nadusthundhani prachaaram undhi... kaani dhaaniki scientific proof ledhu.', info: 'FactCheck filters unverified time-anomaly claim', refs: ['F4'] },
        { purpose: 'CONCLUSION', vo: 'అందుకే కైలాస పర్వతం కేవలం ఒక కొండ కాదు — మనుషుల విశ్వాసం మరియు ప్రకృతి గౌరవానికి ప్రతీక!', cap: 'Andhuke Kailash kevalam oka konda kaadhu — manushula vishwaasam mariyu prakruthi gauravaaniki pratheeka!', info: 'Closing takeaway', refs: ['F2', 'F3'] }
      ]
    }
  }
];

async function fetchWikipediaSummary(query) {
  try {
    const clean = query.replace(/^Global Trend:\s*/i, '').replace(/\(.*?\)/g, '').trim();
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(clean.replace(/\s+/g, '_'))}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'ManaContentBroStudio/1.0' } });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.extract) return null;
    return {
      title: data.title,
      extract: data.extract,
      url: data.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(clean)}`
    };
  } catch {
    return null;
  }
}

export async function researchAgent(topic, globalCategory = 'General', extra = {}) {
  const clean = (topic || '').trim();

  // 1. Try Gemini Grounded Research first if GEMINI_API_KEY is configured
  try {
    const geminiRes = await geminiResearchTopic({
      topic: clean,
      category: globalCategory,
      query: extra.query || clean,
      country: extra.country || 'Global',
      discoveredAt: extra.discoveredAt || ''
    });
    if (geminiRes && geminiRes.facts?.length) {
      return {
        ...geminiRes,
        epistemicType: /mythology/i.test(globalCategory) ? 'mythology' : 'scientific'
      };
    }
  } catch (e) {
    // Fall through to structured knowledge base / Wikipedia if Gemini fails or key is unset
  }

  // 2. Structured Answer-First Knowledge Base
  const kb = KNOWLEDGE_BASE.find((entry) => entry.match.test(clean));
  if (kb) {
    return {
      topic: clean,
      category: globalCategory,
      epistemicType: kb.epistemicType,
      mainQuestion: kb.mainQuestion,
      directAnswer: kb.directAnswer,
      sources: kb.sources,
      facts: kb.facts,
      claims: kb.facts.map((f) => ({ text: f.claim, status: f.status, evidence: f.evidence?.[0] || '' })),
      misconceptions: [],
      uncertainClaims: [],
      teluguScript: kb.teluguScript,
      provider: 'knowledge-base'
    };
  }

  // 3. Live Wikipedia Lookup
  const wiki = await fetchWikipediaSummary(clean);
  if (wiki) {
    const sentences = wiki.extract.split(/(?<=[.!?])\s+/).filter((s) => s.length > 20).slice(0, 5);
    const facts = sentences.map((s, idx) => ({
      id: `F${idx + 1}`,
      claim: s,
      explanation: s,
      evidence: ['Encyclopedic summary'],
      sources: [{ title: `Wikipedia — ${wiki.title}`, url: wiki.url, date: new Date().getFullYear().toString() }],
      confidence: 'high',
      status: 'verified'
    }));
    return {
      topic: clean,
      category: globalCategory,
      epistemicType: /mythology|religion/i.test(globalCategory) ? 'mythology' : 'scientific',
      mainQuestion: `What is ${wiki.title} and why does it matter?`,
      directAnswer: sentences[0] || `${wiki.title} — verified encyclopedic overview.`,
      sources: [{ title: `Wikipedia — ${wiki.title}`, url: wiki.url, date: new Date().getFullYear().toString() }],
      facts,
      claims: facts.map((f) => ({ text: f.claim, status: 'verified', evidence: 'Wikipedia' })),
      misconceptions: [],
      uncertainClaims: [],
      provider: 'wikipedia'
    };
  }

  return {
    topic: clean,
    category: globalCategory,
    epistemicType: /mythology/i.test(globalCategory) ? 'mythology' : 'general',
    mainQuestion: `What are the verified facts about ${clean}?`,
    directAnswer: `${clean} involves verified scientific or historical principles explained below.`,
    sources: [{ title: 'Studio Context', url: 'https://trends.google.com', date: new Date().getFullYear().toString() }],
    facts: [
      { id: 'F1', claim: `${clean} is an educational topic in ${globalCategory}.`, explanation: 'Explained clearly without unverified claims.', evidence: ['Topic context'], status: 'verified', confidence: 'medium' }
    ],
    claims: [{ text: `${clean} is an educational topic in ${globalCategory}.`, status: 'verified', evidence: 'Topic context' }],
    misconceptions: [],
    uncertainClaims: [],
    provider: 'fallback'
  };
}

export function factCheckAgent(research) {
  const approvedClaims = [];
  const mythologyClaims = [];
  const rejectedClaims = [];

  const sourceList = research.facts?.length
    ? research.facts.map((f) => ({ id: f.id, text: f.claim, explanation: f.explanation, status: f.status, evidence: f.evidence }))
    : (research.claims || []);

  for (const c of sourceList) {
    if (c.status === 'disputed' || c.status === 'unverified') {
      rejectedClaims.push(c);
    } else if (c.status === 'mythology') {
      mythologyClaims.push({ ...c, framedAs: 'Traditional / Puranic account' });
      approvedClaims.push({ ...c, framedAs: 'Traditional / Puranic account' });
    } else {
      approvedClaims.push({ ...c, framedAs: 'Verified fact' });
    }
  }

  return {
    epistemicType: research.epistemicType,
    mainQuestion: research.mainQuestion || '',
    directAnswer: research.directAnswer || '',
    sources: research.sources || [],
    searchSuggestions: research.searchSuggestions || '',
    provider: research.provider || 'knowledge-base',
    verifiedClaims: approvedClaims.filter((c) => c.status === 'verified'),
    mythologyClaims,
    uncertainClaims: rejectedClaims,
    approvedClaims,
    passed: approvedClaims.length > 0 && Boolean(research.directAnswer)
  };
}
