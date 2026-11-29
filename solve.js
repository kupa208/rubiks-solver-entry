// Two-phase solver (Kociemba): phase 1 reaches the G1 subgroup
// (all orientations solved, slice edges in the slice), phase 2 solves inside G1.
//
// DETERMINISM: the search is budgeted by counted DFS nodes, never by the
// wall clock, so two runs on the same cube produce byte-identical output.
import {
  Cubie, MOVES, MOVE_NAMES,
  getTwist, setTwist, getFlip, setFlip, getSlice, setSlice,
  getCornerPerm, setCornerPerm, getUDEdgePerm, setUDEdgePerm,
  getSlicePerm, setSlicePerm,
} from './cubie.js';

const N_TWIST = 2187, N_FLIP = 2048, N_SLICE = 495;
const N_CPERM = 40320, N_EPERM = 40320, N_SLICEPERM = 24;
const SLICE_SOLVED = 494; // slice positions {8,9,10,11}
// phase-2 moves: U,U2,U', D,D2,D', R2, F2, L2, B2
const P2_MOVES = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16];

let twistMove, flipMove, sliceMove, cpermMove, epermMove, slicePermMove;
let prunST, prunSF, prunCS, prunES; // merged pruning tables
let ready = false;

function buildCoordMoveTable(size, get, set, base) {
  const t = new Uint16Array(size * 18);
  for (let coord = 0; coord < size; coord++) {
    const c = base ? base() : new Cubie();
    set(c, coord);
    for (let m = 0; m < 18; m++) {
      const cc = c.clone(); cc.multiply(MOVES[m]);
      t[coord * 18 + m] = get(cc);
    }
  }
  return t;
}

function bfsPrune(sizeA, sizeB, moveA, moveB, moves) {
  const dist = new Int8Array(sizeA * sizeB).fill(-1);
  return { dist, sizeA, sizeB, moveA, moveB, moves };
}
function bfsRun(table, startA, startB) {
  const { dist, sizeB, moveA, moveB, moves } = table;
  const start = startA * sizeB + startB;
  dist[start] = 0;
  let frontier = [start];
  let d = 0;
  while (frontier.length) {
    const next = [];
    for (const s of frontier) {
      const a = (s / sizeB) | 0, b = s % sizeB;
      for (const m of moves) {
        const na = moveA[a * 18 + m], nb = moveB[b * 18 + m];
        const ns = na * sizeB + nb;
        if (dist[ns] === -1) { dist[ns] = d + 1; next.push(ns); }
      }
    }
    frontier = next; d++;
  }
  return table.dist;
}

export function initSolver() {
  if (ready) return;
  twistMove = buildCoordMoveTable(N_TWIST, getTwist, setTwist);
  flipMove = buildCoordMoveTable(N_FLIP, getFlip, setFlip);
  sliceMove = buildCoordMoveTable(N_SLICE, getSlice, setSlice);
  cpermMove = buildCoordMoveTable(N_CPERM, getCornerPerm, setCornerPerm);
  epermMove = buildCoordMoveTable(N_EPERM, getUDEdgePerm, (c, v) => { setSlice(c, SLICE_SOLVED); setUDEdgePerm(c, v); },
    () => { const c = new Cubie(); return c; });
  slicePermMove = buildCoordMoveTable(N_SLICEPERM, getSlicePerm, (c, v) => { setSlice(c, SLICE_SOLVED); setSlicePerm(c, v); });
  const ALL = Array.from({ length: 18 }, (_, i) => i);
  prunST = bfsRun(bfsPrune(N_SLICE, N_TWIST, sliceMove, twistMove, ALL), SLICE_SOLVED, 0);
  prunSF = bfsRun(bfsPrune(N_SLICE, N_FLIP, sliceMove, flipMove, ALL), SLICE_SOLVED, 0);
  prunCS = bfsRun(bfsPrune(N_CPERM, N_SLICEPERM, cpermMove, slicePermMove, P2_MOVES), 0, 0);
  prunES = bfsRun(bfsPrune(N_EPERM, N_SLICEPERM, epermMove, slicePermMove, P2_MOVES), 0, 0);
  ready = true;
}

const axisOf = m => (m / 3) | 0;
const OPP = { 0: 3, 3: 0, 1: 4, 4: 1, 2: 5, 5: 2 };
function moveAllowed(m, lastAxis, prevAxis) {
  const a = axisOf(m);
  if (a === lastAxis) return false;
  if (lastAxis !== -1 && OPP[a] === lastAxis && a < lastAxis) return false;
  return true;
}

