// Everything solid is made here: the can, its tab and lid, and what flies round the can. One can is 3.48 high and 2 across, a 330 ml can of 66 by 115 mm.
import * as T from './vendor/three.module.min.js';
import { W, H } from './label.js';
const { PI, sin, cos, hypot } = Math, TAU = PI * 2;
export const LID = 1.332, FOOT = -2.02, TALL = 3.48, MID = -0.28; // MID: the middle of a can's height
const arc = (cx, cy, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [cx + cos(t) * r, cy + sin(t) * r]; });
const curve = (p, q, r, s, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map(k => u * u * u * p[k] + 3 * u * u * t * q[k] + 3 * u * t * t * r[k] + t * t * t * s[k]); });
function lathe(points, around, long) { // long: v runs with the length of the profile, so nothing printed is stretched
  const p = points.filter((a, i) => !i || hypot(a[0] - points[i - 1][0], a[1] - points[i - 1][1]) > 1e-5), g = new T.LatheGeometry(p.map(a => new T.Vector2(...a)), around, PI, TAU);
  if (long) { const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, at[i % p.length] / at.at(-1)); }
  return g;
}
export function join(parts) { // [geometry, colour?, sort of food?], one piece out of many
  const out = { position: [], normal: [], uv: [], color: [], ...(parts[0][2] && { sort: [] }) }, index = []; let n = 0; const c = new T.Color();
  for (const [g, tint, sort] of parts) { c.set(tint ?? '#fff'); const a = g.attributes, m = a.position.count; for (const k of ['position', 'normal', 'uv']) for (const v of a[k].array) out[k].push(v); if (out.sort) for (let i = 0; i < m; i++) out.sort.push(sort); for (let i = 0; i < m; i++) a.color && !tint ? out.color.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i)) : out.color.push(c.r, c.g, c.b); if (g.index) for (const i of g.index.array) index.push(i + n); else for (let i = 0; i < m; i++) index.push(i + n); n += m; g.dispose(); }
  const g = new T.BufferGeometry; for (const k in out) g.setAttribute(k, new T.Float32BufferAttribute(out[k], k === 'uv' ? 2 : k === 'sort' ? 1 : 3)); g.setIndex(index); return g;
}
export const body = around => lathe([...curve([0.86, -1.92], [0.96, -1.87], [1, -1.82], [1, -1.7], 8), ...[-1.2, -0.6, 0, 0.5].map(y => [1, y]), ...curve([1, 0.84], [1, 1.1], [0.805, 1.04], [0.795, 1.3], 22)], around, true);
// foot: a ring to stand on round a hollow dome. Top: a rolled double seam, a deep groove, then the panel with its stamped ring and the rivet
export const metal = around => planar(join([
  [lathe([[0, -1.72], [0.25, -1.735], [0.5, -1.8], [0.62, -1.88], ...arc(0.7, -1.985, 0.035, PI, TAU, 8), [0.78, -1.945], [0.862, -1.918]], around)],
  [lathe([[0.793, 1.295], [0.797, 1.335], [0.812, 1.348], ...arc(0.817, 1.37, 0.022, -PI / 2, 0, 5), [0.839, 1.4], ...arc(0.812, 1.432, 0.027, 0, PI, 12), [0.778, 1.4], [0.755, 1.32], [0.727, 1.24], ...arc(0.704, 1.236, 0.022, 0, -PI, 8), [0.68, 1.3], ...arc(0.664, LID - 0.014, 0.014, 0, PI / 2, 5), [0.62, LID], [0.605, LID], ...arc(0.585, LID - 0.006, 0.02, 0.4, PI - 0.4, 6), [0.565, LID], [0.55, LID], [0, LID]], around)],
  [lathe([[0.15, 0], [0.13, 0.014], [0.09, 0.016], [0.075, 0.03], [0.074, 0.05], ...arc(0.06, 0.054, 0.014, 0, PI / 2, 4), [0.045, 0.066], [0.036, 0.058], [0, 0.056]].map(([r, y]) => [r, y + LID]), 32)]]));
