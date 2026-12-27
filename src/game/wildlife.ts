import * as THREE from 'three';
import {
  getCrashSite,
  getSeaAngle,
  getSeaSignedDistance,
  getTerrainHeight,
  getTerrainSlope,
  isInActualWater,
  isInAnyDeepWaterBody,
  mulberry32,
  SEA_SHORE_DIST,
} from './terrain';
import { CylinderCollider } from './worldBuilder';
import {
  ItemId,
  WATER_LEVEL,
} from './types';
import type { ProceduralTextureSet } from './textures';

export type AnimalSpecies = 'deer' | 'rabbit' | 'wolf' | 'bear' | 'sheep' | 'cow' | 'turtle';

export const ANIMAL_BODY_RADII: Record<AnimalSpecies, number> = {
  rabbit: 0.18,
  turtle: 0.3,
  wolf: 0.34,
  sheep: 0.36,
  deer: 0.36,
  cow: 0.44,
  bear: 0.56,
};

export function getAnimalBodyRadius(species: AnimalSpecies): number {
  return ANIMAL_BODY_RADII[species];
}
export type AnimalState = 'idle' | 'wander' | 'flee' | 'chase' | 'attack_cooldown' | 'follow';

export interface AnimalLootDrop {
  itemId: ItemId;
  qty: number;
}

export interface BoxColliderLike {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  rotation: number;
  kind?: string;
}

export function canFeedAnimal(species: AnimalSpecies, itemId: string | null | undefined): boolean {
  if (!itemId) return false;
  if (species === 'sheep' || species === 'cow') {
    return itemId === 'wheat' || itemId === 'hay_bale';
  }
  if (species === 'deer' || species === 'rabbit') {
    return itemId === 'berries' || itemId === 'blueberries' || itemId === 'blackberries' || itemId === 'apple';
  }
  if (species === 'wolf') {
    return (
      itemId === 'raw_meat' ||
      itemId === 'raw_venison' ||
      itemId === 'raw_rabbit' ||
      itemId === 'raw_beef' ||
      itemId === 'raw_mutton'
    );
  }
  return false;
}

export interface AnimalEntity {
  id: string;
  species: AnimalSpecies;
  group: THREE.Group;
  bodyMesh: THREE.Object3D;
  headPivot: THREE.Group;
  legs: THREE.Object3D[];
  tail: THREE.Object3D;
  bodyMat: THREE.MeshStandardMaterial;
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  speed: number;
  state: AnimalState;
  stateTimer: number;
  targetX: number;
  targetZ: number;
  walkPhase: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  hitRecoil: number;
  lungeTimer: number;
  soundCooldown: number;
  attackCooldown: number;
  encountered: boolean;
  fleeFromPlayerTimer: number;
  deadTimer: number;
  slotId: string | null;
  harvestCooldown?: number;
  loveTimer?: number;
  mateCooldown?: number;
  isBaby?: boolean;
  heartMesh?: THREE.Mesh;
}

export interface WildlifeSystem {
  group: THREE.Group;
  animals: AnimalEntity[];
  update: (
    dt: number,
    playerPos: THREE.Vector3,
    isPlaying: boolean,
    quality: 'low' | 'medium' | 'high',
    colliders: CylinderCollider[],
    onAttackPlayer: (damage: number, species: AnimalSpecies) => void,
    onAnimalSound: (species: AnimalSpecies) => void,
    onEncounter: (species: AnimalSpecies) => void,
    heldItem?: string | null,
    onLivestockFollow?: (species: AnimalSpecies) => void,
    boxColliders?: BoxColliderLike[],
    onAnimalBorn?: (species: AnimalSpecies) => void,
  ) => void;
  interactLivestock: (
    origin: THREE.Vector3,
    forwardDir: THREE.Vector3,
    range: number,
  ) => { ok: boolean; species?: 'sheep' | 'cow'; itemId?: ItemId; qty?: number; cooldownLeft?: number };
  feedAnimal: (
    origin: THREE.Vector3,
    forwardDir: THREE.Vector3,
    range: number,
    heldItem: string | null | undefined,
  ) => { ok: boolean; species?: AnimalSpecies; alreadyInLove?: boolean; cooldownLeft?: number };
  strikeNearPlayer: (
    origin: THREE.Vector3,
    forwardDir: THREE.Vector3,
    range: number,
    damage: number,
  ) => {
    hit: boolean;
    species?: AnimalSpecies;
    repelled?: boolean;
    killed?: boolean;
    loot?: AnimalLootDrop[];
    x?: number;
    y?: number;
    z?: number;
  };
  checkArrowHit: (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    damage: number,
  ) => {
    hit: boolean;
    species?: AnimalSpecies;
    killed?: boolean;
    loot?: AnimalLootDrop[];
    x?: number;
    y?: number;
    z?: number;
  };
  resetAll: (newSeed?: number) => void;
}

interface BuiltAnimal {
  group: THREE.Group;
  bodyMesh: THREE.Object3D;
  headPivot: THREE.Group;
  legs: THREE.Object3D[];
  tail: THREE.Object3D;
  bodyMat: THREE.MeshStandardMaterial;
}

function makeFurMat(
  color: number,
  textures?: ProceduralTextureSet,
  normalScale = 1.0,
  roughness = 0.88,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    map: textures?.furColor,
    normalMap: textures?.furNormal,
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughness,
    metalness: 0.0,
  });
}

const _sharedEyeGeo = new THREE.SphereGeometry(1, 8, 6);
const _sharedEyeMats = new Map<string, THREE.MeshStandardMaterial>();

function addGlossyEye(parent: THREE.Object3D, x: number, y: number, z: number, r: number, color = 0x16120f, emissive = 0x000000): void {
  const key = `${color}_${emissive}`;
  let mat = _sharedEyeMats.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      emissive,
      emissiveIntensity: emissive ? 0.65 : 0,
      roughness: 0.08,
      metalness: 0.15,
    });
    _sharedEyeMats.set(key, mat);
  }
  const eye = new THREE.Mesh(_sharedEyeGeo, mat);
  eye.scale.setScalar(r);
  eye.position.set(x, y, z);
  parent.add(eye);
}

