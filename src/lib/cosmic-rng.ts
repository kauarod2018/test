import type {
  CelestialType,
  CelestialVisualParams,
  Coordinates3D,
  KnowledgeStage,
} from './types';

/**
 * Deterministic 32-bit FNV-1a string hash -> unsigned uint32 seed
 */
export function hashStringToSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Mulberry32 deterministic PRNG (0..1)
 */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'untitled';
}

const GALAXY_PALETTES = [
  { primary: '#38bdf8', secondary: '#0284c7', atmosphere: '#7dd3fc' }, // Celestial Cyan
  { primary: '#f59e0b', secondary: '#b45309', atmosphere: '#fcd34d' }, // Stellar Amber
  { primary: '#34d399', secondary: '#059669', atmosphere: '#6ee7b7' }, // Emerald Nebula
  { primary: '#fb7185', secondary: '#be123c', atmosphere: '#fda4af' }, // Crimson Nova
  { primary: '#60a5fa', secondary: '#1d4ed8', atmosphere: '#93c5fd' }, // Deep Cobalt
  { primary: '#2dd4bf', secondary: '#0f766e', atmosphere: '#5eead4' }, // Teal Pulsar
];

const STUDY_PALETTES = [
  { primary: '#ea580c', secondary: '#7c2d12', atmosphere: '#fb923c' }, // Volcanic Magma
  { primary: '#a8a29e', secondary: '#57534e', atmosphere: '#d6d3d1' }, // Rocky Protoplanet
  { primary: '#d97706', secondary: '#78350f', atmosphere: '#fbbf24' }, // Sulfur Crust
];

const VALIDATED_PALETTES = [
  { primary: '#0ea5e9', secondary: '#10b981', atmosphere: '#38bdf8' }, // Oceanic Biosphere
  { primary: '#38bdf8', secondary: '#f59e0b', atmosphere: '#7dd3fc' }, // Golden Ringed Gas Giant
  { primary: '#14b8a6', secondary: '#0f766e', atmosphere: '#5eead4' }, // Emerald Exoplanet
  { primary: '#60a5fa', secondary: '#34d399', atmosphere: '#bae6fd' }, // Terrestrial Azure
];

/**
 * Computes deterministic galaxy center coordinates from Niche slug.
 */
export function getGalaxyCenter(nicho: string, allNichos: string[]): Coordinates3D {
  const sorted = Array.from(new Set(allNichos)).sort();
  const index = Math.max(0, sorted.indexOf(nicho));
  const total = Math.max(1, sorted.length);
  const seed = hashStringToSeed(`galaxy:${slugify(nicho)}`);
  const rng = createSeededRng(seed);

  if (total === 1) {
    return { x: 0, y: 0, z: 0 };
  }

  const angle = (index / total) * Math.PI * 2 + (rng() - 0.5) * 0.25;
  const distance = 26 + (index % 2) * 8 + rng() * 5;
  const yOffset = (rng() - 0.5) * 10;

  return {
    x: Number((Math.cos(angle) * distance).toFixed(3)),
    y: Number(yOffset.toFixed(3)),
    z: Number((Math.sin(angle) * distance).toFixed(3)),
  };
}

export function getGalaxyPalette(nicho: string) {
  const seed = hashStringToSeed(`galaxy:${slugify(nicho)}`);
  return GALAXY_PALETTES[seed % GALAXY_PALETTES.length];
}

/**
 * Computes deterministic star coordinates inside its Galaxy.
 */
export function getStarCenter(
  nicho: string,
  assunto: string,
  allNichos: string[],
  assuntosInNicho: string[]
): Coordinates3D {
  const galaxy = getGalaxyCenter(nicho, allNichos);
  const sorted = Array.from(new Set(assuntosInNicho)).sort();
  const index = Math.max(0, sorted.indexOf(assunto));
  const total = Math.max(1, sorted.length);
  const seed = hashStringToSeed(`star:${slugify(nicho)}:${slugify(assunto)}`);
  const rng = createSeededRng(seed);

  if (total === 1) {
    return {
      x: Number((galaxy.x + (rng() - 0.5) * 2).toFixed(3)),
      y: Number((galaxy.y + (rng() - 0.5) * 1.5).toFixed(3)),
      z: Number((galaxy.z + (rng() - 0.5) * 2).toFixed(3)),
    };
  }

  const angle = (index / total) * Math.PI * 2 + rng() * 0.4;
  const radius = 6.5 + (index % 2) * 3.5 + rng() * 2.2;

  return {
    x: Number((galaxy.x + Math.cos(angle) * radius).toFixed(3)),
    y: Number((galaxy.y + (rng() - 0.5) * 3.2).toFixed(3)),
    z: Number((galaxy.z + Math.sin(angle) * radius).toFixed(3)),
  };
}

