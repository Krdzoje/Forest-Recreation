export type GamePhase = 'menu' | 'cutscene' | 'playing' | 'paused' | 'victory' | 'gameover';

export type PanelTab = null | 'inventory' | 'crafting' | 'equipment' | 'building' | 'locations' | 'settings';

export type CameraMode = 'first' | 'third';

export type ResourceType =
  | 'logs'
  | 'sticks'
  | 'stone'
  | 'berries'
  | 'blueberries'
  | 'blackberries'
  | 'mushrooms'
  | 'flint'
  | 'fiber'
  | 'iron_ore'
  | 'feathers'
  | 'pine_resin'
  | 'herbs'
  | 'water'
  | 'wood'
  | 'branches';

export type ItemId =
  | 'logs'
  | 'sticks'
  | 'stone'
  | 'flint'
  | 'fiber'
  | 'iron_ore'
  | 'feathers'
  | 'pine_resin'
  | 'herbs'
  | 'animal_hide'
  | 'bone'
  | 'berries'
  | 'blueberries'
  | 'blackberries'
  | 'mushrooms'
  | 'raw_meat'
  | 'cooked_meat'
  | 'packaged_food'
  | 'water'
  | 'bandage'
  | 'healing_salve'
  | 'medicine'
  | 'axe'
  | 'iron_axe'
  | 'pickaxe'
  | 'bow'
  | 'arrows'
  | 'spear'
  | 'torch'
  | 'lighter'
  | 'flint_steel'
  | 'fishing_rod'
  | 'raw_fish'
  | 'cooked_fish'
  | 'bone_armor'
  | 'campfire'
  | 'shelter'
  | 'wheat'
  | 'wheat_seeds'
  | 'hoe'
  | 'iron_hoe'
  | 'watering_can'
  | 'flour'
  | 'bread'
  | 'milk_bucket'
  | 'cheese'
  | 'butter'
  | 'wool'
  | 'cloth'
  | 'warm_coat'
  | 'raw_beef'
  | 'cooked_beef'
  | 'raw_mutton'
  | 'cooked_mutton'
  | 'apple'
  | 'apple_pie'
  | 'soup_stew'
  | 'rope'
  | 'compass'
  | 'spyglass'
  | 'hay_bale'
  | 'raw_venison'
  | 'cooked_venison'
  | 'raw_rabbit'
  | 'cooked_rabbit'
  | 'raw_wolf_meat'
  | 'cooked_wolf_meat'
  | 'raw_bear_meat'
  | 'cooked_bear_meat'
  | 'gold_ore'
  | 'iron_ingot'
  | 'gold_ingot'
  | 'iron_pickaxe'
  | 'gold_axe'
  | 'gold_pickaxe'
  | 'gold_hoe'
  | 'leather_helmet'
  | 'leather_chestplate'
  | 'leather_leggings'
  | 'leather_boots'
  | 'iron_helmet'
  | 'iron_chestplate'
  | 'iron_leggings'
  | 'iron_boots'
  | 'gold_helmet'
  | 'gold_chestplate'
  | 'gold_leggings'
  | 'gold_boots'
  | 'cannibal_arm'
  | 'cooked_cannibal_arm'
  | 'cannibal_leg'
  | 'cooked_cannibal_leg'
  | 'cannibal_skull'
  | 'skull_club'
  | 'spirit_charm'
  | 'lightning_wand'
  | 'fire_staff'
  | 'turtle_shell';

export type ItemCategory = 'resource' | 'food' | 'water' | 'medical' | 'tool' | 'structure';

export interface ItemDef {
  id: ItemId;
  name: string;
  shortName: string;
  description: string;
  category: ItemCategory;
  maxStack: number;
  accent: string;
  effectText?: string;
  hungerRestore?: number;
  thirstRestore?: number;
  healthRestore?: number;
  hasDurability?: boolean;
  hasFuel?: boolean;
  equippable?: boolean;
}

export interface InventorySlot {
  uid: string;
  itemId: ItemId;
  qty: number;
  /** Tool durability (0..100) for axe, flint_steel, spear */
  durability?: number;
  /** Lighter gas / fuel level (0..100) */
  fuel?: number;
}

export const INVENTORY_CAPACITY = 30;
export const HOTBAR_SIZE = 5;

