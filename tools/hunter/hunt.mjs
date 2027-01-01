// The hunter loop: per target mutant, a model writes a move file, the tool scores it (clean port vs mutant,
// frames only) and shows the result, up to --tries tries. The same prompt (prompt.mjs) for every model.
// Usage:
//   node tools/hunter/hunt.mjs prepare --state <arm.json> --try <k> --prompts <dir>
//       writes <dir>/t<NN>.txt: the prompt of try k for every target not yet killed in this arm
//   node tools/hunter/hunt.mjs ingest --state <arm.json> --try <k> --replies <dir> --games <dir> --report <stryker json>
//       reads <dir>/t<NN>.txt replies, scores each move file, records the try (a bad reply is a used game)
//   node tools/hunter/hunt.mjs ollama --state <arm.json> --model <name> --tries 3 --games <dir> --report <stryker json>
//       the same loop with a local Ollama model (http://127.0.0.1:11434/api/chat, temperature 0, think low)
// Kills here are the cheap signal; confirm.mjs then captures each killing game on real QBasic (design.md).
/* global process, console, fetch, setTimeout, clearTimeout, TextDecoder, AbortController */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { runProcess } from '../lib/proc.mjs';
import { applyMutant, mutantKey, parseRun } from './mutants.mjs';
import { buildPrompt, extractMoveFile, feedbackText, throwCount } from './prompt.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const MAX_THROWS = 40;

function load(stateFile) {
  return existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : { targets: {} };
}

function targets() {
  return JSON.parse(readFileSync(path.join(here, 'targets.json'), 'utf8')).targets.map((m, i) => ({ ...m, tag: `t${String(i + 1).padStart(2, '0')}` }));
}

function moveRules() {
  const f = readFileSync(path.join(root, 'tools', 'oracle', 'FRAMES.md'), 'utf8');
  const a = f.indexOf('## Move file');
  return f.slice(f.indexOf('\n', a) + 1, f.indexOf('## Events JSON')).trim();
}

function promptFor(m, entry) {
  const source = readFileSync(path.join(root, m.file), 'utf8');
  return buildPrompt({ m, source, mutated: applyMutant(source, m), moveRules: moveRules(), history: entry.tries.map((t) => ({ moveFile: t.moveFile, feedback: t.feedback })), maxThrows: MAX_THROWS });
}

