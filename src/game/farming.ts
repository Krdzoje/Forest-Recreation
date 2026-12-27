import * as THREE from 'three';
import { getCrashSite, getTerrainHeight, isInActualWater, mulberry32 } from './terrain';
import { FarmTileSave, MEADOW_CENTER_X, MEADOW_CENTER_Z } from './types';

/** Crops need water every 20 minutes (1200 seconds) in order to keep growing. */
export const CROP_WATER_INTERVAL_SEC = 1200;
/** Time (seconds) a watered wheat crop takes to grow from seed (0) to harvest-ready (1). */
export const CROP_GROW_DURATION_SEC = 240;
export const FARM_TILE_SIZE = 1.48;
export const FARM_GRID_DIM = 4;

export interface FarmPlotState {
  id: string;
  x: number;
  z: number;
  farmId?: string;
  tilled: boolean;
  planted: boolean;
  growth: number; // 0..1 (1 = fully grown golden wheat)
  wateredAtSec: number; // sim seconds when last watered
  isWild?: boolean;
}

export function isPlotWatered(plot: FarmPlotState, simTimeSec: number): boolean {
  if (plot.wateredAtSec < 0) return false;
  return simTimeSec - plot.wateredAtSec < CROP_WATER_INTERVAL_SEC;
}

export function getSecondsUntilDry(plot: FarmPlotState, simTimeSec: number): number {
  if (plot.wateredAtSec < 0) return 0;
  return Math.max(0, CROP_WATER_INTERVAL_SEC - (simTimeSec - plot.wateredAtSec));
}

export function formatMinutesRemaining(seconds: number): string {
  const m = Math.ceil(seconds / 60);
  if (m <= 1) return '<1m';
  return `${m}m`;
}

export function createPlotState(
  id: string,
  x: number,
  z: number,
  opts?: Partial<Omit<FarmPlotState, 'id' | 'x' | 'z'>>,
): FarmPlotState {
  return {
    id,
    x,
    z,
    farmId: opts?.farmId,
    tilled: opts?.tilled ?? true,
    planted: opts?.planted ?? false,
    growth: opts?.growth ?? 0,
    wateredAtSec: opts?.wateredAtSec ?? -99999,
    isWild: opts?.isWild ?? false,
  };
}

export function waterPlot(plot: FarmPlotState, simTimeSec: number): FarmPlotState {
  return { ...plot, wateredAtSec: simTimeSec };
}

export function plantSeedOnPlot(plot: FarmPlotState, simTimeSec: number): { plot: FarmPlotState; ok: boolean } {
  if (!plot.tilled || plot.planted) return { plot, ok: false };
  return {
    ok: true,
    plot: {
      ...plot,
      planted: true,
      growth: 0.08,
      // Freshly planted seed starts dry unless watered, encouraging watering every 20 mins
      wateredAtSec: plot.wateredAtSec >= simTimeSec - CROP_WATER_INTERVAL_SEC ? plot.wateredAtSec : -99999,
    },
  };
}

export function advanceCropPlot(
  plot: FarmPlotState,
  dt: number,
  simTimeSec: number,
  isRaining: boolean,
): FarmPlotState {
  if (!plot.planted) return plot;
  const wateredAtSec = isRaining ? simTimeSec : plot.wateredAtSec;
  const wet = wateredAtSec >= 0 && simTimeSec - wateredAtSec < CROP_WATER_INTERVAL_SEC;
  if (!wet || plot.growth >= 1) {
    return wateredAtSec !== plot.wateredAtSec ? { ...plot, wateredAtSec } : plot;
  }
  const nextGrowth = Math.min(1, plot.growth + dt / CROP_GROW_DURATION_SEC);
  return { ...plot, wateredAtSec, growth: nextGrowth };
}