export const ITEM_DEFS: Record<ItemId, ItemDef> = {
  logs: {
    id: 'logs',
    name: 'Heavy Timber Logs',
    shortName: 'Logs',
    description: 'Large heavy tree trunks obtained by chopping down trees. Required for shelters, huts, houses, and major builds.',
    category: 'resource',
    maxStack: 12,
    accent: '#9b744c',
    equippable: true,
  },
  sticks: {
    id: 'sticks',
    name: 'Wooden Sticks',
    shortName: 'Sticks',
    description: 'Small fallen branches gathered from the forest floor. Used for axes, campfires, kindling, and small tools.',
    category: 'resource',
    maxStack: 30,
    accent: '#bfa074',
    equippable: true,
  },
  stone: {
    id: 'stone',
    name: 'Field Stone',
    shortName: 'Stone',
    description: 'Solid granite rocks suited for campfire rings, axe heads, and building foundations.',
    category: 'resource',
    maxStack: 20,
    accent: '#9da39a',
    equippable: true,
  },
  flint: {
    id: 'flint',
    name: 'Sharp Flint',
    shortName: 'Flint',
    description: 'Hard fractured rock capable of throwing bright sparks for flint and steel or keen spear tips.',
    category: 'resource',
    maxStack: 15,
    accent: '#78848c',
    equippable: true,
  },
  fiber: {
    id: 'fiber',
    name: 'Plant Fiber',
    shortName: 'Fiber',
    description: 'Strong woven stems gathered from bog reeds and grass for lashing tools, bowstrings, and bandages.',
    category: 'resource',
    maxStack: 20,
    accent: '#b9ba74',
    equippable: true,
  },
  iron_ore: {
    id: 'iron_ore',
    name: 'Iron Ore',
    shortName: 'Iron Ore',
    description: 'Heavy metallic ore mined only from underground cave ore veins with a pickaxe. Smelt in a Stone Furnace for Iron Ingots.',
    category: 'resource',
    maxStack: 16,
    accent: '#a38979',
    equippable: true,
  },
  feathers: {
    id: 'feathers',
    name: 'Wild Feathers',
    shortName: 'Feathers',
    description: 'Lightweight forest plumage collected from ground nests and tree tops for fletching straight arrows.',
    category: 'resource',
    maxStack: 30,
    accent: '#d8d5c9',
    equippable: true,
  },
  pine_resin: {
    id: 'pine_resin',
    name: 'Pine Resin',
    shortName: 'Resin',
    description: 'Amber sap oozing from conifer trunks and stumps. Used to bind heavy axes and brew healing salves.',
    category: 'resource',
    maxStack: 16,
    accent: '#e09a3b',
    equippable: true,
  },
  herbs: {
    id: 'herbs',
    name: 'Medicinal Herbs',
    shortName: 'Herbs',
    description: 'Aromatic green forest leaves with mild antiseptic value. Chew raw or blend with pine resin into salve.',
    category: 'food',
    maxStack: 15,
    accent: '#5ebd74',
    effectText: '+8 Hunger · +12 Health',
    hungerRestore: 8,
    healthRestore: 12,
    equippable: true,
  },
  animal_hide: {
    id: 'animal_hide',
    name: 'Animal Hide',
    shortName: 'Hide',
    description: 'Thick wilderness pelt harvested from hunted game.',
    category: 'resource',
    maxStack: 12,
    accent: '#8a6240',
    equippable: true,
  },
  bone: {
    id: 'bone',
    name: 'Heavy Bone',
    shortName: 'Bone',
    description: 'Dense bone salvaged from wilderness predators.',
    category: 'resource',
    maxStack: 15,
    accent: '#ddd9cd',
    equippable: true,
  },
  berries: {
    id: 'berries',
    name: 'Red Berries',
    shortName: 'Red Berries',
    description: 'Sweet woodland berries found along sunny clearings. Hold and use to eat.',
    category: 'food',
    maxStack: 15,
    accent: '#c93d4c',
    effectText: '+18 Hunger · +4 Health',
    hungerRestore: 18,
    healthRestore: 4,
    equippable: true,
  },
  blueberries: {
    id: 'blueberries',
    name: 'Wild Blueberries',
    shortName: 'Blueberries',
    description: 'Juicy mountain berries rich in moisture and quick energy.',
    category: 'food',
    maxStack: 15,
    accent: '#5d7ec9',
    effectText: '+14 Hunger · +14 Thirst · +3 Health',
    hungerRestore: 14,
    thirstRestore: 14,
    healthRestore: 3,
    equippable: true,
  },
  blackberries: {
    id: 'blackberries',
    name: 'Blackberries',
    shortName: 'Blackberries',
    description: 'Rich dark bramble berries thriving near rocky slopes and abandoned camps.',
    category: 'food',
    maxStack: 15,
    accent: '#7e5599',
    effectText: '+20 Hunger · +5 Health',
    hungerRestore: 20,
    healthRestore: 5,
    equippable: true,
  },
  mushrooms: {
    id: 'mushrooms',
    name: 'Forest Mushrooms',
    shortName: 'Mushrooms',
    description: 'Golden chanterelle mushrooms growing under damp pines and mossy logs.',
    category: 'food',
    maxStack: 12,
    accent: '#d6a44e',
    effectText: '+26 Hunger · +8 Health',
    hungerRestore: 26,
    healthRestore: 8,
    equippable: true,
  },
  raw_meat: {
    id: 'raw_meat',
    name: 'Raw Game Meat',
    shortName: 'Raw Meat',
    description: 'Fresh meat harvested from forest wildlife. Cook over a lit campfire for rich nourishment.',
    category: 'food',
    maxStack: 10,
    accent: '#c9524c',
    effectText: '+20 Hunger · +2 Health',
    hungerRestore: 20,
    healthRestore: 2,
    equippable: true,
  },
  cooked_meat: {
    id: 'cooked_meat',
    name: 'Roasted Meat',
    shortName: 'Cooked Meat',
    description: 'Juicy campfire-seared venison cut. Restores substantial hunger and strength.',
    category: 'food',
    maxStack: 10,
    accent: '#b8612f',
    effectText: '+58 Hunger · +18 Health',
    hungerRestore: 58,
    healthRestore: 18,
    equippable: true,
  },
  packaged_food: {
    id: 'packaged_food',
    name: 'Packaged Ration',
    shortName: 'Ration',
    description: 'Sealed airline emergency meal salvaged from the plane wreckage. High nourishment.',
    category: 'food',
    maxStack: 8,
    accent: '#d99a52',
    effectText: '+48 Hunger · +8 Health',
    hungerRestore: 48,
    healthRestore: 8,
    equippable: true,
  },
  water: {
    id: 'water',
    name: 'Water Bottle',
    shortName: 'Water',
    description: 'Clean drinking water bottle. Hold in hand and use to hydrate.',
    category: 'water',
    maxStack: 8,
    accent: '#57a4b8',
    effectText: '+40 Thirst · +4 Health',
    thirstRestore: 40,
    healthRestore: 4,
    equippable: true,
  },
  bandage: {
    id: 'bandage',
    name: 'Herbal Bandage',
    shortName: 'Bandage',
    description: 'Woven plant fiber wrap infused with crushed mushrooms to soothe wounds.',
    category: 'medical',
    maxStack: 8,
    accent: '#7dc28a',
    effectText: '+42 Health',
    healthRestore: 42,
    equippable: true,
  },
  healing_salve: {
    id: 'healing_salve',
    name: 'Resin Healing Salve',
    shortName: 'Salve',
    description: 'Potent wilderness poultice crafted from medicinal herbs and pine resin.',
    category: 'medical',
    maxStack: 6,
    accent: '#6ed47f',
    effectText: '+65 Health',
    healthRestore: 65,
    equippable: true,
  },
  medicine: {
    id: 'medicine',
    name: 'First Aid Medicine',
    shortName: 'Medicine',
    description: 'Airline emergency medical kit containing antiseptic and painkillers. Restores heavy damage.',
    category: 'medical',
    maxStack: 5,
    accent: '#e05858',
    effectText: '+70 Health',
    healthRestore: 70,
    equippable: true,
  },
  axe: {
    id: 'axe',
    name: 'Basic Axe',
    shortName: 'Axe',
    description: 'Handheld hatchet for felling trees into heavy logs and defending against wildlife. Wears down with use.',
    category: 'tool',
    maxStack: 1,
    accent: '#c7cfd1',
    effectText: 'Chop trees & defend',
    hasDurability: true,
    equippable: true,
  },
  iron_axe: {
    id: 'iron_axe',
    name: 'Iron Axe',
    shortName: 'Iron Axe',
    description: 'Reinforced iron-headed felling axe. Cuts through thick trunks in half the swings with extra durability.',
    category: 'tool',
    maxStack: 1,
    accent: '#d6dce2',
    effectText: '2× tree chop power',
    hasDurability: true,
    equippable: true,
  },
  pickaxe: {
    id: 'pickaxe',
    name: 'Stone Pickaxe',
    shortName: 'Pickaxe',
    description: 'Heavy pointed pickaxe for mining boulders and iron ore veins into stone, flint, and raw ore.',
    category: 'tool',
    maxStack: 1,
    accent: '#9ca8b0',
    effectText: 'Mine boulders & ore',
    hasDurability: true,
    equippable: true,
  },
  bow: {
    id: 'bow',
    name: 'Hunting Bow',
    shortName: 'Bow',
    description: 'Carved flexible hardwood bow strung with twisted fiber. Fires flint arrows for long-range hunting.',
    category: 'tool',
    maxStack: 1,
    accent: '#c48d56',
    effectText: 'Fires arrows',
    hasDurability: true,
    equippable: true,
  },
  arrows: {
    id: 'arrows',
    name: 'Flint Arrows',
    shortName: 'Arrows',
    description: 'Feather-fletched wooden arrows tipped with keen flint points. Consumed when firing the Hunting Bow.',
    category: 'resource',
    maxStack: 30,
    accent: '#d0bc91',
    effectText: 'Bow ammunition',
    equippable: true,
  },
  spear: {
    id: 'spear',
    name: 'Wooden Spear',
    shortName: 'Spear',
    description: 'Flint-tipped wooden spear giving longer reach against aggressive wolves and bears.',
    category: 'tool',
    maxStack: 1,
    accent: '#d8b48a',
    effectText: 'Strong defense',
    hasDurability: true,
    equippable: true,
  },
  torch: {
    id: 'torch',
    name: 'Pine Torch',
    shortName: 'Torch',
    description: 'Handheld burning torch casting warm light through dark nights and thick fog.',
    category: 'tool',
    maxStack: 3,
    accent: '#f29f4b',
    effectText: 'Portable light',
    equippable: true,
  },
  lighter: {
    id: 'lighter',
    name: 'Butane Lighter',
    shortName: 'Lighter',
    description: 'Salvaged pocket lighter with limited gas. Equip and interact with an unlit campfire to ignite it.',
    category: 'tool',
    maxStack: 1,
    accent: '#f0b84b',
    effectText: 'Ignite campfires (fuel)',
    hasFuel: true,
    equippable: true,
  },
  flint_steel: {
    id: 'flint_steel',
    name: 'Flint & Steel',
    shortName: 'Flint & Steel',
    description: 'Reliable fire striker crafted from sharp flint and stone. Starts campfires when your lighter runs dry.',
    category: 'tool',
    maxStack: 1,
    accent: '#a2b5c4',
    effectText: 'Strike sparks to ignite fires',
    hasDurability: true,
    equippable: true,
  },
  fishing_rod: {
    id: 'fishing_rod',
    name: 'Fishing Rod',
    shortName: 'Fishing Rod',
    description: 'Flexible carved timber rod with woven plant-fiber line. Cast near lakes or the sea to catch fresh fish.',
    category: 'tool',
    maxStack: 1,
    accent: '#c29b68',
    effectText: 'Cast into water to fish',
    hasDurability: true,
    equippable: true,
  },
  raw_fish: {
    id: 'raw_fish',
    name: 'Raw Fish',
    shortName: 'Raw Fish',
    description: 'Freshly caught wilderness fish. Eat raw in a pinch or cook over a lit campfire for far better nourishment.',
    category: 'food',
    maxStack: 10,
    accent: '#6da6b8',
    effectText: '+22 Hunger · +2 Health',
    hungerRestore: 22,
    healthRestore: 2,
    equippable: true,
  },
  cooked_fish: {
    id: 'cooked_fish',
    name: 'Cooked Fish',
    shortName: 'Cooked Fish',
    description: 'Flame-roasted fillet seared over glowing campfire embers. Hearty protein meal.',
    category: 'food',
    maxStack: 10,
    accent: '#d98c4a',
    effectText: '+48 Hunger · +14 Health',
    hungerRestore: 48,
    healthRestore: 14,
    equippable: true,
  },
  bone_armor: {
    id: 'bone_armor',
    name: 'Bone Armor',
    shortName: 'Bone Armor',
    description: 'Tribal ribcage & shoulder plates lashed from predator bones. Use to wear (+100 Armor, absorbs 60% damage).',
    category: 'tool',
    maxStack: 3,
    accent: '#e2ded0',
    effectText: '+100 Armor Protection',
    equippable: true,
  },
  campfire: {
    id: 'campfire',
    name: 'Campfire Kit',
    shortName: 'Campfire',
    description: 'Unlit stone-ring campfire. Place in the world, then ignite using a lighter or flint and steel.',
    category: 'structure',
    maxStack: 5,
    accent: '#e28743',
    effectText: 'Place unlit campfire',
  },
  shelter: {
    id: 'shelter',
    name: 'Wooden Shelter',
    shortName: 'Shelter',
    description: 'Weathered timber lean-to. Protects against storms and lets you rest until dawn.',
    category: 'structure',
    maxStack: 3,
    accent: '#7fb084',
    effectText: 'Place shelter',
  },
  wheat: {
    id: 'wheat',
    name: 'Wheat Bundle',
    shortName: 'Wheat',
    description: 'Golden harvested stalks from 4×4 farms. Hold in hand to make Sheep and Cows follow you, or grind into flour.',
    category: 'resource',
    maxStack: 32,
    accent: '#e2c15b',
    effectText: 'Attracts Sheep & Cows',
    equippable: true,
  },
  wheat_seeds: {
    id: 'wheat_seeds',
    name: 'Wheat Seeds',
    shortName: 'Seeds',
    description: 'Sprouting grain seeds harvested from wheat farms. Use on tilled dirt to plant a new wheat crop.',
    category: 'resource',
    maxStack: 40,
    accent: '#a99754',
    effectText: 'Plant on tilled dirt',
    equippable: true,
  },
  hoe: {
    id: 'hoe',
    name: 'Wooden Hoe',
    shortName: 'Hoe',
    description: 'Hand-carved farming hoe. Cuts 4×4 wheat farms for Wheat & Seeds and tills dirt so it is ready for planting.',
    category: 'tool',
    maxStack: 1,
    accent: '#b68e5c',
    effectText: 'Till dirt & harvest wheat',
    hasDurability: true,
    equippable: true,
  },
  iron_hoe: {
    id: 'iron_hoe',
    name: 'Iron Hoe',
    shortName: 'Iron Hoe',
    description: 'Sturdy iron-bladed hoe. Tills ground effortlessly and harvests bonus Wheat & Seeds from every crop.',
    category: 'tool',
    maxStack: 1,
    accent: '#c8d2da',
    effectText: 'Bonus wheat & seeds',
    hasDurability: true,
    equippable: true,
  },
  watering_can: {
    id: 'watering_can',
    name: 'Watering Can',
    shortName: 'Watering Can',
    description: 'Tin-riveted garden can for watering crops. Crops need water every 20 minutes to grow. Refill at water or wells.',
    category: 'tool',
    maxStack: 1,
    accent: '#63b4cf',
    effectText: 'Water crops (refillable)',
    hasFuel: true,
    equippable: true,
  },
  flour: {
    id: 'flour',
    name: 'Stone-Ground Flour',
    shortName: 'Flour',
    description: 'Soft golden flour milled from harvested wheat bundles. Essential for baking bread and pies.',
    category: 'food',
    maxStack: 20,
    accent: '#efe6cc',
    effectText: '+6 Hunger · Baking base',
    hungerRestore: 6,
    equippable: true,
  },
  bread: {
    id: 'bread',
    name: 'Fresh Farmhouse Bread',
    shortName: 'Bread',
    description: 'Warm crusty loaf baked from stone-ground flour. Filling and comforting trail food.',
    category: 'food',
    maxStack: 10,
    accent: '#cf934b',
    effectText: '+42 Hunger · +12 Health',
    hungerRestore: 42,
    healthRestore: 12,
    equippable: true,
  },
  milk_bucket: {
    id: 'milk_bucket',
    name: 'Fresh Milk Bucket',
    shortName: 'Milk',
    description: 'Wooden pail of rich milk gathered from a friendly cow. Drink for hydration and strength or churn into cheese.',
    category: 'water',
    maxStack: 6,
    accent: '#f0efe8',
    effectText: '+30 Thirst · +18 Hunger · +10 Health',
    thirstRestore: 30,
    hungerRestore: 18,
    healthRestore: 10,
    equippable: true,
  },
  cheese: {
    id: 'cheese',
    name: 'Farmhouse Cheese',
    shortName: 'Cheese',
    description: 'Aged golden wheel pressed from fresh cow milk. Long-lasting nourishment for long treks.',
    category: 'food',
    maxStack: 12,
    accent: '#ecc54a',
    effectText: '+40 Hunger · +16 Health',
    hungerRestore: 40,
    healthRestore: 16,
    equippable: true,
  },
  butter: {
    id: 'butter',
    name: 'Churned Butter',
    shortName: 'Butter',
    description: 'Rich cream butter churned from milk. Eat for quick calories or bake into pies.',
    category: 'food',
    maxStack: 12,
    accent: '#f5dc82',
    effectText: '+22 Hunger · +6 Health',
    hungerRestore: 22,
    healthRestore: 6,
    equippable: true,
  },
  wool: {
    id: 'wool',
    name: 'Soft Sheep Wool',
    shortName: 'Wool',
    description: 'Warm fluffy fleece gathered gently from sheep. Weave into sturdy cloth and winter gear.',
    category: 'resource',
    maxStack: 24,
    accent: '#eceae1',
    equippable: true,
  },
  cloth: {
    id: 'cloth',
    name: 'Woven Cloth',
    shortName: 'Cloth',
    description: 'Tightly spun fabric made from sheep wool and plant fiber. Used for coats and shelter repairs.',
    category: 'resource',
    maxStack: 16,
    accent: '#d9cbb4',
    equippable: true,
  },
  warm_coat: {
    id: 'warm_coat',
    name: 'Woolen Coat',
    shortName: 'Wool Coat',
    description: 'Thick stitched fleece coat that shields against cold rainstorms and adds +45 Armor.',
    category: 'tool',
    maxStack: 2,
    accent: '#8c6952',
    effectText: '+45 Armor & Warmth',
    equippable: true,
  },
  raw_beef: {
    id: 'raw_beef',
    name: 'Raw Beef',
    shortName: 'Raw Beef',
    description: 'Prime cut of beef. Cook over a lit campfire for a hearty steak.',
    category: 'food',
    maxStack: 10,
    accent: '#b83c3c',
    effectText: '+22 Hunger · +2 Health',
    hungerRestore: 22,
    healthRestore: 2,
    equippable: true,
  },
  cooked_beef: {
    id: 'cooked_beef',
    name: 'Seared Steak',
    shortName: 'Steak',
    description: 'Sizzling campfire steak packed with strength and comfort.',
    category: 'food',
    maxStack: 10,
    accent: '#914624',
    effectText: '+65 Hunger · +22 Health',
    hungerRestore: 65,
    healthRestore: 22,
    equippable: true,
  },
  raw_mutton: {
    id: 'raw_mutton',
    name: 'Raw Mutton',
    shortName: 'Raw Mutton',
    description: 'Tender lamb cut. Sear over glowing campfire embers for best nutrition.',
    category: 'food',
    maxStack: 10,
    accent: '#c76158',
    effectText: '+19 Hunger · +2 Health',
    hungerRestore: 19,
    healthRestore: 2,
    equippable: true,
  },
  cooked_mutton: {
    id: 'cooked_mutton',
    name: 'Roast Mutton',
    shortName: 'Roast Mutton',
    description: 'Savory roasted mutton shoulder. Excellent recovery meal.',
    category: 'food',
    maxStack: 10,
    accent: '#a9552d',
    effectText: '+54 Hunger · +18 Health',
    hungerRestore: 54,
    healthRestore: 18,
    equippable: true,
  },
  apple: {
    id: 'apple',
    name: 'Orchard Apple',
    shortName: 'Apple',
    description: 'Crisp sweet apple found around homestead orchards and clearings.',
    category: 'food',
    maxStack: 16,
    accent: '#d6453a',
    effectText: '+18 Hunger · +12 Thirst · +5 Health',
    hungerRestore: 18,
    thirstRestore: 12,
    healthRestore: 5,
    equippable: true,
  },
  apple_pie: {
    id: 'apple_pie',
    name: 'Baked Apple Pie',
    shortName: 'Apple Pie',
    description: 'Golden lattice-crust pie crafted from apples, flour, and butter.',
    category: 'food',
    maxStack: 6,
    accent: '#d69745',
    effectText: '+70 Hunger · +25 Health',
    hungerRestore: 70,
    healthRestore: 25,
    equippable: true,
  },
  soup_stew: {
    id: 'soup_stew',
    name: 'Hearty Farm Stew',
    shortName: 'Farm Stew',
    description: 'Steaming wooden bowl of meat, mushrooms, herbs, and clean water.',
    category: 'food',
    maxStack: 6,
    accent: '#d97a38',
    effectText: '+52 Hunger · +35 Thirst · +28 Health',
    hungerRestore: 52,
    thirstRestore: 35,
    healthRestore: 28,
    equippable: true,
  },
  rope: {
    id: 'rope',
    name: 'Braided Rope',
    shortName: 'Rope',
    description: 'Strong twisted cord spun from plant fiber. Used in sturdy builds and tools.',
    category: 'resource',
    maxStack: 20,
    accent: '#c2a673',
    equippable: true,
  },
  compass: {
    id: 'compass',
    name: 'Brass Compass',
    shortName: 'Compass',
    description: 'Working wilderness compass. Use to locate the nearest 4×4 Wheat Farm, Crash Site, and Lake.',
    category: 'tool',
    maxStack: 1,
    accent: '#e0b85a',
    effectText: 'Locate nearby landmarks',
    equippable: true,
  },
  spyglass: {
    id: 'spyglass',
    name: 'Scout Spyglass',
    shortName: 'Spyglass',
    description: 'Telescoping brass lens. Use while held to zoom in and scout distant farms and herds.',
    category: 'tool',
    maxStack: 1,
    accent: '#d0ab62',
    effectText: 'Toggle long-range zoom',
    equippable: true,
  },
  hay_bale: {
    id: 'hay_bale',
    name: 'Hay Bale',
    shortName: 'Hay Bale',
    description: 'Bound golden bundle of dried wheat. Hold to attract livestock or use to build animal shelters.',
    category: 'resource',
    maxStack: 16,
    accent: '#dab954',
    effectText: 'Attracts Sheep & Cows',
    equippable: true,
  },
  raw_venison: {
    id: 'raw_venison',
    name: 'Raw Venison',
    shortName: 'Raw Venison',
    description: 'Lean red deer haunch. Cook over a campfire or furnace for tender roast venison.',
    category: 'food',
    maxStack: 10,
    accent: '#a9383d',
    effectText: '+20 Hunger · +2 Health',
    hungerRestore: 20,
    healthRestore: 2,
    equippable: true,
  },
  cooked_venison: {
    id: 'cooked_venison',
    name: 'Roast Venison',
    shortName: 'Venison',
    description: 'Herb-seared woodland venison steak. Rich protein for long forest expeditions.',
    category: 'food',
    maxStack: 10,
    accent: '#7c3f26',
    effectText: '+58 Hunger · +20 Health',
    hungerRestore: 58,
    healthRestore: 20,
    equippable: true,
  },
  raw_rabbit: {
    id: 'raw_rabbit',
    name: 'Raw Rabbit',
    shortName: 'Raw Rabbit',
    description: 'Light game cut from a wild forest rabbit. Best roasted beside a warm campfire.',
    category: 'food',
    maxStack: 12,
    accent: '#d98d84',
    effectText: '+14 Hunger · +1 Health',
    hungerRestore: 14,
    healthRestore: 1,
    equippable: true,
  },
  cooked_rabbit: {
    id: 'cooked_rabbit',
    name: 'Roasted Rabbit',
    shortName: 'Roast Rabbit',
    description: 'Crisp campfire-roasted rabbit. Easy on the stomach and quick to eat.',
    category: 'food',
    maxStack: 12,
    accent: '#b87242',
    effectText: '+42 Hunger · +14 Health',
    hungerRestore: 42,
    healthRestore: 14,
    equippable: true,
  },
  raw_wolf_meat: {
    id: 'raw_wolf_meat',
    name: 'Raw Wolf Meat',
    shortName: 'Wolf Meat',
    description: 'Tough dark game meat from a timber wolf. Thoroughly sear on a campfire or furnace before eating.',
    category: 'food',
    maxStack: 10,
    accent: '#8a2b34',
    effectText: '+16 Hunger · -2 Health',
    hungerRestore: 16,
    healthRestore: -2,
    equippable: true,
  },
  cooked_wolf_meat: {
    id: 'cooked_wolf_meat',
    name: 'Grilled Wolf Steak',
    shortName: 'Wolf Steak',
    description: 'Smoky flame-charred wolf cut. Hearty predator protein once cooked properly.',
    category: 'food',
    maxStack: 10,
    accent: '#633022',
    effectText: '+50 Hunger · +15 Health',
    hungerRestore: 50,
    healthRestore: 15,
    equippable: true,
  },
  raw_bear_meat: {
    id: 'raw_bear_meat',
    name: 'Raw Bear Meat',
    shortName: 'Bear Meat',
    description: 'Heavy marbled slab of grizzly bear meat. Cook thoroughly for a massive camp feast.',
    category: 'food',
    maxStack: 8,
    accent: '#782226',
    effectText: '+28 Hunger · +3 Health',
    hungerRestore: 28,
    healthRestore: 3,
    equippable: true,
  },
  cooked_bear_meat: {
    id: 'cooked_bear_meat',
    name: 'Glazed Bear Roast',
    shortName: 'Bear Roast',
    description: 'Rich slow-roasted bear flank. Restores huge stamina, hunger, and vitality.',
    category: 'food',
    maxStack: 8,
    accent: '#592818',
    effectText: '+80 Hunger · +28 Health',
    hungerRestore: 80,
    healthRestore: 28,
    equippable: true,
  },
  gold_ore: {
    id: 'gold_ore',
    name: 'Gold Ore',
    shortName: 'Gold Ore',
    description: 'Gleaming gold-veined stone mined deep inside underground caves. Smelt in a Stone Furnace into Gold Ingots.',
    category: 'resource',
    maxStack: 16,
    accent: '#e2b63b',
    equippable: true,
  },
  iron_ingot: {
    id: 'iron_ingot',
    name: 'Iron Ingot',
    shortName: 'Iron Ingot',
    description: 'Smelted forged iron bar from cave Iron Ore. Crafts Iron tools and Iron armor.',
    category: 'resource',
    maxStack: 20,
    accent: '#b4bec8',
    equippable: true,
  },
  gold_ingot: {
    id: 'gold_ingot',
    name: 'Gold Ingot',
    shortName: 'Gold Ingot',
    description: 'Pure smelted gold bar from deep cave veins. Crafts Golden tools, Golden armor, and mystic charms.',
    category: 'resource',
    maxStack: 20,
    accent: '#f0c441',
    equippable: true,
  },
  iron_pickaxe: {
    id: 'iron_pickaxe',
    name: 'Iron Pickaxe',
    shortName: 'Iron Pickaxe',
    description: 'Tempered iron mining pick that splits cave boulders and gold veins twice as fast.',
    category: 'tool',
    maxStack: 1,
    accent: '#b0bcc7',
    effectText: '2× Mining Speed · High Durability',
    hasDurability: true,
    equippable: true,
  },
  gold_axe: {
    id: 'gold_axe',
    name: 'Golden Axe',
    shortName: 'Gold Axe',
    description: 'Gleaming masterwork axe forged from pure cave gold. Fells trees swiftly with huge durability.',
    category: 'tool',
    maxStack: 1,
    accent: '#f0c441',
    effectText: '3× Chop Speed · Very High Durability',
    hasDurability: true,
    equippable: true,
  },
  gold_pickaxe: {
    id: 'gold_pickaxe',
    name: 'Golden Pickaxe',
    shortName: 'Gold Pickaxe',
    description: 'Radiant golden mining pick yielding extra ore and tearing through deep cave rock.',
    category: 'tool',
    maxStack: 1,
    accent: '#f0c441',
    effectText: '3× Mining Speed · Bonus Ore',
    hasDurability: true,
    equippable: true,
  },
  gold_hoe: {
    id: 'gold_hoe',
    name: 'Golden Hoe',
    shortName: 'Gold Hoe',
    description: 'Gilded farming hoe yielding massive harvests of wheat and seeds on every swing.',
    category: 'tool',
    maxStack: 1,
    accent: '#f0c441',
    effectText: '+2 Bonus Wheat & Seeds',
    hasDurability: true,
    equippable: true,
  },
  leather_helmet: {
    id: 'leather_helmet',
    name: 'Leather Cap',
    shortName: 'Leather Cap',
    description: 'Stitched hide headgear offering light protection. Equip in Helmet slot.',
    category: 'tool',
    maxStack: 1,
    accent: '#8c5e3a',
    effectText: '+10 Armor (Head)',
    hasDurability: true,
    equippable: true,
  },
  leather_chestplate: {
    id: 'leather_chestplate',
    name: 'Leather Tunic',
    shortName: 'Leather Tunic',
    description: 'Supple cured hide chest armor. Equip in Chest slot.',
    category: 'tool',
    maxStack: 1,
    accent: '#8c5e3a',
    effectText: '+18 Armor (Chest)',
    hasDurability: true,
    equippable: true,
  },
  leather_leggings: {
    id: 'leather_leggings',
    name: 'Leather Pants',
    shortName: 'Leather Pants',
    description: 'Reinforced hide trousers protecting against bites and scrapes. Equip in Legs slot.',
    category: 'tool',
    maxStack: 1,
    accent: '#8c5e3a',
    effectText: '+14 Armor (Legs)',
    hasDurability: true,
    equippable: true,
  },
  leather_boots: {
    id: 'leather_boots',
    name: 'Leather Boots',
    shortName: 'Leather Boots',
    description: 'Rugged woodland boots laced with rope. Equip in Boots slot.',
    category: 'tool',
    maxStack: 1,
    accent: '#8c5e3a',
    effectText: '+8 Armor (Feet)',
    hasDurability: true,
    equippable: true,
  },
  iron_helmet: {
    id: 'iron_helmet',
    name: 'Iron Helmet',
    shortName: 'Iron Helmet',
    description: 'Forged iron helm built to deflect predator claws and cave strikes. Equip in Helmet slot.',
    category: 'tool',
    maxStack: 1,
    accent: '#a9b4bf',
    effectText: '+16 Armor (Head)',
    hasDurability: true,
    equippable: true,
  },
  iron_chestplate: {
    id: 'iron_chestplate',
    name: 'Iron Chestplate',
    shortName: 'Iron Chest',
    description: 'Heavy forged steel cuirass absorbing major combat damage. Equip in Chest slot.',
    category: 'tool',
    maxStack: 1,
    accent: '#a9b4bf',
    effectText: '+30 Armor (Chest)',
    hasDurability: true,
    equippable: true,
  },
  iron_leggings: {
    id: 'iron_leggings',
    name: 'Iron Leggings',
    shortName: 'Iron Pants',
    description: 'Articulated iron greaves for deep cave expeditions. Equip in Legs slot.',
    category: 'tool',
    maxStack: 1,
    accent: '#a9b4bf',
    effectText: '+22 Armor (Legs)',
    hasDurability: true,
    equippable: true,
  },
  iron_boots: {
    id: 'iron_boots',
    name: 'Iron Boots',
    shortName: 'Iron Boots',
    description: 'Iron-plated boots forged for hazardous caverns. Equip in Boots slot.',
    category: 'tool',
    maxStack: 1,
    accent: '#a9b4bf',
    effectText: '+14 Armor (Feet)',
    hasDurability: true,
    equippable: true,
  },
  gold_helmet: {
    id: 'gold_helmet',
    name: 'Golden Helmet',
    shortName: 'Gold Helmet',
    description: 'Radiant gilded helm favored against the underground Storm Oracle. Equip in Helmet slot.',
    category: 'tool',
    maxStack: 1,
    accent: '#f0c441',
    effectText: '+20 Armor (Head)',
    hasDurability: true,
    equippable: true,
  },
  gold_chestplate: {
    id: 'gold_chestplate',
    name: 'Golden Chestplate',
    shortName: 'Gold Chest',
    description: 'Regal golden breastplate pulsing with storm resistance. Equip in Chest slot.',
    category: 'tool',
    maxStack: 1,
    accent: '#f0c441',
    effectText: '+36 Armor (Chest)',
    hasDurability: true,
    equippable: true,
  },
  gold_leggings: {
    id: 'gold_leggings',
    name: 'Golden Leggings',
    shortName: 'Gold Pants',
    description: 'Heavy gilded leg armor shielding from lightning and cave ambushes. Equip in Legs slot.',
    category: 'tool',
    maxStack: 1,
    accent: '#f0c441',
    effectText: '+28 Armor (Legs)',
    hasDurability: true,
    equippable: true,
  },
  gold_boots: {
    id: 'gold_boots',
    name: 'Golden Boots',
    shortName: 'Gold Boots',
    description: 'Ceremonial golden sabatons forged in cave fire. Equip in Boots slot.',
    category: 'tool',
    maxStack: 1,
    accent: '#f0c441',
    effectText: '+16 Armor (Feet)',
    hasDurability: true,
    equippable: true,
  },
  cannibal_arm: {
    id: 'cannibal_arm',
    name: 'Cannibal Arm',
    shortName: 'Arm',
    description: 'Grim trophy dropped by a cave cannibal. Cook over a campfire or use to craft a Skull Club.',
    category: 'food',
    maxStack: 8,
    accent: '#c7a495',
    effectText: '+12 Hunger · -4 Health (cook first)',
    hungerRestore: 12,
    healthRestore: -4,
    equippable: true,
  },
  cooked_cannibal_arm: {
    id: 'cooked_cannibal_arm',
    name: 'Charred Arm',
    shortName: 'Charred Arm',
    description: 'Smoky roasted cavern meat. Restores 36 Hunger and 8 Health.',
    category: 'food',
    maxStack: 8,
    accent: '#7a4736',
    effectText: '+36 Hunger · +8 Health',
    hungerRestore: 36,
    healthRestore: 8,
    equippable: true,
  },
  cannibal_leg: {
    id: 'cannibal_leg',
    name: 'Cannibal Leg',
    shortName: 'Leg',
    description: 'Heavy limb dropped by a mystic cave cannibal. Cook thoroughly over fire for sustenance.',
    category: 'food',
    maxStack: 8,
    accent: '#ba9789',
    effectText: '+18 Hunger · -4 Health (cook first)',
    hungerRestore: 18,
    healthRestore: -4,
    equippable: true,
  },
  cooked_cannibal_leg: {
    id: 'cooked_cannibal_leg',
    name: 'Roasted Leg',
    shortName: 'Roasted Leg',
    description: 'Hearty campfire-cooked limb. Restores 50 Hunger and 12 Health.',
    category: 'food',
    maxStack: 8,
    accent: '#6b3a2b',
    effectText: '+50 Hunger · +12 Health',
    hungerRestore: 50,
    healthRestore: 12,
    equippable: true,
  },
  cannibal_skull: {
    id: 'cannibal_skull',
    name: 'Mystic Skull',
    shortName: 'Skull',
    description: 'Bleached engraved skull from a cave cannibal. Craft into a Skull Club or Spirit Charm.',
    category: 'resource',
    maxStack: 10,
    accent: '#ebe5d5',
    equippable: true,
  },
  skull_club: {
    id: 'skull_club',
    name: 'Skull Club',
    shortName: 'Skull Club',
    description: 'Brutal bone-crowned mace lashed with rope. Deals massive melee damage to cannibals and wildlife.',
    category: 'tool',
    maxStack: 1,
    accent: '#e0d9c5',
    effectText: 'High Melee Damage',
    hasDurability: true,
    equippable: true,
  },
  spirit_charm: {
    id: 'spirit_charm',
    name: 'Spirit Charm',
    shortName: 'Spirit Charm',
    description: 'Golden skull talisman. Use to restore +45 Health & +40 Stamina, or keep in bag for +35% Lightning Wand damage.',
    category: 'medical',
    maxStack: 3,
    accent: '#78e6ff',
    effectText: '+45 Health · +35% Wand Power',
    healthRestore: 45,
    equippable: true,
  },
  lightning_wand: {
    id: 'lightning_wand',
    name: 'Mythical Lightning Staff',
    shortName: 'Lightning Staff',
    description: 'Ancient storm relic torn from the Deer God Wendigo. Aim and fire [LMB/F] to shoot crackling bolts of lightning.',
    category: 'tool',
    maxStack: 1,
    accent: '#5ce1ff',
    effectText: 'Fires Lightning Bolts · Infinite',
    equippable: true,
  },
  fire_staff: {
    id: 'fire_staff',
    name: 'Staff of Fire',
    shortName: 'Fire Staff',
    description: 'Blazing magma relic claimed from Amarok the Wolf God. Aim and fire [LMB/F] to launch explosive fireballs.',
    category: 'tool',
    maxStack: 1,
    accent: '#ff6a2b',
    effectText: 'Fires Blazing Fireballs · Infinite',
    equippable: true,
  },
  turtle_shell: {
    id: 'turtle_shell',
    name: 'Turtle Shell',
    shortName: 'Turtle Shell',
    description: 'Sturdy domed shell dropped by coastal turtles along the sea shore. Combine with Logs in Builds to craft a Rain Collector.',
    category: 'resource',
    maxStack: 6,
    accent: '#5b8a4e',
    effectText: 'Used for Rain Collector',
    equippable: true,
  },
};

