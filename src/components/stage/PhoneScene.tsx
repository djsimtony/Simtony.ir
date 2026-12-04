import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RedIphone18ProMax } from './RedIphone18ProMax';
import { ReactiveParticles } from './ReactiveParticles';
import { detectSoftwareWebGL, isWebGLAvailable } from '../../utils/webgl';
import type { AudioMetrics } from '../../types/mix';

interface PhoneSceneProps {
  isPlaying: boolean;
  metricsRef: React.MutableRefObject<AudioMetrics>;
  children: React.ReactNode;
}

const StudioEnvironment: React.FC = () => {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmremGenerator = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const renderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = renderTarget.texture;
    scene.environmentIntensity = 0.56;

    return () => {
      scene.environment = null;
      renderTarget.dispose();
      roomEnv.dispose();
      pmremGenerator.dispose();
    };
  }, [gl, scene]);

  return null;
};

const IDLE_PHONE_Z = 1.35;
const CAMERA_FOV = 38;
const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));

const ResponsiveCamera: React.FC = () => {
  const { camera, size } = useThree();

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    // Keep the idle phone (z = +1.35) super close & large with balanced 9% frame margin across aspect ratios,
    // so when playback pulls back to z = -1.15 it settles into the wide showcase distance.
    const distForWidth = 2.74 / (TAN_HALF_FOV * aspect);
    const distForHeight = 1.44 / TAN_HALF_FOV;
    const targetZ = IDLE_PHONE_Z + Math.max(distForWidth, distForHeight);

    camera.position.set(0, 0, targetZ);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  return null;
};

const CAMERA_CONFIG = {
  position: [0, 0, 5.83] as [number, number, number],
  fov: CAMERA_FOV,
  near: 0.1,
  far: 45
};

const HEMI_ARGS: [string, string, number] = ['#ddd6fe', '#1d4ed8', 0.72];

export const PhoneScene: React.FC<PhoneSceneProps> = ({
  isPlaying,
  metricsRef,
  children
}) => {
  const [contextLost, setContextLost] = useState(false);
  const htmlPortalRef = useRef<HTMLDivElement>(null);
  const webglSupported = useMemo(() => isWebGLAvailable(), []);
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);

  const glConfig = useMemo(
    () => ({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance' as const,
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1.12
    }),
    [isSoftwareGl]
  );

  const dprConfig = useMemo<[number, number] | number>(
    () => (isSoftwareGl ? 1 : [1, 2]),
    [isSoftwareGl]
  );

  if (!webglSupported || contextLost) {
    return (
      <div className="relative z-10 flex h-full w-full items-center justify-center px-6 py-16">
        <div className="relative h-[405px] w-full max-w-[900px] overflow-hidden rounded-[38px] border-4 border-[#2c1e3d] bg-[#04020b] shadow-[0_24px_80px_rgba(168,85,247,0.35)]">
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-10 h-full w-full">
      <Canvas
        dpr={dprConfig}
        camera={CAMERA_CONFIG}
        gl={glConfig}
        onCreated={({ gl }) => {
          const dom = gl.domElement;
          dom.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
          dom.addEventListener('webglcontextrestored', () => {
            setContextLost(false);
          });
        }}
      >
        <ResponsiveCamera />
        <StudioEnvironment />

        {/* Three-Point Studio Lighting tuned for Matte Deep Purple Titanium & Sapphire Optics */}
        <hemisphereLight args={HEMI_ARGS} />
        <directionalLight position={[4.8, 5.2, 5.4]} intensity={1.12} color="#f5f3ff" />
        <directionalLight position={[-5.2, -2.8, 3.2]} intensity={0.72} color="#38bdf8" />
        <directionalLight position={[0, 3.6, -4.0]} intensity={0.45} color="#a855f7" />

        {/* Subtle Floating & Music-Reactive Shimmering Particle Field */}
        <ReactiveParticles isPlaying={isPlaying} metricsRef={metricsRef} />

        <RedIphone18ProMax
          isPlaying={isPlaying}
          metricsRef={metricsRef}
          portalRef={htmlPortalRef}
        >
          {children}
        </RedIphone18ProMax>
      </Canvas>

      {/* Stable DOM portal above WebGL canvas so drei <Html> never remounts or loses clicks */}
      <div
        ref={htmlPortalRef}
        className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      />
    </div>
  );
};
