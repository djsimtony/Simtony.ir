import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, ExternalLink, Film, Music2, Smartphone } from 'lucide-react';
import {
  fetchDailySocialPreview,
  INITIAL_SOCIAL_PREVIEW,
  type SocialPreviewData
} from '../../services/socialPreview';

const SOCIAL_LINKS = [
  {
    id: 'instagram',
    label: 'Instagram',
    handle: '@DJSIMTONY',
    href: 'https://www.instagram.com/DJSIMTONY/',
    accentClass:
      'hover:border-pink-400/50 hover:shadow-[0_6px_22px_rgba(236,72,153,0.28)]',
    iconColorClass: 'text-pink-400'
  },
  {
    id: 'youtube',
    label: 'YouTube',
    handle: '@DJSIMTONY',
    href: 'https://www.youtube.com/@DJSIMTONY',
    accentClass:
      'hover:border-red-400/55 hover:shadow-[0_6px_22px_rgba(239,68,68,0.28)]',
    iconColorClass: 'text-red-400'
  },
  {
    id: 'soundcloud',
    label: 'SoundCloud',
    handle: '@djsimtony',
    href: 'https://soundcloud.com/djsimtony',
    accentClass:
      'hover:border-orange-400/55 hover:shadow-[0_6px_22px_rgba(249,115,22,0.28)]',
    iconColorClass: 'text-orange-400'
  }
] as const;

type SocialChannelId = (typeof SOCIAL_LINKS)[number]['id'];

function SocialBrandIcon({ id }: { id: SocialChannelId }) {
  if (id === 'instagram') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3.5 w-3.5 sm:h-4 sm:w-4"
        aria-hidden="true"
      >
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    );
  }

  if (id === 'youtube') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        className="h-3.5 w-3.5 sm:h-4 sm:w-4"
        aria-hidden="true"
      >
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-3.5 w-3.5 sm:h-4 sm:w-4"
      aria-hidden="true"
    >
      <path d="M11.56 8.87V17h8.76c1.46-.03 2.68-1.22 2.68-2.68 0-1.44-1.15-2.62-2.59-2.67-.28-2.32-2.25-4.12-4.65-4.12-1.74 0-3.25.95-4.05 2.36-.05.09-.1.19-.15.29v-1.31zm-1.45 1.19v6.94H8.65v-6.37c.44-.27.93-.47 1.46-.57zM7.2 11.4v5.6H5.75v-5.3c.45-.18.94-.28 1.45-.3zm-2.9.65v4.95H2.85v-4.27c.42-.37.9-.61 1.45-.68zm-2.9 1.6v3.35H1v-2.46c.1-.35.23-.65.4-.89z" />
    </svg>
  );
}

interface SocialDockProps {
  hidden?: boolean;
  onOpenShortcutGuide: () => void;
}

