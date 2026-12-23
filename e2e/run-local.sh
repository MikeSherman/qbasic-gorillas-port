#!/usr/bin/env bash
# Every browser-test mode in sequence. Started by e2e/run-local.mjs (npm run test:browser:local), in a container
# (the only route on a Windows host) or directly on a macOS or Linux host (SRC, OUT, WORK, EVIDENCE and
# PLAYWRIGHT_BROWSERS_PATH are then set by run-local.mjs). By hand, in a container:
#   docker run --rm --init --memory=2g --shm-size=1g -e TZ=UTC -v <repo>:/src:ro [-v <repo>/evidence:/evidence:ro] \
#     -v <out>:/out -v <volume holding node:<.nvmrc>'s /usr/local>:/opt/node:ro \
#     mcr.microsoft.com/playwright:v1.66.1-noble@sha256:<digest> bash /src/e2e/run-local.sh
# Never directly on a Windows host.
#   0. image-pin   the image tag equals @playwright/test in package-lock.json (e2e/check-image-pin.mjs)
#      check       npm ci, then npm run check (typecheck, lint, vitest and the parity gates) on the .nvmrc Node
#   1. pr          npm run build, the one-canvas guard on dist/ (e2e/check-dist-hooks.mjs), then all tests on
#                  Chromium, Firefox and WebKit (oracle match tests skip without ORACLE_DIR)
#   2. negatives   one run per NEG_CONTROL, on Chromium; each must fail, on its target check and (extra-first) on no other
#   3. oracle      ORACLE_DIR=/evidence, on Chromium, the 9 oracle matches, then the oracle extra-first control on a_crater and
#                  t_timer_seed; skipped if /evidence is missing
#   4. postdeploy  npm run build -- --base=/qbasic-gorillas-port/ (as pages.yml builds it), PW_BASE set;
#                  sha256 of every dist/ file before and after the tests must be equal
# Writes /out/summary.tsv and /out/summary.md, and per step a folder with the log and the JSON report.
# exit 0 only if every step met its expectation.
set -uo pipefail
# container paths by default; run-local.mjs sets them for a host run
SRC=${SRC:-/src}
OUT=${OUT:-/out}
WORK=${WORK:-/work}
EVIDENCE=${EVIDENCE:-/evidence}
mkdir -p "$OUT"
rm -rf "$OUT"/summary.* "$OUT"/steps "$OUT"/node-mismatch.txt "$OUT"/oracle-skipped.txt
mkdir -p "$OUT/steps" "$WORK"
(cd "$SRC" && tar cf - --exclude=./node_modules --exclude=./dist --exclude=./e2e-out --exclude=./evidence --exclude=./.git --exclude=./test-results .) | (cd "$WORK" && tar xf -)
cd "$WORK"
export TZ=UTC
# portable: macOS date has no %N, and macOS has no sha256sum
now() { node -p 'Date.now() / 1000'; }
sha256() { if command -v sha256sum >/dev/null 2>&1; then sha256sum "$@"; else shasum -a 256 "$@"; fi; }
export -f sha256
# Node from .nvmrc; exit 3 on a major mismatch
. ./e2e/node-from-nvmrc.sh
{
  echo "commit ${RUN_SHA:-unknown}"
  echo "entry ${RUN_ENTRY:-bash e2e/run-local.sh (started by hand)}"
  echo "$NODE_LINE"
  echo "browsers $(ls "${PLAYWRIGHT_BROWSERS_PATH:-/ms-playwright}" 2>/dev/null | tr '\n' ' ')"
  echo "started $(date -u +%FT%TZ)"
} >"$OUT/env.txt"
printf 'step\texpect\texit\tresult\tseconds\tnote\n' >"$OUT/summary.tsv"
FAILS=0
row() { # step expect exit result seconds note
  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$@" >>"$OUT/summary.tsv"
  [ "$4" = ok ] || [ "$4" = skipped ] || FAILS=$((FAILS + 1))
}

