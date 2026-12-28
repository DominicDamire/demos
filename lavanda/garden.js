// The flower garden in front of the table, and how the seven flowers of the row are cut there, one by one, and carried to the table in a basket.
// Like making() it has no memory: the same p (0..1) gives the same picture. One unit is 10 cm; the garden lies at y = GROUND, the table top at 0.
import * as THREE from './vendor/three.module.min.js';
import { KINDS, flower, STEM, HANG, rng, clamp, mix, smooth } from './flora.js';
import { balls, inside, bendOf, stemAt, paper, apart, turned, weave, willow, wire, bed, rod } from './bouquet.js';
import { TERRACE as GROUND } from './setting.js';

export { GROUND };
const { sin, cos, PI, abs, sqrt, max, min, floor } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), DOWN = V(0, -1, 0), GOLD = PI * (3 - sqrt(5));
// When. One cut after another, then the basket goes to the table. The flowers lie in it until pose() in bouquet.js takes them out, all together
export const T0 = .12, STEP = .08, CARRY = [.722, .9];
const nth = p => clamp(floor((p - T0) / STEP), 0, 6);
// Where they grow: beside the path, the near ones further out, so that none hides another
const SLOTS = [[2.7, 5.0, 28], [-2.7, 5.1, 28.3], [3.25, 4.7, 29.6], [-3.2, 4.8, 29.8], [3.85, 4.45, 31.1], [-3.85, 4.5, 31.2], [2.3, 5.4, 26.5]];

