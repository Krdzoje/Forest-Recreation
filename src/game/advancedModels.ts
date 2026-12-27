import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { ItemId, StructureType } from './types';
import {
  createArrowProjectileMesh,
  createCampfireMesh,
  createFirstPersonAxe,
  createFirstPersonBow,
  createFirstPersonHand,
  createFirstPersonIronAxe,
  createFirstPersonPickaxe,
  createShelterMesh,
} from './models';
import type { StaticBoxColliderSpec } from './physics';
import { buildExtraStructureMesh } from './extraStructures';

export interface AirplaneCabinZone {
  cx: number;
  cz: number;
  rotY: number;
  halfW: number;
  zMin: number;
  zMax: number;
  floorY: number;
}

export interface CrashSiteRuntime {
  group: THREE.Group;
  smokeSprites: THREE.Sprite[];
  smokeOrigin: THREE.Vector3;
  colliders: Array<{ id: string; x: number; z: number; halfW: number; halfD: number; rotation: number; kind: 'log' }>;
  physicsBoxes: StaticBoxColliderSpec[];
  cabinZones: AirplaneCabinZone[];
}

// Towering wide-body commercial airliner dimensions (1 unit = 1 meter, player eye height = 1.72m, diameter = 0.90m)
// Spacious walk-in cabin: 6.30m outer diameter, 5.96m inner diameter, 4.53m headroom, 2.08m wide center aisle!
const FUS_R = 3.15;
const FUS_INNER_R = 2.98;
const CABIN_FLOOR_Y = -1.55;

interface AircraftTextureBundle {
  hullClean: THREE.CanvasTexture;
  hullScorched: THREE.CanvasTexture;
  hullBump: THREE.CanvasTexture;
  wingColor: THREE.CanvasTexture;
  tailColor: THREE.CanvasTexture;
  spinnerSpiral: THREE.CanvasTexture;
  cabinCarpet: THREE.CanvasTexture;
}

let cachedAircraftTextures: AircraftTextureBundle | null = null;

function createAircraftTextures(): AircraftTextureBundle {
  if (cachedAircraftTextures) return cachedAircraftTextures;

  // 1. Clean riveted aluminum fuselage skin with Northern Timber livery & N409FR markings
  const makeHullCanvas = (scorched: boolean): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    // Brushed off-white aluminum base
    const baseGrad = ctx.createLinearGradient(0, 0, c.width, 0);
    baseGrad.addColorStop(0, '#eef1f3');     // Crown (top)
    baseGrad.addColorStop(0.25, '#dce1e5');  // Starboard flank
    baseGrad.addColorStop(0.5, '#adb5bc');   // Belly (bottom)
    baseGrad.addColorStop(0.75, '#dce1e5');  // Port flank
    baseGrad.addColorStop(1, '#eef1f3');     // Crown (wrap)
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, c.width, c.height);

    // Subtle brushed aluminum lengthwise streaks
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = 0; x < c.width; x += 4) {
      if ((x * 7) % 5 === 0) ctx.fillRect(x, 0, 1, c.height);
    }

    // Circumferential frame seams (horizontal along V) & lengthwise stringer seams (vertical along U)
    ctx.strokeStyle = 'rgba(65,72,78,0.28)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < c.height; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(c.width, y);
      ctx.stroke();
      ctx.fillStyle = 'rgba(55,60,66,0.24)';
      for (let x = 12; x < c.width; x += 28) {
        ctx.fillRect(x, y + 4, 2, 2);
        ctx.fillRect(x, y - 6, 2, 2);
      }
    }
    for (let x = 0; x < c.width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, c.height);
      ctx.stroke();
    }

    // Deep slate-navy & crimson Northern Timber airline cheatline running nose-to-tail on BOTH flanks!
    // Left flank (~25% U) & Right flank (~75% U)
    for (const flankX of [266, 728]) {
      ctx.fillStyle = '#223546';
      ctx.fillRect(flankX, 0, 24, c.height);
      ctx.fillStyle = '#a02f24';
      ctx.fillRect(flankX + 24, 0, 16, c.height);
      ctx.fillStyle = '#e5e9ec';
      ctx.fillRect(flankX + 40, 0, 4, c.height);
    }

    // Darker belly aluminum band
    ctx.fillStyle = 'rgba(38,46,54,0.14)';
    ctx.fillRect(360, 0, 304, c.height);

    // Subtle service hatch outlines
    ctx.strokeStyle = 'rgba(130,38,28,0.48)';
    ctx.lineWidth = 2;
    ctx.strokeRect(212, 120, 38, 48);
    ctx.strokeRect(774, 340, 38, 48);

    // Scorch, soot streaks & fire charring for crashed hull
    if (scorched) {
      for (let i = 0; i < 38; i++) {
        const sx = ((i * 197) % c.width);
        const sy = ((i * 93) % c.height);
        const rad = 36 + ((i * 29) % 110);
        const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, rad);
        const alpha = i % 3 === 0 ? 0.55 : 0.28;
        g.addColorStop(0, `rgba(22, 20, 18, ${alpha})`);
        g.addColorStop(0.55, `rgba(48, 42, 36, ${alpha * 0.55})`);
        g.addColorStop(1, 'rgba(30, 28, 26, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
      }
      // Horizontal smoke/oil streaks swept backward
      for (let i = 0; i < 42; i++) {
        const sx = (i * 83) % c.width;
        const sy = 140 + ((i * 47) % 300);
        const len = 70 + ((i * 41) % 160);
        ctx.fillStyle = 'rgba(28, 26, 23, 0.22)';
        ctx.fillRect(sx, sy, len, 3 + (i % 5));
      }
    }
    return c;
  };

  // 2. Panel seam & rivet bump map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 256);
  bctx.strokeStyle = '#383838';
  bctx.lineWidth = 1.5;
  for (let x = 0; x < 512; x += 32) {
    bctx.beginPath();
    bctx.moveTo(x, 0);
    bctx.lineTo(x, 256);
    bctx.stroke();
    bctx.fillStyle = '#b4b4b4';
    for (let y = 8; y < 256; y += 16) {
      bctx.fillRect(x + 2, y, 1.5, 1.5);
      bctx.fillRect(x - 4, y, 1.5, 1.5);
    }
  }
  for (let y = 24; y < 256; y += 36) {
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(512, y);
    bctx.stroke();
  }

  // 3. Brushed aluminum wing skin with flap/fuel panel seams & NO STEP walkway line
  const wingCanvas = document.createElement('canvas');
  wingCanvas.width = 512;
  wingCanvas.height = 512;
  const wctx = wingCanvas.getContext('2d')!;
  wctx.fillStyle = '#c8ced2';
  wctx.fillRect(0, 0, 512, 512);
  // Center wingbox slightly darker metallic gray
  wctx.fillStyle = '#b5bcc2';
  wctx.fillRect(140, 0, 180, 512);
  // Leading edge slats bright polished aluminum
  wctx.fillStyle = '#d8dee2';
  wctx.fillRect(0, 0, 62, 512);
  // Panel lines
  wctx.strokeStyle = 'rgba(55,62,68,0.34)';
  wctx.lineWidth = 2;
  for (let x = 0; x < 512; x += 64) {
    wctx.beginPath();
    wctx.moveTo(x, 0);
    wctx.lineTo(x, 512);
    wctx.stroke();
  }
  for (let y = 0; y < 512; y += 64) {
    wctx.beginPath();
    wctx.moveTo(0, y);
    wctx.lineTo(512, y);
    wctx.stroke();
  }
  // Red walkway warning stripe
  wctx.strokeStyle = 'rgba(162, 42, 34, 0.72)';
  wctx.lineWidth = 4;
  wctx.strokeRect(110, 48, 220, 416);
  // Subtle oil grime
  for (let i = 0; i < 24; i++) {
    const gx = 160 + ((i * 71) % 300);
    const gy = (i * 53) % 512;
    wctx.fillStyle = 'rgba(40,36,30,0.08)';
    wctx.fillRect(gx, gy, 55, 8 + (i % 10));
  }

  // 4. Tail fin airline livery texture (crimson & slate-navy mountain chevron)
  const tailCanvas = document.createElement('canvas');
  tailCanvas.width = 512;
  tailCanvas.height = 512;
  const tctx = tailCanvas.getContext('2d')!;
  tctx.fillStyle = '#1f3142';
  tctx.fillRect(0, 0, 512, 512);
  // Bold crimson swept stripe
  tctx.fillStyle = '#a42e23';
  tctx.beginPath();
  tctx.moveTo(0, 512);
  tctx.lineTo(512, 180);
  tctx.lineTo(512, 360);
  tctx.lineTo(0, 512);
  tctx.closePath();
  tctx.fill();
  // Crisp off-white chevron mountain accent
  tctx.fillStyle = '#e2e6ea';
  tctx.beginPath();
  tctx.moveTo(80, 430);
  tctx.lineTo(255, 190);
  tctx.lineTo(360, 320);
  tctx.lineTo(430, 220);
  tctx.lineTo(512, 330);
  tctx.lineTo(512, 375);
  tctx.lineTo(428, 268);
  tctx.lineTo(356, 366);
  tctx.lineTo(256, 240);
  tctx.lineTo(135, 420);
  tctx.closePath();
  tctx.fill();
  // Rudder hinge seam
  tctx.strokeStyle = 'rgba(20,24,28,0.55)';
  tctx.lineWidth = 4;
  tctx.beginPath();
  tctx.moveTo(350, 0);
  tctx.lineTo(385, 512);
  tctx.stroke();

  // 5. Turbofan spinner spiral
  const spinCanvas = document.createElement('canvas');
  spinCanvas.width = 256;
  spinCanvas.height = 256;
  const sctx = spinCanvas.getContext('2d')!;
  sctx.fillStyle = '#202428';
  sctx.fillRect(0, 0, 256, 256);
  sctx.strokeStyle = '#eceff1';
  sctx.lineWidth = 22;
  sctx.beginPath();
  for (let i = 0; i < 60; i++) {
    const a = i * 0.16;
    const rad = i * 1.9;
    const px = 128 + Math.cos(a) * rad;
    const py = 128 + Math.sin(a) * rad;
    if (i === 0) sctx.moveTo(px, py);
    else sctx.lineTo(px, py);
  }
  sctx.stroke();

  // 6. Cabin carpet runner
  const carpetCanvas = document.createElement('canvas');
  carpetCanvas.width = 256;
  carpetCanvas.height = 256;
  const kctx = carpetCanvas.getContext('2d')!;
  kctx.fillStyle = '#2c3d4c';
  kctx.fillRect(0, 0, 256, 256);
  kctx.fillStyle = 'rgba(18,26,34,0.35)';
  for (let y = 0; y < 256; y += 8) {
    kctx.fillRect(0, y, 256, 3);
  }
  kctx.fillStyle = '#8b9ba8';
  kctx.fillRect(14, 0, 6, 256);
  kctx.fillRect(236, 0, 6, 256);

  const mkTex = (canvas: HTMLCanvasElement, srgb: boolean, repeatX = 1, repeatY = 1) => {
    const tex = new THREE.CanvasTexture(canvas);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  };

  cachedAircraftTextures = {
    hullClean: mkTex(makeHullCanvas(false), true, 1, 1),
    hullScorched: mkTex(makeHullCanvas(true), true, 1, 1),
    hullBump: mkTex(bumpCanvas, false, 2, 1),
    wingColor: mkTex(wingCanvas, true, 1, 1),
    tailColor: mkTex(tailCanvas, true, 1, 1),
    spinnerSpiral: mkTex(spinCanvas, true, 1, 1),
    cabinCarpet: mkTex(carpetCanvas, true, 1, 4),
  };
  return cachedAircraftTextures;
}

/** Smooth aerodynamic ogive nose cone (`LatheGeometry`, pointing toward -Z). */
function createNoseConeGeometry(radius: number, length: number, radSegs = 28): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = base at fuselage, 1 = nose tip
    // Smooth elliptical/ogive cockpit nose curve
    const y = t * length;
    const r = radius * Math.pow(Math.max(0, 1 - Math.pow(t, 1.85)), 0.56);
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, radSegs);
  geo.rotateX(-Math.PI / 2); // +Y lathe axis -> -Z forward tip
  geo.computeVertexNormals();
  return geo;
}

/** Smooth tapered tail cone (`LatheGeometry`, tapering toward +Z APU exhaust). */
function createTailConeGeometry(radius: number, endRadius: number, length: number, radSegs = 26): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t * length;
    const r = THREE.MathUtils.lerp(radius, endRadius, Math.pow(t, 1.08));
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, radSegs);
  geo.rotateX(Math.PI / 2); // +Y lathe axis -> +Z aft tip
  geo.computeVertexNormals();
  return geo;
}

