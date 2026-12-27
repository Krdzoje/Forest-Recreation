import {
  Backpack,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Compass,
  Droplets,
  Flame,
  Hammer,
  Heart,
  Home,
  Maximize2,
  MessageSquare,
  Minimize2,
  Moon,
  Pause,
  RotateCw,
  Send,
  Shield,
  Sun,
  Thermometer,
  Users,
  Utensils,
  Waves,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  ActiveWeather,
  formatTimeOfDay,
  getWeatherLabel,
  HudSnapshot,
  PanelTab,
} from '../game/types';
import { HotbarOverlay } from './HotbarOverlay';
import { CornerMinimap } from './Minimap';

interface HudOverlayProps {
  snapshot: HudSnapshot;
  activePanel: PanelTab;
  isTouch: boolean;
  isFullscreen: boolean;
  chatOpen: boolean;
  onToggleChat: (open: boolean) => void;
  onSendChat: (text: string) => void;
  onOpenMultiplayer: () => void;
  onOpenMap: () => void;
  onOpenPanel: (tab: PanelTab) => void;
  onPause: () => void;
  onToggleFullscreen: () => void;
  onToggleCamera: () => void;
  onSelectHotbar: (idx: number) => void;
  onUseActiveHotbar: () => void;
  onRotatePreview: () => void;
  onConfirmPlacement: () => void;
  onCancelPlacement: () => void;
}

function WeatherIcon({ weather, className = 'w-4 h-4 shrink-0' }: { weather: ActiveWeather; className?: string }) {
  switch (weather) {
    case 'sunny':
      return <Sun className={`${className} text-[#f3cf6a]`} />;
    case 'cloudy':
      return <Cloud className={`${className} text-[#d6ded4]`} />;
    case 'rain':
      return <CloudRain className={`${className} text-[#8cc6df]`} />;
    case 'fog':
      return <CloudFog className={`${className} text-[#c5d1c6]`} />;
    case 'wind':
      return <Wind className={`${className} text-[#b8d8bc]`} />;
    case 'thunderstorm':
      return <CloudLightning className={`${className} text-[#f0d878]`} />;
  }
}

