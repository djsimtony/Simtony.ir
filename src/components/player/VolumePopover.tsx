import React, { useEffect, useRef, useState } from 'react';
import { Volume2, Volume1, VolumeX } from 'lucide-react';

interface VolumePopoverProps {
  volume: number;
  isMuted: boolean;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
}

export const VolumePopover: React.FC<VolumePopoverProps> = ({
  volume,
  isMuted,
  onVolumeChange,
  onToggleMute
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [open]);

  const effectiveVol = isMuted ? 0 : volume;
  const pct = Math.round(effectiveVol * 100);

  const VolumeIcon =
    effectiveVol === 0 ? VolumeX : effectiveVol < 0.5 ? Volume1 : Volume2;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Volume Controls"
        aria-expanded={open}
        title="Volume"
        className={`liquid-glass-subtle flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl text-white transition touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
          open
            ? 'border-[#7dd3fc]/80 text-[#7dd3fc] shadow-[0_0_16px_rgba(125,211,252,0.4)]'
            : 'hover:border-white/40'
        }`}
      >
        <VolumeIcon className="h-5 w-5" />
      </button>

      {open && (
        <div
          className="liquid-glass absolute bottom-12 right-0 z-50 w-44 rounded-2xl p-3 shadow-2xl"
          style={{
            background:
              'linear-gradient(145deg, rgba(64, 14, 46, 0.94) 0%, rgba(16, 12, 34, 0.96) 100%)'
          }}
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-white/15 px-2 py-1 text-[11px] font-semibold text-white transition touch-manipulation hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
            >
              <VolumeIcon className="h-3.5 w-3.5 text-[#7dd3fc]" />
              {isMuted || volume === 0 ? 'Unmute' : 'Mute'}
            </button>
            <span className="font-mono text-[11px] font-bold tabular-nums text-[#7dd3fc]">
              {pct}%
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={effectiveVol}
            onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
            aria-label="Volume Level"
            className="glass-range w-full touch-pan-x"
          />
        </div>
      )}
    </div>
  );
};
