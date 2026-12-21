import fs from 'node:fs';
import path from 'node:path';
import { fetchApifyDatasets } from './apify.mjs';

const DATA_DIR = path.resolve('k:/reels/studio/data');
const DB_PATH = path.join(DATA_DIR, 'topics_db.json');
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

fs.mkdirSync(DATA_DIR, { recursive: true });

const GLOBAL_DOMAINS = [
  { name: 'Ancient mythology', studioCat: 'ancient', keys: ['krishna', 'mythology', 'ramayana', 'mahabharata', 'zeus', 'odin', 'gods', 'temple', 'shiva', 'purana'] },
  { name: 'History and civilizations', studioCat: 'ancient', keys: ['ancient', 'civilization', 'empire', 'pyramid', 'harappa', 'mohenjo', 'roman', 'maya', 'dynasty', '1213', 'century'] },
  { name: 'Science and discoveries', studioCat: 'facts', keys: ['science', 'discovery', 'quantum', 'physics', 'chemistry', 'experiment', 'atom', 'dna', 'evolution'] },
  { name: 'Space and astronomy', studioCat: 'whatif', keys: ['space', 'mars', 'moon', 'black hole', 'galaxy', 'universe', 'planet', 'nasa', 'astronomy', 'sun', 'star'] },
  { name: 'Human psychology', studioCat: 'facts', keys: ['psychology', 'brain', 'memory', 'dream', 'deja vu', 'mind', 'habit', 'fear', 'subconscious'] },
  { name: 'Life, death and philosophy', studioCat: 'whatif', keys: ['philosophy', 'death', 'life', 'stoic', 'karma', 'meaning', 'time', 'consciousness'] },
  { name: 'Animals and nature', studioCat: 'facts', keys: ['animal', 'octopus', 'ocean', 'whale', 'forest', 'nature', 'creature', 'bird', 'deep sea'] },
  { name: 'Technology and AI', studioCat: 'trending', keys: ['ai', 'artificial intelligence', 'robot', 'tech', 'chip', 'webscraping', 'software', 'agent', 'future'] },
  { name: 'Geography', studioCat: 'facts', keys: ['geography', 'continent', 'mountain', 'kailash', 'island', 'river', 'tectonic', 'earth', 'desert'] },
  { name: 'Health and human body', studioCat: 'facts', keys: ['health', 'body', 'sleep', 'heart', 'longevity', 'dna', 'cell', 'fasting'] },
  { name: 'Money and business', studioCat: 'trending', keys: ['money', 'business', 'economy', 'compound', 'wealth', 'startup', 'market', 'gold'] },
  { name: 'Relationships', studioCat: 'facts', keys: ['relationship', 'love', 'trust', 'marriage', 'human connection', 'friendship'] },
  { name: 'Mysteries', studioCat: 'ancient', keys: ['mystery', 'unexplained', 'bermuda', 'lost city', 'secret', 'hidden', 'atlantis', 'pillar'] },
  { name: 'Current world events', studioCat: 'trending', keys: ['world', 'global', '2026', 'climate', 'breakthrough', 'summit', 'energy'] }
];

const CURATED_GLOBAL_SEED = [
  { title: 'Why Octopuses Have 3 Hearts & Blue Blood', query: 'octopus biology facts', source: 'global-discovery', country: 'Global', metrics: { views: 2400000 }, url: 'https://trends.google.com', domain: 'Animals and nature' },
  { title: 'The 2,000-Year-Old Antikythera Analog Computer', query: 'antikythera mechanism ancient', source: 'global-discovery', country: 'Greece', metrics: { views: 3100000 }, url: 'https://trends.google.com', domain: 'History and civilizations' },
  { title: 'Why Mount Kailash Has Never Been Climbed', query: 'mount kailash mystery', source: 'global-discovery', country: 'Tibet / India', metrics: { views: 4500000 }, url: 'https://trends.google.com', domain: 'Mysteries' },
  { title: 'The Psychology of Déjà Vu: Why Your Brain Glitches', query: 'deja vu psychology', source: 'global-discovery', country: 'Global', metrics: { views: 1900000 }, url: 'https://trends.google.com', domain: 'Human psychology' },
  { title: 'What Happens Inside a Black Hole Event Horizon?', query: 'black hole event horizon', source: 'global-discovery', country: 'Global', metrics: { views: 5200000 }, url: 'https://trends.google.com', domain: 'Space and astronomy' },
  { title: 'How Marcus Aurelius Used Stoicism to Conquer Anxiety', query: 'stoic philosophy marcus aurelius', source: 'global-discovery', country: 'Rome / Global', metrics: { views: 1650000 }, url: 'https://trends.google.com', domain: 'Life, death and philosophy' },
  { title: 'Why Japan Has 90,000+ People Over Age 100 (Blue Zones)', query: 'okinawa longevity secrets', source: 'global-discovery', country: 'Japan', metrics: { views: 2800000 }, url: 'https://trends.google.com', domain: 'Health and human body' },
  { title: 'How Compound Interest Secretly Doubles Wealth Every Decade', query: 'compound interest rule of 72', source: 'global-discovery', country: 'Global', metrics: { views: 2100000 }, url: 'https://trends.google.com', domain: 'Money and business' },
  { title: 'The Lost Continent of Zealandia Hidden Beneath the Pacific', query: 'zealandia 8th continent', source: 'global-discovery', country: 'New Zealand', metrics: { views: 1750000 }, url: 'https://trends.google.com', domain: 'Geography' },
  { title: 'Why Humans Need Only 15 Minutes to Form a First Impression', query: 'psychology of relationships trust', source: 'global-discovery', country: 'Global', metrics: { views: 1400000 }, url: 'https://trends.google.com', domain: 'Relationships' },
  { title: 'LG & Physical AI Robots Certified for Factories in 2026', query: 'physical ai robotics 2026', source: 'global-discovery', country: 'South Korea / USA', metrics: { views: 1850000 }, url: 'https://trends.google.com', domain: 'Technology and AI' },
  { title: 'How Quantum Entanglement Links Particles Across Galaxies', query: 'quantum entanglement discovery', source: 'global-discovery', country: 'Global', metrics: { views: 2950000 }, url: 'https://trends.google.com', domain: 'Science and discoveries' }
];

