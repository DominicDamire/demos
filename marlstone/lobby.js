// The lobby at the foot of the tower: its own shell (a hall between the two blades, layouts.mjs says where) and what stands in it. Same kit, same bake as the flats.
// Grids that everything keeps to: 1.5 m panels of glass (the tower's), 1.2 m slabs counted from the middle of the doors on the floor, walnut ribs every 8 cm on the walls, green tiles of 65 x 260 mm behind the desk, all counted from the same axis.
import * as THREE from 'three';
import { FLATS, LOBBY } from './layouts.mjs';
import { cbox, cyl, lathe, tube, rng } from './flat.js';
import { book, chair, rug } from './furnish.js';

const { PI, sin, cos, abs, min, max, hypot, atan2, sqrt, round, floor } = Math, P2 = PI / 2, V = (p) => new THREE.Vector2(...p);
const H = 5.9, MID = 17, BACK = 13, DOOR = 8.8, HEAD = 3.28, TR = 0.05; // clear height, the axis of the doors, the face of the core, the door glass, the head of the doors

// ---- the line of the glass ----
const edge = (pts, x) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; if (x >= min(a[0], b[0]) - 1e-9 && x <= max(a[0], b[0]) + 1e-9 && abs(a[0] - b[0]) > 1e-6) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return BACK; };
const HALL = { lounge: [...LOBBY.lounge, [13.4, BACK]], reception: [[13.4, BACK], [13.4, DOOR], [20.6, DOOR], [20.6, BACK]], lifts: [...LOBBY.lifts, [26, BACK], [20.6, BACK]], post: [...LOBBY.post, [26, BACK]] };
const front = (x) => (x < 13.4 ? edge(LOBBY.lounge, x) : x < 20.6 ? DOOR : x < 26 ? 8.6 : edge(LOBBY.post, x)); // where the hall ends towards the street

// a level sheet of any outline in the light map. `grid`: the point its picture is counted from
export function sheet(k, room, pts, y, mat, up, density = 1, grid = [MID, DOOR], hole) {
  const x = pts.map((p) => p[0]), z = pts.map((p) => p[1]), [x0, x1, z0, z1] = [min(...x), max(...x), min(...z), max(...z)]; k.mat(mat);
  const o = up ? [x0 - grid[0], grid[1] - z1] : [x0 - grid[0], z0 - grid[1]], at = ([a, b]) => new THREE.Vector2(a - x0, up ? z1 - b : b - z0), S = new THREE.Shape(pts.map(at)); if (hole) S.holes.push(new THREE.Path(hole.map(at))); const g = new THREE.ShapeGeometry(S);
  const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) + o[0], U.getY(i) + o[1]);
  g.applyMatrix4(new THREE.Matrix4().makeRotationX(up ? -P2 : P2).setPosition(x0, y, up ? z1 : z0)); k.lm.push({ g, mat, room, w: x1 - x0, h: z1 - z0, density, o });
}
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
// the face of the core, dark, behind the ribs
function wall(k, room, x0, x1, y0, y1) { k.room = room; k.plane(x1 - x0, y1 - y0, 'gap', new THREE.Matrix4().makeRotationY(PI).setPosition(x1, y0, BACK), [], 0.5); }
// long pieces with an open section: prof is a line of points [a, b], the solid on its left; at(a, b, t) says where a point of it lies, t along the length. Few points, so hundreds of them are cheap
export function bars(k, mat, list, len, seg, prof) {
  const pos = [], nor = [], uv = [], idx = [], A = new THREE.Vector3(), B = new THREE.Vector3(), O = new THREE.Vector3();
  for (const { at, u = 0, v = 0, L = len } of list) {
    const n = max(1, round(L / seg)); O.set(...at(0, 0, 0)); let s = u;
    for (let e = 1; e < prof.length; e++) {
      const [p, q] = [prof[e - 1], prof[e]], l = hypot(q[0] - p[0], q[1] - p[1]), base = pos.length / 3; B.set(...at((q[1] - p[1]) / l, (p[0] - q[0]) / l, 0)).sub(O);
      for (let i = 0; i <= n; i++) for (const [c, w] of [[p, 0], [q, l]]) { pos.push(...at(c[0], c[1], i / n * L)); nor.push(B.x, B.y, B.z); uv.push(s + w, v + i / n * L); }
      const P = (i) => new THREE.Vector3(...pos.slice(3 * (base + i), 3 * (base + i) + 3)), a = P(0); A.crossVectors(P(1).sub(a), P(2).sub(a)); const f = A.dot(B) > 0;
      for (let i = 0; i < n; i++) { const c = base + i * 2; idx.push(...(f ? [c, c + 1, c + 2, c + 1, c + 3, c + 2] : [c, c + 2, c + 1, c + 1, c + 2, c + 3])); } s += l;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return k.add(g, mat);
}
// half-round ribs of wood along a line on the floor, the solid on its left, a narrow groove between them
export function ribbed(k, mat, pts, y0, h, pitch = 0.045) {
  const P = [], D = [0]; for (const [i, p] of pts.entries()) if (i) D.push(D[i - 1] + hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])); const L = D.at(-1), N = round(L / pitch), rows = max(2, round(h / 0.24)), r = L / N / 2, R = rng(N);
  const on = (s) => { let i = 1; while (i < D.length - 1 && D[i] < s) i++; const t = (s - D[i - 1]) / (D[i] - D[i - 1]), [a, b] = [pts[i - 1], pts[i]], l = D[i] - D[i - 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[1] - a[1]) / l, (a[0] - b[0]) / l]; };
  for (let i = 0; i < N; i++) { const at = R() * 5, up = R() * 5; for (const f of [0, 0.07, 0.11, 0.19, 0.32, 0.5, 0.68, 0.81, 0.89, 0.93, 1]) { const [x, z, nx, nz] = on(min(L, (i + f) * L / N)), d = f < 0.08 || f > 0.92 ? 0 : r * sqrt(max(0, 1 - ((f - 0.5) / 0.43) ** 2)); P.push([x + nx * d, z + nz * d, at + f * L / N, up]); } }
  const pos = [], uv = [], idx = [], W = P.length; for (let j = 0; j <= rows; j++) for (const [x, z, s, up] of P) { pos.push(x, y0 + h * j / rows, z); uv.push(s, up + h * j / rows); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < W - 1; i++) if (i % 11 < 10) { const a = j * W + i; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return k.add(g, mat);
}
// a board of any outline (clockwise seen from above: x to the right, z towards you), t thick, its edge rounded, its curves smooth and its corners sharp
export function tabletop(k, mat, pts, y0, t, bev = 0.006) {
  const fine = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], n = max(1, round(hypot(q[0] - p[0], q[1] - p[1]) / 0.2)); for (let j = 0; j < n; j++) fine.push([p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n]); });
  const n = fine.length, N = fine.map((p, i) => { const q = fine[(i + 1) % n], l = hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, (p[0] - q[0]) / l]; }); // of the side that starts at i
  const pos = [], nor = [], uv = [], idx = [], rim = [], put = (x, y, z, a, b, c, u, v) => (pos.push(x, y, z), nor.push(a, b, c), uv.push(u, v), pos.length / 3 - 1);
  const ends = fine.map((_, i) => { const a = N[(i + n - 1) % n], b = N[i], c = a[0] * b[0] + a[1] * b[1], m = [(a[0] + b[0]) / (1 + c), (a[1] + b[1]) / (1 + c)], l = hypot(...m); return { m, a: c > 0.85 ? m.map((v) => v / l) : a, b: c > 0.85 ? m.map((v) => v / l) : b }; });
  const PROF = [[bev, t, 1], [0.29 * bev, t - 0.29 * bev, 0.7], [0, t - bev, 0], [0, bev, 0], [0.29 * bev, 0.29 * bev, -0.7], [bev, 0, -1]]; let s = 0;
  const row = (p, m, d, u) => PROF.map(([o, y, w]) => { const h = sqrt(1 - w * w); return put(p[0] - m[0] * o, y0 + y, p[1] - m[1] * o, d[0] * h, w, d[1] * h, u, y - o); }), rows = fine.map((p, i) => { const e = ends[i], b = row(p, e.m, e.b, s), a = e.a === e.b || (e.a[0] === e.b[0] && e.a[1] === e.b[1]) ? b : row(p, e.m, e.a, s), q = fine[(i + 1) % n]; s += hypot(q[0] - p[0], q[1] - p[1]); rim.push([p[0] - e.m[0] * bev, p[1] - e.m[1] * bev]); return { a, b }; });
  for (let i = 0; i < n; i++) { const A = rows[i].b, B = rows[(i + 1) % n].a; for (let r = 0; r < PROF.length - 1; r++) idx.push(A[r], A[r + 1], B[r], B[r], A[r + 1], B[r + 1]); }
  const F = THREE.ShapeUtils.triangulateShape(rim.map(V), []); for (const [y, w] of [[t, 1], [0, -1]]) { const b = pos.length / 3; for (const [x, z] of rim) put(x, y0 + y, z, 0, w, 0, z, x); for (const [a, c, d] of F) idx.push(...(w > 0 ? [b + a, b + d, b + c] : [b + a, b + c, b + d])); }
  const P = (i) => new THREE.Vector3(...pos.slice(3 * i, 3 * i + 3)), M = (i) => new THREE.Vector3(...nor.slice(3 * i, 3 * i + 3)); for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = idx.slice(i, i + 3); if (P(b).sub(P(a)).cross(P(c).sub(P(a))).dot(M(a).add(M(b)).add(M(c))) < 0) [idx[i + 1], idx[i + 2]] = [c, b]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return k.add(g, mat);
}
// the green wall: every tile is a piece of its own, one of the 64 on the sheet (make-stone.py), turned or mirrored, never the same as its neighbours, and leans a hair its own way, so each one mirrors another bit of the hall
function tiles(k, room, x0, y0, cols, rows, z) {
  const R = rng(65), w = 0.065, h = 0.26, pos = [], nor = [], uv = [], idx = [], old = []; k.room = room;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let q; do q = floor(R() * 64); while ([old[r * cols + c - 1], old[(r - 1) * cols + c], old[(r - 1) * cols + c - 1], old[(r - 1) * cols + c + 1], old[r * cols + c - 2]].includes(q)); old.push(q);
    const mx = R() < 0.5, my = R() < 0.5, u0 = (q % 16) * w, v0 = floor(q / 16) * h, tx = (R() + R() - 1) * 0.026, ty = (R() + R() - 1) * 0.018, b = pos.length / 3;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(x0 + (c + i) * w, y0 + (r + j) * h, z); const a = tx + (i - 0.5) * 0.03, d = ty + (j - 0.5) * 0.024, l = hypot(a, d, 1); nor.push(a / l, d / l, -1 / l); uv.push(u0 + (mx ? 1 - i : i) * w, v0 + (my ? 1 - j : j) * h); }
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); k.add(g, 'tile');
}
const turnBox = (g) => { const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getY(i), U.getX(i)); return g; }; // the grain of a wide board runs along it
export const plank = (k, w, h, d, mat, x, y, z, bev = 0.004, seg = 0.25) => k.add(turnBox(cbox(w, h, d, bev, seg)), mat, x, y + h / 2, z);

