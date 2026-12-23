import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
// @ts-expect-error TS7016: the .mjs tools have no declaration files, and they are not type-checked (tools/*.mjs convention)
import { runCampaign } from './run-campaign.mjs';
// @ts-expect-error TS7016: see above
import { freeMB } from '../lib/memory.mjs';

// Replaces run-campaign.Tests.ps1. No QB64, DOSBox-X or port runs: runCampaign gets injected deps that record every call
// and write what the real tools would write into a fake repo root (the REAL summarize.mjs is copied in, as before).
// `scenario` says what each stub does: capture[game] = ok | error | noframes | noevents; compare[game] = {exit, json: ok | duplicate | none}.

type Scenario = {
  games?: string[];
  capture?: Record<string, string>;
  compare?: Record<string, { exit: number; json: string }>;
  matchFrames?: Record<string, number>;
};

const here = path.dirname(fileURLToPath(import.meta.url));

function fakeRoot(id: string, sc: Scenario = {}, parent = mkdtempSync(path.join(tmpdir(), 'camp-'))) {
  const root = path.join(parent, id);
  mkdirSync(path.join(root, 'tools', 'campaign'), { recursive: true });
  mkdirSync(path.join(root, 'evidence', 'compare'), { recursive: true });
  copyFileSync(path.join(here, 'summarize.mjs'), path.join(root, 'tools', 'campaign', 'summarize.mjs'));
  const games = sc.games ?? ['cg001'];
  const calls: string[] = [];
  const sleeps: number[] = [];
  const logs: string[] = [];
  const run = (cmd: string, args: string[]) => {
    const r = spawnSync(cmd, args, { encoding: 'utf8' });
    return { code: r.status ?? 1, out: `${r.stdout}${r.stderr}` };
  };
  const deps = {
    root,
    log: (s: string) => logs.push(s),
    sleep: async (ms: number) => void sleeps.push(ms),
    freeMB: () => 100000,
    now: () => new Date(0),
    runNode: async (script: string, args: string[]) => run(process.execPath, [script, ...args]),
    capture: async (kind: string, moveFile: string, banEvery: number) => {
      const name = path.basename(moveFile, '.txt');
      calls.push(`capture ${kind} ${name} ban=${banEvery}`);
      const orc = path.join(root, 'evidence', kind === 'dos' ? path.join('dos', 'frames') : 'oracle');
      mkdirSync(orc, { recursive: true });
      const mode = sc.capture?.[name] ?? 'ok';
      if (mode === 'error') throw new Error('oracle runtime error: err 5 line 1234');
      if (mode !== 'noevents') writeFileSync(path.join(orc, `oracle-${name}-events.json`), '{"events":[]}');
      if (mode === 'ok') writeFileSync(path.join(orc, `oracle-${name}-r1-open.attr`), 'x');
    },
    runTsx: async (script: string, args: string[]) => {
      if (script.endsWith('gen-matches.ts')) {
        const out = args[args.indexOf('--out') + 1] ?? '';
        mkdirSync(out, { recursive: true });
        for (const g of games) writeFileSync(path.join(out, `${g}.txt`), `match ${g}\n`);
        return { code: 0, out: '' };
      }
      if (script.endsWith('match-frames.ts')) {
        const name = path.basename(args[0] ?? '', '.txt');
        calls.push(`match-frames ${path.basename(args[0] ?? '')} ${args.slice(1).join(' ')}`);
        return { code: sc.matchFrames?.[name] ?? 0, out: '' };
      }
      // compare.ts --match <name> --target <t>
      const name = args[1] ?? '';
      const target = args[args.indexOf('--target') + 1];
      calls.push(`compare-match ${name} --target ${target}`);
      const c = sc.compare?.[name] ?? { exit: 0, json: 'ok' };
      const dup = c.json === 'duplicate';
      const res = {
        match: name,
        failures: c.json === 'ok' ? 0 : 1,
        frames: [{ frame: 'r1-open', status: 'ok' }, { frame: 'r1-t1-ban01', status: 'ok' }],
        firstDivergingFrame: null,
        events: dup
          ? { checked: true, mismatches: [{ frame: 'r1-open', field: '(duplicate)' }], first: { frame: 'r1-open', field: '(duplicate)' } }
          : { checked: true, mismatches: [] },
      };
      if (c.json !== 'none') writeFileSync(path.join(root, 'evidence', 'compare', `match${target === 'qbasic' ? '-qbasic' : ''}-${name}.json`), JSON.stringify(res));
      return { code: c.exit, out: '' };
    },
  };
  return { root, deps, calls, sleeps, logs };
}

