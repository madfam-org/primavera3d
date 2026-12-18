/** Types for `toolCapability.js`, which stays plain JavaScript beside the vendored scene tier. */
export type ToolTier = 'still' | 'lite' | 'full';
export type StillReason = 'no-webgl2' | 'software-renderer' | 'small-device';

export interface ToolCapability {
  readonly tier: ToolTier;
  /** Why the device is `still`; null otherwise. */
  readonly reason: StillReason | null;
  /** prefers-reduced-motion: stop auto-rotation and camera easing, never hide the viewport. */
  readonly reducedMotion: boolean;
}

export declare function readToolCapability(): ToolCapability;
export declare function prefersReducedMotion(): boolean;
export declare function stillMessage(reason: StillReason | null): string;
export declare function useToolCapability(): ToolCapability | null;
