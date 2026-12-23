// Run tools/oracle/timer-edges (the QB64 TIMER edge probe) with a per-process TZ so the local clock reads
// --target-sec-of-day at launch. Writes <name>.meta.txt next to it. Node port of run-edge.ps1.
// Usage: node tools/oracle/run-edge.mjs --name <name> --target-sec-of-day <s> [--secs 30]
// The exe is built by hand from timer-edges.bas (qb64 -x -c timer-edges.bas -o timer-edges) and sits in this folder.
// shortcut: one POSIX TZ string ("XXX-5:3:2") for every OS, as the .ps1 used; the Windows CRT and POSIX parse it
// differently, so check the meta file's TZ against the exe's first TIMER reading before trusting a Windows run.
/* global process, console */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { exeName } from '../lib/paths.mjs';
import { runProcess } from '../lib/proc.mjs';
import { cli, here, isMain } from './oracle-common.mjs';

/** TZ value that makes the local time of day equal targetSecOfDay when the UTC time of day is utcSecOfDay. */
export function tzFor(targetSecOfDay, utcSecOfDay) {
  let off = Math.round(targetSecOfDay - utcSecOfDay);
  while (off > 43200) off -= 86400;
  while (off < -43200) off += 86400;
  const a = Math.abs(off);
  const sign = off >= 0 ? '-' : '+';
  return `XXX${sign}${Math.floor(a / 3600)}:${Math.floor((a % 3600) / 60)}:${a % 60}`;
}

const utcSecOfDay = (d) => d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds() + d.getUTCMilliseconds() / 1000;
const hms = (d) => d.toISOString().slice(11, 23);

export async function runEdge({ name, targetSecOfDay, secs = 30, dir = here, run = runProcess, now = () => new Date(), log = console.log }) {
  if (!name || !/^[\w-]+$/.test(name)) throw new Error('pass --name <name> (letters, digits, _ and -)');
  if (!Number.isFinite(targetSecOfDay)) throw new Error('pass --target-sec-of-day <seconds since midnight>');
  const t0 = now();
  const tz = tzFor(targetSecOfDay, utcSecOfDay(t0));
  writeFileSync(path.join(dir, `${name}.meta.txt`), `${name} TZ=${tz} launchUtc=${hms(t0)} targetSod=${targetSecOfDay}\n`, 'ascii');
  const r = await run(path.join(dir, exeName('timer-edges')), [`${name}.txt`, String(secs)], {
    cwd: dir, env: { ...process.env, TZ: tz }, timeoutMs: (secs + 30) * 1000, stdio: 'ignore',
  });
  if (r.timedOut) log(`KILLED ${name}`);
  return { tz, timedOut: r.timedOut };
}

if (isMain(import.meta.url)) {
  await cli(async () => {
    const { values } = parseArgs({ options: { name: { type: 'string' }, 'target-sec-of-day': { type: 'string' }, secs: { type: 'string', default: '30' } } });
    await runEdge({ name: values.name, targetSecOfDay: Number(values['target-sec-of-day'] ?? NaN), secs: Number(values.secs) });
  });
}
