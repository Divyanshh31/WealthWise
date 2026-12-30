import { useEffect, useRef, useState, type PointerEvent } from 'react';

type OpenMethod = 'hover' | 'click' | null;

/** Open on entry and give the pointer time to cross into the popup. */
export function useHoverDropdown() {
  const [method, setMethod] = useState<OpenMethod>(null);
  const timer = useRef<number>();
  const cancel = () => window.clearTimeout(timer.current);

  function close() {
    cancel();
    setMethod(null);
  }

  function toggle() {
    cancel();
    setMethod(current => current === 'click' ? null : 'click');
  }

  function hover(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    cancel();
    if (!method) setMethod(current => current ?? 'hover');
  }

  function leave(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return;
    cancel();
    if (method === 'hover') timer.current = window.setTimeout(() => {
      setMethod(current => current === 'hover' ? null : current);
    }, 200);
  }

  useEffect(() => {
    if (method !== 'hover') return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', dismiss);
    return () => document.removeEventListener('keydown', dismiss);
  }, [method]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return {
    open: method !== null,
    hovered: method === 'hover',
    close,
    toggle,
    show() { cancel(); setMethod('click'); },
    triggerHover: { onPointerEnter: hover, onPointerLeave: leave },
    popupHover: { onPointerEnter: cancel, onPointerLeave: leave, onFocus: cancel, onBlur: closeOnFocusExit },
  };

  function closeOnFocusExit(event: React.FocusEvent) {
    if (method === 'hover' && !event.currentTarget.contains(event.relatedTarget)) close();
  }
}
