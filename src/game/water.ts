import * as THREE from 'three';

export interface RealisticWaterUniforms {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyZenith: { value: THREE.Color };
  uSkyHorizon: { value: THREE.Color };
  uFogColor: { value: THREE.Color };
  uFogDensity: { value: number };
  uRain: { value: number };
  uWind: { value: number };
  uShallowColor: { value: THREE.Color };
  uDeepColor: { value: THREE.Color };
  uFoamStrength: { value: number };
  uFlowSpeed: { value: number };
  uWaveScale: { value: number };
  uOpacity: { value: number };
  uDetail: { value: number };
}

export interface RealisticWaterOptions {
  shallowColor: number;
  deepColor: number;
  foamStrength?: number;
  flowSpeed?: number;
  waveScale?: number;
  opacity?: number;
}

/**
 * Adds per-vertex `aDepth`, `aMask`, and optional `aFlow` attributes so water renders
 * strictly inside designated lake/tarn/swamp/river/sea boundaries with zero floating
 * square corners or stray pools over dry hills.
 */
export function attachWaterDepthAttribute(
  geometry: THREE.BufferGeometry,
  worldOffsetX: number,
  worldOffsetZ: number,
  waterLevel: number,
  getTerrainHeightFn: (x: number, z: number) => number,
  rotY = 0,
  maskFn?: (wx: number, wz: number) => number,
  flowFn?: (wx: number, wz: number) => { x: number; z: number },
): void {
  const pos = geometry.attributes.position;
  const depths = new Float32Array(pos.count);
  const masks = new Float32Array(pos.count);
  const flows = new Float32Array(pos.count * 2);
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = worldOffsetX + lx * c + lz * s;
    const wz = worldOffsetZ - lx * s + lz * c;
    const groundY = getTerrainHeightFn(wx, wz);
    depths[i] = Math.max(-0.8, waterLevel - groundY);
    masks[i] = maskFn ? Math.max(0, Math.min(1, maskFn(wx, wz))) : 1.0;
    if (flowFn) {
      const f = flowFn(wx, wz);
      flows[i * 2] = f.x;
      flows[i * 2 + 1] = f.z;
    } else {
      flows[i * 2] = 0;
      flows[i * 2 + 1] = 0;
    }
  }
  geometry.setAttribute('aDepth', new THREE.BufferAttribute(depths, 1));
  geometry.setAttribute('aMask', new THREE.BufferAttribute(masks, 1));
  geometry.setAttribute('aFlow', new THREE.BufferAttribute(flows, 2));
}

