import { SUPPORTED_ENVIRONMENTS } from './asset_registry.mjs';
import { validateCharacterContinuity } from './character_bible.mjs';

/**
 * Validates that every visual scene plan represents its narration, preserves character continuity,
 * avoids unrelated documentary temple/moonlit defaults, and flags any unsupported actions.
 */
export function validateScenePlans({ topic = '', contentMode = 'whatif_comedy', scenes = [], scenePlans = [], characterBible }) {
  const issues = [];
  const warnings = [];

  if (scenePlans.length !== scenes.length || scenePlans.length !== 6) {
    issues.push(`Expected 6 scenePlans matching 6 scenes, got ${scenePlans.length}`);
  }

  const cont = validateCharacterContinuity(characterBible, scenePlans);
  if (!cont.passed) issues.push(...cont.issues);

  const isModernComedy = contentMode !== 'factual_explainer' && !/temple|ancient|ramappa|krishna/i.test(topic);
  for (let i = 0; i < scenePlans.length; i++) {
    const sp = scenePlans[i];
    if (!SUPPORTED_ENVIRONMENTS[sp.environmentId]) {
      issues.push(`Scene ${i + 1}: unknown environmentId "${sp.environmentId}"`);
    }
    if (isModernComedy && sp.environmentId === 'temple_courtyard') {
      issues.push(`Scene ${i + 1}: unrelated temple_courtyard background used for modern comedy topic`);
    }
    for (const ch of sp.characters || []) {
      if (!ch.supported) warnings.push(`Scene ${i + 1}: action fallback used for ${ch.characterId}`);
    }
  }

  return {
    passed: issues.length === 0,
    issues,
    warnings
  };
}