const base = { seed: 1, count: 1, first: 1, banEvery: 2, minFreeMb: 0, retryErrors: false, edge: false, frac: false, target: 'qb64', dosTimeout: 1500 };
const rows = (root: string, camp = '1') =>
  readFileSync(path.join(root, 'evidence', 'campaign', camp, 'summary.jsonl'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));

describe('run-campaign failure rules', () => {
  it('a capture that fails with the oracle error file message is oracle-error, with the message as note', async () => {
    const f = fakeRoot('err', { capture: { cg001: 'error' } });
    await runCampaign(base, f.deps);
    const r = rows(f.root);
    expect(r).toHaveLength(1);
    expect(r[0].status).toBe('oracle-error');
    expect(r[0].note).toMatch(/oracle runtime error: err 5 line 1234/);
    expect(f.calls.filter((c) => c.startsWith('match-frames'))).toHaveLength(0);
  });

  it('a capture that exits 0 but writes no frames is oracle-error (no frames)', async () => {
    const f = fakeRoot('noframes', { capture: { cg001: 'noframes' } });
    await runCampaign(base, f.deps);
    const r = rows(f.root);
    expect(r[0].status).toBe('oracle-error');
    expect(r[0].note).toBe('original wrote no frames');
  });

  it('a capture that exits 0 but writes no events file is oracle-error (no events file)', async () => {
    const f = fakeRoot('noevents', { capture: { cg001: 'noevents' } });
    await runCampaign(base, f.deps);
    expect(rows(f.root)[0].note).toBe('original wrote no events file');
  });

  it('a match-frames failure is port-error', async () => {
    const f = fakeRoot('port', { matchFrames: { cg001: 3 } });
    await runCampaign(base, f.deps);
    expect(rows(f.root)[0]).toMatchObject({ status: 'port-error', note: 'match-frames exit 3' });
  });

  it('compare-match exiting with anything but 0 or 1 is compare-error', async () => {
    const f = fakeRoot('cmp2', { compare: { cg001: { exit: 2, json: 'ok' } } });
    await runCampaign(base, f.deps);
    expect(rows(f.root)[0]).toMatchObject({ status: 'compare-error', note: 'compare-match exit 2' });
  });

  it('a stale compare json from an earlier run is removed first, so a run that writes none is compare-error', async () => {
    const f = fakeRoot('stale', { compare: { cg001: { exit: 0, json: 'none' } } });
    const stale = path.join(f.root, 'evidence', 'compare', 'match-cg001.json');
    writeFileSync(stale, '{"match":"cg001","failures":0,"frames":[{"frame":"r1-open","status":"ok"}],"firstDivergingFrame":null,"events":{"checked":true,"mismatches":[]}}');
    await runCampaign(base, f.deps);
    expect(rows(f.root)[0]).toMatchObject({ status: 'compare-error', note: 'no compare json' });
    expect(existsSync(stale)).toBe(false);
  });

  it('duplicate frame names (compare-match exit 1 with a (duplicate) mismatch) are not ok and the frames are kept', async () => {
    const f = fakeRoot('dup', { compare: { cg001: { exit: 1, json: 'duplicate' } } });
    await runCampaign(base, f.deps);
    const r = rows(f.root);
    expect(r[0].status).toBe('diverged');
    expect(r[0].eventMismatches).toBe(1);
    expect(r[0].firstEvent).toBe('r1-open (duplicate)');
    expect(existsSync(path.join(f.root, 'evidence', 'oracle', 'oracle-cg001-r1-open.attr'))).toBe(true);
    expect(existsSync(path.join(f.root, 'evidence', 'campaign', '1', 'cg001.compare.json'))).toBe(true);
  });
});

