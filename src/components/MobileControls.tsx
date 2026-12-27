import { ArrowUp, Backpack, Camera, Hand, Sparkles, Zap } from 'lucide-react';
import { useRef, useState } from 'react';
import { CameraMode, MobileButtonSize } from '../game/types';

interface MobileControlsProps {
  visible: boolean;
  buttonSize?: MobileButtonSize;
  sprinting: boolean;
  hasPrompt: boolean;
  isPlacing: boolean;
  hasUsableItem: boolean;
  cameraMode: CameraMode;
  onMove: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onToggleSprint: () => void;
  onJump: () => void;
  onInteract: () => void;
  onUseItem: () => void;
  onOpenInventory: () => void;
  onToggleCamera: () => void;
}

export function MobileControls({
  visible,
  buttonSize = 'medium',
  sprinting,
  hasPrompt,
  isPlacing,
  hasUsableItem,
  cameraMode,
  onMove,
  onLookDelta,
  onToggleSprint,
  onJump,
  onInteract,
  onUseItem,
  onOpenInventory,
  onToggleCamera,
}: MobileControlsProps) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyTouchId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookTouchId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });

  if (!visible) return null;

  const scaleClass =
    buttonSize === 'large'
      ? 'w-[54px] h-[54px]'
      : buttonSize === 'small'
        ? 'w-[40px] h-[40px]'
        : 'w-[48px] h-[48px]';
  const joyClass =
    buttonSize === 'large'
      ? 'w-32 h-32'
      : buttonSize === 'small'
        ? 'w-24 h-24'
        : 'w-28 h-28';
  const MAX_RADIUS = buttonSize === 'large' ? 46 : buttonSize === 'small' ? 32 : 40;

  const handleJoyStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.changedTouches[0];
    if (!t) return;
    joyTouchId.current = t.identifier;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(t.clientX, t.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    const dx = cx - joyOrigin.current.x;
    const dy = cy - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const scale = dist > MAX_RADIUS ? MAX_RADIUS / dist : 1;
    const kx = dx * scale;
    const ky = dy * scale;
    setKnob({ x: kx, y: ky });
    onMove(kx / MAX_RADIUS, -ky / MAX_RADIUS);
  };

  const handleJoyMove = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        updateJoy(t.clientX, t.clientY);
      }
    }
  };

  const handleJoyEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        joyTouchId.current = null;
        setKnob({ x: 0, y: 0 });
        onMove(0, 0);
      }
    }
  };

  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchId.current = t.identifier;
    lookLast.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        onLookDelta(t.clientX - lookLast.current.x, t.clientY - lookLast.current.y);
        lookLast.current = { x: t.clientX, y: t.clientY };
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
      }
    }
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Right-half camera look zone */}
      <div
        className="pointer-events-auto absolute top-16 bottom-24 left-[36%] right-0 touch-none"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Circular Movement Joystick (bottom-left) */}
      <div
        className={`pointer-events-auto absolute bottom-20 left-4 ${joyClass} rounded-full border border-[#f4f7f2]/25 bg-[rgba(10,16,11,0.52)] flex items-center justify-center touch-none`}
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
      >
        <div
          className="w-11 h-11 rounded-full bg-[#f4f7f2]/72 border border-[#6bc453]/55 shadow-md"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Circular Action Buttons (bottom-right) */}
      <div className="pointer-events-auto absolute bottom-24 right-4 flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          {hasUsableItem && (
            <button
              type="button"
              onTouchStart={(e) => {
                e.preventDefault();
                onUseItem();
              }}
              aria-label="Use held item"
              className={`${scaleClass} rounded-full border border-[#7ed962] bg-[rgba(36,78,28,0.88)] text-[#f4f7f2] flex flex-col items-center justify-center active:scale-95`}
            >
              <Sparkles className="w-4 h-4 text-[#b8f0a4]" />
              <span className="text-[7.5px] leading-none mt-0.5 font-semibold">Use</span>
            </button>
          )}
          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              onToggleCamera();
            }}
            aria-label="Switch camera"
            className={`${scaleClass} rounded-full border border-[#f4f7f2]/28 bg-[rgba(10,16,11,0.74)] text-[#f4f7f2] flex flex-col items-center justify-center active:scale-95`}
          >
            <Camera className="w-4 h-4" />
            <span className="font-mono-num text-[7.5px] leading-none mt-0.5 text-[#b8e8a8]">
              {cameraMode === 'first' ? '1P' : '3P'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              onToggleSprint();
            }}
            aria-label="Sprint"
            className={`${scaleClass} rounded-full border flex items-center justify-center active:scale-95 ${
              sprinting
                ? 'border-[#7ed962] bg-[#347329] text-[#f4f7f2]'
                : 'border-[#f4f7f2]/28 bg-[rgba(10,16,11,0.74)] text-[#f4f7f2]'
            }`}
          >
            <Zap className="w-5 h-5" />
          </button>

          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              onInteract();
            }}
            aria-label="Interact"
            className={`${scaleClass} rounded-full border flex items-center justify-center active:scale-95 ${
              hasPrompt || isPlacing
                ? 'border-[#7ed962] bg-[#347329] text-[#f4f7f2]'
                : 'border-[#f4f7f2]/28 bg-[rgba(10,16,11,0.74)] text-[#f4f7f2]'
            }`}
          >
            <Hand className="w-5 h-5" />
          </button>

          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              onOpenInventory();
            }}
            aria-label="Inventory"
            className={`${scaleClass} rounded-full border border-[#f4f7f2]/28 bg-[rgba(10,16,11,0.74)] text-[#f4f7f2] flex items-center justify-center active:scale-95`}
          >
            <Backpack className="w-5 h-5" />
          </button>

          <button
            type="button"
            onTouchStart={(e) => {
              e.preventDefault();
              onJump();
            }}
            aria-label="Jump"
            className={`${scaleClass} rounded-full border border-[#f4f7f2]/28 bg-[rgba(10,16,11,0.74)] text-[#f4f7f2] flex items-center justify-center active:scale-95`}
          >
            <ArrowUp className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
