// Render the original's tunes to WAV files so they can be heard without a browser:
// npm run sound-wavs  ->  evidence/compare/audio/*.wav (gitignored evidence folder).
import { mkdirSync, writeFileSync } from 'node:fs';
import { scheduleCall } from '../audio/scheduler.ts';
import { encodeWav, renderPcm } from '../audio/wav.ts';
import { RENDER_TARGETS } from '../sim/target.ts';
import { newPlayState, parsePlay, restSeconds } from '../sim/timing.ts';

// GORILLA.BAS line numbers; tunes in play order share one PlayState like the running game.
const TUNES: Record<string, { line: number; plays: string[]; gap?: number }> = {
  'dance-2287': { line: 2287, plays: ['MFO0L32EFGEFDC', 'MFO0L32EFGEFDC', 'MFO0L32EFGEFDC', 'MFO0L32EFGEFDC'], gap: 0.2 }, // Rest .2 after each pose (2289, 2295)
  'throw-1873': { line: 1873, plays: ['MBo0L32A-L64CL16BL64A+'] },
  'explosion-547': { line: 547, plays: ['MBO0L32EFGEFDC'] },
  'gorilla-explosion-963': { line: 963, plays: ['MBO0L16EFGEFDC'] },
  'intro-1289-1319': {
    line: 1289,
    plays: [
      't120o1l16b9n0baan0bn0bn0baaan0b9n0baan0b',
      'o2l16e-9n0e-d-d-n0e-n0e-n0e-d-d-d-n0e-9n0e-d-d-n0e-',
      'o2l16g-9n0g-een0g-n0g-n0g-eeen0g-9n0g-een0g-',
      'o2l16b9n0baan0g-n0g-n0g-eeen0o1b9n0baan0b',
    ],
  },
  'intro-dance-1331': { line: 1331, plays: ['T160O0L32EFGEFDC', 'T160O0L32EFGEFDC'] },
  'press-key-1391': { line: 1391, plays: ['MBT160O1L8CDEDCDL4ECC'] },
};

const dir = `${process.cwd()}/evidence/compare/audio`;
mkdirSync(dir, { recursive: true });
for (const target of RENDER_TARGETS) for (const [name, tune] of Object.entries(TUNES)) {
  const st = newPlayState();
  let now = 0;
  let qe = 0;
  const tones = [];
  for (const music of tune.plays) {
    const p = parsePlay(music, st);
    const r = scheduleCall({ events: p.events, background: p.background }, now, qe, target);
    tones.push(...r.tones);
    qe = r.queueEnd;
    now = r.blockUntil ?? now; // MF blocks; MB returns at once
    if (tune.gap) now += restSeconds(tune.gap);
  }
  const wav = encodeWav(renderPcm(tones, 22050), 22050);
  writeFileSync(`${dir}/${name}-${target}.wav`, wav);
  console.log(`${name}-${target}.wav  line ${tune.line}  ${qe.toFixed(3)} s  ${tones.length} notes`);
}
