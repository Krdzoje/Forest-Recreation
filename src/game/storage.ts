import {
  ActiveWeather,
  CameraMode,
  DEFAULT_SETTINGS,
  HOTBAR_SIZE,
  MobileButtonSize,
  MobileControlsMode,
  SaveData,
  SaveSlotSummary,
  Settings,
  TextureQuality,
  VegetationDetail,
  ViewDistance,
  WeatherMode,
} from './types';
import {
  cleanupHotbar,
  createEmptyHotbar,
  migrateV1InventoryToSlots,
  sanitizeSlots,
} from './inventory';

const SAVE_KEY = 'forest_recreation_v1_save'; // Legacy primary save key (always synced for compatibility)
const SAVE_SLOTS_KEY = 'forest_recreation_save_slots_v1';
const MP_SAVE_KEY = 'forest_recreation_mp_save_v1';
const MP_SAVE_SLOTS_KEY = 'forest_recreation_mp_slots_v1';
const SETTINGS_KEY = 'forest_recreation_v1_settings';
const SAVE_VERSION = 3;
export const MAX_SAVE_SLOTS = 4;

interface SaveSlotEnvelope {
  id: string;
  label: string;
  data: SaveData;
}

function normalizeWeatherMode(raw: unknown): WeatherMode {
  if (raw === 'clear') return 'sunny';
  if (raw === 'mist') return 'fog';
  const valid: WeatherMode[] = ['auto', 'sunny', 'cloudy', 'rain', 'fog', 'wind', 'thunderstorm'];
  return typeof raw === 'string' && valid.includes(raw as WeatherMode)
    ? (raw as WeatherMode)
    : 'auto';
}

export function normalizeActiveWeather(raw: unknown): ActiveWeather {
  if (raw === 'clear') return 'sunny';
  if (raw === 'mist') return 'fog';
  const valid: ActiveWeather[] = ['sunny', 'cloudy', 'rain', 'fog', 'wind', 'thunderstorm'];
  return typeof raw === 'string' && valid.includes(raw as ActiveWeather)
    ? (raw as ActiveWeather)
    : 'sunny';
}

function normalizeCameraMode(raw: unknown): CameraMode {
  return raw === 'third' ? 'third' : 'first';
}

function normalizeVegetationDetail(raw: unknown): VegetationDetail {
  return raw === 'low' || raw === 'medium' || raw === 'high' || raw === 'ultra' ? raw : 'high';
}

function normalizeViewDistance(raw: unknown): ViewDistance {
  return raw === 'near' || raw === 'medium' || raw === 'far' ? raw : 'far';
}

function normalizeTextureQuality(raw: unknown): TextureQuality {
  return raw === 'low' || raw === 'medium' || raw === 'high' ? raw : 'high';
}

function normalizeMobileControlsMode(raw: unknown): MobileControlsMode {
  return raw === 'on' || raw === 'off' || raw === 'auto' ? raw : 'auto';
}

function normalizeMobileButtonSize(raw: unknown): MobileButtonSize {
  return raw === 'small' || raw === 'medium' || raw === 'large' ? raw : 'medium';
}