export function planar(g) { // the top is painted flat from above, everything lower takes the plain corner
  const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) p.getY(i) > 1.2 || p.getY(i) === 0 ? u.setXY(i, 0.5 + p.getX(i) / 1.72, 0.5 - p.getZ(i) / 1.72) : u.setXY(i, 0.01, 0.01); return g;
}
const ring = (r, t, n) => new T.TorusGeometry(r, t, 6, n).rotateX(PI / 2);
const oval = (w, h, at = 0) => { const s = new T.Shape; s.absellipse(0, at, w, h, 0, TAU); return s; };
export function tab() { // lies with its nose over the opening. It turns round the rivet, at 0,0,0. Pressed from sheet: the edge is curled under, the web inside it is thin
  const edge = (k = 0) => { const s = new T.Shape, a = 0.13 - k * 0.8, b = 0.21 - k; s.moveTo(-a, -0.2 + k * 0.7); s.bezierCurveTo(-a + 0.02, -0.3 + k, a - 0.02, -0.3 + k, a, -0.2 + k * 0.7); s.bezierCurveTo(b - 0.01, -0.05, b + 0.01, 0.2, b - 0.01, 0.36 - k * 0.2); s.bezierCurveTo(b - 0.04, 0.56 - k, -b + 0.04, 0.56 - k, -b + 0.01, 0.36 - k * 0.2); s.bezierCurveTo(-b - 0.01, 0.2, -b + 0.01, -0.05, -a, -0.2 + k * 0.7); return s; };
  const round = (y, r) => { const c = new T.Path; c.absarc(0, y, r, 0, TAU); return c; }, press = (s, depth, bevel, up, bevelSegments) => new T.ExtrudeGeometry(s, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments, curveSegments: 20 }).rotateX(-PI / 2).translate(0, up, 0);
  const rim = edge(); rim.holes.push(new T.Path(edge(0.05).getPoints(20))); const web = edge(0.04); web.holes.push(round(0.325, 0.108), round(0, 0.085)); const lip = new T.Shape; lip.absarc(0, 0.325, 0.132, 0, TAU); lip.holes.push(round(0.325, 0.108));
  return join([[press(rim, 0.026, 0.02, 0.02, 5)], [press(web, 0.008, 0.006, 0.026, 1)], [press(lip, 0.012, 0.012, 0.03, 3)]]);
}
export const opening = (k = 1) => { const g = new T.ShapeGeometry(oval(0.255 * k, 0.2 * k), 48), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.5 + u.getX(i) / 0.51 / k, 0.5 + u.getY(i) / 0.4 / k); return g.rotateX(-PI / 2).translate(0, 0, 0.36); };
export const seam = () => ring(1, 0.028, 64).scale(0.258, 0.3, 0.203).translate(0, 0, 0.36);

export function spot(g, u, v) { // the point of the wall that carries the place u, v of the label
  const p = g.attributes.position, t = g.attributes.uv, n = p.count / (g.parameters.segments + 1), a = PI + u * TAU; let i = 1; while (i < n - 1 && t.getY(i) < v) i++;
  const k = (v - t.getY(i - 1)) / (t.getY(i) - t.getY(i - 1)), r = hypot(p.getX(i - 1), p.getZ(i - 1)) * (1 - k) + hypot(p.getX(i), p.getZ(i)) * k; return new T.Vector3(sin(a) * r, p.getY(i - 1) * (1 - k) + p.getY(i) * k, cos(a) * r);
}

