import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ForestAssetManager, HeroGLTFProps, MixamoClipSet, RealisticPlayerRig, SurvivorBoneName } from './assets';
import { ForestAudio, SurfaceType } from './audio';
import { SURVIVAL_BALANCE } from './balance';
import {
  BERRY_REGROW_HOURS,
  formatRegrowRemaining,
  getTotalGameHours,
  getTreeFellStickCount,
  isBerryBushType,
  rollSurfaceBoulderDrop,
  shouldBerryRegrow,
} from './bushes';
import { ForestPhysics } from './physics';
import { getGraphicsProfile } from './graphicsProfiles';
import { PostProcessingPipeline } from './postprocessing';
import {
  addItemToSlots,
  assignHotbarSlot,
  canAffordCosts,
  canAffordRecipe,
  canFitRecipeResult,
  cleanupHotbar,
  countItemInSlots,
  countUsedSlots,
  createEmptyHotbar,
  createEmptySlots,
  deriveLegacyInventory,
  findSlotByUid,
  getAvailableSpaceForItem,
  moveOrMergeSlot,
  removeFromSlotIndex,
  removeItemFromSlots,
  splitSlotStack,
} from './inventory';
import { EndlessBerryNode, EndlessTreeRecord } from './endlessWorld';
import {
  MultiplayerCallbacks,
  MultiplayerChatMessage,
  MultiplayerClient,
  RemotePlayerState,
} from './multiplayerClient';
import {
  applyPreviewTint,
  CampfireVisual,
  createArrowProjectileMesh,
  createBranchPickupMesh,
  createCampfireMesh,
  createDroppedItemCrateMesh,
  createFirstPersonAxe,
  createFirstPersonSpear,
  createFirstPersonTorch,
  createPlayerCharacterMesh,
  createShelterMesh,
  PlayerAvatarVisual,
} from './models';
import {
  ActiveCarvedTree,
  createActiveCarvedTree,
  createBlueprintStructureMesh,
  createFlyingPlaneMesh,
  createHeavyLogMesh,
  createHeldItemViewModels,
  createTreeStumpMesh,
  disposeActiveCarvedTree,
  getAirplaneCabinFloorY,
  getTreeCutRingTexture,
  pushPointOutsideCrashHull,
  updateActiveCarvedTreeNotch,
} from './advancedModels';
import {
  clearSavedGame,
  hasMpSavedGame,
  hasSavedGame,
  listMpSaveSlots,
  loadGameFromStorage,
  loadMpGameFromStorage,
  loadMpSaveSlot,
  loadSaveSlot,
  loadSettingsFromStorage,
  saveGameToSlot,
  saveGameToStorage,
  saveMpGameToSlot,
  saveMpGameToStorage,
  saveSettingsToStorage,
} from './storage';
import {
  DEFAULT_WORLD_SEED,
  distanceToRiverChannel,
  generateRandomSeed,
  getCrashSite,
  getSeaDirectionDeg,
  getTerrainHeight,
  getTerrainSlope,
  getTrailInfluence,
  getWaterDepth,
  getWorldSeed,
  isInActualWater,
  isInAnyDeepWaterBody,
  isInLake,
  isInSea,
  isInSwamp,
  isInTarn,
  setWorldSeed,
  TARN_WATERFALL_X,
  TARN_WATERFALL_Z,
  WATERFALL_X,
  WATERFALL_Z,
} from './terrain';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  ActiveWeather,
  ARMOR_DEFS,
  ArmorSlotId,
  BLUEPRINTS,
  CameraMode,
  computeArmorDefense,
  COOKABLE_ITEMS,
  CraftableId,
  createEmptyArmorState,
  CutsceneState,
  DroppedWorldItem,
  EquippedArmorState,
  EquippedTool,
  GamePhase,
  GameStatsSummary,
  GraphicsQuality,
  HOTBAR_SIZE,
  HudSnapshot,
  INITIAL_OBJECTIVES,
  INITIAL_SUMMARY,
  InteractionPrompt,
  INVENTORY_CAPACITY,
  Inventory,
  InventorySlot,
  ITEM_DEFS,
  ItemId,
  LAKE_CENTER_X,
  LAKE_CENTER_Z,
  MapMarker,
  MapMarkerCategory,
  MultiplayerHudState,
  normalizeResourceToItem,
  ObjectiveProgress,
  PerfMetricsSnapshot,
  PlacedStructure,
  PlacementState,
  RECIPES,
  RemotePlayerTag,
  SaveData,
  Settings,
  StructureType,
  SurvivalStats,
  ToastMessage,
  WATER_LEVEL,
  WORLD_LOCATIONS,
  WORLD_PLAY_RADIUS,
} from './types';
import { AnimalLootDrop, canFeedAnimal, createWildlifeSystem, WildlifeSystem } from './wildlife';
import { BuiltWorld, buildForestWorld, CrashLootNode, CylinderCollider, ResourceNode, TreeRecord } from './worldBuilder';
import {
  createWheatFarmSystem,
  formatMinutesRemaining,
  getSecondsUntilDry,
  isPlotWatered,
  WheatFarmSystem,
} from './farming';
import { createWorldContentSystem, WorldContentSystem } from './worldContent';
import {
  evaluateActiveObjective,
  INITIAL_OBJECTIVE_STATS,
  ObjectiveStats,
} from './objectives';
import {
  CAVE_ENTRANCES,
  CaveEntrance,
  CaveId,
  CaveSystem,
  CAVE_FLOOR_Y,
  clampToCaveWalkable,
  computeCaveEntryTransfer,
  computeCaveExitTransfer,
  getCaveFloorYAt,
  getSurfaceCaveRampFloorY,
  raycastCaveWallDist,
} from './caveSystem';
import {
  createCanonicalItemModel,
  ITEMS_WITH_CANONICAL_MODEL,
} from './itemModels';

const PLAYER_EYE_HEIGHT = 1.72;
const PLAYER_CROUCH_EYE_HEIGHT = 1.16;
const PLAYER_RADIUS = 0.45;
const WALK_SPEED = 5.4;
const CROUCH_SPEED = 2.85;
const SPRINT_SPEED = 8.8;
const JUMP_SPEED = 7.4;
const GRAVITY = 19.5;
const INTERACT_RANGE = 2.85;
const DROPPED_INTERACT_RANGE = 3.85;
const THIRD_PERSON_DIST = 4.7;
// ~83 seconds per in-game hour (~33 minutes for a full 24h cycle at 1.0x speed)
const BASE_HOURS_PER_SEC = 0.012;

const _boneEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _boneQuat = new THREE.Quaternion();
const _boneParentInv = new THREE.Quaternion();

interface ThirdPersonGripSpec {
  pos: [number, number, number];
  rot: [number, number, number];
  scale: number;
  armX: number;
  armY?: number;
  armZ: number;
  foreX: number;
  foreY?: number;
  foreZ?: number;
}

const THIRD_PERSON_GRIPS: Record<NonNullable<EquippedTool>, ThirdPersonGripSpec> = {
  // Compensate for the bent forearm tilt (armX + foreX) so tools sit upright/forward inside palmAnchor (+X=left, +Y=up, +Z=forward).
  axe: { pos: [0, 0.01, 0.02], rot: [1.02, Math.PI, 0.0], scale: 0.94, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.64, foreY: 0.06 },
  iron_axe: { pos: [0, 0.01, 0.02], rot: [1.02, Math.PI, 0.0], scale: 0.94, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.64, foreY: 0.06 },
  pickaxe: { pos: [0, 0.01, 0.02], rot: [1.02, Math.PI, 0.0], scale: 0.94, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.64, foreY: 0.06 },
  bow: { pos: [0, 0.02, 0.03], rot: [0.25, Math.PI * 0.5, 0], scale: 0.92, armX: -0.78, armY: 0.14, armZ: 0.34, foreX: -0.72 },
  arrows: { pos: [0, 0.01, 0.03], rot: [1.45, 0, 0], scale: 0.92, armX: -0.44, armY: -0.08, armZ: 0.42, foreX: -0.84 },
  spear: { pos: [0, -0.02, 0.03], rot: [1.85, 0, 0], scale: 0.9, armX: -0.34, armY: -0.04, armZ: 0.42, foreX: -0.68 },
  torch: { pos: [0, 0.06, 0.03], rot: [1.46, 0, 0], scale: 0.9, armX: -0.68, armY: -0.08, armZ: 0.36, foreX: -0.82 },
  lighter: { pos: [0, 0.02, 0.04], rot: [1.42, Math.PI, 0], scale: 1.0, armX: -0.5, armY: -0.1, armZ: 0.36, foreX: -0.92 },
  flint_steel: { pos: [0, 0.01, 0.035], rot: [1.24, 0.4, 0], scale: 0.95, armX: -0.52, armY: -0.08, armZ: 0.38, foreX: -0.9 },
  // Fishing rod geometry curves along local -Z, so rotate Y by PI to cast forward (+Z) instead of behind the player!
  fishing_rod: { pos: [0, 0.02, 0.03], rot: [-1.02, Math.PI, 0], scale: 0.94, armX: -0.44, armY: -0.04, armZ: 0.42, foreX: -0.58 },
  water: { pos: [0, 0.02, 0.035], rot: [1.28, 0, 0], scale: 0.88, armX: -0.46, armY: -0.08, armZ: 0.4, foreX: -0.86 },
  berries: { pos: [0, 0.01, 0.035], rot: [1.2, 0, 0], scale: 0.95, armX: -0.44, armY: -0.08, armZ: 0.4, foreX: -0.88 },
  blueberries: { pos: [0, 0.01, 0.035], rot: [1.2, 0, 0], scale: 0.95, armX: -0.44, armY: -0.08, armZ: 0.4, foreX: -0.88 },
  blackberries: { pos: [0, 0.01, 0.035], rot: [1.2, 0, 0], scale: 0.95, armX: -0.44, armY: -0.08, armZ: 0.4, foreX: -0.88 },
  mushrooms: { pos: [0, 0.01, 0.035], rot: [1.2, 0, 0], scale: 0.96, armX: -0.44, armY: -0.08, armZ: 0.4, foreX: -0.86 },
  herbs: { pos: [0, 0.01, 0.03], rot: [1.12, 0, 0], scale: 0.92, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.75 },
  raw_meat: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.92, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  cooked_meat: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.92, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  packaged_food: { pos: [0, 0.02, 0.04], rot: [1.18, 0, 0], scale: 0.84, armX: -0.46, armY: -0.08, armZ: 0.4, foreX: -0.86 },
  raw_fish: { pos: [0, 0, 0.04], rot: [1.05, Math.PI * 0.5, 0], scale: 0.95, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  cooked_fish: { pos: [0, 0, 0.04], rot: [1.05, Math.PI * 0.5, 0], scale: 0.95, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  bandage: { pos: [0, 0.01, 0.035], rot: [1.18, 0.4, 0], scale: 0.92, armX: -0.46, armY: -0.08, armZ: 0.4, foreX: -0.88 },
  healing_salve: { pos: [0, 0.01, 0.04], rot: [1.18, 0, 0], scale: 0.88, armX: -0.46, armY: -0.08, armZ: 0.4, foreX: -0.88 },
  medicine: { pos: [0, 0.01, 0.04], rot: [1.18, 0, 0], scale: 0.84, armX: -0.46, armY: -0.08, armZ: 0.4, foreX: -0.88 },
  logs: { pos: [0.06, 0.04, 0.08], rot: [1.38, Math.PI * 0.14, 0], scale: 0.94, armX: -0.34, armY: -0.12, armZ: 0.42, foreX: -1.04 },
  sticks: { pos: [0, 0.02, 0.025], rot: [1.05, 0, 0], scale: 0.92, armX: -0.3, armY: -0.04, armZ: 0.42, foreX: -0.64 },
  stone: { pos: [0, 0.005, 0.035], rot: [0.95, 0.2, 0], scale: 0.92, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.62 },
  flint: { pos: [0, 0.005, 0.035], rot: [0.95, 0.2, 0], scale: 0.92, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.62 },
  fiber: { pos: [0, 0.01, 0.03], rot: [1.05, 0, 0], scale: 0.92, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.62 },
  iron_ore: { pos: [0, 0.005, 0.035], rot: [0.95, 0.2, 0], scale: 0.92, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.62 },
  feathers: { pos: [0, 0.01, 0.03], rot: [1.05, 0, 0], scale: 0.92, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.62 },
  pine_resin: { pos: [0, 0.01, 0.035], rot: [1.15, 0, 0], scale: 0.92, armX: -0.34, armY: -0.06, armZ: 0.42, foreX: -0.72 },
  animal_hide: { pos: [0, 0.01, 0.035], rot: [1.12, 0.2, 0], scale: 0.92, armX: -0.34, armY: -0.06, armZ: 0.42, foreX: -0.72 },
  bone: { pos: [0, 0.01, 0.03], rot: [1.22, 0, 0], scale: 0.92, armX: -0.32, armY: -0.05, armZ: 0.42, foreX: -0.7 },
  bone_armor: { pos: [0, 0.01, 0.035], rot: [1.18, 0, 0], scale: 0.9, armX: -0.34, armY: -0.06, armZ: 0.42, foreX: -0.72 },
  wheat: { pos: [0, 0.01, 0.03], rot: [1.12, 0, 0], scale: 0.92, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.75 },
  wheat_seeds: { pos: [0, 0.01, 0.035], rot: [1.18, 0, 0], scale: 0.88, armX: -0.4, armY: -0.06, armZ: 0.42, foreX: -0.8 },
  hoe: { pos: [0, 0.01, 0.02], rot: [1.02, Math.PI, 0], scale: 0.94, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.64, foreY: 0.06 },
  iron_hoe: { pos: [0, 0.01, 0.02], rot: [1.02, Math.PI, 0], scale: 0.94, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.64, foreY: 0.06 },
  watering_can: { pos: [0, 0.02, 0.04], rot: [1.2, 0, 0], scale: 0.88, armX: -0.44, armY: -0.06, armZ: 0.4, foreX: -0.82 },
  flour: { pos: [0, 0.01, 0.035], rot: [1.18, 0, 0], scale: 0.88, armX: -0.42, armY: -0.06, armZ: 0.4, foreX: -0.82 },
  bread: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.92, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  milk_bucket: { pos: [0, 0.02, 0.04], rot: [1.24, 0, 0], scale: 0.88, armX: -0.44, armY: -0.06, armZ: 0.4, foreX: -0.82 },
  cheese: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.9, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  butter: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.9, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  wool: { pos: [0, 0.01, 0.035], rot: [1.12, 0, 0], scale: 0.9, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.75 },
  cloth: { pos: [0, 0.01, 0.035], rot: [1.12, 0, 0], scale: 0.9, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.75 },
  warm_coat: { pos: [0, 0.01, 0.035], rot: [1.18, 0, 0], scale: 0.9, armX: -0.34, armY: -0.06, armZ: 0.42, foreX: -0.72 },
  raw_beef: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.92, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  cooked_beef: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.92, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  raw_mutton: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.92, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  cooked_mutton: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.92, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  apple: { pos: [0, 0.01, 0.035], rot: [1.2, 0, 0], scale: 0.92, armX: -0.44, armY: -0.08, armZ: 0.4, foreX: -0.88 },
  apple_pie: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.92, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  soup_stew: { pos: [0, 0.02, 0.04], rot: [1.24, 0, 0], scale: 0.88, armX: -0.44, armY: -0.06, armZ: 0.4, foreX: -0.82 },
  rope: { pos: [0, 0.01, 0.03], rot: [1.12, 0, 0], scale: 0.9, armX: -0.34, armY: -0.05, armZ: 0.42, foreX: -0.7 },
  compass: { pos: [0, 0.01, 0.035], rot: [1.28, 0, 0], scale: 0.88, armX: -0.48, armY: -0.08, armZ: 0.4, foreX: -0.86 },
  spyglass: { pos: [0, 0.02, 0.04], rot: [1.45, 0, 0], scale: 0.92, armX: -0.52, armY: -0.08, armZ: 0.38, foreX: -0.88 },
  hay_bale: { pos: [0.02, 0.02, 0.05], rot: [1.18, 0, 0], scale: 0.82, armX: -0.36, armY: -0.08, armZ: 0.42, foreX: -0.82 },
  raw_venison: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.92, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  cooked_venison: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.92, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  raw_rabbit: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.9, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  cooked_rabbit: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.9, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  raw_wolf_meat: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.92, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  cooked_wolf_meat: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.92, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  raw_bear_meat: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.96, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  cooked_bear_meat: { pos: [0, 0.01, 0.038], rot: [1.15, 0, 0], scale: 0.96, armX: -0.42, armY: -0.06, armZ: 0.42, foreX: -0.82 },
  gold_ore: { pos: [0, 0.005, 0.035], rot: [0.95, 0.2, 0], scale: 0.92, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.62 },
  iron_ingot: { pos: [0, 0.01, 0.035], rot: [1.1, 0.35, 0], scale: 0.92, armX: -0.34, armY: -0.05, armZ: 0.42, foreX: -0.7 },
  gold_ingot: { pos: [0, 0.01, 0.035], rot: [1.1, 0.35, 0], scale: 0.92, armX: -0.34, armY: -0.05, armZ: 0.42, foreX: -0.7 },
  iron_pickaxe: { pos: [0, 0.01, 0.02], rot: [1.02, Math.PI, 0], scale: 0.96, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.64, foreY: 0.06 },
  gold_axe: { pos: [0, 0.01, 0.02], rot: [1.02, Math.PI, 0], scale: 0.96, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.64, foreY: 0.06 },
  gold_pickaxe: { pos: [0, 0.01, 0.02], rot: [1.02, Math.PI, 0], scale: 0.96, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.64, foreY: 0.06 },
  gold_hoe: { pos: [0, 0.01, 0.02], rot: [1.02, Math.PI, 0], scale: 0.96, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.64, foreY: 0.06 },
  leather_helmet: { pos: [0, 0.01, 0.038], rot: [1.18, 0, 0], scale: 0.9, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.74 },
  leather_chestplate: { pos: [0, 0.01, 0.038], rot: [1.18, 0, 0], scale: 0.9, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.74 },
  leather_leggings: { pos: [0, 0.01, 0.038], rot: [1.18, 0, 0], scale: 0.9, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.74 },
  leather_boots: { pos: [0, 0.01, 0.038], rot: [1.18, 0, 0], scale: 0.9, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.74 },
  iron_helmet: { pos: [0, 0.01, 0.038], rot: [1.18, 0, 0], scale: 0.9, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.74 },
  iron_chestplate: { pos: [0, 0.01, 0.038], rot: [1.18, 0, 0], scale: 0.9, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.74 },
  iron_leggings: { pos: [0, 0.01, 0.038], rot: [1.18, 0, 0], scale: 0.9, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.74 },
  iron_boots: { pos: [0, 0.01, 0.038], rot: [1.18, 0, 0], scale: 0.9, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.74 },
  gold_helmet: { pos: [0, 0.01, 0.038], rot: [1.18, 0, 0], scale: 0.9, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.74 },
  gold_chestplate: { pos: [0, 0.01, 0.038], rot: [1.18, 0, 0], scale: 0.9, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.74 },
  gold_leggings: { pos: [0, 0.01, 0.038], rot: [1.18, 0, 0], scale: 0.9, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.74 },
  gold_boots: { pos: [0, 0.01, 0.038], rot: [1.18, 0, 0], scale: 0.9, armX: -0.36, armY: -0.06, armZ: 0.42, foreX: -0.74 },
  cannibal_arm: { pos: [0, 0.01, 0.035], rot: [1.15, 0.2, 0], scale: 0.92, armX: -0.38, armY: -0.06, armZ: 0.42, foreX: -0.78 },
  cooked_cannibal_arm: { pos: [0, 0.01, 0.035], rot: [1.15, 0.2, 0], scale: 0.92, armX: -0.38, armY: -0.06, armZ: 0.42, foreX: -0.78 },
  cannibal_leg: { pos: [0, 0.01, 0.035], rot: [1.15, 0.2, 0], scale: 0.92, armX: -0.38, armY: -0.06, armZ: 0.42, foreX: -0.78 },
  cooked_cannibal_leg: { pos: [0, 0.01, 0.035], rot: [1.15, 0.2, 0], scale: 0.92, armX: -0.38, armY: -0.06, armZ: 0.42, foreX: -0.78 },
  cannibal_skull: { pos: [0, 0.02, 0.04], rot: [1.1, 0, 0], scale: 0.9, armX: -0.44, armY: -0.06, armZ: 0.4, foreX: -0.82 },
  skull_club: { pos: [0, 0.01, 0.02], rot: [1.02, Math.PI, 0], scale: 0.96, armX: -0.28, armY: -0.04, armZ: 0.42, foreX: -0.64, foreY: 0.06 },
  spirit_charm: { pos: [0, 0.02, 0.04], rot: [1.22, 0, 0], scale: 0.88, armX: -0.48, armY: -0.08, armZ: 0.4, foreX: -0.86 },
  lightning_wand: { pos: [0, 0.02, 0.025], rot: [1.08, 0, 0], scale: 0.98, armX: -0.36, armY: -0.04, armZ: 0.4, foreX: -0.72 },
  fire_staff: { pos: [0, 0.02, 0.025], rot: [1.08, 0, 0], scale: 0.98, armX: -0.36, armY: -0.04, armZ: 0.4, foreX: -0.72 },
  turtle_shell: { pos: [0, 0.01, 0.04], rot: [1.15, 0, 0], scale: 0.88, armX: -0.4, armY: -0.06, armZ: 0.42, foreX: -0.8 },
};

interface SplashBurst {
  group: THREE.Group;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  dropMat: THREE.MeshBasicMaterial;
  drops: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3 }>;
  age: number;
  life: number;
}

interface RemotePlayerRuntime {
  state: RemotePlayerState;
  rig: RealisticPlayerRig | null;
  handAttach: THREE.Group | null;
  heldItems: Partial<Record<NonNullable<EquippedTool>, THREE.Group>>;
  torchObj: { group: THREE.Group; light: THREE.PointLight; flame: THREE.Mesh } | null;
  lighterObj: { group: THREE.Group; flame: THREE.Mesh; light: THREE.PointLight } | null;
  pos: THREE.Vector3;
  yaw: number;
  walkPhase: number;
  swingTimer: number;
  lastAnimYaw: number;
  turnVel: number;
}

type HudListener = (snapshot: HudSnapshot) => void;

interface PlacedStructureRuntime extends PlacedStructure {
  group: THREE.Group;
  campfire?: CampfireVisual;
  lit: boolean;
  fuel: number;
  open?: boolean;
}

interface DroppedItemRuntime extends DroppedWorldItem {
  group: THREE.Group;
  proxy: THREE.Mesh;
}

type ChoppableTree = TreeRecord | EndlessTreeRecord;

interface FallingTreeRuntime {
  id: string;
  group: THREE.Group;
  fallDirX: number;
  fallDirZ: number;
  angle: number;
  angVel: number;
  targetAngle: number;
  height: number;
  x: number;
  y: number;
  z: number;
  bounced: boolean;
  settleTimer: number;
  usePhysics: boolean;
}

const CUTSCENE_DURATION = 11.2;

const WEATHER_SEQUENCE: ActiveWeather[] = [
  'sunny',
  'cloudy',
  'wind',
  'fog',
  'rain',
  'thunderstorm',
];

// Pre-allocated math helpers for zero GC in render loop
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _rayDir = new THREE.Vector3();
const _eyeOrigin = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _colorC = new THREE.Color();

export class ForestGameEngine {
  private container: HTMLElement;
  private onHudUpdate: HudListener;

  private isSoftwareGl = false;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private world!: BuiltWorld;
  private wildlife!: WildlifeSystem;
  private farmSystem!: WheatFarmSystem;
  private worldContent!: WorldContentSystem;
  private caveSystem!: CaveSystem;
  private audio = new ForestAudio();
  private assetManager = new ForestAssetManager();
  private physics = new ForestPhysics();
  private postFx: PostProcessingPipeline | null = null;
  private heroProps: HeroGLTFProps | null = null;
  private mixamoSet: MixamoClipSet | null = null;
  private activeMixamoAction: THREE.AnimationAction | null = null;
  private fallingTreeSeq = 0;

  private sunLight!: THREE.DirectionalLight;
  private moonLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private lightningLight!: THREE.DirectionalLight;
  private fog!: THREE.FogExp2;

  // First-person viewmodels & Third-person avatar
  private axeViewModel: THREE.Group | null = null;
  private spearViewModel: THREE.Group | null = null;
  private torchViewModel: { group: THREE.Group; light: THREE.PointLight; flame: THREE.Mesh } | null = null;
  private heldModels: ReturnType<typeof createHeldItemViewModels> | null = null;
  private fpCanonicalModels = new Map<ItemId, THREE.Group>();
  private avatar: PlayerAvatarVisual | null = null;
  private realisticPlayerRig: RealisticPlayerRig | null = null;
  private survivorHandAttach: THREE.Group | null = null;
  private survivorHeldItems: Partial<Record<NonNullable<EquippedTool>, THREE.Group>> = {};
  private survivorTorchObj: { group: THREE.Group; light: THREE.PointLight; flame: THREE.Mesh } | null = null;
  private survivorLighterObj: { group: THREE.Group; flame: THREE.Mesh; light: THREE.PointLight } | null = null;
  private survivorSparksObj: THREE.Points | null = null;
  private splashBursts: SplashBurst[] = [];
  private animTurnVel = 0;
  private lastAnimYaw = 0;
  private landSquashTimer = 0;
  private collectAnimTimer = 0;
  private crouching = false;
  private currentEyeHeight = PLAYER_EYE_HEIGHT;
  private prevGrounded = true;
  private preLandVelY = 0;
  private breathTimer = 0;
  private mouseDownTime = 0;
  private mouseDownX = 0;
  private mouseDownY = 0;
  private dragMoved = false;
  // Shared multi-phase swing animation & attack lock (PC + mobile, 1st + 3rd person)
  private swingState: 'idle' | 'windup' | 'swing' | 'followthrough' | 'recover' = 'idle';
  private swingMode: 'none' | 'chop' | 'mine' | 'defense' = 'none';
  private swingElapsed = 0;
  private swingDuration: number = SURVIVAL_BALANCE.chopSwing.duration;
  private swingImpactDone = false;
  private swingWhooshPlayed = false;
  private swingTargetTreeId: string | null = null;
  private swingTargetRock: CylinderCollider | null = null;
  private swingSlotIdx = -1;
  private swingRecoil = 0;
  private useAnimTimer = 0;
  private useAnimKind: 'none' | 'eat' | 'drink' | 'heal' | 'ignite' | 'strike' | 'bow' = 'none';
  private promptWorldPos: THREE.Vector3 | null = null;
  private minedRockCounts = new Map<string, number>();
  private flyingArrows: Array<{
    mesh: THREE.Group;
    vel: THREE.Vector3;
    stuck: boolean;
    life: number;
  }> = [];
  private playerFireballs: Array<{
    mesh: THREE.Group;
    vel: THREE.Vector3;
    life: number;
    inCave: boolean;
  }> = [];

  // Airplane crash cutscene
  private flyingPlane: ReturnType<typeof createFlyingPlaneMesh> | null = null;
  private introCompleted = false;
  private cutsceneTime = 0;
  private cutsceneAlarmCooldown = 0;
  private cutsceneImpactPlayed = false;
  private crashRevealedInCutscene = false;
  private cutsceneApproachAngle = 0.72;
  private cutsceneVoiceStage = 0;
  private cutsceneState: CutsceneState = { active: false, progress: 0, caption: '', blackout: 0 };

  // Dynamic falling trees, stumps, real carved open-air V-notch active trees & wood splinter bursts
  private fallingTrees: FallingTreeRuntime[] = [];
  private treeStumps: THREE.Group[] = [];
  private treeCutMarks = new Map<string, ActiveCarvedTree>();
  private chopBursts: Array<{
    group: THREE.Group;
    particles: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; rot: THREE.Vector3 }>;
    sawdust?: THREE.Points;
    sawdustVel?: Float32Array;
    age: number;
    life: number;
  }> = [];
  private bloodBursts: Array<{
    group: THREE.Group;
    drops: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3 }>;
    mist?: THREE.Points;
    mistVel?: Float32Array;
    age: number;
    life: number;
  }> = [];
  private collectedCrashLootIds = new Set<string>();

  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsedTime = 0;
  private hudEmitAccum = 0;
  private menuOrbitAngle = 0.55;
  private footstepAccum = 0;

  // Shared reusable burst assets & performance telemetry (zero per-swing/per-splash leaks)
  private chopSplinterGeo: THREE.BufferGeometry | null = null;
  private chopSapMat: THREE.MeshStandardMaterial | null = null;
  private chopHeartMat: THREE.MeshStandardMaterial | null = null;
  private chopBarkMat: THREE.MeshStandardMaterial | null = null;
  private bloodDropGeo: THREE.BufferGeometry | null = null;
  private bloodDarkMat: THREE.MeshStandardMaterial | null = null;
  private bloodBrightMat: THREE.MeshStandardMaterial | null = null;
  private splashRingGeo: THREE.BufferGeometry | null = null;
  private splashDropGeo: THREE.BufferGeometry | null = null;
  private _fishTipVec = new THREE.Vector3();
  private shadowFrameCounter = 0;
  private perfAccum = 0;
  private perfFrames = 0;
  private perfWorstMs = 0;
  private lastPerfSnapshot: PerfMetricsSnapshot | undefined = undefined;
  private interactRayCounter = 0;
  private discoveryCounter = 0;
  private rockCandidates: CylinderCollider[] = [];
  private treeCandidates: ChoppableTree[] = [];

  // Game state
  private phase: GamePhase = 'menu';
  private stats: SurvivalStats = { health: 100, hunger: 100, thirst: 100, armor: 0, stamina: 100, oxygen: 100 };
  private slots: (InventorySlot | null)[] = createEmptySlots();
  private hotbar: (string | null)[] = createEmptyHotbar();
  private activeHotbarIdx = 0;
  private equippedTool: EquippedTool = null;
  private objectives: ObjectiveProgress = { ...INITIAL_OBJECTIVES };
  private summary: GameStatsSummary = { ...INITIAL_SUMMARY };
  private settings: Settings = loadSettingsFromStorage();
  private day = 1;
  private timeOfDay = 9.0;
  private victoryAcknowledged = false;
  private respawnBedPos: { x: number; y: number; z: number; yaw: number } | null = null;
  private toast: ToastMessage | null = null;
  private toastTimer = 0;
  private toastSeq = 0;
  private webglError: string | null = null;
  private hurtFlash = 0;

  // Discovery tracking
  private discoveredLocationIds = new Set<string>(['starting_glade']);
  private currentRegionName = 'Starting Glade';

  // Dynamic 6-state weather state
  private activeWeather: ActiveWeather = 'sunny';
  private weatherIdx = 0;
  // Weather phases last 20–35 real minutes (occasionally up to ~40 min) so rain never dominates spawn
  private weatherCycleTimer = 1200 + Math.random() * 900;
  private rainIntensity = 0;
  private fogIntensity = 0.16;
  private cloudIntensity = 0.38;
  private windIntensity = 0.2;
  private lightningFlash = 0;
  private lightningCooldown = 9;
  private simTimeSec = 0;
  private objectiveIndex = 0;
  private objectiveStats: ObjectiveStats = { ...INITIAL_OBJECTIVE_STATS };
  private spyglassActive = false;
  private livestockToastCooldown = 0;
  private objectiveCheckAccum = 0;
  private armorSlots: EquippedArmorState = createEmptyArmorState();
  private inCave = false;
  private activeCaveId: CaveId = 'deer';
  private activeCaveEntrance: CaveEntrance = CAVE_ENTRANCES[0];
  private caveTransitionCooldown = 0;
  private wandCooldown = 0;
  private nearCaveEntrance: string | null = null;
  private hdriEnvIntensity = 0.42;
  private mapMarkers: MapMarker[] = [];
  private cachedChunkColliders: CylinderCollider[] = [];
  private chunkColliderTimer = 0;
  private combinedWildlifeColliders: CylinderCollider[] = [];

  // Player physics & switchable camera
  private playerPos = new THREE.Vector3(0, 0, 2.5);
  private spawnPos = new THREE.Vector3(0, 0, 2.5);
  private velocityY = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private yaw = 0.08;
  private pitch = -0.05;
  private headBobPhase = 0;
  private currentFov = 70;
  private currentCamDist = 0;
  private inShallowWater = false;
  private isSwimming = false;
  private isUnderwater = false;
  private wasInWater = false;
  private swimStrokeAccum = 0;
  private staminaExhausted = false;
  private drownGaspTimer = 0;
  private ridingBoatId: string | null = null;
  private boatSpeed = 0;
  private boatWakeAccum = 0;
  private fishingState: 'idle' | 'casting' | 'waiting' | 'bite' = 'idle';
  private fishingTimer = 0;
  private fishingTargetPos = new THREE.Vector3();
  private fishingBobber: THREE.Mesh | null = null;
  private fishingLine: THREE.Line | null = null;
  private isMoving = false;

  // Input state
  private keys = new Set<string>();
  private pointerLocked = false;
  private dragLooking = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprint = false;
  private touchJumpQueued = false;

  // Interaction & Placement
  private raycaster = new THREE.Raycaster();
  private prompt: InteractionPrompt | null = null;
  private targetNode: ResourceNode | null = null;
  private targetEndlessBerry: EndlessBerryNode | null = null;
  private targetCrashLoot: CrashLootNode | null = null;
  private targetDropped: DroppedItemRuntime | null = null;
  private targetTreeId: string | null = null;
  private targetRock: CylinderCollider | null = null;
  private targetShelter: PlacedStructureRuntime | null = null;
  private targetCampfire: PlacedStructureRuntime | null = null;
  private targetCookCampfire = false;
  private targetWorkbench: PlacedStructureRuntime | null = null;
  private targetBoat: PlacedStructureRuntime | null = null;
  private targetFarmTileId: string | null = null;
  private targetAppleNodeId: string | null = null;
  private targetWellLandmark = false;
  private targetLivestockSpecies: 'sheep' | 'cow' | null = null;
  private targetFeedAnimalSpecies: string | null = null;
  private targetDoorStruct: PlacedStructureRuntime | null = null;
  private targetUtilityStruct: PlacedStructureRuntime | null = null;
  private cookingPanelMode: 'campfire' | 'furnace' | null = null;
  private activeCookingFire: PlacedStructureRuntime | null = null;
  private utilityCooldowns = new Map<string, number>();

  private droppedItems: DroppedItemRuntime[] = [];
  private droppedTargets: THREE.Object3D[] = [];
  private droppedSeq = 0;

  private placementType: StructureType | null = null;
  private placementFromInventoryItem = false;
  private placementRotation = 0;
  private placementValid = false;
  private placementReason: string | undefined;
  private placementPreview: THREE.Group | null = null;
  private placementPos = new THREE.Vector3();
  private placedStructures: PlacedStructureRuntime[] = [];
  private structureSeq = 0;

  private nearestFireDist = 999;
  private nearShelter = false;

  // Multiplayer state
  private multiplayer: MultiplayerClient | null = null;
  private remotePlayers = new Map<string, RemotePlayerRuntime>();
  private mpPlayerNames: string[] = [];
  private mpChat: MultiplayerChatMessage[] = [];
  private mpError: string | null = null;
  private mpTimeSyncAccum = 0;
  private mpPlayerName = 'Survivor';
  private mpTagList: RemotePlayerTag[] = [];

  // Bound event listeners
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onPointerLockChangeBound: () => void;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onMouseDownBound: (e: MouseEvent) => void;
  private onMouseUpBound: (e: MouseEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;
  private onGestureUnlockBound: () => void;

  private panelOpen = false;
  private onShortcutPanel?: (tab: 'inventory' | 'crafting' | 'building' | 'pause' | 'chat' | 'map') => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: HudListener,
    onShortcutPanel?: (tab: 'inventory' | 'crafting' | 'building' | 'pause' | 'chat' | 'map') => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onShortcutPanel = onShortcutPanel;

    this.onResizeBound = this.handleResize.bind(this);
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onPointerLockChangeBound = this.handlePointerLockChange.bind(this);
    this.onMouseMoveBound = this.handleMouseMove.bind(this);
    this.onMouseDownBound = this.handleMouseDown.bind(this);
    this.onMouseUpBound = this.handleMouseUp.bind(this);
    this.onWheelBound = this.handleWheel.bind(this);
    this.onContextMenuBound = (e: MouseEvent) => {
      if (this.phase === 'playing' && this.placementType) {
        e.preventDefault();
      }
    };
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.webglError = 'Graphics context paused. Attempting to restore...';
      this.emitHud();
    };
    this.onContextRestoredBound = () => {
      this.webglError = null;
      this.emitHud();
    };

    this.onGestureUnlockBound = () => {
      this.audio.unlock();
    };

    this.currentCamDist = this.settings.cameraMode === 'third' ? THIRD_PERSON_DIST : 0;
    this.applyAudioSettings();
    this.initScene();
    this.bindEvents();
    this.initMultiplayerClient();
    this.emitHud();
    this.startLoop();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.webglError = 'WebGL is unavailable in this browser or device.';
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight,
    );

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xbdcec0, 0.0082);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0xbdcec0);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = this.hdriEnvIntensity;
    pmrem.dispose();

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(70, width / Math.max(1, height), 0.05, 480);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Lighting rig: high-contrast warm Sun key + cool Moon key + richer cool-sky/deep-moss Hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0x9ec4e8, 0x222c1a, 0.62);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0cc, 3.1);
    this.sunLight.position.set(55, 68, 35);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const d = 46;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.moonLight = new THREE.DirectionalLight(0x7c9bc4, 0.18);
    this.moonLight.position.set(-45, 50, -35);
    this.scene.add(this.moonLight);

    this.lightningLight = new THREE.DirectionalLight(0xd4e6ff, 0);
    this.lightningLight.position.set(0, 90, 20);
    this.scene.add(this.lightningLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(Math.min(8, maxAniso));
    this.world = buildForestWorld(this.textures);
    this.scene.add(this.world.group);

    // Living wilderness wildlife AI (Deer, Rabbits, Wolves, Bears, Sheep, Cows)
    this.wildlife = createWildlifeSystem(this.world.cylColliders, this.textures);
    this.scene.add(this.wildlife.group);

    // Random 4x4 wheat farms (with 20-min watering interval) & homestead landmarks / apple orchards
    this.farmSystem = createWheatFarmSystem(getWorldSeed());
    this.scene.add(this.farmSystem.group);
    this.worldContent = createWorldContentSystem(this.textures, getWorldSeed());
    this.scene.add(this.worldContent.group);

    // Underground cave system (entrances, ore veins, mystic cannibals, Storm Oracle boss & lightning bolts)
    this.caveSystem = new CaveSystem(this.scene, this.textures);

    // First-person viewmodels
    this.axeViewModel = createFirstPersonAxe(this.textures);
    this.axeViewModel.position.set(0.34, -0.29, -0.45);
    this.axeViewModel.rotation.set(0.22, -0.25, 0.18);
    this.axeViewModel.scale.setScalar(1.06);
    this.axeViewModel.visible = false;
    this.camera.add(this.axeViewModel);

    this.spearViewModel = createFirstPersonSpear(this.textures);
    this.spearViewModel.position.set(0.4, -0.32, -0.45);
    this.spearViewModel.rotation.set(1.15, -0.15, 0.05);
    this.spearViewModel.visible = false;
    this.camera.add(this.spearViewModel);

    this.torchViewModel = createFirstPersonTorch(this.textures);
    this.torchViewModel.group.position.set(0.36, -0.3, -0.5);
    this.torchViewModel.group.rotation.set(0.16, -0.16, 0.12);
    this.torchViewModel.group.visible = false;
    this.camera.add(this.torchViewModel.group);

    this.heldModels = createHeldItemViewModels(this.textures);
    const hm = this.heldModels;
    hm.ironAxe.position.set(0.34, -0.29, -0.45);
    hm.ironAxe.rotation.set(0.22, -0.25, 0.18);
    hm.ironAxe.scale.setScalar(1.06);
    hm.pickaxe.position.set(0.34, -0.29, -0.45);
    hm.pickaxe.rotation.set(0.22, -0.25, 0.18);
    hm.pickaxe.scale.setScalar(1.06);
    hm.bow.group.position.set(-0.24, -0.14, -0.46);
    hm.bow.group.rotation.set(0.06, 0.22, -0.12);
    hm.arrows.position.set(0.3, -0.28, -0.46);
    hm.lighter.group.position.set(0.3, -0.24, -0.42);
    hm.lighter.group.rotation.set(-0.08, -0.2, 0.06);
    hm.flintSteel.group.position.set(0.28, -0.28, -0.44);
    hm.fishingRod.group.position.set(0.38, -0.34, -0.52);
    hm.rawFish.position.set(0.32, -0.3, -0.46);
    hm.cookedFish.position.set(0.32, -0.3, -0.46);
    hm.rawMeat.position.set(0.3, -0.28, -0.44);
    hm.cookedMeat.position.set(0.3, -0.28, -0.44);
    hm.berries.position.set(0.3, -0.28, -0.42);
    hm.blueberries.position.set(0.3, -0.28, -0.42);
    hm.blackberries.position.set(0.3, -0.28, -0.42);
    hm.mushrooms.position.set(0.3, -0.28, -0.44);
    hm.herbs.position.set(0.3, -0.28, -0.44);
    hm.water.position.set(0.32, -0.28, -0.45);
    hm.bandage.position.set(0.3, -0.28, -0.44);
    hm.healingSalve.position.set(0.3, -0.28, -0.44);
    hm.medicine.position.set(0.3, -0.28, -0.46);
    hm.packagedFood.position.set(0.3, -0.28, -0.45);
    hm.logs.position.set(0.24, -0.36, -0.55);
    hm.logs.rotation.set(0.2, 0.45, -0.15);
    hm.sticks.position.set(0.32, -0.32, -0.48);
    hm.stone.position.set(0.32, -0.3, -0.45);
    hm.flint.position.set(0.32, -0.3, -0.44);
    hm.fiber.position.set(0.3, -0.3, -0.44);
    hm.ironOre.position.set(0.32, -0.3, -0.45);
    hm.feathers.position.set(0.3, -0.29, -0.44);
    hm.pineResin.position.set(0.3, -0.28, -0.44);
    hm.animalHide.position.set(0.3, -0.29, -0.45);
    hm.bone.position.set(0.3, -0.29, -0.45);
    hm.boneArmor.position.set(0.3, -0.29, -0.45);
    for (const g of [
      hm.ironAxe,
      hm.pickaxe,
      hm.bow.group,
      hm.arrows,
      hm.lighter.group,
      hm.flintSteel.group,
      hm.fishingRod.group,
      hm.rawFish,
      hm.cookedFish,
      hm.rawMeat,
      hm.cookedMeat,
      hm.berries,
      hm.blueberries,
      hm.blackberries,
      hm.mushrooms,
      hm.herbs,
      hm.water,
      hm.bandage,
      hm.healingSalve,
      hm.medicine,
      hm.packagedFood,
      hm.logs,
      hm.sticks,
      hm.stone,
      hm.flint,
      hm.fiber,
      hm.ironOre,
      hm.feathers,
      hm.pineResin,
      hm.animalHide,
      hm.bone,
      hm.boneArmor,
    ]) {
      g.visible = false;
      this.camera.add(g);
    }

    // Shared canonical 3D first-person viewmodels for every drop, meat, ore, ingot, cannibal part, armor piece, iron/gold tool & lightning wand
    const handMappedHandled = new Set<ItemId>([
      'iron_axe', 'pickaxe', 'bow', 'arrows', 'lighter', 'flint_steel', 'fishing_rod',
      'raw_fish', 'cooked_fish', 'raw_meat', 'cooked_meat', 'berries', 'blueberries',
      'blackberries', 'mushrooms', 'herbs', 'water', 'bandage', 'healing_salve', 'medicine',
      'packaged_food', 'logs', 'sticks', 'stone', 'flint', 'fiber', 'iron_ore', 'feathers',
      'pine_resin', 'animal_hide', 'bone', 'bone_armor',
    ]);
    for (const itemId of ITEMS_WITH_CANONICAL_MODEL) {
      if (handMappedHandled.has(itemId)) continue;
      const model = createCanonicalItemModel(itemId);
      const isLongTool =
        itemId === 'iron_pickaxe' ||
        itemId === 'gold_axe' ||
        itemId === 'gold_pickaxe' ||
        itemId === 'gold_hoe' ||
        itemId === 'skull_club' ||
        itemId === 'lightning_wand' ||
        itemId === 'fire_staff';
      if (isLongTool) {
        model.position.set(0.32, -0.34, -0.46);
        model.rotation.set(0.24, itemId === 'lightning_wand' || itemId === 'fire_staff' ? -0.15 : -0.35, 0.14);
        model.scale.setScalar(itemId === 'lightning_wand' || itemId === 'fire_staff' ? 1.05 : 1.08);
      } else {
        model.position.set(0.3, -0.29, -0.44);
        model.rotation.set(0.18, -0.45, 0.08);
        model.scale.setScalar(1.05);
      }
      model.visible = false;
      this.camera.add(model);
      this.fpCanonicalModels.set(itemId, model);
    }

    // Flying airplane used only during the New Game crash cutscene
    this.flyingPlane = createFlyingPlaneMesh();
    this.flyingPlane.group.visible = false;
    this.scene.add(this.flyingPlane.group);

    // Third-person player character avatar
    this.avatar = createPlayerCharacterMesh(this.textures);
    this.avatar.group.visible = false;
    this.scene.add(this.avatar.group);

    this.playerPos.set(0, getTerrainHeight(0, 2.5), 2.5);
    this.spawnPos.copy(this.playerPos);

    this.applyGraphicsQuality(this.settings.graphicsQuality);
    this.updateDayNightLighting(0);

    // Three.js Postprocessing pipeline (bloom, optional DOF, AO-inspired grading, FXAA)
    if (!this.isSoftwareGl) {
      this.postFx = new PostProcessingPipeline(this.renderer, this.scene, this.camera, width, height);
      this.postFx.configure(
        this.settings.graphicsQuality,
        this.settings.postProcessing ?? true,
        this.settings.depthOfField ?? false,
        this.isSoftwareGl,
      );
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyGraphicsQuality(this.settings.graphicsQuality);
    this.audio.setVoiceEnabled(this.settings.voiceNarration ?? true);

    // Non-blocking async toolkit upgrades: Poly Haven CC0 HDRI, 1k PBR textures, GLTF hero props, Rapier WASM & optional Mixamo animations
    void this.initToolkitSystemsAsync(maxAniso);
  }

  private async initToolkitSystemsAsync(maxAniso: number): Promise<void> {
    const seed = getWorldSeed();
    const crash = getCrashSite();

    // 1. Rapier3D physics world (async WASM init, graceful kinematic fallback until ready)
    this.physics.registerStaticBoxes(this.world.crashPhysicsBoxes);
    void this.physics.init(getTerrainHeight);

    // 2. Poly Haven CC0 forest HDRI lighting environment
    if (!this.isSoftwareGl) {
      void this.assetManager.loadForestHDRI(this.renderer).then((envTex) => {
        if (envTex && !this.disposed && this.scene) {
          this.scene.environment = envTex;
          this.hdriEnvIntensity = 0.56;
          if (!this.inCave) {
            this.scene.environmentIntensity = this.hdriEnvIntensity;
          }
        }
      });
    }

    // 3. Poly Haven CC0 1k PBR texture upgrade (patches live bark, ground, cliff rock textures in-place)
    void this.assetManager.upgradeTexturesWithRealPBR(this.textures, this.settings.graphicsQuality);

    // 4. Poly Haven CC0 instanced GLTF hero boulders & fallen deadwood logs
    void this.assetManager
      .populateHeroGLTFProps(
        this.world.group,
        seed,
        crash,
        getTerrainHeight,
        this.world.cylColliders,
        this.settings.graphicsQuality,
        maxAniso,
      )
      .then((props) => {
        if (!this.disposed && props) {
          this.heroProps = props;
          const profile = getGraphicsProfile(this.settings.graphicsQuality);
          if (props.boulders) props.boulders.castShadow = profile.heroCastShadow;
          if (props.deadwood) props.deadwood.castShadow = profile.heroCastShadow;
          if (props.ferns) props.ferns.castShadow = false;
        }
      });

    // 5. Realistic human survivor model (`survivor.glb` + sculpted backpack) with rest-pose skeletal animation
    void this.assetManager.loadRealisticPlayerModel().then((rig) => {
      if (this.disposed || !rig || !this.scene) return;
      this.realisticPlayerRig = rig;
      rig.root.visible = false;
      if (rig.boneArmorGroup) {
        rig.boneArmorGroup.visible = (this.stats.armor ?? 0) > 0;
      }
      this.scene.add(rig.root);
      const mount = this.buildSurvivorHandMount(rig);
      this.survivorHandAttach = mount.handAttach;
      this.survivorHeldItems = mount.heldItems;
      this.survivorTorchObj = mount.torchObj;
      this.survivorLighterObj = mount.lighterObj;
      this.survivorSparksObj = mount.sparksObj;
      if (this.avatar) {
        this.avatar.group.visible = false;
      }
      this.syncHeldToolsVisibility();
    });

    // 6. Optional custom Mixamo humanoid GLB animation hook (zero 404s when disabled in ASSET_MANIFEST.json)
    if (this.avatar) {
      void this.assetManager.tryLoadMixamoAnimations(this.avatar.group).then((clipSet) => {
        if (!this.disposed && clipSet) {
          this.mixamoSet = clipSet;
          if (clipSet.actions.idle) {
            clipSet.actions.idle.play();
            this.activeMixamoAction = clipSet.actions.idle;
          }
        }
      });
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    window.addEventListener('mousemove', this.onMouseMoveBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('wheel', this.onWheelBound, { passive: true });
    window.addEventListener('contextmenu', this.onContextMenuBound);
    window.addEventListener('pointerdown', this.onGestureUnlockBound, { passive: true, capture: true });
    window.addEventListener('touchstart', this.onGestureUnlockBound, { passive: true, capture: true });

    if (this.renderer?.domElement) {
      this.renderer.domElement.addEventListener('mousedown', this.onMouseDownBound);
      this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
      this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);
    }
  }

  private handleResize(): void {
    if (!this.renderer || !this.camera) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.postFx?.setSize(w, h);
  }

  private handlePointerLockChange(): void {
    this.pointerLocked = document.pointerLockElement === this.renderer?.domElement;
    if (this.pointerLocked) {
      this.dragLooking = false;
    }
    this.emitHud();
  }

  private handleMouseDown(e: MouseEvent): void {
    if (this.phase !== 'playing' || this.panelOpen) return;
    this.audio.unlock();

    if (this.placementType) {
      if (e.button === 0) {
        this.confirmPlacement();
        return;
      }
      if (e.button === 2) {
        this.cancelPlacement();
        return;
      }
    }

    // Left click uses currently held hotbar item (or breaks nearby bush empty-handed)
    if (this.pointerLocked && e.button === 0) {
      if (this.getActiveHotbarSlot()) {
        this.useActiveHotbarItem();
      } else {
        this.tryBreakNearbyBush();
      }
      return;
    }

    if (!this.pointerLocked && e.button === 0) {
      this.mouseDownTime = performance.now();
      this.mouseDownX = e.clientX;
      this.mouseDownY = e.clientY;
      this.dragMoved = false;
      try {
        const lockPromise = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
        if (lockPromise && typeof lockPromise.catch === 'function') {
          lockPromise.catch(() => {
            this.dragLooking = true;
          });
        }
      } catch {
        this.dragLooking = true;
      }
      this.dragLooking = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    const wasDragLooking = this.dragLooking;
    this.dragLooking = false;
    // Allow short non-pointer-locked left-click (common inside iframes or laptops) to chop/use active item!
    if (
      wasDragLooking &&
      !this.pointerLocked &&
      this.phase === 'playing' &&
      !this.panelOpen &&
      !this.placementType &&
      e.button === 0 &&
      !this.dragMoved &&
      performance.now() - this.mouseDownTime < 360
    ) {
      if (this.getActiveHotbarSlot()) {
        this.useActiveHotbarItem();
      } else {
        this.tryBreakNearbyBush();
      }
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (this.phase !== 'playing' || this.panelOpen) return;
    const sens = 0.0022 * this.settings.mouseSensitivity;
    const ySign = this.settings.invertY ? -1 : 1;

    if (this.pointerLocked) {
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens * ySign, -1.35, 1.35);
    } else if (this.dragLooking) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (Math.hypot(e.clientX - this.mouseDownX, e.clientY - this.mouseDownY) > 6) {
        this.dragMoved = true;
      }
      this.yaw -= dx * sens * 1.35;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * 1.35 * ySign, -1.35, 1.35);
    }
  }

  private handleWheel(e: WheelEvent): void {
    if (this.phase !== 'playing' || !this.placementType) return;
    this.placementRotation += e.deltaY > 0 ? Math.PI / 12 : -Math.PI / 12;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;

    if (code === 'Tab' || code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        e.preventDefault();
      }
    }

    if (this.phase === 'cutscene') {
      if (code === 'Space' || code === 'Escape' || code === 'Enter') {
        e.preventDefault();
        this.skipCutscene();
      }
      return;
    }

    if (this.phase === 'menu' || this.phase === 'gameover') return;

    if (code === 'Tab') {
      this.onShortcutPanel?.('inventory');
      return;
    }
    if (code === 'KeyC') {
      this.onShortcutPanel?.('crafting');
      return;
    }
    if (code === 'KeyB') {
      this.onShortcutPanel?.('building');
      return;
    }
    if (code === 'KeyM') {
      this.onShortcutPanel?.('map');
      return;
    }
    if (code === 'Escape') {
      if (this.placementType && !this.panelOpen) {
        this.cancelPlacement();
        return;
      }
      this.onShortcutPanel?.('pause');
      return;
    }

    if (code === 'F3' && this.settings.devMode) {
      e.preventDefault();
      this.updateSettings({ showPerfOverlay: !this.settings.showPerfOverlay });
      return;
    }

    if (this.phase !== 'playing' || this.panelOpen) return;

    this.keys.add(code);
    this.audio.unlock();

    if (code === 'KeyV') {
      this.toggleCameraMode();
    } else if (code === 'KeyT' && this.multiplayer?.isConnected()) {
      e.preventDefault();
      this.onShortcutPanel?.('chat');
    } else if (code === 'ControlLeft' || code === 'KeyZ') {
      if (!this.isSwimming && !this.ridingBoatId) {
        this.crouching = !this.crouching;
        this.emitHud();
      }
    } else if (code === 'KeyE') {
      if (this.placementType) {
        this.confirmPlacement();
      } else {
        this.triggerInteract();
      }
    } else if (code === 'KeyF') {
      this.useActiveHotbarItem();
    } else if (code === 'KeyR' && this.placementType) {
      this.rotatePreview();
    } else if (code === 'KeyQ' && this.placementType) {
      this.cancelPlacement();
    } else if (code === 'Digit1') {
      this.selectHotbarSlot(0);
    } else if (code === 'Digit2') {
      this.selectHotbarSlot(1);
    } else if (code === 'Digit3') {
      this.selectHotbarSlot(2);
    } else if (code === 'Digit4') {
      this.selectHotbarSlot(3);
    } else if (code === 'Digit5') {
      this.selectHotbarSlot(4);
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  // ---------------------------------------------------------------------------
  // Public API called by React UI & Mobile controls
  // ---------------------------------------------------------------------------
  public getSettings(): Settings {
    return { ...this.settings };
  }

  private applyAudioSettings(): void {
    this.audio.setChannelVolumes({
      master: this.settings.masterVolume,
      ambience: this.settings.ambienceVolume ?? 0.75,
      sfx: this.settings.sfxVolume ?? 0.85,
      wildlife: this.settings.wildlifeVolume ?? 0.7,
      music: this.settings.musicVolume ?? 0.35,
      muted: this.settings.muted,
    });
  }

  public updateSettings(partial: Partial<Settings>): void {
    this.settings = { ...this.settings, ...partial };
    saveSettingsToStorage(this.settings);
    this.applyAudioSettings();
    if (partial.voiceNarration !== undefined) {
      this.audio.setVoiceEnabled(this.settings.voiceNarration ?? true);
    }
    if (
      partial.graphicsQuality ||
      partial.postProcessing !== undefined ||
      partial.depthOfField !== undefined ||
      partial.resolutionScale !== undefined ||
      partial.shadowsEnabled !== undefined ||
      partial.vegetationDetail !== undefined ||
      partial.viewDistance !== undefined ||
      partial.textureQuality !== undefined
    ) {
      this.applyGraphicsQuality(this.settings.graphicsQuality);
    }
    if (partial.weatherMode && partial.weatherMode !== 'auto') {
      this.activeWeather = partial.weatherMode;
    }
    this.emitHud();
  }

  public async importVoiceLine(cueId: string, file: File): Promise<boolean> {
    const ok = await this.audio.importVoiceAudio(cueId, file);
    if (ok) {
      this.showToast(`Voice line imported for "${cueId}".`, 'success');
    } else {
      this.showToast('Could not decode audio file. Use WAV, MP3, or OGG.', 'warning');
    }
    return ok;
  }

  public toggleCameraMode(): void {
    const next: CameraMode = this.settings.cameraMode === 'first' ? 'third' : 'first';
    this.settings.cameraMode = next;
    saveSettingsToStorage(this.settings);
    this.showToast(next === 'third' ? 'Third-person camera (V)' : 'First-person camera (V)', 'info');
    this.emitHud();
  }

  private applyGraphicsQuality(quality: GraphicsQuality): void {
    if (!this.renderer || !this.world) return;

    const profile = getGraphicsProfile(quality);
    const resScale = Math.max(0.65, Math.min(1.25, this.settings.resolutionScale ?? 1.0));
    const targetDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, profile.pixelRatioCap) * resScale;
    this.renderer.setPixelRatio(Math.max(0.65, Math.min(2.25, targetDpr)));

    const enableShadows = !this.isSoftwareGl && profile.shadowEnabled && (this.settings.shadowsEnabled ?? true);
    this.renderer.shadowMap.enabled = enableShadows;
    this.sunLight.castShadow = enableShadows;
    const frustumR = profile.shadowFrustumRadius;
    if (this.sunLight.shadow.camera.right !== frustumR) {
      this.sunLight.shadow.camera.left = -frustumR;
      this.sunLight.shadow.camera.right = frustumR;
      this.sunLight.shadow.camera.top = frustumR;
      this.sunLight.shadow.camera.bottom = -frustumR;
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }
    if (enableShadows) {
      const sz = profile.shadowMapSize;
      if (this.sunLight.shadow.mapSize.x !== sz) {
        this.sunLight.shadow.mapSize.set(sz, sz);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    }

    const veg = this.settings.vegetationDetail ?? (quality === 'high' ? 'high' : quality === 'medium' ? 'medium' : 'low');
    const vegMul = veg === 'ultra' ? 1.0 : veg === 'high' ? 0.88 : veg === 'medium' ? 0.62 : 0.34;
    const density = Math.max(0.28, Math.min(1.0, vegMul * (quality === 'low' ? Math.min(1, profile.coreVegMultiplier / 0.36) : 1)));
    this.world.fernMesh.count = Math.max(40, Math.floor(this.world.fernTotal * density));
    this.world.grassMesh.count = Math.max(120, Math.floor(this.world.grassTotal * density));
    this.world.shrubMesh.count = Math.max(30, Math.floor(this.world.shrubTotal * density));

    const viewDist = this.settings.viewDistance ?? (quality === 'low' ? 'near' : quality === 'medium' ? 'medium' : 'far');
    const baseFar = viewDist === 'far' ? 460 : viewDist === 'medium' ? 320 : 210;
    this.camera.far = Math.min(baseFar, profile.cameraFar);
    this.camera.updateProjectionMatrix();

    const texQ = this.settings.textureQuality ?? (quality === 'low' ? 'low' : quality === 'medium' ? 'medium' : 'high');
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const desiredAniso = texQ === 'high' ? 8 : texQ === 'medium' ? 4 : 1;
    const aniso = Math.min(profile.anisotropyCap, desiredAniso, maxAniso);
    const terrainMap = this.world.terrainMat.map;
    if (terrainMap && terrainMap.anisotropy !== aniso) {
      terrainMap.anisotropy = aniso;
      terrainMap.needsUpdate = true;
    }

    // Apply unified LOD, shadow radius, undergrowth radius, and unload radii to endless world chunks
    this.world.endlessWorld.setProfile(profile);
    this.world.endlessWorld.updateAround(this.playerPos.x, this.playerPos.z, profile.chunkBuildBudgetPerFrame);

    // Push unified shader detail level to all four water bodies
    const wu = this.world.waterUniforms;
    wu.lake.uDetail.value = profile.waterDetailLevel;
    wu.sea.uDetail.value = profile.waterDetailLevel;
    wu.swamp.uDetail.value = profile.waterDetailLevel;
    wu.stream.uDetail.value = profile.waterDetailLevel;

    // Scale ambient leaf and firefly draw ranges immediately
    const leafTotal = (this.world.leaves.geometry.attributes.position as THREE.BufferAttribute).count;
    this.world.leaves.geometry.setDrawRange(0, Math.max(12, Math.floor(leafTotal * profile.leafBudgetMul)));
    const ffTotal = (this.world.fireflies.geometry.attributes.position as THREE.BufferAttribute).count;
    this.world.fireflies.geometry.setDrawRange(0, Math.max(12, Math.floor(ffTotal * profile.fireflyBudgetMul)));

    this.world.godRaysGroup.visible = profile.godRaysEnabled;
    for (const m of this.world.valleyMist) {
      m.visible = profile.valleyMistEnabled;
    }
    if (this.heroProps) {
      this.heroProps.group.visible = quality !== 'low' && veg !== 'low';
      if (this.heroProps.boulders) this.heroProps.boulders.castShadow = enableShadows && profile.heroCastShadow;
      if (this.heroProps.deadwood) this.heroProps.deadwood.castShadow = enableShadows && profile.heroCastShadow;
      if (this.heroProps.ferns) this.heroProps.ferns.castShadow = false;
    }
    this.postFx?.configure(
      quality,
      profile.postFxEnabled && (this.settings.postProcessing ?? true),
      quality === 'high' && (this.settings.depthOfField ?? false),
      this.isSoftwareGl,
    );
    this.shadowFrameCounter = 0;
    this.renderer.shadowMap.needsUpdate = true;
  }

  public setTimeOfDay(hours: number): void {
    this.timeOfDay = ((hours % 24) + 24) % 24;
    this.updateDayNightLighting(0);
    this.emitHud();
  }

  public setPanelOpen(open: boolean): void {
    this.panelOpen = open;
    if (open) {
      this.keys.clear();
      this.dragLooking = false;
      this.exitPointerLock();
    }
  }

  private setCrashWreckageVisible(visible: boolean): void {
    this.world.crashSiteGroup.visible = visible;
    for (const cl of this.world.crashLootNodes) {
      cl.mesh.visible = visible && !cl.collected;
    }
  }

  private getCrashWakePose(): { x: number; y: number; z: number; yaw: number; pitch: number } {
    const crash = getCrashSite();
    const wx = crash.x + 15.5;
    const wz = crash.z + 0.5;
    const wy = getTerrainHeight(wx, wz);
    const yaw = Math.atan2(-(crash.x - 1.0 - wx), -(crash.z + 0.5 - wz));
    return { x: wx, y: wy, z: wz, yaw, pitch: 0.03 };
  }

  private rebuildWorldForSeed(seed: number, explicitCrashX?: number, explicitCrashZ?: number): void {
    setWorldSeed(seed, explicitCrashX, explicitCrashZ);
    if (this.scene && this.world) {
      this.world.endlessWorld.clearAll();
      this.scene.remove(this.world.group);
    }
    if (this.scene && this.wildlife) {
      this.scene.remove(this.wildlife.group);
    }
    // Clear placed structures / dropped items from previous world instance
    for (const s of this.placedStructures) this.scene?.remove(s.group);
    this.placedStructures = [];
    for (const d of this.droppedItems) this.scene?.remove(d.group);
    this.droppedItems = [];

    this.physics.clearDynamicBodies();
    this.physics.rebuildTerrain(getTerrainHeight);
    this.heroProps = null;

    this.world = buildForestWorld(this.textures, getWorldSeed());
    this.physics.registerStaticBoxes(this.world.crashPhysicsBoxes);
    this.scene?.add(this.world.group);
    this.wildlife = createWildlifeSystem(this.world.cylColliders, this.textures);
    this.scene?.add(this.wildlife.group);
    this.farmSystem?.resetAll(getWorldSeed());
    this.worldContent?.resetAll(getWorldSeed());
    this.applyGraphicsQuality(this.settings.graphicsQuality);

    if (this.renderer) {
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      void this.assetManager
        .populateHeroGLTFProps(
          this.world.group,
          getWorldSeed(),
          getCrashSite(),
          getTerrainHeight,
          this.world.cylColliders,
          this.settings.graphicsQuality,
          maxAniso,
        )
        .then((props) => {
          if (!this.disposed && props) {
            this.heroProps = props;
          }
        });
    }
  }

  private beginFreshCrashWorld(clearSingleplayerSave: boolean): void {
    this.audio.unlock();
    if (clearSingleplayerSave) {
      clearSavedGame();
    }

    // Generate a brand-new random world seed & crash location every New Game!
    const newSeed = generateRandomSeed();
    this.rebuildWorldForSeed(newSeed);
    this.cutsceneApproachAngle = ((newSeed % 360) * Math.PI) / 180;

    this.resetWorldState();
    this.panelOpen = false;
    this.day = 1;
    this.timeOfDay = 9.0;
    this.victoryAcknowledged = false;
    this.respawnBedPos = null;
    this.isSwimming = false;
    this.isUnderwater = false;
    this.wasInWater = false;
    this.staminaExhausted = false;
    this.ridingBoatId = null;
    this.boatSpeed = 0;
    this.cancelFishing();
    this.stats = { health: 92, hunger: 90, thirst: 90, armor: 0, stamina: 100, oxygen: 100 };
    this.slots = createEmptySlots();
    this.hotbar = createEmptyHotbar();
    // Player wakes empty-handed outside the torn fuselage and must enter the airplane cabin to find the Survival Axe & supplies!
    this.activeHotbarIdx = 0;
    this.syncEquippedFromHotbar();
    this.introCompleted = false;
    this.collectedCrashLootIds = new Set();
    this.discoveredLocationIds = new Set(['airplane_wreckage']);
    this.currentRegionName = 'Crash Site';
    this.objectives = { ...INITIAL_OBJECTIVES };
    this.summary = { ...INITIAL_SUMMARY };
    this.objectiveIndex = 0;
    this.objectiveStats = { ...INITIAL_OBJECTIVE_STATS };
    this.simTimeSec = 0;
    this.weatherIdx = 0;
    this.activeWeather = WEATHER_SEQUENCE[0];
    this.weatherCycleTimer = 1200 + Math.random() * 900;
    this.spyglassActive = false;
    this.armorSlots = createEmptyArmorState();
    this.mapMarkers = [];
    this.inCave = false;
    this.activeCaveId = 'deer';
    this.caveSystem?.setActiveCaveVisible(false);
    this.caveSystem?.clearSurfaceCannibals();
    this.caveSystem?.setBossDefeated(false);
    this.caveSystem?.applyHarvestedOreIds([]);
    if (this.world?.group) this.world.group.visible = true;

    // Keep the crashed plane & loot completely hidden until the cutscene crashes & blacks out!
    this.setCrashWreckageVisible(false);
    this.crashRevealedInCutscene = false;

    const wake = this.getCrashWakePose();
    this.playerPos.set(wake.x, wake.y, wake.z);
    this.spawnPos.copy(this.playerPos);
    this.velocityY = 0;
    this.grounded = true;
    this.yaw = wake.yaw;
    this.pitch = wake.pitch;
    this.hurtFlash = 0;
    this.cancelPlacement();
    this.syncHeldToolsVisibility();

    // Warm endless chunks immediately under the crash site & approach corridor
    const crash = getCrashSite();
    this.world.endlessWorld.warmAround(crash.x, crash.z, 2);

    // Start the dramatic opening airplane crash cinematic (only for new games!)
    this.phase = 'cutscene';
    this.cutsceneTime = 0;
    this.cutsceneAlarmCooldown = 0;
    this.cutsceneImpactPlayed = false;
    this.cutsceneVoiceStage = 0;
    this.cutsceneState = { active: true, progress: 0, caption: 'Flight 409 — Northern Timber Route', blackout: 0 };
    if (this.flyingPlane) this.flyingPlane.group.visible = true;
    this.emitHud();
  }

  public startNewGame(): void {
    this.beginFreshCrashWorld(true);
  }

  public skipCutscene(): void {
    if (this.phase !== 'cutscene') return;
    if (this.flyingPlane) this.flyingPlane.group.visible = false;
    this.audio.stopVoice();
    this.audio.setPlaneEngine(false);
    this.introCompleted = true;
    this.crashRevealedInCutscene = true;
    this.setCrashWreckageVisible(true);
    this.phase = 'playing';
    this.cutsceneState = { active: false, progress: 1, caption: '', blackout: 0 };
    const wake = this.getCrashWakePose();
    this.playerPos.set(wake.x, wake.y, wake.z);
    this.yaw = wake.yaw;
    this.pitch = wake.pitch;
    this.world.endlessWorld.warmAround(wake.x, wake.z, 2);
    this.showToast('You survived! Search inside the torn airplane cabin for your Survival Axe and supplies.', 'info');
    this.emitHud();
  }

  public hasAnySave(): boolean {
    return hasSavedGame();
  }

  public loadGameFromSlot(slotId: string): boolean {
    const data = loadSaveSlot(slotId);
    if (!data) return false;
    return this.hydrateLoadedSave(data);
  }

  public continueGame(): boolean {
    const data = loadGameFromStorage();
    if (!data) return false;
    return this.hydrateLoadedSave(data);
  }

  private hydrateLoadedSave(data: SaveData): boolean {
    this.audio.unlock();

    const saveSeed = typeof data.worldSeed === 'number' ? data.worldSeed : DEFAULT_WORLD_SEED;
    const curCrash = getCrashSite();
    const targetCrashX = typeof data.crashX === 'number' ? data.crashX : curCrash.x;
    const targetCrashZ = typeof data.crashZ === 'number' ? data.crashZ : curCrash.z;
    if (this.world.worldSeed !== saveSeed || targetCrashX !== curCrash.x || targetCrashZ !== curCrash.z) {
      this.rebuildWorldForSeed(saveSeed, data.crashX, data.crashZ);
    }

    this.resetWorldState();
    this.ridingBoatId = null;
    this.isSwimming = false;
    this.isUnderwater = false;
    this.cancelFishing();

    this.day = data.day || 1;
    this.timeOfDay = typeof data.timeOfDay === 'number' ? data.timeOfDay : 9.0;
    this.stats = {
      ...data.stats,
      armor: data.stats.armor ?? 0,
      stamina: data.stats.stamina ?? 100,
      oxygen: data.stats.oxygen ?? 100,
    };
    this.slots = data.slots ? data.slots.map((s) => (s ? { ...s } : null)) : createEmptySlots();
    this.hotbar = cleanupHotbar(data.hotbar || createEmptyHotbar(), this.slots);
    this.activeHotbarIdx = typeof data.activeHotbarIdx === 'number' ? data.activeHotbarIdx : 0;
    this.introCompleted = true;
    this.collectedCrashLootIds = new Set(data.collectedCrashLootIds || []);
    this.discoveredLocationIds = new Set(data.discoveredLocationIds || ['starting_glade']);
    this.objectives = { ...INITIAL_OBJECTIVES, ...(data.objectives || {}) };
    this.summary = { ...INITIAL_SUMMARY, ...(data.summary || {}) };
    this.objectiveIndex = typeof data.objectiveIndex === 'number' ? data.objectiveIndex : 0;
    this.objectiveStats = { ...INITIAL_OBJECTIVE_STATS, ...(data.objectiveStats || {}) };
    this.simTimeSec = typeof data.simTimeSec === 'number' ? data.simTimeSec : 0;
    if (typeof data.weatherIdx === 'number') {
      this.weatherIdx = ((data.weatherIdx % WEATHER_SEQUENCE.length) + WEATHER_SEQUENCE.length) % WEATHER_SEQUENCE.length;
      this.activeWeather = WEATHER_SEQUENCE[this.weatherIdx];
      this.weatherCycleTimer = 1200 + Math.random() * 900;
    }
    this.armorSlots = data.armorSlots ? { ...createEmptyArmorState(), ...data.armorSlots } : createEmptyArmorState();
    this.stats.armor = computeArmorDefense(this.armorSlots);
    this.mapMarkers = Array.isArray(data.mapMarkers) ? data.mapMarkers.map((m) => ({ ...m })) : [];
    this.inCave = false;
    this.activeCaveId = 'deer';
    this.caveSystem?.setActiveCaveVisible(false);
    this.caveSystem?.clearSurfaceCannibals();
    this.caveSystem?.applyDefeatedCaveIds(data.defeatedCaves, data.bossDefeated);
    this.caveSystem?.applyHarvestedOreIds(data.harvestedCaveOreIds);
    if (this.world?.group) this.world.group.visible = true;
    this.farmSystem?.importSaves(data.farmTiles);
    this.spyglassActive = false;
    if (
      data.hasBedRespawn &&
      typeof data.respawnX === 'number' &&
      typeof data.respawnZ === 'number'
    ) {
      this.respawnBedPos = {
        x: data.respawnX,
        y: typeof data.respawnY === 'number' ? data.respawnY : getTerrainHeight(data.respawnX, data.respawnZ),
        z: data.respawnZ,
        yaw: data.yaw || 0,
      };
    } else {
      this.respawnBedPos = null;
    }
    if (data.settings) {
      this.updateSettings(data.settings);
    }

    // Restore collected airplane loot visibility & make wreckage visible
    for (const cl of this.world.crashLootNodes) {
      if (this.collectedCrashLootIds.has(cl.id)) {
        cl.collected = true;
        cl.mesh.visible = false;
      }
    }
    this.setCrashWreckageVisible(true);

    const safeX = Number.isFinite(data.playerX) ? data.playerX : 0;
    const safeZ = Number.isFinite(data.playerZ) ? data.playerZ : 0;
    const groundY = this.getSurfaceFloorY(safeX, safeZ);
    const safeY = Number.isFinite(data.playerY) ? Math.max(groundY, data.playerY) : groundY;
    this.playerPos.set(safeX, safeY, safeZ);
    const totalHours = this.getTotalGameHours();
    this.world.endlessWorld.setHarvestedTreeIds(data.harvestedTreeIds || []);
    this.world.endlessWorld.setHarvestedNodeIds(data.harvestedNodeIds || []);
    this.world.endlessWorld.setBrokenBushIds(data.brokenBushIds || []);
    this.world.endlessWorld.setPickedBerryRegrowMap(data.berryRegrowMap, totalHours);
    this.world.endlessWorld.warmAround(this.playerPos.x, this.playerPos.z, 2);
    this.yaw = Number.isFinite(data.yaw) ? data.yaw : 0;
    this.pitch = Number.isFinite(data.pitch) ? data.pitch : 0;
    this.velocityY = 0;
    this.grounded = true;
    this.currentCamDist = this.settings.cameraMode === 'third' ? THIRD_PERSON_DIST : 0;

    const harvestedNodes = new Set(data.harvestedNodeIds || []);
    const brokenBushes = new Set(data.brokenBushIds || []);
    const regrowMap = data.berryRegrowMap || {};
    for (const node of this.world.resourceNodes) {
      if (brokenBushes.has(node.id) || (harvestedNodes.has(node.id) && !node.berriesGroup)) {
        node.broken = true;
        node.harvested = true;
        node.regrowAtHours = undefined;
        node.mesh.visible = false;
        if (node.berriesGroup) node.berriesGroup.visible = false;
        this.world.cylColliders = this.world.cylColliders.filter((c) => c.id !== `${node.id}_col`);
      } else if (node.berriesGroup && typeof regrowMap[node.id] === 'number') {
        const regrowAt = regrowMap[node.id];
        if (regrowAt > totalHours) {
          node.harvested = true;
          node.broken = false;
          node.regrowAtHours = regrowAt;
          node.mesh.visible = true;
          node.berriesGroup.visible = false;
        }
      } else if (harvestedNodes.has(node.id) && node.berriesGroup) {
        node.harvested = true;
        node.regrowAtHours = totalHours + BERRY_REGROW_HOURS;
        node.mesh.visible = true;
        node.berriesGroup.visible = false;
      }
    }

    const harvestedTrees = new Set(data.harvestedTreeIds || []);
    for (const t of this.world.trees) {
      if (harvestedTrees.has(t.id)) {
        t.harvested = true;
        t.hp = 0;
        t.woodLeft = 0;
        this.hideInstancedTreeAndAddStump(t);
      }
    }
    for (const tid of harvestedTrees) {
      if (tid.startsWith('et_')) {
        const et = this.world.endlessWorld.findTreeById(tid);
        if (et) {
          this.hideInstancedTreeAndAddStump(et);
        }
      }
    }

    for (const s of data.structures || []) {
      this.spawnStructure(s.type, s.x, s.z, s.rotation, s.id, false, s.lit ?? false, s.fuel ?? 45);
    }

    for (const d of data.droppedItems || []) {
      this.spawnDroppedItem(d.itemId, d.qty, d.x, d.z, d.id, { durability: d.durability, fuel: d.fuel });
    }

    this.syncEquippedFromHotbar();
    this.phase = 'playing';
    this.panelOpen = false;
    this.showToast(`Resumed Day ${this.day}`, 'info');
    this.emitHud();
    return true;
  }

  public pauseGame(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.keys.clear();
      this.dragLooking = false;
      this.exitPointerLock();
      this.emitHud();
    }
  }

  public resumeGame(): void {
    if (this.phase === 'paused' || this.phase === 'victory') {
      if (this.phase === 'victory') {
        this.victoryAcknowledged = true;
      }
      this.phase = 'playing';
      this.panelOpen = false;
      this.audio.unlock();
      this.emitHud();
    }
  }

  public returnToMenu(): void {
    this.cancelPlacement();
    this.cancelFishing();
    this.audio.setPlaneEngine(false);
    this.audio.stopVoice();
    this.ridingBoatId = null;
    this.isSwimming = false;
    this.isUnderwater = false;
    this.exitPointerLock();
    this.keys.clear();
    this.panelOpen = false;
    this.phase = 'menu';
    this.emitHud();
  }

  public saveGame(showFeedback = true): boolean {
    return this.saveToSlot('slot_auto', 'Auto Save', showFeedback);
  }

  public saveToSlot(slotId = 'slot_1', label?: string, showFeedback = true): boolean {
    const harvestedNodeIds = Array.from(
      new Set([
        ...this.world.resourceNodes
          .filter((n) => (n.harvested && !n.berriesGroup) || n.broken)
          .map((n) => n.id),
        ...this.world.endlessWorld.getHarvestedNodeIds(),
      ]),
    );
    const brokenBushIds = Array.from(
      new Set([
        ...this.world.resourceNodes.filter((n) => n.broken).map((n) => n.id),
        ...this.world.endlessWorld.getBrokenBushIds(),
      ]),
    );
    const berryRegrowMap: Record<string, number> = {
      ...this.world.endlessWorld.getPickedBerryRegrowMap(),
    };
    for (const n of this.world.resourceNodes) {
      if (!n.broken && n.harvested && n.berriesGroup && typeof n.regrowAtHours === 'number') {
        berryRegrowMap[n.id] = n.regrowAtHours;
      }
    }
    const harvestedTreeIds = Array.from(
      new Set([
        ...this.world.trees.filter((t) => t.harvested).map((t) => t.id),
        ...this.world.endlessWorld.getHarvestedTreeIds(),
      ]),
    );
    const structures: PlacedStructure[] = this.placedStructures.map((s) => ({
      id: s.id,
      type: s.type,
      x: s.x,
      y: s.y,
      z: s.z,
      rotation: s.rotation,
      lit: s.lit,
      fuel: s.fuel,
    }));
    const droppedItems: DroppedWorldItem[] = this.droppedItems.map((d) => ({
      id: d.id,
      itemId: d.itemId,
      qty: d.qty,
      x: d.x,
      y: d.y,
      z: d.z,
      durability: d.durability,
      fuel: d.fuel,
    }));

    const legacyInv: Inventory = deriveLegacyInventory(this.slots);
    const activeCrash = getCrashSite();
    const payload: Omit<SaveData, 'version' | 'savedAt'> = {
      worldSeed: getWorldSeed(),
      crashX: activeCrash.x,
      crashZ: activeCrash.z,
      introCompleted: this.introCompleted,
      day: this.day,
      timeOfDay: this.timeOfDay,
      playerX: this.playerPos.x,
      playerY: this.playerPos.y,
      playerZ: this.playerPos.z,
      yaw: this.yaw,
      pitch: this.pitch,
      stats: { ...this.stats },
      inventory: legacyInv,
      slots: this.slots.map((s) => (s ? { ...s } : null)),
      hotbar: [...this.hotbar],
      activeHotbarIdx: this.activeHotbarIdx,
      equippedTool: this.equippedTool,
      droppedItems,
      discoveredLocationIds: Array.from(this.discoveredLocationIds),
      collectedCrashLootIds: Array.from(this.collectedCrashLootIds),
      cameraMode: this.settings.cameraMode,
      harvestedNodeIds,
      harvestedTreeIds,
      brokenBushIds,
      berryRegrowMap,
      structures,
      objectives: { ...this.objectives },
      summary: { ...this.summary },
      settings: { ...this.settings },
      hasBedRespawn: this.respawnBedPos !== null,
      respawnX: this.respawnBedPos?.x,
      respawnY: this.respawnBedPos?.y,
      respawnZ: this.respawnBedPos?.z,
      farmTiles: this.farmSystem?.exportSaves(),
      objectiveIndex: this.objectiveIndex,
      objectiveStats: { ...this.objectiveStats },
      weatherIdx: this.weatherIdx,
      simTimeSec: this.simTimeSec,
      armorSlots: { ...this.armorSlots },
      bossDefeated: this.caveSystem?.isBossDefeated() ?? false,
      defeatedCaves: this.caveSystem?.getDefeatedCaveIds() ?? [],
      harvestedCaveOreIds: this.caveSystem?.getHarvestedOreIds() ?? [],
      mapMarkers: this.mapMarkers.map((m) => ({ ...m })),
    };
    const isMp = Boolean(this.multiplayer?.isConnected());
    if (isMp) {
      payload.isMultiplayer = true;
      payload.mpRoomCode = this.multiplayer?.getRoomCode() ?? undefined;
      payload.mpPlayerName = this.mpPlayerName;
    }
    const ok = isMp
      ? slotId === 'slot_auto'
        ? saveMpGameToStorage(payload)
        : saveMpGameToSlot(payload, slotId, label)
      : slotId === 'slot_auto'
        ? saveGameToStorage(payload)
        : saveGameToSlot(payload, slotId, label);

    if (showFeedback) {
      this.showToast(
        ok
          ? label
            ? `Saved ${isMp ? 'multiplayer ' : ''}to ${label}.`
            : `${isMp ? 'Multiplayer game' : 'Game'} saved locally.`
          : 'Could not save game.',
        ok ? 'success' : 'warning',
      );
    }
    return ok;
  }

  public addMapMarker(x: number, z: number, label: string, category: MapMarkerCategory): void {
    const cleanLabel = label.trim().slice(0, 24) || 'Marker';
    const marker: MapMarker = {
      id: `pin_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      x: Math.round(x),
      z: Math.round(z),
      label: cleanLabel,
      category,
      createdAt: Date.now(),
    };
    this.mapMarkers = [...this.mapMarkers, marker];
    this.showToast(`Marked "${cleanLabel}" on map`, 'success');
    this.emitHud();
  }

  public removeMapMarker(id: string): void {
    const next = this.mapMarkers.filter((m) => m.id !== id);
    if (next.length === this.mapMarkers.length) return;
    this.mapMarkers = next;
    this.emitHud();
  }

  // ---------------------------------------------------------------------------
  // Hotbar & Equipped Hand Item API
  // ---------------------------------------------------------------------------
  public getActiveHotbarSlot(): InventorySlot | null {
    const uid = this.hotbar[this.activeHotbarIdx];
    const found = findSlotByUid(this.slots, uid);
    return found ? found.slot : null;
  }

  public selectHotbarSlot(idx: number): void {
    if (idx < 0 || idx >= HOTBAR_SIZE) return;
    this.activeHotbarIdx = idx;
    this.interactRayCounter = 0;
    this.syncEquippedFromHotbar();
    this.audio.playEquipTool();
    const slot = this.getActiveHotbarSlot();
    if (slot) {
      this.showToast(`Equipped ${ITEM_DEFS[slot.itemId].shortName}`, 'info');
    } else {
      this.showToast('Hands empty', 'info');
    }
    this.emitHud();
  }

  public assignSlotToHotbar(slotIdx: number, hotbarIdx: number): void {
    const slot = this.slots[slotIdx];
    if (!slot) return;
    const def = ITEM_DEFS[slot.itemId];
    if (!def.equippable) {
      this.showToast(`${def.shortName} cannot be equipped in hand.`, 'warning');
      return;
    }
    this.hotbar = assignHotbarSlot(this.hotbar, hotbarIdx, slot.uid);
    this.activeHotbarIdx = hotbarIdx;
    this.syncEquippedFromHotbar();
    this.showToast(`Assigned ${def.shortName} to slot ${hotbarIdx + 1}`, 'success');
    this.emitHud();
  }

  public swapHotbarSlots(fromIdx: number, toIdx: number): void {
    if (
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= HOTBAR_SIZE ||
      toIdx >= HOTBAR_SIZE ||
      fromIdx === toIdx
    ) {
      return;
    }
    const next = [...this.hotbar];
    const tmp = next[fromIdx];
    next[fromIdx] = next[toIdx];
    next[toIdx] = tmp;
    this.hotbar = next;
    this.syncEquippedFromHotbar();
    this.emitHud();
  }

  private autoAssignToEmptyHotbar(uid: string | null, itemId: ItemId): void {
    if (!uid || !ITEM_DEFS[itemId].equippable) return;
    if (this.hotbar.includes(uid)) return;
    const emptyIdx = this.hotbar.findIndex((h) => h === null);
    if (emptyIdx !== -1) {
      this.hotbar = assignHotbarSlot(this.hotbar, emptyIdx, uid);
    }
  }

  private syncEquippedFromHotbar(): void {
    this.hotbar = cleanupHotbar(this.hotbar, this.slots);
    const active = this.getActiveHotbarSlot();
    if (!active) {
      this.equippedTool = null;
    } else {
      const def = ITEM_DEFS[active.itemId];
      this.equippedTool = def.equippable ? (active.itemId as EquippedTool) : null;
    }
    this.syncHeldToolsVisibility();
  }

  public useActiveHotbarItem(): boolean {
    if (this.phase !== 'playing' || this.panelOpen) return false;
    this.interactRayCounter = 0;
    const uid = this.hotbar[this.activeHotbarIdx];
    const found = findSlotByUid(this.slots, uid);
    if (!found) return false;
    const { slot, idx } = found;
    const def = ITEM_DEFS[slot.itemId];

    // If looking at unlit campfire and holding ignition tool, ignite immediately!
    if (this.targetCampfire && !this.targetCampfire.lit) {
      if (slot.itemId === 'lighter' || slot.itemId === 'flint_steel') {
        this.tryIgniteCampfire(this.targetCampfire);
        return true;
      }
    }

    if (slot.itemId === 'axe' || slot.itemId === 'iron_axe' || slot.itemId === 'gold_axe') {
      if ((slot.durability ?? 100) <= 0) {
        this.showToast(`Your ${def.shortName} is broken! Craft a replacement.`, 'warning');
        return false;
      }
      if (!this.inCave && this.targetTreeId) {
        return this.chopTree(this.targetTreeId);
      }
      return this.performDefenseSwing();
    }

    if (slot.itemId === 'pickaxe' || slot.itemId === 'iron_pickaxe' || slot.itemId === 'gold_pickaxe') {
      if ((slot.durability ?? 100) <= 0) {
        this.showToast(`Your ${def.shortName} is broken! Craft a replacement.`, 'warning');
        return false;
      }
      if (!this.inCave && this.targetRock) {
        return this.mineRock(this.targetRock);
      }
      return this.performDefenseSwing();
    }

    if (slot.itemId === 'skull_club') {
      if ((slot.durability ?? 100) <= 0) {
        this.showToast('Your Skull Club is broken! Craft a new one.', 'warning');
        return false;
      }
      return this.performDefenseSwing();
    }

    if (slot.itemId === 'lightning_wand') {
      return this.fireLightningWand();
    }

    if (slot.itemId === 'fire_staff') {
      return this.fireFireStaff();
    }

    if (slot.itemId === 'spirit_charm') {
      this.stats.health = Math.min(100, this.stats.health + 45);
      this.stats.stamina = Math.min(100, (this.stats.stamina ?? 100) + 40);
      this.audio.playHeal();
      this.showToast('Spirit Charm surged! (+45 Health, +40 Stamina)', 'success');
      this.emitHud();
      return true;
    }

    if (slot.itemId in ARMOR_DEFS) {
      return this.equipArmorFromSlot(idx);
    }

    if (slot.itemId === 'bow') {
      if ((slot.durability ?? 100) <= 0) {
        this.showToast('Your bow is broken! Craft a new Hunting Bow.', 'warning');
        return false;
      }
      return this.fireBowArrow(idx);
    }

    if (slot.itemId === 'spear') {
      if ((slot.durability ?? 100) <= 0) {
        this.showToast('Your spear is broken!', 'warning');
        return false;
      }
      return this.performDefenseSwing();
    }

    if (slot.itemId === 'lighter') {
      if ((slot.fuel ?? 0) <= 0) {
        this.showToast('Lighter is out of fuel! Craft Flint & Steel.', 'warning');
        return false;
      }
      this.useAnimKind = 'ignite';
      this.useAnimTimer = 0.35;
      this.audio.playLighterFlick();
      return true;
    }

    if (slot.itemId === 'flint_steel') {
      if ((slot.durability ?? 100) <= 0) {
        this.showToast('Flint & Steel is worn out! Craft another.', 'warning');
        return false;
      }
      this.useAnimKind = 'strike';
      this.useAnimTimer = 0.38;
      this.audio.playFlintStrike();
      return true;
    }

    if (slot.itemId === 'fishing_rod') {
      if ((slot.durability ?? 100) <= 0) {
        this.showToast('Your fishing rod is broken! Craft a replacement.', 'warning');
        return false;
      }
      return this.handleFishingAction();
    }

    if (slot.itemId === 'hoe' || slot.itemId === 'iron_hoe' || slot.itemId === 'gold_hoe') {
      if ((slot.durability ?? 100) <= 0) {
        this.showToast(`Your ${def.shortName} is broken! Craft a replacement.`, 'warning');
        return false;
      }
      const usingIron = slot.itemId === 'iron_hoe' || slot.itemId === 'gold_hoe';
      if (this.targetFarmTileId) {
        const res = this.farmSystem.harvestTile(this.targetFarmTileId, usingIron);
        if (res.ok) {
          const bonus = slot.itemId === 'gold_hoe' ? 1 : 0;
          this.tryCollectItem('wheat', res.wheatQty + bonus, `+${res.wheatQty + bonus} Wheat harvested`);
          this.tryCollectItem('wheat_seeds', res.seedQty + bonus, `+${res.seedQty + bonus} Wheat Seeds`);
          this.objectiveStats.wheatHarvested += res.wheatQty + bonus;
          this.objectiveStats.seedsCollected += res.seedQty + bonus;
          this.damageSlotDurability(idx, slot.itemId === 'gold_hoe' ? 0.8 : usingIron ? 1.5 : 3);
          this.updateObjectiveProgress();
          this.emitHud();
          return true;
        }
      }
      const tx = this.playerPos.x - Math.sin(this.yaw) * 2.1;
      const tz = this.playerPos.z - Math.cos(this.yaw) * 2.1;
      const tillRes = this.farmSystem.tillDirtAt(tx, tz, this.simTimeSec);
      if (tillRes.ok) {
        this.objectiveStats.tilesTilled += 1;
        this.damageSlotDurability(idx, slot.itemId === 'gold_hoe' ? 0.6 : usingIron ? 1.0 : 2.0);
        this.audio.playPlace();
        this.showToast('Tilled dirt! Plant Wheat Seeds and water every 20 min.', 'success');
        this.updateObjectiveProgress();
        this.emitHud();
        return true;
      }
      this.showToast(tillRes.reason || 'Look at ripe wheat or clear dirt to use your Hoe.', 'info');
      return this.performDefenseSwing();
    }

    if (slot.itemId === 'wheat_seeds') {
      const tile = this.targetFarmTileId
        ? this.farmSystem.getTileById(this.targetFarmTileId)
        : this.farmSystem.findNearestTile(this.playerPos.x, this.playerPos.z, 3.6);
      if (!tile) {
        this.showToast('Till dirt with a Hoe first to plant Wheat Seeds.', 'info');
        return false;
      }
      if (this.farmSystem.plantSeedOnTile(tile.id, this.simTimeSec)) {
        const removed = removeFromSlotIndex(this.slots, idx, 1);
        this.slots = removed.slots;
        this.hotbar = cleanupHotbar(this.hotbar, this.slots);
        this.syncEquippedFromHotbar();
        this.objectiveStats.seedsPlanted += 1;
        this.audio.playPlace();
        this.showToast('Planted wheat! Water it so it grows (every 20 min).', 'success');
        this.updateObjectiveProgress();
        this.emitHud();
        return true;
      }
      this.showToast('This tile already has crops growing.', 'info');
      return false;
    }

    if (slot.itemId === 'watering_can') {
      if (this.targetWellLandmark) {
        const nextSlots = this.slots.map((s) => (s ? { ...s } : null));
        if (nextSlots[idx]) nextSlots[idx]!.fuel = 100;
        this.slots = nextSlots;
        this.audio.playDrink();
        this.showToast('Refilled Watering Can to 100%!', 'success');
        this.emitHud();
        return true;
      }
      const fuel = slot.fuel ?? 100;
      if (fuel < 10) {
        this.showToast('Watering Can is empty! Refill at a Rain Collector (Logs + Turtle Shell) or Well.', 'warning');
        return false;
      }
      const tile = this.targetFarmTileId
        ? this.farmSystem.getTileById(this.targetFarmTileId)
        : this.farmSystem.findNearestTile(this.playerPos.x, this.playerPos.z, 3.6);
      if (!tile) {
        this.showToast('Stand near a farm plot to water it.', 'info');
        return false;
      }
      this.farmSystem.waterTile(tile.id, this.simTimeSec);
      const nextSlots = this.slots.map((s) => (s ? { ...s } : null));
      if (nextSlots[idx]) nextSlots[idx]!.fuel = Math.max(0, fuel - 10);
      this.slots = nextSlots;
      this.objectiveStats.cropsWatered += 1;
      this.audio.playWaterSplash(false);
      this.showToast('Watered crop! Stays moist for 20 minutes.', 'success');
      this.updateObjectiveProgress();
      this.emitHud();
      return true;
    }

    if (slot.itemId === 'water' && this.targetFarmTileId) {
      this.farmSystem.waterTile(this.targetFarmTileId, this.simTimeSec);
      const removed = removeFromSlotIndex(this.slots, idx, 1);
      this.slots = removed.slots;
      this.hotbar = cleanupHotbar(this.hotbar, this.slots);
      this.syncEquippedFromHotbar();
      this.objectiveStats.cropsWatered += 1;
      this.audio.playWaterSplash(false);
      this.showToast('Watered crop with Water Bottle! (20m moisture)', 'success');
      this.updateObjectiveProgress();
      this.emitHud();
      return true;
    }

    if (slot.itemId === 'compass') {
      const farm = this.farmSystem.findNearestFarm(this.playerPos.x, this.playerPos.z);
      const crash = getCrashSite();
      const crashDist = Math.round(Math.hypot(crash.x - this.playerPos.x, crash.z - this.playerPos.z));
      const farmInfo = farm ? `${farm.farm.name} ${Math.round(farm.dist)}m` : 'No farm';
      this.showToast(`Compass — ${farmInfo} · Crash Site ${crashDist}m`, 'info');
      return true;
    }

    if (slot.itemId === 'spyglass') {
      this.spyglassActive = !this.spyglassActive;
      this.showToast(this.spyglassActive ? 'Spyglass zoom ON (click again to exit)' : 'Spyglass zoom OFF', 'info');
      this.emitHud();
      return true;
    }

    if (def.category === 'food' || def.category === 'water' || def.category === 'medical') {
      return this.useInventorySlot(idx);
    }

    return false;
  }

  public equipArmorFromSlot(idx: number): boolean {
    const slot = this.slots[idx];
    if (!slot) return false;
    const armorDef = ARMOR_DEFS[slot.itemId];
    if (!armorDef) return false;
    const removed = removeFromSlotIndex(this.slots, idx, 1);
    if (!removed.removedItem) return false;
    let nextSlots = removed.slots;
    const prevEquipped = this.armorSlots[armorDef.slot];
    if (prevEquipped) {
      const addedBack = addItemToSlots(nextSlots, prevEquipped.itemId, 1, { durability: prevEquipped.durability });
      if (addedBack.overflow > 0) {
        this.spawnDroppedItem(
          prevEquipped.itemId,
          1,
          this.playerPos.x,
          this.playerPos.z,
          `swap_${++this.droppedSeq}_${Date.now()}`,
          { durability: prevEquipped.durability },
        );
      } else {
        nextSlots = addedBack.slots;
      }
    }
    this.armorSlots = {
      ...this.armorSlots,
      [armorDef.slot]: {
        uid: slot.uid,
        itemId: slot.itemId,
        qty: 1,
        durability: slot.durability ?? 100,
      },
    };
    this.slots = nextSlots;
    this.hotbar = cleanupHotbar(this.hotbar, this.slots);
    this.stats.armor = computeArmorDefense(this.armorSlots);
    this.syncEquippedFromHotbar();
    this.audio.playEquipTool();
    this.showToast(`Equipped ${ITEM_DEFS[slot.itemId].shortName}! (Defense: ${this.stats.armor})`, 'success');
    this.sendLocalMultiplayerPose(true);
    this.emitHud();
    return true;
  }

  public unequipArmorSlot(armorSlot: ArmorSlotId): boolean {
    const equipped = this.armorSlots[armorSlot];
    if (!equipped) return false;
    const added = addItemToSlots(this.slots, equipped.itemId, 1, { durability: equipped.durability });
    if (added.overflow > 0) {
      this.showToast('Inventory full — free a slot to unequip armor.', 'warning');
      return false;
    }
    this.slots = added.slots;
    this.armorSlots = { ...this.armorSlots, [armorSlot]: null };
    this.stats.armor = computeArmorDefense(this.armorSlots);
    this.audio.playEquipTool();
    this.showToast(`Unequipped ${ITEM_DEFS[equipped.itemId].shortName}.`, 'info');
    this.emitHud();
    return true;
  }

  private hasSpiritCharm(): boolean {
    return countItemInSlots(this.slots, 'spirit_charm') > 0;
  }

  private fireLightningWand(): boolean {
    if (this.wandCooldown > 0) return false;
    this.wandCooldown = 0.42;
    this.spendStamina(6);
    this.camera.getWorldDirection(_rayDir);
    _eyeOrigin.set(
      this.playerPos.x + _rayDir.x * 0.75,
      this.playerPos.y + this.currentEyeHeight - 0.14 + _rayDir.y * 0.75,
      this.playerPos.z + _rayDir.z * 0.75,
    );
    const dmg = this.hasSpiritCharm() ? 58 : 42;
    const maxWallDist = this.inCave
      ? (raycastCaveWallDist(this.activeCaveId, _eyeOrigin.x, _eyeOrigin.z, _rayDir.x, _rayDir.z, 28) ?? 28)
      : 28;
    let targetPoint = _eyeOrigin.clone().addScaledVector(_rayDir, maxWallDist);
    let hitMessage = '';

    if (this.inCave) {
      const hit = this.caveSystem.damageEnemyInArc(this.playerPos, _rayDir, dmg, Math.min(28, maxWallDist + 0.5), false);
      if (hit.hit && hit.enemy) {
        targetPoint.set(hit.enemy.x, CAVE_FLOOR_Y + (hit.enemy.isBoss ? 1.8 : 1.15), hit.enemy.z);
        if (hit.killed && hit.drops) {
          for (const d of hit.drops) {
            this.spawnDroppedItem(
              d.itemId,
              d.qty,
              hit.enemy.x + (Math.random() - 0.5) * 1.4,
              hit.enemy.z + (Math.random() - 0.5) * 1.4,
              `cave_drop_${++this.droppedSeq}_${Date.now()}`,
            );
          }
          hitMessage = hit.enemy.isBoss
            ? `Defeated ${hit.enemy.name}! Mythical relic dropped!`
            : `Zapped ${hit.enemy.name}!`;
        } else {
          hitMessage = `Lightning hit ${hit.enemy.name} (-${dmg})`;
        }
      }
    } else {
      const surfCanHit = this.caveSystem.damageEnemyInArc(this.playerPos, _rayDir, dmg, 26, true);
      if (surfCanHit.hit && surfCanHit.enemy) {
        targetPoint.set(surfCanHit.enemy.x, surfCanHit.enemy.y + 1.15, surfCanHit.enemy.z);
        if (surfCanHit.killed && surfCanHit.drops) {
          for (const d of surfCanHit.drops) {
            this.spawnDroppedItem(
              d.itemId,
              d.qty,
              surfCanHit.enemy.x + (Math.random() - 0.5) * 1.2,
              surfCanHit.enemy.z + (Math.random() - 0.5) * 1.2,
              `surf_can_${++this.droppedSeq}_${Date.now()}`,
            );
          }
          hitMessage = `Zapped ${surfCanHit.enemy.name}!`;
        } else {
          hitMessage = `Lightning hit ${surfCanHit.enemy.name} (-${dmg})`;
        }
      } else {
        const hit = this.wildlife.strikeNearPlayer(this.playerPos, _rayDir, 24, dmg);
        if (hit.hit && hit.species) {
          if (typeof hit.x === 'number' && typeof hit.z === 'number') {
            targetPoint.set(hit.x, getTerrainHeight(hit.x, hit.z) + 1.0, hit.z);
          }
          this.handleAnimalHitResult(hit, _rayDir.x, _rayDir.z);
        }
      }
    }

    this.caveSystem.spawnLightningBolt(_eyeOrigin, targetPoint, 0x69e9ff, this.inCave ? this.caveSystem.interiorGroup : this.scene);
    this.audio.playThunderCrack();
    if (hitMessage) this.showToast(hitMessage, 'success');
    this.emitHud();
    return true;
  }

  private fireFireStaff(): boolean {
    if (this.wandCooldown > 0) return false;
    this.wandCooldown = 0.46;
    this.spendStamina(6);
    this.camera.getWorldDirection(_rayDir);
    _right.crossVectors(_rayDir, _up).normalize();

    const fbGroup = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe066 }),
    );
    const mantle = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 9, 7),
      new THREE.MeshBasicMaterial({
        color: 0xff5a14,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    fbGroup.add(core, mantle);
    fbGroup.position.set(
      this.camera.position.x + _rayDir.x * 0.72 + _right.x * 0.14,
      this.camera.position.y + _rayDir.y * 0.72 - 0.1,
      this.camera.position.z + _rayDir.z * 0.72 + _right.z * 0.14,
    );
    const parent = this.inCave ? this.caveSystem.interiorGroup : this.scene;
    parent.add(fbGroup);

    const vel = _rayDir.clone().multiplyScalar(32.0);
    this.playerFireballs.push({ mesh: fbGroup, vel, life: 2.2, inCave: this.inCave });
    this.audio.playFireIgnite();
    this.emitHud();
    return true;
  }

  private enterCave(entrance: CaveEntrance): void {
    this.activeCaveId = entrance.caveId;
    this.activeCaveEntrance = entrance;
    this.caveTransitionCooldown = 0.65;
    this.inCave = true;
    const transfer = computeCaveEntryTransfer(entrance, this.playerPos.x, this.playerPos.z, this.yaw);
    this.playerPos.set(transfer.x, transfer.y, transfer.z);
    this.yaw = transfer.yaw;
    this.velocityY = 0;
    this.grounded = true;
    this.caveSystem.clearSurfaceCannibals();
    this.caveSystem.setActiveCaveVisible(true, this.activeCaveId);
    this.world.group.visible = false;
    this.wildlife.group.visible = false;
    this.farmSystem.group.visible = false;
    this.worldContent.group.visible = false;
    this.world.rainLines.visible = false;
    this.updateDayNightLighting(0);
    this.audio.playEquipTool();
    this.showToast(`Descending into ${entrance.name}. Equip a Torch — cannibals guard the shrines!`, 'warning');
    this.emitHud();
  }

  private exitCave(): void {
    this.caveTransitionCooldown = 0.65;
    this.inCave = false;
    const transfer = computeCaveExitTransfer(this.activeCaveEntrance, this.playerPos.x, this.playerPos.z, this.yaw);
    this.playerPos.set(transfer.x, transfer.y, transfer.z);
    this.yaw = transfer.yaw;
    this.velocityY = 0;
    this.grounded = true;
    this.caveSystem.setActiveCaveVisible(false);
    this.world.group.visible = true;
    this.wildlife.group.visible = true;
    this.farmSystem.group.visible = true;
    this.worldContent.group.visible = true;
    this.updateDayNightLighting(0);
    this.audio.playEquipTool();
    this.showToast('Climbed out of the rocky cave entrance.', 'info');
    this.emitHud();
  }

  private damageEquippedArmor(): void {
    const drain = SURVIVAL_BALANCE.durabilityLoss.armorHitDrain;
    let changed = false;
    const next: EquippedArmorState = { ...this.armorSlots };
    for (const slotKey of ['head', 'chest', 'legs', 'feet'] as ArmorSlotId[]) {
      const piece = next[slotKey];
      if (!piece) continue;
      const newDur = Math.max(0, Math.round(((piece.durability ?? 100) - drain) * 10) / 10);
      if (newDur <= 0) {
        this.showToast(`Your ${ITEM_DEFS[piece.itemId].shortName} broke!`, 'warning');
        next[slotKey] = null;
      } else {
        next[slotKey] = { ...piece, durability: newDur };
      }
      changed = true;
    }
    if (changed) {
      this.armorSlots = next;
      this.stats.armor = computeArmorDefense(this.armorSlots);
      if (this.realisticPlayerRig?.boneArmorGroup) {
        this.realisticPlayerRig.boneArmorGroup.visible = this.stats.armor > 0;
      }
    }
  }

  private damageSlotDurability(slotIdx: number, amount: number): boolean {
    if (amount <= 0) return false;
    const slot = this.slots[slotIdx];
    if (!slot) return false;
    const def = ITEM_DEFS[slot.itemId];
    if (!def.hasDurability) return false;
    const nextSlots = this.slots.map((s) => (s ? { ...s } : null));
    const target = nextSlots[slotIdx];
    if (!target) return false;
    const prev = target.durability ?? 100;
    // Preserve half-point precision so balanced durability rates (~2.5 per chop) last accurately
    target.durability = Math.max(0, Math.round((prev - amount) * 10) / 10);
    this.slots = nextSlots;
    if (prev > 0 && target.durability <= 0) {
      this.audio.playToolBreak();
      this.showToast(`Your ${def.shortName} broke! Craft a replacement.`, 'warning');
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // V2/V3 Slot-Based Inventory & Crafting API
  // ---------------------------------------------------------------------------
  public moveInventorySlot(fromIdx: number, toIdx: number): void {
    const res = moveOrMergeSlot(this.slots, fromIdx, toIdx);
    if (res.action !== 'none') {
      this.slots = res.slots;
      this.hotbar = cleanupHotbar(this.hotbar, this.slots);
      this.syncEquippedFromHotbar();
      this.emitHud();
    }
  }

  public splitInventorySlot(idx: number): boolean {
    const res = splitSlotStack(this.slots, idx);
    if (!res.ok) {
      if (res.reason) this.showToast(res.reason, 'warning');
      return false;
    }
    this.slots = res.slots;
    this.emitHud();
    return true;
  }

  public dropInventorySlot(idx: number, qty: number): boolean {
    const res = removeFromSlotIndex(this.slots, idx, qty);
    if (!res.removedItem || res.removedQty <= 0) return false;
    this.slots = res.slots;
    this.hotbar = cleanupHotbar(this.hotbar, this.slots);
    this.syncEquippedFromHotbar();

    const dist = 2.0;
    const dx = this.playerPos.x - Math.sin(this.yaw) * dist;
    const dz = this.playerPos.z - Math.cos(this.yaw) * dist;
    this.spawnDroppedItem(
      res.removedItem,
      res.removedQty,
      dx,
      dz,
      `drop_${++this.droppedSeq}_${Date.now()}`,
      res.removedMeta,
    );
    this.audio.playPlace();
    this.showToast(`Dropped ${res.removedQty}× ${ITEM_DEFS[res.removedItem].shortName}`, 'info');
    this.emitHud();
    return true;
  }

  public useInventorySlot(idx: number): boolean {
    const slot = this.slots[idx];
    if (!slot) return false;
    const def = ITEM_DEFS[slot.itemId];

    if (slot.itemId in ARMOR_DEFS) {
      return this.equipArmorFromSlot(idx);
    }

    if (slot.itemId === 'spirit_charm') {
      this.stats.health = Math.min(100, this.stats.health + 45);
      this.stats.stamina = Math.min(100, (this.stats.stamina ?? 100) + 40);
      this.audio.playHeal();
      this.showToast('Spirit Charm surged! (+45 Health, +40 Stamina)', 'success');
      this.emitHud();
      return true;
    }

    if (def.category === 'tool' || def.equippable) {
      if (def.category === 'food' || def.category === 'water' || def.category === 'medical') {
        const removed = removeFromSlotIndex(this.slots, idx, 1);
        if (!removed.removedItem) return false;
        this.slots = removed.slots;
        this.hotbar = cleanupHotbar(this.hotbar, this.slots);
        this.syncEquippedFromHotbar();
        if (def.hungerRestore) this.stats.hunger = Math.min(100, this.stats.hunger + def.hungerRestore);
        if (def.thirstRestore) this.stats.thirst = Math.min(100, this.stats.thirst + def.thirstRestore);
        if (def.healthRestore) this.stats.health = Math.min(100, this.stats.health + def.healthRestore);
        this.useAnimKind =
          def.category === 'water' ? 'drink' : def.category === 'medical' ? 'heal' : 'eat';
        this.useAnimTimer = 0.78;
        if (def.category === 'water') {
          this.audio.playDrink();
        } else if (def.category === 'medical') {
          this.audio.playHeal();
        } else {
          this.audio.playEat();
        }
        this.showToast(`Used ${def.shortName}${def.effectText ? ` (${def.effectText})` : ''}`, 'success');
        this.emitHud();
        return true;
      }

      // Tools/logs/sticks -> equip into active hotbar slot
      this.assignSlotToHotbar(idx, this.activeHotbarIdx);
      return true;
    }

    if (def.category === 'structure') {
      this.startPlacement(slot.itemId as StructureType);
      return true;
    }
    return false;
  }

  public equipTool(tool: EquippedTool): void {
    if (!tool) {
      this.hotbar[this.activeHotbarIdx] = null;
      this.syncEquippedFromHotbar();
      this.showToast('Hands empty', 'info');
      this.emitHud();
      return;
    }
    const slotIdx = this.slots.findIndex((s) => s && s.itemId === tool);
    if (slotIdx === -1) {
      this.showToast(`You don't have a ${ITEM_DEFS[tool].shortName}.`, 'warning');
      return;
    }
    this.assignSlotToHotbar(slotIdx, this.activeHotbarIdx);
  }

  private syncHeldToolsVisibility(): void {
    const isThird = this.settings.cameraMode === 'third' || this.phase === 'cutscene' || this.phase === 'menu';
    const eq = this.equippedTool;

    if (this.axeViewModel) this.axeViewModel.visible = !isThird && eq === 'axe';
    if (this.spearViewModel) this.spearViewModel.visible = !isThird && eq === 'spear';
    if (this.torchViewModel) this.torchViewModel.group.visible = !isThird && eq === 'torch';

    if (this.heldModels) {
      const hm = this.heldModels;
      hm.ironAxe.visible = !isThird && eq === 'iron_axe';
      hm.pickaxe.visible = !isThird && eq === 'pickaxe';
      hm.bow.group.visible = !isThird && eq === 'bow';
      hm.bow.arrowMesh.visible = !isThird && eq === 'bow' && countItemInSlots(this.slots, 'arrows') > 0;
      hm.arrows.visible = !isThird && eq === 'arrows';
      hm.lighter.group.visible = !isThird && eq === 'lighter';
      hm.flintSteel.group.visible = !isThird && eq === 'flint_steel';
      hm.fishingRod.group.visible = !isThird && eq === 'fishing_rod';
      hm.rawFish.visible = !isThird && eq === 'raw_fish';
      hm.cookedFish.visible = !isThird && eq === 'cooked_fish';
      hm.rawMeat.visible = !isThird && eq === 'raw_meat';
      hm.cookedMeat.visible = !isThird && eq === 'cooked_meat';
      hm.berries.visible = !isThird && eq === 'berries';
      hm.blueberries.visible = !isThird && eq === 'blueberries';
      hm.blackberries.visible = !isThird && eq === 'blackberries';
      hm.mushrooms.visible = !isThird && eq === 'mushrooms';
      hm.herbs.visible = !isThird && eq === 'herbs';
      hm.water.visible = !isThird && eq === 'water';
      hm.bandage.visible = !isThird && eq === 'bandage';
      hm.healingSalve.visible = !isThird && eq === 'healing_salve';
      hm.medicine.visible = !isThird && eq === 'medicine';
      hm.packagedFood.visible = !isThird && eq === 'packaged_food';
      hm.logs.visible = !isThird && eq === 'logs';
      hm.sticks.visible = !isThird && eq === 'sticks';
      hm.stone.visible = !isThird && eq === 'stone';
      hm.flint.visible = !isThird && eq === 'flint';
      hm.fiber.visible = !isThird && eq === 'fiber';
      hm.ironOre.visible = !isThird && eq === 'iron_ore';
      hm.feathers.visible = !isThird && eq === 'feathers';
      hm.pineResin.visible = !isThird && eq === 'pine_resin';
      hm.animalHide.visible = !isThird && eq === 'animal_hide';
      hm.bone.visible = !isThird && eq === 'bone';
      hm.boneArmor.visible = !isThird && eq === 'bone_armor';
    }

    for (const [id, mesh] of this.fpCanonicalModels.entries()) {
      mesh.visible = !isThird && eq === id;
    }

    const showThirdAvatar = this.settings.cameraMode === 'third' && this.phase === 'playing';
    if (this.realisticPlayerRig) {
      this.realisticPlayerRig.root.visible = showThirdAvatar;
      if (this.realisticPlayerRig.boneArmorGroup) {
        this.realisticPlayerRig.boneArmorGroup.visible = (this.stats.armor ?? 0) > 0;
      }
      for (const [k, obj] of Object.entries(this.survivorHeldItems)) {
        if (obj) obj.visible = showThirdAvatar && eq === k;
      }
      if (this.avatar) this.avatar.group.visible = false;
    } else if (this.avatar) {
      this.avatar.group.visible = showThirdAvatar;
      this.avatar.heldAxe.visible = eq === 'axe';
      this.avatar.heldSpear.visible = eq === 'spear';
      this.avatar.heldTorch.visible = eq === 'torch';
      this.avatar.heldFishingRod.visible = eq === 'fishing_rod';
      const showProxy =
        eq !== null && eq !== 'axe' && eq !== 'spear' && eq !== 'torch' && eq !== 'fishing_rod';
      this.avatar.heldItemProxy.visible = showProxy;
      if (showProxy && eq) {
        const def = ITEM_DEFS[eq];
        const mat = this.avatar.heldItemMesh.material as THREE.MeshStandardMaterial;
        mat.color.set(def.accent);
        if (eq === 'logs') this.avatar.heldItemMesh.scale.set(1.6, 0.72, 0.72);
        else if (eq === 'sticks') this.avatar.heldItemMesh.scale.set(1.35, 0.28, 0.28);
        else if (eq === 'water') this.avatar.heldItemMesh.scale.set(0.65, 1.3, 0.65);
        else this.avatar.heldItemMesh.scale.set(0.85, 0.85, 0.85);
      }
    }
  }

  public craftItem(id: CraftableId): { ok: boolean; message: string } {
    const recipe = RECIPES.find((r) => r.id === id);
    if (!recipe) return { ok: false, message: 'Recipe not found.' };

    if (!canAffordRecipe(this.slots, recipe)) {
      const msg = 'Missing required ingredients.';
      this.showToast(msg, 'warning');
      return { ok: false, message: msg };
    }

    if (!canFitRecipeResult(this.slots, recipe)) {
      const msg = 'Inventory is full — free a slot to craft.';
      this.showToast(msg, 'warning');
      return { ok: false, message: msg };
    }

    let next = this.slots;
    for (const ing of recipe.ingredients) {
      next = removeItemFromSlots(next, ing.itemId, ing.qty).slots;
    }
    const added = addItemToSlots(next, recipe.resultItemId, recipe.resultQty, { durability: 100 });
    this.slots = added.slots;
    this.hotbar = cleanupHotbar(this.hotbar, this.slots);
    this.autoAssignToEmptyHotbar(added.lastUid, recipe.resultItemId);
    this.summary.itemsCrafted += 1;

    if (id === 'axe' || id === 'iron_axe') {
      this.objectives.craftedAxe = true;
      this.objectiveStats.axesCrafted += 1;
    }
    if (id === 'hoe' || id === 'iron_hoe') {
      this.objectiveStats.hoesCrafted += 1;
    }
    if (id === 'bread') {
      this.objectiveStats.breadBaked += 1;
    }
    this.objectiveStats.itemsCrafted += 1;
    this.syncEquippedFromHotbar();
    this.updateObjectiveProgress();

    this.audio.playCraft();
    const msg = `Crafted ${recipe.name}!`;
    this.showToast(msg, 'success');
    this.emitHud();
    return { ok: true, message: msg };
  }

  public useConsumable(kind: 'berries' | 'water'): boolean {
    if (kind === 'berries') {
      const idx = this.slots.findIndex(
        (s) =>
          s &&
          (s.itemId === 'berries' ||
            s.itemId === 'blueberries' ||
            s.itemId === 'blackberries' ||
            s.itemId === 'mushrooms' ||
            s.itemId === 'apple' ||
            s.itemId === 'bread' ||
            s.itemId === 'cheese' ||
            s.itemId === 'apple_pie' ||
            s.itemId === 'soup_stew' ||
            s.itemId === 'cooked_beef' ||
            s.itemId === 'cooked_mutton' ||
            s.itemId === 'cooked_venison' ||
            s.itemId === 'cooked_rabbit' ||
            s.itemId === 'cooked_wolf_meat' ||
            s.itemId === 'cooked_bear_meat' ||
            s.itemId === 'cooked_meat' ||
            s.itemId === 'cooked_fish' ||
            s.itemId === 'raw_beef' ||
            s.itemId === 'raw_mutton' ||
            s.itemId === 'raw_venison' ||
            s.itemId === 'raw_rabbit' ||
            s.itemId === 'raw_wolf_meat' ||
            s.itemId === 'raw_bear_meat' ||
            s.itemId === 'raw_meat' ||
            s.itemId === 'raw_fish' ||
            s.itemId === 'packaged_food'),
      );
      if (idx === -1) {
        this.showToast('No food in inventory.', 'warning');
        return false;
      }
      return this.useInventorySlot(idx);
    }
    const idx = this.slots.findIndex((s) => s && s.itemId === 'water');
    if (idx === -1) {
      this.showToast('No water in inventory.', 'warning');
      return false;
    }
    return this.useInventorySlot(idx);
  }

  private tryCollectItem(
    itemId: ItemId,
    qty: number,
    labelPrefix?: string,
    meta?: { durability?: number; fuel?: number },
  ): boolean {
    const space = getAvailableSpaceForItem(this.slots, itemId);
    if (space <= 0) {
      this.showToast(`Inventory full! Drop or use items to collect ${ITEM_DEFS[itemId].shortName}.`, 'warning');
      return false;
    }
    const res = addItemToSlots(this.slots, itemId, qty, meta);
    this.slots = res.slots;
    this.autoAssignToEmptyHotbar(res.lastUid, itemId);
    this.syncEquippedFromHotbar();

    const def = ITEM_DEFS[itemId];
    const msg = labelPrefix || `+${res.added} ${def.shortName}`;
    this.showToast(res.overflow > 0 ? `${msg} (bag full — ${res.overflow} left)` : msg, 'success');
    this.audio.playCollect(itemId);
    this.collectAnimTimer = 0.42;
    if (itemId === 'logs' || itemId === 'sticks') {
      this.summary.woodCollected += res.added;
      this.objectiveStats.sticksAndStoneCollected += res.added;
    }
    if (itemId === 'stone') {
      this.summary.stoneCollected += res.added;
      this.objectiveStats.sticksAndStoneCollected += res.added;
    }
    if (itemId === 'berries' || itemId === 'blueberries' || itemId === 'blackberries' || itemId === 'apple') {
      this.summary.berriesCollected += res.added;
      this.objectiveStats.foodCollected += res.added;
    }
    if (itemId === 'water') {
      this.summary.waterCollected += res.added;
      this.objectiveStats.foodCollected += res.added;
    }
    if (itemId === 'axe' || itemId === 'iron_axe') {
      this.objectives.craftedAxe = true;
      this.objectiveStats.axesCrafted += res.added;
    }
    this.updateObjectiveProgress();
    this.emitHud();
    return true;
  }

  public startPlacement(type: StructureType): boolean {
    if (countItemInSlots(this.slots, type as ItemId) <= 0) {
      return this.startBlueprintPlacement(type);
    }

    this.cancelPlacement();
    this.placementType = type;
    this.placementFromInventoryItem = true;
    this.placementRotation = this.yaw;
    this.placementPreview = createBlueprintStructureMesh(type, this.textures, true);

    this.scene.add(this.placementPreview);
    this.updatePlacementPreview();
    const bp = BLUEPRINTS.find((b) => b.id === type);
    this.showToast(`Placing ${bp?.name || type}. Click or E to place, R to rotate.`, 'info');
    this.emitHud();
    return true;
  }

  public startBlueprintPlacement(type: StructureType): boolean {
    const bp = BLUEPRINTS.find((b) => b.id === type);
    if (!bp) return false;
    if (!canAffordCosts(this.slots, bp.costs)) {
      this.showToast(`Missing materials to build ${bp.name}.`, 'warning');
      return false;
    }

    this.cancelPlacement();
    this.placementType = type;
    this.placementFromInventoryItem = false;
    this.placementRotation = this.yaw;
    this.placementPreview = createBlueprintStructureMesh(type, this.textures, true);
    this.scene.add(this.placementPreview);
    this.updatePlacementPreview();
    this.showToast(`Placing ${bp.name}. Click or E to build, R to rotate, right-click to cancel.`, 'info');
    this.emitHud();
    return true;
  }

  public rotatePreview(): void {
    if (!this.placementType) return;
    this.placementRotation += Math.PI / 8;
    this.emitHud();
  }

  public cancelPlacement(): void {
    if (this.placementPreview) {
      this.scene.remove(this.placementPreview);
      this.placementPreview.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
      this.placementPreview = null;
    }
    this.placementType = null;
    this.placementFromInventoryItem = false;
    this.placementValid = false;
    this.placementReason = undefined;
    this.emitHud();
  }

  public confirmPlacement(): boolean {
    if (!this.placementType || !this.placementValid) {
      if (this.placementReason) this.showToast(this.placementReason, 'warning');
      return false;
    }

    const type = this.placementType;
    const bp = BLUEPRINTS.find((b) => b.id === type);

    if (this.placementFromInventoryItem) {
      if (countItemInSlots(this.slots, type as ItemId) <= 0) return false;
      this.slots = removeItemFromSlots(this.slots, type as ItemId, 1).slots;
    } else if (bp) {
      if (!canAffordCosts(this.slots, bp.costs)) {
        this.showToast(`Missing materials for ${bp.name}.`, 'warning');
        return false;
      }
      let next = this.slots;
      for (const c of bp.costs) {
        next = removeItemFromSlots(next, c.itemId, c.qty).slots;
      }
      this.slots = next;
    }

    this.hotbar = cleanupHotbar(this.hotbar, this.slots);
    this.syncEquippedFromHotbar();

    if (type === 'campfire') {
      this.objectives.builtCampfire = true;
      this.objectiveStats.campfiresBuilt += 1;
    } else if (bp?.canRest) {
      this.objectives.builtShelter = true;
      this.objectiveStats.sheltersBuilt += 1;
    }
    this.objectiveStats.structuresBuilt += 1;

    // Campfires are ALWAYS built unlit (requires Lighter or Flint & Steel to ignite!)
    const structId = `struct_${++this.structureSeq}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const structLit = false;
    const structFuel = type === 'campfire' ? 45 : 0;
    this.spawnStructure(
      type,
      this.placementPos.x,
      this.placementPos.z,
      this.placementRotation,
      structId,
      true,
      structLit,
      structFuel,
    );
    const placedRecord = this.placedStructures[this.placedStructures.length - 1];
    if (placedRecord) {
      this.multiplayer?.sendStructurePlaced({
        id: placedRecord.id,
        type: placedRecord.type,
        x: placedRecord.x,
        y: placedRecord.y,
        z: placedRecord.z,
        rotation: placedRecord.rotation,
        lit: placedRecord.lit,
        fuel: placedRecord.fuel,
      });
    }
    this.summary.structuresBuilt += 1;
    this.audio.playPlace();
    this.showToast(
      type === 'campfire'
        ? 'Campfire built (unlit). Equip a Lighter or Flint & Steel and press E to light it!'
        : `${bp?.name || 'Structure'} built!`,
      'success',
    );
    this.cancelPlacement();
    this.emitHud();
    return true;
  }

  // Mobile Touch Controls API
  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  public addLookDelta(dx: number, dy: number): void {
    if (this.phase !== 'playing' || this.panelOpen) return;
    const sensScale = this.settings.cameraSensitivity ?? this.settings.mouseSensitivity;
    const sens = 0.0046 * sensScale;
    const ySign = this.settings.invertY ? -1 : 1;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * ySign, -1.35, 1.35);
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprint = active;
  }

  public triggerJump(): void {
    this.touchJumpQueued = true;
  }

  private spendStamina(cost: number): void {
    const next = Math.max(0, (this.stats.stamina ?? 100) - cost);
    this.stats.stamina = next;
    if (next <= 0.1) this.staminaExhausted = true;
  }

  private performDefenseSwing(): boolean {
    // Shared animation lock — ignore stacked inputs during active swing
    if (this.swingState !== 'idle') return false;
    const active = this.getActiveHotbarSlot();
    const slotIdx = active ? this.slots.findIndex((s) => s?.uid === active.uid) : -1;
    this.spendStamina(SURVIVAL_BALANCE.stamina.chopSwingCost * 0.7);
    this.swingState = 'windup';
    this.swingMode = 'defense';
    this.swingElapsed = 0;
    this.swingDuration = SURVIVAL_BALANCE.chopSwing.defenseDuration;
    this.swingImpactDone = false;
    this.swingWhooshPlayed = false;
    this.swingTargetTreeId = null;
    this.swingSlotIdx = slotIdx;
    return true;
  }

  private tryIgniteCampfire(cf: PlacedStructureRuntime): boolean {
    const active = this.getActiveHotbarSlot();
    if (active && active.itemId === 'lighter') {
      const slotIdx = this.slots.findIndex((s) => s?.uid === active.uid);
      if ((active.fuel ?? 0) <= 0) {
        this.showToast('Lighter is empty! Craft Flint & Steel to ignite fires.', 'warning');
        return false;
      }
      if (slotIdx !== -1) {
        const next = this.slots.map((s) => (s ? { ...s } : null));
        next[slotIdx]!.fuel = Math.max(0, (next[slotIdx]!.fuel ?? 80) - SURVIVAL_BALANCE.durabilityLoss.lighterIgniteFuel);
        this.slots = next;
      }
      this.useAnimKind = 'ignite';
      this.useAnimTimer = 0.42;
      this.audio.playLighterFlick();
      this.audio.playFireIgnite();
      cf.lit = true;
      if (cf.fuel < 25) cf.fuel = 45;
      this.multiplayer?.sendStructureUpdated(cf.id, cf.lit, cf.fuel);
      this.showToast('Campfire ignited with lighter!', 'success');
      this.emitHud();
      return true;
    }

    if (active && active.itemId === 'flint_steel') {
      const slotIdx = this.slots.findIndex((s) => s?.uid === active.uid);
      if ((active.durability ?? 100) <= 0) {
        this.showToast('Flint & Steel is worn out! Craft another.', 'warning');
        return false;
      }
      if (slotIdx !== -1) {
        this.damageSlotDurability(slotIdx, SURVIVAL_BALANCE.durabilityLoss.flintSteelIgnite);
      }
      this.useAnimKind = 'strike';
      this.useAnimTimer = 0.45;
      this.audio.playFlintStrike();
      this.audio.playFireIgnite();
      cf.lit = true;
      if (cf.fuel < 25) cf.fuel = 45;
      this.multiplayer?.sendStructureUpdated(cf.id, cf.lit, cf.fuel);
      this.showToast('Sparks caught — campfire ignited!', 'success');
      this.emitHud();
      return true;
    }

    this.showToast('Equip a Lighter or Flint & Steel in your hotbar to light this fire.', 'warning');
    return false;
  }

  private tryRefuelCampfire(cf: PlacedStructureRuntime): boolean {
    if (countItemInSlots(this.slots, 'sticks') > 0) {
      this.slots = removeItemFromSlots(this.slots, 'sticks', 1).slots;
      cf.fuel = Math.min(100, cf.fuel + 22);
      this.multiplayer?.sendStructureUpdated(cf.id, cf.lit, cf.fuel);
      this.audio.playPlace();
      this.showToast('Added stick to fire (+22% fuel).', 'success');
      this.emitHud();
      return true;
    }
    if (countItemInSlots(this.slots, 'logs') > 0) {
      this.slots = removeItemFromSlots(this.slots, 'logs', 1).slots;
      cf.fuel = Math.min(100, cf.fuel + 45);
      this.multiplayer?.sendStructureUpdated(cf.id, cf.lit, cf.fuel);
      this.audio.playPlace();
      this.showToast('Added heavy log to fire (+45% fuel).', 'success');
      this.emitHud();
      return true;
    }
    this.showToast('No sticks or logs to add to the fire.', 'warning');
    return false;
  }

  public closeCookingPanel(): void {
    if (!this.cookingPanelMode) return;
    this.cookingPanelMode = null;
    this.activeCookingFire = null;
    this.emitHud();
  }

  public refuelActiveFire(): void {
    if (!this.activeCookingFire) return;
    this.tryRefuelCampfire(this.activeCookingFire);
  }

  public cookItemAtFire(rawItemId: ItemId): void {
    if (!this.cookingPanelMode) return;
    const def = COOKABLE_ITEMS.find((c) => c.rawItemId === rawItemId);
    if (!def) return;
    if (def.station === 'furnace' && this.cookingPanelMode !== 'furnace') return;
    if (countItemInSlots(this.slots, rawItemId) <= 0) {
      this.showToast(`No ${ITEM_DEFS[rawItemId].shortName} left in inventory.`, 'warning');
      return;
    }
    const outputQty = 1;
    if (getAvailableSpaceForItem(this.slots, def.cookedItemId) < outputQty) {
      this.showToast('Inventory full — free a slot first.', 'warning');
      return;
    }
    this.slots = removeItemFromSlots(this.slots, rawItemId, 1).slots;
    const added = addItemToSlots(this.slots, def.cookedItemId, outputQty);
    this.slots = added.slots;
    this.hotbar = cleanupHotbar(this.hotbar, this.slots);
    this.autoAssignToEmptyHotbar(added.lastUid, def.cookedItemId);
    this.syncEquippedFromHotbar();
    this.audio.playFireIgnite();
    this.showToast(
      rawItemId === 'iron_ore'
        ? 'Smelted Iron Ore into +1 Iron Ingot!'
        : rawItemId === 'gold_ore'
          ? 'Smelted Gold Ore into +1 Gold Ingot!'
          : `Cooked ${def.label}! (${def.effectText})`,
      'success',
    );
    this.emitHud();
  }

  private findChoppableTree(treeId: string): ChoppableTree | null {
    return this.world.trees.find((t) => t.id === treeId) ?? this.world.endlessWorld.findTreeById(treeId);
  }

  private getSurfaceFloorY(x: number, z: number): number {
    let terrainY = getTerrainHeight(x, z);
    for (const ent of CAVE_ENTRANCES) {
      const c = Math.cos(ent.yaw);
      const s = Math.sin(ent.yaw);
      const dx = x - ent.x;
      const dz = z - ent.z;
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      if (Math.abs(lx) < 2.65 && lz < 1.8 && lz > -9.2) {
        terrainY = Math.max(terrainY, getSurfaceCaveRampFloorY(ent, x, z));
      }
    }
    const cabinFloorY = this.world?.crashCabinZones
      ? getAirplaneCabinFloorY(x, z, this.world.crashCabinZones)
      : null;
    return cabinFloorY !== null ? Math.max(terrainY, cabinFloorY) : terrainY;
  }

  private resolveSurfaceActorCollision(x: number, z: number, actorRadius: number): { x: number; z: number } {
    let rx = x;
    let rz = z;

    for (const c of this.world.cylColliders) {
      const dx = rx - c.x;
      const dz = rz - c.z;
      const minD = c.radius + actorRadius;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 0.00001) {
        const d = Math.sqrt(d2);
        const push = minD - d;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      }
    }

    for (let pass = 0; pass < 2; pass++) {
      for (const b of this.world.boxColliders) {
        if (b.kind !== 'shelterWall' && b.kind !== 'rock') continue;
        const c = Math.cos(b.rotation);
        const s = Math.sin(b.rotation);
        const dx = rx - b.x;
        const dz = rz - b.z;
        const lx = dx * c - dz * s;
        const lz = dx * s + dz * c;
        const ex = b.halfW + actorRadius;
        const ez = b.halfD + actorRadius;
        if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
          const penX = ex - Math.abs(lx);
          const penZ = ez - Math.abs(lz);
          let nlx = lx;
          let nlz = lz;
          if (penX < penZ) {
            nlx = lx >= 0 ? ex : -ex;
          } else {
            nlz = lz >= 0 ? ez : -ez;
          }
          const dlx = nlx - lx;
          const dlz = nlz - lz;
          rx += dlx * c + dlz * s;
          rz += -dlx * s + dlz * c;
        }
      }
    }

    return this.world.endlessWorld.resolveCollisions(rx, rz, actorRadius);
  }

  private fireBowArrow(slotIdx: number): boolean {
    if (countItemInSlots(this.slots, 'arrows') <= 0) {
      this.showToast('Out of arrows! Craft Arrows from Sticks, Flint & Feathers.', 'warning');
      return false;
    }
    this.slots = removeItemFromSlots(this.slots, 'arrows', 1).slots;
    this.hotbar = cleanupHotbar(this.hotbar, this.slots);
    this.damageSlotDurability(slotIdx, SURVIVAL_BALANCE.durabilityLoss.bowShot);
    this.syncEquippedFromHotbar();

    this.useAnimKind = 'bow';
    this.useAnimTimer = 0.36;
    this.audio.playBowShoot();

    this.camera.getWorldDirection(_rayDir);
    _right.crossVectors(_rayDir, _up).normalize();
    const arrowMesh = createArrowProjectileMesh(this.textures);
    arrowMesh.position.set(
      this.camera.position.x + _rayDir.x * 0.55 + _right.x * 0.08,
      this.camera.position.y + _rayDir.y * 0.55 - 0.06,
      this.camera.position.z + _rayDir.z * 0.55 + _right.z * 0.08,
    );
    const vel = _rayDir.clone().multiplyScalar(38.0);
    vel.y += 1.4;
    arrowMesh.lookAt(
      arrowMesh.position.x - vel.x,
      arrowMesh.position.y - vel.y,
      arrowMesh.position.z - vel.z,
    );
    const targetGroup = this.inCave ? this.caveSystem.interiorGroup : this.scene;
    targetGroup.add(arrowMesh);
    this.flyingArrows.push({ mesh: arrowMesh, vel, stuck: false, life: 6.5 });
    this.emitHud();
    return true;
  }

  private handleAnimalHitResult(
    hit: {
      species?: string;
      repelled?: boolean;
      killed?: boolean;
      loot?: AnimalLootDrop[];
      x?: number;
      y?: number;
      z?: number;
    },
    dirX: number,
    dirZ: number,
  ): void {
    const bx = hit.x ?? this.playerPos.x + dirX * 1.4;
    const by = hit.y ?? this.playerPos.y + 0.85;
    const bz = hit.z ?? this.playerPos.z + dirZ * 1.4;
    this.spawnBloodBurst(bx, by, bz, dirX, dirZ);
    this.audio.playPositionalAnimalHit((hit.species as 'deer' | 'rabbit' | 'wolf' | 'bear') || 'wolf', bx, by, bz);

    if (hit.killed && hit.loot && hit.loot.length > 0) {
      hit.loot.forEach((drop, idx) => {
        const ang = idx * 1.7 + Math.random() * 0.6;
        this.spawnDroppedItem(
          drop.itemId,
          drop.qty,
          bx + Math.cos(ang) * 0.55,
          bz + Math.sin(ang) * 0.55,
          `hunt_${++this.droppedSeq}_${Date.now()}_${idx}`,
        );
      });
      this.showToast(`Hunted the ${hit.species}! Collect Meat & Hide drops.`, 'success');
    } else if (hit.species) {
      this.showToast(
        hit.repelled ? `Fended off the ${hit.species}!` : `Struck the ${hit.species}.`,
        'success',
      );
    }
  }

  private chopTree(treeId: string): boolean {
    // Shared animation lock — ignore stacked clicks/taps until swing finishes
    if (this.swingState !== 'idle') return false;
    const active = this.getActiveHotbarSlot();
    if (!active || (active.itemId !== 'axe' && active.itemId !== 'iron_axe')) {
      this.showToast('Equip your Axe on the hotbar to chop trees.', 'warning');
      return false;
    }
    if ((active.durability ?? 100) <= 0) {
      this.showToast(`Your ${ITEM_DEFS[active.itemId].shortName} is broken! Craft a replacement.`, 'warning');
      return false;
    }
    const tree = this.findChoppableTree(treeId);
    if (!tree || tree.harvested) return false;

    const slotIdx = this.slots.findIndex((s) => s?.uid === active.uid);
    this.spendStamina(SURVIVAL_BALANCE.stamina.chopSwingCost);
    this.swingState = 'windup';
    this.swingMode = 'chop';
    this.swingElapsed = 0;
    this.swingDuration = SURVIVAL_BALANCE.chopSwing.duration;
    this.swingImpactDone = false;
    this.swingWhooshPlayed = false;
    this.swingTargetTreeId = treeId;
    this.swingTargetRock = null;
    this.swingSlotIdx = slotIdx;
    return true;
  }

  private mineRock(rock: CylinderCollider): boolean {
    if (this.swingState !== 'idle') return false;
    const active = this.getActiveHotbarSlot();
    if (!active || active.itemId !== 'pickaxe') {
      this.showToast('Equip your Pickaxe to mine boulders.', 'warning');
      return false;
    }
    if ((active.durability ?? 100) <= 0) {
      this.showToast('Your pickaxe is broken! Craft a new Pickaxe.', 'warning');
      return false;
    }
    if ((this.minedRockCounts.get(rock.id) ?? 0) >= 4) {
      this.showToast('This boulder has already been mined dry.', 'info');
      return false;
    }
    const slotIdx = this.slots.findIndex((s) => s?.uid === active.uid);
    this.spendStamina(SURVIVAL_BALANCE.stamina.chopSwingCost);
    this.swingState = 'windup';
    this.swingMode = 'mine';
    this.swingElapsed = 0;
    this.swingDuration = SURVIVAL_BALANCE.chopSwing.duration;
    this.swingImpactDone = false;
    this.swingWhooshPlayed = false;
    this.swingTargetTreeId = null;
    this.swingTargetRock = rock;
    this.swingSlotIdx = slotIdx;
    return true;
  }

  /** Triggered strictly ONCE at the impact moment when tool head reaches trunk, rock, or wildlife. */
  private resolveSwingImpact(): void {
    if (this.swingImpactDone) return;
    this.swingImpactDone = true;

    if (this.swingMode === 'chop' && this.swingTargetTreeId) {
      const tree = this.findChoppableTree(this.swingTargetTreeId);
      if (!tree || tree.harvested) return;

      // Verify axe-to-trunk collision at impact frame using XZ-normalized ray (works at ANY camera pitch!)
      const dx = tree.x - this.playerPos.x;
      const dz = tree.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      this.camera.getWorldDirection(_rayDir);
      const xzLen = Math.hypot(_rayDir.x, _rayDir.z);
      const nx = xzLen > 0.05 ? _rayDir.x / xzLen : -Math.sin(this.yaw);
      const nz = xzLen > 0.05 ? _rayDir.z / xzLen : -Math.cos(this.yaw);
      const proj = dx * nx + dz * nz;
      const perp = Math.abs(dx * nz - dz * nx);
      const lookDot = proj / Math.max(0.01, dist);
      const minDot = dist < 2.2 + tree.radius ? 0.25 : 0.42;
      if (dist > 4.35 + tree.radius + SURVIVAL_BALANCE.chopSwing.maxReachExtra || (lookDot < minDot && perp > tree.radius + 0.95)) {
        return; // Whiffed — zero durability lost!
      }

      const activeSlot = this.swingSlotIdx >= 0 ? this.slots[this.swingSlotIdx] : null;
      const isIronAxe = activeSlot?.itemId === 'iron_axe';
      const isGoldAxe = activeSlot?.itemId === 'gold_axe';
      if (activeSlot?.itemId === 'axe') {
        this.damageSlotDurability(this.swingSlotIdx, SURVIVAL_BALANCE.durabilityLoss.axeTreeHit);
      } else if (isIronAxe) {
        this.damageSlotDurability(this.swingSlotIdx, SURVIVAL_BALANCE.durabilityLoss.ironAxeTreeHit);
      } else if (isGoldAxe) {
        this.damageSlotDurability(this.swingSlotIdx, SURVIVAL_BALANCE.durabilityLoss.goldAxeTreeHit);
      }

      tree.hp = Math.max(0, tree.hp - (isGoldAxe ? 3 : isIronAxe ? 2 : 1));
      this.swingRecoil = 0.042;
      this.audio.playPositionalChop(tree.x, tree.y + 1.2, tree.z);
      this.updateTreeCutNotch(tree);

      if (tree.hp > 0) {
        this.emitHud();
        return;
      }

      // Tree felled — remove trunk notch, play wood crack, swap to stump & grounded falling tree
      tree.harvested = true;
      tree.woodLeft = 0;
      this.summary.treesFelled += 1;
      this.removeTreeCutNotch(tree.id);
      this.audio.playPositionalWoodCrack(tree.x, tree.y + 1.5, tree.z);
      this.hideInstancedTreeAndAddStump(tree);
      this.multiplayer?.sendTreeHarvested(tree.id);
      this.spawnFallingTree(tree);
      const stickCount = getTreeFellStickCount(tree.kind, tree.scale);
      const stickPos = pushPointOutsideCrashHull(
        tree.x + (Math.random() - 0.5) * 1.4,
        tree.z + (Math.random() - 0.5) * 1.4,
        this.world.boxColliders,
        0.45,
      );
      this.spawnDroppedItem(
        'sticks',
        stickCount,
        stickPos.x,
        stickPos.z,
        `sticks_${++this.droppedSeq}_${Date.now()}`,
      );
      if (tree.kind === 'pine' && Math.random() < 0.65) {
        this.spawnDroppedItem(
          'pine_resin',
          1,
          tree.x + (Math.random() - 0.5) * 1.1,
          tree.z + (Math.random() - 0.5) * 1.1,
          `resin_${++this.droppedSeq}_${Date.now()}`,
        );
      } else if (tree.kind === 'deciduous' && Math.random() < 0.4) {
        this.spawnDroppedItem(
          'feathers',
          2,
          tree.x + (Math.random() - 0.5) * 1.1,
          tree.z + (Math.random() - 0.5) * 1.1,
          `feathers_${++this.droppedSeq}_${Date.now()}`,
        );
      }
      this.showToast('Timber! Collect the fallen logs & sticks.', 'success');
      this.emitHud();
      return;
    }

    if (this.swingMode === 'mine' && this.swingTargetRock) {
      const rock = this.swingTargetRock;
      const dx = rock.x - this.playerPos.x;
      const dz = rock.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 4.4 + rock.radius) return;

      const prevCount = this.minedRockCounts.get(rock.id) ?? 0;
      if (prevCount >= 4) return;
      this.minedRockCounts.set(rock.id, prevCount + 1);

      if (this.swingSlotIdx >= 0 && this.slots[this.swingSlotIdx]?.itemId === 'pickaxe') {
        this.damageSlotDurability(this.swingSlotIdx, SURVIVAL_BALANCE.durabilityLoss.pickaxeRockHit);
      }
      const boulderDrop = rollSurfaceBoulderDrop(Math.random());
      const hitFlint = boulderDrop.kind === 'flint';
      this.audio.playPickaxeMine(hitFlint);
      this.swingRecoil = 0.036;

      const ang = Math.atan2(this.playerPos.x - rock.x, this.playerPos.z - rock.z);
      const hx = rock.x + Math.sin(ang) * (rock.radius * 0.85);
      const hy = getTerrainHeight(rock.x, rock.z) + 0.65;
      const hz = rock.z + Math.cos(ang) * (rock.radius * 0.85);
      this.spawnChopBurst(hx, hy, hz, ang);

      const grantOrDrop = (itemId: ItemId, qty: number, label: string) => {
        if (!this.tryCollectItem(itemId, qty, label)) {
          this.spawnDroppedItem(itemId, qty, hx, hz, `mine_${++this.droppedSeq}_${Date.now()}`);
        }
      };
      if (hitFlint) {
        grantOrDrop('flint', 1, 'Mined +1 Flint & +1 Stone!');
        if (getAvailableSpaceForItem(this.slots, 'stone') > 0) {
          this.slots = addItemToSlots(this.slots, 'stone', 1).slots;
        }
      } else {
        grantOrDrop('stone', 2, 'Mined +2 Stone!');
      }
      this.emitHud();
      return;
    }

    if (this.swingMode === 'defense') {
      this.camera.getWorldDirection(_rayDir);
      const dmg =
        this.equippedTool === 'gold_axe' || this.equippedTool === 'gold_pickaxe'
          ? 34
          : this.equippedTool === 'skull_club'
            ? 32
            : this.equippedTool === 'spear' || this.equippedTool === 'iron_pickaxe'
              ? 28
              : this.equippedTool === 'iron_axe'
                ? 26
                : this.equippedTool === 'pickaxe'
                  ? 22
                  : 18;
      const range = this.equippedTool === 'spear' ? 4.4 : 3.6;

      // Underground cave: mine iron/gold ore veins and battle Mystic Cannibals + Storm Oracle boss!
      if (this.inCave) {
        if (
          this.equippedTool === 'pickaxe' ||
          this.equippedTool === 'iron_pickaxe' ||
          this.equippedTool === 'gold_pickaxe'
        ) {
          const tier = this.equippedTool === 'gold_pickaxe' ? 3 : this.equippedTool === 'iron_pickaxe' ? 2 : 1;
          const oreRes = this.caveSystem.mineNearestOre(this.playerPos, _rayDir, tier, this.activeCaveId);
          if (oreRes.hit) {
            this.audio.playPickaxeMine(true);
            this.swingRecoil = 0.036;
            if (this.swingSlotIdx >= 0) {
              const loss =
                tier === 3
                  ? SURVIVAL_BALANCE.durabilityLoss.goldPickaxeRockHit
                  : tier === 2
                    ? SURVIVAL_BALANCE.durabilityLoss.ironPickaxeRockHit
                    : SURVIVAL_BALANCE.durabilityLoss.pickaxeRockHit;
              this.damageSlotDurability(this.swingSlotIdx, loss);
            }
            if (oreRes.mined && oreRes.type) {
              const qty = oreRes.qty ?? 1;
              const label = `Mined +${qty} ${ITEM_DEFS[oreRes.type].shortName}! Smelt in a Stone Furnace.`;
              if (!this.tryCollectItem(oreRes.type, qty, label)) {
                this.spawnDroppedItem(
                  oreRes.type,
                  qty,
                  oreRes.x ?? this.playerPos.x,
                  oreRes.z ?? this.playerPos.z,
                  `cave_ore_${++this.droppedSeq}_${Date.now()}`,
                );
              }
            }
            this.emitHud();
            return;
          }
        }
        const caveHit = this.caveSystem.damageEnemyInArc(this.playerPos, _rayDir, dmg, range, false);
        if (caveHit.hit && caveHit.enemy) {
          this.swingRecoil = 0.034;
          this.audio.playPositionalChop(caveHit.enemy.x, CAVE_FLOOR_Y + 1.1, caveHit.enemy.z);
          if (this.swingSlotIdx >= 0) {
            const slot = this.slots[this.swingSlotIdx];
            const loss =
              slot?.itemId === 'gold_axe'
                ? SURVIVAL_BALANCE.durabilityLoss.goldAxeWildlifeHit
                : slot?.itemId === 'iron_axe'
                  ? SURVIVAL_BALANCE.durabilityLoss.ironAxeWildlifeHit
                  : slot?.itemId === 'skull_club'
                    ? SURVIVAL_BALANCE.durabilityLoss.skullClubHit
                    : slot?.itemId === 'spear'
                      ? SURVIVAL_BALANCE.durabilityLoss.spearWildlifeHit
                      : SURVIVAL_BALANCE.durabilityLoss.axeWildlifeHit;
            this.damageSlotDurability(this.swingSlotIdx, loss);
          }
          if (caveHit.killed && caveHit.drops) {
            for (const d of caveHit.drops) {
              this.spawnDroppedItem(
                d.itemId,
                d.qty,
                caveHit.enemy.x + (Math.random() - 0.5) * 1.2,
                caveHit.enemy.z + (Math.random() - 0.5) * 1.2,
                `cave_drop_${++this.droppedSeq}_${Date.now()}`,
              );
            }
            const relicLabel = caveHit.enemy.bossKind === 'amarok' ? 'Staff of Fire' : 'Lightning Staff';
            this.showToast(
              caveHit.enemy.isBoss
                ? `Slayed ${caveHit.enemy.name}! Claim the ${relicLabel}!`
                : `Defeated ${caveHit.enemy.name}! Collected skull & bone drops.`,
              'success',
            );
          } else {
            this.showToast(`Hit ${caveHit.enemy.name} (-${dmg})`, 'info');
          }
          this.emitHud();
          return;
        }
        return;
      }

      // Surface Nighttime Cannibal combat!
      const surfCanHit = this.caveSystem.damageEnemyInArc(this.playerPos, _rayDir, dmg, range, true);
      if (surfCanHit.hit && surfCanHit.enemy) {
        this.swingRecoil = 0.032;
        this.audio.playPositionalChop(surfCanHit.enemy.x, surfCanHit.enemy.y + 1.1, surfCanHit.enemy.z);
        if (this.swingSlotIdx >= 0) {
          this.damageSlotDurability(this.swingSlotIdx, SURVIVAL_BALANCE.durabilityLoss.axeWildlifeHit);
        }
        if (surfCanHit.killed && surfCanHit.drops) {
          for (const d of surfCanHit.drops) {
            this.spawnDroppedItem(
              d.itemId,
              d.qty,
              surfCanHit.enemy.x + (Math.random() - 0.5) * 1.2,
              surfCanHit.enemy.z + (Math.random() - 0.5) * 1.2,
              `surf_can_${++this.droppedSeq}_${Date.now()}`,
            );
          }
          this.showToast(`Defeated ${surfCanHit.enemy.name}!`, 'success');
        } else {
          this.showToast(`Hit ${surfCanHit.enemy.name} (-${dmg})`, 'info');
        }
        this.emitHud();
        return;
      }

      const hit = this.wildlife.strikeNearPlayer(this.playerPos, _rayDir, range, dmg);

      // Zero durability drain when swinging into empty air!
      if (hit.hit && this.swingSlotIdx >= 0) {
        const slot = this.slots[this.swingSlotIdx];
        if (slot?.itemId === 'axe') {
          this.damageSlotDurability(this.swingSlotIdx, SURVIVAL_BALANCE.durabilityLoss.axeWildlifeHit);
        } else if (slot?.itemId === 'iron_axe') {
          this.damageSlotDurability(this.swingSlotIdx, SURVIVAL_BALANCE.durabilityLoss.ironAxeWildlifeHit);
        } else if (slot?.itemId === 'gold_axe') {
          this.damageSlotDurability(this.swingSlotIdx, SURVIVAL_BALANCE.durabilityLoss.goldAxeWildlifeHit);
        } else if (slot?.itemId === 'pickaxe' || slot?.itemId === 'iron_pickaxe' || slot?.itemId === 'gold_pickaxe') {
          this.damageSlotDurability(this.swingSlotIdx, SURVIVAL_BALANCE.durabilityLoss.pickaxeWildlifeHit);
        } else if (slot?.itemId === 'skull_club') {
          this.damageSlotDurability(this.swingSlotIdx, SURVIVAL_BALANCE.durabilityLoss.skullClubHit);
        } else if (slot?.itemId === 'spear') {
          this.damageSlotDurability(this.swingSlotIdx, SURVIVAL_BALANCE.durabilityLoss.spearWildlifeHit);
        }
        this.swingRecoil = 0.028;
      }

      if (hit.hit && hit.species) {
        this.handleAnimalHitResult(hit, _rayDir.x, _rayDir.z);
        this.emitHud();
        return;
      }

      // Spear fishing: thrusting spear near swimming fish in water catches it!
      if (this.equippedTool === 'spear' && this.world?.fishes?.length) {
        for (const fish of this.world.fishes) {
          if (fish.caughtCooldown > 0 || !fish.mesh.visible) continue;
          const fdx = fish.mesh.position.x - this.playerPos.x;
          const fdz = fish.mesh.position.z - this.playerPos.z;
          const fDist = Math.hypot(fdx, fdz);
          if (fDist < 3.9) {
            const dot = (fdx * _rayDir.x + fdz * _rayDir.z) / Math.max(0.01, fDist);
            if (dot > 0.42) {
              fish.caughtCooldown = 28;
              fish.mesh.visible = false;
              if (this.swingSlotIdx >= 0) {
                this.damageSlotDurability(this.swingSlotIdx, SURVIVAL_BALANCE.fishing.spearDurabilityPerFish);
              }
              this.audio.playWaterSplash(false);
              this.audio.playFishingCatch();
              this.tryCollectItem('raw_fish', 1, `Speared a fresh ${fish.species}! Cook at a campfire.`);
              this.emitHud();
              return;
            }
          }
        }
      }

      this.tryBreakNearbyBush();
    }
  }

  private getTotalGameHours(): number {
    return getTotalGameHours(this.day, this.timeOfDay);
  }

  private breakCoreBush(node: ResourceNode): void {
    if (node.broken) return;
    const hadBerries = !node.harvested && isBerryBushType(node.type);
    node.broken = true;
    node.harvested = true;
    node.regrowAtHours = undefined;
    node.mesh.visible = false;
    if (node.berriesGroup) node.berriesGroup.visible = false;
    this.world.cylColliders = this.world.cylColliders.filter((c) => c.id !== `${node.id}_col`);
    this.audio.playPositionalChop(node.x, node.y + 0.5, node.z);
    if (hadBerries && isBerryBushType(node.type)) {
      this.tryCollectItem(node.type, 1, `Cut bush: +1 ${ITEM_DEFS[node.type].shortName} & +2 Fiber`);
    }
    this.tryCollectItem('fiber', 2, 'Cleared bush: +2 Plant Fiber (craft Rope)');
    this.multiplayer?.sendNodeHarvested(node.id);
    this.emitHud();
  }

  private tryBreakNearbyBush(): boolean {
    if (this.inCave) return false;
    this.camera.getWorldDirection(_rayDir);

    // Break core berry or fiber bushes (even if berries were already picked!)
    for (const node of this.world.resourceNodes) {
      if (node.broken) continue;
      if (node.type !== 'fiber' && !isBerryBushType(node.type)) {
        continue;
      }
      if (node.type === 'fiber' && node.harvested) continue;
      const bdx = node.x - this.playerPos.x;
      const bdz = node.z - this.playerPos.z;
      const bDist = Math.hypot(bdx, bdz);
      if (bDist < 3.2) {
        const dot = (bdx * _rayDir.x + bdz * _rayDir.z) / Math.max(0.01, bDist);
        if (bDist < 1.45 || dot > 0.42) {
          this.breakCoreBush(node);
          return true;
        }
      }
    }

    // Break endless-world berry bushes even when empty!
    const endlessBerries = this.world.endlessWorld.getNearbyBerryNodes(this.playerPos.x, this.playerPos.z, 3.4, true);
    for (const eb of endlessBerries) {
      if (eb.broken) continue;
      const bdx = eb.x - this.playerPos.x;
      const bdz = eb.z - this.playerPos.z;
      const bDist = Math.hypot(bdx, bdz);
      if (bDist < 3.3) {
        const dot = (bdx * _rayDir.x + bdz * _rayDir.z) / Math.max(0.01, bDist);
        if (bDist < 1.45 || dot > 0.42) {
          const hadBerries = !eb.harvested;
          this.world.endlessWorld.markBushBroken(eb);
          this.audio.playPositionalChop(eb.x, eb.y + 0.5, eb.z);
          if (hadBerries) {
            this.tryCollectItem(eb.type, 1, `Cut bush: +1 ${ITEM_DEFS[eb.type].shortName} & +2 Fiber`);
          }
          this.tryCollectItem('fiber', 2, 'Cleared bush: +2 Plant Fiber');
          this.multiplayer?.sendNodeHarvested(eb.id);
          this.emitHud();
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Swaps an untouched instanced tree seamlessly on Hit 1 to a live carved ActiveCarvedTree mesh
   * with a TRUE open-air see-through V-notch wedge cut progressively straight through the front.
   */
  private updateTreeCutNotch(tree: ChoppableTree): void {
    const progress = THREE.MathUtils.clamp((tree.maxHp - tree.hp) / Math.max(1, tree.maxHp - 1), 0.22, 1.0);
    let rec = this.treeCutMarks.get(tree.id);
    if (!rec) {
      const cutAngle = Math.atan2(this.playerPos.x - tree.x, this.playerPos.z - tree.z);
      // Hide untouched instanced trunk/canopy seamlessly (zero visual pop!)
      if ('chunkKey' in tree) {
        this.world.endlessWorld.hideTreeInstance(tree);
      } else {
        const zero = new THREE.Matrix4().makeScale(0, 0, 0);
        if (tree.kind === 'pine') {
          this.world.pineTrunks.setMatrixAt(tree.instanceIndex, zero);
          this.world.pineCanopies.setMatrixAt(tree.instanceIndex, zero);
          this.world.pineTrunks.instanceMatrix.needsUpdate = true;
          this.world.pineCanopies.instanceMatrix.needsUpdate = true;
        } else {
          this.world.decTrunks.setMatrixAt(tree.instanceIndex, zero);
          this.world.decCanopies.setMatrixAt(tree.instanceIndex, zero);
          this.world.decTrunks.instanceMatrix.needsUpdate = true;
          this.world.decCanopies.instanceMatrix.needsUpdate = true;
        }
      }
      rec = createActiveCarvedTree(
        this.textures,
        tree.id,
        tree.kind,
        tree.scale,
        tree.height,
        tree.x,
        tree.y,
        tree.z,
        cutAngle,
      );
      this.scene.add(rec.group);
      this.treeCutMarks.set(tree.id, rec);
    }

    if ('chunkKey' in tree) {
      this.world.endlessWorld.recordTreeDamage(tree);
    }

    updateActiveCarvedTreeNotch(rec, progress);
    // Damped trunk impact wobble + subtle creaking sound when nearing collapse
    rec.wobbleAmp = Math.min(0.11, 0.035 + progress * 0.065);
    rec.wobblePhase = 0;
    if (progress >= 0.68 && tree.hp > 0) {
      this.audio.playPositionalWoodCrack(tree.x, tree.y + 1.15, tree.z);
    }

    // Emit realistic tapered wood splinters & fine sawdust from exact cut face
    const hitX = tree.x + Math.sin(rec.cutAngle) * (rec.cutRadius * 0.98);
    const hitY = tree.y + rec.cutY;
    const hitZ = tree.z + Math.cos(rec.cutAngle) * (rec.cutRadius * 0.98);
    this.spawnChopBurst(hitX, hitY, hitZ, rec.cutAngle);
  }

  private removeTreeCutNotch(treeId: string): void {
    const rec = this.treeCutMarks.get(treeId);
    if (!rec) return;
    this.scene.remove(rec.group);
    disposeActiveCarvedTree(rec);
    this.treeCutMarks.delete(treeId);
  }

  /** Realistic wood splinters, bark slivers, and soft drifting sawdust (shared assets, capped bursts). */
  private spawnChopBurst(x: number, y: number, z: number, outAngle: number): void {
    // Cap concurrent bursts to avoid particle/draw-call spikes during rapid chopping
    while (this.chopBursts.length >= 6) {
      const oldest = this.chopBursts.shift();
      if (oldest) {
        if (oldest.sawdust) {
          oldest.sawdust.geometry.dispose();
          (oldest.sawdust.material as THREE.Material).dispose();
        }
        this.scene.remove(oldest.group);
      }
    }

    if (!this.chopSplinterGeo) {
      const geo = new THREE.ConeGeometry(0.018, 0.13, 4);
      geo.scale(1.2, 1.0, 0.35);
      this.chopSplinterGeo = geo;
    }
    if (!this.chopSapMat) {
      this.chopSapMat = new THREE.MeshStandardMaterial({ color: 0xd9b27c, roughness: 0.86 });
    }
    if (!this.chopHeartMat) {
      this.chopHeartMat = new THREE.MeshStandardMaterial({ color: 0xba8b54, roughness: 0.9 });
    }
    if (!this.chopBarkMat) {
      this.chopBarkMat = new THREE.MeshStandardMaterial({ color: 0x573d28, roughness: 0.96 });
    }

    const group = new THREE.Group();
    group.position.set(x, y, z);
    const particles: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; rot: THREE.Vector3 }> = [];

    const count = this.settings.graphicsQuality === 'low' ? 10 : 18;
    for (let i = 0; i < count; i++) {
      const mat = i % 4 === 0 ? this.chopBarkMat : i % 2 === 0 ? this.chopSapMat : this.chopHeartMat;
      const mesh = new THREE.Mesh(this.chopSplinterGeo, mat);
      const spread = (Math.random() - 0.5) * 1.45;
      const spd = 1.4 + Math.random() * 2.5;
      const a = outAngle + spread;
      const vel = new THREE.Vector3(
        Math.sin(a) * spd,
        0.9 + Math.random() * 2.1,
        Math.cos(a) * spd,
      );
      const rot = new THREE.Vector3(
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 16,
      );
      mesh.scale.setScalar(0.75 + Math.random() * 0.65);
      group.add(mesh);
      particles.push({ mesh, vel, rot });
    }

    // Fine tan sawdust cloud drifting outward & gently settling
    const dustCount = this.settings.graphicsQuality === 'low' ? 14 : 28;
    const dustPos = new Float32Array(dustCount * 3);
    const dustVel = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const a = outAngle + (Math.random() - 0.5) * 1.6;
      const spd = 0.5 + Math.random() * 1.4;
      dustPos[i * 3] = (Math.random() - 0.5) * 0.14;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * 0.12;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 0.14;
      dustVel[i * 3] = Math.sin(a) * spd;
      dustVel[i * 3 + 1] = 0.35 + Math.random() * 0.9;
      dustVel[i * 3 + 2] = Math.cos(a) * spd;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const sawdust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: 0xd8be94,
        size: 0.085,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    group.add(sawdust);

    this.scene.add(group);
    this.chopBursts.push({ group, particles, sawdust, sawdustVel: dustVel, age: 0, life: 0.72 });
  }

  /** Vivid 3D crimson blood droplet & fine mist spray on wildlife strikes (shared assets, capped bursts). */
  private spawnBloodBurst(x: number, y: number, z: number, dirX: number, dirZ: number): void {
    while (this.bloodBursts.length >= 6) {
      const oldest = this.bloodBursts.shift();
      if (oldest) {
        if (oldest.mist) {
          oldest.mist.geometry.dispose();
          (oldest.mist.material as THREE.Material).dispose();
        }
        this.scene.remove(oldest.group);
      }
    }

    if (!this.bloodDropGeo) {
      this.bloodDropGeo = new THREE.SphereGeometry(0.032, 6, 5);
    }
    if (!this.bloodDarkMat) {
      this.bloodDarkMat = new THREE.MeshStandardMaterial({
        color: 0x6e0808,
        roughness: 0.25,
        metalness: 0.08,
        transparent: true,
        opacity: 0.96,
      });
    }
    if (!this.bloodBrightMat) {
      this.bloodBrightMat = new THREE.MeshStandardMaterial({
        color: 0xc21414,
        roughness: 0.22,
        metalness: 0.05,
        transparent: true,
        opacity: 0.96,
      });
    }

    const group = new THREE.Group();
    group.position.set(x, y, z);
    const outAngle = Math.atan2(dirX, dirZ);
    const drops: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3 }> = [];
    const count = this.settings.graphicsQuality === 'low' ? 10 : 18;
    for (let i = 0; i < count; i++) {
      const mat = i % 3 === 0 ? this.bloodDarkMat : this.bloodBrightMat;
      const mesh = new THREE.Mesh(this.bloodDropGeo, mat);
      const spread = (Math.random() - 0.5) * 1.9;
      const spd = 1.4 + Math.random() * 3.1;
      const a = outAngle + spread;
      const vel = new THREE.Vector3(
        Math.sin(a) * spd,
        0.9 + Math.random() * 2.5,
        Math.cos(a) * spd,
      );
      mesh.scale.setScalar(0.7 + Math.random() * 1.15);
      group.add(mesh);
      drops.push({ mesh, vel });
    }

    const mistCount = this.settings.graphicsQuality === 'low' ? 12 : 24;
    const mistPos = new Float32Array(mistCount * 3);
    const mistVel = new Float32Array(mistCount * 3);
    for (let i = 0; i < mistCount; i++) {
      const a = outAngle + (Math.random() - 0.5) * 2.4;
      const spd = 0.6 + Math.random() * 1.85;
      mistPos[i * 3] = (Math.random() - 0.5) * 0.16;
      mistPos[i * 3 + 1] = (Math.random() - 0.5) * 0.16;
      mistPos[i * 3 + 2] = (Math.random() - 0.5) * 0.16;
      mistVel[i * 3] = Math.sin(a) * spd;
      mistVel[i * 3 + 1] = 0.35 + Math.random() * 1.15;
      mistVel[i * 3 + 2] = Math.cos(a) * spd;
    }
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
    const mist = new THREE.Points(
      mistGeo,
      new THREE.PointsMaterial({
        color: 0xb31212,
        size: 0.11,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    group.add(mist);

    this.scene.add(group);
    this.bloodBursts.push({ group, drops, mist, mistVel, age: 0, life: 0.68 });
  }

  private hideInstancedTreeAndAddStump(tree: ChoppableTree): void {
    if ('chunkKey' in tree) {
      this.world.endlessWorld.hideTreeInstance(tree);
      this.world.endlessWorld.markTreeHarvested(tree);
    } else {
      const zero = new THREE.Matrix4().makeScale(0, 0, 0);
      if (tree.kind === 'pine') {
        this.world.pineTrunks.setMatrixAt(tree.instanceIndex, zero);
        this.world.pineCanopies.setMatrixAt(tree.instanceIndex, zero);
        this.world.pineTrunks.instanceMatrix.needsUpdate = true;
        this.world.pineCanopies.instanceMatrix.needsUpdate = true;
      } else {
        this.world.decTrunks.setMatrixAt(tree.instanceIndex, zero);
        this.world.decCanopies.setMatrixAt(tree.instanceIndex, zero);
        this.world.decTrunks.instanceMatrix.needsUpdate = true;
        this.world.decCanopies.instanceMatrix.needsUpdate = true;
      }
      this.world.cylColliders = this.world.cylColliders.filter((c) => c.id !== tree.id);
    }

    const stumpRadius = (tree.kind === 'pine' ? 0.415 : 0.31) * tree.scale;
    const stump = createTreeStumpMesh(this.textures, stumpRadius);
    stump.position.set(tree.x, tree.y, tree.z);
    this.scene.add(stump);
    this.treeStumps.push(stump);
  }

  private spawnFallingTree(tree: ChoppableTree): void {
    const group = new THREE.Group();
    const barkMat = new THREE.MeshStandardMaterial({
      map: this.textures.pineBarkColor,
      normalMap: this.textures.pineBarkNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.94,
      color: tree.kind === 'pine' ? 0x6f553f : 0x7a6d5a,
    });
    const cutMat = new THREE.MeshStandardMaterial({
      map: getTreeCutRingTexture(),
      roughness: 0.84,
      color: 0xf0dfca,
    });

    const baseR = (tree.kind === 'pine' ? 0.415 : 0.31) * tree.scale;
    const topR = (tree.kind === 'pine' ? 0.045 : 0.14) * tree.scale;
    const trunkH = tree.kind === 'pine' ? tree.height * 0.72 : 4.15 * tree.scale;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(topR, baseR, trunkH, 12),
      [barkMat, barkMat, cutMat],
    );
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    if (tree.kind === 'pine') {
      const boughMat = new THREE.MeshStandardMaterial({
        map: this.textures.pineBranchCard,
        alphaTest: 0.38,
        side: THREE.DoubleSide,
        roughness: 0.86,
        color: 0x3b5932,
      });
      const tiers = 5;
      for (let t = 0; t < tiers; t++) {
        const yPos = trunkH * (0.36 + (t / (tiers - 1)) * 0.62);
        const span = tree.radius * (9.5 - t * 1.45);
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2 + t * 0.55;
          const card = new THREE.Mesh(new THREE.PlaneGeometry(span, span * 0.62), boughMat);
          card.position.set(Math.cos(ang) * span * 0.22, yPos, Math.sin(ang) * span * 0.22);
          card.rotation.set(0.32, -ang + Math.PI / 2, 0.14);
          card.castShadow = true;
          group.add(card);
        }
      }
    } else {
      const leafMat = new THREE.MeshStandardMaterial({
        map: this.textures.deciduousLeafCard,
        alphaTest: 0.38,
        side: THREE.DoubleSide,
        roughness: 0.82,
        color: 0x5c7d3c,
      });
      const crownSpan = tree.radius * 10.5;
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const card = new THREE.Mesh(new THREE.PlaneGeometry(crownSpan, crownSpan * 0.8), leafMat);
        card.position.set(
          Math.cos(ang) * tree.radius * 1.4,
          trunkH * 0.88 + (k % 2) * 0.55,
          Math.sin(ang) * tree.radius * 1.4,
        );
        card.rotation.set((k % 2 === 0 ? 0.25 : -0.25), ang, 0.18);
        card.castShadow = true;
        group.add(card);
      }
    }

    // Fall away from the player
    let fx = tree.x - this.playerPos.x;
    let fz = tree.z - this.playerPos.z;
    const len = Math.hypot(fx, fz) || 1;
    fx /= len;
    fz /= len;

    group.position.set(tree.x, tree.y + 0.74, tree.z);
    this.scene.add(group);

    const ftId = `ft_${++this.fallingTreeSeq}`;
    const runtime: FallingTreeRuntime = {
      id: ftId,
      group,
      fallDirX: fx,
      fallDirZ: fz,
      angle: 0,
      angVel: 0.18,
      targetAngle: Math.PI / 2 - 0.05,
      height: tree.height,
      x: tree.x,
      y: tree.y,
      z: tree.z,
      bounced: false,
      settleTimer: 0.65,
      usePhysics: false,
    };

    if (this.physics.isReady()) {
      runtime.usePhysics = this.physics.spawnFallingTree(
        ftId,
        group,
        tree.x,
        tree.y,
        tree.z,
        tree.height,
        tree.radius,
        fx,
        fz,
        (impactPos) => {
          if (runtime.bounced) return;
          runtime.bounced = true;
          this.audio.playPositionalTreeImpact(impactPos.x, impactPos.y, impactPos.z);
          this.spawnChopBurst(
            runtime.x + runtime.fallDirX * (runtime.height * 0.42),
            getTerrainHeight(
              runtime.x + runtime.fallDirX * (runtime.height * 0.42),
              runtime.z + runtime.fallDirZ * (runtime.height * 0.42),
            ) + 0.35,
            runtime.z + runtime.fallDirZ * (runtime.height * 0.42),
            Math.atan2(runtime.fallDirX, runtime.fallDirZ),
          );
        },
      );
    }

    this.fallingTrees.push(runtime);
  }

  private updateFallingTrees(dt: number): void {
    // Animate damped impact wobble & pre-fall creaking lean on actively chopped standing trees
    for (const rec of this.treeCutMarks.values()) {
      if (rec.wobbleAmp > 0.0005) {
        rec.wobblePhase += dt * 24;
        rec.wobbleAmp *= Math.exp(-dt * 5.2);
      } else {
        rec.wobbleAmp = 0;
      }
      const shakeX = Math.sin(rec.wobblePhase) * rec.wobbleAmp;
      const shakeZ = Math.cos(rec.wobblePhase * 0.72) * rec.wobbleAmp * 0.45;
      rec.upperPivot.rotation.set(rec.leanAngle + shakeX, 0, shakeZ);
    }

    const disposeFallenGroup = (grp: THREE.Group) => {
      const mats = new Set<THREE.Material>();
      grp.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          const list = Array.isArray(m.material) ? m.material : [m.material];
          for (const mt of list) mats.add(mt);
        }
      });
      for (const mt of mats) mt.dispose();
    };

    const spawnLogsFromFallenTree = (ft: FallingTreeRuntime) => {
      const count = 3 + (Math.random() > 0.5 ? 1 : 0);
      for (let k = 0; k < count; k++) {
        const dist = 1.9 + k * 2.0;
        const rawX = ft.x + ft.fallDirX * dist + (Math.random() - 0.5) * 0.35;
        const rawZ = ft.z + ft.fallDirZ * dist + (Math.random() - 0.5) * 0.35;
        const safePos = pushPointOutsideCrashHull(rawX, rawZ, this.world.boxColliders, 0.55);
        this.spawnDroppedItem('logs', 1, safePos.x, safePos.z, `log_${++this.droppedSeq}_${Date.now()}_${k}`);
      }
    };

    const axis = new THREE.Vector3();
    for (let i = this.fallingTrees.length - 1; i >= 0; i--) {
      const ft = this.fallingTrees[i];
      if (ft.usePhysics) {
        if (ft.bounced) {
          ft.settleTimer -= dt;
        }
        // Safety timeout in case a trunk catches awkwardly on a steep rock slope
        if (ft.settleTimer <= 0 || (!ft.bounced && (ft.settleTimer -= dt * 0.18) <= 0)) {
          spawnLogsFromFallenTree(ft);
          this.physics.removeTreeBody(ft.id);
          this.scene.remove(ft.group);
          disposeFallenGroup(ft.group);
          this.fallingTrees.splice(i, 1);
        }
        continue;
      }

      if (!ft.bounced) {
        // Kinematic fallback when Rapier WASM is unavailable or still warming up
        ft.angVel += (1.85 + Math.sin(ft.angle) * 2.2) * dt;
        ft.angle += ft.angVel * dt;
        if (ft.angle >= ft.targetAngle) {
          ft.angle = ft.targetAngle;
          ft.bounced = true;
          const ix = ft.x + ft.fallDirX * (ft.height * 0.42);
          const iz = ft.z + ft.fallDirZ * (ft.height * 0.42);
          this.audio.playPositionalTreeImpact(ix, getTerrainHeight(ix, iz) + 0.35, iz);
          this.spawnChopBurst(
            ix,
            getTerrainHeight(ix, iz) + 0.35,
            iz,
            Math.atan2(ft.fallDirX, ft.fallDirZ),
          );
        }
        axis.set(ft.fallDirZ, 0, -ft.fallDirX).normalize();
        ft.group.quaternion.setFromAxisAngle(axis, ft.angle);
      } else {
        ft.settleTimer -= dt;
        if (ft.settleTimer <= 0) {
          // Replace fallen trunk with 3–4 heavy collectible 3D logs along the fall line
          spawnLogsFromFallenTree(ft);
          this.scene.remove(ft.group);
          disposeFallenGroup(ft.group);
          this.fallingTrees.splice(i, 1);
        }
      }
    }
  }

  public triggerInteract(): void {
    if (this.phase !== 'playing' || this.panelOpen) return;
    this.audio.unlock();
    this.interactRayCounter = 0;

    if (this.placementType) {
      this.confirmPlacement();
      return;
    }

    if (this.targetCrashLoot && !this.targetCrashLoot.collected) {
      const cl = this.targetCrashLoot;
      const label = `Salvaged ${cl.qty > 1 ? `${cl.qty}× ` : ''}${ITEM_DEFS[cl.itemId].shortName}`;
      if (!this.tryCollectItem(cl.itemId, cl.qty, label, cl.meta)) return;
      cl.collected = true;
      cl.mesh.visible = false;
      this.collectedCrashLootIds.add(cl.id);
      this.objectives.searchedWreckage = true;
      this.emitHud();
      return;
    }

    if (this.targetWorkbench) {
      this.onShortcutPanel?.('crafting');
      return;
    }

    if (this.ridingBoatId) {
      this.ridingBoatId = null;
      this.boatSpeed = 0;
      const landY = getTerrainHeight(this.playerPos.x, this.playerPos.z);
      this.playerPos.y = Math.max(landY, WATER_LEVEL - 0.4);
      this.audio.playWaterSplash(false);
      this.showToast('Exited boat.', 'info');
      this.emitHud();
      return;
    }

    if (this.targetBoat) {
      this.ridingBoatId = this.targetBoat.id;
      this.boatSpeed = 0;
      this.yaw = this.targetBoat.rotation + Math.PI;
      this.isSwimming = false;
      this.isUnderwater = false;
      this.cancelFishing();
      this.audio.playWaterSplash(false);
      this.showToast('Boarded rowboat — WASD to row, E to exit.', 'success');
      this.emitHud();
      return;
    }

    if (this.targetCampfire) {
      if (this.targetCampfire.type === 'furnace') {
        this.activeCookingFire = this.targetCampfire;
        this.cookingPanelMode = 'furnace';
        this.exitPointerLock();
        this.emitHud();
        return;
      }
      if (!this.targetCampfire.lit && this.targetCampfire.type !== 'campfire_grill') {
        this.tryIgniteCampfire(this.targetCampfire);
        return;
      }
      // Lit campfire / cooking hearth opens the right-side cooking inventory panel!
      this.activeCookingFire = this.targetCampfire;
      this.cookingPanelMode = 'campfire';
      this.exitPointerLock();
      this.emitHud();
      return;
    }

    if (this.targetDoorStruct) {
      const ds = this.targetDoorStruct;
      ds.open = !ds.open;
      const pivotName = ds.type === 'fence_gate' ? 'GatePivot' : 'DoorPivot';
      const pivot = ds.group.getObjectByName(pivotName);
      if (pivot) {
        pivot.rotation.y = ds.open ? Math.PI * 0.48 : 0;
      }
      // Toggle collision box for swinging doors & gates so players/animals pass through only when open
      const colId = `${ds.id}_swing`;
      const existingIdx = this.world.boxColliders.findIndex((b) => b.id === colId);
      if (ds.open && existingIdx >= 0) {
        this.world.boxColliders.splice(existingIdx, 1);
      } else if (!ds.open && existingIdx < 0) {
        this.world.boxColliders.push({
          id: colId,
          x: ds.x,
          z: ds.z,
          halfW: ds.type === 'fence_gate' ? 1.15 : 0.62,
          halfD: 0.2,
          rotation: ds.rotation,
          kind: 'shelterWall',
        });
      }
      this.audio.playPlace();
      this.showToast(
        `${ds.type === 'fence_gate' ? 'Fence Gate' : ds.type === 'wooden_gate' ? 'Wooden Gate' : 'Door'} ${ds.open ? 'opened' : 'closed'}.`,
        'info',
      );
      this.emitHud();
      return;
    }

    if (this.targetUtilityStruct) {
      const us = this.targetUtilityStruct;
      const cdUntil = this.utilityCooldowns.get(us.id) ?? 0;
      if (us.type === 'windmill') {
        if (countItemInSlots(this.slots, 'wheat') < 2) {
          this.showToast('Bring at least 2 Wheat to grind into Flour!', 'warning');
          return;
        }
        if (getAvailableSpaceForItem(this.slots, 'flour') < 2) {
          this.showToast('Inventory full — free a slot for Flour.', 'warning');
          return;
        }
        this.slots = removeItemFromSlots(this.slots, 'wheat', 2).slots;
        this.tryCollectItem('flour', 2, 'Windmill ground +2 Flour!');
        this.emitHud();
        return;
      }
      if (us.type === 'greenhouse') {
        if (this.simTimeSec < cdUntil) {
          this.showToast(`New seeds ready in ${Math.ceil(cdUntil - this.simTimeSec)}s.`, 'info');
          return;
        }
        this.utilityCooldowns.set(us.id, this.simTimeSec + 45);
        this.tryCollectItem('wheat_seeds', 2, 'Greenhouse sprout: +2 Wheat Seeds!');
        this.emitHud();
        return;
      }
      if (us.type === 'chicken_coop') {
        if (this.simTimeSec < cdUntil) {
          this.showToast(`Check coop again in ${Math.ceil(cdUntil - this.simTimeSec)}s.`, 'info');
          return;
        }
        this.utilityCooldowns.set(us.id, this.simTimeSec + 50);
        this.tryCollectItem('feathers', 2, 'Coop harvest: +2 Feathers');
        this.tryCollectItem('berries', 1, 'Foraged +1 Feed Snack');
        this.emitHud();
        return;
      }
      if (us.type === 'hay_bale_stack') {
        if (this.simTimeSec < cdUntil) {
          this.showToast(`Hay bale regroups in ${Math.ceil(cdUntil - this.simTimeSec)}s.`, 'info');
          return;
        }
        this.utilityCooldowns.set(us.id, this.simTimeSec + 30);
        this.tryCollectItem('wheat', 1, '+1 Wheat from Hay Stack');
        this.emitHud();
        return;
      }
      if (us.type === 'scarecrow') {
        const ripe = this.farmSystem.tiles.filter((t) => t.planted && t.growth >= 0.72).length;
        this.showToast(`Scarecrow watches ${this.farmSystem.farms.length} wheat fields (${ripe} tiles ready to harvest).`, 'info');
        return;
      }
      if (us.type === 'wooden_table') {
        this.stats.stamina = Math.min(100, (this.stats.stamina ?? 100) + 35);
        this.stats.health = Math.min(100, this.stats.health + 4);
        this.showToast('Rested at Dining Table (+35 Stamina, +4 HP).', 'success');
        this.emitHud();
        return;
      }
      if (us.type === 'storage_box' || us.type === 'storage_rack' || us.type === 'silo') {
        this.onShortcutPanel?.('inventory');
        return;
      }
      if (us.type === 'farm_shed' || us.type === 'market_stall') {
        this.onShortcutPanel?.('crafting');
        return;
      }
    }

    if (this.targetShelter) {
      this.tryRestAtShelter();
      return;
    }

    if (this.targetDropped) {
      const d = this.targetDropped;
      const space = getAvailableSpaceForItem(this.slots, d.itemId);
      if (space <= 0) {
        this.showToast('Inventory is full!', 'warning');
        return;
      }
      const res = addItemToSlots(this.slots, d.itemId, d.qty, {
        durability: d.durability,
        fuel: d.fuel,
      });
      this.slots = res.slots;
      this.autoAssignToEmptyHotbar(res.lastUid, d.itemId);
      this.syncEquippedFromHotbar();
      this.audio.playCollect(d.itemId);
      this.collectAnimTimer = 0.42;
      if (res.overflow <= 0) {
        this.removeDroppedItem(d);
        this.showToast(`Picked up ${res.added}× ${ITEM_DEFS[d.itemId].shortName}`, 'success');
      } else {
        d.qty = res.overflow;
        this.showToast(`Picked up ${res.added}× ${ITEM_DEFS[d.itemId].shortName} (${res.overflow} left)`, 'info');
      }
      this.emitHud();
      return;
    }

    if (this.targetNode && !this.targetNode.broken) {
      const node = this.targetNode;
      if (node.harvested && isBerryBushType(node.type)) {
        this.breakCoreBush(node);
        return;
      }
      if (!node.harvested) {
        if (node.type === 'water') {
          this.tryCollectItem('water', node.amount);
          return;
        }
        const itemId = normalizeResourceToItem(node.type);
        const qty = node.amount;
        if (!this.tryCollectItem(itemId, qty)) return;
        node.harvested = true;
        if (node.berriesGroup) {
          node.berriesGroup.visible = false;
          node.regrowAtHours = this.getTotalGameHours() + BERRY_REGROW_HOURS;
          this.showToast(
            `Picked +${qty} ${ITEM_DEFS[itemId].shortName} (regrows in 2 days, or LMB to break bush)`,
            'success',
          );
        } else {
          node.mesh.visible = false;
        }
        this.multiplayer?.sendNodeHarvested(node.id);
        return;
      }
    }

    if (this.targetEndlessBerry && !this.targetEndlessBerry.broken) {
      const eb = this.targetEndlessBerry;
      if (eb.harvested) {
        this.world.endlessWorld.markBushBroken(eb);
        this.audio.playPositionalChop(eb.x, eb.y + 0.5, eb.z);
        this.tryCollectItem('fiber', 2, 'Cleared bush: +2 Plant Fiber');
        this.multiplayer?.sendNodeHarvested(eb.id);
        this.emitHud();
        return;
      }
      if (!this.tryCollectItem(eb.type, eb.amount)) return;
      this.world.endlessWorld.markBerryHarvested(eb, this.getTotalGameHours());
      this.showToast(
        `Picked +${eb.amount} ${ITEM_DEFS[eb.type].shortName} (regrows in 2 days, or LMB to break bush)`,
        'success',
      );
      this.multiplayer?.sendNodeHarvested(eb.id);
      return;
    }

    if (this.targetWellLandmark) {
      const canIdx = this.slots.findIndex((s) => s && s.itemId === 'watering_can' && (s.fuel ?? 100) < 100);
      if (canIdx >= 0) {
        const nextSlots = this.slots.map((s) => (s ? { ...s } : null));
        if (nextSlots[canIdx]) nextSlots[canIdx]!.fuel = 100;
        this.slots = nextSlots;
        this.audio.playDrink();
        this.showToast('Refilled Watering Can to 100%!', 'success');
        this.emitHud();
        return;
      }
      this.tryCollectItem('water', 2, '+2 Clean Rainwater');
      return;
    }

    if (this.targetAppleNodeId) {
      const aNode = this.worldContent.appleNodes.find((a) => a.id === this.targetAppleNodeId && !a.harvested);
      if (aNode) {
        if (!this.tryCollectItem('apple', 2, '+2 Fresh Apples')) return;
        aNode.harvested = true;
        aNode.group.visible = false;
        this.emitHud();
        return;
      }
    }

    if (this.targetFarmTileId) {
      const tile = this.farmSystem.getTileById(this.targetFarmTileId);
      if (tile) {
        if (tile.planted && tile.growth >= 0.72) {
          const hoeIdx = this.slots.findIndex(
            (s) => s && (s.itemId === 'iron_hoe' || s.itemId === 'hoe') && (s.durability ?? 100) > 0,
          );
          if (hoeIdx === -1) {
            this.showToast('Craft a Hoe (2 Sticks, 1 Stone, 1 Fiber) to harvest wheat!', 'warning');
            return;
          }
          const usingIron = this.slots[hoeIdx]?.itemId === 'iron_hoe';
          const res = this.farmSystem.harvestTile(tile.id, usingIron);
          if (res.ok) {
            this.tryCollectItem('wheat', res.wheatQty, `+${res.wheatQty} Wheat harvested`);
            this.tryCollectItem('wheat_seeds', res.seedQty, `+${res.seedQty} Wheat Seeds`);
            this.objectiveStats.wheatHarvested += res.wheatQty;
            this.objectiveStats.seedsCollected += res.seedQty;
            this.damageSlotDurability(hoeIdx, usingIron ? 1.5 : 3);
            this.updateObjectiveProgress();
            this.emitHud();
          }
          return;
        }
        if (!tile.planted) {
          const seedIdx = this.slots.findIndex((s) => s && s.itemId === 'wheat_seeds');
          if (seedIdx >= 0 && this.farmSystem.plantSeedOnTile(tile.id, this.simTimeSec)) {
            const removed = removeFromSlotIndex(this.slots, seedIdx, 1);
            this.slots = removed.slots;
            this.hotbar = cleanupHotbar(this.hotbar, this.slots);
            this.syncEquippedFromHotbar();
            this.objectiveStats.seedsPlanted += 1;
            this.audio.playPlace();
            this.showToast('Planted wheat! Water it every 20 min to grow.', 'success');
            this.updateObjectiveProgress();
            this.emitHud();
            return;
          }
          this.showToast('Need Wheat Seeds to plant here — cut ripe wheat with a Hoe.', 'info');
          return;
        }
        // Planted & still growing: water if dry or report remaining minutes
        const canIdx = this.slots.findIndex((s) => s && s.itemId === 'watering_can' && (s.fuel ?? 100) >= 10);
        const waterIdx = this.slots.findIndex((s) => s && s.itemId === 'water');
        if (canIdx >= 0) {
          this.farmSystem.waterTile(tile.id, this.simTimeSec);
          const nextSlots = this.slots.map((s) => (s ? { ...s } : null));
          if (nextSlots[canIdx]) nextSlots[canIdx]!.fuel = Math.max(0, (nextSlots[canIdx]!.fuel ?? 100) - 10);
          this.slots = nextSlots;
          this.objectiveStats.cropsWatered += 1;
          this.audio.playWaterSplash(false);
          this.showToast('Watered crop! Stays moist for 20 minutes.', 'success');
          this.updateObjectiveProgress();
          this.emitHud();
          return;
        }
        if (waterIdx >= 0) {
          this.farmSystem.waterTile(tile.id, this.simTimeSec);
          const removed = removeFromSlotIndex(this.slots, waterIdx, 1);
          this.slots = removed.slots;
          this.hotbar = cleanupHotbar(this.hotbar, this.slots);
          this.syncEquippedFromHotbar();
          this.objectiveStats.cropsWatered += 1;
          this.audio.playWaterSplash(false);
          this.showToast('Watered crop! Stays moist for 20 minutes.', 'success');
          this.updateObjectiveProgress();
          this.emitHud();
          return;
        }
        if (isPlotWatered(tile, this.simTimeSec)) {
          const left = formatMinutesRemaining(getSecondsUntilDry(tile, this.simTimeSec));
          this.showToast(`Wheat is growing (${Math.round(tile.growth * 100)}%) — water again in ${left}.`, 'info');
        } else {
          this.showToast('Crop is dry! Use a Watering Can or Water Bottle.', 'warning');
        }
        return;
      }
    }

    if (this.targetFeedAnimalSpecies && this.equippedTool) {
      this.camera.getWorldDirection(_forward);
      const res = this.wildlife.feedAnimal(this.playerPos, _forward, 4.2, this.equippedTool);
      if (res.ok && res.species) {
        this.slots = removeItemFromSlots(this.slots, this.equippedTool as ItemId, 1).slots;
        this.hotbar = cleanupHotbar(this.hotbar, this.slots);
        this.syncEquippedFromHotbar();
        this.audio.playEat();
        this.showToast(`Fed ${res.species}! Feed a second nearby ${res.species} to mate.`, 'success');
        this.emitHud();
      } else if (res.alreadyInLove) {
        this.showToast(`This ${res.species} is ready to mate — feed another nearby!`, 'info');
      } else if (res.cooldownLeft) {
        this.showToast(`Wait ${res.cooldownLeft}s before feeding this ${res.species} again.`, 'info');
      }
      return;
    }

    if (this.targetLivestockSpecies) {
      this.camera.getWorldDirection(_forward);
      const res = this.wildlife.interactLivestock(this.playerPos, _forward, 4.0);
      if (res.ok && res.itemId && res.qty) {
        this.tryCollectItem(
          res.itemId,
          res.qty,
          res.species === 'cow' ? '+1 Fresh Milk Bucket' : '+2 Soft Wool',
        );
        this.objectiveStats.livestockHarvested += 1;
        this.updateObjectiveProgress();
        this.emitHud();
      } else if (res.cooldownLeft) {
        this.showToast(`Wait ${Math.ceil(res.cooldownLeft)}s before gathering again.`, 'info');
      }
      return;
    }

    if (this.targetRock) {
      this.mineRock(this.targetRock);
      return;
    }

    if (this.targetTreeId) {
      this.chopTree(this.targetTreeId);
      return;
    }

    // Fallback: use active hotbar item on E press (super handy on mobile!)
    if (this.getActiveHotbarSlot()) {
      this.useActiveHotbarItem();
    }
  }

  private tryRestAtShelter(): void {
    const s = this.targetShelter;
    const rx = s ? s.x : this.playerPos.x;
    const rz = s ? s.z : this.playerPos.z;
    this.respawnBedPos = {
      x: rx,
      y: getTerrainHeight(rx, rz),
      z: rz,
      yaw: this.yaw,
    };

    const nightNow = this.isNightHour(this.timeOfDay);
    if (!nightNow && this.timeOfDay < 17.5) {
      this.saveGame(false);
      this.showToast('Respawn point set at bed & game saved. Sleep again at dusk to skip night.', 'success');
      this.emitHud();
      return;
    }

    this.day = Math.max(this.day + 1, 2);
    this.timeOfDay = 6.2;
    this.stats.health = Math.min(100, this.stats.health + 25);
    this.stats.hunger = Math.max(25, this.stats.hunger - 12);
    this.stats.thirst = Math.max(25, this.stats.thirst - 14);
    this.audio.playDawnChord();
    this.updateDayNightLighting(0);

    if (!this.objectives.survivedNight) {
      this.objectives.survivedNight = true;
      this.phase = 'victory';
      this.exitPointerLock();
    } else {
      this.showToast('Slept until morning — Respawn set at bed & game saved.', 'success');
    }
    this.saveGame(false);
    this.emitHud();
  }

  private dropAllInventoryAtDeath(): void {
    const occupied = this.slots.filter((sl): sl is InventorySlot => sl !== null && sl.qty > 0);
    if (occupied.length === 0) return;

    const total = occupied.length;
    occupied.forEach((slot, idx) => {
      const angle = (idx / Math.max(1, total)) * Math.PI * 2;
      const radius = 0.85 + Math.floor(idx / 6) * 0.65;
      const dx = this.playerPos.x + Math.cos(angle) * radius;
      const dz = this.playerPos.z + Math.sin(angle) * radius;
      this.spawnDroppedItem(
        slot.itemId,
        slot.qty,
        dx,
        dz,
        `death_${++this.droppedSeq}_${Date.now()}_${idx}`,
        { durability: slot.durability, fuel: slot.fuel },
      );
    });

    this.slots = createEmptySlots();
    this.hotbar = createEmptyHotbar();
    this.activeHotbarIdx = 0;
    this.equippedTool = null;
    this.syncHeldToolsVisibility();
  }

  private handlePlayerDeath(message: string): void {
    if (this.phase === 'gameover') return;
    this.dropAllInventoryAtDeath();
    this.phase = 'gameover';
    this.keys.clear();
    this.dragLooking = false;
    this.exitPointerLock();
    this.cancelPlacement();
    this.showToast(message, 'warning');
    this.emitHud();
  }

  public respawnPlayer(): void {
    if (this.phase !== 'gameover') return;
    const target = this.respawnBedPos ?? this.getCrashWakePose();
    const gy = getTerrainHeight(target.x, target.z);
    this.playerPos.set(target.x, Math.max(gy, target.y), target.z);
    this.yaw = target.yaw;
    this.pitch = 0.02;
    this.velocityY = 0;
    this.grounded = true;
    this.hurtFlash = 0;
    this.isSwimming = false;
    this.isUnderwater = false;
    this.wasInWater = false;
    this.staminaExhausted = false;
    this.ridingBoatId = null;
    this.boatSpeed = 0;
    this.cancelFishing();
    this.stats = { health: 75, hunger: 70, thirst: 70, armor: 0, stamina: 100, oxygen: 100 };
    this.syncHeldToolsVisibility();
    this.world.endlessWorld.warmAround(this.playerPos.x, this.playerPos.z, 2);
    this.phase = 'playing';
    this.panelOpen = false;
    this.audio.unlock();
    this.showToast(
      this.respawnBedPos
        ? 'Respawned at your bed. Your dropped gear remains where you fell.'
        : 'Respawned at the airplane wreck. Your dropped gear remains where you fell.',
      'info',
    );
    this.emitHud();
  }

  // ---------------------------------------------------------------------------
  // Internal World & Structure Helpers
  // ---------------------------------------------------------------------------
  private resetWorldState(): void {
    for (const node of this.world.resourceNodes) {
      node.harvested = false;
      node.broken = false;
      node.regrowAtHours = undefined;
      node.mesh.visible = true;
      if (node.berriesGroup) node.berriesGroup.visible = true;
    }

    for (const cl of this.world.crashLootNodes) {
      cl.collected = false;
      cl.mesh.visible = true;
    }
    this.collectedCrashLootIds.clear();
    this.minedRockCounts.clear();
    for (const a of this.flyingArrows) {
      a.mesh.parent?.remove(a.mesh);
      a.mesh.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          const list = Array.isArray(m.material) ? m.material : [m.material];
          for (const mt of list) mt.dispose();
        }
      });
    }
    this.flyingArrows = [];
    for (const fb of this.playerFireballs) {
      fb.mesh.parent?.remove(fb.mesh);
    }
    this.playerFireballs = [];
    this.caveSystem?.clearSurfaceCannibals();

    // Remove stumps, progressive tree cut notches, chop bursts, falling trees
    for (const st of this.treeStumps) this.scene.remove(st);
    this.treeStumps = [];
    for (const id of Array.from(this.treeCutMarks.keys())) this.removeTreeCutNotch(id);
    this.treeCutMarks.clear();
    for (const cb of this.chopBursts) this.scene.remove(cb.group);
    this.chopBursts = [];
    for (const bb of this.bloodBursts) {
      if (bb.mist) {
        bb.mist.geometry.dispose();
        (bb.mist.material as THREE.Material).dispose();
      }
      this.scene.remove(bb.group);
    }
    this.bloodBursts = [];
    for (const ft of this.fallingTrees) this.scene.remove(ft.group);
    this.fallingTrees = [];
    this.swingState = 'idle';
    this.swingMode = 'none';
    this.swingTargetTreeId = null;
    this.swingTargetRock = null;
    this.swingElapsed = 0;
    this.swingRecoil = 0;
    this.world.endlessWorld.setHarvestedTreeIds([]);
    this.world.endlessWorld.setHarvestedNodeIds([]);

    // Restore instanced trees & colliders
    const dummy = new THREE.Object3D();
    const existingColIds = new Set(this.world.cylColliders.map((c) => c.id));
    for (const t of this.world.trees) {
      t.harvested = false;
      t.hp = t.maxHp;
      t.woodLeft = 3;
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(t.leanX, t.rotationY, t.leanZ);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      if (t.kind === 'pine') {
        this.world.pineTrunks.setMatrixAt(t.instanceIndex, dummy.matrix);
        this.world.pineCanopies.setMatrixAt(t.instanceIndex, dummy.matrix);
      } else {
        this.world.decTrunks.setMatrixAt(t.instanceIndex, dummy.matrix);
        this.world.decCanopies.setMatrixAt(t.instanceIndex, dummy.matrix);
      }
      if (!existingColIds.has(t.id)) {
        this.world.cylColliders.push({
          id: t.id,
          x: t.x,
          z: t.z,
          radius: t.radius,
          kind: 'tree',
        });
      }
    }
    this.world.pineTrunks.instanceMatrix.needsUpdate = true;
    this.world.pineCanopies.instanceMatrix.needsUpdate = true;
    this.world.decTrunks.instanceMatrix.needsUpdate = true;
    this.world.decCanopies.instanceMatrix.needsUpdate = true;

    for (const s of this.placedStructures) {
      this.scene.remove(s.group);
    }
    this.placedStructures = [];
    for (const d of this.droppedItems) {
      this.scene.remove(d.group);
    }
    this.droppedItems = [];
    this.droppedTargets = [];
    this.world.cylColliders = this.world.cylColliders.filter((c) => c.kind !== 'campfire');
    this.world.boxColliders = this.world.boxColliders.filter((c) => c.kind !== 'shelterWall');
    this.wildlife.resetAll();
  }

  private spawnDroppedItem(
    itemId: ItemId,
    qty: number,
    x: number,
    z: number,
    id: string,
    meta?: { durability?: number; fuel?: number },
  ): void {
    const cabinY = !this.inCave && this.world?.crashCabinZones
      ? getAirplaneCabinFloorY(x, z, this.world.crashCabinZones)
      : null;
    if (!this.inCave && cabinY === null && this.world?.boxColliders) {
      const pushed = pushPointOutsideCrashHull(x, z, this.world.boxColliders, 0.55);
      x = pushed.x;
      z = pushed.z;
    }
    const terrainY = this.inCave ? CAVE_FLOOR_Y : getTerrainHeight(x, z);
    const surfaceY = cabinY !== null ? Math.max(terrainY, cabinY) : terrainY;
    const y = !this.inCave && isInActualWater(x, z, 0.2) ? Math.max(surfaceY, WATER_LEVEL - 0.12) : surfaceY;
    let group: THREE.Group;
    if (itemId === 'logs') {
      group = createHeavyLogMesh(this.textures, 1.55);
      group.rotation.y = Math.random() * Math.PI;
    } else if (itemId === 'sticks') {
      group = createBranchPickupMesh(this.textures);
      group.scale.setScalar(0.8);
      group.rotation.y = Math.random() * Math.PI * 2;
    } else if (itemId === 'berries' || itemId === 'blueberries' || itemId === 'blackberries') {
      group = new THREE.Group();
      const bColor = itemId === 'blueberries' ? 0x3b63bd : itemId === 'blackberries' ? 0x4b2a66 : 0xc82a3c;
      const bMat = new THREE.MeshStandardMaterial({ color: bColor, roughness: 0.28, metalness: 0.05 });
      const stemMat = new THREE.MeshStandardMaterial({ color: 0x4f783b, roughness: 0.8 });
      const offsets: Array<[number, number, number]> = [
        [0, 0.09, 0], [-0.07, 0.07, 0.05], [0.07, 0.08, 0.04], [0.03, 0.07, -0.07], [-0.05, 0.12, -0.04],
      ];
      for (const [bx, by, bz] of offsets) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), bMat);
        s.position.set(bx, by, bz);
        group.add(s);
      }
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.08), stemMat);
      leaf.position.set(0, 0.15, 0);
      leaf.rotation.y = 0.6;
      group.add(leaf);
    } else if (itemId === 'axe') {
      // Dropped axe uses the exact same canonical 3D survival axe model!
      group = new THREE.Group();
      const droppedAxe = createFirstPersonAxe(this.textures, false);
      droppedAxe.scale.setScalar(1.18);
      droppedAxe.rotation.set(Math.PI / 2 - 0.14, Math.random() * Math.PI, -0.95);
      droppedAxe.position.set(0, 0.14, 0);
      group.add(droppedAxe);
    } else if (ITEMS_WITH_CANONICAL_MODEL.has(itemId)) {
      group = new THREE.Group();
      const model = createCanonicalItemModel(itemId);
      model.scale.setScalar(1.38);
      model.rotation.y = Math.random() * Math.PI * 2;
      model.position.y = 0.08;
      group.add(model);
    } else {
      group = createDroppedItemCrateMesh(ITEM_DEFS[itemId].accent);
    }
    group.position.set(x, y, z);
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(
        itemId === 'logs' ? 1.95 : 1.0,
        itemId === 'logs' ? 1.1 : 0.9,
        itemId === 'logs' ? 1.25 : 1.0,
      ),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    proxy.position.y = itemId === 'logs' ? 0.42 : 0.36;
    proxy.userData = { droppedId: id };
    group.add(proxy);
    this.scene.add(group);
    if (itemId === 'logs' && this.physics.isReady()) {
      this.physics.spawnRollingLog(
        id,
        group,
        x,
        y,
        z,
        1.55,
        0.2,
        (Math.random() - 0.5) * 1.1,
        (Math.random() - 0.5) * 1.1,
      );
    }
    this.droppedTargets.push(proxy);
    this.droppedItems.push({
      id,
      itemId,
      qty,
      x,
      y,
      z,
      durability: meta?.durability,
      fuel: meta?.fuel,
      group,
      proxy,
    });
  }

  private removeDroppedItem(item: DroppedItemRuntime): void {
    this.physics.removeLogBody(item.id);
    this.scene.remove(item.group);
    this.droppedItems = this.droppedItems.filter((d) => d.id !== item.id);
    this.droppedTargets = this.droppedTargets.filter((p) => p !== item.proxy);
  }

  private spawnStructure(
    type: StructureType,
    x: number,
    z: number,
    rotation: number,
    id: string,
    _newlyPlaced: boolean,
    lit = false,
    fuel = 45,
  ): void {
    const existing = this.placedStructures.find((s) => s.id === id);
    if (existing) {
      existing.lit = lit;
      existing.fuel = fuel;
      return;
    }
    const y = getTerrainHeight(x, z);
    let group: THREE.Group;
    let campfire: CampfireVisual | undefined;

    if (type === 'campfire') {
      campfire = createCampfireMesh(this.textures, false);
      group = campfire.group;
      this.world.cylColliders.push({
        id: `${id}_col`,
        x,
        z,
        radius: 0.78,
        kind: 'campfire',
      });
    } else {
      group = createBlueprintStructureMesh(type, this.textures, false);
      const cos = Math.cos(rotation);
      const sin = Math.sin(rotation);
      const addWall = (lx: number, lz: number, hw: number, hd: number, suffix: string) => {
        const wx = x + lx * cos + lz * sin;
        const wz = z - lx * sin + lz * cos;
        this.world.boxColliders.push({
          id: `${id}_${suffix}`,
          x: wx,
          z: wz,
          halfW: hw,
          halfD: hd,
          rotation,
          kind: 'shelterWall',
        });
      };

      if (type === 'shelter') {
        addWall(0, -1.25, 1.65, 0.22, 'back');
        addWall(-1.55, 0, 0.2, 1.25, 'left');
        addWall(1.55, 0, 0.2, 1.25, 'right');
      } else if (type === 'wooden_hut' || type === 'small_house' || type === 'large_house') {
        const hw = type === 'wooden_hut' ? 1.9 : type === 'small_house' ? 2.6 : 3.5;
        const hd = type === 'wooden_hut' ? 1.8 : type === 'small_house' ? 2.3 : 2.9;
        addWall(0, -hd, hw, 0.24, 'back');
        addWall(-hw, 0, 0.24, hd, 'left');
        addWall(hw, 0, 0.24, hd, 'right');
        const sideHW = (hw * 2 - 1.55) / 4;
        addWall(-hw + sideHW, hd, sideHW, 0.24, 'fl');
        addWall(hw - sideHW, hd, sideHW, 0.24, 'fr');
      } else if (type === 'wooden_fence') {
        addWall(0, 0, 1.45, 0.24, 'fence');
      } else if (type === 'fence_gate' || type === 'wooden_gate') {
        const half = type === 'fence_gate' ? 1.15 : 1.4;
        this.world.boxColliders.push({
          id: `${id}_swing`,
          x,
          z,
          halfW: half,
          halfD: 0.2,
          rotation,
          kind: 'shelterWall',
        });
      } else if (type === 'wall_piece' || type === 'window_frame') {
        addWall(0, 0, 1.54, 0.2, 'wall');
      } else if (type === 'door_frame') {
        // Leave central 1.25m doorway open!
        addWall(-1.08, 0, 0.46, 0.22, 'left');
        addWall(1.08, 0, 0.46, 0.22, 'right');
      } else if (type === 'door_piece') {
        this.world.boxColliders.push({
          id: `${id}_swing`,
          x,
          z,
          halfW: 0.62,
          halfD: 0.16,
          rotation,
          kind: 'shelterWall',
        });
      } else if (type === 'animal_pen') {
        // Real solid pen rails trapping cows & sheep inside!
        addWall(0, -2.4, 2.85, 0.18, 'back');
        addWall(-2.8, 0, 0.18, 2.45, 'left');
        addWall(2.8, 0, 0.18, 2.45, 'right');
      } else if (type === 'furnace') {
        addWall(0, 0, 0.78, 0.68, 'furnace');
      } else if (type === 'campfire_grill') {
        addWall(0, 0, 0.85, 0.85, 'grill');
      } else if (type === 'wooden_table') {
        addWall(0, 0, 1.12, 0.58, 'table');
      } else if (type === 'workbench') {
        addWall(0, 0, 1.1, 0.56, 'bench');
      } else if (type === 'storage_box') {
        addWall(0, 0, 0.65, 0.44, 'box');
      } else if (type === 'storage_rack') {
        addWall(0, 0, 1.12, 0.48, 'rack');
      } else if (type === 'bed') {
        addWall(0, 0, 0.6, 1.05, 'bed');
      } else if (
        type === 'barn' ||
        type === 'log_cabin' ||
        type === 'stone_house' ||
        type === 'two_story_house' ||
        type === 'tree_shed' ||
        type === 'greenhouse' ||
        type === 'farm_shed'
      ) {
        const hw = type === 'barn' ? 3.8 : type === 'two_story_house' ? 3.2 : type === 'tree_shed' ? 2.1 : 2.6;
        const hd = type === 'barn' ? 3.2 : type === 'two_story_house' ? 2.8 : type === 'tree_shed' ? 2.0 : 2.3;
        addWall(0, -hd, hw, 0.28, 'back');
        addWall(-hw, 0, 0.28, hd, 'left');
        addWall(hw, 0, 0.28, hd, 'right');
      } else if (type === 'windmill' || type === 'silo' || type === 'watering_well' || type === 'rain_collector') {
        const r = type === 'watering_well' ? 1.0 : type === 'rain_collector' ? 0.75 : 1.9;
        addWall(0, 0, r, r, 'core');
      }
    }

    const spawnY = type === 'boat' ? WATER_LEVEL - 0.14 : type === 'dock' ? WATER_LEVEL - 0.92 : y;
    group.position.set(x, spawnY, z);
    group.rotation.y = rotation;
    this.scene.add(group);
    this.placedStructures.push({ id, type, x, y: spawnY, z, rotation, group, campfire, lit, fuel });
  }

  private exitPointerLock(): void {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.pointerLocked = false;
  }

  private showToast(text: string, tone: ToastMessage['tone']): void {
    this.toast = { id: ++this.toastSeq, text, tone };
    this.toastTimer = 3.6;
    this.emitHud();
  }

  private isNightHour(h: number): boolean {
    return h >= 20.0 || h < 5.5;
  }

  private updateObjectiveProgress(): void {
    const distFromSpawn = Math.hypot(this.playerPos.x - this.spawnPos.x, this.playerPos.z - this.spawnPos.z);
    if (distFromSpawn > 11 || this.summary.distanceWalked > 20) {
      this.objectives.explored = true;
    }
    if (this.summary.woodCollected >= 2 && this.summary.stoneCollected >= 2) {
      this.objectives.collectedWoodAndStone = true;
    }
    if (this.summary.berriesCollected >= 1 && this.summary.waterCollected >= 1) {
      this.objectives.foundBerriesAndWater = true;
    }
    if (countItemInSlots(this.slots, 'axe') > 0 || countItemInSlots(this.slots, 'iron_axe') > 0) {
      this.objectives.craftedAxe = true;
    }
    this.objectiveStats.distanceWalked = Math.max(this.objectiveStats.distanceWalked, this.summary.distanceWalked);
    this.objectiveStats.crashLootFound = Math.max(this.objectiveStats.crashLootFound, this.collectedCrashLootIds.size);
    this.objectiveStats.locationsDiscovered = Math.max(this.objectiveStats.locationsDiscovered, this.discoveredLocationIds.size);
    this.objectiveStats.treesFelled = Math.max(this.objectiveStats.treesFelled, this.summary.treesFelled);
    this.objectiveStats.daysSurvived = Math.max(this.objectiveStats.daysSurvived, Math.max(0, this.day - 1));
    this.objectiveStats.structuresBuilt = Math.max(this.objectiveStats.structuresBuilt, this.summary.structuresBuilt);
    this.objectiveStats.itemsCrafted = Math.max(this.objectiveStats.itemsCrafted, this.summary.itemsCrafted);

    const ev = evaluateActiveObjective(this.objectiveIndex, this.objectiveStats);
    if (ev.completedTitles.length > 0) {
      this.objectiveIndex = ev.newIndex;
      if (this.phase === 'playing') {
        this.audio.playDawnChord();
        this.showToast(`Objective complete! Next: ${ev.active.title}`, 'success');
      }
    }
  }

  private stepLocationDiscovery(): void {
    let activeName = 'Wilderness';
    let bestDist = 9999;
    const activeCrash = getCrashSite();
    for (const loc of WORLD_LOCATIONS) {
      const lx = loc.id === 'airplane_wreckage' ? activeCrash.x : loc.x;
      const lz = loc.id === 'airplane_wreckage' ? activeCrash.z : loc.z;
      const d = Math.hypot(this.playerPos.x - lx, this.playerPos.z - lz);
      if (d < loc.radius) {
        if (d < bestDist) {
          bestDist = d;
          activeName = loc.name;
        }
        if (!this.discoveredLocationIds.has(loc.id)) {
          this.discoveredLocationIds.add(loc.id);
          this.audio.playDiscoveryChime();
          this.showToast(`Discovered: ${loc.name}`, 'success');
          this.emitHud();
        }
      }
    }
    this.currentRegionName = activeName;
  }

  // ---------------------------------------------------------------------------
  // Airplane Crash Intro Cutscene
  // ---------------------------------------------------------------------------
  private stepCutscene(dt: number): void {
    this.cutsceneTime += dt;
    const p = Math.min(1, this.cutsceneTime / CUTSCENE_DURATION);
    const plane = this.flyingPlane;
    const crash = getCrashSite();
    const crashGroundY = getTerrainHeight(crash.x, crash.z);

    // Build a smooth seed-specific flight trajectory heading directly into (crash.x, crashGroundY+1.5, crash.z)
    const dirX = Math.cos(this.cutsceneApproachAngle);
    const dirZ = Math.sin(this.cutsceneApproachAngle);
    const getFlightPos = (prog: number): THREE.Vector3 => {
      if (prog < 0.28) {
        const t = prog / 0.28;
        const dist = THREE.MathUtils.lerp(132, 78, t);
        return new THREE.Vector3(crash.x - dirX * dist, crashGroundY + THREE.MathUtils.lerp(46, 36, t), crash.z - dirZ * dist);
      }
      if (prog < 0.55) {
        const t = (prog - 0.28) / 0.27;
        const dist = THREE.MathUtils.lerp(78, 34, t);
        return new THREE.Vector3(crash.x - dirX * dist, crashGroundY + THREE.MathUtils.lerp(36, 22, t), crash.z - dirZ * dist);
      }
      const t = Math.min(1, (prog - 0.55) / 0.23);
      const dist = THREE.MathUtils.lerp(34, 0, t);
      return new THREE.Vector3(crash.x - dirX * dist, crashGroundY + THREE.MathUtils.lerp(22, 1.5, t), crash.z - dirZ * dist);
    };

    let caption = 'Flight 409 — Northern Timber Route';
    let blackout = 0;

    if (plane) {
      plane.group.visible = p < 0.78;
      plane.propL.rotation.z += dt * 36;
      plane.propR.rotation.z += dt * (p > 0.3 ? 14 : 36);
    }

    if (p < 0.78) {
      // Crashed wreckage stays 100% invisible on the ground until impact blackout!
      if (this.world.crashSiteGroup.visible) {
        this.setCrashWreckageVisible(false);
      }

      const pos = getFlightPos(p);
      const ahead = getFlightPos(Math.min(0.78, p + 0.01));
      const fwd = ahead.clone().sub(pos);
      if (fwd.lengthSq() < 0.0001) fwd.set(dirX, -0.2, dirZ);
      fwd.normalize();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();

      let bank = 0;
      let shake = 0;
      if (p < 0.28) {
        bank = Math.sin(this.elapsedTime * 1.4) * 0.04;
        if (plane) (plane.fire.material as THREE.MeshBasicMaterial).opacity = 0;
        this.audio.setPlaneEngine(true, 0.58, false);
        caption = 'Flight 409 — Crossing the Northern Ridge';
        if (this.cutsceneVoiceStage < 1) {
          this.cutsceneVoiceStage = 1;
          this.audio.playPilotRadioLine(
            'intro_flight',
            'Center, this is Flight four-oh-nine crossing the northern timber ridge. Smooth air, holding altitude.',
          );
        }
      } else if (p < 0.55) {
        const t = (p - 0.28) / 0.27;
        shake = 0.45 + t * 0.9;
        pos.y += Math.sin(this.elapsedTime * 19) * shake * 0.32;
        bank = Math.sin(this.elapsedTime * 6.5) * 0.26;
        this.audio.setPlaneEngine(true, 0.72 + t * 0.25, true);
        if (plane) {
          (plane.fire.material as THREE.MeshBasicMaterial).opacity = 0.72 + Math.sin(this.elapsedTime * 22) * 0.22;
          plane.fire.scale.setScalar(0.9 + Math.sin(this.elapsedTime * 18) * 0.28);
        }
        caption = 'Warning — Right engine fire! Losing altitude!';
        if (this.cutsceneVoiceStage < 2) {
          this.cutsceneVoiceStage = 2;
          this.audio.playPilotRadioLine(
            'intro_turbulence',
            'Mayday! Mayday! Right engine is on fire! We are losing altitude fast!',
          );
        }
        this.cutsceneAlarmCooldown -= dt;
        if (this.cutsceneAlarmCooldown <= 0) {
          this.cutsceneAlarmCooldown = 0.58;
          this.audio.playPlaneAlarm();
          this.audio.playPlaneRumble(0.45 + t * 0.45);
        }
      } else {
        const t = (p - 0.55) / 0.23;
        shake = 1.1;
        bank = 0.42 + t * 0.35;
        this.audio.setPlaneEngine(true, 0.98, true);
        if (plane) (plane.fire.material as THREE.MeshBasicMaterial).opacity = 0.92;
        caption = 'Brace! Brace! Brace!';
        if (this.cutsceneVoiceStage < 3) {
          this.cutsceneVoiceStage = 3;
          this.audio.playPilotRadioLine(
            'intro_mayday',
            'Everyone down! Heads down, brace for impact! Brace! Brace!',
          );
        }
        if (t > 0.8 && !this.cutsceneImpactPlayed) {
          this.cutsceneImpactPlayed = true;
          this.audio.playPositionalPlaneImpact(crash.x, crashGroundY + 1.5, crash.z);
        }
      }

      if (plane) {
        // Nose points along local -Z. Object3D.lookAt points local +Z toward target,
        // so aiming +Z at (pos - fwd) guarantees the nose points strictly FORWARD along +fwd!
        plane.group.position.copy(pos);
        plane.group.lookAt(pos.x - fwd.x, pos.y - fwd.y, pos.z - fwd.z);
        plane.group.rotateZ(bank);
      }

      // Dynamic behind-right cinematic tracking camera framed for the towering 45m wide-body airliner
      const camBack = p < 0.28 ? 46 : p < 0.55 ? 41 : 36;
      const camSide = p < 0.28 ? 36 : p < 0.55 ? 31 : 26;
      const camUp = p < 0.28 ? 14 : p < 0.55 ? 12 : 16;
      this.camera.position.set(
        pos.x - fwd.x * camBack + right.x * camSide + (Math.random() - 0.5) * shake,
        Math.max(getTerrainHeight(pos.x, pos.z) + 5, pos.y + camUp + (Math.random() - 0.5) * shake),
        pos.z - fwd.z * camBack + right.z * camSide,
      );
      this.camera.lookAt(pos.x + fwd.x * 6, pos.y, pos.z + fwd.z * 6);
    } else if (p < 0.9) {
      // Pitch-black impact blackout — reveal the newly crashed split airplane right now!
      blackout = 1;
      this.audio.setPlaneEngine(false);
      caption = 'Silence... only the crackle of wreckage.';
      if (!this.cutsceneImpactPlayed) {
        this.cutsceneImpactPlayed = true;
        this.audio.playPositionalPlaneImpact(crash.x, crashGroundY + 1.5, crash.z);
      }
      if (!this.crashRevealedInCutscene) {
        this.crashRevealedInCutscene = true;
        this.setCrashWreckageVisible(true);
        const wake = this.getCrashWakePose();
        this.playerPos.set(wake.x, wake.y, wake.z);
        this.yaw = wake.yaw;
        this.pitch = wake.pitch;
        this.world.endlessWorld.warmAround(wake.x, wake.z, 2);
      }
    } else {
      // Fade in waking up beside the smoking newly-crashed wreckage!
      const t = (p - 0.9) / 0.1;
      blackout = 1 - t;
      this.audio.setPlaneEngine(false);
      this.camera.position.set(this.playerPos.x, this.playerPos.y + PLAYER_EYE_HEIGHT - (1 - t) * 0.85, this.playerPos.z);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      caption = 'You survived. Search the wreckage.';
      if (this.cutsceneVoiceStage < 4) {
        this.cutsceneVoiceStage = 4;
        this.audio.playPilotRadioLine('intro_wake', 'You survived. Search the wreckage for supplies before nightfall.');
      }
    }

    // Keep 3D AudioListener aligned with the cutscene camera so crash impact & engine audio stay loud and spatial
    this.camera.getWorldDirection(_forward);
    this.audio.updateListener(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      _forward.x,
      _forward.y,
      _forward.z,
      0,
      1,
      0,
    );

    // Stream endless terrain beneath camera during flight & keep horizon/sky centered
    this.world.endlessWorld.updateAround(this.camera.position.x, this.camera.position.z, 2);
    this.world.skyMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
    this.world.mountainRing.position.set(this.camera.position.x, 0, this.camera.position.z);
    this.world.stars.position.set(this.camera.position.x, 0, this.camera.position.z);

    this.cutsceneState = { active: true, progress: p, caption, blackout };
    this.updateEnvironmentAnimations(dt);
    this.updateDayNightLighting(0);

    if (p >= 1) {
      this.skipCutscene();
    } else {
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Main Simulation Loop
  // ---------------------------------------------------------------------------
  private startLoop(): void {
    this.clock.start();
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.elapsedTime += dt;

      if (this.renderer && this.scene && this.camera) {
        const frameStart = performance.now();
        this.step(dt);

        if (this.renderer.shadowMap.enabled) {
          const profile = getGraphicsProfile(this.settings.graphicsQuality);
          this.shadowFrameCounter++;
          if (this.phase === 'playing' || this.phase === 'cutscene' || this.phase === 'menu') {
            if (this.shadowFrameCounter >= profile.shadowUpdateEveryFrames) {
              this.shadowFrameCounter = 0;
              this.renderer.shadowMap.needsUpdate = true;
            }
          }
        }

        if (this.postFx?.isActive()) {
          this.postFx.render();
        } else {
          this.renderer.render(this.scene, this.camera);
        }

        if (this.settings.devMode && this.settings.showPerfOverlay) {
          const frameMs = performance.now() - frameStart;
          this.perfAccum += dt;
          this.perfFrames++;
          if (frameMs > this.perfWorstMs) this.perfWorstMs = frameMs;
          if (this.perfAccum >= 0.25) {
            const info = this.renderer.info;
            const mem = (performance as Performance & { memory?: { usedJSHeapSize: number; totalJSHeapSize: number } }).memory;
            const activeTrees = this.world ? this.world.trees.reduce((n, t) => n + (t.harvested ? 0 : 1), 0) : 0;
            const activeAnimals = this.wildlife ? this.wildlife.animals.reduce((n, a) => n + (a.group.visible ? 1 : 0), 0) : 0;
            this.lastPerfSnapshot = {
              fps: Math.round(this.perfFrames / Math.max(0.001, this.perfAccum)),
              frameMs: Math.round((this.perfAccum / Math.max(1, this.perfFrames)) * 10000) / 10,
              worstFrameMs: Math.round(this.perfWorstMs * 10) / 10,
              drawCalls: info.render.calls,
              triangles: info.render.triangles,
              points: info.render.points,
              lines: info.render.lines,
              geometries: info.memory.geometries,
              textures: info.memory.textures,
              loadedChunks: this.world ? this.world.endlessWorld.getChunkCount() : 0,
              activeTrees,
              activeAnimals,
              activeStructures: this.placedStructures.length,
              activeBursts: this.chopBursts.length + this.splashBursts.length + this.bloodBursts.length,
              heapUsedMb: mem ? Math.round((mem.usedJSHeapSize / (1024 * 1024)) * 10) / 10 : null,
              heapTotalMb: mem ? Math.round((mem.totalJSHeapSize / (1024 * 1024)) * 10) / 10 : null,
              dpr: Math.round(this.renderer.getPixelRatio() * 100) / 100,
              shadowSize: this.renderer.shadowMap.enabled ? this.sunLight.shadow.mapSize.x : 0,
              preset: this.settings.graphicsQuality,
              postFxActive: Boolean(this.postFx?.isActive()),
            };
            this.perfAccum = 0;
            this.perfFrames = 0;
            this.perfWorstMs = 0;
          }
        } else if (this.lastPerfSnapshot) {
          this.lastPerfSnapshot = undefined;
          this.perfAccum = 0;
          this.perfFrames = 0;
          this.perfWorstMs = 0;
        }
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private step(dt: number): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }
    if (this.hurtFlash > 0) {
      this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.2);
    }

    if (this.phase === 'menu') {
      this.menuOrbitAngle += dt * 0.055;
      const rad = 22;
      const cx = 6 + Math.cos(this.menuOrbitAngle) * rad;
      const cz = -4 + Math.sin(this.menuOrbitAngle) * rad;
      const cy = getTerrainHeight(cx, cz) + 8.0;
      this.camera.position.set(cx, cy, cz);
      this.camera.lookAt(LAKE_CENTER_X * 0.72, getTerrainHeight(16, -14) + 2.6, LAKE_CENTER_Z * 0.72);
      this.syncHeldToolsVisibility();
      this.stepWeather(dt);
      this.updateEnvironmentAnimations(dt);
      this.updateDayNightLighting(dt * 0.2);
      this.wildlife.update(
        dt,
        this.playerPos,
        false,
        this.settings.graphicsQuality,
        this.world.cylColliders,
        () => undefined,
        () => undefined,
        () => undefined,
      );
      this.audio.updateWaterAmbience(0, 0, 0.2, false);
      this.audio.updateCrashSiteAmbience(dt, 0, false);
      this.audio.updateAmbience(
        dt,
        this.isNightHour(this.timeOfDay),
        0,
        false,
        this.rainIntensity,
        this.windIntensity,
        true,
      );
      return;
    }

    if (this.phase === 'cutscene') {
      this.syncHeldToolsVisibility();
      this.stepCutscene(dt);
      return;
    }

    if (this.phase === 'playing') {
      this.simTimeSec += dt;
      this.wandCooldown = Math.max(0, this.wandCooldown - dt);
      this.livestockToastCooldown = Math.max(0, this.livestockToastCooldown - dt);
      this.audio.setPlaneEngine(false);
      this.stepDayNight(dt);
      this.stepWeather(dt);
      if (!this.inCave) {
        this.farmSystem.update(dt, this.simTimeSec, this.rainIntensity > 0.35, this.windIntensity);
        this.worldContent.update(dt);
      }
      this.stepPlayer(dt);
      const playerHasLight =
        this.equippedTool === 'torch' ||
        (this.equippedTool === 'lighter' && (this.getActiveHotbarSlot()?.fuel ?? 0) > 0);
      this.caveSystem?.update(
        dt,
        this.playerPos,
        this.inCave,
        (dmg, source) => {
          const armor = this.stats.armor ?? 0;
          const mitigation = Math.min(0.75, (armor / 100) * 0.78);
          const finalDmg = Math.max(1, Math.round(dmg * (1 - mitigation)));
          if (armor > 0) this.damageEquippedArmor();
          this.stats.health = Math.max(0, this.stats.health - finalDmg);
          this.hurtFlash = 0.85;
          this.audio.playPlayerHurt();
          if (this.stats.health <= 0) {
            this.handlePlayerDeath(`Slain by ${source}.`);
            return;
          }
          this.showToast(`${source} hit you! (-${finalDmg} Health)`, 'warning');
          this.emitHud();
        },
        () => this.audio.playThunderCrack(),
        {
          activeCaveId: this.activeCaveId,
          isNight: this.isNightHour(this.timeOfDay),
          playerHasLight,
          resolveSurface: (x, z, r) => this.resolveSurfaceActorCollision(x, z, r),
          getSurfaceY: (x, z) => this.getSurfaceFloorY(x, z),
          onFireballImpact: () => this.audio.playFireIgnite(),
        },
      );
      if (!this.inCave) {
        this.updateFish(dt);
        this.updateFishing(dt);
      }
      this.objectiveCheckAccum += dt;
      if (this.objectiveCheckAccum >= 0.8) {
        this.objectiveCheckAccum = 0;
        this.updateObjectiveProgress();
      }
      // Stream endless terrain, forest, and boulders around the player only while on the surface
      if (!this.inCave) {
        this.world.endlessWorld.updateAround(
          this.playerPos.x,
          this.playerPos.z,
          getGraphicsProfile(this.settings.graphicsQuality).chunkBuildBudgetPerFrame,
        );
        this.world.skyMesh.position.set(this.camera.position.x, 0, this.camera.position.z);
        this.world.mountainRing.position.set(this.camera.position.x, 0, this.camera.position.z);
        this.world.stars.position.set(this.camera.position.x, 0, this.camera.position.z);
        if (this.discoveryCounter++ % 8 === 0) {
          this.stepLocationDiscovery();
        }
      }
      this.stepSurvival(dt);
      if (this.interactRayCounter++ % 3 === 0 || this.placementType !== null) {
        this.stepInteractionRaycast();
      } else if (this.prompt) {
        this.updatePromptProjection();
      }
      this.updatePlacementPreview();
      if (!this.inCave) {
        this.updateEnvironmentAnimations(dt);
      }
      this.physics.step(dt);
      // Keep dropped item coordinates synced to Rapier rigid bodies so rolled logs are always collectible & saved accurately
      for (const d of this.droppedItems) {
        d.x = d.group.position.x;
        d.y = d.group.position.y;
        d.z = d.group.position.z;
      }
      this.updateFallingTrees(dt);
      this.updateRemotePlayers(dt);
      if (this.multiplayer?.isConnected()) {
        this.sendLocalMultiplayerPose(false);
        if (this.multiplayer.getIsHost()) {
          this.mpTimeSyncAccum += dt;
          if (this.mpTimeSyncAccum >= 2.0) {
            this.mpTimeSyncAccum = 0;
            this.multiplayer.sendTimeSync(this.day, this.timeOfDay, this.activeWeather);
          }
        }
      }

      // Update optional Mixamo humanoid AnimationMixer if custom GLB clips are enabled
      if (this.mixamoSet) {
        const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
        const desiredKey = !this.grounded ? 'jump' : this.swingState !== 'idle' ? 'chop' : this.isMoving ? (sprinting ? 'run' : 'walk') : 'idle';
        const nextAction = this.mixamoSet.actions[desiredKey] ?? this.mixamoSet.actions.idle;
        if (nextAction && nextAction !== this.activeMixamoAction) {
          this.activeMixamoAction?.fadeOut(0.18);
          nextAction.reset().fadeIn(0.18).play();
          this.activeMixamoAction = nextAction;
        }
        this.mixamoSet.mixer.update(dt);
      }

      // Keep 3D AudioListener locked to the live camera pose
      this.camera.getWorldDirection(_forward);
      this.audio.updateListener(
        this.camera.position.x,
        this.camera.position.y,
        this.camera.position.z,
        _forward.x,
        _forward.y,
        _forward.z,
        0,
        1,
        0,
      );

      if (!this.inCave) {
        this.chunkColliderTimer -= dt;
        if (this.chunkColliderTimer <= 0) {
          this.chunkColliderTimer = 0.55;
          this.cachedChunkColliders = this.world.endlessWorld.getNearbyChunkColliders(this.playerPos.x, this.playerPos.z, 1);
          this.combinedWildlifeColliders.length = 0;
          for (const c of this.world.cylColliders) this.combinedWildlifeColliders.push(c);
          for (const c of this.cachedChunkColliders) this.combinedWildlifeColliders.push(c);
        }
        this.wildlife.update(
          dt,
          this.playerPos,
          true,
          this.settings.graphicsQuality,
          this.combinedWildlifeColliders.length > 0 ? this.combinedWildlifeColliders : this.world.cylColliders,
          (dmg, species) => {
            const armor = this.stats.armor ?? 0;
            const mitigation = Math.min(0.75, (armor / 100) * 0.78);
            const finalDmg = Math.max(1, Math.round(dmg * (1 - mitigation)));
            if (armor > 0) this.damageEquippedArmor();
            this.stats.health = Math.max(0, this.stats.health - finalDmg);
            this.hurtFlash = 0.85;
            this.audio.playPlayerHurt();
            if (this.stats.health <= 0) {
              this.handlePlayerDeath(`Killed by a ${species}. Your items remain where you fell.`);
              return;
            }
            this.showToast(`A ${species} attacked you! (-${finalDmg} Health)`, 'warning');
            this.emitHud();
          },
          (species) => {
            if (species === 'sheep' || species === 'cow' || species === 'turtle') return;
            // Slight positional offset ahead/around player when wildlife calls
            const a = Math.random() * Math.PI * 2;
            const dist = 12 + Math.random() * 14;
            this.audio.playPositionalAnimal(
              species,
              this.playerPos.x + Math.cos(a) * dist,
              this.playerPos.y + 1.0,
              this.playerPos.z + Math.sin(a) * dist,
            );
          },
          (species) => {
            this.summary.wildlifeEncountered += 1;
            if (species === 'wolf' || species === 'bear') {
              this.showToast(`Caution: ${species} spotted nearby!`, 'warning');
            }
          },
          this.equippedTool,
          (species) => {
            if (this.livestockToastCooldown <= 0) {
              this.livestockToastCooldown = 12;
              this.objectiveStats.animalsAttracted += 1;
              this.showToast(
                `${species === 'cow' ? 'Cow' : 'Sheep'} is following your wheat!`,
                'success',
              );
              this.updateObjectiveProgress();
            }
          },
          this.world.boxColliders,
          (species) => {
            this.showToast(`A baby ${species} was born!`, 'success');
          },
        );
      }

      this.summary.elapsedSeconds += dt;
    } else {
      this.updateCampfires(dt);
    }

    const fireProx = Math.max(0, Math.min(1, 1 - this.nearestFireDist / 12));
    const crash = getCrashSite();
    const crashDist = Math.hypot(this.playerPos.x - crash.x, this.playerPos.z - crash.z);
    const crashProx = Math.max(0, Math.min(1, 1 - crashDist / 26));
    const riverDist = distanceToRiverChannel(this.playerPos.x, this.playerPos.z);
    const riverProx = Math.max(0, Math.min(1, 1 - riverDist / 20));
    const wfDist = Math.min(
      Math.hypot(this.playerPos.x - WATERFALL_X, this.playerPos.z - WATERFALL_Z),
      Math.hypot(this.playerPos.x - TARN_WATERFALL_X, this.playerPos.z - TARN_WATERFALL_Z),
    );
    const waterfallProx = Math.max(0, Math.min(1, 1 - wfDist / 34));
    const shoreDist = isInAnyDeepWaterBody(this.playerPos.x, this.playerPos.z, 18) ? 0 : 999;
    const shoreProx = shoreDist === 0 ? (isInSea(this.playerPos.x, this.playerPos.z, 18) ? 0.9 : 0.45) : 0;
    const isPlaying = this.phase === 'playing';
    this.audio.updateWaterAmbience(riverProx, waterfallProx, shoreProx, isPlaying);
    this.audio.updateCrashSiteAmbience(dt, crashProx, isPlaying && this.world.crashSiteGroup.visible);
    this.audio.updateAmbience(
      dt,
      this.isNightHour(this.timeOfDay),
      fireProx,
      isPlaying,
      this.rainIntensity,
      this.windIntensity,
      false,
    );

    this.hudEmitAccum += dt;
    const emitInterval = this.prompt || this.remotePlayers.size > 0 ? 0.04 : 0.1;
    if (this.hudEmitAccum >= emitInterval) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private stepWeather(dt: number): void {
    if (this.settings.weatherMode === 'auto') {
      this.weatherCycleTimer -= dt;
      if (this.weatherCycleTimer <= 0) {
        this.weatherIdx = (this.weatherIdx + 1) % WEATHER_SEQUENCE.length;
        this.activeWeather = WEATHER_SEQUENCE[this.weatherIdx];
        // Each weather phase lasts 20–30+ real minutes (occasionally longer) instead of cycling constantly
        const baseSec = 1200 + Math.random() * 600;
        const extraSec = Math.random() < 0.3 ? 300 + Math.random() * 600 : 0;
        this.weatherCycleTimer = baseSec + extraSec;
        if (this.phase === 'playing') {
          if (this.activeWeather === 'rain' || this.activeWeather === 'thunderstorm') {
            this.objectiveStats.stormsExperienced += 1;
            this.showToast(
              this.activeWeather === 'thunderstorm'
                ? 'Thunderstorm rolling in — rain waters your crops!'
                : 'Rain started — your wheat farms are getting watered!',
              'info',
            );
          } else if (this.activeWeather === 'fog') {
            this.showToast('Dense fog is drifting through the forest.', 'info');
          } else if (this.activeWeather === 'sunny') {
            this.showToast('Skies clearing — sunny weather ahead.', 'info');
          }
        }
      }
    } else {
      this.activeWeather = this.settings.weatherMode;
    }

    const w = this.activeWeather;
    const targetRain = w === 'thunderstorm' ? 1.0 : w === 'rain' ? 0.78 : 0.0;
    const targetFog = w === 'fog' ? 1.0 : w === 'thunderstorm' ? 0.78 : w === 'rain' ? 0.62 : w === 'cloudy' ? 0.36 : 0.16;
    const targetCloud = w === 'sunny' ? 0.38 : w === 'wind' ? 0.62 : w === 'fog' ? 0.85 : 1.0;
    const targetWind = w === 'wind' ? 0.92 : w === 'thunderstorm' ? 0.86 : w === 'rain' ? 0.52 : 0.2;

    this.rainIntensity = THREE.MathUtils.damp(this.rainIntensity, targetRain, 0.72, dt);
    this.fogIntensity = THREE.MathUtils.damp(this.fogIntensity, targetFog, 0.6, dt);
    this.cloudIntensity = THREE.MathUtils.damp(this.cloudIntensity, targetCloud, 0.5, dt);
    this.windIntensity = THREE.MathUtils.damp(this.windIntensity, targetWind, 0.7, dt);

    // Thunderstorm lightning flashes + thunder crack audio
    if (w === 'thunderstorm') {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningCooldown = 6 + Math.random() * 11;
        this.lightningFlash = 1.0;
        if (this.phase === 'playing') {
          this.audio.playThunderCrack();
        }
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);
    this.lightningLight.intensity = this.lightningFlash * 3.4;

    const qualityCloudScale = getGraphicsProfile(this.settings.graphicsQuality).cloudDensityScale;

    this.world.terrainMat.roughness = THREE.MathUtils.lerp(0.95, 0.56, this.rainIntensity);
    this.world.boulderMat.roughness = THREE.MathUtils.lerp(0.89, 0.34, this.rainIntensity);
    this.world.skyUniforms.uRainFactor.value = Math.max(this.rainIntensity, w === 'cloudy' ? 0.35 : 0);
    this.world.skyUniforms.uCloudDensity.value = this.cloudIntensity * qualityCloudScale;
    this.world.skyUniforms.uLightningFlash.value = this.lightningFlash * 0.75;
    this.world.windUniforms.uWindStrength.value = THREE.MathUtils.lerp(0.14, 0.58, this.windIntensity);
  }

  private stepDayNight(dt: number): void {
    const prevHour = this.timeOfDay;
    this.timeOfDay += dt * BASE_HOURS_PER_SEC * this.settings.timeScale;
    if (this.timeOfDay >= 24) {
      this.timeOfDay -= 24;
      this.day += 1;
    }
    const totalHours = this.getTotalGameHours();
    if (this.world) {
      for (const node of this.world.resourceNodes) {
        if (!node.broken && node.harvested && shouldBerryRegrow(node.regrowAtHours, totalHours)) {
          node.harvested = false;
          node.regrowAtHours = undefined;
          if (node.berriesGroup) node.berriesGroup.visible = true;
        }
      }
      this.world.endlessWorld.updateBerryRegrowth(totalHours);
    }
    this.updateDayNightLighting(dt);

    if (
      this.day >= 2 &&
      prevHour < 6.0 &&
      this.timeOfDay >= 6.0 &&
      !this.objectives.survivedNight
    ) {
      this.objectives.survivedNight = true;
      this.audio.playDawnChord();
      if (!this.victoryAcknowledged) {
        this.phase = 'victory';
        this.exitPointerLock();
      } else {
        this.showToast('Dawn breaks — you survived your first night! Sleep in a bed to save.', 'success');
      }
      this.emitHud();
    }
  }

  private updateDayNightLighting(_dt: number): void {
    const h = this.timeOfDay;
    const sunAngle = ((h - 6) / 12) * Math.PI;
    const sunSin = Math.sin(sunAngle);
    const sunCos = Math.cos(sunAngle);
    const dayFactor = THREE.MathUtils.clamp((sunSin + 0.15) / 1.15, 0, 1);
    const twilight = THREE.MathUtils.clamp(1 - Math.abs(sunSin) * 3.1, 0, 1) * (sunSin > -0.3 ? 1 : 0);

    const sunDirX = sunCos * 0.78;
    const sunDirY = sunSin * 0.92;
    const sunDirZ = 0.44;
    this.world.skyUniforms.uSunDir.value.set(sunDirX, sunDirY, sunDirZ).normalize();
    this.world.skyUniforms.uSunIntensity.value = dayFactor;

    // Snap shadow camera target to texel grid to prevent shimmering/swimming shadows
    const shadowHalf = this.sunLight.shadow.camera.right;
    const shadowRes = Math.max(1, this.sunLight.shadow.mapSize.x);
    const texelSize = (shadowHalf * 2) / shadowRes;
    const snapX = Math.round(this.playerPos.x / texelSize) * texelSize;
    const snapZ = Math.round(this.playerPos.z / texelSize) * texelSize;
    this.sunLight.target.position.set(snapX, this.playerPos.y, snapZ);
    this.sunLight.position.set(
      snapX + sunDirX * 85,
      this.playerPos.y + sunDirY * 85,
      snapZ + sunDirZ * 85,
    );
    const stormDim = 1 - Math.max(this.rainIntensity * 0.62, this.activeWeather === 'cloudy' ? 0.28 : 0);
    this.sunLight.intensity = THREE.MathUtils.lerp(0.0, 3.1, Math.pow(dayFactor, 0.82)) * stormDim;

    _colorA.setHex(0xfff1cf);
    _colorB.setHex(0xff8c42);
    this.sunLight.color.copy(_colorA).lerp(_colorB, twilight * 0.88);

    this.moonLight.position.set(
      this.playerPos.x - sunDirX * 80,
      Math.max(12, -sunDirY * 80),
      this.playerPos.z - sunDirZ * 80,
    );
    const nightFactor = 1 - dayFactor;
    this.moonLight.intensity = 0.16 + nightFactor * 0.56;

    _colorA.setHex(0x3a6fa0);
    _colorB.setHex(0x212c47);
    _colorC.setHex(0x060b14);
    if (dayFactor > 0.35) {
      this.world.skyUniforms.uTopColor.value.copy(_colorB).lerp(_colorA, (dayFactor - 0.35) / 0.65);
    } else {
      this.world.skyUniforms.uTopColor.value.copy(_colorC).lerp(_colorB, dayFactor / 0.35);
    }

    _colorA.setHex(0xc8dad8);
    _colorB.setHex(0xd87b4a);
    _colorC.setHex(0x0c1420);
    this.world.skyUniforms.uHorizonColor.value
      .copy(_colorC)
      .lerp(_colorA, dayFactor)
      .lerp(_colorB, twilight * 0.72);

    const overcast = Math.max(this.rainIntensity, this.activeWeather === 'cloudy' ? 0.45 : 0);
    if (overcast > 0.01) {
      _colorB.setHex(0x3e4b53).multiplyScalar(0.3 + dayFactor * 0.72);
      this.world.skyUniforms.uTopColor.value.lerp(_colorB, overcast * 0.82);
      _colorB.setHex(0x526068).multiplyScalar(0.35 + dayFactor * 0.74);
      this.world.skyUniforms.uHorizonColor.value.lerp(_colorB, overcast * 0.78);
    }

    _colorA.setHex(0xf4f2ec);
    _colorB.setHex(0xffb585);
    _colorC.setHex(0x162133);
    this.world.skyUniforms.uCloudColor.value
      .copy(_colorC)
      .lerp(_colorA, dayFactor)
      .lerp(_colorB, twilight * 0.72);

    if (this.inCave && this.phase === 'playing') {
      _colorA.setHex(0x030407);
      this.fog.color.copy(_colorA);
      this.scene.background = this.fog.color;
      this.fog.density = 0.048;
      this.sunLight.intensity = 0;
      this.moonLight.intensity = 0;
      this.hemiLight.intensity = 0.03;
      this.scene.environmentIntensity = 0.04;
    } else if (this.isUnderwater && this.phase === 'playing') {
      _colorA.setHex(0x114552);
      this.fog.color.copy(_colorA);
      this.scene.background = this.fog.color;
      this.fog.density = 0.088;
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.26, 0.78, dayFactor) * (1 - overcast * 0.22);
      this.scene.environmentIntensity = this.hdriEnvIntensity;
    } else {
      this.fog.color.copy(this.world.skyUniforms.uHorizonColor.value);
      this.scene.background = this.fog.color;
      const baseFog = THREE.MathUtils.lerp(0.0145, 0.0068, dayFactor);
      this.fog.density = baseFog + this.fogIntensity * 0.0145 + this.rainIntensity * 0.0085;
      this.hemiLight.intensity = THREE.MathUtils.lerp(0.26, 0.78, dayFactor) * (1 - overcast * 0.22);
      this.scene.environmentIntensity = this.hdriEnvIntensity;
    }
    _colorA.setHex(0x9ec4e8);
    _colorB.setHex(0x1e2d44);
    this.hemiLight.color.copy(_colorB).lerp(_colorA, dayFactor);

    this.world.sunDisc.position.set(
      this.camera.position.x + sunDirX * 320,
      sunDirY * 320,
      this.camera.position.z + sunDirZ * 320,
    );
    this.world.sunDisc.visible = sunSin > -0.15 && overcast < 0.65;

    this.world.moonDisc.position.set(
      this.camera.position.x - sunDirX * 320,
      -sunDirY * 320,
      this.camera.position.z - sunDirZ * 320,
    );
    this.world.moonDisc.visible = sunSin < 0.2 && overcast < 0.55;

    this.world.starMat.opacity = THREE.MathUtils.clamp((nightFactor - 0.35) / 0.5, 0, 0.92) * (1 - overcast);
    this.world.fireflyMat.opacity = THREE.MathUtils.clamp((nightFactor - 0.25) / 0.45, 0, 0.9) * (1 - this.rainIntensity * 0.7);

    const rayStrength =
      THREE.MathUtils.clamp(Math.sin(Math.max(0, sunSin) * Math.PI), 0, 1) *
      (1 - overcast * 0.88) *
      (0.45 + this.fogIntensity * 0.65);
    const qualityMul = this.settings.graphicsQuality === 'high' ? 1.0 : this.settings.graphicsQuality === 'medium' ? 0.6 : 0.0;
    this.world.godRayMat.uniforms.uOpacity.value = 0.125 * rayStrength * qualityMul;
    this.world.godRayMat.uniforms.uColor.value.setHex(twilight > 0.25 ? 0xffc67d : 0xffe9b5);
    this.world.godRaysGroup.position.set(
      this.playerPos.x + sunDirX * 14,
      this.playerPos.y + 4,
      this.playerPos.z + sunDirZ * 14,
    );
    this.world.godRaysGroup.rotation.z = -sunCos * 0.46;
    this.world.godRaysGroup.rotation.y = Math.atan2(sunDirX, sunDirZ) * 0.25;
    this.postFx?.updateAtmosphere(dayFactor, twilight, this.rainIntensity, this.phase === 'cutscene');

    // Sync sky, sun, fog, and weather lighting into all custom GLSL water shaders
    const wSets = [
      this.world.waterUniforms.lake,
      this.world.waterUniforms.sea,
      this.world.waterUniforms.swamp,
      this.world.waterUniforms.stream,
    ];
    const sunDir = this.world.skyUniforms.uSunDir.value;
    for (const u of wSets) {
      u.uSunDir.value.copy(sunDir);
      u.uSunColor.value.copy(this.sunLight.color);
      u.uSkyZenith.value.copy(this.world.skyUniforms.uTopColor.value);
      u.uSkyHorizon.value.copy(this.world.skyUniforms.uHorizonColor.value);
      u.uFogColor.value.copy(this.fog.color);
      u.uFogDensity.value = this.fog.density;
      u.uRain.value = this.rainIntensity;
      u.uWind.value = this.windIntensity;
    }
  }

  private resolveCameraDistance(shoulderPos: THREE.Vector3, backDir: THREE.Vector3, desiredDist: number): number {
    if (desiredDist <= 0.1) return 0;
    let safeDist = desiredDist;
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      const d = (i / steps) * desiredDist;
      const sx = shoulderPos.x + backDir.x * d;
      const sy = shoulderPos.y + backDir.y * d;
      const sz = shoulderPos.z + backDir.z * d;

      // Prevent clipping beneath terrain
      if (sy < getTerrainHeight(sx, sz) + 0.55) {
        safeDist = Math.min(safeDist, Math.max(0.45, ((i - 1) / steps) * desiredDist));
        break;
      }

      // Prevent clipping inside trees, rocks, camps
      let hit = false;
      for (const c of this.world.cylColliders) {
        if (Math.hypot(sx - c.x, sz - c.z) < c.radius + 0.42) {
          hit = true;
          break;
        }
      }
      if (hit) {
        safeDist = Math.min(safeDist, Math.max(0.55, ((i - 1) / steps) * desiredDist));
        break;
      }
    }
    return safeDist;
  }

  private stepPlayer(dt: number): void {
    let moveForward =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) +
      this.touchMoveY;
    let moveRight =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
      this.touchMoveX;

    const mag = Math.hypot(moveForward, moveRight);
    if (mag > 1) {
      moveForward /= mag;
      moveRight /= mag;
    }

    // Riding a built wooden rowboat across lakes, sea, or deep channels
    if (this.ridingBoatId) {
      const boat = this.placedStructures.find((s) => s.id === this.ridingBoatId);
      if (boat) {
        const steerSpeed = 1.65;
        this.yaw -= moveRight * steerSpeed * dt;
        const thrust = moveForward * 7.8;
        this.boatSpeed = THREE.MathUtils.damp(this.boatSpeed, thrust, 2.2, dt);
        const fx = -Math.sin(this.yaw);
        const fz = -Math.cos(this.yaw);
        const bNextX = boat.x + fx * this.boatSpeed * dt;
        const bNextZ = boat.z + fz * this.boatSpeed * dt;
        if (getWaterDepth(bNextX, bNextZ) > 0.16) {
          boat.x = bNextX;
          boat.z = bNextZ;
        } else {
          this.boatSpeed *= -0.25;
        }
        boat.rotation = this.yaw + Math.PI;
        const bob = Math.sin(this.elapsedTime * 2.1 + boat.x * 0.25) * 0.06;
        boat.y = WATER_LEVEL - 0.14 + bob;
        boat.group.position.set(boat.x, boat.y, boat.z);
        boat.group.rotation.y = boat.rotation;
        boat.group.rotation.z = Math.sin(this.elapsedTime * 1.5) * 0.025 + moveRight * 0.04;
        this.playerPos.set(boat.x, boat.y + 0.36, boat.z);
        this.isSwimming = false;
        this.isUnderwater = false;
        this.inShallowWater = false;
        this.grounded = true;
        this.isMoving = Math.abs(this.boatSpeed) > 0.4;
        if (this.isMoving) {
          this.boatWakeAccum += dt;
          if (this.boatWakeAccum >= 0.72) {
            this.boatWakeAccum = 0;
            this.audio.playWaterSplash(false);
          }
        }
        const curStam = this.stats.stamina ?? 100;
        this.stats.stamina = Math.min(100, curStam + SURVIVAL_BALANCE.stamina.regenWalkPerSec * dt);
        if (this.stats.stamina >= SURVIVAL_BALANCE.stamina.sprintResumeThreshold) {
          this.staminaExhausted = false;
        }
      } else {
        this.ridingBoatId = null;
      }
    }

    const wantSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint) && moveForward > 0.2;
    let curStamina = this.stats.stamina ?? 100;
    const sprinting = !this.ridingBoatId && wantSprint && !this.staminaExhausted && curStamina > 0.5;

    let movedDist = 0;
    const depthHere = getWaterDepth(this.playerPos.x, this.playerPos.z);

    if (!this.ridingBoatId) {
      const swimMode = depthHere > 0.92 && isInAnyDeepWaterBody(this.playerPos.x, this.playerPos.z, 0.2);
      if (swimMode && this.crouching) this.crouching = false;
      const baseSpeed = this.crouching ? CROUCH_SPEED : sprinting && !this.crouching ? SPRINT_SPEED : WALK_SPEED;
      const speed = swimMode
        ? (sprinting ? 4.8 : 3.15)
        : baseSpeed * (this.inShallowWater ? 0.74 : 1.0);

      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      _right.crossVectors(_forward, _up).normalize();

      const moveX = (_forward.x * moveForward + _right.x * moveRight) * speed * dt;
      const moveZ = (_forward.z * moveForward + _right.z * moveRight) * speed * dt;

      const prevX = this.playerPos.x;
      const prevZ = this.playerPos.z;
      let nextX = prevX + moveX;
      let nextZ = prevZ + moveZ;

      // Keep player inside carved cave corridors & out of rock pillars/shrines/ore veins when underground
      if (this.inCave) {
        const extraObs = this.caveSystem?.getObstacleCollidersForCave(this.activeCaveId) ?? [];
        const clamped = clampToCaveWalkable(nextX, nextZ, PLAYER_RADIUS, this.activeCaveId, extraObs);
        nextX = clamped.x;
        nextZ = clamped.z;
      } else {
        const resolved = this.resolveSurfaceActorCollision(nextX, nextZ, PLAYER_RADIUS);
        nextX = resolved.x;
        nextZ = resolved.z;
      }

      this.playerPos.x = nextX;
      this.playerPos.z = nextZ;

      this.caveTransitionCooldown = Math.max(0, this.caveTransitionCooldown - dt);
      if (this.phase === 'playing' && this.caveTransitionCooldown <= 0) {
        if (!this.inCave) {
          const walkEnt = this.caveSystem?.findWalkInEntrance(nextX, nextZ);
          if (walkEnt) {
            this.enterCave(walkEnt);
            return;
          }
        } else if (this.caveSystem?.isNearExit(nextX, nextZ, this.activeCaveId)) {
          this.exitCave();
          return;
        }
      }

      movedDist = Math.hypot(nextX - prevX, nextZ - prevZ);
      this.summary.distanceWalked += movedDist;

      const groundY = this.inCave ? getCaveFloorYAt(nextX, nextZ) : this.getSurfaceFloorY(nextX, nextZ);
      const waterDepth = this.inCave ? 0 : getWaterDepth(nextX, nextZ);
      const inAnyWater = !this.inCave && waterDepth > 0.14 && isInActualWater(nextX, nextZ, 0.2);
      this.inShallowWater = inAnyWater && waterDepth <= 0.92;
      this.isSwimming = waterDepth > 0.92 && isInAnyDeepWaterBody(nextX, nextZ, 0.2);

      if (inAnyWater && !this.wasInWater) {
        const heavy = waterDepth > 0.8 || this.velocityY < -3.0;
        this.audio.playWaterSplash(heavy);
        this.spawnWaterSplash(nextX, nextZ, heavy);
      } else if (!inAnyWater && this.wasInWater && waterDepth <= 0.05) {
        this.audio.playWaterSplash(false);
        this.spawnWaterSplash(nextX, nextZ, false);
      }
      this.wasInWater = inAnyWater;

      if (this.isSwimming) {
        // Buoyant swimming physics: Space rises, KeyC dives, otherwise floats gently at surface
        const wantUp = this.keys.has('Space') || this.touchJumpQueued;
        this.touchJumpQueued = false;
        const wantDive = this.keys.has('KeyC');
        const surfaceY = WATER_LEVEL - 1.25;
        let targetVY = (surfaceY - this.playerPos.y) * 2.8;
        if (wantUp) targetVY = 2.65;
        else if (wantDive) targetVY = -2.45;
        this.velocityY = THREE.MathUtils.damp(this.velocityY, targetVY, 5.0, dt);
        this.playerPos.y = Math.max(groundY + 0.05, Math.min(WATER_LEVEL - 0.95, this.playerPos.y + this.velocityY * dt));
        this.grounded = false;
        this.coyoteTimer = 0.08;
      } else {
        if (this.grounded) {
          this.coyoteTimer = 0.12;
        } else {
          this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
        }

        const wantJump = this.keys.has('Space') || this.touchJumpQueued;
        this.touchJumpQueued = false;
        if (wantJump && this.coyoteTimer > 0) {
          this.velocityY = JUMP_SPEED;
          this.grounded = false;
          this.coyoteTimer = 0;
          this.spendStamina(SURVIVAL_BALANCE.stamina.jumpCost);
          curStamina = this.stats.stamina ?? 100;
          this.audio.playJump();
        }

        this.preLandVelY = this.velocityY;
        this.velocityY -= GRAVITY * dt;
        this.playerPos.y += this.velocityY * dt;

        if (this.playerPos.y <= groundY) {
          this.playerPos.y = groundY;
          if (!this.prevGrounded && this.preLandVelY < -3.8) {
            const impact = Math.min(1.3, Math.abs(this.preLandVelY) / 11.5);
            this.landSquashTimer = Math.min(0.28, 0.14 + impact * 0.12);
            this.audio.playLanding(impact, this.getSurfaceAt(this.playerPos.x, this.playerPos.y, this.playerPos.z));
          }
          this.velocityY = 0;
          this.grounded = true;
        } else if (this.playerPos.y - groundY < 0.25 && this.velocityY <= 0 && this.grounded) {
          this.playerPos.y = groundY;
          this.velocityY = 0;
        } else {
          this.grounded = false;
        }
        this.prevGrounded = this.grounded;
      }

      // Check if player eyes are submerged underwater (triggers oxygen drain + underwater teal fog)
      this.isUnderwater = this.isSwimming && (this.playerPos.y + PLAYER_EYE_HEIGHT) < WATER_LEVEL - 0.08;

      // Balanced stamina drain & regeneration
      const movingNow = movedDist > 0.002;
      if (sprinting && movingNow) {
        const rate = this.isSwimming
          ? SURVIVAL_BALANCE.stamina.fastSwimDrainPerSec
          : SURVIVAL_BALANCE.stamina.sprintDrainPerSec;
        curStamina = Math.max(0, curStamina - rate * dt);
        if (curStamina <= 0.1) this.staminaExhausted = true;
      } else {
        const regen = this.isSwimming
          ? SURVIVAL_BALANCE.stamina.regenSlowSwimPerSec
          : movingNow
            ? SURVIVAL_BALANCE.stamina.regenWalkPerSec
            : SURVIVAL_BALANCE.stamina.regenIdlePerSec;
        curStamina = Math.min(100, curStamina + regen * dt);
        if (this.staminaExhausted && curStamina >= SURVIVAL_BALANCE.stamina.sprintResumeThreshold) {
          this.staminaExhausted = false;
        }
      }
      this.stats.stamina = curStamina;

      this.isMoving = movingNow && (this.grounded || this.isSwimming);
      if (this.isMoving) {
        this.headBobPhase += dt * (this.isSwimming ? (sprinting ? 7.2 : 5.0) : (sprinting ? 12.2 : 8.2));
        if (this.isSwimming) {
          this.swimStrokeAccum += dt * (sprinting ? 1.45 : 1.0);
          if (this.swimStrokeAccum >= 0.72) {
            this.swimStrokeAccum = 0;
            this.audio.playSwimStroke();
          }
        } else {
          this.footstepAccum += dt * (sprinting ? 1.55 : 1.0);
          if (this.footstepAccum >= 0.44) {
            this.footstepAccum = 0;
            const surface = this.getSurfaceAt(this.playerPos.x, this.playerPos.y, this.playerPos.z);
            this.audio.playFootstep(sprinting, this.inShallowWater, surface);
          }
        }
      } else {
        this.headBobPhase = THREE.MathUtils.damp(this.headBobPhase, Math.round(this.headBobPhase / Math.PI) * Math.PI, 4, dt);
      }

      if (curStamina < 24 || this.staminaExhausted) {
        this.breathTimer -= dt;
        if (this.breathTimer <= 0) {
          this.breathTimer = this.staminaExhausted ? 1.05 : 1.55;
          this.audio.playBreathing(this.staminaExhausted);
        }
      } else {
        this.breathTimer = 0.2;
      }
    }

    // Smooth camera transition between First-Person & Third-Person with collision avoidance
    const targetDist = this.settings.cameraMode === 'third' ? THIRD_PERSON_DIST : 0;
    this.currentCamDist = THREE.MathUtils.damp(this.currentCamDist, targetDist, 9.5, dt);
    const isThirdVisual = this.currentCamDist > 0.45;
    const bobOffset = !isThirdVisual && this.isMoving ? Math.sin(this.headBobPhase) * (sprinting ? 0.075 : 0.045) : 0;

    // Decay impact recoil punch cleanly
    this.swingRecoil = THREE.MathUtils.damp(this.swingRecoil, 0, 14, dt);

    this.landSquashTimer = Math.max(0, this.landSquashTimer - dt);
    this.collectAnimTimer = Math.max(0, this.collectAnimTimer - dt);
    const targetEye = this.crouching && !this.isSwimming ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT;
    this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, targetEye, 10, dt);
    const landDip = this.landSquashTimer > 0 ? -Math.sin((this.landSquashTimer / 0.28) * Math.PI) * 0.14 : 0;

    _eyeOrigin.set(this.playerPos.x, this.playerPos.y + this.currentEyeHeight + bobOffset + landDip, this.playerPos.z);
    if (this.currentCamDist < 0.05) {
      this.camera.position.copy(_eyeOrigin);
      this.camera.rotation.set(this.pitch - this.swingRecoil, this.yaw, 0, 'YXZ');
    } else {
      // Camera looks along yaw/pitch from behind & slightly above shoulder
      const backX = Math.sin(this.yaw) * Math.cos(this.pitch * 0.65);
      const backY = -Math.sin(this.pitch * 0.65) + 0.24;
      const backZ = Math.cos(this.yaw) * Math.cos(this.pitch * 0.65);
      _rayDir.set(backX, backY, backZ).normalize();
      const safeDist = this.resolveCameraDistance(_eyeOrigin, _rayDir, this.currentCamDist);
      this.camera.position.set(
        _eyeOrigin.x + _rayDir.x * safeDist,
        _eyeOrigin.y + _rayDir.y * safeDist,
        _eyeOrigin.z + _rayDir.z * safeDist,
      );
      this.camera.rotation.set(this.pitch - this.swingRecoil * 0.5, this.yaw, 0, 'YXZ');
    }

    // Advance multi-phase swing state machine (shared lock & impact trigger)
    let swingPitchOffset = 0;
    let swingRollOffset = 0;
    let swingForwardOffset = 0;
    let swingRightOffset = 0;
    let swingUpOffset = 0;
    if (this.swingState !== 'idle') {
      this.swingElapsed += dt;
      const u = Math.min(1, this.swingElapsed / Math.max(0.1, this.swingDuration));
      const wu = SURVIVAL_BALANCE.chopSwing.windupEndFrac;
      const imp = SURVIVAL_BALANCE.chopSwing.impactFrac;
      const ft = SURVIVAL_BALANCE.chopSwing.followThroughEndFrac;

      if (u < wu) {
        // Phase 1: Wind-up — draw axe up and back to shoulder
        this.swingState = 'windup';
        const k = THREE.MathUtils.smoothstep(u / wu, 0, 1);
        swingPitchOffset = k * 0.72;
        swingRollOffset = -k * 0.36;
        swingUpOffset = k * 0.16;
        swingRightOffset = k * 0.08;
        swingForwardOffset = -k * 0.08;
      } else if (u < imp) {
        // Phase 2: Accelerating forward chop toward trunk
        this.swingState = 'swing';
        if (!this.swingWhooshPlayed) {
          this.swingWhooshPlayed = true;
          this.audio.playSwingWhoosh();
        }
        const k = Math.pow((u - wu) / (imp - wu), 1.65);
        swingPitchOffset = THREE.MathUtils.lerp(0.72, -1.08, k);
        swingRollOffset = THREE.MathUtils.lerp(-0.36, 0.42, k);
        swingUpOffset = THREE.MathUtils.lerp(0.16, -0.06, k);
        swingRightOffset = THREE.MathUtils.lerp(0.08, -0.14, k);
        swingForwardOffset = THREE.MathUtils.lerp(-0.08, 0.24, k);
      } else if (u < ft) {
        // Phase 3: Impact (once!) & heavy follow-through
        if (!this.swingImpactDone) {
          this.resolveSwingImpact();
        }
        this.swingState = 'followthrough';
        const k = (u - imp) / (ft - imp);
        swingPitchOffset = THREE.MathUtils.lerp(-1.08, -0.78, k);
        swingRollOffset = THREE.MathUtils.lerp(0.42, 0.28, k);
        swingUpOffset = THREE.MathUtils.lerp(-0.06, -0.04, k);
        swingRightOffset = THREE.MathUtils.lerp(-0.14, -0.1, k);
        swingForwardOffset = THREE.MathUtils.lerp(0.24, 0.14, k);
      } else if (u < 1) {
        // Phase 4: Smooth return to ready pose
        this.swingState = 'recover';
        const k = THREE.MathUtils.smoothstep((u - ft) / (1 - ft), 0, 1);
        swingPitchOffset = THREE.MathUtils.lerp(-0.78, 0, k);
        swingRollOffset = THREE.MathUtils.lerp(0.28, 0, k);
        swingUpOffset = THREE.MathUtils.lerp(-0.04, 0, k);
        swingRightOffset = THREE.MathUtils.lerp(-0.1, 0, k);
        swingForwardOffset = THREE.MathUtils.lerp(0.14, 0, k);
      } else {
        this.swingState = 'idle';
        this.swingMode = 'none';
        this.swingTargetTreeId = null;
        this.swingImpactDone = false;
        this.swingElapsed = 0;
      }
    }

    // Update realistic human survivor.glb via shared skeletal animation helper
    if (this.realisticPlayerRig) {
      const rig = this.realisticPlayerRig;
      rig.root.visible = isThirdVisual;
      rig.root.position.copy(this.playerPos);
      rig.root.rotation.y = this.yaw;

      const rawYawDelta = Math.atan2(Math.sin(this.yaw - this.lastAnimYaw), Math.cos(this.yaw - this.lastAnimYaw));
      this.lastAnimYaw = this.yaw;
      this.animTurnVel = THREE.MathUtils.damp(this.animTurnVel, THREE.MathUtils.clamp(rawYawDelta / Math.max(0.016, dt), -4.5, 4.5), 10, dt);

      const landK = this.landSquashTimer > 0 ? Math.sin((this.landSquashTimer / 0.28) * Math.PI) : 0;
      const collectK = this.collectAnimTimer > 0 ? Math.sin((this.collectAnimTimer / 0.42) * Math.PI) : 0;
      const useK =
        this.useAnimTimer > 0
          ? Math.sin(Math.min(1, 1 - this.useAnimTimer / 0.78) * Math.PI)
          : 0;

      this.poseSurvivorRig(rig, this.survivorHandAttach, this.survivorHeldItems, this.survivorTorchObj, this.survivorLighterObj, this.survivorSparksObj, {
        visible: isThirdVisual,
        moving: this.isMoving,
        sprinting,
        crouching: this.crouching,
        swimming: this.isSwimming,
        grounded: this.grounded,
        ridingBoat: this.ridingBoatId !== null,
        pitch: this.pitch,
        turnVel: this.animTurnVel,
        walkPhase: this.headBobPhase,
        swingActive: this.swingState !== 'idle',
        swingPitchOffset,
        swingRollOffset,
        useK,
        useKind: this.useAnimKind,
        collectK,
        landK,
        equippedTool: this.equippedTool,
        lighterFuel: this.getActiveHotbarSlot()?.fuel ?? 80,
        boneArmor: (this.stats.armor ?? 0) > 0,
      });

      if (this.avatar) this.avatar.group.visible = false;
    } else if (this.avatar) {
      this.avatar.group.visible = isThirdVisual;
      this.avatar.group.position.copy(this.playerPos);
      this.avatar.group.rotation.y = this.yaw;

      const bodyTilt = this.isSwimming ? -0.95 : sprinting && this.isMoving ? -0.14 : 0;
      const bodyBob = this.isMoving && !this.isSwimming ? Math.abs(Math.sin(this.headBobPhase)) * (sprinting ? 0.08 : 0.04) : 0;
      this.avatar.bodyRoot.rotation.x = THREE.MathUtils.damp(this.avatar.bodyRoot.rotation.x, bodyTilt, 8, dt);
      this.avatar.bodyRoot.position.y = bodyBob + (this.isSwimming ? 0.25 : 0);
      this.avatar.headPivot.rotation.x = THREE.MathUtils.clamp(this.pitch * 0.48 + (this.isSwimming ? 0.55 : 0), -0.6, 0.75);

      const swing = this.isMoving ? Math.sin(this.headBobPhase) * (this.isSwimming ? 0.55 : sprinting ? 0.68 : 0.42) : 0;
      if (!this.grounded && !this.isSwimming) {
        this.avatar.leftLeg.rotation.x = -0.35;
        this.avatar.rightLeg.rotation.x = 0.25;
        this.avatar.leftKnee.rotation.x = 0.45;
        this.avatar.rightKnee.rotation.x = 0.35;
      } else {
        this.avatar.leftLeg.rotation.x = swing;
        this.avatar.rightLeg.rotation.x = -swing;
        this.avatar.leftKnee.rotation.x = Math.max(0, -swing * 0.65);
        this.avatar.rightKnee.rotation.x = Math.max(0, swing * 0.65);
      }
      this.avatar.leftArm.rotation.x = this.isSwimming ? -1.45 + Math.sin(this.headBobPhase) * 0.45 : -swing * 0.75;
      if (this.swingState !== 'idle') {
        this.avatar.rightArm.rotation.x = 0.35 + swingPitchOffset * 1.45;
        this.avatar.rightArm.rotation.z = swingRollOffset * 0.65;
      } else if (this.useAnimTimer > 0 && (this.useAnimKind === 'eat' || this.useAnimKind === 'drink')) {
        this.avatar.rightArm.rotation.x = -1.15;
        this.avatar.rightArm.rotation.z = -0.25;
      } else if (this.isSwimming) {
        this.avatar.rightArm.rotation.x = -1.45 - Math.sin(this.headBobPhase) * 0.45;
        this.avatar.rightArm.rotation.z = 0;
      } else if (this.equippedTool) {
        this.avatar.rightArm.rotation.x = -0.32 + swing * 0.18;
        this.avatar.rightArm.rotation.z = 0;
      } else {
        this.avatar.rightArm.rotation.x = swing * 0.68;
        this.avatar.rightArm.rotation.z = 0;
      }
    }

    const targetFov = this.spyglassActive && this.equippedTool === 'spyglass' ? 24 : sprinting && mag > 0.2 ? 75.5 : 70;
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 7, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.02) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Sync first-person viewmodel visibility & multi-phase swing / eat / drink / heal / fishing animations
    this.syncHeldToolsVisibility();
    let useLift = 0;
    let useChew = 0;
    if (this.useAnimTimer > 0) {
      this.useAnimTimer = Math.max(0, this.useAnimTimer - dt);
      const u = 1 - this.useAnimTimer / 0.78;
      useLift = Math.sin(Math.min(1, u) * Math.PI);
      useChew = Math.sin(u * Math.PI * 5.0) * 0.035;
      if (this.useAnimTimer <= 0) this.useAnimKind = 'none';
    }

    const bobY = this.isMoving ? Math.cos(this.headBobPhase) * 0.018 : Math.sin(this.elapsedTime * 1.8) * 0.004;
    const swayX = this.isMoving ? Math.sin(this.headBobPhase * 0.5) * 0.012 : Math.cos(this.elapsedTime * 1.1) * 0.003;
    const isNightView = this.isNightHour(this.timeOfDay);
    if (this.axeViewModel && this.axeViewModel.visible) {
      this.axeViewModel.position.set(
        0.34 + swingRightOffset + swayX,
        -0.29 + bobY + swingUpOffset,
        -0.45 - swingForwardOffset,
      );
      this.axeViewModel.rotation.set(
        0.22 + swingPitchOffset,
        -0.25 + swingRollOffset * 0.35,
        0.18 + swingRollOffset,
      );
    }
    if (this.spearViewModel && this.spearViewModel.visible) {
      const thrust = Math.max(0, -swingPitchOffset);
      this.spearViewModel.position.set(0.39 + swayX, -0.32 + bobY + thrust * 0.04, -0.45 - thrust * 0.34);
      this.spearViewModel.rotation.set(1.15 - thrust * 0.14, -0.15, 0.05);
    }
    if (this.torchViewModel) {
      const vis = this.torchViewModel.group.visible;
      this.torchViewModel.light.visible = vis;
      if (vis) {
        const flicker = 0.9 + Math.sin(this.elapsedTime * 15) * 0.1;
        this.torchViewModel.group.position.set(0.36 + swayX, -0.3 + bobY, -0.5);
        this.torchViewModel.group.rotation.set(0.16, -0.16, 0.12);
        this.torchViewModel.light.distance = this.inCave ? 28 : 18;
        this.torchViewModel.light.intensity = (this.inCave ? 68 : isNightView ? 48 : 20) * flicker;
        this.torchViewModel.flame.scale.set(flicker, 0.9 + Math.cos(this.elapsedTime * 19) * 0.15, flicker);
      }
    }

    if (this.heldModels) {
      const hm = this.heldModels;
      const active = this.getActiveHotbarSlot();
      for (const toolMesh of [hm.ironAxe, hm.pickaxe]) {
        if (toolMesh.visible) {
          toolMesh.position.set(
            0.34 + swingRightOffset + swayX,
            -0.29 + bobY + swingUpOffset,
            -0.45 - swingForwardOffset,
          );
          toolMesh.rotation.set(
            0.22 + swingPitchOffset,
            -0.25 + swingRollOffset * 0.35,
            0.18 + swingRollOffset,
          );
        }
      }
      if (hm.bow.group.visible) {
        const recoil = this.useAnimKind === 'bow' ? useLift * 0.085 : 0;
        hm.bow.group.position.set(-0.28 + swayX * 0.8, -0.22 + bobY, -0.48 + recoil);
        hm.bow.group.rotation.set(-recoil * 1.4, 0.08, 0.08);
      }
      if (hm.arrows.visible) {
        hm.arrows.position.set(0.32 + swayX, -0.3 + bobY, -0.46);
        hm.arrows.rotation.set(0.25, -0.2, 0.1);
      }
      const lighterVis = hm.lighter.group.visible;
      const hasFuel = lighterVis && (active?.fuel ?? 80) > 0;
      hm.lighter.flame.visible = hasFuel;
      hm.lighter.light.visible = hasFuel;
      if (lighterVis) {
        const flick = hasFuel ? 0.88 + Math.sin(this.elapsedTime * 22) * 0.14 : 0;
        const igniteLift = this.useAnimKind === 'ignite' ? useLift * 0.09 : 0;
        hm.lighter.light.intensity = hasFuel ? (isNightView ? 36 : 16) * flick : 0;
        hm.lighter.flame.scale.set(flick, flick * (1 + useLift * 0.5), flick);
        hm.lighter.group.position.set(0.3 + swayX, -0.24 + bobY + igniteLift, -0.42);
        hm.lighter.group.rotation.set(-0.08 + igniteLift * 0.6, -0.2, 0.06);
      }
      if (hm.flintSteel.group.visible) {
        const spMat = hm.flintSteel.sparks.material as THREE.PointsMaterial;
        spMat.opacity = this.useAnimKind === 'strike' ? useLift * 0.95 : 0;
        hm.flintSteel.group.position.set(0.28 + swayX, -0.28 + bobY + (this.useAnimKind === 'strike' ? useLift * 0.06 : 0), -0.44);
        hm.flintSteel.group.rotation.set(0, 0, this.useAnimKind === 'strike' ? useLift * 0.45 : 0);
      }
      if (hm.fishingRod.group.visible) {
        const tug = this.fishingState === 'bite' ? Math.sin(this.elapsedTime * 22) * 0.16 : 0;
        const castTilt = this.fishingState === 'waiting' || this.fishingState === 'bite' ? -0.18 : 0;
        hm.fishingRod.group.position.set(0.38 + swayX, -0.34 + bobY + tug * 0.25, -0.52);
        hm.fishingRod.group.rotation.set(castTilt + tug, 0, 0);
      }
      const eatRaise = this.useAnimKind === 'eat' ? useLift * 0.18 + useChew : 0;
      const eatShiftX = this.useAnimKind === 'eat' ? -useLift * 0.16 : 0;
      const eatRotX = this.useAnimKind === 'eat' ? useLift * 0.48 : 0;
      for (const fg of [
        hm.berries,
        hm.blueberries,
        hm.blackberries,
        hm.mushrooms,
        hm.herbs,
        hm.packagedFood,
        hm.rawFish,
        hm.cookedFish,
        hm.rawMeat,
        hm.cookedMeat,
      ]) {
        if (fg.visible) {
          fg.position.set(0.3 + swayX + eatShiftX, -0.28 + bobY + eatRaise, -0.44 + (this.useAnimKind === 'eat' ? useLift * 0.1 : 0));
          fg.rotation.set(eatRotX, 0, 0);
        }
      }
      if (hm.water.visible) {
        const drinkAmt = this.useAnimKind === 'drink' ? useLift : 0;
        hm.water.position.set(0.32 + swayX - drinkAmt * 0.2, -0.3 + bobY + drinkAmt * 0.22, -0.45 + drinkAmt * 0.12);
        hm.water.rotation.set(drinkAmt * 0.92, 0, drinkAmt * 0.15);
      }
      const healAmt = this.useAnimKind === 'heal' ? useLift : 0;
      for (const mg of [hm.medicine, hm.bandage, hm.healingSalve]) {
        if (mg.visible) {
          mg.position.set(0.3 + swayX - healAmt * 0.12, -0.28 + bobY + healAmt * 0.15, -0.45);
          mg.rotation.set(0, 0, healAmt * Math.sin(this.elapsedTime * 16) * 0.25);
        }
      }
      if (hm.logs.visible) {
        hm.logs.position.set(0.24 + swayX, -0.36 + bobY * 0.8, -0.55);
        hm.logs.rotation.set(0.2, 0.45, -0.15);
      }
      if (hm.sticks.visible) {
        hm.sticks.position.set(0.32 + swayX, -0.32 + bobY, -0.48);
        hm.sticks.rotation.set(0, 0, 0);
      }
      for (const smallMat of [
        hm.stone,
        hm.flint,
        hm.fiber,
        hm.ironOre,
        hm.feathers,
        hm.pineResin,
        hm.animalHide,
        hm.bone,
        hm.boneArmor,
      ]) {
        if (smallMat.visible) {
          smallMat.position.set(0.31 + swayX, -0.29 + bobY, -0.45);
          smallMat.rotation.set(0, 0, 0);
        }
      }
    }

    this.updateObjectiveProgress();
  }

  private stepSurvival(dt: number): void {
    let minFire = 999;
    let nearestFire: PlacedStructureRuntime | null = null;
    let sheltered = false;
    for (const s of this.placedStructures) {
      const d = Math.hypot(this.playerPos.x - s.x, this.playerPos.z - s.z);
      if (s.type === 'campfire' && s.lit && d < minFire) {
        minFire = d;
        nearestFire = s;
      }
      const bp = BLUEPRINTS.find((b) => b.id === s.type);
      if (bp?.canRest && d < (s.type === 'large_house' ? 5.2 : s.type === 'small_house' ? 4.4 : 3.6)) {
        sheltered = true;
      }
    }
    this.nearestFireDist = minFire;
    this.nearShelter = sheltered;
    if (nearestFire) {
      this.audio.updateCampfirePosition(nearestFire.x, nearestFire.y + 0.5, nearestFire.z, true);
    }

    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
    const hungerDrain =
      SURVIVAL_BALANCE.hungerDrainPerSec * (sprinting ? SURVIVAL_BALANCE.hungerSprintMult : 1) * dt;
    const thirstDrain =
      SURVIVAL_BALANCE.thirstDrainPerSec * (sprinting ? SURVIVAL_BALANCE.thirstSprintMult : 1) * dt;

    this.stats.hunger = Math.max(0, this.stats.hunger - hungerDrain);
    this.stats.thirst = Math.max(0, this.stats.thirst - thirstDrain);

    const nearFire = minFire < 7.5;
    const severeStorm = this.rainIntensity > 0.8 && !nearFire && !sheltered;

    // Health NEVER drains simply because time passes — only critical hunger/thirst or severe exposure
    if (this.stats.thirst <= SURVIVAL_BALANCE.thirstCriticalThreshold) {
      const severity =
        1 - this.stats.thirst / Math.max(1, SURVIVAL_BALANCE.thirstCriticalThreshold);
      this.stats.health = Math.max(
        0,
        this.stats.health - SURVIVAL_BALANCE.criticalDehydrateHealthDrainPerSec * (0.35 + severity * 0.65) * dt,
      );
    }
    if (this.stats.hunger <= SURVIVAL_BALANCE.hungerCriticalThreshold) {
      const severity =
        1 - this.stats.hunger / Math.max(1, SURVIVAL_BALANCE.hungerCriticalThreshold);
      this.stats.health = Math.max(
        0,
        this.stats.health - SURVIVAL_BALANCE.criticalStarveHealthDrainPerSec * (0.35 + severity * 0.65) * dt,
      );
    }
    if (
      this.stats.hunger > SURVIVAL_BALANCE.hungerCriticalThreshold &&
      this.stats.thirst > SURVIVAL_BALANCE.thirstCriticalThreshold
    ) {
      if (nearFire && this.stats.health < 100) {
        this.stats.health = Math.min(100, this.stats.health + SURVIVAL_BALANCE.fireWarmHealPerSec * dt);
      } else if (severeStorm && this.stats.health > 40) {
        this.stats.health = Math.max(0, this.stats.health - SURVIVAL_BALANCE.severeExposureHealthDrainPerSec * dt);
      } else if (
        this.stats.hunger >= SURVIVAL_BALANCE.wellFedHealThreshold &&
        this.stats.thirst >= SURVIVAL_BALANCE.wellFedHealThreshold &&
        this.stats.health < 100
      ) {
        this.stats.health = Math.min(100, this.stats.health + SURVIVAL_BALANCE.wellFedHealPerSec * dt);
      }
    }

    // Underwater oxygen drain & drowning damage
    let curO2 = this.stats.oxygen ?? 100;
    if (this.isUnderwater) {
      curO2 = Math.max(0, curO2 - SURVIVAL_BALANCE.swimming.oxygenDrainPerSec * dt);
      if (curO2 <= 0) {
        this.stats.health = Math.max(0, this.stats.health - SURVIVAL_BALANCE.swimming.drownDamagePerSec * dt);
        this.hurtFlash = Math.max(this.hurtFlash, 0.55);
        this.drownGaspTimer -= dt;
        if (this.drownGaspTimer <= 0) {
          this.drownGaspTimer = 1.65;
          this.audio.playDrownGasp();
        }
      }
    } else {
      curO2 = Math.min(100, curO2 + SURVIVAL_BALANCE.swimming.oxygenRegenPerSec * dt);
      this.drownGaspTimer = 0;
    }
    this.stats.oxygen = curO2;

    if (this.stats.health <= 0) {
      this.handlePlayerDeath(
        this.isUnderwater
          ? 'You drowned beneath the water. Your items remain where you fell.'
          : 'You succumbed to the wilderness. Your items remain where you fell.',
      );
    }
  }

  private updateFish(dt: number): void {
    const fishes = this.world?.fishes;
    if (!fishes || fishes.length === 0) return;
    const maxDist = getGraphicsProfile(this.settings.graphicsQuality).fishMaxDist;
    const maxDist2 = maxDist * maxDist;
    for (const f of fishes) {
      if (f.caughtCooldown > 0) {
        f.caughtCooldown -= dt;
        if (f.caughtCooldown <= 0) f.mesh.visible = true;
        continue;
      }
      const dx = f.centerX - this.playerPos.x;
      const dz = f.centerZ - this.playerPos.z;
      if (dx * dx + dz * dz > maxDist2) {
        f.mesh.visible = false;
        continue;
      }
      f.mesh.visible = true;
      f.angle += f.speed * dt;
      const fx = f.centerX + Math.cos(f.angle) * f.orbitRadius;
      const fz = f.centerZ + Math.sin(f.angle) * f.orbitRadius;
      const fy = f.depthY + Math.sin(this.elapsedTime * 1.4 + f.phase) * 0.08;
      f.mesh.position.set(fx, fy, fz);
      f.mesh.rotation.y = -f.angle;
      f.tailPivot.rotation.y = Math.sin(this.elapsedTime * (7.2 + f.speed * 4) + f.phase) * 0.34;
    }
  }

  private cancelFishing(): void {
    this.fishingState = 'idle';
    this.fishingTimer = 0;
    if (this.fishingBobber) {
      this.scene.remove(this.fishingBobber);
      this.fishingBobber.geometry.dispose();
      (this.fishingBobber.material as THREE.Material).dispose();
      this.fishingBobber = null;
    }
    if (this.fishingLine) {
      this.scene.remove(this.fishingLine);
      this.fishingLine.geometry.dispose();
      (this.fishingLine.material as THREE.Material).dispose();
      this.fishingLine = null;
    }
  }

  private handleFishingAction(): boolean {
    if (this.fishingState === 'idle') {
      this.camera.getWorldDirection(_rayDir);
      let hitPos: THREE.Vector3 | null = null;
      for (let dist = 4.5; dist <= 16; dist += 1.2) {
        const tx = this.playerPos.x + _rayDir.x * dist;
        const tz = this.playerPos.z + _rayDir.z * dist;
        if (getWaterDepth(tx, tz) > 0.32) {
          hitPos = new THREE.Vector3(tx, WATER_LEVEL + 0.04, tz);
          break;
        }
      }
      if (!hitPos) {
        this.showToast('Aim toward the sea, lake, or river to cast your line.', 'warning');
        return false;
      }
      this.fishingTargetPos.copy(hitPos);
      this.fishingState = 'waiting';
      this.fishingTimer =
        SURVIVAL_BALANCE.fishing.minBiteWaitSec +
        Math.random() * (SURVIVAL_BALANCE.fishing.maxBiteWaitSec - SURVIVAL_BALANCE.fishing.minBiteWaitSec);
      this.audio.playFishingCast();

      const bobberGeo = new THREE.SphereGeometry(0.11, 10, 8);
      const bobberMat = new THREE.MeshStandardMaterial({ color: 0xe64538, roughness: 0.35 });
      this.fishingBobber = new THREE.Mesh(bobberGeo, bobberMat);
      this.fishingBobber.position.copy(hitPos);
      this.scene.add(this.fishingBobber);

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        this.playerPos.clone(),
        hitPos.clone(),
      ]);
      const lineMat = new THREE.LineBasicMaterial({ color: 0xf4f0e8, transparent: true, opacity: 0.85 });
      this.fishingLine = new THREE.Line(lineGeo, lineMat);
      this.scene.add(this.fishingLine);
      this.showToast('Line cast — watch the bobber for a bite!', 'info');
      this.emitHud();
      return true;
    }

    if (this.fishingState === 'bite') {
      const slotIdx = this.slots.findIndex((s) => s?.itemId === 'fishing_rod');
      if (slotIdx !== -1) {
        this.damageSlotDurability(slotIdx, SURVIVAL_BALANCE.fishing.rodDurabilityPerCatch);
      }
      this.audio.playFishingCatch();
      this.tryCollectItem('raw_fish', 1, 'Caught a fresh fish! Cook it at a lit campfire.');
      this.cancelFishing();
      this.emitHud();
      return true;
    }

    this.cancelFishing();
    this.showToast('Reeled in line.', 'info');
    this.emitHud();
    return true;
  }

  private updateFishing(dt: number): void {
    if (this.fishingState === 'idle') return;
    if (this.equippedTool !== 'fishing_rod') {
      this.cancelFishing();
      return;
    }
    this.fishingTimer -= dt;
    if (this.fishingBobber) {
      const bob =
        this.fishingState === 'bite'
          ? -0.14 + Math.sin(this.elapsedTime * 28) * 0.1
          : Math.sin(this.elapsedTime * 3.0) * 0.04;
      this.fishingBobber.position.set(
        this.fishingTargetPos.x,
        WATER_LEVEL + 0.04 + bob,
        this.fishingTargetPos.z,
      );
    }
    if (this.fishingLine && this.heldModels) {
      this._fishTipVec.copy(this.heldModels.fishingRod.tipPos);
      this.heldModels.fishingRod.group.localToWorld(this._fishTipVec);
      const posAttr = this.fishingLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(0, this._fishTipVec.x, this._fishTipVec.y, this._fishTipVec.z);
      posAttr.setXYZ(
        1,
        this.fishingBobber ? this.fishingBobber.position.x : this.fishingTargetPos.x,
        this.fishingBobber ? this.fishingBobber.position.y : this.fishingTargetPos.y,
        this.fishingBobber ? this.fishingBobber.position.z : this.fishingTargetPos.z,
      );
      posAttr.needsUpdate = true;
    }

    if (this.fishingState === 'waiting' && this.fishingTimer <= 0) {
      this.fishingState = 'bite';
      this.fishingTimer = SURVIVAL_BALANCE.fishing.biteWindowSec;
      this.audio.playFishingBite();
      this.showToast('Fish on! Click / tap to reel in!', 'success');
      this.emitHud();
    } else if (this.fishingState === 'bite' && this.fishingTimer <= 0) {
      this.showToast('The fish got away.', 'warning');
      this.cancelFishing();
      this.emitHud();
    }
  }

  private setWorldPrompt(
    worldX: number,
    worldY: number,
    worldZ: number,
    key: string,
    label: string,
    detail?: string,
  ): void {
    if (!this.promptWorldPos) this.promptWorldPos = new THREE.Vector3();
    this.promptWorldPos.set(worldX, worldY, worldZ);
    this.prompt = { key, label, detail };
    this.updatePromptProjection();
  }

  private updatePromptProjection(): void {
    if (!this.prompt || !this.promptWorldPos) return;
    _projVec.copy(this.promptWorldPos).project(this.camera);
    if (_projVec.z < -1 || _projVec.z > 1) {
      this.prompt.screenX = undefined;
      this.prompt.screenY = undefined;
      return;
    }
    const sx = THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 12, 88);
    const sy = THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 12, 84);
    this.prompt.screenX = Math.round(sx * 10) / 10;
    this.prompt.screenY = Math.round(sy * 10) / 10;
  }

  private stepInteractionRaycast(): void {
    this.prompt = null;
    this.promptWorldPos = null;
    this.targetNode = null;
    this.targetEndlessBerry = null;
    this.targetCrashLoot = null;
    this.targetDropped = null;
    this.targetTreeId = null;
    this.targetRock = null;
    this.targetShelter = null;
    this.targetCampfire = null;
    this.targetCookCampfire = false;
    this.targetWorkbench = null;
    this.targetBoat = null;
    this.targetFarmTileId = null;
    this.targetAppleNodeId = null;
    this.targetWellLandmark = false;
    this.targetLivestockSpecies = null;
    this.targetFeedAnimalSpecies = null;
    this.targetDoorStruct = null;
    this.targetUtilityStruct = null;

    if (this.ridingBoatId) {
      const b = this.placedStructures.find((s) => s.id === this.ridingBoatId);
      if (b) this.setWorldPrompt(b.x, b.y + 1.0, b.z, 'E', 'Exit Boat');
      return;
    }

    if (this.placementType) return;

    this.nearCaveEntrance = null;

    this.camera.getWorldDirection(_rayDir);
    _eyeOrigin.set(this.playerPos.x, this.playerPos.y + PLAYER_EYE_HEIGHT, this.playerPos.z);
    this.raycaster.set(_eyeOrigin, _rayDir);
    this.raycaster.far = INTERACT_RANGE;

    const isBlockedByWall = (targetX: number, targetZ: number, shelterOnly = false): boolean => {
      const steps = 6;
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const sx = THREE.MathUtils.lerp(this.playerPos.x, targetX, t);
        const sz = THREE.MathUtils.lerp(this.playerPos.z, targetZ, t);
        for (const b of this.world.boxColliders) {
          if (shelterOnly) {
            if (b.kind !== 'shelterWall') continue;
          } else if (b.kind !== 'log' && b.kind !== 'shelterWall') {
            continue;
          }
          const c = Math.cos(b.rotation);
          const s = Math.sin(b.rotation);
          const dx = sx - b.x;
          const dz = sz - b.z;
          const lx = dx * c - dz * s;
          const lz = dx * s + dz * c;
          if (Math.abs(lx) < b.halfW && Math.abs(lz) < b.halfD) return true;
        }
      }
      return false;
    };

    // 1. Airplane crash loot pickups (strict distance & line-of-sight, zero per-frame filter alloc)
    if (this.world.crashLootTargets.length > 0 && this.world.crashSiteGroup.visible) {
      const cHits = this.raycaster.intersectObjects(this.world.crashLootTargets, false);
      if (cHits.length > 0 && cHits[0].distance <= INTERACT_RANGE) {
        const lootId = cHits[0].object.userData?.crashLootId as string | undefined;
        const found = this.world.crashLootNodes.find((n) => n.id === lootId && !n.collected && n.mesh.visible);
        if (found) {
          const distXZ = Math.hypot(found.x - this.playerPos.x, found.z - this.playerPos.z);
          if (distXZ <= INTERACT_RANGE && !isBlockedByWall(found.x, found.z)) {
            this.targetCrashLoot = found;
            const def = ITEM_DEFS[found.itemId];
            this.setWorldPrompt(
              found.x,
              found.y + 0.58,
              found.z,
              'E',
              found.itemId === 'water'
                ? 'Pick Up Water'
                : found.itemId === 'medicine'
                  ? 'Collect Medicine'
                  : `Collect ${def.shortName}`,
            );
            return;
          }
        }
      }
    }

    // 2. Placed interactive structures: Campfire, Cooking Hearth, Furnace, Doors/Gates, Workbench, Houses, Farm Builds
    for (const s of this.placedStructures) {
      const d = Math.hypot(this.playerPos.x - s.x, this.playerPos.z - s.z);
      if ((s.type === 'campfire' || s.type === 'campfire_grill' || s.type === 'furnace') && d < 3.5) {
        this.targetCampfire = s;
        if (s.type === 'furnace') {
          this.setWorldPrompt(s.x, s.y + 1.35, s.z, 'E', 'Open Furnace', 'Cook meats & smelt ore');
        } else if (!s.lit && s.type === 'campfire') {
          const active = this.getActiveHotbarSlot();
          const hasIgnite =
            active &&
            ((active.itemId === 'lighter' && (active.fuel ?? 80) > 0) ||
              (active.itemId === 'flint_steel' && (active.durability ?? 100) > 0));
          this.setWorldPrompt(
            s.x,
            s.y + 0.95,
            s.z,
            'E',
            'Light Campfire',
            hasIgnite ? undefined : 'Equip Lighter or Flint & Steel',
          );
        } else {
          this.targetCookCampfire = true;
          this.setWorldPrompt(s.x, s.y + 1.0, s.z, 'E', 'Open Cooking', 'Opens bag on right');
        }
        return;
      }
      if ((s.type === 'door_piece' || s.type === 'fence_gate' || s.type === 'wooden_gate') && d < 3.2) {
        this.targetDoorStruct = s;
        const label = s.type === 'fence_gate' ? 'Fence Gate' : s.type === 'wooden_gate' ? 'Gate' : 'Door';
        this.setWorldPrompt(s.x, s.y + 1.3, s.z, 'E', `${s.open ? 'Close' : 'Open'} ${label}`);
        return;
      }
      if (s.type === 'boat' && d < 4.2) {
        this.targetBoat = s;
        this.setWorldPrompt(s.x, s.y + 1.15, s.z, 'E', 'Board Boat');
        return;
      }
      if ((s.type === 'workbench' || s.type === 'farm_shed' || s.type === 'market_stall') && d < 3.4) {
        this.targetWorkbench = s;
        this.setWorldPrompt(
          s.x,
          s.y + 1.35,
          s.z,
          'E',
          s.type === 'market_stall' ? 'Use Trading Stall' : s.type === 'farm_shed' ? 'Use Tool Shed' : 'Use Workbench',
        );
        return;
      }
      if (s.type === 'windmill' && d < 4.4) {
        this.targetUtilityStruct = s;
        this.setWorldPrompt(s.x, s.y + 1.8, s.z, 'E', 'Grind Wheat → Flour', '2 Wheat → 2 Flour');
        return;
      }
      if (s.type === 'greenhouse' && d < 4.0) {
        this.targetUtilityStruct = s;
        this.setWorldPrompt(s.x, s.y + 1.6, s.z, 'E', 'Gather Seeds');
        return;
      }
      if (s.type === 'chicken_coop' && d < 3.4) {
        this.targetUtilityStruct = s;
        this.setWorldPrompt(s.x, s.y + 1.35, s.z, 'E', 'Collect Coop Items');
        return;
      }
      if (s.type === 'hay_bale_stack' && d < 3.2) {
        this.targetUtilityStruct = s;
        this.setWorldPrompt(s.x, s.y + 1.2, s.z, 'E', 'Take Wheat');
        return;
      }
      if (s.type === 'scarecrow' && d < 3.2) {
        this.targetUtilityStruct = s;
        this.setWorldPrompt(s.x, s.y + 1.9, s.z, 'E', 'Check Wheat Fields');
        return;
      }
      if (s.type === 'wooden_table' && d < 3.2) {
        this.targetUtilityStruct = s;
        this.setWorldPrompt(s.x, s.y + 1.15, s.z, 'E', 'Rest at Table', '+Stamina');
        return;
      }
      if ((s.type === 'storage_box' || s.type === 'storage_rack' || s.type === 'silo') && d < 3.4) {
        this.targetUtilityStruct = s;
        this.setWorldPrompt(s.x, s.y + 1.2, s.z, 'E', 'Open Storage Bag');
        return;
      }
      const bp = BLUEPRINTS.find((b) => b.id === s.type);
      if (bp?.canRest && d < (s.type === 'large_house' || s.type === 'two_story_house' ? 5.2 : s.type === 'small_house' || s.type === 'stone_house' ? 4.4 : 3.6)) {
        this.targetShelter = s;
        const canSleep = this.isNightHour(this.timeOfDay) || this.timeOfDay >= 17.5;
        this.setWorldPrompt(
          s.x,
          s.y + 1.55,
          s.z,
          'E',
          canSleep ? 'Sleep & Save' : 'Set Respawn & Save',
        );
        return;
      }
      if ((s.type === 'watering_well' || s.type === 'rain_collector') && d < 3.4) {
        this.targetWellLandmark = true;
        this.setWorldPrompt(s.x, s.y + 1.4, s.z, 'E', 'Refill Water / Can');
        return;
      }
    }

    // 2b. World landmark wells & rain collectors
    for (const lm of this.worldContent.landmarks) {
      if (lm.type !== 'watering_well' && lm.type !== 'rain_collector') continue;
      const d = Math.hypot(this.playerPos.x - lm.x, this.playerPos.z - lm.z);
      if (d < 3.5) {
        this.targetWellLandmark = true;
        const ly = getTerrainHeight(lm.x, lm.z);
        this.setWorldPrompt(lm.x, ly + 1.4, lm.z, 'E', 'Collect Water / Refill Can');
        return;
      }
    }

    // 2c. Orchard apple clusters
    if (this.worldContent.appleTargets.length > 0) {
      const aHits = this.raycaster.intersectObjects(this.worldContent.appleTargets, false);
      if (aHits.length > 0 && aHits[0].distance <= INTERACT_RANGE + 0.6) {
        const aId = aHits[0].object.userData?.appleNodeId as string | undefined;
        const found = this.worldContent.appleNodes.find((a) => a.id === aId && !a.harvested);
        if (found) {
          this.targetAppleNodeId = found.id;
          this.setWorldPrompt(found.x, found.y + 0.9, found.z, 'E', 'Collect Apples');
          return;
        }
      }
    }

    // 2d. 4x4 Wheat farm tiles (harvest with hoe / plant seeds / water every 20 mins)
    const farmHits = this.raycaster.intersectObjects(this.farmSystem.hitTargets, false);
    if (farmHits.length > 0 && farmHits[0].distance <= INTERACT_RANGE + 0.9) {
      const tileId = farmHits[0].object.userData?.farmTileId as string | undefined;
      const tile = tileId ? this.farmSystem.getTileById(tileId) : undefined;
      if (tile) {
        this.targetFarmTileId = tile.id;
        const ty = getTerrainHeight(tile.x, tile.z);
        if (tile.planted && tile.growth >= 0.72) {
          this.setWorldPrompt(tile.x, ty + 1.05, tile.z, 'E', 'Harvest Wheat', 'Uses Hoe · Gives Wheat & Seeds');
        } else if (!tile.planted) {
          this.setWorldPrompt(tile.x, ty + 0.75, tile.z, 'E', 'Plant Wheat Seeds');
        } else if (!isPlotWatered(tile, this.simTimeSec)) {
          this.setWorldPrompt(tile.x, ty + 0.95, tile.z, 'E', 'Water Crop', 'Dry — needs water every 20m');
        } else {
          const left = formatMinutesRemaining(getSecondsUntilDry(tile, this.simTimeSec));
          this.setWorldPrompt(
            tile.x,
            ty + 0.95,
            tile.z,
            'E',
            `Wheat ${Math.round(tile.growth * 100)}%`,
            `Water again in ${left}`,
          );
        }
        return;
      }
    }

    // 2e. Nearby animals: Feed to mate (when holding valid food) OR Milk Cow / Shear Sheep
    let bestFeed: { species: string; x: number; y: number; z: number; dist: number } | null = null;
    if (this.equippedTool) {
      for (const a of this.wildlife.animals) {
        if (a.deadTimer > 0 || !a.group.visible) continue;
        if (!canFeedAnimal(a.species, this.equippedTool)) continue;
        const d = Math.hypot(a.x - this.playerPos.x, a.z - this.playerPos.z);
        if (d < 3.9 && (!bestFeed || d < bestFeed.dist)) {
          bestFeed = { species: a.species, x: a.x, y: a.y, z: a.z, dist: d };
        }
      }
    }
    if (bestFeed) {
      this.targetFeedAnimalSpecies = bestFeed.species;
      const cap = bestFeed.species[0].toUpperCase() + bestFeed.species.slice(1);
      this.setWorldPrompt(
        bestFeed.x,
        bestFeed.y + 1.65,
        bestFeed.z,
        'E',
        `Feed ${cap} (Mate)`,
        `Uses ${ITEM_DEFS[this.equippedTool as ItemId]?.shortName ?? 'food'}`,
      );
      return;
    }

    let bestLv: { species: 'sheep' | 'cow'; x: number; y: number; z: number; dist: number; cd: number } | null = null;
    for (const a of this.wildlife.animals) {
      if ((a.species !== 'sheep' && a.species !== 'cow') || a.hp <= 0) continue;
      const d = Math.hypot(a.x - this.playerPos.x, a.z - this.playerPos.z);
      if (d < 3.4 && (!bestLv || d < bestLv.dist)) {
        bestLv = { species: a.species, x: a.x, y: a.y, z: a.z, dist: d, cd: a.harvestCooldown ?? 0 };
      }
    }
    if (bestLv) {
      this.targetLivestockSpecies = bestLv.species;
      this.setWorldPrompt(
        bestLv.x,
        bestLv.y + 1.55,
        bestLv.z,
        'E',
        bestLv.species === 'cow' ? 'Milk Cow' : 'Shear Sheep',
        bestLv.cd > 0 ? `Ready in ${Math.ceil(bestLv.cd)}s` : 'Hold Wheat to follow & mate',
      );
      return;
    }

    // 3. Dropped world item crates & heavy logs (synced with Rapier, generous pickup reach & wall-only LOS)
    if (this.droppedTargets.length > 0) {
      this.raycaster.far = DROPPED_INTERACT_RANGE;
      const dHits = this.raycaster.intersectObjects(this.droppedTargets, false);
      this.raycaster.far = INTERACT_RANGE;
      if (dHits.length > 0 && dHits[0].distance <= DROPPED_INTERACT_RANGE) {
        const droppedId = dHits[0].object.userData?.droppedId as string | undefined;
        const found = this.droppedItems.find((x) => x.id === droppedId);
        if (found) {
          const distXZ = Math.hypot(found.x - this.playerPos.x, found.z - this.playerPos.z);
          if (distXZ <= DROPPED_INTERACT_RANGE && !isBlockedByWall(found.x, found.z, true)) {
            this.targetDropped = found;
            const name = ITEM_DEFS[found.itemId].shortName;
            this.setWorldPrompt(
              found.x,
              found.y + 0.68,
              found.z,
              'E',
              `Pick Up ${name}`,
              found.qty > 1 ? `×${found.qty}` : undefined,
            );
            return;
          }
        }
      }
      // Foot-level gaze fallback so logs resting awkwardly on steep slopes are always collectible
      if (_rayDir.y < -0.22) {
        let bestDrop: DroppedItemRuntime | null = null;
        let bestDist = 2.65;
        for (const found of this.droppedItems) {
          const dx = found.x - this.playerPos.x;
          const dz = found.z - this.playerPos.z;
          const distXZ = Math.hypot(dx, dz);
          if (distXZ > bestDist || isBlockedByWall(found.x, found.z, true)) continue;
          const dot = (dx * _rayDir.x + dz * _rayDir.z) / Math.max(0.01, Math.hypot(_rayDir.x, _rayDir.z) * distXZ);
          if (distXZ < 1.2 || dot > 0.68) {
            bestDrop = found;
            bestDist = distXZ;
          }
        }
        if (bestDrop) {
          this.targetDropped = bestDrop;
          const name = ITEM_DEFS[bestDrop.itemId].shortName;
          this.setWorldPrompt(
            bestDrop.x,
            bestDrop.y + 0.68,
            bestDrop.z,
            'E',
            `Pick Up ${name}`,
            bestDrop.qty > 1 ? `×${bestDrop.qty}` : undefined,
          );
          return;
        }
      }
    }

    // 4. Collectible resource nodes (sticks, stone, flint, fiber, berries, mushrooms) + breakable empty bushes
    const hits = this.raycaster.intersectObjects(this.world.resourceTargets, false);
    if (hits.length > 0) {
      const nodeId = hits[0].object.userData?.nodeId as string | undefined;
      const node = this.world.resourceNodes.find((n) => n.id === nodeId);
      if (node && !node.broken) {
        if (!node.harvested) {
          this.targetNode = node;
          const itemId = normalizeResourceToItem(node.type);
          const itemDef = ITEM_DEFS[itemId];
          this.setWorldPrompt(
            node.x,
            node.y + 0.72,
            node.z,
            'E',
            itemId === 'sticks' ? 'Collect Stick' : `Collect ${itemDef.shortName}`,
            isBerryBushType(node.type) ? 'LMB: Break Bush' : undefined,
          );
          return;
        }
        if (isBerryBushType(node.type)) {
          this.targetNode = node;
          this.setWorldPrompt(
            node.x,
            node.y + 0.72,
            node.z,
            'E',
            'Break Bush (+Fiber)',
            `Berries regrow in ${formatRegrowRemaining(node.regrowAtHours, this.getTotalGameHours())}`,
          );
          return;
        }
      }
    }

    // 4b. Collectible dry-land berry bushes spawned dynamically across endless chunks (pick or break even if empty)
    const endlessBerries = this.world.endlessWorld.getNearbyBerryNodes(
      this.playerPos.x,
      this.playerPos.z,
      INTERACT_RANGE + 0.65,
      true,
    );
    if (endlessBerries.length > 0) {
      let bestBerry: EndlessBerryNode | null = null;
      let bestBerryDist = INTERACT_RANGE + 0.65;
      const xzH = Math.hypot(_rayDir.x, _rayDir.z);
      const rdx = xzH > 0.05 ? _rayDir.x / xzH : -Math.sin(this.yaw);
      const rdz = xzH > 0.05 ? _rayDir.z / xzH : -Math.cos(this.yaw);
      for (const b of endlessBerries) {
        const dx = b.x - this.playerPos.x;
        const dz = b.z - this.playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > bestBerryDist || isBlockedByWall(b.x, b.z, true)) continue;
        const dot = (dx * rdx + dz * rdz) / Math.max(0.01, dist);
        if (dist < 1.15 || dot > 0.68) {
          bestBerry = b;
          bestBerryDist = dist;
        }
      }
      if (bestBerry) {
        this.targetEndlessBerry = bestBerry;
        const itemDef = ITEM_DEFS[bestBerry.type];
        if (!bestBerry.harvested) {
          this.setWorldPrompt(
            bestBerry.x,
            bestBerry.y + 0.65,
            bestBerry.z,
            'E',
            `Pick ${itemDef.shortName}`,
            'LMB: Break Bush',
          );
        } else {
          this.setWorldPrompt(
            bestBerry.x,
            bestBerry.y + 0.65,
            bestBerry.z,
            'E',
            'Break Bush (+Fiber)',
            `Berries regrow in ${formatRegrowRemaining(bestBerry.regrowAtHours, this.getTotalGameHours())}`,
          );
        }
        return;
      }
    }

    // Horizontal camera direction for pitch-invariant rock & tree targeting
    const xzLen = Math.hypot(_rayDir.x, _rayDir.z);
    const dirX = xzLen > 0.05 ? _rayDir.x / xzLen : -Math.sin(this.yaw);
    const dirZ = xzLen > 0.05 ? _rayDir.z / xzLen : -Math.cos(this.yaw);

    // 6. Mine boulders with Pickaxe (reuse array for zero GC)
    const rockCandidates = this.rockCandidates;
    rockCandidates.length = 0;
    for (const c of this.world.cylColliders) rockCandidates.push(c);
    for (const c of this.world.endlessWorld.getNearbyRocks(this.playerPos.x, this.playerPos.z, 5.5)) {
      rockCandidates.push(c);
    }
    let bestRock: CylinderCollider | null = null;
    let bestRockDist = 999;
    for (const r of rockCandidates) {
      if (r.kind !== 'rock' || (this.minedRockCounts.get(r.id) ?? 0) >= 4) continue;
      const dx = r.x - this.playerPos.x;
      const dz = r.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 3.9 + r.radius) continue;
      const proj = dx * dirX + dz * dirZ;
      const perp = Math.abs(dx * dirZ - dz * dirX);
      const dot = proj / Math.max(0.01, dist);
      if ((dot > 0.55 || (proj > 0.1 && perp < r.radius + 0.85)) && dist < bestRockDist) {
        bestRock = r;
        bestRockDist = dist;
      }
    }

    // 7. Chop trees — works for BOTH core & outer-chunk endless trees at ANY camera pitch angle!
    const treeCandidates = this.treeCandidates;
    treeCandidates.length = 0;
    for (const t of this.world.trees) treeCandidates.push(t);
    for (const t of this.world.endlessWorld.getNearbyTrees(this.playerPos.x, this.playerPos.z, 9)) {
      treeCandidates.push(t);
    }
    let bestTree: ChoppableTree | null = null;
    let bestDist = 999;
    for (const t of treeCandidates) {
      if (t.harvested) continue;
      const dx = t.x - this.playerPos.x;
      const dz = t.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 4.6 + t.radius) continue;
      const proj = dx * dirX + dz * dirZ;
      const perp = Math.abs(dx * dirZ - dz * dirX);
      const dot = proj / Math.max(0.01, dist);
      if ((dot > 0.42 || (proj > 0.1 && perp < t.radius + 0.88)) && dist < bestDist) {
        bestTree = t;
        bestDist = dist;
      }
    }

    // Prefer whichever is closer along the player's gaze
    if (bestRock && (!bestTree || bestRockDist + 0.25 < bestDist) && this.swingState === 'idle') {
      this.targetRock = bestRock;
      const active = this.getActiveHotbarSlot();
      const hasPick = active?.itemId === 'pickaxe' && (active.durability ?? 100) > 0;
      const nx = bestRock.x + ((this.playerPos.x - bestRock.x) / Math.max(0.1, bestRockDist)) * (bestRock.radius * 0.9);
      const nz = bestRock.z + ((this.playerPos.z - bestRock.z) / Math.max(0.1, bestRockDist)) * (bestRock.radius * 0.9);
      this.setWorldPrompt(
        nx,
        getTerrainHeight(bestRock.x, bestRock.z) + 0.95,
        nz,
        'E',
        hasPick ? 'Mine Boulder' : 'Boulder',
        hasPick ? undefined : 'Craft & equip Pickaxe to mine',
      );
      return;
    }

    if (bestTree && this.swingState === 'idle') {
      this.targetTreeId = bestTree.id;
      const active = this.getActiveHotbarSlot();
      const hasAxeEquipped =
        active && (active.itemId === 'axe' || active.itemId === 'iron_axe') && (active.durability ?? 100) > 0;
      const nx = bestTree.x + ((this.playerPos.x - bestTree.x) / Math.max(0.1, bestDist)) * (bestTree.radius * 0.95);
      const nz = bestTree.z + ((this.playerPos.z - bestTree.z) / Math.max(0.1, bestDist)) * (bestTree.radius * 0.95);
      this.setWorldPrompt(
        nx,
        bestTree.y + 1.48,
        nz,
        'E',
        hasAxeEquipped
          ? `Chop ${bestTree.kind === 'pine' ? 'Pine' : 'Tree'}`
          : bestTree.kind === 'pine'
            ? 'Pine Tree'
            : 'Tree',
        hasAxeEquipped ? undefined : 'Find or craft an Axe to chop',
      );
    }
  }

  private updatePlacementPreview(): void {
    if (!this.placementType || !this.placementPreview) return;

    const bp = BLUEPRINTS.find((b) => b.id === this.placementType);
    const dist = bp?.placeDist ?? 4.0;
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const px = this.playerPos.x + fx * dist;
    const pz = this.playerPos.z + fz * dist;
    const py = getTerrainHeight(px, pz);
    const previewY =
      this.placementType === 'boat'
        ? WATER_LEVEL - 0.14
        : this.placementType === 'dock'
          ? WATER_LEVEL - 0.92
          : py;

    this.placementPos.set(px, previewY, pz);
    this.placementPreview.position.set(px, previewY, pz);
    this.placementPreview.rotation.y = this.placementRotation;

    const minClear = bp?.minClearance ?? 1.4;
    let valid = true;
    let reason: string | undefined;
    const waterDepth = getWaterDepth(px, pz);

    if (this.placementType === 'boat') {
      if (waterDepth < 0.2) {
        valid = false;
        reason = 'Place boats in water (lake, river, or sea).';
      }
    } else if (this.placementType === 'dock') {
      if (waterDepth > 3.8 || py > WATER_LEVEL + 1.2) {
        valid = false;
        reason = 'Place docks along the shoreline.';
      }
    } else if (waterDepth > 0.02) {
      valid = false;
      reason = 'Cannot build in water.';
    } else if (getTerrainSlope(px, pz) > 0.5) {
      valid = false;
      reason = 'Ground is too steep here.';
    } else if (this.world.endlessWorld.isSpotBlocked(px, pz, minClear * 0.72)) {
      valid = false;
      reason = 'Blocked by tree or boulder.';
    } else {
      for (const c of this.world.cylColliders) {
        if (Math.hypot(px - c.x, pz - c.z) < c.radius + minClear * 0.72) {
          valid = false;
          reason = 'Blocked by tree, rock, or object.';
          break;
        }
      }
      if (valid) {
        const isInteriorUtility =
          this.placementType === 'torch_stand' ||
          this.placementType === 'campfire' ||
          this.placementType === 'campfire_grill' ||
          this.placementType === 'furnace' ||
          this.placementType === 'bed';
        const isModular =
          this.placementType === 'wall_piece' ||
          this.placementType === 'door_frame' ||
          this.placementType === 'door_piece' ||
          this.placementType === 'window_frame' ||
          this.placementType === 'floor_piece' ||
          this.placementType === 'roof_piece' ||
          this.placementType === 'stairs_piece' ||
          this.placementType === 'fence_gate' ||
          this.placementType === 'wooden_fence';
        const houseTypes = new Set<StructureType>([
          'wooden_hut',
          'log_cabin',
          'stone_house',
          'two_story_house',
          'small_house',
          'large_house',
          'barn',
          'tree_shed',
          'farm_shed',
          'floor_piece',
          'roof_piece',
          'door_frame',
          'wall_piece',
          'window_frame',
        ]);
        for (const s of this.placedStructures) {
          // Allow placing torches, campfires, furnaces, and beds right inside houses & on floors!
          if (isInteriorUtility && houseTypes.has(s.type)) continue;
          // Allow modular walls, doors, windows, floors, stairs, roofs, fences & gates to snap tightly!
          if (isModular && (s.type === 'floor_piece' || s.type === 'roof_piece' || s.type === 'door_frame' || s.type === 'door_piece' || s.type === 'fence_gate' || s.type === 'wooden_fence' || s.type === 'wall_piece' || s.type === 'window_frame' || s.type === 'stairs_piece')) {
            if (Math.hypot(px - s.x, pz - s.z) < 0.65) {
              valid = false;
              reason = 'Directly overlapping another piece.';
              break;
            }
            continue;
          }
          const pad = isInteriorUtility ? 1.05 : Math.max(1.45, minClear * 0.65);
          if (Math.hypot(px - s.x, pz - s.z) < pad) {
            valid = false;
            reason = 'Too close to another structure.';
            break;
          }
        }
      }
    }

    this.placementValid = valid;
    this.placementReason = reason;
    applyPreviewTint(this.placementPreview, valid);
  }

  private spawnWaterSplash(x: number, z: number, heavy: boolean): void {
    // Cap concurrent splash bursts to keep allocations and draw calls tight
    while (this.splashBursts.length >= 4) {
      const old = this.splashBursts.shift();
      if (old) {
        old.ringMat.dispose();
        old.dropMat.dispose();
        this.scene.remove(old.group);
      }
    }

    if (!this.splashRingGeo) {
      const rg = new THREE.RingGeometry(0.18, 0.34, 20);
      rg.rotateX(-Math.PI / 2);
      this.splashRingGeo = rg;
    }
    if (!this.splashDropGeo) {
      this.splashDropGeo = new THREE.SphereGeometry(0.048, 6, 5);
    }

    const group = new THREE.Group();
    group.position.set(x, WATER_LEVEL + 0.05, z);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xdff2f6,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(this.splashRingGeo, ringMat);
    group.add(ring);

    const count = heavy ? 12 : 7;
    const dropMat = new THREE.MeshBasicMaterial({
      color: 0xeaf7fa,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const drops: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3 }> = [];
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.45;
      const spd = (heavy ? 1.85 : 1.05) + Math.random() * 1.1;
      const dMesh = new THREE.Mesh(this.splashDropGeo, dropMat);
      dMesh.position.set(Math.cos(ang) * 0.16, 0.04, Math.sin(ang) * 0.16);
      dMesh.scale.setScalar(heavy ? 1.15 : 0.8);
      group.add(dMesh);
      drops.push({
        mesh: dMesh,
        vel: new THREE.Vector3(Math.cos(ang) * spd, (heavy ? 3.4 : 2.15) + Math.random() * 1.35, Math.sin(ang) * spd),
      });
    }
    this.scene.add(group);
    this.splashBursts.push({ group, ring, ringMat, dropMat, drops, age: 0, life: heavy ? 0.72 : 0.54 });
  }

  private updateEnvironmentAnimations(dt: number): void {
    this.world.skyUniforms.uTime.value = this.elapsedTime;
    this.world.windUniforms.uTime.value = this.elapsedTime;

    const waterSpeed = 1 + this.rainIntensity * 0.95 + this.windIntensity * 0.45;
    this.textures.waterNormal.offset.x += dt * 0.026 * waterSpeed;
    this.textures.waterNormal.offset.y += dt * 0.018 * waterSpeed;

    // Advance animated GLSL water shader clocks
    const wt = this.elapsedTime;
    this.world.waterUniforms.lake.uTime.value = wt;
    this.world.waterUniforms.sea.uTime.value = wt;
    this.world.waterUniforms.swamp.uTime.value = wt;
    this.world.waterUniforms.stream.uTime.value = wt;

    this.textures.waterfallTex.offset.y += dt * 0.85;
    this.world.waterfallMist.forEach((m, i) => {
      m.position.y = 0.85 + Math.sin(this.elapsedTime * 1.4 + i) * 0.32 + (i % 2) * 0.5;
      m.material.opacity = 0.28 + Math.sin(this.elapsedTime * 1.8 + i * 1.3) * 0.08;
    });

    // Update flying tapered wood splinters & drifting sawdust cloud from tree chopping
    for (let i = this.chopBursts.length - 1; i >= 0; i--) {
      const b = this.chopBursts[i];
      b.age += dt;
      const t = b.age / b.life;
      if (t >= 1) {
        if (b.sawdust) {
          b.sawdust.geometry.dispose();
          (b.sawdust.material as THREE.Material).dispose();
        }
        this.scene.remove(b.group);
        this.chopBursts.splice(i, 1);
        continue;
      }
      const scale = 1 - t * 0.72;
      for (const p of b.particles) {
        p.vel.y -= 9.8 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += p.rot.x * dt;
        p.mesh.rotation.y += p.rot.y * dt;
        p.mesh.rotation.z += p.rot.z * dt;
        p.mesh.scale.setScalar(scale);
      }
      if (b.sawdust && b.sawdustVel) {
        const attr = b.sawdust.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let k = 0; k < attr.count; k++) {
          const i3 = k * 3;
          b.sawdustVel[i3 + 1] -= 1.45 * dt;
          arr[i3] += b.sawdustVel[i3] * dt;
          arr[i3 + 1] += b.sawdustVel[i3 + 1] * dt;
          arr[i3 + 2] += b.sawdustVel[i3 + 2] * dt;
        }
        attr.needsUpdate = true;
        (b.sawdust.material as THREE.PointsMaterial).opacity = (1 - t) * 0.68;
      }
    }

    // Animate water entry/exit splash ring & droplet bursts
    for (let i = this.splashBursts.length - 1; i >= 0; i--) {
      const sb = this.splashBursts[i];
      sb.age += dt;
      const t = sb.age / sb.life;
      if (t >= 1) {
        sb.ringMat.dispose();
        sb.dropMat.dispose();
        this.scene.remove(sb.group);
        this.splashBursts.splice(i, 1);
        continue;
      }
      const rScale = 0.55 + t * 2.6;
      sb.ring.scale.set(rScale, 1, rScale);
      sb.ringMat.opacity = (1 - t) * 0.65;
      sb.dropMat.opacity = (1 - t) * 0.8;
      for (const d of sb.drops) {
        d.vel.y -= 9.2 * dt;
        d.mesh.position.addScaledVector(d.vel, dt);
        d.mesh.scale.setScalar(1 - t * 0.65);
      }
    }

    // Animate crimson blood droplet & mist bursts from struck wildlife
    for (let i = this.bloodBursts.length - 1; i >= 0; i--) {
      const bb = this.bloodBursts[i];
      bb.age += dt;
      const t = bb.age / bb.life;
      if (t >= 1) {
        if (bb.mist) {
          bb.mist.geometry.dispose();
          (bb.mist.material as THREE.Material).dispose();
        }
        this.scene.remove(bb.group);
        this.bloodBursts.splice(i, 1);
        continue;
      }
      const scale = 1 - t * 0.6;
      for (const d of bb.drops) {
        d.vel.y -= 10.6 * dt;
        d.mesh.position.addScaledVector(d.vel, dt);
        d.mesh.scale.setScalar(scale);
      }
      if (bb.mist && bb.mistVel) {
        const attr = bb.mist.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let k = 0; k < attr.count; k++) {
          const i3 = k * 3;
          bb.mistVel[i3 + 1] -= 3.2 * dt;
          arr[i3] += bb.mistVel[i3] * dt;
          arr[i3 + 1] += bb.mistVel[i3 + 1] * dt;
          arr[i3 + 2] += bb.mistVel[i3 + 2] * dt;
        }
        attr.needsUpdate = true;
        (bb.mist.material as THREE.PointsMaterial).opacity = (1 - t) * 0.78;
      }
    }

    // Simulate fired bow arrows (ballistic arc, wildlife + cannibal hit detection & cave wall sticking)
    for (let i = this.flyingArrows.length - 1; i >= 0; i--) {
      const a = this.flyingArrows[i];
      a.life -= dt;
      if (a.life <= 0) {
        a.mesh.parent?.remove(a.mesh);
        a.mesh.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.geometry.dispose();
            const list = Array.isArray(m.material) ? m.material : [m.material];
            for (const mt of list) mt.dispose();
          }
        });
        this.flyingArrows.splice(i, 1);
        continue;
      }
      if (a.stuck) continue;

      const px = a.mesh.position.x;
      const py = a.mesh.position.y;
      const pz = a.mesh.position.z;
      a.vel.y -= 13.5 * dt;
      const nx = px + a.vel.x * dt;
      const ny = py + a.vel.y * dt;
      const nz = pz + a.vel.z * dt;

      // Hit test against cave enemies or surface night cannibals
      const canHit = this.caveSystem?.damageEnemyAtPoint(nx, ny, nz, 0.35, 36, this.inCave, this.activeCaveId);
      if (canHit?.hit && canHit.enemy) {
        this.audio.playArrowImpact();
        if (canHit.killed && canHit.drops) {
          for (const d of canHit.drops) {
            this.spawnDroppedItem(
              d.itemId,
              d.qty,
              canHit.enemy.x + (Math.random() - 0.5) * 1.2,
              canHit.enemy.z + (Math.random() - 0.5) * 1.2,
              `arrow_can_${++this.droppedSeq}_${Date.now()}`,
            );
          }
          this.showToast(
            canHit.enemy.isBoss ? `Slayed ${canHit.enemy.name}! Claim your reward!` : `Shot ${canHit.enemy.name}!`,
            'success',
          );
        }
        a.mesh.parent?.remove(a.mesh);
        this.flyingArrows.splice(i, 1);
        this.emitHud();
        continue;
      }

      if (!this.inCave) {
        const hit = this.wildlife.checkArrowHit(px, py, pz, nx, ny, nz, 48);
        if (hit.hit) {
          this.audio.playArrowImpact();
          const horizLen = Math.hypot(a.vel.x, a.vel.z) || 1;
          this.handleAnimalHitResult(hit, a.vel.x / horizLen, a.vel.z / horizLen);
          a.mesh.parent?.remove(a.mesh);
          this.flyingArrows.splice(i, 1);
          this.emitHud();
          continue;
        }
      }

      const floorY = this.inCave ? getCaveFloorYAt(nx, nz) : this.getSurfaceFloorY(nx, nz);
      if (ny <= floorY + 0.04) {
        a.mesh.position.set(nx, floorY + 0.04, nz);
        a.stuck = true;
        a.life = Math.min(a.life, 4.0);
        this.audio.playArrowImpact();
        continue;
      }

      let embedded = false;
      if (this.inCave) {
        if (raycastCaveWallDist(this.activeCaveId, px, pz, nx - px, nz - pz, Math.hypot(nx - px, nz - pz) + 0.25) !== null) {
          embedded = true;
        }
      } else {
        for (const c of this.world.cylColliders) {
          const d = Math.hypot(nx - c.x, nz - c.z);
          if (d < c.radius && ny < getTerrainHeight(c.x, c.z) + (c.kind === 'tree' ? 12 : c.radius * 1.15)) {
            embedded = true;
            break;
          }
        }
        if (!embedded) {
          for (const t of this.world.endlessWorld.getNearbyTrees(nx, nz, 2.5)) {
            if (!t.harvested && Math.hypot(nx - t.x, nz - t.z) < t.radius && ny < t.y + 12) {
              embedded = true;
              break;
            }
          }
        }
        if (!embedded) {
          for (const b of this.world.boxColliders) {
            if (b.kind !== 'shelterWall' && b.kind !== 'rock' && !b.id.startsWith('crash_')) continue;
            if (ny > getTerrainHeight(b.x, b.z) + 3.8) continue;
            const c = Math.cos(b.rotation);
            const s = Math.sin(b.rotation);
            const dx = nx - b.x;
            const dz = nz - b.z;
            const lx = dx * c - dz * s;
            const lz = dx * s + dz * c;
            if (Math.abs(lx) < b.halfW && Math.abs(lz) < b.halfD) {
              embedded = true;
              break;
            }
          }
        }
      }

      a.mesh.position.set(nx, ny, nz);
      if (embedded) {
        a.stuck = true;
        a.life = Math.min(a.life, 4.0);
        this.audio.playArrowImpact();
      } else {
        a.mesh.lookAt(nx - a.vel.x, ny - a.vel.y, nz - a.vel.z);
      }
    }

    // Simulate Staff of Fire blazing fireballs
    const fireDmg = this.hasSpiritCharm() ? 70 : 54;
    for (let i = this.playerFireballs.length - 1; i >= 0; i--) {
      const fb = this.playerFireballs[i];
      fb.life -= dt;
      const px = fb.mesh.position.x;
      const py = fb.mesh.position.y;
      const pz = fb.mesh.position.z;
      const nx = px + fb.vel.x * dt;
      const ny = py + fb.vel.y * dt;
      const nz = pz + fb.vel.z * dt;

      let impacted = fb.life <= 0;
      const fbHitEnemy = this.caveSystem?.damageEnemyAtPoint(nx, ny, nz, 0.7, fireDmg, fb.inCave, this.activeCaveId);
      if (fbHitEnemy?.hit && fbHitEnemy.enemy) {
        impacted = true;
        if (fbHitEnemy.killed && fbHitEnemy.drops) {
          for (const d of fbHitEnemy.drops) {
            this.spawnDroppedItem(
              d.itemId,
              d.qty,
              fbHitEnemy.enemy.x + (Math.random() - 0.5) * 1.2,
              fbHitEnemy.enemy.z + (Math.random() - 0.5) * 1.2,
              `fire_drop_${++this.droppedSeq}_${Date.now()}`,
            );
          }
          this.showToast(
            fbHitEnemy.enemy.isBoss ? `Incinerated ${fbHitEnemy.enemy.name}! Claim your reward!` : `Scorched ${fbHitEnemy.enemy.name}!`,
            'success',
          );
        } else {
          this.showToast(`Fireball burned ${fbHitEnemy.enemy.name} (-${fireDmg})`, 'info');
        }
      }

      if (!impacted && !fb.inCave) {
        const wHit = this.wildlife.checkArrowHit(px, py, pz, nx, ny, nz, fireDmg);
        if (wHit.hit) {
          impacted = true;
          const hl = Math.hypot(fb.vel.x, fb.vel.z) || 1;
          this.handleAnimalHitResult(wHit, fb.vel.x / hl, fb.vel.z / hl);
        }
      }

      if (!impacted) {
        const floorY = fb.inCave ? getCaveFloorYAt(nx, nz) : this.getSurfaceFloorY(nx, nz);
        if (ny <= floorY + 0.12) impacted = true;
        else if (fb.inCave && raycastCaveWallDist(this.activeCaveId, px, pz, fb.vel.x, fb.vel.z, 0.85) !== null) impacted = true;
      }

      if (impacted) {
        this.caveSystem?.spawnFireBurst(
          new THREE.Vector3(nx, ny, nz),
          fb.inCave ? this.caveSystem.interiorGroup : this.scene,
        );
        this.audio.playFireIgnite();
        fb.mesh.parent?.remove(fb.mesh);
        this.playerFireballs.splice(i, 1);
        this.emitHud();
      } else {
        fb.mesh.position.set(nx, ny, nz);
        fb.mesh.rotation.y += dt * 9;
      }
    }

    // Rising billowing smoke column anchored precisely to the burning starboard turbofan engine
    if (this.world.crashSmoke) {
      const baseX = this.world.crashSmokeOrigin.x;
      const baseY = this.world.crashSmokeOrigin.y;
      const baseZ = this.world.crashSmokeOrigin.z;
      this.world.crashSmoke.forEach((sm, idx) => {
        const cycle = (this.elapsedTime * 0.2 + idx / this.world.crashSmoke.length) % 1;
        sm.position.set(
          baseX + Math.sin(this.elapsedTime * 0.7 + idx) * (0.55 + cycle * 2.8) + this.windIntensity * cycle * 6.0,
          baseY + 0.35 + cycle * 19.5,
          baseZ + Math.cos(this.elapsedTime * 0.6 + idx) * (0.4 + cycle * 2.1),
        );
        const sc = 3.0 + cycle * 7.8;
        sm.scale.set(sc, sc, 1);
        sm.material.opacity = (1 - cycle) * 0.52;
      });
    }

    const mistOpacity = (0.1 + this.fogIntensity * 0.28) * (this.isNightHour(this.timeOfDay) ? 0.55 : 1.0);
    for (const m of this.world.valleyMist) {
      const d = m.userData as { baseX: number; baseZ: number; phase: number };
      m.position.x = d.baseX + Math.sin(this.elapsedTime * 0.08 + d.phase) * 9.0;
      m.position.z = d.baseZ + Math.cos(this.elapsedTime * 0.06 + d.phase) * 6.0;
      m.material.opacity = mistOpacity;
    }

    const rainActive = !this.inCave && this.rainIntensity > 0.02;
    this.world.rainLines.visible = rainActive;
    if (rainActive) {
      this.world.rainMat.opacity = this.rainIntensity * 0.46;
      const rAttr = this.world.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const rArr = rAttr.array as Float32Array;
      const rb = this.world.rainBase;
      const fallSpeed = 24.0 + this.windIntensity * 6.0;
      const slantX = 0.16 + this.windIntensity * 0.36;
      const drawBudget =
        this.settings.graphicsQuality === 'high'
          ? rb.length / 3
          : this.settings.graphicsQuality === 'medium'
            ? Math.floor((rb.length / 3) * 0.65)
            : Math.floor((rb.length / 3) * 0.35);
      this.world.rainLines.geometry.setDrawRange(0, drawBudget * 2);

      for (let i = 0; i < drawBudget; i++) {
        const i3 = i * 3;
        const i6 = i * 6;
        const y = (((rb[i3 + 1] - this.elapsedTime * fallSpeed) % 24) + 24) % 24;
        const x = this.camera.position.x + rb[i3];
        const z = this.camera.position.z + rb[i3 + 2];
        const wy = this.playerPos.y + y;
        rArr[i6] = x;
        rArr[i6 + 1] = wy;
        rArr[i6 + 2] = z;
        rArr[i6 + 3] = x - slantX;
        rArr[i6 + 4] = wy - 1.25;
        rArr[i6 + 5] = z - 0.08;
      }
      rAttr.needsUpdate = true;
    }

    this.world.birds.visible = !this.isNightHour(this.timeOfDay) && this.rainIntensity < 0.65;
    if (this.world.birds.visible) {
      for (const child of this.world.birds.children) {
        const b = child.userData as {
          angle: number;
          radius: number;
          height: number;
          speed: number;
          lw: THREE.Mesh;
          rw: THREE.Mesh;
        };
        const a = b.angle + this.elapsedTime * b.speed;
        child.position.set(
          LAKE_CENTER_X + Math.cos(a) * b.radius,
          b.height + Math.sin(this.elapsedTime * 0.8 + b.angle) * 1.4,
          LAKE_CENTER_Z + Math.sin(a) * b.radius,
        );
        child.rotation.y = -a;
        const flap = Math.sin(this.elapsedTime * 6.0 + b.angle * 3) * 0.45;
        b.lw.rotation.z = flap;
        b.rw.rotation.z = -flap;
      }
    }

    const profile = getGraphicsProfile(this.settings.graphicsQuality);
    const lPos = this.world.leaves.geometry.attributes.position as THREE.BufferAttribute;
    const lArr = lPos.array as Float32Array;
    const lb = this.world.leafBase;
    const leafBudget = Math.max(12, Math.floor(lPos.count * profile.leafBudgetMul));
    this.world.leaves.geometry.setDrawRange(0, leafBudget);
    const leafDrift = 0.7 + this.windIntensity * 2.2;
    for (let i = 0; i < leafBudget; i++) {
      const i3 = i * 3;
      const sway = Math.sin(this.elapsedTime * 0.8 + i) * (1.2 + this.windIntensity * 1.8);
      const fallY = (((lb[i3 + 1] - this.elapsedTime * 0.55) % 14) + 14) % 14 + 0.5;
      lArr[i3] = this.camera.position.x + (((lb[i3] + sway + this.elapsedTime * leafDrift) % 90) + 135) % 90 - 45;
      lArr[i3 + 1] = this.playerPos.y + fallY;
      lArr[i3 + 2] = this.camera.position.z + (((lb[i3 + 2] + Math.cos(this.elapsedTime * 0.5 + i) * 1.2) % 90) + 135) % 90 - 45;
    }
    lPos.needsUpdate = true;

    if (this.world.fireflyMat.opacity > 0.02) {
      const fPos = this.world.fireflies.geometry.attributes.position as THREE.BufferAttribute;
      const fArr = fPos.array as Float32Array;
      const fb = this.world.fireflyBase;
      const ffBudget = Math.max(12, Math.floor(fPos.count * profile.fireflyBudgetMul));
      this.world.fireflies.geometry.setDrawRange(0, ffBudget);
      for (let i = 0; i < ffBudget; i++) {
        const i3 = i * 3;
        fArr[i3] = fb[i3] + Math.sin(this.elapsedTime * 0.9 + i * 1.7) * 0.9;
        fArr[i3 + 1] = fb[i3 + 1] + Math.sin(this.elapsedTime * 1.6 + i) * 0.35;
        fArr[i3 + 2] = fb[i3 + 2] + Math.cos(this.elapsedTime * 0.8 + i * 1.3) * 0.9;
      }
      fPos.needsUpdate = true;
    }

    this.updateCampfires(dt);
  }

  private updateCampfires(dt: number): void {
    const t = this.elapsedTime;
    const nightBoost = this.isNightHour(this.timeOfDay) ? 1.55 : 0.9;

    for (const s of this.placedStructures) {
      const cf = s.campfire;
      if (!cf) continue;

      if (s.lit && this.phase === 'playing') {
        const drainRate = this.rainIntensity > 0.5 ? 0.56 : 0.36;
        s.fuel = Math.max(0, s.fuel - drainRate * dt);
        if (s.fuel <= 0) {
          s.lit = false;
          this.multiplayer?.sendStructureUpdated(s.id, false, 0);
          this.audio.playFireExtinguish();
          this.showToast('Your campfire ran out of fuel and went out.', 'info');
        }
      }

      cf.flameOuter.visible = s.lit;
      cf.flameInner.visible = s.lit;
      cf.halo.visible = s.lit;
      cf.sparks.visible = s.lit;

      if (!s.lit) {
        cf.light.visible = false;
        cf.light.intensity = 0;
        cf.emberMat.emissiveIntensity = 0.08;
        cf.smoke.forEach((sm) => {
          sm.material.opacity = 0;
        });
        continue;
      }

      const cdx = s.x - this.playerPos.x;
      const cdz = s.z - this.playerPos.z;
      const cDist2 = cdx * cdx + cdz * cdz;
      const lightOn = cDist2 < 45 * 45;
      const animateParticles = cDist2 < 55 * 55;
      cf.light.visible = lightOn;
      cf.sparks.visible = animateParticles;

      const fuelRatio = Math.max(0.45, Math.min(1, s.fuel / 40));
      const flicker = 0.88 + Math.sin(t * 13.7 + s.x) * 0.08 + Math.cos(t * 19.3 + s.z) * 0.06;
      cf.light.intensity = lightOn ? 28 * nightBoost * flicker * fuelRatio : 0;
      cf.flameOuter.scale.set(
        (0.95 + Math.sin(t * 11) * 0.08) * fuelRatio,
        (0.9 + Math.cos(t * 15) * 0.16) * fuelRatio,
        0.95 * fuelRatio,
      );
      cf.flameInner.scale.set(fuelRatio, (0.88 + Math.sin(t * 18) * 0.18) * fuelRatio, fuelRatio);
      cf.emberMat.emissiveIntensity = 1.9 * flicker * fuelRatio;
      cf.halo.scale.set(2.8 * flicker * fuelRatio, 2.8 * flicker * fuelRatio, 1);

      if (!animateParticles) continue;

      cf.smoke.forEach((sm, idx) => {
        const cycle = (t * 0.42 + idx * 0.25) % 1;
        sm.position.set(
          Math.sin(t * 1.1 + idx) * (0.25 + cycle * 0.7) + this.windIntensity * cycle * 1.6,
          1.0 + cycle * 4.4,
          Math.cos(t * 0.9 + idx) * 0.2,
        );
        sm.scale.setScalar(1.0 + cycle * 2.2);
        sm.material.opacity = (1 - cycle) * 0.24;
      });

      const spAttr = cf.sparks.geometry.attributes.position as THREE.BufferAttribute;
      const spArr = spAttr.array as Float32Array;
      const base = cf.sparkBaseOffsets;
      for (let i = 0; i < spAttr.count; i++) {
        const i3 = i * 3;
        const h = (base[i3 + 1] + t * (0.65 + (i % 3) * 0.22)) % 2.1;
        spArr[i3] = base[i3] + Math.sin(t * 3 + i) * 0.14 + this.windIntensity * h * 0.28;
        spArr[i3 + 1] = 0.28 + h;
        spArr[i3 + 2] = base[i3 + 2] + Math.cos(t * 2.5 + i) * 0.14;
      }
      spAttr.needsUpdate = true;
    }
  }

  private emitHud(): void {
    const bp = this.placementType ? BLUEPRINTS.find((b) => b.id === this.placementType) : undefined;
    const placement: PlacementState = {
      active: this.placementType !== null,
      type: this.placementType,
      blueprintName: bp?.name,
      valid: this.placementValid,
      reason: this.placementReason,
      rotationDeg: Math.round(((this.placementRotation * 180) / Math.PI) % 360),
    };

    const sunCurve = Math.sin(((this.timeOfDay - 6) / 12) * Math.PI);
    const ambientTemp =
      14 +
      sunCurve * 8 -
      this.rainIntensity * 5 -
      this.windIntensity * 2 +
      (this.nearestFireDist < 7.5 ? 10 : 0);

    this.updatePromptProjection();
    const legacyInv = deriveLegacyInventory(this.slots);
    const activeSlot = this.getActiveHotbarSlot();
    const showPrompts = this.settings.interactionHints ?? true;
    // Project overhead floating green-dot name tags for nearby multiplayer teammates
    this.mpTagList.length = 0;
    if (this.phase === 'playing' && this.remotePlayers.size > 0 && this.camera) {
      for (const rp of this.remotePlayers.values()) {
        const dist = Math.hypot(rp.pos.x - this.playerPos.x, rp.pos.z - this.playerPos.z);
        if (dist > 95) continue;
        _projVec.set(rp.pos.x, rp.pos.y + 2.25, rp.pos.z).project(this.camera);
        if (_projVec.z < -1 || _projVec.z > 1) continue;
        const sx = THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 5, 95);
        const sy = THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 8, 86);
        this.mpTagList.push({
          id: rp.state.id,
          name: rp.state.name,
          screenX: Math.round(sx * 10) / 10,
          screenY: Math.round(sy * 10) / 10,
          dist: Math.round(dist),
        });
      }
    }

    const mpConnected = Boolean(this.multiplayer?.isConnected());
    const mpNames = mpConnected
      ? [
          this.mpPlayerName,
          ...Array.from(this.remotePlayers.values()).map((r) => r.state.name),
        ]
      : this.mpPlayerNames;
    const multiplayerHud: MultiplayerHudState = {
      connected: mpConnected,
      roomCode: this.multiplayer?.getRoomCode() ?? null,
      isHost: this.multiplayer?.getIsHost() ?? false,
      playerCount: mpConnected ? 1 + this.remotePlayers.size : 0,
      maxPlayers: this.multiplayer?.getMaxPlayers() ?? 8,
      playerNames: mpNames,
      remoteTags: this.mpTagList.map((t) => ({ ...t })),
      chat: this.mpChat.slice(-24),
      lastError: this.mpError,
    };

    this.onHudUpdate({
      phase: this.phase,
      stats: { ...this.stats },
      inventory: legacyInv,
      slots: this.slots.map((s) => (s ? { ...s } : null)),
      hotbar: [...this.hotbar],
      activeHotbarIdx: this.activeHotbarIdx,
      capacity: INVENTORY_CAPACITY,
      usedSlots: countUsedSlots(this.slots),
      equippedTool: this.equippedTool,
      equippedSlot: activeSlot ? { ...activeSlot } : null,
      day: this.day,
      timeOfDay: this.timeOfDay,
      isNight: this.isNightHour(this.timeOfDay),
      isNearCampfire: this.nearestFireDist < 7.5,
      isNearShelter: this.nearShelter,
      pointerLocked: this.pointerLocked,
      prompt: showPrompts && this.prompt ? { ...this.prompt } : null,
      placement,
      objectives: { ...this.objectives },
      summary: { ...this.summary },
      toast: this.toast ? { ...this.toast } : null,
      webglError: this.webglError,
      inShallowWater: this.inShallowWater,
      isSwimming: this.isSwimming,
      isUnderwater: this.isUnderwater,
      isRidingBoat: this.ridingBoatId !== null,
      fishingState: this.fishingState,
      seaDirectionDeg: getSeaDirectionDeg(),
      temperatureC: Math.round(ambientTemp),
      crouching: this.crouching,
      sprinting: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint,
      weather: this.activeWeather,
      rainIntensity: this.rainIntensity,
      windIntensity: this.windIntensity,
      cameraMode: this.settings.cameraMode,
      discoveredLocationIds: Array.from(this.discoveredLocationIds),
      totalLocations: WORLD_LOCATIONS.length,
      hurtFlash: this.hurtFlash,
      currentRegionName: this.currentRegionName,
      cutscene: { ...this.cutsceneState },
      crashLootFound: this.collectedCrashLootIds.size,
      crashLootTotal: this.world?.crashLootNodes.length ?? 10,
      hasBedRespawn: this.respawnBedPos !== null,
      perfMetrics: this.settings.devMode && this.settings.showPerfOverlay ? this.lastPerfSnapshot : undefined,
      multiplayer: multiplayerHud,
      activeObjective: evaluateActiveObjective(this.objectiveIndex, this.objectiveStats).active,
      spyglassActive: this.spyglassActive && this.equippedTool === 'spyglass',
      wheatFarmsCount: this.farmSystem?.farms.length ?? 0,
      cookingPanelOpen: this.cookingPanelMode,
      armorSlots: { ...this.armorSlots },
      inCave: this.inCave,
      activeCaveId: this.activeCaveId,
      activeBoss: this.inCave ? this.caveSystem?.getActiveBossHud(this.playerPos.x, this.playerPos.z, this.activeCaveId) ?? null : null,
      charmActive: this.hasSpiritCharm(),
      nearCaveEntrance: Boolean(this.nearCaveEntrance),
      playerPos: { x: this.playerPos.x, z: this.playerPos.z, yaw: this.yaw },
      crashSitePos: getCrashSite(),
      placedStructuresSummary: this.placedStructures.map((s) => ({ id: s.id, type: s.type, x: s.x, z: s.z })),
      mapMarkers: this.mapMarkers.map((m) => ({ ...m })),
    });
  }

  // ---------------------------------------------------------------------------
  // Shared Survivor Rig Builder, Pose Animator & Multiplayer Sync
  // ---------------------------------------------------------------------------
  private buildSurvivorHandMount(rig: RealisticPlayerRig): {
    handAttach: THREE.Group | null;
    heldItems: Partial<Record<NonNullable<EquippedTool>, THREE.Group>>;
    torchObj: { group: THREE.Group; light: THREE.PointLight; flame: THREE.Mesh } | null;
    lighterObj: { group: THREE.Group; flame: THREE.Mesh; light: THREE.PointLight } | null;
    sparksObj: THREE.Points | null;
  } {
    const attachParent = rig.palmAnchor ?? rig.rightHandBone;
    if (!attachParent) {
      return { handAttach: null, heldItems: {}, torchObj: null, lighterObj: null, sparksObj: null };
    }
    const attach = new THREE.Group();
    attach.name = 'SurvivorItemMount';

    const wrapItem = (itemId: NonNullable<EquippedTool>, model: THREE.Group, pivotOffsetY = 0, preRotY = 0): THREE.Group => {
      const spec = THIRD_PERSON_GRIPS[itemId];
      const holder = new THREE.Group();
      holder.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      holder.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
      holder.scale.setScalar(spec.scale);
      model.position.y += pivotOffsetY;
      model.rotation.y += preRotY;
      holder.add(model);
      holder.visible = false;
      attach.add(holder);
      return holder;
    };

    const axe = createFirstPersonAxe(this.textures, false);
    const spear = createFirstPersonSpear(this.textures, false);
    const torchObj = createFirstPersonTorch(this.textures, false);
    const extras = createHeldItemViewModels(this.textures, false);

    const heldItems: Partial<Record<NonNullable<EquippedTool>, THREE.Group>> = {
      axe: wrapItem('axe', axe, 0.145, 0),
      iron_axe: wrapItem('iron_axe', extras.ironAxe, 0.145, 0),
      pickaxe: wrapItem('pickaxe', extras.pickaxe, 0.145, 0),
      bow: wrapItem('bow', extras.bow.group, 0, 0),
      arrows: wrapItem('arrows', extras.arrows, 0, 0),
      spear: wrapItem('spear', spear, 0.08, 0),
      torch: wrapItem('torch', torchObj.group, 0.14, 0),
      lighter: wrapItem('lighter', extras.lighter.group, 0.02, 0),
      flint_steel: wrapItem('flint_steel', extras.flintSteel.group, 0, 0),
      fishing_rod: wrapItem('fishing_rod', extras.fishingRod.group, 0.08, 0),
      raw_fish: wrapItem('raw_fish', extras.rawFish, 0, 0),
      cooked_fish: wrapItem('cooked_fish', extras.cookedFish, 0, 0),
      raw_meat: wrapItem('raw_meat', extras.rawMeat, 0, 0),
      cooked_meat: wrapItem('cooked_meat', extras.cookedMeat, 0, 0),
      berries: wrapItem('berries', extras.berries, 0.01, 0),
      blueberries: wrapItem('blueberries', extras.blueberries, 0.01, 0),
      blackberries: wrapItem('blackberries', extras.blackberries, 0.01, 0),
      mushrooms: wrapItem('mushrooms', extras.mushrooms, 0, 0),
      herbs: wrapItem('herbs', extras.herbs, 0, 0),
      water: wrapItem('water', extras.water, 0.01, 0),
      bandage: wrapItem('bandage', extras.bandage, 0, 0),
      healing_salve: wrapItem('healing_salve', extras.healingSalve, 0, 0),
      medicine: wrapItem('medicine', extras.medicine, 0, 0),
      packaged_food: wrapItem('packaged_food', extras.packagedFood, 0, 0),
      logs: wrapItem('logs', extras.logs, 0, 0),
      sticks: wrapItem('sticks', extras.sticks, 0.02, 0),
      stone: wrapItem('stone', extras.stone, 0, 0),
      flint: wrapItem('flint', extras.flint, 0, 0),
      fiber: wrapItem('fiber', extras.fiber, 0, 0),
      iron_ore: wrapItem('iron_ore', extras.ironOre, 0, 0),
      feathers: wrapItem('feathers', extras.feathers, 0, 0),
      pine_resin: wrapItem('pine_resin', extras.pineResin, 0, 0),
      animal_hide: wrapItem('animal_hide', extras.animalHide, 0, 0),
      bone: wrapItem('bone', extras.bone, 0, 0),
      bone_armor: wrapItem('bone_armor', extras.boneArmor, 0, 0),
    };
    for (const itemId of ITEMS_WITH_CANONICAL_MODEL) {
      const key = itemId as NonNullable<EquippedTool>;
      if (heldItems[key]) continue;
      if (!(key in THIRD_PERSON_GRIPS)) continue;
      const model = createCanonicalItemModel(itemId);
      heldItems[key] = wrapItem(key, model, 0.02, 0);
    }
    attachParent.add(attach);
    return {
      handAttach: attach,
      heldItems,
      torchObj,
      lighterObj: extras.lighter,
      sparksObj: extras.flintSteel.sparks,
    };
  }

  private poseSurvivorRig(
    rig: RealisticPlayerRig,
    handAttach: THREE.Group | null,
    heldItems: Partial<Record<NonNullable<EquippedTool>, THREE.Group>>,
    torchObj: { group: THREE.Group; light: THREE.PointLight; flame: THREE.Mesh } | null,
    lighterObj: { group: THREE.Group; flame: THREE.Mesh; light: THREE.PointLight } | null,
    sparksObj: THREE.Points | null,
    state: {
      visible: boolean;
      moving: boolean;
      sprinting: boolean;
      crouching: boolean;
      swimming: boolean;
      grounded: boolean;
      ridingBoat: boolean;
      pitch: number;
      turnVel: number;
      walkPhase: number;
      swingActive: boolean;
      swingPitchOffset: number;
      swingRollOffset: number;
      useK: number;
      useKind: 'none' | 'eat' | 'drink' | 'heal' | 'ignite' | 'strike' | 'bow';
      collectK: number;
      landK: number;
      equippedTool: EquippedTool;
      lighterFuel: number;
      boneArmor: boolean;
    },
  ): void {
    if (rig.boneArmorGroup) {
      rig.boneArmorGroup.visible = state.boneArmor;
    }
    for (const [k, obj] of Object.entries(heldItems)) {
      if (obj) obj.visible = state.visible && state.equippedTool === k;
    }

    const setBone = (name: SurvivorBoneName, rx: number, ry: number, rz: number) => {
      const bone = rig.bones[name];
      const wRest = rig.restWorldQuats[name];
      const pRest = rig.restParentWorldQuats[name];
      if (!bone || !wRest || !pRest) return;
      _boneEuler.set(rx, ry, rz, 'YXZ');
      _boneQuat.setFromEuler(_boneEuler);
      _boneParentInv.copy(pRest).invert();
      bone.quaternion.copy(_boneParentInv).multiply(_boneQuat).multiply(wRest);
    };

    const moving = state.moving;
    const sprinting = state.sprinting;
    const crouchAmt = state.crouching && !state.swimming ? 1 : 0;
    const phase = state.walkPhase;
    const stride = moving ? Math.sin(phase) : 0;
    const strideOpp = -stride;
    const breath = Math.sin(this.elapsedTime * 1.9);
    const isAirborne = !state.grounded && !state.swimming && !state.ridingBoat;
    const landK = state.landK;
    const collectK = state.collectK;
    const eqTool = state.equippedTool;
    const gripSpec = eqTool ? THIRD_PERSON_GRIPS[eqTool] : null;
    const useK = state.useK;

    const hips = rig.bones.Hips;
    if (hips) {
      const walkBob = moving && !state.swimming ? Math.abs(Math.cos(phase)) * (sprinting ? 0.058 : 0.028) : 0;
      const idleBreathBob = !moving && !state.swimming ? breath * 0.007 : 0;
      const hipDrop = crouchAmt * -0.24 - landK * 0.14 - collectK * 0.1 + (state.swimming ? 0.24 : 0);
      hips.position.set(
        rig.restHipsPos.x,
        rig.restHipsPos.y + walkBob + idleBreathBob + hipDrop,
        rig.restHipsPos.z,
      );
      const hipYaw = moving && !state.swimming ? stride * (sprinting ? 0.1 : 0.065) : 0;
      const hipPitch = state.swimming ? 1.15 : 0;
      const hipRoll = moving && !state.swimming ? -state.turnVel * 0.022 : 0;
      setBone('Hips', hipPitch, hipYaw, hipRoll);
    }

    const spineLean = state.swimming
      ? 0.18
      : crouchAmt * 0.34 + collectK * 0.42 + (sprinting && moving ? 0.2 : moving ? 0.06 : 0) + landK * 0.18;
    const twist = moving && !state.swimming ? strideOpp * (sprinting ? 0.12 : 0.065) : 0;
    const swingTorso = state.swingActive ? -state.swingPitchOffset * 0.16 : 0;
    setBone('Spine', spineLean * 0.42 + breath * 0.012 + swingTorso * 0.4, twist * 0.5, 0);
    setBone('Spine1', spineLean * 0.34 + breath * 0.016 + swingTorso * 0.6, twist * 0.5, 0);
    setBone('Spine2', spineLean * 0.24 + breath * 0.018, state.swingActive ? state.swingRollOffset * 0.22 : 0, 0);

    setBone(
      'Head',
      THREE.MathUtils.clamp(-state.pitch * 0.45 + (state.swimming ? -0.92 : -crouchAmt * 0.24), -0.95, 0.72),
      THREE.MathUtils.clamp(state.turnVel * 0.035, -0.18, 0.18) + Math.sin(this.elapsedTime * 0.65) * 0.02,
      0,
    );

    if (isAirborne) {
      setBone('LeftUpLeg', -0.46, 0, -0.02);
      setBone('LeftLeg', 0.68, 0, 0);
      setBone('RightUpLeg', 0.18, 0, 0.02);
      setBone('RightLeg', 0.52, 0, 0);
      setBone('LeftFoot', -0.18, 0, 0);
      setBone('RightFoot', -0.22, 0, 0);
    } else if (state.swimming) {
      const kick = Math.sin(phase * 1.45) * 0.44;
      setBone('LeftUpLeg', kick * 0.8, 0, -0.02);
      setBone('LeftLeg', Math.max(0.1, -kick * 0.58 + 0.2), 0, 0);
      setBone('RightUpLeg', -kick * 0.8, 0, 0.02);
      setBone('RightLeg', Math.max(0.1, kick * 0.58 + 0.2), 0, 0);
      setBone('LeftFoot', 0.48, 0, 0);
      setBone('RightFoot', 0.48, 0, 0);
    } else if (state.ridingBoat) {
      setBone('LeftUpLeg', -1.25, 0, -0.06);
      setBone('LeftLeg', 1.32, 0, 0);
      setBone('RightUpLeg', -1.25, 0, 0.06);
      setBone('RightLeg', 1.32, 0, 0);
      setBone('LeftFoot', -0.08, 0, 0);
      setBone('RightFoot', -0.08, 0, 0);
    } else {
      const legAmp = sprinting ? 0.82 : crouchAmt > 0 ? 0.36 : 0.54;
      const baseHip = -crouchAmt * 0.55 - landK * 0.34;
      const baseKnee = crouchAmt * 0.92 + landK * 0.56;
      const lThigh = baseHip + stride * legAmp;
      const rThigh = baseHip + strideOpp * legAmp;
      const lKnee = baseKnee + (moving ? Math.max(0, -stride * (sprinting ? 1.02 : 0.66)) : 0.04);
      const rKnee = baseKnee + (moving ? Math.max(0, -strideOpp * (sprinting ? 1.02 : 0.66)) : 0.04);
      setBone('LeftUpLeg', lThigh, 0, -0.015);
      setBone('LeftLeg', lKnee, 0, 0);
      setBone('RightUpLeg', rThigh, 0, 0.015);
      setBone('RightLeg', rKnee, 0, 0);
      setBone('LeftFoot', THREE.MathUtils.clamp(-(lThigh + lKnee) * 0.45, -0.45, 0.45), 0, 0);
      setBone('RightFoot', THREE.MathUtils.clamp(-(rThigh + rKnee) * 0.45, -0.45, 0.45), 0, 0);
    }

    const armAmp = sprinting ? 0.78 : 0.46;
    if (state.swimming) {
      const stroke = Math.sin(phase) * 0.95;
      setBone('LeftArm', -2.05 + stroke * 0.68, 0, -0.22);
      setBone('LeftForeArm', -0.42, 0, 0);
      setBone('RightArm', -2.05 - stroke * 0.68, 0, 0.22);
      setBone('RightForeArm', -0.42, 0, 0);
    } else {
      setBone('LeftArm', (moving ? strideOpp * armAmp : breath * 0.018) - crouchAmt * 0.18 - collectK * 0.42, 0, -0.42);
      setBone('LeftForeArm', moving ? -0.34 - Math.max(0, stride * 0.36) : -0.22, 0, 0);

      if (state.swingActive) {
        if (eqTool === 'spear') {
          const thrust = Math.max(0, -state.swingPitchOffset);
          setBone('RightArm', -0.62 - thrust * 0.42, -0.06, 0.4);
          setBone('RightForeArm', -0.58 + thrust * 0.35, 0, 0);
        } else {
          const chopNorm = THREE.MathUtils.clamp((0.72 - state.swingPitchOffset) / 1.8, 0, 1);
          const chopArmX = THREE.MathUtils.lerp(-2.22, -0.96, chopNorm);
          const chopForeX = THREE.MathUtils.lerp(-1.02, -0.26, chopNorm);
          setBone('RightArm', chopArmX, -0.06 + state.swingRollOffset * 0.18, 0.4 - state.swingRollOffset * 0.12);
          setBone('RightForeArm', chopForeX, 0, 0);
        }
      } else if (useK > 0.01 && (state.useKind === 'eat' || state.useKind === 'drink' || state.useKind === 'heal')) {
        const liftArm = state.useKind === 'drink' ? -1.16 : -1.05;
        const bendFore = state.useKind === 'drink' ? -1.28 : -1.22;
        setBone('RightArm', liftArm * useK + (1 - useK) * -0.42, 0.22 * useK, 0.36);
        setBone('RightForeArm', bendFore * useK + (1 - useK) * -0.82, 0, 0);
      } else if (useK > 0.01 && state.useKind === 'bow') {
        setBone('LeftArm', -1.28, -0.18, -0.24);
        setBone('LeftForeArm', -0.42, 0, 0);
        setBone('RightArm', -1.18 + useK * 0.28, 0.24, 0.34);
        setBone('RightForeArm', -1.12 + useK * 0.45, 0, 0);
      } else if (collectK > 0.01) {
        setBone('RightArm', -0.88 * collectK, 0.08 * collectK, 0.4);
        setBone('RightForeArm', -0.48 * collectK, 0, 0);
      } else if (gripSpec) {
        const moveBobArm = moving ? stride * (sprinting ? 0.24 : 0.12) : breath * 0.02;
        setBone('RightArm', gripSpec.armX + moveBobArm, gripSpec.armY ?? 0, gripSpec.armZ);
        setBone('RightForeArm', gripSpec.foreX + (moving ? -Math.max(0, -stride * 0.14) : 0), gripSpec.foreY ?? 0, gripSpec.foreZ ?? 0);
      } else {
        setBone('RightArm', (moving ? stride * armAmp : breath * 0.018) - crouchAmt * 0.18, 0, 0.42);
        setBone('RightForeArm', moving ? -0.34 - Math.max(0, -stride * 0.36) : -0.22, 0, 0);
      }
    }

    if (handAttach) {
      const chopNorm = THREE.MathUtils.clamp((0.72 - state.swingPitchOffset) / 1.8, 0, 1);
      const pitchFollow = eqTool === 'torch' || eqTool === 'lighter' || eqTool === 'fishing_rod' || eqTool === 'bow' ? state.pitch * 0.18 : 0;
      const isSwingTool = eqTool === 'axe' || eqTool === 'iron_axe' || eqTool === 'pickaxe';
      handAttach.rotation.set(
        state.swingActive && isSwingTool ? THREE.MathUtils.lerp(-0.42, 0.72, chopNorm) : pitchFollow,
        0,
        0,
      );
    }

    const isNightNow = this.isNightHour(this.timeOfDay);
    if (torchObj) {
      const torchVisible = Boolean(heldItems.torch?.visible) && state.visible;
      torchObj.light.visible = torchVisible;
      if (torchVisible) {
        const flick = 0.9 + Math.sin(this.elapsedTime * 15) * 0.1;
        torchObj.light.distance = this.inCave ? 26 : 18;
        torchObj.light.intensity = (this.inCave ? 62 : isNightNow ? 44 : 18) * flick;
        torchObj.flame.scale.set(flick, 0.92 + Math.cos(this.elapsedTime * 19) * 0.14, flick);
      }
    }
    if (lighterObj) {
      const lighterVisible = Boolean(heldItems.lighter?.visible) && state.visible;
      const hasFuel = lighterVisible && state.lighterFuel > 0;
      lighterObj.flame.visible = hasFuel;
      lighterObj.light.visible = hasFuel;
      if (hasFuel) {
        const flick = 0.88 + Math.sin(this.elapsedTime * 22) * 0.15;
        lighterObj.light.intensity = (isNightNow ? 34 : 15) * flick;
        lighterObj.flame.scale.set(flick, flick * (1 + useK * 0.45), flick);
      }
    }
    if (sparksObj && heldItems.flint_steel?.visible) {
      const spMat = sparksObj.material as THREE.PointsMaterial;
      spMat.opacity = state.useKind === 'strike' ? useK * 0.95 : 0;
    }
  }

  private initMultiplayerClient(): void {
    const callbacks: MultiplayerCallbacks = {
      onJoined: (payload) => {
        this.mpError = null;
        this.clearRemotePlayers();
        this.mpChat = [...payload.chat];

        if (!payload.isHost) {
          this.audio.unlock();

          if (
            this.world.worldSeed !== payload.worldSeed ||
            getCrashSite().x !== payload.crashX ||
            getCrashSite().z !== payload.crashZ
          ) {
            this.rebuildWorldForSeed(payload.worldSeed, payload.crashX, payload.crashZ);
          }

          this.resetWorldState();
          this.panelOpen = false;
          this.day = payload.day;
          this.timeOfDay = payload.timeOfDay;
          this.activeWeather = payload.weather;
          this.ridingBoatId = null;
          this.isSwimming = false;
          this.isUnderwater = false;
          this.wasInWater = false;
          this.staminaExhausted = false;
          this.cancelFishing();

          // Apply synced structures, felled trees & harvested nodes
          this.world.endlessWorld.setHarvestedTreeIds(payload.harvestedTreeIds);
          this.world.endlessWorld.setHarvestedNodeIds(payload.harvestedNodeIds);
          const harvestedTrees = new Set(payload.harvestedTreeIds);
          for (const t of this.world.trees) {
            if (harvestedTrees.has(t.id) && !t.harvested) {
              t.harvested = true;
              t.hp = 0;
              t.woodLeft = 0;
              this.hideInstancedTreeAndAddStump(t);
            }
          }
          const harvestedNodes = new Set(payload.harvestedNodeIds);
          for (const n of this.world.resourceNodes) {
            if (harvestedNodes.has(n.id) && !n.harvested) {
              n.harvested = true;
              if (n.berriesGroup) n.berriesGroup.visible = false;
              else n.mesh.visible = false;
            }
          }
          for (const st of payload.structures) {
            this.spawnStructure(st.type, st.x, st.z, st.rotation, st.id, false, st.lit ?? false, st.fuel ?? 45);
          }

          // Check if guest already saved progress on this exact multiplayer world seed
          const mpPrimary = loadMpGameFromStorage();
          const matchingSave =
            mpPrimary &&
            mpPrimary.worldSeed === payload.worldSeed &&
            Math.abs((mpPrimary.crashX ?? payload.crashX) - payload.crashX) < 1 &&
            Math.abs((mpPrimary.crashZ ?? payload.crashZ) - payload.crashZ) < 1
              ? mpPrimary
              : listMpSaveSlots()
                  .map((s) => loadMpSaveSlot(s.id))
                  .find(
                    (d) =>
                      d &&
                      d.worldSeed === payload.worldSeed &&
                      Math.abs((d.crashX ?? payload.crashX) - payload.crashX) < 1 &&
                      Math.abs((d.crashZ ?? payload.crashZ) - payload.crashZ) < 1,
                  ) ?? null;

          if (matchingSave) {
            if (this.flyingPlane) this.flyingPlane.group.visible = false;
            this.audio.stopVoice();
            this.audio.setPlaneEngine(false);
            this.stats = {
              ...matchingSave.stats,
              armor: matchingSave.stats.armor ?? 0,
              stamina: matchingSave.stats.stamina ?? 100,
              oxygen: matchingSave.stats.oxygen ?? 100,
            };
            this.slots = matchingSave.slots ? matchingSave.slots.map((s) => (s ? { ...s } : null)) : createEmptySlots();
            this.hotbar = cleanupHotbar(matchingSave.hotbar || createEmptyHotbar(), this.slots);
            this.activeHotbarIdx = typeof matchingSave.activeHotbarIdx === 'number' ? matchingSave.activeHotbarIdx : 0;
            this.syncEquippedFromHotbar();
            this.collectedCrashLootIds = new Set(matchingSave.collectedCrashLootIds || []);
            for (const cl of this.world.crashLootNodes) {
              if (this.collectedCrashLootIds.has(cl.id)) {
                cl.collected = true;
                cl.mesh.visible = false;
              }
            }
            this.discoveredLocationIds = new Set(matchingSave.discoveredLocationIds || ['airplane_wreckage']);
            this.objectives = { ...INITIAL_OBJECTIVES, ...(matchingSave.objectives || {}) };
            this.summary = { ...INITIAL_SUMMARY, ...(matchingSave.summary || {}) };
            this.introCompleted = true;
            this.crashRevealedInCutscene = true;
            this.setCrashWreckageVisible(true);

            const sx = Number.isFinite(matchingSave.playerX) ? matchingSave.playerX : this.getCrashWakePose().x;
            const sz = Number.isFinite(matchingSave.playerZ) ? matchingSave.playerZ : this.getCrashWakePose().z;
            const gy = this.getSurfaceFloorY(sx, sz);
            const sy = Number.isFinite(matchingSave.playerY) ? Math.max(gy, matchingSave.playerY) : gy;
            this.playerPos.set(sx, sy, sz);
            this.spawnPos.copy(this.playerPos);
            this.yaw = Number.isFinite(matchingSave.yaw) ? matchingSave.yaw : 0;
            this.pitch = Number.isFinite(matchingSave.pitch) ? matchingSave.pitch : 0;
            this.velocityY = 0;
            this.grounded = true;
            this.world.endlessWorld.warmAround(sx, sz, 2);
            this.phase = 'playing';
            this.cutsceneState = { active: false, progress: 1, caption: '', blackout: 0 };
          } else {
            // Fresh survivor joining multiplayer plays the exact Flight 409 airplane crash cutscene!
            this.stats = { health: 92, hunger: 90, thirst: 90, armor: 0, stamina: 100, oxygen: 100 };
            this.slots = createEmptySlots();
            this.hotbar = createEmptyHotbar();
            this.activeHotbarIdx = 0;
            this.syncEquippedFromHotbar();
            this.introCompleted = false;
            this.collectedCrashLootIds = new Set();
            this.discoveredLocationIds = new Set(['airplane_wreckage']);
            this.currentRegionName = 'Crash Site';
            this.objectives = { ...INITIAL_OBJECTIVES };
            this.summary = { ...INITIAL_SUMMARY };
            this.setCrashWreckageVisible(false);
            this.crashRevealedInCutscene = false;

            const wake = this.getCrashWakePose();
            this.playerPos.set(wake.x, wake.y, wake.z);
            this.spawnPos.copy(this.playerPos);
            this.yaw = wake.yaw;
            this.pitch = wake.pitch;
            this.velocityY = 0;
            this.grounded = true;
            this.cutsceneApproachAngle = ((payload.worldSeed % 360) * Math.PI) / 180;
            this.world.endlessWorld.warmAround(wake.x, wake.z, 2);
            this.phase = 'cutscene';
            this.cutsceneTime = 0;
            this.cutsceneAlarmCooldown = 0;
            this.cutsceneImpactPlayed = false;
            this.cutsceneVoiceStage = 0;
            this.cutsceneState = { active: true, progress: 0, caption: 'Flight 409 — Northern Timber Route', blackout: 0 };
            if (this.flyingPlane) this.flyingPlane.group.visible = true;
          }
        }

        for (const p of payload.players) {
          if (p.id !== payload.playerId) {
            this.spawnRemotePlayer(p);
          }
        }
        this.showToast(
          payload.isHost
            ? `Room ${payload.code} hosted! Share code or link with up to ${payload.maxPlayers} friends.`
            : `Joined Room ${payload.code}! (${1 + this.remotePlayers.size}/${payload.maxPlayers} players)`,
          'success',
        );
        this.emitHud();
      },
      onError: (message) => {
        this.mpError = message;
        this.showToast(message, 'warning');
        this.emitHud();
      },
      onLeft: () => {
        this.clearRemotePlayers();
        this.mpChat = [];
        this.mpError = null;
        this.emitHud();
      },
      onPlayerJoined: (player, _count, chatEntry) => {
        this.spawnRemotePlayer(player);
        if (chatEntry) {
          this.mpChat = [...this.mpChat.slice(-23), chatEntry];
        }
        this.showToast(`${player.name} joined the wilderness.`, 'info');
        this.emitHud();
      },
      onPlayerLeft: (playerId) => {
        const existing = this.remotePlayers.get(playerId);
        const leftName = existing?.state.name;
        this.removeRemotePlayer(playerId);
        if (leftName) {
          this.showToast(`${leftName} left the session.`, 'info');
        }
        this.emitHud();
      },
      onPlayerState: (player) => {
        const rt = this.remotePlayers.get(player.id);
        if (rt) {
          const prevSwing = rt.state.swingActive;
          rt.state = player;
          if (player.swingActive && !prevSwing) {
            rt.swingTimer = 0.42;
          }
        } else {
          this.spawnRemotePlayer(player);
        }
      },
      onStructurePlaced: (st) => {
        this.spawnStructure(st.type, st.x, st.z, st.rotation, st.id, false, st.lit ?? false, st.fuel ?? 45);
        this.emitHud();
      },
      onStructureUpdated: (id, lit, fuel) => {
        const st = this.placedStructures.find((s) => s.id === id);
        if (st) {
          st.lit = lit;
          st.fuel = fuel;
        }
      },
      onTreeHarvested: (treeId) => {
        const core = this.world?.trees.find((t) => t.id === treeId);
        if (core && !core.harvested) {
          core.harvested = true;
          core.hp = 0;
          core.woodLeft = 0;
          this.removeTreeCutNotch(core.id);
          this.hideInstancedTreeAndAddStump(core);
        } else if (treeId.startsWith('et_')) {
          const et = this.world?.endlessWorld.markTreeHarvestedById(treeId);
          if (et) {
            this.removeTreeCutNotch(et.id);
            const stumpRadius = (et.kind === 'pine' ? 0.415 : 0.31) * et.scale;
            const stump = createTreeStumpMesh(this.textures, stumpRadius);
            stump.position.set(et.x, et.y, et.z);
            this.scene.add(stump);
            this.treeStumps.push(stump);
          }
        }
      },
      onNodeHarvested: (nodeId) => {
        const core = this.world?.resourceNodes.find((n) => n.id === nodeId);
        if (core) {
          if (!core.harvested) {
            core.harvested = true;
            if (core.berriesGroup) {
              core.berriesGroup.visible = false;
              core.regrowAtHours = this.getTotalGameHours() + BERRY_REGROW_HOURS;
            } else {
              core.broken = true;
              core.mesh.visible = false;
            }
          } else {
            core.broken = true;
            core.regrowAtHours = undefined;
            core.mesh.visible = false;
            if (core.berriesGroup) core.berriesGroup.visible = false;
          }
        } else {
          this.world?.endlessWorld.markNodeHarvestedById(nodeId, this.getTotalGameHours());
        }
      },
      onTimeSynced: (day, timeOfDay, weather) => {
        if (!this.multiplayer?.getIsHost()) {
          this.day = day;
          this.timeOfDay = timeOfDay;
          if (this.settings.weatherMode === 'auto') {
            this.activeWeather = weather;
          }
        }
      },
      onChatMessage: (entry) => {
        this.mpChat = [...this.mpChat.slice(-23), entry];
        this.emitHud();
      },
    };
    this.multiplayer = new MultiplayerClient(callbacks);
  }

  private spawnRemotePlayer(state: RemotePlayerState): void {
    if (this.remotePlayers.has(state.id)) {
      this.remotePlayers.get(state.id)!.state = state;
      return;
    }
    const rt: RemotePlayerRuntime = {
      state,
      rig: null,
      handAttach: null,
      heldItems: {},
      torchObj: null,
      lighterObj: null,
      pos: new THREE.Vector3(state.x, state.y, state.z),
      yaw: state.yaw,
      walkPhase: 0,
      swingTimer: 0,
      lastAnimYaw: state.yaw,
      turnVel: 0,
    };
    this.remotePlayers.set(state.id, rt);

    const tints = [0x9ec89a, 0xa8c2d8, 0xd4c298, 0xc9a49c, 0xa6d2c0, 0xc4b0d8, 0xd4b690];
    let hash = 0;
    for (let i = 0; i < state.id.length; i++) hash = (hash * 31 + state.id.charCodeAt(i)) | 0;
    const tint = tints[Math.abs(hash) % tints.length];

    void this.assetManager.loadRealisticPlayerModel(tint).then((rig) => {
      const current = this.remotePlayers.get(state.id);
      if (this.disposed || !rig || !this.scene || !current) return;
      rig.root.position.copy(current.pos);
      rig.root.rotation.y = current.yaw;
      rig.root.visible = this.phase === 'playing' || this.phase === 'menu';
      const mount = this.buildSurvivorHandMount(rig);
      current.rig = rig;
      current.handAttach = mount.handAttach;
      current.heldItems = mount.heldItems;
      current.torchObj = mount.torchObj;
      current.lighterObj = mount.lighterObj;
      this.scene.add(rig.root);
    });
  }

  private removeRemotePlayer(playerId: string): void {
    const rt = this.remotePlayers.get(playerId);
    if (!rt) return;
    if (rt.rig) {
      this.scene?.remove(rt.rig.root);
      rt.rig = null;
    }
    this.remotePlayers.delete(playerId);
  }

  private clearRemotePlayers(): void {
    for (const id of Array.from(this.remotePlayers.keys())) {
      this.removeRemotePlayer(id);
    }
  }

  private updateRemotePlayers(dt: number): void {
    if (this.remotePlayers.size === 0) return;
    for (const rt of this.remotePlayers.values()) {
      const s = rt.state;
      const lerpAlpha = 1 - Math.exp(-12 * dt);
      rt.pos.x = THREE.MathUtils.lerp(rt.pos.x, s.x, lerpAlpha);
      rt.pos.y = THREE.MathUtils.lerp(rt.pos.y, s.y, lerpAlpha);
      rt.pos.z = THREE.MathUtils.lerp(rt.pos.z, s.z, lerpAlpha);
      const dYaw = Math.atan2(Math.sin(s.yaw - rt.yaw), Math.cos(s.yaw - rt.yaw));
      rt.yaw += dYaw * lerpAlpha;

      const rawYawDelta = Math.atan2(Math.sin(rt.yaw - rt.lastAnimYaw), Math.cos(rt.yaw - rt.lastAnimYaw));
      rt.lastAnimYaw = rt.yaw;
      rt.turnVel = THREE.MathUtils.damp(rt.turnVel, THREE.MathUtils.clamp(rawYawDelta / Math.max(0.016, dt), -4.5, 4.5), 10, dt);

      if (s.moving) {
        rt.walkPhase += dt * (s.swimming ? (s.sprinting ? 7.2 : 5.0) : s.sprinting ? 12.2 : 8.2);
      } else {
        rt.walkPhase = THREE.MathUtils.damp(rt.walkPhase, Math.round(rt.walkPhase / Math.PI) * Math.PI, 4, dt);
      }

      let swingPitchOffset = 0;
      let swingRollOffset = 0;
      const swingActive = s.swingActive || rt.swingTimer > 0;
      if (rt.swingTimer > 0) {
        rt.swingTimer = Math.max(0, rt.swingTimer - dt);
        const u = 1 - rt.swingTimer / 0.42;
        swingPitchOffset = Math.sin(u * Math.PI) * -0.9;
        swingRollOffset = Math.sin(u * Math.PI) * 0.35;
      } else if (s.swingActive) {
        swingPitchOffset = -0.75;
        swingRollOffset = 0.25;
      }

      if (rt.rig) {
        rt.rig.root.visible = this.phase === 'playing';
        rt.rig.root.position.copy(rt.pos);
        rt.rig.root.rotation.y = rt.yaw;
        this.poseSurvivorRig(rt.rig, rt.handAttach, rt.heldItems, rt.torchObj, rt.lighterObj, null, {
          visible: this.phase === 'playing',
          moving: s.moving,
          sprinting: s.sprinting,
          crouching: s.crouching,
          swimming: s.swimming,
          grounded: s.grounded,
          ridingBoat: false,
          pitch: s.pitch,
          turnVel: rt.turnVel,
          walkPhase: rt.walkPhase,
          swingActive,
          swingPitchOffset,
          swingRollOffset,
          useK: 0,
          useKind: 'none',
          collectK: 0,
          landK: 0,
          equippedTool: s.equippedTool,
          lighterFuel: 80,
          boneArmor: s.boneArmor,
        });
      }
    }
  }

  private sendLocalMultiplayerPose(force = false): void {
    if (!this.multiplayer?.isConnected()) return;
    if (force) {
      // slight shift bypassed by sending inside MultiplayerClient only after interval, so normal calls at 18Hz cover updates fast
    }
    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
    this.multiplayer.sendPlayerState({
      x: this.playerPos.x,
      y: this.playerPos.y,
      z: this.playerPos.z,
      yaw: this.yaw,
      pitch: this.pitch,
      moving: this.isMoving,
      sprinting,
      crouching: this.crouching,
      swimming: this.isSwimming,
      grounded: this.grounded,
      swingActive: this.swingState !== 'idle',
      equippedTool: this.equippedTool,
      boneArmor: (this.stats.armor ?? 0) > 0,
    });
  }

  private emitCreateRoomPayload(cleanName: string): void {
    if (!this.multiplayer) return;
    const crash = getCrashSite();
    const harvestedNodeIds = Array.from(
      new Set([
        ...this.world.resourceNodes.filter((n) => n.harvested).map((n) => n.id),
        ...this.world.endlessWorld.getHarvestedNodeIds(),
      ]),
    );
    const harvestedTreeIds = Array.from(
      new Set([
        ...this.world.trees.filter((t) => t.harvested).map((t) => t.id),
        ...this.world.endlessWorld.getHarvestedTreeIds(),
      ]),
    );
    const structures: PlacedStructure[] = this.placedStructures.map((s) => ({
      id: s.id,
      type: s.type,
      x: s.x,
      y: s.y,
      z: s.z,
      rotation: s.rotation,
      lit: s.lit,
      fuel: s.fuel,
    }));

    this.multiplayer.createRoom({
      playerName: cleanName,
      worldSeed: getWorldSeed(),
      crashX: crash.x,
      crashZ: crash.z,
      day: this.day,
      timeOfDay: this.timeOfDay,
      weather: this.activeWeather,
      structures,
      harvestedTreeIds,
      harvestedNodeIds,
      x: this.playerPos.x,
      y: this.playerPos.y,
      z: this.playerPos.z,
      yaw: this.yaw,
      boneArmor: (this.stats.armor ?? 0) > 0,
    });
    this.emitHud();
  }

  public hostNewMultiplayerGame(playerName: string): void {
    if (!this.multiplayer) return;
    const clean = playerName.trim().slice(0, 20) || 'Survivor';
    this.mpPlayerName = clean;
    this.mpError = null;
    this.beginFreshCrashWorld(false);
    this.emitCreateRoomPayload(clean);
  }

  public hostContinueMultiplayerGame(playerName: string): boolean {
    if (!this.multiplayer) return false;
    const clean = playerName.trim().slice(0, 20) || 'Survivor';
    this.mpPlayerName = clean;
    this.mpError = null;
    const data = loadMpGameFromStorage();
    if (!data) return false;
    if (!this.hydrateLoadedSave(data)) return false;
    this.emitCreateRoomPayload(clean);
    return true;
  }

  public hostLoadMultiplayerSlot(slotId: string, playerName: string): boolean {
    if (!this.multiplayer) return false;
    const clean = playerName.trim().slice(0, 20) || 'Survivor';
    this.mpPlayerName = clean;
    this.mpError = null;
    const data = loadMpSaveSlot(slotId);
    if (!data) return false;
    if (!this.hydrateLoadedSave(data)) return false;
    this.emitCreateRoomPayload(clean);
    return true;
  }

  public hostMultiplayer(playerName: string): void {
    if (!this.multiplayer) return;
    const clean = playerName.trim().slice(0, 20) || 'Survivor';
    this.mpPlayerName = clean;
    this.mpError = null;

    if (this.phase === 'menu' || this.phase === 'cutscene') {
      if (hasMpSavedGame() && this.hostContinueMultiplayerGame(clean)) {
        return;
      }
      this.hostNewMultiplayerGame(clean);
      return;
    }

    this.emitCreateRoomPayload(clean);
  }

  public joinMultiplayer(roomCode: string, playerName: string): void {
    if (!this.multiplayer) return;
    const clean = playerName.trim().slice(0, 20) || 'Survivor';
    this.mpPlayerName = clean;
    this.mpError = null;
    this.multiplayer.joinRoom(roomCode, clean);
    this.emitHud();
  }

  public leaveMultiplayer(): void {
    this.multiplayer?.leaveRoom();
    this.clearRemotePlayers();
    this.mpChat = [];
    this.mpError = null;
    this.emitHud();
  }

  public sendChatMessage(text: string): void {
    const clean = text.trim().slice(0, 180);
    if (!clean) return;
    this.multiplayer?.sendChat(clean);
  }

  public clearMultiplayerError(): void {
    this.mpError = null;
    this.emitHud();
  }

  private getSurfaceAt(x: number, y: number, z: number): SurfaceType {
    if (this.inShallowWater || y < WATER_LEVEL - 0.05) return 'water';
    for (const s of this.placedStructures) {
      if (
        (s.type === 'dock' || s.type === 'boat' || s.type === 'small_house' || s.type === 'large_house' || s.type === 'shelter') &&
        Math.hypot(x - s.x, z - s.z) < (s.type === 'large_house' ? 4.8 : s.type === 'dock' ? 4.5 : 3.2)
      ) {
        return 'wood';
      }
    }
    if (isInSwamp(x, z, 1.2)) return 'mud';
    const waterDist = Math.min(distanceToRiverChannel(x, z), isInSea(x, z, 4.5) ? 0 : 999);
    if (waterDist < 5.0 || isInLake(x, z, 3.0) || isInTarn(x, z, 2.5)) return 'gravel';
    if (getTerrainSlope(x, z) > 0.42) return 'rock';
    if (getTrailInfluence(x, z) > 0.35) return 'dirt';
    return 'grass';
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('wheel', this.onWheelBound);
    window.removeEventListener('contextmenu', this.onContextMenuBound);
    window.removeEventListener('pointerdown', this.onGestureUnlockBound, true);
    window.removeEventListener('touchstart', this.onGestureUnlockBound, true);

    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('mousedown', this.onMouseDownBound);
      this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
      if (this.renderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
    }

    this.multiplayer?.dispose();
    this.clearRemotePlayers();
    if (this.realisticPlayerRig) {
      this.scene?.remove(this.realisticPlayerRig.root);
      this.realisticPlayerRig = null;
    }

    this.exitPointerLock();
    this.cancelFishing();
    for (const id of Array.from(this.treeCutMarks.keys())) this.removeTreeCutNotch(id);
    this.treeCutMarks.clear();
    for (const cb of this.chopBursts) {
      if (cb.sawdust) {
        cb.sawdust.geometry.dispose();
        (cb.sawdust.material as THREE.Material).dispose();
      }
      this.scene?.remove(cb.group);
    }
    this.chopBursts = [];
    for (const bb of this.bloodBursts) {
      if (bb.mist) {
        bb.mist.geometry.dispose();
        (bb.mist.material as THREE.Material).dispose();
      }
      this.scene?.remove(bb.group);
    }
    this.bloodBursts = [];
    for (const sb of this.splashBursts) {
      sb.ringMat.dispose();
      sb.dropMat.dispose();
      this.scene?.remove(sb.group);
    }
    this.splashBursts = [];
    for (const a of this.flyingArrows) {
      a.mesh.parent?.remove(a.mesh);
      a.mesh.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          const list = Array.isArray(m.material) ? m.material : [m.material];
          for (const mt of list) mt.dispose();
        }
      });
    }
    this.flyingArrows = [];
    for (const fb of this.playerFireballs) {
      fb.mesh.parent?.remove(fb.mesh);
    }
    this.playerFireballs = [];
    this.chopSplinterGeo?.dispose();
    this.chopSapMat?.dispose();
    this.chopHeartMat?.dispose();
    this.chopBarkMat?.dispose();
    this.bloodDropGeo?.dispose();
    this.bloodDarkMat?.dispose();
    this.bloodBrightMat?.dispose();
    this.splashRingGeo?.dispose();
    this.splashDropGeo?.dispose();
    this.chopSplinterGeo = null;
    this.chopSapMat = null;
    this.chopHeartMat = null;
    this.chopBarkMat = null;
    this.bloodDropGeo = null;
    this.bloodDarkMat = null;
    this.bloodBrightMat = null;
    this.splashRingGeo = null;
    this.splashDropGeo = null;
    this.postFx?.dispose();
    this.physics.dispose();
    this.assetManager.dispose();
    this.audio.dispose();
    this.textures?.dispose();
    this.renderer?.dispose();
  }
}

export function getSavedGamePreview(): SaveData | null {
  return loadGameFromStorage();
}
