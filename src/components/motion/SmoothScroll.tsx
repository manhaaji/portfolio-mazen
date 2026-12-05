import { useEffect } from 'react';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useLocation } from 'react-router-dom';
import { prefersReducedMotion, setLenis, scrollToTop } from '../../lib/scroll';

gsap.registerPlugin(ScrollTrigger);

/** Inertia scrolling (Lenis) kept in sync with GSAP ScrollTrigger. */
export function SmoothScroll() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    // Touch screens already scroll natively with momentum; Lenis there only adds a scroll read per frame.
    if (prefersReducedMotion() || window.matchMedia('(hover: none) and (pointer: coarse)').matches) return;
    // lerp (not a fixed duration): each wheel tick continues the glide instead of restarting a 0.85 s ease,
    // so scrolling down follows the hand closely and never feels heavy.
    const lenis = new Lenis({ lerp: 0.14, smoothWheel: true, wheelMultiplier: 1.1 });
    setLenis(lenis);
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(250, 33); // absorb stalls instead of jumping ahead
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      setLenis(null);
    };
  }, []);

  // New page → start at the top (unless we're jumping to a section).
  useEffect(() => {
    if (!hash) scrollToTop(true);
    const id = setTimeout(() => ScrollTrigger.refresh(), 700);
    return () => clearTimeout(id);
  }, [pathname, hash]);

  return null;
}