// ---- fruit. Every piece is about 1 across
const shade = (g, f) => { const p = g.attributes.position, c = new T.Color, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { c.set(f(p.getX(i), p.getY(i), p.getZ(i), i)); c.toArray(a, i * 3); } g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
const mix = (a, b, t) => new T.Color(a).lerp(new T.Color(b), Math.min(1, Math.max(0, t)));
const smooth = g => { g.computeVertexNormals(); return g; };
function tube(path, radius, n, m, tint) { const g = new T.TubeGeometry(path, n, 1, m), p = g.attributes.position, c = new T.Vector3, v = new T.Vector3; for (let i = 0; i <= n; i++) { path.getPointAt(i / n, c); for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(radius(i / n, j / m)).add(c); p.setXYZ(k, v.x, v.y, v.z); } } smooth(g); return tint ? shade(g, (x, y, z, k) => tint(Math.floor(k / (m + 1)) / n)) : g; }
function slice(rind, pith, flesh, deep) { // a round of citrus with ten segments
  const out = [[lathe([[0, -0.085], [0.47, -0.085], [0.488, -0.084], [0.488, 0.084], [0.47, 0.085], [0, 0.085]], 72), pith, 10], [lathe([[0.484, -0.0855], [0.497, -0.084], [0.504, -0.078], [0.509, -0.045], [0.511, 0], [0.509, 0.045], [0.504, 0.078], [0.497, 0.084], [0.484, 0.0855]], 72), rind, 2]], s = new T.Shape, w = PI / 10 - 0.05;
  s.moveTo(0.075, 0); s.lineTo(cos(w) * 0.38, sin(w) * 0.38); s.quadraticCurveTo(cos(w) * 0.435, sin(w) * 0.435, cos(w * 0.6) * 0.436, sin(w * 0.6) * 0.436); s.quadraticCurveTo(0.45, 0, cos(w * 0.6) * 0.436, -sin(w * 0.6) * 0.436); s.quadraticCurveTo(cos(w) * 0.435, -sin(w) * 0.435, cos(w) * 0.38, -sin(w) * 0.38);
  for (let i = 0; i < 10; i++) out.push([shade(new T.ExtrudeGeometry(s, { depth: 0.17, bevelThickness: 0.018, bevelSize: 0.012, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, -0.085).rotateX(PI / 2), (x, y, z) => mix(deep, flesh, hypot(x, z) * 2.6)).rotateY(i / 10 * TAU), null, 1]);
  return join(out).scale(1.15, 1.15, 1.15);
}
const V = (...a) => new T.Vector3(...a);
function stalk() { // a rib of rhubarb: hollow along the top, ribbed below, cut at both ends
  const at = new T.CatmullRomCurve3([V(-0.62, -0.1, 0), V(-0.2, 0.05, 0), V(0.25, 0.06, 0), V(0.62, -0.08, 0)]), n = 30, m = 96, g = tube(at, (t, a) => { const q = Math.abs(((a + 0.25) % 1) - 0.5) * 2; return 0.2 * (1 - 0.34 * Math.exp(-q * q * 9) + 0.04 * Math.abs(cos(a * PI * 13)) * Math.min(1, q * 2.5)); }, n, m, t => mix('#b3083a', '#f0587c', t * 1.2 - 0.1));
  const end = i => { const p = g.attributes.position, c = at.getPointAt(i ? 1 : 0), w = at.getTangentAt(i ? 1 : 0).multiplyScalar(i ? 1 : -1), pos = [], nor = [], col = [], ix = []; [1, 0.9, 0.55, 0].forEach((k, a) => { for (let j = 0; j <= m; j++) { const v = V().fromBufferAttribute(p, (i ? n : 0) * (m + 1) + j).sub(c).multiplyScalar(k).add(c).addScaledVector(w, 0.004 + 0.012 * (1 - k)); pos.push(v.x, v.y, v.z); nor.push(w.x, w.y, w.z); new T.Color(['#e0486a', '#f3b9a0', '#d8e79a', '#eef3c4'][a]).toArray(col, col.length); if (a && j < m) { const b = a * (m + 1) + j, d = b - m - 1; ix.push(...(i ? [d, d + 1, b, b, d + 1, b + 1] : [d, b, d + 1, b, b + 1, d + 1])); } } });
    const e = new T.BufferGeometry; for (const [k, v, z] of [['position', pos, 3], ['normal', nor, 3], ['uv', new Float32Array(pos.length / 3 * 2), 2], ['color', col, 3]]) e.setAttribute(k, new T.Float32BufferAttribute(v, z)); e.setIndex(ix); return [e, null, 11]; };
  const ends = [end(0), end(1)]; return join([[g, null, 5], ...ends]); }
function pudding() { // turned out of its mould: soft edges, a slight slump, burnt sugar that has run down as far as it liked
  const rows = Array.from({ length: 26 }, (_, i) => { const t = i / 25; return [0.5 - 0.115 * t + 0.022 * sin(t * PI), -0.28 + 0.44 * t]; }), g = lathe([[0, -0.38], [0.25, -0.38], ...arc(0.41, -0.29, 0.09, -PI / 2, 0, 6), ...rows, ...arc(0.265, 0.18, 0.12, 0, PI / 2, 10), [0.2, 0.296], [0.1, 0.288], [0, 0.284]], 160), p = g.attributes.position;
  const lobe = (a, at, w, len) => { const d = Math.atan2(sin(a - at), cos(a - at)) / w; return len * Math.exp(-(d ** 4)); }, run = a => 0.17 - Math.max(lobe(a, 0.4, 0.3, 0.34), lobe(a, 1.5, 0.2, 0.15), lobe(a, 2.5, 0.27, 0.25), lobe(a, 3.7, 0.22, 0.4), lobe(a, 4.7, 0.3, 0.12), lobe(a, 5.5, 0.22, 0.22)) - 0.012 * sin(a * 3), sugar = [];
  const [cream, shadeOf, amber, burnt] = ['#f3cd74', '#e9b24e', '#9a3a08', '#4c1402'].map(c => new T.Color(c)), depth = [], turns = new Map, edge = a => { const key = Math.round(a * 1e4); if (!turns.has(key)) turns.set(key, [run(a), hypot(1, (run(a + 0.02) - run(a - 0.02)) / 0.018)]); return turns.get(key); }; // one answer for each column of points
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(z, x), r = hypot(x, z), [end, steep] = edge(a), over = (y - end) / steep, on = y > -0.37 ? ease(over * 28 + 0.5) : 0, k = 1 + 0.026 * cos(a * 12) * clamp01((0.2 - y) * 6) * clamp01(r * 8 - 2.6) + 0.018 * sin(a + 0.6) + 0.014 * on * clamp01(r * 6 - 1.5); sugar.push(on); depth.push(over); p.setXYZ(i, x * k, y + 0.016 * sin(a * 2) * r + 0.012 * on, z * k); }
  smooth(g); return join([[shade(g, (x, y, z, i) => mix(mix(cream, shadeOf, clamp01(-y * 2)), mix(amber, burnt, y > 0.16 ? 0.85 : clamp01(depth[i] * 9) * 0.85), sugar[i])), null, 6]]).scale(1.12, 1.12, 1.12);
}
const ease = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
const clamp01 = v => Math.min(1, Math.max(0, v));
function chilli() { const at = new T.CatmullRomCurve3([V(-0.62, 0.16, 0), V(-0.3, 0.12, 0), V(0.1, -0.02, 0.03), V(0.45, -0.1, 0), V(0.72, 0.1, -0.04)]), stem = new T.CatmullRomCurve3([V(-0.62, 0.163, 0), V(-0.74, 0.19, 0.01), V(-0.86, 0.27, 0.015), V(-0.93, 0.4, 0)]);
  // the skin has pinched in round the stalk and never grew quite straight
  const flesh = tube(at, (t, a) => (0.155 * Math.sqrt(Math.max(0, 1 - ((0.2 - t) / 0.2) ** 2 * (t < 0.2 ? 0.75 : 0))) * (t > 0.2 ? cos((t - 0.2) / 0.8 * PI / 2) ** 0.8 : 1) + 0.002) * (1 + 0.045 * cos(a * TAU * 3 + t * 5) * (1 - t) + 0.025 * sin(t * 23 + 3 * sin(a * TAU))), 56, 28, t => mix('#e81d0d', '#9c0803', t * 1.1));
  // the green cap is a thin collar with five worn points that lies on the shoulder of the fruit
  const cap = lathe([[0.03, 0.1], [0.05, 0.05], [0.085, 0.012], [0.12, -0.028], [0.143, -0.075], [0.15, -0.115], [0.142, -0.112], [0.1, -0.03]], 60), p = cap.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), low = clamp01(-y * 9); p.setY(i, y - 0.055 * low * (cos(a * 5 + 0.4 * sin(a * 2)) * 0.8 + 0.3 * sin(a * 3 + 1)) + 0.004 * cos(a * 10)); } smooth(cap).rotateZ(PI / 2 - 0.13).translate(-0.615, 0.162, 0);
  const cut = new T.SphereGeometry(0.044, 14, 8).scale(1, 0.35, 1).rotateZ(0.3).translate(-0.932, 0.402, 0);
  return join([[flesh, null, 9], [tube(stem, (t, a) => (0.028 + 0.05 * (1 - t) ** 6 + 0.016 * t ** 3) * (1 + 0.1 * cos(a * TAU * 5)), 18, 20, t => mix('#5e7f2a', '#86893f', t * t)), null, 4], [shade(cap, (x, y, z) => mix('#6f8f38', '#456a1f', clamp01((x + 0.68) * 7))), null, 4], [cut, '#c9b67c', 4]]); }
