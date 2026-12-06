import React, { useState } from 'react';
import { Disc3, Film, Lock, Mail, Music2, Play, Send, Sparkles, X } from 'lucide-react';
import { MIX_META } from '../../data/episodes';
import type { MediaMode } from '../../types/mix';

interface LogoBootScreenProps {
  visible: boolean;
  isPortrait?: boolean;
  videoCount?: number;
  onSelectMode: (mode: MediaMode) => void;
  onOpenTrackId: () => void;
}

export const LogoBootScreen: React.FC<LogoBootScreenProps> = ({
  visible,
  isPortrait = false,
  videoCount = 0,
  onSelectMode,
  onOpenTrackId
}) => {
  const [logoError, setLogoError] = useState(false);
  const [contactTaps, setContactTaps] = useState(0);
  const [showContactComingSoon, setShowContactComingSoon] = useState(false);

  const handleContactTap = () => {
    const next = contactTaps + 1;
    if (next >= 5) {
      setContactTaps(0);
      setShowContactComingSoon(true);
    } else {
      setContactTaps(next);
    }
  };

  return (
    <div
      aria-hidden={!visible}
      className={`absolute inset-0 z-40 flex flex-col items-center justify-between transition-all duration-500 ${
        isPortrait ? 'px-5 pb-9 pt-[74px]' : 'px-10 py-4'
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
      {/* Full-Bleed Faded Artist Portrait Backdrop on Entry Launcher Screen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 48%, rgba(244,114,182,0.34) 0%, rgba(125,211,252,0.22) 42%, transparent 76%)'
          }}
        />
        <img
          src={MIX_META.bootPortraitSrc}
          alt=""
          referrerPolicy="no-referrer"
          className={`absolute inset-0 h-full w-full select-none object-cover opacity-35 ${
            isPortrait ? 'object-[50%_22%]' : 'object-[50%_18%]'
          }`}
          style={{
            maskImage:
              'radial-gradient(ellipse 50% 50% at 50% 48%, rgba(0,0,0,0.95) 26%, rgba(0,0,0,0.48) 66%, transparent 98%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 50% 50% at 50% 48%, rgba(0,0,0,0.95) 26%, rgba(0,0,0,0.48) 66%, transparent 98%)'
          }}
        />
      </div>

      {/* Top Brand Header (Larger Centered Logo) */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <div className="relative flex items-center justify-center">
          <div
            className={`absolute rounded-full opacity-80 blur-xl ${
              isPortrait ? 'h-32 w-32' : 'h-24 w-24'
            }`}
            style={{
              background:
                'conic-gradient(from 90deg, rgba(236,72,153,0.88), rgba(56,189,248,0.9), rgba(244,114,182,0.82), rgba(236,72,153,0.88))'
            }}
          />
          <div
            className={`liquid-glass relative flex items-center justify-center overflow-hidden rounded-[28px] p-2.5 ${
              isPortrait ? 'h-32 w-32' : 'h-24 w-24'
            }`}
          >
            {!logoError ? (
              <img
                src={MIX_META.logoSrc}
                alt="DJSIMTONY Brand Logo"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="relative z-10 h-full w-full rounded-[18px] object-contain drop-shadow-[0_6px_16px_rgba(236,72,153,0.55)]"
              />
            ) : (
              <Disc3 className="relative z-10 h-12 w-12 text-[#7dd3fc]" />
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

        <span className="mt-2.5 text-[11px] font-bold tracking-[0.34em] text-[#7dd3fc]">
          {MIX_META.artist}
        </span>
        <h1 className="mt-0.5 bg-gradient-to-r from-white via-[#fbcfe8] to-[#7dd3fc] bg-clip-text font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-[0.24em] text-transparent">
          {MIX_META.title}
        </h1>
      </div>

      {/* Center: Large iPhone-Style Squircle App Icons (Music, Video, Track ID & Disabled CONTACT) */}
      <div className="relative z-10 flex flex-col items-center">
        <p className="mb-3 text-xs font-semibold tracking-[0.22em] text-white uppercase">
          Choose Experience
        </p>

        <div
          className={
            isPortrait
              ? 'grid max-w-[290px] grid-cols-2 gap-x-7 gap-y-4'
              : 'flex items-start justify-center gap-6'
          }
        >
          {/* Music App Icon */}
          <button
            type="button"
            tabIndex={visible ? 0 : -1}
            onClick={() => onSelectMode('music')}
            aria-label="Open Music Player"
            className="group flex cursor-pointer flex-col items-center touch-manipulation focus-visible:outline-none"
          >
            <div
              className={`ios-app-icon flex items-center justify-center ${
                isPortrait
                  ? 'h-24 w-24 rounded-[24px]'
                  : 'h-[82px] w-[82px] rounded-[22px]'
              }`}
              style={{
                background:
                  'linear-gradient(145deg, #ff2e93 0%, #ec4899 52%, #38bdf8 100%)'
              }}
            >
              <div className="relative flex items-center justify-center">
                <Music2
                  className={`text-white drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)] transition-transform duration-200 group-hover:scale-110 ${
                    isPortrait ? 'h-12 w-12' : 'h-10 w-10'
                  }`}
                />
              </div>
            </div>
            <span className="mt-1.5 font-[family-name:var(--font-display)] text-sm font-bold tracking-wide text-white">
              Music
            </span>
            <span className="mt-0.5 text-[10px] font-medium text-white">
              SUNLIGHT EP 01
            </span>
          </button>

          {/* Video App Icon */}
          <button
            type="button"
            tabIndex={visible ? 0 : -1}
            onClick={() => onSelectMode('video')}
            aria-label="Open Video Channel"
            className="group flex cursor-pointer flex-col items-center touch-manipulation focus-visible:outline-none"
          >
            <div
              className={`ios-app-icon flex items-center justify-center ${
                isPortrait
                  ? 'h-24 w-24 rounded-[24px]'
                  : 'h-[82px] w-[82px] rounded-[22px]'
              }`}
              style={{
                background:
                  'linear-gradient(145deg, #38bdf8 0%, #60a5fa 52%, #ec4899 100%)'
              }}
            >
              <div className="relative flex flex-col items-center justify-center">
                <div
                  className={`flex items-center justify-center rounded-[16px] border-2 border-white/85 bg-white/15 shadow-[0_6px_14px_rgba(0,0,0,0.28)] transition-transform duration-200 group-hover:scale-110 ${
                    isPortrait ? 'h-12 w-12' : 'h-10 w-10'
                  }`}
                >
                  <Play
                    className={`translate-x-0.5 fill-white text-white ${
                      isPortrait ? 'h-7 w-7' : 'h-6 w-6'
                    }`}
                  />
                </div>
                <Film className="mt-1 hidden h-4 w-4 text-white" />
              </div>
            </div>
            <span className="mt-1.5 font-[family-name:var(--font-display)] text-sm font-bold tracking-wide text-white">
              Video
            </span>
            <span className="mt-0.5 text-[10px] font-medium text-white">
              {videoCount > 0 ? `${videoCount} Videos` : '@DJSIMTONY'}
            </span>
          </button>

          {/* Track ID Submission App Icon */}
          <button
            type="button"
            tabIndex={visible ? 0 : -1}
            onClick={onOpenTrackId}
            aria-label="Send a Track ID"
            className="group flex cursor-pointer flex-col items-center touch-manipulation focus-visible:outline-none"
          >
            <div
              className={`ios-app-icon flex items-center justify-center ${
                isPortrait
                  ? 'h-24 w-24 rounded-[24px]'
                  : 'h-[82px] w-[82px] rounded-[22px]'
              }`}
              style={{
                background:
                  'linear-gradient(145deg, #f43f5e 0%, #f59e0b 54%, #ec4899 100%)'
              }}
            >
              <Send
                className={`-translate-x-0.5 translate-y-0.5 text-white drop-shadow-[0_6px_14px_rgba(0,0,0,0.35)] transition-transform duration-200 group-hover:scale-110 ${
                  isPortrait ? 'h-11 w-11' : 'h-9 w-9'
                }`}
              />
            </div>
            <span className="mt-1.5 font-[family-name:var(--font-display)] text-sm font-bold tracking-wide text-white">
              Track ID
            </span>
            <span className="mt-0.5 text-[10px] font-medium text-white">
              Send Track
            </span>
          </button>

          {/* CONTACT App Icon (Visually Disabled / Unlocks COMING SOON after 5 clicks) */}
          <button
            type="button"
            tabIndex={visible ? 0 : -1}
            onClick={handleContactTap}
            aria-disabled="true"
            aria-label="Contact (Locked)"
            className="flex cursor-default select-none flex-col items-center opacity-55 touch-manipulation focus-visible:outline-none"
          >
            <div
              className={`relative flex items-center justify-center overflow-hidden border border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_24px_rgba(0,0,0,0.45)] ${
                isPortrait
                  ? 'h-24 w-24 rounded-[24px]'
                  : 'h-[82px] w-[82px] rounded-[22px]'
              }`}
              style={{
                background:
                  'linear-gradient(145deg, rgba(64, 24, 52, 0.72) 0%, rgba(28, 18, 44, 0.85) 100%)'
              }}
            >
              <Mail className={isPortrait ? 'h-11 w-11 text-white/60' : 'h-9 w-9 text-white/60'} />
              <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-lg border border-white/15 bg-black/55">
                <Lock className="h-3 w-3 text-[#f472b6]" />
              </span>
            </div>
            <span className="mt-1.5 font-[family-name:var(--font-display)] text-sm font-bold tracking-wide text-white/75">
              CONTACT
            </span>
            <span className="mt-0.5 text-[10px] font-medium text-white/55">
              Unavailable
            </span>
          </button>
        </div>
      </div>

      {/* Bottom iPhone Home Indicator Pill */}
      <div className="relative z-10 flex flex-col items-center gap-1.5">
        <span className="text-[11px] font-medium text-white">
          Tap an app icon to launch
        </span>
        <div className="h-1 w-28 rounded-full bg-white/80" />
      </div>

      {/* Secret Unlocked CONTACT -> COMING SOON Overlay Inside Phone Screen */}
      {showContactComingSoon && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Contact Coming Soon"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowContactComingSoon(false);
          }}
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/65 p-6 backdrop-blur-[2px]"
        >
          <div
            className="liquid-glass relative flex w-full max-w-[300px] flex-col items-center rounded-3xl p-6 text-center text-white shadow-[0_20px_56px_rgba(236,72,153,0.42)]"
            style={{
              background:
                'linear-gradient(145deg, rgba(50, 14, 38, 0.96) 0%, rgba(16, 10, 30, 0.98) 100%)'
            }}
          >
            <button
              type="button"
              onClick={() => setShowContactComingSoon(false)}
              aria-label="Close Contact Notice"
              className="liquid-glass-subtle absolute right-3 top-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-white transition hover:border-white/40 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ec4899] to-[#38bdf8] shadow-[0_0_24px_rgba(236,72,153,0.55)]">
              <Sparkles className="h-7 w-7 text-white" />
            </div>

            <span className="text-[10px] font-bold tracking-[0.26em] text-[#7dd3fc]">
              CONTACT · DJ SIMTONY
            </span>
            <h2 className="mt-1.5 bg-gradient-to-r from-white via-[#fbcfe8] to-[#7dd3fc] bg-clip-text font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-[0.16em] text-transparent">
              COMING SOON
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-white/90">
              Direct booking &amp; management contact portal is launching soon.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
