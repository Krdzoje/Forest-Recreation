import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  DEFAULT_WORLD_SEED,
  distanceToLakeCenter,
  distanceToRiverChannel,
  distanceToSwampCenter,
  distanceToTarnCenter,
  FOREST_CLEARINGS,
  getCrashSite,
  getMeadowInfluence,
  getSeaAngle,
  getSeaSignedDistance,
  getTerrainHeight,
  getTerrainSlope,
  getTrailInfluence,
  isInActualWater,
  isInAnyDeepWaterBody,
  isInClearing,
  isInSwamp,
  mulberry32,
  RIVER_SAMPLES,
  SEA_SHORE_DIST,
  TARN_WATERFALL_X,
  TARN_WATERFALL_Z,
  WATERFALL_X,
  WATERFALL_Z,
} from './terrain';
import { EndlessWorldManager } from './endlessWorld';
import {
  createAbandonedCampGroup,
  createBerryBushMesh,
  createBranchPickupMesh,
  createFallenLogMesh,
  createFeatherNestMesh,
  createFiberPickupMesh,
  createFlintPickupMesh,
  createHerbClusterMesh,
  createIronOreVeinMesh,
  createLandmarkCairnGroup,
  createMushroomPickupMesh,
  createRangerOutpostGroup,
  createResinNodeMesh,
  createStonePickupMesh,
  createWoodPickupMesh,
} from './models';
import { ProceduralTextureSet } from './textures';
import {
  attachWaterDepthAttribute,
  createRealisticWaterMaterial,
  RealisticWaterUniforms,
} from './water';
import {
  AirplaneCabinZone,
  createAirplaneCrashSite,
  createCrashLootMesh,
  createHeavyLogMesh,
  getAirplaneCabinFloorY,
  pushPointOutsideCrashHull,
} from './advancedModels';
import { StaticBoxColliderSpec } from './physics';
import { getCaveSurfaceColliders } from './caveSystem';
import {
  CRASH_SITE_RADIUS,
  ItemId,
  LAKE_CENTER_X,
  LAKE_CENTER_Z,
  LAKE_RADIUS,
  MEADOW_CENTER_X,
  MEADOW_CENTER_Z,
  ResourceType,
  SWAMP_CENTER_X,
  SWAMP_CENTER_Z,
  SWAMP_RADIUS,
  TARN_CENTER_X,
  TARN_CENTER_Z,
  TARN_RADIUS,
  WATER_LEVEL,
  WORLD_PLAY_RADIUS,
} from './types';

export interface CylinderCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
  kind: 'tree' | 'rock' | 'campfire' | 'bush' | 'camp';
}

export interface BoxCollider {
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  rotation: number;
  kind: 'log' | 'shelterWall' | 'rock';
}

export interface TreeRecord {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  kind: 'pine' | 'deciduous';
  instanceIndex: number;
  scale: number;
  rotationY: number;
  leanX: number;
  leanZ: number;
  harvested: boolean;
  woodLeft: number;
  hp: number;
  maxHp: number;
}

export interface CrashLootNode {
  id: string;
  itemId: ItemId;
  qty: number;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  meta?: { durability?: number; fuel?: number };
  mesh: THREE.Group;
  proxy: THREE.Mesh;
}

export interface ResourceNode {
  id: string;
  type: ResourceType;
  x: number;
  y: number;
  z: number;
  amount: number;
  harvested: boolean;
  broken?: boolean;
  regrowAtHours?: number;
  mesh: THREE.Group;
  berriesGroup?: THREE.Group;
}

export interface FishEntity {
  id: string;
  mesh: THREE.Group;
  tailPivot: THREE.Group;
  centerX: number;
  centerZ: number;
  orbitRadius: number;
  angle: number;
  speed: number;
  depthY: number;
  phase: number;
  species: 'trout' | 'salmon' | 'cod';
  caughtCooldown: number;
}

export interface WindUniforms {
  uTime: { value: number };
  uWindStrength: { value: number };
}

export interface BuiltWorld {
  group: THREE.Group;
  worldSeed: number;
  endlessWorld: EndlessWorldManager;
  crashSiteGroup: THREE.Group;
  terrainMat: THREE.MeshStandardMaterial;
  boulderMat: THREE.MeshStandardMaterial;
  waterMesh: THREE.Mesh;
  waterMat: THREE.ShaderMaterial;
  waterUniforms: {
    lake: RealisticWaterUniforms;
    sea: RealisticWaterUniforms;
    swamp: RealisticWaterUniforms;
    stream: RealisticWaterUniforms;
  };
  seaWaterMesh: THREE.Mesh;
  tarnWaterMesh: THREE.Mesh;
  swampWaterMesh: THREE.Mesh;
  fishes: FishEntity[];
  waterfallMesh: THREE.Mesh;
  waterfallMist: THREE.Sprite[];
  mountainRing: THREE.Mesh;
  valleyMist: THREE.Sprite[];
  godRaysGroup: THREE.Group;
  godRayMat: THREE.ShaderMaterial;
  rainLines: THREE.LineSegments;
  rainMat: THREE.LineBasicMaterial;
  rainBase: Float32Array;
  birds: THREE.Group;
  skyMesh: THREE.Mesh;
  skyUniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uBottomColor: { value: THREE.Color };
    uCloudColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunIntensity: { value: number };
    uTime: { value: number };
    uCloudDensity: { value: number };
    uRainFactor: { value: number };
    uLightningFlash: { value: number };
  };
  windUniforms: WindUniforms;
  sunDisc: THREE.Mesh;
  moonDisc: THREE.Mesh;
  stars: THREE.Points;
  starMat: THREE.PointsMaterial;
  fireflies: THREE.Points;
  fireflyMat: THREE.PointsMaterial;
  fireflyBase: Float32Array;
  leaves: THREE.Points;
  leafBase: Float32Array;
  fernMesh: THREE.InstancedMesh;
  fernTotal: number;
  grassMesh: THREE.InstancedMesh;
  grassTotal: number;
  shrubMesh: THREE.InstancedMesh;
  shrubTotal: number;
  pineTrunks: THREE.InstancedMesh;
  pineCanopies: THREE.InstancedMesh;
  decTrunks: THREE.InstancedMesh;
  decCanopies: THREE.InstancedMesh;
  crashSmoke: THREE.Sprite[];
  crashSmokeOrigin: THREE.Vector3;
  crashLootNodes: CrashLootNode[];
  crashLootTargets: THREE.Object3D[];
  shadowCasters: THREE.Object3D[];
  cylColliders: CylinderCollider[];
  boxColliders: BoxCollider[];
  crashPhysicsBoxes: StaticBoxColliderSpec[];
  crashCabinZones: AirplaneCabinZone[];
  trees: TreeRecord[];
  resourceNodes: ResourceNode[];
  resourceTargets: THREE.Object3D[];
}

/** Attach smooth organic wind sway to a MeshStandardMaterial via onBeforeCompile. */
function applyWindSway(
  mat: THREE.MeshStandardMaterial,
  windUniforms: WindUniforms,
  heightScale: number,
  phaseOffset: number,
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.vertexShader =
      `uniform float uTime;\nuniform float uWindStrength;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float swayH = clamp(position.y / ${heightScale.toFixed(2)}, 0.0, 1.5);
      float instPhase = ${phaseOffset.toFixed(2)};
      #ifdef USE_INSTANCING
        instPhase += instanceMatrix[3][0] * 0.17 + instanceMatrix[3][2] * 0.13;
      #endif
      float gust = sin(uTime * 1.45 + instPhase) + 0.45 * cos(uTime * 2.3 + instPhase * 1.4);
      transformed.x += gust * uWindStrength * swayH * swayH;
      transformed.z += cos(uTime * 1.15 + instPhase * 0.8) * uWindStrength * 0.55 * swayH * swayH;
      `,
    );
  };
}

/** Root-flared tall northern pine trunk geometry (matches mature Douglas fir silhouette in IMG_1447). */
function createFlaredPineTrunkGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.72, -0.35),
    new THREE.Vector2(0.56, 0.2),
    new THREE.Vector2(0.42, 0.9),
    new THREE.Vector2(0.35, 2.2),
    new THREE.Vector2(0.31, 4.4),
    new THREE.Vector2(0.26, 7.2),
    new THREE.Vector2(0.18, 10.2),
    new THREE.Vector2(0.09, 13.0),
    new THREE.Vector2(0.02, 14.5),
  ];
  return new THREE.LatheGeometry(pts, 10);
}

/** Feathery whorled alpha-tested pine crown built from 24 angled branch spray cards. */
function createPineCanopyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rand = mulberry32(5512);

  // Start boughs higher up (~4.6m–14.8m) so lower trunks stay bare and majestic like IMG_1447 & IMG_1448
  const tiers = [
    { y: 4.8, count: 4, len: 3.1, width: 2.3, tilt: 1.38 },
    { y: 6.2, count: 4, len: 3.2, width: 2.35, tilt: 1.32 },
    { y: 7.7, count: 4, len: 2.9, width: 2.15, tilt: 1.24 },
    { y: 9.2, count: 4, len: 2.55, width: 1.9, tilt: 1.15 },
    { y: 10.8, count: 3, len: 2.1, width: 1.65, tilt: 1.05 },
    { y: 12.2, count: 3, len: 1.65, width: 1.35, tilt: 0.92 },
    { y: 13.5, count: 2, len: 1.25, width: 1.05, tilt: 0.72 },
  ];

  for (let ti = 0; ti < tiers.length; ti++) {
    const t = tiers[ti];
    const baseAngle = ti * 0.78;
    for (let i = 0; i < t.count; i++) {
      const a = baseAngle + (i / t.count) * Math.PI * 2 + (rand() - 0.5) * 0.28;
      const card = new THREE.PlaneGeometry(t.width, t.len, 1, 2);
      // Slight graceful downward droop along branch length
      const p = card.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < p.count; v++) {
        const py = p.getY(v) + t.len * 0.5;
        const frac = THREE.MathUtils.clamp(py / t.len, 0, 1);
        p.setY(v, py);
        p.setZ(v, -Math.pow(frac, 1.8) * 0.42);
      }
      card.computeVertexNormals();
      card.rotateX(-t.tilt + (rand() - 0.5) * 0.14);
      card.rotateY(a);
      card.translate(0, t.y + (rand() - 0.5) * 0.32, 0);
      parts.push(card);
    }
  }

  return mergeGeometries(parts, false)!;
}

