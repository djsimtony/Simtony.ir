import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useDeviceGyroscope } from '../../hooks/useDeviceGyroscope';
import type { AudioMetrics } from '../../types/mix';

interface RedIphone18ProMaxProps {
  isPlaying: boolean;
  isReactiveEnabled: boolean;
  isPortrait: boolean;
  metricsRef: React.MutableRefObject<AudioMetrics>;
  screenElRef: React.RefObject<HTMLDivElement | null>;
}

const SCREEN_Z = 0.121;
const PORTRAIT_CSS_W = 416;
const PORTRAIT_CSS_H = 900;
const LANDSCAPE_CSS_W = 900;
const LANDSCAPE_CSS_H = 416;

// Curated vivid light colors around the phone during playback (strictly NO green)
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

function createCenteredExtrusion(
  width: number,
  height: number,
  radius: number,
  depth: number,
  bevel = false
) {
  const shape = createRoundedRectShape(width, height, radius);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel,
    bevelThickness: bevel ? 0.022 : 0,
    bevelSize: bevel ? 0.022 : 0,
    bevelSegments: bevel ? 8 : 1,
    curveSegments: 48
  });
  geom.translate(0, 0, -depth / 2);
  geom.computeVertexNormals();
  return geom;
}

function createBrushedTitaniumRoughnessMap(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const streak = Math.sin(y * 1.73) * 8 + Math.cos(y * 4.19) * 5;
    for (let x = 0; x < size; x++) {
      const micro = ((x * 37 + y * 17) % 13) - 6;
      const val = Math.max(150, Math.min(225, Math.round(186 + streak + micro * 0.6)));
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
  tex.repeat.set(6, 3);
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
  screenElRef
}) => {
  const phoneGroupRef = useRef<THREE.Group>(null);
  const rimLightLeftRef = useRef<THREE.PointLight>(null);
  const rimLightRightRef = useRef<THREE.PointLight>(null);
  const rimLightTopRef = useRef<THREE.PointLight>(null);
  const rimLightBottomRef = useRef<THREE.PointLight>(null);
  const frontBezelMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const mountTimeRef = useRef<number | null>(null);
  const projectedOnceRef = useRef(false);
  const { gyroRef } = useDeviceGyroscope(isPortrait && isReactiveEnabled);

  const cornerTL = useMemo(() => new THREE.Vector3(), []);
  const cornerTR = useMemo(() => new THREE.Vector3(), []);
  const cornerBR = useMemo(() => new THREE.Vector3(), []);
  const cornerBL = useMemo(() => new THREE.Vector3(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);
  const tempBezelColorB = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    if (!projectedOnceRef.current && screenElRef.current) {
      screenElRef.current.style.opacity = '0';
    }
  }, [screenElRef]);

  const oledW = isPortrait ? 2.18 : 4.72;
  const oledH = isPortrait ? 4.72 : 2.18;

  const geometries = useMemo(() => {
    const bodyW = isPortrait ? 2.38 : 4.92;
    const bodyH = isPortrait ? 4.92 : 2.38;
    const glassW = isPortrait ? 2.26 : 4.8;
    const glassH = isPortrait ? 4.8 : 2.26;
    const bezelW = isPortrait ? 2.3 : 4.84;
    const bezelH = isPortrait ? 4.84 : 2.3;
    const screenW = isPortrait ? 2.18 : 4.72;
    const screenH = isPortrait ? 4.72 : 2.18;

    const chassis = createCenteredExtrusion(bodyW, bodyH, 0.31, 0.18, true);
    const backGlass = createCenteredExtrusion(glassW, glassH, 0.27, 0.012, false);
    const frontBezel = createCenteredExtrusion(bezelW, bezelH, 0.28, 0.016, false);
    const cameraPlateau = createCenteredExtrusion(0.94, 0.94, 0.19, 0.048, true);
    const oledBacking = new THREE.ShapeGeometry(
      createRoundedRectShape(screenW, screenH, 0.23),
      44
    );

    return { chassis, backGlass, frontBezel, cameraPlateau, oledBacking };
  }, [isPortrait]);

  const brushedRoughnessMap = useMemo(() => createBrushedTitaniumRoughnessMap(), []);

  useEffect(() => {
    return () => {
      geometries.chassis.dispose();
      geometries.backGlass.dispose();
      geometries.frontBezel.dispose();
      geometries.cameraPlateau.dispose();
      geometries.oledBacking.dispose();
    };
  }, [geometries]);

  useEffect(() => {
    return () => {
      brushedRoughnessMap.dispose();
    };
  }, [brushedRoughnessMap]);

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

    const { bass, mid, treble, energy } = metricsRef.current;
    const time = state.clock.elapsedTime;
    const reactive = isPlaying && isReactiveEnabled;

    // Outer stage buttons hide during play so the 3D phone zooms closer for immersive playback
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
      gyroY * 0.14 +
      (reactive ? Math.sin(time * 0.9) * 0.022 - bass * 0.024 : 0);
    const settledRotY =
      pointerX * 0.08 +
      gyroX * 0.2 +
      (reactive ? Math.cos(time * 0.72) * 0.032 : 0);
    const settledRotZ =
      -gyroX * 0.032 + (reactive ? Math.sin(time * 0.6) * 0.01 : 0);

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

    // Synchronize world matrices & project the 4 OLED screen corners directly into DOM pixels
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

    // Multi-color edge rim lighting + glossy black front bezel glow during playback (excluding green)
    const colorPhase = time * 0.24;
    if (frontBezelMatRef.current) {
      if (reactive) {
        sampleNonGreenRimColor(colorPhase + 0.12, tempColor);
        frontBezelMatRef.current.emissive.copy(tempColor);
        frontBezelMatRef.current.emissiveIntensity = 0.26 + bass * 0.72 + energy * 0.48;
      } else {
        frontBezelMatRef.current.emissive.set('#000000');
        frontBezelMatRef.current.emissiveIntensity = 0;
      }
    }

    if (screenEl) {
      if (reactive) {
        sampleNonGreenRimColor(colorPhase + 0.08, tempColor);
        sampleNonGreenRimColor(colorPhase + 0.42, tempBezelColorB);
        const rA = Math.round(tempColor.r * 255);
        const gA = Math.round(tempColor.g * 255);
        const bA = Math.round(tempColor.b * 255);
        const rB = Math.round(tempBezelColorB.r * 255);
        const gB = Math.round(tempBezelColorB.g * 255);
        const bB = Math.round(tempBezelColorB.b * 255);
        const outerSpread = (14 + bass * 20 + energy * 12).toFixed(1);
        const innerSpread = (10 + mid * 14).toFixed(1);
        const alphaA = (0.62 + energy * 0.34).toFixed(2);
        const alphaB = (0.48 + mid * 0.36).toFixed(2);
        screenEl.style.borderColor = `rgba(${rA}, ${gA}, ${bA}, ${alphaA})`;
        screenEl.style.boxShadow = `0 0 ${outerSpread}px rgba(${rA}, ${gA}, ${bA}, ${alphaA}), 0 0 ${(Number(outerSpread) * 1.45).toFixed(1)}px rgba(${rB}, ${gB}, ${bB}, ${alphaB}), inset 0 0 ${innerSpread}px rgba(${rA}, ${gA}, ${bA}, 0.55), inset 0 0 24px rgba(0, 0, 0, 0.85)`;
      } else {
        screenEl.style.borderColor = 'rgba(255, 255, 255, 0.16)';
        screenEl.style.boxShadow = 'inset 0 0 24px rgba(0, 0, 0, 0.85)';
      }
    }

    if (rimLightLeftRef.current) {
      if (reactive) {
        rimLightLeftRef.current.color.copy(sampleNonGreenRimColor(colorPhase, tempColor));
        rimLightLeftRef.current.intensity = 7.5 + bass * 10.5 + energy * 5.0;
      } else {
        rimLightLeftRef.current.color.set('#ec4899');
        rimLightLeftRef.current.intensity = 3.2;
      }
    }
    if (rimLightRightRef.current) {
      if (reactive) {
        rimLightRightRef.current.color.copy(
          sampleNonGreenRimColor(colorPhase + 0.26, tempColor)
        );
        rimLightRightRef.current.intensity = 6.5 + mid * 9.0 + energy * 4.5;
      } else {
        rimLightRightRef.current.color.set('#38bdf8');
        rimLightRightRef.current.intensity = 2.6;
      }
    }
    if (rimLightTopRef.current) {
      if (reactive) {
        rimLightTopRef.current.color.copy(
          sampleNonGreenRimColor(colorPhase + 0.52, tempColor)
        );
        rimLightTopRef.current.intensity = 5.2 + treble * 7.5 + energy * 4.0;
      } else {
        rimLightTopRef.current.color.set('#f472b6');
        rimLightTopRef.current.intensity = 1.6;
      }
    }
    if (rimLightBottomRef.current) {
      if (reactive) {
        rimLightBottomRef.current.color.copy(
          sampleNonGreenRimColor(colorPhase + 0.78, tempColor)
        );
        rimLightBottomRef.current.intensity = 5.4 + bass * 8.0 + mid * 4.0;
      } else {
        rimLightBottomRef.current.color.set('#60a5fa');
        rimLightBottomRef.current.intensity = 1.6;
      }
    }
  });

  const plateauPosition: [number, number, number] = isPortrait
    ? [-0.45, 1.62, -0.133]
    : [-1.62, 0.45, -0.133];

  return (
    <>
      {/* 4 Multi-Color Edge Rim Lights Orbiting Color Stops Around the Phone (No Green) */}
      <pointLight
        ref={rimLightLeftRef}
        position={[-2.2, 0.4, -1.7]}
        color="#ec4899"
        intensity={3.2}
        distance={13}
      />
      <pointLight
        ref={rimLightRightRef}
        position={[2.2, -0.4, -1.7]}
        color="#38bdf8"
        intensity={2.6}
        distance={13}
      />
      <pointLight
        ref={rimLightTopRef}
        position={[0.4, 2.5, -1.7]}
        color="#f472b6"
        intensity={1.6}
        distance={13}
      />
      <pointLight
        ref={rimLightBottomRef}
        position={[-0.4, -2.5, -1.7]}
        color="#60a5fa"
        intensity={1.6}
        distance={13}
      />

      <group
        ref={phoneGroupRef}
        position={[0, -0.3, -1.4]}
        rotation={[0.4, -0.75, isPortrait ? -0.18 : 0.18]}
        scale={0.88}
      >
        {/* iPhone 18 Pro Max Matte Deep Rose-Pink Brushed Titanium Chassis */}
        <mesh geometry={geometries.chassis}>
          <meshStandardMaterial
            color="#3b152a"
            metalness={0.38}
            roughness={0.74}
            roughnessMap={brushedRoughnessMap}
            envMapIntensity={1.18}
          />
        </mesh>

        {/* Subtle Recessed Antenna Bands */}
        {[-1.92, 1.92].map((offset, idx) =>
          isPortrait ? (
            <React.Fragment key={idx}>
              <mesh position={[1.21, offset, 0]}>
                <boxGeometry args={[0.008, 0.04, 0.16]} />
                <meshStandardMaterial color="#240b19" metalness={0.15} roughness={0.6} />
              </mesh>
              <mesh position={[-1.21, offset, 0]}>
                <boxGeometry args={[0.008, 0.04, 0.16]} />
                <meshStandardMaterial color="#240b19" metalness={0.15} roughness={0.6} />
              </mesh>
            </React.Fragment>
          ) : (
            <React.Fragment key={idx}>
              <mesh position={[offset, 1.21, 0]}>
                <boxGeometry args={[0.04, 0.008, 0.16]} />
                <meshStandardMaterial color="#240b19" metalness={0.15} roughness={0.6} />
              </mesh>
              <mesh position={[offset, -1.21, 0]}>
                <boxGeometry args={[0.04, 0.008, 0.16]} />
                <meshStandardMaterial color="#240b19" metalness={0.15} roughness={0.6} />
              </mesh>
            </React.Fragment>
          )
        )}

        {/* Rear Matte Rose Frosted Glass Back */}
        <mesh geometry={geometries.backGlass} position={[0, 0, -0.112]}>
          <meshStandardMaterial color="#240b19" metalness={0.08} roughness={0.82} />
        </mesh>

        {/* Rear Pro Max Triple-Camera Plateau (Machined Optics & AR Sapphire Glass) */}
        <group position={plateauPosition}>
          <mesh geometry={geometries.cameraPlateau}>
            <meshStandardMaterial
              color="#361327"
              metalness={0.36}
              roughness={0.68}
              roughnessMap={brushedRoughnessMap}
            />
          </mesh>
          {CAMERA_LENS_OFFSETS.map(([cx, cy], idx) => (
            <group key={idx} position={[cx, cy, -0.036]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.174, 0.178, 0.042, 40]} />
                <meshStandardMaterial color="#5e2345" metalness={0.55} roughness={0.42} />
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

        {/* Precision Hardware Buttons & USB-C / Speakers */}
        {isPortrait ? (
          <>
            <mesh position={[-1.222, 1.15, 0]}>
              <boxGeometry args={[0.026, 0.18, 0.064]} />
              <meshStandardMaterial color="#592041" metalness={0.48} roughness={0.54} />
            </mesh>
            <mesh position={[-1.222, 0.72, 0]}>
              <boxGeometry args={[0.026, 0.32, 0.064]} />
              <meshStandardMaterial color="#592041" metalness={0.48} roughness={0.54} />
            </mesh>
            <mesh position={[-1.222, 0.3, 0]}>
              <boxGeometry args={[0.026, 0.32, 0.064]} />
              <meshStandardMaterial color="#592041" metalness={0.48} roughness={0.54} />
            </mesh>
            <mesh position={[1.222, 0.55, 0]}>
              <boxGeometry args={[0.026, 0.48, 0.064]} />
              <meshStandardMaterial color="#592041" metalness={0.48} roughness={0.54} />
            </mesh>
            <mesh position={[1.217, -0.92, 0]}>
              <boxGeometry args={[0.018, 0.36, 0.06]} />
              <meshStandardMaterial color="#2a1020" metalness={0.35} roughness={0.48} />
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
            <mesh position={[-1.15, 1.222, 0]}>
              <boxGeometry args={[0.18, 0.026, 0.064]} />
              <meshStandardMaterial color="#592041" metalness={0.48} roughness={0.54} />
            </mesh>
            <mesh position={[-0.72, 1.222, 0]}>
              <boxGeometry args={[0.32, 0.026, 0.064]} />
              <meshStandardMaterial color="#592041" metalness={0.48} roughness={0.54} />
            </mesh>
            <mesh position={[-0.3, 1.222, 0]}>
              <boxGeometry args={[0.32, 0.026, 0.064]} />
              <meshStandardMaterial color="#592041" metalness={0.48} roughness={0.54} />
            </mesh>
            <mesh position={[-0.55, -1.222, 0]}>
              <boxGeometry args={[0.48, 0.026, 0.064]} />
              <meshStandardMaterial color="#592041" metalness={0.48} roughness={0.54} />
            </mesh>
            <mesh position={[0.92, -1.217, 0]}>
              <boxGeometry args={[0.36, 0.018, 0.06]} />
              <meshStandardMaterial color="#2a1020" metalness={0.35} roughness={0.48} />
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

        {/* Front Obsidian Ceramic Shield Bezel (glows reactively during music playback) */}
        <mesh geometry={geometries.frontBezel} position={[0, 0, 0.112]}>
          <meshStandardMaterial
            ref={frontBezelMatRef}
            color="#05050a"
            emissive="#000000"
            emissiveIntensity={0}
            metalness={0.32}
            roughness={0.08}
            envMapIntensity={1.35}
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
