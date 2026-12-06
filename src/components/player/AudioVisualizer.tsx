import React, { useEffect, useRef, useState } from 'react';
import type { AudioMetrics } from '../../types/mix';

interface AudioVisualizerProps {
  metricsRef: React.MutableRefObject<AudioMetrics>;
  isPlaying: boolean;
  isLiveAudio: boolean;
  isReactiveEnabled: boolean;
  isPortrait?: boolean;
  onOpenAdminPanel?: () => void;
}

const DISPLAY_BAR_COUNT = 44;

// Curated vibrant multi-color spectrum stops strictly excluding green hues
const SPECTRUM_PALETTE: readonly [number, number, number][] = [
  [255, 46, 147],  // Vivid Hot Pink (#ff2e93)
  [244, 63, 94],   // Rose Crimson (#f43f5e)
  [249, 115, 22],  // Warm Sunset Orange (#f97316)
  [251, 191, 36],  // Luminous Gold (#fbbf24)
  [236, 72, 153],  // Radiant Pink (#ec4899)
  [232, 121, 249], // Orchid Magenta (#e879f9)
  [96, 165, 250],  // Light Azure Blue (#60a5fa)
  [56, 189, 248],  // Bright Sky Blue (#38bdf8)
  [125, 211, 252]  // Ice Blue (#7dd3fc)
];

// Single-color luminous neon pink (zero green)
const MONO_COLOR: readonly [number, number, number] = [236, 72, 153];

