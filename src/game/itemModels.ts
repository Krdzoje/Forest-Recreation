import * as THREE from 'three';
import { ItemId } from './types';

function makeStd(
  color: number,
  roughness = 0.72,
  metalness = 0.04,
  emissive = 0,
  emissiveIntensity = 0,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function buildMeatCut(
  bodyColor: number,
  fatColor: number,
  boneColor: number,
  scaleX: number,
  scaleY: number,
  scaleZ: number,
  withBone: boolean,
  cooked: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const meatMat = makeStd(bodyColor, cooked ? 0.58 : 0.34, 0.04);
  const fatMat = makeStd(fatColor, cooked ? 0.45 : 0.28, 0.02);

  // Main cut silhouette
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.32 * scaleX, 0.1 * scaleY, 0.22 * scaleZ), meatMat);
  slab.position.y = 0.06 * scaleY;
  slab.castShadow = true;
  g.add(slab);

  // Organic rounded shoulder
  const lobe = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * scaleZ, 0.12 * scaleZ, 0.1 * scaleY, 8), meatMat);
  lobe.position.set(0.1 * scaleX, 0.06 * scaleY, 0);
  g.add(lobe);

  // Marbled fat rim / grill sear stripes
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.28 * scaleX, 0.03 * scaleY, 0.05 * scaleZ), fatMat);
  rim.position.set(-0.01, 0.115 * scaleY, 0.03 * scaleZ);
  g.add(rim);

  if (cooked) {
    const searMat = makeStd(0x2a140d, 0.85, 0.02);
    for (let i = -1; i <= 1; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.17 * scaleZ), searMat);
      stripe.position.set(i * 0.08 * scaleX, 0.116 * scaleY, 0);
      stripe.rotation.y = 0.28;
      g.add(stripe);
    }
  }

  if (withBone) {
    const boneMat = makeStd(boneColor, 0.65, 0.02);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.24 * scaleX, 7), boneMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(-0.18 * scaleX, 0.06 * scaleY, -0.02);
    g.add(shaft);
    const capA = new THREE.Mesh(new THREE.SphereGeometry(0.038, 7, 6), boneMat);
    capA.position.set(-0.3 * scaleX, 0.06 * scaleY, -0.04);
    const capB = capA.clone();
    capB.position.set(-0.3 * scaleX, 0.06 * scaleY, 0.0);
    g.add(capA, capB);
  }
  return g;
}

function buildFireStaffModel(): THREE.Group {
  const g = new THREE.Group();
  const shaftMat = makeStd(0x2a140f, 0.72, 0.14);
  const bronzeMat = makeStd(0xc97428, 0.28, 0.88);
  const magmaMat = new THREE.MeshStandardMaterial({
    color: 0xff6218,
    emissive: 0xff4206,
    emissiveIntensity: 2.3,
    roughness: 0.2,
  });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xffe484,
    emissive: 0xffaa22,
    emissiveIntensity: 2.0,
    roughness: 0.18,
  });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.025, 0.62, 10), shaftMat);
  shaft.position.y = 0.28;
  shaft.castShadow = true;
  g.add(shaft);

  for (const hy of [0.18, 0.42, 0.56]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.04, 10), bronzeMat);
    band.position.y = hy;
    g.add(band);
  }

  // Wolf-jawed brazier cradle holding the blazing orb
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.13, 5), bronzeMat);
    claw.position.set(Math.cos(a) * 0.048, 0.64, Math.sin(a) * 0.048);
    claw.rotation.z = -Math.cos(a) * 0.25;
    claw.rotation.x = Math.sin(a) * 0.25;
    g.add(claw);
  }

  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), magmaMat);
  orb.position.y = 0.665;
  orb.name = 'FireOrb';
  g.add(orb);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.008, 6, 16), emberMat);
  ring.position.y = 0.665;
  ring.rotation.x = Math.PI * 0.35;
  ring.name = 'FireRing';
  g.add(ring);

  return g;
}

