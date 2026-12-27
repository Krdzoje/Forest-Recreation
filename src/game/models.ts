import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export interface CampfireVisual {
  group: THREE.Group;
  light: THREE.PointLight;
  flameOuter: THREE.Mesh;
  flameInner: THREE.Mesh;
  emberMat: THREE.MeshStandardMaterial;
  halo: THREE.Sprite;
  sparks: THREE.Points;
  smoke: THREE.Sprite[];
  sparkBaseOffsets: Float32Array;
}

export function createWoodPickupMesh(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.pineBarkColor,
    normalMap: textures.pineBarkNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.92,
    metalness: 0.02,
    color: 0xa6876a,
  });
  const endMat = new THREE.MeshStandardMaterial({
    color: 0xc29c6e,
    roughness: 0.82,
    metalness: 0.0,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0x8f754d,
    roughness: 0.96,
  });

  const configs = [
    { x: -0.14, y: 0.09, z: 0.0, ry: 0.14, len: 1.08, r: 0.088 },
    { x: 0.13, y: 0.085, z: 0.06, ry: -0.18, len: 0.94, r: 0.078 },
    { x: -0.01, y: 0.21, z: -0.02, ry: 0.05, len: 1.02, r: 0.08 },
  ];

  for (const c of configs) {
    const logGeo = new THREE.CylinderGeometry(c.r * 0.86, c.r, c.len, 9);
    logGeo.rotateZ(Math.PI / 2);
    const log = new THREE.Mesh(logGeo, [barkMat, endMat, endMat]);
    log.position.set(c.x, c.y, c.z);
    log.rotation.y = c.ry;
    log.castShadow = true;
    log.receiveShadow = true;
    group.add(log);
  }

  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.02, 6, 12), ropeMat);
  tie.rotation.y = Math.PI / 2;
  tie.position.set(0, 0.13, 0.01);
  group.add(tie);

  return group;
}

export function createStonePickupMesh(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.rockColor,
    normalMap: textures.rockNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.86,
    metalness: 0.06,
    color: 0xa4a9a2,
  });
  const paleStoneMat = new THREE.MeshStandardMaterial({
    map: textures.rockColor,
    normalMap: textures.rockNormal,
    roughness: 0.72,
    metalness: 0.08,
    color: 0xbec0b6,
  });

  const s1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), stoneMat);
  s1.scale.set(1.18, 0.68, 0.96);
  s1.position.set(-0.14, 0.16, 0.04);
  s1.rotation.set(0.3, 0.8, 0.1);
  s1.castShadow = true;
  s1.receiveShadow = true;
  group.add(s1);

  const s2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.21, 1), paleStoneMat);
  s2.scale.set(1.04, 0.65, 1.12);
  s2.position.set(0.22, 0.12, -0.06);
  s2.rotation.set(0.9, 0.2, 0.5);
  s2.castShadow = true;
  s2.receiveShadow = true;
  group.add(s2);

  const s3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 1), stoneMat);
  s3.scale.set(1.2, 0.58, 0.9);
  s3.position.set(0.05, 0.09, 0.24);
  s3.castShadow = true;
  group.add(s3);

  return group;
}

export function createBerryBushMesh(
  textures: ProceduralTextureSet,
  berryHex = 0xc82a3c,
  emissiveHex = 0x3f0810,
): { group: THREE.Group; berries: THREE.Group } {
  const group = new THREE.Group();
  const twigMat = new THREE.MeshStandardMaterial({
    map: textures.pineBarkColor,
    roughness: 0.95,
    color: 0x5c4734,
  });
  const cardMat = new THREE.MeshStandardMaterial({
    map: textures.deciduousLeafCard,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.8,
    metalness: 0.0,
    color: 0x5b7f47,
  });
  const berryMat = new THREE.MeshStandardMaterial({
    color: berryHex,
    emissive: emissiveHex,
    emissiveIntensity: 0.42,
    roughness: 0.28,
    metalness: 0.05,
  });

  // Inner woody stems
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.3;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.65, 5), twigMat);
    stem.position.set(Math.cos(a) * 0.14, 0.28, Math.sin(a) * 0.14);
    stem.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
    group.add(stem);
  }

  // Layered crossed airy leaf spray cards
  const planeGeo = new THREE.PlaneGeometry(0.95, 0.88);
  planeGeo.translate(0, 0.4, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const card = new THREE.Mesh(planeGeo, cardMat);
    card.position.set(Math.cos(a) * 0.16, 0.02, Math.sin(a) * 0.16);
    card.rotation.set((i % 2 === 0 ? 0.25 : -0.18), a, (i % 3 === 0 ? 0.12 : -0.12));
    card.castShadow = false;
    card.receiveShadow = true;
    group.add(card);
  }

  const berries = new THREE.Group();
  const berryPositions = [
    [-0.36, 0.45, 0.32], [-0.26, 0.56, 0.36], [-0.4, 0.36, 0.26],
    [0.24, 0.55, 0.34], [0.35, 0.48, 0.28], [0.18, 0.42, 0.38],
    [0.42, 0.44, -0.05], [0.34, 0.58, -0.14], [0.44, 0.34, -0.18],
    [-0.12, 0.72, 0.2], [-0.02, 0.68, 0.26], [-0.22, 0.64, 0.15],
    [-0.28, 0.45, -0.34], [-0.14, 0.54, -0.38], [0.16, 0.49, -0.36],
  ];
  const berryGeo = new THREE.SphereGeometry(0.056, 8, 6);
  for (const [bx, by, bz] of berryPositions) {
    const b = new THREE.Mesh(berryGeo, berryMat);
    b.position.set(bx, by, bz);
    berries.add(b);
  }
  group.add(berries);

  return { group, berries };
}

export function createFallenLogMesh(textures: ProceduralTextureSet, length = 4.6, radius = 0.38): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.pineBarkColor,
    normalMap: textures.pineBarkNormal,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 0.94,
    color: 0x866d56,
  });
  const endMat = new THREE.MeshStandardMaterial({
    color: 0x9b7a52,
    roughness: 0.88,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x456632,
    roughness: 0.96,
  });

  const mainGeo = new THREE.CylinderGeometry(radius * 0.84, radius, length, 11);
  mainGeo.rotateZ(Math.PI / 2);
  const main = new THREE.Mesh(mainGeo, [barkMat, endMat, endMat]);
  main.position.y = radius * 0.72;
  main.castShadow = true;
  main.receiveShadow = true;
  group.add(main);

  // Broken branch stubs
  const stub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.18, radius * 0.32, 0.95, 7), barkMat);
  stub.position.set(length * 0.16, radius * 1.15, 0.26);
  stub.rotation.set(0.65, 0.2, -0.45);
  stub.castShadow = true;
  group.add(stub);

  const stub2 = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.12, radius * 0.22, 0.65, 6), barkMat);
  stub2.position.set(-length * 0.28, radius * 0.98, -0.22);
  stub2.rotation.set(-0.55, -0.1, 0.48);
  group.add(stub2);

  // Velvet moss blanket strip
  const moss = new THREE.Mesh(new THREE.CapsuleGeometry(radius * 0.4, length * 0.5, 4, 8), mossMat);
  moss.rotation.z = Math.PI / 2;
  moss.position.set(-length * 0.08, radius * 1.24, -0.02);
  moss.scale.set(0.55, 1, 0.92);
  group.add(moss);

  return group;
}

