'use client';

import { Suspense } from 'react';
import type { ComponentProps } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, Grid } from '@react-three/drei';
import { ModelViewerProps } from './types.js';

// drei doesn't re-export PresetsType from a stable subpath, so pull the exact
// `preset` prop type off the Environment component itself — robust to drei's
// internal module layout under nodenext resolution.
type EnvironmentPreset = NonNullable<ComponentProps<typeof Environment>['preset']>;
import { LoadingSpinner } from './LoadingSpinner.js';
import { stillMessage, useToolCapability } from './toolCapability.js';

// A viewer where 3D is the task: what it draws comes from the MADFAM scene
// tier's capability half (`toolCapability.js`), never from a guess.
//   still: a plain sentence saying why this device cannot draw the 3D view,
//          plus `fallback` (the tool's non-3D path: a thumbnail, a table).
//   lite:  pixel ratio 1.
//   full:  up to 2x.
// Reduced motion stops the camera's easing (and Scene3D's auto-rotation); it
// never hides the viewport.
export function ModelViewer({
  children,
  className,
  showGrid = true,
  showControls = true,
  environment = 'studio',
  fallback,
}: ModelViewerProps) {
  const capability = useToolCapability();

  if (capability === null) {
    return (
      <div className={className} style={{ width: '100%', height: '100%' }}>
        <LoadingSpinner />
      </div>
    );
  }

  if (capability.tier === 'still') {
    return (
      <div className={className} style={{ width: '100%', height: '100%' }}>
        <p role="status">{stillMessage(capability.reason)}</p>
        {fallback}
      </div>
    );
  }

  return (
    <div className={className} style={{ width: '100%', height: '100%' }}>
      <Suspense fallback={<LoadingSpinner />}>
        <Canvas
          camera={{ position: [5, 5, 5], fov: 50 }}
          shadows
          dpr={capability.tier === 'lite' ? 1 : [1, 2]}
        >
          <ambientLight intensity={0.5} />
          <directionalLight position={[10, 10, 10]} intensity={1} castShadow />
          {showGrid && (
            <Grid
              args={[10, 10]}
              cellColor="#6B7280"
              sectionColor="#374151"
              fadeDistance={30}
              fadeStrength={1}
              cellSize={1}
              sectionSize={3}
              followCamera={false}
              infiniteGrid={true}
            />
          )}
          {showControls && <OrbitControls enableDamping={!capability.reducedMotion} />}
          <Environment preset={environment as EnvironmentPreset} />
          {children}
        </Canvas>
      </Suspense>
    </div>
  );
}
