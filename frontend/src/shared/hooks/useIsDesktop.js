import { useState, useEffect } from 'react';

/**
 * Hook theo dõi kích thước viewport vượt ngưỡng desktop hay chưa.
 */
export function useIsDesktop(breakpoint = 920) {
  const [isDesktop, setIsDesktop] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth > breakpoint;
    }
    return true;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(`(min-width: ${breakpoint + 1}px)`);
    if (!mql) return;
    const handler = (e) => setIsDesktop(Boolean(e?.matches));
    setIsDesktop(Boolean(mql.matches));

    if (mql.addEventListener) {
      mql.addEventListener('change', handler);
      return () => mql.removeEventListener('change', handler);
    }
    if (mql.addListener) {
      mql.addListener(handler);
      return () => mql.removeListener(handler);
    }
  }, [breakpoint]);

  return isDesktop;
}