/** Swept tapered wing with beveled airfoil thickness, blended winglet, flap track fairings, and nav light. */
function createSweptWingAssembly(
  side: 1 | -1,
  span: number,
  rootChord: number,
  tipChord: number,
  sweepZ: number,
  wingMat: THREE.Material,
  darkMat: THREE.Material,
  polishedMat: THREE.Material,
  withWinglet = true,
  withNavLight = true,
): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  // 2D shape in XY (later rotated flat to XZ). Y = forward(-)/back(+)
  shape.moveTo(0, -rootChord * 0.42);
  shape.lineTo(side * span, -tipChord * 0.35 + sweepZ);
  shape.lineTo(side * span, tipChord * 0.65 + sweepZ);
  shape.lineTo(0, rootChord * 0.58);
  shape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  wingGeo.rotateX(Math.PI / 2);
  wingGeo.translate(0, 0.17, 0);
  // Subtle airfoil taper thicker at root, thinner at tip
  const pos = wingGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = Math.abs(pos.getX(i));
    const t = Math.min(1, px / span);
    const thickScale = THREE.MathUtils.lerp(1.25, 0.38, t);
    pos.setY(i, pos.getY(i) * thickScale);
  }
  wingGeo.computeVertexNormals();
  const wingMesh = new THREE.Mesh(wingGeo, wingMat);
  g.add(wingMesh);

  // Polished aluminum anti-ice leading edge slat strip aligned precisely along swept wing edge
  const leStart = new THREE.Vector3(0, 0.01, -rootChord * 0.42 - 0.03);
  const leEnd = new THREE.Vector3(side * span, 0.01, -tipChord * 0.35 + sweepZ - 0.03);
  const leDir = new THREE.Vector3().subVectors(leEnd, leStart);
  const leLen = leDir.length();
  const le = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.055, leLen, 10), polishedMat);
  le.position.copy(leStart).addScaledVector(leDir, 0.5);
  le.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), leDir.normalize());
  g.add(le);

  // Flap track canoe fairings underneath trailing edge
  for (const frac of [0.22, 0.44, 0.66]) {
    const fx = side * span * frac;
    const fz = THREE.MathUtils.lerp(rootChord * 0.42, tipChord * 0.48 + sweepZ, frac);
    const fairing = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.35, 8), darkMat);
    fairing.rotation.x = Math.PI / 2;
    fairing.position.set(fx, -0.22, fz);
    g.add(fairing);
  }

  // Blended swept upturned winglet
  if (withWinglet) {
    const wlShape = new THREE.Shape();
    wlShape.moveTo(0, 0);
    wlShape.lineTo(tipChord * 0.72, 0);
    wlShape.lineTo(tipChord * 0.96, 1.75);
    wlShape.lineTo(tipChord * 0.52, 1.75);
    wlShape.closePath();
    const wlGeo = new THREE.ExtrudeGeometry(wlShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 1,
    });
    wlGeo.rotateY(-Math.PI / 2);
    wlGeo.translate(0.04, 0, -tipChord * 0.32);
    const wl = new THREE.Mesh(wlGeo, wingMat);
    wl.position.set(side * (span - 0.02), 0.04, sweepZ);
    wl.rotation.z = -side * 0.22;
    g.add(wl);
  }

  // Wingtip navigation light (port = red, starboard = green)
  if (withNavLight) {
    const navColor = side === -1 ? 0xff3b30 : 0x2ecc71;
    const nav = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      new THREE.MeshBasicMaterial({ color: navColor }),
    );
    nav.position.set(side * (span + 0.08), 0.04, sweepZ - tipChord * 0.15);
    g.add(nav);
  }

  return g;
}

/** Realistic hollow high-bypass turbofan nacelle with intake lip, 18 fan blades, spiral spinner, core exhaust, and pylon. */
function createTurbofanEngine(
  cowlingMat: THREE.Material,
  darkMat: THREE.Material,
  polishedMat: THREE.Material,
  spinnerMat: THREE.Material,
  scorched: boolean,
): { group: THREE.Group; fanRotor: THREE.Group } {
  const group = new THREE.Group();

  // Outer hollow nacelle cowling (`LatheGeometry` profile)
  const pts = [
    new THREE.Vector2(0.71, -1.62),
    new THREE.Vector2(0.82, -1.48),
    new THREE.Vector2(0.88, -0.7),
    new THREE.Vector2(0.86, 0.35),
    new THREE.Vector2(0.74, 1.25),
    new THREE.Vector2(0.62, 1.55),
    new THREE.Vector2(0.55, 1.52),
    new THREE.Vector2(0.66, 0.6),
    new THREE.Vector2(0.7, -1.42),
    new THREE.Vector2(0.71, -1.62),
  ];
  const cowlGeo = new THREE.LatheGeometry(pts, 26);
  cowlGeo.rotateX(Math.PI / 2);
  const cowl = new THREE.Mesh(cowlGeo, cowlingMat);
  group.add(cowl);

  // Polished aluminum anti-ice intake lip ring
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.065, 10, 26), scorched ? darkMat : polishedMat);
  lip.position.z = -1.55;
  group.add(lip);

  // Dark inner bypass throat wall
  const throat = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.66, 1.9, 20, 1, true), darkMat);
  throat.rotation.x = Math.PI / 2;
  throat.position.z = -0.3;
  group.add(throat);

  // Rear core exhaust cone
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.35, 18), darkMat);
  core.rotation.x = Math.PI / 2;
  core.position.z = 1.65;
  group.add(core);

  // Fan rotor (18 blades + spiral nose cone spinner)
  const fanRotor = new THREE.Group();
  fanRotor.position.z = -1.12;
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 16), spinnerMat);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.z = -0.22;
  fanRotor.add(spinner);

  const bladeGeo = new THREE.BoxGeometry(0.11, 0.54, 0.035);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x3b4147, roughness: 0.42, metalness: 0.85 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.z = a;
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.y = 0.42;
    blade.rotation.y = scorched && i % 4 === 0 ? 0.85 : 0.42; // Bent fan blades on crash engine
    pivot.add(blade);
    fanRotor.add(pivot);
  }
  group.add(fanRotor);

  // Aerodynamic underwing pylon strut connecting nacelle cleanly up into wing underside
  const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.92, 2.35), cowlingMat);
  pylon.position.set(0, 0.82, 0.42);
  group.add(pylon);

  return { group, fanRotor };
}

/** Swept vertical stabilizer (tail fin) + swept horizontal stabilizers matching regional jet empennage. */
function createTailEmpennage(tailMat: THREE.Material, hullMat: THREE.Material, darkMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();

  // Tall swept vertical fin (`ExtrudeGeometry`, rises ~5.6m above fuselage crown -> ~8.3m total above ground)
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); // leading root
  finShape.lineTo(4.2, 0); // trailing root
  finShape.lineTo(5.6, 5.55); // trailing tip
  finShape.lineTo(3.45, 5.55); // leading tip
  finShape.closePath();

  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.3,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  // Normalize UVs onto [0,1] for the airline chevron livery texture
  const uv = finGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) / 5.6, 1 - uv.getY(i) / 5.55);
  }
  finGeo.rotateY(-Math.PI / 2); // map X -> +Z aft
  finGeo.translate(0.15, 0, -2.0);
  finGeo.computeVertexNormals();
  const fin = new THREE.Mesh(finGeo, tailMat);
  fin.position.set(0, 1.38, 0.15);
  g.add(fin);

  // Dorsal fillet fairing smoothly blending fuselage into tail fin
  const fillet = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.85, 2.2), hullMat);
  fillet.position.set(0, 1.55, -2.15);
  fillet.rotation.x = -0.35;
  g.add(fillet);

  // Top anti-collision red beacon
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2a24 }),
  );
  beacon.position.set(0, 6.98, 2.6);
  g.add(beacon);

  // Swept horizontal stabilizers (10.6m total span)
  for (const side of [-1, 1] as const) {
    const hsShape = new THREE.Shape();
    hsShape.moveTo(0, -1.05);
    hsShape.lineTo(side * 5.2, 0.95);
    hsShape.lineTo(side * 5.2, 1.98);
    hsShape.lineTo(0, 1.15);
    hsShape.closePath();
    const hsGeo = new THREE.ExtrudeGeometry(hsShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 1,
    });
    hsGeo.rotateX(Math.PI / 2);
    hsGeo.translate(0, 0.09, 0);
    const hs = new THREE.Mesh(hsGeo, hullMat);
    hs.position.set(0, 0.55, 1.65);
    hs.rotation.z = side * 0.08;
    g.add(hs);
  }

  // APU dark exhaust nozzle at very rear tip of tail cone
  const apu = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.72, 14), darkMat);
  apu.rotation.x = Math.PI / 2;
  apu.position.set(0, 0.02, 4.4);
  g.add(apu);

  return g;
}

/** Add framed multi-pane cockpit windshield glazing over the sculpted wide-body nose taper. */
function createCockpitWindshield(glassMat: THREE.Material, frameMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const s = FUS_R / 1.8;
  const panes: Array<[number, number, number, number, number, number, number, number]> = [
    // [x, y, z, w, h, rx, ry, rz]
    [-0.44, 0.88, -1.52, 0.76, 0.52, -0.58, 0.24, -0.08],
    [0.44, 0.88, -1.52, 0.76, 0.52, -0.58, -0.24, 0.08],
    [-1.08, 0.80, -1.04, 0.72, 0.50, -0.44, 0.82, -0.18],
    [1.08, 0.80, -1.04, 0.72, 0.50, -0.44, -0.82, 0.18],
    [-1.46, 0.76, -0.32, 0.66, 0.46, -0.22, 1.32, -0.16],
    [1.46, 0.76, -0.32, 0.66, 0.46, -0.22, -1.32, 0.16],
  ];
  for (const [x, y, z, w, h, rx, ry, rz] of panes) {
    const holder = new THREE.Group();
    holder.position.set(x * s, y * s, z * s);
    holder.rotation.set(rx, ry, rz);
    const frame = new THREE.Mesh(new THREE.BoxGeometry((w + 0.09) * s, (h + 0.09) * s, 0.1), frameMat);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w * s, h * s, 0.12), glassMat);
    holder.add(frame, glass);
    g.add(holder);
  }
  return g;
}

/** Add realistic recessed passenger window strips on both flanks of a cylindrical fuselage section. */
function addPassengerWindows(
  target: THREE.Group,
  startZ: number,
  endZ: number,
  step: number,
  glassMat: THREE.Material,
  frameMat: THREE.Material,
  brokenMask?: (idx: number, side: number) => boolean,
): void {
  let idx = 0;
  for (let z = startZ; z <= endZ; z += step) {
    for (const side of [-1, 1]) {
      const broken = brokenMask ? brokenMask(idx, side) : false;
      const winGroup = new THREE.Group();
      // Placed cleanly along upper curved wall at ~13 deg above centerline
      const theta = 0.22;
      winGroup.position.set(side * Math.cos(theta) * (FUS_R - 0.01), Math.sin(theta) * FUS_R, z);
      winGroup.rotation.z = side * (Math.PI / 2 - theta);
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.24), frameMat);
      winGroup.add(bezel);
      if (!broken) {
        const pane = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 0.17), glassMat);
        winGroup.add(pane);
      }
      target.add(winGroup);
    }
    idx++;
  }
}

/** Add interior aluminum ring frames, overhead luggage bins, wide-aisle 2+2 seats, emergency guide strips & oxygen masks. */
function addCabinInterior(
  target: THREE.Group,
  zMin: number,
  zMax: number,
  ribMat: THREE.Material,
  binMat: THREE.Material,
  seatMat: THREE.Material,
  headrestMat: THREE.Material,
  metalMat: THREE.Material,
  damaged: boolean,
): void {
  // Circumferential structural aluminum rib frames
  for (let z = zMin; z <= zMax; z += 1.95) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(FUS_INNER_R - 0.04, 0.085, 6, 26, Math.PI * 1.48), ribMat);
    rib.rotation.z = -Math.PI * 0.24;
    rib.position.z = z;
    target.add(rib);
  }

  // Curved overhead luggage bins flanking the soaring ceiling aisle
  const binLen = zMax - zMin - 0.9;
  const binCenterZ = (zMin + zMax) * 0.5;
  for (const side of [-1, 1]) {
    const bin = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.6, binLen), binMat);
    bin.position.set(side * 1.76, 1.92, binCenterZ);
    bin.rotation.z = side * (damaged ? 0.34 : 0.24);
    target.add(bin);
    // One popped-open hanging bin door for dramatic crash storytelling
    if (damaged && side === -1) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.07, 2.15), binMat);
      flap.position.set(-1.38, 1.38, binCenterZ + 0.85);
      flap.rotation.set(0.18, 0.1, -0.82);
      target.add(flap);
    }
  }

  // Emergency amber/red photoluminescent aisle guide strips along both sides of the carpet runner
  const stripMat = new THREE.MeshBasicMaterial({ color: damaged ? 0xff7b29 : 0xe8f5e9 });
  const cordMat = new THREE.MeshBasicMaterial({ color: 0x33373b });
  const maskMat = new THREE.MeshStandardMaterial({ color: 0xe8b923, roughness: 0.65 });
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.024, binLen + 0.7), stripMat);
    strip.position.set(side * 0.9, CABIN_FLOOR_Y + 0.036, binCenterZ);
    target.add(strip);
  }

  // Hanging deployed yellow emergency oxygen masks in damaged cabins
  if (damaged) {
    let mIdx = 0;
    for (let z = zMin + 1.6; z <= zMax - 1.4; z += 2.65) {
      for (const side of [-1, 1]) {
        if ((mIdx + (side > 0 ? 1 : 0)) % 2 === 0) {
          const dropLen = 0.88 + (mIdx % 3) * 0.2;
          const mx = side * 1.46;
          const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, dropLen, 5), cordMat);
          cord.position.set(mx, 1.72 - dropLen * 0.5, z);
          const mask = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.13, 8), maskMat);
          mask.position.set(mx, 1.72 - dropLen, z);
          mask.rotation.x = Math.PI;
          target.add(cord, mask);
        }
      }
      mIdx++;
    }
  }

  // Spacious 2+2 wide-body passenger seat rows leaving a full ~2.08m unobstructed walk-in center aisle!
  const seatXs = [-2.08, -1.32, 1.32, 2.08];
  let rowIdx = 0;
  for (let z = zMin + 1.0; z <= zMax - 0.9; z += 1.5) {
    for (let si = 0; si < seatXs.length; si++) {
      // Skip one broken seat near torn entrance for dramatic storytelling
      if (damaged && rowIdx === 0 && si === 1) continue;
      const sx = seatXs[si];
      const seat = new THREE.Group();
      seat.position.set(sx, CABIN_FLOOR_Y + 0.05, z);
      if (damaged && (rowIdx + si) % 5 === 0) {
        seat.rotation.set(0.14, (si - 1.5) * 0.1, sideJitter(rowIdx, si));
      }

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.5, 0.44), metalMat);
      legL.position.set(-0.22, 0.25, 0);
      const legR = legL.clone();
      legR.position.x = 0.22;
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.17, 0.56), seatMat);
      cushion.position.set(0, 0.52, 0);
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.96, 0.14), seatMat);
      backrest.position.set(0, 0.98, 0.25);
      backrest.rotation.x = 0.16;
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.25, 0.155), headrestMat);
      headrest.position.set(0, 1.35, 0.3);
      headrest.rotation.x = 0.16;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.065, 0.46), metalMat);
      arm.position.set(sx < 0 ? 0.27 : -0.27, 0.74, 0.02);

      seat.add(legL, legR, cushion, backrest, headrest, arm);
      target.add(seat);
    }
    rowIdx++;
  }
}

function sideJitter(r: number, s: number): number {
  return ((r * 7 + s * 3) % 5 - 2) * 0.07;
}