function buildFishModel(cooked: boolean): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = makeStd(cooked ? 0xb87442 : 0x7da4b8, cooked ? 0.56 : 0.25, cooked ? 0.05 : 0.32);
  const bellyMat = makeStd(cooked ? 0xd8a878 : 0xdde7ec, 0.4, 0.12);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bodyMat);
  body.scale.set(1.9, 0.55, 0.85);
  body.position.y = 0.08;
  g.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), bellyMat);
  belly.scale.set(1.75, 0.38, 0.7);
  belly.position.set(0.01, 0.055, 0.02);
  g.add(belly);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.14, 4), bodyMat);
  tail.rotation.z = Math.PI / 2;
  tail.position.set(-0.24, 0.08, 0);
  tail.scale.set(1, 1, 0.28);
  g.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.018), bellyMat);
  fin.position.set(0.0, 0.14, 0);
  g.add(fin);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), makeStd(0x16181a, 0.2, 0.1));
  eye.position.set(0.14, 0.095, 0.052);
  g.add(eye);
  return g;
}

function buildIngotModel(color: number, metalness: number, emissive = 0): THREE.Group {
  const g = new THREE.Group();
  const mat = makeStd(color, 0.24, metalness, emissive, emissive ? 0.15 : 0);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.09, 4), mat);
  base.rotation.y = Math.PI / 4;
  base.scale.set(1.65, 1.0, 0.82);
  base.position.y = 0.05;
  base.castShadow = true;
  g.add(base);
  const bevel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.022, 0.1), mat);
  bevel.position.y = 0.098;
  g.add(bevel);
  return g;
}

function buildOreChunk(rockColor: number, veinColor: number, emissive: number): THREE.Group {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), makeStd(rockColor, 0.92, 0.05));
  rock.scale.set(1.2, 0.88, 1.0);
  rock.position.y = 0.13;
  rock.castShadow = true;
  g.add(rock);
  const veinMat = makeStd(veinColor, 0.26, 0.88, emissive, 0.22);
  const offsets: [number, number, number][] = [
    [0.09, 0.18, 0.06],
    [-0.08, 0.14, 0.09],
    [0.02, 0.23, -0.06],
    [-0.04, 0.09, -0.11],
  ];
  for (const [x, y, z] of offsets) {
    const nugget = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), veinMat);
    nugget.position.set(x, y, z);
    nugget.rotation.set(x * 7, y * 5, z * 9);
    g.add(nugget);
  }
  return g;
}

function buildCannibalLimb(isLeg: boolean, cooked: boolean): THREE.Group {
  const g = new THREE.Group();
  const skinMat = makeStd(cooked ? 0x6b3a29 : 0xc6a394, cooked ? 0.62 : 0.48, 0.03);
  const boneMat = makeStd(0xe4ddce, 0.62, 0.02);
  const meatMat = makeStd(cooked ? 0x4c2419 : 0x8d262b, cooked ? 0.72 : 0.35, 0.03);
  const len = isLeg ? 0.38 : 0.31;
  const r = isLeg ? 0.064 : 0.048;

  const main = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 0.76, len, 8), skinMat);
  main.rotation.z = Math.PI / 2;
  main.position.y = r + 0.02;
  main.castShadow = true;
  g.add(main);

  // Exposed bone stump at shoulder/hip
  const boneStump = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.34, r * 0.34, 0.12, 7), boneMat);
  boneStump.rotation.z = Math.PI / 2;
  boneStump.position.set(-len * 0.54, r + 0.02, 0);
  g.add(boneStump);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.03, r * 1.4, r * 1.4), meatMat);
  cap.position.set(-len * 0.48, r + 0.02, 0);
  g.add(cap);

  // Hand or Foot silhouette
  if (isLeg) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.13), skinMat);
    foot.position.set(len * 0.52, r - 0.01, 0.03);
    g.add(foot);
  } else {
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.038, 0.085), skinMat);
    palm.position.set(len * 0.53, r + 0.02, 0);
    g.add(palm);
    for (let i = -1; i <= 1; i++) {
      const finger = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.016, 0.016), skinMat);
      finger.position.set(len * 0.595, r + 0.02, i * 0.024);
      g.add(finger);
    }
  }
  return g;
}

