import React, { useMemo, useState } from 'react';
import { ExternalLink, Film, Play, Smartphone } from 'lucide-react';
import type { MediaMode, YouTubeVideoItem } from '../../types/mix';
import { YOUTUBE_CHANNEL_HANDLE, YOUTUBE_CHANNEL_URL } from '../../services/youtubeFeed';
import { PlayerTopBar } from './PlayerTopBar';

interface VideoPlayerUIProps {
  videos: YouTubeVideoItem[];
  activeVideo: YouTubeVideoItem;
  isSyncing: boolean;
  syncError: string | null;
  mode: MediaMode;
  onModeChange: (mode: MediaMode) => void;
  onSelectVideo: (video: YouTubeVideoItem) => void;
  onRefreshVideos: () => void;
  onReplayBoot: () => void;
}

type VideoFilter = 'all' | 'videos' | 'shorts';

function formatShortDate(iso: string): string {
  if (!iso) return 'Recent';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'Recent';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(new Date(ts));
}

export const VideoPlayerUI: React.FC<VideoPlayerUIProps> = ({
  videos,
  activeVideo,
  isSyncing,
  syncError,
  mode,
  onModeChange,
  onSelectVideo,
  onRefreshVideos,
  onReplayBoot
}) => {
  const [filter, setFilter] = useState<VideoFilter>('all');

  const counts = useMemo(() => {
    const shortsCount = videos.filter((v) => v.isShort).length;
    const fullCount = videos.length - shortsCount;
    return { all: videos.length, videos: fullCount, shorts: shortsCount };
  }, [videos]);

  const filteredVideos = useMemo(() => {
    if (filter === 'shorts') return videos.filter((v) => v.isShort);
    if (filter === 'videos') return videos.filter((v) => !v.isShort);
    return videos;
  }, [filter, videos]);

  return (
    <div
      className="relative flex h-full w-full flex-col py-4 pl-12 pr-5"
      style={{
        background:
          'radial-gradient(circle at 16% 18%, rgba(168,85,247,0.24) 0%, rgba(36,13,82,0.58) 42%, rgba(9,5,24,0.98) 100%)'
      }}
    >
      <PlayerTopBar
        mode={mode}
        onModeChange={onModeChange}
        onReplayBoot={onReplayBoot}
        onRefreshVideos={onRefreshVideos}
        isSyncingVideos={isSyncing}
        videoCount={videos.length}
      />

      <div className="grid min-h-0 flex-1 grid-cols-12 gap-4">
        {/* Left Column: Embedded YouTube Player Frame */}
        <div className="col-span-7 flex min-h-0 flex-col gap-2">
          <div className="liquid-glass relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl bg-[#05030e] p-1.5">
            <iframe
              key={activeVideo.id}
              src={activeVideo.embedUrl}
              title={activeVideo.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className={`h-full rounded-xl border border-white/10 bg-black ${
                activeVideo.isShort ? 'aspect-[9/16] max-w-full' : 'w-full'
              }`}
            />
          </div>

          {/* Active Video Metadata Strip */}
          <div className="liquid-glass-subtle flex items-center justify-between gap-3 rounded-xl px-3 py-2">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-xs font-bold text-white">
                {activeVideo.title}
              </h2>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-white/60">
                <span className="font-medium text-[#38bdf8]">
                  {YOUTUBE_CHANNEL_HANDLE}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeVideo.isShort ? 'Short' : 'Full Video'}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {formatShortDate(activeVideo.publishedAt)}
                </span>
              </div>
            </div>

            <a
              href={activeVideo.watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-glass-button flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-[10px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-[#38bdf8]"
            >
              <span>Watch</span>
              <ExternalLink className="h-3 w-3 text-[#38bdf8]" />
            </a>
          </div>
        </div>

        {/* Right Column: Auto-Synced Channel Feed (Videos + Shorts) */}
        <div className="col-span-5 flex min-h-0 flex-col gap-2">
          {/* Interactive Filter Bar */}
          <div className="flex items-center justify-between gap-2">
            <div className="liquid-glass-subtle flex items-center gap-0.5 rounded-lg p-0.5 text-[10px]">
              {(
                [
                  { id: 'all', label: `All (${counts.all})` },
                  { id: 'videos', label: `Videos (${counts.videos})` },
                  { id: 'shorts', label: `Shorts (${counts.shorts})` }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`cursor-pointer whitespace-nowrap rounded-md px-2 py-1 font-medium transition ${
                    filter === tab.id
                      ? 'bg-white/15 text-white'
                      : 'text-white/55 hover:text-white/90'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <a
              href={YOUTUBE_CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="whitespace-nowrap text-[10px] font-medium text-[#38bdf8] hover:underline"
            >
              Channel ↗
            </a>
          </div>

          {syncError && (
            <div className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-1.5 text-[10px] text-amber-200">
              {syncError}
            </div>
          )}

          {/* Video & Shorts Queue */}
          <div className="glass-scroll flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5">
            {filteredVideos.length > 0 ? (
              filteredVideos.map((item) => {
                const isActive = item.id === activeVideo.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectVideo(item)}
                    className={`group flex w-full cursor-pointer items-center gap-2.5 rounded-xl p-1.5 text-left transition focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
                      isActive
                        ? 'liquid-glass border-[#38bdf8]/55 shadow-[0_0_18px_rgba(56,189,248,0.18)]'
                        : 'liquid-glass-subtle hover:border-white/30'
                    }`}
                  >
                    {/* Thumbnail */}
                    <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-white/15 bg-[#0b061d]">
                      <img
                        src={item.thumbnailUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <span
                        className={`absolute inset-0 flex items-center justify-center bg-black/35 transition ${
                          isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        <Play className="h-4 w-4 fill-white text-white drop-shadow" />
                      </span>
                    </div>

                    {/* Metadata */}
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-white">
                        {item.title}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5 text-[9.5px] text-white/55">
                        <span className="inline-flex items-center gap-1 text-[#c4b5fd]">
                          {item.isShort ? (
                            <Smartphone className="h-2.5 w-2.5" />
                          ) : (
                            <Film className="h-2.5 w-2.5" />
                          )}
                          {item.isShort ? 'Short' : 'Full Video'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatShortDate(item.publishedAt)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="liquid-glass-subtle flex flex-1 flex-col items-center justify-center rounded-xl p-4 text-center">
                <p className="text-xs font-medium text-white/75">
                  No {filter === 'shorts' ? 'Shorts' : 'full-length videos'} uploaded yet
                </p>
                <p className="mt-1 text-[10px] text-white/50">
                  New uploads on {YOUTUBE_CHANNEL_HANDLE} appear automatically.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
