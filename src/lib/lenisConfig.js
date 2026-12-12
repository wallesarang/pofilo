import Lenis from "lenis";

/**
 * Standard smooth, slightly slow Lenis configuration synced with GSAP ScrollTrigger.
 */
export function createSmoothLenis() {
  return new Lenis({
    duration: 1.4,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    wheelMultiplier: 0.75,
    touchMultiplier: 1,
    autoRaf: false,
  });
}