export const SocialDock: React.FC<SocialDockProps> = ({
  hidden = false,
  onOpenShortcutGuide
}) => {
  const [hoveredChannel, setHoveredChannel] = useState<SocialChannelId | null>(null);
  const [previewData, setPreviewData] = useState<SocialPreviewData>(
    INITIAL_SOCIAL_PREVIEW
  );
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    const loadDaily = async () => {
      try {
        const fresh = await fetchDailySocialPreview();
        if (active) setPreviewData(fresh);
      } catch {
        // Keep initial preview fallback if offline
      }
    };
    void loadDaily();

    // Check periodically in case the browser stays open across midnight Tehran time
    const dailyTicker = window.setInterval(() => {
      void loadDaily();
    }, 3_600_000);

    return () => {
      active = false;
      window.clearInterval(dailyTicker);
    };
  }, []);

  useEffect(() => {
    if (hidden) {
      setHoveredChannel(null);
    }
  }, [hidden]);

  const handleHoverEnter = (id: SocialChannelId) => {
    if (hidden) return;
    if (
      typeof window !== 'undefined' &&
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches
    ) {
      return;
    }
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setHoveredChannel(id);
  };

  const handleHoverLeave = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setHoveredChannel(null);
    }, 130);
  };

  const renderDesktopPreviewCard = (channelId: SocialChannelId) => {
    if (channelId === 'instagram') {
      const ig = previewData.instagram;
      const ytReels = previewData.youtube.latestVideos.slice(0, 3);
      return (
        <div className="space-y-3">
          {/* Authentic Instagram Profile Header with Tricolor Gradient Story Ring */}
          <div className="flex items-center gap-2.5">
            <div className="shrink-0 rounded-full bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] p-[2px] shadow-[0_0_16px_rgba(221,42,123,0.45)]">
              <img
                src={ig.avatarUrl}
                alt={ig.displayName}
                referrerPolicy="no-referrer"
                className="h-10 w-10 rounded-full border-2 border-[#12081c] bg-[#12081c] object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-extrabold text-white">
                  @djsimtony
                </span>
                <span className="rounded bg-gradient-to-r from-[#f58529]/30 via-[#dd2a7b]/30 to-[#8134af]/30 px-1.5 py-0.5 text-[9px] font-bold text-[#fbcfe8]">
                  Instagram
                </span>
              </div>
              <div className="truncate text-[10px] font-medium text-white/85">
                Samaneh Beikzadeh · DJ &amp; Producer
              </div>
            </div>
          </div>

          <p className="line-clamp-2 text-[11px] leading-relaxed text-white">
            {ig.bio}
          </p>

          {/* 3-Tile Instagram Feed / Reels Preview Grid */}
          <a
            href={ig.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="grid grid-cols-3 gap-1.5 overflow-hidden rounded-xl border border-white/15 bg-black/35 p-1.5 transition hover:border-pink-400/55"
          >
            {ytReels.length > 0 ? (
              ytReels.map((item) => (
                <div
                  key={item.id}
                  className="relative aspect-square overflow-hidden rounded-lg bg-[#160a24]"
                >
                  <img
                    src={item.thumbnailUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              ))
            ) : (
              <>
                <div className="aspect-square overflow-hidden rounded-lg bg-[#160a24]">
                  <img
                    src={ig.featuredImageUrl}
                    alt="SUNLIGHT EP 01"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="aspect-square overflow-hidden rounded-lg bg-[#160a24] p-1">
                  <img
                    src={ig.avatarUrl}
                    alt="DJ SIMTONY Logo"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div
                  className="flex aspect-square items-center justify-center rounded-lg text-[9px] font-bold text-white"
                  style={{
                    background:
                      'linear-gradient(135deg, #f58529 0%, #dd2a7b 52%, #8134af 100%)'
                  }}
                >
                  REELS
                </div>
              </>
            )}
          </a>

          <a
            href={ig.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold text-white shadow-[0_4px_16px_rgba(221,42,123,0.38)] transition hover:brightness-110"
            style={{
              background:
                'linear-gradient(90deg, #f58529 0%, #dd2a7b 52%, #8134af 100%)'
            }}
          >
            <span>Open @djsimtony on Instagram</span>
            <ExternalLink className="h-3 w-3" />
          </a>

          <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-[#7dd3fc]">
            <span className="flex items-center gap-1">
              <CalendarDays className="h-3 w-3" />
              <span>Daily · {previewData.updatedDate}</span>
            </span>
            <span className="font-semibold text-white">Tehran · Music</span>
          </div>
        </div>
      );
    }

    if (channelId === 'youtube') {
      const yt = previewData.youtube;
      return (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <img
                src={yt.avatarUrl}
                alt={yt.displayName}
                referrerPolicy="no-referrer"
                className="h-9 w-9 shrink-0 rounded-full border border-red-400/50 object-cover"
              />
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-white">{yt.handle}</div>
                <div className="text-[10px] font-medium text-red-300">
                  {yt.videoCount > 0 ? `${yt.videoCount} Videos & Shorts` : 'Official Channel'}
                </div>
              </div>
            </div>
            <Film className="h-4 w-4 shrink-0 text-red-400" />
          </div>

          {yt.latestVideos.length > 0 ? (
            <div className="space-y-1.5">
              {yt.latestVideos.slice(0, 2).map((video) => (
                <a
                  key={video.id}
                  href={video.watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] p-1.5 transition hover:border-red-400/50 hover:bg-white/[0.1]"
                >
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    referrerPolicy="no-referrer"
                    className="h-11 w-16 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-[11px] font-semibold leading-snug text-white">
                      {video.title}
                    </div>
                    <span className="mt-0.5 block text-[9px] text-[#7dd3fc]">
                      {video.isShort ? 'YouTube Short' : 'YouTube Video'}
                    </span>
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-white">
              Watch live DJ sets, studio sessions & Shorts from @DJSIMTONY.
            </p>
          )}

          <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-[#7dd3fc]">
            <span className="flex items-center gap-1">
              <CalendarDays className="h-3 w-3" />
              <span>Daily · {previewData.updatedDate}</span>
            </span>
            <span className="flex items-center gap-1 font-semibold text-white">
              <span>Open Channel</span>
              <ExternalLink className="h-3 w-3 text-red-400" />
            </span>
          </div>
        </div>
      );
    }

    const sc = previewData.soundcloud;
    const topTrack = sc.latestTracks[0];
    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={sc.avatarUrl}
              alt={sc.displayName}
              referrerPolicy="no-referrer"
              className="h-10 w-10 shrink-0 rounded-full border border-orange-400/50 object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-bold text-white">{sc.displayName}</div>
              <div className="truncate text-[10px] font-medium text-orange-300">
                {sc.handle} · {sc.trackCount} {sc.trackCount === 1 ? 'Track' : 'Tracks'}
              </div>
            </div>
          </div>
          <Music2 className="h-4 w-4 shrink-0 text-orange-400" />
        </div>

        <p className="line-clamp-2 text-[11px] leading-relaxed text-white">{sc.bio}</p>

        {topTrack && (
          <a
            href={topTrack.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.05] p-2 transition hover:border-orange-400/55 hover:bg-white/[0.1]"
          >
            <img
              src={topTrack.artworkUrl}
              alt={topTrack.title}
              referrerPolicy="no-referrer"
              className="h-11 w-11 shrink-0 rounded-lg object-cover"
            />
            <div className="min-w-0 flex-1">
              <span className="text-[9px] font-bold tracking-wider text-orange-400 uppercase">
                Latest Setmix
              </span>
              <div className="truncate text-[11px] font-semibold text-white">
                {topTrack.title}
              </div>
              {topTrack.duration && (
                <span className="font-mono text-[9px] text-[#7dd3fc]">
                  {topTrack.duration}
                </span>
              )}
            </div>
          </a>
        )}

        <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-[#7dd3fc]">
          <span className="flex items-center gap-1">
            <CalendarDays className="h-3 w-3" />
            <span>Daily · {previewData.updatedDate}</span>
          </span>
          <span className="flex items-center gap-1 font-semibold text-white">
            <span>Listen Now</span>
            <ExternalLink className="h-3 w-3 text-orange-400" />
          </span>
        </div>
      </div>
    );
  };

  return (
    <nav
      aria-label="DJSIMTONY Social Channels and App Shortcut"
      aria-hidden={hidden}
      className={`pointer-events-none fixed bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 px-2 transition-all duration-300 sm:bottom-5 sm:gap-2.5 sm:px-3 ${
        hidden ? 'translate-y-5 scale-95 opacity-0' : 'translate-y-0 scale-100 opacity-100'
      }`}
    >
      {SOCIAL_LINKS.map((item) => {
        const isOpen = hoveredChannel === item.id && !hidden;

        return (
          <div
            key={item.id}
            onMouseEnter={() => handleHoverEnter(item.id)}
            onMouseLeave={handleHoverLeave}
            className="relative flex shrink-0"
          >
            {/* Desktop Daily-Updated Hover Preview Popover */}
            {isOpen && (
              <div
                onMouseEnter={() => handleHoverEnter(item.id)}
                onMouseLeave={handleHoverLeave}
                className="pointer-events-auto absolute bottom-full left-1/2 z-40 mb-3 hidden w-[304px] -translate-x-1/2 rounded-2xl border border-white/25 p-3.5 text-white shadow-[0_20px_54px_rgba(236,72,153,0.38)] backdrop-blur-[4px] md:block"
                style={{
                  background:
                    'linear-gradient(145deg, rgba(44, 12, 34, 0.94) 0%, rgba(16, 10, 30, 0.96) 60%, rgba(12, 16, 36, 0.97) 100%)'
                }}
              >
                {renderDesktopPreviewCard(item.id)}
              </div>
            )}

            <a
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={hidden ? -1 : 0}
              title={`${item.label} (${item.handle})`}
              className={`stage-glass-surface flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[10px] font-semibold text-white transition duration-200 touch-manipulation hover:-translate-y-0.5 hover:text-white focus-visible:outline-2 focus-visible:outline-[#7dd3fc] sm:gap-2 sm:px-3.5 sm:py-2 sm:text-xs ${
                hidden ? 'pointer-events-none' : 'pointer-events-auto'
              } ${item.accentClass}`}
            >
              <span className={item.iconColorClass}>
                <SocialBrandIcon id={item.id} />
              </span>
              <span>{item.label}</span>
            </a>
          </div>
        );
      })}

      <button
        type="button"
        tabIndex={hidden ? -1 : 0}
        onClick={onOpenShortcutGuide}
        title="آموزش افزودن سایت به صفحه اصلی گوشی"
        aria-label="Add App Shortcut Guide"
        className={`stage-glass-surface flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[10px] font-bold text-white transition duration-200 touch-manipulation hover:-translate-y-0.5 hover:border-[#7dd3fc]/60 hover:shadow-[0_6px_22px_rgba(56,189,248,0.3)] focus-visible:outline-2 focus-visible:outline-[#7dd3fc] sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-xs ${
          hidden ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      >
        <Smartphone className="h-3.5 w-3.5 text-[#7dd3fc] sm:h-4 sm:w-4" />
        <span className="sm:hidden">App</span>
        <span className="hidden sm:inline">Add App</span>
      </button>
    </nav>
  );
};
