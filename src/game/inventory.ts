import {
  HOTBAR_SIZE,
  INVENTORY_CAPACITY,
  Inventory,
  InventorySlot,
  ITEM_DEFS,
  ItemId,
  Recipe,
} from './types';

let uidSeq = 1;

function nextSlotUid(): string {
  return `slot_${Date.now().toString(36)}_${uidSeq++}`;
}

export function createEmptySlots(): (InventorySlot | null)[] {
  return Array.from({ length: INVENTORY_CAPACITY }, () => null);
}

export function createEmptyHotbar(): (string | null)[] {
  return Array.from({ length: HOTBAR_SIZE }, () => null);
}

export function cloneSlots(slots: (InventorySlot | null)[]): (InventorySlot | null)[] {
  return slots.map((s) => (s ? { ...s } : null));
}

export function countUsedSlots(slots: (InventorySlot | null)[]): number {
  let used = 0;
  for (const s of slots) {
    if (s && s.qty > 0) used++;
  }
  return used;
}

export function isInventoryFull(slots: (InventorySlot | null)[]): boolean {
  return countUsedSlots(slots) >= slots.length;
}

export function countItemInSlots(slots: (InventorySlot | null)[], itemId: ItemId): number {
  let total = 0;
  for (const s of slots) {
    if (s && s.itemId === itemId) total += s.qty;
  }
  return total;
}

export function findSlotByUid(
  slots: (InventorySlot | null)[],
  uid: string | null | undefined,
): { slot: InventorySlot; idx: number } | null {
  if (!uid) return null;
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (s && s.uid === uid) return { slot: s, idx: i };
  }
  return null;
}

export function cleanupHotbar(
  hotbar: (string | null)[],
  slots: (InventorySlot | null)[],
): (string | null)[] {
  const validUids = new Set<string>();
  for (const s of slots) {
    if (s && s.qty > 0) validUids.add(s.uid);
  }
  const seen = new Set<string>();
  return hotbar.map((uid) => {
    if (!uid || !validUids.has(uid) || seen.has(uid)) return null;
    seen.add(uid);
    return uid;
  });
}

export function assignHotbarSlot(
  hotbar: (string | null)[],
  targetHotbarIdx: number,
  uid: string | null,
): (string | null)[] {
  const next = hotbar.slice(0, HOTBAR_SIZE);
  while (next.length < HOTBAR_SIZE) next.push(null);
  if (targetHotbarIdx < 0 || targetHotbarIdx >= HOTBAR_SIZE) return next;
  if (uid) {
    const prevIdx = next.indexOf(uid);
    if (prevIdx !== -1 && prevIdx !== targetHotbarIdx) {
      // Swap so items reorder naturally
      next[prevIdx] = next[targetHotbarIdx];
    }
  }
  next[targetHotbarIdx] = uid;
  return next;
}

export function getAvailableSpaceForItem(slots: (InventorySlot | null)[], itemId: ItemId): number {
  const maxStack = ITEM_DEFS[itemId].maxStack;
  let space = 0;
  for (const s of slots) {
    if (!s) {
      space += maxStack;
    } else if (s.itemId === itemId && s.qty < maxStack) {
      space += maxStack - s.qty;
    }
  }
  return space;
}

export function addItemToSlots(
  slots: (InventorySlot | null)[],
  itemId: ItemId,
  qty: number,
  meta?: { durability?: number; fuel?: number },
): { slots: (InventorySlot | null)[]; added: number; overflow: number; lastUid: string | null } {
  const next = cloneSlots(slots);
  const def = ITEM_DEFS[itemId];
  const maxStack = def.maxStack;
  let remaining = Math.max(0, Math.floor(qty));
  let lastUid: string | null = null;
  if (remaining === 0) return { slots: next, added: 0, overflow: 0, lastUid: null };

  // 1. Fill existing compatible stacks (only for stackable non-durability/fuel items)
  if (!def.hasDurability && !def.hasFuel && maxStack > 1) {
    for (let i = 0; i < next.length && remaining > 0; i++) {
      const s = next[i];
      if (s && s.itemId === itemId && s.qty < maxStack) {
        const add = Math.min(maxStack - s.qty, remaining);
        s.qty += add;
        remaining -= add;
        lastUid = s.uid;
      }
    }
  }

  // 2. Place remaining into empty slots with initial durability/fuel metadata
  for (let i = 0; i < next.length && remaining > 0; i++) {
    if (!next[i]) {
      const add = Math.min(maxStack, remaining);
      const uid = nextSlotUid();
      const entry: InventorySlot = { uid, itemId, qty: add };
      if (def.hasDurability) {
        entry.durability = meta?.durability !== undefined ? meta.durability : 100;
      }
      if (def.hasFuel) {
        entry.fuel = meta?.fuel !== undefined ? meta.fuel : 100;
      }
      next[i] = entry;
      remaining -= add;
      lastUid = uid;
    }
  }

  const added = Math.floor(qty) - remaining;
  return { slots: next, added, overflow: remaining, lastUid };
}

