export const formatNumber = (n: number): string => Math.round(n).toLocaleString('en-US');

/** Coarse duration for totals: "45s", "12m", "3h 05m". */
export function formatPlaytime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}

/** Precise clock for timed games: "0:42.3". */
export function formatClock(ms: number): string {
  const tenths = Math.floor(ms / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths % 10}`;
}

export const plural = (n: number, word: string): string =>
  `${formatNumber(n)} ${word}${Math.round(n) === 1 ? '' : 's'}`;
