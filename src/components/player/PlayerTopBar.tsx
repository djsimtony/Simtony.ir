import React from 'react';
import { Activity, Film, Music2, RefreshCw } from 'lucide-react';
import { MIX_META } from '../../data/episodes';
import type { MediaMode } from '../../types/mix';

interface PlayerTopBarProps {
  mode: MediaMode;
  isPortrait?: boolean;
  isReactiveEnabled: boolean;
  onModeChange: (mode: MediaMode) => void;
  onToggleReactive: () => void;
  onRefreshVideos?: () => void;
  isSyncingVideos?: boolean;
  videoCount?: number;
}

export const PlayerTopBar: React.FC<PlayerTopBarProps> = ({
  mode,
  isPortrait = false,
  isReactiveEnabled,
  onModeChange,
  onToggleReactive,
  onRefreshVideos,
  isSyncingVideos = false,
  videoCount = 0
}) => {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      {/* Left: Mix & Artist Wordmark */}
      <div className="flex min-w-0 items-center gap-2 text-xs">
        <span className="truncate font-[family-name:var(--font-display)] font-bold tracking-[0.2em] text-white">
          {MIX_META.title}
        </span>
        {!isPortrait && (
          <>
            <span className="text-white" aria-hidden="true">
              ·
            </span>
            <span className="whitespace-nowrap font-semibold tracking-[0.18em] text-[#7dd3fc]">
              {MIX_META.artist}
            </span>
          </>
        )}
      </div>

      {/* Center: Tactile iPhone-Style Dual-Icon Mode Selector (Music vs Video) */}
      <div
        role="tablist"
        aria-label="Choose Music or Video Mode"
        className="liquid-glass-subtle flex shrink-0 items-center gap-1.5 rounded-2xl p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'music'}
          onClick={() => onModeChange('music')}
          className={`flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl transition touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
            isPortrait ? 'px-3 py-1.5 text-xs font-bold' : 'px-3 py-1.5 text-[11px] font-bold'
          } ${
            mode === 'music'
              ? 'bg-gradient-to-r from-[#ec4899] to-[#38bdf8] text-white shadow-[0_3px_14px_rgba(236,72,153,0.48)]'
              : 'text-white hover:bg-white/10'
          }`}
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/20 shadow-inner">
            <Music2 className="h-4 w-4 text-white" />
          </span>
          <span>Music</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'video'}
          onClick={() => onModeChange('video')}
          className={`flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl transition touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
            isPortrait ? 'px-3 py-1.5 text-xs font-bold' : 'px-3 py-1.5 text-[11px] font-bold'
          } ${
            mode === 'video'
              ? 'bg-gradient-to-r from-[#38bdf8] to-[#ec4899] text-white shadow-[0_3px_14px_rgba(56,189,248,0.48)]'
              : 'text-white hover:bg-white/10'
          }`}
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/20 shadow-inner">
            <Film className="h-4 w-4 text-white" />
          </span>
          <span>Video</span>
          {videoCount > 0 && (
            <span className="font-mono text-[10px] font-bold tabular-nums text-white">
              {videoCount}
            </span>
          )}
        </button>
      </div>

      {/* Right: Music Reaction ON/OFF Toggle (replaced Intro) or Video Sync */}
      <div className="flex shrink-0 items-center gap-1.5">
        {mode === 'video' && onRefreshVideos ? (
          <button
            type="button"
            onClick={onRefreshVideos}
            disabled={isSyncingVideos}
            title="Sync latest videos & Shorts from @DJSIMTONY"
            className={`liquid-glass-subtle flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl font-semibold text-white transition touch-manipulation hover:border-white/40 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
              isPortrait ? 'px-2.5 py-2 text-[11px]' : 'px-3 py-1.5 text-[10px]'
            }`}
          >
            <RefreshCw
              className={`h-4 w-4 text-[#7dd3fc] ${isSyncingVideos ? 'animate-spin' : ''}`}
            />
            {!isPortrait && <span>{isSyncingVideos ? 'Syncing' : 'Sync'}</span>}
          </button>
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={isReactiveEnabled}
            onClick={onToggleReactive}
            title="Toggle Music Light & Motion Reaction"
            className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border font-bold text-white transition touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
              isPortrait ? 'px-2.5 py-2 text-[11px]' : 'px-3 py-1.5 text-[10px]'
            } ${
              isReactiveEnabled
                ? 'border-[#f472b6]/80 bg-gradient-to-r from-[#ec4899]/80 to-[#38bdf8]/80 shadow-[0_0_16px_rgba(236,72,153,0.45)]'
                : 'liquid-glass-subtle border-white/25'
            }`}
          >
            <Activity
              className={`h-4 w-4 ${isReactiveEnabled ? 'text-white' : 'text-[#7dd3fc]'}`}
            />
            <span>{isReactiveEnabled ? 'React On' : 'React Off'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
