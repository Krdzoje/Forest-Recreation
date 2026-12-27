import * as THREE from 'three';
import { mulberry32 } from './terrain';

export interface ProceduralTextureSet {
  groundColor: THREE.CanvasTexture;
  groundNormal: THREE.DataTexture;
  pineBarkColor: THREE.CanvasTexture;
  pineBarkNormal: THREE.DataTexture;
  birchBarkColor: THREE.CanvasTexture;
  birchBarkNormal: THREE.DataTexture;
  rockColor: THREE.CanvasTexture;
  rockNormal: THREE.DataTexture;
  woodPlankColor: THREE.CanvasTexture;
  woodPlankNormal: THREE.DataTexture;
  pineBranchCard: THREE.CanvasTexture;
  deciduousLeafCard: THREE.CanvasTexture;
  fernFrondCard: THREE.CanvasTexture;
  grassTuftCard: THREE.CanvasTexture;
  waterNormal: THREE.DataTexture;
  waterfallTex: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  mistSprite: THREE.CanvasTexture;
  furColor: THREE.CanvasTexture;
  furNormal: THREE.DataTexture;
  skinColor: THREE.CanvasTexture;
  skinNormal: THREE.DataTexture;
  charredGroundColor: THREE.CanvasTexture;
  dispose: () => void;
}