function sanitizeSettingsObject(
  raw: Record<string, unknown> | null | undefined,
): Settings {
  const src = raw ?? {};
  const rawQ = typeof src.graphicsQuality === 'string' ? src.graphicsQuality : undefined;
  const graphicsQuality =
    rawQ === 'low' ? 'low' : rawQ === 'medium' || rawQ === 'balanced' ? 'medium' : 'high';
  const clampVol = (v: unknown, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;
  const clampRange = (v: unknown, min: number, max: number, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;

  return {
    masterVolume: clampVol(src.masterVolume, DEFAULT_SETTINGS.masterVolume),
    ambienceVolume: clampVol(src.ambienceVolume, DEFAULT_SETTINGS.ambienceVolume ?? 0.75),
    sfxVolume: clampVol(src.sfxVolume, DEFAULT_SETTINGS.sfxVolume ?? 0.85),
    wildlifeVolume: clampVol(src.wildlifeVolume, DEFAULT_SETTINGS.wildlifeVolume ?? 0.7),
    musicVolume: clampVol(src.musicVolume, DEFAULT_SETTINGS.musicVolume ?? 0.35),
    muted: typeof src.muted === 'boolean' ? src.muted : DEFAULT_SETTINGS.muted,
    mouseSensitivity: clampRange(src.mouseSensitivity, 0.3, 2.5, DEFAULT_SETTINGS.mouseSensitivity),
    cameraSensitivity: clampRange(src.cameraSensitivity, 0.3, 2.5, DEFAULT_SETTINGS.cameraSensitivity ?? 1.0),
    invertY: typeof src.invertY === 'boolean' ? src.invertY : DEFAULT_SETTINGS.invertY,
    timeScale: clampRange(src.timeScale, 0.5, 10, DEFAULT_SETTINGS.timeScale),
    graphicsQuality,
    resolutionScale: clampRange(src.resolutionScale, 0.65, 1.25, DEFAULT_SETTINGS.resolutionScale ?? 1.0),
    shadowsEnabled: typeof src.shadowsEnabled === 'boolean' ? src.shadowsEnabled : (DEFAULT_SETTINGS.shadowsEnabled ?? true),
    vegetationDetail: normalizeVegetationDetail(src.vegetationDetail),
    viewDistance: normalizeViewDistance(src.viewDistance),
    textureQuality: normalizeTextureQuality(src.textureQuality),
    weatherMode: normalizeWeatherMode(src.weatherMode),
    cameraMode: normalizeCameraMode(src.cameraMode),
    postProcessing: typeof src.postProcessing === 'boolean' ? src.postProcessing : DEFAULT_SETTINGS.postProcessing,
    depthOfField: typeof src.depthOfField === 'boolean' ? src.depthOfField : DEFAULT_SETTINGS.depthOfField,
    voiceNarration: typeof src.voiceNarration === 'boolean' ? src.voiceNarration : DEFAULT_SETTINGS.voiceNarration,
    mobileControlsEnabled: normalizeMobileControlsMode(src.mobileControlsEnabled),
    mobileButtonSize: normalizeMobileButtonSize(src.mobileButtonSize),
    interactionHints: typeof src.interactionHints === 'boolean' ? src.interactionHints : (DEFAULT_SETTINGS.interactionHints ?? true),
    devMode: typeof src.devMode === 'boolean' ? src.devMode : false,
    showPerfOverlay: typeof src.showPerfOverlay === 'boolean' ? src.showPerfOverlay : false,
  };
}

function hydrateSaveData(parsed: SaveData): SaveData | null {
  if (!parsed || typeof parsed !== 'object') return null;
  if (parsed.version !== 1 && parsed.version !== 2 && parsed.version !== SAVE_VERSION) {
    return null;
  }
  if (typeof parsed.playerX !== 'number' || !parsed.inventory || !parsed.stats) {
    return null;
  }

  const slots =
    Array.isArray(parsed.slots) && parsed.slots.length > 0
      ? sanitizeSlots(parsed.slots)
      : migrateV1InventoryToSlots(parsed.inventory);

  const rawHotbar = Array.isArray(parsed.hotbar) ? parsed.hotbar : createEmptyHotbar();
  const paddedHotbar = rawHotbar.slice(0, HOTBAR_SIZE).map((x) => (typeof x === 'string' ? x : null));
  while (paddedHotbar.length < HOTBAR_SIZE) paddedHotbar.push(null);
  const hotbar = cleanupHotbar(paddedHotbar, slots);

  const settings = sanitizeSettingsObject({
    ...(parsed.settings as unknown as Record<string, unknown> | undefined),
    cameraMode: parsed.cameraMode ?? parsed.settings?.cameraMode,
  });

  const droppedItems = Array.isArray(parsed.droppedItems)
    ? parsed.droppedItems.map((d) => ({
        ...d,
        itemId:
          (d.itemId as string) === 'wood'
            ? 'logs'
            : (d.itemId as string) === 'branches'
              ? 'sticks'
              : d.itemId,
      }))
    : [];

  return {
    ...parsed,
    introCompleted: typeof parsed.introCompleted === 'boolean' ? parsed.introCompleted : true,
    slots,
    hotbar,
    activeHotbarIdx:
      typeof parsed.activeHotbarIdx === 'number'
        ? Math.max(0, Math.min(HOTBAR_SIZE - 1, Math.floor(parsed.activeHotbarIdx)))
        : 0,
    discoveredLocationIds: Array.isArray(parsed.discoveredLocationIds)
      ? parsed.discoveredLocationIds.filter((x): x is string => typeof x === 'string')
      : ['starting_glade'],
    collectedCrashLootIds: Array.isArray(parsed.collectedCrashLootIds)
      ? parsed.collectedCrashLootIds.filter((x): x is string => typeof x === 'string')
      : [],
    droppedItems,
    cameraMode: settings.cameraMode,
    settings,
  };
}

function readSlotEnvelopesFromKey(storageKey: string): SaveSlotEnvelope[] {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const out: SaveSlotEnvelope[] = [];
    for (const item of arr) {
      if (!item || typeof item.id !== 'string' || !item.data) continue;
      const hydrated = hydrateSaveData(item.data as SaveData);
      if (!hydrated) continue;
      out.push({
        id: item.id,
        label: typeof item.label === 'string' ? item.label : `Save ${out.length + 1}`,
        data: hydrated,
      });
    }
    return out.slice(0, MAX_SAVE_SLOTS);
  } catch {
    return [];
  }
}

function writeSlotEnvelopesToKey(storageKey: string, envelopes: SaveSlotEnvelope[]): boolean {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(envelopes.slice(0, MAX_SAVE_SLOTS)));
    return true;
  } catch {
    return false;
  }
}