export function createCampfireMesh(textures: ProceduralTextureSet, isPreview = false): CampfireVisual {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.rockColor,
    normalMap: textures.rockNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.9,
    metalness: 0.05,
    color: 0x6f726c,
  });
  const logMat = new THREE.MeshStandardMaterial({
    map: textures.pineBarkColor,
    normalMap: textures.pineBarkNormal,
    color: 0x3b281c,
    roughness: 0.95,
  });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0x22120d,
    emissive: 0xff5a12,
    emissiveIntensity: isPreview ? 0.4 : 2.1,
    roughness: 0.85,
  });

  // Ring of 9 river stones
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + (i % 2) * 0.04, 1), stoneMat);
    stone.position.set(Math.cos(a) * 0.64, 0.1, Math.sin(a) * 0.64);
    stone.scale.set(1.12, 0.72, 0.95);
    stone.rotation.set(i * 0.4, a, i * 0.3);
    stone.castShadow = !isPreview;
    stone.receiveShadow = true;
    group.add(stone);
  }

  const bed = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, 0.09, 14), emberMat);
  bed.position.y = 0.045;
  group.add(bed);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.068, 0.82, 8), logMat);
    log.position.set(Math.cos(a) * 0.22, 0.22, Math.sin(a) * 0.22);
    log.rotation.z = Math.cos(a) * 0.82;
    log.rotation.x = Math.sin(a) * 0.82;
    log.castShadow = !isPreview;
    group.add(log);
  }

  const flameOuterGeo = new THREE.ConeGeometry(0.3, 0.82, 8);
  flameOuterGeo.translate(0, 0.41, 0);
  const flameOuter = new THREE.Mesh(
    flameOuterGeo,
    new THREE.MeshBasicMaterial({
      color: 0xff6b1a,
      transparent: true,
      opacity: isPreview ? 0.5 : 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  flameOuter.position.y = 0.14;
  group.add(flameOuter);

  const flameInnerGeo = new THREE.ConeGeometry(0.16, 0.52, 7);
  flameInnerGeo.translate(0, 0.26, 0);
  const flameInner = new THREE.Mesh(
    flameInnerGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffe48b,
      transparent: true,
      opacity: isPreview ? 0.5 : 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  flameInner.position.y = 0.16;
  group.add(flameInner);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowSprite,
      color: 0xff9a44,
      transparent: true,
      opacity: isPreview ? 0 : 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  halo.position.y = 0.6;
  halo.scale.set(2.9, 2.9, 1);
  group.add(halo);

  // Subtle rising wood smoke wisps
  const smoke: THREE.Sprite[] = [];
  if (!isPreview) {
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: textures.mistSprite,
          color: 0xbec6c0,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        }),
      );
      s.position.set(0, 1.2 + i * 0.95, 0);
      s.scale.set(1.2 + i * 0.45, 1.2 + i * 0.45, 1);
      group.add(s);
      smoke.push(s);
    }
  }

  const sparkCount = 22;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkBaseOffsets = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.25;
    sparkBaseOffsets[i * 3] = Math.cos(a) * r;
    sparkBaseOffsets[i * 3 + 1] = Math.random() * 2.1;
    sparkBaseOffsets[i * 3 + 2] = Math.sin(a) * r;
    sparkPos[i * 3] = sparkBaseOffsets[i * 3];
    sparkPos[i * 3 + 1] = 0.3 + sparkBaseOffsets[i * 3 + 1];
    sparkPos[i * 3 + 2] = sparkBaseOffsets[i * 3 + 2];
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({
      color: 0xffc670,
      size: 0.085,
      transparent: true,
      opacity: isPreview ? 0 : 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(sparks);

  const light = new THREE.PointLight(0xff8c3a, isPreview ? 0 : 28, 28, 1.4);
  light.position.set(0, 1.2, 0);
  light.castShadow = false;
  group.add(light);

  return { group, light, flameOuter, flameInner, emberMat, halo, sparks, smoke, sparkBaseOffsets };
}

/** Upgraded weathered log-cabin lean-to shelter inspired by IMG_1450. */
export function createShelterMesh(textures: ProceduralTextureSet, isPreview = false): THREE.Group {
  const group = new THREE.Group();

  const logMat = new THREE.MeshStandardMaterial({
    map: textures.pineBarkColor,
    normalMap: textures.pineBarkNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.92,
    color: 0x6f5a46,
  });
  const plankMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankColor,
    normalMap: textures.woodPlankNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.82,
    metalness: 0.02,
    color: 0xa4886b,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x415e31,
    roughness: 0.96,
  });
  const bedMat = new THREE.MeshStandardMaterial({
    color: 0x3b5834,
    roughness: 0.96,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x262a28,
    roughness: 0.42,
    metalness: 0.72,
  });

  // 4 sturdy peeled corner log posts with slight overhang notches
  const backPostGeo = new THREE.CylinderGeometry(0.115, 0.145, 1.75, 9);
  const frontPostGeo = new THREE.CylinderGeometry(0.115, 0.145, 2.48, 9);

  const bl = new THREE.Mesh(backPostGeo, logMat);
  bl.position.set(-1.58, 0.86, -1.25);
  const br = new THREE.Mesh(backPostGeo, logMat);
  br.position.set(1.58, 0.86, -1.25);
  const fl = new THREE.Mesh(frontPostGeo, logMat);
  fl.position.set(-1.58, 1.22, 1.22);
  const fr = new THREE.Mesh(frontPostGeo, logMat);
  fr.position.set(1.58, 1.22, 1.22);
  group.add(bl, br, fl, fr);

  // Horizontal ridge beams with overhanging log tails
  const beamGeo = new THREE.CylinderGeometry(0.095, 0.105, 4.05, 9);
  beamGeo.rotateZ(Math.PI / 2);
  const frontBeam = new THREE.Mesh(beamGeo, logMat);
  frontBeam.position.set(0, 2.34, 1.22);
  const backBeam = new THREE.Mesh(beamGeo, logMat);
  backBeam.position.set(0, 1.6, -1.25);
  group.add(frontBeam, backBeam);

  // Stacked log-cabin courses on back wall (authentic notched silhouette!)
  const backLogGeo = new THREE.CylinderGeometry(0.095, 0.102, 3.62, 8);
  backLogGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    const l = new THREE.Mesh(backLogGeo, logMat);
    l.position.set(0, 0.2 + i * 0.19, -1.25);
    group.add(l);
  }

  // Stacked log windbreak side walls
  const sideLogGeo = new THREE.CylinderGeometry(0.09, 0.096, 2.75, 8);
  sideLogGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    const y = 0.29 + i * 0.19;
    const sl = new THREE.Mesh(sideLogGeo, logMat);
    sl.position.set(-1.58, y, -0.02);
    const sr = new THREE.Mesh(sideLogGeo, logMat);
    sr.position.set(1.58, y, -0.02);
    group.add(sl, sr);
  }

  // Exposed diagonal timber rafters beneath roof
  const roofSlope = Math.atan2(2.34 - 1.6, 2.47);
  const rafterGeo = new THREE.CylinderGeometry(0.068, 0.075, 3.35, 7);
  rafterGeo.rotateX(Math.PI / 2);
  for (let i = -2; i <= 2; i++) {
    const r = new THREE.Mesh(rafterGeo, logMat);
    r.position.set(i * 0.82, 2.02, 0.02);
    r.rotation.x = roofSlope;
    group.add(r);
  }

  // Weathered timber roof planks
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.14, 3.45), plankMat);
  roof.position.set(0, 2.1, 0.02);
  roof.rotation.x = roofSlope;
  group.add(roof);

  // Moss clumps resting along roof eaves
  for (const mx of [-1.25, -0.15, 1.05]) {
    const moss = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.82, 4, 7), mossMat);
    moss.rotation.z = Math.PI / 2;
    moss.position.set(mx, 1.88, -1.05);
    moss.scale.set(0.55, 1, 0.9);
    group.add(moss);
  }

  // Raised plank deck & pine bough sleeping mat
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.14, 2.55), plankMat);
  deck.position.set(0, 0.07, -0.02);
  group.add(deck);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 1.12), bedMat);
  bed.position.set(-0.32, 0.19, -0.52);
  group.add(bed);

  // Iron hook & warm glowing hurricane lantern
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 10), ironMat);
  hook.position.set(1.08, 2.2, 1.24);
  group.add(hook);

  const lanternCap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.125, 0.06, 6), ironMat);
  lanternCap.position.set(1.08, 2.12, 1.24);
  const lanternGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.092, 0.22, 6),
    new THREE.MeshStandardMaterial({
      color: 0xffd596,
      emissive: 0xffa23e,
      emissiveIntensity: isPreview ? 0.35 : 1.5,
      roughness: 0.25,
    }),
  );
  lanternGlass.position.set(1.08, 2.0, 1.24);
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.05, 6), ironMat);
  lanternBase.position.set(1.08, 1.88, 1.24);
  group.add(lanternCap, lanternGlass, lanternBase);

  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && !isPreview) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return group;
}

