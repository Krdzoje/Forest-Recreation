import * as THREE from 'three';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { GraphicsQuality } from './types';

/**
 * Lightweight single-pass cinematic forest color grading + subtle vignette
 * + soft screen-space contact contrast shading (safe for mobile GPUs).
 */
const ForestGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 1.0 },
    uContrast: { value: 1.08 },
    uSaturation: { value: 1.09 },
    uWarmth: { value: 0.02 },
    uNightFactor: { value: 0.0 },
    uVignette: { value: 0.24 },
    uAoStrength: { value: 0.14 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uExposure;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uWarmth;
    uniform float uNightFactor;
    uniform float uVignette;
    uniform float uAoStrength;
    varying vec2 vUv;

    float luma(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb * uExposure;

      // Fast single-sample shadow richness curve (eliminates 4 extra texture fetches per pixel for higher FPS)
      float lCenter = luma(col);
      float shadowDepth = clamp((0.36 - lCenter) * 0.42, 0.0, 0.14);
      col *= (1.0 - shadowDepth * uAoStrength);

      // Gentle forest daylight/twilight/night color grading
      col = (col - 0.5) * uContrast + 0.5;
      float gray = luma(col);
      col = mix(vec3(gray), col, uSaturation);

      // Warm golden highlights / cool woodland shadows
      col.r += uWarmth * (0.4 + col.r * 0.6);
      col.b -= uWarmth * 0.55;
      // Subtle cool moonlight grade at night
      col = mix(col, col * vec3(0.84, 0.93, 1.12), uNightFactor * 0.42);

      // Soft cinematic edge vignette
      vec2 centered = vUv - 0.5;
      float dist = dot(centered, centered);
      col *= clamp(1.0 - dist * uVignette, 0.62, 1.0);

      gl_FragColor = vec4(max(col, vec3(0.0)), texel.a);
    }
  `,
};

export class PostProcessingPipeline {
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private bloomPass: UnrealBloomPass;
  private bokehPass: BokehPass;
  private gradePass: ShaderPass;
  private outputPass: OutputPass;
  private fxaaPass: ShaderPass;
  private renderer: THREE.WebGLRenderer;
  private active = true;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
  ) {
    this.renderer = renderer;

    const rt = new THREE.WebGLRenderTarget(
      Math.max(1, width),
      Math.max(1, height),
      {
        type: THREE.HalfFloatType,
      },
    );

    this.composer = new EffectComposer(renderer, rt);
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(width, height);

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(width * 0.25)), Math.max(1, Math.floor(height * 0.25))),
      0.18,
      0.42,
      0.9,
    );
    this.composer.addPass(this.bloomPass);

    // Subtle distance Depth of Field (enabled selectively on high quality + toggleable in Settings)
    this.bokehPass = new BokehPass(scene, camera, {
      focus: 16.0,
      aperture: 0.00018,
      maxblur: 0.0045,
    });
    this.bokehPass.enabled = false;
    this.composer.addPass(this.bokehPass);

    // Cinematic ACES output conversion before display-space grading & FXAA
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.gradePass = new ShaderPass(ForestGradeShader);
    this.composer.addPass(this.gradePass);

    // Crisp fast FXAA anti-aliasing (runs after OutputPass in display space)
    this.fxaaPass = new ShaderPass(FXAAShader);
    this.updateFxaaResolution(width, height);
    this.composer.addPass(this.fxaaPass);
  }

  private updateFxaaResolution(width: number, height: number): void {
    const pr = this.renderer.getPixelRatio();
    const res = this.fxaaPass.material.uniforms['resolution'].value as THREE.Vector2;
    res.set(1 / Math.max(1, width * pr), 1 / Math.max(1, height * pr));
  }

  public configure(
    quality: GraphicsQuality,
    enabledBySetting: boolean,
    dofEnabled: boolean,
    isSoftwareGl: boolean,
  ): void {
    this.active = !isSoftwareGl && enabledBySetting && quality === 'high';
    if (!this.active) return;

    this.bloomPass.enabled = true;
    this.bloomPass.strength = 0.18;
    this.bloomPass.radius = 0.42;

    this.bokehPass.enabled = dofEnabled;
    this.gradePass.enabled = true;
    this.gradePass.uniforms['uAoStrength'].value = 0.14;
    this.fxaaPass.enabled = true;
  }

  public updateAtmosphere(dayFactor: number, twilight: number, rainIntensity: number, isCutscene: boolean): void {
    if (!this.active) return;
    this.gradePass.uniforms['uNightFactor'].value = 1 - dayFactor;
    this.gradePass.uniforms['uWarmth'].value = twilight * 0.045 + dayFactor * 0.014 - rainIntensity * 0.02;
    this.gradePass.uniforms['uContrast'].value = 1.07 + dayFactor * 0.03 - rainIntensity * 0.04;
    this.gradePass.uniforms['uSaturation'].value = 1.08 + twilight * 0.06 - rainIntensity * 0.14;
    this.gradePass.uniforms['uVignette'].value = isCutscene ? 0.42 : 0.22;
    this.bloomPass.threshold = THREE.MathUtils.lerp(0.72, 0.88, dayFactor);
    if (this.bokehPass.enabled) {
      const focusUniform = (this.bokehPass.uniforms as Record<string, { value: number }>)['focus'];
      const maxBlurUniform = (this.bokehPass.uniforms as Record<string, { value: number }>)['maxblur'];
      if (focusUniform) focusUniform.value = isCutscene ? 28.0 : 18.0;
      if (maxBlurUniform) maxBlurUniform.value = isCutscene ? 0.0065 : 0.0032;
    }
  }

  public isActive(): boolean {
    return this.active;
  }

  public setSize(width: number, height: number): void {
    const pr = this.renderer.getPixelRatio();
    this.composer.setPixelRatio(pr);
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5)));
    this.updateFxaaResolution(width, height);
  }

  public render(): void {
    this.composer.render();
  }

  public dispose(): void {
    this.composer.dispose();
  }
}