// ---- curtain wall ----
// one panel of glass between two points; the hall lies to the left of the way from a to b. Slim posts with a deep back, a rail at the head of the doors, a grille in the floor along it
function pane(k, room, a, b, top = H, { low = 0, grille = true, rail = true } = {}) {
  const L = hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
  k.in(room, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, atan2(n[0], n[1]), () => {
    const F = 'frame'; k.glass(-L / 2, low + 0.05, L, top - low - 0.1, -0.07);
    for (const [y, h, d] of [[low, 0.09, 0.13], ...(rail && low < HEAD ? [[HEAD, TR, 0.11]] : []), [top - 0.12, 0.13, 0.13]]) k.b(L - 0.05, h, d, F, 0, y, -0.07, 0.003, 0.4); if (top === H) k.b(L, 0.14, 0.04, 'ceiling', 0, H - 0.005, -0.07, 0.002, 0.8);
    if (grille && !low) { k.b(L + 0.08, 0.002, 0.225, 'dark', 0, 0.0004, 0.0925, 0.0004, 0.4); /* it reaches under the rail: in the first centimetre behind that the shadow map lets the sun through, a toothed line on the stone */ for (let i = 0; i < 8; i++) k.b(L - 0.02, 0.0045, 0.009, F, 0, 0.0016, 0.05 + i * 0.02, 0.0008, 0.5); }
  }, false);
}
function post(k, room, [x, z], ry, y0 = 0, h = H, w = 0.06, d = 0.2) { k.in(room, x, z, ry, () => k.b(w, h, d, 'frame', 0, y0, -0.08, 0.004, 0.35), false); }
function glazing(k, room, pts, last = true) {
  const N = pts.slice(1).map((b, i) => { const a = pts[i], l = hypot(b[0] - a[0], b[1] - a[1]); pane(k, room, a, b); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  pts.forEach((p, i) => { if (i === pts.length - 1 && !last) return; const [m, n] = [N[max(0, i - 1)], N[min(N.length - 1, i)]]; post(k, room, p, atan2(m[0] + n[0], m[1] + n[1])); });
}
// a leaf of a sliding door
function leaf(k, x, z, w, h, { pull: q } = {}) {
  for (const s of [-1, 1]) k.b(0.045, h, 0.05, 'bronze', x + s * (w / 2 - 0.0225), 0.012, z, 0.003, 0.35); for (const [y, t] of [[0.012, 0.09], [h - 0.05, 0.062]]) k.b(w - 0.09, t, 0.048, 'bronze', x, y, z, 0.003, 0.35);
  k.add(new THREE.PlaneGeometry(w - 0.09, h - 0.14), 'glass', x, 0.1 + (h - 0.14) / 2, z);
  if (q) for (const s of [-1, 1]) { k.add(cyl(0.015, 1.1, 14), 'bronze', x + q * (w / 2 - 0.12), 1.35, z + s * 0.07); for (const y of [0.92, 1.78]) k.add(cyl(0.007, 0.05, 8), 'bronze', x + q * (w / 2 - 0.12), y, z + s * 0.045, P2); }
}

function shell(k) {
  // floor, ceiling board and the glass, room by room
  for (const [id, pts] of Object.entries(HALL)) { sheet(k, id, pts, 0, 'floor', true); if (id !== 'reception') sheet(k, id, pts, H, 'ceiling', false, 0.5, [MID, BACK]); }
  glazing(k, 'lounge', LOBBY.lounge); glazing(k, 'lifts', LOBBY.lifts, false); glazing(k, 'post', LOBBY.post);
  k.in('reception', 20.6, 8.72, 0, () => k.b(0.12, H, 0.3, 'frame', 0, 0, -0.04, 0.005, 0.35), false);
  for (const [a, b] of [[13.4, 15.25], [18.75, 20.6]]) pane(k, 'reception', [a, DOOR], [b, DOOR], 5.5);
  for (const [a, b] of [[15.25, MID], [MID, 18.75]]) pane(k, 'reception', [a, DOOR], [b, DOOR], 5.5, { low: HEAD + 0.1, rail: false }); post(k, 'reception', [MID, DOOR], 0, HEAD + 0.1, 5.5 - HEAD - 0.1);
  k.in('reception', MID, DOOR, 0, () => { k.b(7.14, H - 5.46, 0.2, 'frame', 0, 5.46, -0.08, 0.004, 0.5); k.b(7.14, 0.14, 0.1, 'ceiling', 0, H - 0.005, -0.12, 0.002, 0.8); // the beam between the blades is behind this
    for (const s of [-1, 1]) k.b(0.18, HEAD + 0.1, 0.5, 'bronze', s * 1.75, 0, -0.12, 0.006, 0.3); k.b(3.32, 0.2, 0.498, 'bronze', 0, HEAD - 0.1, -0.12, 0.006, 0.3); }, false);
  // corners you could walk into: strips behind the bent glass, and the posts
  for (const [pts, x0, x1] of [[LOBBY.lounge, 2.6, 5], [LOBBY.lounge, 11, 13.4], [LOBBY.post, 29, 31.4]]) for (let i = 0; i < 12; i++) { const a = x0 + (x1 - x0) * i / 12, b = a + (x1 - x0) / 12, z = max(edge(pts, a + 1e-6), edge(pts, b - 1e-6)); k.solids.push([a, pts === LOBBY.post ? 8 : 2, b, z + 0.05]); }
  for (const s of [-1, 1]) k.solids.push([MID + s * 1.75 - 0.93 * (s > 0), 8.35, MID + s * 1.75 + 0.93 * (s < 0), 8.95]); // the parked leaves

  // plain plaster, with one shallow oval over the desk that glows from behind its rim, and a slot along the tiles for the light that falls down them
  const S = 12.66, X = 3.12, oval = (a, y) => Array.from({ length: 96 }, (_, i) => { const t = i / 96 * 2 * PI; return [MID + (3.1 + a) * cos(t), 10.72 + (1.55 + a) * sin(t), y]; }), rim = oval(0);
  sheet(k, 'reception', [[13.4, DOOR], [20.6, DOOR], [20.6, BACK], [MID + X, BACK], [MID + X, S], [MID - X, S], [MID - X, BACK], [13.4, BACK]], H, 'ceiling', false, 0.6, [MID, BACK], rim); sheet(k, 'reception', oval(0.6).map(([x, z]) => [x, min(12.98, max(DOOR + 0.06, z))]), H + 0.28, 'ceiling', false, 0.8, [MID, BACK]);
  { const PROF = [[0, 0, 0, -1], [-0.012, 0.004, -0.7, -0.7], [-0.016, 0.016, -1, 0], [-0.016, 0.144, -1, 0], [-0.012, 0.15, -0.7, 0.7], [0.03, 0.152, 0, 1]], pos = [], nor = [], uv = [], idx = [], n = 96, m = PROF.length; // its rim: a rounded lip, thin on top, the lamps behind it
    for (let i = 0; i < n; i++) { const t = i / n * 2 * PI, e = [cos(t) / 3.1, sin(t) / 1.55], l = hypot(...e); for (const [o, y, a, b] of PROF) { const q = [e[0] / l, e[1] / l]; pos.push(MID + 3.1 * cos(t) + q[0] * o, H + y, 10.72 + 1.55 * sin(t) + q[1] * o); nor.push(q[0] * a, b, q[1] * a); uv.push(4.8 * abs(1 - 2 * i / n), y + o); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = (i + 1) % n * m + j; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); k.room = 'reception'; k.add(g, 'soffit'); }
  k.in('reception', 0, 0, 0, () => { for (const [x, z] of oval(0.1)) { k.lamp(x, H + 0.13, z, 0.42, '#ffdcb0', 0.05); k.lamps.at(-1).bare = 1; } }, false);
  k.in('reception', MID, S, 0, () => { k.b(2 * X, 0.14, 0.02, 'soffit', 0, H - 0.001, -0.009, 0.003, 0.4); k.b(2 * X + 0.1, 0.02, 0.4, 'soffit', 0, H + 0.135, 0.17, 0.002, 0.4); for (const e of [-1, 1]) k.b(0.03, 0.15, 0.4, 'soffit', e * (X + 0.013), H - 0.001, 0.18, 0.002, 0.4); k.b(6.24, 0.02, 0.05, 'glow', 0, H + 0.05, 0.045, 0.004, 0.4); }, false);
  for (let i = -12.5; i <= 12.5; i++) k.in('reception', MID + i * 0.24, 12.78, 0, () => k.lamp(0, H + 0.1, 0, 2.6, '#ffe3c4', 0.02, true), false);
  // small lights in the plaster: a loose grid over the rooms, a closer row that washes the ribs
  const spot = (x, z, p) => { const id = x < 13.4 ? 'lounge' : x < 20.6 ? 'reception' : x < 26 ? 'lifts' : 'post'; k.in(id, x, z, 0, () => { k.add(lathe([[0.034, -0.001], [0.036, -0.004], [0.044, -0.004], [0.047, 0.001]], 24), 'soffit', 0, H, 0); k.add(cyl(0.035, 0.003, 20), 'glow', 0, H - 0.001, 0); k.lamp(0, H - 0.04, 0, p, '#ffe4c4', 0.035, true); }, false); };
  for (let i = -8; i <= 8; i++) for (let j = 0; j < 5; j++) { const x = MID + i * 1.76, z = 11.0 - j * 1.76; if (z > front(x) + 0.7 && x > 3.3 && x < 30.8 && abs(x - MID) > 3.6) spot(x, z, 6); }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) spot(MID + s * (3.92 + i * 1.2), 12.42, 4);

  // the face of the core: walnut ribs 5 cm wide every 8 cm, three cuts of veneer mixed as they come, a dark skirting under them; the tiles in the middle
  const R = rng(5), cuts = {}, FIELD = [[11.08, 13.4], [21.32, 24.92]], who = (x) => (x < 13.4 ? 'lounge' : x < 20.6 ? 'reception' : x < 26 ? 'lifts' : 'post');
  for (const [id, a, b, y] of [['lounge', 2.6, 11.08, 0], ['lounge', 11.08, 13.4, 2.98], ['reception', 13.4, 13.88, 0], ['reception', 20.12, 20.6, 0], ['lifts', 20.6, 21.32, 0], ['lifts', 21.32, 24.92, 2.98], ['lifts', 24.92, 26, 0], ['post', 26, 31.4, 0]]) { wall(k, id, a, b, y, H); if (!y) k.in(id, (a + b) / 2, 12.985, 0, () => k.b(b - a, 0.07, 0.03, 'skirt', 0, 0, 0, 0.002, 0.4), false); }
  for (let j = -180; j < 180; j++) { const x = MID + (j + 0.5) * 0.08; if (x < 2.7 || x > 31.3 || abs(x - MID) < 3.12) continue; const y = FIELD.some(([a, b]) => x > a && x < b) ? 2.98 : x > 4.26 && x < 8.94 ? 2.62 : x > 26.55 && x < 30.15 ? 1.7 : 0.07, id = who(x) + '|rib' + (1 + floor(R() * 3)); (cuts[id] ||= []).push({ L: H + 0.004 - y, u: R() * 5, v: R() * 5, at: (a, b, t) => [x - a, y + t, BACK - b] }); } // none behind the books and the post boxes
  for (const [id, list] of Object.entries(cuts)) { const [room, m] = id.split('|'); k.room = room; bars(k, m, list, H, 0.7, [[0.025, 0], [0.025, 0.037], [0.022, 0.04], [-0.022, 0.04], [-0.025, 0.037], [-0.025, 0]]); }
  tiles(k, 'reception', 13.88, 0.07, 96, 23, BACK - 0.012); k.in('reception', MID, 12.985, 0, () => k.b(6.24, 0.075, 0.05, 'skirt', 0, 0, 0, 0.002, 0.4), false); for (const s of [-1, 1]) k.in('reception', MID + s * 3.116, 12.976, 0, () => k.b(0.012, H, 0.052, 'bronze', 0, 0, 0, 0.002, 0.4), false);

  // round columns where the blades stand on them
  for (const [id, x, z] of LOBBY.columns) k.in(id, x, z, 0, () => { const g = cyl(0.275, H - 0.1, 44, 0.275, true), I = g.index.array; for (let i = 0; i < I.length; i++) if (I[i] % 45 === 44) I[i] -= 44; /* closed all round: no seam in its light */ { const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, 1.728 * abs(((U.getX(i) * 2 + 1) % 2) - 1), U.getY(i) * (H - 0.1)); } /* the plaster in metres, there and back again, so no facet holds a whole picture */ k.add(g, 'column', 0, 0.1 + (H - 0.1) / 2, 0); k.add(cyl(0.268, 0.1, 44), 'skirt', 0, 0.05, 0); k.add(cyl(0.268, 0.05, 44), 'skirt', 0, H - 0.005, 0); });
}

// ---- the glass room of the doors, under the canopy ----
function doors(k) {
  const R = 'doors'; k.room = R; const mat = [15.42, 6.02, 18.58, 8.52];
  sheet(k, R, rect(15.2, 5.6, 18.8, 8.8), -0.001, 'floor', true, 0.6); sheet(k, R, rect(...mat), 0.004, 'mat', true, 1, [0, 0]);
  for (const [w, d, x, z] of [[3.2, 0.02, MID, mat[1]], [3.2, 0.02, MID, mat[3]], [0.02, 2.5, mat[0], 7.27], [0.02, 2.5, mat[2], 7.27]]) k.in(R, x, z, 0, () => k.b(w, 0.006, d, 'bronze', 0, 0, 0, 0.001, 0.4), false);
  sheet(k, R, rect(15.2, 5.75, 18.8, 8.55), HEAD, 'soffit', false, 0.7, [MID, DOOR]); k.in(R, MID, 7.1, 0, () => { for (const s of [-1, 1]) k.b(0.06, 0.24, 2.98, 'bronze', s * 1.83, HEAD - 0.02, 0, 0.004, 0.5); k.b(3.72, 0.24, 0.06, 'bronze', 0, HEAD - 0.02, -1.46, 0.004, 0.5); k.b(3.6, 0.02, 2.9, 'canopy', 0, HEAD + 0.2, 0, 0.002, 1); }, false);
  for (const [a, b] of [[[15.2, DOOR - 0.3], [15.2, 7.2]], [[15.2, 7.2], [15.2, 5.8]], [[18.8, 5.8], [18.8, 7.2]], [[18.8, 7.2], [18.8, DOOR - 0.3]]]) pane(k, R, a, b, HEAD, { grille: false, rail: false });
  for (const s of [-1, 1]) for (const z of [5.8, 7.2]) k.in(R, MID + s * 1.8, z, 0, () => k.b(z < 6 ? 0.14 : 0.06, HEAD, z < 6 ? 0.14 : 0.06, 'bronze', s * 0.07, 0, 0, 0.004, 0.35), false);
  k.in(R, MID, 5.78, 0, () => { for (const [x, q] of [[-1.347, 0], [-0.449, 1], [0.449, -1], [1.347, 0]]) leaf(k, x, q ? 0 : -0.055, 0.9, HEAD - 0.04, { pull: q }); k.b(3.5, 0.012, 0.16, 'bronze', 0, 0, -0.03, 0.002, 0.4); }, false); // shut
  k.in(R, MID, 8.66, 0, () => { for (const s of [-1, 1]) { leaf(k, s * 1.24, -0.03, 0.83, HEAD - 0.12); leaf(k, s * 1.21, 0.03, 0.83, HEAD - 0.12); } k.b(3.3, 0.012, 0.16, 'bronze', 0, 0, 0, 0.002, 0.4); }, false); // open: each has slid over the one beside it
  for (const x of [-0.9, 0.9]) for (const z of [6.6, 7.9]) k.in(R, MID + x, z, 0, () => { k.add(cyl(0.045, 0.012, 24), 'spots', 0, HEAD - 0.004, 0); k.add(cyl(0.034, 0.003, 20), 'glow', 0, HEAD - 0.011, 0); k.lamp(0, HEAD - 0.06, 0, 2, '#ffdcb4', 0.035, true); }, false);
}

// ---- reception ----
function reception(k) {
  const arc = (x, z, r, a, b, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + r * cos(t), z + r * sin(t)]; }), Z = 11.56, A = 15.11, B = 17.54, P = 18.98; // the desk is a long pill, its middle line at Z, its round ends about A and B; the low part ends in another at P
  const pill = (r, o = 0) => [[15.3 - o, Z + r], ...arc(A, Z, r, P2, 1.5 * PI), ...arc(B, Z, r, -P2, P2), [17.36 + o, Z + r], [17.36 + o, 11.5 - o], [15.3 - o, 11.5 - o]]; // open at the back, where the staff sit
  k.in('reception', 0, 0, 0, () => {
    // ribs of walnut from one end of that opening round the front to the other; a dark foot far back with the light before it, a dark top
    ribbed(k, 'deskRib', pill(0.395).slice(0, -2), 0.1, 0.958); tabletop(k, 'skirt', pill(0.26, 0.02), 0, 0.1, 0.003); tabletop(k, 'dark', pill(0.4, -0.004), 0.094, 0.008, 0.002); tabletop(k, 'top', pill(0.445), 1.056, 0.044, 0.008);
    for (const x of [15.29, 17.37]) k.b(0.02, 0.955, 0.47, 'oak', x, 0.1, 11.735, 0.002, 0.25); k.b(2.06, 0.955, 0.02, 'oak', 16.33, 0.1, 11.49, 0.002, 0.25); plank(k, 2.058, 0.035, 0.49, 'oak', 16.33, 0.705, 11.748); // where the staff work
    // the low part: a place to sit down at, open underneath, on a round foot
    tabletop(k, 'top', [[17.6, Z - 0.36], ...arc(P, Z, 0.36, -P2, P2), [17.6, Z + 0.36]], 0.72, 0.04, 0.008); ribbed(k, 'deskRib', arc(P, Z, 0.225, 1.5 * PI, 3.5 * PI, 48), 0.1, 0.622); tabletop(k, 'dark', arc(P, Z, 0.23, 2 * PI, 0, 32).slice(1).reverse(), 0.094, 0.008, 0.002); tabletop(k, 'skirt', arc(P, Z, 0.14, 2 * PI, 0, 32).slice(1).reverse(), 0, 0.1, 0.003);
    k.add(tube(pill(0.3).slice(0, -2).map(([x, z]) => [x, 0.088, z]), 0.005, 96, 5), 'glow');
  });
  { const at = (r) => { const p = pill(r).slice(0, -2), out = []; let s = 0; for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], l = hypot(b[0] - a[0], b[1] - a[1]); for (; s < l; s += 0.14) out.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l]); s -= l; } return out; }; // close together: one even band on the floor, not pools
    for (const [x, z] of [...at(0.33), ...arc(P, Z, 0.185, 0, 2 * PI * 9 / 10, 9)]) k.in('reception', x, z, 0, () => k.lamp(0, 0.055, 0, 0.026, '#ffd2a0', 0.03), false); }
  lanterns(k);
  k.in('reception', 0, 0, 0, () => {
    // the lamp stands at eye height, so its foot is turned in fine steps
    lampOn(k, 17.42, 1.1, 11.33);
    // a tall vase with branches
    k.add(lathe([[0, 0], [0.072, 0], [0.077, 0.004], ...soft([[0.079, 0.01], [0.108, 0.06], [0.121, 0.13], [0.106, 0.23], [0.066, 0.315], [0.046, 0.365], [0.053, 0.4]]), [0.045, 0.4], [0.036, 0.37], [0.03, 0.2], [0, 0.18]], 56), 'vase', 15.05, 1.1, 11.36); branches(k, 15.05, 1.47, 11.36);
    // the screen turns its back to the door, papers and a bowl beside it
    k.at(16.35, 0.74, 11.66, 0, () => { k.b(0.24, 0.008, 0.16, 'metalOut', 0, 0, 0, 0.003); k.b(0.05, 0.3, 0.014, 'metalOut', 0, 0, -0.03, 0.004); k.b(0.6, 0.35, 0.018, 'metalOut', 0, 0.2, -0.01, 0.006); k.b(0.58, 0.33, 0.002, 'screen', 0, 0.21, 0.0005, 0.0005); });
    k.b(0.42, 0.014, 0.13, 'metalOut', 16.35, 0.74, 11.87, 0.004); k.b(0.21, 0.02, 0.297, 'paper', 15.6, 0.74, 11.78, 0.002); book(k, 16.95, 0.74, 11.74, 0.17, 0.24, 0.024, 'bookA', 0.2); book(k, 16.95, 0.764, 11.74, 0.15, 0.21, 0.018, 'bookB', 0.05);
    k.at(18.75, 0.76, 11.5, 0.12, () => { k.b(0.32, 0.01, 0.23, 'bookB', 0, 0, 0, 0.002); k.b(0.3, 0.004, 0.21, 'paper', 0, 0.01, 0, 0.001); });
  }, false);
  chair(k, 'reception', 16.3, 12.42, PI);
  // a bench across from the lifts
  k.in('lifts', 24.3, 9.35, 0, () => { plank(k, 1.8, 0.06, 0.42, 'oak', 0, 0.38, 0, 0.008); for (const s of [-1, 1]) { k.b(0.02, 0.38, 0.36, 'skirt', s * 0.72, 0, 0, 0.002, 0.3); } k.b(1.44, 0.04, 0.02, 'skirt', 0, 0.3, 0, 0.002, 0.3); });
}
// three big paper lanterns over the low end of the desk. Paper over thin hoops: it bellies out a little between them
function lanterns(k) {
  for (const [x, y, z, r] of [[17.45, 3.02, 12.1, 0.36], [18.55, 3.12, 11.75, 0.5], [19.75, 3.6, 11.3, 0.43]]) k.in('reception', x, z, 0, () => {
    const hoops = round(r * 34), a0 = 0.2, prof = []; for (let i = 0; i < hoops; i++) for (const f of [0, 0.25, 0.5, 0.75]) { const t = a0 + (PI - 2 * a0) * (i + f) / hoops, q = r * (1 + 0.02 * sin(f * PI)); prof.push([q * sin(t), -0.93 * q * cos(t)]); } prof.push([r * sin(PI - a0), 0.93 * r * cos(a0)]);
    k.add(lathe([[0, prof[0][1] + 0.012], [prof[0][0], prof[0][1] + 0.012], ...prof, [0, prof.at(-1)[1]]], 64), 'globe', 0, y, 0); k.add(new THREE.TorusGeometry(prof[0][0], 0.004, 8, 40), 'skirt', 0, y + prof[0][1], 0, P2); k.add(cyl(prof[0][0] + 0.003, 0.008, 40), 'skirt', 0, y + prof.at(-1)[1], 0);
    k.add(cyl(0.0035, H + 0.28 - y - 0.93 * r, 8), 'skirt', 0, (H + 0.28 + y + 0.93 * r) / 2, 0); k.add(cyl(0.05, 0.022, 32), 'soffit', 0, H + 0.27, 0); k.lamp(0, y, 0, 20 * r * r, '#ffd2a0', r * 0.6); k.lamps.at(-1).bare = 1; k.lamps.at(-1).inside = r * 1.03; }, false);
}
export const lampOn = (k, x, y, z, power = 1.1) => k.at(x, y, z, 0, () => { k.add(lathe([[0, 0], [0.066, 0], [0.07, 0.004], ...soft([[0.07, 0.012], [0.088, 0.06], [0.096, 0.125], [0.082, 0.19], [0.046, 0.24], [0.019, 0.27], [0.013, 0.31]])], 56), 'lampBase', 0, 0, 0); k.add(cyl(0.013, 0.03, 20), 'bronze', 0, 0.322, 0); k.add(cyl(0.02, 0.012, 28, 0.036), 'bronze', 0, 0.341, 0); /* the socket keeps the bulb off the foot */ k.add(cyl(0.13, 0.21, 56, 0.105, true), 'shade', 0, 0.4, 0); k.add(new THREE.SphereGeometry(0.03, 16, 12), 'glow', 0, 0.38, 0); k.lamp(0, 0.38, 0, power, '#ffc98f', 0.03); });
const soft = (pts, n = 26) => new THREE.SplineCurve(pts.map(V)).getPoints(n).map((p) => [p.x, p.y]); // a turned profile without corners
// one leaf or leaflet: rows of three points along a line that sinks towards its tip, the middle a little lower than the rims
export const green = () => ({ P: [], U: [], I: [] }), UP = new THREE.Vector3(0, 1, 0);
export const planted = (k, { P, U, I }, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); k.add(g, mat); };
function blade({ P, U, I }, o, dir, n, l, w, rows, droop, fold) {
  const side = new THREE.Vector3().crossVectors(dir, n).normalize(), q = new THREE.Vector3(), put = (t, a, b) => { q.copy(o).addScaledVector(dir, l * t).addScaledVector(UP, -droop * l * t * t).addScaledVector(side, a).addScaledVector(n, b); P.push(q.x, q.y, q.z); U.push(a, l * t); }, base = P.length / 3;
  for (const [t, f] of rows) if (f) for (const c of [-1, 0, 1]) put(t, c * f * w / 2, c ? 0 : -fold * f * w); else put(t, 0, 0);
  for (let r = 0; r < rows.length - 1; r++) { const a = base + 3 * r; if (rows[r + 1][1]) for (const c of [0, 1]) I.push(a + c, a + c + 1, a + c + 3, a + c + 1, a + c + 4, a + c + 3); else I.push(a, a + 1, a + 3, a + 1, a + 2, a + 3); }
}
const ROUND = [[0, 0.16], [0.14, 0.7], [0.38, 1], [0.64, 0.94], [0.86, 0.56], [1, 0]], LANCE = [[0, 0.35], [0.25, 1], [0.62, 0.8], [1, 0]];
// eucalyptus-like twigs: thin stems that lean out, round leaves in pairs that hang a little
function branches(k, x, y, z, tall = 1, seed = 23) {
  const R = rng(seed), G = [green(), green()], v = (...p) => new THREE.Vector3(...p);
  for (let s = 0; s < 9; s++) { const a = s / 9 * 2 * PI + R() * 0.5, lean = (0.12 + R() * 0.3) * tall, h = (0.55 + R() * 0.5) * tall, p = Array.from({ length: 6 }, (_, i) => { const t = i / 5; return [x + cos(a) * lean * t ** 1.6 + (R() - 0.5) * 0.02 * t, y - 0.12 + h * t, z + sin(a) * lean * 0.75 * t ** 1.6 + (R() - 0.5) * 0.02 * t]; }); k.add(tube(p, 0.0028, 10, 5), 'twig');
    const c = new THREE.CatmullRomCurve3(p.map((q) => v(...q)), false, 'catmullrom', 0.15);
    for (let i = 0; i < 17; i++) { const t = 0.3 + 0.7 * i / 16, o = c.getPoint(t), d = c.getTangent(t), b = i * 2.4 + s, out = v(cos(b), 0.1 + R() * 0.45, sin(b)).normalize(), l = (0.058 + R() * 0.026) * (1.15 - 0.5 * t), dir = d.clone().multiplyScalar(0.45).add(out).normalize(), n = v().crossVectors(v().crossVectors(dir, d), dir).normalize(); if (n.y < 0) n.negate(); n.applyAxisAngle(dir, (R() - 0.5) * 1.1); blade(G[R() < 0.4 ? 1 : 0], o, dir, n, l, l * (0.72 + R() * 0.16), ROUND, 0.12 + R() * 0.3, 0.1 + R() * 0.12); } }
  planted(k, G[0], 'leaves'); planted(k, G[1], 'leaves2');
}
// a kentia palm in a stone pot, h high to its top: a few stems, long bent leaves, narrow leaflets in two rows that hang from them
function palm(k, room, x, z, h, seed) {
  k.in(room, x, z, 0, () => {
    const R = rng(seed), G = [green(), green()], v = (...p) => new THREE.Vector3(...p), S = h / 3.4;
    k.add(lathe([[0, 0], [0.215, 0], [0.225, 0.006], [0.292, 0.5], [0.296, 0.515], [0.292, 0.526], [0.27, 0.528], [0.264, 0.52], [0.258, 0.46], [0, 0.46]], 56), 'pot', 0, 0, 0); k.add(cyl(0.259, 0.02, 40), 'soil', 0, 0.468, 0);
    for (let s = 0, f = 0; s < 3; s++) { const a = s * 2.1 + R(), bx = cos(a) * 0.08, bz = sin(a) * 0.08, hs = (0.95 + s * 0.22 + R() * 0.1) * S, top = [bx * 1.7, hs, bz * 1.7]; k.add(tube([[bx, 0.45, bz], [bx * 1.35, 0.45 + (hs - 0.45) * 0.5, bz * 1.35], top], 0.021, 8, 8), 'cane');
      for (let j = 0; j < 5; j++, f++) { const az = f * 2.4 + R() * 0.5, reach = (0.42 + 0.1 * j + R() * 0.12) * S, rise = (h - hs) * (1 - 0.13 * j - R() * 0.08), pts = Array.from({ length: 8 }, (_, i) => { const t = i / 7, q = reach * (0.22 * t + 0.78 * t ** 2.1); return v(top[0] + cos(az) * q, hs - 0.12 + (rise + 0.12) * sin(1.9 * t) / 0.9999, top[2] + sin(az) * q); }), c = new THREE.CatmullRomCurve3(pts), T = G[(s + j) % 3 ? 0 : 1];
        k.add(new THREE.TubeGeometry(c, 16, 0.0062, 5), 'cane');
        for (let i = 0; i < 19; i++) { const t = 0.34 + 0.65 * i / 18, o = c.getPoint(t), d = c.getTangent(t), side = v().crossVectors(d, UP).normalize(), l = 0.4 * S * sin(PI * (0.2 + 0.7 * i / 18)) ** 0.8;
          for (const q of [-1, 1]) { const dir = side.clone().multiplyScalar(q * (1 - 0.45 * i / 18)).addScaledVector(d, 0.5 + 0.5 * i / 18).normalize().applyAxisAngle(UP, (R() - 0.5) * 0.14), n = v().crossVectors(side, d).normalize(); if (n.y < 0) n.negate(); n.applyAxisAngle(d, (R() - 0.5) * 0.35); blade(T, o, dir, n, l * (0.9 + R() * 0.2), 0.034 * S, LANCE, 0.28 + R() * 0.22, 0.22); } } } }
    planted(k, G[0], 'palm'); planted(k, G[1], 'palm2');
    k.box = new THREE.Box3(new THREE.Vector3(x - 0.29, 0, z - 0.29), new THREE.Vector3(x + 0.29, 1, z + 0.29)); // you walk under its leaves, not through its pot
  });
}

