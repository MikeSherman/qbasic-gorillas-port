// Note events a PLAY parser must emit for the audio scheduler. The parser lives with the
// timing code (feat/original-timing); this file only fixes the shape this module consumes.

/** One note or rest of a PLAY string. */
export interface NoteEvent {
  /** Hz; 0 for a rest (P). */
  freq: number;
  /** Full slot length in seconds, including the MN/ML/MS silent tail. */
  fullSeconds: number;
  /** Audible part in seconds: fullSeconds * (1 - pause), pause = 0 ML, 1/8 MN, 1/4 MS. */
  soundSeconds: number;
}

/** One PLAY statement. background = the MB mode in force when the call ends. */
export interface PlayCall {
  events: NoteEvent[];
  background: boolean;
}

export interface Tone {
  /** Wave shape: QB64 plays a triangle, real QBasic's PC speaker a square wave. */
  wave: 'triangle' | 'square';
  freq: number;
  start: number;
  stop: number;
  gain: number;
}
