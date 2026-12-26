// What is in the can, as things you can see: the fruit, the kick and the ice, with the shaders that make them look wet, matt or clear. Loaded after the first picture. Taken from our own earlier drink page; the bunch, the plum, the sprig and the crystals are new.
import * as T from './vendor/three.module.min.js';
const { PI, sin, cos, hypot } = Math, TAU = PI * 2;
const arc = (cx, cy, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [cx + cos(t) * r, cy + sin(t) * r]; });
function lathe(points, around) { return new T.LatheGeometry(points.filter((a, i) => !i || hypot(a[0] - points[i - 1][0], a[1] - points[i - 1][1]) > 1e-5).map(a => new T.Vector2(...a)), around, PI, TAU); }
function join(parts) { // [geometry, colour?, sort of food], one piece out of many
  const out = { position: [], normal: [], uv: [], color: [], sort: [] }, index = []; let n = 0; const c = new T.Color();
  for (const [g, tint, sort] of parts) { c.set(tint ?? '#fff'); const a = g.attributes, m = a.position.count; for (const k of ['position', 'normal', 'uv']) for (const v of a[k].array) out[k].push(v); for (let i = 0; i < m; i++) out.sort.push(sort); for (let i = 0; i < m; i++) a.color && !tint ? out.color.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i)) : out.color.push(c.r, c.g, c.b); if (g.index) for (const i of g.index.array) index.push(i + n); else for (let i = 0; i < m; i++) index.push(i + n); n += m; g.dispose(); }
  const g = new T.BufferGeometry; for (const k in out) g.setAttribute(k, new T.Float32BufferAttribute(out[k], k === 'uv' ? 2 : k === 'sort' ? 1 : 3)); g.setIndex(index); return g;
}
// every piece is about 1 across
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
  const at = new T.CatmullRomCurve3([V(-0.62, -0.1, 0), V(-0.2, 0.05, 0), V(0.25, 0.06, 0), V(0.62, -0.08, 0)]), n = 30, m = 96, g = tube(at, (t, a) => { const q = Math.abs(((a + 0.25) % 1) - 0.5) * 2; return 0.2 * (1 - 0.34 * Math.exp(-q * q * 9) + 0.04 * Math.abs(cos(a * PI * 13)) * Math.min(1, q * 2.5) + 0.022 * sin(t * 7 + a * TAU) + 0.012 * sin(t * 17 + a * TAU * 2 + 1)); }, n, m, t => t > 0.7 ? mix('#a5122f', '#9a5a34', (t - 0.7) * 1.8) : mix('#74041f', '#a5122f', t * 1.45));
  for (const i of [0, n]) for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j, a = j / m * TAU, p = g.attributes.position; p.setX(k, p.getX(k) + 0.026 * sin(a + i) + 0.003 * sin(a * 5 + i)); }
  const end = i => { const p = g.attributes.position, c = at.getPointAt(i ? 1 : 0), w = at.getTangentAt(i ? 1 : 0).multiplyScalar(i ? 1 : -1), pos = [], nor = [], col = [], ix = []; [1, 0.9, 0.55, 0].forEach((k, a) => { for (let j = 0; j <= m; j++) { const v = V().fromBufferAttribute(p, (i ? n : 0) * (m + 1) + j).sub(c).multiplyScalar(k).add(c).addScaledVector(w, 0.004 + 0.012 * (1 - k)); pos.push(v.x, v.y, v.z); nor.push(w.x, w.y, w.z); new T.Color(['#c93458', '#e08a86', '#c9d487', '#dbe3a6'][a]).toArray(col, col.length); if (a && j < m) { const b = a * (m + 1) + j, d = b - m - 1; ix.push(...(i ? [d, d + 1, b, b, d + 1, b + 1] : [d, b, d + 1, b, b + 1, d + 1])); } } });
    const e = new T.BufferGeometry; for (const [k, v, z] of [['position', pos, 3], ['normal', nor, 3], ['uv', new Float32Array(pos.length / 3 * 2), 2], ['color', col, 3]]) e.setAttribute(k, new T.Float32BufferAttribute(v, z)); e.setIndex(ix); return [e, null, 11]; };
  const ends = [end(0), end(1)]; return join([[g, null, 5], ...ends]); }