// ---- one plant. blooms, stems and leaves in world space. keep: poses of the flower that will be cut here; nothing may stand in its way
export function bush(kind, pairs, R, { x, z, n, high, wide, leaves, big = 1, keep = [], clear = null }) {
  const B = [], S = [], L = [], out = { B, S, L }, tall = kind === 'delphinium', egg = kind === 'tulip', q = V();
  const free = b => B.every(o => o.balls.every(c => b.every(d => c.distanceTo(d) > c.r + d.r))) && keep.every(o => o.balls.every(c => b.every(d => c.distanceTo(d) > (c.r + d.r) * 1.02)));
  for (let i = 0, tries = 0; i < n && tries < 90; tries++) {
    const a = tries * GOLD + R() * .8, r = wide * sqrt(R()), f = { kind, variant: floor(R() * 2), size: KINDS[kind].size * big * (.78 + .34 * R()), roll: R() * 6.28, wide: V(1, .94 + R() * .14, 1), colours: pairs[floor(R() * pairs.length)] };
    f.pos = V(x + cos(a) * r, GROUND + high * (.74 + .3 * R()) - r * .22, z + sin(a) * r * .8); f.dir = V(cos(a) * r * .5 + (tall ? 0 : -.25), tall ? 4 : egg ? 2.6 : 1.05, sin(a) * r * .5 + (tall ? 0 : .45)).normalize(); f.balls = balls(f);
    if (!free(f.balls)) continue;
    const foot = V(x + cos(a) * r * .3, GROUND - .25, z + sin(a) * r * .25), o = { pos: f.pos, a: f.dir, z: foot.clone().sub(f.pos), b: V() }; o.L = o.z.length(); o.z.normalize(); bendOf(o.z, o.a, o.L, o.b);
    for (let k = 0; k < 3; k++) { stemAt(o.pos, o.z, o.b, o.L, 1, q); o.z.addScaledVector(foot, 1 / o.L).addScaledVector(q, -1 / o.L).normalize(); bendOf(o.z, o.a, o.L, o.b); }
    const line = [...Array(16)].map((_, k) => stemAt(o.pos, o.z, o.b, o.L, k / 15));
    if (B.some((g, j) => line.some(p => inside(g, p, 1.1) > 0) || S[j].line.some(p => inside(f, p, 1.1) > 0)) || keep.some(g => line.some(p => inside(g.f, p, 1.1, false, g.pos, g.a) > 0) || g.line.some(p => inside(f, p, 1.1) > 0)) || clear && line.some(p => clear(p, .12))) continue;
    B.push(f); S.push({ o, line }); i++;
  }
  for (let i = 0; i < 4 && !egg && S.length; i++) { const a = i * 1.7 + R() * 1.2, r = wide * (.6 + .5 * R()), up = V(cos(a) * .5, 1, sin(a) * .5).normalize(), o = { pos: V(x + cos(a) * r, GROUND + high * (.45 + .3 * R()), z + sin(a) * r * .8), a: up, b: V() }, foot = V(x + cos(a) * r * .35, GROUND - .2, z + sin(a) * r * .3); o.z = foot.sub(o.pos); o.L = o.z.length(); o.z.normalize(); bendOf(o.z, o.a, o.L, o.b); // young shoots, no flower yet
    const line = [...Array(16)].map((_, k) => stemAt(o.pos, o.z, o.b, o.L, k / 15)); if (B.some(f => line.some(p => inside(f, p, 1.1) > 0)) || keep.some(g => line.some(p => inside(g.f, p, 1.1, false, g.pos, g.a) > 0)) || clear && line.some(p => clear(p, .12))) continue; S.push({ o, line, thin: 1 }); }
  // leaves sit on the stems, turned outwards and to the light, thick at the foot
  const type = LEAF[kind], dots = FROND[type]?.dots, M = new THREE.Matrix4(), X = V(), Z = V(), d = V(), all = [...S.map(s => s.line), ...keep.slice(0, 1).map(o => o.line)]; if (!all.length || egg) return out; leaves *= { rose: 1, broad: .8, cut: 1.2, slim: 1.5 }[type]; out.leaf = type;
  for (let i = 0, tries = 0; i < leaves && tries < leaves * 5; tries++) {
    const line = all[tries % all.length], at = line[floor(mix(tall ? .4 : .12, .98, R() ** .8) * (line.length - 1))]; if (at.y < GROUND + .2) continue;
    const a = tries * GOLD + R(), low = clamp((at.y - GROUND) / high), k = mix(1.25, .7, low) * (.7 + .5 * R()) * ({ broad: 1.25, slim: .95 }[type] ?? 1);
    d.set(cos(a), .15 + .8 * R(), sin(a)).normalize(); Z.copy(UP).addScaledVector(d, -d.y).add(X.set(R() - .7, 0, R() - .3).multiplyScalar(.7)).addScaledVector(d, -Z.dot(d)).normalize(); X.crossVectors(d, Z).normalize(); Z.crossVectors(X, d); M.makeBasis(X, d, Z).scale(V(k, k, k)).setPosition(at); let ok = true;
    for (const c of dots) { q.set(...c).applyMatrix4(M); if (q.y < GROUND + .03 || clear?.(q, .16) || B.some(f => f.pos.distanceToSquared(q) < 9 * f.size * f.size && inside(f, q, 1.05) > 0) || keep.some(g => inside(g.f, q, 1.08, false, g.pos, g.a) > 0)) { ok = false; break; } }
    if (ok) { L.push(M.clone()); i++; }
  }
  return out;
}
// The leaves of the garden, a few flat triangles each: five leaflets on a rose, one broad leaf on a hydrangea, a cut one on a buttercup, two narrow grey ones on a carnation. Foot at 0, tip at y = 1, the upper side to +z
const LEAF = { rose: 'rose', garden: 'rose', spray: 'rose', hydrangea: 'broad', carnation: 'slim', ranunculus: 'cut', delphinium: 'cut', mum: 'cut' }, SHAPE = { rose: [[0, .52, 0, .5, .2], [.02, .46, -1.15, .42, .17], [-.02, .5, 1.15, .42, .17], [.02, .2, -1.3, .34, .14], [-.02, .24, 1.3, .34, .14]], broad: [[0, .1, 0, .95, .34]], cut: [[0, .3, 0, .7, .15], [0, .28, -.62, .6, .13], [0, .28, .62, .6, .13], [0, .24, -1.3, .42, .11], [0, .24, 1.3, .42, .11]], slim: [[0, 0, -.28, 1, .045], [0, 0, .5, .85, .04]] };
export const FROND = Object.fromEntries(Object.entries(SHAPE).map(([name, parts]) => {
  const p = [], ap = [], uv = [], idx = [], one = (x0, y0, th, len, w, id, n = 7) => { const o = p.length / 3, c = cos(th), s = sin(th); for (let j = 0; j <= n; j++) for (let i = 0; i <= 4; i++) { const v = j / n, u = i / 2 - 1, saw = abs(u) === 1 && j % 2 ? .87 : 1, half = w * Math.pow(sin(PI * Math.pow(v, .8)), .75) * saw * (1 + (name === 'cut' ? .25 * sin(v * 19) : 0)), X = u * half, Y = v * len, y = y0 + Y * c + X * s, x = x0 - Y * s + X * c; p.push(x, y, abs(u) * half * .5 + .03 * sin(v * 9 + u * 2 + id * 3) * abs(u) - .3 * (name === 'slim' ? 1.5 : 1) * v * v * len - .1 * y * y); ap.push(v, 1, mix(.62, 1, v), id); uv.push(i / 4, v); }
    for (let j = 0; j < n; j++) for (let i = 0; i < 4; i++) { const a = o + j * 5 + i; idx.push(a, a + 1, a + 5, a + 5, a + 1, a + 6); } };
  parts.forEach(([x, y, th, len, w], i) => one(x, y, th, len, w, .3 + i * .55)); if (name !== 'slim') one(0, 0, 0, parts[0][1] + .1, .013, .5, 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(ap, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.userData = { full: idx.length, low: idx.length }; g.dots = [...Array(Math.ceil(p.length / 21))].map((_, i) => p.slice(i * 21, i * 21 + 3)); return [name, g];
}));
const GREEN = { rose: '#46702f', broad: '#5b8a37', cut: '#5f8a3c', slim: '#7f9d86' };
// A tuft of grass
function tuft() {
  const R = rng(5), p = [], ap = [], uv = [], idx = []; for (let b = 0; b < 9; b++) { const a = b * GOLD, l = .55 + .45 * R(), r = .12 * R(), out = .2 + .5 * R(), w = .016 + .01 * R(), o = p.length / 3; for (let j = 0; j <= 3; j++) for (const u of [-1, 1]) { const v = j / 3, d = r + out * l * v * v; p.push(cos(a) * d - sin(a) * u * w * (1 - v * .9), l * (v - .25 * out * v * v), sin(a) * d + cos(a) * u * w * (1 - v * .9)); ap.push(v, 1, mix(.3, 1, v), .4 + b * .3); uv.push(u * .2 + .5, v); } for (let j = 0; j < 3; j++) { const k = o + j * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(ap, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) { q0.set(N.getX(i), 0, N.getZ(i)).multiplyScalar(.5).add(UP).normalize(); N.setXYZ(i, q0.x, q0.y, q0.z); } g.userData = { full: idx.length, low: idx.length }; return g;
}
const q0 = V();
// A long leaf that rises from the ground and hangs over: tulips, grass. One unit high
export function blade() {
  const n = 9, p = [], ap = [], uv = [], idx = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= 4; i++) { const v = j / n, u = i / 2 - 1, w = .085 * Math.pow(sin(clamp(v * .9 + .1) * PI), .7); p.push(u * w, v - .32 * v ** 4, .5 * v ** 2.6 + .05 * abs(u) * (1 - v)); ap.push(v, 1, mix(.45, 1, v), .4); uv.push(i / 4, v); }
  for (let j = 0; j < n; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i; idx.push(a, a + 1, a + 5, a + 5, a + 1, a + 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(ap, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.userData = { full: idx.length, low: idx.length }; return g;
}

// ---- the basket: an oval trug, 4.4 long, with one high handle over the middle and a cloth in it. x is its long side; the heads lie at +x
const TRUG = { h: .95, wall: y => 1.72 + .33 * Math.pow(clamp(y / .95), .8), deep: .62 }, RIM = 1.07, TOP = 3.35, SOFT = .5, hoop = t => { const a = (t - .5) * PI; return [0, .7 + (TOP - .7) * Math.pow(max(0, cos(a)), .8), sin(a) * (1.36 - .2 * smooth(.16, 0, cos(a))), 1, 0]; }; // TOP: where a hand holds it. SOFT: how high the cloth lies
function trug(tint = '#9a7a56') {
  const g = new THREE.Group(), std = o => willow(tint, { side: THREE.DoubleSide, ...o }), own = m => { m.castShadow = m.receiveShadow = true; g.add(m); }, rope = std();
  own(new THREE.Mesh(turned(TRUG, { nu: 220, nv: 60, deep: TRUG.deep, lip: .04, bump: weave }), std({ vertexColors: true })));
  const braid = (at, r, n) => { for (let q = 0; q < 2; q++) own(new THREE.Mesh(wire([...Array(n + 1)].map((_, i) => { const p = at(i / n), w = i * .9 + q * PI; return [p[0] + cos(w) * r * .6 * p[3], p[1] + sin(w) * r * .7, p[2] + cos(w) * r * .6 * p[4]]; }), r * .72, n * 3), rope)); };
  braid(t => { const a = t * 2 * PI; return [sin(a) * 2.07, .96, cos(a) * 2.07 * TRUG.deep, sin(a), cos(a)]; }, .06, 130);
  braid(hoop, .075, 84);
  // a linen cloth pushed into the basket: it rises a little at the wall and lies in soft folds
  const n = 100, m = 20, p = [], idx = [], tone = [], crease = (x, k) => Math.pow(1 - abs(sin(x)), k); for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, v = j / m, r = v * 1.9, w = smooth(.7, 1, v), X = sin(a) * r, Z = cos(a) * r * TRUG.deep, fold = .5 * crease(X * 1.9 + Z * 2.6 + sin(Z * 3) * .7, 3) + .6 * crease(X * 2.7 - Z * 2.1 + 1 + sin(X * 2) * .8, 4) + .4 * crease(X * .9 + Z * 5 + 2, 5) + .35 * crease(a * 7 + 1.5 * sin(a * 3), 2) * w, y = SOFT - .13 + .3 * w + .03 * sin(a * 3 + v * 7) * v + .15 * fold, d = clamp(.36 + .75 * fold) * mix(1, .72, w); p.push(X, y, Z); tone.push(d, d * .97, d * .92); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, a + n, b, b, a + n, b + n); } const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); c.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3)); c.setIndex(idx); c.computeVertexNormals(); own(new THREE.Mesh(c, new THREE.MeshStandardMaterial({ color: '#d6c8ae', vertexColors: true, roughness: .95, side: THREE.DoubleSide, envMapIntensity: .7 }))); return g;
}
// Where the basket is: on the path, then carried along it at the height of a bent arm, and set down on the table. It hangs from its handle and swings a little with every step
const WAY = new THREE.CatmullRomCurve3([V(0, GROUND, 29), V(0, GROUND + 2.2, 28.4), V(0, -3, 27.4), V(.1, -.2, 25.6), V(.3, .9, 22), V(.9, 1, 17), V(1.8, 1, 12), V(3.2, 1, 7), V(4.6, .8, 1.2), V(4.9, 0, -1.3)], false, 'centripetal'), HEAD = PI + .62; // HEAD: heads to the left and to the front
const gone = p => clamp((p - CARRY[0]) / (CARRY[1] - CARRY[0])), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), SIDE = V(1, 0, 0), AHEAD = V(0, 0, 1);
export const wayAt = (p, out = V()) => WAY.getPoint(smooth(0, 1, gone(p)), out); // without the swing: what the eye follows
export function turnAt(p, out = new THREE.Quaternion()) { const x = gone(p), on = smooth(.04, .2, x) * (1 - smooth(.78, .97, x)), step = smooth(0, 1, x) * 4 * 2 * PI; return out.setFromAxisAngle(SIDE, .055 * on * sin(step)).multiply(Q1.setFromAxisAngle(AHEAD, .04 * on * sin(step / 2 + .7))).multiply(Q2.setFromAxisAngle(UP, HEAD + .45 * on)); }
export const trugAt = (p, out = V(), q = turnAt(p, Q3)) => { wayAt(p, out); T3.set(0, TOP, 0); out.y += TOP; return out.sub(T3.applyQuaternion(q)); };
const Q3 = new THREE.Quaternion(), T3 = V();
// a point or a direction of the basket, in the world
export const inTrug = (p, at, out = V()) => { const q = turnAt(p, Q3); trugAt(p, T4, q); return out.copy(at).applyQuaternion(q).add(T4); }; const T4 = V();