/** Articulated weathered survivor forearm, sleeve cuff, palm & gripping fingers for first-person viewmodels. */
export function createFirstPersonHand(
  textures: ProceduralTextureSet,
  withSleeve = true,
  thumbUp = false,
): THREE.Group {
  const hand = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({
    map: textures.skinColor,
    normalMap: textures.skinNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0xe6c3a8,
    roughness: 0.72,
    metalness: 0.0,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d3e,
    roughness: 0.92,
  });
  const cuffMat = new THREE.MeshStandardMaterial({
    color: 0x2a362c,
    roughness: 0.95,
  });

  // Palm & knuckles
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.082, 0.056), skinMat);
  palm.position.set(0.012, 0, 0.016);
  hand.add(palm);

  // 4 curled fingers wrapping snugly around the handle/object
  for (let i = 0; i < 4; i++) {
    const fy = 0.028 - i * 0.019;
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.036, 4, 6), skinMat);
    finger.rotation.z = Math.PI / 2;
    finger.position.set(-0.02, fy, -0.014);
    const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.022, 4, 5), skinMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(-0.04, fy, 0.006);
    hand.add(finger, tip);
  }

  // Articulated thumb
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.042, 4, 6), skinMat);
  if (thumbUp) {
    thumb.position.set(-0.028, 0.046, 0.028);
    thumb.rotation.set(-0.28, 0.1, 0.45);
  } else {
    thumb.position.set(0.012, 0.044, -0.014);
    thumb.rotation.set(0.35, 0, 1.05);
  }
  hand.add(thumb);

  // Wrist & tapered forearm extending smoothly toward lower-right screen edge
  if (withSleeve) {
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.14, 10), skinMat);
    wrist.rotation.set(0.55, 0.18, -0.36);
    wrist.position.set(0.052, -0.048, 0.072);
    hand.add(wrist);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.055, 10), cuffMat);
    cuff.rotation.set(0.55, 0.18, -0.36);
    cuff.position.set(0.082, -0.09, 0.118);
    hand.add(cuff);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.068, 0.28, 10), sleeveMat);
    sleeve.rotation.set(0.55, 0.18, -0.36);
    sleeve.position.set(0.145, -0.175, 0.205);
    hand.add(sleeve);
  }

  return hand;
}

export interface SurvivalAxeMaterials {
  handleMat: THREE.Material;
  wrapMat: THREE.Material;
  headMat: THREE.Material;
  edgeMat: THREE.Material;
}

/**
 * Single canonical 3D survival axe model shared across first-person view, third-person
 * avatar, ground crash loot, dropped items, and inventory/hotbar studio icons.
 */