S=$(now)
node e2e/check-image-pin.mjs >"$OUT/image-pin.log" 2>&1
RC=$?
row image-pin pass "$RC" "$([ $RC = 0 ] && echo ok || echo FAIL)" "$(awk "BEGIN{print $(now)-$S}")" "$(tail -n 1 "$OUT/image-pin.log")"

S=$(now)
npm ci --no-audit --no-fund >"$OUT/npm-ci.log" 2>&1
RC=$?
row npm-ci pass "$RC" "$([ $RC = 0 ] && echo ok || echo FAIL)" "$(awk "BEGIN{print $(now)-$S}")" "$(grep -c 'warn' "$OUT/npm-ci.log") warn lines"
[ $RC = 0 ] || { echo "npm ci failed"; exit 1; }
echo "playwright $(npx playwright --version)" >>"$OUT/env.txt"

# npm run check (typecheck, lint, vitest with every parity gate) on the .nvmrc Node
S=$(now)
npm run check >"$OUT/check.log" 2>&1
RC=$?
row check pass "$RC" "$([ $RC = 0 ] && echo ok || echo FAIL)" "$(awk "BEGIN{print $(now)-$S}")" "$(perl -pe 's/\e\[[0-9;]*m//g' "$OUT/check.log" | grep -E '^ *(Test Files|Tests) ' | tr -s ' ' | tr '\n' ';')"

# run <step> <expect pass|fail> <must> <forbid> [playwright args...]; env set by the caller
run() {
  local step=$1 expect=$2 must=$3 forbid=$4
  shift 4
  local d="$OUT/steps/$step"
  mkdir -p "$d"
  # no stale report: a step whose Playwright run writes none must not be judged on the previous step's
  rm -f e2e-out/report.json
  local s
  s=$(now)
  npm run test:browser -- "$@" >"$d/run.log" 2>&1
  local rc=$?
  local secs
  secs=$(awk "BEGIN{print $(now)-$s}")
  cp e2e-out/report.json "$d/report.json" 2>/dev/null
  cp e2e-out/oracle-*.md "$d/" 2>/dev/null
  rm -f e2e-out/oracle-*.md
  local result note
  if [ "$expect" = pass ]; then
    node e2e/report-check.mjs "$d/report.json" >"$d/tests.tsv" 2>&1
    [ $rc = 0 ] && result=ok || result=FAIL
    note="$(cut -f1 "$d/tests.tsv" | sort | uniq -c | tr -s ' ' | tr '\n' ';')"
  else
    node e2e/report-check.mjs "$d/report.json" "$must" "$forbid" >"$d/tests.tsv" 2>&1
    local crc=$?
    [ $rc != 0 ] && [ $crc = 0 ] && result=ok || result=FAIL
    note="$(tail -n 1 "$d/tests.tsv")"
  fi
  row "$step" "$expect" "$rc" "$result" "$secs" "$note"
}

# hooks <step>: the one-canvas guard on the dist/ just built (e2e/check-dist-hooks.mjs)
hooks() {
  node e2e/check-dist-hooks.mjs >"$OUT/$1.log" 2>&1
  local rc=$?
  row "$1" pass "$rc" "$([ $rc = 0 ] && echo ok || echo FAIL)" 0 "$(tail -n 1 "$OUT/$1.log")"
}

# 1. pr
S=$(now)
npm run build >"$OUT/build-pr.log" 2>&1 || { row build-pr pass 1 FAIL "$(awk "BEGIN{print $(now)-$S}")" ''; exit 1; }
row build-pr pass 0 ok "$(awk "BEGIN{print $(now)-$S}")" "npm run build"
hooks dist-hooks-pr
run pr pass '' ''