/** Airy multi-angle deciduous leaf canopy cluster built from 14 overlapping spray cards. */
function createDeciduousCanopyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rand = mulberry32(7721);

  const clusters = [
    { x: 0, y: 5.8, z: 0, s: 3.1 },
    { x: 1.45, y: 5.1, z: 0.85, s: 2.35 },
    { x: -1.4, y: 5.2, z: -0.75, s: 2.4 },
    { x: 0.35, y: 7.0, z: -0.45, s: 2.25 },
    { x: -0.65, y: 4.5, z: 1.15, s: 1.95 },
    { x: 0.85, y: 4.6, z: -1.05, s: 2.0 },
  ];

  for (const c of clusters) {
    for (let k = 0; k < 2; k++) {
      const g = new THREE.PlaneGeometry(c.s, c.s * 0.92);
      g.rotateX((rand() - 0.5) * 0.9);
      g.rotateY(k * (Math.PI * 0.5) + rand() * 0.8);
      g.rotateZ((rand() - 0.5) * 0.4);
      g.translate(c.x, c.y, c.z);
      parts.push(g);
    }
  }
  return mergeGeometries(parts, false)!;
}

/** Curved woodland fern rosette built from 6 arching pinnate frond blades (like IMG_1447!). */
function createFernRosetteGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const frondCount = 6;
  for (let i = 0; i < frondCount; i++) {
    const a = (i / frondCount) * Math.PI * 2 + (i % 2) * 0.2;
    const frond = new THREE.PlaneGeometry(0.54, 1.05, 1, 3);
    const pos = frond.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v) + 0.525; // [0..1.05]
      const t = y / 1.05;
      // Graceful outward arch and drooping tip
      pos.setY(v, Math.sin(t * Math.PI * 0.62) * 0.58);
      pos.setZ(v, t * 0.92);
    }
    frond.computeVertexNormals();
    frond.rotateY(a);
    parts.push(frond);
  }
  return mergeGeometries(parts, false)!;
}

/** Lush multi-blade arched swaying grass tuft geometry with curved natural droop & fuller silhouette. */
function createGrassClumpGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const cardConfigs = [
    { angle: 0.0, w: 0.92, h: 0.72, tilt: 0.14, ox: 0.0, oz: 0.0 },
    { angle: 0.65, w: 0.84, h: 0.62, tilt: 0.22, ox: 0.12, oz: -0.08 },
    { angle: 1.32, w: 0.96, h: 0.78, tilt: 0.16, ox: -0.1, oz: 0.08 },
    { angle: 2.08, w: 0.78, h: 0.56, tilt: 0.25, ox: 0.08, oz: 0.1 },
    { angle: 2.68, w: 0.88, h: 0.68, tilt: 0.18, ox: -0.08, oz: -0.1 },
  ];
  for (const cfg of cardConfigs) {
    const g = new THREE.PlaneGeometry(cfg.w, cfg.h, 1, 3);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) {
      const ly = pos.getY(v) + cfg.h * 0.5;
      const frac = THREE.MathUtils.clamp(ly / cfg.h, 0, 1);
      // Graceful outward arch & tapered grass tip
      pos.setX(v, pos.getX(v) * (1 - frac * 0.28));
      pos.setY(v, ly * (1 - frac * 0.1));
      pos.setZ(v, Math.pow(frac, 1.8) * cfg.tilt);
    }
    g.computeVertexNormals();
    g.rotateY(cfg.angle);
    g.translate(cfg.ox, 0, cfg.oz);
    parts.push(g);
  }
  return mergeGeometries(parts, false)!;
}

/** Low-poly sculpted animated fish model (trout, salmon, or coastal sea cod) with articulated wagging tail. */
function createSwimmingFishModel(species: 'trout' | 'salmon' | 'cod'): { mesh: THREE.Group; tailPivot: THREE.Group } {
  const g = new THREE.Group();
  const bodyHex = species === 'salmon' ? 0x9c645a : species === 'cod' ? 0x5c7c88 : 0x567f78;
  const bellyHex = species === 'salmon' ? 0xe0bfb0 : 0xd5dfe2;
  const finHex = species === 'salmon' ? 0x7c483d : 0x3b5861;

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.28, metalness: 0.28 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: bellyHex, roughness: 0.34, metalness: 0.15 });
  const finMat = new THREE.MeshStandardMaterial({ color: finHex, roughness: 0.48, side: THREE.DoubleSide });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bodyMat);
  body.scale.set(0.58, 0.86, 2.35);
  g.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.145, 8, 6), bellyMat);
  belly.scale.set(0.54, 0.56, 2.1);
  belly.position.set(0, -0.05, 0.02);
  g.add(belly);

  // Dorsal & pectoral fins
  const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 4), finMat);
  dorsal.rotation.x = -0.35;
  dorsal.scale.set(0.24, 1, 1.3);
  dorsal.position.set(0, 0.14, -0.04);
  g.add(dorsal);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 6, 5),
      new THREE.MeshBasicMaterial({ color: 0x111518 }),
    );
    eye.position.set(s * 0.068, 0.03, 0.27);
    g.add(eye);
    const pFin = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 4), finMat);
    pFin.rotation.set(-0.6, s * 0.8, s * 1.15);
    pFin.scale.set(0.25, 1, 1);
    pFin.position.set(s * 0.095, -0.02, 0.1);
    g.add(pFin);
  }

  // Articulated caudal tail fin
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.35);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 4), finMat);
  tail.rotation.x = Math.PI / 2;
  tail.scale.set(0.18, 1, 1.15);
  tail.position.set(0, 0, -0.1);
  tailPivot.add(tail);
  g.add(tailPivot);

  return { mesh: g, tailPivot };
}

/** Majestic distant snow-capped mountain range ring surrounding the forest valley (IMG_1448). */
function createAlpineMountainRing(textures: ProceduralTextureSet): THREE.Mesh {
  const segs = 144;
  const rings = 10;
  const innerR = 186;
  const outerR = 330;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cBase = new THREE.Color(0x3a483c);
  const cRock = new THREE.Color(0x525b61);
  const cSnow = new THREE.Color(0xdbe4ec);
  const tmp = new THREE.Color();

  for (let r = 0; r <= rings; r++) {
    const rt = r / rings;
    const rad = innerR + (outerR - innerR) * rt;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;

      // Multi-harmonic jagged alpine peaks
      const ridgeProfile = Math.sin(rt * Math.PI * 0.94);
      const peaks =
        0.55 +
        0.32 * Math.sin(a * 5.0 + 0.6) +
        0.24 * Math.abs(Math.cos(a * 9.0 - 0.3)) +
        0.16 * Math.sin(a * 17.0 + rt * 3.1) +
        0.1 * Math.cos(a * 29.0);
      const h = ridgeProfile * Math.max(0, peaks) * 74.0 + (rt < 0.2 ? 4.0 : 0);

      positions.push(x, h - 4.0, z);
      uvs.push(s / 12, rt * 2);

      tmp.copy(cBase);
      if (h > 14) {
        tmp.lerp(cRock, Math.min(1, (h - 14) / 22));
      }
      if (h > 36) {
        const snowBias = Math.min(1, (h - 36) / 14 + Math.sin(a * 13.0) * 0.14);
        tmp.lerp(cSnow, Math.max(0, snowBias));
      }
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * (segs + 1) + s;
      const b = a + 1;
      const c = a + (segs + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: textures.rockColor,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.04,
  });
  return new THREE.Mesh(geo, mat);
}

