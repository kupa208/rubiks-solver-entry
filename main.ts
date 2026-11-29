// A Kociemba two-phase Rubik's Cube solver for make.fun's
// "Build the best Rubik's Cube solver, 29 November 2026" bounty.
//
// One program answers all 10 instances of a set in one run: it reads
// /input/<id>/cube.txt (a 54-letter facelet string, Kociemba's order) and
// writes the solution as /output/<id>/solution.txt (moves separated by
// spaces, half-turn metric). The search is budgeted by counted DFS nodes,
// never by the wall clock, so two runs write byte-identical output.
// Local run on the practice set:
//   MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MOVE_NAMES } from './cubie.js';
import { faceletToCubie } from './facelet.js';
import { initSolver, solveCubie } from './solve.js';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
// Node budget per cube: ~4M nodes finds ~20-move solutions on the practice
// set in ~1 s per cube locally, far inside the 60 s wall for the whole set.
const NODES_PER_CUBE = 4000000;
// Fallback for a cube the first budget cannot solve at all: a much larger
// budget, and an empty (valid, unscored) answer only if even that fails,
// so one hard cube can never take the other nine down with it.
const NODES_FALLBACK = 40000000;

initSolver();
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = faceletToCubie(facelets);
  let moves = null;
  try {
    moves = solveCubie(cube, { maxNodes: NODES_PER_CUBE });
  } catch {
    try {
      moves = solveCubie(cube, { maxNodes: NODES_FALLBACK });
    } catch {
      moves = [];
    }
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map((m) => MOVE_NAMES[m]).join(' ') + '\n');
}
