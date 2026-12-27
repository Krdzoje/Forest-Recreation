import {
  Backpack,
  Check,
  Hammer,
  MoveHorizontal,
  PackageOpen,
  Scissors,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { canFitRecipeResult, countItemInSlots, findSlotByUid } from '../game/inventory';
import {
  ARMOR_DEFS,
  ArmorSlotId,
  CraftableId,
  createEmptyArmorState,
  HOTBAR_SIZE,
  HudSnapshot,
  ITEM_DEFS,
  RECIPES,
  StructureType,
} from '../game/types';
import { ItemIcon } from './ItemIcon';
import { SurvivorPaperDoll } from './SurvivorPaperDoll';

export type InventorySection = 'inventory' | 'crafting' | 'equipment';

interface InventoryCraftingViewProps {
  section: InventorySection;
  snapshot: HudSnapshot;
  isTouch: boolean;
  onSelectSection: (section: InventorySection) => void;
  onMoveSlot: (fromIdx: number, toIdx: number) => void;
  onSplitSlot: (idx: number) => void;
  onDropSlot: (idx: number, qty: number) => void;
  onUseSlot: (idx: number) => void;
  onAssignHotbar: (slotIdx: number, hotbarIdx: number) => void;
  onSelectHotbar?: (hotbarIdx: number) => void;
  onCraft: (id: CraftableId) => { ok: boolean; message: string };
  onStartPlacement: (type: StructureType) => void;
  onEquipArmor?: (slotIdx: number) => void;
  onUnequipArmor?: (armorSlot: ArmorSlotId) => void;
}

export function InventoryCraftingView({
  section,
  snapshot,
  isTouch,
  onSelectSection,
  onMoveSlot,
  onSplitSlot,
  onDropSlot,
  onUseSlot,
  onAssignHotbar,
  onSelectHotbar,
  onCraft,
  onStartPlacement,
  onEquipArmor,
  onUnequipArmor,
}: InventoryCraftingViewProps) {
  const { slots, hotbar, activeHotbarIdx, capacity, usedSlots, equippedTool } = snapshot;
  const armorSlots = snapshot.armorSlots ?? createEmptyArmorState();
  const bagFull = usedSlots >= capacity;

  const [selectedIdx, setSelectedIdx] = useState<number | null>(() => {
    const first = slots.findIndex((s) => s !== null);
    return first >= 0 ? first : null;
  });
  const [moveArmed, setMoveArmed] = useState(false);
  const [dragFromIdx, setDragFromIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const [selectedRecipeId, setSelectedRecipeId] = useState<CraftableId>('axe');
  const [recipeFilter, setRecipeFilter] = useState<'all' | 'tool' | 'armor' | 'farming' | 'food' | 'medical'>('all');
  const [craftFeedback, setCraftFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const selectedSlot = selectedIdx !== null ? slots[selectedIdx] : null;
  const selectedDef = selectedSlot ? ITEM_DEFS[selectedSlot.itemId] : null;
  const filteredRecipes = useMemo(
    () => (recipeFilter === 'all' ? RECIPES : RECIPES.filter((r) => r.category === recipeFilter)),
    [recipeFilter],
  );
  const selectedRecipe = useMemo(
    () => RECIPES.find((r) => r.id === selectedRecipeId) ?? RECIPES[0],
    [selectedRecipeId],
  );

  const handleSelectRecipe = (id: CraftableId) => {
    setSelectedRecipeId(id);
    setCraftFeedback(null);
  };

  useEffect(() => {
    if (selectedIdx !== null && !slots[selectedIdx]) {
      setMoveArmed(false);
    }
  }, [selectedIdx, slots]);

  const handleSlotClick = (idx: number) => {
    const clicked = slots[idx];

    if (moveArmed && selectedIdx !== null && selectedIdx !== idx) {
      onMoveSlot(selectedIdx, idx);
      setSelectedIdx(idx);
      setMoveArmed(false);
      return;
    }

    if (isTouch && selectedIdx !== null && selectedIdx !== idx && slots[selectedIdx]) {
      onMoveSlot(selectedIdx, idx);
      setSelectedIdx(idx);
      setMoveArmed(false);
      return;
    }

    if (selectedIdx === idx) {
      setSelectedIdx(null);
      setMoveArmed(false);
      return;
    }

    if (clicked) {
      setSelectedIdx(idx);
      setMoveArmed(false);
    } else if (selectedIdx !== null && slots[selectedIdx]) {
      onMoveSlot(selectedIdx, idx);
      setSelectedIdx(idx);
      setMoveArmed(false);
    }
  };

  const handleDragStart = (idx: number, e: React.DragEvent<HTMLButtonElement>) => {
    if (!slots[idx]) {
      e.preventDefault();
      return;
    }
    setDragFromIdx(idx);
    setSelectedIdx(idx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
  };

  const handleDrop = (targetIdx: number, e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('text/plain');
    const fromIdx =
      dragFromIdx !== null ? dragFromIdx : Number.isFinite(parseInt(raw, 10)) ? parseInt(raw, 10) : -1;
    setDragOverIdx(null);
    setDragFromIdx(null);
    if (fromIdx >= 0 && fromIdx !== targetIdx && slots[fromIdx]) {
      onMoveSlot(fromIdx, targetIdx);
      setSelectedIdx(targetIdx);
      setMoveArmed(false);
    }
  };

  const recipeHasSpace = canFitRecipeResult(slots, selectedRecipe);
  const hasAllIngredients = selectedRecipe.ingredients.every(
    (ing) => countItemInSlots(slots, ing.itemId) >= ing.qty,
  );
  const canCraftNow = hasAllIngredients && recipeHasSpace;

  const handleCraftSubmit = (recipeId: CraftableId = selectedRecipe.id) => {
    const result = onCraft(recipeId);
    setCraftFeedback(result);
  };

  const handleEquipSelected = () => {
    if (selectedIdx === null || !selectedSlot) return;
    onAssignHotbar(selectedIdx, activeHotbarIdx);
    onSelectHotbar?.(activeHotbarIdx);
  };

  const useActionLabel = selectedDef
    ? ARMOR_DEFS[selectedDef.id]
      ? 'Wear'
      : selectedDef.category === 'tool'
        ? equippedTool === selectedDef.id
          ? 'Unequip'
          : 'Use'
        : selectedDef.category === 'structure'
          ? 'Place'
          : selectedDef.category === 'water'
            ? 'Drink'
            : selectedDef.category === 'food'
              ? 'Eat'
              : selectedDef.category === 'medical'
                ? 'Use'
                : null
    : null;

  const equipmentTools = useMemo(
    () =>
      slots
        .map((s, idx) => ({ slot: s, idx }))
        .filter((e): e is { slot: NonNullable<typeof e.slot>; idx: number } =>
          Boolean(e.slot && ITEM_DEFS[e.slot.itemId].category === 'tool'),
        ),
    [slots],
  );

  return (
    <div className="flex flex-col gap-3.5">
      {/* Reference-Matched 3-Tab Header: INVENTORY | CRAFTING | EQUIPMENT + Capacity */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-[#6bc453]/20">
        <div className="grid grid-cols-3 gap-1.5 flex-1 min-w-[240px] max-w-[440px]">
          {([
            { id: 'inventory', label: 'Inventory', Icon: Backpack },
            { id: 'crafting', label: 'Crafting', Icon: Hammer },
            { id: 'equipment', label: 'Equipment', Icon: Shield },
          ] as const).map(({ id, label, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectSection(id)}
                className={`inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-[5px] border text-[11.5px] font-bold uppercase tracking-[0.09em] cursor-pointer transition-colors ${
                  active
                    ? 'border-[#7ed962] bg-[#316826] text-[#f4f7f2] shadow-[0_0_12px_rgba(107,196,83,0.28)]'
                    : 'border-[#6bc453]/22 bg-[#121c14] text-[#b8c4b5] hover:border-[#6bc453]/55 hover:text-[#f4f7f2]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs">
          {bagFull && <span className="text-[#f5b4b0] font-semibold">Bag Full</span>}
          <span
            className={`font-mono-num text-[14px] font-bold ${
              bagFull ? 'text-[#f5b4b0]' : 'text-[#f4f7f2]'
            }`}
          >
            {usedSlots} <span className="text-[#8f9f8c] font-normal">/ {capacity}</span>
          </span>
        </div>
      </div>

      {/* TAB 1: 5×6 INVENTORY GRID + RIGHT INSPECTOR */}
      {section === 'inventory' && (
        <div className="grid grid-cols-1 md:grid-cols-[1fr_248px] gap-3.5">
          <div className="flex flex-col gap-2.5">
            {bagFull && (
              <div className="rounded-[6px] border border-[#d95f56]/45 bg-[rgba(48,18,18,0.75)] px-3 py-2 text-xs text-[#f5b8b4]">
                Inventory is full ({usedSlots}/{capacity}). Drop or consume an item to free space.
              </div>
            )}

            {/* 5×6 Grid matching reference screenshot */}
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {slots.map((slot, idx) => {
                const isSelected = selectedIdx === idx;
                const isDragTarget = dragOverIdx === idx;
                const def = slot ? ITEM_DEFS[slot.itemId] : null;
                const isEquipped = Boolean(slot && def?.category === 'tool' && equippedTool === slot.itemId);
                const hotbarIdx = slot ? hotbar.indexOf(slot.uid) : -1;
                const hasDur = Boolean(def?.hasDurability);
                const hasFuel = Boolean(def?.hasFuel);
                const meterVal = hasDur ? (slot?.durability ?? 100) : hasFuel ? (slot?.fuel ?? 0) : null;
                const isEmptyMeter = meterVal !== null && meterVal <= 0;

                return (
                  <button
                    key={idx}
                    type="button"
                    draggable={Boolean(slot)}
                    onClick={() => handleSlotClick(idx)}
                    onDragStart={(e) => handleDragStart(idx, e)}
                    onDragEnd={() => {
                      setDragFromIdx(null);
                      setDragOverIdx(null);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverIdx !== idx) setDragOverIdx(idx);
                    }}
                    onDragLeave={() => {
                      if (dragOverIdx === idx) setDragOverIdx(null);
                    }}
                    onDrop={(e) => handleDrop(idx, e)}
                    title={def ? `${def.name} (×${slot!.qty})` : 'Empty slot'}
                    className={`relative aspect-square rounded-[6px] border flex flex-col items-center justify-center p-1 transition-all select-none cursor-pointer ${
                      isDragTarget
                        ? 'border-[#7ed962] bg-[#2a5422]/45'
                        : isSelected
                          ? 'border-[#7ed962] bg-[#1b3319] shadow-[0_0_12px_rgba(107,196,83,0.3)]'
                          : slot
                            ? 'border-[#6bc453]/22 bg-[#131d15] hover:border-[#6bc453]/58 hover:bg-[#19281c]'
                            : 'border-[#f4f7f2]/10 bg-[#0d140f] hover:border-[#6bc453]/30'
                    }`}
                  >
                    {slot && def ? (
                      <>
                        {hotbarIdx >= 0 ? (
                          <span className="absolute top-0.5 left-1 font-mono-num text-[9px] font-bold text-[#8ee672]">
                            {hotbarIdx + 1}
                          </span>
                        ) : isEquipped ? (
                          <span className="absolute top-0.5 left-1 text-[8px] font-bold uppercase text-[#8ee672]">
                            EQ
                          </span>
                        ) : null}
                        <ItemIcon
                          itemId={slot.itemId}
                          className={`w-8 h-8 sm:w-9 sm:h-9 shrink-0 ${isEmptyMeter ? 'opacity-45' : ''}`}
                        />
                        {slot.qty > 1 && (
                          <span className="absolute bottom-1 right-1.5 font-mono-num text-[10.5px] font-bold text-[#f4f7f2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                            {slot.qty}
                          </span>
                        )}
                        {meterVal !== null && (
                          <div className="absolute bottom-1 left-1.5 right-1.5 h-[3px] rounded-full bg-[#f4f7f2]/16 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(0, Math.min(100, meterVal))}%`,
                                backgroundColor: meterVal <= 22 ? '#e25c54' : '#6bc453',
                              }}
                            />
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="text-[9px] text-[#f4f7f2]/15">{moveArmed ? 'Move' : ''}</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] text-[#8f9f8c]">
              {isTouch
                ? selectedSlot && selectedDef
                  ? `Selected ${selectedDef.shortName} — tap another slot to move or merge.`
                  : 'Tap an item to inspect. Tap another slot to move or merge stacks.'
                : moveArmed && selectedDef
                  ? `Click any slot to move ${selectedDef.shortName}.`
                  : 'Drag items between slots to rearrange or combine stacks.'}
            </div>
          </div>

          {/* Right Inspector Card matching reference screenshot */}
          <div className="rounded-[7px] border border-[#6bc453]/26 bg-[#111a12] p-4 flex flex-col justify-between gap-3.5 min-h-[280px]">
            {selectedSlot && selectedDef && selectedIdx !== null ? (
              <>
                <div className="flex flex-col gap-2.5">
                  <div>
                    <h3 className="text-[17px] font-bold text-[#f4f7f2] leading-tight">
                      {selectedDef.shortName}
                    </h3>
                    <div className="text-[11px] text-[#8f9f8c] capitalize mt-0.5">
                      {selectedDef.category} ·{' '}
                      <span className="font-mono-num text-[#dce4d9]">
                        {selectedSlot.qty}/{selectedDef.maxStack}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-[#c7d3c4] leading-relaxed">
                    {selectedDef.description}
                  </p>

                  {/* Large crisp 3D preview centered like reference */}
                  <div className="my-1 py-3 rounded-[6px] border border-[#6bc453]/14 bg-[#0b120c] flex items-center justify-center">
                    <ItemIcon itemId={selectedSlot.itemId} className="w-20 h-20 sm:w-24 sm:h-24" />
                  </div>

                  {selectedDef.effectText && (
                    <div className="text-[11.5px] font-semibold text-[#8ee672]">
                      {selectedDef.effectText}
                    </div>
                  )}

                  {(selectedDef.hasDurability || selectedDef.hasFuel) && (
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="text-[#b8c4b5] shrink-0">
                        {selectedDef.hasFuel ? 'Fuel:' : 'Durability:'}
                      </span>
                      <div className="flex-1 h-[6px] rounded-full bg-[#f4f7f2]/14 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(0, Math.min(100, (selectedDef.hasFuel ? selectedSlot.fuel : selectedSlot.durability) ?? 0))}%`,
                            backgroundColor:
                              ((selectedDef.hasFuel ? selectedSlot.fuel : selectedSlot.durability) ?? 0) <= 22
                                ? '#e25c54'
                                : '#6bc453',
                          }}
                        />
                      </div>
                      <span className="font-mono-num text-[#f4f7f2] font-semibold shrink-0">
                        {Math.round((selectedDef.hasFuel ? selectedSlot.fuel : selectedSlot.durability) ?? 0)}%
                      </span>
                    </div>
                  )}
                </div>

                {/* Action buttons matching reference: EQUIP / USE / DROP + Move/Split */}
                <div className="flex flex-col gap-1.5 pt-2 border-t border-[#6bc453]/16">
                  {selectedDef.equippable && (
                    <button
                      type="button"
                      onClick={handleEquipSelected}
                      className="w-full h-9 rounded-[5px] border border-[#7ed962] bg-[#316826] text-[#f4f7f2] text-xs font-bold uppercase tracking-[0.1em] hover:bg-[#3d822f] cursor-pointer"
                    >
                      Equip
                    </button>
                  )}

                  {useActionLabel && (
                    <button
                      type="button"
                      onClick={() => onUseSlot(selectedIdx)}
                      className="w-full h-9 rounded-[5px] border border-[#6bc453]/30 bg-[#1a281c] text-[#f4f7f2] text-xs font-bold uppercase tracking-[0.1em] hover:border-[#6bc453]/70 cursor-pointer"
                    >
                      {useActionLabel}
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onDropSlot(selectedIdx, 1)}
                      className="h-8 rounded-[5px] border border-[#f4f7f2]/16 bg-[#171f18] text-[#dce4d9] text-[11px] font-semibold uppercase tracking-[0.06em] hover:border-[#d95f56]/60 hover:text-[#f5b4b0] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Drop
                    </button>
                    <button
                      type="button"
                      disabled={selectedSlot.qty < 2 || bagFull}
                      onClick={() => onSplitSlot(selectedIdx)}
                      className={`h-8 rounded-[5px] border text-[11px] font-semibold uppercase tracking-[0.06em] inline-flex items-center justify-center gap-1 ${
                        selectedSlot.qty >= 2 && !bagFull
                          ? 'border-[#f4f7f2]/16 bg-[#171f18] text-[#dce4d9] hover:border-[#6bc453]/55 cursor-pointer'
                          : 'border-[#f4f7f2]/8 bg-[#101611] text-[#f4f7f2]/25 cursor-not-allowed'
                      }`}
                    >
                      <Scissors className="w-3 h-3" /> Split
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setMoveArmed((v) => !v)}
                      className={`h-7 px-2 rounded border text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                        moveArmed
                          ? 'border-[#7ed962] bg-[#2a5422] text-[#f4f7f2]'
                          : 'border-[#f4f7f2]/12 text-[#8f9f8c] hover:text-[#f4f7f2]'
                      }`}
                    >
                      <MoveHorizontal className="w-3 h-3" />
                      {moveArmed ? 'Cancel' : 'Move'}
                    </button>
                    {selectedDef.equippable && (
                      <div className="flex-1 grid grid-cols-5 gap-1">
                        {Array.from({ length: HOTBAR_SIZE }, (_, hIdx) => {
                          const assignedHere = hotbar[hIdx] === selectedSlot.uid;
                          return (
                            <button
                              key={hIdx}
                              type="button"
                              onClick={() => onAssignHotbar(selectedIdx, hIdx)}
                              title={`Assign to hotbar slot ${hIdx + 1}`}
                              className={`h-7 rounded border text-[10px] font-mono-num font-bold cursor-pointer ${
                                assignedHere
                                  ? 'border-[#7ed962] bg-[#316826] text-[#f4f7f2]'
                                  : 'border-[#6bc453]/20 text-[#b8c4b5] hover:border-[#6bc453]/65'
                              }`}
                            >
                              {hIdx + 1}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="m-auto flex flex-col items-center text-center gap-2 text-[#8f9f8c] py-8">
                <PackageOpen className="w-8 h-8 stroke-[1.5] text-[#6bc453]/55" />
                <div className="text-xs max-w-[180px] leading-relaxed">
                  Select an item slot to inspect details, equip to hotbar, consume, split, or drop.
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SIMPLE 1-CLICK CRAFTING */}
      {section === 'crafting' && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap gap-1">
              {([
                { id: 'all', label: 'All' },
                { id: 'tool', label: 'Tools' },
                { id: 'armor', label: 'Armor' },
                { id: 'farming', label: 'Farm' },
                { id: 'food', label: 'Food' },
                { id: 'medical', label: 'Med' },
              ] as const).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setRecipeFilter(cat.id);
                    const nextList = cat.id === 'all' ? RECIPES : RECIPES.filter((r) => r.category === cat.id);
                    if (nextList.length > 0 && !nextList.some((r) => r.id === selectedRecipeId)) {
                      handleSelectRecipe(nextList[0].id);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-[5px] border text-[11px] font-bold uppercase tracking-[0.06em] cursor-pointer ${
                    recipeFilter === cat.id
                      ? 'border-[#7ed962] bg-[#316826] text-[#f4f7f2]'
                      : 'border-[#6bc453]/22 bg-[#0d140f] text-[#b8c4b5] hover:text-[#f4f7f2]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            {craftFeedback && (
              <div
                className={`rounded-[5px] border px-2.5 py-1 text-xs flex items-center gap-1.5 ${
                  craftFeedback.ok
                    ? 'border-[#6bc453]/50 bg-[#162916] text-[#c6f0b9]'
                    : 'border-[#d95f56]/50 bg-[#2a1515] text-[#f5b4b0]'
                }`}
              >
                {craftFeedback.ok && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span>{craftFeedback.message}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[410px] overflow-y-auto forest-scroll pr-1">
            {filteredRecipes.map((recipe) => {
              const hasMaterials = recipe.ingredients.every(
                (ing) => countItemInSlots(slots, ing.itemId) >= ing.qty,
              );
              const fits = canFitRecipeResult(slots, recipe);
              const ready = hasMaterials && fits;
              const isSelected = recipe.id === selectedRecipeId;

              return (
                <div
                  key={recipe.id}
                  onClick={() => handleSelectRecipe(recipe.id)}
                  className={`rounded-[7px] border p-3 flex flex-col justify-between gap-2.5 transition-colors cursor-pointer ${
                    ready
                      ? 'border-[#6bc453]/48 bg-[#142216] hover:border-[#7ed962]'
                      : isSelected
                        ? 'border-[#6bc453]/35 bg-[#121d14]'
                        : 'border-[#6bc453]/18 bg-[#101811] hover:border-[#6bc453]/35'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-[5px] border border-[#6bc453]/22 bg-[#0b120c] flex items-center justify-center shrink-0">
                      <ItemIcon itemId={recipe.resultItemId} className="w-8 h-8" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-[#f4f7f2] truncate">
                          {recipe.name}
                        </span>
                        {recipe.resultQty > 1 && (
                          <span className="font-mono-num text-[10px] text-[#8ee672] shrink-0">×{recipe.resultQty}</span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {recipe.ingredients.map((ing) => {
                          const owned = countItemInSlots(slots, ing.itemId);
                          const ok = owned >= ing.qty;
                          return (
                            <span
                              key={ing.itemId}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] border text-[10px] ${
                                ok
                                  ? 'border-[#6bc453]/40 bg-[#162916] text-[#c6f0b9]'
                                  : 'border-[#d95f56]/35 bg-[#231414] text-[#f5b4b0]'
                              }`}
                            >
                              <ItemIcon itemId={ing.itemId} className="w-3 h-3" />
                              <span className="font-mono-num font-bold">
                                {owned}/{ing.qty}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!ready}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCraftSubmit(recipe.id);
                    }}
                    className={`w-full inline-flex items-center justify-center gap-1.5 h-8 rounded-[5px] text-[11px] font-bold uppercase tracking-[0.08em] transition-colors ${
                      ready
                        ? 'border border-[#7ed962] bg-[#316826] text-[#f4f7f2] hover:bg-[#3d822f] cursor-pointer'
                        : 'border border-[#f4f7f2]/10 bg-[#151e16] text-[#f4f7f2]/32 cursor-not-allowed'
                    }`}
                  >
                    <Hammer className="w-3 h-3" />
                    {!hasMaterials ? 'Need Items' : !fits ? 'Bag Full' : 'Craft'}
                  </button>
                </div>
              );
            })}
          </div>
          {canCraftNow && (
            <div className="text-[11px] text-[#8ee672]">
              Tip: One click on any green Craft button consumes ingredients immediately.
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MINECRAFT-STYLE EQUIPMENT LOADOUT */}
      {section === 'equipment' && (() => {
        const armorVal = Math.max(0, Math.min(100, Math.round(snapshot.stats.armor ?? 0)));
        const armorOrder: Array<{ id: ArmorSlotId; label: string; glyph: ReactNode }> = [
          {
            id: 'head',
            label: 'Helmet',
            glyph: (
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#6bc453]/45" fill="none" stroke="currentColor" strokeWidth={1.7}>
                <path d="M4 15v-3a8 8 0 0 1 16 0v3h-4v-3H8v3H4Z" />
              </svg>
            ),
          },
          {
            id: 'chest',
            label: 'Chestplate',
            glyph: (
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#6bc453]/45" fill="none" stroke="currentColor" strokeWidth={1.7}>
                <path d="M7 4h10l3 4-3 3v9H7v-9L4 8l3-4Z" />
              </svg>
            ),
          },
          {
            id: 'legs',
            label: 'Pants',
            glyph: (
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#6bc453]/45" fill="none" stroke="currentColor" strokeWidth={1.7}>
                <path d="M6 4h12v16h-4v-9h-4v9H6V4Z" />
              </svg>
            ),
          },
          {
            id: 'feet',
            label: 'Boots',
            glyph: (
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#6bc453]/45" fill="none" stroke="currentColor" strokeWidth={1.7}>
                <path d="M4 11h5v5h3v3H4v-8Zm11 0h5v8h-8v-3h3v-5Z" />
              </svg>
            ),
          },
        ];

        const packArmorItems = slots
          .map((s, idx) => ({ slot: s, idx }))
          .filter((e): e is { slot: NonNullable<typeof e.slot>; idx: number } =>
            Boolean(e.slot && ARMOR_DEFS[e.slot.itemId]),
          );

        return (
          <div className="flex flex-col gap-3.5">
            <div className="grid grid-cols-1 md:grid-cols-[120px_1fr_210px] gap-3">
              {/* Left Column: 4 Minecraft-style Armor Slots */}
              <div className="grid grid-cols-4 md:grid-cols-1 gap-2">
                {armorOrder.map(({ id, label, glyph }) => {
                  const worn = armorSlots[id];
                  const def = worn ? ITEM_DEFS[worn.itemId] : null;
                  const armorInfo = worn ? ARMOR_DEFS[worn.itemId] : null;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => worn && onUnequipArmor?.(id)}
                      title={worn && def ? `${def.name} — click to unequip` : `${label} slot (empty)`}
                      className={`h-[54px] rounded-[6px] border px-2 flex items-center gap-2 transition-colors ${
                        worn
                          ? 'border-[#7ed962]/75 bg-[#192b1a] hover:border-[#f09d97] cursor-pointer'
                          : 'border-dashed border-[#6bc453]/28 bg-[#0b120c] cursor-default'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-[4px] bg-[#111a12] flex items-center justify-center shrink-0">
                        {worn ? <ItemIcon itemId={worn.itemId} className="w-7 h-7" /> : glyph}
                      </div>
                      <div className="min-w-0 text-left hidden md:block">
                        <div className="text-[9.5px] uppercase tracking-[0.06em] text-[#8f9f8c] leading-none">
                          {label}
                        </div>
                        <div className="text-[11px] font-bold text-[#f4f7f2] truncate mt-0.5">
                          {armorInfo ? `+${armorInfo.defense}` : 'Empty'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Center Column: Full-Skin Survivor Preview */}
              <div className="flex flex-col gap-2">
                <SurvivorPaperDoll armorSlots={armorSlots} equippedTool={equippedTool} />
                <div className="rounded-[6px] border border-[#6bc453]/24 bg-[#0d150e] px-3 py-2 flex items-center gap-2.5">
                  <Shield className="w-4 h-4 text-[#8fd4eb] shrink-0" />
                  <div className="flex-1">
                    <div className="flex justify-between text-[10.5px] font-bold mb-1">
                      <span className="text-[#dce4d9] uppercase tracking-[0.06em]">Armor Defense</span>
                      <span className="font-mono-num text-[#8fd4eb]">{armorVal} / 100</span>
                    </div>
                    <div className="h-[6px] rounded-full bg-[#f4f7f2]/12 overflow-hidden">
                      <div className="h-full rounded-full bg-[#7fd4ee]" style={{ width: `${armorVal}%` }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Active Tool & Charm */}
              <div className="rounded-[7px] border border-[#6bc453]/24 bg-[#111a12] p-3 flex flex-col gap-2.5">
                <div className="rounded-[6px] border border-[#6bc453]/22 bg-[#0b120c] p-2.5 flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-[5px] border border-[#6bc453]/26 bg-[#142216] flex items-center justify-center shrink-0">
                    {equippedTool ? (
                      <ItemIcon itemId={equippedTool} className="w-8 h-8" />
                    ) : (
                      <Shield className="w-4 h-4 text-[#6bc453]/45" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-[0.08em] text-[#8f9f8c]">Right Hand</div>
                    <div className="text-xs font-bold text-[#f4f7f2] truncate">
                      {equippedTool ? ITEM_DEFS[equippedTool].shortName : 'Empty Hands'}
                    </div>
                  </div>
                </div>

                <div className="rounded-[6px] border border-[#6bc453]/20 bg-[#0b120c] p-2.5 flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-[5px] border border-[#6bc453]/24 bg-[#142216] flex items-center justify-center shrink-0">
                    <Sparkles className={`w-4 h-4 ${snapshot.charmActive ? 'text-[#66e5ff]' : 'text-[#8f9f8c]/45'}`} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-[0.08em] text-[#8f9f8c]">Spirit Charm</div>
                    <div className={`text-xs font-bold ${snapshot.charmActive ? 'text-[#66e5ff]' : 'text-[#8f9f8c]'}`}>
                      {snapshot.charmActive ? '+35% Wand Power' : 'Not Carried'}
                    </div>
                  </div>
                </div>

                <div className="text-[10.5px] text-[#8f9f8c] leading-relaxed mt-auto">
                  Click any armor piece below to equip it into its matching slot, or click a worn slot on the left to remove it.
                </div>
              </div>
            </div>

            {/* Bottom Pack Armor & Gear Quick-Equip Grid */}
            <div className="rounded-[7px] border border-[#6bc453]/24 bg-[#111a12] p-3 flex flex-col gap-2">
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#f4f7f2]">
                Armor &amp; Tools in Pack ({packArmorItems.length + equipmentTools.filter((e) => !ARMOR_DEFS[e.slot.itemId]).length})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[150px] overflow-y-auto forest-scroll pr-1">
                {[...packArmorItems, ...equipmentTools.filter((e) => !ARMOR_DEFS[e.slot.itemId])].map(({ slot, idx }) => {
                  const def = ITEM_DEFS[slot.itemId];
                  const isArmor = Boolean(ARMOR_DEFS[slot.itemId]);
                  const isEq = !isArmor && equippedTool === slot.itemId;
                  return (
                    <button
                      key={slot.uid}
                      type="button"
                      onClick={() => {
                        if (isArmor) {
                          if (onEquipArmor) onEquipArmor(idx);
                          else onUseSlot(idx);
                        } else {
                          onAssignHotbar(idx, activeHotbarIdx);
                          onSelectHotbar?.(activeHotbarIdx);
                        }
                      }}
                      className={`rounded-[6px] border p-2 flex items-center gap-2 text-left cursor-pointer ${
                        isEq
                          ? 'border-[#7ed962] bg-[#1a3019]'
                          : 'border-[#6bc453]/22 bg-[#0d140f] hover:border-[#7ed962]'
                      }`}
                    >
                      <ItemIcon itemId={slot.itemId} className="w-7 h-7 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-[#f4f7f2] truncate">{def.shortName}</div>
                        <div className="text-[9.5px] uppercase text-[#8ee672]">
                          {isArmor ? `Equip ${ARMOR_DEFS[slot.itemId]!.slot}` : isEq ? 'Held' : 'Hold'}
                        </div>
                      </div>
                    </button>
                  );
                })}
                {packArmorItems.length === 0 && equipmentTools.length === 0 && (
                  <div className="col-span-full text-center text-xs text-[#8f9f8c] py-3">
                    Craft Leather, Iron, or Gold armor in Crafting to wear it here.
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Bottom 5-Slot Hotbar Preview inside Modal matching reference screenshot */}
      <div className="pt-2.5 border-t border-[#6bc453]/18 flex items-center justify-center gap-2">
        {Array.from({ length: HOTBAR_SIZE }, (_, hIdx) => {
          const found = findSlotByUid(slots, hotbar[hIdx]);
          const hSlot = found?.slot ?? null;
          const isAct = hIdx === activeHotbarIdx;
          return (
            <button
              key={hIdx}
              type="button"
              onClick={() => {
                if (selectedIdx !== null && slots[selectedIdx]) {
                  onAssignHotbar(selectedIdx, hIdx);
                } else {
                  onSelectHotbar?.(hIdx);
                }
              }}
              title={
                selectedIdx !== null && slots[selectedIdx]
                  ? `Assign selected item to Hotbar ${hIdx + 1}`
                  : `Hotbar Slot ${hIdx + 1}`
              }
              className={`relative w-[52px] h-[52px] sm:w-[58px] sm:h-[58px] rounded-[6px] border flex items-center justify-center cursor-pointer transition-colors ${
                isAct
                  ? 'border-[#7ed962] bg-[#1b3319] shadow-[0_0_12px_rgba(107,196,83,0.3)]'
                  : 'border-[#6bc453]/22 bg-[#0d140f] hover:border-[#6bc453]/58'
              }`}
            >
              <span
                className={`absolute top-0.5 left-1.5 font-mono-num text-[9px] font-bold ${
                  isAct ? 'text-[#8ee672]' : 'text-[#8f9f8c]'
                }`}
              >
                {hIdx + 1}
              </span>
              {hSlot && <ItemIcon itemId={hSlot.itemId} className="w-8 h-8 sm:w-9 sm:h-9" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
