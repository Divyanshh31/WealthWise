import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import './motion-demo.css';

const pointerTargets = '.poster-stage, .pillar-item';

/** Motion preview. Route changes animate the content while the workspace navigation stays in place. */
export function MotionDemo() {
  const { pathname, search } = useLocation();
  const authView = new URLSearchParams(search).get('auth');
  const route = pathname + (authView ? '?auth=' + authView : '');

  useEffect(() => {
    const root = document.getElementById('root');
    if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let animation: Animation | undefined;
    const enter = () => {
      const content = root.querySelector<HTMLElement>(
        '.workspace #main .page-title, .landing-shell .minimal-hero-copy, .auth-shell .auth-form'
      );
      if (!content || typeof content.animate !== 'function') return;
      observer.disconnect();
      animation = content.animate(
        [{ opacity: .82, translate: '0 7px' }, { opacity: 1, translate: '0 0' }],
        { duration: 260, easing: 'cubic-bezier(.2,.75,.25,1)' }
      );
    };
    const observer = new MutationObserver(enter);
    observer.observe(root, { childList: true, subtree: true });
    enter();
    return () => {
      observer.disconnect();
      animation?.cancel();
    };
  }, [route]);

  useEffect(() => {
    const pointer = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    let active: HTMLElement | null = null;
    let frame = 0;

    function clear() {
      active?.removeAttribute('data-demo-pointer');
      active = null;
    }

    function track(event: PointerEvent) {
      if (!pointer.matches || event.pointerType !== 'mouse') return;
      const target = (event.target as Element | null)?.closest<HTMLElement>(pointerTargets) ?? null;
      if (target !== active) clear();
      if (!target) return;
      active = target;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (target !== active || !target.isConnected) return;
        const box = target.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width));
        const y = Math.max(0, Math.min(1, (event.clientY - box.top) / box.height));
        target.style.setProperty('--demo-x', x * 100 + '%');
        target.style.setProperty('--demo-y', y * 100 + '%');
        target.style.setProperty('--demo-turn', (x - .5) * 4 + 'deg');
        target.setAttribute('data-demo-pointer', '');
      });
    }

    document.addEventListener('pointermove', track, { passive: true });
    document.documentElement.addEventListener('pointerleave', clear);
    window.addEventListener('blur', clear);
    return () => {
      cancelAnimationFrame(frame);
      clear();
      document.removeEventListener('pointermove', track);
      document.documentElement.removeEventListener('pointerleave', clear);
      window.removeEventListener('blur', clear);
    };
  }, []);

  return null;
}
