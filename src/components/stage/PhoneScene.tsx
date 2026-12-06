import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Volume2, VolumeX } from 'lucide-react';
import { RedIphone18ProMax } from './RedIphone18ProMax';
import { ReactiveParticles } from './ReactiveParticles';
import { detectSoftwareWebGL, isWebGLAvailable } from '../../utils/webgl';
import type { AudioMetrics } from '../../types/mix';
import type { GyroState } from '../../hooks/useDeviceGyroscope';

interface PhoneSceneProps {
  isPlaying: boolean;
  isReactiveEnabled: boolean;
  isPortrait: boolean;
  metricsRef: React.MutableRefObject<AudioMetrics>;
  gyroRef: React.MutableRefObject<GyroState>;
  onHardwareVolumeUp?: () => void;
  onHardwareVolumeDown?: () => void;
  onHardwareToggleMute?: () => void;
  hardwareHud?: { label: string; muted: boolean; volume: number } | null;
  children: React.ReactNode;
}

const StudioEnvironment: React.FC = () => {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmremGenerator = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const renderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = renderTarget.texture;
    scene.environmentIntensity = 0.58;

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

  useLayoutEffect(() => {
    const aspect = size.width / Math.max(1, size.height);

    const distForWidth = isPortrait
      ? 1.42 / (TAN_HALF_FOV * aspect)
      : 2.95 / (TAN_HALF_FOV * aspect);
    const distForHeight = isPortrait
      ? 3.16 / TAN_HALF_FOV
      : 1.58 / TAN_HALF_FOV;
    const targetZ = IDLE_PHONE_Z + Math.max(distForWidth, distForHeight);

    camera.position.set(0, 0, targetZ);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }, [camera, isPortrait, size.width, size.height]);

  return null;
};

const CAMERA_CONFIG = {
  position: [0, 0, 6.2] as [number, number, number],
  fov: CAMERA_FOV,
  near: 0.1,
  far: 45
};

const HEMI_ARGS: [string, string, number] = ['#fbcfe8', '#38bdf8', 0.78];

const SCREEN_BASE_STYLE: React.CSSProperties = {
  position: 'absolute',
  top: 0,
  left: 0,
  transformOrigin: '0 0',
  willChange: 'transform'
};

const CHASE_RING_MASK_STYLE: React.CSSProperties = {
  padding: '3.5px',
  WebkitMask:
    'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
  WebkitMaskComposite: 'xor',
  maskComposite: 'exclude',
  opacity: 0
};