export type MapMarkerCategory = 'house' | 'cave' | 'water' | 'danger' | 'loot';

export interface MapMarker {
  id: string;
  x: number;
  z: number;
  label: string;
  category: MapMarkerCategory;
  createdAt: number;
}

export type ArmorSlotId = 'head' | 'chest' | 'legs' | 'feet';

export interface ArmorDef {
  slot: ArmorSlotId;
  material: 'leather' | 'bone' | 'cloth' | 'iron' | 'gold';
  defense: number;
  colorHex: string;
  trimHex: string;
}

export const ARMOR_DEFS: Partial<Record<ItemId, ArmorDef>> = {
  leather_helmet: { slot: 'head', material: 'leather', defense: 10, colorHex: '#8a5b36', trimHex: '#52341c' },
  leather_chestplate: { slot: 'chest', material: 'leather', defense: 18, colorHex: '#8a5b36', trimHex: '#52341c' },
  leather_leggings: { slot: 'legs', material: 'leather', defense: 14, colorHex: '#8a5b36', trimHex: '#52341c' },
  leather_boots: { slot: 'feet', material: 'leather', defense: 8, colorHex: '#8a5b36', trimHex: '#52341c' },
  bone_armor: { slot: 'chest', material: 'bone', defense: 26, colorHex: '#e3dfd3', trimHex: '#9d9685' },
  warm_coat: { slot: 'chest', material: 'cloth', defense: 20, colorHex: '#536e7a', trimHex: '#d9d5c9' },
  iron_helmet: { slot: 'head', material: 'iron', defense: 16, colorHex: '#a5b0ba', trimHex: '#606d7a' },
  iron_chestplate: { slot: 'chest', material: 'iron', defense: 30, colorHex: '#a5b0ba', trimHex: '#606d7a' },
  iron_leggings: { slot: 'legs', material: 'iron', defense: 22, colorHex: '#a5b0ba', trimHex: '#606d7a' },
  iron_boots: { slot: 'feet', material: 'iron', defense: 14, colorHex: '#a5b0ba', trimHex: '#606d7a' },
  gold_helmet: { slot: 'head', material: 'gold', defense: 20, colorHex: '#ecc041', trimHex: '#a87d14' },
  gold_chestplate: { slot: 'chest', material: 'gold', defense: 36, colorHex: '#ecc041', trimHex: '#a87d14' },
  gold_leggings: { slot: 'legs', material: 'gold', defense: 28, colorHex: '#ecc041', trimHex: '#a87d14' },
  gold_boots: { slot: 'feet', material: 'gold', defense: 16, colorHex: '#ecc041', trimHex: '#a87d14' },
};

