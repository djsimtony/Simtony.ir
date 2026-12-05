import { useCallback, useEffect, useRef } from 'react';

export interface GyroState {
  x: number; // Left/right tilt normalized [-1, 1]
  y: number; // Forward/back tilt normalized [-1, 1]
  active: boolean;
}

interface DeviceOrientationPermissionConstructor {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function useDeviceGyroscope(enabled: boolean) {
  const gyroRef = useRef<GyroState>({ x: 0, y: 0, active: false });
  const baselineBetaRef = useRef<number | null>(null);
  const baselineGammaRef = useRef<number | null>(null);
  const listeningRef = useRef(false);
  const listenerRef = useRef<((e: DeviceOrientationEvent) => void) | null>(null);

  const attachListener = useCallback(() => {
    if (typeof window === 'undefined' || listeningRef.current) return;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.gamma !== 'number' || typeof e.beta !== 'number') return;

      // Capture user's comfortable holding angle on first reading, then gently track slow posture shifts
      if (baselineBetaRef.current === null) {
        baselineBetaRef.current = clamp(e.beta, 15, 75);
      } else {
        baselineBetaRef.current +=
          (clamp(e.beta, 15, 75) - baselineBetaRef.current) * 0.008;
      }

      if (baselineGammaRef.current === null) {
        baselineGammaRef.current = clamp(e.gamma, -20, 20);
      } else {
        baselineGammaRef.current +=
          (clamp(e.gamma, -20, 20) - baselineGammaRef.current) * 0.008;
      }

      const deltaGamma = e.gamma - baselineGammaRef.current;
      const deltaBeta = e.beta - baselineBetaRef.current;

      // +/- 26 deg maps smoothly to [-1, 1]
      const nextX = clamp(deltaGamma / 26, -1, 1);
      const nextY = clamp(deltaBeta / 26, -1, 1);

      gyroRef.current.x = gyroRef.current.x + (nextX - gyroRef.current.x) * 0.25;
      gyroRef.current.y = gyroRef.current.y + (nextY - gyroRef.current.y) * 0.25;
      gyroRef.current.active = true;
    };

    listenerRef.current = handleOrientation;
    window.addEventListener('deviceorientation', handleOrientation, true);
    listeningRef.current = true;
  }, []);

  const requestGyroPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !enabled) return;
    const ctor = window.DeviceOrientationEvent as unknown as
      | DeviceOrientationPermissionConstructor
      | undefined;

    if (ctor && typeof ctor.requestPermission === 'function') {
      try {
        const res = await ctor.requestPermission();
        if (res === 'granted') {
          attachListener();
        }
      } catch {
        // Permission dismissed or unavailable inside embedded iframe
      }
      return;
    }

    attachListener();
  }, [attachListener, enabled]);

  useEffect(() => {
    if (!enabled) {
      gyroRef.current.x = 0;
      gyroRef.current.y = 0;
      gyroRef.current.active = false;
      return;
    }

    const ctor = window.DeviceOrientationEvent as unknown as
      | DeviceOrientationPermissionConstructor
      | undefined;

    // Android & non-iOS browsers emit deviceorientation without explicit prompt
    if (!ctor || typeof ctor.requestPermission !== 'function') {
      attachListener();
    }

    // Request iOS Safari gyroscope access seamlessly on the user's first tap
    const onFirstTouch = () => {
      void requestGyroPermission();
    };
    window.addEventListener('pointerdown', onFirstTouch, { once: true, passive: true });

    return () => {
      window.removeEventListener('pointerdown', onFirstTouch);
      if (listeningRef.current && listenerRef.current) {
        window.removeEventListener('deviceorientation', listenerRef.current, true);
        listeningRef.current = false;
        listenerRef.current = null;
      }
    };
  }, [attachListener, enabled, requestGyroPermission]);

  return { gyroRef, requestGyroPermission };
}
