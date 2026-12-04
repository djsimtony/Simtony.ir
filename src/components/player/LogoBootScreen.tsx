import React, { useState } from 'react';
import { Disc3, Film, Music2, Play } from 'lucide-react';
import { MIX_META } from '../../data/episodes';
import type { MediaMode } from '../../types/mix';

interface LogoBootScreenProps {
  visible: boolean;
  isPortrait?: boolean;
  videoCount?: number;
  onSelectMode: (mode: MediaMode) => void;
}

export const LogoBootScreen: React.FC<LogoBootScreenProps> = ({
  visible,
  isPortrait = false,
  videoCount = 0,
  onSelectMode
}) => {
  const [logoError, setLogoError] = useState(false);

  return (
    <div
      className={`absolute inset-0 z-30 flex flex-col items-center justify-between transition-all duration-500 ${
        isPortrait ? 'px-6 pb-10 pt-14' : 'px-12 py-6'
      } ${
        visible
          ? 'pointer-events-auto scale-100 opacity-100'
          : 'pointer-events-none scale-105 opacity-0'
      }`}
      style={{
        backgroundColor: '#120614',
        backgroundImage:
          'radial-gradient(circle at 24% 24%, rgba(236,72,153,0.34) 0%, rgba(56,189,248,0.18) 46%, rgba(12,6,20,0.98) 100%)'
      }}
    >
      {/* Top Brand Header */}
      <div className="flex flex-col items-center text-center">
        <div className="relative flex items-center justify-center">
          <div
            className="absolute h-20 w-20 rounded-full opacity-75 blur-xl"
            style={{
              background:
                'conic-gradient(from 90deg, rgba(236,72,153,0.85), rgba(56,189,248,0.9), rgba(244,114,182,0.8), rgba(236,72,153,0.85))'
            }}
          />
          <div
            className={`liquid-glass relative flex items-center justify-center overflow-hidden rounded-[22px] p-2 ${
              isPortrait ? 'h-20 w-20' : 'h-16 w-16'
            }`}
          >
            {!logoError ? (
              <img
                src={MIX_META.logoSrc}
                alt="DJSIMTONY Brand Logo"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="relative z-10 h-full w-full rounded-[14px] object-contain drop-shadow-[0_4px_12px_rgba(236,72,153,0.5)]"
              />
            ) : (
              <Disc3 className="relative z-10 h-9 w-9 text-[#7dd3fc]" />
            )}

            <div
              className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 z-20 w-16"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.78) 48%, rgba(125,211,252,0.52) 64%, transparent 100%)'
              }}
            />
          </div>
        </div>

        <span className="mt-3 text-[11px] font-bold tracking-[0.34em] text-[#7dd3fc]">
          {MIX_META.artist}
        </span>
        <h1 className="mt-0.5 bg-gradient-to-r from-white via-[#fbcfe8] to-[#7dd3fc] bg-clip-text font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-[0.24em] text-transparent">
          {MIX_META.title}
        </h1>
      </div>

      {/* Center: Large iPhone-Style Squircle App Icons */}
      <div className="flex flex-col items-center">
        <p className="mb-5 text-xs font-semibold tracking-[0.22em] text-white uppercase">
          Choose Music or Video
        </p>

        <div
          className={`flex items-center justify-center ${
            isPortrait ? 'gap-7' : 'gap-12'
          }`}
        >
          {/* Music App Icon (iPhone Squircle Style) */}
          <button
            type="button"
            onClick={() => onSelectMode('music')}
            aria-label="Open Music Player"
            className="group flex cursor-pointer flex-col items-center touch-manipulation focus-visible:outline-none"
          >
            <div
              className={`ios-app-icon flex items-center justify-center rounded-[32px] ${
                isPortrait ? 'h-32 w-32' : 'h-32 w-32'
              }`}
              style={{
                background:
                  'linear-gradient(145deg, #ff2e93 0%, #ec4899 52%, #38bdf8 100%)'
              }}
            >
              <div className="relative flex items-center justify-center">
                <Music2 className="h-16 w-16 text-white drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)] transition-transform duration-200 group-hover:scale-110" />
              </div>
            </div>
            <span className="mt-3 font-[family-name:var(--font-display)] text-base font-bold tracking-wide text-white">
              Music
            </span>
            <span className="mt-0.5 text-[11px] font-medium text-white">
              SUNLIGHT EP 01
            </span>
          </button>

          {/* Video App Icon (iPhone Squircle Style) */}
          <button
            type="button"
            onClick={() => onSelectMode('video')}
            aria-label="Open Video Channel"
            className="group flex cursor-pointer flex-col items-center touch-manipulation focus-visible:outline-none"
          >
            <div
              className={`ios-app-icon flex items-center justify-center rounded-[32px] ${
                isPortrait ? 'h-32 w-32' : 'h-32 w-32'
              }`}
              style={{
                background:
                  'linear-gradient(145deg, #38bdf8 0%, #60a5fa 52%, #ec4899 100%)'
              }}
            >
              <div className="relative flex flex-col items-center justify-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-[20px] border-2 border-white/85 bg-white/15 shadow-[0_6px_14px_rgba(0,0,0,0.28)] transition-transform duration-200 group-hover:scale-110">
                  <Play className="h-9 w-9 translate-x-0.5 fill-white text-white" />
                </div>
                <Film className="mt-1 hidden h-4 w-4 text-white" />
              </div>
            </div>
            <span className="mt-3 font-[family-name:var(--font-display)] text-base font-bold tracking-wide text-white">
              Video
            </span>
            <span className="mt-0.5 text-[11px] font-medium text-white">
              {videoCount > 0 ? `${videoCount} Videos` : '@DJSIMTONY'}
            </span>
          </button>
        </div>
      </div>

      {/* Bottom iPhone Home Indicator Pill */}
      <div className="flex flex-col items-center gap-2">
        <span className="text-[11px] font-medium text-white">
          Tap an app icon to launch
        </span>
        <div className="h-1 w-28 rounded-full bg-white/80" />
      </div>
    </div>
  );
};