/** Score one move file for one mutant: invalid (the clean port cannot play it), or killed / not killed. */
async function scoreOne(m, moveFile, name, gamesDir, report) {
  const dir = path.join(gamesDir, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name}.txt`);
  writeFileSync(file, moveFile);
  if (throwCount(moveFile) > MAX_THROWS) return { invalid: `more than ${MAX_THROWS} throw lines` };
  if (throwCount(moveFile) === 0) return { invalid: 'no throw line' };
  const scratch = mkdtempSync(path.join(tmpdir(), 'hunt-'));
  try {
    const tsx = path.join(root, 'node_modules', '.bin', 'tsx');
    const clean = path.join(scratch, 'clean.jsonl');
    await runProcess(tsx, [path.join(here, 'frame-hashes.ts'), '--root', root, '--out', clean, file], { stdio: 'ignore', timeoutMs: 120000 });
    const c = existsSync(clean) ? parseRun(readFileSync(clean, 'utf8'))[name] : undefined;
    if (!c) return { invalid: 'the clean port did not finish the game in 2 minutes' };
    if (!Array.isArray(c)) return { invalid: c.error };
    const mutants = path.join(scratch, 'm.json');
    const out = path.join(scratch, 'out.json');
    writeFileSync(mutants, JSON.stringify([m]));
    await runProcess(process.execPath, [path.join(here, 'score.mjs'), '--report', report, '--mutants', mutants, '--games', dir, '--out', out], { stdio: 'ignore' });
    const r = JSON.parse(readFileSync(out, 'utf8')).mutants[mutantKey(m)].diff[name];
    return { killed: r.killed, first: r.first, differing: r.differing, frames: c.length };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

async function record(state, stateFile, m, k, reply, gamesDir, report, meta = {}) {
  const entry = (state.targets[m.tag] ??= { key: mutantKey(m), tries: [] });
  if (entry.tries.length >= k) return entry.tries[k - 1];
  const name = `h_${state.arm}_${m.tag}_${k}`;
  const moveFile = extractMoveFile(reply ?? '', name);
  const r = reply == null ? { invalid: 'no reply' } : await scoreOne(m, moveFile, name, gamesDir, report);
  const t = { try: k, name, moveFile, raw: reply, ...r, feedback: feedbackText(r), ...meta };
  entry.tries.push(t);
  if (r.killed) entry.killedAt = k;
  writeFileSync(stateFile, JSON.stringify(state, null, 1));
  console.log(`${m.tag} try ${k}: ${t.feedback}`);
  return t;
}

/**
 * One Ollama reply through /api/chat, streamed (a long reply would pass fetch's 5-minute header timeout); null after 20 minutes.
 * The model always thinks before it answers: /api/generate with think false still spends those tokens and returns an empty
 * response. So: /api/chat with think 'low' (its thinking comes back apart from the answer), num_ctx 32768.
 * shortcut: at most 24576 generated tokens; a reply cut there has no code block and counts as a used game.
 */
async function ollama(model, prompt) {
  const t0 = Date.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20 * 60 * 1000);
  let reply = '';
  let thinking = 0;
  let last = {};
  try {
    const res = await fetch('http://127.0.0.1:11434/api/chat', {
      method: 'POST',
      signal: ctl.signal,
      body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], stream: true, think: 'low', options: { temperature: 0, num_ctx: 32768, num_predict: 24576 } }),
    });
    const dec = new TextDecoder();
    let buf = '';
    for await (const chunk of res.body) {
      buf += dec.decode(chunk, { stream: true });
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        last = JSON.parse(line);
        reply += last.message?.content ?? '';
        thinking += (last.message?.thinking ?? '').length;
      }
    }
  } catch {
    reply = null;
  } finally {
    clearTimeout(timer);
  }
  return { reply, seconds: (Date.now() - t0) / 1000, promptTokens: last.prompt_eval_count, replyTokens: last.eval_count, thinkingChars: thinking };
}

async function main() {
  const [cmd] = process.argv.slice(2);
  const { values: v } = parseArgs({
    args: process.argv.slice(3),
    options: { state: { type: 'string' }, try: { type: 'string' }, prompts: { type: 'string' }, replies: { type: 'string' }, games: { type: 'string' }, report: { type: 'string' }, model: { type: 'string' }, tries: { type: 'string' }, arm: { type: 'string' } },
  });
  if (!v.state) throw new Error('--state is required');
  const state = load(v.state);
  state.arm ??= v.arm ?? path.basename(v.state, '.json');
  const ts = targets();
  const open = (k) => ts.filter((m) => !state.targets[m.tag]?.killedAt && (state.targets[m.tag]?.tries.length ?? 0) === k - 1);
  if (cmd === 'prepare') {
    const k = Number(v.try);
    mkdirSync(v.prompts, { recursive: true });
    for (const m of open(k)) writeFileSync(path.join(v.prompts, `${m.tag}.txt`), promptFor(m, state.targets[m.tag] ?? { tries: [] }));
    writeFileSync(v.state, JSON.stringify(state, null, 1));
    console.log(`try ${k}: ${open(k).length} prompts`);
  } else if (cmd === 'ingest') {
    const k = Number(v.try);
    for (const m of open(k)) {
      const f = path.join(v.replies, `${m.tag}.txt`);
      await record(state, v.state, m, k, existsSync(f) ? readFileSync(f, 'utf8') : null, v.games, v.report);
    }
  } else if (cmd === 'ollama') {
    state.model = v.model;
    for (let k = 1; k <= Number(v.tries ?? 3); k++) {
      for (const m of open(k)) {
        const p = promptFor(m, state.targets[m.tag] ?? { tries: [] });
        const o = await ollama(v.model, p);
        await record(state, v.state, m, k, o.reply, v.games, v.report, { seconds: o.seconds, promptTokens: o.promptTokens, replyTokens: o.replyTokens, thinkingChars: o.thinkingChars });
      }
    }
  } else {
    throw new Error('command: prepare | ingest | ollama');
  }
}

await main();
