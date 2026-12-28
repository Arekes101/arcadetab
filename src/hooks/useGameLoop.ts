import { useEffect, useRef } from 'react';

const MAX_STEP_MS = 50;

/** Runs `frame(dtSeconds)` on every animation frame while `running`. Stops on pause and on unmount. */
export function useGameLoop(frame: (dt: number) => void, running: boolean): void {
  const latest = useRef(frame);
  latest.current = frame;

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let id = requestAnimationFrame(function tick(now) {
      id = requestAnimationFrame(tick);
      // Clamped so a stalled tab resumes smoothly instead of jumping ahead.
      const dt = Math.min(MAX_STEP_MS, Math.max(0, now - last)) / 1000;
      last = now;
      latest.current(dt);
    });
    return () => cancelAnimationFrame(id);
  }, [running]);
}
