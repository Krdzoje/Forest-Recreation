import * as THREE from 'three';
import { buildExtraStructureMesh } from './extraStructures';
import { getCrashSite, getTerrainHeight, isInActualWater, mulberry32 } from './terrain';
import type { ProceduralTextureSet } from './textures';
import { MEADOW_CENTER_X, MEADOW_CENTER_Z, StructureType } from './types';

export interface WorldLandmark {
  id: string;
  type: StructureType;
  x: number;
  z: number;
  name: string;
}

export interface WorldContentSystem {
  group: THREE.Group;
  landmarks: WorldLandmark[];
  appleNodes: Array<{ id: string; x: number; y: number; z: number; harvested: boolean; group: THREE.Group }>;
  appleTargets: THREE.Object3D[];
  update: (dt: number) => void;
  resetAll: (seed: number) => void;
}

/**
 * Populates the forest world with homesteads, tree sheds, cabins, windmills, wells,
 * scarecrows, lantern posts, hay bales, and orchard apple pickups so the world feels rich and alive!
 */
export function createWorldContentSystem(
  textures: ProceduralTextureSet,
  initialSeed: number,
): WorldContentSystem {
  const group = new THREE.Group();
  const landmarkGroup = new THREE.Group();
  const appleGroup = new THREE.Group();
  group.add(landmarkGroup, appleGroup);

  const landmarks: WorldLandmark[] = [];
  const windmills: THREE.Object3D[] = [];
  const appleNodes: WorldContentSystem['appleNodes'] = [];
  const appleTargets: THREE.Object3D[] = [];

  const appleMat = new THREE.MeshStandardMaterial({ color: 0xd93c34, roughness: 0.25, metalness: 0.05 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x457532, roughness: 0.8 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.92 });
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  void buildExtraStructureMesh;
  void getCrashSite;

  const placeAppleOrchard = (cx: number, cz: number, rand: () => number, count: number, idPrefix: string) => {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rand() * 0.4;
      const r = 2.6 + rand() * 3.8;
      const ax = cx + Math.cos(ang) * r;
      const az = cz + Math.sin(ang) * r;
      if (isInActualWater(ax, az, 1.5)) continue;
      const ay = getTerrainHeight(ax, az);

      const tree = new THREE.Group();
      tree.position.set(ax, ay, az);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.4, 7), trunkMat);
      trunk.position.y = 1.2;
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 1), leafMat);
      crown.position.y = 3.05;
      tree.add(trunk, crown);

      // Visible fallen/low red apple cluster for pickup
      const cluster = new THREE.Group();
      for (let a = 0; a < 3; a++) {
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 7), appleMat);
        orb.position.set((a - 1) * 0.24, 0.16 + (a % 2) * 0.08, (a % 2) * 0.18 - 0.09);
        cluster.add(orb);
      }
      const proxy = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.9, 0.95), proxyMat);
      proxy.position.y = 0.4;
      const id = `${idPrefix}_${i}`;
      proxy.userData = { appleNodeId: id };
      cluster.add(proxy);
      cluster.position.set(0.55, 0, 0.55);
      tree.add(cluster);

      appleGroup.add(tree);
      appleTargets.push(proxy);
      appleNodes.push({ id, x: ax + 0.55, y: ay, z: az + 0.55, harvested: false, group: cluster });
    }
  };

  const populate = (seed: number) => {
    landmarkGroup.clear();
    appleGroup.clear();
    landmarks.length = 0;
    windmills.length = 0;
    appleNodes.length = 0;
    appleTargets.length = 0;

    const rand = mulberry32((seed ^ 0x99d1f3) >>> 0);
    const crash = getCrashSite();

    // All buildings & structures are player-built only (zero pre-placed builds on the map).
    // Only natural orchard apple trees spawn in clearings for foraging & cooking!
    placeAppleOrchard(4, 16, rand, 3, 'apple_glade');
    placeAppleOrchard(MEADOW_CENTER_X - 10, MEADOW_CENTER_Z + 12, rand, 4, 'apple_meadow');
  };

  populate(initialSeed);

  const update = (dt: number) => {
    for (const w of windmills) {
      w.rotation.z -= dt * 0.62;
    }
  };

  return {
    group,
    landmarks,
    appleNodes,
    appleTargets,
    update,
    resetAll: populate,
  };
}