function loadDb() {
  if (!fs.existsSync(DB_PATH)) {
    return { lastRefreshedAt: 0, mode: 'uninitialized', warnings: [], topics: [], history: [] };
  }
  try {
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } catch {
    return { lastRefreshedAt: 0, mode: 'uninitialized', warnings: [], topics: [], history: [] };
  }
}

function saveDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

export function classifyAndScoreTopic(item) {
  const text = `${item.title || ''} ${item.query || ''} ${(item.hashtags || []).join(' ')}`.toLowerCase();

  const matchesKey = (k) => {
    const esc = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${esc}\\b`, 'i').test(text);
  };

  let matchedDomain = GLOBAL_DOMAINS.find((d) => d.keys.some(matchesKey));
  if (!matchedDomain && item.domain) {
    matchedDomain = GLOBAL_DOMAINS.find((d) => d.name === item.domain);
  }
  if (!matchedDomain) {
    matchedDomain = { name: 'Current world events', studioCat: 'trending' };
  }

  // Filter out irrelevant/noisy items
  if (/full album|official music video|lyrics video|dj mix|karaoke/i.test(item.title || '')) {
    return null;
  }

  // 5-Factor Weighted Score:
  // 25% Trend popularity | 25% Curiosity/surprise | 20% Educational value | 15% Freshness | 15% Source reliability
  const views = Number(item.metrics?.views || 0);
  const trendVal = Number(item.metrics?.trendScore || 0);
  const popScore = views > 1000000 ? 100 : views > 100000 ? 80 : trendVal > 0 ? Math.min(100, trendVal) : 65;
  const curiosityScore = /why|how|secret|mystery|what if|never|hidden|shocking|lost|glitch|unexplained/i.test(text) ? 95 : 65;
  const eduScore = /ancient|science|psychology|quantum|astronomy|biology|history|philosophy|engineering|economy|compound/i.test(text) ? 92 : 65;

  const ageDays = item.discoveredAt ? Math.max(0, (Date.now() - new Date(item.discoveredAt).getTime()) / 86400000) : 1;
  const freshnessScore = ageDays <= 7 ? 95 : ageDays <= 30 ? 80 : 50;
  const sourceScore = item.source === 'google-trends' ? 90 : item.source === 'global-discovery' ? 92 : item.source === 'youtube' ? 75 : 70;

  const score = Math.round(
    popScore * 0.25 +
    curiosityScore * 0.25 +
    eduScore * 0.20 +
    freshnessScore * 0.15 +
    sourceScore * 0.15
  );

  return {
    id: Buffer.from((item.title || '').toLowerCase()).toString('base64').slice(0, 16),
    title: item.title,
    query: item.query || item.title,
    source: item.source,
    country: item.country || 'Global',
    popularity: item.metrics || {},
    url: item.url || '',
    discoveredAt: item.discoveredAt || new Date().toISOString(),
    globalCategory: matchedDomain.name,
    studioCategory: matchedDomain.studioCat,
    interestScore: Math.min(99, Math.max(20, score)),
    scoreBreakdown: { popScore, curiosityScore, eduScore, freshnessScore, sourceScore }
  };
}

function normalizeApifyItems(datasets) {
  const raw = [];

  // 1. Normalize Google Trends Scraper items
  for (const gt of datasets.googleTrends || []) {
    const term = gt.searchTerm || gt.inputUrlOrTerm;
    const topGeo = (gt.interestBy || []).find((g) => g.value?.[0] > 0)?.geoName || 'Global';
    if (term) {
      raw.push({
        title: `Global Trend: ${term}`,
        query: term,
        source: 'google-trends',
        country: topGeo,
        metrics: { trendScore: gt.interestOverTime_averages?.[0]?.value || 65 },
        url: `https://trends.google.com/trends/explore?q=${encodeURIComponent(term)}`,
        discoveredAt: new Date().toISOString()
      });
    }
    for (const rel of [...(gt.relatedTopics_rising || []), ...(gt.relatedQueries_rising || []), ...(gt.relatedTopics_top || [])]) {
      const label = rel.topic?.title || rel.query || rel.title;
      if (label) {
        raw.push({
          title: label,
          query: term || label,
          source: 'google-trends',
          country: topGeo,
          metrics: { trendScore: rel.value || 80 },
          url: `https://trends.google.com/trends/explore?q=${encodeURIComponent(label)}`,
          discoveredAt: new Date().toISOString()
        });
      }
    }
  }

  // 2. Normalize YouTube Scraper items
  for (const yt of datasets.youtube || []) {
    if (!yt.title) continue;
    raw.push({
      title: yt.translatedTitle || yt.title,
      query: yt.input || yt.title,
      source: 'youtube',
      country: yt.location || 'Global',
      metrics: { views: yt.viewCount || 0, likes: yt.likes || 0, comments: yt.commentsCount || 0 },
      url: yt.url || '',
      hashtags: yt.hashtags || [],
      discoveredAt: yt.date || new Date().toISOString()
    });
  }

  // 3. Blend with global multi-domain curated pool
  for (const seed of CURATED_GLOBAL_SEED) {
    raw.push({ ...seed, discoveredAt: new Date().toISOString() });
  }

  // 4. Classify, score, and deduplicate
  const seen = new Set();
  const normalized = [];
  for (const item of raw) {
    const scored = classifyAndScoreTopic(item);
    if (!scored) continue;
    const key = scored.title.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(scored);
  }

  return normalized.sort((a, b) => b.interestScore - a.interestScore);
}