function sampleSpectrumRgb(pos01: number): [number, number, number] {
  const n = SPECTRUM_PALETTE.length - 1;
  const scaled = Math.max(0, Math.min(1, pos01)) * n;
  const i0 = Math.floor(scaled);
  const i1 = Math.min(n, i0 + 1);
  const frac = scaled - i0;
  const c0 = SPECTRUM_PALETTE[i0];
  const c1 = SPECTRUM_PALETTE[i1];
  return [
    Math.round(c0[0] + (c1[0] - c0[0]) * frac),
    Math.round(c0[1] + (c1[1] - c0[1]) * frac),
    Math.round(c0[2] + (c1[2] - c0[2]) * frac)
  ];
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  metricsRef,
  isPlaying,
  isLiveAudio,
  isReactiveEnabled,
  isPortrait = false,
  onOpenAdminPanel
}) => {
  const [isSingleColor, setIsSingleColor] = useState(false);
  const isSingleColorRef = useRef(false);
  isSingleColorRef.current = isSingleColor;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const peaksRef = useRef<Float32Array>(new Float32Array(DISPLAY_BAR_COUNT));
  const smoothedRef = useRef<Float32Array>(new Float32Array(DISPLAY_BAR_COUNT));
  const adminClickCountRef = useRef(0);
  const lastAdminClickAtRef = useRef(0);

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

    const draw = (nowMs: number) => {
      const t = nowMs * 0.001;
      const { bins, energy } = metricsRef.current;
      const reactive = isPlaying && isReactiveEnabled;
      const w = canvas.width;
      const h = canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      ctx.clearRect(0, 0, w, h);

      const baselineY = h - 3 * dpr;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.fillRect(0, baselineY, w, Math.max(1, dpr * 0.75));

      const barGap = 2.5 * dpr;
      const barWidth = Math.max(
        2 * dpr,
        (w - barGap * (DISPLAY_BAR_COUNT - 1)) / DISPLAY_BAR_COUNT
      );
      const maxBarH = Math.max(8, baselineY - 8 * dpr);

      // Slowly drift spectrum colors horizontally during playback while avoiding green completely
      const colorShift = reactive ? (t * 0.12) % 1 : 0;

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
          peaksRef.current[i] = Math.max(val, peaksRef.current[i] - 0.0075);
        }

        let r: number;
        let g: number;
        let b: number;
        if (isSingleColorRef.current) {
          [r, g, b] = MONO_COLOR;
        } else {
          const normX = i / (DISPLAY_BAR_COUNT - 1);
          const palettePos = (normX + colorShift) % 1;
          const mirroredPos = palettePos <= 0.5 ? palettePos * 2 : (1 - palettePos) * 2;
          [r, g, b] = sampleSpectrumRgb(mirroredPos);
        }

        const x = i * (barWidth + barGap);
        const barH = Math.max(3 * dpr, val * maxBarH);
        const y = baselineY - barH;
        const radius = Math.min(barWidth * 0.5, 2.8 * dpr);

        // 1) Rich luminous aura behind bars for strong vivid shine
        if (reactive && val > 0.12) {
          ctx.save();
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.24 + val * 0.48).toFixed(3)})`;
          ctx.shadowColor = `rgb(${r}, ${g}, ${b})`;
          ctx.shadowBlur = (12 + val * 18) * dpr;
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barH, [radius, radius, 0, 0]);
          ctx.fill();
          ctx.restore();
        }

        // 2) Main vibrant gradient rising into intense white-hot tip shine
        const barGrad = ctx.createLinearGradient(0, baselineY, 0, y);
        barGrad.addColorStop(0, `rgb(${r}, ${g}, ${b})`);
        barGrad.addColorStop(
          0.58,
          `rgb(${Math.min(255, r + 52)}, ${Math.min(255, g + 52)}, ${Math.min(255, b + 52)})`
        );
        barGrad.addColorStop(1, '#ffffff');

        ctx.fillStyle = barGrad;
        ctx.globalAlpha = 0.84 + val * 0.16;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, [radius, radius, 0, 0]);
        ctx.fill();

        // 3) Glossy vertical specular shine streak along upper bar body
        if (barH > 6 * dpr) {
          const streakW = Math.max(1.2, barWidth * 0.38);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
          ctx.globalAlpha = reactive ? 0.52 + val * 0.48 : 0.24;
          ctx.fillRect(x + barWidth * 0.14, y + dpr, streakW, barH * 0.62);
        }

        // 4) High-shine glowing peak cap & crystalline star glint on energetic hits
        const peakVal = peaksRef.current[i];
        const peakY = Math.max(0, baselineY - peakVal * maxBarH - 3 * dpr);
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = `rgb(${r}, ${g}, ${b})`;
        ctx.shadowBlur = (reactive ? 11 : 4) * dpr;
        ctx.globalAlpha = 0.72 + peakVal * 0.28;
        ctx.fillRect(x, peakY, barWidth, Math.max(1.6, 2.2 * dpr));

        // Sparkle glint on bright energetic peaks
        if (reactive && val > 0.48 && ((i + Math.floor(t * 10)) % 3 === 0)) {
          const glintX = x + barWidth * 0.5;
          const glintY = Math.max(3 * dpr, peakY - 1.5 * dpr);
          const glintR = (1.8 + val * 1.6) * dpr;
          ctx.globalAlpha = 0.95;
          ctx.beginPath();
          ctx.arc(glintX, glintY, glintR * 0.52, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(glintX - glintR * 1.35, glintY - 0.55 * dpr, glintR * 2.7, 1.1 * dpr);
          ctx.fillRect(glintX - 0.55 * dpr, glintY - glintR * 1.35, 1.1 * dpr, glintR * 2.7);
        }
        ctx.restore();
      }

      ctx.globalAlpha = 1;

      if (glowRef.current) {
        glowRef.current.style.opacity = (
          reactive ? 0.62 + energy * 0.38 : 0.22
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

  const handleVisualizerClick = () => {
    const nextSingleColor = !isSingleColor;
    setIsSingleColor(nextSingleColor);

    if (!onOpenAdminPanel) {
      adminClickCountRef.current = 0;
      return;
    }

    const now = performance.now();
    if (now - lastAdminClickAtRef.current > 5000) {
      adminClickCountRef.current = 1;
    } else {
      adminClickCountRef.current += 1;
    }
    lastAdminClickAtRef.current = now;

    // Trigger Desktop Admin Login on 10 clicks (ensure Multi Color is active when opening)
    if (adminClickCountRef.current >= 10) {
      adminClickCountRef.current = 0;
      setIsSingleColor(false);
      onOpenAdminPanel();
    }
  };

  return (
    <button
      type="button"
      onClick={handleVisualizerClick}
      aria-label="Sound View — Tap to switch single-color and multi-color spectrum"
      title="Tap to toggle Single-Color / Multi-Color Sound View"
      className="liquid-glass-subtle relative flex min-h-0 w-full flex-1 cursor-pointer select-none flex-col justify-between overflow-hidden rounded-2xl px-3.5 py-3 text-left transition touch-manipulation hover:border-[#7dd3fc]/50 focus-visible:outline-2 focus-visible:outline-[#7dd3fc]"
    >
      {/* Multi-Color or Single-Color Non-Green Specular Ambient Glow */}
      <div
        ref={glowRef}
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{
          background: isSingleColor
            ? 'radial-gradient(ellipse at 50% 100%, rgba(236,72,153,0.52), rgba(244,114,182,0.18) 52%, transparent 72%)'
            : 'radial-gradient(ellipse at 22% 100%, rgba(255,46,147,0.48), transparent 56%), radial-gradient(ellipse at 52% 100%, rgba(251,191,36,0.38), transparent 56%), radial-gradient(ellipse at 82% 100%, rgba(56,189,248,0.5), transparent 60%)'
        }}
      />

      <div className="relative z-10 mb-2 flex w-full items-center justify-between text-[10px] font-semibold tracking-[0.12em] text-white">
        <span>Sound View</span>
        <span className="flex items-center gap-2">
          <span className="text-[9px] font-medium text-[#fbcfe8]">
            {isSingleColor ? 'Single Glow' : 'Multi Color'}
          </span>
          <span className={isReactiveEnabled ? 'text-[#7dd3fc]' : 'text-[#f472b6]'}>
            {!isReactiveEnabled
              ? 'React Off'
              : isPlaying
                ? isLiveAudio
                  ? 'Live Audio'
                  : 'Active'
                : 'Standby'}
          </span>
        </span>
      </div>

      <canvas
        ref={canvasRef}
        className="relative z-10 min-h-[76px] w-full flex-1"
      />
    </button>
  );
};
