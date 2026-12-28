import { useEffect, useRef, type PointerEvent, type RefObject } from 'react';

/** Backing store is fixed at 2x the logical size, which stays crisp at every size the stage is shown. */
const SCALE = 2;

interface Props {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  width: number;
  height: number;
  label: string;
  className?: string;
  onPress?: (x: number, y: number) => void;
}

export function CanvasStage({ canvasRef, width, height, label, className = '', onPress }: Props) {
  const handlePointer = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const box = e.currentTarget.getBoundingClientRect();
    onPress?.(((e.clientX - box.left) / box.width) * width, ((e.clientY - box.top) / box.height) * height);
  };
  return (
    <canvas
      ref={canvasRef}
      className={`stage-canvas ${className}`}
      width={width * SCALE}
      height={height * SCALE}
      style={{ aspectRatio: `${width} / ${height}` }}
      role="img"
      aria-label={label}
      onPointerDown={onPress ? handlePointer : undefined}
    />
  );
}

/** Returns a painter that hands the draw function a context already scaled to logical units. */
export function useCanvas(draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const latest = useRef(draw);
  latest.current = draw;
  const paint = useRef(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.imageSmoothingEnabled = false;
    latest.current(ctx);
  }).current;

  // First frame, before the loop starts; again once the pixel font is ready.
  useEffect(() => {
    let mounted = true;
    paint();
    void document.fonts.ready.then(() => mounted && paint());
    return () => {
      mounted = false;
    };
  }, [paint]);

  return { canvasRef, paint };
}
