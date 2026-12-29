// One bouquet in 3D, and how it is gathered. making(p) has no memory: the same p gives the same picture, forwards and backwards.
import { LITE } from './flora.js'; // phones: the worker must build the same lighter flowers as the page
import * as THREE from './vendor/three.module.min.js';
import { adopt, known, crease, WHITE, SHOP as WINDOW, HEADS, MANY, scan, scanned, KINDS, flower, flesh, room, points, stalk, bent, swell, bakedKind, bloom, sheetOf, STEM, HANG, FALL, KEY, BACK, rng, clamp, mix, smooth } from './flora.js';
import { gather, FIRST, READY, SHOP } from './data.mjs';
import { setting, around } from './setting.js';
import { nest, born, scales, stemsOf, carry, tagAt } from './nest.js';
import { SHEETS, usual, sheets, sill, lid, lay, lift, hug, twist, wears } from './paper.js';
import { load, made, satin, shaded, loosen, card, cord } from './box.js';
import { Garden, GROUND, picked, lain, bare, stroll, wayAt, turnAt, inTrug, plan as picks, choose } from './garden.js';

const WAYS = ['position', 'normal', 'aP'], { sin, cos, PI, abs, sqrt, max, min, floor } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), GOLD = PI * (3 - sqrt(5));
const REST = 2.5e6, MOVE = 1.3e6, BED = 48, cast = m => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
const HIGH = 2.3, held = (A, s) => mix(A.stand, HIGH, smooth(3.9, 4.2, s)) * (1 - smooth(4.42, 4.82, s)); // while it is gathered the bunch stands on its own stems (A.stand); then it is lifted over its vessel and goes in
const STAND = { r: 1.95, h: 0 }, WIDE = .9; // the round piece of counter that show() keeps for a bouquet, its shadow, ribbons and card, and the shape of its picture
const HALF = Math.tan(15 * PI / 360), LONG = { fir: 1.45, eucalyptus: .9, foliage: .6, delphinium: 2.8, tulip: 1.3 }; // of the eye that looks at one bouquet, #eye(). LONG: how far the thin ones reach, in their own size
const ROW = 7, LEAVES = 5; // flowers that stand in the row while they are chosen

// ---- vessels. rim: radius and height of the opening. wall: radius at height y. dome: half width of the flowers, how flat, how far they hang over. tag: half its width, its lowest point, which way it looks and how far it leans back on what is behind it
export const VESSELS = {
  bowl: { rim: 1.06, h: .98, wall: y => .5 + .56 * Math.pow(clamp(y / .98), .5), dome: 1.5, flat: .84, over: 1.5, tag: { r: .23, at: [0, .006, 1.0], yaw: 0, lean: .215 } },
  pail: { rim: .9, h: 1.42, wall: y => .66 + .24 * clamp(y / 1.42), dome: 1.36, flat: .95, over: 1.52, tag: { r: .25, at: [.053, .006, .888], yaw: .06, lean: .255 } },
  basket: { rim: 1.12, h: 1.05, wall: y => .84 + .28 * Math.pow(clamp(y / 1.05), .7), dome: 1.5, flat: .8, over: 1.5, tag: { r: .19, at: [.717, .006, .924], yaw: .66, lean: .35 } },
  bag: { rim: .98, h: 1.3, wall: y => .98 - .06 * clamp(y / 1.3), dome: 1.34, flat: .9, over: 1.5, deep: .62, square: 3.4, tag: { r: .2, at: [.66, .34, .592], yaw: .35, lean: .13, way: .92 } },
  wrap: { rim: 1.44, h: 1.38, wall: y => y < .42 ? mix(.52, .3, smooth(0, .42, y)) : mix(.3, 1.44, Math.pow(clamp((y - .42) / .96), .85)), dome: 1.5, flat: .84, over: 1.5, tie: { y: .42, r: .33 }, tag: { r: .15, at: [.24, .06, .74], yaw: .1, lean: .4, knot: [.03, .44, .47] } }, // craft paper round the stems, tied at the waist; only in «Свой букет»
};
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
// Both lines of the logo are pulled to one width, as the shop writes them
const spread = (g, text, x, y, w) => { const l = [...text], s = l.map(c => g.measureText(c).width), gap = (w - s.reduce((a, b) => a + b)) / (l.length - 1); g.textAlign = 'left'; l.forEach((c, i) => { g.fillText(c, x, y); x += s[i] + gap; }); };
const logo = () => canvas(1024, 1024, (g, w) => {
  g.fillStyle = '#fffdfb'; g.fillRect(0, 0, w, w); g.fillStyle = '#d97fbb'; g.beginPath(); g.arc(w / 2, w / 2, 478, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(w / 2, w / 2, 446, 0, 7); g.stroke();
  g.fillStyle = '#fff'; g.font = '400 142px Jost'; spread(g, 'ЛАВАНДА', 142, 478, 740); spread(g, 'ЦВЕТЫ', 142, 642, 740); g.font = '400 92px Jost'; g.textAlign = 'center'; g.fillText(SHOP.love, w / 2, 790); g.beginPath(); g.arc(w / 2, 158, 26, 0, 7); g.fillStyle = '#8c4a78'; g.fill();
});
const wordmark = ink => canvas(2048, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = '500 168px Jost'; g.fillStyle = ink; spread(g, SHOP.latin, 24, 188, w - 48); });

