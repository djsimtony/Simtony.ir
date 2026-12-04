import React, { useCallback, useEffect, useRef, useState } from 'react';
import { EPISODES, MIX_META } from './data/episodes';
import type { Episode } from './types/mix';
import { useAudioReactive } from './hooks/useAudioReactive';
import { AmbientGlow } from './components/stage/AmbientGlow';
import { PhoneScene } from './components/stage/PhoneScene';
import { LogoBootScreen } from './components/player/LogoBootScreen';
import { MusicPlayerUI } from './components/player/MusicPlayerUI';

export function App() {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [activeEpisode, setActiveEpisode] = useState<Episode>(EPISODES[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioMissingFallback, setAudioMissingFallback] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [showBootScreen, setShowBootScreen] = useState(true);

  const { metricsRef, isLiveAudio, ensureAudioGraph } = useAudioReactive({
    audioRef,
    isPlaying,
    barCount: 28
  });

  // Boot & metallic shine sequence -> smoothly transition to Music Player App
  useEffect(() => {
    if (!showBootScreen) return;
    const timer = window.setTimeout(() => {
      setShowBootScreen(false);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [showBootScreen]);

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

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#04020b]">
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

      {/* Audio-Reactive Purple & Blue Ambient Glow Behind the 3D Phone */}
      <AmbientGlow metricsRef={metricsRef} isPlaying={isPlaying} />

      {/* Minimal Stage Header (Left Brand Only) */}
      <header className="pointer-events-none fixed left-6 top-5 z-20 flex items-center">
        <div className="stage-glass-surface pointer-events-auto flex shrink-0 items-center gap-2.5 rounded-full px-3.5 py-1.5">
          <img
            src={MIX_META.logoSrc}
            alt="DJSIMTONY"
            referrerPolicy="no-referrer"
            className="h-5 w-5 rounded-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <span className="whitespace-nowrap font-[family-name:var(--font-display)] text-xs font-bold tracking-[0.22em] text-white">
            {MIX_META.artist}
          </span>
        </div>
      </header>

      {/* Framed 3D Deep Purple iPhone 18 Pro Max Stage */}
      <PhoneScene isPlaying={isPlaying} metricsRef={metricsRef}>
        <div className="relative h-full w-full">
          <LogoBootScreen
            visible={showBootScreen}
            onSkip={() => setShowBootScreen(false)}
          />
          <MusicPlayerUI
            episodes={EPISODES}
            activeEpisode={activeEpisode}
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
            onReplayBoot={() => setShowBootScreen(true)}
          />
        </div>
      </PhoneScene>
    </main>
  );
}

export default App;
