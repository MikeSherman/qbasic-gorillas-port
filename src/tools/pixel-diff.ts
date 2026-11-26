/**
 * Pixel-diff core: compare two attribute-index buffers (oracle vs port).
 * Pure functions, no I/O, so they are unit-testable on small synthetic buffers.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number; // inclusive
  y1: number; // inclusive
}

export interface Region {
  name: string;
  /** Pixels are tested in list order; the first matching region claims the pixel. */
  contains: (x: number, y: number) => boolean;
}

export interface DiffResult {
  width: number;
  height: number;
  totalPixels: number;
  attrDiff: number;
  rgbDiff: number;
  bbox: Box | null;
  /** confusion[oracleAttr][portAttr] = pixel count (16x16). */
  confusion: number[][];
  /** differing (attr-space) pixels per region; the last region is "other". */
  regions: Record<string, number>;
}

const ATTRS = 16;

function rgbEqual(a: Rgb, b: Rgb): boolean {
  return a.r === b.r && a.g === b.g && a.b === b.b;
}

/**
 * Compare two buffers of equal size. `palOracle` / `palPort` map attr -> RGB
 * (indices >= palette length are treated as black). `regions` classify
 * differing pixels; anything unclaimed is counted under "other".
 */
export function diffBuffers(
  oracle: Uint8Array,
  port: Uint8Array,
  width: number,
  height: number,
  palOracle: readonly Rgb[],
  palPort: readonly Rgb[],
  regions: readonly Region[] = [],
): DiffResult {
  if (oracle.length !== width * height || port.length !== width * height) {
    throw new Error(`buffer size mismatch: expected ${width * height}, got ${oracle.length} and ${port.length}`);
  }
  const black: Rgb = { r: 0, g: 0, b: 0 };
  const confusion = Array.from({ length: ATTRS }, () => new Array<number>(ATTRS).fill(0));
  const regionCounts: Record<string, number> = {};
  for (const r of regions) regionCounts[r.name] = 0;
  regionCounts['other'] = 0;

  let attrDiff = 0;
  let rgbDiff = 0;
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const a = oracle[i]! & 0x0f;
      const b = port[i]! & 0x0f;
      confusion[a]![b]!++;
      if (!rgbEqual(palOracle[a] ?? black, palPort[b] ?? black)) rgbDiff++;
      if (a === b) continue;
      attrDiff++;
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
      const owner = regions.find((r) => r.contains(x, y));
      regionCounts[owner ? owner.name : 'other']!++;
    }
  }

  return {
    width,
    height,
    totalPixels: width * height,
    attrDiff,
    rgbDiff,
    bbox: attrDiff === 0 ? null : { x0, y0, x1, y1 },
    confusion,
    regions: regionCounts,
  };
}

/** Largest off-diagonal confusion cells, descending: "oracle attr drawn as port attr". */
export function topConfusions(
  confusion: number[][],
  limit = 15,
): { oracle: number; port: number; count: number }[] {
  const cells: { oracle: number; port: number; count: number }[] = [];
  confusion.forEach((row, oracle) =>
    row.forEach((count, port) => {
      if (oracle !== port && count > 0) cells.push({ oracle, port, count });
    }),
  );
  return cells.sort((p, q) => q.count - p.count).slice(0, limit);
}

/**
 * Diff image: matching pixels dimmed grey, differing pixels in the oracle's
 * colour, 1px red outline on the difference bbox.
 */
export function renderDiffRgba(
  oracle: Uint8Array,
  port: Uint8Array,
  width: number,
  height: number,
  palOracle: readonly Rgb[],
  bbox: Box | null,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const a = oracle[i]! & 0x0f;
    const c = palOracle[a] ?? { r: 0, g: 0, b: 0 };
    let r = c.r;
    let g = c.g;
    let b = c.b;
    if (a === (port[i]! & 0x0f)) {
      const grey = Math.round((0.3 * c.r + 0.59 * c.g + 0.11 * c.b) * 0.35 + 40);
      r = g = b = grey;
    }
    out[i * 4] = r;
    out[i * 4 + 1] = g;
    out[i * 4 + 2] = b;
    out[i * 4 + 3] = 255;
  }
  if (bbox) {
    const put = (x: number, y: number): void => {
      if (x < 0 || y < 0 || x >= width || y >= height) return;
      const o = (y * width + x) * 4;
      out[o] = 255;
      out[o + 1] = 0;
      out[o + 2] = 0;
    };
    for (let x = bbox.x0; x <= bbox.x1; x++) {
      put(x, bbox.y0);
      put(x, bbox.y1);
    }
    for (let y = bbox.y0; y <= bbox.y1; y++) {
      put(bbox.x0, y);
      put(bbox.x1, y);
    }
  }
  return out;
}

const box = (b: Box) => (x: number, y: number) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;

/**
 * The region set used by `npm run compare` on the 640x350 SCREEN 9 frame.
 * First match wins: gorillas, sun, hud, bottom, then "other" (buildings, sky).
 * Gorilla box: x-15..x+14, y..y+29 (GET area of the original, 30x30).
 * HUD: text rows 1 (y 0-13) and 23 (y 308-321). Sun box: x 290-350, y 0-50.
 */
export function defaultRegions(gorillas: readonly (readonly [number, number])[], height = 350): Region[] {
  const regions: Region[] = gorillas.map(([gx, gy], i) => ({
    name: `gorilla${i + 1}`,
    contains: box({ x0: gx - 15, y0: gy, x1: gx + 14, y1: gy + 29 }),
  }));
  regions.push({ name: 'sun', contains: box({ x0: 290, y0: 0, x1: 350, y1: 50 }) });
  regions.push({ name: 'hud', contains: (_x, y) => y <= 13 || (y >= 308 && y <= 321) });
  regions.push({ name: 'bottom', contains: (_x, y) => y >= 335 && y < height });
  return regions;
}