export type EquippedArmorState = Record<ArmorSlotId, InventorySlot | null>;

export function createEmptyArmorState(): EquippedArmorState {
  return { head: null, chest: null, legs: null, feet: null };
}

export function computeArmorDefense(armor: EquippedArmorState): number {
  let total = 0;
  for (const slot of ['head', 'chest', 'legs', 'feet'] as ArmorSlotId[]) {
    const item = armor[slot];
    if (!item) continue;
    if ((item.durability ?? 100) <= 0) continue;
    const def = ARMOR_DEFS[item.itemId];
    if (def) total += def.defense;
  }
  return Math.min(100, total);
}

export interface CookableDef {
  rawItemId: ItemId;
  cookedItemId: ItemId;
  label: string;
  effectText: string;
  station: 'campfire' | 'furnace';
}

export const COOKABLE_ITEMS: CookableDef[] = [
  { rawItemId: 'raw_meat', cookedItemId: 'cooked_meat', label: 'Cooked Meat', effectText: '+65 Hunger · +20 HP', station: 'campfire' },
  { rawItemId: 'raw_fish', cookedItemId: 'cooked_fish', label: 'Cooked Fish', effectText: '+42 Hunger · +14 HP', station: 'campfire' },
  { rawItemId: 'raw_beef', cookedItemId: 'cooked_beef', label: 'Seared Steak', effectText: '+65 Hunger · +22 HP', station: 'campfire' },
  { rawItemId: 'raw_mutton', cookedItemId: 'cooked_mutton', label: 'Roast Mutton', effectText: '+54 Hunger · +18 HP', station: 'campfire' },
  { rawItemId: 'raw_venison', cookedItemId: 'cooked_venison', label: 'Roast Venison', effectText: '+58 Hunger · +20 HP', station: 'campfire' },
  { rawItemId: 'raw_rabbit', cookedItemId: 'cooked_rabbit', label: 'Roasted Rabbit', effectText: '+42 Hunger · +14 HP', station: 'campfire' },
  { rawItemId: 'raw_wolf_meat', cookedItemId: 'cooked_wolf_meat', label: 'Grilled Wolf Steak', effectText: '+50 Hunger · +15 HP', station: 'campfire' },
  { rawItemId: 'raw_bear_meat', cookedItemId: 'cooked_bear_meat', label: 'Glazed Bear Roast', effectText: '+80 Hunger · +28 HP', station: 'campfire' },
  { rawItemId: 'cannibal_arm', cookedItemId: 'cooked_cannibal_arm', label: 'Charred Arm', effectText: '+36 Hunger · +8 HP', station: 'campfire' },
  { rawItemId: 'cannibal_leg', cookedItemId: 'cooked_cannibal_leg', label: 'Roasted Leg', effectText: '+50 Hunger · +12 HP', station: 'campfire' },
  { rawItemId: 'iron_ore', cookedItemId: 'iron_ingot', label: 'Smelt Iron Ingot', effectText: 'Crafts Iron Tools & Armor', station: 'furnace' },
  { rawItemId: 'gold_ore', cookedItemId: 'gold_ingot', label: 'Smelt Gold Ingot', effectText: 'Crafts Gold Tools & Armor', station: 'furnace' },
];

export type EquippedTool =
  | null
  | 'axe'
  | 'iron_axe'
  | 'pickaxe'
  | 'bow'
  | 'arrows'
  | 'spear'
  | 'torch'
  | 'lighter'
  | 'flint_steel'
  | 'fishing_rod'
  | 'raw_fish'
  | 'cooked_fish'
  | 'raw_meat'
  | 'cooked_meat'
  | 'berries'
  | 'blueberries'
  | 'blackberries'
  | 'mushrooms'
  | 'herbs'
  | 'packaged_food'
  | 'water'
  | 'bandage'
  | 'healing_salve'
  | 'medicine'
  | 'logs'
  | 'sticks'
  | 'stone'
  | 'flint'
  | 'fiber'
  | 'iron_ore'
  | 'feathers'
  | 'pine_resin'
  | 'animal_hide'
  | 'bone'
  | 'bone_armor'
  | 'wheat'
  | 'wheat_seeds'
  | 'hoe'
  | 'iron_hoe'
  | 'watering_can'
  | 'flour'
  | 'bread'
  | 'milk_bucket'
  | 'cheese'
  | 'butter'
  | 'wool'
  | 'cloth'
  | 'warm_coat'
  | 'raw_beef'
  | 'cooked_beef'
  | 'raw_mutton'
  | 'cooked_mutton'
  | 'apple'
  | 'apple_pie'
  | 'soup_stew'
  | 'rope'
  | 'compass'
  | 'spyglass'
  | 'hay_bale'
  | 'raw_venison'
  | 'cooked_venison'
  | 'raw_rabbit'
  | 'cooked_rabbit'
  | 'raw_wolf_meat'
  | 'cooked_wolf_meat'
  | 'raw_bear_meat'
  | 'cooked_bear_meat'
  | 'gold_ore'
  | 'iron_ingot'
  | 'gold_ingot'
  | 'iron_pickaxe'
  | 'gold_axe'
  | 'gold_pickaxe'
  | 'gold_hoe'
  | 'leather_helmet'
  | 'leather_chestplate'
  | 'leather_leggings'
  | 'leather_boots'
  | 'iron_helmet'
  | 'iron_chestplate'
  | 'iron_leggings'
  | 'iron_boots'
  | 'gold_helmet'
  | 'gold_chestplate'
  | 'gold_leggings'
  | 'gold_boots'
  | 'cannibal_arm'
  | 'cooked_cannibal_arm'
  | 'cannibal_leg'
  | 'cooked_cannibal_leg'
  | 'cannibal_skull'
  | 'skull_club'
  | 'spirit_charm'
  | 'lightning_wand'
  | 'fire_staff'
  | 'turtle_shell';

export type StructureType =
  | 'campfire'
  | 'shelter'
  | 'bed'
  | 'storage_box'
  | 'wooden_hut'
  | 'small_house'
  | 'large_house'
  | 'watchtower'
  | 'wooden_fence'
  | 'wooden_gate'
  | 'storage_rack'
  | 'workbench'
  | 'dock'
  | 'boat'
  | 'tree_shed'
  | 'log_cabin'
  | 'stone_house'
  | 'two_story_house'
  | 'barn'
  | 'windmill'
  | 'silo'
  | 'greenhouse'
  | 'farm_shed'
  | 'chicken_coop'
  | 'animal_pen'
  | 'watering_well'
  | 'rain_collector'
  | 'hay_bale_stack'
  | 'scarecrow'
  | 'wooden_bridge'
  | 'campfire_grill'
  | 'lantern_post'
  | 'wooden_table'
  | 'market_stall'
  | 'wall_piece'
  | 'door_frame'
  | 'door_piece'
  | 'window_frame'
  | 'floor_piece'
  | 'roof_piece'
  | 'stairs_piece'
  | 'fence_gate'
  | 'torch_stand'
  | 'furnace';

export type BlueprintCategory = 'survival' | 'buildings' | 'modular' | 'farming' | 'other';

export interface BlueprintCost {
  itemId: ItemId;
  qty: number;
}

export interface BlueprintDef {
  id: StructureType;
  name: string;
  category: BlueprintCategory;
  description: string;
  costs: BlueprintCost[];
  canRest?: boolean;
  isFire?: boolean;
  isWorkbench?: boolean;
  minClearance: number;
  placeDist: number;
}