/** Add torn jagged aluminum shards around a split fuselage break rim. */
function addTornBreakEdge(target: THREE.Group, zPos: number, dirSign: 1 | -1, hullMat: THREE.Material, scorchMat: THREE.Material): void {
  const shardCount = 14;
  for (let i = 0; i < shardCount; i++) {
    const a = (i / shardCount) * Math.PI * 2;
    if (Math.sin(a) < -0.58) continue; // Keep bottom aisle entrance wide open!
    const len = 0.55 + ((i * 37) % 10) * 0.11;
    const width = 0.52 + ((i * 19) % 5) * 0.12;
    const shard = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.06, len),
      i % 3 === 0 ? scorchMat : hullMat,
    );
    shard.position.set(Math.cos(a) * FUS_R, Math.sin(a) * FUS_R, zPos + dirSign * len * 0.38);
    shard.rotation.z = a + Math.PI / 2;
    shard.rotation.x = ((i % 4) - 1.5) * 0.16;
    target.add(shard);
  }
}

/** Simple realistic landing gear strut + dual rubber tires. */
function createLandingGearBogie(tireMat: THREE.Material, strutMat: THREE.Material, wheelRadius: number, collapsed: boolean): THREE.Group {
  const g = new THREE.Group();
  const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, collapsed ? 0.65 : 1.35, 10), strutMat);
  strut.position.y = collapsed ? -0.25 : -0.62;
  if (collapsed) strut.rotation.x = 0.85;
  g.add(strut);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.72, 10), strutMat);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(0, collapsed ? -0.45 : -1.2, collapsed ? 0.25 : 0);
  g.add(axle);
  for (const sx of [-0.28, 0.28]) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.22, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(sx, collapsed ? -0.45 : -1.2, collapsed ? 0.25 : 0);
    g.add(tire);
  }
  return g;
}

/**
 * Builds a realistic, true-to-player-scale split regional twin-engine jet (30m length, 3.6m diameter,
 * 28m wingspan, ~8.3m tail height) with walk-in cabins, cockpit, overhead bins, turbofans, and smoke.
 */
export function createAirplaneCrashSite(
  textures: ProceduralTextureSet,
  baseX: number,
  baseZ: number,
  groundFn: (x: number, z: number) => number,
): CrashSiteRuntime {
  const acTex = createAircraftTextures();
  const group = new THREE.Group();

  const hullOuterMat = new THREE.MeshStandardMaterial({
    map: acTex.hullScorched,
    bumpMap: acTex.hullBump,
    bumpScale: 0.04,
    roughness: 0.44,
    metalness: 0.62,
  });
  const hullInnerMat = new THREE.MeshStandardMaterial({
    color: 0xd4d2cb,
    roughness: 0.86,
    metalness: 0.08,
    side: THREE.BackSide,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    map: acTex.wingColor,
    bumpMap: acTex.hullBump,
    bumpScale: 0.03,
    roughness: 0.48,
    metalness: 0.58,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    map: acTex.tailColor,
    roughness: 0.46,
    metalness: 0.35,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f34,
    roughness: 0.56,
    metalness: 0.72,
  });
  const polishedMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee2,
    roughness: 0.22,
    metalness: 0.9,
  });
  const scorchMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b19,
    roughness: 0.94,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x3b586e,
    roughness: 0.12,
    metalness: 0.88,
    transparent: true,
    opacity: 0.72,
  });
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x7b8288, roughness: 0.52, metalness: 0.72 });
  const binMat = new THREE.MeshStandardMaterial({ color: 0xe3e1da, roughness: 0.75 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x2b4259, roughness: 0.85 });
  const headrestMat = new THREE.MeshStandardMaterial({ color: 0xe7eaec, roughness: 0.9 });
  const floorMat = new THREE.MeshStandardMaterial({ map: acTex.cabinCarpet, roughness: 0.92 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.92 });
  const spinnerMat = new THREE.MeshStandardMaterial({ map: acTex.spinnerSpiral, roughness: 0.45, metalness: 0.25 });
  const bagColors = [0x6e4a30, 0x3a4d3f, 0x7d3632, 0x4b5563, 0x2d3f50];

  const colliders: CrashSiteRuntime['colliders'] = [];
  const physicsBoxes: StaticBoxColliderSpec[] = [];
  const cabinZones: AirplaneCabinZone[] = [];

  // Long gouged dirt skid trench leading into the torn fuselage gap
  const skidGeo = new THREE.PlaneGeometry(5.6, 26, 4, 14);
  const sp = skidGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) {
    const lx = sp.getX(i);
    const ly = sp.getY(i);
    const wx = baseX + lx;
    const wz = baseZ + 12 + ly;
    sp.setZ(i, groundFn(wx, wz) + 0.055);
  }
  skidGeo.computeVertexNormals();
  const skid = new THREE.Mesh(
    skidGeo,
    new THREE.MeshStandardMaterial({
      map: textures.groundColor,
      color: 0x3b2c20,
      roughness: 0.98,
    }),
  );
  skid.rotation.x = -Math.PI / 2;
  skid.position.set(0, 0, 0);
  const skidVertices = skidGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < skidVertices.count; i++) {
    const vx = skidVertices.getX(i);
    const vy = skidVertices.getY(i);
    const wx = baseX + vx;
    const wz = baseZ + 12 + vy;
    skidVertices.setX(i, wx);
    skidVertices.setZ(i, wz);
    skidVertices.setY(i, groundFn(wx, wz) + 0.055);
  }
  skid.rotation.set(0, 0, 0);
  skidGeo.computeVertexNormals();
  group.add(skid);

  // Darkened charred earth ring under wreckage & smoking wing
  const scorchDecal = new THREE.Mesh(
    new THREE.CircleGeometry(7.6, 18),
    new THREE.MeshBasicMaterial({
      color: 0x171412,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  scorchDecal.rotation.x = -Math.PI / 2;
  scorchDecal.position.set(baseX + 2.8, groundFn(baseX + 2.8, baseZ - 6.5) + 0.07, baseZ - 6.5);
  group.add(scorchDecal);

  // Snapped charred pine stumps flanking the crash corridor
  const stumpOffsets: Array<[number, number, number]> = [
    [-6.2, 8.6, 0.35],
    [5.8, 12.2, -0.4],
    [-8.8, -5.2, 0.25],
    [9.4, 4.0, -0.32],
    [-4.8, 18.8, 0.18],
  ];
  for (const [ox, oz, rotZ] of stumpOffsets) {
    const sx = baseX + ox;
    const sz = baseZ + oz;
    const sy = groundFn(sx, sz);
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 1.35, 8), scorchMat);
    stump.position.set(sx, sy + 0.52, sz);
    stump.rotation.z = rotZ;
    group.add(stump);
  }

  // Helper to push rotated local-space box collider relative to a section group (Three.js right-handed Y-up!)
  const pushSectionCollider = (
    id: string,
    secX: number,
    secZ: number,
    secRotY: number,
    localX: number,
    localZ: number,
    halfW: number,
    halfD: number,
    extraRot = 0,
    physCenterY = groundFn(secX, secZ) + 1.85,
    physHalfH = 2.0,
  ) => {
    const c = Math.cos(secRotY);
    const s = Math.sin(secRotY);
    const wx = secX + localX * c + localZ * s;
    const wz = secZ - localX * s + localZ * c;
    const rot = secRotY + extraRot;
    colliders.push({
      id,
      x: wx,
      z: wz,
      halfW,
      halfD,
      rotation: rot,
      kind: 'log',
    });
    physicsBoxes.push({
      x: wx,
      y: physCenterY,
      z: wz,
      halfW,
      halfH: physHalfH,
      halfD,
      rotation: rot,
    });
  };

  // --- SECTION 1: Massive Wide-Body Forward Fuselage, Cockpit, Nose & Attached Right Wing (22.6m long) ---
  const frontX = baseX - 4.2;
  const frontZ = baseZ - 12.6;
  const frontRotY = -0.28;
  const frontY = groundFn(frontX, frontZ);
  const front = new THREE.Group();
  front.position.set(frontX, frontY + 1.62, frontZ);
  front.rotation.set(0.015, frontRotY, -0.03);

  // Double-walled thick fuselage barrel (outer metallic skin + inner insulated cabin wall)
  const fOuterGeo = new THREE.CylinderGeometry(FUS_R, FUS_R, 15.4, 36, 1, true);
  fOuterGeo.rotateY(Math.PI);
  fOuterGeo.rotateX(Math.PI / 2);
  const fOuter = new THREE.Mesh(fOuterGeo, hullOuterMat);
  const fInner = new THREE.Mesh(new THREE.CylinderGeometry(FUS_INNER_R, FUS_INNER_R, 15.36, 32, 1, true), hullInnerMat);
  fInner.rotation.x = Math.PI / 2;
  front.add(fOuter, fInner);

  // Sculpted ogive nose cone + black radar radome tip
  const nose = new THREE.Mesh(createNoseConeGeometry(FUS_R, 7.2, 32), hullOuterMat);
  nose.position.z = -7.7;
  front.add(nose);
  const radome = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 12), darkMetalMat);
  radome.scale.set(1, 0.85, 1.35);
  radome.position.set(0, -0.07, -14.32);
  front.add(radome);

  // Framed multi-pane cockpit windshield
  const windshield = createCockpitWindshield(glassMat, darkMetalMat);
  windshield.position.set(0, 0.05, -7.5);
  front.add(windshield);

  // Spacious cabin floor deck & carpeted aisle (flush ~0.095m above terrain so players glide right inside)
  const fFloor = new THREE.Mesh(new THREE.BoxGeometry(5.16, 0.18, 15.6), darkMetalMat);
  fFloor.position.set(0, CABIN_FLOOR_Y - 0.07, -0.1);
  const fCarpet = new THREE.Mesh(new THREE.PlaneGeometry(5.04, 15.4), floorMat);
  fCarpet.rotation.x = -Math.PI / 2;
  fCarpet.position.set(0, CABIN_FLOOR_Y + 0.025, -0.1);
  front.add(fFloor, fCarpet);

  // Forward cockpit interior: bulkhead, glare shield, glowing avionics screens, center pedestal, dual yokes, pilot seats
  const cockpitBulkhead = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.85, 0.2), binMat);
  cockpitBulkhead.position.set(0, 0.44, -5.3);
  const glareShield = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.52, 1.35), darkMetalMat);
  glareShield.position.set(0, 0.08, -8.65);
  const dashBody = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.08, 1.05), scorchMat);
  dashBody.position.set(0, -0.62, -8.85);
  const avionicsGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.15, 0.46),
    new THREE.MeshBasicMaterial({ color: 0x3b8f6e, transparent: true, opacity: 0.72 }),
  );
  avionicsGlow.position.set(0, -0.44, -8.28);
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.88, 1.6), darkMetalMat);
  pedestal.position.set(0, -0.84, -7.8);
  front.add(cockpitBulkhead, glareShield, dashBody, avionicsGlow, pedestal);

  for (const sx of [-1.02, 1.02]) {
    const pSeatBase = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.32, 0.84), seatMat);
    pSeatBase.position.set(sx, CABIN_FLOOR_Y + 0.48, -7.0);
    const pSeatBack = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.32, 0.22), seatMat);
    pSeatBack.position.set(sx, CABIN_FLOOR_Y + 1.18, -6.62);
    pSeatBack.rotation.x = 0.12;
    const yokeStem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.84, 8), darkMetalMat);
    yokeStem.position.set(sx, CABIN_FLOOR_Y + 0.68, -8.08);
    const yokeBar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.036, 6, 12, Math.PI * 1.2), darkMetalMat);
    yokeBar.position.set(sx, CABIN_FLOOR_Y + 1.04, -8.08);
    yokeBar.rotation.z = Math.PI * 0.4;
    front.add(pSeatBase, pSeatBack, yokeStem, yokeBar);
  }

  // Main boarding door L1 (port side near cockpit) hanging slightly open
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.9, 1.48), hullOuterMat);
  door.position.set(-FUS_R - 0.55, -0.05, -4.1);
  door.rotation.y = 0.78;
  front.add(door);

  // Passenger windows, structural ribs, overhead bins, wide-aisle 2+2 seating, aisle lights & oxygen masks
  addPassengerWindows(front, -3.4, 6.6, 1.08, glassMat, darkMetalMat, (i, s) => s === 1 && (i === 5 || i === 6));
  addCabinInterior(front, -4.6, 7.0, ribMat, binMat, seatMat, headrestMat, darkMetalMat, true);
  addTornBreakEdge(front, 7.7, 1, hullOuterMat, scorchMat);

  // Wing-root belly fairing
  const fairing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.52, 8.6), hullOuterMat);
  fairing.position.set(0, -1.92, 3.0);
  front.add(fairing);

  // Attached right (starboard) swept airfoil wing (21.0m half-span -> ~46m wingspan!)
  // Shifted forward along the fuselage with balanced sweep so the central break gap is completely open from both sides
  const rightWingSweepZ = 4.2;
  const rightWing = createSweptWingAssembly(1, 21.0, 6.8, 1.75, rightWingSweepZ, wingMat, darkMetalMat, polishedMat, true, true);
  rightWing.position.set(2.65, -1.35, -0.8);
  rightWing.rotation.set(0.02, 0, -0.03);
  front.add(rightWing);

  // Burning/scorched right turbofan engine (1.55x scale) hanging cleanly under the wing
  const engR = createTurbofanEngine(scorchMat, darkMetalMat, polishedMat, spinnerMat, true);
  engR.group.scale.setScalar(1.55);
  engR.group.position.set(7.2, -2.05, -1.8);
  engR.group.rotation.set(0.08, -0.08, 0.04);
  front.add(engR.group);

  // Subtle glowing ember core + warm firelight inside damaged engine & torn fuselage break rim
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.82 });
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.72, 10, 10), emberMat);
  ember.position.set(7.2, -2.02, -2.55);
  front.add(ember);

  const engFireLight = new THREE.PointLight(0xff6b24, 24, 26, 1.5);
  engFireLight.position.set(7.2, -1.6, -2.8);
  front.add(engFireLight);

  // Exposed blackened curved ribs & warm ember pocket inside the torn break mouth
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(FUS_R + 0.06, 0.075, 6, 20, Math.PI * 1.15),
      scorchMat,
    );
    rib.position.z = 7.45 + i * 0.42;
    rib.rotation.z = -0.15 + (i % 2) * 0.28;
    rib.rotation.x = (i - 1.5) * 0.06;
    front.add(rib);
  }
  const breakGlow = new THREE.PointLight(0xff6b22, 18, 18, 1.6);
  breakGlow.position.set(0.4, -0.5, 6.8);
  front.add(breakGlow);

  // Collapsed nose landing gear & main gear bogie
  const noseGear = createLandingGearBogie(tireMat, darkMetalMat, 0.55, true);
  noseGear.position.set(0, -1.68, -9.8);
  const mainGearR = createLandingGearBogie(tireMat, darkMetalMat, 0.74, true);
  mainGearR.position.set(3.9, -1.68, 0.8);
  front.add(noseGear, mainGearR);

  group.add(front);
  front.updateMatrixWorld(true);
  const smokeOrigin = new THREE.Vector3(7.2, -1.05, -2.45).applyMatrix4(front.matrixWorld);

  // THICK impenetrable outer-hull colliders (open torn rear entrance x in [-2.52, +2.52] -> 5.04m wide!)
  // Right wing uses two tight rotated swept colliders so the central break gap stays wide open from both sides!
  const wingSweepAngle = -Math.atan2(rightWingSweepZ, 21.0);
  pushSectionCollider('crash_front_left', frontX, frontZ, frontRotY, -3.02, 0.0, 0.5, 7.7);
  pushSectionCollider('crash_front_right', frontX, frontZ, frontRotY, 3.02, 0.0, 0.5, 7.7);
  pushSectionCollider('crash_front_nose', frontX, frontZ, frontRotY, 0, -9.9, 3.3, 4.6);
  pushSectionCollider('crash_front_wingR_in', frontX, frontZ, frontRotY, 8.6, 0.4, 5.2, 1.85, wingSweepAngle);
  pushSectionCollider('crash_front_wingR_out', frontX, frontZ, frontRotY, 18.2, 2.3, 5.2, 1.15, wingSweepAngle);
  pushSectionCollider('crash_front_engR', frontX, frontZ, frontRotY, 7.2, -1.8, 1.75, 2.35);

  // --- SECTION 2: Massive Wide-Body Rear Cabin, Tail Cone & Towering Swept Empennage (22.0m long) ---
  const rearX = baseX + 3.6;
  const rearZ = baseZ + 12.2;
  const rearRotY = 0.24;
  const rearY = groundFn(rearX, rearZ);
  const rear = new THREE.Group();
  rear.position.set(rearX, rearY + 1.62, rearZ);
  rear.rotation.set(-0.015, rearRotY, 0.04);

  const rOuterGeo = new THREE.CylinderGeometry(FUS_R, FUS_R, 13.4, 36, 1, true);
  rOuterGeo.rotateY(Math.PI);
  rOuterGeo.rotateX(Math.PI / 2);
  const rOuter = new THREE.Mesh(rOuterGeo, hullOuterMat);
  const rInner = new THREE.Mesh(new THREE.CylinderGeometry(FUS_INNER_R, FUS_INNER_R, 13.36, 32, 1, true), hullInnerMat);
  rInner.rotation.x = Math.PI / 2;
  rear.add(rOuter, rInner);

  const tailCone = new THREE.Mesh(createTailConeGeometry(FUS_R, 0.52, 8.6, 30), hullOuterMat);
  tailCone.position.z = 6.7;
  rear.add(tailCone);

  const rFloor = new THREE.Mesh(new THREE.BoxGeometry(5.16, 0.18, 13.6), darkMetalMat);
  rFloor.position.set(0, CABIN_FLOOR_Y - 0.07, 0.0);
  const rCarpet = new THREE.Mesh(new THREE.PlaneGeometry(5.04, 13.4), floorMat);
  rCarpet.rotation.x = -Math.PI / 2;
  rCarpet.position.set(0, CABIN_FLOOR_Y + 0.025, 0.0);
  rear.add(rFloor, rCarpet);

  // Rear galley / lavatory pressure bulkhead
  const aftBulkhead = new THREE.Mesh(new THREE.BoxGeometry(5.3, 3.85, 0.22), binMat);
  aftBulkhead.position.set(0, 0.44, 6.2);
  rear.add(aftBulkhead);

  addPassengerWindows(rear, -5.4, 5.2, 1.08, glassMat, darkMetalMat, (i, s) => s === -1 && (i === 2 || i === 3));
  addCabinInterior(rear, -5.8, 5.6, ribMat, binMat, seatMat, headrestMat, darkMetalMat, true);
  addTornBreakEdge(rear, -6.7, -1, hullOuterMat, scorchMat);

  // Towering swept vertical fin & horizontal stabilizers (1.55x scale -> ~13.5m tail fin height!)
  const empennage = createTailEmpennage(tailMat, hullOuterMat, darkMetalMat);
  empennage.scale.setScalar(1.55);
  empennage.position.set(0, 0, 8.4);
  rear.add(empennage);

  group.add(rear);
  pushSectionCollider('crash_rear_left', rearX, rearZ, rearRotY, -3.02, 0.0, 0.5, 6.7);
  pushSectionCollider('crash_rear_right', rearX, rearZ, rearRotY, 3.02, 0.0, 0.5, 6.7);
  pushSectionCollider('crash_rear_aft', rearX, rearZ, rearRotY, 0, 9.8, 3.3, 3.6);

  // --- Detached Full Left (Port) Swept Wing + Crushed Turbofan Engine ---
  const looseWingX = baseX - 21.5;
  const looseWingZ = baseZ + 5.8;
  const looseWingRotY = 0.72;
  const looseWing = new THREE.Group();
  looseWing.position.set(looseWingX, groundFn(looseWingX, looseWingZ) + 0.65, looseWingZ);
  looseWing.rotation.set(0.05, looseWingRotY, 0.08);
  const leftWingSweepZ = 5.8;
  const leftWingMesh = createSweptWingAssembly(-1, 20.0, 6.6, 1.75, leftWingSweepZ, wingMat, darkMetalMat, polishedMat, true, true);
  leftWingMesh.position.set(6.8, 0.1, 0);
  looseWing.add(leftWingMesh);
  const engL = createTurbofanEngine(hullOuterMat, darkMetalMat, polishedMat, spinnerMat, true);
  engL.group.scale.setScalar(1.55);
  engL.group.position.set(1.9, -0.9, -1.2);
  engL.group.rotation.set(0.18, 0.22, -0.15);
  looseWing.add(engL.group);
  group.add(looseWing);
  const leftWingSweepAngle = Math.atan2(leftWingSweepZ, 20.0);
  pushSectionCollider('crash_loose_wingL_in', looseWingX, looseWingZ, looseWingRotY, 1.6, 1.5, 5.2, 1.9, leftWingSweepAngle);
  pushSectionCollider('crash_loose_wingL_out', looseWingX, looseWingZ, looseWingRotY, -8.2, 4.3, 5.0, 1.25, leftWingSweepAngle);
  pushSectionCollider('crash_loose_engL', looseWingX, looseWingZ, looseWingRotY, 1.9, -1.2, 1.75, 2.55);

  // Scattered luggage suitcases & aluminum fuselage skin panels
  const luggageSpots: Array<[number, number, number]> = [
    [-0.8, -1.2, 0.4],
    [1.6, 0.4, -0.8],
    [-4.6, 3.8, 1.2],
    [-1.4, 2.2, -0.45],
    [6.8, 1.8, 0.9],
    [-7.8, -4.2, -1.1],
    [3.8, -4.6, 0.65],
    [-3.2, 8.2, 1.4],
  ];
  luggageSpots.forEach(([ox, oz, ry], i) => {
    const lx = baseX + ox;
    const lz = baseZ + oz;
    const bag = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.3, 0.5),
      new THREE.MeshStandardMaterial({ color: bagColors[i % bagColors.length], roughness: 0.84 }),
    );
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), darkMetalMat);
    handle.position.set(0, 0.05, 0.27);
    bag.add(body, handle);
    bag.position.set(lx, groundFn(lx, lz) + 0.15, lz);
    bag.rotation.set(i % 2 === 0 ? 0.06 : -0.08, ry, 0.04);
    group.add(bag);
  });

  // Scattered curved fuselage skin debris & detached seat pair
  for (let i = 0; i < 8; i++) {
    const dx = baseX + Math.cos(i * 0.95) * (6.2 + (i % 3) * 2.8);
    const dz = baseZ + Math.sin(i * 0.95) * (5.2 + (i % 2) * 3.4);
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(1.65 + (i % 2) * 0.85, 0.07, 1.1),
      i % 2 === 0 ? wingMat : scorchMat,
    );
    panel.position.set(dx, groundFn(dx, dz) + 0.08, dz);
    panel.rotation.set(0.06, i * 0.85, -0.05);
    group.add(panel);
  }

  // Billowing dark-to-warm-backlit volumetric smoke plume anchored directly to the burning starboard turbofan
  const smokeSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 14; i++) {
    const tint = i < 3 ? 0x3b2c26 : i % 2 === 0 ? 0x262828 : 0x525552;
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.mistSprite,
        color: tint,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    );
    s.position.set(smokeOrigin.x, smokeOrigin.y + i * 1.85, smokeOrigin.z);
    s.scale.set(3.2 + i * 1.08, 3.2 + i * 1.08, 1);
    group.add(s);
    smokeSprites.push(s);
  }

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== skid && o !== scorchDecal) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  // Cabin floor & roof Rapier physics boxes + walk-in cabin height zones (prevents fallen items/logs clipping!)
  const fFloorY = frontY + 1.62 + CABIN_FLOOR_Y + 0.03;
  const rFloorY = rearY + 1.62 + CABIN_FLOOR_Y + 0.03;
  cabinZones.push(
    { cx: frontX, cz: frontZ, rotY: frontRotY, halfW: 2.35, zMin: -5.1, zMax: 7.55, floorY: fFloorY },
    { cx: rearX, cz: rearZ, rotY: rearRotY, halfW: 2.35, zMin: -6.55, zMax: 6.0, floorY: rFloorY },
  );
  // Floor decks & cabin roofs in Rapier static physics
  physicsBoxes.push(
    { x: frontX, y: fFloorY - 0.14, z: frontZ, halfW: 2.6, halfH: 0.14, halfD: 7.8, rotation: frontRotY },
    { x: frontX, y: fFloorY + 3.15, z: frontZ, halfW: 2.8, halfH: 0.25, halfD: 7.7, rotation: frontRotY },
    { x: rearX, y: rFloorY - 0.14, z: rearZ, halfW: 2.6, halfH: 0.14, halfD: 6.7, rotation: rearRotY },
    { x: rearX, y: rFloorY + 3.15, z: rearZ, halfW: 2.8, halfH: 0.25, halfD: 6.7, rotation: rearRotY },
  );

  // Invisible plane barrier removed: return empty colliders/physicsBoxes while keeping walkable cabin floor zones!
  return { group, smokeSprites, smokeOrigin, colliders: [], physicsBoxes: [], cabinZones };
}