function buildCannibalSkull(): THREE.Group {
  const g = new THREE.Group();
  const boneMat = makeStd(0xe6e0cf, 0.65, 0.03);
  const darkMat = makeStd(0x1b1918, 0.9, 0.02);
  const glowMat = makeStd(0x52d6ff, 0.2, 0.1, 0x26b2e8, 0.65);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 9), boneMat);
  cranium.scale.set(0.95, 1.05, 1.05);
  cranium.position.y = 0.15;
  cranium.castShadow = true;
  g.add(cranium);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.075, 0.11), boneMat);
  jaw.position.set(0, 0.07, 0.045);
  g.add(jaw);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), darkMat);
  eyeL.position.set(-0.044, 0.145, 0.105);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.044;
  g.add(eyeL, eyeR);

  const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.012, 5, 4), glowMat);
  pupilL.position.set(-0.044, 0.145, 0.126);
  const pupilR = pupilL.clone();
  pupilR.position.x = 0.044;
  g.add(pupilL, pupilR);

  // Subtle carved tribal stripe
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.09, 0.012), glowMat);
  mark.position.set(0, 0.21, 0.112);
  g.add(mark);
  return g;
}

export function buildLightningWandModel(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = makeStd(0x3a2a24, 0.82, 0.08);
  const goldMat = makeStd(0xeec043, 0.2, 0.92, 0x996d08, 0.15);
  const coreMat = makeStd(0x7be8ff, 0.08, 0.15, 0x2cd2ff, 1.8);
  const haloMat = makeStd(0xbaf5ff, 0.12, 0.1, 0x52dcff, 1.2);

  // Tapered carved wand handle
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.016, 0.62, 8), woodMat);
  shaft.position.y = 0.31;
  shaft.castShadow = true;
  g.add(shaft);

  // Gold collars & pommel
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), goldMat);
  pommel.position.y = 0.01;
  g.add(pommel);
  for (const hy of [0.16, 0.42, 0.56]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 6, 12), goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = hy;
    g.add(band);
  }

  // Twin curved gold prongs framing the storm crystal
  const prongL = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 6, 12, Math.PI * 1.15), goldMat);
  prongL.position.set(0, 0.66, 0);
  prongL.rotation.z = Math.PI * 0.42;
  g.add(prongL);

  const prongR = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 6, 12, Math.PI * 1.15), goldMat);
  prongR.position.set(0, 0.66, 0);
  prongR.rotation.y = Math.PI;
  prongR.rotation.z = Math.PI * 0.42;
  g.add(prongR);

  // Levitating glowing lightning crystal
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), coreMat);
  crystal.position.y = 0.675;
  crystal.scale.set(0.85, 1.35, 0.85);
  crystal.name = 'WandCrystal';
  g.add(crystal);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.006, 6, 16), haloMat);
  ring.position.y = 0.675;
  ring.rotation.x = Math.PI * 0.35;
  ring.name = 'WandRing';
  g.add(ring);

  return g;
}

function buildToolVariant(headColor: number, metalness: number, kind: 'axe' | 'pickaxe' | 'hoe'): THREE.Group {
  const g = new THREE.Group();
  const handleMat = makeStd(0x6e4f32, 0.84, 0.02);
  const headMat = makeStd(headColor, metalness > 0.5 ? 0.24 : 0.72, metalness);
  const lashMat = makeStd(0x9a7d50, 0.9, 0.01);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.66, 8), handleMat);
  handle.position.y = 0.33;
  handle.castShadow = true;
  g.add(handle);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.08, 8), lashMat);
  collar.position.y = 0.58;
  g.add(collar);

  if (kind === 'axe') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.038), headMat);
    blade.position.set(0.09, 0.59, 0);
    g.add(blade);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.17, 0.02), makeStd(headColor, 0.18, metalness));
    edge.position.set(0.2, 0.59, 0);
    g.add(edge);
  } else if (kind === 'pickaxe') {
    const archL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.048, 0.045), headMat);
    archL.position.set(0.11, 0.59, 0);
    archL.rotation.z = -0.22;
    const archR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.048, 0.045), headMat);
    archR.position.set(-0.11, 0.59, 0);
    archR.rotation.z = 0.22;
    g.add(archL, archR);
  } else {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.045), headMat);
    arm.position.set(0.09, 0.61, 0);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.085), headMat);
    lip.position.set(0.2, 0.555, 0);
    g.add(arm, lip);
  }
  return g;
}