// ---- the rooms' furniture ----
const ring = (x, z, r, n = 72) => Array.from({ length: n }, (_, i) => [x + r * cos(i / n * 2 * PI), z + r * sin(i / n * 2 * PI)]), PILE = 0.0075; // what stands on a rug stands this high
const grainy = (g, l = 1) => { const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, 0.3 + U.getX(i) * l, 0.4 + U.getY(i) * l); return g; };
const stand = (k, room, x, z, r, h, y = 0, fn) => k.in(room, x, z, 0, () => { k.add(cyl(r * 0.66, 0.012, 44), 'bronze', 0, y + 0.006, 0); k.add(cyl(0.017, h - 0.04, 20), 'bronze', 0, y + h / 2, 0); k.add(grainy(cyl(r, 0.026, 56), 2 * r), 'oak', 0, y + h - 0.013, 0); fn?.(y + h); }); // a small round table on one leg
const magazine = (k, x, y, z, ry) => k.at(x, y, z, ry, () => { for (const s of [-1, 1]) { k.add(cbox(0.2, 0.005, 0.28, 0.001), 'paper', s * 0.1, 0.0065, 0, 0, 0, s * 0.035); k.add(new THREE.PlaneGeometry(0.19, 0.27), s < 0 ? 'pageA' : 'pageB', s * 0.1, 0.0094, 0, -P2, s * 0.035); } }); // open, face up
// globes on thin rods, each lower and further out than the last, as they are drawn from the street
function drops(k, room, x, z, power, n = 7, y0 = 4.75) {
  k.in(room, 0, 0, 0, () => { for (let i = 0; i < n; i++) { const a = i * 2.4 + 0.5, r = 0.18 + 0.15 * i, X = x + cos(a) * r, Z = z + sin(a) * r, y = y0 - 0.33 * i, q = [0.13, 0.17, 0.12, 0.19, 0.14, 0.17, 0.2][i];
    k.add(cyl(0.045, 0.02, 28), 'bronze', X, H - 0.012, Z); k.add(cyl(0.005, H - y - q, 8), 'bronze', X, (H + y + q) / 2, Z); k.add(cyl(0.034, 0.05, 28, 0.02), 'bronze', X, y + q + 0.012, Z); k.add(new THREE.SphereGeometry(q, 36, 22), 'globe', X, y, Z); k.lamp(X, y - q, Z, power, '#ffcf9c', 0.05); } }, false);
}
const stool = (k, room, x, z, ry, y = 0) => k.in(room, x, z, ry, () => { k.add(lathe([[0, 0.61], [0.165, 0.61], ...soft([[0.178, 0.618], [0.184, 0.64], [0.174, 0.664], [0.14, 0.677], [0.08, 0.681], [0.02, 0.682]]), [0, 0.682]], 44), 'stool', 0, y, 0); k.add(cyl(0.15, 0.022, 40), 'oakDark', 0, y + 0.601, 0);
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * P2, c = cos(a), s = sin(a); k.add(tube([[c * 0.105, y + 0.6, s * 0.105], [c * 0.15, y + 0.3, s * 0.15], [c * 0.195, y, s * 0.195]], 0.0125, 6, 10), 'oakDark'); } k.add(new THREE.TorusGeometry(0.162, 0.006, 8, 48), 'bronze', 0, y + 0.22, 0, P2); });
function lounge(k) {
  const L = 'lounge';
  // by the window: a rust sofa and a cream one across a low table, two chairs at the end, where the street sees them
  rug(k, L, 8, 6.35, 5.2, 4.5, 'rugEdge'); sheet(k, L, rect(5.5, 4.2, 10.5, 8.5), PILE + 0.0012, 'rug', true, 1, [0, 0]); // a darker border
  k.in(L, 8, 4.72, 0, () => k.place('sofa_three', 0, PILE, 0, 0, { s: [1.1, 0.96, 0.98], mats: { fabric: 'sofa', legs: 'legs', c1: 'cushA', c2: 'cushC', c3: 'cushB' } }));
  k.in(L, 8.1, 7.98, PI, () => k.place('sofa_three', 0, PILE, 0, 0, { s: [1.1, 0.96, 0.98], mats: { fabric: 'sofa2', legs: 'legs', c1: 'cushB', c2: 'cushD' }, only: /^(?!c3)/ }));
  for (const [z, a] of [[5.72, 0.14], [6.98, -0.12]]) k.in(L, 5.62, z, P2 + a, () => k.place('tub_chair', 0, PILE, 0, 0, { s: 0.88, mats: { fabric: 'oat', legs: 'legs' } }));
  k.in(L, 7.75, 6.38, 0.5, () => { k.add(lathe([[0, 0], ...soft([[0.27, 0], [0.285, 0.006], [0.3, 0.1], [0.24, 0.24], [0.3, 0.335]]), [0, 0.335]], 64), 'lampBase', 0, PILE, 0); const y = PILE + 0.372, T = lathe([[0, 0], [0.53, 0], ...soft([[0.545, 0.003], [0.556, 0.018], [0.545, 0.034]], 10), [0.53, 0.037], [0, 0.037]], 80), P = T.attributes.position, U = T.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i), P.getZ(i)); k.add(T, 'marble', 0, y - 0.037, 0); /* one slab, its veins run straight across */ book(k, 0.2, y, 0.16, 0.22, 0.29, 0.024, 'bookA', 0.35); book(k, 0.2, y + 0.024, 0.16, 0.19, 0.25, 0.018, 'bookC', 0.2); k.place('wooden_bowl_01', -0.22, y, -0.12, 0.4, { s: 0.85 }); });
  stand(k, L, 8.78, 6.05, 0.27, 0.46, PILE, (y) => magazine(k, 0, y, 0, 0.7));
  stand(k, L, 9.72, 4.66, 0.24, 0.52, PILE, (y) => lampOn(k, 0, y, 0)); stand(k, L, 6.4, 8.04, 0.24, 0.52, PILE, (y) => lampOn(k, 0, y, 0));
  drops(k, L, 8, 6.35, 1.5);
  // by the books: two chairs to read in
  k.in(L, 0, 0, 0, () => k.add(cyl(1.4, 0.006, 72), 'rug2', 5.5, 0.004, 10.55), false); sheet(k, L, ring(5.5, 10.55, 1.398), PILE, 'rug2', true, 1, [0, 0]);
  for (const s of [-1, 1]) k.in(L, 5.5 + s * 0.76, 10.98, PI - s * 0.3, () => k.place('mid_century_lounge_chair', 0, PILE, 0, 0, { s: 0.86 }));
  stand(k, L, 5.5, 11.2, 0.22, 0.52, PILE, (y) => lampOn(k, 0, y, 0)); stand(k, L, 5.42, 9.86, 0.36, 0.38, PILE, (y) => { k.place('ceramic_vase_04', -0.14, y, 0.04, 0, { s: 0.6, mats: { '*': 'clay' } }); book(k, 0.12, y, -0.02, 0.17, 0.24, 0.02, 'bookD', 0.5); });
  bookcase(k); k.in(L, 10.4, 12.68, 0, () => k.place('potted_plant_01', 0, 0, 0, 0, { s: 0.9 }));
  // the long table everybody shares, a line of light over it
  const X = 9.38, Z = 10.62, T = 0.94; k.in(L, X, Z, 0, () => { plank(k, 2.9, 0.045, 0.86, 'oak', 0, T - 0.045, 0, 0.006, 0.2); for (const s of [-1, 1]) { k.b(0.05, T - 0.046, 0.6, 'oakDark', s * 1.21, 0, 0, 0.004, 0.25); } k.b(2.37, 0.05, 0.05, 'oakDark', 0, 0.2, 0, 0.004, 0.3); k.b(2.37, 0.07, 0.04, 'oakDark', 0, T - 0.117, 0, 0.003, 0.3);
    k.add(lathe([[0, 0], [0.07, 0], [0.076, 0.005], ...soft([[0.082, 0.02], [0.118, 0.09], [0.12, 0.15], [0.085, 0.22], [0.048, 0.262], [0.044, 0.29], [0.052, 0.31]]), [0.044, 0.31], [0.036, 0.29], [0.03, 0.2], [0, 0.18]], 56), 'vase2', 0.12, T, 0.02); branches(k, 0.12, T + 0.29, 0.02, 0.72, 41);
    magazine(k, -0.72, T, -0.16, 0.2); book(k, 0.85, T, 0.1, 0.22, 0.29, 0.026, 'bookB', 1.2); book(k, 0.86, T + 0.026, 0.1, 0.2, 0.26, 0.02, 'bookD', 1.35); book(k, 0.84, T + 0.046, 0.1, 0.16, 0.22, 0.016, 'bookA', 1.05); k.place('carved_wooden_plate', -1.15, T, 0.12, 0.3); });
  [[-0.88, -1], [-0.14, -1], [0.66, -1], [-0.93, 1], [-0.22, 1], [0.56, 1]].forEach(([x, s], i) => stool(k, L, X + x, Z + s * (i === 4 ? 0.6 : 0.47), i * 0.7));
  k.in(L, X, Z, 0, () => { k.b(2.3, 0.05, 0.035, 'bronze', 0, 1.98, 0, 0.004, 0.3); k.b(2.26, 0.006, 0.022, 'glow', 0, 1.975, 0, 0.001, 0.3); for (const s of [-1, 1]) { const x = s * 0.95; k.add(cyl(0.003, H - 2.02, 6), 'bronze', x, (H + 2.02) / 2, 0); k.add(cyl(0.035, 0.02, 24), 'bronze', x, H - 0.012, 0); } for (let i = -3; i <= 3; i++) k.lamp(i * 0.34, 1.96, 0, 0.55, '#ffd2a0', 0.03, true); }, false);
  palm(k, L, 4.2, 9.0, 3.8, 11); palm(k, L, 12.05, 5.75, 3.4, 29);
}
// walnut shelves against the ribs, six bays wide. Letters say what stands in a bay, from the bottom shelf up
function bookcase(k) {
  const W = 4.8, D = 0.36, N = 6, w = W / N, T = 2.7, ys = [0.08, 0.51, 0.94, 1.37, 1.8, 2.23, T - 0.03], PLAN = ['B.kB.b', '.bBvB.', 'Bs.Bpb', 'vBb.Bs', 'b.BsvB', 's.vb.p'], R = rng(77), tone = ['bookA', 'bookB', 'bookC', 'bookD', 'bookE', 'bookB'];
  k.in('lounge', 6.6, BACK, PI, () => {
    k.b(W - 0.02, T - 0.1, 0.012, 'oakDark', 0, 0.07, 0.01, 0.001, 0.3); k.b(W - 0.06, 0.08, 0.02, 'skirt', 0, 0, D - 0.05, 0.002, 0.4); for (let i = 0; i <= N; i++) k.b(0.028, T, D, 'oak', (i - N / 2) * w * (1 - 0.028 / W), 0, D / 2, 0.003, 0.25);
    for (const y of ys) for (let i = 0; i < N; i++) plank(k, w - 0.032, 0.028, D - 0.012, 'oak', (i - N / 2 + 0.5) * w, y, D / 2 - 0.002, 0.003, 0.25);
    const one = (x, y, z, t, h, d, m, rz = 0) => { const g = new THREE.BoxGeometry(t, h, d); k.add(g, m, x, y + h / 2, z, 0, 0, rz); if (y < 1.4 && !rz) k.add(new THREE.BoxGeometry(t - 0.006, 0.002, d - 0.008), 'paper', x, y + h, z + 0.002); };
    PLAN.forEach((row, r) => [...row].forEach((c, i) => { const x0 = (i - N / 2) * w + 0.035, x1 = x0 + w - 0.07, y = ys[r] + 0.028, m = (x0 + x1) / 2;
      if (c === 'B' || c === 'b') { let x = x0 + (c === 'b' && R() < 0.5 ? 0.2 : 0), run = 0, h = 0, q = 0; const end = c === 'B' ? x1 - R() * 0.12 : x0 + 0.42; while (x < end) { if (!run--) { run = floor(R() * 4); h = 0.2 + R() * 0.11; q = floor(R() * 6); } const t = 0.016 + R() * 0.028, d = 0.15 + h * 0.2; one(x + t / 2, y, D - 0.05 - d / 2 - R() * 0.012, t, h - R() * 0.012, d, tone[R() < 0.75 ? q : floor(R() * 6)]); x += t + 0.0015; } if (x < x1 - 0.16) one(x + 0.05, y - 0.004, D - 0.15, 0.024, 0.25, 0.18, tone[q], 0.3); }
      else if (c === 's') { let u = y; for (let j = 0; j < 4; j++) { const t = 0.02 + R() * 0.018; k.at(m + (R() - 0.5) * 0.03, u, D / 2 + 0.01, (R() - 0.5) * 0.12, () => one(0, 0, 0, 0.27 - j * 0.018, t, 0.2, tone[floor(R() * 6)])); u += t; } if (r % 2) k.place('brass_vase_03', m, u, D / 2, 0, { s: 0.75 }); }
      else if (c === 'v') k.place(['ceramic_vase_01', 'ceramic_vase_03', 'ceramic_vase_02'][r % 3], m + (R() - 0.5) * 0.2, y, D / 2 + 0.02, R() * 6, { s: 0.85, mats: { '*': ['vase2', 'vase', 'clay'][r % 3] } }); else if (c === 'p') k.place('potted_plant_04', m, y, D / 2 + 0.02, R() * 6, { s: 1.15 }); else if (c === 'k') k.place('wicker_basket_01', m, y, D / 2, 0.05); })); });
}
// a wall of post boxes with a row of parcel lockers under it, shelves for what does not fit, a counter to open things on
const digits = (k, n, x, y, z, h = 0.017) => { const t = String(n); [...t].forEach((c, i) => { const g = new THREE.PlaneGeometry(h * 0.56, h), U = g.attributes.uv, d = +c, a = d % 4, b = floor(d / 4); for (let j = 0; j < 4; j++) U.setXY(j, (a + 0.12 + U.getX(j) * 0.76) / 4, 1 - (b + 0.08 + (1 - U.getY(j)) * 0.84) / 3); k.add(g, 'digits', x + (i - (t.length - 1) / 2) * h * 0.57, y, z); }); };
function postRoom(k) {
  const P = 'post', N = 12, w = 0.3, h = 0.11, W = N * w + 0.06, D = 0.38, Y = 0.72, T = 1.744;
  k.in(P, 28.35, BACK, PI, () => {
    k.b(W - 0.06, 0.1, 0.02, 'skirt', 0, 0, D - 0.05, 0.002, 0.4); for (const s of [-1, 1]) k.b(0.03, T, D + 0.01, 'oak', s * (W / 2 - 0.015), 0, D / 2, 0.003, 0.25); for (const [y, t] of [[0.1, 0.03], [0.675, 0.03], [T - 0.03, 0.03]]) plank(k, W - 0.061, t, D, 'oak', 0, y, D / 2, 0.003, 0.25); k.b(W - 0.062, T - 0.1, 0.01, 'oakDark', 0, 0.08, 0.008, 0.001, 0.4);
    k.b(W - 0.064, 9 * h + 0.01, 0.01, 'dark', 0, Y - 0.012, D - 0.045, 0.001, 0.4); k.b(W - 0.064, 0.54, 0.01, 'dark', 0, 0.132, D - 0.045, 0.001, 0.4);
    for (let r = 0; r < 9; r++) for (let c = 0; c < N; c++) { const x = (c - (N - 1) / 2) * w, y = Y - 0.008 + (8 - r) * h, z = D - 0.012, n = r * N + c + 1; k.add(cbox(w - 0.007, h - 0.007, 0.018, 0.0015, 0.3), 'boxDoor', x, y + h / 2, z - 0.009); k.b(0.19, 0.022, 0.003, 'dark', x - 0.02, y + 0.071, z + 0.0005, 0.0005, 0.3); k.add(cbox(0.186, 0.017, 0.003, 0.0008, 0.3), 'bronze', x - 0.02, y + 0.0835, z + 0.0022, -0.12); k.add(cyl(0.0075, 0.005, 14), 'brass', x + 0.118, y + 0.04, z + 0.002, P2); k.b(0.04, 0.023, 0.002, 'label', x - 0.095, y + 0.024, z, 0.0004, 0.3); digits(k, n, x - 0.095, y + 0.0355, z + 0.0026); }
    for (let c = 0; c < 6; c++) { const x = (c - 2.5) * 0.6, z = D - 0.012; k.add(cbox(0.592, 0.532, 0.018, 0.002, 0.3), 'boxDoor', x, 0.402, z - 0.009); k.b(0.012, 0.12, 0.018, 'bronze', x + 0.26, 0.36, z + 0.012, 0.003); k.b(0.05, 0.034, 0.002, 'label', x - 0.25, 0.612, z, 0.0004, 0.3); digits(k, c + 1, x - 0.25, 0.629, z + 0.0026, 0.024); }
    k.place('potted_plant_04', -1.3, T, 0.2, 1, { s: 1.2 }); k.place('wicker_basket_01', 0.9, T, 0.2, 0.1); k.place('ceramic_vase_02', 1.45, T, 0.19, 0, { s: 0.9, mats: { '*': 'clay' } });
  });
  k.in(P, 30.78, BACK - 0.045, PI, () => { const S = 0.92; for (const s of [-1, 1]) for (const z of [0.03, 0.41]) k.b(0.025, 1.86, 0.025, 'bronze', s * (S / 2 - 0.0125), 0, z, 0.002, 0.3); for (const y of [0.18, 0.72, 1.24, 1.83]) plank(k, S - 0.052, 0.026, 0.4, 'oak', 0, y, 0.22, 0.003, 0.25);
    k.place('cardboard_box_01', -0.18, 0.206, 0.22, P2 + 0.06, { s: 0.8 }); parcel(k, 0.24, 0.206, 0.22, 0.27, 0.22, 0.3, -0.1); parcel(k, -0.2, 0.746, 0.21, 0.34, 0.16, 0.26, 0.07); parcel(k, -0.18, 0.906, 0.21, 0.24, 0.09, 0.2, -0.15); parcel(k, 0.24, 0.746, 0.22, 0.2, 0.3, 0.24, 0.03); k.place('cardboard_box_01', 0.16, 1.266, 0.22, P2 - 0.08, { s: 0.72 }); parcel(k, -0.26, 1.266, 0.22, 0.24, 0.12, 0.28, 0.12); });
  k.in(P, 28.17, 10.75, 0, () => { const T = 1.0; plank(k, 1.8, 0.05, 0.66, 'oak', 0, T - 0.05, 0, 0.006, 0.2); for (const s of [-1, 1]) k.b(0.07, T - 0.05, 0.56, 'oakDark', s * 0.8, 0, 0, 0.004, 0.25); plank(k, 1.51, 0.03, 0.5, 'oak', 0, 0.3, 0, 0.004, 0.25); parcel(k, -0.4, 0.33, 0.02, 0.36, 0.24, 0.3, 0.1); k.place('wicker_basket_01', 0.32, 0.33, 0, 0.15, { s: 1.15 });
    k.b(0.24, 0.018, 0.33, 'oakDark', 0.5, T, 0.02, 0.003); k.b(0.21, 0.012, 0.297, 'paper', 0.5, T + 0.018, 0.02, 0.001); parcel(k, -0.45, T, -0.05, 0.28, 0.1, 0.2, 0.3); k.add(lathe([[0, 0], [0.036, 0], [0.038, 0.002], [0.038, 0.1], [0.034, 0.1], [0.034, 0.01], [0, 0.01]], 36), 'vase', 0.08, T, 0.2); for (const [a, b] of [[0.02, 0.1], [-0.12, 2.1], [0.14, 4]]) k.add(cyl(0.0035, 0.15, 8), 'oakDark', 0.08 + cos(b) * 0.014, T + 0.085, 0.2 + sin(b) * 0.014, a, 0, -a); });
  drops(k, P, 28.3, 10.75, 0.35, 7, 4.65);
  k.in(P, 26.27, 12.76, 0, () => { k.add(lathe([[0, 0], [0.145, 0], [0.15, 0.004], [0.165, 0.62], [0.163, 0.625], [0.152, 0.625], [0.15, 0.615], [0.138, 0.05], [0, 0.05]], 52), 'pot2', 0, 0, 0); k.add(cyl(0.166, 0.016, 52, 0.166, true), 'bronze', 0, 0.6, 0); });
}
const parcel = (k, x, y, z, w, h, d, ry) => k.at(x, y, z, ry, () => { k.b(w, h, d, 'card', 0, 0, 0, 0.004); k.b(0.048, h + 0.0016, d + 0.0016, 'tape', 0, -0.0008, 0, 0.001); k.b(0.1, 0.0012, 0.07, 'paper', w * 0.28, h, d * 0.18, 0.0004); }); // brown box, a strip of tape, a blank label
function liftCorner(k) {
  const L = 'lifts'; sheet(k, L, rect(21.1, 11.25, 25.1, 12.65), PILE, 'mat', true, 1, [0, 0]); k.in(L, 23.1, 11.95, 0, () => { k.b(4.004, 0.0066, 1.404, 'mat', 0, 0.0004, 0, 0.002, 0.6); }, false);
  k.in('reception', 20.72, BACK - 0.041, PI, () => { const w = 0.78, h = 1.2, y = 1.05; k.b(w, h, 0.03, 'bronze', 0, y, 0.018, 0.003, 0.3); k.b(w - 0.024, h - 0.024, 0.004, 'art', 0, y + 0.012, 0.0325, 0.0005, 0.4); k.add(new THREE.PlaneGeometry(w - 0.03, h - 0.03), 'art', 0, y + h / 2, 0.0352); }, false);
  palm(k, L, 25.7, 10.05, 3.1, 53); k.in(L, 24.3, 9.35, 0, () => { k.b(0.62, 0.05, 0.38, 'stool', -0.5, 0.441, 0, 0.02, 0.1); book(k, 0.55, 0.44, 0.02, 0.2, 0.27, 0.02, 'bookC', 0.3); });
}

