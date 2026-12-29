// The flowers. Every species is one geometry, built petal by petal, drawn as instances. A flower's radius is about 1, its stem goes down from 0,0,0.
import * as THREE from './vendor/three.module.min.js';

export const rng = seed => () => { let t = seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const { sin, cos, PI, abs, pow, sqrt, exp, floor, min, max } = Math, GOLD = PI * (3 - sqrt(5));

// aP per vertex: how far along the petal, layer (0 heart, 1 outside), light that gets in (ao), a number of its own. That number is 2 for green parts, 3 for yellow, 4 for wood
class Build {
  pos = []; uv = []; ap = []; idx = []; low = []; of = []; n = 0; // of: which petal each point is on, n: how many petals there are
  grid(nu, nv, fn, kind = 0, rim = false) { // rim: the last row has three times as many points, the outline is what the eye follows
    const at = this.pos.length / 3;
    const last = rim ? 3 : 1; for (let j = 0; j <= nv; j++) for (let i = 0, m = j < nv ? nu : nu * last; i <= m; i++) {
      const u = i / m * 2 - 1, v = j / nv, [x, y, z, layer = 1, ao = 1, t = v] = fn(u, v);
      this.pos.push(x, y, z); this.uv.push(u * .5 + .5, v); this.ap.push(t, layer, ao, kind); this.of.push(this.n);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = at + j * (nu + 1) + i, b = at + (j + 1) * (nu + 1) + (rim && j === nv - 1 ? i * 3 : i); if (rim && j === nv - 1) this.idx.push(a, b + 1, b, a, a + 1, b + 1, a + 1, b + 2, b + 1, a + 1, b + 3, b + 2); else this.idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const thin = n => { const l = []; for (let i = 0; i < n; i += n > 3 ? 2 : 1) l.push(i); l.push(n); return l; }, U = thin(nu), W = nv < 6 ? thin(nv) : [...Array(nv + 1).keys()]; // every second line across: enough for a shadow, and close enough to the petal not to draw stripes on it
    for (let j = 1; j < W.length; j++) for (let i = 1; i < U.length; i++) { const a = at + W[j - 1] * (nu + 1), b = at + W[j] * (nu + 1), k = W[j] === nv ? last : 1; this.low.push(a + U[i - 1], a + U[i], b + U[i - 1] * k, b + U[i - 1] * k, a + U[i], b + U[i] * k); }
  }
  add(g, m, kind = null) { // another build, moved
    const at = this.pos.length / 3, v = new THREE.Vector3();
    for (let i = 0; i < g.pos.length; i += 3) { v.set(g.pos[i], g.pos[i + 1], g.pos[i + 2]).applyMatrix4(m); this.pos.push(v.x, v.y, v.z); }
    this.uv.push(...g.uv); g.ap.forEach((x, i) => this.ap.push(i % 4 === 3 && kind !== null && x < 2 ? kind : x)); g.idx.forEach(i => this.idx.push(i + at)); g.low.forEach(i => this.low.push(i + at)); g.of.forEach(i => this.of.push(i + this.n)); this.n += g.n;
  }
  // The shade in the folds: how deep a point lies under the outermost petals in its own direction from the point c. k: how fast it gets dark
  fold(k, c = -.35, n = 26) {
    const top = new Float32Array(n * n * 2), wide = new Float32Array(n * n * 2), P = this.pos, N = P.length / 3, at = i => { const x = P[i * 3], y = P[i * 3 + 1] - c, z = P[i * 3 + 2], r = Math.hypot(x, y, z) || 1e-3; return [r, floor((Math.atan2(z, x) / PI + 1) * .4999 * 2 * n), min(n - 1, floor(Math.acos(clamp(y / r, -1, 1)) / PI * n))]; };
    for (let i = 0; i < N; i++) { const [r, a, b] = at(i), q = b * 2 * n + a; if (r > top[q]) top[q] = r; }
    for (let b = 0; b < n; b++) for (let a = 0; a < 2 * n; a++) { let m = 0; const w = b < 3 ? 5 : 2; for (let j = max(0, b - 1); j <= min(n - 1, b + 1); j++) for (let i = -w; i <= w; i++) m += top[j * 2 * n + (a + i + 2 * n) % (2 * n)] || top[b * 2 * n + a]; wide[b * 2 * n + a] = m / ((min(n - 1, b + 1) - max(0, b - 1) + 1) * (2 * w + 1)); }
    for (let i = 0; i < N; i++) { const [r, a, b] = at(i); this.ap[i * 4 + 2] *= exp(-k * max(0, wide[b * 2 * n + a] - r - .02)); }
    return this;
  }
  // The light that gets to a petal from the whole sky, on each of its two sides: seen from 22 directions, how deep a point lies behind whatever stands in front of it. A petal lets light through, so a little depth takes a little light
  soak(soft = .1, n = 44, dim = 1) {
    const P = this.pos, N = P.length / 3, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(this.idx); g.computeVertexNormals(); const O = g.attributes.normal.array, L = this.low, S = [], K = 22;
    for (let i = 0; i < L.length; i += 3) { const a = L[i] * 3, b = L[i + 1] * 3, c = L[i + 2] * 3; for (const [u, v] of [[1, 0], [.5, .5], [0, .5], [.33, .33]]) S.push(P[a] * u + P[b] * v + P[c] * (1 - u - v), P[a + 1] * u + P[b + 1] * v + P[c + 1] * (1 - u - v), P[a + 2] * u + P[b + 2] * v + P[c + 2] * (1 - u - v)); }
    const A = new Float32Array(N), B = new Float32Array(N), wa = new Float32Array(N), wb = new Float32Array(N), top = new Float32Array(n * n), R = 1.35, k = n / 2 / R;
    for (let d = 0; d < K; d++) {
      const y = 1 - (d + .5) / K * 1.45, r = sqrt(1 - y * y), x = r * cos(d * GOLD), z = r * sin(d * GOLD), l = Math.hypot(x, z), ax = z / l, az = -x / l, bx = y * az, by = z * ax - x * az, bz = -y * ax, sky = .3 + .7 * max(0, y); top.fill(-9);
      for (let i = 0; i < S.length; i += 3) { const X = S[i], Y = S[i + 1] - .35, Z = S[i + 2], q = floor((X * bx + Y * by + Z * bz + R) * k) * n + floor((X * ax + Z * az + R) * k), h = X * x + Y * y + Z * z; if (q >= 0 && q < n * n && h > top[q]) top[q] = h; }
      for (let i = 0; i < N; i++) { const j = i * 3, X = P[j], Y = P[j + 1] - .35, Z = P[j + 2], u = clamp((X * ax + Z * az + R) * k - .5, 0, n - 1.01), v = clamp((X * bx + Y * by + Z * bz + R) * k - .5, 0, n - 1.01), a = floor(u), b = floor(v), h = X * x + Y * y + Z * z + .025, f = u - a, e = v - b, q = b * n + a;
        const see = (1 - e) * ((1 - f) * exp(min(0, h - top[q]) / soft) + f * exp(min(0, h - top[q + 1]) / soft)) + e * ((1 - f) * exp(min(0, h - top[q + n]) / soft) + f * exp(min(0, h - top[q + n + 1]) / soft)), w = O[j] * x + O[j + 1] * y + O[j + 2] * z;
        if (w > 0) { A[i] += see * w * sky; wa[i] += w; } else { B[i] -= see * w * sky; wb[i] -= w; } }
    }
    this.back = []; for (let i = 0; i < N; i++) { this.ap[i * 4 + 2] = dim * A[i] / max(wa[i], .5); this.back.push(dim * B[i] / max(wb[i], .5)); }
    return this;
  }
  // No bloom is a turned disc: the axis bends, the outline is a little oval and has a few flat sides, one side stands higher
  warp(R, k = 1) {
    const P = this.pos, a = R() * 6.3, b = R() * 6.3, c = R() * 6.3, lean = .1 * k, oval = .05 * k;
    for (let i = 0; i < P.length; i += 3) { const y = max(0, P[i + 1]), t = Math.atan2(P[i + 2], P[i]), r = Math.hypot(P[i], P[i + 2]), q = r * (1 + oval * cos(2 * t + a) + .035 * k * cos(3 * t + b)); P[i] = cos(t) * q + cos(c) * lean * y * y; P[i + 2] = sin(t) * q + sin(c) * lean * y * y; P[i + 1] += .11 * k * r * cos(t - c + 2) * y; }
    return this;
  }
  // as wide as the room the bouquets were planned with
  fit(wide) { const P = this.pos, l = []; for (let i = 0; i < P.length; i += 3) l.push(Math.hypot(P[i], P[i + 2])); l.sort((a, b) => a - b); const k = wide / l[floor((l.length - 1) * .995)]; for (let i = 0; i < P.length; i += 3) { P[i] *= k; P[i + 2] *= k; } return this; }
  widths() { // how wide the petal is that a point is on, at its widest: the ripple of the edge goes by it, see vWave in flesh()
    const P = this.pos, W = new Float32Array(this.n + 1); let row = 0; for (let i = 1; i < this.of.length; i++) { const same = this.of[i] === this.of[i - 1] && this.uv[i * 2 + 1] === this.uv[i * 2 - 1], j = i * 3; row = same ? row + Math.hypot(P[j] - P[j - 3], P[j + 1] - P[j - 2], P[j + 2] - P[j - 1]) : 0; W[this.of[i]] = max(W[this.of[i]], row); }
    return Float32Array.from(this.of, k => W[k]);
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aP', new THREE.Float32BufferAttribute(this.ap, 4)); if (this.back) { while (this.back.length < this.pos.length / 3) this.back.push(.2); g.setAttribute('aBack', new THREE.Float32BufferAttribute(this.back, 1)); }
    g.setAttribute('aWide', new THREE.Float32BufferAttribute(this.widths(), 1));
    g.setIndex(this.idx); g.computeVertexNormals(); g.setIndex(this.idx.concat(this.low)); g.setDrawRange(0, this.idx.length); g.userData = { full: this.idx.length, low: this.low.length }; return g;
  }
}

const bez = (p, t) => { const s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t; return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]]; };

// One petal. path: four points (distance from the axis, height) of its middle line. wide: half width at v. round: how much of the top is an arc with full shoulders (0 straight, 1 all of it). notch, point: a dip or a tip in the middle.
// arc: how full the shoulders of that arc are (2 is a half circle), edge: how far down the sides it comes (1: to the foot, no corner left). lip: the rim folds back, so a petal has an edge and not a cut; roll: the whole top leans back in a soft arc. Both die away towards the sides: a side that turned outward would stand up as a spike.
// hug: radius it is bent around (default: the axis, so it wraps the flower; snug below 1 tucks the sides under the neighbours).
// wave: [size, how many, start], a ruffle that dies away towards the foot. spiral: one edge lies under the next petal. skew: one shoulder stands higher. saw: teeth, each a little different
function petal(b, o) {
  const { th, path, wide, round = .2, notch = 0, point = 0, hug, high, roll = 0, lip = 0, snug = 1, wave, spiral = 0, tuck = .02, span, skew = 0, layer = 1, rnd = 0, nu = 6, nv = 7, saw, shade = 1, twist = 0, thick = 0, rim, arc = 2.6, edge = .985, keel = 0, cup = 0, notchAt = 0, notchW = .1, calm = 0, ends = 0, rimw, fold, frill } = o;
  b.grid(nu, nv, (u0, v0) => {
    const v = 1 - pow(1 - v0, o.dense || 1.4), u = saw ? u0 : ends ? Math.sign(u0) * (abs(u0) < .5 ? 1.4 * abs(u0) : pow(max(0, 1 - pow(pow(1 - pow(.7, arc), 1 / arc) * (1 - abs(u0)) * 2, arc)), 1 / arc)) : mix(u0, sin(u0 * PI / 2), .85), a = abs(u); // ends: the round end of a rim comes down in even steps, not in one long last facet // more points towards the rim
    let e = v * (1 - round * (1 - pow(1 - edge * pow(a, arc), 1 / arc)) - notch * exp(-(u - notchAt) * (u - notchAt) / notchW) - (rimw ? rimw[0] * (.5 + .32 * sin(u * rimw[1] + rimw[2]) + .18 * sin(u * rimw[3] + rimw[4])) + (rimw[5] || 0) : 0) + point * exp(-u * u / .03) * v);
    if (saw) { const i = Math.round((u0 + 1) * nu / 2); e += saw * ((i % 2 ? .5 : -.5) * (.15 + 1.7 * pow(sin(i * 12.9 + rnd * 78), 2)) + .7 * sin(u * 4 + rnd * 9)) * pow(v, 4); }
    let [r, y] = bez(path, e); const [r2, y2] = bez(path, e + .02), l = Math.hypot(r2 - r, y2 - y) || 1, nr = (y2 - y) / l, ny = -(r2 - r) / l; // the outer side of the middle line
    const w = wide(v) * u, at = high ? min(e, 1) : v /* high: a point is as far round as its height says, not its row. The rim row then keeps the width of the belly and the petal is an oval, widest in the middle; without it the top is a narrow wedge */, h = Math.max(hug ? hug(at) : r * snug + (1 - snug) * .1, .025), f = span ? u * span * mix(1, .8, at) : clamp(w / h, -2.6, 2.6); // span: a petal that wraps the same angle all the way up
    const in_ = 1 - pow(a, 4); let out = (roll * pow(v, 4) + lip * pow(v, 5)) * in_ + spiral * u * (o.even ? min(1, r / (3 * abs(spiral) + 1e-6)) : 1) - tuck * pow(a, 6) * v;
    if (wave) out += wave[0] * pow(v, 2.2) * (1 - .6 * pow(a, 3)) * (sin(u * wave[1] + wave[2]) + .55 * sin(u * wave[1] * 2.3 + wave[2] * 3 + v * 4) + .3 * a * sin(u * wave[1] * 4.1 + wave[2] * 7)) * .7;
    if (cup) out -= cup * a * a * sin(min(v, 1) * PI * .8); // a petal that lies open is a shallow spoon, not a strap
    if (keel) out += keel * exp(-u * u / .05) * smooth(0, .25, v) * (1 - .6 * v * v); // the ridge down the middle of a tulip petal
    if (v0 === 1 && !saw) out += thick * in_; // the last row folds over: the rim is as thick as a petal is
    if (fold) out += fold[0] * exp(-(u - fold[1]) * (u - fold[1]) / .02) * pow(v, 4); // a bit of the rim folded back
    if (frill) out += frill[0] * pow(v, 6) * (1 - a * a) * (sin(u * frill[1] + frill[2]) + .6 * sin(u * frill[1] * 1.73 + frill[2] * 2.1) + .5 * sin(u * frill[1] * .41 + frill[2] * 3.3)); // a ruffle of the rim alone: small waves that are gone a little way down
    if (o.ruffle) { const [A, K, p, pw, own] = o.ruffle, q = (th + f) * K; out += A * pow(v, pw) * (sin(q + p) + (o.ruffle[5] ?? .35) * sin(q * 2.17 + p * 1.3) + own * sin(u * K * (span || 1) * 1.37 + rnd * 40)); } // ruffle: the thin rim waves in and out. Read off the place round the flower, so petals that lie on each other wave together; own: the part each petal has to itself
    if (calm) out *= 1 - calm * a * a; // calm: the shoulders lie still. They are under the next petal, and a wave there would come through it
    r += nr * out; y += ny * out + skew * u * v - .9 * roll * pow(v, 9); // a rolled rim turns down again
    const r0 = o.even ? r - nr * out : r, k0 = o.even ? max(.2, 1 + nr * out / max(.02, Math.hypot(r0 - h + h * cos(f), h * sin(f)))) : 1, rr = (r0 - h + h * cos(f)) * k0, s = h * sin(f) * k0, t = th + twist * (o.even ? min(e, 1) : v); /* even: turned by its height, not by its row: the petals of one ring stay copies of each other and do not cut through */
    return [cos(t) * rr - sin(t) * s, y, sin(t) * rr + cos(t) * s, layer, shade * mix(.45, 1, smooth(0, .6, v)), v];
  }, rnd * .98, rim); b.n++;
}
const ball = (b, x, y, z, r, kind, squash = 1, n = 8) => b.grid(n, n >> 1, (u, v) => [x + r * sin(v * PI) * cos(u * PI), y + r * squash * cos(v * PI), z - r * sin(v * PI) * sin(u * PI), 1, .8], kind);
const calyx = (b, y, r, n = 5) => { // a green cup that holds the petals, and sepals that lie along them and turn down
  b.grid(12, 6, (u, v) => { const t = mix(.12, .62, v) * PI, k = r * sin(t) * mix(.8, 1.25, v); return [k * cos(u * PI), y - r * 1.1 * cos(t) - r * .35, -k * sin(u * PI), 1, .9]; }, 2);
  for (let i = 0; i < n; i++) petal(b, { th: i / n * 2 * PI + .3 * sin(i * 5), path: [[r * .9, y - r * .5], [r * 1.8, y - r * .3], [r * 2.6, y - r * .1], [r * 3.2, y - r * (.9 + .5 * sin(i * 3))]], wide: v => r * .62 * pow(1 - v, .7) * mix(.7, 1, smooth(0, .3, v)), hug: () => r * 1.2, rnd: 2.05, nu: 4, nv: 7 }); };

