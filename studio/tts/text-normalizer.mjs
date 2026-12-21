/**
 * Context-aware Tenglish -> Telugu Unicode & Loanword Normalizer for Mithi Tiny (Satvik).
 * Preserves narration_tenglish for visible captions while normalizing narration_tts
 * into pronunciation-optimized Telugu Unicode + clean English terms.
 */
const LOANWORD_TO_TELUGU = [
  [/\b@manacontentbro\b/gi, 'మన కంటెంట్ బ్రో'],
  [/\bmanacontentbro\b/gi, 'మన కంటెంట్ బ్రో'],
  [/\bbro\b/gi, 'బ్రో'],
  [/\boffice\b/gi, 'ఆఫీస్'],
  [/\bphone\b/gi, 'ఫోన్'],
  [/\bsmartphone\b/gi, 'స్మార్ట్‌ఫోన్'],
  [/\binternet\b/gi, 'ఇంటర్నెట్'],
  [/\bsecond\b/gi, 'సెకండ్'],
  [/\bgravity\b/gi, 'గ్రావిటీ'],
  [/\bboss\b/gi, 'బాస్'],
  [/\bfollow\b/gi, 'ఫాలో'],
  [/\bbattery\b/gi, 'బ్యాటరీ'],
  [/\btraffic\b/gi, 'ట్రాఫిక్'],
  [/\bauto\b/gi, 'ఆటో'],
  [/\bexam\b/gi, 'ఎగ్జామ్'],
  [/\bcollege\b/gi, 'కాలేజ్'],
  [/\balien\b/gi, 'ఏలియన్'],
  [/\bsocial media\b/gi, 'సోషల్ మీడియా'],
  [/\bwhatsapp\b/gi, 'వాట్సాప్'],
  [/\binstagram\b/gi, 'ఇన్‌స్టాగ్రామ్'],
  [/\byoutube\b/gi, 'యూట్యూబ్']
];

const TENGLISH_TO_TELUGU_WORDS = [
  [/\boohinchuko\b/gi, 'ఊహించుకో'],
  [/\bimagine cheyyandi\b/gi, 'ఊహించుకోండి'],
  [/\bbhoomi\b/gi, 'భూమి'],
  [/\bokka\b/gi, 'ఒక్క'],
  [/\boka\b/gi, 'ఒక'],
  [/\bmanushulaki\b/gi, 'మనుషులకి'],
  [/\bnidra\b/gi, 'నిద్ర'],
  [/\bavasaram\b/gi, 'అవసరం'],
  [/\blekapothe\b/gi, 'లేకపోతే'],
  [/\belaa?\b/gi, 'ఎలా'],
  [/\buntundi\b/gi, 'ఉంటుంది'],
  [/\btelusa\b/gi, 'తెలుసా'],
  [/\bmana\b/gi, 'మన'],
  [/\bmaatram\b/gi, 'మాత్రం'],
  [/\bchivarki\b/gi, 'చివరికి'],
  [/\bventane\b/gi, 'వెంటనే'],
  [/\bandaru\b/gi, 'అందరూ'],
  [/\btension\b/gi, 'టెన్షన్']
];

export function normalizeNarrationForMithi({ narration_tts = '', narration_tenglish = '' } = {}) {
  // Prefer Gemini-generated Telugu Unicode narration_tts if present; otherwise normalize Tenglish
  const hasTelugu = /[\u0C00-\u0C7F]/.test(narration_tts || '');
  let out = (hasTelugu ? narration_tts : narration_tenglish || narration_tts || '').trim();

  // Currency normalization
  out = out.replace(/₹\s*(\d+)/g, '$1 రూపాయలు');
  out = out.replace(/\$\s*(\d+)/g, '$1 డాలర్లు');

  // Apply loanword phonetic mappings
  for (const [pat, rep] of LOANWORD_TO_TELUGU) {
    out = out.replace(pat, rep);
  }
  if (!hasTelugu) {
    for (const [pat, rep] of TENGLISH_TO_TELUGU_WORDS) {
      out = out.replace(pat, rep);
    }
  }

  // Natural pauses and punctuation cleanup
  out = out.replace(/\.\.\./g, ', ');
  out = out.replace(/\s+/g, ' ').trim();
  return out;
}
