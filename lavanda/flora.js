// The flowers. Every species is one geometry, built petal by petal, drawn as instances. A flower's radius is about 1, its stem goes down from 0,0,0.
import * as THREE from './vendor/three.module.min.js';

export const rng = seed => () => { let t = seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const { sin, cos, PI, abs, pow, sqrt, exp, floor, min, max } = Math, GOLD = PI * (3 - sqrt(5));

// aP per vertex: how far along the petal, layer (0 heart, 1 outside), light that gets in (ao), a number of its own. That number is 2 for green parts, 3 for yellow, 4 for wood
class Build {
  pos = []; uv = []; ap = []; idx = []; low = [];
  grid(nu, nv, fn, kind = 0) {
    const at = this.pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu * 2 - 1, v = j / nv, [x, y, z, layer = 1, ao = 1, t = v] = fn(u, v);
      this.pos.push(x, y, z); this.uv.push(u * .5 + .5, v); this.ap.push(t, layer, ao, kind);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = at + j * (nu + 1) + i, b = a + nu + 1; this.idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const thin = n => { const l = []; for (let i = 0; i < n; i += n > 3 ? 2 : 1) l.push(i); l.push(n); return l; }, U = thin(nu), W = nv < 6 ? thin(nv) : [...Array(nv + 1).keys()]; // every second line across: enough for a shadow, and close enough to the petal not to draw stripes on it
    for (let j = 1; j < W.length; j++) for (let i = 1; i < U.length; i++) { const a = at + W[j - 1] * (nu + 1), b = at + W[j] * (nu + 1); this.low.push(a + U[i - 1], a + U[i], b + U[i - 1], b + U[i - 1], a + U[i], b + U[i]); }
  }
  add(g, m, kind = null) { // another build, moved
    const at = this.pos.length / 3, v = new THREE.Vector3();
    for (let i = 0; i < g.pos.length; i += 3) { v.set(g.pos[i], g.pos[i + 1], g.pos[i + 2]).applyMatrix4(m); this.pos.push(v.x, v.y, v.z); }
    this.uv.push(...g.uv); g.ap.forEach((x, i) => this.ap.push(i % 4 === 3 && kind !== null && x < 2 ? kind : x)); g.idx.forEach(i => this.idx.push(i + at)); g.low.forEach(i => this.low.push(i + at));
  }
  // The shade in the folds: how deep a point lies under the outermost petals in its own direction from the point c. k: how fast it gets dark
  fold(k, c = -.35, n = 26) {
    const top = new Float32Array(n * n * 2), wide = new Float32Array(n * n * 2), P = this.pos, N = P.length / 3, at = i => { const x = P[i * 3], y = P[i * 3 + 1] - c, z = P[i * 3 + 2], r = Math.hypot(x, y, z) || 1e-3; return [r, floor((Math.atan2(z, x) / PI + 1) * .4999 * 2 * n), min(n - 1, floor(Math.acos(clamp(y / r, -1, 1)) / PI * n))]; };
    for (let i = 0; i < N; i++) { const [r, a, b] = at(i), q = b * 2 * n + a; if (r > top[q]) top[q] = r; }
    for (let b = 0; b < n; b++) for (let a = 0; a < 2 * n; a++) { let m = 0; const w = b < 3 ? 5 : 2; for (let j = max(0, b - 1); j <= min(n - 1, b + 1); j++) for (let i = -w; i <= w; i++) m += top[j * 2 * n + (a + i + 2 * n) % (2 * n)] || top[b * 2 * n + a]; wide[b * 2 * n + a] = m / ((min(n - 1, b + 1) - max(0, b - 1) + 1) * (2 * w + 1)); }
    for (let i = 0; i < N; i++) { const [r, a, b] = at(i); this.ap[i * 4 + 2] *= exp(-k * max(0, wide[b * 2 * n + a] - r - .02)); }
    return this;
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aP', new THREE.Float32BufferAttribute(this.ap, 4));
    g.setIndex(this.idx); g.computeVertexNormals(); g.setIndex(this.idx.concat(this.low)); g.setDrawRange(0, this.idx.length); g.userData = { full: this.idx.length, low: this.low.length }; return g;
  }
}

const bez = (p, t) => { const s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t; return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]]; };

// One petal. path: four points (distance from the axis, height) of its middle line. wide: half width at v. round: how much of the top is an arc with full shoulders (0 straight, 1 all of it). notch, point: a dip or a tip in the middle.
// lip: the rim folds back, so a petal has an edge and not a cut; roll: the whole top leans back in a soft arc. Both die away towards the sides: a side that turned outward would stand up as a spike.
// hug: radius it is bent around (default: the axis, so it wraps the flower; snug below 1 tucks the sides under the neighbours).
// wave: [size, how many, start], a ruffle that dies away towards the foot. spiral: one edge lies under the next petal. skew: one shoulder stands higher. saw: teeth, each a little different
function petal(b, o) {
  const { th, path, wide, round = .2, notch = 0, point = 0, hug, roll = 0, lip = 0, snug = 1, wave, spiral = 0, tuck = .02, span, skew = 0, layer = 1, rnd = 0, nu = 6, nv = 7, saw, shade = 1, twist = 0, thick = 0 } = o;
  b.grid(nu, nv, (u0, v0) => {
    const v = 1 - pow(1 - v0, 1.4), u = saw ? u0 : mix(u0, sin(u0 * PI / 2), .85), a = abs(u); // more points towards the rim
    let e = v * (1 - round * (1 - pow(1 - .985 * pow(a, 2.6), 1 / 2.6)) - notch * exp(-u * u / .1) + point * exp(-u * u / .03) * v);
    if (saw) { const i = Math.round((u0 + 1) * nu / 2); e += saw * ((i % 2 ? .5 : -.5) * (.15 + 1.7 * pow(sin(i * 12.9 + rnd * 78), 2)) + .7 * sin(u * 4 + rnd * 9)) * pow(v, 4); }
    let [r, y] = bez(path, e); const [r2, y2] = bez(path, e + .02), l = Math.hypot(r2 - r, y2 - y) || 1, nr = (y2 - y) / l, ny = -(r2 - r) / l; // the outer side of the middle line
    const w = wide(v) * u, h = Math.max(hug ? hug(v) : r * snug + (1 - snug) * .1, .025), f = span ? u * span * mix(1, .8, v) : clamp(w / h, -2.6, 2.6); // span: a petal that wraps the same angle all the way up
    const in_ = 1 - pow(a, 4); let out = (roll * pow(v, 4) + lip * pow(v, 5)) * in_ + spiral * u - tuck * pow(a, 6) * v;
    if (wave) out += wave[0] * pow(v, 2.2) * (1 - .6 * pow(a, 3)) * (sin(u * wave[1] + wave[2]) + .55 * sin(u * wave[1] * 2.3 + wave[2] * 3 + v * 4) + .3 * a * sin(u * wave[1] * 4.1 + wave[2] * 7)) * .7;
    if (v0 === 1 && !saw) out += thick * in_; // the last row folds over: the rim is as thick as a petal is
    r += nr * out; y += ny * out + skew * u * v - .9 * roll * pow(v, 9); // a rolled rim turns down again
    const rr = r - h + h * cos(f), s = h * sin(f), t = th + twist * v;
    return [cos(t) * rr - sin(t) * s, y, sin(t) * rr + cos(t) * s, layer, shade * mix(.45, 1, smooth(0, .6, v)), v];
  }, rnd * .98);
}
const ball = (b, x, y, z, r, kind, squash = 1, n = 8) => b.grid(n, n >> 1, (u, v) => [x + r * sin(v * PI) * cos(u * PI), y + r * squash * cos(v * PI), z - r * sin(v * PI) * sin(u * PI), 1, .8], kind);
const calyx = (b, y, r, n = 5) => { // a green cup that holds the petals, and sepals that lie along them and turn down
  b.grid(12, 6, (u, v) => { const t = mix(.12, .62, v) * PI, k = r * sin(t) * mix(.8, 1.25, v); return [k * cos(u * PI), y - r * 1.1 * cos(t) - r * .35, -k * sin(u * PI), 1, .9]; }, 2);
  for (let i = 0; i < n; i++) petal(b, { th: i / n * 2 * PI + .3 * sin(i * 5), path: [[r * .9, y - r * .5], [r * 1.8, y - r * .3], [r * 2.6, y - r * .1], [r * 3.2, y - r * (.9 + .5 * sin(i * 3))]], wide: v => r * .62 * pow(1 - v, .7) * mix(.7, 1, smooth(0, .3, v)), hug: () => r * 1.2, rnd: 2.05, nu: 4, nv: 7 }); };

