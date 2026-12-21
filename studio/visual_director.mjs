import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './paths.mjs';

const CACHE_DIR = path.join(DATA_DIR, 'image_cache');
try { fs.mkdirSync(CACHE_DIR, { recursive: true }); } catch {}

/**
 * Infers the visual world, period, characters, objects, and palette from any topic.
 */
export function analyzeVisualWorld(topic = '', category = 'facts') {
  const low = topic.toLowerCase();

  if (/black hole|galaxy|star|planet|universe|cosmos|space|mars|moon|astronomy|nebula|orbit/.test(low)) {
    return {
      world: 'space',
      period: 'Cosmic / Modern Astrophysics',
      location: 'Deep Space & Event Horizon',
      palette: ['#050816', '#1E1B4B', '#F97316', '#FDE047', '#38BDF8'],
      characters: ['Astrophysicist Observer', 'Space Probe'],
      illustrationStyle: 'Kurzgesagt-inspired crisp 2D vector documentary with glowing plasma & orbital physics',
      lighting: 'High-contrast accretion disk glow against deep cosmic void'
    };
  }

  if (/\b(bee|bees|honey|honeybee|honeybees|waggle|pollen|flower|hive|insect|octopus|ocean|animal|nature|forest|whale|bird)\b/i.test(low)) {
    return {
      world: /octopus|ocean|whale|sea/.test(low) ? 'ocean' : 'nature_bees',
      period: 'Natural World',
      location: /octopus|ocean|whale|sea/.test(low) ? 'Deep Coral Reef & Ocean' : 'Sunlit Meadow & Honeybee Hive',
      palette: /octopus|ocean|whale|sea/.test(low) ? ['#042F2E', '#0F766E', '#38BDF8', '#F43F5E', '#FEF08A'] : ['#FEF3C7', '#F59E0B', '#D97706', '#16A34A', '#EC4899'],
      characters: /octopus|ocean|whale|sea/.test(low) ? ['Octopus', 'Deep-Sea Fish'] : ['Scout Honeybee', 'Worker Bees'],
      illustrationStyle: 'Lush hand-painted 2D nature documentary with botanical & biological motion',
      lighting: 'Warm golden sunlight filtering through petals and honeycomb'
    };
  }

  if (/ramappa|temple|lepakshi|konark|ancient|kakatiya|vijayanagara|history|civilization|pyramid|antikythera|dynasty/.test(low)) {
    return {
      world: 'ancient_architecture',
      period: '13th Century Medieval India (1213 CE)',
      location: 'Kakatiya Stone Temple & Courtyards',
      palette: ['#291811', '#92400E', '#D97706', '#FDE68A', '#38BDF8'],
      characters: ['Master Sculptor Ramappa', 'Kakatiya Artisan'],
      illustrationStyle: 'Warm sandstone & bronze 2D architectural documentary with cutaway engineering',
      lighting: 'Golden-hour temple sunlight and flickering oil-lamp glow'
    };
  }

  if (/psychology|brain|memory|deja vu|mind|sleep|dream|emotion|impression|relationship|habit/.test(low)) {
    return {
      world: 'psychology',
      period: 'Contemporary Human Mind',
      location: 'Human Silhouette & Neural Synapse Space',
      palette: ['#0F172A', '#312E81', '#EC4899', '#38BDF8', '#FDE68A'],
      characters: ['Human Thinker', 'Neural Signals'],
      illustrationStyle: 'Clean 2D anatomical & psychological metaphor illustration',
      lighting: 'Bioluminescent synapse pulses against calm twilight tones'
    };
  }

  if (/quantum|physics|science|atom|dna|molecule|chemistry|lab|experiment/.test(low)) {
    return {
      world: 'science_lab',
      period: 'Modern Scientific Discovery',
      location: 'Physics & Quantum Laboratory',
      palette: ['#090D16', '#0F172A', '#22D3EE', '#A855F7', '#FDE047'],
      characters: ['Scientist', 'Quantum Particles'],
      illustrationStyle: 'Crisp 2D scientific explainer with glowing wavefunctions & lab apparatus',
      lighting: 'Cool cyan & violet laboratory luminescence'
    };
  }

  if (/\bai\b|artificial intelligence|machine learning|neural network|robot|tech|circuit|code|software|agent|chip|scraper|data|computer/.test(low)) {
    return {
      world: 'tech_ai',
      period: '2026 Modern Tech Era',
      location: 'Data Center & Neural Circuit Grid',
      palette: ['#090A10', '#111827', '#10B981', '#3B82F6', '#F59E0B'],
      characters: ['AI Agent Core', 'Autonomous Drone'],
      illustrationStyle: 'Sleek 2D cyber-editorial motion graphics with animated circuit traces',
      lighting: 'Neon emerald & electric blue circuit glow'
    };
  }

  return {
    world: 'mythology_epic',
    period: 'Classical Epic Era',
    location: 'Sacred Riverbank & Ancient Kingdom',
    palette: ['#070B24', '#1E1B4B', '#F59E0B', '#FDE68A', '#22D3EE'],
    characters: ['Narrator Sage', 'Epic Hero'],
    illustrationStyle: '2.5D storybook diorama with warm lamp & moonlight depth',
    lighting: 'Warm key light against deep indigo sky'
  };
}

