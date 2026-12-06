import type { AudioMetrics } from '../types/mix';

export interface PerimeterNode {
  x: number;
  y: number;
  u: number; // Normalized perimeter position [0, 1)
  zoneHighWeight: number; // 0 = pure MID zone, 1 = pure HIGH (treble) zone
}

// Curated RGBIC / JBL Pulse palette strictly excluding green tones
const RGBIC_PALETTE: readonly [number, number, number][] = [
  [255, 46, 147],  // Hot Pink (#ff2e93)
  [244, 63, 94],   // Rose Crimson (#f43f5e)
  [249, 115, 22],  // Warm Tangerine (#f97316)
  [251, 191, 36],  // Luminous Gold (#fbbf24)
  [236, 72, 153],  // Vivid Magenta Pink (#ec4899)
  [217, 70, 239],  // Electric Fuchsia (#d946ef)
  [96, 165, 250],  // Azure Blue (#60a5fa)
  [56, 189, 248],  // Bright Sky Blue (#38bdf8)
  [125, 211, 252]  // Ice Blue (#7dd3fc)
];

const EFFECT_COUNT = 6;
const EFFECT_MIN_SWITCH_SEC = 7.4;
const EFFECT_MAX_SEC = 10.0;
const EFFECT_CROSSFADE_SEC = 1.15;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function sampleRgbicColor(
  phase: number,
  out: [number, number, number]
): [number, number, number] {
  const n = RGBIC_PALETTE.length;
  const wrapped = ((phase % 1) + 1) % 1;
  const scaled = wrapped * n;
  const i0 = Math.floor(scaled) % n;
  const i1 = (i0 + 1) % n;
  const frac = scaled - Math.floor(scaled);
  const c0 = RGBIC_PALETTE[i0];
  const c1 = RGBIC_PALETTE[i1];
  out[0] = c0[0] + (c1[0] - c0[0]) * frac;
  out[1] = c0[1] + (c1[1] - c0[1]) * frac;
  out[2] = c0[2] + (c1[2] - c0[2]) * frac;
  return out;
}

export function buildPerimeterNodes(
  width: number,
  height: number,
  radius: number,
  isPortrait: boolean,
  count = 180,
  insetPx = 10
): PerimeterNode[] {
  const inset = insetPx;
  const left = inset;
  const top = inset;
  const right = width - inset;
  const bottom = height - inset;
  const cr = Math.max(4, radius - inset * 0.5);

  const sh = Math.max(1, right - left - 2 * cr);
  const sv = Math.max(1, bottom - top - 2 * cr);
  const ca = Math.PI * 0.5 * cr;
  const total = 2 * sh + 2 * sv + 4 * ca;

  const nodes: PerimeterNode[] = [];

  for (let i = 0; i < count; i++) {
    const u = i / count;
    let d = u * total;
    let x = left + cr;
    let y = top;

    if (d < sh) {
      x = left + cr + d;
      y = top;
    } else if ((d -= sh) < ca) {
      const a = -Math.PI * 0.5 + d / cr;
      x = right - cr + Math.cos(a) * cr;
      y = top + cr + Math.sin(a) * cr;
    } else if ((d -= ca) < sv) {
      x = right;
      y = top + cr + d;
    } else if ((d -= sv) < ca) {
      const a = d / cr;
      x = right - cr + Math.cos(a) * cr;
      y = bottom - cr + Math.sin(a) * cr;
    } else if ((d -= ca) < sh) {
      x = right - cr - d;
      y = bottom;
    } else if ((d -= sh) < ca) {
      const a = Math.PI * 0.5 + d / cr;
      x = left + cr + Math.cos(a) * cr;
      y = bottom - cr + Math.sin(a) * cr;
    } else if ((d -= ca) < sv) {
      x = left;
      y = bottom - cr - d;
    } else {
      d -= sv;
      const a = Math.PI + d / cr;
      x = left + cr + Math.cos(a) * cr;
      y = top + cr + Math.sin(a) * cr;
    }

    // Portrait: TOP half = MID (0), BOTTOM half = HIGH (1)
    // Landscape: LEFT half = MID (0), RIGHT half = HIGH (1)
    const axisNorm = isPortrait ? y / height : x / width;
    const zoneHighWeight = clamp01((axisNorm - 0.5) * 4.2 + 0.5);

    nodes.push({ x, y, u, zoneHighWeight });
  }

  return nodes;
}

