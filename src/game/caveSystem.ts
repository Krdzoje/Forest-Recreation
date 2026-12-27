import * as THREE from 'three';
import { getTerrainHeight } from './terrain';
import type { ProceduralTextureSet } from './textures';
import { ItemId } from './types';

export type CaveId = 'deer' | 'wolf';

export const CAVE_FLOOR_Y = -120;

export interface CaveEntrance {
  id: string;
  caveId: CaveId;
  name: string;
  godName: string;
  x: number;
  z: number;
  yaw: number;
}

/**
 * Real walk-in rocky cavern entrances embedded into the forest earth:
 * - Deer God Cavern at (-2, -34, yaw: 0) -> guarded by Deer-Skull Cannibals & Wendigo (Lightning Staff)
 * - Wolf God Cavern at (-88, -12, yaw: 0.65) -> guarded by Wolf-Skull Cannibals & Amarok (Staff of Fire)
 */
export const CAVE_ENTRANCES: CaveEntrance[] = [
  { id: 'deer_god_cave', caveId: 'deer', name: 'Deer God Cavern', godName: 'Wendigo', x: -2, z: -34, yaw: 0 },
  { id: 'wolf_god_cave', caveId: 'wolf', name: 'Wolf God Cavern', godName: 'Amarok', x: -88, z: -12, yaw: 0.65 },
];

export function getCaveOriginX(caveId: CaveId): number {
  return caveId === 'wolf' ? 240 : 0;
}

export function getCaveIdFromX(x: number): CaveId {
  return x >= 120 ? 'wolf' : 'deer';
}

/** Point just inside the shadowed cave tunnel mouth where walking in descends seamlessly underground. */
export function getCaveEntranceMouthPos(ent: CaveEntrance): { x: number; z: number } {
  return {
    x: ent.x - Math.sin(ent.yaw) * 1.5,
    z: ent.z - Math.cos(ent.yaw) * 1.5,
  };
}

/** Safe forest clearing point right outside the cave mouth, facing outward away from the stone opening. */
export function getCaveSurfaceExitPos(ent: CaveEntrance): { x: number; z: number; yaw: number } {
  return {
    x: ent.x + Math.sin(ent.yaw) * 4.4,
    z: ent.z + Math.cos(ent.yaw) * 4.4,
    yaw: (ent.yaw + Math.PI) % (Math.PI * 2),
  };
}

/** Continuous Y elevation along the surface rock tunnel floor ramp sloping underground. */
export function getSurfaceCaveRampFloorY(ent: CaveEntrance, wx: number, wz: number): number {
  const c = Math.cos(ent.yaw);
  const s = Math.sin(ent.yaw);
  const dx = wx - ent.x;
  const dz = wz - ent.z;
  const lz = dx * s + dz * c;
  const baseGround = getTerrainHeight(ent.x, ent.z);
  const t = Math.max(0, Math.min(1, (-lz + 0.5) / 8.5));
  return baseGround - t * 1.45;
}

/** Solid exterior cliff flank & rock mound colliders registered with worldBuilder so players cannot walk through cave stone. */
export function getCaveSurfaceColliders(): {
  cylinders: Array<{ id: string; x: number; z: number; radius: number; kind: 'rock' }>;
  boxes: Array<{ id: string; x: number; z: number; halfW: number; halfD: number; rotation: number; kind: 'rock' }>;
} {
  const cylinders: Array<{ id: string; x: number; z: number; radius: number; kind: 'rock' }> = [];
  const boxes: Array<{ id: string; x: number; z: number; halfW: number; halfD: number; rotation: number; kind: 'rock' }> = [];
  for (const ent of CAVE_ENTRANCES) {
    const c = Math.cos(ent.yaw);
    const s = Math.sin(ent.yaw);
    const toWorld = (lx: number, lz: number) => ({
      x: ent.x + lx * c + lz * s,
      z: ent.z - lx * s + lz * c,
    });
    // Left & right rocky flank walls framing the walk-in tunnel
    const leftWall = toWorld(-2.95, -4.1);
    const rightWall = toWorld(2.95, -4.1);
    const backWall = toWorld(0, -8.35);
    boxes.push(
      { id: `${ent.id}_wall_l`, x: leftWall.x, z: leftWall.z, halfW: 0.95, halfD: 4.5, rotation: ent.yaw, kind: 'rock' },
      { id: `${ent.id}_wall_r`, x: rightWall.x, z: rightWall.z, halfW: 0.95, halfD: 4.5, rotation: ent.yaw, kind: 'rock' },
      { id: `${ent.id}_wall_back`, x: backWall.x, z: backWall.z, halfW: 3.4, halfD: 0.95, rotation: ent.yaw, kind: 'rock' },
    );
    // Corner buttress boulders framing the mouth arch
    for (const [bx, bz, rad, tag] of [
      [-2.85, 0.35, 1.3, 'arch_l'],
      [2.85, 0.35, 1.3, 'arch_r'],
      [-3.55, -2.5, 1.45, 'side_l'],
      [3.55, -2.5, 1.45, 'side_r'],
      [-3.3, -6.2, 1.4, 'rear_l'],
      [3.3, -6.2, 1.4, 'rear_r'],
    ] as const) {
      const wp = toWorld(bx, bz);
      cylinders.push({ id: `${ent.id}_${tag}`, x: wp.x, z: wp.z, radius: rad, kind: 'rock' });
    }
  }
  return { cylinders, boxes };
}

/** Seamless walk-in transfer into underground tunnel matching lateral offset and heading without sudden snap. */
export function computeCaveEntryTransfer(
  ent: CaveEntrance,
  px: number,
  pz: number,
  playerYaw: number,
): { x: number; y: number; z: number; yaw: number } {
  const originX = getCaveOriginX(ent.caveId);
  const c = Math.cos(ent.yaw);
  const s = Math.sin(ent.yaw);
  const dx = px - ent.x;
  const dz = pz - ent.z;
  const lx = dx * c - dz * s;
  const clampedLx = Math.max(-1.6, Math.min(1.6, lx));
  const ux = originX + clampedLx;
  const uz = 14.3;
  const uy = getCaveFloorYAt(ux, uz);
  // Relative yaw preserved into canonical cave north (-Z)
  const relYaw = playerYaw - ent.yaw;
  return { x: ux, y: uy, z: uz, yaw: relYaw };
}

/** Seamless walk-out transfer returning back up into the shaded rock mouth slope (1.5m hysteresis outside trigger). */
export function computeCaveExitTransfer(
  ent: CaveEntrance,
  ux: number,
  uz: number,
  playerYaw: number,
): { x: number; y: number; z: number; yaw: number } {
  const originX = getCaveOriginX(ent.caveId);
  const clampedLx = Math.max(-1.6, Math.min(1.6, ux - originX));
  const targetLz = Math.max(-4.9, Math.min(-3.8, -4.65 - (15.4 - uz) * 0.4));
  const c = Math.cos(ent.yaw);
  const s = Math.sin(ent.yaw);
  const wx = ent.x + clampedLx * c + targetLz * s;
  const wz = ent.z - clampedLx * s + targetLz * c;
  const wy = getSurfaceCaveRampFloorY(ent, wx, wz);
  const outYaw = playerYaw + ent.yaw;
  return { x: wx, y: wy, z: wz, yaw: outYaw };
}

/** Nighttime stealth/sight check for patrolling surface cannibals. */
export function canNightCannibalSeePlayer(
  cx: number,
  cz: number,
  cyaw: number,
  px: number,
  pz: number,
  playerHasLight: boolean,
): boolean {
  const dx = px - cx;
  const dz = pz - cz;
  const dist = Math.hypot(dx, dz);
  const maxSight = playerHasLight ? 36 : 26;
  if (dist > maxSight) return false;
  if (dist <= 9.5) return true;
  // Unit forward vector from mesh rotation.y (in Three.js, rotation.y = theta means local +Z points along (sin theta, cos theta))
  const fx = Math.sin(cyaw);
  const fz = Math.cos(cyaw);
  const dot = (dx * fx + dz * fz) / Math.max(0.001, dist);
  return dot >= (playerHasLight ? -0.15 : 0.15);
}

export interface CaveOreVein {
  id: string;
  caveId: CaveId;
  type: 'iron_ore' | 'gold_ore';
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  mined: boolean;
  mesh: THREE.Group;
}

export interface CaveEnemy {
  id: string;
  caveId: CaveId;
  isBoss: boolean;
  bossKind?: 'wendigo' | 'amarok';
  isSurfaceNight?: boolean;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  dead: boolean;
  alerted?: boolean;
  homeX: number;
  homeZ: number;
  attackCooldown: number;
  boltCooldown: number;
  hitFlash: number;
  walkPhase: number;
  group: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  staffOrb?: THREE.Mesh;
}

export interface CaveLightningBolt {
  mesh: THREE.Line;
  mat: THREE.LineBasicMaterial;
  life: number;
  maxLife: number;
  color: number;
}

export interface CaveFireball {
  mesh: THREE.Group;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  sourceName: string;
}

