## What and why
<!-- Link the issue: Closes #N -->

## How it was checked
<!-- Commands run and their result, e.g. `npm run check`, `compare-match` output -->

## Checklist
- [ ] Linked to an issue; branch is not `main`.
- [ ] `npm run check` passes (typecheck, lint, tests).
- [ ] Parity gates are green and unchanged: `src/render/oracle-frame-gate.test.ts`,
      `src/demo/midgame-oracle-gate.test.ts`, `src/demo/dos-gate.test.ts` and the numeric
      fixture tests (`src/sim/qbasic-banana.test.ts`, `src/sim/timer-seed-edges.test.ts`,
      `src/sim/timer-seed-qb64-edges.test.ts`). No hash or fixture was edited to make them pass
      (or the PR says why and shows the oracle evidence). A PR that improves the qbasic target may
      lower the DOS ratchet baseline, with the `fixture-change` label and the reason.
- [ ] New logic has a test; a bug fix has a test that fails without it.
- [ ] `README.md`, `BUILD_LOG.md` and `RESUME.md` were reviewed and updated in this PR
      (counts, scripts, state, links), or each is noted here as unchanged.
- [ ] `CHANGELOG.md` has an entry under Unreleased if the change is user-visible.
- [ ] Nothing from the original is committed (`*.BAS`, `QBASIC.EXE`, `qb64/`, `evidence/`).
- [ ] The PR will be squash-merged.