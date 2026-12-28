/** All sound is synthesised with Web Audio, so there are no audio files to ship or license. */
type Sound =
  | 'click' | 'eat' | 'bonus' | 'die' | 'shoot' | 'hit' | 'boom' | 'hurt' | 'power'
  | 'flip' | 'match' | 'miss' | 'key' | 'error' | 'win' | 'levelup' | 'tick';

interface Note { f: number; to?: number; at?: number; d: number; type?: OscillatorType; v?: number }

const SOUNDS: Record<Sound, Note[]> = {
  click: [{ f: 520, d: 0.04 }],
  eat: [{ f: 420, to: 760, d: 0.08 }],
  bonus: [{ f: 620, d: 0.07 }, { f: 930, at: 0.07, d: 0.12 }],
  die: [{ f: 330, to: 60, d: 0.45, type: 'sawtooth' }],
  shoot: [{ f: 980, to: 360, d: 0.07, v: 0.35 }],
  hit: [{ f: 240, to: 170, d: 0.06 }],
  boom: [{ f: 190, to: 45, d: 0.18, type: 'sawtooth' }],
  hurt: [{ f: 260, to: 50, d: 0.35, type: 'sawtooth' }],
  power: [{ f: 400, d: 0.06 }, { f: 600, at: 0.06, d: 0.06 }, { f: 900, at: 0.12, d: 0.12 }],
  flip: [{ f: 300, to: 440, d: 0.05, type: 'triangle' }],
  match: [{ f: 590, d: 0.08 }, { f: 885, at: 0.08, d: 0.14 }],
  miss: [{ f: 210, to: 140, d: 0.14, type: 'triangle' }],
  key: [{ f: 640, d: 0.02, v: 0.3 }],
  error: [{ f: 150, d: 0.07 }],
  win: [{ f: 440, d: 0.1 }, { f: 554, at: 0.1, d: 0.1 }, { f: 659, at: 0.2, d: 0.1 }, { f: 988, at: 0.3, d: 0.25 }],
  levelup: [{ f: 392, d: 0.09 }, { f: 587, at: 0.09, d: 0.09 }, { f: 784, at: 0.18, d: 0.09 }, { f: 1175, at: 0.27, d: 0.35 }],
  tick: [{ f: 440, d: 0.06, type: 'triangle' }],
};

const STEP = 60 / 116 / 4; // sixteenth notes at 116 BPM
const SCALE = [0, 3, 5, 7, 10, 12, 15];
const ROOTS = [45, 45, 41, 48, 50, 50, 43, 40]; // one bass root (MIDI) per bar
const midi = (n: number): number => 440 * 2 ** ((n - 69) / 12);

class ArcadeAudio {
  private context: AudioContext | null = null;
  private config = { sound: true, music: true };
  private wantsMusic = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private musicBus: GainNode | null = null;
  private step = 0;
  private nextAt = 0;
  private degree = 3;

  configure(config: { sound: boolean; music: boolean }): void {
    this.config = { sound: config.sound, music: config.music };
    this.syncMusic();
  }

  play(name: Sound): void {
    if (!this.config.sound) return;
    const context = this.getContext();
    if (!context) return;
    for (const n of SOUNDS[name]) this.note(context, context.destination, n, context.currentTime, 0.07);
  }

  setMusicActive(active: boolean): void {
    this.wantsMusic = active;
    this.syncMusic();
  }

  private getContext(): AudioContext | null {
    try {
      this.context ??= new AudioContext();
      if (this.context.state === 'suspended') void this.context.resume().catch(() => undefined);
      return this.context;
    } catch {
      return null; // No audio device: the games stay playable in silence.
    }
  }

  private note(context: AudioContext, out: AudioNode, n: Note, base: number, volume: number): void {
    const start = base + (n.at ?? 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = n.type ?? 'square';
    osc.frequency.setValueAtTime(n.f, start);
    if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, start + n.d);
    gain.gain.setValueAtTime(volume * (n.v ?? 1), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + n.d);
    osc.connect(gain).connect(out);
    osc.start(start);
    osc.stop(start + n.d + 0.02);
  }

  private syncMusic(): void {
    const shouldPlay = this.wantsMusic && this.config.music;
    if (shouldPlay && this.timer === null) {
      const context = this.getContext();
      if (!context) return;
      this.musicBus = context.createGain();
      this.musicBus.gain.value = 0.5;
      this.musicBus.connect(context.destination);
      this.nextAt = context.currentTime + 0.05;
      this.timer = setInterval(() => this.schedule(context), 50);
    } else if (!shouldPlay && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
      this.musicBus?.disconnect();
      this.musicBus = null;
    }
  }

  /** Queues notes slightly ahead of time; the melody is a random walk over a minor pentatonic scale. */
  private schedule(context: AudioContext): void {
    if (!this.musicBus) return;
    // After a throttled or suspended stretch, skip ahead instead of rushing through missed notes.
    if (this.nextAt < context.currentTime) this.nextAt = context.currentTime + 0.02;
    while (this.nextAt < context.currentTime + 0.15) {
      const root = ROOTS[Math.floor(this.step / 16) % ROOTS.length]!;
      const beat = this.step % 16;
      if (beat % 4 === 0 || beat === 10) {
        this.note(context, this.musicBus, { f: midi(root), d: 0.2, type: 'triangle' }, this.nextAt, 0.09);
      }
      if (beat % 2 === 0 && Math.random() < 0.7) {
        this.degree = Math.min(SCALE.length - 1, Math.max(0, this.degree + Math.floor(Math.random() * 5) - 2));
        this.note(context, this.musicBus, { f: midi(69 + SCALE[this.degree]!), d: 0.13 }, this.nextAt, 0.022);
      }
      this.step += 1;
      this.nextAt += STEP;
    }
  }
}

export const audio = new ArcadeAudio();
