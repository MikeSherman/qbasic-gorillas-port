/**
 * Credit: translated from GORILLA.BAS (IBM/Microsoft, 1991), which is not in this repo. See NOTICE.
 * Credit: derived from QB64 V2.1 (MIT, Copyright 2007-2022 Galleon & The QB64 Team). See NOTICE.
 * Mutable shot layer: a line-for-line port of GORILLA.BAS PlotShot (1835-2071),
 * DoShot's input erase and victory dance, DoExplosion and ExplodeGorilla, on the
 * SAME attribute buffer the shot reads. Unlike the pure step() reducer, the
 * banana is drawn (PUT PSET) and erased (PUT XOR) on that buffer, so its box
 * leaves zeroed pixels behind, craters persist and the sun is redrawn in place.
 *
 * Numeric conventions taken from QB64 (libqb.cpp):
 *  - POINT/PUT/PSET take float32 coordinates and round them half to even
 *    (x86 FISTP, `qbr_float_to_long`); POINT off screen returns -1.
 *  - `t#` is accumulated (t += .1), never computed as i * .1.
 *  - `Velocity` is an INTEGER (DEFINT A-Z), so callers pass integers.
 *
 *  - x#, y# follow QB64's long double evaluation exactly (see bananaAt).
 * shortcut: a banana PUT that would touch an off-screen pixel is skipped (QB64
 * raises error 5 there and the oracle's ON ERROR handler decides what follows).
 */

import { OBJECTCOLOR, SUNATTR, BACKATTR, type DenseAttrBuffer } from './collision.ts';
import { cint } from './qb-math.ts';
import { add, cosSin, cosSinBin, divDoubleInt, divInt, fromDouble, fromInt, mul, neg, toDouble, DBL, LDBL } from './long-double.ts';
import { BANANAS, putSprite } from '../render/banana.ts';
import { circleQB, type Pen } from '../render/qb-circle.ts';
import { drawSun } from '../render/sun.ts';
import { gorillaMask, GORILLA_BOX, type ArmPose } from '../render/gorilla-sprite.ts';
import type { Pace } from './timing.ts';
import { DEFAULT_TARGET, type RenderTarget } from './target.ts';

export const SCR_W = 640;
export const SCR_H = 350;
export const SUN_HT = 39;
export const EXPLOSION_COLOR = 2;
const SUN_X = SCR_W >> 1;
const SUN_Y = 25;

export type Player = 1 | 2;

/**
 * Deliberate deviations for a shot that stays above the top of the screen (PlotShot has no top exit, so the
 * original just keeps flying and waiting; a tiny gravity makes that weeks). Only with `fastTop` (live display,
 * tools without `--top`); the exact loop is untouched otherwise. Documented in README.md and
 * evidence/compare/offscreen-never-returns.md.
 *  - OFFTOP_FASTFORWARD_AFTER: after this many consecutive steps above the screen the loop skips the exact
 *    long-double math while a cheap bound proves the step is still above the top and on screen (`t#` is
 *    still accumulated step by step), and reports no more `top-<S>` frames (they are all the same image).
 *  - OFFTOP_WAIT_STEPS_CAP: at most this many Rest waits (one 55 ms tick each, about an hour) are reported for one
 *    flight above the screen; the outcome is the original's, only the waiting is cut.
 *  - OFFTOP_MAX_STEPS: a flight still above the screen after this many steps (about 5 months of the original's
 *    pace) ends like a shot that left the screen: no impact, no crater, the next turn. Real QBasic would raise
 *    Overflow in `(t# * 10) MOD 4` once it came back after 2147483647 steps.
 */
export const OFFTOP_FASTFORWARD_AFTER = 2000;
export const OFFTOP_WAIT_STEPS_CAP = 65536;
export const OFFTOP_MAX_STEPS = 250_000_000;

/** PUT top-left of the 30x30 gorilla box (GorillaX, GorillaY). */
export interface GorillaBox {
  x: number;
  y: number;
}

/** Called at every named hook; `kind` is the frame name without the `r<R>-t<T>-` prefix. */
export type FrameHook = (kind: string, data?: Record<string, unknown>) => void;

/** QB64 float-argument rounding: float32 conversion, then round half to even. */
export function qbRound(v: number): number {
  return cint(Math.fround(v));
}