// A surface around the axis: r(y, angle), closed below, with a lip
export function turned({ wall, h }, { nu = 72, nv = 18, bump, lip = .025 } = {}) {
  const pos = [], uv = [], idx = [], col = [], P = [];
  for (let j = 0; j <= 3; j++) P.push([j / 3, 0, 0]); for (let j = 0; j <= nv; j++) P.push([1, j / nv, 0]); P.push([1, 1.012, lip * .5], [1, 1.005, -lip]); for (let j = 1; j <= 4; j++) P.push([1, 1 - j * .14, -lip * 1.6]);
  P.forEach(([k, v, off]) => { for (let i = 0; i <= nu; i++) { const a = i / nu * 2 * PI, y = v * h, [d, ao] = bump && k === 1 ? bump(a, v) : [0, 1], r = wall(y) * k + off + d; pos.push(sin(a) * r, y + (k < 1 ? .012 : 0), cos(a) * r); uv.push(i / nu, v); col.push(ao, ao, ao); } });
  for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeTangents(); return g; // tangents: without them the brushed shine is worked out triangle by triangle and shows as tiles
}
export const weave = (a, v) => { const rows = 13, row = v * rows, i = floor(row), t = (row - i) * 2 - 1, over = sin(a * 24 + i * PI), body = sqrt(max(0, 1 - t * t)); return [.035 * over * body + .02 * body, clamp(.3 + .55 * body + .3 * over * body)]; };
// Willow: every strand has its own colour, long fibres, here and there bark or a knot. Laid out to match weave()
let osier; export const wicker = () => osier ??= [1, 0].map(tone => { const t = canvas(1040, 416, (g, w, h) => { const R = rng(31), hue = (l, a) => tone ? `hsl(${28 + R() * 12} ${18 + R() * 26}% ${l}% / ${a})` : `hsl(0 0% ${l}% / ${a})`; g.fillStyle = tone ? '#d8cbb6' : '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 13; i++) for (let k = 0; k < 52; k++) { const x = (k + (i % 2) * .5) * 20 - 10, y = i * 32; g.fillStyle = hue(tone ? 62 + 32 * R() : 40 + 20 * R(), .75); g.fillRect(x, y, 20.5, 32); }
  for (let i = 0; i < 7000; i++) { const y = R() * h, x = R() * w, l = 12 + R() * 70; g.strokeStyle = hue(R() < .55 ? 24 + 30 * R() : 80 + 20 * R(), .1 + .28 * R()); g.lineWidth = .5 + R() * 1.1; for (const d of [0, -w]) { g.beginPath(); g.moveTo(x + d, y); g.lineTo(x + d + l, y + R() * 2 - 1); g.stroke(); } }
  for (let i = 0; i < 90; i++) { g.fillStyle = hue(18 + 14 * R(), .55); g.beginPath(); g.ellipse(R() * w, R() * h, 2 + R() * 7, 1 + R() * 2, 0, 0, 7); g.fill(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (!tone) t.colorSpace = THREE.NoColorSpace; return t; });
export const willow = (tint, more) => { const [map, bumpMap] = wicker(); return new THREE.MeshStandardMaterial({ color: new THREE.Color(tint).multiplyScalar(1.18), map, bumpMap, bumpScale: .9, roughness: .72, ...more }); };
// Satin close by: fine threads along the band, here and there a thicker one, and a tighter line at both edges
const weft = rough => { const t = canvas(256, 256, (g, w, h) => { const R = rng(rough ? 6 : 7); g.fillStyle = rough ? '#808080' : '#fafafa'; g.fillRect(0, 0, w, h); for (let i = 0; i < 128; i++) { const k = rough ? 90 + R() * 90 : 244 + R() * 11; g.fillStyle = `rgb(${k},${k},${k})`; g.fillRect(i * 2, 0, 1 + R(), h); } for (let i = 0; i < 500; i++) { const k = rough ? R() * 255 : 236 + R() * 19; g.fillStyle = `rgba(${k},${k},${k},.4)`; const x = R() * w, y = R() * h, l = 8 + R() * 50; g.fillRect(x, y, 1, l); g.fillRect(x, y - h, 1, l); } g.fillStyle = rough ? '#d0d0d0' : '#e6e2e3'; for (const x of [3, w - 10]) g.fillRect(x, 0, 7, h); }); t.wrapT = THREE.RepeatWrapping; if (rough) t.colorSpace = THREE.NoColorSpace; return t; };
// The bucket: a pressed foot, two ribs, a seam behind, the rim rolled outwards over a wire, and enamel that is not quite even
const pail = v => { const pos = [], uv = [], col = [], idx = [], nu = 120, P = [[.02, .03, .3], [v.wall(0) - .03, .03, .3], [v.wall(0) - .012, .004, .3], [v.wall(0) + .014, 0, .5], [v.wall(0) + .02, .014, .7], [v.wall(0) + .008, .03, .7]], rib = (y, at, h = .011, w = .016) => h * Math.exp(-(((y - at) / w) ** 2)); for (let i = 0; i <= 56; i++) { const y = mix(.045, v.h - .05, i / 56); P.push([v.wall(y) + rib(y, .1) + rib(y, .135) + rib(y, 1.31), y, 1 - .3 * (Math.exp(-(((y - .117) / .012) ** 2)) + smooth(v.h - .1, v.h - .05, y))]); }
  const R = .03, cx = v.wall(v.h) + .016, cy = v.h - .024; for (let i = 0; i <= 12; i++) { const a = mix(-2.2, PI + .2, i / 12); P.push([cx + cos(a) * R, cy + sin(a) * R, i < 3 ? .55 : 1]); } for (const [y, k] of [[.07, .7], [.14, .5], [.24, .3], [.4, .16], [.7, .1]]) P.push([v.wall(v.h - y) - .018, v.h - y, k]);
  P.forEach(([r, y, k]) => { for (let i = 0; i <= nu; i++) { const a = i / nu * 2 * PI, seam = r > .1 && y > .04 && y < v.h - .06 ? .007 * smooth(3.42, 3.425, a) * (1 - smooth(3.5, 3.56, a)) : 0, q = r + seam + .0035 * sin(a * 2 + 1) * y; pos.push(sin(a) * q, y, cos(a) * q); uv.push(i / nu, y / v.h); const c = k * (1 - .25 * Math.exp(-(((a - 3.415) / .012) ** 2))); col.push(c, c, c * .985); } }); for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
let glaze; const enamel = () => glaze ??= Object.fromEntries(['map', 'rough'].map(k => { const c = k === 'map', t = canvas(1024, 512, (g, w, h) => { const R = rng(77); g.fillStyle = c ? '#f7f5f2' : '#7a7a7a'; g.fillRect(0, 0, w, h); const at = (x, f) => { for (const d of [-w, 0, w]) f(x + d); };
    for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, r = 40 + R() * 130, k = R(), s = R(); at(x, X => { const q = g.createRadialGradient(X, y, 0, X, y, r), tone = c ? (k < .6 ? '196,186,172' : '255,255,255') : (k < .5 ? '60,60,60' : '170,170,170'); q.addColorStop(0, `rgba(${tone},${.05 + .09 * s})`); q.addColorStop(1, `rgba(${tone},0)`); g.fillStyle = q; g.fillRect(X - r, y - r, 2 * r, 2 * r); }); } // the paint lies thicker here, thinner there
    for (let i = 0; i < 260; i++) { const x = R() * w, y = h * (1 - R() ** 2.2 * .9), l = 4 + R() * 34, k = (R() - .5) * 1.2; g.strokeStyle = c ? `rgba(120,108,94,${.04 + .12 * R()})` : `rgba(210,210,210,${.1 + .25 * R()})`; g.lineWidth = .5 + R(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * cos(k), y + l * sin(k)); g.stroke(); } // scratches, most of them low
    if (c) { const q = g.createLinearGradient(0, h, 0, h * .8); q.addColorStop(0, 'rgba(126,110,92,.34)'); q.addColorStop(1, 'rgba(126,110,92,0)'); g.fillStyle = q; g.fillRect(0, h * .8, w, h * .2); for (let i = 0; i < 26; i++) { const x = R() * w, y = R() < .7 ? h * .012 + R() * 5 : h - R() * 12, r = 1 + R() * 2.4; g.fillStyle = 'rgba(88,82,78,.75)'; g.beginPath(); g.ellipse(x, y, r * 1.6, r, R() * 3, 0, 7); g.fill(); } } }); // and chips at the rim and the foot
  t.wrapS = THREE.RepeatWrapping; if (!c) t.colorSpace = THREE.NoColorSpace; return [k, t]; }));
const lug = () => { const s = new THREE.Shape(); s.moveTo(-.075, -.05); s.quadraticCurveTo(-.085, -.075, -.055, -.075); s.lineTo(.055, -.075); s.quadraticCurveTo(.085, -.075, .075, -.05); s.quadraticCurveTo(.045, .075, 0, .078); s.quadraticCurveTo(-.045, .075, -.075, -.05); const plate = new THREE.ExtrudeGeometry(s, { depth: .008, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 2, curveSegments: 10 }), P = [plate.toNonIndexed()], put = (g, x, y, z) => { g.translate(x, y, z); P.push(g.toNonIndexed()); }; for (const d of [-1, 1]) { const r = new THREE.SphereGeometry(.014, 10, 5, 0, 7, 0, PI / 2); r.rotateX(PI / 2); put(r, d * .045, -.045, .011); } const eye = new THREE.TorusGeometry(.024, .008, 7, 18); eye.rotateY(PI / 2); put(eye, 0, .04, .026);
  const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(P.flatMap(q => [...q.attributes[k].array]), n)); g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };
let green; const tuft = () => green ??= canvas(256, 256, (g, w, h) => { const R = rng(3); g.fillStyle = '#6a6a58'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const x = R() * w, y = R() * h, a = R() * 7, l = 3 + R() * 7, k = 40 + R() * 190; g.strokeStyle = `rgba(${k * .92},${k},${k * .62},.55)`; g.lineWidth = .6 + R() * .8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * l, y + sin(a) * l); g.stroke(); } });
const moss = (r, { square: q, deep = 1 }) => { const n = 26, m = 84, p = [0, .05, 0], uv = [.5, .5], idx = [], bump = (x, z) => .028 * sin(x * 11 + 2 * sin(z * 7)) * sin(z * 12 + 1.5 * sin(x * 9)) + .012 * sin(x * 31 + z * 5) * sin(z * 27); for (let j = 1; j <= n; j++) for (let i = 0; i < m; i++) { const a = i / m * 2 * PI, k = j / n, e = r * k * (q ? (abs(cos(a)) ** q + abs(sin(a)) ** q) ** (-1 / q) : 1), x = sin(a) * e, z = cos(a) * e * deep; p.push(x, .05 * (1 - k * k) + bump(x, z) * (1 - k ** 8) - .03 * k ** 14 /* its edge rolls down, away from what lies round it */, z); uv.push(.5 + x * 1.5, .5 + z * 1.5); } for (let i = 0; i < m; i++) { idx.push(0, 1 + i, 1 + (i + 1) % m); for (let j = 0; j < n - 1; j++) { const a = 1 + j * m + i, b = 1 + j * m + (i + 1) % m; idx.push(a, a + m, b, b, a + m, b + m); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
const patch = ({ wall }, y0, y1, half, off, deep = 1) => { const n = 24, m = 6, p = [], uv = [], idx = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i / n * 2 - 1) * half, y = mix(y0, y1, j / m), r = wall(y) + off; p.push(sin(a) * r, y, cos(a) * r * deep); uv.push(i / n, j / m); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
export const wire = (pts, r, n = 60, round = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), n, r, round);

// The shade under what lies on the table: [x, z, half width, height] stamped into one soft picture. Where a thing touches the wood it is darkest
const SHADE = { x: -2.4, z: 0, w: 4.8, h: 2.4, n: 384, m: 192 };
function shadeOf(marks) {
  const { x: X, z: Z, w, h, n, m } = SHADE, d = new Uint8Array(n * m * 4); for (let i = 0; i < d.length; i += 4) { d[i] = 26; d[i + 1] = 11; d[i + 2] = 9; }
  for (const [x, z, r, y] of marks) { const deep = .72 * (1 - smooth(0, .22, y)), far = r + .05 + y * .4; if (deep <= 0) continue; for (let j = max(0, floor((z - far - Z) / h * m)); j <= min(m - 1, (z + far - Z) / h * m); j++) for (let i = max(0, floor((x - far - X) / w * n)); i <= min(n - 1, (x + far - X) / w * n); i++) { const l = Math.hypot((i + .5) / n * w + X - x, (j + .5) / m * h + Z - z), q = ((m - 1 - j) * n + i) * 4 + 3; d[q] = max(d[q], 255 * deep * (1 - smooth(r * .7, far, l))); } }
  const t = new THREE.DataTexture(d, n, m); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const g = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); g.rotation.x = -PI / 2; g.position.set(X + w / 2, .003, Z + h / 2); return g;
}

// ---- nothing goes through anything. A flower is a few balls (room() in flora.js), a stem is a line of points
const ball = (f, [h, r], out = V(), pos = f.pos, up = f.dir) => { out.copy(pos).addScaledVector(up, h * f.size * f.wide.y); out.r = r * f.size * (f.wide.x + f.wide.z) / 2; return out; };
export const balls = (f, pos = f.pos, up = f.dir) => room(f.kind, f.variant).map(b => ball(f, b, V(), pos, up));
// is a point inside a head? The head is as flat as its petals are. above: also everything straight above it, where it will slide in
export const inside = (f, q, k = 1, above = false, pos = f.pos, up = f.dir) => {
  const x = q.x - pos.x, y = q.y - pos.y, z = q.z - pos.z, R = f.room ??= room(f.kind, f.variant), h = x * up.x + y * up.y + z * up.z, rad2 = max(0, x * x + y * y + z * z - h * h); let worst = 0;
  for (let i = 0; i < R.length; i++) { const r = R[i][1] * f.size * k; if (rad2 > r * r) continue; const v = h - R[i][0] * f.size * f.wide.y, w = above && v > 0 ? 0 : v / (r * R.flat); if (w < 1 && w > -1) worst = max(worst, 1 - sqrt(rad2 / (r * r) + w * w)); } return worst;
};
// Pushes the heads apart until they only touch, also on the way in. What finds no place is left out
function crowd(L, settle, pin) {
  const d = V(), at = new Map(), gap = (a, b, first) => { let worst = 0; const A = at.get(a), B = at.get(b); for (const p of A) for (const q of B) { d.copy(p).sub(q); const along = -d.dot(a.axis); if (first && along > 0) d.addScaledVector(a.axis, along); const l = d.length() || .001, miss = 1 - l / ((p.r + q.r)); if (miss > worst) { worst = miss; gap.d.copy(d).multiplyScalar((p.r + q.r) / l - 1); } } return worst; }; gap.d = V();
  const when = f => f.acid ? 9 : f.first ? -9 : f.n.y, late = (a, b) => when(a) > when(b);
  for (let round = 0; ; round++) {
    let bad = new Map();
    for (let it = 0; it < 40; it++) { bad = new Map(); const move = new Map(L.map(f => [f, V()])); for (const f of L) at.set(f, balls(f));
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { let a = L[i], b = L[j]; if (!late(a, b)) [a, b] = [b, a]; const w = gap(a, b, a.first && b.first); if (w <= 0) continue; const k = pin(b) - pin(a); move.get(a).addScaledVector(gap.d, k < 0 ? 0 : k ? .9 : .5); move.get(b).addScaledVector(gap.d, k > 0 ? 0 : k ? -.9 : -.5); if (w > .05) for (const f of [a, b]) bad.set(f, (bad.get(f) ?? 0) + w); }
      if (!bad.size && it > 4) break; for (const [f, m] of move) if (m.lengthSq() > 1e-8) { f.n.add(m.clampLength(0, .15)); settle(f); } }
    if (!bad.size || round > 110) return; const last = f => !L.some(o => o !== f && o.kind === f.kind && o.colours === f.colours), out = [...bad]
      .filter(([f]) => !pin(f) && (round > 80 || !last(f))).sort((a, b) => b[1] - a[1])[0]; if (!out) return; const f = out[0]; f.full ??= f.size; if (f.size > f.full * .8) { f.size *= .87; settle(f); } else if (!f.first) L.splice(L.indexOf(f), 1); else f.full *= .9; // first a smaller bloom, then none
  }
}
// The curve of a stem: from pos along away (one unit), bent by bend
export const bendOf = (away, up, L, out = V()) => { out.copy(up).multiplyScalar(-1).addScaledVector(away, up.dot(away)); const k = L / 9.48; return out.multiplyScalar(k).clampLength(0, .2); };
const DP = V(), drop = (away, L) => { DP.copy(away).multiplyScalar(1 - FALL); DP.y -= FALL; return DP.normalize().sub(away).multiplyScalar(L / 3 * smooth(.1, .55, -away.y)); };
export const stemAt = (pos, away, bend, L, t, out = V(), slip = 0, w = min(1, t - slip)) => out.copy(pos).addScaledVector(away, L * (w + slip)).addScaledVector(bend, swell(w) - swell(-slip)).addScaledVector(drop(away, L), max(0, w) ** 3 - max(0, -slip) ** 3);
const WIDTH = .062;
function bundle(L, neck, aim) {
  const S = L.filter(f => f.kind !== 'bauble' && !f.bare).sort((a, b) => Math.hypot(a.pos.x, a.pos.z) - Math.hypot(b.pos.x, b.pos.z)), at = [.05, .13, .21, .29, .38, .5, .7, 1]; S.forEach((f, i) => { const a = Math.atan2(f.pos.z, f.pos.x) + 1.35 * smooth(0, 6, i), k = .042 * sqrt(i); f.cross.set(cos(a) * k, neck, sin(a) * k); aim(f); });
  const P = S.map(() => at.map(() => V())), away = V(), b = V(), lay = i => { const f = S[i]; away.copy(f.axis).negate(); bendOf(away, f.dir, HANG, b); at.forEach((t, k) => stemAt(f.pos, away, b, HANG, t, P[i][k])); };
  S.forEach((f, i) => lay(i)); const M = S.map(() => V());
  for (let it = 0; it < 90; it++) { let any = false; for (const m of M) m.set(0, 0, 0); // two stems that come too near make room for each other in the hand
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const l = apart(P[i], P[j], near); if (l >= WIDTH) continue; any = true; near.y = 0; if (near.lengthSq() < 1e-8) near.set(cos(i), 0, sin(i)); near.setLength((WIDTH + .004 - l) * .6); M[i].add(near); M[j].sub(near); }
    if (!any) break; S.forEach((f, i) => { if (!M[i].lengthSq()) return; f.cross.add(M[i].clampLength(0, .04)); aim(f); lay(i); }); }
  // a stem that was pushed far out looks for a way back into the hand: the nearest place to the middle where it touches nothing
  const old = V(), far = f => Math.hypot(f.cross.x, f.cross.z), mid = S.map(far).sort((a, b) => a - b)[S.length >> 1]; S.map((f, i) => i).filter(i => far(S[i]) > mid * 1.3).sort((a, b) => far(S[b]) - far(S[a])).forEach(i => { const f = S[i], l = far(f), a0 = Math.atan2(f.cross.z, f.cross.x); old.copy(f.cross);
    for (let k = .05; k < l * .93; k += .025) for (let n = 0; n < 24; n++) { const a = a0 + (n % 2 ? 1 : -1) * ((n + 1) >> 1) * .262; f.cross.set(cos(a) * k, neck, sin(a) * k); aim(f); lay(i); if (S.every((g, j) => j === i || apart(P[i], P[j]) >= WIDTH - .008)) return; } f.cross.copy(old); aim(f); lay(i); });
  S.forEach((f, i) => { if (f.green && S.some((g, j) => g !== f && !g.bare && apart(P[i], P[j]) < .045)) f.bare = true; }); // a green that still finds no way through the hand is cut short: a leaf tucked in, without a stem
}
// Does a stem, or the bud that comes up along it, go through this leaf? stems: rows of points
const LP = V(), pierced = (stems, f, dots, M, room = .0062) => { const near = []; for (const s of stems) for (let i = 1; i < s.length; i++) if (s[i].distanceTo(f.pos) < f.size * 1.5) near.push(s[i - 1], s[i], max(room, s.of.green || s.of.first ? 0 : (.24 * s.of.size) ** 2)); return near.length && dots.some(d => { LP.set(...d).applyMatrix4(M); for (let i = 0; i < near.length; i += 3) { const a = near[i], b = near[i + 1], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, t = clamp(((LP.x - a.x) * x + (LP.y - a.y) * y + (LP.z - a.z) * z) / (x * x + y * y + z * z)); if ((LP.x - a.x - x * t) ** 2 + (LP.y - a.y - y * t) ** 2 + (LP.z - a.z - z * t) ** 2 < near[i + 2]) return true; } return false; }); };
const FULL = [1], GROW = [1, .75, .5]; // a filler leaf grows among open blooms: it must be clear at every size
// A place for a leaf: in a gap, clear of every bloom and of the way it comes in. If there is none at any size, the leaf stays on the table
function tuckIn(f, heads, stems, greens, { dome, flat, deep, y0, lim, neck }, R) {
  const dots = points(f.kind, f.variant, 130), M = new THREE.Matrix4(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), p = V(), d2 = V(), size = f.size, near = greens.filter(g => g !== f && g.set2), step = f.kind === 'fir' ? 1 : 2; let best = null;
  for (const scale of [1, .8, .64]) { f.size = size * scale;
    for (let k = 0; k < 150; k++) { const c = mix(f.kind === 'fir' ? .8 : .85, max(lim, -.3), ((k * 37) % 150 + .5) / 150), a = k * GOLD + f.roll, n = V(cos(a) * sqrt(1 - c * c), c, sin(a) * sqrt(1 - c * c)); if (near.some(g => g.n.distanceTo(n) < .24)) continue;
      const sink = (f.bare ? [.62, .8, .95] : [.34, .52, .72])[k % 3] * mix(1, scale, .5); f.pos = V(n.x * (dome - sink), y0 + max(n.y, -.32) * (dome * flat - sink * .8) - (n.y < .1 ? .14 : 0), n.z * (dome - sink) * deep); f.cross = V(n.x * .15, neck, n.z * .15);
      if (f.bare && (n.y < .3 || !heads.some(h => h.pos.distanceTo(f.pos) < h.size + .22))) continue; // without a stem it stands close under a bloom, not at the side where its cut end shows
      f.axis = f.pos.clone().sub(f.cross).normalize(); if (heads.some(h => [.12, .28, .45, .65].some(t => inside(h, p.copy(f.pos).addScaledVector(f.axis, -t), 1) > 0))) continue;
      for (const low of n.y < .3 ? [-.1, .3] : [.3]) { f.dir = V(n.x, n.y / flat + low, n.z / deep).normalize(); if (!f.bare) f.dir.lerp(f.axis, .65).normalize(); q.setFromUnitVectors(UP, f.dir);
        for (let w = 0; w < 4; w++) { f.roll2 = f.roll + w * 1.57; M.compose(f.pos, qa.setFromAxisAngle(UP, f.roll2).premultiply(q), V().copy(f.wide).multiplyScalar(f.size)); let hit = 0; const by = heads.filter(h => { const far = 1.35 * f.size + 1.2 * h.size + (h.kind === 'delphinium' ? 1.3 : h.kind === 'tulip' ? .3 : 0); d2.copy(f.pos).sub(h.pos); const up = d2.dot(h.axis); return d2.lengthSq() - max(0, up) ** 2 < far * far; });
          for (let i = 0; i < dots.length && hit <= .05; i += 1) for (const k of f.bare ? GROW : FULL) { p.set(...dots[i]).multiplyScalar(k).applyMatrix4(M); if (p.y < neck + .15 + (abs(p.x) < .5 ? .65 * max(0, p.z - .2) : 0)) { hit = 1; break; } for (const h of by) if ((hit = max(hit, inside(h, p, .97, true, h.pos, h.axis), inside(h, p, 1.02))) > .05) break; if (hit > .05) break; }
          if (hit > .05 || pierced(stems, f, dots, M)) continue; f.n = n; f.roll = f.roll2; f.set2 = true; return true; } } } }
  f.size = size; return false;
}
// The row: close, but with room between the heads. Every second one stands a step back
function rows(line) {
  const mid = line.findIndex(f => f.row === 3), put = (f, x) => { f.stand = V(x, 2.7 + .16 * sin(f.row * 2.4) - abs(x) * .1, f.row % 2 ? .16 : -.42); }, up = f => V((f.row - 3) * .1, 1, .75).normalize();
  put(line[mid], 0); for (const side of [-1, 1]) { let x = 0; const done = [line[mid]]; for (let i = mid + side; line[i]; i += side) { const f = line[i]; for (x += side * .3; ; x += side * .02) { put(f, x); const A = balls(f, f.stand, up(f)); if (done.every(o => balls(o, o.stand, up(o)).every(q => A.every(p => p.distanceTo(q) > (p.r + q.r) * 1.0)))) break; } done.push(f); } }
}
const TP = V(), TQ = V(), near = V(); // scratch paper
// The seven of the row leave the basket together, as a hand would take them: held where the stems cross, out along the stems under the handle, then upright and down on to the table
export const TAKE = [1.06, 1.46], GQ = new THREE.Quaternion(), G0 = new THREE.Quaternion(), GO = V(), G1 = V(), G2 = V(), G3 = V(), ONE = new THREE.Quaternion(); let grip;
function sheaf(f, X) { // the hand at the moment X (0..1): GO where it is, GQ how it is turned
  if (!grip) { const q = turnAt(1), u = V(cos(.14), sin(.14), 0).applyQuaternion(q); grip = { o: inTrug(1, V(.05, .95, 0)), u, q: new THREE.Quaternion().setFromUnitVectors(UP, u) }; }
  G0.setFromAxisAngle(UP, f.twist).premultiply(grip.q); GQ.copy(G0).slerp(ONE, smooth(.3, 1, X)); const h = 1 - X; G3.set(0, f.cross.y + f.stand2, 0); G1.copy(grip.o).addScaledVector(grip.u, 3).y += .7; G2.copy(G3).add(TQ.set(.9, .9, .7));
  GO.copy(grip.o).multiplyScalar(h * h * h).addScaledVector(G1, 3 * h * h * X).addScaledVector(G2, 3 * h * X * X).addScaledVector(G3, X * X * X);
}
const LO = { pos: V(), a: V(), z: V() };
// Where a flower is at the moment s: o.pos, o.a (its up), o.z (where its stem goes), o.L (how long that is), o.b (how it bends), o.slip (how far from its place along its own path), o.k (its size). No memory
const comes = f => f.acid ? [2.05 + f.turn * .4, .5] : f.bare ? [1.86, .14] : f.green ? [1.52 + f.turn * .3, .13] : [1.48 + f.turn * .21, .3]; // when it comes into the hand, and how long that takes
export const pose = (f, s, o) => {
  const inRow = f.row !== undefined, [start, len] = comes(f), x = inRow ? smooth(f.lag ?? 0, 1, (s - TAKE[0]) / (TAKE[1] - TAKE[0])) : clamp((s - start) / len), g = smooth(0, 1, x), L = o.L = mix(HANG, mix(2.35, 1.12, smooth(4.42, 4.82, s)), smooth(4, 4.25, s)); TP.copy(f.axis).negate(); o.slip = 0; o.cut = mix(1, f.cut ?? 1, (inRow ? x : 1) * (1 - smooth(4, 4.25, s))); // o.cut: how much of the stem is left, cut at the foot
  if (inRow) { o.k = mix(max(f.size, .24) / f.size, 1, smooth(.3, 1, x)); if (x === 1) { o.pos.copy(f.pos); o.a.copy(f.dir); o.z.copy(TP); }
    else { sheaf(f, x); lain(f, 1, LO); G0.invert(); const e = smooth(.22 + f.wait, .9, x), bump = 4 * e * (1 - e); o.pos.copy(LO.pos).sub(grip.o).applyQuaternion(G0).lerp(TQ.copy(f.pos).setY(f.pos.y - f.cross.y), e); o.pos.y += bump * f.lift; o.pos.x += bump * f.side; o.pos.applyQuaternion(GQ).add(GO); o.pos.y -= f.stand2;
      o.a.copy(LO.a).applyQuaternion(G0).lerp(f.dir, e).normalize().applyQuaternion(GQ); o.z.copy(LO.z).applyQuaternion(G0).lerp(TP, e).normalize().applyQuaternion(GQ); }
    bendOf(o.z, o.a, L, o.b); }
  else { // the others come up through the hand along their own stem, as buds, and open when they stand in their gap. Nothing hangs over the bunch, no stem sweeps past another
    const w = (f.kind === 'bauble' || f.bare ? 0 : f.green ? .3 * (1 - g) : .75 * (1 - smooth(0, .72, x))) / L; o.slip = -w; o.z.copy(TP); bendOf(TP, f.dir, L, o.b); stemAt(f.pos, TP, o.b, L, w, o.pos); o.a.copy(f.dir); if (w > 0) { drop(TP, L); o.a.copy(TP).multiplyScalar(L).addScaledVector(o.b, 9.48 * (1 - w) ** 2 * (1 - 4 * w)).addScaledVector(DP, 3 * w * w).normalize().negate().lerp(f.dir, smooth(.5, .72, x)).normalize(); }
    o.k = f.green ? smooth(0, .8, x) : smooth(0, .12, x) * mix(.2, 1, smooth(.7, 1, x)); }
  return o;
};
export const paper = () => ({ pos: V(), a: V(), z: V(), b: V() });
// On the way from the basket to the hand each of the seven finds its place among the others. When, how far up and how far aside is tried out until they pass each other; so is how the hand turns (twist). Heads never go through heads or stems; two stems may cross for a moment, which nobody sees
function lead(line) {
  const R = rng(line.length * 7 + floor(line[0].size * 1e4)), n = line.length, o = paper(), rooms = line.map(f => room(f.kind, f.variant)), times = [...Array(64)].map((_, i) => mix(TAKE[0], TAKE[1], (i + 1) / 64)), free = () => [R() * .4, (R() - .5) * 1.6, (R() - .5) * 1.6, R() * .4], give = (f, k) => { [f.wait, f.lift, f.side, f.lag] = k; };
  const film = (f, i) => times.map(s => { pose(f, s, o); return { segs: [...Array(12)].map((_, k) => stemAt(o.pos, o.z, o.b, o.L, (k + .3) / 11.3)), B: rooms[i].map(b => { const l = ball(f, b, V(), o.pos, o.a); l.r *= o.k; return l; }) }; }); // all its places on the way
  const meet = (A, B, most) => { let sum = 0; for (let t = 0; t < times.length && sum < most; t++) { const a = A[t], b = B[t]; for (const p of a.B) { for (const q of b.B) sum += max(0, (p.r + q.r) * .98 - p.distanceTo(q)) * 3; for (const q of b.segs) sum += max(0, p.r - p.distanceTo(q)) * 4; } for (const p of b.B) for (const q of a.segs) sum += max(0, p.r - p.distanceTo(q)) * 4; sum += max(0, .05 - apart(a.segs, b.segs)) * .2; } return sum; };
  let best = 1e9, keep; const starts = [...Array(16)].map((_, i) => { const twist = (i / 16 - .5) * 2 * PI; line.forEach(f => { f.twist = twist; give(f, [0, 0, 0, 0]); }); const F = line.map(film); let sum = 0; F.forEach((a, i) => { for (let j = 0; j < i; j++) sum += meet(a, F[j], 1e9); }); return { twist, F, sum }; }).sort((a, b) => a.sum - b.sum);
  for (const { twist, F } of starts.slice(0, 5)) { // one flower at a time looks for a better way past the other six: only its own meetings change
    line.forEach(f => { f.twist = twist; }); const K = line.map(() => [0, 0, 0, 0]), M = F.map(a => F.map(b => a === b ? 0 : meet(a, b, 1e9))), hurt = i => M[i].reduce((a, b) => a + b, 0); let sum = 1e9;
    for (let it = 0; it < 2000; it++) { const H = line.map((_, i) => hurt(i)); sum = H.reduce((a, b) => a + b, 0) / 2; if (sum < .002) break; let r = R() * sum * 2, i = 0; while (i < n - 1 && (r -= H[i]) > 0) i++; const w = R() < .5 ? .25 : 1, q = K[i];
      const k = R() < .4 ? free() : [clamp(q[0] + (R() - .5) * .2 * w, 0, .45), q[1] + (R() - .5) * .8 * w, q[2] + (R() - .5) * .8 * w, clamp(q[3] + (R() - .5) * .3 * w, 0, .45)]; give(line[i], k); const a = film(line[i], i), row = []; let own = 0; for (let j = 0; j < n && own < H[i]; j++) own += row[j] = j === i ? 0 : meet(a, F[j], H[i] - own);
      if (own < H[i]) { F[i] = a; K[i] = k; row.forEach((x, j) => { M[i][j] = M[j][i] = x; }); } }
    if (sum < best) { best = sum; keep = { twist, K }; } if (best < .002) break; }
  line.forEach((f, i) => { f.twist = keep.twist; give(f, keep.K[i]); }); return best;
}
// The nearest two lines of points come to each other
const S1 = V(), S2 = V(), S3 = V();
export function apart(A, B, out) {
  let m = 9; for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < B.length - 1; j++) { const d1 = S1.copy(A[i + 1]).sub(A[i]), d2 = S2.copy(B[j + 1]).sub(B[j]), r = S3.copy(A[i]).sub(B[j]); if (r.lengthSq() > 2.2) continue; const a = d1.lengthSq(), e = d2.lengthSq(), f = d2.dot(r), c = d1.dot(r), b = d1.dot(d2), q = a * e - b * b; let s = q > 1e-9 ? clamp((b * f - c * e) / q) : 0, t = (b * s + f) / e; if (t < 0) { t = 0; s = clamp(-c / a); } else if (t > 1) { t = 1; s = clamp((b - c) / a); } const l = r.addScaledVector(d1, s).addScaledVector(d2, -t).length(); if (l < m) { m = l; out?.copy(r); } } return m;
}
// Leaves on the stems of the row: under the heads, turned to where nothing stands
const TWIG = .5, M0 = new THREE.Matrix4(), Q0 = new THREE.Quaternion();
export const leafAt = (o, l, off, out) => { const h = l.h + off * .3, ld = V(cos(l.a), l.up * (1 - off), sin(l.a)).normalize(), k = l.k * (1 - off); return out.compose(stemAt(o.pos, o.z, o.b, o.L, min(1, h / o.L)).addScaledVector(ld, TWIG * k), Q0.setFromUnitVectors(UP, ld), V(k, k, k)); };
function dress(line) {
  const dots = points('foliage', 0, 60), O = line.map(f => { const o = paper(); o.L = HANG; o.a.set((f.row - 3) * .1, 1, .75).normalize(); o.z.set(-o.a.x, -1, -o.a.z * .3).normalize(); o.pos.copy(f.stand); bendOf(o.z, o.a, HANG, o.b); return o; }), stems = O.map((o, i) => [...Array(36)].map((_, k) => stemAt(o.pos, o.z, o.b, o.L, k / 35))), put = [], p = V();
  line.forEach(f => { f.leaves = []; });
  for (const h of [.5, .8, 1.15, 1.55, 2.0]) line.forEach((f, i) => { if (f.kind === 'tulip') return; let best = 0, keep; const turn = f.roll + h * 7;
    for (const k of [.56, .46, .36, .27]) { if (keep) break; for (let n = 0; n < 20; n++) { const l = { h: h + (n % 3) * .05, a: turn + n * 2.4, up: n % 2 ? .45 : .8, k }, M = leafAt(O[i], l, 0, M0); let ok = true; const mine = [];
      for (const d of dots) { p.set(...d).applyMatrix4(M); mine.push(p.clone()); if (p.y > O[i].pos.y || line.some((o, j) => p.distanceToSquared(O[j].pos) < 4 * o.size * o.size && inside(o, p, 1.08, false, O[j].pos, O[j].a) > 0) || stems.some((st, j) => (j !== i || p.distanceTo(st[floor(l.h / 3.5 * 35)]) > .16) && st.some(q => q.distanceToSquared(p) < .0032)) || put.some(q => q.distanceToSquared(p) < .0022)) { ok = false; break; } }
      if (ok) { keep = l; put.push(...mine); break; } } }
    if (keep) f.leaves.push(keep); });
}

