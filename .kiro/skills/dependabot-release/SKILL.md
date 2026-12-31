---
name: dependabot-release
description: Review the open Dependabot PRs on qbasic-gorillas-port, plan the merge order, check each minor or major changelog against this codebase, squash-merge them one at a time with the full local gate, and prepare a release up to the maintainer-only steps. Use when asked to "merge the Dependabot PRs", "do the dependency run" or "cut a release after the bumps".
---

# Dependabot PRs: review, ordered merges, release

Repeat of the run of 2026-12-31 (six PRs, release 0.5.2). Rules live in the repo docs; this file
is the order of work and the traps. Read first: [`AGENTS.md`](../../../AGENTS.md),
[git workflow](../../../docs/agents/git-workflow.md), [testing](../../../docs/agents/testing.md),
[docs before merge](../../../docs/agents/docs-before-merge.md),
[parity gates](../../../docs/agents/parity-gates.md) and
[`CONTRIBUTING.md`](../../../CONTRIBUTING.md#cutting-a-release-maintainer).

Stop points: a step marked **STOP (maintainer)** is the maintainer's. Print the exact command, report
blocked, and do nothing else until told. You never merge the release PR, sign or push the tag, sign
the zip, or publish.

## 1. Review (read-only)

1. `git fetch origin`; work only in worktrees (step 4), never switch the main checkout.
2. `gh pr list -R MikeSherman/qbasic-gorillas-port --author "app/dependabot" --state open --json number,title,headRefOid,mergeStateStatus,files`
   Record each head sha. `gh pr checks <n>` must show the required checks (`check`, `browser`,
   `fixture-guard`) green. A cancelled duplicate `fixture-guard` run next to a success is fine.
3. Per PR: package, from/to, level (patch, minor, major), direct or transitive (`npm ls <pkg>`),
   files touched (`gh pr diff <n> --name-only`). A GitHub Action bump touches only a workflow file.
4. Write the result to a review note (a table). Tag each fact verified or assumed.

## 2. Changelog check (every minor and major bump; patches only if the lockfile moves something odd)

- Read the release notes for every version between from and to (`gh release view`, or the
  changelog; for a package without releases, the commit list in the Dependabot PR body).
- For each changed, added or removed feature, search this repo for use with `git grep`, excluding
  `package-lock.json`, `BUILD_LOG.md` and `CHANGELOG.md`. Look at the config files that matter:
  `eslint.config.js`, `vite.config.ts`, `tsconfig.json`, `playwright.config.ts`, `.github/workflows/`.
- Report a table: changelog item, used here (yes/no), search and result. Say so when something was
  not searched. A breaking change that is used stops that PR until the maintainer decides.
- A `@playwright/test` bump must change the Docker image tag and digest in three files in the same
  PR ([testing](../../../docs/agents/testing.md#browser-tests)); a red Dependabot PR for it
  needs the pin fixed by a signed commit, which is a maintainer step if you cannot sign.
- A Node version change is the maintainer's to merge.

## 3. Merge order

1. Patch bumps first.
2. Then minor, then major.
3. A PR that touches no lockfile (a GitHub Action bump) never conflicts with the npm PRs. Slot it
   anywhere after the patches.
4. A package family goes back to back with no other merge between (for example `@typescript-eslint/*`
   plugin and parser). Put the PR with the bigger lockfile change first. The second one is then
   often conflicted or already satisfied.
5. Write the order and the reason for each place before the first merge.

## 4. Merge, one PR at a time

For each PR, in order:

1. Re-read its head: `gh pr view <n> --json headRefOid,mergeStateStatus`. After any merge the other
   PRs are behind and Dependabot may have rebased them. A new head means: diff it again
   (`gh pr diff <n>`) and confirm it is still only its own change plus the lockfile.
2. Bring it up to date: comment `@dependabot rebase` and wait about 4 minutes. If Dependabot does not
   answer, run `gh pr update-branch <n>` (never `--rebase`). Never rebase or force-push yourself
   ([keeping a branch up to date](../../../docs/agents/git-workflow.md#keeping-a-branch-up-to-date)).
3. If Dependabot answers that the package "is up-to-date now, so this is no longer needed" and
   closes the PR, it was superseded by an earlier merge. That counts as done. Note it; do not reopen.
4. Make a fresh worktree on the PR head, with its own install (do not symlink `node_modules`):
   ```sh
   git fetch origin pull/<n>/head:dep-<n>
   git worktree add ../gorillas-wt-<n> dep-<n>
   cd ../gorillas-wt-<n> && npm ci
   ```
   A bump changes `node_modules`, so a linked copy would test the wrong versions. This overrides the
   symlink advice in [worktrees](../../../docs/agents/git-workflow.md#worktrees) for dependency PRs.
   After a rebase or `update-branch` the head moves and the branch name cannot be fetched again.
   In the same worktree:
   ```sh
   git fetch origin pull/<n>/head && git checkout --detach FETCH_HEAD && npm ci
   git rev-parse HEAD   # must equal headRefOid from gh pr view
   ```
5. Run the local gate on that head (see below). Run it again after every rebase or
   `update-branch` that follows a merge, on the new head. A green result on the old head does not count.
6. Re-read the head sha and `mergeStateStatus` (must be `CLEAN`) and the check list one last time.
   If the head moved since the gate, run the gate again.
7. README.md and BUILD_LOG.md: Dependabot PRs do not edit them, so before each merge post a
   comment on the PR: `gh pr comment <n> --body "README.md and BUILD_LOG.md checked, no change needed"`
   (`... checked, CI action bump` for a workflow-only PR). The merges are recorded once, in the
   release PR (step 5.2). Do not add a CHANGELOG line per PR: two PRs editing `[Unreleased]` conflict.
8. `gh pr merge <n> --squash`. Never another method
   ([who merges](../../../docs/agents/git-workflow.md#who-merges): an agent may squash-merge routine
   Dependabot PRs; a Node version change is the maintainer's).
9. Record the merge sha. Remove the worktree and branch: `git worktree remove ../gorillas-wt-<n>`,
   `git branch -D dep-<n>`.

After the last merge, run the whole gate once more on a worktree of fresh `origin/main`.

## The local gate

Per head, in the PR's own worktree:

| step | command |
|---|---|
| install | `npm ci` (never `npm install`). Once per machine: `npx playwright install chromium firefox webkit` |
| typecheck, lint, tests | `npm run check` |
| build | `npm run build` |
| browsers, all engines | `npm run test:browser` |

Notes:

- A `@playwright/test` bump changes the browser build the tests need: run the install line again
  after its `npm ci`. "Executable doesn't exist" means `node_modules` or the browsers are stale.
- Report which engines ran. Chromium, Firefox and WebKit all run in `npm run test:browser`.
- The count of tests is printed by `npm run check`; compare it with the previous run. A change in the
  count is a finding.
- Firefox inside a sandboxed agent shell (macOS refuses a nested sandbox): the tests fail with
  `browserContext.newPage: Target crashed`. Run `MOZ_DISABLE_CONTENT_SANDBOX=1 npm run test:browser`
  for that run only. Never set it in CI or the maintainer's own terminal. Never skip Firefox to
  get a pass; if it still fails, check the same failure on a clean `origin/main` worktree first.
- A leftover `vite preview` on port 4173 from another session makes every Playwright step fail in
  under a second ("already used"). Do not kill a process you did not start. Report it, or run the
  gate once with the port changed in your own worktree copy and revert the change.
- Oracle suite: CI cannot run it. When the local tools exist, run it once on the final `origin/main`
  (and per PR if the bump is `vite`, `react`, `typescript`, `vitest` or `playwright`): the oracle
  material, QB64 on macOS and the commands are in
  [oracle tooling](../../../docs/agents/oracle-tooling.md) and
  [`tools/oracle/README.md`](../../../tools/oracle/README.md). In a worktree, `evidence/` and `qb64/` are
  gitignored and may be symlinked from the main checkout; keep `node_modules` separate ([running a comparison in a worktree](../../../docs/agents/oracle-tooling.md#running-a-comparison-in-a-worktree)).
  Put the folder of the x86_64 QB64 build with the x87 `sin`/`cos` header in `QB64_EXE`, and its clang
  wrapper folder first on `PATH`. Then:
  ```sh
  npx vitest run
  npm run test:browser:local -- --host --out <folder>   # expect "Steps not met: 0", oracle step passed, not skipped
  node tools/oracle/capture-match.mjs --match a_crater
  npm run match-frames -- tools/oracle/matches/a_crater.txt --target qb64 && npm run compare-match -- a_crater --target qb64
  node tools/dos/run-dos-oracle.mjs --match a_crater
  ```
  The capture commands overwrite files in `evidence/`; back it up first. If the tools are missing,
  say so in the report. Do not substitute your own data.
- Never change a fixture or hash to pass a gate ([parity gates](../../../docs/agents/parity-gates.md)).

## 5. Release

Only after every PR is merged or closed as superseded. Use the next patch number unless an open
milestone owns the release (`gh api repos/MikeSherman/qbasic-gorillas-port/milestones`).

1. Open an issue "Release X.Y.Z". Then:
   `git fetch origin && git worktree add ../gorillas-wt-release -b release/X.Y.Z origin/main`, and `npm ci` there.
2. Stamp, as [`CONTRIBUTING.md`](../../../CONTRIBUTING.md#cutting-a-release-maintainer) step 1 says:
   `CHANGELOG.md` (`[Unreleased]` becomes `[X.Y.Z] - date`, a fresh empty `[Unreleased]`, compare
   links; `[Unreleased]` ends in `...main`), `package.json` and `package-lock.json` version,
   and a `BUILD_LOG.md` entry. Under Changed, add one Dependencies line listing every merged bump
   with its PR number, for example: "Dependencies: `vite` 8.4.2 -> 8.4.6 (#301), ... Each was checked
   by CI and the browser tests before its merge." Name a PR closed as superseded and why (#302 in
   0.5.2: the parser was already 8.77.0 in #300's lockfile). Say when an Action bump does not change
   what it runs (`secrets-scan.yml` pins the scanner `version:` apart from the action SHA).
   The BUILD_LOG entry lists the merge order with each merge sha, the superseded PRs, that the
   changelog check found no used feature (or which one it found), and which browser engines ran.
   Check the entries against `git log <last-tag>..origin/main`. README names no version: note it unchanged in the PR.
3. `npm ci`, `npm run check`, `npm run build`.
4. Stage the named files only (`git add <path>...`). Write the commit message to a file, with
   `Assisted-by:` as in [git workflow](../../../docs/agents/git-workflow.md#commits).
   Keep the files staged, leave the message file on disk, and do not retry in a loop.
   **STOP (maintainer)** if you cannot sign (`gpg` says "No secret key" or the passphrase prompt
   cannot show). Give:
   ```sh
   git -C <worktree> commit -S -F <message-file>
   git -C <worktree> push origin release/X.Y.Z
   ```
5. Open the PR (`Closes #<issue>`, body ends with the `Assisted-by:` line). Wait for the required checks.
   If it goes BEHIND `main`, run `gh pr update-branch <n>` and wait for the checks again. On a
   conflict, stop: the maintainer signs a merge commit.
   **STOP (maintainer): merge the release PR.** Never merge it yourself.
6. After the merge, on the merge commit: `gh workflow run tools-macos.yml --ref main`, then
   `gh run list --workflow tools-macos.yml`. Wait for success on that exact commit. `release.yml`
   fails without it. An older failed scheduled run is not the answer; the run on the release commit is.
7. **STOP (maintainer): the tag.** Give:
   ```sh
   git fetch origin && git tag -s X.Y.Z -u 4CB884C4E7AF3B14 <merge-sha>
   git tag -v X.Y.Z
   git push origin X.Y.Z
   ```
   Bare tag, no `v`.
8. `release.yml` runs on the tag and makes a draft with the zip and the `.sigstore.json`. Check it:
   `gh run list --workflow release.yml`, `gh release view X.Y.Z --json isDraft,assets`. Download into an
   empty folder and run `gh attestation verify <zip> -R MikeSherman/qbasic-gorillas-port`.
9. **STOP (maintainer): sign and upload the `.asc`.** Give:
   ```sh
   echo test | gpg --clearsign
   gh release download X.Y.Z -R MikeSherman/qbasic-gorillas-port -p "*.zip"
   gpg --armor --detach-sign --local-user 4CB884C4E7AF3B14 qbasic-gorillas-port-X.Y.Z.zip
   gh release upload X.Y.Z qbasic-gorillas-port-X.Y.Z.zip.asc -R MikeSherman/qbasic-gorillas-port
   ```
10. Check both Verify commands from the [README](../../../README.md) against the draft's files, in an empty
    folder, with `gh release download X.Y.Z -R MikeSherman/qbasic-gorillas-port -p "qbasic-gorillas-port-X.Y.Z.zip*"`
    (not the browser's "Source code (zip)", which gives a BAD signature). The `.sigstore.json` is
    fetched with `-p "*.sigstore.json"`. GPG needs the public key. The README's `curl` line works with network. In a shell without it:
    `export GNUPGHOME=$(mktemp -d)` then
    `gh api users/MikeSherman/gpg_keys --jq '.[].raw_key' | gpg --import` (checked: imports key
    4CB884C4E7AF3B14). "Key not certified" is the usual warning. Quote the raw output in the report.
11. **STOP (maintainer): publish.** Give `gh release edit X.Y.Z --draft=false -R MikeSherman/qbasic-gorillas-port`.
12. After it: `gh run list -R MikeSherman/qbasic-gorillas-port --workflow pages.yml -L 3` shows success;
    `gh api repos/MikeSherman/qbasic-gorillas-port/deployments --jq '.[0].sha'` equals the tag commit;
    `gh release view X.Y.Z --json isDraft,assets` shows not a draft with zip, `.asc` and `.sigstore.json`. Remove worktrees and the local release branch (the
    remote branch is deleted by the squash merge; check with `git ls-remote`).

## Report

End with: the merge table (PR, head tested, rebase method, local result, CI, merge sha), closed-as-superseded
PRs, the changelog table, anything not run (say which), and every open maintainer step with its command.