export function harvestPlot(
  plot: FarmPlotState,
  usingIronHoe: boolean,
): { plot: FarmPlotState; wheatQty: number; seedQty: number; ok: boolean } {
  if (!plot.planted || plot.growth < 0.72) {
    return { plot, wheatQty: 0, seedQty: 0, ok: false };
  }
  const full = plot.growth >= 0.96;
  const wheatQty = (full ? 2 : 1) + (usingIronHoe ? 1 : 0);
  const seedQty = (full ? 2 : 1) + (usingIronHoe ? 1 : 0);
  return {
    ok: true,
    wheatQty,
    seedQty,
    plot: {
      ...plot,
      planted: false,
      growth: 0,
    },
  };
}

export interface WheatFarmLocation {
  id: string;
  cx: number;
  cz: number;
  name: string;
  dim: 3 | 4 | 5;
}

interface FarmTileRuntime extends FarmPlotState {
  group: THREE.Group;
  soilMesh: THREE.Mesh;
  soilMat: THREE.MeshStandardMaterial;
  cropGroup: THREE.Group;
  stalkMeshes: THREE.Mesh[];
  stalkMat: THREE.MeshStandardMaterial;
  hitProxy: THREE.Mesh;
}

export interface WheatFarmSystem {
  group: THREE.Group;
  farms: WheatFarmLocation[];
  tiles: FarmTileRuntime[];
  hitTargets: THREE.Object3D[];
  update: (dt: number, simTimeSec: number, isRaining: boolean, windStrength: number) => void;
  getTileById: (id: string) => FarmTileRuntime | undefined;
  findNearestTile: (x: number, z: number, maxDist: number) => FarmTileRuntime | null;
  findNearestFarm: (x: number, z: number) => { farm: WheatFarmLocation; dist: number } | null;
  tillDirtAt: (x: number, z: number, simTimeSec: number) => { ok: boolean; reason?: string; tile?: FarmTileRuntime };
  plantSeedOnTile: (id: string, simTimeSec: number) => boolean;
  waterTile: (id: string, simTimeSec: number) => boolean;
  harvestTile: (id: string, usingIronHoe: boolean) => { ok: boolean; wheatQty: number; seedQty: number };
  exportSaves: () => FarmTileSave[];
  importSaves: (saved: FarmTileSave[] | undefined) => void;
  resetAll: (seed: number) => void;
}

const DRY_SOIL_HEX = 0x7b5d3f;
const WET_SOIL_HEX = 0x3b2817;
const SPROUT_HEX = 0x5d9938;
const GROWING_HEX = 0x9aa83a;
const RIPE_WHEAT_HEX = 0xe3be4b;

function generateFarmLocations(seed: number): WheatFarmLocation[] {
  const rand = mulberry32((seed ^ 0xfa1234) >>> 0);
  const crash = getCrashSite();
  const farms: WheatFarmLocation[] = [];

  const sizes: Array<3 | 4 | 5> = [3, 4, 5];
  const pickDim = () => sizes[Math.floor(rand() * sizes.length) % sizes.length];

  // Always place one welcoming 4×4 unfenced wheat farm just east-southeast of Starting Glade!
  const starterCandidates: Array<[number, number]> = [
    [11, 9],
    [14, 12],
    [-10, -13],
    [10, -12],
  ];
  let placedStarter = false;
  for (const [sx, sz] of starterCandidates) {
    if (!isInActualWater(sx, sz, 4.5) && Math.hypot(sx - crash.x, sz - crash.z) > 16) {
      farms.push({ id: 'farm_starter', cx: sx, cz: sz, name: 'Glade Wheat Farm', dim: 4 });
      placedStarter = true;
      break;
    }
  }
  if (!placedStarter) {
    farms.push({ id: 'farm_starter', cx: 12, cz: 8, name: 'Glade Wheat Farm', dim: 4 });
  }

  // Sunlit Meadow homestead 5×5 farm (unfenced prepared dirt)
  if (!isInActualWater(MEADOW_CENTER_X - 4, MEADOW_CENTER_Z + 2, 5.5)) {
    farms.push({
      id: 'farm_meadow',
      cx: MEADOW_CENTER_X - 4,
      cz: MEADOW_CENTER_Z + 2,
      name: 'Meadow Wheat Farm',
      dim: 5,
    });
  }

  // Scatter 6 more random 3×3, 4×4, or 5×5 unfenced wheat farms across clearings
  let attempts = 0;
  while (farms.length < 8 && attempts < 220) {
    attempts++;
    const angle = rand() * Math.PI * 2;
    const dist = 28 + rand() * 88;
    const cx = Math.cos(angle) * dist;
    const cz = Math.sin(angle) * dist;
    if (isInActualWater(cx, cz, 5.5)) continue;
    if (Math.hypot(cx - crash.x, cz - crash.z) < 28) continue;
    if (farms.some((f) => Math.hypot(f.cx - cx, f.cz - cz) < 26)) continue;
    const dim = pickDim();
    farms.push({
      id: `farm_rand_${farms.length}`,
      cx,
      cz,
      name: `Wild ${dim}×${dim} Wheat Patch`,
      dim,
    });
  }

  return farms;
}