/** Flying twin-engine regional jet shown during the opening crash cutscene — exact match to the wreckage! */
export function createFlyingPlaneMesh(): { group: THREE.Group; propL: THREE.Object3D; propR: THREE.Object3D; fire: THREE.Mesh } {
  const acTex = createAircraftTextures();
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    map: acTex.hullClean,
    bumpMap: acTex.hullBump,
    bumpScale: 0.03,
    roughness: 0.36,
    metalness: 0.66,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    map: acTex.wingColor,
    roughness: 0.4,
    metalness: 0.62,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    map: acTex.tailColor,
    roughness: 0.4,
    metalness: 0.35,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x24292e, roughness: 0.5, metalness: 0.78 });
  const polishedMat = new THREE.MeshStandardMaterial({ color: 0xe0e6ea, roughness: 0.2, metalness: 0.92 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x2b485e,
    roughness: 0.1,
    metalness: 0.92,
  });
  const spinnerMat = new THREE.MeshStandardMaterial({ map: acTex.spinnerSpiral, roughness: 0.4, metalness: 0.2 });

  // Towering wide-body cylindrical fuselage barrel (29.0m center + 7.2m ogive nose + 8.6m tail cone = 44.8m total!)
  const bodyGeo = new THREE.CylinderGeometry(FUS_R, FUS_R, 29.0, 34);
  bodyGeo.rotateY(Math.PI);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, hullMat);
  group.add(body);

  const nose = new THREE.Mesh(createNoseConeGeometry(FUS_R, 7.2, 30), hullMat);
  nose.position.z = -14.5;
  group.add(nose);
  const radome = new THREE.Mesh(new THREE.SphereGeometry(0.76, 14, 10), darkMat);
  radome.scale.set(1, 0.85, 1.35);
  radome.position.set(0, -0.07, -21.12);
  group.add(radome);

  const windshield = createCockpitWindshield(glassMat, darkMat);
  windshield.position.set(0, 0.05, -14.3);
  group.add(windshield);

  const tailCone = new THREE.Mesh(createTailConeGeometry(FUS_R, 0.52, 8.6, 28), hullMat);
  tailCone.position.z = 14.5;
  group.add(tailCone);

  addPassengerWindows(group, -12.2, 12.2, 1.12, glassMat, darkMat);

  // Belly wing-root fairing
  const fairing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.52, 9.6), hullMat);
  fairing.position.set(0, -1.92, -0.6);
  group.add(fairing);

  // Full ~46m swept wingspan with dihedral & upturned winglets
  for (const side of [-1, 1] as const) {
    const wing = createSweptWingAssembly(side, 21.0, 6.8, 1.75, 6.2, wingMat, darkMat, polishedMat, true, true);
    wing.position.set(side * 2.65, -1.35, -2.5);
    wing.rotation.z = side * 0.075;
    group.add(wing);
  }

  // Towering swept empennage (~13.5m tail fin height)
  const empennage = createTailEmpennage(tailMat, hullMat, darkMat);
  empennage.scale.setScalar(1.55);
  empennage.position.set(0, 0, 16.4);
  group.add(empennage);

  // Twin underwing high-bypass turbofan engines (1.55x scale)
  const engL = createTurbofanEngine(hullMat, darkMat, polishedMat, spinnerMat, false);
  engL.group.scale.setScalar(1.55);
  engL.group.position.set(-7.2, -2.08, -4.35);
  const engR = createTurbofanEngine(hullMat, darkMat, polishedMat, spinnerMat, false);
  engR.group.scale.setScalar(1.55);
  engR.group.position.set(7.2, -2.08, -4.35);
  group.add(engL.group, engR.group);

  // Engine fire plume on the starboard (right) turbofan for the crash cutscene
  const fire = new THREE.Mesh(
    new THREE.ConeGeometry(1.78, 7.2, 12),
    new THREE.MeshBasicMaterial({ color: 0xff621a, transparent: true, opacity: 0.0 }),
  );
  fire.rotation.x = Math.PI / 2;
  fire.position.set(7.2, -2.02, 1.4);
  group.add(fire);

  return { group, propL: engL.fanRotor, propR: engR.fanRotor, fire };
}

