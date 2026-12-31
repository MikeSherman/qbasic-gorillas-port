# Contributing

Thanks for looking. This project is a pixel-parity port of IBM QBasic **GORILLA.BAS** (1991),
built as a showcase of test-driven, agent-assisted development. Changes are welcome, but
the bar is "still identical to the original", so read the parity section first.

AI coding agents: read [`AGENTS.md`](AGENTS.md) too. Project state: the open issues and
milestones. History: [`BUILD_LOG.md`](BUILD_LOG.md).

## Setup

You need Node 26 or newer and npm.

```bash
npm ci
npm run check      # typecheck + lint + tests, the gate for every PR (CI also runs npm run build)
npm run dev        # the game at http://127.0.0.1:5173
```

That is enough to work on everything in `src/` and to run the committed tests. In a Windows
PowerShell use `npm.cmd` when you pass flags after `--`.

## What you can change without the oracle files

Everything under `src/` and its tests runs from a plain clone with `npm ci` and `npm run check`.
You do not need GORILLA.BAS, QB64, DOSBox-X or QBASIC.EXE for any of these:

- Game logic, rendering and the page (`src/sim/`, `src/render/`, `src/ui/`, `src/audio/`), as long as
  the committed parity gates stay green (they check against committed fixtures and hashes).
- Unit tests, test helpers and lint or type fixes.
- Documentation, including the README, `ARCHITECTURE.md` and `docs/`.
- CI workflows, `package.json` scripts and the headless tools that read committed data
  (`npm run ui-screens`, `npm run readme-shots`, `npm run sound-wavs`).

You do need the oracle files (and QB64 or DOSBox-X on macOS, Linux or Windows) to re-capture oracle frames, run
`npm run compare` or `compare-match`, or run the campaigns in `tools/campaign/`. If your change
could alter pixels or banana positions, say so in the PR; a maintainer can run the comparison.

## Running tests

- `npm test` runs vitest. `npm run test:watch` watches.
- `npm run check` also runs `tsc --noEmit` and ESLint. It must pass before you open a PR.
- The campaign runner tests (`tools/campaign/run-campaign.test.ts`) are part of `npm test`.
- `npm run test:coverage` runs vitest with V8 coverage of `src/` and writes `coverage/` (HTML
  report included). It is a report, not a gate: no threshold, and `check` does not run it.
- `npm run test:browser` runs the Playwright browser tests (`e2e/*.pw.ts`) against the built
  page (`npm run build` first). CI runs it in the job `browser`. On macOS or Linux you can run it on
  the host after `npx playwright install chromium firefox webkit`; on Windows do not run Playwright
  directly. It runs on Chromium, Firefox and WebKit; `-- --project=chromium` runs one engine.
- To run every browser-test mode locally, run `npm run test:browser:local`. On macOS or Linux it runs on
  the host (after `npx playwright install chromium firefox webkit`); with `--docker`, or on Windows (the only route
  there), it runs in one container of the pinned Playwright image, so start Docker Desktop first. Flags:
  `npm run test:browser:local -- --docker --out <folder> --evidence <folder>`. It uses Node from `.nvmrc`
  and writes `e2e-out/local/summary.md`; exit 0 means every step met its expectation. Without
  `evidence/` the oracle steps are skipped with a message.
- When you bump `@playwright/test`, change the image tag and digest in `ci.yml`, `pages.yml` and
  `e2e/run-local.mjs` in the same PR; `e2e/check-image-pin.mjs` fails otherwise.

## How the oracle comparisons work

The original is the oracle: the port is checked against it pixel by pixel. The port is a
faithful translation of GORILLA.BAS (parts were ported from its source, see `NOTICE`), not an
independent rewrite. The original `GORILLA.BAS` is Microsoft's and is **not** in this repository
(`*.BAS` is gitignored). Please never commit it, a patched copy or a compiled exe. The project's own probe and harness `.bas` files under `tools/` are force-added and belong in the repository.

1. The original is compiled with QB64 V2.1 (`tools/oracle/`) or run in real QBasic 1.1 under
   DOSBox-X (`tools/dos/`). A scripted match (a move file in `tools/oracle/matches/`) is
   played and every named frame is saved as a raw 640x350 EGA pixel dump (`.attr`) with an
   events JSON (banana positions, impact points).