// A garden rose (O'Hara, spray roses): a deep cup of many thin petals. The heart is a tight scroll, then rings that lean in, then rings that stand, and the last ones fold back
function garden(R, open = 1) {
  const b = new Build(), N = 56;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), j = () => R() - .5, late = smooth(.6, 1, f), some = sin(min(1, f * 1.5) * PI), off = j() * .055 * some;
    const r = .025 + .60 * pow(f, .95) + off, tip = (.03 + .64 * pow(f, 1.12) + .2 * pow(late, 1.4) * open) * (1 + j() * .05) + off, top = mix(.78, .93, smooth(0, .3, f)) + j() * mix(.05, .1, some) - .24 * pow(late, 1.7) * open;
    petal(b, { th: i * GOLD + j() * .4, layer: f, rnd: R(), nu: f < .2 ? 16 : f < .6 ? 20 : 28, nv: f < .6 ? 7 : 11, thick: .014, shade: mix(.75, 1, f), spiral: mix(.03, .015, f), skew: j() * .05, snug: mix(1, .86, late),
      path: [[.02 + .05 * f, -.04], [r + .1 + .2 * f, -.17 * f - .06], [r + .06 + .16 * f + .1 * late, top * mix(.72, .9, f)], [tip, top + .02]],
      wide: v => mix(.17, .74, pow(f, .7)) * mix(.3, 1, smooth(0, .66, v)), round: mix(.2, .6, f) + j() * .06, tuck: mix(.02, .07, f), notch: R() < .45 ? .05 * R() : 0,
      roll: .02 + .11 * late * (.8 + .4 * R()), lip: mix(.008, .06, smooth(.35, .9, f)) * (.8 + .5 * R()), wave: [mix(.012, .036, smooth(.05, .6, f)) * (.5 + R()), 2 + R() * 2.2, R() * 6] });
  }
  calyx(b, -.08, .12); b.fold(4.4); return b.done();
}
// A florist's rose: a high tight scroll in the middle, the outer petals roll back at the edge
function rose(R) {
  const b = new Build(), N = 44;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), j = () => R() - .5, open = smooth(.3, 1, f), late = smooth(.7, 1, f);
    const r = .025 + .37 * pow(f, .9) + .06 * late, top = mix(1.0, .97, f) + j() * .03 - .25 * pow(open, 1.6);
    petal(b, { th: i * GOLD + j() * .25, layer: f, rnd: R(), nu: f < .25 ? 14 : f < .6 ? 20 : 28, nv: f < .6 ? 7 : 12, thick: .014, shade: mix(.75, 1, f), spiral: mix(.035, .015, f), skew: j() * .05, snug: mix(1, .86, open),
      path: [[.02 + .04 * f, -.04], [r + .16 + .2 * open, -.2 * f - .04], [r + .05 + .27 * open, top * mix(.8, .92, open)], [r * .8 + .44 * open * (1 + j() * .08), top + .04]],
      wide: v => mix(.2, .74, pow(f, .6)) * mix(.34, 1, smooth(0, .55, v)), round: mix(.2, .5, f), tuck: mix(.02, .05, f),
      roll: .02 + .12 * late, lip: .01 + .06 * open * (.6 + .8 * R()), wave: [.01 + .026 * open * R(), 2 + R() * 2, R() * 6] });
  }
  calyx(b, -.08, .12); b.fold(4); return b.done();
}
// Ranunculus: dozens of thin petals, one tight ring in the next, a green eye
function ranunculus(R) {
  const b = new Build(), N = 72;
  ball(b, 0, .8, 0, .09, 2, .8);
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), j = () => R() - .5, s = .05 + .85 * pow(f, .85), late = smooth(.8, 1, f), top = mix(.9, 1.04, smooth(0, .4, f)) - .44 * pow(f, 2.3) + j() * .02, lean = mix(.72, .98, pow(f, 2.2)) + .16 * late;
    petal(b, { th: i * GOLD + j() * .3, layer: f, rnd: R(), nu: f < .6 ? 10 : 16, nv: 7, thick: .012, shade: mix(.72, 1, smooth(0, .8, f)),
      path: [[.04, -.02], [s * 1.12, -.12], [s * 1.12, top * .92], [s * lean, top]],
      wide: v => mix(.24, .72, f) * mix(.4, 1, smooth(0, .5, v)), round: .42, skew: j() * .03, spiral: .014, lip: .004 + .02 * f + .04 * late, wave: [.004 + .014 * f, 2 + R() * 3, R() * 6] });
  }
  b.fold(5); calyx(b, -.07, .12); return b.done();
}
// Carnation: a full ball of ruffled fans with a toothed edge
function carnation(R) {
  const b = new Build(), N = 58;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), j = () => R() - .5, a = mix(.05, 1.66, pow(f, .72)) + j() * .2, L = mix(.8, 1, f) * (1 + j() * .14), s = sin(a), c = cos(a);
    petal(b, { th: i * GOLD + j() * .6, layer: f, rnd: R(), nu: 44, nv: 6, hug: () => mix(.45, 1.6, f), shade: mix(.72, 1, f),
      path: [[.02, -.05], [.05, .3], [s * L * .55, .25 + c * L * .6], [s * L, .3 + c * L * .92 - .14 * f]],
      wide: v => mix(.07, mix(.36, .5, f), smooth(.1, 1, v)), round: .78, saw: .014, wave: [.1 + .05 * R(), 3.6 + R() * 3, R() * 6], lip: .08 * j() });
  }
  b.fold(3, 0); b.grid(15, 14, (u, v) => { const r = .05 + .075 * smooth(0, .55, v) + .02 * v + .05 * pow(v, 6), y = -.62 + .9 * v + (v === 1 ? .07 * cos(u * PI * 5) : 0); return [cos(u * PI) * r, y, sin(-u * PI) * r, 1, .95]; }, 2.1);
  return b.done();
}
// Chrysanthemum: rings of narrow petals, the inner ones still curled over the heart
function mum(R) {
  const b = new Build(), N = 170;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), j = () => R() - .5, a = mix(.05, 1.85, pow(f, .62)) + j() * .1, L = mix(.66, 1, pow(f, .7)) * (1 + j() * .16), s = sin(a), c = cos(a), k = mix(-.75, -.15, f), s2 = sin(a + k), c2 = cos(a + k);
    petal(b, { th: i * GOLD + j() * .1, layer: f, rnd: R(), nu: 6, nv: 5, hug: () => .09, shade: mix(.55, 1, smooth(0, .7, f)),
      path: [[.03, .05], [s * L * .45, .1 + c * L * .5], [s * L * .85, .16 + c * L * .92], [s * L * .8 + s2 * L * .24, .16 + c * L * .86 + c2 * L * .28]],
      wide: v => .1 * sqrt(clamp(sin(pow(v, .8) * PI * .86) + .12)) * mix(.7, 1, f), round: .07 + .05 * R(), notch: .025 * R(), skew: j() * .1 });
  }
  b.fold(3.2, 0);   calyx(b, .02, .12, 7); return b.done();
}
// Tulip: six petals in a closed egg
function tulip(R) {
  const b = new Build();
  for (let i = 0; i < 6; i++) {
    const o = i % 2, j = () => R() - .5, q = (o * 3 + (i >> 1)) / 5; // every petal has its own radius: they overlap, and on one surface they would flicker through each other
    petal(b, { th: i * PI / 3 + j() * .1, layer: .8 + .2 * o, rnd: R(), nu: 30, nv: 16, thick: .02, round: .5, tuck: 0, span: 1.2, wave: [.005, 2.4, R() * 6],
      path: [[.03 + .1 * q, -.05 * q], [.76 + .22 * q, -.06 - .05 * q], [.86 + .22 * q, 1.3 + .1 * q], [.2 + .16 * q, 1.5 + .13 * q]],
      wide: () => 1 });
  }
  return b.done();
}
// Small flowers on their own: four round petals for hydrangea, five for delphinium
const floret = (R, n, r, cup = .16) => {
  const b = new Build(), k = R(); b.k = k;
  const big = r; for (let i = 0; i < n; i++) { r = big * (.84 + .3 * R()); petal(b, { th: i / n * 2 * PI + (R() - .5) * .3, shade: .82 + .18 * R(),  layer: k, rnd: k * .7 + R() * .3, nu: 8, nv: 4, hug: () => r * 1.5, path: [[.01, 0], [r * .4, r * cup * .5], [r * .8, r * cup * (1.2 + R() * .6)], [r * 1.12, r * cup * (.3 + R())]], wide: v => r * (n === 4 ? .74 : .6) * mix(.12, 1, smooth(0, .55, v)), round: .75, wave: [r * .03, 3, R() * 6], lip: r * .08, spiral: r * .07, tuck: 0 }); } r = big; // each petal lies with one side over its neighbour
  ball(b, 0, r * .1, 0, r * .12, n === 4 ? 0 : 3.1, 1, 5); return b;
};
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), D = new THREE.Vector3();
const place = (x, y, z, dx, dy, dz, s, roll) => { D.set(dx, dy, dz).normalize(); Q.setFromUnitVectors(UP, D).multiply(new THREE.Quaternion().setFromAxisAngle(UP, roll)); return M.compose(P.set(x, y, z), Q, S.setScalar(s)); };
function hydrangea(R) {
  const b = new Build(), N = 104;
  for (let i = 0; i < N; i++) {
    const y = 1 - (i + .5) / N * 1.5, r = sqrt(1 - y * y), a = i * GOLD, h = .74 + R() * .18;
    const young = R() < .16; b.add(floret(R, 4, young ? .1 + R() * .03 : .168 + R() * .062, young ? .9 : .02 + .42 * R() ** 2), place(cos(a) * r * h, y * h * .82 + .12, sin(a) * r * h, cos(a) * r + (R() - .5) * .8, y + .15 + (R() - .5) * .6, sin(a) * r + (R() - .5) * .8, 1, R() * 6));
  }
  for (let i = 40; i < N; i++) { const y = 1 - (i + .5) / N * 1.5, r = sqrt(1 - y * y) * .8, a = i * GOLD; b.grid(3, 2, (u, v) => { const k = .014 * (1.6 - v), q = sin(v * PI / 2); return [cos(a) * r * q + k * cos(u * PI), mix(-.5, y * .66 + .1, v), sin(a) * r * q + k * sin(u * PI), 1, mix(.5, .9, v)]; }, 2.1); }
  b.fold(6, .1); ball(b, 0, .1, 0, .5, 2.1, .7, 12); return b.done();
}
function delphinium(R) {
  const b = new Build(), N = 40;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), a = i * GOLD, y = -1.3 + 4.3 * pow(f, .85), r = mix(.3, .05, f), s = mix(1.05, .34, pow(f, 1.4));
    if (f < .84) b.add(floret(R, 5, .3, .35), place(cos(a) * r, y, sin(a) * r, cos(a), .35 + f * .5, sin(a), s, R() * 6));
    else ball(b, cos(a) * r, y, sin(a) * r, .085 * (1.6 - f), R(), 1.4, 6);
  }
  for (let i = 0; i < b.ap.length; i += 4) b.ap[i + 2] *= mix(.4, 1, smooth(.12, .42, Math.hypot(b.pos[i * .75], b.pos[i * .75 + 2])));
  ball(b, 0, 3.05, 0, .05, R(), 1.5, 6); b.grid(5, 1, (u, v) => [cos(u * PI) * .04 * (1 - .6 * v), -1.4 + v * 4.3, -sin(u * PI) * .04 * (1 - .6 * v), 1, .7], 2.1); // the last buds cover the end of the stalk
  return b.done();
}
// ---- greens
const twig = (b, pts, r, kind) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); const f = c.computeFrenetFrames(12); b.grid(5, 12, (u, v) => { const i = Math.round(v * 12), p = c.getPointAt(v), n = f.normals[i], m = f.binormals[i], k = r * (1 - v * .7); return [p.x + (n.x * cos(u * PI) + m.x * sin(u * PI)) * k, p.y + (n.y * cos(u * PI) + m.y * sin(u * PI)) * k, p.z + (n.z * cos(u * PI) + m.z * sin(u * PI)) * k, 1, .9]; }, kind); return c; };
// A leaf: a channel along the midrib, a slow wave along the edge, a tip that hangs
const leaf = (b, m, L, w, bend, k = 0) => { const g = new Build(); petal(g, { th: 0, path: [[0, 0], [L * .1, L * .35], [L * .1 + bend * .2, L * .75], [L * .1 + bend * 1.5, L * .96]], wide: v => w * pow(sin(clamp(v * .97 + .03) * PI), .75), hug: () => w * 1.15, wave: [w * .16, 3.2, k * 40], nu: 8, tuck: 0, nv: 14, rnd: k }); b.add(g, m); };
function eucalyptus(R) { // round silver leaves in pairs
  const b = new Build(), c = twig(b, [[0, -.6, 0], [.05, .2, .02], [.2, .75, -.03], [.52, 1.2, 0]], .022, 4.1), n = 11;
  for (let i = 0; i < n; i++) { const f = .22 + .78 * i / (n - 1), p = c.getPointAt(f), a = i * 1.7, s = mix(.29, .09, f) * (1 + R() * .25);
    for (const k of [0, PI]) { const g = new Build(); petal(g, { th: 0, path: [[0, 0], [s * .5, s * .1], [s * 1.3, s * .4], [s * 1.9, s * .3]], wide: v => s * .95 * pow(sin(clamp(v * .84 + .08) * PI), .62), hug: () => s * 2.4, nu: 6, nv: 6, layer: 0, wave: [s * .05, 3, R() * 6], rnd: R() }); b.add(g, place(p.x, p.y, p.z, (R() - .5) * .5, 1, (R() - .5) * .5, 1, a + k)); } }
  return b.done();
}
function foliage(R) { // a rose leaf: three leaflets
  const b = new Build(); twig(b, [[0, -.5, 0], [.02, 0, 0], [.05, .4, 0]], .02, 2.1);
  leaf(b, place(.05, .35, 0, .3, 1, 0, 1, 0), .75, .27, .22, R()); leaf(b, place(.02, .1, 0, .1, .7, 1, 1, 1.5), .55, .2, .16, R()); leaf(b, place(.02, .1, 0, .1, .7, -1, 1, -1.5), .55, .2, .16, R()); return b.done();
}
function fir(R) {
  const b = new Build(), limb = (m, L) => { const g = new Build(); twig(g, [[0, 0, 0], [0, L * .5, .02], [.02, L, .04]], .022, 4.1);
    for (let i = 0, n = Math.round(L * 130); i < n; i++) { const f = i / n, a = i * GOLD, l = mix(.24, .13, f) * (.85 + R() * .3), x = cos(a), z = sin(a), y = f * L, e = l * .75; g.grid(1, 1, (u, v) => [x * e * v - z * u * .011 * (1.2 - v), y + l * .62 * v, z * e * v + x * u * .011 * (1.2 - v), 1, .45 + .55 * v], R()); } b.add(g, m); };
  limb(M.clone().identity(), 1.7); for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, y = .2 + i * .17; limb(place(0, y, .02, s, .85, (R() - .5) * .5, 1, 0).clone(), .95 - i * .09); } return b.done();
}
function fruit(R, half) { // a mandarin: a little flat, soft ribs that run into the dent on top, where a dry green star holds a stub of the twig. half: cut across, the slices look at you (what is peel and what is flesh: flesh() with peel)
  const b = new Build(), rib = u => .012 * sin(u * PI * 5 + 1) + .008 * sin(u * PI * 9), cut = half ? .5 : 0; b.grid(56, 30, (u, v) => { const t = mix(cut, 1, v) * PI, top = exp(-pow(t / .34, 2)), low = exp(-pow((PI - t) / .22, 2)), r = sin(t) * (1 + rib(u) * (1 - .5 * sin(t)) + .02 * sin(t * 2)); return [r * cos(u * PI), cos(t) * .86 - .09 * top + .04 * low + rib(u) * 1.6 * top, -r * sin(u * PI), 1, mix(.7, 1, smooth(0, .5, t + cut * 9))]; }, .5);
  if (half) { b.grid(56, 14, (u, v) => { const r = 1 - v; return [r * cos(u * PI) * (1 + rib(u)), .03 * sin(v * PI) - .02 * v, -r * sin(u * PI) * (1 + rib(u)), 1, 1]; }, .8); return b.done(); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI + .3; b.grid(4, 5, (u, v) => { const w = .075 * pow(1 - v, .8) + .004, l = .04 + .2 * v, x = cos(a) * l - sin(a) * u * w, z = sin(a) * l + cos(a) * u * w; return [x, .775 + .05 * v + .02 * (1 - u * u) + .02 * sin(i * 3) * v, z, 1, .8]; }, 2.05); }
  b.grid(8, 4, (u, v) => { const r = v < .9 ? .05 - .012 * v : 0; return [r * cos(u * PI) + .02 * v, .77 + .15 * min(1, v / .85), -r * sin(u * PI), 1, .8]; }, 2.1); leaf(b, place(.03, .84, 0, .8, .62, .25, 1, R() * 6), .78, .27, .2, 2.05); return b.done();
}
function cone() { // a fir cone: rows of woody scales round a core, each with a thick pale lip
  const b = new Build(); b.grid(14, 10, (u, v) => { const t = v * PI, r = .56 * pow(sin(t), .8); return [r * cos(u * PI), cos(t) * 1.02, -r * sin(u * PI), .1, .3]; }, .5);
  for (let i = 0, n = 74; i < n; i++) { const f = (i + .5) / n, a = i * GOLD, y = mix(-.95, 1.02, f), r = .5 * pow(sin(PI * mix(.16, .97, f)), .7), s = mix(.42, .16, f * f), g = new Build(); g.grid(4, 4, (u, v) => { const w = s * .62 * sin(PI * mix(.22, .8, v)), out = s * (.95 * v - .12 * u * u * v); return [u * w, s * (.5 * v * v) + .05 * s * (1 - u * u), out, v, mix(.35, 1, v)]; }, (i * .37) % 1); b.add(g, place(sin(a) * r * .8, y - .1, cos(a) * r * .8, 0, 1, 0, 1, a)); }
  return b.done();
}
function bauble() { const b = new Build(); b.grid(28, 18, (u, v) => [sin(v * PI) * cos(u * PI), cos(v * PI), -sin(v * PI) * sin(u * PI), 1, 1], .5); return b.done(); }