const WATER_VERTEX_SHADER = /* glsl */ `
  attribute float aDepth;
  attribute float aMask;
  attribute vec2 aFlow;
  uniform float uTime;
  uniform float uWind;
  uniform float uWaveScale;
  uniform float uFlowSpeed;

  varying vec3 vWorldPos;
  varying float vDepth;
  varying float vMask;
  varying vec2 vFlow;
  varying float vCrest;

  void main() {
    vDepth = aDepth;
    vMask = aMask;
    vFlow = aFlow;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    float activeMask = smoothstep(0.05, 0.65, aMask);
    float shallowAtten = smoothstep(0.0, 2.2, max(0.0, aDepth)) * activeMask;

    float t = uTime * uFlowSpeed;
    float waveAmp = (0.026 + uWind * 0.044) * uWaveScale * shallowAtten;
    float w1 = sin(worldPosition.x * 0.34 + worldPosition.z * 0.22 + t * 1.4);
    float w2 = cos(worldPosition.x * -0.27 + worldPosition.z * 0.41 + t * 1.85);
    float w3 = sin((worldPosition.x + worldPosition.z) * 0.72 - t * 2.15);

    float h = (w1 * 0.45 + w2 * 0.35 + w3 * 0.2) * waveAmp;
    worldPosition.y += h;

    vCrest = clamp((w1 + w2) * 0.5 + 0.5, 0.0, 1.0) * shallowAtten;
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyZenith;
  uniform vec3 uSkyHorizon;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uRain;
  uniform float uWind;
  uniform vec3 uShallowColor;
  uniform vec3 uDeepColor;
  uniform float uFoamStrength;
  uniform float uFlowSpeed;
  uniform float uWaveScale;
  uniform float uOpacity;
  uniform float uDetail;

  varying vec3 vWorldPos;
  varying float vDepth;
  varying float vMask;
  varying vec2 vFlow;
  varying float vCrest;

  // Compact smooth value noise for organic multi-octave wave normals & foam break-up
  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float waterHeight(vec2 p, float t, vec2 flowDir) {
    vec2 drift1 = flowDir * (t * 1.15) + vec2(t * 0.22, -t * 0.14);
    vec2 drift2 = flowDir * (t * 1.65) + vec2(-t * 0.34, t * 0.26);
    float h = 0.0;
    h += vnoise(p * 0.42 - drift1) * 0.48;
    h += vnoise(p * 0.95 - drift2) * 0.28;
    if (uDetail > 0.5) {
      h += vnoise(p * 2.15 - flowDir * (t * 2.1) + vec2(t * 0.45, t * 0.32)) * 0.15;
    }
    if (uDetail > 1.5) {
      h += vnoise(p * 4.4  - flowDir * (t * 2.8) + vec2(-t * 0.58, -t * 0.38)) * 0.09;
    }
    return h;
  }

  void main() {
    // Hard-discard strictly outside designated water basins or far above dry banks
    if (vMask < 0.015 || vDepth < -0.05) discard;

    vec2 p = vWorldPos.xz;
    float dist = length(cameraPosition - vWorldPos);
    float t = uTime * (0.75 + uFlowSpeed * 0.45 + uWind * 0.4);
    vec2 flowDir = vFlow;
    float flowMag = length(flowDir);

    // Analytic finite-difference multi-octave normal perturbation (skip far distance beyond fog detail)
    vec3 N = vec3(0.0, 1.0, 0.0);
    float rippleBoost = 0.0;
    if (dist < 165.0) {
      float eps = 0.14;
      float hC = waterHeight(p, t, flowDir);
      float hX = waterHeight(p + vec2(eps, 0.0), t, flowDir);
      float hZ = waterHeight(p + vec2(0.0, eps), t, flowDir);

      // Raindrop concentric ripples during rain / storms (enabled on Medium/High within near field)
      if (uRain > 0.02 && uDetail > 0.5 && dist < 58.0) {
        vec2 cell = floor(p * 1.15);
        vec2 local = fract(p * 1.15) - 0.5;
        float seed = hash21(cell);
        float phase = fract(uTime * 1.45 + seed);
        float d = length(local);
        float ring = sin((d - phase * 0.48) * 52.0) * exp(-abs(d - phase * 0.48) * 18.0) * (1.0 - phase);
        rippleBoost = ring * uRain * 0.12;
      }

      float bumpStrength = (0.55 + uWind * 0.55 + flowMag * 0.35) * uWaveScale;
      N = normalize(vec3((hC - hX) * bumpStrength + rippleBoost, 1.0, (hC - hZ) * bumpStrength + rippleBoost));
    }

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    // Physical Fresnel sky reflection (Schlick approx)
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = 0.04 + 0.96 * pow(1.0 - ndv, 4.2);
    fresnel = clamp(fresnel * 1.12, 0.06, 0.94);

    // Reflected sky gradient (warm horizon -> cool zenith)
    vec3 R = reflect(-V, N);
    float skyGrad = clamp(R.y * 1.45, 0.0, 1.0);
    vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, smoothstep(0.0, 0.85, skyGrad));

    // Depth-based water absorption (clear shallow teal -> deep alpine slate-blue)
    float depthFactor = smoothstep(0.02, 2.8, max(0.0, vDepth));
    vec3 bodyColor = mix(uShallowColor, uDeepColor, depthFactor);

    // Subtle sunlit underwater caustic shimmer in shallow zones (High/Medium near field)
    if (uDetail > 0.5 && dist < 52.0 && L.y > 0.02) {
      float causticMask = (1.0 - depthFactor) * smoothstep(-0.02, 0.25, vDepth);
      float caustic = pow(vnoise(p * 1.8 - flowDir * (t * 1.2) + vec2(t * 0.32, -t * 0.22)), 2.5);
      bodyColor += uSunColor * caustic * causticMask * 0.16 * max(0.0, L.y);
    }

    // Crisp Blinn-Phong sun glints + broad sheen
    vec3 H = normalize(L + V);
    float specSharp = pow(max(dot(N, H), 0.0), 220.0) * 1.55;
    float specBroad = pow(max(dot(N, H), 0.0), 34.0) * 0.22;
    float sunVis = smoothstep(-0.05, 0.15, L.y);
    vec3 sunGlint = uSunColor * (specSharp + specBroad) * sunVis * (1.0 - uRain * 0.6);

    vec3 color = mix(bodyColor, skyRefl, fresnel) + sunGlint;

    // Animated shoreline foam hugging shallow banks + river current streaks + wind wave crests
    float foamNoise = vnoise(p * 3.1 - flowDir * (t * 1.8) + vec2(t * 0.26, -t * 0.2));
    float shoreBand = (1.0 - smoothstep(0.0, 0.56, max(0.0, vDepth))) * smoothstep(-0.06, 0.04, vDepth);
    float shoreLapping = smoothstep(0.32, 0.72, foamNoise + sin(vDepth * 14.0 - uTime * 2.2) * 0.28);
    float riverStreak = flowMag * smoothstep(0.62, 0.92, vnoise(p * 2.6 - flowDir * (t * 2.4))) * 0.42;
    float crestFoam = smoothstep(0.76, 0.98, vCrest + (foamNoise - 0.5) * 0.32) * (0.2 + uWind * 0.45);
    float foam = clamp((shoreBand * shoreLapping + crestFoam * 0.45 + riverStreak) * uFoamStrength, 0.0, 0.85);
    vec3 foamColor = mix(vec3(0.78, 0.86, 0.85), uSkyHorizon, 0.25);
    color = mix(color, foamColor, foam);

    // Distance exponential fog matching scene FogExp2
    float fogFactor = 1.0 - exp(-(uFogDensity * dist) * (uFogDensity * dist));
    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

    // Smooth shoreline & basin-boundary transparency fade so edges blend seamlessly into banks
    float edgeFade = smoothstep(-0.04, 0.28, vDepth) * smoothstep(0.02, 0.45, vMask);
    float finalAlpha = clamp(mix(uOpacity * 0.55, max(uOpacity, fresnel * 0.95), depthFactor) + foam * 0.28, 0.0, 0.96) * edgeFade;

    gl_FragColor = vec4(color, finalAlpha);
  }
`;

export function createRealisticWaterMaterial(options: RealisticWaterOptions): {
  material: THREE.ShaderMaterial;
  uniforms: RealisticWaterUniforms;
} {
  const uniforms: RealisticWaterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.68, 0.35).normalize() },
    uSunColor: { value: new THREE.Color(0xfff1cc) },
    uSkyZenith: { value: new THREE.Color(0x3a6fa1) },
    uSkyHorizon: { value: new THREE.Color(0xb8d0d6) },
    uFogColor: { value: new THREE.Color(0xbdcec0) },
    uFogDensity: { value: 0.0082 },
    uRain: { value: 0 },
    uWind: { value: 0.2 },
    uShallowColor: { value: new THREE.Color(options.shallowColor) },
    uDeepColor: { value: new THREE.Color(options.deepColor) },
    uFoamStrength: { value: options.foamStrength ?? 0.65 },
    uFlowSpeed: { value: options.flowSpeed ?? 0.75 },
    uWaveScale: { value: options.waveScale ?? 1.0 },
    uOpacity: { value: options.opacity ?? 0.88 },
    uDetail: { value: 2.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader: WATER_VERTEX_SHADER,
    fragmentShader: WATER_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  return { material, uniforms };
}
