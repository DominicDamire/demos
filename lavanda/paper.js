// Paper: the sheets a bouquet lies on in its vessel, and the ones it is wrapped in. Only shapes here, no picture, so check.mjs can measure them
import * as THREE from './vendor/three.module.min.js';
import { made } from './box.js';
import { points, outline, room, rng, clamp, mix, smooth } from './flora.js';
const { sin, cos, PI, abs, sqrt, max, min, floor, ceil, hypot, atan2 } = Math, UP = new THREE.Vector3(0, 1, 0), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// n: how many sheets. thick: of the edge. stiff: 0 soft tissue, squeezed in a hand, 1 a sheet that only folds. rise: how far the collar stands up
// look: what flesh('SHEET') in flora.js takes; skin: how deep the creases are, light through the sheet, light in its own shade, how much of the scan of kraft
export const SHEETS = {
  tissue: { n: 2, thick: .003, stiff: 0, rise: -.07, look: { color: '#fff6e8', gloss: .03, through: 1.6, skin: [9, 1.2, .46, 0] } },
  kraft: { n: 2, thick: .012, stiff: 1, rise: -.04, look: { color: '#e8c093', gloss: .02, through: .25, skin: [3.2, .3, .02, 1] } },
  lavender: { n: 2, thick: .009, stiff: .82, rise: -.04, look: { color: '#bba3e2', gloss: .16, sharp: 5, through: .8, skin: [3.4, .7, .08, .5] } },
  pink: { n: 2, thick: .009, stiff: .82, rise: -.04, look: { color: '#ffd0d5', gloss: .16, sharp: 5, through: .8, skin: [3.4, .7, .08, .5] } },
  graphite: { n: 2, thick: .009, stiff: .9, rise: -.04, look: { color: '#6b6d77', gloss: .3, sharp: 5, through: .1, skin: [3.4, .1, 0, .5] } },
  film: { n: 2, thick: 0, stiff: .6, rise: .04, clear: true },
};
export const usual = v => v.tie ? 'kraft' : 'tissue'; // the paper nobody has chosen

// ---- a height for every place round the axis, on a round grid. A point is written to the four corners round it, so what is read between them is never on the wrong side of it
const NA = 256, NR = 56, CELL = .05, W = NA, field = x => new Float32Array(NA * (NR + 1)).fill(x);
const drop = (F, x, y, z, s) => { const r = hypot(x, z) / CELL; if (r >= NR) return; const a = (atan2(x, z) / 2 / PI + 1) * NA, i = floor(a) % NA, k = (i + 1) % NA, j = floor(r) * W, l = j + W; for (const q of [j + i, j + k, l + i, l + k]) if ((y - F[q]) * s > 0) F[q] = y; };
const get = (F, x, z) => { const r = min(NR - .001, hypot(x, z) / CELL), a = (atan2(x, z) / 2 / PI + 1) * NA, i = floor(a), u = a - i, j = floor(r), v = r - j, p = i % NA, q = (i + 1) % NA, l = j * W; return mix(mix(F[l + p], F[l + q], u), mix(F[l + W + p], F[l + W + q], u), v); };
// paper does not step, it slopes: s 1, never lower than what lies under it; s -1, never higher than what lies on it. out, into: how steeply it falls away from the axis and towards it
const drape = (F, s, out, into, round) => { const go = (q, p, d) => { const y = F[p] - s * d; if ((y - F[q]) * s > 0) F[q] = y; }; for (let n = 0; n < 2; n++) { for (let j = 0; j <= NR; j++) { const d = round * max(.2, j * CELL) * 2 * PI / NA; for (let i = 0; i < 2 * NA; i++) go(j * W + (i + 1) % NA, j * W + i % NA, d); for (let i = 2 * NA; i > 0; i--) go(j * W + (i - 1) % NA, j * W + i % NA, d); } for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) go((j + 1) * W + i, j * W + i, out * CELL); for (let j = NR; j > 0; j--) for (let i = 0; i < NA; i++) go((j - 1) * W + i, j * W + i, into * CELL); } return F; };

