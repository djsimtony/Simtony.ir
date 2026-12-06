import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  CheckCircle2,
  Cloud,
  Disc3,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  X
} from 'lucide-react';
import { auth, googleProvider } from '../../firebase';
import {
  deleteTrackRequestForAdmin,
  extractFriendlyFirestoreError,
  listTrackRequestsForAdmin,
  updateTrackRequestStatusForAdmin
} from '../../services/trackRequests';
import type { TrackRequestItem, TrackRequestStatus } from '../../types/mix';

interface AdminPanelModalProps {
  open: boolean;
  onClose: () => void;
}

const STUDIO_ADMIN_EMAIL = 'simtonybeik@gmail.com';

// Salted SHA-256 digests used only as offline/static UI-gate fallback when /api/admin/login is absent;
// actual database authorization is strictly enforced by Firebase Google Auth + Firestore Security Rules.
const CLIENT_GATE_DIGESTS = {
  user: 'e2ed5c4d3b4b111fe41d0e0f0d965d1117902766b74921c93cac539ac08b0040',
  pass1: '75a5e10d125331e3adf0dfec9325a35a0285105e5cfee7722280898b65cd22fb',
  pass2: '1d157e56d2b29d19b2a6ccde8a12f723c43b411eb994259325ee6d60584d4ad5'
} as const;

async function sha256Hex(value: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return '';
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function verifyStaticFallbackGate(
  username: string,
  password1: string,
  password2: string
): Promise<boolean> {
  const [uHex, p1Hex, p2Hex] = await Promise.all([
    sha256Hex(`simtony-u-v1:${username.toUpperCase()}`),
    sha256Hex(`simtony-p1-v1:${password1}`),
    sha256Hex(`simtony-p2-v1:${password2}`)
  ]);
  return (
    uHex === CLIENT_GATE_DIGESTS.user &&
    p1Hex === CLIENT_GATE_DIGESTS.pass1 &&
    p2Hex === CLIENT_GATE_DIGESTS.pass2
  );
}

function isSafeHttpUrl(raw: string): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function formatDateTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'Recent';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tehran',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(ts));
}

