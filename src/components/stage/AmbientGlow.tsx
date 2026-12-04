import React, { useEffect, useRef } from 'react';
import type { AudioMetrics } from '../../types/mix';

interface AmbientGlowProps {
  metricsRef: React.MutableRefObject<AudioMetrics>;
  isPlaying: boolean;
}

export const AmbientGlow: React.FC<AmbientGlowProps> = ({
  metricsRef,
  isPlaying
}) => {
  const violetBloomRef = useRef<HTMLDivElement>(null);
  const cyanBloomRef = useRef<HTMLDivElement>(null);
  const auraRingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;

    const update = (nowMs: number) => {
      const t = nowMs * 0.001;
      const { bass, mid, treble, energy } = metricsRef.current;

      // Expand behind-the-phone bloom when playback starts & phone pulls back in Z-space
      const playbackBoost = isPlaying ? 1.26 : 0.92;

      if (violetBloomRef.current) {
        const scale = (0.92 + bass * 0.56) * playbackBoost;
        const opacity = Math.min(
          0.82,
          (isPlaying ? 0.34 : 0.16) + energy * 0.45
        );
        const dx = Math.sin(t * 0.55) * 18;
        const dy = Math.cos(t * 0.45) * 12;
        violetBloomRef.current.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
        violetBloomRef.current.style.opacity = opacity.toFixed(3);
      }

      if (cyanBloomRef.current) {
        const scale = (0.88 + mid * 0.52 + treble * 0.25) * playbackBoost;
        const opacity = Math.min(
          0.78,
          (isPlaying ? 0.28 : 0.12) + mid * 0.42
        );
        const dx = Math.cos(t * 0.65) * 24;
        const dy = Math.sin(t * 0.5) * 14;
        cyanBloomRef.current.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
        cyanBloomRef.current.style.opacity = opacity.toFixed(3);
      }

      if (auraRingRef.current) {
        const scale = (0.86 + bass * 0.44) * (isPlaying ? 1.2 : 0.92);
        const opacity = isPlaying ? 0.26 + bass * 0.42 : 0.06 + energy * 0.12;
        auraRingRef.current.style.transform = `scale(${scale.toFixed(3)}) rotate(${((t * 8) % 360).toFixed(1)}deg)`;
        auraRingRef.current.style.opacity = opacity.toFixed(3);
      }

      rafId = requestAnimationFrame(update);
    };

    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, metricsRef]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 50% 48%, #15072b 0%, #090418 45%, #04020b 100%)'
      }}
    >
      {/* Subtle Atmospheric Radial Grid */}
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(rgba(56, 189, 248, 0.18) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
          maskImage:
            'radial-gradient(ellipse at center, rgba(0,0,0,0.85) 25%, transparent 78%)',
          WebkitMaskImage:
            'radial-gradient(ellipse at center, rgba(0,0,0,0.85) 25%, transparent 78%)'
        }}
      />

      {/* Primary Purple / Violet Bass Bloom Behind 3D Phone */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          ref={violetBloomRef}
          className="h-[34rem] w-[54rem] rounded-full blur-[110px] transition-opacity duration-300 will-change-transform"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(168, 85, 247, 0.74) 0%, rgba(46, 16, 101, 0.56) 45%, transparent 75%)'
          }}
        />
      </div>

      {/* Secondary Cobalt Blue / Cyan Mid-Treble Halo */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          ref={cyanBloomRef}
          className="h-[28rem] w-[46rem] rounded-full blur-[95px] transition-opacity duration-300 will-change-transform"
          style={{
            background:
              'radial-gradient(ellipse at 55% 50%, rgba(56, 189, 248, 0.64) 0%, rgba(29, 78, 216, 0.46) 48%, transparent 76%)'
          }}
        />
      </div>

      {/* Conic Audio-Reactive Light Ring Around Phone Silhouette */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          ref={auraRingRef}
          className="h-[27rem] w-[44rem] rounded-full blur-[48px] will-change-transform"
          style={{
            background:
              'conic-gradient(from 0deg, rgba(168,85,247,0.58), rgba(56,189,248,0.58), rgba(29,78,216,0.48), rgba(168,85,247,0.58))'
          }}
        />
      </div>
    </div>
  );
};
