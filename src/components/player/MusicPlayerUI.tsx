import React, { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Download,
  Info,
  ListMusic,
  Maximize2,
  Sun,
  X
} from 'lucide-react';
import { MIX_META } from '../../data/episodes';
import type { AudioMetrics, Episode, MediaMode } from '../../types/mix';
import { AudioVisualizer } from './AudioVisualizer';
import { EpisodeList } from './EpisodeList';
import { VolumePopover } from './VolumePopover';
import { PlayerTopBar } from './PlayerTopBar';

interface MusicPlayerUIProps {
  episodes: Episode[];
  activeEpisode: Episode;
  mode: MediaMode;
  isPortrait?: boolean;
  isReactiveEnabled: boolean;
  videoCount: number;
  isPlaying: boolean;
  isLiveAudio: boolean;
  audioMissingFallback: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  metricsRef: React.MutableRefObject<AudioMetrics>;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onSkip: (deltaSeconds: number) => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onSelectEpisode: (ep: Episode) => void;
  onModeChange: (mode: MediaMode) => void;
  onOpenMenu: () => void;
  onToggleReactive: () => void;
  onOpenArtwork: () => void;
  onOpenDetails: (ep: Episode) => void;
  onOpenAdminPanel?: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const MusicPlayerUI: React.FC<MusicPlayerUIProps> = ({
  episodes,
  activeEpisode,
  mode,
  isPortrait = false,
  isReactiveEnabled,
  videoCount,
  isPlaying,
  isLiveAudio,
  audioMissingFallback,
  currentTime,
  duration,
  volume,
  isMuted,
  metricsRef,
  onTogglePlay,
  onSeek,
  onSkip,
  onVolumeChange,
  onToggleMute,
  onSelectEpisode,
  onModeChange,
  onOpenMenu,
  onToggleReactive,
  onOpenArtwork,
  onOpenDetails,
  onOpenAdminPanel
}) => {
  const [coverError, setCoverError] = useState(false);
  const [tracklistEpisode, setTracklistEpisode] = useState<Episode | null>(null);

  useEffect(() => {
    if (!tracklistEpisode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTracklistEpisode(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tracklistEpisode]);

  const safeDuration = duration > 0 ? duration : 24;
  const progressPct = Math.min(100, (currentTime / safeDuration) * 100);

  const coverHeroCard = (
    <div className="liquid-glass flex items-center gap-3.5 rounded-2xl p-3">
      {/* Clickable Cover Artwork -> Opens Full-Size Artwork Lightbox */}
      <button
        type="button"
        onClick={onOpenArtwork}
        title="Tap to enlarge artwork"
        aria-label="Enlarge Setmix Artwork"
        className={`group relative shrink-0 cursor-pointer overflow-hidden rounded-2xl border border-white/30 ring-1 ring-[#ec4899]/35 shadow-[0_10px_28px_rgba(16,6,20,0.7)] transition touch-manipulation hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
          isPortrait ? 'h-24 w-24' : 'h-28 w-28'
        }`}
      >
        {!coverError ? (
          <img
            src={MIX_META.coverSrc}
            alt={`${activeEpisode.title} by ${MIX_META.artist} Cover`}
            referrerPolicy="no-referrer"
            onError={() => setCoverError(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            className="flex h-full w-full flex-col items-center justify-center p-2 text-center"
            style={{
              background:
                'linear-gradient(135deg, #500724 0%, #ec4899 52%, #38bdf8 100%)'
            }}
          >
            <Sun className="mb-1 h-7 w-7 text-[#7dd3fc]" />
            <span className="font-[family-name:var(--font-display)] text-[10px] font-extrabold tracking-[0.2em] text-white">
              SUNLIGHT
            </span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#100614]/25 via-transparent to-white/20" />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-lg bg-black/55 text-white opacity-80 transition group-hover:opacity-100">
          <Maximize2 className="h-3 w-3" />
        </span>
      </button>

      {/* Clickable Now-Playing Details -> Opens Full Enlarged Setmix Details Modal */}
      <button
        type="button"
        onClick={() => onOpenDetails(activeEpisode)}
        title="Tap to view setmix story & details"
        aria-label={`View full details for ${activeEpisode.title}`}
        className="group min-w-0 flex-1 cursor-pointer rounded-xl p-1 text-left transition touch-manipulation hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold tracking-[0.16em] text-[#f472b6]">
            EP {activeEpisode.partNumber}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-1.5 py-0.5 text-[9px] font-semibold text-[#7dd3fc] transition group-hover:bg-white/20">
            <Info className="h-2.5 w-2.5" />
            <span>Info</span>
          </span>
        </div>
        <h2
          className={`mt-0.5 truncate bg-gradient-to-r from-white via-[#fbcfe8] to-[#7dd3fc] bg-clip-text font-[family-name:var(--font-display)] font-extrabold tracking-wide text-transparent ${
            isPortrait ? 'text-2xl' : 'text-xl'
          }`}
        >
          {MIX_META.title}
        </h2>
        <p className="truncate text-xs font-bold tracking-[0.18em] text-[#7dd3fc]">
          {MIX_META.artist}
        </p>
        <p className="mt-1 truncate text-[11px] font-medium text-white">
          {activeEpisode.subtitle}
        </p>
        <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-semibold text-white">
          <span>{audioMissingFallback ? 'Synth Reactive' : activeEpisode.tag}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#7dd3fc] underline decoration-[#7dd3fc]/50 underline-offset-2">
            Details
          </span>
        </div>
      </button>
    </div>
  );

  const controlsCard = (
    <div className={`liquid-glass rounded-2xl ${isPortrait ? 'p-4' : 'px-4 py-3.5'}`}>
      {/* Seek / Scrub Bar */}
      <div className="mb-3">
        <div className="relative flex items-center py-1">
          <div
            className="pointer-events-none absolute left-0 h-[6px] rounded-full"
            style={{
              width: `${progressPct}%`,
              background:
                'linear-gradient(90deg, #ec4899 0%, #f472b6 45%, #7dd3fc 100%)',
              boxShadow: '0 0 12px rgba(125, 211, 252, 0.8)'
            }}
          />
          <input
            type="range"
            min={0}
            max={safeDuration}
            step={0.1}
            value={Math.min(currentTime, safeDuration)}
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            aria-label="Seek Track Position"
            className="glass-range relative z-10 w-full touch-pan-x"
          />
        </div>
        <div className="mt-1.5 flex justify-between font-mono text-[11px] font-medium tabular-nums text-white">
          <span>{formatTime(currentTime)}</span>
          <span>
            {duration > 0 ? formatTime(duration) : activeEpisode.durationLabel}
          </span>
        </div>
      </div>

      {/* Transport + Pop-up Volume + Download (iPhone-style Squircle Buttons) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSkip(-10)}
            title="Back 10s"
            aria-label="Skip back 10 seconds"
            className={`liquid-glass-subtle flex shrink-0 cursor-pointer items-center justify-center rounded-2xl text-white transition touch-manipulation hover:border-white/40 focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
              isPortrait ? 'h-11 w-11' : 'h-10 w-10'
            }`}
          >
            <RotateCcw className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className={`liquid-glass-button flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-xs font-bold tracking-wider text-white touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
              isPortrait ? 'h-12 w-32' : 'h-10 w-28'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="h-5 w-5 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-5 w-5 fill-current" />
                <span>Play</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSkip(10)}
            title="Forward 10s"
            aria-label="Skip forward 10 seconds"
            className={`liquid-glass-subtle flex shrink-0 cursor-pointer items-center justify-center rounded-2xl text-white transition touch-manipulation hover:border-white/40 focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
              isPortrait ? 'h-11 w-11' : 'h-10 w-10'
            }`}
          >
            <RotateCw className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <VolumePopover
            volume={volume}
            isMuted={isMuted}
            onVolumeChange={onVolumeChange}
            onToggleMute={onToggleMute}
          />

          {activeEpisode.released && activeEpisode.audioSrc && (
            <a
              href={activeEpisode.audioSrc}
              download={activeEpisode.downloadFilename ?? 'SUNLIGHT-EP-01.mp3'}
              target="_blank"
              rel="noopener noreferrer"
              className={`liquid-glass-button flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl font-bold text-white touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
                isPortrait ? 'h-10 px-3 text-[11px]' : 'h-10 px-3.5 text-[11px]'
              }`}
            >
              <Download className="h-4 w-4 text-[#7dd3fc]" />
              <span>{isPortrait ? 'MP3' : 'Download Mix'}</span>
            </a>
          )}
        </div>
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
      {/* Full-Bleed Faded Night Portrait Atmospheric Backdrop in Music Screen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 54% 48%, rgba(236,72,153,0.28) 0%, rgba(56,189,248,0.18) 42%, transparent 78%)'
          }}
        />
        <img
          src={MIX_META.musicPortraitSrc}
          alt=""
          referrerPolicy="no-referrer"
          className={`absolute inset-0 h-full w-full select-none object-cover opacity-30 mix-blend-lighten ${
            isPortrait ? 'object-[50%_20%]' : 'object-[68%_22%]'
          }`}
          style={{
            maskImage:
              'radial-gradient(ellipse 50% 50% at 50% 48%, rgba(0,0,0,0.95) 26%, rgba(0,0,0,0.46) 66%, transparent 98%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 50% 50% at 50% 48%, rgba(0,0,0,0.95) 26%, rgba(0,0,0,0.46) 66%, transparent 98%)'
          }}
        />
      </div>

      {/* Top Status & Mode Selector Bar */}
      <PlayerTopBar
        mode={mode}
        isPortrait={isPortrait}
        isReactiveEnabled={isReactiveEnabled}
        onModeChange={onModeChange}
        onOpenMenu={onOpenMenu}
        onToggleReactive={onToggleReactive}
        videoCount={videoCount}
      />

      {isPortrait ? (
        /* Mobile Vertical Stacked Layout (Playlist slides out & Sound View grows when playing) */
        <div className="relative z-10 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
          {coverHeroCard}
          {controlsCard}
          <div className="flex min-h-[165px] flex-1 flex-col transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]">
            <AudioVisualizer
              metricsRef={metricsRef}
              isPlaying={isPlaying}
              isLiveAudio={isLiveAudio}
              isReactiveEnabled={isReactiveEnabled}
              isPortrait={isPortrait}
              onOpenAdminPanel={onOpenAdminPanel}
            />
          </div>
          <div
            aria-hidden={isPlaying}
            className={`transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isPlaying
                ? 'pointer-events-none -mb-3 max-h-0 translate-y-10 opacity-0'
                : 'max-h-[210px] translate-y-0 opacity-100'
            }`}
          >
            <EpisodeList
              episodes={episodes}
              activeEpisodeId={activeEpisode.id}
              isPlaying={isPlaying}
              isReactiveEnabled={isReactiveEnabled}
              isPortrait={isPortrait}
              metricsRef={metricsRef}
              onSelectEpisode={onSelectEpisode}
              onOpenTracklist={(ep) => setTracklistEpisode(ep)}
            />
          </div>
        </div>
      ) : (
        /* Desktop Horizontal Split Layout (Playlist slides out to right & Sound View expands full-width when playing) */
        <div className="relative z-10 grid min-h-0 flex-1 grid-cols-12 grid-rows-[auto_minmax(0,1fr)] gap-3 overflow-hidden">
          <div className="col-span-5 row-start-1 flex min-h-0 flex-col">
            {coverHeroCard}
          </div>

          <div className="col-span-7 row-start-1 flex min-h-0 flex-col">
            {controlsCard}
          </div>

          <div
            className={`row-start-2 col-start-1 flex min-h-0 flex-col transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isPlaying ? 'col-span-12' : 'col-span-5'
            }`}
          >
            <AudioVisualizer
              metricsRef={metricsRef}
              isPlaying={isPlaying}
              isLiveAudio={isLiveAudio}
              isReactiveEnabled={isReactiveEnabled}
              isPortrait={isPortrait}
              onOpenAdminPanel={onOpenAdminPanel}
            />
          </div>

          <div
            aria-hidden={isPlaying}
            className={`row-start-2 col-start-6 col-span-7 flex min-h-0 flex-col transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isPlaying
                ? 'pointer-events-none translate-x-[115%] opacity-0'
                : 'translate-x-0 opacity-100'
            }`}
          >
            <EpisodeList
              episodes={episodes}
              activeEpisodeId={activeEpisode.id}
              isPlaying={isPlaying}
              isReactiveEnabled={isReactiveEnabled}
              isPortrait={isPortrait}
              metricsRef={metricsRef}
              onSelectEpisode={onSelectEpisode}
              onOpenTracklist={(ep) => setTracklistEpisode(ep)}
            />
          </div>
        </div>
      )}

      {/* Liquid Glass Tracklist Modal Inside Phone Screen */}
      {tracklistEpisode && tracklistEpisode.tracklist && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${tracklistEpisode.title} Tracklist`}
          className={`absolute inset-0 z-40 flex flex-col ${
            isPortrait ? 'px-4 pb-5 pt-12' : 'py-4 pl-12 pr-5'
          }`}
          style={{
            background: 'rgba(14, 5, 18, 0.94)'
          }}
        >
          <div className="liquid-glass flex h-full w-full flex-col overflow-hidden rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between border-b border-white/15 pb-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <ListMusic className="h-4 w-4 shrink-0 text-[#7dd3fc]" />
                <h3 className="truncate font-[family-name:var(--font-display)] text-sm font-bold tracking-wider text-white">
                  {tracklistEpisode.title}
                </h3>
                <span className="text-white" aria-hidden="true">
                  ·
                </span>
                <span className="shrink-0 text-[11px] font-semibold text-[#f472b6]">
                  {tracklistEpisode.tracklist.length} Tracks
                </span>
              </div>

              <button
                type="button"
                onClick={() => setTracklistEpisode(null)}
                aria-label="Close Tracklist"
                className="liquid-glass-subtle flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-white transition touch-manipulation hover:border-white/40 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol
              className={`glass-scroll grid min-h-0 flex-1 overflow-y-auto pr-1 touch-pan-y ${
                isPortrait
                  ? 'grid-cols-1 gap-y-2'
                  : 'grid-cols-2 gap-x-4 gap-y-1.5'
              }`}
            >
              {tracklistEpisode.tracklist.map((track, idx) => (
                <li
                  key={idx}
                  className={`flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 text-white transition hover:border-[#7dd3fc]/50 hover:bg-white/[0.1] ${
                    isPortrait ? 'py-2 text-xs' : 'py-1.5 text-[11px]'
                  }`}
                >
                  <span className="w-5 shrink-0 font-mono text-[10px] font-bold tabular-nums text-[#7dd3fc]">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span className="truncate font-medium text-white">{track}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
};
