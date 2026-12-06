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
const EFFECT_CROSSFADE_SEC = 1.25;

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
  count = 220,
  insetPx = 11.1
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
    const zoneHighWeight = clamp01((axisNorm - 0.5) * 4.0 + 0.5);

    nodes.push({ x, y, u, zoneHighWeight });
  }

  return nodes;
}

export interface FrameLightControllerState {
  currentEffect: number;
  prevEffect: number;
  lastSwitchTime: number;
  phase: number;
}

export function createFrameLightState(): FrameLightControllerState {
  return {
    currentEffect: 0,
    prevEffect: 0,
    lastSwitchTime: 0,
    phase: 0
  };
}

interface SegmentEval {
  r: number;
  g: number;
  b: number;
  intensity: number;
}

const tmpRgbA: [number, number, number] = [255, 46, 147];
const tmpRgbB: [number, number, number] = [56, 189, 248];
const evalCurr: SegmentEval = { r: 255, g: 46, b: 147, intensity: 1 };
const evalPrev: SegmentEval = { r: 255, g: 46, b: 147, intensity: 1 };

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
      // 1) Silk Spectrum Flow (No Green) — continuous velvet gradient gliding softly with Mid/High
      const color = sampleRgbicColor(node.u * 1.8 - phase * 0.24, tmpRgbA);
      const satinWave =
        0.5 + 0.5 * Math.sin(node.u * Math.PI * 4 - phase * 1.45);
      const pearlSheen = wH * Math.pow(highVal, 1.35) * satinWave * 0.45;
      out.r = color[0] + (255 - color[0]) * pearlSheen;
      out.g = color[1] + (255 - color[1]) * pearlSheen;
      out.b = color[2] + (255 - color[2]) * pearlSheen;
      out.intensity = clamp01(0.42 + localDrive * 0.44 + satinWave * 0.16);
      break;
    }

    case 1: {
      // 2) Soft Dual Comet Glide — Long diffused Rose/Gold Mid & Sky/Pearl High sweeps
      const headA = (phase * 0.36) % 1;
      const headB = (headA + 0.5) % 1;
      const dA = (node.u - headA + 1) % 1;
      const dB = (node.u - headB + 1) % 1;

      const tailA = Math.pow(clamp01(1 - dA / 0.36), 1.85) * (0.48 + midVal * 0.58);
      const tailB = Math.pow(clamp01(1 - dB / 0.36), 1.85) * (0.48 + highVal * 0.58);
      const ambient = 0.2 + localDrive * 0.22;

      const cMid = sampleRgbicColor(0.06 + midVal * 0.2, tmpRgbA);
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

      const tipGlow = Math.pow(Math.max(tailA, tailB), 2.4) * 0.42;
      out.r = out.r + (255 - out.r) * tipGlow;
      out.g = out.g + (255 - out.g) * tipGlow;
      out.b = out.b + (255 - out.b) * tipGlow;
      out.intensity = clamp01(ambient + Math.max(tailA, tailB) * 0.85);
      break;
    }

    case 2: {
      // 3) Diffused Split Equalizer — Soft Mid glow from Left/Top vs High glow from Right/Bottom
      const midFill = clamp01(0.24 + midVal * 0.42 + midBin * 0.16);
      const highFill = clamp01(0.24 + highVal * 0.42 + highBin * 0.16);

      const midZoneHit =
        axis01 < 0.5 ? clamp01(1 - (axis01 - midFill * 0.96) * 5.2) : 0;
      const highZoneHit =
        axis01 >= 0.5 ? clamp01(1 - (1 - axis01 - highFill * 0.96) * 5.2) : 0;
      const meter = Math.max(midZoneHit, highZoneHit);

      const cMid = sampleRgbicColor(0.02 + axis01 * 0.44 + time * 0.04, tmpRgbA);
      const cHigh = sampleRgbicColor(0.68 + (1 - axis01) * 0.26 + time * 0.04, tmpRgbB);

      out.r = cMid[0] * wM + cHigh[0] * wH;
      out.g = cMid[1] * wM + cHigh[1] * wH;
      out.b = cMid[2] * wM + cHigh[2] * wH;
      out.intensity = clamp01(0.22 + meter * 0.78);
      break;
    }

    case 3: {
      // 4) Velvet Neon Satin Ribbon — Seamless silky waves (completely bead-free & SMD-free)
      const wave1 = 0.5 + 0.5 * Math.sin(node.u * Math.PI * 2 + phase * 1.35);
      const wave2 = 0.5 + 0.5 * Math.cos(node.u * Math.PI * 4 - phase * 0.95);
      const silkWave = clamp01(wave1 * 0.62 + wave2 * 0.38);

      const cMid = sampleRgbicColor(0.08 + wave1 * 0.34 + time * 0.03, tmpRgbA);
      const cHigh = sampleRgbicColor(0.62 + wave2 * 0.3 + time * 0.03, tmpRgbB);
      const shimmer = wH * Math.pow(highVal, 1.4) * silkWave * 0.35;

      out.r = cMid[0] * wM + cHigh[0] * wH;
      out.g = cMid[1] * wM + cHigh[1] * wH;
      out.b = cMid[2] * wM + cHigh[2] * wH;
      out.r += (255 - out.r) * shimmer;
      out.g += (255 - out.g) * shimmer;
      out.b += (255 - out.b) * shimmer;
      out.intensity = clamp01(0.28 + silkWave * (0.38 + localDrive * 0.36));
      break;
    }

    case 4: {
      // 5) Liquid Neon Aurora — Organic slow-breathing layered waves driven by Mid vs High
      const waveA = 0.5 + 0.5 * Math.sin(node.u * Math.PI * 4 - phase * 1.7);
      const waveB = 0.5 + 0.5 * Math.cos(node.u * Math.PI * 6 + phase * 1.25);
      const blend = clamp01(waveA * 0.56 + waveB * 0.44);

      const cMid = sampleRgbicColor(0.0 + waveA * 0.4 + time * 0.035, tmpRgbA);
      const cHigh = sampleRgbicColor(0.56 + waveB * 0.34 + time * 0.035, tmpRgbB);

      out.r = cMid[0] * wM + cHigh[0] * wH;
      out.g = cMid[1] * wM + cHigh[1] * wH;
      out.b = cMid[2] * wM + cHigh[2] * wH;
      out.intensity = clamp01(0.32 + blend * (0.4 + localDrive * 0.36));
      break;
    }

    default: {
      // 6) Beat Horizon Bloom — Broad Gaussian Mid & High sweeps meeting cleanly at center
      const sweep = Math.abs(((phase * 0.48) % 2) - 1);
      const dMidPulse = Math.abs(axis01 - sweep * 0.52);
      const dHighPulse = Math.abs(axis01 - (1 - sweep * 0.52));
      const beamM = Math.exp(-dMidPulse * dMidPulse * 28) * (0.55 + midVal * 0.58);
      const beamH = Math.exp(-dHighPulse * dHighPulse * 28) * (0.55 + highVal * 0.58);
      const collisionBloom =
        sweep > 0.78
          ? Math.pow((sweep - 0.78) / 0.22, 1.4) * Math.exp(-Math.pow(axis01 - 0.5, 2) * 18) * 0.72
          : 0;

      const cMid = sampleRgbicColor(0.1 + midVal * 0.24, tmpRgbA);
      const cHigh = sampleRgbicColor(0.75 + highVal * 0.18, tmpRgbB);
      const mTotal = clamp01(beamM + beamH + collisionBloom);

      out.r = (cMid[0] * beamM + cHigh[0] * beamH + 255 * collisionBloom) / (mTotal + 0.001);
      out.g = (cMid[1] * beamM + cHigh[1] * beamH + 255 * collisionBloom) / (mTotal + 0.001);
      out.b = (cMid[2] * beamM + cHigh[2] * beamH + 255 * collisionBloom) / (mTotal + 0.001);
      out.intensity = clamp01(0.24 + mTotal * 0.78);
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

  // Solid black emissive base (invisible under AdditiveBlending)
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  if (!active || nodes.length < 4) return;

  const mid = clamp01(metrics.mid * 1.15);
  const high = clamp01(metrics.treble * 1.28);
  const midHigh = clamp01(mid * 0.5 + high * 0.55);

  if (state.lastSwitchTime === 0) {
    state.lastSwitchTime = time;
  }

  state.phase += dt * (0.44 + mid * 0.48 + high * 0.62);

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

  const count = nodes.length;
  const colorsR = new Float32Array(count);
  const colorsG = new Float32Array(count);
  const colorsB = new Float32Array(count);
  const intensities = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const a = nodes[i];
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
      colorsR[i] = evalPrev.r + (evalCurr.r - evalPrev.r) * blendT;
      colorsG[i] = evalPrev.g + (evalCurr.g - evalPrev.g) * blendT;
      colorsB[i] = evalPrev.b + (evalCurr.b - evalPrev.b) * blendT;
      intensities[i] = evalPrev.intensity + (evalCurr.intensity - evalPrev.intensity) * blendT;
    } else {
      colorsR[i] = evalCurr.r;
      colorsG[i] = evalCurr.g;
      colorsB[i] = evalCurr.b;
      intensities[i] = evalCurr.intensity;
    }
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Three opaque premultiplied concentric diffuser passes (outer -> mid -> satin core)
  // Drawing opaque rgb() strokes avoids alpha-overlap "beads" or exposed SMD LED dots completely.
  const passes: readonly { width: number; gain: number; pastelMix: number }[] = [
    { width: 9.4 + midHigh * 1.4, gain: 0.4, pastelMix: 0 },
    { width: 5.8 + midHigh * 0.8, gain: 0.74, pastelMix: 0.1 },
    { width: 2.8 + midHigh * 0.4, gain: 0.96, pastelMix: 0.28 }
  ];

  for (let p = 0; p < passes.length; p++) {
    const pass = passes[p];
    ctx.lineWidth = pass.width;

    for (let i = 0; i < count; i++) {
      const a = nodes[i];
      const nextIdx = (i + 1) % count;
      const b = nodes[nextIdx];
      if (shortestLoopDist(a.u, b.u) > 0.2) continue;

      const avgInt = (intensities[i] + intensities[nextIdx]) * 0.5;
      const lum = clamp01(avgInt * pass.gain);
      const rAvg = (colorsR[i] + colorsR[nextIdx]) * 0.5;
      const gAvg = (colorsG[i] + colorsG[nextIdx]) * 0.5;
      const bAvg = (colorsB[i] + colorsB[nextIdx]) * 0.5;

      const rOut = Math.round((rAvg + (255 - rAvg) * pass.pastelMix) * lum);
      const gOut = Math.round((gAvg + (255 - gAvg) * pass.pastelMix) * lum);
      const bOut = Math.round((bAvg + (255 - bAvg) * pass.pastelMix) * lum);

      ctx.strokeStyle = `rgb(${rOut}, ${gOut}, ${bOut})`;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  ctx.restore();
}
