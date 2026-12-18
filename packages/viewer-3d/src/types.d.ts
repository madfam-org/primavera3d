import { ReactNode } from 'react';
export interface ModelViewerProps {
  children?: ReactNode;
  className?: string;
  showGrid?: boolean;
  showControls?: boolean;
  environment?:
    | 'studio'
    | 'city'
    | 'sunset'
    | 'dawn'
    | 'night'
    | 'warehouse'
    | 'forest'
    | 'apartment'
    | 'park'
    | 'lobby';
  /**
   * The tool's non-3D path, shown under the explanation when this device cannot
   * draw the 3D view (scene tier `still`): a thumbnail, a table, a 2D drawing.
   */
  fallback?: ReactNode;
}
export interface Scene3DProps {
  rotation?: boolean;
  scale?: number;
  position?: [number, number, number];
}
//# sourceMappingURL=types.d.ts.map
