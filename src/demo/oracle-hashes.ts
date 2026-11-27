/**
 * `npx tsx src/demo/oracle-hashes.ts <match>...`: write the mid-game drift-gate
 * fixture src/demo/__fixtures__/oracle-<match>.hashes from the QB64 oracle
 * captures in evidence/oracle/ (gitignored, ~200 KB per frame, too big to commit).
 *
 * One line per oracle frame, in the oracle's event order:
 *   <frame> <sha256 of the 640x350 attr bytes, first 16 hex> [<xHex> <yHex>]
 * xHex/yHex are the banana's QB64 DOUBLE bits for ban-* frames; flightend frames
 * carry the impact point's xHex/yHex the same way.
 * The first line records when the oracle events file was written (its mtime, not a QB64 clock), the QB64 version and the ban-every the
 * capture used (default 1), so a fixture can be traced to a capture (the drift gate skips # lines).
 */

import { createHash } from 'node:crypto';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const frameHash = (attrs: Uint8Array): string => createHash('sha256').update(attrs).digest('hex').slice(0, 16);

/** Data lines of a .hashes fixture (comments and blanks dropped). Throws when none are left: an emptied fixture must not pass the drift gate. */
export function parseHashes(text: string, name = 'fixture'): string[][] {
  const rows = text.split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(' '));
  if (rows.length === 0) throw new Error(`${name}: no frame lines`);
  return rows;
}

/** The `ban-every N` of a fixture's header line. Throws when absent, so the gate cannot silently use another value (R4-6). */
export function hashesBanEvery(text: string, name = 'fixture'): number {
  const m = /^#.*\bban-every (\d+)\s*$/m.exec(text);
  if (!m) throw new Error(`${name}: header has no "ban-every N"`);
  return Number(m[1]);
}

/** Pinned capture environment named in every DOS fixture header (docs/dos/dosbox-x.pinned.conf). */
const DOS_HEADER = 'qbasic 1.1 (QBASIC.EXE sha1 92BE77D6, banner "MS-DOS QBasic 1987-1992", 1.1 not confirmed) dosbox-x 2026.10.01 conf docs/dos/dosbox-x.pinned.conf (machine=ega)';

/**
 * `--dos <match>...`: the same fixture from the real-QBasic frames in evidence/dos/frames
 * (tools/dos/run-dos-oracle.ps1) as src/demo/__fixtures__/dos-<match>.hashes. Only <frame> <hash>:
 * QBasic's single `.1` shifts the banana's last bits, so the hex columns do not exist for DOS.
 * ban-every is the step gap between the first two ban frames of the DOS capture.
 * The hashes depend on the DOS capture being repeatable (checked by the QBasic probe chat).
 */
function mainDos(matches: string[]): void {
  const dir = join(process.cwd(), 'evidence', 'dos', 'frames');
  const fx = join(process.cwd(), 'src', 'demo', '__fixtures__');
  for (const match of matches) {
    const evPath = join(dir, `oracle-${match}-events.json`);
    const events = (JSON.parse(readFileSync(evPath, 'utf8')) as { events: { frame: string }[] }).events;
    // read from the DOS frames themselves: the DOS capture of a match may use another BanEvery than its qb64 one (f_floor: 1 vs 4)
    const steps = events.flatMap((e) => (/^r\d+-t\d+-ban-(\d+)$/.exec(e.frame) ? [Number(/-(\d+)$/.exec(e.frame)![1])] : []));
    const banEvery = steps.length > 1 && steps[1]! > steps[0]! ? steps[1]! - steps[0]! : 1;
    const captured = statSync(evPath).mtime.toISOString();
    const lines = [`# dos frame hashes for ${match} (src/demo/oracle-hashes.ts --dos); captured ${captured} ${DOS_HEADER} ban-every ${banEvery}`];
    for (const e of events) lines.push(`${e.frame} ${frameHash(new Uint8Array(readFileSync(join(dir, `oracle-${match}-${e.frame}.attr`))))}`);
    writeFileSync(join(fx, `dos-${match}.hashes`), lines.join('\n') + '\n');
    console.log(`${match}: ${events.length} frames -> dos-${match}.hashes`);
  }
}

function main(): void {
  if (process.argv[2] === '--dos') return mainDos(process.argv.slice(3));
  const ev = join(process.cwd(), 'evidence', 'oracle');
  for (const arg of process.argv.slice(2)) {
    const [match = '', banEvery = '1'] = arg.split(':');
    const events = (JSON.parse(readFileSync(join(ev, `oracle-${match}-events.json`), 'utf8')) as { events: { frame: string; banana?: { xHex: string; yHex: string }; impact?: { xHex: string; yHex: string }; final?: unknown }[] }).events;
    const captured = statSync(join(ev, `oracle-${match}-events.json`)).mtime.toISOString();
    const lines = [`# oracle frame hashes for ${match} (src/demo/oracle-hashes.ts); captured ${captured} qb64 V2.1 ban-every ${banEvery}`];
    for (const e of events) {
      const h = frameHash(new Uint8Array(readFileSync(join(ev, `oracle-${match}-${e.frame}.attr`))));
      lines.push([e.frame, h, ...(e.banana ? [e.banana.xHex, e.banana.yHex] : []), ...(e.impact ? [e.impact.xHex, e.impact.yHex] : []), ...(e.final ? [JSON.stringify(e.final)] : [])].join(' '));
    }
    const out = join(process.cwd(), 'src', 'demo', '__fixtures__', `oracle-${match}.hashes`);
    writeFileSync(out, lines.join('\n') + '\n');
    console.log(`${match}: ${events.length} frames -> ${out}`);
  }
}

if (process.argv[1]?.endsWith('oracle-hashes.ts')) main();
