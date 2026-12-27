import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceCropPlot,
  CROP_GROW_DURATION_SEC,
  CROP_WATER_INTERVAL_SEC,
  createPlotState,
  harvestPlot,
  isPlotWatered,
  plantSeedOnPlot,
  waterPlot,
} from './farming';
import {
  evaluateActiveObjective,
  INITIAL_OBJECTIVE_STATS,
  OBJECTIVE_CHAIN,
} from './objectives';
import { SURVIVAL_BALANCE } from './balance';
import {
  canNightCannibalSeePlayer,
  CAVE_BOSS_CENTER,
  CAVE_ENTRANCES,
  CAVE_EXIT_POS,
  CAVE_FLOOR_Y,
  clampToCaveWalkable,
  computeCaveEntryTransfer,
  computeCaveExitTransfer,
  getCaveEntranceMouthPos,
  getCaveFloorYAt,
  getCaveOriginX,
  getCaveSurfaceColliders,
  getCaveSurfaceExitPos,
  getSurfaceCaveRampFloorY,
  raycastCaveWallDist,
} from './caveSystem';
import { createCanonicalItemModel, ITEMS_WITH_CANONICAL_MODEL } from './itemModels';
import {
  ARMOR_DEFS,
  BLUEPRINTS,
  computeArmorDefense,
  COOKABLE_ITEMS,
  createEmptyArmorState,
  ITEM_DEFS,
  RECIPES,
} from './types';
import { getSeaSignedDistance } from './terrain';
import { ANIMAL_BODY_RADII, canFeedAnimal, getAnimalBodyRadius, getSeaShoreSpawnPoints } from './wildlife';
import {
  BERRY_REGROW_DAYS,
  BERRY_REGROW_HOURS,
  computeBerryRegrowHour,
  formatRegrowRemaining,
  getTotalGameHours,
  getTreeFellStickCount,
  rollSurfaceBoulderDrop,
  shouldBerryRegrow,
} from './bushes';

test('crops require watering every 20 minutes (1200s) to grow', () => {
  assert.equal(CROP_WATER_INTERVAL_SEC, 1200);

  const tilled = createPlotState('t1', 0, 0, { tilled: true, planted: false, growth: 0 });
  const planted = plantSeedOnPlot(tilled, 100);
  assert.equal(planted.ok, true);
  assert.equal(isPlotWatered(planted.plot, 100), false);

  // Dry plot should NOT grow
  const afterDry = advanceCropPlot(planted.plot, 60, 160, false);
  assert.equal(afterDry.growth, planted.plot.growth);

  // Watering enables growth for 1200s
  const wet = waterPlot(afterDry, 160);
  assert.equal(isPlotWatered(wet, 160), true);
  assert.equal(isPlotWatered(wet, 160 + 1199), true);
  assert.equal(isPlotWatered(wet, 160 + 1200), false);

  const grown = advanceCropPlot(wet, CROP_GROW_DURATION_SEC, 160 + CROP_GROW_DURATION_SEC, false);
  assert.equal(grown.growth, 1);

  // Harvest yields wheat and seeds; iron hoe yields bonus
  const normalHarvest = harvestPlot(grown, false);
  assert.equal(normalHarvest.ok, true);
  assert.ok(normalHarvest.wheatQty >= 2);
  assert.ok(normalHarvest.seedQty >= 2);
  assert.equal(normalHarvest.plot.planted, false);

  const ironHarvest = harvestPlot(grown, true);
  assert.equal(ironHarvest.ok, true);
  assert.equal(ironHarvest.wheatQty, normalHarvest.wheatQty + 1);
  assert.equal(ironHarvest.seedQty, normalHarvest.seedQty + 1);
});

test('rain automatically waters planted wheat crops', () => {
  const dry = createPlotState('t2', 2, 2, { tilled: true, planted: true, growth: 0.2, wateredAtSec: -99999 });
  const afterRain = advanceCropPlot(dry, 30, 500, true);
  assert.equal(isPlotWatered(afterRain, 500), true);
  assert.ok(afterRain.growth > dry.growth);
});

