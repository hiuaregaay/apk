import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { addStudioLightRig, ArcadeThreeHandle, createArcadeThree } from '../../three/arcadeThree';

export interface TwoPlayer3DSetupContext {
  handle: ArcadeThreeHandle;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  raycastFloor: (clientX: number, clientY: number, planeY?: number) => { x: number; z: number } | null;
  onCleanup: (fn: () => void) => void;
}

interface TwoPlayer3DCanvasProps {
  backgroundHex?: number;
  fogHex?: number;
  camPos: [number, number, number];
  lookAt?: [number, number, number];
  fov?: number;
  shadowBounds?: number;
  adaptPortrait?: boolean;
  minWorldWidth?: number;
  setup: (ctx: TwoPlayer3DSetupContext) => (dt: number, elapsed: number) => void;
  deps?: unknown[];
  className?: string;
}

export const TwoPlayer3DCanvas: React.FC<TwoPlayer3DCanvasProps> = ({
  backgroundHex = 0x0b1220,
  fogHex = 0x0b1220,
  camPos,
  lookAt = [0, 0, 0],
  fov = 44,
  shadowBounds = 9,
  adaptPortrait = true,
  minWorldWidth = 8.8,
  setup,
  deps = [],
  className = 'w-full h-full',
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const setupRef = useRef(setup);
  setupRef.current = setup;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const handle = createArcadeThree(mount, backgroundHex, fogHex, { maxDpr: 1.25, shadows: false });
    const { scene, renderer } = handle;
    const initW = Math.max(180, mount.clientWidth);
    const initH = Math.max(180, mount.clientHeight);
    const camera = new THREE.PerspectiveCamera(fov, initW / initH, 0.2, 80);

    const applyCamFraming = (w: number, h: number) => {
      const aspect = w / Math.max(1, h);
      const dx = camPos[0] - lookAt[0];
      const dy = camPos[1] - lookAt[1];
      const dz = camPos[2] - lookAt[2];
      const baseDist = Math.hypot(dx, dy, dz);
      const halfTan = Math.tan(THREE.MathUtils.degToRad(fov) * 0.5);
      const minDist = (minWorldWidth * 0.5) / (halfTan * Math.max(0.36, aspect));
      const widthScale = baseDist > 0 ? Math.max(1.0, minDist / baseDist) : 1.0;
      const portraitScale = adaptPortrait && aspect < 0.9 ? Math.min(2.35, 1.05 / Math.max(0.42, aspect)) : 1.0;
      const scale = adaptPortrait ? Math.max(widthScale, portraitScale) : 1.0;
      camera.position.set(lookAt[0] + dx * scale, lookAt[1] + dy * scale, lookAt[2] + dz * scale);
      camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    };
    applyCamFraming(initW, initH);

    addStudioLightRig(scene, {
      keyPos: [7, 16, 8],
      shadowBounds,
      shadowMapSize: 512,
    });

    const cleanups: (() => void)[] = [];
    const rayPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hit = new THREE.Vector3();

    const raycastFloor = (clientX: number, clientY: number, planeY = 0) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      rayPlane.constant = -planeY;
      raycaster.setFromCamera(ndc, camera);
      return raycaster.ray.intersectPlane(rayPlane, hit) ? { x: hit.x, z: hit.z } : null;
    };

    const step = setupRef.current({
      handle,
      scene,
      camera,
      raycastFloor,
      onCleanup: (fn) => cleanups.push(fn),
    });

    const ro = new ResizeObserver(() => {
      const mw = Math.max(160, mount.clientWidth);
      const mh = Math.max(160, mount.clientHeight);
      handle.resize(mw, mh, camera);
      applyCamFraming(mw, mh);
    });
    ro.observe(mount);

    const stopLoop = handle.startLoop(step, camera);

    return () => {
      stopLoop();
      ro.disconnect();
      for (const fn of cleanups) {
        try {
          fn();
        } catch {
          // ignore
        }
      }
      handle.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return <div ref={mountRef} className={className} />;
};