function berry(skin, seam, tail) { // veins from pole to pole, and the dry flower still on it
  const g = shade(new T.SphereGeometry(0.42, 72, 40).scale(1, 1.08, 1), (x, y, z) => { const a = Math.atan2(z, x) / TAU * 12 + 0.12 * sin(y * 9), d = Math.abs(a - Math.round(a)); return mix(seam, skin, 0.35 + d * 5 + Math.abs(y) * 0.5); });
  const dry = Array.from({ length: 6 }, (_, i) => { const b = 0.09 + 0.05 * sin(i * 2.4), h = 0.2 + 0.05 * cos(i * 1.7), path = new T.CatmullRomCurve3([V(0.035, 0.43, 0), V(0.05, 0.5, 0), V(b, 0.43 + h * 0.8, 0.02), V(b + 0.07, 0.43 + h * 0.8, -0.02)]); return [tube(path, t => 0.032 * (1 - t) ** 0.7 + 0.004, 10, 7).rotateY(i / 6 * TAU), i % 2 ? tail : mix(tail, '#e0b98a', 0.35), 4]; });
  return join([[g, null, 3], [lathe([[0.09, 0.42], [0.075, 0.455], [0.04, 0.46], [0, 0.45]], 16), tail, 4], ...dry, [tube(new T.CatmullRomCurve3([V(0, -0.44, 0), V(0.02, -0.52, 0), V(0.07, -0.62, 0.02)]), t => 0.018 + 0.012 * t * t, 8, 8), '#7f9a3a', 4]]); }