/** Heavy collectible 3D log dropped when a tree falls. */
export function createHeavyLogMesh(textures: ProceduralTextureSet, length = 1.65): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.pineBarkColor,
    normalMap: textures.pineBarkNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.92,
    color: 0x8d6c4d,
  });
  const endMat = new THREE.MeshStandardMaterial({ color: 0xcda775, roughness: 0.8 });
  const geo = new THREE.CylinderGeometry(0.18, 0.21, length, 10);
  geo.rotateZ(Math.PI / 2);
  const log = new THREE.Mesh(geo, [barkMat, endMat, endMat]);
  log.position.y = 0.2;
  log.castShadow = true;
  log.receiveShadow = true;
  group.add(log);
  return group;
}

let cachedCutRingTex: THREE.CanvasTexture | null = null;
export function getTreeCutRingTexture(): THREE.CanvasTexture {
  if (cachedCutRingTex) return cachedCutRingTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const cx = 128;
  const cy = 128;
  ctx.fillStyle = '#5a3e28';
  ctx.fillRect(0, 0, 256, 256);

  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 120);
  grad.addColorStop(0, '#8f6236');
  grad.addColorStop(0.22, '#c89b66');
  grad.addColorStop(0.76, '#dcb582');
  grad.addColorStop(0.9, '#b88d59');
  grad.addColorStop(1, '#4d3623');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.fill();

  // Concentric growth rings
  for (let r = 8; r < 114; r += 6) {
    ctx.strokeStyle = r % 12 === 0 ? 'rgba(92,58,28,0.42)' : 'rgba(128,86,44,0.24)';
    ctx.lineWidth = r % 18 === 0 ? 2.1 : 1.1;
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.25) {
      const wob = Math.sin(a * 5 + r * 0.14) * 2.2 + Math.cos(a * 3 - r * 0.09) * 1.4;
      const px = cx + Math.cos(a) * (r + wob);
      const py = cy + Math.sin(a) * (r + wob);
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Subtle drying cracks radiating from heartwood
  ctx.strokeStyle = 'rgba(62,38,18,0.45)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    const a = i * 1.62 + 0.3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 68, cy + Math.sin(a) * 68);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedCutRingTex = tex;
  return tex;
}

let cachedSplitWoodTex: THREE.CanvasTexture | null = null;
/** Freshly split longitudinal heartwood grain texture for sloped V-notch wedge faces. */
export function getSplitWoodGrainTexture(): THREE.CanvasTexture {
  if (cachedSplitWoodTex) return cachedSplitWoodTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#c89558');
  grad.addColorStop(0.28, '#e3be8a');
  grad.addColorStop(0.55, '#d5a86d');
  grad.addColorStop(0.82, '#b98349');
  grad.addColorStop(1, '#7c5128');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Longitudinal wood fibers & axe chatter marks
  for (let i = 0; i < 64; i++) {
    const x = (i / 64) * 256;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(92,56,24,0.28)' : 'rgba(255,232,190,0.22)';
    ctx.lineWidth = 1 + (i % 4) * 0.45;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + Math.sin(i) * 6, 85, x - Math.cos(i) * 6, 170, x + (i % 2 ? 3 : -3), 256);
    ctx.stroke();
  }

  // Subtle darker growth-ring arcs across exposed cut plane
  ctx.strokeStyle = 'rgba(72,42,16,0.24)';
  ctx.lineWidth = 1.6;
  for (let r = 24; r < 220; r += 26) {
    ctx.beginPath();
    ctx.ellipse(128, 256, r * 0.72, r * 0.56, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  cachedSplitWoodTex = tex;
  return tex;
}

/** Realistic tree stump with concentric sapwood rings, root buttresses, and splintered hinge lip. */
export function createTreeStumpMesh(textures: ProceduralTextureSet, radius: number): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.pineBarkColor,
    normalMap: textures.pineBarkNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.94,
    color: 0x7b634e,
  });
  const topMat = new THREE.MeshStandardMaterial({
    map: getTreeCutRingTexture(),
    roughness: 0.84,
    color: 0xf2e4cf,
  });
  const splinterMat = new THREE.MeshStandardMaterial({
    color: 0xd4ae7d,
    roughness: 0.86,
  });

  // Tapered main stump trunk with natural bark profile
  const stump = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.88, radius * 1.24, 0.78, 14),
    [barkMat, topMat, barkMat],
  );
  stump.position.y = 0.34;
  stump.castShadow = true;
  stump.receiveShadow = true;
  group.add(stump);

  // Subtle flaring buttress roots anchoring stump into soil
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.35;
    const root = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.16, radius * 0.34, radius * 0.95, 7),
      barkMat,
    );
    root.position.set(Math.cos(a) * radius * 0.88, 0.12, Math.sin(a) * radius * 0.88);
    root.rotation.set(Math.sin(a) * 0.65, 0, -Math.cos(a) * 0.65);
    root.castShadow = true;
    root.receiveShadow = true;
    group.add(root);
  }

  // Splintered fiber crest left behind on the break edge
  for (let i = 0; i < 6; i++) {
    const off = (i - 2.5) * (radius * 0.24);
    const shard = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.1, 0.16 + (i % 2) * 0.1, 5),
      splinterMat,
    );
    shard.position.set(off, 0.75, (i % 2 === 0 ? 1 : -1) * radius * 0.12);
    shard.rotation.z = (i - 2.5) * 0.08;
    group.add(shard);
  }
  return group;
}

export interface ActiveCarvedTree {
  treeId: string;
  group: THREE.Group;
  kind: 'pine' | 'deciduous';
  scale: number;
  height: number;
  cutY: number;
  cutRadius: number;
  cutAngle: number;
  barkMat: THREE.MeshStandardMaterial;
  lowerTrunk: THREE.Mesh | null;
  upperPivot: THREE.Group;
  upperTrunk: THREE.Mesh | null;
  notchGroup: THREE.Group;
  notchMeshes: THREE.Object3D[];
  progress: number;
  wobbleAmp: number;
  wobblePhase: number;
  leanAngle: number;
}

/**
 * Builds a live carved standing tree matching the exact instanced trunk diameter so a TRUE open-air
 * V-notch wedge is cut straight through the front of the trunk with zero flat stickers or pops.
 */
export function createActiveCarvedTree(
  textures: ProceduralTextureSet,
  treeId: string,
  kind: 'pine' | 'deciduous',
  scale: number,
  height: number,
  x: number,
  y: number,
  z: number,
  cutAngle: number,
): ActiveCarvedTree {
  const cutY = 0.96;
  // Exact radii matching createFlaredPineTrunkGeometry & decTrunkGeo in worldBuilder.ts
  const cutRadius = (kind === 'pine' ? 0.415 : 0.31) * scale;
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = cutAngle;

  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.pineBarkColor,
    normalMap: textures.pineBarkNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.94,
    color: kind === 'pine' ? 0x6f553f : 0x7a6d5a,
  });

  const notchGroup = new THREE.Group();
  notchGroup.position.y = cutY;
  group.add(notchGroup);

  const upperPivot = new THREE.Group();
  upperPivot.position.y = cutY;
  group.add(upperPivot);

  // Build canopy attached inside upperPivot so it shakes & leans naturally with every chop
  if (kind === 'pine') {
    const boughMat = new THREE.MeshStandardMaterial({
      map: textures.pineBranchCard,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.86,
      color: 0x3b5932,
    });
    const trunkH = height * 0.88 - cutY;
    const tiers = 6;
    for (let t = 0; t < tiers; t++) {
      const yPos = trunkH * (0.24 + (t / (tiers - 1)) * 0.72);
      const span = scale * (4.9 - t * 0.62);
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + t * 0.58;
        const card = new THREE.Mesh(new THREE.PlaneGeometry(span, span * 0.62), boughMat);
        card.position.set(Math.cos(ang) * span * 0.22, yPos, Math.sin(ang) * span * 0.22);
        card.rotation.set(0.3, -ang + Math.PI / 2, 0.12);
        card.castShadow = true;
        upperPivot.add(card);
      }
    }
  } else {
    const leafMat = new THREE.MeshStandardMaterial({
      map: textures.deciduousLeafCard,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.82,
      color: 0x5c7d3c,
    });
    const topY = 4.65 * scale - cutY;
    const crownSpan = scale * 4.4;
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      const card = new THREE.Mesh(new THREE.PlaneGeometry(crownSpan, crownSpan * 0.82), leafMat);
      card.position.set(Math.cos(ang) * scale * 0.72, topY + (k % 2) * 0.45, Math.sin(ang) * scale * 0.72);
      card.rotation.set(k % 2 === 0 ? 0.24 : -0.24, ang, 0.16);
      card.castShadow = true;
      upperPivot.add(card);
    }
  }

  const active: ActiveCarvedTree = {
    treeId,
    group,
    kind,
    scale,
    height,
    cutY,
    cutRadius,
    cutAngle,
    barkMat,
    lowerTrunk: null,
    upperTrunk: null,
    upperPivot,
    notchGroup,
    notchMeshes: [],
    progress: 0,
    wobbleAmp: 0,
    wobblePhase: 0,
    leanAngle: 0,
  };

  updateActiveCarvedTreeNotch(active, 0.22);
  return active;
}

/**
 * Rebuilds the real open-air D-sliced rear hinge core, vertex-sloped upper/lower freshly-cut
 * V-wedge planes, inner hinge splinter teeth, and lower/upper bark cylinders matching cut depth.
 */
export function updateActiveCarvedTreeNotch(active: ActiveCarvedTree, progress: number): void {
  const p = THREE.MathUtils.clamp(progress, 0.18, 1.0);
  active.progress = p;

  // Clean previous notch & dynamic split trunk cylinders
  if (active.lowerTrunk) {
    active.group.remove(active.lowerTrunk);
    active.lowerTrunk.geometry.dispose();
    active.lowerTrunk = null;
  }
  if (active.upperTrunk) {
    active.upperPivot.remove(active.upperTrunk);
    active.upperTrunk.geometry.dispose();
    active.upperTrunk = null;
  }
  const disposedMats = new Set<THREE.Material>();
  for (const m of active.notchMeshes) {
    active.notchGroup.remove(m);
    const mesh = m as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mt of mats) {
        if (mt !== active.barkMat && !disposedMats.has(mt)) {
          disposedMats.add(mt);
          mt.dispose();
        }
      }
    }
  }
  active.notchMeshes = [];

  const r = active.cutRadius;
  const sc = active.scale;
  const notchHalfH = r * (0.18 + p * 0.42);
  const notchH = notchHalfH * 2;
  // Cut penetrates progressively from 22% (bark chip) -> 78% (deep see-through hinge!)
  const depthFrac = THREE.MathUtils.lerp(0.22, 0.78, (p - 0.18) / 0.82);
  // In notchGroup local space: +Z faces straight toward the player, -Z is the back of the tree
  const cutZ = r * (1 - 2 * depthFrac);
  const clamped = THREE.MathUtils.clamp(-cutZ / r, -0.9, 0.9);
  const alpha = Math.asin(clamped);

  // 1. Lower solid flared trunk (up to notch bottom)
  const lowerBottom = -0.32;
  const lowerTop = active.cutY - notchHalfH;
  const lowerH = Math.max(0.25, lowerTop - lowerBottom);
  const rBase = (active.kind === 'pine' ? 0.66 : 0.37) * sc;
  const lowerGeo = new THREE.CylinderGeometry(r, rBase, lowerH, 12);
  const lowerTrunk = new THREE.Mesh(lowerGeo, active.barkMat);
  lowerTrunk.position.y = lowerBottom + lowerH * 0.5;
  lowerTrunk.castShadow = true;
  lowerTrunk.receiveShadow = true;
  active.group.add(lowerTrunk);
  active.lowerTrunk = lowerTrunk;

  // 2. Upper solid tapering trunk (starting at notch top inside upperPivot)
  const upperTopY = (active.kind === 'pine' ? active.height * 0.96 : 4.85 * sc) - active.cutY;
  const upperH = Math.max(1.2, upperTopY - notchHalfH);
  const rTop = (active.kind === 'pine' ? 0.045 : 0.14) * sc;
  const upperGeo = new THREE.CylinderGeometry(rTop, r, upperH, 12);
  const upperTrunk = new THREE.Mesh(upperGeo, active.barkMat);
  upperTrunk.position.y = notchHalfH + upperH * 0.5;
  upperTrunk.castShadow = true;
  upperTrunk.receiveShadow = true;
  active.upperPivot.add(upperTrunk);
  active.upperTrunk = upperTrunk;

  // 3. REAL D-sliced rear hinge trunk core (extruded circular back arc + straight inner split wall)
  const hingeShape = new THREE.Shape();
  hingeShape.absarc(0, 0, r * 1.001, alpha, Math.PI - alpha, false);
  hingeShape.closePath();
  const hingeGeo = new THREE.ExtrudeGeometry(hingeShape, {
    depth: notchH,
    bevelEnabled: false,
    curveSegments: 14,
  });
  hingeGeo.rotateX(-Math.PI / 2);
  hingeGeo.translate(0, -notchHalfH, 0);

  const splitWoodTex = getSplitWoodGrainTexture();
  const innerSplitMat = new THREE.MeshStandardMaterial({
    map: splitWoodTex,
    roughness: 0.86,
    color: 0xd9b07a,
  });
  const hingeMesh = new THREE.Mesh(hingeGeo, [innerSplitMat, active.barkMat]);
  hingeMesh.castShadow = true;
  hingeMesh.receiveShadow = true;
  active.notchGroup.add(hingeMesh);
  active.notchMeshes.push(hingeMesh);

  // Split-wood inner chord plane sealing the flat vertical hinge wall (hides outer bark strip on ExtrudeGeometry sides)
  const chordHalfW = Math.sqrt(Math.max(0.0001, r * r - cutZ * cutZ));
  const chordPlane = new THREE.Mesh(new THREE.PlaneGeometry(chordHalfW * 1.995, notchH), innerSplitMat);
  chordPlane.position.set(0, 0, cutZ + 0.002);
  chordPlane.receiveShadow = true;
  active.notchGroup.add(chordPlane);
  active.notchMeshes.push(chordPlane);

  // 4. Watertight vertex-sloped upper & lower V-wedge crescent planes (open air straight in front!)
  //    Plus outer bark rim skirts connecting sloped wedge edges to upper/lower trunk rims (360-deg solid)
  const denom = Math.max(0.02, r - cutZ);
  const startAng = Math.PI - alpha;
  const endAng = Math.PI * 2 + alpha;
  const rimSegs = 16;

  const makeSlopedWedge = (sign: 1 | -1, hex: number): THREE.Mesh => {
    const wedgeShape = new THREE.Shape();
    wedgeShape.absarc(0, 0, r * 1.004, startAng, endAng, false);
    wedgeShape.closePath();
    const geo = new THREE.ShapeGeometry(wedgeShape, rimSegs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vz = pos.getZ(i);
      const t = THREE.MathUtils.clamp((vz - cutZ) / denom, 0, 1);
      pos.setY(i, sign * notchHalfH * t);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: splitWoodTex,
      roughness: sign === -1 ? 0.78 : 0.9,
      color: hex,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    return m;
  };

  const makeBarkSkirt = (sign: 1 | -1): THREE.Mesh => {
    const rSkirt = r * 1.002;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= rimSegs; i++) {
      const frac = i / rimSegs;
      const ang = startAng + frac * (endAng - startAng);
      const vx = rSkirt * Math.cos(ang);
      const vz = -rSkirt * Math.sin(ang);
      const t = THREE.MathUtils.clamp((vz - cutZ) / denom, 0, 1);
      const yWedge = sign * notchHalfH * t;
      const yRim = sign * notchHalfH;
      positions.push(vx, yWedge, vz);
      positions.push(vx, yRim, vz);
      uvs.push(frac, sign === 1 ? t : 1 - t);
      uvs.push(frac, sign === 1 ? 1 : 0);
      if (i < rimSegs) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        if (sign === 1) {
          indices.push(a, c, b, b, c, d);
        } else {
          indices.push(a, b, c, b, d, c);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, active.barkMat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Bottom shelf faces up toward the sun (brighter); overhung top face sits slightly warmer/shaded
  const topWedge = makeSlopedWedge(1, 0xd4a46b);
  const botWedge = makeSlopedWedge(-1, 0xf2d9b2);
  const topSkirt = makeBarkSkirt(1);
  const botSkirt = makeBarkSkirt(-1);
  active.notchGroup.add(topWedge, botWedge, topSkirt, botSkirt);
  active.notchMeshes.push(topWedge, botWedge, topSkirt, botSkirt);

  // 5. Recessed dark crease line inside back of V-notch for crisp ambient occlusion depth
  const creaseMat = new THREE.MeshStandardMaterial({ color: 0x2b170a, roughness: 0.98 });
  const crease = new THREE.Mesh(new THREE.BoxGeometry(chordHalfW * 1.94, 0.026 + p * 0.02, 0.032), creaseMat);
  crease.position.set(0, 0, cutZ + 0.008);
  active.notchGroup.add(crease);
  active.notchMeshes.push(crease);

  // 6. Jagged splinter teeth along hinge crease once cut deepens past ~40%
  if (p > 0.38) {
    const splinterMat = new THREE.MeshStandardMaterial({ color: 0xd9b37e, roughness: 0.88 });
    const toothCount = Math.max(3, Math.floor(4 + p * 5));
    for (let i = 0; i < toothCount; i++) {
      const f = toothCount === 1 ? 0 : (i / (toothCount - 1)) * 2 - 1;
      const len = notchHalfH * (0.35 + (i % 2) * 0.25);
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.018 * sc, len, 4), splinterMat);
      shard.position.set(f * chordHalfW * 0.82, (i % 2 === 0 ? -0.5 : 0.5) * (notchHalfH * 0.38), cutZ + 0.028);
      shard.rotation.z = f * 0.14;
      active.notchGroup.add(shard);
      active.notchMeshes.push(shard);
    }
  }

  // Creaking forward lean when nearly felled (signals "one more hit!")
  active.leanAngle = p >= 0.68 ? ((p - 0.68) / 0.32) * 0.085 : 0;
}