// One full, folded heart: petals bent into loops, each loop in the next, three to five such bundles side by side. That is what a peony-shaped rose shows when it is open, not rings
function heart(b, R, Q, wide, top, dip) {
  const t0 = R() * 6.3; for (let q = 0; q < Q; q++) {
    const th = t0 + (q + (R() - .5) * .22) / Q * 2 * PI, size = wide * (.82 + .32 * R()), n = 6 + floor(R() * 2.4), up = (R() - .5) * .14, turn = (R() - .5) * .24;
    for (let i = 0; i < n; i++) { const g = (i + .6) / n, r = size * pow(g, .85), h = r * sin(PI / Q) * (.8 + .2 * R()), y = top - dip * (1 - g) + up + (R() - .5) * .05;
      petal(b, { th: th + turn * (1 - g) + (R() - .5) * .09, layer: .42 * g, rnd: R(), nu: 16, nv: 8, thick: .008, hug: v => h * mix(.45, 1, smooth(0, .6, v)), tuck: .03, round: .46 + .2 * R(), notch: R() < .5 ? .12 * R() : 0, skew: (R() - .5) * .16,
        path: [[.02, -.02], [r * .75, .06], [r * 1.12, y * .62], [r * (1 + .12 * R()), y]], wide: v => h * 1.95 * mix(.55, 1, smooth(0, .6, v)), lip: .02 + .05 * R(), wave: [.03 + .045 * R(), 2.6 + R() * 2.8, R() * 6] }); }
  }
}
// A garden rose (O'Hara, spray roses). Three of them: wide open with a quartered heart; a deep cup, still half shut; a loose one, its heart to one side and the outer petals folded back
function garden(R, k = 0, open = 1) {
  const b = new Build(), j = () => R() - .5, [Q, hw, ht, dip, mids, guards, cup] = [[4, .6, .9, .3, 24, 9, 0], [3, .46, .8, .2, 25, 8, 1], [5, .52, .92, .24, 20, 10, .3]][k];
  heart(b, R, Q, hw, ht, dip);
  for (let i = 0; i < mids; i++) { // the petals that hold the heart: they lean in, each its own way, in twos and threes and not in rings
    const f = i / (mids - 1), r = hw * .98 + (.8 - hw) * pow(f, .9) + j() * .06, top = ht + .1 + cup * .16 - .16 * f + j() * .17, lean = mix(.9 - .2 * cup, .97 - .08 * cup, f) + j() * .1;
    petal(b, { th: i * GOLD + j() * .9, layer: .42 + .3 * f, rnd: R(), nu: 20, nv: 9, thick: .01, spiral: .03 * j() + .015, skew: j() * .16, snug: .95, tuck: .04, round: .38 + .3 * R(), notch: R() < .5 ? .09 * R() : 0,
      path: [[.06, -.05], [r + .16, -.1], [r + .12, top * .7], [r * lean, top]], wide: v => mix(.42, .62, f) * (.75 + .5 * R0(i)) * mix(.3, 1, smooth(0, .6, v)), lip: .015 + .05 * R(), roll: (R() - .35) * .1, wave: [.025 + .05 * R(), 2 + R() * 3, R() * 6] });
  }
  for (let i = 0; i < guards; i++) { // the broad outer petals: some still hold the cup, some have folded back
    const f = i / (guards - 1), back = clamp(open * (.25 + .75 * f) * (.55 + .8 * R()) * (1 - cup * .75)), r = .7 + .1 * f, top = .92 + .1 * cup - .42 * back + j() * .08;
    petal(b, { th: i * GOLD + j() * .35, layer: .78 + .22 * f, rnd: R(), nu: 26, nv: 12, thick: .012, skew: j() * .14, snug: mix(.94, .8, back), tuck: .06, round: .5 + .22 * R(), notch: R() < .55 ? .08 * R() : 0, point: R() < .3 ? .05 : 0,
      path: [[.08, -.06], [r + .14, -.2], [r + .16, top * .72], [r * (1 - .14 * cup) + .3 * back, top]], wide: v => (.66 + .12 * R0(i + 40)) * mix(.3, 1, smooth(0, .62, v)), roll: .02 + .22 * back * R(), lip: .02 + .07 * R(), wave: [.04 + .06 * R(), 1.6 + R() * 2.6, R() * 6] });
  }
  b.warp(R, 1).fit(cup ? .93 : .985).soak(); calyx(b, -.08, .12); return b.done();
}
const R0 = i => { const x = sin(i * 91.7 + 4.1) * 4375.85; return x - floor(x); };
// A florist's rose: a high scroll wound of a few broad petals, the outer ones roll back at the edge into a point. A bud that has just opened, a half open one, a full one
function rose(R, k = 1) {
  const b = new Build(), N = [25, 30, 35][k], j = () => R() - .5, wideOpen = [.3, .72, 1][k];
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), late = smooth(.45, 1, f), open = wideOpen * late * (.7 + .6 * R()), r = .03 + mix(.44, .42, wideOpen) * pow(f, .74) + j() * .03 * f, top = 1.06 - .05 * f + j() * .06 - .24 * open;
    petal(b, { th: i * GOLD + j() * .3, layer: f, rnd: R(), nu: f < .3 ? 18 : 28, nv: f < .3 ? 8 : 13, thick: .012, spiral: mix(.05, .02, f), skew: mix(.1, .05, f) + j() * .08, snug: mix(1, .84, open), tuck: mix(.0, .06, f), round: mix(.3, .62, f) + j() * .1, point: late * .1 * R(),
      path: [[.02 + .05 * f, -.04], [r + .12 + .24 * f, -.2 * f - .04], [r + .06 + .26 * late, top * mix(.74, .86, late)], [r * .82 + .42 * open + .1 * late, top]],
      wide: v => mix(.2, .92, pow(f, .55)) * mix(mix(.34, .72, late), 1, smooth(0, .58, v)), roll: .01 + .26 * open * R(), lip: .01 + .09 * late * R(), wave: [.006 + .035 * late * R(), 1.5 + R() * 2, R() * 6] });
  }
  b.warp(R, .8).fit([.86, .97, .99][k]).soak(); calyx(b, -.08, .12); return b.done();
}
// Ranunculus: a low ball of thin shells, one inside the other like the skins of an onion. Every petal lies on a shell of its own (shell(f, a): wider and wider from the eye out, all standing on the same foot), and its rim ends lower than the rim of the petal inside it:
// from the side one sees only rim after rim, a narrow band of each, never a whole petal. Towards its foot a petal dips under its shell (dive), most at the top, where the cups stand open and one looks into them from above; below the widest place the rims turn out and down.
// No petal goes through another: an inner one is on a smaller shell and dips deeper (tools: cross.mjs counts it). Only the band under the rim is built, the rest would never be seen. No tongues under the ball: at most one outer petal has let go a little. Three petals in each build are out of line (one rim higher, one lower, one nicked). Three of them: open, half closed, wide open
function ranunculus(R, k = 0, bare, lite = 0) { // lite: phones, sixty petals with fewer points, and a bake of their own (img/bloom/lit/ranunculus-Nm)
  const b = new Build(), N = lite ? 48 : 64, FI = .75, AM = 72 * PI / 180, OUT = [[.55, .71, .83], [.6, .78, .9], [.5, .67, .87]][k].map(x => Math.round(x * (N - 1))), j = () => R() - .5, O = [.62, .28, 1][k], Hs = [1, 1.1, .9][k], A0 = 28 * PI / 180, A1 = [90, 86, 94][k] * PI / 180, hh = (i, n) => { const x = sin(i * 12.9898 + n * 78.233 + k * 37.7) * 43758.5453; return x - floor(x); }, y0 = -.1, sq = (x, p = .82) => Math.sign(x) * pow(abs(x), p);
  const shell = (f, a) => [(.1 + .85 * mix(1 - pow(1 - f, 1.7), f, .5)) * sq(sin(a), .74), y0 + .5 + Hs * (cos(a) > 0 ? 0.6 * mix(.8, 1, smooth(0, .3, f)) * sq(cos(a), .72) : 0.68 * mix(.25, 1, f) * sq(cos(a), .95))], yc = shell(0, A0)[1]; // above the widest place the inner shells are lower (a pit in the middle), below it they are shallower: a bowl in a bowl
  for (let i = 0; i < N; i++) {
    const q = i / (N - 1), f = q, o = smooth(FI - .08, FI + .08, f), bud = 1 - smooth(.05, .16, f), odd = f > .25 && R() < .14 ? 1 : 0, out = OUT.indexOf(i), up = out === 0 ? -1 : out === 1 ? 1 : 0, nick = out === 2 ? 1 : 0, nt = f > .45 && hh(i, 13) < .25, th = i * GOLD + j() * (.2 + .3 * smooth(.3, 1, f)); // one petal in seven is bent or nicked
    const a_ = (f < FI ? mix(A0, AM, pow(f / FI, .8)) : mix(AM, A1, (f - FI) / (1 - FI))) + .5 * j() * (A1 - A0) / N * (1 - bud) + o * j() * 8 * PI / 180 + up * 5 * PI / 180, tier = i >= N - 5 ? 2 : i >= N - 10 ? 1 : 0, g = tier > 0, m_ = (i - N + 10) % 5, a = g ? (tier > 1 ? 88 : 76) * PI / 180 : a_, band = tier > 1 ? 176 * PI / 180 - a : tier ? 70 * PI / 180 : min(mix(mix(62, 36, smooth(0, .8, f)), 64, o) * PI / 180, 172 * PI / 180 - a, 2.4 * shell(f, a)[0] / Hs), dive = g ? 0 : mix(mix(27, 20, smooth(.22, .6, f)), 3, smooth(.6, 1, f)) * PI / 180, cd = cos(dive), sd = sin(dive), og = t => tier > 1 ? .045 + .011 * m_ + (.04 + .006 * m_) * t * t : tier ? .008 * m_ + (.6 * .04 + .006 * m_) * t * t : 0; // round 22: the last ten are cup petals in two rows, built the way they grow: the outer five from the stem up round the underside, rims on top, and both rows stand off the ball towards their rims, so from above one looks at their inner faces
    const at = t => shell(f, a + band * (1 - t)), P0 = at(0), P3 = at(1), len = Math.hypot(P3[0] - P0[0], P3[1] - P0[1]) * 1.03, dir = t => { const p = at(t - .01), n = at(t + .01), l = Math.hypot(n[0] - p[0], n[1] - p[1]) / len; return [(n[0] - p[0]) / l, (n[1] - p[1]) / l]; }, d0 = dir(.01), d3 = dir(.99), M = at(.5), ex = d0[0] - d3[0], ey = d0[1] - d3[1], kq = i >= N - 10 ? ((M[0] - (P0[0] + P3[0]) / 2) * ex + (M[1] - (P0[1] + P3[1]) / 2) * ey) / (.375 * (ex * ex + ey * ey)) : 1 / 3; /* a cup petal is long: its handles are as long as it takes to pass through the middle of its arc */ // handles by the way it goes, not by how fast the angle runs: that is endless at the widest place
    const path = [P0, [P0[0] + d0[0] * kq, P0[1] + d0[1] * kq], [P3[0] - d3[0] * kq, P3[1] - d3[1] * kq], P3].map(([r, y]) => { const x = r - P3[0], z = y - P3[1]; return [max(.02, P3[0] + x * cd + z * sd), P3[1] - x * sd + z * cd]; }).map((p, n) => { const an = a + band * (1 - n / 3), o_ = og(n / 3); return [p[0] + o_ * sin(an), p[1] + o_ * cos(an)]; }); // the band, turned about its rim so the foot goes in
    petal(b, { th, layer: q, rnd: R(), nu: lite ? (o > .5 ? 10 : 8) : f < .3 ? 12 : o > .5 ? 20 : 16, nv: tier > 1 ? (lite ? 6 : 9) : tier ? (lite ? 4 : 6) : lite ? 4 : 5, ends: 1, rimw: [smooth(.2, .5, f) * (.05 + .06 * hh(i, 2)) * (tier > 1 ? .5 : 1) * 1.3, 2.5 + 4 * hh(i, 3), 6.3 * hh(i, 7), 7 + 5 * hh(i, 8), 6.3 * hh(i, 9), g ? .1 * hh(i, 1) : 0], fold: f > .5 && hh(i, 10) < .22 ? [.025 + .02 * hh(i, 11), 1.2 * hh(i, 12) - .6] : 0, rim: true, arc: mix(mix(3.2, 3.2 + 1 * R(), smooth(.14, .3, f)), 2.2 + .7 * R(), o), edge: mix(.97, 1, smooth(.14, .3, f)), path, wide: () => 1, span: mix(mix(mix(78, 54 + 10 * R(), smooth(.15, .6, f)), 88 + 26 * R() + (tier > 1 ? 22 : tier ? 8 : 0), o), 120, bud) * PI / 180, round: mix(.78 + .2 * R(), 1 + 0 * R(), smooth(.14, .3, f)),
      notch: nick ? .16 : nt ? .06 + .07 * hh(i, 4) : odd ? (.03 + .04 * R()) * smooth(.4, .8, f) : 0, notchAt: sin(i * 7.3) * (nick ? .2 : .45), notchW: nick ? .012 : nt ? .005 + .008 * hh(i, 5) : .09, lip: .006 + .018 * f * R() + .02 * odd * R() + (up < 0 ? .03 : 0) + 0.014 * o * R(), spiral: g ? 0 : .004, tuck: g ? 0 : .008, calm: 1, skew: j() * 0, wave: [(0.8 + (g ? .8 : 0)) * (.003 + .007 * f * (.4 + R()) + .006 * odd), 1.4 + 2 * R(), R() * 6] });
  }
  for (let n = 0, L = [2, 1, 3][k], t0 = R() * 6.3; n < L; n++) { // a few outer petals have let go a little: they still lie on the ball, their rims hang a hand away and stand at their own heights
    const a = (94 + 8 * R()) * PI / 180, band = 30 * PI / 180, hang = ([9, 4, 14][k] + 6 * j()) * PI / 180, at = t => shell(1, a + band * (1 - t)), F = at(0), ch = 1, sh = 0 * hang, off = an => { const t = clamp(1 - (an - 92 * PI / 180) / (84 * PI / 180), 0, 1); return .1 + .014 * n + (.04 + .006 * (5 + n)) * t * t; } /* round 22: a loose one is one more cup petal outside the outer row, only its upper part */;
    const path = [0, 1 / 3, 2 / 3, 1].map(t => { const an = a + band * (1 - t), [r, y] = at(t), x = r - F[0], z = y - F[1]; return [F[0] + x * ch - z * sh + off(an) * sin(an), F[1] + x * sh + z * ch + off(an) * cos(an)]; }); // turned about its foot, outwards, and a little off the shell all along
    petal(b, { th: t0 + n * 6.283 / L + .5 * j(), layer: 1, rnd: R(), nu: lite ? 10 : 20, nv: lite ? 4 : 5, ends: 1, rimw: [.06, 3 + 3 * hh(n, 30), 6.3 * hh(n, 31), 8 + 4 * hh(n, 32), 6.3 * hh(n, 33)], rim: true, arc: 3, edge: 1, path, wide: () => 1, span: (L > 2 ? 54 + 12 * R() : 70 + 22 * R()) * PI / 180, round: 1, lip: .03, calm: .6, skew: j() * .04, wave: [.012 + .01 * R(), 1.6 + 2 * R(), R() * 6] });
  }
  b.grid(10, 5, (u, v) => [.048 * sin(v * PI) * cos(u * PI), yc - .065 + .035 * cos(v * PI), -.048 * sin(v * PI) * sin(u * PI), 1, .05], 2.3); b.grid(10, 3, (u, v) => [.17 * v * cos(u * PI), yc - .085 - .05 * v * v, -.17 * v * sin(u * PI), 1, .05], 2.3); /* the heart: a tight green bud, not a hole */
  for (let m = 0; m < 7; m++) { const t0 = m * GOLD, r0 = .056 - .004 * m, h = .04 + .004 * m, lean = .55 + .05 * m; /* round 21: the bud stays under the rims round it from every side */ b.grid(4, 3, (u, v) => { const t = t0 + u * 1.05 * (1 - .35 * v), r = r0 * (1 - lean * v * v) + .004 * u * u; return [r * cos(t), yc - .08 + h * v - .012 * u * u * v, -r * sin(t), 1, .05]; }, 2.3); } // bud leaves: small scales that lean in over it, each a little higher
  { const yb = shell(1, PI)[1]; b.grid(12, 6, (u, v) => { const t = mix(.12, .62, v) * PI, r = .1, kk = r * sin(t) * mix(.8, 1.25, v); return [kk * cos(u * PI), yb + .03 - r * 1.1 * cos(t) - r * .35, -kk * sin(u * PI), 1, .9]; }, 2); // round 22: a real calyx, a small cup at the stem and five sepals that lie on the guard petals
    for (let m = 0; m < 5; m++) { const tip = (150 + 6 * hh(m, 20)) * PI / 180, S = [0, 1 / 3, 2 / 3, 1].map(t => mix(178 * PI / 180, tip, t)); petal(b, { th: m / 5 * 2 * PI + .3 * sin(m * 5 + k), path: S.map((an, n) => { const [r, y] = shell(1, an), o_ = .105 + .004 * n * n; /* outside the outermost cup petal (.089) */ return [r + o_ * sin(an), y + o_ * cos(an)]; }), wide: v => .17 * pow(1 - v, .6) * mix(.5, 1, smooth(0, .3, v)), rnd: 2.05, nu: 4, nv: 7 }); } }
  b.warp(R, 1.1).fit([1, .88, 1.06][k]); /* the middle is never in the middle */ b.grid(12, 6, (u, v) => { const r = .5 * v; return [r * cos(u * PI), yc - .42 - .2 * v, -r * sin(u * PI), 1, .3]; }, 2.5);
  if (!bare) b.soak(.12, 44, 1.25); return b;
}
// Carnation: a full ball of ruffled fans with a toothed edge
function carnationPlan(R) {
  const b = new Build(), N = 58;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), j = () => R() - .5, a = mix(.05, 1.66, pow(f, .72)) + j() * .2, L = mix(.8, 1, f) * (1 + j() * .14), s = sin(a), c = cos(a);
    petal(b, { th: i * GOLD + j() * .6, layer: f, rnd: R(), nu: 44, nv: 6, hug: () => mix(.45, 1.6, f), shade: mix(.72, 1, f),
      path: [[.02, -.05], [.05, .3], [s * L * .55, .25 + c * L * .6], [s * L, .3 + c * L * .92 - .14 * f]],
      wide: v => mix(.07, mix(.36, .5, f), smooth(.1, 1, v)), round: .78, saw: .014, wave: [.1 + .05 * R(), 3.6 + R() * 3, R() * 6], lip: .08 * j() });
  }
  tube(b); return b;
}
const tube = b => b.grid(15, 14, (u, v) => { const r = .05 + .075 * smooth(0, .55, v) + .02 * v + .05 * pow(v, 6), y = -.62 + .9 * v + (v === 1 ? .07 * cos(u * PI * 5) : 0); return [cos(u * PI) * r, y, sin(-u * PI) * r, 1, .95]; }, 2.1); // the long green calyx: tube() in flower.py is the same one
const carnation = (R, k, bare) => bare ? carnationPlan(R) : carnationPlan(R).soak(.12, 44, .66);
// Chrysanthemum: rings of narrow petals, the inner ones still curled over the heart
function mumPlan(R) { // the chrysanthemum the ready bouquets were planned with: only its outline is still used
  const b = new Build(), N = 170;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), j = () => R() - .5, a = mix(.05, 1.85, pow(f, .62)) + j() * .1, L = mix(.66, 1, pow(f, .7)) * (1 + j() * .16), s = sin(a), c = cos(a), k = mix(-.75, -.15, f), s2 = sin(a + k), c2 = cos(a + k);
    petal(b, { th: i * GOLD + j() * .1, layer: f, rnd: R(), nu: 6, nv: 5, hug: () => .09, shade: mix(.55, 1, smooth(0, .7, f)),
      path: [[.03, .05], [s * L * .45, .1 + c * L * .5], [s * L * .85, .16 + c * L * .92], [s * L * .8 + s2 * L * .24, .16 + c * L * .86 + c2 * L * .28]],
      wide: v => .1 * sqrt(clamp(sin(pow(v, .8) * PI * .86) + .12)) * mix(.7, 1, f), round: .07 + .05 * R(), notch: .025 * R(), skew: j() * .1 });
  }
  calyx(b, .02, .12, 7); return b.pos;
}
// One petal of a chrysanthemum: a strip rolled along its length. It leaves the flower at r, y; lean(v) is its angle from the axis (0 up, PI/2 flat out), so it bends as lean changes.
// half: half its width, measured round the roll. roll(v): how far each side is rolled in (PI a closed tube, .5 a shallow channel). foot: width at the foot. belly: where it is widest. point: .5 a round end, .9 a pointed one.
// scoop: 1 cuts the tube off along a slant (it unrolls as it gets narrower, so the radius stays and the mouth is one smooth loop), 0 is the end of a flat petal. close: 1 shuts the end of a tube to a round dome, 0 leaves a slanting mouth. knee: how many of the rows lie below the widest place, the rest draw the tip. groove: two furrows along it. sway: bends to one side. turn: twists. curl: one side rolls in more than the other
function strap(b, o) {
  const { th, r, y, L, lean, half, roll, foot = .5, belly = .6, point = .6, groove = 0, sway = 0, turn = 0, curl = 0, wave = 0, close = 0, scoop = 0, layer = 1, rnd = 0, nu = 6, nv = 8, knee = .5 } = o, K = 30, C = [[r, y]];
  for (let i = 0; i < K; i++) { const a = lean((i + .5) / K), [p, q] = C[i]; C.push([p + sin(a) * L / K, q + cos(a) * L / K]); }
  b.grid(nu, nv, (u, v0) => {
    const e = max(0, (v0 - knee) / (1 - knee)) * .985, x = mix(sin(e * PI / 2), (1 - cos(e * PI)) / 2, scoop), v = v0 < knee ? belly * v0 / knee : belly + (1 - belly) * x, i = min(K - 1, floor(v * K)), k = v * K - i, [p, q] = [mix(C[i][0], C[i + 1][0], k), mix(C[i][1], C[i + 1][1], k)], a = lean(v);
    const w = half * (v < belly ? mix(foot, 1, sin(v / belly * PI / 2)) : mix(pow(max(0, 1 - pow(x, 2.1)), point), 1 - e, scoop)), f = clamp(roll(v) * (v < belly ? 1 : mix(1, w / half, scoop)) * (1 + curl * u * v), .02, 3.13), R = w / f, dome = close * smooth(belly, belly + .02, v) * max(0, half / f - R);
    let s = R * sin(u * f), n = R * (1 - cos(u * f)) + dome + groove * w * (cos(u * PI * 2.6) - 1) * .5 * smooth(0, .3, v) + wave * w * u * sin(v * 5 + rnd * 40) * v;
    const q2 = turn * v * v, S = s * cos(q2) - n * sin(q2) + sway * v * v * L; n = s * sin(q2) + n * cos(q2);
    const rr = p - cos(a) * n, h = q + sin(a) * n; return [cos(th) * rr - sin(th) * S, h, sin(th) * rr + cos(th) * S, layer, 1, v];
  }, rnd * .98); b.n++;
}
// Open decorative chrysanthemum: long channelled petals outside, a wide ring that is still half rolled, and a dish of small closed ones in spirals that lie over each other towards the middle
function mumOpen(R, k = 0, bare, lite) {
  const b = new Build(), disc = 236, N = 380, j = () => R() - .5, side = R() * 6.3, shy = R(); // shy: how far this one has opened
  for (let i = 0; i < N; i++) {
    const q = sqrt((i + .5) / disc), g = clamp((i - disc) / (N - disc)), o = smooth(disc - 40, disc + 84, i), out = smooth(.34, .86, o), th = i * GOLD + j() * mix(.07, .2, o), wild = o > .9 && R() < .22 ? 1 : 0, rnd = R(), slim = R() ** 1.6, stub = o > .8 && R() < .07 ? .6 : 1; // stub: a petal that stayed short
    const L = mix(.115 + .06 * q + .125 * q * q, mix(.29, .78, pow(g, .95)), o) * (1 + j() * mix(.16, .36, o)) * stub, up = mix(.1 + .25 * q, mix(.35, 1.5, pow(g, .85)), o) + j() * mix(.14, .22, o), tip = mix(-.95 - 1.1 * q, mix(-1.1, .3 + (.5 - shy) * .5, pow(g, .6)), o) + j() * mix(.3, .6, o) + wild * j() * 1.4;
    strap(b, { th, r: mix(.40 * q + .06 * q ** 3, mix(.42, .3, g), o), y: mix(-.02 - .02 * q, mix(-.03, -.2, g), o) + .045 * cos(th - side), L, lean: v => up + tip * pow(v, mix(1.5, 1.8, o)), layer: i / (N - 1), rnd,
      half: mix(mix(.04, .052, q), mix(.064, .12, pow(g, .6)), o) * (1 + j() * .22), close: .3 * (1 - smooth(0, .3, o)), roll: v => mix(2.9 - .9 * smooth(.6, 1, v) * smooth(.45, 1, q), mix(1.9, .5 + 1.0 * slim, smooth(.05, .6, v)), out), foot: mix(.8, .42, o), belly: mix(.62, .6, o), point: mix(.5, .56 + .24 * R(), o),
      groove: .17 * out, sway: j() * mix(.12, .24, o) + wild * j() * .3, turn: j() * mix(.4, .7, o) + wild * j() * 1.8, curl: j() * .7 * smooth(.6, 1, o), wave: .2 * R() * smooth(.6, 1, o), nu: lite ? (o > .5 ? 6 : 4) : o > .5 ? 10 : o > .1 ? 8 : 6, nv: lite ? (o > .5 ? 6 : 4) : o > .5 ? 9 : o > .1 ? 7 : 6, knee: .45 });
  }
  return b;
}
// Ball chrysanthemum (pompon): short spoons that stand out all round, each a tube with a slanting mouth; towards the middle the mouths close, the last ones are green buds
function mumBall(R, k = 0, bare, lite) {
  const b = new Build(), N = 500, j = () => R() - .5, side = R() * 6.3; let a = .03;
  for (let i = 0; i < N; i++) {
    const gap = mix(.07, .127, smooth(.12, .7, a)) * (1 + .75 * smooth(1.15, 1.9, a)); a += gap * gap * .9 / (2 * PI * sin(max(a, .06)));
    const th = i * GOLD + j() * .12, open = smooth(.32, .66, a + j() * .14), size = smooth(.08, .7, a), rnd = R(), ab = a + j() * .06, wild = open > .9 && R() < .08 ? 1 : 0, top = (.985 - .17 * exp(-pow(a / .3, 2)) - .1 * smooth(1.5, 2.2, a)) * (1 + .02 * cos(2 * th + side)) * (1 + j() * .06), r0 = top - mix(.2, .42, size), L = (top - r0) * 1.05;
    strap(b, { th, r: sin(ab) * r0, y: cos(ab) * r0 + .1, L, layer: i / (N - 1), rnd, lean: v => ab + .16 * open - mix(.15, .95 + .5 * (rnd - .5), open) * pow(v, 2.6) + wild * .6 * v,
      close: 1 - open, scoop: open * mix(.65, .3, smooth(.5, 1.1, a)), half: mix(.086, .142, size) * (1 + j() * .16), roll: v => mix(3.13, mix(2.95, 2.3 + .45 * rnd, smooth(.4, 1, v)), open), foot: mix(.6, .5, open), belly: mix(.7, .6 + .08 * rnd, open), point: mix(.5, .38 + .12 * R(), open),
      sway: j() * .2, turn: j() * .7 + wild * j() * 1.4, curl: j() * .4 * open, wave: .1 * R() * open, nu: lite ? (a < 1.1 ? 8 : 4) : a < 1.1 ? 12 : 8, nv: lite ? 4 : open > .1 ? 6 : 5, knee: lite ? .25 : open > .1 ? 1 / 6 : .4 });
  }
  return b;
}
// What the two makers leave out (look.py has the same): a dark core, or one sees through the flower, and the green cup on the stem. Both are set on the stem and sized to the room of the old one
const lift = (b, up, k = 1) => { const P = b.pos; for (let i = 0; i < P.length; i += 3) { P[i] *= k; P[i + 1] = (P[i + 1] + up) * k; P[i + 2] *= k; } return b; };
const mum = (R, k, bare, lite = LITE) => { const b = lift(mumOpen(R, k, bare, lite).warp(R, .8).fit(1.08), .34); b.grid(12, 6, (u, v) => [.4 * sin(v * PI) * cos(u * PI), .22 + .128 * cos(v * PI), -.4 * sin(v * PI) * sin(u * PI), 1, .3], 2.5); if (!bare) b.soak(); calyx(b, .1, .13, 7); return b; };
const pom = (R, k, bare, lite = LITE) => { const b = lift(mumBall(R, k, bare, lite), .15); b.grid(14, 8, (u, v) => { const c = cos(v * PI); return [.6 * sin(v * PI) * cos(u * PI), .25 + .6 * c * (c < 0 ? .4 : 1), -.6 * sin(v * PI) * sin(u * PI), 1, .3]; }, 2.5); if (!bare) b.soak(); calyx(b, .03, .14, 7); return b; };
export const LITE = (globalThis.matchMedia ? matchMedia('(max-width: 700px)').matches : globalThis.name === 'lite') ? 1 : 0; // ponytail: phones get the lighter chrysanthemums, by screen width. The worker has no screen: its page names it 'lite'
// The closed egg the ready bouquets were planned with: only its outline is still used
function tulipWas(R) {
  const b = new Build();
  for (let i = 0; i < 6; i++) {
    const o = i % 2, j = () => R() - .5, q = (o * 3 + (i >> 1)) / 5; // every petal has its own radius: they overlap, and on one surface they would flicker through each other
    petal(b, { th: i * PI / 3 + j() * .1, layer: .8 + .2 * o, rnd: R(), nu: 30, nv: 16, thick: .02, round: .5, tuck: 0, span: 1.2, wave: [.005, 2.4, R() * 6],
      path: [[.03 + .1 * q, -.05 * q], [.76 + .22 * q, -.06 - .05 * q], [.86 + .22 * q, 1.3 + .1 * q], [.2 + .16 * q, 1.5 + .13 * q]],
      wide: () => 1 });
  }
  return b.done();
}
// Double tulip (peony tulip): six outer petals in two rings of three, the loosest; inside them rows of five, four and three, each a little taller and more shut than the row before, so the heads of the inner ones stand over the rim from the side
// and from above the cup is full: only a small gap is left over the pistil. Each petal is a tall cup with a ridge down the middle and a soft blunt point. Three of them: nearly shut, half open, open. Phones get fewer points and one row less
function tulip(R, k = 0, bare, lite = LITE) {
  const b = new Build(), j = () => R() - .5, open = [.2, .42, .62][k] + j() * .08, loose = floor(R() * 6), nick = floor(R() * 10), nu = lite ? 16 : 24, nv = lite ? 9 : 13;
  for (let i = 0; i < 6; i++) {
    const o = i % 2, g = clamp(open + (i === loose ? .25 : 0) + j() * .14), tall = (o ? 1.36 : 1.48) * (1 + j() * .1), gap = o * .07 + (i >> 1) * .012; // every petal has its own radius: on one surface they would flicker through each other
    const path = [[.03 + gap, 0], [.64 + gap + .06 * g, -.1], [.66 + gap + .28 * g, tall * .8], [.2 + gap + .64 * g, tall]];
    petal(b, { th: i * PI / 3 + j() * .14, layer: .8 + .2 * o, rnd: R(), nu, nv, thick: .012, round: .5 + .05 * o + .08 * j(), point: .05 * (1 - g) + .1 * g, arc: 2.2 + .5 * g, high: 1, edge: .999, tuck: .05 * (1 - g) - .03 * j(), lip: .1 * g + .04 * j() + (i === loose ? .06 : 0), notch: i === nick ? .045 : 0, keel: .03, twist: j() * .17, skew: j() * .13, span: (o ? 1.2 : 1.06) * (1 - .05 * g) * (1 + .08 * j()), wave: [.012 + .014 * R(), 2.4, R() * 6],
      path, hug: v => max(.06, bez(path, v)[0] * mix(.92, .8 + .1 * o, v)), wide: () => 1 });
  }
  for (const [n, s, h, shut, span, layer] of lite ? [[4, .74, 1.5, .5, 1.2, .6], [3, .42, 1.56, .12, 1.4, .45]] : [[3, .8, 1.5, .6, 1.5, .64], [3, .57, 1.58, .32, 1.5, .52], [3, .33, 1.6, .08, 1.45, .4]]) { // the rows inside: n petals, s of the outer width, h tall, shut: how much of the outer row's opening they keep. Threes, each row in the gaps of the one before: with five, four and three at any angle it was a peony from above
    const t0 = (layer > .6 ? PI / 6 : layer > .5 ? PI / 2 : PI / 6 + PI / 3) + j() * .2; for (let i = 0; i < n; i++) {
      const g = clamp(open * shut + j() * .12 * shut), tall = h * (1 + j() * .09), gap = (i % 2) * .05 * s + i * .008, path = [[.03, .01], [(.62 + .05 * g) * s + gap, -.04], [(.64 + .24 * g) * s + gap, tall * .8], [.05 + (.1 + .6 * g) * s + .05 * R(), tall]];
      petal(b, { th: t0 + (i + j() * .14) / n * 2 * PI, layer: layer + .04 * (i % 2), rnd: R(), nu: lite ? 10 : 16, nv: lite ? 7 : 10, thick: .012, round: .52 + .1 * j(), point: .04 + .07 * open, arc: 2.3, high: 1, edge: .999, lip: .05 * j() - .03 * (1 - shut), notch: R() < .12 ? .05 : 0, keel: .03, twist: j() * .26, skew: j() * .16, span: span * (1 + .16 * j()), wave: [.018 + .02 * R(), 2.8, R() * 6], path, hug: v => max(.05, bez(path, v)[0] * .86), wide: () => 1 });
    }
  }
  ball(b, 0, .3, 0, .06, 2, 4.5, 6); // the pistil: all one can still see in the gap
  return bare ? b : b.soak(.4);
}
// Small flowers on their own: four round petals for hydrangea, five for delphinium
const floret = (R, n, r, cup = .16, rim) => {
  const b = new Build(), k = R(); b.k = k;
  const big = r; for (let i = 0; i < n; i++) { r = big * (.84 + .3 * R()); petal(b, { th: i / n * 2 * PI + (R() - .5) * .3, shade: .82 + .18 * R(),  layer: k, rnd: k * .7 + R() * .3, nu: 8, nv: 4, hug: () => r * 1.5, path: [[.01, 0], [r * .4, r * cup * .5], [r * .8, r * cup * (1.2 + R() * .6)], [r * 1.12, r * cup * (.3 + R())]], wide: v => r * (n === 4 ? .74 : .6) * mix(.12, 1, smooth(0, .55, v)), round: .75, wave: [r * .03, 3, R() * 6], lip: r * .08, spiral: r * .07, tuck: 0, rim }); } r = big; // each petal lies with one side over its neighbour
  ball(b, 0, r * .1, 0, r * .12, n === 4 ? 0 : 3.1, 1, rim ? 10 : 5); return b; // the outline for planning keeps its five sides, what is drawn is round
};
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), D = new THREE.Vector3();
const place = (x, y, z, dx, dy, dz, s, roll) => { D.set(dx, dy, dz).normalize(); Q.setFromUnitVectors(UP, D).multiply(new THREE.Quaternion().setFromAxisAngle(UP, roll)); return M.compose(P.set(x, y, z), Q, S.setScalar(s)); };
function hydrangea(R, k, bare, rim = bare) {
  const b = new Build(), N = 104;
  for (let i = 0; i < N; i++) {
    const y = 1 - (i + .5) / N * 1.5, r = sqrt(1 - y * y), a = i * GOLD, h = .74 + R() * .18;
    const young = R() < .16; b.add(floret(R, 4, young ? .1 + R() * .03 : .168 + R() * .062, young ? .9 : .02 + .42 * R() ** 2, rim), place(cos(a) * r * h, y * h * .82 + .12, sin(a) * r * h, cos(a) * r + (R() - .5) * .8, y + .15 + (R() - .5) * .6, sin(a) * r + (R() - .5) * .8, 1, R() * 6));
  }
  for (let i = 40; i < N; i++) { const y = 1 - (i + .5) / N * 1.5, r = sqrt(1 - y * y) * .8, a = i * GOLD; b.grid(3, 2, (u, v) => { const k = .014 * (1.6 - v), q = sin(v * PI / 2); return [cos(a) * r * q + k * cos(u * PI), mix(-.5, y * .66 + .1, v), sin(a) * r * q + k * sin(u * PI), 1, mix(.5, .9, v)]; }, 2.1); }
  if (!bare) b.soak(); ball(b, 0, .1, 0, .5, 2.1, .7, 12); return b;
}
function delphinium(R) {
  const b = new Build(), N = 40;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), a = i * GOLD, y = -1.3 + 4.3 * pow(f, .85), r = mix(.3, .05, f), s = mix(1.05, .34, pow(f, 1.4));
    if (f < .84) b.add(floret(R, 5, .3, .35), place(cos(a) * r, y, sin(a) * r, cos(a), .35 + f * .5, sin(a), s, R() * 6));
    else ball(b, cos(a) * r, y, sin(a) * r, .085 * (1.6 - f), R(), 1.4, 6);
  }
  b.soak(.12);
  ball(b, 0, 3.05, 0, .05, R(), 1.5, 6); b.grid(5, 1, (u, v) => [cos(u * PI) * .04 * (1 - .6 * v), -1.4 + v * 4.3, -sin(u * PI) * .04 * (1 - .6 * v), 1, .7], 2.1); // the last buds cover the end of the stalk
  return b.done();
}
// ---- greens
const twig = (b, pts, r, kind) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); const f = c.computeFrenetFrames(12); b.grid(5, 12, (u, v) => { const i = Math.round(v * 12), p = c.getPointAt(v), n = f.normals[i], m = f.binormals[i], k = r * (1 - v * .7); return [p.x + (n.x * cos(u * PI) + m.x * sin(u * PI)) * k, p.y + (n.y * cos(u * PI) + m.y * sin(u * PI)) * k, p.z + (n.z * cos(u * PI) + m.z * sin(u * PI)) * k, 1, .9]; }, kind); return c; };
// A leaf: a channel along the midrib, a slow wave along the edge, a tip that hangs
const leaf = (b, m, L, w, bend, k = 0) => { const g = new Build(); petal(g, { th: 0, path: [[0, 0], [L * .1, L * .35], [L * .1 + bend * .2, L * .75], [L * .1 + bend * 1.5, L * .96]], wide: v => w * pow(sin(clamp(v * .97 + .03) * PI), .75), hug: () => w * 1.15, wave: [w * .16, 3.2, k * 40], nu: 8, tuck: 0, nv: 14, rnd: k }); b.add(g, m); };
function eucalyptus(R, old) { // old: the even one the ready bouquets were planned with // round silver leaves in pairs
  const b = new Build(), c = twig(b, [[0, -.6, 0], [.05, .2, .02], [.2, .75, -.03], [.52, 1.2, 0]], .022, 4.1), n = 11;
  for (let i = 0; i < n; i++) { const f = old ? .22 + .78 * i / (n - 1) : clamp(.22 + .78 * (i + (R() - .5) * .8) / (n - 1)), p = c.getPointAt(f), a = i * 1.7, s = mix(.29, .09, f) * (old ? 1 + R() * .25 : .7 + .9 * R() ** 1.7);
    for (const k of [0, PI]) { if (!old && k && R() < .16) continue; /* a leaf has fallen */ const s0 = s; { const s = old || !k ? s0 : s0 * (.62 + .5 * R()); const g = new Build(); petal(g, { th: 0, path: [[0, 0], [s * .5, s * .1], [s * 1.3, s * .4], [s * 1.9, s * .3]], wide: v => s * .95 * pow(sin(clamp(v * .84 + .08) * PI), .62), hug: () => s * 2.4, nu: 6, nv: 6, layer: 0, wave: [s * .05, 3, R() * 6], rnd: R() }); b.add(g, place(p.x, p.y, p.z, (R() - .5) * .5, 1, (R() - .5) * .5, 1, a + k)); } } }
  return b.done();
}
// A leaf of a sprig: nearly flat, a soft fold along the midrib, a slight droop and twist, a pointed tip (the fine teeth are cut in the leaf shader), the first row is its stalk. Its layer is 2 + how young it is: the leaf shader knows a sprig leaf by that
const blade = (b, m, L, w, bend, k, young, nv) => { const g = new Build(); petal(g, { th: 0, path: [[0, 0], [L * .03, L * .36], [L * .03 + bend * .3, L * .74], [L * .03 + bend * 1.3, L * .98]], wide: v => { return w * max(.035, pow(sin(pow(max(v - .08, 0) / .92, .7) * PI), .8)); }, hug: () => w * (k > .84 ? .55 : 1.5 + 1.8 * (k * 7 % 1)) /* one in six is half folded */, wave: [w * .1, 2.6, k * 40], twist: (k - .5) * 1.3, round: 0, nu: 4, tuck: 0, nv, layer: 2 + young, rnd: k }); b.add(g, m); };
// A sprig of greenery: a thin stem, leaves set alternately left and right, the youngest at the tip smaller. As many triangles as the three leaflets before it; phones get five leaves
function foliage(R, k, bare, lite = LITE) {
  const b = new Build(), n = lite ? 4 : 6, nv = lite ? 10 : 12, c = twig(b, [[0, -.5, 0], [.02, 0, 0], [.07, .42, .01], [.13, .76, 0]], .015, 2.1);
  for (let i = 0; i <= n; i++) { const f = i / n, tip = i === n, at = tip ? 1 : min(.97, .36 + .58 * f + (R() - .5) * .13), p = c.getPointAt(at), d = c.getTangentAt(at), a = (i % 2 ? 1 : -1) * (1.57 + (R() - .5) * .9), out = tip ? .2 : .5 + R() * .95, big = tip ? 1 : [1.75, 1.45, 1, 1, .72, 1, 1.25][floor(R() * 7)], L = (tip ? .36 : mix(.62, .4, f)) * (.85 + .3 * R()) * big; // leaves of one sprig are never one size: some half as big again or more, one small
    blade(b, place(p.x, p.y, p.z, d.x + cos(a) * out, d.y, d.z + sin(a) * out, 1, -a + (R() - .5) * 1.1 + (R() < .14 ? PI : 0) /* one in seven shows its back */), L, L * mix(.31, .27, f) * (.82 + .36 * R()), L * (.02 + .3 * R() * R()), R(), tip ? 1 : f * .8, nv); }
  return b.done();
}
function foliageWas(R) { // the rose leaf of three leaflets the ready bouquets were planned with: only its outline is still used
  const b = new Build(); twig(b, [[0, -.5, 0], [.02, 0, 0], [.05, .4, 0]], .02, 2.1);
  leaf(b, place(.05, .35, 0, .3, 1, 0, 1, 0), .75, .27, .22, R()); leaf(b, place(.02, .1, 0, .1, .7, 1, 1, 1.5), .55, .2, .16, R()); leaf(b, place(.02, .1, 0, .1, .7, -1, 1, -1.5), .55, .2, .16, R()); return b.done();
}
function fir(R, old) {
  const b = new Build(), limb = (m, L) => { const g = new Build(); twig(g, [[0, 0, 0], [0, L * .5, .02], [.02, L, .04]], .022, 4.1);
    for (let i = 0, n = Math.round(L * 130); i < n; i++) { const f = i / n, a = i * GOLD, l = mix(.24, .13, f) * (old ? .85 + R() * .3 : .55 + R() * .75), x = cos(a), z = sin(a), y = f * L, e = l * .75; if (old || R() > .07) g.grid(1, 1, (u, v) => [x * e * v - z * u * .011 * (1.2 - v), y + l * .62 * v, z * e * v + x * u * .011 * (1.2 - v), 1, .45 + .55 * v], R()); } b.add(g, m); };
  limb(M.clone().identity(), 1.7); for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, y = .2 + i * .17 + (old ? 0 : (R() - .5) * .12); limb(place(0, y, .02, s, old ? .85 : .6 + R() * .6, (R() - .5) * .5, 1, 0).clone(), (.95 - i * .09) * (old ? 1 : .68 + .6 * R())); } return b.done();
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
// The outlines every bouquet was planned and approved with. Never drawn: only nest() asks them how low a bloom hangs, so the drawn petals can change and no stem moves
function gardenPlan(R, open = 1) {
  const b = new Build(), N = 56;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), j = () => R() - .5, late = smooth(.6, 1, f), some = sin(min(1, f * 1.5) * PI), off = j() * .055 * some;
    const r = .025 + .60 * pow(f, .95) + off, tip = (.03 + .64 * pow(f, 1.12) + .2 * pow(late, 1.4) * open) * (1 + j() * .05) + off, top = mix(.78, .93, smooth(0, .3, f)) + j() * mix(.05, .1, some) - .24 * pow(late, 1.7) * open;
    petal(b, { th: i * GOLD + j() * .4, layer: f, rnd: R(), nu: f < .2 ? 16 : f < .6 ? 20 : 28, nv: f < .6 ? 7 : 11, thick: .014, shade: mix(.75, 1, f), spiral: mix(.03, .015, f), skew: j() * .05, snug: mix(1, .86, late),
      path: [[.02 + .05 * f, -.04], [r + .1 + .2 * f, -.17 * f - .06], [r + .06 + .16 * f + .1 * late, top * mix(.72, .9, f)], [tip, top + .02]],
      wide: v => mix(.17, .74, pow(f, .7)) * mix(.3, 1, smooth(0, .66, v)), round: mix(.2, .6, f) + j() * .06, tuck: mix(.02, .07, f), notch: R() < .45 ? .05 * R() : 0,
      roll: .02 + .11 * late * (.8 + .4 * R()), lip: mix(.008, .06, smooth(.35, .9, f)) * (.8 + .5 * R()), wave: [mix(.012, .036, smooth(.05, .6, f)) * (.5 + R()), 2 + R() * 2.2, R() * 6] });
  }
  calyx(b, -.08, .12); return b.pos;
}
function rosePlan(R) {
  const b = new Build(), N = 44;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), j = () => R() - .5, open = smooth(.3, 1, f), late = smooth(.7, 1, f);
    const r = .025 + .37 * pow(f, .9) + .06 * late, top = mix(1.0, .97, f) + j() * .03 - .25 * pow(open, 1.6);
    petal(b, { th: i * GOLD + j() * .25, layer: f, rnd: R(), nu: f < .25 ? 14 : f < .6 ? 20 : 28, nv: f < .6 ? 7 : 12, thick: .014, shade: mix(.75, 1, f), spiral: mix(.035, .015, f), skew: j() * .05, snug: mix(1, .86, open),
      path: [[.02 + .04 * f, -.04], [r + .16 + .2 * open, -.2 * f - .04], [r + .05 + .27 * open, top * mix(.8, .92, open)], [r * .8 + .44 * open * (1 + j() * .08), top + .04]],
      wide: v => mix(.2, .74, pow(f, .6)) * mix(.34, 1, smooth(0, .55, v)), round: mix(.2, .5, f), tuck: mix(.02, .05, f),
      roll: .02 + .12 * late, lip: .01 + .06 * open * (.6 + .8 * R()), wave: [.01 + .026 * open * R(), 2 + R() * 2, R() * 6] });
  }
  calyx(b, -.08, .12); return b.pos;
}
// Eustoma (lisianthus), the double one: a wide, full flower of about twenty broad, paper-thin petals in overlapping rows. The outer ones lean out nearly flat, the inner ones stand, short ones curl round an open throat; soft slow waves along every petal and a thin uneven rim;
// a pale green throat with a green pistil, a pale yellow two-lobed stigma and five stamens that show from 45 degrees up; five thin sepals. A stem: one big open flower, a smaller one three quarters open, one slim bud, each on a thin neck of its own.
// eustomaHead: one of them, O 0 closed .. 1 open, about 2 wide when open; petals from the outside in. main: the big flower, with more points across a petal
function eustomaHead(R, O, lite, main) {
  const C0 = .58, C1 = .82, CB = .12, CT = .13, CH = .2, CW = .45, CM = 1.12, HN = 6; /* round 38: the heart of the big flower */ const b = new Build(), j = () => R() - .5, bud = O < .15, tight = O < .45, g = smooth(.3, 1, O), turn = R() < .5 ? 1 : -1, t00 = R() * 6.3;
  // tight: rows from the outside in [petals, radius at the belly, radius at the rim, height, twist, width in slots, how round the top is]. Open: no rows, petal after petal round the golden angle from the outside in (f 0 .. 1), so no two neighbours stand at one distance and nothing reads as a ring
  const rows = bud ? [[3, .16, .014, 1.15, 1.2, 2.2, .6]] : [[5, .33, .015, 1.1, 1.9, 2.2, .7], [3, .2, .012, 1.05, 2.3, 2.3, .6]], half = !main && !tight, N = main ? 31 - floor(R() * 2.99) : 14, P = []; // round 37: a third more petals, the new ones stand wound round the middle; the second flower is a calm half open cup
  if (tight) rows.forEach(([n, belly, top, tall, tw, slots, round], w) => { const t0 = t00 + w * 2.4, twist = turn * (tw + j() * .12), sp = -turn * (.045 + .015 * R()); for (let i = 0; i < n; i++) P.push({ f: w / max(1, rows.length - 1), th: t0 + (i + j() * .4) / n * 2 * PI, belly, top, tall: tall * (1 + j() * .03), twist, sp, span: PI / n * slots, round, gap: (i % 2) * .02 }); });
  else for (let i = 0; i < N; i++) { const f = i / (N - 1), q = smooth(0, .45, f), c = half ? 0 : smooth(C0, C1, f); P.push(half ? { f, th: t00 + i * GOLD + j() * .2, belly: mix(.4, .13, f), top: mix(.55, .05, pow(f, .8)) * (1 + j() * .06), tall: (mix(.93, 1.02, q) - .1 * smooth(.6, 1, f)) * (1 + j() * .04),
    bend: .62, back: .04 * (1 - f), twist: turn * (mix(.25, .95, f) + j() * .1), sp: turn * (.045 + .015 * R()), span: mix(1.25, 1.55, f), round: mix(.45, .55, f), gap: 0 }
    : { f, c, th: t00 + i * GOLD + j() * .35, belly: mix(.42, .13, f) * (1 + CB * c), top: mix(mix(mix(.5, .93, g), mix(.07, .13, g), pow(f, .8)) * (1 + j() * .14), CT * (.4 + 1.5 * R()) * mix(1, .3, smooth(.9, 1, f)), c), tall: (mix(mix(.95, .62, g), 1, q) - mix(.1, .17, g) * smooth(.55, 1, f) - CH * smooth(C0, 1, f)) * (1 + j() * mix(.08, .2, c)),
    bend: mix(mix(.62, .78, g), .6, q), back: mix(.1, .02, f) * g, twist: turn * (mix(.1, .5, f * f) + CW * c + j() * .1), sp: turn * (.045 + .015 * R()) * (1 + c), span: mix(mix(.82, 1.5, f), 1.2, c), round: mix(mix(.42, .62, f), .42, c), gap: 0 }); }
  if (main) P.slice(-HN).forEach((p, n) => { const lid = n >= HN - 2; Object.assign(p, { top: lid ? -.02 - .03 * R() : .04 + .07 * R(), tall: (lid ? .64 + .07 * (n - HN + 2) : .58 + .16 * R()) * (1 + .06 * j()), twist: .5 * j(), span: 1.35 + .4 * R(), round: .4 + .15 * R(), hmin: lid ? .11 : .085, belly: .13 + .04 * R() }); }); // round 39: the heart is HN small soft petals, each its own height and lean, loosely over each other; the last two fold over the throat. Not wound: no screw
  for (const { f, c = 0, th, belly, top, tall: h, bend, back, twist, sp, span, round, gap, hmin = .04 } of P) { const foot = .03 + belly * .22, y0 = .08 * f;
    const path = tight ? [[foot, y0], [belly * (bud ? 1.15 : 1.42) + gap, -.01 + y0], [belly * 1.1 + gap, h * .6], [top, h]] : [[foot, y0], [belly * 1.3, y0 - .05], [mix(mix(belly * 1.08, top, .3), belly * CM, c), h * mix(bend, .62, c)], [top, h]]; // open: a round bowl, then out. tight: plump in the lower half
    petal(b, { th, layer: 1 - .3 * f, rnd: .02 + R(), nu: lite ? 14 : tight ? 16 : main ? 24 : 20, nv: tight ? 12 : lite ? 7 : 9, dense: tight ? 1.4 : 1.9, rim: true, thick: tight ? .004 : .005,
      round: round + .1 * j(), arc: tight ? 2.4 : mix(2.6, 3.6, c), edge: .999, high: 1, span: span * (1 + .12 * j()), spiral: sp, even: 1, calm: .35, cup: tight ? 0 : .22 * g * (1 - smooth(0, .5, f)), twist, tuck: .012, path, skew: tight ? 0 : j() * .08,
      lip: tight ? 0 : (.01 + .08 * back) * (.5 + R()), roll: tight ? 0 : .7 * back * (.5 + R()),
      wave: tight ? undefined : [mix(.07, .025, f) * (.4 + R()) * mix(.5, 1, g) * (half ? .6 : 1) * (1 - .6 * c), 1.8 + 1.4 * R(), R() * 6], // slow soft waves down the petal, each its own, never pleats
      ruffle: tight ? undefined : [(half ? .016 : .035) * mix(1, .3, f) * (1 - c) * (.5 + R()), 3 + 2 * R(), R() * 6, 5, 1.2, .3], // the rim waves in and out, mostly each petal by itself
      rimw: tight ? [.002, 3, R() * 6, 7, R() * 6, 0] : [(.05 + .05 * R()) * (half ? .45 : 1) * mix(1, .3, f) * (1 - .6 * c), 2 + 2.5 * R(), R() * 6, 4.5 + 3.5 * R(), R() * 6, 0],
      frill: tight ? undefined : [(.011 + .013 * R()) * (half ? .7 : 1) * mix(1, .5, f) * (1 - c), 5.5 + 5 * R(), R() * 6], // the thin edge: fine, uneven, gone a little way down
      hug: v => tight ? max(.012, bez(path, v)[0]) : max(hmin, bez(path, v)[0] * .94), wide: () => 1 }); }
  if (!tight && !half) { b.grid(10, 4, (u, v) => { const r = .1 * sin(v * PI / 2); return [r * cos(u * PI), .035 + .04 * v * v, -r * sin(u * PI), 0, .9]; }, 2.31); // the green floor of the throat
    b.grid(6, 5, (u, v) => { const r = mix(.03, .013, smooth(.15, .6, v)) * (1 - .5 * smooth(.9, 1, v)); return [r * cos(u * PI), mix(.03, .22, v), -r * sin(u * PI), 1, .9]; }, 2.3); for (const s of [-1, 1]) ball(b, s * .022, .235, .006 * s, .024, 3.3, 1.35, 6); // the pistil and the two lobes of the stigma
  } // round 38: no stamens, the wound heart hides the throat
  b.warp(R, bud ? .3 : .7);
  const cupR = bud ? .6 : tight ? .8 : 1; b.grid(10, 5, (u, v) => { const r = (.05 + .07 * sin(v * PI * .5)) * cupR; return [r * cos(u * PI), -.12 + .13 * v, -r * sin(u * PI), 1, .9]; }, 2); // the small green cup under the bowl
  for (let i = 0; i < 5; i++) { const q = .8 + .4 * R(), far = bud ? .4 : tight ? .78 : 1; petal(b, { th: i / 5 * 2 * PI + .3 * sin(i * 5 + O * 9), path: bud ? [[.04 * cupR, -.06], [.2, -.1], [.19, .3], [.25 + .06 * j(), .78 * q]] : [[.04 * cupR, -.06], [.3 * far, -.14], [.5 * far, 0], [(.66 + .1 * j()) * far, (tight ? .44 : .3) * q]], wide: v => (bud ? .02 : .026) * pow(1 - v, .6) * mix(.7, 1, smooth(0, .25, v)), hug: () => .3, rnd: 2.05, nu: 4, nv: 7 }); } // the sepals: thin as threads, bent outwards; on a bud long, lying along it
  return b;
}
function eustoma(R, k = 0, bare, lite = 0) { // three stems, none a copy; each: a big open flower, a smaller one three quarters open below it, one slim bud
  const t = new Build(), M = new THREE.Matrix4(), V3 = (x, y, z) => new THREE.Vector3(x, y, z), a0 = 0 * R() /* round 38: the second flower stands up beside the big one, at the same place in all three stems (r 1.3, y -.1, lean .42): the shader knows it by that place */ /* the second flower always stands towards +x and the bud on the other side: the shader tells the three heads apart by place alone (vP.z). A bouquet turns every stem anyway */, side = [[[.72, .7, a0, 1.12, 0.1, 0.3], [.05, .5, a0 + 2.2 + .6 * R(), 1.02, -.12, .6]], [[.66, .68, a0, 1.12, 0.1, 0.3], [.05, .42, a0 + 2.6 + .6 * R(), 1, -.08, .55]], [[.7, .69, a0, 1.12, 0.1, 0.3], [.05, .4, a0 + 3.6, 1, -.2, .7]]][k]; // [how open, size, where round the stem, how far out, how high, how far it leans]
  t.add(eustomaHead(R, [1, .9, .8][k], lite, 1), M.makeScale(1.2, 1.2, 1.2)); // the big flower is big in the shape itself, nothing is enlarged in the shader
  for (const [O, s, a, r, y, lean] of side) { const B = V3(r * cos(a), y, r * sin(a)), d = V3(sin(lean) * cos(a), cos(lean), sin(lean) * sin(a)), n1 = V3(-sin(a), 0, cos(a)), A = V3(0, -.75, 0), C = [A, V3(0, -.4, 0), B.clone().addScaledVector(d, -.38), B.clone().addScaledVector(d, -.1 * s)];
    t.add(eustomaHead(R, O, lite), M.makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(-lean)).scale(V3(s, s, s)).setPosition(B));
    const at = v => { const q = 1 - v; return V3().addScaledVector(C[0], q * q * q).addScaledVector(C[1], 3 * q * q * v).addScaledVector(C[2], 3 * q * v * v).addScaledVector(C[3], v * v * v); };
    t.grid(6, 9, (u, v) => { const p = at(v), n2 = at(min(1, v + .02)).sub(at(max(0, v - .02))).normalize().cross(n1), w = .024 * mix(1, .8, v); return [p.x + w * (cos(u * PI) * n1.x + sin(u * PI) * n2.x), p.y + w * (cos(u * PI) * n1.y + sin(u * PI) * n2.y), p.z + w * (cos(u * PI) * n1.z + sin(u * PI) * n2.z), 1, .9]; }, 2); } // its thin neck
  const b = new Build(); b.add(t, M.makeScale(.72, .72, .72)); if (!bare) b.soak(.3); return b;
}