export function createSurvivalAxeModel(mats: SurvivalAxeMaterials): THREE.Group {
  const axe = new THREE.Group();

  // Ergonomic slightly curved hickory hatchet shaft
  const shaftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.28, 0.015),
    new THREE.Vector3(0, -0.08, -0.008),
    new THREE.Vector3(0, 0.15, 0.008),
    new THREE.Vector3(0, 0.34, 0.0),
  ]);
  const handle = new THREE.Mesh(
    new THREE.TubeGeometry(shaftCurve, 14, 0.024, 10, false),
    mats.handleMat,
  );
  handle.scale.set(0.76, 1.0, 1.24);
  axe.add(handle);

  // Flared carved wooden pommel swell at base of shaft
  const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.056, 0.072), mats.handleMat);
  pommel.position.set(0, -0.282, 0.026);
  pommel.rotation.x = 0.28;
  axe.add(pommel);

  // Ribbed dark leather grip wrap rings
  for (let i = 0; i < 5; i++) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.0265, 0.0062, 6, 12), mats.wrapMat);
    band.rotation.x = Math.PI / 2;
    band.scale.set(0.84, 1.24, 1.0);
    band.position.set(0, -0.205 + i * 0.03, 0.007 - i * 0.0028);
    axe.add(band);
  }

  // Sculpted forged steel hatchet head profile (ExtrudeGeometry)
  const headShape = new THREE.Shape();
  headShape.moveTo(0.044, 0.052);   // poll top
  headShape.lineTo(0.044, -0.05);   // poll bottom
  headShape.lineTo(-0.046, -0.054); // eye bottom
  headShape.quadraticCurveTo(-0.12, -0.076, -0.184, -0.124); // bearded lower cheek
  headShape.quadraticCurveTo(-0.214, -0.015, -0.194, 0.092); // curved cutting edge sweep
  headShape.quadraticCurveTo(-0.114, 0.062, -0.046, 0.052);  // upper cheek
  headShape.closePath();

  const headGeo = new THREE.ExtrudeGeometry(headShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.0085,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  headGeo.rotateY(-Math.PI / 2);
  headGeo.translate(0.02, 0.292, 0);
  const head = new THREE.Mesh(headGeo, mats.headMat);
  axe.add(head);

  // Wooden eye wedge protruding slightly from top of axe head
  const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.021, 0.02, 8), mats.handleMat);
  wedge.scale.set(0.75, 1.0, 1.25);
  wedge.position.set(0, 0.35, 0);
  axe.add(wedge);

  // Gleaming honed steel bevel edge strip aligned strictly along the forward curved blade
  const bevelCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.172, -0.183),
    new THREE.Vector3(0, 0.258, -0.209),
    new THREE.Vector3(0, 0.382, -0.195),
  ]);
  const blade = new THREE.Mesh(new THREE.TubeGeometry(bevelCurve, 12, 0.0085, 6, false), mats.edgeMat);
  blade.scale.set(0.5, 1.0, 1.16);
  axe.add(blade);

  // Brass lanyard eyelet at bottom of pommel swell
  const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0032, 6, 10), mats.edgeMat);
  eyelet.rotation.y = Math.PI / 2;
  eyelet.position.set(0, -0.292, 0.052);
  axe.add(eyelet);

  // Rawhide collar lashing below axe head
  const lash = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.033, 0.064, 10), mats.wrapMat);
  lash.scale.set(0.84, 1.0, 1.24);
  lash.position.set(0, 0.214, 0.004);
  axe.add(lash);

  return axe;
}

export function createFirstPersonAxe(textures: ProceduralTextureSet, withHand = true): THREE.Group {
  const axe = createSurvivalAxeModel({
    handleMat: new THREE.MeshStandardMaterial({
      map: textures.woodPlankColor,
      normalMap: textures.woodPlankNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.78,
      color: 0x9b7047,
    }),
    wrapMat: new THREE.MeshStandardMaterial({
      color: 0x3b2a1e,
      roughness: 0.92,
    }),
    headMat: new THREE.MeshStandardMaterial({
      map: textures.rockColor,
      normalMap: textures.rockNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: 0x4b5156,
      roughness: 0.42,
      metalness: 0.88,
    }),
    edgeMat: new THREE.MeshStandardMaterial({
      color: 0xd9e0e5,
      roughness: 0.14,
      metalness: 0.96,
    }),
  });

  if (withHand) {
    const hand = createFirstPersonHand(textures, true, false);
    hand.position.set(0.022, -0.145, 0.0);
    axe.add(hand);
  }

  return axe;
}

export function createFirstPersonIronAxe(textures: ProceduralTextureSet, withHand = true): THREE.Group {
  const axe = createSurvivalAxeModel({
    handleMat: new THREE.MeshStandardMaterial({
      map: textures.woodPlankColor,
      normalMap: textures.woodPlankNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.72,
      color: 0x5c3e26,
    }),
    wrapMat: new THREE.MeshStandardMaterial({
      color: 0x261a12,
      roughness: 0.9,
    }),
    headMat: new THREE.MeshStandardMaterial({
      color: 0x363d44,
      roughness: 0.28,
      metalness: 0.92,
    }),
    edgeMat: new THREE.MeshStandardMaterial({
      color: 0xeff4f7,
      roughness: 0.12,
      metalness: 0.98,
    }),
  });
  axe.scale.setScalar(1.06);

  if (withHand) {
    const hand = createFirstPersonHand(textures, true, false);
    hand.position.set(0.022, -0.145, 0.0);
    axe.add(hand);
  }

  return axe;
}

export function createFirstPersonPickaxe(textures: ProceduralTextureSet, withHand = true): THREE.Group {
  const g = new THREE.Group();
  const handleMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankColor,
    normalMap: textures.woodPlankNormal,
    roughness: 0.8,
    color: 0x8f6640,
  });
  const wrapMat = new THREE.MeshStandardMaterial({ color: 0x423020, roughness: 0.92 });
  const headMat = new THREE.MeshStandardMaterial({
    map: textures.rockColor,
    normalMap: textures.rockNormal,
    color: 0x586268,
    roughness: 0.45,
    metalness: 0.76,
  });
  const tipMat = new THREE.MeshStandardMaterial({
    color: 0xbac4ca,
    roughness: 0.24,
    metalness: 0.88,
  });

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.022, 0.62, 10), handleMat);
  handle.position.y = 0.06;
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.025, 0.14, 10), wrapMat);
  wrap.position.y = -0.14;
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.075), headMat);
  collar.position.set(0, 0.34, 0);

  // Curved dual-pointed pickaxe crossbar aligned along camera Z (forward/back)
  const frontArm = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.046, 0.18), headMat);
  frontArm.position.set(0, 0.33, -0.1);
  frontArm.rotation.x = 0.18;
  const frontTip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.15, 4), tipMat);
  frontTip.rotation.x = -Math.PI / 2 + 0.26;
  frontTip.position.set(0, 0.302, -0.245);

  const backArm = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.046, 0.14), headMat);
  backArm.position.set(0, 0.33, 0.085);
  backArm.rotation.x = -0.16;
  const backChisel = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.024, 0.08), tipMat);
  backChisel.position.set(0, 0.312, 0.175);
  backChisel.rotation.x = -0.22;

  g.add(handle, wrap, collar, frontArm, frontTip, backArm, backChisel);

  if (withHand) {
    const hand = createFirstPersonHand(textures, true, false);
    hand.position.set(0.022, -0.14, 0.0);
    g.add(hand);
  }
  return g;
}