// The lowest a sheet may lie: over the wall, the rim, the handles and the bow. parts: what stands there, from is the height under which nothing matters
export function sill(parts, from) {
  const F = field(-9), M = new THREE.Matrix4(), a = V(), b = V(), c = V();
  for (const g of parts) { g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(); g.traverse(m => { if (!m.isMesh || m.material.type === 'MeshBasicMaterial') return; const at = m.geometry.attributes.position, ix = m.geometry.index; M.multiplyMatrices(inv, m.matrixWorld);
    for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(at, ix.getX(i)).applyMatrix4(M); b.fromBufferAttribute(at, ix.getX(i + 1)).applyMatrix4(M); c.fromBufferAttribute(at, ix.getX(i + 2)).applyMatrix4(M); if (max(a.y, b.y, c.y) < from) continue; const n = max(1, min(12, ceil(sqrt(max(a.distanceToSquared(b), b.distanceToSquared(c), c.distanceToSquared(a))) / .03))); for (let u = 0; u <= n; u++) for (let v = 0; u + v <= n; v++) { const k = 1 - (u + v) / n; drop(F, a.x * k + (b.x * u + c.x * v) / n, a.y * k + (b.y * u + c.y * v) / n, a.z * k + (b.z * u + c.z * v) / n, 1); } } }); }
  return drape(F, 1, 1.5, 2.6, 1.1);
}
// The highest: under the blooms, the twigs and the leaves. One of them: { kind, variant, pos, dir, size, roll, wide }. wrap: a sheet of a wrapping; what stays inside it does not matter, it stops only where something hangs out over it
export function lid(heads, greens = [], wrap, stems) {
  const C = field(9), put = wrap ? (F, x, y, z, s) => { const r = hypot(x, z); if (r > .7 * (y - .1) && r > wrap.userData.skin(atan2(x, z), y, 0) - .03) drop(F, x, y, z, s); } : drop, M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), d = V();
  for (const f of heads) for (const [h, r0] of room(f.kind, f.variant ?? 0)) { d.copy(f.pos).addScaledVector(f.dir, f.size * h); const r = f.size * r0 * 1.12, R = hypot(d.x, d.z), n = ceil(r / .035); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const x = i / n * r, z = j / n * r, k = r * r - x * x - z * z; if (k >= 0 && R + r > .4) put(C, d.x + x, d.y - sqrt(k), d.z + z, -1); } }
  for (const f of greens) { q.setFromUnitVectors(UP, f.dir).multiply(new THREE.Quaternion().setFromAxisAngle(UP, f.roll ?? 0)); M.compose(f.pos, q, (f.wide?.clone() ?? V(1, 1, 1)).multiplyScalar(f.size)); for (const w of f.kind === 'foliage' ? outline(f.kind, f.variant ?? 0) : points(f.kind, f.variant ?? 0, 900)) { p.set(...w).applyMatrix4(M); put(C, p.x, p.y, p.z, -1); } }
  if (wrap) return drape(C, -1, 4, 4, 2); drape(C, -1, 1.1, 1.1, 1.1); if (!stems) return C;
  const S = field(9); for (const s of stems) drop(S, s.x, s.y - .04, s.z, -1); drape(S, -1, 4, 4, 2); return C.map((y, q) => min(y, S[q])); // a stem is thin: the paper gives way right under it and nowhere else
}
// A sprig that would still hang through the laid paper outside the wall (the paper could not go lower: the rim is there) is lifted till it lies on it. G: the top of the paper, as lay() gives it; rim: from where out it counts
export function lift(G, greens, rim, deep = 1) {
  const q = new THREE.Quaternion(), r = new THREE.Quaternion(), M = new THREE.Matrix4(), p = V(), ax = V(), under = f => { q.setFromUnitVectors(UP, f.dir).multiply(r.setFromAxisAngle(UP, f.roll ?? 0)); M.compose(f.pos, q, (f.wide?.clone() ?? V(1, 1, 1)).multiplyScalar(f.size)); for (const w of outline('foliage', f.variant ?? 0)) { p.set(...w).applyMatrix4(M); if (hypot(p.x, p.z / deep) > rim && p.y < get(G, p.x, p.z) + .012) return true; } return false; };
  for (const f of greens) if (f.kind === 'foliage') for (let i = 0; i < 14 && f.dir.y < .97 && under(f); i++) f.dir.applyAxisAngle(ax.crossVectors(f.dir, UP).normalize(), .07).normalize();
}
// A sheet laid between the two. If there is no room, the wall wins: turn is how the sheet is turned in the bouquet, i of n which one it is from below. The next one lies on it: what comes back is its floor
const sag = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
export const twist = (v, g, i) => v.deep || v.tie || g.userData.soft ? 0 : i * .5; // how sheet i is turned in its vessel. Those that fell together stay as they lie
// Fallen tissue is not cut off flat where blooms lie on it: everything over one place is pressed down by the same share, so its folds stay folds and what lay on top still does
function press(g, F, C, i) {
  const p = g.attributes.position.array, ap = g.attributes.aP.array, { free, dark, N, H, thick, soft } = g.userData, row = 3 * (N + 1), top = row * (H + 1), G = Float32Array.from(F);
  if (!i) { soft.floor = F; const S = soft.share = field(1); for (let q = 0; q < S.length; q++) { const f = F[q] + .03, want = soft.top[q] - f; if (want > .001) S[q] = clamp((C[q] - .035 - f) / want, .05, 1); } drape(S, -1, 1.4, 1.4, 1.4); }
  // what is pressed flat does not lie smooth: it gathers in small folds that run outwards, the same for both sheets, no higher than there is room
  for (let q = 0; q < top; q += 3) { const x = free[q], z = free[q + 2], f = get(soft.floor, x, z) + .03, over = free[q + 1] - f, s = get(soft.share, x, z), a = atan2(x, z), r = hypot(x, z), up = min(.075, .6 * max(0, get(C, x, z) - .04 - f - max(0, over) * s)) * (1 - s) * smooth(soft.rim - .06, soft.rim + .22, r), fold = .6 * (1 - abs(sin(a * 11 + 1.3 * sin(a * 3) + r * 1.5))) + .4 * (1 - abs(sin(a * 19 + 1.7 * sin(a * 2 + 1) - r * 2))), y = f + (over > 0 ? over * s : 0) + up * fold + i * .006; p[q] = x; p[q + 1] = y; p[q + 2] = z; drop(G, x, y, z, 1); ap[q / 3 * 4 + 2] = dark[q / 3] * mix(.5, 1, smooth(0, .4, get(C, x, z) - y)); }
  hem(g); return G;
}
const hem = g => { const p = g.attributes.position.array, { N, H, thick } = g.userData, row = 3 * (N + 1);
  for (let q = 0; q < row; q += 3) for (const [k, to] of [[1, H], [2, H], [3, H], [4, H - 1]]) { const o = row * (H + k) + q, t = row * to + q; if (o >= p.length) continue; p[o] = p[t]; p[o + 1] = p[t + 1] - (k > 1 ? thick : 0); p[o + 2] = p[t + 2]; }
  g.attributes.position.needsUpdate = true; if (g.attributes.aP) g.attributes.aP.needsUpdate = true; g.computeVertexNormals(); const nn = g.attributes.normal.array; for (let j = 0; j * row < nn.length; j++) for (let k = 0; k < 3; k++) { const a = j * row + k, b = a + row - 3; nn[a] = nn[b] = (nn[a] + nn[b]) / 2; } };
