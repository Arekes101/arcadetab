/** Draws a sprite written as rows of palette letters; "." is transparent. Centred on (x, y). */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  rows: readonly string[],
  palette: Record<string, string>,
  x: number,
  y: number,
  pixel: number,
): void {
  const left = Math.round(x - (rows[0]!.length * pixel) / 2);
  const top = Math.round(y - (rows.length * pixel) / 2);
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const color = palette[row[c]!];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(left + c * pixel, top + r * pixel, pixel, pixel);
    }
  });
}
