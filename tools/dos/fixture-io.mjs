// Read a 640x350 probe image <NAME>.BIN from a directory, or its gzip copy <NAME>.BIN.gz (the committed fixtures in
// tools/dos/fixtures/qbasic-raster/ are gzipped). Returns null when neither exists.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

export function readImage(dir, name) {
  const raw = join(dir, `${name}.BIN`);
  if (existsSync(raw)) return readFileSync(raw);
  const gz = `${raw}.gz`;
  if (existsSync(gz)) return gunzipSync(readFileSync(gz));
  return null;
}