export function createWheatFarmSystem(initialSeed: number): WheatFarmSystem {
  const group = new THREE.Group();
  const farms: WheatFarmLocation[] = [];
  const tiles: FarmTileRuntime[] = [];
  const hitTargets: THREE.Object3D[] = [];
  const decoGroup = new THREE.Group();
  const tileRoot = new THREE.Group();
  group.add(decoGroup, tileRoot);

  // Shared geometries & materials for zero bloat
  const soilGeo = new THREE.BoxGeometry(FARM_TILE_SIZE - 0.08, 0.14, FARM_TILE_SIZE - 0.08);
  const stalkGeo = new THREE.ConeGeometry(0.055, 0.92, 5);
  stalkGeo.translate(0, 0.46, 0);
  const headGeo = new THREE.CapsuleGeometry(0.04, 0.18, 3, 5);
  const proxyGeo = new THREE.BoxGeometry(FARM_TILE_SIZE, 1.0, FARM_TILE_SIZE);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });

  let animClock = 0;

  const buildTileRuntime = (state: FarmPlotState): FarmTileRuntime => {
    const tGroup = new THREE.Group();
    const y = getTerrainHeight(state.x, state.z);
    tGroup.position.set(state.x, y, state.z);

    const soilMat = new THREE.MeshStandardMaterial({
      color: DRY_SOIL_HEX,
      roughness: 0.95,
      metalness: 0.0,
    });
    const soilMesh = new THREE.Mesh(soilGeo, soilMat);
    soilMesh.position.y = 0.04;
    soilMesh.receiveShadow = true;
    tGroup.add(soilMesh);

    const cropGroup = new THREE.Group();
    cropGroup.position.y = 0.09;
    const stalkMat = new THREE.MeshStandardMaterial({
      color: SPROUT_HEX,
      roughness: 0.84,
      metalness: 0.0,
    });
    const stalkMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 9; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const ox = (col - 1) * 0.42 + (((i * 37) % 10) - 5) * 0.025;
      const oz = (row - 1) * 0.42 + (((i * 53) % 10) - 5) * 0.025;
      const stalk = new THREE.Mesh(stalkGeo, stalkMat);
      stalk.position.set(ox, 0, oz);
      stalk.rotation.z = ((i % 3) - 1) * 0.08;
      stalk.rotation.x = ((row % 3) - 1) * 0.08;
      const head = new THREE.Mesh(headGeo, stalkMat);
      head.position.set(0, 0.86, 0);
      stalk.add(head);
      stalkMeshes.push(stalk);
      cropGroup.add(stalk);
    }
    tGroup.add(cropGroup);

    const hitProxy = new THREE.Mesh(proxyGeo, proxyMat);
    hitProxy.position.y = 0.48;
    hitProxy.userData = { farmTileId: state.id };
    tGroup.add(hitProxy);

    tileRoot.add(tGroup);
    hitTargets.push(hitProxy);

    const runtime: FarmTileRuntime = {
      ...state,
      group: tGroup,
      soilMesh,
      soilMat,
      cropGroup,
      stalkMeshes,
      stalkMat,
      hitProxy,
    };
    tiles.push(runtime);
    return runtime;
  };

  const syncTileVisual = (tile: FarmTileRuntime, simTimeSec: number, windStrength: number) => {
    const wet = isPlotWatered(tile, simTimeSec);
    tile.soilMat.color.setHex(wet ? WET_SOIL_HEX : DRY_SOIL_HEX);
    tile.soilMat.roughness = wet ? 0.48 : 0.95;

    tile.cropGroup.visible = tile.planted;
    if (tile.planted) {
      const g = THREE.MathUtils.clamp(tile.growth, 0.06, 1);
      const scaleY = 0.2 + g * 0.92;
      const scaleXZ = 0.65 + g * 0.45;
      tile.cropGroup.scale.set(scaleXZ, scaleY, scaleXZ);
      const hex = g >= 0.9 ? RIPE_WHEAT_HEX : g >= 0.5 ? GROWING_HEX : SPROUT_HEX;
      tile.stalkMat.color.setHex(hex);
      const sway = Math.sin(animClock * 2.4 + tile.x * 0.9 + tile.z * 0.7) * (0.04 + windStrength * 0.14);
      tile.cropGroup.rotation.z = sway;
    }
  };

  const clearScene = () => {
    decoGroup.clear();
    tileRoot.clear();
    farms.length = 0;
    tiles.length = 0;
    hitTargets.length = 0;
  };

  const populate = (seed: number) => {
    clearScene();
    const rand = mulberry32((seed ^ 0x44f912) >>> 0);
    const locs = generateFarmLocations(seed);
    for (const farm of locs) {
      farms.push(farm);
      // Pure 3x3, 4x4, or 5x5 prepared dirt tiles — NO fences, rails, or posts!
      const dim = farm.dim;
      const offset = (dim - 1) * FARM_TILE_SIZE * 0.5;
      for (let r = 0; r < dim; r++) {
        for (let c = 0; c < dim; c++) {
          const tx = farm.cx + c * FARM_TILE_SIZE - offset;
          const tz = farm.cz + r * FARM_TILE_SIZE - offset;
          const growth = 0.85 + rand() * 0.15;
          const state = createPlotState(`${farm.id}_${r}_${c}`, tx, tz, {
            farmId: farm.id,
            tilled: true,
            planted: true,
            growth: farm.id === 'farm_starter' ? 1.0 : growth,
            wateredAtSec: 0,
            isWild: true,
          });
          const runtime = buildTileRuntime(state);
          syncTileVisual(runtime, 0, 0.2);
        }
      }
    }
  };

  populate(initialSeed);

  const update = (dt: number, simTimeSec: number, isRaining: boolean, windStrength: number) => {
    animClock += dt;
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      if (t.planted) {
        const next = advanceCropPlot(t, dt, simTimeSec, isRaining);
        t.growth = next.growth;
        t.wateredAtSec = next.wateredAtSec;
      }
      syncTileVisual(t, simTimeSec, windStrength);
    }
  };

  const getTileById = (id: string) => tiles.find((t) => t.id === id);

  const findNearestTile = (x: number, z: number, maxDist: number): FarmTileRuntime | null => {
    let best: FarmTileRuntime | null = null;
    let bestD = maxDist;
    for (const t of tiles) {
      const d = Math.hypot(t.x - x, t.z - z);
      if (d <= bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  };

  const findNearestFarm = (x: number, z: number) => {
    if (farms.length === 0) return null;
    let best = farms[0];
    let bestD = Math.hypot(best.cx - x, best.cz - z);
    for (let i = 1; i < farms.length; i++) {
      const f = farms[i];
      const d = Math.hypot(f.cx - x, f.cz - z);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    return { farm: best, dist: bestD };
  };

  const tillDirtAt = (
    x: number,
    z: number,
    simTimeSec: number,
  ): { ok: boolean; reason?: string; tile?: FarmTileRuntime } => {
    if (isInActualWater(x, z, 1.4)) {
      return { ok: false, reason: 'Cannot till underwater.' };
    }
    const existing = findNearestTile(x, z, FARM_TILE_SIZE * 0.65);
    if (existing) {
      return { ok: false, reason: 'This dirt is already tilled!' };
    }
    // Snap cleanly to world farm grid so tilled plots align neatly into 4×4 gardens!
    const gx = Math.round(x / FARM_TILE_SIZE) * FARM_TILE_SIZE;
    const gz = Math.round(z / FARM_TILE_SIZE) * FARM_TILE_SIZE;
    const state = createPlotState(`player_${Math.round(gx * 10)}_${Math.round(gz * 10)}_${tiles.length}`, gx, gz, {
      tilled: true,
      planted: false,
      growth: 0,
      wateredAtSec: -99999,
      isWild: false,
    });
    const runtime = buildTileRuntime(state);
    syncTileVisual(runtime, simTimeSec, 0.2);
    return { ok: true, tile: runtime };
  };

  const plantSeedOnTile = (id: string, simTimeSec: number): boolean => {
    const tile = getTileById(id);
    if (!tile) return false;
    const res = plantSeedOnPlot(tile, simTimeSec);
    if (!res.ok) return false;
    tile.planted = res.plot.planted;
    tile.growth = res.plot.growth;
    tile.wateredAtSec = res.plot.wateredAtSec;
    syncTileVisual(tile, simTimeSec, 0.2);
    return true;
  };

  const waterTile = (id: string, simTimeSec: number): boolean => {
    const tile = getTileById(id);
    if (!tile) return false;
    const next = waterPlot(tile, simTimeSec);
    tile.wateredAtSec = next.wateredAtSec;
    syncTileVisual(tile, simTimeSec, 0.2);
    return true;
  };

  const harvestTile = (id: string, usingIronHoe: boolean) => {
    const tile = getTileById(id);
    if (!tile) return { ok: false, wheatQty: 0, seedQty: 0 };
    const res = harvestPlot(tile, usingIronHoe);
    if (!res.ok) return { ok: false, wheatQty: 0, seedQty: 0 };
    tile.planted = res.plot.planted;
    tile.growth = res.plot.growth;
    syncTileVisual(tile, 0, 0.2);
    return { ok: true, wheatQty: res.wheatQty, seedQty: res.seedQty };
  };

  const exportSaves = (): FarmTileSave[] =>
    tiles.map((t) => ({
      id: t.id,
      x: t.x,
      z: t.z,
      farmId: t.farmId,
      tilled: t.tilled,
      planted: t.planted,
      growth: t.growth,
      wateredAtSec: t.wateredAtSec,
      isWild: t.isWild,
    }));

  const importSaves = (saved: FarmTileSave[] | undefined) => {
    if (!saved || saved.length === 0) return;
    for (const s of saved) {
      const existing = getTileById(s.id);
      if (existing) {
        existing.tilled = s.tilled;
        existing.planted = s.planted;
        existing.growth = s.growth;
        existing.wateredAtSec = s.wateredAtSec;
        syncTileVisual(existing, 0, 0.2);
      } else {
        const runtime = buildTileRuntime({
          id: s.id,
          x: s.x,
          z: s.z,
          farmId: s.farmId,
          tilled: s.tilled,
          planted: s.planted,
          growth: s.growth,
          wateredAtSec: s.wateredAtSec,
          isWild: false,
        });
        syncTileVisual(runtime, 0, 0.2);
      }
    }
  };

  const resetAll = (seed: number) => {
    populate(seed);
  };

  return {
    group,
    farms,
    tiles,
    hitTargets,
    update,
    getTileById,
    findNearestTile,
    findNearestFarm,
    tillDirtAt,
    plantSeedOnTile,
    waterTile,
    harvestTile,
    exportSaves,
    importSaves,
    resetAll,
  };
}
