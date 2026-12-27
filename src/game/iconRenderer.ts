import * as THREE from 'three';
import { createCanonicalItemModel, ITEMS_WITH_CANONICAL_MODEL } from './itemModels';
import { createSurvivalAxeModel } from './models';
import type { ItemId } from './types';

const iconCache = new Map<ItemId, string>();
let renderFailed = false;
let atlasPromise: Promise<void> | null = null;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const fn of listeners) fn();
}

export function subscribeIconAtlas(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function getRenderedItemIcon(itemId: ItemId): string | null {
  return iconCache.get(itemId) ?? null;
}

function makeWoodGrainCanvas(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#8b623c';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 42; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(54,32,16,0.4)' : 'rgba(164,122,78,0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, i * 3.1);
    ctx.bezierCurveTo(42, i * 3.1 + 3, 86, i * 3.1 - 3, 128, i * 3.1);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeBarkCanvas(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c432d';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 70; i++) {
    const x = (i * 29) % 128;
    const y = (i * 47) % 128;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(34,24,16,0.65)' : 'rgba(128,96,68,0.45)';
    ctx.fillRect(x, y, 8 + (i % 6), 24 + (i % 18));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeStoneCanvas(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7e8380';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 95; i++) {
    const x = (i * 37) % 128;
    const y = (i * 53) % 128;
    const r = 4 + (i % 10);
    const v = 90 + ((i * 19) % 70);
    ctx.fillStyle = `rgba(${v},${v + 2},${v},0.4)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Build a crisp studio-ready 3D miniature matching the real in-game asset for each ItemId. */
function buildIconModel(
  itemId: ItemId,
  woodTex: THREE.CanvasTexture,
  barkTex: THREE.CanvasTexture,
  stoneTex: THREE.CanvasTexture,
): THREE.Group {
  const g = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.9, color: 0xa27e5a });
  const endMat = new THREE.MeshStandardMaterial({ color: 0xd4ae7c, roughness: 0.8 });
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.72, color: 0xac7d4f });
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.78, metalness: 0.08, color: 0xaab0aa });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x454c52, roughness: 0.34, metalness: 0.88 });
  const brightEdge = new THREE.MeshStandardMaterial({ color: 0xe3eaef, roughness: 0.14, metalness: 0.96 });
  const wrapMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.9 });

  switch (itemId) {
    case 'logs': {
      const specs = [
        [-0.24, -0.14, 0, 0.12],
        [0.24, -0.16, 0.05, -0.1],
        [0.0, 0.16, -0.04, 0.05],
      ];
      for (const [x, y, z, ry] of specs) {
        const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.35, 12), [barkMat, endMat, endMat]);
        lg.rotation.z = Math.PI / 2;
        lg.position.set(x * 0.45, y, z);
        lg.rotation.y = ry;
        lg.rotation.x = 0.28;
        g.add(lg);
      }
      g.rotation.set(0.28, -0.55, 0.08);
      break;
    }
    case 'sticks': {
      const sMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92, color: 0x9b7952 });
      for (let i = -2; i <= 2; i++) {
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.05, 1.48, 8), sMat);
        s.position.set(i * 0.075, i * 0.015, (i % 2) * 0.04);
        s.rotation.z = 0.55 + i * 0.08;
        g.add(s);
      }
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 6, 12), new THREE.MeshStandardMaterial({ color: 0xc2ab74, roughness: 0.9 }));
      tie.rotation.y = Math.PI / 2;
      tie.rotation.x = 0.45;
      g.add(tie);
      g.rotation.set(0.18, 0.3, 0);
      break;
    }
    case 'stone': {
      const m1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), stoneMat);
      m1.scale.set(1.18, 0.72, 0.95);
      m1.position.set(-0.12, -0.05, 0);
      m1.rotation.set(0.3, 0.7, 0.1);
      const m2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.68, color: 0xc6cac2 }));
      m2.scale.set(1.05, 0.66, 1.1);
      m2.position.set(0.28, -0.14, 0.12);
      g.add(m1, m2);
      g.rotation.set(0.35, -0.45, 0);
      break;
    }
    case 'flint': {
      const fMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.24, metalness: 0.32, color: 0x3b444d });
      const f1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), fMat);
      f1.scale.set(1.05, 1.25, 0.65);
      const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 5), new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0.38, color: 0x677582 }));
      f2.position.set(0.22, -0.1, 0.1);
      f2.rotation.set(0.5, 0.2, -0.6);
      g.add(f1, f2);
      g.rotation.set(0.2, 0.55, 0.2);
      break;
    }
    case 'fiber': {
      const fMat = new THREE.MeshStandardMaterial({ color: 0xc8be6f, roughness: 0.85 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.055, 1.15, 5), fMat);
        blade.position.set(Math.cos(a) * 0.14, 0.02, Math.sin(a) * 0.14);
        blade.rotation.set(Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32);
        g.add(blade);
      }
      const knot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0x8e7749, roughness: 0.92 }));
      knot.position.y = -0.22;
      g.add(knot);
      g.rotation.set(0.25, 0.4, 0.12);
      break;
    }
    case 'berries':
    case 'blueberries':
    case 'blackberries': {
      const hex = itemId === 'blueberries' ? 0x3f6ec4 : itemId === 'blackberries' ? 0x382848 : 0xd02b3c;
      const bMat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.22, metalness: 0.08 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x4b7834, roughness: 0.72, side: THREE.DoubleSide });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.65, 6), new THREE.MeshStandardMaterial({ color: 0x4d6b34, roughness: 0.85 }));
      stem.position.y = 0.2;
      stem.rotation.z = -0.22;
      g.add(stem);
      const pts = [
        [0, -0.1, 0.16], [0.22, -0.02, 0.04], [-0.22, -0.05, 0.05],
        [0.12, 0.14, -0.08], [-0.14, 0.12, -0.05], [0, -0.24, -0.04],
      ];
      for (const [bx, by, bz] of pts) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 10), bMat);
        b.position.set(bx, by, bz);
        g.add(b);
      }
      const l1 = new THREE.Mesh(new THREE.CircleGeometry(0.22, 8), leafMat);
      l1.scale.set(1.3, 0.65, 1);
      l1.position.set(-0.22, 0.34, 0.02);
      l1.rotation.set(0.2, 0.2, 0.5);
      const l2 = l1.clone();
      l2.position.set(0.2, 0.3, 0.05);
      l2.rotation.z = -0.5;
      g.add(l1, l2);
      g.rotation.set(0.18, 0.28, 0);
      break;
    }
    case 'mushrooms': {
      const sMat = new THREE.MeshStandardMaterial({ color: 0xe9dbc0, roughness: 0.84 });
      const cMat = new THREE.MeshStandardMaterial({ color: 0xbf6330, roughness: 0.44 });
      const spotMat = new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.8 });
      const m1 = new THREE.Group();
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.62, 10), sMat);
      st.position.y = -0.18;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), cMat);
      cap.position.y = 0.06;
      cap.scale.set(1.12, 0.82, 1.12);
      m1.add(st, cap);
      for (const [sx, sy, sz] of [[0.18, 0.28, 0.2], [-0.2, 0.24, 0.18], [0.02, 0.34, -0.16]]) {
        const sp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), spotMat);
        sp.position.set(sx, sy, sz);
        m1.add(sp);
      }
      g.add(m1);
      g.rotation.set(0.25, -0.35, -0.14);
      break;
    }
    case 'water': {
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.27, 0.92, 16),
        new THREE.MeshPhysicalMaterial({ color: 0x4ca9cc, roughness: 0.12, clearcoat: 1.0, transparent: true, opacity: 0.86 }),
      );
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.288, 0.288, 0.28, 16), new THREE.MeshStandardMaterial({ color: 0xebf2f5, roughness: 0.6 }));
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 0.22, 14), new THREE.MeshPhysicalMaterial({ color: 0x62b8d6, roughness: 0.14, transparent: true, opacity: 0.86 }));
      neck.position.y = 0.54;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 12), new THREE.MeshStandardMaterial({ color: 0xf2f6f8, roughness: 0.32 }));
      cap.position.y = 0.68;
      g.add(body, label, neck, cap);
      g.rotation.set(0.22, 0.35, -0.2);
      break;
    }
    case 'packaged_food': {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.86, 0.32), new THREE.MeshStandardMaterial({ color: 0xc98a40, roughness: 0.48, metalness: 0.12 }));
      const label = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.34), new THREE.MeshStandardMaterial({ color: 0xf2e8ce, roughness: 0.68 }));
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.35), new THREE.MeshStandardMaterial({ color: 0x3b5942, roughness: 0.6 }));
      strip.position.y = 0.06;
      g.add(pouch, label, strip);
      g.rotation.set(0.2, -0.45, -0.1);
      break;
    }
    case 'bandage': {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.58, 16), new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.88 }));
      roll.rotation.z = Math.PI / 2;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.6, 12), new THREE.MeshStandardMaterial({ color: 0x9b7e5c, roughness: 0.9 }));
      core.rotation.z = Math.PI / 2;
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.48), new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 0.88 }));
      flap.position.set(0, -0.29, 0.24);
      g.add(roll, core, flap);
      g.rotation.set(0.4, -0.5, -0.2);
      break;
    }
    case 'medicine': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.66, 0.44), new THREE.MeshStandardMaterial({ color: 0xebeae4, roughness: 0.4 }));
      const cH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.46), new THREE.MeshStandardMaterial({ color: 0xd13333, roughness: 0.35 }));
      const cV = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.42, 0.46), new THREE.MeshStandardMaterial({ color: 0xd13333, roughness: 0.35 }));
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 6, 12, Math.PI), darkMetal);
      handle.position.y = 0.34;
      g.add(box, cH, cV, handle);
      g.rotation.set(0.24, -0.45, -0.06);
      break;
    }
    case 'axe': {
      const axe = createSurvivalAxeModel({
        handleMat: woodMat,
        wrapMat,
        headMat: darkMetal,
        edgeMat: brightEdge,
      });
      axe.scale.setScalar(2.2);
      axe.position.set(0, -0.06, 0);
      axe.rotation.set(0.18, -1.2, -0.58);
      g.add(axe);
      break;
    }
    case 'lighter': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.64, 0.24), new THREE.MeshStandardMaterial({ color: 0x30363c, roughness: 0.32, metalness: 0.78 }));
      body.position.y = -0.16;
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.26), brightEdge);
      rim.position.y = 0.18;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.24), new THREE.MeshStandardMaterial({ color: 0xd9aa44, roughness: 0.22, metalness: 0.88 }));
      lid.position.set(-0.3, 0.36, 0);
      lid.rotation.z = 0.92;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.44, 10), new THREE.MeshBasicMaterial({ color: 0xffb344 }));
      flame.position.set(0, 0.48, 0);
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 8), new THREE.MeshBasicMaterial({ color: 0xfff5c0 }));
      core.position.set(0, 0.4, 0);
      g.add(body, rim, lid, flame, core);
      g.rotation.set(0.2, -0.45, -0.12);
      break;
    }
    case 'flint_steel': {
      const flint = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshStandardMaterial({ color: 0x454f57, roughness: 0.26, metalness: 0.32 }));
      flint.position.set(-0.24, -0.05, 0);
      const striker = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 8, 16, Math.PI * 1.4), brightEdge);
      striker.position.set(0.22, 0.05, 0.06);
      striker.rotation.z = 0.8;
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: 0xffdf7a }));
      spark.position.set(0.02, 0.14, 0.16);
      g.add(flint, striker, spark);
      g.rotation.set(0.2, -0.25, 0);
      break;
    }
    case 'spear': {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 1.42, 8), woodMat);
      shaft.position.y = -0.14;
      const lash = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0xc2b07a, roughness: 0.9 }));
      lash.position.y = 0.48;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.48, 4), new THREE.MeshStandardMaterial({ color: 0x627078, roughness: 0.22, metalness: 0.42 }));
      tip.position.y = 0.72;
      g.add(shaft, lash, tip);
      g.rotation.set(0.12, 0.2, -0.78);
      break;
    }
    case 'torch': {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 1.05, 8), barkMat);
      stick.position.y = -0.22;
      const rag = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.088, 0.26, 9), wrapMat);
      rag.position.y = 0.26;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.48, 9), new THREE.MeshBasicMaterial({ color: 0xff9828 }));
      flame.position.y = 0.56;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 7), new THREE.MeshBasicMaterial({ color: 0xfff0a2 }));
      inner.position.y = 0.48;
      g.add(stick, rag, flame, inner);
      g.rotation.set(0.15, -0.25, -0.35);
      break;
    }
    case 'campfire': {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 1), stoneMat);
        st.position.set(Math.cos(a) * 0.48, -0.22, Math.sin(a) * 0.48);
        st.scale.set(1.1, 0.7, 0.95);
        g.add(st);
      }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.72, 7), barkMat);
        lg.position.set(Math.cos(a) * 0.16, -0.06, Math.sin(a) * 0.16);
        lg.rotation.set(Math.sin(a) * 0.72, 0, Math.cos(a) * 0.72);
        g.add(lg);
      }
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 8), new THREE.MeshBasicMaterial({ color: 0xff7b20 }));
      flame.position.y = 0.18;
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.36, 7), new THREE.MeshBasicMaterial({ color: 0xffea96 }));
      core.position.y = 0.12;
      g.add(flame, core);
      g.rotation.set(0.32, 0.4, 0);
      break;
    }
    case 'shelter': {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.92), woodMat);
      deck.position.y = -0.35;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.56, 0.1), barkMat);
      back.position.set(0, -0.05, -0.38);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 1.06), woodMat);
      roof.position.set(0, 0.28, 0);
      roof.rotation.x = 0.28;
      const postGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.8, 7);
      const fl = new THREE.Mesh(postGeo, barkMat);
      fl.position.set(-0.46, 0.02, 0.36);
      const fr = fl.clone();
      fr.position.x = 0.46;
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.16, 6), new THREE.MeshBasicMaterial({ color: 0xffb84a }));
      lantern.position.set(0.3, 0.18, 0.36);
      g.add(deck, back, roof, fl, fr, lantern);
      g.rotation.set(0.28, -0.55, 0);
      break;
    }
    case 'fishing_rod': {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.35, -0.55, 0),
        new THREE.Vector3(-0.08, -0.05, 0),
        new THREE.Vector3(0.25, 0.35, 0),
        new THREE.Vector3(0.55, 0.52, 0),
      ]);
      const rod = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.045, 7, false), woodMat);
      const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12), darkMetal);
      reel.rotation.x = Math.PI / 2;
      reel.position.set(-0.08, -0.22, 0.08);
      const bobber = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xe04838, roughness: 0.3 }),
      );
      bobber.position.set(0.52, -0.18, 0);
      g.add(rod, reel, bobber);
      g.rotation.set(0.15, -0.35, 0);
      break;
    }
    case 'raw_fish':
    case 'cooked_fish': {
      const cooked = itemId === 'cooked_fish';
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 12, 10),
        new THREE.MeshStandardMaterial({
          color: cooked ? 0xd98038 : 0x5d94a6,
          roughness: cooked ? 0.55 : 0.25,
          metalness: cooked ? 0.1 : 0.3,
        }),
      );
      body.scale.set(1.85, 0.78, 0.45);
      const tail = new THREE.Mesh(
        new THREE.ConeGeometry(0.26, 0.38, 4),
        new THREE.MeshStandardMaterial({ color: cooked ? 0x994a1f : 0x3b6370, roughness: 0.6 }),
      );
      tail.rotation.z = -Math.PI / 2;
      tail.scale.set(1.0, 1.0, 0.25);
      tail.position.set(-0.56, 0, 0);
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 6),
        new THREE.MeshBasicMaterial({ color: cooked ? 0x2a180a : 0x111518 }),
      );
      eye.position.set(0.32, 0.06, 0.11);
      g.add(body, tail, eye);
      g.rotation.set(0.22, -0.45, -0.22);
      break;
    }
    case 'iron_axe': {
      const darkWood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.72, color: 0x5c3e26 });
      const ironHead = new THREE.MeshStandardMaterial({ color: 0x363d44, roughness: 0.25, metalness: 0.92 });
      const gleamEdge = new THREE.MeshStandardMaterial({ color: 0xf1f6fa, roughness: 0.1, metalness: 0.98 });
      const axe = createSurvivalAxeModel({
        handleMat: darkWood,
        wrapMat,
        headMat: ironHead,
        edgeMat: gleamEdge,
      });
      axe.scale.setScalar(2.3);
      axe.position.set(0, -0.06, 0);
      axe.rotation.set(0.18, -1.2, -0.58);
      g.add(axe);
      break;
    }
    case 'pickaxe': {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.38, 10), woodMat);
      handle.position.y = -0.14;
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.22), darkMetal);
      collar.position.y = 0.48;
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.14), stoneMat);
      armL.position.set(-0.24, 0.45, 0);
      armL.rotation.z = 0.22;
      const tipL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 4), brightEdge);
      tipL.rotation.z = Math.PI / 2 - 0.28;
      tipL.position.set(-0.56, 0.37, 0);
      const armR = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.14), stoneMat);
      armR.position.set(0.2, 0.45, 0);
      armR.rotation.z = -0.2;
      const chiselR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.18), brightEdge);
      chiselR.position.set(0.45, 0.39, 0);
      chiselR.rotation.z = -0.28;
      g.add(handle, collar, armL, tipL, armR, chiselR);
      g.rotation.set(0.16, -0.35, -0.62);
      break;
    }
    case 'bow': {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.22, -0.78, 0),
        new THREE.Vector3(0.12, -0.45, 0),
        new THREE.Vector3(0.25, 0, 0),
        new THREE.Vector3(0.12, 0.45, 0),
        new THREE.Vector3(-0.22, 0.78, 0),
      ]);
      const stave = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.055, 8, false), woodMat);
      const str = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 1.54, 6),
        new THREE.MeshStandardMaterial({ color: 0xe2dbc6, roughness: 0.85 }),
      );
      str.position.x = -0.22;
      const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 6), barkMat);
      arrow.rotation.z = Math.PI / 2;
      arrow.position.set(0.1, 0.04, 0.04);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 4), darkMetal);
      tip.rotation.z = -Math.PI / 2;
      tip.position.set(0.72, 0.04, 0.04);
      g.add(stave, str, arrow, tip);
      g.rotation.set(0.12, -0.35, -0.42);
      break;
    }
    case 'arrows': {
      for (let i = -1; i <= 1; i++) {
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.32, 6), woodMat);
        sh.position.set(i * 0.14, 0, i * 0.04);
        const hd = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.22, 4), darkMetal);
        hd.position.set(i * 0.14, 0.72, i * 0.04);
        const fl = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.26, 0.02),
          new THREE.MeshStandardMaterial({ color: 0xebe6d6, roughness: 0.85 }),
        );
        fl.position.set(i * 0.14, -0.54, i * 0.04);
        g.add(sh, hd, fl);
      }
      g.rotation.set(0.14, 0.25, -0.68);
      break;
    }
    case 'iron_ore': {
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.52, 1),
        new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x3b4046, roughness: 0.86 }),
      );
      const oreMat = new THREE.MeshStandardMaterial({ color: 0xb87e55, roughness: 0.28, metalness: 0.86 });
      for (const [x, y, z, r] of [[0.24, 0.22, 0.34, 0.18], [-0.26, -0.08, 0.3, 0.15], [0.05, -0.24, 0.32, 0.16]]) {
        const n = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), oreMat);
        n.position.set(x, y, z);
        g.add(n);
      }
      g.add(rock);
      g.rotation.set(0.25, -0.4, 0.12);
      break;
    }
    case 'feathers': {
      for (let i = -1; i <= 1; i++) {
        const f = new THREE.Mesh(
          new THREE.PlaneGeometry(0.26, 1.08),
          new THREE.MeshStandardMaterial({
            color: i === 0 ? 0xf2eee2 : 0x9aa0a6,
            roughness: 0.85,
            side: THREE.DoubleSide,
          }),
        );
        f.position.set(i * 0.15, i * 0.04, i * 0.05);
        f.rotation.z = -0.35 + i * 0.24;
        g.add(f);
      }
      g.rotation.set(0.2, 0.3, 0.1);
      break;
    }
    case 'pine_resin': {
      const drop = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.45, 1),
        new THREE.MeshStandardMaterial({ color: 0xee9c2a, roughness: 0.18, metalness: 0.08 }),
      );
      drop.scale.set(0.95, 1.15, 0.85);
      const drop2 = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xffc45c, roughness: 0.15 }),
      );
      drop2.position.set(0.3, -0.22, 0.18);
      g.add(drop, drop2);
      g.rotation.set(0.25, -0.4, 0);
      break;
    }
    case 'herbs': {
      const lm = new THREE.MeshStandardMaterial({ color: 0x4db366, roughness: 0.72, side: THREE.DoubleSide });
      const bm = new THREE.MeshStandardMaterial({ color: 0xf7f2c6, roughness: 0.5 });
      for (let i = -1; i <= 1; i++) {
        const lf = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 4), lm);
        lf.position.set(i * 0.18, 0, Math.abs(i) * 0.08);
        lf.rotation.z = -i * 0.34;
        g.add(lf);
      }
      for (const [bx, by] of [[-0.14, 0.34], [0.16, 0.28], [0, 0.44]]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), bm);
        b.position.set(bx, by, 0.14);
        g.add(b);
      }
      g.rotation.set(0.18, -0.2, 0);
      break;
    }
    case 'healing_salve': {
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.38, 0.58, 16),
        new THREE.MeshStandardMaterial({ color: 0x3b5941, roughness: 0.32 }),
      );
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.16, 16),
        new THREE.MeshStandardMaterial({ color: 0xdfb254, roughness: 0.35 }),
      );
      lid.position.y = 0.34;
      const cross = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.09, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xe6f2e8, roughness: 0.4 }),
      );
      cross.position.set(0, 0, 0.42);
      const crossV = cross.clone();
      crossV.rotation.z = Math.PI / 2;
      g.add(jar, lid, cross, crossV);
      g.rotation.set(0.28, -0.45, -0.08);
      break;
    }
    case 'raw_meat':
    case 'cooked_meat': {
      const cooked = itemId === 'cooked_meat';
      const cut = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.48, 1),
        new THREE.MeshStandardMaterial({ color: cooked ? 0x7c3919 : 0xc03a36, roughness: cooked ? 0.62 : 0.32 }),
      );
      cut.scale.set(1.25, 0.55, 0.95);
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.2, 0.24),
        new THREE.MeshStandardMaterial({ color: cooked ? 0xc29368 : 0xf0ddd4, roughness: 0.68 }),
      );
      rim.position.set(0.22, 0.1, 0.1);
      g.add(cut, rim);
      g.rotation.set(0.36, -0.4, -0.15);
      break;
    }
    case 'animal_hide': {
      const roll = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.32, 1.05, 14),
        new THREE.MeshStandardMaterial({ color: 0x7d5738, roughness: 0.92 }),
      );
      roll.rotation.z = Math.PI / 2;
      const strap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.315, 0.315, 0.12, 14),
        new THREE.MeshStandardMaterial({ color: 0xc8b282, roughness: 0.9 }),
      );
      strap.rotation.z = Math.PI / 2;
      g.add(roll, strap);
      g.rotation.set(0.28, -0.48, -0.2);
      break;
    }
    case 'bone': {
      const bMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d3, roughness: 0.68 });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 1.05, 10), bMat);
      shaft.rotation.z = Math.PI / 2;
      for (const sx of [-0.52, 0.52]) {
        const k1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bMat);
        k1.position.set(sx, 0.09, 0);
        const k2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bMat);
        k2.position.set(sx, -0.09, 0);
        g.add(k1, k2);
      }
      g.add(shaft);
      g.rotation.set(0.22, -0.35, 0.52);
      break;
    }
    case 'bone_armor': {
      const bMat = new THREE.MeshStandardMaterial({ color: 0xe6e0cf, roughness: 0.58 });
      const strapMat = new THREE.MeshStandardMaterial({ color: 0x4b3623, roughness: 0.88 });
      const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.88, 12), strapMat);
      vest.scale.set(1.1, 1.0, 0.62);
      g.add(vest);
      for (let i = -1; i <= 1; i++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.39 - Math.abs(i) * 0.03, 0.068, 8, 14, Math.PI * 1.1), bMat);
        rib.rotation.x = Math.PI / 2;
        rib.rotation.z = -Math.PI * 0.05;
        rib.position.set(0, i * 0.2, 0.04);
        g.add(rib);
      }
      for (const sx of [-0.46, 0.46]) {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), bMat);
        pauldron.position.set(sx, 0.36, 0.02);
        pauldron.rotation.z = sx < 0 ? 0.42 : -0.42;
        g.add(pauldron);
      }
      g.rotation.set(0.18, -0.32, 0);
      break;
    }
    case 'wheat':
    case 'hay_bale': {
      const wMat = new THREE.MeshStandardMaterial({ color: itemId === 'hay_bale' ? 0xcfa43f : 0xe3be4b, roughness: 0.78 });
      if (itemId === 'hay_bale') {
        const bale = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.62), wMat);
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.59, 0.08), new THREE.MeshStandardMaterial({ color: 0x7a542d, roughness: 0.9 }));
        strap.position.z = -0.15;
        const s2 = strap.clone();
        s2.position.z = 0.15;
        g.add(bale, strap, s2);
        g.rotation.set(0.32, -0.45, 0);
      } else {
        for (let i = -2; i <= 2; i++) {
          const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 1.12, 6), wMat);
          stalk.position.set(i * 0.09, 0, Math.abs(i) * 0.02);
          stalk.rotation.z = -i * 0.14;
          const head = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.36, 6), wMat);
          head.position.set(i * 0.16, 0.44, Math.abs(i) * 0.02);
          head.rotation.z = -i * 0.16;
          g.add(stalk, head);
        }
        g.rotation.set(0.16, 0.25, -0.35);
      }
      break;
    }
    case 'wheat_seeds': {
      const pouch = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), new THREE.MeshStandardMaterial({ color: 0xb68d57, roughness: 0.9 }));
      pouch.scale.set(0.95, 1.1, 0.78);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 6, 12), new THREE.MeshStandardMaterial({ color: 0x5c3e21, roughness: 0.9 }));
      tie.rotation.x = Math.PI / 2;
      tie.position.y = 0.34;
      const seedMat = new THREE.MeshStandardMaterial({ color: 0xdfd08a, roughness: 0.65 });
      for (const [sx, sy, sz] of [[-0.14, 0.46, 0.06], [0.1, 0.48, -0.04], [0.02, 0.42, 0.12]]) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), seedMat);
        s.position.set(sx, sy, sz);
        g.add(s);
      }
      g.add(pouch, tie);
      g.rotation.set(0.24, -0.35, 0);
      break;
    }
    case 'hoe':
    case 'iron_hoe': {
      const iron = itemId === 'iron_hoe';
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 1.46, 8), woodMat);
      shaft.position.y = -0.14;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.14), iron ? brightEdge : stoneMat);
      blade.position.set(0.24, 0.52, 0);
      blade.rotation.z = -0.25;
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.18), iron ? darkMetal : stoneMat);
      lip.position.set(0.5, 0.36, 0);
      lip.rotation.z = 0.18;
      g.add(shaft, blade, lip);
      g.rotation.set(0.18, -0.35, -0.62);
      break;
    }
    case 'watering_can': {
      const mat = new THREE.MeshStandardMaterial({ color: 0x5c899e, roughness: 0.35, metalness: 0.55 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.58, 14), mat);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.56, 8), mat);
      spout.position.set(0.38, 0.12, 0);
      spout.rotation.z = -0.95;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 6, 12, Math.PI), darkMetal);
      handle.position.set(-0.26, 0.05, 0);
      handle.rotation.z = Math.PI / 2;
      g.add(body, spout, handle);
      g.rotation.set(0.2, -0.35, 0);
      break;
    }
    case 'flour': {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.84, 0.42), new THREE.MeshStandardMaterial({ color: 0xefe7d4, roughness: 0.92 }));
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.44), new THREE.MeshStandardMaterial({ color: 0xc2934c, roughness: 0.8 }));
      g.add(bag, band);
      g.rotation.set(0.22, -0.4, 0);
      break;
    }
    case 'bread': {
      const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), new THREE.MeshStandardMaterial({ color: 0xc88336, roughness: 0.72 }));
      loaf.scale.set(1.28, 0.68, 0.84);
      const score = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.22), new THREE.MeshStandardMaterial({ color: 0xe6be78, roughness: 0.85 }));
      score.position.y = 0.26;
      g.add(loaf, score);
      g.rotation.set(0.28, -0.45, 0);
      break;
    }
    case 'milk_bucket': {
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.66, 14), brightEdge);
      const milk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 14), new THREE.MeshStandardMaterial({ color: 0xfffef8, roughness: 0.25 }));
      milk.position.y = 0.31;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 6, 14, Math.PI), darkMetal);
      handle.position.y = 0.3;
      g.add(bucket, milk, handle);
      g.rotation.set(0.28, -0.35, 0);
      break;
    }
    case 'cheese':
    case 'butter': {
      const cMat = new THREE.MeshStandardMaterial({ color: itemId === 'cheese' ? 0xf2c849 : 0xfae696, roughness: 0.52 });
      const block = itemId === 'cheese'
        ? new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.34, 6, 1, false, 0, Math.PI * 0.65), cMat)
        : new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.32, 0.48), cMat);
      g.add(block);
      g.rotation.set(0.4, -0.5, 0);
      break;
    }
    case 'wool': {
      const wm = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.96 });
      for (const [x, y, z, r] of [[0, 0, 0, 0.36], [0.24, 0.14, 0.1, 0.24], [-0.24, -0.06, 0.12, 0.25], [0.08, -0.18, -0.12, 0.24]]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), wm);
        puff.position.set(x, y, z);
        g.add(puff);
      }
      break;
    }
    case 'cloth': {
      const fold = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.64), new THREE.MeshStandardMaterial({ color: 0xd9cbb2, roughness: 0.9 }));
      const fold2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.22, 0.58), new THREE.MeshStandardMaterial({ color: 0xe8dfd0, roughness: 0.9 }));
      fold2.position.y = 0.2;
      g.add(fold, fold2);
      g.rotation.set(0.36, -0.45, 0);
      break;
    }
    case 'warm_coat': {
      const coat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.88, 0.34), new THREE.MeshStandardMaterial({ color: 0x8f5d38, roughness: 0.88 }));
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.18, 0.38), new THREE.MeshStandardMaterial({ color: 0xf0ebe0, roughness: 0.95 }));
      trim.position.y = 0.38;
      g.add(coat, trim);
      g.rotation.set(0.18, -0.32, 0);
      break;
    }
    case 'raw_beef':
    case 'cooked_beef': {
      const cooked = itemId === 'cooked_beef';
      const slab = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.48, 1),
        new THREE.MeshStandardMaterial({ color: cooked ? 0x6b2f16 : 0xb22826, roughness: cooked ? 0.58 : 0.28 }),
      );
      slab.scale.set(1.32, 0.48, 0.98);
      const fat = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.055, 6, 12),
        new THREE.MeshStandardMaterial({ color: cooked ? 0xd9b078 : 0xf2e4df, roughness: 0.65 }),
      );
      fat.rotation.x = Math.PI / 2;
      fat.position.set(0.18, 0.14, 0);
      g.add(slab, fat);
      g.rotation.set(0.42, -0.35, -0.1);
      break;
    }
    case 'raw_mutton':
    case 'cooked_mutton': {
      const cooked = itemId === 'cooked_mutton';
      const chop = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 12, 10),
        new THREE.MeshStandardMaterial({ color: cooked ? 0x9b4b28 : 0xd46a64, roughness: cooked ? 0.6 : 0.32 }),
      );
      chop.scale.set(1.25, 0.55, 0.85);
      const bone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.05, 0.62, 8),
        new THREE.MeshStandardMaterial({ color: 0xeee8d8, roughness: 0.72 }),
      );
      bone.rotation.z = Math.PI / 2;
      bone.position.set(-0.42, 0.02, 0);
      g.add(chop, bone);
      g.rotation.set(0.36, -0.45, -0.2);
      break;
    }
    case 'raw_venison':
    case 'cooked_venison': {
      const cooked = itemId === 'cooked_venison';
      const haunch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.36, 0.78, 10),
        new THREE.MeshStandardMaterial({ color: cooked ? 0x733a22 : 0xa33238, roughness: cooked ? 0.52 : 0.3 }),
      );
      haunch.rotation.z = Math.PI / 2;
      haunch.scale.set(1.0, 0.9, 0.68);
      const rib = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.36, 8),
        new THREE.MeshStandardMaterial({ color: 0xebe4d4, roughness: 0.75 }),
      );
      rib.rotation.z = Math.PI / 2;
      rib.position.set(0.5, 0, 0);
      g.add(haunch, rib);
      g.rotation.set(0.3, -0.35, -0.32);
      break;
    }
    case 'raw_rabbit':
    case 'cooked_rabbit': {
      const cooked = itemId === 'cooked_rabbit';
      const leg = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 10, 8),
        new THREE.MeshStandardMaterial({ color: cooked ? 0xb56d3d : 0xdca096, roughness: cooked ? 0.58 : 0.34 }),
      );
      leg.scale.set(1.38, 0.72, 0.72);
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.048, 0.58, 7),
        new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.75 }),
      );
      stick.rotation.z = Math.PI / 2;
      stick.position.set(-0.36, -0.02, 0);
      g.add(leg, stick);
      g.rotation.set(0.35, -0.38, -0.38);
      break;
    }
    case 'raw_wolf_meat':
    case 'cooked_wolf_meat': {
      const cooked = itemId === 'cooked_wolf_meat';
      const flank = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.32, 0.58),
        new THREE.MeshStandardMaterial({ color: cooked ? 0x5c2d1e : 0x822630, roughness: cooked ? 0.68 : 0.35 }),
      );
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.98, 0.08, 0.14),
        new THREE.MeshStandardMaterial({ color: cooked ? 0x2f180e : 0xd8c6c2, roughness: 0.8 }),
      );
      stripe.position.set(0, 0.16, 0.1);
      g.add(flank, stripe);
      g.rotation.set(0.45, -0.45, -0.18);
      break;
    }
    case 'raw_bear_meat':
    case 'cooked_bear_meat': {
      const cooked = itemId === 'cooked_bear_meat';
      const roast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.5, 0.42, 12),
        new THREE.MeshStandardMaterial({ color: cooked ? 0x4f2314 : 0x701e22, roughness: cooked ? 0.52 : 0.3 }),
      );
      roast.scale.set(1.25, 1.0, 0.88);
      const centerBone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.46, 8),
        new THREE.MeshStandardMaterial({ color: 0xede5d2, roughness: 0.72 }),
      );
      g.add(roast, centerBone);
      g.rotation.set(0.55, -0.35, -0.1);
      break;
    }
    case 'apple': {
      const ap = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12), new THREE.MeshStandardMaterial({ color: 0xd9382e, roughness: 0.24 }));
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 6), barkMat);
      st.position.y = 0.44;
      const lf = new THREE.Mesh(new THREE.CircleGeometry(0.16, 8), new THREE.MeshStandardMaterial({ color: 0x4ea340, side: THREE.DoubleSide }));
      lf.position.set(0.16, 0.46, 0);
      lf.rotation.set(0.3, 0.2, 0.5);
      g.add(ap, st, lf);
      break;
    }
    case 'apple_pie': {
      const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.44, 0.26, 16), new THREE.MeshStandardMaterial({ color: 0xd9a24c, roughness: 0.72 }));
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), new THREE.MeshStandardMaterial({ color: 0xc27f32, roughness: 0.75 }));
      top.scale.y = 0.45;
      top.position.y = 0.06;
      g.add(pan, top);
      g.rotation.set(0.46, -0.35, 0);
      break;
    }
    case 'soup_stew': {
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.48, 14, 10, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.54), woodMat);
      const broth = new THREE.Mesh(new THREE.CircleGeometry(0.44, 14), new THREE.MeshStandardMaterial({ color: 0xb55d24, roughness: 0.22 }));
      broth.rotation.x = -Math.PI / 2;
      broth.position.y = 0.04;
      g.add(bowl, broth);
      g.rotation.set(0.46, -0.25, 0);
      break;
    }
    case 'rope': {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.11, 8, 18), new THREE.MeshStandardMaterial({ color: 0xc4a168, roughness: 0.94 }));
      const coil2 = coil.clone();
      coil2.position.y = 0.18;
      g.add(coil, coil2);
      g.rotation.set(0.58, -0.3, 0);
      break;
    }
    case 'compass': {
      const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.16, 18), new THREE.MeshStandardMaterial({ color: 0xd4a948, roughness: 0.26, metalness: 0.88 }));
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.18, 18), new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.5 }));
      const needle = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.46, 4), new THREE.MeshBasicMaterial({ color: 0xd9382e }));
      needle.rotation.z = -Math.PI / 2;
      needle.position.set(0.1, 0.12, 0);
      g.add(caseM, face, needle);
      g.rotation.set(0.85, -0.3, 0);
      break;
    }
    case 'spyglass': {
      const brass = new THREE.MeshStandardMaterial({ color: 0xd4a644, roughness: 0.24, metalness: 0.88 });
      const tube1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.56, 12), brass);
      tube1.position.y = -0.28;
      const tube2 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.58, 12), brass);
      tube2.position.y = 0.26;
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12), new THREE.MeshBasicMaterial({ color: 0x7ecbe8 }));
      lens.position.y = 0.55;
      g.add(tube1, tube2, lens);
      g.rotation.set(0.22, -0.3, -0.78);
      break;
    }
    default: {
      if (ITEMS_WITH_CANONICAL_MODEL.has(itemId)) {
        const model = createCanonicalItemModel(itemId);
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(0.05, size.x, size.y, size.z);
        const s = 1.15 / maxDim;
        model.scale.setScalar(s);
        model.position.set(-center.x * s, -center.y * s, -center.z * s);
        g.add(model);
        g.rotation.set(0.32, -0.58, 0.08);
      }
      break;
    }
  }

  return g;
}

const ALL_ITEMS: ItemId[] = [
  'logs',
  'sticks',
  'stone',
  'flint',
  'fiber',
  'iron_ore',
  'feathers',
  'pine_resin',
  'herbs',
  'animal_hide',
  'bone',
  'berries',
  'blueberries',
  'blackberries',
  'mushrooms',
  'raw_meat',
  'cooked_meat',
  'packaged_food',
  'water',
  'bandage',
  'healing_salve',
  'medicine',
  'axe',
  'iron_axe',
  'pickaxe',
  'bow',
  'arrows',
  'lighter',
  'flint_steel',
  'spear',
  'torch',
  'campfire',
  'shelter',
  'fishing_rod',
  'raw_fish',
  'cooked_fish',
  'bone_armor',
  'wheat',
  'wheat_seeds',
  'hoe',
  'iron_hoe',
  'watering_can',
  'flour',
  'bread',
  'milk_bucket',
  'cheese',
  'butter',
  'wool',
  'cloth',
  'warm_coat',
  'raw_beef',
  'cooked_beef',
  'raw_mutton',
  'cooked_mutton',
  'apple',
  'apple_pie',
  'soup_stew',
  'rope',
  'compass',
  'spyglass',
  'hay_bale',
  'raw_venison',
  'cooked_venison',
  'raw_rabbit',
  'cooked_rabbit',
  'raw_wolf_meat',
  'cooked_wolf_meat',
  'raw_bear_meat',
  'cooked_bear_meat',
  'gold_ore',
  'iron_ingot',
  'gold_ingot',
  'iron_pickaxe',
  'gold_axe',
  'gold_pickaxe',
  'gold_hoe',
  'leather_helmet',
  'leather_chestplate',
  'leather_leggings',
  'leather_boots',
  'iron_helmet',
  'iron_chestplate',
  'iron_leggings',
  'iron_boots',
  'gold_helmet',
  'gold_chestplate',
  'gold_leggings',
  'gold_boots',
  'cannibal_arm',
  'cooked_cannibal_arm',
  'cannibal_leg',
  'cooked_cannibal_leg',
  'cannibal_skull',
  'skull_club',
  'spirit_charm',
  'lightning_wand',
  'fire_staff',
  'turtle_shell',
];

/** Lazily render all 20 studio-lit 3D item icons into cached PNG data URLs, then dispose the temp WebGLRenderer. */
export function ensureItemIconsRendered(): Promise<void> {
  if (renderFailed || iconCache.size === ALL_ITEMS.length) return Promise.resolve();
  if (atlasPromise) return atlasPromise;

  atlasPromise = new Promise<void>((resolve) => {
    try {
      const size = 128;
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      renderer.setSize(size, size);
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.25;
      renderer.setClearColor(0x000000, 0);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
      camera.position.set(0, 0.28, 3.0);
      camera.lookAt(0, 0, 0);

      // Warm 3-point studio lighting + crisp silhouette rim light
      scene.add(new THREE.HemisphereLight(0xf6f0e4, 0x2a3038, 1.35));
      const key = new THREE.DirectionalLight(0xffe7c2, 2.4);
      key.position.set(3.2, 4.2, 3.8);
      const fill = new THREE.DirectionalLight(0xa4c8eb, 1.15);
      fill.position.set(-3.5, 1.5, 2.0);
      const rim = new THREE.DirectionalLight(0xffcf96, 1.35);
      rim.position.set(-1.5, 2.8, -3.5);
      scene.add(key, fill, rim);

      const woodTex = makeWoodGrainCanvas();
      const barkTex = makeBarkCanvas();
      const stoneTex = makeStoneCanvas();

      for (const id of ALL_ITEMS) {
        const model = buildIconModel(id, woodTex, barkTex, stoneTex);
        scene.add(model);
        renderer.render(scene, camera);
        iconCache.set(id, renderer.domElement.toDataURL('image/png'));
        scene.remove(model);
      }

      woodTex.dispose();
      barkTex.dispose();
      stoneTex.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      notifyListeners();
    } catch {
      renderFailed = true;
    }
    resolve();
  });

  return atlasPromise;
}
