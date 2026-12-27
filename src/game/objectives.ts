/**
 * Continuous chained objective system.
 * When one objective is completed, the next one immediately becomes active.
 * After the curated chain finishes, endless escalating milestones keep generating.
 */

export interface ObjectiveStats {
  distanceWalked: number;
  crashLootFound: number;
  sticksAndStoneCollected: number;
  foodCollected: number;
  axesCrafted: number;
  hoesCrafted: number;
  wheatHarvested: number;
  seedsCollected: number;
  tilesTilled: number;
  seedsPlanted: number;
  cropsWatered: number;
  animalsAttracted: number;
  livestockHarvested: number; // milk/wool gathered
  campfiresBuilt: number;
  sheltersBuilt: number;
  structuresBuilt: number;
  itemsCrafted: number;
  breadBaked: number;
  daysSurvived: number;
  locationsDiscovered: number;
  stormsExperienced: number;
  treesFelled: number;
}

export interface ActiveObjectiveInfo {
  index: number;
  title: string;
  detail: string;
  current: number;
  target: number;
  totalCompleted: number;
}

interface ObjectiveDef {
  title: string;
  detail: string;
  target: number;
  metric: (s: ObjectiveStats) => number;
}

export const INITIAL_OBJECTIVE_STATS: ObjectiveStats = {
  distanceWalked: 0,
  crashLootFound: 0,
  sticksAndStoneCollected: 0,
  foodCollected: 0,
  axesCrafted: 0,
  hoesCrafted: 0,
  wheatHarvested: 0,
  seedsCollected: 0,
  tilesTilled: 0,
  seedsPlanted: 0,
  cropsWatered: 0,
  animalsAttracted: 0,
  livestockHarvested: 0,
  campfiresBuilt: 0,
  sheltersBuilt: 0,
  structuresBuilt: 0,
  itemsCrafted: 0,
  breadBaked: 0,
  daysSurvived: 0,
  locationsDiscovered: 1,
  stormsExperienced: 0,
  treesFelled: 0,
};

export const OBJECTIVE_CHAIN: ObjectiveDef[] = [
  {
    title: 'Explore the clearing',
    detail: 'Walk 25m to survey the forest and nearby wheat farm',
    target: 25,
    metric: (s) => Math.floor(s.distanceWalked),
  },
  {
    title: 'Gather sticks & stone',
    detail: 'Collect 4 sticks or stones from the ground',
    target: 4,
    metric: (s) => s.sticksAndStoneCollected,
  },
  {
    title: 'Search the crashed plane',
    detail: 'Walk inside the open plane wreckage and collect 2 supplies',
    target: 2,
    metric: (s) => s.crashLootFound,
  },
  {
    title: 'Craft a Wooden Hoe',
    detail: 'Open Crafting [C] and craft a Hoe for farming',
    target: 1,
    metric: (s) => s.hoesCrafted,
  },
  {
    title: 'Harvest a 4×4 Wheat Farm',
    detail: 'Cut 4 wheat stalks with a Hoe for Wheat & Seeds',
    target: 4,
    metric: (s) => s.wheatHarvested,
  },
  {
    title: 'Attract a Sheep or Cow',
    detail: 'Hold Wheat in your hotbar near a sheep or cow',
    target: 1,
    metric: (s) => s.animalsAttracted,
  },
  {
    title: 'Till fresh dirt',
    detail: 'Equip your Hoe and press [E] on grassy ground twice',
    target: 2,
    metric: (s) => s.tilesTilled,
  },
  {
    title: 'Plant Wheat Seeds',
    detail: 'Hold Wheat Seeds and press [E] on tilled dirt twice',
    target: 2,
    metric: (s) => s.seedsPlanted,
  },
  {
    title: 'Water your crops',
    detail: 'Use a Watering Can or Water bottle on planted dirt',
    target: 2,
    metric: (s) => s.cropsWatered,
  },
  {
    title: 'Obtain an Axe',
    detail: 'Find or craft an axe for chopping timber',
    target: 1,
    metric: (s) => s.axesCrafted,
  },
  {
    title: 'Build a Campfire',
    detail: 'Open Building [B] and place a campfire',
    target: 1,
    metric: (s) => s.campfiresBuilt,
  },
  {
    title: 'Build a Shelter or Shed',
    detail: 'Construct a shelter, tree shed, or house',
    target: 1,
    metric: (s) => s.sheltersBuilt,
  },
  {
    title: 'Gather Milk or Wool',
    detail: 'Press [E] next to a Cow or Sheep',
    target: 2,
    metric: (s) => s.livestockHarvested,
  },
  {
    title: 'Bake Farmhouse Bread',
    detail: 'Mill wheat into flour and craft Bread',
    target: 1,
    metric: (s) => s.breadBaked,
  },
  {
    title: 'Expand your homestead',
    detail: 'Build 4 structures across the valley',
    target: 4,
    metric: (s) => s.structuresBuilt,
  },
  {
    title: 'Discover landmarks',
    detail: 'Explore 4 unique named locations',
    target: 4,
    metric: (s) => s.locationsDiscovered,
  },
  {
    title: 'Weather the storm',
    detail: 'Experience a changing rain or thunderstorm phase',
    target: 1,
    metric: (s) => s.stormsExperienced,
  },
  {
    title: 'Master Harvester',
    detail: 'Harvest 16 wheat stalks across the 4×4 farms',
    target: 16,
    metric: (s) => s.wheatHarvested,
  },
];