test('continuous chained objectives advance immediately and endlessly', () => {
  const stats = { ...INITIAL_OBJECTIVE_STATS };
  const first = evaluateActiveObjective(0, stats);
  assert.equal(first.newIndex, 0);
  assert.equal(first.completedTitles.length, 0);

  // Completing first objective immediately moves to objective #2
  stats.distanceWalked = 999;
  const afterFirst = evaluateActiveObjective(0, stats);
  assert.ok(afterFirst.newIndex >= 1);
  assert.ok(afterFirst.completedTitles.length >= 1);

  // Beyond curated chain, dynamic escalating milestones keep generating endlessly
  const endless = evaluateActiveObjective(OBJECTIVE_CHAIN.length + 3, stats);
  assert.ok(endless.active.title.length > 0);
  assert.ok(endless.active.target > 0);
  assert.equal(endless.active.totalCompleted, OBJECTIVE_CHAIN.length + 3);
});

test('expanded content counts meet user request (20+ new builds & 20+ new items)', () => {
  assert.ok(BLUEPRINTS.length >= 44, `Expected >= 44 blueprints, got ${BLUEPRINTS.length}`);
  assert.ok(Object.keys(ITEM_DEFS).length >= 65, `Expected >= 65 items, got ${Object.keys(ITEM_DEFS).length}`);
  assert.ok(RECIPES.length >= 25, `Expected >= 25 recipes, got ${RECIPES.length}`);
  for (const id of ['wheat', 'wheat_seeds', 'hoe', 'iron_hoe', 'watering_can', 'bread', 'milk_bucket', 'wool', 'apple', 'spyglass', 'compass', 'hay_bale']) {
    assert.ok(id in ITEM_DEFS, `Missing item ${id}`);
  }
});

test('unique animal meats, cookable map, modular pieces, house tiers, and feeding rules', () => {
  const meats = [
    'raw_venison', 'cooked_venison',
    'raw_rabbit', 'cooked_rabbit',
    'raw_wolf_meat', 'cooked_wolf_meat',
    'raw_bear_meat', 'cooked_bear_meat',
    'raw_beef', 'cooked_beef',
    'raw_mutton', 'cooked_mutton',
    'raw_fish', 'cooked_fish',
  ];
  for (const m of meats) {
    assert.ok(m in ITEM_DEFS, `Missing meat item ${m}`);
  }
  assert.ok(COOKABLE_ITEMS.length >= 9);
  for (const c of COOKABLE_ITEMS) {
    assert.ok(c.rawItemId in ITEM_DEFS, `Missing cookable raw ${c.rawItemId}`);
    assert.ok(c.cookedItemId in ITEM_DEFS, `Missing cookable output ${c.cookedItemId}`);
  }

  for (const bpId of [
    'wall_piece', 'door_frame', 'door_piece', 'window_frame',
    'floor_piece', 'roof_piece', 'stairs_piece', 'fence_gate',
    'torch_stand', 'furnace',
  ]) {
    assert.ok(BLUEPRINTS.some((b) => b.id === bpId), `Missing modular blueprint ${bpId}`);
  }

  const houseIds = ['wooden_hut', 'log_cabin', 'stone_house', 'two_story_house'];
  let prevLogs = 0;
  for (const hid of houseIds) {
    const bp = BLUEPRINTS.find((b) => b.id === hid);
    assert.ok(bp, `Missing house ${hid}`);
    const logCost = bp.costs.find((c) => c.itemId === 'logs')?.qty ?? 0;
    const ropeCost = bp.costs.find((c) => c.itemId === 'rope')?.qty ?? 0;
    assert.ok(logCost > prevLogs, `Expected ${hid} logs (${logCost}) > previous (${prevLogs})`);
    assert.ok(ropeCost > 0, `Expected ${hid} to require rope`);
    prevLogs = logCost;
  }

  assert.equal(canFeedAnimal('cow', 'wheat'), true);
  assert.equal(canFeedAnimal('sheep', 'hay_bale'), true);
  assert.equal(canFeedAnimal('cow', 'berries'), false);
  assert.equal(canFeedAnimal('deer', 'apple'), true);
  assert.equal(canFeedAnimal('rabbit', 'berries'), true);
  assert.equal(canFeedAnimal('wolf', 'raw_venison'), true);
});

