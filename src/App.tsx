/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { CookingPanel } from './components/CookingPanel';
import { CutsceneOverlay } from './components/CutsceneOverlay';
import { DevPerfOverlay } from './components/DevPerfOverlay';
import { EndScreen } from './components/EndScreen';
import { GamePanelModal } from './components/GamePanelModal';
import { HudOverlay } from './components/HudOverlay';
import { MainMenu } from './components/MainMenu';
import { MapModal } from './components/Minimap';
import { MobileControls } from './components/MobileControls';
import { MultiplayerModal } from './components/MultiplayerModal';
import { ForestGameEngine, getSavedGamePreview } from './game/engine';
import { createEmptyHotbar, createEmptySlots } from './game/inventory';
import { clearRoomCodeFromUrl, getRoomCodeFromUrl } from './game/multiplayerClient';
import {
  deleteMpSaveSlot,
  deleteSaveSlot,
  listMpSaveSlots,
  listSaveSlots,
  loadMpGameFromStorage,
  loadSettingsFromStorage,
} from './game/storage';
import {
  ArmorSlotId,
  CraftableId,
  DEFAULT_SETTINGS,
  HudSnapshot,
  INITIAL_INVENTORY,
  INITIAL_OBJECTIVES,
  INITIAL_SUMMARY,
  INVENTORY_CAPACITY,
  MapMarkerCategory,
  PanelTab,
  SaveData,
  SaveSlotSummary,
  Settings,
  StructureType,
  WORLD_LOCATIONS,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'menu',
  stats: { health: 100, hunger: 100, thirst: 100, armor: 0 },
  inventory: { ...INITIAL_INVENTORY },
  slots: createEmptySlots(),
  hotbar: createEmptyHotbar(),
  activeHotbarIdx: 0,
  capacity: INVENTORY_CAPACITY,
  usedSlots: 0,
  equippedTool: null,
  equippedSlot: null,
  day: 1,
  timeOfDay: 9.0,
  isNight: false,
  isNearCampfire: false,
  isNearShelter: false,
  pointerLocked: false,
  prompt: null,
  placement: { active: false, type: null, valid: false, rotationDeg: 0 },
  objectives: { ...INITIAL_OBJECTIVES },
  summary: { ...INITIAL_SUMMARY },
  toast: null,
  webglError: null,
  inShallowWater: false,
  sprinting: false,
  weather: 'sunny',
  rainIntensity: 0,
  windIntensity: 0.2,
  cameraMode: 'first',
  discoveredLocationIds: ['starting_glade'],
  totalLocations: WORLD_LOCATIONS.length,
  hurtFlash: 0,
  currentRegionName: 'Starting Glade',
  cutscene: { active: false, progress: 0, caption: '', blackout: 0 },
  crashLootFound: 0,
  crashLootTotal: 10,
  hasBedRespawn: false,
  temperatureC: 18,
  crouching: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ForestGameEngine | null>(null);
  const activePanelRef = useRef<PanelTab>(null);
  const multiplayerOpenRef = useRef(false);
  const chatOpenRef = useRef(false);
  const mapOpenRef = useRef(false);
  const cookingPanelOpenRef = useRef<'campfire' | 'furnace' | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [activePanel, setActivePanel] = useState<PanelTab>(null);
  const [inviteRoomCode] = useState<string | null>(() => getRoomCodeFromUrl());
  const [multiplayerOpen, setMultiplayerOpen] = useState<boolean>(() => getRoomCodeFromUrl() !== null);
  const [chatOpen, setChatOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [settings, setSettings] = useState<Settings>(() => loadSettingsFromStorage());
  const [savePreview, setSavePreview] = useState<SaveData | null>(() => getSavedGamePreview());
  const [saveSlots, setSaveSlots] = useState<SaveSlotSummary[]>(() => listSaveSlots());
  const [mpSavePreview, setMpSavePreview] = useState<SaveData | null>(() => loadMpGameFromStorage());
  const [mpSaveSlots, setMpSaveSlots] = useState<SaveSlotSummary[]>(() => listMpSaveSlots());
  const [isTouch, setIsTouch] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const pendingJoinCloseRef = useRef(false);

  const refreshSaves = useCallback(() => {
    setSavePreview(getSavedGamePreview());
    setSaveSlots(listSaveSlots());
    setMpSavePreview(loadMpGameFromStorage());
    setMpSaveSlots(listMpSaveSlots());
  }, []);

  useEffect(() => {
    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        setIsFullscreen(true);
      } else {
        setIsFullscreen(false);
      }
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  useEffect(() => {
    activePanelRef.current = activePanel;
    multiplayerOpenRef.current = multiplayerOpen;
    chatOpenRef.current = chatOpen;
    mapOpenRef.current = mapOpen;
    cookingPanelOpenRef.current = hud.cookingPanelOpen ?? null;
    engineRef.current?.setPanelOpen(activePanel !== null || multiplayerOpen || chatOpen || mapOpen);
  }, [activePanel, multiplayerOpen, chatOpen, mapOpen, hud.cookingPanelOpen]);

  useEffect(() => {
    if (hud.phase === 'cutscene' && multiplayerOpen) {
      pendingJoinCloseRef.current = false;
      setMultiplayerOpen(false);
    } else if (pendingJoinCloseRef.current && hud.multiplayer?.connected && !hud.multiplayer.isHost) {
      pendingJoinCloseRef.current = false;
      setMultiplayerOpen(false);
    }
  }, [hud.phase, hud.multiplayer?.connected, hud.multiplayer?.isHost, multiplayerOpen]);

  useEffect(() => {
    const checkTouch = () => {
      const hasTouch =
        window.matchMedia('(pointer: coarse)').matches ||
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0;
      setIsTouch(hasTouch || window.innerWidth < 768);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  useEffect(() => {
    if (!canvasMountRef.current) return;

    const engine = new ForestGameEngine(
      canvasMountRef.current,
      (snapshot) => {
        setHud(snapshot);
        if (snapshot.phase === 'menu') {
          setSavePreview(getSavedGamePreview());
          setSaveSlots(listSaveSlots());
          setMpSavePreview(loadMpGameFromStorage());
          setMpSaveSlots(listMpSaveSlots());
        }
      },
      (shortcut) => {
        const current = activePanelRef.current;
        if (shortcut === 'chat') {
          if (current === null && !multiplayerOpenRef.current) {
            setMapOpen(false);
            setChatOpen((v) => !v);
          }
          return;
        }
        if (shortcut === 'map') {
          setActivePanel(null);
          setMultiplayerOpen(false);
          setChatOpen(false);
          setMapOpen((v) => !v);
          return;
        }
        if (shortcut === 'pause') {
          if (chatOpenRef.current) {
            setChatOpen(false);
            return;
          }
          if (mapOpenRef.current) {
            setMapOpen(false);
            return;
          }
          if (multiplayerOpenRef.current) {
            setMultiplayerOpen(false);
            return;
          }
          if (cookingPanelOpenRef.current) {
            engineRef.current?.closeCookingPanel();
            return;
          }
          if (current !== null) {
            setActivePanel(null);
            engineRef.current?.resumeGame();
          } else {
            engineRef.current?.pauseGame();
          }
          return;
        }
        if (shortcut === 'inventory' || shortcut === 'crafting' || shortcut === 'building') {
          setMultiplayerOpen(false);
          setChatOpen(false);
          setMapOpen(false);
          setActivePanel((prev) => (prev === shortcut ? null : shortcut));
        }
      },
    );

    engineRef.current = engine;
    setSettings(engine.getSettings());

    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1') {
      engine.startNewGame();
      engine.skipCutscene();
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleNewGame = useCallback(() => {
    setActivePanel(null);
    engineRef.current?.startNewGame();
  }, []);

  const handleContinue = useCallback(() => {
    setActivePanel(null);
    const ok = engineRef.current?.continueGame();
    if (!ok) {
      refreshSaves();
    }
  }, [refreshSaves]);

  const handleLoadSlot = useCallback(
    (slotId: string) => {
      setActivePanel(null);
      const ok = engineRef.current?.loadGameFromSlot(slotId);
      if (!ok) {
        refreshSaves();
      }
    },
    [refreshSaves],
  );

  const handleDeleteSlot = useCallback(
    (slotId: string) => {
      deleteSaveSlot(slotId);
      refreshSaves();
    },
    [refreshSaves],
  );

  const handleOpenPanel = useCallback((tab: PanelTab) => {
    setActivePanel(tab);
  }, []);

  const handleCloseModal = useCallback(() => {
    setActivePanel(null);
    if (hud.phase === 'paused') {
      engineRef.current?.resumeGame();
    }
  }, [hud.phase]);

  const handlePause = useCallback(() => {
    setActivePanel(null);
    engineRef.current?.pauseGame();
  }, []);

  const handleMainMenu = useCallback(() => {
    setActivePanel(null);
    engineRef.current?.returnToMenu();
    refreshSaves();
  }, [refreshSaves]);

  const handleCraft = useCallback((id: CraftableId): { ok: boolean; message: string } => {
    if (!engineRef.current) return { ok: false, message: 'Game engine not ready.' };
    return engineRef.current.craftItem(id);
  }, []);

  const handleMoveSlot = useCallback((fromIdx: number, toIdx: number) => {
    engineRef.current?.moveInventorySlot(fromIdx, toIdx);
  }, []);

  const handleSplitSlot = useCallback((idx: number) => {
    engineRef.current?.splitInventorySlot(idx);
  }, []);

  const handleDropSlot = useCallback((idx: number, qty: number) => {
    engineRef.current?.dropInventorySlot(idx, qty);
  }, []);

  const handleUseSlot = useCallback(
    (idx: number) => {
      const slot = hud.slots[idx];
      if (!slot) return;
      const isStructure = slot.itemId === 'campfire' || slot.itemId === 'shelter';
      if (isStructure) {
        setActivePanel(null);
        if (hud.phase === 'paused') {
          engineRef.current?.resumeGame();
        }
      }
      engineRef.current?.useInventorySlot(idx);
    },
    [hud.phase, hud.slots],
  );

  const handleAssignHotbar = useCallback((slotIdx: number, hotbarIdx: number) => {
    engineRef.current?.assignSlotToHotbar(slotIdx, hotbarIdx);
  }, []);

  const handleEquipArmor = useCallback((slotIdx: number) => {
    engineRef.current?.equipArmorFromSlot(slotIdx);
  }, []);

  const handleUnequipArmor = useCallback((armorSlot: ArmorSlotId) => {
    engineRef.current?.unequipArmorSlot(armorSlot);
  }, []);

  const handleSelectHotbar = useCallback((idx: number) => {
    engineRef.current?.selectHotbarSlot(idx);
  }, []);

  const handleUseActiveHotbar = useCallback(() => {
    engineRef.current?.useActiveHotbarItem();
  }, []);

  const handleToggleCamera = useCallback(() => {
    engineRef.current?.toggleCameraMode();
    if (engineRef.current) {
      setSettings(engineRef.current.getSettings());
    }
  }, []);

  const handleStartPlacement = useCallback(
    (type: StructureType) => {
      setActivePanel(null);
      engineRef.current?.startPlacement(type);
      if (hud.phase === 'paused') {
        engineRef.current?.resumeGame();
      }
    },
    [hud.phase],
  );

  const handleBuildBlueprint = useCallback(
    (type: StructureType) => {
      setActivePanel(null);
      engineRef.current?.startBlueprintPlacement(type);
      if (hud.phase === 'paused') {
        engineRef.current?.resumeGame();
      }
    },
    [hud.phase],
  );

  const handleUpdateSettings = useCallback((partial: Partial<Settings>) => {
    engineRef.current?.updateSettings(partial);
    if (engineRef.current) {
      setSettings(engineRef.current.getSettings());
    }
  }, []);

  const handleResetDefaults = useCallback(() => {
    engineRef.current?.updateSettings({ ...DEFAULT_SETTINGS });
    setSettings({ ...DEFAULT_SETTINGS });
  }, []);

  const handleSetTimeOfDay = useCallback((hours: number) => {
    engineRef.current?.setTimeOfDay(hours);
  }, []);

  const handleSaveGame = useCallback(
    (slotId?: string, label?: string): boolean => {
      const ok = slotId
        ? (engineRef.current?.saveToSlot(slotId, label, true) ?? false)
        : (engineRef.current?.saveGame(true) ?? false);
      if (ok) {
        refreshSaves();
      }
      return ok;
    },
    [refreshSaves],
  );

  const handleImportVoiceLine = useCallback(async (cueId: string, file: File): Promise<boolean> => {
    if (!engineRef.current) return false;
    return engineRef.current.importVoiceLine(cueId, file);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void>;
    };
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    const nativeActive = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);

    if (nativeActive) {
      try {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } catch {
        // ignore exit errors and collapse viewport fallback
      }
      setIsFullscreen(false);
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
      return;
    }

    if (isFullscreen) {
      setIsFullscreen(false);
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
      return;
    }

    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      }
    } catch {
      // Embedded preview iframes may block native fullscreen via Permissions-Policy
    }
    setIsFullscreen(true);
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  }, [isFullscreen]);

  const handleQuit = useCallback(async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void>;
    };
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      try {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } catch {
        // ignore exit error
      }
      setIsFullscreen(false);
    } else if (isFullscreen) {
      setIsFullscreen(false);
    }
  }, [isFullscreen]);

  const showMobileControls =
    activePanel === null &&
    !multiplayerOpen &&
    !chatOpen &&
    !mapOpen &&
    (settings.mobileControlsEnabled === 'on'
      ? true
      : settings.mobileControlsEnabled === 'off'
        ? false
        : isTouch);

  const showModal =
    (hud.phase === 'menu' && activePanel === 'settings') ||
    hud.phase === 'paused' ||
    (hud.phase === 'playing' && activePanel !== null);

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 w-screen h-screen z-50 overflow-hidden bg-[#070b08]'
          : 'relative w-full h-full overflow-hidden bg-[#070b08]'
      }
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full z-0" />

      {/* Graceful WebGL fallback */}
      {hud.webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#070b08] p-6 text-center">
          <div className="max-w-sm rounded-[10px] border border-[#6bc453]/35 bg-[#0c130d] p-6">
            <h1 className="font-display text-2xl font-semibold text-[#f4f7f2]">Forest Recreation</h1>
            <p className="mt-3 text-sm text-[#b8c4b5]">{hud.webglError}</p>
          </div>
        </div>
      )}

      {/* Main Menu */}
      {hud.phase === 'menu' && activePanel === null && (
        <MainMenu
          savePreview={savePreview}
          saveSlots={saveSlots}
          onNewGame={handleNewGame}
          onContinue={handleContinue}
          onLoadSlot={handleLoadSlot}
          onDeleteSlot={handleDeleteSlot}
          onOpenMultiplayer={() => setMultiplayerOpen(true)}
          onOpenSettings={() => setActivePanel('settings')}
          onQuit={handleQuit}
        />
      )}

      {/* Airplane Crash Intro Cutscene */}
      {hud.phase === 'cutscene' && (
        <CutsceneOverlay
          cutscene={hud.cutscene}
          onSkip={() => engineRef.current?.skipCutscene()}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud.phase === 'playing' && (
        <>
          <HudOverlay
            snapshot={hud}
            activePanel={activePanel}
            isTouch={isTouch}
            isFullscreen={isFullscreen}
            chatOpen={chatOpen}
            onToggleChat={setChatOpen}
            onSendChat={(text) => engineRef.current?.sendChatMessage(text)}
            onOpenMultiplayer={() => setMultiplayerOpen(true)}
            onOpenMap={() => setMapOpen(true)}
            onOpenPanel={handleOpenPanel}
            onPause={handlePause}
            onToggleFullscreen={handleToggleFullscreen}
            onToggleCamera={handleToggleCamera}
            onSelectHotbar={handleSelectHotbar}
            onUseActiveHotbar={handleUseActiveHotbar}
            onRotatePreview={() => engineRef.current?.rotatePreview()}
            onConfirmPlacement={() => engineRef.current?.confirmPlacement()}
            onCancelPlacement={() => engineRef.current?.cancelPlacement()}
          />
          {mapOpen && activePanel === null && hud.playerPos && (
            <MapModal
              playerPos={hud.playerPos}
              inCave={Boolean(hud.inCave)}
              activeCaveId={hud.activeCaveId}
              crashSitePos={hud.crashSitePos ?? { x: 0, z: 0 }}
              structures={hud.placedStructuresSummary ?? []}
              markers={hud.mapMarkers ?? []}
              onClose={() => setMapOpen(false)}
              onAddMarker={(x: number, z: number, label: string, category: MapMarkerCategory) =>
                engineRef.current?.addMapMarker(x, z, label, category)
              }
              onRemoveMarker={(id: string) => engineRef.current?.removeMapMarker(id)}
            />
          )}
          {hud.cookingPanelOpen && activePanel === null && (
            <CookingPanel
              mode={hud.cookingPanelOpen}
              snapshot={hud}
              onCookItem={(rawId) => engineRef.current?.cookItemAtFire(rawId)}
              onRefuel={() => engineRef.current?.refuelActiveFire()}
              onClose={() => engineRef.current?.closeCookingPanel()}
            />
          )}
          {hud.perfMetrics && (
            <DevPerfOverlay metrics={hud.perfMetrics} />
          )}
          <MobileControls
            visible={showMobileControls}
            buttonSize={settings.mobileButtonSize ?? 'medium'}
            sprinting={hud.sprinting}
            hasPrompt={hud.prompt !== null}
            isPlacing={hud.placement.active}
            hasUsableItem={Boolean(hud.equippedSlot)}
            cameraMode={hud.cameraMode}
            onMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
            onLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
            onToggleSprint={() => engineRef.current?.setTouchSprint(!hud.sprinting)}
            onJump={() => engineRef.current?.triggerJump()}
            onInteract={() => engineRef.current?.triggerInteract()}
            onUseItem={handleUseActiveHotbar}
            onOpenInventory={() => setActivePanel('inventory')}
            onToggleCamera={handleToggleCamera}
          />
        </>
      )}

      {/* Inventory / Crafting / Equipment / Building / Locations / Settings / Pause Modal */}
      {showModal && (
        <GamePanelModal
          mode={hud.phase === 'paused' ? 'pause' : 'panel'}
          activeTab={activePanel}
          snapshot={hud}
          settings={settings}
          isTouch={isTouch}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onSelectTab={setActivePanel}
          onSelectHotbar={handleSelectHotbar}
          onClose={handleCloseModal}
          onCraft={handleCraft}
          onMoveSlot={handleMoveSlot}
          onSplitSlot={handleSplitSlot}
          onDropSlot={handleDropSlot}
          onUseSlot={handleUseSlot}
          onAssignHotbar={handleAssignHotbar}
          onStartPlacement={handleStartPlacement}
          onBuildBlueprint={handleBuildBlueprint}
          onUpdateSettings={handleUpdateSettings}
          onSetTimeOfDay={handleSetTimeOfDay}
          onSaveGame={handleSaveGame}
          onImportVoiceLine={handleImportVoiceLine}
          onOpenMultiplayer={() => {
            setActivePanel(null);
            if (hud.phase === 'paused') {
              engineRef.current?.resumeGame();
            }
            setMultiplayerOpen(true);
          }}
          onMainMenu={handleMainMenu}
          onResetDefaults={handleResetDefaults}
          onEquipArmor={handleEquipArmor}
          onUnequipArmor={handleUnequipArmor}
        />
      )}

      {/* Multiplayer Session Modal */}
      <MultiplayerModal
        open={multiplayerOpen}
        phase={hud.phase}
        multiplayer={hud.multiplayer}
        initialRoomCode={inviteRoomCode}
        mpSavePreview={mpSavePreview}
        mpSaveSlots={mpSaveSlots}
        onClose={() => {
          pendingJoinCloseRef.current = false;
          setMultiplayerOpen(false);
          clearRoomCodeFromUrl();
        }}
        onContinueHost={(name) => {
          setMultiplayerOpen(false);
          const ok = engineRef.current?.hostContinueMultiplayerGame(name);
          if (!ok) refreshSaves();
        }}
        onNewHost={(name) => {
          setMultiplayerOpen(false);
          engineRef.current?.hostNewMultiplayerGame(name);
        }}
        onLoadHostSlot={(slotId, name) => {
          setMultiplayerOpen(false);
          const ok = engineRef.current?.hostLoadMultiplayerSlot(slotId, name);
          if (!ok) refreshSaves();
        }}
        onDeleteMpSlot={(slotId) => {
          deleteMpSaveSlot(slotId);
          refreshSaves();
        }}
        onHostCurrent={(name) => engineRef.current?.hostMultiplayer(name)}
        onJoin={(code, name) => {
          clearRoomCodeFromUrl();
          pendingJoinCloseRef.current = true;
          engineRef.current?.joinMultiplayer(code, name);
        }}
        onLeave={() => {
          pendingJoinCloseRef.current = false;
          setChatOpen(false);
          engineRef.current?.leaveMultiplayer();
        }}
        onClearError={() => {
          pendingJoinCloseRef.current = false;
          engineRef.current?.clearMultiplayerError();
        }}
      />

      {/* Victory & Game Over Overlays */}
      {(hud.phase === 'victory' || hud.phase === 'gameover') && (
        <EndScreen
          variant={hud.phase}
          day={hud.day}
          summary={hud.summary}
          hasBedRespawn={hud.hasBedRespawn}
          onContinueExploring={() => engineRef.current?.resumeGame()}
          onRespawn={() => engineRef.current?.respawnPlayer()}
          onNewGame={handleNewGame}
          onMainMenu={handleMainMenu}
        />
      )}
    </div>
  );
}
