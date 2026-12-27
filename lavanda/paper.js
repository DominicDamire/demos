// Paper: the sheets a bouquet lies on in its vessel, and the ones it is wrapped in. Only shapes here, no picture, so check.mjs can measure them
import * as THREE from './vendor/three.module.min.js';
import { points, outline, room, rng, clamp, mix, smooth } from './flora.js';
const { sin, cos, PI, abs, sqrt, max, min, floor, ceil, hypot, atan2 } = Math, UP = new THREE.Vector3(0, 1, 0), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// n: how many sheets. thick: of the edge. stiff: 0 soft tissue, squeezed in a hand, 1 a sheet that only folds. rise: how far the collar stands up. tall: how far the wrapping goes up
// look: what flesh('SHEET') in flora.js takes; skin: how deep the creases are, light through the sheet, light in its own shade, how much of the scan of kraft
export const SHEETS = {
  tissue: { n: 2, thick: .004, stiff: 0, rise: -.07, look: { color: '#fff4e0', gloss: .03, through: 1.6, skin: [11, 1.2, .3, 0] } },
  kraft: { n: 2, thick: .012, stiff: 1, rise: -.04, look: { color: '#e8c093', gloss: .02, through: .25, skin: [3.2, .3, .02, 1] } },
  lavender: { n: 2, thick: .009, stiff: .82, rise: -.04, look: { color: '#bba3e2', gloss: .16, sharp: 5, through: .8, skin: [3.4, .7, .08, .5] } },
  pink: { n: 2, thick: .009, stiff: .82, rise: -.04, look: { color: '#ffd0d5', gloss: .16, sharp: 5, through: .8, skin: [3.4, .7, .08, .5] } },
  graphite: { n: 2, thick: .009, stiff: .9, rise: -.04, look: { color: '#6b6d77', gloss: .3, sharp: 5, through: .1, skin: [3.4, .1, 0, .5] } },
  film: { n: 2, thick: 0, stiff: .6, rise: .04, tall: .12, clear: true },
};
export const usual = v => v.tie ? 'kraft' : 'tissue'; // the paper nobody has chosen

// ---- a height for every place round the axis, on a round grid. A point is written to the four corners round it, so what is read between them is never on the wrong side of it
const NA = 256, NR = 56, CELL = .05, W = NA, field = x => new Float32Array(NA * (NR + 1)).fill(x);
const drop = (F, x, y, z, s) => { const r = hypot(x, z) / CELL; if (r >= NR) return; const a = (atan2(x, z) / 2 / PI + 1) * NA, i = floor(a) % NA, k = (i + 1) % NA, j = floor(r) * W, l = j + W; for (const q of [j + i, j + k, l + i, l + k]) if ((y - F[q]) * s > 0) F[q] = y; };
const get = (F, x, z) => { const r = min(NR - .001, hypot(x, z) / CELL), a = (atan2(x, z) / 2 / PI + 1) * NA, i = floor(a), u = a - i, j = floor(r), v = r - j, p = i % NA, q = (i + 1) % NA, l = j * W; return mix(mix(F[l + p], F[l + q], u), mix(F[l + W + p], F[l + W + q], u), v); };
// paper does not step, it slopes: s 1, never lower than what lies under it; s -1, never higher than what lies on it. out, into: how steeply it falls away from the axis and towards it
const drape = (F, s, out, into, round) => { const go = (q, p, d) => { const y = F[p] - s * d; if ((y - F[q]) * s > 0) F[q] = y; }; for (let n = 0; n < 2; n++) { for (let j = 0; j <= NR; j++) { const d = round * max(.2, j * CELL) * 2 * PI / NA; for (let i = 0; i < 2 * NA; i++) go(j * W + (i + 1) % NA, j * W + i % NA, d); for (let i = 2 * NA; i > 0; i--) go(j * W + (i - 1) % NA, j * W + i % NA, d); } for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) go((j + 1) * W + i, j * W + i, out * CELL); for (let j = NR; j > 0; j--) for (let i = 0; i < NA; i++) go((j - 1) * W + i, j * W + i, into * CELL); } return F; };

