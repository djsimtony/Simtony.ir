import React, { useEffect, useRef, useState } from 'react';

export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter';

interface SeasonalPrecipitationProps {
  isPlaying: boolean;
  isReactiveEnabled: boolean;
}

interface SeasonalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  rotation: number;
  rotSpeed: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  color: string;
}

const INTRO_SHOWER_DURATION_MS = 9500;

/**
 * Computes the global astronomical season from UTC date boundaries:
 * - Spring: Mar 20 – Jun 20 (Rain)
 * - Summer: Jun 21 – Sep 21 (Warm golden-rose light motes)
 * - Autumn: Sep 22 – Dec 20 (Orange, Yellow & Gold falling leaves)
 * - Winter: Dec 21 – Mar 19 (Snowflakes)
 */
export function getCurrentGlobalSeason(date: Date = new Date()): SeasonType {
  const month = date.getUTCMonth() + 1; // 1..12
  const day = date.getUTCDate(); // 1..31
  const mmdd = month * 100 + day;

  if (mmdd >= 320 && mmdd <= 620) return 'spring';
  if (mmdd >= 621 && mmdd <= 921) return 'summer';
  if (mmdd >= 922 && mmdd <= 1220) return 'autumn';
  return 'winter';
}

const AUTUMN_LEAF_COLORS = ['#f97316', '#f59e0b', '#fbbf24', '#fde047', '#fb923c'];
const WINTER_SNOW_COLORS = ['#ffffff', '#e0f2fe', '#bae6fd'];
const SPRING_RAIN_COLORS = ['#7dd3fc', '#bae6fd', '#e0f2fe'];
const SUMMER_MOTE_COLORS = ['#fbbf24', '#f472b6', '#fda4af', '#7dd3fc'];

function createParticle(
  season: SeasonType,
  width: number,
  height: number,
  spawnAnywhere = true
): SeasonalParticle {
  const x = Math.random() * width;
  const y = spawnAnywhere ? Math.random() * height : -36 - Math.random() * 80;

  if (season === 'spring') {
    return {
      x,
      y,
      vx: -0.55 - Math.random() * 0.45,
      vy: 4.8 + Math.random() * 3.2,
      size: 10 + Math.random() * 10,
      alpha: 0.24 + Math.random() * 0.24,
      rotation: -0.14,
      rotSpeed: 0,
      swayPhase: 0,
      swayFreq: 0,
      swayAmp: 0,
      color: SPRING_RAIN_COLORS[Math.floor(Math.random() * SPRING_RAIN_COLORS.length)]
    };
  }

  if (season === 'autumn') {
    return {
      x,
      y,
      vx: -0.14 + Math.random() * 0.28,
      vy: 0.55 + Math.random() * 0.65,
      size: 6.5 + Math.random() * 5.5,
      alpha: 0.45 + Math.random() * 0.3,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.024,
      swayPhase: Math.random() * Math.PI * 2,
      swayFreq: 0.7 + Math.random() * 0.75,
      swayAmp: 0.45 + Math.random() * 0.65,
      color: AUTUMN_LEAF_COLORS[Math.floor(Math.random() * AUTUMN_LEAF_COLORS.length)]
    };
  }

  if (season === 'summer') {
    return {
      x,
      y,
      vx: (Math.random() - 0.5) * 0.2,
      vy: 0.28 + Math.random() * 0.42,
      size: 2.2 + Math.random() * 2.8,
      alpha: 0.28 + Math.random() * 0.28,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.015,
      swayPhase: Math.random() * Math.PI * 2,
      swayFreq: 0.6 + Math.random() * 0.7,
      swayAmp: 0.25 + Math.random() * 0.45,
      color: SUMMER_MOTE_COLORS[Math.floor(Math.random() * SUMMER_MOTE_COLORS.length)]
    };
  }

  return {
    x,
    y,
    vx: (Math.random() - 0.5) * 0.16,
    vy: 0.45 + Math.random() * 0.65,
    size: 2.4 + Math.random() * 3.8,
    alpha: 0.34 + Math.random() * 0.34,
    rotation: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.012,
    swayPhase: Math.random() * Math.PI * 2,
    swayFreq: 0.6 + Math.random() * 0.9,
    swayAmp: 0.32 + Math.random() * 0.5,
    color: WINTER_SNOW_COLORS[Math.floor(Math.random() * WINTER_SNOW_COLORS.length)]
  };
}

function drawAutumnLeaf(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(size * 0.95, -size * 0.45, size * 0.95, size * 0.55, 0, size);
  ctx.bezierCurveTo(-size * 0.95, size * 0.55, -size * 0.95, -size * 0.45, 0, -size);
  ctx.fill();

  // Delicate center vein & stem
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.75);
  ctx.lineTo(0, size * 1.15);
  ctx.stroke();
}