test('armor sets, smelting ingots, cave bounds, slower durability, and canonical 3D models', () => {
  // 4-slot Minecraft-style armor sets compute defense accurately
  const empty = createEmptyArmorState();
  assert.equal(computeArmorDefense(empty), 0);

  const mk = <T extends string>(itemId: T) => ({ uid: `t_${itemId}`, itemId, qty: 1, durability: 100 });
  const leather = {
    head: mk('leather_helmet' as const),
    chest: mk('leather_chestplate' as const),
    legs: mk('leather_leggings' as const),
    feet: mk('leather_boots' as const),
  };
  const iron = {
    head: mk('iron_helmet' as const),
    chest: mk('iron_chestplate' as const),
    legs: mk('iron_leggings' as const),
    feet: mk('iron_boots' as const),
  };
  const gold = {
    head: mk('gold_helmet' as const),
    chest: mk('gold_chestplate' as const),
    legs: mk('gold_leggings' as const),
    feet: mk('gold_boots' as const),
  };
  assert.ok(computeArmorDefense(leather) > 0);
  assert.ok(computeArmorDefense(iron) > computeArmorDefense(leather));
  assert.ok(computeArmorDefense(gold) >= computeArmorDefense(iron));
  assert.ok('bone_armor' in ARMOR_DEFS && 'warm_coat' in ARMOR_DEFS);

  // Smelting recipes produce real ingots & cannibal parts are cookable
  assert.ok(COOKABLE_ITEMS.some((c) => c.rawItemId === 'iron_ore' && c.cookedItemId === 'iron_ingot' && c.station === 'furnace'));
  assert.ok(COOKABLE_ITEMS.some((c) => c.rawItemId === 'gold_ore' && c.cookedItemId === 'gold_ingot' && c.station === 'furnace'));
  assert.ok(COOKABLE_ITEMS.some((c) => c.rawItemId === 'cannibal_arm' && c.cookedItemId === 'cooked_cannibal_arm'));
  assert.ok(COOKABLE_ITEMS.some((c) => c.rawItemId === 'cannibal_leg' && c.cookedItemId === 'cooked_cannibal_leg'));

  // Slower durability drain verified
  assert.ok(SURVIVAL_BALANCE.durabilityLoss.axeTreeHit <= 1.0);
  assert.ok(SURVIVAL_BALANCE.durabilityLoss.ironAxeTreeHit <= 0.6);
  assert.ok(SURVIVAL_BALANCE.durabilityLoss.goldAxeTreeHit <= 0.4);
  assert.ok(SURVIVAL_BALANCE.durabilityLoss.armorHitDrain <= 1.0);

  // Cave system geometry & bounds clamping
  assert.ok(CAVE_ENTRANCES.length >= 2);
  const clampedStart = clampToCaveWalkable(CAVE_EXIT_POS.x, CAVE_EXIT_POS.z);
  assert.ok(Math.abs(clampedStart.x - CAVE_EXIT_POS.x) < 1);
  // Clamping from outside boss chamber stays strictly inside carved cavern footprint
  const clampedBoss = clampToCaveWalkable(24, CAVE_BOSS_CENTER.z);
  assert.ok(Math.abs(clampedBoss.x - CAVE_BOSS_CENTER.x) < 18);

  // Canonical 3D models exist for meats, animal drops, cannibal drops, ores/ingots, gold tools & lightning wand
  for (const id of [
    'raw_venison', 'cooked_venison', 'raw_rabbit', 'raw_wolf_meat', 'raw_bear_meat',
    'raw_beef', 'raw_mutton', 'wool', 'milk_bucket', 'animal_hide', 'bone',
    'iron_ore', 'gold_ore', 'iron_ingot', 'gold_ingot',
    'iron_pickaxe', 'gold_axe', 'gold_pickaxe', 'gold_hoe',
    'cannibal_arm', 'cannibal_leg', 'cannibal_skull', 'skull_club', 'spirit_charm', 'lightning_wand',
  ] as const) {
    assert.ok(ITEMS_WITH_CANONICAL_MODEL.has(id), `Missing canonical 3D model for ${id}`);
  }
});

