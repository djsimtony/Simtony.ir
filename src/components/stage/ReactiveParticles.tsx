import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { AudioMetrics } from '../../types/mix';

interface ReactiveParticlesProps {
  isPlaying: boolean;
  metricsRef: React.MutableRefObject<AudioMetrics>;
}

const PARTICLE_COUNT = 128;

// Deterministic PRNG so particles distribute evenly across builds without jitter
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ReactiveParticles: React.FC<ReactiveParticlesProps> = ({
  isPlaying,
  metricsRef
}) => {
  const { gl } = useThree();
  const playMixRef = useRef(0);
  const smoothBassRef = useRef(0);
  const smoothMidRef = useRef(0);
  const smoothTrebleRef = useRef(0);
  const smoothEnergyRef = useRef(0);

  const { geometry, material } = useMemo(() => {
    const rand = mulberry32(202604);
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const sizes = new Float32Array(PARTICLE_COUNT);
    const phases = new Float32Array(PARTICLE_COUNT);
    const speeds = new Float32Array(PARTICLE_COUNT);
    const bands = new Float32Array(PARTICLE_COUNT);
    const hues = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const x = (rand() - 0.5) * 13.4;
      const y = (rand() - 0.5) * 7.6;

      // Keep the screen corridor in front of the phone uncluttered; allow fuller Z depth around perimeter
      const inCenterCorridor = Math.abs(x) < 2.85 && Math.abs(y) < 1.55;
      const z = inCenterCorridor
        ? -1.65 - rand() * 2.2
        : -3.4 + rand() * 4.2;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      // Fine, subtle dust-of-light scale (small, unobtrusive motes)
      sizes[i] = 0.42 + Math.pow(rand(), 1.6) * 0.72;
      phases[i] = rand() * Math.PI * 2;
      speeds[i] = 0.35 + rand() * 0.85;
      bands[i] = rand();
      hues[i] = rand();
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geom.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geom.setAttribute('aBand', new THREE.BufferAttribute(bands, 1));
    geom.setAttribute('aHue', new THREE.BufferAttribute(hues, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
        uPlayMix: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uEnergy: { value: 0 }
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uPlayMix;
        uniform float uBass;
        uniform float uMid;
        uniform float uTreble;
        uniform float uEnergy;

        attribute float aSize;
        attribute float aPhase;
        attribute float aSpeed;
        attribute float aBand;
        attribute float aHue;

        varying float vHue;
        varying float vShine;
        varying float vAlpha;

        void main() {
          vHue = aHue;

          // Delicate, unhurried harmonic drift across space
          float t = uTime * (0.14 + aSpeed * 0.16);
          vec3 pos = position;
          pos.x += sin(t + aPhase) * 0.24 + cos(t * 0.45 + aPhase * 1.7) * 0.1;
          pos.y += cos(t * 0.82 + aPhase * 1.3) * 0.18 + sin(t * 0.38 + aPhase) * 0.08;
          pos.z += sin(t * 0.56 + aPhase * 0.9) * 0.14;

          // Frequency-band energy mapped smoothly to each particle's band sensitivity
          float bandVal = mix(
            uBass,
            mix(uMid, uTreble, smoothstep(0.32, 0.88, aBand)),
            smoothstep(0.0, 0.62, aBand)
          );

          // Harmonic crystalline glint wave synced to music playback
          float twinkle = pow(
            max(0.0, sin(uTime * (1.9 + aSpeed * 2.4) + aPhase * 3.1)),
            8.0
          );
          float pulseWave = 0.5 + 0.5 * sin(uTime * 1.4 + aPhase * 2.0);

          vShine = uPlayMix * (
            twinkle * (0.45 + bandVal * 1.35) +
            pulseWave * uEnergy * 0.32
          );

          vAlpha = mix(0.22, 0.34, pulseWave) + vShine * 0.48;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          float distScale = 17.5 / max(1.6, -mvPosition.z);
          float sizeBoost = 1.0 + min(0.45, vShine * 0.38);
          gl_PointSize = clamp(aSize * distScale * uPixelRatio * sizeBoost, 1.5, 16.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vHue;
        varying float vShine;
        varying float vAlpha;

        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;

          // Soft atmospheric halo + crisp starlight center core
          float halo = exp(-d * d * 15.0);
          float core = exp(-d * d * 72.0);

          vec3 violet = vec3(0.659, 0.333, 0.969);   // #a855f7
          vec3 skyCyan = vec3(0.220, 0.741, 0.973);  // #38bdf8
          vec3 lavender = vec3(0.769, 0.710, 0.992); // #c4b5fd

          vec3 baseCol = mix(violet, skyCyan, smoothstep(0.15, 0.85, vHue));
          baseCol = mix(baseCol, lavender, 0.25);

          // Crystalline white-cyan shimmer highlight when music triggers shine
          vec3 shineTint = mix(baseCol, vec3(0.95, 0.97, 1.0), clamp(vShine * 0.85, 0.0, 0.92));

          float intensity = halo * (0.48 + vShine * 0.45) + core * (0.52 + vShine * 1.35);
          float alpha = clamp(intensity * vAlpha, 0.0, 0.92);

          gl_FragColor = vec4(shineTint * (0.9 + vShine * 0.55), alpha);
        }
      `
    });

    return { geometry: geom, material: mat };
  }, [gl]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.2);
    const { bass, mid, treble, energy } = metricsRef.current;

    playMixRef.current = THREE.MathUtils.damp(
      playMixRef.current,
      isPlaying ? 1 : 0,
      3.5,
      dt
    );
    smoothBassRef.current = THREE.MathUtils.damp(smoothBassRef.current, bass, 9, dt);
    smoothMidRef.current = THREE.MathUtils.damp(smoothMidRef.current, mid, 9, dt);
    smoothTrebleRef.current = THREE.MathUtils.damp(
      smoothTrebleRef.current,
      treble,
      11,
      dt
    );
    smoothEnergyRef.current = THREE.MathUtils.damp(
      smoothEnergyRef.current,
      energy,
      8,
      dt
    );

    material.uniforms.uTime.value = state.clock.elapsedTime;
    material.uniforms.uPixelRatio.value = Math.min(state.gl.getPixelRatio(), 2);
    material.uniforms.uPlayMix.value = playMixRef.current;
    material.uniforms.uBass.value = smoothBassRef.current;
    material.uniforms.uMid.value = smoothMidRef.current;
    material.uniforms.uTreble.value = smoothTrebleRef.current;
    material.uniforms.uEnergy.value = smoothEnergyRef.current;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
};
