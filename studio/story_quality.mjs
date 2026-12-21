export const CONTENT_MODES = [
  'whatif_comedy',
  'whatif_science',
  'absurd_indian_comedy',
  'scifi_comedy',
  'fantasy_comedy',
  'factual_explainer'
];

export function isFictionalMode(contentMode = 'whatif_comedy') {
  return contentMode !== 'factual_explainer';
}

export const PROHIBITED_FICTION_FILLER = [
  /ee vishayam gurinchi meeku telusaa/i,
  /deeni venuka oka pedda rahasyam undi/i,
  /deeniki oka scientific reason undi/i,
  /scientists cheppina vishayam entante/i,
  /idi choosthe meeru shock avutharu/i,
  /deeniki sambandhinchina aadhaaraalu unnayi/i,
  /ee vishayam nijanga chaala interesting/i,
  /ilanti marinni facts kosam follow avvandi/i,
  /asalu katha vinte.*aashcharyapothaaru/i,
  /shaastravetthalu mariyu parishodhakulu/i
];

/**
 * Deterministic Pre-Render Quality Validator for Fictional What-If Comedy Scripts.
 * Does NOT require factual `directAnswer` or verified scientific claims.
 */
export function validateFictionScript(script) {
  const issues = [];
  if (!script || typeof script !== 'object') {
    return { passed: false, issues: ['Script payload missing'], checks: {} };
  }
  if (!Array.isArray(script.scenes) || script.scenes.length !== 6) {
    return { passed: false, issues: ['Fiction storyboard must have exactly 6 scenes'], checks: {} };
  }

  const seenVo = new Set();
  const seenEvents = new Set();

  for (let i = 0; i < script.scenes.length; i++) {
    const s = script.scenes[i];
    const vo = (s.narrationTenglish || s.vo || '').trim();
    const cap = (s.captionTenglish || s.cap || '').trim();
    const ev = (s.storyEvent || s.informationDelivered || '').trim();

    if (vo.length < 12) issues.push(`Scene ${i + 1}: narrationTenglish too short`);
    if (cap.length < 8) issues.push(`Scene ${i + 1}: captionTenglish too short`);
    if (/[\u0C00-\u0C7F]/.test(vo)) issues.push(`Scene ${i + 1}: Telugu Unicode not allowed in Tenglish narration`);
    if (/[\u0C00-\u0C7F]/.test(cap)) issues.push(`Scene ${i + 1}: Telugu Unicode not allowed in Tenglish caption`);

    for (const pat of PROHIBITED_FICTION_FILLER) {
      if (pat.test(vo)) issues.push(`Scene ${i + 1}: contains prohibited generic/documentary filler`);
    }

    if (!ev || ev.length < 6) issues.push(`Scene ${i + 1}: missing concrete storyEvent`);
    if (seenVo.has(vo.toLowerCase())) issues.push(`Scene ${i + 1}: duplicate narration`);
    if (ev && seenEvents.has(ev.toLowerCase())) issues.push(`Scene ${i + 1}: duplicate storyEvent`);

    seenVo.add(vo.toLowerCase());
    seenEvents.add(ev.toLowerCase());
  }

  const cta = (script.ctaLine || script.scenes[5]?.ctaLine || '').trim();
  if (!cta || !/@manacontentbro/i.test(cta)) {
    issues.push('Missing @manacontentbro follow CTA after final punchline');
  } else if (/[\u0C00-\u0C7F]/.test(cta)) {
    issues.push('CTA must be in Tenglish (no Telugu Unicode)');
  }

  return {
    passed: issues.length === 0,
    issues,
    checks: {
      naturalTenglish: !issues.some((x) => x.includes('Unicode')),
      noGenericFiller: !issues.some((x) => x.includes('filler')),
      noDuplicateNarration: !issues.some((x) => x.includes('duplicate')),
      hasSixScenes: script.scenes.length === 6,
      hasBrandCta: !issues.some((x) => x.includes('@manacontentbro'))
    }
  };
}
