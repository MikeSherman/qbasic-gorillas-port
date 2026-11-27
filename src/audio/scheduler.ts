// Pure scheduler: turns the PLAY note events of one PLAY call into timed tones.
// Semantics follow QB64 internal/c/parts/audio/out/audio.cpp (sub_play, SendWaveformToQueue):
//  - every PLAY call appends its samples to ONE raw queue, after anything still queued
//    (SendWaveformToQueue pushes sample frames at the queue end, lines 788-817);
//  - MB (background) returns at once (line 1520); MF (foreground) blocks until the
//    whole queue has drained (lines 811-816, 1524);
//  - a note of full length L with MN/ML/MS pause p sounds for L*(1-p) then is silent
//    for L*p (lines 1344-1350); the wave amplitude is v/100, default v=50 (lines 905, 1344).
// No Web Audio here, so it is testable in Node and has no effect on frames or waits.
import { DEFAULT_TARGET, type RenderTarget } from '../sim/target.ts';
import type { PlayCall, Tone } from './types.ts';

export const NOTE_GAIN = 0.5; // QB64 default V50 => amplitude 0.5 (audio.cpp:905,1344)
/** qbasic target: a +/-1 square wave has sqrt(3) x the RMS of a +/-1 triangle, so scale it down to the same loudness. */
export const SQUARE_GAIN = NOTE_GAIN / Math.sqrt(3);
export const SILENT_AT_HZ = 20000; // GenerateWaveform makes silence at >= 20000 Hz (audio.cpp:698)

/**
 * Audible length of a note: QB64 GenerateWaveform keeps the samples up to the note's last
 * rising zero crossing (waveend, audio.cpp:742-760), so every note ends after a whole number
 * of cycles, at 0 on the way up, and the rest of its slot is silence. Cutting at soundSeconds
 * instead stops the triangle mid-cycle, a jump of up to its full amplitude to 0: the click.
 * A note shorter than one cycle has no such crossing and QB64 keeps it whole; so do we.
 * Only the tone stop moves; slot lengths, queue end and MF block times are unchanged.
 */
export function wholeCycleSeconds(freq: number, soundSeconds: number): number {
  const cycles = Math.ceil(freq * soundSeconds - 1e-9) - 1;
  return cycles >= 1 ? cycles / freq : soundSeconds;
}

export interface ScheduleResult {
  tones: Tone[];
  /** Time the queue is empty again; the next PLAY call starts no earlier than this. */
  queueEnd: number;
  /** For MF: when the call returns to the program. Null for MB (returns at once). */
  blockUntil: number | null;
}

/** target picks the wave: 'qb64' triangle (QB64 GenerateWaveform), 'qbasic' square (the PC speaker). Timing is the same. */
export function scheduleCall(call: PlayCall, now: number, queueEnd: number, target: RenderTarget = DEFAULT_TARGET): ScheduleResult {
  const square = target === 'qbasic';
  let t = Math.max(now, queueEnd);
  const tones: Tone[] = [];
  for (const e of call.events) {
    if (e.freq > 0 && e.freq < SILENT_AT_HZ && e.soundSeconds > 0) {
      tones.push({ wave: square ? 'square' : 'triangle', freq: e.freq, start: t, stop: t + wholeCycleSeconds(e.freq, e.soundSeconds), gain: square ? SQUARE_GAIN : NOTE_GAIN });
    }
    t += e.fullSeconds;
  }
  return { tones, queueEnd: t, blockUntil: call.background ? null : t };
}