export const BLUEPRINTS: BlueprintDef[] = [
  // SURVIVAL
  {
    id: 'campfire',
    name: 'Basic Campfire',
    category: 'survival',
    description: 'Stone-ring fire pit built unlit. Ignite with a Lighter or Flint & Steel and refuel with sticks or logs.',
    costs: [
      { itemId: 'sticks', qty: 8 },
      { itemId: 'stone', qty: 6 },
    ],
    isFire: true,
    minClearance: 1.15,
    placeDist: 3.6,
  },
  {
    id: 'shelter',
    name: 'Small Shelter',
    category: 'survival',
    description: 'Sturdy timber lean-to protecting against storms and letting you sleep until dawn.',
    costs: [
      { itemId: 'logs', qty: 10 },
      { itemId: 'sticks', qty: 5 },
      { itemId: 'fiber', qty: 3 },
    ],
    canRest: true,
    minClearance: 2.3,
    placeDist: 5.5,
  },
  {
    id: 'bed',
    name: 'Sleeping Bed',
    category: 'survival',
    description: 'Elevated wooden frame padded with plant fiber. Lets you rest until morning and recover health.',
    costs: [
      { itemId: 'sticks', qty: 6 },
      { itemId: 'fiber', qty: 4 },
    ],
    canRest: true,
    minClearance: 1.35,
    placeDist: 3.8,
  },
  {
    id: 'storage_box',
    name: 'Storage Box',
    category: 'survival',
    description: 'Reinforced timber chest for marking and organizing your camp outpost.',
    costs: [
      { itemId: 'logs', qty: 3 },
      { itemId: 'sticks', qty: 4 },
      { itemId: 'fiber', qty: 2 },
    ],
    minClearance: 1.1,
    placeDist: 3.6,
  },
  // BUILDINGS — 4 primary house tiers ordered Smallest → Biggest (built with Logs + Rope!)
  {
    id: 'wooden_hut',
    name: '1. Small Hut (Smallest)',
    category: 'buildings',
    description: 'Compact starter log hut. Place torches, campfire, furnace, and bed inside.',
    costs: [
      { itemId: 'logs', qty: 12 },
      { itemId: 'rope', qty: 3 },
    ],
    canRest: true,
    minClearance: 2.8,
    placeDist: 6.4,
  },
  {
    id: 'log_cabin',
    name: '2. Log Cabin (Small)',
    category: 'buildings',
    description: 'Notched pine cabin with chimney and warm room for torches, campfire, furnace, and bed.',
    costs: [
      { itemId: 'logs', qty: 20 },
      { itemId: 'rope', qty: 5 },
      { itemId: 'stone', qty: 6 },
    ],
    canRest: true,
    minClearance: 3.4,
    placeDist: 7.4,
  },
  {
    id: 'stone_house',
    name: '3. Homestead House (Medium)',
    category: 'buildings',
    description: 'Solid timber-and-stone family house with spacious interior for furniture, furnace, and bed.',
    costs: [
      { itemId: 'logs', qty: 28 },
      { itemId: 'rope', qty: 8 },
      { itemId: 'stone', qty: 14 },
    ],
    canRest: true,
    minClearance: 3.8,
    placeDist: 7.8,
  },
  {
    id: 'two_story_house',
    name: '4. Two-Story Manor (Biggest)',
    category: 'buildings',
    description: 'Grand two-story lodge with balcony and generous room for torches, campfire, furnace, and bed.',
    costs: [
      { itemId: 'logs', qty: 40 },
      { itemId: 'rope', qty: 12 },
      { itemId: 'stone', qty: 16 },
    ],
    canRest: true,
    minClearance: 4.5,
    placeDist: 8.8,
  },
  {
    id: 'small_house',
    name: 'Classic Cabin',
    category: 'buildings',
    description: 'Cozy pitched-roof house built from felled logs and braided rope. Sleep & store inside.',
    costs: [
      { itemId: 'logs', qty: 22 },
      { itemId: 'rope', qty: 6 },
    ],
    canRest: true,
    minClearance: 3.5,
    placeDist: 7.4,
  },
  {
    id: 'large_house',
    name: 'Wilderness Lodge',
    category: 'buildings',
    description: 'Spacious covered-porch lodge built with heavy logs and braided rope.',
    costs: [
      { itemId: 'logs', qty: 34 },
      { itemId: 'rope', qty: 10 },
    ],
    canRest: true,
    minClearance: 4.5,
    placeDist: 8.6,
  },
  {
    id: 'watchtower',
    name: 'Watchtower',
    category: 'buildings',
    description: 'Tall timber lookout frame with railing platform overlooking the valley and treeline.',
    costs: [
      { itemId: 'logs', qty: 18 },
      { itemId: 'sticks', qty: 14 },
      { itemId: 'fiber', qty: 5 },
    ],
    minClearance: 2.8,
    placeDist: 6.8,
  },
  // OTHER
  {
    id: 'wooden_fence',
    name: 'Wooden Fence',
    category: 'other',
    description: 'Heavy defensive log palisade segment for enclosing your campsite perimeter.',
    costs: [
      { itemId: 'logs', qty: 4 },
      { itemId: 'sticks', qty: 6 },
    ],
    minClearance: 1.5,
    placeDist: 4.2,
  },
  {
    id: 'wooden_gate',
    name: 'Wooden Gate',
    category: 'other',
    description: 'Twin-post timber archway entrance connecting fence walls around camp.',
    costs: [
      { itemId: 'logs', qty: 6 },
      { itemId: 'sticks', qty: 6 },
      { itemId: 'fiber', qty: 2 },
    ],
    minClearance: 1.8,
    placeDist: 4.6,
  },
  {
    id: 'storage_rack',
    name: 'Storage Rack',
    category: 'other',
    description: 'Open A-frame timber rack for neatly staging logs and firewood near camp.',
    costs: [
      { itemId: 'logs', qty: 4 },
      { itemId: 'sticks', qty: 6 },
    ],
    minClearance: 1.25,
    placeDist: 4.0,
  },
  {
    id: 'workbench',
    name: 'Crafting Workbench',
    category: 'other',
    description: 'Dedicated timber crafting table. Interact anytime to open the crafting workbench.',
    costs: [
      { itemId: 'logs', qty: 5 },
      { itemId: 'sticks', qty: 8 },
      { itemId: 'stone', qty: 2 },
    ],
    isWorkbench: true,
    minClearance: 1.4,
    placeDist: 4.0,
  },
  {
    id: 'dock',
    name: 'Wooden Dock',
    category: 'other',
    description: 'Weathered timber pier on heavy pilings extending from the shoreline out into lakes or the open sea.',
    costs: [
      { itemId: 'logs', qty: 8 },
      { itemId: 'sticks', qty: 8 },
    ],
    minClearance: 1.6,
    placeDist: 6.2,
  },
  {
    id: 'boat',
    name: 'Wooden Rowboat',
    category: 'other',
    description: 'Seaworthy planked rowboat for lakes and the ocean coast. Press [E] beside it to board and sail.',
    costs: [
      { itemId: 'logs', qty: 10 },
      { itemId: 'sticks', qty: 6 },
      { itemId: 'fiber', qty: 4 },
    ],
    minClearance: 1.35,
    placeDist: 5.5,
  },
  // === 20 NEW BUILDS ===
  {
    id: 'tree_shed',
    name: 'Tree Shed',
    category: 'buildings',
    description: 'Elevated woodland timber shed tucked on stilts with covered overhang, lantern, and log storage.',
    costs: [
      { itemId: 'logs', qty: 10 },
      { itemId: 'sticks', qty: 8 },
      { itemId: 'fiber', qty: 3 },
    ],
    canRest: true,
    minClearance: 2.5,
    placeDist: 6.2,
  },
  {
    id: 'barn',
    name: 'Wooden Barn',
    category: 'farming',
    description: 'Classic red-trimmed gambrel barn with wide open hay doors for storing harvest and sheltering livestock.',
    costs: [
      { itemId: 'logs', qty: 26 },
      { itemId: 'sticks', qty: 14 },
      { itemId: 'wheat', qty: 6 },
    ],
    canRest: true,
    minClearance: 4.4,
    placeDist: 8.6,
  },
  {
    id: 'windmill',
    name: 'Grain Windmill',
    category: 'farming',
    description: 'Tall spinning timber windmill overlooking your fields. Landmark beacon for your farmstead.',
    costs: [
      { itemId: 'logs', qty: 18 },
      { itemId: 'stone', qty: 10 },
      { itemId: 'fiber', qty: 8 },
    ],
    minClearance: 3.2,
    placeDist: 7.8,
  },
  {
    id: 'silo',
    name: 'Grain Silo',
    category: 'farming',
    description: 'Cylindrical plank-and-iron grain tower with domed cap for storing bumper wheat harvests.',
    costs: [
      { itemId: 'logs', qty: 14 },
      { itemId: 'stone', qty: 8 },
    ],
    minClearance: 2.2,
    placeDist: 6.2,
  },
  {
    id: 'greenhouse',
    name: 'Timber Greenhouse',
    category: 'farming',
    description: 'Bright glass-framed growing house lined with raised garden beds and moisture trays.',
    costs: [
      { itemId: 'logs', qty: 10 },
      { itemId: 'sticks', qty: 10 },
      { itemId: 'stone', qty: 4 },
    ],
    minClearance: 3.0,
    placeDist: 6.8,
  },
  {
    id: 'farm_shed',
    name: 'Farm Tool Shed',
    category: 'farming',
    description: 'Lean-to timber shed with tool pegs, seed crates, and leaning hoe rack.',
    costs: [
      { itemId: 'logs', qty: 8 },
      { itemId: 'sticks', qty: 6 },
    ],
    minClearance: 2.2,
    placeDist: 5.4,
  },
  {
    id: 'chicken_coop',
    name: 'Homestead Coop',
    category: 'farming',
    description: 'Cozy raised wooden coop with ramp and nest boxes for a lively farmyard.',
    costs: [
      { itemId: 'logs', qty: 6 },
      { itemId: 'sticks', qty: 8 },
      { itemId: 'fiber', qty: 4 },
    ],
    minClearance: 2.0,
    placeDist: 5.0,
  },
  {
    id: 'animal_pen',
    name: 'Livestock Pen',
    category: 'farming',
    description: 'Split-rail fenced corral with water trough and hay rack for keeping sheep and cows together.',
    costs: [
      { itemId: 'logs', qty: 10 },
      { itemId: 'sticks', qty: 14 },
    ],
    minClearance: 3.4,
    placeDist: 7.0,
  },
  {
    id: 'watering_well',
    name: 'Stone Water Well',
    category: 'farming',
    description: 'Roofed stone well with crank bucket. Press [E] anytime to collect water or refill your Watering Can.',
    costs: [
      { itemId: 'stone', qty: 12 },
      { itemId: 'logs', qty: 4 },
      { itemId: 'sticks', qty: 4 },
    ],
    minClearance: 1.6,
    placeDist: 4.6,
  },
  {
    id: 'rain_collector',
    name: 'Rain Collector',
    category: 'survival',
    description: 'Log frame holding a turtle shell basin that gathers clean water. Combine Logs + Turtle Shell to build.',
    costs: [
      { itemId: 'logs', qty: 4 },
      { itemId: 'turtle_shell', qty: 1 },
    ],
    minClearance: 1.2,
    placeDist: 3.8,
  },
  {
    id: 'hay_bale_stack',
    name: 'Hay Bale Stack',
    category: 'farming',
    description: 'Pyramid of golden stacked hay bales marking your farmstead and drawing livestock near.',
    costs: [
      { itemId: 'wheat', qty: 6 },
      { itemId: 'fiber', qty: 2 },
    ],
    minClearance: 1.6,
    placeDist: 4.4,
  },
  {
    id: 'scarecrow',
    name: 'Field Scarecrow',
    category: 'farming',
    description: 'Straw-stuffed wooden scarecrow wearing a weathered hat to watch over your 4×4 wheat farms.',
    costs: [
      { itemId: 'sticks', qty: 4 },
      { itemId: 'wheat', qty: 2 },
      { itemId: 'fiber', qty: 2 },
    ],
    minClearance: 1.0,
    placeDist: 3.8,
  },
  {
    id: 'wooden_bridge',
    name: 'Wooden Footbridge',
    category: 'other',
    description: 'Arched plank bridge with side railings for crossing streams and low marsh ground.',
    costs: [
      { itemId: 'logs', qty: 8 },
      { itemId: 'sticks', qty: 10 },
    ],
    minClearance: 2.0,
    placeDist: 6.0,
  },
  {
    id: 'campfire_grill',
    name: 'Cooking Hearth',
    category: 'survival',
    description: 'Stone hearth with iron tripod spit for cooking meats, baking bread, and simmering stews.',
    costs: [
      { itemId: 'stone', qty: 10 },
      { itemId: 'sticks', qty: 6 },
      { itemId: 'logs', qty: 2 },
    ],
    isFire: true,
    isWorkbench: true,
    minClearance: 1.6,
    placeDist: 4.2,
  },
  {
    id: 'lantern_post',
    name: 'Lantern Post',
    category: 'other',
    description: 'Tall timber lamp post hung with a warm glowing lantern that lights up camps at night and in fog.',
    costs: [
      { itemId: 'sticks', qty: 5 },
      { itemId: 'pine_resin', qty: 1 },
      { itemId: 'stone', qty: 2 },
    ],
    minClearance: 0.9,
    placeDist: 3.6,
  },
  {
    id: 'wooden_table',
    name: 'Dining Table',
    category: 'other',
    description: 'Sturdy timber picnic table with twin benches for furnishing houses and homestead yards.',
    costs: [
      { itemId: 'logs', qty: 4 },
      { itemId: 'sticks', qty: 6 },
    ],
    minClearance: 1.5,
    placeDist: 4.2,
  },
  {
    id: 'market_stall',
    name: 'Trading Stall',
    category: 'other',
    description: 'Striped awning crafting stall. Press [E] to open the crafting bench and trade supplies.',
    costs: [
      { itemId: 'logs', qty: 6 },
      { itemId: 'sticks', qty: 8 },
      { itemId: 'rope', qty: 2 },
    ],
    isWorkbench: true,
    minClearance: 2.0,
    placeDist: 5.0,
  },
  // === MODULAR FOREST-STYLE BUILDING PIECES & INTERIOR UTILITIES ===
  {
    id: 'wall_piece',
    name: 'Log Wall',
    category: 'modular',
    description: 'Stacked timber wall segment for custom cabins and bases. Blocks wildlife and storms.',
    costs: [
      { itemId: 'logs', qty: 4 },
      { itemId: 'rope', qty: 1 },
    ],
    minClearance: 0.85,
    placeDist: 4.4,
  },
  {
    id: 'door_frame',
    name: 'Door Frame',
    category: 'modular',
    description: 'Sturdy log wall with an open doorway. Fit a Wooden Door inside to seal your shelter.',
    costs: [
      { itemId: 'logs', qty: 4 },
      { itemId: 'rope', qty: 1 },
    ],
    minClearance: 0.85,
    placeDist: 4.4,
  },
  {
    id: 'door_piece',
    name: 'Wooden Door',
    category: 'modular',
    description: 'Swinging planked cabin door. Press [E] to open or close and block intruders.',
    costs: [
      { itemId: 'logs', qty: 3 },
      { itemId: 'rope', qty: 1 },
    ],
    minClearance: 0.65,
    placeDist: 3.8,
  },
  {
    id: 'window_frame',
    name: 'Window Wall',
    category: 'modular',
    description: 'Log wall framed with an open lookout window so daylight enters your custom cabin.',
    costs: [
      { itemId: 'logs', qty: 3 },
      { itemId: 'rope', qty: 1 },
    ],
    minClearance: 0.85,
    placeDist: 4.4,
  },
  {
    id: 'floor_piece',
    name: 'Wooden Floor',
    category: 'modular',
    description: 'Flat timber deck platform for building cabin floors, second stories, and patios.',
    costs: [
      { itemId: 'logs', qty: 4 },
      { itemId: 'rope', qty: 1 },
    ],
    minClearance: 0.8,
    placeDist: 4.5,
  },
  {
    id: 'roof_piece',
    name: 'Sloped Roof',
    category: 'modular',
    description: 'Pitched plank roof panel that shields custom-built houses from rain and thunderstorms.',
    costs: [
      { itemId: 'logs', qty: 4 },
      { itemId: 'rope', qty: 1 },
    ],
    minClearance: 0.85,
    placeDist: 4.5,
  },
  {
    id: 'stairs_piece',
    name: 'Wooden Stairs',
    category: 'modular',
    description: 'Walkable timber staircase connecting raised floors, lofts, and upper balconies.',
    costs: [
      { itemId: 'logs', qty: 5 },
      { itemId: 'rope', qty: 2 },
    ],
    minClearance: 0.9,
    placeDist: 4.6,
  },
  {
    id: 'fence_gate',
    name: 'Fence Gate',
    category: 'modular',
    description: 'Swinging wooden farm gate. Place between fences and press [E] to herd sheep & cows inside.',
    costs: [
      { itemId: 'logs', qty: 2 },
      { itemId: 'sticks', qty: 4 },
      { itemId: 'rope', qty: 1 },
    ],
    minClearance: 0.75,
    placeDist: 4.0,
  },
  {
    id: 'torch_stand',
    name: 'Standing Torch',
    category: 'survival',
    description: 'Placeable wooden torch brazier. Fits inside houses or along paths for warm light all night.',
    costs: [
      { itemId: 'sticks', qty: 3 },
      { itemId: 'rope', qty: 1 },
      { itemId: 'pine_resin', qty: 1 },
    ],
    minClearance: 0.55,
    placeDist: 3.4,
  },
  {
    id: 'furnace',
    name: 'Stone Furnace',
    category: 'survival',
    description: 'Enclosed masonry furnace that fits inside houses. Press [E] to cook any meat or smelt iron ore.',
    costs: [
      { itemId: 'stone', qty: 14 },
      { itemId: 'logs', qty: 2 },
      { itemId: 'rope', qty: 1 },
    ],
    isFire: true,
    minClearance: 0.9,
    placeDist: 3.8,
  },
];

