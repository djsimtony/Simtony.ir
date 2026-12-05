import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  Globe,
  ListMusic,
  Maximize2,
  Pause,
  Play,
  Share2
} from 'lucide-react';
import { MIX_META } from '../../data/episodes';
import type { Episode } from '../../types/mix';

interface SetmixDedicatedPageProps {
  episode: Episode;
  isPlaying: boolean;
  isActiveEpisode: boolean;
  currentTime: number;
  duration: number;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onOpenArtwork: () => void;
  onBackToStage: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const SetmixDedicatedPage: React.FC<SetmixDedicatedPageProps> = ({
  episode,
  isPlaying,
  isActiveEpisode,
  currentTime,
  duration,
  onTogglePlay,
  onSeek,
  onOpenArtwork,
  onBackToStage
}) => {
  const [lang, setLang] = useState<'en' | 'fa'>('en');
  const [copied, setCopied] = useState(false);

  const isPersian = lang === 'fa' && Boolean(episode.descriptionFa?.length);
  const paragraphs = isPersian
    ? (episode.descriptionFa ?? [])
    : (episode.descriptionEn ?? [episode.subtitle]);
  const hashtags = isPersian ? episode.hashtagsFa : episode.hashtagsEn;

  const safeDuration = duration > 0 ? duration : 24;
  const activeTime = isActiveEpisode ? currentTime : 0;
  const progressPct = Math.min(100, (activeTime / safeDuration) * 100);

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
      // Ignore clipboard error
    }
  };

  return (
    <section
      aria-label={`${episode.title} Dedicated Setmix Page`}
      className="fixed inset-0 z-40 overflow-y-auto bg-black/50 px-3 pb-20 pt-16 backdrop-blur-[2px] sm:px-6 sm:pb-24 sm:pt-20"
    >
      <div
        className="liquid-glass mx-auto flex w-full max-w-4xl flex-col gap-5 rounded-3xl p-4 text-white shadow-[0_24px_80px_rgba(236,72,153,0.34)] sm:p-7"
        style={{
          background:
            'linear-gradient(145deg, rgba(44, 12, 34, 0.94) 0%, rgba(18, 10, 30, 0.96) 55%, rgba(12, 16, 36, 0.97) 100%)'
        }}
      >
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/15 pb-4">
          <button
            type="button"
            onClick={onBackToStage}
            className="liquid-glass-subtle flex h-9 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold text-white transition touch-manipulation hover:border-[#7dd3fc]/60 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
          >
            <ArrowLeft className="h-4 w-4 text-[#7dd3fc]" />
            <span>Back to 3D Stage</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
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
                  <span>Share Link</span>
                </>
              )}
            </button>

            {episode.released && episode.audioSrc && (
              <a
                href={episode.audioSrc}
                download={episode.downloadFilename ?? 'SUNLIGHT-EP-01.mp3'}
                target="_blank"
                rel="noopener noreferrer"
                className="liquid-glass-button flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold text-white touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
              >
                <Download className="h-3.5 w-3.5 text-[#7dd3fc]" />
                <span>Download MP3</span>
              </a>
            )}
          </div>
        </div>

        {/* Hero Artwork + Audio Controls */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onOpenArtwork}
            title="Tap to enlarge cover artwork"
            aria-label="Enlarge Setmix Artwork"
            className="group relative h-44 w-44 shrink-0 self-center cursor-pointer overflow-hidden rounded-3xl border border-white/25 shadow-[0_14px_40px_rgba(0,0,0,0.6)] transition touch-manipulation hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-[#7dd3fc] sm:h-48 sm:w-48 sm:self-start"
          >
            <img
              src={MIX_META.coverSrc}
              alt={`${episode.title} — ${MIX_META.artist}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <span className="pointer-events-none absolute bottom-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-xl bg-black/60 text-white opacity-85 transition group-hover:opacity-100">
              <Maximize2 className="h-3.5 w-3.5" />
            </span>
          </button>

          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div>
              <div className="text-[11px] font-bold tracking-[0.2em] text-[#f472b6]">
                SETMIX · EP {episode.partNumber} · {episode.durationLabel} · {episode.releaseDate}
              </div>
              <h1 className="mt-1 bg-gradient-to-r from-white via-[#fbcfe8] to-[#7dd3fc] bg-clip-text font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-wide text-transparent sm:text-3xl">
                {episode.title}
              </h1>
              <p className="mt-0.5 text-sm font-bold tracking-[0.2em] text-[#7dd3fc]">
                {MIX_META.artist} · {episode.subtitle}
              </p>
            </div>

            {/* Inline Audio Bar */}
            <div className="liquid-glass-subtle flex flex-col gap-2.5 rounded-2xl p-3.5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="liquid-glass-button flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-4 text-xs font-bold text-white touch-manipulation focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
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

                <div className="flex flex-1 flex-col">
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
                      value={Math.min(activeTime, safeDuration)}
                      onChange={(e) => onSeek(parseFloat(e.target.value))}
                      aria-label="Seek Setmix Position"
                      className="glass-range relative z-10 w-full touch-pan-x"
                    />
                  </div>
                  <div className="flex justify-between font-mono text-[11px] tabular-nums text-white">
                    <span>{formatTime(activeTime)}</span>
                    <span>
                      {duration > 0 ? formatTime(duration) : episode.durationLabel}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bilingual Setmix Story */}
        <article
          dir={isPersian ? 'rtl' : 'ltr'}
          style={
            isPersian
              ? { fontFamily: '"Vazirmatn", "Plus Jakarta Sans", system-ui, sans-serif' }
              : undefined
          }
          className={`space-y-3 rounded-2xl border border-white/15 bg-white/[0.04] p-4 text-white sm:p-5 ${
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
        </article>

        {/* Full Tracklist */}
        {episode.tracklist && episode.tracklist.length > 0 && (
          <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between text-xs font-bold tracking-[0.14em] text-white">
              <span className="flex items-center gap-2">
                <ListMusic className="h-4 w-4 text-[#f472b6]" />
                <span>PLAY LIST</span>
              </span>
              <span className="text-[#7dd3fc]">{episode.tracklist.length} Tracks</span>
            </div>
            <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {episode.tracklist.map((track, idx) => (
                <li
                  key={idx}
                  className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white"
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
    </section>
  );
};
