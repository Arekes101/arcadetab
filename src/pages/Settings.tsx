import { useState, type ReactNode } from 'react';
import { DifficultyPicker } from '../components/DifficultyPicker';
import { Avatar, AVATARS, Logo } from '../components/PixelArt';
import { Button, ConfirmDialog, Panel } from '../components/ui';
import { useArcade } from '../hooks/useArcade';
import { audio } from '../services/audio';
import { DEFAULT_NAME, NAME_MAX } from '../services/state';
import { resetProgress } from '../services/storage';
import type { Settings as SettingsShape } from '../types';

const Row = ({ title, note, children }: { title: string; note: string; children: ReactNode }) => (
  <div className="setting">
    <div><strong>{title}</strong><span>{note}</span></div>
    {children}
  </div>
);

const Toggle = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) => (
  <input className="toggle" type="checkbox" role="switch" aria-label={label} checked={checked} onChange={(e) => onChange(e.target.checked)} />
);

export function Settings() {
  const { state, update } = useArcade();
  const { settings, player } = state;
  const [name, setName] = useState(player.name);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState('');

  const change = (patch: Partial<SettingsShape>) => void update((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  const saveName = () => {
    const next = name.trim().slice(0, NAME_MAX) || DEFAULT_NAME;
    setName(next);
    if (next !== player.name) void update((s) => ({ ...s, player: { ...s.player, name: next } }));
  };
  const reset = async () => {
    setConfirming(false);
    await update(resetProgress);
    setNotice('Game data cleared. Fresh start!');
  };

  return (
    <>
      <h1 className="page-title">Settings</h1>
      <div className="settings">
        <Panel title="Player">
          <Row title="Name" note={`Up to ${NAME_MAX} characters`}>
            <input className="text-input" aria-label="Player name" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} onBlur={saveName} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          </Row>
          <fieldset className="avatars">
            <legend className="sr-only">Avatar</legend>
            {AVATARS.map((label, i) => (
              <label key={label} title={label}>
                <input type="radio" name="avatar" aria-label={label} checked={player.avatar === i} onChange={() => void update((s) => ({ ...s, player: { ...s.player, avatar: i } }))} />
                <span><Avatar index={i} size={36} /></span>
              </label>
            ))}
          </fieldset>
        </Panel>
        <Panel title="Game">
          <Row title="Sound effects" note="Blips, hits and fanfares">
            <Toggle label="Sound effects" checked={settings.sound} onChange={(sound) => {
              change({ sound });
              if (sound) {
                audio.configure({ ...settings, sound });
                audio.play('power');
              }
            }} />
          </Row>
          <Row title="Music" note="Plays only while a game is running"><Toggle label="Music" checked={settings.music} onChange={(music) => change({ music })} /></Row>
          <Row title="Animations" note="Transitions, particles and screen shake"><Toggle label="Animations" checked={settings.animations} onChange={(animations) => change({ animations })} /></Row>
          <Row title="Default difficulty" note="You can change it before each game"><DifficultyPicker name="default-difficulty" value={settings.difficulty} onChange={(difficulty) => change({ difficulty })} /></Row>
        </Panel>
        <Panel title="Data">
          <Row title="Reset game data" note="Clears XP, scores, stats, streak and achievements">
            <Button variant="danger" onClick={() => setConfirming(true)}>Reset data</Button>
          </Row>
          <p className="notice" role="status">{notice}</p>
        </Panel>
        <Panel title="About">
          <div className="about">
            <Logo size={48} />
            <div>
              <p><strong>ArcadeTab {globalThis.chrome?.runtime?.getManifest?.().version ?? 'dev'}</strong></p>
              <p>Five small games in your toolbar. Everything is stored on this device: no account, no tracking, no network requests.</p>
              <p>Fonts: Press Start 2P and Chakra Petch (OFL). Icons: Lucide (ISC).</p>
            </div>
          </div>
        </Panel>
      </div>
      {confirming && (
        <ConfirmDialog title="Reset all game data?" confirmLabel="Reset data" onConfirm={() => void reset()} onCancel={() => setConfirming(false)}>
          This permanently deletes your level, XP, high scores, statistics, streak and achievements. Your name and settings are kept.
        </ConfirmDialog>
      )}
    </>
  );
}
