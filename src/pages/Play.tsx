import { ArrowLeft, Pause, Play as PlayIcon, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { DifficultyPicker } from '../components/DifficultyPicker';
import { CoverArt } from '../components/CoverArt';
import { ResultScreen } from '../components/ResultScreen';
import { Button } from '../components/ui';
import { AimTrainer } from '../games/aim-trainer/AimTrainer';
import { MemoryMatch } from '../games/memory-match/MemoryMatch';
import { NovaSiege } from '../games/nova-siege/NovaSiege';
import type { GameMeta } from '../games/registry';
import type { FinishPayload, GameProps, HudItem } from '../games/shared/types';
import { Snake } from '../games/snake/Snake';
import { TypingRacer } from '../games/typing-racer/TypingRacer';
import { useArcade } from '../hooks/useArcade';
import { useKeyDown } from '../hooks/useKeys';
import { navigate } from '../hooks/useRoute';
import { audio } from '../services/audio';
import type { GameId, Rewards } from '../types';

const COMPONENTS: Record<GameId, ComponentType<GameProps>> = {
  snake: Snake,
  'nova-siege': NovaSiege,
  'memory-match': MemoryMatch,
  'typing-racer': TypingRacer,
  'aim-trainer': AimTrainer,
};

type Phase = 'ready' | 'countdown' | 'playing' | 'paused' | 'over';
/** Keys held at the moment of defeat must not dismiss the results. */
const RESULT_KEY_DELAY = 700;

export default function Play({ game }: { game: GameMeta }) {
  const { state, recordGame } = useArcade();
  const [difficulty, setDifficulty] = useState(state.settings.difficulty);
  const [phase, setPhase] = useState<Phase>('ready');
  const [runId, setRunId] = useState(0);
  const [count, setCount] = useState(3);
  const [hud, setHud] = useState<HudItem[]>([]);
  const [payload, setPayload] = useState<FinishPayload | null>(null);
  const [rewards, setRewards] = useState<Rewards | null>(null);
  const finishedRun = useRef(-1);
  const active = useRef({ ms: 0, since: 0 });
  const mounted = useRef(true);
  const overAt = useRef(0);
  const Game = COMPONENTS[game.id];
  const inRun = phase === 'countdown' || phase === 'playing' || phase === 'paused';

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const resume = useCallback(() => {
    setCount(3);
    setPhase(game.countdown ? 'countdown' : 'playing');
  }, [game.countdown]);

  const start = useCallback(() => {
    active.current = { ms: 0, since: 0 };
    setHud([]);
    setPayload(null);
    setRewards(null);
    setRunId((id) => id + 1);
    resume();
  }, [resume]);

  const pause = useCallback(() => setPhase((p) => (p === 'playing' || p === 'countdown' ? 'paused' : p)), []);
  const exit = () => navigate('/dashboard');

  // Playtime counts only the stretches spent actually playing.
  useEffect(() => {
    if (phase !== 'playing') return;
    const clock = active.current;
    clock.since = performance.now();
    audio.setMusicActive(true);
    return () => {
      clock.ms += performance.now() - clock.since;
      audio.setMusicActive(false);
    };
  }, [phase, runId]);

  useEffect(() => {
    if (phase !== 'countdown') return;
    audio.play('tick');
    const timer = setTimeout(() => (count > 1 ? setCount(count - 1) : setPhase('playing')), 650);
    return () => clearTimeout(timer);
  }, [phase, count]);

  useEffect(() => {
    if (phase !== 'playing' && phase !== 'countdown') return;
    const onHidden = () => document.hidden && pause();
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [phase, pause]);

  useKeyDown((e) => {
    if (e.repeat) return false;
    const pauseKey = e.code === 'Escape' || (e.code === 'KeyP' && game.pauseWithP);
    if (pauseKey && (phase === 'playing' || phase === 'countdown')) return pause(), true;
    if (pauseKey && phase === 'paused') return resume(), true;
    if (e.code === 'KeyR' && phase === 'paused') return start(), true;
    // A focused button handles its own Enter.
    const onControl = e.target instanceof Element && e.target.closest('button, input, a');
    if (e.code !== 'Enter' || onControl) return false;
    if (phase === 'ready') return start(), true;
    if (phase === 'paused') return resume(), true;
    if (phase === 'over' && performance.now() - overAt.current > RESULT_KEY_DELAY) return start(), true;
    return false;
  }, true);

  const onHud = useCallback((items: HudItem[]) => {
    setHud((old) => (old.length === items.length && old.every((o, i) => o.value === items[i]!.value) ? old : items));
  }, []);

  const onFinish = (result: FinishPayload) => {
    if (finishedRun.current === runId) return;
    finishedRun.current = runId;
    overAt.current = performance.now();
    const durationMs = Math.round(active.current.ms + performance.now() - active.current.since);
    setPayload(result);
    setPhase('over');
    void recordGame({ game: game.id, difficulty, score: result.score, durationMs, metrics: result.metrics }).then((r) => {
      if (mounted.current && finishedRun.current === runId) setRewards(r);
    });
  };

  return (
    <main className="play" data-phase={phase}>
      <header className="play-bar">
        <Button variant="icon" aria-label={inRun ? 'Pause and leave' : 'Back to arcade'} onClick={inRun && phase !== 'paused' ? pause : exit}><ArrowLeft size={18} aria-hidden /></Button>
        <h1>{game.name}</h1>
        <dl className="hud" data-testid="hud">
          {hud.map((h) => <div key={h.label}><dt>{h.label}</dt><dd>{h.value}</dd></div>)}
        </dl>
        <div className="play-actions">
          <Button variant="icon" aria-label={phase === 'paused' ? 'Resume' : 'Pause'} disabled={!inRun} onClick={phase === 'paused' ? resume : pause}>
            {phase === 'paused' ? <PlayIcon size={18} aria-hidden /> : <Pause size={18} aria-hidden />}
          </Button>
          <Button variant="icon" aria-label="Restart" disabled={!inRun} onClick={(e) => { e.currentTarget.blur(); start(); }}><RotateCcw size={18} aria-hidden /></Button>
        </div>
      </header>

      <div className={`stage stage-${game.id}`}>
        {phase === 'ready' ? (
          <div className="ready">
            <CoverArt game={game.id} active={state.settings.animations} />
            <div className="ready-body">
              <p className="ready-lead">{game.description}</p>
              <dl className="controls">
                {game.controls.map((c) => <div key={c.keys}><dt>{c.keys}</dt><dd>{c.action}</dd></div>)}
                <div><dt>{game.pauseWithP ? 'P or Esc' : 'Esc'}</dt><dd>Pause</dd></div>
              </dl>
              <p className="ready-tip">{game.tip}</p>
              <DifficultyPicker name="difficulty" value={difficulty} onChange={setDifficulty} />
              <Button variant="primary" className="btn-large" onClick={start}><PlayIcon size={16} fill="currentColor" aria-hidden /> Start game</Button>
            </div>
          </div>
        ) : (
          <Game key={runId} difficulty={difficulty} running={phase === 'playing'} animations={state.settings.animations} onHud={onHud} onFinish={onFinish} />
        )}
        {phase === 'countdown' && <div className="countdown" key={count} role="status">{count}</div>}
        {phase === 'paused' && (
          <div className="overlay" role="dialog" aria-label="Paused">
            <h2>Paused</h2>
            <div className="overlay-actions">
              <Button variant="primary" onClick={resume}>Resume</Button>
              <Button onClick={start}>Restart</Button>
              <Button onClick={exit}>Quit run</Button>
            </div>
            <p className="overlay-hint">Enter to resume, R to restart. Quitting does not save this run.</p>
          </div>
        )}
        {phase === 'over' && payload && <ResultScreen game={game} payload={payload} rewards={rewards} onRestart={start} onExit={exit} />}
      </div>
    </main>
  );
}
