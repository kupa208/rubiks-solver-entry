// Facelet string <-> cubie conversion.
// String order: U1..U9, R1..R9, F1..F9, D1..D9, L1..L9, B1..B9 (54 chars),
// each char the home face of the sticker's color: U R F D L B.
// Layout within a face matches the usual convention (U9 is above URF, etc.).
import { Cubie } from './cubie.js';

const key = p => p.join(',');
// (position, normal) -> facelet index, built from explicit per-face layouts
const SLOT = new Map();
{
  const layouts = [
    { name: 'U', n: [0, 1, 0], pos: (r, c) => [c - 1, 1, r - 1] },
    { name: 'R', n: [1, 0, 0], pos: (r, c) => [1, 1 - r, 1 - c] },
    { name: 'F', n: [0, 0, 1], pos: (r, c) => [c - 1, 1 - r, 1] },
    { name: 'D', n: [0, -1, 0], pos: (r, c) => [c - 1, -1, 1 - r] },
    { name: 'L', n: [-1, 0, 0], pos: (r, c) => [-1, 1 - r, c - 1] },
    { name: 'B', n: [0, 0, -1], pos: (r, c) => [1 - c, 1 - r, -1] },
  ];
  layouts.forEach((f, fi) => {
    for (let i = 0; i < 9; i++) {
      const p = f.pos((i / 3) | 0, i % 3);
      SLOT.set(key(p) + '|' + key(f.n), fi * 9 + i);
    }
  });
}
// Direct per-face position builder (clearer than the generic loop above):
function faceletIndex(pos, normal) {
  return SLOT.get(key(pos) + '|' + key(normal));
}
const CORNERS = [[1, 1, 1], [-1, 1, 1], [-1, 1, -1], [1, 1, -1], [1, -1, 1], [-1, -1, 1], [-1, -1, -1], [1, -1, -1]];
const EDGES = [[1, 1, 0], [0, 1, 1], [-1, 1, 0], [0, 1, -1], [1, -1, 0], [0, -1, 1], [-1, -1, 0], [0, -1, -1], [1, 0, 1], [-1, 0, 1], [-1, 0, -1], [1, 0, -1]];
const CORNER_HOME_COLORS = CORNERS.map(p => {
  const cols = [];
  if (p[1] === 1) cols.push('U'); else cols.push('D');
  if (p[2] === 1) cols.push('F'); else cols.push('B');
  if (p[0] === 1) cols.push('R'); else cols.push('L');
  return cols;
});
const EDGE_HOME_COLORS = EDGES.map(p => {
  const cols = [];
  if (p[1] === 1) cols.push('U'); else if (p[1] === -1) cols.push('D');
  if (p[2] === 1) cols.push('F'); else if (p[2] === -1) cols.push('B');
  if (p[0] === 1) cols.push('R'); else if (p[0] === -1) cols.push('L');
  return cols;
});
function cornerSlots(pos) {
  const prim = [0, Math.sign(pos[1]), 0];
  const d = pos, L = Math.hypot(...d), ux = d[0] / L, uy = d[1] / L, uz = d[2] / L;
  const rot = (v, ang) => {
    const c = Math.cos(ang), s = Math.sin(ang);
    return [
      Math.round(v[0] * c + (uy * v[2] - uz * v[1]) * s + ux * (ux * v[0] + uy * v[1] + uz * v[2]) * (1 - c)),
      Math.round(v[1] * c + (uz * v[0] - ux * v[2]) * s + uy * (ux * v[0] + uy * v[1] + uz * v[2]) * (1 - c)),
      Math.round(v[2] * c + (ux * v[1] - uy * v[0]) * s + uz * (ux * v[0] + uy * v[1] + uz * v[2]) * (1 - c)),
    ];
  };
  const s1 = rot(prim, -2 * Math.PI / 3);
  return [prim, s1, rot(s1, -2 * Math.PI / 3)];
}
function normalsOf(pos, isCorner) {
  const ns = [];
  for (let a = 0; a < 3; a++) if (pos[a] !== 0) { const n = [0, 0, 0]; n[a] = Math.sign(pos[a]); ns.push(n); }
  return ns;
}
export function faceletToCubie(str) {
  if (str.length !== 54) throw new Error('facelet string must have 54 chars');
  const c = new Cubie();
  CORNERS.forEach((pos, i) => {
    const slots = cornerSlots(pos);
    const stickers = slots.map(n => ({ n, col: str[faceletIndex(pos, n)] }));
    const cols = stickers.map(s => s.col);
    const home = CORNER_HOME_COLORS.findIndex(h => h.slice().sort().join() === cols.slice().sort().join());
    if (home < 0) throw new Error('invalid corner colors at ' + i);
    c.cp[i] = home;
    const primIdx = cols.findIndex(col => col === 'U' || col === 'D');
    c.co[i] = primIdx;
  });
  EDGES.forEach((pos, i) => {
    const ns = normalsOf(pos, false);
    const hasUD = pos[1] !== 0;
    const slot0 = hasUD ? [0, Math.sign(pos[1]), 0] : [0, 0, Math.sign(pos[2])];
    const ordered = [slot0, ns.find(n => key(n) !== key(slot0))];
    const cols = ordered.map(n => str[faceletIndex(pos, n)]);
    const home = EDGE_HOME_COLORS.findIndex(h => h.slice().sort().join() === cols.slice().sort().join());
    if (home < 0) throw new Error('invalid edge colors at ' + i);
    c.ep[i] = home;
    const primCol = EDGE_HOME_COLORS[home].find(col => col === 'U' || col === 'D') || EDGE_HOME_COLORS[home].find(col => col === 'F' || col === 'B');
    c.eo[i] = cols[0] === primCol ? 0 : 1;
  });
  return c;
}
export function cubieToFacelet(c) {
  const out = new Array(54).fill('?');
  ['U', 'R', 'F', 'D', 'L', 'B'].forEach((f, i) => { out[i * 9 + 4] = f; });
  CORNERS.forEach((pos, i) => {
    const slots = cornerSlots(pos);
    const homeCols = CORNER_HOME_COLORS[c.cp[i]];
    const primCol = homeCols.find(col => col === 'U' || col === 'D');
    // sticker colors of this cubie in slot order: slot co[i] holds the primary color;
    // the other two follow the cubie's own cyclic order: home slots of the cubie are
    // cornerSlots(home position); the color at home slot k moves consistently.
    const homePos = CORNERS[c.cp[i]];
    const homeSlots = cornerSlots(homePos);
    // color whose home normal is homeSlots[k]:
    const colorAtHomeSlot = homeSlots.map(n => {
      if (n[1] !== 0) return n[1] === 1 ? 'U' : 'D';
      if (n[2] !== 0) return n[2] === 1 ? 'F' : 'B';
      return n[0] === 1 ? 'R' : 'L';
    });
    for (let k = 0; k < 3; k++) {
      const targetSlot = (c.co[i] + k) % 3; // primary (k=0 in home order is the U/D color? see below)
      out[faceletIndex(pos, slots[targetSlot])] = colorAtHomeSlot[k];
    }
  });
  EDGES.forEach((pos, i) => {
    const ns = normalsOf(pos, false);
    const hasUD = pos[1] !== 0;
    const slot0 = hasUD ? [0, Math.sign(pos[1]), 0] : [0, 0, Math.sign(pos[2])];
    const ordered = [slot0, ns.find(n => key(n) !== key(slot0))];
    const homeCols = EDGE_HOME_COLORS[c.ep[i]];
    const primCol = homeCols.find(col => col === 'U' || col === 'D') || homeCols.find(col => col === 'F' || col === 'B');
    const otherCol = homeCols.find(col => col !== primCol);
    const cols = c.eo[i] === 0 ? [primCol, otherCol] : [otherCol, primCol];
    ordered.forEach((n, k) => { out[faceletIndex(pos, n)] = cols[k]; });
  });
  return out.join('');
}
