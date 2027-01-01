// Pure helpers for the divergence hunter: read a Stryker JSON report (mutation-testing-elements schema),
// apply one mutant to a source text, draw a fixed sample, and compare per-frame hashes of two runs.
// Locations in the report: line and column are 1-based, the end column is exclusive.

/** Stable text key of a mutant: file, range, mutator and replacement (ids change between Stryker runs). */
export function mutantKey(m) {
  const s = m.location.start;
  const e = m.location.end;
  return `${m.file}:${s.line}:${s.column}-${e.line}:${e.column} ${m.mutatorName} ${m.replacement}`;
}

/** Survived and NoCoverage mutants of the given files, each tagged with its file, in report order. */
export function survivors(report, files) {
  const out = [];
  for (const file of files) {
    const f = report.files[file];
    if (!f) throw new Error(`report has no file ${file}`);
    for (const m of f.mutants) if (m.status === 'Survived' || m.status === 'NoCoverage') out.push({ ...m, file });
  }
  return out;
}

/** Offset of a 1-based line and column in text, or -1 when it is outside. */
function offsetOf(text, line, column) {
  let off = 0;
  for (let l = 1; l < line; l++) {
    const nl = text.indexOf('\n', off);
    if (nl < 0) return -1;
    off = nl + 1;
  }
  const lineEnd = text.indexOf('\n', off) < 0 ? text.length : text.indexOf('\n', off);
  const at = off + column - 1;
  return at > lineEnd ? -1 : at;
}

/** The source with the mutant's range replaced by its replacement text. */
export function applyMutant(source, m) {
  const a = offsetOf(source, m.location.start.line, m.location.start.column);
  const b = offsetOf(source, m.location.end.line, m.location.end.column);
  if (a < 0 || b < 0 || b < a) throw new Error(`mutant range is outside the source: ${JSON.stringify(m.location)}`);
  return source.slice(0, a) + m.replacement + source.slice(b);
}

/** mulberry32, the same small PRNG gen-matches uses. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** n mutants drawn without repeats by a seeded Fisher-Yates shuffle, in sample order. */
export function sampleMutants(list, n, seed) {
  const r = rng(seed);
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

/**
 * Per game: does the mutant run differ from the clean run? `clean` and `mutant` map a game name to
 * [[frame, hash], ...] in frame order, or (mutant only) to {error} when the run threw.
 */
export function diffHashes(clean, mutant) {
  const out = {};
  for (const [game, want] of Object.entries(clean)) {
    const got = mutant[game];
    if (!got || !Array.isArray(got)) {
      out[game] = { killed: true, first: `(error) ${got?.error ?? 'no run'}`, differing: 1 };
      continue;
    }
    let first = null;
    let differing = 0;
    for (let i = 0; i < Math.max(want.length, got.length); i++) {
      const w = want[i];
      const g = got[i];
      if (!w || !g || w[0] !== g[0] || w[1] !== g[1]) {
        differing++;
        first ??= (w ?? g)[0];
      }
    }
    out[game] = { killed: differing > 0, first, differing };
  }
  return out;
}

/** frame-hashes.ts output (one JSON line per finished game) as {game: frames | {error}}; a torn last line is skipped. */
export function parseRun(text) {
  const out = {};
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let r;
    try {
      r = JSON.parse(line);
    } catch {
      continue;
    }
    out[r.game] = r.frames ?? { error: r.error };
  }
  return out;
}
