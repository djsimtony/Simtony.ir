import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type { GyroState } from '../../hooks/useDeviceGyroscope';
import type { AudioMetrics } from '../../types/mix';
import {
  buildPerimeterNodes,
  createFrameLightState,
  drawFrameLightLine
} from '../../utils/frameLightEffects';

interface RedIphone18ProMaxProps {
  isPlaying: boolean;
  isReactiveEnabled: boolean;
  isPortrait: boolean;
  metricsRef: React.MutableRefObject<AudioMetrics>;
  gyroRef: React.MutableRefObject<GyroState>;
  screenElRef: React.RefObject<HTMLDivElement | null>;
  onHardwareVolumeUp?: () => void;
  onHardwareVolumeDown?: () => void;
  onHardwareToggleMute?: () => void;
}

const SCREEN_Z = 0.121;
const PORTRAIT_CSS_W = 416;
const PORTRAIT_CSS_H = 900;
const LANDSCAPE_CSS_W = 900;
const LANDSCAPE_CSS_H = 416;

// Curated vivid light colors strictly excluding green
const RIM_COLOR_STOPS = [
  new THREE.Color('#ff2e93'), // Vivid Pink
  new THREE.Color('#38bdf8'), // Bright Sky Blue
  new THREE.Color('#f43f5e'), // Rose Crimson
  new THREE.Color('#60a5fa'), // Light Azure Blue
  new THREE.Color('#f59e0b'), // Warm Amber Gold
  new THREE.Color('#f472b6'), // Radiant Pink
  new THREE.Color('#7dd3fc')  // Ice Blue
];

function sampleNonGreenRimColor(phase: number, out: THREE.Color): THREE.Color {
  const n = RIM_COLOR_STOPS.length;
  const wrapped = ((phase % 1) + 1) % 1;
  const scaled = wrapped * n;
  const i0 = Math.floor(scaled) % n;
  const i1 = (i0 + 1) % n;
  const frac = scaled - Math.floor(scaled);
  return out.copy(RIM_COLOR_STOPS[i0]).lerp(RIM_COLOR_STOPS[i1], frac);
}

function createRoundedRectShape(width: number, height: number, radius: number) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

function createRoundedRectPath(width: number, height: number, radius: number) {
  const path = new THREE.Path();
  const x = -width / 2;
  const y = -height / 2;
  path.moveTo(x + radius, y);
  path.lineTo(x + width - radius, y);
  path.quadraticCurveTo(x + width, y, x + width, y + radius);
  path.lineTo(x + width, y + height - radius);
  path.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  path.lineTo(x + radius, y + height);
  path.quadraticCurveTo(x, y + height, x, y + height - radius);
  path.lineTo(x, y + radius);
  path.quadraticCurveTo(x, y, x + radius, y);
  return path;
}

function createCenteredExtrusion(
  width: number,
  height: number,
  radius: number,
  depth: number,
  bevelThickness = 0,
  bevelSize = 0
) {
  const shape = createRoundedRectShape(width, height, radius);
  const hasBevel = bevelSize > 0 && bevelThickness > 0;
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: hasBevel,
    bevelThickness,
    bevelSize,
    bevelSegments: hasBevel ? 8 : 1,
    curveSegments: 48
  });
  geom.translate(0, 0, -depth / 2);
  geom.computeVertexNormals();
  return geom;
}

// Create an ultra-thin hairline light ring sitting cleanly at the bezel seam (leaving the colored silicone phone body visible)
function createSlimFrameLightRingGeometry(
  outerW: number,
  outerH: number,
  outerR: number,
  innerW: number,
  innerH: number,
  innerR: number,
  texW: number,
  texH: number,
  insetPx: number
) {
  const shape = createRoundedRectShape(outerW, outerH, outerR);
  shape.holes.push(createRoundedRectPath(innerW, innerH, innerR));
  const geom = new THREE.ShapeGeometry(shape, 52);

  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  const insetU = insetPx / texW;
  const insetV = insetPx / texH;
  const spanU = 1 - 2 * insetU;
  const spanV = 1 - 2 * insetV;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, (x / outerW) * spanU + 0.5, (y / outerH) * spanV + 0.5);
  }
  uv.needsUpdate = true;
  return geom;
}