export function removeItemFromSlots(
  slots: (InventorySlot | null)[],
  itemId: ItemId,
  qty: number,
): { slots: (InventorySlot | null)[]; removed: number } {
  const next = cloneSlots(slots);
  let remaining = Math.max(0, Math.floor(qty));
  for (let i = next.length - 1; i >= 0 && remaining > 0; i--) {
    const s = next[i];
    if (s && s.itemId === itemId) {
      const take = Math.min(s.qty, remaining);
      s.qty -= take;
      remaining -= take;
      if (s.qty <= 0) next[i] = null;
    }
  }
  return { slots: next, removed: Math.floor(qty) - remaining };
}

export function moveOrMergeSlot(
  slots: (InventorySlot | null)[],
  fromIdx: number,
  toIdx: number,
): { slots: (InventorySlot | null)[]; action: 'none' | 'moved' | 'merged' | 'swapped' } {
  if (
    fromIdx === toIdx ||
    fromIdx < 0 ||
    toIdx < 0 ||
    fromIdx >= slots.length ||
    toIdx >= slots.length
  ) {
    return { slots, action: 'none' };
  }

  const next = cloneSlots(slots);
  const src = next[fromIdx];
  if (!src) return { slots: next, action: 'none' };
  const dst = next[toIdx];

  if (!dst) {
    next[toIdx] = src;
    next[fromIdx] = null;
    return { slots: next, action: 'moved' };
  }

  if (dst.itemId === src.itemId) {
    const def = ITEM_DEFS[src.itemId];
    if (!def.hasDurability && !def.hasFuel && dst.qty < def.maxStack) {
      const transfer = Math.min(def.maxStack - dst.qty, src.qty);
      dst.qty += transfer;
      src.qty -= transfer;
      if (src.qty <= 0) {
        next[fromIdx] = null;
      }
      return { slots: next, action: 'merged' };
    }
  }

  next[toIdx] = src;
  next[fromIdx] = dst;
  return { slots: next, action: 'swapped' };
}

export function splitSlotStack(
  slots: (InventorySlot | null)[],
  idx: number,
): { slots: (InventorySlot | null)[]; ok: boolean; reason?: string } {
  if (idx < 0 || idx >= slots.length) return { slots, ok: false, reason: 'Invalid slot.' };
  const next = cloneSlots(slots);
  const src = next[idx];
  if (!src || src.qty < 2) return { slots: next, ok: false, reason: 'Need at least 2 items to split.' };

  const emptyIdx = next.findIndex((s) => s === null);
  if (emptyIdx === -1) return { slots: next, ok: false, reason: 'Inventory is full — free a slot first.' };

  const half = Math.floor(src.qty / 2);
  src.qty -= half;
  next[emptyIdx] = { uid: nextSlotUid(), itemId: src.itemId, qty: half };
  return { slots: next, ok: true };
}

export function removeFromSlotIndex(
  slots: (InventorySlot | null)[],
  idx: number,
  qty: number,
): {
  slots: (InventorySlot | null)[];
  removedItem: ItemId | null;
  removedQty: number;
  removedMeta?: { durability?: number; fuel?: number };
} {
  if (idx < 0 || idx >= slots.length) {
    return { slots, removedItem: null, removedQty: 0 };
  }
  const next = cloneSlots(slots);
  const src = next[idx];
  if (!src || src.qty <= 0) return { slots: next, removedItem: null, removedQty: 0 };

  const take = Math.min(src.qty, Math.max(1, Math.floor(qty)));
  const itemId = src.itemId;
  const removedMeta = { durability: src.durability, fuel: src.fuel };
  src.qty -= take;
  if (src.qty <= 0) next[idx] = null;
  return { slots: next, removedItem: itemId, removedQty: take, removedMeta };
}