function buildArmorPieceModel(slot: 'head' | 'chest' | 'legs' | 'feet', color: number, trim: number, metalness: number): THREE.Group {
  const g = new THREE.Group();
  const mainMat = makeStd(color, metalness > 0.4 ? 0.26 : 0.78, metalness);
  const trimMat = makeStd(trim, metalness > 0.4 ? 0.35 : 0.85, metalness * 0.7);
  if (slot === 'head') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), mainMat);
    dome.position.y = 0.11;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 6, 14), trimMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.1;
    g.add(dome, band);
  } else if (slot === 'chest') {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.14), mainMat);
    torso.position.y = 0.17;
    const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.16), trimMat);
    pauldronL.position.set(-0.18, 0.26, 0);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.18;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.045, 0.155), trimMat);
    belt.position.y = 0.06;
    g.add(torso, pauldronL, pauldronR, belt);
  } else if (slot === 'legs') {
    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.14), trimMat);
    waist.position.y = 0.28;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.25, 0.13), mainMat);
    legL.position.set(-0.075, 0.13, 0);
    const legR = legL.clone();
    legR.position.x = 0.075;
    g.add(waist, legL, legR);
  } else {
    for (const sx of [-0.085, 0.085]) {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.11), mainMat);
      shaft.position.set(sx, 0.1, -0.02);
      const toe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.075, 0.17), trimMat);
      toe.position.set(sx, 0.045, 0.035);
      g.add(shaft, toe);
    }
  }
  return g;
}

/**
 * Shared canonical 3D model for every dropped animal loot, cave drop, ore, armor piece,
 * and weapon so the exact same object appears on the ground AND in the player's hands.
 */