export type CraftableId =
  | 'axe'
  | 'pickaxe'
  | 'iron_axe'
  | 'hoe'
  | 'iron_hoe'
  | 'watering_can'
  | 'bow'
  | 'arrows'
  | 'flint_steel'
  | 'spear'
  | 'torch'
  | 'fishing_rod'
  | 'bone_armor'
  | 'bandage'
  | 'healing_salve'
  | 'flour'
  | 'bread'
  | 'butter'
  | 'cheese'
  | 'apple_pie'
  | 'soup_stew'
  | 'cloth'
  | 'warm_coat'
  | 'rope'
  | 'hay_bale'
  | 'compass'
  | 'spyglass'
  | 'iron_pickaxe'
  | 'gold_axe'
  | 'gold_pickaxe'
  | 'gold_hoe'
  | 'leather_helmet'
  | 'leather_chestplate'
  | 'leather_leggings'
  | 'leather_boots'
  | 'iron_helmet'
  | 'iron_chestplate'
  | 'iron_leggings'
  | 'iron_boots'
  | 'gold_helmet'
  | 'gold_chestplate'
  | 'gold_leggings'
  | 'gold_boots'
  | 'skull_club'
  | 'spirit_charm';

/** Summary counters derived from slot contents (also compatible with V1/V2 saves). */
export interface Inventory {
  wood: number;
  stone: number;
  berries: number;
  water: number;
  campfires: number;
  shelters: number;
  hasAxe: boolean;
}

export interface SurvivalStats {
  health: number;
  hunger: number;
  thirst: number;
  armor?: number;
  stamina?: number;
  oxygen?: number;
}

export interface PlacedStructure {
  id: string;
  type: StructureType;
  x: number;
  y: number;
  z: number;
  rotation: number;
  /** Campfire ignition state (built unlit until ignited!) */
  lit?: boolean;
  /** Campfire remaining fuel (0..100) */
  fuel?: number;
  /** Swinging door / gate open state */
  open?: boolean;
}

export interface DroppedWorldItem {
  id: string;
  itemId: ItemId;
  qty: number;
  x: number;
  y: number;
  z: number;
  durability?: number;
  fuel?: number;
}

export interface ObjectiveProgress {
  explored: boolean;
  collectedWoodAndStone: boolean;
  foundBerriesAndWater: boolean;
  craftedAxe: boolean;
  builtCampfire: boolean;
  builtShelter: boolean;
  survivedNight: boolean;
  searchedWreckage: boolean;
}

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type ActiveWeather = 'sunny' | 'cloudy' | 'rain' | 'fog' | 'wind' | 'thunderstorm';

export type WeatherMode = 'auto' | ActiveWeather;

export type VegetationDetail = 'low' | 'medium' | 'high' | 'ultra';
export type ViewDistance = 'near' | 'medium' | 'far';
export type TextureQuality = 'low' | 'medium' | 'high';
export type MobileControlsMode = 'auto' | 'on' | 'off';
export type MobileButtonSize = 'small' | 'medium' | 'large';

export interface SaveSlotSummary {
  id: string;
  label: string;
  day: number;
  timeOfDay: number;
  savedAt: number;
  health: number;
  structuresCount: number;
  worldSeed?: number;
  isMultiplayer?: boolean;
  mpRoomCode?: string;
  isLegacy?: boolean;
}

export interface Settings {
  masterVolume: number;
  ambienceVolume?: number;
  sfxVolume?: number;
  wildlifeVolume?: number;
  musicVolume?: number;
  muted: boolean;
  mouseSensitivity: number;
  invertY: boolean;
  timeScale: number; // 0.5x to 10x
  graphicsQuality: GraphicsQuality;
  resolutionScale?: number;
  shadowsEnabled?: boolean;
  vegetationDetail?: VegetationDetail;
  viewDistance?: ViewDistance;
  textureQuality?: TextureQuality;
  weatherMode: WeatherMode;
  cameraMode: CameraMode;
  postProcessing?: boolean;
  depthOfField?: boolean;
  voiceNarration?: boolean;
  cameraSensitivity?: number;
  mobileControlsEnabled?: MobileControlsMode;
  mobileButtonSize?: MobileButtonSize;
  interactionHints?: boolean;
  devMode?: boolean;
  showPerfOverlay?: boolean;
}

export interface PerfMetricsSnapshot {
  fps: number;
  frameMs: number;
  worstFrameMs: number;
  drawCalls: number;
  triangles: number;
  points: number;
  lines: number;
  geometries: number;
  textures: number;
  loadedChunks: number;
  activeTrees: number;
  activeAnimals: number;
  activeStructures: number;
  activeBursts: number;
  heapUsedMb: number | null;
  heapTotalMb: number | null;
  dpr: number;
  shadowSize: number;
  preset: GraphicsQuality;
  postFxActive: boolean;
}

export interface InteractionPrompt {
  key: string;
  label: string;
  detail?: string;
  /** Projected screen coordinates (0..100%) floating above the targeted 3D object */
  screenX?: number;
  screenY?: number;
}

export interface PlacementState {
  active: boolean;
  type: StructureType | null;
  blueprintName?: string;
  valid: boolean;
  reason?: string;
  rotationDeg: number;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning';
}

export interface GameStatsSummary {
  distanceWalked: number;
  woodCollected: number;
  stoneCollected: number;
  berriesCollected: number;
  waterCollected: number;
  itemsCrafted: number;
  structuresBuilt: number;
  elapsedSeconds: number;
  wildlifeEncountered: number;
  treesFelled: number;
}

export interface DiscoveredLocationDef {
  id: string;
  name: string;
  region: string;
  description: string;
  x: number;
  z: number;
  radius: number;
}

export interface CutsceneState {
  active: boolean;
  progress: number; // 0..1
  caption: string;
  blackout: number; // 0..1
}

export interface RemotePlayerTag {
  id: string;
  name: string;
  screenX: number;
  screenY: number;
  dist: number;
}

export interface MultiplayerHudChatMsg {
  id: string;
  sender: string;
  text: string;
  ts: number;
}

export interface MultiplayerHudState {
  connected: boolean;
  roomCode: string | null;
  isHost: boolean;
  playerCount: number;
  maxPlayers: number;
  playerNames: string[];
  remoteTags: RemotePlayerTag[];
  chat: MultiplayerHudChatMsg[];
  lastError?: string | null;
}

export interface HudSnapshot {
  phase: GamePhase;
  stats: SurvivalStats;
  inventory: Inventory;
  slots: (InventorySlot | null)[];
  hotbar: (string | null)[];
  activeHotbarIdx: number;
  capacity: number;
  usedSlots: number;
  equippedTool: EquippedTool;
  equippedSlot: InventorySlot | null;
  day: number;
  timeOfDay: number; // 0..24
  isNight: boolean;
  isNearCampfire: boolean;
  isNearShelter: boolean;
  pointerLocked: boolean;
  prompt: InteractionPrompt | null;
  placement: PlacementState;
  objectives: ObjectiveProgress;
  summary: GameStatsSummary;
  toast: ToastMessage | null;
  webglError: string | null;
  inShallowWater: boolean;
  sprinting: boolean;
  weather: ActiveWeather;
  rainIntensity: number;
  windIntensity: number;
  cameraMode: CameraMode;
  discoveredLocationIds: string[];
  totalLocations: number;
  hurtFlash: number;
  currentRegionName: string;
  cutscene: CutsceneState;
  crashLootFound: number;
  crashLootTotal: number;
  hasBedRespawn: boolean;
  isSwimming?: boolean;
  isUnderwater?: boolean;
  isRidingBoat?: boolean;
  fishingState?: 'idle' | 'casting' | 'waiting' | 'bite';
  seaDirectionDeg?: number;
  temperatureC?: number;
  crouching?: boolean;
  perfMetrics?: PerfMetricsSnapshot;
  multiplayer?: MultiplayerHudState;
  activeObjective?: {
    index: number;
    title: string;
    detail: string;
    current: number;
    target: number;
    totalCompleted: number;
  };
  spyglassActive?: boolean;
  wheatFarmsCount?: number;
  cookingPanelOpen?: 'campfire' | 'furnace' | null;
  armorSlots?: EquippedArmorState;
  inCave?: boolean;
  activeCaveId?: 'deer' | 'wolf';
  activeBoss?: {
    name: string;
    hp: number;
    maxHp: number;
  } | null;
  charmActive?: boolean;
  nearCaveEntrance?: boolean;
  playerPos?: { x: number; z: number; yaw: number };
  crashSitePos?: { x: number; z: number };
  placedStructuresSummary?: Array<{ id: string; type: string; x: number; z: number }>;
  mapMarkers?: MapMarker[];
}

export interface FarmTileSave {
  id: string;
  x: number;
  z: number;
  farmId?: string;
  tilled: boolean;
  planted: boolean;
  growth: number; // 0..1
  wateredAtSec: number; // sim seconds when last watered
  isWild?: boolean;
}