// CHAMOMILE (round 27), flower twelve. One stem is a small spray: heads of different age on thin bent necks. daisyHead: one of them, age 0 a young knob with short white stubs, .5 open, 1 old (high dome, petals hanging). About 1 wide when open.
// Returns [petals, the rest]: all petals of a stem come first, so no layer of the bake stays empty. The centre is a real dome of small tubes in golden-angle spirals: open, wider and orange-yellow at the foot, closed, smaller and greener at the top (their kind, 3.05 .. 3.3, says how green)
const wire = (b, C, w, nu = 5, nv = 8) => { const side = new THREE.Vector3(.31, .2, .93).normalize(), at = v => { const q = 1 - v; return new THREE.Vector3().addScaledVector(C[0], q * q * q).addScaledVector(C[1], 3 * q * q * v).addScaledVector(C[2], 3 * q * v * v).addScaledVector(C[3], v * v * v); }; // a thin bent stalk along four points
  b.grid(nu, nv, (u, v) => { const p = at(v), d = at(min(1, v + .02)).sub(at(max(0, v - .02))).normalize(), n1 = new THREE.Vector3().crossVectors(d, side).normalize(), n2 = new THREE.Vector3().crossVectors(d, n1), r = w * mix(1, .75, v), c = cos(u * PI) * r, s = sin(u * PI) * r; return [p.x + c * n1.x + s * n2.x, p.y + c * n1.y + s * n2.y, p.z + c * n1.z + s * n2.z, 1, .9]; }, 2); };