export function disposeActiveCarvedTree(active: ActiveCarvedTree): void {
  active.group.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mt of mats) {
        if (mt !== active.barkMat) mt.dispose();
      }
    }
  });
  active.barkMat.dispose();
}

/** Distinct 3D loot pickup models for crash site supplies! */
export function createCrashLootMesh(textures: ProceduralTextureSet, itemId: ItemId): THREE.Group {
  const group = new THREE.Group();
  if (itemId === 'axe') {
    const realAxe = createFirstPersonAxe(textures, false);
    realAxe.scale.setScalar(1.18);
    realAxe.rotation.set(Math.PI / 2 - 0.14, 0.38, -0.95);
    realAxe.position.set(0.0, 0.14, 0.02);
    group.add(realAxe);
  } else if (itemId === 'lighter') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.2, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xd9a03b, roughness: 0.25, metalness: 0.82 }),
    );
    body.position.y = 0.14;
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.08, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xc2c8cb, roughness: 0.22, metalness: 0.9 }),
    );
    cap.position.y = 0.27;
    group.add(body, cap);
  } else if (itemId === 'medicine') {
    const kit = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.24, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.45 }),
    );
    kit.position.y = 0.14;
    const crossH = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.04, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xc93838, roughness: 0.4 }),
    );
    crossH.position.y = 0.265;
    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.04, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xc93838, roughness: 0.4 }),
    );
    crossV.position.y = 0.265;
    group.add(kit, crossH, crossV);
  } else if (itemId === 'water') {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.34, 10),
      new THREE.MeshPhysicalMaterial({ color: 0x57a8c4, roughness: 0.15, transparent: true, opacity: 0.82 }),
    );
    bottle.position.y = 0.18;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.06, 8),
      new THREE.MeshStandardMaterial({ color: 0xeaeef0, roughness: 0.4 }),
    );
    cap.position.y = 0.38;
    group.add(bottle, cap);
  } else {
    // Packaged food ration
    const pouch = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.16, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xc88a42, roughness: 0.6 }),
    );
    pouch.position.y = 0.1;
    const label = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.17, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xf0e4c8, roughness: 0.7 }),
    );
    label.position.y = 0.1;
    group.add(pouch, label);
  }

  // Subtle amber pickup glow ring on ground so loot is readable inside wreckage
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.34, 18),
    new THREE.MeshBasicMaterial({ color: 0xf0b84b, transparent: true, opacity: 0.48, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  group.add(ring);

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== ring) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}

/** Returns the solid airplane cabin floor Y if (x, z) lies inside an open cabin walkway, else null. */
export function getAirplaneCabinFloorY(x: number, z: number, zones: AirplaneCabinZone[]): number | null {
  for (const zDef of zones) {
    const c = Math.cos(zDef.rotY);
    const s = Math.sin(zDef.rotY);
    const dx = x - zDef.cx;
    const dz = z - zDef.cz;
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) <= zDef.halfW && lz >= zDef.zMin && lz <= zDef.zMax) {
      return zDef.floorY;
    }
  }
  return null;
}

/** Invisible crash hull barrier removed — keep drop/spawn coordinates untouched. */
export function pushPointOutsideCrashHull(
  x: number,
  z: number,
  _colliders: ReadonlyArray<{
    id: string;
    x: number;
    z: number;
    halfW: number;
    halfD: number;
    rotation: number;
    kind?: string;
  }>,
  _pad = 0.45,
): { x: number; z: number } {
  return { x, z };
}

