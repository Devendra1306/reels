import { resolveEnvironmentFromText, extractPropsFromText, CAMERA_FRAMINGS } from './asset_registry.mjs';
import { checkActionCapability, SUPPORTED_EXPRESSIONS } from './action_registry.mjs';

/**
 * AI-Driven Per-Scene Action & Visual Planner.
 * Interprets EACH narration scene individually (never keyword-matching only the overall topic).
 * Produces structured scene plans with characters, positions, expressions, actions, props, camera & timing keyframes.
 */
export function planVisualScenes({ topic = '', scenes = [], characterBible = { characters: [] }, defaultTransition = 'whip-slide' }) {
  const chars = characterBible.characters || [];
  const primaryId = chars[0]?.id || 'char_hero';
  const partnerId = chars[1]?.id || primaryId;
  const fallbackEnv = resolveEnvironmentFromText(topic, 'street_chaos');
  const warnings = [];

  const plans = scenes.map((sc, idx) => {
    const combinedText = `${sc.vo || ''} ${sc.storyEvent || ''} ${sc.visualPrompt || ''} ${sc.visualDescription || ''}`;
    const envId = resolveEnvironmentFromText(combinedText, fallbackEnv);
    const propIds = extractPropsFromText(combinedText);

    const rawActions = Array.isArray(sc.characterActions) && sc.characterActions.length
      ? sc.characterActions
      : [
          { characterId: primaryId, action: idx === 0 ? 'shock' : idx === 2 ? 'run' : idx === 5 ? 'laugh' : 'talk', expression: idx === 0 ? 'shocked' : idx === 2 ? 'panicked' : 'happy' },
          ...(partnerId !== primaryId ? [{ characterId: partnerId, action: idx === 2 ? 'chase' : 'react', expression: idx === 4 ? 'smug' : 'happy' }] : [])
        ];

    const resolvedCharacters = rawActions.map((ca, cIdx) => {
      const charDef = chars.find((c) => c.id === ca.characterId) || chars[cIdx] || chars[0] || { id: primaryId, species: 'human' };
      const cap = checkActionCapability(charDef.species, ca.action);
      if (cap.warning) warnings.push(`Scene ${idx + 1} (${charDef.id}): ${cap.warning}`);
      const expr = SUPPORTED_EXPRESSIONS.includes(ca.expression) ? ca.expression : 'neutral';
      return {
        characterId: charDef.id,
        species: charDef.species,
        position: cIdx === 0 ? { x: 360, y: 1180 } : { x: 740, y: 1180 },
        expression: expr,
        action: cap.resolvedAction,
        supported: cap.supported
      };
    });

    const framing = CAMERA_FRAMINGS.includes(sc.cameraDirection)
      ? sc.cameraDirection
      : ['establishing_shot', 'reaction_closeup', 'tracking', 'whip_pan', 'punch_in', 'callback'][idx] || 'tracking';

    return {
      sceneNumber: idx + 1,
      environmentId: envId,
      characterIds: resolvedCharacters.map((c) => c.characterId),
      characters: resolvedCharacters,
      propIds,
      objectInteractions: propIds.map((p) => ({ characterId: primaryId, propId: p, interaction: 'interact' })),
      layers: { background: envId, midground: propIds, foreground: ['motion_lines'] },
      cameraFraming: framing,
      cameraMovement: sc.cameraDirection || framing,
      timingKeyframes: [{ t: 0, state: 'enter' }, { t: 0.5, state: 'peak_action' }, { t: 0.9, state: 'punchline_hold' }],
      lighting: envId === 'space_cosmos' ? 'cosmic_rim' : envId === 'office_desk' ? 'cool_fluorescent' : 'warm_daylight',
      transition: sc.transition || defaultTransition,
      sfxCue: sc.sfxCue || (idx === 0 ? 'pop' : idx === 5 ? 'rimshot' : 'whoosh-impact'),
      visualPunchline: sc.visualBeat || sc.storyEvent || sc.cap || ''
    };
  });

  return { scenePlans: plans, warnings };
}
