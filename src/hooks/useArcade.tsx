import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { audio } from '../services/audio';
import { rollDaily } from '../services/challenges';
import { applyGameResult } from '../services/progression';
import { loadState, subscribe, updateState } from '../services/storage';
import type { ArcadeState, GameResult, Rewards } from '../types';
import { dateKey, msUntilMidnight } from '../utils/dates';

interface Arcade {
  state: ArcadeState;
  storageError: string | null;
  update: (change: (state: ArcadeState) => ArcadeState) => Promise<void>;
  recordGame: (result: GameResult) => Promise<Rewards>;
}

const ArcadeContext = createContext<Arcade | null>(null);

export function useArcade(): Arcade {
  const value = useContext(ArcadeContext);
  if (!value) throw new Error('useArcade must be used inside ArcadeProvider');
  return value;
}

export function ArcadeProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const [state, setState] = useState<ArcadeState | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);

  const update = useCallback(async (change: (s: ArcadeState) => ArcadeState) => {
    const outcome = await updateState(change);
    setState(outcome.state);
    setStorageError(outcome.error);
  }, []);

  const recordGame = useCallback(
    async (result: GameResult) => {
      let rewards: Rewards | undefined;
      await update((current) => {
        const applied = applyGameResult(current, result);
        rewards = applied.rewards;
        return applied.state;
      });
      return rewards!;
    },
    [update],
  );

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribe((next) => active && setState(next));
    void loadState().then((outcome) => {
      if (!active) return;
      setState(outcome.state);
      setStorageError(outcome.error);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // New challenges at local midnight, and on return to a page that slept through it.
  const loaded = state !== null;
  useEffect(() => {
    if (!loaded) return;
    let timer: ReturnType<typeof setTimeout>;
    const roll = () => {
      clearTimeout(timer);
      timer = setTimeout(roll, msUntilMidnight() + 500);
      void update((s) => rollDaily(s, dateKey()));
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') roll();
    };
    roll();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [loaded, update]);

  const sound = state?.settings.sound;
  const music = state?.settings.music;
  const animations = state?.settings.animations;
  useEffect(() => {
    if (sound === undefined || music === undefined) return;
    audio.configure({ sound, music });
  }, [sound, music]);
  useEffect(() => {
    document.documentElement.dataset.motion = animations === false ? 'off' : 'on';
  }, [animations]);

  const value = useMemo(
    () => (state ? { state, storageError, update, recordGame } : null),
    [state, storageError, update, recordGame],
  );
  return value ? <ArcadeContext value={value}>{children}</ArcadeContext> : fallback;
}
