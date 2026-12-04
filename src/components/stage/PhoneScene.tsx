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
  isPortrait: boolean;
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

const ResponsiveCamera: React.FC<{ isPortrait: boolean }> = ({ isPortrait }) => {
  const { camera, size } = useThree();

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);

    // Frame either Vertical Portrait phone (on mobile) or Horizontal Landscape phone (on desktop)
    // closely at rest with clean margins for top header & bottom social dock.
    const distForWidth = isPortrait
      ? 1.42 / (TAN_HALF_FOV * aspect)
      : 2.74 / (TAN_HALF_FOV * aspect);
    const distForHeight = isPortrait
      ? 3.12 / TAN_HALF_FOV
      : 1.44 / TAN_HALF_FOV;
    const targetZ = IDLE_PHONE_Z + Math.max(distForWidth, distForHeight);

    camera.position.set(0, 0, targetZ);
    camera.updateProjectionMatrix();
  }, [camera, isPortrait, size.width, size.height]);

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
  isPortrait,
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
      <div className="relative z-10 flex h-full w-full items-center justify-center px-4 py-16">
        <div
          className={`relative overflow-hidden border-4 border-[#2c1e3d] bg-[#04020b] shadow-[0_24px_80px_rgba(168,85,247,0.35)] ${
            isPortrait
              ? 'h-[72vh] max-h-[880px] w-full max-w-[405px] rounded-[42px]'
              : 'h-[405px] w-full max-w-[900px] rounded-[38px]'
          }`}
        >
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
        <ResponsiveCamera isPortrait={isPortrait} />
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
          isPortrait={isPortrait}
          metricsRef={metricsRef}
          portalRef={htmlPortalRef}
        >
          {children}
        </RedIphone18ProMax>
      </Canvas>

      {/* Isolated HTML portal container sits strictly above WebGL canvas for responsive touch/click targets */}
      <div
        ref={htmlPortalRef}
        className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      />
    </div>
  );
};