const LEAFY = ['#3f7a2a', '#3f7a2a'];
// The families of green in one bouquet: [turn of hue, lightness, saturation]. Deep blue-green, fresh yellow-green, plain, deep again, soft grey-green, plain: dark ones twice, so the bouquet is no lighter on the whole
const GREENS = [[.08, .3, 1], [-.045, 1.85, .9], [0, .6, 1], [.05, 1.75, .5]], HS = {}; // four families of green, far apart in lightness as well as hue: deep blue-green, fresh yellow-green (a bit muted, never lime), plain mid green, soft grey-green like sage. [hue turn, lightness x, saturation x]
// ---- what goes where: heads on a dome, pushed apart until they only just touch
export function arrange(spec) {
  const R = rng(spec.seed), v = VESSELS[spec.container], k = spec.small ? .74 : 1, dome = v.dome * k, flat = v.flat * (spec.small ? 1.15 : 1), over = v.over, deep = v.deep ? .74 : 1, list = [];
  const room = 2 * (1 - cos(over)) * dome * dome * (deep + 1) / 2 * (spec.small ? 1.0 : 1.1) * (spec.full ?? 1);
  const add = (kind, colours, more = {}) => { const s = KINDS[kind].size * (.92 + .16 * R()); list.push({ kind, colours, size: s, r: KINDS[kind].green ? s * .3 : kind === 'delphinium' ? .3 : kind === 'tulip' ? .24 : s * .93, variant: floor(R() * 2), roll: R() * 6.28, ...more }); return list.at(-1).r ** 2; };
  let used = 0; for (let i = 0; i < spec.acid.n; i++) used += add(spec.acid.kind, spec.acid.colours, { acid: true });
  const area = spec.shares.reduce((s, f) => s + f.n * (KINDS[f.kind].size * .93) ** 2, 0), left = room * .97 - used;
  for (const f of spec.shares) { const n = max(1, Math.round(f.n * left / area)); for (let i = 0; i < min(n, 34); i++) add(f.kind, f.colours); }
  for (const f of spec.greens) for (let i = 0; i < f.n; i++) add(f.kind, f.colours, { green: true });
  // big heads and tall spires near the top, greens towards the edge; the acid heads apart from each other, where the eye falls first
  const heads = list.filter(f => !f.green), round = heads.filter(f => f.kind === 'mandarin'); round.forEach((f, i) => { f.variant = i % 3 === 1 ? 1 : 0; }); const keyed = heads.map(f => ({ f, k: f.kind === 'delphinium' ? R() * .45 : f.kind === 'tulip' && !spec.small ? R() * .7 : f.kind === 'bauble' || f.kind === 'mandarin' || f.kind === 'cone' ? .35 + R() * .65 : R() })).sort((a, b) => a.k - b.k);
  keyed.forEach(({ f }, i) => { const c = 1 - (i + .5) / heads.length * (1 - cos(over)), s = sqrt(1 - c * c), a = i * GOLD; f.n = V(cos(a) * s, c, sin(a) * s); });
  let q = 0; for (const f of heads) if (f.acid) { const a = [.62, 2.25, 1.35, -1.6, 4.1][q % 5] + (R() - .5) * .3, c = [.62, .5, .06, .5, .4][q % 5]; q++; f.n.set(cos(a) * sqrt(1 - c * c), c, sin(a) * sqrt(1 - c * c)); f.fixed = 1; }
  round.forEach((f, i) => { const [a, c] = [[1.02, .3], [2.02, .2], [2.62, .5], [.1, .4], [-1.1, .3], [-2.2, .45], [-1.7, .8]][i % 7]; f.n.set(cos(a) * sqrt(1 - c * c), c, sin(a) * sqrt(1 - c * c)); f.fixed = 1; }); // the fruit is seen from every side, never in a heap
  const seen = heads.find(f => !f.acid && f.size > .3 && f.kind !== 'delphinium' && f.kind !== 'hydrangea' && f.kind !== 'mandarin' && f.kind !== 'cone'); if (seen) { seen.n.set(-.05, .52, .85).normalize(); seen.fixed = 1; } // a good bloom looks at you
  list.filter(f => f.green).forEach((f, i, all) => { const fir = f.kind === 'fir', c = fir ? mix(.86, -.2, (i + .5) / all.length) : i % 3 ? mix(.2, -.05, R()) : .3 + R() * .5, a = i * GOLD + 1; f.n = V(cos(a) * sqrt(1 - c * c), c, sin(a) * sqrt(1 - c * c)); });
  const lim = cos(over), d = V();
  for (let it = 0; it < 90; it++) for (let i = 0; i < heads.length; i++) for (let j = i + 1; j < heads.length; j++) {
    const a = heads[i], b = heads[j]; d.copy(a.n).sub(b.n); const l = d.length() || .001, want = (a.r + b.r) / dome * 1.1; if (l >= want) continue;
    d.multiplyScalar((want - l) / l * .5); if (!a.fixed) a.n.add(d); else b.n.sub(d); if (!b.fixed) b.n.sub(d); for (const f of [a, b]) { f.n.normalize(); if (f.n.y < lim) { f.n.y = lim; f.n.normalize(); } }
  }
  // greens go where the gap between the heads is widest, and never over the blooms the eye comes close to
  for (const f of list.filter(f => f.green && f.kind !== 'fir')) { let best = -9, n; for (let k = 0; k < 160; k++) { const c = mix(1, lim, (k + .5) / 160), a = k * GOLD + f.roll, x = V(cos(a) * sqrt(1 - c * c), c, sin(a) * sqrt(1 - c * c)); let g = 9; for (const o of list) if (o !== f && (!o.green || o.set)) g = min(g, x.distanceTo(o.n) * dome - (o.green ? .1 : o === seen || o.acid ? o.r + .3 : o.r)); if (g > best) { best = g; n = x; } } f.n = n; f.set = 1; }
  const y0 = v.h + .18 + (spec.small ? .25 : 0), neck = y0 - 1.0;
  for (const f of list) { f.jit = (R() - .5) * .09 + (f.kind === 'delphinium' ? .35 * R() : 0); f.tilt = V(R() - .5, R() - .5, R() - .5).multiplyScalar(.22); f.wide = V(.95 + R() * .1, .92 + R() * .16, .95 + R() * .1); }
  const settle = f => {
    const up = f.kind === 'delphinium' ? .85 : f.kind === 'tulip' ? .55 : f.green ? .25 : .1, sink = f.green ? (f.kind === 'fir' ? .42 : f.kind === 'foliage' ? .5 : .72) : f.kind === 'tulip' ? .42 : f.kind === 'delphinium' ? .1 : f.kind === 'mandarin' ? f.size * .2 : f.size * .62;
    f.pos = V(f.n.x * (dome - sink), y0 + max(f.n.y, -.2) * (dome * flat - sink * .8) + f.jit, f.n.z * (dome - sink) * deep);
    f.dir = V(f.n.x, f.n.y / flat + up, f.n.z / deep).add(f.tilt).normalize(); aim(f);
  };
  // the way a flower goes in: along its own stem, so a stem never sweeps through its neighbours
  const aim = f => { f.cross ??= V(0, neck, 0); const a = V().copy(f.cross).sub(f.pos), l = a.length(), way = a.clone().normalize(); for (let i = 0; i < 4; i++) way.copy(a).addScaledVector(drop(way, HANG), -((l / HANG) ** 3)).normalize(); f.axis = way.negate(); };
  const front = l => l.reduce((a, b) => b.n.z + b.n.y * .4 > a.n.z + a.n.y * .4 ? b : a), face = seen ?? front(heads.filter(f => !f.acid)), note = front(heads.filter(f => f.acid)); // face: the one bloom the eye follows
  // the row: one of every kind, then more
  const rowed = [face]; for (const f of [...heads].sort((a, b) => R() - .5)) if (!f.acid && f.kind !== 'bauble' && f.kind !== 'mandarin' && f.kind !== 'cone' && !rowed.some(r => r.kind === f.kind && r.colours === f.colours)) rowed.push(f);
  for (const f of [...heads].sort((a, b) => b.n.y - a.n.y)) if (rowed.length < ROW && !f.acid && !rowed.includes(f) && f.kind !== 'bauble' && f.kind !== 'mandarin' && f.kind !== 'cone') rowed.push(f);
  rowed.length = min(ROW, rowed.length); for (const f of rowed) f.first = 1;
  heads.forEach(settle); let kept = heads.slice(); crowd(kept, f => { f.n.normalize(); const low = f.kind === 'delphinium' ? .45 : lim; if (f.n.y < low) { const k = sqrt((1 - low * low) / max(1e-6, 1 - f.n.y ** 2)); f.n.set(f.n.x * k, low, f.n.z * k); } settle(f); }, f => f === seen ? 2 : f.acid ? 1 : 0);
  const gone = new Set(heads.filter(f => !kept.includes(f)));
  // stems side by side where the hand holds them: the inner flowers in the middle, the outer ones round them, all leaning one way. That is the spiral
  const rods = (L, n = 10, step = .05) => L.filter(f => f.kind !== 'bauble' && !f.bare).map(f => { const away = f.axis.clone().negate(), b = bendOf(away, f.dir, HANG), r = [...Array(n)].map((_, i) => stemAt(f.pos, away, b, HANG, i * step)); r.of = f; return r; });
  bundle(kept, neck, aim); const stems = rods(kept);
  const green = list.filter(f => f.green); green.forEach(f => { settle(f); if (!tuckIn(f, kept, stems, green, { dome, flat, deep, y0, lim, neck }, R)) gone.add(f); });
  for (const f of gone) list.splice(list.indexOf(f), 1);
  // short leaves deep between the flowers, so that no gap looks through
  for (let i = 0, none = 0; i < 26 && none < 5; i++) { const f = { kind: 'foliage', colours: LEAFY, size: .62 + R() * .2, r: .2, variant: i % 2, roll: R() * 6.28, green: true, bare: true, jit: 0, tilt: V(), wide: V(1, 1, 1), n: V(0, 1, 0) }; if (tuckIn(f, kept, stems, green, { dome, flat, deep, y0, lim, neck }, R)) { list.push(f); green.push(f); none = 0; } else none++; }
  heads.splice(0, heads.length, ...kept); bundle(list, neck, aim);
  // the stems made room for each other once more: a leaf that has one through it now goes
  { const long = rods(list, 28, 1 / 27); for (const a of long) if (a.of.green && long.some(b => b !== a && !b.of.bare && apart(a, b) < .045)) a.of.bare = true;
    const all = rods(list), M = new THREE.Matrix4(), q = new THREE.Quaternion(); for (const f of list.filter(f => f.green)) { M.compose(f.pos, q.setFromUnitVectors(UP, f.dir).multiply(new THREE.Quaternion().setFromAxisAngle(UP, f.roll)), f.wide.clone().multiplyScalar(f.size)); if (pierced(all.filter(r => r.of !== f), f, points(f.kind, f.variant, 130), M, .0012)) list.splice(list.indexOf(f), 1); } }
  // the order of the hand: from the middle outwards, round and round
  heads.filter(f => f.acid).forEach((f, i, a) => { f.turn = i / a.length; });
  // in the row they stand as they will stand in the hand, left to right, so nobody has to cross over. The face is in the middle
  const rest = rowed.slice(1, ROW).sort((a, b) => a.pos.x - b.pos.x), line = [...rest.slice(0, 3), face, ...rest.slice(3)]; line.forEach((f, i) => { f.row = i + 3 - Math.min(3, rest.length); }); face.row = 3; rows(line); dress(line);
  // the rest: greens and the low ones first, the top last. Every flower slides in along its own stem
  const later = list.filter(f => f.row === undefined && !f.acid).sort((a, b) => (b.green ? 1 : 0) - (a.green ? 1 : 0) || a.n.y - b.n.y); later.forEach((f, i) => { f.turn = i / later.length; });
  // all stems end on the table, a little uneven, as they were cut: so the bunch can stand
  { const S = list.filter(f => f.kind !== 'bauble' && !f.bare), o = paper(), at = (f, t) => { TP.copy(f.axis).negate(); return stemAt(f.pos, TP, bendOf(TP, f.dir, HANG, o.b), HANG, t, o.pos).y; }, feet = S.map(f => at(f, 1)).sort((a, b) => a - b), low = feet[floor(S.length * .75)];
    line.stand = -min(...S.map(f => { const to = low + .12 * R() ** 2; f.cut = 1; while (f.cut > .7 && at(f, f.cut) < to) f.cut -= .004; return at(f, f.cut); })); for (const f of line) f.stand2 = line.stand; }
  picks({ list }); lead(line);
  const grip = (max(...list.filter(f => !f.bare && f.kind !== 'bauble').map(f => Math.hypot(f.cross.x, f.cross.z))) + .035) / .3;
  return choose({ stand: line.stand, grip, list, v, dome, flat, deep, y0, face, note }); // and how each of the seven gets out of the garden
}

// A plan as text, for the files in plans/. Its functions stay out; the two blooms the eye follows are numbers in the list
export const pack = ({ v, ...A }) => JSON.stringify({ ...A, face: A.list.indexOf(A.face), note: A.list.indexOf(A.note) }, (k, x) => typeof x === 'number' ? +x.toFixed(4) : x);
const unpack = (seed, plan) => { plan.v = VESSELS[gather(seed).container]; for (const f of plan.list) for (const k in f) if (f[k]?.z !== undefined) f[k] = V(f[k].x, f[k].y, f[k].z); for (const k of ['face', 'note']) if (typeof plan[k] === 'number') plan[k] = plan.list[plan[k]]; return plan; };

// One drawing call for many flowers (bed) or stems (rod) of one build. The shadow is drawn from fewer petals
const tinted = (g, n, ...names) => { for (const k of names) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); return g; };
const many = (g, mat, n, { full, low }) => { const m = cast(new THREE.InstancedMesh(g, mat, n)); g.setDrawRange(0, full); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.onBeforeShadow = () => g.setDrawRange(full, low); m.onAfterShadow = () => g.setDrawRange(0, full); return m; };
export function bed(g, mat, n) { const own = new THREE.BufferGeometry(); own.index = g.index; for (const k in g.attributes) own.setAttribute(k, g.attributes[k]); return many(tinted(own, n, 'aHeart'), mat, n, g.userData.low < g.userData.full ? g.userData : { full: g.userData.full, low: g.userData.low }); }
let dark; export function rod(type, mat, n) { const g = tinted(stalk(type), n, 'aHeart', 'aBend'), m = many(g, mat, n, g.userData); m.customDepthMaterial = dark ??= bent(); return m; }