export function createArrowProjectileMesh(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const shaftMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankColor,
    color: 0xb89362,
    roughness: 0.78,
  });
  const flintMat = new THREE.MeshStandardMaterial({
    color: 0x4b565e,
    roughness: 0.22,
    metalness: 0.48,
  });
  const featherMat = new THREE.MeshStandardMaterial({
    color: 0xe6e2d4,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });

  // Align along -Z (pointing straight ahead)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.76, 6), shaftMat);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -0.24;

  const head = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.1, 4), flintMat);
  head.rotation.x = -Math.PI / 2;
  head.position.z = -0.65;

  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.12), featherMat);
    f.rotation.y = Math.PI / 2;
    f.rotation.z = Math.PI / 2;
    const angle = (i / 3) * Math.PI * 2;
    f.position.set(Math.cos(angle) * 0.015, Math.sin(angle) * 0.015, 0.08);
    f.rotation.z = angle;
    g.add(f);
  }

  g.add(shaft, head);
  return g;
}

export function createFirstPersonBow(
  textures: ProceduralTextureSet,
  withHand = true,
): { group: THREE.Group; arrowMesh: THREE.Group } {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankColor,
    normalMap: textures.woodPlankNormal,
    color: 0x7a512d,
    roughness: 0.68,
  });
  const wrapMat = new THREE.MeshStandardMaterial({ color: 0x3b2919, roughness: 0.92 });
  const stringMat = new THREE.MeshStandardMaterial({ color: 0xd9d2be, roughness: 0.85 });

  // Recurve hardwood stave
  const bowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.58, 0.14),
    new THREE.Vector3(0, -0.34, -0.02),
    new THREE.Vector3(0, 0.0, -0.1),
    new THREE.Vector3(0, 0.34, -0.02),
    new THREE.Vector3(0, 0.58, 0.14),
  ]);
  const stave = new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 20, 0.018, 7, false), woodMat);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 8), wrapMat);
  grip.position.set(0, 0.0, -0.098);

  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.15, 5), stringMat);
  string.position.set(0, 0.0, 0.138);

  const arrowMesh = createArrowProjectileMesh(textures);
  arrowMesh.position.set(0.02, 0.04, 0.12);

  g.add(stave, grip, string, arrowMesh);
  if (withHand) {
    const hand = createFirstPersonHand(textures, true, false);
    hand.position.set(0.032, -0.04, -0.075);
    g.add(hand);
  }
  return { group: g, arrowMesh };
}

export function applyPreviewTint(root: THREE.Object3D, valid: boolean): void {
  const colorHex = valid ? 0x52c878 : 0xd94f4f;
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const sm = m as THREE.MeshStandardMaterial;
        if (sm && 'color' in sm) {
          sm.color.setHex(colorHex);
          sm.transparent = true;
          sm.opacity = 0.58;
          sm.depthWrite = false;
        }
      }
    }
  });
}

// -----------------------------------------------------------------------------
// V2 New Resource Pickups, Camps, Landmarks, Tools & Player Avatar
// -----------------------------------------------------------------------------

export function createBranchPickupMesh(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: textures.pineBarkColor,
    normalMap: textures.pineBarkNormal,
    roughness: 0.94,
    color: 0x7c5e42,
  });

  const main = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.048, 1.35, 7), mat);
  main.rotation.z = Math.PI / 2;
  main.rotation.y = 0.25;
  main.position.y = 0.06;
  main.castShadow = true;
  group.add(main);

  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.028, 0.62, 6), mat);
  fork.position.set(0.24, 0.08, 0.16);
  fork.rotation.set(0.45, 0.6, Math.PI / 2 - 0.18);
  group.add(fork);

  const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.92, 6), mat);
  twig.position.set(-0.18, 0.075, -0.14);
  twig.rotation.set(0.1, -0.55, Math.PI / 2);
  group.add(twig);

  return group;
}

export function createFlintPickupMesh(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const flintMat = new THREE.MeshStandardMaterial({
    map: textures.rockColor,
    normalMap: textures.rockNormal,
    roughness: 0.34,
    metalness: 0.22,
    color: 0x3b444b,
  });
  const shardMat = new THREE.MeshStandardMaterial({
    roughness: 0.22,
    metalness: 0.3,
    color: 0x5c6870,
  });

  const base = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), flintMat);
  base.scale.set(1.2, 0.72, 0.95);
  base.position.set(0, 0.14, 0);
  base.rotation.set(0.2, 0.6, 0.1);
  base.castShadow = true;
  group.add(base);

  const s1 = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 5), shardMat);
  s1.position.set(0.18, 0.12, 0.12);
  s1.rotation.set(0.7, 0.4, -0.5);
  group.add(s1);

  const s2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), shardMat);
  s2.position.set(-0.18, 0.1, -0.08);
  s2.scale.set(0.9, 0.7, 1.3);
  group.add(s2);

  return group;
}

export function createFiberPickupMesh(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: textures.grassTuftCard,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.85,
    color: 0xc2c478,
  });
  const tieMat = new THREE.MeshStandardMaterial({ color: 0x8a754d, roughness: 0.92 });

  const geo = new THREE.PlaneGeometry(0.82, 0.86);
  geo.translate(0, 0.42, 0);
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(geo, mat);
    p.rotation.y = (i / 4) * Math.PI;
    group.add(p);
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.08, 8), tieMat);
  stem.position.y = 0.05;
  group.add(stem);

  return group;
}

export function createMushroomPickupMesh(): THREE.Group {
  const group = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xe6d6b0, roughness: 0.85 });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xd99b38,
    emissive: 0x3b2205,
    emissiveIntensity: 0.25,
    roughness: 0.48,
  });

  const specs = [
    [0, 0, 1.0, 0.1],
    [0.2, 0.12, 0.72, -0.18],
    [-0.18, 0.1, 0.82, 0.22],
    [0.08, -0.18, 0.65, 0.14],
  ];
  for (const [x, z, s, tilt] of specs) {
    const m = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * s, 0.065 * s, 0.28 * s, 7), stemMat);
    stem.position.y = 0.14 * s;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16 * s, 0.12 * s, 8), capMat);
    cap.position.y = 0.28 * s;
    cap.rotation.x = Math.PI;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.13 * s, 0.04 * s, 8), capMat);
    rim.position.y = 0.31 * s;
    m.add(stem, cap, rim);
    m.position.set(x, 0, z);
    m.rotation.z = tilt;
    group.add(m);
  }
  return group;
}

