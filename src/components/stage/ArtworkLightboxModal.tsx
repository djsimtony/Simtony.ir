import React, { useEffect, useState } from 'react';
import { Sun, X } from 'lucide-react';
import { MIX_META } from '../../data/episodes';
import type { Episode } from '../../types/mix';

interface ArtworkLightboxModalProps {
  open: boolean;
  episode: Episode;
  onClose: () => void;
}

export const ArtworkLightboxModal: React.FC<ArtworkLightboxModalProps> = ({
  open,
  episode,
  onClose
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${episode.title} Artwork`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
    >
      <div className="liquid-glass relative flex w-full max-w-[440px] flex-col items-center rounded-3xl p-4 text-white shadow-[0_24px_80px_rgba(236,72,153,0.4)] sm:p-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Artwork"
          className="liquid-glass-subtle absolute right-3.5 top-3.5 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-white transition touch-manipulation hover:border-white/45 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-white/25 shadow-[0_14px_40px_rgba(0,0,0,0.65)]">
          {!imgError ? (
            <img
              src={MIX_META.coverSrc}
              alt={`${episode.title} — ${MIX_META.artist} Cover Artwork`}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center p-6 text-center"
              style={{
                background:
                  'linear-gradient(135deg, #500724 0%, #ec4899 52%, #38bdf8 100%)'
              }}
            >
              <Sun className="mb-3 h-16 w-16 text-[#7dd3fc]" />
              <span className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-[0.2em] text-white">
                {episode.title}
              </span>
            </div>
          )}
        </div>

        <div className="mt-4 w-full text-center">
          <h2 className="bg-gradient-to-r from-white via-[#fbcfe8] to-[#7dd3fc] bg-clip-text font-[family-name:var(--font-display)] text-lg font-extrabold tracking-wide text-transparent">
            {episode.title}
          </h2>
          <p className="mt-0.5 text-xs font-bold tracking-[0.2em] text-[#7dd3fc]">
            {MIX_META.artist}
          </p>
        </div>
      </div>
    </div>
  );
};
