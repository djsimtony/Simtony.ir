import React, { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  Globe,
  ListMusic,
  Pause,
  Play,
  Share2,
  X
} from 'lucide-react';
import { MIX_META } from '../../data/episodes';
import type { Episode } from '../../types/mix';

interface SetmixDetailsModalProps {
  open: boolean;
  episode: Episode;
  isPlaying: boolean;
  isActiveEpisode: boolean;
  onTogglePlay: () => void;
  onOpenDedicatedPage: (episode: Episode) => void;
  onClose: () => void;
}

export const SetmixDetailsModal: React.FC<SetmixDetailsModalProps> = ({
  open,
  episode,
  isPlaying,
  isActiveEpisode,
  onTogglePlay,
  onOpenDedicatedPage,
  onClose
}) => {
  const [lang, setLang] = useState<'en' | 'fa'>('en');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isPersian = lang === 'fa' && Boolean(episode.descriptionFa?.length);
  const paragraphs = isPersian
    ? (episode.descriptionFa ?? [])
    : (episode.descriptionEn ?? [episode.subtitle]);
  const hashtags = isPersian ? episode.hashtagsFa : episode.hashtagsEn;

  const setmixPath = `/setmix/${episode.slug}`;
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${setmixPath}`
      : setmixPath;

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${episode.title} Details`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px] sm:p-5"
    >
      <div
        className="liquid-glass relative flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl p-4 text-white shadow-[0_24px_80px_rgba(236,72,153,0.38)] sm:p-6"
        style={{
          background:
            'linear-gradient(145deg, rgba(46, 12, 36, 0.96) 0%, rgba(18, 10, 30, 0.98) 55%, rgba(12, 16, 36, 0.98) 100%)'
        }}
      >
        {/* Top Hero Row */}
        <div className="mb-4 flex flex-col gap-3 border-b border-white/15 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            <img
              src={MIX_META.coverSrc}
              alt={episode.title}
              referrerPolicy="no-referrer"
              className="h-16 w-16 shrink-0 rounded-2xl border border-white/25 object-cover shadow-lg sm:h-20 sm:w-20"
            />
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold tracking-[0.18em] text-[#f472b6]">
                SETMIX EP {episode.partNumber} · {episode.durationLabel}
              </div>
              <h2 className="mt-0.5 truncate bg-gradient-to-r from-white via-[#fbcfe8] to-[#7dd3fc] bg-clip-text font-[family-name:var(--font-display)] text-lg font-extrabold tracking-wide text-transparent sm:text-xl">
                {episode.title}
              </h2>
              <p className="truncate text-xs font-bold tracking-[0.18em] text-[#7dd3fc]">
                {MIX_META.artist} · {episode.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
            {episode.descriptionFa && episode.descriptionFa.length > 0 && (
              <button
                type="button"
                onClick={() => setLang((prev) => (prev === 'en' ? 'fa' : 'en'))}
                className="liquid-glass-button flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-bold text-white touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
              >
                <Globe className="h-3.5 w-3.5 text-[#7dd3fc]" />
                <span>{isPersian ? 'English' : 'فارسی'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Setmix Details"
              className="liquid-glass-subtle flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-white transition touch-manipulation hover:border-white/45 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Details + Tracklist */}
        <div className="glass-scroll min-h-0 flex-1 space-y-4 overflow-y-auto pr-1.5 touch-pan-y">
          <div
            dir={isPersian ? 'rtl' : 'ltr'}
            style={
              isPersian
                ? { fontFamily: '"Vazirmatn", "Plus Jakarta Sans", system-ui, sans-serif' }
                : undefined
            }
            className={`space-y-3 text-white ${
              isPersian
                ? 'text-right text-sm leading-7 sm:text-[15px] sm:leading-8'
                : 'text-left text-sm leading-relaxed sm:text-[15px]'
            }`}
          >
            {paragraphs.map((p, idx) => (
              <p key={idx} className="font-normal text-white">
                {p}
              </p>
            ))}

            {hashtags && (
              <p className="pt-1 font-mono text-xs font-semibold tracking-wide text-[#7dd3fc]">
                {hashtags}
              </p>
            )}
          </div>

          {/* Embedded Episode Tracklist */}
          {episode.tracklist && episode.tracklist.length > 0 && (
            <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-3.5">
              <div className="mb-2.5 flex items-center justify-between text-xs font-bold tracking-[0.12em] text-white">
                <span className="flex items-center gap-1.5">
                  <ListMusic className="h-4 w-4 text-[#f472b6]" />
                  <span>PLAY LIST</span>
                </span>
                <span className="text-[#7dd3fc]">{episode.tracklist.length} Tracks</span>
              </div>
              <ol className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {episode.tracklist.map((track, idx) => (
                  <li
                    key={idx}
                    className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs text-white"
                  >
                    <span className="w-5 shrink-0 font-mono text-[10px] font-bold tabular-nums text-[#7dd3fc]">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="truncate font-medium">{track}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        {/* Bottom Actions: Play/Pause + Copy Link + Dedicated SEO Setmix Page */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="liquid-glass-button flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-4 text-xs font-bold text-white touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
          >
            {isActiveEpisode && isPlaying ? (
              <>
                <Pause className="h-4 w-4 fill-current" />
                <span>Pause Setmix</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>Play Setmix</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyShare()}
              className="liquid-glass-subtle flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-semibold text-white transition touch-manipulation hover:border-white/40 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#7dd3fc]" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 text-[#f472b6]" />
                  <span>Copy Link</span>
                </>
              )}
            </button>

            <a
              href={setmixPath}
              onClick={(e) => {
                e.preventDefault();
                onOpenDedicatedPage(episode);
              }}
              className="liquid-glass-subtle flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-semibold text-[#7dd3fc] transition touch-manipulation hover:border-[#7dd3fc]/60 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
            >
              <span>Setmix Page</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
