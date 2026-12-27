import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  distanceToLakeCenter,
  distanceToRiverChannel,
  distanceToSwampCenter,
  distanceToTarnCenter,
  getCrashSite,
  getMeadowInfluence,
  getSeaSignedDistance,
  getTerrainHeight,
  getTerrainSlope,
  getTrailInfluence,
  isInActualWater,
  isInClearing,
  isInSwamp,
  mulberry32,
} from './terrain';
import { BERRY_REGROW_HOURS, shouldBerryRegrow } from './bushes';
import type { CylinderCollider } from './worldBuilder';
import { getGraphicsProfile, GraphicsProfile } from './graphicsProfiles';
import {
  CRASH_SITE_RADIUS,
  LAKE_RADIUS,
  SWAMP_RADIUS,
  TARN_RADIUS,
  WATER_LEVEL,
  WORLD_PLAY_RADIUS,
} from './types';

export interface EndlessSharedAssets {
  terrainMat: THREE.MeshStandardMaterial;
  pineTrunkGeo: THREE.BufferGeometry;
  pineTrunkMat: THREE.MeshStandardMaterial;
  pineCanopyGeo: THREE.BufferGeometry;
  pineCanopyMat: THREE.MeshStandardMaterial;
  decTrunkGeo: THREE.BufferGeometry;
  decTrunkMat: THREE.MeshStandardMaterial;
  decCanopyGeo: THREE.BufferGeometry;
  decCanopyMat: THREE.MeshStandardMaterial;
  boulderGeo: THREE.BufferGeometry;
  boulderMat: THREE.MeshStandardMaterial;
  fernGeo: THREE.BufferGeometry;
  fernMat: THREE.MeshStandardMaterial;
  grassGeo: THREE.BufferGeometry;
  grassMat: THREE.MeshStandardMaterial;
  shrubGeo: THREE.BufferGeometry;
  shrubMat: THREE.MeshStandardMaterial;
}

export interface EndlessTreeRecord {
  id: string;
  chunkKey: string;
  kind: 'pine' | 'deciduous';
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  scale: number;
  woodLeft: number;
  hp: number;
  maxHp: number;
  harvested: boolean;
  instanceIndex: number;
}

export interface EndlessBerryNode {
  id: string;
  chunkKey: string;
  type: 'berries' | 'blueberries' | 'blackberries';
  x: number;
  y: number;
  z: number;
  amount: number;
  harvested: boolean;
  broken?: boolean;
  regrowAtHours?: number;
  instanceIndex: number;
}

interface EndlessChunk {
  cx: number;
  cz: number;
  key: string;
  lodTier: number; // 0 = near, 1 = mid, 2 = far
  group: THREE.Group;
  terrainGeo: THREE.BufferGeometry;
  instancedMeshes: THREE.InstancedMesh[];
  shadowInstancedMeshes: THREE.InstancedMesh[];
  undergrowthMeshes: THREE.InstancedMesh[];
  colliders: CylinderCollider[];
  trees: EndlessTreeRecord[];
  berries: EndlessBerryNode[];
  pineTrunkMesh?: THREE.InstancedMesh;
  pineCanopyMesh?: THREE.InstancedMesh;
  decTrunkMesh?: THREE.InstancedMesh;
  decCanopyMesh?: THREE.InstancedMesh;
  bushLeafMesh?: THREE.InstancedMesh;
  bushStemMesh?: THREE.InstancedMesh;
  berryClusterMesh?: THREE.InstancedMesh;
}

export const CHUNK_SIZE = 56;
// Core world populates trees up to WORLD_PLAY_RADIUS + 42 (194m); keep chunk props cleanly outside that radius
const CORE_PROP_RADIUS = WORLD_PLAY_RADIUS + 42;

const _cForest = new THREE.Color(0x3a522e);
const _cMeadow = new THREE.Color(0x5b7a38);
const _cSwamp = new THREE.Color(0x313a26);
const _cNeedle = new THREE.Color(0x59462f);
const _cTrail = new THREE.Color(0x6b5239);
const _cSand = new THREE.Color(0x887d63);
const _cLakeBed = new THREE.Color(0x283a39);
const _cRockSlope = new THREE.Color(0x595d57);
const _tmpColor = new THREE.Color();
const _dummy = new THREE.Object3D();

