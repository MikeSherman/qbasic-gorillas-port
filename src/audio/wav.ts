// Offline render of scheduled tones to a 16-bit mono PCM WAV, for listening without a browser.
// Waveform follows QB64 GenerateWaveform (audio.cpp:674-761): triangle, 4*f/sr step per sample,
// starting at 0 going up, amplitude gain*32767.
import type { Tone } from './types.ts';

export function renderPcm(tones: Tone[], sampleRate = 44100): Int16Array {
  const end = tones.reduce((m, t) => Math.max(m, t.stop), 0);
  const pcm = new Int16Array(Math.ceil(end * sampleRate) + 1);
  for (const t of tones) {
    const first = Math.floor(t.start * sampleRate);
    const n = Math.floor((t.stop - t.start) * sampleRate);
    if (t.wave === 'square') {
      // PC speaker: +gain for the first half of each cycle, -gain for the second. A whole number of cycles
      // ends after the falling half, so the switch-off is one edge of the tone's own size or smaller.
      for (let i = 0; i < n; i++) {
        const v = ((i * t.freq) / sampleRate) % 1 < 0.5 ? 1 : -1;
        pcm[first + i] = Math.max(-32767, Math.min(32767, (pcm[first + i] ?? 0) + Math.trunc(v * t.gain * 32767)));
      }
      continue;
    }
    const step = (4 * t.freq) / sampleRate;
    let v = 0;
    let up = true;
    for (let i = 0; i < n; i++) {
      pcm[first + i] = Math.max(-32767, Math.min(32767, (pcm[first + i] ?? 0) + Math.trunc(v * t.gain * 32767)));
      if (up) {
        v += step;
        if (v >= 1) { up = false; v = 2 - v; }
      } else {
        v -= step;
        if (v <= -1) { up = true; v = -2 - v; }
      }
    }
  }
  return pcm;
}

export function encodeWav(pcm: Int16Array, sampleRate = 44100): Uint8Array {
  const out = new Uint8Array(44 + pcm.length * 2);
  const dv = new DataView(out.buffer);
  const tag = (o: number, s: string) => { for (let i = 0; i < 4; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  tag(0, 'RIFF'); dv.setUint32(4, 36 + pcm.length * 2, true); tag(8, 'WAVE'); tag(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, sampleRate, true); dv.setUint32(28, sampleRate * 2, true);
  dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); tag(36, 'data'); dv.setUint32(40, pcm.length * 2, true);
  pcm.forEach((s, i) => dv.setInt16(44 + i * 2, s, true));
  return out;
}
