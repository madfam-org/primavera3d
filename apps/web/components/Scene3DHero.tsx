'use client';

import { useEffect, useState, type ComponentType } from 'react';

import {
  demoteTier,
  onTierChange,
  settleSceneTier,
  watchPreferences,
  type Tier,
} from '../lib/scene-tier';
import type { Scene3DHeroCanvasProps } from './Scene3DHeroCanvas';

// The landing hero's decorative scene (`-z-10`, `aria-hidden`). Whether a
// device may draw it is the MADFAM ecosystem's one device check
// (`lib/scene-tier.ts`):
//   - `still`: the static blueprint gradient below, and no three.js is fetched.
//     No WebGL2 or only a software renderer, reduced motion, reduced data or
//     Save-Data, a crawler or headless browser (Lighthouse included), or a very
//     small device.
//   - `lite`: the scene at pixel ratio 1 with lighter geometry.
//   - `full`: the scene at up to 2x pixel ratio.
// SSR and the first client render show the gradient; the 3D chunk
// (`Scene3DHeroCanvas.tsx`) is imported only after the tier settles to `lite`
// or `full`. A lost GPU context, or reduced motion or reduced data turned on
// while the page is open, puts the gradient back for the rest of the visit.

// Static gradient stand-in, the drawn equivalent of the scene — same dark
// blueprint palette, so the hero reads as intentional rather than broken.
function StaticHeroBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="h-full w-full bg-[radial-gradient(circle_at_50%_40%,rgba(37,99,235,0.25),transparent_60%)]"
    />
  );
}

type LiveScene = {
  readonly Canvas: ComponentType<Scene3DHeroCanvasProps>;
  readonly tier: Exclude<Tier, 'still'>;
};

export default function Scene3DHero() {
  const [scene, setScene] = useState<LiveScene | null>(null);

  useEffect(() => {
    let cancelled = false;
    const standDown = () => {
      cancelled = true;
      setScene(null);
    };
    const stopWatching = watchPreferences();
    const stopListening = onTierChange(next => {
      if (next.tier === 'still') standDown();
    });

    const { tier } = settleSceneTier();
    if (tier !== 'still') {
      import('./Scene3DHeroCanvas')
        .then(chunk => {
          if (!cancelled) setScene({ Canvas: chunk.default, tier });
        })
        .catch(() => {
          // The chunk failed to load: the gradient stays.
        });
    }

    return () => {
      cancelled = true;
      stopWatching();
      stopListening();
    };
  }, []);

  return (
    <div className="absolute inset-0 -z-10" aria-hidden="true">
      {scene ? (
        <scene.Canvas lite={scene.tier === 'lite'} onLost={() => demoteTier('still', 'lost')} />
      ) : (
        <StaticHeroBackdrop />
      )}
    </div>
  );
}