function saveToTargetSlot(
  primaryKey: string,
  slotsKey: string,
  data: Omit<SaveData, 'version' | 'savedAt'>,
  slotId = 'slot_1',
  label?: string,
  defaultPrefix = 'Camp Save',
): boolean {
  try {
    const payload: SaveData = {
      ...data,
      version: SAVE_VERSION,
      savedAt: Date.now(),
    };
    window.localStorage.setItem(primaryKey, JSON.stringify(payload));

    const envelopes = readSlotEnvelopesFromKey(slotsKey);
    const existingIdx = envelopes.findIndex((e) => e.id === slotId);
    const resolvedLabel =
      label ??
      (existingIdx >= 0
        ? envelopes[existingIdx].label
        : slotId === 'slot_auto'
          ? 'Auto Save'
          : `${defaultPrefix} ${envelopes.length + 1}`);
    const entry: SaveSlotEnvelope = { id: slotId, label: resolvedLabel, data: payload };
    if (existingIdx >= 0) {
      envelopes[existingIdx] = entry;
    } else {
      envelopes.unshift(entry);
    }
    writeSlotEnvelopesToKey(slotsKey, envelopes.slice(0, MAX_SAVE_SLOTS));
    return true;
  } catch {
    return false;
  }
}

function loadPrimaryFromTarget(primaryKey: string, slotsKey: string): SaveData | null {
  try {
    const raw = window.localStorage.getItem(primaryKey);
    if (raw) {
      const parsed = hydrateSaveData(JSON.parse(raw) as SaveData);
      if (parsed) return parsed;
    }
  } catch {
    // fall through to slot list
  }
  const slots = readSlotEnvelopesFromKey(slotsKey).sort((a, b) => (b.data.savedAt || 0) - (a.data.savedAt || 0));
  return slots[0]?.data ?? null;
}

function listSlotsFromTarget(primaryKey: string, slotsKey: string): SaveSlotSummary[] {
  const envelopes = readSlotEnvelopesFromKey(slotsKey).sort((a, b) => (b.data.savedAt || 0) - (a.data.savedAt || 0));
  const summaries: SaveSlotSummary[] = envelopes.map((env) => ({
    id: env.id,
    label: env.label,
    day: env.data.day ?? 1,
    timeOfDay: env.data.timeOfDay ?? 8,
    savedAt: env.data.savedAt ?? Date.now(),
    health: Math.round(env.data.stats?.health ?? 100),
    structuresCount: Array.isArray(env.data.structures) ? env.data.structures.length : 0,
    worldSeed: env.data.worldSeed,
    isMultiplayer: env.data.isMultiplayer,
    mpRoomCode: env.data.mpRoomCode,
  }));

  if (summaries.length === 0) {
    const legacy = loadPrimaryFromTarget(primaryKey, slotsKey);
    if (legacy) {
      summaries.push({
        id: 'legacy_main',
        label: 'Primary Save',
        day: legacy.day ?? 1,
        timeOfDay: legacy.timeOfDay ?? 8,
        savedAt: legacy.savedAt ?? Date.now(),
        health: Math.round(legacy.stats?.health ?? 100),
        structuresCount: Array.isArray(legacy.structures) ? legacy.structures.length : 0,
        worldSeed: legacy.worldSeed,
        isMultiplayer: legacy.isMultiplayer,
        mpRoomCode: legacy.mpRoomCode,
        isLegacy: true,
      });
    }
  }
  return summaries;
}

export function saveGameToStorage(data: Omit<SaveData, 'version' | 'savedAt'>): boolean {
  return saveGameToSlot(data, 'slot_auto', 'Auto Save');
}

