/** Going from level L to L+1 costs 100 + 50 * (L - 1) XP. */
export const xpToAdvance = (level: number): number => 100 + 50 * (level - 1);

/** Total XP needed to stand at the start of a level. */
export const xpAtLevel = (level: number): number => 25 * (level - 1) * (level + 2);

export function levelFromXp(xp: number): number {
  let level = 1;
  while (xp >= xpAtLevel(level + 1)) level++;
  return level;
}

export function levelProgress(xp: number): { level: number; into: number; needed: number; ratio: number } {
  const level = levelFromXp(xp);
  const into = xp - xpAtLevel(level);
  const needed = xpToAdvance(level);
  return { level, into, needed, ratio: into / needed };
}
