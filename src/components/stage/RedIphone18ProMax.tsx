import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { AudioMetrics } from '../../types/mix';

interface RedIphone18ProMaxProps {
  isPlaying: boolean;
  isPortrait: boolean;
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
  isPortrait,
  metricsRef,
  portalRef,
  children
}) => {
  const phoneGroupRef = useRef<THREE.Group>(null);
  const backRimLightRef = useRef<THREE.PointLight>(null);
  const backCyanLightRef = useRef<THREE.PointLight>(null);
  const mountTimeRef = useRef<number | null>(null);

  const geometries = useMemo(() => {
    const bodyW = isPortrait ? 2.38 : 4.92;
    const bodyH = isPortrait ? 4.92 : 2.38;
    const glassW = isPortrait ? 2.22 : 4.76;
    const glassH = isPortrait ? 4.76 : 2.22;
    const bezelW = isPortrait ? 2.24 : 4.78;
    const bezelH = isPortrait ? 4.78 : 2.24;
    const oledW = isPortrait ? 2.04 : 4.52;
    const oledH = isPortrait ? 4.52 : 2.04;

    const chassis = createCenteredExtrusion(bodyW, bodyH, 0.3, 0.18, true);
    const backGlass = createCenteredExtrusion(glassW, glassH, 0.25, 0.012, false);
    const frontBezel = createCenteredExtrusion(bezelW, bezelH, 0.25, 0.014, false);
    const cameraPlateau = createCenteredExtrusion(0.94, 0.94, 0.19, 0.048, true);
    const oledBacking = new THREE.ShapeGeometry(
      createRoundedRectShape(oledW, oledH, 0.2),
      40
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

    // Smooth cubic ease-out entrance choreography settling cleanly into portrait (mobile) or landscape (desktop)
    const rawT = Math.min(1, elapsedSec / 1.85);
    const ease = 1 - Math.pow(1 - rawT, 3);

    const startPosY = -0.3;
    const startPosZ = -1.4;
    const startRotX = 0.4;
    const startRotY = -0.75;
    const startRotZ = isPortrait ? -0.18 : 0.18;

    const { bass, mid, energy } = metricsRef.current;
    const time = state.clock.elapsedTime;

    // Close showcase proximity (+1.35) when idle, pulling smoothly back (-1.15) on playback
    const targetZ = isPlaying ? -1.15 : 1.35;
    const floatY = isPlaying
      ? Math.sin(time * 1.25) * 0.042
      : isPortrait
        ? 0
        : Math.sin(time * 0.8) * 0.012;

    // Lock idle pointer-hover tilt in mobile portrait so touch targets remain rock-solid under fingertips
    const pointerX = isPortrait ? 0 : state.pointer.x;
    const pointerY = isPortrait ? 0 : state.pointer.y;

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

  const plateauPosition: [number, number, number] = isPortrait
    ? [-0.45, 1.62, -0.135]
    : [-1.62, 0.45, -0.135];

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
        position={[0, -0.3, -1.4]}
        rotation={[0.4, -0.75, isPortrait ? -0.18 : 0.18]}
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

        {/* Subtle Recessed Antenna Bands */}
        {[-1.92, 1.92].map((offset, idx) =>
          isPortrait ? (
            <React.Fragment key={idx}>
              <mesh position={[1.21, offset, 0]}>
                <boxGeometry args={[0.008, 0.04, 0.16]} />
                <meshStandardMaterial color="#181024" metalness={0.15} roughness={0.6} />
              </mesh>
              <mesh position={[-1.21, offset, 0]}>
                <boxGeometry args={[0.008, 0.04, 0.16]} />
                <meshStandardMaterial color="#181024" metalness={0.15} roughness={0.6} />
              </mesh>
            </React.Fragment>
          ) : (
            <React.Fragment key={idx}>
              <mesh position={[offset, 1.21, 0]}>
                <boxGeometry args={[0.04, 0.008, 0.16]} />
                <meshStandardMaterial color="#181024" metalness={0.15} roughness={0.6} />
              </mesh>
              <mesh position={[offset, -1.21, 0]}>
                <boxGeometry args={[0.04, 0.008, 0.16]} />
                <meshStandardMaterial color="#181024" metalness={0.15} roughness={0.6} />
              </mesh>
            </React.Fragment>
          )
        )}

        {/* Rear Matte Deep Purple Frosted Glass Back */}
        <mesh geometry={geometries.backGlass} position={[0, 0, -0.114]}>
          <meshStandardMaterial color="#1b1028" metalness={0.08} roughness={0.82} />
        </mesh>

        {/* Rear Pro Max Triple-Camera Plateau (Machined Optics & AR Sapphire Glass) */}
        <group position={plateauPosition}>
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
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.174, 0.178, 0.042, 40]} />
                <meshStandardMaterial color="#3e2b58" metalness={0.55} roughness={0.42} />
              </mesh>
              <mesh position={[0, 0, -0.012]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.145, 0.145, 0.025, 36]} />
                <meshStandardMaterial color="#090712" metalness={0.2} roughness={0.75} />
              </mesh>
              <mesh position={[0, 0, -0.024]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.115, 0.115, 0.012, 32]} />
                <meshStandardMaterial
                  color="#18123c"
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
            <meshStandardMaterial color="#36254b" metalness={0.5} roughness={0.45} />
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
            {/* Portrait Left Rail: Action + Volume Up/Down */}
            <mesh position={[-1.224, 1.15, 0]}>
              <boxGeometry args={[0.026, 0.18, 0.064]} />
              <meshStandardMaterial color="#3a2852" metalness={0.48} roughness={0.54} />
            </mesh>
            <mesh position={[-1.224, 0.72, 0]}>
              <boxGeometry args={[0.026, 0.32, 0.064]} />
              <meshStandardMaterial color="#3a2852" metalness={0.48} roughness={0.54} />
            </mesh>
            <mesh position={[-1.224, 0.3, 0]}>
              <boxGeometry args={[0.026, 0.32, 0.064]} />
              <meshStandardMaterial color="#3a2852" metalness={0.48} roughness={0.54} />
            </mesh>
            {/* Portrait Right Rail: Power + Camera Control */}
            <mesh position={[1.224, 0.55, 0]}>
              <boxGeometry args={[0.026, 0.48, 0.064]} />
              <meshStandardMaterial color="#3a2852" metalness={0.48} roughness={0.54} />
            </mesh>
            <mesh position={[1.219, -0.92, 0]}>
              <boxGeometry args={[0.018, 0.36, 0.06]} />
              <meshStandardMaterial color="#1d132b" metalness={0.35} roughness={0.48} />
            </mesh>
            {/* Portrait Bottom Edge: USB-C + Speaker Grilles */}
            <mesh
              position={[0, -2.482, 0]}
              rotation={[0, 0, Math.PI / 2]}
              scale={[0.3, 1, 0.7]}
            >
              <capsuleGeometry args={[0.032, 0.2, 8, 16]} />
              <meshStandardMaterial color="#09090f" metalness={0.55} roughness={0.38} />
            </mesh>
            {SPEAKER_DOTS.map((xOff, idx) => (
              <mesh key={idx} position={[xOff, -2.486, 0]}>
                <cylinderGeometry args={[0.014, 0.014, 0.01, 14]} />
                <meshStandardMaterial color="#09090f" />
              </mesh>
            ))}
          </>
        ) : (
          <>
            {/* Landscape Top Rail: Action + Volume Up/Down */}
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
            {/* Landscape Bottom Rail: Power + Camera Control */}
            <mesh position={[-0.55, -1.224, 0]}>
              <boxGeometry args={[0.48, 0.026, 0.064]} />
              <meshStandardMaterial color="#3a2852" metalness={0.48} roughness={0.54} />
            </mesh>
            <mesh position={[0.92, -1.219, 0]}>
              <boxGeometry args={[0.36, 0.018, 0.06]} />
              <meshStandardMaterial color="#1d132b" metalness={0.35} roughness={0.48} />
            </mesh>
            {/* Landscape Right Edge: Flush USB-C Port & Speaker Micro-Grilles */}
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
          </>
        )}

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

        {/* Interactive Display Plane (Portrait 405x880 on mobile, Landscape 900x405 on desktop) */}
        <Html
          transform
          distanceFactor={2}
          portal={portalRef as React.MutableRefObject<HTMLElement>}
          position={[0, 0, 0.124]}
          zIndexRange={[100, 10]}
        >
          <div
            className={`pointer-events-auto relative overflow-hidden border border-white/10 bg-[#0b061d] text-white shadow-[inset_0_0_24px_rgba(0,0,0,0.85)] select-none touch-manipulation ${
              isPortrait
                ? 'h-[880px] w-[405px] rounded-[42px]'
                : 'h-[405px] w-[900px] rounded-[38px]'
            }`}
          >
            {/* Dynamic Island Pill (Top Center in Portrait, Left Edge in Landscape) */}
            {isPortrait ? (
              <div className="pointer-events-none absolute left-1/2 top-3 z-50 flex h-6 w-24 -translate-x-1/2 flex-row items-center justify-between rounded-full border border-white/15 bg-[#04040a] px-3 shadow-[0_2px_14px_rgba(0,0,0,0.95)]">
                <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#38bdf8]/45 via-[#1d4ed8]/60 to-[#05050c] ring-1 ring-white/20" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#38bdf8]/35" />
              </div>
            ) : (
              <div className="pointer-events-none absolute left-3 top-1/2 z-50 flex h-24 w-6 -translate-y-1/2 flex-col items-center justify-between rounded-full border border-white/15 bg-[#04040a] py-2.5 shadow-[0_2px_14px_rgba(0,0,0,0.95)]">
                <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#38bdf8]/45 via-[#1d4ed8]/60 to-[#05050c] ring-1 ring-white/20" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#38bdf8]/35" />
              </div>
            )}

            {/* Subtle Glass Specular Sheen Across Display */}
            <div
              className={`pointer-events-none absolute inset-0 z-40 ${
                isPortrait ? 'rounded-[42px]' : 'rounded-[38px]'
              }`}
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