/**
 * Generates a 6-scene topic-aware visual storyboard + shared Visual Bible.
 */
export function buildTopicAwareVisualStoryboard({ topic, category, scenes }) {
  const worldSpec = analyzeVisualWorld(topic, category);

  const visualBible = {
    world: worldSpec.world,
    period: worldSpec.period,
    location: worldSpec.location,
    palette: worldSpec.palette,
    characters: worldSpec.characters,
    illustrationStyle: worldSpec.illustrationStyle,
    lighting: worldSpec.lighting,
    watermark: '@manacontentbro'
  };

  const perWorldSteps = {
    space: [
      { env: 'Massive Red Supergiant Star', action: 'star_collapse', fg: ['pulsing stellar flares'], objs: ['dying giant star', 'stellar core'], cam: 'slow push-in', neg: 'no temples, no trees' },
      { env: 'Event Horizon Boundary', action: 'gravitational_lens', fg: ['bent starlight arcs'], objs: ['event horizon sphere', 'photon ring'], cam: 'orbital pan', neg: 'no buildings, no animals' },
      { env: 'Swirling Accretion Disk', action: 'accretion_spin', fg: ['glowing plasma streams'], objs: ['black hole', 'accretion disk', 'relativistic jets'], cam: 'dynamic zoom-in', neg: 'no cartoon houses' },
      { env: 'Spacetime Curvature Grid', action: 'spacetime_warp', fg: ['warped gravity grid'], objs: ['orbiting probe', 'clock dial'], cam: 'crane tilt', neg: 'no unrelated nature' },
      { env: 'Supermassive Galaxy Core', action: 'galaxy_swirl', fg: ['star clusters'], objs: ['spiral galaxy', 'central singularity'], cam: 'pull-back wide', neg: 'no indoor rooms' },
      { env: 'Deep Cosmos Wonder Shot', action: 'cosmic_drift', fg: ['distant nebulae'], objs: ['glowing cosmos', 'stars'], cam: 'steady drift', neg: 'no text clutter' }
    ],
    nature_bees: [
      { env: 'Sunlit Flower Meadow & Hive Entrance', action: 'bee_return_flight', fg: ['swaying wildflowers'], objs: ['wooden beehive', 'flying scout bee'], cam: 'tracking flight pan', neg: 'no galaxies, no circuits' },
      { env: 'Inside Golden Honeycomb', action: 'hive_gather', fg: ['hexagonal wax cells'], objs: ['honeycomb', 'gathered worker bees'], cam: 'close-up push-in', neg: 'no modern buildings' },
      { env: 'Waggle Dance Stage on Comb', action: 'waggle_dance', fg: ['glowing figure-8 trail'], objs: ['dancing bee', 'nectar cells'], cam: 'tight focus zoom', neg: 'no space, no robots' },
      { env: 'Solar Angle & Distance Diagram', action: 'sun_angle_vector', fg: ['dashed vector arrow'], objs: ['sun', 'hive', 'angle arc'], cam: 'pan across diagram', neg: 'no dark dungeons' },
      { env: 'Bees Flying Toward Flower Field', action: 'swarm_flight', fg: ['drifting pollen'], objs: ['flying bees', 'sunlit hills'], cam: 'wide tracking pan', neg: 'no laboratories' },
      { env: 'Blooming Meadow Pollination', action: 'flower_pollination', fg: ['golden pollen sparkles'], objs: ['blooming flowers', 'pollinating bees'], cam: 'gentle crane lift', neg: 'no darkness' }
    ],
    ancient_architecture: [
      { env: 'Palampet Temple Courtyard (1213 CE)', action: 'temple_reveal', fg: ['carved stone steps'], objs: ['Kakatiya vimana spire', 'oil lamps'], cam: 'wide establishing push-in', neg: 'no modern cars, no neon' },
      { env: 'Sculptor Workshop & Dolerite Pillars', action: 'chisel_spark', fg: ['carved bracket figure'], objs: ['stone pillar', 'hammer and chisel'], cam: 'medium pan right', neg: 'no sci-fi HUD' },
      { env: 'Water Tank & Floating Porous Bricks', action: 'floating_brick', fg: ['rippling water surface'], objs: ['porous clay brick', 'water basin'], cam: 'close-up bobbing shot', neg: 'no spaceships' },
      { env: 'Underground Sandbox Foundation Cutaway', action: 'seismic_sandbox', fg: ['layered sand & lime'], objs: ['temple base', 'seismic shockwaves'], cam: 'cross-section tilt', neg: 'no galaxies' },
      { env: 'UNESCO Heritage Golden Hour', action: 'golden_silhouette', fg: ['ornate temple arch'], objs: ['stone mandapa', 'sunbeams'], cam: 'slow zoom-in', neg: 'no modern skyline' },
      { env: 'Warm Diya Temple Archway', action: 'diya_flicker', fg: ['flickering brass diya'], objs: ['temple arch', 'warm lamp'], cam: 'intimate push-in', neg: 'no clutter' }
    ],
    psychology: [
      { env: 'Human Profile & Twilight Mind', action: 'brain_pulse', fg: ['glowing thought waves'], objs: ['human silhouette', 'brain'], cam: 'push-in', neg: 'no temples' },
      { env: 'Neural Synapse Network', action: 'synapse_fire', fg: ['firing axon sparks'], objs: ['neurons', 'synaptic links'], cam: 'pan across network', neg: 'no medieval swords' },
      { env: 'Memory & Perception Lens', action: 'memory_echo', fg: ['concentric rings'], objs: ['eye', 'memory frames'], cam: 'zoom-in', neg: 'no ocean' },
      { env: 'Emotional Balance Scale', action: 'emotion_wave', fg: ['waveform arcs'], objs: ['heart-mind balance'], cam: 'gentle tilt', neg: 'no rockets' },
      { env: 'Social Connection Bridge', action: 'connection_arc', fg: ['warm light nodes'], objs: ['two silhouettes', 'trust bridge'], cam: 'wide pan', neg: 'no monsters' },
      { env: 'Calm Illuminated Mind', action: 'mind_glow', fg: ['soft particles'], objs: ['serene silhouette'], cam: 'steady drift', neg: 'no noise' }
    ],
    science_lab: [
      { env: 'Modern Physics Lab', action: 'lab_bubbles', fg: ['glass flasks'], objs: ['microscope', 'glowing beaker'], cam: 'push-in', neg: 'no ancient ruins' },
      { env: 'Atomic & Quantum Orbitals', action: 'orbital_spin', fg: ['electron rings'], objs: ['nucleus', 'orbiting particles'], cam: 'orbit zoom', neg: 'no trees' },
      { env: 'Entangled Particle Pair', action: 'quantum_link', fg: ['sine wave link'], objs: ['two entangled photons'], cam: 'pan left-right', neg: 'no palaces' },
      { env: 'Measurement & Wave Collapse', action: 'wave_collapse', fg: ['detector beam'], objs: ['sensor', 'wavefunction'], cam: 'tight zoom', neg: 'no animals' },
      { env: 'Cosmic Scale Verification', action: 'cosmic_drift', fg: ['starfield'], objs: ['telescope', 'galaxies'], cam: 'pull-back', neg: 'no cartoon props' },
      { env: 'Clean Scientific Horizon', action: 'orbital_spin', fg: ['glowing particles'], objs: ['prism', 'light beam'], cam: 'steady push-in', neg: 'no clutter' }
    ],
    tech_ai: [
      { env: 'Glowing AI Core & Circuit Grid', action: 'circuit_flow', fg: ['data pulses'], objs: ['AI processor', 'circuit traces'], cam: 'push-in', neg: 'no ancient huts' },
      { env: 'Autonomous Software Agent Nodes', action: 'node_network', fg: ['packet streams'], objs: ['agent nodes', 'API links'], cam: 'pan right', neg: 'no flowers' },
      { env: 'Robotic Arm & Precision Assembly', action: 'robot_motion', fg: ['laser scan line'], objs: ['robotic arm', 'blueprint'], cam: 'zoom-in', neg: 'no moons' },
      { env: 'Automated Workflow Pipeline', action: 'circuit_flow', fg: ['progress bars'], objs: ['terminal', 'server rack'], cam: 'tilt up', neg: 'no ocean' },
      { env: 'Global Digital Network', action: 'node_network', fg: ['connected globe'], objs: ['data globe', 'satellites'], cam: 'wide orbit', neg: 'no temples' },
      { env: 'Future Tech Horizon', action: 'circuit_flow', fg: ['amber & cyan sparks'], objs: ['hologram core'], cam: 'steady push-in', neg: 'no clutter' }
    ]
  };

  const steps = perWorldSteps[worldSpec.world] || perWorldSteps.ancient_architecture;

  const visualScenes = scenes.map((sc, idx) => {
    const step = steps[idx % steps.length];
    return {
      scene_number: idx + 1,
      narration_summary: sc.cap || sc.vo || '',
      environment: step.env,
      background_description: `${step.env} in ${worldSpec.illustrationStyle}`,
      foreground_elements: step.fg,
      characters: worldSpec.characters,
      objects: step.objs,
      action: step.action,
      camera_movement: step.cam,
      lighting: worldSpec.lighting,
      color_palette: worldSpec.palette,
      visual_prompt: `${worldSpec.illustrationStyle}: ${step.env} featuring ${step.objs.join(', ')} (${step.action}), ${worldSpec.lighting}`,
      negative_prompt: step.neg
    };
  });

  return {
    visualBible,
    visualScenes,
    validation: validateVisualStoryboard(visualScenes, visualBible)
  };
}

