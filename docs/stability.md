# Stability: what 1.x promises

This page says what you can rely on once the project reaches 1.0.0, and what you cannot.
Until then, 0.x releases may change anything, and each change is listed in
[`CHANGELOG.md`](../CHANGELOG.md).

## Promised within 1.x

- **Same game, same frames.** For a given render target, seed and input, the port draws the
  same frames and gives the same banana and impact results as it does today. The committed
  parity gates pin this: the opening frames, the 20 scripted matches in both targets and
  the numeric fixtures (see [fidelity-and-status.md](fidelity-and-status.md)).
- **The page.** The URL option `?target=qb64` or `?target=qbasic` (default `qbasic`) and the
  keys in the README table (Tab, F, Alt+Enter, double-click, M, and "n" at play again) keep
  working as documented. The page draws only what the original draws, plus AI vs AI (Tab).
  Full screen and M (mute) draw nothing.
- **Developer commands that need no local files.** `npm ci`, `npm run check`,
  `npm run build` and `npm run dev` keep working on the Node version named in the
  `engines` field of `package.json` (26 or newer today).
- **Signed releases.** From 0.2.0, each release has a signed tag and a signed release
  file, and a `CHANGELOG.md` entry. [`SECURITY.md`](../SECURITY.md) lists the supported
  versions and is updated at each release.

## Not promised

- The TypeScript code under `src/` is not a library. The package is `private`, and its
  modules and function names can change in any release.
- The Windows-only tools: the oracle, DOS and campaign scripts under `tools/`, and the
  `src/demo` and `src/tools` command-line programs. They need local files (GORILLA.BAS,
  QB64, QBASIC.EXE, DOSBox-X) that are not in the repository.
- The format of files under `evidence/`.
- Touch screens and phones.
- CGA mode.
- Sound beyond "checked by ear". The sound has been played and sounds right, but it was
  not measured against the original.
- Node versions older than the `engines` field.

## How a break is handled

A change that alters frames or results for an existing target, seed and input, or removes
or changes anything in the "Promised" list, is a breaking change. It ships only in a new
major version (2.0.0) and has a `CHANGELOG.md` entry that says what changed and why. A
committed parity fixture or hash changes only in its own reviewed pull request, never to
make a failing test pass. A PR that improves the qbasic target may lower the DOS ratchet
baseline in the same PR, with the `fixture-change` label.

If the original really differs from the port, that is a bug. Fixing it changes output,
so it follows the same rule: it is listed in the changelog and ships with a major
version.

Fixes that do not change the promised behaviour (docs, tests, tooling, dependency updates,
internal code) go in minor or patch releases.
