import React, { useEffect, useRef } from 'react';
import type { AudioMetrics } from '../../types/mix';

interface AudioVisualizerProps {
  metricsRef: React.MutableRefObject<AudioMetrics>;
  isPlaying: boolean;
  isLiveAudio: boolean;
}

const BAR_COUNT = 28;

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  metricsRef,
  isPlaying,
  isLiveAudio
}) => {
  const barRefs = useRef<(HTMLDivElement | null)[]>([]);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;

    const renderBars = () => {
      const { bins, energy } = metricsRef.current;

      for (let i = 0; i < BAR_COUNT; i++) {
        const el = barRefs.current[i];
        if (!el) continue;
        const val = bins[i] ?? 0.1;
        const scaleY = Math.max(0.1, Math.min(1, val));
        el.style.transform = `scaleY(${scaleY.toFixed(3)})`;
        el.style.opacity = (0.42 + scaleY * 0.58).toFixed(3);
      }

      if (glowRef.current) {
        glowRef.current.style.opacity = (
          isPlaying ? 0.35 + energy * 0.55 : 0.14
        ).toFixed(3);
      }

      rafId = requestAnimationFrame(renderBars);
    };

    rafId = requestAnimationFrame(renderBars);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, metricsRef]);

  return (
    <div className="liquid-glass-subtle relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden rounded-2xl px-3.5 py-3">
      {/* Reactive Inner Ambient Strip */}
      <div
        ref={glowRef}
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{
          background:
            'radial-gradient(ellipse at center bottom, rgba(56,189,248,0.34), rgba(168,85,247,0.22) 55%, transparent 80%)'
        }}
      />

      <div className="relative z-10 mb-2 flex items-center justify-between text-[10px] font-medium tracking-[0.12em] text-white/65">
        <span>Audio Spectrum</span>
        <span className="text-[#38bdf8]">
          {isPlaying ? (isLiveAudio ? 'Web Audio Live' : 'Reactive Pulse') : 'Standby'}
        </span>
      </div>

      <div className="relative z-10 flex min-h-[76px] flex-1 items-end justify-between gap-[3px]">
        {Array.from({ length: BAR_COUNT }).map((_, i) => (
          <div
            key={i}
            ref={(el) => {
              barRefs.current[i] = el;
            }}
            className="h-full flex-1 origin-bottom rounded-full will-change-transform"
            style={{
              transform: 'scaleY(0.14)',
              background:
                'linear-gradient(to top, #1d4ed8 0%, #a855f7 52%, #38bdf8 100%)',
              boxShadow: '0 0 8px rgba(56, 189, 248, 0.35)'
            }}
          />
        ))}
      </div>
    </div>
  );
};
