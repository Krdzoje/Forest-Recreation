import { useEffect, useState } from 'react';
import {
  Axe,
  Bandage,
  Beef,
  Bone,
  BriefcaseMedical,
  Cherry,
  Droplets,
  Feather,
  Fish,
  Flame,
  Gem,
  GitBranch,
  Grape,
  Hexagon,
  Home,
  Leaf,
  Package,
  Pickaxe,
  Shield,
  Skull,
  Sparkles,
  TreePine,
  Wheat,
  Zap,
} from 'lucide-react';
import { ITEM_DEFS, ItemId } from '../game/types';
import {
  ensureItemIconsRendered,
  getRenderedItemIcon,
  subscribeIconAtlas,
} from '../game/iconRenderer';

interface ItemIconProps {
  itemId: ItemId;
  className?: string;
}

export function ItemIcon({ itemId, className = 'w-5 h-5' }: ItemIconProps) {
  const [src, setSrc] = useState<string | null>(() => getRenderedItemIcon(itemId));

  useEffect(() => {
    const existing = getRenderedItemIcon(itemId);
    if (existing) {
      setSrc(existing);
      return;
    }
    void ensureItemIconsRendered();
    return subscribeIconAtlas(() => {
      setSrc(getRenderedItemIcon(itemId));
    });
  }, [itemId]);

  if (src) {
    return (
      <img
        src={src}
        alt={ITEM_DEFS[itemId].name}
        className={`${className} object-contain select-none pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]`}
        draggable={false}
      />
    );
  }

  const color = ITEM_DEFS[itemId].accent;
  const style = { color };

  switch (itemId) {
    case 'logs':
      return <TreePine className={className} style={style} />;
    case 'sticks':
      return <GitBranch className={className} style={style} />;
    case 'stone':
      return <Hexagon className={className} style={style} />;
    case 'flint':
      return <Gem className={className} style={style} />;
    case 'fiber':
      return <Wheat className={className} style={style} />;
    case 'berries':
      return <Cherry className={className} style={style} />;
    case 'blueberries':
      return <Grape className={className} style={style} />;
    case 'blackberries':
      return <Grape className={className} style={style} />;
    case 'packaged_food':
      return <Package className={className} style={style} />;
    case 'mushrooms':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          style={style}
          aria-hidden="true"
        >
          <path d="M4.5 13a7.5 7.5 0 0 1 15 0H4.5Z" />
          <path d="M10 13v5a2 2 0 0 0 4 0v-5" />
          <path d="M9.5 9.2h.01M14.5 10h.01M12 7.5h.01" />
        </svg>
      );
    case 'water':
      return <Droplets className={className} style={style} />;
    case 'bandage':
      return <Bandage className={className} style={style} />;
    case 'medicine':
      return <BriefcaseMedical className={className} style={style} />;
    case 'axe':
      return <Axe className={className} style={style} />;
    case 'lighter':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          style={style}
          aria-hidden="true"
        >
          <rect x="6" y="10" width="12" height="11" rx="2" />
          <path d="M8 10V8a2 2 0 0 1 2-2h4" />
          <path d="M13 2c1.4 1.3 1.8 2.4 1.8 3.2a1.8 1.8 0 0 1-3.6 0C11.2 4.4 11.6 3.3 13 2Z" />
        </svg>
      );
    case 'flint_steel':
      return <Sparkles className={className} style={style} />;
    case 'spear':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          style={style}
          aria-hidden="true"
        >
          <path d="M4 20 15.5 8.5" />
          <path d="M20 4 14 7l3 3 3-6Z" />
        </svg>
      );
    case 'torch':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          style={style}
          aria-hidden="true"
        >
          <path d="M10 11 8.5 21h7L14 11" />
          <path d="M8.5 11h7" />
          <path d="M12 3c2.4 2.3 3.2 4.2 3.2 5.6a3.2 3.2 0 0 1-6.4 0C8.8 7.2 9.6 5.3 12 3Z" />
        </svg>
      );
    case 'campfire':
      return <Flame className={className} style={style} />;
    case 'fishing_rod':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          style={style}
          aria-hidden="true"
        >
          <path d="M4 20 18 4" />
          <path d="M18 4v9" />
          <circle cx="18" cy="14" r="1.5" />
        </svg>
      );
    case 'raw_fish':
    case 'cooked_fish':
      return <Fish className={className} style={style} />;
    case 'raw_meat':
    case 'cooked_meat':
      return <Beef className={className} style={style} />;
    case 'iron_axe':
      return <Axe className={className} style={style} />;
    case 'pickaxe':
      return <Pickaxe className={className} style={style} />;
    case 'iron_ore':
      return <Gem className={className} style={style} />;
    case 'feathers':
      return <Feather className={className} style={style} />;
    case 'herbs':
      return <Leaf className={className} style={style} />;
    case 'pine_resin':
      return <Droplets className={className} style={style} />;
    case 'healing_salve':
      return <BriefcaseMedical className={className} style={style} />;
    case 'animal_hide':
      return <Package className={className} style={style} />;
    case 'bone':
      return <Bone className={className} style={style} />;
    case 'bow':
    case 'arrows':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          style={style}
          aria-hidden="true"
        >
          <path d="M5 19 19 5" />
          <path d="M13 5h6v6" />
          <path d="M4 10c4-4 10-4 14 0" />
        </svg>
      );
    case 'shelter':
      return <Home className={className} style={style} />;
    case 'wheat':
    case 'hay_bale':
      return <Wheat className={className} style={style} />;
    case 'wheat_seeds':
    case 'flour':
      return <Package className={className} style={style} />;
    case 'hoe':
    case 'iron_hoe':
      return <Pickaxe className={className} style={style} />;
    case 'watering_can':
    case 'milk_bucket':
      return <Droplets className={className} style={style} />;
    case 'bread':
    case 'cheese':
    case 'butter':
    case 'apple_pie':
    case 'soup_stew':
      return <Package className={className} style={style} />;
    case 'raw_beef':
    case 'cooked_beef':
    case 'raw_mutton':
    case 'cooked_mutton':
    case 'raw_venison':
    case 'cooked_venison':
    case 'raw_rabbit':
    case 'cooked_rabbit':
    case 'raw_wolf_meat':
    case 'cooked_wolf_meat':
    case 'raw_bear_meat':
    case 'cooked_bear_meat':
      return <Beef className={className} style={style} />;
    case 'apple':
      return <Cherry className={className} style={style} />;
    case 'wool':
    case 'cloth':
    case 'warm_coat':
    case 'rope':
      return <Leaf className={className} style={style} />;
    case 'compass':
    case 'spyglass':
      return <Sparkles className={className} style={style} />;
    case 'gold_ore':
    case 'iron_ingot':
    case 'gold_ingot':
      return <Gem className={className} style={style} />;
    case 'iron_pickaxe':
    case 'gold_pickaxe':
    case 'gold_hoe':
      return <Pickaxe className={className} style={style} />;
    case 'gold_axe':
      return <Axe className={className} style={style} />;
    case 'leather_helmet':
    case 'leather_chestplate':
    case 'leather_leggings':
    case 'leather_boots':
    case 'iron_helmet':
    case 'iron_chestplate':
    case 'iron_leggings':
    case 'iron_boots':
    case 'gold_helmet':
    case 'gold_chestplate':
    case 'gold_leggings':
    case 'gold_boots':
      return <Shield className={className} style={style} />;
    case 'cannibal_arm':
    case 'cooked_cannibal_arm':
    case 'cannibal_leg':
    case 'cooked_cannibal_leg':
      return <Beef className={className} style={style} />;
    case 'cannibal_skull':
    case 'skull_club':
      return <Skull className={className} style={style} />;
    case 'spirit_charm':
      return <Sparkles className={className} style={style} />;
    case 'lightning_wand':
      return <Zap className={className} style={style} />;
    case 'fire_staff':
      return <Flame className={className} style={style} />;
    case 'turtle_shell':
      return <Shield className={className} style={style} />;
    default:
      return <Package className={className} style={style} />;
  }
}
