// The Playwright image tag must equal the @playwright/test version in package-lock.json, or the browsers
// in the image do not match the package and the tests cannot start. Dependabot bumps the npm package and
// the workflow images separately, so a one-sided bump must fail here, loudly, before any test runs.
// usage: node e2e/check-image-pin.mjs   (from the repo root; no dependencies)
/* global process, console */
import { readFileSync } from 'node:fs';

const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const want = lock.packages?.['node_modules/@playwright/test']?.version;
if (!want) {
  console.error('check-image-pin: @playwright/test is not in package-lock.json');
  process.exit(1);
}
const files = ['.github/workflows/ci.yml', '.github/workflows/pages.yml', 'e2e/run-local.ps1'];
const bad = [];
for (const f of files) {
  const tags = [...readFileSync(f, 'utf8').matchAll(/mcr\.microsoft\.com\/playwright:v([0-9][^-@\s]*)/g)].map((m) => m[1]);
  if (tags.length === 0) bad.push(`${f}: no mcr.microsoft.com/playwright image`);
  for (const t of tags) if (t !== want) bad.push(`${f}: image v${t}, package-lock.json @playwright/test ${want}`);
}
if (bad.length > 0) {
  console.error(`check-image-pin: the Playwright image tag must equal @playwright/test ${want}:\n  ${bad.join('\n  ')}`);
  process.exit(1);
}
console.log(`check-image-pin: ${files.join(', ')} use mcr.microsoft.com/playwright:v${want}, as package-lock.json`);