// Soft velvety micro-matte texture for tactile liquid silicone case feel
function createSiliconeMatteRoughnessMap(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const grain = ((x * 73 + y * 41 + x * y * 13) % 9) - 4;
      const val = Math.max(145, Math.min(176, 160 + grain));
      const idx = (y * size + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  return tex;
}

function buildScreenHomographyMatrix3d(
  cssW: number,
  cssH: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number
): string | null {
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;

  const det = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(det) < 1e-6) return null;

  const h20 = (dx3 * dy2 - dx2 * dy3) / det;
  const h21 = (dx1 * dy3 - dx3 * dy1) / det;

  const h00 = (x1 - x0 + x1 * h20) / cssW;
  const h10 = (y1 - y0 + y1 * h20) / cssW;
  const h01 = (x3 - x0 + x3 * h21) / cssH;
  const h11 = (y3 - y0 + y3 * h21) / cssH;
  const h20Scaled = h20 / cssW;
  const h21Scaled = h21 / cssH;

  const f = (n: number) => (Math.abs(n) < 1e-9 ? '0' : n.toFixed(7));

  return `matrix3d(${f(h00)},${f(h10)},0,${f(h20Scaled)},${f(h01)},${f(h11)},0,${f(h21Scaled)},0,0,1,0,${f(x0)},${f(y0)},0,1)`;
}

const CAMERA_LENS_OFFSETS: readonly [number, number][] = [
  [-0.22, 0.22],
  [-0.22, -0.22],
  [0.2, 0]
];

const SPEAKER_DOTS = [-0.62, -0.54, -0.46, -0.38, 0.38, 0.46, 0.54, 0.62];