function h1(slice, twist, flip) {
  const a = prunST[slice * N_TWIST + twist];
  const b = prunSF[slice * N_FLIP + flip];
  return a > b ? a : b;
}
function h2(cperm, eperm, slicePerm) {
  const a = prunCS[cperm * N_SLICEPERM + slicePerm];
  const b = prunES[eperm * N_SLICEPERM + slicePerm];
  return a > b ? a : b;
}

// main entry: solve a Cubie, returns array of move indices.
// Keeps improving the solution (shorter totals) until the node budget runs out
// or no shorter phase-1 depth can possibly help. Fully deterministic: the only
// budget is the counted number of DFS node expansions.
export function solveCubie(input, opts = {}) {
  initSolver();
  const cube = input.clone();
  if (cube.isSolved()) return [];
  const maxPhase2 = opts.maxPhase2 ?? 14;
  const maxNodes = opts.maxNodes ?? 4000000;
  const maxPhase1 = opts.maxPhase1 ?? 12;
  let nodes = 0;
  let stopped = false;

  // phase 2 IDA* from a G1 cubie; returns move array or null within maxDepth
  function phase2(cube, maxDepth) {
    const c0 = getCornerPerm(cube), e0 = getUDEdgePerm(cube), s0 = getSlicePerm(cube);
    const path = [];
    function dfs(cperm, eperm, sperm, depth, lastAxis) {
      if (stopped) return false;
      if (++nodes > maxNodes) { stopped = true; return false; }
      if (depth === 0) return cperm === 0 && eperm === 0 && sperm === 0;
      if (h2(cperm, eperm, sperm) > depth) return false;
      for (const m of P2_MOVES) {
        if (!moveAllowed(m, lastAxis, -1)) continue;
        path.push(m);
        if (dfs(cpermMove[cperm * 18 + m], epermMove[eperm * 18 + m], slicePermMove[sperm * 18 + m], depth - 1, axisOf(m))) return true;
        path.pop();
        if (stopped) return false;
      }
      return false;
    }
    const lb = h2(c0, e0, s0);
    for (let d = lb; d <= maxDepth; d++) {
      path.length = 0;
      if (dfs(c0, e0, s0, d, -1)) return path.slice();
      if (stopped) return null;
    }
    return null;
  }

  const twist0 = getTwist(cube), flip0 = getFlip(cube), slice0 = getSlice(cube);
  const path = [];
  let best = null;
  function dfs1(twist, flip, slice, depth, d1, lastAxis, cur) {
    if (stopped) return false;
    if (++nodes > maxNodes) { stopped = true; return false; }
    if (depth === 0) {
      if (twist === 0 && flip === 0 && slice === SLICE_SOLVED) {
        const limit = best ? Math.min(maxPhase2, best.length - d1 - 1) : maxPhase2;
        if (limit < 0) return false;
        const p2 = phase2(cur, limit);
        if (p2 && (!best || d1 + p2.length < best.length)) { best = path.concat(p2); return true; }
      }
      return false;
    }
    if (h1(slice, twist, flip) > depth) return false;
    for (let m = 0; m < 18; m++) {
      if (!moveAllowed(m, lastAxis, -1)) continue;
      path.push(m);
      const nc = cur.clone(); nc.multiply(MOVES[m]);
      dfs1(twistMove[twist * 18 + m], flipMove[flip * 18 + m], sliceMove[slice * 18 + m], depth - 1, d1, axisOf(m), nc);
      path.pop();
      if (stopped) return true; // stop searching, keep best
    }
    return false;
  }
  const lb = h1(slice0, twist0, flip0);
  for (let d = lb; d <= maxPhase1; d++) {
    if (best && d >= best.length) break; // phase 2 needs >= 0 moves; deeper phase 1 cannot win
    path.length = 0;
    dfs1(twist0, flip0, slice0, d, d, -1, cube);
    if (stopped) break;
  }
  if (!best) throw new Error('no solution found within depth/node limits');
  if (opts.stats) opts.stats.nodes = nodes;
  return best;
}

export function solveToString(cubie, opts) {
  return solveCubie(cubie, opts).map(m => MOVE_NAMES[m]).join(' ');
}
