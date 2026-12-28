import { useEffect, useRef } from 'react';

const hasModifier = (e: KeyboardEvent) => e.ctrlKey || e.metaKey || e.altKey;

/**
 * Listens for keys only while `active`. The handler returns true for keys it used, and only those have
 * their default action cancelled, so browser shortcuts and focus navigation keep working.
 */
export function useKeyDown(handler: (e: KeyboardEvent) => boolean, active: boolean): void {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!hasModifier(e) && latest.current(e)) e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active]);
}

/** Tracks which of `codes` are held down. Released on pause, so no key sticks. */
export function useHeldKeys(codes: readonly string[], active: boolean) {
  const held = useRef(new Set<string>());
  const watched = useRef(codes).current;
  useEffect(() => {
    if (!active) return;
    const keys = held.current;
    const onDown = (e: KeyboardEvent) => {
      if (hasModifier(e) || !watched.includes(e.code)) return;
      keys.add(e.code);
      e.preventDefault();
    };
    const onUp = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      keys.clear();
    };
  }, [active, watched]);
  return held;
}
