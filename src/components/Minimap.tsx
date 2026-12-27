import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  Droplets,
  Home,
  MapPin,
  Maximize2,
  Mountain,
  Plus,
  Star,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CAVE_BOSS_CENTER, CAVE_ENTRANCES, CaveId, getCaveOriginX } from '../game/caveSystem';
import {
  getSeaSignedDistance,
  getTerrainHeight,
  isInLake,
  isInSwamp,
  isInTarn,
  distanceToRiverChannel,
} from '../game/terrain';
import { MapMarker, MapMarkerCategory, WATER_LEVEL } from '../game/types';

export interface MinimapSharedProps {
  playerPos: { x: number; z: number; yaw: number };
  inCave: boolean;
  activeCaveId?: CaveId;
  crashSitePos: { x: number; z: number };
  structures: Array<{ id: string; type: string; x: number; z: number }>;
  markers: MapMarker[];
}

const MARKER_META: Record<
  MapMarkerCategory,
  { label: string; color: string; short: string }
> = {
  house: { label: 'House', color: '#7ed962', short: 'H' },
  cave: { label: 'Cave', color: '#f5b041', short: 'C' },
  water: { label: 'Water', color: '#4fc3f7', short: 'W' },
  danger: { label: 'Danger', color: '#ef5350', short: '!' },
  loot: { label: 'Loot', color: '#c084fc', short: '*' },
};

const HOUSE_TYPES = new Set([
  'shelter',
  'small_house',
  'medium_house',
  'large_house',
  'two_story_house',
  'stone_house',
  'tree_house',
  'tree_shed',
  'cabin',
  'farmhouse',
]);

function renderTerrainCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  centerX: number,
  centerZ: number,
  worldSpan: number,
  inCave: boolean,
  activeCaveId: CaveId = 'deer',
) {
  ctx.clearRect(0, 0, w, h);
  if (inCave) {
    const ox = getCaveOriginX(activeCaveId);
    const bossAccent = activeCaveId === 'wolf' ? '#ff7d3b' : '#48d3ff';
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, 0, w, h);
    const toPx = (wx: number, wz: number) => ({
      px: ((wx - centerX) / worldSpan + 0.5) * w,
      py: ((wz - centerZ) / worldSpan + 0.5) * h,
    });
    // Draw schematic cavern rooms around active cave originX
    const rooms = [
      { x: ox + 0, z: 2, r: 10.5, col: '#252936' },
      { x: ox - 16, z: -24, r: 11.5, col: '#1f2d3e' },
      { x: ox + 16, z: -32, r: 11.5, col: '#33291b' },
      { x: ox + 0, z: -58, r: 12.5, col: '#2d2824' },
      { x: ox + CAVE_BOSS_CENTER.x, z: CAVE_BOSS_CENTER.z, r: 17.5, col: activeCaveId === 'wolf' ? '#3a1b14' : '#193244' },
    ];
    ctx.strokeStyle = '#333b4d';
    ctx.lineWidth = Math.max(4, (w / worldSpan) * 7.2);
    ctx.lineCap = 'round';
    const links: Array<[number, number, number, number]> = [
      [ox, 16, ox, 2],
      [ox, 2, ox - 16, -24],
      [ox, 2, ox + 16, -32],
      [ox - 16, -24, ox, -58],
      [ox + 16, -32, ox, -58],
      [ox, -58, ox + CAVE_BOSS_CENTER.x, CAVE_BOSS_CENTER.z],
    ];
    for (const [x1, z1, x2, z2] of links) {
      const a = toPx(x1, z1);
      const b = toPx(x2, z2);
      ctx.beginPath();
      ctx.moveTo(a.px, a.py);
      ctx.lineTo(b.px, b.py);
      ctx.stroke();
    }
    for (const rm of rooms) {
      const p = toPx(rm.x, rm.z);
      ctx.fillStyle = rm.col;
      ctx.beginPath();
      ctx.arc(p.px, p.py, Math.max(4, (rm.r / worldSpan) * w), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rm.r > 15 ? bossAccent : '#4a5568';
      ctx.lineWidth = rm.r > 15 ? 2 : 1;
      ctx.stroke();
    }
    // Exit tunnel beacon
    const ex = toPx(ox, 15.2);
    ctx.fillStyle = '#9fd8ff';
    ctx.beginPath();
    ctx.arc(ex.px, ex.py, 4, 0, Math.PI * 2);
    ctx.fill();
    // Boss altar icon
    const bp = toPx(ox + CAVE_BOSS_CENTER.x, CAVE_BOSS_CENTER.z);
    ctx.fillStyle = bossAccent;
    ctx.beginPath();
    ctx.arc(bp.px, bp.py, 4.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Pixel-sampled real terrain map (stride 2 on large map for snappy redraw)
  const stride = w > 220 ? 3 : 2;
  const img = ctx.createImageData(w, h);
  const data = img.data;
  for (let py = 0; py < h; py += stride) {
    const wz = centerZ + (py / h - 0.5) * worldSpan;
    for (let px = 0; px < w; px += stride) {
      const wx = centerX + (px / w - 0.5) * worldSpan;
      const seaSd = getSeaSignedDistance(wx, wz);
      let r = 34;
      let g = 62;
      let b = 36;
      if (seaSd > 0) {
        // Ocean sea water
        const depth = Math.min(1, seaSd / 36);
        r = Math.round(28 - depth * 12);
        g = Math.round(108 - depth * 36);
        b = Math.round(150 - depth * 24);
      } else if (seaSd > -15) {
        // Sandy seashore beach where coastal Turtles spawn!
        r = 186;
        g = 166;
        b = 114;
      } else if (isInLake(wx, wz, 0) || isInTarn(wx, wz, 0) || distanceToRiverChannel(wx, wz) < 3.4) {
        r = 46;
        g = 128;
        b = 168;
      } else if (isInSwamp(wx, wz, 0)) {
        r = 56;
        g = 72;
        b = 50;
      } else {
        const y = getTerrainHeight(wx, wz);
        const shade = Math.max(-18, Math.min(26, Math.round((y - WATER_LEVEL) * 3.1)));
        r = Math.max(18, Math.min(110, 38 + shade));
        g = Math.max(36, Math.min(138, 72 + shade));
        b = Math.max(20, Math.min(90, 40 + Math.round(shade * 0.6)));
      }
      for (let sy = 0; sy < stride && py + sy < h; sy++) {
        for (let sx = 0; sx < stride && px + sx < w; sx++) {
          const i = ((py + sy) * w + (px + sx)) * 4;
          data[i] = r;
          data[i + 1] = g;
          data[i + 2] = b;
          data[i + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

function drawOverlays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  centerX: number,
  centerZ: number,
  worldSpan: number,
  props: MinimapSharedProps,
  detailed: boolean,
) {
  const toPx = (wx: number, wz: number) => ({
    px: ((wx - centerX) / worldSpan + 0.5) * w,
    py: ((wz - centerZ) / worldSpan + 0.5) * h,
  });

  if (!props.inCave) {
    // Crash site icon (warm red-orange X)
    const cp = toPx(props.crashSitePos.x, props.crashSitePos.z);
    if (cp.px > -8 && cp.px < w + 8 && cp.py > -8 && cp.py < h + 8) {
      ctx.strokeStyle = '#ff8a50';
      ctx.lineWidth = detailed ? 2.4 : 1.7;
      const s = detailed ? 5 : 3.5;
      ctx.beginPath();
      ctx.moveTo(cp.px - s, cp.py - s);
      ctx.lineTo(cp.px + s, cp.py + s);
      ctx.moveTo(cp.px + s, cp.py - s);
      ctx.lineTo(cp.px - s, cp.py + s);
      ctx.stroke();
      if (detailed) {
        ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#ffd2b8';
        ctx.textAlign = 'center';
        ctx.fillText('Plane', cp.px, cp.py + 14);
      }
    }

    // Built-in Cave entrances
    for (const ent of CAVE_ENTRANCES) {
      const ep = toPx(ent.x, ent.z);
      if (ep.px < -10 || ep.px > w + 10 || ep.py < -10 || ep.py > h + 10) continue;
      ctx.fillStyle = '#f5b041';
      ctx.strokeStyle = '#111612';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      const s = detailed ? 5.5 : 4;
      ctx.moveTo(ep.px, ep.py - s);
      ctx.lineTo(ep.px + s, ep.py + s);
      ctx.lineTo(ep.px - s, ep.py + s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (detailed) {
        ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#ffe1a8';
        ctx.textAlign = 'center';
        ctx.fillText(ent.name, ep.px, ep.py + 16);
      }
    }

    // Placed player structures (houses, rain collectors, campfires)
    for (const st of props.structures) {
      const sp = toPx(st.x, st.z);
      if (sp.px < -6 || sp.px > w + 6 || sp.py < -6 || sp.py > h + 6) continue;
      if (HOUSE_TYPES.has(st.type)) {
        ctx.fillStyle = '#8ef06e';
        ctx.strokeStyle = '#0e1810';
        ctx.lineWidth = 1;
        ctx.fillRect(sp.px - 3, sp.py - 3, 6, 6);
        ctx.strokeRect(sp.px - 3, sp.py - 3, 6, 6);
      } else if (st.type === 'rain_collector' || st.type === 'watering_well') {
        ctx.fillStyle = '#4fc3f7';
        ctx.beginPath();
        ctx.arc(sp.px, sp.py, detailed ? 3.5 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (st.type === 'campfire' || st.type === 'campfire_grill' || st.type === 'furnace') {
        ctx.fillStyle = '#ff9838';
        ctx.beginPath();
        ctx.arc(sp.px, sp.py, detailed ? 3.2 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // User custom map markers
  for (const m of props.markers) {
    const mp = toPx(m.x, m.z);
    if (mp.px < -10 || mp.px > w + 10 || mp.py < -10 || mp.py > h + 10) continue;
    const meta = MARKER_META[m.category] ?? MARKER_META.loot;
    ctx.fillStyle = meta.color;
    ctx.strokeStyle = '#0a0f0c';
    ctx.lineWidth = 1.6;
    const rad = detailed ? 7.5 : 5;
    ctx.beginPath();
    ctx.arc(mp.px, mp.py, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0b110d';
    ctx.font = `700 ${detailed ? 9.5 : 7}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.short, mp.px, mp.py + 0.5);

    if (detailed && m.label) {
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#f4f7f2';
      ctx.textBaseline = 'top';
      ctx.fillText(m.label, mp.px, mp.py + 10);
    }
  }

  // Player directional arrow
  const pp = toPx(props.playerPos.x, props.playerPos.z);
  ctx.save();
  ctx.translate(pp.px, pp.py);
  // In world space, yaw=0 faces -Z (up on map), yaw=+PI/2 faces -X (left on map)
  ctx.rotate(-props.playerPos.yaw);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0a120c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, detailed ? -8 : -6.2);
  ctx.lineTo(detailed ? 5.8 : 4.2, detailed ? 6 : 4.6);
  ctx.lineTo(0, detailed ? 2.8 : 2.1);
  ctx.lineTo(detailed ? -5.8 : -4.2, detailed ? 6 : 4.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export const CornerMinimap: React.FC<
  MinimapSharedProps & { onOpenMap: () => void }
> = (props) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgRef = useRef<HTMLCanvasElement | null>(null);
  const lastBgCenter = useRef<{ x: number; z: number; inCave: boolean; caveId: CaveId } | null>(null);
  const size = 132;
  const worldSpan = props.inCave ? 135 : 220;
  const caveId: CaveId = props.activeCaveId ?? 'deer';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!bgRef.current) {
      bgRef.current = document.createElement('canvas');
      bgRef.current.width = size;
      bgRef.current.height = size;
    }
    const snapX = Math.round(props.playerPos.x / 6) * 6;
    const snapZ = Math.round(props.playerPos.z / 6) * 6;
    const cx = props.inCave ? getCaveOriginX(caveId) : snapX;
    const cz = props.inCave ? -46 : snapZ;
    const prev = lastBgCenter.current;
    if (!prev || prev.x !== cx || prev.z !== cz || prev.inCave !== props.inCave || prev.caveId !== caveId) {
      const bgCtx = bgRef.current.getContext('2d');
      if (bgCtx) renderTerrainCanvas(bgCtx, size, size, cx, cz, worldSpan, props.inCave, caveId);
      lastBgCenter.current = { x: cx, z: cz, inCave: props.inCave, caveId };
    }

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(bgRef.current, 0, 0);
    drawOverlays(ctx, size, size, cx, cz, worldSpan, props, false);
  }, [props, worldSpan, caveId]);

  return (
    <button
      type="button"
      onClick={props.onOpenMap}
      aria-label="Open interactive map"
      title="Open Map & Place Markers (M)"
      className="group relative rounded-[8px] border border-[#6bc453]/35 bg-[#0a120d]/88 p-1 shadow-md hover:border-[#6bc453]/75 transition cursor-pointer"
    >
      <div className="relative overflow-hidden rounded-[5px]" style={{ width: size, height: size }}>
        <canvas ref={canvasRef} width={size} height={size} className="block w-full h-full" />
        <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[8.5px] font-bold tracking-wider text-[#f4f7f2]/85 bg-black/45 px-1 rounded">
          N
        </span>
        <span className="absolute bottom-1 left-1 text-[8.5px] font-mono-num text-[#dce4d9]/85 bg-black/55 px-1 rounded">
          {Math.round(props.playerPos.x)}, {Math.round(props.playerPos.z)}
        </span>
        <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 text-[8.5px] font-semibold text-[#b8f0a4] bg-black/60 px-1 rounded">
          M <Maximize2 className="w-2.5 h-2.5" />
        </span>
      </div>
    </button>
  );
};

export const MapModal: React.FC<
  MinimapSharedProps & {
    onClose: () => void;
    onAddMarker: (x: number, z: number, label: string, category: MapMarkerCategory) => void;
    onRemoveMarker: (id: string) => void;
  }
> = ({ onClose, onAddMarker, onRemoveMarker, ...props }) => {
  const [zoomSpan, setZoomSpan] = useState(props.inCave ? 150 : 420);
  const [category, setCategory] = useState<MapMarkerCategory>('house');
  const [label, setLabel] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgRef = useRef<HTMLCanvasElement | null>(null);
  const lastBgKey = useRef('');

  const size = 460;
  const caveId: CaveId = props.activeCaveId ?? 'deer';
  const centerX = props.inCave ? getCaveOriginX(caveId) : Math.round(props.playerPos.x / 18) * 18;
  const centerZ = props.inCave ? -48 : Math.round(props.playerPos.z / 18) * 18;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!bgRef.current) {
      bgRef.current = document.createElement('canvas');
      bgRef.current.width = size;
      bgRef.current.height = size;
    }
    const bgKey = `${centerX},${centerZ},${zoomSpan},${props.inCave},${caveId}`;
    if (lastBgKey.current !== bgKey) {
      const bgCtx = bgRef.current.getContext('2d');
      if (bgCtx) renderTerrainCanvas(bgCtx, size, size, centerX, centerZ, zoomSpan, props.inCave, caveId);
      lastBgKey.current = bgKey;
    }
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(bgRef.current, 0, 0);
    drawOverlays(ctx, size, size, centerX, centerZ, zoomSpan, props, true);
  }, [centerX, centerZ, zoomSpan, props, caveId]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const wx = Math.round(centerX + (nx - 0.5) * zoomSpan);
    const wz = Math.round(centerZ + (ny - 0.5) * zoomSpan);
    const chosenLabel = label.trim() || MARKER_META[category].label;
    onAddMarker(wx, wz, chosenLabel, category);
    setLabel('');
  };

  const categoryButtons = useMemo(
    () =>
      [
        { id: 'house' as MapMarkerCategory, Icon: Home },
        { id: 'cave' as MapMarkerCategory, Icon: Mountain },
        { id: 'water' as MapMarkerCategory, Icon: Droplets },
        { id: 'danger' as MapMarkerCategory, Icon: AlertTriangle },
        { id: 'loot' as MapMarkerCategory, Icon: Star },
      ],
    [],
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4"
      role="dialog"
      aria-label="Interactive World Map"
    >
      <div className="w-full max-w-[820px] rounded-[12px] border border-[#6bc453]/35 bg-[#0b130e] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#6bc453]/20 bg-[#0d1711]">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#7ed962]" />
            <h2 className="text-sm font-bold text-[#f4f7f2] tracking-wide">
              {props.inCave ? (caveId === 'wolf' ? 'Wolf God Cavern Map' : 'Deer God Cavern Map') : 'Forest & Seashore Map'}
            </h2>
            <span className="text-[11px] font-mono-num text-[#9ab09d]">
              ({Math.round(props.playerPos.x)}, {Math.round(props.playerPos.z)})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoomSpan((z) => Math.max(120, z - 80))}
              aria-label="Zoom in map"
              className="w-7 h-7 rounded border border-[#6bc453]/25 bg-[#122017] flex items-center justify-center text-[#dce4d9] hover:border-[#6bc453]/65 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoomSpan((z) => Math.min(720, z + 80))}
              aria-label="Zoom out map"
              className="w-7 h-7 rounded border border-[#6bc453]/25 bg-[#122017] flex items-center justify-center text-[#dce4d9] hover:border-[#6bc453]/65 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close map"
              className="w-7 h-7 rounded border border-[#6bc453]/25 bg-[#122017] flex items-center justify-center text-[#dce4d9] hover:border-[#6bc453]/65 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_256px] gap-4 p-4 overflow-auto">
          <div className="flex flex-col items-center gap-2">
            <div className="relative w-full max-w-[460px] aspect-square rounded-[8px] border border-[#6bc453]/30 overflow-hidden">
              <canvas
                ref={canvasRef}
                width={size}
                height={size}
                onClick={handleCanvasClick}
                className="block w-full h-full cursor-crosshair"
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10.5px] text-[#b8c4b5]">
              <span>Click map to place a marker</span>
              <span className="text-[#f5b041]">▲ Cave</span>
              <span className="text-[#ff8a50]">✕ Plane</span>
              <span className="text-[#e8d59a]">■ Sandy Shore (Turtles)</span>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="rounded-[8px] border border-[#6bc453]/20 bg-[#101c14] p-3 flex flex-col gap-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#8ee672]">
                New Marker Pin
              </div>
              <div className="grid grid-cols-5 gap-1">
                {categoryButtons.map(({ id, Icon }) => {
                  const meta = MARKER_META[id];
                  const active = category === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCategory(id)}
                      title={meta.label}
                      aria-label={`Select ${meta.label} marker`}
                      className={`h-8 rounded border flex items-center justify-center cursor-pointer transition ${
                        active
                          ? 'border-[#f4f7f2] bg-[#1c3222]'
                          : 'border-[#6bc453]/20 bg-[#0b130e] hover:border-[#6bc453]/50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" style={{ color: meta.color }} />
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={label}
                maxLength={22}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={`Label (e.g. My ${MARKER_META[category].label})`}
                className="w-full rounded border border-[#6bc453]/25 bg-[#09110c] px-2.5 py-1.5 text-xs text-[#f4f7f2] placeholder-[#7e9280] focus:outline-none focus:border-[#6bc453]/70"
              />
              <button
                type="button"
                onClick={() => {
                  const chosenLabel = label.trim() || MARKER_META[category].label;
                  onAddMarker(
                    Math.round(props.playerPos.x),
                    Math.round(props.playerPos.z),
                    chosenLabel,
                    category,
                  );
                  setLabel('');
                }}
                className="w-full rounded bg-[#4ca83e] hover:bg-[#5ec24e] text-[#071108] font-bold text-xs py-1.5 px-2.5 flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Plus className="w-3.5 h-3.5" /> Mark My Location
              </button>
            </div>

            <div className="rounded-[8px] border border-[#6bc453]/20 bg-[#101c14] p-3 flex flex-col gap-2 flex-1 min-h-[140px]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#dce4d9]">
                  Saved Markers
                </span>
                <span className="text-[10.5px] font-mono-num text-[#7ed962]">
                  {props.markers.length}
                </span>
              </div>
              {props.markers.length === 0 ? (
                <div className="text-[11px] text-[#8ba08d] py-4 text-center flex flex-col items-center gap-1">
                  <MapPin className="w-4 h-4 opacity-60" />
                  <span>No custom pins yet. Click anywhere on the map to mark your house, caves, or shore.</span>
                </div>
              ) : (
                <ul className="flex flex-col gap-1.5 max-h-[210px] overflow-auto pr-0.5">
                  {props.markers.map((m) => {
                    const meta = MARKER_META[m.category] ?? MARKER_META.loot;
                    return (
                      <li
                        key={m.id}
                        className="flex items-center justify-between gap-2 rounded border border-[#6bc453]/18 bg-[#0b130e] px-2 py-1.5 text-[11.5px]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: meta.color }}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-[#f4f7f2] truncate">{m.label}</div>
                            <div className="text-[9.5px] font-mono-num text-[#8ba08d]">
                              {m.x}, {m.z}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveMarker(m.id)}
                          aria-label={`Remove marker ${m.label}`}
                          className="text-[#99aaa0] hover:text-[#ef6660] p-1 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
