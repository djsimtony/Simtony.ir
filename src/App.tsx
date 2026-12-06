import React, { useCallback, useEffect, useRef, useState } from 'react';
import { UserRound } from 'lucide-react';
import { EPISODES, MIX_META, getEpisodeBySlug } from './data/episodes';
import type { Episode, MediaMode, YouTubeVideoItem } from './types/mix';
import { useAudioReactive } from './hooks/useAudioReactive';
import { useDeviceGyroscope } from './hooks/useDeviceGyroscope';
import { useIsPortrait } from './hooks/useIsPortrait';
import { AmbientGlow } from './components/stage/AmbientGlow';
import { SeasonalPrecipitation } from './components/stage/SeasonalPrecipitation';
import { PhoneScene } from './components/stage/PhoneScene';
import { SocialDock } from './components/stage/SocialDock';
import { AboutModal } from './components/stage/AboutModal';
import { ArtworkLightboxModal } from './components/stage/ArtworkLightboxModal';
import { SetmixDetailsModal } from './components/stage/SetmixDetailsModal';
import { SetmixDedicatedPage } from './components/stage/SetmixDedicatedPage';
import { TehranClockBadge } from './components/stage/TehranClockBadge';
import { ShortcutGuideModal } from './components/stage/ShortcutGuideModal';
import { TrackIdModal } from './components/stage/TrackIdModal';
import { AdminPanelModal } from './components/stage/AdminPanelModal';
import { LogoBootScreen } from './components/player/LogoBootScreen';
import { MusicPlayerUI } from './components/player/MusicPlayerUI';
import { VideoPlayerUI } from './components/player/VideoPlayerUI';
import {
  fetchDjsimtonyVideos,
  INITIAL_YOUTUBE_VIDEOS
} from './services/youtubeFeed';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const VIDEO_REFRESH_INTERVAL_MS = 180_000;

function matchEpisodeFromLocation(): Episode | undefined {
  if (typeof window === 'undefined') return undefined;
  const match = window.location.pathname.match(/^\/(?:setmix|podcast)\/([^/]+)\/?$/i);
  if (!match) return undefined;
  return getEpisodeBySlug(decodeURIComponent(match[1]));
}

