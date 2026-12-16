// Two photographs of the same empty room, and where a thing stands in them.
// X: metres to the right of the middle of the picture's vanishing point. Z: metres forward from the back wall.
import { piece } from './data.js';
export const CAMS = {
  //        size        horizon    camera height, focal length x height, distance to the back wall, left and right wall, how far forward one sees
  wide: { w: 1344, h: 756, cx: 663, yh: 322.7, H: 1.106, f: 1514, d: 6.57, x: [-1.86, 2.08], z: 2.95, grow: 1 },
  tall: { w: 756, h: 1344, cx: 356, yh: 714, H: 1.56, f: 1404, d: 6.87, x: [-1.48, 2.45], z: 4.1, grow: 1.22 },
};
export const at = (c, X, Z) => { const y = c.yh + c.f / (c.d - Z), s = (y - c.yh) / c.H; return { x: c.cx + X * s, y, s }; };   // s: pixels in a metre there
export const back = (c, x, y) => { const s = (y - c.yh) / c.H; return { X: (x - c.cx) / s, Z: c.d - c.f / (y - c.yh) }; };

// The cutouts as they stand in the wide photograph: box and floor shadow in its pixels (tools/pieces.json has the same numbers)
export const CUTS = {
  rug: { box: [245, 595, 838, 129], cast: [253, 562, 828, 172], foot: [253, 565, 828, 169], size: [2.32, 1.64] },
  sofa: { box: [397, 391, 547, 208], cast: [241, 394, 896, 293], foot: [414, 550, 579, 71] },
  lamp: { box: [919, 259, 100, 321], cast: [735, 281, 408, 320], foot: [931, 560, 75, 35] },
  armchair: { box: [979, 405, 307, 275], cast: [783, 416, 561, 340], foot: [951, 550, 362, 167] },
  table: { box: [481, 515, 379, 162], cast: [507, 534, 510, 166], foot: [507, 551, 384, 147] },
  plant: { box: [243, 221, 194, 363], cast: [221, 228, 348, 359], foot: [303, 550, 115, 37] },
};
const W = CAMS.wide;
for (const c of Object.values(CUTS)) { const [x, y, w, h] = c.box, b = y + h - 4; c.s = (b - W.yh) / W.H; Object.assign(c, back(W, x + w / 2, b)); }
// How we would put it, in metres [X, Z]. The wide one is how it stood in the photograph
export const OURS = { wide: { ...Object.fromEntries(Object.entries(CUTS).map(([n, c]) => [n, [c.X, c.Z]])), rug: [.022, 2.76] }, tall: { rug: [.02, 3.05], sofa: [.22, 1.4], lamp: [1.83, 1.2], armchair: [1.2, 2.72], table: [-.2, 2.72], plant: [-1.22, 1.3] } };
export const cutOf = (id) => CUTS[piece(id).cut];
export const src = (id, colour, part = '') => { const p = piece(id), c = colour && colour !== p.colours?.first ? `-${colour}` : ''; return `img/${p.cut}${part}${c}.webp`; };

/** Where a cutout goes when it stands at X, Z: its box in the pixels of that photograph, and how much larger than in its own. */
export function place(cam, cut, X, Z) { const p = at(cam, X, Z), k = p.s / cut.s * cam.grow, [, , w, h] = cut.box; return { x: p.x - w * k / 2, y: p.y - (h - 4) * k, w: w * k, h: h * k, k, base: p.y }; }

/** A flat picture of w x h laid on the floor between four points: the css matrix that does it. */
export function lay(w, h, q) {
  const adj = (m) => [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
  const mul = (a, b) => [0, 3, 6].flatMap((r) => [0, 1, 2].map((c) => a[r] * b[c] + a[r + 1] * b[c + 3] + a[r + 2] * b[c + 6]));
  const basis = (p) => { const m = [p[0][0], p[1][0], p[2][0], p[0][1], p[1][1], p[2][1], 1, 1, 1], a = adj(m), v = [0, 3, 6].map((r) => a[r] * p[3][0] + a[r + 1] * p[3][1] + a[r + 2]); return mul(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); };
  const t = mul(basis(q), adj(basis([[0, 0], [w, 0], [0, h], [w, h]]))).map((n, i, a) => n / a[8]);
  return `matrix3d(${[t[0], t[3], 0, t[6], t[1], t[4], 0, t[7], 0, 0, 1, 0, t[2], t[5], 0, 1].map((n) => +n.toFixed(8)).join()})`;
}
/** The rug's four corners on the floor: back left, back right, front left, front right. Z is its front edge. */
export const corners = (cam, X, Z, k = 1, [w, d] = CUTS.rug.size) => [[-1, d], [1, d], [-1, 0], [1, 0]].map(([s, b]) => { const p = at(cam, X + s * w / 2 * cam.grow, Z - b * cam.grow); return [p.x * k, p.y * k]; });
