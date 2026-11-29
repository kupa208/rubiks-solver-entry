// Cubie-level model of the 3x3x3 cube (Kociemba conventions).
// Corners: 0 URF, 1 UFL, 2 ULB, 3 UBR, 4 DFR, 5 DLF, 6 DBL, 7 DRB
// Edges:   0 UR, 1 UF, 2 UL, 3 UB, 4 DR, 5 DF, 6 DL, 7 DB, 8 FR, 9 FL, 10 BL, 11 BR

export class Cubie {
  constructor(cp, co, ep, eo) {
    this.cp = cp || [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = co || [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = ep || [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = eo || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }
  clone() { return new Cubie(this.cp.slice(), this.co.slice(), this.ep.slice(), this.eo.slice()); }
  isSolved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }
  // this = this * b  (apply b's permutation in this cube's frame)
  multiply(b) {
    const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
    for (let i = 0; i < 8; i++) {
      cp[i] = this.cp[b.cp[i]];
      co[i] = (this.co[b.cp[i]] + b.co[i]) % 3;
    }
    for (let i = 0; i < 12; i++) {
      ep[i] = this.ep[b.ep[i]];
      eo[i] = (this.eo[b.ep[i]] + b.eo[i]) % 2;
    }
    this.cp = cp; this.co = co; this.ep = ep; this.eo = eo;
    return this;
  }
}

// The six quarter-turn move cubes (derived from 3D sticker geometry, see derive.mjs).
const BASE = [
  // U
  new Cubie([3, 0, 1, 2, 4, 5, 6, 7], [0, 0, 0, 0, 0, 0, 0, 0],
            [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], new Array(12).fill(0)),
  // R
  new Cubie([4, 1, 2, 0, 7, 5, 6, 3], [2, 0, 0, 1, 1, 0, 0, 2],
            [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], new Array(12).fill(0)),
  // F
  new Cubie([1, 5, 2, 3, 0, 4, 6, 7], [1, 2, 0, 0, 2, 1, 0, 0],
            [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0]),
  // D
  new Cubie([0, 1, 2, 3, 5, 6, 7, 4], [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], new Array(12).fill(0)),
  // L
  new Cubie([0, 2, 6, 3, 4, 1, 5, 7], [0, 1, 2, 0, 0, 2, 1, 0],
            [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], new Array(12).fill(0)),
  // B
  new Cubie([0, 1, 3, 7, 4, 5, 2, 6], [0, 0, 1, 2, 0, 0, 2, 1],
            [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1]),
];

// 18 moves: index = axis*3 + (power-1); axis order U R F D L B; power 1,2,3 (3 = inverse quarter).
export const MOVES = [];
export const MOVE_NAMES = [];
{
  const names = ['U', 'R', 'F', 'D', 'L', 'B'];
  for (let a = 0; a < 6; a++) {
    let c = new Cubie();
    for (let p = 1; p <= 3; p++) {
      c = c.clone().multiply(BASE[a]);
      MOVES.push(c.clone());
      MOVE_NAMES.push(p === 1 ? names[a] : p === 2 ? names[a] + '2' : names[a] + "'");
    }
  }
}
export function moveFromName(n) {
  const i = MOVE_NAMES.indexOf(n);
  if (i < 0) throw new Error('bad move ' + n);
  return i;
}
export function applyMoves(cube, seq) {
  const c = cube.clone();
  for (const m of seq) c.multiply(MOVES[m]);
  return c;
}
export function parseSeq(str) {
  return str.trim().split(/\s+/).filter(Boolean).map(moveFromName);
}

// ---------- coordinates ----------
// twist: orientation of first 7 corners, base 3 (0..2186)
export function getTwist(c) {
  let t = 0;
  for (let i = 0; i < 7; i++) t = 3 * t + c.co[i];
  return t;
}
export function setTwist(c, t) {
  let sum = 0;
  for (let i = 6; i >= 0; i--) { c.co[i] = t % 3; sum += c.co[i]; t = (t / 3) | 0; }
  c.co[7] = (3 - (sum % 3)) % 3;
}
// flip: orientation of first 11 edges, base 2 (0..2047)
export function getFlip(c) {
  let f = 0;
  for (let i = 0; i < 11; i++) f = 2 * f + c.eo[i];
  return f;
}
export function setFlip(c, f) {
  let sum = 0;
  for (let i = 10; i >= 0; i--) { c.eo[i] = f % 2; sum += c.eo[i]; f = (f / 2) | 0; }
  c.eo[11] = (2 - (sum % 2)) % 2;
}
// slice position: which 4 of the 12 edge positions hold the slice edges FR,FL,BL,BR (0..494)
const CNK = [];
for (let n = 0; n <= 12; n++) { CNK.push([]); for (let k = 0; k <= 12; k++) CNK[n][k] = (k === 0 || k === n) ? 1 : (n < k ? 0 : CNK[n - 1][k - 1] + CNK[n - 1][k]); }
export function getSlice(c) {
  // rank of the 4-subset of positions holding slice edges: sum_j C(pos[j], j+1)
  let s = 0, j = 0;
  for (let i = 0; i < 12; i++) if (c.ep[i] >= 8) { s += CNK[i][j + 1]; j++; }
  return s;
}
export function setSlice(c, s) {
  // choose positions pos[0]<pos[1]<pos[2]<pos[3] with rank s = sum C(pos[j], j+1)
  const pos = [0, 0, 0, 0];
  let rem = s;
  for (let j = 3; j >= 0; j--) {
    let p = j;
    while (CNK[p + 1][j + 1] <= rem) p++;
    pos[j] = p; rem -= CNK[p][j + 1];
  }
  const inSlice = new Set(pos);
  let si = 8, ni = 0;
  const ep = new Array(12);
  for (let i = 0; i < 12; i++) ep[i] = inSlice.has(i) ? si++ : ni++;
  c.ep = ep;
}
// corner permutation coordinate (0..40319), factorial number system
export function getCornerPerm(c) {
  // Lehmer code: idx = sum_i s_i * (7-i)! built Horner-style, s_i = # smaller elements right of i
  let idx = 0;
  for (let i = 0; i < 8; i++) {
    let s = 0;
    for (let j = i + 1; j < 8; j++) if (c.cp[j] < c.cp[i]) s++;
    idx = idx * (8 - i) + s;
  }
  return idx;
}
export function setCornerPerm(c, idx) {
  const f = [5040, 720, 120, 24, 6, 2, 1, 1];
  const code = new Array(8).fill(0);
  let v = idx;
  for (let i = 0; i < 7; i++) { code[i] = Math.floor(v / f[i]); v -= code[i] * f[i]; }
  const avail = [0, 1, 2, 3, 4, 5, 6, 7];
  const cp = new Array(8);
  for (let i = 0; i < 8; i++) cp[i] = avail.splice(code[i], 1)[0];
  c.cp = cp;
}
// edge permutation of the 8 UD edges (values 0..7 in ep positions of UD edges) (0..40319)
// Order of positions scanned: the positions currently holding UD edges, in ep index order.
export function getUDEdgePerm(c) {
  const seq = [];
  for (let i = 0; i < 12; i++) if (c.ep[i] < 8) seq.push(c.ep[i]);
  let idx = 0;
  for (let i = 0; i < 8; i++) {
    let s = 0;
    for (let j = i + 1; j < 8; j++) if (seq[j] < seq[i]) s++;
    idx = idx * (8 - i) + s;
  }
  return idx;
}
export function setUDEdgePerm(c, idx) {
  const f = [5040, 720, 120, 24, 6, 2, 1, 1];
  const code = new Array(8).fill(0);
  let v = idx;
  for (let i = 0; i < 7; i++) { code[i] = Math.floor(v / f[i]); v -= code[i] * f[i]; }
  const avail = [0, 1, 2, 3, 4, 5, 6, 7];
  const seq = [];
  for (let i = 0; i < 8; i++) seq.push(avail.splice(code[i], 1)[0]);
  let k = 0;
  for (let i = 0; i < 12; i++) if (c.ep[i] < 8) c.ep[i] = seq[k++];
}
// slice permutation: order of the 4 slice edges among slice positions (0..23)
export function getSlicePerm(c) {
  const seq = [];
  for (let i = 0; i < 12; i++) if (c.ep[i] >= 8) seq.push(c.ep[i] - 8);
  let idx = 0;
  for (let i = 0; i < 4; i++) {
    let s = 0;
    for (let j = i + 1; j < 4; j++) if (seq[j] < seq[i]) s++;
    idx = idx * (4 - i) + s;
  }
  return idx;
}
export function setSlicePerm(c, idx) {
  const f = [6, 2, 1, 1];
  const code = new Array(4).fill(0);
  let v = idx;
  for (let i = 0; i < 3; i++) { code[i] = Math.floor(v / f[i]); v -= code[i] * f[i]; }
  const avail = [0, 1, 2, 3];
  const seq = [];
  for (let i = 0; i < 4; i++) seq.push(avail.splice(code[i], 1)[0] + 8);
  let k = 0;
  for (let i = 0; i < 12; i++) if (c.ep[i] >= 8) c.ep[i] = seq[k++];
}
export function parityOfPerm(p) {
  let inv = 0;
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) inv++;
  return inv % 2;
}
