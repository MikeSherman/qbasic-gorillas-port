/**
 * Agent-vs-agent demo — two AI players compete through the step() seam.
 *
 * Proves option (d): because a Player is just (view) => Move and step() is pure,
 * two AIs drive the exact same match loop a human would. Deterministic per seed.
 *
 *   npm run ai-match            # seed 2024, aimer vs aimer
 *   npm run ai-match -- 777     # different seed
 */

import { createGame, step, type GameState } from '../sim/game.ts';
import { rasterizeScene } from '../render/scene.ts';
import { aimingPlayer } from '../sim/player.ts';

const seed = Number(process.argv[2]) || 2024;
const p1 = aimingPlayer();
const p2 = aimingPlayer();

let game: GameState = createGame({ seed, rounds: 3 });
console.log(`\n  GORILLAS — ${p1.name} (P1) vs ${p2.name} (P2)   seed=${seed}  rounds=${game.config.rounds}\n`);

let n = 0;
for (let i = 0; i < 80 && !game.over; i++) {
  n++;
  const player = game.current;
  const ai = player === 1 ? p1 : p2;
  const move = ai.decide(game);
  const buf = rasterizeScene(game.cityscape);
  const r = step(game, move, buf);
  const o = r.outcome;
  const desc = o.type === 'hit' ? `HIT P${o.victim} (+1 P${o.scorer})` : o.type;
  console.log(
    `  #${String(n).padStart(2)}  P${player}  ang=${move.angleDeg.toFixed(1)} vel=${move.velocity}  ` +
      `-> ${desc}   [P1 ${r.state.scores[1]} - P2 ${r.state.scores[2]}]  r${r.state.round}`,
  );
  game = r.state;
}

const winner = game.scores[1] === game.scores[2] ? 'draw' : game.scores[1] > game.scores[2] ? 'P1' : 'P2';
console.log(`\n  final: P1 ${game.scores[1]} - P2 ${game.scores[2]}   winner: ${winner}   ${game.over ? 'GAME OVER' : '(cap reached)'}\n`);