export interface SaveData {
  version: number;
  savedAt: number;
  isMultiplayer?: boolean;
  mpRoomCode?: string;
  mpPlayerName?: string;
  worldSeed?: number;
  crashX?: number;
  crashZ?: number;
  hasBedRespawn?: boolean;
  respawnX?: number;
  respawnY?: number;
  respawnZ?: number;
  introCompleted?: boolean;
  day: number;
  timeOfDay: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  yaw: number;
  pitch: number;
  stats: SurvivalStats;
  inventory: Inventory;
  slots?: (InventorySlot | null)[];
  hotbar?: (string | null)[];
  activeHotbarIdx?: number;
  equippedTool?: EquippedTool;
  droppedItems?: DroppedWorldItem[];
  discoveredLocationIds?: string[];
  collectedCrashLootIds?: string[];
  cameraMode?: CameraMode;
  harvestedNodeIds: string[];
  harvestedTreeIds: string[];
  structures: PlacedStructure[];
  objectives: ObjectiveProgress;
  summary: GameStatsSummary;
  settings: Settings;
  farmTiles?: FarmTileSave[];
  objectiveIndex?: number;
  objectiveStats?: Record<string, number>;
  weatherIdx?: number;
  simTimeSec?: number;
  armorSlots?: EquippedArmorState;
  bossDefeated?: boolean;
  defeatedCaves?: ('deer' | 'wolf')[];
  harvestedCaveOreIds?: string[];
  brokenBushIds?: string[];
  berryRegrowMap?: Record<string, number>;
  mapMarkers?: MapMarker[];
}

export interface RecipeIngredient {
  itemId: ItemId;
  qty: number;
}

export interface Recipe {
  id: CraftableId;
  resultItemId: ItemId;
  resultQty: number;
  name: string;
  description: string;
  ingredients: RecipeIngredient[];
  category: 'tool' | 'armor' | 'medical' | 'farming' | 'food';
}

/** Realistic crafting recipes (sticks for tools, flint+stone for striker, fiber+mushrooms for bandage). */
export const RECIPES: Recipe[] = [
  {
    id: 'axe',
    resultItemId: 'axe',
    resultQty: 1,
    name: 'Basic Axe',
    description: 'Hand-lashed hatchet for chopping trees into heavy logs. Replaces a broken axe.',
    ingredients: [
      { itemId: 'sticks', qty: 1 },
      { itemId: 'stone', qty: 1 },
      { itemId: 'fiber', qty: 1 },
    ],
    category: 'tool',
  },
  {
    id: 'pickaxe',
    resultItemId: 'pickaxe',
    resultQty: 1,
    name: 'Stone Pickaxe',
    description: 'Pointed stone mining pick for breaking boulders and extracting raw iron ore and flint.',
    ingredients: [
      { itemId: 'sticks', qty: 2 },
      { itemId: 'stone', qty: 3 },
      { itemId: 'fiber', qty: 2 },
    ],
    category: 'tool',
  },
  {
    id: 'iron_axe',
    resultItemId: 'iron_axe',
    resultQty: 1,
    name: 'Forged Iron Axe',
    description: 'Heavy iron-bladed felling axe. Chops trees twice as fast and endures heavy wilderness use.',
    ingredients: [
      { itemId: 'sticks', qty: 2 },
      { itemId: 'iron_ingot', qty: 2 },
    ],
    category: 'tool',
  },
  {
    id: 'iron_pickaxe',
    resultItemId: 'iron_pickaxe',
    resultQty: 1,
    name: 'Iron Pickaxe',
    description: 'Hardened iron pickaxe for mining deep cave Gold Ore and Iron veins twice as fast.',
    ingredients: [
      { itemId: 'sticks', qty: 2 },
      { itemId: 'iron_ingot', qty: 3 },
    ],
    category: 'tool',
  },
  {
    id: 'gold_axe',
    resultItemId: 'gold_axe',
    resultQty: 1,
    name: 'Golden Axe',
    description: 'Gleaming gold-forged axe felling trees rapidly with huge durability.',
    ingredients: [
      { itemId: 'sticks', qty: 2 },
      { itemId: 'gold_ingot', qty: 3 },
    ],
    category: 'tool',
  },
  {
    id: 'gold_pickaxe',
    resultItemId: 'gold_pickaxe',
    resultQty: 1,
    name: 'Golden Pickaxe',
    description: 'High-speed cave pickaxe that extracts extra Iron and Gold Ore from every vein.',
    ingredients: [
      { itemId: 'sticks', qty: 2 },
      { itemId: 'gold_ingot', qty: 3 },
    ],
    category: 'tool',
  },
  {
    id: 'gold_hoe',
    resultItemId: 'gold_hoe',
    resultQty: 1,
    name: 'Golden Hoe',
    description: 'Masterwork gilded hoe giving +2 bonus wheat and seeds every harvest.',
    ingredients: [
      { itemId: 'sticks', qty: 2 },
      { itemId: 'gold_ingot', qty: 2 },
    ],
    category: 'farming',
  },
  {
    id: 'skull_club',
    resultItemId: 'skull_club',
    resultQty: 1,
    name: 'Skull Club',
    description: 'Savage cave weapon crafted from a mystic cannibal skull, sticks, and rope.',
    ingredients: [
      { itemId: 'cannibal_skull', qty: 1 },
      { itemId: 'sticks', qty: 2 },
      { itemId: 'rope', qty: 1 },
    ],
    category: 'tool',
  },
  {
    id: 'spirit_charm',
    resultItemId: 'spirit_charm',
    resultQty: 1,
    name: 'Spirit Charm',
    description: 'Golden skull talisman boosting health and Lightning Wand power by +35%.',
    ingredients: [
      { itemId: 'cannibal_skull', qty: 1 },
      { itemId: 'gold_ingot', qty: 2 },
    ],
    category: 'medical',
  },
  {
    id: 'bow',
    resultItemId: 'bow',
    resultQty: 1,
    name: 'Hunting Bow',
    description: 'Bent hardwood bow with tightly braided plant-fiber string for shooting flint arrows.',
    ingredients: [
      { itemId: 'sticks', qty: 3 },
      { itemId: 'fiber', qty: 4 },
    ],
    category: 'tool',
  },
  {
    id: 'arrows',
    resultItemId: 'arrows',
    resultQty: 6,
    name: 'Flint Arrows (×6)',
    description: 'Six feather-fletched wooden arrows tipped with keen flint points for your Hunting Bow.',
    ingredients: [
      { itemId: 'sticks', qty: 2 },
      { itemId: 'flint', qty: 1 },
      { itemId: 'feathers', qty: 2 },
    ],
    category: 'tool',
  },
  {
    id: 'flint_steel',
    resultItemId: 'flint_steel',
    resultQty: 1,
    name: 'Flint & Steel',
    description: 'Spark-striking fire kit to ignite campfires when your lighter runs out of fuel.',
    ingredients: [
      { itemId: 'flint', qty: 1 },
      { itemId: 'stone', qty: 1 },
    ],
    category: 'tool',
  },
  {
    id: 'spear',
    resultItemId: 'spear',
    resultQty: 1,
    name: 'Wooden Spear',
    description: 'Flint-tipped wooden spear with longer reach to repel wolves and bears.',
    ingredients: [
      { itemId: 'sticks', qty: 3 },
      { itemId: 'flint', qty: 1 },
      { itemId: 'fiber', qty: 2 },
    ],
    category: 'tool',
  },
  {
    id: 'torch',
    resultItemId: 'torch',
    resultQty: 1,
    name: 'Pine Torch',
    description: 'Portable burning torch for exploring dark valleys and foggy trails at night.',
    ingredients: [
      { itemId: 'sticks', qty: 2 },
      { itemId: 'fiber', qty: 2 },
    ],
    category: 'tool',
  },
  {
    id: 'fishing_rod',
    resultItemId: 'fishing_rod',
    resultQty: 1,
    name: 'Fishing Rod',
    description: 'Flexible curved timber rod with woven plant-fiber line for catching fish in lakes and the sea.',
    ingredients: [
      { itemId: 'sticks', qty: 3 },
      { itemId: 'fiber', qty: 3 },
    ],
    category: 'tool',
  },
  {
    id: 'bandage',
    resultItemId: 'bandage',
    resultQty: 1,
    name: 'Herbal Bandage',
    description: 'Soft fiber dressing infused with forest mushrooms. Restores 42 Health.',
    ingredients: [
      { itemId: 'fiber', qty: 3 },
      { itemId: 'mushrooms', qty: 2 },
    ],
    category: 'medical',
  },
  {
    id: 'healing_salve',
    resultItemId: 'healing_salve',
    resultQty: 1,
    name: 'Resin Healing Salve',
    description: 'Rich antiseptic balm combining forest herbs and warm pine resin. Restores 65 Health.',
    ingredients: [
      { itemId: 'herbs', qty: 2 },
      { itemId: 'pine_resin', qty: 1 },
      { itemId: 'fiber', qty: 2 },
    ],
    category: 'medical',
  },
  {
    id: 'bone_armor',
    resultItemId: 'bone_armor',
    resultQty: 1,
    name: 'Bone Chestplate',
    description: 'Layered predator bone ribs and shoulder guards. Equip in your Chest armor slot (+26 Armor).',
    ingredients: [
      { itemId: 'bone', qty: 6 },
    ],
    category: 'armor',
  },
  {
    id: 'leather_helmet',
    resultItemId: 'leather_helmet',
    resultQty: 1,
    name: 'Leather Cap',
    description: 'Stitched hide headgear for your Helmet slot (+10 Armor).',
    ingredients: [{ itemId: 'animal_hide', qty: 2 }],
    category: 'armor',
  },
  {
    id: 'leather_chestplate',
    resultItemId: 'leather_chestplate',
    resultQty: 1,
    name: 'Leather Tunic',
    description: 'Cured hide chest armor for your Chest slot (+18 Armor).',
    ingredients: [{ itemId: 'animal_hide', qty: 4 }],
    category: 'armor',
  },
  {
    id: 'leather_leggings',
    resultItemId: 'leather_leggings',
    resultQty: 1,
    name: 'Leather Pants',
    description: 'Durable hide trousers for your Legs slot (+14 Armor).',
    ingredients: [{ itemId: 'animal_hide', qty: 3 }],
    category: 'armor',
  },
  {
    id: 'leather_boots',
    resultItemId: 'leather_boots',
    resultQty: 1,
    name: 'Leather Boots',
    description: 'Sturdy hide boots for your Boots slot (+8 Armor).',
    ingredients: [{ itemId: 'animal_hide', qty: 2 }],
    category: 'armor',
  },
  {
    id: 'iron_helmet',
    resultItemId: 'iron_helmet',
    resultQty: 1,
    name: 'Iron Helmet',
    description: 'Forged iron helm for your Helmet slot (+16 Armor).',
    ingredients: [{ itemId: 'iron_ingot', qty: 3 }],
    category: 'armor',
  },
  {
    id: 'iron_chestplate',
    resultItemId: 'iron_chestplate',
    resultQty: 1,
    name: 'Iron Chestplate',
    description: 'Forged iron breastplate for your Chest slot (+30 Armor).',
    ingredients: [{ itemId: 'iron_ingot', qty: 5 }],
    category: 'armor',
  },
  {
    id: 'iron_leggings',
    resultItemId: 'iron_leggings',
    resultQty: 1,
    name: 'Iron Leggings',
    description: 'Forged iron leg guards for your Legs slot (+22 Armor).',
    ingredients: [{ itemId: 'iron_ingot', qty: 4 }],
    category: 'armor',
  },
  {
    id: 'iron_boots',
    resultItemId: 'iron_boots',
    resultQty: 1,
    name: 'Iron Boots',
    description: 'Forged iron boots for your Boots slot (+14 Armor).',
    ingredients: [{ itemId: 'iron_ingot', qty: 2 }],
    category: 'armor',
  },
  {
    id: 'gold_helmet',
    resultItemId: 'gold_helmet',
    resultQty: 1,
    name: 'Golden Helmet',
    description: 'Gleaming golden helm for your Helmet slot (+20 Armor).',
    ingredients: [{ itemId: 'gold_ingot', qty: 3 }],
    category: 'armor',
  },
  {
    id: 'gold_chestplate',
    resultItemId: 'gold_chestplate',
    resultQty: 1,
    name: 'Golden Chestplate',
    description: 'Gilded breastplate for your Chest slot (+36 Armor).',
    ingredients: [{ itemId: 'gold_ingot', qty: 5 }],
    category: 'armor',
  },
  {
    id: 'gold_leggings',
    resultItemId: 'gold_leggings',
    resultQty: 1,
    name: 'Golden Leggings',
    description: 'Golden greaves for your Legs slot (+28 Armor).',
    ingredients: [{ itemId: 'gold_ingot', qty: 4 }],
    category: 'armor',
  },
  {
    id: 'gold_boots',
    resultItemId: 'gold_boots',
    resultQty: 1,
    name: 'Golden Boots',
    description: 'Golden sabatons for your Boots slot (+16 Armor).',
    ingredients: [{ itemId: 'gold_ingot', qty: 2 }],
    category: 'armor',
  },
  // === NEW FARMING, FOOD & UTILITY RECIPES ===
  {
    id: 'hoe',
    resultItemId: 'hoe',
    resultQty: 1,
    name: 'Wooden Hoe',
    description: 'Carved wooden hoe for tilling dirt into farmland and harvesting 4×4 wheat farms.',
    ingredients: [
      { itemId: 'sticks', qty: 2 },
      { itemId: 'stone', qty: 1 },
      { itemId: 'fiber', qty: 1 },
    ],
    category: 'farming',
  },
  {
    id: 'iron_hoe',
    resultItemId: 'iron_hoe',
    resultQty: 1,
    name: 'Iron Hoe',
    description: 'Reinforced iron farming hoe yielding bonus wheat and seeds on every cut.',
    ingredients: [
      { itemId: 'sticks', qty: 2 },
      { itemId: 'iron_ingot', qty: 2 },
    ],
    category: 'farming',
  },
  {
    id: 'watering_can',
    resultItemId: 'watering_can',
    resultQty: 1,
    name: 'Watering Can',
    description: 'Refillable tin watering can for keeping wheat crops hydrated every 20 minutes.',
    ingredients: [
      { itemId: 'iron_ingot', qty: 1 },
      { itemId: 'sticks', qty: 1 },
    ],
    category: 'farming',
  },
  {
    id: 'flour',
    resultItemId: 'flour',
    resultQty: 2,
    name: 'Stone-Ground Flour',
    description: 'Mill harvested wheat bundles into fine golden flour for bread and pies.',
    ingredients: [
      { itemId: 'wheat', qty: 2 },
      { itemId: 'stone', qty: 1 },
    ],
    category: 'food',
  },
  {
    id: 'bread',
    resultItemId: 'bread',
    resultQty: 1,
    name: 'Farmhouse Bread',
    description: 'Warm crusty loaf restoring 42 Hunger and 12 Health.',
    ingredients: [
      { itemId: 'flour', qty: 2 },
      { itemId: 'water', qty: 1 },
    ],
    category: 'food',
  },
  {
    id: 'butter',
    resultItemId: 'butter',
    resultQty: 1,
    name: 'Churned Butter',
    description: 'Rich cream butter churned from fresh milk.',
    ingredients: [
      { itemId: 'milk_bucket', qty: 1 },
    ],
    category: 'food',
  },
  {
    id: 'cheese',
    resultItemId: 'cheese',
    resultQty: 1,
    name: 'Farmhouse Cheese',
    description: 'Golden pressed cheese wheel restoring 40 Hunger and 16 Health.',
    ingredients: [
      { itemId: 'milk_bucket', qty: 1 },
      { itemId: 'herbs', qty: 1 },
    ],
    category: 'food',
  },
  {
    id: 'apple_pie',
    resultItemId: 'apple_pie',
    resultQty: 1,
    name: 'Baked Apple Pie',
    description: 'Sweet golden crust pie restoring 70 Hunger and 25 Health.',
    ingredients: [
      { itemId: 'apple', qty: 2 },
      { itemId: 'flour', qty: 2 },
      { itemId: 'butter', qty: 1 },
    ],
    category: 'food',
  },
  {
    id: 'soup_stew',
    resultItemId: 'soup_stew',
    resultQty: 1,
    name: 'Hearty Farm Stew',
    description: 'Restores 52 Hunger, 35 Thirst, and 28 Health.',
    ingredients: [
      { itemId: 'mushrooms', qty: 2 },
      { itemId: 'herbs', qty: 1 },
      { itemId: 'water', qty: 1 },
    ],
    category: 'food',
  },
  {
    id: 'cloth',
    resultItemId: 'cloth',
    resultQty: 1,
    name: 'Woven Cloth',
    description: 'Soft durable fabric spun from sheep wool and plant fiber.',
    ingredients: [
      { itemId: 'wool', qty: 2 },
      { itemId: 'fiber', qty: 1 },
    ],
    category: 'farming',
  },
  {
    id: 'warm_coat',
    resultItemId: 'warm_coat',
    resultQty: 1,
    name: 'Woolen Coat',
    description: 'Warm lined fleece coat providing +20 Armor (Chest) and cold rain protection.',
    ingredients: [
      { itemId: 'cloth', qty: 2 },
      { itemId: 'wool', qty: 2 },
    ],
    category: 'armor',
  },
  {
    id: 'rope',
    resultItemId: 'rope',
    resultQty: 2,
    name: 'Braided Rope',
    description: 'Heavy-duty cord twisted from wild plant fiber.',
    ingredients: [
      { itemId: 'fiber', qty: 3 },
    ],
    category: 'farming',
  },
  {
    id: 'hay_bale',
    resultItemId: 'hay_bale',
    resultQty: 1,
    name: 'Hay Bale',
    description: 'Bound golden wheat bundle that attracts Sheep and Cows.',
    ingredients: [
      { itemId: 'wheat', qty: 3 },
      { itemId: 'fiber', qty: 1 },
    ],
    category: 'farming',
  },
  {
    id: 'compass',
    resultItemId: 'compass',
    resultQty: 1,
    name: 'Brass Compass',
    description: 'Use while held to point toward the nearest 4×4 Wheat Farm, Crash Site, and Lake.',
    ingredients: [
      { itemId: 'iron_ore', qty: 1 },
      { itemId: 'stone', qty: 1 },
      { itemId: 'sticks', qty: 1 },
    ],
    category: 'tool',
  },
  {
    id: 'spyglass',
    resultItemId: 'spyglass',
    resultQty: 1,
    name: 'Scout Spyglass',
    description: 'Use while held to zoom in and scan distant clearings and livestock.',
    ingredients: [
      { itemId: 'iron_ore', qty: 1 },
      { itemId: 'pine_resin', qty: 1 },
      { itemId: 'sticks', qty: 2 },
    ],
    category: 'tool',
  },
];

