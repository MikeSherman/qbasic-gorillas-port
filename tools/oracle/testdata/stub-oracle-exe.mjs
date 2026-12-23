// Stand-in for the compiled QB64 oracle exes in tools/oracle/*.test.mjs: writes the files the real exes write, with
// made-up content. Run as `node stub-oracle-exe.mjs <args of the real exe>` from the scratch folder.
//   opening oracle:  <seed> [nohud]               -> oracle-<seed>.attr/.pal/.json   (seed 13: .err file; seed 14: nothing)
//   match oracle:    moves.txt banevery=K [...]   -> oracle-<match>-<frame>.attr, oracle-<match>.pal, oracle-<match>-events.json,
//                                                   or oracle-match-error.err when moves.txt contains "stub-crash"
/* global process, Buffer */
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const pal = Buffer.from(Array.from({ length: 48 }, (_, i) => (i * 5) & 255));
const frame = (fill) => Buffer.alloc(640 * 350, fill);

if (args[0] === 'moves.txt') {
  const moves = readFileSync('moves.txt', 'latin1');
  if (moves.includes('stub-crash')) {
    writeFileSync('oracle-match-error.err', 'error 5 line 1234\r\n');
    process.exit(1);
  }
  const name = /^\s*match\s+(\S+)/m.exec(moves)[1];
  const every = Number(/banevery=(\d+)/.exec(args[1])[1]);
  const top = args.includes('top');
  writeFileSync(`oracle-${name}-r1-open.attr`, frame(1));
  writeFileSync(`oracle-${name}-r1-t1-ban-000.attr`, frame(2));
  writeFileSync(`oracle-${name}-r1-t1-ban-${String(every).padStart(3, '0')}.attr`, frame(3));
  if (top) {
    writeFileSync(`oracle-${name}-r1-t1-top-${String(every).padStart(3, '0')}.attr`, frame(4));
    writeFileSync(`oracle-${name}-r1-t1-top-${String(2 * every).padStart(3, '0')}.attr`, frame(5));
  }
  writeFileSync(`oracle-${name}.pal`, pal);
  const end = moves.includes('stub-early') ? 'moves-exhausted' : 'complete';
  writeFileSync(
    `oracle-${name}-events.json`,
    `{"match":"${name}","end":"${end}","dumpMode":"memimage","banevery":${every},"events":[{"frame":"r1-t1-flightend","impact":{"x":12.5,"y":-3e-2}}]}\n`,
  );
} else {
  const seed = args[0];
  if (seed === '13') {
    writeFileSync('oracle-13.err', 'error 5 line 99\r\n');
  } else if (seed !== '14') {
    writeFileSync(`oracle-${seed}.attr`, frame(Number(seed) % 16 === 0 ? 1 : Number(seed) % 16));
    writeFileSync(`oracle-${seed}.pal`, pal);
    writeFileSync(`oracle-${seed}.json`, `{"seed":${seed},"hud":${args[1] !== 'nohud'}}\n`);
  }
}