// skin: how velvety, how pale the rim, how pale the foot, how clear the veins; gloss and sharp as in flesh()
// size: usual radius of the head in the bouquet (1 is 10 cm). two: built twice, so neighbours differ. deep: how far the head sits in the dome
export const KINDS = {
  garden: { make: garden, size: .46, skin: [1, .5, 0, .9], gloss: .07, sharp: 11 }, spray: { make: R => garden(R, .84), size: .29, skin: [1, .45, 0, .8], gloss: .07, sharp: 11 }, rose: { make: rose, size: .4, skin: [1.25, .35, 0, .5], gloss: .03, sharp: 8 }, ranunculus: { make: ranunculus, size: .32, skin: [.45, .5, 0, .35], gloss: .1, sharp: 16 }, carnation: { make: carnation, size: .36, skin: [.5, .5, 0, .2], gloss: .01, sharp: 8 },
  mum: { make: mum, size: .42, skin: [.35, .4, .1, .8], gloss: .05, sharp: 12 }, tulip: { make: tulip, size: .23, tall: 1, skin: [.12, .7, .5, 2.4], gloss: .26, sharp: 20 }, hydrangea: { make: hydrangea, size: .7, once: 1, skin: [.25, .4, .06, .8], gloss: 0, sharp: 8 }, delphinium: { make: delphinium, size: .4, tall: 1, skin: [.4, .2, .3, 1], gloss: .02, sharp: 8 },
  eucalyptus: { make: eucalyptus, size: .8, green: 1 }, foliage: { make: foliage, size: .75, green: 1 }, fir: { make: fir, size: .72, green: 1 }, mandarin: { make: fruit, size: .33, peel: 1, gloss: .34, sharp: 26, through: .35, skin: [.1, 0, 0, 0] }, bauble: { make: bauble, size: .27, metal: 1, once: 1 }, cone: { make: cone, size: .3, shine: 1, once: 1 },
};
const made = new Map(), keyOf = (kind, variant) => kind + (KINDS[kind].once ? 0 : variant % 2);
export const flower = (kind, variant = 0) => { const k = KINDS[kind], key = keyOf(kind, variant); if (!made.has(key)) made.set(key, k.make(rng(kind.length * 977 + (variant % 2) * 31 + 7), k.peel ? variant % 2 : undefined)); return made.get(key); };

