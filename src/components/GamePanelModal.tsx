import {
  ArrowLeft,
  Backpack,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Gamepad2,
  Hammer,
  Home,
  Keyboard,
  MapPin,
  Maximize2,
  Minimize2,
  Monitor,
  Save,
  Settings as SettingsIcon,
  Shield,
  Upload,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getPresetLinkedSettings } from '../game/graphicsProfiles';
import {
  ArmorSlotId,
  CraftableId,
  DEFAULT_SETTINGS,
  formatTimeOfDay,
  getWeatherLabel,
  HudSnapshot,
  MobileButtonSize,
  MobileControlsMode,
  PanelTab,
  Settings,
  StructureType,
  TextureQuality,
  VegetationDetail,
  ViewDistance,
  WeatherMode,
  WORLD_LOCATIONS,
} from '../game/types';
import { BuildingManualView } from './BuildingManualView';
import { InventoryCraftingView } from './InventoryCraftingView';

interface GamePanelModalProps {
  mode: 'panel' | 'pause';
  activeTab: PanelTab;
  snapshot: HudSnapshot;
  settings: Settings;
  isTouch: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onSelectTab: (tab: PanelTab) => void;
  onSelectHotbar?: (hotbarIdx: number) => void;
  onClose: () => void;
  onCraft: (id: CraftableId) => { ok: boolean; message: string };
  onMoveSlot: (fromIdx: number, toIdx: number) => void;
  onSplitSlot: (idx: number) => void;
  onDropSlot: (idx: number, qty: number) => void;
  onUseSlot: (idx: number) => void;
  onAssignHotbar: (slotIdx: number, hotbarIdx: number) => void;
  onStartPlacement: (type: StructureType) => void;
  onBuildBlueprint: (type: StructureType) => void;
  onUpdateSettings: (partial: Partial<Settings>) => void;
  onSetTimeOfDay: (hours: number) => void;
  onSaveGame: (slotId?: string, label?: string) => boolean | void;
  onImportVoiceLine?: (cueId: string, file: File) => Promise<boolean>;
  onOpenMultiplayer?: () => void;
  onMainMenu: () => void;
  onResetDefaults: () => void;
  onEquipArmor?: (slotIdx: number) => void;
  onUnequipArmor?: (armorSlot: ArmorSlotId) => void;
}

type SettingsCategory = 'gameplay' | 'graphics' | 'audio' | 'controls';

const VOICE_CUES = [
  { id: 'intro_flight', label: 'Intro: Flight' },
  { id: 'intro_turbulence', label: 'Intro: Fire / Brace' },
  { id: 'intro_wake', label: 'Intro: Wake Up' },
] as const;

const WEATHER_OPTIONS: { value: WeatherMode; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'sunny', label: 'Sunny' },
  { value: 'cloudy', label: 'Cloudy' },
  { value: 'wind', label: 'Windy' },
  { value: 'fog', label: 'Fog' },
  { value: 'rain', label: 'Rain' },
  { value: 'thunderstorm', label: 'Storm' },
];

