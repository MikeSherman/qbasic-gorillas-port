# Docs before merge

For maintainers and AI coding agents. Outside contributors are exempt; see
[`CONTRIBUTING.md`](../../CONTRIBUTING.md#branches-and-pull-requests). No check enforces this rule.

Every PR checks [`README.md`](../../README.md) and [`BUILD_LOG.md`](../../BUILD_LOG.md). Each one is
either updated in the same PR or noted in the PR description as unchanged, as the PR template asks.
Check:

- the counts (tests, files, games, frames, PRs and issues where a file states them); the game and
  frame counts must agree with [`docs/campaigns/README.md`](../campaigns/README.md) and the gates,
  and a GitHub count is refreshed with a new dated read,
- the links and npm script names,
- the README screenshots and GIF when the look of the game changes: rerun `npm run readme-shots`
  and `node tools/make-readme-gif.mjs --ui`.

Other branches edit these files too, so bring the branch up to date with `main` just before the merge
and check them again ([keeping a branch up to date](git-workflow.md#keeping-a-branch-up-to-date)).

The rest of the PR checklist, including the `CHANGELOG.md` entry for user-visible changes, is in
[`.github/pull_request_template.md`](../../.github/pull_request_template.md).
