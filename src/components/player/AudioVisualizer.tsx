import React, { useEffect, useRef } from 'react';
import type { AudioMetrics } from '../../types/mix';

interface AudioVisualizerProps {
  metricsRef: React.MutableRefObject<AudioMetrics>;
  isPlaying: boolean;
  isLiveAudio: boolean;
  isReactiveEnabled: boolean;
}

const DISPLAY_BAR_COUNT = 44;

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  metricsRef,
  isPlaying,
  isLiveAudio,
  isReactiveEnabled
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const peaksRef = useRef<Float32Array>(new Float32Array(DISPLAY_BAR_COUNT));
  const smoothedRef = useRef<Float32Array>(new Float32Array(DISPLAY_BAR_COUNT));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(canvas);

    const draw = () => {
      const { bins, energy } = metricsRef.current;
      const reactive = isPlaying && isReactiveEnabled;
      const w = canvas.width;
      const h = canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      ctx.clearRect(0, 0, w, h);

      const baselineY = h - 3 * dpr;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(0, baselineY, w, Math.max(1, dpr * 0.75));

      const barGap = 2.5 * dpr;
      const barWidth = Math.max(
        2 * dpr,
        (w - barGap * (DISPLAY_BAR_COUNT - 1)) / DISPLAY_BAR_COUNT
      );
      const maxBarH = Math.max(8, baselineY - 6 * dpr);

      const barGrad = ctx.createLinearGradient(0, baselineY, 0, baselineY - maxBarH);
      barGrad.addColorStop(0, '#ec4899');
      barGrad.addColorStop(0.5, '#f472b6');
      barGrad.addColorStop(1, '#7dd3fc');

      for (let i = 0; i < DISPLAY_BAR_COUNT; i++) {
        let raw = 0.08;
        if (reactive) {
          const srcPos = (i / (DISPLAY_BAR_COUNT - 1)) * Math.max(0, bins.length - 1);
          const lo = Math.floor(srcPos);
          const hi = Math.min(bins.length - 1, lo + 1);
          const frac = srcPos - lo;
          raw = (bins[lo] ?? 0.08) * (1 - frac) + (bins[hi] ?? 0.08) * frac;
        }

        const targetVal = Math.max(0.06, Math.min(1, raw));
        const prev = smoothedRef.current[i] ?? 0.06;
        const val = prev + (targetVal - prev) * 0.34;
        smoothedRef.current[i] = val;

        if (val > peaksRef.current[i]) {
          peaksRef.current[i] = val;
        } else {
          peaksRef.current[i] = Math.max(val, peaksRef.current[i] - 0.008);
        }

        const x = i * (barWidth + barGap);
        const barH = Math.max(3 * dpr, val * maxBarH);
        const y = baselineY - barH;
        const radius = Math.min(barWidth * 0.5, 2.5 * dpr);

        ctx.fillStyle = barGrad;
        ctx.globalAlpha = 0.56 + val * 0.44;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, [radius, radius, 0, 0]);
        ctx.fill();

        const peakY = baselineY - peaksRef.current[i] * maxBarH - 2.5 * dpr;
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.45 + peaksRef.current[i] * 0.55;
        ctx.fillRect(x, Math.max(0, peakY), barWidth, Math.max(1.2, 1.4 * dpr));
      }

      ctx.globalAlpha = 1;

      if (glowRef.current) {
        glowRef.current.style.opacity = (
          reactive ? 0.34 + energy * 0.55 : 0.14
        ).toFixed(3);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [isPlaying, isReactiveEnabled, metricsRef]);

  return (
    <div className="liquid-glass-subtle relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden rounded-2xl px-3.5 py-3">
      {/* Reactive Inner Ambient Strip */}
      <div
        ref={glowRef}
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{
          background:
            'radial-gradient(ellipse at center bottom, rgba(125,211,252,0.36), rgba(236,72,153,0.26) 55%, transparent 80%)'
        }}
      />

      <div className="relative z-10 mb-2 flex items-center justify-between text-[10px] font-semibold tracking-[0.12em] text-white">
        <span>Audio Spectrum</span>
        <span className={isReactiveEnabled ? 'text-[#7dd3fc]' : 'text-[#f472b6]'}>
          {!isReactiveEnabled
            ? 'React Off'
            : isPlaying
              ? isLiveAudio
                ? 'Web Audio Live'
                : 'Reactive Pulse'
              : 'Standby'}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        className="relative z-10 min-h-[76px] w-full flex-1"
      />
    </div>
  );
};