export function canFitRecipeResult(slots: (InventorySlot | null)[], recipe: Recipe): boolean {
  let sim = cloneSlots(slots);
  for (const ing of recipe.ingredients) {
    sim = removeItemFromSlots(sim, ing.itemId, ing.qty).slots;
  }
  return getAvailableSpaceForItem(sim, recipe.resultItemId) >= recipe.resultQty;
}

export function canAffordRecipe(slots: (InventorySlot | null)[], recipe: Recipe): boolean {
  return recipe.ingredients.every((ing) => countItemInSlots(slots, ing.itemId) >= ing.qty);
}

export function canAffordCosts(
  slots: (InventorySlot | null)[],
  costs: { itemId: ItemId; qty: number }[],
): boolean {
  return costs.every((c) => countItemInSlots(slots, c.itemId) >= c.qty);
}

export function deriveLegacyInventory(slots: (InventorySlot | null)[]): Inventory {
  return {
    wood: countItemInSlots(slots, 'logs') + countItemInSlots(slots, 'sticks'),
    stone: countItemInSlots(slots, 'stone'),
    berries:
      countItemInSlots(slots, 'berries') +
      countItemInSlots(slots, 'blueberries') +
      countItemInSlots(slots, 'blackberries'),
    water: countItemInSlots(slots, 'water'),
    campfires: countItemInSlots(slots, 'campfire'),
    shelters: countItemInSlots(slots, 'shelter'),
    hasAxe: slots.some((s) => s && s.itemId === 'axe' && (s.durability ?? 100) > 0),
  };
}

export function migrateV1InventoryToSlots(inv: Inventory): (InventorySlot | null)[] {
  let slots = createEmptySlots();
  if (inv.wood > 0) slots = addItemToSlots(slots, 'logs', inv.wood).slots;
  if (inv.stone > 0) slots = addItemToSlots(slots, 'stone', inv.stone).slots;
  if (inv.berries > 0) slots = addItemToSlots(slots, 'berries', inv.berries).slots;
  if (inv.water > 0) slots = addItemToSlots(slots, 'water', inv.water).slots;
  if (inv.campfires > 0) slots = addItemToSlots(slots, 'campfire', inv.campfires).slots;
  if (inv.shelters > 0) slots = addItemToSlots(slots, 'shelter', inv.shelters).slots;
  if (inv.hasAxe) slots = addItemToSlots(slots, 'axe', 1, { durability: 100 }).slots;
  return slots;
}

/** Migrate legacy V2 item IDs ('wood' -> 'logs', 'branches' -> 'sticks') cleanly and preserve durability/fuel. */
export function sanitizeSlots(raw: unknown): (InventorySlot | null)[] {
  const out = createEmptySlots();
  if (!Array.isArray(raw)) return out;
  for (let i = 0; i < Math.min(raw.length, INVENTORY_CAPACITY); i++) {
    const entry = raw[i] as (Partial<InventorySlot> & { itemId?: string }) | null;
    if (!entry || typeof entry.itemId !== 'string' || typeof entry.qty !== 'number' || entry.qty <= 0) {
      continue;
    }
    let mappedId: string = entry.itemId;
    if (mappedId === 'wood') mappedId = 'logs';
    if (mappedId === 'branches') mappedId = 'sticks';
    if (!(mappedId in ITEM_DEFS)) continue;
    const id = mappedId as ItemId;
    const def = ITEM_DEFS[id];
    const slot: InventorySlot = {
      uid: typeof entry.uid === 'string' ? entry.uid : nextSlotUid(),
      itemId: id,
      qty: Math.min(def.maxStack, Math.floor(entry.qty)),
    };
    if (def.hasDurability) {
      slot.durability = typeof entry.durability === 'number' ? Math.max(0, Math.min(100, entry.durability)) : 100;
    }
    if (def.hasFuel) {
      slot.fuel = typeof entry.fuel === 'number' ? Math.max(0, Math.min(100, entry.fuel)) : 80;
    }
    out[i] = slot;
  }
  return out;
}
