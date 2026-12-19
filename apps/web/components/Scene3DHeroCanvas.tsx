'use client';

// React Three Fiber maps three.js properties (args, attach, position,
// intensity, ...) onto its intrinsic elements (mesh, ambientLight, fog, ...).
// eslint-plugin-react's generic `no-unknown-property` rule does not know about
// R3F's element namespace and flags these valid props as unknown, so it is
// disabled for this R3F-only file.
/* eslint-disable react/no-unknown-property */

// The 3D chunk of the landing hero. Nothing imports this module statically:
// `Scene3DHero.tsx` fetches it with `import()` only once the scene tier
// (`lib/scene-tier.ts`) is `lite` or `full`, so a `still` visit downloads no
// three.js at all.

import { Canvas } from '@react-three/fiber';
import { OrbitControls, Float, MeshDistortMaterial } from '@react-three/drei';

export interface Scene3DHeroCanvasProps {
  /** The `lite` tier: pixel ratio 1 and lighter geometry. There is no post-processing at any tier. */
  readonly lite: boolean;
  /** The GPU context was lost; the hero puts its drawn backdrop back. */
  readonly onLost: () => void;
}

function HeroMesh({ lite }: { readonly lite: boolean }) {
  return (
    <Float speed={2} rotationIntensity={0.5} floatIntensity={1}>
      <mesh scale={2.5}>
        <octahedronGeometry args={[1, lite ? 2 : 4]} />
        <MeshDistortMaterial
          color="#2563EB"
          attach="material"
          distort={0.3}
          speed={2}
          roughness={0.2}
          metalness={0.8}
        />
      </mesh>
    </Float>
  );
}

export default function Scene3DHeroCanvas({ lite, onLost }: Scene3DHeroCanvasProps) {
  return (
    <Canvas
      camera={{ position: [0, 0, 5], fov: 50 }}
      dpr={lite ? 1 : [1, 2]}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', () => onLost(), { once: true });
      }}
    >
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 10, 5]} intensity={1} />
      <pointLight position={[-10, -10, -5]} intensity={0.5} color="#2563EB" />
      <HeroMesh lite={lite} />
      <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.5} />
      <fog attach="fog" args={['#0A0E27', 5, 15]} />
    </Canvas>
  );
}