export function App() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const initialSetmix = matchEpisodeFromLocation();

  const [showEntryLauncher, setShowEntryLauncher] = useState(!initialSetmix);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isShortcutOpen, setIsShortcutOpen] = useState(false);
  const [isTrackIdOpen, setIsTrackIdOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isArtworkOpen, setIsArtworkOpen] = useState(false);
  const [detailsEpisode, setDetailsEpisode] = useState<Episode | null>(null);
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [canPromptInstall, setCanPromptInstall] = useState(false);
  const [dedicatedEpisode, setDedicatedEpisode] = useState<Episode | null>(
    initialSetmix ?? null
  );
  const [mediaMode, setMediaMode] = useState<MediaMode>('music');
  const [activeEpisode, setActiveEpisode] = useState<Episode>(
    initialSetmix ?? EPISODES[0]
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [isReactiveEnabled, setIsReactiveEnabled] = useState(false);
  const [useDirectAudioFallback, setUseDirectAudioFallback] = useState(false);
  const [audioMissingFallback, setAudioMissingFallback] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [hardwareHud, setHardwareHud] = useState<{
    label: string;
    muted: boolean;
    volume: number;
  } | null>(null);
  const hudTimerRef = useRef<number | null>(null);

  const isPortrait = useIsPortrait();
  const [isCoarseTouchOnly, setIsCoarseTouchOnly] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(hover: none) and (pointer: coarse)');
    const sync = () => setIsCoarseTouchOnly(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const isDesktopClient = !isPortrait || !isCoarseTouchOnly;

  const { gyroRef, requestGyroPermission } = useDeviceGyroscope(
    isPortrait && isReactiveEnabled
  );

  const [youtubeVideos, setYoutubeVideos] = useState<YouTubeVideoItem[]>(
    INITIAL_YOUTUBE_VIDEOS
  );
  const [activeVideo, setActiveVideo] = useState<YouTubeVideoItem>(
    INITIAL_YOUTUBE_VIDEOS[0]
  );
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const videoClockAnchorRef = useRef<{
    ytSeconds: number;
    perfMs: number;
    playing: boolean;
  }>({ ytSeconds: 0, perfMs: 0, playing: false });
  const videoCommandRef = useRef<
    ((cmd: 'play' | 'pause' | 'seek', arg?: number) => void) | null
  >(null);

  const reportVideoProgress = useCallback((seconds: number, playing?: boolean) => {
    const prev = videoClockAnchorRef.current;
    videoClockAnchorRef.current = {
      ytSeconds: Math.max(0, seconds),
      perfMs: performance.now(),
      playing: playing !== undefined ? playing : prev.playing
    };
  }, []);

  const getLiveVideoSeconds = useCallback(() => {
    const anchor = videoClockAnchorRef.current;
    if (!anchor.playing || anchor.perfMs <= 0) {
      return anchor.ytSeconds;
    }
    const elapsed = Math.max(0, (performance.now() - anchor.perfMs) / 1000);
    return anchor.ytSeconds + elapsed;
  }, []);

  const handleVideoPlayingChange = useCallback(
    (playing: boolean) => {
      const liveNow = getLiveVideoSeconds();
      videoClockAnchorRef.current = {
        ytSeconds: liveNow,
        perfMs: playing ? performance.now() : 0,
        playing
      };
      setIsVideoPlaying(playing);
    },
    [getLiveVideoSeconds]
  );
  const [isSyncingVideos, setIsSyncingVideos] = useState(false);
  const [videoSyncError, setVideoSyncError] = useState<string | null>(null);

  const { metricsRef, isLiveAudio, ensureAudioGraph } = useAudioReactive({
    audioRef,
    isPlaying,
    volume,
    isMuted,
    barCount: 28
  });

  const resolvedAudioSrc = activeEpisode.audioSrc
    ? useDirectAudioFallback
      ? activeEpisode.audioSrc
      : `/api/audio-stream/${encodeURIComponent(activeEpisode.slug)}`
    : undefined;

  const showHardwareHud = useCallback(
    (label: string, nextMuted: boolean, nextVol: number) => {
      setHardwareHud({ label, muted: nextMuted, volume: nextVol });
      if (hudTimerRef.current) {
        window.clearTimeout(hudTimerRef.current);
      }
      hudTimerRef.current = window.setTimeout(() => {
        setHardwareHud(null);
      }, 1450);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    };
  }, []);

  const syncYouTubeChannel = useCallback(async (forceRefresh = false) => {
    setIsSyncingVideos(true);
    setVideoSyncError(null);
    try {
      const videos = await fetchDjsimtonyVideos(forceRefresh);
      if (videos.length > 0) {
        setYoutubeVideos(videos);
        setActiveVideo((prev) => {
          const updatedMatch = videos.find((v) => v.id === prev.id);
          return updatedMatch ?? videos[0];
        });
      }
    } catch {
      setVideoSyncError('Showing cached channel feed');
    } finally {
      setIsSyncingVideos(false);
    }
  }, []);

  // Automatically sync @DJSIMTONY YouTube videos & Shorts on load and periodically
  useEffect(() => {
    void syncYouTubeChannel(false);
    const interval = window.setInterval(() => {
      void syncYouTubeChannel(false);
    }, VIDEO_REFRESH_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [syncYouTubeChannel]);

  // Keep client-side SEO title/canonical synced with dedicated setmix route & browser history
  useEffect(() => {
    const onPopState = () => {
      const matched = matchEpisodeFromLocation();
      if (matched) {
        setActiveEpisode(matched);
        setUseDirectAudioFallback(false);
        setMediaMode('music');
        setShowEntryLauncher(false);
        setDetailsEpisode(null);
        setDedicatedEpisode(matched);
      } else {
        setDedicatedEpisode(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Capture Chromium beforeinstallprompt when available so the Shortcut Guide can trigger one-tap install
  useEffect(() => {
    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as BeforeInstallPromptEvent;
      setCanPromptInstall(true);
    };
    const onAppInstalled = () => {
      deferredPromptRef.current = null;
      setCanPromptInstall(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handlePromptInstall = useCallback(async () => {
    const promptEvent = deferredPromptRef.current;
    if (!promptEvent) return;
    await promptEvent.prompt();
    await promptEvent.userChoice;
    deferredPromptRef.current = null;
    setCanPromptInstall(false);
  }, []);

  useEffect(() => {
    if (dedicatedEpisode) {
      document.title =
        dedicatedEpisode.seoTitle ??
        `${dedicatedEpisode.title} — ${MIX_META.artist}`;
    } else {
      document.title = 'DJ SIMTONY OFFICIAL WEBSITE';
    }
  }, [dedicatedEpisode]);

  // Sync volume & mute to <audio> (GainNode handles mobile/iOS gain when WebAudio live graph is connected)
  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = isLiveAudio ? 1 : volume;
    audioRef.current.muted = isMuted;
  }, [isLiveAudio, volume, isMuted]);

  // Advance simulated timer if browser blocks audio or file is swapped out
  useEffect(() => {
    if (!isPlaying || !audioMissingFallback) return;
    const interval = window.setInterval(() => {
      setCurrentTime((prev) => (prev + 0.5) % 24);
    }, 500);
    return () => window.clearInterval(interval);
  }, [isPlaying, audioMissingFallback]);

  const handleModeChange = useCallback(
    (nextMode: MediaMode) => {
      if (isReactiveEnabled) {
        requestGyroPermission();
      }
      if (nextMode === 'video' && isPlaying) {
        audioRef.current?.pause();
        setIsPlaying(false);
      }
      if (nextMode === 'music') {
        handleVideoPlayingChange(false);
      }
      setMediaMode(nextMode);
      setShowEntryLauncher(false);
    },
    [handleVideoPlayingChange, isPlaying, isReactiveEnabled, requestGyroPermission]
  );

  const handleSelectVideo = useCallback(
    (video: YouTubeVideoItem) => {
      if (isPlaying) {
        audioRef.current?.pause();
        setIsPlaying(false);
      }
      videoClockAnchorRef.current = { ytSeconds: 0, perfMs: 0, playing: false };
      setIsVideoPlaying(false);
      setActiveVideo(video);
    },
    [isPlaying]
  );

  const handleToggleVideoPlay = useCallback(() => {
    if (isVideoPlaying) {
      videoCommandRef.current?.('pause');
      handleVideoPlayingChange(false);
    } else {
      videoCommandRef.current?.('play');
      handleVideoPlayingChange(true);
    }
  }, [handleVideoPlayingChange, isVideoPlaying]);

  const handleTogglePlay = useCallback(async () => {
    if (isReactiveEnabled) {
      requestGyroPermission();
    }
    const audio = audioRef.current;

    if (audioMissingFallback) {
      setIsPlaying((prev) => !prev);
      return;
    }

    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    try {
      handleVideoPlayingChange(false);
      await ensureAudioGraph();
      await audio.play();
      setIsPlaying(true);
    } catch {
      setAudioMissingFallback(true);
      setIsPlaying(true);
    }
  }, [audioMissingFallback, ensureAudioGraph, handleVideoPlayingChange, isPlaying, isReactiveEnabled, requestGyroPermission]);

  const handleSelectEpisode = useCallback(
    (episode: Episode) => {
      if (!episode.released) return;
      if (episode.id === activeEpisode.id) {
        void handleTogglePlay();
      } else {
        setUseDirectAudioFallback(false);
        setActiveEpisode(episode);
        setCurrentTime(0);
      }
    },
    [activeEpisode.id, handleTogglePlay]
  );

  const handleOpenDedicatedSetmixPage = useCallback((episode: Episode) => {
    const targetPath = `/setmix/${episode.slug}`;
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setUseDirectAudioFallback(false);
    setActiveEpisode(episode);
    setMediaMode('music');
    setShowEntryLauncher(false);
    setDetailsEpisode(null);
    setDedicatedEpisode(episode);
  }, []);

  const handleBackToStage = useCallback(() => {
    setDedicatedEpisode(null);
    if (
      typeof window !== 'undefined' &&
      /^\/(?:setmix|podcast)\/[^/]+\/?$/i.test(window.location.pathname)
    ) {
      window.history.pushState({}, '', '/');
    }
  }, []);

  const handleSeek = useCallback(
    (time: number) => {
      setCurrentTime(time);
      if (audioRef.current && !audioMissingFallback) {
        audioRef.current.currentTime = time;
      }
    },
    [audioMissingFallback]
  );

  const handleSkip = useCallback(
    (deltaSeconds: number) => {
      const maxTime = duration > 0 ? duration : 24;
      const next = Math.max(0, Math.min(maxTime, currentTime + deltaSeconds));
      handleSeek(next);
    },
    [currentTime, duration, handleSeek]
  );

  const handleVolumeChange = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolume(clamped);
    if (clamped > 0) setIsMuted(false);
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const handleHardwareVolumeUp = useCallback(() => {
    const nextVol = Math.min(1, Math.round((volume + 0.1) * 100) / 100);
    setVolume(nextVol);
    setIsMuted(false);
    showHardwareHud('Volume +', false, nextVol);
  }, [showHardwareHud, volume]);

  const handleHardwareVolumeDown = useCallback(() => {
    const nextVol = Math.max(0, Math.round((volume - 0.1) * 100) / 100);
    setVolume(nextVol);
    const nextMuted = nextVol === 0 ? true : isMuted;
    if (nextVol === 0) setIsMuted(true);
    showHardwareHud('Volume -', nextMuted, nextVol);
  }, [isMuted, showHardwareHud, volume]);

  const handleHardwareToggleMute = useCallback(() => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    showHardwareHud(nextMuted ? 'Muted' : 'Sound On', nextMuted, volume);
  }, [isMuted, showHardwareHud, volume]);

  const handleToggleReactive = useCallback(() => {
    const next = !isReactiveEnabled;
    if (next) {
      // Must run synchronously inside tap/click handler on iOS Safari (outside setState updater)
      requestGyroPermission();
    }
    setIsReactiveEnabled(next);
  }, [isReactiveEnabled, requestGyroPermission]);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#05020a]">
      {/* Real HTML5 Audio Element routed via same-origin Range proxy for mobile GainNode & live FFT */}
      <audio
        ref={audioRef}
        src={resolvedAudioSrc}
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration);
          setAudioMissingFallback(false);
        }}
        onEnded={() => setIsPlaying(false)}
        onError={() => {
          if (!useDirectAudioFallback && activeEpisode.audioSrc) {
            setUseDirectAudioFallback(true);
          } else {
            setAudioMissingFallback(true);
          }
        }}
      />

      {/* Multi-Color Non-Green Audio-Reactive Glow Behind the 3D Phone */}
      <AmbientGlow
        metricsRef={metricsRef}
        isPlaying={isPlaying}
        isReactiveEnabled={isReactiveEnabled}
      />

      {/* Subtle Seasonal Precipitation (Once on Site Open + During Music Playback) */}
      <SeasonalPrecipitation
        isPlaying={isPlaying}
        isReactiveEnabled={isReactiveEnabled}
      />

      {/* Stage Header: Left About Button | Right Live Tehran Time & Date (auto-hides during playback) */}
      <header
        aria-hidden={isPlaying}
        className={`pointer-events-none fixed inset-x-2 top-2.5 z-50 flex flex-nowrap items-center justify-between gap-1 transition-all duration-300 sm:inset-x-6 sm:top-5 sm:gap-2 ${
          isPlaying ? '-translate-y-5 scale-95 opacity-0' : 'translate-y-0 scale-100 opacity-100'
        }`}
      >
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            tabIndex={isPlaying ? -1 : 0}
            onClick={() => setIsAboutOpen(true)}
            className={`stage-glass-surface flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide text-white transition touch-manipulation hover:border-[#7dd3fc]/60 hover:shadow-[0_4px_18px_rgba(236,72,153,0.35)] focus-visible:outline-2 focus-visible:outline-[#7dd3fc] sm:gap-1.5 sm:px-3.5 sm:py-1.5 sm:text-xs ${
              isPlaying ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
          >
            <UserRound className="h-3 w-3 text-[#f472b6] sm:h-3.5 sm:w-3.5" />
            <span>About</span>
          </button>
        </div>

        <div className={isPlaying ? 'pointer-events-none' : 'pointer-events-auto'}>
          <TehranClockBadge paused={isPlaying} />
        </div>
      </header>

      {/* Framed 3D Matte Pink iPhone 18 Pro Max Stage */}
      <PhoneScene
        isPlaying={isPlaying}
        isVideoPlaying={isVideoPlaying}
        isOnMenu={showEntryLauncher}
        mediaMode={mediaMode}
        isReactiveEnabled={isReactiveEnabled}
        isPortrait={isPortrait}
        activeEpisode={activeEpisode}
        activeVideo={activeVideo}
        metricsRef={metricsRef}
        getLiveVideoSeconds={getLiveVideoSeconds}
        reportVideoProgress={reportVideoProgress}
        gyroRef={gyroRef}
        onVideoPlayingChange={handleVideoPlayingChange}
        onTogglePlay={() => void handleTogglePlay()}
        onToggleVideoPlay={handleToggleVideoPlay}
        onOpenTargetFromIsland={(targetMode) => {
          setMediaMode(targetMode);
          setShowEntryLauncher(false);
        }}
        onHardwareVolumeUp={handleHardwareVolumeUp}
        onHardwareVolumeDown={handleHardwareVolumeDown}
        onHardwareToggleMute={handleHardwareToggleMute}
        hardwareHud={hardwareHud}
      >
        <div className="relative h-full w-full">
          <LogoBootScreen
            visible={showEntryLauncher}
            isPortrait={isPortrait}
            videoCount={youtubeVideos.length}
            onSelectMode={handleModeChange}
            onOpenTrackId={() => setIsTrackIdOpen(true)}
          />
          <div
            aria-hidden={showEntryLauncher}
            className={
              showEntryLauncher
                ? 'pointer-events-none invisible h-full w-full'
                : 'h-full w-full'
            }
          >
            {mediaMode === 'music' ? (
              <MusicPlayerUI
                episodes={EPISODES}
                activeEpisode={activeEpisode}
                mode={mediaMode}
                isPortrait={isPortrait}
                isReactiveEnabled={isReactiveEnabled}
                videoCount={youtubeVideos.length}
                isPlaying={isPlaying}
                isLiveAudio={isLiveAudio}
                audioMissingFallback={audioMissingFallback}
                currentTime={currentTime}
                duration={duration}
                volume={volume}
                isMuted={isMuted}
                metricsRef={metricsRef}
                onTogglePlay={handleTogglePlay}
                onSeek={handleSeek}
                onSkip={handleSkip}
                onVolumeChange={handleVolumeChange}
                onToggleMute={handleToggleMute}
                onSelectEpisode={handleSelectEpisode}
                onModeChange={handleModeChange}
                onOpenMenu={() => setShowEntryLauncher(true)}
                onToggleReactive={handleToggleReactive}
                onOpenArtwork={() => setIsArtworkOpen(true)}
                onOpenDetails={(ep) => setDetailsEpisode(ep)}
                onOpenAdminPanel={
                  isDesktopClient ? () => setIsAdminOpen(true) : undefined
                }
              />
            ) : (
              <VideoPlayerUI
                videos={youtubeVideos}
                activeVideo={activeVideo}
                isSyncing={isSyncingVideos}
                syncError={videoSyncError}
                mode={mediaMode}
                isPortrait={isPortrait}
                isOnMenu={showEntryLauncher}
                isVideoPlaying={isVideoPlaying}
                isReactiveEnabled={isReactiveEnabled}
                getLiveVideoSeconds={getLiveVideoSeconds}
                reportVideoProgress={reportVideoProgress}
                videoCommandRef={videoCommandRef}
                onVideoPlayingChange={handleVideoPlayingChange}
                onModeChange={handleModeChange}
                onOpenMenu={() => setShowEntryLauncher(true)}
                onSelectVideo={handleSelectVideo}
                onRefreshVideos={() => void syncYouTubeChannel(true)}
                onToggleReactive={handleToggleReactive}
              />
            )}
          </div>
        </div>
      </PhoneScene>

      {/* Dedicated Full-Page Crawlable Setmix View (/setmix/:slug) */}
      {dedicatedEpisode && (
        <SetmixDedicatedPage
          episode={dedicatedEpisode}
          isPlaying={isPlaying}
          isActiveEpisode={dedicatedEpisode.id === activeEpisode.id}
          currentTime={currentTime}
          duration={duration}
          onTogglePlay={() => {
            if (dedicatedEpisode.id !== activeEpisode.id) {
              setUseDirectAudioFallback(false);
              setActiveEpisode(dedicatedEpisode);
              setCurrentTime(0);
            }
            void handleTogglePlay();
          }}
          onSeek={handleSeek}
          onOpenArtwork={() => setIsArtworkOpen(true)}
          onBackToStage={handleBackToStage}
        />
      )}

      {/* Social Links & App Shortcut Dock Below the 3D Phone (auto-hides during playback) */}
      <SocialDock
        hidden={isPlaying}
        onOpenShortcutGuide={() => setIsShortcutOpen(true)}
      />

      {/* Crawlable Setmix Episode Index Links for Search Engines */}
      <nav aria-label="Setmix Pages" className="sr-only">
        {EPISODES.filter((ep) => ep.released).map((ep) => (
          <a key={ep.id} href={`/setmix/${ep.slug}`}>
            {ep.title} — {MIX_META.artist}
          </a>
        ))}
      </nav>

      {/* Enlarged Setmix Cover Artwork Lightbox */}
      <ArtworkLightboxModal
        open={isArtworkOpen}
        episode={dedicatedEpisode ?? activeEpisode}
        onClose={() => setIsArtworkOpen(false)}
      />

      {/* Quick Setmix Description & Details Modal (English / فارسی) */}
      {detailsEpisode && (
        <SetmixDetailsModal
          open={Boolean(detailsEpisode)}
          episode={detailsEpisode}
          isPlaying={isPlaying}
          isActiveEpisode={detailsEpisode.id === activeEpisode.id}
          onTogglePlay={() => {
            if (detailsEpisode.id !== activeEpisode.id) {
              setUseDirectAudioFallback(false);
              setActiveEpisode(detailsEpisode);
              setCurrentTime(0);
            }
            void handleTogglePlay();
          }}
          onOpenDedicatedPage={handleOpenDedicatedSetmixPage}
          onClose={() => setDetailsEpisode(null)}
        />
      )}

      {/* Artist Biography Modal (English / Persian Toggle) */}
      <AboutModal open={isAboutOpen} onClose={() => setIsAboutOpen(false)} />

      {/* Home Screen Shortcut / Install App Guide Modal */}
      <ShortcutGuideModal
        open={isShortcutOpen}
        canPromptInstall={canPromptInstall}
        onPromptInstall={() => void handlePromptInstall()}
        onClose={() => setIsShortcutOpen(false)}
      />

      {/* Visitor Track ID Submission Modal */}
      <TrackIdModal
        open={isTrackIdOpen}
        onClose={() => setIsTrackIdOpen(false)}
      />

      {/* Desktop-Only Secret Admin Panel Modal */}
      {isDesktopClient && (
        <AdminPanelModal
          open={isAdminOpen}
          onClose={() => setIsAdminOpen(false)}
        />
      )}
    </main>
  );
}

export default App;