test('seashore turtles, turtle shell rain collector recipe, and 3D model', () => {
  assert.ok('turtle_shell' in ITEM_DEFS);
  assert.ok(ITEMS_WITH_CANONICAL_MODEL.has('turtle_shell'));

  const collector = BLUEPRINTS.find((b) => b.id === 'rain_collector');
  assert.ok(collector, 'Missing rain_collector blueprint');
  assert.ok(collector.costs.some((c) => c.itemId === 'logs' && c.qty >= 1));
  assert.ok(collector.costs.some((c) => c.itemId === 'turtle_shell' && c.qty >= 1));

  const shorePoints = getSeaShoreSpawnPoints(12345, 12);
  assert.equal(shorePoints.length, 12);
  for (const pt of shorePoints) {
    const sd = getSeaSignedDistance(pt.x, pt.z);
    assert.ok(sd >= -13 && sd <= -1, `Expected seashore signed distance in [-13, -1], got ${sd}`);
  }
});

test('berries regrow after 2 in-game days unless broken, and surface boulders yield no iron ore', () => {
  assert.equal(BERRY_REGROW_DAYS, 2);
  assert.equal(BERRY_REGROW_HOURS, 48);

  const regrowHour = computeBerryRegrowHour(1, 9);
  assert.equal(regrowHour, 57);

  // Day 2 09:00 -> 33 total hours -> not yet regrown (24h passed, 24h left)
  const day2Hours = getTotalGameHours(2, 9);
  assert.equal(shouldBerryRegrow(regrowHour, day2Hours, false), false);
  assert.equal(formatRegrowRemaining(regrowHour, day2Hours), '1d');

  // Day 3 09:00 -> 57 total hours -> regrows!
  const day3Hours = getTotalGameHours(3, 9);
  assert.equal(shouldBerryRegrow(regrowHour, day3Hours, false), true);

  // Broken bushes stay broken and never regrow
  assert.equal(shouldBerryRegrow(regrowHour, day3Hours + 100, true), false);

  // Surface boulders only drop flint or stone — never iron_ore
  for (let i = 0; i <= 10; i++) {
    const drop = rollSurfaceBoulderDrop(i / 10);
    assert.ok(drop.itemId === 'flint' || drop.itemId === 'stone');
  }
});

test('compact animal radii, tree felling stick drops, and walk-in cave geometry', () => {
  // Animal collision radii tightly match body sizes
  assert.ok(getAnimalBodyRadius('rabbit') <= 0.22);
  assert.ok(getAnimalBodyRadius('turtle') <= 0.34);
  assert.ok(getAnimalBodyRadius('wolf') <= 0.38);
  assert.ok(getAnimalBodyRadius('sheep') <= 0.38);
  assert.ok(getAnimalBodyRadius('deer') <= 0.38);
  assert.ok(getAnimalBodyRadius('cow') <= 0.48);
  assert.ok(getAnimalBodyRadius('bear') <= 0.6);
  assert.equal(Object.keys(ANIMAL_BODY_RADII).length, 7);

  // Felling trees grants sticks alongside logs
  assert.ok(getTreeFellStickCount('pine', 0.85) >= 2);
  assert.ok(getTreeFellStickCount('deciduous', 0.9) >= 3);
  assert.ok(getTreeFellStickCount('pine', 1.25) > getTreeFellStickCount('pine', 0.85));

  // Cave entrances have separated walk-in mouth vs safe outward exit, plus sloped exit tunnel
  for (const ent of CAVE_ENTRANCES) {
    const mouth = getCaveEntranceMouthPos(ent);
    const surfaceExit = getCaveSurfaceExitPos(ent);
    const sep = Math.hypot(mouth.x - surfaceExit.x, mouth.z - surfaceExit.z);
    assert.ok(sep >= 4.5, `Expected surface exit (${surfaceExit.x},${surfaceExit.z}) safely outside mouth (${mouth.x},${mouth.z})`);
  }
  const exitClamped = clampToCaveWalkable(CAVE_EXIT_POS.x, CAVE_EXIT_POS.z);
  assert.ok(Math.hypot(exitClamped.x - CAVE_EXIT_POS.x, exitClamped.z - CAVE_EXIT_POS.z) < 0.5);
  assert.ok(getCaveFloorYAt(0, CAVE_EXIT_POS.z) > CAVE_FLOOR_Y);
});

