import { Play, RotateCcw, Sun } from 'lucide-react';
import { GameStatsSummary } from '../game/types';

interface EndScreenProps {
  variant: 'victory' | 'gameover';
  day: number;
  summary: GameStatsSummary;
  hasBedRespawn?: boolean;
  onContinueExploring: () => void;
  onRespawn: () => void;
  onNewGame: () => void;
  onMainMenu: () => void;
}

export function EndScreen({
  variant,
  day,
  summary,
  hasBedRespawn = false,
  onContinueExploring,
  onRespawn,
  onNewGame,
  onMainMenu,
}: EndScreenProps) {
  const isVictory = variant === 'victory';
  const mins = Math.floor(summary.elapsedSeconds / 60);
  const secs = Math.floor(summary.elapsedSeconds % 60);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[rgba(4,7,5,0.82)]">
      <div className="w-full max-w-md rounded-[10px] border border-[#6bc453]/38 bg-[#0c130d] p-7 text-center text-[#f4f7f2] shadow-2xl">
        {isVictory && (
          <div className="mx-auto mb-3 w-11 h-11 rounded-full border border-[#6bc453]/45 bg-[#1b3319] flex items-center justify-center text-[#8ee672]">
            <Sun className="w-5 h-5" />
          </div>
        )}
        <h2 className="font-display text-3xl font-semibold text-[#f4f7f2]">
          {isVictory ? 'Morning Reached' : 'You Died'}
        </h2>
        <p className="mt-2 text-sm text-[#b8c4b5] leading-relaxed">
          {isVictory
            ? `Dawn breaks on Day ${day}. You survived your first night in the forest.`
            : hasBedRespawn
              ? 'You will respawn at your bed. Your items remain right where you fell.'
              : 'You will respawn at the airplane wreck. Your items remain right where you fell.'}
        </p>

        <div className="mt-6 grid grid-cols-3 gap-2.5 border-y border-[#6bc453]/18 py-4 text-xs">
          <div>
            <div className="font-mono-num text-lg font-bold text-[#f4f7f2]">
              {mins}:{secs < 10 ? `0${secs}` : secs}
            </div>
            <div className="text-[#8f9f8c] mt-0.5">Time</div>
          </div>
          <div>
            <div className="font-mono-num text-lg font-bold text-[#7ed962]">{summary.itemsCrafted}</div>
            <div className="text-[#8f9f8c] mt-0.5">Crafted</div>
          </div>
          <div>
            <div className="font-mono-num text-lg font-bold text-[#f4f7f2]">{summary.structuresBuilt}</div>
            <div className="text-[#8f9f8c] mt-0.5">Built</div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          {isVictory ? (
            <button
              type="button"
              onClick={onContinueExploring}
              className="w-full h-11 rounded-[6px] border border-[#7ed962] bg-[#316826] text-[#f4f7f2] font-bold text-xs uppercase tracking-[0.12em] hover:bg-[#3d822f] cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" /> Keep Exploring
            </button>
          ) : (
            <button
              type="button"
              onClick={onRespawn}
              className="w-full h-11 rounded-[6px] border border-[#7ed962] bg-[#316826] text-[#f4f7f2] font-bold text-xs uppercase tracking-[0.12em] hover:bg-[#3d822f] cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" /> Respawn
            </button>
          )}
          {isVictory && (
            <button
              type="button"
              onClick={onNewGame}
              className="w-full h-10 rounded-[6px] text-xs font-bold uppercase tracking-[0.1em] cursor-pointer inline-flex items-center justify-center gap-2 border border-[#6bc453]/30 bg-[#141f16] text-[#f4f7f2] hover:border-[#6bc453]/65"
            >
              <RotateCcw className="w-4 h-4" /> Start New Game
            </button>
          )}
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2 text-xs text-[#8f9f8c] hover:text-[#f4f7f2] cursor-pointer"
          >
            Return to Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
