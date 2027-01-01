// The hunter prompt, the same text for every model, and the parsing of a model's reply.
// Pure: no I/O. hunt.mjs reads the files and calls the models.

/** Lines from..to (1-based, inclusive) of text, each prefixed with its number. */
function numbered(text, from, to) {
  const lines = text.split('\n');
  const out = [];
  for (let n = Math.max(1, from); n <= Math.min(lines.length, to); n++) out.push(`${String(n).padStart(4)}  ${lines[n - 1]}`);
  return out.join('\n');
}

/** The mutated lines of the mutant (start line to end line) before and after. */
export function mutantDiff(source, mutated, m) {
  const a = source.split('\n');
  const b = mutated.split('\n');
  const s = m.location.start.line;
  const removed = a.slice(s - 1, m.location.end.line);
  const added = b.slice(s - 1, s - 1 + removed.length + (b.length - a.length));
  return [`--- ${m.file} (port)`, `+++ ${m.file} (mutant)`, ...removed.map((l) => `-${l}`), ...added.map((l) => `+${l}`)].join('\n');
}

/**
 * The prompt for one try. history = earlier tries of this target: [{moveFile, feedback}].
 * moveRules = the "Move file" section of tools/oracle/FRAMES.md.
 */
export function buildPrompt({ m, source, mutated, moveRules, history = [], maxThrows }) {
  const s = m.location.start.line;
  const parts = [
    'You are testing a TypeScript port of the 1991 QBasic game GORILLA.BAS. A mutant is a small deliberate change to the port.',
    'Your task: write ONE game (a move file) for which the mutant draws a different screen frame than the unchanged port.',
    'The game is played by the port with the change and without it, on the qbasic target, and every frame is compared pixel by pixel.',
    'Banana flights, explosions, the sun, gorillas and the city skyline are all frames. Sound and timing are not compared.',
    '',
    'The change:',
    mutantDiff(source, mutated, m),
    '',
    `The code around it (${m.file}, lines ${s - 40} to ${s + 40}):`,
    numbered(source, s - 40, s + 40),
    '',
    'Move file format:',
    moveRules.trim(),
    '',
    `Rules: at most ${maxThrows} throw lines. Use only the lines described above. The game must be valid for the format.`,
    'Reply with the move file only, inside one ``` code block. No other text is needed.',
  ];
  history.forEach((h, i) => {
    parts.push('', `Try ${i + 1} was:`, '```', h.moveFile.trim(), '```', `Result: ${h.feedback}`);
  });
  if (history.length > 0) parts.push('', 'Write a new move file that makes the frames differ.');
  return parts.join('\n');
}

/** The move file in a reply: the first ``` block, else the whole reply; the match line set to `name`. */
export function extractMoveFile(reply, name) {
  const block = /```[a-zA-Z]*\n([\s\S]*?)```/.exec(reply);
  const body = (block ? block[1] : reply).split('\n').filter((l) => !/^\s*match\s/.test(l));
  return [`match ${name}`, ...body].join('\n').trim() + '\n';
}

/** Throw lines in a move file. */
export function throwCount(moveFile) {
  return moveFile.split('\n').filter((l) => /^\s*throw\s/.test(l)).length;
}

/** The feedback text a try gets (one format for every model). */
export function feedbackText(r) {
  if (r.invalid) return `not a valid move file: ${r.invalid}`;
  if (r.killed) return `the frames differ: first differing frame ${r.first}, ${r.differing} frame(s) differ.`;
  return `no frame differs (${r.frames} frames compared).`;
}