function hashChunk(seed: number, cx: number, cz: number): number {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (cx * 73856093), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (cz * 19349663), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

/**
 * Deterministic endless chunk-streaming manager that seamlessly generates rolling hills,
 * pine/deciduous forests, and boulders forever in every direction around the player.
 */
export class EndlessWorldManager {
  public readonly group = new THREE.Group();
  private chunks = new Map<string, EndlessChunk>();
  private assets: EndlessSharedAssets;
  private seed: number;
  private lastPlayerCx = Number.NaN;
  private lastPlayerCz = Number.NaN;
  private profile: GraphicsProfile = getGraphicsProfile('high');
  private harvestedTreeIds = new Set<string>();
  private damagedTreeHp = new Map<string, number>();
  private harvestedNodeIds = new Set<string>();
  private brokenBushIds = new Set<string>();
  private pickedBerryRegrowHours = new Map<string, number>();
  private currentTotalHours = 0;
  private berryClusterGeo: THREE.BufferGeometry;
  private berryClusterMat: THREE.MeshStandardMaterial;
  private bushLeafGeo: THREE.BufferGeometry;
  private bushLeafMat: THREE.MeshStandardMaterial;
  private bushStemGeo: THREE.BufferGeometry;
  private bushStemMat: THREE.MeshStandardMaterial;

  constructor(assets: EndlessSharedAssets, seed: number) {
    this.assets = assets;
    this.seed = seed;

    // Restore exact original createBerryBushMesh 3D model (woody stems + crossed leaf cards + 15 sphere berries)
    const mat4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const pos = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);

    const stemParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.3;
      const g = new THREE.CylinderGeometry(0.018, 0.032, 0.65, 5);
      pos.set(Math.cos(a) * 0.14, 0.28, Math.sin(a) * 0.14);
      euler.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      quat.setFromEuler(euler);
      mat4.compose(pos, quat, one);
      g.applyMatrix4(mat4);
      stemParts.push(g);
    }
    this.bushStemGeo = mergeGeometries(stemParts, false)!;
    this.bushStemMat = new THREE.MeshStandardMaterial({
      map: assets.pineTrunkMat.map,
      roughness: 0.95,
      color: 0x5c4734,
    });

    const leafParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const g = new THREE.PlaneGeometry(0.95, 0.88);
      g.translate(0, 0.4, 0);
      pos.set(Math.cos(a) * 0.16, 0.02, Math.sin(a) * 0.16);
      euler.set(i % 2 === 0 ? 0.25 : -0.18, a, i % 3 === 0 ? 0.12 : -0.12);
      quat.setFromEuler(euler);
      mat4.compose(pos, quat, one);
      g.applyMatrix4(mat4);
      leafParts.push(g);
    }
    this.bushLeafGeo = mergeGeometries(leafParts, false)!;
    this.bushLeafMat = new THREE.MeshStandardMaterial({
      map: assets.shrubMat.map,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.8,
      metalness: 0.0,
      color: 0x5b7f47,
    });

    const berryPositions: Array<[number, number, number]> = [
      [-0.36, 0.45, 0.32], [-0.26, 0.56, 0.36], [-0.4, 0.36, 0.26],
      [0.24, 0.55, 0.34], [0.35, 0.48, 0.28], [0.18, 0.42, 0.38],
      [0.42, 0.44, -0.05], [0.34, 0.58, -0.14], [0.44, 0.34, -0.18],
      [-0.12, 0.72, 0.2], [-0.02, 0.68, 0.26], [-0.22, 0.64, 0.15],
      [-0.28, 0.45, -0.34], [-0.14, 0.54, -0.38], [0.16, 0.49, -0.36],
    ];
    const berryParts = berryPositions.map(([bx, by, bz]) => {
      const s = new THREE.SphereGeometry(0.056, 7, 5);
      s.translate(bx, by, bz);
      return s;
    });
    this.berryClusterGeo = mergeGeometries(berryParts, false)!;
    this.berryClusterMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.05,
    });
  }

  public setSeed(seed: number): void {
    this.seed = seed;
    this.harvestedTreeIds.clear();
    this.damagedTreeHp.clear();
    this.harvestedNodeIds.clear();
    this.brokenBushIds.clear();
    this.pickedBerryRegrowHours.clear();
    this.clearAll();
  }

  public setHarvestedNodeIds(ids: Iterable<string>): void {
    this.harvestedNodeIds = new Set(ids);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const ch of this.chunks.values()) {
      let dirty = false;
      for (const b of ch.berries) {
        if (!b.harvested && this.harvestedNodeIds.has(b.id)) {
          b.harvested = true;
          if (ch.berryClusterMesh) {
            ch.berryClusterMesh.setMatrixAt(b.instanceIndex, zero);
            dirty = true;
          }
        }
      }
      if (dirty && ch.berryClusterMesh) {
        ch.berryClusterMesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  public setBrokenBushIds(ids: Iterable<string>): void {
    this.brokenBushIds = new Set(ids);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const ch of this.chunks.values()) {
      let berryDirty = false;
      let leafDirty = false;
      let stemDirty = false;
      for (const b of ch.berries) {
        if (this.brokenBushIds.has(b.id)) {
          b.broken = true;
          b.harvested = true;
          b.regrowAtHours = undefined;
          this.pickedBerryRegrowHours.delete(b.id);
          if (ch.berryClusterMesh) {
            ch.berryClusterMesh.setMatrixAt(b.instanceIndex, zero);
            berryDirty = true;
          }
          if (ch.bushLeafMesh) {
            ch.bushLeafMesh.setMatrixAt(b.instanceIndex, zero);
            leafDirty = true;
          }
          if (ch.bushStemMesh) {
            ch.bushStemMesh.setMatrixAt(b.instanceIndex, zero);
            stemDirty = true;
          }
        }
      }
      if (berryDirty && ch.berryClusterMesh) ch.berryClusterMesh.instanceMatrix.needsUpdate = true;
      if (leafDirty && ch.bushLeafMesh) ch.bushLeafMesh.instanceMatrix.needsUpdate = true;
      if (stemDirty && ch.bushStemMesh) ch.bushStemMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public getBrokenBushIds(): string[] {
    return Array.from(this.brokenBushIds);
  }

  public setPickedBerryRegrowMap(map: Record<string, number> | undefined, currentTotalHours: number): void {
    this.pickedBerryRegrowHours.clear();
    this.currentTotalHours = currentTotalHours;
    if (map) {
      for (const [id, hour] of Object.entries(map)) {
        if (!this.brokenBushIds.has(id) && typeof hour === 'number' && Number.isFinite(hour) && hour > currentTotalHours) {
          this.pickedBerryRegrowHours.set(id, hour);
        }
      }
    }
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const ch of this.chunks.values()) {
      let dirty = false;
      for (const b of ch.berries) {
        if (b.broken) continue;
        const regrowAt = this.pickedBerryRegrowHours.get(b.id);
        if (regrowAt !== undefined) {
          b.harvested = true;
          b.regrowAtHours = regrowAt;
          if (ch.berryClusterMesh) {
            ch.berryClusterMesh.setMatrixAt(b.instanceIndex, zero);
            dirty = true;
          }
        }
      }
      if (dirty && ch.berryClusterMesh) ch.berryClusterMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public getPickedBerryRegrowMap(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [id, h] of this.pickedBerryRegrowHours.entries()) {
      if (!this.brokenBushIds.has(id)) out[id] = h;
    }
    return out;
  }

  public getHarvestedNodeIds(): string[] {
    return Array.from(this.harvestedNodeIds);
  }

  public markBerryHarvested(node: EndlessBerryNode, currentTotalHours = this.currentTotalHours): void {
    if (node.harvested || node.broken) return;
    node.harvested = true;
    node.regrowAtHours = currentTotalHours + BERRY_REGROW_HOURS;
    this.pickedBerryRegrowHours.set(node.id, node.regrowAtHours);
    const ch = this.chunks.get(node.chunkKey);
    if (ch?.berryClusterMesh) {
      ch.berryClusterMesh.setMatrixAt(node.instanceIndex, new THREE.Matrix4().makeScale(0, 0, 0));
      ch.berryClusterMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public markBushBroken(node: EndlessBerryNode): void {
    if (node.broken) return;
    node.broken = true;
    node.harvested = true;
    node.regrowAtHours = undefined;
    this.pickedBerryRegrowHours.delete(node.id);
    this.brokenBushIds.add(node.id);
    this.harvestedNodeIds.add(node.id);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const ch = this.chunks.get(node.chunkKey);
    if (ch?.berryClusterMesh) {
      ch.berryClusterMesh.setMatrixAt(node.instanceIndex, zero);
      ch.berryClusterMesh.instanceMatrix.needsUpdate = true;
    }
    if (ch?.bushLeafMesh) {
      ch.bushLeafMesh.setMatrixAt(node.instanceIndex, zero);
      ch.bushLeafMesh.instanceMatrix.needsUpdate = true;
    }
    if (ch?.bushStemMesh) {
      ch.bushStemMesh.setMatrixAt(node.instanceIndex, zero);
      ch.bushStemMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public updateBerryRegrowth(currentTotalHours: number): void {
    this.currentTotalHours = currentTotalHours;
    for (const [id, hour] of Array.from(this.pickedBerryRegrowHours.entries())) {
      if (currentTotalHours >= hour) {
        this.pickedBerryRegrowHours.delete(id);
      }
    }
    for (const ch of this.chunks.values()) {
      let dirty = false;
      for (const b of ch.berries) {
        if (!b.broken && b.harvested && shouldBerryRegrow(b.regrowAtHours, currentTotalHours)) {
          b.harvested = false;
          b.regrowAtHours = undefined;
          this.pickedBerryRegrowHours.delete(b.id);
          if (ch.berryClusterMesh) {
            _dummy.position.set(b.x, b.y, b.z);
            _dummy.rotation.set(0, (b.instanceIndex * 1.7) % (Math.PI * 2), 0);
            _dummy.scale.setScalar(1);
            _dummy.updateMatrix();
            ch.berryClusterMesh.setMatrixAt(b.instanceIndex, _dummy.matrix);
            dirty = true;
          }
        }
      }
      if (dirty && ch.berryClusterMesh) {
        ch.berryClusterMesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  public markNodeHarvestedById(nodeId: string, currentTotalHours = this.currentTotalHours): void {
    for (const ch of this.chunks.values()) {
      for (const b of ch.berries) {
        if (b.id === nodeId) {
          if (!b.harvested) {
            this.markBerryHarvested(b, currentTotalHours);
          } else {
            this.markBushBroken(b);
          }
          return;
        }
      }
    }
    this.harvestedNodeIds.add(nodeId);
  }

  public markTreeHarvestedById(treeId: string): EndlessTreeRecord | null {
    this.harvestedTreeIds.add(treeId);
    this.damagedTreeHp.delete(treeId);
    const found = this.findTreeById(treeId);
    if (found && !found.harvested) {
      found.harvested = true;
      found.hp = 0;
      found.woodLeft = 0;
      this.hideTreeInstance(found);
      const ch = this.chunks.get(found.chunkKey);
      if (ch) {
        ch.colliders = ch.colliders.filter((c) => c.id !== found.id);
      }
    }
    return found;
  }

  public getNearbyBerryNodes(x: number, z: number, maxDist: number, includeEmpty = false): EndlessBerryNode[] {
    const out: EndlessBerryNode[] = [];
    const pcx = Math.floor(x / CHUNK_SIZE);
    const pcz = Math.floor(z / CHUNK_SIZE);
    const r2 = maxDist * maxDist;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const ch = this.chunks.get(`${pcx + dx},${pcz + dz}`);
        if (!ch || ch.berries.length === 0) continue;
        for (const b of ch.berries) {
          if (b.broken) continue;
          if (!includeEmpty && b.harvested) continue;
          const ddx = b.x - x;
          const ddz = b.z - z;
          if (ddx * ddx + ddz * ddz <= r2) out.push(b);
        }
      }
    }
    return out;
  }

  public getNearbyChunkColliders(x: number, z: number, radius = 1): CylinderCollider[] {
    const out: CylinderCollider[] = [];
    const pcx = Math.floor(x / CHUNK_SIZE);
    const pcz = Math.floor(z / CHUNK_SIZE);
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        const ch = this.chunks.get(`${pcx + dx},${pcz + dz}`);
        if (!ch) continue;
        for (const c of ch.colliders) out.push(c);
      }
    }
    return out;
  }

  public setHarvestedTreeIds(ids: Iterable<string>): void {
    this.harvestedTreeIds = new Set(ids);
    this.damagedTreeHp.clear();
    for (const ch of this.chunks.values()) {
      for (const t of ch.trees) {
        if (!t.harvested && this.harvestedTreeIds.has(t.id)) {
          t.harvested = true;
          t.hp = 0;
          t.woodLeft = 0;
          this.hideTreeInstance(t);
          ch.colliders = ch.colliders.filter((c) => c.id !== t.id);
        }
      }
    }
  }

  public getHarvestedTreeIds(): string[] {
    return Array.from(this.harvestedTreeIds);
  }

  public hideTreeInstance(tree: EndlessTreeRecord): void {
    const ch = this.chunks.get(tree.chunkKey);
    if (!ch) return;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    if (tree.kind === 'pine') {
      if (ch.pineTrunkMesh && ch.pineCanopyMesh) {
        ch.pineTrunkMesh.setMatrixAt(tree.instanceIndex, zero);
        ch.pineCanopyMesh.setMatrixAt(tree.instanceIndex, zero);
        ch.pineTrunkMesh.instanceMatrix.needsUpdate = true;
        ch.pineCanopyMesh.instanceMatrix.needsUpdate = true;
      }
    } else if (ch.decTrunkMesh && ch.decCanopyMesh) {
      ch.decTrunkMesh.setMatrixAt(tree.instanceIndex, zero);
      ch.decCanopyMesh.setMatrixAt(tree.instanceIndex, zero);
      ch.decTrunkMesh.instanceMatrix.needsUpdate = true;
      ch.decCanopyMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public recordTreeDamage(tree: EndlessTreeRecord): void {
    if (!tree.harvested) {
      this.damagedTreeHp.set(tree.id, tree.hp);
    }
  }

  public markTreeHarvested(tree: EndlessTreeRecord): void {
    tree.harvested = true;
    tree.hp = 0;
    tree.woodLeft = 0;
    this.harvestedTreeIds.add(tree.id);
    this.damagedTreeHp.delete(tree.id);
    const ch = this.chunks.get(tree.chunkKey);
    if (ch) {
      ch.colliders = ch.colliders.filter((c) => c.id !== tree.id);
    }
  }

  public getNearbyTrees(x: number, z: number, maxDist: number): EndlessTreeRecord[] {
    const out: EndlessTreeRecord[] = [];
    const pcx = Math.floor(x / CHUNK_SIZE);
    const pcz = Math.floor(z / CHUNK_SIZE);
    const r2 = maxDist * maxDist;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const ch = this.chunks.get(`${pcx + dx},${pcz + dz}`);
        if (!ch) continue;
        for (const t of ch.trees) {
          if (t.harvested) continue;
          const ddx = t.x - x;
          const ddz = t.z - z;
          if (ddx * ddx + ddz * ddz <= r2) out.push(t);
        }
      }
    }
    return out;
  }

  public findTreeById(id: string): EndlessTreeRecord | null {
    for (const ch of this.chunks.values()) {
      for (const t of ch.trees) {
        if (t.id === id) return t;
      }
    }
    return null;
  }

  public getNearbyRocks(x: number, z: number, maxDist: number): CylinderCollider[] {
    const out: CylinderCollider[] = [];
    const pcx = Math.floor(x / CHUNK_SIZE);
    const pcz = Math.floor(z / CHUNK_SIZE);
    const r2 = maxDist * maxDist;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const ch = this.chunks.get(`${pcx + dx},${pcz + dz}`);
        if (!ch) continue;
        for (const c of ch.colliders) {
          if (c.kind !== 'rock') continue;
          const ddx = c.x - x;
          const ddz = c.z - z;
          if (ddx * ddx + ddz * ddz <= r2) out.push(c);
        }
      }
    }
    return out;
  }

  public setProfile(profile: GraphicsProfile): void {
    const segChanged =
      profile.chunkNearSegs !== this.profile.chunkNearSegs ||
      profile.chunkMidSegs !== this.profile.chunkMidSegs ||
      profile.chunkFarSegs !== this.profile.chunkFarSegs ||
      Math.abs(profile.chunkPropDensity - this.profile.chunkPropDensity) > 0.05;
    this.profile = profile;
    if (segChanged) {
      this.clearAll();
      return;
    }
    this.refreshChunkVisibilityAndShadows();
  }

  public getChunkCount(): number {
    return this.chunks.size;
  }

  private getLodTier(cx: number, cz: number, pcx: number, pcz: number): number {
    const ring = Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz));
    if (ring <= 1) return 0;
    if (ring === 2) return 1;
    return 2;
  }

  private refreshChunkVisibilityAndShadows(): void {
    if (!Number.isFinite(this.lastPlayerCx) || !Number.isFinite(this.lastPlayerCz)) return;
    for (const ch of this.chunks.values()) {
      const ring = Math.max(Math.abs(ch.cx - this.lastPlayerCx), Math.abs(ch.cz - this.lastPlayerCz));
      const cast = this.profile.shadowEnabled && ring <= this.profile.chunkShadowRadius;
      for (const sm of ch.shadowInstancedMeshes) sm.castShadow = cast;
      const showUndergrowth = ring <= this.profile.chunkUndergrowthRadius;
      for (const um of ch.undergrowthMeshes) um.visible = showUndergrowth;
    }
  }

  public clearAll(): void {
    for (const ch of this.chunks.values()) {
      this.disposeChunk(ch);
    }
    this.chunks.clear();
    this.lastPlayerCx = Number.NaN;
    this.lastPlayerCz = Number.NaN;
  }

  private disposeChunk(ch: EndlessChunk): void {
    this.group.remove(ch.group);
    ch.terrainGeo.dispose();
    for (const im of ch.instancedMeshes) {
      im.dispose();
    }
  }

  /** Synchronously load immediate surrounding chunks (used on spawn / new game / teleport). */
  public warmAround(worldX: number, worldZ: number, radius = 2): void {
    const pcx = Math.floor(worldX / CHUNK_SIZE);
    const pcz = Math.floor(worldZ / CHUNK_SIZE);
    const clampedR = Math.min(radius, this.profile.chunkActiveRadius);
    for (let dx = -clampedR; dx <= clampedR; dx++) {
      for (let dz = -clampedR; dz <= clampedR; dz++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = `${cx},${cz}`;
        if (!this.chunks.has(key)) {
          const tier = this.getLodTier(cx, cz, pcx, pcz);
          this.chunks.set(key, this.buildChunk(cx, cz, tier, Math.max(Math.abs(dx), Math.abs(dz))));
        }
      }
    }
    this.lastPlayerCx = pcx;
    this.lastPlayerCz = pcz;
  }

  /** Stream chunks near player with distance-based LOD and a per-frame build cap to eliminate stutters. */
  public updateAround(worldX: number, worldZ: number, maxBuildsPerFrame?: number): void {
    const pcx = Math.floor(worldX / CHUNK_SIZE);
    const pcz = Math.floor(worldZ / CHUNK_SIZE);
    const activeR = this.profile.chunkActiveRadius;
    const unloadR = this.profile.chunkUnloadRadius;
    const budget = maxBuildsPerFrame ?? this.profile.chunkBuildBudgetPerFrame;

    // Unload distant chunks & update shadow/undergrowth gating when crossing chunk borders
    if (pcx !== this.lastPlayerCx || pcz !== this.lastPlayerCz) {
      for (const [key, ch] of this.chunks) {
        if (Math.abs(ch.cx - pcx) > unloadR || Math.abs(ch.cz - pcz) > unloadR) {
          this.disposeChunk(ch);
          this.chunks.delete(key);
        }
      }
      this.lastPlayerCx = pcx;
      this.lastPlayerCz = pcz;
      this.refreshChunkVisibilityAndShadows();
    }

    // Build missing nearby chunks closest-first up to budget
    const missing: Array<{ cx: number; cz: number; d2: number; ring: number }> = [];
    for (let dx = -activeR; dx <= activeR; dx++) {
      for (let dz = -activeR; dz <= activeR; dz++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = `${cx},${cz}`;
        if (!this.chunks.has(key)) {
          missing.push({ cx, cz, d2: dx * dx + dz * dz, ring: Math.max(Math.abs(dx), Math.abs(dz)) });
        }
      }
    }
    if (missing.length === 0) return;
    missing.sort((a, b) => a.d2 - b.d2);
    const n = Math.min(budget, missing.length);
    for (let i = 0; i < n; i++) {
      const m = missing[i];
      const tier = m.ring <= 1 ? 0 : m.ring === 2 ? 1 : 2;
      this.chunks.set(`${m.cx},${m.cz}`, this.buildChunk(m.cx, m.cz, tier, m.ring));
    }
  }

  /** O(1) collision push-out against trees & boulders in the player's current chunk & neighbors. */
  public resolveCollisions(x: number, z: number, playerRadius: number): { x: number; z: number } {
    let rx = x;
    let rz = z;
    const pcx = Math.floor(x / CHUNK_SIZE);
    const pcz = Math.floor(z / CHUNK_SIZE);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const ch = this.chunks.get(`${pcx + dx},${pcz + dz}`);
        if (!ch || ch.colliders.length === 0) continue;
        for (const c of ch.colliders) {
          const ddx = rx - c.x;
          const ddz = rz - c.z;
          const minD = c.radius + playerRadius;
          const d2 = ddx * ddx + ddz * ddz;
          if (d2 < minD * minD && d2 > 0.00001) {
            const d = Math.sqrt(d2);
            const push = minD - d;
            rx += (ddx / d) * push;
            rz += (ddz / d) * push;
          }
        }
      }
    }
    return { x: rx, z: rz };
  }

  /** Check whether a placement spot overlaps an endless-chunk tree or boulder. */
  public isSpotBlocked(x: number, z: number, clearance: number): boolean {
    const pcx = Math.floor(x / CHUNK_SIZE);
    const pcz = Math.floor(z / CHUNK_SIZE);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const ch = this.chunks.get(`${pcx + dx},${pcz + dz}`);
        if (!ch) continue;
        for (const c of ch.colliders) {
          const ddx = x - c.x;
          const ddz = z - c.z;
          const minR = c.radius + clearance;
          if (ddx * ddx + ddz * ddz < minR * minR) return true;
        }
      }
    }
    return false;
  }

  private buildChunk(cx: number, cz: number, lodTier: number, ring: number): EndlessChunk {
    const key = `${cx},${cz}`;
    const group = new THREE.Group();
    const minX = cx * CHUNK_SIZE;
    const minZ = cz * CHUNK_SIZE;
    const centerX = minX + CHUNK_SIZE * 0.5;
    const centerZ = minZ + CHUNK_SIZE * 0.5;

    // 1. Distance-LOD vertex-colored terrain patch matching worldBuilder exactly
    const segs =
      lodTier === 0
        ? this.profile.chunkNearSegs
        : lodTier === 1
          ? this.profile.chunkMidSegs
          : this.profile.chunkFarSegs;
    const terrainGeo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + centerX;
      const wz = pos.getZ(i) + centerZ;
      const y = getTerrainHeight(wx, wz);
      pos.setY(i, y);

      const lakeD = distanceToLakeCenter(wx, wz);
      const tarnD = distanceToTarnCenter(wx, wz);
      const swampD = distanceToSwampCenter(wx, wz);
      const riverD = distanceToRiverChannel(wx, wz);
      const slope = getTerrainSlope(wx, wz);
      const n = (Math.sin(wx * 0.14) * Math.cos(wz * 0.13) + 1) * 0.5;
      const trail = getTrailInfluence(wx, wz);

      _tmpColor.copy(_cForest).lerp(_cNeedle, n * 0.42);
      if (isInClearing(wx, wz, 1.15) || getMeadowInfluence(wx, wz) > 0.2) {
        _tmpColor.lerp(_cMeadow, Math.max(0.45, getMeadowInfluence(wx, wz) * 0.85));
      }
      if (swampD < SWAMP_RADIUS + 8) {
        const sw = Math.max(0, Math.min(1, 1 - swampD / (SWAMP_RADIUS + 8)));
        _tmpColor.lerp(_cSwamp, sw * 0.88);
      }
      if (trail > 0.02 && lakeD > LAKE_RADIUS + 1.5 && tarnD > TARN_RADIUS + 1.5) {
        _tmpColor.lerp(_cTrail, trail * 0.85);
      }
      const seaSigned = getSeaSignedDistance(wx, wz);
      if (y < WATER_LEVEL - 0.12) {
        _tmpColor.copy(_cLakeBed);
      } else if (lakeD < LAKE_RADIUS + 5.2 || tarnD < TARN_RADIUS + 4.8 || riverD < 5.0 || seaSigned > -18) {
        const stLake = lakeD < LAKE_RADIUS + 5.2 ? Math.max(0, Math.min(1, 1 - (lakeD - (LAKE_RADIUS - 1.5)) / 6.7)) : 0;
        const stTarn = tarnD < TARN_RADIUS + 4.8 ? Math.max(0, Math.min(1, 1 - (tarnD - (TARN_RADIUS - 1.2)) / 6.0)) : 0;
        const stRiv = riverD < 5.0 ? Math.max(0, Math.min(1, 1 - riverD / 5.0)) : 0;
        const stSea = seaSigned > -18 ? Math.max(0, Math.min(1, (seaSigned + 18) / 14)) : 0;
        _tmpColor.lerp(_cSand, Math.max(stLake, stTarn, stRiv * 0.85, stSea));
      }
      if (slope > 0.42 && seaSigned < -6) {
        _tmpColor.lerp(_cRockSlope, Math.min(1, (slope - 0.42) * 1.65));
      }

      colors[i * 3] = _tmpColor.r;
      colors[i * 3 + 1] = _tmpColor.g;
      colors[i * 3 + 2] = _tmpColor.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMesh = new THREE.Mesh(terrainGeo, this.assets.terrainMat);
    terrainMesh.position.set(centerX, 0, centerZ);
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);

    const instancedMeshes: THREE.InstancedMesh[] = [];
    const shadowInstancedMeshes: THREE.InstancedMesh[] = [];
    const undergrowthMeshes: THREE.InstancedMesh[] = [];
    const colliders: CylinderCollider[] = [];
    const chunkTrees: EndlessTreeRecord[] = [];
    const chunkBerries: EndlessBerryNode[] = [];
    let pineTrunkMesh: THREE.InstancedMesh | undefined;
    let pineCanopyMesh: THREE.InstancedMesh | undefined;
    let decTrunkMesh: THREE.InstancedMesh | undefined;
    let decCanopyMesh: THREE.InstancedMesh | undefined;
    let bushLeafMesh: THREE.InstancedMesh | undefined;
    let bushStemMesh: THREE.InstancedMesh | undefined;
    let berryClusterMesh: THREE.InstancedMesh | undefined;
    const castShadowHere = this.profile.shadowEnabled && ring <= this.profile.chunkShadowRadius;
    const density = this.profile.chunkPropDensity;

    // 2. Populate endless forest trees & boulders cleanly outside the core authored forest ring
    const cornerMaxDist = Math.hypot(Math.abs(centerX) + CHUNK_SIZE * 0.72, Math.abs(centerZ) + CHUNK_SIZE * 0.72);
    if (cornerMaxDist > CORE_PROP_RADIUS) {
      const rand = mulberry32(hashChunk(this.seed, cx, cz));
      const crash = getCrashSite();

      const pines: Array<{ x: number; y: number; z: number; s: number; ry: number; lx: number; lz: number; hidden: boolean }> = [];
      const decs: Array<{ x: number; y: number; z: number; s: number; ry: number; hidden: boolean }> = [];
      const rocks: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }> = [];

      const isClear = (x: number, z: number, minGap: number): boolean => {
        const minGap2 = minGap * minGap;
        for (const c of colliders) {
          const ddx = x - c.x;
          const ddz = z - c.z;
          if (ddx * ddx + ddz * ddz < minGap2) return false;
        }
        return true;
      };

      const maxTrees = Math.max(8, Math.round((lodTier === 2 ? 18 : 28) * Math.max(0.55, density)));
      for (let i = 0; i < 48 && pines.length + decs.length < maxTrees; i++) {
        const x = minX + 2 + rand() * (CHUNK_SIZE - 4);
        const z = minZ + 2 + rand() * (CHUNK_SIZE - 4);
        if (Math.hypot(x, z) < CORE_PROP_RADIUS) continue;
        if (Math.hypot(x - crash.x, z - crash.z) < CRASH_SITE_RADIUS - 0.5) continue;
        if (isInActualWater(x, z, 2.5)) continue;
        if (isInSwamp(x, z, 0) && rand() < 0.5) continue;
        if (getTerrainSlope(x, z) > 0.85) continue;
        if (!isClear(x, z, 5.6)) continue;

        const y = getTerrainHeight(x, z);
        if (y < WATER_LEVEL + 0.18) continue;
        const regionPineBias = 0.62 + 0.26 * Math.sin((x + this.seed * 0.001) * 0.0065) * Math.cos((z - this.seed * 0.001) * 0.0065);
        const isPine = rand() < regionPineBias;
        const s = 0.78 + rand() * 0.78;
        const ry = rand() * Math.PI * 2;
        const lx = isPine ? (rand() - 0.5) * 0.06 : 0;
        const lz = isPine ? (rand() - 0.5) * 0.06 : 0;

        const treeId = `et_${cx}_${cz}_${i}`;
        const alreadyHarvested = this.harvestedTreeIds.has(treeId);
        const radius = (isPine ? 0.52 : 0.56) * s;
        const maxHp = Math.max(4, Math.min(6, Math.round(3.8 + s * 1.4)));
        const savedHp = this.damagedTreeHp.get(treeId);
        const hp = alreadyHarvested ? 0 : savedHp !== undefined ? Math.min(maxHp, savedHp) : maxHp;
        const height = (isPine ? 11.2 : 9.4) * s;

        let instanceIndex = 0;
        if (isPine) {
          instanceIndex = pines.length;
          pines.push({ x, y, z, s, ry, lx, lz, hidden: alreadyHarvested });
        } else {
          instanceIndex = decs.length;
          decs.push({ x, y, z, s, ry, hidden: alreadyHarvested });
        }

        chunkTrees.push({
          id: treeId,
          chunkKey: key,
          kind: isPine ? 'pine' : 'deciduous',
          x,
          y,
          z,
          radius,
          height,
          scale: s,
          woodLeft: alreadyHarvested ? 0 : 4,
          hp,
          maxHp,
          harvested: alreadyHarvested,
          instanceIndex,
        });

        if (!alreadyHarvested) {
          colliders.push({
            id: treeId,
            x,
            z,
            radius,
            kind: 'tree',
          });
        }
      }

      for (let i = 0; i < 14 && rocks.length < 6; i++) {
        const x = minX + 3 + rand() * (CHUNK_SIZE - 6);
        const z = minZ + 3 + rand() * (CHUNK_SIZE - 6);
        if (Math.hypot(x, z) < CORE_PROP_RADIUS) continue;
        if (Math.hypot(x - crash.x, z - crash.z) < CRASH_SITE_RADIUS - 1.5) continue;
        if (!isClear(x, z, 3.2)) continue;
        if (isInActualWater(x, z, 0.8)) continue;
        const y = getTerrainHeight(x, z);
        const sx = 0.85 + rand() * 1.45;
        const sy = 0.6 + rand() * 0.9;
        const sz = 0.85 + rand() * 1.35;
        rocks.push({ x, y: y + sy * 0.28, z, sx, sy, sz, ry: rand() * Math.PI * 2 });
        colliders.push({
          id: `ec_${key}_r_${rocks.length}`,
          x,
          z,
          radius: Math.max(sx, sz) * 0.72,
          kind: 'rock',
        });
      }

      if (pines.length > 0) {
        const pt = new THREE.InstancedMesh(this.assets.pineTrunkGeo, this.assets.pineTrunkMat, pines.length);
        const pc = new THREE.InstancedMesh(this.assets.pineCanopyGeo, this.assets.pineCanopyMat, pines.length);
        pt.castShadow = castShadowHere;
        pt.receiveShadow = true;
        pc.castShadow = castShadowHere;
        pc.receiveShadow = true;
        pines.forEach((p, idx) => {
          if (p.hidden) {
            _dummy.position.set(p.x, p.y, p.z);
            _dummy.scale.setScalar(0);
          } else {
            _dummy.position.set(p.x, p.y - 0.12, p.z);
            _dummy.rotation.set(p.lx, p.ry, p.lz);
            _dummy.scale.set(p.s, p.s * (0.9 + (idx % 3) * 0.08), p.s);
          }
          _dummy.updateMatrix();
          pt.setMatrixAt(idx, _dummy.matrix);
          pc.setMatrixAt(idx, _dummy.matrix);
          const shade = 0.72 + ((idx * 37) % 10) * 0.04;
          pc.setColorAt(idx, _tmpColor.setRGB(shade * 0.94, shade * 1.04, shade * 0.88));
        });
        pt.instanceMatrix.needsUpdate = true;
        pc.instanceMatrix.needsUpdate = true;
        if (pc.instanceColor) pc.instanceColor.needsUpdate = true;
        pt.computeBoundingSphere();
        pc.computeBoundingSphere();
        group.add(pt, pc);
        instancedMeshes.push(pt, pc);
        shadowInstancedMeshes.push(pt, pc);
        pineTrunkMesh = pt;
        pineCanopyMesh = pc;
      }

      if (decs.length > 0) {
        const dt = new THREE.InstancedMesh(this.assets.decTrunkGeo, this.assets.decTrunkMat, decs.length);
        const dc = new THREE.InstancedMesh(this.assets.decCanopyGeo, this.assets.decCanopyMat, decs.length);
        dt.castShadow = castShadowHere;
        dt.receiveShadow = true;
        dc.castShadow = castShadowHere;
        dc.receiveShadow = true;
        decs.forEach((d, idx) => {
          if (d.hidden) {
            _dummy.position.set(d.x, d.y, d.z);
            _dummy.scale.setScalar(0);
          } else {
            _dummy.position.set(d.x, d.y - 0.08, d.z);
            _dummy.rotation.set(0, d.ry, 0);
            _dummy.scale.setScalar(d.s);
          }
          _dummy.updateMatrix();
          dt.setMatrixAt(idx, _dummy.matrix);
          dc.setMatrixAt(idx, _dummy.matrix);
          const autumn = idx % 4 === 0;
          const tone = 0.82 + (idx % 3) * 0.09;
          dc.setColorAt(
            idx,
            autumn
              ? _tmpColor.setRGB(1.06 * tone, 0.84 * tone, 0.44 * tone)
              : _tmpColor.setRGB(0.84 * tone, 0.98 * tone, 0.72 * tone),
          );
        });
        dt.instanceMatrix.needsUpdate = true;
        dc.instanceMatrix.needsUpdate = true;
        if (dc.instanceColor) dc.instanceColor.needsUpdate = true;
        dt.computeBoundingSphere();
        dc.computeBoundingSphere();
        group.add(dt, dc);
        instancedMeshes.push(dt, dc);
        shadowInstancedMeshes.push(dt, dc);
        decTrunkMesh = dt;
        decCanopyMesh = dc;
      }

      if (rocks.length > 0) {
        const rk = new THREE.InstancedMesh(this.assets.boulderGeo, this.assets.boulderMat, rocks.length);
        rk.castShadow = castShadowHere;
        rk.receiveShadow = true;
        rocks.forEach((r, idx) => {
          _dummy.position.set(r.x, r.y, r.z);
          _dummy.rotation.set(0.2, r.ry, -0.15);
          _dummy.scale.set(r.sx, r.sy, r.sz);
          _dummy.updateMatrix();
          rk.setMatrixAt(idx, _dummy.matrix);
          const shade = 0.76 + (idx % 4) * 0.09;
          rk.setColorAt(idx, _tmpColor.setRGB(shade, shade * 1.02, shade * 0.96));
        });
        rk.instanceMatrix.needsUpdate = true;
        if (rk.instanceColor) rk.instanceColor.needsUpdate = true;
        rk.computeBoundingSphere();
        group.add(rk);
        instancedMeshes.push(rk);
        shadowInstancedMeshes.push(rk);
      }

      // Lush woodland undergrowth (ferns, swaying grass clumps, airy shrubs) scaled for high FPS
      const showUndergrowth = ring <= this.profile.chunkUndergrowthRadius;
      const maxFerns = Math.max(6, Math.round(24 * density));
      const ferns: Array<{ x: number; y: number; z: number; s: number; ry: number; shade: number }> = [];
      for (let i = 0; i < 48 && ferns.length < maxFerns; i++) {
        const x = minX + 1.5 + rand() * (CHUNK_SIZE - 3);
        const z = minZ + 1.5 + rand() * (CHUNK_SIZE - 3);
        if (x * x + z * z < CORE_PROP_RADIUS * CORE_PROP_RADIUS) continue;
        if (Math.hypot(x - crash.x, z - crash.z) < 12.0) continue;
        if (isInActualWater(x, z, 1.4)) continue;
        if (getTrailInfluence(x, z) > 0.55) continue;
        const y = getTerrainHeight(x, z);
        if (y > 9.5 || y < WATER_LEVEL + 0.18) continue;
        ferns.push({ x, y, z, s: 0.75 + rand() * 0.82, ry: rand() * Math.PI * 2, shade: 0.74 + rand() * 0.4 });
      }
      if (ferns.length > 0 && lodTier < 2) {
        const fm = new THREE.InstancedMesh(this.assets.fernGeo, this.assets.fernMat, ferns.length);
        fm.receiveShadow = true;
        fm.visible = showUndergrowth;
        ferns.forEach((f, idx) => {
          _dummy.position.set(f.x, f.y - 0.04, f.z);
          _dummy.rotation.set(0, f.ry, 0);
          _dummy.scale.setScalar(f.s);
          _dummy.updateMatrix();
          fm.setMatrixAt(idx, _dummy.matrix);
          fm.setColorAt(idx, _tmpColor.setRGB(f.shade * 0.96, f.shade * 1.08, f.shade * 0.76));
        });
        fm.instanceMatrix.needsUpdate = true;
        if (fm.instanceColor) fm.instanceColor.needsUpdate = true;
        fm.computeBoundingSphere();
        group.add(fm);
        instancedMeshes.push(fm);
        undergrowthMeshes.push(fm);
      }

      const maxGrasses = Math.max(12, Math.round(64 * density));
      const grasses: Array<{ x: number; y: number; z: number; sx: number; sy: number; ry: number; tone: number }> = [];
      for (let i = 0; i < 110 && grasses.length < maxGrasses; i++) {
        const x = minX + 1 + rand() * (CHUNK_SIZE - 2);
        const z = minZ + 1 + rand() * (CHUNK_SIZE - 2);
        if (x * x + z * z < CORE_PROP_RADIUS * CORE_PROP_RADIUS) continue;
        if (Math.hypot(x - crash.x, z - crash.z) < 10.5) continue;
        if (isInActualWater(x, z, 1.2)) continue;
        if (getTrailInfluence(x, z) > 0.65) continue;
        const y = getTerrainHeight(x, z);
        if (y > 10.0 || y < WATER_LEVEL + 0.18) continue;
        const gs = 0.72 + rand() * 0.95;
        grasses.push({ x, y, z, sx: gs, sy: gs * (0.8 + rand() * 0.48), ry: rand() * Math.PI * 2, tone: 0.76 + rand() * 0.36 });
      }
      if (grasses.length > 0 && lodTier < 2) {
        const gm = new THREE.InstancedMesh(this.assets.grassGeo, this.assets.grassMat, grasses.length);
        gm.receiveShadow = true;
        gm.visible = showUndergrowth;
        grasses.forEach((g, idx) => {
          _dummy.position.set(g.x, g.y - 0.04, g.z);
          _dummy.rotation.set(0, g.ry, 0);
          _dummy.scale.set(g.sx, g.sy, g.sx);
          _dummy.updateMatrix();
          gm.setMatrixAt(idx, _dummy.matrix);
          gm.setColorAt(idx, _tmpColor.setRGB(0.84 * g.tone, 0.98 * g.tone, 0.7 * g.tone));
        });
        gm.instanceMatrix.needsUpdate = true;
        if (gm.instanceColor) gm.instanceColor.needsUpdate = true;
        gm.computeBoundingSphere();
        group.add(gm);
        instancedMeshes.push(gm);
        undergrowthMeshes.push(gm);
      }

      const maxShrubs = Math.max(3, Math.round(7 * density));
      const shrubs: Array<{ x: number; y: number; z: number; s: number; ry: number }> = [];
      for (let i = 0; i < 20 && shrubs.length < maxShrubs; i++) {
        const x = minX + 2 + rand() * (CHUNK_SIZE - 4);
        const z = minZ + 2 + rand() * (CHUNK_SIZE - 4);
        if (x * x + z * z < CORE_PROP_RADIUS * CORE_PROP_RADIUS) continue;
        if (Math.hypot(x - crash.x, z - crash.z) < 16.0) continue;
        if (isInActualWater(x, z, 1.9)) continue;
        if (getTrailInfluence(x, z) > 0.4) continue;
        const y = getTerrainHeight(x, z);
        if (y < WATER_LEVEL + 0.2) continue;
        shrubs.push({ x, y, z, s: 0.7 + rand() * 0.72, ry: rand() * Math.PI * 2 });
      }
      if (shrubs.length > 0 && lodTier < 2) {
        const sm = new THREE.InstancedMesh(this.assets.shrubGeo, this.assets.shrubMat, shrubs.length);
        sm.receiveShadow = true;
        sm.visible = showUndergrowth;
        shrubs.forEach((s, idx) => {
          _dummy.position.set(s.x, s.y - 0.06, s.z);
          _dummy.rotation.set(0, s.ry, 0);
          _dummy.scale.setScalar(s.s);
          _dummy.updateMatrix();
          sm.setMatrixAt(idx, _dummy.matrix);
        });
        sm.instanceMatrix.needsUpdate = true;
        sm.computeBoundingSphere();
        group.add(sm);
        instancedMeshes.push(sm);
        undergrowthMeshes.push(sm);
      }

      // Widespread dry-land Berry Bush spawning across all endless terrain (never in water!)
      const berryTypes: Array<'berries' | 'blueberries' | 'blackberries'> = ['berries', 'blueberries', 'blackberries'];
      const chunkBerryHash = hashChunk(this.seed ^ 0x42455252, cx, cz);
      const targetBerryCount = chunkBerryHash % 3 === 0 ? 2 : 1;
      for (let i = 0; i < 32 && chunkBerries.length < targetBerryCount; i++) {
        const x = minX + 4 + rand() * (CHUNK_SIZE - 8);
        const z = minZ + 4 + rand() * (CHUNK_SIZE - 8);
        if (x * x + z * z < CORE_PROP_RADIUS * CORE_PROP_RADIUS) continue;
        if (Math.hypot(x - crash.x, z - crash.z) < 11.5) continue;
        if (isInActualWater(x, z, 2.0)) continue;
        const y = getTerrainHeight(x, z);
        if (y < WATER_LEVEL + 0.25 || getTerrainSlope(x, z) > 0.85) continue;
        if (!isClear(x, z, 2.2)) continue;
        if (chunkBerries.some((b) => Math.hypot(b.x - x, b.z - z) < 9.0)) continue;
        const bIdx = chunkBerries.length;
        const bId = `eb_${cx}_${cz}_${bIdx}`;
        const bType = berryTypes[Math.floor(rand() * berryTypes.length)];
        chunkBerries.push({
          id: bId,
          chunkKey: key,
          type: bType,
          x,
          y,
          z,
          amount: 2,
          harvested: this.harvestedNodeIds.has(bId),
          instanceIndex: bIdx,
        });
      }
      if (chunkBerries.length > 0) {
        const bushLeafInst = new THREE.InstancedMesh(this.bushLeafGeo, this.bushLeafMat, chunkBerries.length);
        bushLeafInst.receiveShadow = true;
        const bushStemInst = new THREE.InstancedMesh(this.bushStemGeo, this.bushStemMat, chunkBerries.length);
        bushStemInst.receiveShadow = true;
        const berryInst = new THREE.InstancedMesh(this.berryClusterGeo, this.berryClusterMat, chunkBerries.length);
        chunkBerries.forEach((b, idx) => {
          const rotY = (idx * 1.7) % (Math.PI * 2);
          const isBroken = this.brokenBushIds.has(b.id) || this.harvestedNodeIds.has(b.id);
          const savedRegrow = this.pickedBerryRegrowHours.get(b.id);
          const waitingRegrow =
            !isBroken &&
            typeof savedRegrow === 'number' &&
            savedRegrow > this.currentTotalHours;
          if (isBroken) {
            b.broken = true;
            b.harvested = true;
            _dummy.position.set(b.x, b.y, b.z);
            _dummy.rotation.set(0, rotY, 0);
            _dummy.scale.setScalar(0);
          } else {
            b.broken = false;
            if (waitingRegrow) {
              b.harvested = true;
              b.regrowAtHours = savedRegrow;
            }
            _dummy.position.set(b.x, b.y, b.z);
            _dummy.rotation.set(0, rotY, 0);
            _dummy.scale.setScalar(1);
          }
          _dummy.updateMatrix();
          bushLeafInst.setMatrixAt(idx, _dummy.matrix);
          bushStemInst.setMatrixAt(idx, _dummy.matrix);

          if (b.broken || b.harvested) {
            _dummy.scale.setScalar(0);
          } else {
            _dummy.position.set(b.x, b.y, b.z);
            _dummy.rotation.set(0, rotY, 0);
            _dummy.scale.setScalar(1);
          }
          _dummy.updateMatrix();
          berryInst.setMatrixAt(idx, _dummy.matrix);
          if (b.type === 'blueberries') _tmpColor.setHex(0x3b63bd);
          else if (b.type === 'blackberries') _tmpColor.setHex(0x4b2a66);
          else _tmpColor.setHex(0xc82a3c);
          berryInst.setColorAt(idx, _tmpColor);
        });
        bushLeafInst.instanceMatrix.needsUpdate = true;
        bushStemInst.instanceMatrix.needsUpdate = true;
        berryInst.instanceMatrix.needsUpdate = true;
        if (berryInst.instanceColor) berryInst.instanceColor.needsUpdate = true;
        bushLeafInst.computeBoundingSphere();
        bushStemInst.computeBoundingSphere();
        berryInst.computeBoundingSphere();
        group.add(bushLeafInst, bushStemInst, berryInst);
        instancedMeshes.push(bushLeafInst, bushStemInst, berryInst);
        bushLeafMesh = bushLeafInst;
        bushStemMesh = bushStemInst;
        berryClusterMesh = berryInst;
      }
    }

    this.group.add(group);
    return {
      cx,
      cz,
      key,
      lodTier,
      group,
      terrainGeo,
      instancedMeshes,
      shadowInstancedMeshes,
      undergrowthMeshes,
      colliders,
      trees: chunkTrees,
      berries: chunkBerries,
      pineTrunkMesh,
      pineCanopyMesh,
      decTrunkMesh,
      decCanopyMesh,
      bushLeafMesh,
      bushStemMesh,
      berryClusterMesh,
    };
  }
}
