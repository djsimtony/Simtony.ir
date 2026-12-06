import React, { useEffect, useRef } from 'react';
import { Pause, Play } from 'lucide-react';
import { MIX_META } from '../../data/episodes';
import type { AudioMetrics, Episode } from '../../types/mix';

interface DynamicIslandProps {
  isPortrait: boolean;
  expanded: boolean;
  isPlaying: boolean;
  activeEpisode: Episode;
  metricsRef: React.MutableRefObject<AudioMetrics>;
  onTogglePlay: () => void;
  onOpenMusic: () => void;
}

const BAR_COLORS = [
  '#ff2e93',
  '#f472b6',
  '#7dd3fc',
  '#38bdf8'
];

export const DynamicIsland: React.FC<DynamicIslandProps> = ({
  isPortrait,
  expanded,
  isPlaying,
  activeEpisode,
  metricsRef,
  onTogglePlay,
  onOpenMusic
}) => {
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (!expanded) return;

    let rafId = 0;
    const renderBars = (now: number) => {
      const { bass, mid, treble, bins } = metricsRef.current;
      const t = now * 0.005;

      for (let i = 0; i < 4; i++) {
        const el = barRefs.current[i];
        if (!el) continue;

        if (!isPlaying) {
          el.style.transform = 'scaleY(0.24)';
          el.style.opacity = '0.55';
          continue;
        }

        const binSample = bins[Math.min(bins.length - 1, i * 6 + 3)] ?? 0.25;
        const bandEnergy =
          i === 0
            ? bass * 0.55 + mid * 0.45
            : i === 1
              ? mid * 0.8 + binSample * 0.35
              : i === 2
                ? mid * 0.45 + treble * 0.65
                : treble * 0.9 + binSample * 0.35;

        const organicWave = 0.16 * (0.5 + 0.5 * Math.sin(t * (1.7 + i * 0.45) + i * 1.4));
        const scale = Math.max(0.24, Math.min(1, 0.28 + bandEnergy * 0.72 + organicWave));
        el.style.transform = `scaleY(${scale.toFixed(3)})`;
        el.style.opacity = '1';
      }

      rafId = window.requestAnimationFrame(renderBars);
    };

    rafId = window.requestAnimationFrame(renderBars);
    return () => window.cancelAnimationFrame(rafId);
  }, [expanded, isPlaying, metricsRef]);

  const positionClass = isPortrait
    ? expanded
      ? 'left-1/2 top-3 -translate-x-1/2 h-12 w-[288px] rounded-[24px] px-2.5'
      : 'left-1/2 top-3 -translate-x-1/2 h-6 w-24 rounded-full px-3'
    : expanded
      ? 'left-3 top-1/2 -translate-y-1/2 h-[54px] w-[224px] rounded-[26px] px-2.5'
      : 'left-3 top-1/2 -translate-y-1/2 h-24 w-6 rounded-full py-2.5';

  return (
    <div
      role={expanded ? 'region' : undefined}
      aria-label={expanded ? 'Now Playing Dynamic Island' : undefined}
      onClick={expanded ? onOpenMusic : undefined}
      title={expanded ? 'Tap to open Music Player' : undefined}
      className={`absolute z-50 flex items-center overflow-hidden border bg-[#04040a] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${positionClass} ${
        expanded
          ? 'pointer-events-auto cursor-pointer justify-between gap-2.5 border-[#f472b6]/45 shadow-[0_6px_26px_rgba(0,0,0,0.92),0_0_24px_rgba(236,72,153,0.35),0_0_16px_rgba(56,189,248,0.22)] ring-1 ring-white/10'
          : isPortrait
            ? 'pointer-events-none flex-row justify-between border-white/15 shadow-[0_2px_14px_rgba(0,0,0,0.95)]'
            : 'pointer-events-none flex-col justify-between border-white/15 shadow-[0_2px_14px_rgba(0,0,0,0.95)]'
      }`}
    >
      {expanded ? (
        <>
          {/* Mini Setmix Cover Artwork */}
          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-[14px] border border-white/25 shadow-[0_0_12px_rgba(236,72,153,0.45)]">
            <img
              src={MIX_META.coverSrc}
              alt={`${activeEpisode.title} Cover`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>

          {/* Track Title + Reactive Mini Equalizer Bars */}
          <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate font-[family-name:var(--font-display)] text-[11px] font-extrabold tracking-wide text-white">
                {activeEpisode.title}
              </p>
              <p className="truncate text-[9px] font-bold tracking-[0.14em] text-[#7dd3fc]">
                {isPlaying ? 'NOW PLAYING' : 'PAUSED'}
              </p>
            </div>

            <div
              aria-hidden="true"
              className="flex h-4 shrink-0 items-center gap-[2.5px]"
            >
              {BAR_COLORS.map((color, idx) => (
                <span
                  key={idx}
                  ref={(el) => {
                    barRefs.current[idx] = el;
                  }}
                  className="h-full w-[2.5px] origin-center rounded-full"
                  style={{
                    backgroundColor: color,
                    transform: 'scaleY(0.32)',
                    boxShadow: `0 0 6px ${color}`
                  }}
                />
              ))}
            </div>
          </div>

          {/* Quick Play/Pause Control Inside Dynamic Island */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePlay();
            }}
            aria-label={isPlaying ? 'Pause music' : 'Resume music'}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/12 text-white transition touch-manipulation hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 translate-x-[1px] fill-current" />
            )}
          </button>
        </>
      ) : (
        <>
          <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#7dd3fc]/60 via-[#38bdf8]/70 to-[#05050c] ring-1 ring-white/25" />
          <span className="h-1.5 w-1.5 rounded-full bg-[#f472b6]/50" />
        </>
      )}
    </div>
  );
};
