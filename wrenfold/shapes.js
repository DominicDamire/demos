// Pure geometry: outlines, slabs with a polished chamfer, lathe work, gears that mesh. Millimetres. No scene, no DOM, so node can test it.
import * as THREE from './vendor/three.module.min.js';

export const TAU = Math.PI * 2;
const { sin, cos, min, max, hypot, abs, floor, sqrt } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a * (1 - t) + b * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- outlines from distance fields: inside is negative
export const disc = (cx, cy, r) => (x, y) => hypot(x - cx, y - cy) - r;
export const bar = (ax, ay, bx, by, r) => (x, y) => { const ux = bx - ax, uy = by - ay, t = clamp(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy)); return hypot(x - ax - t * ux, y - ay - t * uy) - r; };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; };
export const join = (k, ...f) => (x, y) => f.map(g => g(x, y)).reduce((a, b) => smin(a, b, k));
export const cut = (k, f, ...g) => (x, y) => g.reduce((d, h) => -smin(-d, h(x, y), k), f(x, y));
export const both = (k, f, g) => (x, y) => -smin(-f(x, y), -g(x, y), k);

// Marching squares over [-R, R]. Loops run with the material on their left: outsides anticlockwise, holes clockwise. The biggest comes first.
// These fields never change faster than the distance does (`far`), so a block whose middle lies far from the edge holds no edge and gets one value. A picture of a letter is not such a field
export function outline(f, R, step = 0.12, far = true) {
  const n = Math.ceil(2 * R / step) + 1, at = i => -R + i * step, v = new Float64Array(n * n), next = new Map(), pt = new Map();
  const B = 8, blocks = Math.ceil(n / B), busy = new Uint8Array(blocks * blocks);
  for (let J = 0; J < n; J += B) for (let I = 0; I < n; I += B) {
    const d = far ? f(at(I + B / 2), at(J + B / 2)) : 0, near = !(abs(d) > (B / 2 + 1) * 1.5 * step); if (near) busy[J / B * blocks + I / B] = 1;
    for (let j = J; j < min(n, J + B); j++) for (let i = I; i < min(n, I + B); i++) v[j * n + i] = near ? f(at(i), at(j)) || 1e-9 : d;
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    if (!busy[(j >> 3) * blocks + (i >> 3)]) { i |= B - 1; continue; } // the edge keeps clear of the next block too
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], d = c.map(([a, b]) => v[b * n + a]);
    if (d.every(x => x < 0) || d.every(x => x > 0)) continue;
    const id = [(j * n + i) * 2, (j * n + i + 1) * 2 + 1, ((j + 1) * n + i) * 2, (j * n + i) * 2 + 1];
    for (let k = 0; k < 4; k++) {
      const m = (k + 1) % 4; if ((d[k] < 0) === (d[m] < 0)) continue;
      const t = d[k] / (d[k] - d[m]); pt.set(id[k], [mix(at(c[k][0]), at(c[m][0]), t), mix(at(c[k][1]), at(c[m][1]), t)]);
      if (d[k] < 0) { let e = k; do e = (e + 3) % 4; while (!(d[e] > 0 && d[(e + 1) % 4] < 0)); next.set(id[k], id[e]); }
    }
  }
  const loops = [];
  while (next.size) {
    const [start] = next.keys(), loop = []; let e = start;
    while (next.has(e)) { const p = pt.get(e), q = loop.at(-1); if (!q || hypot(p[0] - q[0], p[1] - q[1]) > step * 0.4) loop.push(p); const to = next.get(e); next.delete(e); e = to; }
    if (loop.length > 6) loops.push(loop);
  }
  return loops.sort((a, b) => area(b) - area(a));
}
export const area = l => l.reduce((s, [x, y], i) => { const [u, w] = l[(i + 1) % l.length]; return s + x * w - u * y; }, 0) / 2;
export const ring = (r, n = 128, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => [cx + r * cos(i / n * TAU), cy + r * sin(i / n * TAU)]);

const bag = () => ({ p: [], n: [] });
const quad = (g, a, b, c, d, na, nb, nc, nd) => { g.p.push(...a, ...b, ...c, ...a, ...c, ...d); g.n.push(...na, ...nb, ...nc, ...na, ...nc, ...nd); };
const geo = (...bags) => {
  const g = new THREE.BufferGeometry(), size = bags.reduce((s, b) => s + b.p.length, 0), p = new Float32Array(size), n = new Float32Array(size); let at = 0;
  bags.forEach((b, i) => { g.addGroup(at / 3, b.p.length / 3, i); p.set(b.p, at); n.set(b.n, at); at += b.p.length; });
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return g;
};

