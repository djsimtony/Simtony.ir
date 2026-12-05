import React, { useEffect, useRef } from 'react';
import { Download, ListMusic, Lock, Play, Pause } from 'lucide-react';
import type { AudioMetrics, Episode } from '../../types/mix';

interface EpisodeListProps {
  episodes: Episode[];
  activeEpisodeId: string;
  isPlaying: boolean;
  isReactiveEnabled: boolean;
  isPortrait?: boolean;
  metricsRef: React.MutableRefObject<AudioMetrics>;
  onSelectEpisode: (episode: Episode) => void;
  onOpenTracklist?: (episode: Episode) => void;
}

export const EpisodeList: React.FC<EpisodeListProps> = ({
  episodes,
  activeEpisodeId,
  isPlaying,
  isReactiveEnabled,
  isPortrait = false,
  metricsRef,
  onSelectEpisode,
  onOpenTracklist
}) => {
  const activeCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = activeCardRef.current;
    if (!el) return;

    if (!isPlaying || !isReactiveEnabled) {
      el.style.boxShadow = '0 0 14px rgba(56, 189, 248, 0.22)';
      el.style.borderColor = 'rgba(125, 211, 252, 0.6)';
      return;
    }

    let rafId = 0;

    const animateBorderGlow = (nowMs: number) => {
      const target = activeCardRef.current;
      if (!target) return;

      const { bass, mid, energy } = metricsRef.current;
      const t = nowMs * 0.001;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.1);

      // Subtle music-reactive multi-hue pink <-> sky-blue border aura
      const glowSpread = 10 + energy * 16 + bass * 8;
      const pinkAlpha = (0.22 + bass * 0.34 + pulse * 0.08).toFixed(3);
      const blueAlpha = (0.2 + mid * 0.32 + (1 - pulse) * 0.08).toFixed(3);
      const borderAlpha = (0.58 + energy * 0.34).toFixed(3);

      target.style.borderColor =
        pulse > 0.5
          ? `rgba(244, 114, 182, ${borderAlpha})`
          : `rgba(125, 211, 252, ${borderAlpha})`;
      target.style.boxShadow = `0 0 ${glowSpread.toFixed(1)}px rgba(236, 72, 153, ${pinkAlpha}), 0 0 ${(glowSpread * 1.15).toFixed(1)}px rgba(56, 189, 248, ${blueAlpha}), inset 0 0 ${(6 + bass * 7).toFixed(1)}px rgba(255, 255, 255, 0.14)`;

      rafId = requestAnimationFrame(animateBorderGlow);
    };

    rafId = requestAnimationFrame(animateBorderGlow);
    return () => cancelAnimationFrame(rafId);
  }, [activeEpisodeId, isPlaying, isReactiveEnabled, metricsRef]);

  return (
    <div className="flex min-h-0 flex-col">
      <div className="mb-1.5 flex items-center justify-between px-0.5 text-[11px] font-bold tracking-[0.14em] text-white">
        <span>PLAY LIST</span>
        <span className="text-[#7dd3fc]">SETMIX SERIES</span>
      </div>

      <div className="glass-scroll flex flex-col gap-1.5 overflow-y-auto pr-0.5">
        {episodes.map((ep) => {
          const isActive = ep.id === activeEpisodeId;
          const isReleased = ep.released;
          const hasTracklist = Boolean(ep.tracklist && ep.tracklist.length > 0);

          return (
            <div
              key={ep.id}
              ref={isActive && isReleased ? activeCardRef : undefined}
              className={`flex items-center justify-between rounded-xl px-2.5 py-2 transition-colors ${
                isReleased
                  ? isActive
                    ? 'liquid-glass border-[#7dd3fc]/65'
                    : 'liquid-glass-subtle hover:border-white/40'
                  : 'liquid-glass-subtle opacity-75'
              }`}
            >
              {/* Left Interactive Episode Selector */}
              <button
                type="button"
                disabled={!isReleased}
                onClick={() => {
                  if (isReleased) onSelectEpisode(ep);
                }}
                className={`flex min-w-0 flex-1 items-center gap-2.5 text-left touch-manipulation focus-visible:outline-none ${
                  isReleased ? 'cursor-pointer' : 'cursor-not-allowed'
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                    isReleased
                      ? isActive
                        ? 'bg-gradient-to-br from-[#ec4899] to-[#38bdf8] text-white shadow-[0_0_12px_rgba(236,72,153,0.6)]'
                        : 'bg-white/15 text-white'
                      : 'bg-white/10 text-white'
                  }`}
                >
                  {isReleased ? (
                    isActive && isPlaying ? (
                      <Pause className="h-4 w-4 fill-current" />
                    ) : (
                      <Play className="h-4 w-4 translate-x-[0.5px] fill-current" />
                    )
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-[#f472b6]" />
                  )}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold text-white">
                      {ep.title}
                    </span>
                    {!isPortrait && (
                      <>
                        <span className="text-[10px] text-white" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`shrink-0 text-[10px] font-semibold ${
                            isReleased ? 'text-[#7dd3fc]' : 'text-[#f472b6]'
                          }`}
                        >
                          {isReleased
                            ? isActive && isPlaying
                              ? 'Playing'
                              : 'Available'
                            : 'Coming Soon'}
                        </span>
                      </>
                    )}
                  </span>
                  <span className="block truncate text-[10px] font-medium text-white">
                    {ep.subtitle}
                  </span>
                </span>
              </button>

              {/* Right Duration + Tracklist + Download / Coming Soon Actions */}
              <div className="ml-2 flex shrink-0 items-center gap-1.5">
                {!isPortrait && isReleased && (
                  <span className="mr-0.5 font-mono text-[10px] font-medium tabular-nums text-white">
                    {ep.durationLabel}
                  </span>
                )}

                {hasTracklist && onOpenTracklist && (
                  <button
                    type="button"
                    onClick={() => onOpenTracklist(ep)}
                    title={`View ${ep.title} Tracklist`}
                    className={`liquid-glass-subtle flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg font-semibold text-white transition touch-manipulation hover:border-[#7dd3fc]/60 focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
                      isPortrait ? 'h-8 px-2.5 text-[11px]' : 'h-7 px-2.5 text-[10px]'
                    }`}
                  >
                    <ListMusic className="h-3.5 w-3.5 text-[#f472b6]" />
                    <span>Tracklist</span>
                  </button>
                )}

                {isReleased && ep.audioSrc && !isPortrait ? (
                  <a
                    href={ep.audioSrc}
                    download={ep.downloadFilename ?? 'SUNLIGHT-EP-01.mp3'}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Download ${ep.title}`}
                    className="liquid-glass-button flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[10px] font-semibold text-white touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
                  >
                    <Download className="h-3 w-3 text-[#7dd3fc]" />
                    <span>Download</span>
                  </a>
                ) : !isReleased ? (
                  <span
                    className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#f472b6]/40 bg-[#ec4899]/15 font-semibold text-[#fbcfe8] ${
                      isPortrait ? 'h-8 px-2.5 text-[10px]' : 'h-7 px-2.5 text-[10px]'
                    }`}
                  >
                    <Lock className="h-3 w-3 text-[#f472b6]" />
                    <span>Coming Soon</span>
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
