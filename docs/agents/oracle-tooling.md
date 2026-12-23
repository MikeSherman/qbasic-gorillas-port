# Oracle and DOS tooling

For AI coding agents. The oracle is the original GORILLA.BAS, edited only so it can read scripted
moves and dump every frame and banana position, run in QB64 and in real QBasic 1.1 under DOSBox-X.
How it works: [`docs/oracle-and-targets.md`](../oracle-and-targets.md) and
[`ARCHITECTURE.md`](../../ARCHITECTURE.md#the-oracle-and-dos-pipelines-tools).

## Local material

None of these is in git, and none may be committed. A fresh clone or worktree has none of them.

| path | what | why it is not in git |
|---|---|---|
| `GORILLA.BAS`, any `*.BAS` copy | the original source, Microsoft's | never committed; `*.BAS` and `*.bas` are in `.gitignore`. The project's own probe and harness `.bas` files under `tools/` are force-added and stay |
| `QBASIC.EXE`, any `*.exe` | real QBasic 1.1, supplied by the maintainer; compiled oracle binaries | not redistributable; `QBASIC.EXE` and `*.exe` are in `.gitignore` |
| `qb64/` | QB64 V2.1 checkout used to compile the oracle | a local tool, not part of the port |
| `evidence/` | oracle frames, snapshots, reports, DOS captures | generated and large |
| DOSBox-X | installed outside the repo | settings are recorded in [`docs/dos/`](../dos/dosbox-x-settings.md) |

All the tools are Node scripts (`.mjs`) and run the same on macOS, Linux and Windows. Their flags are
long and kebab-case (`--ban-every`, `--move-file`). Paths in the docs use `/`.

Do not edit the DOSBox-X install's own `dosbox-x.conf`; comparisons use the pinned profile
[`docs/dos/dosbox-x.pinned.conf`](../dos/dosbox-x.pinned.conf). Run one DOSBox-X at a time.

Tests that would need them run against the committed fixtures instead ([parity gates](parity-gates.md)).
If the files or tools a task needs are missing, say so in the PR. Do not substitute your own data.
When the tooling itself is broken, fix it under `tools/`; never change `src/` to fit it
([parity gates](parity-gates.md#when-a-gate-goes-red)).

## QB64 on macOS

Frames and banana positions match the Windows ones only with an **x86_64** QB64 run under Rosetta
whose `sin` and `cos` are replaced by the x87 `fsin` and `fcos` instructions (a header added with
`-include` to `internal/c/makeline_osx.txt`). The arm64 build does not match (0 of 374 frames for
`a_crater`). The plain x86_64 build matches frames but 7 of 20 matches differ in the last bits of the
banana `xHex` and `yHex`. Point the tools at the build with `QB64_EXE=<folder>/qb64` or `--qb64`, with
the wrapper folder first on `PATH`. The steps, the header and the measurements are in
[`tools/oracle/README.md`](../../tools/oracle/README.md#qb64-on-macos). Real QBasic runs under
DOSBox-X 2026.12.01 on macOS and gives the same frames as on Windows
([`tools/dos/README.md`](../../tools/dos/README.md)).

## Render targets

The port reproduces two originals, chosen once per match and recorded with each game
(`src/sim/target.ts`):

- `qbasic` (default): real QBasic 1.1 under DOSBox-X. Compares with `evidence/dos/frames`.
- `qb64`: QB64 V2.1, the first oracle. Compares with `evidence/oracle`. The QB64 gates pin it
  explicitly.

CLI: `--target qb64|qbasic`. Page: `?target=qb64|qbasic` in the URL only, with no on-screen control.
The target changes gameplay, not only pixels (collision reads drawn pixels), so it belongs in every
replay and campaign key. What differs between them: [`docs/oracle-and-targets.md`](../oracle-and-targets.md#render-target-qb64--qbasic).

Anything compared with QB64 must pass `qb64` (`--target qb64`, `target: 'qb64'`, `QB64_TARGET`).
The default is one line, `DEFAULT_TARGET` in `src/sim/target.ts`. The QB64 gates pin `qb64`, so
switching the default does not change what they compare; the tests that assert the default (in
`src/render/target.test.ts`, `src/audio/audio.test.ts` and `src/ui/page-audio.test.ts`) would
change with it.

## Running a comparison in a worktree

1. Copy the needed `evidence/oracle/oracle-<seed>.*` files from the main checkout into the
   worktree's `evidence/oracle/`. Do not commit them.
2. They are QB64 captures, so pass `--target qb64` to both commands:
   `npm run snapshot -- <seed> --target qb64`, then `npm run compare -- <seed> --target qb64`.

Old `.attr` captures in `evidence/` may predate a tooling fix: check their file times, and
re-capture rather than trust them.

Scripted matches: `npm run match-frames` (or `ui-frames`), then `npm run compare-match`; see
[`CONTRIBUTING.md`](../../CONTRIBUTING.md#how-the-oracle-comparisons-work).

## Where the tools are

- `tools/oracle/`: the QB64 oracle. [`tools/oracle/README.md`](../../tools/oracle/README.md); frame
  names and the move-file format in [`tools/oracle/FRAMES.md`](../../tools/oracle/FRAMES.md); move
  files in `tools/oracle/matches/`.
- `tools/dos/`: real QBasic under DOSBox-X. [`tools/dos/README.md`](../../tools/dos/README.md).
- `tools/campaign/`: whole-game campaigns (`run-campaign.mjs`; the move-file generator is
  `npm run gen-matches`, `src/tools/gen-matches.ts`). Run arguments and results:
  [`docs/campaigns/README.md`](../campaigns/README.md).
- Committed copies of the reports a resumer needs: [`docs/reports/`](../reports/README.md).

## Unattended runs never block on a dialog

The oracle uses an `ON ERROR` handler that writes an error file and exits nonzero, with a kill
timeout, so a run never waits on a dialog. Keep it that way.
