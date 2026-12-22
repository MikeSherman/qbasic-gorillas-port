// Local check (not part of `npm run check`): build the five patched .BAS files from the real GORILLA.BAS and compare their SHA-256
// with the files Windows PowerShell 5.1 wrote. GORILLA.BAS is not in the repo, so CI cannot run this; CI runs the same builders on a
// synthetic source (tools/lib/builders.test.mjs).
// Usage: node tools/lib/check-golden.mjs [--source <GORILLA.BAS>]
// The oracle hash is the current make-oracle.ps1 output: the Windows copy of GORILLA_oracle.BAS is older (it lacks the
// `ON ERROR GOTO OracleErr` line added in #55), so its own hash f2715d7f... is not the target.
/* global process, console */
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { makeDosOracle } from '../dos/make-dos-oracle.mjs';
import { makeTextOracle } from '../dos/make-text-oracle.mjs';
import { makeMatchOracle } from '../oracle/make-match-oracle.mjs';
import { makeOracle } from '../oracle/make-oracle.mjs';
import { withScratch } from './scratch.mjs';

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

export const GOLDEN = {
  'GORILLA_oracle.BAS': '1bc4192bf255bf13f599696b61f82ea70379bd20e630334bbead41cdf1609959',
  'GORILLA_match.BAS': 'fd32e467895ed2662d1756e9fcfbd8efb3ae898fd85514f2692f43b3ed2fb44e',
  'GORILLA_DOS.BAS': '88d30e6a1b60ce19f9bc0425da8de8bff7545228c50b8640df64f6cd4ac27dd8',
  'GORILLA_TEXT.BAS': 'f99e333e13133ab44d21012423a676c3678626deba9c4c1ad6cbd10ad71f2d47',
  'GORILLA_TEXT2.BAS': 'db6bf40467996627151bb6e58e280cec1f98e1a7bf07e441bbf87e07791b365e',
};

async function main() {
  const { values } = parseArgs({ options: { source: { type: 'string' } } });
  let bad = 0;
  await withScratch(tmpdir(), 'check-golden', async (dir) => {
    const runs = [
      makeOracle({ source: values.source, outDir: dir }),
      makeMatchOracle({ source: values.source, outDir: dir }),
      makeDosOracle({ source: values.source, outDir: dir }),
      makeTextOracle({ source: values.source, outDir: dir, scenario: 1 }),
      makeTextOracle({ source: values.source, outDir: dir, scenario: 2 }),
    ];
    for (const r of runs) {
      const name = r.file.split(/[\\/]/).pop();
      const got = sha256(r.bytes);
      const ok = got === GOLDEN[name];
      if (!ok) bad++;
      console.log(`${ok ? 'equal    ' : 'DIFFERENT'} ${name} ${got}${ok ? '' : ` (want ${GOLDEN[name]})`}`);
    }
  });
  process.exit(bad === 0 ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(2);
  });
}