// A plate with an outline and holes, z0..z1, every edge chamfered by b. Group 0 is the flat faces, group 1 the chamfers and walls.
export function slab(loops, z0, z1, b = 0.1, crease = 0.8) {
  loops = loops.filter((l, i) => !i || area(l) < 0 || loops.length < 2 || l.hole).map((l, i) => (area(l) > 0) === (i === 0) ? l : [...l].reverse());
  const face = bag(), edge = bag(), inset = [], plain = loops.map(l => l.map(p => new THREE.Vector2(...p))); // cut into triangles before the edge is drawn in: where points lie close, the drawn-in outline may cross itself
  for (const l of loops) {
    const n = l.length, N = l.map((p, i) => { const q = l[(i + 1) % n], d = hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / d, (p[0] - q[0]) / d]; });
    const V = l.map((p, i) => {
      const a = N[(i + n - 1) % n], c = N[i], dot = max(-0.3, a[0] * c[0] + a[1] * c[1]), m = [(a[0] + c[0]) / (1 + dot), (a[1] + c[1]) / (1 + dot)], s = dot > crease, L = hypot(...m) || 1;
      return { p, q: [p[0] - m[0] * b, p[1] - m[1] * b], before: s ? [m[0] / L, m[1] / L] : a, after: s ? [m[0] / L, m[1] / L] : c };
    });
    inset.push(V.map(v => new THREE.Vector2(...v.q)));
    const r = Math.SQRT1_2;
    V.forEach((v, i) => {
      const w = V[(i + 1) % n], a = v.after, c = w.before;
      quad(edge, [...v.p, z0 + b], [...w.p, z0 + b], [...w.p, z1 - b], [...v.p, z1 - b], [...a, 0], [...c, 0], [...c, 0], [...a, 0]);
      const u = x => [x[0] * r, x[1] * r, r], d = x => [x[0] * r, x[1] * r, -r];
      quad(edge, [...v.p, z1 - b], [...w.p, z1 - b], [...w.q, z1], [...v.q, z1], u(a), u(c), u(c), u(a));
      quad(edge, [...v.q, z0], [...w.q, z0], [...w.p, z0 + b], [...v.p, z0 + b], d(a), d(c), d(c), d(a));
    });
  }
  const all = inset.flat();
  for (const t of THREE.ShapeUtils.triangulateShape(plain[0], plain.slice(1))) {
    let [A, B, C] = t.map(i => all[i]); if ((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y) < 0) [B, C] = [C, B];
    face.p.push(A.x, A.y, z1, B.x, B.y, z1, C.x, C.y, z1, A.x, A.y, z0, C.x, C.y, z0, B.x, B.y, z0); face.n.push(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1);
  }
  return geo(face, edge);
}

// Lathe work around z: the profile is [r, z], anticlockwise with r to the right, so the metal is on its left
export function turned(prof, seg = 128, crease = 0.86) {
  const g = bag(), n = prof.length - 1, N = Array.from({ length: n }, (_, i) => { const a = prof[i], b = prof[i + 1], d = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / d, (a[0] - b[0]) / d]; });
  const blend = (a, b) => { if (!a || !b || a[0] * b[0] + a[1] * b[1] < crease) return null; const m = [a[0] + b[0], a[1] + b[1]], l = hypot(...m); return [m[0] / l, m[1] / l]; };
  for (let i = 0; i < n; i++) {
    const [r0, z0] = prof[i], [r1, z1] = prof[i + 1], a = blend(N[i - 1], N[i]) || N[i], b = blend(N[i], N[i + 1]) || N[i];
    for (let k = 0; k < seg; k++) {
      const c = cos(k / seg * TAU), s = sin(k / seg * TAU), C = cos((k + 1) / seg * TAU), S = sin((k + 1) / seg * TAU);
      quad(g, [r0 * c, r0 * s, z0], [r0 * C, r0 * S, z0], [r1 * C, r1 * S, z1], [r1 * c, r1 * s, z1], [a[0] * c, a[0] * s, a[1]], [a[0] * C, a[0] * S, a[1]], [b[0] * C, b[0] * S, b[1]], [b[0] * c, b[0] * s, b[1]]);
    }
  }
  return geo(g);
}

