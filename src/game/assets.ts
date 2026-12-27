import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { createBoneArmorWearableGroup } from './advancedModels';
import { mulberry32, isInActualWater, getTerrainSlope, getTrailInfluence } from './terrain';
import { getGraphicsProfile } from './graphicsProfiles';
import { ProceduralTextureSet } from './textures';
import { GraphicsQuality, CRASH_SITE_RADIUS } from './types';
import { CylinderCollider } from './worldBuilder';

export interface AssetManifestEntry {
  id: string;
  category: string;
  path: string;
  source: string;
  sourceUrl?: string;
  license: string;
  resolution?: string;
  installed?: boolean;
}

export interface AssetManifest {
  schemaVersion: string;
  project: string;
  assets: AssetManifestEntry[];
  optionalDropInSlots?: {
    mixamoAnimations?: {
      directory: string;
      enabled: boolean;
      expectedFiles: Record<string, string>;
    };
    audioSamples?: {
      directory: string;
      enabled: boolean;
      expectedFiles: Record<string, string>;
    };
    voiceNarration?: {
      directory: string;
      enabled: boolean;
      lines: Record<string, string>;
    };
  };
}

export interface HeroGLTFProps {
  group: THREE.Group;
  boulders: THREE.InstancedMesh | null;
  deadwood: THREE.InstancedMesh | null;
  ferns: THREE.InstancedMesh | null;
}

export type SurvivorBoneName =
  | 'Hips'
  | 'Spine'
  | 'Spine1'
  | 'Spine2'
  | 'Neck'
  | 'Head'
  | 'LeftShoulder'
  | 'LeftArm'
  | 'LeftForeArm'
  | 'LeftHand'
  | 'RightShoulder'
  | 'RightArm'
  | 'RightForeArm'
  | 'RightHand'
  | 'LeftUpLeg'
  | 'LeftLeg'
  | 'LeftFoot'
  | 'RightUpLeg'
  | 'RightLeg'
  | 'RightFoot';

export interface RealisticPlayerRig {
  root: THREE.Group;
  modelInner: THREE.Group;
  bones: Partial<Record<SurvivorBoneName, THREE.Object3D>>;
  restQuats: Partial<Record<SurvivorBoneName, THREE.Quaternion>>;
  restWorldQuats: Partial<Record<SurvivorBoneName, THREE.Quaternion>>;
  restParentWorldQuats: Partial<Record<SurvivorBoneName, THREE.Quaternion>>;
  restHipsPos: THREE.Vector3;
  rightHandBone: THREE.Object3D | null;
  palmAnchor: THREE.Group | null;
  boneArmorGroup: THREE.Group | null;
}

export interface MixamoClipSet {
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<'idle' | 'walk' | 'run' | 'jump' | 'chop', THREE.AnimationAction>>;
}

/**
 * Centralized asset manager for Poly Haven CC0 HDRIs, 1k PBR texture sets,
 * optimized GLTF hero props (via InstancedMesh), and optional Mixamo GLB animation hooks.
 * All URLs are relative (`./assets/...`) so Vite `base: './'` and static hosts work identically.
 */
export class ForestAssetManager {
  private rgbeLoader = new RGBELoader();
  private gltfLoader = new GLTFLoader();
  private textureLoader = new THREE.TextureLoader();
  private manifest: AssetManifest | null = null;
  private cachedHeroModels = new Map<string, { geometry: THREE.BufferGeometry; material: THREE.Material }>();
  private cachedSurvivorScene: THREE.Group | null = null;
  private survivorLoadPromise: Promise<THREE.Group | null> | null = null;
  private pbrApplied = false;
  private disposed = false;

  public async loadManifest(): Promise<AssetManifest | null> {
    if (this.manifest) return this.manifest;
    try {
      const res = await fetch('./assets/ASSET_MANIFEST.json', { cache: 'no-cache' });
      if (!res.ok) return null;
      this.manifest = (await res.json()) as AssetManifest;
      return this.manifest;
    } catch {
      return null;
    }
  }

  public getManifest(): AssetManifest | null {
    return this.manifest;
  }