/** Graceful anatomical whitetail stag with sculpted chest/haunches, curved neck, branching antlers, hooves & fur coat. */
function buildDeerMesh(textures?: ProceduralTextureSet): BuiltAnimal {
  const group = new THREE.Group();
  const bodyMat = makeFurMat(0x9a6d45, textures, 0.95, 0.86);
  const darkBackMat = makeFurMat(0x6e4b2e, textures, 0.9, 0.9);
  const bellyMat = makeFurMat(0xd9c7ad, textures, 0.7, 0.92);
  const antlerMat = new THREE.MeshStandardMaterial({ color: 0xcfc2a8, roughness: 0.68, metalness: 0.04 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1f1914, roughness: 0.42, metalness: 0.12 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.2, metalness: 0.1 });
  const earInnerMat = new THREE.MeshStandardMaterial({ color: 0xcfa58e, roughness: 0.92 });

  const bodyMesh = new THREE.Group();
  // Tapered sculpted torso: deeper chest, narrower waist, muscular rump
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), bodyMat);
  chest.scale.set(0.88, 0.98, 1.15);
  chest.position.set(0, 1.07, 0.34);
  const barrel = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.68, 7, 12), bodyMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.scale.set(0.92, 1.0, 0.96);
  barrel.position.set(0, 1.04, 0);
  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.33, 12, 10), bodyMat);
  rump.scale.set(0.9, 0.98, 1.18);
  rump.position.set(0, 1.07, -0.38);
  const spineRidge = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.74, 5, 8), darkBackMat);
  spineRidge.rotation.x = Math.PI / 2;
  spineRidge.scale.set(1.0, 1.0, 0.52);
  spineRidge.position.set(0, 1.24, -0.02);
  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.64, 5, 10), bellyMat);
  belly.rotation.x = Math.PI / 2;
  belly.position.set(0, 0.87, 0.04);
  const chestPatch = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8), bellyMat);
  chestPatch.scale.set(0.85, 1.05, 0.7);
  chestPatch.position.set(0, 1.02, 0.56);
  bodyMesh.add(chest, barrel, rump, spineRidge, belly, chestPatch);
  group.add(bodyMesh);

  // Articulated graceful curved neck + contoured head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.22, 0.54);

  const neckLower = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.22, 0.38, 10), bodyMat);
  neckLower.position.set(0, 0.16, 0.08);
  neckLower.rotation.x = 0.42;
  const neckUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.36, 10), bodyMat);
  neckUpper.position.set(0, 0.42, 0.19);
  neckUpper.rotation.x = 0.2;
  const throat = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.52, 8), bellyMat);
  throat.position.set(0, 0.28, 0.24);
  throat.rotation.x = 0.32;
  headPivot.add(neckLower, neckUpper, throat);

  // Cranium & tapered muzzle
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), bodyMat);
  cranium.scale.set(0.92, 0.9, 1.15);
  cranium.position.set(0, 0.62, 0.26);
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.1, 0.27, 9), bodyMat);
  muzzle.rotation.x = Math.PI / 2 + 0.16;
  muzzle.position.set(0, 0.56, 0.46);
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), bellyMat);
  chin.scale.set(0.95, 0.68, 1.25);
  chin.position.set(0, 0.515, 0.52);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), noseMat);
  nose.scale.set(1.08, 0.85, 0.88);
  nose.position.set(0, 0.55, 0.59);
  headPivot.add(cranium, muzzle, chin, nose);

  addGlossyEye(headPivot, -0.1, 0.64, 0.34, 0.028, 0x16100c);
  addGlossyEye(headPivot, 0.1, 0.64, 0.34, 0.028, 0x16100c);

  // Leaf-shaped ears with pale inner hollows
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * 0.12, 0.72, 0.18);
    ear.rotation.set(-0.22, side * 0.28, -side * 0.58);
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 7), bodyMat);
    outer.scale.set(0.75, 1.0, 0.48);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 6), earInnerMat);
    inner.scale.set(0.75, 1.0, 0.35);
    inner.position.set(0, -0.01, 0.018);
    ear.add(outer, inner);
    headPivot.add(ear);
  }

  // Sweeping multi-tine curved antlers (TubeGeometry for natural stag crown!)
  for (const side of [-1, 1]) {
    const mainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.06, 0.72, 0.22),
      new THREE.Vector3(side * 0.19, 0.88, 0.14),
      new THREE.Vector3(side * 0.33, 1.06, 0.2),
      new THREE.Vector3(side * 0.28, 1.24, 0.34),
    ]);
    const mainBeam = new THREE.Mesh(new THREE.TubeGeometry(mainCurve, 10, 0.018, 6, false), antlerMat);
    const browTine = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.18, 5), antlerMat);
    browTine.position.set(side * 0.16, 0.88, 0.24);
    browTine.rotation.set(0.85, 0, -side * 0.25);
    const midTine = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.24, 5), antlerMat);
    midTine.position.set(side * 0.28, 1.08, 0.26);
    midTine.rotation.set(0.45, 0, -side * 0.22);
    const topTine = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.2, 5), antlerMat);
    topTine.position.set(side * 0.32, 1.18, 0.18);
    topTine.rotation.set(-0.18, 0, -side * 0.42);
    headPivot.add(mainBeam, browTine, midTine, topTine);
  }
  group.add(headPivot);

  // Articulated muscular upper thigh/shoulder + slender cannon bone + cloven hoof
  const legCoords: Array<[number, number, number, boolean]> = [
    [-0.19, 0.94, 0.42, true],
    [0.19, 0.94, 0.42, true],
    [-0.21, 0.94, -0.44, false],
    [0.21, 0.94, -0.44, false],
  ];
  const legs = legCoords.map(([lx, ly, lz, isFront]) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, ly, lz);
    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFront ? 0.08 : 0.105, 0.28, 5, 8),
      bodyMat,
    );
    upper.position.set(0, -0.18, isFront ? 0.02 : -0.04);
    upper.rotation.x = isFront ? -0.1 : 0.18;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.56, 8), bodyMat);
    lower.position.set(0, -0.58, isFront ? 0 : -0.06);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.052, 0.09, 8), hoofMat);
    hoof.position.set(0, -0.9, isFront ? 0.01 : -0.05);
    pivot.add(upper, lower, hoof);
    group.add(pivot);
    return pivot;
  });

  // White-underside teardrop whitetail
  const tail = new THREE.Group();
  tail.position.set(0, 1.07, -0.68);
  const tTop = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.34, 7), darkBackMat);
  tTop.rotation.x = -2.25;
  tTop.position.set(0, -0.08, -0.08);
  const tUnder = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.3, 7), bellyMat);
  tUnder.rotation.x = -2.25;
  tUnder.position.set(0, -0.11, -0.06);
  tail.add(tTop, tUnder);
  group.add(tail);

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return { group, bodyMesh, headPivot, legs, tail, bodyMat };
}

/** Soft fur-textured woodland rabbit with tucked haunches, pink-lined ears & cotton tail. */
function buildRabbitMesh(textures?: ProceduralTextureSet): BuiltAnimal {
  const group = new THREE.Group();
  const bodyMat = makeFurMat(0x937e69, textures, 0.85, 0.94);
  const bellyMat = makeFurMat(0xdcd3c3, textures, 0.65, 0.95);
  const earInnerMat = new THREE.MeshStandardMaterial({ color: 0xd9a8a2, roughness: 0.92 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xc27b79, roughness: 0.5 });

  const bodyMesh = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), bodyMat);
  torso.scale.set(0.9, 0.82, 1.24);
  torso.position.set(0, 0.24, -0.02);
  const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), bodyMat);
  haunch.scale.set(1.05, 0.92, 0.95);
  haunch.position.set(0, 0.22, -0.16);
  bodyMesh.add(torso, haunch);
  group.add(bodyMesh);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.34, 0.2);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), bodyMat);
  head.scale.set(0.92, 0.88, 1.12);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 5), noseMat);
  nose.position.set(0, -0.015, 0.16);
  headPivot.add(head, nose);
  addGlossyEye(headPivot, -0.085, 0.035, 0.1, 0.022, 0x160f0c);
  addGlossyEye(headPivot, 0.085, 0.035, 0.1, 0.022, 0x160f0c);

  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * 0.068, 0.18, -0.02);
    ear.rotation.set(-0.24, side * 0.12, -side * 0.16);
    const outer = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.18, 4, 7), bodyMat);
    outer.scale.set(0.85, 1.0, 0.55);
    const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.13, 4, 6), earInnerMat);
    inner.scale.set(0.8, 1.0, 0.35);
    inner.position.set(0, 0, 0.018);
    ear.add(outer, inner);
    headPivot.add(ear);
  }
  group.add(headPivot);

  const legs = [
    [-0.12, 0.12, 0.13, false],
    [0.12, 0.12, 0.13, false],
    [-0.15, 0.14, -0.15, true],
    [0.15, 0.14, -0.15, true],
  ].map(([lx, ly, lz, isBack]) => {
    const pivot = new THREE.Group();
    pivot.position.set(Number(lx), Number(ly), Number(lz));
    const paw = new THREE.Mesh(
      new THREE.CapsuleGeometry(isBack ? 0.055 : 0.042, isBack ? 0.14 : 0.07, 4, 7),
      bodyMat,
    );
    paw.rotation.x = Math.PI / 2;
    paw.position.set(0, -0.07, isBack ? 0.05 : 0.02);
    pivot.add(paw);
    group.add(pivot);
    return pivot;
  });

  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 6), bellyMat);
  tail.position.set(0, 0.22, -0.34);
  group.add(tail);

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return { group, bodyMesh, headPivot, legs, tail, bodyMat };
}

/** Tactical shepherd-wolf inspired by Ghost's Riley: charcoal saddle cape, warm tan cheeks/legs, dark mask & pointed ears. */
function buildWolfMesh(textures?: ProceduralTextureSet): BuiltAnimal {
  const group = new THREE.Group();
  const bodyMat = makeFurMat(0x2a292b, textures, 1.15, 0.88);
  const saddleMat = makeFurMat(0x18181b, textures, 1.2, 0.92);
  const tanMat = makeFurMat(0xb98d59, textures, 0.92, 0.86);
  const creamMat = makeFurMat(0xd6c3a1, textures, 0.8, 0.9);
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.18, metalness: 0.15 });

  const bodyMesh = new THREE.Group();
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.265, 12, 10), tanMat);
  chest.scale.set(0.92, 1.04, 1.12);
  chest.position.set(0, 0.64, 0.27);
  const bib = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), creamMat);
  bib.scale.set(0.9, 1.05, 0.72);
  bib.position.set(0, 0.6, 0.38);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.215, 0.66, 7, 11), bodyMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 0.66, -0.02);
  const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.185, 0.62, 5, 9), saddleMat);
  saddle.rotation.x = Math.PI / 2;
  saddle.scale.set(1.02, 1.02, 0.62);
  saddle.position.set(0, 0.77, -0.05);
  const flankL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.56), tanMat);
  flankL.position.set(-0.18, 0.58, -0.04);
  const flankR = flankL.clone();
  flankR.position.x = 0.18;
  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), bodyMat);
  hips.scale.set(0.88, 0.94, 1.08);
  hips.position.set(0, 0.65, -0.33);
  bodyMesh.add(chest, bib, torso, saddle, flankL, flankR, hips);
  group.add(bodyMesh);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.77, 0.42);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.27, 9), bodyMat);
  neck.position.set(0, 0.02, 0.04);
  neck.rotation.x = 1.02;
  const neckRuff = new THREE.Mesh(new THREE.SphereGeometry(0.19, 9, 7), tanMat);
  neckRuff.scale.set(1.06, 0.85, 0.72);
  neckRuff.position.set(0, -0.03, 0.08);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.155, 11, 9), tanMat);
  skull.scale.set(0.95, 0.88, 1.1);
  skull.position.set(0, 0.08, 0.16);
  const crownCap = new THREE.Mesh(new THREE.SphereGeometry(0.142, 10, 8), saddleMat);
  crownCap.scale.set(0.86, 0.58, 1.04);
  crownCap.position.set(0, 0.145, 0.14);
  const cheeks = new THREE.Mesh(new THREE.SphereGeometry(0.135, 9, 7), tanMat);
  cheeks.scale.set(1.18, 0.7, 0.82);
  cheeks.position.set(0, 0.03, 0.16);
  const muzzleMask = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.088, 0.24, 8), saddleMat);
  muzzleMask.rotation.x = Math.PI / 2 + 0.06;
  muzzleMask.position.set(0, 0.04, 0.33);
  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.042, 0.19), tanMat);
  lowerJaw.position.set(0, -0.005, 0.32);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.038, 7, 6), noseMat);
  nose.position.set(0, 0.046, 0.45);
  headPivot.add(neck, neckRuff, skull, crownCap, cheeks, muzzleMask, lowerJaw, nose);

  addGlossyEye(headPivot, -0.074, 0.11, 0.285, 0.025, 0xd89d34, 0x5c3608);
  addGlossyEye(headPivot, 0.074, 0.11, 0.285, 0.025, 0xd89d34, 0x5c3608);

  // Expressive shepherd tan brow pips & tall erect pointed ears with inner tuft
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 5), tanMat);
    brow.scale.set(1.2, 0.65, 0.7);
    brow.position.set(side * 0.066, 0.145, 0.26);
    headPivot.add(brow);

    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.19, 6), saddleMat);
    ear.position.set(side * 0.095, 0.25, 0.11);
    ear.rotation.set(0.14, 0, -side * 0.12);
    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.14, 5), creamMat);
    innerEar.position.set(side * 0.095, 0.242, 0.125);
    innerEar.rotation.set(0.14, 0, -side * 0.12);
    headPivot.add(ear, innerEar);
  }
  group.add(headPivot);

  const legCoords: Array<[number, number, number, boolean]> = [
    [-0.16, 0.6, 0.31, true],
    [0.16, 0.6, 0.31, true],
    [-0.17, 0.6, -0.33, false],
    [0.17, 0.6, -0.33, false],
  ];
  const legs = legCoords.map(([lx, ly, lz, isFront]) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, ly, lz);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(isFront ? 0.07 : 0.088, 0.19, 5, 8), tanMat);
    upper.position.set(0, -0.13, isFront ? 0 : -0.03);
    upper.rotation.x = isFront ? -0.05 : 0.18;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.35, 8), tanMat);
    lower.position.set(0, -0.39, isFront ? 0 : -0.04);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.058, 7, 6), creamMat);
    paw.scale.set(0.95, 0.56, 1.3);
    paw.position.set(0, -0.57, isFront ? 0.025 : -0.01);
    pivot.add(upper, lower, paw);
    group.add(pivot);
    return pivot;
  });

  // Bushy dark-tipped shepherd tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.64, -0.5);
  const tCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.09, -0.2),
    new THREE.Vector3(0, -0.23, -0.4),
    new THREE.Vector3(0, -0.2, -0.54),
  ]);
  const tMesh = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 10, 0.062, 7, false), saddleMat);
  const tTip = new THREE.Mesh(new THREE.SphereGeometry(0.054, 7, 6), tanMat);
  tTip.position.set(0, -0.2, -0.54);
  tail.add(tMesh, tTip);
  group.add(tail);

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return { group, bodyMesh, headPivot, legs, tail, bodyMat };
}

