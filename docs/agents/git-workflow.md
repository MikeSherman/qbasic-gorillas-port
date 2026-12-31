# Git workflow

For AI coding agents. The enforcement of each rule is in the table in [`AGENTS.md`](../../AGENTS.md#what-turns-red-when-a-rule-is-broken).
Branch names, commit subjects and the PR checklist for everyone are in
[`CONTRIBUTING.md`](../../CONTRIBUTING.md#branches-and-pull-requests) and
[`.github/pull_request_template.md`](../../.github/pull_request_template.md).

## Starting work

The state of the project is in the open issues and milestones, the newest entries of
[`BUILD_LOG.md`](../../BUILD_LOG.md) and [`docs/fidelity-and-status.md`](../fidelity-and-status.md).
From a clone:

1. `git fetch origin`. Do not trust the checkout's branch: check `git status -sb` and
   `git worktree list`. If the checkout is dirty or on an old branch, work in a new
   [worktree](#worktrees) off `origin/main`.
2. `git log origin/main --oneline -15` and `gh pr list --state open`: see what has landed and what
   is in flight. Read the newest `BUILD_LOG.md` entries; check their dates, since the newest entry
   is not always the last one in the file.
3. `npm ci` if `node_modules` is missing, then `npm run check`.
4. The oracle needs local files a clone does not have (`qb64/qb64`,
   `evidence/oracle/GORILLA.BAS`): see [oracle tooling](oracle-tooling.md) and
   [`tools/oracle/README.md`](../../tools/oracle/README.md).
5. Pick the next item from the open issues (or `docs/fidelity-and-status.md`, "Status, known
   deviations and what is not done"), then follow the steps below.

If a shell command hangs for more than 30 s, stop and say so. Do not run it again.

Write only to this repository; treat every other repository as read-only.

## Issue, branch, PR, squash merge

- Open or link an issue first.
- Work on a feature branch, then open a PR, then squash-merge it with `gh pr merge <n> --squash`. No
  other merge method. The squash merge is what keeps `main` linear.
- Never push to `main`, not even for docs.
- Before you open the PR: `npm run check` and `npm run build`, and check the two docs
  ([docs before merge](docs-before-merge.md)). Before the merge: bring the branch up to date with
  `main` (below) and run `npm run check` again.

## Keeping a branch up to date

The required checks must pass on a branch that is up to date with `main`, and other branches change
the same docs.

- Before the first push, you may rebase on `origin/main`.
- Once the branch is pushed, never rebase it. Bring it up to date with `gh pr update-branch <n>` (never with `--rebase`), or
  merge `origin/main` into it (`git merge origin/main`, a signed merge commit) and push.

## Who merges

- The maintainer's GitHub account is the only account that can merge to `main`: it is the only
  collaborator, the ruleset has no bypass actors, and the workflow token cannot approve PRs.
- An agent on the maintainer's machine merges through the maintainer's `gh` login, so an agent
  merge is made with the maintainer's account.
- Agents may squash-merge routine PRs once the required checks (`check`, `browser`,
  `fixture-guard`) are green on a branch that is up to date with `main`.
- The maintainer merges any PR that changes the supported Node version (`engines` in
  `package.json`, `.nvmrc`), cuts a release, or touches `LICENSE` or the repository settings.
  Browsers have no pinned version ([testing](testing.md#browser-tests)).

## Commits

- Write the message to a file first and commit with `git commit -F <file>`.
- Do not chain a commit and a push in one command.
- Put an `Assisted-by:` trailer on any commit an AI tool wrote or substantially shaped, naming the
  tool and the model, as `Assisted-by: Kiro:<model-id>`, or `Assisted-by: Kiro:auto` when Auto was on.
  Never guess the id. Do not rewrite old commits to add it.

## Signed commits

This rule binds the maintainer and agents running on the maintainer's machine. Outside contributors
are not required to sign; GitHub signs the squash merge.

- Every commit is signed. Never commit unsigned, and never turn signing off for one command or in
  the repo config: signing is on in the global git config (`commit.gpgsign=true`) and there is no
  repo-local override. Commits are signed with the maintainer's GPG key; GitHub signs the squash
  merges.
- If signing fails because the passphrase prompt cannot show (no one is at the terminal), stop. Keep
  the work staged, commit nothing, and ask the maintainer to unlock the key by running
  `echo test | gpg --clearsign` in a real terminal.

## Push

- Push with the remote and branch named: `git push origin <branch>`. Never a bare `git push`.
- No force-push and no history rewrite of pushed commits, on `main` or on a feature branch. The one
  exception was the maintainer's re-sign of `main` on 2026-11-29; old-to-new hashes are in
  [`docs/reports/resign-sha-map.tsv`](../reports/resign-sha-map.tsv). A clone made before that
  re-sign has the old hashes: clone again, or reset its `main` to `origin/main` by hand.

## Worktrees

When the main checkout is dirty or on another branch, work in a clean worktree:

```sh
git worktree add ../<name> -b <branch> origin/main
```

Link `node_modules` from the main checkout (a symlink; a junction on Windows), and remove the worktree after the merge. To run an
oracle comparison in it, see [oracle tooling](oracle-tooling.md#running-a-comparison-in-a-worktree).

## Things the maintainer decides

Do not change `LICENSE` or the repository settings. Releases and changes to the supported Node
version are the maintainer's to merge ([who merges](#who-merges)).
