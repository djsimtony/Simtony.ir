import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Disc3,
  Download,
  ExternalLink,
  Music2,
  Send,
  UserRound,
  X
} from 'lucide-react';

interface TrackIdModalProps {
  open: boolean;
  onClose: () => void;
}

export const TrackIdModal: React.FC<TrackIdModalProps> = ({ open, onClose }) => {
  const [trackName, setTrackName] = useState('');
  const [senderName, setSenderName] = useState('');
  const [spotifyLink, setSpotifyLink] = useState('');
  const [beatportLink, setBeatportLink] = useState('');
  const [soundCloudLink, setSoundCloudLink] = useState('');
  const [downloadLink, setDownloadLink] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedTrack = trackName.trim();
    const trimmedSender = senderName.trim();
    if (trimmedTrack.length < 2) {
      setError('Please enter the Track Name.');
      return;
    }
    if (trimmedSender.length < 2) {
      setError('Please enter your Name and Last Name.');
      return;
    }
    if (
      !spotifyLink.trim() &&
      !beatportLink.trim() &&
      !soundCloudLink.trim() &&
      !downloadLink.trim()
    ) {
      setError(
        'Please include at least one link (Spotify, Beatport, SoundCloud, or Download).'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/track-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackName: trimmedTrack,
          senderName: trimmedSender,
          spotifyLink: spotifyLink.trim(),
          beatportLink: beatportLink.trim(),
          soundCloudLink: soundCloudLink.trim(),
          downloadLink: downloadLink.trim()
        })
      });
      const rawText = await res.text().catch(() => '');
      let data: { error?: string } | null = null;
      try {
        data = rawText ? (JSON.parse(rawText) as { error?: string }) : null;
      } catch {
        data = null;
      }

      if (!res.ok) {
        setError(
          data?.error ??
            `Could not submit your Track ID (HTTP ${res.status}). Please refresh the page and try again.`
        );
        return;
      }

      setSubmittedSuccess(true);
      setTrackName('');
      setSenderName('');
      setSpotifyLink('');
      setBeatportLink('');
      setSoundCloudLink('');
      setDownloadLink('');
    } catch {
      setError('Network error while sending Track ID. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmittedSuccess(false);
    setError(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Send Track ID to DJ SIMTONY"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-4"
    >
      <div
        className="liquid-glass relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl p-5 text-white shadow-[0_24px_80px_rgba(236,72,153,0.42)] sm:p-6"
        style={{
          background:
            'linear-gradient(145deg, rgba(48, 12, 36, 0.96) 0%, rgba(18, 9, 28, 0.98) 60%, rgba(16, 26, 48, 0.98) 100%)'
        }}
      >
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/15 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ec4899] to-[#38bdf8] shadow-[0_0_20px_rgba(236,72,153,0.5)]">
              <Disc3 className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="bg-gradient-to-r from-white via-[#fbcfe8] to-[#7dd3fc] bg-clip-text font-[family-name:var(--font-display)] text-lg font-extrabold tracking-wide text-transparent sm:text-xl">
                SEND TRACK ID
              </h2>
              <p className="text-[11px] font-medium text-[#7dd3fc]">
                Share your favorite track for future SUNLIGHT sets
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Track ID Form"
            className="liquid-glass-subtle flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-2xl text-white transition hover:border-white/40 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submittedSuccess ? (
          <div className="flex flex-col items-center py-6 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ec4899] to-[#38bdf8] shadow-[0_0_28px_rgba(56,189,248,0.5)]">
              <CheckCircle2 className="h-8 w-8 text-white" />
            </div>
            <h3 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
              Track ID Sent!
            </h3>
            <p className="mt-2 max-w-sm text-xs leading-relaxed text-white/85">
              Thank you for sharing your favorite track with DJ SIMTONY. Your submission
              has been delivered to the studio inbox.
            </p>
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleReset}
                className="liquid-glass-button cursor-pointer rounded-2xl px-4 py-2.5 text-xs font-bold text-white"
              >
                Send Another Track
              </button>
              <button
                type="button"
                onClick={onClose}
                className="liquid-glass-subtle cursor-pointer rounded-2xl px-4 py-2.5 text-xs font-bold text-white"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="glass-scroll flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1"
          >
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-400/50 bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-100"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#fbcfe8]">
                  <Music2 className="h-3.5 w-3.5 text-[#f472b6]" />
                  <span>Track Name *</span>
                </span>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={trackName}
                  onChange={(e) => setTrackName(e.target.value)}
                  placeholder="Artist - Track Title"
                  className="rounded-xl border border-white/20 bg-black/35 px-3 py-2 text-xs text-white placeholder-white/40 outline-none transition focus:border-[#7dd3fc] focus:bg-black/50"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#fbcfe8]">
                  <UserRound className="h-3.5 w-3.5 text-[#7dd3fc]" />
                  <span>Name and Last Name *</span>
                </span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Your Full Name"
                  className="rounded-xl border border-white/20 bg-black/35 px-3 py-2 text-xs text-white placeholder-white/40 outline-none transition focus:border-[#7dd3fc] focus:bg-black/50"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-white/90">
                  <ExternalLink className="h-3.5 w-3.5 text-[#f472b6]" />
                  <span>Spotify Link</span>
                </span>
                <input
                  type="text"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  maxLength={500}
                  value={spotifyLink}
                  onChange={(e) => setSpotifyLink(e.target.value)}
                  placeholder="https://open.spotify.com/track/..."
                  className="rounded-xl border border-white/20 bg-black/35 px-3 py-2 text-xs text-white placeholder-white/40 outline-none transition focus:border-[#7dd3fc] focus:bg-black/50"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-white/90">
                  <Disc3 className="h-3.5 w-3.5 text-[#7dd3fc]" />
                  <span>Beatport Link</span>
                </span>
                <input
                  type="text"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  maxLength={500}
                  value={beatportLink}
                  onChange={(e) => setBeatportLink(e.target.value)}
                  placeholder="https://www.beatport.com/track/..."
                  className="rounded-xl border border-white/20 bg-black/35 px-3 py-2 text-xs text-white placeholder-white/40 outline-none transition focus:border-[#7dd3fc] focus:bg-black/50"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-white/90">
                  <Cloud className="h-3.5 w-3.5 text-[#fbbf24]" />
                  <span>SoundCloud Link</span>
                </span>
                <input
                  type="text"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  maxLength={500}
                  value={soundCloudLink}
                  onChange={(e) => setSoundCloudLink(e.target.value)}
                  placeholder="https://soundcloud.com/..."
                  className="rounded-xl border border-white/20 bg-black/35 px-3 py-2 text-xs text-white placeholder-white/40 outline-none transition focus:border-[#7dd3fc] focus:bg-black/50"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-white/90">
                  <Download className="h-3.5 w-3.5 text-[#7dd3fc]" />
                  <span>Download Link</span>
                </span>
                <input
                  type="text"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  maxLength={500}
                  value={downloadLink}
                  onChange={(e) => setDownloadLink(e.target.value)}
                  placeholder="https://..."
                  className="rounded-xl border border-white/20 bg-black/35 px-3 py-2 text-xs text-white placeholder-white/40 outline-none transition focus:border-[#7dd3fc] focus:bg-black/50"
                />
              </label>
            </div>

            <p className="text-[10.5px] font-medium text-white/65">
              Include at least one platform or download link so DJ SIMTONY can check out
              your track.
            </p>

            <div className="mt-1 flex items-center justify-end gap-2.5 border-t border-white/15 pt-3">
              <button
                type="button"
                onClick={onClose}
                className="liquid-glass-subtle cursor-pointer rounded-2xl px-4 py-2.5 text-xs font-bold text-white transition hover:border-white/40"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="liquid-glass-button flex cursor-pointer items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-bold text-white disabled:cursor-wait disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5 text-[#7dd3fc]" />
                <span>{submitting ? 'Sending...' : 'Send Track ID'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