/** Massive hunched grizzly bear with fur-coated shoulders, broad snout, rounded ears & heavy clawed paws. */
function buildBearMesh(textures?: ProceduralTextureSet): BuiltAnimal {
  const group = new THREE.Group();
  const bodyMat = makeFurMat(0x453022, textures, 1.25, 0.94);
  const darkMat = makeFurMat(0x281c14, textures, 1.2, 0.95);
  const snoutMat = makeFurMat(0x7c5a40, textures, 0.85, 0.86);
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.22 });
  const clawMat = new THREE.MeshStandardMaterial({ color: 0xbcb3a2, roughness: 0.45 });

  const bodyMesh = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CapsuleGeometry(0.54, 0.96, 8, 14), bodyMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.98, 0);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.49, 12, 10), darkMat);
  hump.position.set(0, 1.32, 0.34);
  hump.scale.set(1.06, 0.72, 1.05);
  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), bodyMat);
  rump.scale.set(1.02, 0.98, 1.06);
  rump.position.set(0, 0.98, -0.44);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.49, 11, 9), darkMat);
  chest.position.set(0, 0.98, 0.5);
  bodyMesh.add(barrel, hump, rump, chest);
  group.add(bodyMesh);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.15, 0.84);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.36, 10), bodyMat);
  neck.rotation.x = 1.15;
  neck.position.set(0, 0.02, 0.02);
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), bodyMat);
  cranium.scale.set(1.08, 0.94, 1.06);
  cranium.position.set(0, 0.08, 0.16);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.165, 0.32, 10), snoutMat);
  snout.rotation.x = Math.PI / 2 + 0.12;
  snout.position.set(0, -0.02, 0.41);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 6), noseMat);
  nose.scale.set(1.2, 0.85, 0.85);
  nose.position.set(0, 0.02, 0.55);
  headPivot.add(neck, cranium, snout, nose);

  addGlossyEye(headPivot, -0.14, 0.14, 0.34, 0.032, 0x18100c);
  addGlossyEye(headPivot, 0.14, 0.14, 0.34, 0.032, 0x18100c);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), darkMat);
    ear.scale.set(0.95, 1.0, 0.58);
    ear.position.set(side * 0.22, 0.3, 0.1);
    headPivot.add(ear);
  }
  group.add(headPivot);

  const legs = [
    [-0.36, 0.82, 0.52],
    [0.36, 0.82, 0.52],
    [-0.4, 0.82, -0.52],
    [0.4, 0.82, -0.52],
  ].map(([lx, ly, lz]) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, ly, lz);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.28, 6, 10), bodyMat);
    upper.position.set(0, -0.24, 0);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.135, 0.36, 9), darkMat);
    lower.position.set(0, -0.54, 0);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.165, 9, 7), darkMat);
    paw.scale.set(1.0, 0.52, 1.32);
    paw.position.set(0, -0.75, 0.06);
    pivot.add(upper, lower, paw);
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.09, 5), clawMat);
      claw.rotation.x = Math.PI / 2 + 0.3;
      claw.position.set(c * 0.06, -0.78, 0.24);
      pivot.add(claw);
    }
    group.add(pivot);
    return pivot;
  });

  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.115, 7, 6), darkMat);
  tail.position.set(0, 0.94, -0.96);
  group.add(tail);

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return { group, bodyMesh, headPivot, legs, tail, bodyMat };
}

/** Fluffy pasture sheep that follows the player when holding Wheat or Hay Bale. */
function buildSheepMesh(textures?: ProceduralTextureSet): BuiltAnimal {
  const group = new THREE.Group();
  const bodyMat = makeFurMat(0xebe6d9, textures, 1.15, 0.96);
  const faceMat = new THREE.MeshStandardMaterial({ color: 0x3a342f, roughness: 0.88 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x241f1c, roughness: 0.55 });

  const bodyMesh = new THREE.Group();
  const fleece = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), bodyMat);
  fleece.scale.set(1.02, 0.92, 1.28);
  fleece.position.set(0, 0.72, 0);
  const puffF = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), bodyMat);
  puffF.position.set(0, 0.74, 0.34);
  const puffB = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), bodyMat);
  puffB.position.set(0, 0.72, -0.34);
  const puffTop = new THREE.Mesh(new THREE.SphereGeometry(0.3, 9, 7), bodyMat);
  puffTop.scale.set(1.2, 0.75, 1.35);
  puffTop.position.set(0, 0.94, 0);
  bodyMesh.add(fleece, puffF, puffB, puffTop);
  group.add(bodyMesh);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.8, 0.56);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), faceMat);
  head.scale.set(0.92, 0.9, 1.3);
  head.position.set(0, 0.04, 0.14);
  const woolCap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), bodyMat);
  woolCap.position.set(0, 0.19, 0.06);
  headPivot.add(head, woolCap);
  addGlossyEye(headPivot, -0.095, 0.08, 0.24, 0.025, 0x16100c);
  addGlossyEye(headPivot, 0.095, 0.08, 0.24, 0.025, 0x16100c);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.08), faceMat);
    ear.position.set(side * 0.2, 0.08, 0.06);
    ear.rotation.z = -side * 0.35;
    headPivot.add(ear);
  }
  group.add(headPivot);

  const legs = [
    [-0.22, 0.52, 0.3],
    [0.22, 0.52, 0.3],
    [-0.22, 0.52, -0.3],
    [0.22, 0.52, -0.3],
  ].map(([lx, ly, lz]) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, ly, lz);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.44, 7), faceMat);
    shin.position.y = -0.22;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.08, 7), hoofMat);
    hoof.position.y = -0.46;
    pivot.add(shin, hoof);
    group.add(pivot);
    return pivot;
  });

  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 6), bodyMat);
  tail.position.set(0, 0.72, -0.62);
  group.add(tail);

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return { group, bodyMesh, headPivot, legs, tail, bodyMat };
}