# 2. negative controls on the same build
SMOKE='smoke (qbasic|qb64)'
GAME='game (qbasic|qb64)'
AI='ai (qbasic|qb64)'
# name ; playwright -g ; an error must contain ; no error may contain (fields split on ';'; the last two are
# plain substrings for e2e/report-check.mjs, '|' separates alternatives)
NEGS=(
  "target;$SMOKE;every flight picture is a ui-frames frame;"
  "first;$SMOKE;every flight picture is a ui-frames frame;"
  "extra-first;$SMOKE;the first flight picture is the first frame;every flight picture|the flight ends on the last frame"
  "last;$SMOKE;the flight ends on the last frame;"
  "mid;$SMOKE;every flight picture is a ui-frames frame;"
  "overlay;smoke|draw nothing;toEqual;"
  "draw;draw nothing;m drew nothing;"
  "wave;audio;toEqual;"
  "game-seed;$GAME;match 1 round 1 throw 2: the next picture is the headless next screen;match 1 round 1 throw 1:"
  "gameover-first;$GAME;match 1 GAME OVER: starts on the headless first picture;match 1 round"
  "again-y;$GAME;setup after y:;match 1 GAME OVER|play again (first time)"
  "again-n;$GAME;intro after n:;setup after y|match 2 GAME OVER|play again (second time)"
  "ai-mid;$AI;AI vs AI round 1: every canvas picture;starts on"
)
for n in "${NEGS[@]}"; do
  IFS=';' read -r name grep must forbid <<<"$n"
  NEG_CONTROL=$name run "neg-$name" fail "$must" "$forbid" --project=chromium -g "$grep"
done

# 3. oracle (local evidence only)
if [ -d "$EVIDENCE/oracle" ] && [ -d "$EVIDENCE/dos/frames" ]; then
  ORACLE_DIR="$EVIDENCE" run oracle pass '' '' --project=chromium -g oracle
  ORACLE_DIR="$EVIDENCE" NEG_CONTROL=extra-first run neg-oracle-extra-first fail "starts on the oracle's first frame" "every picture is an oracle frame|ends on the oracle's last frame" --project=chromium -g "oracle (coverage|qbasic a_crater|qb64 t_timer_seed)"
else
  echo "SKIPPED oracle: $EVIDENCE/oracle or $EVIDENCE/dos/frames is missing (the local evidence/ folder: mounted read-only in a container, or --evidence on a host)" | tee "$OUT/oracle-skipped.txt"
  row oracle pass - skipped 0 "no evidence folder"
  row neg-oracle-extra-first fail - skipped 0 "no evidence folder"
fi

# 4. postdeploy: the base-path dist, built as pages.yml builds it; the tested bytes must stay unchanged
S=$(now)
npm run build -- --base=/qbasic-gorillas-port/ >"$OUT/build-postdeploy.log" 2>&1 || { row build-postdeploy pass 1 FAIL 0 ''; exit 1; }
row build-postdeploy pass 0 ok "$(awk "BEGIN{print $(now)-$S}")" "npm run build -- --base=/qbasic-gorillas-port/"
hooks dist-hooks-postdeploy
(cd dist && find . -type f -print0 | sort -z | xargs -0 bash -c 'sha256 "$@"' _) >"$OUT/dist-before.sha256"
PW_BASE=/qbasic-gorillas-port/ run postdeploy pass '' ''
(cd dist && find . -type f -print0 | sort -z | xargs -0 bash -c 'sha256 "$@"' _) >"$OUT/dist-after.sha256"
if cmp -s "$OUT/dist-before.sha256" "$OUT/dist-after.sha256"; then
  row dist-unchanged pass 0 ok 0 "$(wc -l <"$OUT/dist-before.sha256") files, same sha256 before and after the postdeploy tests"
else
  row dist-unchanged pass 1 FAIL 0 "dist/ changed during the tests"
fi

echo "finished $(date -u +%FT%TZ)" >>"$OUT/env.txt"
{
  echo "# Local browser-test run"
  echo
  sed 's/^/    /' "$OUT/env.txt"
  echo
  echo "| step | expect | exit | result | seconds | note |"
  echo "|---|---|---|---|---|---|"
  tail -n +2 "$OUT/summary.tsv" | awk -F'\t' '{ printf "|"; for (i = 1; i <= NF; i++) printf " %s |", $i; print "" }'
  echo
  echo "Steps not met: $FAILS"
} >"$OUT/summary.md"
cat "$OUT/summary.md"
[ $FAILS = 0 ]