// ---- lifts ----
function lifts(k) {
  const lift = (room, x, sign) => k.in(room, x, BACK, PI, () => { // +z comes out of the wall
    const w = 1.24, h = 2.4, d = -0.16, B = 'bronze';
    for (const s of [-1, 1]) { k.b(w / 2 - 0.004, h, 0.03, 'liftDoor', s * w / 4, 0.004, d, 0.002, 0.24); k.b(0.05, h + 0.05, 0.19, B, s * (w / 2 + 0.025), 0, -0.075, 0.002, 0.24); k.b(0.02, h + 0.07, 0.012, 'glow', s * (w / 2 + 0.06), 0, 0.012, 0.002, 0.24); k.b(0.05, h + 0.12, 0.05, B, s * (w / 2 + 0.095), 0, 0.01, 0.003, 0.24); }
    k.b(w - 0.002, 0.05, 0.19, B, 0, h, -0.075, 0.002, 0.24); k.b(w + 0.14, 0.02, 0.012, 'glow', 0, h + 0.05, 0.012, 0.002, 0.24); k.b(w + 0.24, 0.05, 0.05, B, 0, h + 0.07, 0.01, 0.003, 0.24); k.b(w + 0.1, 0.006, 0.2, 'sill', 0, 0, -0.07, 0.001, 0.24); k.b(0.004, h, 0.002, 'dark', 0, 0.004, d + 0.0155, 0.0005, 0.3);
    k.add(new THREE.PlaneGeometry(0.2, 0.16), sign, 0, h + 0.33, 0.0245); k.b(0.24, 0.2, 0.012, 'metalOut', 0, h + 0.23, 0.018, 0.003);
    for (const s of [-1, 1]) for (const y of [0.4, 1.3, 2.1]) k.lamp(s * (w / 2 + 0.06), y, 0.07, 0.22, '#ffd2a0', 0.02); for (const q of [-0.35, 0.35]) k.lamp(q, h + 0.06, 0.07, 0.22, '#ffd2a0', 0.02);
  }, false);
  // each stands in a field of dark bronze panels, set back between the ribs
  const field = (room, x0, x1, at, joints) => { const cuts = [x0, ...at.flatMap((x) => [x - 0.74, x + 0.74]), x1]; k.in(room, 0, BACK, PI, () => {
    for (let i = 0; i < cuts.length; i += 2) { const [a, b] = [cuts[i], cuts[i + 1]]; if (b - a > 0.02) { k.b(b - a - 0.004, 2.875, 0.02, 'panel', -(a + b) / 2, 0.1, 0.002, 0.0015, 0.24); k.b(b - a, 0.1, 0.006, 'skirt', -(a + b) / 2, 0, -0.004, 0.001, 0.4); } }
    { const m = -(x0 + x1) / 2, w = x1 - x0; k.b(w, 2.99, 0.01, 'dark', m, 0, -0.23, 0.001, 1); k.b(w, 0.01, 0.23, 'dark', m, 2.98, -0.12, 0.001, 1); for (const x of [x0, x1]) k.b(0.01, 2.98, 0.23, 'dark', -x, 0, -0.12, 0.001, 1); } for (const x of at) k.b(1.476, 2.975 - 2.525, 0.02, 'panel', -x, 2.525, 0.002, 0.0015, 0.24);  k.b(x1 - x0, 0.012, 0.09, 'bronze', -(x0 + x1) / 2, 2.97, 0.0, 0.002, 0.4); }, false); };
  field('lifts', 21.32, 24.92, [22.15, 24.05]); field('lounge', 11.08, 13.4, [12.24]); lift('lifts', 22.15, 'level1'); lift('lifts', 24.05, 'level2'); lift('lounge', 12.24, 'level1');
  const call = (room, x) => k.in(room, x, BACK, PI, () => { k.b(0.12, 0.35, 0.012, 'plate', 0, 0.825, 0.016, 0.003); for (const y of [0.955, 1.045]) { k.add(cyl(0.021, 0.008, 28), 'bronze', 0, y, 0.024, P2); k.add(cyl(0.0225, 0.003, 28), 'glow', 0, y, 0.0225, P2); } }, false); call('lifts', 23.1); call('lounge', 11.3);
  k.in('lifts', 25.46, BACK - 0.041, PI, () => { k.b(0.48, 0.64, 0.016, 'plate', 0, 1.28, 0.012, 0.003); k.add(new THREE.PlaneGeometry(0.45, 0.6), 'board', 0, 1.6, 0.0205); }, false);
}

