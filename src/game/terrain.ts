import {
  CRASH_SITE_RADIUS,
  CRASH_SITE_X,
  CRASH_SITE_Z,
  LAKE_CENTER_X,
  LAKE_CENTER_Z,
  LAKE_RADIUS,
  MEADOW_CENTER_X,
  MEADOW_CENTER_Z,
  MEADOW_RADIUS,
  SWAMP_CENTER_X,
  SWAMP_CENTER_Z,
  SWAMP_RADIUS,
  TARN_CENTER_X,
  TARN_CENTER_Z,
  TARN_RADIUS,
  WATER_LEVEL,
} from './types';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface Clearing {
  x: number;
  z: number;
  radius: number;
}

export const FOREST_CLEARINGS: Clearing[] = [
  { x: 0, z: 0, radius: 13.5 },                                // Starting glade (V1)
  { x: -34, z: -26, radius: 11.5 },                            // Hunter's Rest abandoned camp
  { x: 42, z: 30, radius: 12.0 },                              // South-east mossy meadow (V1)
  { x: -16, z: 46, radius: 9.5 },                              // South pine pocket (V1)
  { x: MEADOW_CENTER_X, z: MEADOW_CENTER_Z, radius: 22.0 },    // V2 Sunlit Meadow
  { x: 56, z: 36, radius: 10.5 },                              // V2 East Trail Camp
  { x: -16, z: 88, radius: 12.0 },                             // V2 Southern Monolith clearing
];

export const WATERFALL_X = LAKE_CENTER_X + 10.5;
export const WATERFALL_Z = LAKE_CENTER_Z - 16.5;

export const TARN_WATERFALL_X = TARN_CENTER_X - 8.5;
export const TARN_WATERFALL_Z = TARN_CENTER_Z - 14.2;

export function distanceToLakeCenter(x: number, z: number): number {
  const dx = x - LAKE_CENTER_X;
  const dz = z - LAKE_CENTER_Z;
  const angle = Math.atan2(dz, dx);
  const wobble = Math.sin(angle * 3.0 + 0.7) * 2.1 + Math.cos(angle * 5.0 - 0.4) * 1.15;
  return Math.hypot(dx, dz) - wobble;
}

export function distanceToTarnCenter(x: number, z: number): number {
  const dx = x - TARN_CENTER_X;
  const dz = z - TARN_CENTER_Z;
  const angle = Math.atan2(dz, dx);
  const wobble = Math.sin(angle * 4.0 + 1.2) * 1.9 + Math.cos(angle * 3.0 - 0.8) * 1.1;
  return Math.hypot(dx, dz) - wobble;
}

export function distanceToSwampCenter(x: number, z: number): number {
  const dx = x - SWAMP_CENTER_X;
  const dz = z - SWAMP_CENTER_Z;
  const angle = Math.atan2(dz, dx);
  const wobble = Math.sin(angle * 3.0 - 0.6) * 2.8 + Math.cos(angle * 5.0 + 0.5) * 1.5;
  return Math.hypot(dx, dz) - wobble;
}

export interface RiverSample {
  x: number;
  z: number;
  tx: number;
  tz: number;
  t: number;
}

const RIVER_SEGMENT_COUNT = 44;

export function getRiverCenterPoint(t: number): { x: number; z: number } {
  const ct = Math.max(0, Math.min(1, t));
  // Winding mountain stream starting at the northern highlands (-16, -98)
  // and feeding smoothly into the northern shore of Mirror Lake (28, -22, radius 18.5).
  const rx = -16 + ct * 54 + Math.sin(ct * Math.PI * 2.2) * 9.5;
  const rz = -98 + ct * 62;
  return { x: rx, z: rz };
}

