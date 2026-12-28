export const GAME_IDS = [
  'snake',
  'nova-siege',
  'memory-match',
  'typing-racer',
  'aim-trainer',
] as const;
export type GameId = (typeof GAME_IDS)[number];

export const DIFFICULTIES = ['easy', 'normal', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** Game-specific measurements. A game only fills in the ones it actually measured. */
export interface GameMetrics {
  /** Typing Racer */
  wpm?: number;
  mistakes?: number;
  /** Typing Racer and Aim Trainer, 0-100 */
  accuracy?: number;
  /** Aim Trainer */
  hits?: number;
  clicks?: number;
  avgReactionMs?: number;
  /** Memory Match */
  timeMs?: number;
  moves?: number;
  pairs?: number;
  /** Nova Siege */
  wave?: number;
  kills?: number;
}

export interface GameResult {
  game: GameId;
  difficulty: Difficulty;
  score: number;
  durationMs: number;
  metrics: GameMetrics;
}

export interface PerGameStats {
  plays: number;
  playMs: number;
  xp: number;
  bestScore: number;
}

export interface DayStats {
  games: number;
  xp: number;
  playMs: number;
}

export interface Stats {
  perGame: Record<GameId, PerGameStats>;
  /** Keyed by local calendar date, YYYY-MM-DD. */
  days: Record<string, DayStats>;
  typing: { wpmSum: number; bestWpm: number; bestAccuracy: number; recentWpm: number[] };
  aim: { hits: number; clicks: number; reactionSumMs: number; bestReactionMs: number | null; bestAccuracy: number };
  memory: { bestTimeMs: Record<Difficulty, number | null>; sharpWins: number };
  nova: { bestWave: number; kills: number };
  /** Days on which all three daily challenges were completed. */
  dailySweeps: number;
}

export interface ChallengeProgress {
  id: string;
  progress: number;
  completed: boolean;
}

export interface Settings {
  sound: boolean;
  music: boolean;
  animations: boolean;
  difficulty: Difficulty;
}

export interface ArcadeState {
  version: 1;
  player: { name: string; avatar: number; level: number; xp: number };
  /** Achievement id -> unlock timestamp. */
  achievements: Record<string, number>;
  stats: Stats;
  daily: { date: string; challenges: ChallengeProgress[] };
  streak: { current: number; best: number; lastPlayed: string | null };
  settings: Settings;
}

export interface Rewards {
  /** XP from the run itself, before challenge and achievement bonuses. */
  runXp: number;
  totalXp: number;
  xpBefore: number;
  xpAfter: number;
  levelBefore: number;
  levelAfter: number;
  newBest: boolean;
  achievements: string[];
  challenges: string[];
}
