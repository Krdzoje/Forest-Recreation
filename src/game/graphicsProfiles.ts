import { GraphicsQuality, Settings } from './types';

export interface GraphicsProfile {
  quality: GraphicsQuality;
  label: string;
  pixelRatioCap: number;
  anisotropyCap: number;
  shadowEnabled: boolean;
  shadowMapSize: number;
  shadowFrustumRadius: number;
  shadowUpdateEveryFrames: number;
  chunkActiveRadius: number;
  chunkUnloadRadius: number;
  chunkNearSegs: number;
  chunkMidSegs: number;
  chunkFarSegs: number;
  chunkUndergrowthRadius: number;
  chunkShadowRadius: number;
  chunkPropDensity: number;
  chunkBuildBudgetPerFrame: number;
  coreVegMultiplier: number;
  heroBouldersMax: number;
  heroDeadwoodMax: number;
  heroFernsMax: number;
  heroCastShadow: boolean;
  cameraFar: number;
  rainBudgetMul: number;
  leafBudgetMul: number;
  fireflyBudgetMul: number;
  fishMaxDist: number;
  wildlifeActiveBudget: number;
  /** 0 = fast low-octave water, 1 = balanced waves, 2 = full 4-octave + caustics + rain ripples */
  waterDetailLevel: number;
  postFxEnabled: boolean;
  godRaysEnabled: boolean;
  valleyMistEnabled: boolean;
  cloudDensityScale: number;
}

export const GRAPHICS_PROFILES: Record<GraphicsQuality, GraphicsProfile> = {
  low: {
    quality: 'low',
    label: 'Low',
    pixelRatioCap: 0.8,
    anisotropyCap: 1,
    shadowEnabled: false,
    shadowMapSize: 512,
    shadowFrustumRadius: 24,
    shadowUpdateEveryFrames: 8,
    chunkActiveRadius: 1,
    chunkUnloadRadius: 2,
    chunkNearSegs: 10,
    chunkMidSegs: 6,
    chunkFarSegs: 4,
    chunkUndergrowthRadius: 0,
    chunkShadowRadius: -1,
    chunkPropDensity: 0.32,
    chunkBuildBudgetPerFrame: 1,
    coreVegMultiplier: 0.32,
    heroBouldersMax: 0,
    heroDeadwoodMax: 0,
    heroFernsMax: 0,
    heroCastShadow: false,
    cameraFar: 460,
    rainBudgetMul: 0.25,
    leafBudgetMul: 0.25,
    fireflyBudgetMul: 0.3,
    fishMaxDist: 48,
    wildlifeActiveBudget: 10,
    waterDetailLevel: 0,
    postFxEnabled: false,
    godRaysEnabled: false,
    valleyMistEnabled: false,
    cloudDensityScale: 0.35,
  },
  medium: {
    quality: 'medium',
    label: 'Medium',
    pixelRatioCap: 1.0,
    anisotropyCap: 2,
    shadowEnabled: true,
    shadowMapSize: 768,
    shadowFrustumRadius: 30,
    shadowUpdateEveryFrames: 5,
    chunkActiveRadius: 2,
    chunkUnloadRadius: 3,
    chunkNearSegs: 14,
    chunkMidSegs: 10,
    chunkFarSegs: 6,
    chunkUndergrowthRadius: 1,
    chunkShadowRadius: 0,
    chunkPropDensity: 0.52,
    chunkBuildBudgetPerFrame: 1,
    coreVegMultiplier: 0.54,
    heroBouldersMax: 2,
    heroDeadwoodMax: 1,
    heroFernsMax: 18,
    heroCastShadow: false,
    cameraFar: 460,
    rainBudgetMul: 0.45,
    leafBudgetMul: 0.45,
    fireflyBudgetMul: 0.5,
    fishMaxDist: 70,
    wildlifeActiveBudget: 14,
    waterDetailLevel: 1,
    postFxEnabled: false,
    godRaysEnabled: true,
    valleyMistEnabled: true,
    cloudDensityScale: 0.65,
  },
  high: {
    quality: 'high',
    label: 'High',
    pixelRatioCap: 1.2,
    anisotropyCap: 4,
    shadowEnabled: true,
    shadowMapSize: 1024,
    shadowFrustumRadius: 36,
    shadowUpdateEveryFrames: 4,
    chunkActiveRadius: 2,
    chunkUnloadRadius: 3,
    chunkNearSegs: 18,
    chunkMidSegs: 12,
    chunkFarSegs: 6,
    chunkUndergrowthRadius: 1,
    chunkShadowRadius: 1,
    chunkPropDensity: 0.7,
    chunkBuildBudgetPerFrame: 1,
    coreVegMultiplier: 0.72,
    heroBouldersMax: 3,
    heroDeadwoodMax: 2,
    heroFernsMax: 32,
    heroCastShadow: false,
    cameraFar: 460,
    rainBudgetMul: 0.65,
    leafBudgetMul: 0.65,
    fireflyBudgetMul: 0.75,
    fishMaxDist: 90,
    wildlifeActiveBudget: 28,
    waterDetailLevel: 1,
    postFxEnabled: true,
    godRaysEnabled: true,
    valleyMistEnabled: true,
    cloudDensityScale: 0.85,
  },
};

export function getGraphicsProfile(quality: GraphicsQuality): GraphicsProfile {
  return GRAPHICS_PROFILES[quality] ?? GRAPHICS_PROFILES.high;
}

/** Suggested linked settings when a player switches the master LOW/MEDIUM/HIGH preset. */
export function getPresetLinkedSettings(quality: GraphicsQuality): Partial<Settings> {
  if (quality === 'low') {
    return {
      graphicsQuality: 'low',
      shadowsEnabled: false,
      vegetationDetail: 'low',
      viewDistance: 'near',
      textureQuality: 'low',
      postProcessing: false,
      depthOfField: false,
    };
  }
  if (quality === 'medium') {
    return {
      graphicsQuality: 'medium',
      shadowsEnabled: true,
      vegetationDetail: 'medium',
      viewDistance: 'medium',
      textureQuality: 'medium',
      postProcessing: true,
      depthOfField: false,
    };
  }
  return {
    graphicsQuality: 'high',
    shadowsEnabled: true,
    vegetationDetail: 'high',
    viewDistance: 'far',
    textureQuality: 'high',
    postProcessing: true,
  };
}
