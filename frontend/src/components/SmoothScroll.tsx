import React, { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import { useLocation } from 'react-router-dom';

interface SmoothScrollProps {
  children: React.ReactNode;
}

const SmoothScroll: React.FC<SmoothScrollProps> = ({ children }) => {
  const lenisRef = useRef<Lenis | null>(null);
  const location = useLocation();

  useEffect(() => {
    let lenis: Lenis | null = null;
    
    try {
      // Initialize Lenis with optimized settings for smooth and non-blocking experience
      lenis = new Lenis({
        lerp: 0.05, // Lower lerp for smoother scrolling
        orientation: 'vertical',
        gestureOrientation: 'vertical',
        smoothWheel: true,
        wheelMultiplier: 1.2, // Slightly faster wheel for responsiveness
        touchMultiplier: 1.5,
        infinite: false,
        syncTouch: false, // Set to false to avoid blocking clicks and causing stickiness on touchpads
      });

      lenisRef.current = lenis;

      // RAF loop
      let rafId: number;
      function raf(time: number) {
        lenis?.raf(time);
        rafId = requestAnimationFrame(raf);
      }

      rafId = requestAnimationFrame(raf);

      // Global access for other components if needed
      (window as any).lenis = lenis;

      return () => {
        if (lenis) {
          lenis.destroy();
        }
        if (rafId) {
          cancelAnimationFrame(rafId);
        }
        lenisRef.current = null;
      };
    } catch (error) {
      console.error('SmoothScroll (Lenis) failed to initialize:', error);
    }
  }, []);

  // Scroll to top on route change
  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    }
  }, [location.pathname]);

  return <>{children}</>;
};

export default SmoothScroll;