export interface CaveFireBurst {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface CaveRoom {
  x: number;
  z: number;
  radius: number;
}

interface CaveCorridor {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfWidth: number;
}

interface CavePillar {
  x: number;
  z: number;
  radius: number;
}

export const CAVE_EXIT_POS = new THREE.Vector3(0, CAVE_FLOOR_Y, 15.2);
export const CAVE_SPAWN_POS = new THREE.Vector3(0, CAVE_FLOOR_Y, 2.0);
export const CAVE_BOSS_CENTER = new THREE.Vector3(0, CAVE_FLOOR_Y, -96);
export const CAVE_BOSS_ROOM_RADIUS = 17.5;

export function getCaveFloorYAt(x: number, z: number): number {
  const originX = getCaveOriginX(getCaveIdFromX(x));
  const lx = x - originX;
  if (Math.abs(lx) <= 4.5 && z > 8.5) {
    return CAVE_FLOOR_Y + Math.max(0, Math.min(18.0, z) - 8.5) * 0.16;
  }
  return CAVE_FLOOR_Y;
}

const LOCAL_CAVE_ROOMS: CaveRoom[] = [
  { x: 0, z: 2, radius: 10.5 },         // Entrance hall
  { x: -16, z: -24, radius: 11.5 },     // Iron Grotto (West)
  { x: 16, z: -32, radius: 11.5 },      // Crystal & Ore Hall (East)
  { x: 0, z: -58, radius: 12.5 },       // Shrine & Gold Vein Cavern
  { x: 0, z: -96, radius: CAVE_BOSS_ROOM_RADIUS }, // God Altar / Boss Chamber
];

const LOCAL_CAVE_CORRIDORS: CaveCorridor[] = [
  { x1: 0, z1: 8, x2: 0, z2: 18.0, halfWidth: 2.65 },
  { x1: 0, z1: 2, x2: -16, z2: -24, halfWidth: 4.5 },
  { x1: 0, z1: 2, x2: 16, z2: -32, halfWidth: 4.5 },
  { x1: -16, z1: -24, x2: 0, z2: -58, halfWidth: 4.5 },
  { x1: 16, z1: -32, x2: 0, z2: -58, halfWidth: 4.5 },
  { x1: 0, z1: -58, x2: 0, z2: -96, halfWidth: 4.8 },
];

const LOCAL_CAVE_PILLARS: CavePillar[] = [
  { x: -9.5, z: -88.5, radius: 1.35 },
  { x: 9.5, z: -88.5, radius: 1.35 },
  { x: -11.5, z: -96.5, radius: 1.35 },
  { x: 11.5, z: -96.5, radius: 1.35 },
  { x: -9.5, z: -104.5, radius: 1.35 },
  { x: 9.5, z: -104.5, radius: 1.35 },
  { x: -15.5, z: -24, radius: 1.25 },
  { x: 16, z: -31, radius: 1.25 },
  // Shrine altars (solid rock pedestals)
  { x: 0, z: -57.5, radius: 1.55 },
  { x: 0, z: -103.5, radius: 1.85 },
];

function pointToSegmentDistSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): { distSq: number; cx: number; cz: number } {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 0.0001 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
  const cx = ax + vx * t;
  const cz = az + vz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return { distSq: dx * dx + dz * dz, cx, cz };
}

/** Keeps any actor strictly inside carved underground cavern rooms/corridors and outside walls, pillars, shrines & rock outcrops. */
export function clampToCaveWalkable(
  x: number,
  z: number,
  actorRadius = 0.55,
  caveId?: CaveId,
  extraObstacles: Array<{ x: number; z: number; radius: number }> = [],
): { x: number; z: number } {
  const cid = caveId ?? getCaveIdFromX(x);
  const originX = getCaveOriginX(cid);
  const lx = x - originX;
  let bestInside = false;
  let nearestX = 0;
  let nearestZ = 0;
  let bestOverflow = Infinity;

  for (const r of LOCAL_CAVE_ROOMS) {
    const dx = lx - r.x;
    const dz = z - r.z;
    const dist = Math.hypot(dx, dz);
    const maxR = Math.max(1, r.radius - actorRadius - 0.65);
    if (dist <= maxR) {
      bestInside = true;
      break;
    }
    const overflow = dist - maxR;
    if (overflow < bestOverflow) {
      bestOverflow = overflow;
      const nx = dist > 0.001 ? dx / dist : 0;
      const nz = dist > 0.001 ? dz / dist : 1;
      nearestX = r.x + nx * maxR;
      nearestZ = r.z + nz * maxR;
    }
  }

  if (!bestInside) {
    for (const c of LOCAL_CAVE_CORRIDORS) {
      const { distSq, cx, cz } = pointToSegmentDistSq(lx, z, c.x1, c.z1, c.x2, c.z2);
      const maxW = Math.max(1, c.halfWidth - actorRadius - 0.5);
      const dist = Math.sqrt(distSq);
      if (dist <= maxW) {
        bestInside = true;
        break;
      }
      const overflow = dist - maxW;
      if (overflow < bestOverflow) {
        bestOverflow = overflow;
        const dx = lx - cx;
        const dz = z - cz;
        const nx = dist > 0.001 ? dx / dist : 1;
        const nz = dist > 0.001 ? dz / dist : 0;
        nearestX = cx + nx * maxW;
        nearestZ = cz + nz * maxW;
      }
    }
  }

  let rx = originX + (bestInside ? lx : nearestX);
  let rz = bestInside ? z : nearestZ;

  for (const p of LOCAL_CAVE_PILLARS) {
    const px = originX + p.x;
    const dx = rx - px;
    const dz = rz - p.z;
    const minD = p.radius + actorRadius;
    const d2 = dx * dx + dz * dz;
    if (d2 < minD * minD) {
      const d = Math.max(0.001, Math.sqrt(d2));
      rx = px + (dx / d) * minD;
      rz = p.z + (dz / d) * minD;
    }
  }

  for (const obs of extraObstacles) {
    const dx = rx - obs.x;
    const dz = rz - obs.z;
    const minD = obs.radius + actorRadius;
    const d2 = dx * dx + dz * dz;
    if (d2 < minD * minD) {
      const d = Math.max(0.001, Math.sqrt(d2));
      rx = obs.x + (dx / d) * minD;
      rz = obs.z + (dz / d) * minD;
    }
  }

  return { x: rx, z: rz };
}

/** Raycasts 2D XZ projectile ray against underground cavern rock boundaries; returns hit distance or null. */
export function raycastCaveWallDist(
  caveId: CaveId,
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  maxDist: number,
): number | null {
  const len = Math.hypot(dx, dz);
  if (len < 0.0001) return null;
  const ndx = dx / len;
  const ndz = dz / len;
  const originX = getCaveOriginX(caveId);
  const step = 0.55;
  for (let d = step; d <= maxDist; d += step) {
    const sx = ox + ndx * d;
    const sz = oz + ndz * d;
    const lx = sx - originX;
    let inside = false;
    for (const r of LOCAL_CAVE_ROOMS) {
      if (Math.hypot(lx - r.x, sz - r.z) <= r.radius - 0.35) {
        inside = true;
        break;
      }
    }
    if (!inside) {
      for (const c of LOCAL_CAVE_CORRIDORS) {
        if (pointToSegmentDistSq(lx, sz, c.x1, c.z1, c.x2, c.z2).distSq <= (c.halfWidth - 0.25) ** 2) {
          inside = true;
          break;
        }
      }
    }
    if (!inside) return d;
    for (const p of LOCAL_CAVE_PILLARS) {
      if (Math.hypot(lx - p.x, sz - p.z) < p.radius - 0.1) return d;
    }
  }
  return null;
}

/** Creates a shared rock PBR material using textured rockColor + rockNormal. */
function makeRockMaterial(
  textures: ProceduralTextureSet | undefined,
  tintHex: number,
  repX = 2.2,
  repY = 2.2,
  roughness = 0.91,
): THREE.MeshStandardMaterial {
  if (textures) {
    const cMap = textures.rockColor.clone();
    cMap.repeat.set(repX, repY);
    cMap.wrapS = THREE.RepeatWrapping;
    cMap.wrapT = THREE.RepeatWrapping;
    cMap.needsUpdate = true;
    const nMap = textures.rockNormal.clone();
    nMap.repeat.set(repX, repY);
    nMap.wrapS = THREE.RepeatWrapping;
    nMap.wrapT = THREE.RepeatWrapping;
    nMap.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map: cMap,
      normalMap: nMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      color: tintHex,
      roughness,
      metalness: 0.08,
    });
  }
  return new THREE.MeshStandardMaterial({ color: tintHex, roughness, metalness: 0.08 });
}

/** Builds a craggy displaced cave rock outcrop inspired by jagged subterranean limestone/basalt formations. */
function createJaggedRockGeometry(radius: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(radius, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const h = Math.sin(vx * 3.7 + seed) * Math.cos(vy * 4.3 - seed * 0.7) * Math.sin(vz * 3.1 + seed * 1.3);
    const s = 1 + h * 0.24;
    pos.setXYZ(i, vx * s, vy * s, vz * s);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Prehistoric Cave Bear Skull prop (inspired by "The Cave Bear's Skull") with broad cranium, brow ridge & fangs. */
export function createCaveBearSkullMesh(scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xd9cfba, roughness: 0.68, metalness: 0.03 });
  const agedMat = new THREE.MeshStandardMaterial({ color: 0xa69982, roughness: 0.78, metalness: 0.02 });
  const socketMat = new THREE.MeshStandardMaterial({ color: 0x161311, roughness: 0.95 });

  // Massive domed prehistoric cranium
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), boneMat);
  cranium.scale.set(0.95, 0.85, 1.25);
  cranium.position.set(0, 0.22, -0.06);
  g.add(cranium);

  // Sagittal crest ridge along top of skull
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.34), agedMat);
  crest.position.set(0, 0.36, -0.08);
  g.add(crest);

  // Prominent zygomatic cheek arches & heavy brow
  for (const side of [-1, 1]) {
    const zygoma = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.026, 5, 10, Math.PI), boneMat);
    zygoma.rotation.y = side * (Math.PI / 2);
    zygoma.rotation.x = Math.PI * 0.15;
    zygoma.position.set(side * 0.17, 0.18, 0.05);
    g.add(zygoma);

    const eyeSocket = new THREE.Mesh(new THREE.SphereGeometry(0.055, 7, 6), socketMat);
    eyeSocket.position.set(side * 0.1, 0.22, 0.16);
    g.add(eyeSocket);

    const canine = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 6), boneMat);
    canine.rotation.x = Math.PI + 0.08;
    canine.position.set(side * 0.075, 0.08, 0.36);
    g.add(canine);
  }

  // Long heavy bear snout + open nasal aperture
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.32), boneMat);
  snout.position.set(0, 0.17, 0.26);
  const nasal = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.075, 0.06), socketMat);
  nasal.position.set(0, 0.19, 0.41);
  g.add(snout, nasal);

  // Row of front incisors & molars
  for (let i = -2; i <= 2; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.045, 5), boneMat);
    tooth.rotation.x = Math.PI;
    tooth.position.set(i * 0.026, 0.085, 0.41);
    g.add(tooth);
  }

  g.scale.setScalar(scale);
  return g;
}

