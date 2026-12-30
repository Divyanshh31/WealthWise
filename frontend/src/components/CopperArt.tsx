import { useEffect, useRef, useState } from 'react';

type SceneModule = { mountCopperScene: (canvas: HTMLCanvasElement) => Promise<(() => void) | null> };

export function CopperArt() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let active = true;
    let stop: (() => void) | null = null;
    let pending = false;

    async function mount() {
      if (reduce.matches || pending || stop) return;
      pending = true;
      try {
        const src = '/visual/copper-scene.js';
        const module = await import(/* @vite-ignore */ src) as SceneModule;
        if (!active || reduce.matches) return;
        const cleanup = await module.mountCopperScene(surface!);
        if (!active || reduce.matches) {
          cleanup?.();
          return;
        }
        stop = cleanup;
        if (stop) setReady(true);
      } catch {
        // Keep the original image visible if WebGL or the scene is unavailable.
      } finally {
        pending = false;
      }
    }

    function sync() {
      if (reduce.matches) {
        stop?.();
        stop = null;
        setReady(false);
      } else {
        void mount();
      }
    }

    const restoreFallback = () => setReady(false);
    surface.addEventListener('webglcontextlost', restoreFallback);
    reduce.addEventListener('change', sync);
    sync();
    return () => {
      active = false;
      stop?.();
      reduce.removeEventListener('change', sync);
      surface.removeEventListener('webglcontextlost', restoreFallback);
    };
  }, []);

  return (
    <div className="copper-art" data-webgl={ready}>
      <img className="copper-art-fallback" src="/visual/wealthwise-copper-card.webp" alt="" fetchPriority="high" />
      <canvas ref={canvas} className="copper-art-canvas" aria-hidden="true" />
    </div>
  );
}
