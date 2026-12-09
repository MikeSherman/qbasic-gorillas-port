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

Install dependencies with `npm ci` only; `npm install` can rewrite `package-lock.json`.

CI cannot run the oracle or DOS tools. When a change can alter pixels or banana positions, the gate
is `npm run check` plus the oracle comparison the change needs, run locally
([oracle tooling](oracle-tooling.md)).

## Scripts that are not part of `check`

| script | when to run it |
|---|---|
| `npm run test:runner` | after you change `tools/campaign/run-campaign.ps1`. Pester, Windows PowerShell 5.1 only, about 20 s |
| `npm run test:coverage` | when you want the V8 coverage report of `src/` in `coverage/`. Report only, no threshold; CI job `coverage` publishes it |
| `npm run test:browser` | Linux only (CI job `browser`, the Pages build). Never on the Windows host |
| `npm run test:browser:local` | on the Windows host, for every browser-test mode (below) |

## Browser tests

Playwright tests (`e2e/*.pw.ts`) run against `vite preview` of `dist/`.

Browsers have no pinned version. "Supported browsers" means the current release of Chrome, Firefox
and Safari on a desktop; CI tests Chromium only.

- Do not run Playwright directly on the Windows host: no `npx playwright`, no Playwright scripts, no
  browser install on the host. Use `npm run test:browser:local`, which runs the pinned Playwright
  image in Docker Desktop. Run one container at a time and nothing heavy beside it.
- `npm run test:browser:local` runs every browser-test mode, the negative controls and, when
  `evidence/` exists (mounted read-only), the oracle mode, on the Node version in `.nvmrc`. Summary:
  `e2e-out/local/summary.md`. Flags: `npm.cmd run test:browser:local -- -Out <folder> -Evidence <folder>`.
- A bump of `@playwright/test` must change the image tag and digest in `.github/workflows/ci.yml`,
  `.github/workflows/pages.yml` and `e2e/run-local.ps1` in the same PR; `e2e/check-image-pin.mjs`
  fails otherwise.
- `e2e/check-dist-hooks.mjs` fails a build that carries a test-hook name, so do not add test hooks
  to the page.

How the browser tests work, and which oracle matches cannot run in a browser:
[`ARCHITECTURE.md`](../../ARCHITECTURE.md#tests-and-gates).
