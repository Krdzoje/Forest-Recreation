import {
  Check,
  Copy,
  FolderOpen,
  Globe,
  Link2,
  LogOut,
  Play,
  Plus,
  Server,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getInviteUrl } from '../game/multiplayerClient';
import { formatTimeOfDay, GamePhase, MultiplayerHudState, SaveData, SaveSlotSummary } from '../game/types';

interface MultiplayerModalProps {
  open: boolean;
  phase: GamePhase;
  multiplayer?: MultiplayerHudState;
  initialRoomCode?: string | null;
  mpSavePreview: SaveData | null;
  mpSaveSlots: SaveSlotSummary[];
  onClose: () => void;
  onContinueHost: (playerName: string) => void;
  onNewHost: (playerName: string) => void;
  onLoadHostSlot: (slotId: string, playerName: string) => void;
  onDeleteMpSlot: (slotId: string) => void;
  onHostCurrent: (playerName: string) => void;
  onJoin: (roomCode: string, playerName: string) => void;
  onLeave: () => void;
  onClearError: () => void;
}

const NAME_STORAGE_KEY = 'forest_player_name';

function loadStoredPlayerName(): string {
  try {
    const saved = localStorage.getItem(NAME_STORAGE_KEY)?.trim();
    return saved && saved.length > 0 ? saved.slice(0, 18) : 'Survivor';
  } catch {
    return 'Survivor';
  }
}