/** POINT(x, y): attribute at the rounded pixel, -1 off screen. */
export function pointAt(buf: DenseAttrBuffer, x: number, y: number): number {
  const xi = qbRound(x);
  const yi = qbRound(y);
  if (xi < 0 || yi < 0 || xi >= buf.width || yi >= buf.height) return -1;
  return buf.attrAt(xi, yi);
}

const pad = (n: number, w: number): string => String(n).padStart(w, '0');
const penFor =
  (buf: DenseAttrBuffer): Pen =>
  (x, y, c) =>
    buf.setAttr(x, y, c);

/** PUT (x, y), GorD/GorL/GorR, PSET: the whole 30x30 box, 0 pixels included. */
export function putGorilla(buf: DenseAttrBuffer, g: GorillaBox, pose: ArmPose, target: RenderTarget = DEFAULT_TARGET): void {
  const mask = gorillaMask(pose, target);
  for (let j = 0; j < GORILLA_BOX; j++)
    for (let i = 0; i < GORILLA_BOX; i++) buf.setAttr(g.x + i, g.y + j, mask[j * GORILLA_BOX + i]! === 1 ? OBJECTCOLOR : BACKATTR);
}

/** DoShot's "Erase input": SPACE$(30) at (row 1..4, col 1) and (row 1..4, col 50), 8x14 cells. */
export function eraseInput(buf: DenseAttrBuffer): void {
  buf.fillRect(0, 0, 30 * 8, 4 * 14, BACKATTR);
  buf.fillRect(49 * 8, 0, 30 * 8, 4 * 14, BACKATTR);
}

/** DrawBan(x#, y#, rot, bc): PUT PSET when drawing, PUT XOR when erasing. */
function drawBan(buf: DenseAttrBuffer, x: number, y: number, rot: number, draw: boolean): void {
  putSprite(buf, qbRound(x), qbRound(y), BANANAS[rot]!, draw ? 'pset' : 'xor');
}

/** SUB DoExplosion: expand in ExplosionColor, contract in BACKATTR, 0.5 radius steps. */
export function doExplosion(buf: DenseAttrBuffer, x: number, y: number, hook?: FrameHook, pace?: Pace, target: RenderTarget = DEFAULT_TARGET): void {
  pace?.play('MBO0L32EFGEFDC'); // 547, background
  const pen = penFor(buf);
  const radius = SCR_H / 50;
  const inc = 0.5;
  for (let c = 0; c <= radius; c += inc) {
    circleQB(pen, x, y, c, EXPLOSION_COLOR, { target });
    hook?.(`exp-e${pad(c * 2, 2)}`);
  }
  for (let c = radius; c >= 0; c -= inc) {
    circleQB(pen, x, y, c, BACKATTR, { target });
    hook?.(`exp-c${pad(c * 2, 2)}`);
    pace?.rest(0.005); // 567 (the FOR 1 TO 100 spin at 563 takes microseconds)
  }
}

/** FUNCTION ExplodeGorilla: returns the victim (1 left half, 2 right half of the screen). */
export function explodeGorilla(buf: DenseAttrBuffer, x: number, gorillas: readonly [GorillaBox, GorillaBox], hook?: FrameHook, pace?: Pace, target: RenderTarget = DEFAULT_TARGET): Player {
  pace?.play('MBO0L16EFGEFDC'); // 963, background; this SUB has no Rest
  const victim: Player = x < SCR_W / 2 ? 1 : 2;
  const g = gorillas[victim - 1]!;
  const pen = penFor(buf);
  const yAdj = 12; // Scl(12)
  const xAdj = 5; // Scl(5)
  const sclX = SCR_W / 320;
  const sclY = SCR_H / 200;
  const cx = g.x + 3.5 * sclX + xAdj;
  const cyLow = g.y + 7 * sclY + yAdj;
  const cyHigh = g.y + yAdj;
  const circ = (cy: number, r: number, col: number): void => circleQB(pen, cx, cy, r, col, { aspect: -1.57, target });

  for (let i = 1; i <= 8 * sclX; i++) {
    circ(cyLow, i, EXPLOSION_COLOR);
    const ly = qbRound(g.y + 9 * sclY - i);
    for (let lx = qbRound(g.x); lx <= qbRound(g.x + 7 * sclX); lx++) buf.setAttr(lx, ly, EXPLOSION_COLOR);
    hook?.(`gx1-${pad(i, 2)}`);
  }
  for (let i = 1; i <= 16 * sclX; i++) {
    if (i < 8 * sclX) circ(cyLow, 8 * sclX + 1 - i, BACKATTR);
    circ(cyHigh, i, (i % 2) + 1);
    hook?.(`gx2-${pad(i, 2)}`);
  }
  for (let i = 24 * sclX; i >= 1; i--) {
    circ(cyHigh, i, BACKATTR);
    hook?.(`gx3-${pad(i, 2)}`);
  }
  hook?.('gx-end');
  return victim;
}

