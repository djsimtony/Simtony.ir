import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Pause, Play } from 'lucide-react';
import { MIX_META } from '../../data/episodes';
import type { AudioMetrics, Episode, MediaMode, YouTubeVideoItem } from '../../types/mix';
import {
  buildYouTubeEmbedUrl,
  parseYouTubeMessage,
  sendYouTubeCommand,
  subscribeYouTubeIframe
} from '../../utils/youtubeBridge';

interface DynamicIslandProps {
  isPortrait: boolean;
  expanded: boolean;
  dockMode: MediaMode;
  isPlaying: boolean;
  activeEpisode: Episode;
  activeVideo: YouTubeVideoItem;
  metricsRef: React.MutableRefObject<AudioMetrics>;
  getLiveVideoSeconds: () => number;
  reportVideoProgress: (seconds: number, playing?: boolean) => void;
  onVideoPlayingChange: (playing: boolean) => void;
  onTogglePlay: () => void;
  onOpenTarget: () => void;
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
  dockMode,
  isPlaying,
  activeEpisode,
  activeVideo,
  metricsRef,
  getLiveVideoSeconds,
  reportVideoProgress,
  onVideoPlayingChange,
  onTogglePlay,
  onOpenTarget
}) => {
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const islandIframeRef = useRef<HTMLIFrameElement | null>(null);
  const prevShowDesktopVideoRef = useRef(false);
  const capturedStartSecRef = useRef(0);
  const seekAppliedRef = useRef(false);

  const showDesktopVideoCard = expanded && dockMode === 'video' && !isPortrait;

  // Capture live timestamp synchronously on the exact transition frame so iframe never mounts at start=0
  if (showDesktopVideoCard && !prevShowDesktopVideoRef.current) {
    capturedStartSecRef.current = Math.max(0, Math.floor(getLiveVideoSeconds()));
    seekAppliedRef.current = false;
  }
  prevShowDesktopVideoRef.current = showDesktopVideoCard;
  const desktopStartSec = capturedStartSecRef.current;

  const desktopVideoEmbedSrc = useMemo(() => {
    if (!showDesktopVideoCard) return '';
    return buildYouTubeEmbedUrl(activeVideo.embedUrl, {
      autoplay: isPlaying,
      startSeconds: desktopStartSec
    });
    // Intentionally omit `isPlaying` so pause/play inside Dynamic Island never reloads iframe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showDesktopVideoCard, activeVideo.embedUrl, desktopStartSec]);

  // Listen strictly to messages from the Desktop Dynamic Island mini-video iframe
  useEffect(() => {
    if (!showDesktopVideoCard) return;

    const applySeekAndSync = () => {
      subscribeYouTubeIframe(islandIframeRef.current, 'island-video-player');
      if (!seekAppliedRef.current && capturedStartSecRef.current > 1) {
        seekAppliedRef.current = true;
        sendYouTubeCommand(islandIframeRef.current, 'seekTo', [
          capturedStartSecRef.current,
          true
        ]);
        if (isPlaying) {
          sendYouTubeCommand(islandIframeRef.current, 'playVideo');
        }
      }
    };

    const t1 = window.setTimeout(applySeekAndSync, 600);
    const t2 = window.setTimeout(applySeekAndSync, 1300);

    const onMessage = (e: MessageEvent) => {
      const iframeWin = islandIframeRef.current?.contentWindow;
      if (!iframeWin || e.source !== iframeWin) return;
      const parsed = parseYouTubeMessage(e);
      if (!parsed) return;

      if (parsed.type === 'ready') {
        applySeekAndSync();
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
        onVideoPlayingChange(parsed.playerState === 1);
      }
    };

    window.addEventListener('message', onMessage);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('message', onMessage);
    };
  }, [showDesktopVideoCard, isPlaying, onVideoPlayingChange, reportVideoProgress]);

  // Animate 4 non-green micro equalizer bars for compact Music or Mobile Video pill
  useEffect(() => {
    if (!expanded || showDesktopVideoCard) return;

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

        const barLevel =
          dockMode === 'video'
            ? 0.34 + 0.56 * (0.5 + 0.5 * Math.sin(t * (1.8 + i * 0.55) + i * 1.15))
            : (() => {
                const binSample = bins[Math.min(bins.length - 1, i * 6 + 3)] ?? 0.25;
                const bandEnergy =
                  i === 0
                    ? bass * 0.55 + mid * 0.45
                    : i === 1
                      ? mid * 0.8 + binSample * 0.35
                      : i === 2
                        ? mid * 0.45 + treble * 0.65
                        : treble * 0.9 + binSample * 0.35;
                const organicWave =
                  0.16 * (0.5 + 0.5 * Math.sin(t * (1.7 + i * 0.45) + i * 1.4));
                return 0.28 + bandEnergy * 0.72 + organicWave;
              })();

        const scale = Math.max(0.24, Math.min(1, barLevel));
        el.style.transform = `scaleY(${scale.toFixed(3)})`;
        el.style.opacity = '1';
      }

      rafId = window.requestAnimationFrame(renderBars);
    };

    rafId = window.requestAnimationFrame(renderBars);
    return () => window.cancelAnimationFrame(rafId);
  }, [dockMode, expanded, isPlaying, metricsRef, showDesktopVideoCard]);

  const handleIslandPlayPauseClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (showDesktopVideoCard) {
      if (isPlaying) {
        sendYouTubeCommand(islandIframeRef.current, 'pauseVideo');
        onVideoPlayingChange(false);
      } else {
        sendYouTubeCommand(islandIframeRef.current, 'playVideo');
        onVideoPlayingChange(true);
      }
      return;
    }
    onTogglePlay();
  };

  const positionClass = isPortrait
    ? expanded
      ? 'left-1/2 top-3 -translate-x-1/2 h-12 w-[288px] rounded-[24px] px-2.5'
      : 'left-1/2 top-3 -translate-x-1/2 h-6 w-24 rounded-full px-3'
    : showDesktopVideoCard
      ? 'left-3 top-1/2 -translate-y-1/2 w-[232px] rounded-[24px] p-2'
      : expanded
        ? 'left-3 top-1/2 -translate-y-1/2 h-[54px] w-[224px] rounded-[26px] px-2.5'
        : 'left-3 top-1/2 -translate-y-1/2 h-24 w-6 rounded-full py-2.5';

  const thumbSrc = dockMode === 'video' ? activeVideo.thumbnailUrl : MIX_META.coverSrc;
  const titleText = dockMode === 'video' ? activeVideo.title : activeEpisode.title;
  const statusText =
    dockMode === 'video'
      ? isPlaying
        ? 'VIDEO PLAYING'
        : 'VIDEO PAUSED'
      : isPlaying
        ? 'NOW PLAYING'
        : 'PAUSED';

  return (
    <div
      role={expanded ? 'region' : undefined}
      aria-label={expanded ? `Dynamic Island ${dockMode === 'video' ? 'Video' : 'Music'} Player` : undefined}
      onClick={expanded ? onOpenTarget : undefined}
      title={expanded ? `Tap to open ${dockMode === 'video' ? 'Video' : 'Music'} Player` : undefined}
      className={`absolute z-50 flex overflow-hidden border bg-[#04040a] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${positionClass} ${
        showDesktopVideoCard
          ? 'pointer-events-auto cursor-pointer flex-col gap-2 border-[#7dd3fc]/50 shadow-[0_12px_36px_rgba(0,0,0,0.95),0_0_26px_rgba(56,189,248,0.32),0_0_18px_rgba(236,72,153,0.28)] ring-1 ring-white/15'
          : expanded
            ? 'pointer-events-auto cursor-pointer items-center justify-between gap-2.5 border-[#f472b6]/45 shadow-[0_6px_26px_rgba(0,0,0,0.92),0_0_24px_rgba(236,72,153,0.35),0_0_16px_rgba(56,189,248,0.22)] ring-1 ring-white/10'
            : isPortrait
              ? 'pointer-events-none flex-row items-center justify-between border-white/15 shadow-[0_2px_14px_rgba(0,0,0,0.95)]'
              : 'pointer-events-none flex-col items-center justify-between border-white/15 shadow-[0_2px_14px_rgba(0,0,0,0.95)]'
      }`}
    >
      {showDesktopVideoCard ? (
        /* Desktop Video Dynamic Island: Live Mini Video + Controls */
        <>
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex w-full items-center justify-center overflow-hidden rounded-[16px] border border-white/15 bg-black"
          >
            <iframe
              ref={islandIframeRef}
              key={`${activeVideo.id}-${desktopStartSec}`}
              src={desktopVideoEmbedSrc}
              title={activeVideo.title}
              onLoad={() => {
                subscribeYouTubeIframe(islandIframeRef.current, 'island-video-player');
                window.setTimeout(() => {
                  subscribeYouTubeIframe(islandIframeRef.current, 'island-video-player');
                }, 400);
              }}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              className={
                activeVideo.isShort
                  ? 'h-[168px] aspect-[9/16] bg-black'
                  : 'aspect-video w-full bg-black'
              }
            />
          </div>

          <div className="flex w-full items-center justify-between gap-2 px-1 pb-0.5">
            <div className="min-w-0 flex-1">
              <p className="truncate font-[family-name:var(--font-display)] text-[11px] font-extrabold tracking-wide text-white">
                {activeVideo.title}
              </p>
              <p className="truncate text-[9px] font-bold tracking-[0.14em] text-[#7dd3fc]">
                {statusText}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenTarget();
                }}
                aria-label="Open full video player"
                title="Open full video"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
              >
                <Maximize2 className="h-3 w-3 text-[#7dd3fc]" />
              </button>

              <button
                type="button"
                onClick={handleIslandPlayPauseClick}
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/15 text-white transition hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5 fill-current" />
                ) : (
                  <Play className="h-3.5 w-3.5 translate-x-[1px] fill-current" />
                )}
              </button>
            </div>
          </div>
        </>
      ) : expanded ? (
        /* Compact Pill: Used for Music (Desktop & Mobile) and Video Controls Only on Mobile */
        <>
          <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-[14px] border border-white/25 shadow-[0_0_12px_rgba(236,72,153,0.45)]">
            <img
              src={thumbSrc}
              alt={titleText}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate font-[family-name:var(--font-display)] text-[11px] font-extrabold tracking-wide text-white">
                {titleText}
              </p>
              <p className="truncate text-[9px] font-bold tracking-[0.14em] text-[#7dd3fc]">
                {statusText}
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

          <button
            type="button"
            onClick={handleIslandPlayPauseClick}
            aria-label={
              isPlaying
                ? `Pause ${dockMode === 'video' ? 'video' : 'music'}`
                : `Resume ${dockMode === 'video' ? 'video' : 'music'}`
            }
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
        /* Idle Camera Dynamic Island Pill */
        <>
          <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#7dd3fc]/60 via-[#38bdf8]/70 to-[#05050c] ring-1 ring-white/25" />
          <span className="h-1.5 w-1.5 rounded-full bg-[#f472b6]/50" />
        </>
      )}
    </div>
  );
};
