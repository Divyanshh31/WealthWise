import { flushSync } from 'react-dom';

/** Run a DOM update inside a same-document View Transition when supported and motion is allowed. */
export function runViewTransition(update: () => void, focusSelector?: string) {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const focus = () => {
    if (focusSelector) document.querySelector<HTMLElement>(focusSelector)?.focus();
  };
  if (typeof document === 'undefined' || !document.startViewTransition || reduced) {
    update();
    if (focusSelector) requestAnimationFrame(focus);
    return;
  }
  const transition = document.startViewTransition(() => {
    flushSync(update);
  });
  if (focusSelector) void transition.finished.finally(focus);
}
