import { useEffect, useState } from 'react';

function detectPortraitViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth < 1024 &&
    window.innerHeight > window.innerWidth * 1.05
  );
}

export function useIsPortrait(): boolean {
  const [isPortrait, setIsPortrait] = useState<boolean>(detectPortraitViewport);

  useEffect(() => {
    const onResize = () => {
      setIsPortrait(detectPortraitViewport());
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return isPortrait;
}