// The room a flower takes: balls [height, radius] along its axis, measured on its petals. And a few of the points of a leaf, to see where it would touch
const rooms = new Map();
export const room = (kind, variant = 0) => { const g = flower(kind, variant); if (rooms.has(g)) return rooms.get(g); const p = g.attributes.position.array, k = g.attributes.aP.array, L = []; for (let i = 0; i < p.length / 3; i++) if (k[i * 4 + 3] < 2 || kind === 'mandarin') L.push([p[i * 3 + 1], Math.hypot(p[i * 3], p[i * 3 + 2])]);
  const at = (l, q) => l.sort((a, b) => a - b)[floor((l.length - 1) * q)], y0 = at(L.map(q => q[0]), .02), y1 = at(L.map(q => q[0]), .985), wide = at(L.map(q => q[1]), .998), n = max(1, Math.round((y1 - y0) / wide / 1.1)), out = [];
  for (let i = 0; i < n; i++) { const lo = mix(y0, y1, i / n), hi = mix(y0, y1, (i + 1) / n), l = L.filter(q => q[0] >= lo && q[0] <= hi).map(q => q[1]); out.push([(lo + hi) / 2, n === 1 ? wide : at(l, .97)]); }
  out.flat = n === 1 ? min(1, (y1 - y0) / 2 / wide) : 1; rooms.set(g, out); return out; };