export const RedIphone18ProMax: React.FC<RedIphone18ProMaxProps> = ({
  isPlaying,
  isReactiveEnabled,
  isPortrait,
  metricsRef,
  gyroRef,
  screenElRef,
  onHardwareVolumeUp,
  onHardwareVolumeDown,
  onHardwareToggleMute
}) => {
  const phoneGroupRef = useRef<THREE.Group>(null);
  const rimLightLeftRef = useRef<THREE.PointLight>(null);
  const rimLightRightRef = useRef<THREE.PointLight>(null);
  const rimLightTopRef = useRef<THREE.PointLight>(null);
  const rimLightBottomRef = useRef<THREE.PointLight>(null);
  const frameRingMeshRef = useRef<THREE.Mesh>(null);
  const actionBtnRef = useRef<THREE.Mesh>(null);
  const volUpBtnRef = useRef<THREE.Mesh>(null);
  const volDownBtnRef = useRef<THREE.Mesh>(null);
  const actionPressRef = useRef(0);
  const volUpPressRef = useRef(0);
  const volDownPressRef = useRef(0);
  const frameLightStateRef = useRef(createFrameLightState());
  const wasReactiveRef = useRef(false);
  const mountTimeRef = useRef<number | null>(null);
  const projectedOnceRef = useRef(false);

  const cornerTL = useMemo(() => new THREE.Vector3(), []);
  const cornerTR = useMemo(() => new THREE.Vector3(), []);
  const cornerBR = useMemo(() => new THREE.Vector3(), []);
  const cornerBL = useMemo(() => new THREE.Vector3(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  const texW = isPortrait ? 512 : 1024;
  const texH = isPortrait ? 1024 : 512;
  const ringInsetPx = 14;

  const { frameTexCanvas, frameLightTex } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = texW;
    canvas.height = texH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, texW, texH);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.needsUpdate = true;
    return { frameTexCanvas: canvas, frameLightTex: texture };
  }, [texW, texH]);

  useEffect(() => {
    return () => {
      frameLightTex.dispose();
    };
  }, [frameLightTex]);

  const perimeterNodes = useMemo(
    () => buildPerimeterNodes(texW, texH, 63, isPortrait, 180, ringInsetPx),
    [texW, texH, isPortrait]
  );

  useEffect(() => {
    if (!projectedOnceRef.current && screenElRef.current) {
      screenElRef.current.style.opacity = '0';
    }
  }, [screenElRef]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  const oledW = isPortrait ? 2.18 : 4.72;
  const oledH = isPortrait ? 4.72 : 2.18;

  const geometries = useMemo(() => {
    // Sleek classic iPhone 18 Pro Max dimensions so the colored silicone chassis frame stays slim and clean
    const bodyW = isPortrait ? 2.38 : 4.92;
    const bodyH = isPortrait ? 4.92 : 2.38;
    const glassW = isPortrait ? 2.26 : 4.8;
    const glassH = isPortrait ? 4.8 : 2.26;
    const bezelW = isPortrait ? 2.3 : 4.84;
    const bezelH = isPortrait ? 4.84 : 2.3;
    const screenW = isPortrait ? 2.18 : 4.72;
    const screenH = isPortrait ? 4.72 : 2.18;

    const chassis = createCenteredExtrusion(bodyW, bodyH, 0.31, 0.18, 0.022, 0.022);
    const backGlass = createCenteredExtrusion(glassW, glassH, 0.27, 0.012);
    const frontBezel = createCenteredExtrusion(bezelW, bezelH, 0.28, 0.016);
    const cameraPlateau = createCenteredExtrusion(0.94, 0.94, 0.19, 0.048, 0.022, 0.022);
    const oledBacking = new THREE.ShapeGeometry(
      createRoundedRectShape(screenW, screenH, 0.23),
      44
    );

    // Razor-thin hairline frame light strip seated cleanly on the bezel seam (leaving rose silicone body clear!)
    const ringOuterW = isPortrait ? 2.312 : 4.852;
    const ringOuterH = isPortrait ? 4.852 : 2.312;
    const ringInnerW = isPortrait ? 2.284 : 4.824;
    const ringInnerH = isPortrait ? 4.824 : 2.284;
    const frameLightRing = createSlimFrameLightRingGeometry(
      ringOuterW,
      ringOuterH,
      0.285,
      ringInnerW,
      ringInnerH,
      0.272,
      texW,
      texH,
      ringInsetPx
    );

    return { chassis, backGlass, frontBezel, cameraPlateau, oledBacking, frameLightRing };
  }, [isPortrait, texW, texH]);

  const siliconeRoughnessMap = useMemo(() => createSiliconeMatteRoughnessMap(), []);

  useEffect(() => {
    return () => {
      geometries.chassis.dispose();
      geometries.backGlass.dispose();
      geometries.frontBezel.dispose();
      geometries.cameraPlateau.dispose();
      geometries.oledBacking.dispose();
      geometries.frameLightRing.dispose();
    };
  }, [geometries]);

  useEffect(() => {
    return () => {
      siliconeRoughnessMap.dispose();
    };
  }, [siliconeRoughnessMap]);

  const setPointerCursor = (active: boolean) => {
    document.body.style.cursor = active ? 'pointer' : 'auto';
  };

  const handleActionPress = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    actionPressRef.current = 1;
    onHardwareToggleMute?.();
  };

  const handleVolUpPress = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    volUpPressRef.current = 1;
    onHardwareVolumeUp?.();
  };

  const handleVolDownPress = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    volDownPressRef.current = 1;
    onHardwareVolumeDown?.();
  };

  useFrame((state, delta) => {
    const group = phoneGroupRef.current;
    if (!group) return;

    const dt = Math.min(delta, 0.25);
    if (mountTimeRef.current === null) {
      mountTimeRef.current = performance.now();
    }
    const elapsedSec = (performance.now() - mountTimeRef.current) * 0.001;

    const rawT = Math.min(1, elapsedSec / 1.85);
    const ease = 1 - Math.pow(1 - rawT, 3);

    const startPosY = -0.3;
    const startPosZ = -1.4;
    const startRotX = 0.4;
    const startRotY = -0.75;
    const startRotZ = isPortrait ? -0.18 : 0.18;

    const { bass, mid, treble } = metricsRef.current;
    const midHigh = Math.min(1, mid * 0.56 + treble * 0.72);
    const time = state.clock.elapsedTime;
    const reactive = isPlaying && isReactiveEnabled;

    // Smooth hardware button depression spring-back
    actionPressRef.current = THREE.MathUtils.damp(actionPressRef.current, 0, 14, dt);
    volUpPressRef.current = THREE.MathUtils.damp(volUpPressRef.current, 0, 14, dt);
    volDownPressRef.current = THREE.MathUtils.damp(volDownPressRef.current, 0, 14, dt);

    if (isPortrait) {
      if (actionBtnRef.current) {
        actionBtnRef.current.position.x = -1.222 + actionPressRef.current * 0.012;
      }
      if (volUpBtnRef.current) {
        volUpBtnRef.current.position.x = -1.222 + volUpPressRef.current * 0.012;
      }
      if (volDownBtnRef.current) {
        volDownBtnRef.current.position.x = -1.222 + volDownPressRef.current * 0.012;
      }
    } else {
      if (actionBtnRef.current) {
        actionBtnRef.current.position.y = 1.222 - actionPressRef.current * 0.012;
      }
      if (volUpBtnRef.current) {
        volUpBtnRef.current.position.y = 1.222 - volUpPressRef.current * 0.012;
      }
      if (volDownBtnRef.current) {
        volDownBtnRef.current.position.y = 1.222 - volDownPressRef.current * 0.012;
      }
    }

    const targetZ = isPlaying ? (isPortrait ? 1.62 : 1.15) : 1.35;
    const floatY = reactive
      ? Math.sin(time * 1.25) * 0.042
      : isPortrait
        ? 0
        : Math.sin(time * 0.8) * 0.012;

    const pointerX = isPortrait ? 0 : state.pointer.x;
    const pointerY = isPortrait ? 0 : state.pointer.y;
    const useGyro = isPortrait && isReactiveEnabled && gyroRef.current.active;
    const gyroX = useGyro ? gyroRef.current.x : 0;
    const gyroY = useGyro ? gyroRef.current.y : 0;

    const settledRotX =
      -pointerY * 0.055 -
      gyroY * 0.24 +
      (reactive ? Math.sin(time * 0.9) * 0.022 - bass * 0.024 : 0);
    const settledRotY =
      pointerX * 0.08 +
      gyroX * 0.34 +
      (reactive ? Math.cos(time * 0.72) * 0.032 : 0);
    const settledRotZ =
      -gyroX * 0.055 + (reactive ? Math.sin(time * 0.6) * 0.01 : 0);

    const desiredY = THREE.MathUtils.lerp(startPosY, floatY, ease);
    const desiredZ = THREE.MathUtils.lerp(startPosZ, targetZ, ease);

    group.position.x = THREE.MathUtils.damp(group.position.x, 0, 5.5, dt);
    group.position.y = THREE.MathUtils.damp(group.position.y, desiredY, 5.5, dt);
    group.position.z = THREE.MathUtils.damp(group.position.z, desiredZ, 4.8, dt);

    group.rotation.x = THREE.MathUtils.damp(
      group.rotation.x,
      THREE.MathUtils.lerp(startRotX, settledRotX, ease),
      5.4,
      dt
    );
    group.rotation.y = THREE.MathUtils.damp(
      group.rotation.y,
      THREE.MathUtils.lerp(startRotY, settledRotY, ease),
      5.4,
      dt
    );
    group.rotation.z = THREE.MathUtils.damp(
      group.rotation.z,
      THREE.MathUtils.lerp(startRotZ, settledRotZ, ease),
      5.4,
      dt
    );

    const targetScale = THREE.MathUtils.lerp(0.88, 1, ease);
    const nextScale = THREE.MathUtils.damp(group.scale.x, targetScale, 5.5, dt);
    group.scale.setScalar(nextScale);

    // Synchronize world matrices & project the 4 OLED screen corners cleanly
    group.updateMatrixWorld(true);
    state.camera.updateMatrixWorld();

    const screenEl = screenElRef.current;
    const { width: viewW, height: viewH } = state.size;
    if (screenEl && viewW > 0 && viewH > 0) {
      const halfW = oledW * 0.5;
      const halfH = oledH * 0.5;

      cornerTL.set(-halfW, halfH, SCREEN_Z).applyMatrix4(group.matrixWorld).project(state.camera);
      cornerTR.set(halfW, halfH, SCREEN_Z).applyMatrix4(group.matrixWorld).project(state.camera);
      cornerBR.set(halfW, -halfH, SCREEN_Z).applyMatrix4(group.matrixWorld).project(state.camera);
      cornerBL.set(-halfW, -halfH, SCREEN_Z).applyMatrix4(group.matrixWorld).project(state.camera);

      if (cornerTL.z <= 1 && cornerTR.z <= 1 && cornerBR.z <= 1 && cornerBL.z <= 1) {
        const cssW = isPortrait ? PORTRAIT_CSS_W : LANDSCAPE_CSS_W;
        const cssH = isPortrait ? PORTRAIT_CSS_H : LANDSCAPE_CSS_H;

        const matrix3d = buildScreenHomographyMatrix3d(
          cssW,
          cssH,
          (cornerTL.x * 0.5 + 0.5) * viewW,
          (-cornerTL.y * 0.5 + 0.5) * viewH,
          (cornerTR.x * 0.5 + 0.5) * viewW,
          (-cornerTR.y * 0.5 + 0.5) * viewH,
          (cornerBR.x * 0.5 + 0.5) * viewW,
          (-cornerBR.y * 0.5 + 0.5) * viewH,
          (cornerBL.x * 0.5 + 0.5) * viewW,
          (-cornerBL.y * 0.5 + 0.5) * viewH
        );

        if (matrix3d) {
          screenEl.style.transform = matrix3d;
          if (!projectedOnceRef.current) {
            screenEl.style.opacity = '1';
            projectedOnceRef.current = true;
          }
        }
      }
    }

    // Drive the single delicate hairline RGBIC/JBL strip seated at the frame bezel seam
    if (reactive || wasReactiveRef.current) {
      drawFrameLightLine(
        frameTexCanvas,
        perimeterNodes,
        frameLightStateRef.current,
        metricsRef.current,
        time,
        dt,
        isPortrait,
        reactive
      );
      frameLightTex.needsUpdate = true;
      wasReactiveRef.current = reactive;
    }

    if (frameRingMeshRef.current) {
      frameRingMeshRef.current.visible = reactive;
    }

    if (screenEl) {
      screenEl.style.boxShadow = 'inset 0 0 24px rgba(0, 0, 0, 0.88)';
    }

    const colorPhase = time * (0.28 + midHigh * 0.16);
    const leftIntensity = isPortrait ? 4.8 + midHigh * 6.0 : 5.6 + mid * 10.5;
    const rightIntensity = isPortrait ? 4.8 + midHigh * 6.0 : 5.6 + treble * 11.5;
    const topIntensity = isPortrait ? 5.6 + mid * 10.5 : 4.4 + midHigh * 5.8;
    const bottomIntensity = isPortrait ? 5.6 + treble * 11.5 : 4.4 + midHigh * 5.8;

    if (rimLightLeftRef.current) {
      if (reactive) {
        rimLightLeftRef.current.color.copy(sampleNonGreenRimColor(colorPhase, tempColor));
        rimLightLeftRef.current.intensity = leftIntensity;
      } else {
        rimLightLeftRef.current.color.set('#ec4899');
        rimLightLeftRef.current.intensity = 2.8;
      }
    }
    if (rimLightRightRef.current) {
      if (reactive) {
        rimLightRightRef.current.color.copy(
          sampleNonGreenRimColor(colorPhase + 0.38, tempColor)
        );
        rimLightRightRef.current.intensity = rightIntensity;
      } else {
        rimLightRightRef.current.color.set('#38bdf8');
        rimLightRightRef.current.intensity = 2.4;
      }
    }
    if (rimLightTopRef.current) {
      if (reactive) {
        rimLightTopRef.current.color.copy(
          sampleNonGreenRimColor(colorPhase + 0.14, tempColor)
        );
        rimLightTopRef.current.intensity = topIntensity;
      } else {
        rimLightTopRef.current.color.set('#f472b6');
        rimLightTopRef.current.intensity = 1.5;
      }
    }
    if (rimLightBottomRef.current) {
      if (reactive) {
        rimLightBottomRef.current.color.copy(
          sampleNonGreenRimColor(colorPhase + 0.68, tempColor)
        );
        rimLightBottomRef.current.intensity = bottomIntensity;
      } else {
        rimLightBottomRef.current.color.set('#60a5fa');
        rimLightBottomRef.current.intensity = 1.5;
      }
    }
  });

  const plateauPosition: [number, number, number] = isPortrait
    ? [-0.45, 1.62, -0.133]
    : [-1.62, 0.45, -0.133];

  return (
    <>
      {/* Studio Rim Lights Aligned with Mid (Left/Top) vs High (Right/Bottom) */}
      <pointLight
        ref={rimLightLeftRef}
        position={[-2.2, 0.4, -1.7]}
        color="#ec4899"
        intensity={2.8}
        distance={13}
      />
      <pointLight
        ref={rimLightRightRef}
        position={[2.2, -0.4, -1.7]}
        color="#38bdf8"
        intensity={2.4}
        distance={13}
      />
      <pointLight
        ref={rimLightTopRef}
        position={[0.4, 2.5, -1.7]}
        color="#f472b6"
        intensity={1.5}
        distance={13}
      />
      <pointLight
        ref={rimLightBottomRef}
        position={[-0.4, -2.5, -1.7]}
        color="#60a5fa"
        intensity={1.5}
        distance={13}
      />

      <group
        ref={phoneGroupRef}
        position={[0, -0.3, -1.4]}
        rotation={[0.4, -0.75, isPortrait ? -0.18 : 0.18]}
        scale={0.88}
      >
        {/* Sleek Matte Rose-Pink Liquid Silicone iPhone 18 Pro Max Body (fully visible & clean) */}
        <mesh geometry={geometries.chassis}>
          <meshPhysicalMaterial
            color="#6f1947"
            metalness={0.02}
            roughness={0.56}
            roughnessMap={siliconeRoughnessMap}
            sheen={0.92}
            sheenRoughness={0.44}
            sheenColor="#fbcfe8"
            clearcoat={0.14}
            clearcoatRoughness={0.58}
            envMapIntensity={0.78}
          />
        </mesh>

        {/* Rear Matte Rose Silicone Back Panel */}
        <mesh geometry={geometries.backGlass} position={[0, 0, -0.112]}>
          <meshPhysicalMaterial
            color="#4a1030"
            metalness={0.02}
            roughness={0.68}
            roughnessMap={siliconeRoughnessMap}
            sheen={0.75}
            sheenRoughness={0.5}
            sheenColor="#f9a8d4"
          />
        </mesh>

        {/* Rear Pro Max Silicone Camera Plateau */}
        <group position={plateauPosition}>
          <mesh geometry={geometries.cameraPlateau}>
            <meshPhysicalMaterial
              color="#63153f"
              metalness={0.04}
              roughness={0.58}
              roughnessMap={siliconeRoughnessMap}
              sheen={0.85}
              sheenColor="#fbcfe8"
            />
          </mesh>
          {CAMERA_LENS_OFFSETS.map(([cx, cy], idx) => (
            <group key={idx} position={[cx, cy, -0.036]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.174, 0.178, 0.042, 40]} />
                <meshStandardMaterial color="#7e2252" metalness={0.35} roughness={0.42} />
              </mesh>
              <mesh position={[0, 0, -0.012]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.145, 0.145, 0.025, 36]} />
                <meshStandardMaterial color="#0b0610" metalness={0.2} roughness={0.75} />
              </mesh>
              <mesh position={[0, 0, -0.024]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.115, 0.115, 0.012, 32]} />
                <meshStandardMaterial
                  color="#18284e"
                  metalness={0.88}
                  roughness={0.04}
                  envMapIntensity={2.3}
                />
              </mesh>
              <mesh position={[0, 0, -0.028]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.042, 0.042, 0.008, 24]} />
                <meshStandardMaterial color="#030308" metalness={0.6} roughness={0.08} />
              </mesh>
            </group>
          ))}
          <mesh position={[0.2, 0.24, -0.028]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.072, 0.072, 0.01, 28]} />
            <meshStandardMaterial color="#521d3b" metalness={0.5} roughness={0.45} />
          </mesh>
          <mesh position={[0.2, 0.24, -0.032]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.058, 0.058, 0.012, 24]} />
            <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={0.22} />
          </mesh>
          <mesh position={[0.2, -0.24, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.062, 0.062, 0.014, 24]} />
            <meshStandardMaterial color="#09090f" metalness={0.55} roughness={0.15} />
          </mesh>
        </group>

        {/* Interactive Silicone-Molded Hardware Buttons: Action (Mute) + Volume Up / Down */}
        {isPortrait ? (
          <>
            {/* Top Single Action Button -> Mute Toggle */}
            <mesh ref={actionBtnRef} position={[-1.222, 1.15, 0]}>
              <boxGeometry args={[0.028, 0.18, 0.064]} />
              <meshPhysicalMaterial color="#7dd3fc" metalness={0.08} roughness={0.46} sheen={0.7} />
            </mesh>
            <mesh
              position={[-1.26, 1.15, 0]}
              onClick={handleActionPress}
              onPointerOver={(e) => {
                e.stopPropagation();
                setPointerCursor(true);
              }}
              onPointerOut={() => setPointerCursor(false)}
            >
              <boxGeometry args={[0.14, 0.28, 0.24]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {/* Volume Up Button */}
            <mesh ref={volUpBtnRef} position={[-1.222, 0.72, 0]}>
              <boxGeometry args={[0.028, 0.32, 0.064]} />
              <meshPhysicalMaterial color="#8c235a" metalness={0.04} roughness={0.52} sheen={0.8} />
            </mesh>
            <mesh
              position={[-1.26, 0.72, 0]}
              onClick={handleVolUpPress}
              onPointerOver={(e) => {
                e.stopPropagation();
                setPointerCursor(true);
              }}
              onPointerOut={() => setPointerCursor(false)}
            >
              <boxGeometry args={[0.14, 0.38, 0.24]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {/* Volume Down Button */}
            <mesh ref={volDownBtnRef} position={[-1.222, 0.3, 0]}>
              <boxGeometry args={[0.028, 0.32, 0.064]} />
              <meshPhysicalMaterial color="#8c235a" metalness={0.04} roughness={0.52} sheen={0.8} />
            </mesh>
            <mesh
              position={[-1.26, 0.3, 0]}
              onClick={handleVolDownPress}
              onPointerOver={(e) => {
                e.stopPropagation();
                setPointerCursor(true);
              }}
              onPointerOut={() => setPointerCursor(false)}
            >
              <boxGeometry args={[0.14, 0.38, 0.24]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            <mesh position={[1.222, 0.55, 0]}>
              <boxGeometry args={[0.026, 0.48, 0.064]} />
              <meshPhysicalMaterial color="#8c235a" metalness={0.04} roughness={0.52} sheen={0.8} />
            </mesh>
            <mesh position={[1.217, -0.92, 0]}>
              <boxGeometry args={[0.018, 0.36, 0.06]} />
              <meshPhysicalMaterial color="#420f2b" metalness={0.04} roughness={0.55} />
            </mesh>
            <mesh
              position={[0, -2.48, 0]}
              rotation={[0, 0, Math.PI / 2]}
              scale={[0.3, 1, 0.7]}
            >
              <capsuleGeometry args={[0.032, 0.2, 8, 16]} />
              <meshStandardMaterial color="#09090f" metalness={0.55} roughness={0.38} />
            </mesh>
            {SPEAKER_DOTS.map((xOff, idx) => (
              <mesh key={idx} position={[xOff, -2.484, 0]}>
                <cylinderGeometry args={[0.014, 0.014, 0.01, 14]} />
                <meshStandardMaterial color="#09090f" />
              </mesh>
            ))}
          </>
        ) : (
          <>
            {/* Top Single Action Button -> Mute Toggle */}
            <mesh ref={actionBtnRef} position={[-1.15, 1.222, 0]}>
              <boxGeometry args={[0.18, 0.028, 0.064]} />
              <meshPhysicalMaterial color="#7dd3fc" metalness={0.08} roughness={0.46} sheen={0.7} />
            </mesh>
            <mesh
              position={[-1.15, 1.26, 0]}
              onClick={handleActionPress}
              onPointerOver={(e) => {
                e.stopPropagation();
                setPointerCursor(true);
              }}
              onPointerOut={() => setPointerCursor(false)}
            >
              <boxGeometry args={[0.28, 0.14, 0.24]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {/* Volume Up Button */}
            <mesh ref={volUpBtnRef} position={[-0.72, 1.222, 0]}>
              <boxGeometry args={[0.32, 0.028, 0.064]} />
              <meshPhysicalMaterial color="#8c235a" metalness={0.04} roughness={0.52} sheen={0.8} />
            </mesh>
            <mesh
              position={[-0.72, 1.26, 0]}
              onClick={handleVolUpPress}
              onPointerOver={(e) => {
                e.stopPropagation();
                setPointerCursor(true);
              }}
              onPointerOut={() => setPointerCursor(false)}
            >
              <boxGeometry args={[0.38, 0.14, 0.24]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {/* Volume Down Button */}
            <mesh ref={volDownBtnRef} position={[-0.3, 1.222, 0]}>
              <boxGeometry args={[0.32, 0.028, 0.064]} />
              <meshPhysicalMaterial color="#8c235a" metalness={0.04} roughness={0.52} sheen={0.8} />
            </mesh>
            <mesh
              position={[-0.3, 1.26, 0]}
              onClick={handleVolDownPress}
              onPointerOver={(e) => {
                e.stopPropagation();
                setPointerCursor(true);
              }}
              onPointerOut={() => setPointerCursor(false)}
            >
              <boxGeometry args={[0.38, 0.14, 0.24]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            <mesh position={[-0.55, -1.222, 0]}>
              <boxGeometry args={[0.48, 0.026, 0.064]} />
              <meshPhysicalMaterial color="#8c235a" metalness={0.04} roughness={0.52} sheen={0.8} />
            </mesh>
            <mesh position={[0.92, -1.217, 0]}>
              <boxGeometry args={[0.36, 0.018, 0.06]} />
              <meshPhysicalMaterial color="#420f2b" metalness={0.04} roughness={0.55} />
            </mesh>
            <mesh position={[2.48, 0, 0]} scale={[0.3, 1, 0.7]}>
              <capsuleGeometry args={[0.032, 0.2, 8, 16]} />
              <meshStandardMaterial color="#09090f" metalness={0.55} roughness={0.38} />
            </mesh>
            {SPEAKER_DOTS.map((yOff, idx) => (
              <mesh key={idx} position={[2.484, yOff, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.014, 0.014, 0.01, 14]} />
                <meshStandardMaterial color="#09090f" />
              </mesh>
            ))}
          </>
        )}

        {/* Front Obsidian Ceramic Shield Bezel */}
        <mesh geometry={geometries.frontBezel} position={[0, 0, 0.112]}>
          <meshStandardMaterial
            color="#05050a"
            metalness={0.28}
            roughness={0.1}
            envMapIntensity={1.25}
          />
        </mesh>

        {/* Razor-Thin RGBIC/JBL Frame Seam Strip (sits delicately along bezel edge without covering silicone body) */}
        <mesh
          ref={frameRingMeshRef}
          geometry={geometries.frameLightRing}
          position={[0, 0, 0.1202]}
          visible={false}
        >
          <meshBasicMaterial
            map={frameLightTex}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>

        {/* OLED Display Backing Plane */}
        <mesh geometry={geometries.oledBacking} position={[0, 0, 0.1205]}>
          <meshBasicMaterial color="#100614" />
        </mesh>
      </group>
    </>
  );
};
