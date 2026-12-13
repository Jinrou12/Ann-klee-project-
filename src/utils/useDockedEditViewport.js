import { useState, useEffect } from 'react';

/**
 * Shared viewport width + sticky header height tracker for PC docked ReportSectionDrawer
 * and Mobile split-screen bottom-sheet editing (100% identical to AdminReportView / StudentHistoryView).
 */
export function useDockedEditViewport(isMobile = false) {
  const [headerHeight, setHeaderHeight] = useState(() => (isMobile ? 68 : 76));
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? (document.documentElement?.clientWidth || window.innerWidth) : 1440
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () =>
      setViewportWidth(document.documentElement?.clientWidth || window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const headerEl = document.querySelector('.monastic-app > header');
    if (!headerEl) return undefined;
    const syncH = () => {
      const h = Math.round(headerEl.getBoundingClientRect().height);
      if (h > 30) setHeaderHeight((prev) => (prev !== h ? h : prev));
    };
    syncH();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncH);
      ro.observe(headerEl);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', syncH);
    return () => window.removeEventListener('resize', syncH);
  }, [isMobile]);

  return { viewportWidth, headerHeight };
}
