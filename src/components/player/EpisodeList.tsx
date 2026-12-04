import React from 'react';
import { Download, ListMusic, Lock, Play, Pause } from 'lucide-react';
import type { Episode } from '../../types/mix';

interface EpisodeListProps {
  episodes: Episode[];
  activeEpisodeId: string;
  isPlaying: boolean;
  isPortrait?: boolean;
  onSelectEpisode: (episode: Episode) => void;
  onOpenTracklist?: (episode: Episode) => void;
}

export const EpisodeList: React.FC<EpisodeListProps> = ({
  episodes,
  activeEpisodeId,
  isPlaying,
  isPortrait = false,
  onSelectEpisode,
  onOpenTracklist
}) => {
  return (
    <div className="flex min-h-0 flex-col">
      <div className="mb-1.5 flex items-center justify-between px-0.5 text-[11px] font-medium text-white/65">
        <span>Mix Track</span>
        <span className="text-[#c4b5fd]">EP 01</span>
      </div>

      <div className="glass-scroll flex flex-col gap-1.5 overflow-y-auto pr-0.5">
        {episodes.map((ep) => {
          const isActive = ep.id === activeEpisodeId;
          const isReleased = ep.released;
          const hasTracklist = Boolean(ep.tracklist && ep.tracklist.length > 0);

          return (
            <div
              key={ep.id}
              className={`flex items-center justify-between rounded-xl px-2.5 py-2 transition-all ${
                isReleased
                  ? isActive
                    ? 'liquid-glass border-[#38bdf8]/55 shadow-[0_0_20px_rgba(56,189,248,0.18)]'
                    : 'liquid-glass-subtle hover:border-white/30'
                  : 'liquid-glass-subtle opacity-60'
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
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                    isReleased
                      ? isActive
                        ? 'bg-gradient-to-br from-[#a855f7] to-[#38bdf8] text-white shadow-[0_0_12px_rgba(168,85,247,0.6)]'
                        : 'bg-white/10 text-white/85'
                      : 'bg-white/5 text-white/40'
                  }`}
                >
                  {isReleased ? (
                    isActive && isPlaying ? (
                      <Pause className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Play className="h-3.5 w-3.5 translate-x-[0.5px] fill-current" />
                    )
                  ) : (
                    <Lock className="h-3 w-3" />
                  )}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-white">
                      {ep.title}
                    </span>
                    {!isPortrait && (
                      <>
                        <span className="text-[10px] text-white/40" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`shrink-0 text-[10px] font-medium ${
                            isReleased ? 'text-[#38bdf8]' : 'text-white/55'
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
                  <span className="block truncate text-[10px] text-white/55">
                    {ep.subtitle}
                  </span>
                </span>
              </button>

              {/* Right Duration + Tracklist + Download Actions */}
              <div className="ml-2 flex shrink-0 items-center gap-1.5">
                {!isPortrait && (
                  <span className="mr-0.5 font-mono text-[10px] tabular-nums text-white/60">
                    {ep.durationLabel}
                  </span>
                )}

                {hasTracklist && onOpenTracklist && (
                  <button
                    type="button"
                    onClick={() => onOpenTracklist(ep)}
                    title={`View ${ep.title} Tracklist`}
                    className={`liquid-glass-subtle flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg font-semibold text-white/90 transition touch-manipulation hover:border-[#38bdf8]/50 hover:text-white focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
                      isPortrait ? 'h-8 px-2.5 text-[11px]' : 'h-7 px-2.5 text-[10px]'
                    }`}
                  >
                    <ListMusic className="h-3.5 w-3.5 text-[#c084fc]" />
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
                    className="liquid-glass-button flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[10px] font-semibold text-white touch-manipulation focus-visible:outline-2 focus-visible:outline-[#38bdf8]"
                  >
                    <Download className="h-3 w-3 text-[#38bdf8]" />
                    <span>Download</span>
                  </a>
                ) : !isReleased ? (
                  <button
                    type="button"
                    disabled
                    title="Coming Soon"
                    className="flex h-7 shrink-0 cursor-not-allowed items-center gap-1 whitespace-nowrap rounded-lg border border-white/10 bg-white/5 px-2.5 text-[10px] font-medium text-white/40"
                  >
                    <Lock className="h-3 w-3" />
                    <span>Locked</span>
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