function blade() { const g = new T.PlaneGeometry(1, 1, 36, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getX(i) + 0.5, s = p.getY(i) * 2, w = 0.36 * sin(PI * t ** 0.8) ** 0.75 * (1 + 0.07 * (Math.abs(((t * 9) % 1) - 0.5) * 2 - 0.5) * Math.abs(s)); p.setXYZ(i, (t - 0.5) * 1.25, s * w, Math.abs(s) * w * 0.5 - 0.22 * (t - 0.5) ** 2 * 4 * 0.5 + 0.009 * sin((t * 9 - Math.abs(s) * 1.6) * TAU) * Math.abs(s)); }
  smooth(g); return shade(g, (x, y, z, i) => mix('#1c8a45', '#2f9f55', 0.5 + 0.5 * sin((i % 37) / 36 * 14))); }
function wheel() { const pts = []; for (let a = 0; a <= TAU * 3.6; a += 0.22) { const r = 0.09 + a * 0.0195; pts.push(V(cos(a) * r, sin(a) * r, 0)); } const g = tube(new T.CatmullRomCurve3(pts), t => 0.058 * Math.min(1, (1 - t) * 60 + 0.35), 190, 12, t => mix('#170b1c', '#241129', t)); return join([[g, null, 8], [new T.SphereGeometry(0.1, 24, 16).scale(1, 1, 0.8), '#ef6ec0', 6]]).scale(1.1, 1.1, 1.3); }
// a crystal: flat faces that never quite match, broken corners, edges worn a little. Every face is a plane, near an edge two of them blend
function chunk(size, faces, chips, wear, n, seed) { const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, planes = []; for (let i = 0; i < 10; i++) rnd();
  for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) planes.push([V(x + (rnd() - 0.5) * faces, y + (rnd() - 0.5) * faces, z + (rnd() - 0.5) * faces).normalize(), (1 + (rnd() - 0.5) * faces * 2) / 2]);
  for (let i = 0; i < chips; i++) { const v = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5); for (const k of ['x', 'y', 'z']) v[k] = Math.sign(v[k]) * (0.25 + Math.abs(v[k])); if (rnd() < 0.5) v[['x', 'y', 'z'][i % 3]] *= 0.15; v.normalize(); planes.push([v, 0.5 * (Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z)) * (0.78 + 0.14 * rnd())]); }
  const g = cube(1, 0.06, n), p = g.attributes.position, m = g.attributes.normal, d = V(), a = V(); for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); let sum = 0; a.set(0, 0, 0); for (const [v, h] of planes) { const t = v.dot(d) / h; if (t > 0) { sum += t ** wear; a.addScaledVector(v, t ** (wear - 1) / h); } } d.multiplyScalar(size * sum ** (-1 / wear)); a.normalize(); p.setXYZ(i, d.x, d.y, d.z); m.setXYZ(i, a.x, a.y, a.z); } return g; }
