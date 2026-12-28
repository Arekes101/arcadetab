import { GAME_IDS, type ArcadeState } from '../types';
import { totalGames } from './stats';

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  xp: number;
  target: number;
  value: (state: ArcadeState) => number;
}

/** Each condition reads from recorded stats, so nothing can unlock without the gameplay behind it. */
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-blood', name: 'First Blood', description: 'Complete your first game', icon: 'swords', xp: 25, target: 1, value: totalGames },
  { id: 'snake-master', name: 'Snake Master', description: 'Score 100 in Snake', icon: 'worm', xp: 50, target: 100, value: (s) => s.stats.perGame.snake.bestScore },
  { id: 'sharpshooter', name: 'Sharpshooter', description: 'Hit 50 targets in Aim Trainer', icon: 'crosshair', xp: 50, target: 50, value: (s) => s.stats.aim.hits },
  { id: 'speed-demon', name: 'Speed Demon', description: 'Reach 70 WPM in Typing Racer', icon: 'gauge', xp: 100, target: 70, value: (s) => s.stats.typing.bestWpm },
  { id: 'memory-genius', name: 'Memory Genius', description: 'Complete a Memory Match game', icon: 'brain', xp: 25, target: 1, value: (s) => s.stats.perGame['memory-match'].plays },
  { id: 'arcade-addict', name: 'Arcade Addict', description: 'Play 50 games', icon: 'gamepad', xp: 150, target: 50, value: totalGames },
  { id: 'dedicated', name: 'Dedicated', description: 'Keep a 7-day streak', icon: 'flame', xp: 150, target: 7, value: (s) => s.streak.best },
  { id: 'siege-breaker', name: 'Siege Breaker', description: 'Reach wave 5 in Nova Siege', icon: 'rocket', xp: 75, target: 5, value: (s) => s.stats.nova.bestWave },
  { id: 'sharp-memory', name: 'Sharp Memory', description: 'Win Memory Match on Normal or Hard in under 2 moves per pair', icon: 'sparkles', xp: 75, target: 1, value: (s) => s.stats.memory.sharpWins },
  { id: 'steady-hand', name: 'Steady Hand', description: 'Finish Aim Trainer at 95% accuracy with 10+ hits', icon: 'target', xp: 75, target: 95, value: (s) => s.stats.aim.bestAccuracy },
  { id: 'full-circuit', name: 'Full Circuit', description: 'Play all five games', icon: 'grid', xp: 50, target: 5, value: (s) => GAME_IDS.filter((id) => s.stats.perGame[id].plays > 0).length },
  { id: 'clean-sweep', name: 'Clean Sweep', description: 'Finish all three daily challenges in one day', icon: 'calendar', xp: 75, target: 1, value: (s) => s.stats.dailySweeps },
  { id: 'high-roller', name: 'High Roller', description: 'Reach level 10', icon: 'crown', xp: 200, target: 10, value: (s) => s.player.level },
];

export const getAchievement = (id: string): AchievementDef | undefined => ACHIEVEMENTS.find((a) => a.id === id);

export const findNewlyUnlocked = (state: ArcadeState): AchievementDef[] =>
  ACHIEVEMENTS.filter((a) => !state.achievements[a.id] && a.value(state) >= a.target);
