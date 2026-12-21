import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './paths.mjs';
import { SUPPORTED_SPECIES } from './action_registry.mjs';

const CHAR_CACHE_PATH = path.join(DATA_DIR, 'character_cache.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

function inferDefaultCharacters(topic = '') {
  const low = topic.toLowerCase();
  const chars = [
    {
      id: 'char_hero',
      name: 'Raju',
      species: 'human',
      face: 'expressive round eyes, thick brows',
      hairstyle: 'messy modern crop',
      clothing: 'yellow hoodie & jeans',
      proportions: 'stylized 2D cartoon 1:5',
      color: '#F59E0B',
      accentColor: '#1E293B',
      accessories: ['smartphone']
    }
  ];

  if (/dog|puppy|kukka|animal|pet|cat/.test(low)) {
    chars.push({
      id: 'char_partner',
      name: 'Tommy',
      species: 'animal',
      face: 'floppy ears, expressive snout',
      hairstyle: 'golden fur tuft',
      clothing: 'red collar with bell',
      proportions: 'medium cartoon dog',
      color: '#D97706',
      accentColor: '#EF4444',
      accessories: ['collar']
    });
  } else if (/mosquito|doma|insect|bee|cockroach/.test(low)) {
    chars.push({
      id: 'char_partner',
      name: 'Mega Doma',
      species: 'insect',
      face: 'giant compound goggles & long proboscis',
      hairstyle: 'antennae',
      clothing: 'striped thorax',
      proportions: 'oversized comic insect',
      color: '#EF4444',
      accentColor: '#FDE047',
      accessories: ['wings']
    });
  } else if (/alien|ufo|andhra/.test(low)) {
    chars.push({
      id: 'char_partner',
      name: 'Zorblax',
      species: 'alien',
      face: 'big glowing cyan eyes, grin',
      hairstyle: 'twin glowing antennae',
      clothing: 'silver space jumpsuit',
      proportions: 'sleek cartoon alien',
      color: '#22D3EE',
      accentColor: '#A855F7',
      accessories: ['ray_badge']
    });
  } else if (/robot|ai|software|update|phone|smartphone/.test(low)) {
    chars.push({
      id: 'char_partner',
      name: 'SmartyBot',
      species: /phone|smartphone/.test(low) ? 'object' : 'robot',
      face: 'LED screen eyes',
      hairstyle: 'wifi antenna',
      clothing: 'sleek metallic shell',
      proportions: 'compact companion',
      color: '#38BDF8',
      accentColor: '#10B981',
      accessories: ['led_visor']
    });
  } else {
    chars.push({
      id: 'char_partner',
      name: 'Suresh',
      species: 'human',
      face: 'wide reactive eyes, mustache',
      hairstyle: 'side-parted hair',
      clothing: 'teal checked shirt',
      proportions: 'stylized 2D cartoon 1:5',
      color: '#14B8A6',
      accentColor: '#0F172A',
      accessories: ['glasses']
    });
  }

  return chars;
}

/**
 * Generates or normalizes a persistent Character Bible once per reel and caches it by topic+characters hash.
 */
export function buildCharacterBible({ topic = '', rawCharacters = [] }) {
  const base = Array.isArray(rawCharacters) && rawCharacters.length ? rawCharacters : inferDefaultCharacters(topic);
  const normalized = base.map((c, idx) => ({
    id: (c.id || `char_${idx + 1}`).toLowerCase().replace(/[^a-z0-9_]/g, '_'),
    name: c.name || `Character ${idx + 1}`,
    species: SUPPORTED_SPECIES.includes(c.species) ? c.species : 'human',
    face: c.face || c.appearance || 'expressive cartoon face',
    hairstyle: c.hairstyle || 'styled',
    clothing: c.clothing || c.outfit || 'casual modern outfit',
    proportions: c.proportions || 'stylized 2D',
    color: /^#[0-9A-Fa-f]{6}$/.test(c.color || '') ? c.color : (idx === 0 ? '#F59E0B' : '#38BDF8'),
    accentColor: /^#[0-9A-Fa-f]{6}$/.test(c.accentColor || '') ? c.accentColor : '#0F172A',
    accessories: Array.isArray(c.accessories) ? c.accessories : []
  }));

  const hash = crypto.createHash('sha256').update(JSON.stringify({ topic, normalized })).digest('hex').slice(0, 12);
  try {
    const cache = fs.existsSync(CHAR_CACHE_PATH) ? JSON.parse(fs.readFileSync(CHAR_CACHE_PATH, 'utf8')) : {};
    cache[hash] = { topic, characters: normalized, cachedAt: new Date().toISOString() };
    fs.writeFileSync(CHAR_CACHE_PATH, JSON.stringify(cache, null, 2));
  } catch {}

  return { bibleHash: hash, characters: normalized };
}

/**
 * Validates that every character referenced in scene plans exists in the shared Character Bible.
 */
export function validateCharacterContinuity(characterBible, scenePlans = []) {
  const validIds = new Set((characterBible?.characters || []).map((c) => c.id));
  const issues = [];
  if (!validIds.size) issues.push('Character Bible has zero characters.');

  for (let i = 0; i < scenePlans.length; i++) {
    const sp = scenePlans[i];
    for (const cid of sp.characterIds || []) {
      if (!validIds.has(cid)) {
        issues.push(`Scene ${i + 1} references unknown characterId "${cid}"`);
      }
    }
  }
  return { passed: issues.length === 0, issues };
}