export const DEFAULT_SETTINGS: Settings = {
  masterVolume: 0.72,
  ambienceVolume: 0.75,
  sfxVolume: 0.85,
  wildlifeVolume: 0.7,
  musicVolume: 0.35,
  muted: false,
  mouseSensitivity: 1.0,
  cameraSensitivity: 1.0,
  invertY: false,
  timeScale: 1.0,
  graphicsQuality: 'high',
  resolutionScale: 1.0,
  shadowsEnabled: true,
  vegetationDetail: 'high',
  viewDistance: 'far',
  textureQuality: 'high',
  weatherMode: 'auto',
  cameraMode: 'first',
  postProcessing: true,
  depthOfField: false,
  voiceNarration: true,
  mobileControlsEnabled: 'auto',
  mobileButtonSize: 'medium',
  interactionHints: true,
  devMode: false,
  showPerfOverlay: false,
};

export const INITIAL_INVENTORY: Inventory = {
  wood: 0,
  stone: 0,
  berries: 0,
  water: 0,
  campfires: 0,
  shelters: 0,
  hasAxe: false,
};

export const INITIAL_OBJECTIVES: ObjectiveProgress = {
  explored: false,
  collectedWoodAndStone: false,
  foundBerriesAndWater: false,
  craftedAxe: false,
  builtCampfire: false,
  builtShelter: false,
  survivedNight: false,
  searchedWreckage: false,
};

export const INITIAL_SUMMARY: GameStatsSummary = {
  distanceWalked: 0,
  woodCollected: 0,
  stoneCollected: 0,
  berriesCollected: 0,
  waterCollected: 0,
  itemsCrafted: 0,
  structuresBuilt: 0,
  elapsedSeconds: 0,
  wildlifeEncountered: 0,
  treesFelled: 0,
};

// Expanded V2 continuous wilderness bounds
export const WORLD_PLAY_RADIUS = 152;
export const WORLD_TERRAIN_SIZE = 440;
export const WATER_LEVEL = -1.15;

// V1 Core Lake
export const LAKE_CENTER_X = 28;
export const LAKE_CENTER_Z = -22;
export const LAKE_RADIUS = 18.5;

// V2 Second Alpine Tarn Lake (North-West)
export const TARN_CENTER_X = -68;
export const TARN_CENTER_Z = -62;
export const TARN_RADIUS = 16.5;

// V2 Misty Bog / Swamp Basin (South-West)
export const SWAMP_CENTER_X = -72;
export const SWAMP_CENTER_Z = 60;
export const SWAMP_RADIUS = 24;

// V2 Sunlit Wildflower Meadow (South-East)
export const MEADOW_CENTER_X = 78;
export const MEADOW_CENTER_Z = 54;
export const MEADOW_RADIUS = 25;

// Airplane Crash Site (giant walk-in wide-body twinjet wreck in cleared zone)
export const CRASH_SITE_X = -18;
export const CRASH_SITE_Z = 22;
export const CRASH_SITE_RADIUS = 44;

export const WORLD_LOCATIONS: DiscoveredLocationDef[] = [
  {
    id: 'airplane_wreckage',
    name: 'Crash Site',
    region: 'Split Fuselage',
    description: 'Smoking nose and tail sections of your downed Flight 409 airliner scattered with emergency supplies.',
    x: CRASH_SITE_X,
    z: CRASH_SITE_Z,
    radius: 26,
  },
  {
    id: 'starting_glade',
    name: 'Starting Glade',
    region: 'Central Clearing',
    description: 'Sheltered mossy glade framed by tall Douglas firs and winding footpaths.',
    x: 0,
    z: 0,
    radius: 17,
  },
  {
    id: 'mirror_lake',
    name: 'Mirror Lake',
    region: 'Eastern Basin',
    description: 'Clear alpine lake fed by rocky cliff springs, rich with reeds and fresh water.',
    x: LAKE_CENTER_X,
    z: LAKE_CENTER_Z,
    radius: 26,
  },
  {
    id: 'whispering_waterfall',
    name: 'Whispering Waterfall',
    region: 'North Shore',
    description: 'Cascading whitewater rushing down mossy crags into Mirror Lake.',
    x: LAKE_CENTER_X + 10.5,
    z: LAKE_CENTER_Z - 16.5,
    radius: 14,
  },
  {
    id: 'hunters_rest',
    name: "Hunter's Rest",
    region: 'Abandoned Camp',
    description: 'A weathered canvas lean-to and cold stone fire ring left behind by past travelers.',
    x: -36,
    z: -24,
    radius: 14,
  },
  {
    id: 'alpine_tarn',
    name: 'North Alpine Tarn',
    region: 'Highland Lake',
    description: 'Quiet second lake tucked beneath jagged peaks and fed by a mountain stream.',
    x: TARN_CENTER_X,
    z: TARN_CENTER_Z,
    radius: 23,
  },
  {
    id: 'flint_ridge',
    name: 'Flint Ridge',
    region: 'Northern Highlands',
    description: 'Exposed rocky hillside gleaming with sharp flint outcrops and bear trails.',
    x: 10,
    z: -88,
    radius: 20,
  },
  {
    id: 'misty_bog',
    name: 'Misty Bog',
    region: 'Southern Swamp',
    description: 'Shallow dark-water marsh dense with plant fiber, reeds, and golden mushrooms.',
    x: SWAMP_CENTER_X,
    z: SWAMP_CENTER_Z,
    radius: 25,
  },
  {
    id: 'sunlit_meadow',
    name: 'Sunlit Meadow',
    region: 'Eastern Fields',
    description: 'Wide breezy grass clearing frequented by deer herds, rabbits, and berry brambles.',
    x: MEADOW_CENTER_X,
    z: MEADOW_CENTER_Z,
    radius: 26,
  },
  {
    id: 'east_trail_camp',
    name: 'East Trail Camp',
    region: 'Abandoned Camp',
    description: 'Small backcountry campsite along the meadow ridge holding spare timber and supplies.',
    x: 56,
    z: 36,
    radius: 14,
  },
  {
    id: 'southern_monolith',
    name: 'Southern Monolith',
    region: 'Ancient Landmark',
    description: 'Standing mossy stones overlooking the misty forest valley.',
    x: -16,
    z: 88,
    radius: 15,
  },
  {
    id: 'timberwolf_cavern',
    name: 'Timberwolf Cavern',
    region: 'Western Gorge',
    description: 'Jagged basalt stone arch concealing rich iron ore veins, sharp flint seams, and shade-loving mushrooms.',
    x: -88,
    z: -12,
    radius: 18,
  },
  {
    id: 'ranger_outpost',
    name: 'Ranger Outpost',
    region: 'Northeast Ridge',
    description: 'Weathered timber lookout frame overlooking the alpine valley, rich in wild herbs, feathers, and pine resin.',
    x: 84,
    z: -64,
    radius: 16,
  },
];

export function normalizeResourceToItem(type: ResourceType): ItemId {
  if (type === 'wood') return 'logs';
  if (type === 'branches') return 'sticks';
  return type;
}

export function formatTimeOfDay(hours: number): string {
  const norm = ((hours % 24) + 24) % 24;
  const h = Math.floor(norm);
  const m = Math.floor((norm - h) * 60);
  const hh = h < 10 ? `0${h}` : `${h}`;
  const mm = m < 10 ? `0${m}` : `${m}`;
  return `${hh}:${mm}`;
}

export function getTimePeriodLabel(hours: number): string {
  const norm = ((hours % 24) + 24) % 24;
  if (norm >= 5 && norm < 7.5) return 'Dawn';
  if (norm >= 7.5 && norm < 12) return 'Morning';
  if (norm >= 12 && norm < 17) return 'Afternoon';
  if (norm >= 17 && norm < 20) return 'Dusk';
  return 'Night';
}

export function getWeatherLabel(weather: ActiveWeather): string {
  switch (weather) {
    case 'sunny':
      return 'Sunny';
    case 'cloudy':
      return 'Cloudy';
    case 'rain':
      return 'Rain';
    case 'fog':
      return 'Fog';
    case 'wind':
      return 'Windy';
    case 'thunderstorm':
      return 'Thunderstorm';
  }
}
