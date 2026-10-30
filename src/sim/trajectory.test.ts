import { describe, it, expect } from 'vitest';
import {
  shotPositionAt,
  trajectory,
  FIXED_DT,
  DEFAULT_GRAVITY,
  type ShotParams,
} from './trajectory.ts';

const base: ShotParams = {
  startX: 100,
  startY: 300,
  angle: Math.PI / 4,
  velocity: 50,
  wind: 0,
};

describe('shotPositionAt (verbatim GORILLA.BAS PlotShot physics)', () => {
  it('is deterministic: same params + t give identical position', () => {
    const a = shotPositionAt(base, 1.3);
    const b = shotPositionAt(base, 1.3);
    expect(a).toEqual(b);
  });

  it('at t=0 the shot is at the start position', () => {
    const p = shotPositionAt(base, 0);
    expect(p.x).toBeCloseTo(base.startX, 10);
    expect(p.y).toBeCloseTo(base.startY, 10);
  });

  it('PROPERTY: fired straight up with zero wind returns to start X and comes back down', () => {
    // angle = PI/2 -> cos=0 so x never changes with zero wind
    const up: ShotParams = { ...base, angle: Math.PI / 2, wind: 0 };
    for (const t of [0.5, 1, 2, 5]) {
      expect(shotPositionAt(up, t).x).toBeCloseTo(up.startX, 9);
    }
    // apex then descent: y (downward+) decreases then increases again
    const apexT = (base.velocity * Math.sin(Math.PI / 2)) / DEFAULT_GRAVITY;
    const before = shotPositionAt(up, apexT - 0.5).y;
    const after = shotPositionAt(up, apexT + 0.5).y;
    // symmetric around apex
    expect(before).toBeCloseTo(after, 6);
  });

  it('wind is a horizontal ACCELERATION (wind/5), not a velocity', () => {
    // At angle PI/2, cos=0, so all horizontal motion comes from wind.
    const windy: ShotParams = { ...base, angle: Math.PI / 2, wind: 10 };
    const t = 2;
    // expected x = startX + 0 + 0.5 * (10/5) * t^2 = startX + 0.5*2*4 = startX + 4
    expect(shotPositionAt(windy, t).x).toBeCloseTo(base.startX + 4, 9);
  });

  it('positive wind pushes right, negative wind pushes left (vs zero wind)', () => {
    const t = 3;
    const noWind = shotPositionAt({ ...base, angle: Math.PI / 2 }, t).x;
    const right = shotPositionAt({ ...base, angle: Math.PI / 2, wind: 20 }, t).x;
    const left = shotPositionAt({ ...base, angle: Math.PI / 2, wind: -20 }, t).x;
    expect(right).toBeGreaterThan(noWind);
    expect(left).toBeLessThan(noWind);
  });

  it('EGA vertical scale factor is exactly 1.0 (scrHeight 350)', () => {
    const p350 = shotPositionAt({ ...base, scrHeight: 350 }, 2);
    const pDefault = shotPositionAt(base, 2);
    expect(p350.y).toBeCloseTo(pDefault.y, 12);
  });
});

describe('trajectory generator (fixed-step integration)', () => {
  it('advances t by exactly FIXED_DT each step, starting at FIXED_DT', () => {
    const pts = [...trajectory(base, (p) => p.t >= 0.5)];
    const ts = pts.map((p) => +p.t.toFixed(10));
    expect(ts).toEqual([0.1, 0.2, 0.3, 0.4, 0.5]);
  });

  it('stops when the stop predicate fires', () => {
    const pts = [...trajectory(base, (p) => p.x > 150)];
    expect(pts.length).toBeGreaterThan(0);
    expect(pts[pts.length - 1]!.x).toBeGreaterThan(150);
  });

  it('respects maxSteps guard against a never-true predicate', () => {
    const pts = [...trajectory(base, () => false, 10)];
    expect(pts).toHaveLength(10);
  });

  it('is fully reproducible across runs', () => {
    const run = () => [...trajectory(base, (p) => p.t >= 3)].map((p) => [p.x, p.y]);
    expect(run()).toEqual(run());
  });

  it('FIXED_DT is the documented 0.1', () => {
    expect(FIXED_DT).toBe(0.1);
  });
});