// ---- cases that are not round. A loop here is a list of [x, y, normal x, normal y]: flats stay flat and corners stay round, because nothing has to guess the normal from its neighbours
const wayOut = (u, v) => { const l = hypot(v[0] - u[0], v[1] - u[1]); return [(v[1] - u[1]) / l, (u[0] - v[0]) / l]; };
export const shrink = (pts, o) => pts.map((p, i) => { const n = pts.length, A = wayOut(pts[(i + n - 1) % n], p), B = wayOut(p, pts[(i + 1) % n]), k = 1 + A[0] * B[0] + A[1] * B[1]; return [p[0] - (A[0] + B[0]) / k * o, p[1] - (A[1] + B[1]) / k * o]; }); // every side of a polygon moved in by o
// an anticlockwise polygon as a loop, its corners rounded to r
export const poly = (pts, r = 0.3, k = 4) => pts.flatMap((B, i) => {
  const n = pts.length, a = wayOut(pts[(i + n - 1) % n], B), b = wayOut(B, pts[(i + 1) % n]), turn = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]), s = Math.sign(turn), m = 1 + a[0] * b[0] + a[1] * b[1], c = [B[0] - s * r * (a[0] + b[0]) / m, B[1] - s * r * (a[1] + b[1]) / m], a0 = Math.atan2(a[1], a[0]);
  return Array.from({ length: k + 1 }, (_, j) => { const t = a0 + turn * j / k, x = cos(t), y = sin(t); return [c[0] + s * r * x, c[1] + s * r * y, x, y]; });
});
export const off = (loop, o) => loop.map(([x, y, a, b]) => [x + a * o, y + b * o, a, b]);
export const flat = loop => loop.map(([x, y]) => [x, y]);
// the edge of a field as such a loop: every point is pulled onto the edge and asks the field for its normal
export const trace = (f, R, step = 0.3) => outline(f, R, step)[0].map(([x, y]) => {
  const e = 1e-3; let a = 1, b = 0; for (let i = 0; i < 4; i++) { a = (f(x + e, y) - f(x - e, y)) / 2 / e; b = (f(x, y + e) - f(x, y - e)) / 2 / e; const d = f(x, y) / (a * a + b * b); x -= a * d; y -= b * d; } const l = hypot(a, b); return [x, y, a / l, b / l];
});
// like `turned`, with any loops in place of circles: rings of [loop, z], all with the same number of points
export function skin(rings, crease = 0.86) {
  const g = bag(), K = rings[0][0].length, n = rings.length - 1, slope = (i, k) => { if (i < 0 || i >= n) return null; const [A, z] = rings[i], [B, w] = rings[i + 1], p = A[k], q = B[k], d = (q[0] - p[0]) * p[2] + (q[1] - p[1]) * p[3], l = hypot(d, w - z) || 1; return [(w - z) / l, -d / l]; };
  const blend = (a, b) => { if (!a || !b || a[0] * b[0] + a[1] * b[1] < crease) return null; const m = [a[0] + b[0], a[1] + b[1]], l = hypot(...m); return [m[0] / l, m[1] / l]; };
  for (let i = 0; i < n; i++) { const [A, z] = rings[i], [B, w] = rings[i + 1], N = A.map((h, k) => { const s = slope(i, k), a = blend(slope(i - 1, k), s) || s, b = blend(s, slope(i + 1, k)) || s; return [[h[2] * a[0], h[3] * a[0], a[1]], [h[2] * b[0], h[3] * b[0], b[1]]]; });
    for (let k = 0; k < K; k++) { const m = (k + 1) % K; quad(g, [A[k][0], A[k][1], z], [A[m][0], A[m][1], z], [B[m][0], B[m][1], w], [B[k][0], B[k][1], w], N[k][0], N[m][0], N[m][1], N[k][1]); } }
  return geo(g);
}
// a link of a bracelet, t thick, z up: its polished bevel reaches `wide` in at the outer sides and `ends` everywhere else, and comes down by `drop`. Groups: 0 brushed, 1 polished, 2 dark.
// The broad face is flat, but its normals lean out by `bow` a millimetre, so light rolls over it as over real, slightly bowed steel. screw: in both sides the one that holds it, two half heads over a dark hole
export function link(pts, t, { wide = 0.75, ends = 0.3, drop = 0.55, bow = [0.006, 0.13], screw = false } = {}) {
  const L = poly(pts, 0.2, 2), out = max(...pts.map(p => p[0])), z = t / 2, face = bag(), dark = bag(), move = (w, e) => L.map(([x, y, a, b]) => [x - a * (abs(x) > out - 0.5 ? w : e), y - b * e, a, b]), top = move(wide, ends), low = move(0.15, 0.15), take = g => ({ p: g.attributes.position.array, n: g.attributes.normal.array });
  for (const [l, s] of [[top, 1], [low, -1]]) for (const q of THREE.ShapeUtils.triangulateShape(flat(l).map(p => new THREE.Vector2(...p)), [])) { const [A, B, C] = q.map(i => l[i]), turn = ((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1])) * s > 0; for (const p of turn ? [A, B, C] : [A, C, B]) { const n = [p[0] * bow[0], p[1] * bow[1], s], k = hypot(...n); face.p.push(p[0], p[1], s * z); face.n.push(...n.map(v => v / k)); } }
  const shine = [take(skin([[low, -z], [L, 0.15 - z], [L, z - drop], [top, z]]))];
  if (screw) for (const s of [1, -1]) { const at = (g, turn, o) => { const { p, n } = take(g.rotateZ(turn).rotateY(s * TAU / 4).translate(s * out, 0, -0.2)); o.p.push(...p); o.n.push(...n); }, head = bag(), half = Array.from({ length: 13 }, (_, i) => { const a = mix(0.18, TAU / 2 - 0.18, i / 12); return [0.62 * cos(a), 0.62 * sin(a)]; }); at(turned([[0.72, 0.012], [0, 0.012]], 24), 0, dark); for (const k of [0, TAU / 2]) at(slab([half], 0, 0.09, 0.04), 0.5 + k, head); shine.push(head); }
  return geo(face, { p: shine.flatMap(b => [...b.p]), n: shine.flatMap(b => [...b.n]) }, ...(screw ? [dark] : []));
}
const spline = (l, n) => { const c = new THREE.CatmullRomCurve3(l.map(([y, z]) => new THREE.Vector3(y, z, 0)), false, 'centripetal'); return Array.from({ length: n + 1 }, (_, i) => { const p = c.getPoint(i / n), t = c.getTangent(i / n); return { p: [p.x, p.y], n: [-t.y, t.x] }; }); };
// a shoulder that sweeps from the case down into a bracelet, half(y) wide to each side. Groups: 0 brushed, 1 polished
export function hood({ top, low, half }, c = 0.9, n = 28) {
  const L = spline(low, n), satin = bag(), shine = bag(), r = Math.SQRT1_2;
  const S = spline(top, n).map(({ p, n: q }, i) => { const x = half(p[0]), C = [p[0] - q[0] * c, p[1] - q[1] * c], u = L[i], v = half(u.p[0]); return { P: [[-x + c, ...p], [x - c, ...p], [x, ...C], [v, ...u.p], [-v, ...u.p], [-x, ...C]], N: [[0, ...q], [r, q[0] * r, q[1] * r], [1, 0, 0], [0, -u.n[0], -u.n[1]], [-1, 0, 0], [-r, q[0] * r, q[1] * r]] }; });
  for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) { const a = S[i], b = S[i + 1], m = (k + 1) % 6; quad(k === 1 || k === 5 ? shine : satin, a.P[k], a.P[m], b.P[m], b.P[k], a.N[k], a.N[k], b.N[k], b.N[k]); }
  const e = S[n].P, w = [0, 1, 0]; for (const q of [[0, 1, 2, 5], [5, 2, 3, 4]]) quad(satin, ...q.map(i => e[i]), w, w, w, w);
  return geo(satin, shine);
}