function drawSnowflake(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string
) {
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.45);
  glow.addColorStop(0, color);
  glow.addColorStop(0.5, 'rgba(255, 255, 255, 0.55)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, size * 1.45, 0, Math.PI * 2);
  ctx.fill();

  if (size > 3.9) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 0.75;
    for (let a = 0; a < 3; a++) {
      const ang = (a * Math.PI) / 3;
      const dx = Math.cos(ang) * size * 0.85;
      const dy = Math.sin(ang) * size * 0.85;
      ctx.beginPath();
      ctx.moveTo(-dx, -dy);
      ctx.lineTo(dx, dy);
      ctx.stroke();
    }
  }
}

export const SeasonalPrecipitation: React.FC<SeasonalPrecipitationProps> = ({
  isPlaying,
  isReactiveEnabled
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [season, setSeason] = useState<SeasonType>(() => getCurrentGlobalSeason());
  const mountTimeRef = useRef<number | null>(null);
  const masterAlphaRef = useRef(0);
  const isPlayingRef = useRef(isPlaying);
  const isReactiveRef = useRef(isReactiveEnabled);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    isReactiveRef.current = isReactiveEnabled;
  }, [isReactiveEnabled]);

  // Keep synced with global UTC season clock
  useEffect(() => {
    const syncSeason = () => {
      const next = getCurrentGlobalSeason(new Date());
      setSeason((prev) => (prev === next ? prev : next));
    };
    const timer = window.setInterval(syncSeason, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
    };

    resize();
    window.addEventListener('resize', resize);

    const count =
      season === 'spring'
        ? width < 768
          ? 24
          : 34
        : width < 768
          ? 16
          : 22;

    const particles: SeasonalParticle[] = Array.from({ length: count }, () =>
      createParticle(season, width, height, true)
    );

    let rafId = 0;
    let lastMs = performance.now();

    const frame = (nowMs: number) => {
      if (mountTimeRef.current === null) {
        mountTimeRef.current = nowMs;
      }
      const elapsedSinceOpen = nowMs - mountTimeRef.current;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) * 0.001));
      lastMs = nowMs;

      const introActive = elapsedSinceOpen < INTRO_SHOWER_DURATION_MS;
      const introEnvelope = introActive
        ? Math.min(
            1,
            elapsedSinceOpen / 1100,
            Math.max(0, (INTRO_SHOWER_DURATION_MS - elapsedSinceOpen) / 2200)
          )
        : 0;
      const musicEnvelope = isPlayingRef.current
        ? isReactiveRef.current
          ? 1
          : 0.65
        : 0;

      const targetAlpha = Math.max(introEnvelope, musicEnvelope);
      masterAlphaRef.current +=
        (targetAlpha - masterAlphaRef.current) * Math.min(1, dt * 2.2);

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (masterAlphaRef.current > 0.01) {
        ctx.save();
        ctx.scale(dpr, dpr);

        const timeSec = nowMs * 0.001;
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const sway = p.swayAmp
            ? Math.sin(timeSec * p.swayFreq + p.swayPhase) * p.swayAmp
            : 0;

          p.x += (p.vx + sway) * dt * 60;
          p.y += p.vy * dt * 60;
          p.rotation += p.rotSpeed * dt * 60;

          if (p.y > height + 36 || p.x < -40 || p.x > width + 40) {
            particles[i] = createParticle(season, width, height, false);
            continue;
          }

          const nx = Math.abs(p.x - width * 0.5) / Math.max(1, width * 0.5);
          const ny = Math.abs(p.y - height * 0.5) / Math.max(1, height * 0.5);
          const centerDim = nx < 0.34 && ny < 0.44 ? 0.35 : 1;

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.globalAlpha = p.alpha * masterAlphaRef.current * centerDim;

          if (season === 'spring') {
            const grad = ctx.createLinearGradient(0, -p.size, 0, p.size * 0.4);
            grad.addColorStop(0, 'rgba(255,255,255,0)');
            grad.addColorStop(1, p.color);
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.25;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(0, -p.size);
            ctx.lineTo(0, p.size * 0.4);
            ctx.stroke();
          } else if (season === 'autumn') {
            const flutter = 0.55 + 0.45 * Math.cos(timeSec * 1.6 + p.swayPhase);
            ctx.scale(flutter, 1);
            drawAutumnLeaf(ctx, p.size, p.color);
          } else if (season === 'summer') {
            const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size * 2.2);
            glow.addColorStop(0, '#ffffff');
            glow.addColorStop(0.4, p.color);
            glow.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 2.2, 0, Math.PI * 2);
            ctx.fill();
          } else {
            drawSnowflake(ctx, p.size, p.color);
          }

          ctx.restore();
        }

        ctx.restore();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [season]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[5] h-full w-full"
    />
  );
};