// Handles that have been in a hand for years: the red is rubbed through at the edges, earth in the scratches
function worn() {
  const R = rng(9), c = Object.assign(document.createElement('canvas'), { width: 256, height: 64 }), g = c.getContext('2d'); g.fillStyle = '#7e2531'; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 420; i++) { const x = R() * 256, y = R() * 64, l = 2 + 16 * R() ** 3; g.strokeStyle = R() < .45 ? `rgba(214,190,170,${.12 + .4 * R()})` : `rgba(48,28,20,${.15 + .4 * R()})`; g.lineWidth = .4 + R() * 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (R() - .5) * 5); g.stroke(); } const e = g.createLinearGradient(190, 0, 256, 0); e.addColorStop(0, 'rgba(190,150,130,0)'); e.addColorStop(1, 'rgba(190,150,130,.6)'); g.fillStyle = e; g.fillRect(190, 0, 66, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// ---- secateurs: two halves on one bolt, blades to +y
function nipper(steel) {
  const g = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: '#d3d5d9', metalness: 1, roughness: .28, envMap: steel }), grip = new THREE.MeshStandardMaterial({ map: worn(), roughness: .62 });
  const cut = pts => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: .03, bevelSize: .008, bevelThickness: .008, bevelSegments: 1 });
  const half = (s, pts) => { const h = new THREE.Group(), a = new THREE.Mesh(cut(pts), metal), c = new THREE.Mesh(wire([[0, -.1, 0], [s * .1, -.35, 0], [s * .2, -.75, 0], [s * .2, -1.2, 0], [s * .14, -1.45, 0]], .062, 30), grip); a.position.z = s * .018 - .015; h.add(a, c); g.add(h); return h; };
  g.userData = { A: half(1, [[-.07, -.14], [.1, -.12], [.2, .16], [.19, .45], [.03, .84], [0, .5], [-.06, .2]]), B: half(-1, [[-.1, -.12], [.07, -.14], [.05, .16], [0, .3], [-.06, .55], [0, .72], [-.1, .7], [-.19, .5], [-.17, .2]]) };
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .1, 16), metal); bolt.rotation.x = PI / 2; g.add(bolt); g.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return g;
}
// The way of a flower into the basket: [how steeply it comes down, how far aside it swings]. choose() looks for one that meets no other flower; the plans in plans/ have it ready
const WAY0 = [0, 0], WAYS = []; for (const side of [0, 1.2, -1.2, 2.4]) for (const land of [0, 1.1, 1.9]) WAYS.push([land, side]);
export function choose(A) {
  const P = plan(A), o = paper(), B = (f, p) => { picked(f, p, o); return balls({ ...f, size: f.size * o.k }, o.pos, o.a); }, meet = (a, b, d = 0) => { for (const x of a) for (const y of b) d = max(d, 1 - x.distanceTo(y) / (x.r + y.r)); return d; };
  const lain = P.map(f => B(f, T0 + 7 * STEP)), grown = P.map(f => B(f, 0)), T = [...Array(13)].map((_, k) => .44 + k * .045);
  P.forEach((f, i) => { let low = 9, keep; for (const w of WAYS) { f.way = w; let c = 0; for (const t of T) { const b = B(f, T0 + (i + t) * STEP); P.forEach((g, j) => { if (j !== i) c = meet(b, j < i ? lain[j] : grown[j], c); }); if (c >= low) break; } if (c < low - .02) { low = c; keep = w; if (c < .03) break; } } f.way = [...keep]; });
  P.forEach(f => { for (const k of ['nth', 'grow', 'cutAt', 'tip', 'show']) delete f[k]; }); delete A.picks; return A;
}
const REST = V(-1.5, GROUND + .09, 32.6);