// A hand or a marker: a long roof with a ridge, its half widths given along y
export function blade(prof, z, h, wall = 0.08) {
  const p = [], tri = (...v) => v.forEach(q => p.push(...q)), top = z + wall, wide = Math.max(...prof.map(q => q[1])); // the ridge follows the width, which keeps every facet flat
  for (let i = 0; i < prof.length - 1; i++) {
    const [y, w] = prof[i], [Y, W] = prof[i + 1], a = h * w / wide, b = h * W / wide;
    for (const s of [1, -1]) {
      const q = [[s * w, y, top], [s * W, Y, top], [0, Y, top + b], [0, y, top + a]], u = [[s * w, y, z], [s * W, Y, z], q[1], q[0]];
      for (const f of [q, u]) s > 0 ? tri(f[0], f[1], f[2], f[0], f[2], f[3]) : tri(f[0], f[2], f[1], f[0], f[3], f[2]);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}

// ---- gears: a tooth is centred on angle 0. m is the module, the pitch radius is m * N / 2
const FLANK = [[0.33, -1.2], [0.285, -1.08], [0.24, 0], [0.222, 0.2], [0.17, 0.55], [0.125, 0.76], [0.07, 0.91]], TOOTH = [...FLANK.map(([f, h]) => [-f, h]), [0, 0.96], ...FLANK.reverse()]; // round at the tip, with a fillet at the root
export const teeth = (N, m) => Array.from({ length: N }, (_, i) => TOOTH.map(([f, h]) => { const a = (i + f) / N * TAU, r = m * N / 2 + h * m; return [r * cos(a), r * sin(a)]; })).flat();
// the crossings: n windows between hub and rim, with straight arms w wide
export const windows = (n, hub, rim, w, turn = 0) => Array.from({ length: n }, (_, i) => {
  const a0 = turn + i / n * TAU, a1 = a0 + TAU / n, arc = (r, from, to, k) => Array.from({ length: k + 1 }, (_, j) => { const a = mix(from, to, j / k); return [r * cos(a), r * sin(a)]; });
  const o = r => Math.asin(w / 2 / r), l = [...arc(rim, a0 + o(rim), a1 - o(rim), 24), ...arc(hub, a1 - o(hub), a0 + o(hub), 8)]; l.hole = true; return l;
});
// fifteen club teeth. The wheel turns clockwise seen from the bridges: the tip leads and the front is undercut, so only the tip touches a stone
const TIP = 0.985, HEEL = 1.02;
export const escape = (R, N = 15) => Array.from({ length: N }, (_, i) => [[0, 0.755], [0.18, 0.755], [0.285, 0.775], [0, TIP], [0.1, HEEL], [0.15, 1.005], [0.29, 0.93], [0.48, 0.835], [0.76, 0.757]].map(([f, r]) => { const a = (i + f) / N * TAU; return [R * r * cos(a), R * r * sin(a)]; })).flat();

// ---- the movement, seen from the bridges: x to the right, y towards twelve. Real numbers: 18,000 beats an hour, 48 hours of going.
export const TRAIN = {
  barrel: { at: [1.3, 7.3], N: 80 }, centre: { at: [0, 0], N: 80, leaves: 10 }, third: { at: [-4.33, -3.93], N: 75, leaves: 10 },
  fourth: { at: [0, -6.2], N: 80, leaves: 10 }, escape: { at: [4.33, -5.44], N: 15, leaves: 8 }, fork: { at: [6.52, -4.16] }, balance: { at: [9.2, -2.6] },
};
const ORDER = ['barrel', 'centre', 'third', 'fourth', 'escape'];
const gap = (a, b) => hypot(b[0] - a[0], b[1] - a[1]), toward = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
// how far a wheel of M teeth sits round, so that it takes the teeth of a wheel of N at angle `turn` into its gaps
const seat = (a, N, b, M, turn = 0) => { const d = toward(a, b), ph = N * (d - turn) / TAU; return d + Math.PI - TAU / M * (0.5 - (ph - floor(ph))); };
// each wheel drives the next pinion: the module comes from the distance, the turn from the counts
export const MESH = ORDER.slice(1).map((to, i) => {
  const from = ORDER[i], A = TRAIN[from], B = TRAIN[to], m = 2 * gap(A.at, B.at) / (A.N + B.leaves);
  return { from, to, m, ratio: -A.N / B.leaves, leaf: seat(A.at, A.N, B.at, B.leaves) }; // leaf: how far the pinion sits round on its arbor, so a leaf meets a gap
});
// angle of every arbor when the fourth wheel (the one with the seconds hand) stands at a
export const angles = a => { const fourth = a, third = fourth / MESH[2].ratio, centre = third / MESH[1].ratio; return { fourth, third, centre, barrel: centre / MESH[0].ratio, escape: fourth * MESH[3].ratio }; };

// ---- winding: the stem turns the sliding pinion on its square, that turns the winding pinion (with the crown pulled out it slides over to the setting wheel instead), the pinion the cogs under the second crown wheel, then first crown wheel, ratchet wheel, spring
export const WINDING = (() => {
  const m = 0.166, at = TRAIN.barrel.at, a1 = [-4.6, 4.55], a2 = [a1[0] - sqrt((30 * m) ** 2 - a1[1] ** 2), 0], t1 = seat(at, 48, a1, 30), t2 = seat(a1, 30, a2, 30, t1);
  const N = 25, cogs = { r: 2.16, z: 2.9 }, stem = { z: 1.1, r: 0.5, from: -6.65, to: -15.6 }, pr = cogs.z - stem.z, ph = (Math.PI - t2) / TAU * 30, off = (Math.round(ph) - ph) * TAU / 30, slide = { N: 13, m: 0.146, from: -8.48, to: -7.74 }; // off: from the line of the stem to the nearest cog
  const pivot = [6.2, 11.8], g = 1.5 / 48 * TAU, on = r => [at[0] + r * cos(g), at[1] + r * sin(g)], nose = on(3.99), [n, e] = [nose, on(4.6)].map(q => q.map((v, i) => v - pivot[i])); // e: the elbow, where the click bends down into the teeth
  return { m, ratchet: { at, N: 48, turn: 0 }, first: { at: a1, N: 30, turn: t1 }, second: { at: a2, N: 30, turn: t2 }, cogs, stem, slide, setting: { at: [-6.55, 0], N: 14 }, pinion: { x: a2[0] - cogs.r, N, m: 2 * pr / N, turn: Math.PI + cogs.r * off / pr + TAU / N / 2 },
    click: { at: pivot, nose, r: 0.09, shape: join(0.25, disc(0, 0, 0.75), bar(0, 0, ...e, 0.25), bar(...e, ...n, 0.09)) } };
})();

// ---- motion work under the dial, seen from the dial: the cannon pinion on the centre arbor carries the minute hand, the hour wheel turns once in twelve
export const MOTION = (() => {
  // the minute wheel stands on the crown's side, where the setting wheel can reach it
  const d = 4.4, m1 = d / 24, set = { at: [6.55, 0], N: 12 }, c = set.at[0], far = (36 + set.N) * m1 / 2, t = Math.acos((d * d + c * c - far * far) / (2 * d * c)), at = [d * cos(t), d * sin(t)];
  return { at, m1, m2: d / 25, set: { ...set, turn: seat(at, 36, set.at, set.N, seat([0, 0], 12, at, 36)) }, cannon: { N: 12 }, minute: { N: 36, leaves: 10, turn: seat([0, 0], 12, at, 36) }, hour: { N: 40, turn: seat(at, 10, [0, 0], 40) } };
})();
export const motion = cannon => { const minute = -cannon * MOTION.cannon.N / MOTION.minute.N; return { cannon, minute, hour: -minute * MOTION.minute.leaves / MOTION.hour.N }; };

// ---- the escapement. A Swiss lever: the stones stand where the lines from the lever's axle touch the wheel, sixty degrees apart
export const CLUB = 2.2, SWING = 2.3; // radius of the escape wheel; how far the balance swings, radians. ponytail: a real one swings wider, but at 60 pictures a second that only flickers
export const PIN = 0.75, PINR = 0.11, ROLLER = 0.55; // the impulse jewel: how far out and how thick; the safety roller
const BANK = 0.1, C = gap(TRAIN.escape.at, TRAIN.fork.at), REACH = gap(TRAIN.fork.at, TRAIN.balance.at);
// each stone, in the lever's own frame (x towards the balance): locking corner, let-off corner, and the two at the back. Entry, then exit
const stone = (side, lock, off, w, long = 0.62, draw = 0.21) => { const u = [cos(TAU / 12), side * sin(TAU / 12)], t = [u[1], -u[0]], at = (r, k) => [u[0] * r + t[0] * k - C, u[1] * r + t[1] * k], b = long * Math.tan(draw); return [at(lock, 0), at(off, w), at(off + long, w + b), at(lock + long, b)]; };
export const FORK = (() => {
  const stones = [stone(1, 2.25, 2.13, 0.25), stone(-1, 2.25, 2.13, 0.25)], back = stones.map(([, , a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
  // the arms hold the stones by their back half. The notch takes the impulse jewel, and the horns stand clear of its path while the lever rests on a banking pin
  const grip = stones.map(([a, b, c, d], i) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = back[i]; return bar(mix(m[0], q[0], 0.72), mix(m[1], q[1], 0.72), ...q, 0.21); }), x = REACH * cos(BANK), y = REACH * sin(BANK);
  const path = s => (u, v) => max(disc(x, -s * y, PIN + PINR + 0.02)(u, v), -s * v), horn = s => bar(2.05, s * 0.12, 2.48, s * 0.4, 0.1);
  const lever = cut(0.02, join(0.12, bar(0, 0, ...back[0], 0.13), bar(0, 0, ...back[1], 0.13), ...grip, bar(0, 0, 2.1, 0, 0.17), disc(0, 0, 0.26), horn(1), horn(-1)), bar(2.31, 0, 3.2, 0, PINR + 0.02), path(1), path(-1));
  const dart = bar(1.95, 0, 2.52, 0, 0.08), roller = cut(0.02, disc(0, 0, ROLLER), disc(0.62, 0, 0.2)); // the guard pin under the notch, and the safety roller with its hollow under the impulse jewel (which lies along x)
  return { dir: toward(TRAIN.escape.at, TRAIN.fork.at), stones, lever, dart, roller, reach: REACH, pins: [1, -1].map(s => [1.5, s * (1.5 * Math.tan(BANK) + 0.17 / cos(BANK) + 0.09)]) };
})();
// The balance's pin carries the lever across as it passes the middle, at every whole beat; the lever lets the wheel go until a tooth meets the other stone.
// Worked out once, tooth against stone, for two beats: that is one tooth.
const EARLY = 0.08, SPAN = 0.3, STEPS = 150, NOTCH = TAU / 30, leverAt = b => { const a = SWING * sin(Math.PI * b); return clamp(Math.atan2(-PIN * sin(a), REACH - PIN * cos(a)), -BANK, BANK); };
const RUN = (() => {
  const wheel = escape(CLUB), cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const hits = (th, f) => { const c = cos(th), s = sin(th), near = wheel.map(([x, y]) => [x * c - y * s, x * s + y * c]), co = cos(f), si = sin(f);
    return FORK.stones.some(q => { const p = q.map(([x, y]) => [x * co - y * si + C, x * si + y * co]); return near.some((a, i) => { const b = near[(i + 1) % near.length]; return a[0] > 1.2 && p.some((d, j) => { const e = p[(j + 1) % 4]; return cross(a, b, d) * cross(a, b, e) < 0 && cross(d, e, a) * cross(d, e, b) < 0; }); }); }); };
  const fine = 0.0006, most = 3.6 * SPAN / STEPS; let th = 0; while (hits(th, leverAt(-0.5))) th -= fine; while (!hits(th - fine, leverAt(-0.5))) th -= fine; // the wheel leans on the stone that holds it
  const out = [], turn = f => { let k = 0; while (hits(th, f) && k++ < 400) th += fine; if (!k) while (k++ < most / fine && !hits(th - fine, f)) th -= fine; };
  for (let b = 0; b < 4; b++) for (let i = 0; i <= STEPS; i++) { turn(leverAt(b - EARLY + i / STEPS * SPAN)); if (b > 1) (out[b - 2] ||= []).push(th); }
  const start = out[1][STEPS] + 2 * NOTCH; return { start, prog: out.map((l, b) => l.map(v => (start - v) / NOTCH)) };
})();
// seventeen: a hole jewel at both ends of six arbors, a cap over both ends of the balance, two pallet stones, one impulse jewel
export const JEWELS = { plate: ['centre', 'third', 'fourth', 'escape', 'fork', 'balance'], bridges: ['centre', 'third', 'fourth', 'escape', 'fork', 'balance'], caps: 2, pallets: FORK.stones.length, impulse: 1 };
// where the club teeth sit against the pinion on the same arbor, in the movement's frame
export const PHASE = RUN.start + FORK.dir;
// step: how many beats' worth the escape wheel has let through, fork: how far the lever leans
export const escapement = beat => { const n = floor(beat + EARLY), i = min(STEPS, (beat + EARLY - n) / SPAN * STEPS), l = RUN.prog[((n % 2) + 2) % 2], k = min(STEPS - 1, floor(i)); return { step: 2 * floor(n / 2) + mix(l[k], l[k + 1], i - k), fork: leverAt(beat) }; };

// how many beats until the escape wheel stands still again
export const untilRest = beat => { const f = beat + EARLY - floor(beat + EARLY); return (f < SPAN ? SPAN : 1 + SPAN) - f; };

// ---- a lug, the one at two o'clock: it sweeps from the case down to the wrist, with a flat top, a chamfer that widens towards the tip, and a drilled flank.
// Groups: 0 brushed (top and flanks), 1 polished (chamfers and underside). BAR: where the spring bar goes through, [y, z]
export const BAR = [20.5, -3.2], flankAt = y => 13.7 - (y - 15) * 0.1375;
export function lug(n = 44) {
  const top = spline([[12.6, -0.62], [16, -0.64], [18.6, -0.98], [20.6, -1.85], [22.05, -3.2], [22.8, -4.8], [23, -6.3]], n), low = spline([[12.6, -5.9], [16.4, -5.9], [18.6, -5.75], [20, -5.8], [21, -6.05], [21.8, -6.4], [22.45, -6.75]], n), satin = bag(), shine = bag(), inner = 10.05;
  const S = top.map(({ p, n: q }, i) => {
    const c = mix(0.3, 0.6, smooth(14, 22, p[0])), e = 0.13, u = low[i], x = flankAt(p[0]), off = k => [p[0] - q[0] * k, p[1] - q[1] * k], C = off(c), F = off(e), v = (x, [y, z]) => [x, y, z], r = Math.SQRT1_2;
    return { E: v(inner + e, p), D: v(x - c, p), C: v(flankAt(C[0]), C), B: v(flankAt(u.p[0]), u.p), A: v(inner, u.p), F: v(inner, F), up: [0, ...q], out: [r, q[0] * r, q[1] * r], in: [-r, q[0] * r, q[1] * r], down: [0, -u.n[0], -u.n[1]] };
  });
  for (let i = 0; i < n; i++) { const a = S[i], b = S[i + 1], side = (g, P, Q, k) => quad(g, a[P], a[Q], b[Q], b[P], a[k], a[k], b[k], b[k]); side(satin, 'E', 'D', 'up'); side(shine, 'D', 'C', 'out'); side(shine, 'B', 'A', 'down'); side(shine, 'F', 'E', 'in'); const w = [-1, 0, 0]; quad(satin, a.A, a.F, b.F, b.A, w, w, w, w); }
  { const e = S[n], w = [0, 0, -1]; quad(shine, e.D, e.C, e.B, e.A, w, w, w, w); quad(shine, e.D, e.A, e.F, e.E, w, w, w, w); }
  // the outer flank, with the hole for the spring bar
  const V = l => l.map(([y, z]) => new THREE.Vector2(y, z)), rim = V([...S.map(s => s.B.slice(1)), ...S.map(s => s.C.slice(1)).reverse()]), hole = V(ring(0.6, 32, ...BAR)).reverse(), all = [...rim, ...hole], l = hypot(1, 0.1375), w = [1 / l, 0.1375 / l, 0];
  for (const t of THREE.ShapeUtils.triangulateShape(rim, [hole])) { let [A, B, C] = t.map(i => all[i]); if ((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y) < 0) [B, C] = [C, B]; for (const q of [A, B, C]) { satin.p.push(flankAt(q.x), q.x, q.y); satin.n.push(...w); } }
  return geo(satin, shine);
}

// the same part for the other side: mirrored, with its triangles still facing outwards
export function mirror(g, sx, sy) {
  g = g.clone(); g.scale(sx, sy, 1); if (sx * sy > 0) return g;
  for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) { const b = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)]; a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2)); a.setXYZ(i + 2, ...b); }
  return g;
}
// letters as solids, cut from the outlines of a font, so they stay sharp however close you look. drop: how far below its middle a capital stands, in parts of the size, when capitals have to sit exactly in the middle
export function caster(font, drop = 0) {
  const E = 256, pen = Object.assign(document.createElement('canvas'), { width: E, height: E }).getContext('2d', { willReadFrequently: true }), made = new Map(); pen.font = font; pen.textAlign = 'center'; pen.textBaseline = drop ? 'alphabetic' : 'middle';
  const cast = (c, size, deep = 0.012 + size * 0.012, bevel = min(0.02, size * 0.006)) => {
    const key = c + size; if (made.has(key)) return made.get(key); pen.clearRect(0, 0, E, E); pen.fillText(c, E / 2, E / 2 + drop * 180); const d = pen.getImageData(0, 0, E, E).data, k = 180 / size, a = (i, j) => i < 0 || j < 0 || i >= E || j >= E ? 0 : d[(j * E + i) * 4 + 3];
    const g = slab(outline((x, y) => { const X = E / 2 + x * k - 0.5, Y = E / 2 - y * k - 0.5, i = floor(X), j = floor(Y), u = X - i, v = Y - j; return 0.5 - mix(mix(a(i, j), a(i + 1, j), u), mix(a(i, j + 1), a(i + 1, j + 1), u), v) / 255; }, size * 0.68, size * (drop ? 0.008 : 0.012), false), 0, deep, bevel); made.set(key, g); return g;
  };
  cast.wide = c => pen.measureText(c).width / 180; return cast;
}
