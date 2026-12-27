import { findSlotByUid } from '../game/inventory';
import { HOTBAR_SIZE, HudSnapshot, ITEM_DEFS } from '../game/types';
import { ItemIcon } from './ItemIcon';

interface HotbarOverlayProps {
  snapshot: HudSnapshot;
  isTouch: boolean;
  onSelectSlot: (idx: number) => void;
  onUseActive: () => void;
}

export function HotbarOverlay({
  snapshot,
  isTouch,
  onSelectSlot,
  onUseActive,
}: HotbarOverlayProps) {
  const { slots, hotbar, activeHotbarIdx } = snapshot;

  const activeUid = hotbar[activeHotbarIdx];
  const activeEntry = findSlotByUid(slots, activeUid);
  const activeDef = activeEntry ? ITEM_DEFS[activeEntry.slot.itemId] : null;
  const activeActionLabel = activeDef
    ? activeDef.id === 'axe'
      ? 'Chop'
      : activeDef.id === 'spear'
        ? 'Thrust'
        : activeDef.id === 'fishing_rod'
          ? snapshot.fishingState === 'bite'
            ? 'Reel!'
            : snapshot.fishingState === 'waiting'
              ? 'Reel'
              : 'Cast'
          : activeDef.id === 'lighter'
            ? 'Flick'
            : activeDef.id === 'flint_steel'
              ? 'Strike'
              : activeDef.category === 'food'
                ? 'Eat'
                : activeDef.category === 'water'
                  ? 'Drink'
                  : activeDef.category === 'medical'
                    ? 'Use'
                    : null
    : null;

  return (
    <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
      {Array.from({ length: HOTBAR_SIZE }, (_, idx) => {
        const uid = hotbar[idx];
        const found = findSlotByUid(slots, uid);
        const slot = found?.slot ?? null;
        const def = slot ? ITEM_DEFS[slot.itemId] : null;
        const isActive = activeHotbarIdx === idx;
        const hasDur = Boolean(def?.hasDurability);
        const hasFuel = Boolean(def?.hasFuel);
        const barVal = hasDur ? (slot?.durability ?? 100) : hasFuel ? (slot?.fuel ?? 0) : null;
        const isEmptyWarn = (hasDur || hasFuel) && barVal !== null && barVal <= 0;

        return (
          <button
            key={idx}
            type="button"
            onClick={() => onSelectSlot(idx)}
            title={
              def
                ? `${idx + 1}: ${def.name}${hasDur ? ` (${Math.round(barVal ?? 100)}% durability)` : hasFuel ? ` (${Math.round(barVal ?? 0)}% fuel)` : ''}`
                : `${idx + 1}: Empty hand`
            }
            className={`relative w-[52px] h-[52px] sm:w-[60px] sm:h-[60px] rounded-[6px] border flex flex-col items-center justify-center transition-all cursor-pointer select-none ${
              isActive
                ? 'border-[#7ed962] bg-[rgba(22,42,20,0.92)] ring-1 ring-[#6bc453]/65 shadow-[0_0_16px_rgba(107,196,83,0.34)]'
                : 'border-[#6bc453]/26 bg-[rgba(10,16,11,0.86)] hover:border-[#6bc453]/58'
            }`}
          >
            <span
              className={`absolute top-0.5 left-1.5 font-mono-num text-[9.5px] font-bold ${
                isActive ? 'text-[#8ee672]' : 'text-[#f4f7f2]/52'
              }`}
            >
              {idx + 1}
            </span>

            {slot && def ? (
              <>
                <ItemIcon
                  itemId={slot.itemId}
                  className={`w-8 h-8 sm:w-9 sm:h-9 shrink-0 -mt-0.5 ${isEmptyWarn ? 'opacity-45' : ''}`}
                />
                {isEmptyWarn && (
                  <span className="text-[7.5px] font-bold text-[#f09d97] uppercase leading-none">
                    {hasFuel ? 'Empty' : 'Broke'}
                  </span>
                )}
                {slot.qty > 1 && (
                  <span className="absolute bottom-1 right-1.5 font-mono-num text-[10px] font-bold text-[#f4f7f2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    {slot.qty}
                  </span>
                )}
                {barVal !== null && (
                  <div className="absolute bottom-1 left-1.5 right-1.5 h-[3px] rounded-full bg-[#f4f7f2]/18 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(0, Math.min(100, barVal))}%`,
                        backgroundColor:
                          barVal <= 22 ? '#e25c54' : hasFuel ? '#a3e072' : '#6bc453',
                      }}
                    />
                  </div>
                )}
              </>
            ) : (
              <span className="text-[9px] text-[#f4f7f2]/18">{isActive ? '' : ''}</span>
            )}
          </button>
        );
      })}

      {activeActionLabel && !isTouch && (
        <button
          type="button"
          onClick={onUseActive}
          className="hidden sm:inline-flex items-center px-3 h-11 rounded-[6px] border border-[#6bc453]/55 bg-[rgba(28,62,24,0.82)] text-[#f4f7f2] hover:bg-[rgba(38,82,32,0.92)] text-xs font-semibold cursor-pointer whitespace-nowrap"
        >
          {activeActionLabel}
          <span className="font-mono-num text-[10px] text-[#b8e8a8] ml-1.5">LMB</span>
        </button>
      )}
    </div>
  );
}