export function createDroppedItemCrateMesh(accentHex: string): THREE.Group {
  const group = new THREE.Group();
  const clothMat = new THREE.MeshStandardMaterial({ color: 0x76644c, roughness: 0.92 });
  const bandMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.6 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.46), clothMat);
  box.position.y = 0.19;
  box.castShadow = true;
  box.receiveShadow = true;
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.48), bandMat);
  strap.position.y = 0.22;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.07, 0.5), clothMat);
  lid.position.y = 0.39;
  group.add(box, strap, lid);
  return group;
}

export function createAbandonedCampGroup(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const canvasMat = new THREE.MeshStandardMaterial({ color: 0x7c745e, roughness: 0.92, side: THREE.DoubleSide });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.pineBarkColor,
    normalMap: textures.pineBarkNormal,
    roughness: 0.94,
    color: 0x5c4938,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.rockColor,
    normalMap: textures.rockNormal,
    roughness: 0.9,
    color: 0x5c5f5a,
  });
  const crateMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankColor,
    normalMap: textures.woodPlankNormal,
    roughness: 0.85,
    color: 0x876b4c,
  });

  // Weathered A-frame canvas tarp tent
  const poleGeo = new THREE.CylinderGeometry(0.055, 0.068, 2.0, 6);
  const pF = new THREE.Mesh(poleGeo, woodMat);
  pF.position.set(0, 0.95, 1.45);
  const pB = new THREE.Mesh(poleGeo, woodMat);
  pB.position.set(0, 0.95, -1.45);
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6), woodMat);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, 1.9, 0);
  group.add(pF, pB, ridge);

  const sideGeo = new THREE.PlaneGeometry(3.05, 2.25);
  const left = new THREE.Mesh(sideGeo, canvasMat);
  left.position.set(-0.88, 1.0, 0);
  left.rotation.set(0, Math.PI / 2, 0);
  left.rotateX(0.68);
  const right = new THREE.Mesh(sideGeo, canvasMat);
  right.position.set(0.88, 1.0, 0);
  right.rotation.set(0, Math.PI / 2, 0);
  right.rotateX(-0.68);
  group.add(left, right);

  // Cold extinguished stone fire ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), stoneMat);
    st.position.set(3.2 + Math.cos(a) * 0.65, 0.1, 0.4 + Math.sin(a) * 0.65);
    st.scale.set(1.1, 0.7, 1.0);
    group.add(st);
  }
  const ash = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.5, 0.08, 10),
    new THREE.MeshStandardMaterial({ color: 0x2b2d2b, roughness: 0.98 }),
  );
  ash.position.set(3.2, 0.04, 0.4);
  group.add(ash);

  // Mossy log bench
  const bench = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 2.4, 8), woodMat);
  bench.rotation.z = Math.PI / 2;
  bench.position.set(3.2, 0.22, 2.15);
  group.add(bench);

  // Abandoned wooden supply crate
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.62, 0.72), crateMat);
  crate.position.set(-2.35, 0.31, 0.95);
  crate.rotation.y = 0.35;
  group.add(crate);

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}

export function createLandmarkCairnGroup(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.rockColor,
    normalMap: textures.rockNormal,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughness: 0.88,
    color: 0x6f756e,
  });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x456332, roughness: 0.96 });

  const tall1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.4, 1.1), stoneMat);
  tall1.position.set(-1.3, 2.5, 0);
  tall1.rotation.set(0.06, 0.28, -0.08);
  const tall2 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 4.1, 0.95), stoneMat);
  tall2.position.set(1.45, 1.9, -0.3);
  tall2.rotation.set(-0.05, -0.35, 0.12);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.85, 1.0), stoneMat);
  lintel.position.set(0.1, 0.85, 1.65);
  lintel.rotation.set(0.12, 0.18, 0.04);

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.35, 12), stoneMat);
  ring.position.y = 0.1;

  const mossCap = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.25, 1.05), mossMat);
  mossCap.position.set(-1.3, 5.2, 0);
  mossCap.rotation.set(0.06, 0.28, -0.08);

  group.add(ring, tall1, tall2, lintel, mossCap);
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}

export function createFirstPersonSpear(textures: ProceduralTextureSet, withHand = true): THREE.Group {
  const spear = new THREE.Group();
  const shaftMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankColor,
    roughness: 0.85,
    color: 0x8b6743,
  });
  const flintMat = new THREE.MeshStandardMaterial({
    color: 0x5d676f,
    roughness: 0.24,
    metalness: 0.35,
  });
  const lashMat = new THREE.MeshStandardMaterial({ color: 0xb6a472, roughness: 0.92 });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 1.55, 8), shaftMat);
  shaft.position.y = 0.15;
  spear.add(shaft);

  const lash = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.12, 8), lashMat);
  lash.position.y = 0.88;
  spear.add(lash);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.28, 4), flintMat);
  tip.position.y = 1.05;
  spear.add(tip);

  if (withHand) {
    const hand = createFirstPersonHand(textures, true, false);
    hand.position.set(0.02, -0.18, 0.0);
    spear.add(hand);
  }

  return spear;
}

