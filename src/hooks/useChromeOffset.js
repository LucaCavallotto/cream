import { useLayoutEffect } from 'react';

// Keep scroll targets and the sidebar below the entire sticky header.
export default function useChromeOffset(chrome) {
  useLayoutEffect(() => {
    const header = chrome.current;
    if (!header) return;
    const root = document.documentElement;
    let frame;
    const measure = () => {
      root.style.setProperty('--chrome-height', `${header.getBoundingClientRect().height}px`);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    const observer = new ResizeObserver(schedule);
    observer.observe(header);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      root.style.removeProperty('--chrome-height');
    };
  }, [chrome]);
}