/** Attaches a sculpted Deer Skull Helm (antlers + bleached stag muzzle) to a cannibal head pivot. */
function attachDeerSkullHelm(headGroup: THREE.Group, isSurface: boolean): void {
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.62 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: 0x8b6e52, roughness: 0.78 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: isSurface ? 0x6ef2ff : 0x56dfff,
    emissive: 0x22c8f5,
    emissiveIntensity: 1.85,
    roughness: 0.2,
  });

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 9, 8), boneMat);
  cap.scale.set(0.92, 0.94, 1.15);
  cap.position.set(0, 0.04, 0.03);
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.088, 0.28, 7), boneMat);
  muzzle.rotation.x = Math.PI / 2 + 0.18;
  muzzle.position.set(0, -0.02, 0.19);
  headGroup.add(cap, muzzle);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), glowMat);
    eye.position.set(side * 0.075, 0.04, 0.16);
    headGroup.add(eye);

    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.026, 0.42, 6), antlerMat);
    beam.position.set(side * 0.14, 0.28, -0.03);
    beam.rotation.z = -side * 0.48;
    beam.rotation.x = -0.22;
    headGroup.add(beam);

    const tine1 = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.18, 5), antlerMat);
    tine1.position.set(side * 0.24, 0.36, 0.05);
    tine1.rotation.set(0.38, 0, -side * 0.25);
    const tine2 = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.16, 5), antlerMat);
    tine2.position.set(side * 0.29, 0.46, -0.06);
    tine2.rotation.set(-0.2, 0, -side * 0.42);
    headGroup.add(tine1, tine2);
  }
}

/** Attaches a sculpted Wolf Skull Helm (fangs + ear-crest ridges + glowing ember eyes) to a cannibal head pivot. */
function attachWolfSkullHelm(headGroup: THREE.Group): void {
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xddd4c2, roughness: 0.6 });
  const crestMat = new THREE.MeshStandardMaterial({ color: 0x8f8371, roughness: 0.72 });
  const fireEyeMat = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    emissive: 0xff5a12,
    emissiveIntensity: 2.0,
    roughness: 0.18,
  });

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.195, 9, 8), boneMat);
  cap.scale.set(0.96, 0.9, 1.2);
  cap.position.set(0, 0.04, 0.02);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.28), boneMat);
  snout.position.set(0, -0.01, 0.2);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.26), crestMat);
  bridge.position.set(0, 0.06, 0.18);
  headGroup.add(cap, snout, bridge);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), fireEyeMat);
    eye.position.set(side * 0.078, 0.035, 0.165);
    headGroup.add(eye);

    const earSpike = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.2, 5), boneMat);
    earSpike.position.set(side * 0.125, 0.21, -0.04);
    earSpike.rotation.set(-0.22, 0, -side * 0.2);
    headGroup.add(earSpike);

    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.075, 5), boneMat);
    fang.rotation.x = Math.PI;
    fang.position.set(side * 0.05, -0.07, 0.29);
    headGroup.add(fang);
  }
}

function createCultCannibalMesh(caveId: CaveId, isSurface: boolean): {
  group: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
} {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    color: caveId === 'wolf' ? 0x8d766d : 0x99887f,
    roughness: 0.74,
    metalness: 0.04,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    color: caveId === 'wolf' ? 0x2c1b18 : 0x232d2f,
    roughness: 0.92,
    metalness: 0.05,
  });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d0, roughness: 0.65 });

  // Torso with ritual shoulder war-paint bands & bone necklace
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.26), skinMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  g.add(torso);

  const kilt = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.28), clothMat);
  kilt.position.y = 0.78;
  g.add(kilt);

  const paintMat = new THREE.MeshStandardMaterial({
    color: caveId === 'wolf' ? 0xc2381c : 0x45c8e6,
    roughness: 0.6,
  });
  const warBand = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.08, 0.27), paintMat);
  warBand.position.y = 1.24;
  g.add(warBand);

  // Head + Deer or Wolf Skull Helm
  const headPivot = new THREE.Group();
  headPivot.position.y = 1.56;
  const innerHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.25, 0.24), skinMat);
  headPivot.add(innerHead);
  if (caveId === 'wolf') {
    attachWolfSkullHelm(headPivot);
  } else {
    attachDeerSkullHelm(headPivot, isSurface);
  }
  g.add(headPivot);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 1.36, 0);
  const lArmM = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.14), skinMat);
  lArmM.position.y = -0.24;
  leftArm.add(lArmM);
  g.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 1.36, 0);
  const rArmM = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.14), skinMat);
  rArmM.position.y = -0.24;
  const club = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.6, 6), new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.85 }));
  club.rotation.x = Math.PI / 2;
  club.position.set(0, -0.48, 0.28);
  const clubTip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), boneMat);
  clubTip.position.set(0, -0.48, 0.56);
  rightArm.add(rArmM, club, clubTip);
  g.add(rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.72, 0);
  const lLegM = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.68, 0.17), clothMat);
  lLegM.position.y = -0.34;
  leftLeg.add(lLegM);
  g.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.72, 0);
  const rLegM = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.68, 0.17), clothMat);
  rLegM.position.y = -0.34;
  rightLeg.add(rLegM);
  g.add(rightLeg);

  g.scale.setScalar(1.04);
  return { group: g, leftArm, rightArm, leftLeg, rightLeg };
}

/** Builds Wendigo, Deer God Boss (antlered gaunt famine horror silhouette wielding Storm Lightning Staff). */
function createWendigoBossMesh(): {
  group: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  staffOrb: THREE.Mesh;
} {
  const g = new THREE.Group();
  const gauntMat = new THREE.MeshStandardMaterial({ color: 0x5c5b5e, roughness: 0.82, metalness: 0.06 });
  const charcoalMat = new THREE.MeshStandardMaterial({ color: 0x1e1d22, roughness: 0.9, metalness: 0.08 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xebe4d1, roughness: 0.55 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: 0x6b5642, roughness: 0.72 });
  const stormMat = new THREE.MeshStandardMaterial({
    color: 0x68f0ff,
    emissive: 0x26d0ff,
    emissiveIntensity: 2.5,
    roughness: 0.12,
  });

  // Gaunt arched torso with protruding bone ribcage
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.21, 1.02, 8), gauntMat);
  torso.position.y = 1.62;
  torso.castShadow = true;
  g.add(torso);

  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.92, 0.22), boneMat);
  spine.position.set(0, 1.64, -0.14);
  g.add(spine);

  for (let i = 0; i < 4; i++) {
    const ribY = 1.38 + i * 0.15;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 5, 10, Math.PI * 1.45), boneMat);
    rib.rotation.x = Math.PI / 2;
    rib.rotation.z = -Math.PI * 0.22;
    rib.position.set(0, ribY, 0.05);
    g.add(rib);
  }

  // Ragged hide waistwrap
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.34, 0.42, 8), charcoalMat);
  wrap.position.y = 1.02;
  g.add(wrap);

  // Towering bleached stag skull with massive branching antlers & icy blue hollow eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.34, 0.08);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), boneMat);
  skull.scale.set(0.85, 0.95, 1.35);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.13, 0.46, 7), boneMat);
  snout.rotation.x = Math.PI / 2 + 0.18;
  snout.position.set(0, -0.06, 0.28);
  headGroup.add(skull, snout);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 7, 6), stormMat);
    eye.position.set(side * 0.105, 0.03, 0.24);
    headGroup.add(eye);

    const mainBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.038, 0.95, 7), antlerMat);
    mainBeam.position.set(side * 0.26, 0.48, -0.04);
    mainBeam.rotation.z = -side * 0.45;
    mainBeam.rotation.x = -0.18;
    const upperBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.65, 6), antlerMat);
    upperBeam.position.set(side * 0.56, 0.95, -0.12);
    upperBeam.rotation.z = -side * 0.18;
    const browTine = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.34, 5), antlerMat);
    browTine.position.set(side * 0.22, 0.42, 0.18);
    browTine.rotation.x = 0.72;
    const crownTine = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.32, 5), antlerMat);
    crownTine.position.set(side * 0.52, 1.05, 0.08);
    crownTine.rotation.x = 0.42;
    crownTine.rotation.z = -side * 0.35;
    headGroup.add(mainBeam, upperBeam, browTine, crownTine);
  }
  g.add(headGroup);

  // Long clawed Wendigo arms + Lightning Staff in right claw
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.44, 2.02, 0);
  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.95, 6), gauntMat);
  lUpper.position.y = -0.45;
  leftArm.add(lUpper);
  for (let f = -1; f <= 1; f++) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.22, 5), charcoalMat);
    claw.rotation.x = Math.PI * 0.88;
    claw.position.set(f * 0.032, -0.98, 0.04);
    leftArm.add(claw);
  }
  g.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.44, 2.02, 0);
  const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.95, 6), gauntMat);
  rUpper.position.y = -0.45;
  rightArm.add(rUpper);

  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.9, 8), charcoalMat);
  staff.rotation.x = Math.PI * 0.42;
  staff.position.set(0, -0.82, 0.48);
  const staffOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), stormMat);
  staffOrb.position.set(0, -0.58, 1.38);
  rightArm.add(staff, staffOrb);
  g.add(rightArm);

  // Elongated dark-hooved digitigrade legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.95, 0);
  const lLegM = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.055, 0.95, 7), charcoalMat);
  lLegM.position.y = -0.47;
  leftLeg.add(lLegM);
  g.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.95, 0);
  const rLegM = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.055, 0.95, 7), charcoalMat);
  rLegM.position.y = -0.47;
  rightLeg.add(rLegM);
  g.add(rightLeg);

  g.scale.setScalar(1.38);
  return { group: g, leftArm, rightArm, leftLeg, rightLeg, staffOrb };
}

