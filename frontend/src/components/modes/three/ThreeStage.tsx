import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { installStudioEnvironment } from './pbrUtils';
import { RenderScale } from './renderScale';
import { useSceneAnimation } from './useSceneAnimation';

export interface ThreePointerInfo {
  ndc: THREE.Vector2;
  raycaster: THREE.Raycaster;
}

export interface ThreeStageContext {
  container: HTMLDivElement;
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  reducedMotion: boolean;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  onDispose: (cb: () => void) => void;
  setOnFrame: (cb: ((dt: number, elapsed: number) => void) | null) => void;
  setOnPointerMove: (cb: ((info: ThreePointerInfo) => void) | null) => void;
  setOnPointerClick: (cb: ((info: ThreePointerInfo) => void) | null) => void;
  setCursor: (cursor: string) => void;
  triggerResize: () => void;
  invalidate: () => void;
}

interface ThreeStageProps {
  paused?: boolean;
  speed?: number;
  heightClass?: string;
  inline?: boolean;
  environment?: boolean;

  onUnavailable?: () => void;
  ariaLabel: string;
  fallbackText?: string;
  onReady: (ctx: ThreeStageContext) => void | (() => void);
}

function disposeObjectResources(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) obj.dispose();
    if (obj instanceof THREE.Light) obj.dispose();
    if ('geometry' in obj && obj.geometry instanceof THREE.BufferGeometry) {
      obj.geometry.dispose();
    }
    if ('material' in obj && obj.material) {
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        if (!(mat instanceof THREE.Material)) continue;
        for (const value of Object.values(mat)) {
          if (value instanceof THREE.Texture) {
            value.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

export const ThreeStage: React.FC<ThreeStageProps> = ({
  paused = false,
  speed = 1,
  inline = false,
  environment = true,

  onUnavailable,
  heightClass = 'h-72 sm:h-80',
  ariaLabel,
  fallbackText = '3D-сцена недоступна у цьому браузері — скористайтеся кнопками.',
  onReady,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { pausedRef, startAnimation } = useSceneAnimation(paused, speed, inline ? 45 : 65);
  const onReadyRef = useRef(onReady);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || webglFailed) return;
    const fail = () => {
      setWebglFailed(true);
      onUnavailable?.();
    };

    let renderer: THREE.WebGLRenderer;
    try {
      const surface = document.createElement('canvas');
      const options: WebGLContextAttributes = {
        antialias: true,
        alpha: inline,
        powerPreference: inline ? 'default' : 'high-performance',
      };
      const context = surface.getContext('webgl2', options);
      if (!context) return fail();
      renderer = new THREE.WebGLRenderer({ canvas: surface, context, ...options });
    } catch {
      fail();
      return;
    }

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !inline;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const resolution = new RenderScale();
    const scaleFor = (width: number, height: number) =>
      resolution.pixelRatio(width, height, window.devicePixelRatio);

    const canvas = renderer.domElement;
    canvas.className = 'block h-full w-full outline-none';
    canvas.setAttribute('aria-label', ariaLabel);
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const envHandle = environment ? installStudioEnvironment(renderer, scene) : null;
    const initialW = Math.max(container.clientWidth, 320);
    const initialH = Math.max(container.clientHeight, 240);
    const camera = new THREE.PerspectiveCamera(42, initialW / initialH, 0.1, 120);
    renderer.setDrawingBufferSize(initialW, initialH, scaleFor(initialW, initialH));

    let onFrame: ((dt: number, elapsed: number) => void) | null = null;
    let onPointerMove: ((info: ThreePointerInfo) => void) | null = null;
    let onPointerClick: ((info: ThreePointerInfo) => void) | null = null;

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (pausedRef.current) return;
      updateNdc(e.clientX, e.clientY);
      onPointerMove?.({ ndc, raycaster });
    };

    const handleClick = (e: MouseEvent) => {
      if (pausedRef.current) return;
      updateNdc(e.clientX, e.clientY);
      onPointerClick?.({ ndc, raycaster });
    };

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('click', handleClick);
    canvas.addEventListener('webglcontextlost', fail);

    const { invalidate, stop } = startAnimation(container, (step, elapsed, frameMs, dirty) => {
      if (!inline && !pausedRef.current && !dirty && elapsed > 1.2 && resolution.sample(frameMs))
        triggerResize();
      onFrame?.(step, elapsed);
      renderer.render(scene, camera);
    });
    const triggerResize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      invalidate();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setDrawingBufferSize(w, h, scaleFor(w, h));
    };

    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => triggerResize()) : null;
    ro?.observe(container);

    const disposers: Array<() => void> = [];
    const cleanupUser = onReadyRef.current({
      container,
      canvas,
      renderer,
      reducedMotion,
      scene,
      camera,
      onDispose: (cb) => disposers.push(cb),
      setOnFrame: (cb) => {
        onFrame = cb;
      },
      setOnPointerMove: (cb) => {
        onPointerMove = cb;
      },
      setOnPointerClick: (cb) => {
        onPointerClick = cb;
      },
      setCursor: (cursor) => {
        canvas.style.cursor = cursor;
      },
      triggerResize,
      invalidate,
    });

    return () => {
      stop();
      ro?.disconnect();
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('click', handleClick);
      canvas.removeEventListener('webglcontextlost', fail);
      if (typeof cleanupUser === 'function') cleanupUser();
      disposers.forEach((dispose) => dispose());
      if (scene.background instanceof THREE.Texture) scene.background.dispose();
      disposeObjectResources(scene);
      envHandle?.dispose();
      renderer.dispose();
      // The next round can create a different renderer before the browser collects this one.
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [ariaLabel, onUnavailable, webglFailed, inline, environment, startAnimation, pausedRef]);

  return (
    <div
      ref={containerRef}
      data-unavailable={webglFailed || undefined}
      className={`relative w-full overflow-hidden select-none ${inline ? '' : 'rounded-[var(--ui-radius)] border border-line bg-[#0b0e14]'} ${heightClass}`}
    >
      {webglFailed && fallbackText && (
        <div className="flex h-full items-center justify-center p-4 text-center text-xs text-white">
          {fallbackText}
        </div>
      )}
    </div>
  );
};