function pudding() { // turned out of its mould: soft edges, a slight slump, burnt sugar that has run down as far as it liked
  const rows = Array.from({ length: 26 }, (_, i) => { const t = i / 25; return [0.5 - 0.115 * t + 0.022 * sin(t * PI), -0.28 + 0.44 * t]; }), g = lathe([[0, -0.38], [0.25, -0.38], ...arc(0.41, -0.29, 0.09, -PI / 2, 0, 6), ...rows, ...arc(0.265, 0.18, 0.12, 0, PI / 2 - 0.2, 10), [0.24, 0.309], [0.19, 0.321], [0.13, 0.33], [0.06, 0.335], [0, 0.336]], 160), p = g.attributes.position;
  const lobe = (a, at, w, len) => { const d = Math.atan2(sin(a - at), cos(a - at)) / w; return len * Math.exp(-(d ** 4)); }, run = a => 0.17 - Math.max(lobe(a, 0.4, 0.3, 0.34), lobe(a, 1.5, 0.2, 0.15), lobe(a, 2.5, 0.27, 0.25), lobe(a, 3.7, 0.22, 0.4), lobe(a, 4.7, 0.3, 0.12), lobe(a, 5.5, 0.22, 0.22)) - 0.012 * sin(a * 3), sugar = [];
  const [cream, shadeOf, amber, burnt] = ['#dfa93f', '#cc8a26', '#86200a', '#480a05'].map(c => new T.Color(c)), depth = [], turns = new Map, edge = a => { const key = Math.round(a * 1e4); if (!turns.has(key)) turns.set(key, [run(a), hypot(1, (run(a + 0.02) - run(a - 0.02)) / 0.018)]); return turns.get(key); }; // one answer for each column of points
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(z, x), r = hypot(x, z), [end, steep] = edge(a), over = (y - end) / steep, on = y > -0.37 ? ease(over * 28 + 0.5) : 0, k = 1 + 0.026 * cos(a * 12) * clamp01((0.2 - y) * 6) * clamp01(r * 8 - 2.6) + 0.018 * sin(a + 0.6) + 0.011 * sin(a * 5 + y * 14) * sin(y * 11 + a * 2) + 0.014 * on * clamp01(r * 6 - 1.5); sugar.push(on); depth.push(over); p.setXYZ(i, x * k, y + 0.016 * sin(a * 2) * r + 0.012 * on, z * k); }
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
  smooth(g); return shade(g, (x, y, z, i) => mix('#0a5a2c', '#1f8a48', 0.5 + 0.5 * sin((i % 37) / 36 * 14))); }
// a crystal: flat faces that never quite match, broken corners, edges worn a little. Every face is a plane, near an edge two of them blend
function chunk(size, faces, chips, wear, n, seed) { const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, planes = []; for (let i = 0; i < 10; i++) rnd();
  for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) planes.push([V(x + (rnd() - 0.5) * faces, y + (rnd() - 0.5) * faces, z + (rnd() - 0.5) * faces).normalize(), (1 + (rnd() - 0.5) * faces * 2) / 2]);
  for (let i = 0; i < chips; i++) { const v = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5); for (const k of ['x', 'y', 'z']) v[k] = Math.sign(v[k]) * (0.25 + Math.abs(v[k])); if (rnd() < 0.5) v[['x', 'y', 'z'][i % 3]] *= 0.15; v.normalize(); planes.push([v, 0.5 * (Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z)) * (0.78 + 0.14 * rnd())]); }
  const g = cube(1, 0.06, n), p = g.attributes.position, m = g.attributes.normal, d = V(), a = V(); for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); let sum = 0; a.set(0, 0, 0); for (const [v, h] of planes) { const t = v.dot(d) / h; if (t > 0) { sum += t ** wear; a.addScaledVector(v, t ** (wear - 1) / h); } } d.multiplyScalar(size * sum ** (-1 / wear)); a.normalize(); p.setXYZ(i, d.x, d.y, d.z); m.setXYZ(i, a.x, a.y, a.z); } return g; }
