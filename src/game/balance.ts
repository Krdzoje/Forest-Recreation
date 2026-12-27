/**
 * Centralized survival balancing & chopping tuning parameters for Forest Recreation V2.1.
 * Adjust rates here so gameplay pacing stays consistent across all systems.
 */
export const SURVIVAL_BALANCE = {
  /** ~1% hunger lost every 4.5 minutes (270s) of normal exploration */
  hungerDrainPerSec: 1 / 270,
  /** Moderate extra exertion while sprinting */
  hungerSprintMult: 1.45,

  /** ~1% thirst lost every 2.5 minutes (150s) of normal exploration */
  thirstDrainPerSec: 1 / 150,
  /** Slightly higher hydration demand while sprinting */
  thirstSprintMult: 1.5,

  /** Health never drains simply from time passing — only critical hunger/thirst or severe threats */
  hungerCriticalThreshold: 12,
  thirstCriticalThreshold: 12,
  criticalStarveHealthDrainPerSec: 1.25,
  criticalDehydrateHealthDrainPerSec: 1.65,
  severeExposureHealthDrainPerSec: 0.28,
  fireWarmHealPerSec: 1.15,
  wellFedHealThreshold: 78,
  wellFedHealPerSec: 0.28,

  /** Durability lost ONLY on a successful valid hit/action (0 on empty-air swings!) — tuned ~3x slower */
  durabilityLoss: {
    axeTreeHit: 0.9,         // ~110 tree hits per basic axe
    ironAxeTreeHit: 0.45,    // ~220 tree hits per forged iron axe
    goldAxeTreeHit: 0.3,     // ~330 tree hits per golden axe
    pickaxeRockHit: 1.0,     // ~100 ore/stone strikes per stone pickaxe
    ironPickaxeRockHit: 0.5, // ~200 ore/stone strikes per iron pickaxe
    goldPickaxeRockHit: 0.35,// ~285 ore/stone strikes per gold pickaxe
    axeWildlifeHit: 1.1,
    ironAxeWildlifeHit: 0.7,
    goldAxeWildlifeHit: 0.5,
    pickaxeWildlifeHit: 1.1,
    spearWildlifeHit: 1.2,
    skullClubHit: 0.8,
    bowShot: 0.45,
    flintSteelIgnite: 3.5,
    lighterIgniteFuel: 3.0,
    armorHitDrain: 0.85,     // Slow per-hit wear on equipped armor pieces
  },

  /** Multi-phase chopping swing timing (shared PC/Mobile & FP/TP animation lock) */
  chopSwing: {
    duration: 0.74,        // Full cycle: wind-up → chop → impact → follow-through → recover
    defenseDuration: 0.58,
    windupEndFrac: 0.30,
    impactFrac: 0.48,
    followThroughEndFrac: 0.68,
    maxReachExtra: 0.75,   // Added to tree trunk radius for impact collision check
  },

  /** Balanced Stamina system (smoothly rewards pacing without feeling sluggish) */
  stamina: {
    sprintDrainPerSec: 12.5,       // ~8s continuous full sprint from 100 → 0
    fastSwimDrainPerSec: 10.5,
    jumpCost: 11.0,
    chopSwingCost: 5.5,
    regenIdlePerSec: 19.0,         // Fast recovery when catching breath
    regenWalkPerSec: 11.5,         // Comfortable recovery while walking
    regenSlowSwimPerSec: 6.5,
    sprintResumeThreshold: 18.0,   // Must recover slightly after hitting 0 before sprinting again
  },

  /** Swimming & Underwater Oxygen */
  swimming: {
    oxygenDrainPerSec: 6.8,        // ~14.7s submerged before drowning begins
    oxygenRegenPerSec: 28.0,       // Quick breath recovery on surface
    drownDamagePerSec: 8.5,
  },

  /** Fishing rod bite timing & durability */
  fishing: {
    minBiteWaitSec: 3.2,
    maxBiteWaitSec: 7.4,
    biteWindowSec: 3.0,
    rodDurabilityPerCatch: 1.8,
    spearDurabilityPerFish: 1.0,
  },
} as const;