/** Spotted farm cow with curved horns, muzzle, udder, and tail that follows Wheat. */
function buildCowMesh(textures?: ProceduralTextureSet): BuiltAnimal {
  const group = new THREE.Group();
  const bodyMat = makeFurMat(0xece6da, textures, 0.85, 0.88);
  const spotMat = new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.9 });
  const muzzleMat = new THREE.MeshStandardMaterial({ color: 0xdca7a0, roughness: 0.78 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xd2c4a0, roughness: 0.5 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x26201c, roughness: 0.5 });

  const bodyMesh = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.82, 1.62), bodyMat);
  torso.position.set(0, 1.02, 0);
  const spot1 = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.44, 0.52), spotMat);
  spot1.position.set(0, 1.12, -0.32);
  const spot2 = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.36, 0.42), spotMat);
  spot2.position.set(0, 1.0, 0.38);
  const udder = new THREE.Mesh(new THREE.SphereGeometry(0.18, 9, 7), muzzleMat);
  udder.position.set(0, 0.56, -0.36);
  bodyMesh.add(torso, spot1, spot2, udder);
  group.add(bodyMesh);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.16, 0.82);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.58), bodyMat);
  head.position.set(0, 0.06, 0.24);
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.24), muzzleMat);
  muzzle.position.set(0, -0.04, 0.56);
  headPivot.add(head, muzzle);
  addGlossyEye(headPivot, -0.18, 0.14, 0.38, 0.032, 0x16100c);
  addGlossyEye(headPivot, 0.18, 0.14, 0.38, 0.032, 0x16100c);
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.24, 6), hornMat);
    horn.position.set(side * 0.24, 0.3, 0.12);
    horn.rotation.z = -side * 0.65;
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.09), spotMat);
    ear.position.set(side * 0.28, 0.18, 0.1);
    headPivot.add(horn, ear);
  }
  group.add(headPivot);

  const legs = [
    [-0.32, 0.66, 0.55],
    [0.32, 0.66, 0.55],
    [-0.32, 0.66, -0.55],
    [0.32, 0.66, -0.55],
  ].map(([lx, ly, lz]) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, ly, lz);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.58, 8), bodyMat);
    leg.position.y = -0.28;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.09, 0.1, 8), hoofMat);
    hoof.position.y = -0.61;
    pivot.add(leg, hoof);
    group.add(pivot);
    return pivot;
  });

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 0.58, 6), spotMat);
  tail.position.set(0, 0.85, -0.84);
  tail.rotation.x = 0.25;
  group.add(tail);

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return { group, bodyMesh, headPivot, legs, tail, bodyMat };
}

/** Pure helper generating deterministic coastal turtle spawn positions along the sandy sea shore. */
export function getSeaShoreSpawnPoints(
  seed: number,
  count = 12,
): Array<{ slotId: string; x: number; z: number }> {
  const r = mulberry32((seed ^ 0x708713) >>> 0);
  const angle = getSeaAngle();
  const ux = Math.cos(angle);
  const uz = Math.sin(angle);
  const tx = -uz;
  const tz = ux;
  const pts: Array<{ slotId: string; x: number; z: number }> = [];

  for (let i = 0; i < count * 12 && pts.length < count; i++) {
    const perp = (r() - 0.5) * 260;
    // Walk inward/outward around SEA_SHORE_DIST to land right on the sandy beach band (-12 .. -1)
    let foundX = 0;
    let foundZ = 0;
    let ok = false;
    for (let step = -45; step <= 45; step += 2.5) {
      const along = SEA_SHORE_DIST + step;
      const cx = ux * along + tx * perp;
      const cz = uz * along + tz * perp;
      const sd = getSeaSignedDistance(cx, cz);
      if (sd >= -12.5 && sd <= -1.2) {
        foundX = cx + (r() - 0.5) * 2.2;
        foundZ = cz + (r() - 0.5) * 2.2;
        ok = true;
        break;
      }
    }
    if (!ok) continue;
    if (pts.some((p) => Math.hypot(p.x - foundX, p.z - foundZ) < 11.5)) continue;
    pts.push({
      slotId: `shore_turtle_${pts.length}`,
      x: Math.round(foundX * 10) / 10,
      z: Math.round(foundZ * 10) / 10,
    });
  }
  return pts;
}

function buildTurtleMesh(): BuiltAnimal {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x456b3a, roughness: 0.72, metalness: 0.05 });
  const scuteMat = new THREE.MeshStandardMaterial({ color: 0x2f4d27, roughness: 0.68, metalness: 0.06 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xb9aa7d, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x5c7545, roughness: 0.78 });

  const bodyMesh = new THREE.Group();
  const carapace = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    bodyMat,
  );
  carapace.scale.set(1.02, 0.54, 1.24);
  carapace.position.set(0, 0.14, 0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.052, 6, 14), bellyMat);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1.02, 1.24, 1);
  rim.position.set(0, 0.16, 0);
  const plastron = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.48, 0.08, 12), bellyMat);
  plastron.scale.set(0.98, 1, 1.2);
  plastron.position.set(0, 0.12, 0);
  bodyMesh.add(carapace, rim, plastron);

  // Scute armor plates down back
  for (const sz of [-0.28, 0, 0.28]) {
    const sc = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.24), scuteMat);
    sc.position.set(0, sz === 0 ? 0.44 : 0.39, sz);
    sc.rotation.x = sz * 0.85;
    bodyMesh.add(sc);
  }
  group.add(bodyMesh);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.2, 0.62);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.24, 8), skinMat);
  neck.rotation.x = Math.PI / 2;
  neck.position.set(0, 0, 0.08);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 9, 7), skinMat);
  head.scale.set(0.95, 0.82, 1.18);
  head.position.set(0, 0.03, 0.24);
  headPivot.add(neck, head);
  addGlossyEye(headPivot, -0.095, 0.06, 0.31, 0.024, 0x10140e);
  addGlossyEye(headPivot, 0.095, 0.06, 0.31, 0.024, 0x10140e);
  group.add(headPivot);

  const legs = [
    [-0.48, 0.13, 0.36, -0.35],
    [0.48, 0.13, 0.36, 0.35],
    [-0.46, 0.12, -0.38, -0.65],
    [0.46, 0.12, -0.38, 0.65],
  ].map(([lx, ly, lz, ry]) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, ly, lz);
    const flipper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.18), skinMat);
    flipper.position.set(lx < 0 ? -0.14 : 0.14, -0.04, 0);
    flipper.rotation.y = ry;
    pivot.add(flipper);
    group.add(pivot);
    return pivot;
  });

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 6), skinMat);
  tail.rotation.x = -Math.PI / 2;
  tail.position.set(0, 0.12, -0.68);
  group.add(tail);

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return { group, bodyMesh, headPivot, legs, tail, bodyMat };
}