// ---- the flower at the moment p, in world space
const tq = new THREE.Quaternion(), t1 = V(), t2 = V();
// lying in the basket, wherever that is
export function lain(f, p, o) { const q = turnAt(p, Q3); trugAt(p, T4, q); o.pos.copy(f.lie).applyQuaternion(q).add(T4); o.a.copy(f.lieUp).applyQuaternion(q); o.z.copy(f.lieTo).applyQuaternion(q); return o; }
export function picked(f, p, o) {
  const i = f.nth, G = f.grow, t = (p - T0 - i * STEP) / STEP; o.L = HANG; o.slip = 0; o.k = f.show / f.size; const [land, side] = f.way ?? WAY0;
  if (t < .42) { tq.setFromAxisAngle(f.tip, smooth(.02, .24, t) * .17); o.a.copy(G.a).applyQuaternion(tq); o.z.copy(G.z).applyQuaternion(tq); bendOf(o.z, o.a, HANG, o.b); o.pos.copy(G.pos); o.pos.add(t1.copy(f.cutAt).sub(stemAt(o.pos, o.z, o.b, HANG, 1, t2))); return o; } // it leans over its foot: the foot stays on the plant
  lain(f, p, o);
  if (t < 1) {
    const lp = o.pos.clone(), la = o.a.clone(), lz = o.z.clone(), x = smooth(.42, .84, t), y = smooth(.76, 1, t), from = picked(f, T0 + (i + .41) * STEP, paper()), pre = lp.clone().addScaledVector(lz, -2.3 + land).add(V(0, .25 + land * 1.1, 0)), top = from.pos.clone().lerp(pre, .45); top.x += side; top.y = max(from.pos.y, pre.y) + 1.1;
    const h = 1 - x, e = smooth(.1, .95, x); o.pos.copy(from.pos).multiplyScalar(h * h).addScaledVector(top, 2 * h * x).addScaledVector(pre, x * x).addScaledVector(lp.sub(pre), y); o.a.copy(from.a).lerp(la, e).normalize(); o.z.copy(from.z).lerp(lz, e).normalize(); }
  bendOf(o.z, o.a, HANG, o.b); return o;
}
export const bare = (f, l, p) => { const t = (p - T0 - f.nth * STEP) / STEP; return smooth(.5 + (4 - l) * .03, .66 + (4 - l) * .03, t); }; // its leaves come off on the way, from the foot upwards

