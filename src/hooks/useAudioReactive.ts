import { useCallback, useEffect, useRef, useState } from 'react';
import type { AudioMetrics } from '../types/mix';

const DEFAULT_BINS = 28;

// WeakMap prevents duplicate createMediaElementSource errors across React StrictMode remounts
const connectedNodes = new WeakMap<
  HTMLAudioElement,
  {
    ctx: AudioContext;
    analyser: AnalyserNode;
    source: MediaElementAudioSourceNode;
  }
>();

interface UseAudioReactiveOptions {
  audioRef: React.RefObject<HTMLAudioElement | null>;
  isPlaying: boolean;
  barCount?: number;
}

export function useAudioReactive({
  audioRef,
  isPlaying,
  barCount = DEFAULT_BINS
}: UseAudioReactiveOptions) {
  const [isLiveAudio, setIsLiveAudio] = useState(false);

  const metricsRef = useRef<AudioMetrics>({
    bass: 0.14,
    mid: 0.12,
    treble: 0.1,
    energy: 0.12,
    bins: new Array(barCount).fill(0.12)
  });

  const analyserRef = useRef<AnalyserNode | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const ensureAudioGraph = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    try {
      const sourceUrl = new URL(
        audio.currentSrc || audio.src,
        window.location.href
      );
      if (sourceUrl.origin !== window.location.origin) {
        // External host does not expose CORS on final redirect; avoid silencing audio via createMediaElementSource
        setIsLiveAudio(false);
        return;
      }

      const existing = connectedNodes.get(audio);
      if (existing) {
        ctxRef.current = existing.ctx;
        analyserRef.current = existing.analyser;
        if (existing.ctx.state === 'suspended') {
          await existing.ctx.resume();
        }
        if (!freqDataRef.current) {
          freqDataRef.current = new Uint8Array(
            existing.analyser.frequencyBinCount
          ) as Uint8Array<ArrayBuffer>;
        }
        setIsLiveAudio(true);
        return;
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;

      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.8;

      const source = ctx.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(ctx.destination);

      connectedNodes.set(audio, { ctx, analyser, source });
      ctxRef.current = ctx;
      analyserRef.current = analyser;
      freqDataRef.current = new Uint8Array(
        analyser.frequencyBinCount
      ) as Uint8Array<ArrayBuffer>;

      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      setIsLiveAudio(true);
    } catch {
      // Cross-origin or autoplay restrictions gracefully fall back to harmonic pulse
      setIsLiveAudio(false);
    }
  }, [audioRef]);

  useEffect(() => {
    let rafId = 0;

    const tick = (nowMs: number) => {
      const t = nowMs * 0.001;
      const current = metricsRef.current;
      const analyser = analyserRef.current;
      const freqData = freqDataRef.current;

      let targetBass = 0;
      let targetMid = 0;
      let targetTreble = 0;
      let hasSignal = false;

      if (isPlaying && analyser && freqData) {
        analyser.getByteFrequencyData(freqData);

        let totalSum = 0;
        for (let i = 0; i < freqData.length; i++) {
          totalSum += freqData[i];
        }

        if (totalSum > 12) {
          hasSignal = true;
          const bassEnd = 6;
          const midEnd = 28;
          const trebleEnd = 96;

          let bSum = 0;
          for (let i = 0; i < bassEnd; i++) bSum += freqData[i];
          targetBass = Math.min(1, (bSum / (bassEnd * 255)) * 1.28);

          let mSum = 0;
          for (let i = bassEnd; i < midEnd; i++) mSum += freqData[i];
          targetMid = Math.min(1, (mSum / ((midEnd - bassEnd) * 255)) * 1.45);

          let tSum = 0;
          for (let i = midEnd; i < trebleEnd; i++) tSum += freqData[i];
          targetTreble = Math.min(
            1,
            (tSum / ((trebleEnd - midEnd) * 255)) * 1.85
          );

          for (let i = 0; i < barCount; i++) {
            const ratio = i / (barCount - 1);
            const binIndex = Math.min(
              freqData.length - 1,
              Math.floor(1 + Math.pow(ratio, 1.45) * 84)
            );
            const neighbor = freqData[Math.min(freqData.length - 1, binIndex + 1)] / 255;
            const raw = (freqData[binIndex] / 255) * 0.7 + neighbor * 0.3;
            const boosted = Math.min(1, raw * (0.95 + ratio * 0.85));
            current.bins[i] += (boosted - current.bins[i]) * 0.34;
          }
        }
      }

      if (!hasSignal) {
        if (isPlaying) {
          // Graceful 124 BPM harmonic fallback pulse if audio is cross-origin or silent
          const beatPhase = (t * (124 / 60)) % 1;
          const kick = Math.pow(Math.max(0, 1 - beatPhase * 2.4), 2.2);
          targetBass = 0.28 + kick * 0.62;
          targetMid = 0.24 + Math.sin(t * 4.2) * 0.14 + kick * 0.25;
          targetTreble = 0.18 + Math.cos(t * 7.5) * 0.12 + kick * 0.18;

          for (let i = 0; i < barCount; i++) {
            const norm = i / (barCount - 1);
            const wave =
              0.24 +
              kick * (1 - norm * 0.55) * 0.55 +
              Math.sin(t * 5.2 + i * 0.45) * 0.14 +
              Math.cos(t * 8.4 - i * 0.3) * 0.08;
            const clamped = Math.max(0.08, Math.min(0.98, wave));
            current.bins[i] += (clamped - current.bins[i]) * 0.24;
          }
        } else {
          // Calm ambient idle breath when paused
          const breath = 0.5 + 0.5 * Math.sin(t * 1.15);
          targetBass = 0.1 + breath * 0.08;
          targetMid = 0.09 + breath * 0.06;
          targetTreble = 0.07 + breath * 0.05;

          for (let i = 0; i < barCount; i++) {
            const wave =
              0.09 + Math.sin(t * 1.6 + i * 0.32) * 0.045 + breath * 0.04;
            current.bins[i] += (wave - current.bins[i]) * 0.12;
          }
        }
      }

      const smooth = isPlaying ? 0.26 : 0.08;
      current.bass += (targetBass - current.bass) * smooth;
      current.mid += (targetMid - current.mid) * smooth;
      current.treble += (targetTreble - current.treble) * smooth;
      current.energy =
        current.bass * 0.5 + current.mid * 0.32 + current.treble * 0.18;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [barCount, isPlaying]);

  return {
    metricsRef,
    isLiveAudio,
    ensureAudioGraph
  };
}