export async function getTrendingTopics({ forceRefresh = false } = {}) {
  const db = loadDb();
  const stale = Date.now() - (db.lastRefreshedAt || 0) > CACHE_TTL_MS;
  if (!forceRefresh && !stale && db.topics?.length) {
    return db;
  }
  return refreshTopics({ forceLive: forceRefresh });
}

export async function refreshTopics({ forceLive = false } = {}) {
  const db = loadDb();
  const datasets = await fetchApifyDatasets({ forceLive });
  const topics = normalizeApifyItems(datasets);

  db.lastRefreshedAt = Date.now();
  db.mode = datasets.mode;
  db.warnings = datasets.warnings || [];
  db.topics = topics;
  saveDb(db);
  return db;
}

export async function pickWeightedTopic() {
  const db = await getTrendingTopics();
  const thirtyDaysAgo = Date.now() - 30 * 86400000;
  const recentKeys = new Set(
    (db.history || [])
      .filter((h) => new Date(h.selectedAt || 0).getTime() >= thirtyDaysAgo)
      .map((h) => h.title.toLowerCase())
  );
  const lastCategory = db.history?.[0]?.globalCategory || '';

  let eligible = (db.topics || []).filter(
    (t) => !recentKeys.has(t.title.toLowerCase()) && t.interestScore >= 55 && t.globalCategory !== lastCategory
  );
  if (!eligible.length) {
    eligible = (db.topics || []).filter((t) => !recentKeys.has(t.title.toLowerCase()) && t.interestScore >= 55);
  }
  if (!eligible.length) {
    eligible = db.topics || [];
  }
  if (!eligible.length) {
    throw new Error('No eligible trending topics available. Try refreshing topics.');
  }

  // Weighted random selection by interestScore^2 so high-quality topics are favored
  const weights = eligible.map((t) => Math.pow(t.interestScore, 2));
  const totalW = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * totalW;
  let chosen = eligible[0];
  for (let i = 0; i < eligible.length; i++) {
    r -= weights[i];
    if (r <= 0) {
      chosen = eligible[i];
      break;
    }
  }

  const entry = {
    ...chosen,
    selectedAt: new Date().toISOString(),
    published: false
  };
  db.history = [entry, ...(db.history || [])].slice(0, 100);
  saveDb(db);
  return entry;
}

export function markTopicPublished(topicTitle, filename) {
  const db = loadDb();
  const low = (topicTitle || '').toLowerCase();
  const found = (db.history || []).find((h) => h.title.toLowerCase() === low);
  if (found) {
    found.published = true;
    found.outputFile = filename;
    found.publishedAt = new Date().toISOString();
  } else if (topicTitle) {
    db.history = [
      { title: topicTitle, source: 'manual', globalCategory: 'Custom', selectedAt: new Date().toISOString(), published: true, outputFile: filename },
      ...(db.history || [])
    ].slice(0, 100);
  }
  saveDb(db);
}

export function getTopicHistory() {
  const db = loadDb();
  return db.history || [];
}