/** Builds Amarok, Inuit Wolf God Boss (colossal muscular wolf-spirit silhouette wielding Staff of Fire). */
function createAmarokBossMesh(): {
  group: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  staffOrb: THREE.Mesh;
} {
  const g = new THREE.Group();
  const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x1b1d24, roughness: 0.72, metalness: 0.14 });
  const furMantleMat = new THREE.MeshStandardMaterial({ color: 0x3b2c26, roughness: 0.92 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xe8dfd0, roughness: 0.56 });
  const magmaMat = new THREE.MeshStandardMaterial({
    color: 0xff6e18,
    emissive: 0xff4206,
    emissiveIntensity: 2.5,
    roughness: 0.15,
  });

  // Broad muscular Inuit spirit torso + pelted shoulder mantle + glowing magma rune core
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.02, 0.52), obsidianMat);
  torso.position.y = 1.65;
  torso.castShadow = true;
  g.add(torso);

  const chestRune = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), magmaMat);
  chestRune.scale.set(0.9, 1.2, 0.4);
  chestRune.position.set(0, 1.72, 0.25);
  g.add(chestRune);

  const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), furMantleMat);
  mantle.scale.set(1.18, 0.45, 0.76);
  mantle.position.set(0, 2.08, -0.04);
  g.add(mantle);

  for (const side of [-1, 1]) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 6), boneMat);
    spike.position.set(side * 0.52, 2.26, 0);
    spike.rotation.z = -side * 0.55;
    g.add(spike);
  }

  // Towering snarling wolf-skull head + long jagged fangs + ember-gold eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.42, 0.14);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), obsidianMat);
  skull.scale.set(1.02, 0.9, 1.26);
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.44), obsidianMat);
  muzzle.position.set(0, -0.04, 0.3);
  const crestMask = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.42), boneMat);
  crestMask.position.set(0, 0.08, 0.24);
  headGroup.add(skull, muzzle, crestMask);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 7, 6), magmaMat);
    eye.position.set(side * 0.12, 0.08, 0.34);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 6), obsidianMat);
    ear.position.set(side * 0.2, 0.38, -0.04);
    ear.rotation.z = -side * 0.2;
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.12, 5), boneMat);
    fang.rotation.x = Math.PI;
    fang.position.set(side * 0.085, -0.14, 0.45);
    headGroup.add(eye, ear, fang);
  }
  g.add(headGroup);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.56, 2.02, 0);
  const lArmM = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.88, 0.22), obsidianMat);
  lArmM.position.y = -0.4;
  leftArm.add(lArmM);
  for (let c = -1; c <= 1; c++) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.22, 5), boneMat);
    claw.rotation.x = Math.PI * 0.85;
    claw.position.set(c * 0.055, -0.88, 0.06);
    leftArm.add(claw);
  }
  g.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.56, 2.02, 0);
  const rArmM = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.88, 0.22), obsidianMat);
  rArmM.position.y = -0.4;
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 1.95, 8), furMantleMat);
  staff.rotation.x = Math.PI * 0.42;
  staff.position.set(0, -0.78, 0.5);
  const staffOrb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), magmaMat);
  staffOrb.position.set(0, -0.54, 1.42);
  rightArm.add(rArmM, staff, staffOrb);
  g.add(rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.24, 1.12, 0);
  const lLegM = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.12, 0.26), obsidianMat);
  lLegM.position.y = -0.56;
  leftLeg.add(lLegM);
  g.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.24, 1.12, 0);
  const rLegM = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.12, 0.26), obsidianMat);
  rLegM.position.y = -0.56;
  rightLeg.add(rLegM);
  g.add(rightLeg);

  g.scale.setScalar(1.36);
  return { group: g, leftArm, rightArm, leftLeg, rightLeg, staffOrb };
}

/** Creates a god-worshiping shrine pedestal crowned with either a Deer Skull or Wolf Skull + braziers. */
function createShrineMesh(
  caveId: CaveId,
  rockMat: THREE.MeshStandardMaterial,
): { group: THREE.Group; light: THREE.PointLight } {
  const g = new THREE.Group();
  const altarBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 1.15, 7), rockMat);
  altarBase.position.y = 0.58;
  g.add(altarBase);

  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 1.45), rockMat);
  slab.position.y = 1.2;
  g.add(slab);

  const deityHead = new THREE.Group();
  deityHead.position.set(0, 1.62, 0);
  deityHead.scale.setScalar(1.75);
  if (caveId === 'wolf') {
    attachWolfSkullHelm(deityHead);
  } else {
    attachDeerSkullHelm(deityHead, false);
  }
  g.add(deityHead);

  // Flanking Cave Bear skulls resting beside the altar
  for (const side of [-1, 1]) {
    const bearSkull = createCaveBearSkullMesh(0.92);
    bearSkull.position.set(side * 0.92, 0.08, 0.85);
    bearSkull.rotation.y = side * -0.45;
    g.add(bearSkull);
  }

  const flameColor = caveId === 'wolf' ? 0xff7022 : 0x5be4ff;
  const emberMat = new THREE.MeshBasicMaterial({ color: flameColor });
  for (const side of [-1, 1]) {
    const bStand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.65, 6), rockMat);
    bStand.position.set(side * 1.1, 0.32, -0.3);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), emberMat);
    orb.position.set(side * 1.1, 0.72, -0.3);
    g.add(bStand, orb);
  }

  const light = new THREE.PointLight(flameColor, 2.2, 18, 1.7);
  light.position.set(0, 2.2, 0.2);
  g.add(light);

  return { group: g, light };
}

export class CaveSystem {
  public readonly surfaceGroup = new THREE.Group();
  public readonly interiorGroup = new THREE.Group();
  private readonly rockMat: THREE.MeshStandardMaterial;
  private readonly darkRockMat: THREE.MeshStandardMaterial;
  private readonly wetRockMat: THREE.MeshStandardMaterial;
  private readonly tunnelFloorMat: THREE.MeshStandardMaterial;
  private readonly ironMat: THREE.MeshStandardMaterial;
  private readonly goldMat: THREE.MeshStandardMaterial;
  private readonly caves: Record<CaveId, THREE.Group>;
  private readonly oreVeins: CaveOreVein[] = [];
  private readonly enemies: CaveEnemy[] = [];
  private readonly surfaceCannibals: CaveEnemy[] = [];
  private readonly bolts: CaveLightningBolt[] = [];
  private readonly bossFireballs: CaveFireball[] = [];
  private readonly fireBursts: CaveFireBurst[] = [];
  private readonly bossLights: THREE.PointLight[] = [];
  private readonly caveObstacles: Record<CaveId, Array<{ x: number; z: number; radius: number }>> = {
    deer: [],
    wolf: [],
  };
  private readonly defeatedCaves = new Set<CaveId>();
  private bossDefeated = false;
  private nightSpawnTimer = 0;

  constructor(scene: THREE.Scene, textures?: ProceduralTextureSet) {
    this.rockMat = makeRockMaterial(textures, 0x625e57, 2.6, 2.6, 0.92);
    this.darkRockMat = makeRockMaterial(textures, 0x2d2b28, 3.2, 3.2, 0.95);
    this.wetRockMat = makeRockMaterial(textures, 0x3b3d3a, 2.2, 2.2, 0.72);
    this.tunnelFloorMat = makeRockMaterial(textures, 0x33302b, 2.0, 2.0, 0.94);

    this.ironMat = new THREE.MeshStandardMaterial({
      color: 0xb8c6d4,
      roughness: 0.34,
      metalness: 0.84,
      emissive: 0x162230,
      emissiveIntensity: 0.32,
    });
    this.goldMat = new THREE.MeshStandardMaterial({
      color: 0xf4c438,
      roughness: 0.24,
      metalness: 0.92,
      emissive: 0x5c3e08,
      emissiveIntensity: 0.45,
    });

    this.caves = {
      deer: new THREE.Group(),
      wolf: new THREE.Group(),
    };
    this.interiorGroup.add(this.caves.deer, this.caves.wolf);

    this.buildSurfaceEntrances();
    this.buildCaveInterior('deer');
    this.buildCaveInterior('wolf');

    this.interiorGroup.visible = false;
    scene.add(this.surfaceGroup);
    scene.add(this.interiorGroup);
  }

  /** Builds deep rock-textured walk-in tunnel arches embedded into hills — zero flat portals! */
  private buildSurfaceEntrances(): void {
    const caveDarkMat = makeRockMaterial(undefined, 0x0b0a09, 1, 1, 0.98);
    const skullBoneMat = new THREE.MeshStandardMaterial({ color: 0xe2dac6, roughness: 0.65 });

    for (const ent of CAVE_ENTRANCES) {
      const g = new THREE.Group();
      const baseY = getTerrainHeight(ent.x, ent.z);
      g.position.set(ent.x, baseY, ent.z);
      g.rotation.y = ent.yaw;

      // Sloped jagged rock hill dome burying the rear 9.5m tunnel into earth
      const mound = new THREE.Mesh(createJaggedRockGeometry(4.8, ent.caveId === 'wolf' ? 3.1 : 1.4), this.rockMat);
      mound.scale.set(1.25, 0.92, 1.35);
      mound.position.set(0, 2.35, -5.2);
      mound.castShadow = true;
      mound.receiveShadow = true;
      g.add(mound);

      // Sloping stone floor plates walking smoothly down inside the mouth (zero wall gaps)
      for (let i = 0; i < 6; i++) {
        const zOff = 0.6 - i * 1.45;
        const t = Math.max(0, Math.min(1, (-zOff + 0.5) / 8.5));
        const plate = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.55, 1.65), this.tunnelFloorMat);
        plate.position.set(0, -0.25 - t * 1.45, zOff);
        plate.rotation.x = 0.16;
        plate.receiveShadow = true;
        g.add(plate);
      }

      // Craggy left/right rock tunnel walls + arched rocky ribs extending 8.8m deep (NO portal rectangle!)
      for (let s = 0; s <= 5; s++) {
        const rz = -s * 1.55;
        const dropY = (s / 5) * 0.95;
        for (const side of [-1, 1]) {
          const rock = new THREE.Mesh(createJaggedRockGeometry(1.55, s * 2.1 + side * 4), s >= 2 ? this.darkRockMat : this.rockMat);
          rock.scale.set(1.15, 1.75, 1.3);
          rock.position.set(side * 2.35, 1.45 - dropY, rz);
          rock.castShadow = true;
          rock.receiveShadow = true;
          g.add(rock);
        }
        const arch = new THREE.Mesh(createJaggedRockGeometry(1.65, s * 3.4 + 1.2), s >= 2 ? this.darkRockMat : this.rockMat);
        arch.scale.set(2.15, 0.95, 1.18);
        arch.position.set(0, 3.65 - dropY, rz - 0.3);
        arch.castShadow = true;
        g.add(arch);
      }

