/**
 * Tenglish Pronunciation Normalizer & Voice Delivery Controller
 * Normalizes romanized Telugu (Tenglish) for Piper Venkatesh & Edge-TTS voices,
 * preserving Tenglish in storyboard & captions while optimizing spoken pronunciation.
 */
const PHONETIC_MAP = [
  [/\b@manacontentbro\b/gi, 'Mana Content Bro'],
  [/\bchala\b/gi, 'chaalaa'],
  [/\bekkuva\b/gi, 'ekkuva'],
  [/\bentante\b/gi, 'entantey'],
  [/\bundi\b/gi, 'undhi'],
  [/\banduke\b/gi, 'andhukey'],
  [/\bcheppali\b/gi, 'cheppaali'],
  [/\bcheyyandi\b/gi, 'cheyyandi'],
  [/\bavvandi\b/gi, 'avvandi'],
  [/\bmanam\b/gi, 'manam'],
  [/\boka\b/gi, 'oka'],
  [/\bemi\b/gi, 'emi'],
  [/\bela\b/gi, 'elaa'],
  [/\bbaaga\b/gi, 'baagaa'],
  [/\bkuda\b/gi, 'koodaa'],
  [/\bpilla\b/gi, 'pilla'],
  [/\bdoma\b/gi, 'domaa']
];

export const VOICE_PERSONALITIES = {
  excited: { rate: '+10%', pitch: '+4Hz', pauseMs: 120 },
  sarcastic: { rate: '-2%', pitch: '-3Hz', pauseMs: 260 },
  surprised: { rate: '+8%', pitch: '+6Hz', pauseMs: 180 },
  storyteller: { rate: '+4%', pitch: '+0Hz', pauseMs: 160 }
};

export function normalizeTenglishForTTS(text = '', { personality = 'storyteller', voice = 'en-IN-PrabhatNeural' } = {}) {
  let out = String(text || '').trim();
  for (const [pat, rep] of PHONETIC_MAP) {
    out = out.replace(pat, rep);
  }
  // Convert comedic ellipsis into slight spoken pause
  out = out.replace(/\.\.\./g, ', ');
  out = out.replace(/["""]/g, '');
  const style = VOICE_PERSONALITIES[personality] || VOICE_PERSONALITIES.storyteller;
  return {
    ttsText: out,
    voice,
    rate: style.rate,
    pitch: style.pitch,
    pauseMs: style.pauseMs
  };
}