export function createWildlifeSystem(colliders: CylinderCollider[], textures?: ProceduralTextureSet): WildlifeSystem {
  const group = new THREE.Group();
  const animals: AnimalEntity[] = [];
  let worldSeed = 99041;
  let rand = mulberry32(worldSeed);
  let simClock = 0;

  const CHUNK_SIZE = 56;
  interface ChunkAnimalSlot {
    slotId: string;
    species: AnimalSpecies;
    x: number;
    z: number;
  }
  const chunkSlotCache = new Map<string, ChunkAnimalSlot[]>();
  const deadSlotUntil = new Map<string, number>();

  const hashChunkCoords = (seed: number, salt: number, cx: number, cz: number): number => {
    let h = (seed ^ salt) >>> 0;
    h = Math.imul(h ^ (cx * 73856093), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (cz * 19349663), 0xc2b2ae35) >>> 0;
    return (h ^ (h >>> 15)) >>> 0;
  };

  const getChunkAnimalSlots = (cx: number, cz: number): ChunkAnimalSlot[] => {
    const key = `${cx},${cz}`;
    const cached = chunkSlotCache.get(key);
    if (cached) return cached;

    const r = mulberry32(hashChunkCoords(worldSeed, 0x51a7c3, cx, cz));
    const minX = cx * CHUNK_SIZE + 4;
    const minZ = cz * CHUNK_SIZE + 4;
    const span = CHUNK_SIZE - 8;
    const crash = getCrashSite();
    const slots: ChunkAnimalSlot[] = [];

    // Exact sparse per-chunk wildlife frequencies across endless chunks:
    // Bear: ~1 every 10 chunks, Wolf: ~1 every 5 chunks, Deer: ~1 every 7 chunks, Rabbit: ~1 every 7 chunks
    const candidates: Array<{ species: AnimalSpecies; minDistSpawn: number; minDistCrash: number }> = [];
    if (hashChunkCoords(worldSeed, 0xBEE1, cx, cz) % 10 === 0) {
      candidates.push({ species: 'bear', minDistSpawn: 28, minDistCrash: 24 });
    }
    if (hashChunkCoords(worldSeed, 0xC01F, cx, cz) % 5 === 0) {
      candidates.push({ species: 'wolf', minDistSpawn: 24, minDistCrash: 22 });
    }
    if (hashChunkCoords(worldSeed, 0xDEE7, cx, cz) % 7 === 0) {
      candidates.push({ species: 'deer', minDistSpawn: 10, minDistCrash: 16 });
    }
    if (hashChunkCoords(worldSeed, 0x8AB7, cx, cz) % 7 === 0) {
      candidates.push({ species: 'rabbit', minDistSpawn: 8, minDistCrash: 15 });
    }
    if (hashChunkCoords(worldSeed, 0x5EE9, cx, cz) % 3 === 0) {
      candidates.push({ species: 'sheep', minDistSpawn: 7, minDistCrash: 14 });
    }
    if (hashChunkCoords(worldSeed, 0xC044, cx, cz) % 4 === 0) {
      candidates.push({ species: 'cow', minDistSpawn: 9, minDistCrash: 15 });
    }

    for (const cSpec of candidates) {
      for (let attempt = 0; attempt < 22; attempt++) {
        const x = minX + r() * span;
        const z = minZ + r() * span;
        if (Math.hypot(x - crash.x, z - crash.z) < cSpec.minDistCrash) continue;
        if (Math.hypot(x, z) < cSpec.minDistSpawn) continue;
        if (isInActualWater(x, z, 2.2) || isInAnyDeepWaterBody(x, z, 2.4)) continue;
        const y = getTerrainHeight(x, z);
        if (y < WATER_LEVEL + 0.28 || getTerrainSlope(x, z) > 0.82) continue;
        if (slots.some((s) => (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z) < 10.0)) continue;

        let blocked = false;
        const spawnPad = Math.max(0.45, getAnimalBodyRadius(cSpec.species) + 0.18);
        for (const c of colliders) {
          const dx = x - c.x;
          const dz = z - c.z;
          const minD = c.radius + spawnPad;
          if (dx * dx + dz * dz < minD * minD) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        slots.push({
          slotId: `wa_${cx}_${cz}_${cSpec.species}_${slots.length}`,
          species: cSpec.species,
          x,
          z,
        });
        break;
      }
    }

    chunkSlotCache.set(key, slots);
    if (chunkSlotCache.size > 64) {
      const oldestKey = chunkSlotCache.keys().next().value;
      if (oldestKey) chunkSlotCache.delete(oldestKey);
    }
    return slots;
  };

  const spawnPooledAnimal = (species: AnimalSpecies, index: number) => {
    const built =
      species === 'deer'
        ? buildDeerMesh(textures)
        : species === 'rabbit'
          ? buildRabbitMesh(textures)
          : species === 'wolf'
            ? buildWolfMesh(textures)
            : species === 'sheep'
              ? buildSheepMesh(textures)
              : species === 'cow'
                ? buildCowMesh(textures)
                : species === 'turtle'
                  ? buildTurtleMesh()
                  : buildBearMesh(textures);
    built.group.visible = false;
    group.add(built.group);

    const maxHp =
      species === 'bear'
        ? 110
        : species === 'wolf'
          ? 65
          : species === 'cow'
            ? 55
            : species === 'turtle'
              ? 40
              : species === 'sheep'
                ? 28
                : species === 'deer'
                  ? 35
                  : 15;
    // Floating glowing heart indicator shown when animal is fed & ready to mate
    const heartMat = new THREE.MeshBasicMaterial({ color: 0xff4b6e });
    const heartMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), heartMat);
    heartMesh.position.y = species === 'rabbit' ? 0.95 : species === 'turtle' ? 0.85 : species === 'bear' ? 2.15 : species === 'cow' ? 1.95 : 1.55;
    heartMesh.visible = false;
    built.group.add(heartMesh);

    animals.push({
      id: `${species}_${index}`,
      species,
      group: built.group,
      bodyMesh: built.bodyMesh,
      headPivot: built.headPivot,
      legs: built.legs,
      tail: built.tail,
      bodyMat: built.bodyMat,
      x: 0,
      y: 0,
      z: 0,
      homeX: 0,
      homeZ: 0,
      yaw: rand() * Math.PI * 2,
      speed: 0,
      state: 'wander',
      stateTimer: 1 + rand() * 4,
      targetX: 0,
      targetZ: 0,
      walkPhase: rand() * Math.PI * 2,
      hp: maxHp,
      maxHp,
      hitFlash: 0,
      hitRecoil: 0,
      lungeTimer: 0,
      soundCooldown: 4 + rand() * 8,
      attackCooldown: 0,
      encountered: false,
      fleeFromPlayerTimer: 0,
      deadTimer: 9999,
      slotId: null,
      loveTimer: 0,
      mateCooldown: 0,
      isBaby: false,
      heartMesh,
    });
  };

  const poolSpecs: Array<[AnimalSpecies, number]> = [
    ['deer', 14],
    ['rabbit', 14],
    ['wolf', 11],
    ['bear', 5],
    ['sheep', 16],
    ['cow', 14],
    ['turtle', 12],
  ];
  let poolSeq = 0;
  for (const [sp, count] of poolSpecs) {
    for (let i = 0; i < count; i++) {
      spawnPooledAnimal(sp, poolSeq++);
    }
  }

  const pickWanderPoint = (a: AnimalEntity) => {
    const rad = a.species === 'turtle' ? 8 : a.species === 'rabbit' ? 9 : a.species === 'bear' ? 16 : 20;
    for (let tries = 0; tries < 8; tries++) {
      const ang = rand() * Math.PI * 2;
      const dist = 3 + rand() * rad;
      const tx = a.homeX + Math.cos(ang) * dist;
      const tz = a.homeZ + Math.sin(ang) * dist;
      if (a.species === 'turtle') {
        const sd = getSeaSignedDistance(tx, tz);
        if (sd >= -18 && sd <= -0.6) {
          a.targetX = tx;
          a.targetZ = tz;
          return;
        }
        continue;
      }
      if (!isInActualWater(tx, tz, 2.0) && !isInAnyDeepWaterBody(tx, tz, 2.4)) {
        a.targetX = tx;
        a.targetZ = tz;
        return;
      }
    }
  };

  const assignEntityToSlot = (a: AnimalEntity, slot: ChunkAnimalSlot) => {
    a.slotId = slot.slotId;
    a.homeX = slot.x;
    a.homeZ = slot.z;
    a.x = slot.x;
    a.z = slot.z;
    a.y = getTerrainHeight(slot.x, slot.z);
    a.yaw = rand() * Math.PI * 2;
    a.hp = a.maxHp;
    a.state = 'wander';
    a.stateTimer = 1 + rand() * 3;
    a.targetX = slot.x;
    a.targetZ = slot.z;
    a.fleeFromPlayerTimer = 0;
    a.deadTimer = 0;
    a.hitFlash = 0;
    a.hitRecoil = 0;
    a.lungeTimer = 0;
    a.encountered = false;
    a.bodyMat.emissive.setHex(0x000000);
    a.group.position.set(a.x, a.y, a.z);
    a.group.rotation.y = a.yaw;
    a.group.visible = true;
    pickWanderPoint(a);
  };

  const populateInitialAround = (px: number, pz: number) => {
    const pcx = Math.floor(px / CHUNK_SIZE);
    const pcz = Math.floor(pz / CHUNK_SIZE);
    const occupied = new Set<string>();
    for (const a of animals) {
      if (a.slotId && a.deadTimer <= 0) {
        if (a.species === 'turtle') {
          occupied.add(a.slotId);
          continue;
        }
        const d2 = (a.x - px) * (a.x - px) + (a.z - pz) * (a.z - pz);
        if (d2 > 102 * 102) {
          a.deadTimer = 9999;
          a.slotId = null;
          a.group.visible = false;
        } else {
          occupied.add(a.slotId);
        }
      }
    }

    const candidates: Array<{ slot: ChunkAnimalSlot; d2: number }> = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const slots = getChunkAnimalSlots(pcx + dx, pcz + dz);
        for (const s of slots) {
          if (occupied.has(s.slotId)) continue;
          const deadUntil = deadSlotUntil.get(s.slotId);
          if (deadUntil !== undefined && deadUntil > simClock) continue;
          const d2 = (s.x - px) * (s.x - px) + (s.z - pz) * (s.z - pz);
          if (d2 > 96 * 96) continue;
          candidates.push({ slot: s, d2 });
        }
      }
    }
    candidates.sort((a, b) => a.d2 - b.d2);

    for (const { slot } of candidates) {
      const free = animals.find(
        (a) => a.species === slot.species && (a.slotId === null || a.deadTimer >= 999),
      );
      if (free) {
        assignEntityToSlot(free, slot);
      }
    }
  };

  // Guarantee a welcoming flock of Sheep & Cows near the starter wheat farm so players can test wheat-following right away!
  const seedStarterHerd = () => {
    const starterSpecs: Array<{ species: 'sheep' | 'cow'; x: number; z: number; id: string }> = [
      { species: 'sheep', x: 8.5, z: 4.5, id: 'starter_sheep_1' },
      { species: 'sheep', x: 14.2, z: 5.5, id: 'starter_sheep_2' },
      { species: 'cow', x: 10.5, z: 14.5, id: 'starter_cow_1' },
      { species: 'cow', x: 16.5, z: 12.2, id: 'starter_cow_2' },
    ];
    for (const sp of starterSpecs) {
      if (animals.some((a) => a.slotId === sp.id && a.deadTimer <= 0)) continue;
      if (deadSlotUntil.has(sp.id) && (deadSlotUntil.get(sp.id) ?? 0) > simClock) continue;
      const free = animals.find(
        (a) => a.species === sp.species && (a.slotId === null || a.deadTimer >= 999),
      );
      if (free) {
        assignEntityToSlot(free, { slotId: sp.id, species: sp.species, x: sp.x, z: sp.z });
      }
    }

    // Populate coastal turtles along the sandy sea shore so players can hunt them for Turtle Shells!
    const shoreTurtles = getSeaShoreSpawnPoints(worldSeed, 12);
    for (const tp of shoreTurtles) {
      if (animals.some((a) => a.slotId === tp.slotId && a.deadTimer <= 0)) continue;
      if (deadSlotUntil.has(tp.slotId) && (deadSlotUntil.get(tp.slotId) ?? 0) > simClock) continue;
      const free = animals.find(
        (a) => a.species === 'turtle' && (a.slotId === null || a.deadTimer >= 999),
      );
      if (free) {
        assignEntityToSlot(free, { slotId: tp.slotId, species: 'turtle', x: tp.x, z: tp.z });
      }
    }
  };

  populateInitialAround(0, 0);
  seedStarterHerd();

  let aiFrame = 0;
  let lastChunkSyncCx = Number.NaN;
  let lastChunkSyncCz = Number.NaN;

  const update = (
    dt: number,
    playerPos: THREE.Vector3,
    isPlaying: boolean,
    quality: 'low' | 'medium' | 'high',
    worldColliders: CylinderCollider[],
    onAttackPlayer: (damage: number, species: AnimalSpecies) => void,
    onAnimalSound: (species: AnimalSpecies) => void,
    onEncounter: (species: AnimalSpecies) => void,
    heldItem?: string | null,
    onLivestockFollow?: (species: AnimalSpecies) => void,
    boxColliders?: BoxColliderLike[],
    onAnimalBorn?: (species: AnimalSpecies) => void,
  ) => {
    aiFrame++;
    simClock += dt;
    const pcx = Math.floor(playerPos.x / CHUNK_SIZE);
    const pcz = Math.floor(playerPos.z / CHUNK_SIZE);
    if (pcx !== lastChunkSyncCx || pcz !== lastChunkSyncCz || aiFrame % 24 === 1) {
      lastChunkSyncCx = pcx;
      lastChunkSyncCz = pcz;
      populateInitialAround(playerPos.x, playerPos.z);
    }

    const activeBudget = quality === 'low' ? 14 : quality === 'medium' ? 22 : animals.length;

    for (let idx = 0; idx < animals.length; idx++) {
      const a = animals[idx];
      if (a.slotId === null || a.deadTimer > 0) {
        if (a.deadTimer > 0 && a.deadTimer < 999) {
          a.deadTimer = Math.max(0, a.deadTimer - dt);
          if (a.deadTimer <= 0) {
            a.slotId = null;
            a.deadTimer = 9999;
          }
        }
        a.group.visible = false;
        continue;
      }

      const pdx = playerPos.x - a.x;
      const pdz = playerPos.z - a.z;
      const dist2 = pdx * pdx + pdz * pdz;

      // Hide excess animals smoothly on LOW mobile preset for crisp FPS
      if (idx >= activeBudget) {
        a.group.visible = false;
        continue;
      }
      a.group.visible = dist2 < 135 * 135;
      if (!a.group.visible) continue;

      // Throttle distant AI updates every 3rd frame
      if (dist2 > 55 * 55 && (aiFrame + idx) % 3 !== 0) {
        continue;
      }
      const distToPlayer = Math.sqrt(dist2);
      const stepDt = dist2 > 55 * 55 ? dt * 3 : dt;

      a.soundCooldown = Math.max(0, a.soundCooldown - stepDt);
      a.attackCooldown = Math.max(0, a.attackCooldown - stepDt);
      a.fleeFromPlayerTimer = Math.max(0, a.fleeFromPlayerTimer - stepDt);
      a.harvestCooldown = Math.max(0, (a.harvestCooldown ?? 0) - stepDt);
      a.loveTimer = Math.max(0, (a.loveTimer ?? 0) - stepDt);
      a.mateCooldown = Math.max(0, (a.mateCooldown ?? 0) - stepDt);
      a.hitRecoil = Math.max(0, a.hitRecoil - stepDt);
      a.lungeTimer = Math.max(0, a.lungeTimer - stepDt);
      if (a.heartMesh) {
        const showHeart = (a.loveTimer ?? 0) > 0;
        a.heartMesh.visible = showHeart;
        if (showHeart) {
          a.heartMesh.rotation.y += stepDt * 2.8;
          const baseH = a.species === 'rabbit' ? 0.95 : a.species === 'bear' ? 2.15 : a.species === 'cow' ? 1.95 : 1.55;
          a.heartMesh.position.y = baseH + Math.sin(aiFrame * 0.14 + idx) * 0.14;
        }
      }
      if (a.hitFlash > 0) {
        a.hitFlash = Math.max(0, a.hitFlash - stepDt);
        a.bodyMat.emissive.setHex(a.hitFlash > 0 ? 0x8a2216 : 0x000000);
      }

      // Check mating: two fed animals of the same species within 7.5m spawn a cute baby offspring!
      if (isPlaying && (a.loveTimer ?? 0) > 0 && (a.mateCooldown ?? 0) <= 0) {
        for (let mIdx = idx + 1; mIdx < animals.length; mIdx++) {
          const mate = animals[mIdx];
          if (
            mate.slotId === null ||
            mate.deadTimer > 0 ||
            mate.species !== a.species ||
            (mate.loveTimer ?? 0) <= 0 ||
            (mate.mateCooldown ?? 0) > 0
          ) {
            continue;
          }
          const md = Math.hypot(mate.x - a.x, mate.z - a.z);
          if (md < 7.5) {
            a.loveTimer = 0;
            mate.loveTimer = 0;
            a.mateCooldown = 55;
            mate.mateCooldown = 55;
            const baby = animals.find((cand) => cand.species === a.species && (cand.slotId === null || cand.deadTimer >= 999));
            if (baby) {
              const bx = (a.x + mate.x) * 0.5 + (rand() - 0.5) * 1.2;
              const bz = (a.z + mate.z) * 0.5 + (rand() - 0.5) * 1.2;
              assignEntityToSlot(baby, {
                slotId: `baby_${a.species}_${Math.round(simClock * 10)}_${mIdx}`,
                species: a.species,
                x: bx,
                z: bz,
              });
              baby.isBaby = true;
              baby.mateCooldown = 45;
              baby.group.scale.setScalar(0.58);
              onAnimalBorn?.(a.species);
            }
            break;
          }
        }
      }

      if (isPlaying && distToPlayer < 22 && !a.encountered) {
        a.encountered = true;
        onEncounter(a.species);
      }

      // Species behavior state machine:
      // - Sheep & Cows eagerly follow the player whenever holding Wheat or Hay Bale!
      // - Deer & rabbits NEVER flee passively; they only flee when hit (fleeFromPlayerTimer > 0)
      // - Wolves attack all the time within detection radius unless 1-hit away from death (fleeFromPlayerTimer > 0)
      const holdingWheat = heldItem === 'wheat' || heldItem === 'hay_bale';
      if (isPlaying) {
        if (a.fleeFromPlayerTimer > 0) {
          a.state = 'flee';
        } else if ((a.species === 'sheep' || a.species === 'cow') && holdingWheat && distToPlayer < 26) {
          if (a.state !== 'follow') {
            onLivestockFollow?.(a.species);
          }
          a.state = 'follow';
        } else if (a.species === 'sheep' || a.species === 'cow') {
          if (a.state === 'follow') {
            a.state = 'idle';
            a.stateTimer = 1.6;
            a.homeX = a.x;
            a.homeZ = a.z;
          }
        } else if (a.species === 'deer' || a.species === 'rabbit') {
          if (a.state === 'flee') {
            a.state = 'idle';
            a.stateTimer = 1.8;
          }
        } else if (a.species === 'wolf') {
          if (distToPlayer < 22) {
            if (a.state !== 'chase' && a.soundCooldown <= 0) {
              onAnimalSound('wolf');
              a.soundCooldown = 7.5;
            }
            a.state = 'chase';
          } else if (a.state === 'chase' && distToPlayer > 30) {
            a.state = 'wander';
            pickWanderPoint(a);
          }
        } else if (a.species === 'bear') {
          if (distToPlayer < 14) {
            if (a.state !== 'chase' && a.soundCooldown <= 0) {
              onAnimalSound('bear');
              a.soundCooldown = 8.5;
            }
            a.state = 'chase';
          } else if (a.state === 'chase' && distToPlayer > 22) {
            a.state = 'wander';
            pickWanderPoint(a);
          }
        }
      }

      let desiredYaw = a.yaw;
      let moveSpeed = 0;

      if (a.state === 'flee') {
        desiredYaw = Math.atan2(a.x - playerPos.x, a.z - playerPos.z);
        moveSpeed =
          a.species === 'deer'
            ? 8.8
            : a.species === 'rabbit'
              ? 6.8
              : a.species === 'wolf'
                ? 6.5
                : a.species === 'sheep'
                  ? 5.2
                  : a.species === 'cow'
                    ? 4.6
                    : a.species === 'turtle'
                      ? 1.55
                      : 4.4;
      } else if (a.state === 'follow') {
        desiredYaw = Math.atan2(playerPos.x - a.x, playerPos.z - a.z);
        if (distToPlayer > 2.2) {
          moveSpeed = a.species === 'sheep' ? 3.55 : 3.2;
        }
      } else if (a.state === 'chase') {
        desiredYaw = Math.atan2(playerPos.x - a.x, playerPos.z - a.z);
        const reach = a.species === 'bear' ? 1.85 : 1.35;
        if (distToPlayer > reach) {
          moveSpeed = a.species === 'wolf' ? 5.0 : 3.9;
        } else if (a.attackCooldown <= 0 && isPlaying) {
          a.attackCooldown = a.species === 'bear' ? 1.8 : 1.35;
          a.lungeTimer = 0.28;
          onAttackPlayer(a.species === 'bear' ? 18 : 10, a.species);
          onAnimalSound(a.species);
        }
      } else if (a.state === 'wander') {
        const dx = a.targetX - a.x;
        const dz = a.targetZ - a.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.2) {
          a.state = 'idle';
          a.stateTimer = 2 + rand() * 4;
        } else {
          desiredYaw = Math.atan2(dx, dz);
          moveSpeed = a.species === 'turtle' ? 0.68 : a.species === 'deer' ? 1.9 : a.species === 'rabbit' ? 1.6 : a.species === 'wolf' ? 2.1 : 1.35;
        }
      } else {
        a.stateTimer -= stepDt;
        if (a.stateTimer <= 0) {
          a.state = 'wander';
          pickWanderPoint(a);
        }
      }

      // Smooth turn angle interpolation
      let deltaYaw = desiredYaw - a.yaw;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      a.yaw += deltaYaw * Math.min(1, stepDt * 5.0);

      if (moveSpeed > 0.05) {
        let nx = a.x + Math.sin(a.yaw) * moveSpeed * stepDt;
        let nz = a.z + Math.cos(a.yaw) * moveSpeed * stepDt;

        // Avoid walking into deep water bodies (turtles may stroll right up to wet sea sand!)
        if (isInAnyDeepWaterBody(nx, nz, a.species === 'turtle' ? 0.15 : 1.4)) {
          a.yaw += Math.PI * 0.65;
          nx = a.x;
          nz = a.z;
          pickWanderPoint(a);
        }

        // 2-pass obstacle relaxation (trees, rocks, builds, fences, closed gates, crashed plane hull)
        // so pushing out of one collider can NEVER shove an animal through an adjacent one!
        const bodyRad = getAnimalBodyRadius(a.species) * (a.isBaby ? 0.65 : 1);
        const maxRange = bodyRad + 2.6;
        let hitObstacle = false;

        for (let pass = 0; pass < 2; pass++) {
          for (let ci = 0; ci < worldColliders.length; ci++) {
            const c = worldColliders[ci];
            const dx = nx - c.x;
            if (dx > maxRange || dx < -maxRange) continue;
            const dz = nz - c.z;
            if (dz > maxRange || dz < -maxRange) continue;
            const minD = c.radius + bodyRad;
            const d2 = dx * dx + dz * dz;
            if (d2 < minD * minD && d2 > 0.000001) {
              const dist = Math.sqrt(d2);
              const push = minD - dist + 0.015;
              nx += (dx / dist) * push;
              nz += (dz / dist) * push;
              hitObstacle = true;
            }
          }

          if (boxColliders && boxColliders.length > 0) {
            for (let bi = 0; bi < boxColliders.length; bi++) {
              const b = boxColliders[bi];
              const maxBoxR = b.halfW + b.halfD + bodyRad + 0.15;
              const dx = nx - b.x;
              if (dx > maxBoxR || dx < -maxBoxR) continue;
              const dz = nz - b.z;
              if (dz > maxBoxR || dz < -maxBoxR) continue;
              const cosR = Math.cos(b.rotation);
              const sinR = Math.sin(b.rotation);
              const lx = dx * cosR - dz * sinR;
              const lz = dx * sinR + dz * cosR;
              const pad = bodyRad + 0.03;
              if (Math.abs(lx) > b.halfW + pad || Math.abs(lz) > b.halfD + pad) continue;
              const clampedX = Math.max(-b.halfW, Math.min(b.halfW, lx));
              const clampedZ = Math.max(-b.halfD, Math.min(b.halfD, lz));
              const ddx = lx - clampedX;
              const ddz = lz - clampedZ;
              const dist = Math.hypot(ddx, ddz);
              if (dist < pad) {
                let px = 0;
                let pz = 0;
                if (dist > 0.0001) {
                  const push = pad - dist + 0.02;
                  px = (ddx / dist) * push;
                  pz = (ddz / dist) * push;
                } else {
                  const penX = b.halfW - Math.abs(lx) + pad + 0.04;
                  const penZ = b.halfD - Math.abs(lz) + pad + 0.04;
                  if (penX < penZ) px = lx >= 0 ? penX : -penX;
                  else pz = lz >= 0 ? penZ : -penZ;
                }
                nx += px * cosR + pz * sinR;
                nz += -px * sinR + pz * cosR;
                hitObstacle = true;
              }
            }
          }
        }

        if (hitObstacle && (a.state === 'wander' || a.state === 'flee')) {
          a.yaw += (idx % 2 === 0 ? 1 : -1) * Math.PI * 0.42;
          a.stateTimer = Math.min(a.stateTimer, 1.0);
        }

        a.x = nx;
        a.z = nz;
      }

      a.y = getTerrainHeight(a.x, a.z);
      const hop =
        a.species === 'rabbit' && moveSpeed > 0.2
          ? Math.abs(Math.sin(a.walkPhase * 1.4)) * 0.35
          : 0;
      a.group.position.set(a.x, a.y + hop, a.z);
      a.group.rotation.y = a.yaw;

      // Articulated leg, body breathing, tail & head animation
      const breathPhase = aiFrame * 0.04 + idx * 1.7;
      if (moveSpeed > 0.1) {
        a.walkPhase += stepDt * (moveSpeed * 2.25 + 2.1);
        const fast = a.state === 'flee' || a.state === 'chase';
        const swing = Math.sin(a.walkPhase) * (fast ? 0.68 : 0.38);
        a.legs[0].rotation.x = swing;
        a.legs[1].rotation.x = -swing;
        a.legs[2].rotation.x = -swing;
        a.legs[3].rotation.x = swing;
        a.bodyMesh.position.y = Math.abs(Math.sin(a.walkPhase)) * (fast ? 0.08 : 0.025);
        a.bodyMesh.scale.set(1, 1, 1);
        a.headPivot.rotation.x = Math.sin(a.walkPhase * 0.5) * (fast ? 0.12 : 0.06);
        a.headPivot.rotation.y = THREE.MathUtils.damp(a.headPivot.rotation.y, 0, 5, stepDt);
        a.tail.rotation.y = Math.sin(a.walkPhase * 1.35) * 0.28;
      } else {
        a.legs.forEach((l) => {
          l.rotation.x = THREE.MathUtils.damp(l.rotation.x, 0, 8, stepDt);
        });
        const breath = 1 + Math.sin(breathPhase) * 0.018;
        a.bodyMesh.scale.set(breath, 1, breath);
        a.bodyMesh.position.y = THREE.MathUtils.damp(a.bodyMesh.position.y, 0, 6, stepDt);
        // Calm grazing head dip & alert sideways scan
        a.headPivot.rotation.x =
          a.species === 'deer'
            ? THREE.MathUtils.damp(a.headPivot.rotation.x, Math.sin(breathPhase * 0.35) * 0.24 + 0.16, 3, stepDt)
            : THREE.MathUtils.damp(a.headPivot.rotation.x, Math.sin(breathPhase * 0.4) * 0.06, 3, stepDt);
        a.headPivot.rotation.y = THREE.MathUtils.damp(
          a.headPivot.rotation.y,
          Math.sin(breathPhase * 0.28 + idx) * 0.22,
          2.5,
          stepDt,
        );
        a.tail.rotation.y = Math.sin(breathPhase * 0.8) * 0.12;
      }

      // Expressive hit flinch/knockback reaction & predator attack lunge animation
      if (a.hitRecoil > 0) {
        const k = a.hitRecoil / 0.36;
        a.bodyMesh.rotation.x = -Math.sin(k * Math.PI) * 0.28;
        a.bodyMesh.rotation.z = Math.sin(k * Math.PI * 3.0) * 0.18;
        a.headPivot.rotation.x -= Math.sin(k * Math.PI) * 0.32;
        a.group.position.y += Math.sin(k * Math.PI) * (a.species === 'wolf' ? 0.22 : 0.12);
      } else if (a.lungeTimer > 0) {
        const lt = 1 - a.lungeTimer / 0.28;
        a.bodyMesh.rotation.x = Math.sin(lt * Math.PI) * 0.22;
        a.headPivot.rotation.x = Math.sin(lt * Math.PI) * 0.28;
        a.group.position.y += Math.sin(lt * Math.PI) * 0.18;
      } else {
        a.bodyMesh.rotation.x = THREE.MathUtils.damp(a.bodyMesh.rotation.x, 0, 10, stepDt);
        a.bodyMesh.rotation.z = THREE.MathUtils.damp(a.bodyMesh.rotation.z, 0, 10, stepDt);
      }
    }
  };

  const getSpeciesLoot = (species: AnimalSpecies): AnimalLootDrop[] => {
    if (species === 'deer') {
      return [
        { itemId: 'raw_venison', qty: 2 },
        { itemId: 'bone', qty: 1 },
        { itemId: 'animal_hide', qty: 1 },
      ];
    }
    if (species === 'rabbit') {
      return [
        { itemId: 'raw_rabbit', qty: 1 },
        { itemId: 'bone', qty: 1 },
      ];
    }
    if (species === 'wolf') {
      return [
        { itemId: 'raw_wolf_meat', qty: 1 },
        { itemId: 'bone', qty: 2 },
        { itemId: 'animal_hide', qty: 1 },
      ];
    }
    if (species === 'sheep') {
      return [
        { itemId: 'raw_mutton', qty: 2 },
        { itemId: 'wool', qty: 2 },
      ];
    }
    if (species === 'cow') {
      return [
        { itemId: 'raw_beef', qty: 3 },
        { itemId: 'animal_hide', qty: 1 },
        { itemId: 'milk_bucket', qty: 1 },
      ];
    }
    if (species === 'turtle') {
      return [
        { itemId: 'turtle_shell', qty: 1 },
        { itemId: 'raw_meat', qty: 1 },
      ];
    }
    return [
      { itemId: 'raw_bear_meat', qty: 3 },
      { itemId: 'bone', qty: 3 },
      { itemId: 'animal_hide', qty: 2 },
    ];
  };

  const applyHitReaction = (target: AnimalEntity, pushX: number, pushZ: number, pushLen: number) => {
    const pushDist = target.species === 'bear' ? 0.5 : target.species === 'rabbit' ? 0.72 : 1.0;
    target.x += (pushX / pushLen) * pushDist;
    target.z += (pushZ / pushLen) * pushDist;
    target.soundCooldown = 0;

    if (
      target.species === 'deer' ||
      target.species === 'rabbit' ||
      target.species === 'sheep' ||
      target.species === 'cow' ||
      target.species === 'turtle'
    ) {
      target.yaw = Math.atan2(pushX, pushZ);
      target.fleeFromPlayerTimer = target.species === 'deer' ? 18 : target.species === 'turtle' ? 8 : 12;
      target.state = 'flee';
    } else {
      // Wolves (and bears) do NOT run away on normal hits — only when 1 hit away from death!
      const oneHitLeft = target.hp > 0 && target.hp <= 26;
      if (oneHitLeft) {
        target.yaw = Math.atan2(pushX, pushZ);
        target.fleeFromPlayerTimer = 14;
        target.state = 'flee';
      } else {
        target.fleeFromPlayerTimer = 0;
        target.state = 'chase';
      }
    }
  };

  const strikeNearPlayer = (
    origin: THREE.Vector3,
    forwardDir: THREE.Vector3,
    range: number,
    damage: number,
  ): {
    hit: boolean;
    species?: AnimalSpecies;
    repelled?: boolean;
    killed?: boolean;
    loot?: AnimalLootDrop[];
    x?: number;
    y?: number;
    z?: number;
  } => {
    let best: { entity: AnimalEntity; dist: number } | null = null;
    for (const a of animals) {
      if (a.deadTimer > 0 || !a.group.visible) continue;
      const dx = a.x - origin.x;
      const dz = a.z - origin.z;
      const dist = Math.hypot(dx, dz);
      const reachPad = getAnimalBodyRadius(a.species);
      if (dist > range + reachPad) continue;
      const dot = (dx * forwardDir.x + dz * forwardDir.z) / Math.max(0.01, dist);
      const minDot = a.species === 'rabbit' ? 0.34 : 0.45;
      if (dot > minDot && (!best || dist < best.dist)) {
        best = { entity: a, dist };
      }
    }
    if (!best) return { hit: false };
    const target = best.entity;
    target.hp -= damage;
    target.hitFlash = 0.32;
    target.hitRecoil = 0.36;
    const kdx = target.x - origin.x;
    const kdz = target.z - origin.z;
    const klen = Math.max(0.01, Math.hypot(kdx, kdz));
    applyHitReaction(target, kdx, kdz, klen);

    const hitY = target.y + (target.species === 'rabbit' ? 0.34 : target.species === 'bear' ? 1.05 : 0.85);
    if (target.hp <= 0) {
      if (target.slotId) {
        deadSlotUntil.set(target.slotId, simClock + 75);
      }
      target.deadTimer = 70;
      target.group.visible = false;
      return {
        hit: true,
        species: target.species,
        repelled: true,
        killed: true,
        loot: getSpeciesLoot(target.species),
        x: target.x,
        y: hitY,
        z: target.z,
      };
    }
    return { hit: true, species: target.species, repelled: false, killed: false, x: target.x, y: hitY, z: target.z };
  };

  const checkArrowHit = (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    damage: number,
  ): {
    hit: boolean;
    species?: AnimalSpecies;
    killed?: boolean;
    loot?: AnimalLootDrop[];
    x?: number;
    y?: number;
    z?: number;
  } => {
    const segX = x1 - x0;
    const segY = y1 - y0;
    const segZ = z1 - z0;
    const segLen2 = segX * segX + segY * segY + segZ * segZ;
    if (segLen2 < 1e-8) return { hit: false };

    let bestEntity: AnimalEntity | null = null;
    let bestT = 2;
    let bestHitY = 0;

    for (const a of animals) {
      if (a.deadTimer > 0 || !a.group.visible) continue;
      const centerOffsetY = a.species === 'rabbit' ? 0.28 : a.species === 'turtle' ? 0.24 : a.species === 'bear' ? 1.0 : a.species === 'wolf' ? 0.68 : 0.88;
      const hitRadius =
        a.species === 'rabbit'
          ? 0.38
          : a.species === 'turtle'
            ? 0.45
            : a.species === 'bear'
              ? 0.88
              : a.species === 'cow'
                ? 0.72
                : 0.58;
      const cy = a.y + centerOffsetY;
      const t = THREE.MathUtils.clamp(
        ((a.x - x0) * segX + (cy - y0) * segY + (a.z - z0) * segZ) / segLen2,
        0,
        1,
      );
      const px = x0 + segX * t;
      const py = y0 + segY * t;
      const pz = z0 + segZ * t;
      const d2 = (px - a.x) * (px - a.x) + (py - cy) * (py - cy) + (pz - a.z) * (pz - a.z);
      if (d2 <= hitRadius * hitRadius && t < bestT) {
        bestT = t;
        bestEntity = a;
        bestHitY = py;
      }
    }

    if (!bestEntity) return { hit: false };
    bestEntity.hp -= damage;
    bestEntity.hitFlash = 0.32;
    bestEntity.hitRecoil = 0.36;
    const dirLen = Math.max(0.01, Math.hypot(segX, segZ));
    applyHitReaction(bestEntity, segX, segZ, dirLen);

    const hitX = bestEntity.x;
    const hitZ = bestEntity.z;
    if (bestEntity.hp <= 0) {
      if (bestEntity.slotId) {
        deadSlotUntil.set(bestEntity.slotId, simClock + 75);
      }
      bestEntity.deadTimer = 70;
      bestEntity.group.visible = false;
      return {
        hit: true,
        species: bestEntity.species,
        killed: true,
        loot: getSpeciesLoot(bestEntity.species),
        x: hitX,
        y: bestHitY,
        z: hitZ,
      };
    }
    return {
      hit: true,
      species: bestEntity.species,
      killed: false,
      x: hitX,
      y: bestHitY,
      z: hitZ,
    };
  };

  const interactLivestock = (
    origin: THREE.Vector3,
    forwardDir: THREE.Vector3,
    range: number,
  ): { ok: boolean; species?: 'sheep' | 'cow'; itemId?: ItemId; qty?: number; cooldownLeft?: number } => {
    let best: { entity: AnimalEntity; dist: number } | null = null;
    for (const a of animals) {
      if (a.deadTimer > 0 || !a.group.visible) continue;
      if (a.species !== 'sheep' && a.species !== 'cow') continue;
      const dx = a.x - origin.x;
      const dz = a.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range + 0.85) continue;
      const dot = (dx * forwardDir.x + dz * forwardDir.z) / Math.max(0.01, dist);
      if (dist < 1.8 || dot > 0.35) {
        if (!best || dist < best.dist) best = { entity: a, dist };
      }
    }
    if (!best) return { ok: false };
    const ent = best.entity;
    const sp = ent.species as 'sheep' | 'cow';
    if ((ent.harvestCooldown ?? 0) > 0) {
      return { ok: false, species: sp, cooldownLeft: Math.ceil(ent.harvestCooldown ?? 0) };
    }
    ent.harvestCooldown = 35;
    ent.hitRecoil = 0.2;
    return {
      ok: true,
      species: sp,
      itemId: sp === 'cow' ? 'milk_bucket' : 'wool',
      qty: sp === 'cow' ? 1 : 2,
    };
  };

  const feedAnimal = (
    origin: THREE.Vector3,
    forwardDir: THREE.Vector3,
    range: number,
    heldItem: string | null | undefined,
  ): { ok: boolean; species?: AnimalSpecies; alreadyInLove?: boolean; cooldownLeft?: number } => {
    let best: { entity: AnimalEntity; dist: number } | null = null;
    for (const a of animals) {
      if (a.deadTimer > 0 || !a.group.visible) continue;
      if (!canFeedAnimal(a.species, heldItem)) continue;
      const dx = a.x - origin.x;
      const dz = a.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range + 1.0) continue;
      const dot = (dx * forwardDir.x + dz * forwardDir.z) / Math.max(0.01, dist);
      if (dist < 2.2 || dot > 0.35) {
        if (!best || dist < best.dist) best = { entity: a, dist };
      }
    }
    if (!best) return { ok: false };
    const ent = best.entity;
    if ((ent.mateCooldown ?? 0) > 0) {
      return { ok: false, species: ent.species, cooldownLeft: Math.ceil(ent.mateCooldown ?? 0) };
    }
    if ((ent.loveTimer ?? 0) > 2) {
      return { ok: false, species: ent.species, alreadyInLove: true };
    }
    ent.loveTimer = 28;
    ent.hitRecoil = 0.16;
    return { ok: true, species: ent.species };
  };

  const resetAll = (newSeed?: number) => {
    if (typeof newSeed === 'number' && Number.isFinite(newSeed)) {
      worldSeed = (newSeed ^ 0x51a7c3) >>> 0;
    }
    rand = mulberry32(worldSeed);
    simClock = 0;
    chunkSlotCache.clear();
    deadSlotUntil.clear();
    lastChunkSyncCx = Number.NaN;
    lastChunkSyncCz = Number.NaN;
    for (const a of animals) {
      a.slotId = null;
      a.hp = a.maxHp;
      a.state = 'wander';
      a.encountered = false;
      a.fleeFromPlayerTimer = 0;
      a.harvestCooldown = 0;
      a.loveTimer = 0;
      a.mateCooldown = 0;
      a.isBaby = false;
      a.group.scale.setScalar(1);
      if (a.heartMesh) a.heartMesh.visible = false;
      a.deadTimer = 9999;
      a.group.visible = false;
      a.hitFlash = 0;
      a.hitRecoil = 0;
      a.lungeTimer = 0;
      a.bodyMat.emissive.setHex(0x000000);
    }
    populateInitialAround(0, 0);
    seedStarterHerd();
  };

  return { group, animals, update, strikeNearPlayer, checkArrowHit, interactLivestock, feedAnimal, resetAll };
}