export interface FrameLightControllerState {
  currentEffect: number;
  prevEffect: number;
  lastSwitchTime: number;
  phase: number;
  highSparkAccum: number;
}

export function createFrameLightState(): FrameLightControllerState {
  return {
    currentEffect: 0,
    prevEffect: 0,
    lastSwitchTime: 0,
    phase: 0,
    highSparkAccum: 0
  };
}

interface SegmentEval {
  r: number;
  g: number;
  b: number;
  alpha: number;
  thickness: number;
}

const tmpRgbA: [number, number, number] = [255, 46, 147];
const tmpRgbB: [number, number, number] = [56, 189, 248];
const evalCurr: SegmentEval = { r: 255, g: 46, b: 147, alpha: 1, thickness: 3 };
const evalPrev: SegmentEval = { r: 255, g: 46, b: 147, alpha: 1, thickness: 3 };

function shortestLoopDist(a: number, b: number): number {
  const diff = Math.abs(a - b) % 1;
  return diff > 0.5 ? 1 - diff : diff;
}

function evaluateEffectAtNode(
  effectId: number,
  node: PerimeterNode,
  time: number,
  phase: number,
  midVal: number,
  highVal: number,
  midBin: number,
  highBin: number,
  isPortrait: boolean,
  width: number,
  height: number,
  out: SegmentEval
): void {
  const wH = node.zoneHighWeight;
  const wM = 1 - wH;
  const localDrive = clamp01(midVal * wM + highVal * wH);
  const localBin = clamp01(midBin * wM + highBin * wH);

  // Normalized distance from Mid pole vs High pole along active orientation
  const axis01 = isPortrait ? node.y / height : node.x / width;

  switch (effectId) {
    case 0: {
      // 1) RGBIC Rainbow Flow (No Green) — full continuous spectrum gliding with Mid/High modulation
      const color = sampleRgbicColor(node.u * 2.2 - phase * 0.28, tmpRgbA);
      const sparkle =
        wH * Math.pow(highVal, 1.5) * (0.5 + 0.5 * Math.sin(node.u * 88 + time * 18));
      out.r = color[0] + (255 - color[0]) * sparkle * 0.72;
      out.g = color[1] + (255 - color[1]) * sparkle * 0.72;
      out.b = color[2] + (255 - color[2]) * sparkle * 0.72;
      out.alpha = clamp01(0.45 + localDrive * 0.55 + sparkle * 0.25);
      out.thickness = 3.2 + localDrive * 3.8 + localBin * 1.6;
      break;
    }

    case 1: {
      // 2) JBL Dual Comet Chase — Warm Rose/Gold Mid Comet vs Electric Sky/White High Comet
      const headA = (phase * 0.42) % 1;
      const headB = (headA + 0.5) % 1;
      const dA = (node.u - headA + 1) % 1;
      const dB = (node.u - headB + 1) % 1;

      const tailA = Math.pow(clamp01(1 - dA / 0.28), 2.0) * (0.45 + midVal * 0.75);
      const tailB = Math.pow(clamp01(1 - dB / 0.28), 2.0) * (0.45 + highVal * 0.75);
      const ambient = 0.14 + localDrive * 0.28;

      const cMid = sampleRgbicColor(0.06 + midVal * 0.22, tmpRgbA);
      const cHigh = sampleRgbicColor(0.76 + highVal * 0.14, tmpRgbB);

      const sum = tailA + tailB + 0.001;
      out.r =
        (cMid[0] * tailA + cHigh[0] * tailB + (cMid[0] * wM + cHigh[0] * wH) * ambient) /
        (sum + ambient);
      out.g =
        (cMid[1] * tailA + cHigh[1] * tailB + (cMid[1] * wM + cHigh[1] * wH) * ambient) /
        (sum + ambient);
      out.b =
        (cMid[2] * tailA + cHigh[2] * tailB + (cMid[2] * wM + cHigh[2] * wH) * ambient) /
        (sum + ambient);

      const tipBoost = Math.pow(Math.max(tailA, tailB), 2.8);
      out.r = out.r + (255 - out.r) * tipBoost * 0.65;
      out.g = out.g + (255 - out.g) * tipBoost * 0.65;
      out.b = out.b + (255 - out.b) * tipBoost * 0.65;
      out.alpha = clamp01(ambient + Math.max(tailA, tailB) * 0.92);
      out.thickness = 2.6 + Math.max(tailA, tailB) * 4.4 + localDrive * 1.6;
      break;
    }

    case 2: {
      // 3) JBL Pulse Split Equalizer — Mid pole radiates from Left/Top; High pole radiates from Right/Bottom
      const midFill = clamp01(0.18 + midVal * 0.44 + midBin * 0.16);
      const highFill = clamp01(0.18 + highVal * 0.44 + highBin * 0.16);

      const midZoneHit =
        axis01 < 0.5 ? clamp01(1 - (axis01 - midFill * 0.95) * 7.5) : 0;
      const highZoneHit =
        axis01 >= 0.5 ? clamp01(1 - (1 - axis01 - highFill * 0.95) * 7.5) : 0;
      const meter = Math.max(midZoneHit, highZoneHit);

      const cMid = sampleRgbicColor(0.02 + axis01 * 0.48 + time * 0.05, tmpRgbA);
      const cHigh = sampleRgbicColor(0.68 + (1 - axis01) * 0.28 + time * 0.05, tmpRgbB);

      out.r = cMid[0] * wM + cHigh[0] * wH;
      out.g = cMid[1] * wM + cHigh[1] * wH;
      out.b = cMid[2] * wM + cHigh[2] * wH;
      out.alpha = clamp01(0.18 + meter * 0.82);
      out.thickness = 2.4 + meter * 4.8;
      break;
    }

    case 3: {
      // 4) RGBIC Pixel Marquee — Crisp addressable LED blocks marching with Hi-Hat sparkle
      const segs = 16;
      const pos = (((node.u * segs + phase * 1.9) % segs) + segs) % segs;
      const idx = Math.floor(pos);
      const inSeg = pos - idx;
      const blockMask =
        inSeg < 0.58 ? clamp01(Math.sin((inSeg / 0.58) * Math.PI) * 1.65) : 0.08;

      const color = sampleRgbicColor(idx / segs + phase * 0.08, tmpRgbA);
      const hiFlash =
        wH > 0.35 && highVal > 0.38 && (idx + Math.floor(time * 12)) % 3 === 0
          ? highVal * 0.85
          : 0;

      out.r = color[0] + (255 - color[0]) * hiFlash;
      out.g = color[1] + (255 - color[1]) * hiFlash;
      out.b = color[2] + (255 - color[2]) * hiFlash;
      out.alpha = clamp01(blockMask * (0.48 + localDrive * 0.52) + hiFlash * 0.4);
      out.thickness = 2.6 + blockMask * (2.2 + localDrive * 3.2);
      break;
    }

    case 4: {
      // 5) Liquid Neon Aurora Wave — Smooth organic overlapping RGBIC waves driven by Mid vs High
      const waveA = 0.5 + 0.5 * Math.sin(node.u * Math.PI * 4 - phase * 2.1);
      const waveB = 0.5 + 0.5 * Math.cos(node.u * Math.PI * 6 + phase * 1.6);
      const blend = clamp01(waveA * 0.58 + waveB * 0.42);

      const cMid = sampleRgbicColor(0.0 + waveA * 0.42 + time * 0.04, tmpRgbA);
      const cHigh = sampleRgbicColor(0.55 + waveB * 0.36 + time * 0.04, tmpRgbB);

      out.r = cMid[0] * wM + cHigh[0] * wH;
      out.g = cMid[1] * wM + cHigh[1] * wH;
      out.b = cMid[2] * wM + cHigh[2] * wH;
      out.alpha = clamp01(0.28 + blend * (0.44 + localDrive * 0.42));
      out.thickness = 2.8 + blend * 2.8 + localDrive * 2.8;
      break;
    }

    default: {
      // 6) Beat Bounce Collision — Mid & High pulses converge toward midpoint & flash together
      const sweep = Math.abs(((phase * 0.55) % 2) - 1);
      const dMidPulse = Math.abs(axis01 - sweep * 0.52);
      const dHighPulse = Math.abs(axis01 - (1 - sweep * 0.52));
      const beamM = Math.exp(-dMidPulse * dMidPulse * 55) * (0.55 + midVal * 0.65);
      const beamH = Math.exp(-dHighPulse * dHighPulse * 55) * (0.55 + highVal * 0.65);
      const collisionFlash =
        sweep > 0.82
          ? Math.pow((sweep - 0.82) / 0.18, 1.5) * Math.exp(-Math.pow(axis01 - 0.5, 2) * 32)
          : 0;

      const cMid = sampleRgbicColor(0.1 + midVal * 0.25, tmpRgbA);
      const cHigh = sampleRgbicColor(0.75 + highVal * 0.18, tmpRgbB);
      const mTotal = clamp01(beamM + beamH + collisionFlash);

      out.r = (cMid[0] * beamM + cHigh[0] * beamH + 255 * collisionFlash) / (mTotal + 0.001);
      out.g = (cMid[1] * beamM + cHigh[1] * beamH + 255 * collisionFlash) / (mTotal + 0.001);
      out.b = (cMid[2] * beamM + cHigh[2] * beamH + 255 * collisionFlash) / (mTotal + 0.001);
      out.alpha = clamp01(0.22 + mTotal * 0.85);
      out.thickness = 2.8 + mTotal * 4.6 + localDrive * 1.4;
      break;
    }
  }
}

