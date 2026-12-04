import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { AudioMetrics } from '../../types/mix';

interface RedIphone18ProMaxProps {
  isPlaying: boolean;
  metricsRef: React.MutableRefObject<AudioMetrics>;
  portalRef: React.RefObject<HTMLDivElement | null>;
  children: React.ReactNode;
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
    bevelThickness: bevel ? 0.024 : 0,
    bevelSize: bevel ? 0.024 : 0,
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
    // Fine horizontal brushed grain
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

const CAMERA_LENS_OFFSETS: readonly [number, number][] = [
  [-0.22, 0.22],
  [-0.22, -0.22],
  [0.2, 0]
];

const SPEAKER_DOTS = [-0.62, -0.54, -0.46, -0.38, 0.38, 0.46, 0.54, 0.62];

export const RedIphone18ProMax: React.FC<RedIphone18ProMaxProps> = ({
  isPlaying,
  metricsRef,
  portalRef,
  children
}) => {
  const phoneGroupRef = useRef<THREE.Group>(null);
  const backRimLightRef = useRef<THREE.PointLight>(null);
  const backCyanLightRef = useRef<THREE.PointLight>(null);
  const mountTimeRef = useRef<number | null>(null);

  const geometries = useMemo(() => {
    const chassis = createCenteredExtrusion(4.92, 2.38, 0.3, 0.18, true);
    const backGlass = createCenteredExtrusion(4.76, 2.22, 0.25, 0.012, false);
    const frontBezel = createCenteredExtrusion(4.78, 2.24, 0.25, 0.014, false);
    const cameraPlateau = createCenteredExtrusion(0.94, 0.94, 0.19, 0.048, true);
    const oledBacking = new THREE.ShapeGeometry(
      createRoundedRectShape(4.52, 2.04, 0.2),
      40
    );

    return { chassis, backGlass, frontBezel, cameraPlateau, oledBacking };
  }, []);

  const brushedRoughnessMap = useMemo(() => createBrushedTitaniumRoughnessMap(), []);

  useEffect(() => {
    return () => {
      geometries.chassis.dispose();
      geometries.backGlass.dispose();
      geometries.frontBezel.dispose();
      geometries.cameraPlateau.dispose();
      geometries.oledBacking.dispose();
      brushedRoughnessMap.dispose();
    };
  }, [brushedRoughnessMap, geometries]);

  useFrame((state, delta) => {
    const group = phoneGroupRef.current;
    if (!group) return;

    const dt = Math.min(delta, 0.25);
    if (mountTimeRef.current === null) {
      mountTimeRef.current = performance.now();
    }
    const elapsedSec = (performance.now() - mountTimeRef.current) * 0.001;

    // Smooth cubic ease-out entrance choreography settling into landscape orientation in 2.0s
    const rawT = Math.min(1, elapsedSec / 2.0);
    const ease = 1 - Math.pow(1 - rawT, 3);

    const startPosY = -0.34;
    const startPosZ = -1.5;
    const startRotX = 0.44;
    const startRotY = -0.82;
    const startRotZ = 0.2;

    const { bass, mid, energy } = metricsRef.current;
    const time = state.clock.elapsedTime;

    // Close showcase proximity (+1.35) when idle, pulling back in Z-space (-1.15) during playback to reveal reactive bloom & shimmering particles
    const targetZ = isPlaying ? -1.15 : 1.35;
    const floatY = isPlaying
      ? Math.sin(time * 1.25) * 0.042
      : Math.sin(time * 0.8) * 0.012;

    const pointerX = state.pointer.x;
    const pointerY = state.pointer.y;

    const settledRotX =
      -pointerY * 0.055 +
      (isPlaying ? Math.sin(time * 0.9) * 0.022 - bass * 0.024 : 0);
    const settledRotY =
      pointerX * 0.08 + (isPlaying ? Math.cos(time * 0.72) * 0.032 : 0);
    const settledRotZ = isPlaying ? Math.sin(time * 0.6) * 0.01 : 0;

    const desiredY = THREE.MathUtils.lerp(startPosY, floatY, ease);
    const desiredZ = THREE.MathUtils.lerp(startPosZ, targetZ, ease);

    group.position.x = THREE.MathUtils.damp(group.position.x, 0, 5.5, dt);
    group.position.y = THREE.MathUtils.damp(group.position.y, desiredY, 5.5, dt);
    group.position.z = THREE.MathUtils.damp(group.position.z, desiredZ, 4.8, dt);

    group.rotation.x = THREE.MathUtils.damp(
      group.rotation.x,
      THREE.MathUtils.lerp(startRotX, settledRotX, ease),
      5.2,
      dt
    );
    group.rotation.y = THREE.MathUtils.damp(
      group.rotation.y,
      THREE.MathUtils.lerp(startRotY, settledRotY, ease),
      5.2,
      dt
    );
    group.rotation.z = THREE.MathUtils.damp(
      group.rotation.z,
      THREE.MathUtils.lerp(startRotZ, settledRotZ, ease),
      5.2,
      dt
    );

    const targetScale = THREE.MathUtils.lerp(0.88, 1, ease);
    const nextScale = THREE.MathUtils.damp(group.scale.x, targetScale, 5.5, dt);
    group.scale.setScalar(nextScale);

    // Audio-reactive rim lights catching the Matte Deep Purple Titanium edges
    if (backRimLightRef.current) {
      backRimLightRef.current.intensity =
        (isPlaying ? 6.8 : 2.8) + bass * 8.5 + energy * 4.5;
    }
    if (backCyanLightRef.current) {
      backCyanLightRef.current.intensity =
        (isPlaying ? 4.4 : 1.6) + mid * 6.5 + energy * 3.0;
    }
  });

  return (
    <>
      {/* Reactive Purple & Blue Back Rim Lights */}
      <pointLight
        ref={backRimLightRef}
        position={[-1.4, 0.3, -1.9]}
        color="#a855f7"
        intensity={4}
        distance={11}
      />
      <pointLight
        ref={backCyanLightRef}
        position={[1.5, -0.2, -1.9]}
        color="#38bdf8"
        intensity={2.4}
        distance={11}
      />

      <group
        ref={phoneGroupRef}
        position={[0, -0.34, -1.5]}
        rotation={[0.44, -0.82, 0.2]}
        scale={0.88}
      >
        {/* iPhone 18 Pro Max Dark Matte Deep Purple Brushed Titanium Chassis */}
        <mesh geometry={geometries.chassis}>
          <meshStandardMaterial
            color="#261836"
            metalness={0.38}
            roughness={0.74}
            roughnessMap={brushedRoughnessMap}
            envMapIntensity={1.15}
          />
        </mesh>

        {/* Subtle Recessed Antenna Bands on Top & Bottom Titanium Rails */}
        {[-1.92, 1.92].map((xBand, idx) => (
          <React.Fragment key={idx}>
            <mesh position={[xBand, 1.21, 0]}>
              <boxGeometry args={[0.04, 0.008, 0.16]} />
              <meshStandardMaterial color="#181024" metalness={0.15} roughness={0.6} />
            </mesh>
            <mesh position={[xBand, -1.21, 0]}>
              <boxGeometry args={[0.04, 0.008, 0.16]} />
              <meshStandardMaterial color="#181024" metalness={0.15} roughness={0.6} />
            </mesh>
          </React.Fragment>
        ))}

        {/* Rear Matte Deep Purple Frosted Glass Back */}
        <mesh geometry={geometries.backGlass} position={[0, 0, -0.114]}>
          <meshStandardMaterial
            color="#1b1028"
            metalness={0.08}
            roughness={0.82}
          />
        </mesh>

        {/* Rear Pro Max Triple-Camera Plateau (Machined Optics & AR Sapphire Glass) */}
        <group position={[-1.62, 0.45, -0.135]}>
          <mesh geometry={geometries.cameraPlateau}>
            <meshStandardMaterial
              color="#241634"
              metalness={0.36}
              roughness={0.68}
              roughnessMap={brushedRoughnessMap}
            />
          </mesh>
          {CAMERA_LENS_OFFSETS.map(([cx, cy], idx) => (
            <group key={idx} position={[cx, cy, -0.036]}>
              {/* Outer Titanium Camera Collar */}
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.174, 0.178, 0.042, 40]} />
                <meshStandardMaterial
                  color="#3e2b58"
                  metalness={0.55}
                  roughness={0.42}
                />
              </mesh>
              {/* Stepped Matte Inner Barrel */}
              <mesh position={[0, 0, -0.012]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.145, 0.145, 0.025, 36]} />
                <meshStandardMaterial color="#090712" metalness={0.2} roughness={0.75} />
              </mesh>
              {/* Sapphire Lens Element with Violet-Indigo AR Optical Sheen */}
              <mesh position={[0, 0, -0.024]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.115, 0.115, 0.012, 32]} />
                <meshStandardMaterial
                  color="#18123c"
                  metalness={0.88}
                  roughness={0.04}
                  envMapIntensity={2.3}
                />
              </mesh>
              {/* Inner Optical Aperture Dot */}
              <mesh position={[0, 0, -0.028]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.042, 0.042, 0.008, 24]} />
                <meshStandardMaterial color="#030308" metalness={0.6} roughness={0.08} />
              </mesh>
            </group>
          ))}
          {/* TrueTone Flash Collar & Warm Diffuser */}
          <mesh position={[0.2, 0.24, -0.028]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.072, 0.072, 0.01, 28]} />
            <meshStandardMaterial color="#36254b" metalness={0.5} roughness={0.45} />
          </mesh>
          <mesh position={[0.2, 0.24, -0.032]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.058, 0.058, 0.012, 24]} />
            <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={0.22} />
          </mesh>
          {/* LiDAR Optical Scanner */}
          <mesh position={[0.2, -0.24, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.062, 0.062, 0.014, 24]} />
            <meshStandardMaterial color="#09090f" metalness={0.55} roughness={0.15} />
          </mesh>
        </group>

        {/* Precision Hardware Buttons along Top & Bottom Landscape Edges */}
        <mesh position={[-1.15, 1.224, 0]}>
          <boxGeometry args={[0.18, 0.026, 0.064]} />
          <meshStandardMaterial color="#3a2852" metalness={0.48} roughness={0.54} />
        </mesh>
        <mesh position={[-0.72, 1.224, 0]}>
          <boxGeometry args={[0.32, 0.026, 0.064]} />
          <meshStandardMaterial color="#3a2852" metalness={0.48} roughness={0.54} />
        </mesh>
        <mesh position={[-0.3, 1.224, 0]}>
          <boxGeometry args={[0.32, 0.026, 0.064]} />
          <meshStandardMaterial color="#3a2852" metalness={0.48} roughness={0.54} />
        </mesh>

        {/* Side / Power Button & Camera Control Pill (Bottom Landscape Edge) */}
        <mesh position={[-0.55, -1.224, 0]}>
          <boxGeometry args={[0.48, 0.026, 0.064]} />
          <meshStandardMaterial color="#3a2852" metalness={0.48} roughness={0.54} />
        </mesh>
        <mesh position={[0.92, -1.219, 0]}>
          <boxGeometry args={[0.36, 0.018, 0.06]} />
          <meshStandardMaterial color="#1d132b" metalness={0.35} roughness={0.48} />
        </mesh>

        {/* Right Landscape Edge: Flush USB-C Port & Speaker Micro-Grilles */}
        <mesh position={[2.482, 0, 0]} scale={[0.3, 1, 0.7]}>
          <capsuleGeometry args={[0.032, 0.2, 8, 16]} />
          <meshStandardMaterial color="#09090f" metalness={0.55} roughness={0.38} />
        </mesh>
        {SPEAKER_DOTS.map((yOff, idx) => (
          <mesh key={idx} position={[2.486, yOff, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.014, 0.014, 0.01, 14]} />
            <meshStandardMaterial color="#09090f" />
          </mesh>
        ))}

        {/* Front Obsidian Ceramic Shield Bezel */}
        <mesh geometry={geometries.frontBezel} position={[0, 0, 0.114]}>
          <meshStandardMaterial
            color="#05050a"
            metalness={0.32}
            roughness={0.08}
            envMapIntensity={1.35}
          />
        </mesh>

        {/* OLED Display Backing Plane */}
        <mesh geometry={geometries.oledBacking} position={[0, 0, 0.121]}>
          <meshBasicMaterial color="#090418" />
        </mesh>

        {/* Interactive Landscape Screen UI (900x405 @ scale 0.005 = 4.50 x 2.025 world units) */}
        <Html
          transform
          distanceFactor={2}
          portal={portalRef as React.MutableRefObject<HTMLElement>}
          position={[0, 0, 0.124]}
          zIndexRange={[20, 0]}
        >
          <div className="relative h-[405px] w-[900px] overflow-hidden rounded-[38px] border border-white/10 bg-[#0b061d] text-white shadow-[inset_0_0_24px_rgba(0,0,0,0.85)] select-none">
            {/* Landscape Dynamic Island Pill (Left Edge) */}
            <div className="pointer-events-none absolute left-3 top-1/2 z-50 flex h-24 w-6 -translate-y-1/2 flex-col items-center justify-between rounded-full border border-white/15 bg-[#04040a] py-2.5 shadow-[0_2px_14px_rgba(0,0,0,0.95)]">
              <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#38bdf8]/45 via-[#1d4ed8]/60 to-[#05050c] ring-1 ring-white/20" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#38bdf8]/35" />
            </div>

            {/* Subtle Glass Specular Sheen Across Display */}
            <div
              className="pointer-events-none absolute inset-0 z-40 rounded-[38px]"
              style={{
                background:
                  'linear-gradient(128deg, rgba(255,255,255,0.08) 0%, transparent 28%, transparent 74%, rgba(56,189,248,0.05) 100%)'
              }}
            />

            {children}
          </div>
        </Html>
      </group>
    </>
  );
};