// ---- the walk of the eye: one line through the bouquet, from the whole of it down to a petal and back. stand(f, out): where a flower stands in the row
// Stops [moment 0..7, what it looks at, how much of it fills the stage, yaw, up]. Between them the eye never rests
// The eye goes on all the way (u, 0..7); the bouquet and the words rest a little at every whole number
export const wait = u => { if (u < 1) return max(0, u); const i = min(6, floor(u)), r = i === 1 ? .1 : .2; return i + smooth(r, 1 - r, u - i); };
const INTO = 4.5; // the bouquet goes down into its vessel: both are in the picture from top to bottom
function walk(A, spec) {
  const { v, face, note, y0, dome } = A, tall = spec.range === 6, extra = v.h - 1, deep = v.deep ?? 1, r = y => v.wall(y) * deep, whole = [V(0, 1.42 + extra * .4 + (tall ? .4 : 0), 0), (3.68 + extra * .6 + (tall ? 1.9 : 0)) * (spec.small ? .97 : 1), 0, .05];
  const egg = f => f.kind === 'tulip', of = (f, k) => { const s = egg(f) ? f.size * 1.3 : f.size, d = f.dir; return [f.pos.clone().addScaledVector(d, s * .45), max(.6, s * 2 * k), Math.atan2(d.x, d.z) * .8, egg(f) ? .3 : clamp(Math.asin(d.y) * .85, .1, .95)]; }; // a tulip is seen from the side
  const a = of(face, .98), b = of(note, 1.06), z = sqrt(max(.2, v.rim ** 2 - (v.deep ? 0 : .42))) * (v.deep ? .72 : 1), mid = a[0].clone().lerp(b[0], .5);
  const seven = A.list.filter(f => f.row !== undefined), follow = [1.18, 1.26, 1.34, 1.42].map((u, i) => { const o = paper(), c = V(); for (const f of seven) c.add(pose(f, wait(u), o).pos); return [u, c.multiplyScalar(1 / seven.length), [3.6, 3, 2.7, 2.4][i], mix(-.2, -.8, i / 3), .4]; }); // the eye goes with the heads of the bunch
  return [
    ...stroll(A), ...follow, [1.5, V(-.15, y0 + dome * .55, .5), 2.1, -.95, .6], [2, ...a],
    [2.5, mid, 1.75, (a[2] + b[2]) / 2 + .25, .55], [3, ...b], [3.5, V(0, y0 + .15, .7), 2.7, .55, .42], [4, V(.3, v.h + .16, v.rim * deep * 1.15), 1.55, .5, .5],
    [INTO, V(-.1, 2.2 + extra * .5 + (tall ? .4 : 0), 0), 5.2 + extra * .8 + (tall ? 1 : 0), .05, .2], [5, V(-.62, v.h - .28, z), 1.55, -.4, .2], [5.5, V(-.2, v.h * .62, z), 1.5, -.05, .16], [6, V(sin(.2) * r(v.h * .55), v.h * .55, cos(.2) * r(v.h * .55)), 1.3, .2, .12], [7, ...whole],
  ].map(([t, to, F, yaw, up, hold]) => ({ t, hold, x: [to.x, to.y + (t > 1.1 && t < INTO ? held(A, t) : 0), to.z, Math.log(F), yaw, up, 0, 0] }));
}
// A smooth line through the stops. Size and height turn round exactly at a stop and never shoot past it
function along(K, u, out) {
  let i = 0; while (i < K.length - 2 && u > K[i + 1].t) i++; const A = K[i], B = K[i + 1], h = B.t - A.t, t = clamp((u - A.t) / h), t2 = t * t, t3 = t2 * t;
  const slope = (k, j) => { const P = K[k - 1], N = K[k + 1], C = K[k]; if (!P || !N) return 0; const a = (C.x[j] - P.x[j]) / (C.t - P.t), b = (N.x[j] - C.x[j]) / (N.t - C.t); return j === 3 || j === 1 ? (a * b <= 0 ? 0 : 2 * a * b / (a + b)) : (a + b) / 2; };
  for (let j = 0; j < 8; j++) out[j] = (2 * t3 - 3 * t2 + 1) * A.x[j] + (t3 - 2 * t2 + t) * h * slope(i, j) + (3 * t2 - 2 * t3) * B.x[j] + (t3 - t2) * h * slope(i + 1, j);
  out[3] = Math.exp(out[3]); return out;
}
const leavesOf = A => A.leaves ??= scales(A.list.filter(f => !f.green).map(f => ({ ...f, r: f.size, h: f.size * .4 })), { dome: A.dome, flat: A.flat, y0: A.y0, deep: A.v.deep ? .72 : 1, rim: A.v.tie ? undefined : A.v.rim * (A.v.deep ? .72 : .84) }).map(l => ({ ...l, kind: 'foliage', size: l.k })); // between the heads
const T = { M: new THREE.Matrix4(), q: new THREE.Quaternion(), qa: new THREE.Quaternion(), d: V(), one: V(), o: paper() }, DOWN = V(0, -1, 0); // scratch paper for making()
// The satin of the ribbons: as it was filmed, and in «Свой букет» softer, with a wide sheen instead of small hard lights
const FILMED = { roughness: .27, anisotropy: .85, metalness: .2, ior: 1.9, envMapIntensity: 1.35, sheen: .5, sheenRoughness: .35, sheenColor: new THREE.Color(0) }, SOFT = { roughness: .34, anisotropy: .85, metalness: .08, ior: 1.6, envMapIntensity: 1.9, sheen: 1, sheenRoughness: .45, sheenColor: new THREE.Color('#8d8488') };
// A vessel in the shop's window stands in the shade of its paper, and its far side in its own: what it mirrors knows nothing of that
const under = (m, h) => { if (m.userData.under) return; m.userData.under = true; /* handles share one material */ const had = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `under ${h} ${key}`; m.onBeforeCompile = o => { had(o); o.vertexShader = o.vertexShader.replace('void main() {', 'varying vec3 vJar; void main() { vJar = mat3(modelMatrix) * position;'); o.fragmentShader = o.fragmentShader.replace('void main() {', 'varying vec3 vJar; void main() {').replace('#include <tonemapping_fragment>', `gl_FragColor.rgb *= mix(.42, 1., smoothstep(${(h * 1.02).toFixed(3)}, ${(h * .5).toFixed(3)}, vJar.y)) * mix(.55, 1., smoothstep(-.7, .7, dot(normalize(vJar.xz + 1e-4), vec2(${KEY.x.toFixed(2)}, ${KEY.z.toFixed(2)}) / ${Math.hypot(KEY.x, KEY.z).toFixed(3)})));
      #include <tonemapping_fragment>`); }; };
const VIEWS = { front: [0, .2], hero: [0, .2], top: [0, 1.25], side: [1.2, .2], close: [-.1, .3, .5] };

