import { describe, it, expect } from 'vitest';
import { QBasicRng } from '../sim/rng.ts';
import { generateCityscape } from '../sim/cityscape.ts';
import { classifyPoint } from '../sim/collision.ts';
import {
  rasterizeScene,
  attrBufferToRGBA,
  GORILLA_ATTR,
  SUN_ATTR,
  SKY_ATTR,
} from './scene.ts';

const scene = (seed: number) => generateCityscape(new QBasicRng(seed));

describe('rasterizeScene (sim -> attribute buffer)', () => {
  it('is deterministic for a given seed', () => {
    const a = rasterizeScene(scene(2024));
    const b = rasterizeScene(scene(2024));
    // compare a sample of attributes
    for (const [x, y] of [[0, 0], [320, 175], [100, 300], [500, 340]] as const) {
      expect(a.attrAt(x, y)).toBe(b.attrAt(x, y));
    }
  });

  it('stamps the gorilla silhouette as OBJECTCOLOR so collision detects a hit', () => {
    const s = scene(2024);
    const buf = rasterizeScene(s);
    // sample the centre of each gorilla's body
    const gl = classifyPoint(buf, s.leftGorilla.x, s.leftGorilla.y - 16, 39);
    const gr = classifyPoint(buf, s.rightGorilla.x, s.rightGorilla.y - 16, 39);
    expect(gl.kind).toBe('gorilla');
    expect(gr.kind).toBe('gorilla');
    expect(buf.attrAt(s.leftGorilla.x, s.leftGorilla.y - 16)).toBe(GORILLA_ATTR);
  });

  it('places the sun (SUNATTR) near the top centre', () => {
    const s = scene(5);
    const buf = rasterizeScene(s);
    expect(buf.attrAt(Math.floor(s.width / 2), 20)).toBe(SUN_ATTR);
  });

  it('leaves open sky as SKY_ATTR', () => {
    const s = scene(5);
    const buf = rasterizeScene(s);
    // top-left corner is above the skyline and away from the sun -> sky
    expect(buf.attrAt(2, 2)).toBe(SKY_ATTR);
  });
});

describe('attrBufferToRGBA', () => {
  it('produces width*height*4 bytes, fully opaque', () => {
    const s = scene(1);
    const buf = rasterizeScene(s);
    const rgba = attrBufferToRGBA(buf);
    expect(rgba.length).toBe(buf.width * buf.height * 4);
    // alpha of first pixel
    expect(rgba[3]).toBe(255);
  });

  it('sky pixels decode to the remapped background colour (attr 0 -> master 1, not pure black)', () => {
    const s = scene(1);
    const buf = rasterizeScene(s);
    const rgba = attrBufferToRGBA(buf);
    // pixel (2,2) is sky
    const o = (2 * buf.width + 2) * 4;
    const isPureBlack = rgba[o] === 0 && rgba[o + 1] === 0 && rgba[o + 2] === 0;
    expect(isPureBlack).toBe(false); // remap makes bg dark-blue, not black
  });
});

