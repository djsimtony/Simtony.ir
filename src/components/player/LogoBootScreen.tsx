import React, { useState } from 'react';
import { Disc3 } from 'lucide-react';
import { MIX_META } from '../../data/episodes';

interface LogoBootScreenProps {
  visible: boolean;
  onSkip: () => void;
}

export const LogoBootScreen: React.FC<LogoBootScreenProps> = ({
  visible,
  onSkip
}) => {
  const [logoError, setLogoError] = useState(false);

  return (
    <button
      type="button"
      onClick={onSkip}
      aria-label="Enter SUNLIGHT Player"
      className={`absolute inset-0 z-30 flex w-full cursor-pointer flex-col items-center justify-center border-0 transition-all duration-700 focus-visible:outline-none ${
        visible
          ? 'pointer-events-auto scale-100 opacity-100'
          : 'pointer-events-none scale-105 opacity-0'
      }`}
      style={{
        backgroundColor: '#0b061d',
        backgroundImage:
          'radial-gradient(circle at 50% 45%, #2e1065 0%, #160a38 52%, #0b061d 100%)'
      }}
    >
      {/* Ambient Neon Halo Behind DJ Logo */}
      <div className="relative flex items-center justify-center">
        <div
          className="absolute h-56 w-56 rounded-full opacity-75 blur-2xl"
          style={{
            background:
              'conic-gradient(from 90deg, rgba(168,85,247,0.8), rgba(56,189,248,0.85), rgba(29,78,216,0.7), rgba(168,85,247,0.8))'
          }}
        />

        {/* Liquid Glass Logo Emblem Frame with Metallic Light-Shine Sweep */}
        <div className="liquid-glass relative flex h-44 w-44 items-center justify-center overflow-hidden rounded-[34px] p-3">
          {!logoError ? (
            <img
              src={MIX_META.logoSrc}
              alt="DJSIMTONY Brand Logo"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="relative z-10 h-full w-full rounded-[24px] object-contain drop-shadow-[0_6px_18px_rgba(168,85,247,0.5)]"
            />
          ) : (
            <div className="relative z-10 flex flex-col items-center gap-2 text-center">
              <Disc3 className="h-14 w-14 text-[#38bdf8]" />
              <span className="font-[family-name:var(--font-display)] text-xs font-bold tracking-[0.26em] text-white/90">
                DJSIMTONY
              </span>
            </div>
          )}

          {/* Metallic Specular Shine Sweep */}
          <div
            className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 z-20 w-24"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.78) 48%, rgba(56,189,248,0.48) 64%, transparent 100%)'
            }}
          />
        </div>
      </div>

      {/* Boot Typography */}
      <div className="mt-5 flex flex-col items-center text-center">
        <span className="text-[11px] font-semibold tracking-[0.38em] text-[#38bdf8]/90">
          {MIX_META.artist}
        </span>
        <h1 className="mt-1 bg-gradient-to-r from-white via-[#e9d5ff] to-[#38bdf8] bg-clip-text font-[family-name:var(--font-display)] text-2xl font-bold tracking-[0.28em] text-transparent">
          {MIX_META.title}
        </h1>
      </div>
    </button>
  );
};
