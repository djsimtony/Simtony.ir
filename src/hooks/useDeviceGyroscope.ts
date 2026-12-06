import { useCallback, useEffect, useRef } from 'react';

export interface GyroState {
  x: number; // Left/right tilt normalized [-1, 1]
  y: number; // Forward/back tilt normalized [-1, 1]
  active: boolean;
}

interface PermissionEventConstructor {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function useDeviceGyroscope(enabled: boolean) {
  const gyroRef = useRef<GyroState>({ x: 0, y: 0, active: false });
  const baselineBetaRef = useRef<number | null>(null);
  const baselineGammaRef = useRef<number | null>(null);
  const orientationActiveRef = useRef(false);
  const listeningRef = useRef(false);
  const orientationHandlerRef = useRef<((e: DeviceOrientationEvent) => void) | null>(null);
  const motionHandlerRef = useRef<((e: DeviceMotionEvent) => void) | null>(null);

  const attachListeners = useCallback(() => {
    if (typeof window === 'undefined' || listeningRef.current) return;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.gamma !== 'number' || typeof e.beta !== 'number') return;

      orientationActiveRef.current = true;

      if (baselineBetaRef.current === null) {
        baselineBetaRef.current = clamp(e.beta, 15, 78);
      } else {
        baselineBetaRef.current +=
          (clamp(e.beta, 15, 78) - baselineBetaRef.current) * 0.002;
      }

      if (baselineGammaRef.current === null) {
        baselineGammaRef.current = clamp(e.gamma, -22, 22);
      } else {
        baselineGammaRef.current +=
          (clamp(e.gamma, -22, 22) - baselineGammaRef.current) * 0.002;
      }

      const deltaGamma = e.gamma - baselineGammaRef.current;
      const deltaBeta = e.beta - baselineBetaRef.current;

      const nextX = clamp(deltaGamma / 18, -1, 1);
      const nextY = clamp(deltaBeta / 18, -1, 1);

      gyroRef.current.x = gyroRef.current.x + (nextX - gyroRef.current.x) * 0.34;
      gyroRef.current.y = gyroRef.current.y + (nextY - gyroRef.current.y) * 0.34;
      gyroRef.current.active = true;
    };

    // Fallback for iOS webviews where DeviceOrientation gamma/beta may be null but gravity vector works
    const handleMotion = (e: DeviceMotionEvent) => {
      if (orientationActiveRef.current) return;
      const g = e.accelerationIncludingGravity;
      if (!g || typeof g.x !== 'number' || typeof g.y !== 'number') return;

      const nextX = clamp(g.x / 5.2, -1, 1);
      const nextY = clamp((g.y + 6.5) / 4.8, -1, 1);

      gyroRef.current.x = gyroRef.current.x + (nextX - gyroRef.current.x) * 0.2;
      gyroRef.current.y = gyroRef.current.y + (nextY - gyroRef.current.y) * 0.2;
      gyroRef.current.active = true;
    };

    orientationHandlerRef.current = handleOrientation;
    motionHandlerRef.current = handleMotion;
    window.addEventListener('deviceorientation', handleOrientation, true);
    window.addEventListener('devicemotion', handleMotion, true);
    listeningRef.current = true;
  }, []);

  // Must be called synchronously inside a real iOS click/touchend handler (never pointerdown)
  const requestGyroPermission = useCallback(() => {
    if (typeof window === 'undefined') return;

    const orientCtor = window.DeviceOrientationEvent as unknown as
      | PermissionEventConstructor
      | undefined;
    const motionCtor = window.DeviceMotionEvent as unknown as
      | PermissionEventConstructor
      | undefined;

    if (orientCtor && typeof orientCtor.requestPermission === 'function') {
      try {
        void orientCtor
          .requestPermission()
          .then((res) => {
            if (res === 'granted') {
              attachListeners();
            }
          })
          .catch(() => {
            // Try motion fallback permission if orientation fails
          });
      } catch {
        // Ignore synchronous error in restricted iframes
      }
    } else {
      attachListeners();
    }

    if (motionCtor && typeof motionCtor.requestPermission === 'function') {
      try {
        void motionCtor
          .requestPermission()
          .then((res) => {
            if (res === 'granted') {
              attachListeners();
            }
          })
          .catch(() => {
            // Ignore motion dismissal
          });
      } catch {
        // Ignore synchronous error
      }
    }
  }, [attachListeners]);

  useEffect(() => {
    if (!enabled) {
      gyroRef.current.x = 0;
      gyroRef.current.y = 0;
      gyroRef.current.active = false;
      return;
    }

    const orientCtor = window.DeviceOrientationEvent as unknown as
      | PermissionEventConstructor
      | undefined;

    if (!orientCtor || typeof orientCtor.requestPermission !== 'function') {
      attachListeners();
    }

    // iOS 13+ requires click or touchend (pointerdown does NOT satisfy Safari user-gesture check)
    const onGesture = () => {
      requestGyroPermission();
    };
    window.addEventListener('touchend', onGesture, { passive: true, capture: true });
    window.addEventListener('click', onGesture, { passive: true, capture: true });

    return () => {
      window.removeEventListener('touchend', onGesture, true);
      window.removeEventListener('click', onGesture, true);
      if (listeningRef.current) {
        if (orientationHandlerRef.current) {
          window.removeEventListener(
            'deviceorientation',
            orientationHandlerRef.current,
            true
          );
        }
        if (motionHandlerRef.current) {
          window.removeEventListener('devicemotion', motionHandlerRef.current, true);
        }
        listeningRef.current = false;
        orientationHandlerRef.current = null;
        motionHandlerRef.current = null;
      }
    };
  }, [attachListeners, enabled, requestGyroPermission]);

  return { gyroRef, requestGyroPermission };
}