function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({ open, onClose }) => {
  const [gateUnlocked, setGateUnlocked] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(() => auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [signingInGoogle, setSigningInGoogle] = useState(false);

  const [username, setUsername] = useState('');
  const [password1, setPassword1] = useState('');
  const [password2, setPassword2] = useState('');
  const [showPass1, setShowPass1] = useState(false);
  const [showPass2, setShowPass2] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [items, setItems] = useState<TrackRequestItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TrackRequestStatus>('all');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const isGoogleAuthorized = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === STUDIO_ADMIN_EMAIL
  );

  const fetchTracks = useCallback(async () => {
    if (!gateUnlocked || !authReady || !isGoogleAuthorized) return;
    setLoadingList(true);
    setListError(null);
    try {
      const list = await listTrackRequestsForAdmin();
      setItems(list);
    } catch (err) {
      setListError(
        extractFriendlyFirestoreError(err, 'Could not load submitted Track IDs.')
      );
    } finally {
      setLoadingList(false);
    }
  }, [authReady, gateUnlocked, isGoogleAuthorized]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open && gateUnlocked && authReady && isGoogleAuthorized) {
      void fetchTracks();
    }
  }, [open, gateUnlocked, authReady, isGoogleAuthorized, fetchTracks]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.trackName.toLowerCase().includes(q) ||
        item.senderName.toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery, statusFilter]);

  if (!open) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);

    const cleanUser = username.trim();
    const cleanPass1 = normalizeDigits(password1.trim());
    const cleanPass2 = password2.trim();

    try {
      let verified = false;

      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: cleanUser,
            password1: cleanPass1,
            password2: cleanPass2
          })
        });

        const rawText = await res.text().catch(() => '');
        let data: { token?: string; error?: string } | null = null;
        try {
          data = rawText ? (JSON.parse(rawText) as { token?: string; error?: string }) : null;
        } catch {
          data = null;
        }

        if (res.ok && data?.token) {
          verified = true;
        } else if (res.status === 404 || !data) {
          // Static hosting (Shared App URL) without Node API: verify salted digests
          verified = await verifyStaticFallbackGate(cleanUser, cleanPass1, cleanPass2);
          if (!verified) {
            setLoginError('Invalid username or passwords.');
            return;
          }
        } else {
          setLoginError(data?.error ?? 'Invalid username or passwords.');
          return;
        }
      } catch {
        verified = await verifyStaticFallbackGate(cleanUser, cleanPass1, cleanPass2);
        if (!verified) {
          setLoginError('Invalid username or passwords.');
          return;
        }
      }

      if (!verified) {
        setLoginError('Authentication failed.');
        return;
      }

      setGateUnlocked(true);
      setPassword1('');
      setPassword2('');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleAuthorize = async () => {
    setListError(null);
    setSigningInGoogle(true);
    try {
      if (firebaseUser && !isGoogleAuthorized) {
        await signOut(auth);
      }
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google authorization was cancelled.';
      setListError(msg);
    } finally {
      setSigningInGoogle(false);
    }
  };

  const handleStatusChange = async (id: string, status: TrackRequestStatus) => {
    if (!isGoogleAuthorized) return;
    try {
      await updateTrackRequestStatusForAdmin(id, status);
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status } : item))
      );
    } catch (err) {
      setListError(
        extractFriendlyFirestoreError(err, 'Could not update track status.')
      );
    }
  };

  const handleDelete = async (id: string) => {
    if (!isGoogleAuthorized) return;
    try {
      await deleteTrackRequestForAdmin(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setListError(
        extractFriendlyFirestoreError(err, 'Could not delete track request.')
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="DJ SIMTONY Studio Admin Panel"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
    >
      <div
        className={`liquid-glass relative flex flex-col overflow-hidden rounded-3xl p-6 text-white shadow-[0_24px_90px_rgba(236,72,153,0.45)] ${
          gateUnlocked ? 'max-h-[88dvh] w-full max-w-4xl' : 'w-full max-w-md'
        }`}
        style={{
          background:
            'linear-gradient(145deg, rgba(44, 10, 34, 0.97) 0%, rgba(15, 8, 25, 0.99) 55%, rgba(14, 24, 46, 0.98) 100%)'
        }}
      >
        {/* Header */}
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-white/15 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ec4899] to-[#38bdf8] shadow-[0_0_20px_rgba(236,72,153,0.5)]">
              <ShieldCheck className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="bg-gradient-to-r from-white via-[#fbcfe8] to-[#7dd3fc] bg-clip-text font-[family-name:var(--font-display)] text-lg font-extrabold tracking-wide text-transparent">
                {gateUnlocked ? 'TRACK ID STUDIO INBOX' : 'STUDIO ADMIN ACCESS'}
              </h2>
              <p className="text-[11px] font-medium text-[#7dd3fc]">
                {gateUnlocked
                  ? isGoogleAuthorized
                    ? `${items.length} submitted Track IDs`
                    : 'Cloud Firestore Verification'
                  : 'Desktop Console · 3-Factor Authentication'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {gateUnlocked && (
              <>
                {isGoogleAuthorized && (
                  <button
                    type="button"
                    onClick={() => void fetchTracks()}
                    disabled={loadingList}
                    title="Refresh Track IDs"
                    className="liquid-glass-subtle flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-white transition hover:border-[#7dd3fc]/60 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 text-[#7dd3fc] ${
                        loadingList ? 'animate-spin' : ''
                      }`}
                    />
                    <span>Refresh</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setGateUnlocked(false);
                    setItems([]);
                    setListError(null);
                  }}
                  title="Lock Studio Inbox"
                  className="liquid-glass-subtle flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-rose-200 transition hover:border-rose-400/60"
                >
                  <LogOut className="h-3.5 w-3.5 text-rose-400" />
                  <span>Logout</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Panel"
              className="liquid-glass-subtle flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-2xl text-white transition hover:border-white/40 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!gateUnlocked ? (
          /* 3-Factor Login Form */
          <form onSubmit={handleLogin} className="flex flex-col gap-3.5">
            {loginError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-400/50 bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-100"
              >
                {loginError}
              </div>
            )}

            <label className="flex flex-col gap-1">
              <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#fbcfe8]">
                <UserRound className="h-3.5 w-3.5 text-[#7dd3fc]" />
                <span>Username</span>
              </span>
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                className="rounded-xl border border-white/20 bg-black/40 px-3.5 py-2.5 text-xs text-white placeholder-white/40 outline-none transition focus:border-[#7dd3fc]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#fbcfe8]">
                <Lock className="h-3.5 w-3.5 text-[#f472b6]" />
                <span>Password 1</span>
              </span>
              <div className="relative">
                <input
                  type={showPass1 ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password1}
                  onChange={(e) => setPassword1(e.target.value)}
                  placeholder="Enter primary password"
                  className="w-full rounded-xl border border-white/20 bg-black/40 py-2.5 pl-3.5 pr-10 text-xs text-white placeholder-white/40 outline-none transition focus:border-[#7dd3fc]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass1((p) => !p)}
                  aria-label={showPass1 ? 'Hide Password 1' : 'Show Password 1'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-white/60 hover:text-white"
                >
                  {showPass1 ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <label className="flex flex-col gap-1">
              <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#fbcfe8]">
                <KeyRound className="h-3.5 w-3.5 text-[#fbbf24]" />
                <span>Password 2</span>
              </span>
              <div className="relative">
                <input
                  type={showPass2 ? 'text' : 'password'}
                  required
                  autoComplete="off"
                  value={password2}
                  onChange={(e) => setPassword2(e.target.value)}
                  placeholder="Enter secondary password"
                  className="w-full rounded-xl border border-white/20 bg-black/40 py-2.5 pl-3.5 pr-10 text-xs text-white placeholder-white/40 outline-none transition focus:border-[#7dd3fc]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass2((p) => !p)}
                  aria-label={showPass2 ? 'Hide Password 2' : 'Show Password 2'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-white/60 hover:text-white"
                >
                  {showPass2 ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="liquid-glass-button mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-bold tracking-wider text-white disabled:cursor-wait disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4 text-[#7dd3fc]" />
              <span>{isLoggingIn ? 'Verifying...' : 'Unlock Studio Inbox'}</span>
            </button>
          </form>
        ) : !isGoogleAuthorized ? (
          /* Cloud Firestore Admin Google Authorization Step */
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ec4899] to-[#38bdf8] shadow-[0_0_28px_rgba(56,189,248,0.45)]">
              <ShieldCheck className="h-7 w-7 text-white" />
            </div>
            <h3 className="font-[family-name:var(--font-display)] text-lg font-extrabold text-white">
              Authorize Studio Google Account
            </h3>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-white/75">
              {firebaseUser && !isGoogleAuthorized
                ? `Signed in as ${firebaseUser.email ?? 'another account'}. Please switch to ${STUDIO_ADMIN_EMAIL} to read and manage submitted Track IDs.`
                : `Sign in once with ${STUDIO_ADMIN_EMAIL} so Cloud Firestore grants secure admin access to the Track ID inbox.`}
            </p>
            {listError && (
              <div className="mt-3 max-w-md rounded-xl border border-rose-400/50 bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-100">
                {listError}
              </div>
            )}
            <button
              type="button"
              onClick={() => void handleGoogleAuthorize()}
              disabled={signingInGoogle}
              className="liquid-glass-button mt-4 flex cursor-pointer items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-bold text-white disabled:cursor-wait disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4 text-[#7dd3fc]" />
              <span>
                {signingInGoogle
                  ? 'Connecting...'
                  : firebaseUser && !isGoogleAuthorized
                    ? 'Switch Google Account'
                    : 'Sign in with Google'}
              </span>
            </button>
          </div>
        ) : (
          /* Authenticated Track IDs Dashboard */
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/50" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by track name or sender..."
                  className="w-full rounded-xl border border-white/20 bg-black/35 py-2 pl-9 pr-3 text-xs text-white placeholder-white/45 outline-none focus:border-[#7dd3fc]"
                />
              </div>

              <div className="liquid-glass-subtle flex items-center gap-1 rounded-xl p-1 text-[11px]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'new', label: 'New' },
                    { id: 'reviewed', label: 'Reviewed' },
                    { id: 'in_crate', label: 'In Crate' }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 font-bold transition ${
                      statusFilter === tab.id
                        ? 'bg-gradient-to-r from-[#ec4899] to-[#38bdf8] text-white'
                        : 'text-white/80 hover:bg-white/10'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {listError && (
              <div className="rounded-xl border border-rose-400/50 bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-100">
                {listError}
              </div>
            )}

            <div className="glass-scroll flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-1">
              {filteredItems.length === 0 ? (
                <div className="liquid-glass-subtle flex flex-col items-center justify-center rounded-2xl py-12 text-center">
                  <Disc3 className="mb-2 h-8 w-8 text-[#7dd3fc]/70" />
                  <p className="text-sm font-bold text-white">
                    {items.length === 0
                      ? 'No Track IDs submitted yet'
                      : 'No matching Track IDs'}
                  </p>
                  <p className="mt-1 text-xs text-white/65">
                    Visitor submissions from the Track ID menu appear here automatically.
                  </p>
                </div>
              ) : (
                filteredItems.map((item) => (
                  <div
                    key={item.id}
                    className="liquid-glass-subtle flex flex-col gap-2.5 rounded-2xl p-3.5 transition hover:border-white/30"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate font-[family-name:var(--font-display)] text-sm font-extrabold text-white">
                            {item.trackName}
                          </h3>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                              item.status === 'in_crate'
                                ? 'bg-[#38bdf8]/25 text-[#7dd3fc]'
                                : item.status === 'reviewed'
                                  ? 'bg-[#ec4899]/25 text-[#fbcfe8]'
                                  : 'bg-amber-400/25 text-amber-200'
                            }`}
                          >
                            {item.status === 'in_crate'
                              ? 'In Crate'
                              : item.status === 'reviewed'
                                ? 'Reviewed'
                                : 'New'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] font-medium text-white/75">
                          From <span className="font-bold text-[#fbcfe8]">{item.senderName}</span> ·{' '}
                          <span className="tabular-nums text-white/60">
                            {formatDateTime(item.createdAt)}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void handleStatusChange(
                              item.id,
                              item.status === 'in_crate' ? 'reviewed' : 'in_crate'
                            )
                          }
                          title="Mark as In Crate / Reviewed"
                          className="liquid-glass-subtle flex h-8 cursor-pointer items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold text-[#7dd3fc] transition hover:border-[#7dd3fc]/60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>
                            {item.status === 'in_crate' ? 'In Crate' : 'Add to Crate'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleDelete(item.id)}
                          aria-label={`Delete ${item.trackName}`}
                          title="Delete submission"
                          className="liquid-glass-subtle flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-rose-300 transition hover:border-rose-400/60 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isSafeHttpUrl(item.spotifyLink) && (
                        <a
                          href={item.spotifyLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#f472b6]/40 bg-[#ec4899]/15 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#ec4899]/30"
                        >
                          <ExternalLink className="h-3 w-3 text-[#f472b6]" />
                          <span>Spotify</span>
                        </a>
                      )}
                      {isSafeHttpUrl(item.beatportLink) && (
                        <a
                          href={item.beatportLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#38bdf8]/30"
                        >
                          <Disc3 className="h-3 w-3 text-[#7dd3fc]" />
                          <span>Beatport</span>
                        </a>
                      )}
                      {isSafeHttpUrl(item.soundCloudLink) && (
                        <a
                          href={item.soundCloudLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-amber-500/30"
                        >
                          <Cloud className="h-3 w-3 text-amber-300" />
                          <span>SoundCloud</span>
                        </a>
                      )}
                      {isSafeHttpUrl(item.downloadLink) && (
                        <a
                          href={item.downloadLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-white/20"
                        >
                          <Download className="h-3 w-3 text-[#7dd3fc]" />
                          <span>Download</span>
                        </a>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