// Where the seven lie in the basket. Each comes down until it rests: over many places, and tipped more or less, the one where it lies lowest. So the heads hang over the rim, the next ones lie on their stems
function pack(P) {
  const done = [], ring = (y, k, n) => [...Array(n)].map((_, i) => V(sin(i / n * 2 * PI) * TRUG.wall(y) * k, y, cos(i / n * 2 * PI) * TRUG.wall(y) * k * TRUG.deep)), rim = [...ring(.98, 1.01, 60), ...ring(.72, 1, 40)], arch = [...Array(40)].map((_, i) => V(...hoop(i / 39))), q = V(), out = p => (p.x / 2.0) ** 2 + (p.z / 1.24) ** 2;
  for (const f of P) { let best = 1e9, keep; const o = paper(); o.L = HANG;
    for (const fan of [0, .16, -.16, .3, -.3]) for (const hx of [2.55, 2.25, 1.9, 1.5, 1.1, .75]) for (const hz of [0, .35, -.35, .7, -.7]) for (const tip of [.05, .1, .15, .2, .27, .35]) {
      const dir = V(cos(fan) * cos(tip), sin(tip), sin(fan) * cos(tip)), pay = abs(fan) * .3 + abs(hz + sin(fan) * .4) * .12 - hx * .1; o.z.copy(dir).negate(); o.a.copy(dir).add(q.set(0, .42, 0)).normalize(); bendOf(o.z, o.a, HANG, o.b); o.pos.set(hx, 0, hz + sin(fan) * .8);
      const line = [...Array(24)].map((_, i) => stemAt(o.pos, o.z, o.b, HANG, i / 23)), B = balls(f, o.pos, o.a), foot = line.at(-1); let y = 0; const up = v => { if (v > y) y = v; };
      if (line.some(p => abs(p.x) < .2 && abs(p.z) > 1.1)) continue;
      for (const p of line) up((out(p) < .93 ? SOFT + .07 : out(p) < 1.25 ? RIM + .035 : RIM - .4) - p.y);
      const over = (a, b, r) => { const h = r * r - (a.x - b.x) ** 2 - (a.z - b.z) ** 2; if (h > 0) up(b.y + sqrt(h) - a.y); }; // a must stand so high over b
      for (const b of B) { if (out(b) < .8) up(SOFT + .02 + b.r * .8 - b.y); up(.1 + b.r - b.y); for (const r of rim) over(b, r, b.r * .9); }
      for (const d of done) { for (const b of B) { for (const c of d.B) over(b, c, (b.r + c.r) * .97); for (const p of d.line) over(b, p, b.r * .95); } for (const p of line) { for (const c of d.B) over(p, c, c.r * .95); for (const r of d.line) over(p, r, .1); } }
      const cost = (o.pos.y + y) * 1 + (foot.y + y) * .5 + pay; if (cost >= best) continue; const clash = B.some(b => arch.some(r => q.copy(r).setY(r.y - y).distanceTo(b) < b.r + .05)) || line.some(p => p.y + y > 2.4); if (clash) continue;
      best = cost; for (const p of [...line, ...B]) p.y += y; o.pos.y += y; keep = { pos: o.pos.clone(), a: o.a.clone(), z: o.z.clone(), line, B }; }
    if (!keep) throw new Error('no place in the basket'); f.of.lie = keep.pos; f.of.lieUp = keep.a; f.of.lieTo = keep.z; done.push(keep); }
}
// The seven of a plan, in the order they are cut, and where each grows
export function plan(A) {
  if (A.picks) return A.picks; const P = A.picks = A.list.filter(f => f.row !== undefined).sort((a, b) => abs(a.row - 3) - abs(b.row - 3) || a.row - b.row);
  P.forEach((f, i) => { const [x, h, z] = SLOTS[i], s = Math.sign(x), o = f.grow = paper(), up = f.kind === 'delphinium' || f.kind === 'tulip'; f.nth = i; f.show = max(f.size, .24); o.a.set(-s * (up ? .12 : .42), 1, up ? .16 : .62).normalize(); o.z.set(s * .1, -1, -.12).normalize(); bendOf(o.z, o.a, HANG, o.b); o.pos.set(x, GROUND + h - (f.kind === 'delphinium' ? .4 : 0), z); f.cutAt = stemAt(o.pos, o.z, o.b, HANG, 1); f.tip = V().copy(UP).cross(V(-s * .8, 0, .6)).normalize(); });
  if (!P[0].lie) pack(P.map(f => ({ ...f, size: f.show, of: f }))); return P;
}