// ---- outside the glass: enough for nothing to hang in the air. The forecourt itself is the next step ----
function street(k) {
  const o = 'out'; k.room = o; const slab = [[-6, -11], [40, -11], [40, 13.3], [31.5, 13.3], [31.5, 8.5], [20.5, 8.5], [20.5, 8.7], [18.85, 8.7], [18.85, 5.7], [15.15, 5.7], [15.15, 8.7], [13.5, 8.7], [13.5, 2.5], [2.5, 2.5], [2.5, 13.3], [-6, 13.3]]; sheet(k, o, slab, -0.02, 'paving', true, 0.18);
  // the underside of the blades and the stone band round it
  const roof = (x0, z0, x1, z1, front) => { k.b(x1 - x0, 1.05, z1 - z0, 'band', (x0 + x1) / 2, 5.52, (z0 + z1) / 2, 0.01, 1.5); if (front) sheet(k, o, rect(x0 + 0.15, z0 + 0.15, x1 - 0.02, z1), 5.505, 'soffit', false, 0.3, [MID, DOOR]); };
  roof(0, 0, 16, 2.5, 1); roof(0, 2.5, 2.5, 13.3, 1); roof(13.5, 2.5, 16, 8.65, 1); roof(18, 6, 34, 8.5, 1); roof(31.5, 8.5, 34, 13.3, 1); roof(16, 8.4, 18, 8.65);
  k.b(29.2, 0.12, 11, 'coping', MID, H + 0.32, 7.7, 0.01, 2); // the lid
  k.b(7, 0.26, 6.85, 'canopy', MID, 4.07, 5.2, 0.01, 0.8); { const R = rng(9); bars(k, 'under', Array.from({ length: 48 }, (_, i) => ({ u: R() * 5, v: R() * 5, at: (a, b, t) => [13.57 + i * 0.144 + a, 4.05 + b, 1.82 + t] })), 6.78, 1.2, [[-0.067, 0.022], [-0.067, 0], [0.067, 0], [0.067, 0.022]]); } /* walnut boards under the canopy, each its own piece */ for (const s of [-1, 1]) k.in(o, MID + s * 3.2, 2.2, 0, () => k.add(cyl(0.05, 4.08, 20), 'frame', 0, 2.03, 0), false);
  for (const s of [-1, 1]) k.in(o, MID + s * 2.75, 5.15, 0, () => { k.b(0.95, 0.88, 0.95, 'tub', 0, -0.01, 0, 0.012, 0.3); k.b(0.85, 0.02, 0.85, 'soil', 0, 0.84, 0, 0.004, 0.4); k.add(cyl(0.035, 0.4, 10), 'twig', 0, 1, 0); ball(k, 1.72, 0.72, s + 3); }, false);
}
function ball(k, y, r, seed) { // a clipped tree: a dark heart and small leaves that lie roughly along the ball
  const R = rng(seed * 77), pos = [], nor = [], uv = [], idx = [], heart = new THREE.IcosahedronGeometry(r * 0.9, 3); k.add(new THREE.BufferGeometry().setAttribute('position', heart.attributes.position).setAttribute('normal', heart.attributes.normal).setAttribute('uv', heart.attributes.uv).setIndex([...Array(heart.attributes.position.count).keys()]), 'hedge', 0, y, 0);
  for (let i = 0; i < 1500; i++) { const c = 1 - 2 * (i + 0.5) / 1500, a = i * 2.39996, q = sqrt(1 - c * c), n = new THREE.Vector3(cos(a) * q, c, sin(a) * q), p = n.clone().multiplyScalar(r * (0.9 + R() * 0.13)), t = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).cross(n).normalize(), b = n.clone().cross(t).multiplyScalar(0.8).addScaledVector(n, 0.75 * R()).normalize(), l = 0.04 + R() * 0.03, m = pos.length / 3;
    for (const [e, f] of [[-0.45, 0], [0.45, 0], [0, 1.5]]) { pos.push(p.x + (t.x * e + b.x * f) * l, p.y + y + (t.y * e + b.y * f) * l, p.z + (t.z * e + b.z * f) * l); nor.push(n.x, n.y, n.z); uv.push(0, 0); } idx.push(m, m + 1, m + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); k.add(g, 'hedge');
}