// The lowest a sheet may lie: over the wall, the rim, the handles, the bow and the pearls. parts: what stands there, from is the height under which nothing matters
export function sill(parts, from) {
  const F = field(-9), M = new THREE.Matrix4(), a = V(), b = V(), c = V(), p = V();
  for (const g of parts) { g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(); g.traverse(m => { if (!m.isMesh || m.material.type === 'MeshBasicMaterial') return; const at = m.geometry.attributes.position, ix = m.geometry.index; M.multiplyMatrices(inv, m.matrixWorld);
    if (m.isInstancedMesh) { const T = new THREE.Matrix4(), r = m.geometry.parameters.radius; for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, T); p.setFromMatrixPosition(T); for (const [x, z] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) drop(F, p.x + x, p.y + r, p.z + z, 1); } return; }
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
export function lay(g, turn, F, C, i = 0, n = 1) {
  const at = g.attributes.position, p = at.array, { free, dark, N, H, thick, hung = 0 } = g.userData, ap = g.attributes.aP?.array, c = cos(turn), s = sin(turn), row = 3 * (N + 1), top = row * (H + 1), G = Float32Array.from(F); p.set(free);
  for (let q = 0; q < top; q += 3) { const x = c * p[q] + s * p[q + 2], z = c * p[q + 2] - s * p[q], up = get(C, x, z), y = -sag(-sag(p[q + 1], up - .02 - (n - 1 - i) * .02, .06), -(q < hung * row ? -9 : get(F, x, z) + .022 + thick), .03); p[q + 1] = y; drop(G, x, y, z, 1); if (ap) ap[q / 3 * 4 + 2] = dark[q / 3] * mix(.42, 1, smooth(0, .42, up - y)); } // where a bloom lies on it, it is in its shade
  for (let q = 0; q < row; q += 3) for (const [k, to] of [[1, H], [2, H], [3, H], [4, H - 1]]) { const o = row * (H + k) + q, t = row * to + q; if (o >= p.length) continue; p[o] = p[t]; p[o + 1] = p[t + 1] - (k > 1 ? thick : 0); p[o + 2] = p[t + 2]; }
  at.needsUpdate = true; if (ap) g.attributes.aP.needsUpdate = true; g.computeVertexNormals(); const nn = g.attributes.normal.array; for (let j = 0; j * row < nn.length; j++) for (let k = 0; k < 3; k++) { const a = j * row + k, b = a + row - 3; nn[a] = nn[b] = (nn[a] + nn[b]) / 2; } return G;
}

// the edge has a thickness: four rows more go round it and back underneath, each corner twice, so that it stays a sharp one
const grid = (N, H, at, thick) => { const pos = [], ap = [], uv = [], idx = [], J = H + (thick ? 4 : 0); for (let j = 0; j <= J; j++) for (let i = 0; i <= N; i++) { const [x, y, z, u, v, ao] = at(i, j > H + 3 ? H - 1 : min(j, H), j > H + 1); pos.push(x, y, z); uv.push(u, v); ap.push(v, j > H + 2 ? 0 : 1, ao, .5); } for (let j = 0; j < J; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; (i + j) % 2 ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(ap, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.userData = { free: pos, dark: ap.filter((_, i) => i % 4 === 2), N, H, thick }; return g; };
const saw = x => abs(((x % 1) + 1) % 1 - .5) * 2, over = v => v.square ? a => Math.pow(Math.pow(abs(cos(a)), v.square) + Math.pow(abs(sin(a)), v.square), -1 / v.square) : () => 1;
// A sheet in a vessel: it stands up inside the wall, folds over the rim and lies open round it as a wide collar. inner: where it begins, of the opening; outer: how far it goes out
export function collar(v, S, R, i, wide) {
  const k = [...Array(6)].map(() => R() * 6.28), ridge = x => 1 - abs(sin(x)), fold = x => .5 + .5 * cos(2 * x), sq = over(v), dIn = v.deep ?? 1, dOut = v.deep ? .74 : 1, inner = v.rim * (v.deep ? .73 - i * .04 : .8), outer = wide - i * .14, y = v.h + .03 + i * .05, high = S.rise + i * .16, soft = 1 - S.stiff, down = v.deep ? .95 : .5; // the bag is open and tall: the paper lines it deeper, or its printed inside shows between the stems
  const g = grid(300, 20, (n, j) => {
    const a = (n / 300 * 2 + 1) * PI, t = j / 20, wave = .05 * sin(a * 3 + k[2]) * t; let q, pleat, cr;
    if (soft > .5) { q = t * (1 + .15 * Math.pow(cos(a * 3.5 + k[0]), 4) + .05 * cos(a * 5.5 + k[2]) ** 2); pleat = (.055 * (fold(a * 7.5 + k[3] + t * .8) - .5) + .03 * (fold(a * 13 + k[4] - t * 1.4) - .5)) * (.35 + t); cr = .028 * (ridge(a * 19 + t * 9 + k[5]) - .5 + ridge(a * 11 - t * 13 + k[1]) - .5); }
    else { const b = a + k[0] + i * .78; /* a square sheet: four corners, straight sides between them, and folds that run out from the rim, sharp there and open at the edge */ q = t * (.9 + .26 * ((1 / max(abs(cos(b)), abs(sin(b))) - 1) / .414) ** 1.4); const f = saw((a * 9 + .9 * sin(a * 2 + k[3])) / 2 / PI) - .5, h = saw((a * 14 + 1.3 * sin(a * 3 + k[4])) / 2 / PI) - .5; pleat = (.15 * f + .08 * h) * mix(1, .6, t) * smooth(-.1, .25, t); cr = soft * .05 * (ridge(a * 8 + t * 5 + k[5]) - .5 + ridge(a * 5 - t * 7 + k[1]) - .5); }
    const o = Math.pow(q, 1.15), r = pleat * .7 + cr, up = -down + down * smooth(0, .28, t) + high * q * q + pleat * .8 + cr * .6 + wave * (soft > .5 ? 1 : 1.5), e = mix(inner * sq(a), outer, o) + r;
    return [sin(a) * e, y + up, cos(a) * e * mix(dIn, dOut, clamp(o * 1.4)), n / 300, t, mix(.4, 1, smooth(0, .6, t)) * clamp(.9 + pleat * 5 + cr * 9, .3, 1)];
  }, S.thick);
  g.userData.hung = v.deep ? 3 : 0; return g; // these rows hang down inside the wall: the floor, which slopes, would lift them up to the rim
}
// The wrapping: every sheet goes round the stems once and a little further, tied at the waist. How far out it stands depends only on the way round and the height; whatever lies further out in the winding is further out everywhere, so no sheet can cut another or itself
const TURNS = 2 * PI + .85, BACK = a => smooth(-.3, 1, -cos(a)), knot = v => v.tie.y + .09;
// how far out the wrapping stands at a height: open 1 is the full width, less for a few stems; behind the blooms (the side away from the bow) it opens a little more, so that it can stand up behind them
export const slope = (v, a, open = 1) => (v.rim - .262) / (v.h - knot(v)) * open * (1 + .17 * BACK(a)), cone = (v, y, k) => .262 + k * clamp(y - knot(v), 0, v.h - knot(v)) + .42 * max(0, y - v.h);
const corner = b => ((1 / max(abs(cos(b)), abs(sin(b))) - 1) / .414) ** 1.3; // how near a corner of a square sheet is
export function winding(v, S, R, i) {
  const k = [...Array(6)].map((_, q) => 1.7 * q + .6), from = i * 2.5 + .5, N = 360, H = 44, Y = v.tie.y, Y1 = knot(v), soft = 1 - S.stiff, thick = S.thick * 1.4, gap = thick + .008, form = { open: 1 }, tall = v.h * (1 + (S.tall ?? 0)), turn = i * .8 + R() * .3, last = i === S.n - 1;
  const facet = a => abs(sin(a * 2.5 + k[0])) + .6 * (1 - abs(sin(a * 4 + k[1])));
  const line = (a, n) => { const big = facet(a) - .9, small = saw((a * 21 + 1.5 * sin(a * 3 + k[2])) / 2 / PI) - .5, wider = slope(v, a, form.open); return y => { // one line of it from the foot to the edge: a cone of large flat faces with sharp folds between them, gathered in many small ones over the waist, and an open skirt under it
    const over = max(0, y - Y1), wide = cone(v, y, wider), tied = 1 - smooth(.085, .24, Y - y), gather = smooth(0, .12, over) * (1 - smooth(.12, .62, over));
    const crease = soft && soft * .05 * (saw((a * 13 + 20 * y + k[2]) / 2 / PI) + saw((a * 9 - 27 * y + k[3]) / 2 / PI) + saw((a * 31 + 11 * y) / 2 / PI) * .6 - 1.3) * smooth(.1, .5, over);
    return (y > Y ? wide + (wide - .262) * .13 * big + .075 * gather * small + crease : mix(v.wall(y) + .1 * small * smooth(.2, .3, Y - y), .262, tied)) + .006 * small + (i * 1.2 + n / N) * gap * (over ? 1 : .8) + i * (.02 * smooth(.05, .3, over) + .16 * smooth(.25, .75, over)); }; }, skin = (a, y, n) => line(a, n)(y);
  const edge = a => tall * ((last ? 1 : 1.12) + .28 * corner(a / 1.5 + turn) + .16 * BACK(a) + soft * .03 * sin(a * 9)), way = n => from + TURNS * n / N;
  const at = (n, j, under, E = edge(way(n)), col = line(way(n), n)) => { const a = way(n), y = E * j / H, r = col(y) - (under ? thick : 0), over = y - Y1, big = facet(a) / 1.6, small = saw((a * 21 + 1.5 * sin(a * 3 + k[2])) / 2 / PI);
    return [sin(a) * r, y, cos(a) * r, a / 2 / PI, j / H, mix(.5, 1, smooth(0, .6, big)) * mix(mix(.35, 1, small), 1, smooth(.1, .6, abs(over))) * mix(.72, 1, smooth(0, .5, over))]; };
  const g = grid(N, H, at, thick); Object.assign(g.userData, { edge, line, skin, way, at, form }); return g;
}
// The wrapping goes up between the blooms and no higher than they let it: every line of it ends under what hangs over it. outer: the sheet that lies round this one (it has been through here already); above the edge of that, and beside its own end, this one is in its shade
export function hug(g, C, open = 1, outer) {
  const { N, H, way, edge, line, at, form } = g.userData, E = [], p = g.attributes.position.array, ap = g.attributes.aP.array, step = TURNS / N * 1.1, once = Math.round(2 * PI / TURNS * N); form.open = open; const cols = [...Array(N + 1)].map((_, n) => line(way(n), n)); for (let n = 0; n <= N; n++) { const a = way(n); let top = edge(a); const over = y => { const r = cols[n](y); return y > get(C, sin(a) * r, cos(a) * r) - .05; }; for (let y = .9; y < top; y += .06) if (over(y)) { top = y; for (const d of [.04, .02]) if (over(y - d)) { top = y - d; break; } } E.push(edge(a) - top); }
  for (let n = 1; n <= N; n++) E[n] = max(E[n], E[n - 1] - step); for (let n = N - 1; n >= 0; n--) E[n] = max(E[n], E[n + 1] - step); // how much of it is cut off, in one long curve: a sheet is not torn round every petal, and the inner one, seen edge on, least of all
  const w = outer ? 2 : 1;  const near = (F, w, f) => F.map((_, n) => { let s = f ? 0 : -9; for (let k = -w; k <= w; k++) { const e = F[clamp(n + k, 0, N)]; s = f ? s + e / (2 * w + 1) : max(s, e); } return s; }); near(near(near(E, 8 * w), 5 * w, 1), 5 * w, 1).forEach((e, n) => { E[n] = edge(way(n)) - e; }); g.userData.E = E;
  const round = n => { if (!outer) return -1; const o = outer.userData, m = Math.round(((way(n) - o.way(0)) / 2 / PI % 1 + 1) % 1 * once); return max(o.E[m], o.E[m + once] ?? -1); }, shade = (n, y) => { const top = max(round(n), E[n + once] ?? -1), past = (n + once - N) * TURNS / N; return (top > 0 && y > top ? mix(.4, 1, smooth(0, .3, y - top)) : 1) * (past > 0 && y < E[N] ? mix(.55, 1, smooth(0, .22, past)) : 1); };
  for (let q = 0, j = 0; q < p.length; j++) for (let n = 0; n <= N; n++, q += 3) { const w = at(n, j > H + 3 ? H - 1 : min(j, H), j > H + 1, E[n], cols[n]); p[q] = w[0]; p[q + 1] = w[1]; p[q + 2] = w[2]; ap[q / 3 * 4 + 2] = w[5] * shade(n, w[1]) * (j > H ? .6 : 1); }
  g.attributes.position.needsUpdate = g.attributes.aP.needsUpdate = true; g.computeVertexNormals();
}
// all the sheets of one paper for one vessel, from below upwards (or from the inside out)
export function* sheets(v, name, wide, R = rng(name.length * 31 + 7)) { const S = SHEETS[name]; for (let i = 0; i < S.n; i++) yield v.tie ? winding(v, S, R, i) : collar(v, S, R, i, wide); }