2. `npm run match-frames` (or `npm run ui-frames`, which goes through the page's own code)
   plays the same move file in the port and writes the same frames.
3. `npm run compare-match -- <match> --target qb64|qbasic` pairs the frames and reports
   differing pixels per frame, plus an events diff. The expected result is 0 differing pixels.
4. The 20 scripted matches are frozen as frame hashes and exact banana bits in committed
   tests (`src/demo/midgame-oracle-gate.test.ts`, `src/render/oracle-frame-gate.test.ts`), so
   `npm run check` guards parity without the oracle installed.

The oracle outputs live in `evidence/` (gitignored) and need QB64, DOSBox-X and QBASIC.EXE on
your machine. Without them you can still run every committed test. If your change needs a
new oracle capture, say so in the PR and attach the report; a maintainer can run it.

Two render targets exist, `qbasic` (default) and `qb64`. They differ in font, LINE and CIRCLE
rasterisation and in sound waveform. See [`docs/oracle-and-targets.md`](docs/oracle-and-targets.md)
("Render target" and "Comparing against the QB64 oracle").

## Branches and pull requests

- Open an issue first (or link one). Work on a feature branch; do not push to `main`.
- Name branches by intent: `feat/...`, `fix/...`, `docs/...`, `test/...`, `chore/...`.
- Open a PR against `main`. It is **squash-merged**; the PR title becomes the commit.
- Maintainers update `README.md` and `BUILD_LOG.md` in the same PR for their own
  changes (counts, scripts, links), and review them even when nothing changed. **Outside
  contributors are exempt:** you do not need to touch those two files. A maintainer will fold
  your change into them before or at merge.
- Do not change a parity gate (hash, fixture, tolerance) to make it pass. If you believe the
  original differs from the gate, open an issue with the evidence.
- Keep a PR to one change. New logic comes with a test; a bug fix comes with a test that
  fails without it.

## Commit style

The history uses a Conventional-Commits-like subject with the issue and PR numbers:

```text
feat(ui): original-style canvas UI (#69)
fix(sim): bound flights above the screen (#149) (#150)
test(campaign): Pester test for the runner wait-for-memory path (#143) (#144)
docs(dos): re-measure intro tunes 1319/1331 in real QBasic, add PLAY queue probes (#137) (#138)
```

Types in use: `feat`, `fix`, `test`, `docs`, `chore`. Scopes: `sim`, `ui`, `audio`, `dos`,
`campaign`, `live`, `render`. The subject is imperative and lower-case. The body says what
was measured, not only what changed. Older subjects have no type (for example "Whole-game campaign under the qbasic target (#133)"). The maintainer's commits are signed locally with the maintainer's GPG key, and GitHub signs every squash merge. Outside contributors do not need to sign. Do not force-push or rewrite the history of a pushed branch, including your PR branch: bring it up to date with the "Update branch" button, `gh pr update-branch`, or a merge of `main` (the maintainer's one-off re-sign of `main` on 2026-11-29 excepted).

### AI-assisted commits

If an AI tool wrote or substantially shaped a commit, add an `Assisted-by:` trailer after the
message body, in the form `Assisted-by: Kiro:<model-id>`, or `Assisted-by: Kiro:auto` when Auto was
on. Never guess the id. Use the tool name, not a person. Human-only commits need no trailer.
Existing history is not rewritten, so older agent-written commits have no trailer.

## Cutting a release (maintainer)

1. Stamp `CHANGELOG.md` (`[Unreleased]` becomes `[X.Y.Z] - date`, fresh empty `[Unreleased]`, update the compare links) in a normal signed PR and merge it.
2. Run the macOS tools tests on `main` and see them green: `gh workflow run tools-macos.yml --ref main`, then `gh run list --workflow tools-macos.yml`. They also run weekly. `release.yml` fails before building anything unless a `tools-macos` run on the tagged commit succeeded. Then make a signed bare tag on the merge commit and push it by name: `git tag -s X.Y.Z -u 4CB884C4E7AF3B14`, `git tag -v X.Y.Z`, `git push origin X.Y.Z`. No `v` prefix.
3. `.github/workflows/release.yml` runs on the tag: the macOS gate above, `npm ci`, `npm run check`, `npm run build`, zips `dist/` as `qbasic-gorillas-port-X.Y.Z.zip`, attests it, and creates a **draft** release with the zip and `qbasic-gorillas-port-X.Y.Z.sigstore.json`. Short notes come from the CHANGELOG section.
4. Sign the zip locally and add the signature to the draft. Prime the agent first with `echo test | gpg --clearsign`. On Windows `gpg` must be the Gpg4win one (`C:\Program Files (x86)\GnuPG\bin\gpg.exe`), not the UCRT64 copy:

   ```sh
   gh release download X.Y.Z -R MikeSherman/qbasic-gorillas-port -p "*.zip"
   gpg --armor --detach-sign --local-user 4CB884C4E7AF3B14 qbasic-gorillas-port-X.Y.Z.zip
   gh release upload X.Y.Z qbasic-gorillas-port-X.Y.Z.zip.asc -R MikeSherman/qbasic-gorillas-port
   ```

5. Check both Verify commands from the README against the draft's files, then publish the draft. Download with `gh release download X.Y.Z -R MikeSherman/qbasic-gorillas-port -p "qbasic-gorillas-port-X.Y.Z.zip*"` into an empty folder, not the browser's "Source code (zip)", which has the same file name but a different file and gives a BAD signature. Publishing runs `pages.yml`, which deploys the tagged version to the demo.

For a release that already exists and is published, run the workflow by hand with the `tag` input (Actions, Release, Run workflow). It builds that tag and uploads the zip and the bundle to the release; sign and upload the `.asc` as in step 4.

The private key is never put in CI. The workflow cannot sign with GPG, which is why the `.asc` is a manual step.

## Code style

TypeScript, 2-space indent, LF. `.editorconfig` has the details; ESLint (`npm run lint`) is
authoritative. `src/sim/` stays deterministic: no DOM and no clock. It does import pure helpers from `src/render/`, so it is not free of other layers.

## Conduct, security and licence

- Be kind: [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
- Security reports go through GitHub private reporting: [`SECURITY.md`](SECURITY.md).
- The port's code is MIT-licensed ([`LICENSE`](LICENSE)); GORILLA.BAS is Microsoft's and is not covered. By contributing you agree your changes are released under the same licence. See the README "Credits and licence" note.