function salt() { // coarse sea salt: blocks grown into each other, nearly but not quite in line, a corner gone here and there
  const out = []; let q = 77; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 6; i++) rnd();
  for (const [s, x, y, z, a, b, c] of [[0.56, 0, 0, 0, 1.12, 0.84, 1], [0.38, 0.27, 0.13, 0.12, 1, 1.15, 0.8], [0.34, -0.27, -0.1, 0.15, 0.9, 1.1, 1.1], [0.3, -0.12, 0.25, -0.1, 1.3, 0.8, 1], [0.27, 0.16, -0.24, 0.2, 1, 0.9, 1.2], [0.2, 0.34, -0.16, -0.17, 1, 1, 1], [0.13, -0.3, 0.2, 0.2, 1.2, 1, 0.9]]) out.push([chunk(s, 0.09, 3, 30, s > 0.3 ? 6 : 4, 100 + Math.round(s * 900)).scale(a, b, c).rotateX((rnd() - 0.5) * 0.3).rotateY((rnd() - 0.5) * 0.4).translate(x, y, z), '#eef3f5', 7]);
  return join(out); }
const leaf = () => join([[blade(), null, 12]]);
export const ice = () => chunk(0.85, 0.1, 3, 13, 9, 5); // half melted: soft edges, faces a little out of true
export function cube(s, r, n = 5) { const g = new T.BoxGeometry(s, s, s, n * 2, n * 2, n * 2), p = g.attributes.position, m = g.attributes.normal, h = s / 2 - r, v = V(), c = V(); // most of the grid goes to the rounded edge
  const bend = x => { const t = x / s * 2, a = Math.abs(t); return Math.sign(t) * (a < 1 / n ? a * n * h : h + r * Math.tan((a - 1 / n) / (1 - 1 / n) * PI / 4)); };
  for (let i = 0; i < p.count; i++) { v.set(bend(p.getX(i)), bend(p.getY(i)), bend(p.getZ(i))); c.copy(v).clampScalar(-h, h); v.sub(c); if (v.lengthSq() < 1e-9) v.fromBufferAttribute(m, i); v.normalize(); m.setXYZ(i, v.x, v.y, v.z); c.addScaledVector(v, r); p.setXYZ(i, c.x, c.y, c.z); } return g; }
export const FRUIT = {
  rhubarb: [stalk, pudding], orange: [() => slice('#f56a00', '#ffe6c2', '#ff8f0a', '#ff6a00'), chilli], gooseberry: [() => berry('#79b51f', '#e4ffa0', '#7a4a1a'), leaf],
  currant: [() => berry('#220a45', '#2c0f58', '#7d5236'), wheel], lemon: [() => slice('#ffd800', '#fffbe0', '#ffee5e', '#ffe122'), salt],
};
export const LABEL_SHAPE = H / W;