/** SUB VictoryDance: four times GorL then GorR at the winner's box. */
export function victoryDance(buf: DenseAttrBuffer, g: GorillaBox, hook?: FrameHook, pace?: Pace, target: RenderTarget = DEFAULT_TARGET): void {
  for (let i = 1; i <= 4; i++) {
    putGorilla(buf, g, 'left-up', target);
    hook?.(`dance-${i}L`);
    pace?.play('MFO0L32EFGEFDC'); // 2287, foreground
    pace?.rest(0.2); // 2289
    putGorilla(buf, g, 'right-up', target);
    hook?.(`dance-${i}R`);
    pace?.play('MFO0L32EFGEFDC'); // 2293, foreground
    pace?.rest(0.2); // 2295
  }
}

/**
 * x#, y# at time t exactly as QB64 compiles PlotShot (internal/temp/main.txt):
 *   x = STARTXPOS + (INITXVEL*T) + (0.5 * (WIND / (long double)5)) * pow2(T, 2)
 *   y = STARTYPOS + ((-1*(INITYVEL*T)) + (0.5*GRAVITY*pow2(T, 2))) * (SCRHEIGHT / (long double)350)
 * double*double products are rounded to double (x64 SSE); every operation with
 * a long double operand is rounded to 64 bits; the store rounds to double.
 * Matches all 1283 banana positions of the six oracle matches bit for bit.
 */
export function bananaAt(sx: number, sy: number, ix: number, iy: number, wind: number, gravity: number, t: number): [number, number] {
  const T = fromDouble(t);
  const p = mul(T, T, LDBL); // pow2(t, 2)
  const xa = add(fromInt(sx), mul(fromDouble(ix), T, DBL), DBL);
  const xb = mul(mul(fromDouble(0.5), divInt(wind, 5, LDBL), LDBL), p, LDBL);
  const x = toDouble(add(xa, xb, LDBL));
  const ya = neg(mul(fromDouble(iy), T, DBL));
  const yb = mul(mul(fromDouble(0.5), fromDouble(gravity), DBL), p, LDBL);
  const ys = mul(add(ya, yb, LDBL), divInt(SCR_H, 350, LDBL), LDBL);
  const y = toDouble(add(fromInt(sy), ys, LDBL));
  return [x, y];
}

/**
 * qbasic target: QBasic's x87 keeps every intermediate of one statement at 64 bits and rounds only when a
 * variable is stored (DOSBox-X FPU), so the whole expression is evaluated in long double.
 */
export function bananaAtQbasic(sx: number, sy: number, ix: number, iy: number, wind: number, gravity: number, t: number): [number, number] {
  const T = fromDouble(t);
  const p = mul(T, T, LDBL);
  const xa = add(fromInt(sx), mul(fromDouble(ix), T, LDBL), LDBL);
  const xb = mul(mul(fromDouble(0.5), divInt(wind, 5, LDBL), LDBL), p, LDBL);
  const x = toDouble(add(xa, xb, LDBL));
  const ya = neg(mul(fromDouble(iy), T, LDBL));
  const yb = mul(mul(fromDouble(0.5), fromDouble(gravity), LDBL), p, LDBL);
  const ys = mul(add(ya, yb, LDBL), divInt(SCR_H, 350, LDBL), LDBL);
  const y = toDouble(add(fromInt(sy), ys, LDBL));
  return [x, y];
}

export interface PlotShotArgs {
  player: Player;
  /** Angle# after DoShot's player-2 mirror (180 - angle), in degrees */
  angle: number;
  /** INTEGER velocity */
  velocity: number;
  wind: number;
  gravity?: number;
  gorillas: readonly [GorillaBox, GorillaBox];
  /** receives the original's Rest/PLAY waits at their source points; never changes a frame */
  pace?: Pace;
  /** raster rules; part of gameplay because collision reads the drawn pixels (default qbasic) */
  target?: RenderTarget;
  /** bound a flight above the screen (OFFTOP_* above); leave unset where every top-<S> frame is wanted */
  fastTop?: boolean;
}

export interface PlotShotResult {
  /** 0 = no hit, else the gorilla that was hit (1 or 2) */
  playerHit: 0 | Player;
  sunHit: boolean;
}

