import React from 'react';
import { Film, Music2, RefreshCw, Sparkles } from 'lucide-react';
import { MIX_META } from '../../data/episodes';
import type { MediaMode } from '../../types/mix';

interface PlayerTopBarProps {
  mode: MediaMode;
  onModeChange: (mode: MediaMode) => void;
  onReplayBoot: () => void;
  onRefreshVideos?: () => void;
  isSyncingVideos?: boolean;
  videoCount?: number;
}

export const PlayerTopBar: React.FC<PlayerTopBarProps> = ({
  mode,
  onModeChange,
  onReplayBoot,
  onRefreshVideos,
  isSyncingVideos = false,
  videoCount = 0
}) => {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      {/* Left: Mix & Artist Wordmark */}
      <div className="flex min-w-0 items-center gap-2 text-xs">
        <span className="truncate font-[family-name:var(--font-display)] font-bold tracking-[0.22em] text-white">
          {MIX_META.title}
        </span>
        <span className="text-white/35" aria-hidden="true">
          ·
        </span>
        <span className="whitespace-nowrap font-semibold tracking-[0.18em] text-[#38bdf8]">
          {MIX_META.artist}
        </span>
      </div>

      {/* Center: Tactile Dual-Icon Mode Selector (Music vs Video) */}
      <div
        role="tablist"
        aria-label="Choose Music or Video Mode"
        className="liquid-glass-subtle flex shrink-0 items-center gap-1 rounded-xl p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'music'}
          onClick={() => onModeChange('music')}
          className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1 text-[11px] font-semibold transition focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
            mode === 'music'
              ? 'bg-gradient-to-r from-[#a855f7]/75 to-[#38bdf8]/65 text-white shadow-[0_2px_12px_rgba(168,85,247,0.45)]'
              : 'text-white/65 hover:bg-white/5 hover:text-white'
          }`}
        >
          <Music2 className="h-3.5 w-3.5" />
          <span>Music</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'video'}
          onClick={() => onModeChange('video')}
          className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1 text-[11px] font-semibold transition focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
            mode === 'video'
              ? 'bg-gradient-to-r from-[#a855f7]/75 to-[#38bdf8]/65 text-white shadow-[0_2px_12px_rgba(56,189,248,0.45)]'
              : 'text-white/65 hover:bg-white/5 hover:text-white'
          }`}
        >
          <Film className="h-3.5 w-3.5" />
          <span>Video</span>
          {videoCount > 0 && (
            <span className="font-mono text-[10px] tabular-nums opacity-80">
              {videoCount}
            </span>
          )}
        </button>
      </div>

      {/* Right: Contextual Utility Action */}
      <div className="flex shrink-0 items-center gap-1.5">
        {mode === 'video' && onRefreshVideos ? (
          <button
            type="button"
            onClick={onRefreshVideos}
            disabled={isSyncingVideos}
            title="Sync latest videos & Shorts from @DJSIMTONY"
            className="liquid-glass-subtle flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[10px] font-medium text-white/85 transition hover:border-white/35 hover:text-white disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#38bdf8]"
          >
            <RefreshCw
              className={`h-3 w-3 text-[#38bdf8] ${isSyncingVideos ? 'animate-spin' : ''}`}
            />
            <span>{isSyncingVideos ? 'Syncing' : 'Sync'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onReplayBoot}
            title="Replay Boot Logo Shine"
            className="liquid-glass-subtle flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-[10px] font-medium text-white/85 transition hover:border-white/35 hover:text-white focus-visible:outline-2 focus-visible:outline-[#38bdf8]"
          >
            <Sparkles className="h-3 w-3 text-[#c084fc]" />
            <span>Intro</span>
          </button>
        )}
      </div>
    </div>
  );
};