export function lay(g, turn, F, C, i = 0, n = 1) {
  if (g.userData.soft) return press(g, F, C, i);
  const at = g.attributes.position, p = at.array, { free, dark, N, H, thick, hung = 0 } = g.userData, ap = g.attributes.aP?.array, c = cos(turn), s = sin(turn), row = 3 * (N + 1), top = row * (H + 1), G = Float32Array.from(F); p.set(free);
  for (let q = 0; q < top; q += 3) { const x = c * p[q] + s * p[q + 2], z = c * p[q + 2] - s * p[q], up = get(C, x, z), y = -sag(-sag(p[q + 1], up - .02 - (n - 1 - i) * .02, .06), -(q < hung * row ? -9 : get(F, x, z) + .022 + thick), .03); p[q + 1] = y; drop(G, x, y, z, 1); if (ap) ap[q / 3 * 4 + 2] = dark[q / 3] * mix(.42, 1, smooth(0, .42, up - y)); } // where a bloom lies on it, it is in its shade
  hem(g); return G;
}

// the edge has a thickness: four rows more go round it and back underneath, each corner twice, so that it stays a sharp one
const grid = (N, H, at, thick) => { const pos = [], ap = [], uv = [], idx = [], J = H + (thick ? 4 : 0); for (let j = 0; j <= J; j++) for (let i = 0; i <= N; i++) { const [x, y, z, u, v, ao] = at(i, j > H + 3 ? H - 1 : min(j, H), j > H + 1); pos.push(x, y, z); uv.push(u, v); ap.push(v, j > H + 2 ? 0 : 1, ao, .5); } for (let j = 0; j < J; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; (i + j) % 2 ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(ap, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.userData = { free: pos, dark: ap.filter((_, i) => i % 4 === 2), N, H, thick }; return g; };
const saw = x => abs(((x % 1) + 1) % 1 - .5) * 2, over = v => v.square ? a => Math.pow(Math.pow(abs(cos(a)), v.square) + Math.pow(abs(sin(a)), v.square), -1 / v.square) : () => 1;
// A sheet in a vessel: it stands up inside the wall, folds over the rim and lies open round it as a wide collar. inner: where it begins, of the opening; outer: how far it goes out
export function collar(v, S, R, i, wide) {
  const k = [...Array(6)].map(() => R() * 6.28), ridge = x => 1 - abs(sin(x)), fold = x => .5 + .5 * cos(2 * x), sq = over(v), dIn = v.deep ?? 1, dOut = v.deep ? .74 : 1, inner = v.rim * (v.deep ? .73 - i * .04 : .8), outer = wide - i * .14, y = v.h + .03 + i * .05, high = S.rise + i * .16, soft = 1 - S.stiff, down = .24; // to the moss the stems stand in
  const g = grid(300, 20, (n, j) => {
    const a = (n / 300 * 2 + 1) * PI, t = j / 20, wave = .05 * sin(a * 3 + k[2]) * t; let q, pleat, cr;
    if (soft > .5) { q = t * (1 + .15 * Math.pow(cos(a * 3.5 + k[0]), 4) + .05 * cos(a * 5.5 + k[2]) ** 2); pleat = (.055 * (fold(a * 7.5 + k[3] + t * .8) - .5) + .03 * (fold(a * 13 + k[4] - t * 1.4) - .5)) * (.35 + t); cr = .028 * (ridge(a * 19 + t * 9 + k[5]) - .5 + ridge(a * 11 - t * 13 + k[1]) - .5); }
    else { const b = a + k[0] + i * .78; /* a square sheet: four corners, straight sides between them, and folds that run out from the rim, sharp there and open at the edge */ q = t * (.9 + .26 * ((1 / max(abs(cos(b)), abs(sin(b))) - 1) / .414) ** 1.4); const f = saw((a * 9 + .9 * sin(a * 2 + k[3])) / 2 / PI) - .5, h = saw((a * 14 + 1.3 * sin(a * 3 + k[4])) / 2 / PI) - .5; pleat = (.15 * f + .08 * h) * mix(1, .6, t) * smooth(-.1, .25, t); cr = soft * .05 * (ridge(a * 8 + t * 5 + k[5]) - .5 + ridge(a * 5 - t * 7 + k[1]) - .5); }
    const o = Math.pow(q, 1.15), r = pleat * .7 + cr, up = -down + down * smooth(0, .28, t) + high * q * q + pleat * .8 + cr * .6 + wave * (soft > .5 ? 1 : 1.5), e = mix(inner * sq(a), outer, o) + r;
    return [sin(a) * e, y + up, cos(a) * e * mix(dIn, dOut, clamp(o * 1.4)), n / 300, t, mix(.4, 1, smooth(0, .6, t)) * clamp(.9 + pleat * 5 + cr * 9, .3, 1)];
  }, S.thick);
  g.userData.hung = v.deep ? 3 : 0; return g; // these rows hang down inside the wall: the floor, which slopes, would lift them up to the rim
}
// Tissue that really fell (tools/cloth/tissue.py), taken from the rim it fell over to this one
// a bag is not round: there it goes along the edge by length, so that no fold is stretched, and stands up more than it falls out
const edge = v => { const M = 720, sq = over(v), P = [...Array(M + 1)].map((_, i) => { const a = i / M * 2 * PI, r = v.wall(v.h) * sq(a); return [sin(a) * r, cos(a) * r * v.deep]; }), L = [0]; for (let i = 1; i <= M; i++) L.push(L[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return a => { const want = ((a / 2 / PI) % 1 + 1) % 1 * L[M]; let i = 1; while (L[i] < want) i++; const u = (want - L[i - 1]) / (L[i] - L[i - 1]), p = P[i - 1], q = P[i], b = P[(i + M - 9) % M], c = P[(i + 8) % M], dx = c[0] - b[0], dz = c[1] - b[1], l = hypot(dx, dz); return [mix(p[0], q[0], u), mix(p[1], q[1], u), -dz / l, dx / l]; }; };
const fallen = (v, T, soft, i) => { const { rows, cols, pos, dark } = T.grids[i], rim = v.deep && edge(v), g = grid(cols - 1, rows - 1, (n, j) => { const q = j * cols + n, x = pos[q * 3], z = pos[q * 3 + 2], y = pos[q * 3 + 1] + v.h - T.h, r = hypot(x, z), out = r - T.rim, low = max(0, v.h - y), slim = v.h === T.h ? 0 : .025 * smooth(0, .05, low) + .05 * low /* the others are narrower inside, and woven or soft */, k = 1 + (v.rim - T.rim - slim) / r, rest = [n / (cols - 1), j / (rows - 1), dark[q * 2] / 255]; if (!rim) return [x * k, y, z * k, ...rest]; const [X, Z, nx, nz] = rim(atan2(x, z)), e = out * (out > 0 ? .62 : .45) - slim; return [X + nx * e, y + .4 * max(0, out - .04), Z + nz * e, ...rest]; }, SHEETS.tissue.thick), p = g.userData.free; g.userData.soft = soft; for (let q = 0; q < 3 * cols * rows; q += 3) drop(soft.top, p[q], p[q + 1], p[q + 2], 1); return g; };
// The wrapping: two sheets that were really pushed out by stems and drawn in by a ribbon (tools/cloth/wrap.py). A few stems open it less: everything at one height comes in by the same length, so what lay outside still does
const BACK = a => smooth(-.3, 1, -cos(a)), knot = v => v.tie.y + .09, shut = (v, y, open) => (1 - open) * slope(v, 0, 1) * clamp(y - knot(v), 0, v.h - knot(v));
// how far out the wrapping stands at a height: open 1 is the full width, less for a few stems; behind the blooms (the side away from the bow) it opens a little more, so that it can stand up behind them
export const slope = (v, a, open = 1) => (v.rim - .262) / (v.h - knot(v)) * open * (1 + .17 * BACK(a)), cone = (v, y, k) => .262 + k * clamp(y - knot(v), 0, v.h - knot(v)) + .42 * max(0, y - v.h);
// the file a paper comes from, if it was made ahead
const cut = (v, name) => v.tie ? name === 'kraft' ? 'wrap-kraft' : 'wrap-soft' : name === 'tissue' && 'tissue';
export const wears = (container, v, paper = usual(v)) => [`bow-${container}`, v.deep && container, cut(v, paper)].filter(Boolean); // what has to be fetched before a vessel is made
// skin: how far out the innermost paper is, in a direction and at a height; over its edge, how far out it would be
function wound(v, T) {
  const A = 160, Y = .04, J = 45, F = new Float32Array(A * J).fill(9), form = { open: 1 }, from = T.grids[0].rows - 1; for (const { rows, cols, pos } of T.grids) for (let j = 0; j < rows - 1; j++) for (let n = 0; n < cols - 1; n++) for (let u = 0; u < 1; u += .25) for (let w = 0; w < 1; w += .25) { const q = (j * cols + n) * 3, [x, y, z] = [0, 1, 2].map(k => mix(mix(pos[q + k], pos[q + 3 + k], u), mix(pos[q + cols * 3 + k], pos[q + cols * 3 + 3 + k], u), w)), i = floor(y / Y) * A + floor((atan2(x, z) / 2 / PI + 1) % 1 * A); F[i] = min(F[i], hypot(x, z)); }
  const skin = (a, y) => { const u = (a / 2 / PI + 2) % 1 * A - .5, w = y / Y - .5; let r = 9; for (const j of [floor(w), floor(w) + 1]) for (const i of [floor(u), floor(u) + 1]) if (j >= 0 && j < J) r = min(r, F[j * A + (i + A) % A]); return (r < 9 ? r : cone(v, y, slope(v, a, 1))) - shut(v, y, form.open); };
  return T.grids.map(({ rows, cols, pos, dark }, i) => { const g = grid(cols - 1, rows - 1, (n, j) => { const q = j * cols + n, y = pos[q * 3 + 1]; return [pos[q * 3], y, pos[q * 3 + 2], atan2(pos[q * 3], pos[q * 3 + 2]) / 2 / PI, j / (rows - 1), dark[q * 2 + 1] / 255]; }, 0); g.userData.out = Float32Array.from({ length: rows * cols }, (_, q) => dark[q * 2] / 255); g.setAttribute('aBack', new THREE.Float32BufferAttribute(g.userData.out, 1)); /* aP: its inside, aBack: its outside */
    const uv = g.attributes.uv.array; for (let q = 2; q < uv.length; q += 2) if (q % (2 * cols)) { while (uv[q] < uv[q - 2] - .5) uv[q]++; while (uv[q] > uv[q - 2] + .5) uv[q]--; } Object.assign(g.userData, { v, form, skin, i }); return g; });
}
// The wrapping goes up between the blooms and no higher than they let it: every line of it ends under what hangs over it, and never lower than y .9. The rows are moved along the lines, so the sheet stays where it fell
export function hug(g, C, open = 1) {
  const { v, i, N, H, free, dark, out, form } = g.userData, p = g.attributes.position.array, ap = g.attributes.aP.array, ob = g.attributes.aBack.array, fine = N / 192, w = (2 - i) * fine /* the same angle on a coarser sheet */; form.open = open; // the inner sheet, seen edge on, in the longest curve
  const at = (n, t) => { const j = min(H - 1, floor(t)), q = (j * (N + 1) + n) * 3, o = q + (N + 1) * 3, [x, y, z] = [0, 1, 2].map(k => mix(free[q + k], free[o + k], t - j)), k = 1 - shut(v, y, open) / hypot(x, z); return [x * k, y, z * k, mix(dark[q / 3], dark[o / 3], t - j), mix(out[q / 3], out[o / 3], t - j)]; };
  const low = [], off = [...Array(N + 1)].map((_, n) => { let t = 0; while (at(n, t)[1] < v.tie.y) t += .5; low[n] = t; while (at(n, t)[1] < .9) t += .25; for (; t < H; t += .25) { const [x, y, z] = at(n, t); if (y > get(C, x, z) - .05) break; } return H - min(t, H); }), step = .6 / fine;
  for (let n = 1; n <= N; n++) off[n] = max(off[n], off[n - 1] - step); for (let n = N - 1; n >= 0; n--) off[n] = max(off[n], off[n + 1] - step); // how much of it is cut off, in one long curve: a sheet is not torn round every petal
  const near = (F, width, mean, w = max(1, Math.round(width))) => F.map((_, n) => { let s = mean ? 0 : -9; for (let k = -w; k <= w; k++) { const e = F[clamp(n + k, 0, N)]; s = mean ? s + e / (2 * w + 1) : max(s, e); } return s; }), end = near(near(near(off, 5 * w), 3 * w, 1), 2 * w, 1).map(e => H - e); g.userData.E = end.map((t, n) => at(n, t));
  for (let j = 0, q = 0; j <= H; j++) for (let n = 0; n <= N; n++, q++) { const l = low[n], P = at(n, j <= l ? j : mix(l, end[n], (j - l) / (H - l))); p[q * 3] = P[0]; p[q * 3 + 1] = P[1]; p[q * 3 + 2] = P[2]; ap[q * 4 + 2] = P[3]; ob[q] = P[4]; }
  g.attributes.position.needsUpdate = g.attributes.aP.needsUpdate = g.attributes.aBack.needsUpdate = true; g.computeVertexNormals();
}
// all the sheets of one paper for one vessel, from below upwards (or from the inside out)
export function* sheets(v, name, wide, R = rng(name.length * 31 + 7)) { const S = SHEETS[name], T = made(cut(v, name)); if (v.tie) { yield* wound(v, T); return; } if (T) { const soft = { top: field(-9), rim: v.rim }; for (let i = 0; i < T.grids.length; i++) yield fallen(v, T, soft, i); return; } for (let i = 0; i < S.n; i++) yield collar(v, S, R, i, wide); }
