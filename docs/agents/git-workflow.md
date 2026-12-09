# Git workflow

For AI coding agents. The enforcement of each rule is in the table in [`AGENTS.md`](../../AGENTS.md#what-turns-red-when-a-rule-is-broken).
Branch names, commit subjects and the PR checklist for everyone are in
[`CONTRIBUTING.md`](../../CONTRIBUTING.md#branches-and-pull-requests) and
[`.github/pull_request_template.md`](../../.github/pull_request_template.md).

## Issue, branch, PR, squash merge

- Open or link an issue first.
- Work on a feature branch, then open a PR, then squash-merge it with `gh pr merge <n> --squash`. No
  other merge method. The squash merge is what keeps `main` linear.
- Never push to `main`, not even for docs.
- Before you open the PR: `npm run check` and `npm run build`, and check the three docs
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
  tool, for example `Assisted-by: Kiro Crew (agent session)`. Do not rewrite old commits to add it.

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
  [`docs/reports/resign-sha-map.tsv`](../reports/resign-sha-map.tsv).

## Worktrees

When the main checkout is dirty or on another branch, work in a clean worktree:

```powershell
git worktree add ..\<name> -b <branch> origin/main
```

Junction `node_modules` from the main checkout, and remove the worktree after the merge. To run an
oracle comparison in it, see [oracle tooling](oracle-tooling.md#running-a-comparison-in-a-worktree).

## Things the maintainer decides

Do not change `LICENSE` or the repository settings. Releases and changes to the supported Node
version are the maintainer's to merge ([who merges](#who-merges)).