const text = (bg, fn) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); fn(g, w, h); };
const level = (n, up) => text('#0b0a09', (g, w, h) => { g.fillStyle = '#ffd9a4'; g.textAlign = 'center'; g.font = '500 300px "Helvetica Neue", Arial, sans-serif'; g.fillText(n, w * 0.62, h * 0.7); g.beginPath(); const y = h * 0.5, s = up ? -1 : 1; g.moveTo(w * 0.14, y - s * 50); g.lineTo(w * 0.36, y - s * 50); g.lineTo(w * 0.25, y + s * 60); g.fill(); });
const board = text('#d8cfbf', (g, w, h) => { g.fillStyle = '#2f2a26'; g.font = '500 40px "Helvetica Neue", Arial, sans-serif'; g.fillText('Lifts', 34, 68); g.fillRect(34, 92, w - 68, 3); g.font = '400 24px "Helvetica Neue", Arial, sans-serif';
  Object.values(FLATS).map((f) => [`${f.floors[0]} – ${f.floors.at(-1)}`, f.name]).reverse().concat([['1', 'Reception']]).forEach(([a, b], i) => { const y = 150 + i * 72; g.fillText(a, 34, y); g.fillText(b, 150, y); g.globalAlpha = 0.25; g.fillRect(34, y + 24, w - 68, 1.5); g.globalAlpha = 1; }); });