test('Deer & Wolf God caves, walk-in hysteresis, cliff & cave hitboxes, night cannibals, and Fire Staff', () => {
  // Fire Staff item def & canonical 3D mesh exist alongside Mythical Lightning Staff
  assert.ok('fire_staff' in ITEM_DEFS);
  assert.ok(ITEMS_WITH_CANONICAL_MODEL.has('fire_staff'));
  const fireMesh = createCanonicalItemModel('fire_staff');
  assert.ok(fireMesh.children.length >= 4);

  // Two caves: Deer God Cavern (originX=0) & Wolf God Cavern (originX=240)
  const deerEnt = CAVE_ENTRANCES.find((e) => e.caveId === 'deer');
  const wolfEnt = CAVE_ENTRANCES.find((e) => e.caveId === 'wolf');
  assert.ok(deerEnt && wolfEnt);
  assert.equal(getCaveOriginX('deer'), 0);
  assert.equal(getCaveOriginX('wolf'), 240);

  // Walk-in entry & walk-out transfer preserve relative lateral offset & yaw, and ramp slopes cleanly
  for (const ent of [deerEnt, wolfEnt]) {
    const rampTop = getSurfaceCaveRampFloorY(ent, ent.x, ent.z);
    const deeperX = ent.x - Math.sin(ent.yaw) * 6.5;
    const deeperZ = ent.z - Math.cos(ent.yaw) * 6.5;
    const rampBot = getSurfaceCaveRampFloorY(ent, deeperX, deeperZ);
    assert.ok(rampBot < rampTop, `Expected sloping rock tunnel at ${ent.id}`);

    const entry = computeCaveEntryTransfer(ent, deeperX, deeperZ, ent.yaw + 0.2);
    assert.ok(Math.abs(entry.x - getCaveOriginX(ent.caveId)) <= 1.7);
    assert.ok(Math.abs(entry.yaw - 0.2) < 0.001);

    const exit = computeCaveExitTransfer(ent, entry.x, 15.6, entry.yaw);
    const c = Math.cos(ent.yaw);
    const s = Math.sin(ent.yaw);
    const backLz = (exit.x - ent.x) * s + (exit.z - ent.z) * c;
    // Exit places player cleanly outside the lz <= -6.2 entry trigger zone to prevent bounce loops
    assert.ok(backLz > -5.5 && backLz < -3.0, `Unexpected exit lz=${backLz}`);
  }

  // Solid hitboxes: surface cave cliff boulders/walls + underground walls/shrines & projectile raycasts
  const surfCols = getCaveSurfaceColliders();
  assert.ok(surfCols.boxes.length >= 6);
  assert.ok(surfCols.cylinders.length >= 12);

  // Wolf cave wall clamping & shrine altar obstruction at (240, -57.5)
  const wolfOrigin = getCaveOriginX('wolf');
  const wolfWallClamp = clampToCaveWalkable(wolfOrigin + 40, -96, 0.5, 'wolf');
  assert.ok(wolfWallClamp.x - wolfOrigin < 17);
  const shrinePush = clampToCaveWalkable(wolfOrigin + 0.1, -57.5, 0.5, 'wolf');
  assert.ok(Math.hypot(shrinePush.x - wolfOrigin, shrinePush.z - -57.5) >= 1.9);
  assert.notEqual(raycastCaveWallDist('wolf', wolfOrigin, -58, 1, 0, 28), null);

  // Nighttime cannibal stealth & torchlight detection
  assert.equal(canNightCannibalSeePlayer(0, 0, 0, 0, 18, false), true); // directly ahead (+Z)
  assert.equal(canNightCannibalSeePlayer(0, 0, 0, 0, -18, false), false); // behind unlit
  assert.equal(canNightCannibalSeePlayer(0, 0, 0, 0, 32, false), false); // unlit outside 26m
  assert.equal(canNightCannibalSeePlayer(0, 0, 0, 0, 32, true), true); // lit torch spotted at 32m
  assert.equal(canNightCannibalSeePlayer(0, 0, 0, 0, 40, true), false); // beyond max range
});





