export const SUPPORTED_SPECIES = [
  'human', 'animal', 'insect', 'alien', 'robot', 'fantasy', 'object'
];

export const SUPPORTED_ACTIONS = [
  'walk', 'run', 'jump', 'chase', 'fall', 'fly', 'float',
  'point', 'talk', 'laugh', 'cry', 'panic', 'shock',
  'sit', 'turn', 'look_around', 'react', 'interact'
];

export const SUPPORTED_EXPRESSIONS = [
  'neutral', 'happy', 'shocked', 'panicked', 'smug', 'angry', 'sad'
];

const ACTION_ALIASES = {
  flee: 'run',
  sprint: 'run',
  scream: 'panic',
  gasp: 'shock',
  hover: 'float',
  soar: 'fly',
  chat: 'talk',
  speak: 'talk',
  tap: 'interact',
  grab: 'interact',
  stare: 'look_around'
};

export function checkActionCapability(species = 'human', action = 'talk') {
  const normSpecies = SUPPORTED_SPECIES.includes(species) ? species : 'human';
  const raw = String(action || 'talk').toLowerCase().trim().replace(/\s+/g, '_');
  if (SUPPORTED_ACTIONS.includes(raw)) {
    return { supported: true, species: normSpecies, resolvedAction: raw, warning: null };
  }
  if (ACTION_ALIASES[raw]) {
    return {
      supported: true,
      species: normSpecies,
      resolvedAction: ACTION_ALIASES[raw],
      warning: `Action "${raw}" mapped to supported rig action "${ACTION_ALIASES[raw]}"`
    };
  }
  return {
    supported: false,
    species: normSpecies,
    resolvedAction: 'react',
    warning: `Unsupported action "${raw}" for ${normSpecies}; fallback "react" flagged`
  };
}
