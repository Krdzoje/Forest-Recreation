import { Flame, X } from 'lucide-react';
import { countItemInSlots } from '../game/inventory';
import { COOKABLE_ITEMS, HudSnapshot, ITEM_DEFS, ItemId } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface CookingPanelProps {
  mode: 'campfire' | 'furnace';
  snapshot: HudSnapshot;
  onCookItem: (rawItemId: ItemId) => void;
  onRefuel: () => void;
  onClose: () => void;
}

/**
 * Right-side cooking & smelting panel opened with [E] on a lit Campfire, Cooking Hearth, or Stone Furnace.
 * Shows ONLY cookable items currently present in the player's inventory.
 */
export function CookingPanel({ mode, snapshot, onCookItem, onRefuel, onClose }: CookingPanelProps) {
  const { slots } = snapshot;

  const available = COOKABLE_ITEMS.filter((entry) => {
    if (entry.station === 'furnace' && mode !== 'furnace') return false;
    return countItemInSlots(slots, entry.rawItemId) > 0;
  });

  const isFurnace = mode === 'furnace';

  return (
    <aside
      aria-label={isFurnace ? 'Furnace cooking inventory' : 'Campfire cooking inventory'}
      data-testid="cooking-panel"
      className="fixed right-4 top-1/2 -translate-y-1/2 z-40 w-[280px] max-w-[calc(100vw-2rem)] rounded-[10px] border border-[#f0a44b]/45 bg-[#10130f]/95 shadow-[0_18px_48px_rgba(0,0,0,0.65)] text-[#f4f7f2]"
    >
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[#f0a44b]/25">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#3a2210] border border-[#f0a44b]/50 text-[#ffbe6b]">
            <Flame className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-xs font-bold uppercase tracking-[0.09em] text-[#ffdfa8] truncate">
              {isFurnace ? 'Stone Furnace' : 'Campfire Cooking'}
            </h2>
            <p className="text-[11px] text-[#b8c4b5] truncate">
              {isFurnace ? 'Cook meats or smelt ore' : 'Cookable items in bag'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close cooking panel"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#f4f7f2]/18 bg-[#181e18] text-[#b8c4b5] hover:text-[#f4f7f2] hover:border-[#f0a44b]/45 cursor-pointer transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3 flex flex-col gap-2 max-h-[340px] overflow-y-auto">
        {available.length === 0 ? (
          <div className="rounded-[7px] border border-[#f4f7f2]/10 bg-[#151a14] px-3 py-4 text-center">
            <p className="text-xs font-semibold text-[#e6dfd1]">No cookable items in bag</p>
            <p className="text-[11px] text-[#9aa897] mt-1 leading-relaxed">
              {isFurnace
                ? 'Bring raw meats, fish, or iron ore to cook and smelt.'
                : 'Hunt deer, rabbit, wolf, bear, cow, sheep, or catch fish to cook.'}
            </p>
          </div>
        ) : (
          available.map((entry) => {
            const qty = countItemInSlots(slots, entry.rawItemId);
            const rawDef = ITEM_DEFS[entry.rawItemId];
            return (
              <button
                key={entry.rawItemId}
                type="button"
                onClick={() => onCookItem(entry.rawItemId)}
                className="w-full flex items-center gap-2.5 p-2 rounded-[7px] border border-[#f0a44b]/28 bg-[#181a14] hover:bg-[#242014] hover:border-[#ffbe6b]/70 text-left cursor-pointer transition-colors"
              >
                <div className="w-10 h-10 shrink-0 rounded-[6px] bg-[#0e110d] border border-[#f4f7f2]/12 flex items-center justify-center">
                  <ItemIcon itemId={entry.rawItemId} className="w-7 h-7" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#f4f7f2] truncate">{rawDef.shortName}</span>
                    <span className="font-mono-num text-[11px] font-bold text-[#ffcf87] shrink-0">
                      ×{qty}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#b8c4b5] truncate">
                    → {entry.label}
                  </div>
                  <div className="text-[10px] text-[#7ed962] truncate">{entry.effectText}</div>
                </div>
              </button>
            );
          })
        )}
      </div>

      <div className="flex items-center gap-2 px-3 py-2.5 border-t border-[#f4f7f2]/10 bg-[#0d100c] rounded-b-[10px]">
        {!isFurnace && (
          <button
            type="button"
            onClick={onRefuel}
            className="flex-1 h-8 rounded-[5px] border border-[#f0a44b]/40 bg-[#2a1d11] hover:bg-[#3a2614] text-[11px] font-bold uppercase tracking-[0.06em] text-[#ffdca2] cursor-pointer transition-colors"
          >
            Refuel Fire
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className={`${isFurnace ? 'w-full' : 'px-3'} h-8 rounded-[5px] border border-[#f4f7f2]/18 bg-[#171d17] hover:bg-[#222a22] text-[11px] font-bold uppercase tracking-[0.06em] text-[#c8d4c5] cursor-pointer transition-colors`}
        >
          Done (Esc)
        </button>
      </div>
    </aside>
  );
}