// a woven hanging: bands of stone, moss and clay with a low sun; two pages of a magazine without a word on them; the figures for the post boxes
const art = text('#b9ab95', (g, w, h) => { for (const [c, y, a] of [['#a48c70', 0.5, 26], ['#7d8570', 0.62, 34], ['#56655a', 0.74, 22], ['#3d4a43', 0.86, 30]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * y + Math.sin(x / w * 5 + y * 9) * a); g.lineTo(w, h); g.fill(); } g.fillStyle = '#9c5f3c'; g.beginPath(); g.arc(w * 0.62, h * 0.3, w * 0.16, 0, 7); g.fill(); for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(20,14,8,${0.05 + 0.07 * ((y * 7919) % 11) / 11})`; g.fillRect(0, y, w, 1); } for (let x = 0; x < w; x += 4) { g.fillStyle = 'rgba(255,244,225,.05)'; g.fillRect(x, 0, 1, h); } });
const page = (top) => text('#ddd5c5', (g, w, h) => { const m = w * 0.1; g.fillStyle = top; g.fillRect(m, h * 0.08, w - 2 * m, h * 0.4); g.fillStyle = 'rgba(255,240,215,.28)'; g.beginPath(); g.arc(w * 0.62, h * 0.3, w * 0.13, 0, 7); g.fill(); g.fillStyle = '#6d655a'; g.fillRect(m, h * 0.53, w * 0.5, h * 0.022); g.fillStyle = '#978e80'; for (let c = 0; c < 2; c++) for (let i = 0; i < 14; i++) g.fillRect(m + c * w * 0.42, h * (0.6 + i * 0.024), w * (i % 7 === 6 ? 0.2 : 0.37), h * 0.008); });
const figures = text('#2b241d', (g, w, h) => { g.fillStyle = '#d8c7a6'; g.textAlign = 'center'; g.font = `500 ${h / 3 * 0.98}px "Helvetica Neue", Arial, sans-serif`; for (let d = 0; d < 10; d++) g.fillText(d, (d % 4 + 0.5) * w / 4, (floor(d / 4) + 0.86) * h / 3); });

const VEIN = 'oak_veneer_01';
export const lobby = {
  style: {
    handle: 'bronze', tone: { mid_century_lounge_chair: [0.46, 0.6, 0.84] }, // the reading chairs' shells, orange as they come, turned to walnut
    mats: {
      floor: { tex: 'lobby_terrazzo', color: '#ddd7cc' }, tile: { tex: 'lobby_tile', color: '#d0cbc8', n: 0.25, env: 2.2 }, column: { color: '#bdb4a4', rough: 0.93 }, paving: { tex: 'lobby_floor', color: '#b0a89b' }, band: { color: '#b9b0a2', rough: 0.93 }, tub: { color: '#a0978a', rough: 0.93 },
      rib1: { tex: VEIN, color: '#9b9baa', n: 0.6 }, rib2: { tex: VEIN, color: '#8f8f9d', n: 0.6 }, rib3: { tex: VEIN, color: '#a6a7b6', n: 0.6 }, deskRib: { tex: VEIN, color: '#9797a4', n: 0.4, rough: 0.6, env: 2 }, oak: { tex: VEIN, color: '#9d9dab', n: 0.7 }, under: { tex: VEIN, color: '#a0a0ae' }, gap: { color: '#221a15', rough: 0.9 }, top: { color: '#37302b', rough: 0.36, env: 2.2 },
      ceiling: { color: '#dcd3c5', rough: 0.95 }, soffit: { color: '#d8cfc0', rough: 0.95 }, frame: { color: '#302b27', rough: 0.45 }, skirt: { color: '#271f1b', rough: 0.9 }, spots: { color: '#1b1917', rough: 0.5 }, canopy: { color: '#35302b', rough: 0.45 },
      bronze: { color: '#5f4d3c', metal: 0.8, rough: 0.58 }, liftDoor: { color: '#836a50', metal: 0.85, rough: 0.52 }, panel: { color: '#4b3e33', metal: 0.75, rough: 0.66 }, plate: { color: '#8a7156', metal: 0.85, rough: 0.55 }, sill: { color: '#6b665f', metal: 1, rough: 0.7 }, brass: { color: '#9a7a4c', metal: 1, rough: 0.5 },
      mat: { tex: 'Carpet016', color: '#4d453b' }, vase: { color: '#5d554b', rough: 0.55 }, lampBase: { color: '#3a332c', rough: 0.5 }, leaves: { color: '#5f6d4c', rough: 0.72, side: 2 }, leaves2: { color: '#75805e', rough: 0.72, side: 2 }, palm: { color: '#46592f', rough: 0.71, side: 2 }, palm2: { color: '#5a6a39', rough: 0.71, side: 2 }, cane: { color: '#6d6a42', rough: 0.75 }, twig: { color: '#5a4734', rough: 0.8 }, hedge: { color: '#3f5230', rough: 0.8, side: 2 },
      bookA: { color: '#5b3427', rough: 0.7 }, bookB: { color: '#c9bda6', rough: 0.7 }, bookC: { color: '#33503f', rough: 0.7 }, bookD: { color: '#84694c', rough: 0.7 }, bookE: { color: '#33393b', rough: 0.7 }, paper: { color: '#d9d0bf', rough: 0.9 }, pageA: { draw: page('#7a6a52'), rough: 0.8 }, pageB: { draw: page('#5d6f63'), rough: 0.8 }, art: { draw: art, rough: 0.9 },
      globe: { color: '#bda988', emissive: '#ffcb8f', ei: 0.72, rough: 0.6 }, shade: { color: '#e6d6ba', rough: 0.9, emissive: '#ffc98a', ei: 0.5, side: 2 }, sofa: { tex: 'velour_velvet', color: '#6a3f2e' }, sofa2: { tex: 'rough_linen', color: '#8e8270', fold: 0.35 }, oat: { tex: 'poly_wool_herringbone', color: '#7d7260', fold: 0.35 }, cushA: { tex: 'rough_linen', color: '#aa9d86' }, cushB: { tex: 'poly_wool_herringbone', color: '#54362b' }, cushC: { tex: 'velour_velvet', color: '#33473a' }, cushD: { tex: 'rough_linen', color: '#435244', fold: 0.6 }, legs: { color: '#33271f', rough: 0.55 },
      rug: { tex: 'Carpet016', color: '#94886f' }, rugEdge: { tex: 'Carpet016', color: '#5d4a3c' }, rug2: { tex: 'Carpet016', color: '#8c7f6b' }, marble: { tex: 'Marble012', color: '#b3a896' }, clay: { color: '#a08f75', rough: 0.62 }, stool: { tex: 'rough_linen', color: '#4b594b' }, oakDark: { tex: VEIN, color: '#787883', n: 0.7 }, pot: { color: '#a69a88', rough: 0.93 }, pot2: { color: '#3a342e', rough: 0.55 }, vase2: { color: '#8f8371', rough: 0.6 },
      boxDoor: { color: '#6b5a48', metal: 0.75, rough: 0.58 }, label: { color: '#2b241d', rough: 0.8 }, digits: { draw: figures, rough: 0.8 }, card: { color: '#957b5d', rough: 0.9 }, tape: { color: '#94724a', rough: 0.6 }, board: { draw: board, rough: 0.5 }, level1: { draw: level('1', true), rough: 0.3 }, level2: { draw: level('9', false), rough: 0.3 },
    },
  },
  build(k) { shell(k); doors(k); reception(k); lifts(k); lounge(k); postRoom(k); liftCorner(k); street(k); },
};