function GreenToggle({
  checked,
  disabled,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-full border transition-colors shrink-0 ${
        disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
      } ${
        checked ? 'border-[#7ed962] bg-[#4e9a3d]' : 'border-[#f4f7f2]/20 bg-[#1a241b]'
      }`}
    >
      <span
        className={`absolute top-0.5 w-[18px] h-[18px] rounded-full bg-[#f4f7f2] shadow transition-transform ${
          checked ? 'translate-x-[20px]' : 'translate-x-[2px]'
        }`}
      />
    </button>
  );
}

function Stepper<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
}) {
  const idx = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const current = options[idx] ?? options[0];
  const prev = () => onChange(options[(idx - 1 + options.length) % options.length].value);
  const next = () => onChange(options[(idx + 1) % options.length].value);

  return (
    <div className="inline-flex items-center justify-between w-[166px] sm:w-[190px] h-8 rounded-[5px] border border-[#6bc453]/30 bg-[#0c130d] px-1 shrink-0">
      <button
        type="button"
        onClick={prev}
        aria-label="Previous option"
        className="w-6 h-6 rounded flex items-center justify-center text-[#b8c4b5] hover:text-[#f4f7f2] hover:bg-[#6bc453]/18 cursor-pointer"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>
      <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#f4f7f2] truncate px-1">
        {current.label}
      </span>
      <button
        type="button"
        onClick={next}
        aria-label="Next option"
        className="w-6 h-6 rounded flex items-center justify-center text-[#b8c4b5] hover:text-[#f4f7f2] hover:bg-[#6bc453]/18 cursor-pointer"
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function GamePanelModal({
  mode,
  activeTab,
  snapshot,
  settings,
  isTouch,
  isFullscreen,
  onToggleFullscreen,
  onSelectTab,
  onSelectHotbar,
  onClose,
  onCraft,
  onMoveSlot,
  onSplitSlot,
  onDropSlot,
  onUseSlot,
  onAssignHotbar,
  onStartPlacement,
  onBuildBlueprint,
  onUpdateSettings,
  onSetTimeOfDay,
  onSaveGame,
  onImportVoiceLine,
  onOpenMultiplayer,
  onMainMenu,
  onResetDefaults,
  onEquipArmor,
  onUnequipArmor,
}: GamePanelModalProps) {
  const [settingsCat, setSettingsCat] = useState<SettingsCategory>('graphics');
  const [draft, setDraft] = useState<Settings>(settings);
  const [dirty, setDirty] = useState(false);
  const [appliedFlash, setAppliedFlash] = useState(false);
  const [devSaved, setDevSaved] = useState(false);
  const [selectedCue, setSelectedCue] = useState<string>('intro_flight');
  const [voiceImportStatus, setVoiceImportStatus] = useState<string | null>(null);
  const voiceFileRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDraft(settings);
    setDirty(false);
  }, [settings, activeTab]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const updateDraft = (partial: Partial<Settings>) => {
    setDraft((prev) => ({ ...prev, ...partial }));
    setDirty(true);
    setAppliedFlash(false);
  };

  const handleApplySettings = () => {
    onUpdateSettings(draft);
    setDirty(false);
    setAppliedFlash(true);
    window.setTimeout(() => setAppliedFlash(false), 1600);
  };

  const handleResetSettings = () => {
    setDraft({ ...DEFAULT_SETTINGS });
    setDirty(true);
    onResetDefaults();
  };

  const handleQuickSave = (slotId = 'slot_1', label = 'Camp Save 1') => {
    const ok = onSaveGame(slotId, label);
    if (ok !== false) {
      setDevSaved(true);
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => setDevSaved(false), 2000);
    }
  };

  const isMenuSettingsOnly = snapshot.phase === 'menu' && activeTab === 'settings';
  const showPauseHome = mode === 'pause' && activeTab === null;
  const isWideTab =
    activeTab === 'inventory' ||
    activeTab === 'crafting' ||
    activeTab === 'equipment' ||
    activeTab === 'building';

  const discoveredSet = new Set(snapshot.discoveredLocationIds);

  const modalTitle = isMenuSettingsOnly || activeTab === 'settings'
    ? 'SETTINGS'
    : showPauseHome
      ? 'PAUSED'
      : activeTab === 'inventory' || activeTab === 'crafting' || activeTab === 'equipment'
        ? 'INVENTORY'
        : activeTab === 'building'
          ? 'BUILDING'
          : 'LOCATIONS';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 bg-[rgba(4,7,5,0.78)]"
      onClick={onClose}
    >
      <div
        className={`w-full ${
          isWideTab ? 'max-w-4xl' : showPauseHome ? 'max-w-sm' : 'max-w-2xl'
        } max-h-[90vh] rounded-[10px] border border-[#6bc453]/38 bg-[#0b120c] text-[#f4f7f2] flex flex-col overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.72)]`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Unified Header Bar */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-[#6bc453]/22 bg-[#0f1810]">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeTab === 'settings' && <SettingsIcon className="w-5 h-5 text-[#f4f7f2] shrink-0" />}
            {(activeTab === 'inventory' || activeTab === 'crafting' || activeTab === 'equipment') && (
              <Backpack className="w-5 h-5 text-[#f4f7f2] shrink-0" />
            )}
            {activeTab === 'building' && <Home className="w-5 h-5 text-[#f4f7f2] shrink-0" />}
            {activeTab === 'locations' && <Compass className="w-5 h-5 text-[#7ed962] shrink-0" />}
            <h2 className="text-[17px] font-bold uppercase tracking-[0.1em] text-[#f4f7f2] whitespace-nowrap">
              {modalTitle}
            </h2>

            {!isMenuSettingsOnly && !showPauseHome && (
              <div className="hidden sm:flex items-center gap-1 ml-2 pl-2 border-l border-[#6bc453]/20">
                {([
                  { id: 'inventory', label: 'Bag', Icon: Backpack },
                  { id: 'crafting', label: 'Craft', Icon: Hammer },
                  { id: 'equipment', label: 'Gear', Icon: Shield },
                  { id: 'building', label: 'Build', Icon: Home },
                  { id: 'locations', label: 'Map', Icon: Compass },
                  { id: 'settings', label: 'Settings', Icon: SettingsIcon },
                ] as const).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectTab(id)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-[4px] text-[10.5px] font-semibold cursor-pointer ${
                      activeTab === id
                        ? 'bg-[#316826] text-[#f4f7f2]'
                        : 'text-[#b8c4b5] hover:text-[#f4f7f2] hover:bg-[#6bc453]/12'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-[5px] flex items-center justify-center text-[#b8c4b5] hover:text-[#f4f7f2] hover:bg-[#6bc453]/18 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto forest-scroll flex-1">
          {/* PAUSE MENU */}
          {showPauseHome && (
            <div className="flex flex-col gap-2.5 py-1">
              <button
                type="button"
                onClick={onClose}
                className="w-full h-11 rounded-[6px] border border-[#7ed962] bg-[#316826] text-[#f4f7f2] font-bold text-xs uppercase tracking-[0.12em] hover:bg-[#3d822f] cursor-pointer"
              >
                Resume Game
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('inventory')}
                className="w-full h-10 rounded-[6px] border border-[#6bc453]/26 bg-[#121c14] text-xs font-semibold uppercase tracking-[0.08em] hover:border-[#6bc453]/65 cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Backpack className="w-4 h-4 text-[#7ed962]" /> Inventory &amp; Gear
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('crafting')}
                className="w-full h-10 rounded-[6px] border border-[#6bc453]/26 bg-[#121c14] text-xs font-semibold uppercase tracking-[0.08em] hover:border-[#6bc453]/65 cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Hammer className="w-4 h-4 text-[#7ed962]" /> Crafting
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('building')}
                className="w-full h-10 rounded-[6px] border border-[#6bc453]/26 bg-[#121c14] text-xs font-semibold uppercase tracking-[0.08em] hover:border-[#6bc453]/65 cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Home className="w-4 h-4 text-[#7ed962]" /> Building Manual
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('locations')}
                className="w-full h-10 rounded-[6px] border border-[#6bc453]/26 bg-[#121c14] text-xs font-semibold uppercase tracking-[0.08em] hover:border-[#6bc453]/65 cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Compass className="w-4 h-4 text-[#7ed962]" /> Locations ({snapshot.discoveredLocationIds.length}/{snapshot.totalLocations})
              </button>
              {onOpenMultiplayer && (
                <button
                  type="button"
                  onClick={onOpenMultiplayer}
                  className="w-full h-10 rounded-[6px] border border-[#6bc453]/26 bg-[#121c14] text-xs font-semibold uppercase tracking-[0.08em] hover:border-[#6bc453]/65 cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Users className="w-4 h-4 text-[#7ed962]" />
                  <span>
                    Multiplayer
                    {snapshot.multiplayer?.connected && (
                      <span className="ml-1.5 font-mono-num text-[#8ee672]">
                        ({snapshot.multiplayer.playerCount}/{snapshot.multiplayer.maxPlayers})
                      </span>
                    )}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectTab('settings')}
                className="w-full h-10 rounded-[6px] border border-[#6bc453]/26 bg-[#121c14] text-xs font-semibold uppercase tracking-[0.08em] hover:border-[#6bc453]/65 cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <SettingsIcon className="w-4 h-4 text-[#b8c4b5]" /> Settings
              </button>
              <button
                type="button"
                onClick={() => handleQuickSave('slot_1', 'Quick Save')}
                className="w-full h-10 rounded-[6px] border border-[#6bc453]/35 bg-[#152417] text-[#c6f0b9] text-xs font-semibold uppercase tracking-[0.08em] hover:border-[#7ed962] cursor-pointer inline-flex items-center justify-center gap-2"
              >
                {devSaved ? <Check className="w-4 h-4 text-[#7ed962]" /> : <Save className="w-4 h-4 text-[#7ed962]" />}
                {devSaved ? 'Saved!' : 'Save Progress'}
              </button>
              <div className="pt-2 border-t border-[#6bc453]/16">
                <button
                  type="button"
                  onClick={onMainMenu}
                  className="w-full h-9 rounded-[6px] text-xs font-semibold uppercase tracking-[0.08em] text-[#b8c4b5] hover:text-[#f4f7f2] hover:bg-[#6bc453]/10 cursor-pointer"
                >
                  Return to Main Menu
                </button>
              </div>
            </div>
          )}

          {/* INVENTORY / CRAFTING / EQUIPMENT */}
          {(activeTab === 'inventory' || activeTab === 'crafting' || activeTab === 'equipment') && (
            <InventoryCraftingView
              section={activeTab}
              snapshot={snapshot}
              isTouch={isTouch}
              onSelectSection={(sec) => onSelectTab(sec)}
              onMoveSlot={onMoveSlot}
              onSplitSlot={onSplitSlot}
              onDropSlot={onDropSlot}
              onUseSlot={onUseSlot}
              onAssignHotbar={onAssignHotbar}
              onSelectHotbar={onSelectHotbar}
              onCraft={onCraft}
              onStartPlacement={onStartPlacement}
              onEquipArmor={onEquipArmor}
              onUnequipArmor={onUnequipArmor}
            />
          )}

          {/* BUILDING MANUAL */}
          {activeTab === 'building' && (
            <BuildingManualView snapshot={snapshot} onBuildBlueprint={onBuildBlueprint} />
          )}

          {/* LOCATIONS */}
          {activeTab === 'locations' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs text-[#b8c4b5]">
                <span>Wilderness Landmarks &amp; Biomes</span>
                <span className="font-mono-num text-[#7ed962] font-semibold">
                  {snapshot.discoveredLocationIds.length} / {snapshot.totalLocations} Discovered
                </span>
              </div>
              <div className="divide-y divide-[#6bc453]/14 rounded-[7px] border border-[#6bc453]/22 bg-[#111a12] overflow-hidden">
                {WORLD_LOCATIONS.map((loc) => {
                  const found = discoveredSet.has(loc.id);
                  return (
                    <div key={loc.id} className="flex items-start gap-3 p-3.5">
                      <MapPin
                        className={`w-4 h-4 mt-0.5 shrink-0 ${found ? 'text-[#7ed962]' : 'text-[#8f9f8c]/40'}`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-sm font-semibold ${found ? 'text-[#f4f7f2]' : 'text-[#8f9f8c]'}`}>
                            {found ? loc.name : 'Undiscovered Location'}
                          </span>
                          <span className="text-[11px] text-[#8f9f8c] whitespace-nowrap">{loc.region}</span>
                        </div>
                        <p className="text-xs text-[#b8c4b5] mt-0.5 leading-relaxed">
                          {found ? loc.description : 'Explore further across the valley to chart this area.'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* REFERENCE-MATCHED SETTINGS MENU */}
          {activeTab === 'settings' && (
            <div className="flex flex-col gap-4">
              {/* 4 Category Tabs */}
              <div className="grid grid-cols-4 gap-1.5 pb-2 border-b border-[#6bc453]/18">
                {([
                  { id: 'gameplay', label: 'Gameplay', Icon: Gamepad2 },
                  { id: 'graphics', label: 'Graphics', Icon: Monitor },
                  { id: 'audio', label: 'Audio', Icon: Volume2 },
                  { id: 'controls', label: 'Controls', Icon: Keyboard },
                ] as const).map(({ id, label, Icon }) => {
                  const active = settingsCat === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSettingsCat(id)}
                      className={`inline-flex items-center justify-center gap-1.5 h-9 px-2 rounded-[5px] border text-[11px] font-bold uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                        active
                          ? 'border-[#7ed962] bg-[#316826] text-[#f4f7f2] shadow-[0_0_10px_rgba(107,196,83,0.28)]'
                          : 'border-[#6bc453]/20 bg-[#121c14] text-[#b8c4b5] hover:border-[#6bc453]/52 hover:text-[#f4f7f2]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden sm:inline">{label}</span>
                      <span className="sm:hidden">{label.slice(0, 5)}</span>
                    </button>
                  );
                })}
              </div>

              {/* GAMEPLAY TAB */}
              {settingsCat === 'gameplay' && (
                <div className="flex flex-col gap-3">
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7ed962]">
                    Gameplay &amp; World
                  </div>

                  <div className="flex items-center justify-between gap-3 py-1">
                    <div>
                      <div className="text-xs font-semibold text-[#f4f7f2]">Interaction Hints</div>
                      <div className="text-[11px] text-[#8f9f8c]">Show floating [E] prompts in world</div>
                    </div>
                    <GreenToggle
                      checked={draft.interactionHints !== false}
                      onChange={(v) => updateDraft({ interactionHints: v })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 py-1">
                    <div>
                      <div className="text-xs font-semibold text-[#f4f7f2]">Voice Narration</div>
                      <div className="text-[11px] text-[#8f9f8c]">Pilot radio dialogue &amp; custom TTS lines</div>
                    </div>
                    <GreenToggle
                      checked={draft.voiceNarration !== false}
                      onChange={(v) => updateDraft({ voiceNarration: v })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 py-1">
                    <span className="text-xs font-semibold text-[#f4f7f2]">Day Cycle Speed</span>
                    <Stepper
                      value={String(draft.timeScale)}
                      options={[
                        { value: '0.5', label: '0.5×' },
                        { value: '1', label: '1.0×' },
                        { value: '2', label: '2.0×' },
                        { value: '5', label: '5.0×' },
                        { value: '10', label: '10.0×' },
                      ]}
                      onChange={(v) => updateDraft({ timeScale: parseFloat(v) })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 py-1">
                    <div>
                      <div className="text-xs font-semibold text-[#f4f7f2]">Weather Mode</div>
                      <div className="text-[11px] text-[#8f9f8c]">Active: {getWeatherLabel(snapshot.weather)}</div>
                    </div>
                    <Stepper
                      value={draft.weatherMode}
                      options={WEATHER_OPTIONS}
                      onChange={(v) => updateDraft({ weatherMode: v })}
                    />
                  </div>

                  {snapshot.phase !== 'menu' && (
                    <div className="rounded-[6px] border border-[#6bc453]/22 bg-[#111a12] p-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#dce4d9]">Time of Day</span>
                        <span className="font-mono-num text-[#7ed962] font-bold">
                          {formatTimeOfDay(snapshot.timeOfDay)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={23.9}
                        step={0.1}
                        value={snapshot.timeOfDay}
                        onChange={(e) => onSetTimeOfDay(parseFloat(e.target.value))}
                        className="forest-range w-full"
                      />
                    </div>
                  )}

                  {onImportVoiceLine && (
                    <div className="rounded-[6px] border border-[#6bc453]/20 bg-[#111a12] p-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-medium text-[#dce4d9]">Custom Voice Line</div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={selectedCue}
                          onChange={(e) => setSelectedCue(e.target.value)}
                          className="h-8 rounded border border-[#6bc453]/28 bg-[#0c130d] px-2 text-[11px] text-[#f4f7f2]"
                        >
                          {VOICE_CUES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                        <input
                          ref={voiceFileRef}
                          type="file"
                          accept="audio/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            const ok = await onImportVoiceLine(selectedCue, file);
                            setVoiceImportStatus(ok ? `Loaded ${file.name}` : 'Invalid audio');
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => voiceFileRef.current?.click()}
                          className="h-8 px-2.5 rounded border border-[#6bc453]/35 bg-[#172619] text-[11px] font-semibold text-[#c6f0b9] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Upload className="w-3 h-3" /> Import
                        </button>
                      </div>
                      {voiceImportStatus && (
                        <div className="w-full text-[10.5px] text-[#7ed962]">{voiceImportStatus}</div>
                      )}
                    </div>
                  )}

                  <div className="pt-2 mt-1 border-t border-[#6bc453]/18 flex flex-col gap-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7ed962]">
                      Developer Tools
                    </div>

                    <div className="flex items-center justify-between gap-3 py-0.5">
                      <div>
                        <div className="text-xs font-semibold text-[#f4f7f2]">Developer Mode</div>
                        <div className="text-[11px] text-[#8f9f8c]">Enables F3 performance overlay toggle</div>
                      </div>
                      <GreenToggle
                        checked={Boolean(draft.devMode)}
                        onChange={(v) => updateDraft(v ? { devMode: true } : { devMode: false, showPerfOverlay: false })}
                      />
                    </div>

                    {draft.devMode && (
                      <div className="flex items-center justify-between gap-3 py-0.5">
                        <div>
                          <div className="text-xs font-semibold text-[#f4f7f2]">Performance Monitor</div>
                          <div className="text-[11px] text-[#8f9f8c]">Live FPS, draw calls, triangles, chunks &amp; memory</div>
                        </div>
                        <GreenToggle
                          checked={Boolean(draft.showPerfOverlay)}
                          onChange={(v) => updateDraft({ showPerfOverlay: v })}
                        />
                      </div>
                    )}

                    {snapshot.phase !== 'menu' && (
                      <div className="rounded-[6px] border border-[#6bc453]/35 bg-[#142316] p-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-[#c6f0b9]">Quick Save (Dev Mode)</div>
                          <div className="text-[11px] text-[#8f9f8c]">Save progress anytime to Slot 1 without sleeping.</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleQuickSave('slot_1', 'Camp Save 1')}
                          className="h-9 px-3.5 rounded-[5px] border border-[#7ed962] bg-[#316826] text-[#f4f7f2] text-xs font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5 hover:bg-[#3d822f] cursor-pointer"
                        >
                          {devSaved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                          {devSaved ? 'Saved!' : 'Save Now'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* GRAPHICS TAB */}
              {settingsCat === 'graphics' && (
                <div className="flex flex-col gap-3">
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7ed962]">
                    Graphics
                  </div>

                  <div className="flex items-center justify-between gap-3 py-0.5">
                    <span className="text-xs font-semibold text-[#f4f7f2]">Graphics Preset</span>
                    <Stepper
                      value={draft.graphicsQuality}
                      options={[
                        { value: 'low', label: 'Low' },
                        { value: 'medium', label: 'Medium' },
                        { value: 'high', label: 'High' },
                      ]}
                      onChange={(q) => updateDraft(getPresetLinkedSettings(q))}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 py-0.5">
                    <span className="text-xs font-semibold text-[#f4f7f2]">Resolution Scale</span>
                    <Stepper
                      value={String(draft.resolutionScale ?? 1.0)}
                      options={[
                        { value: '0.75', label: '75% Perf' },
                        { value: '1', label: '100% Native' },
                        { value: '1.25', label: '125% Sharp' },
                      ]}
                      onChange={(v) => updateDraft({ resolutionScale: parseFloat(v) })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 py-0.5">
                    <span className="text-xs font-semibold text-[#f4f7f2]">Shadows</span>
                    <GreenToggle
                      checked={draft.shadowsEnabled !== false}
                      onChange={(v) => updateDraft({ shadowsEnabled: v })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 py-0.5">
                    <span className="text-xs font-semibold text-[#f4f7f2]">Vegetation Detail</span>
                    <Stepper<VegetationDetail>
                      value={draft.vegetationDetail ?? 'high'}
                      options={[
                        { value: 'low', label: 'Low' },
                        { value: 'medium', label: 'Medium' },
                        { value: 'high', label: 'High' },
                        { value: 'ultra', label: 'Ultra' },
                      ]}
                      onChange={(v) => updateDraft({ vegetationDetail: v })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 py-0.5">
                    <span className="text-xs font-semibold text-[#f4f7f2]">View Distance</span>
                    <Stepper<ViewDistance>
                      value={draft.viewDistance ?? 'far'}
                      options={[
                        { value: 'near', label: 'Near' },
                        { value: 'medium', label: 'Medium' },
                        { value: 'far', label: 'Far' },
                      ]}
                      onChange={(v) => updateDraft({ viewDistance: v })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 py-0.5">
                    <span className="text-xs font-semibold text-[#f4f7f2]">Texture Quality</span>
                    <Stepper<TextureQuality>
                      value={draft.textureQuality ?? 'high'}
                      options={[
                        { value: 'low', label: 'Low' },
                        { value: 'medium', label: 'Medium' },
                        { value: 'high', label: 'High' },
                      ]}
                      onChange={(v) => updateDraft({ textureQuality: v })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 py-0.5">
                    <span className="text-xs font-semibold text-[#f4f7f2]">Post-Processing</span>
                    <GreenToggle
                      checked={draft.postProcessing !== false}
                      disabled={draft.graphicsQuality === 'low'}
                      onChange={(v) => updateDraft({ postProcessing: v })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 py-0.5">
                    <span className="text-xs font-semibold text-[#f4f7f2]">Depth of Field</span>
                    <GreenToggle
                      checked={Boolean(draft.depthOfField)}
                      disabled={draft.graphicsQuality !== 'high' || draft.postProcessing === false}
                      onChange={(v) => updateDraft({ depthOfField: v })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#6bc453]/14">
                    <span className="text-xs font-semibold text-[#f4f7f2]">Fullscreen Display</span>
                    <button
                      type="button"
                      onClick={onToggleFullscreen}
                      className="h-8 px-3 rounded-[5px] border border-[#6bc453]/35 bg-[#142216] text-xs font-semibold text-[#f4f7f2] inline-flex items-center gap-1.5 hover:border-[#7ed962] cursor-pointer"
                    >
                      {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                      {isFullscreen ? 'Exit' : 'Enter'}
                    </button>
                  </div>
                </div>
              )}

              {/* AUDIO TAB */}
              {settingsCat === 'audio' && (
                <div className="flex flex-col gap-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7ed962]">
                      Audio
                    </span>
                    <div className="flex items-center gap-2 text-xs text-[#b8c4b5]">
                      <span>Mute All</span>
                      <GreenToggle
                        checked={draft.muted}
                        onChange={(v) => updateDraft({ muted: v })}
                      />
                    </div>
                  </div>

                  {([
                    { key: 'masterVolume', label: 'Master Volume', fallback: 0.72 },
                    { key: 'ambienceVolume', label: 'Ambience', fallback: 0.75 },
                    { key: 'sfxVolume', label: 'Sound Effects', fallback: 0.85 },
                    { key: 'wildlifeVolume', label: 'Wildlife', fallback: 0.7 },
                    { key: 'musicVolume', label: 'Music', fallback: 0.35 },
                  ] as const).map((ch) => {
                    const val = draft[ch.key] ?? ch.fallback;
                    return (
                      <div key={ch.key} className="grid grid-cols-[120px_1fr_44px] sm:grid-cols-[150px_1fr_46px] items-center gap-3">
                        <span className="text-xs font-semibold text-[#f4f7f2]">{ch.label}</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={val}
                          onChange={(e) =>
                            updateDraft({
                              [ch.key]: parseFloat(e.target.value),
                              ...(ch.key === 'masterVolume' ? { muted: false } : {}),
                            })
                          }
                          className="forest-range w-full"
                        />
                        <span className="font-mono-num text-xs text-right text-[#dce4d9]">
                          {Math.round(val * 100)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* CONTROLS TAB */}
              {settingsCat === 'controls' && (
                <div className="flex flex-col gap-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7ed962]">
                    Controls
                  </div>

                  <div className="grid grid-cols-[130px_1fr_44px] sm:grid-cols-[155px_1fr_46px] items-center gap-3">
                    <span className="text-xs font-semibold text-[#f4f7f2]">Mouse Sensitivity</span>
                    <input
                      type="range"
                      min={0.3}
                      max={2.4}
                      step={0.1}
                      value={draft.mouseSensitivity}
                      onChange={(e) =>
                        updateDraft({
                          mouseSensitivity: parseFloat(e.target.value),
                          cameraSensitivity: parseFloat(e.target.value),
                        })
                      }
                      className="forest-range w-full"
                    />
                    <span className="font-mono-num text-xs text-right text-[#dce4d9]">
                      {Math.round(((draft.mouseSensitivity - 0.3) / 2.1) * 100)}%
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[#f4f7f2]">Camera</span>
                    <div className="inline-flex rounded-[5px] border border-[#6bc453]/30 bg-[#0c130d] p-0.5">
                      {([
                        { value: 'first', label: 'First Person' },
                        { value: 'third', label: 'Third Person' },
                      ] as const).map((cam) => (
                        <button
                          key={cam.value}
                          type="button"
                          onClick={() => updateDraft({ cameraMode: cam.value })}
                          className={`h-7 px-3 rounded-[4px] text-[10.5px] font-bold uppercase tracking-[0.06em] cursor-pointer ${
                            draft.cameraMode === cam.value
                              ? 'bg-[#4e9a3d] text-[#f4f7f2]'
                              : 'text-[#b8c4b5] hover:text-[#f4f7f2]'
                          }`}
                        >
                          {cam.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[#f4f7f2]">Invert Y Axis</span>
                    <GreenToggle
                      checked={draft.invertY}
                      onChange={(v) => updateDraft({ invertY: v })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[#f4f7f2]">Mobile Controls</span>
                    <Stepper<MobileControlsMode>
                      value={draft.mobileControlsEnabled ?? 'auto'}
                      options={[
                        { value: 'auto', label: 'Auto' },
                        { value: 'on', label: 'On' },
                        { value: 'off', label: 'Off' },
                      ]}
                      onChange={(v) => updateDraft({ mobileControlsEnabled: v })}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[#f4f7f2]">Button Size</span>
                    <Stepper<MobileButtonSize>
                      value={draft.mobileButtonSize ?? 'medium'}
                      options={[
                        { value: 'small', label: 'Small' },
                        { value: 'medium', label: 'Medium' },
                        { value: 'large', label: 'Large' },
                      ]}
                      onChange={(v) => updateDraft({ mobileButtonSize: v })}
                    />
                  </div>

                  <div className="rounded-[6px] border border-[#6bc453]/18 bg-[#111a12] p-3 text-[11px] text-[#b8c4b5] grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1.5">
                    <span><strong className="text-[#f4f7f2]">WASD</strong> Move</span>
                    <span><strong className="text-[#f4f7f2]">Shift</strong> Sprint</span>
                    <span><strong className="text-[#f4f7f2]">Z / Ctrl</strong> Crouch</span>
                    <span><strong className="text-[#f4f7f2]">Space</strong> Jump / Rise</span>
                    <span><strong className="text-[#f4f7f2]">E</strong> Interact</span>
                    <span><strong className="text-[#f4f7f2]">LMB / F</strong> Use / Chop</span>
                    <span><strong className="text-[#f4f7f2]">1–5</strong> Hotbar</span>
                    <span><strong className="text-[#f4f7f2]">Tab</strong> Inventory</span>
                    <span><strong className="text-[#f4f7f2]">C / B / V</strong> Craft / Build / Cam</span>
                  </div>
                </div>
              )}

              {/* Bottom Reference-Matched APPLY / BACK / RESET Footer */}
              <div className="pt-3 mt-1 border-t border-[#6bc453]/20 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleResetSettings}
                  className="h-9 px-3 rounded-[5px] text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8f9f8c] hover:text-[#f4f7f2] cursor-pointer"
                >
                  Reset
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleApplySettings}
                    className={`h-9 px-5 rounded-[5px] border text-xs font-bold uppercase tracking-[0.1em] inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      appliedFlash
                        ? 'border-[#8ee672] bg-[#3f8630] text-[#f4f7f2]'
                        : dirty
                          ? 'border-[#7ed962] bg-[#316826] text-[#f4f7f2] shadow-[0_0_12px_rgba(107,196,83,0.3)] hover:bg-[#3d822f]'
                          : 'border-[#6bc453]/48 bg-[#244c1d] text-[#f4f7f2] hover:bg-[#2f6326]'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {appliedFlash ? 'Applied' : 'Apply'}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-9 px-5 rounded-[5px] border border-[#f4f7f2]/18 bg-[#151f17] text-[#dce4d9] text-xs font-bold uppercase tracking-[0.1em] inline-flex items-center gap-1.5 hover:border-[#6bc453]/55 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