  /**
   * Loads the Poly Haven CC0 forest HDRI (`birchwood_1k.hdr`) and converts it via
   * PMREMGenerator for physically accurate reflections across water, glass, metal, and fuselage.
   */
  public async loadForestHDRI(renderer: THREE.WebGLRenderer): Promise<THREE.Texture | null> {
    try {
      const hdrTex = await new Promise<THREE.DataTexture>((resolve, reject) => {
        this.rgbeLoader.load('./assets/hdri/birchwood_1k.hdr', resolve, undefined, reject);
      });
      if (this.disposed) {
        hdrTex.dispose();
        return null;
      }
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const envRT = pmrem.fromEquirectangular(hdrTex);
      hdrTex.dispose();
      pmrem.dispose();
      return envRT.texture;
    } catch (err) {
      console.warn('[Assets] Forest HDRI unavailable, keeping RoomEnvironment fallback:', err);
      return null;
    }
  }

  private loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(e);
      img.src = url;
    });
  }

  private patchCanvasTexture(target: THREE.CanvasTexture, img: HTMLImageElement, size: number): void {
    const canvas = target.image as HTMLCanvasElement;
    if (!canvas || typeof canvas.getContext !== 'function') return;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, size, size);
    target.colorSpace = THREE.SRGBColorSpace;
    target.needsUpdate = true;
  }

  private patchNormalDataTexture(target: THREE.DataTexture, img: HTMLImageElement, size: number): void {
    const offscreen = document.createElement('canvas');
    offscreen.width = size;
    offscreen.height = size;
    const ctx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    // Flip vertically to align JPG top-left origin with Three.js DataTexture UV origin
    ctx.save();
    ctx.translate(0, size);
    ctx.scale(1, -1);
    ctx.drawImage(img, 0, 0, size, size);
    ctx.restore();
    const pixels = ctx.getImageData(0, 0, size, size);
    const data = new Uint8Array(pixels.data.buffer.slice(0));
    target.image = { data, width: size, height: size };
    target.needsUpdate = true;
  }

  /**
   * Streams Poly Haven CC0 1k PBR textures (bark, forest floor mud/leaves, cliff rock)
   * and patches the live `ProceduralTextureSet` buffers in-place so every mesh across the
   * entire wilderness upgrades instantaneously with zero geometry rebuild or flicker.
   */
  public async upgradeTexturesWithRealPBR(
    textures: ProceduralTextureSet,
    quality: GraphicsQuality,
  ): Promise<boolean> {
    if (this.pbrApplied || this.disposed) return this.pbrApplied;
    const targetSize = quality === 'high' ? 1024 : 512;

    try {
      const [
        barkDiff,
        barkNor,
        birchDiff,
        birchNor,
        groundDiff,
        groundNor,
        rockDiff,
        rockNor,
        plankDiff,
        plankNor,
      ] = await Promise.all([
        this.loadImage('./assets/textures/bark_brown_02/diff.jpg'),
        this.loadImage('./assets/textures/bark_brown_02/nor_gl.jpg'),
        this.loadImage('./assets/textures/bark_willow/diff.jpg').catch(() => null),
        this.loadImage('./assets/textures/bark_willow/nor_gl.jpg').catch(() => null),
        this.loadImage('./assets/textures/forest_ground_04/diff.jpg').catch(() =>
          this.loadImage('./assets/textures/brown_mud_leaves_01/diff.jpg'),
        ),
        this.loadImage('./assets/textures/forest_ground_04/nor_gl.jpg').catch(() =>
          this.loadImage('./assets/textures/brown_mud_leaves_01/nor_gl.jpg'),
        ),
        this.loadImage('./assets/textures/cliff_side/diff.jpg'),
        this.loadImage('./assets/textures/cliff_side/nor_gl.jpg'),
        this.loadImage('./assets/textures/wood_planks/diff.jpg').catch(() => null),
        this.loadImage('./assets/textures/wood_planks/nor_gl.jpg').catch(() => null),
      ]);

      if (this.disposed) return false;

      this.patchCanvasTexture(textures.pineBarkColor, barkDiff, targetSize);
      this.patchNormalDataTexture(textures.pineBarkNormal, barkNor, Math.min(512, targetSize));

      if (birchDiff && birchNor) {
        this.patchCanvasTexture(textures.birchBarkColor, birchDiff, targetSize);
        this.patchNormalDataTexture(textures.birchBarkNormal, birchNor, Math.min(512, targetSize));
      }

      this.patchCanvasTexture(textures.groundColor, groundDiff, targetSize);
      this.patchNormalDataTexture(textures.groundNormal, groundNor, Math.min(512, targetSize));

      this.patchCanvasTexture(textures.rockColor, rockDiff, targetSize);
      this.patchNormalDataTexture(textures.rockNormal, rockNor, Math.min(512, targetSize));

      if (plankDiff && plankNor) {
        this.patchCanvasTexture(textures.woodPlankColor, plankDiff, targetSize);
        this.patchNormalDataTexture(textures.woodPlankNormal, plankNor, Math.min(512, targetSize));
      }

      this.pbrApplied = true;
      return true;
    } catch (err) {
      console.warn('[Assets] Real PBR upgrade failed, retaining procedural textures:', err);
      return false;
    }
  }

  private async loadSingleMeshGLTF(url: string, maxAniso: number): Promise<{ geometry: THREE.BufferGeometry; material: THREE.Material } | null> {
    if (this.cachedHeroModels.has(url)) {
      return this.cachedHeroModels.get(url)!;
    }
    try {
      const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
        this.gltfLoader.load(url, resolve, undefined, reject);
      });
      let found: THREE.Mesh | null = null;
      gltf.scene.traverse((obj) => {
        if (!found && (obj as THREE.Mesh).isMesh) {
          found = obj as THREE.Mesh;
        }
      });
      if (!found) return null;
      const mesh = found as THREE.Mesh;
      const geo = mesh.geometry.clone();
      geo.computeBoundingSphere();
      const mat = Array.isArray(mesh.material) ? mesh.material[0].clone() : mesh.material.clone();
      const std = mat as THREE.MeshStandardMaterial;
      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        std.map.anisotropy = maxAniso;
      }
      if (std.normalMap) std.normalMap.anisotropy = maxAniso;
      if (std.roughnessMap) std.roughnessMap.anisotropy = maxAniso;
      std.envMapIntensity = 0.72;
      const entry = { geometry: geo, material: mat };
      this.cachedHeroModels.set(url, entry);
      return entry;
    } catch (err) {
      console.warn('[Assets] Could not load GLTF model:', url, err);
      return null;
    }
  }

  /**
   * Loads real Poly Haven CC0 GLTF models (`boulder_01` and `dead_tree_trunk_02`)
   * and scatters them as GPU-instanced hero props (`InstancedMesh` = 1 draw call per model!)
   * while respecting the spawn glade, trails, water basins, and airplane crash site clearing.
   */
  public async populateHeroGLTFProps(
    parentGroup: THREE.Group,
    seed: number,
    crashSite: { x: number; z: number },
    getGroundY: (x: number, z: number) => number,
    colliders: CylinderCollider[],
    quality: GraphicsQuality,
    maxAniso: number,
  ): Promise<HeroGLTFProps | null> {
    const profile = getGraphicsProfile(quality);
    if (quality === 'low' || this.disposed) return null;

    const [boulderAsset, trunkAsset, fernAsset] = await Promise.all([
      profile.heroBouldersMax > 0
        ? this.loadSingleMeshGLTF('./assets/models/boulder_01/boulder_01_1k.gltf', Math.min(profile.anisotropyCap, maxAniso))
        : Promise.resolve(null),
      profile.heroDeadwoodMax > 0
        ? this.loadSingleMeshGLTF('./assets/models/dead_tree_trunk_02/dead_tree_trunk_02_1k.gltf', Math.min(profile.anisotropyCap, maxAniso))
        : Promise.resolve(null),
      profile.heroFernsMax > 0
        ? this.loadSingleMeshGLTF('./assets/models/fern_02/fern_02_1k.gltf', Math.min(profile.anisotropyCap, maxAniso))
        : Promise.resolve(null),
    ]);

    if (this.disposed || (!boulderAsset && !trunkAsset && !fernAsset)) return null;

    const heroGroup = new THREE.Group();
    heroGroup.name = 'PolyHavenHeroProps';
    const rand = mulberry32((seed ^ 0x51a7f3) >>> 0);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    let bouldersMesh: THREE.InstancedMesh | null = null;
    if (boulderAsset && profile.heroBouldersMax > 0) {
      const targetCount = profile.heroBouldersMax;
      const placed: Array<{ x: number; y: number; z: number; s: number; ry: number }> = [];
      for (let i = 0; i < 120 && placed.length < targetCount; i++) {
        const angle = rand() * Math.PI * 2;
        const dist = 16 + rand() * 88;
        const x = Math.cos(angle) * dist;
        const z = Math.sin(angle) * dist;
        if (Math.hypot(x - crashSite.x, z - crashSite.z) < CRASH_SITE_RADIUS - 2) continue;
        if (isInActualWater(x, z, 0.8) || getTrailInfluence(x, z) > 0.35) continue;
        if (getTerrainSlope(x, z) > 0.65) continue;
        const s = 1.25 + rand() * 1.45;
        placed.push({ x, y: getGroundY(x, z) - 0.08, z, s, ry: rand() * Math.PI * 2 });
        colliders.push({ id: `ph_boulder_${placed.length}`, x, z, radius: s * 0.62, kind: 'rock' });
      }
      if (placed.length > 0) {
        bouldersMesh = new THREE.InstancedMesh(boulderAsset.geometry, boulderAsset.material, placed.length);
        bouldersMesh.castShadow = profile.heroCastShadow;
        bouldersMesh.receiveShadow = true;
        placed.forEach((p, idx) => {
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set((rand() - 0.5) * 0.14, p.ry, (rand() - 0.5) * 0.14);
          dummy.scale.set(p.s * (0.9 + rand() * 0.2), p.s * (0.85 + rand() * 0.25), p.s * (0.9 + rand() * 0.2));
          dummy.updateMatrix();
          bouldersMesh!.setMatrixAt(idx, dummy.matrix);
          const v = 0.86 + rand() * 0.22;
          bouldersMesh!.setColorAt(idx, tint.setRGB(v, v * 1.01, v * 0.96));
        });
        bouldersMesh.instanceMatrix.needsUpdate = true;
        if (bouldersMesh.instanceColor) bouldersMesh.instanceColor.needsUpdate = true;
        bouldersMesh.computeBoundingSphere();
        heroGroup.add(bouldersMesh);
      }
    }

    let deadwoodMesh: THREE.InstancedMesh | null = null;
    if (trunkAsset && profile.heroDeadwoodMax > 0) {
      const targetCount = profile.heroDeadwoodMax;
      const placed: Array<{ x: number; y: number; z: number; s: number; ry: number }> = [];
      for (let i = 0; i < 90 && placed.length < targetCount; i++) {
        const angle = rand() * Math.PI * 2;
        const dist = 18 + rand() * 78;
        const x = Math.cos(angle) * dist;
        const z = Math.sin(angle) * dist;
        if (Math.hypot(x - crashSite.x, z - crashSite.z) < CRASH_SITE_RADIUS - 1) continue;
        if (isInActualWater(x, z, 1.8) || getTrailInfluence(x, z) > 0.3) continue;
        if (getTerrainSlope(x, z) > 0.45) continue;
        const s = 1.0 + rand() * 0.55;
        placed.push({ x, y: getGroundY(x, z) + 0.08, z, s, ry: rand() * Math.PI * 2 });
      }
      if (placed.length > 0) {
        deadwoodMesh = new THREE.InstancedMesh(trunkAsset.geometry, trunkAsset.material, placed.length);
        deadwoodMesh.castShadow = profile.heroCastShadow;
        deadwoodMesh.receiveShadow = true;
        placed.forEach((p, idx) => {
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set((rand() - 0.5) * 0.08, p.ry, (rand() - 0.5) * 0.08);
          dummy.scale.setScalar(p.s);
          dummy.updateMatrix();
          deadwoodMesh!.setMatrixAt(idx, dummy.matrix);
          const v = 0.88 + rand() * 0.2;
          deadwoodMesh!.setColorAt(idx, tint.setRGB(v, v * 0.98, v * 0.94));
        });
        deadwoodMesh.instanceMatrix.needsUpdate = true;
        if (deadwoodMesh.instanceColor) deadwoodMesh.instanceColor.needsUpdate = true;
        deadwoodMesh.computeBoundingSphere();
        heroGroup.add(deadwoodMesh);
      }
    }

    let fernsMesh: THREE.InstancedMesh | null = null;
    if (fernAsset && profile.heroFernsMax > 0) {
      const fMat = fernAsset.material as THREE.MeshStandardMaterial;
      fMat.alphaTest = Math.max(0.35, fMat.alphaTest || 0);
      fMat.side = THREE.DoubleSide;
      const targetCount = profile.heroFernsMax;
      const placed: Array<{ x: number; y: number; z: number; s: number; ry: number }> = [];
      for (let i = 0; i < 360 && placed.length < targetCount; i++) {
        const angle = rand() * Math.PI * 2;
        const dist = 6 + rand() * 72;
        const x = Math.cos(angle) * dist;
        const z = Math.sin(angle) * dist;
        if (Math.hypot(x - crashSite.x, z - crashSite.z) < 9.5) continue;
        if (isInActualWater(x, z, 0.8) || getTrailInfluence(x, z) > 0.52) continue;
        if (getTerrainSlope(x, z) > 0.65) continue;
        const s = 0.85 + rand() * 0.72;
        placed.push({ x, y: getGroundY(x, z) - 0.02, z, s, ry: rand() * Math.PI * 2 });
      }
      if (placed.length > 0) {
        fernsMesh = new THREE.InstancedMesh(fernAsset.geometry, fernAsset.material, placed.length);
        // Alpha-tested high-poly ferns skip shadow-map pass to save ~150k-300k shadow tris with zero visible forest loss
        fernsMesh.castShadow = false;
        fernsMesh.receiveShadow = true;
        placed.forEach((p, idx) => {
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(0, p.ry, 0);
          dummy.scale.setScalar(p.s);
          dummy.updateMatrix();
          fernsMesh!.setMatrixAt(idx, dummy.matrix);
          const v = 0.82 + rand() * 0.28;
          fernsMesh!.setColorAt(idx, tint.setRGB(v * 0.94, v * 1.04, v * 0.9));
        });
        fernsMesh.instanceMatrix.needsUpdate = true;
        if (fernsMesh.instanceColor) fernsMesh.instanceColor.needsUpdate = true;
        fernsMesh.computeBoundingSphere();
        heroGroup.add(fernsMesh);
      }
    }

    parentGroup.add(heroGroup);
    return { group: heroGroup, boulders: bouldersMesh, deadwood: deadwoodMesh, ferns: fernsMesh };
  }

  /**
   * Builds a sculpted multi-part wilderness canvas & leather survival backpack
   * attached directly to the survivor's Spine2 bone.
   */
  private buildSurvivalBackpack(): THREE.Group {
    const pack = new THREE.Group();
    const canvasMat = new THREE.MeshStandardMaterial({ color: 0x3b422f, roughness: 0.92, metalness: 0.04 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x2a221a, roughness: 0.88, metalness: 0.08 });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x3f3022, roughness: 0.9, metalness: 0.05 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xa48c52, roughness: 0.36, metalness: 0.82 });
    const bedrollMat = new THREE.MeshStandardMaterial({ color: 0x2b362b, roughness: 0.94 });

    // Main canvas rucksack body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.39, 0.16), canvasMat);
    body.castShadow = true;
    body.receiveShadow = true;
    pack.add(body);

    // Top folded flap lid
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.305, 0.1, 0.175), trimMat);
    lid.position.set(0, 0.175, -0.005);
    lid.castShadow = true;
    pack.add(lid);

    // Front zippered pouch
    const frontPouch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.055), trimMat);
    frontPouch.position.set(0, -0.055, -0.1);
    frontPouch.castShadow = true;
    pack.add(frontPouch);

    // Side utility pockets
    for (const side of [-1, 1]) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.2, 0.12), canvasMat);
      pocket.position.set(side * 0.168, -0.04, -0.008);
      pocket.castShadow = true;
      pack.add(pocket);

      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.026, 0.015), brassMat);
      buckle.position.set(side * 0.08, 0.12, -0.095);
      pack.add(buckle);

      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.36, 0.024), strapMat);
      strap.position.set(side * 0.095, 0.02, 0.088);
      pack.add(strap);
    }

    // Rolled sleeping pad strapped beneath the pack top
    const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.33, 12), bedrollMat);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.245, -0.035);
    bedroll.castShadow = true;
    pack.add(bedroll);

    return pack;
  }

  private async getSurvivorTemplate(): Promise<THREE.Group | null> {
    if (this.cachedSurvivorScene) return this.cachedSurvivorScene;
    if (this.survivorLoadPromise) return this.survivorLoadPromise;
    this.survivorLoadPromise = new Promise<THREE.Group | null>((resolve) => {
      this.gltfLoader.load(
        './assets/models/player/survivor.glb',
        (gltf) => {
          this.cachedSurvivorScene = gltf.scene;
          resolve(gltf.scene);
        },
        undefined,
        () => resolve(null),
      );
    });
    return this.survivorLoadPromise;
  }

  /**
   * Loads & clones the realistic human survivor model (`survivor.glb`, cached in-memory so
   * local and remote multiplayer avatars clone cleanly with zero duplicate network fetches).
   * Attaches a sculpted survival backpack + toggleable Bone Armor mesh on Spine2.
   */
  public async loadRealisticPlayerModel(tintColor?: number): Promise<RealisticPlayerRig | null> {
    if (this.disposed) return null;
    try {
      const template = await this.getSurvivorTemplate();
      if (!template || this.disposed) return null;

      const root = new THREE.Group();
      const modelInner = SkeletonUtils.clone(template) as THREE.Group;
      // Compute exact GLB bind-pose world matrices BEFORE applying engine PI yaw flip
      // so character-space rest frames have clean axes: +X left, +Y up, +Z forward.
      modelInner.position.set(0, 0, 0);
      modelInner.rotation.set(0, 0, 0);
      modelInner.scale.setScalar(1);
      modelInner.updateMatrixWorld(true);

      const wanted: Set<SurvivorBoneName> = new Set([
        'Hips',
        'Spine',
        'Spine1',
        'Spine2',
        'Neck',
        'Head',
        'LeftShoulder',
        'LeftArm',
        'LeftForeArm',
        'LeftHand',
        'RightShoulder',
        'RightArm',
        'RightForeArm',
        'RightHand',
        'LeftUpLeg',
        'LeftLeg',
        'LeftFoot',
        'RightUpLeg',
        'RightLeg',
        'RightFoot',
      ]);

      const bones: RealisticPlayerRig['bones'] = {};
      const restQuats: RealisticPlayerRig['restQuats'] = {};
      const restWorldQuats: RealisticPlayerRig['restWorldQuats'] = {};
      const restParentWorldQuats: RealisticPlayerRig['restParentWorldQuats'] = {};
      let rightHandBone: THREE.Object3D | null = null;
      let spine2Bone: THREE.Object3D | null = null;
      const rightKnuckles: Record<string, THREE.Object3D> = {};

      modelInner.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.castShadow = true;
          m.receiveShadow = true;
          m.frustumCulled = false;

          // Clone shared materials per survivor instance so remote jacket tints never overwrite local survivor
          if (Array.isArray(m.material)) {
            m.material = m.material.map((mt) => mt.clone());
          } else if (m.material) {
            m.material = m.material.clone();
          }

          // Balanced outdoor survival wardrobe grading (keeps textures readable in shade & sun)
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat && 'roughness' in mat) {
            if (mat.name === 'Wolf3D_Outfit_Top') {
              mat.color.multiply(new THREE.Color(tintColor ?? 0x9fb08f));
              mat.roughness = 0.86;
            } else if (mat.name === 'Wolf3D_Outfit_Bottom') {
              mat.color.multiply(new THREE.Color(0x9a968c));
              mat.roughness = 0.88;
            } else if (mat.name === 'Wolf3D_Outfit_Footwear') {
              mat.color.multiply(new THREE.Color(0x7c6f5f));
              mat.roughness = 0.76;
            } else if (mat.name === 'Wolf3D_Skin' || mat.name === 'Wolf3D_Body') {
              mat.roughness = 0.62;
            }
          }
        }

        if (wanted.has(obj.name as SurvivorBoneName)) {
          const key = obj.name as SurvivorBoneName;
          bones[key] = obj;
          restQuats[key] = obj.quaternion.clone();
          const wq = new THREE.Quaternion();
          obj.getWorldQuaternion(wq);
          restWorldQuats[key] = wq;
          const pwq = new THREE.Quaternion();
          if (obj.parent) obj.parent.getWorldQuaternion(pwq);
          restParentWorldQuats[key] = pwq;
          if (key === 'RightHand') rightHandBone = obj;
          if (key === 'Spine2') spine2Bone = obj;
        }
        if (
          obj.name === 'RightHandIndex1' ||
          obj.name === 'RightHandMiddle1' ||
          obj.name === 'RightHandPinky1' ||
          obj.name === 'RightHandThumb1'
        ) {
          rightKnuckles[obj.name] = obj;
        }
      });

      // Build a character-space palm anchor directly inside the real right palm center
      let palmAnchor: THREE.Group | null = null;
      if (rightHandBone && restWorldQuats.RightHand) {
        const rh = rightHandBone as THREE.Object3D;
        const wristW = new THREE.Vector3();
        rh.getWorldPosition(wristW);
        const palmW = wristW.clone();
        const kIdx = rightKnuckles.RightHandIndex1;
        const kMid = rightKnuckles.RightHandMiddle1;
        const kPnk = rightKnuckles.RightHandPinky1;
        const kThm = rightKnuckles.RightHandThumb1;
        if (kIdx && kMid && kPnk) {
          const pI = new THREE.Vector3();
          const pM = new THREE.Vector3();
          const pP = new THREE.Vector3();
          kIdx.getWorldPosition(pI);
          kMid.getWorldPosition(pM);
          kPnk.getWorldPosition(pP);
          const knuckleMid = pI.add(pM).add(pP).multiplyScalar(1 / 3);
          palmW.lerp(knuckleMid, 0.72);
          if (kThm) {
            const pT = new THREE.Vector3();
            kThm.getWorldPosition(pT);
            palmW.lerp(pT, 0.14);
          }
          palmW.x += 0.018;
        } else {
          palmW.y -= 0.065;
          palmW.z += 0.03;
        }
        const palmLocal = palmW.clone();
        rh.worldToLocal(palmLocal);

        palmAnchor = new THREE.Group();
        palmAnchor.name = 'SurvivorPalmAnchor';
        palmAnchor.position.copy(palmLocal);
        palmAnchor.quaternion.copy(restWorldQuats.RightHand).invert();
        rh.add(palmAnchor);
      }

      let boneArmorGroup: THREE.Group | null = null;
      if (spine2Bone) {
        const backpack = this.buildSurvivalBackpack();
        backpack.position.set(0, 0.035, -0.17);
        (spine2Bone as THREE.Object3D).add(backpack);

        boneArmorGroup = createBoneArmorWearableGroup();
        boneArmorGroup.position.set(0, 0.04, 0.015);
        boneArmorGroup.visible = false;
        (spine2Bone as THREE.Object3D).add(boneArmorGroup);
      }

      // Now flip inner mesh PI around Y so character +Z matches engine forward (-Z)
      modelInner.rotation.y = Math.PI;
      root.add(modelInner);

      const restHipsPos = bones.Hips ? bones.Hips.position.clone() : new THREE.Vector3(0, 1.0, 0);

      return {
        root,
        modelInner,
        bones,
        restQuats,
        restWorldQuats,
        restParentWorldQuats,
        restHipsPos,
        rightHandBone,
        palmAnchor,
        boneArmorGroup,
      };
    } catch (err) {
      console.warn('[Assets] Realistic survivor.glb unavailable, using procedural avatar fallback:', err);
      return null;
    }
  }

  /**
   * Optional Mixamo humanoid GLB animation loader.
   * Checks `ASSET_MANIFEST.json` first so missing optional files never trigger 404 console errors.
   */
  public async tryLoadMixamoAnimations(avatarRoot: THREE.Object3D): Promise<MixamoClipSet | null> {
    const manifest = await this.loadManifest();
    const slot = manifest?.optionalDropInSlots?.mixamoAnimations;
    if (!slot || !slot.enabled) return null;

    const mixer = new THREE.AnimationMixer(avatarRoot);
    const actions: MixamoClipSet['actions'] = {};
    const keys: Array<'idle' | 'walk' | 'run' | 'jump' | 'chop'> = ['idle', 'walk', 'run', 'jump', 'chop'];

    for (const k of keys) {
      const file = slot.expectedFiles[k];
      if (!file) continue;
      try {
        const gltf = await new Promise<{ animations: THREE.AnimationClip[] }>((resolve, reject) => {
          this.gltfLoader.load(`${slot.directory}${file}`, resolve, undefined, reject);
        });
        if (gltf.animations && gltf.animations.length > 0) {
          const clip = gltf.animations[0].clone();
          clip.optimize();
          actions[k] = mixer.clipAction(clip);
        }
      } catch {
        // Optional animation clip not supplied yet
      }
    }

    return Object.keys(actions).length > 0 ? { mixer, actions } : null;
  }

  public dispose(): void {
    this.disposed = true;
    for (const entry of this.cachedHeroModels.values()) {
      entry.geometry.dispose();
      entry.material.dispose();
    }
    this.cachedHeroModels.clear();
    this.cachedSurvivorScene = null;
    this.survivorLoadPromise = null;
  }
}

/** Utility helper to load a generic texture safely with linear/sRGB configuration. */
export function loadConfiguredTexture(
  loader: THREE.TextureLoader,
  url: string,
  isColor: boolean,
  anisotropy: number,
): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = anisotropy;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      reject,
    );
  });
}
