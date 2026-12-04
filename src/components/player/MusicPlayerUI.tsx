import React, { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Download,
  Sparkles,
  Sun
} from 'lucide-react';
import { MIX_META } from '../../data/episodes';
import type { AudioMetrics, Episode } from '../../types/mix';
import { AudioVisualizer } from './AudioVisualizer';
import { EpisodeList } from './EpisodeList';
import { VolumePopover } from './VolumePopover';

interface MusicPlayerUIProps {
  episodes: Episode[];
  activeEpisode: Episode;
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
  onReplayBoot: () => void;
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
  onReplayBoot
}) => {
  const [coverError, setCoverError] = useState(false);

  const safeDuration = duration > 0 ? duration : 24;
  const progressPct = Math.min(100, (currentTime / safeDuration) * 100);

  return (
    <div
      className="relative flex h-full w-full flex-col py-4 pl-12 pr-5"
      style={{
        background:
          'radial-gradient(circle at 18% 20%, rgba(168,85,247,0.28) 0%, rgba(46,16,101,0.52) 40%, rgba(11,6,29,0.96) 100%)'
      }}
    >
      {/* Top Status Bar */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-[family-name:var(--font-display)] font-bold tracking-[0.22em] text-white">
            {MIX_META.title}
          </span>
          <span className="text-white/40" aria-hidden="true">
            ·
          </span>
          <span className="font-semibold tracking-[0.18em] text-[#38bdf8]">
            {MIX_META.artist}
          </span>
          <span className="text-white/40" aria-hidden="true">
            ·
          </span>
          <span className="text-[11px] text-white/60">{MIX_META.edition}</span>
        </div>

        <div className="flex items-center gap-2">
          {audioMissingFallback && (
            <span className="text-[10px] font-medium text-[#38bdf8]">
              Pulse Fallback Active
            </span>
          )}
          <button
            type="button"
            onClick={onReplayBoot}
            title="Replay Boot Logo Shine"
            className="liquid-glass-subtle flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[10px] font-medium text-white/80 transition hover:border-white/35 hover:text-white focus-visible:outline-2 focus-visible:outline-[#38bdf8]"
          >
            <Sparkles className="h-3 w-3 text-[#a855f7]" />
            <span>Intro</span>
          </button>
        </div>
      </div>

      {/* Main Landscape Split Grid */}
      <div className="grid min-h-0 flex-1 grid-cols-12 gap-4">
        {/* Left Column: Cover Art + Mix Identity + Live Visualizer */}
        <div className="col-span-5 flex min-h-0 flex-col justify-between gap-2.5">
          <div className="liquid-glass flex items-center gap-3.5 rounded-2xl p-3">
            {/* Cover Art inside Liquid Glass Frame */}
            <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-white/25 shadow-[0_8px_24px_rgba(168,85,247,0.35)]">
              {!coverError ? (
                <img
                  src={MIX_META.coverSrc}
                  alt="SUNLIGHT by DJSIMTONY Cover"
                  referrerPolicy="no-referrer"
                  onError={() => setCoverError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div
                  className="flex h-full w-full flex-col items-center justify-center p-2 text-center"
                  style={{
                    background:
                      'linear-gradient(135deg, #2e1065 0%, #a855f7 52%, #1d4ed8 100%)'
                  }}
                >
                  <Sun className="mb-1 h-7 w-7 text-[#38bdf8]" />
                  <span className="font-[family-name:var(--font-display)] text-[10px] font-extrabold tracking-[0.2em] text-white">
                    SUNLIGHT
                  </span>
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#0b061d]/30 via-transparent to-white/20" />
            </div>

            {/* Mix Metadata (Clean Unboxed Typography) */}
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-semibold tracking-[0.14em] text-[#c4b5fd]">
                Part {activeEpisode.partNumber}
              </div>
              <h2 className="mt-0.5 truncate bg-gradient-to-r from-white via-[#e9d5ff] to-[#38bdf8] bg-clip-text font-[family-name:var(--font-display)] text-xl font-extrabold tracking-wide text-transparent">
                {MIX_META.title}
              </h2>
              <p className="truncate text-xs font-semibold tracking-[0.18em] text-[#38bdf8]">
                {MIX_META.artist}
              </p>
              <p className="mt-1 truncate text-[10px] text-white/70">
                {activeEpisode.subtitle}
              </p>
              <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-medium text-white/55">
                <span className="tabular-nums">{activeEpisode.bpm ?? '124 BPM'}</span>
                <span aria-hidden="true">·</span>
                <span>{activeEpisode.tag}</span>
              </div>
            </div>
          </div>

          {/* Inside-the-Player Audio-Reactive Visualizer */}
          <AudioVisualizer
            metricsRef={metricsRef}
            isPlaying={isPlaying}
            isLiveAudio={isLiveAudio}
          />
        </div>

        {/* Right Column: Transport + Pop-up Volume + Download + Episodes */}
        <div className="col-span-7 flex min-h-0 flex-col gap-2.5">
          {/* Liquid Glass Player Controls Card */}
          <div className="liquid-glass rounded-2xl px-3.5 py-3">
            {/* Seek / Scrub Bar */}
            <div className="mb-2.5">
              <div className="relative flex items-center">
                <div
                  className="pointer-events-none absolute left-0 h-[6px] rounded-full"
                  style={{
                    width: `${progressPct}%`,
                    background:
                      'linear-gradient(90deg, #a855f7 0%, #38bdf8 100%)',
                    boxShadow: '0 0 12px rgba(56, 189, 248, 0.7)'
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
                  className="glass-range relative z-10 w-full"
                />
              </div>
              <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums text-white/60">
                <span>{formatTime(currentTime)}</span>
                <span>
                  {duration > 0 ? formatTime(duration) : activeEpisode.durationLabel}
                </span>
              </div>
            </div>

            {/* Transport + Pop-up Volume + Primary Download */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSkip(-10)}
                  title="Back 10s"
                  aria-label="Skip back 10 seconds"
                  className="liquid-glass-subtle flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-white/80 transition hover:border-white/35 hover:text-white focus-visible:outline-2 focus-visible:outline-[#38bdf8]"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={onTogglePlay}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="liquid-glass-button flex h-10 w-24 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl text-xs font-bold tracking-wider text-white focus-visible:outline-2 focus-visible:outline-[#38bdf8]"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-4 w-4 fill-current" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 fill-current" />
                      <span>Play</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onSkip(10)}
                  title="Forward 10s"
                  aria-label="Skip forward 10 seconds"
                  className="liquid-glass-subtle flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-white/80 transition hover:border-white/35 hover:text-white focus-visible:outline-2 focus-visible:outline-[#38bdf8]"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                {/* Pop-up Volume Slider Control */}
                <VolumePopover
                  volume={volume}
                  isMuted={isMuted}
                  onVolumeChange={onVolumeChange}
                  onToggleMute={onToggleMute}
                />

                {/* Active Mix Download Button */}
                {activeEpisode.released && activeEpisode.audioSrc && (
                  <a
                    href={activeEpisode.audioSrc}
                    download={
                      activeEpisode.downloadFilename ?? 'SUNLIGHT-Part-01.mp3'
                    }
                    className="liquid-glass-button flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-[11px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-[#38bdf8]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#38bdf8]" />
                    <span>Download Mix</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Released & Unreleased Episodes List */}
          <EpisodeList
            episodes={episodes}
            activeEpisodeId={activeEpisode.id}
            isPlaying={isPlaying}
            onSelectEpisode={onSelectEpisode}
          />
        </div>
      </div>
    </div>
  );
};
