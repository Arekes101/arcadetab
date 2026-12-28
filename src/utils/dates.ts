/** Local calendar date as YYYY-MM-DD. Daily resets follow the player's own clock, not UTC. */
export function dateKey(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Calendar arithmetic through the Date constructor, so DST changes cannot skip a day. */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function msUntilMidnight(now: Date = new Date()): number {
  return addDays(now, 1).getTime() - now.getTime();
}

export function lastDays(count: number, now: Date = new Date()): Date[] {
  return Array.from({ length: count }, (_, i) => addDays(now, i - count + 1));
}
