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
        className={`liquid-glass-subtle flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition touch-manipulation focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
          open
            ? 'border-[#38bdf8]/70 text-[#38bdf8] shadow-[0_0_16px_rgba(56,189,248,0.35)]'
            : 'text-white/85 hover:border-white/35 hover:text-white'
        }`}
      >
        <VolumeIcon className="h-4 w-4" />
      </button>

      {open && (
        <div
          className="liquid-glass absolute bottom-12 right-0 z-50 w-44 rounded-2xl p-3 shadow-2xl"
          style={{
            background:
              'linear-gradient(145deg, rgba(30, 14, 72, 0.92) 0%, rgba(15, 9, 40, 0.95) 100%)'
          }}
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-white/10 px-2 py-1 text-[11px] font-semibold text-white/90 transition touch-manipulation hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-[#38bdf8]"
            >
              <VolumeIcon className="h-3.5 w-3.5 text-[#38bdf8]" />
              {isMuted || volume === 0 ? 'Unmute' : 'Mute'}
            </button>
            <span className="font-mono text-[11px] font-semibold tabular-nums text-[#38bdf8]">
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
