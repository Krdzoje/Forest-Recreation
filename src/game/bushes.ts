/**
 * Pure game rules for berry bush regrowth (2 in-game days = 48 hours),
 * bush breaking, and surface boulder mining drops (no surface iron ore).
 */

export const BERRY_REGROW_DAYS = 2;
export const BERRY_REGROW_HOURS = BERRY_REGROW_DAYS * 24;

export function getTotalGameHours(day: number, timeOfDay: number): number {
  const safeDay = Number.isFinite(day) ? Math.max(1, day) : 1;
  const safeHour = Number.isFinite(timeOfDay) ? Math.max(0, timeOfDay) : 0;
  return (safeDay - 1) * 24 + safeHour;
}

export function computeBerryRegrowHour(day: number, timeOfDay: number): number {
  return getTotalGameHours(day, timeOfDay) + BERRY_REGROW_HOURS;
}

export function shouldBerryRegrow(
  regrowAtHours: number | undefined,
  currentTotalHours: number,
  broken?: boolean,
): boolean {
  if (broken) return false;
  if (typeof regrowAtHours !== 'number' || !Number.isFinite(regrowAtHours)) return false;
  return currentTotalHours >= regrowAtHours;
}

export function formatRegrowRemaining(
  regrowAtHours: number | undefined,
  currentTotalHours: number,
): string {
  if (typeof regrowAtHours !== 'number' || !Number.isFinite(regrowAtHours)) {
    return `${BERRY_REGROW_DAYS} days`;
  }
  const remHours = Math.max(0, Math.ceil(regrowAtHours - currentTotalHours));
  if (remHours <= 0) return 'soon';
  const days = Math.floor(remHours / 24);
  const hours = remHours % 24;
  if (days > 0 && hours > 0) return `${days}d ${hours}h`;
  if (days > 0) return `${days}d`;
  return `${hours}h`;
}

export function isBerryBushType(type: string): type is 'berries' | 'blueberries' | 'blackberries' {
  return type === 'berries' || type === 'blueberries' || type === 'blackberries';
}

export type SurfaceBoulderDrop =
  | { kind: 'flint'; itemId: 'flint'; bonusStone: 1 }
  | { kind: 'stone'; itemId: 'stone'; qty: 2 };

/**
 * Surface forest boulders yield Flint & Stone only — Iron Ore must be mined underground in caves.
 */
export function rollSurfaceBoulderDrop(randRoll: number): SurfaceBoulderDrop {
  if (randRoll < 0.35) {
    return { kind: 'flint', itemId: 'flint', bonusStone: 1 };
  }
  return { kind: 'stone', itemId: 'stone', qty: 2 };
}

/**
 * Felling trees yields sticks in addition to heavy logs.
 */
export function getTreeFellStickCount(kind: 'pine' | 'deciduous', scale: number): number {
  const base = kind === 'deciduous' ? 3 : 2;
  return scale >= 1.15 ? base + 1 : base;
}

