import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Film,
  Flame,
  Music2,
  RefreshCw
} from 'lucide-react';
import type { MediaMode } from '../../types/mix';

interface PlayerTopBarProps {
  mode: MediaMode;
  isPortrait?: boolean;
  isReactiveEnabled: boolean;
  onModeChange: (mode: MediaMode) => void;
  onOpenMenu: () => void;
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
  onOpenMenu,
  onToggleReactive,
  onRefreshVideos,
  isSyncingVideos = false,
  videoCount = 0
}) => {
  const [suppressTooltip, setSuppressTooltip] = useState(false);

  return (
    <div className="relative z-30 mb-3 flex items-center justify-between gap-2">
      {/* Left: Back to Menu (Music / Video / Contact Chooser) */}
      <button
        type="button"
        onClick={onOpenMenu}
        title="Back to Main Menu"
        aria-label="Back to Main Menu"
        className={`liquid-glass-subtle flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl font-bold text-white transition touch-manipulation hover:border-[#7dd3fc]/60 focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
          isPortrait ? 'px-2.5 py-2 text-[11px]' : 'px-3 py-1.5 text-[11px]'
        }`}
      >
        <ArrowLeft className="h-3.5 w-3.5 text-[#7dd3fc]" />
        <span>Menu</span>
      </button>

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
          className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl transition touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
            isPortrait ? 'px-2.5 py-1.5 text-xs font-bold' : 'px-3 py-1.5 text-[11px] font-bold'
          } ${
            mode === 'music'
              ? 'bg-gradient-to-r from-[#ec4899] to-[#38bdf8] text-white shadow-[0_3px_14px_rgba(236,72,153,0.48)]'
              : 'text-white hover:bg-white/10'
          }`}
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/20 shadow-inner">
            <Music2 className="h-3.5 w-3.5 text-white" />
          </span>
          <span>Music</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'video'}
          onClick={() => onModeChange('video')}
          className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl transition touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
            isPortrait ? 'px-2.5 py-1.5 text-xs font-bold' : 'px-3 py-1.5 text-[11px] font-bold'
          } ${
            mode === 'video'
              ? 'bg-gradient-to-r from-[#38bdf8] to-[#ec4899] text-white shadow-[0_3px_14px_rgba(56,189,248,0.48)]'
              : 'text-white hover:bg-white/10'
          }`}
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/20 shadow-inner">
            <Film className="h-3.5 w-3.5 text-white" />
          </span>
          <span>Video</span>
          {videoCount > 0 && (
            <span className="font-mono text-[10px] font-bold tabular-nums text-white">
              {videoCount}
            </span>
          )}
        </button>
      </div>

      {/* Right: Music Reaction ON/OFF Toggle (starts OFF + blinks + danger tooltip) or Video Sync */}
      <div className="relative flex shrink-0 items-center gap-1.5">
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
          <div
            className="group relative"
            onMouseLeave={() => setSuppressTooltip(false)}
          >
            <button
              type="button"
              role="switch"
              aria-checked={isReactiveEnabled}
              onClick={(e) => {
                setSuppressTooltip(true);
                e.currentTarget.blur();
                onToggleReactive();
              }}
              className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border font-bold text-white transition touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc] ${
                isPortrait ? 'px-2.5 py-2 text-[11px]' : 'px-3 py-1.5 text-[10px]'
              } ${
                isReactiveEnabled
                  ? 'border-[#f472b6]/80 bg-gradient-to-r from-[#ec4899]/80 to-[#38bdf8]/80 shadow-[0_0_16px_rgba(236,72,153,0.45)]'
                  : 'react-off-blink liquid-glass-subtle'
              }`}
            >
              {isReactiveEnabled ? (
                <Activity className="h-3.5 w-3.5 text-white" />
              ) : (
                <Flame className="h-3.5 w-3.5 text-rose-400" />
              )}
              <span>{isReactiveEnabled ? 'React On' : 'React Off'}</span>
            </button>

            {/* Danger / Extreme Power Hover Description Tooltip (hides immediately on click) */}
            <div
              role="tooltip"
              className={`pointer-events-none invisible absolute right-0 top-full z-50 mt-2.5 w-60 origin-top-right scale-95 rounded-2xl border border-rose-500/80 p-3 text-left text-white opacity-0 shadow-[0_0_28px_rgba(244,63,94,0.65)] transition-all duration-150 ${
                suppressTooltip
                  ? ''
                  : 'group-hover:visible group-hover:scale-100 group-hover:opacity-100'
              }`}
              style={{
                background:
                  'linear-gradient(145deg, rgba(44, 6, 18, 0.97) 0%, rgba(18, 4, 14, 0.98) 65%, rgba(30, 8, 22, 0.98) 100%)'
              }}
            >
              <div className="mb-1.5 flex items-center gap-1.5 border-b border-rose-500/35 pb-1.5 text-[10px] font-extrabold tracking-[0.14em] text-rose-400 uppercase">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>Extreme Visual Mode</span>
              </div>
              <p className="text-[11px] font-semibold leading-snug text-white">
                Turn this ON only if your device has strong GPU &amp; power.
              </p>
              <p className="mt-1 text-[10px] font-medium text-rose-200">
                {isReactiveEnabled
                  ? 'Active: Full 3D glow, gyro & audio visuals running.'
                  : 'Currently OFF for ultra-smooth playback on any device.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