function salt() { // coarse sea salt: blocks grown into each other, nearly but not quite in line, a corner gone here and there
  const out = []; let q = 77; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 6; i++) rnd();
  for (const [s, x, y, z, a, b, c] of [[0.56, 0, 0, 0, 1.12, 0.84, 1], [0.38, 0.27, 0.13, 0.12, 1, 1.15, 0.8], [0.34, -0.27, -0.1, 0.15, 0.9, 1.1, 1.1], [0.3, -0.12, 0.25, -0.1, 1.3, 0.8, 1], [0.27, 0.16, -0.24, 0.2, 1, 0.9, 1.2], [0.2, 0.34, -0.16, -0.17, 1, 1, 1], [0.13, -0.3, 0.2, 0.2, 1.2, 1, 0.9]]) out.push([chunk(s, 0.09, 3, 30, s > 0.3 ? 6 : 4, 100 + Math.round(s * 900)).scale(a, b, c).rotateX((rnd() - 0.5) * 0.3).rotateY((rnd() - 0.5) * 0.4).translate(x, y, z), '#eef3f5', 7]);
  return join(out); }
export const ice = () => chunk(0.85, 0.1, 3, 13, 9, 5); // half melted: soft edges, faces a little out of true
function cube(s, r, n = 5) { const g = new T.BoxGeometry(s, s, s, n * 2, n * 2, n * 2), p = g.attributes.position, m = g.attributes.normal, h = s / 2 - r, v = V(), c = V(); // most of the grid goes to the rounded edge
  const bend = x => { const t = x / s * 2, a = Math.abs(t); return Math.sign(t) * (a < 1 / n ? a * n * h : h + r * Math.tan((a - 1 / n) / (1 - 1 / n) * PI / 4)); };
  for (let i = 0; i < p.count; i++) { v.set(bend(p.getX(i)), bend(p.getY(i)), bend(p.getZ(i))); c.copy(v).clampScalar(-h, h); v.sub(c); if (v.lengthSq() < 1e-9) v.fromBufferAttribute(m, i); v.normalize(); m.setXYZ(i, v.x, v.y, v.z); c.addScaledVector(v, r); p.setXYZ(i, c.x, c.y, c.z); } return g; }