function daisyHead(R, age, main) {
  const p = new Build(), g = new Build(), young = age < .25, old = age > .75, rd = young ? .1 : old ? .15 : .145, hd = rd * (young ? .62 : old ? 1.45 : .8), n = young ? 12 : old ? 14 : main ? 18 : 16, L = young ? .1 : old ? .33 : .36, slots = young ? n : n + 1, gone = young ? -1 : floor(R() * slots), short = floor(R() * slots), t0 = R() * 6.3, r0 = rd * .78;
  for (let i = 0; i < slots; i++) { if (i === gone) continue; // one place stays empty: not a wheel
    const a = R(), c = R(), d = R(), few = i === short || i === (short + 5) % slots && d < .5, len = L * (1 + (a - .5) * .26) * (few ? .6 : 1), w = (young ? .028 : .045) * (.85 + .3 * R()) * (few ? .85 : 1), y0 = -.012 - .01 * (i % 2), lift = young ? .7 + .5 * c : old ? -(.9 + .6 * c) : (main ? .02 : .2) + (c - .5) * .36 + (few ? .3 : 0), sag = old ? 0 : (d - .6) * .3;
    const path = old ? [[r0, y0], [r0 + .32 * len, y0 + .035], [r0 + (.5 + .16 * d) * len, y0 + .25 * lift * len], [r0 + (.4 + .25 * d) * len, y0 + .8 * lift * len]] : [[r0, y0], [r0 + .33 * len, y0 + .012 + .2 * lift * len], [r0 + .66 * len, y0 + (.66 * lift + .1 * sag) * len], [r0 + len * (young ? .75 : 1), y0 + (lift + sag) * len]];
    petal(p, { th: t0 + (i + (R() - .5) * .55) / slots * 2 * PI, path, rnd: .02 + R(), nu: 6, nv: young ? 5 : 8, rim: true, thick: .004, round: .2 + .1 * R(), arc: 3, edge: .999, hug: () => .45, wide: v => w * mix(.4, 1, smooth(0, .5, v)) * mix(1, .88, smooth(.65, 1, v)),
      wave: [.011 * (.5 + R()), 5.5 + 3 * R(), R() * 6], cup: (R() - .35) * .035, twist: (R() - .5) * .22, skew: (R() - .5) * (old ? .1 : .07), roll: .012 * R(), rimw: [.012 + .016 * R(), 3.5 + 2.5 * R(), R() * 6, 8 + 3 * R(), R() * 6, 0] }); } // two or three shallow channels along it (wave), a blunt end with small notches (rimw), each its own length, bend and roll
  const K = young ? 90 : main ? 280 : old ? 220 : 170, open = young ? 1.01 : old ? .25 : .6, S = 1.45, prof = q => [rd * sin(q * S) / sin(S), hd * (cos(q * S) - cos(S)) / (1 - cos(S))]; // open: inside this share of the radius the tubes are still closed
  g.grid(12, 5, (u, v) => { const [x, y] = prof(v); return [x * .96 * cos(u * PI), y - .004, -x * .96 * sin(u * PI), 1, .5]; }, 3.);
  for (let i = 0; i < K; i++) { const q = sqrt((i + .5) / K), th = i * GOLD + (R() - .5) * .25, [x, y] = prof(q), dx = rd * cos(q * S) / sin(S), dy = hd * sin(q * S) / (1 - cos(S)), l = Math.hypot(dx, dy), nr = dy / l, ny = dx / l, shut = q < open, a = rd * 1.45 / sqrt(K) * (.85 + .3 * R()) * clamp(sqrt(l / rd), 1, 1.3) * (shut ? mix(.62, .9, q / open) : 1), len = a * (shut ? 1.5 : 1.8), green = shut ? (young ? .35 : .45 + .55 * (1 - q / open)) : .14 * R(), C = cos(th), Z = sin(th), dim = .8 + .3 * R();
    g.grid(main || !shut ? 4 : 3, 2, (u, v) => { const rad = a * (shut ? [.85, 1, .3] : [.85, 1, .92])[Math.round(v * 2)], h = len * v - .25 * a, e1 = rad * cos(u * PI), e2 = rad * sin(u * PI); // axis (nr C, ny, nr Z), across it (-Z, 0, C) and (-ny C, nr, -ny Z)
      return [C * (x + nr * h - ny * e2) - Z * e1, y + ny * h + nr * e2, Z * (x + nr * h - ny * e2) + C * e1, 1, mix(.42, 1, v) * dim]; }, 3.05 + .25 * green); }
  g.grid(10, 4, (u, v) => { const r = mix(.016, rd * .95, pow(v, .55)); return [r * cos(u * PI), mix(-.075, -.024, v * v), -r * sin(u * PI), 1, .9]; }, 2); // the green cup under the head
  return [p, g];
}
function chamomile(R, k = 0, bare) {
  const tp = new Build(), tg = new Build(), V3 = (x, y, z) => new THREE.Vector3(x, y, z), a0 = R() * 6.3, heads = [[.5, 1, a0 + 3, 0, 0, [.12, .3, .2][k]], [1, .8, a0, .7, -.34, .85], [0, .85, a0 + 2.2 + .5 * R(), .5, .12, .45], ...(k === 2 ? [[.5, .74, a0 - 2, .74, -.1, .7]] : [])]; // [age, size, where round the stem, how far out, how high, how far it leans]
  heads.forEach(([age, s, a, r, y, lean], i) => { const [p, g] = daisyHead(R, age, !i), B = V3(r * cos(a), y, r * sin(a)), d = V3(sin(lean) * cos(a), cos(lean), sin(lean) * sin(a)), m = new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeRotationZ(-lean)).scale(V3(s, s, s)).setPosition(B);
    tp.add(p, m); tg.add(g, m); wire(tg, [V3(0, -.8, 0), V3(0, -.45, 0), B.clone().addScaledVector(d, -.4), B.clone().addScaledVector(d, -.07 * s)], .013); }); // its thin bent neck
  for (let i = 0; i < (k === 1 ? 3 : 2); i++) { const a = a0 + 1 + i * 2.3 + R(), y = -.5 - .12 * i, far = .34 + .1 * R(), at = (v, o = 0, up = 0) => V3(cos(a + o) * far * v, y + .16 * v - .12 * v * v + up, sin(a + o) * far * v); // a leaf: thread-thin, feathered, few
    wire(tg, [V3(0, y - .03, 0), at(.33), at(.66), at(1)], .007, 3, 5); for (const v of [.4, .62, .82]) for (const o of [-1, 1]) wire(tg, [at(v), at(v + .06, o * .12, .01), at(v + .16, o * .3, .03), at(v + .22 + .1 * R(), o * (.42 + .2 * R()), .04 * R())], .005, 3, 3); }
  const b = new Build(); b.add(tp, new THREE.Matrix4().makeScale(.99, .99, .99)); b.add(tg, new THREE.Matrix4().makeScale(.99, .99, .99)); /* .99 with size .4 (was .72 with .55: as big on the page, but the bouquet planner took it for a head wider than a garden rose) */ if (!bare) b.soak(.3); return b;
}
function ranunculusPlan(R) {
  const b = new Build(), N = 72;
  ball(b, 0, .8, 0, .09, 2, .8);
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), j = () => R() - .5, s = .05 + .85 * pow(f, .85), late = smooth(.8, 1, f), top = mix(.9, 1.04, smooth(0, .4, f)) - .44 * pow(f, 2.3) + j() * .02, lean = mix(.72, .98, pow(f, 2.2)) + .16 * late;
    petal(b, { th: i * GOLD + j() * .3, layer: f, rnd: R(), nu: f < .6 ? 10 : 16, nv: 7, thick: .012, shade: mix(.72, 1, smooth(0, .8, f)),
      path: [[.04, -.02], [s * 1.12, -.12], [s * 1.12, top * .92], [s * lean, top]],
      wide: v => mix(.24, .72, f) * mix(.4, 1, smooth(0, .5, v)), round: .42, skew: j() * .03, spiral: .014, lip: .004 + .02 * f + .04 * late, wave: [.004 + .014 * f, 2 + R() * 3, R() * 6] });
  }
  calyx(b, -.07, .12); return b.pos;
}
// builds: how many different ones there are (else two). room: height, radius and flatness the bouquets were planned with, so a new shape moves nobody. twin: they were planned with two outlines, not one
// size: usual radius of the head in the bouquet (1 is 10 cm). two: built twice, so neighbours differ. deep: how far the head sits in the dome
export const KINDS = {
  garden: { make: garden, tune: [1.07, 1.07, 1, 1.15], tuneW: [1.05, 1.04, 1.11, 1], builds: 3, stir: .25, plan: gardenPlan, room: [0.44181397184729576, 0.9922405544150809, 0.509100750851483, 0.4418330304324627, 1.0146115440944512, 0.49793079753184805], size: .46, skin: [1, .5, 0, .9], gloss: .07, sharp: 11 }, spray: { make: (R, k) => garden(R, k, .84), tune: [1.12, .88, 1, 1.22], tuneW: [1.1, 1.085, 1.24, 1.1], fill: .1, builds: 3, stir: 0, plan: R => gardenPlan(R, .84), loose: 1, room: [0.44127633795142174, 0.9593578478876305, 0.5254568274198647, 0.44156530126929283, 0.9614016411733988, 0.5250619349865268], size: .29, skin: [1, .45, 0, .8], gloss: .07, sharp: 11 }, rose: { make: rose, tune: [1.12, .9, 1, 1.3], tuneW: [1.3, 1.28, 1.47, 1.3], builds: 3, stir: 0, plan: rosePlan, room: [0.465808242559433, 0.9945924898007269, 0.5351186424940211, 0.46760669723153114, 0.9905827012907119, 0.5387980583269738], size: .4, skin: [1.25, .35, 0, .5], gloss: .03, sharp: 8, dim: .68, curl: 1 }, ranunculus: { make: (R, k) => ranunculus(R, k, 0, LITE).done(), phone: 1, tune: [1.42, 1.38, 1.2, 1.4], tuneW: [1.85, 1.83, 2.05, 3.3], fill: .55, tips: 4, stir: .2, bare: ranunculus, builds: 3, plan: ranunculusPlan, room: [0.4684709217399359, 1.0679694242793778, 0.4689107280517981, 0.46792496368288994, 1.0708208218114939, 0.46724250199775], white: [.925, .955, .76], pits: [.78, .65, .55], cleft: .08, rich: 1.12, size: .32, skin: [.14, .5, 0, .05], gloss: .1, sharp: 16, gap: 2.7 }, carnation: { stir: 0, make: (R, k) => carnation(R, k).done(), tune: [1.7, 1, .92, 1.42], tuneW: [1.14, 1.125, 1.28, 1.2], fill: .1, bare: carnation, builds: 3, plan: R => carnationPlan(R).pos, twin: 1, room: [0.4523513372987509, 1.0300772909325122, 0.48768315005667046, 0.4518996234983206, 1.0262103400835911, 0.48908065397440437], white: [1.3, 1.29, 1.22], pits: [1.2, 1.1, 1.02], rich: 1.12, size: .36, through: .4, skin: [.5, .5, 0, .2], gloss: .01, sharp: 8, loose: .85, curl: 0, dim: .84, lush: 1 },
  mum: { make: (R, k) => mum(R, k).done(), bare: mum, plan: mumPlan, twin: 1, room: [0.4188151601701975, 1.0498256446158283, 0.45326014185994645, 0.4321380164474249, 1.0585328647452514, 0.45627705121174245], tips: 2, tune: [1.42, 1.3, 1.2, 1.3], tuneW: [1.58, 1.56, 1.64, 1.2], fill: .35, size: .42, skin: [.35, .4, .1, .8], gloss: .05, sharp: 12, gap: 5 }, pom: { stir: 0, make: (R, k) => pom(R, k).done(), bare: pom, plan: mumPlan, twin: 1, room: [0.4188151601701975, 1.0498256446158283, 0.45326014185994645, 0.4321380164474249, 1.0585328647452514, 0.45627705121174245], tips: 3, tune: [1.34, 1.3, 1.2, 1.42], tuneW: [1.9, 1.9, 2.18, 1.2], fill: .45, size: .42, skin: [.35, .4, .1, .8], gloss: .05, sharp: 12, gap: 5 }, tulip: { make: (R, k) => tulip(R, k).done(), builds: 3, was: tulipWas, plan: R => tulipWas(R).attributes.position.array, twin: 1, silk: 1, stir: .3, tune: [1.29, 1, 1, 1.17], tuneW: [1.55, 1.65, 2.12, 1.4], fill: .25, size: .23, tall: 1, skin: [.12, .7, .5, 2.4], gloss: .26, sharp: 20, gap: 2.4 }, hydrangea: { make: (R, k) => hydrangea(R, k).done(), bare: hydrangea, plan: () => hydrangea(rng(8831), 0, 1, 0).pos /* the second one: the ready bouquets were planned with it */, room: [0.2954147756099701, 1.0307348334577564, 0.5365214311490653, 0.2954147756099701, 1.0307348334577564, 0.5365214311490653], white: [.95, .95, .86], pits: [1.2, 1.13, 1.03], rich: .94, size: .7, once: 1, skin: [.25, .4, .06, .8], gloss: 0, sharp: 8, gap: 1.45 }, delphinium: { stir: 0, make: delphinium, tune: [1.0, .6, 1.15, 1.12], tuneW: [1.12, 1.1, 1.26, 1.3], size: .4, tall: 1, skin: [.4, .2, .3, 1], gloss: .02, sharp: 8 },
  eucalyptus: { make: R => eucalyptus(R), was: R => eucalyptus(R, 1), plan: R => eucalyptus(R, 1).attributes.position.array, twin: 1, size: .8, green: 1 }, foliage: { make: foliage, was: foliageWas, plan: R => foliageWas(R).attributes.position.array, twin: 1, size: .75, green: 1 }, fir: { make: R => fir(R), was: R => fir(R, 1), plan: R => fir(R, 1).attributes.position.array, twin: 1, size: .72, green: 1 }, mandarin: { make: fruit, size: .33, peel: 1, gloss: .34, sharp: 26, through: .35, skin: [.1, 0, 0, 0] }, bauble: { make: bauble, size: .27, metal: 1, once: 1 }, cone: { make: cone, size: .3, shine: 1, once: 1 },
  chamomile: { make: (R, k) => chamomile(R, k).done(), bare: chamomile, builds: 3, room: [.4, 1, .45, .4, 1, .45], stir: .25, size: .4, silk: 1, bell: 2, loose: 1, white: [1, .985, .925], pits: [.9, .955, .9], fill: .25, skin: [.12, .7, .5, 2.4], gloss: .1, sharp: 14, gap: 2.4 },
  eustoma: { make: (R, k) => eustoma(R, k).done(), bare: eustoma, builds: 3, room: [.4, 1, .45, .4, 1, .45], stir: .25, size: .4, silk: 1, bell: 1, loose: 1, white: [1, .985, .925], pits: [.9, .955, .9], fill: .25, skin: [.12, .7, .5, 2.4], gloss: .16, sharp: 18, gap: 2.4 },
};
const made = new Map(), keyOf = (kind, variant) => kind + (KINDS[kind].once ? 0 : variant % (KINDS[kind].builds ?? 2));
export const flower = (kind, variant = 0) => { const k = KINDS[kind], key = keyOf(kind, variant); if (!made.has(key)) made.set(key, k.make(rng(kind.length * 977 + variant % (k.builds ?? 2) * 31 + 7), k.peel ? variant % 2 : k.builds ? variant % k.builds : undefined)); return made.get(key); };

// The room a flower takes: balls [height, radius] along its axis, measured on its petals. And a few of the points of a leaf, to see where it would touch
const rooms = new Map(), wasMade = new Map(), was = (kind, variant) => { const i = variant % 2, key = kind + i; if (!wasMade.has(key)) wasMade.set(key, KINDS[kind].was(rng(kind.length * 977 + i * 31 + 7))); return wasMade.get(key); }; // a kind whose shape changed keeps the room of the shape it was planned with
export const room = (kind, variant = 0) => { const h = KINDS[kind].room; if (h) { const i = variant % 2 * 3, o = [[h[i], h[i + 1]]]; o.flat = h[i + 2]; return o; } const g = KINDS[kind].was ? was(kind, variant) : flower(kind, variant); if (rooms.has(g)) return rooms.get(g); const p = g.attributes.position.array, k = g.attributes.aP.array, L = []; for (let i = 0; i < p.length / 3; i++) if (k[i * 4 + 3] < 2 || kind === 'mandarin') L.push([p[i * 3 + 1], Math.hypot(p[i * 3], p[i * 3 + 2])]);
  const at = (l, q) => l.sort((a, b) => a - b)[floor((l.length - 1) * q)], y0 = at(L.map(q => q[0]), .02), y1 = at(L.map(q => q[0]), .985), wide = at(L.map(q => q[1]), .998), n = max(1, Math.round((y1 - y0) / wide / 1.1)), out = [];
  for (let i = 0; i < n; i++) { const lo = mix(y0, y1, i / n), hi = mix(y0, y1, (i + 1) / n), l = L.filter(q => q[0] >= lo && q[0] <= hi).map(q => q[1]); out.push([(lo + hi) / 2, n === 1 ? wide : at(l, .97)]); }
  out.flat = n === 1 ? min(1, (y1 - y0) / 2 / wide) : 1; rooms.set(g, out); return out; };
const dots = new Map();
// What is really drawn, not what a bouquet was planned with (points): the paper and the leaves at the rim go by this, or a sprig longer than the old leaf hangs through the paper
const lines = new Map(); export const outline = (kind, variant = 0) => { const g = flower(kind, variant); if (!lines.has(g)) { const p = g.attributes.position.array, l = []; for (let q = 0; q < p.length; q += 6) l.push([p[q], p[q + 1], p[q + 2]]); lines.set(g, l); } return lines.get(g); };
export const points = (kind, variant = 0, n = 90) => { const { plan, twin } = KINDS[kind], i = twin ? variant % 2 : 0, g = plan ? kind + i : flower(kind, variant), fine = n > 200 ? n : 0; if (!dots.has(g)) dots.set(g, {}); /* up to 200 points: whoever asks first says how many, and the ready bouquets are planned on that */ return dots.get(g)[fine] ??= (() => { const p = plan ? new Float32Array(plan(rng(kind.length * 977 + i * 31 + 7))) : g.attributes.position.array, l = [], step = max(1, p.length / 3 / n); for (let i = 0; i < p.length / 3; i += step) { const q = floor(i) * 3; l.push([p[q], p[q + 1], p[q + 2]]); } return l; })(); };

