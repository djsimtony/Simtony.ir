import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Smartphone, UserRound } from 'lucide-react';
import { EPISODES, MIX_META, getEpisodeBySlug } from './data/episodes';
import type { Episode, MediaMode, YouTubeVideoItem } from './types/mix';
import { useAudioReactive } from './hooks/useAudioReactive';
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
  const [isReactiveEnabled, setIsReactiveEnabled] = useState(true);
  const [audioMissingFallback, setAudioMissingFallback] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const isPortrait = useIsPortrait();

  const [youtubeVideos, setYoutubeVideos] = useState<YouTubeVideoItem[]>(
    INITIAL_YOUTUBE_VIDEOS
  );
  const [activeVideo, setActiveVideo] = useState<YouTubeVideoItem>(
    INITIAL_YOUTUBE_VIDEOS[0]
  );
  const [isSyncingVideos, setIsSyncingVideos] = useState(false);
  const [videoSyncError, setVideoSyncError] = useState<string | null>(null);

  const { metricsRef, isLiveAudio, ensureAudioGraph } = useAudioReactive({
    audioRef,
    isPlaying,
    barCount: 28
  });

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
      document.title = 'SUNLIGHT — DJ SIMTONY | Deep House & Deep Tech Setmix Series';
    }
  }, [dedicatedEpisode]);

  // Sync volume & mute to <audio>
  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = volume;
    audioRef.current.muted = isMuted;
  }, [volume, isMuted]);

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
      if (nextMode === 'video' && isPlaying) {
        audioRef.current?.pause();
        setIsPlaying(false);
      }
      setMediaMode(nextMode);
      setShowEntryLauncher(false);
    },
    [isPlaying]
  );

  const handleSelectVideo = useCallback(
    (video: YouTubeVideoItem) => {
      if (isPlaying) {
        audioRef.current?.pause();
        setIsPlaying(false);
      }
      setActiveVideo(video);
    },
    [isPlaying]
  );

  const handleTogglePlay = useCallback(async () => {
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
      const playPromise = audio.play();
      void ensureAudioGraph();
      await playPromise;
      setIsPlaying(true);
    } catch {
      setAudioMissingFallback(true);
      setIsPlaying(true);
    }
  }, [audioMissingFallback, ensureAudioGraph, isPlaying]);

  const handleSelectEpisode = useCallback(
    (episode: Episode) => {
      if (!episode.released) return;
      if (episode.id === activeEpisode.id) {
        void handleTogglePlay();
      } else {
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
    setVolume(val);
    if (val > 0) setIsMuted(false);
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const handleToggleReactive = useCallback(() => {
    setIsReactiveEnabled((prev) => !prev);
  }, []);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#05020a]">
      {/* Real HTML5 Audio Element */}
      <audio
        ref={audioRef}
        src={activeEpisode.audioSrc}
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration);
          setAudioMissingFallback(false);
        }}
        onEnded={() => setIsPlaying(false)}
        onError={() => setAudioMissingFallback(true)}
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

      {/* Stage Header: Left Brand + About + Shortcut Guide | Right Live Tehran Time & Gregorian/Shamsi Date */}
      <header className="pointer-events-none fixed inset-x-2 top-2.5 z-50 flex flex-nowrap items-center justify-between gap-1 sm:inset-x-6 sm:top-5 sm:gap-2">
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <div className="stage-glass-surface pointer-events-auto flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 sm:gap-2.5 sm:px-3.5 sm:py-1.5">
            <img
              src={MIX_META.logoSrc}
              alt="DJSIMTONY"
              referrerPolicy="no-referrer"
              className="h-3.5 w-3.5 rounded-full object-cover sm:h-5 sm:w-5"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <span className="whitespace-nowrap font-[family-name:var(--font-display)] text-[9.5px] font-bold tracking-[0.12em] text-white sm:text-xs sm:tracking-[0.22em]">
              {MIX_META.artist}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsAboutOpen(true)}
            className="stage-glass-surface pointer-events-auto flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[9.5px] font-bold tracking-wide text-white transition touch-manipulation hover:border-[#7dd3fc]/60 hover:shadow-[0_4px_18px_rgba(236,72,153,0.35)] focus-visible:outline-2 focus-visible:outline-[#7dd3fc] sm:gap-1.5 sm:px-3.5 sm:py-1.5 sm:text-xs"
          >
            <UserRound className="h-3 w-3 text-[#f472b6] sm:h-3.5 sm:w-3.5" />
            <span>About</span>
          </button>

          <button
            type="button"
            onClick={() => setIsShortcutOpen(true)}
            title="آموزش افزودن سایت به صفحه اصلی گوشی"
            aria-label="Add App Shortcut Guide"
            className="stage-glass-surface pointer-events-auto flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[9.5px] font-bold tracking-wide text-white transition touch-manipulation hover:border-[#7dd3fc]/60 hover:shadow-[0_4px_18px_rgba(56,189,248,0.35)] focus-visible:outline-2 focus-visible:outline-[#7dd3fc] sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs"
          >
            <Smartphone className="h-3 w-3 text-[#7dd3fc] sm:h-3.5 sm:w-3.5" />
            <span className="sm:hidden">App</span>
            <span className="hidden sm:inline">Add App</span>
          </button>
        </div>

        <TehranClockBadge />
      </header>

      {/* Framed 3D Matte Pink iPhone 18 Pro Max Stage */}
      <PhoneScene
        isPlaying={isPlaying}
        isReactiveEnabled={isReactiveEnabled}
        isPortrait={isPortrait}
        metricsRef={metricsRef}
      >
        <div className="relative h-full w-full">
          <LogoBootScreen
            visible={showEntryLauncher}
            isPortrait={isPortrait}
            videoCount={youtubeVideos.length}
            onSelectMode={handleModeChange}
          />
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
              onToggleReactive={handleToggleReactive}
              onOpenArtwork={() => setIsArtworkOpen(true)}
              onOpenDetails={(ep) => setDetailsEpisode(ep)}
            />
          ) : (
            <VideoPlayerUI
              videos={youtubeVideos}
              activeVideo={activeVideo}
              isSyncing={isSyncingVideos}
              syncError={videoSyncError}
              mode={mediaMode}
              isPortrait={isPortrait}
              isReactiveEnabled={isReactiveEnabled}
              onModeChange={handleModeChange}
              onSelectVideo={handleSelectVideo}
              onRefreshVideos={() => void syncYouTubeChannel(true)}
              onToggleReactive={handleToggleReactive}
            />
          )}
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

      {/* Social Links Dock Below the 3D Phone */}
      <SocialDock />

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
    </main>
  );
}

export default App;