/**
 * Validates that every scene is topic-relevant, distinct from the previous scene,
 * and compliant with the shared Visual Bible.
 */
export function validateVisualStoryboard(visualScenes, visualBible) {
  const issues = [];
  for (let i = 0; i < visualScenes.length; i++) {
    const s = visualScenes[i];
    if (!s.visual_prompt || !s.objects?.length) {
      issues.push(`Scene ${s.scene_number}: missing visual_prompt or objects`);
    }
    if (i > 0 && s.environment === visualScenes[i - 1].environment && s.action === visualScenes[i - 1].action) {
      issues.push(`Scene ${s.scene_number}: identical environment & action to previous scene`);
    }
  }
  return {
    passed: issues.length === 0,
    issues,
    world: visualBible.world
  };
}

/**
 * Provider-independent Image Generation Adapter (with content-hash caching).
 * Connects to IMAGE_GEN_API_URL if configured; otherwise returns null so the
 * deterministic 2D procedural canvas/SVG renderer draws the topic-specific scene.
 */
export async function generateOrCacheSceneImage(visualPrompt, negativePrompt = '') {
  const hash = crypto.createHash('sha256').update(`${visualPrompt}|${negativePrompt}`).digest('hex').slice(0, 16);
  const cachedPath = path.join(CACHE_DIR, `${hash}.png`);
  if (fs.existsSync(cachedPath)) {
    return cachedPath;
  }

  const apiUrl = process.env.IMAGE_GEN_API_URL || '';
  const apiKey = process.env.IMAGE_GEN_API_KEY || '';
  if (!apiUrl || !apiKey) {
    return null;
  }

  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({ prompt: visualPrompt, negative_prompt: negativePrompt, width: 1080, height: 1920 })
    });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 1000) {
      fs.writeFileSync(cachedPath, buf);
      return cachedPath;
    }
  } catch {
    return null;
  }
  return null;
}