export function saveGameToSlot(
  data: Omit<SaveData, 'version' | 'savedAt'>,
  slotId = 'slot_1',
  label?: string,
): boolean {
  return saveToTargetSlot(SAVE_KEY, SAVE_SLOTS_KEY, data, slotId, label, 'Camp Save');
}

export function loadGameFromStorage(): SaveData | null {
  return loadPrimaryFromTarget(SAVE_KEY, SAVE_SLOTS_KEY);
}

export function loadSaveSlot(slotId: string): SaveData | null {
  if (slotId === 'legacy_main') return loadGameFromStorage();
  const match = readSlotEnvelopesFromKey(SAVE_SLOTS_KEY).find((e) => e.id === slotId);
  return match ? match.data : null;
}

export function listSaveSlots(): SaveSlotSummary[] {
  return listSlotsFromTarget(SAVE_KEY, SAVE_SLOTS_KEY);
}

export function deleteSaveSlot(slotId: string): void {
  try {
    if (slotId === 'legacy_main') {
      window.localStorage.removeItem(SAVE_KEY);
      return;
    }
    const next = readSlotEnvelopesFromKey(SAVE_SLOTS_KEY).filter((e) => e.id !== slotId);
    writeSlotEnvelopesToKey(SAVE_SLOTS_KEY, next);
    if (next.length === 0) {
      window.localStorage.removeItem(SAVE_KEY);
    } else {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(next[0].data));
    }
  } catch {
    // ignore storage errors
  }
}

export function hasSavedGame(): boolean {
  return loadGameFromStorage() !== null || readSlotEnvelopesFromKey(SAVE_SLOTS_KEY).length > 0;
}

export function clearSavedGame(): void {
  try {
    window.localStorage.removeItem(SAVE_KEY);
    window.localStorage.removeItem(SAVE_SLOTS_KEY);
  } catch {
    // ignore storage errors
  }
}

// ---------------------------------------------------------------------------
// Multiplayer Save Slots (mirrors singleplayer save behavior 1:1)
// ---------------------------------------------------------------------------
export function saveMpGameToStorage(data: Omit<SaveData, 'version' | 'savedAt'>): boolean {
  return saveMpGameToSlot(data, 'slot_auto', 'Auto Save');
}

export function saveMpGameToSlot(
  data: Omit<SaveData, 'version' | 'savedAt'>,
  slotId = 'slot_1',
  label?: string,
): boolean {
  return saveToTargetSlot(
    MP_SAVE_KEY,
    MP_SAVE_SLOTS_KEY,
    { ...data, isMultiplayer: true },
    slotId,
    label,
    'Multiplayer World',
  );
}

export function loadMpGameFromStorage(): SaveData | null {
  return loadPrimaryFromTarget(MP_SAVE_KEY, MP_SAVE_SLOTS_KEY);
}

export function loadMpSaveSlot(slotId: string): SaveData | null {
  if (slotId === 'legacy_main') return loadMpGameFromStorage();
  const match = readSlotEnvelopesFromKey(MP_SAVE_SLOTS_KEY).find((e) => e.id === slotId);
  return match ? match.data : null;
}

export function listMpSaveSlots(): SaveSlotSummary[] {
  return listSlotsFromTarget(MP_SAVE_KEY, MP_SAVE_SLOTS_KEY);
}

export function deleteMpSaveSlot(slotId: string): void {
  try {
    if (slotId === 'legacy_main') {
      window.localStorage.removeItem(MP_SAVE_KEY);
      return;
    }
    const next = readSlotEnvelopesFromKey(MP_SAVE_SLOTS_KEY).filter((e) => e.id !== slotId);
    writeSlotEnvelopesToKey(MP_SAVE_SLOTS_KEY, next);
    if (next.length === 0) {
      window.localStorage.removeItem(MP_SAVE_KEY);
    } else {
      window.localStorage.setItem(MP_SAVE_KEY, JSON.stringify(next[0].data));
    }
  } catch {
    // ignore storage errors
  }
}

export function hasMpSavedGame(): boolean {
  return loadMpGameFromStorage() !== null || readSlotEnvelopesFromKey(MP_SAVE_SLOTS_KEY).length > 0;
}

export function clearMpSavedGame(): void {
  try {
    window.localStorage.removeItem(MP_SAVE_KEY);
    window.localStorage.removeItem(MP_SAVE_SLOTS_KEY);
  } catch {
    // ignore storage errors
  }
}

export function saveSettingsToStorage(settings: Settings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function loadSettingsFromStorage(): Settings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return sanitizeSettingsObject(parsed);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