const dots = new Map();
export const points = (kind, variant = 0, n = 90) => { const g = flower(kind, variant), fine = n > 200 ? n : 0; if (!dots.has(g)) dots.set(g, {}); /* up to 200 points: whoever asks first says how many, and the ready bouquets are planned on that */ return dots.get(g)[fine] ??= (() => { const p = g.attributes.position.array, l = [], step = max(1, p.length / 3 / n); for (let i = 0; i < p.length / 3; i += step) { const q = floor(i) * 3; l.push([p[q], p[q + 1], p[q + 2]]); } return l; })(); };

// ---- stems. One unit long, from 0 down to -1; drawn 3.5 long, so a length along the stem is written / 3.5. A thicker foot, joints where leaves sat, a slanted cut
export const STEM = { garden: 'rose', spray: 'rose', rose: 'rose', carnation: 'joint', ranunculus: 'soft', mum: 'soft', tulip: 'blade', hydrangea: 'soft', delphinium: 'soft', eucalyptus: 'soft', foliage: 'soft', fir: 'soft', mandarin: 'soft', cone: 'soft' };
const thick = (type, v) => { const n = type === 'joint' ? 7 : type === 'rose' ? 8 : 0, d = n ? abs(((v * n + .5) % 1) - .5) / n * 3.5 : 1; return mix(.019, .03, smooth(0, .75, v)) * (1 + (type === 'joint' ? .36 : .16) * exp(-pow(d / (type === 'joint' ? .028 : .04), 2))) * (1 + .35 * exp(-v * 3.5 / .06)); };
const stalks = new Map(); // from the worker, see adopt()
export const stalk = type => {
  if (stalks.has(type)) return stalks.get(type);
  const b = new Build(), R = rng(type.length * 7), n = type === 'joint' ? 88 : 48, slant = u => .035 * cos(u * PI) / 3.5, soft = type === 'soft' || type === 'blade';
  b.grid(10, n, (u, v) => { const r = thick(type, v) * (soft ? 1 + .05 * cos(u * PI * 5) : 1), y = -v + slant(u) * smooth(.97, 1, v), N = type === 'joint' ? 7 : 8, d = abs(((v * N + .5) % 1) - .5) / N * 3.5; return [cos(u * PI) * r, y, -sin(u * PI) * r, soft ? 0 : exp(-pow(d / .035, 2)), 1]; }, 0);
  b.grid(10, 1, (u, v) => { const r = thick(type, 1) * v; return [-cos(u * PI) * r, -1 + slant(u + 1) * v, -sin(u * PI) * r, v, 1]; }, 1); // the cut: pale, with a green rim
  if (type === 'rose') for (let i = 0; i < 13; i++) { const v = .1 + i * .062 + R() * .03, a = i * 2.2 + R(), r = thick(type, v) * .85, k = .75 + R() * .5; // thorns: broad at the foot, bent down
    b.grid(6, 3, (u, w) => { const q = (1 - w) * .02 * k, o = r + w * .042 * k, side = cos(u * PI) * q * .55, y = -v + (sin(u * PI) * q * 1.3 - w * w * .02 * k) / 3.5; return [cos(a) * o - sin(a) * side, y, sin(a) * o + cos(a) * side, .5 + .5 * w, 1, v]; }, 2); }
  if (type === 'blade') for (let i = 0; i < 2; i++) { const g = new Build(), h = 1.75 + i * .35; petal(g, { th: 1 + i * 2.7, path: [[.03, -h], [.05, -h + .45], [.09, -h + .8], [.2, -h + 1.15]], wide: v => .085 * pow(sin(clamp(v * .9 + .1) * PI), .7), hug: v => .04 + .1 * v, nu: 6, nv: 16, tuck: 0, rnd: 4.1 / .98 }); b.add(g, new THREE.Matrix4().makeScale(1, 1 / 3.5, 1)); } // a tulip leaf clasps its stem
  return b.done();
};
// How a stem runs: it leaves the flower along its axis (swell), comes back to its own straight line, and below the hand hangs down, as cut stems do (drop). The foot never goes lower than it will hang. A stem that lies (in the basket) lies straight. aBend.w: how far the flower is from its place, along this path (minus: it is still below). The same number less twice 1..256 says how much of the stem is left above the cut. The path stays where it is, the stem only slides along it, so on its way it touches nothing it does not touch in the end
export const HANG = 3.5, FALL = .8; export const swell = t => 9.48 * t * (1 - clamp(t)) ** 3;
const SWELL = x => `(9.48 * (${x}) * pow(1. - clamp(${x}, 0., 1.), 3.))`, SLIDE = `mat3 im = mat3(instanceMatrix); float left = floor((.5 - aBend.w) / 2.), slid = aBend.w + 2. * left, from = max(-slid, 0.), foot = min(-position.y, (left > 0. ? min(1., left / 256. + .001) : 1.) - from), down = foot - slid, on = max(down, 0.); vec3 shift = im[1] * (-position.y - foot) + aBend.xyz * (${SWELL('down')} - ${SWELL('-slid')}) + (normalize(mix(normalize(-im[1]), vec3(0., -1., 0.), .8)) + normalize(im[1])) * length(im[1]) / 3. * smoothstep(.1, .55, normalize(-im[1]).y * -1.) * (on * on * on - from * from * from);`;

// ---- petals, leaves, tissue: one small material for everything that light goes through. One key light with a shadow, one light from behind, a dim room, the shade in the folds
const tiles = {}, tile = d => { const t = new THREE.DataTexture(d, 256, 256); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
const grain = () => { // r: veins of a petal, g: slow blotches, b: how far from a vein of a leaf, a: fine grain. Tiles
  const n = 256, d = new Uint8Array(n * n * 4), R = rng(11), H = [...Array(4096)].map(R), at = (x, y, w, h, k) => H[(((x % w) + w) % w * 57 + ((y % h) + h) % h * 131 + k * 997) & 4095];
  const noise = (x, y, w, h, k) => { const i = floor(x), j = floor(y), f = smooth(0, 1, x - i), g = smooth(0, 1, y - j); return mix(mix(at(i, j, w, h, k), at(i + 1, j, w, h, k), f), mix(at(i, j + 1, w, h, k), at(i + 1, j + 1, w, h, k), f), g); };
  for (let y = 0, q = 0; y < n; y++) for (let x = 0; x < n; x++, q += 4) {
    const u = x / n, v = y / n, warp = noise(u * 6, v * 4, 6, 4, 1) * .05, a = abs(u - .5), rib = abs(((v * 9 - a * 7) % 1 + 1) % 1 - .5) * 2;
    d[q] = 255 * pow(1 - abs(noise((u + warp) * 26, v * 3, 26, 3, 2) * 2 - 1), 3) * .7 + 76 * noise((u + warp) * 60, v * 5, 60, 5, 3);
    d[q + 1] = 255 * (.6 * noise(u * 5, v * 5, 5, 5, 4) + .4 * noise(u * 14, v * 14, 14, 14, 5)); d[q + 2] = 255 * min(smooth(0, .03, a), .35 + .65 * smooth(0, .22, 1 - rib)); d[q + 3] = 255 * noise(u * 90, v * 90, 90, 90, 6);
  }
  return d;
};
const crumple = () => { // tissue that was squeezed in a hand: sharp folds in every direction, each bent by the others. Tiles
  const n = 256, d = new Uint8Array(n * n * 4), R = rng(23), F = [...Array(9)].map((_, i) => { const a = R() * PI, k = 1.5 + i * .55; return [Math.round(cos(a) * k) || 1, Math.round(sin(a) * k), R(), 1 / (1 + i * .35)]; }), tri = x => abs(x - floor(x) - .5) * 2, all = F.reduce((s, f) => s + f[3], 0);
  for (let y = 0, q = 0; y < n; y++) for (let x = 0; x < n; x++, q += 4) { let h = 0, w = 0; for (const [a, b, p, k] of F) { const t = tri(a * x / n + b * y / n + p + w * .22); h += t * k; w = t * (k > .5 ? 1 : .6); } d[q] = 255 * h / all; d[q + 3] = 255; }
  return d;
};
// Shapes are worked out in the worker (plan.js) and only taken over here: build() there, adopt() here. A name is 'flower/rose/1', 'stalk/soft' or 'tile/grain'. What has not come by the time it is needed is made on the spot, the same
const TILES = { grain, crumple };
export const build = name => { const [what, kind, variant] = name.split('/'); if (what === 'tile') return { name, tile: TILES[kind]() };
  const g = what === 'stalk' ? stalk(kind) : flower(kind, +variant), balls = what === 'flower' && room(kind, +variant), at = {}; for (const k in g.attributes) at[k] = g.attributes[k].array.slice(); return { name, at, index: g.index.array.slice(), user: g.userData, ...(balls && { balls: [...balls], flat: balls.flat }) }; }; // copies: the worker goes on using its own
export const adopt = ({ name, tile: d, at, index, user, balls, flat }) => { const [what, kind, variant] = name.split('/'); if (d) { tiles[kind] = d; return; } const key = what === 'flower' && keyOf(kind, +variant); if (key ? made.has(key) : stalks.has(kind)) return;
  const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, new THREE.BufferAttribute(at[k], at[k].length / at.position.length * 3)); g.setIndex(new THREE.BufferAttribute(index, 1)); g.setDrawRange(0, user.full); g.userData = user; if (key) { made.set(key, g); balls.flat = flat; rooms.set(g, balls); } else stalks.set(kind, g); };