export function drawFrameLightLine(
  canvas: HTMLCanvasElement,
  nodes: PerimeterNode[],
  state: FrameLightControllerState,
  metrics: AudioMetrics,
  time: number,
  dt: number,
  isPortrait: boolean,
  active: boolean
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;

  // Solid black emissive base ensures unlit silicone areas have zero stray emission
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  if (!active || nodes.length < 4) return;

  const mid = clamp01(metrics.mid * 1.18);
  const high = clamp01(metrics.treble * 1.32);
  const midHigh = clamp01(mid * 0.5 + high * 0.58);

  if (state.lastSwitchTime === 0) {
    state.lastSwitchTime = time;
  }

  state.phase += dt * (0.48 + mid * 0.52 + high * 0.68);

  // Auto-switch RGBIC/JBL effect every 10s (or on strong rhythmic peaks after 7.4s)
  const sinceSwitch = time - state.lastSwitchTime;
  const rhythmTrigger =
    sinceSwitch >= EFFECT_MIN_SWITCH_SEC && mid + high > 1.22;
  if (sinceSwitch >= EFFECT_MAX_SEC || rhythmTrigger) {
    state.prevEffect = state.currentEffect;
    state.currentEffect = (state.currentEffect + 1) % EFFECT_COUNT;
    state.lastSwitchTime = time;
  }

  const blendT = clamp01((time - state.lastSwitchTime) / EFFECT_CROSSFADE_SEC);
  const inTransition = blendT < 1 && state.prevEffect !== state.currentEffect;

  const bins = metrics.bins;
  const len = bins.length;
  const midBin =
    len > 8
      ? ((bins[Math.floor(len * 0.35)] ?? 0.2) + (bins[Math.floor(len * 0.5)] ?? 0.2)) * 0.5
      : mid;
  const highBin =
    len > 8
      ? ((bins[Math.floor(len * 0.72)] ?? 0.2) + (bins[Math.floor(len * 0.9)] ?? 0.2)) * 0.5
      : high;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const count = nodes.length;

  for (let i = 0; i < count; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % count];
    if (shortestLoopDist(a.u, b.u) > 0.2) continue;

    evaluateEffectAtNode(
      state.currentEffect,
      a,
      time,
      state.phase,
      mid,
      high,
      midBin,
      highBin,
      isPortrait,
      w,
      h,
      evalCurr
    );

    let r = evalCurr.r;
    let g = evalCurr.g;
    let bl = evalCurr.b;
    let alpha = evalCurr.alpha;
    let thickness = evalCurr.thickness;

    if (inTransition) {
      evaluateEffectAtNode(
        state.prevEffect,
        a,
        time,
        state.phase,
        mid,
        high,
        midBin,
        highBin,
        isPortrait,
        w,
        h,
        evalPrev
      );
      r = evalPrev.r + (evalCurr.r - evalPrev.r) * blendT;
      g = evalPrev.g + (evalCurr.g - evalPrev.g) * blendT;
      bl = evalPrev.b + (evalCurr.b - evalPrev.b) * blendT;
      alpha = evalPrev.alpha + (evalCurr.alpha - evalPrev.alpha) * blendT;
      thickness = evalPrev.thickness + (evalCurr.thickness - evalPrev.thickness) * blendT;
    }

    const rInt = Math.round(r);
    const gInt = Math.round(g);
    const bInt = Math.round(bl);

    // Delicate luminous RGBIC aura & crisp core along thin bezel ring
    ctx.strokeStyle = `rgba(${rInt}, ${gInt}, ${bInt}, ${(alpha * (0.42 + midHigh * 0.25)).toFixed(3)})`;
    ctx.lineWidth = thickness * 3.0;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${Math.min(255, rInt + 40)}, ${Math.min(255, gInt + 40)}, ${Math.min(255, bInt + 40)}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = thickness * 1.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  ctx.restore();
}