export function createCanonicalItemModel(itemId: ItemId): THREE.Group {
  switch (itemId) {
    // === UNIQUE ANIMAL MEATS (raw & cooked) ===
    case 'raw_beef':
      return buildMeatCut(0xb52b34, 0xf2dfd3, 0xeae4d3, 1.15, 1.1, 1.1, false, false);
    case 'cooked_beef':
      return buildMeatCut(0x6b3520, 0xc2936b, 0xd8cdb8, 1.15, 1.1, 1.1, false, true);
    case 'raw_mutton':
      return buildMeatCut(0xd45b68, 0xf5e8e2, 0xede6d8, 0.92, 0.95, 0.92, true, false);
    case 'cooked_mutton':
      return buildMeatCut(0x82442c, 0xc99c79, 0xd9cfc0, 0.92, 0.95, 0.92, true, true);
    case 'raw_venison':
      return buildMeatCut(0x941e2e, 0xe6cbc6, 0xebe4d4, 1.05, 1.0, 0.88, true, false);
    case 'cooked_venison':
      return buildMeatCut(0x5e2a1a, 0xa87654, 0xd4c9b8, 1.05, 1.0, 0.88, true, true);
    case 'raw_rabbit':
      return buildMeatCut(0xe2958c, 0xfaf0ec, 0xf0eadb, 0.72, 0.78, 0.72, true, false);
    case 'cooked_rabbit':
      return buildMeatCut(0xb87042, 0xe3b892, 0xd9cfbc, 0.72, 0.78, 0.72, true, true);
    case 'raw_wolf_meat':
      return buildMeatCut(0x822630, 0xd1b3ac, 0xe0d8c6, 0.96, 0.96, 0.96, false, false);
    case 'cooked_wolf_meat':
      return buildMeatCut(0x52261c, 0x8f624c, 0xcabfaa, 0.96, 0.96, 0.96, false, true);
    case 'raw_bear_meat':
      return buildMeatCut(0x6e1e23, 0xe0c4b8, 0xdbd3c2, 1.38, 1.28, 1.22, true, false);
    case 'cooked_bear_meat':
      return buildMeatCut(0x4f2114, 0xb07c56, 0xd1c5b2, 1.38, 1.28, 1.22, true, true);
    case 'raw_meat':
      return buildMeatCut(0xbc3c44, 0xf0ddd2, 0xebe4d2, 1.0, 1.0, 1.0, true, false);
    case 'cooked_meat':
      return buildMeatCut(0x753c24, 0xc29269, 0xd8cdb8, 1.0, 1.0, 1.0, true, true);
    case 'raw_fish':
      return buildFishModel(false);
    case 'cooked_fish':
      return buildFishModel(true);

    // === ANIMAL BY-PRODUCTS ===
    case 'wool': {
      const g = new THREE.Group();
      const woolMat = makeStd(0xf2efe6, 0.98, 0.0);
      const puffs: [number, number, number, number][] = [
        [0, 0.13, 0, 0.13],
        [0.09, 0.11, 0.04, 0.09],
        [-0.09, 0.12, 0.02, 0.095],
        [0.02, 0.11, -0.09, 0.09],
        [0.0, 0.18, -0.02, 0.085],
      ];
      for (const [x, y, z, r] of puffs) {
        const p = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), woolMat);
        p.position.set(x, y, z);
        p.castShadow = true;
        g.add(p);
      }
      const twine = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 5, 12), makeStd(0x8a6d43, 0.92, 0.02));
      twine.position.y = 0.12;
      twine.rotation.x = Math.PI / 2;
      g.add(twine);
      return g;
    }
    case 'milk_bucket': {
      const g = new THREE.Group();
      const metal = makeStd(0x9aa4ad, 0.34, 0.78);
      const wood = makeStd(0x7b5636, 0.85, 0.05);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.095, 0.22, 10), wood);
      body.position.y = 0.11;
      body.castShadow = true;
      const hoopA = new THREE.Mesh(new THREE.TorusGeometry(0.114, 0.01, 5, 12), metal);
      hoopA.rotation.x = Math.PI / 2;
      hoopA.position.y = 0.16;
      const hoopB = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.01, 5, 12), metal);
      hoopB.rotation.x = Math.PI / 2;
      hoopB.position.y = 0.055;
      const milk = new THREE.Mesh(new THREE.CircleGeometry(0.108, 10), makeStd(0xfaf8f0, 0.18, 0.05));
      milk.rotation.x = -Math.PI / 2;
      milk.position.y = 0.205;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.008, 5, 12, Math.PI), metal);
      handle.position.y = 0.2;
      g.add(body, hoopA, hoopB, milk, handle);
      return g;
    }
    case 'animal_hide': {
      const g = new THREE.Group();
      const hideMat = makeStd(0x8a5e3c, 0.92, 0.02);
      const rimMat = makeStd(0xc8ad89, 0.96, 0.0);
      const pelt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.028, 0.26), hideMat);
      pelt.position.y = 0.025;
      pelt.rotation.y = 0.15;
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.26, 8), hideMat);
      roll.rotation.x = Math.PI / 2;
      roll.position.set(0.08, 0.06, 0);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.015, 0.05), rimMat);
      edge.position.set(-0.08, 0.022, 0.11);
      g.add(pelt, roll, edge);
      return g;
    }
    case 'bone': {
      const g = new THREE.Group();
      const bMat = makeStd(0xe8e2d3, 0.62, 0.02);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.34, 8), bMat);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.y = 0.05;
      g.add(shaft);
      for (const sx of [-0.16, 0.16]) {
        for (const sz of [-0.028, 0.028]) {
          const k = new THREE.Mesh(new THREE.SphereGeometry(0.036, 7, 6), bMat);
          k.position.set(sx, 0.05, sz);
          g.add(k);
        }
      }
      return g;
    }
    case 'feathers': {
      const g = new THREE.Group();
      const qMat = makeStd(0xede9dc, 0.6, 0.02);
      const tipMat = makeStd(0x6b6052, 0.85, 0.02);
      for (let i = 0; i < 3; i++) {
        const vane = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.062), i === 0 ? tipMat : qMat);
        vane.position.set((i - 1) * 0.03, 0.03 + i * 0.014, (i - 1) * 0.035);
        vane.rotation.y = (i - 1) * 0.45;
        g.add(vane);
      }
      return g;
    }

    // === ORES & INGOTS ===
    case 'iron_ore':
      return buildOreChunk(0x5a5d61, 0xc29e88, 0x3b2a20);
    case 'gold_ore':
      return buildOreChunk(0x4c4e54, 0xf2c541, 0x996d08);
    case 'iron_ingot':
      return buildIngotModel(0xb4bec8, 0.86);
    case 'gold_ingot':
      return buildIngotModel(0xf4c43f, 0.94, 0x875f06);

    // === CANNIBAL DROPS & BOSS WEAPON ===
    case 'cannibal_arm':
      return buildCannibalLimb(false, false);
    case 'cooked_cannibal_arm':
      return buildCannibalLimb(false, true);
    case 'cannibal_leg':
      return buildCannibalLimb(true, false);
    case 'cooked_cannibal_leg':
      return buildCannibalLimb(true, true);
    case 'cannibal_skull':
      return buildCannibalSkull();
    case 'skull_club': {
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.68, 8), makeStd(0x5c422c, 0.86, 0.02));
      shaft.position.y = 0.34;
      const skull = buildCannibalSkull();
      skull.position.y = 0.61;
      skull.scale.setScalar(1.02);
      g.add(shaft, skull);
      return g;
    }
    case 'spirit_charm': {
      const g = new THREE.Group();
      const gold = makeStd(0xf0c240, 0.22, 0.92, 0x916707, 0.2);
      const gem = makeStd(0x63e8ff, 0.08, 0.12, 0x20c8ff, 1.4);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 16), gold);
      ring.position.y = 0.14;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), gem);
      core.position.y = 0.14;
      g.add(ring, core);
      return g;
    }
    case 'lightning_wand':
      return buildLightningWandModel();
    case 'fire_staff':
      return buildFireStaffModel();

    // === IRON & GOLD TOOLS ===
    case 'iron_pickaxe':
      return buildToolVariant(0xaab6c2, 0.88, 'pickaxe');
    case 'gold_axe':
      return buildToolVariant(0xf2c541, 0.94, 'axe');
    case 'gold_pickaxe':
      return buildToolVariant(0xf2c541, 0.94, 'pickaxe');
    case 'gold_hoe':
      return buildToolVariant(0xf2c541, 0.94, 'hoe');

    // === ARMOR SETS ===
    case 'leather_helmet':
      return buildArmorPieceModel('head', 0x8a5b36, 0x52341c, 0.06);
    case 'leather_chestplate':
      return buildArmorPieceModel('chest', 0x8a5b36, 0x52341c, 0.06);
    case 'leather_leggings':
      return buildArmorPieceModel('legs', 0x8a5b36, 0x52341c, 0.06);
    case 'leather_boots':
      return buildArmorPieceModel('feet', 0x8a5b36, 0x52341c, 0.06);
    case 'iron_helmet':
      return buildArmorPieceModel('head', 0xa5b0ba, 0x606d7a, 0.88);
    case 'iron_chestplate':
      return buildArmorPieceModel('chest', 0xa5b0ba, 0x606d7a, 0.88);
    case 'iron_leggings':
      return buildArmorPieceModel('legs', 0xa5b0ba, 0x606d7a, 0.88);
    case 'iron_boots':
      return buildArmorPieceModel('feet', 0xa5b0ba, 0x606d7a, 0.88);
    case 'gold_helmet':
      return buildArmorPieceModel('head', 0xf0c240, 0xaa7d14, 0.94);
    case 'gold_chestplate':
      return buildArmorPieceModel('chest', 0xf0c240, 0xaa7d14, 0.94);
    case 'gold_leggings':
      return buildArmorPieceModel('legs', 0xf0c240, 0xaa7d14, 0.94);
    case 'gold_boots':
      return buildArmorPieceModel('feet', 0xf0c240, 0xaa7d14, 0.94);

    // === COMMON RESOURCES & FARM ITEMS ===
    case 'fiber': {
      const g = new THREE.Group();
      const mat = makeStd(0xb5b86c, 0.9, 0.0);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.24, 0.015), mat);
        blade.position.set((i - 1.5) * 0.035, 0.1, (i % 2) * 0.02);
        blade.rotation.z = (i - 1.5) * 0.22;
        g.add(blade);
      }
      return g;
    }
    case 'rope': {
      const g = new THREE.Group();
      const rMat = makeStd(0xc9b078, 0.92, 0.0);
      for (let i = 0; i < 2; i++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 7, 14), rMat);
        coil.rotation.x = Math.PI / 2;
        coil.position.y = 0.035 + i * 0.042;
        g.add(coil);
      }
      return g;
    }
    case 'cloth': {
      const g = new THREE.Group();
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.18), makeStd(0xe8e2d2, 0.95, 0.0));
      c.position.y = 0.035;
      g.add(c);
      return g;
    }
    case 'wheat': {
      const g = new THREE.Group();
      const wMat = makeStd(0xe0b94b, 0.88, 0.02);
      const sheaf = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.34, 7), wMat);
      sheaf.rotation.z = Math.PI / 2;
      sheaf.position.y = 0.08;
      g.add(sheaf);
      return g;
    }
    case 'apple': {
      const g = new THREE.Group();
      const a = new THREE.Mesh(new THREE.SphereGeometry(0.095, 9, 8), makeStd(0xc92c34, 0.38, 0.04));
      a.position.y = 0.095;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.06, 5), makeStd(0x52391f, 0.9, 0.0));
      stem.position.y = 0.2;
      g.add(a, stem);
      return g;
    }
    case 'turtle_shell': {
      const g = new THREE.Group();
      const shellMat = makeStd(0x4c6f3e, 0.72, 0.06);
      const scuteMat = makeStd(0x355029, 0.68, 0.08);
      const rimMat = makeStd(0xb5a67c, 0.78, 0.04);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
        shellMat,
      );
      dome.scale.set(1.05, 0.68, 1.25);
      dome.position.y = 0.03;
      dome.castShadow = true;
      g.add(dome);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.022, 6, 14), rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.scale.set(1.04, 1.24, 1);
      rim.position.y = 0.038;
      g.add(rim);
      const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.165, 0.024, 12), rimMat);
      belly.scale.set(1.02, 1, 1.22);
      belly.position.y = 0.025;
      g.add(belly);
      // Decorative scute plates along dorsal ridge
      for (const sz of [-0.1, 0, 0.1]) {
        const scute = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.085), scuteMat);
        scute.position.set(0, sz === 0 ? 0.162 : 0.145, sz);
        scute.rotation.x = sz * 1.4;
        g.add(scute);
      }
      return g;
    }
    default: {
      // Compact faceted pouch fallback colored by caller if not explicitly modeled
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.16), makeStd(0x8a7558, 0.84, 0.04));
      base.position.y = 0.075;
      g.add(base);
      return g;
    }
  }
}