export const PhoneScene: React.FC<PhoneSceneProps> = ({
  isPlaying,
  isReactiveEnabled,
  isPortrait,
  metricsRef,
  gyroRef,
  onHardwareVolumeUp,
  onHardwareVolumeDown,
  onHardwareToggleMute,
  hardwareHud,
  children
}) => {
  const [contextLost, setContextLost] = useState(false);
  const screenElRef = useRef<HTMLDivElement>(null);
  const frameChaseRef = useRef<HTMLDivElement>(null);
  const webglSupported = useMemo(() => isWebGLAvailable(), []);
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);

  useLayoutEffect(() => {
    const el = screenElRef.current;
    if (el && !el.style.transform) {
      el.style.opacity = '0';
    }
  }, []);

  const glConfig = useMemo(
    () => ({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance' as const,
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1.14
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
          className={`relative overflow-hidden border-4 border-[#3b152a] bg-[#100614] shadow-[0_24px_80px_rgba(236,72,153,0.35)] ${
            isPortrait
              ? 'h-[72vh] max-h-[900px] w-full max-w-[416px] rounded-[44px]'
              : 'h-[416px] w-full max-w-[900px] rounded-[44px]'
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

        {/* Three-Point Studio Lighting tuned for Matte Pink Titanium & Bright Sky Blue Accents */}
        <hemisphereLight args={HEMI_ARGS} />
        <directionalLight position={[4.8, 5.2, 5.4]} intensity={1.15} color="#fff1f2" />
        <directionalLight position={[-5.2, -2.8, 3.2]} intensity={0.78} color="#7dd3fc" />
        <directionalLight position={[0, 3.6, -4.0]} intensity={0.5} color="#ec4899" />

        {/* Subtle Floating & Music-Reactive Shimmering Particle Field (disabled when React Off) */}
        {isReactiveEnabled && (
          <ReactiveParticles
            isPlaying={isPlaying}
            isReactiveEnabled={isReactiveEnabled}
            metricsRef={metricsRef}
          />
        )}

        <RedIphone18ProMax
          isPlaying={isPlaying}
          isReactiveEnabled={isReactiveEnabled}
          isPortrait={isPortrait}
          metricsRef={metricsRef}
          gyroRef={gyroRef}
          screenElRef={screenElRef}
          frameChaseRef={frameChaseRef}
          onHardwareVolumeUp={onHardwareVolumeUp}
          onHardwareVolumeDown={onHardwareVolumeDown}
          onHardwareToggleMute={onHardwareToggleMute}
        />
      </Canvas>

      {/* Pixel-Locked LCD Display Layer projected directly from the 4 3D OLED corners */}
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        <div
          ref={screenElRef}
          style={SCREEN_BASE_STYLE}
          className={`pointer-events-auto overflow-hidden border border-white/15 bg-[#100614] text-white shadow-[inset_0_0_24px_rgba(0,0,0,0.85)] select-none touch-manipulation ${
            isPortrait
              ? 'h-[900px] w-[416px] rounded-[44px]'
              : 'h-[416px] w-[900px] rounded-[44px]'
          }`}
        >
          {/* Traveling Segmented Multi-Color Light Ring Around Frame Bezel */}
          <div
            ref={frameChaseRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-50 rounded-[44px] transition-opacity duration-200"
            style={CHASE_RING_MASK_STYLE}
          />

          {/* Dynamic Island Pill */}
          {isPortrait ? (
            <div className="pointer-events-none absolute left-1/2 top-3 z-50 flex h-6 w-24 -translate-x-1/2 flex-row items-center justify-between rounded-full border border-white/15 bg-[#04040a] px-3 shadow-[0_2px_14px_rgba(0,0,0,0.95)]">
              <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#7dd3fc]/60 via-[#38bdf8]/70 to-[#05050c] ring-1 ring-white/25" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#f472b6]/50" />
            </div>
          ) : (
            <div className="pointer-events-none absolute left-3 top-1/2 z-50 flex h-24 w-6 -translate-y-1/2 flex-col items-center justify-between rounded-full border border-white/15 bg-[#04040a] py-2.5 shadow-[0_2px_14px_rgba(0,0,0,0.95)]">
              <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#7dd3fc]/60 via-[#38bdf8]/70 to-[#05050c] ring-1 ring-white/25" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#f472b6]/50" />
            </div>
          )}

          {/* Subtle Glass Specular Sheen Across Display */}
          <div
            className="pointer-events-none absolute inset-0 z-40 rounded-[44px]"
            style={{
              background:
                'linear-gradient(128deg, rgba(255,255,255,0.08) 0%, transparent 28%, transparent 74%, rgba(125,211,252,0.06) 100%)'
            }}
          />

          {/* Hardware Side-Button Volume / Mute HUD Toast */}
          {hardwareHud && (
            <div
              role="status"
              aria-live="polite"
              className={`liquid-glass pointer-events-none absolute z-50 flex items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-bold text-white shadow-[0_12px_32px_rgba(236,72,153,0.45)] ${
                isPortrait
                  ? 'left-4 top-14'
                  : 'left-14 top-4'
              }`}
            >
              {hardwareHud.muted || hardwareHud.volume === 0 ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#7dd3fc]" />
              )}
              <span>{hardwareHud.label}</span>
              <span className="font-mono text-[11px] text-[#fbcfe8]">
                {hardwareHud.muted ? '0%' : `${Math.round(hardwareHud.volume * 100)}%`}
              </span>
            </div>
          )}

          {children}
        </div>
      </div>
    </div>
  );
};
