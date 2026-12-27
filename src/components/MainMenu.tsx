import {
  FolderOpen,
  LogOut,
  Play,
  Plus,
  Settings as SettingsIcon,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { formatTimeOfDay, SaveData, SaveSlotSummary } from '../game/types';

interface MainMenuProps {
  savePreview: SaveData | null;
  saveSlots: SaveSlotSummary[];
  onNewGame: () => void;
  onContinue: () => void;
  onLoadSlot: (slotId: string) => void;
  onDeleteSlot: (slotId: string) => void;
  onOpenMultiplayer: () => void;
  onOpenSettings: () => void;
  onQuit: () => void;
}

function PineCrest() {
  return (
    <svg
      viewBox="0 0 180 54"
      className="w-36 sm:w-44 h-11 sm:h-13 mx-auto drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]"
      fill="none"
      aria-hidden="true"
    >
      {/* Center tall spruce */}
      <path d="M90 3 L78 21 H84 L74 35 H82 L71 49 H109 L98 35 H106 L96 21 H102 Z" fill="#f4f7f2" />
      {/* Mid-left pine */}
      <path d="M62 15 L53 29 H58 L50 40 H56 L48 50 H76 L68 40 H74 L66 29 H71 Z" fill="#dce6d9" fillOpacity="0.92" />
      {/* Mid-right pine */}
      <path d="M118 15 L109 29 H114 L106 40 H112 L104 50 H132 L124 40 H130 L122 29 H127 Z" fill="#dce6d9" fillOpacity="0.92" />
      {/* Outer left fir */}
      <path d="M40 24 L33 35 H37 L30 45 H35 L29 51 H51 L45 45 H50 L43 35 H47 Z" fill="#a9c9a2" fillOpacity="0.82" />
      {/* Outer right fir */}
      <path d="M140 24 L133 35 H137 L130 45 H135 L129 51 H151 L145 45 H150 L143 35 H147 Z" fill="#a9c9a2" fillOpacity="0.82" />
      {/* Subtle ground line */}
      <rect x="20" y="50" width="140" height="2" rx="1" fill="#6bc453" fillOpacity="0.65" />
    </svg>
  );
}

export function MainMenu({
  savePreview,
  saveSlots,
  onNewGame,
  onContinue,
  onLoadSlot,
  onDeleteSlot,
  onOpenMultiplayer,
  onOpenSettings,
  onQuit,
}: MainMenuProps) {
  const [confirmNewOpen, setConfirmNewOpen] = useState(false);
  const [loadModalOpen, setLoadModalOpen] = useState(false);
  const [quitNotice, setQuitNotice] = useState<string | null>(null);

  const hasSave = Boolean(savePreview) || saveSlots.length > 0;

  const handleNewGameClick = () => {
    if (hasSave) {
      setConfirmNewOpen(true);
    } else {
      onNewGame();
    }
  };

  const handleQuitClick = () => {
    onQuit();
    setQuitNotice('Fullscreen exited. You can safely close this browser tab anytime.');
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-center p-5 sm:p-8 select-none overflow-hidden">
      {/* Cinematic forest vignette scrim — keeps live 3D wilderness bright & sharp behind */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 44%, rgba(6,11,7,0.22) 0%, rgba(6,11,7,0.58) 62%, rgba(4,7,5,0.88) 100%)',
        }}
      />
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(5,9,6,0.52) 0%, rgba(6,11,7,0.16) 35%, rgba(5,9,6,0.68) 100%)',
        }}
      />

      {/* Center Crest, Title & Reference-Matched 5-Button Stack */}
      <div className="relative z-10 flex flex-col items-center w-full max-w-[330px]">
        <PineCrest />

        <h1 className="mt-1.5 text-center font-display font-bold uppercase leading-none drop-shadow-[0_6px_26px_rgba(0,0,0,0.85)]">
          <span className="block text-[52px] sm:text-[66px] tracking-[0.06em] text-[#f4f7f2]">
            FOREST
          </span>
        </h1>
        <div className="mt-1.5 mb-8 flex items-center justify-center gap-2.5 w-full">
          <span className="block w-8 h-[2px] bg-[#6bc453]" aria-hidden="true" />
          <span className="text-[19px] sm:text-[22px] font-bold uppercase tracking-[0.18em] text-[#7ed962] drop-shadow-[0_3px_12px_rgba(0,0,0,0.9)]">
            RECREATION
          </span>
          <span className="block w-8 h-[2px] bg-[#6bc453]" aria-hidden="true" />
        </div>

        <nav className="flex flex-col gap-2.5 w-full max-w-[272px]" aria-label="Main Menu">
          {/* CONTINUE — primary highlighted green button */}
          <button
            type="button"
            onClick={onContinue}
            disabled={!savePreview}
            className={`group inline-flex items-center justify-between px-5 h-[50px] rounded-[6px] border text-[13px] font-bold uppercase tracking-[0.14em] transition-all ${
              savePreview
                ? 'border-[#7ed962] bg-[rgba(38,82,30,0.92)] text-[#f4f7f2] hover:bg-[rgba(50,106,38,0.96)] shadow-[0_0_22px_rgba(107,196,83,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] cursor-pointer active:scale-[0.99]'
                : 'border-[#6bc453]/22 bg-[rgba(12,18,13,0.62)] text-[#f4f7f2]/38 cursor-not-allowed'
            }`}
          >
            <span className="inline-flex items-center gap-3">
              <Play className="w-4 h-4 fill-current text-[#b8f0a4]" />
              <span>Continue</span>
            </span>
            {savePreview && (
              <span className="font-mono-num text-[10.5px] font-medium tracking-normal text-[#c8ecc0] normal-case">
                D{savePreview.day} {formatTimeOfDay(savePreview.timeOfDay)}
              </span>
            )}
          </button>

          {/* NEW GAME */}
          <button
            type="button"
            onClick={handleNewGameClick}
            className="inline-flex items-center justify-center gap-2.5 px-5 h-[48px] rounded-[6px] border border-[#6bc453]/28 bg-[rgba(11,17,12,0.88)] text-[#f4f7f2] text-[13px] font-semibold uppercase tracking-[0.13em] hover:border-[#6bc453]/75 hover:bg-[rgba(18,28,19,0.94)] transition-all cursor-pointer active:scale-[0.99]"
          >
            <Plus className="w-4 h-4 text-[#7ed962]" />
            <span>New Game</span>
          </button>

          {/* LOAD GAME */}
          <button
            type="button"
            onClick={() => setLoadModalOpen(true)}
            className="inline-flex items-center justify-between px-5 h-[48px] rounded-[6px] border border-[#6bc453]/28 bg-[rgba(11,17,12,0.88)] text-[#f4f7f2] text-[13px] font-semibold uppercase tracking-[0.13em] hover:border-[#6bc453]/75 hover:bg-[rgba(18,28,19,0.94)] transition-all cursor-pointer active:scale-[0.99]"
          >
            <span className="inline-flex items-center gap-2.5 mx-auto">
              <FolderOpen className="w-4 h-4 text-[#7ed962]" />
              <span>Load Game</span>
              {saveSlots.length > 0 && (
                <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[#6bc453]/20 text-[#b8e8a8]">
                  {saveSlots.length}
                </span>
              )}
            </span>
          </button>

          {/* MULTIPLAYER */}
          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="inline-flex items-center justify-center gap-2.5 px-5 h-[48px] rounded-[6px] border border-[#6bc453]/28 bg-[rgba(11,17,12,0.88)] text-[#f4f7f2] text-[13px] font-semibold uppercase tracking-[0.13em] hover:border-[#6bc453]/75 hover:bg-[rgba(18,28,19,0.94)] transition-all cursor-pointer active:scale-[0.99]"
          >
            <Users className="w-4 h-4 text-[#7ed962]" />
            <span>Multiplayer</span>
          </button>

          {/* SETTINGS */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center justify-center gap-2.5 px-5 h-[48px] rounded-[6px] border border-[#6bc453]/28 bg-[rgba(11,17,12,0.88)] text-[#f4f7f2] text-[13px] font-semibold uppercase tracking-[0.13em] hover:border-[#6bc453]/75 hover:bg-[rgba(18,28,19,0.94)] transition-all cursor-pointer active:scale-[0.99]"
          >
            <SettingsIcon className="w-4 h-4 text-[#b8c4b5]" />
            <span>Settings</span>
          </button>

          {/* QUIT */}
          <button
            type="button"
            onClick={handleQuitClick}
            className="inline-flex items-center justify-center gap-2.5 px-5 h-[46px] rounded-[6px] border border-[#f4f7f2]/14 bg-[rgba(10,14,11,0.82)] text-[#d8e0d6] text-[13px] font-semibold uppercase tracking-[0.13em] hover:border-[#6bc453]/45 hover:bg-[rgba(18,24,19,0.92)] transition-all cursor-pointer active:scale-[0.99]"
          >
            <LogOut className="w-4 h-4 text-[#b8c4b5]" />
            <span>Quit</span>
          </button>
        </nav>

        {quitNotice && (
          <div className="mt-4 rounded-[6px] border border-[#6bc453]/35 bg-[rgba(11,17,12,0.94)] px-3.5 py-2 text-center text-[11.5px] text-[#cfe8c7]">
            {quitNotice}
          </div>
        )}
      </div>

      {/* Subtle bottom control bar */}
      <div className="relative z-10 mt-10 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[10.5px] tracking-[0.1em] uppercase text-[#f4f7f2]/52">
        <span>WASD Move</span>
        <span className="text-[#6bc453]/45">·</span>
        <span>Shift Sprint</span>
        <span className="text-[#6bc453]/45">·</span>
        <span>Z Crouch</span>
        <span className="text-[#6bc453]/45">·</span>
        <span>E Interact</span>
        <span className="text-[#6bc453]/45">·</span>
        <span>Tab Inventory</span>
        <span className="text-[#6bc453]/45">·</span>
        <span>C Craft</span>
        <span className="text-[#6bc453]/45">·</span>
        <span>B Build</span>
        <span className="text-[#6bc453]/45">·</span>
        <span>V Camera</span>
      </div>

      {/* New Game Overwrite Confirmation Modal */}
      {confirmNewOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-lg border border-[#6bc453]/45 bg-[#0c130d] p-5 shadow-2xl">
            <h2 className="text-base font-bold uppercase tracking-[0.08em] text-[#f4f7f2]">
              Start New Game?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#b8c4b5]">
              Starting a new wilderness seed will overwrite your active Auto Save slot. Named saves inside Load Game remain untouched until replaced.
            </p>
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setConfirmNewOpen(false);
                  onNewGame();
                }}
                className="flex-1 h-10 rounded-[6px] border border-[#7ed962] bg-[#316826] text-[#f4f7f2] text-xs font-bold uppercase tracking-[0.1em] hover:bg-[#3d8030] cursor-pointer"
              >
                Start Fresh
              </button>
              <button
                type="button"
                onClick={() => setConfirmNewOpen(false)}
                className="flex-1 h-10 rounded-[6px] border border-[#f4f7f2]/20 bg-[#141e16] text-[#dce4d9] text-xs font-semibold uppercase tracking-[0.1em] hover:border-[#6bc453]/50 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Load Game Slots Modal */}
      {loadModalOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/72 p-4">
          <div className="w-full max-w-md rounded-lg border border-[#6bc453]/40 bg-[#0c130d] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#6bc453]/22 bg-[#111b13]">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-[#7ed962]" />
                <h2 className="text-sm font-bold uppercase tracking-[0.1em] text-[#f4f7f2]">
                  Load Saved Game
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLoadModalOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded flex items-center justify-center text-[#b8c4b5] hover:bg-[#6bc453]/15 hover:text-[#f4f7f2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 max-h-[60vh] overflow-y-auto forest-scroll flex flex-col gap-2.5">
              {saveSlots.length === 0 ? (
                <div className="rounded-md border border-[#6bc453]/18 bg-[#121c14] p-6 text-center text-xs text-[#b8c4b5]">
                  No saved games found yet. Start a New Game and rest in a bed or use Quick Save in Settings.
                </div>
              ) : (
                saveSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="rounded-md border border-[#6bc453]/25 bg-[#131d15] p-3 flex items-center justify-between gap-3 hover:border-[#6bc453]/65 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#f4f7f2] truncate">
                        {slot.label}
                      </div>
                      <div className="mt-0.5 text-[11px] font-mono-num text-[#b8c4b5] flex flex-wrap items-center gap-x-2">
                        <span>Day {slot.day} · {formatTimeOfDay(slot.timeOfDay)}</span>
                        <span>HP {slot.health}</span>
                        <span>{slot.structuresCount} built</span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-[#8f9f8c]">
                        {new Date(slot.savedAt).toLocaleString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setLoadModalOpen(false);
                          onLoadSlot(slot.id);
                        }}
                        className="h-9 px-3.5 rounded-[5px] border border-[#7ed962] bg-[#2e6324] text-[#f4f7f2] text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#3a7c2e] cursor-pointer"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSlot(slot.id)}
                        aria-label={`Delete ${slot.label}`}
                        className="h-9 w-9 rounded-[5px] border border-[#f4f7f2]/15 bg-[#18211a] text-[#b8c4b5] hover:border-[#d95f56]/60 hover:text-[#f5b4b0] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