export const ITEMS_WITH_CANONICAL_MODEL: ReadonlySet<ItemId> = new Set<ItemId>([
  'raw_beef', 'cooked_beef',
  'raw_mutton', 'cooked_mutton',
  'raw_venison', 'cooked_venison',
  'raw_rabbit', 'cooked_rabbit',
  'raw_wolf_meat', 'cooked_wolf_meat',
  'raw_bear_meat', 'cooked_bear_meat',
  'raw_meat', 'cooked_meat',
  'raw_fish', 'cooked_fish',
  'wool', 'milk_bucket', 'animal_hide', 'bone', 'feathers',
  'iron_ore', 'gold_ore', 'iron_ingot', 'gold_ingot',
  'cannibal_arm', 'cooked_cannibal_arm',
  'cannibal_leg', 'cooked_cannibal_leg',
  'cannibal_skull', 'skull_club', 'spirit_charm', 'lightning_wand', 'fire_staff',
  'iron_pickaxe', 'gold_axe', 'gold_pickaxe', 'gold_hoe',
  'leather_helmet', 'leather_chestplate', 'leather_leggings', 'leather_boots',
  'iron_helmet', 'iron_chestplate', 'iron_leggings', 'iron_boots',
  'gold_helmet', 'gold_chestplate', 'gold_leggings', 'gold_boots',
  'fiber', 'rope', 'cloth', 'wheat', 'apple', 'turtle_shell',
]);
