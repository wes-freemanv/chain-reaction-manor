// Procedural sound effects with the Web Audio API (gameplan: no audio files). Subscribes to
// game events in main.ts. Browsers only start audio after a user gesture, so the context is
// created on the first key press or click; the Space that starts a Run counts.
import { bellDing } from './bell.ts';

/** Master volume for all effects, 0–1. */
const MASTER_GAIN = 0.5;
/** Length of the strike click at the start of the ding, seconds. */
const STRIKE_CLICK_S = 0.012;
/** Quietest level an envelope fades to before it stops (exponential ramps cannot reach 0). */
const SILENT = 0.0001;

export interface SfxLogEntry {
  name: string;
  gain: number;
  /** False when the browser had not started audio yet (no key press or click so far). */
  audible: boolean;
}

export interface Sfx {
  /** Dings the bell; louder the harder it was struck (speed in m/s). */
  bell(speedMps: number): void;
  /** Effects played so far (dev builds expose it as window.sfx_log for tests). */
  readonly log: readonly SfxLogEntry[];
}

export function createSfx(target: EventTarget = window): Sfx {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  const log: SfxLogEntry[] = [];

  const unlock = () => {
    try {
      if (!ctx) {
        ctx = new AudioContext();
        master = ctx.createGain();
        master.gain.value = MASTER_GAIN;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') void ctx.resume();
    } catch {
      ctx = null; // no audio available: effects stay silent, the game carries on
    }
  };
  for (const type of ['keydown', 'pointerdown']) target.addEventListener(type, unlock);

  return {
    log,
    bell(speedMps) {
      const ding = bellDing(speedMps);
      const audible = !!ctx && !!master && ctx.state === 'running';
      log.push({ name: 'bell', gain: ding.gain, audible });
      if (!ctx || !master || !audible) return;
      const now = ctx.currentTime;
      const out = ctx.createGain();
      out.gain.value = ding.gain;
      out.connect(master);

      // Partials: each a sine with an instant attack and an exponential fade.
      const total = ding.partials.reduce((sum, p) => sum + p.level, 0);
      for (const p of ding.partials) {
        const osc = ctx.createOscillator();
        osc.frequency.value = p.freq;
        const env = ctx.createGain();
        env.gain.setValueAtTime(p.level / total, now);
        env.gain.exponentialRampToValueAtTime(SILENT, now + p.decaySeconds);
        osc.connect(env).connect(out);
        osc.start(now);
        osc.stop(now + p.decaySeconds);
      }

      // Strike click: a very short burst of noise, brighter for harder hits.
      const frames = Math.ceil(ctx.sampleRate * STRIKE_CLICK_S);
      const buf = ctx.createBuffer(1, frames, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
      const click = ctx.createBufferSource();
      click.buffer = buf;
      const clickGain = ctx.createGain();
      clickGain.gain.value = 0.25 * ding.brightness;
      click.connect(clickGain).connect(out);
      click.start(now);
    },
  };
}