/** Handheld 3D models for every hotbar selectable item (set withHand=false for third-person bone attachment). */
export function createHeldItemViewModels(
  textures: ProceduralTextureSet,
  withHand = true,
): {
  ironAxe: THREE.Group;
  pickaxe: THREE.Group;
  bow: { group: THREE.Group; arrowMesh: THREE.Group };
  arrows: THREE.Group;
  lighter: { group: THREE.Group; flame: THREE.Mesh; light: THREE.PointLight };
  flintSteel: { group: THREE.Group; sparks: THREE.Points };
  fishingRod: { group: THREE.Group; tipPos: THREE.Vector3 };
  rawFish: THREE.Group;
  cookedFish: THREE.Group;
  rawMeat: THREE.Group;
  cookedMeat: THREE.Group;
  berries: THREE.Group;
  blueberries: THREE.Group;
  blackberries: THREE.Group;
  mushrooms: THREE.Group;
  herbs: THREE.Group;
  water: THREE.Group;
  bandage: THREE.Group;
  healingSalve: THREE.Group;
  medicine: THREE.Group;
  packagedFood: THREE.Group;
  logs: THREE.Group;
  sticks: THREE.Group;
  stone: THREE.Group;
  flint: THREE.Group;
  fiber: THREE.Group;
  ironOre: THREE.Group;
  feathers: THREE.Group;
  pineResin: THREE.Group;
  animalHide: THREE.Group;
  bone: THREE.Group;
  boneArmor: THREE.Group;
} {
  // Hinged brushed-metal pocket lighter gripped in weathered hand with thumb near spark wheel
  const lighterGroup = new THREE.Group();
  const lBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.115, 0.036),
    new THREE.MeshStandardMaterial({ color: 0x2c3034, roughness: 0.36, metalness: 0.72 }),
  );
  const lRim = new THREE.Mesh(
    new THREE.BoxGeometry(0.072, 0.018, 0.038),
    new THREE.MeshStandardMaterial({ color: 0xc2c8cb, roughness: 0.22, metalness: 0.92 }),
  );
  lRim.position.y = 0.06;
  const lGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.016, 0.032, 8),
    new THREE.MeshStandardMaterial({ color: 0xbac0c4, roughness: 0.24, metalness: 0.9 }),
  );
  lGuard.position.set(-0.008, 0.08, 0);
  const lWheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 0.016, 8),
    new THREE.MeshStandardMaterial({ color: 0x80868a, roughness: 0.4, metalness: 0.85 }),
  );
  lWheel.rotation.x = Math.PI / 2;
  lWheel.position.set(0.016, 0.078, 0);
  const lLid = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.048, 0.036),
    new THREE.MeshStandardMaterial({ color: 0xc9a043, roughness: 0.26, metalness: 0.85 }),
  );
  lLid.position.set(-0.045, 0.082, 0);
  lLid.rotation.z = 0.88;
  const lFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.024, 0.09, 8),
    new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  lFlame.position.set(-0.008, 0.132, 0);
  const lFlameCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.012, 0.052, 6),
    new THREE.MeshBasicMaterial({
      color: 0xfff5c0,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  lFlameCore.position.set(0, -0.014, 0);
  const lFlameHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 10, 8),
    new THREE.MeshBasicMaterial({
      color: 0xffa845,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  lFlame.add(lFlameCore, lFlameHalo);
  // Wide warm amber light positioned slightly ahead/above the flame so the lighter genuinely illuminates darkness
  const lLight = new THREE.PointLight(0xffae4a, 28, 26, 1.1);
  lLight.position.set(withHand ? -0.08 : -0.008, 0.23, withHand ? -0.32 : -0.22);
  lLight.castShadow = false;
  lighterGroup.add(lBody, lRim, lGuard, lWheel, lLid, lFlame, lLight);
  if (withHand) {
    const lHand = createFirstPersonHand(textures, true, true);
    lHand.position.set(0.036, -0.048, 0.012);
    lighterGroup.add(lHand);
  }

  // Flint & Steel
  const fsGroup = new THREE.Group();
  const flint = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.068, 0),
    new THREE.MeshStandardMaterial({ color: 0x454f57, roughness: 0.28, metalness: 0.3 }),
  );
  flint.position.set(-0.045, 0, 0);
  const striker = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.014, 6, 10, Math.PI * 1.4),
    new THREE.MeshStandardMaterial({ color: 0xbac2c8, roughness: 0.22, metalness: 0.92 }),
  );
  striker.position.set(0.055, 0.01, 0);
  const sparkPos = new Float32Array(12 * 3);
  for (let i = 0; i < 12; i++) {
    sparkPos[i * 3] = (Math.random() - 0.5) * 0.18;
    sparkPos[i * 3 + 1] = Math.random() * 0.16;
    sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({ color: 0xffd26a, size: 0.032, transparent: true, opacity: 0, blending: THREE.AdditiveBlending }),
  );
  fsGroup.add(flint, striker, sparks);
  if (withHand) {
    const fsHand = createFirstPersonHand(textures, true, false);
    fsHand.position.set(0.075, -0.055, 0.015);
    fsGroup.add(fsHand);
  }

  // Berries cluster in hand
  const berries = new THREE.Group();
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xc93040, roughness: 0.25 });
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.01, 0.14, 5),
    new THREE.MeshStandardMaterial({ color: 0x4a6b36, roughness: 0.85 }),
  );
  berries.add(stem);
  for (const [x, y, z] of [[0, -0.02, 0.03], [0.045, 0, 0], [-0.045, -0.01, 0], [0.02, 0.04, 0.02], [-0.025, 0.035, 0.01]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), berryMat);
    b.position.set(x, y, z);
    berries.add(b);
  }
  if (withHand) {
    const bHand = createFirstPersonHand(textures, true, false);
    bHand.position.set(0.035, -0.06, 0.02);
    berries.add(bHand);
  }

  // Water bottle in hand
  const water = new THREE.Group();
  const wb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.058, 0.23, 12),
    new THREE.MeshPhysicalMaterial({ color: 0x4da4c4, roughness: 0.14, clearcoat: 0.8, transparent: true, opacity: 0.84 }),
  );
  const wLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0615, 0.0615, 0.075, 12),
    new THREE.MeshStandardMaterial({ color: 0xdfeaf0, roughness: 0.65 }),
  );
  wLabel.position.y = -0.01;
  const wc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.044, 10),
    new THREE.MeshStandardMaterial({ color: 0xe6edf0, roughness: 0.36 }),
  );
  wc.position.y = 0.132;
  water.add(wb, wLabel, wc);
  if (withHand) {
    const wHand = createFirstPersonHand(textures, true, false);
    wHand.position.set(0.05, -0.04, 0.015);
    water.add(wHand);
  }

  // Medicine kit in hand
  const medicine = new THREE.Group();
  const mk = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.14, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.45 }),
  );
  const mcH = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.15), new THREE.MeshStandardMaterial({ color: 0xc93838 }));
  const mcV = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.095, 0.15), new THREE.MeshStandardMaterial({ color: 0xc93838 }));
  medicine.add(mk, mcH, mcV);
  if (withHand) {
    const mHand = createFirstPersonHand(textures, true, false);
    mHand.position.set(0.075, -0.065, 0.025);
    medicine.add(mHand);
  }

  // Packaged food ration in hand
  const packagedFood = new THREE.Group();
  const pf = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.2, 0.07),
    new THREE.MeshStandardMaterial({ color: 0xc88a42, roughness: 0.55 }),
  );
  const pfl = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.08, 0.075),
    new THREE.MeshStandardMaterial({ color: 0xf0e4c8, roughness: 0.7 }),
  );
  packagedFood.add(pf, pfl);
  if (withHand) {
    const pHand = createFirstPersonHand(textures, true, false);
    pHand.position.set(0.07, -0.06, 0.02);
    packagedFood.add(pHand);
  }

  // Heavy log carried horizontally
  const logs = new THREE.Group();
  const lg = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.095, 0.58, 10),
    new THREE.MeshStandardMaterial({ map: textures.pineBarkColor, normalMap: textures.pineBarkNormal, color: 0x8d6c4d, roughness: 0.92 }),
  );
  lg.rotation.z = Math.PI / 2;
  logs.add(lg);
  if (withHand) {
    const lgHand = createFirstPersonHand(textures, true, false);
    lgHand.position.set(0.11, -0.07, 0.025);
    logs.add(lgHand);
  }

  // Sticks bundle
  const sticks = new THREE.Group();
  const stMat = new THREE.MeshStandardMaterial({ map: textures.pineBarkColor, color: 0xa6835a, roughness: 0.94 });
  for (let i = -1; i <= 1; i++) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.46, 6), stMat);
    st.position.set(i * 0.028, i * 0.015, 0);
    st.rotation.z = 0.22 + i * 0.08;
    sticks.add(st);
  }
  if (withHand) {
    const stHand = createFirstPersonHand(textures, true, false);
    stHand.position.set(0.04, -0.08, 0.015);
    sticks.add(stHand);
  }

  // Fishing Rod (curved carved timber rod + brass reel + eyelets)
  const rodGroup = new THREE.Group();
  const rodCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.18, 0.04),
    new THREE.Vector3(0, 0.16, -0.18),
    new THREE.Vector3(0, 0.42, -0.58),
    new THREE.Vector3(0, 0.56, -1.06),
  ]);
  const rodMesh = new THREE.Mesh(
    new THREE.TubeGeometry(rodCurve, 14, 0.012, 6, false),
    new THREE.MeshStandardMaterial({ map: textures.woodPlankColor, color: 0xa47c4e, roughness: 0.65 }),
  );
  const corkGrip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.024, 0.24, 8),
    new THREE.MeshStandardMaterial({ color: 0x8f6b43, roughness: 0.92 }),
  );
  corkGrip.position.set(0, -0.08, -0.02);
  corkGrip.rotation.x = -0.62;
  const reel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.042, 10),
    new THREE.MeshStandardMaterial({ color: 0x5c646c, metalness: 0.8, roughness: 0.28 }),
  );
  reel.rotation.z = Math.PI / 2;
  reel.position.set(0.028, 0.04, -0.11);
  rodGroup.add(rodMesh, corkGrip, reel);
  if (withHand) {
    const rodHand = createFirstPersonHand(textures, true, false);
    rodHand.position.set(0.032, -0.08, 0.015);
    rodGroup.add(rodHand);
  }

  // Raw & Cooked Fish
  const makeFishHeld = (cooked: boolean): THREE.Group => {
    const fg = new THREE.Group();
    const fBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 8),
      new THREE.MeshStandardMaterial({
        color: cooked ? 0xc97b3a : 0x5d8c9a,
        roughness: cooked ? 0.58 : 0.26,
        metalness: cooked ? 0.08 : 0.25,
      }),
    );
    fBody.scale.set(0.55, 0.85, 2.2);
    const fTail = new THREE.Mesh(
      new THREE.ConeGeometry(0.048, 0.09, 4),
      new THREE.MeshStandardMaterial({ color: cooked ? 0x8e4c1f : 0x3b606b, roughness: 0.65 }),
    );
    fTail.rotation.x = Math.PI / 2;
    fTail.scale.set(0.25, 1, 1);
    fTail.position.set(0, 0, -0.15);
    fg.add(fBody, fTail);
    if (withHand) {
      const fh = createFirstPersonHand(textures, true, false);
      fh.position.set(0.04, -0.06, 0.02);
      fg.add(fh);
    }
    return fg;
  };
  const rawFish = makeFishHeld(false);
  const cookedFish = makeFishHeld(true);

  // Blueberry & Blackberry clusters
  const makeBerryVariant = (hex: number): THREE.Group => {
    const bg = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.28 });
    const s = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.01, 0.14, 5),
      new THREE.MeshStandardMaterial({ color: 0x456332, roughness: 0.85 }),
    );
    bg.add(s);
    for (const [x, y, z] of [[0, -0.02, 0.03], [0.042, 0.005, 0], [-0.042, -0.01, 0], [0.02, 0.038, 0.018], [-0.024, 0.032, 0.012]]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), m);
      b.position.set(x, y, z);
      bg.add(b);
    }
    if (withHand) {
      const bh = createFirstPersonHand(textures, true, false);
      bh.position.set(0.035, -0.06, 0.02);
      bg.add(bh);
    }
    return bg;
  };
  const blueberries = makeBerryVariant(0x3f64b5);
  const blackberries = makeBerryVariant(0x382047);

  // Golden Mushrooms
  const mushrooms = new THREE.Group();
  const mStemMat = new THREE.MeshStandardMaterial({ color: 0xe6d6b0, roughness: 0.85 });
  const mCapMat = new THREE.MeshStandardMaterial({ color: 0xd99b38, roughness: 0.45 });
  for (const [mx, my, mz, sc] of [[0, 0, 0, 1.0], [0.055, -0.015, 0.02, 0.72], [-0.05, -0.01, -0.01, 0.78]]) {
    const ms = new THREE.Mesh(new THREE.CylinderGeometry(0.014 * sc, 0.02 * sc, 0.095 * sc, 6), mStemMat);
    const mc = new THREE.Mesh(new THREE.SphereGeometry(0.048 * sc, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), mCapMat);
    mc.position.y = 0.04 * sc;
    const mg = new THREE.Group();
    mg.add(ms, mc);
    mg.position.set(mx, my, mz);
    mushrooms.add(mg);
  }
  if (withHand) {
    const mh = createFirstPersonHand(textures, true, false);
    mh.position.set(0.04, -0.065, 0.02);
    mushrooms.add(mh);
  }

  // Herbal Bandage roll
  const bandage = new THREE.Group();
  const bRoll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.062, 0.11, 14),
    new THREE.MeshStandardMaterial({ color: 0xdde6d5, roughness: 0.92 }),
  );
  bRoll.rotation.z = Math.PI / 2;
  const bStrap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.064, 0.032, 14),
    new THREE.MeshStandardMaterial({ color: 0x5d9968, roughness: 0.85 }),
  );
  bStrap.rotation.z = Math.PI / 2;
  bandage.add(bRoll, bStrap);
  if (withHand) {
    const bdHand = createFirstPersonHand(textures, true, false);
    bdHand.position.set(0.05, -0.055, 0.02);
    bandage.add(bdHand);
  }

  // Field Stone
  const stone = new THREE.Group();
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.088, 1),
    new THREE.MeshStandardMaterial({ map: textures.rockColor, normalMap: textures.rockNormal, roughness: 0.9, color: 0x858b84 }),
  );
  rock.scale.set(1.15, 0.78, 0.95);
  stone.add(rock);
  if (withHand) {
    const rkHand = createFirstPersonHand(textures, true, false);
    rkHand.position.set(0.045, -0.055, 0.015);
    stone.add(rkHand);
  }

  // Sharp Flint
  const flintHeld = new THREE.Group();
  const flMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.082, 0),
    new THREE.MeshStandardMaterial({ color: 0x454f57, roughness: 0.28, metalness: 0.3 }),
  );
  flMesh.scale.set(0.95, 1.15, 0.65);
  flintHeld.add(flMesh);
  if (withHand) {
    const flHand = createFirstPersonHand(textures, true, false);
    flHand.position.set(0.045, -0.055, 0.015);
    flintHeld.add(flHand);
  }

  // Plant Fiber bundle
  const fiber = new THREE.Group();
  const fibMat = new THREE.MeshStandardMaterial({ color: 0xb7ba68, roughness: 0.95 });
  for (let i = -1; i <= 1; i++) {
    const fStrand = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.22, 6), fibMat);
    fStrand.position.set(i * 0.026, 0, i * 0.012);
    fStrand.rotation.z = 0.2 + i * 0.14;
    fiber.add(fStrand);
  }
  if (withHand) {
    const fibHand = createFirstPersonHand(textures, true, false);
    fibHand.position.set(0.045, -0.06, 0.02);
    fiber.add(fibHand);
  }

  // Forged Iron Axe, Stone Pickaxe, Hunting Bow & Arrows
  const ironAxe = createFirstPersonIronAxe(textures, withHand);
  const pickaxe = createFirstPersonPickaxe(textures, withHand);
  const bow = createFirstPersonBow(textures, withHand);
  const arrowsHeld = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const arr = createArrowProjectileMesh(textures);
    arr.scale.setScalar(0.72);
    arr.position.set((i - 1) * 0.022, (i % 2) * 0.014, 0);
    arrowsHeld.add(arr);
  }
  if (withHand) {
    const aHand = createFirstPersonHand(textures, true, false);
    aHand.position.set(0.04, -0.06, 0.02);
    arrowsHeld.add(aHand);
  }

  // Raw & Cooked Meat
  const makeMeat = (cooked: boolean): THREE.Group => {
    const mg = new THREE.Group();
    const mMesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.072, 1),
      new THREE.MeshStandardMaterial({ color: cooked ? 0x7a391b : 0xb33834, roughness: cooked ? 0.62 : 0.34 }),
    );
    mMesh.scale.set(1.25, 0.62, 0.92);
    const fat = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.032, 0.04),
      new THREE.MeshStandardMaterial({ color: cooked ? 0xc29368 : 0xebd9d0, roughness: 0.7 }),
    );
    fat.position.set(0.03, 0.015, 0);
    mg.add(mMesh, fat);
    if (withHand) {
      const h = createFirstPersonHand(textures, true, false);
      h.position.set(0.045, -0.06, 0.018);
      mg.add(h);
    }
    return mg;
  };
  const rawMeat = makeMeat(false);
  const cookedMeat = makeMeat(true);

  // Wild Herbs bundle
  const herbsHeld = new THREE.Group();
  const herbLeafMat = new THREE.MeshStandardMaterial({ color: 0x4da863, roughness: 0.74, side: THREE.DoubleSide });
  for (let i = -1; i <= 1; i++) {
    const l = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.16, 4), herbLeafMat);
    l.position.set(i * 0.024, 0.02, Math.abs(i) * 0.012);
    l.rotation.z = i * 0.28;
    herbsHeld.add(l);
  }
  if (withHand) {
    const hHand = createFirstPersonHand(textures, true, false);
    hHand.position.set(0.04, -0.06, 0.018);
    herbsHeld.add(hHand);
  }

  // Healing Salve jar
  const healingSalve = new THREE.Group();
  const jar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.054, 0.088, 12),
    new THREE.MeshStandardMaterial({ color: 0x3b4d3f, roughness: 0.35, metalness: 0.2 }),
  );
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.061, 0.061, 0.022, 12),
    new THREE.MeshStandardMaterial({ color: 0xd9a84c, roughness: 0.4 }),
  );
  lid.position.y = 0.052;
  healingSalve.add(jar, lid);
  if (withHand) {
    const sh = createFirstPersonHand(textures, true, false);
    sh.position.set(0.048, -0.055, 0.018);
    healingSalve.add(sh);
  }

  // Iron Ore chunk
  const ironOre = new THREE.Group();
  const oreBase = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.082, 0),
    new THREE.MeshStandardMaterial({ color: 0x3f4347, roughness: 0.85 }),
  );
  const oreVein = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.048, 0),
    new THREE.MeshStandardMaterial({ color: 0xb57d56, roughness: 0.3, metalness: 0.84 }),
  );
  oreVein.position.set(0.032, 0.03, 0.032);
  ironOre.add(oreBase, oreVein);
  if (withHand) {
    const oh = createFirstPersonHand(textures, true, false);
    oh.position.set(0.045, -0.058, 0.016);
    ironOre.add(oh);
  }

  // Feathers
  const feathersHeld = new THREE.Group();
  for (let i = -1; i <= 1; i++) {
    const f = new THREE.Mesh(
      new THREE.PlaneGeometry(0.038, 0.16),
      new THREE.MeshStandardMaterial({ color: i === 0 ? 0xf2eee2 : 0x8e9498, roughness: 0.86, side: THREE.DoubleSide }),
    );
    f.position.set(i * 0.016, 0.02, 0);
    f.rotation.z = i * 0.25;
    feathersHeld.add(f);
  }
  if (withHand) {
    const fh = createFirstPersonHand(textures, true, false);
    fh.position.set(0.04, -0.06, 0.018);
    feathersHeld.add(fh);
  }

  // Pine Resin
  const pineResin = new THREE.Group();
  const res = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.065, 1),
    new THREE.MeshStandardMaterial({ color: 0xe89b2d, roughness: 0.2, transparent: true, opacity: 0.9 }),
  );
  pineResin.add(res);
  if (withHand) {
    const rh = createFirstPersonHand(textures, true, false);
    rh.position.set(0.045, -0.058, 0.016);
    pineResin.add(rh);
  }

  // Animal Hide
  const animalHide = new THREE.Group();
  const hide = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.056, 0.19, 10),
    new THREE.MeshStandardMaterial({ color: 0x7d5738, roughness: 0.92 }),
  );
  hide.rotation.z = Math.PI / 2;
  animalHide.add(hide);
  if (withHand) {
    const hh = createFirstPersonHand(textures, true, false);
    hh.position.set(0.05, -0.06, 0.02);
    animalHide.add(hh);
  }

  // Heavy Bone
  const boneHeld = new THREE.Group();
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xe3dfd2, roughness: 0.72 });
  const bShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), boneMat);
  bShaft.rotation.z = Math.PI / 2;
  const kL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 6), boneMat);
  kL.position.x = -0.11;
  const kR = kL.clone();
  kR.position.x = 0.11;
  boneHeld.add(bShaft, kL, kR);
  if (withHand) {
    const bh = createFirstPersonHand(textures, true, false);
    bh.position.set(0.04, -0.06, 0.02);
    boneHeld.add(bh);
  }

  // Bone Armor bundle held in hand before equipping
  const boneArmorHeld = new THREE.Group();
  const baLeatherMat = new THREE.MeshStandardMaterial({ color: 0x463222, roughness: 0.9 });
  const baCore = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.07), baLeatherMat);
  for (let r = -1; r <= 1; r++) {
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 7), boneMat);
    rib.rotation.z = Math.PI / 2;
    rib.position.set(0, r * 0.055, 0.036);
    boneArmorHeld.add(rib);
  }
  boneArmorHeld.add(baCore);
  if (withHand) {
    const bah = createFirstPersonHand(textures, true, false);
    bah.position.set(0.05, -0.07, 0.02);
    boneArmorHeld.add(bah);
  }

  return {
    ironAxe,
    pickaxe,
    bow,
    arrows: arrowsHeld,
    lighter: { group: lighterGroup, flame: lFlame, light: lLight },
    flintSteel: { group: fsGroup, sparks },
    fishingRod: { group: rodGroup, tipPos: new THREE.Vector3(0, 0.56, -1.06) },
    rawFish,
    cookedFish,
    rawMeat,
    cookedMeat,
    berries,
    blueberries,
    blackberries,
    mushrooms,
    herbs: herbsHeld,
    water,
    bandage,
    healingSalve,
    medicine,
    packagedFood,
    logs,
    sticks,
    stone,
    flint: flintHeld,
    fiber,
    ironOre,
    feathers: feathersHeld,
    pineResin,
    animalHide,
    bone: boneHeld,
    boneArmor: boneArmorHeld,
  };
}