/**
 * True when plain-double arithmetic proves the banana at `t` is still above the top (y# <= 0) and on screen, with a margin far
 * larger than the long-double rounding difference (relative 1e-9 of the largest term, plus 1 pixel). Conservative: false means
 * "ask the exact math", never "it left".
 */
function aboveTop(sx: number, sy: number, ix: number, iy: number, wind: number, gravity: number, t: number): boolean {
  const t2 = t * t;
  const xw = 0.5 * (wind / 5) * t2;
  const xi = ix * t;
  const x = sx + xi + xw;
  const xTol = 1 + 1e-9 * (Math.abs(sx) + Math.abs(xi) + Math.abs(xw));
  if (!(x - xTol > 3 && x + xTol < SCR_W - 10)) return false;
  const yi = iy * t;
  const yg = 0.5 * gravity * t2;
  const y = sy + (SCR_H / 350) * (-yi + yg);
  const yTol = 1 + 1e-9 * (Math.abs(sy) + Math.abs(yi) + Math.abs(yg));
  return y + yTol < 0;
}

/** FUNCTION PlotShot, mutating `buf`. Hooks fire after the statement named in tools/oracle/FRAMES.md. */
export function plotShot(buf: DenseAttrBuffer, a: PlotShotArgs, hook?: FrameHook): PlotShotResult {
  const { player, velocity, wind } = a;
  const target = a.target ?? DEFAULT_TARGET;
  // qbasic stores the literal 9.8 (BAS 1083) and .1 (BAS 2047) as SINGLE; a typed gravity (VAL) stays double.
  const gravity = a.gravity ?? (target === 'qbasic' ? Math.fround(9.8) : 9.8);
  const dt = target === 'qbasic' ? Math.fround(0.1) : 0.1;
  const start = a.gorillas[player - 1]!;
  let initXVel: number;
  let initYVel: number;
  if (target === 'qbasic') {
    // Angle# = Angle# / 180 * pi# keeps the quotient at 64 bits; COS(Angle#) * Velocity does too (stored once)
    const rad = toDouble(mul(divDoubleInt(a.angle, 180, LDBL), fromDouble(Math.PI), LDBL));
    const cs = cosSinBin(rad);
    initXVel = toDouble(mul(cs.cos, fromInt(velocity), LDBL));
    initYVel = toDouble(mul(cs.sin, fromInt(velocity), LDBL));
  } else {
    const trig = cosSin((a.angle / 180) * Math.PI);
    initXVel = trig.cos * velocity;
    initYVel = trig.sin * velocity;
  }
  const bananaPos = target === 'qbasic' ? bananaAtQbasic : bananaAt;
  const adjust = 4; // Scl(4)

  putGorilla(buf, start, player === 1 ? 'left-up' : 'right-up', target);
  hook?.('pose');
  a.pace?.play('MBo0L32A-L64CL16BL64A+'); // 1873, background
  a.pace?.rest(0.1); // 1875
  putGorilla(buf, start, 'down', target);
  hook?.('armsdown');

  let impact = false;
  let shotInSun = false;
  let onScreen = true;
  let sunHit = false;
  let needErase = false;
  let startXPos = start.x;
  const startYPos = start.y - adjust - 3;
  let direction: number;
  if (player === 2) {
    startXPos += 25;
    direction = 4;
  } else {
    direction = -4;
  }

  let t = 0;
  let x = 0;
  let y = 0;
  let oldx = start.x;
  let oldy = start.y;
  let rot = 0;
  let oldrot = 0;
  let pointval = 0;
  if (velocity < 2) {
    x = start.x;
    y = start.y;
    pointval = OBJECTCOLOR;
  }

  let topRun = 0; // consecutive steps above the screen (y <= 0, still on screen)
  let topWaits = 0; // of those, the Rest waits reported to `pace`
  while (!impact && onScreen) {
    if (a.fastTop && topRun >= OFFTOP_FASTFORWARD_AFTER) {
      // shortcut: steps that a plain-double bound proves are still above the top and on screen skip the long-double math; t# is
      // accumulated exactly as below. Upgrade to a worker/analytic jump if OFFTOP_MAX_STEPS ever has to grow.
      let n = 0;
      while (topRun + n < OFFTOP_MAX_STEPS && aboveTop(startXPos, startYPos, initXVel, initYVel, wind, gravity, t)) {
        t += dt;
        n++;
      }
      for (let i = 0; i < n && topWaits < OFFTOP_WAIT_STEPS_CAP; i++, topWaits++) a.pace?.rest(0.02);
      topRun += n;
      if (topRun >= OFFTOP_MAX_STEPS) {
        onScreen = false;
        break;
      }
    }
    a.pace?.rest(0.02); // 1941, every iteration
    topWaits++;
    if (needErase) {
      needErase = false;
      drawBan(buf, oldx, oldy, oldrot, false);
    }

    [x, y] = bananaPos(startXPos, startYPos, initXVel, initYVel, wind, gravity, t);

    if (x >= SCR_W - 10 || x <= 3 || y >= SCR_H - 3) onScreen = false;

    if (onScreen && y > 0) {
      topRun = 0;
      topWaits = 0;
      let lookY = 0;
      let lookX = 8 * (2 - player);
      do {
        pointval = pointAt(buf, x + lookX, y + lookY);
        if (pointval === 0) {
          impact = false;
          if (shotInSun && (Math.abs(SUN_X - x) > 20 || y > SUN_HT)) shotInSun = false;
        } else if (pointval === SUNATTR && y < SUN_HT) {
          if (!sunHit) {
            drawSun(buf, SUN_X, SUN_Y, 'shock', target);
            hook?.('sun-shock');
          }
          sunHit = true;
          shotInSun = true;
        } else {
          impact = true;
        }
        lookX += direction;
        lookY += 6;
      } while (!(impact || lookX !== 4));

      if (!shotInSun && !impact) {
        const step = cint(t * 10);
        rot = ((step % 4) + 4) % 4; // (t# * 10) MOD 4
        drawBan(buf, x, y, rot, true);
        needErase = true;
        hook?.(`ban-${pad(step, 3)}`, { step, banana: { x, y, rot } });
      }

      oldx = x;
      oldy = y;
      oldrot = rot;
    } else if (onScreen) {
      // y <= 0: the banana is above the screen. The original draws nothing, but the erase at the top of this
      // iteration already ran, so the board is final for this step. FRAMES.md `top-<S>` (after 2041 END IF).
      topRun++;
      if (!a.fastTop || topRun <= OFFTOP_FASTFORWARD_AFTER) hook?.(`top-${pad(cint(t * 10), 3)}`);
    }

    t += dt;
  }

  hook?.('flightend', { impact: { x, y } });

  let playerHit: 0 | Player = 0;
  if (pointval !== OBJECTCOLOR && impact) {
    doExplosion(buf, x + adjust, y + adjust, hook, a.pace, target);
    hook?.('crater');
  } else if (pointval === OBJECTCOLOR) {
    playerHit = explodeGorilla(buf, x, a.gorillas, hook, a.pace, target);
  }
  return { playerHit, sunHit };
}

