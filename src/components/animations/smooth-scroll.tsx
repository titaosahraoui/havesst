"use client";

import { ReactLenis } from "lenis/react";
import "lenis/dist/lenis.css";

// Smooth scrolling for the storefront only (the admin keeps native scrolling).
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  return (
    <ReactLenis root options={{ lerp: 0.1, smoothWheel: true }}>
      {children}
    </ReactLenis>
  );
}