const ball = (r, a, b) => shade(new T.SphereGeometry(r, 30, 20), (x, y) => mix(a, b, 0.5 + y / r * 0.5 + 0.2 * sin(x * 31)));
function bunch() { // black grapes: tight on the stalk, no two quite the same size
  const out = []; let q = 41; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 6; i++) rnd();
  for (const [y, r, n] of [[0.34, 0.27, 5], [0.02, 0.25, 4], [-0.27, 0.14, 3], [-0.56, 0.01, 1]]) for (let i = 0; i < n; i++) { const a = (i + rnd() * 0.3) / n * TAU + y * 5; out.push([ball(0.185 + 0.03 * rnd(), '#1a0a35', '#5a2f9c').scale(1, 1.24, 1).rotateZ((rnd() - 0.5) * 0.9).translate(cos(a) * r, y + (rnd() - 0.5) * 0.07, sin(a) * r), null, 3]); }
  out.push([tube(new T.CatmullRomCurve3([V(0, 0.2, 0), V(0.01, 0.66, 0.01), V(0.12, 0.98, 0)]), t => 0.032 + 0.016 * t ** 4, 14, 9, t => mix('#5f6a2c', '#7c6b3e', t)), null, 4]); return join(out).scale(1.08, 1.08, 1.08);
}
function plum() { // one crease from the stalk down, and the grey bloom that a thumb rubs off
  const g = new T.SphereGeometry(0.46, 72, 48), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 - 0.075 * Math.exp(-a * a * 26) * clamp01(1.2 - Math.abs(y) * 0.8) - 0.09 * Math.exp(-(x * x + z * z) * 90) * (y > 0 ? 1 : 0.4); p.setXYZ(i, x * k, y * k * 1.05, z * k); }
  smooth(g); return join([[shade(g, (x, y, z) => mix('#3b0a34', '#a01d52', clamp01(0.25 + 0.6 * sin(x * 3 + 1) * cos(y * 3)))), null, 3], [tube(new T.CatmullRomCurve3([V(0, 0.4, 0), V(0.01, 0.55, 0), V(0.07, 0.68, 0.02)]), t => 0.026 + 0.014 * t ** 3, 10, 9), '#6d5a34', 4]]);
}
function sprig() { // the top of a stalk of mint: a pair of leaves, a pair across it, one at the tip
  const out = []; for (const [y, turn, up, size] of [[-0.3, 0.2, 0.25, 0.62], [-0.3, 0.2 + PI, 0.35, 0.58], [0, 1.6, 0.6, 0.5], [0, 1.6 + PI, 0.5, 0.52], [0.2, 0.7, 1.15, 0.36], [0.2, 0.7 + PI, 1.1, 0.34]]) out.push([blade().translate(0.64, 0, 0).rotateX(-PI / 2).rotateZ(up).scale(size, size, size).rotateY(turn).translate(0, y, 0), null, 12]);
  out.push([tube(new T.CatmullRomCurve3([V(0.05, -0.75, 0), V(0, -0.3, 0), V(0, 0.22, 0)]), t => 0.034 - 0.016 * t, 16, 9), '#3d8a55', 4]); return join(out);
}
function crystals() { // menthol: long clear needles grown out of one root
  return join([[0.2, 1.05, 0, 0, 1], [0.15, 0.8, 0.5, 0.4, 2], [0.14, 0.76, -0.55, 0.2, 3], [0.12, 0.66, 0.15, -0.6, 4], [0.11, 0.6, -0.25, 0.65, 5], [0.09, 0.5, 0.95, -0.2, 6], [0.08, 0.44, -0.95, -0.35, 7]].map(([w, h, a, b, n]) => [chunk(1, 0.08, 4, 26, 6, 60 + n * 71).scale(w, h, w).rotateY(n).translate(0, h * 0.42, 0).rotateZ(a).rotateX(b).translate(0, -0.42, 0), '#e6fbfa', 7]));
}
export const FOOD = { // the fruit, then the kick
  scald: [() => slice('#d83c06', '#e5a87c', '#c81a08', '#6a0210'), chilli], wince: [() => slice('#e6b400', '#e6d48a', '#efca22', '#cf9c08'), salt], bruise: [bunch, plum],
  numb: [() => slice('#2f7d12', '#cbdc98', '#8fbf2c', '#579a14'), crystals], flinch: [() => berry('#5a9422', '#bcd878', '#5e3812'), sprig], welt: [stalk, pudding],
};
// What a camera sees close up on each kind of food. sort: 1 flesh of citrus, 2 its peel, 3 berry, 4 leaf, 5 rhubarb, 6 pudding, 7 salt, 8 liquorice, 9 chilli, 10 pith, 11 cut end of a stalk, 12 leaf with veins
const NOISE = `
float hash(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float cells(vec2 x, out float id){ vec2 i = floor(x), f = fract(x); float a = 9., b = 9.; for(int u=-1;u<2;u++) for(int v=-1;v<2;v++){ vec2 g = vec2(u,v), o = vec2(hash(vec3(i+g,1.)),hash(vec3(i+g,7.))); float d = length(g+o-f); if(d<a){ b = a; a = d; id = o.x; } else b = min(b,d); } return b-a; }
`;
const BEND = `
vec3 bend(vec3 n, float h){ vec3 v = -vViewPosition, x = dFdx(v), y = dFdy(v), a = cross(y,n), b = cross(n,x); float d = dot(x,a); vec3 g = sign(d)*(dFdx(h)*a + dFdy(h)*b); return normalize(abs(d)*n - g); }
`;
// the lid: the brush leaves fine scratches that pull every highlight into a streak, rings and a score line are pressed in, water stands on it, and no light reaches the bottom of the groove
const RELIEF = `float gap = 1.;
#ifdef USE_MAP
{ vec2 p = (vMapUv-.5)*1.72; float r = length(p), flat_ = step(r,.66), px = fwidth(r)*1.5; gap = mix(1., .3, smoothstep(.05,.0,abs(r-.704)))*mix(1.,.6,smoothstep(.09,.0,abs(r-.76)));
  float o = length((p-vec2(0.,.36))/vec2(.268,.213)), well = length((p-vec2(0.,-.02))/vec2(.17,.2)); float high = (.005*smoothstep(.02,.0,abs(r-.608)) - .006*smoothstep(.035,.0,abs(o-1.)) - .007*smoothstep(1.12,.9,well))*smoothstep(.02,.006,px)*flat_;
  normal = bend(normal, high); float line = noise(vec3(p.x*5.,p.y*420.,2.))-.5; normal = normalize(normal + (viewMatrix*vec4(0.,0.,1.,0.)).xyz*line*.13*flat_*smoothstep(.006,.0015,px));
#ifdef FINE
  vec2 w = texture2D(wetMap, p*.55+.31).xy*2.-1.; w *= flat_*smoothstep(.0002,.002,dot(w,w)); normal = normalize(normal + (viewMatrix*vec4(w.x,0.,-w.y,0.)).xyz*.9);
#endif
}
#endif`;
const SKIN = `uniform sampler2D behind; varying vec4 vPlace; varying float vSort; varying vec3 vAt; varying vec2 vRun;` + NOISE + BEND + `
float px, syrup = 0., matt = 0., clear1 = 0.; float fade(float f){ return smoothstep(.42,.12,f*px); } // detail finer than a pixel is left out, or it sparkles
void skin(inout vec3 c, inout float high, inout float gloss, inout float wet, inout float thin){ vec3 p = vAt; int s = int(vSort+.5); float r = length(p.xz), id = 0.; px = length(fwidth(p))*.7;
  if(s==1){ float a = atan(p.z,p.x), e = cells(vec2(a*(9.+8.*r), r*7.+2.*noise(vec3(a*9.,r*3.,2.))), id); high = .016*fade(58.)*smoothstep(0.,.4,e); c = mix(c*1.06+.03, c*(.8+.3*id), smoothstep(.02,.22,e)*fade(26.)); gloss = .16; wet = 1.; thin = .85; }
  else if(s==2){ float n = noise(p*34.); high = -.01*fade(34.)*smoothstep(.55,.9,n); c *= .9+.16*noise(p*9.); gloss = .4+.12*n; wet = .22; thin = .45; }
  else if(s==3){ float n = noise(p*5.), m = noise(p*60.); float dusk = smoothstep(.35,.12,c.g), bloom = smoothstep(.3,.8,n)*(.12+.1*noise(p*vec3(3.,17.,3.)))+dusk*(.03+.2*smoothstep(.35,.8,noise(p*6.+3.))); /* dark fruit is dusty: a dull bloom, rubbed off in places */ c = mix(c, mix(vec3(.62,.66,.86),vec3(.17,.16,.27),dusk), bloom*(1.-r*(1.-.6*dusk))); high = .0006*fade(60.)*m; gloss = min(.72,.2+bloom*1.6); wet = max(.05,1.-3.2*bloom); thin = .5-.25*dusk; }
  else if(s==4){ float n = noise(p*vec3(26.,26.,26.)), v = noise(vec3(p.x*70.,p.y*20.,p.z*70.)); high = .006*fade(26.)*n+.003*fade(70.)*v; c *= .8+.34*n; gloss = .48; wet = .18; thin = .95; }
  else if(s==12){ float S = abs(vRun.y-.5)*2., q = vRun.x*9.-S*1.6, w = fwidth(q)*.7, rib = 1.-smoothstep(.03,.075,S), vein = max(rib, (1.-smoothstep(.02+w,.07+w,.5-abs(fract(q)-.5)))*(1.-.5*S)), e = cells(vRun*vec2(46.,26.), id); float net = smoothstep(0.,.3,e), n = noise(p*9.); c *= .72+.3*n+.2*mix(.7,net,fade(40.)); c = mix(c, vec3(.2,.44,.13), .6*vein); high = .012*fade(16.)*(.5-.5*cos(q*6.283)) + .004*fade(40.)*net + .01*rib; gloss = .44; wet = .3; thin = .95; }
  else if(s==5){ float fib = noise(vec3(vRun.y*150.,vRun.x*5.,3.)), big = noise(vec3(vRun.y*42.,vRun.x*2.5,8.)); high = .006*fade(110.)*fib+.01*fade(36.)*big; fib = mix(.5,fib,fade(110.)); float thread = smoothstep(.6,.78,noise(vec3(vRun.y*84.,vRun.x*2.2,5.)))*fade(60.), blush = noise(p*vec3(2.6,5.,5.)+2.); /* red lies in streaks along the threads, the flesh between them is paler and greener, the skin is scuffed here and there */ c *= .5+.36*fib+.5*big; c = mix(c, c*vec3(1.15,2.6,1.5)+vec3(.03,.028,.006), .5*thread); c = mix(c, vec3(.2,.21,.05), .5*smoothstep(.5,.85,big)*smoothstep(.5,1.,vRun.x+.3*blush)); c *= mix(vec3(.5,.4,.48), vec3(1.2,1.1,1.05), smoothstep(.2,.75,blush)); float scuff = smoothstep(.7,.86,noise(p*vec3(7.,19.,19.)+4.)); c = mix(c, vec3(.13,.05,.03), scuff*.3); high += .005*fade(60.)*thread; gloss = .4+.16*big+.2*scuff; wet = .2*(1.-scuff); thin = .2; }
  else if(s==6){ // custard is matt and lets light in, with the pores of its bubbles; burnt sugar is thin glass over it
    float sugar = smoothstep(.62,.3,c.g/max(c.r,.001)), n = noise(p*14.), h = smoothstep(.74,.86,noise(p*40.)); float pore = smoothstep(.72,.84,noise(p*23.+9.)); syrup = sugar; high = (1.-sugar)*(.006*fade(14.)*n-.008*fade(40.)*h-.014*fade(23.)*pore)+sugar*.03*noise(p*4.+2.); c *= mix(.7+.2*noise(p*5.)+.06*noise(p*17.)-(.12*h*fade(40.)+.16*pore*fade(23.)), .85+.4*noise(p*4.), sugar); c = mix(c, c*vec3(1.05,.86,.62), (1.-sugar)*.35*noise(p*3.+4.)); gloss = mix(.62+.14*n,.16,sugar); wet = mix(.05,1.,sugar); thin = mix(.95,.3,sugar); }
  else if(s==7){ // clear salt with milky veils inside: most of what you see is the light of the page coming through
    float n = noise(p*19.), m = noise(p*70.), veil = smoothstep(.35,.75,noise(p*vec3(5.,9.,5.))*.7+.3*noise(p*17.)); high = .004*fade(19.)*n+.002*fade(70.)*m; clear1 = 1.-.55*veil; c *= mix(.04,.34,veil); gloss = .1+.3*veil; wet = .75; thin = .3; }
  else if(s==8){ float n = noise(vec3(vRun.x*300.,vRun.y*9.,1.)), g = .5+.5*cos(vRun.y*75.4); high = .01*fade(30.)*g+.0015*fade(60.)*n; g = mix(.5,g,fade(30.)); c *= .75+.4*g; gloss = .4; wet = .5; thin = .05; }
  else if(s==9){ float n = noise(vec3(p.x*3.,p.y*14.,p.z*14.)), w = noise(vec3(p.x*52.,p.y*9.,p.z*9.)), k = smoothstep(-.3,-.55,p.x); high = .016*n+.004*w*k*fade(52.); c *= .78+.3*n; gloss = .2+.12*noise(p*6.); wet = 1.; thin = .32; }
  else if(s==10){ float n = noise(p*40.); high = .006*fade(40.)*n; c *= .92+.1*n; gloss = .6; wet = .15; thin = .5; }
  else if(s==11){ float e = cells(vec2(p.y,p.z)*46., id); /* cut with a knife: matt, the ends of its threads as darker dots, drier towards the skin */ float dot1 = smoothstep(.42,.75,e)*smoothstep(.45,.6,id), m = noise(p*vec3(1.,9.,9.)+3.); high = .004*fade(46.)*smoothstep(0.,.3,e)-.003*fade(19.)*dot1+.008*m; matt = 1.; c *= vec3(.5,.46,.22)*(.2+.12*mix(.7,smoothstep(0.,.25,e),fade(46.))+.34*m)*(1.-.22*dot1*fade(19.)); gloss = .78; wet = .04; thin = .3; } }
`;
const iceShape = `
varying vec3 vAt, vFrom, vN, vV, vW;
void main(){ mat4 m = modelMatrix*instanceMatrix; vAt = position; vN = normal; vec4 w = m*vec4(position,1.); vFrom = (inverse(m)*vec4(cameraPosition,1.)).xyz; vW = normalize(mat3(m)*normal); vV = normalize(w.xyz-cameraPosition); gl_Position = projectionMatrix*viewMatrix*w; }`;
// a ray goes in, bends, crosses the cloudy heart and two cracks, and leaves by a far face whose edges it lights up
const iceInk = `
uniform vec3 page; varying vec3 vAt, vFrom, vN, vV, vW;` + NOISE + `
float box(vec3 r, vec3 d, float w, float h){ vec3 s = normalize(cross(vec3(0.,1.,0.),d)), u = cross(d,s); float f = dot(r,d); vec2 q = abs(vec2(dot(r,s),dot(r,u))/max(f,.01)); return step(0.,f)*smoothstep(w,w*.75,q.x)*smoothstep(h,h*.85,q.y); }
void main(){ vec3 n = normalize(vN), n2 = normalize(n + .22*(vec3(noise(vAt*9.),noise(vAt*9.+7.),noise(vAt*9.+19.))-.5)); vec3 d = refract(normalize(vAt-vFrom), n2, .763); const float H = .425; vec3 far = (sign(d)*H-vAt)/d; float t = min(far.x,min(far.y,far.z)); vec3 e = vAt+d*t, q = abs(e)/H;
  float second = q.x+q.y+q.z-max(q.x,max(q.y,q.z))-min(q.x,min(q.y,q.z)); float side = far.y<=t+1e-4 ? .15 : far.x<=t+1e-4 ? .55 : 1.;
  float line = smoothstep(.80,.93,second)*smoothstep(1.02,.95,second), cloud = 0.; for(int i=1;i<6;i++){ vec3 x = vAt+d*t*float(i)/6.; cloud += exp(-dot(x*vec3(1.,.8,1.),x)*22.)*(.35+1.1*noise(x*vec3(26.,9.,26.))); } cloud *= t*.3;
  float crack = 0.; for(int i=0;i<2;i++){ vec3 k = i==0 ? normalize(vec3(.8,.35,-.5)) : normalize(vec3(-.3,.75,.6)); float at = ((i==0?.07:-.1)+.05*noise(vAt*5.)-dot(k,vAt))/dot(k,d); vec3 x = vAt+d*at; float f = noise(x*8.+float(i)*9.), g = noise(x*31.); if(at>0.&&at<t) crack += smoothstep(.5,.66,f)*(.06+.5*g*g)+.55*smoothstep(.022,.0,abs(f-.5)); }
  vec3 r = reflect(normalize(vV), normalize(vW + .1*(n2-n))); float fres = .03+.97*pow(1.-saturate(-dot(normalize(vV),normalize(vW))),4.), spec = box(r,normalize(vec3(-.9,.2,.35)),.42,1.1)+.8*box(r,normalize(vec3(.75,.1,-.6)),.3,1.4)+.9*box(r,normalize(vec3(-.2,.95,.3)),.8,.35);
  vec3 deep = page*page*vec3(.5,.62,.7), pale = page*.9+vec3(.16,.2,.21), body = mix(deep, pale, side); float a = .14+.3*(1.-side)+.1*side; float bent = smoothstep(.62,.82,second)*smoothstep(.95,.86,second); body = mix(body, deep, bent*.8); a = max(a, bent*.42); vec3 c = body;
  float airy = 0.; for(int i=0;i<2;i++){ vec3 x = (vAt+d*t*(.35+.3*float(i)))*vec3(17.,7.,17.), g = fract(x)-.5; float h = hash(floor(x)+float(i)*5.); airy += step(.8,h)*smoothstep(.2*h,.1*h,length(g.xz))*smoothstep(.5,.3,abs(g.y)); }
  float w = saturate(cloud+crack*.6+line*.55+airy*.45); c = mix(c, pale*1.35, w); a = mix(a, .8, w); float s = saturate(spec*(.3+fres*2.2)+fres*.6); c = mix(c, vec3(.74,.8,.81), s*.85); a = max(a, s);
  gl_FragColor = vec4(c,a);
  #include <colorspace_fragment>
}`;
const seen = `float turned = 1. - saturate(dot(normal, normalize(vViewPosition))); if(clear1 > 0.){ /* clear: the world behind, bent by each face, dark where it is seen from its side, and gathered at the foot */ vec3 far = texture2D(behind, clamp(vPlace.xy/vPlace.w*.5+.5-normal.xy*.16,.01,.99), 1.).rgb; outgoingLight += (far*.9+page*.12)*clear1*(.16+1.1*pow(1.-turned,1.6)+.5*pow(saturate(-normal.y),3.)); } outgoingLight += page * (1.-.8*syrup) * (.03 + .24*pow(turned,3.)) * (.65 - .35*normal.y);\n#include <opaque_fragment>`;
export function food(m, page, lamps, behind) { // page: the colour of the world behind it, lamps: what the one room of light means for things without a flavour
  m.customProgramCacheKey = () => 'food'; m.onBeforeCompile = s => { s.uniforms.page = page; s.uniforms.behind = behind; Object.assign(s.uniforms, lamps.uniforms); let f = 'uniform vec3 page;\n' + s.fragmentShader;
    s.vertexShader = 'attribute float sort; varying vec4 vPlace; varying float vSort; varying vec3 vAt; varying vec2 vRun;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSort = sort; vAt = position; vRun = uv;').replace('#include <project_vertex>', '#include <project_vertex>\nvPlace = gl_Position;'); f = f.replace('void main() {', SKIN + 'void main() {')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat high = 0., gloss = .35, wet = .6, thin = .3; skin(diffuseColor.rgb, high, gloss, wet, thin);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gloss;')
      .replace('#include <normal_fragment_maps>', 'normal = bend(normal, high);').replace('#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal = normalize(mix(nonPerturbedNormal, normal, .55));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= wet; vec3 nx = dFdx(normal), ny = dFdy(normal); float jag = min(.4, dot(nx,nx)+dot(ny,ny)); material.roughness = sqrt(min(1., material.roughness*material.roughness + jag)); material.clearcoatRoughness = sqrt(min(1., material.clearcoatRoughness*material.clearcoatRoughness + jag*.5));')
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * thin * (.1 + .75*pow(saturate(.55 - .5*dot(nonPerturbedNormal, vec3(-.447,.537,.716))), 1.5));\n#include <opaque_fragment>');
    s.fragmentShader = f.replace('#include <lights_fragment_maps>', lamps.use + '\nradiance *= 1.-.85*matt; if(syrup > 0.){ float b = max(clearcoatRadiance.r,max(clearcoatRadiance.g,clearcoatRadiance.b)); clearcoatRadiance *= mix(1., mix(.2,.85,smoothstep(.5,1.5,b))/(1.+1.7*b), syrup); radiance *= mix(1., .12, syrup); vec3 r = reflect(-geometryViewDir, geometryClearcoatNormal); vec2 w = abs(vec2(dot(r,vec3(.97,.04,.24)),dot(r,vec3(.03,.95,-.31)))); float lit = smoothstep(.38,.08,w.x)*smoothstep(.33,.06,w.y)*step(0.,r.z); clearcoatRadiance += vec3(9.,8.1,7.)*lit*syrup; }').replace('#include <opaque_fragment>', seen).replace('void main() {', lamps.ink + 'void main() {'); }; return m;
}
export const iced = page => new T.ShaderMaterial({ vertexShader: iceShape, fragmentShader: '#include <common>\n' + iceInk, uniforms: { page }, transparent: true, depthWrite: false });
