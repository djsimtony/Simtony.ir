import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Film, Play, Smartphone } from 'lucide-react';
import type { MediaMode, YouTubeVideoItem } from '../../types/mix';
import { YOUTUBE_CHANNEL_HANDLE, YOUTUBE_CHANNEL_URL } from '../../services/youtubeFeed';
import {
  buildYouTubeEmbedUrl,
  parseYouTubeMessage,
  sendYouTubeCommand,
  subscribeYouTubeIframe
} from '../../utils/youtubeBridge';
import { PlayerTopBar } from './PlayerTopBar';

interface VideoPlayerUIProps {
  videos: YouTubeVideoItem[];
  activeVideo: YouTubeVideoItem;
  isSyncing: boolean;
  syncError: string | null;
  mode: MediaMode;
  isPortrait?: boolean;
  isOnMenu: boolean;
  isVideoPlaying: boolean;
  isReactiveEnabled: boolean;
  getLiveVideoSeconds: () => number;
  reportVideoProgress: (seconds: number, playing?: boolean) => void;
  videoCommandRef: React.MutableRefObject<
    ((cmd: 'play' | 'pause' | 'seek', arg?: number) => void) | null
  >;
  onVideoPlayingChange: (playing: boolean) => void;
  onModeChange: (mode: MediaMode) => void;
  onOpenMenu: () => void;
  onSelectVideo: (video: YouTubeVideoItem) => void;
  onRefreshVideos: () => void;
  onToggleReactive: () => void;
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
  isPortrait = false,
  isOnMenu,
  isVideoPlaying,
  isReactiveEnabled,
  getLiveVideoSeconds,
  reportVideoProgress,
  videoCommandRef,
  onVideoPlayingChange,
  onModeChange,
  onOpenMenu,
  onSelectVideo,
  onRefreshVideos,
  onToggleReactive
}) => {
  const [filter, setFilter] = useState<VideoFilter>('all');
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const wasOnDesktopMenuRef = useRef(false);
  const handshakeConnectedRef = useRef(false);

  const mainEmbedUrl = useMemo(
    () => buildYouTubeEmbedUrl(activeVideo.embedUrl),
    [activeVideo.embedUrl]
  );

  // Register postMessage command hook for Mobile Dynamic Island Play/Pause controls
  useEffect(() => {
    videoCommandRef.current = (cmd, arg) => {
      if (cmd === 'play') {
        sendYouTubeCommand(iframeRef.current, 'playVideo');
      } else if (cmd === 'pause') {
        sendYouTubeCommand(iframeRef.current, 'pauseVideo');
      } else if (cmd === 'seek' && typeof arg === 'number') {
        sendYouTubeCommand(iframeRef.current, 'seekTo', [arg, true]);
      }
    };
    return () => {
      videoCommandRef.current = null;
    };
  }, [videoCommandRef]);

  // Ensure handshake retries cleanly whenever activeVideo changes until YouTube confirms messages
  useEffect(() => {
    handshakeConnectedRef.current = false;
    const t1 = window.setTimeout(() => {
      if (!handshakeConnectedRef.current) {
        subscribeYouTubeIframe(iframeRef.current, 'main-video-player');
      }
    }, 650);
    const t2 = window.setTimeout(() => {
      if (!handshakeConnectedRef.current) {
        subscribeYouTubeIframe(iframeRef.current, 'main-video-player');
      }
    }, 1500);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [activeVideo.id]);

  // Listen strictly to messages originating from this main YouTube iframe
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const iframeWin = iframeRef.current?.contentWindow;
      if (!iframeWin || e.source !== iframeWin) return;
      const parsed = parseYouTubeMessage(e);
      if (!parsed) return;

      handshakeConnectedRef.current = true;

      if (parsed.type === 'ready') {
        subscribeYouTubeIframe(iframeRef.current, 'main-video-player');
        return;
      }

      if (typeof parsed.currentTime === 'number') {
        const playingState =
          parsed.type === 'state' && typeof parsed.playerState === 'number'
            ? parsed.playerState === 1
            : undefined;
        reportVideoProgress(parsed.currentTime, playingState);
      }

      if (parsed.type === 'state' && typeof parsed.playerState === 'number') {
        // Ignore paused signal caused automatically when Desktop hands playback to Dynamic Island
        if (isOnMenu && !isPortrait && parsed.playerState === 2) return;
        onVideoPlayingChange(parsed.playerState === 1);
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isOnMenu, isPortrait, onVideoPlayingChange, reportVideoProgress]);

  // Desktop handoff: freeze exact elapsed seconds and pause hidden main iframe while Desktop Dynamic Island owns playback
  useEffect(() => {
    if (!isPortrait && isOnMenu) {
      if (!wasOnDesktopMenuRef.current) {
        wasOnDesktopMenuRef.current = true;
        const liveSec = getLiveVideoSeconds();
        reportVideoProgress(liveSec, isVideoPlaying);
        sendYouTubeCommand(iframeRef.current, 'pauseVideo');
      }
    } else {
      if (wasOnDesktopMenuRef.current) {
        wasOnDesktopMenuRef.current = false;
        if (isVideoPlaying) {
          const resumeSec = getLiveVideoSeconds();
          if (resumeSec > 1) {
            sendYouTubeCommand(iframeRef.current, 'seekTo', [resumeSec, true]);
          }
          sendYouTubeCommand(iframeRef.current, 'playVideo');
        }
      }
    }
  }, [getLiveVideoSeconds, isOnMenu, isPortrait, isVideoPlaying, reportVideoProgress]);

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

  const theaterBlock = (
    <div className="flex min-h-0 flex-col gap-2">
      <div
        className={`liquid-glass relative flex items-center justify-center overflow-hidden rounded-2xl bg-[#07040d] p-1.5 ${
          isPortrait
            ? activeVideo.isShort
              ? 'h-[310px] w-full'
              : 'aspect-video w-full'
            : 'min-h-0 flex-1'
        }`}
      >
        <iframe
          ref={iframeRef}
          key={activeVideo.id}
          src={mainEmbedUrl}
          title={activeVideo.title}
          onLoad={() => {
            subscribeYouTubeIframe(iframeRef.current, 'main-video-player');
            window.setTimeout(() => {
              subscribeYouTubeIframe(iframeRef.current, 'main-video-player');
            }, 450);
          }}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className={`h-full rounded-xl border border-white/15 bg-black ${
            activeVideo.isShort ? 'aspect-[9/16] max-w-full' : 'w-full'
          }`}
        />
      </div>

      <div className="liquid-glass-subtle flex items-center justify-between gap-3 rounded-xl px-3 py-2">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xs font-bold text-white">
            {activeVideo.title}
          </h2>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-medium text-white">
            <span className="font-semibold text-[#7dd3fc]">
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
          className="liquid-glass-button flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-[10px] font-bold text-white touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
        >
          <span>Watch</span>
          <ExternalLink className="h-3.5 w-3.5 text-[#7dd3fc]" />
        </a>
      </div>
    </div>
  );

  const feedQueueBlock = (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="liquid-glass-subtle flex items-center gap-0.5 rounded-xl p-0.5 text-[10px]">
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
              className={`cursor-pointer whitespace-nowrap rounded-lg font-semibold text-white transition touch-manipulation ${
                isPortrait ? 'px-2.5 py-1.5 text-[11px]' : 'px-2.5 py-1 text-[10px]'
              } ${
                filter === tab.id
                  ? 'bg-gradient-to-r from-[#ec4899]/80 to-[#38bdf8]/80 shadow-sm'
                  : 'hover:bg-white/10'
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
          className="whitespace-nowrap text-[10px] font-bold text-[#7dd3fc] hover:underline"
        >
          Channel ↗
        </a>
      </div>

      {syncError && (
        <div className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-[10px] font-medium text-white">
          {syncError}
        </div>
      )}

      <div className="glass-scroll flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5 touch-pan-y">
        {filteredVideos.length > 0 ? (
          filteredVideos.map((item) => {
            const isActive = item.id === activeVideo.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectVideo(item)}
                className={`group flex w-full cursor-pointer items-center gap-2.5 rounded-xl p-2 text-left transition touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
                  isActive
                    ? 'liquid-glass border-[#7dd3fc]/65 shadow-[0_0_18px_rgba(125,211,252,0.22)]'
                    : 'liquid-glass-subtle hover:border-white/35'
                }`}
              >
                <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-xl border border-white/20 bg-[#100614]">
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
                    <Play className="h-5 w-5 fill-white text-white drop-shadow" />
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[11.5px] font-bold leading-snug text-white">
                    {item.title}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5 text-[10px] font-medium text-white">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#f472b6]">
                      {item.isShort ? (
                        <Smartphone className="h-3 w-3" />
                      ) : (
                        <Film className="h-3 w-3" />
                      )}
                      {item.isShort ? 'Short' : 'Full Video'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums text-white">
                      {formatShortDate(item.publishedAt)}
                    </span>
                  </div>
                </div>
              </button>
            );
          })
        ) : (
          <div className="liquid-glass-subtle flex flex-1 flex-col items-center justify-center rounded-xl p-4 text-center">
            <p className="text-xs font-semibold text-white">
              No {filter === 'shorts' ? 'Shorts' : 'full-length videos'} uploaded yet
            </p>
            <p className="mt-1 text-[10px] font-medium text-white">
              New uploads on {YOUTUBE_CHANNEL_HANDLE} appear automatically.
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div
      className={`relative flex h-full w-full flex-col ${
        isPortrait ? 'px-4 pb-5 pt-12' : 'py-4 pl-12 pr-5'
      }`}
      style={{
        background:
          'radial-gradient(circle at 16% 18%, rgba(236,72,153,0.28) 0%, rgba(56,16,44,0.6) 44%, rgba(12,6,20,0.98) 100%)'
      }}
    >
      <PlayerTopBar
        mode={mode}
        isPortrait={isPortrait}
        isReactiveEnabled={isReactiveEnabled}
        onModeChange={onModeChange}
        onOpenMenu={onOpenMenu}
        onToggleReactive={onToggleReactive}
        onRefreshVideos={onRefreshVideos}
        isSyncingVideos={isSyncing}
        videoCount={videos.length}
      />

      {isPortrait ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          {theaterBlock}
          {feedQueueBlock}
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-12 gap-4">
          <div className="col-span-7 flex min-h-0 flex-col">{theaterBlock}</div>
          <div className="col-span-5 flex min-h-0 flex-col">{feedQueueBlock}</div>
        </div>
      )}
    </div>
  );
};
