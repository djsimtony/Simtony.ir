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
    bevelThickness: bevel ? 0.025 : 0,
    bevelSize: bevel ? 0.025 : 0,
    bevelSegments: bevel ? 5 : 1,
    curveSegments: 24
  });
  geom.translate(0, 0, -depth / 2);
  geom.computeVertexNormals();
  return geom;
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
    const frontBezel = createCenteredExtrusion(4.78, 2.24, 0.25, 0.012, false);
    const cameraPlateau = createCenteredExtrusion(0.94, 0.94, 0.18, 0.045, true);
    const oledBacking = new THREE.ShapeGeometry(
      createRoundedRectShape(4.52, 2.04, 0.2),
      24
    );

    return { chassis, backGlass, frontBezel, cameraPlateau, oledBacking };
  }, []);

  useEffect(() => {
    return () => {
      geometries.chassis.dispose();
      geometries.backGlass.dispose();
      geometries.frontBezel.dispose();
      geometries.cameraPlateau.dispose();
      geometries.oledBacking.dispose();
    };
  }, [geometries]);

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
    const startPosZ = -1.7;
    const startRotX = 0.44;
    const startRotY = -0.82;
    const startRotZ = 0.2;

    const { bass, mid, energy } = metricsRef.current;
    const time = state.clock.elapsedTime;

    // Rest closer to the viewer (+0.65) and pull smoothly backward in Z-space (-1.45) during playback
    const targetZ = isPlaying ? -1.45 : 0.65;
    const floatY = isPlaying
      ? Math.sin(time * 1.25) * 0.045
      : Math.sin(time * 0.8) * 0.015;

    const pointerX = state.pointer.x;
    const pointerY = state.pointer.y;

    const settledRotX =
      -pointerY * 0.07 +
      (isPlaying ? Math.sin(time * 0.9) * 0.024 - bass * 0.026 : 0);
    const settledRotY =
      pointerX * 0.1 + (isPlaying ? Math.cos(time * 0.72) * 0.036 : 0);
    const settledRotZ = isPlaying ? Math.sin(time * 0.6) * 0.012 : 0;

    const desiredY = THREE.MathUtils.lerp(startPosY, floatY, ease);
    const desiredZ = THREE.MathUtils.lerp(startPosZ, targetZ, ease);

    group.position.x = THREE.MathUtils.damp(group.position.x, 0, 5.5, dt);
    group.position.y = THREE.MathUtils.damp(group.position.y, desiredY, 5.5, dt);
    group.position.z = THREE.MathUtils.damp(group.position.z, desiredZ, 5.0, dt);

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

    // Audio-reactive rim lights catching the Red Titanium edges
    if (backRimLightRef.current) {
      backRimLightRef.current.intensity =
        (isPlaying ? 6.5 : 2.8) + bass * 8.5 + energy * 4.5;
    }
    if (backCyanLightRef.current) {
      backCyanLightRef.current.intensity =
        (isPlaying ? 4.2 : 1.6) + mid * 6.5 + energy * 3.0;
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
        position={[0, -0.34, -1.7]}
        rotation={[0.44, -0.82, 0.2]}
        scale={0.88}
      >
        {/* iPhone 18 Pro Max Dark Matte Deep Purple Titanium Chassis */}
        <mesh geometry={geometries.chassis}>
          <meshStandardMaterial
            color="#261836"
            metalness={0.34}
            roughness={0.72}
          />
        </mesh>

        {/* Rear Matte Deep Purple Frosted Glass Back */}
        <mesh geometry={geometries.backGlass} position={[0, 0, -0.114]}>
          <meshStandardMaterial
            color="#1b1028"
            metalness={0.08}
            roughness={0.8}
          />
        </mesh>

        {/* Rear Pro Max Triple-Camera Plateau (Matte Deep Purple) */}
        <group position={[-1.62, 0.45, -0.135]}>
          <mesh geometry={geometries.cameraPlateau}>
            <meshStandardMaterial
              color="#241634"
              metalness={0.32}
              roughness={0.7}
            />
          </mesh>
          {CAMERA_LENS_OFFSETS.map(([cx, cy], idx) => (
            <group key={idx} position={[cx, cy, -0.036]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.17, 0.17, 0.04, 24]} />
                <meshStandardMaterial
                  color="#36254b"
                  metalness={0.45}
                  roughness={0.58}
                />
              </mesh>
              <mesh position={[0, 0, -0.022]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.11, 0.11, 0.015, 20]} />
                <meshStandardMaterial
                  color="#050816"
                  metalness={0.35}
                  roughness={0.12}
                />
              </mesh>
            </group>
          ))}
          {/* TrueTone Flash & LiDAR Sensor */}
          <mesh position={[0.2, 0.24, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.065, 0.065, 0.012, 20]} />
            <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={0.2} />
          </mesh>
          <mesh position={[0.2, -0.24, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 0.012, 20]} />
            <meshStandardMaterial color="#09090b" metalness={0.3} roughness={0.4} />
          </mesh>
        </group>

        {/* Hardware Buttons along Top & Bottom Landscape Edges */}
        <mesh position={[-1.15, 1.225, 0]}>
          <boxGeometry args={[0.18, 0.028, 0.065]} />
          <meshStandardMaterial color="#36254b" metalness={0.42} roughness={0.6} />
        </mesh>
        <mesh position={[-0.72, 1.225, 0]}>
          <boxGeometry args={[0.32, 0.028, 0.065]} />
          <meshStandardMaterial color="#36254b" metalness={0.42} roughness={0.6} />
        </mesh>
        <mesh position={[-0.3, 1.225, 0]}>
          <boxGeometry args={[0.32, 0.028, 0.065]} />
          <meshStandardMaterial color="#36254b" metalness={0.42} roughness={0.6} />
        </mesh>

        {/* Side / Power Button & Camera Control Pill (Bottom Landscape Edge) */}
        <mesh position={[-0.55, -1.225, 0]}>
          <boxGeometry args={[0.48, 0.028, 0.065]} />
          <meshStandardMaterial color="#36254b" metalness={0.42} roughness={0.6} />
        </mesh>
        <mesh position={[0.92, -1.22, 0]}>
          <boxGeometry args={[0.36, 0.02, 0.06]} />
          <meshStandardMaterial color="#1d132b" metalness={0.3} roughness={0.55} />
        </mesh>

        {/* Right Landscape Edge: Flush USB-C Port & Speaker Grilles */}
        <mesh position={[2.482, 0, 0]} scale={[0.3, 1, 0.7]}>
          <capsuleGeometry args={[0.032, 0.2, 6, 12]} />
          <meshStandardMaterial color="#09090f" metalness={0.5} roughness={0.4} />
        </mesh>
        {SPEAKER_DOTS.map((yOff, idx) => (
          <mesh key={idx} position={[2.486, yOff, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.015, 0.015, 0.01, 10]} />
            <meshStandardMaterial color="#09090f" />
          </mesh>
        ))}

        {/* Front Obsidian Ceramic Shield Bezel */}
        <mesh geometry={geometries.frontBezel} position={[0, 0, 0.114]}>
          <meshStandardMaterial
            color="#06060b"
            metalness={0.25}
            roughness={0.1}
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
          <div className="relative h-[405px] w-[900px] overflow-hidden rounded-[38px] bg-[#0b061d] text-white shadow-inner select-none">
            {/* Landscape Dynamic Island Pill (Left Edge) */}
            <div className="pointer-events-none absolute left-3 top-1/2 z-50 flex h-24 w-6 -translate-y-1/2 flex-col items-center justify-between rounded-full border border-white/10 bg-black/95 py-2.5 shadow-[0_0_12px_rgba(0,0,0,0.9)]">
              <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#1d4ed8]/60 to-[#090910] ring-1 ring-white/15" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#38bdf8]/40" />
            </div>

            {/* Subtle Glass Specular Sheen Across Display */}
            <div
              className="pointer-events-none absolute inset-0 z-40 rounded-[38px]"
              style={{
                background:
                  'linear-gradient(125deg, rgba(255,255,255,0.09) 0%, transparent 32%, transparent 72%, rgba(56,189,248,0.06) 100%)'
              }}
            />

            {children}
          </div>
        </Html>
      </group>
    </>
  );
};
