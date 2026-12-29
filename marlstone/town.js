// What the tower page and the walk both need to know: which window belongs to which flat, and the real buildings round the plot. Metres; x is east, z is south.
import * as THREE from 'three';

const { PI, hypot, sin, cos } = Math;
export const FH = 3.3, level = n => (n - 1) * FH;                                     // the finished floor of storey n. 1 and 2 are the lobby, 43 is the roof
export const A = { x0: -17, x1: -1, z0: -14, z1: 8, top: 42, belt: 27, k: 0 }, B = { x0: 1, x1: 17, z0: -8, z1: 14, top: 38, belt: 14, k: 1 }, BLADES = [A, B];
export const RAD = 5;
// the window that belongs to each flat: a bay of three panels between two fins, on the side the flat faces. x, z: the middle of the glass. side: the bearing it faces, from the tower's own south.
// panels: its numbers in ring(). No flat is on a garden floor of its own blade, or above it (layouts.mjs)
export const bayOf = (id, n) => { // n: the floor, which only the gardens ask for
  if (id === 'garden') return n < 20 ? { b: B, x: 9, z: B.z1 + 0.3, side: 0, panels: [1, 0] } : { b: A, x: -9, z: A.z0 - 0.3, side: PI, panels: [1, 0] }; // the free end of the shorter block, and of the taller one on the other side. Open to the edge: no wall in front, no panel of its own
  if (id === 'lobby') return { b: B, x: 0, z: 14.3, side: 0, panels: [1, 0] }; // the middle of the doors, and no panel is its own; the 30 cm are the wall in front of a flat, which the lobby has not
  if (id === 'playground') return { b: A, x: -6, z: -30, side: PI, panels: [1, 0] }; // PLAY in playground.js, looked at from the north. No panel is its own
  const south = b => ({ b, x: b.x0 + RAD + 2.25, z: b.z1, side: 0, panels: [0, 2] });
  if (id === 'studio') return { b: A, x: A.x0 + RAD + 0.75, z: A.z0, side: -PI, panels: [24, 26] };
  if (id === 'two-bed') return { b: A, x: A.x0, z: A.z1 - RAD - 2.25, side: -PI / 2, panels: [36, 38] };
  return south(id === 'one-bed' ? B : A);
};

export function cityOf(list) {
  const pos = [], nor = [], idx = []; let n = 0;
  for (const { h, pts } of list) {
    let area = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }
    const o = area > 0 ? pts.slice().reverse() : pts, k = o.length;                   // anticlockwise from above
    for (let i = 0; i < k; i++) { const [x, z] = o[i], [X, Z] = o[(i + 1) % k], l = hypot(X - x, Z - z) || 1, a = -(Z - z) / l, b = (X - x) / l; for (const [u, y, w] of [[x, 0, z], [X, 0, Z], [X, h, Z], [x, h, z]]) { pos.push(u, y, w); nor.push(a, 0, b); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(o.map(p => new THREE.Vector2(p[0], -p[1])), [])) idx.push(n + a, n + b, n + c); for (const [x, z] of o) { pos.push(x, h, z); nor.push(0, 1, 0); } n += k;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
