/**
 * PRIMAVERA3D'S SCENE TIER: the MADFAM ecosystem's one device check for 3D
 * scenes (`@madfam/scene-tier`, solarpunk-foundry `packages/scene-tier`,
 * vendored unedited in `lib/vendor/scene-tier/` with `SOURCE.json`), under
 * Primavera3D's own storage key. Every presentation scene in this app asks this
 * module, and nothing else, whether it may draw:
 *   - the landing hero's decorative scene (`components/Scene3DHero.tsx`).
 *
 * `still` draws no 3D and fetches no 3D bytes: no WebGL2 or only a software
 * renderer, reduced motion, reduced data or Save-Data, a crawler or headless
 * browser, or a very small device. `lite` is the light scene (pixel ratio 1,
 * lighter geometry): a phone, or a device known to have under 4 cores or 4 GB.
 * `full` is everything else, unknowns included.
 *
 * The root layout runs `PRIMAVERA3D_TIER_BOOTSTRAP` before the page paints, so
 * `<html data-tier>` is right from the first frame; a scene calls
 * `settleSceneTier()` right before it would fetch its chunk, and that may only
 * lower the tier. `?tier=still|lite|full` overrides it for QA.
 *
 * Tools where 3D is the task (`packages/viewer-3d`) are not presentation scenes
 * and do not use this gate.
 */
import {
  buildSceneTierBootstrap,
  currentTier,
  demoteTier,
  onTierChange,
  settleTier,
  watchPreferences,
} from './vendor/scene-tier';
import type { Tier, TierState } from './vendor/scene-tier';

export const PRIMAVERA3D_TIER_KEY = 'primavera3d.scene_tier.v1';

/** The classic inline script for the root layout (under 5 KB, no comments). */
export const PRIMAVERA3D_TIER_BOOTSTRAP = buildSceneTierBootstrap({
  storageKey: PRIMAVERA3D_TIER_KEY,
});

/** Probe once, right before a 3D chunk would load. Never raises the tier. */
export function settleSceneTier(): TierState {
  return settleTier({ storageKey: PRIMAVERA3D_TIER_KEY });
}

export { currentTier, demoteTier, onTierChange, watchPreferences };
export type { Tier, TierState };
