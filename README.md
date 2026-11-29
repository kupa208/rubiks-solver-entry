# CubeTwo — a two-phase Rubik's Cube solver

[![Bounty](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
[![Rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
[![Repo rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/kupa208/rubiks-solver-entry/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
[![Reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/kupa208/rubiks-solver-entry/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)

A Rubik's Cube solver for the make.fun bounty
[Build the best Rubik's Cube solver, 29 November 2026](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129).

**CubeTwo** is an original two-phase (Kociemba) solver written from scratch in
plain JavaScript: a cubie model with move tables derived from 3D sticker
geometry, coordinate move tables (twist / flip / slice / corner and edge
permutation), BFS pruning tables, and an IDA* search that keeps improving the
solution until a fixed node budget runs out. Phase 1 reaches the G1 subgroup
(orientations solved, slice edges in the slice); phase 2 solves inside G1.

The search is budgeted by counted DFS nodes, never by the wall clock, so two
runs on the same set write byte-identical output, as the rules require. No
network, no dependencies, nothing installed: `node main.ts` on Node 22.

## Layout

- `main.ts` — entrypoint: reads `/input/<id>/cube.txt` (54-letter facelet
  string, Kociemba's order), writes `/output/<id>/solution.txt` (moves
  separated by spaces, half-turn metric).
- `cubie.js` — cubie model, the 18 moves, and the coordinate systems.
- `solve.js` — the two-phase search with its pruning tables.
- `facelet.js` — facelet string to cubie conversion and back.

## Practice-set result

On the kit's practice set (10 cubes, 16–18-move scrambles, par 14–16) the
entry scores **635,000** (mean 635 of 1,000 points per cube), against the
house baseline's ~558,000: solutions of 16–22 moves, averaging 20.2. Total
run time is about 10 seconds locally, far inside the 60-second wall for the
whole set.

## License

MIT — see `LICENSE`.
