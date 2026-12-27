import { PerfMetricsSnapshot } from '../game/types';

interface DevPerfOverlayProps {
  metrics: PerfMetricsSnapshot;
}

function fmtCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export function DevPerfOverlay({ metrics }: DevPerfOverlayProps) {
  const fpsColor =
    metrics.fps >= 50
      ? 'text-[#7ed962]'
      : metrics.fps >= 30
        ? 'text-[#e5c15d]'
        : 'text-[#e87070]';

  return (
    <div
      className="fixed top-14 left-3 z-20 pointer-events-none select-none w-[214px] rounded-[7px] border border-[#6bc453]/35 bg-[rgba(9,15,10,0.88)] px-2.5 py-2 text-[10.5px] leading-tight text-[#dce4d9] font-mono-num shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
      aria-label="Developer Performance Monitor"
    >
      <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-[#6bc453]/20">
        <span className="font-sans text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#7ed962]">
          Dev Perf · F3
        </span>
        <span className="uppercase text-[9.5px] text-[#b8c4b5]">
          {metrics.preset} {metrics.postFxActive ? '· FX' : ''}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
        <span className="text-[#8f9f8c]">FPS</span>
        <span className={`text-right font-bold ${fpsColor}`}>{metrics.fps}</span>

        <span className="text-[#8f9f8c]">Frame</span>
        <span className="text-right">
          {metrics.frameMs.toFixed(1)} / {metrics.worstFrameMs.toFixed(1)}ms
        </span>

        <span className="text-[#8f9f8c]">Draws</span>
        <span className="text-right">{metrics.drawCalls}</span>

        <span className="text-[#8f9f8c]">Tris</span>
        <span className="text-right">{fmtCount(metrics.triangles)}</span>

        <span className="text-[#8f9f8c]">Geos / Tex</span>
        <span className="text-right">
          {metrics.geometries} / {metrics.textures}
        </span>

        <span className="text-[#8f9f8c]">Chunks</span>
        <span className="text-right">{metrics.loadedChunks}</span>

        <span className="text-[#8f9f8c]">Trees / AI</span>
        <span className="text-right">
          {metrics.activeTrees} / {metrics.activeAnimals}
        </span>

        <span className="text-[#8f9f8c]">Built / FX</span>
        <span className="text-right">
          {metrics.activeStructures} / {metrics.activeBursts}
        </span>

        <span className="text-[#8f9f8c]">DPR / Shd</span>
        <span className="text-right">
          {metrics.dpr.toFixed(2)}× / {metrics.shadowSize > 0 ? metrics.shadowSize : 'Off'}
        </span>

        <span className="text-[#8f9f8c]">JS Heap</span>
        <span className="text-right">
          {metrics.heapUsedMb !== null ? `${metrics.heapUsedMb} MB` : 'N/A'}
        </span>
      </div>
    </div>
  );
}