export function createFirstPersonTorch(textures: ProceduralTextureSet, withHand = true): {
  group: THREE.Group;
  light: THREE.PointLight;
  flame: THREE.Mesh;
} {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.pineBarkColor,
    roughness: 0.94,
    color: 0x62472f,
  });
  const wrapMat = new THREE.MeshStandardMaterial({ color: 0x3a2e22, roughness: 0.96 });

  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.62, 8), woodMat);
  stick.position.y = 0;
  group.add(stick);

  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.15, 8), wrapMat);
  head.position.y = 0.3;
  group.add(head);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.075, 0.22, 7),
    new THREE.MeshBasicMaterial({
      color: 0xffa63d,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  flame.position.y = 0.44;
  const flameGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 8),
    new THREE.MeshBasicMaterial({
      color: 0xff9b38,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  flame.add(flameGlow);
  group.add(flame);

  const light = new THREE.PointLight(0xffa042, 34, 30, 1.05);
  light.position.set(withHand ? -0.06 : 0, 0.56, withHand ? -0.22 : 0.14);
  light.castShadow = false;
  group.add(light);

  if (withHand) {
    const hand = createFirstPersonHand(textures, true, false);
    hand.position.set(0.02, -0.14, 0.0);
    group.add(hand);
  }

  return { group, light, flame };
}

export interface PlayerAvatarVisual {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  headPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  heldAxe: THREE.Group;
  heldSpear: THREE.Group;
  heldTorch: THREE.Group;
  heldFishingRod: THREE.Group;
  heldItemProxy: THREE.Group;
  heldItemMesh: THREE.Mesh;
}

/** Realistic sculpted anatomical survivor avatar shown in Third-Person perspective. */
export function createPlayerCharacterMesh(textures: ProceduralTextureSet): PlayerAvatarVisual {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x3b5240, roughness: 0.78 });
  const jacketTrimMat = new THREE.MeshStandardMaterial({ color: 0x26352a, roughness: 0.86 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x3a342c, roughness: 0.86 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x6e4e32, roughness: 0.88 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x2a231c, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4a682, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x3a281d, roughness: 0.85 });
  const beanieMat = new THREE.MeshStandardMaterial({ color: 0xa8522b, roughness: 0.88 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x201812, roughness: 0.68 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f0eb, roughness: 0.25 });
  const eyePupilMat = new THREE.MeshBasicMaterial({ color: 0x1a1c1e });

  // Sculpted articulated legs (hip -> thigh -> knee -> calf -> rugged hiking boot)
  const makeLeg = (sx: number): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(sx, 0.88, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.28, 6, 12), pantsMat);
    thigh.position.y = -0.2;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.28, 6, 10), pantsMat);
    calf.position.y = -0.2;
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.088, 0.14, 10), bootMat);
    bootShaft.position.set(0, -0.36, 0.0);
    const bootFoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.14, 5, 10), bootMat);
    bootFoot.rotation.x = Math.PI / 2;
    bootFoot.scale.set(1.0, 1.0, 0.72);
    bootFoot.position.set(0, -0.42, -0.06);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.036, 0.26), strapMat);
    sole.position.set(0, -0.465, -0.05);
    knee.add(calf, bootShaft, bootFoot, sole);
    hip.add(knee);
    return { hip, knee };
  };
  const lLeg = makeLeg(-0.125);
  const rLeg = makeLeg(0.125);
  bodyRoot.add(lLeg.hip, rLeg.hip);

  // Pelvis & leather utility belt
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.14, 6, 12), pantsMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.scale.set(1.0, 1.0, 0.82);
  pelvis.position.set(0, 0.88, 0);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.195, 0.06, 14), strapMat);
  belt.scale.set(1.12, 1, 0.82);
  belt.position.set(0, 0.94, 0);
  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.055, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xb0a388, metalness: 0.75, roughness: 0.35 }),
  );
  buckle.position.set(0, 0.94, -0.16);
  bodyRoot.add(pelvis, belt, buckle);

  // Contoured anatomical torso (tapered waist -> broad chest + collar + zipper seam)
  const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.168, 0.28, 14), jacketMat);
  abdomen.scale.set(1.15, 1, 0.78);
  abdomen.position.set(0, 1.09, 0);
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.22, 8, 14), jacketMat);
  chest.rotation.z = Math.PI / 2;
  chest.scale.set(1.02, 1.0, 0.82);
  chest.position.set(0, 1.32, 0);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.038, 8, 16), jacketTrimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.46, 0.0);
  const zipLine = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.52, 0.02), strapMat);
  zipLine.position.set(0, 1.2, -0.155);
  bodyRoot.add(abdomen, chest, collar, zipLine);

  // Detailed expedition backpack + bedroll + straps
  const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.24, 6, 12), packMat);
  pack.scale.set(1.18, 1.08, 0.68);
  pack.position.set(0, 1.24, 0.21);
  const packLid = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.11, 0.18), jacketTrimMat);
  packLid.position.set(0, 1.44, 0.21);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.42, 10), new THREE.MeshStandardMaterial({ color: 0x4b5c4d, roughness: 0.92 }));
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.54, 0.21);
  for (const sx of [-0.125, 0.125]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.48, 0.025), strapMat);
    strap.position.set(sx, 1.24, -0.155);
    strap.rotation.x = -0.05;
    bodyRoot.add(strap);
  }
  bodyRoot.add(pack, packLid, bedroll);

  // Sculpted neck + anatomical head (jaw, nose, ears, eyes, hair & warm knit beanie)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.49, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.13, 12), skinMat);
  neck.position.y = 0.04;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 14), skinMat);
  skull.scale.set(0.92, 1.08, 1.02);
  skull.position.set(0, 0.175, -0.01);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.055, 6), skinMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 0.165, -0.145);
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 8), hairMat);
  beard.scale.set(0.88, 0.56, 0.85);
  beard.position.set(0, 0.11, -0.025);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 7, 6), skinMat);
    ear.position.set(s * 0.12, 0.17, 0.0);
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), eyeWhiteMat);
    eyeW.position.set(s * 0.044, 0.195, -0.118);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 5), eyePupilMat);
    pupil.position.set(s * 0.044, 0.195, -0.137);
    headPivot.add(ear, eyeW, pupil);
  }
  const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), beanieMat);
  beanie.scale.set(0.94, 1.04, 1.05);
  beanie.position.set(0, 0.215, 0.005);
  const beanieCuff = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.028, 8, 16), beanieMat);
  beanieCuff.rotation.x = Math.PI / 2;
  beanieCuff.position.set(0, 0.23, 0.0);
  headPivot.add(neck, skull, nose, beard, beanie, beanieCuff);
  bodyRoot.add(headPivot);

  // Articulated shoulders, jacket sleeves, elbows & sculpted hands
  const makeArm = (sx: number): THREE.Group => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sx, 1.38, 0);
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), jacketMat);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.22, 6, 10), jacketMat);
    upper.position.y = -0.15;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.2, 6, 10), jacketTrimMat);
    forearm.position.set(0, -0.37, -0.025);
    forearm.rotation.x = 0.18;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 8), skinMat);
    hand.scale.set(0.88, 1.08, 0.78);
    hand.position.set(0, -0.51, -0.055);
    shoulder.add(deltoid, upper, forearm, hand);
    return shoulder;
  };
  const leftArm = makeArm(-0.295);
  const rightArm = makeArm(0.295);
  bodyRoot.add(leftArm, rightArm);

  // Tool attachments on right hand (visible matching hotbar selection!)
  const heldAxe = createFirstPersonAxe(textures, false);
  heldAxe.scale.setScalar(0.85);
  heldAxe.position.set(0, -0.5, -0.17);
  heldAxe.rotation.set(Math.PI * 0.45, 0, 0);
  heldAxe.visible = false;
  rightArm.add(heldAxe);

  const heldSpear = createFirstPersonSpear(textures, false);
  heldSpear.scale.setScalar(0.75);
  heldSpear.position.set(0, -0.5, -0.19);
  heldSpear.rotation.set(Math.PI * 0.45, 0, 0);
  heldSpear.visible = false;
  rightArm.add(heldSpear);

  const heldTorch = createFirstPersonTorch(textures, false).group;
  heldTorch.scale.setScalar(0.8);
  heldTorch.position.set(0, -0.46, -0.19);
  heldTorch.rotation.set(Math.PI * 0.2, 0, 0);
  heldTorch.visible = false;
  rightArm.add(heldTorch);

  // Third-person fishing rod
  const heldFishingRod = new THREE.Group();
  const rodShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.022, 1.55, 6),
    new THREE.MeshStandardMaterial({ color: 0x8f673e, roughness: 0.75 }),
  );
  rodShaft.position.set(0, 0.65, -0.35);
  rodShaft.rotation.x = -0.52;
  const rodReel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.05, 8),
    new THREE.MeshStandardMaterial({ color: 0x555e66, metalness: 0.75, roughness: 0.3 }),
  );
  rodReel.rotation.z = Math.PI / 2;
  rodReel.position.set(0.03, 0.14, -0.05);
  heldFishingRod.add(rodShaft, rodReel);
  heldFishingRod.position.set(0, -0.48, -0.1);
  heldFishingRod.visible = false;
  rightArm.add(heldFishingRod);

  // Generic visible carried item in 3rd-person hand (tinted/scaled to match any selected hotbar item)
  const heldItemProxy = new THREE.Group();
  heldItemProxy.position.set(0, -0.51, -0.13);
  const heldItemMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xc88a42, roughness: 0.5 }),
  );
  heldItemProxy.add(heldItemMesh);
  heldItemProxy.visible = false;
  rightArm.add(heldItemProxy);

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return {
    group,
    bodyRoot,
    headPivot,
    leftLeg: lLeg.hip,
    rightLeg: rLeg.hip,
    leftKnee: lLeg.knee,
    rightKnee: rLeg.knee,
    leftArm,
    rightArm,
    heldAxe,
    heldSpear,
    heldTorch,
    heldFishingRod,
    heldItemProxy,
    heldItemMesh,
  };
}