/**
 * Determines celestial type and visual parameters deterministically from note attributes.
 */
export function computeNoteVisualParams(params: {
  slug: string;
  nicho: string;
  assunto: string;
  stage: KnowledgeStage;
  wikilinksCount: number;
  allNichos: string[];
  assuntosInNicho: string[];
  siblingIndex: number;
}): CelestialVisualParams {
  const seed = hashStringToSeed(params.slug);
  const rng = createSeededRng(seed);
  const star = getStarCenter(
    params.nicho,
    params.assunto,
    params.allNichos,
    params.assuntosInNicho
  );

  let celestialType: CelestialType = 'planet_forming';
  if (params.stage === '00_Inbox_Cru') {
    celestialType = 'black_hole';
  } else if (params.stage === '02_Vault_Validado') {
    celestialType = 'planet_validated';
  } else {
    celestialType = 'planet_forming';
  }

  const orbitRadius =
    celestialType === 'black_hole'
      ? 4.8 + (params.siblingIndex % 4) * 1.3 + rng() * 1.4
      : 2.2 + (params.siblingIndex % 5) * 1.05 + rng() * 0.9;

  const orbitPhase = rng() * Math.PI * 2;
  const orbitInclination =
    celestialType === 'black_hole'
      ? (rng() - 0.5) * 0.85
      : (rng() - 0.5) * 0.28;

  const coords: Coordinates3D =
    celestialType === 'black_hole'
      ? {
          x: Number((star.x * 0.45 + Math.cos(orbitPhase) * (6 + rng() * 5)).toFixed(3)),
          y: Number((star.y * 0.45 + 5.5 + (rng() - 0.5) * 4).toFixed(3)),
          z: Number((star.z * 0.45 + Math.sin(orbitPhase) * (6 + rng() * 5)).toFixed(3)),
        }
      : {
          x: Number((star.x + Math.cos(orbitPhase) * orbitRadius).toFixed(3)),
          y: Number((star.y + Math.sin(orbitPhase) * orbitRadius * Math.sin(orbitInclination)).toFixed(3)),
          z: Number((star.z + Math.sin(orbitPhase) * orbitRadius * Math.cos(orbitInclination)).toFixed(3)),
        };

  const palette =
    celestialType === 'black_hole'
      ? { primary: '#090b10', secondary: '#f59e0b', atmosphere: '#fb923c' }
      : celestialType === 'planet_forming'
      ? STUDY_PALETTES[seed % STUDY_PALETTES.length]
      : VALIDATED_PALETTES[seed % VALIDATED_PALETTES.length];

  const linkBoost = Math.min(0.45, params.wikilinksCount * 0.06);
  const radius =
    celestialType === 'black_hole'
      ? 0.58 + rng() * 0.16
      : celestialType === 'planet_validated'
      ? 0.46 + rng() * 0.22 + linkBoost
      : 0.34 + rng() * 0.14;

  return {
    seed,
    celestialType,
    coords,
    radius: Number(radius.toFixed(3)),
    orbitRadius: Number(orbitRadius.toFixed(3)),
    orbitSpeed: Number((0.12 + rng() * 0.22).toFixed(3)),
    orbitPhase: Number(orbitPhase.toFixed(3)),
    orbitInclination: Number(orbitInclination.toFixed(3)),
    axialTilt: Number(((rng() - 0.5) * 0.55).toFixed(3)),
    primaryColor: palette.primary,
    secondaryColor: palette.secondary,
    atmosphereColor: palette.atmosphere,
    hasRings: celestialType === 'planet_validated' && rng() > 0.48,
    ringTilt: Number((0.25 + rng() * 0.45).toFixed(3)),
    moonCount:
      celestialType === 'planet_validated'
        ? Math.min(3, Math.floor(rng() * 3) + (params.wikilinksCount > 2 ? 1 : 0))
        : 0,
    luminosity:
      celestialType === 'planet_validated'
        ? 0.9 + linkBoost
        : celestialType === 'black_hole'
        ? 1.15
        : 0.45,
  };
}
