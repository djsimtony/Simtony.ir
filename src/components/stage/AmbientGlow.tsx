import React, { useEffect, useRef } from 'react';
import type { AudioMetrics } from '../../types/mix';

interface AmbientGlowProps {
  metricsRef: React.MutableRefObject<AudioMetrics>;
  isPlaying: boolean;
  isReactiveEnabled: boolean;
}

// Curated multi-color glow palette strictly excluding green tones:
// Pink, Sky Blue, Coral Rose, Bright Azure, Warm Amber Gold, Hot Magenta
const NON_GREEN_PALETTE: readonly [number, number, number][] = [
  [236, 72, 153],  // Pink (#ec4899)
  [56, 189, 248],  // Bright Sky Blue (#38bdf8)
  [244, 63, 94],   // Rose Crimson (#f43f5e)
  [96, 165, 250],  // Light Azure Blue (#60a5fa)
  [245, 158, 11],  // Warm Amber Gold (#f59e0b)
  [244, 114, 182], // Radiant Pink (#f472b6)
  [125, 211, 252]  // Ice Blue (#7dd3fc)
];

function samplePaletteRgba(phase: number, alpha: number): string {
  const n = NON_GREEN_PALETTE.length;
  const wrapped = ((phase % 1) + 1) % 1;
  const scaled = wrapped * n;
  const i0 = Math.floor(scaled) % n;
  const i1 = (i0 + 1) % n;
  const frac = scaled - Math.floor(scaled);
  const c0 = NON_GREEN_PALETTE[i0];
  const c1 = NON_GREEN_PALETTE[i1];
  const r = Math.round(c0[0] + (c1[0] - c0[0]) * frac);
  const g = Math.round(c0[1] + (c1[1] - c0[1]) * frac);
  const b = Math.round(c0[2] + (c1[2] - c0[2]) * frac);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const AmbientGlow: React.FC<AmbientGlowProps> = ({
  metricsRef,
  isPlaying,
  isReactiveEnabled
}) => {
  const pinkBloomRef = useRef<HTMLDivElement>(null);
  const blueBloomRef = useRef<HTMLDivElement>(null);
  const auraRingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;

    const update = (nowMs: number) => {
      const t = nowMs * 0.001;
      const { bass, mid, treble, energy } = metricsRef.current;
      const reactive = isPlaying && isReactiveEnabled;

      const effectiveBass = reactive ? bass : 0;
      const effectiveMid = reactive ? mid : 0;
      const effectiveTreble = reactive ? treble : 0;
      const effectiveEnergy = reactive ? energy : 0;

      // Expand behind-the-phone bloom when playback starts & phone pulls back in Z-space
      const playbackBoost = isPlaying ? 1.24 : 0.92;
      const cyclePhase = t * 0.14;

      if (pinkBloomRef.current) {
        const scale = (0.92 + effectiveBass * 0.56) * playbackBoost;
        const opacity = Math.min(
          0.84,
          (reactive ? 0.36 : 0.16) + effectiveEnergy * 0.44
        );
        const dx = Math.sin(t * 0.55) * 18;
        const dy = Math.cos(t * 0.45) * 12;
        pinkBloomRef.current.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
        pinkBloomRef.current.style.opacity = opacity.toFixed(3);

        if (reactive) {
          const cA = samplePaletteRgba(cyclePhase, 0.72);
          const cB = samplePaletteRgba(cyclePhase + 0.28, 0.46);
          pinkBloomRef.current.style.background = `radial-gradient(ellipse at center, ${cA} 0%, ${cB} 46%, transparent 76%)`;
        } else {
          pinkBloomRef.current.style.background =
            'radial-gradient(ellipse at center, rgba(236, 72, 153, 0.58) 0%, rgba(131, 24, 67, 0.42) 46%, transparent 76%)';
        }
      }

      if (blueBloomRef.current) {
        const scale = (0.88 + effectiveMid * 0.52 + effectiveTreble * 0.25) * playbackBoost;
        const opacity = Math.min(
          0.8,
          (reactive ? 0.32 : 0.14) + effectiveMid * 0.44
        );
        const dx = Math.cos(t * 0.65) * 24;
        const dy = Math.sin(t * 0.5) * 14;
        blueBloomRef.current.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
        blueBloomRef.current.style.opacity = opacity.toFixed(3);

        if (reactive) {
          const cA = samplePaletteRgba(cyclePhase + 0.52, 0.68);
          const cB = samplePaletteRgba(cyclePhase + 0.78, 0.42);
          blueBloomRef.current.style.background = `radial-gradient(ellipse at 55% 50%, ${cA} 0%, ${cB} 48%, transparent 76%)`;
        } else {
          blueBloomRef.current.style.background =
            'radial-gradient(ellipse at 55% 50%, rgba(56, 189, 248, 0.56) 0%, rgba(96, 165, 250, 0.4) 48%, transparent 76%)';
        }
      }

      if (auraRingRef.current) {
        const scale = (0.88 + effectiveBass * 0.44) * (isPlaying ? 1.2 : 0.92);
        const opacity = reactive
          ? 0.34 + effectiveBass * 0.44
          : isPlaying
            ? 0.12
            : 0.08;
        auraRingRef.current.style.transform = `scale(${scale.toFixed(3)}) rotate(${((t * 14) % 360).toFixed(1)}deg)`;
        auraRingRef.current.style.opacity = opacity.toFixed(3);
      }

      rafId = requestAnimationFrame(update);
    };

    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isReactiveEnabled, metricsRef]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 50% 48%, #21071a 0%, #0d0514 48%, #04020a 100%)'
      }}
    >
      {/* Subtle Atmospheric Radial Grid */}
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(rgba(125, 211, 252, 0.22) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
          maskImage:
            'radial-gradient(ellipse at center, rgba(0,0,0,0.85) 25%, transparent 78%)',
          WebkitMaskImage:
            'radial-gradient(ellipse at center, rgba(0,0,0,0.85) 25%, transparent 78%)'
        }}
      />

      {/* Primary Multi-Color / Pink Bass Bloom Behind 3D Phone */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          ref={pinkBloomRef}
          className="h-[34rem] w-[54rem] rounded-full blur-[110px] transition-opacity duration-300 will-change-transform"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(236, 72, 153, 0.68) 0%, rgba(131, 24, 67, 0.48) 46%, transparent 76%)'
          }}
        />
      </div>

      {/* Secondary Bright Sky Blue / Coral Mid-Treble Halo */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          ref={blueBloomRef}
          className="h-[28rem] w-[46rem] rounded-full blur-[95px] transition-opacity duration-300 will-change-transform"
          style={{
            background:
              'radial-gradient(ellipse at 55% 50%, rgba(56, 189, 248, 0.62) 0%, rgba(96, 165, 250, 0.44) 48%, transparent 76%)'
          }}
        />
      </div>

      {/* Multi-Color Non-Green Audio-Reactive Light Ring Around Phone Silhouette */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          ref={auraRingRef}
          className="h-[28rem] w-[45rem] rounded-full blur-[50px] will-change-transform"
          style={{
            background:
              'conic-gradient(from 0deg, rgba(236,72,153,0.72), rgba(56,189,248,0.72), rgba(244,63,94,0.68), rgba(96,165,250,0.72), rgba(245,158,11,0.62), rgba(244,114,182,0.72), rgba(236,72,153,0.72))'
          }}
        />
      </div>
    </div>
  );
};