describe('run-campaign resume', () => {
  it('skips games that already have a row; error rows are retried only with retryErrors', async () => {
    const f = fakeRoot('resume', { games: ['cg001', 'cg002', 'cg003'] });
    const camp = path.join(f.root, 'evidence', 'campaign', '1');
    mkdirSync(camp, { recursive: true });
    writeFileSync(path.join(camp, 'summary.jsonl'), '{"match":"cg001","status":"ok","frames":5}\n{"match":"cg002","status":"oracle-error","note":"old"}\n');
    await runCampaign({ ...base, count: 3 }, f.deps);
    expect(f.calls.filter((c) => c.startsWith('capture'))).toEqual(['capture oracle cg003 ban=2']);
    f.calls.length = 0;
    await runCampaign({ ...base, count: 3, retryErrors: true }, f.deps);
    expect(f.calls.filter((c) => c.startsWith('capture'))).toEqual(['capture oracle cg002 ban=2']);
    const r = rows(f.root);
    expect(r).toHaveLength(3);
    expect(r.find((x) => x.match === 'cg002').status).toBe('ok');
  });
});

describe('run-campaign target', () => {
  it('qb64 (default) captures with capture-match and runs the port with --target qb64', async () => {
    const f = fakeRoot('qb64');
    await runCampaign({ ...base, banEvery: 3 }, f.deps);
    expect(f.calls).toContain('capture oracle cg001 ban=3');
    expect(f.calls.filter((c) => /^match-frames cg001\.txt --ban-every 3 --target qb64$/.test(c))).toHaveLength(1);
    expect(f.calls).toContain('compare-match cg001 --target qb64');
    const r = rows(f.root);
    expect(r[0].status).toBe('ok');
    expect(r[0].banEvery).toBe(3);
    // an identical game cleans up its frames and compare json
    expect(existsSync(path.join(f.root, 'evidence', 'oracle', 'oracle-cg001-r1-open.attr'))).toBe(false);
    expect(existsSync(path.join(f.root, 'evidence', 'compare', 'match-cg001.json'))).toBe(false);
    expect(readFileSync(path.join(f.root, 'evidence', 'campaign', '1', 'summary.md'), 'utf8')).toContain('cg001');
  });

  it('qbasic captures with run-dos-oracle, reads evidence/dos/frames and runs the port with --target qbasic', async () => {
    const f = fakeRoot('qbasic');
    await runCampaign({ ...base, target: 'qbasic' }, f.deps);
    expect(f.calls).toContain('capture dos cg001 ban=2');
    expect(f.calls.filter((c) => c.startsWith('capture oracle'))).toHaveLength(0);
    expect(f.calls.filter((c) => / --target qbasic$/.test(c) && c.startsWith('match-frames'))).toHaveLength(1);
    expect(f.calls).toContain('compare-match cg001 --target qbasic');
    expect(rows(f.root, 'qbasic-1')[0].status).toBe('ok');
    expect(existsSync(path.join(f.root, 'evidence', 'dos', 'frames', 'oracle-cg001-r1-open.attr'))).toBe(false);
  });
});

describe('run-campaign wait-for-memory', () => {
  it('below minFreeMb it waits 30 s per step, retries, then plays the game and never stops the run', async () => {
    const f = fakeRoot('memwait');
    const reads = [100, 100, 5000];
    f.deps.freeMB = () => reads.shift() ?? 5000;
    await runCampaign({ ...base, minFreeMb: 1024 }, f.deps);
    expect(f.sleeps).toEqual([30000, 30000]);
    expect(f.logs.join('\n')).toContain('free memory 100 MB < 1024 MB, waiting 30 s');
    const r = rows(f.root);
    expect(r).toHaveLength(1);
    expect(r[0].status).toBe('ok');
  });
});

describe('run-campaign on other hosts', () => {
  it('works in a root path with a space', async () => {
    const parent = mkdtempSync(path.join(tmpdir(), 'camp sp-'));
    const f = fakeRoot('my repo', {}, parent);
    await runCampaign(base, f.deps);
    expect(f.root).toContain(' ');
    expect(rows(f.root)[0].status).toBe('ok');
  });

  it('reads free memory the way each platform reports it', () => {
    const vm = 'Mach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free:                              1000.\nPages inactive:                          2000.\nPages speculative:                       1000.\n';
    const none = () => {
      throw new Error('unused');
    };
    const mb = (pages: number, size = 16384) => (pages * size) / (1024 * 1024);
    expect(freeMB({ platform: 'darwin', exec: () => vm, freemem: none })).toBe(mb(4000));
    expect(freeMB({ platform: 'linux', readFile: () => 'MemTotal: 9 kB\nMemAvailable:   2048000 kB\n', freemem: none })).toBe(2000);
    expect(freeMB({ platform: 'win32', freemem: () => 512 * 1024 * 1024 })).toBe(512);
  });
});