      // Deep dark stone back-seal at z = -8.4 (unreachable since player transitions seamlessly at z = -6.2!)
      const backRock = new THREE.Mesh(createJaggedRockGeometry(2.8, 9.7), caveDarkMat);
      backRock.scale.set(1.65, 1.45, 0.9);
      backRock.position.set(0, 1.1, -8.8);
      g.add(backRock);

      // Cult Totem Pole + Cave Bear Skulls + Wolf/Deer God Skull warning outside mouth
      const totem = new THREE.Group();
      totem.position.set(2.8, 0, 1.35);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.3, 6), new THREE.MeshStandardMaterial({ color: 0x3b2718, roughness: 0.9 }));
      pole.position.y = 1.15;
      totem.add(pole);
      const totemHead = new THREE.Group();
      totemHead.position.y = 2.25;
      if (ent.caveId === 'wolf') {
        attachWolfSkullHelm(totemHead);
      } else {
        attachDeerSkullHelm(totemHead, true);
      }
      totem.add(totemHead);
      g.add(totem);

      const bearSkull = createCaveBearSkullMesh(1.1);
      bearSkull.position.set(-2.55, 0.05, 1.55);
      bearSkull.rotation.y = 0.55;
      g.add(bearSkull);

      // Subtle glowing cult brazier so players spot entrances at dusk & night
      const orbColor = ent.caveId === 'wolf' ? 0xff7022 : 0x5ce1ff;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), skullBoneMat);
      orb.position.set(2.8, 1.45, 1.42);
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: orbColor }));
      lantern.position.set(-2.55, 0.72, 1.2);
      const pLight = new THREE.PointLight(orbColor, 1.4, 10, 1.8);
      pLight.position.set(-2.55, 0.9, 1.2);
      g.add(orb, lantern, pLight);

      this.surfaceGroup.add(g);
    }
  }

  /** Constructs either the Deer God Cavern (originX=0) or Wolf God Cavern (originX=240) with full rock geometry & hitboxes. */
  private buildCaveInterior(caveId: CaveId): void {
    const caveGroup = this.caves[caveId];
    const originX = getCaveOriginX(caveId);
    const tintAccent = caveId === 'wolf' ? 0xff6e24 : 0x56d8ff;

    // Dark subterranean ambient + cool bounce fill (still dark enough outside boss/shrine rooms to require a Torch!)
    const amb = new THREE.AmbientLight(caveId === 'wolf' ? 0x160f0d : 0x0d1419, 0.22);
    const hemi = new THREE.HemisphereLight(caveId === 'wolf' ? 0x2c1b15 : 0x1a2632, 0x070606, 0.26);
    caveGroup.add(amb, hemi);

    // Sunlit / twilight rock upward ramp toward surface exit (z = +8..+18)
    for (let i = 0; i < 6; i++) {
      const rz = 9.0 + i * 1.8;
      const ry = CAVE_FLOOR_Y + (rz - 8.5) * 0.16;
      const rampFloor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.4, 2.2), this.wetRockMat);
      rampFloor.position.set(originX, ry - 0.18, rz);
      rampFloor.rotation.x = -0.158;
      rampFloor.receiveShadow = true;
      caveGroup.add(rampFloor);

      for (const side of [-1, 1]) {
        const wallRock = new THREE.Mesh(createJaggedRockGeometry(1.6, i * 1.7 + side), this.rockMat);
        wallRock.scale.set(1.0, 2.1, 1.3);
        wallRock.position.set(originX + side * 3.1, ry + 2.0, rz);
        caveGroup.add(wallRock);
      }
      const ceilRock = new THREE.Mesh(createJaggedRockGeometry(1.9, i * 2.5 + 3), this.darkRockMat);
      ceilRock.scale.set(1.85, 0.85, 1.25);
      ceilRock.position.set(originX, ry + 4.4, rz);
      caveGroup.add(ceilRock);
    }
    const dayBounce = new THREE.PointLight(0xaad2ff, 1.9, 19, 1.6);
    dayBounce.position.set(originX, CAVE_FLOOR_Y + 3.4, 16.5);
    caveGroup.add(dayBounce);

    // Cavern rooms: textured circular rock floors & domed jagged ceilings
    for (const room of LOCAL_CAVE_ROOMS) {
      const floor = new THREE.Mesh(new THREE.CircleGeometry(room.radius + 1.2, 24), this.tunnelFloorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(originX + room.x, CAVE_FLOOR_Y, room.z);
      floor.receiveShadow = true;
      caveGroup.add(floor);

      const ceiling = new THREE.Mesh(
        new THREE.SphereGeometry(room.radius + 2.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
        this.darkRockMat,
      );
      ceiling.scale.set(1, 0.48, 1);
      ceiling.position.set(originX + room.x, CAVE_FLOOR_Y + 2.6, room.z);
      ceiling.material = this.darkRockMat.clone();
      ceiling.material.side = THREE.BackSide;
      caveGroup.add(ceiling);

      // Ring of jagged cave wall boulders around perimeter (leaving gaps where corridors connect)
      const count = Math.round(room.radius * 2.2);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const wx = room.x + Math.cos(a) * (room.radius + 0.55);
        const wz = room.z + Math.sin(a) * (room.radius + 0.55);
        let inCorridor = false;
        for (const c of LOCAL_CAVE_CORRIDORS) {
          if (pointToSegmentDistSq(wx, wz, c.x1, c.z1, c.x2, c.z2).distSq < (c.halfWidth + 0.4) ** 2) {
            inCorridor = true;
            break;
          }
        }
        if (inCorridor) continue;
        const b = new THREE.Mesh(createJaggedRockGeometry(1.75 + (i % 3) * 0.4, i * 1.9), this.rockMat);
        b.scale.set(1.1, 2.5, 1.1);
        b.position.set(originX + wx, CAVE_FLOOR_Y + 2.2, wz);
        caveGroup.add(b);
      }
    }

    // Corridors: continuous rock floor + ribbed canyon walls + overhead stalactite ceiling arches
    for (const c of LOCAL_CAVE_CORRIDORS) {
      if (c.z2 > 10) continue; // already built exit ramp
      const dx = c.x2 - c.x1;
      const dz = c.z2 - c.z1;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const midX = (c.x1 + c.x2) * 0.5;
      const midZ = (c.z1 + c.z2) * 0.5;

      const cFloor = new THREE.Mesh(new THREE.PlaneGeometry(c.halfWidth * 2.2, len + 2), this.tunnelFloorMat);
      cFloor.rotation.x = -Math.PI / 2;
      cFloor.rotation.z = -yaw;
      cFloor.position.set(originX + midX, CAVE_FLOOR_Y + 0.01, midZ);
      cFloor.receiveShadow = true;
      caveGroup.add(cFloor);

      const archSteps = Math.max(3, Math.floor(len / 4.2));
      for (let s = 1; s < archSteps; s++) {
        const t = s / archSteps;
        const px = c.x1 + dx * t;
        const pz = c.z1 + dz * t;
        const nx = Math.cos(yaw);
        const nz = -Math.sin(yaw);
        for (const side of [-1, 1]) {
          const wallRock = new THREE.Mesh(createJaggedRockGeometry(1.85, s * 2.7 + side), this.rockMat);
          wallRock.scale.set(1.1, 2.4, 1.35);
          wallRock.position.set(originX + px + side * nx * (c.halfWidth + 1.05), CAVE_FLOOR_Y + 2.1, pz + side * nz * (c.halfWidth + 1.05));
          caveGroup.add(wallRock);
        }
        const ceilRock = new THREE.Mesh(createJaggedRockGeometry(2.3, s * 3.1), this.darkRockMat);
        ceilRock.scale.set(2.3, 0.9, 1.5);
        ceilRock.position.set(originX + px, CAVE_FLOOR_Y + 5.8, pz);
        caveGroup.add(ceilRock);
      }
    }

    // Solid cave rock pillars & stalactite columns matching LOCAL_CAVE_PILLARS hitboxes
    for (let i = 0; i < LOCAL_CAVE_PILLARS.length; i++) {
      const p = LOCAL_CAVE_PILLARS[i];
      if (p.z === -57.5 || p.z === -103.5) continue; // shrines built separately below
      const col = new THREE.Mesh(new THREE.CylinderGeometry(p.radius * 0.85, p.radius * 1.08, 8.2, 8), this.wetRockMat);
      col.position.set(originX + p.x, CAVE_FLOOR_Y + 4.1, p.z);
      const baseRock = new THREE.Mesh(createJaggedRockGeometry(p.radius * 0.95, i * 2.2), this.rockMat);
      baseRock.position.set(originX + p.x, CAVE_FLOOR_Y + 0.65, p.z);
      caveGroup.add(col, baseRock);
    }

    // Scattered Cave Bear Skulls across bone heaps & ritual chambers
    const bearSkullSpots: Array<[number, number, number]> = [
      [-5.2, -3.5, 0.9],
      [6.4, -7.2, -1.1],
      [-12.5, -27.5, 0.4],
      [12.8, -35.2, -0.8],
      [-4.8, -62.5, 0.6],
      [5.4, -63.0, -0.7],
      [-8.2, -91.5, 1.2],
      [8.5, -92.0, -1.2],
    ];
    for (const [bx, bz, rot] of bearSkullSpots) {
      const skull = createCaveBearSkullMesh(1.12);
      skull.position.set(originX + bx, CAVE_FLOOR_Y + 0.04, bz);
      skull.rotation.y = rot;
      caveGroup.add(skull);
    }

    // Worship shrines in the central shrine chamber (z = -57.5) and behind the God Boss altar (z = -103.5)
    for (const sz of [-57.5, -103.5]) {
      const shrine = createShrineMesh(caveId, this.rockMat);
      shrine.group.position.set(originX, CAVE_FLOOR_Y, sz);
      caveGroup.add(shrine.group);
    }

    // Permanently lit ancient wall torches ONLY in the final Boss Arena so combat stays dramatic and readable
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.35;
      const tx = originX + Math.cos(a) * (CAVE_BOSS_ROOM_RADIUS - 2.6);
      const tz = CAVE_BOSS_CENTER.z + Math.sin(a) * (CAVE_BOSS_ROOM_RADIUS - 2.6);
      const sconce = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.05, 1.45, 6),
        new THREE.MeshStandardMaterial({ color: 0x3b2a1d, roughness: 0.9 }),
      );
      sconce.position.set(tx, CAVE_FLOOR_Y + 2.2, tz);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.38, 6),
        new THREE.MeshBasicMaterial({ color: tintAccent }),
      );
      flame.position.set(tx, CAVE_FLOOR_Y + 3.05, tz);
      caveGroup.add(sconce, flame);

      if (i % 2 === 0) {
        const bLight = new THREE.PointLight(tintAccent, 2.8, 28, 1.45);
        bLight.position.set(tx, CAVE_FLOOR_Y + 3.3, tz);
        caveGroup.add(bLight);
        this.bossLights.push(bLight);
      }
    }

    // Mineable Iron & Gold Ore Veins (with solid rock hitboxes!)
    const oreSpecs: Array<{ suffix: string; type: 'iron_ore' | 'gold_ore'; x: number; z: number }> = [
      { suffix: 'iron_1', type: 'iron_ore', x: -19.5, z: -20.5 },
      { suffix: 'iron_2', type: 'iron_ore', x: -20.2, z: -27.2 },
      { suffix: 'iron_3', type: 'iron_ore', x: -12.4, z: -28.0 },
      { suffix: 'iron_4', type: 'iron_ore', x: 18.8, z: -28.2 },
      { suffix: 'iron_5', type: 'iron_ore', x: 19.6, z: -35.8 },
      { suffix: 'gold_1', type: 'gold_ore', x: 12.2, z: -34.2 },
      { suffix: 'gold_2', type: 'gold_ore', x: -6.8, z: -55.2 },
      { suffix: 'gold_3', type: 'gold_ore', x: 6.8, z: -56.2 },
      { suffix: 'gold_4', type: 'gold_ore', x: -4.8, z: -64.0 },
      { suffix: 'gold_5', type: 'gold_ore', x: 5.2, z: -64.5 },
    ];
    for (const sp of oreSpecs) {
      const oreGroup = new THREE.Group();
      const baseRock = new THREE.Mesh(createJaggedRockGeometry(0.95, sp.x + sp.z), this.rockMat);
      baseRock.scale.set(1.15, 0.9, 1.15);
      baseRock.position.y = 0.52;
      oreGroup.add(baseRock);

      const seamMat = sp.type === 'gold_ore' ? this.goldMat : this.ironMat;
      for (let k = 0; k < 5; k++) {
        const chunk = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), seamMat);
        chunk.position.set(Math.sin(k * 1.9) * 0.55, 0.42 + (k % 3) * 0.28, Math.cos(k * 2.1) * 0.55);
        chunk.rotation.set(k, k * 0.7, 0);
        oreGroup.add(chunk);
      }

      const wx = originX + sp.x;
      oreGroup.position.set(wx, CAVE_FLOOR_Y, sp.z);
      caveGroup.add(oreGroup);
      this.caveObstacles[caveId].push({ x: wx, z: sp.z, radius: 0.92 });
      this.oreVeins.push({
        id: `${caveId}_${sp.suffix}`,
        caveId,
        type: sp.type,
        x: wx,
        y: CAVE_FLOOR_Y,
        z: sp.z,
        hp: sp.type === 'gold_ore' ? 4 : 3,
        maxHp: sp.type === 'gold_ore' ? 4 : 3,
        mined: false,
        mesh: oreGroup,
      });
    }

    // 5 Underground Cult Cannibals (wearing Deer Skulls in Deer Cave / Wolf Skulls in Wolf Cave)
    const cultSpots: Array<{ suffix: string; label: string; x: number; z: number }> = [
      { suffix: 'c1', label: caveId === 'wolf' ? 'Wolf Cultist' : 'Deer Cultist', x: -13.5, z: -22.0 },
      { suffix: 'c2', label: caveId === 'wolf' ? 'Wolf Stalker' : 'Stag Stalker', x: 14.0, z: -29.5 },
      { suffix: 'c3', label: caveId === 'wolf' ? 'Fang Shaman' : 'Antler Shaman', x: -3.8, z: -55.5 },
      { suffix: 'c4', label: caveId === 'wolf' ? 'Blood Howler' : 'Bone Whisperer', x: 4.2, z: -61.5 },
      { suffix: 'c5', label: caveId === 'wolf' ? 'Altar Pack-Guard' : 'Altar Sentinel', x: 0.0, z: -76.0 },
    ];
    for (const cs of cultSpots) {
      const m = createCultCannibalMesh(caveId, false);
      const wx = originX + cs.x;
      m.group.position.set(wx, CAVE_FLOOR_Y, cs.z);
      caveGroup.add(m.group);
      this.enemies.push({
        id: `${caveId}_${cs.suffix}`,
        caveId,
        isBoss: false,
        name: cs.label,
        x: wx,
        y: CAVE_FLOOR_Y,
        z: cs.z,
        yaw: 0,
        hp: 85,
        maxHp: 85,
        dead: false,
        homeX: wx,
        homeZ: cs.z,
        attackCooldown: 0,
        boltCooldown: 99,
        hitFlash: 0,
        walkPhase: Math.random() * Math.PI * 2,
        ...m,
      });
    }

    // Cavern God Boss
    const bossBuilt = caveId === 'wolf' ? createAmarokBossMesh() : createWendigoBossMesh();
    const bossX = originX;
    const bossZ = CAVE_BOSS_CENTER.z;
    bossBuilt.group.position.set(bossX, CAVE_FLOOR_Y, bossZ);
    caveGroup.add(bossBuilt.group);
    this.enemies.push({
      id: `${caveId}_boss`,
      caveId,
      isBoss: true,
      bossKind: caveId === 'wolf' ? 'amarok' : 'wendigo',
      name: caveId === 'wolf' ? 'Amarok, Inuit Wolf God' : 'Wendigo, Deer God',
      x: bossX,
      y: CAVE_FLOOR_Y,
      z: bossZ,
      yaw: 0,
      hp: caveId === 'wolf' ? 460 : 420,
      maxHp: caveId === 'wolf' ? 460 : 420,
      dead: false,
      homeX: bossX,
      homeZ: bossZ,
      attackCooldown: 0.5,
      boltCooldown: 2.0,
      hitFlash: 0,
      walkPhase: 0,
      ...bossBuilt,
    });
  }

  public getObstacleCollidersForCave(caveId: CaveId): Array<{ x: number; z: number; radius: number }> {
    return this.caveObstacles[caveId] ?? [];
  }

  public setActiveCaveVisible(visible: boolean, caveId: CaveId = 'deer'): void {
    this.interiorGroup.visible = visible;
    this.caves.deer.visible = visible && caveId === 'deer';
    this.caves.wolf.visible = visible && caveId === 'wolf';
    if (visible) {
      // Prevent boss immediate cheapshot on teleport
      for (const e of this.enemies) {
        if (e.caveId === caveId && e.isBoss && !e.dead) {
          e.boltCooldown = 2.4;
        }
      }
    }
  }

  public clearSurfaceCannibals(): void {
    for (const sc of this.surfaceCannibals) {
      sc.group.parent?.remove(sc.group);
    }
    this.surfaceCannibals.length = 0;
  }

  public setBossDefeated(defeated: boolean): void {
    if (defeated) {
      this.defeatedCaves.add('deer');
    } else {
      this.defeatedCaves.clear();
    }
    this.bossDefeated = this.defeatedCaves.size > 0;
    for (const e of this.enemies) {
      if (e.isBoss) {
        const isDead = this.defeatedCaves.has(e.caveId);
        e.dead = isDead;
        e.hp = isDead ? 0 : e.maxHp;
        e.group.visible = !isDead;
      }
    }
  }

  public applyDefeatedCaveIds(ids?: CaveId[], legacyBossDefeated?: boolean): void {
    this.defeatedCaves.clear();
    if (ids && ids.length > 0) {
      for (const cid of ids) this.defeatedCaves.add(cid);
    } else if (legacyBossDefeated) {
      this.defeatedCaves.add('deer');
    }
    this.bossDefeated = this.defeatedCaves.size > 0;
    for (const e of this.enemies) {
      if (e.isBoss) {
        const dead = this.defeatedCaves.has(e.caveId);
        e.dead = dead;
        e.hp = dead ? 0 : e.maxHp;
        e.group.visible = !dead;
      }
    }
  }

  public getDefeatedCaveIds(): CaveId[] {
    return Array.from(this.defeatedCaves);
  }

  public isBossDefeated(): boolean {
    return this.bossDefeated || this.defeatedCaves.size > 0;
  }

  public applyHarvestedOreIds(ids?: string[]): void {
    const harvested = new Set(ids ?? []);
    for (const v of this.oreVeins) {
      v.mined = harvested.has(v.id);
      v.hp = v.mined ? 0 : v.maxHp;
      v.mesh.visible = !v.mined;
    }
  }

  public getHarvestedOreIds(): string[] {
    return this.oreVeins.filter((v) => v.mined).map((v) => v.id);
  }

  /** Detects walking straight inside either surface cave rock tunnel mouth (lz <= -6.2). */
  public findWalkInEntrance(x: number, z: number): CaveEntrance | null {
    for (const ent of CAVE_ENTRANCES) {
      const c = Math.cos(ent.yaw);
      const s = Math.sin(ent.yaw);
      const dx = x - ent.x;
      const dz = z - ent.z;
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      if (Math.abs(lx) < 1.95 && lz <= -6.2 && lz >= -8.8) {
        return ent;
      }
    }
    return null;
  }

  public isNearExit(x: number, z: number, caveId?: CaveId): boolean {
    const cid = caveId ?? getCaveIdFromX(x);
    const originX = getCaveOriginX(cid);
    return Math.abs(x - originX) < 2.25 && z > 15.6;
  }

  public getBossCenterForCave(caveId: CaveId): THREE.Vector3 {
    return new THREE.Vector3(getCaveOriginX(caveId), CAVE_FLOOR_Y, CAVE_BOSS_CENTER.z);
  }

  public getActiveBossHud(
    px: number,
    pz: number,
    caveId: CaveId = 'deer',
  ): { name: string; hp: number; maxHp: number } | null {
    const boss = this.enemies.find((e) => e.isBoss && e.caveId === caveId && !e.dead);
    if (!boss) return null;
    if (Math.hypot(px - boss.x, pz - boss.z) > 36) return null;
    return { name: boss.name, hp: Math.max(0, Math.ceil(boss.hp)), maxHp: boss.maxHp };
  }

  public mineNearestOre(
    playerPos: THREE.Vector3,
    aimDir: THREE.Vector3,
    pickTier: 1 | 2 | 3,
    caveId: CaveId = 'deer',
  ): { hit: boolean; mined?: boolean; type?: 'iron_ore' | 'gold_ore'; qty?: number; x?: number; z?: number } {
    let best: CaveOreVein | null = null;
    let bestScore = Infinity;
    for (const v of this.oreVeins) {
      if (v.mined || v.caveId !== caveId) continue;
      const dx = v.x - playerPos.x;
      const dz = v.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 3.6) continue;
      const dot = (dx * aimDir.x + dz * aimDir.z) / Math.max(0.001, dist);
      if (dot < 0.35 && dist > 1.35) continue;
      if (dist < bestScore) {
        bestScore = dist;
        best = v;
      }
    }
    if (!best) return { hit: false };

    best.hp = Math.max(0, best.hp - pickTier);
    best.mesh.scale.setScalar(0.92);
    setTimeout(() => {
      if (!best!.mined) best!.mesh.scale.setScalar(1);
    }, 90);

    if (best.hp <= 0) {
      best.mined = true;
      best.mesh.visible = false;
      const qty = best.type === 'gold_ore' ? 2 + (pickTier >= 2 ? 1 : 0) : 2 + pickTier;
      return { hit: true, mined: true, type: best.type, qty, x: best.x, z: best.z };
    }
    return { hit: true, mined: false, type: best.type, qty: 1, x: best.x, z: best.z };
  }

  private rollEnemyDrops(e: CaveEnemy): Array<{ itemId: ItemId; qty: number }> {
    if (e.isBoss) {
      this.defeatedCaves.add(e.caveId);
      this.bossDefeated = true;
      const staffId: ItemId = e.caveId === 'wolf' ? 'fire_staff' : 'lightning_wand';
      return [
        { itemId: staffId, qty: 1 },
        { itemId: 'spirit_charm', qty: 1 },
        { itemId: 'cannibal_skull', qty: 1 },
      ];
    }
    const drops: Array<{ itemId: ItemId; qty: number }> = [
      { itemId: Math.random() < 0.55 ? 'cannibal_arm' : 'cannibal_leg', qty: 1 },
      { itemId: Math.random() < 0.6 ? 'cannibal_skull' : 'bone', qty: 1 },
    ];
    if (Math.random() < 0.25) {
      drops.push({ itemId: 'skull_club', qty: 1 });
    }
    return drops;
  }

  public applyDamageToEnemy(
    e: CaveEnemy,
    damage: number,
  ): { killed: boolean; drops?: Array<{ itemId: ItemId; qty: number }> } {
    if (e.dead) return { killed: false };
    e.hp = Math.max(0, e.hp - damage);
    e.hitFlash = 0.22;
    e.alerted = true;
    if (e.hp <= 0) {
      e.dead = true;
      e.group.visible = false;
      return { killed: true, drops: this.rollEnemyDrops(e) };
    }
    return { killed: false };
  }

  public damageEnemyInArc(
    playerPos: THREE.Vector3,
    aimDir: THREE.Vector3,
    damage: number,
    range: number,
    surfaceOnly = false,
  ): {
    hit: boolean;
    killed?: boolean;
    enemy?: CaveEnemy;
    drops?: Array<{ itemId: ItemId; qty: number }>;
  } {
    const pool = surfaceOnly ? this.surfaceCannibals : this.enemies;
    let best: CaveEnemy | null = null;
    let bestDist = Infinity;

    for (const e of pool) {
      if (e.dead) continue;
      if (!surfaceOnly) {
        const activeCid = getCaveIdFromX(playerPos.x);
        if (e.caveId !== activeCid) continue;
      }
      const dx = e.x - playerPos.x;
      const dz = e.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      const hitRad = e.isBoss ? 1.8 : 0.95;
      if (dist > range + hitRad) continue;
      const dot = (dx * aimDir.x + dz * aimDir.z) / Math.max(0.001, dist);
      if (dot < 0.45 && dist > 1.65) continue;
      if (dist < bestDist) {
        bestDist = dist;
        best = e;
      }
    }

    if (!best) return { hit: false };
    const res = this.applyDamageToEnemy(best, damage);
    return { hit: true, enemy: best, killed: res.killed, drops: res.drops };
  }

  public damageEnemyAtPoint(
    x: number,
    y: number,
    z: number,
    hitRadius: number,
    damage: number,
    inCave: boolean,
    caveId: CaveId = 'deer',
  ): {
    hit: boolean;
    killed?: boolean;
    enemy?: CaveEnemy;
    drops?: Array<{ itemId: ItemId; qty: number }>;
  } {
    const pool = inCave ? this.enemies : this.surfaceCannibals;
    for (const e of pool) {
      if (e.dead) continue;
      if (inCave && e.caveId !== caveId) continue;
      const rad = (e.isBoss ? 1.45 : 0.72) + hitRadius;
      const minY = e.y;
      const maxY = e.y + (e.isBoss ? 3.8 : 2.1);
      if (y < minY - 0.35 || y > maxY + 0.35) continue;
      if (Math.hypot(e.x - x, e.z - z) <= rad) {
        const res = this.applyDamageToEnemy(e, damage);
        return { hit: true, enemy: e, killed: res.killed, drops: res.drops };
      }
    }
    return { hit: false };
  }

  public spawnLightningBolt(from: THREE.Vector3, to: THREE.Vector3, color = 0x5fe8ff, parent?: THREE.Object3D): void {
    const targetParent = parent ?? this.interiorGroup;
    const pts: THREE.Vector3[] = [];
    const segs = 9;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(from, to, t);
      if (i > 0 && i < segs) {
        p.x += (Math.random() - 0.5) * 0.55;
        p.y += (Math.random() - 0.5) * 0.45;
        p.z += (Math.random() - 0.5) * 0.55;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1.0 });
    const mesh = new THREE.Line(geo, mat);
    targetParent.add(mesh);
    this.bolts.push({ mesh, mat, life: 0.24, maxLife: 0.24, color });
  }

  public spawnFireBurst(pos: THREE.Vector3, parent?: THREE.Object3D): void {
    const targetParent = parent ?? this.interiorGroup;
    const geo = new THREE.SphereGeometry(0.45, 10, 8);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff6b1a,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    targetParent.add(mesh);
    this.fireBursts.push({ mesh, mat, life: 0.34, maxLife: 0.34 });
  }

  private spawnBossFireball(from: THREE.Vector3, to: THREE.Vector3, sourceName: string): void {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.24, 9, 7), new THREE.MeshBasicMaterial({ color: 0xffe47a }));
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 8, 6),
      new THREE.MeshBasicMaterial({
        color: 0xff5a12,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    g.add(core, halo);
    g.position.copy(from);
    this.interiorGroup.add(g);

    const dir = new THREE.Vector3().subVectors(to, from).normalize();
    this.bossFireballs.push({
      mesh: g,
      vel: dir.multiplyScalar(21.0),
      life: 2.2,
      damage: 20,
      sourceName,
    });
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    inCave: boolean,
    onPlayerDamage: (damage: number, source: string) => void,
    onThunderbolt?: () => void,
    surfaceOpts?: {
      activeCaveId?: CaveId;
      isNight?: boolean;
      playerHasLight?: boolean;
      resolveSurface?: (x: number, z: number, radius: number) => { x: number; z: number };
      getSurfaceY?: (x: number, z: number) => number;
      onFireballImpact?: () => void;
    },
  ): void {
    // Fade & cleanup transient lightning bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        b.mesh.parent?.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mat.dispose();
        this.bolts.splice(i, 1);
      } else {
        b.mat.opacity = Math.max(0, b.life / b.maxLife);
      }
    }

    // Fade & expand fire bursts
    for (let i = this.fireBursts.length - 1; i >= 0; i--) {
      const fb = this.fireBursts[i];
      fb.life -= dt;
      if (fb.life <= 0) {
        fb.mesh.parent?.remove(fb.mesh);
        fb.mesh.geometry.dispose();
        fb.mat.dispose();
        this.fireBursts.splice(i, 1);
      } else {
        const p = 1 - fb.life / fb.maxLife;
        fb.mesh.scale.setScalar(1 + p * 3.1);
        fb.mat.opacity = Math.max(0, (1 - p) * 0.85);
      }
    }

    // Simulate Amarok Wolf God flying fireballs inside the Wolf Cavern
    if (inCave) {
      const activeCid = surfaceOpts?.activeCaveId ?? getCaveIdFromX(playerPos.x);
      for (let i = this.bossFireballs.length - 1; i >= 0; i--) {
        const bfb = this.bossFireballs[i];
        bfb.life -= dt;
        const px = bfb.mesh.position.x;
        const pz = bfb.mesh.position.z;
        const nx = px + bfb.vel.x * dt;
        const ny = bfb.mesh.position.y + bfb.vel.y * dt;
        const nz = pz + bfb.vel.z * dt;
        bfb.mesh.position.set(nx, ny, nz);

        let impact = bfb.life <= 0 || ny <= CAVE_FLOOR_Y + 0.15;
        if (!impact && Math.hypot(nx - playerPos.x, nz - playerPos.z) < 1.15 && Math.abs(ny - (playerPos.y + 1.0)) < 1.25) {
          impact = true;
          onPlayerDamage(bfb.damage, bfb.sourceName);
        }
        if (!impact && raycastCaveWallDist(activeCid, px, pz, bfb.vel.x, bfb.vel.z, 0.8) !== null) {
          impact = true;
        }
        if (impact) {
          this.spawnFireBurst(new THREE.Vector3(nx, Math.max(CAVE_FLOOR_Y + 0.35, ny), nz), this.interiorGroup);
          surfaceOpts?.onFireballImpact?.();
          bfb.mesh.parent?.remove(bfb.mesh);
          this.bossFireballs.splice(i, 1);
        }
      }

      // Pulse boss chamber lights subtly
      const tNow = performance.now() * 0.004;
      for (let i = 0; i < this.bossLights.length; i++) {
        this.bossLights[i].intensity = 2.6 + Math.sin(tNow + i * 1.4) * 0.45;
      }

      // Update underground cannibals & Boss inside active cave only
      for (const e of this.enemies) {
        if (e.dead || e.caveId !== activeCid) continue;
        e.attackCooldown = Math.max(0, e.attackCooldown - dt);
        e.boltCooldown = Math.max(0, e.boltCooldown - dt);
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

        const dist = Math.hypot(playerPos.x - e.x, playerPos.z - e.z);
        const aggroRange = e.isBoss ? 24 : 18;
        let moving = false;

        if (dist <= aggroRange) {
          const stopDist = e.isBoss ? 2.8 : 1.75;
          const speed = e.isBoss ? 4.35 : 4.2;
          const dx = (playerPos.x - e.x) / Math.max(0.01, dist);
          const dz = (playerPos.z - e.z) / Math.max(0.01, dist);
          e.yaw = Math.atan2(dx, dz);

          if (dist > stopDist) {
            const clamped = clampToCaveWalkable(
              e.x + dx * speed * dt,
              e.z + dz * speed * dt,
              e.isBoss ? 0.9 : 0.48,
              e.caveId,
              this.caveObstacles[e.caveId],
            );
            e.x = clamped.x;
            e.z = clamped.z;
            moving = true;
          } else if (e.attackCooldown <= 0) {
            e.attackCooldown = e.isBoss ? 1.45 : 1.15;
            onPlayerDamage(e.isBoss ? 22 : 12, e.name);
          }

          if (e.isBoss && dist > 5.0 && e.boltCooldown <= 0) {
            e.boltCooldown = e.caveId === 'wolf' ? 3.2 : 3.4;
            const origin = new THREE.Vector3(e.x, CAVE_FLOOR_Y + 2.55, e.z);
            const target = new THREE.Vector3(playerPos.x, playerPos.y + 1.1, playerPos.z);
            if (e.caveId === 'wolf') {
              this.spawnBossFireball(origin, target, `${e.name}'s Fireball`);
              surfaceOpts?.onFireballImpact?.();
            } else {
              this.spawnLightningBolt(origin, target, 0x5be4ff, this.interiorGroup);
              onThunderbolt?.();
              onPlayerDamage(18, `${e.name}'s Lightning`);
            }
          }
        } else if (Math.hypot(e.homeX - e.x, e.homeZ - e.z) > 1.2) {
          const dx = e.homeX - e.x;
          const dz = e.homeZ - e.z;
          const d = Math.hypot(dx, dz);
          e.yaw = Math.atan2(dx, dz);
          const clamped = clampToCaveWalkable(
            e.x + (dx / d) * 2.4 * dt,
            e.z + (dz / d) * 2.4 * dt,
            e.isBoss ? 0.9 : 0.48,
            e.caveId,
            this.caveObstacles[e.caveId],
          );
          e.x = clamped.x;
          e.z = clamped.z;
          moving = true;
        }

        e.group.position.set(e.x, CAVE_FLOOR_Y, e.z);
        e.group.rotation.y = e.yaw;
        if (moving) {
          e.walkPhase += dt * (e.isBoss ? 7.5 : 9.2);
          const sw = Math.sin(e.walkPhase) * 0.65;
          e.leftLeg.rotation.x = sw;
          e.rightLeg.rotation.x = -sw;
          e.leftArm.rotation.x = -sw * 0.7;
          e.rightArm.rotation.x = e.attackCooldown > 0.7 ? -1.4 : sw * 0.7;
        } else {
          e.leftLeg.rotation.x = 0;
          e.rightLeg.rotation.x = 0;
          e.leftArm.rotation.x = 0;
          e.rightArm.rotation.x = e.attackCooldown > 0.7 ? -1.4 : 0;
        }
        if (e.staffOrb) e.staffOrb.rotation.y += dt * 2.4;
      }
      return;
    }

    // Surface nighttime prowling cult cannibals (emerge at night near caves, hunt on sight/torchlight, flee at dawn)
    const isNight = Boolean(surfaceOpts?.isNight);
    if (isNight) {
      this.nightSpawnTimer -= dt;
      const aliveSurface = this.surfaceCannibals.filter((c) => !c.dead);
      if (this.nightSpawnTimer <= 0 && aliveSurface.length < 4) {
        this.nightSpawnTimer = 14;
        const ent = CAVE_ENTRANCES[aliveSurface.length % CAVE_ENTRANCES.length];
        const out = getCaveSurfaceExitPos(ent);
        const sx = out.x + (Math.random() - 0.5) * 6;
        const sz = out.z + (Math.random() - 0.5) * 6;
        if (Math.hypot(playerPos.x - sx, playerPos.z - sz) > 10) {
          const built = createCultCannibalMesh(ent.caveId, true);
          const sy = surfaceOpts?.getSurfaceY ? surfaceOpts.getSurfaceY(sx, sz) : getTerrainHeight(sx, sz);
          built.group.position.set(sx, sy, sz);
          this.surfaceGroup.add(built.group);
          this.surfaceCannibals.push({
            id: `night_${ent.caveId}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
            caveId: ent.caveId,
            isBoss: false,
            isSurfaceNight: true,
            name: ent.caveId === 'wolf' ? 'Night Wolf Stalker' : 'Night Deer Stalker',
            x: sx,
            y: sy,
            z: sz,
            yaw: out.yaw,
            hp: 75,
            maxHp: 75,
            dead: false,
            alerted: false,
            homeX: ent.x,
            homeZ: ent.z,
            attackCooldown: 0,
            boltCooldown: 99,
            hitFlash: 0,
            walkPhase: Math.random() * Math.PI * 2,
            ...built,
          });
        }
      }
    }

    const playerHasLight = Boolean(surfaceOpts?.playerHasLight);
    for (let i = this.surfaceCannibals.length - 1; i >= 0; i--) {
      const sc = this.surfaceCannibals[i];
      if (sc.dead) {
        sc.group.parent?.remove(sc.group);
        this.surfaceCannibals.splice(i, 1);
        continue;
      }
      sc.attackCooldown = Math.max(0, sc.attackCooldown - dt);
      if (sc.hitFlash > 0) sc.hitFlash = Math.max(0, sc.hitFlash - dt);

      const distToPlayer = Math.hypot(playerPos.x - sc.x, playerPos.z - sc.z);
      if (isNight) {
        if (!sc.alerted && canNightCannibalSeePlayer(sc.x, sc.z, sc.yaw, playerPos.x, playerPos.z, playerHasLight)) {
          sc.alerted = true;
        } else if (sc.alerted && distToPlayer > 44) {
          sc.alerted = false;
        }
      } else {
        sc.alerted = false;
      }

      let targetX = sc.x;
      let targetZ = sc.z;
      let speed = 0;

      if (isNight && sc.alerted) {
        if (distToPlayer > 1.7) {
          targetX = playerPos.x;
          targetZ = playerPos.z;
          speed = 4.65;
        } else if (sc.attackCooldown <= 0) {
          sc.attackCooldown = 1.2;
          onPlayerDamage(11, sc.name);
        }
      } else if (!isNight) {
        // Retreat to cave mouth at dawn and vanish inside
        const dHome = Math.hypot(sc.homeX - sc.x, sc.homeZ - sc.z);
        if (dHome < 5.5) {
          sc.group.parent?.remove(sc.group);
          this.surfaceCannibals.splice(i, 1);
          continue;
        }
        targetX = sc.homeX;
        targetZ = sc.homeZ;
        speed = 4.9;
      } else {
        // Night patrol loop leaning loosely toward player side of forest
        const angle = performance.now() * 0.00035 + i * 2.1;
        const px = sc.homeX + Math.cos(angle) * 14 + (playerPos.x - sc.homeX) * 0.28;
        const pz = sc.homeZ + Math.sin(angle) * 14 + (playerPos.z - sc.homeZ) * 0.28;
        if (Math.hypot(px - sc.x, pz - sc.z) > 1.5) {
          targetX = px;
          targetZ = pz;
          speed = 2.4;
        }
      }

      let moved = false;
      if (speed > 0.05) {
        const dx = targetX - sc.x;
        const dz = targetZ - sc.z;
        const d = Math.max(0.01, Math.hypot(dx, dz));
        sc.yaw = Math.atan2(dx, dz);
        let nx = sc.x + (dx / d) * speed * dt;
        let nz = sc.z + (dz / d) * speed * dt;
        if (surfaceOpts?.resolveSurface) {
          const res = surfaceOpts.resolveSurface(nx, nz, 0.45);
          nx = res.x;
          nz = res.z;
        }
        sc.x = nx;
        sc.z = nz;
        moved = true;
      }
      sc.y = surfaceOpts?.getSurfaceY ? surfaceOpts.getSurfaceY(sc.x, sc.z) : getTerrainHeight(sc.x, sc.z);
      sc.group.position.set(sc.x, sc.y, sc.z);
      sc.group.rotation.y = sc.yaw;

      if (moved) {
        sc.walkPhase += dt * (speed > 3 ? 9.5 : 5.5);
        const sw = Math.sin(sc.walkPhase) * 0.65;
        sc.leftLeg.rotation.x = sw;
        sc.rightLeg.rotation.x = -sw;
        sc.leftArm.rotation.x = -sw * 0.7;
        sc.rightArm.rotation.x = sc.attackCooldown > 0.7 ? -1.4 : sw * 0.7;
      } else {
        sc.leftLeg.rotation.x = 0;
        sc.rightLeg.rotation.x = 0;
        sc.leftArm.rotation.x = 0;
        sc.rightArm.rotation.x = sc.attackCooldown > 0.7 ? -1.4 : 0;
      }
    }
  }
}
