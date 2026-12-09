# TypeScript conventions

For AI coding agents. Where each part of the code lives: "Project layout" in
[`README.md`](../../README.md#project-layout) and [`ARCHITECTURE.md`](../../ARCHITECTURE.md#layers).

## Style

- `.editorconfig` sets the format (2-space indent, LF in source files). ESLint (`eslint.config.js`)
  is authoritative; `npm run lint` must pass.

## Layers

- `src/sim/`: the deterministic simulation. It imports pure helpers from `src/render/`.
- `src/render/`: drawing.
- `src/ui/`: the page. `src/audio/`: sound.

## Determinism

`src/sim` and `src/render` use no clock, randomness, DOM or host API, and import nothing from
`src/ui`, `src/audio`, `src/demo`, `src/tools`, `node:*` or React. Lint enforces it
(`no-restricted-globals`, `no-restricted-properties`, `no-restricted-imports` in `eslint.config.js`),
and `tools/lint-determinism.test.ts` fails `check` if a ban is weakened. Test files are exempt. The
one exception is `Date` in `src/sim/game.ts`, for the `timerSeed` default.