export function buildForestWorld(textures: ProceduralTextureSet, seed: number = DEFAULT_WORLD_SEED): BuiltWorld {
  const group = new THREE.Group();
  const rand = mulberry32(seed);
  const activeCrash = getCrashSite();

  const windUniforms: WindUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 0.18 },
  };

  const cylColliders: CylinderCollider[] = [];
  const boxColliders: BoxCollider[] = [];
  const trees: TreeRecord[] = [];
  const resourceNodes: ResourceNode[] = [];
  const resourceTargets: THREE.Object3D[] = [];
  const shadowCasters: THREE.Object3D[] = [];

  // ---------------------------------------------------------------------------
  // 1. Atmospheric Sky Dome with Layered Procedural Cumulus Clouds
  // ---------------------------------------------------------------------------
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x3a6a9b) },
    uHorizonColor: { value: new THREE.Color(0xcad8dc) },
    uBottomColor: { value: new THREE.Color(0x415242) },
    uCloudColor: { value: new THREE.Color(0xf6f3ee) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
    uSunIntensity: { value: 1.0 },
    uTime: { value: 0 },
    uCloudDensity: { value: 1.0 },
    uRainFactor: { value: 0.0 },
    uLightningFlash: { value: 0.0 },
  };
  const skyGeo = new THREE.SphereGeometry(390, 36, 22);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform vec3 uCloudColor;
      uniform vec3 uSunDir;
      uniform float uSunIntensity;
      uniform float uTime;
      uniform float uCloudDensity;
      uniform float uRainFactor;
      uniform float uLightningFlash;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.52))
          : mix(uHorizonColor, uBottomColor, pow(clamp(-h, 0.0, 1.0), 0.5));

        vec3 sunN = normalize(uSunDir);
        float sunDot = max(dot(dir, sunN), 0.0);
        // Atmospheric Mie forward glow around the sun
        col += vec3(1.0, 0.84, 0.56) * pow(sunDot, 12.0) * 0.34 * uSunIntensity * (1.0 - uRainFactor * 0.78);
        col += vec3(1.0, 0.94, 0.78) * pow(sunDot, 120.0) * 0.75 * uSunIntensity * (1.0 - uRainFactor * 0.92);

        // Drifting layered cumulus clouds
        if (h > 0.02 && uCloudDensity > 0.01) {
          vec2 cuv = dir.xz / (h + 0.19) * 1.45 + vec2(uTime * 0.012, uTime * 0.005);
          float c1 = fbm(cuv);
          float c2 = fbm(cuv * 2.15 - vec2(uTime * 0.009, 0.0));
          float threshold = mix(0.49, 0.24, uRainFactor);
          float cloudAlpha = smoothstep(threshold, threshold + 0.28, c1 * 0.72 + c2 * 0.35);
          cloudAlpha *= smoothstep(0.02, 0.18, h) * uCloudDensity;
          vec3 cloudLit = mix(uCloudColor * 0.68, uCloudColor, smoothstep(0.3, 0.85, c1));
          cloudLit = mix(cloudLit, vec3(0.42, 0.46, 0.52) * max(0.3, uSunIntensity + 0.35), uRainFactor * 0.78);
          col = mix(col, cloudLit, cloudAlpha * mix(0.84, 0.96, uRainFactor));
        }

        // Thunderstorm lightning sky illumination
        col += vec3(0.75, 0.86, 1.0) * uLightningFlash * (0.4 + max(0.0, h) * 0.75);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(8.5, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff3c8, fog: false }),
  );
  group.add(sunDisc);

  const moonDisc = new THREE.Mesh(
    new THREE.SphereGeometry(6.2, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xdbe7f5, fog: false }),
  );
  group.add(moonDisc);

  const starCount = 620;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(0.14 + rand() * 0.86);
    const r = 275;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xeef4ff,
    size: 1.45,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.0,
    fog: false,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // ---------------------------------------------------------------------------
  // 2. Distant Snow-Capped Alpine Mountain Ring (IMG_1448!)
  // ---------------------------------------------------------------------------
  const mountainRing = createAlpineMountainRing(textures);
  group.add(mountainRing);

  // ---------------------------------------------------------------------------
  // 3. Shared Endless Terrain Material (chunks streamed seamlessly by EndlessWorldManager!)
  // ---------------------------------------------------------------------------
  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.groundColor,
    normalMap: textures.groundNormal,
    normalScale: new THREE.Vector2(1.75, 1.75),
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });

  // ---------------------------------------------------------------------------
  // 4. Realistic GLSL Animated Water — Lakes, Mountain Stream, Swamp & Open Sea
  // ---------------------------------------------------------------------------
  const lakeWaterBuilt = createRealisticWaterMaterial({
    shallowColor: 0x3b8d92,
    deepColor: 0x164454,
    foamStrength: 0.62,
    flowSpeed: 0.65,
    waveScale: 0.85,
    opacity: 0.86,
  });
  const waterMat = lakeWaterBuilt.material;

  const lakeSpan = (LAKE_RADIUS + 5.5) * 2;
  const waterGeo = new THREE.PlaneGeometry(lakeSpan, lakeSpan, 48, 48);
  waterGeo.rotateX(-Math.PI / 2);
  attachWaterDepthAttribute(
    waterGeo,
    LAKE_CENTER_X,
    LAKE_CENTER_Z,
    WATER_LEVEL,
    getTerrainHeight,
    0,
    (wx, wz) => THREE.MathUtils.clamp((LAKE_RADIUS + 2.8 - distanceToLakeCenter(wx, wz)) / 2.6, 0, 1),
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(LAKE_CENTER_X, WATER_LEVEL, LAKE_CENTER_Z);
  waterMesh.renderOrder = 2;
  group.add(waterMesh);

  // V2 North Alpine Tarn water surface (masked strictly to tarn basin boundary)
  const tarnSpan = (TARN_RADIUS + 5.0) * 2;
  const tarnWaterGeo = new THREE.PlaneGeometry(tarnSpan, tarnSpan, 40, 40);
  tarnWaterGeo.rotateX(-Math.PI / 2);
  attachWaterDepthAttribute(
    tarnWaterGeo,
    TARN_CENTER_X,
    TARN_CENTER_Z,
    WATER_LEVEL,
    getTerrainHeight,
    0,
    (wx, wz) => THREE.MathUtils.clamp((TARN_RADIUS + 2.4 - distanceToTarnCenter(wx, wz)) / 2.4, 0, 1),
  );
  const tarnWaterMesh = new THREE.Mesh(tarnWaterGeo, waterMat);
  tarnWaterMesh.position.set(TARN_CENTER_X, WATER_LEVEL, TARN_CENTER_Z);
  tarnWaterMesh.renderOrder = 2;
  group.add(tarnWaterMesh);

  // V2 Misty Bog / Swamp water plane (masked strictly to bog basin boundary)
  const swampWaterBuilt = createRealisticWaterMaterial({
    shallowColor: 0x4b5c43,
    deepColor: 0x243022,
    foamStrength: 0.34,
    flowSpeed: 0.35,
    waveScale: 0.45,
    opacity: 0.82,
  });
  const swampSpan = (SWAMP_RADIUS + 4.5) * 2;
  const swampWaterGeo = new THREE.PlaneGeometry(swampSpan, swampSpan, 36, 36);
  swampWaterGeo.rotateX(-Math.PI / 2);
  attachWaterDepthAttribute(
    swampWaterGeo,
    SWAMP_CENTER_X,
    SWAMP_CENTER_Z,
    WATER_LEVEL,
    getTerrainHeight,
    0,
    (wx, wz) => THREE.MathUtils.clamp((SWAMP_RADIUS + 1.8 - distanceToSwampCenter(wx, wz)) / 2.8, 0, 1),
  );
  const swampWaterMesh = new THREE.Mesh(swampWaterGeo, swampWaterBuilt.material);
  swampWaterMesh.position.set(SWAMP_CENTER_X, WATER_LEVEL, SWAMP_CENTER_Z);
  swampWaterMesh.renderOrder = 2;
  group.add(swampWaterMesh);

  // V2 Mountain Stream flat ribbon mesh following RIVER_SAMPLES exactly with directional current flow
  const streamWaterBuilt = createRealisticWaterMaterial({
    shallowColor: 0x4ca6ab,
    deepColor: 0x1e5c6c,
    foamStrength: 0.78,
    flowSpeed: 1.95,
    waveScale: 1.15,
    opacity: 0.86,
  });
  const streamPositions: number[] = [];
  const streamDepths: number[] = [];
  const streamMasks: number[] = [];
  const streamFlows: number[] = [];
  const streamIndices: number[] = [];
  const acrossSegs = 6;
  const halfWidth = 4.6;
  for (let i = 0; i < RIVER_SAMPLES.length; i++) {
    const s = RIVER_SAMPLES[i];
    const nx = -s.tz;
    const nz = s.tx;
    // Fade upstream origin smoothly into hillside bank; merge downstream cleanly into Mirror Lake
    const endFade = i < 3 ? i / 3 : 1.0;
    for (let j = 0; j <= acrossSegs; j++) {
      const u = (j / acrossSegs) * 2 - 1; // -1..+1
      const wx = s.x + nx * u * halfWidth;
      const wz = s.z + nz * u * halfWidth;
      const groundY = getTerrainHeight(wx, wz);
      const bankFade = 1 - THREE.MathUtils.smoothstep(Math.abs(u), 0.55, 1.0);
      streamPositions.push(wx, WATER_LEVEL + 0.01, wz);
      streamDepths.push(Math.max(-0.6, WATER_LEVEL - groundY));
      streamMasks.push(bankFade * endFade);
      streamFlows.push(s.tx * 1.15, s.tz * 1.15);
    }
  }
  const stride = acrossSegs + 1;
  for (let i = 0; i < RIVER_SAMPLES.length - 1; i++) {
    for (let j = 0; j < acrossSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      streamIndices.push(a, c, b, b, c, d);
    }
  }
  const streamGeo = new THREE.BufferGeometry();
  streamGeo.setAttribute('position', new THREE.Float32BufferAttribute(streamPositions, 3));
  streamGeo.setAttribute('aDepth', new THREE.Float32BufferAttribute(streamDepths, 1));
  streamGeo.setAttribute('aMask', new THREE.Float32BufferAttribute(streamMasks, 1));
  streamGeo.setAttribute('aFlow', new THREE.Float32BufferAttribute(streamFlows, 2));
  streamGeo.setIndex(streamIndices);
  streamGeo.computeVertexNormals();
  const streamMesh = new THREE.Mesh(streamGeo, streamWaterBuilt.material);
  streamMesh.renderOrder = 2;
  group.add(streamMesh);

  // Coastal Open Sea plane masked strictly past the curved ocean shoreline (never inland!)
  const seaWaterBuilt = createRealisticWaterMaterial({
    shallowColor: 0x2e8599,
    deepColor: 0x0c3048,
    foamStrength: 0.82,
    flowSpeed: 0.92,
    waveScale: 1.38,
    opacity: 0.91,
  });
  const seaAngle = getSeaAngle();
  const seaGeo = new THREE.PlaneGeometry(720, 480, 64, 48);
  seaGeo.rotateX(-Math.PI / 2);
  const seaCenterDist = SEA_SHORE_DIST + 205;
  const seaCenterX = Math.cos(seaAngle) * seaCenterDist;
  const seaCenterZ = Math.sin(seaAngle) * seaCenterDist;
  const seaRotY = -seaAngle + Math.PI / 2;
  attachWaterDepthAttribute(
    seaGeo,
    seaCenterX,
    seaCenterZ,
    WATER_LEVEL,
    getTerrainHeight,
    seaRotY,
    (wx, wz) => THREE.MathUtils.clamp((getSeaSignedDistance(wx, wz) + 3.5) / 5.5, 0, 1),
  );
  const seaWaterMesh = new THREE.Mesh(seaGeo, seaWaterBuilt.material);
  seaWaterMesh.position.set(seaCenterX, WATER_LEVEL, seaCenterZ);
  seaWaterMesh.rotation.y = seaRotY;
  seaWaterMesh.renderOrder = 2;
  group.add(seaWaterMesh);

  // Populate swimming animated 3D fish schools in Mirror Lake, Alpine Tarn & Open Sea
  const fishes: FishEntity[] = [];
  const spawnFishSchool = (
    cx: number,
    cz: number,
    count: number,
    minR: number,
    maxR: number,
    species: 'trout' | 'salmon' | 'cod',
  ) => {
    for (let i = 0; i < count; i++) {
      const built = createSwimmingFishModel(species);
      const orbitR = minR + rand() * (maxR - minR);
      const ang = rand() * Math.PI * 2;
      const depthY = WATER_LEVEL - 0.36 - rand() * 0.65;
      const fx = cx + Math.cos(ang) * orbitR;
      const fz = cz + Math.sin(ang) * orbitR;
      built.mesh.position.set(fx, depthY, fz);
      const scale = species === 'cod' ? 1.15 + rand() * 0.4 : 0.85 + rand() * 0.45;
      built.mesh.scale.setScalar(scale);
      group.add(built.mesh);
      fishes.push({
        id: `fish_${fishes.length}`,
        mesh: built.mesh,
        tailPivot: built.tailPivot,
        centerX: cx,
        centerZ: cz,
        orbitRadius: orbitR,
        angle: ang,
        speed: (0.28 + rand() * 0.32) * (rand() < 0.5 ? 1 : -1),
        depthY,
        phase: rand() * Math.PI * 2,
        species,
        caughtCooldown: 0,
      });
    }
  };
  spawnFishSchool(LAKE_CENTER_X, LAKE_CENTER_Z, 12, 3.2, LAKE_RADIUS - 4.5, 'trout');
  spawnFishSchool(TARN_CENTER_X, TARN_CENTER_Z, 10, 2.8, TARN_RADIUS - 4.2, 'salmon');
  const seaFishX = Math.cos(seaAngle) * (SEA_SHORE_DIST + 24);
  const seaFishZ = Math.sin(seaAngle) * (SEA_SHORE_DIST + 24);
  spawnFishSchool(seaFishX, seaFishZ, 14, 5.0, 22.0, 'cod');

  // Waterfall cliff rocks framing the cascading stream
  const cliffMat = new THREE.MeshStandardMaterial({
    map: textures.rockColor,
    normalMap: textures.rockNormal,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughness: 0.88,
    color: 0x626862,
  });
  const wfBaseY = WATER_LEVEL - 0.1;
  const cliffGroup = new THREE.Group();
  cliffGroup.position.set(WATERFALL_X, wfBaseY, WATERFALL_Z);
  // Orient cliff & waterfall to face directly toward the lake center
  cliffGroup.rotation.y = Math.atan2(LAKE_CENTER_X - WATERFALL_X, LAKE_CENTER_Z - WATERFALL_Z);

  const cliffSpecs = [
    [-3.6, 4.2, -1.6, 3.4, 5.2, 2.8],
    [3.8, 3.8, -1.4, 3.2, 4.8, 2.6],
    [0.0, 5.5, -3.2, 5.2, 6.2, 3.2],
    [-2.4, 1.5, -0.4, 2.0, 2.2, 1.8],
    [2.5, 1.4, -0.3, 1.9, 2.0, 1.7],
    [0.0, 7.6, -1.5, 2.9, 1.2, 2.0],
  ];
  for (const [cx, cy, cz, sx, sy, sz] of cliffSpecs) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), cliffMat);
    m.position.set(cx, cy, cz);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    m.receiveShadow = true;
    cliffGroup.add(m);
  }
  group.add(cliffGroup);

  // Second smaller alpine waterfall cascading into North Alpine Tarn
  const tarnCliff = cliffGroup.clone();
  tarnCliff.position.set(TARN_WATERFALL_X, WATER_LEVEL - 0.1, TARN_WATERFALL_Z);
  tarnCliff.rotation.y = Math.atan2(TARN_CENTER_X - TARN_WATERFALL_X, TARN_CENTER_Z - TARN_WATERFALL_Z);
  tarnCliff.scale.set(0.82, 0.78, 0.82);
  group.add(tarnCliff);

  // Cascading waterfall ribbon
  const wfGeo = new THREE.PlaneGeometry(4.2, 8.8, 6, 12);
  const wfp = wfGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < wfp.count; i++) {
    const vy = wfp.getY(i);
    const t = 1 - (vy + 4.4) / 8.8; // 0 top, 1 bottom
    wfp.setZ(i, Math.sin(t * Math.PI * 0.5) * 1.65);
  }
  wfGeo.computeVertexNormals();
  const wfMat = new THREE.MeshBasicMaterial({
    map: textures.waterfallTex,
    color: 0xd9f1f5,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const waterfallMesh = new THREE.Mesh(wfGeo, wfMat);
  waterfallMesh.position.set(0, 4.2, 0.2);
  cliffGroup.add(waterfallMesh);

  // Waterfall splash mist sprites
  const waterfallMist: THREE.Sprite[] = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.mistSprite,
        color: 0xe6f2f5,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    );
    s.position.set((i - 2.5) * 1.1, 0.9 + (i % 2) * 0.7, 2.0 + (i % 3) * 0.4);
    s.scale.set(4.5 + (i % 2) * 1.8, 3.2, 1);
    cliffGroup.add(s);
    waterfallMist.push(s);
  }

  // Shoreline reeds & floating lily pads
  const dummy = new THREE.Object3D();
  const reedCount = 160;
  const reedGeo = new THREE.CylinderGeometry(0.015, 0.035, 1.5, 5);
  reedGeo.translate(0, 0.72, 0);
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x5c7138, roughness: 0.88 });
  applyWindSway(reedMat, windUniforms, 1.6, 0.4);
  const reedMesh = new THREE.InstancedMesh(reedGeo, reedMat, reedCount);
  let placedReeds = 0;
  for (let i = 0; i < 500 && placedReeds < reedCount; i++) {
    const a = rand() * Math.PI * 2;
    const rad = LAKE_RADIUS + (rand() - 0.52) * 5.6;
    const rx = LAKE_CENTER_X + Math.cos(a) * rad;
    const rz = LAKE_CENTER_Z + Math.sin(a) * rad;
    const ry = getTerrainHeight(rx, rz);
    if (ry < WATER_LEVEL - 0.55 || ry > WATER_LEVEL + 0.55) continue;
    dummy.position.set(rx, ry - 0.08, rz);
    dummy.rotation.set((rand() - 0.5) * 0.16, rand() * Math.PI * 2, (rand() - 0.5) * 0.16);
    dummy.scale.set(1, 0.72 + rand() * 0.65, 1);
    dummy.updateMatrix();
    reedMesh.setMatrixAt(placedReeds++, dummy.matrix);
  }
  reedMesh.count = placedReeds;
  reedMesh.instanceMatrix.needsUpdate = true;
  reedMesh.computeBoundingSphere();
  group.add(reedMesh);

  const lilyGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.03, 10, 1, false, 0, Math.PI * 1.82);
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0x3b6e42, roughness: 0.55 });
  const lilyMesh = new THREE.InstancedMesh(lilyGeo, lilyMat, 28);
  for (let i = 0; i < 28; i++) {
    const a = rand() * Math.PI * 2;
    const r = 4 + rand() * (LAKE_RADIUS - 7.5);
    dummy.position.set(LAKE_CENTER_X + Math.cos(a) * r, WATER_LEVEL + 0.03, LAKE_CENTER_Z + Math.sin(a) * r);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.65 + rand() * 0.72);
    dummy.updateMatrix();
    lilyMesh.setMatrixAt(i, dummy.matrix);
  }
  lilyMesh.instanceMatrix.needsUpdate = true;
  lilyMesh.computeBoundingSphere();
  group.add(lilyMesh);

  // ---------------------------------------------------------------------------
  // 5. Towering Normal-Mapped Root-Flared Pines & Airy Deciduous Trees
  // ---------------------------------------------------------------------------
  const pinePositions: Array<{ x: number; y: number; z: number; s: number; ry: number; leanX: number; leanZ: number }> = [];
  const decPositions: Array<{ x: number; y: number; z: number; s: number; ry: number }> = [];

  const isSpotFreeForTree = (x: number, z: number, minDist: number): boolean => {
    for (const t of trees) {
      if (Math.hypot(x - t.x, z - t.z) < minDist) return false;
    }
    return true;
  };

  for (let attempt = 0; attempt < 3800 && pinePositions.length + decPositions.length < 620; attempt++) {
    const angle = rand() * Math.PI * 2;
    const r = Math.pow(rand(), 0.62) * (WORLD_PLAY_RADIUS + 42);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;

    if (isInAnyDeepWaterBody(x, z, 2.9)) continue;
    if (distanceToRiverChannel(x, z) < 5.6) continue;
    if (Math.hypot(x - WATERFALL_X, z - WATERFALL_Z) < 8.5) continue;
    if (Math.hypot(x - TARN_WATERFALL_X, z - TARN_WATERFALL_Z) < 7.5) continue;
    // Keep active per-seed airplane crash site clearing open for the split wreckage!
    if (Math.hypot(x - activeCrash.x, z - activeCrash.z) < CRASH_SITE_RADIUS - 1.5) continue;
    // Keep cave entrances (-2, -34) & Timberwolf Cavern (-88, -12) and Ranger Outpost (84, -64) clear of trunks
    if (Math.hypot(x - -2, z - -34) < 9.5) continue;
    if (Math.hypot(x - -88, z - -12) < 9.5) continue;
    if (Math.hypot(x - 84, z - -64) < 8.5) continue;
    if (isInClearing(x, z, 0.96)) continue;
    if (getTrailInfluence(x, z) > 0.35) continue;
    // Keep swamp eerie & sparser for visual variety
    if (isInSwamp(x, z, 0) && rand() < 0.55) continue;
    const minSpacing = r > WORLD_PLAY_RADIUS - 10 ? 4.8 : 5.8;
    if (!isSpotFreeForTree(x, z, minSpacing)) continue;

    const y = getTerrainHeight(x, z);
    const slope = getTerrainSlope(x, z);
    if (slope > 0.85) continue;

    const isPine = rand() < 0.74 || r > WORLD_PLAY_RADIUS - 6;
    const scale = 0.72 + rand() * 0.68;
    const id = `tree_${trees.length}`;
    const ry = rand() * Math.PI * 2;
    const leanX = isPine ? (rand() - 0.5) * 0.05 : 0;
    const leanZ = isPine ? (rand() - 0.5) * 0.05 : 0;
    const instIdx = isPine ? pinePositions.length : decPositions.length;

    if (isPine) {
      pinePositions.push({
        x, y, z, s: scale,
        ry,
        leanX,
        leanZ,
      });
    } else {
      decPositions.push({ x, y, z, s: scale, ry });
    }

    const maxHp = isPine ? 5 : 4;
    trees.push({
      id,
      x,
      y,
      z,
      radius: (isPine ? 0.58 : 0.62) * scale,
      height: (isPine ? 14.5 : 8.2) * scale,
      kind: isPine ? 'pine' : 'deciduous',
      instanceIndex: instIdx,
      scale,
      rotationY: ry,
      leanX,
      leanZ,
      harvested: false,
      woodLeft: maxHp,
      hp: maxHp,
      maxHp,
    });

    cylColliders.push({
      id,
      x,
      z,
      radius: (isPine ? 0.52 : 0.56) * scale,
      kind: 'tree',
    });
  }

  // Pine trunks (flared deep-furrowed bark with normal map!)
  const pineCount = pinePositions.length;
  const pineTrunkGeo = createFlaredPineTrunkGeometry();
  const pineTrunkMat = new THREE.MeshStandardMaterial({
    map: textures.pineBarkColor,
    normalMap: textures.pineBarkNormal,
    normalScale: new THREE.Vector2(2.1, 2.1),
    roughness: 0.95,
    metalness: 0.01,
  });
  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, pineTrunkMat, pineCount);
  pineTrunks.castShadow = true;
  pineTrunks.receiveShadow = true;

  // Pine feathery alpha-tested boughs with organic wind sway
  const pineCanopyGeo = createPineCanopyGeometry();
  const pineCanopyMat = new THREE.MeshStandardMaterial({
    map: textures.pineBranchCard,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.0,
    color: 0xffffff,
  });
  applyWindSway(pineCanopyMat, windUniforms, 14.0, 0.0);
  const pineCanopies = new THREE.InstancedMesh(pineCanopyGeo, pineCanopyMat, pineCount);
  pineCanopies.castShadow = true;
  pineCanopies.receiveShadow = true;

  for (let i = 0; i < pineCount; i++) {
    const p = pinePositions[i];
    dummy.position.set(p.x, p.y - 0.12, p.z);
    dummy.rotation.set(p.leanX, p.ry, p.leanZ);
    const sx = p.s * (0.9 + rand() * 0.22);
    const sy = p.s * (0.88 + rand() * 0.28);
    dummy.scale.set(sx, sy, sx);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(i, dummy.matrix);
    pineCanopies.setMatrixAt(i, dummy.matrix);

    const shade = 0.64 + rand() * 0.48;
    const speciesRoll = rand();
    // Mix deep Pacific spruce, tall Douglas fir, sunlit coastal pine, warm cedar & frosty alpine blue-spruce
    const col =
      speciesRoll < 0.24
        ? new THREE.Color(shade * 0.72, shade * 0.94, shade * 0.68) // coastal spruce
        : speciesRoll < 0.48
          ? new THREE.Color(shade * 0.98, shade * 1.06, shade * 0.76) // sunlit lodgepole pine
          : speciesRoll < 0.72
            ? new THREE.Color(shade * 0.68, shade * 0.92, shade * 0.92) // blue alpine fir
            : new THREE.Color(shade * 0.86, shade * 0.96, shade * 0.64); // western red cedar
    pineCanopies.setColorAt(i, col);
    // Distinct height/width silhouettes per conifer species
    const heightMul = speciesRoll < 0.24 ? 1.16 : speciesRoll < 0.48 ? 0.94 : speciesRoll < 0.72 ? 1.08 : 0.86;
    const widthMul = speciesRoll < 0.24 ? 0.84 : speciesRoll < 0.48 ? 1.04 : speciesRoll < 0.72 ? 0.9 : 1.15;
    dummy.scale.set(sx * widthMul, sy * heightMul, sx * widthMul);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(i, dummy.matrix);
    pineCanopies.setMatrixAt(i, dummy.matrix);
  }
  pineTrunks.instanceMatrix.needsUpdate = true;
  pineTrunks.computeBoundingSphere();
  pineCanopies.instanceMatrix.needsUpdate = true;
  if (pineCanopies.instanceColor) pineCanopies.instanceColor.needsUpdate = true;
  pineCanopies.computeBoundingSphere();
  group.add(pineTrunks, pineCanopies);
  shadowCasters.push(pineTrunks, pineCanopies);

  // Deciduous trunks & airy alpha-tested leaf sprays
  const decCount = decPositions.length;
  const decTrunkGeo = new THREE.CylinderGeometry(0.14, 0.36, 5.0, 9);
  decTrunkGeo.translate(0, 2.35, 0);
  const decTrunkMat = new THREE.MeshStandardMaterial({
    map: textures.birchBarkColor,
    normalMap: textures.birchBarkNormal,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughness: 0.89,
  });
  const decTrunks = new THREE.InstancedMesh(decTrunkGeo, decTrunkMat, decCount);
  decTrunks.castShadow = true;
  decTrunks.receiveShadow = true;

  const decCanopyGeo = createDeciduousCanopyGeometry();
  const decCanopyMat = new THREE.MeshStandardMaterial({
    map: textures.deciduousLeafCard,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.8,
    metalness: 0.0,
    color: 0xffffff,
  });
  applyWindSway(decCanopyMat, windUniforms, 8.0, 1.5);
  const decCanopies = new THREE.InstancedMesh(decCanopyGeo, decCanopyMat, decCount);
  decCanopies.castShadow = true;
  decCanopies.receiveShadow = true;

  for (let i = 0; i < decCount; i++) {
    const p = decPositions[i];
    dummy.position.set(p.x, p.y - 0.14, p.z);
    dummy.rotation.set(0, p.ry, 0);
    dummy.scale.setScalar(p.s);
    dummy.updateMatrix();
    decTrunks.setMatrixAt(i, dummy.matrix);
    decCanopies.setMatrixAt(i, dummy.matrix);

    const sp = rand();
    const tone = 0.78 + rand() * 0.35;
    // White birch lime, sugar maple crimson-amber, golden aspen & deep oak canopies
    decCanopies.setColorAt(
      i,
      sp > 0.78
        ? new THREE.Color(1.12 * tone, 0.72 * tone, 0.36 * tone) // autumn maple
        : sp > 0.56
          ? new THREE.Color(1.06 * tone, 0.92 * tone, 0.42 * tone) // golden aspen
          : new THREE.Color(0.8 * tone, 0.98 * tone, 0.68 * tone), // lush birch/oak
    );
  }
  decTrunks.instanceMatrix.needsUpdate = true;
  decTrunks.computeBoundingSphere();
  decCanopies.instanceMatrix.needsUpdate = true;
  if (decCanopies.instanceColor) decCanopies.instanceColor.needsUpdate = true;
  decCanopies.computeBoundingSphere();
  group.add(decTrunks, decCanopies);
  shadowCasters.push(decTrunks, decCanopies);

  // ---------------------------------------------------------------------------
  // 6. Mossy Boulders, Fallen Logs & Forest Floor Debris
  // ---------------------------------------------------------------------------
  const boulderCount = 86;
  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const boulderMat = new THREE.MeshStandardMaterial({
    map: textures.rockColor,
    normalMap: textures.rockNormal,
    normalScale: new THREE.Vector2(1.8, 1.8),
    roughness: 0.89,
    metalness: 0.06,
  });
  const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
  boulders.castShadow = true;
  boulders.receiveShadow = true;
  let bIdx = 0;
  for (let i = 0; i < 480 && bIdx < boulderCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 10 + Math.pow(rand(), 0.72) * (WORLD_PLAY_RADIUS - 8);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (isInAnyDeepWaterBody(x, z, 0.5) || distanceToRiverChannel(x, z) < 3.8) continue;
    if (Math.hypot(x - activeCrash.x, z - activeCrash.z) < CRASH_SITE_RADIUS - 2.0) continue;
    if (Math.hypot(x - -2, z - -34) < 9.0 || Math.hypot(x - -88, z - -12) < 9.0) continue;
    if (Math.hypot(x, z) < 9.5 || getTrailInfluence(x, z) > 0.45) continue;
    if (!isSpotFreeForTree(x, z, 2.6)) continue;

    const y = getTerrainHeight(x, z);
    const sx = 0.85 + rand() * 1.45;
    const sy = 0.58 + rand() * 0.9;
    const sz = 0.85 + rand() * 1.35;
    dummy.position.set(x, y + sy * 0.3, z);
    dummy.rotation.set(rand() * 0.6, rand() * Math.PI * 2, rand() * 0.6);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    boulders.setMatrixAt(bIdx, dummy.matrix);
    const shade = 0.72 + rand() * 0.36;
    boulders.setColorAt(bIdx, new THREE.Color(shade, shade * 1.02, shade * 0.97));

    cylColliders.push({
      id: `rock_${bIdx}`,
      x,
      z,
      radius: Math.max(sx, sz) * 0.78,
      kind: 'rock',
    });
    bIdx++;
  }
  boulders.count = bIdx;
  boulders.instanceMatrix.needsUpdate = true;
  if (boulders.instanceColor) boulders.instanceColor.needsUpdate = true;
  boulders.computeBoundingSphere();
  group.add(boulders);
  shadowCasters.push(boulders);

  // Decorative mossy fallen logs
  const logCount = 24;
  for (let i = 0; i < logCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 12 + rand() * (WORLD_PLAY_RADIUS - 24);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (isInActualWater(x, z, 2.2) || Math.hypot(x, z) < 10.5 || getTrailInfluence(x, z) > 0.35) continue;
    if (Math.hypot(x - activeCrash.x, z - activeCrash.z) < CRASH_SITE_RADIUS - 1.0) continue;
    const y = getTerrainHeight(x, z);
    const len = 3.8 + rand() * 2.4;
    const log = createFallenLogMesh(textures, len, 0.34 + rand() * 0.12);
    const ry = rand() * Math.PI * 2;
    log.position.set(x, y - 0.04, z);
    log.rotation.y = ry;
    group.add(log);
    boxColliders.push({
      id: `log_${i}`,
      x,
      z,
      halfW: len * 0.48,
      halfD: 0.42,
      rotation: ry,
      kind: 'log',
    });
  }

  // Mossy floor mounds (catch warm golden god-ray highlights like IMG_1449!)
  const moundGeo = new THREE.SphereGeometry(1.15, 10, 8);
  moundGeo.scale(1.25, 0.4, 1.0);
  const moundMat = new THREE.MeshStandardMaterial({
    map: textures.groundColor,
    normalMap: textures.groundNormal,
    color: 0x45632f,
    roughness: 0.96,
  });
  const mounds = new THREE.InstancedMesh(moundGeo, moundMat, 48);
  mounds.receiveShadow = true;
  for (let i = 0; i < 48; i++) {
    const a = rand() * Math.PI * 2;
    const r = 6 + rand() * 72;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (isInActualWater(x, z, 1.4)) continue;
    const y = getTerrainHeight(x, z);
    dummy.position.set(x, y - 0.06, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.65 + rand() * 0.85);
    dummy.updateMatrix();
    mounds.setMatrixAt(i, dummy.matrix);
  }
  mounds.instanceMatrix.needsUpdate = true;
  mounds.computeBoundingSphere();
  group.add(mounds);

  // ---------------------------------------------------------------------------
  // 7. Dense Lush Ferns, Alpha-Tested Grass Clumps & Undergrowth Shrubs
  // ---------------------------------------------------------------------------
  const fernTotal = 340;
  const fernGeo = createFernRosetteGeometry();
  const fernMat = new THREE.MeshStandardMaterial({
    map: textures.fernFrondCard,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.0,
    color: 0xffffff,
  });
  applyWindSway(fernMat, windUniforms, 0.7, 2.3);
  const fernMesh = new THREE.InstancedMesh(fernGeo, fernMat, fernTotal);
  fernMesh.receiveShadow = true;
  let fIdx = 0;
  for (let i = 0; i < 1200 && fIdx < fernTotal; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.pow(rand(), 0.76) * (WORLD_PLAY_RADIUS - 4);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (isInActualWater(x, z, 1.4) || getTrailInfluence(x, z) > 0.55) continue;
    const y = getTerrainHeight(x, z);
    if (y > 8.5 || y < WATER_LEVEL + 0.18) continue;
    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.7 + rand() * 0.85);
    dummy.updateMatrix();
    fernMesh.setMatrixAt(fIdx, dummy.matrix);
    const shade = 0.72 + rand() * 0.44;
    fernMesh.setColorAt(fIdx, new THREE.Color(shade * 0.96, shade * 1.08, shade * 0.76));
    fIdx++;
  }
  fernMesh.count = fIdx;
  fernMesh.instanceMatrix.needsUpdate = true;
  if (fernMesh.instanceColor) fernMesh.instanceColor.needsUpdate = true;
  fernMesh.computeBoundingSphere();
  group.add(fernMesh);

  const grassTotal = 1150;
  const grassGeo = createGrassClumpGeometry();
  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grassTuftCard,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.84,
    metalness: 0.0,
    color: 0xffffff,
  });
  applyWindSway(grassMat, windUniforms, 0.55, 0.9);
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassTotal);
  grassMesh.receiveShadow = true;
  let gIdx = 0;
  for (let i = 0; i < 3200 && gIdx < grassTotal; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.pow(rand(), 0.74) * (WORLD_PLAY_RADIUS - 2);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (isInActualWater(x, z, 1.2) || getTrailInfluence(x, z) > 0.65) continue;
    const y = getTerrainHeight(x, z);
    if (y > 9.0 || y < WATER_LEVEL + 0.18) continue;

    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const gs = 0.72 + rand() * 0.96;
    dummy.scale.set(gs, gs * (0.85 + rand() * 0.5), gs);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(gIdx, dummy.matrix);
    const meadowBias = getMeadowInfluence(x, z);
    const tone = 0.72 + rand() * 0.42;
    grassMesh.setColorAt(
      gIdx,
      new THREE.Color(
        (0.8 + meadowBias * 0.16) * tone,
        (0.95 + meadowBias * 0.1) * tone,
        (0.62 - meadowBias * 0.06) * tone,
      ),
    );
    gIdx++;
  }
  grassMesh.count = gIdx;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  group.add(grassMesh);

  // Lush airy shrub undergrowth using deciduous leaf cards
  const shrubTotal = 160;
  const shrubParts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const p = new THREE.PlaneGeometry(1.45, 1.15);
    p.translate(0, 0.52, 0);
    p.rotateY((k / 4) * Math.PI);
    shrubParts.push(p);
  }
  const shrubGeo = mergeGeometries(shrubParts, false)!;
  const shrubMat = new THREE.MeshStandardMaterial({
    map: textures.deciduousLeafCard,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.85,
    color: 0x5c7f43,
  });
  applyWindSway(shrubMat, windUniforms, 1.0, 3.1);
  const shrubMesh = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubTotal);
  let sIdx = 0;
  for (let i = 0; i < 600 && sIdx < shrubTotal; i++) {
    const a = rand() * Math.PI * 2;
    const r = 8 + rand() * (WORLD_PLAY_RADIUS - 12);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (isInActualWater(x, z, 1.9) || isInClearing(x, z, 0.62) || getTrailInfluence(x, z) > 0.4) continue;
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.2) continue;
    dummy.position.set(x, y - 0.06, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.68 + rand() * 0.72);
    dummy.updateMatrix();
    shrubMesh.setMatrixAt(sIdx, dummy.matrix);
    sIdx++;
  }
  shrubMesh.count = sIdx;
  shrubMesh.instanceMatrix.needsUpdate = true;
  shrubMesh.computeBoundingSphere();
  group.add(shrubMesh);

  // ---------------------------------------------------------------------------
  // 8. Interactive Collectible Resource Nodes + V2 Biomes, Camps & Landmarks
  // ---------------------------------------------------------------------------
  // Shared invisible hit-box geometry & material across all resource pickups (avoids dozens of duplicate GPU allocations)
  const sharedResourceProxyGeo = new THREE.BoxGeometry(1.15, 0.95, 1.15);
  const sharedResourceProxyMat = new THREE.MeshBasicMaterial({ visible: false });

  const addNode = (id: string, type: ResourceType, x: number, z: number, amount: number) => {
    const y = getTerrainHeight(x, z);
    let mesh: THREE.Group;
    let berriesGroup: THREE.Group | undefined;

    if (type === 'logs') {
      mesh = createHeavyLogMesh(textures, 1.55);
    } else if (type === 'wood') {
      mesh = createWoodPickupMesh(textures);
    } else if (type === 'stone') {
      mesh = createStonePickupMesh(textures);
    } else if (type === 'branches' || type === 'sticks') {
      mesh = createBranchPickupMesh(textures);
    } else if (type === 'flint') {
      mesh = createFlintPickupMesh(textures);
    } else if (type === 'iron_ore') {
      mesh = createIronOreVeinMesh(textures);
    } else if (type === 'herbs') {
      mesh = createHerbClusterMesh();
    } else if (type === 'feathers') {
      mesh = createFeatherNestMesh();
    } else if (type === 'pine_resin') {
      mesh = createResinNodeMesh(textures);
    } else if (type === 'fiber') {
      mesh = createFiberPickupMesh(textures);
    } else if (type === 'mushrooms') {
      mesh = createMushroomPickupMesh();
    } else if (type === 'blueberries') {
      const bb = createBerryBushMesh(textures, 0x3b63bd, 0x0e1d42);
      mesh = bb.group;
      berriesGroup = bb.berries;
      cylColliders.push({ id: `${id}_col`, x, z, radius: 0.34, kind: 'bush' });
    } else if (type === 'blackberries') {
      const bb = createBerryBushMesh(textures, 0x4b2a66, 0x1a0b28);
      mesh = bb.group;
      berriesGroup = bb.berries;
      cylColliders.push({ id: `${id}_col`, x, z, radius: 0.34, kind: 'bush' });
    } else {
      const bb = createBerryBushMesh(textures);
      mesh = bb.group;
      berriesGroup = bb.berries;
      cylColliders.push({ id: `${id}_col`, x, z, radius: 0.34, kind: 'bush' });
    }

    mesh.position.set(x, y, z);
    mesh.rotation.y = rand() * Math.PI * 2;
    mesh.userData = { nodeId: id, resourceType: type };

    const proxy = new THREE.Mesh(sharedResourceProxyGeo, sharedResourceProxyMat);
    proxy.position.y = 0.45;
    proxy.userData = { nodeId: id, resourceType: type };
    mesh.add(proxy);
    resourceTargets.push(proxy);

    group.add(mesh);
    resourceNodes.push({
      id,
      type,
      x,
      y,
      z,
      amount,
      harvested: false,
      mesh,
      berriesGroup,
    });
  };

  // Two-piece Airplane Crash Site + 10 Collectible Survival Loot Supplies at the active per-seed location
  // Invisible hull barrier removed so players can walk freely through and around the wreckage
  const crashSite = createAirplaneCrashSite(textures, activeCrash.x, activeCrash.z, getTerrainHeight);
  group.add(crashSite.group);
  const crashLootNodes: CrashLootNode[] = [];
  const crashLootTargets: THREE.Object3D[] = [];
  const crashLootSpecs: Array<{
    id: string;
    itemId: ItemId;
    qty: number;
    ox: number;
    oz: number;
    oy?: number;
    meta?: { durability?: number; fuel?: number };
  }> = [
    // Inside towering wide-body forward cabin aisle (elevated +0.22m flush onto carpet)
    { id: 'crash_axe', itemId: 'axe', qty: 1, ox: -5.36, oz: -8.56, oy: 0.22, meta: { durability: 100 } },
    { id: 'crash_food_1', itemId: 'packaged_food', qty: 1, ox: -4.34, oz: -12.12, oy: 0.22 },
    { id: 'crash_med_1', itemId: 'medicine', qty: 1, ox: -3.32, oz: -15.68, oy: 0.22 },
    // Outside open torn fuselage gap & debris field
    { id: 'crash_lighter', itemId: 'lighter', qty: 1, ox: -1.1, oz: 0.2, meta: { fuel: 80 } },
    { id: 'crash_water_1', itemId: 'water', qty: 1, ox: 0.8, oz: -1.8 },
    { id: 'crash_water_3', itemId: 'water', qty: 1, ox: 7.4, oz: -0.5 },
    { id: 'crash_food_3', itemId: 'packaged_food', qty: 1, ox: -9.2, oz: 3.8 },
    // Inside towering wide-body rear cabin aisle (elevated +0.22m flush onto carpet)
    { id: 'crash_food_2', itemId: 'packaged_food', qty: 1, ox: 2.65, oz: 8.31, oy: 0.22 },
    { id: 'crash_med_2', itemId: 'medicine', qty: 1, ox: 3.53, oz: 11.91, oy: 0.22 },
    { id: 'crash_water_2', itemId: 'water', qty: 1, ox: 4.41, oz: 15.5, oy: 0.22 },
  ];
  for (const spec of crashLootSpecs) {
    let lx = activeCrash.x + spec.ox;
    let lz = activeCrash.z + spec.oz;
    const cabinY = getAirplaneCabinFloorY(lx, lz, crashSite.cabinZones);
    let ly: number;
    if (cabinY !== null) {
      ly = cabinY;
    } else {
      const pushed = pushPointOutsideCrashHull(lx, lz, crashSite.colliders, 0.55);
      lx = pushed.x;
      lz = pushed.z;
      ly = getTerrainHeight(lx, lz);
    }
    const mesh = createCrashLootMesh(textures, spec.itemId);
    mesh.position.set(lx, ly, lz);
    mesh.rotation.y = rand() * Math.PI * 2;
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.7, 0.55),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    proxy.position.y = 0.28;
    proxy.userData = { crashLootId: spec.id };
    mesh.add(proxy);
    group.add(mesh);
    crashLootTargets.push(proxy);
    crashLootNodes.push({
      id: spec.id,
      itemId: spec.itemId,
      qty: spec.qty,
      x: lx,
      y: ly,
      z: lz,
      collected: false,
      meta: spec.meta,
      mesh,
      proxy,
    });
  }

  // Starter nodes — clearly separating small floor STICKS from heavy LOGS!
  const starterNodes: Array<[ResourceType, number, number, number]> = [
    ['sticks', -3.6, -5.2, 2],
    ['sticks', 4.8, -4.4, 2],
    ['sticks', -6.8, 2.2, 2],
    ['sticks', 6.5, 4.1, 2],
    ['sticks', 0.8, -8.5, 2],
    ['stone', 3.4, -7.2, 2],
    ['stone', -5.4, -1.8, 2],
    ['stone', 7.2, -1.5, 2],
    ['stone', -2.2, 6.2, 2],
    ['berries', -8.0, -5.5, 1],
    ['sticks', -4.2, 4.8, 2],
    ['sticks', 5.2, 1.2, 2],
    ['fiber', -9.2, 0.8, 2],
    ['mushrooms', -1.8, -9.8, 1],
    ['logs', -10.5, 11.2, 2],
    ['sticks', -12.4, 15.6, 2],
    ['fiber', -14.2, 12.2, 2],
  ];
  starterNodes.forEach(([type, x, z, amt], idx) => {
    addNode(`starter_${type}_${idx}`, type, x, z, amt);
  });

  // Abandoned Campsites (Hunter's Rest & East Trail Camp)
  const camps: Array<{ x: number; z: number; rot: number; id: string }> = [
    { x: -36, z: -24, rot: 0.45, id: 'camp_hunters_rest' },
    { x: 56, z: 36, rot: -0.65, id: 'camp_east_trail' },
  ];
  for (const camp of camps) {
    const cg = createAbandonedCampGroup(textures);
    cg.position.set(camp.x, getTerrainHeight(camp.x, camp.z), camp.z);
    cg.rotation.y = camp.rot;
    group.add(cg);
    cylColliders.push({ id: `${camp.id}_tent`, x: camp.x, z: camp.z, radius: 1.8, kind: 'camp' });
    // Bonus loot supplies tucked near abandoned campsites
    addNode(`${camp.id}_wood`, 'wood', camp.x - 2.6, camp.z + 2.8, 3);
    addNode(`${camp.id}_flint`, 'flint', camp.x + 2.4, camp.z - 2.5, 2);
    addNode(`${camp.id}_fiber`, 'fiber', camp.x - 3.8, camp.z - 1.2, 2);
    if (camp.id === 'camp_hunters_rest') {
      addNode(`${camp.id}_berries`, 'blackberries', camp.x + 4.4, camp.z + 3.0, 1);
    }
  }

  // Ancient Natural Landmark: Southern Monolith Standing Stones
  const monolith = createLandmarkCairnGroup(textures);
  monolith.position.set(-16, getTerrainHeight(-16, 88), 88);
  group.add(monolith);
  cylColliders.push({ id: 'landmark_monolith', x: -16, z: 88, radius: 2.2, kind: 'rock' });
  addNode('monolith_flint', 'flint', -12.5, 86.2, 2);
  addNode('monolith_mushrooms', 'mushrooms', -19.2, 89.5, 2);

  // Western Landmark: Wolf God Cavern (-88, -12) — Flint & Mushroom hotspot beside real walk-in cave mouth
  addNode('cavern_flint', 'flint', -83.5, -8.5, 2);
  addNode('cavern_mushrooms', 'mushrooms', -84.2, -14.8, 2);

  // Register solid rock flank walls & boulders for both walk-in caves so players/creatures cannot pass through rock
  const caveCols = getCaveSurfaceColliders();
  for (const cc of caveCols.cylinders) cylColliders.push(cc);
  for (const cb of caveCols.boxes) boxColliders.push(cb);

  // North-East Landmark: Ranger Outpost (84, -64) — Herbs, Feathers & Pine Resin
  const outpostGroup = createRangerOutpostGroup(textures);
  outpostGroup.position.set(84, getTerrainHeight(84, -64), -64);
  outpostGroup.rotation.y = -0.52;
  group.add(outpostGroup);
  cylColliders.push({ id: 'landmark_outpost', x: 84, z: -64, radius: 2.45, kind: 'camp' });
  addNode('outpost_herbs', 'herbs', 80.2, -61.8, 2);
  addNode('outpost_feathers', 'feathers', 87.6, -65.2, 3);
  addNode('outpost_resin', 'pine_resin', 81.4, -67.8, 2);
  addNode('outpost_wood', 'wood', 86.4, -60.4, 3);

  // Subtle muddy animal hoof/paw tracks near trails & clearings
  const trackMat = new THREE.MeshBasicMaterial({
    color: 0x3b2c1e,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const trackGeo = new THREE.CircleGeometry(0.14, 6);
  trackGeo.rotateX(-Math.PI / 2);
  const trackAnchors = [
    [-22, -16], [-18, -13], [48, 32], [62, 42], [-8, 52], [-42, 34], [6, -56],
  ];
  for (const [tx, tz] of trackAnchors) {
    for (let s = 0; s < 5; s++) {
      const px = tx + s * 1.15 + (s % 2) * 0.25;
      const pz = tz + s * 0.72;
      const p = new THREE.Mesh(trackGeo, trackMat);
      p.position.set(px, getTerrainHeight(px, pz) + 0.03, pz);
      group.add(p);
    }
  }

  let nodeSeq = 0;
  const scatter = (
    type: ResourceType,
    count: number,
    amount: number,
    biomeCenter?: { x: number; z: number; r: number },
  ) => {
    let placed = 0;
    for (let i = 0; i < count * 14 && placed < count; i++) {
      let x = 0;
      let z = 0;
      if (biomeCenter && i < count * 5) {
        const a = rand() * Math.PI * 2;
        const r = 3 + rand() * biomeCenter.r;
        x = biomeCenter.x + Math.cos(a) * r;
        z = biomeCenter.z + Math.sin(a) * r;
      } else if (i < count * 2 && (type === 'berries' || type === 'wood')) {
        const c = FOREST_CLEARINGS[1 + Math.floor(rand() * (FOREST_CLEARINGS.length - 1))];
        const a = rand() * Math.PI * 2;
        const r = 2 + rand() * c.radius * 0.9;
        x = c.x + Math.cos(a) * r;
        z = c.z + Math.sin(a) * r;
      } else {
        const a = rand() * Math.PI * 2;
        const r = 12 + rand() * (WORLD_PLAY_RADIUS - 18);
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
      }
      if (isInActualWater(x, z, 1.8)) continue;
      if (getTerrainHeight(x, z) < WATER_LEVEL + 0.18) continue;
      if (resourceNodes.some((n) => Math.hypot(x - n.x, z - n.z) < 3.4)) continue;
      if (trees.some((t) => Math.hypot(x - t.x, z - t.z) < 1.8)) continue;
      addNode(`node_${type}_${nodeSeq++}`, type, x, z, amount);
      placed++;
    }
  };

  scatter('wood', 42, 2);
  scatter('stone', 34, 2);

  // Dry-land berry bushes scattered freely across the ENTIRE forest (meadows, trails, valleys, clearings, outer woods)
  const berrySpecies: ResourceType[] = ['berries', 'blueberries', 'blackberries'];
  let berriesPlaced = 0;
  const berryTarget = 42;
  for (let attempt = 0; attempt < berryTarget * 18 && berriesPlaced < berryTarget; attempt++) {
    const a = rand() * Math.PI * 2;
    const r = 10 + Math.sqrt(rand()) * (WORLD_PLAY_RADIUS - 14);
    const bx = Math.cos(a) * r;
    const bz = Math.sin(a) * r;
    if (Math.hypot(bx - activeCrash.x, bz - activeCrash.z) < 11.5) continue;
    if (isInActualWater(bx, bz, 1.8)) continue;
    const by = getTerrainHeight(bx, bz);
    if (by < WATER_LEVEL + 0.25 || getTerrainSlope(bx, bz) > 0.85) continue;
    if (resourceNodes.some((n) => Math.hypot(bx - n.x, bz - n.z) < 3.6)) continue;
    if (trees.some((tr) => Math.hypot(bx - tr.x, bz - tr.z) < 1.9)) continue;
    const bType = berrySpecies[Math.floor(rand() * berrySpecies.length)];
    addNode(`node_berry_${berriesPlaced}_${nodeSeq++}`, bType, bx, bz, 2);
    berriesPlaced++;
  }
  scatter('branches', 32, 2);
  scatter('flint', 20, 2, { x: 10, z: -88, r: 24 });
  scatter('herbs', 18, 2, { x: MEADOW_CENTER_X, z: MEADOW_CENTER_Z, r: 28 });
  scatter('feathers', 16, 3);
  scatter('pine_resin', 18, 2);
  scatter('fiber', 58, 2);
  scatter('fiber', 24, 2, { x: SWAMP_CENTER_X, z: SWAMP_CENTER_Z, r: 28 });
  scatter('mushrooms', 8, 2, { x: SWAMP_CENTER_X, z: SWAMP_CENTER_Z, r: 30 });

  for (let i = 0; i < 8; i++) {
    const a = rand() * Math.PI * 2;
    const rad = LAKE_RADIUS + 2.6 + rand() * 3.0;
    const x = LAKE_CENTER_X + Math.cos(a) * rad;
    const z = LAKE_CENTER_Z + Math.sin(a) * rad;
    if (getTerrainHeight(x, z) > WATER_LEVEL + 0.1) {
      addNode(`shore_stone_${i}`, 'stone', x, z, 2);
    }
  }

  // ---------------------------------------------------------------------------
  // 9. Volumetric-Style Crepuscular God Rays (IMG_1449!)
  // ---------------------------------------------------------------------------
  const godRaysGroup = new THREE.Group();
  const godRayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0xffe0a2) },
      uOpacity: { value: 0.13 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float sideFade = sin(vUv.x * 3.14159);
        float lenFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
        float alpha = sideFade * sideFade * lenFade * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  for (let i = 0; i < 8; i++) {
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(5.5 + (i % 3) * 2.4, 34), godRayMat);
    shaft.position.set((i - 3.5) * 6.5, 11, (i % 2 === 0 ? -4 : 4) * 2.2);
    shaft.rotation.y = i * 0.4;
    shaft.renderOrder = 4;
    godRaysGroup.add(shaft);
  }
  group.add(godRaysGroup);

  // ---------------------------------------------------------------------------
  // 10. Low Drifting Valley Mist Clouds (IMG_1448!)
  // ---------------------------------------------------------------------------
  const valleyMist: THREE.Sprite[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rad = i < 6 ? 10 + i * 3.5 : 46 + (i % 5) * 14;
    const mx = i < 6 ? LAKE_CENTER_X + Math.cos(a) * rad : Math.cos(a) * rad;
    const mz = i < 6 ? LAKE_CENTER_Z + Math.sin(a) * rad : Math.sin(a) * rad;
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.mistSprite,
        color: 0xd8e4e0,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      }),
    );
    s.position.set(mx, Math.max(WATER_LEVEL + 2.8, getTerrainHeight(mx, mz) + 3.4), mz);
    const sc = i < 6 ? 26 : 44 + (i % 3) * 16;
    s.scale.set(sc, sc * 0.36, 1);
    s.userData = { baseX: mx, baseZ: mz, phase: i * 1.1 };
    group.add(s);
    valleyMist.push(s);
  }

  // ---------------------------------------------------------------------------
  // 11. 3D Rain Streaks System (IMG_1450!)
  // ---------------------------------------------------------------------------
  const rainCount = 900;
  const rainPos = new Float32Array(rainCount * 6);
  const rainBase = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    const x = (rand() - 0.5) * 44;
    const y = rand() * 24;
    const z = (rand() - 0.5) * 44;
    rainBase[i * 3] = x;
    rainBase[i * 3 + 1] = y;
    rainBase[i * 3 + 2] = z;
    rainPos[i * 6] = x;
    rainPos[i * 6 + 1] = y;
    rainPos[i * 6 + 2] = z;
    rainPos[i * 6 + 3] = x - 0.16;
    rainPos[i * 6 + 4] = y - 1.15;
    rainPos[i * 6 + 5] = z - 0.08;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xc2d4e0,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.renderOrder = 6;
  group.add(rainLines);

  // ---------------------------------------------------------------------------
  // 12. Distant Soaring Birds Overhead
  // ---------------------------------------------------------------------------
  const birds = new THREE.Group();
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x1a221f, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const bird = new THREE.Group();
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.24), birdMat);
    lw.position.x = -0.45;
    lw.rotation.x = Math.PI / 2;
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.24), birdMat);
    rw.position.x = 0.45;
    rw.rotation.x = Math.PI / 2;
    bird.add(lw, rw);
    bird.userData = {
      angle: (i / 6) * Math.PI * 2,
      radius: 26 + (i % 3) * 14,
      height: 28 + (i % 2) * 8,
      speed: 0.16 + (i % 3) * 0.035,
      lw,
      rw,
    };
    birds.add(bird);
  }
  group.add(birds);

  // ---------------------------------------------------------------------------
  // 13. Drifting Falling Leaves & Evening Fireflies
  // ---------------------------------------------------------------------------
  const leafCount = 160;
  const leafPos = new Float32Array(leafCount * 3);
  const leafBase = new Float32Array(leafCount * 3);
  for (let i = 0; i < leafCount; i++) {
    const x = (rand() - 0.5) * 85;
    const y = 1.0 + rand() * 14.0;
    const z = (rand() - 0.5) * 85;
    leafPos[i * 3] = x;
    leafPos[i * 3 + 1] = y;
    leafPos[i * 3 + 2] = z;
    leafBase[i * 3] = x;
    leafBase[i * 3 + 1] = y;
    leafBase[i * 3 + 2] = z;
  }
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
  const leafMat = new THREE.PointsMaterial({
    color: 0xaab57a,
    size: 0.22,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  const leaves = new THREE.Points(leafGeo, leafMat);
  leaves.frustumCulled = false;
  group.add(leaves);

  const fireflyCount = 95;
  const ffPos = new Float32Array(fireflyCount * 3);
  const fireflyBase = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i++) {
    const useLake = i < 35;
    const a = rand() * Math.PI * 2;
    const r = useLake ? LAKE_RADIUS * (0.4 + rand() * 0.9) : 4 + rand() * 58;
    const cx = useLake ? LAKE_CENTER_X : 0;
    const cz = useLake ? LAKE_CENTER_Z : 0;
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    const y = Math.max(WATER_LEVEL, getTerrainHeight(x, z)) + 0.9 + rand() * 2.4;
    ffPos[i * 3] = x;
    ffPos[i * 3 + 1] = y;
    ffPos[i * 3 + 2] = z;
    fireflyBase[i * 3] = x;
    fireflyBase[i * 3 + 1] = y;
    fireflyBase[i * 3 + 2] = z;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const fireflyMat = new THREE.PointsMaterial({
    map: textures.glowSprite,
    color: 0xfff08a,
    size: 0.56,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(ffGeo, fireflyMat);
  fireflies.frustumCulled = false;
  group.add(fireflies);

  // Initialize endless chunk streamer reusing the exact forest terrain, trees, boulders & dense undergrowth assets
  const endlessWorld = new EndlessWorldManager(
    {
      terrainMat,
      pineTrunkGeo,
      pineTrunkMat,
      pineCanopyGeo,
      pineCanopyMat,
      decTrunkGeo,
      decTrunkMat,
      decCanopyGeo,
      decCanopyMat,
      boulderGeo,
      boulderMat,
      fernGeo,
      fernMat,
      grassGeo,
      grassMat,
      shrubGeo,
      shrubMat,
    },
    seed,
  );
  endlessWorld.warmAround(0, 0, 2);
  endlessWorld.warmAround(activeCrash.x, activeCrash.z, 2);
  group.add(endlessWorld.group);

  return {
    group,
    worldSeed: seed,
    endlessWorld,
    crashSiteGroup: crashSite.group,
    terrainMat,
    boulderMat,
    waterMesh,
    waterMat,
    waterUniforms: {
      lake: lakeWaterBuilt.uniforms,
      sea: seaWaterBuilt.uniforms,
      swamp: swampWaterBuilt.uniforms,
      stream: streamWaterBuilt.uniforms,
    },
    seaWaterMesh,
    tarnWaterMesh,
    swampWaterMesh,
    fishes,
    waterfallMesh,
    waterfallMist,
    mountainRing,
    valleyMist,
    godRaysGroup,
    godRayMat,
    rainLines,
    rainMat,
    rainBase,
    birds,
    skyMesh,
    skyUniforms,
    windUniforms,
    sunDisc,
    moonDisc,
    stars,
    starMat,
    fireflies,
    fireflyMat,
    fireflyBase,
    leaves,
    leafBase,
    fernMesh,
    fernTotal: fIdx,
    grassMesh,
    grassTotal: gIdx,
    shrubMesh,
    shrubTotal: sIdx,
    pineTrunks,
    pineCanopies,
    decTrunks,
    decCanopies,
    crashSmoke: crashSite.smokeSprites,
    crashSmokeOrigin: crashSite.smokeOrigin,
    crashLootNodes,
    crashLootTargets,
    shadowCasters,
    cylColliders,
    boxColliders,
    crashPhysicsBoxes: crashSite.physicsBoxes,
    crashCabinZones: crashSite.cabinZones,
    trees,
    resourceNodes,
    resourceTargets,
  };
}
