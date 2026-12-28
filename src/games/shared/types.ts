import type { Difficulty, GameMetrics } from '../../types';

export interface HudItem {
  label: string;
  value: string;
}

export interface FinishPayload {
  headline: string;
  score: number;
  metrics: GameMetrics;
  summary: HudItem[];
}

/** The contract between GameShell and every game. A restart is a fresh mount, so games hold no reset logic. */
export interface GameProps {
  difficulty: Difficulty;
  /** False while counting down, paused or finished: no input, no timers, no animation frames. */
  running: boolean;
  animations: boolean;
  onHud: (items: HudItem[]) => void;
  onFinish: (payload: FinishPayload) => void;
}