function configureCanvasTex(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  clamp = false,
): THREE.CanvasTexture {
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

/** Convert a grayscale height buffer [0..1] into a crisp tileable tangent-space normal map. */
function heightToNormalTexture(
  heights: Float32Array,
  size: number,
  strength: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const sample = (x: number, y: number) => {
    const xx = ((x % size) + size) % size;
    const yy = ((y % size) + size) % size;
    return heights[yy * size + xx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const l = sample(x - 1, y);
      const bl = sample(x - 1, y + 1);
      const t = sample(x, y - 1);
      const b = sample(x, y + 1);
      const tr = sample(x + 1, y - 1);
      const r = sample(x + 1, y);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const len = Math.hypot(dx, dy, dz) || 1;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createForestFloor(anisotropy: number) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const heights = new Float32Array(size * size);
  const rand = mulberry32(4211);

  ctx.fillStyle = '#aeb39f';
  ctx.fillRect(0, 0, size, size);

  // Broad organic loam & moss blotches (neutral brightness so vertex colors drive biome tinting)
  for (let i = 0; i < 950; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 26;
    const s = Math.floor(138 + rand() * 88);
    const warm = rand() > 0.55;
    ctx.fillStyle = warm
      ? `rgba(${s + 8}, ${s - 2}, ${s - 18}, 0.22)`
      : `rgba(${s - 12}, ${s + 6}, ${s - 16}, 0.22)`;
    const drawCircle = (ox: number, oy: number) => {
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCircle(0, 0);
    if (x < r) drawCircle(size, 0);
    if (x > size - r) drawCircle(-size, 0);
    if (y < r) drawCircle(0, size);
    if (y > size - r) drawCircle(0, -size);
  }

  // Scattered small gravel/pebbles
  for (let i = 0; i < 550; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.2 + rand() * 3.2;
    const v = Math.floor(125 + rand() * 90);
    ctx.fillStyle = `rgba(${v}, ${v - 2}, ${v - 6}, 0.45)`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.6 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    const ix = Math.floor(x) % size;
    const iy = Math.floor(y) % size;
    heights[iy * size + ix] = Math.min(1, heights[iy * size + ix] + 0.45);
  }

  // Dense crisscrossing pine needles & fallen dry twigs
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 12;
    const ang = rand() * Math.PI * 2;
    const dark = rand() > 0.48;
    ctx.strokeStyle = dark ? 'rgba(72, 62, 46, 0.36)' : 'rgba(182, 168, 134, 0.3)';
    ctx.lineWidth = rand() > 0.85 ? 1.8 : 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Extra humus clumps & dark organic bark chips for close-up ground realism
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 2 + rand() * 6.5;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(48, 38, 28, 0.34)' : 'rgba(66, 82, 42, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.5 + rand() * 0.6), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Build crisp normal height field from rendered luminance
  const img = ctx.getImageData(0, 0, size, size).data;
  for (let i = 0; i < size * size; i++) {
    const lum = (img[i * 4] * 0.299 + img[i * 4 + 1] * 0.587 + img[i * 4 + 2] * 0.114) / 255;
    heights[i] = Math.min(1, lum * 0.8 + heights[i] * 0.42);
  }

  return {
    color: configureCanvasTex(new THREE.CanvasTexture(canvas), true, 42, 42, anisotropy),
    normal: heightToNormalTexture(heights, size, 3.8, 42, 42, anisotropy),
  };
}

function createDeepPineBark(anisotropy: number) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const heights = new Float32Array(size * size);
  const rand = mulberry32(9917);

  // Dark deep crevice base
  ctx.fillStyle = '#241a13';
  ctx.fillRect(0, 0, size, size);
  heights.fill(0.08);

  // Layered rugged bark ridges (scaled scaly plates like mature Douglas fir / Ponderosa pine)
  for (let i = 0; i < 480; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 8 + rand() * 24;
    const h = 38 + rand() * 115;
    const tone = rand();
    const r = Math.round(74 + tone * 58);
    const g = Math.round(54 + tone * 40);
    const b = Math.round(39 + tone * 27);
    const hVal = 0.35 + tone * 0.6;

    const drawPlate = (ox: number, oy: number) => {
      const grad = ctx.createLinearGradient(x + ox, y + oy, x + ox + w, y + oy);
      grad.addColorStop(0, `rgba(${Math.round(r * 0.48)},${Math.round(g * 0.45)},${Math.round(b * 0.42)},0.9)`);
      grad.addColorStop(0.28, `rgba(${r},${g},${b},0.94)`);
      grad.addColorStop(0.72, `rgba(${Math.min(255, Math.round(r * 1.15))},${Math.min(255, Math.round(g * 1.12))},${Math.min(255, Math.round(b * 1.08))},0.94)`);
      grad.addColorStop(1, `rgba(${Math.round(r * 0.42)},${Math.round(g * 0.4)},${Math.round(b * 0.38)},0.9)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x + ox, y + oy, w, h, 4);
      ctx.fill();
    };
    drawPlate(0, 0);
    if (x + w > size) drawPlate(-size, 0);
    if (y + h > size) drawPlate(0, -size);

    // Stamp matching ridge height
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const iw = Math.ceil(w);
    const ih = Math.ceil(h);
    for (let dy = 0; dy < ih; dy += 2) {
      const yy = (y0 + dy) % size;
      const vy = Math.sin((dy / ih) * Math.PI);
      for (let dx = 0; dx < iw; dx += 2) {
        const xx = (x0 + dx) % size;
        const vx = Math.sin((dx / iw) * Math.PI);
        const v = hVal * vx * vy;
        const idx = yy * size + xx;
        if (v > heights[idx]) {
          heights[idx] = v;
          if (dx + 1 < iw) heights[yy * size + ((xx + 1) % size)] = v;
          if (dy + 1 < ih) heights[((yy + 1) % size) * size + xx] = v;
        }
      }
    }
  }

  // Subtle vertical fissures & cool greenish-gray moss flecks near base ridges
  for (let i = 0; i < 220; i++) {
    ctx.strokeStyle = 'rgba(18, 12, 8, 0.72)';
    ctx.lineWidth = 1.5 + rand() * 3.5;
    const fx = rand() * size;
    const fy = rand() * size;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.bezierCurveTo(fx + (rand() - 0.5) * 14, fy + 40, fx + (rand() - 0.5) * 14, fy + 80, fx + (rand() - 0.5) * 10, fy + 120);
    ctx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(92, 108, 72, ${0.14 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(rand() * size, rand() * size, 5 + rand() * 14, 12 + rand() * 26, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    color: configureCanvasTex(new THREE.CanvasTexture(canvas), true, 1, 3, anisotropy),
    normal: heightToNormalTexture(heights, size, 4.6, 1, 3, anisotropy),
  };
}

function createBirchBark(anisotropy: number) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const heights = new Float32Array(size * size);
  const rand = mulberry32(3105);

  ctx.fillStyle = '#9c8f7e';
  ctx.fillRect(0, 0, size, size);
  heights.fill(0.65);

  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 10 + rand() * 36;
    const h = 4 + rand() * 18;
    const dark = rand() > 0.6;
    ctx.fillStyle = dark ? `rgba(52, 46, 38, ${0.45 + rand() * 0.4})` : `rgba(182, 172, 152, 0.35)`;
    ctx.fillRect(x, y, w, h);
    if (dark) {
      const x0 = Math.floor(x);
      const y0 = Math.floor(y);
      for (let dy = 0; dy < Math.min(size, Math.ceil(h)); dy++) {
        for (let dx = 0; dx < Math.min(size, Math.ceil(w)); dx++) {
          heights[((y0 + dy) % size) * size + ((x0 + dx) % size)] = 0.25;
        }
      }
    }
  }
  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = 'rgba(104, 120, 82, 0.28)';
    ctx.beginPath();
    ctx.ellipse(rand() * size, rand() * size, 8 + rand() * 18, 6 + rand() * 12, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    color: configureCanvasTex(new THREE.CanvasTexture(canvas), true, 1, 2, anisotropy),
    normal: heightToNormalTexture(heights, size, 2.8, 1, 2, anisotropy),
  };
}

function createGraniteRock(anisotropy: number) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const heights = new Float32Array(size * size);
  const rand = mulberry32(7331);

  ctx.fillStyle = '#6c706b';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 720; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 30;
    const v = Math.floor(68 + rand() * 96);
    const moss = rand() > 0.87;
    ctx.fillStyle = moss ? 'rgba(78, 102, 62, 0.34)' : `rgba(${v + 2}, ${v + 2}, ${v}, 0.32)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sharp fracture strata
  for (let i = 0; i < 56; i++) {
    let x = rand() * size;
    let y = rand() * size;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(32, 34, 32, 0.52)' : 'rgba(165, 168, 160, 0.28)';
    ctx.lineWidth = 1.2 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rand() - 0.5) * 44;
      y += (rand() - 0.5) * 44;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const img = ctx.getImageData(0, 0, size, size).data;
  for (let i = 0; i < size * size; i++) {
    heights[i] = (img[i * 4] * 0.3 + img[i * 4 + 1] * 0.59 + img[i * 4 + 2] * 0.11) / 255;
  }

  return {
    color: configureCanvasTex(new THREE.CanvasTexture(canvas), true, 1, 1, anisotropy),
    normal: heightToNormalTexture(heights, size, 4.2, 1, 1, anisotropy),
  };
}

function createWeatheredTimber(anisotropy: number) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const heights = new Float32Array(size * size);
  const rand = mulberry32(5501);

  const planks = 6;
  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    const shift = (rand() - 0.5) * 28;
    ctx.fillStyle = `rgb(${Math.round(108 + shift)}, ${Math.round(80 + shift * 0.72)}, ${Math.round(54 + shift * 0.5)})`;
    ctx.fillRect(0, y0, size, ph - 3);

    for (let g = 0; g < 36; g++) {
      const gy = y0 + 2 + rand() * (ph - 7);
      ctx.strokeStyle = rand() > 0.45 ? 'rgba(42, 28, 16, 0.34)' : 'rgba(154, 122, 86, 0.25)';
      ctx.lineWidth = 1 + rand() * 1.3;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(size * 0.33, gy + (rand() - 0.5) * 7, size * 0.66, gy + (rand() - 0.5) * 7, size, gy);
      ctx.stroke();
    }

    // Deep weathered plank gap
    ctx.fillStyle = '#19110a';
    ctx.fillRect(0, y0 + ph - 3, size, 3);
  }

  const img = ctx.getImageData(0, 0, size, size).data;
  for (let i = 0; i < size * size; i++) {
    heights[i] = (img[i * 4] * 0.3 + img[i * 4 + 1] * 0.59 + img[i * 4 + 2] * 0.11) / 255;
  }

  return {
    color: configureCanvasTex(new THREE.CanvasTexture(canvas), true, 1, 1, anisotropy),
    normal: heightToNormalTexture(heights, size, 3.6, 1, 1, anisotropy),
  };
}

/** Alpha-tested feathery pine/spruce bough card (replaces blocky solid cones!). */
function createPineBranchCard(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(1337);

  ctx.clearRect(0, 0, size, size);

  const drawNeedleFan = (bx: number, by: number, ang: number, len: number, width: number, bright: number) => {
    // Sub-twig stem
    const ex = bx + Math.cos(ang) * len;
    const ey = by + Math.sin(ang) * len;
    ctx.strokeStyle = '#3b2b1d';
    ctx.lineWidth = Math.max(1.2, width * 0.14);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    const needles = Math.floor(len * 0.95);
    for (let i = 0; i < needles; i++) {
      const t = i / Math.max(1, needles - 1);
      const px = bx + (ex - bx) * t;
      const py = by + (ey - by) * t;
      const nLen = width * (0.45 + Math.sin(t * Math.PI) * 0.65) * (0.75 + rand() * 0.35);
      for (const side of [-1, 1]) {
        const na = ang + side * (0.58 + rand() * 0.52);
        const shade = bright * (0.62 + t * 0.44 + rand() * 0.22);
        const r = Math.min(255, Math.round(52 * shade));
        const g = Math.min(255, Math.round(104 * shade));
        const b = Math.min(255, Math.round(44 * shade));
        ctx.strokeStyle = `rgb(${r},${g},${b})`;
        ctx.lineWidth = 2.0 + rand() * 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(na) * nLen, py + Math.sin(na) * nLen);
        ctx.stroke();
      }
    }
  };

  // Main central branch arching outward from bottom-center (128, 246)
  drawNeedleFan(128, 246, -Math.PI / 2, 224, 24, 1.05);
  // Sweeping side boughs
  const sideConfigs = [
    { t: 0.18, ang: -0.95, len: 112, w: 18, b: 0.9 },
    { t: 0.2, ang: 0.95, len: 110, w: 18, b: 0.92 },
    { t: 0.36, ang: -0.82, len: 105, w: 17, b: 0.98 },
    { t: 0.38, ang: 0.84, len: 102, w: 17, b: 1.0 },
    { t: 0.54, ang: -0.7, len: 86, w: 15, b: 1.08 },
    { t: 0.56, ang: 0.72, len: 84, w: 15, b: 1.06 },
    { t: 0.72, ang: -0.58, len: 62, w: 13, b: 1.15 },
    { t: 0.74, ang: 0.58, len: 60, w: 13, b: 1.18 },
    { t: 0.86, ang: -0.45, len: 38, w: 11, b: 1.24 },
    { t: 0.86, ang: 0.45, len: 38, w: 11, b: 1.26 },
  ];
  for (const s of sideConfigs) {
    drawNeedleFan(128, 246 - s.t * 218, -Math.PI / 2 + s.ang, s.len, s.w, s.b);
  }

  return configureCanvasTex(new THREE.CanvasTexture(canvas), true, 1, 1, anisotropy, true);
}

/** Alpha-tested airy deciduous leaf spray card (oak/birch feel). */
function createDeciduousLeafCard(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(8842);

  ctx.clearRect(0, 0, size, size);

  // Delicate forked twig skeleton
  ctx.strokeStyle = '#3d3023';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 244);
  ctx.quadraticCurveTo(124, 150, 130, 42);
  ctx.stroke();

  const branches = [
    [126, 195, 58, 128],
    [126, 185, 198, 122],
    [128, 132, 68, 72],
    [128, 126, 190, 68],
  ];
  ctx.lineWidth = 2.6;
  for (const [x0, y0, x1, y1] of branches) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // Painted organic leaf cluster
  for (let i = 0; i < 68; i++) {
    const a = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 0.65) * 92;
    const lx = 128 + Math.cos(a) * rad;
    const ly = 118 + Math.sin(a) * rad * 0.9;
    const lw = 14 + rand() * 14;
    const lh = 9 + rand() * 9;
    const shade = 0.72 + rand() * 0.48;
    const r = Math.min(255, Math.round(115 * shade));
    const g = Math.min(255, Math.round(148 * shade));
    const b = Math.min(255, Math.round(74 * shade));

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, lw, lh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return configureCanvasTex(new THREE.CanvasTexture(canvas), true, 1, 1, anisotropy, true);
}

/** Alpha-tested pinnate woodland fern frond card (like IMG_1447!). */
function createFernFrondCard(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Dark midrib stem
  ctx.strokeStyle = '#335221';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 250);
  ctx.quadraticCurveTo(126, 140, 128, 12);
  ctx.stroke();

  const pairs = 15;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = 236 - t * 212;
    const profile = Math.sin(Math.pow(t, 0.72) * Math.PI) * (1 - t * 0.12);
    const pinnaLen = 14 + profile * 86;
    const pinnaW = 6 + profile * 8.5;

    for (const side of [-1, 1]) {
      const shade = 0.68 + t * 0.46;
      const r = Math.min(255, Math.round(80 * shade));
      const g = Math.min(255, Math.round(138 * shade));
      const b = Math.min(255, Math.round(48 * shade));
      ctx.save();
      ctx.translate(128, y);
      ctx.rotate(side * (1.28 - t * 0.34));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.moveTo(0, -pinnaW * 0.55);
      ctx.quadraticCurveTo(pinnaLen * 0.55, -pinnaW * 0.85, pinnaLen, 0);
      ctx.quadraticCurveTo(pinnaLen * 0.55, pinnaW * 0.75, 0, pinnaW * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  return configureCanvasTex(new THREE.CanvasTexture(canvas), true, 1, 1, anisotropy, true);
}

/** Alpha-tested natural multi-blade woodland grass tuft. */
function createGrassTuftCard(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(6012);
  ctx.clearRect(0, 0, size, size);

  for (let i = 0; i < 24; i++) {
    const bx = 46 + rand() * 164;
    const h = 95 + rand() * 138;
    const lean = (rand() - 0.5) * 68;
    const w = 6 + rand() * 6;
    const grad = ctx.createLinearGradient(bx, 254, bx + lean, 254 - h);
    grad.addColorStop(0, '#2a3d1e');
    grad.addColorStop(0.55, '#5b7d38');
    grad.addColorStop(1, '#9ab25e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx - w * 0.5, 255);
    ctx.quadraticCurveTo(bx + lean * 0.45 - w * 0.25, 255 - h * 0.55, bx + lean, 255 - h);
    ctx.quadraticCurveTo(bx + lean * 0.45 + w * 0.35, 255 - h * 0.55, bx + w * 0.5, 255);
    ctx.closePath();
    ctx.fill();
  }

  return configureCanvasTex(new THREE.CanvasTexture(canvas), true, 1, 1, anisotropy, true);
}

function createWaterNormalMap(anisotropy: number): THREE.DataTexture {
  const size = 256;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const w =
        Math.sin(u * 3 + v * 2) * 0.26 +
        Math.cos(u * 4 - v * 5) * 0.22 +
        Math.sin(u * 8 + v * 6) * 0.14 +
        Math.cos(u * 12 - v * 11) * 0.09 +
        Math.sin(u * 16 + v * 13) * 0.05;
      heights[y * size + x] = w * 0.5 + 0.5;
    }
  }
  return heightToNormalTexture(heights, size, 2.2, 8, 8, anisotropy);
}

function createWaterfallTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(4477);

  ctx.fillStyle = 'rgba(130, 178, 192, 0.72)';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 3 + rand() * 14;
    const h = 45 + rand() * 120;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(232, 245, 248, 0.55)' : 'rgba(92, 148, 166, 0.45)';
    ctx.fillRect(x, y, w, h);
    if (y + h > size) ctx.fillRect(x, y - size, w, h);
  }

  return configureCanvasTex(new THREE.CanvasTexture(canvas), true, 1, 2, anisotropy);
}

function createGlowSpriteTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 250, 225, 1)');
  grad.addColorStop(0.28, 'rgba(255, 225, 150, 0.72)');
  grad.addColorStop(0.65, 'rgba(255, 190, 100, 0.2)');
  grad.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMistSpriteTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(9123);
  ctx.clearRect(0, 0, size, size);

  for (let i = 0; i < 18; i++) {
    const cx = size * 0.5 + (rand() - 0.5) * 70;
    const cy = size * 0.5 + (rand() - 0.5) * 46;
    const r = 42 + rand() * 58;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, 'rgba(235, 242, 238, 0.22)');
    grad.addColorStop(0.6, 'rgba(218, 228, 224, 0.08)');
    grad.addColorStop(1, 'rgba(218, 228, 224, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Neutral grayscale-warm animal fur coat texture (tinted per species with material.color). */
function createAnimalFurTextures(anisotropy: number) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const heights = new Float32Array(size * size);
  const rand = mulberry32(2029);

  ctx.fillStyle = '#c8c4bc';
  ctx.fillRect(0, 0, size, size);

  // Broad natural coat mottling
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 28;
    const v = Math.round(168 + rand() * 68);
    ctx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.16)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Thousands of directional layered hair strokes
  for (let i = 0; i < 3400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 7 + rand() * 14;
    const drift = (rand() - 0.5) * 3.8;
    const bright = rand();
    const v = bright > 0.5 ? Math.round(210 + bright * 42) : Math.round(115 + bright * 85);
    ctx.strokeStyle = `rgba(${v},${v - 3},${v - 8},${0.26 + rand() * 0.25})`;
    ctx.lineWidth = 0.8 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + drift, y + len);
    ctx.stroke();
  }

  const img = ctx.getImageData(0, 0, size, size).data;
  for (let i = 0; i < size * size; i++) {
    heights[i] = (img[i * 4] * 0.3 + img[i * 4 + 1] * 0.59 + img[i * 4 + 2] * 0.11) / 255;
  }

  return {
    color: configureCanvasTex(new THREE.CanvasTexture(canvas), true, 2, 2, anisotropy),
    normal: heightToNormalTexture(heights, size, 3.0, 2, 2, anisotropy),
  };
}

