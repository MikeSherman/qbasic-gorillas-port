# Sourced (not run) by e2e/run-local.sh, from the copied repo root, with OUT set.
# Node comes from .nvmrc: run-local.mjs mounts a copy of the pinned node:<.nvmrc> image's /usr/local at
# /opt/node (read-only). Without it the Playwright image's own Node would be used, so the major version is
# checked (on a host run, the host's Node is the one checked) and a mismatch stops the runner (exit 3, $OUT/node-mismatch.txt) before anything is installed.
[ -x /opt/node/bin/node ] && export PATH=/opt/node/bin:$PATH
WANT=$(tr -d ' \r\n' <.nvmrc | cut -d. -f1)
HAVE=$(node -p 'process.versions.node.split(".")[0]')
if [ "$WANT" != "$HAVE" ]; then
  echo "Node $(node --version) at $(command -v node), but .nvmrc asks for $WANT: mount node:$WANT at /opt/node (run-local.mjs does), or run a host with Node $WANT" | tee "$OUT/node-mismatch.txt"
  exit 3
fi
rm -f "$OUT/node-mismatch.txt"
NODE_LINE="node $(node --version) at $(command -v node) from ${NODE_IMAGE:-the image} (.nvmrc $WANT); npm $(npm --version)"