export function HudOverlay({
  snapshot,
  activePanel,
  isTouch,
  isFullscreen,
  chatOpen,
  onToggleChat,
  onSendChat,
  onOpenMultiplayer,
  onOpenMap,
  onOpenPanel,
  onPause,
  onToggleFullscreen,
  onToggleCamera,
  onSelectHotbar,
  onUseActiveHotbar,
  onRotatePreview,
  onConfirmPlacement,
  onCancelPlacement,
}: HudOverlayProps) {
  const [objectivesOpen, setObjectivesOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [recentChatVisible, setRecentChatVisible] = useState(false);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const {
    stats,
    objectives,
    day,
    timeOfDay,
    isNight,
    prompt,
    placement,
    toast,
    usedSlots,
    capacity,
    weather,
    cameraMode,
    discoveredLocationIds,
    totalLocations,
    hurtFlash,
    currentRegionName,
    crashLootFound,
    crashLootTotal,
    temperatureC,
    multiplayer,
  } = snapshot;

  const lastChatId = multiplayer?.chat[multiplayer.chat.length - 1]?.id;
  useEffect(() => {
    if (!lastChatId) return;
    setRecentChatVisible(true);
    const t = window.setTimeout(() => setRecentChatVisible(false), 7000);
    return () => window.clearTimeout(t);
  }, [lastChatId]);

  useEffect(() => {
    if (chatOpen) {
      requestAnimationFrame(() => chatInputRef.current?.focus());
    }
  }, [chatOpen]);

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatInput.trim();
    if (clean) {
      onSendChat(clean);
    }
    setChatInput('');
    onToggleChat(false);
  };

  const bagFull = usedSlots >= capacity;

  const objectiveSteps = [
    { label: `Search crash site (${crashLootFound}/${crashLootTotal})`, done: objectives.searchedWreckage },
    { label: 'Explore the forest', done: objectives.explored },
    { label: 'Collect sticks & stone', done: objectives.collectedWoodAndStone },
    { label: 'Find berries & water', done: objectives.foundBerriesAndWater },
    { label: 'Obtain an axe', done: objectives.craftedAxe },
    { label: 'Build a campfire', done: objectives.builtCampfire },
    { label: 'Build a shelter', done: objectives.builtShelter },
    { label: 'Survive until morning', done: objectives.survivedNight },
  ];
  const completedCount = objectiveSteps.filter((s) => s.done).length;

  const barRow = (
    label: string,
    value: number,
    barColor: string,
    iconColor: string,
    Icon: typeof Heart,
    lowWarn: boolean,
  ) => {
    const pct = Math.max(0, Math.min(100, Math.round(value)));
    return (
      <div className="flex items-center gap-2" title={`${label}: ${pct}%`}>
        <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: lowWarn ? '#eb665b' : iconColor }} />
        <div className="w-24 sm:w-28 h-[7px] rounded-full bg-[#f4f7f2]/14 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-150"
            style={{
              width: `${pct}%`,
              backgroundColor: lowWarn ? '#eb665b' : barColor,
            }}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* Damage Vignette */}
      {hurtFlash > 0.01 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(160,32,28,0) 46%, rgba(168,28,24,0.68) 100%)',
            opacity: Math.min(1, hurtFlash),
          }}
        />
      )}

      {/* Underwater Tint */}
      {snapshot.isUnderwater && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(16,74,90,0.16) 28%, rgba(8,42,54,0.72) 100%)',
          }}
        />
      )}

      {/* Spyglass Scope Vignette */}
      {snapshot.spyglassActive && (
        <div
          className="fixed inset-0 pointer-events-none flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle at center, rgba(0,0,0,0) 30%, rgba(4,8,5,0.92) 52%, rgba(2,4,3,0.98) 100%)',
          }}
        >
          <div className="w-[56vmin] h-[56vmin] rounded-full border-2 border-[#d4af5c]/65" />
        </div>
      )}

      {/* Top Row: Compact Reference-Matched Survival Bars (Left) + Day/Clock/Weather/Controls (Right) */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5 pointer-events-auto">
          <div className="rounded-[7px] border border-[#6bc453]/26 bg-[rgba(10,16,11,0.82)] px-2.5 py-2 flex flex-col gap-[7px]">
            {barRow('Health', stats.health, '#67c44f', '#65d1c6', Heart, stats.health <= 25)}
            {(stats.armor ?? 0) > 0 &&
              barRow('Armor', stats.armor ?? 0, '#93d5e6', '#b4e6f5', Shield, (stats.armor ?? 0) <= 18)}
            {barRow('Hunger', stats.hunger, '#d9b547', '#e5cd77', Utensils, stats.hunger <= 20)}
            {barRow('Thirst', stats.thirst, '#3ea3d4', '#63c5f0', Droplets, stats.thirst <= 20)}
            {barRow('Stamina', stats.stamina ?? 100, '#6bc453', '#b8e8a8', Zap, (stats.stamina ?? 100) <= 18)}
            {(snapshot.isSwimming || snapshot.isUnderwater || (stats.oxygen ?? 100) < 98) &&
              barRow('Oxygen', stats.oxygen ?? 100, '#4ec4db', '#7ce0f5', Waves, (stats.oxygen ?? 100) <= 25)}
          </div>

          {/* Discreet Status Notes */}
          {(snapshot.isNearCampfire ||
            snapshot.isNearShelter ||
            snapshot.isSwimming ||
            snapshot.isRidingBoat ||
            snapshot.crouching ||
            (snapshot.fishingState && snapshot.fishingState !== 'idle')) && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 px-1 text-[10.5px] font-medium text-[#f4f7f2]/90">
              {snapshot.isNearCampfire && (
                <span className="inline-flex items-center gap-1 text-[#d9f0a4]">
                  <Flame className="w-3 h-3 text-[#7ed962]" /> Warm
                </span>
              )}
              {snapshot.isNearShelter && (
                <span className="inline-flex items-center gap-1 text-[#b8e8a8]">
                  <Home className="w-3 h-3" /> Sheltered
                </span>
              )}
              {snapshot.crouching && (
                <span className="text-[#cfe8c7]">Crouched</span>
              )}
              {snapshot.isRidingBoat && (
                <span className="text-[#9fdcf0]">Rowboat · E Exit</span>
              )}
              {snapshot.isSwimming && !snapshot.isRidingBoat && (
                <span className="inline-flex items-center gap-1 text-[#9fdcf0]">
                  <Waves className="w-3 h-3" /> Space Rise · C Dive
                </span>
              )}
              {snapshot.fishingState === 'waiting' && (
                <span className="text-[#f0e08a]">Fishing — watch bobber</span>
              )}
              {snapshot.fishingState === 'bite' && (
                <span className="text-[#7ed962] font-bold">Fish on! Reel in!</span>
              )}
            </div>
          )}

          {/* Active Continuous Objective Card */}
          {snapshot.activeObjective && (
            <div className="rounded-[6px] border border-[#6bc453]/30 bg-[rgba(10,16,11,0.82)] max-w-[238px] px-2.5 py-2 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.07em] text-[#8ee672]">
                <span>Objective #{snapshot.activeObjective.totalCompleted + 1}</span>
                <span className="font-mono-num text-[#dce4d9]">
                  {snapshot.activeObjective.current}/{snapshot.activeObjective.target}
                </span>
              </div>
              <div className="text-[11.5px] font-semibold text-[#f4f7f2] leading-tight">
                {snapshot.activeObjective.title}
              </div>
              <div className="text-[10px] text-[#b8c4b5] leading-snug">
                {snapshot.activeObjective.detail}
              </div>
              <div className="h-[4px] rounded-full bg-[#f4f7f2]/14 overflow-hidden mt-0.5">
                <div
                  className="h-full rounded-full bg-[#6bc453] transition-all duration-200"
                  style={{
                    width: `${Math.max(4, Math.min(100, (snapshot.activeObjective.current / Math.max(1, snapshot.activeObjective.target)) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Collapsible Survival Checklist */}
          <div className="hidden sm:block rounded-[6px] border border-[#6bc453]/20 bg-[rgba(10,16,11,0.72)] max-w-[238px]">
            <button
              type="button"
              onClick={() => setObjectivesOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2.5 px-2.5 py-1.5 text-left text-[11px] font-medium text-[#f4f7f2]/88 hover:text-[#f4f7f2] cursor-pointer"
            >
              <span className="truncate">
                Survival Goals <span className="font-mono-num text-[#7ed962] ml-1">{completedCount}/{objectiveSteps.length}</span>
              </span>
              {objectivesOpen ? <ChevronUp className="w-3.5 h-3.5 shrink-0 text-[#b8c4b5]" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[#b8c4b5]" />}
            </button>
            {objectivesOpen && (
              <ul className="px-2.5 pb-2 pt-1 flex flex-col gap-1 border-t border-[#6bc453]/14">
                {objectiveSteps.map((step) => (
                  <li
                    key={step.label}
                    className={`flex items-center gap-2 text-[10.5px] leading-snug ${
                      step.done ? 'text-[#f4f7f2]/42 line-through' : 'text-[#f4f7f2]/85'
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center shrink-0 ${
                        step.done
                          ? 'border-[#6bc453] bg-[#6bc453]/25 text-[#b8f0a4]'
                          : 'border-[#f4f7f2]/28'
                      }`}
                    >
                      {step.done && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <span className="truncate">{step.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Top-Right: Stacked Day/Time + Weather/°C Card matching Reference + Icon Controls */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
          <div className="flex items-start gap-1.5">
            <div className="flex flex-col items-end gap-1">
              <div className="rounded-[6px] border border-[#6bc453]/26 bg-[rgba(10,16,11,0.84)] px-3 py-1.5 flex items-center gap-2 text-[12px]">
                <span className="text-[#dce4d9] font-medium whitespace-nowrap">
                  Day <span className="font-mono-num text-[#f4f7f2] font-semibold">{day}</span>
                </span>
                <span className="font-mono-num text-[#f4f7f2] font-semibold">{formatTimeOfDay(timeOfDay)}</span>
                {isNight ? (
                  <Moon className="w-3.5 h-3.5 text-[#a9c4e6] shrink-0" />
                ) : (
                  <WeatherIcon weather={weather} className="w-3.5 h-3.5 shrink-0" />
                )}
              </div>

              <div className="rounded-[6px] border border-[#6bc453]/22 bg-[rgba(10,16,11,0.80)] px-2.5 py-1 flex items-center gap-2 text-[11.5px]">
                <WeatherIcon weather={weather} className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline text-[#b8c4b5]">{getWeatherLabel(weather)}</span>
                <span className="inline-flex items-center gap-0.5 font-mono-num font-semibold text-[#f4f7f2]">
                  <Thermometer className="w-3 h-3 text-[#7ed962]" />
                  {temperatureC ?? 18}°C
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={onPause}
                aria-label="Pause"
                title="Pause / Settings (Esc)"
                className="w-8 h-8 rounded-[6px] border border-[#6bc453]/26 bg-[rgba(10,16,11,0.84)] flex items-center justify-center text-[#dce4d9] hover:text-[#f4f7f2] hover:border-[#6bc453]/65 cursor-pointer shrink-0"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleFullscreen}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                className="w-8 h-8 rounded-[6px] border border-[#6bc453]/22 bg-[rgba(10,16,11,0.80)] flex items-center justify-center text-[#b8c4b5] hover:text-[#f4f7f2] hover:border-[#6bc453]/65 cursor-pointer shrink-0"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenPanel(activePanel === 'locations' ? null : 'locations')}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-[10.5px] text-[#dce4d9] bg-[rgba(10,16,11,0.7)] border border-[#6bc453]/18 hover:text-[#f4f7f2] hover:border-[#6bc453]/50 cursor-pointer"
          >
            <Compass className="w-3 h-3 text-[#7ed962]" />
            <span>{currentRegionName}</span>
            <span className="text-[#6bc453]/45">·</span>
            <span className="font-mono-num text-[#b8e8a8]">
              {discoveredLocationIds.length}/{totalLocations}
            </span>
          </button>

          {multiplayer?.connected && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenMultiplayer}
                className="inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-[10.5px] text-[#dce4d9] bg-[rgba(10,16,11,0.82)] border border-[#6bc453]/28 hover:text-[#f4f7f2] hover:border-[#7ed962] cursor-pointer"
              >
                <Users className="w-3 h-3 text-[#7ed962]" />
                <span>Players:</span>
                <span className="font-mono-num font-bold text-[#c6f0b9]">
                  {multiplayer.playerCount}/{multiplayer.maxPlayers}
                </span>
                {multiplayer.roomCode && (
                  <span className="hidden sm:inline font-mono-num text-[#8ee672]">· {multiplayer.roomCode}</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => onToggleChat(!chatOpen)}
                title="Team Chat (T)"
                className={`inline-flex items-center gap-1 rounded-[5px] px-2 py-1 text-[10.5px] border cursor-pointer ${
                  chatOpen
                    ? 'border-[#7ed962] bg-[#316826] text-[#f4f7f2]'
                    : 'border-[#6bc453]/24 bg-[rgba(10,16,11,0.82)] text-[#dce4d9] hover:border-[#7ed962]'
                }`}
              >
                <MessageSquare className="w-3 h-3 text-[#7ed962]" />
                <span className="hidden sm:inline">Chat</span>
              </button>
            </div>
          )}

          {snapshot.playerPos && (
            <CornerMinimap
              playerPos={snapshot.playerPos}
              inCave={Boolean(snapshot.inCave)}
              activeCaveId={snapshot.activeCaveId}
              crashSitePos={snapshot.crashSitePos ?? { x: 0, z: 0 }}
              structures={snapshot.placedStructuresSummary ?? []}
              markers={snapshot.mapMarkers ?? []}
              onOpenMap={onOpenMap}
            />
          )}
        </div>
      </div>

      {/* Floating Green-Dot Overhead Player Name Tags */}
      {!placement.active &&
        activePanel === null &&
        multiplayer?.connected &&
        multiplayer.remoteTags.map((tag) => (
          <div
            key={tag.id}
            className="fixed z-10 pointer-events-none whitespace-nowrap -translate-x-1/2 -translate-y-full inline-flex items-center gap-1.5 select-none"
            style={{
              left: `${tag.screenX}%`,
              top: `${tag.screenY}%`,
            }}
          >
            <span className="w-2 h-2 rounded-full bg-[#6bc453] shadow-[0_0_6px_rgba(107,196,83,0.95)]" />
            <span
              className="text-[12px] font-bold text-[#f4f7f2]"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.95)' }}
            >
              {tag.name}
            </span>
          </div>
        ))}

      {/* Underground Cave Boss Health Bar */}
      {snapshot.activeBoss && (
        <div
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[min(420px,84vw)] rounded-[8px] border px-3.5 py-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.65)] ${
            snapshot.activeCaveId === 'wolf'
              ? 'border-[#ff793b]/60 bg-[rgba(22,10,8,0.88)]'
              : 'border-[#5ad9ff]/55 bg-[rgba(8,14,22,0.88)]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span
              className={`inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.1em] ${
                snapshot.activeCaveId === 'wolf' ? 'text-[#ffb48a]' : 'text-[#9beeff]'
              }`}
            >
              {snapshot.activeCaveId === 'wolf' ? (
                <Flame className="w-3.5 h-3.5 text-[#ff6f2c]" />
              ) : (
                <Zap className="w-3.5 h-3.5 text-[#5ce1ff]" />
              )}
              {snapshot.activeBoss.name}
            </span>
            <span className="font-mono-num text-[11px] font-bold text-[#f4f7f2]">
              {snapshot.activeBoss.hp} / {snapshot.activeBoss.maxHp}
            </span>
          </div>
          <div className="h-[8px] rounded-full bg-white/12 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-150 ${
                snapshot.activeCaveId === 'wolf' ? 'bg-[#ff6624]' : 'bg-[#3ecfff]'
              }`}
              style={{
                width: `${Math.max(0, Math.min(100, (snapshot.activeBoss.hp / Math.max(1, snapshot.activeBoss.maxHp)) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Underground Cave Depth Tag */}
      {snapshot.inCave && !snapshot.activeBoss && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-15 pointer-events-none rounded-[6px] border border-[#6bc453]/28 bg-[rgba(8,12,14,0.82)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-[#b9e6f5]">
          {snapshot.activeCaveId === 'wolf' ? 'Wolf God Cavern' : 'Deer God Cavern'}
        </div>
      )}

      {/* Subtle Crisp Crosshair */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        {!placement.active && activePanel === null && (
          <div className="relative w-4 h-4 flex items-center justify-center">
            <span
              className={`block w-3.5 h-[1.5px] rounded-full ${prompt ? 'bg-[#a6f090]' : 'bg-white/75'}`}
              style={{ boxShadow: '0 0 3px rgba(0,0,0,0.9)' }}
            />
            <span
              className={`block w-[1.5px] h-3.5 rounded-full absolute ${prompt ? 'bg-[#a6f090]' : 'bg-white/75'}`}
              style={{ boxShadow: '0 0 3px rgba(0,0,0,0.9)' }}
            />
          </div>
        )}
      </div>

      {/* Reference-Matched Floating White [E] Interaction Prompt */}
      {!placement.active && activePanel === null && prompt && prompt.screenX !== undefined && prompt.screenY !== undefined && (
        <div
          className="fixed z-20 pointer-events-none whitespace-nowrap -translate-x-1/2 -translate-y-full flex flex-col items-center gap-0.5 select-none"
          style={{
            left: `${prompt.screenX}%`,
            top: `${prompt.screenY}%`,
          }}
        >
          <span
            className="rounded-[5px] border border-[#f4f7f2]/28 bg-[rgba(10,16,11,0.82)] px-2.5 py-1 text-[12.5px] font-semibold text-white"
            style={{
              textShadow: '0 1px 2px rgba(0,0,0,0.85)',
            }}
          >
            [{prompt.key}] {prompt.label}
          </span>
          {prompt.detail && (
            <span
              className="text-[10.5px] font-medium text-[#d8f0cf]"
              style={{
                textShadow: '0 1px 3px rgba(0,0,0,0.95)',
              }}
            >
              {prompt.detail}
            </span>
          )}
        </div>
      )}

      {/* Multiplayer Team Chat Drawer (Left Side) */}
      {multiplayer?.connected && (chatOpen || (recentChatVisible && multiplayer.chat.length > 0)) && (
        <div
          className={`fixed left-3 sm:left-4 bottom-28 sm:bottom-24 z-20 w-[265px] sm:w-[300px] rounded-[7px] border border-[#6bc453]/28 bg-[rgba(10,16,11,0.86)] p-2.5 flex flex-col gap-2 ${
            chatOpen ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div className="max-h-32 overflow-y-auto forest-scroll flex flex-col gap-1 text-[11px]">
            {multiplayer.chat.slice(-6).map((msg) => (
              <div key={msg.id} className="leading-snug text-[#dce4d9]">
                <span className="font-bold text-[#8ee672]">{msg.sender}: </span>
                <span className="break-words text-[#f4f7f2]">{msg.text}</span>
              </div>
            ))}
            {multiplayer.chat.length === 0 && (
              <div className="text-[#8f9f8c] text-[10.5px]">Say hello to your team…</div>
            )}
          </div>
          {chatOpen && (
            <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5">
              <input
                ref={chatInputRef}
                type="text"
                maxLength={140}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    onToggleChat(false);
                  }
                }}
                placeholder="Type message (Enter to send)"
                className="flex-1 h-8 rounded-[5px] border border-[#6bc453]/30 bg-[#0b120c] px-2.5 text-xs text-[#f4f7f2] placeholder-[#8f9f8c]/60 focus:outline-none focus:border-[#7ed962]"
              />
              <button
                type="submit"
                aria-label="Send chat"
                className="w-8 h-8 rounded-[5px] border border-[#7ed962] bg-[#316826] text-[#f4f7f2] flex items-center justify-center hover:bg-[#3d822f] cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          )}
        </div>
      )}

      {/* Toast Notification, Hotbar & Bottom Utility Row */}
      <div className="flex flex-col items-center gap-2 mb-0.5 sm:mb-0">
        {toast && (
          <div
            className={`rounded-[6px] border px-3.5 py-1.5 text-xs font-medium max-w-[90vw] truncate ${
              toast.tone === 'success'
                ? 'border-[#6bc453]/50 bg-[rgba(14,28,14,0.94)] text-[#c6f0b9]'
                : toast.tone === 'warning'
                  ? 'border-[#e25c54]/50 bg-[rgba(34,14,14,0.94)] text-[#f5b8b4]'
                  : 'border-[#6bc453]/28 bg-[rgba(10,16,11,0.92)] text-[#f4f7f2]'
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Active Building Placement Bar */}
        {placement.active && (
          <div className="pointer-events-auto rounded-[6px] border border-[#6bc453]/38 bg-[rgba(10,16,11,0.92)] px-3 py-2 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs">
            <span className="font-semibold text-[#f4f7f2] whitespace-nowrap">
              Place {placement.blueprintName || placement.type}
            </span>
            <span className={`font-semibold whitespace-nowrap ${placement.valid ? 'text-[#7ed962]' : 'text-[#ee7b74]'}`}>
              {placement.valid ? 'Valid spot' : placement.reason || 'Blocked'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onRotatePreview}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[32px] rounded border border-[#6bc453]/28 text-[#f4f7f2] hover:bg-[#6bc453]/15 cursor-pointer whitespace-nowrap"
              >
                <RotateCw className="w-3.5 h-3.5" /> Rotate (R)
              </button>
              <button
                type="button"
                onClick={onConfirmPlacement}
                disabled={!placement.valid}
                className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-[32px] rounded font-bold whitespace-nowrap ${
                  placement.valid
                    ? 'border border-[#7ed962] bg-[#316b25] text-[#f4f7f2] hover:bg-[#3d852e] cursor-pointer'
                    : 'bg-[#f4f7f2]/12 text-[#f4f7f2]/38 cursor-not-allowed'
                }`}
              >
                <Check className="w-3.5 h-3.5" /> Place (E)
              </button>
              <button
                type="button"
                onClick={onCancelPlacement}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[32px] rounded border border-[#f4f7f2]/20 text-[#dce4d9] hover:bg-[#f4f7f2]/10 cursor-pointer whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" /> Cancel
              </button>
            </div>
          </div>
        )}

        {/* 5-Slot Hotbar */}
        <HotbarOverlay
          snapshot={snapshot}
          isTouch={isTouch}
          onSelectSlot={onSelectHotbar}
          onUseActive={onUseActiveHotbar}
        />

        {/* Reference-Matched Bottom Navigation Row: Inventory · Crafting · Building (+ 1st/3rd) */}
        <div
          className={`pointer-events-auto flex items-center gap-1.5 sm:gap-2 max-w-[96vw] overflow-x-auto ${
            isTouch ? 'mb-0.5' : ''
          }`}
        >
          <button
            type="button"
            onClick={() => onOpenPanel(activePanel === 'inventory' ? null : 'inventory')}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 h-[36px] rounded-[6px] border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              activePanel === 'inventory' || activePanel === 'equipment'
                ? 'border-[#7ed962] bg-[#2e6324] text-[#f4f7f2]'
                : bagFull
                  ? 'border-[#d95f56]/70 bg-[rgba(58,20,18,0.88)] text-[#ffd4d0]'
                  : 'border-[#6bc453]/28 bg-[rgba(10,16,11,0.88)] text-[#f4f7f2] hover:border-[#6bc453]/65'
            }`}
          >
            <Backpack className="w-3.5 h-3.5 text-[#7ed962]" />
            <span>Inventory</span>
            <span className="hidden sm:inline font-mono-num text-[10px] text-[#b8c4b5]">{usedSlots}/{capacity}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenPanel(activePanel === 'crafting' ? null : 'crafting')}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 h-[36px] rounded-[6px] border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              activePanel === 'crafting'
                ? 'border-[#7ed962] bg-[#2e6324] text-[#f4f7f2]'
                : 'border-[#6bc453]/28 bg-[rgba(10,16,11,0.88)] text-[#f4f7f2] hover:border-[#6bc453]/65'
            }`}
          >
            <Hammer className="w-3.5 h-3.5 text-[#7ed962]" />
            <span>Crafting</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenPanel(activePanel === 'building' ? null : 'building')}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 h-[36px] rounded-[6px] border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              activePanel === 'building'
                ? 'border-[#7ed962] bg-[#2e6324] text-[#f4f7f2]'
                : 'border-[#6bc453]/28 bg-[rgba(10,16,11,0.88)] text-[#f4f7f2] hover:border-[#6bc453]/65'
            }`}
          >
            <Home className="w-3.5 h-3.5 text-[#7ed962]" />
            <span>Building</span>
          </button>

          <button
            type="button"
            onClick={onToggleCamera}
            title="Switch Camera (V)"
            className="inline-flex items-center gap-1 px-2.5 h-[36px] rounded-[6px] border border-[#6bc453]/24 bg-[rgba(10,16,11,0.84)] text-[#dce4d9] hover:border-[#6bc453]/65 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5 text-[#b8c4b5]" />
            <span className="font-mono-num">{cameraMode === 'first' ? '1P' : '3P'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