export interface ShotOutcome {
  /** a gorilla was hit */
  hit: boolean;
  /** the gorilla that was hit (0 if none) */
  victim: 0 | Player;
  /** the player the round point goes to (PlayerNum after DoShot's flip); 0 if no hit */
  winner: 0 | Player;
}

/**
 * FUNCTION DoShot plus the sun reset PlayGame does after it: input erase,
 * player-2 angle mirror, PlotShot, VictoryDance for the winner, `IF SunHit THEN DoSun SUNHAPPY`.
 */
export function doShot(
  buf: DenseAttrBuffer,
  a: PlotShotArgs,
  hook?: FrameHook,
): ShotOutcome {
  eraseInput(buf);
  const mirrored = a.player === 2 ? 180 - a.angle : a.angle;
  const r = plotShot(buf, { ...a, angle: mirrored }, hook);
  let winner: 0 | Player = 0;
  if (r.playerHit !== 0) {
    // QBasic passes PlayerNum by reference: DoShot's flip (source 667) changes the caller's Tosser, so on a self-hit the opponent both dances and scores (UpdateScores 1781 sees the flipped Tosser). Oracle-proved: j_selfhit_2rounds r2-open prints 0>Score<1 after a P1 self-hit.
    winner = (3 - r.playerHit) as Player;
    victoryDance(buf, a.gorillas[winner - 1]!, hook, a.pace, a.target ?? DEFAULT_TARGET);
  }
  if (r.sunHit) {
    drawSun(buf, SUN_X, SUN_Y, 'happy', a.target ?? DEFAULT_TARGET);
    hook?.('sun-reset');
  }
  return { hit: r.playerHit !== 0, victim: r.playerHit, winner };
}