export function createIronOreVeinMesh(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.rockColor,
    normalMap: textures.rockNormal,
    color: 0x3b4046,
    roughness: 0.88,
  });
  const oreMat = new THREE.MeshStandardMaterial({
    color: 0xa67453,
    roughness: 0.34,
    metalness: 0.82,
  });
  const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 1), rockMat);
  base.scale.set(1.25, 0.82, 1.1);
  base.position.y = 0.34;
  group.add(base);

  const glintSpots: Array<[number, number, number, number]> = [
    [0.24, 0.56, 0.22, 0.18],
    [-0.28, 0.48, 0.16, 0.15],
    [0.06, 0.62, -0.24, 0.17],
    [-0.14, 0.32, -0.32, 0.14],
  ];
  for (const [x, y, z, r] of glintSpots) {
    const nugget = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), oreMat);
    nugget.position.set(x, y, z);
    nugget.rotation.set(x * 2, y * 3, z);
    group.add(nugget);
  }
  return group;
}

export function createHerbClusterMesh(): THREE.Group {
  const group = new THREE.Group();
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4ca662, roughness: 0.72, side: THREE.DoubleSide });
  const bloomMat = new THREE.MeshStandardMaterial({ color: 0xf4f0c2, roughness: 0.6 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.36, 4), leafMat);
    leaf.position.set(Math.cos(a) * 0.1, 0.15, Math.sin(a) * 0.1);
    leaf.rotation.set(Math.sin(a) * 0.48, a, -Math.cos(a) * 0.48);
    group.add(leaf);
  }
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 5), bloomMat);
    b.position.set((i - 1) * 0.08, 0.32 + (i % 2) * 0.05, (i % 2) * 0.05);
    group.add(b);
  }
  return group;
}

export function createFeatherNestMesh(): THREE.Group {
  const group = new THREE.Group();
  const nestMat = new THREE.MeshStandardMaterial({ color: 0x6b5338, roughness: 0.96 });
  const fMatA = new THREE.MeshStandardMaterial({ color: 0xebe6d8, roughness: 0.85, side: THREE.DoubleSide });
  const fMatB = new THREE.MeshStandardMaterial({ color: 0x7d848a, roughness: 0.85, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 6, 12), nestMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.05;
  group.add(ring);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.34), i % 2 === 0 ? fMatA : fMatB);
    f.position.set(Math.cos(i * 1.4) * 0.08, 0.14 + i * 0.015, Math.sin(i * 1.4) * 0.08);
    f.rotation.set(-0.95, i * 1.1, 0.2);
    group.add(f);
  }
  return group;
}

export function createResinNodeMesh(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ map: textures.pineBarkColor, color: 0x5c412b, roughness: 0.94 });
  const resinMat = new THREE.MeshStandardMaterial({
    color: 0xe89b2d,
    emissive: 0x4a2304,
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.08,
    transparent: true,
    opacity: 0.92,
  });
  const bark = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.24, 8), barkMat);
  bark.position.y = 0.12;
  group.add(bark);
  for (const [x, y, z, r] of [[0.08, 0.25, 0.05, 0.1], [-0.07, 0.23, -0.04, 0.08], [0, 0.28, -0.02, 0.09]]) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), resinMat);
    drop.position.set(x, y, z);
    drop.scale.set(1.1, 0.85, 1.0);
    group.add(drop);
  }
  return group;
}

export function createCavernArchGroup(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.rockColor,
    normalMap: textures.rockNormal,
    color: 0x4a4f4d,
    roughness: 0.92,
  });
  const pillars: Array<[number, number, number, number, number]> = [
    [-3.4, 2.2, 0, 2.4, 4.8],
    [3.4, 2.2, 0, 2.4, 4.8],
    [-2.0, 4.6, -0.2, 2.8, 3.0],
    [2.0, 4.6, -0.2, 2.8, 3.0],
    [0, 5.4, -0.5, 4.4, 2.5],
  ];
  for (const [x, y, z, sx, sy] of pillars) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 1), stoneMat);
    rock.position.set(x, y, z);
    rock.scale.set(sx * 0.52, sy * 0.52, 2.1);
    rock.rotation.set(x * 0.12, y * 0.2, z * 0.3);
    g.add(rock);
  }
  return g;
}

export function createRangerOutpostGroup(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankColor,
    normalMap: textures.woodPlankNormal,
    color: 0x6b523b,
    roughness: 0.88,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffd288,
    emissive: 0xff9832,
    emissiveIntensity: 0.85,
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 3.4), timberMat);
  deck.position.y = 0.25;
  g.add(deck);
  for (const [px, pz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.6, 6), timberMat);
    post.position.set(px, 1.8, pz);
    g.add(post);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 3.8), timberMat);
  roof.position.set(0.25, 3.4, 0);
  roof.rotation.z = -0.18;
  g.add(roof);
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), lanternMat);
  lantern.position.set(1.5, 2.4, 1.5);
  g.add(lantern);
  return g;
}