export function getObjectiveAtIndex(index: number): ObjectiveDef {
  if (index < OBJECTIVE_CHAIN.length) {
    return OBJECTIVE_CHAIN[index];
  }
  const extra = index - OBJECTIVE_CHAIN.length;
  const tier = Math.floor(extra / 5) + 1;
  switch (extra % 5) {
    case 0:
      return {
        title: `Homestead Builder ${tier}`,
        detail: `Build ${4 + tier * 3} total structures`,
        target: 4 + tier * 3,
        metric: (s) => s.structuresBuilt,
      };
    case 1:
      return {
        title: `Golden Harvest ${tier}`,
        detail: `Harvest ${16 + tier * 10} total wheat stalks`,
        target: 16 + tier * 10,
        metric: (s) => s.wheatHarvested,
      };
    case 2:
      return {
        title: `Master Crafter ${tier}`,
        detail: `Craft ${5 + tier * 4} total items`,
        target: 5 + tier * 4,
        metric: (s) => s.itemsCrafted,
      };
    case 3:
      return {
        title: `Lumberjack ${tier}`,
        detail: `Fell ${4 + tier * 4} trees`,
        target: 4 + tier * 4,
        metric: (s) => s.treesFelled,
      };
    default:
      return {
        title: `Trail Explorer ${tier}`,
        detail: `Walk ${300 + tier * 250}m across the wilderness`,
        target: 300 + tier * 250,
        metric: (s) => Math.floor(s.distanceWalked),
      };
  }
}

export function evaluateActiveObjective(
  currentIndex: number,
  stats: ObjectiveStats,
): {
  newIndex: number;
  completedTitles: string[];
  active: ActiveObjectiveInfo;
} {
  let idx = Math.max(0, Math.floor(currentIndex));
  const completedTitles: string[] = [];

  // Advance through any already-satisfied objectives (cap loop for safety)
  for (let guard = 0; guard < 12; guard++) {
    const def = getObjectiveAtIndex(idx);
    const val = def.metric(stats);
    if (val >= def.target) {
      completedTitles.push(def.title);
      idx++;
    } else {
      break;
    }
  }

  const activeDef = getObjectiveAtIndex(idx);
  const currentVal = Math.min(activeDef.target, Math.max(0, activeDef.metric(stats)));
  return {
    newIndex: idx,
    completedTitles,
    active: {
      index: idx,
      title: activeDef.title,
      detail: activeDef.detail,
      current: currentVal,
      target: activeDef.target,
      totalCompleted: idx,
    },
  };
}
