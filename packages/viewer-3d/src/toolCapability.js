'use client';
// What this device can draw in a tool viewport, from the MADFAM ecosystem's one
// device check (@madfam/scene-tier, vendored unedited in ./vendor/scene-tier/
// with SOURCE.json). Plain JavaScript with toolCapability.d.ts beside it, like
// the package it wraps, so it needs no build step of its own.
//
// In a viewer, 3D is the task: the capability half only (README «Presentation
// scenes and tools»). Reduced motion never hides the viewport; it only stops
// auto-rotation and animated camera moves.
//   still: no WebGL2, only a software renderer, or a device known to be very
//          small. The viewer says so plainly and shows its non-3D fallback.
//   lite:  pixel ratio 1.
//   full:  everything.
import { useEffect, useState } from 'react';
import { capabilityTier, readCheapSignals } from './vendor/scene-tier/core.js';
import { probeWebgl } from './vendor/scene-tier/browser.js';

/** One WebGL2 probe per page load: the hardware does not change while it is open. */
let probed = null;

/** Read on the client only (it creates and releases one WebGL2 context the first time). */
export function readToolCapability() {
  if (probed === null) probed = probeWebgl();
  const signals = readCheapSignals(window);
  const tier = capabilityTier({
    ...signals,
    webgl2: probed.webgl2,
    softwareRenderer: probed.softwareRenderer,
  });
  let reason = null;
  if (tier === 'still') {
    reason = !probed.webgl2
      ? 'no-webgl2'
      : probed.softwareRenderer
        ? 'software-renderer'
        : 'small-device';
  }
  return { tier, reason, reducedMotion: signals.reducedMotion };
}

/** Whether the visitor asked for reduced motion (stops auto-rotation and camera easing only). */
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && readCheapSignals(window).reducedMotion;
}

/** The plain sentence a viewer shows on `still`. */
export function stillMessage(reason) {
  if (reason === 'no-webgl2')
    return 'This browser cannot draw the 3D view: WebGL2 is not available.';
  if (reason === 'software-renderer')
    return 'This device cannot draw the 3D view: it has no graphics acceleration (only a software renderer).';
  return 'This device cannot draw the 3D view: it is below the minimum memory or processor for it.';
}

/** `null` during SSR and the first client render, then the capability. */
export function useToolCapability() {
  const [capability, setCapability] = useState(null);
  useEffect(() => {
    setCapability(readToolCapability());
  }, []);
  return capability;
}
