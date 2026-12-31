# Testing

For AI coding agents. The full script table is in [`README.md`](../../README.md#npm-scripts);
`package.json` is the source of truth. The enforcement of each rule is in
[`AGENTS.md`](../../AGENTS.md#what-turns-red-when-a-rule-is-broken).

## Test first

New logic gets a test. A bug fix gets a test that fails without the fix.

## The gate

`npm run check` runs typecheck, lint and vitest, and so every parity gate
([parity gates](parity-gates.md)). Before you open the PR, run `npm run check` and `npm run build`
(`tsc -b` plus the Vite build, which can fail where the typecheck in `check` passes; the CI job
`check` runs both). Run `npm run check` again before the merge.

The Node tools under `tools/` and `e2e/` have vitest tests that need no emulator (they use stub QB64
and DOSBox-X programs). The CI job `tools-os` runs them on Windows, `check` on Linux, and the workflow `tools-macos.yml` on macOS weekly and by hand (`gh workflow run tools-macos.yml --ref main`). macOS is not in the PR run because GitHub's hosted macOS runners are often not assigned in time (issue #281). `release.yml` needs a green `tools-macos` run on the tagged commit.
There is no PowerShell and no Pester: `tools/no-powershell.test.ts` fails if a `.ps1` or `.psd1` file
is tracked.

Install dependencies with `npm ci` only; `npm install` can rewrite `package-lock.json`.

CI cannot run the oracle or DOS tools. When a change can alter pixels or banana positions, the gate
is `npm run check` plus the oracle comparison the change needs, run locally
([oracle tooling](oracle-tooling.md)).

## Scripts that are not part of `check`

| script | when to run it |
|---|---|
| `npm run test:coverage` | when you want the V8 coverage report of `src/` in `coverage/`. Report only, no threshold; CI job `coverage` publishes it |
| `npm run test:mutation` | when you want the Stryker mutation score of `src/sim`. Report only, no threshold, not in CI. Split it by file with `--mutate` (one run of all files takes over 2 hours); see [`docs/reports/mutation-src-sim.md`](../reports/mutation-src-sim.md) |
| `npm run test:browser` | macOS or Linux host (CI job `browser`, the Pages build). Not on a Windows host. Sets `TZ=UTC` itself (`playwright.config.ts`) |
| `npm run test:browser:local` | every browser-test mode (below): on a macOS or Linux host, or with `--docker` in the pinned image; Docker only on a Windows host |

## Secrets scan

The workflow `.github/workflows/secrets-scan.yml` runs TruffleHog over the commits of every pull
request and every push to `main`, with read-only permissions. A key-shaped string, a private key
header or a password in a URL fails the job. Never put a real secret in a doc, fixture or workflow.
If the job flags a fake value, change the value so it no longer has a provider's shape; do not
disable the job. The maintainer adds the check to the `main` ruleset.

## Browser tests

Playwright tests (`e2e/*.pw.ts`) run against `vite preview` of `dist/`.

Browsers have no pinned version. "Supported browsers" means the current release of Chrome, Firefox
and Safari on a desktop. `playwright.config.ts` has three projects, `chromium`, `firefox` and `webkit`
(issue #225), and the required job `browser` runs all three on every PR, in the pinned Linux image.
`--project=<name>` runs one engine. The negative controls and the oracle mode run on Chromium only.
Where an engine really differs, the check says so per engine in a comment next to it; never weaken a
check for one engine. Two such checks, both in `e2e/audio.pw.ts`:

- Firefox in a Linux container with no sound device (`/dev/snd` missing, as in CI and `--docker`):
  `AudioContext.resume()` never settles, so the context stays `suspended` after the first key. The
  test still checks that the first key calls `resume()` and that the tones have the target's wave.
- WebKit: with Playwright's trace recorder on, a later test's context turned `running` with no key, so
  `e2e/audio.pw.ts` records no trace (`test.use({ trace: 'off' })`, for every engine).

- Firefox on a macOS 27 host: if Playwright's Firefox exits at launch with "Could not find profile
  folder", the folder `~/Library/Application Support/Firefox` is missing (seen with Playwright 1.66.1,
  firefox-1589). Opening regular Firefox once creates it, and then
  `npm run test:browser -- --project=firefox` passes (10 passed, 9 skipped: the oracle tests, no
  `ORACLE_DIR`). `mkdir -p ~/Library/Application\ Support/Firefox` should do the same; that was not
  tested. A reinstall of the browser does not help.
- "Executable doesn't exist" for `firefox-1572` (or another old number) means `node_modules` is older
  than `package-lock.json` (Playwright 1.65.2 against the 1.66.1 lockfile). Run `npm ci`.

- On a macOS or Linux host, Playwright may run directly. Install the browsers inside the project
  (`npx playwright install chromium firefox webkit`), run `npm run build` and then `npm run test:browser`. Servers
  bind to 127.0.0.1 (the config does). Stop any browser or server process you started when the run ends.
  CI runs the pinned image, so if a host run and CI disagree, CI is the reference.
- On a Windows host, do not run Playwright directly: no `npx playwright`, no Playwright scripts, no
  browser install. Use `npm run test:browser:local`, which runs the pinned Playwright image in Docker
  Desktop (`--host` is refused there). Run one container at a time and nothing heavy beside it. Docker
  stays an option on macOS and Linux (`--docker`).
- `npm run test:browser:local` runs every browser-test mode, the negative controls and, when
  `evidence/` exists, the oracle mode, on the Node version in `.nvmrc`. On a macOS or Linux host it
  runs `e2e/run-local.sh` in a temporary copy of the repo with the host's Node (exit 3 if its major
  differs from `.nvmrc`) and Playwright's own browsers (`npx playwright install chromium firefox webkit` once). With
  `--docker` or on Windows it starts the pinned image (`evidence/` mounted read-only); without Docker
  it stops with exit 2 and a message. Summary: `e2e-out/local/summary.md`. Flags:
  `npm run test:browser:local -- --docker --out <folder> --evidence <folder>`.
- A bump of `@playwright/test` must change the image tag and digest in `.github/workflows/ci.yml`,
  `.github/workflows/pages.yml` and `e2e/run-local.mjs` in the same PR; `e2e/check-image-pin.mjs`
  fails otherwise.
- `e2e/check-dist-hooks.mjs` fails a build that carries a test-hook name, so do not add test hooks
  to the page.

How the browser tests work, and which oracle matches cannot run in a browser:
[`ARCHITECTURE.md`](../../ARCHITECTURE.md#tests-and-gates).
