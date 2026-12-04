import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RedIphone18ProMax } from './RedIphone18ProMax';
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
    scene.environmentIntensity = 0.48;

    return () => {
      scene.environment = null;
      renderTarget.dispose();
      roomEnv.dispose();
      pmremGenerator.dispose();
    };
  }, [gl, scene]);

  return null;
};

const ResponsiveCamera: React.FC = () => {
  const { camera, size } = useThree();

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    // Keep the phone close and legible at rest while leaving clean margin for playback Z-pullback
    const targetZ =
      aspect < 0.85 ? 9.6 : aspect < 1.15 ? 7.6 : aspect < 1.45 ? 6.1 : 5.45;
    camera.position.set(0, 0, targetZ);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  return null;
};

const CAMERA_CONFIG = {
  position: [0, 0, 5.45] as [number, number, number],
  fov: 38,
  near: 0.1,
  far: 40
};

const HEMI_ARGS: [string, string, number] = ['#c4b5fd', '#1d4ed8', 0.65];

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
      toneMappingExposure: 1.08
    }),
    [isSoftwareGl]
  );

  const dprConfig = useMemo<[number, number] | number>(
    () => (isSoftwareGl ? 0.75 : [1, 2]),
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

        {/* Three-Point Studio Lighting tuned for Matte Deep Purple Titanium */}
        <hemisphereLight args={HEMI_ARGS} />
        <directionalLight position={[4.5, 5, 5]} intensity={1.05} color="#f5f3ff" />
        <directionalLight position={[-5, -2.5, 3]} intensity={0.65} color="#38bdf8" />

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