export class Bouquet {
  constructor(el, { quality = 'auto', frame = el, words = null, alone = false } = {}) { // frame: the part of the canvas that is kept for the bouquet; the setting fills all of it. alone: no garden, no table, a clear ground: one finished bouquet on a round stand that turns, see show()
    this.alone = alone; if (alone) { KEY.set(-6.6, 6.4, 3.9); WINDOW.value = 1; WHITE.value.set(1., 1.01, 1.07); } // in the shop's window: day from the front left, not the evening sun of the field
    this.el = el; this.box = frame; this.words = words; const coarse = quality === 'low' || quality === 'auto' && matchMedia('(pointer: coarse)').matches;
    const r = this.gl = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: alone, powerPreference: 'high-performance' });
    this.ease = 1; this.ratio = 1; r.toneMapping = alone ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping; r.toneMappingExposure = alone ? .9 : 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(24, 1, 1, 60); this.lens = []; this.u = 0; this.close = 0; this.core = { value: new THREE.Vector4(0, 1.2, 0, 1.4) };
    this.at = { x: 0, y: 0, w: 1, h: 1 }; this.look = { yaw: 0, up: 0, near: 1 }; this.pull = { yaw: 0, up: 0 }; this.p = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.draw = () => {}; this.ready = this.#start(coarse ? 1024 : 2048);
  }
  async #start(res) { // in short steps, so the page answers between them. Nothing is drawn before the shaders are ready: the driver makes them beside the page, not instead of it
    const step = this.alone ? this.#breath : () => new Promise(k => setTimeout(k)), { gl, scene, el, box: frame, words } = this; await step(); await this.#light(res); this.told?.(.08); await step(); if (this.alone) await this.shapes(['tile/grain', 'tile/crumple', 'stalk/rose', 'stalk/joint', 'stalk/soft', 'stalk/blade', 'flower/foliage/0']); this.told?.(.2); await step(); this.#stuff(); this.told?.(.25); await step();
    await scanned(); if (this.alone) return this.#startAlone(step); this.sized = new ResizeObserver(() => { this.#size(); this.draw(); }); this.sized.observe(el); if (frame !== el) this.sized.observe(frame); if (words) this.sized.observe(words);
    await Promise.all([document.fonts.load('300 58px Jost', 'ЛАВАНДА'), document.fonts.load('400 84px Jost', 'ЛАВАНДА'), document.fonts.load('500 84px Jost', 'LAVANDE')]).catch(() => {});
    const [field] = await Promise.all([setting(gl, scene), this.think(FIRST)]); this.field = field; await step();
    this.inkLogo = logo(); this.steelInk = wordmark('#4a1738'); this.whiteInk = wordmark('#ffffff'); this.darkInk = wordmark('#7d2a5c'); await step();
    for (const f of this.plans.get(FIRST)?.list ?? []) if (!this.beds.has(flower(f.kind, f.variant))) { this.#bed(f.kind, f.variant); await step(); }
    this.set({ seed: FIRST }); await step(); this.#size(); await step(); await gl.compileAsync(scene, this.cam); await step();
    const maps = new Set(), kinds = new Map(); scene.traverse(o => { if (o.material) { const m = [o.material].flat()[0]; kinds.set(m, [...kinds.get(m) ?? [], o]); o.layers.set(1); } for (const m of [o.material ?? []].flat()) for (const t of Object.values(m)) if (t?.isTexture && t.image && !t.isRenderTargetTexture) maps.add(t); });
    for (const t of maps) { gl.initTexture(t); await step(); }
    delete this.draw; for (const some of kinds.values()) { some.forEach(o => o.layers.set(0)); this.dim = true; this.draw(); some.forEach(o => o.layers.set(1)); await step(); } // the first drawing of each material, and its shadow, still costs: one kind at a time, behind the poster
    for (const some of kinds.values()) some.forEach(o => o.layers.set(0)); this.dim = true; this.draw(); await step();
  }
  // ---- alone: the range on the first screen. The same bouquets, light and stand are filmed for img/turn.* by stills.html, so the picture and the live one are the same
  async #startAlone(step) {
    const { gl, scene } = this; await Promise.all([document.fonts.load('300 58px Jost', 'ЛАВАНДА'), document.fonts.load('400 84px Jost', 'LAVANDE')]).catch(() => {}); await step(); await around(gl, scene, this.pm); scene.environmentIntensity = .34; scene.add(new THREE.HemisphereLight('#fbf4ee', '#d8b4a6', .8)); await step(); // white card and satin: the room of the field alone is too warm for them
    this.inkLogo = logo(); this.steelInk = wordmark('#4a1738'); this.whiteInk = wordmark('#ffffff'); this.darkInk = wordmark('#7d2a5c'); await step();
    const shade = new THREE.ShadowMaterial({ color: '#43261f', opacity: .5 }); shade.onBeforeCompile = o => { o.vertexShader = o.vertexShader.replace('void main() {', 'varying vec2 vOn; void main() { vOn = position.xy;'); o.fragmentShader = o.fragmentShader.replace('void main() {', 'varying vec2 vOn; float soft() { DirectionalLightShadow d = directionalLightShadows[0]; float s = 0., w = mix(5., 64., smoothstep(.2, 1., length(vOn) / 1.6)); for (int i = 1; i < 5; i++) s += .25 * getShadow(directionalShadowMap[0], d.shadowMapSize, d.shadowIntensity, d.shadowBias, w * float(i) * .25, vDirectionalShadowCoord[0]); return s; } void main() {').replace('getShadowMask()', 'soft()').replace(/}\s*$/, `gl_FragColor.a *= 1. - smoothstep(.55, 1., length(vOn) / ${STAND.r.toFixed(2)}); }`); }; // only its shadow is seen, and it ends softly before the frame does: the counter itself belongs to the page
    const floor = new THREE.Mesh(new THREE.CircleGeometry(STAND.r, 64), shade); floor.rotation.x = -PI / 2; floor.receiveShadow = true; this.piece.add(floor); gl.setClearColor(0, 0);
  }
  // The first one costs the most (shapes, shaders, pictures, shadows): one thing at a time, drawn very small and unseen, so the page never stands still for it
  async first(seed) {
    const step = this.#breath, { gl, scene } = this; await this.think(seed); const plan = this.plans.get(seed); if (!plan) return; this.told?.(.3); await this.shapes(plan.list.map(f => `flower/${f.kind}/${f.variant}`)); this.told?.(.45);
    for (const f of plan.list) if (!this.beds.has(flower(f.kind, f.variant))) { this.#bed(f.kind, f.variant); await step(); }
    await this.#piecemeal(gather(seed), plan); await step(); this.#warm(gather(seed), plan); this.told?.(.55); await step(); this.later = true; this.set({ seed }); this.later = false; await step(); let tall = 0; for (let i = 0; i < plan.list.length; i += 16) { this.#frame(plan.list.slice(i, i + 16)); tall = max(tall, this.tall); await step(); } this.tall = tall; await gl.compileAsync(scene, this.cam); this.told?.(.7); await step();
    const maps = new Set(), kinds = new Map(); scene.traverse(o => { if (o.material) { const m = [o.material].flat()[0]; kinds.set(m, [...kinds.get(m) ?? [], o]); } for (const m of [o.material ?? []].flat()) for (const t of Object.values(m)) if (t?.isTexture && t.image && !t.isRenderTargetTexture) maps.add(t); });
    for (const t of maps) { gl.initTexture(t); await step(); }
    const all = [...kinds.values()].flat(); all.forEach(o => o.layers.set(1)); for (const [i, o] of all.entries()) { o.layers.set(0); this.show(0, 0, 54, 60); o.layers.set(1); this.told?.(.72 + .28 * i / all.length); await step(); } all.forEach(o => o.layers.set(0)); this.show(0, 0, 54, 60); this.dressed.add(seed); await step();
  }
  // Between two steps of the setting up: the page's own turn. hurry: somebody is waiting for it now
  #breath = () => new Promise(k => this.hurry || !self.requestIdleCallback ? setTimeout(k, this.hurry ? 0 : 24) : requestIdleCallback(k, { timeout: 160 }));
  // The shapes that are not here yet, from the worker. If it does not work they are made on the spot when they are needed
  shapes(names) {
    const ours = this.alone ? [...new Set(names)].map(n => n.split('/')).filter(([w, k, v]) => w === 'flower' && bakedKind(k) && !sheetOf(k, +v)) : []; if (ours.length) return Promise.all(ours.map(([, k, v]) => bloom(k, +v).catch(e => console.warn(e)))).then(() => this.#shapes(names)); // no picture: the bloom made here stands in
    return this.#shapes(names);
  }
  #shapes(names) {
    const w = this.worker ??= new Worker(new URL('./plan.js', import.meta.url), { type: 'module', name: LITE ? 'lite' : '' }); return Promise.all([...new Set(names)].filter(n => !known(n)).map(n => new Promise(ok => { const end = () => { w.removeEventListener('message', got); w.removeEventListener('error', end); ok(); }, got = ({ data }) => { if (data.name !== n) return; if (!known(n)) adopt(data); end(); }; w.addEventListener('message', got); w.addEventListener('error', end); w.postMessage(n); })));
  }
  // How large a bouquet stands in its frame (9 wide, 10 high): all of it, however it is turned, and the stand always on the same line
  #frame(list) { let r = STAND.r, top = 0; for (const [x, y, z, k] of this.#mass(6, list)) { r = max(r, Math.hypot(x, z) + k * .8); top = max(top, y + k); } this.tall = max((top + STAND.h) * 1.12, r * 2 / .97 / WIDE); }
  // One picture: turned by yaw, seen from up. The size of the canvas is w x h points of the screen's own
  show(yaw, up = 0, w = 0, h = 0, room) {
    if (w && (this.wide !== w || this.high !== h)) { this.wide = w; this.high = h; this.gl.setPixelRatio(1); this.gl.setSize(w, h, false); }
    if (up && this.formOf !== this.plan) { this.form = this.#form(this.#mass(6), this.plan.list); this.formOf = this.plan; }
    const c = this.#eye(up, .15, this.tall, STAND.r, WIDE, room);
    this.piece.rotation.y = yaw; this.gl.shadowMap.needsUpdate = true; this.gl.render(this.scene, c);
  }
  // Where the eye stands. At up 0, seen from height low, it is the view of the films: the near edge of the stand is just inside the frame. From there it goes over, up to straight above, to the picture that just holds the whole outline (form). The outline is round, so nothing swells or leaves the picture while the bouquet turns. room: how much of the picture is covered above, below and at the sides, in parts of it
  #eye(up, low, S, r, shape, room = [.05, .04, .04]) {
    const c = this.cam, far = S / (2 * HALF), y = (.485 * S * (1 - r / far) - r * sin(.15)) / cos(.15), e = low + up, u = [cos(e), -sin(e)], d = [sin(e), cos(e)], q = smooth(0, .9, max(up, -2 * up)); let D = far * (1 + max(0, up) * .5), p = 0; this.level = [low, far, y, e];
    if (q > 0) { const [ta, tb] = room.map(x => HALF * (1 - 2 * x)), ts = HALF * shape * (1 - 2 * room[2]), F = this.form, reach = (h, v) => { const a = (Math.atan2(v, abs(h)) / PI + .5) * 12, i = min(11, floor(a)); return Math.hypot(h, v) * mix(F[i], F[i + 1], a - i) - y * v; };
      const a = reach(u[1] + ta * d[1], u[0] + ta * d[0]), b = reach(tb * d[1] - u[1], tb * d[0] - u[0]), to = max((a + b) / (ta + tb), reach(Math.hypot(1, ts * d[1]), ts * d[0]) / ts, far * .84); D = mix(D, to, q); p = (a - b + (tb - ta) * to) / 2 * q; }
    c.fov = 15; c.aspect = shape; c.near = D - 7; c.far = D + 9; c.position.set(0, y + d[0] * D + u[0] * p, d[1] * D + u[1] * p); c.lookAt(0, y + u[0] * p, u[1] * p); c.updateProjectionMatrix(); return c;
  }
  // The outline of some balls [x, y, z, radius] and stems, turned all the way round: how far it reaches in 13 directions, from straight down to straight up
  #form(P, L) { for (const f of L) { const p = V().copy((f.to ?? f).pos).addScaledVector((f.to ?? f).dir, (LONG[f.kind] ?? .3) * f.size); P.push([p.x, p.y, p.z, LONG[f.kind] ? f.size * .4 : f.r]); }
    return Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - .5) * PI, c = cos(a), s = sin(a); return P.reduce((m, [x, y, z, k]) => max(m, Math.hypot(x, z) * c + y * s + k), STAND.r * .8 * c); }); }
  // The counter is drawn by the page. A line across it that is at n (-1 the foot of the picture, 1 its top) at up 0: where it is now. Its far edge goes back a little on the way up, so nothing but marble is left behind a bouquet seen from above
  edge(n) { const [low, far, y, e] = this.level, c = this.cam.position, h = y + sin(low) * far; let z = cos(low) * far + h * (cos(low) + n * HALF * sin(low)) / (n * HALF * cos(low) - sin(low)); if (z < 0) z -= 4.5 * smooth(low, 1.1, e); return ((z - c.z) * -sin(e) - c.y * cos(e)) / (HALF * (c.y * sin(e) - (z - c.z) * cos(e))); }
  // The programs of the light of a room, sent to the driver together and beside the page; asked for one by one they stop it for a quarter of a second. The names with _ are three's own (r184): without them it only goes slower
  async #kick(pm, room) {
    const { gl } = this, tone = gl.toneMapping, was = gl.getRenderTarget(), eye = new THREE.PerspectiveCamera(), all = new THREE.Scene(); pm._setSize?.(256); const to = pm._allocateTargets?.(); if (!to) return;
    for (const m of [pm._blurMaterial, pm._ggxMaterial]) if (m) all.add(new THREE.Mesh(pm._lodMeshes?.[0]?.geometry, m)); gl.setRenderTarget(to); gl.toneMapping = THREE.NoToneMapping; const done = [gl.compileAsync(room, eye), gl.compileAsync(all, eye)]; gl.setRenderTarget(was); gl.toneMapping = tone; await Promise.all(done); to.dispose();
  }
  async #light(res) {
    const S = this.scene, key = this.key = new THREE.DirectionalLight(this.alone ? '#fff7f0' : '#ffd3a0', this.alone ? 3.7 : 5.4); key.castShadow = true; key.shadow.mapSize.set(res, res); key.shadow.radius = this.alone ? 5 : 2.4; key.shadow.normalBias = .024; key.shadow.bias = -.0008; key.shadow.intensity = .88;
    Object.assign(key.shadow.camera, { left: -2.7, right: 2.7, top: 2.9, bottom: -2.7, near: 1, far: 26 });
    const back = new THREE.DirectionalLight('#ffd9b8', .3); back.position.copy(BACK); S.add(key, key.target, back);
    // steel gets a room of its own: dark, with tall windows, so it has edges to show
    const pm = new THREE.PMREMGenerator(this.gl);
    const steel = new THREE.Scene(), pane = (k, a, y, w, h, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(sin(a) * 10, y, cos(a) * 10); m.lookAt(0, y, 0); steel.add(m); }; steel.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12), new THREE.MeshBasicMaterial({ color: this.alone ? '#544a46' : '#57505c', side: THREE.BackSide })));
    const day = this.alone; pane(day ? 3 : 5, -1.15, 1, 2.6, 24, day ? '#ffeae0' : '#ffd2a0'); pane(day ? 1.3 : 1.7, -.3, 1, 2.2, 24, day ? '#eee4dc' : '#dfe3ee'); pane(day ? 1.5 : 2.6, .75, 1, 1.6, 24, day ? '#ece2da' : '#e9e6f0'); pane(day ? .7 : 1.6, 1.75, 1, 4, 24, day ? '#cbbab0' : '#cdbfe0'); const boards = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: this.alone ? '#c9b3a8' : '#6b4a33' })); boards.rotation.x = -PI / 2; boards.position.y = -4; steel.add(boards); if (this.alone) await this.#kick(pm, steel); this.steel = pm.fromScene(steel, this.alone ? .038 : .02).texture;
    if (this.alone) this.pm = pm; else pm.dispose(); // the second light uses the same programs
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvas(128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(34,16,12,.9)'); q.addColorStop(.45, 'rgba(34,16,12,.42)'); q.addColorStop(1, 'rgba(34,16,12,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); }) })); blob.rotation.x = -PI / 2; blob.position.y = .004; this.blob = blob;
  }
  #stuff() {
    const std = o => new THREE.MeshStandardMaterial(o), phy = o => new THREE.MeshPhysicalMaterial(o);
    this.mat = {
      green: flesh('LEAF', { core: this.core, gloss: .3, sharp: 38, through: .8 }), shine: flesh('PETAL', { core: this.core, gloss: .35, sharp: 60, through: .6 }),
      metal: std(this.alone ? { roughness: .34, metalness: .92, envMap: this.steel, envMapIntensity: 1.3 } : { roughness: .26, metalness: .8, envMapIntensity: 1.5 }),
      stem: flesh('STEM', { core: this.core, gloss: .16, sharp: 22, through: .4 }), string: std({ color: '#d9c29a', roughness: .9 }),
      satin: phy({ side: THREE.DoubleSide, ...FILMED, map: weft(false), normalMap: scan('crepe'), normalScale: new THREE.Vector2(.35, .35) }),
    };
    this.brush = scan('steel'); this.brush.repeat.set(3, 1.2); scan('wicker', true).repeat.set(6, 13 / 16); scan('wicker-n').repeat.set(6, 13 / 16); scan('crepe').repeat.set(1, 1);
    this.piece = new THREE.Group(); this.hand = new THREE.Group(); this.scene.add(this.piece); this.piece.add(this.hand, this.blob); this.beds = new Map(); this.kits = new Map(); this.plans = new Map(); this.fits = new Map(); this.jobs = [];
    this.stems = Object.fromEntries(['rose', 'joint', 'soft', 'blade', 'slim'].map(t => { const m = rod(t, this.mat.stem, 90); this.hand.add(m); return [t, m]; }));
    const n = max(ROW * LEAVES, 160); this.low = bed(flower('foliage', 0), this.mat.green, n);
    this.#greens([...Array(n)].map((_, i) => V(Math.cos(i * 2.4), 0, Math.sin(i * 2.4)))); this.hand.add(this.low);
    if (!this.alone) this.garden = new Garden(this.scene, this.mat, this.steel, this.blob, canvas(128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [at, a] of [[0, .85], [.56, .8], [.68, .4], [.84, .12], [1, 0]]) q.addColorStop(at, `rgba(34,16,12,${a})`); g.fillStyle = q; g.fillRect(0, 0, w, w); }));
    this.tie = new THREE.Group(); { // twine: two strands twisted into one, wound six times by hand, never quite the same way, then a knot and two loose ends
      const R = rng(31), sway = [...Array(6)].map(() => R() * 6), ply = (at, n, r = .0095) => { for (const q of [0, PI]) this.tie.add(cast(new THREE.Mesh(wire([...Array(n)].map((_, i) => { const p = at(i / (n - 1)), w = i * 1.25 + q; return [p[0] + cos(w) * r * .75, p[1] + sin(w) * r * .75, p[2] + sin(w + .8) * r * .5]; }), r, floor(n * 1.5), 5), this.mat.string))); };
      ply(t => { const a = .9 + t * 6 * 2 * PI, r = .3 + .012 * sin(a * 1.7 + sway[0]) + .014 * abs(sin(t * 9 + sway[1])); return [sin(a) * r, .075 * sin(t * 7.5 + sway[2]) + .022 * sin(a * .61 + sway[3]) + .018 * sin(a + sway[4]), cos(a) * r]; }, 230);
      const X = sin(.62) * .325, Z = cos(.62) * .325, u = [cos(.62), -sin(.62)], o = [sin(.62), cos(.62)], at = (a, y, d) => [X + u[0] * a + o[0] * d, y, Z + u[1] * a + o[1] * d];
      ply(t => { const a = t * 4 * PI; return at(.034 * sin(a) + .008 * cos(a * .5), .036 * cos(a * .75), .012 + .016 * sin(a * 1.5)); }, 26, .011);
      for (const [s, l] of [[-1, .34], [1, .25]]) ply(t => at(s * (.03 + .1 * sin(t * 2.4) + .03 * t * t), .02 - l * t * t - .05 * t + .06 * sin(t * PI) * (1 - t), .02 + .05 * sin(t * PI)), 16); } this.hand.add(this.tie);
  }
  // Works a bouquet out in the worker (plan.js) and keeps it; set({ seed }) then finds it ready. No worker: set() does it itself
  dressed = new Set();
  has(seed) { return this.dressed.has(seed); } // everything of it is made and its shaders are ready
  async think(seed) { const c = gather(seed).container; await Promise.all([load(wears(c, VESSELS[c])), this.plans.has(seed) || this.#planned(seed)]); } // and what its vessel wears
  async #planned(seed) {
    const keep = plan => { const A = unpack(seed, plan); A.list.forEach((f, i) => { const n = KINDS[f.kind].builds; if (n) f.variant = i % n; }); this.plans.set(seed, A); }; // planned with two builds, shown with all: they take the same room
    if (READY.includes(seed)) try { const r = await fetch(new URL(`plans/${seed}.json`, import.meta.url)); if (r.ok) { keep(await r.json()); return; } } catch { /* the worker does it */ }
    return new Promise(ok => {
      const w = this.worker ??= new Worker(new URL('./plan.js', import.meta.url), { type: 'module', name: LITE ? 'lite' : '' }), end = () => { w.removeEventListener('message', got); w.removeEventListener('error', end); ok(); };
      const got = ({ data }) => { if (data.seed !== seed) return; keep(data.plan); end(); };
      w.addEventListener('message', got); w.addEventListener('error', end); w.postMessage(seed);
    }).catch(() => {});
  }
  // seed, or parts of a bouquet as gather() gives them. Flowers, vessels and paper are built once and kept: another bouquet only moves and colours them
  set(o = {}) {
    const spec = this.spec = { ...(o.seed !== undefined || !this.spec ? gather(o.seed ?? FIRST) : this.spec), ...o }, ready = o.seed !== undefined && Object.keys(o).length === 1 && this.plans.get(o.seed);
    const A = this.plan = ready || arrange(spec); this.core.value.set(0, A.y0, 0, A.dome);
    const kinds = new Map(), col = new THREE.Color(), R = rng(spec.seed + 5), hsl = {}; A.list.forEach(f => { const k = this.#bed(f.kind, f.variant); kinds.has(k) || kinds.set(k, []); kinds.get(k).push(f); });
    for (const m of this.beds.values()) m.visible = false;
    this.heads = [...kinds].map(([m, all]) => {
      all.sort((a, b) => (b.row >= 0) - (a.row >= 0) || b.n.z - a.n.z).length = min(all.length, BED); m.userData.row = all.filter(f => f.row !== undefined).length; m.visible = true; m.count = all.length; const heart = m.geometry.attributes.aHeart; // the seven of the row first (alone in the garden), then the near ones: what they hide is not painted
      const tint = (hex, h, s, l) => { col.set(hex).getHSL(hsl); return col.setHSL((hsl.h + h + 1) % 1, clamp(hsl.s * (1 + s)), clamp(hsl.l + l * (hsl.l > .9 ? .35 : 1), 0, .97)); };
      all.forEach((f, i) => { const h = (R() - .5) * .035 + (spec.drift ?? 0), s = (R() - .5) * .2, l = (R() - .62) * .1; m.setColorAt(i, tint(f.colours[0], h, s, l)); const c = tint(f.colours[1], h * 1.4, s, l * 1.3); heart.setXYZW(i, c.r, c.g, c.b, R()); R(); R(); R(); });
      heart.needsUpdate = m.instanceColor.needsUpdate = true; return { m, all };
    });
    const N = { rose: 0, joint: 0, soft: 0, blade: 0, slim: 0 }, young = { rose: '#4a6b26', joint: '#6f8f62', soft: '#5f8f3a', blade: '#86a56c', slim: '#6d9a44' }, old = { rose: '#7d9440', joint: '#93a878', soft: '#a3b55c', blade: '#a9bd7c', slim: '#9db85e' }; // every stem has its own green; a rose is a little red near the flower
    for (const t in N) this.stems[t].userData.row = A.list.filter(f => f.row !== undefined && STEM[f.kind] === t).length;
    for (const f of [...A.list].sort((a, b) => (b.row >= 0) - (a.row >= 0))) if (f.kind !== 'bauble' && !f.bare) { const t = f.stemKind = STEM[f.kind], m = this.stems[t], i = f.stemAt = N[t]++; col.set(young[t]); m.setColorAt(i, col.offsetHSL((R() - .5) * .03, (R() - .5) * .12, (R() - .5) * .05)); col.set(old[t]).offsetHSL((R() - .5) * .03, 0, (R() - .5) * .06); m.geometry.attributes.aHeart.setXYZW(i, col.r, col.g, col.b, R() * .99 + (t === 'rose' && R() < .8 ? 1 : 0)); }
    for (const t in N) { const m = this.stems[t]; m.userData.all = N[t]; m.visible = N[t] > 0; m.instanceColor.needsUpdate = m.geometry.attributes.aHeart.needsUpdate = true; }
    if (this.kit) this.kit.all.forEach(g => { g.visible = false; }); const K = this.kit = this.#kit(spec, A); this.#dress(K, A.v, usual(A.v)); K.all.forEach(g => { g.visible = true; g.scale.setScalar(1); }); this.mine = null; Object.assign(this, K.parts); this.#lie(K, A.v, A.list.filter(f => !f.green), [...A.list.filter(f => f.green), ...this.alone ? leavesOf(A) : []]);
    Object.assign(this.mat.satin, FILMED); this.mat.satin.color.set(spec.ribbon).multiplyScalar(.84); this.p = -1; if (this.alone) { this.later || this.#frame(); this.making(6, 7); this.#fill(A); return spec; } this.#fit(); this.making(this.want ?? 0, this.u); this.jobs.push(() => this.garden.plant(this.plan, k => this.matOf(k))); this.#work(); return spec;
  }
  // ---- «Свой букет» (builder.js): the visitor's own stems. own() takes the whole list each time and finds out itself what came, what went and how the others make room; grow() moves them on; shot() draws. Everything is made ahead by ready4()
  async ready4(kinds, vessels, paper) { await Promise.all([this.shapes(kinds.map(([k, i]) => `flower/${k}/${i}`)), load(vessels.flatMap(c => { const [n] = c.split(':'), v = VESSELS[n]; return [...wears(n, v), ...wears(n, v, paper ?? undefined)]; }))]); for (const [k, i] of kinds) { this.#bed(k, i); await this.#breath(); } for (const c of vessels) { const [container, tint] = c.split(':'), v = VESSELS[container]; await this.#piecemeal({ container, tint }, { v, dome: v.dome }); if (paper && paper !== 'none') { const K = this.#kit({ container, tint }, { v, dome: v.dome }); for (const _ of this.#fold(K, v, paper)) await this.#breath(); await scanned(); } } await this.gl.compileAsync(this.scene, this.cam); }
  // Once through «Свой букет», very small and unseen: every flower and every vessel is with the graphics card before a finger asks for it. quiet(): when nobody needs the canvas
  async rehearse(stems, vessels, quiet) { for (const container of vessels) { await quiet(); this.mine = null; this.own(stems, { container, ribbon: '#ffffff' }, { still: true }); this.mine.trial = true; await this.gl.compileAsync(this.scene, this.cam); await new Promise(r => setTimeout(r, 250)); /* it tells of one program for each material, and some have two */ if (!this.mine?.trial) continue; this.grow(performance.now(), .016); this.shot(0, 0, 54, 60); await this.#breath(); } if (this.mine?.trial) this.mine = null; }
  own(stems, { container, ribbon, paper }, { yaw = 0, still = false, side = 1, ...how } = {}) { // how: step, keep, calm of nest()
    const [name, tint] = container.split(':'), v = VESSELS[name], first = !this.mine, now = performance.now(), my = this.mine ??= { L: new Map(), k: 0, leaves: [], hue: new THREE.Color(), t: 0 }; if (first) Object.assign(this.mat.satin, SOFT); if (first) for (const m of this.beds.values()) { m.visible = false; m.count = 0; }
    let wait = 0; const have = new Set(stems.map(f => f.id)); for (const [id, f] of my.L) if (!have.has(id) && !f.gone) { f.gone = now; f.from = { pos: f.now.pos.clone(), dir: f.now.dir.clone(), axis: f.now.axis.clone(), L: f.now.L }; f.out = this.#edge(yaw, side); }
    for (const s of stems) { if (my.L.has(s.id) && !my.L.get(s.id).gone) continue; const f = born({ ...s }); f.stemKind = STEM[f.kind]; f.came = still ? -1e9 : now + wait; wait += min(95, 1500 / stems.length); my.L.set(s.id, f); }
    const L = stems.map(s => my.L.get(s.id)), A = my.A = nest(L, v, -yaw, how); this.core.value.set(0, A.y0, 0, A.dome * 1.02); my.v = v;
    for (const f of L) if (!f.now) { f.now = { pos: f.to.pos.clone(), dir: f.to.dir.clone(), axis: f.to.axis.clone(), L: f.to.L }; f.in = this.#edge(yaw, side); }
    const K = this.#kit({ container: name, tint }, { v, dome: v.dome }); const other = K !== my.kit; paper ??= usual(v); if (other || my.paper !== paper) { this.kit?.all.forEach(g => { g.visible = false; }); this.#dress(K, v, paper); K.all.forEach(g => { g.visible = true; }); my.kit = this.kit = K; my.paper = paper; Object.assign(this, K.parts); if (other) my.turn = still || first ? 0 : 1; this.#done(); }
    my.leaves = scales(L.filter(f => !f.green).map(f => ({ ...f.to, size: f.size, r: f.r, h: f.h, hard: f.hard })), A).map((l, i) => ({ to: l, now: this.mine.leaves[i]?.now ?? { pos: l.pos.clone(), dir: l.dir.clone(), k: 0 }, roll: l.roll }));
    my.hue.set(ribbon).multiplyScalar(.84); if (first || still) { this.mat.satin.color.copy(my.hue); my.k = A.k; this.tall = this.#high(A); }
    const wide = (max(A.dome * .98, v.rim * 1.1 * A.k) + .3) * 1.12; this.formOf = null; my.form = this.#form([[wide, v.h * A.k + .1, 0, .1], ...this.bands.flatMap(({ m }) => m.geometry.userData.line.map(p => [p.x * A.k, p.y * A.k, p.z * A.k, .08]))], L); if (first || still) this.form = my.form.slice();
    // the paper gives way under the new heads, in a moment and not at once
    const kept = this.paper, was = kept.map(({ geometry: g }) => { if (!g.attributes.normal) g.computeVertexNormals(); return WAYS.map(k => g.attributes[k].array.slice()); }), at = f => ({ ...f, size: f.size / A.k, pos: V().copy(f.to.pos).divideScalar(A.k), dir: f.to.dir });
    if (kept.length) this.#lie(K, v, L.filter(f => !f.green).map(at), [...L.filter(f => f.green).map(at), ...my.leaves.map(({ to, roll }) => ({ kind: 'foliage', size: to.k / A.k, pos: V().copy(to.pos).divideScalar(A.k), dir: to.dir, roll }))], A.open, stemsOf(L, A.k).filter(p => p.y > v.h + .06)); my.sheet = kept.map(({ geometry: g }, i) => ({ at: WAYS.map(k => g.attributes[k]), was: was[i], to: WAYS.map(k => g.attributes[k].array.slice()) })); my.t = still ? 1 : 0; this.#sheets(still ? 1 : 0); this.#tints(); this.#greens(my.leaves.map(l => l.to.pos)); return A;
  }
  // Moving one by hand. find(): which stem is under the pointer; take(): it is in the hand; lead(): it goes over the dome after the pointer, the others make room; own() with calm sets everything down again. x and y: -1..1 over the picture, y up
  #ray(x, y) { const r = this.caster ??= new THREE.Raycaster(); this.piece.updateMatrixWorld(); r.setFromCamera({ x, y }, this.cam); const q = T.qa.setFromAxisAngle(UP, -this.piece.rotation.y); r.ray.origin.applyQuaternion(q); r.ray.direction.applyQuaternion(q); return r.ray; }
  find(x, y) { const { origin: o, direction: u } = this.#ray(x, y), p = V(); let best = 1e9, id = null; for (const [k, f] of this.mine.L) { if (f.gone) continue; const long = f.green ? [.15, .4] : f.kind === 'delphinium' ? [.1, .4, .7, 1] : f.kind === 'tulip' ? [.1, .3] : [f.h]; for (const h of long) { p.copy(f.now.pos).addScaledVector(f.now.dir, h).sub(o); const t = p.dot(u), off = p.addScaledVector(u, -t).length(), r = max(f.green ? .15 : .2, f.r * .96); if (off > r) continue; const near = t - sqrt(r * r - off * off) + (f.green ? .25 : 0); if (near < best) { best = near; id = k; } } } return id; }
  where(id) { const f = this.mine?.L.get(id); if (!f || f.gone) return null; this.piece.updateMatrixWorld(); const h = f.h || (f.green ? .3 : KINDS[f.kind].tall ? .35 : 0), p = V().copy(f.now.pos).addScaledVector(f.now.dir, h).applyMatrix4(this.piece.matrixWorld), far = p.distanceTo(this.cam.position); p.project(this.cam); return { x: p.x, y: p.y, r: max(f.r, .24) / (far * Math.tan(this.cam.fov * PI / 360)) }; } // r: in half heights of the picture
  take(id, back) { const my = this.mine; for (const [k, f] of my.L) { if (back && f.home) f.n.copy(f.home); f.lift = k === id ? .16 : 0; f.home = f.n?.clone(); } }
  lead(id, x, y) { const my = this.mine, f = my.L.get(id), { origin: o, direction: u } = this.#ray(x, y), A = my.A, r = f.c.length() / Math.hypot(f.n.x, f.n.y * A.flat, f.n.z * A.deep), s = V(1, 1 / A.flat, 1 / A.deep), a = V().copy(o); a.y -= A.y0; a.multiply(s); const b = V().copy(u).multiply(s), l = b.length(); b.divideScalar(l); const t = -a.dot(b), off = a.dot(a) - t * t; a.addScaledVector(b, off < r * r ? t - sqrt(r * r - off) : t); f.n.copy(a); this.aside(); }
  push(id, a, b) { const f = this.mine.L.get(id), t = clamp(Math.acos(clamp(f.n.y, -1, 1)) - b, .02, 1.75), w = Math.atan2(f.n.x, f.n.z) + a; f.n.set(sin(w) * sin(t), cos(t), cos(w) * sin(t)); for (let i = 0; i < 12; i++) this.aside(); } // by the keys: a round, b up
  scatter(way) { for (const f of this.mine.L.values()) { f.n = way?.(); f.pin = false; if (f.n) f.n = V(...f.n); } }
  aside() { const my = this.mine; carry([...my.L.values()].filter(f => !f.gone), my.v, my.A); }
  #high(A) { const k = max(A.k, .84); return max((A.y0 + A.dome * A.flat + .42) * 1.13, STAND.r * k * 2.1 / WIDE); }
  #edge(yaw, side) { const S = this.tall ?? 4, w = S * .5 * (this.shape ?? .9), q = side ? V(w + 1.2, S * .5, 1.6) : V(.6, S * 1.05 + 1, 1.4); return q.applyAxisAngle(UP, -yaw); } // just outside the picture, where the hand comes from
  #done() { this.trim.visible = this.jar.visible = this.knot.visible = this.card3.visible = true; this.jar.position.set(0, 0, 0); this.jar.rotation.y = 0; this.bands.forEach(b => { b.m.visible = true; b.m.geometry.setDrawRange(0, Infinity); }); this.card3.scale.setScalar(1); this.card3.rotation.set(this.card3.userData.lean, this.card3.userData.yaw, 0, 'YXZ'); this.under.forEach(u => { u.material.opacity = .3; }); this.paper.forEach((m, i) => { m.visible = true; m.scale.setScalar(1); m.position.y = 0; m.rotation.y = this.mine ? twist(this.mine.v, m.geometry, i) : 0; }); this.hand.position.y = 0; this.tie.visible = false; this.piece.position.x = 0; this.blob.scale.setScalar(3.3); this.#sun(6); }
  #sheets(e) { for (const s of this.mine.sheet) { s.at.forEach((x, k) => { const A = s.was[k], B = s.to[k], o = x.array; for (let i = 0; i < o.length; i++) o[i] = A[i] + (B[i] - A[i]) * e; x.needsUpdate = true; }); } }
  #greens(pts) { // the leaf sprigs under and between the heads (this.low: nearly all the green one sees): each whole sprig is of ONE family, and never that of its three nearest neighbours, so light stands beside dark
    const col = new THREE.Color(), R = rng(3), fam = [], heart = this.low.geometry.attributes.aHeart, n = min(pts.length, heart.count);
    for (let i = 0; i < n; i++) { const near = fam.map((g, j) => [pts[j].distanceToSquared(pts[i]), g]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(x => x[1]); let g = i % GREENS.length; while (near.includes(g)) g = (g + 1) % GREENS.length; fam.push(g); const G = GREENS[g];
      col.set('#3f6b2a').getHSL(HS); this.low.setColorAt(i, col.setHSL(HS.h + G[0] + (R() - .5) * .012, HS.s * G[2], HS.l * G[1] + (R() - .5) * .03)); col.multiplyScalar(.6); heart.setXYZW(i, col.r, col.g, col.b, R()); }
    this.low.instanceColor.needsUpdate = heart.needsUpdate = true; }
  #tints() { // which stem is drawn where, and its own shade
    const my = this.mine, col = new THREE.Color(), hsl = {}, at = new Map(), N = { rose: 0, joint: 0, soft: 0, blade: 0, slim: 0 }; let nGreen = 0; for (const f of my.L.values()) { const R = rng(f.id * 104729), m = f.bed = this.#bed(f.kind, f.variant), i = f.at = at.get(m) ?? 0; if (i >= BED) { f.bed = null; continue; } at.set(m, i + 1); const heart = m.geometry.attributes.aHeart, G = f.green ? GREENS[(f.kind === 'foliage' ? nGreen++ : nGreen) % GREENS.length] : GREENS[2], far = f.green ? f.kind === 'foliage' ? 1 : .3 : 0 /* greenery: every sprig is of one family, and the next sprig of another, so light stands against dark. Eucalyptus and fir only a little */, tint = (hex, k) => { const h = (R() - .5) * .012 + far * G[0], s = (R() - .5) * .16, l = (R() - .62) * .09 * k; col.set(hex).getHSL(hsl); return col.setHSL((hsl.h + h + 1) % 1, clamp(hsl.s * (1 + s) * mix(1, G[2], far)), clamp(hsl.l * mix(1, G[1], far) + l * (hsl.l > .9 ? .35 : 1), 0, .97)); };
      m.setColorAt(i, tint(f.colours[0], 1)); const c = tint(f.colours[1], 1.3); heart.setXYZW(i, c.r, c.g, c.b, R()); m.instanceColor.needsUpdate = heart.needsUpdate = true; if (!f.stemKind) continue; const S = this.stems[f.stemKind]; f.stemAt = min(89, N[f.stemKind]++); S.setColorAt(f.stemAt, col.set(f.stemKind === 'rose' ? '#4a6b26' : '#6b8f4c')); col.set('#8da552'); S.geometry.attributes.aHeart.setXYZW(f.stemAt, col.r, col.g, col.b, R() * .99); S.instanceColor.needsUpdate = S.geometry.attributes.aHeart.needsUpdate = true; }
    for (const m of this.beds.values()) { m.count = at.get(m) ?? 0; m.visible = m.count > 0; } for (const t in N) { this.stems[t].count = min(90, N[t]); this.stems[t].visible = N[t] > 0; }
  }
  grow(now, dt) { // true: something still moves
    const my = this.mine; if (!my) return false; let more = false; const e = 1 - Math.exp(-dt * 7), o = T.o, go = (a, b, q = e) => { if (a.distanceToSquared(b) < 4e-6) { a.copy(b); return; } a.lerp(b, q); more = true; };
    for (const [id, f] of my.L) { if (!f.bed) continue; const w = f.now, far = f.lift ? 1 - Math.exp(-dt * 26) : e; let k = 1;
      if (f.gone) { const t = (now - f.gone) / 620; if (t >= 1) { my.L.delete(id); my.stale = true; continue; } more = true; const u = t * t * (1.6 - .6 * t), g = f.from, p = T.d; p.copy(g.pos).addScaledVector(g.axis, 1.7); w.pos.copy(g.pos).multiplyScalar((1 - u) ** 2).addScaledVector(p, 2 * u * (1 - u)).addScaledVector(f.out, u * u); w.dir.copy(g.dir).lerp(UP, u * .5).normalize(); w.axis.copy(g.axis).lerp(UP, u * .6).normalize(); w.L = mix(g.L, 2.3, smooth(0, .5, u)); }
      else { const L = f.to.L; if (abs(w.L - L) > .004) { w.L += (L - w.L) * e; more = true; } go(w.pos, f.to.pos, far); go(w.dir, f.to.dir, far); go(w.axis, f.to.axis, far); const t = (now - f.came) / 1050;
        if (t < 1) { more = true; const u = 1 - (1 - clamp(t)) ** 2.4; my.fly = 1; o.pos.copy(f.in).multiplyScalar((1 - u) ** 2).addScaledVector(T.d.copy(w.pos).addScaledVector(w.axis, 1.9), 2 * u * (1 - u)).addScaledVector(w.pos, u * u); const lean = smooth(0, .75, u); o.a.copy(UP).lerp(w.dir, lean).normalize(); o.z.copy(UP).lerp(w.axis, lean).normalize().negate(); o.L = mix(2.3, w.L, smooth(.55, .95, u)); o.k = t < 0 ? 0 : 1; bendOf(o.z, o.a, o.L, o.b); o.slip = 0; o.cut = 1; this.#lay(f.bed, f.at, f, o); continue; } }
      o.pos.copy(w.pos); o.a.copy(w.dir).normalize(); o.z.copy(w.axis).normalize().negate(); o.L = w.L; o.k = k; bendOf(o.z, o.a, o.L, o.b); o.slip = 0; o.cut = 1; this.#lay(f.bed, f.at, f, o); }
    let n = 0; for (const f of my.L.values()) if (!f.gone && !f.green && now - f.came > 900 && n < 48) HEADS.value[n++].set(f.now.pos.x + f.now.dir.x * f.h, f.now.pos.y + f.now.dir.y * f.h, f.now.pos.z + f.now.dir.z * f.h, f.r); MANY.value = n;
    if (my.stale) { my.stale = false; this.#tints(); return this.grow(now, 0) || true; }
    const M = T.M, col = T.d; my.leaves.forEach((l, i) => { go(l.now.pos, l.to.pos); go(l.now.dir, l.to.dir); if (abs(l.now.k - l.to.k) > .002) { l.now.k += (l.to.k - l.now.k) * e * .7; more = true; } M.compose(l.now.pos, T.q.setFromUnitVectors(UP, T.d.copy(l.now.dir).normalize()).multiply(T.qa.setFromAxisAngle(UP, l.roll)), T.one.setScalar(l.now.k)); this.low.setMatrixAt(i, M); }); this.low.count = my.leaves.length; this.low.visible = this.low.count > 0; this.low.instanceMatrix.needsUpdate = true;
    for (const m of this.beds.values()) if (m.visible) m.instanceMatrix.needsUpdate = true; for (const t in this.stems) { const m = this.stems[t]; m.instanceMatrix.needsUpdate = m.geometry.attributes.aBend.needsUpdate = true; }
    const ease = (a, b, q = e) => abs(a - b) < .001 ? b : (more = true, a + (b - a) * q); my.k = ease(my.k, my.A.k); this.tall = ease(this.tall, this.#high(my.A), e * .7); this.form = my.form.map((x, i) => ease(this.form[i], x, e * .7)); if (my.t < 1) { my.t = min(1, my.t + dt / .5); this.#sheets(smooth(0, 1, my.t)); more = true; } const c = this.mat.satin.color; if (abs(c.r - my.hue.r) + abs(c.g - my.hue.g) + abs(c.b - my.hue.b) > .004) { c.lerp(my.hue, e); more = true; } else c.copy(my.hue);
    my.turn = ease(my.turn ?? 0, 0); const s = my.k * (1 - .12 * my.turn); this.kit.all.forEach(g => g.scale.setScalar(s)); return more;
  }
  // The picture of shot(): as wide as its place is, the bouquet in the middle of it and its foot a little over the lower edge
  shot(yaw, up, w, h, room) {
    if (this.wide !== w || this.high !== h) { this.wide = w; this.high = h; this.gl.setPixelRatio(1); this.gl.setSize(w, h, false); } this.shape = w / h;
    const r = STAND.r * max(.84, this.mine.k), S = max(this.tall, r * 1.9 / this.shape), c = this.#eye(up, .17, S, r, this.shape, room); this.piece.rotation.y = yaw; this.gl.shadowMap.needsUpdate = true; this.gl.render(this.scene, c); return S;
  }
  // The sheets between what is under them and what lies on them, one upon the other
  #lie(K, v, heads, greens, open = 1, stems) { const list = K.parts.paper; if (!list.length) return; if (v.tie) { list[0].geometry.userData.form.open = open; const C = lid(heads, greens, list[0].geometry); for (const m of list) hug(m.geometry, C, open); return; } const C = lid(heads, greens, null, stems); let F = K.sill; list.forEach((m, i) => { F = lay(m.geometry, twist(v, m.geometry, i), F, C, i, list.length); }); lift(F, greens, v.rim * .9, v.deep ? .72 : 1); }
  #fill(A) { // between the heads there are leaves, not stems
    const M = T.M; A.list.filter(f => !f.green && f.kind !== 'bauble').slice(0, 48).forEach((f, i, all) => { const [h, r] = room(f.kind, f.variant)[0]; HEADS.value[i].set(f.pos.x + f.dir.x * h * f.size, f.pos.y + f.dir.y * h * f.size, f.pos.z + f.dir.z * h * f.size, r * f.size); MANY.value = all.length; }); this.#greens(leavesOf(A).map(l => l.pos)); leavesOf(A).forEach((l, i) => { M.compose(l.pos, T.q.setFromUnitVectors(UP, l.dir).multiply(T.qa.setFromAxisAngle(UP, l.roll)), T.one.setScalar(l.size)); this.low.setMatrixAt(i, M); this.low.count = i + 1; }); this.low.visible = true; this.low.instanceMatrix.needsUpdate = true;
  }
  matOf(kind) { const K = KINDS[kind]; return K.green ? this.mat.green : K.metal ? this.mat.metal : K.shine ? this.mat.shine : this.mat[kind] ??= flesh('PETAL', { core: this.core, ...K }); }
  #skin(kind, variant) { const baked = this.alone && sheetOf(kind, variant); return baked ? baked.mat ??= flesh('PETAL', { core: this.core, ...KINDS[kind], baked }) : this.matOf(kind); }
  #bed(kind, variant) { const g = flower(kind, variant); let m = this.beds.get(g); if (!m) { m = bed(g, this.#skin(kind, variant), BED); m.visible = false; this.beds.set(g, m); this.hand.add(m);
    if (kind === 'ranunculus' /* on phones too: without it 1.5 ms slower than its baked one was */ || !LITE && (kind === 'mum' || kind === 'pom' || kind === 'tulip')) { // their many petals lie over each other and each was painted in full: 0.7 ms of 2.5 in a bouquet of nine. So the depth is drawn first, a hair further away, and only the petal in front gets painted
      const mat = m.material.clone(); mat.uniforms = m.material.uniforms; mat.defines = { ...m.material.defines, FIRST: 1 }; mat.colorWrite = false; mat.polygonOffset = true; mat.polygonOffsetFactor = 1; mat.polygonOffsetUnits = 2;
      const p = new THREE.InstancedMesh(m.geometry, mat, BED); /* the bed's own copy: it has aHeart, and the petals lean by it in both passes */ p.instanceMatrix = m.instanceMatrix; p.instanceColor = m.instanceColor; p.frustumCulled = false; p.renderOrder = -1; p.onBeforeRender = () => { p.count = m.count; }; m.add(p);
    } } return m; }
  #kit(spec, A) { // vessel, tissue and ribbons that belong together
    const key = [spec.container, spec.tint, spec.small].join(), had = this.kits.get(key); if (had) return had; for (const _ of this.#slices(spec, A)); return this.kits.get(key);
  }
  async #piecemeal(spec, A) { for (const _ of this.#slices(spec, A)) await this.#breath(); }
  // the same piece by piece. While it is being made the one that stands there keeps its own parts
  *#slices(spec, A) { const names = ['jar', 'trim', 'paper', 'bands', 'knot', 'card3', 'under'], look = () => Object.fromEntries(names.map(n => [n, this[n]])), it = this.#making(spec, A); let mine = {}; for (;;) { const was = look(); Object.assign(this, mine); const { done } = it.next(); mine = look(); Object.assign(this, was); if (done) return; yield; } }
  *#making(spec, A) {
    const { v, deep } = A, key = [spec.container, spec.tint, spec.small].join(); if (this.kits.has(key)) return;
    const R = rng(key.length * 31 + 7), jar = this.jar = new THREE.Group(), trim = this.trim = new THREE.Group(), wide = max(A.dome * .98, v.rim * 1.1) + .3;
    if (spec.container.includes('basket')) { wicker(); yield; } this.#vessel(spec, A, cast); yield; this.#ribbons(spec, A, cast); if (this.kits.has(key)) return; /* somebody could not wait and made it whole */ this.piece.add(jar, trim);
    const { bands, knot, card3, under } = this, k = { wide, R, all: [jar, trim], papers: {}, parts: { jar, trim, paper: [], bands, knot, card3, under } }; k.all.forEach(g => { g.visible = false; }); if (!v.tie) { yield; card3.rotation.set(card3.userData.lean, card3.userData.yaw, 0, 'YXZ'); k.sill = sill([jar, trim], v.h - .8); yield; } yield* this.#fold(k, v, usual(v)); if (this.kits.has(key)) return; this.kits.set(key, k); return k;
  }
  // The sheets of one paper for one vessel, made when somebody chooses it; #dress puts them on
  *#fold(K, v, name) {
    if (K.papers[name]) return; const S = SHEETS[name], g = new THREE.Group(), list = [], mat = this.mat[name] ??= S.clear ? this.#film() : flesh('SHEET', { core: this.core, ...S.look }); for (const s of sheets(v, name, K.wide, name === 'tissue' ? K.R : undefined)) { const m = cast(new THREE.Mesh(s, mat)); s.computeVertexNormals(); /* at once, though lay() does it again: all sheets share one shader, and three.js builds it without the shadow's offset if the sheet it sees first has no normals. The paper then turned white as soon as the next bouquet was prepared */ if (S.clear) { m.castShadow = false; m.renderOrder = 2 + list.length; } if (name === 'tissue') { mat.transparent = true; m.renderOrder = 2 - list.length; /* the upper sheet first: through its edge one sees the flowers and the vessel */ } g.add(m); list.push(m); yield; }
    if (K.papers[name]) return; g.visible = false; this.hand.add(g); K.papers[name] = { g, list };
  }
  #dress(K, v, name) { for (const p of Object.values(K.papers)) p.g.visible = false; if (name !== 'none') for (const _ of this.#fold(K, v, name)); const p = K.papers[name]; K.parts.paper = p?.list ?? []; K.all = [K.parts.jar, K.parts.trim, ...p ? [p.g] : []]; }
  // Clear film shows only what it mirrors: the windows of the room, broken by its creases. Its light is added to what is behind it
  #film() { const bumpMap = crease(); bumpMap.repeat.set(5, 1.1); const m = new THREE.MeshStandardMaterial({ color: '#b9bcc4', metalness: 1, roughness: .16, envMap: this.steel, envMapIntensity: .2, bumpMap, bumpScale: 5, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); m.onBeforeCompile = o => { o.fragmentShader = o.fragmentShader.replace('#include <opaque_fragment>', 'float edge = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 3.), lum = dot(outgoingLight, vec3(.3, .6, .1)), hot = smoothstep(.22, 1.1, lum); outgoingLight *= .1 + .9 * hot + .5 * edge; float hem = smoothstep(.992, .998, vBumpMapUv.y / 1.1); outgoingLight += .16 * hem; diffuseColor.a = clamp(.035 + .1 * edge + .13 * hot + .2 * hem, 0., .8);\n#include <opaque_fragment>'); }; return m; }
  // Work done ahead, while nothing moves: the flowers, vessel and shaders of the next bouquet, a few milliseconds at a time
  prepare(seed, first = true) { return this.think(seed).then(() => this.shapes((this.plans.get(seed)?.list ?? []).map(f => `flower/${f.kind}/${f.variant}`))).then(() => { const plan = this.plans.get(seed); if (!plan || this.dressed.has(seed)) return; return new Promise((ok, no) => { const L = [...new Map(plan.list.map(f => [f.kind + f.variant % 2, f])).values()].map(f => () => this.#bed(f.kind, f.variant)); const parts = this.#slices(gather(seed), plan), slice = () => { if (parts.next().done) this.#warm(gather(seed), plan).then(() => { this.dressed.add(seed); ok(); }, no); else this.jobs.unshift(slice); }; L.push(slice); if (first) this.jobs.unshift(...L); else this.jobs.push(...L); this.#work(); }); }); }
  async #warm(s, plan) { const now = this.kit, old = { plan: this.plan, spec: this.spec, path: this.path }, k = this.#kit(s, plan); Object.assign(this, k.parts, { plan, spec: s }); if (!this.alone) this.#fit(); Object.assign(this, now?.parts, old); await this.gl.compileAsync(this.scene, this.cam); }
  #work() { if (this.working || this.gone) return; this.working = true; const next = () => { if (this.gone) return; if (!this.hurry && (document.hidden || performance.now() - (this.moved ?? 0) < 500)) return setTimeout(next, 300); const t = performance.now(); while (this.jobs.length && performance.now() - t < 6) this.jobs.shift()(); if (this.jobs.length) setTimeout(next, this.hurry ? 0 : 40); else this.working = false; }; setTimeout(next, this.hurry ? 0 : 300); }
  #vessel(spec, { v }, cast) {
    const own = m => { this.jar.add(cast(m)); if (this.alone) under(m.material, v.h); return m; }, kind = spec.container, tint = spec.tint;
    if (!v.tie) { const r = v.wall(v.h - .3) - (v.deep ? .16 : kind.includes('basket') ? .06 : .035), m = own(new THREE.Mesh(moss(r, v), new THREE.MeshStandardMaterial({ color: '#414a2b', map: tuft(), bumpMap: tuft(), bumpScale: 3, roughness: 1 }))); m.position.y = v.h - .29; } // what the stems stand in; the tissue ends just above it
    if (kind === 'bowl') {
      own(new THREE.Mesh(turned(v, { nu: 96, nv: 24, lip: .03 }), new THREE.MeshPhysicalMaterial({ color: '#dfe0e3', metalness: 1, envMap: this.steel, roughness: .5, roughnessMap: this.brush, bumpMap: this.brush, bumpScale: .1, anisotropy: .8, anisotropyRotation: PI / 2, side: THREE.DoubleSide, envMapIntensity: 1.1 })));
      const w = own(new THREE.Mesh(patch(v, .37, .52, .53, .004), new THREE.MeshStandardMaterial({ map: this.steelInk, transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 }))); w.castShadow = false; w.rotation.y = .78; own(w.clone()).rotation.y += Math.PI;
    } else if (kind === 'pail') {
      const skin = enamel(), white = tint !== '#16265C'; own(new THREE.Mesh(pail(v), new THREE.MeshPhysicalMaterial({ color: new THREE.Color(tint).multiplyScalar(.9), map: skin.map, roughnessMap: skin.rough, bumpMap: skin.rough, bumpScale: .12, roughness: 1, clearcoat: .3, clearcoatRoughness: .3, vertexColors: true, side: THREE.DoubleSide })));
      const w = own(new THREE.Mesh(patch(v, .61, .78, .52, .006), new THREE.MeshStandardMaterial({ map: white ? this.darkInk : this.whiteInk, transparent: true, opacity: .92, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }))); w.castShadow = false; w.rotation.y = .68; own(w.clone()).rotation.y = PI; // beside the cord of the tag
      // the handle hangs behind, from two ears riveted under the rim, and rests on the wall
      const steel = new THREE.MeshStandardMaterial({ color: '#b3b2b0', metalness: 1, roughness: .36, envMap: this.steel }), x = v.rim + .012, y = 1.235, down = .62, deep = 1.25; own(new THREE.Mesh(wire([[-x - .012, y + .05, .012], [-x - .035, y + .035, .02], ...[...Array(19)].map((_, i) => { const a = (i / 18) * PI, s = sin(a); return [-(x + .03 - .02 * s) * cos(a), y - deep * s * cos(down), -deep * s * sin(down)]; }), [x + .035, y + .035, .02], [x + .012, y + .05, .012]], .012, 150, 8), steel));
      for (const s of [-1, 1]) { const r = v.wall(y - .06), ear = own(new THREE.Mesh(lug(), steel)); ear.position.set(s * (r + .006), y - .05, 0); ear.rotation.set(0, s * PI / 2, 0); ear.rotateX(-.166); }
    } else if (kind === 'wrap') { // the paper itself is the vessel: wound() in paper.js
    } else if (kind === 'basket') {
      const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(tint).multiplyScalar(1.5), map: scan('wicker', true), normalMap: scan('wicker-n'), normalScale: new THREE.Vector2(1.3, 1.3), roughness: .66, vertexColors: true, side: THREE.DoubleSide }); own(new THREE.Mesh(turned(v, { nu: 264, nv: 78, lip: .04, bump: weave }), m));
      const rope = willow(tint), braid = (at, r, n, twist = .9) => { for (let q = 0; q < 2; q++) own(new THREE.Mesh(wire([...Array(n + 1)].map((_, i) => { const p = at(i / n), w = i * twist + q * PI; return [p[0] * (1 + cos(w) * r * .6), p[1] + sin(w) * r * .8, p[2] * (1 + cos(w) * r * .6)]; }), r * .72, n * 3), rope)); };
      braid(t => [sin(t * 2 * PI) * 1.15, 1.05, cos(t * 2 * PI) * 1.15], .045, 90, 26 * PI / 90); for (const s of [-1, 1]) braid(t => { const a = (t - .5) * 1.0; return [s * (1.15 + sin(t * PI) * .28) * cos(a), .98 - sin(t * PI) * .2, sin(a) * 1.15]; }, .045, 24);
    } else {
      const [body, ...straps] = made('bag').grids, B = made('bag'), print = canvas(512, 256, (g, w, h) => { g.fillStyle = '#f3efe6'; g.fillRect(0, 0, w, h); const R = rng(9); for (let i = 0; i < 46; i++) { const x = R() * w, y = R() * h, s = 9 + R() * 13; for (const dx of [0, -w, w]) for (const dy of [0, -h, h]) { g.fillStyle = tint; for (let k = 0; k < 5; k++) { const a = k * 1.257 + i; g.beginPath(); g.ellipse(x + dx + cos(a) * s * .55, y + dy + sin(a) * s * .55, s * .5, s * .36, a, 0, 7); g.fill(); } g.fillStyle = '#e3cf4c'; g.beginPath(); g.arc(x + dx, y + dy, s * .2, 0, 7); g.fill(); } }
        for (let i = 0; i < 2600; i++) { const x = R() * w, y = R() * h, l = 6 + R() * 40; g.fillStyle = `rgba(${R() < .5 ? '110,96,80' : '255,252,244'},${.03 + .07 * R()})`; R() < .5 ? g.fillRect(x, y, l, .8) : g.fillRect(x, y, .8, l * .7); } }); print.wrapS = print.wrapT = THREE.RepeatWrapping; print.repeat.set(4, 1.4); // threads, thicker here and thinner there
      // cotton, sewn: a seam down each side, a turned hem with a row of stitches at the top. Inside there is no print, and it is dark
      const sewn = (m, seams) => { m.vertexColors = true; m.customProgramCacheKey = () => `cotton ${seams}`; m.onBeforeCompile = o => { o.fragmentShader = o.fragmentShader.replace('#include <color_fragment>', `float open = gl_FrontFacing ? vColor.r : vColor.g; ${seams ? `vec2 at = vec2(vMapUv.x * 1.35, vMapUv.y * .943); float side = abs(fract(vMapUv.x * .5 + .5) - .5) * 2.7, top = 1.32 - at.y; diffuseColor.rgb *= (1. - .42 * smoothstep(.011, .002, side)) * (1. + .05 * smoothstep(.03, .012, side)) * (1. - .30 * smoothstep(.006, .001, abs(top - .094))) * mix(1., .97, step(top, .094)); float thread = smoothstep(.0052, .003, abs(top - .078)) * smoothstep(.28, .36, abs(fract(at.x * 26.) - .5) + .1); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .57, .50), thread * .75); if (!gl_FrontFacing) diffuseColor.rgb = vec3(.62, .58, .50);` : ''} diffuseColor.rgb *= mix(vec3(.20, .16, .15), vec3(1.), open);`).replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= .3 + .7 * open;\n#include <aomap_fragment>'); }; return m; };
      own(new THREE.Mesh(satin(body, .5, 0), sewn(new THREE.MeshStandardMaterial({ map: print, roughness: .96, side: THREE.DoubleSide }), true)));
      const strap = canvas(64, 1024, (g, w, h) => { const c = new THREE.Color(tint); g.fillStyle = tint; g.fillRect(0, 0, w, h); const R = rng(4); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${R() < .5 ? '40,30,40' : '255,255,255'},${.03 + .06 * R()})`; g.fillRect(R() * w, R() * h, .8, 5 + R() * 30); } g.strokeStyle = `#${c.lerp(new THREE.Color('#fff'), .55).getHexString()}`; g.lineWidth = 1.8; g.setLineDash([6, 4]); const k = B.sewn / B.strap[0] * h, line = (...p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }; line([6, 0], [6, h]); line([w - 6, 0], [w - 6, h]); for (const [a, b] of [[7, k - 7], [h - 7, h - k + 7]]) line([6, a], [w - 6, a], [6, b], [w - 6, b], [6, a]); }), tape = sewn(new THREE.MeshStandardMaterial({ map: strap, roughness: .92, side: THREE.DoubleSide }), false);
      for (const s of straps) own(new THREE.Mesh(satin(s, .5, 0), tape));
    }
  }
  #ribbons(spec, { v }, cast) {
    const on = M => { const g = shadeOf(M); this.trim.add(g); return g; }, sat = this.mat.satin;
    const at = tagAt(v), B = made(`bow-${spec.container}`), mine = shaded(sat.clone()), when = [[.02, .5], [.3, .72], [.38, .8], [.5, .9], [.56, .94]]; mine.color = sat.color; /* one colour: grow() turns it */ // it really fell (tools/cloth/bow.py): the band round the wall, two loops, two tails, the knot
    const G = B.grids.map((g, i) => { const m = cast(new THREE.Mesh(satin(i || v.tie ? g : loosen(g, at), B.long[i], B.wide / 2), mine)); this.trim.add(m); return m; }); this.bands = [3, 4, 1, 2, 0].map(i => ({ m: G[i], from: when[i][0], to: when[i][1], n: G[i].geometry.index.count })); this.knot = G[5]; const tails = this.bands.slice(0, 2).map(b => b.m.geometry.userData);
    // the shop's round tag: it stands on the counter or hangs, leans on what is behind it, and one loop of cord goes through its hole and round the ribbon
    const white = new THREE.MeshStandardMaterial({ color: this.alone ? '#d9cdc2' : '#efeae2', roughness: .8 }), face = this.mat.tag ??= new THREE.MeshStandardMaterial({ color: this.alone ? '#e3d6cf' : '#fff', map: this.inkLogo, roughness: .62 }), tag = cast(new THREE.Mesh(card(at.r), [face, white])); tag.position.y = at.r; this.card3 = new THREE.Group(); this.card3.add(tag); this.card3.position.copy(at.foot); this.card3.userData.yaw = at.yaw; this.card3.userData.lean = -at.lean;
    this.trim.add(cast(new THREE.Mesh(cord(at, { rows: B.grids[0].rows, cols: B.grids[0].cols, pos: G[0].geometry.attributes.position.array }), this.mat.string)));
    this.trim.add(this.card3);
    this.under = [on(tails.flatMap(({ line, half }) => line.map((q, i) => [q.x, q.z, half[i], q.y]))), on([...Array(24)].map((_, i) => { const k = (i / 23 - .5) * (at.foot.y > .1 ? .02 : .3), a = at.yaw; return [this.card3.position.x + cos(a) * k, this.card3.position.z - sin(a) * k, .02, 0]; }))];
  }
  // 0..1 the garden: seven flowers are cut and carried to the table (garden.js); 1 stems in a row, 2 gathered, 3 the acid note, 4 tissue, 5 in its vessel, 6 ribbons, card
  // u: where the eye is on its walk, 0..7; 7 sees the whole bouquet
  making(p, u = p >= 6 ? 7 : p) {
    this.want = p = clamp(p, 0, 6); u = clamp(u, 0, 7);
    if (this.plan && !this.alone) { this.u = u; along(this.path, u, this.lens); this.close = 1 - smooth(2.2, 3.7, this.lens[3]); this.ask(); this.moved = performance.now(); } if (p === this.p || !this.plan) return; this.p = p;
    if (this.field) this.field.table.value = p > .7 ? 1 : 0; const s = this.s = max(1, p), out = p < 1, A = this.plan, G = this.garden, { M, q, qa, d, one } = T;
    const lift = this.hand.position.y = held(A, s) * (this.cut < 1 ? .42 : 1); // the short stems of a quick gathering need less room
    if (G) { if (p < 1.2) G.plant(A, k => this.matOf(k)); G.move(p, s); } this.#sun(p);
    let nLow = 0;
    for (const { m, all } of this.heads) { all.forEach((f, i) => { const o = out && f.row !== undefined ? picked(f, p, T.o) : pose(f, s, T.o), at = o.k; if (out) o.pos.y -= lift; this.#lay(m, i, f, o); if (f.kind === 'bauble' || f.bare) return;
        if (f.row !== undefined) f.leaves.forEach((l, k) => { const off = out ? bare(f, k, p) : 1; leafAt(o, l, off, M); if (off === 1) M.scale(one.setScalar(0)); this.low.setMatrixAt(nLow++, M); });
      }); m.count = out ? m.userData.row : all.length; m.instanceMatrix.needsUpdate = true; }
    this.low.count = nLow; this.low.instanceMatrix.needsUpdate = true; for (const t in this.stems) { const m = this.stems[t]; m.count = out ? m.userData.row : m.userData.all; m.instanceMatrix.needsUpdate = m.geometry.attributes.aBend.needsUpdate = true; }
    this.core.value.w = mix(.4, A.dome, smooth(1.6, 2.3, s)); // the shade between the flowers comes with the flowers
    this.tie.visible = s > 1.8 && s < 4.5; this.tie.position.y = A.y0 - 1 + .5 * smooth(4, 4.4, s); this.tie.scale.setScalar(A.grip * (mix(1.4, .64, smooth(1.8, 2, s)) + .16 * smooth(2.8, 3.3, s)));
    this.paper.forEach((m, i) => { const t = smooth(3.08 + i * .22, 3.7 + i * .22, s); m.visible = t > 0; m.scale.set(mix(.3, 1, t), mix(this.cut < 1 ? 1 : 1.9, 1, t), mix(.3, 1, t)); m.position.y = (1 - t) * (this.cut < 1 ? -.5 : -1.1); m.rotation.y = twist(A.v, m.geometry, i) + (1 - t) * 1.4; });
    const j = smooth(4.02, 4.42, s); this.jar.visible = j > 0; this.jar.position.set((1 - j) * 6.8, 0, (1 - j) * .8); this.jar.rotation.y = (1 - j) * 1.6; // from the right: the words are on the left
    const r = clamp((s - 4.48) / .72); this.trim.visible = r > .02; this.bands.forEach(b => { const t = smooth(b.from, b.to, r); b.m.visible = t > 0; b.m.geometry.setDrawRange(0, floor(b.n * t / b.m.geometry.userData.ring) * b.m.geometry.userData.ring); }); this.knot.visible = r > .08; const c = smooth(.72, 1, r); this.card3.visible = c > 0; this.card3.scale.setScalar(max(.001, c)); this.card3.rotation.set(this.card3.userData.lean - (1 - c) * 1.2, this.card3.userData.yaw, 0, 'YXZ'); const faint = this.alone ? .3 : 1; this.under[0].material.opacity = faint * smooth(.45, .74, r); this.under[1].material.opacity = faint * smooth(.84, 1, r);
    this.blob.scale.setScalar(mix(1.7, 3.3, j)); this.blob.material.opacity = this.alone ? .62 : max(j, .75 * smooth(1.36, 1.46, s) * (1 - smooth(3.9, 4.1, s)));
    this.moved = performance.now(); this.dim = true; this.ask();
  }
  #lay(m, i, f, o) { const { M, q, qa, d, one } = T, at = o.k; q.setFromUnitVectors(UP, o.a).multiply(qa.setFromAxisAngle(UP, f.roll)); M.compose(o.pos, q, one.copy(f.wide).multiplyScalar(f.size * at)); m.setMatrixAt(i, M);
        if (f.kind === 'bauble' || f.bare) return;
        // the stem leaves the flower along its axis, bends into its own line and runs through the hand
        const L = o.L * (this.cut ?? 1), S = this.stems[f.stemKind], th = min(1, at * 5) * (f.kind === 'tulip' ? 1.25 : f.kind === 'hydrangea' ? 1.3 : f.green ? .75 : 1); d.copy(o.b).multiplyScalar(L / o.L); S.geometry.attributes.aBend.setXYZW(f.stemAt, d.x, d.y, d.z, o.slip * o.L / L - 2 * Math.round(o.cut * 256)); q.setFromUnitVectors(DOWN, o.z).multiply(qa.setFromAxisAngle(UP, f.roll)); M.compose(o.pos, q, one.set(th, L, th)); if (at < .01) M.scale(one.setScalar(0)); S.setMatrixAt(f.stemAt, M); }
  #sun(p) { // the low sun, and the piece of ground its shadows are drawn for: wide in the garden, close round the bouquet
    const k = this.key, c = k.shadow.camera, on = smooth(1.1, 1.46, p), w = mix(mix(5.6, 4, smooth(.8, .88, p)), 2.7, on), t = k.target.position; if (p < 1.46) { wayAt(p, t); t.y += mix(2.6, 1.4, smooth(.7, .8, p)); t.z -= .6 * (1 - smooth(.7, .8, p)); t.lerp(DP.set(0, 1.4 + this.plan.stand, 0), on); } else t.set(this.piece.position.x, 1.4 + this.hand.position.y, 0);
    k.position.copy(KEY).setLength(mix(16, KEY.length(), on)).add(t); k.target.updateMatrixWorld(); if (c.right !== w) { c.left = c.bottom = -w; c.right = w; c.top = w * 1.07; c.far = 34; c.updateProjectionMatrix(); }
  }
  // Another product on the table: this one goes off to one side, turning, the next comes from the other
  async swap(seed, dir) {
    const turn = this.turn2 = (this.turn2 ?? 0) + 1; await this.think(seed); if (turn !== this.turn2) return null; if (this.calm.matches) return this.set({ seed });
    const go = (from, to, ms, ease) => new Promise(ok => { const t0 = performance.now(); this.slide = now => { const t = clamp((now - t0) / ms); this.#aside(mix(from, to, ease(t))); if (t === 1) { this.slide = null; ok(); } }; this.ask(); }), far = 5.5 * Math.exp(this.path.at(-1).x[3]) / 7 * max(1, this.at.w / this.at.h) + 2.2;
    await go(this.piece.position.x, -dir * far, 80, t => t * t); if (turn !== this.turn2) return null; const old = [...this.lens], spec = this.set({ seed }); this.#aside(dir * far); this.from = { x: old, t0: performance.now(), ms: 420 }; go(dir * far, 0, 460, t => 1 - (1 - t) ** 3); return spec;
  }
  #aside(x) { this.piece.position.x = this.core.value.x = x; this.piece.rotation.y = x * .16; this.key.target.position.x = x; this.key.position.x = KEY.x + x; this.key.target.updateMatrixWorld(); this.dim = true; this.moved = performance.now(); }
  view(name, ms = 600) { const [yaw, up, near = 1] = typeof name === 'string' ? VIEWS[name] : [name.yaw ?? 0, name.up ?? .2, name.near ?? 1]; this.aim = { yaw, up: up - .2, near, from: { ...this.look }, t0: performance.now(), ms: this.calm.matches ? 0 : ms }; this.ask(); }
  turn(on) { this.turning = on && !this.calm.matches; if (this.turning) this.t0 ??= performance.now(); this.ask(); }
  drag(on) {
    this.dragEnd?.(); this.dragEnd = null; if (!on) return; const el = this.el; let x = 0, y = 0, held = false;
    const down = e => { held = true; x = e.clientX; y = e.clientY; this.held = true; this.gl.domElement.style.cursor = 'grabbing'; }, move = e => { if (!held) return; this.pull.yaw -= (e.clientX - x) * .009; if (e.pointerType === 'mouse') this.pull.up = clamp(this.pull.up + (e.clientY - y) * .005, -.25, .8); x = e.clientX; y = e.clientY; this.ask(); }, up = () => { held = this.held = false; el.style.cursor = 'grab'; this.pull.yaw = ((this.pull.yaw + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; this.ask(); };
    el.style.cursor = 'grab'; el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); this.dragEnd = () => { el.style.cursor = ''; el.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  }
  #size() { // never more than so many pixels in all, however large the window: REST when it stands, MOVE while it moves
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1, most = min(devicePixelRatio || 1, 2), cap = n => min(most, sqrt(n / (w * h))); this.fine = cap(REST); this.fast = min(this.fine, max(.6, cap(MOVE) * this.ease)); this.gl.setPixelRatio(this.ratio = this.fine); this.gl.setSize(w, h, false);
    const a = this.el.getBoundingClientRect(), b = this.box.getBoundingClientRect(); this.at = { x: b.left - a.left, y: b.top - a.top, w: b.width || 1, h: b.height || 1 };
    const k = this.words?.getBoundingClientRect(); this.card = k?.width && k.top < b.bottom - 2 ? { x: k.left - a.left, y: k.top - a.top, r: k.right - a.left } : null; this.fits.clear(); if (this.plan) { this.#fit(); along(this.path, this.u, this.lens); }
  }
  // Everything that stands on the stage at a moment, as balls [x, y, z, radius]: what the words must not hide
  #mass(s, list = this.plan.list) {
    if (s < 1) return this.garden.mass(s, this.plan); const A = this.plan, up = held(A, s), P = [], o = paper(), q = V(), add = (p, r, y = 0) => P.push([p.x, p.y + y, p.z, r]);
    for (const f of list) { pose(f, s, o); if (o.k < .02) continue; if (f.green) add(q.copy(o.pos).addScaledVector(o.a, f.size * .5), f.size * .75, up); else for (const l of balls(f, o.pos, o.a)) add(l, l.r * 1.08, up); if (f.kind !== 'bauble' && !f.bare) for (let i = 1; i < 11; i++) add(stemAt(o.pos, o.z, o.b, o.L, i / 10, q, o.slip), .05, up); }
    const ring = (r, y, k, deep = 1, x = 0) => { for (let i = 0; i < 24; i++) add(q.set(x + sin(i * .2618) * r, y, cos(i * .2618) * r * deep), k); }, { v } = A;
    if (s > 3.2) ring((max(A.dome * .98, v.rim * 1.1) + .3) * 1.12, v.h + .1, .14, v.deep ? .74 : 1, 0); if (s > 3.2) for (const p of P.slice(-24)) p[1] += up;
    if (s > 4.3) { ring(v.rim, v.h, .06, v.deep); ring(v.wall(.02), .02, .04, v.deep); } if (s > 4.6) { for (const { m } of this.bands) for (const p of m.geometry.userData.line) add(p, .08); add(q.copy(this.card3.position).setY(this.card3.position.y + .3), .34); } return P;
  }
  // The walk, fitted to this window: the finished bouquet as large as it can stand between the name of the shop and the foot of the window, clear of the words; and at every stop the eye steps back, or aside, as little as it must to keep them off the flowers
  #fit(W = this.el.clientWidth || 1, H = this.el.clientHeight || 1, box = this.at, card = this.card) {
    const key = [this.spec.seed, W, H, box.x, box.y, box.w, box.h, card?.x, card?.y].join(), had = this.fits.get(key); if (had) { this.path = had; return; }
    const K = this.path = walk(this.plan, this.spec), c = this.eye ??= new THREE.PerspectiveCamera(24, 1, 1, 60), q = V(), gap = .02 * H; this.fits.set(key, K);
    const seen = (P, x, F, yaw) => { const D = this.#stand(c, [x[0], x[1], x[2]], F, yaw, x[5], box, W, H); c.updateMatrixWorld(); return P.map(([a, b, d, r]) => { q.set(a, b, d).applyMatrix4(c.matrixWorldInverse); const k = 1 / (Math.tan(c.fov * PI / 360) * -q.z) * box.h / 2; return [box.x + box.w / 2 + q.x * k, box.y + box.h / 2 - q.y * k, r * k]; }); };
    const clear = (S, ox, oy) => !card || S.every(([x, y, r]) => x + ox - r > card.r + gap || y + oy + r < card.y - gap);
    const mass = this.#mass(6), whole = K.at(-1).x; let F = 1.8, found = null, tall = 1; // the finished bouquet; it sways a little there, so it is tried turned both ways
    for (let k = F; k < 14 && !(found && (tall < .75 || !found[0])); k *= 1.02) { const S = [-.32, 0, .32].flatMap(a => seen(mass, whole, k, a)), t = min(...S.map(p => p[1] - p[2])), b = max(...S.map(p => p[1] + p[2])), l = min(...S.map(p => p[0] - p[2])), r = max(...S.map(p => p[0] + p[2])); if (b - t > box.h - gap * 1.4 || r - l > box.w) continue; const oy = box.y + box.h - gap - b - max(0, box.h - gap * 1.4 - (b - t)) * .42; for (let ox = 0; ox <= W * .12 && r + ox < W; ox += W * .01) if (clear(S, ox, oy)) { if (!found || ox < found[0]) found = [ox, oy], F = k; tall = (b - t) / H; break; } } // rather a little smaller and in the middle, but not under two thirds of the window
    whole[3] = Math.log(F); [whole[6], whole[7]] = (found ?? [0, 0]).map(v => v / box.h);
    for (const k of K) if (k.t === INTO) k.x[3] = Math.log(max(3.5, Math.exp(k.x[3]) * min(box.w, box.h) / box.h)); // so high, whatever the shape of the window
    const wide = !card || card.r > W * .6 ? 0 : .3, unit = H / box.h; for (const k of K) if (k.hold) { const m = min(box.w, box.h), F = k.x[3] = Math.log(Math.exp(k.x[3]) * (box.w < box.h ? 1.12 : 1)), f = Math.exp(F); k.x[1] += k.hold + .1 - (box.h / 2 + box.y) * f / m; k.x[6] = wide * unit; }
    if (!card) return; // over a sheet as wide as the window there is no aside. Elsewhere the whole making stands aside by the same amount, so it does not swing from stop to stop
    const free = (t, x, F0, was = 0, low = 0) => { const P = this.#mass(min(wait(t), 6)); let best = null; if (clear(seen(P, x, F0, x[4]), was * H, low * H)) return [0, F0, was, low];
      for (let m = 1; m < 12 && !(best && Math.log(m) > best[0]); m *= 1.04) { const S = seen(P, x, F0 * m, x[4]); for (let oy = 0; oy >= -.15; oy -= .05) for (let ox = 0; ox < wide + .01; ox += .03) { const cost = Math.log(m) + abs(ox - was) * 1.3 + abs(oy - low) * 2; if ((!best || cost < best[0]) && clear(S, ox * H, oy * H)) best = [cost, F0 * m, ox, oy]; } } return best; };
    for (const k of K.slice(0, -1)) { if (k.hold) continue; const to = free(k.t, k.x, Math.exp(k.x[3]), wide); if (to) { k.x[3] = Math.log(to[1]); k.x[6] = to[2] * unit; k.x[7] = to[3] * unit; } }
    for (let t = .125; t < 6; t += .0625) { if (K.some(k => abs(k.t - t) < .05 || k.hold && abs(k.t - t) < .07)) continue; const x = along(K, t, []), to = free(t, x, x[3], x[6] / unit, x[7] / unit); if (to?.[0]) { const at = K.findIndex(k => k.t > t); K.splice(at, 0, { t, x: [x[0], x[1], x[2], Math.log(to[1]), x[4], x[5], to[2] * unit, to[3] * unit] }); } } // flowers on their way may still pass behind the words: one more stop there
  }
  #stand(c, [x, y, z], F, yaw, up, { x: bx, y: by, w, h }, W, H, ox = 0, oy = 0) { // F: how much fills the shorter side of the box. ox, oy: how far aside the subject stands, in heights of the box
    c.fov = mix(30, 32, 1 - smooth(2.2, 3.7, F)); const D = F * h / min(w, h) / (2 * Math.tan(c.fov * PI / 360)); c.position.set(x + sin(yaw) * cos(up) * D, y + sin(up) * D, z + cos(yaw) * cos(up) * D); c.position.y = max(c.position.y, c.position.z > 10.5 ? GROUND + .9 : .3); c.lookAt(x, y, z); c.aspect = w / h; c.near = max(.08, D - 9); c.far = 420; c.setViewOffset(w, h, -bx - ox * h, -by - oy * h, W, H); return D;
  }
  #camera(W, H, box) {
    const [x, y, z, f, turn, rise, ox, oy] = this.lens, L = this.look, free = this.u < 1 ? .2 : mix(1, .3, this.close), yaw = turn + L.yaw + (this.pull.yaw + (this.sway ?? 0)) * free, up = clamp(rise + L.up + this.pull.up * free, -.05, 1.45), quick = this.cut < 1 ? this.hand.position.y : 0; // quick: gathered again, it is held high
    const D = this.#stand(this.cam, [x, y + quick * .4, z], (f + quick * .9) * L.near, yaw, up, box, W, H, ox, oy);
    if (this.field) { this.field.focus.value = D; this.field.soft.value = 1.4 * this.close; this.field.turn(yaw); }
  }
  ask() { if (this.alone) return; if (!this.frame && !this.gone) this.frame = requestAnimationFrame(n => { this.frame = 0; this.draw(n); }); }
  draw(now = performance.now()) {
    if (!this.plan || this.gone) return; const dt = min(.1, (now - (this.last ?? now)) / 1000); this.last = now; let more = false; if (this.slide) { this.slide(now); more = true; } along(this.path, this.u, this.lens); if (this.from) { const t = clamp((now - this.from.t0) / this.from.ms), e = 1 - (1 - t) ** 3; for (let i = 0; i < 8; i++) this.lens[i] = mix(this.from.x[i], this.lens[i], e); if (t < 1) more = true; else this.from = null; }
    // while it moves: fewer pixels, and fewer still on a weak phone. When it stands, one careful picture
    const gap = now - (this.seen ?? 0); this.seen = now; if (gap < 120) { this.slow = mix(this.slow ?? 16, gap, .1); if (this.slow > 24 && this.ease > .6) { this.fast *= .82; this.ease *= .82; this.slow = 16; } }
    if (this.aim) { const a = this.aim, t = a.ms ? clamp((now - a.t0) / a.ms) : 1, e = smooth(0, 1, t); for (const k of ['yaw', 'up', 'near']) this.look[k] = mix(a.from[k], a[k], e); if (t < 1) more = true; else this.aim = null; }
    if (!this.held && (abs(this.pull.yaw) > .002 || abs(this.pull.up) > .002)) { const k = this.calm.matches ? 0 : Math.exp(-dt * 2.2); this.pull.yaw *= k; this.pull.up *= k; more = true; }
    const want = this.turning ? sin((now - this.t0) / 2600) * .32 : 0; this.sway = mix(this.sway ?? 0, want, 1 - Math.exp(-dt * 3)); if (this.turning || abs(this.sway) > .002) more = true; else this.sway = 0;
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1; this.#ratio(this.rest ? this.fine : this.fast); this.rest = false; if (this.field) this.field.time.value += dt; this.#camera(w, h, this.at); if (this.dim) { this.gl.shadowMap.needsUpdate = true; this.dim = false; } this.gl.render(this.scene, this.cam);
    clearTimeout(this.wait); if (more) this.ask(); else { this.last = undefined; if (this.ratio < this.fine) this.wait = setTimeout(() => { this.rest = true; this.ask(); }, 160); }
  }
  #ratio(k) { if (k === this.ratio) return; this.ratio = k; this.gl.setPixelRatio(k); }
  async still(w, h, box = { x: 0, y: 0, w, h }, card = null, type = 'image/webp') { // box: where in the picture the bouquet stands
    const sway = this.sway; this.sway = 0; this.gl.setPixelRatio(1); this.gl.setSize(w, h, false); this.#fit(w, h, box, card); along(this.path, this.u, this.lens); this.#camera(w, h, box); this.gl.shadowMap.needsUpdate = true; this.gl.render(this.scene, this.cam);
    const shot = new Promise(ok => this.el.toBlob(ok, type, .86)); this.sway = sway; const blob = await shot; this.gl.setPixelRatio(this.ratio); this.#size(); this.draw(); return blob;
  }
  dispose() { this.gone = true; this.worker?.terminate(); cancelAnimationFrame(this.frame); clearTimeout(this.wait); this.sized?.disconnect(); this.drag(false); this.gl.dispose(); }
}