/** Builds visible wearable Bone Armor chest ribs & shoulder plates for the player's Spine2 bone. */
export function createBoneArmorWearableGroup(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'WearableBoneArmor';
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xe6e0cf, roughness: 0.62 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.9 });

  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.25), cordMat);
  strap.position.set(0, 0.01, 0.015);
  g.add(strap);

  for (let i = -1; i <= 1; i++) {
    const frontRib = new THREE.Mesh(new THREE.TorusGeometry(0.165 - Math.abs(i) * 0.01, 0.018, 6, 12, Math.PI), boneMat);
    frontRib.rotation.x = Math.PI / 2;
    frontRib.position.set(0, -0.02 + i * 0.085, 0.045);
    g.add(frontRib);
  }
  for (const sx of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), boneMat);
    plate.position.set(sx * 0.21, 0.14, 0.01);
    plate.rotation.z = sx < 0 ? 0.55 : -0.55;
    g.add(plate);
  }
  return g;
}

/**
 * Builds any of the 12 manual blueprint structures with rich composite geometry.
 */
export function createBlueprintStructureMesh(
  type: StructureType,
  textures: ProceduralTextureSet,
  isPreview = false,
): THREE.Group {
  if (type === 'campfire') return createCampfireMesh(textures, isPreview).group;
  if (type === 'shelter') return createShelterMesh(textures, isPreview);

  const extra = buildExtraStructureMesh(type, textures, isPreview);
  if (extra) return extra;

  const group = new THREE.Group();
  const logMat = new THREE.MeshStandardMaterial({
    map: textures.pineBarkColor,
    normalMap: textures.pineBarkNormal,
    roughness: 0.92,
    color: 0x735b45,
  });
  const plankMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankColor,
    normalMap: textures.woodPlankNormal,
    roughness: 0.82,
    color: 0xa4886b,
  });
  const fiberMat = new THREE.MeshStandardMaterial({ color: 0x9c9e64, roughness: 0.96 });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.rockColor,
    normalMap: textures.rockNormal,
    roughness: 0.9,
    color: 0x70756e,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffd596,
    emissive: 0xffa23e,
    emissiveIntensity: isPreview ? 0.2 : 1.35,
    roughness: 0.28,
  });

  if (type === 'bed') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 2.1), logMat);
    frame.position.y = 0.28;
    const mat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 1.92), fiberMat);
    mat.position.y = 0.44;
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.15, 0.36), new THREE.MeshStandardMaterial({ color: 0xd0c9b4, roughness: 0.9 }));
    pillow.position.set(0, 0.56, -0.72);
    for (const [lx, lz] of [[-0.5, -0.95], [0.5, -0.95], [-0.5, 0.95], [0.5, 0.95]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.36, 6), logMat);
      leg.position.set(lx, 0.18, lz);
      group.add(leg);
    }
    group.add(frame, mat, pillow);
  } else if (type === 'storage_box') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.72, 0.75), plankMat);
    box.position.y = 0.36;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 0.8), logMat);
    lid.position.y = 0.76;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 0.82), stoneMat);
    strap.position.set(-0.34, 0.42, 0);
    const strap2 = strap.clone();
    strap2.position.x = 0.34;
    group.add(box, lid, strap, strap2);
  } else if (type === 'storage_rack') {
    for (const sx of [-0.95, 0.95]) {
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.6, 6), logMat);
      p1.position.set(sx, 0.76, -0.35);
      p1.rotation.x = 0.25;
      const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.6, 6), logMat);
      p2.position.set(sx, 0.76, 0.35);
      p2.rotation.x = -0.25;
      group.add(p1, p2);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.1, 0.5), plankMat);
    bar.position.y = 0.42;
    const bar2 = bar.clone();
    bar2.position.y = 0.92;
    group.add(bar, bar2);
    for (let i = 0; i < 3; i++) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.85, 8), logMat);
      l.rotation.z = Math.PI / 2;
      l.position.set(0, 0.56 + (i === 2 ? 0.2 : 0), i === 1 ? 0.14 : -0.14);
      group.add(l);
    }
  } else if (type === 'workbench') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.14, 1.05), plankMat);
    top.position.y = 0.94;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.85), plankMat);
    shelf.position.y = 0.3;
    for (const [lx, lz] of [[-0.92, -0.4], [0.92, -0.4], [-0.92, 0.4], [0.92, 0.4]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.14), logMat);
      leg.position.set(lx, 0.46, lz);
      group.add(leg);
    }
    const vise = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), stoneMat);
    vise.position.set(-0.72, 1.08, 0.32);
    group.add(top, shelf, vise);
  } else if (type === 'wooden_fence') {
    for (let i = -3; i <= 3; i++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.85 + (Math.abs(i) % 2) * 0.15, 7), logMat);
      post.position.set(i * 0.38, 0.92, 0);
      group.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.14, 0.14), plankMat);
    rail.position.y = 0.55;
    const rail2 = rail.clone();
    rail2.position.y = 1.32;
    group.add(rail, rail2);
  } else if (type === 'wooden_gate') {
    for (const sx of [-1.45, 1.45]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 3.1, 8), logMat);
      post.position.set(sx, 1.55, 0);
      group.add(post);
    }
    const lintel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.6, 8), logMat);
    lintel.rotation.z = Math.PI / 2;
    lintel.position.set(0, 2.95, 0);
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.6, 0.14), plankMat);
    door.position.set(-0.15, 0.95, 0.08);
    door.rotation.y = 0.35;
    group.add(lintel, door);
  } else if (type === 'watchtower') {
    for (const [lx, lz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 6.2, 8), logMat);
      p.position.set(lx, 3.1, lz);
      group.add(p);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 3.8), plankMat);
    deck.position.y = 4.2;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.4, 4), plankMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 6.7;
    const railGeo = new THREE.BoxGeometry(3.6, 0.14, 0.14);
    for (const rz of [-1.7, 1.7]) {
      const r = new THREE.Mesh(railGeo, logMat);
      r.position.set(0, 5.0, rz);
      group.add(r);
    }
    for (const rx of [-1.7, 1.7]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 3.6), logMat);
      r.position.set(rx, 5.0, 0);
      group.add(r);
    }
    const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.75, 4.4, 0.14), plankMat);
    ladder.position.set(0, 2.1, 1.85);
    ladder.rotation.x = -0.14;
    group.add(deck, roof, ladder);
  } else if (type === 'wooden_hut' || type === 'small_house' || type === 'large_house') {
    const w = type === 'wooden_hut' ? 3.8 : type === 'small_house' ? 5.2 : 7.0;
    const d = type === 'wooden_hut' ? 3.6 : type === 'small_house' ? 4.6 : 5.8;
    const h = type === 'wooden_hut' ? 2.4 : type === 'small_house' ? 2.9 : 3.4;

    const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.24, d + 0.4), plankMat);
    floor.position.y = 0.12;
    group.add(floor);

    // Back & side log walls
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.32), logMat);
    back.position.set(0, h / 2 + 0.18, -d / 2);
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.32, h, d), logMat);
    left.position.set(-w / 2, h / 2 + 0.18, 0);
    const right = new THREE.Mesh(new THREE.BoxGeometry(0.32, h, d), logMat);
    right.position.set(w / 2, h / 2 + 0.18, 0);
    group.add(back, left, right);

    // Front wall with open doorway gap
    const sideW = (w - 1.45) / 2;
    const fL = new THREE.Mesh(new THREE.BoxGeometry(sideW, h, 0.32), logMat);
    fL.position.set(-(w / 2 - sideW / 2), h / 2 + 0.18, d / 2);
    const fR = fL.clone();
    fR.position.x = w / 2 - sideW / 2;
    const header = new THREE.Mesh(new THREE.BoxGeometry(1.55, h - 2.05, 0.32), logMat);
    header.position.set(0, 2.05 + (h - 2.05) / 2 + 0.18, d / 2);
    group.add(fL, fR, header);

    // Pitched cabin roof
    const roofSlope = Math.atan2(1.45, w / 2 + 0.4);
    const roofLen = Math.hypot(w / 2 + 0.55, 1.45);
    const rL = new THREE.Mesh(new THREE.BoxGeometry(roofLen, 0.18, d + 1.2), plankMat);
    rL.position.set(-w * 0.28, h + 0.78, 0.1);
    rL.rotation.z = roofSlope;
    const rR = rL.clone();
    rR.position.x = w * 0.28;
    rR.rotation.z = -roofSlope;
    group.add(rL, rR);

    // Cozy bed & glowing lantern inside
    const insideBed = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.32, 2.0), fiberMat);
    insideBed.position.set(-w / 2 + 1.0, 0.4, -d / 2 + 1.35);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.26, 7), lanternMat);
    lantern.position.set(w / 2 - 0.65, 2.25, d / 2 - 0.35);
    group.add(insideBed, lantern);

    if (type === 'large_house') {
      const porch = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.22, 1.8), plankMat);
      porch.position.set(0, 0.11, d / 2 + 0.95);
      for (const px of [-w / 2 + 0.25, w / 2 - 0.25]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, h, 8), logMat);
        post.position.set(px, h / 2 + 0.12, d / 2 + 1.65);
        group.add(post);
      }
      const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.16, 1.95), plankMat);
      porchRoof.position.set(0, h + 0.12, d / 2 + 0.95);
      porchRoof.rotation.x = 0.16;
      group.add(porch, porchRoof);
    }
  } else if (type === 'dock') {
    // Weathered coastal timber pier resting on heavy submerged pilings with mooring cleats & warm post lantern
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 7.2), plankMat);
    deck.position.set(0, 0.95, 0);
    group.add(deck);

    // Individual weathered plank seams along the walkway
    for (let pz = -3.2; pz <= 3.2; pz += 0.65) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.04, 0.42), logMat);
      slat.position.set(0, 1.05, pz);
      group.add(slat);
    }

    // Heavy submerged vertical pilings anchored deep below water level
    for (const px of [-1.18, 1.18]) {
      for (const pz of [-3.1, -0.9, 1.2, 3.1]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 4.6, 8), logMat);
        piling.position.set(px, -0.5, pz);
        group.add(piling);
      }
      // Side stringer beams
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 7.2), logMat);
      beam.position.set(px, 0.78, 0);
      group.add(beam);
    }

    // Mooring rope cleats & pier end lantern
    const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.12), stoneMat);
    cleat.position.set(0.95, 1.12, 2.8);
    const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 1.35, 6), logMat);
    lanternPost.position.set(-1.12, 1.75, 3.05);
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), lanternMat);
    lantern.position.set(-1.12, 2.48, 3.05);
    group.add(cleat, lanternPost, lantern);
  } else if (type === 'boat') {
    // Realistic planked wooden rowboat with curved bow, ribs, thwart benches & twin oars
    const hullMat = new THREE.MeshStandardMaterial({
      map: textures.woodPlankColor,
      normalMap: textures.woodPlankNormal,
      roughness: 0.72,
      color: 0x87603c,
      side: THREE.DoubleSide,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x4b331f, roughness: 0.85 });

    const keel = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.12, 3.5), trimMat);
    keel.position.set(0, 0.1, 0);
    group.add(keel);

    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.62, 3.6), hullMat);
      side.position.set(s * 0.76, 0.36, 0);
      side.rotation.z = s * 0.22;
      group.add(side);

      // Tapered bow planks angling into pointed prow
      const bow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.66, 1.15), hullMat);
      bow.position.set(s * 0.42, 0.42, -2.18);
      bow.rotation.y = -s * 0.65;
      bow.rotation.z = s * 0.2;
      group.add(bow);

      // Gunwale rail
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 3.65), trimMat);
      rail.position.set(s * 0.82, 0.67, 0);
      group.add(rail);

      // Stowed wooden oar resting along side
      const oarShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 2.2, 6), plankMat);
      oarShaft.rotation.x = Math.PI / 2;
      oarShaft.position.set(s * 0.62, 0.56, 0.1);
      const oarBlade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.52), plankMat);
      oarBlade.position.set(s * 0.62, 0.56, 1.25);
      group.add(oarShaft, oarBlade);
    }

    // Flat transom stern board
    const stern = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.64, 0.14), hullMat);
    stern.position.set(0, 0.38, 1.8);
    group.add(stern);

    // Three cross-hull rowing benches
    for (const bz of [-0.95, 0.1, 1.1]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 0.36), plankMat);
      bench.position.set(0, 0.44, bz);
      group.add(bench);
    }

    // Bow lantern
    const bLantern = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), lanternMat);
    bLantern.position.set(0, 0.82, -2.55);
    group.add(bLantern);
  }

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !isPreview) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}
