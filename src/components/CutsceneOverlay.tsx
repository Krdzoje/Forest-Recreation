import { FastForward } from 'lucide-react';
import { CutsceneState } from '../game/types';

interface CutsceneOverlayProps {
  cutscene: CutsceneState;
  onSkip: () => void;
}

export function CutsceneOverlay({ cutscene, onSkip }: CutsceneOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between">
      {/* Fade-to-black curtain during crash impact / wake transition */}
      <div
        className="fixed inset-0 bg-[#050706] pointer-events-none transition-opacity duration-150"
        style={{ opacity: Math.max(0, Math.min(1, cutscene.blackout)) }}
      />

      {/* Top cinema letterbox bar + Skip button */}
      <div className="relative z-10 h-16 sm:h-20 bg-[#050706] flex items-center justify-between px-5 sm:px-8">
        <div className="text-[11px] tracking-[0.18em] uppercase text-[#f0ece1]/55 font-medium">
          Forest Recreation <span className="mx-1.5">·</span> Flight 409
        </div>
        <button
          type="button"
          onClick={onSkip}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] rounded-[5px] border border-[#6bc453]/30 bg-[#0d140e]/92 text-[#f4f7f2]/92 hover:border-[#7ed962] hover:text-[#f4f7f2] text-xs font-semibold cursor-pointer"
        >
          <FastForward className="w-3.5 h-3.5 text-[#7ed962]" />
          Skip Cutscene
          <span className="hidden sm:inline font-mono-num text-[10px] text-[#8f9f8c] ml-1">Space</span>
        </button>
      </div>

      {/* Bottom cinema letterbox bar + caption + progress */}
      <div className="relative z-10 h-20 sm:h-24 bg-[#050706] flex flex-col items-center justify-center gap-2.5 px-6 text-center">
        <p className="font-display text-sm sm:text-lg text-[#f4f7f2]/92 tracking-wide">
          {cutscene.caption}
        </p>
        <div className="w-48 sm:w-64 h-1 rounded-full bg-[#f4f7f2]/14 overflow-hidden">
          <div
            className="h-full bg-[#6bc453] rounded-full transition-all duration-75"
            style={{ width: `${Math.round(cutscene.progress * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