export const RIVER_SAMPLES: RiverSample[] = (() => {
  const raw: Array<{ x: number; z: number; t: number }> = [];
  for (let i = 0; i <= RIVER_SEGMENT_COUNT; i++) {
    const t = i / RIVER_SEGMENT_COUNT;
    const p = getRiverCenterPoint(t);
    raw.push({ x: p.x, z: p.z, t });
  }
  return raw.map((p, i) => {
    const prev = raw[Math.max(0, i - 1)];
    const next = raw[Math.min(raw.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    return { x: p.x, z: p.z, tx: dx / len, tz: dz / len, t: p.t };
  });
})();

/** Exact closest-point distance to the shared mountain river polyline. */
export function distanceToRiverChannel(x: number, z: number): number {
  if (z > -20 || z < -118 || x < -45 || x > 56) return 999;
  let minSq = Infinity;
  for (let i = 0; i < RIVER_SAMPLES.length - 1; i++) {
    const a = RIVER_SAMPLES[i];
    const b = RIVER_SAMPLES[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz || 1;
    const u = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq));
    const px = a.x + abx * u;
    const pz = a.z + abz * u;
    const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

/** Normalized downstream flow tangent along the mountain river at (x, z). */
export function getRiverFlowDir(x: number, z: number): { x: number; z: number } {
  let best = RIVER_SAMPLES[0];
  let bestSq = Infinity;
  for (let i = 0; i < RIVER_SAMPLES.length; i++) {
    const s = RIVER_SAMPLES[i];
    const dSq = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z);
    if (dSq < bestSq) {
      bestSq = dSq;
      best = s;
    }
  }
  return { x: best.tx, z: best.tz };
}

export function isInLake(x: number, z: number, margin = 0): boolean {
  return distanceToLakeCenter(x, z) < LAKE_RADIUS + margin;
}

export function isInTarn(x: number, z: number, margin = 0): boolean {
  return distanceToTarnCenter(x, z) < TARN_RADIUS + margin;
}

export function isInSwamp(x: number, z: number, margin = 0): boolean {
  return distanceToSwampCenter(x, z) < SWAMP_RADIUS + margin;
}

export const SEA_SHORE_DIST = 148;
let seaAngle = 0.25; // radians (East-Southeast by default, rotated deterministically per world seed)

export function getSeaAngle(): number {
  return seaAngle;
}

export function getSeaDirectionDeg(): number {
  return ((seaAngle * 180) / Math.PI + 360) % 360;
}

/** Signed distance inside the bounded coastal bay/sound (> 0 means Sea water, < 0 means dry shore/endless land). */
export function getSeaSignedDistance(x: number, z: number): number {
  const ux = Math.cos(seaAngle);
  const uz = Math.sin(seaAngle);
  const tx = -uz;
  const tz = ux;
  const along = x * ux + z * uz;
  const perp = x * tx + z * tz;
  const nearCurve = Math.sin(perp * 0.016 + seaAngle * 2.1) * 14.0 + Math.cos(perp * 0.039 - seaAngle) * 6.5;
  const farCurve = Math.cos(perp * 0.014 - seaAngle * 1.3) * 16.0 + Math.sin(perp * 0.031) * 7.0;
  const nearSigned = along - (SEA_SHORE_DIST + nearCurve);
  const farSigned = (SEA_SHORE_DIST + 375 + farCurve) - along;
  const sideSigned = (305 + Math.sin(along * 0.018 + seaAngle) * 14.0) - Math.abs(perp);
  return Math.min(nearSigned, farSigned, sideSigned);
}

export function isInSea(x: number, z: number, margin = 0): boolean {
  return getSeaSignedDistance(x, z) > -margin;
}

export function isInAnyDeepWaterBody(x: number, z: number, margin = 0): boolean {
  return isInLake(x, z, margin) || isInTarn(x, z, margin) || isInSea(x, z, margin);
}

/** True only inside rendered water features (lakes, tarn, sea, mountain stream, or swamp basin). */
export function isInActualWater(x: number, z: number, margin = 0): boolean {
  return (
    isInLake(x, z, margin) ||
    isInTarn(x, z, margin) ||
    isInSea(x, z, margin) ||
    distanceToRiverChannel(x, z) < 3.5 + margin ||
    isInSwamp(x, z, margin)
  );
}

export function isInClearing(x: number, z: number, scale = 1): boolean {
  for (const c of FOREST_CLEARINGS) {
    if (Math.hypot(x - c.x, z - c.z) < c.radius * scale) return true;
  }
  return false;
}

export function getMeadowInfluence(x: number, z: number): number {
  const d = Math.hypot(x - MEADOW_CENTER_X, z - MEADOW_CENTER_Z);
  return 1 - smoothstep(MEADOW_RADIUS * 0.45, MEADOW_RADIUS * 1.15, d);
}

export function getRockyRidgeInfluence(x: number, z: number): number {
  // Flint Ridge outcrop in north highlands
  const d = Math.hypot(x - 10, z + 88);
  return 1 - smoothstep(10, 28, d);
}

export const DEFAULT_WORLD_SEED = 20261224;

let activeWorldSeed = DEFAULT_WORLD_SEED;
let activeCrashX = CRASH_SITE_X;
let activeCrashZ = CRASH_SITE_Z;
let noiseOffX = 0;
let noiseOffZ = 0;
let noisePhaseA = 0.4;
let noisePhaseB = -0.2;
let noisePhaseC = 1.1;
let seedHillScale = 1.0;
let seedMacroScale = 1.0;
let seedTerrainRot = 0;

export function generateRandomSeed(): number {
  const buf = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
    return (buf[0] % 899999999) + 100000000;
  }
  return Math.floor(Math.random() * 899999999) + 100000000;
}

export function getWorldSeed(): number {
  return activeWorldSeed;
}

export function getCrashSite(): { x: number; z: number } {
  return { x: activeCrashX, z: activeCrashZ };
}

/**
 * Configures the active world seed, generating unique terrain noise offsets and selecting
 * a fresh dry-land crash site coordinate far from water bodies on every new seed.
 */
export function setWorldSeed(
  seed: number,
  explicitCrashX?: number,
  explicitCrashZ?: number,
): { seed: number; crashX: number; crashZ: number } {
  activeWorldSeed = (Math.floor(seed) >>> 0) || DEFAULT_WORLD_SEED;
  const r = mulberry32(activeWorldSeed);

  if (activeWorldSeed === DEFAULT_WORLD_SEED) {
    noiseOffX = 0;
    noiseOffZ = 0;
    noisePhaseA = 0.4;
    noisePhaseB = -0.2;
    noisePhaseC = 1.1;
    seaAngle = 0.25;
    seedHillScale = 1.0;
    seedMacroScale = 1.0;
    seedTerrainRot = 0;
  } else {
    noiseOffX = (r() - 0.5) * 9000;
    noiseOffZ = (r() - 0.5) * 9000;
    noisePhaseA = r() * Math.PI * 2;
    noisePhaseB = r() * Math.PI * 2;
    noisePhaseC = r() * Math.PI * 2;
    seaAngle = r() * Math.PI * 2;
    seedHillScale = 0.85 + r() * 0.55;
    seedMacroScale = 0.85 + r() * 0.65;
    seedTerrainRot = r() * Math.PI * 2;
  }

  if (typeof explicitCrashX === 'number' && typeof explicitCrashZ === 'number') {
    activeCrashX = explicitCrashX;
    activeCrashZ = explicitCrashZ;
  } else if (activeWorldSeed === DEFAULT_WORLD_SEED) {
    activeCrashX = CRASH_SITE_X;
    activeCrashZ = CRASH_SITE_Z;
  } else {
    // Pick a brand-new dry forest crash site on every seed across the wilderness
    let chosenX = 56;
    let chosenZ = 48;
    for (let attempt = 0; attempt < 96; attempt++) {
      const angle = r() * Math.PI * 2;
      const dist = 42 + r() * 140;
      const cx = Math.cos(angle) * dist;
      const cz = Math.sin(angle) * dist;
      if (isInAnyDeepWaterBody(cx, cz, CRASH_SITE_RADIUS + 6)) continue;
      if (isInSwamp(cx, cz, CRASH_SITE_RADIUS - 4)) continue;
      if (distanceToRiverChannel(cx, cz) < CRASH_SITE_RADIUS + 4) continue;
      if (Math.hypot(cx - 0, cz - 0) < 34) continue;
      chosenX = cx;
      chosenZ = cz;
      break;
    }
    activeCrashX = Math.round(chosenX * 10) / 10;
    activeCrashZ = Math.round(chosenZ * 10) / 10;
  }

  return { seed: activeWorldSeed, crashX: activeCrashX, crashZ: activeCrashZ };
}

/**
 * Deterministic endless wilderness terrain with rolling hills, two alpine lakes,
 * a winding mountain river, misty bog pools, sunlit meadow, rocky flint ridge,
 * a bounded coastal bay, and infinite seamless rolling wilderness in every direction.
 */
export function getTerrainHeight(x: number, z: number): number {
  const cosR = Math.cos(seedTerrainRot);
  const sinR = Math.sin(seedTerrainRot);
  const rx = x * cosR - z * sinR;
  const rz = x * sinR + z * cosR;
  const nx = rx + noiseOffX;
  const nz = rz + noiseOffZ;

  // Base layered rolling hills driven by world seed (completely continuous to ±infinity!)
  const h1 = Math.sin(nx * 0.029 + noisePhaseA) * Math.cos(nz * 0.026 + noisePhaseB) * 3.8 * seedHillScale;
  const h2 = Math.sin(nx * 0.055 - nz * 0.042 + noisePhaseC) * 1.75 * seedHillScale;
  const h3 = Math.cos(nx * 0.11 + nz * 0.095 + noisePhaseA * 0.5) * 0.45;
  const h4 = Math.sin(nx * 0.014 + noisePhaseB) * Math.sin(nz * 0.016 - noisePhaseA) * 3.1 * seedMacroScale;
  const h5 = Math.sin(nx * 0.0058 + noisePhaseC) * Math.cos(nz * 0.0064 - noisePhaseB) * 5.2 * seedMacroScale;
  let height = h1 + h2 + h3 + h4 + h5 + 0.65;

  // Flatten starting clearing gently so spawn & first camp stay grounded
  const startDist = Math.hypot(x, z);
  if (startDist < 20.5) {
    const startBlend = 1 - smoothstep(7.0, 20.0, startDist);
    height = height * (1 - startBlend * 0.82) + 0.4 * (startBlend * 0.82);
  }

  // Gently soften secondary clearings
  for (let i = 1; i < FOREST_CLEARINGS.length; i++) {
    const c = FOREST_CLEARINGS[i];
    const cd = Math.hypot(x - c.x, z - c.z);
    if (cd < c.radius * 1.35) {
      const cb = 1 - smoothstep(c.radius * 0.45, c.radius * 1.35, cd);
      height = height * (1 - cb * 0.48) + 0.72 * (cb * 0.48);
    }
  }

  // Gently level the active random crash site pad so the real-scale 30m split airliner settles flush on the earth
  const crashDist = Math.hypot(x - activeCrashX, z - activeCrashZ);
  if (crashDist < CRASH_SITE_RADIUS + 10) {
    const crashBlend = 1 - smoothstep(CRASH_SITE_RADIUS * 0.48, CRASH_SITE_RADIUS + 10, crashDist);
    height = height * (1 - crashBlend * 0.78) + 0.65 * (crashBlend * 0.78);
  }

  // Sunlit meadow rises into a gentle rolling plateau
  const meadowT = getMeadowInfluence(x, z);
  if (meadowT > 0.01) {
    height = height * (1 - meadowT * 0.5) + (1.1 + Math.sin(x * 0.07) * 0.45) * (meadowT * 0.5);
  }

  // Rocky northern flint ridge elevation
  const ridgeInf = getRockyRidgeInfluence(x, z);
  if (ridgeInf > 0.01) {
    height += ridgeInf * (4.6 + Math.sin(x * 0.25) * Math.cos(z * 0.22) * 1.2);
  }

  // Keep dry inland wilderness smoothly above WATER_LEVEL so hills/valleys NEVER flood
  // outside designated lakes, tarn, river, swamp, or coastal sea.
  const dryFloor = WATER_LEVEL + 0.48;
  if (height < dryFloor + 1.4) {
    // Smooth lower fold keeping undulating micro-relief while guaranteeing height >= dryFloor
    const excess = dryFloor + 1.4 - height;
    const lifted = dryFloor + 1.4 - Math.log1p(excess * 0.65) / 0.65;
    height = Math.max(dryFloor, lifted);
  }

  // Carve V1 Mirror Lake basin
  const lakeDist = distanceToLakeCenter(x, z);
  if (lakeDist < LAKE_RADIUS + 10.5) {
    const t = 1 - smoothstep(LAKE_RADIUS - 3.0, LAKE_RADIUS + 10.5, lakeDist);
    const bedDepth =
      lakeDist < LAKE_RADIUS - 4
        ? WATER_LEVEL - 2.35
        : WATER_LEVEL - 0.35 + (lakeDist - (LAKE_RADIUS - 4)) * 0.11;
    height = height * (1 - t) + bedDepth * t;
  }

  // Carve V2 North Alpine Tarn basin
  const tarnDist = distanceToTarnCenter(x, z);
  if (tarnDist < TARN_RADIUS + 9.5) {
    const t = 1 - smoothstep(TARN_RADIUS - 2.8, TARN_RADIUS + 9.5, tarnDist);
    const bedDepth =
      tarnDist < TARN_RADIUS - 3.5
        ? WATER_LEVEL - 2.2
        : WATER_LEVEL - 0.3 + (tarnDist - (TARN_RADIUS - 3.5)) * 0.1;
    height = height * (1 - t) + bedDepth * t;
  }

  // Carve shallow winding mountain stream feeding Mirror Lake (matches RIVER_SAMPLES exactly)
  const riverDist = distanceToRiverChannel(x, z);
  if (riverDist < 7.2) {
    const rt = 1 - smoothstep(1.8, 7.2, riverDist);
    const streamBed = WATER_LEVEL - 0.56 + Math.min(0.45, Math.max(0, (riverDist - 1.2) * 0.12));
    height = Math.min(height, height * (1 - rt) + streamBed * rt);
  }

  // Carve shallow atmospheric Misty Bog / Swamp basin with mossy hummocks
  const swampDist = distanceToSwampCenter(x, z);
  if (swampDist < SWAMP_RADIUS + 9.0) {
    const st = 1 - smoothstep(SWAMP_RADIUS * 0.55, SWAMP_RADIUS + 9.0, swampDist);
    const hummocks = Math.sin(x * 0.24) * Math.cos(z * 0.26) * 0.36;
    const bogFloor = WATER_LEVEL - 0.24 + hummocks;
    height = height * (1 - st * 0.9) + bogFloor * (st * 0.9);
  }

  // Carve coastal sandy beach sloping smoothly down into the open Sea seabed right at seaSigned = 0
  const seaSigned = getSeaSignedDistance(x, z);
  if (seaSigned > -28) {
    const beachT = smoothstep(-28, 2.0, seaSigned);
    const seaBed = seaSigned < 0
      ? WATER_LEVEL + Math.abs(seaSigned) * 0.08
      : seaSigned < 26
        ? WATER_LEVEL - 0.14 - seaSigned * 0.16
        : WATER_LEVEL - 4.3 - Math.min(3.5, (seaSigned - 26) * 0.04);
    height = height * (1 - beachT) + seaBed * beachT;
  }

  // Localized cave-mouth earth depression so walk-in rock tunnels descend underground without buried terrain poking through
  const caveMouths: Array<[number, number, number]> = [
    [-2, -34, 0],
    [-88, -12, 0.65],
  ];
  for (const [cx, cz, cyaw] of caveMouths) {
    const dx = x - cx;
    const dz = z - cz;
    if (Math.abs(dx) > 12 || Math.abs(dz) > 12) continue;
    const cosY = Math.cos(cyaw);
    const sinY = Math.sin(cyaw);
    const lx = dx * cosY - dz * sinY;
    const lz = dx * sinY + dz * cosY;
    if (Math.abs(lx) < 3.4 && lz < 1.2 && lz > -9.2) {
      const sideBlend = 1 - smoothstep(1.9, 3.4, Math.abs(lx));
      const depthBlend = smoothstep(1.2, -1.6, lz) * (1 - smoothstep(-7.4, -9.2, lz));
      const dip = sideBlend * depthBlend * Math.max(0, Math.min(1.65, (-lz + 0.5) * 0.25));
      height = Math.max(WATER_LEVEL + 0.12, height - dip);
    }
  }

  return height;
}

export function getTerrainSlope(x: number, z: number): number {
  const e = 0.6;
  const hx1 = getTerrainHeight(x + e, z);
  const hx0 = getTerrainHeight(x - e, z);
  const hz1 = getTerrainHeight(x, z + e);
  const hz0 = getTerrainHeight(x, z - e);
  const dx = (hx1 - hx0) / (2 * e);
  const dz = (hz1 - hz0) / (2 * e);
  return Math.hypot(dx, dz);
}

export function getWaterDepth(x: number, z: number): number {
  if (!isInActualWater(x, z, 0.35)) return 0;
  const h = getTerrainHeight(x, z);
  return Math.max(0, WATER_LEVEL - h);
}

// Keep alias for V1 imports
export function getLakeDepth(x: number, z: number): number {
  return getWaterDepth(x, z);
}

export function isNearAnyWaterShore(x: number, z: number, extra = 3.5): boolean {
  const d1 = distanceToLakeCenter(x, z);
  if (d1 >= LAKE_RADIUS - 4.5 && d1 <= LAKE_RADIUS + extra) return true;
  const d2 = distanceToTarnCenter(x, z);
  if (d2 >= TARN_RADIUS - 4.5 && d2 <= TARN_RADIUS + extra) return true;
  const sd = getSeaSignedDistance(x, z);
  if (sd >= -extra - 3.0 && sd <= 8.0) return true;
  const dr = distanceToRiverChannel(x, z);
  if (dr <= 6.2) return true;
  return false;
}

/** Natural dirt/pine-needle footpaths connecting clearings, camps, lakes, and landmarks. */
export function getTrailInfluence(x: number, z: number): number {
  const segInfluence = (ax: number, az: number, bx: number, bz: number, halfWidth: number) => {
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / lenSq));
    const px = ax + abx * t;
    const pz = az + abz * t;
    const wobble = Math.sin(t * Math.PI * 3.0) * 1.6;
    const dist = Math.hypot(x - px, z - pz) - Math.abs(wobble) * 0.25;
    return 1 - smoothstep(halfWidth * 0.35, halfWidth, dist);
  };

  return Math.max(
    segInfluence(0, 1.5, 16, -13, 3.0),     // Spawn -> Mirror Lake
    segInfluence(0, 0, -34, -24, 2.8),      // Spawn -> Hunter's Rest Camp
    segInfluence(-34, -24, -56, -50, 2.5),  // Hunter's Rest -> Alpine Tarn
    segInfluence(0, 2.0, 42, 28, 2.7),      // Spawn -> SE Meadow
    segInfluence(42, 28, 72, 50, 2.6),      // SE Meadow -> Sunlit Meadow
    segInfluence(-2, 4, -16, 84, 2.5),      // Spawn -> Southern Monolith
    segInfluence(-16, 46, -56, 56, 2.4),    // South pocket -> Misty Bog edge
    segInfluence(-10, -22, 10, -82, 2.3),   // North trail -> Flint Ridge
  );
}
