/**
 * Full-match replay demo — exercises the step() turn loop end to end.
 *
 * Plays a scripted sequence of moves through the deterministic reducer,
 * printing each throw's outcome and the running score. This proves the
 * turn/round/scoring engine and the (seed, moves[]) replay seam that a future
 * agent-vs-agent mode plugs into: a scripted move list IS a pair of trivial
 * "agents". Fully deterministic.
 *
 *   npm run match                 # seed 2024, a fixed script
 *   npm run match -- 777          # different seed, same script
 */

import { createGame, step, type Move, type GameState } from '../sim/game.ts';
import { rasterizeScene } from '../render/scene.ts';

const seed = Number(process.argv[2]) || 2024;

// A scripted "rally". For the default seed (2024) the first P1 throw (ang 39,
// vel 72) is a known direct hit on P2, so the demo exercises the hit/score/
// round-advance path; later throws explore misses. The engine -- not the
// script -- decides outcomes from the generated scene, so a different seed just
// produces different results from the same inputs (that is the point).
const script: Move[] = [
  { angleDeg: 39, velocity: 72 },
  { angleDeg: 50, velocity: 52 },
  { angleDeg: 41, velocity: 72 },
  { angleDeg: 55, velocity: 48 },
  { angleDeg: 43, velocity: 72 },
  { angleDeg: 52, velocity: 55 },
  { angleDeg: 45, velocity: 72 },
  { angleDeg: 58, velocity: 50 },
];

let game: GameState = createGame({ seed, rounds: 3 });
console.log(`\n  GORILLAS — full-match replay   seed=${seed}  rounds=${game.config.rounds}  wind=${game.wind}\n`);

let throwNo = 0;
for (const move of script) {
  if (game.over) break;
  throwNo++;
  const player = game.current;
  const buf = rasterizeScene(game.cityscape);
  const r = step(game, move, buf);
  const o = r.outcome;
  const desc =
    o.type === 'hit'
      ? `HIT (victim P${o.victim}, point P${o.scorer})`
      : o.type === 'invalid'
        ? `INVALID (${o.reason})`
        : 'miss';
  console.log(
    `  #${String(throwNo).padStart(2)}  P${player}  ang=${move.angleDeg} vel=${move.velocity}  ` +
      `-> ${desc}   [P1 ${r.state.scores[1]} - P2 ${r.state.scores[2]}]  round ${r.state.round}`,
  );
  game = r.state;
}

console.log(`\n  final: P1 ${game.scores[1]} - P2 ${game.scores[2]}   ${game.over ? 'GAME OVER' : '(script exhausted)'}\n`);