export const known = name => { const [what, kind, variant] = name.split('/'); return what === 'tile' ? kind in tiles : what === 'stalk' ? stalks.has(kind) : made.has(keyOf(kind, +variant)); };
let tex; const kept = {}; // the scans of img/scan (scans.py), each fetched once; scanned() is when all that were asked for are here
export const scan = (name, srgb = false) => kept[name] ??= (() => { let done; const t = new THREE.TextureLoader().load(`img/scan/${name}.webp`, () => done(), undefined, () => done()); t.here = new Promise(r => { done = r; }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; })(), scanned = () => Promise.all(Object.values(kept).map(t => t.here));
export const WHITE = { value: new THREE.Vector3(1, 1, 1) }; // the balance of the light on flowers: 1 the evening of the garden, cooler in the shop's own window (Bouquet with `alone`)
export const SHOP = { value: 0 }, HEADS = { value: Array.from({ length: 48 }, () => new THREE.Vector4()) }, MANY = { value: 0 }; // SHOP: 1 in the shop's window, where the light has one side and the shade is deep. HEADS: middle and radius of every bloom in the bouquet, MANY of them: what stands close to another one is darker there
export const KEY = new THREE.Vector3(-7.6, 4.6, 2.4), BACK = new THREE.Vector3(-1.6, 3.2, -6); // KEY: the low sun. BACK: the bright sky over the horizon behind the bouquet
// kind: PETAL, LEAF or SHEET. core: middle and size of the bouquet, near which it is dark. gloss: how much it shines, sharp: how small the light on it is. through: light let through
export const crease = () => tile(tiles.crumple ?? crumple()); // the folds of a squeezed sheet, as a picture of its own
export const flesh = (kind, { core, gloss = .1, sharp = 14, through = 1, color = '#fff', skin = [.4, .4, 0, .5], peel } = {}) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, lights: true, defines: { [kind]: 1, ...(peel && { PEEL: 1 }), GLOSS: kind === 'PETAL' ? '.55' : '1.' },
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), uTex: { value: kind === 'SHEET' ? tile(tiles.crumple ?? crumple()) : tex ??= tile(tiles.grain ?? grain()) }, uScan: { value: kind === 'SHEET' ? scan('kraft', true) : scan('skin') }, uCore: core, uKey: { value: KEY.clone().normalize() }, uBack: { value: BACK.clone().normalize() }, uGloss: { value: new THREE.Vector3(gloss, sharp, through) }, uColor: { value: new THREE.Color(color) }, uWhite: WHITE, uShop: SHOP, uHeads: HEADS, uMany: MANY, uSkin: { value: new THREE.Vector4(...skin) } },
  vertexShader: `
    attribute vec4 aP; varying vec4 vP; varying vec2 vLeaf; varying vec3 vN, vW, vOwn; uniform vec4 uCore, uHeads[48]; uniform int uMany; varying float vDeep, vWave, vNear, vSide; uniform vec3 uKey; varying vec3 vRaw;
    #ifdef USE_INSTANCING
    attribute vec4 aHeart; varying vec4 vHeart;
    #endif
    #ifdef STEM
    attribute vec4 aBend;
    #endif
    #include <common>
    #include <shadowmap_pars_vertex>
    void main() {
      vP = aP; vLeaf = uv; vRaw = position; vec4 at = vec4(position, 1.); vec3 n = normal; vWave = 0.;
      #ifdef PETAL
        if (aP.w < 1.5) { float t = max(aP.x, abs(uv.x - .5) * 1.7); vWave = (sin(uv.x * 11. + aP.w * 41.) * .6 + sin(uv.x * 23. - aP.w * 67. + aP.x * 5.) * .4) * smoothstep(.45, 1., t); at.xyz += normal * vWave * .02; } // no petal has a straight edge
      #endif
      vOwn = vec3(1.); vDeep = 1.; vNear = 1.; vSide = 1.;
      #ifdef USE_INSTANCING
        at = instanceMatrix * at; n = mat3(instanceMatrix) * n;
        #ifdef STEM
          ${SLIDE} at.xyz += shift; n = im * (normal / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2])));
        #endif
        vHeart = aHeart; vOwn = instanceColor;
        float all = clamp(uCore.w - .4, 0., 1.); // 0 in the row, 1 in the bouquet
        float far = length((at.xyz - uCore.xyz) / vec3(uCore.w, uCore.w * .86, uCore.w)); vDeep = smoothstep(.5, 1.04, far);
        #ifdef PETAL
          vDeep *= mix(1., smoothstep(-.25, .62, position.y), all * .85 * (1. - smoothstep(1.25, 1.6, far))); // not for a head still on its way
        #endif
        { vec3 o = instanceMatrix[3].xyz, y = normalize(instanceMatrix[1].xyz); for (int i = 0; i < 48; i++) { if (i >= uMany) break; vec4 h = uHeads[i]; vec3 q = h.xyz - o; float a = dot(q, y); if (a > -.02 && a < h.w && length(q - y * a) < .02) continue; /* its own */ vNear *= 1. - .66 * smoothstep(1.42, .92, length(at.xyz - h.xyz) / h.w); } }
        vSide = mix(1., smoothstep(-.75, .8, dot(normalize(mat3(modelMatrix) * (at.xyz - uCore.xyz)), uKey)), all); // which side of the whole bouquet it is on: the light has one side, not only on each petal
      #endif
      vec4 worldPosition = modelMatrix * at; vW = worldPosition.xyz; vN = normalize(mat3(modelMatrix) * n); vec3 transformedNormal = normalize(mat3(viewMatrix) * vN);
      #include <shadowmap_vertex>
      gl_Position = projectionMatrix * viewMatrix * worldPosition;
    }`,
  fragmentShader: `
    varying vec4 vP; varying vec2 vLeaf; varying vec3 vN, vW, vOwn; varying float vDeep, vWave, vNear, vSide; varying vec3 vRaw; uniform float uShop; uniform sampler2D uTex, uScan; uniform vec3 uKey, uBack, uGloss, uColor, uWhite; uniform vec4 uSkin;
    #ifndef SHEET
    varying vec4 vHeart;
    #endif
    #include <common>
    #include <packing>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    #ifdef PEEL
    vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .103, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    float pores(vec3 p) { vec3 i = floor(p - .5), f = p - i; float d = 9.; for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) for (int z = 0; z < 2; z++) { vec3 o = vec3(float(x), float(y), float(z)); d = min(d, length(o + .3 + .4 * hash3(i + o) - f)); } return smoothstep(.42, .08, d); }
    #endif
    void main() {
      float t = vP.x, x = abs(vLeaf.x - .5) * 2., ao = vP.z, thin = 1., bump = 0., bloom = 0., own = step(vP.w, 1.5), pass = 0., shine = 1.; vec3 c = uColor, inner = vec3(1.);
      #ifdef PETAL
        float h1 = fract(vP.w * 7.3), h2 = fract(vP.w * 13.7), near = smoothstep(.05, .012, fwidth(vLeaf.x));
        vec4 g = texture2D(uTex, vec2(vLeaf.x * .7 + vP.w * 3.7, t * .8 + vP.w * 5.3 + vHeart.w));
        float vein = texture2D(uTex, vec2((vLeaf.x - .5) * (1.5 - .5 * t) + vP.w * 1.7, t * .35 + vP.w * 2.9)).r * uSkin.w, out_ = max(t, x * smoothstep(.25, .6, t)), rim = smoothstep(.35, 1., out_), edge = smoothstep(.86, 1., out_);
        vec2 fine = texture2D(uScan, vec2(h1 > .5 ? vLeaf.x : 1. - vLeaf.x, t * .97 + .015)).rg; float line = fine.r * mix(.45, 1., min(uSkin.w, 1.)), rip = fine.g - .5; line *= mix(1., .55, uShop); vein *= mix(1., .6, uShop); // veins that fan out from the foot, and the ripple between them
        inner = max(vHeart.rgb, vec3(1e-3)) / max(max(vHeart.r, 1e-3), max(vHeart.g, vHeart.b));
        c = mix(max(vHeart.rgb, vec3(1e-3)), max(vOwn, vec3(1e-3)), smoothstep(0., 1., vP.y * .62 + t * .72 - .1 + (g.g - .5) * .24 + (vHeart.w - .5) * .2 + (h1 - .5) * .2)); // the heart is deep, the outer petals pale, each a little of its own
        c = pow(c, vec3(1.04 + .3 * (h2 - .5) + .16 * vein * (1.2 - t) + .85 * (1. - uSkin.z) * smoothstep(.72, 0., t) + .55 * line - .3 * rip)) * (.86 + .24 * h1) * mix(vec3(1.05, .965, .95), vec3(.96, 1.015, 1.05), h2);
        c = mix(c, vec3(.88, .86, .56), uSkin.z * smoothstep(.5, .02, t));                       // a pale foot
        c = mix(c, sqrt(c) * .9 + .06, uSkin.y * rim * rim * (.6 + .5 * g.g));                   // a pale rim that melts into the petal
        float tired = step(.84, h1) * smoothstep(.62, 1., out_) * smoothstep(.52, .78, g.g + .25 * g.a); c = mix(c, c * vec3(.74, .56, .42) + vec3(.05, .028, .01), .62 * tired * own); // some outer petals have a bruised, drying edge
        c = mix(vec3(.1, .2, .045) * (.7 + .6 * t), c, own); if (vP.w > 2.9) c = vec3(.66, .43, .07);
        float vary = texture2D(uTex, vec2(vLeaf.x * .33 + vP.w * 9.1, t * .4 + vHeart.w * 3.)).g; c *= .9 + .2 * vary; c = pow(max(c, vec3(1e-4)), vec3(1.) + (vary - .5) * vec3(.05, .3, .22)); shine = .35 + 1.3 * vary * g.g; // a petal is never one flat colour, nor shines the same all over
        bump = (vein * .3 + g.g * .9 + (line * 1.1 + rip * 1.5) * mix(.3, 1., near) + vWave * 2.4) * own * mix(.4, 1., near); thin = (.34 + .6 * rim + .7 * edge) * (1. - .3 * line);
        #ifdef PEEL
        out_ = 0.; inner = vec3(1.);
        if (vP.w < .7) { float fine2 = smoothstep(.09, .03, length(fwidth(vRaw)) * 1.4), pit2 = pores(vRaw * 15.) * fine2, big = texture2D(uTex, vRaw.xz * .35 + vHeart.w).g; c = mix(vOwn, vHeart.rgb, .35 + .5 * big) * vec3(1.12, 1.32, 1.1); c *= 1. - .09 * pit2; c = mix(c, vec3(.5, .46, .05), .35 * smoothstep(.62, .84, vRaw.y)); bump = -pit2 * 2.2 + big * 1.2; thin = .15; shine = 1. - .5 * pit2; } // peel: hundreds of small pores, a breath of green round the star
        else if (vP.w < .9) { float r = length(vRaw.xz), a = atan(vRaw.z, vRaw.x) * 1.5915 + vHeart.w * 3., k = abs(fract(a) - .5) * 2., skin2 = smoothstep(1. - .055 / max(r, .12), 1. - .02 / max(r, .12), k), pulp = texture2D(uTex, vec2(a * .9, r * .5)).r; c = mix(vec3(1.15, .47, .06) * (.8 + .5 * pulp), vec3(1.05, .84, .56), max(skin2 * .85, max(smoothstep(.1, .06, r), smoothstep(.86, .9, r)))); c = mix(c, vec3(1., .42, .04), smoothstep(.955, .975, r)); bump = pulp * 2. - skin2 * 2.; thin = .5; shine = 2.2; } // the cut: slices, white skin between them, a thin rim of peel
        #endif
      #endif
      #ifdef LEAF
        vec4 g = texture2D(uTex, vec2(vLeaf.x, vLeaf.y * .98 + .01)), q = texture2D(uTex, vLeaf * .6 + vP.w * 3.1 + vHeart.w);
        float rib = smoothstep(.075, .02, x) * step(vP.w, 3.5) * smoothstep(1., .7, t), dusty = 1. - vP.y;
        c = mix(vHeart.rgb, vOwn, smoothstep(.1, .9, q.g + (t - .5) * .5)) * (.82 + .36 * fract(vP.w * 5.1)); float cell = texture2D(uScan, vec2(vLeaf.x, vLeaf.y * .96 + .02)).b * 2. - .92; c *= max(.3, 1. + .75 * cell); // the net of veins of a real leaf
        
        c = mix(c, c * vec3(1.5, .85, .7), smoothstep(.8, 1., x) * .5 * vP.y);                    // the edge of a young leaf is a little red
        if (!gl_FrontFacing) c = mix(c, vec3(dot(c, vec3(.3, .6, .1))) * vec3(1.15, 1.45, .95) + .025, .65); // the underside: paler and greyer
        c = mix(c, c * 1.5 + vec3(.07, .09, .03), rib * mix(.8, .5, dusty));
        bloom = dusty * smoothstep(.1, .75, q.g + q.a * .2); c = mix(c, vec3(.47, .58, .54), bloom * .55); // the white dust of eucalyptus, rubbed off here and there
        c = mix(c, vec3(.16, .1, .035), step(3.5, vP.w)); bump = (g.b * .3 - cell * 1.1) * mix(1., .35, bloom) - rib * .8; thin = .7 - .4 * rib;
      #endif
      #ifdef STEM
        // young and dark near the flower, with a breath of red on a rose (vHeart.w); pale and yellow towards the foot. Fine streaks run along it, joints and scars are paler
        vec4 g = texture2D(uTex, vec2(vLeaf.x * .5 + vHeart.w * 3.1, t * 2.6 + vHeart.w * 7.)), q = texture2D(uTex, vec2(vLeaf.x * .35 + vHeart.w, t * .9));
        float red = step(1., vHeart.w);
        c = mix(vOwn, vHeart.rgb, smoothstep(.02, .7, t + (q.g - .5) * .3)); c *= .86 + .3 * g.r; c = mix(c, c * vec3(1.9, .62, .6) + vec3(.02, 0., .005), red * smoothstep(.34, .0, t) * (.35 + .5 * q.g));
        if (vP.w < .5) c = mix(c, c * 1.25 + vec3(.05, .055, .02), vP.y * .75); else if (vP.w > 3.) { vec4 v = texture2D(uTex, vec2(vLeaf.x * 2.5, t * .3)); c = vOwn * (.8 + .35 * v.r); } else if (vP.w < 1.5) c = mix(vec3(.62, .66, .36), c, smoothstep(.55, 1., vP.y)); else c = mix(c, vec3(.3, .1, .05), vP.y);
        bump = g.r * .25 + g.g * .2; thin = .25;
      #endif
      #ifdef SHEET
        thin = uSkin.y; pass = uSkin.z; ao = mix(1., ao, .7 + .2 * uSkin.w); vec2 at = vLeaf * vec2(7., 1.1); float fold = texture2D(uTex, at).r + .45 * texture2D(uTex, at * 2.7 + .3).r; c *= .95 + .05 * fold; bump = fold * uSkin.x; if (uSkin.w > 0.) { vec3 fibre = texture2D(uScan, vLeaf * vec2(5., 1.6)).rgb; float grain = dot(fibre, vec3(0.50)); c *= uSkin.w == 1. ? fibre : vec3(mix(1., grain, uSkin.w)); bump += grain * 1.2; }
      #endif
      vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.), E = normalize(cameraPosition - vW), dx = dFdx(vW), dy = dFdy(vW), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1);
      N = normalize(abs(det) * N - sign(det) * .0035 * (dFdx(bump) * r1 + dFdy(bump) * r2));
      float low = .05, least = .45, sun = getShadowMask(), kd = dot(N, uKey), bd = dot(N, uBack);
      #ifdef STEM
        low = .5; least = .85; sun = max(sun, .3); // between the stems it is airy: each keeps its own light side and dark side
      #endif
      float near2 = mix(1., vNear, uShop), side = mix(1., .5 + .6 * vSide, uShop), dark = ao * mix(low, 1., vDeep) * near2, open = mix(least, 1., vDeep) * mix(.35, 1., ao) * mix(1., near2, .7);
      vec3 lit;
      #ifdef PETAL
        // a petal is full of water and air: light goes in, turns its colour and comes out somewhere else. So no grey in the shade and no hard line between light and dark
        float pit = 1. - ao, rich = 1. - min(c.r, min(c.g, c.b)) / max(max(c.r, max(c.g, c.b)), .01); rich *= rich * rich; // rich: a deep red stays red at the edge
        vec3 fold = c * mix(vec3(1.), inner, pit * .75), glow = pow(c, vec3(1.25)) * uGloss.z;
        vec3 wrap = smoothstep(mix(-.3 - .5 * c, -.12 - .4 * c, uShop), vec3(1.), vec3(kd)), veil = mix(fold * mix(vec3(.42, .3, .3), vec3(.4, .27, .33), uShop), vec3(1.), sun); // veil: the shadow of a petal is coloured light
        lit = fold * vec3(1., .86, .66) * mix(1.62, 2.05, uShop) * wrap * veil * mix(.4, 1., vDeep) * mix(mix(.42, .28, uShop), 1., ao) * side * mix(1., near2, .75);
        lit += glow * thin * (vec3(1., .8, .55) * 1.4 * smoothstep(-.15, .9, -kd) * (.3 + .7 * sun) + vec3(1., .84, .7) * .8 * smoothstep(-.2, 1., -bd) * vDeep) * mix(.35, 1., ao); // through the petal
        lit += c * mix(vec3(1., .84, .7) * .5, vec3(1., .88, .86) * 1.15, uShop) * max(bd, 0.) * dark;
        vec3 shut = pow(vec3(dark), vec3(1.15) - .75 * fold);                                     // light that bounces in a fold takes the colour of the petal
        lit += fold * mix(vec3(.33, .24, .19), vec3(.44, .45, .53), N.y * .5 + .5) * mix(1.15, 1.04 * side, uShop) * shut; // wood below, evening sky above
        lit += mix(.1 + .5 * c, c * .6, rich) * smoothstep(.945, .985, out_) * own * near * open * (.22 + .5 * sun * max(kd, 0.)); // the cut edge: a petal has a thickness, and it is paler there
        float skim = 1. - max(dot(N, E), 0.), f = pow(skim, 4.);
        lit += mix(mix(sqrt(c), vec3(1.), .15), c * .8, rich) * (uSkin.x + .35) * pow(skim, 2.6) * .5 * open * (.4 + .6 * sun); // velvet: the fine down catches light when seen along the petal
      #else
      vec3 shut = pow(vec3(dark), vec3(1.2) - .55 * c);                                         // light that bounces in a fold takes the colour of the petal
      #ifdef LEAF
      c *= mix(vec3(1.), vec3(.8, .92, .74), uShop); // the greens lie deep under the blooms
      #endif
      lit = c * vec3(1., .85, .64) * 1.66 * side * smoothstep(-.2, .98, kd) * mix(pass, 1., sun) * open; // pass: tissue lets some light through to its own shade
      vec3 deep = pow(c, vec3(1.45)) * uGloss.z;
      lit += deep * thin * (vec3(1., .84, .6) * .5 * max(-kd, 0.) * sun + vec3(1., .84, .66) * .6 * max(-bd, 0.) * vDeep) * mix(.3, 1., ao); // through the leaf
      lit += c * vec3(1., .84, .7) * .5 * max(bd, 0.) * dark;                                   // from behind, on the side that is turned there
      lit += c * mix(vec3(.27, .19, .14), vec3(.43, .44, .52), N.y * .5 + .5) * 1.1 * side * shut;      // cool from the sky, warm from the wood
      float f = pow(1. - max(dot(N, E), 0.), 4.);
      #endif
      lit += (uGloss.x * GLOSS * shine * (1. - .85 * bloom) * pow(max(dot(N, normalize(uKey + E)), 0.), uGloss.y) * sun * max(kd, 0.) + f * .1 * (uGloss.x * 2. + .1) * max(bd + .5, 0.)) * dark;
      #ifdef LEAF
      lit = max(lit, max(c * .26, vec3(.012, .04, .015)) * uShop); // never black, however deep in the shade
      #endif
      lit = mix(lit, pow(max(lit, 0.), vec3(1.03)) * 1.08, uShop);
      gl_FragColor = vec4(lit * uWhite, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
export const bent = () => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aBend;').replace('#include <project_vertex>', '#include <project_vertex>\n' + SLIDE + ' mvPosition.xyz += mat3(modelViewMatrix) * shift; gl_Position = projectionMatrix * mvPosition;'); }; return m; }; // the shadow of a bent stem is bent too