// ---- stems. One unit long, from 0 down to -1; drawn 3.5 long, so a length along the stem is written / 3.5. A thicker foot, joints where leaves sat, a slanted cut
export const STEM = { garden: 'rose', spray: 'rose', rose: 'rose', carnation: 'joint', ranunculus: 'soft', eustoma: 'slim', chamomile: 'slim', mum: 'soft', pom: 'soft', tulip: 'blade', hydrangea: 'soft', delphinium: 'soft', eucalyptus: 'soft', foliage: 'soft', fir: 'soft', mandarin: 'soft', cone: 'soft' };
const thick = (type, v) => { const n = type === 'joint' ? 7 : type === 'rose' ? 8 : 0, d = n ? abs(((v * n + .5) % 1) - .5) / n * 3.5 : 1; return mix(.019, .03, smooth(0, .75, v)) * (1 + (type === 'joint' ? .36 : .16) * exp(-pow(d / (type === 'joint' ? .028 : .04), 2))) * (1 + .35 * exp(-v * 3.5 / .06)) * (type === 'slim' ? .36 : 1); };
const stalks = new Map(); // from the worker, see adopt()
export const stalk = type => {
  if (stalks.has(type)) return stalks.get(type);
  const b = new Build(), R = rng(type.length * 7), n = type === 'joint' ? 88 : 48, slant = u => .035 * cos(u * PI) / 3.5, soft = type === 'soft' || type === 'blade' || type === 'slim';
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
// ---- blooms made in Blender (tools/blender/bake.py): a light mesh, and for each petal, front and back, a layer with the light that reaches it, one with where that light comes from, one with the pattern of its colour. The sun is not in it, so a bloom can lean and turn
const PETALS = { garden: 3, spray: 3, rose: 3, carnation: 3, ranunculus: 3, hydrangea: 1, eustoma: 3, chamomile: 3 }, sheets = new Map(), bakes = new Map(), pats = {}; // kind: how many builds
const layered = async (file, tall, n = 3) => { const b = await createImageBitmap(await (await got(`img/bloom/${file}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); b.close();
  const w = c.width / n, h = c.height, from = g.getImageData(0, 0, c.width, h).data, to = new Uint8Array(w * h * 4); for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) for (let k = 0; k < n; k++) to[o + k] = from[(y * c.width + x + k * w) * 4]; // the channels lie side by side in grey
  const t = new THREE.DataArrayTexture(to, w, w * tall, h / w / tall); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t; }; // the picture is on the graphics card then: no second copy
const got = async f => { const u = new URL(f, import.meta.url), r = await fetch(u).catch(() => fetch(u)); if (!r.ok) throw new Error(`${r.status} ${f}`); return r; }; // a dropped connection gets a second try: without it one lost picture left the flower drawn by hand among those from Blender
// A flower that keeps its shape from this file and has only its light from Blender (bare in KINDS): the mesh as the shop shows it, with the wave of every edge in it. bake.py gets it from shapes.mjs and bakes on exactly these points, so no mesh is sent, only which triangles can be seen at all
export const drawn = (kind, n, lite = KINDS[kind].phone ? LITE : 0) => { const b = KINDS[kind].phone ? KINDS[kind].bare(rng(kind.length * 977 + n * 31 + 7), n, 1, lite) : KINDS[kind].bare(rng(kind.length * 977 + n * 31 + 7), n, 1), /* only a kind with a phone mesh takes a fourth word: the hydrangea's fourth is its rim */ { pos: P, uv, ap, of } = b, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(b.idx); g.computeVertexNormals(); const N = g.attributes.normal.array, W = kind === 'hydrangea' && b.widths(); b.petals = 0;
  for (let i = 0; i < of.length; i++) { const q = i * 4, w = ap[q + 3]; if (w >= 1.5) { if (kind === 'hydrangea' || (kind === 'carnation' && P[i * 3 + 1] > -.05)) ap[q + 2] *= kind === 'hydrangea' ? .3 : .12; continue; } // the stalks in a hydrangea stand in the dark, and so does the green tube at the bottom of the heart of a carnation
    if (!w) { of[i]--; uv[i * 2] = .5; uv[i * 2 + 1] = W ? .4 : .12; } // the bead in the middle of a small flower has the light of its last petal
    else { const u = uv[i * 2], t = ap[q], k = smooth(.45, 1, max(t, abs(u - .5) * 1.7)) * (W ? .0065 * W[i] : kind === 'chamomile' ? .0012 : .026) * (sin(u * 11 + w * 41) * .6 + sin(u * 23 - w * 67 + t * 5) * .4); for (let j = 0; j < 3; j++) P[i * 3 + j] += N[i * 3 + j] * k; } // as vWave in flesh(). The petal of a hydrangea is small: .003 on the usual one, by its width, or its rims fold over
    ap[q + 1] = of[i]; ap[q + 2] = W ? W[i] : .5; ap[q + 3] = w ? 0 : 1; b.petals = max(b.petals, of[i] + 1); }
  return b; };
export const bakedKind = kind => kind in PETALS;
export const sheetOf = (kind, variant) => bakes.get(keyOf(kind, variant)); // its pictures, if it is a baked one and has come
// Which way each of the DIRS lights of the bake stood (bake.py has the same line), here with y up
const DIRS = 42, WAYS = Array.from({ length: DIRS }, (_, i) => { const y = 1 - (i + .5) / DIRS * 2, r = sqrt(1 - y * y); return [cos(i * GOLD) * r, y, -sin(i * GOLD) * r]; });
export const petalsOf = bin => { // the mesh out of its file: for each petal the coarse rows, then the rim with three times as many points. Triangles that nobody can see are left out
  const D = new Int16Array(bin), [K, k] = D, b = new Build(), f = k / 32767e4, all = []; let at = 2 + 2 * K;
  for (let q = 0; q < K; q++) { const nu = D[2 + 2 * q], nv = D[3 + 2 * q], U = at, S = U + nu, P = S + nv, first = b.pos.length / 3, rim = first + nu * (nv - 1), put = (o, u, v) => { b.pos.push(D[o] * f, D[o + 2] * f, -D[o + 1] * f); b.uv.push(u, v); b.ap.push(v, q, .5, 0); };
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu; i++) put(P + (j * nu + i) * 3, D[U + i] / 32767, D[S + j] / 32767);
    for (let i = 0; i < 3 * nu - 2; i++) put(P + (nu * (nv - 1) + i) * 3, mix(D[U + floor(i / 3)], D[U + min(nu - 1, floor(i / 3) + 1)], i % 3 / 3) / 32767, 1);
    for (let j = 0; j < nv - 2; j++) for (let i = 0; i < nu - 1; i++) { const a = first + j * nu + i, c = a + nu; all.push(a, a + 1, c, c, a + 1, c + 1); }
    for (let i = 0; i < nu - 1; i++) { const a = first + (nv - 2) * nu + i, r = rim + 3 * i; all.push(a, r + 1, r, a, a + 1, r + 1, a + 1, r + 2, r + 1, a + 1, r + 3, r + 2); }
    for (let j = 1; j < nv; j++) for (let i = 0; i < nu - 1; i += 2) { const e = min(i + 2, nu - 1), a = first + (j - 1) * nu, c = j < nv - 1 ? first + j * nu : 0, [l, r] = c ? [c + i, c + e] : [rim + 3 * i, rim + 3 * e]; b.low.push(a + i, a + e, l, l, a + e, r); }
    at = P + (nu * (nv - 1) + 3 * nu - 2) * 3; }
  const bits = new Uint8Array(bin, at * 2); for (let t = 0; t < all.length / 3; t++) if (bits[t >> 3] >> (t & 7) & 1) b.idx.push(all[t * 3], all[t * 3 + 1], all[t * 3 + 2]);
  const end = at + ((all.length / 3 + 15) >> 4); b.petals = K; b.tail = new Float32Array(bin.slice((end + end % 2) * 2)); return b; };
// The answer to a soft window (four layers: a deep and a pale petal, eight weights each) and to the sky (two), for every direction it can stand in, seen from the bloom: across round the axis, up along it
const answers = V => { const w = 32, h = 16, to = new Float32Array(w * h * 6 * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = (y + .5) / h * 2 - 1, r = sqrt(1 - c * c), a = ((x + .5) / w - .5) * 2 * PI, d = [cos(a) * r, c, sin(a) * r], key = [], sky = []; let sum = 0;
  WAYS.forEach(([p, q, s], i) => { const t = p * d[0] + q * d[1] + s * d[2]; sum += key[i] = exp(SOFT * (t - 1)); sky[i] = 4 / DIRS * (1 + .75 * t); });
  for (let l = 0; l < 6; l++) for (let k = 0; k < 4; k++) { const m = l & 1 ? k + 4 : k, o = ((l * h + y) * w + x) * 4 + k; for (let i = 0; i < DIRS; i++) to[o] += l < 4 ? key[i] / sum * V[(i * 2 + (l >> 1)) * 8 + m] : sky[i] * (V[i * 16 + m] + V[i * 16 + 8 + m]) / 2; } }
  const t = new THREE.DataArrayTexture(Uint16Array.from(to, THREE.DataUtils.toHalfFloat), w, h, 6); t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t; }, SOFT = 12; // SOFT as in bake.py: how small the window is
export const bloom = (kind, variant) => { const key = keyOf(kind, variant); if (!sheets.has(key)) sheets.set(key, (async () => { const n = variant % PETALS[kind], ours = KINDS[kind].bare, f = `${ours ? 'lit/' : ''}${kind}-${n}${KINDS[kind].phone && LITE ? 'm' : ''}`, [bin, lit, one, two, pat, vein] = await Promise.all([got(`img/bloom/${f}.bin`).then(r => r.arrayBuffer()), layered(f + '-l', .75), layered(f + '-d', .75, 4), layered(f + '-e', .75, 4), pats[kind] ??= layered(`${ours ? 'lit/' : ''}${kind}-p`, .8), bloom.vein ??= layered('veins', 1.4)]);
  const b = ours ? drawn(kind, n) : petalsOf(bin), K = b.petals, T = ours ? new Float32Array(bin.slice(-4 * (16 + DIRS * 16))) : b.tail;
  if (ours) { const bits = new Uint8Array(bin); b.idx = b.idx.filter((_, i) => bits[i / 24 | 0] >> ((i / 3 | 0) & 7) & 1); } else { const at = b.uv.length, r = .3; b.grid(6, 1, (u, v) => [sin(u * PI) * r * v, .24 + .05 * v, cos(u * PI) * r * v, 2, 1, .5]); for (let i = at; i < b.uv.length; i += 2) { b.uv[i] = .4 + .2 * b.uv[i]; b.uv[i + 1] = .5; } } // a floor in the heart, in the deep colour of a petal of it: straight from above one looks down the curls, and saw the green cup
  if (!ours) calyx(b, -.08, .12); const g = b.done(), h = KINDS[kind].room.slice(variant % 2 * 3); made.set(key, g); const o = [[h[0], h[1]]]; o.flat = h[2]; rooms.set(g, o); bakes.set(key, { lit, one, two, pat, vein, ours, petals: K, lut: answers(T.subarray(16)), lo: [0, 4].map(i => new THREE.Vector4(...T.subarray(i, i + 4))), hi: [8, 12].map(i => new THREE.Vector4(...T.subarray(i, i + 4))) }); })()); return sheets.get(key); };
let tex; const kept = {}; // the scans of img/scan (scans.py), each fetched once; scanned() is when all that were asked for are here
export const scan = (name, srgb = false) => kept[name] ??= (() => { let done; const t = new THREE.TextureLoader().load(`img/scan/${name}.webp`, () => done(), undefined, () => done()); t.here = new Promise(r => { done = r; }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; })(), scanned = () => Promise.all(Object.values(kept).map(t => t.here));
export const WHITE = { value: new THREE.Vector3(1, 1, 1) }; // the balance of the light on flowers: 1 the evening of the garden, cooler in the shop's own window (Bouquet with `alone`)
export const SHOP = { value: 0 }, HEADS = { value: Array.from({ length: 48 }, () => new THREE.Vector4()) }, MANY = { value: 0 }; // SHOP: 1 in the shop's window, where the light has one side and the shade is deep. HEADS: middle and radius of every bloom in the bouquet, MANY of them: what stands close to another one is darker there
export const KEY = new THREE.Vector3(-7.6, 4.6, 2.4), BACK = new THREE.Vector3(-1.6, 3.2, -6); // KEY: the low sun. BACK: the bright sky over the horizon behind the bouquet
// dim: how bright the lightest petals of a baked one may get, its broad ones lie open to the window. curl: how dark it gets between the curls of the heart. loose: 1 for an open flower with few petals, whose heart is hardly deeper than the rest. kind: PETAL, LEAF or SHEET. core: middle and size of the bouquet, near which it is dark. gloss: how much it shines, sharp: how small the light on it is. through: light let through
export const crease = () => tile(tiles.crumple ?? crumple()); // the folds of a squeezed sheet, as a picture of its own
export const flesh = (kind, { core, gloss = .1, sharp = 14, through = 1, color = '#fff', skin = [.4, .4, 0, .5], loose = 0, peel, baked, dim = 1, curl = loose, lush = 0, gap = 1.9, white = [1, 1, 1], pits = [1, 1, 1], rich = 1, cleft = 0, tips = 0, silk = 0, bell = 0, tune, tuneW = [1, 1, 1, 1], fill = 0, stir = 1 } = {}) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, lights: true, defines: { [kind]: 1, ...(peel && { PEEL: 1 }), ...(tips && { TIPS: tips }), ...(silk && { SILK: 1 }), ...(bell && { BELL: 1 }), ...(bell > 1 && { DAISY: 1 }), /* the chamomile: an eustoma's skin with its own numbers */ STIR: stir.toFixed(2), ...(!stir && { NOFLAW: 1 }), /* stir 0: a flower that stays exactly as it was approved */ /* how far a petal may lean out of its place: little where petals lie close like shells */ ...(tune && { TUNE: `vec4(${tune.map(x => x.toFixed(3))})`, TUNEW: `vec4(${tuneW.map(x => x.toFixed(3))})`, FILL: fill.toFixed(3) }), ...(baked && { BAKED: baked.petals.toFixed(1), LOOSE: loose.toFixed(2), DIM: dim.toFixed(2), CURL: curl.toFixed(2), LUSH: lush.toFixed(2), ...(baked.ours && { WHITES: `vec3(${white.map(x => x.toFixed(3))})`, FOLDS: `vec3(${pits.map(x => x.toFixed(3))})`, RICH: rich.toFixed(2), CLEFT: cleft.toFixed(2), PATS: min(baked.petals, 72).toFixed(1), ...(baked.petals > 128 && { PACK: 1 }) }) }), GAP: gap.toFixed(2), GLOSS: kind === 'PETAL' ? '.55' : '1.' },
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), uTex: { value: kind === 'SHEET' ? tile(tiles.crumple ?? crumple()) : tex ??= tile(tiles.grain ?? grain()) }, uScan: { value: kind === 'SHEET' ? scan('kraft', true) : scan('skin') }, uCore: core, uKey: { value: KEY.clone().normalize() }, uBack: { value: BACK.clone().normalize() }, uGloss: { value: new THREE.Vector3(gloss, sharp, through) }, uColor: { value: new THREE.Color(color) }, uWhite: WHITE, uShop: SHOP, uHeads: HEADS, uMany: MANY, uSkin: { value: new THREE.Vector4(...skin) }, ...(baked && { uLit: { value: baked.lit }, uOne: { value: baked.one }, uTwo: { value: baked.two }, uPat: { value: baked.pat }, uVein: { value: baked.vein }, uLut: { value: baked.lut }, uLo: { value: baked.lo }, uHi: { value: baked.hi } }) },
  vertexShader: `
    #define RIPPLE 1.1 // full size from a petal of .9 on, as in a tulip: 3% of the width
    
    #define IVORY vec3(.97, .95, 1.)
    #define COOL(c) max(smoothstep(.55, 1., c.b / max(c.r, .01)), smoothstep(.9, 1.1, c.g / max(c.r, .01)))
    attribute vec4 aP; attribute float aBack, aWide; varying float vBack; varying vec4 vP; varying vec2 vLeaf; varying vec3 vN, vW, vOwn; uniform vec4 uCore, uHeads[48]; uniform int uMany; uniform float uShop; varying float vDeep, vWave, vNear, vSide; uniform vec3 uKey;
    #if defined(PETAL) && !defined(BAKED)
    varying float vWide;
    #endif

    #ifdef BAKED
    vec3 vRaw; // one varying less: fifteen is all a small phone has to give
    #else
    varying vec3 vRaw;
    #endif
   
    #ifdef BAKED
    varying vec4 vA, vB, vC, vD, vE, vF; uniform highp sampler2DArray uLut; vec4 answer(vec3 d, float l) { return textureLod(uLut, vec3(atan(d.z, d.x) * .15915494 + .5, d.y * .5 + .5, l), 0.); }
    #endif
    #ifdef USE_INSTANCING
    attribute vec4 aHeart; varying vec4 vHeart;
    #endif
    #ifdef STEM
    attribute vec4 aBend;
    #endif
    #include <common>
    #include <shadowmap_pars_vertex>
    void main() {
      vP = aP; vBack = aBack; vLeaf = uv; vRaw = position; vec4 at = vec4(position, 1.);
      #if defined(BELL) && !defined(DAISY) && defined(BAKED)
      { float far = length(position.xz); vec3 q2 = position - vec3(0.806, 0.072, 0.); float al = dot(q2.xy, vec2(0.296, 0.955)); /* round 38: the second flower stands up beside the big one, too near for the old line alone: it is whatever lies round its own axis (eustoma(): r 1.12, y .1, lean .3, times .72; round 39: nearer, so the stem is no wider than the bouquet is planned for) */ vP.z = far + (al > -.14 && al < .62 && length(vec3(q2.xy - al * vec2(0.296, 0.955), q2.z)) < .19 + .13 * clamp(al / .45, 0., 1.) ? 2. : far - 1.3 * position.y > .375 ? (position.x > 0. ? 2. : 4.) : 0.); } /* round 36: which head of the stem, by place alone: the big flower is how far it is from the axis (under 1), the second flower that + 2, the bud + 4. The baked petals carry nothing in z, and there is no varying to spare */
      #endif
      vec3 n = normal; vWave = 0.;
      #if defined(PETAL) && !defined(BAKED)
        vWide = aWide > 0. ? min(1., aWide * RIPPLE) : 1.; if (aP.w < 1.5) { float t = max(aP.x, abs(uv.x - .5) * 1.7); vWave = (sin(uv.x * 11. + aP.w * 41.) * .6 + sin(uv.x * 23. - aP.w * 67. + aP.x * 5.) * .4) * smoothstep(.45, 1., t) * vWide; at.xyz += normal * vWave * .026; } // no petal has a straight edge. A narrow one ripples less: one size for all cut the ends of a chrysanthemum as if with scissors
      #endif
      #ifdef PETAL
      if (aP.w < 1.5) { float sd = 0.; /* no two petals alike, no two flowers alike: each petal leans, curls and twists a little by its own number and the flower's (aHeart.w), one in ten clearly stands out or turns back */
        #ifdef USE_INSTANCING
        sd = aHeart.w;
        #endif
        #ifdef PACK
        float wd = .12;
        #else
        #ifdef BAKED
        float wd = .45;
        #else
        float wd = aWide > 0. ? min(aWide, .7) : .45;
        #endif
        #endif
        float f1 = fract(sin(aP.w * 311.7 + sd * 74.7) * 43758.5453), f2 = fract(f1 * 17.31 + .37), f3 = fract(f1 * 5.93 + .11), rare = step(.9, f2), t2 = aP.x * aP.x;
        at.xyz += normalize(normal) * wd * STIR * t2 * ((f1 - .5) * .1 + rare * (f3 - .4) * .3 * aP.x + (uv.x - .5) * (f3 - .5) * (.16 + .4 * rare));
      }
      #endif
      vOwn = vec3(1.); vDeep = 1.; vNear = 1.; vSide = 1.;
      #ifdef USE_INSTANCING
        at = instanceMatrix * at; n = mat3(instanceMatrix) * n;
        #ifdef BAKED
          { mat3 m = mat3(modelMatrix) * mat3(instanceMatrix); vec3 s = normalize(uKey * m), u = normalize(vec3(0., 1., 0.) * m); vA = answer(s, 0.); vB = answer(s, 1.); vC = answer(s, 2.); vD = answer(s, 3.); vE = answer(u, 4.); vF = answer(u, 5.); } // the window and the sky as the bloom sees them, however it leans
        #endif
        #ifdef STEM
          ${SLIDE} at.xyz += shift; n = im * (normal / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2])));
        #endif
        vHeart = aHeart; vOwn = instanceColor;
        #ifdef BAKED
        if (aP.w < 1.5) { float least = min(vOwn.r, min(vOwn.g, vOwn.b)), even = least / max(vOwn.r, max(vOwn.g, vOwn.b)), fair = smoothstep(.55, .8, even) * smoothstep(.3, .6, least), cool = COOL(vOwn) * (1. - fair); vOwn = mix(vOwn, vec3(dot(vOwn, vec3(.3, .6, .1))), .3 * cool) * (1. - .1 * cool); vHeart.rgb = mix(vHeart.rgb, vec3(dot(vHeart.rgb, vec3(.3, .6, .1))), .3 * cool) * (1. - .1 * cool); vHeart.rgb = pow(max(vHeart.rgb, vec3(1e-3)), vec3(1. - .5 * LOOSE)) * pow(max(vOwn, vec3(1e-3)), vec3(.5 * LOOSE)); // lilac, mauve and green are never as clean in a petal as on a swatch: goal.py has the same line
          #ifdef BELL
          vec3 h0 = vHeart.rgb; float far0 = smoothstep(.45, .7, distance(h0, vOwn));
          #endif
          vec3 o = max(vOwn * mix(vec3(1.), IVORY, fair), vec3(1e-3)); vHeart.rgb = mix(mix(vHeart.rgb * mix(vec3(1.), sqrt(sqrt(vHeart.rgb)), .8 - .8 * fair), o, .4 * fair), o * vec3(1., .885, .62), smoothstep(.76, .86, even) * fair);
          #ifdef BELL
          vHeart.rgb = mix(vHeart.rgb, h0, far0); /* a purple rim on a white eustoma stays purple */
          #endif
          } // the colour of the heart, one for the whole flower; the last step is for white, not cream
        #endif
        float all = clamp(uCore.w - .4, 0., 1.); // 0 in the row, 1 in the bouquet
        float far = length((at.xyz - uCore.xyz) / vec3(uCore.w, uCore.w * .86, uCore.w)); vDeep = smoothstep(.5, 1.04, far);
        #ifdef PETAL
          vDeep *= mix(1., smoothstep(-.25, .62, position.y), all * .85 * (1. - smoothstep(1.25, 1.6, far))); // not for a head still on its way
        #endif
        { vec3 o = instanceMatrix[3].xyz, y = normalize(instanceMatrix[1].xyz); for (int i = 0; i < uMany; i++) { vec4 h = uHeads[i]; vec3 r = at.xyz - h.xyz, q = h.xyz - o; float s = dot(r, r), a = dot(q, y); if (s < 2.0164 * h.w * h.w /* the rest is too far to shade it: 1.42 squared, a sixth of the frame time */ && !(a > -.02 && a < h.w && length(q - y * a) < .02) /* its own */) vNear *= 1. - .74 * smoothstep(1.42, .9, sqrt(s) / h.w); } }
        vSide = mix(1., mix(.72, .9, smoothstep(-.75, .8, dot(normalize(mat3(modelMatrix) * (at.xyz - uCore.xyz)), uKey))), all); /* round 29: SIDELO .72, SIDEHI .9, see BIGLO */ // which side of the whole bouquet it is on: the light has one side, not only on each petal
      #endif
      #ifdef SHEET
        if (uShop > .5) { vDeep = smoothstep(.42, .95, length(at.xz) * length(modelMatrix[0].xyz) / uCore.w); vSide = smoothstep(-.75, .8, dot(normalize(mat3(modelMatrix) * at.xyz - vec3(0., uCore.y, 0.)), uKey)); }
      #endif
      vec4 worldPosition = modelMatrix * at; vW = worldPosition.xyz; vN = normalize(mat3(modelMatrix) * n); vec3 transformedNormal = normalize(mat3(viewMatrix) * vN);
      #ifdef BAKED
        if (aP.w < 1.5) worldPosition.xyz += uKey * .26; // the shade a bloom throws on itself is in the bake: only what stands above it counts here
      #endif
      #include <shadowmap_vertex>
      worldPosition.xyz = vW; gl_Position = projectionMatrix * viewMatrix * worldPosition;
    }`,
  fragmentShader: `
    
    #define IVORY vec3(.97, .95, 1.)
    #define COOL(c) max(smoothstep(.55, 1., c.b / max(c.r, .01)), smoothstep(.9, 1.1, c.g / max(c.r, .01)))
    #define DUST .06
    #define WORN .69
    #define FULL 1.
    #define LEMON vec3(.9,1.02,.74) // or yellow turns to apricot
    #define COLD vec3(.68,.712,.755) // white, cooler and greyer than cream
    #define BLOT 1.6
    #define LOT .32
    #define DULL .72 // the flowers that are not from Blender yet: as worn as those that are
    #define MUTE .80 // of these the yellow, orange and deep red ones
    #define CHALK 1. // and the white ones
    #define PITS vec3(.19, .165, .09) // what is left of white in a gap between petals
    #define HUSH .60 // the light on white: the brightest petal stays below paper
    #define IVOR vec3(.82, .795, .685) // white is ivory with a little green in it
    varying vec4 vP; varying float vBack; varying vec2 vLeaf; varying vec3 vN, vW, vOwn; varying float vDeep, vWave, vNear, vSide; 
    #if defined(PETAL) && !defined(BAKED)
    varying float vWide; // 1 for a broad petal, .27 in a chrysanthemum: how much of the picture of the skin lies across it
    #else
    #define vWide 1.
    #endif
    #ifdef BAKED
    vec3 vRaw; // one varying less: fifteen is all a small phone has to give
    #else
    varying vec3 vRaw;
    #endif
    uniform float uShop; uniform sampler2D uTex, uScan; uniform vec3 uKey, uBack, uGloss, uColor, uWhite; uniform vec4 uSkin;
    #ifndef SHEET
    varying vec4 vHeart;
    #endif
    #ifdef BAKED
    #define SUN 2.
    #define SKY .6
    #define FAIR 1.75
    #define TINT 2.
    #define DEEP .5
    #define PALE .55
    #define FOLD 1.3
    #define CROWD .85
    #define LIFT .32
    #define HEART .58 // how much light is left in the middle
    #define CRISP .4
    #define VEIN .5
    #define LINE .6
    #define GOLD vec3(1.06, .97, .66)
    #define BLUE .945
    #define RELIEF .004
    #define OPEN .8 // the same in a loose rose, open to the light
    #define INNER .9 // and there each petal of the heart pales to its rim, or they melt into one dark patch
    #define SWING .8
    #define LOUD 1.2 // so many small flowers side by side shade each other
    #define DROP .5 // and is darker between its curls
    #define OCHRE vec3(1.1,.66,.5) // and in its folds to olive
    #define SCARLET 1.35 // the most blue in a red one to its green, or the light petals turn to raspberry
    #define HUE .1 // these four: how much colour and light is put back into the heart. More fills the hollow: a flat red patch
    #define WARM .1
    #define GLOW .2
    #define BLUSH .1
    #define RIML .1 // light through the rims
    #define CREAMY vec3(1.11, .97, .55) // as light as before, only another colour
    // ranunculus, measured on the photo: from lit to shade a petal does not get darker first, it gets DEEPER: an orange one turns red-orange at nearly the same brightness (247,178,60 lit, 228,89,8 shade), real dark is only in the deepest gaps (172,49,11). So shade is paid in hue and saturation, as a power of the dot's colour, and only a little in brightness
    #define RTOP .8 // from this brightness (of the dot's) down the hue starts to turn
    #define RTURN 5. // how fast
    #define RDEEP 2.6 // and how far: the power goes from 1 to 1 + RDEEP
    #define RFOOT .45 // in full light a petal is still not one colour: deeper to its foot, and each petal a little more or less (247,178,60 beside 245,140,13 on the photo). Without it the lit side was one flat orange
    #define RVAL .46 // brightness in the shade: the bake's own, to this power (1 = as baked: mustard and brown)
    #define RGAP .6 // the deepest gaps are still this dark
    #define RALL 1. // times the dot: the film and the shade already leave it a little deeper than the photo
    #define RKEEP .15 // how much of the baked colour stays: bruises, browned rims
    #define RLIFT 1.0 // and how much lighter its shade is than the bake says; RLIFTW for a white one
    #define RLIFTW 1.0
    #define RGAIN 1.6 // the bake and the shop's dust left pink, wine, mauve and ice about half as light as their dots; yellow and orange less (1.1), white RGAINW
    #define RGAINW 1.2
    #define RSHADE vec3(.97, .915, .75) // between the rows of a white one: warm grey (round 19: it was tan, and with the glow below every petal went yellow-green)
    #define RGLOW vec3(.91, .95, .72) // deep in its heart: a soft yellow-green (112,112,80 in the photo)
    #define RWGAP .58 // how dark that shade is, by the bake's own occlusion, whatever the light
    #define RPALE .8 // a pale one (blush, peach) turns deeper where the bake says it is hidden
    #define RPGAP .92 // and is this dark there
    #define RVALP .2 // its brightness in the shade (RVAL for the strong colours): lighter, it went dusty
    #define RWARM .06 // its shade loses this much blue: warm pink, not mauve
    #define RROW .32 /* round 17: the most light a fully hidden point of a strong colour keeps, RROWP of a pale one */
    #define RROWP .6
    #define RBODY .85 /* how much deeper a lit petal is at its foot than at its rim (added to the power) */
    #define RPFOOT .9 /* the same for a pale one */
    #define RVEINS .55
    #define RFORM .45 /* a petal that faces away from the window is this much deeper, and a little darker */
    #define RRIM .15 /* the thin rim: this much paler */
    #define RBODYV .82 /* and the foot this much darker */
    #define RWFOOT vec3(.99, .955, .87) /* a white petal is warmer to its foot */
    #define RCREAM vec3(1., .962, .885) // its lit petals: cream, never white and never yellow-green (round 19)
    uniform mediump sampler2DArray uLit, uOne, uTwo, uPat, uVein; uniform vec4 uLo[2], uHi[2]; varying vec4 vA, vB, vC, vD, vE, vF;
    // light under an even sky, known for a flower of .08, .5 and .9 of each colour. Between them its inverse is a straight line: light that goes from petal to petal is 1 / (1 - k c)
    vec3 among(vec3 l, vec3 c) { l = 1. / max(l, 1e-3); return 1. / max(mix(mix(vec3(l.r), vec3(l.g), (c - .08) / .42), mix(vec3(l.g), vec3(l.b), (c - .5) / .4), step(.5, c)), .6); }
    float most(vec3 c) { return max(c.r, max(c.g, c.b)); }
    #ifdef PACK
    #define AT vec3((clamp(vLeaf, .03, .97) + vec2(mod(k, 2.), mod(floor(k * .5), 2.))) * .5, floor(k * .25) + (gl_FrontFacing ? 0. : BAKED * .25)) // four small petals share a layer, two by two
    #define LATE (.6 + .4 * lot(floor(k * .25), 0.)) // many small flowers have no heart in common
    float lot(float n, float s) { return fract(sin(n * 12.9898 + s) * 43758.5453); } // steps of .618 give neighbours on the spiral nearly the same number
    #define SPREAD .95 // the small flowers of one head differ in hue: this is from the one end to the other, in radians. Most are near the middle, a pink one leans to rose and not to orange, a green one to blue and not to brown
    #define DEEPER .8 // how much stronger the colour is in the shade
    #define FILL .45 // the sun left in the shadow of another flower: petals this thin pass it on. With less a pink one turns to mud there
    #undef BLOT
    #define BLOT .5
    #else
    #define AT vec3(vLeaf, k + (gl_FrontFacing ? 0. : BAKED))
    #define LATE (k / (BAKED - 1.))
    #endif
    #ifdef PATS
    #define WHICH mod(k + floor(vHeart.w * 40.), PATS)
    #else
    #define WHICH clamp(k + floor(fract(vHeart.w * 6.) * 8.) - 4., 0., BAKED - 1.)
    #endif
    #endif
    #include <common>
    #include <packing>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    // The shade of the whole bouquet in the shop's window, one line for petals, leaves, stems and paper, so they stand in one light: between two blooms and deep inside (GAPS), on the side away from the window (FAR), under what stands before the light (CAST). It gets deeper in colour, not grey. CLEAN: nothing is as bright as a swatch. Measured on the Blender picture of 4173
    #define GAPS .30
    #define FAR .52
    #ifdef SHEET
    #define CAST .66
    #define INSIDE (gl_FrontFacing ? 0. : 1.) // the way the sheets are wound, their front is the outside
    #define CLEAN 1.12
    #else
    #define CAST .50
    #define CLEAN .93
    #endif
    #define CORE (mix(deepc, pale, .3) * vec3(.86, .78, .70)) // what one sees between the petals of a chrysanthemum: its own colour, deep
    #define MIDC vec3(.70, .68, .535) // the middle of a white one
    #define MIDST .6 // how far out from the middle a white one is still deeper and yellow
    #ifdef TIPS
    #if TIPS > 1
    #undef MIDST
    #define MIDST .3
    #undef MIDC
    #define MIDC vec3(.88, .87, .66)
    #endif
    #endif
    #define TURNS .14 // TIPS, a chrysanthemum: deep in the heart and at the foot, pale at the tips, and no two petals of one hue. This is how far apart
    #define WINE .50 // what is left of a pink or a wine red, which on a swatch are the colour of sweets
    // 29 Dec, round 29: turned round, a flower keeps its shade. The BIG shade over a whole head (what stands before the window: the shadow map; which side of the bouquet: vSide) is that of a large window, not of one lamp: the far side is lifted, the lit side a little lower (BIGLO..BIGHI, and SIDELO..SIDEHI where vSide is made), all of the bouquet times EVEN so that it is not brighter than before. In that shade a flower only gets darker, its hue stays (s / big below): a red rose was wine on one side and scarlet on the other. Gaps between heads, the heart, folds and each petal's own form are as they were. Only in a bouquet (BOUQ, by the size of its dome): the row and the field are the same to the number, one stem alone in the builder moves by about 3 of 255 (measured)
    uniform vec4 uCore;
    #define BOUQ (clamp(uCore.w - .4, 0., 1.) * uShop)
    #ifdef BAKED
    #define BIGLO .78 // a baked bloom has its own form in the bake: the shadow map is only what stands before it
    #else
    #define BIGLO .25 // a tulip, a pompon, a leaf, the paper: their own form IS the shadow map. With .78 a tulip was one flat glowing pink
    #endif
    #define BIGHI .93
    #define LEAFAIR (.9 * smoothstep(.1, .28, vOwn.g)) // how much of the open light a leaf between the heads gets back: a light leaf (fresh, sage) most of it, a deep or plain one hardly any, so the families stand apart in lightness too
    #define EVEN .88
    float sunny() { float s = getShadowMask(); return mix(s, mix(BIGLO, BIGHI, s), BOUQ); }
    #define ONCE(sun) mix(1., vSide, sun) /* 29 Dec: the far side of the bouquet is dark ONCE. The cast shadow already says "away from the sun"; vSide said it again on top (in crowd and in FAR), so a flower turned to the far side went muddy, 2 to 3 times darker than on the lit side. Now vSide counts only where the sun still reaches */
    vec3 shaded(vec3 c, float sun) {
      float m = max(max(c.r, max(c.g, c.b)), 1e-4), big = mix(CAST, 1., sun), s = big;
      #ifdef SHEET
      s *= mix(1., mix(.5, 1., vDeep), INSIDE) * mix(.84, 1., vSide); // the paper between the stems lies in their shade; the outside of a wrapping does not
      #else
      #ifdef LEAF
      float gap = vNear * mix(.35, 1., vDeep); gap = mix(gap, 1., LEAFAIR * smoothstep(.03, .3, gap)); /* 29 Dec, third pass: the greenery between the heads was one dark mass, so no green of its own could show. A leaf that any light reaches gets about half of the open light back; the deepest gaps (gap under .03) stay as dark as they were, the bouquet keeps its depth */
      big *= mix(FAR, 1., ONCE(sun)); s *= mix(GAPS, 1., gap) * mix(mix(FAR, 1., .45 * smoothstep(.1, .28, vOwn.g)), 1., ONCE(sun));
      #else
      big *= mix(FAR, 1., ONCE(sun)); s *= mix(GAPS, 1., vNear * mix(.35, 1., vDeep)) * mix(FAR, 1., ONCE(sun));
      #endif
      #ifdef PEEL
      return c * vec3(1., .985, .955) * s * CLEAN; // fruit keeps its colour
      #endif
      s *= mix(1., mix(.74, WINE, smoothstep(.03, .16, c.b / m)) /* a true red or an orange goes black and brown sooner */, smoothstep(.28, .95, 1. - c.g / m)) * mix(1., .76, smoothstep(.08, .5, (c.b - c.r) / m)); // sky blue is as clean as pink
      #endif
      float hue = mix(s, s / big, BOUQ); /* round 29: the big shade darkens, it does not change the colour */ return m * pow(max(c, 0.) / m, vec3(1.45 - .45 * hue)) * mix(vec3(1., .93, .81), vec3(1., .985, .955), hue) * s * CLEAN * mix(1., EVEN, BOUQ); // and warmer: a white bloom in the shade is not grey
    }
    // Light that goes from petal to petal loses a little of every colour but its own each time. Measured on photos: into a fold the colour is raised to a power, for pink and red about 3 in the shade and 5 in the gaps, for white not even 2, and only then gets darker
    vec3 folded(float open, vec3 c) { float m = max(c.r, max(c.g, c.b)), deep = 1. - open, own = mix(.3, 1., smoothstep(.2, 1., 1. - min(c.r, min(c.g, c.b)) / m)); return m * pow(c / m, 1. + own * (1.3 * deep + 1.9 * deep * deep) * vec3(1., 1., 1.12)) * mix(mix(.36, .3, own), 1., open * (1.6 - .6 * open)) * mix(mix(vec3(1.), vec3(1.14, .98, .78), deep), vec3(1.), own); }
    // A camera's shoulder that keeps the colour: only what is brighter than paper is pressed together
    vec3 film(vec3 c) { float p = max(c.r, max(c.g, c.b)); if (p < .72) return c; float q = 1. - .0784 / (p + .28 - .72), g = 1. - 1. / (.12 * (p - q) + 1.); return mix(c * q / p, vec3(q), g); }
    #ifdef TUNE
    // The last word on the colour of a kind (tune, tuneW, fill in KINDS), set tone by tone against Blender's picture of the same flower from the same eye and against real photos, December 27, 2026: the page had become too dark, pinks leaned to orange, lilacs to red, whites to yellow.
    // TUNE: how light; the same for yellow and green; how deep the colour; how much blue it gets back. TUNEW: white and cream, and (w) an icy blue, which the white line had made grey. FILL: light in the shade, where only the lit petals were right. The folds keep their depth: all of it goes by ratio
    #ifdef TIPS
    #define ICY (TIPS == 4 ? .8 : 1.5) /* an ice ranunculus is as pale as its dot */
    #else
    #define ICY 1.5
    #endif
    vec3 tuned(vec3 c, vec3 own) {
      float top = max(own.r, max(own.g, own.b)), least = min(own.r, min(own.g, own.b)), fair = smoothstep(.55, .8, least / top) * smoothstep(.3, .6, least), keep = max(smoothstep(.55, .85, 1. - own.b / max(min(own.r, own.g), 1e-3)), smoothstep(.92, .98, own.g / max(own.r, own.b))), icy = smoothstep(0., .06, own.b - own.r);
      float m = max(max(c.r, max(c.g, c.b)), 1e-4); vec3 q = c / m; q.b *= mix(TUNE.w, 1., keep); q = pow(q / max(q.r, max(q.g, q.b)), vec3(TUNE.z));
      vec3 r = mix(m * q * mix(TUNE.x, TUNE.y, keep), c * mix(TUNEW.rgb, TUNEW.w * pow(own / top, vec3(ICY)), icy), fair) * pow(clamp(m / .6, .04, 1.), -FILL);
      return r;
    }
    #else
    #define tuned(c, own) (c)
    #endif
    #ifdef PEEL
    vec3 hash3(vec3 p) { p = fract(p * vec3(.1031, .103, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    float pores(vec3 p) { vec3 i = floor(p - .5), f = p - i; float d = 9.; for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) for (int z = 0; z < 2; z++) { vec3 o = vec3(float(x), float(y), float(z)); d = min(d, length(o + .3 + .4 * hash3(i + o) - f)); } return smoothstep(.42, .08, d); }
    #endif
    #ifdef PETAL
    #ifdef USE_INSTANCING
    #define OWNSEED vHeart.w
    #else
    #define OWNSEED 0.
    #endif
    #if defined(BAKED) && defined(TIPS)
    #if TIPS == 4
    #define RVQ 2.0
    #define RVFAR .012
    #define RVNEAR .007
    #define RANUN /* the baked ranunculus: the material knows no kind by name, only PETAL */
    #endif
    #endif
    #if defined(RANUN) || defined(BELL)
    #define PID vP.y /* a baked petal has no number of its own in vP.w: without this every petal of a flower had the same nick */
    #else
    #define PID 0.
    #endif
    #ifdef BELL
    #define PICO (smoothstep(.45, .7, distance(vHeart.rgb, vOwn)) * smoothstep(.6, .8, min(vOwn.r, min(vOwn.g, vOwn.b)))) /* a white eustoma with a purple rim: its second colour is the rim, not the heart */
    #define HEARTC mix(max(vHeart.rgb, vec3(1e-3)), max(vOwn, vec3(1e-3)), PICO)
    #define BELLA .46 /* round 35, new shape: .37 put nearly the whole open bell at full light, it was one flat colour */ /* round 26, the eustoma's own light answer. The baked light (squared) at which a petal counts as wide open */
    #define BELLC 1.3 /* its curve: under 1 opens the half shade */
    #define BELLN .62 /* a face turned away from the lamp */
    #define BELLS .7 /* a face in a cast shadow */
    #define BELLIN .86 /* round 37: .62 made the middle grey and, in blush, brown: light passes through thin petals */ /* the innermost rows against the outer ones */
    #define BELLF .24 /* the darkest a white one gets, of its lightest */
    #define BELLFC .12 /* a pale coloured one */
    #define BELLFD .2 /* a dark one (violet) */
    #define BELLQ .2 /* how much darker the darkest petal is than its neighbour */
    #define BELLM .5 /* mottling of the brightness */
    #define BELLD .3 /* how much deeper the colour is in the shade */
    #define BELLI .3 /* and in the inner rows */
    #define BELLDU .18 /* dust: how much grey is in the paint */
    #define BELLB .5 /* blotches: how much deeper the colour gets in them */
    #define BELLBW 2.6 /* a white one has little colour to deepen: this much more */
    #define BELLL .2 /* how much deeper one flower's lot is than another's */
    #define BELLWD .9 /* how much more cream a white one is in its deepest shade */
    #define BUDG .5 /* round 35: how green a bud is at its foot */
    #ifdef DAISY
    #define BTHROAT 0.
    #else
    #define BTHROAT .22 /* round 37: .38 made a wide pale eye in a violet one */ /* round 36: how much higher the green foot reaches on the petals round the throat */
    #endif
    #define BUDD .1 /* and how much darker */
    #define BELLO .75 /* the brown stretch of rim on one petal in six */
    #define BELLCAP .93 /* round 39: .98 left the lit petals of the fuller flower too clean and bright */ /* the ceiling: a lit petal against its dot */
    #define BANDA .72 /* where the purple rim starts, widest petal */
    #define BANDB .85 /* and thinnest */
    #define BANDV .45 /* how light the purple of the rim is */
    #define BVQ .85 /* strength of the veins (round 37: .45 left the petals smooth as plastic) */
    #define BGLOW .26 /* round 37: how much light the inner rows keep in their deepest shade: it comes through the petals */
    #define BRIMV .5 /* round 37: how much lighter the thin rim of a strong tone (violet) is, so every petal edge shows */
    #define BVFAR .026 /* round 40: the petals of the fuller flower are smaller on screen, their fine lines were gone at 2x */
    #define BVNEAR .013
    #define BVR .5 /* round 40: the scanned veins of a real petal, in the paint */
    #define BLD .55 /* round 40: how much deeper a pale tone (blush) is in the body of a petal than at its rim */
    #else
    #define HEARTC max(vHeart.rgb, vec3(1e-3))
    #endif
    #ifdef BELL
    #define PICO (smoothstep(.45, .7, distance(vHeart.rgb, vOwn)) * smoothstep(.6, .8, min(vOwn.r, min(vOwn.g, vOwn.b)))) /* a white eustoma with a purple rim: its second colour is the rim, not the heart */
    #define HEARTC mix(max(vHeart.rgb, vec3(1e-3)), max(vOwn, vec3(1e-3)), PICO)
    #else
    #define HEARTC max(vHeart.rgb, vec3(1e-3))
    #endif
    float fl1() { return fract(sin((vP.w + PID) * 127.1 + OWNSEED * 91.3) * 43758.5453); }
    vec3 flawed(vec3 c) { /* a fresh flower, not a perfect one: every petal a touch lighter or darker, one outer petal in ten with a browned rim, one in ten with a faint bruise */
      #ifdef NOFLAW
      return c;
      #endif
      if (vP.w > 1.5) return c; float h = fl1(), h2 = fract(h * 23.7), h3 = fract(h * 57.3), outer = smoothstep(.5, .8, vP.y);
      c *= 1. + (h3 - .5) * .09;
      float st = texture2D(uTex, vec2(vLeaf.x * .5 + h * 13., vP.x * .07 + h3 * 3.)).r, st2 = texture2D(uTex, vec2(vLeaf.x * 2.3 + h2 * 5., vP.x * .11 + h)).g;
      c *= 1. + ((st - .5) * .15 + (st2 - .5) * .12) * mix(1., .45, vP.x); c = mix(c, c * vec3(.96, 1.04, .88), .5 * smoothstep(.35, 0., vP.x)); /* long streaks from the foot, each petal its own; the foot a little paler and greener */
      float rimq = smoothstep(.84, 1., vP.x) * (.45 + .55 * sin(vLeaf.x * 13. + h * 40.)) * step(h, .1) * outer; c = mix(c, c * vec3(.80, .64, .46), .55 * max(rimq, 0.));
      float d = length((vLeaf - vec2(.25 + .5 * h3, .45 + .4 * fract(h * 91.7))) * vec2(1., 1.7)); c *= mix(vec3(1.), vec3(.9, .84, .78), smoothstep(.17, .03, d) * step(.9, h2) * outer);
      return c; }
    #else
    #define flawed(c) (c)
    #endif
    void main() {
      #ifdef PETAL
      #ifdef RANUN
      if (vP.w < 1.5) { float h = fl1(), hn = fract(h * 131.3), x = (vLeaf.x - (.2 + .6 * fract(h * 7.1))) / (.05 + .05 * fract(h * 17.3)), wob = texture2D(uTex, vec2(vLeaf.x * 3. + h * 9., h * 5.)).r; } /* round 17: the dent cut out of a few rims is gone, it was a ragged cut-out edge; the dents in the shape stay */
      #elif !defined(NOFLAW)
      if (vP.w < 1.5) { float h = fl1(), hn = fract(h * 131.3); if (hn < .09 && vP.x > 1. - .06 * smoothstep(.045, 0., abs(vLeaf.x - (.25 + .5 * fract(h * 7.1))))) discard; } /* a small nick in the rim of one petal in eleven; before FIRST, or the hole is drawn into the depth */
      #endif
      #endif
      #ifdef FIRST
      gl_FragColor = vec4(0.); return; // depth only, see bed() in bouquet.js
      #endif
      #ifdef BAKED
      if (vP.w < 1.5) { // a petal of a flower modelled in Blender: its light comes out of the bake, its colour from the variety
        float k = floor(vP.y + .5), late = LATE, r1 = fract(k * .618 + vHeart.w), r2 = fract(k * .7549 + vHeart.w * 5.3), r3 = fract(k * .5698 + vHeart.w * 9.7), away = max(vLeaf.y, abs(vLeaf.x * 2. - 1.) * smoothstep(.3, .7, vLeaf.y));
        vec3 l = texture(uLit, AT).rgb, pat = texture(uPat, vec3(vHeart.w > .5 ? vLeaf.x : 1. - vLeaf.x, vLeaf.y, WHICH)).rgb; l = max(l * l, .22 * smoothstep(.75, .95, away)); // no two blooms wear the same pattern. A rim that pokes through its neighbour takes some light with it
        vec4 w1 = mix(uLo[0], uHi[0], texture(uOne, AT)), w2 = mix(uLo[1], uHi[1], texture(uTwo, AT));
        float slow = texture2D(uTex, vec2(vLeaf.x * .4 + r2 * 7., vLeaf.y * .5 + r3 * 3.)).g, wide = fwidth(vLeaf.x), close = smoothstep(.035, .008, wide); vec3 vein = (texture(uVein, vec3(r1 > .5 ? vLeaf.x : 1. - vLeaf.x, vLeaf.y, floor(r2 * 4.99))).rgb - .5) * close; // the veins of a real petal: colour, height, light let through
        // deep in the heart, then the body, then the thin upper part that has the least colour in it. A white one is ivory: only light makes it white
        float least = min(vOwn.r, min(vOwn.g, vOwn.b)), even = least / most(vOwn), fair = smoothstep(.55, .8, even) * smoothstep(.3, .6, least);
        float soft = max(fair, smoothstep(.18, .38, least)), light_ = 1. - .7 * soft, cool = COOL(vOwn) * (1. - fair); float yel = smoothstep(.55, .85, 1. - vOwn.b / max(min(vOwn.r, vOwn.g), 1e-3)); vec3 lead = step(most(vOwn), vOwn); lead /= dot(lead, vec3(1.));
        // a pale rose keeps its deep colour to the heart
        vec3 o = max(vOwn * mix(vec3(1.), IVORY, fair), vec3(1e-3)), h = HEARTC, b = o * pow(h / o, vec3(DEEP * light_)), top = mix(o, sqrt(o) * .93, PALE * (1. - fair));
        float x = clamp(pat.r * .95 + late * .72 + (slow - .5) * .45 + (r1 - .5) * .2 - .17, 0., 1.) * 2. * mix(1., smoothstep(-.12, .42, late), .75); x = min(x + LOOSE * INNER * smoothstep(.3, 1., away) * (1. - smoothstep(.1, .5, late)), 2.); vec3 c = x < 1. ? mix(h, b, x) : mix(b, o, x - 1.);
        c = mix(c, top, smoothstep(.62, 1., away) * smoothstep(.15, .8, late + .3 * r2) * (.35 + .9 * slow));
        c = mix(c, mix(mix(b * vec3(1.02, .9, .5) + vec3(.05, .05, 0.), vec3(.8, .8, .56), .5 * cool), vec3(.88, .82, .60), fair), min(smoothstep(mix(.5, .4, fair), .02, vLeaf.y) * .6 * (.6 + .8 * slow), 1.)); // the foot is yellow, in a white one with a breath of green
        c *= mix(mix(vec3(1.03, .975, .95), vec3(1., .985, 1.04), r2) * (.95 + .08 * r3) * (.96 + .08 * slow), mix(vec3(1.01, .99, .965), vec3(.995, 1., 1.005), r2) * (.975 + .035 * r3) * (.98 + .03 * slow), fair) * mix(1., pat.b * 2., .5 - .32 * fair);
        c = mix(c, c * vec3(1., .955, .93), min(fair * step(.6, r3) * smoothstep(.3, .9, late) * smoothstep(.3, 1., away) * slow * 1.3, 1.)); // a few outer petals of a white rose blush
        float line = texture2D(uScan, vec2(r2 > .5 ? vLeaf.x : 1. - vLeaf.x, vLeaf.y * .97 + .015)).r * smoothstep(.02, .006, wide);
        #ifdef BELL
        line *= .3; /* fine veins, not crepe paper */
        #endif
        c = pow(c, vec3(1. - VEIN * vein.r * (1. - .7 * fair) + LINE * line * (1. - .6 * fair))) * (1. + .5 * VEIN * vein.r * (1. - .7 * fair) - .16 * LINE * line * (1. - .7 * fair)); // and the fine lines that fan out from the foot
        // nothing in a shop is as clean as a swatch: dusty, deeper, and every flower and every petal in its own way, blotched, most deeper at the rim, some at the foot. The goal is petal_mat(worn) in flower.py; these numbers were matched to it by eye
        { float big = texture2D(uTex, vec2(vLeaf.x * .33 + r1 * 5., vLeaf.y * .27 + r2 * 9.)).g - .5, turn = fract(r1 * 7.31) * 2. - .75, lot = fract(vHeart.w * 31.7) - .5, warm = fract(vHeart.w * 17.3) - .5, full = max(yel, smoothstep(.34, .2, dot(vOwn, vec3(.3, .6, .1)))); // yellow turns to mustard when it is darkened, and a deep colour is deep already
          c = mix(mix(c, vec3(dot(c, vec3(.3, .6, .1))), DUST) * mix(WORN, FULL, full), c * mix(vec3(.76, .755, .735), COLD, smoothstep(.8, .9, even)), fair) * vec3(1.02 + .05 * warm, 1., .95 - .12 * warm * (1. - .5 * fair)) * mix(vec3(1.), LEMON, yel * smoothstep(.15, .6, vLeaf.y)); c = pow(max(c, vec3(1e-3)), vec3(1. + (.7 * clamp(turn * (vLeaf.y - .45) + BLOT * big, -.6, .7) + LOT * lot) * (1. - .5 * fair) * (1. - SWING * full)));
          float dry = smoothstep(.95 - .06 * clamp(big + vein.g, 0., 1.), 1., away) * smoothstep(.02, .22, big) * step(.4, r3) * smoothstep(.2, .6, late); c = mix(c, mix(o * vec3(.55, .34, .22), vec3(.50, .36, .20), fair), .7 * dry); } // here and there a rim has begun to dry
        c *= mix(vec3(1.), vec3(1.28, 1.36, 1.), LUSH * (1. - fair) * smoothstep(.92, .98, vOwn.g / max(vOwn.r, vOwn.b))); // a green carnation is fresher than dust makes it
        c = mix(c, vec3(max(c.r, c.g * 1.035), c.g, min(c.b, c.g * BLUE)), fair); // whatever the lot, a white one stays on the warm side of grey
        c = mix(c, sqrt(c), .4 * smoothstep(.92, 1., away) * smoothstep(.05, .5, late) * (1. - .7 * fair)); c = clamp(c, 1e-3, .92); 
        #ifndef PATS
        c *= mix(vec3(1.), mix(vec3(1.05, 1., .64), CREAMY, smoothstep(.65, .85, even)) /* a cream one is warm already, but brown */, smoothstep(.70, .82, vOwn.g / vOwn.r) * smoothstep(1.04, 1., vOwn.g / vOwn.r) * smoothstep(.3, .5, least) * max(1. - smoothstep(.0, .44, l.g), .4 * (1. - smoothstep(.1, .5, late)))); // a white rose is cream yellow where it is deep, not grey: light that has gone through many petals has lost its blue. By depth and before the light comes in, so the lit parts stay. White and cream only: no pink, no lime
        #endif
        #ifdef PACK
        { vec4 kin = mix(vOwn.b > max(vOwn.r, vOwn.g) ? vec4(.02, .6, .85, mix(1.42, 1., smoothstep(.45, .6, even))) : vOwn.r > vOwn.g ? vec4(-.08, .5, .62, .94) : vec4(.24, .8, 1.2, mix(1.36, .95, smoothstep(.54, .64, even))), vec4(.10, .75, .75, 1.), fair); // blue, pink, green, white: which way its hues lean, how far apart they are, how strong the colour is, how light. Matched to Blender's picture of each: the deep ones were too dark
          float f = floor(k * .25), q1 = fract(lot(f, 1.) + vHeart.w), q2 = fract(lot(f, 2.) + vHeart.w), q3 = fract(lot(f, 3.) + vHeart.w), a = SPREAD * dot(kin.xy, vec2(1., (q1 + lot(f, 4.)) * .5 - .5)), y = dot(c, vec3(.3, .6, .1)), young = smoothstep(.36, .27, vP.z), deep = 1. - smoothstep(.0, .5, l.g);
          vec3 g = vec3(.57735), w = max(c * cos(a) + cross(g, c) * sin(a) + g * dot(g, c) * (1. - cos(a)), 1e-3); w = mix(w, dot(w, vec3(.3, .6, .1)) * vec3(1.02, 1.12, .52), young * mix(.55, .4, fair)); w *= y / dot(w, vec3(.3, .6, .1)); // each small flower has its own hue, a young one is still green
          float m = most(w); c = m * pow(w / m, vec3(mix(.8, 1.25, q2) * kin.z + DEEPER * mix(.6, 1., fair) * deep)) * mix(.86, 1.04, q3) * kin.w * mix(vec3(1.), vec3(1.02, 1., .70), deep * fair); // and where it is deep the colour is stronger: the light there has gone through many petals
          c = mix(c, mix(o, vec3(.74, .76, .50), mix(.5, .8, fair)) * mix(.8, 1.05, q3), vP.w); } // the bead in the middle is paler than its petals
        #endif
        #ifdef BELL
        float bPico = PICO, bOne = fract(sin(k * 91.7 + vHeart.w * 37.) * 43758.5), bFb = texture2D(uTex, vec2(vLeaf.x * 14. + r1 * 3., vLeaf.y * .22 + r2)).r, bAt = mix(BANDA, BANDB, r1) + .14 * step(.8, bOne), bTb = max(vLeaf.y, away * .97) + .05 * (slow - .5) + .02 * sin(vLeaf.x * 31. + r2 * 6.3); /* the purple rim: each petal its own width, a few nearly without, feathered inwards along the veins (bFb) */
        float bBand = bPico * clamp(smoothstep(bAt - .03, bAt + .07, bTb + .2 * (bFb - .5)) + .65 * smoothstep(bAt - .3, bAt, bTb) * smoothstep(.42, .78, bFb), 0., 1.), bSide = step(1.5, vP.z), bBud = step(3.5, vP.z) /* round 36: the second flower or the bud; the bud alone. See vP.z */, bFoot = smoothstep(mix(.16, .3, fair) + BTHROAT * fair /* round 39: the heart is shut now; on a coloured one the green half way up showed as yellow specks between the heart petals */ * (1. - smoothstep(.1, .42, vP.z)), .03, vLeaf.y + .08 * (slow - .5)) * mix(gl_FrontFacing ? 0. : smoothstep(.1, .28, vP.z), 1., fair) /* round 40: on a coloured one only on the OUTSIDE of a petal (the back face): inside the cup the feet of the petals round the heart showed through crossings as rows of pale specks */ /* round 39: and not at all on the short petals of its heart, whose feet show between them as yellow specks */ /* a coloured one is green only at the very foot; round 36: the short petals round the throat of the big flower are pale green half way up, that is the green heart seen from 45 degrees */, bOld = .6 * step(.84, r3) * step(.4, late) * smoothstep(.9, 1., away + .05 * (bFb - .5)) * smoothstep(.4, .7, texture2D(uTex, vec2(vLeaf.x * 1.3 + r1 * 5., r2 * 3.)).g); /* one petal in six has a stretch of rim that has begun to go brown: which, and where, differs from flower to flower */
        c = mix(c, vec3(.80, .80, .745) * (.97 + .06 * slow), .9 * fair); /* white: ivory, never beige */
        c = mix(c, max(vHeart.rgb, vec3(1e-3)) * (.88 + .26 * slow), bBand); /* a clear band on the outer fifth, its inner edge uneven and a little feathered along the veins */
        c = mix(c, mix(vec3(.62, .70, .30), vec3(.72, .80, .40), fair), .72 * bFoot); /* the green glow at the foot of the bell */
        c = mix(c, c * vec3(.86, .74, .55), bOld); /* one petal in five has an edge that has begun to go brown */
        #endif
        vec3 root = sqrt(c); // the rim is thin: light goes straight through it
        vec3 N0 = normalize(vN) * (gl_FrontFacing ? 1. : -1.), E = normalize(cameraPosition - vW), dx = dFdx(vW), dy = dFdy(vW), g1 = cross(dy, N0), g2 = cross(N0, dx); float det = dot(dx, g1), bump = vein.g - line * .5;
        #ifdef TIPS
        if (TIPS == 4) bump *= .12;
        #endif
        #ifdef SILK
        bump = 0.; /* smooth to the touch: carved lines made it crepe paper */
        #endif
        vec3 N = normalize(abs(det) * N0 - sign(det) * RELIEF * (dFdx(bump) * g1 + dFdy(bump) * g2));
        // the window and the sky, each times what this point gives back of them in its colour
        vec3 e = among(l, min(c, vec3(.88))); e = mix(e, vec3(e.g), .6 * fair); vec3 day = vec3(1., .98, .95), air = vec3(1., .985, .97); float sun = sunny(), crowd = mix(CROWD, 1., vNear * mix(.3, 1., vDeep) * mix(.62, 1., ONCE(sun))), k2 = dot(N0, uKey), hid = mix(1., sun, .85), sky = max(dot(vE, w1) + dot(vF, w2), 0.);
        vec3 key = max(mix(vec3(dot(vA, w1) + dot(vB, w2)), vec3(dot(vC, w1) + dot(vD, w2)), clamp((c - .08) / .82, 0., 1.)), 0.); key *= mix(vec3(1.), sqrt(max(key, vec3(.02))), CRISP * 2.); key *= clamp(1. + 1.3 * (dot(N, uKey) - k2), .5, 1.6); key = max(key, most(key) * mix(.2, .85, fair)); // eight weights are not exact: no colour may drop out, or a white petal gets red spots
        #ifdef PACK
        sun = mix(FILL, 1., sun); hid = mix(1., sun, .85);
        key *= mix(1., clamp(.45 + .8 * k2, .3, 1.25), vP.w); // a bead is round, but the light it has is that of a flat petal
        #endif
        vec3 light = mix(TINT * (1. + .14 * soft), FAIR, fair) * e * (day * SUN * key * hid + air * SKY * sky) * crowd; light = min(light, vec3(dot(light, lead))) * mix(mix(mix(HEART, OPEN, LOOSE), .86, fair), 1., smoothstep(0., .5, late)); float shade = 1. - smoothstep(0., mix(.8, 1.15, fair), light.r), mid = (1. - smoothstep(0., mix(.5, .8, fair), late)) * HUE; // a rose sends back most of its own colour, mostly red: other light than that can only lose, or a fold turns grey
         { float up = max(most(light), 1e-3); light *= mix(1., inversesqrt(up), mix(LIFT, .48, fair) * (1. - smoothstep(0., 1., up))) * mix(1., pow(min(up * 1.4, 1.), DROP), CURL * (1. - smoothstep(.12, .5, late))); } // all three alike, or a fold turns grey // petals are thin: a fold is never as dark as one bounce of light makes it
        light *= mix(1., LOUD, CURL); vec3 lit = c * light; float m = max(most(lit), 1e-4), through = smoothstep(.1, -.5, k2) * min(key.g, 1.) * hid, dark = max(max(shade, .8 * through), mid);
        lit = m * pow(lit / m, vec3(1. + FOLD * (1. - .35 * LOOSE) * mix(BLUSH, 1., smoothstep(0., .5, late)) * dark * (1. - .5 * soft))) * (1. + (.35 + .3 * vein.b) * through) * mix(vec3(1.), GOLD, dark * fair * mix(max(BLUSH, .8 * LOOSE), 1., smoothstep(0., .5, late))); lit *= 1. + RIML * smoothstep(.72, 1., away) * (.4 + slow) * min(key.g * 1.5, 1.); lit += c * root * mix(.15, .29, fair) * mix(GLOW, 1., smoothstep(0., .5, late)) * shade * shade * crowd; lit = max(lit, most(lit) * min(c / most(c), vec3(.07, .07, .16))); lit *= mix(vec3(1.), OCHRE, yel * (1. - smoothstep(.12, .62, most(lit)))); lit *= mix(1., DIM, smoothstep(.2, .8, most(lit))); lit.b = mix(lit.b, min(lit.b, lit.g * SCARLET), smoothstep(.15, .06, max(vOwn.g, vOwn.b) / vOwn.r)); { float w = most(lit); lit = mix(lit, w * (1. + WARM * (1. - smoothstep(.04, .42, w))) * pow(lit / w, vec3(1., 1.08, 1.2)), (1. - smoothstep(.12, .5, late)) * smoothstep(.15, .7, shade) * (1. - fair)); } // the walls of the heart see no window: warm there, not mauve, and never a black hole. // deep, never neon // light that came through petals, or out of a fold, has their colour: never grey
        #ifdef PATS
        { lit *= pow(clamp(e.g * 1.15, .05, 1.), CLEFT); float w = most(lit); vec3 own = WHITES * mix(FOLDS, vec3(1.), smoothstep(.12, .72, w)); lit *= mix(vec3(1.), mix(own, own.g * vOwn / max(vOwn.g, .01), smoothstep(0., .06, vOwn.b - vOwn.r)), fair); w = max(most(lit), 1e-4); lit = w * pow(lit / w, vec3(mix(RICH, 1., fair))); } // measured flower by flower against the Blender picture of 4173: white is cream with a little green, and warm in its folds; an icy blue one stays blue
        #endif
        float ne = max(dot(N, E), 0.), graze = (1. - ne) * (1. - ne) * (1. - ne), glint = max(dot(N, normalize(uKey + E)), 0.), g8 = glint * glint; g8 *= g8; g8 *= g8; glint *= g8;
        lit += (day * .055 * glint * min(light.r, 1.2) * hid + air * .1 * graze * min(light.r, 1.) * mix(root, vec3(1.), .25) * (1. - .8 * shade)) * crowd * (.6 + .8 * slow);
        #ifdef BELL
        #define BELLKH .25 /* round 27: how much of that extra cream is left in the DEEPEST shade of a white eustoma. 1 was khaki there; now a softer warm grey-cream, the depth is the same */
        #define CFOOT 1.
        #ifdef DAISY /* round 27, the chamomile: its OWN light answer, on its own bake. Narrow petals that lie open get far more sky than the inside of a bell */
        #undef BELLA
        #define BELLA .75
        #undef BELLC
        #define BELLC 1.2
        #undef BELLN
        #define BELLN .66
        #undef BELLS
        #define BELLS .7
        #undef BELLF
        #define BELLF .26
        #undef BELLQ
        #define BELLQ .16
        #undef BELLM
        #define BELLM .4
        #undef BELLBW
        #define BELLBW 1.8
        #undef BELLWD
        #define BELLWD .5
        #undef BELLKH
        #define BELLKH 1.
        #undef BELLCAP
        #define BELLCAP .92
        #undef BVQ
        #define BVQ .9
        #undef CFOOT
        #define CFOOT (.3 * smoothstep(.2, .05, vLeaf.y)) /* only a hint of green-yellow at the very root */
        #endif
        { /* the last word on an eustoma (round 26): its OWN light answer. Brightness is the bake's own light (l: how much sky and bounced light a point gets, .24 in the middle, .8 wide open), the lamp's side, the cast shadow and the row; nothing of the rose's light chain, which answers half as strong again in the builder as on a flower alone and pressed every petal against the ceiling. Blotches, dust and flaws go into the paint BEFORE the ceiling. Nothing is brighter than the dot */
          vec3 dd = max(vOwn, vec3(1e-3)) / most(vOwn), hd = max(vHeart.rgb, vec3(1e-3)) / most(vHeart.rgb); float tp = most(vOwn), strong = smoothstep(.45, .75, 1. - min(dd.r, min(dd.g, dd.b))), dark = smoothstep(.75, .35, tp), blue = step(dd.r, dd.b), inn = 1. - smoothstep(0., .55, late);
          #ifdef DAISY
          inn = 0.; /* its petals are numbered head by head, not row by row */
          #else
          inn = .8 * (1. - smoothstep(.1, .42, vP.z)) * (1. - bSide); /* round 35: a stem now carries three heads, numbered one after the other: the inner rows are those near the axis of the main head */
          #endif
          float open = pow(clamp(l.g / BELLA, 0., 1.), BELLC), form = smoothstep(-.35, .75, dot(N, uKey)), pale = (1. - strong) * (1. - fair), body = smoothstep(.95, .3, away), fl = mix(mix(BELLFC, BELLFD, dark), BELLF, fair) + BGLOW * mix(1., .45, fair * (1. - bPico)) * (inn + .4 * bSide), sA = open * mix(BELLS, mix(BELLN, 1., form), sun) * /* 29 Dec: turned away OR in a cast shadow, not both times each other */ mix(BELLIN, 1., 1. - inn) * crowd, t = smoothstep(.15, .85, sA);
          float px = vHeart.w > .5 ? vLeaf.x : 1. - vLeaf.x, hp = (pat.b - .5 * (texture(uPat, vec3(px + .02, vLeaf.y, WHICH)).b + texture(uPat, vec3(px - .02, vLeaf.y, WHICH)).b)) * smoothstep(BVFAR, BVNEAR, wide) * smoothstep(.02, .1, min(px, 1. - px)) * mix(.1, 1., smoothstep(.2, .45, r1)) * (.4 + 1.2 * slow); /* fine long veins, drawn in the pattern texture: uneven along a petal, one petal in four nearly without, seen at twice the size, gone at normal size */
          float big = texture2D(uTex, vec2(vLeaf.x * .5 + r1 * 5., vLeaf.y * .4 + r2 * 9.)).g - .5, sm = texture2D(uTex, vec2(vLeaf.x * 2.6 + r3 * 4., vLeaf.y * 2.1 + r1 * 7.)).r - .5, turn = fract(r1 * 7.31) * 2. - .75, lotf = fract(vHeart.w * 31.7), warm = fract(vHeart.w * 17.3) - .5; /* the garden rose's blotches, at this petal's size */
          float rimz = smoothstep(.8, 1., away), v = (fl + (1. - fl) * sA) * (1. + .12 * rimz * t + BRIMV * strong * smoothstep(.72, .98, away) * (.6 + .8 * slow)) * (1. - BELLQ * bOne) * (1. - .12 * pale * body) * (1. + BVQ * hp) * (1. + BELLM * (.4 * big + .3 * sm + .15 /* round 35: .5 drew fourteen stripes along every petal */ * (bFb - .5) * smoothstep(.1, .5, vLeaf.y))); /* fl: paper-thin petals, no fold is black; a dark tone keeps more so that violet stays violet. BELLQ: neighbours differ */
          vec3 hue = pow(dd, vec3(1. + BELLD * (1. - t) + BELLI * inn * (1. - strong) /* round 37: a pale tone glows deeper inside, a violet one is deep enough already */ - .35 * strong * smoothstep(.72, .98, away) + .3 * (bOne - .3) * strong + BLD * pale * (body - .25) + .5 * (bOne - .4) * pale /* round 40: blush was pale and flat: deeper in the body of a petal and towards the heart, paler at the rim, petal by petal */ + .45 * strong * (.55 - away) /* round 36: a strong tone runs from deep in the body of a petal to lighter at its rim, never one flat purple */)) * mix(vec3(1.), mix(vec3(1., .955, .935), vec3(.97, .95, 1.), blue), (1. - t) * (1. - fair)) * mix(vec3(1.), vec3(.99, .945, 1.), pale); /* coloured: the dot in the light, deeper inside and in the shade, pink warmer there; a strong tone (violet) in two or three depths, petal by petal */
          vec3 wh = mix(vec3(1., .95, .82), vec3(1., .975, .895), t) * mix(mix(vec3(1., .985, .95), vec3(.99, 1., .985), bOne), mix(vec3(1., .97, .90), vec3(.975, 1., .965), bOne), 1. - bPico) * mix(vec3(1.), vec3(.985, .97, .80), .45 * inn); /* white: warm ivory in the light, deeper cream in the shade and in the inner rows, never mint, never neutral grey */
          #ifdef DAISY
          wh = mix(vec3(.95, .962, .965), vec3(1., .978, .925), t) * mix(vec3(1., .99, .97), vec3(.99, 1., .99), bOne); /* a chamomile: faint warm ivory in the light, cooler and greyer in the shade, never khaki */
          #endif
          vec3 paint = mix(hue * tp, pow(wh, vec3(1. + BELLWD * (1. - sA) * mix(BELLKH, 1., smoothstep(0., .5, sA)))) * tp * mix(vec3(.97), .9 * mix(vec3(.89, .90, .82), vec3(1.), t), 1. - bPico), fair); /* round 40 (the plain white only, a picotee keeps its tone): a white one a step darker, warm grey-green deep between the petals, each petal its own tone: clean ivory read as plastic */ /* BELLWD: a white petal has MORE colour in its shade, towards yellow, never grey */
          paint = mix(paint, vec3(dot(paint, vec3(.3, .6, .1))), BELLDU * (1. - fair) * (1. - inn)) * vec3(1.02 + .04 * warm, 1., .97 - .08 * warm * (1. - .5 * fair)); /* dust, and each flower a breath warmer or cooler */
          paint = pow(max(paint, vec3(1e-3)), vec3(1. + BELLB * mix(1., BELLBW, fair) * mix(1., .5, dark) * (.3 + clamp(turn * (vLeaf.y - .45) + 1.6 * big + .8 * sm, -.3, .8)) + BELLL * lotf * (1. - .5 * fair))); paint = pow(paint, vec3(1. + BVR * vein.r * (1. - .5 * fair))) * (1. - .2 * vein.r * fair); paint = flawed(paint); /* blotched, most deeper at the rim, some at the foot; streaks from the foot, a bruise here and there */
          float old = BELLO * step(mix(.8, .66, fair * (1. - bPico)), r3) * step(.25, late) * smoothstep(.72, .9, away + .07 * (bFb - .5)) * (.45 + .55 * smoothstep(.2, .45, texture2D(uTex, vec2(vLeaf.x * 1.3 + r1 * 5., r2 * 3.)).g)); /* one petal in six has a stretch of rim that has begun to go brown */
          paint = mix(paint, pow(hd, vec3(1. + .3 * (1. - t))) * BANDV * (.9 + .25 * slow), bBand); paint = mix(paint, mix(vec3(.60, .70, .30), vec3(.76, .80, .46), fair), mix(.72, .6, fair) * bFoot * CFOOT);
          #ifndef DAISY
          paint = mix(paint, mix(vec3(.50, .68, .28), vec3(.70, .79, .42), fair) * tp, BUDG * bBud * (1. - .75 * smoothstep(.35, .95, vLeaf.y)) * (.7 + .6 * slow)) * (1. - BUDD * bBud); /* round 35: buds are still green from the foot up, the tip already has the colour, and they are darker than the open head */
          #endif
          paint = mix(paint, paint * vec3(.80, .62, .42), old);
          lit = paint * v; { float mx = max(most(lit), 1e-4), cap = tp * BELLCAP, kn = .8 * cap; lit *= (mx < kn ? mx : kn + (cap - kn) * (1. - exp(-(mx - kn) / (cap - kn)))) / mx; } /* the ceiling comes last: a soft shoulder under the dot */ }
        #endif
        #ifdef RANUN
        { /* the last word on a ranunculus, against the photo: lit petals are the colour of the dot (an orange one is yellow-orange), only the shade and the foot go deep, in the same hue and never to red or brown; thin rims are lighter; a white one is cream with a cool grey-green shade. Nothing is brighter than the dot */
          vec3 f0 = shaded(tuned(flawed(lit), vOwn), sun), dd = vOwn / most(vOwn); float tp = most(vOwn), mm = max(most(f0), 1e-4), lum = smoothstep(.1, .8, mm / tp), rimz = smoothstep(.8, 1., away) * smoothstep(.2, .6, late); vec3 qq = f0 / mm;
          mm *= mix(mix(RGAIN, 1.1, yel), RGAINW, fair) * mix(mix(RLIFT, RLIFTW, fair), 1., lum) * (1. + .07 * rimz); float cap = tp * mix(1., .95, fair), kn = .68 * cap; mm = cap * pow(mm / cap, 1.3); /* the gain alone made it flat: the shade between the rows stays deep */ mm = mm < kn ? mm : kn + (cap - kn) * (1. - exp(-(mm - kn) / (cap - kn)));
          float open = smoothstep(.03, .6, l.g), strong = smoothstep(.56, .76, 1. - min(dd.r, min(dd.g, dd.b))), s07 = clamp(mm / cap, 0., 1.), rw7 = mix(mix(RROWP, RROW, strong), 1.1, smoothstep(0., .8, open)), s = pow(pow(max(s07, .02), -4.) + pow(rw7, -4.), -.25), gr7 = smoothstep(.3, .95, vLeaf.y), rm7 = smoothstep(.82, 1., away) * smoothstep(.15, .5, late), ln7 = min(line, 1.), fm7 = smoothstep(-.3, .7, dot(N, uKey)), one = fract(sin(PID * 91.7) * 43758.5), second = dd.r + dd.g + dd.b - 1. - min(dd.r, min(dd.g, dd.b)) /* strong, .3 to .8 until round 16: blush counted as a quarter strong and peach as two thirds, they turned dusty rose and terracotta in any light but the builder's */, under = max(RTOP - .15 * (1. - strong) - s, 0.), turn = (min(RTURN * under * under / (under + .07), RDEEP) * mix(1., .6, 1. - strong) + RFOOT * (.4 + 1.2 * one) * (1. - .75 * smoothstep(.3, 1., away))) * smoothstep(.08, .5, second) * mix(.22, 1., strong) * (.8 + .4 * one), pale = (1. - strong) * (1. - fair), rimk = 1. - smoothstep(.8, .97, away) * max(pale, fair); turn = (turn + (RBODY * (1. - gr7) + RVEINS * (ln7 + vein.r) + RFORM * (1. - fm7) + .5 * (slow - .5)) * strong * smoothstep(.08, .5, second) * (1. - rm7) + (RPALE * (1. - open) * (.8 + .4 * one) + RPFOOT * (1. - gr7) + RVEINS * ln7 + RFORM * (1. - fm7) + .4 * (slow - .5)) * pale) * mix(1., rimk, .7) - RRIM * rm7 * (1. - fair); /* round 17: s is the light held down by the bake's occlusion (rw7): in a bouquet the light is half as strong again as on a flower alone and half the flower sat on the cap, one flat colour. gr7: deeper to the foot. rm7: the thin rim is lighter. ln7: faint veins */ // open: how much sky this point of the petal sees, straight from the bake: in the builder's strong light s is near 1 everywhere, and a pale or white flower was one flat colour. rimk: a dry rim kept its brown hue at lifted brightness, thin yellow and red arcs from above. strong: a pale one (blush, peach) has little colour to deepen, it turns later and less: at full strength it went coral and terracotta. one: each petal turns a little sooner or later. second: a wine or raspberry one has no second colour to lose, it would go scarlet
          vec3 hue = mix(pow(dd, vec3(mix(.85, 1., strong) + turn)), qq, RKEEP * (1. - .7 * pale) * rimk); float pk7 = pale * (1. - smoothstep(.03, .1, dd.g - dd.b)), tk7 = .4 + .6 * min(turn, 1.); hue.b *= 1. - RWARM * (pale - pk7) * min(turn, 1.); hue.g *= 1. - .07 * pk7 * tk7 * (.5 + one); hue.b *= 1. + .11 * pk7 * tk7 * (.5 + one); /* round 19: pk7 a pale pink one, its dot is salmon and its shade went brick */ // under: a soft start, a hard one drew a line where the turn began. .85: the film deepens a pale colour once more. A pale one keeps less of the baked colour (it was the dust in it) and its shade leans warm
          float px7 = vHeart.w > .5 ? vLeaf.x : 1. - vLeaf.x, hp7 = (pat.b - .5 * (texture(uPat, vec3(px7 + .03, vLeaf.y, WHICH)).b + texture(uPat, vec3(px7 - .03, vLeaf.y, WHICH)).b)) * smoothstep(RVFAR, RVNEAR, wide) * smoothstep(.02, .1, min(px7, 1. - px7)); float gk7 = 1. - smoothstep(.03, .24, late); /* round 19: the glow reached two thirds of the rows */ vec3 wh = mix(RSHADE, RCREAM, open) * mix(RWFOOT, vec3(1.), gr7) * (1. - .05 * ln7); wh = mix(wh, RGLOW, gk7) * mix(vec3(1., .985, .95), vec3(.985, 1., .995), one); hue = mix(hue, dd * wh, .85 * fair); float bg7 = (1. - smoothstep(0., .14, late)) * (1. - fair) * mix(1., .45, smoothstep(.45, 1., away)); { vec3 g7 = mix(hue, vec3(.84, .88, .34), .42 * bg7); float s0 = 1. - min(hue.r, min(hue.g, hue.b)) / most(hue), s1 = 1. - min(g7.r, min(g7.g, g7.b)) / most(g7); hue = most(g7) * max(1. - (1. - g7 / most(g7)) * mix(s0, .61, .42 * bg7) / max(s1, 1e-3), 0.); } /* round 22: by hue, the saturation kept: mixed straight, orange and green met in a grey, smoky ring */ /* round 21: the first one or two rows of a coloured one are half green, as round its bud in the photo */ float pk8 = pk7 * smoothstep(0., .1, dd.r - max(dd.g, dd.b)); hue.g *= 1. - .06 * pk8; hue.b *= 1. + .1 * pk8; /* a pale pink one: cool pink, not salmon (hue only) */ // a white one: cream in the open, warm grey between the rows, a yellow-green glow in the heart, each petal a breath warmer or cooler. (This line was dead in round 15, behind the comment above: the white one was paper)
          mm = cap * mix(RALL * mix(1., .93 + .11 * one, pale) * pow(s, mix(RVAL, RVALP, pale)) * mix(mix(RGAP, .92, pale), 1., smoothstep(.05, .45, s)) * mix(1., mix(RPGAP, 1., open), pale) * mix(mix(RBODYV, .92, pale), 1.06, max(rm7, gr7 * gr7)) * (1. - .05 * ln7) * mix(.86, 1., fm7), 1.22 * pow(mix(s07, s, .5), .4) * mix(.86, 1., fm7) * mix(mix(RWGAP, 1., gk7), 1., open) * (.95 + .07 * one) * mix(.78, 1., smoothstep(.3, .95, away)), fair); // a white one keeps more of its shade: it has nothing else
          mm = min(mm * (1. + .18 * bg7) * (1. + RVQ * hp7 + .05 * rm7 * (slow - .3)), cap); /* round 22: the fine long veins are drawn in the pattern texture (blue); hp7 is what stands out from its two sides. Seen at twice the size, gone at normal size (wide). Never above the dot */ gl_FragColor = vec4(film(hue * mm), 1.); if (vP.w > 2.25 && vP.w < 2.35) gl_FragColor = vec4(mix(vec3(.52, .6, .17), vec3(.44, .56, .16), fair) * (.72 + .4 * s07), 1.); /* the eye, round 19 */ }
        #elif defined(BELL)
        gl_FragColor = vec4(film(lit), 1.);
        #else
        gl_FragColor = vec4(film(shaded(tuned(flawed(lit), vOwn), sun)), 1.);
        #endif
        #include <colorspace_fragment>
        return;
      }
      #endif
      float t = vP.x, x = abs(vLeaf.x - .5) * 2., ao = vP.z, thin = 1., bump = 0., bloom = 0., own = step(vP.w, 1.5), pass = 0., shine = 1.; vec3 c = uColor, inner = vec3(1.);
      #ifdef PETAL
        float h1 = fract(vP.w * 7.3), h2 = fract(vP.w * 13.7), near = smoothstep(.05, .012, fwidth(vLeaf.x) * vWide);
        vec4 g = texture2D(uTex, vec2(vLeaf.x * vWide * .7 + vP.w * 3.7, t * .8 + vP.w * 5.3 + vHeart.w));
        float vein = texture2D(uTex, vec2((vLeaf.x - .5) * vWide * (1.5 - .5 * t) + vP.w * 1.7, t * .35 + vP.w * 2.9)).r * uSkin.w, out_ = max(t, x * smoothstep(.25, .6, t)), rim = smoothstep(.35, 1., out_), edge = smoothstep(.86, 1., out_);
        vec2 fine = texture2D(uScan, vec2((h1 > .5 ? vLeaf.x : 1. - vLeaf.x) * vWide + h2 * (1. - vWide), t * .97 + .015)).rg; float line = fine.r * mix(.45, 1., min(uSkin.w, 1.)), rip = fine.g - .5; line *= mix(1., .55, uShop); vein *= mix(1., .6, uShop); // veins that fan out from the foot, and the ripple between them
        inner = max(vHeart.rgb, vec3(1e-3)) / max(max(vHeart.r, 1e-3), max(vHeart.g, vHeart.b));
        c = mix(max(vHeart.rgb, vec3(1e-3)), max(vOwn, vec3(1e-3)), smoothstep(0., 1., vP.y * .62 + t * .72 - .1 + (g.g - .5) * .24 + (vHeart.w - .5) * .2 + (h1 - .5) * .2)); // the heart is deep, the outer petals pale, each a little of its own
        c = pow(c, vec3(1.04 + .3 * (h2 - .5) + .16 * vein * (1.2 - t) + .85 * (1. - uSkin.z) * smoothstep(.72, 0., t) + .55 * line - .3 * rip)) * (.86 + .24 * h1) * mix(vec3(1.05, .965, .95), vec3(.96, 1.015, 1.05), h2);
        c = mix(c, vec3(.88, .86, .56), uSkin.z * smoothstep(.5, .02, t));                       // a pale foot
        c = mix(c, sqrt(c) * .9 + .06, uSkin.y * rim * rim * (.6 + .5 * g.g));                   // a pale rim that melts into the petal
        float tired = step(.84, h1) * smoothstep(.62, 1., out_) * smoothstep(.52, .78, g.g + .25 * g.a); c = mix(c, c * vec3(.74, .56, .42) + vec3(.05, .028, .01), .62 * tired * own); // some outer petals have a bruised, drying edge
        c = mix(vec3(.1, .2, .045) * (.7 + .6 * t), c, own); if (vP.w > 2.9) c = vec3(.66, .43, .07); if (vP.w > 2.25 && vP.w < 2.35) c = (vec3(.30, .35, .085) * mix(vec3(1.), max(vOwn, vec3(1e-3)) / max(max(vOwn.r, 1e-3), max(vOwn.g, vOwn.b)), .2)); /* round 21: the eye of a ranunculus is a small light yellow-green bud (it was nearly black: a hole) */
        #ifdef DAISY
        if (vP.w > 2.9) { float gr = clamp((vP.w - 3.05) / .25, 0., 1.), nk = dot(normalize(vN) * (gl_FrontFacing ? 1. : -1.), uKey); vec3 yc = mix(vec3(.92, .56, .05), vec3(.64, .66, .13), gr) * mix(.8, 1.1, fract(vP.w * 73.)); /* the dome of a chamomile: every small tube is there, orange-yellow and open at the foot, greener and closed at the top (its kind says how green), dark at its own foot (vP.z) */
          gl_FragColor = linearToOutputTexel(vec4(film(yc * pow(clamp(vP.z, .2, 1.1), 1.4) * (.6 + .4 * clamp(nk * .8 + .35, 0., 1.)) * 1.), 1.)); return; }
        #endif
        #ifdef BELL
        if (vP.w > 2.9) { gl_FragColor = linearToOutputTexel(vec4(film((vP.w > 3.2 ? vec3(.97, .86, .38) : vec3(.96, .82, .30)) * (.5 + .45 * abs(dot(normalize(vN), uKey)))), 1.)); return; } /* the heart of an eustoma. Stigma and anthers: small, pale yellow, lit simply (as petals they came out as brown lumps) */
        if (vP.w > 2.25 && vP.w < 2.35) c = vP.w > 2.305 ? vec3(.27, .40, .14) : vec3(.42, .58, .22); /* the floor of the throat is deep green, the pistil paler */
        #endif

        float vary = texture2D(uTex, vec2(vLeaf.x * .33 + vP.w * 9.1, t * .4 + vHeart.w * 3.)).g; c *= .9 + .2 * vary; c = pow(max(c, vec3(1e-4)), vec3(1.) + (vary - .5) * vec3(.05, .3, .22)); shine = .35 + 1.3 * vary * g.g; // a petal is never one flat colour, nor shines the same all over
        bump = (vein * .3 + g.g * .9 + (line * 1.1 + rip * 1.5) * mix(.3, 1., near) + vWave * 2.4) * own * mix(.4, 1., near); if (uShop > .5) bump = ((line * .8 + rip * .7 + vein * .5) * near + g.g * .5) * own;  thin = (.34 + .6 * rim + .7 * edge) * (1. - .3 * line);
        #ifdef PEEL
        out_ = 0.; inner = vec3(1.);
        if (vP.w < .7) { float fine2 = smoothstep(.09, .03, length(fwidth(vRaw)) * 1.4), pit2 = pores(vRaw * 15.) * fine2, big = texture2D(uTex, vRaw.xz * .35 + vHeart.w).g; c = mix(vOwn, vHeart.rgb, .35 + .5 * big) * vec3(1.12, 1.32, 1.1); c *= 1. - .09 * pit2; c = mix(c, vec3(.5, .46, .05), .35 * smoothstep(.62, .84, vRaw.y)); bump = -pit2 * 2.2 + big * 1.2; thin = .15; shine = 1. - .5 * pit2; } // peel: hundreds of small pores, a breath of green round the star
        else if (vP.w < .9) { float r = length(vRaw.xz), a = atan(vRaw.z, vRaw.x) * 1.5915 + vHeart.w * 3., k = abs(fract(a) - .5) * 2., skin2 = smoothstep(1. - .055 / max(r, .12), 1. - .02 / max(r, .12), k), pulp = texture2D(uTex, vec2(a * .9, r * .5)).r; c = mix(vec3(1.15, .47, .06) * (.8 + .5 * pulp), vec3(1.05, .84, .56), max(skin2 * .85, max(smoothstep(.1, .06, r), smoothstep(.86, .9, r)))); c = mix(c, vec3(1., .42, .04), smoothstep(.955, .975, r)); bump = pulp * 2. - skin2 * 2.; thin = .5; shine = 2.2; } // the cut: slices, white skin between them, a thin rim of peel
        #endif
      #endif
      #ifdef LEAF
        vec4 g = texture2D(uTex, vec2(vLeaf.x, vLeaf.y * .98 + .01)), q = texture2D(uTex, vLeaf * .6 + vP.w * 3.1 + vHeart.w);
        float sprig = step(1.5, vP.y), young = clamp(vP.y - 2., 0., 1.), lay = min(vP.y, 1.), rib = smoothstep(mix(.075, .06, sprig), mix(.02, .012, sprig), x) * step(vP.w, 3.5) * smoothstep(1., .7, t), dusty = 1. - lay, nerve = 0.;
        c = mix(vHeart.rgb, vOwn, smoothstep(.1, .9, q.g + (t - .5) * .5)) * (.82 + .36 * fract(vP.w * 5.1)); float cell = texture2D(uScan, vec2(vLeaf.x, vLeaf.y * .96 + .02)).b * 2. - .92; c *= max(.3, 1. + .75 * cell * (1. - .8 * sprig)); // the net of veins of a real leaf; on a sprig only a hint of it
        
        c = mix(c, c * vec3(1.5, .85, .7), smoothstep(.8, 1., x) * .5 * lay * (1. - sprig));                    // the edge of a young leaf is a little red
        if (!gl_FrontFacing) c = mix(c, vec3(dot(c, vec3(.3, .6, .1))) * vec3(1.15, 1.45, .95) + .025, .65); // the underside: paler and greyer
        if (sprig > .5) { // a sprig leaf: side veins as fine pale lines that curve to the edge, every leaf its own green, the young ones lighter and yellower, here and there a yellow edge or a brown spot
          float h1 = fract(vP.w * 7.3), h2 = fract(vP.w * 13.7), s = (t - .08) * 7.5 - 1.9 * pow(x, .8) + (vLeaf.x > .5 ? .5 : 0.) + h1, wv = fwidth(s), tw = fwidth(t) * 26.; if (x > 1. - .075 * (1. - fract(t * 26. + h1)) * smoothstep(.9, .4, tw) * smoothstep(.12, .22, t) * smoothstep(1., .92, t) || (h2 > .7 && length(vec2((1. - x) * .35, t - .4 - .3 * h1)) < .035)) discard; /* fine teeth that point to the tip, and on some leaves a nick */ nerve = smoothstep(.06 + wv, wv * .5, abs(fract(s) - .5)) * smoothstep(.6, .25, wv) * smoothstep(1., .7, x) * smoothstep(.08, .16, t);
          c *= 1.25 * mix(vec3(.76, .93, 1.14), vec3(1.13, 1.07, .76), fract(vP.w * 7.3 + vHeart.w * 5.3)); /* its own green: no two leaves of a bouquet the same, the sprig's number goes in */ c = mix(c, c * vec3(1.3, 1.36, .92) + vec3(.01, .03, 0.), young * .5);
          c = mix(c, vec3(.5, .46, .12) * (.7 + .6 * q.g), smoothstep(.55, 1., x + (q.g - .5) * .6) * step(.86, h2) * .35); c = mix(c, vec3(.12, .09, .04), smoothstep(.82, .88, texture2D(uTex, vLeaf * 1.7 + h1 * 5.).g) * step(h2, .14) * .5);
          c = mix(c, c * 1.3 + vec3(.05, .07, .02), nerve * .45); }
        c = mix(c, c * 1.5 + vec3(.07, .09, .03), rib * mix(.8, .5, dusty));
        bloom = dusty * smoothstep(.1, .75, q.g + q.a * .2); c = mix(c, vec3(.47, .58, .54), bloom * .55); // the white dust of eucalyptus, rubbed off here and there
        c = mix(c, vec3(.16, .1, .035), step(3.5, vP.w)); bump = (g.b * .3 - cell * 1.1) * mix(1., .35, bloom) * (1. - .85 * sprig) - rib * mix(.8, .5, sprig) - nerve * .25; thin = .7 - .4 * rib + .25 * sprig;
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
        if (gl_FrontFacing && vBack > 0.) ao = vBack; if (vP.y < .5 && gl_FrontFacing) discard; // the hem folded under is seen from below only: where a sheet stands up it came through as white chips
        thin = uSkin.y; pass = uSkin.z; ao = mix(1., ao, uSkin.w > 0. ? .7 + .2 * uSkin.w : .48); vec2 at = vLeaf * vec2(7., 1.1); float fold = texture2D(uTex, at).r + .45 * texture2D(uTex, at * 2.7 + .3).r; c *= .95 + .05 * fold; bump = fold * uSkin.x; if (uSkin.w > 0.) { vec3 fibre = texture2D(uScan, vLeaf * vec2(5., 1.6)).rgb; float grain = dot(fibre, vec3(0.50)); c *= uSkin.w == 1. ? fibre : vec3(mix(1., grain, uSkin.w)); bump += grain * 1.2; }
      #endif
      vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.), E = normalize(cameraPosition - vW), dx = dFdx(vW), dy = dFdy(vW), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1);
      N = normalize(abs(det) * N - sign(det) * .0035 * (dFdx(bump) * r1 + dFdy(bump) * r2));
      float low = .05, least = .45, sun = sunny(), kd = dot(N, uKey), bd = dot(N, uBack);
      #ifdef STEM
        low = .5; least = .85; sun = max(sun, .3); // between the stems it is airy: each keeps its own light side and dark side
      #endif
      #ifdef SHEET
        if (gl_FrontFacing) { low = .6; least = .8; } // the outside of a wrapping is in the open, however near the stems it lies: kraft went black over its ribbon
      #endif
      #ifdef LEAF
      if (uShop > .5) { // waxy on top, paler below, and yellow where the light comes through
        float crowd = clamp(ao * vNear * mix(.34, 1., vDeep) * mix(.6, 1., vSide), 0., 1.), in_ = mix(crowd, 1., LEAFAIR * smoothstep(.03, .3, crowd)) /* see LEAFAIR: light between the heads, none in the deepest gaps */, k2 = dot(N, uKey); vec3 wax = reflect(-E, N), lit2;
        c = pow(c, vec3(.9)) * mix(vec3(1.), mix(vec3(1.2, 1.05, .85), mix(vec3(1.48, 1.12, .75), vec3(1.3, 1.1, .8), sprig), fract(vP.w * 9.7 + vHeart.w * 3.)), smoothstep(.4, .62, 1. - min(c.r, c.b) / c.g)); // grey-blue leaves stay grey-blue
        lit2 = c * vec3(1., .96, .9) * 1.35 * smoothstep(-.25, 1., k2) * mix(.12, 1., sun) * (.4 + .6 * in_) + folded(.35 + .65 * in_, c) * mix(.35, 1., in_) * vec3(.96, .99, 1.02) * .8 + pow(c, vec3(1.35)) * mix(vec3(1.5, 1.35, .5), vec3(2.6, 2.5, .45), sprig) * thin * smoothstep(-.1, mix(1., .55, sprig), -k2) * in_; /* light through a leaf: a sprig leaf with the sun behind it glows yellow green */
        lit2 += (1. - .8 * bloom) * mix(1., 2.2, sprig) * in_ * (gl_FrontFacing ? 1. : .35) * (vec3(.95, .98, 1.) * .1 * smoothstep(.1, .95, wax.y) * (.35 + .65 * pow(1. - max(dot(N, E), 0.), 3.)) + vec3(1., .97, .9) * .22 * pow(max(dot(wax, uKey), 0.), 9.) * mix(.3, 1., sun));
        gl_FragColor = vec4(film(shaded(lit2, sun)), 1.);
        #include <colorspace_fragment>
        return;
      }
      #endif
      #if defined(PETAL) && !defined(PEEL)
      if (uShop > .5 && vP.w < 2.9) {
        // the petal in daylight: vHeart is its colour deep inside, vOwn at the rim of the outer petals
        float h1 = fract(vP.w * 7.3), h2 = fract(vP.w * 13.7), away = max(t, x * smoothstep(.25, .6, t)), slow = texture2D(uTex, vec2(vLeaf.x * .33 + vP.w * 9.1, t * .4 + vHeart.w * 3.)).g, close = smoothstep(.03, .006, fwidth(vLeaf.x) * vWide);
        vec2 fine = texture2D(uScan, vec2((h1 > .5 ? vLeaf.x : 1. - vLeaf.x) * vWide + h2 * (1. - vWide), t * .97 + .015)).rg;
        vec3 deepc = max(vHeart.rgb, vec3(1e-3)), pale = max(vOwn, vec3(1e-3)); float where = smoothstep(.0, 1., vP.y * .34 + t * 1.15 - .1 + (slow - .5) * .55 + (h1 - .5) * .3 + (vHeart.w - .5) * .12);
        vec4 net = texture2D(uTex, vec2((vLeaf.x - .5) * vWide * (1.7 - .7 * t) + vP.w * 1.7, t * .3 + vP.w * 2.9)); float lines = (fine.r * .6 + net.r * .55) * close;
        #ifdef TIPS
        if (TIPS == 4) { lines *= .3 * smoothstep(.9, .15, t); fine *= .3; away *= away * away; float drift = .8 * (1. - smoothstep(.6, .85, min(pale.r, min(pale.g, pale.b)))); h1 = mix(h1, .5 + .3 * sin(vP.y * 4. + vHeart.w * 6.28), drift); h2 = mix(h2, .5 + .3 * cos(vP.y * 3. + vHeart.w * 9.), drift); where = mix(where, smoothstep(0., 1., vP.y * .34 + t * 1.15 - .1 + (slow - .5) * .3), drift); /* a coloured one: the hue drifts slowly over the flower and does not jump from petal to petal */ } /* a ranunculus petal is smooth and a little waxy: very faint veins from the foot, no paper grain; only the last of a petal is thin and pale, the cups keep their colour */
        #endif
        #ifdef SILK
        lines *= .07 * (1. - .6 * smoothstep(.6, .85, min(pale.r, min(pale.g, pale.b)))); fine *= .25; where = mix(where, 1., .8); /* silk: the lines are a breath of colour and nothing one could feel, and no dark heart: a tulip is the same colour down to its pale foot */
        #endif
        #ifdef BELL
        { float pico = smoothstep(.45, .7, distance(deepc, pale)) * smoothstep(.6, .8, min(pale.r, min(pale.g, pale.b))); where = mix(where, 1. - smoothstep(.72, .93, t + .06 * (slow - .5) + .04 * h1), pico); } /* a white eustoma with a purple rim: the second colour is the rim, not the heart */
        #endif
        c = mix(deepc, pale, where); c = mix(c, pow(c, vec3(mix(.64, .5, smoothstep(.03, .3, min(c.r, min(c.g, c.b)))))), .62 * smoothstep(.5, 1.02, away) * smoothstep(-.1, .6, vP.y + .2 * h1) * (.5 + slow)); // the thin upper part of a petal has the least colour in it
        c = pow(c, vec3(1. + .3 * (h2 - .5) + .22 * lines)) * (.9 + .16 * h1) * (.86 + .26 * slow) * (1.05 - .17 * lines) * mix(vec3(1.02, .985, .97), vec3(.985, 1.01, 1.02), h2);
        if (vP.w > 2.4 && vP.w < 2.6) { c = CORE;
        #ifdef TIPS
        if (TIPS == 4) { vec3 dn = pale / max(pale.r, max(pale.g, pale.b)); c = mix(c, pow(dn, vec3(2.2)) * mix(vec3(.46, .4, .27), vec3(.5, .57, .27), smoothstep(.8, .92, min(dn.r, min(dn.g, dn.b)))), smoothstep(.4, .7, min(dn.r, min(dn.g, dn.b)))); } /* the plug under a pale or white ranunculus showed between the petals from above in its heart colour, fully lit: thin gold arcs in a white one, red ones in blush. It is the deepest gap: dark, in the flower's own hue */
        #endif
        } else if (vP.w > 2.25 && vP.w < 2.35) c = mix((vec3(.30, .35, .085) * mix(vec3(1.), max(vOwn, vec3(1e-3)) / max(max(vOwn.r, 1e-3), max(vOwn.g, vOwn.b)), .2)), vec3(.20, .27, .05), smoothstep(.6, .85, min(pale.r, min(pale.g, pale.b)) / max(pale.r, max(pale.g, pale.b))) * smoothstep(.3, .6, min(pale.r, min(pale.g, pale.b)))); /* the eye of a white or cream ranunculus is green, not black */ else if (vP.w > 1.5) c = vec3(.13, .24, .045) * (.75 + .6 * slow); else c = mix(c, vec3(.86, .87, .6), .3 * uSkin.z + .22 * smoothstep(.3, .0, t) * smoothstep(.5, .9, vP.y)); // the foot of an outer petal is paler and a little green
        float white = 0.;
        if (vP.w < 1.5) { // dusty, deeper, each in its own way: the same line as in the blooms from Blender, above
          float least = min(vOwn.r, min(vOwn.g, vOwn.b)), top = max(vOwn.r, max(vOwn.g, vOwn.b)), even = least / top, fair = smoothstep(.55, .8, even) * smoothstep(.3, .6, least), cool = COOL(vOwn) * (1. - fair), full = max(smoothstep(.55, .85, 1. - vOwn.b / max(min(vOwn.r, vOwn.g), 1e-3)), smoothstep(.34, .2, dot(vOwn, vec3(.3, .6, .1)))), big = texture2D(uTex, vec2(vLeaf.x * .33 + h1 * 5., t * .27 + h2 * 9.)).g - .5, lot = fract(vHeart.w * 31.7) - .5, warm = fract(vHeart.w * 17.3) - .5;
          c = mix(mix(c, vec3(dot(c, vec3(.3, .6, .1))), DUST + .3 * cool + .16 * full) * mix(DULL, MUTE, full) * (1. - .1 * cool), c * mix(vec3(.80, .785, .74), IVOR, smoothstep(.8, .9, even)) * CHALK, fair) * vec3(1.02 + .05 * warm, 1., .95 - .12 * warm * (1. - .5 * fair));
          c = pow(max(c, vec3(1e-3)), vec3(1. + (.7 * clamp((h1 - .4) * (t - .45) + BLOT * big, -.6, .7) + LOT * lot) * (1. - .5 * fair) * (1. - .8 * full))); white = fair;
          c *= mix(vec3(1.), mix(MIDC, vec3(1.), smoothstep(.0, MIDST, vP.y + .25 * (slow - .5))) * mix(vec3(1.), vec3(.86, .74, .50), smoothstep(.55, .8, big + h1 * .35) * smoothstep(.8, 1., away)), fair);
          #ifdef TIPS
          float h3 = fract(vP.w * 29.3), pale2 = smoothstep(.45, .75, even), young = 1. - smoothstep(.05, MIDST, vP.y), end_ = smoothstep(.5, 1.02, t + .22 * (slow - .5)) * (.6 + .4 * h3);
          c = pow(max(c, vec3(1e-3)), vec3(1. + TURNS * .3 * (h3 - .5), 1. + TURNS * .5 * (h2 - .5), 1. + TURNS * mix(1.6, .9, pale2) * (h1 - .5)) * (1. + ((TIPS > 1 ? .12 : .5) * young + (TIPS > 1 ? .18 : .3) * smoothstep(.55, .1, t)) * (1. - .5 * end_) * mix(1., .4, pale2))) * mix(vec3(1.), TIPS > 1 ? vec3(1., .985, .80) : vec3(1., .97, .60), pale2 * max(young, smoothstep(.5, .1, t)) * (1. - .6 * end_));
          vec3 thin2 = pow(c, vec3(.52)); c = mix(c, thin2 * mix(vec3(.95), TIPS > 1 ? vec3(.99, .98, .93) : vec3(.99, .95, .60), pale2), mix(.74, .8, pale2) * (TIPS == 4 ? mix(.12, .45, pale2) : 1.) * end_ * (1. - .15 * young) * (1. - .62 * full * (1. - pale2)));
          #if TIPS == 2 // the open one: thin rims and the backs of the long petals are pale (look.py)
          { float outer = smoothstep(.45, .8, vP.y), rim2 = smoothstep(.6, 1., x) * outer; vec3 tipc = pow(max(c, vec3(1e-3)), vec3(.42)) * .97; c = mix(c, tipc, .55 * rim2 + (gl_FrontFacing ? 0. : .6 * outer)); c = mix(c, tipc, .3 * smoothstep(.55, 1., h3) * outer + .7 * smoothstep(.78, .97, t) * (1. - outer) * smoothstep(.06, .3, vP.y)); c = mix(c, pow(c, vec3(.72)), .45 * (1. - outer) * (1. - pale2)); c = mix(c, mix(vec3(.50, .62, .10), c * vec3(.88, 1., .42), .5), .85 * (1. - smoothstep(.012, .09, vP.y))); } // the dish is the petals' own colour, only a little deeper, round a small yellow-green heart
          #elif TIPS == 3 // the ball: yellow-green buds in the middle, the green goes on into the next rings and into the foot of every spoon
          { float bud = 1. - smoothstep(.02, .24, vP.y + .05 * (h2 - .5)), ring = (1. - smoothstep(.12, .6, vP.y + .1 * (h3 - .5))) * mix(.12, 1., pale2); bud *= mix(.5, 1., pale2); /* only a white one is yellow-green far out; a coloured one keeps a small heart */ c = mix(c, c * vec3(.95, 1., .45), .7 * ring + .3 * smoothstep(.6, .15, t) * (1. - ring) * mix(.15, 1., pale2)); c = mix(c, mix(vec3(.52, .62, .03), c * vec3(.8, .95, .2), .4), .9 * bud * (1. - .35 * end_)); float mouth = smoothstep(.3, .6, vP.y); c = mix(c, pow(max(c, vec3(1e-3)), vec3(.5)) * .98, .5 * smoothstep(.84, .99, t) * mouth); if (gl_FrontFacing) c = mix(c, pow(c, vec3(1.25)) * .9, mouth * smoothstep(.95, .5, t)); } // a pale rim round each mouth, deeper inside the spoon
          #elif TIPS == 4 /* ranunculus: a green heart, greener cups round it, paper-thin pale rims */
          { float bud = 1. - smoothstep(.02, mix(.075, .13, pale2), vP.y + .03 * (h2 - .5)), rim2 = smoothstep(mix(.7, .9, pale2), 1., t) * smoothstep(.1, .3, vP.y); c = mix(c, pow(max(c, vec3(1e-3)), vec3(.55)) * .98, mix(.1, .6, pale2) * rim2); /* on a coloured one only a soft paler zone, or every rim glows as a white ring from above */ /* a coloured one keeps its colour to the rim and has a small dark eye */ c = mix(c, c * vec3(.93, 1., .62), mix(.25, .7, pale2) * (1. - smoothstep(.1, .3, vP.y)) * (1. - bud)); c = mix(c, mix(mix(vec3(.12, .16, .035), vec3(.42, .56, .08), pale2), c * vec3(.8, .95, .3), .35), .92 * bud);
            float gold = smoothstep(.45, .75, 1. - vOwn.b / max(min(vOwn.r, vOwn.g), 1e-3)) * (1. - fair), vn = texture2D(uTex, vec2(vLeaf.x * 5. * (1. - .4 * t) + vP.w * 7.3, t * .08 + h2)).r - .5; c = mix(c, pow(max(c, vec3(1e-3)), vec3(1.32)) * vec3(1.15, .97, .72), .65 * gold * (1. - bud)); /* an orange one is a deep warm marigold, not a peach */ c = pow(max(c, vec3(1e-3)), vec3(1. + .5 * vn * smoothstep(.9, .15, t) * close * (1. - .7 * fair))); /* faint veins fan out from the foot */
            float dp = 1. - smoothstep(.06, .36, gl_FrontFacing ? vP.z : vBack), ft = smoothstep(.8, .25, t) * smoothstep(.12, .35, vP.y); vec3 deep4 = pow(max(c, vec3(1e-3)), vec3(1.7)) * vec3(1.3, .82, .62); c = mix(c, mix(deep4, c * vec3(.86, .84, .76), pale2), clamp(.75 * dp + .45 * ft, 0., .9) * mix(1., .55, pale2) * (1. - bud)); c = mix(c, c * vec3(1.05, 1.1, .9), .6 * smoothstep(.9, 1., t) * (1. - pale2) * (1. - bud)); /* every cup is deepest at its foot and where the next rim covers it: red-orange in an orange one, warm cream in a white one; the rim is a thin yellower line */ }
          #endif
          #endif
          #ifdef SILK
          { /* a tulip petal is silk: the colour is strongest along its middle and goes pale to the edges and the rim, long fine lines run from the foot to the rim, the foot is cream green and never dark */
            float mid = 1. - smoothstep(0., .85, x), rimw = max(smoothstep(.3, 1., x), smoothstep(.55, 1., t)), foot = smoothstep(.3, .03, t + .06 * (slow - .5)), pale3 = smoothstep(.45, .75, even), streak = texture2D(uTex, vec2(vLeaf.x * 6. * (1. - .35 * t) + vP.w * 7.3, t * .09 + h2)).r - .5;
            { float lw = dot(pale, vec3(.3, .6, .1)), lc = dot(c, vec3(.3, .6, .1)); c = mix(c, pale * clamp(lc / lw, .6, 1.15), .7 * (1. - pale3)) * (1. + .22 * smoothstep(0., .1, pale.b - pale.r) * (1. - pale3)); } /* the dust of the shop's other flowers is not on a tulip: it is the colour of its dot */
            c = pow(max(c, vec3(1e-3)), vec3(1. + (.13 * mid * smoothstep(.1, .5, t) + .08 * streak * close - .2 * smoothstep(.6, .1, t)) * (1. - .6 * pale3))); c = mix(c, vec3(.93, .9, .74), .3 * smoothstep(.5, .05, t + .1 * (slow - .5)) * (1. - pale3)); /* streaks one can just see, and the lower half of a petal is paler, down to a cream base: from above that is what tells a tulip from a rose */
            c = mix(c, pow(c, vec3(.5)) * .985, .72 * rimw * (1. - .5 * pale3) * mix(1., .65, smoothstep(.4, .75, 1. - even))); c = mix(c, pow(c, vec3(.78)), .12 * (1. - pale3)); c *= mix(vec3(1.), vec3(1.03, 1., .9), smoothstep(.0, .2, pale.r - pale.b) * smoothstep(.0, .18, pale.b - pale.g)); /* the dot is the lit middle: the whole flower is softer, edges and rim clearly paler, a pink one a little warm */
            c = mix(c, vec3(.80, .82, .56), .8 * foot); c = mix(c, c * vec3(.82, 1., .62), .3 * smoothstep(.55, .12, t) * (1. - foot)); { float lick = step(.62, fract(vP.w * 43.7)) * smoothstep(.75, .85, vP.y) * (1. - smoothstep(.0, .34 + .2 * streak, x)) * smoothstep(.72, .2, t + .15 * (slow - .5)); c = mix(c, mix(c, vec3(.55, .66, .30), .6) * vec3(.9, 1., .8), .55 * lick); } /* a green lick up the back of one or two outer petals */ }
          #endif
          } // white: deeper and greener in the heart (in a hydrangea: from one small flower to the next), here and there an old edge
        float a = gl_FrontFacing ? vP.z : vBack, z = gl_FrontFacing ? vBack : vP.z, crowd = vNear * mix(.3, 1., vDeep) * mix(.62, 1., ONCE(sun)), in_ = pow(clamp(a * 2.5 - .12, 0., 1.), .9) * mix(.8, 1., crowd), out2 = clamp(z * 1.6, 0., 1.) * crowd; crowd = mix(.45, 1., crowd);
        #ifdef BELL
        if (vP.w > 3.2) c = vec3(.90, .84, .40); else if (vP.w > 2.9) c = vec3(1., .86, .26); else if (vP.w > 2.25 && vP.w < 2.35) { float lo = min(vOwn.r, min(vOwn.g, vOwn.b)), hi = max(vOwn.r, max(vOwn.g, vOwn.b)); c = mix(pow(max(vOwn, vec3(1e-3)) / hi, vec3(1.7)) * hi * .62, vec3(.56, .68, .30), smoothstep(.55, .8, lo / hi) * smoothstep(.3, .6, lo)); } /* round 40: the heart is shut; in a coloured one pistil and throat floor showed between the heart petals as green specks, so there they are the petal's own deep colour */ /* the heart of an eustoma: a pale yellow stigma, small yellow anthers, a pale green pistil, threads and throat */
        #ifdef DAISY
        if (vP.w > 2.9) c = mix(vec3(.92, .56, .05), vec3(.64, .66, .13), clamp((vP.w - 3.05) / .25, 0., 1.)) * mix(.8, 1.1, fract(vP.w * 73.)) * pow(clamp(vP.z, .2, 1.1), 1.4) * 1.; /* the dome of a chamomile, as in the other place */
        #endif
        if (vP.w < 1.5) { float ft = smoothstep(.3, .04, t + .08 * (slow - .5)); c = mix(c, vec3(.74, .80, .40), .78 * ft); c = mix(c, c * vec3(.9, 1., .7), .12 * smoothstep(.6, .25, t) * (1. - ft)); c = mix(c, c * vec3(.86, .74, .55), .5 * step(.8, fract(vP.w * 57.3)) * smoothstep(.93, 1., t + .04 * h1)); } /* the throat of an eustoma is green-yellow, and one petal in five has an edge that has begun to go brown */
        #endif
        float k2 = dot(N, uKey), leak = .5 + .7 * smoothstep(.2, 1., away) - .3 * fine.r * close; 
        #ifdef TIPS
        if (TIPS > 1) in_ = mix(in_, 1., TIPS == 2 ? .2 : .38); /* the open chrysanthemum keeps more shade between its rows */
        #endif
        #ifdef SILK
        in_ = mix(in_, 1., .5); leak *= 2.2;
        #ifdef BELL
        in_ = mix(in_, 1., .62); /* a bell of paper: the light is inside it as well, its underside is not a grey cup */
        #endif
        /* where tulip petals lie on each other the shade is soft and coloured, and a thin petal glows */
        #endif
        vec3 shade = folded(in_, c), through = pow(c, vec3(1.15)) * uGloss.z * leak, daylight = vec3(1., .96, .9), air = vec3(.96, .98, 1.03);
        vec3 soft = smoothstep(vec3(-.34) - .3 * c, vec3(1.), vec3(k2)); float pit = smoothstep(.04, .96, a * GAP) * mix(1., .8 + .3 * h1, white); 
        #ifdef TIPS
        if (TIPS == 2) pit = mix(pit, 1., .55 * (1. - smoothstep(.45, .8, vP.y))); // the dish of a white one is not a grey ring
        #endif
        shade = mix(shade, c * mix(PITS, vec3(1.), pit), white);                    // the light goes in at one place and comes out beside it, red the furthest
        vec3 lit2 = mix(shade, c, .35 + .65 * in_) * daylight * 1.02 * soft * mix(.1 * c, vec3(1.), sun);
        lit2 *= mix(.6, 1., crowd); lit2 += shade * air * 1.42 * crowd;
        lit2 += through * (daylight * 1.15 * smoothstep(-.1, .9, -k2) * out2 + air * .5 * out2); // what shines through from the other side
        float graze = pow(1. - max(dot(N, E), 0.), 4.), glint = pow(max(dot(N, normalize(uKey + E)), 0.), 14.);
        lit2 += (daylight * (.075 * max(k2, 0.) + .1 * glint) * sun + air * (.02 + .2 * graze) * in_ * in_) * (.35 + 1.3 * slow) * crowd * (1. - .5 * fine.r * close); // the skin of a petal sends a little white light back before the colour, most of it seen along the petal
        #ifdef SILK
        lit2 += daylight * .3 * pow(max(dot(N, normalize(uKey + E)), 0.), 3.) * smoothstep(.8, .15, x) * smoothstep(.02, .3, t) * (.85 + .3 * slow) * sun * crowd * (1. - .6 * white); /* satin: one soft band of shine down the middle of a petal, not a dot */
        lit2 += pow(c, vec3(.85)) * daylight * .4 * smoothstep(0., .8, -k2) * smoothstep(.15, .7, t) * crowd; /* a petal that stands against the light glows */
        #endif
        lit2 *= mix(1., HUSH * mix(.55, 1., pit), white); // light runs from petal to petal until white has no shade left; an eye wants to see the petals
        #ifdef BELL
        lit2 = mix(lit2, lit2 * vec3(1.17, 1.13, 1.03), white); /* a white eustoma is cream in the light and in the shade, never grey-green */
        #endif
        if (vP.w < 1.5) lit2 = tuned(flawed(lit2), vOwn);
        #ifdef TIPS
        if (TIPS > 1 && vP.w < 1.5) lit2.g = mix(lit2.g, max(lit2.g, lit2.r * .9), .75 * smoothstep(.75, .88, vOwn.g / vOwn.r) * smoothstep(.5, .3, vOwn.b / vOwn.r)); // a lemon one stays yellow in its shade, not amber
        #endif
        gl_FragColor = vec4(film(shaded(lit2, sun)), 1.);
        #include <colorspace_fragment>
        return;
      }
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
      #ifdef SHEET
      lit += c * vec3(.52, .47, .45) * uShop * smoothstep(-.15, .9, -N.y) * mix(.45, 1., dark); // the pale counter lights the paper from below
      #endif
      if (uShop > .5) lit = shaded(pow(max(lit, 0.), vec3(1.03)) * 1.08, sun);
      gl_FragColor = vec4(lit * uWhite, 1.);
      #ifdef SHEET
        if (uSkin.z > .2) gl_FragColor.a = 1. - .2 * smoothstep(.93, 1., t); // one layer of tissue at its edge: what is behind it shows a little
      #endif
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
export const bent = () => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aBend;').replace('#include <project_vertex>', '#include <project_vertex>\n' + SLIDE + ' mvPosition.xyz += mat3(modelViewMatrix) * shift; gl_Position = projectionMatrix * mvPosition;'); }; return m; }; // the shadow of a bent stem is bent too