export function MultiplayerModal({
  open,
  phase,
  multiplayer,
  initialRoomCode,
  mpSavePreview,
  mpSaveSlots,
  onClose,
  onContinueHost,
  onNewHost,
  onLoadHostSlot,
  onDeleteMpSlot,
  onHostCurrent,
  onJoin,
  onLeave,
  onClearError,
}: MultiplayerModalProps) {
  const [playerName, setPlayerName] = useState<string>(() => loadStoredPlayerName());
  const [roomCodeInput, setRoomCodeInput] = useState<string>(
    () => initialRoomCode?.toUpperCase().slice(0, 6) ?? '',
  );
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [showLoadSlots, setShowLoadSlots] = useState(false);

  useEffect(() => {
    if (initialRoomCode && !roomCodeInput) {
      setRoomCodeInput(initialRoomCode.toUpperCase().slice(0, 6));
    }
  }, [initialRoomCode, roomCodeInput]);

  useEffect(() => {
    if (!copiedType) return;
    const t = window.setTimeout(() => setCopiedType(null), 1800);
    return () => window.clearTimeout(t);
  }, [copiedType]);

  if (!open) return null;

  const persistName = (raw: string): string => {
    const clean = raw.trim().slice(0, 18) || 'Survivor';
    try {
      localStorage.setItem(NAME_STORAGE_KEY, clean);
    } catch {
      // ignore storage errors
    }
    return clean;
  };

  const withCleanName = (fn: (clean: string) => void) => {
    onClearError();
    const clean = persistName(playerName);
    setPlayerName(clean);
    fn(clean);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    const cleanCode = roomCodeInput.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (cleanCode.length !== 6) return;
    const cleanName = persistName(playerName);
    setPlayerName(cleanName);
    onJoin(cleanCode, cleanName);
  };

  const handleCopy = async (kind: 'code' | 'link') => {
    if (!multiplayer?.roomCode) return;
    const text = kind === 'code' ? multiplayer.roomCode : getInviteUrl(multiplayer.roomCode);
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedType(kind);
    } catch {
      // clipboard blocked fallback ignored
    }
  };

  const cleanJoinCode = roomCodeInput.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const inActiveWorld = phase === 'playing' || phase === 'paused';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[rgba(4,7,5,0.8)]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[10px] border border-[#6bc453]/38 bg-[#0b120c] text-[#f4f7f2] flex flex-col overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.75)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#6bc453]/22 bg-[#0f1810]">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#7ed962]" />
            <div>
              <h2 className="text-[16px] font-bold uppercase tracking-[0.1em] text-[#f4f7f2]">
                Multiplayer
              </h2>
              <p className="text-[11px] text-[#8f9f8c]">
                Survive, build, and explore endless worlds together
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-[5px] flex items-center justify-center text-[#b8c4b5] hover:text-[#f4f7f2] hover:bg-[#6bc453]/18 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col gap-4 max-h-[82vh] overflow-y-auto forest-scroll">
          {multiplayer?.lastError && (
            <div className="rounded-[6px] border border-[#d95f56]/50 bg-[#2a1414] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#f5b4b0]">
              <span>{multiplayer.lastError}</span>
              <button
                type="button"
                onClick={onClearError}
                className="text-[#f5b4b0]/75 hover:text-[#f5b4b0] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {!multiplayer?.connected ? (
            <>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="mp-survivor-name"
                  className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#b8c4b5]"
                >
                  Survivor Name
                </label>
                <input
                  id="mp-survivor-name"
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Enter your name"
                  className="h-10 rounded-[6px] border border-[#6bc453]/30 bg-[#111a12] px-3 text-sm text-[#f4f7f2] placeholder-[#8f9f8c]/60 focus:outline-none focus:border-[#7ed962]"
                />
              </div>

              {inActiveWorld ? (
                <div className="rounded-[7px] border border-[#6bc453]/26 bg-[#111a12] p-4 flex flex-col gap-2.5">
                  <div className="text-xs font-semibold text-[#dce4d9]">
                    Open your current forest world to friends right now.
                  </div>
                  <button
                    type="button"
                    onClick={() => withCleanName(onHostCurrent)}
                    className="w-full h-11 rounded-[6px] border border-[#7ed962] bg-[#316826] text-[#f4f7f2] text-xs font-bold uppercase tracking-[0.12em] hover:bg-[#3d822f] inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Server className="w-4 h-4 text-[#b8f0a4]" />
                    Host Current World
                  </button>
                </div>
              ) : (
                <div className="rounded-[7px] border border-[#6bc453]/26 bg-[#111a12] p-4 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#b8c4b5]">
                      Host Multiplayer World
                    </span>
                    <span className="text-[10.5px] text-[#8f9f8c]">Saves like Singleplayer</span>
                  </div>

                  <button
                    type="button"
                    disabled={!mpSavePreview}
                    onClick={() => withCleanName(onContinueHost)}
                    className={`w-full h-11 rounded-[6px] border px-3.5 flex items-center justify-between text-xs font-bold uppercase tracking-[0.11em] ${
                      mpSavePreview
                        ? 'border-[#7ed962] bg-[#316826] text-[#f4f7f2] hover:bg-[#3d822f] cursor-pointer'
                        : 'border-[#f4f7f2]/12 bg-[#151e16] text-[#f4f7f2]/35 cursor-not-allowed'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Continue
                    </span>
                    {mpSavePreview && (
                      <span className="font-mono-num text-[11px] font-semibold text-[#c6f0b9]">
                        D{mpSavePreview.day} {formatTimeOfDay(mpSavePreview.timeOfDay)}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => withCleanName(onNewHost)}
                    className="w-full h-10 rounded-[6px] border border-[#6bc453]/35 bg-[#162417] text-[#f4f7f2] text-xs font-bold uppercase tracking-[0.1em] hover:border-[#7ed962] hover:bg-[#1e3220] inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-[#7ed962]" />
                    New Multiplayer Game (Plane Crash)
                  </button>

                  <button
                    type="button"
                    disabled={mpSaveSlots.length === 0}
                    onClick={() => setShowLoadSlots((v) => !v)}
                    className={`w-full h-10 rounded-[6px] border px-3.5 flex items-center justify-between text-xs font-bold uppercase tracking-[0.1em] ${
                      mpSaveSlots.length > 0
                        ? 'border-[#6bc453]/26 bg-[#0d160e] text-[#dce4d9] hover:border-[#7ed962]/60 cursor-pointer'
                        : 'border-[#f4f7f2]/10 bg-[#121913] text-[#f4f7f2]/35 cursor-not-allowed'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <FolderOpen className="w-4 h-4 text-[#7ed962]" />
                      Load Saved World
                    </span>
                    {mpSaveSlots.length > 0 && (
                      <span className="font-mono-num text-[11px] text-[#7ed962]">{mpSaveSlots.length}</span>
                    )}
                  </button>

                  {showLoadSlots && mpSaveSlots.length > 0 && (
                    <div className="flex flex-col gap-1.5 pt-1 border-t border-[#6bc453]/18 max-h-48 overflow-y-auto forest-scroll">
                      {mpSaveSlots.map((slot) => (
                        <div
                          key={slot.id}
                          className="flex items-center justify-between gap-2 rounded-[6px] border border-[#6bc453]/24 bg-[#0b120c] px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => withCleanName((clean) => onLoadHostSlot(slot.id, clean))}
                            className="flex-1 text-left cursor-pointer group"
                          >
                            <div className="text-xs font-semibold text-[#f4f7f2] group-hover:text-[#7ed962]">
                              {slot.label}
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 text-[10.5px] text-[#8f9f8c] font-mono-num">
                              <span>Day {slot.day}</span>
                              <span>·</span>
                              <span>{formatTimeOfDay(slot.timeOfDay)}</span>
                              <span>·</span>
                              <span>{slot.structuresCount} builds</span>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteMpSlot(slot.id)}
                            title="Delete save"
                            className="p-1.5 rounded text-[#8f9f8c] hover:text-[#e66f66] hover:bg-[#d95f56]/15 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <form
                onSubmit={handleJoinSubmit}
                className="rounded-[7px] border border-[#6bc453]/22 bg-[#111a12] p-4 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="mp-room-code"
                    className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#b8c4b5]"
                  >
                    Join With Room Code
                  </label>
                  <span className="text-[10px] text-[#8f9f8c]">Starts at Flight 409 crash</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="mp-room-code"
                    type="text"
                    maxLength={6}
                    value={roomCodeInput}
                    onChange={(e) =>
                      setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
                    }
                    placeholder="ABC123"
                    className="flex-1 h-10 rounded-[6px] border border-[#6bc453]/30 bg-[#0b120c] px-3 font-mono-num text-sm font-bold tracking-[0.22em] uppercase text-[#f4f7f2] placeholder-[#8f9f8c]/45 focus:outline-none focus:border-[#7ed962]"
                  />
                  <button
                    type="submit"
                    disabled={cleanJoinCode.length !== 6}
                    className={`h-10 px-4 rounded-[6px] border text-xs font-bold uppercase tracking-[0.1em] inline-flex items-center gap-1.5 ${
                      cleanJoinCode.length === 6
                        ? 'border-[#6bc453]/65 bg-[#1b3319] text-[#f4f7f2] hover:bg-[#274b23] cursor-pointer'
                        : 'border-[#f4f7f2]/12 bg-[#151e16] text-[#f4f7f2]/35 cursor-not-allowed'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    Join
                  </button>
                </div>
              </form>
            </>
          ) : (
            <>
              <div className="rounded-[7px] border border-[#6bc453]/35 bg-[#132215] p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#8ee672]">
                      Active Session {multiplayer.isHost ? '· Host' : '· Connected'}
                    </div>
                    <div className="mt-0.5 font-mono-num text-2xl font-bold tracking-[0.18em] text-[#f4f7f2]">
                      {multiplayer.roomCode}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10.5px] uppercase tracking-[0.08em] text-[#8f9f8c]">Players</div>
                    <div className="font-mono-num text-base font-bold text-[#c6f0b9]">
                      {multiplayer.playerCount}/{multiplayer.maxPlayers}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy('code')}
                    className="h-9 rounded-[5px] border border-[#6bc453]/32 bg-[#0d170f] text-xs font-semibold text-[#dce4d9] hover:border-[#7ed962] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedType === 'code' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#7ed962]" /> Copied Code
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#7ed962]" /> Copy Code
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy('link')}
                    className="h-9 rounded-[5px] border border-[#6bc453]/32 bg-[#0d170f] text-xs font-semibold text-[#dce4d9] hover:border-[#7ed962] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedType === 'link' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#7ed962]" /> Copied Link
                      </>
                    ) : (
                      <>
                        <Link2 className="w-3.5 h-3.5 text-[#7ed962]" /> Invite Link
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="rounded-[7px] border border-[#6bc453]/22 bg-[#111a12] p-3.5 flex flex-col gap-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#b8c4b5]">
                  Survivors in World
                </div>
                <ul className="flex flex-col gap-1.5">
                  {multiplayer.playerNames.map((name, idx) => (
                    <li
                      key={`${name}-${idx}`}
                      className="flex items-center justify-between rounded-[5px] border border-[#6bc453]/14 bg-[#0c130d] px-3 py-1.5 text-xs text-[#f4f7f2]"
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        <span className="w-2 h-2 rounded-full bg-[#6bc453]" />
                        {name}
                      </span>
                      {idx === 0 && (
                        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8ee672]">
                          Host
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 h-10 rounded-[6px] border border-[#7ed962] bg-[#316826] text-[#f4f7f2] text-xs font-bold uppercase tracking-[0.1em] hover:bg-[#3d822f] cursor-pointer"
                >
                  Resume Playing
                </button>
                <button
                  type="button"
                  onClick={onLeave}
                  className="h-10 px-4 rounded-[6px] border border-[#d95f56]/45 bg-[#241313] text-[#f5b4b0] text-xs font-bold uppercase tracking-[0.08em] hover:border-[#e66f66] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Leave
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