const LEAVES = 700, RODS = 72, HEADS = 16;
export class Garden {
  constructor(scene, mats, steel, blob, shade) { // shade: what the basket stands in, dark up to its foot
    this.group = new THREE.Group(); this.beds = new Map(); this.trug = trug(); this.nip = nipper(steel); this.group.add(this.nip); scene.add(this.trug, this.group); this.under = blob.clone(); this.under.material = blob.material.clone(); this.under.material.map = shade; this.under.scale.set(5.9, 3.8, 1); this.under.position.y = .015; this.trug.add(this.under);
    this.leaf = Object.fromEntries(Object.entries(FROND).map(([k, g]) => [k, bed(g, mats.green, LEAVES)])); this.blades = bed(blade(), mats.green, 60); this.rods = Object.fromEntries(['rose', 'joint', 'soft', 'blade', 'slim'].map(t => [t, rod(t, mats.stem, RODS)])); this.group.add(...Object.values(this.leaf), this.blades, ...Object.values(this.rods)); this.#ground(mats.green);
  }
  // grass that stands up along the path, taller at the edge of the beds, and dry clods of earth under the plants
  #ground(green) {
    const R = rng(17), n = 1500, g = bed(tuft(), green, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), c = new THREE.Color(); g.castShadow = false; let i = 0;
    while (i < n) { if (i > 1150) { const x = (R() * 2 - 1) * 13, k = (.5 + 1.7 * R() ** 2) * (.75 + .45 * sin(x * 1.3) * sin(x * .47 + 1)); M.compose(V(x, GROUND - .05, -3.4 - 1.8 * R() + .8 * sin(x * .8)), Q.setFromAxisAngle(UP, R() * 6.28), V(k * 1.3, k, k * 1.3)); g.setMatrixAt(i, M); c.set('#66703a').offsetHSL((R() - .5) * .04, 0, (R() - .5) * .08); g.setColorAt(i, c); g.geometry.attributes.aHeart.setXYZW(i, c.r * .5, c.g * .5, c.b * .5, R()); i++; continue; } // where the garden ends, behind the table, the grass is not mown
      const far = i > 900, edge = far || R() < .36, x = edge ? (R() < .5 ? -1 : 1) * (1.75 + R() * .5) : (R() * 2 - 1) * 2.05, z = far ? -3 + 24.5 * R() : 21.5 + 11.5 * R(), k = far ? .6 + 1.1 * R() ** 2 : edge ? .4 + .95 * R() ** 2 : .2 + .32 * R(); if (Math.hypot(x, z - 29) < 2.25 + k * .5 || Math.hypot(x - REST.x, z - REST.z) < 1.3) continue; M.compose(V(x, GROUND - .03, z), Q.setFromAxisAngle(UP, R() * 6.28), V(k, k, k)); g.setMatrixAt(i, M); const dry = R() < .14; c.set(dry ? '#b9a663' : '#7b9440').offsetHSL((R() - .5) * .05, 0, (R() - .5) * .1); g.setColorAt(i, c); g.geometry.attributes.aHeart.setXYZW(i, c.r * .5, c.g * .55, c.b * .5, R()); i++; }
    g.count = n; this.grass = g; const rock = new THREE.IcosahedronGeometry(1, 1), p = rock.attributes.position; for (let k = 0; k < p.count; k++) { const h = 1 + .22 * sin(p.getX(k) * 5 + p.getY(k) * 7) + .16 * sin(p.getZ(k) * 9 + p.getX(k) * 3); p.setXYZ(k, p.getX(k) * h, p.getY(k) * h * .7, p.getZ(k) * h); } rock.computeVertexNormals();
    const m = this.clods = new THREE.InstancedMesh(rock, new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .6 }), 260); for (let k = 0; k < 260; k++) { const s = .03 + .1 * R() ** 5, x = (R() < .5 ? -1 : 1) * (2.25 + 2.2 * R()); M.compose(V(x, GROUND + s * .25, 23 + 10 * R()), Q.setFromAxisAngle(V(R(), R(), R()).normalize(), R() * 6.28), V(s, s, s)); m.setMatrixAt(k, M); m.setColorAt(k, c.setHSL(.055 + .02 * R(), .3 + .1 * R(), .09 + .07 * R())); } m.receiveShadow = true; m.frustumCulled = false; this.group.add(g, m);
  }
  #bed(kind, variant, mat) { const g = flower(kind, variant); let m = this.beds.get(g); if (!m) { m = bed(g, mat, HEADS); const { full, low } = g.userData, own = m.geometry; m.onAfterShadow = () => own.setDrawRange(...(this.fine || !(low < full) ? [0, full] : [full, low])); m.onAfterShadow(); this.beds.set(g, m); this.group.add(m); } return m; }
  // Puts plants on the stage. draw(put): put.bush(kind, bush()), put.stem(...), put.blade(matrix)
  fill(draw, matOf, R) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), qa = new THREE.Quaternion(), col = new THREE.Color(), n = new Map(), all = [...Object.values(this.leaf), this.blades, ...Object.values(this.rods)]; for (const m of this.beds.values()) m.visible = false; for (const m of all) n.set(m, 0);
    const own = (m, cap, matrix, near, heart) => { const i = n.get(m) ?? 0; if (i >= cap) return -1; n.set(m, i + 1); m.setMatrixAt(i, matrix); m.setColorAt(i, near); m.geometry.attributes.aHeart.setXYZW(i, heart.r, heart.g, heart.b, R()); return i; }, tone = (hex, h, s, l) => col.set(hex).offsetHSL((R() - .5) * h, (R() - .5) * s, (R() - .5) * l).clone();
    const stem = (kind, o, th) => { const m = this.rods[STEM[kind]]; Q.setFromUnitVectors(DOWN, o.z).multiply(qa.setFromAxisAngle(UP, R() * 6)); const i = own(m, RODS, M.compose(o.pos, Q, V(th, o.L, th)), tone('#4f7a2c', .03, .1, .05), tone('#7d9440', .02, 0, .04)); if (i >= 0) m.geometry.attributes.aBend.setXYZW(i, o.b.x, o.b.y, o.b.z, 0); };
    const blade = m => own(this.blades, 60, m, tone('#6f9a62', .02, .1, .06), tone('#4d7a48', .02, 0, .04));
    draw({ stem, blade, bush: (kind, G) => { for (const b of G.B) own(this.#bed(kind, b.variant, matOf(kind)), HEADS, M.compose(b.pos, Q.setFromUnitVectors(UP, b.dir).multiply(qa.setFromAxisAngle(UP, b.roll)), V().copy(b.wide).multiplyScalar(b.size)), tone(b.colours[0], .035, .16, .1), tone(b.colours[1], .03, .06, .07)); for (const l of G.S) stem(kind, l.o, l.thin ? .8 : kind === 'hydrangea' ? 1.4 : 1.1); for (const l of G.L) { const c = tone(GREEN[G.leaf], .04, .14, .09); own(this.leaf[G.leaf], LEAVES, l, c, c.clone().multiplyScalar(.62)); }
      if (kind === 'tulip') for (const b of G.B) for (let k = 0; k < 2; k++) { const a = R() * 6.28; blade(M.compose(V(b.pos.x + cos(a) * .14, GROUND - .05, b.pos.z + sin(a) * .14), Q.setFromAxisAngle(UP, a), V(1.7, 2.4 + R(), 1.6))); } } });
    for (const [m, i] of n) { m.count = i; m.visible = i > 0; for (const a of [m.instanceMatrix, m.instanceColor, m.geometry.attributes.aHeart, m.geometry.attributes.aBend]) if (a) a.needsUpdate = true; }
  }
  // The seven plants the flowers of this bouquet are cut from
  plant(A, matOf) {
    if (this.of === A) return; this.of = A; const P = plan(A), R = rng(A.list.length * 13 + 5);
    this.fill(put => { for (const f of P) { const [x, h, z] = SLOTS[f.nth], s = Math.sign(x), C = f.cutAt, way = V(-s * .8, 0, .6), keep = [0, .1, .2, .41, .5, .58].map(t => { const o = picked(f, T0 + (f.nth + t) * STEP, paper()); return { f: { ...f, size: f.show }, pos: o.pos, a: o.a, balls: balls({ ...f, size: f.show }, o.pos, o.a), line: [...Array(16)].map((_, k) => stemAt(o.pos, o.z, o.b, o.L, k / 15)) }; });
      const clear = (p, r) => { const t = clamp((p.x - C.x) * way.x + (p.z - C.z) * way.z, -.5, 2.2); return (p.x - C.x - way.x * t) ** 2 + (p.z - C.z - way.z * t) ** 2 + (p.y - C.y) ** 2 < (r + .22) ** 2; }; // the way of the secateurs
      put.bush(f.kind, bush(f.kind, [f.colours], R, { x: x + s * .75, z: z - .55, n: f.kind === 'hydrangea' ? 2 : f.size < .34 ? 4 : 3, high: h * .97, wide: f.kind === 'hydrangea' ? 1.5 : 1.05, leaves: 58, keep, clear }));
      const end = stemAt(f.grow.pos, f.grow.z, f.grow.b, HANG, .97), th = f.kind === 'tulip' ? 1.25 : f.kind === 'hydrangea' ? 1.3 : 1; put.stem(f.kind, { pos: C.clone(), z: C.clone().sub(end).normalize().lerp(DOWN, .5).normalize(), b: V(), L: C.y - GROUND + .2 }, th); } }, matOf, R); // and what stays of the stem when the flower is cut
  }
  move(p, s) { // the things: the basket until the hand is full, the secateurs while there is something to cut
    this.group.visible = p < .9; this.trug.visible = s < 3.6; if (!this.trug.visible) return; trugAt(p, this.trug.position, turnAt(p, this.trug.quaternion)); this.under.material.opacity = max(1 - smooth(CARRY[0], CARRY[0] + .02, p), smooth(CARRY[1] - .012, CARRY[1], p)); if (!this.group.visible || !this.of) return;
    const i = nth(p), t = (p - T0 - i * STEP) / STEP, C = this.of.picks[i].cutAt, n = this.nip, side = Math.sign(C.x), go = p < T0 || p > T0 + 7 * STEP ? 0 : smooth(.08, .3, t) * (1 - smooth(.42, .64, t)), w = V(-side * .8, 0, .6), to = C.clone().addScaledVector(w, .42 + (1 - go) * 1.2), open = go < .02 ? .24 : mix(.3, -.02, smooth(.31, .37, t) * (1 - smooth(.42, .5, t)));
    n.position.copy(REST).lerp(to, go); n.position.y += sin(go * PI) * .5; n.quaternion.setFromAxisAngle(UP, mix(.7, Math.atan2(w.x, w.z), go)).multiply(tq.setFromAxisAngle(V(1, 0, 0), -PI / 2)); n.userData.A.rotation.z = -open; n.userData.B.rotation.z = open;
  }
  // What must stay clear of the words at the moment p: balls [x, y, z, radius]
  mass(p, A) { const P = plan(A); if (p < T0 * .8) return P.slice(0, 3).map(({ grow: { pos: a }, size }) => [a.x, a.y, a.z, size * 1.3]); const T = wayAt(p), L = [[T.x, T.y + .7, T.z, 2.1]]; if (p < T0 + 7 * STEP) { const f = P[nth(p)], a = f.grow.pos, c = f.cutAt; L.push([a.x, a.y, a.z, f.size * 1.4], [c.x, c.y, c.z, .3]); } else L.push([T.x, T.y + 2.5, T.z, 1]); return L; }
}
// The walk of the eye through the garden: [moment, what it looks at, how much of it fills the stage, yaw, up, hold], as in walk().
// hold: the eye goes along with the basket, so close that its handle runs out of the picture at the top, as if somebody carried it. #fit() works out how high it looks
export const HOLD = [.712, .893];
export function stroll(A) {
  const S = [[0, V(0, -3.1, 22), 8, .1, .185], [.09, V(.3, -4.6, 25), 7, .07, .2]];
  plan(A).forEach((f, i) => { const x = f.grow.pos.x; S.push([T0 + (i + .32) * STEP, V(x * .52, -5.55, 29), i ? 5.9 : 5.2, -Math.sign(x) * .13, .17]); });
  S.push([.688, V(0, -6.9, 29), 4.6, -.1, .36]); for (let k = 0; k <= 16; k++) { const p = mix(HOLD[0], HOLD[1], k / 16); S.push([p, wayAt(p).add(V(-.45, 0, 0)), 3.5, -.1, mix(.34, .2, smooth(0, .3, k / 16)) + .17 * smooth(.12, .32, k / 16) * (1 - smooth(.55, .85, k / 16)), TOP]); }
  S.push([.945, wayAt(1).add(V(-.6, 1.5, .2)), 4.9, -.08, .27], [1.03, wayAt(1).add(V(-.9, 1.25, .5)), 4.1, -.14, .32]); return S;
}