/** Subtle weathered outdoor skin texture for first-person hands and forearms. */
function createSkinTextures(anisotropy: number) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const heights = new Float32Array(size * size);
  const rand = mulberry32(4919);

  ctx.fillStyle = '#d3a583';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 480; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 18;
    const warm = rand() > 0.5;
    ctx.fillStyle = warm ? 'rgba(182, 120, 86, 0.12)' : 'rgba(232, 196, 166, 0.12)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Subtle creases & knuckles
  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.strokeStyle = 'rgba(128, 78, 52, 0.14)';
    ctx.lineWidth = 0.8 + rand() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 8 + rand() * 18, y + (rand() - 0.5) * 3);
    ctx.stroke();
  }

  const img = ctx.getImageData(0, 0, size, size).data;
  for (let i = 0; i < size * size; i++) {
    heights[i] = (img[i * 4] * 0.3 + img[i * 4 + 1] * 0.59 + img[i * 4 + 2] * 0.11) / 255;
  }

  return {
    color: configureCanvasTex(new THREE.CanvasTexture(canvas), true, 1, 1, anisotropy),
    normal: heightToNormalTexture(heights, size, 1.35, 1, 1, anisotropy),
  };
}

/** Radial soft-edged scorched earth, soot, ash & ember fleck decal for the crash site impact ring. */
function createCharredGroundTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(6619);

  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(18, 15, 13, 0.94)');
  grad.addColorStop(0.45, 'rgba(34, 27, 22, 0.82)');
  grad.addColorStop(0.75, 'rgba(54, 42, 31, 0.46)');
  grad.addColorStop(1, 'rgba(54, 42, 31, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Scattered soot patches & pale gray wood-ash streaks
  for (let i = 0; i < 160; i++) {
    const a = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 0.72) * size * 0.42;
    const x = size / 2 + Math.cos(a) * rad;
    const y = size / 2 + Math.sin(a) * rad;
    const r = 6 + rand() * 24;
    ctx.fillStyle =
      rand() > 0.7
        ? `rgba(110, 102, 92, ${0.14 + rand() * 0.16})`
        : `rgba(16, 13, 11, ${0.22 + rand() * 0.25})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureCanvasTex(new THREE.CanvasTexture(canvas), true, 1, 1, anisotropy, true);
}

export function createProceduralTextures(anisotropy: number): ProceduralTextureSet {
  const ground = createForestFloor(anisotropy);
  const pineBark = createDeepPineBark(anisotropy);
  const birchBark = createBirchBark(anisotropy);
  const rock = createGraniteRock(anisotropy);
  const woodPlank = createWeatheredTimber(anisotropy);
  const pineBranchCard = createPineBranchCard(anisotropy);
  const deciduousLeafCard = createDeciduousLeafCard(anisotropy);
  const fernFrondCard = createFernFrondCard(anisotropy);
  const grassTuftCard = createGrassTuftCard(anisotropy);
  const waterNormal = createWaterNormalMap(anisotropy);
  const waterfallTex = createWaterfallTexture(anisotropy);
  const glowSprite = createGlowSpriteTexture();
  const mistSprite = createMistSpriteTexture();
  const fur = createAnimalFurTextures(anisotropy);
  const skin = createSkinTextures(anisotropy);
  const charredGroundColor = createCharredGroundTexture(anisotropy);

  return {
    groundColor: ground.color,
    groundNormal: ground.normal,
    pineBarkColor: pineBark.color,
    pineBarkNormal: pineBark.normal,
    birchBarkColor: birchBark.color,
    birchBarkNormal: birchBark.normal,
    rockColor: rock.color,
    rockNormal: rock.normal,
    woodPlankColor: woodPlank.color,
    woodPlankNormal: woodPlank.normal,
    pineBranchCard,
    deciduousLeafCard,
    fernFrondCard,
    grassTuftCard,
    waterNormal,
    waterfallTex,
    glowSprite,
    mistSprite,
    furColor: fur.color,
    furNormal: fur.normal,
    skinColor: skin.color,
    skinNormal: skin.normal,
    charredGroundColor,
    dispose() {
      ground.color.dispose();
      ground.normal.dispose();
      pineBark.color.dispose();
      pineBark.normal.dispose();
      birchBark.color.dispose();
      birchBark.normal.dispose();
      rock.color.dispose();
      rock.normal.dispose();
      woodPlank.color.dispose();
      woodPlank.normal.dispose();
      pineBranchCard.dispose();
      deciduousLeafCard.dispose();
      fernFrondCard.dispose();
      grassTuftCard.dispose();
      waterNormal.dispose();
      waterfallTex.dispose();
      glowSprite.dispose();
      mistSprite.dispose();
      fur.color.dispose();
      fur.normal.dispose();
      skin.color.dispose();
      skin.normal.dispose();
      charredGroundColor.dispose();
    },
  };
}
