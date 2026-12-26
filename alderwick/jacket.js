// The finished jacket on the tailor's dummy. Units here are centimetres: x to the right as you look, y up, z to you, 0 is the middle of the chest.
// Every part is a small grid laid by a function, as a tailor lays a pattern on a body: torso, fronts, lapels, collar, sleeves, pockets. One half is drawn, the other is its mirror.
import * as THREE from 'three';
import { linear, clamp, mix, smooth, spline, wave, LIGHT, LIT, LITE, rng } from './yarn.js';
import { SCAN } from './room.js';

const { sin, cos, abs, min, max, sqrt, hypot, exp, PI, asin } = Math;
// The buttonhole of the film is the lapel's own. One yarn of the film is 1/7.5 cm here, so hole and edge fit; HOLE turns the hole square to the lapel's edge
const SCALE = 7.5, EYE_AT = [4.6, 0.5], YARN = 1 / 24; // YARN: centimetres from yarn to yarn, the same from near and far. In life 0.034: a little bigger here, so that a screen can show the weave
const EDGE = [[14.2, 14.9], [10, 3], [3.4, -6.2]], ROLL = [[-1.8, -13], [6.5, 19.7]]; // the lapel: its outer edge from the point down, and the line it rolls on
const HOLE = (() => { const t = 0.2, P = EDGE, e = [0, 1].map(i => (1 - t) ** 2 * P[0][i] + 2 * t * (1 - t) * P[1][i] + t * t * P[2][i]), d = [0, 1].map(i => 2 * (1 - t) * (P[1][i] - P[0][i]) + 2 * t * (P[2][i] - P[1][i])), l = hypot(...d), out = [-d[1] / l, d[0] / l]; return { out, foot: e, eye: e.map((x, i) => x - out[i] * 1.5), tail: e.map((x, i) => x - out[i] * 3.9), turn: Math.atan2(-out[1], out[0]) }; })();
const FIT = [66, 95, -4.5], VIEW = [0.36, 0.05]; // the last picture: this wide, this high, round this height; seen from this far to the right and above (radians)

// ---------------------------------------------------------------- the body
const table = (ys, vs) => y => { // a smooth line through a few measures
  let i = 0; while (i < ys.length - 2 && y > ys[i + 1]) i++; const s = k => (k <= 0 || k >= ys.length - 1 ? 0 : (vs[k + 1] - vs[k - 1]) / (ys[k + 1] - ys[k - 1])), h = ys[i + 1] - ys[i], t = clamp((y - ys[i]) / h);
  return (2 * t ** 3 - 3 * t * t + 1) * vs[i] + (t ** 3 - 2 * t * t + t) * h * s(i) + (3 * t * t - 2 * t ** 3) * vs[i + 1] + (t ** 3 - t * t) * h * s(i + 1);
};
const Y = [-47, -34, -24, -14, -4, 4, 12, 18, 23, 28]; // hem, hip, waist, chest, shoulder
const wide = table(Y, [21.9, 20.9, 18.4, 16.6, 18.7, 20.2, 21, 21.7, 22.1, 22.2]), front = table(Y, [11.4, 11.2, 10.4, 9.7, 11.7, 12.8, 12, 9.8, 7, 4]), rear = table(Y, [13, 12.6, 10.6, 9.4, 11.4, 12.6, 12.4, 11.2, 9.2, 7]);
const top = x => 27.6 - 0.2 * (max(abs(x), 7.2) - 7.2); // the line of the shoulder
const lip = d => { const t = clamp(d); return sqrt(1 - (1 - t) ** 2); };
// how far the cloth stands before (or behind) the middle of the body. q is the half this side of the middle, side is 1 for the front that laps over
function chest(q, y, side, back) {
  const A = wide(y), p = 2.35, s = min(1, abs(q) / A), round = (1 - s ** p) ** (1 / p), k = clamp((top(q) - y) / 10), cap = mix(1, lip(k), smooth(4, 9, abs(q)));
  let z = (back ? rear(y) : front(y)) * round * cap; if (back) return -z;
  z += 1.35 * exp(-((q - 10) ** 2) / 46 - (y - 5) ** 2 / 110) * round;                                                 // canvas: the chest is full
  z += 0.42 * exp(-((q - 16) ** 2) / 5 - (y - 6) ** 2 / 60) - 0.34 * exp(-((q - 13.9) ** 2) / 2.2 - (y - 5) ** 2 / 70);   // the drape: spare cloth in front of the armhole
  z -= 0.1 * exp(-((q - 10.2 + 0.03 * (y + 4)) ** 2) * 9) * smooth(-24, -19, y) * (1 - smooth(-6, -2, y));               // the dart
  const bx = q - 0.5, by = y + 14.6, r = hypot(bx, by); z += 0.3 * sin(Math.atan2(by, bx) * 6 + side) * smooth(1.5, 5, r) * exp(-r * 0.2) * smooth(0, 3, q);          // it pulls a little at the button
  z += 0.45 * wave(q * 0.26 + y * 0.09, side + 4) * smooth(3, 10, q) * smooth(20, 5, y) + 0.75 * wave(q * 0.34, side + 8) * smooth(-24, -46, y) * smooth(4, 12, q);
  z += (side > 0 ? 0.42 : -0.1) * (1 - smooth(2, 8, q)) * (1 - smooth(-6, 4, y)); return z;                               // your right laps over your left
}
const skirt = y => { const k = clamp((-16.5 - y) / 30.5); return -1.8 + 3.6 * k ** 1.7 + 9.4 * (1 - sqrt(1 - k * k * 0.995)); }; // the fronts curve away below the button
const edge = y => (y < -16.5 ? skirt(y) : y < -13 ? -1.8 : -1.8 + (y + 13) * (ROLL[1][0] + 1.8) / (ROLL[1][1] + 13));
const tuck_ = y => edge(min(y, 20)) + 0.8 * smooth(-12, -5, y) * smooth(19, 15, y);                                    // under a lapel the front is cut back, so that only the roll is seen
const flare = (d, y) => 2.2 * smooth(-18, -45, y) * exp(-max(0, d) / 5);                                                 // and stand a little off the body

// ---------------------------------------------------------------- laying the parts. A point is [x, y, z, across and up in the cloth, distance to the stitched edge, length along it]
const pile = () => ({ p: [], c: [], e: [], n: [], idx: [] });
function lay(G, nu, nv, f, { flip = false, ring = false } = {}) {
  const b = G.p.length / 3, W = nu + 1, at = (i, j) => b + j * W + i, N = new Float32Array(W * (nv + 1) * 3), tri = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const v = f(i, j); G.p.push(v[0], v[1], v[2]); G.c.push(v[3] ?? 0, v[4] ?? 0); G.e.push(v[5] ?? 99, v[6] ?? 0); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)]; tri.push(...(flip ? [q[0], q[2], q[1], q[1], q[2], q[3]] : [q[0], q[1], q[2], q[1], q[3], q[2]])); }
  const P = G.p; for (let t = 0; t < tri.length; t += 3) { const [a, c, d] = [tri[t] * 3, tri[t + 1] * 3, tri[t + 2] * 3], u = [0, 1, 2].map(k => P[c + k] - P[a + k]), v = [0, 1, 2].map(k => P[d + k] - P[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const o of [a, c, d]) for (let k = 0; k < 3; k++) N[o - b * 3 + k] += n[k]; }
  if (ring) for (let j = 0; j <= nv; j++) for (let k = 0; k < 3; k++) { const a = j * W * 3 + k, z = a + nu * 3; N[a] = N[z] = N[a] + N[z]; }
  for (let i = 0; i < N.length; i += 3) { const l = hypot(N[i], N[i + 1], N[i + 2]) || 1; G.n.push(N[i] / l, N[i + 1] / l, N[i + 2] / l); } G.idx.push(...tri);
}
const turned = (x, y, a) => { x -= HOLE.eye[0]; y -= HOLE.eye[1]; return [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)]; };
const TUCK = [[0.6, 0.42], [0.08, 0.38], [0, 0.2], [0.05, 0.06], [0.2, 0]]; // how every edge is turned: so far in, so far down

const SEAMS = [0, 23, 36, 50]; // forepart, side body, back: columns of the one sheet the body of the coat is laid as
function fronts(G, s, part) { // from the front edge round the side to the middle of the back
  const nu = 50, nv = 74, from = SEAMS[part], n = SEAMS[part + 1] - from, first = G.p.length / 3;
  lay(G, n, nv, (i, j) => { i += from;
    const v = max(0, j - 1) / (nv - 1), yn = mix(-46.5, 25, mix(v, 0.5 - 0.5 * cos(PI * v), 0.88)), A = wide(yn), e0 = yn < 20 ? tuck_(yn) : edge(20) + (yn - 20) * 0.2, d = i < 5 ? TUCK[i][0] : null, a0 = asin(clamp((e0 + 0.2) / A, -1, 1)), u = (i - 4) / (nu - 4);
    const f = i < 5 ? asin(clamp((e0 + d) / A, -1, 1)) : mix(a0, PI, u * 0.8 + 0.2 * u * u), q = A * sin(f), y = yn + smooth(0.6, 1, v) * (top(q) - 25), back = f > PI / 2;
    let z = chest(q, y, s, back) + (back ? 0 : flare(q - e0, y)) - (i < 5 ? TUCK[i][1] : 0); const hem = j === 0 ? 0.5 : j === 1 ? 0.12 : 0, k = f / PI * 2 - 1; // the hem is turned in
    return [s * (q - hem * smooth(0.5, 0.95, 1 - abs(k))), y + (j === 0 ? 1.2 : 0), z - hem * (back ? -1 : 1) * (1 - smooth(0.5, 0.95, 1 - abs(k))), ...turned(s * (f < 1 ? q + (1 - cos(f)) * 4 : A * 0.84 + (f - 1) * 14.5 + 1.84), y - hem * 2, 0), y < -12 && i && f < 1 ? q - e0 : 99, y];
  }, { flip: s < 0 });
  G.flat = []; for (let j = 0; j <= nv; j++) { const at = i => (first + j * (n + 1) + i) * 3, row = [0]; for (let i = 1; i <= n; i++) row.push(row[i - 1] + hypot(...[0, 1, 2].map(k => G.p[at(i) + k] - G.p[at(i - 1) + k]))); const mid = [10, 21, 30][part], c = row[n >> 1]; row.forEach((d, i) => G.flat.push(s * (mid + d - c), G.p[at(i) + 1], 9)); } // the same panel before it goes round a body: as wide as it is round, and flat
}
// a point on the skin of the coat at the angle f from the front, o above it
const skin = (s, f, y, o = 0) => { const A = wide(y), q = A * sin(f), back = f > PI / 2, z = chest(q, y, s, back) + (back ? 0 : flare(q - edge(min(y, 20)), y)); return [s * (q + sin(f) * o), y, z + cos(f) * o]; };
const seamAt = (i, y) => { const a0 = asin(clamp((tuck_(y) + 0.2) / wide(y), -1, 1)), u = (i - 4) / 46; return mix(a0, PI, u * 0.8 + 0.2 * u * u); };
const plane = (() => { const [x, y] = HOLE.eye, h = (x, y) => chest(x, y, 1) + 0.62, e = 0.01, z = h(x, y), gx = (h(x + e, y) - h(x - e, y)) / 2 / e, gy = (h(x, y + e) - h(x, y - e)) / 2 / e; return { z, gx, gy }; })();
// the front as it lies under a pocket, lapel or collar, o centimetres above it
const on = (q, y, s, o) => { const e = 0.05, gx = (chest(q + e, y, s) - chest(q - e, y, s)) / 2 / e, gy = (chest(q, y + e, s) - chest(q, y - e, s)) / 2 / e, l = hypot(gx, gy, 1); return [s * (q - gx / l * o), y - gy / l * o, chest(q, y, s) + o / l]; };
function lapel(G, s) {
  const na = 64, OUT = spline([[-1.8, -13.2, 0], [-1.1, -11.2, 0], [0.7, -9, 0], ...[1, 0.8, 0.6, 0.4, 0.2, 0].map(t => [0, 1].map(i => (1 - t) ** 2 * EDGE[0][i] + 2 * t * (1 - t) * EDGE[1][i] + t * t * EDGE[2][i]).concat(0))], na + 1), S = [0]; for (let j = 1; j <= na; j++) S.push(S[j - 1] + hypot(OUT[j][0] - OUT[j - 1][0], OUT[j][1] - OUT[j - 1][1]));
  let foot = 0, near = 9; OUT.forEach((p, j) => { const d = hypot(p[0] - HOLE.foot[0], p[1] - HOLE.foot[1]); if (d < near) { near = d; foot = S[j] + (HOLE.foot[1] - p[1]); } });
  const IN = [[0.7, 0.02], ...Array.from({ length: 9 }, (_, k) => { const a = (k / 8 - 0.5) * PI; return [0.16 - 0.4 * cos(a), 0.44 + 0.4 * sin(a)]; })], FAR = [[1, 0], [0.55, 0], [0.24, 0], [0.09, 0.04], [0.02, 0.14], [0, 0.28], [0.12, 0.44], [0.6, 0.5]], mid = 13, nu = IN.length + mid + FAR.length - 1;
  lay(G, nu, na, (i, j) => {
    const a = j / na, R = ROLL[0].map((x, k) => mix(x, ROLL[1][k], a)), E = OUT[j], w = hypot(E[0] - R[0], E[1] - R[1]) + 1e-4, big = min(1, w / 3.4); let r, h, drop = 0, d = 99;
    if (i < IN.length) { r = IN[i][0] * big; h = IN[i][1] * big; } else if (i < IN.length + mid) { r = mix(0.16 * big, w - big, ((i - IN.length + 1) / (mid + 1)) ** 1.15); } else { const [x, y] = FAR[i - IN.length - mid]; r = w - x * big; drop = y * big; }
    const t = clamp(r / w); if (i >= IN.length) h = (0.5 + 0.08 * (1 - t)) * big + 0.27 * big * exp(-((r / (3 * big)) ** 2)) * (1 - smooth(0.75, 1, t)); if (i >= IN.length - 1) d = i >= nu ? 2.9 : w - r;
    const q = mix(R[0], E[0], r / w), y = mix(R[1], E[1], r / w), n = s < 0 ? 1 : smooth(2.2, 7.5, hypot(q - HOLE.eye[0], y - HOLE.eye[1])), high = (1 - a) * 34; drop += 0.4 * (1 - lip(high / 0.6)) * smooth(0, 2, r);
    const z = mix(plane.z + plane.gx * (q - HOLE.eye[0]) + plane.gy * (y - HOLE.eye[1]), chest(q, y, s) + h, n) - drop - (s < 0 ? 0.9 * (1 - smooth(0, 1.2, q)) : 0); // your left lapel ends under your right front
    return [s * q, y, z, ...turned(s * q, y, -s * HOLE.turn), d, S[j] - foot];
  }, { flip: s < 0 });
}
function collar(G, s) { // it stands up the neck, turns over and lies down on the shoulders
  const nw = 44, F = (x, y, o) => [x, y, chest(x, y, s) + o], line = P => spline(P, nw + 1);
  const foot = line([F(7.2, 18.6, 0.1), [7.5, 22, 5.4], [7.3, 25.4, 1.4], [6.9, 27, -3], [4.4, 27.8, -6.6], [0, 28.2, -7.8]]), fold = line([F(6.4, 19.7, 1.05), [7.2, 23.4, 6.3], [7.7, 27.8, 2], [7.4, 30.3, -3], [4.8, 31.2, -7.2], [0, 31.5, -8.6]]);
  const mid_ = line([F(8.6, 18.8, 0.95), F(10.4, 22, 1.2), [10.2, 27.4, 1.2], [9.9, 28.9, -4], [6.2, 29.6, -9], [0, 29.8, -10.9]]), out = line([F(10.1, 17.45, 0.62), F(12.95, 22, 0.66), [12.9, 26.5, 1.2], [12.2, 27.1, -5], [7.4, 27.1, -10.6], [0, 27, -12.4]]);
  // the front end of it is cut to a point: the notch
  const tip = [[10.1, 17.45], [12.75, 19.75], out[9]], over = [[0, 0], [0.3, 0.45], [0.62, 0.82], [0.88, 0.985], [1, 1]];
  lay(G, 21, nw, (i, j) => {
    const w = j / nw; let p, d = 99, drop = 0; const k = w < 0.2 ? w / 0.2 : 1, E = [...out[j]]; if (k < 1) { const t = k * 2, a = t < 1 ? tip[0].map((x, n) => mix(x, tip[1][n], t)) : tip[1].map((x, n) => mix(x, tip[2][n], t - 1)); const c = F(...a, 0.66), b = smooth(0.7, 1, k); E.forEach((x, n) => { E[n] = mix(c[n], x, b); }); }
    if (i < 5) { const [a, b] = over[i]; p = foot[j].map((x, n) => mix(x, fold[j][n], n === 1 ? b : a)); }
    else { const L = [1.4, 0.7, 0.3, 0.1, 0.02, 0, 0.12, 0.6], D = [0, 0, 0, 0.05, 0.14, 0.26, 0.4, 0.46], wide_ = hypot(...E.map((x, n) => x - fold[j][n])), n8 = i - 14, r = n8 >= 0 ? 1 - L[n8] / wide_ : (i - 4) / 10 * (1 - 1.4 / wide_), M = mid_[j]; drop = n8 >= 0 ? D[n8] : 0; d = n8 > 6 ? 2.9 : (1 - r) * wide_;
      const A = fold[j]; p = A.map((x, n) => { const c = 2 * M[n] - (x + E[n]) / 2; return (1 - r) ** 2 * x + 2 * r * (1 - r) * mix(c, (x + E[n]) / 2, 0.25) + r * r * E[n]; }); }
    drop += 0.36 * (1 - lip(w * 38 / 0.5)) * smooth(4, 6, i); const up = w > 0.4 ? smooth(0.4, 0.55, w) : 0, b = smooth(0.6, 0.85, w); p = [p[0], p[1] - drop * up * (1 - b * 0.5), p[2] - drop * (1 - up) + drop * b * 0.8];
    return [s * p[0], p[1], p[2], ...turned(s * (w * 34), i * 0.55, s * 0.12), d, w * 36];
  }, { flip: s > 0 ? false : true });
}
// a flap or a welt: a small piece with thickness, laid on the front
function patch(G, s, x0, x1, top0, top1, high, corner, lift) {
  const nu = 24, nv = 14, sp = (k, n) => { const t = k / n; return 0.5 - 0.5 * cos(PI * mix(t, 0.5 - 0.5 * cos(PI * t), 0.35)); };
  lay(G, nu, nv, (i, j) => { const u = sp(i, nu), v = 1 - sp(j, nv), x = mix(x0, x1, u) + 0.12 * v * high * 0.2, dx = min(x - x0, x1 - x, corner), r = corner, cut = r ? r - sqrt(max(0, r * r - (r - max(0, dx)) ** 2)) : 0, h = high - cut, y = mix(top0, top1, u) - v * h, d = min((x1 - x0) * min(u, 1 - u) * 1.15, h * (1 - v)), o = (0.46 + lift * v) * lip(min(d, h * v) / 0.24) - 0.04; return [...on(x, y, s, o), ...turned(s * (x + (1 - cos(asin(clamp(x / wide(y))))) * 4), y, 0), corner ? d : 99, u * (x1 - x0) * 1.15 + y]; }, { flip: s > 0 ? false : true });
}
// the sleeve: rings that fan out from the armpit, then hang, a little forward from the elbow down
const HEAD = table([0, 30, 52, 68, 84], [9.7, 10.7, 13.7, 17.3, 20.6]), DROP = [-38.5, -26, -14, -5, 3.8], CX = table(DROP, [25, 24.7, 24.3, 24.1, 24.05]), CZ = table(DROP, [4.2, 1.2, -0.9, -1.2, -0.8]), RX = table(DROP, [3.4, 4, 4.4, 4.7, 4.85]), RZ = table(DROP, [5.5, 6, 6.7, 7.5, 8.1]), PIT = [19.2, 3.8];
function ringAt(j, f, s) { // -> point on ring j at the angle f: 0 outside, a quarter turn is the front
  const c = cos(f), z = sin(f), bow = abs(z) ** 0.86 * Math.sign(z); let x, y, d, len;
  if (j <= 20) {
    const t = (j / 20) ** 1.7, b = 84 * (1 - t), B = b * PI / 180, D = HEAD(b), rope = 0.6 * smooth(0, 0.012, t) * exp(-t * 14) * smooth(-0.5, 0.5, c), r = D / 2, m = r + (r + rope) * c, in_ = 3.6 * z * z * (1 - smooth(0, 0.5, t)); len = -t * 17;
    x = PIT[0] + cos(B) * m - sin(B) * in_; y = PIT[1] + sin(B) * m + cos(B) * in_ * 0.3; d = mix(6.6, 8.1, smooth(0, 0.7, t)) * bow - 0.8; if (j === 0) d = chest(min(x, wide(y) - 0.02), y, s, z < 0) - 0.12 * Math.sign(z);
    else if (t < 0.06) d = mix(chest(min(x, wide(y) - 0.02), y, s, z < 0), d, smooth(0, 0.06, t)) + 0.3 * z * smooth(0, 0.01, t);
  } else { const k = min(1, (j - 20) / 38), yy = mix(PIT[1], -38.5, k), end = j - 58; y = yy + max(0, end - 0) * 0.9; const cut = end > 0 ? 0.22 * end : 0; x = CX(yy) + (RX(yy) - cut) * c; d = CZ(yy) + (RZ(yy) - cut) * bow; len = yy - PIT[1] - 17; y += 0.09 * (d - CZ(yy)) * smooth(0, -38, yy); }
  const away_ = smooth(1, -6, y - 5), el = exp(-(((y + 12.5) / 6.5) ** 2)), fr = smooth(-0.4, 0.9, z), w = 0.32 * el * fr * sin(y * 0.85 + c * 2.6 + 0.8 * wave(y * 0.3, s + 2) + s) + 0.2 * el * (1 - fr) * sin(y * 0.5 - z * 1.5) + away_ * 0.3 * wave(y * 0.2 + z * 1.6 + c, s * 3 + 7) + 0.34 * smooth(17, 8, y) * smooth(-6, 4, y) * sin((c * 6 + y * 0.32) * 1.1 + s) * (0.4 + fr * 0.6), out = mix(1, 0.3, smooth(0.1, 0.9, c)); // seen from in front the sleeve hangs clean, the folds are in the bend
  if (j > 2) { x += c * w * out; d += z * w * out; } return [s * x, y, d, len];
}
const sleeve = (G, s) => lay(G, 36, 60, (i, j) => { const f = i / 36 * 2 * PI + PI, p = ringAt(j, f, s); return [p[0], p[1], p[2], ...turned(-s * (f - PI) * 6.4, p[3], 0.03), 99, 0]; }, { flip: s < 0, ring: true });

// ---------------------------------------------------------------- the dummy, the buttons: kind 0 linen, 1 horn, 2 wood, 3 iron. The kind goes where the cloth keeps its edge
const FY = [-36, -34.5, -33, -24, -14, -4, 3, 10, 16, 20, 23, 26, 30, 33.4], FA = table(FY, [17.9, 18.3, 18.4, 17, 15, 16.8, 18, 18, 16.6, 13.8, 10.4, 7.4, 6.1, 5.9]), FF = table(FY, [9.4, 9.9, 10, 9.4, 8.4, 10, 11, 10.4, 8.8, 7.2, 5.8, 4.6, 3.9, 3.8]), FB = table(FY, [10.2, 10.9, 11, 9.2, 7.8, 10, 11, 11, 10, 9, 8.2, 7.4, 6.8, 6.6]);
const round = (G, prof, kind, z0 = 0) => lay(G, 28, prof.length - 1, (i, j) => { const a = i / 28 * 2 * PI, [r, y] = prof[j]; return [r * sin(a), y, r * cos(a) + z0, a, y, kind, 0]; }, { ring: true });
function stand(G) {
  lay(G, 56, 60, (i, j) => { const a = i / 56 * 2 * PI, y = mix(-35, 33.4, j / 60), c = cos(a), sn = sin(a), p = 2 / 2.2, z = Math.sign(c) * abs(c) ** p; return [FA(y) * Math.sign(sn) * abs(sn) ** p, y, z * (c > 0 ? FF(y) : FB(y)) + (c > 0 ? 0.9 * exp(-((abs(sn) * 18 - 8.5) ** 2) / 20 - (y - 4) ** 2 / 60) : 0), a, y, 0, 0]; }, { ring: true });
  const base = [[0.01, -36.6], [0.85, -36.6], [0.97, -36.3], [1, -35.9], [1, -35.2], [0.97, -34.9]]; lay(G, 40, 5, (i, j) => { const a = i / 40 * 2 * PI, [r, y] = base[j], c = cos(a); return [18.1 * r * sin(a), y, r * c * (c > 0 ? 9.9 : 10.8), a, y, 2, 0]; }, { ring: true });
  round(G, [[6.35, 35.7], [6.6, 36], [6.7, 36.5], [6.45, 37], [5.7, 37.25], [5.4, 37.4], [5.1, 37.8], [3.9, 38.5], [2.5, 39], [1.5, 39.35], [1.15, 39.8], [1.2, 40.2], [1.75, 40.8], [2.05, 41.5], [1.95, 42.3], [1.4, 42.95], [0.6, 43.25], [0.01, 43.3]].map(([r, y]) => [r, y - 2.8]), 2, -1.4);
  round(G, [[1.5, -90], [1.5, -41], [2.3, -40.4], [2.3, -39], [1.7, -38.4], [2.4, -37.6], [2.6, -36.4]], 3, 0);
}
function button(G, at, n, r) {
  const N = new THREE.Vector3(...n).normalize(), X = new THREE.Vector3(0, 1, 0).cross(N).normalize(), U = N.clone().cross(X), prof = [[0.8, 0], [0.93, 0.02], [0.985, 0.07], [1, 0.13], [0.99, 0.19], [0.96, 0.235], [0.91, 0.26], [0.86, 0.264], [0.81, 0.246], [0.76, 0.2], [0.7, 0.155], [0.6, 0.128], [0.42, 0.116], [0.2, 0.112], [0.001, 0.112]];
  const put = (x, y, z) => [at[0] + X.x * x + U.x * y + N.x * z, at[1] + X.y * x + U.y * y + N.y * z, at[2] + X.z * x + U.z * y + N.z * z];
  for (const s of [-1, 1]) for (let k = -1; k < 2; k++) lay(G, 7, 12, (i, j) => { const a = i / 7 * 2 * PI, t = j / 6 - 1, w = 0.036 * r, up = 0.112 - 0.09 * abs(t) ** 5 + (k ? 0.028 : 0.05) * (1 - t ** 4); return [...put((s * 0.17 + k * 0.042 * (1 - 0.35 * t * t) + 0.01 * t * s) * r + cos(a) * w, t * 0.185 * r, up * r + 0.06 + sin(a) * w), t * 0.185 * r, a, 1, -1]; }, { ring: true, flip: true }); // two bars of silk, three threads each, out of one hole and into the next
  lay(G, 56, prof.length - 1, (i, j) => { const a = i / 56 * 2 * PI, [k, h] = prof[j], x = cos(a) * k * r, y = sin(a) * k * r, z = h * r + 0.06; return [...put(x, y, z), cos(a) * k, sin(a) * k, 1, r]; }, { ring: true });
}

// how much of the room each point sees: the whole thing is laid out as heights seen from the front, and every point looks round over them
function* open_(all) {
  const C = 0.4, W = 170, H = 262, X = -34, Y_ = -56, M = new Float32Array(W * H).fill(-40);
  for (const G of all) for (let t = 0; t < G.idx.length; t += 3) {
    if (t % 6000 === 0) yield;
    const [a, b, c] = [0, 1, 2].map(k => { const i = G.idx[t + k] * 3; return [(G.p[i] - X) / C, (G.p[i + 1] - Y_) / C, G.p[i + 2]]; }), D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (abs(D) < 1e-6) continue;
    for (let y = max(0, Math.ceil(min(a[1], b[1], c[1]))); y <= min(H - 1, max(a[1], b[1], c[1])); y++) for (let x = max(0, Math.ceil(min(a[0], b[0], c[0]))); x <= min(W - 1, max(a[0], b[0], c[0])); x++) { const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / D, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / D; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const z = a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v, o = y * W + x; if (z > M[o]) M[o] = z; }
  }
  for (const G of all) { G.a = []; for (let i = 0; i < G.p.length; i += 3) {
    if (i % 3000 === 0) yield;
    const [x, y, z] = [G.p[i], G.p[i + 1], G.p[i + 2]], n = [G.n[i], G.n[i + 1], G.n[i + 2]]; let s = 0; const K = 12;
    for (let k = 0; k < K; k++) { const a = k / K * 2 * PI + 0.2, cx = cos(a), cy = sin(a); let best = 0; for (const r of [0.8, 1.7, 3.2, 6, 10]) { const g = Math.round((x + cx * r - X) / C), h = Math.round((y + cy * r - Y_) / C); if (g < 0 || h < 0 || g >= W || h >= H) continue; const dz = M[h * W + g] - z - 0.12; if (dz <= 0 && n[2] > 0.2) { const e = (cx * r * n[0] + cy * r * n[1] + dz * n[2]) / hypot(r, dz); best = max(best, e * (1 - r / 16)); } else if (dz > 0) best = max(best, clamp((cx * r * n[0] + cy * r * n[1] + dz * n[2]) / hypot(r, dz)) * (1 - r / 16)); } s += best; }
    G.a.push(clamp(1 - 1.25 * s / K, 0.06, 1)); } }
}
// ---------------------------------------------------------------- basting: long white stitches, over two centimetres and under one. P(u, o) is the line they follow, o above the cloth
function baste(G, P, long = 2.3, gap = 1.1) {
  const M = 240, D = [0]; let a = P(0, 0); for (let k = 1; k <= M; k++) { const b = P(k / M, 0); D.push(D[k - 1] + hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); a = b; }
  const at = d => { let k = 1; while (k < M && D[k] < d) k++; return (k - 1 + clamp((d - D[k - 1]) / (D[k] - D[k - 1] || 1))) / M; }, n = Math.floor(D[M] / (long + gap));
  for (let q = 0; q < n; q++) { const u0 = at(q * (long + gap) + 0.4), u1 = at(q * (long + gap) + 0.4 + long), pts = [[0, -0.08], [0.08, 0.12], [0.35, 0.2], [0.65, 0.2], [0.92, 0.12], [1, -0.08]].map(([t, o]) => P(mix(u0, u1, t), o)), side = P(mix(u0, u1, 0.5), 1).map((x, k) => x - P(mix(u0, u1, 0.5), 0)[k]);
    const t = new THREE.Vector3(...pts[5].map((x, k) => x - pts[0][k])).normalize(), N = new THREE.Vector3(...side).normalize(), B = t.clone().cross(N).normalize(), id = G.n_ = (G.n_ ?? 0) + 1;
    lay(G, 6, 5, (i, j) => { const f = i / 6 * 2 * PI, r = 0.105, p = pts[j]; return [0, 1, 2].map(k => p[k] + r * (cos(f) * B.getComponent(k) + sin(f) * N.getComponent(k))).concat(i, j, 4, id); }, { ring: true }); }
}
// ---------------------------------------------------------------- what is inside a coat front, from the cloth in. Each is laid on the same chest, a little under the one before
const within = (q, y, o) => on(q, y, 1, o);
function sheetIn(G, kind, o, th, y0, L, R, low = () => 0, high = 25) { // from y0 to the shoulder, between the lines L and R, th thick: down the face and back up behind
  const nu = 26, nv = 52, n = 2 * nu + 2; lay(G, n, nv, (i, j) => { const e = j === 0 || j === nv, v = clamp((j - 1) / (nv - 2)), k = i % n, far = k > nu, u = (far ? 2 * nu + 1 - k : k) / nu, y1 = mix(y0, high, v), q = clamp(mix(L(y1), R(y1), u), -3, wide(y1) - 0.6), y = y1 + smooth(0.6, 1, v) * (top(q) - 25 - 0.25) + low(u) * (1 - v) ** 3; return [...within(q, y, 0.05 - o - th * (e ? 0.5 : far ? 1 : 0)), q, y, kind, e ? 0 : min(min(u, 1 - u) * abs(R(y1) - L(y1)), (1 - v) * 40 + 0.05, v * 40 + 0.05)]; }, { ring: true });
}
// a shoulder pad: a half moon of wadding in four plies, each a little shorter than the one under it, thin at the curve and thick at the straight side, where the sleeve begins
const PAD = { x: 21.6, w: 12.4, half: 8.4, y: x => top(x) - 0.95, mid: [16.5, 25.2, -0.6], turn: [1.2, -0.3] }; // turn: in the row it stands up and shows its top and its thick side
function padding(G) {
  const nu = 36, nv = 40, n = 2 * nu + 2; lay(G, n, nv + 2, (i, j) => { const k = i % n, under = k > nu, s = sin(((under ? 2 * nu + 1 - k : k) / nu - 0.5) * PI), u = min(j, nv) / nv, a = 1 - sin(u * PI / 2), W = sqrt(max(0, 1 - a * a)), d = (1 - hypot(a, s * W)) * 9, z = s * W * PAD.half, x = PAD.x - PAD.w * a - 0.7 * (1 - a) * (1 - s * s * W * W);
    const th = (0.16 + [0.15, 2, 3.9, 5.8].reduce((t, q) => t + 0.44 * smooth(q - 0.12, q + 0.22, d), 0)) * (0.35 + 0.65 * smooth(0, 0.5, d)), h = j === nv + 2 ? th / 2 : under ? 0 : th; return [x, PAD.y(x) - 0.03 * z * z - 0.45 + h, z + PAD.mid[2], x, z, 8, j > nv ? -1 - h : d]; }, { ring: true });
}
const AIR = { lining: 0, pad: 4.5, felt: 3, chest: 5, canvas: 5, cloth: 4 }; // the sheets are bent, so the eye wants a little more here and less there
const FAN = 0.3; // the row of layers is seen from this far to the right
const LAYERS = ['cloth', 'canvas', 'chest', 'felt', 'pad', 'lining'];
let parts; // the cut never changes, the cloth does
function* cutting() { // in small pieces, so that the page stays free meanwhile
  const P = {}, G = n => P[n] ??= pile(), form = G('form');
  for (const [s, m] of [[-1, '-'], [1, '+']]) { lapel(G('lapel' + m), s); fronts(G('fore' + m), s, 0); fronts(G('side' + m), s, 1); fronts(G('back' + m), s, 2); collar(G('collar'), s); sleeve(G('sleeve' + m), s); patch(G('pocket' + m), s, 7.6, 17.3, -24.8, -23.6, 5.6, 1.5, 0.35); for (let k = 0; k < 4; k++) { const p = ringAt(57 - 2.4 - k * 1.5, 0.5, s); button(G('cuff' + m), p.slice(0, 3), [s * 1, 0, 0.7], 0.74); } yield; }
  patch(G('welt'), 1, 9.6, 16.4, 2.5, 3.7, 2.5, 0, 0); stand(form); const [bx, by] = [0.1, -14.6]; button(G('button'), on(bx, by, 1, 0.02), [0, 0, 1], 1.02);
  yield* open_(Object.values(P)); const done = Object.fromEntries(Object.entries(P).map(([k, g]) => [k, g.a])), body = ['form', 'lapel-', 'lapel+', 'fore-', 'fore+', 'side-', 'side+', 'back-', 'back+', 'sleeve-']; yield* open_(body.map(k => P[k])); for (const k in P) { P[k].b = P[k].a; P[k].a = done[k]; if (!body.includes(k)) P[k].b = P[k].a; } // how dark it is in the folds: finished, and at the fitting with one sleeve off
  sheetIn(G('canvas'), 5, 0.3, 0.2, -45, y => edge(min(y, 20)) + 0.4 + 1.6 * smooth(12, 22, y), y => mix(10.5, 17.6, smooth(-22, 2, y)) + smooth(-30, -45, y) * -1.5);
  yield; sheetIn(G('chest'), 6, 0.54, 0.34, -5.5, y => 3.4 + max(0, y) * 0.24, () => 17.2, u => 6 * abs(2 * u - 1) ** 3); sheetIn(G('felt'), 7, 0.92, 0.62, -8, y => 2.8 + max(0, y) * 0.24, () => 17.8, u => 6.4 * abs(2 * u - 1) ** 3);
  yield; sheetIn(G('lining'), 9, 1.58, 0.1, -43.5, y => edge(min(y, 20)) + 5.5, y => mix(14, 21, smooth(-5, 5, y)));
  yield; padding(G('pad')); yield;
  for (const k of LAYERS.slice(1)) P[k].a = P[k].b = new Array(P[k].p.length / 3).fill(1);
  // pulled apart, the layers stand in a row beside the dummy with the same room between any two. off: how far each goes, for a gap of nothing
  const span = (...n) => { let a = 1e9, b = -1e9; for (const k of n) { const p = P[k].p; for (let i = 0; i < p.length; i += 3) { const u = p[i] * cos(FAN) - p[i + 2] * sin(FAN); a = min(a, u); b = max(b, u); } } return [a, b]; }, row = { from: span('form')[0], off: {} }; let end = span('form')[1]; for (const k of [...LAYERS].reverse()) { const [a, b] = span(...(k === 'cloth' ? ['fore+', 'lapel+'] : [k])); row.off[k] = end - a; end += b - a; } row.to = end;
  const B = G('baste'), upto = (y0, y1, f) => (u, o) => f(mix(y0, y1, u), o);
  for (const s of [-1, 1]) {
    baste(B, upto(-44, -16, (y, o) => { const p = on(edge(y) + 1.7, y, s, o + 0.12); p[2] += flare(1.7, y); return p; })); baste(B, upto(-44, 2, (y, o) => skin(s, seamAt(23, y), y, o + 0.1))); yield; baste(B, upto(-44, 4, (y, o) => skin(s, seamAt(36, y), y, o + 0.1))); yield;
    baste(B, upto(-38, 19, (y, o) => on(12.4 + 0.03 * y - 1.6 * smooth(4, 19, y), y, s, o + 0.12))); baste(B, (u, o) => { const q = mix(9, 20.6, u); return [s * q, top(q) + o + 0.05, 0.5]; }); yield;
  }
  baste(B, (u, o) => { const y = mix(6, 22, u); return on(16.7 - 2.1 * sin(PI * clamp((y - 3.8) / 20.5)) + 0.08 * (y - 3.8), y, 1, o + 0.12); }, 1.6, 0.8); baste(B, (u, o) => { const p = ringAt(3, mix(0.3, 1.5, u), -1), q = ringAt(3, mix(0.3, 1.5, u), -1); return [p[0] - o * 0.8, p[1], q[2] + o + 0.2]; }, 1.6, 0.8);
  B.a = B.b = new Array(B.p.length / 3).fill(1);
  const make = G => { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', G.p, 3], ['normal', G.n, 3], ['aC', G.c, 2], ['aE', G.e, 2], ['aO', G.a, 1], ['aB', G.b, 1], ['aFlat', G.flat ?? G.p, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(G.idx); g.userData.kept = true; return g; }; // the same for every cloth
  const geo = {}; for (const k in P) { geo[k] = make(P[k]); yield; } parts = { geo, row, stitches: B.n_ };
}
let work; export const tailor = () => (work ??= cutting()); // one coat, cut once
const cut = () => { while (!parts) tailor().next(); return parts; };

// The weave, once: which yarn is on top (over, 40 by 40) for the shader that draws every yarn from close by, and the same surface drawn small (far) for the distance
const PROUD = 0.33, rise = (a, b, t) => mix(a, b, smooth(0.02, 0.98, abs(t)));
let woven = {}; // coat and board are of one cloth: its picture is worked out once
// Fine worsted from across a room: no yarn can be told, but no two are alike, so the tone wanders a little from spot to spot, and longest along the ribs of a twill. One tile (red: lighter or darker, green and blue: its slope),
// and every smaller picture of it is nearly as uneven as the one before. So the eye always has something to hold on to, and there is never anything finer than a pixel to flicker or to beat against the screen
const GRAIN = 256, grains = {};
export function grain(over) {
  let lean = 0; for (let i = 0; i < 40; i++) for (let j = 1; j < 39; j++) lean += (over(i, j) === over((i + 1) % 40, j + 1)) - (over(i, j) === over((i + 1) % 40, j - 1)); lean = abs(lean) > 400 ? Math.sign(lean) : 0; // which way the ribs run, if they do
  return grains[lean] ??= (() => {
    const R = rng(11), mipmaps = []; let n = GRAIN, white = Float32Array.from({ length: n * n }, () => R() + R() + R() - 1.5), h = new Float32Array(n * n);
    const smear = (dx, dy, m, k) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let q = -m; q <= m; q++) s += white[((y + q * dy) & (n - 1)) * n + ((x + q * dx) & (n - 1))] * (m + 1 - abs(q)); h[y * n + x] += s * k; } };
    smear(1, lean, lean ? 2 : 0, lean ? 0.3 : 0.6); white = white.map((_, i) => white[(i * 7 + 13) % white.length]); smear(0, 1, 9, 0.03); // the ribs; and yarns of the warp, some a little thicker
    for (let level = 0; n >= 1; level++) {
      const sd = sqrt(h.reduce((s, v) => s + v * v, 0) / h.length) || 1, a = 0.8 ** level, d = new Uint8Array(n * n * 4), at = (x, y) => h[(y & (n - 1)) * n + (x & (n - 1))], b = v => 255 * clamp(0.5 + v / sd * a / 7); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.set([b(at(x, y)), b((at(x + 1, y) - at(x - 1, y)) / 2), b((at(x, y + 1) - at(x, y - 1)) / 2), 255], (y * n + x) * 4);
      mipmaps.push({ data: d, width: n, height: n }); const m = n >> 1, s = new Float32Array(m * m); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) s[y * m + x] = (at(2 * x, 2 * y) + at(2 * x + 1, 2 * y) + at(2 * x, 2 * y + 1) + at(2 * x + 1, 2 * y + 1)) / 4; h = s; n = m;
    }
    const t = new THREE.DataTexture(mipmaps[0].data, GRAIN, GRAIN); t.mipmaps = mipmaps; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
  })();
}
export function weave(c) {
  const key = `${c.over}${c.warp}|${c.weft}`, known = woven.key === key, N = 40, K = 12, S = N * K, { d, top } = known ? woven : woven = { key, d: new Uint8Array(S * S * 4), top: new Uint8Array(N * N) }, wa = c.warp.map(linear), we = c.weft.map(linear), up = (i, j) => (c.over((i + N) % N, (j + N) % N) ? 1 : -1);
  if (!known) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = up(i, j), side = [up(i - 1, j), up(i + 1, j), up(i, j - 1), up(i, j + 1)]; top[j * N + i] = o > 0 ? 255 : 0;
    for (let b = 0; b < K; b++) for (let a = 0; a < K; a++) { const u = (a + 0.5) / K - 0.5, v = (b + 0.5) / K - 0.5, h = [PROUD * rise(o, side[v < 0 ? 2 : 3], v) + sqrt(max(0, 0.25 - u * u)), -PROUD * rise(o, side[u < 0 ? 0 : 1], u) + sqrt(max(0, 0.25 - v * v))], w = h[0] > h[1], z = max(...h), col = w ? wa[i % wa.length] : we[j % we.length], q = ((j * K + b) * S + i * K + a) * 4, dark = mix(0.3, 1, smooth(-0.1, 0.72, z));
      for (let k = 0; k < 3; k++) d[q + k] = 255 * (col[k] * dark) ** (1 / 2.2); d[q + 3] = 255 * clamp((z + 0.3) / 1.2); } }
  const far = new THREE.DataTexture(d, S, S); far.wrapS = far.wrapT = THREE.RepeatWrapping; far.magFilter = THREE.LinearFilter; far.minFilter = THREE.LinearMipmapLinearFilter; far.generateMipmaps = true; far.anisotropy = 8; far.needsUpdate = true;
  const over = new THREE.DataTexture(top, N, N, THREE.RedFormat); over.needsUpdate = true; const two = a => [0, 1].map(i => new THREE.Vector3(...a[i % a.length]));
  return { own: { uW: { value: far }, uO: { value: over }, uWa: { value: two(wa) }, uWe: { value: two(we) } }, dispose() { far.dispose(); over.dispose(); } };
}

const VERT = 'attribute vec2 aC,aE; attribute float aO,aB; attribute vec3 aFlat; uniform float uRaw,uFlat; varying vec3 vP,vN,vQ; varying vec2 vC,vE; varying float vO; void main(){ vQ=position; vC=aC; vE=aE; vO=mix(aO,aB,uRaw); vN=mat3(modelMatrix)*mix(normal,vec3(0.,0.,1.),uFlat); vec4 p=modelMatrix*vec4(mix(position,aFlat,uFlat),1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }';
export const LAMP = /* glsl */`${LIT}
#ifndef TAPS
#define TAPS ${LITE ? 7 : 12}
#endif
varying vec3 vP,vN,vQ; varying vec2 vC,vE; varying float vO; uniform vec3 uSilk; uniform mat3 uM;
float whole_=1.; void snip(float s){ whole_=min(whole_,clamp(s/max(fwidth(s),1e-5)+.5,0.,1.)); if(whole_<.02) discard; } // cut away where s is below nothing, with an edge one pixel soft
float shade(vec3 p,vec3 n){                           // as shadow() in yarn.js, but as wide as a window makes it at the size of a coat
  vec3 c=(uShM*vec4(p+n*uShZ*mix(.0011,.0005,step(.5,uRest)),1.)).xyz*.5+.5; if(any(lessThan(c,vec3(0)))||any(greaterThan(c,vec3(1)))) return 1.; if(uRest>.5) return sharp_(c,.0004);
  float a=ign(gl_FragCoord.xy)*6.2832, w=2./uShZ, b=0., k=0., big=min(13.,uShZ*.02);
  for(int i=0;i<6;i++){ float r=sqrt((float(i)+.5)/6.)*big*w, t=a+float(i)*2.39996; float d=texture2D(uSh,c.xy+r*vec2(cos(t),sin(t))).r; if(d<c.z-.0011){ b+=d; k+=1.; } }
  if(k<.5) return 1.; float pen=clamp((c.z-b/k)*uShZ*.3,big*.12,big)*w, s=0.;
  for(int i=0;i<TAPS;i++){ float r=sqrt((float(i)+.5)/float(TAPS))*pen, t=a+float(i)*2.39996; s+=step(c.z-.0011,texture2D(uSh,c.xy+r*vec2(cos(t),sin(t))).r); }
  return s/float(TAPS);
}
vec3 lit(vec3 col,vec3 N,vec3 V,float sh,float ao,float gloss,vec3 spec,float wool){
  float rest=step(.5,uRest), ndl=dot(N,uL), w=mix(.22,.1,rest), wrap=clamp((ndl+w)/(1.+w),0.,1.), room=mix(1.,.3,rest); vec3 up=uM[1]; // at rest the room lights it from every side by itself, and only what one thing throws on another is left to guess
  vec3 c=col*(uLc*wrap*mix(.05-.05*rest,1.,sh)*mix(.6+.4*rest,1.,ao)+room*(vec3(.33,.38,.44)*(.55+.45*dot(N,up))+vec3(.5,.46,.42)*max(0.,dot(N,normalize(uM*vec3(.8,-.1,.45))))*.5)*ao);
  float graz=pow(1.-clamp(dot(N,V),0.,1.),2.5); c+=(col+.03)*graz*wool*mix(.6,.12,rest)*(.46*uLc*sh*max(0.,ndl+.3)+.5*ao*room);                  // wool: a soft bloom where it turns away
  return c+pow(max(0.,dot(N,normalize(uL+V))),gloss)*sh*spec*uLc*.29;
}`;
// Yarn by yarn: the same surface as the yarns on the loom, worked out for each pixel, so the cloth is one flat thing at every distance. Everything in yarns: a cell is one crossing
export const YARN_ = /* glsl */`uniform sampler2D uW,uO; uniform vec3 uWa[2],uWe[2]; float plain_=0.;
float top_(vec2 c){ return plain_>.5?1.-2.*mod(c.x+c.y,2.):texelFetch(uO,ivec2(mod(c,40.)),0).r*2.-1.; }
vec4 yarn(vec2 q,float fine){                          // height, warp or weft, across and along the yarn
  vec2 c=floor(q), f=q-c-.5; float o=top_(c), a=mix(o,top_(c+vec2(0.,f.y<0.?-1.:1.)),smoothstep(.02,.98,abs(f.y))), b=-mix(o,top_(c+vec2(f.x<0.?-1.:1.,0.)),smoothstep(.02,.98,abs(f.x)));
  float h=${PROUD}*a+sqrt(max(0.,.23-f.x*f.x))-.72*max(0.,o-a), g=${PROUD}*b+sqrt(max(0.,.23-f.y*f.y))-.72*max(0.,-o-b);  // where a yarn goes under, it goes round, not off at a corner
  vec4 r=h>g?vec4(h,1.,f.x,q.y):vec4(g,0.,f.y,q.x); float id=h>g?c.x*7.3:c.y*5.1+40.;
  if(fine>0.){ float s=r.y>.5?1.:-1., ph=asin(clamp(r.z*2.,-1.,1.))*s*.95-r.w*2.5+id; r.x+=fine*(.2*(sqrt(abs(cos(ph)))-.75)+.075*(vn(vec2(ph*4.2,r.w*.5+id))-.5)+.05*(vn(vec2(ph*11.,r.w*1.1+id))-.5)); }  // two plies wound to the left, and the fibres in them
  return r; }
// slope, how open to the light, and (in c) the colour. l: the way to the lamp along the cloth, g: how many yarns to a pixel
vec4 relief(inout vec2 q,float g,vec2 l,out vec4 r){ q+=.3*(vec2(vn(q*vec2(.9,.23)),vn(q*vec2(.23,.9)+7.))-.5); float e=max(.05,g*.55), fine=1.-smoothstep(.1,.26,g); r=yarn(q,fine);
  vec2 s=vec2(yarn(q+vec2(e,0.),fine).x-yarn(q-vec2(e,0.),fine).x,yarn(q+vec2(0.,e),fine).x-yarn(q-vec2(0.,e),fine).x)/(2.*e); float up=0.; for(int i=1;i<4;i++){ float t=float(i)*.27; up=max(up,yarn(q+l*t,0.).x-r.x-t*.62); }
  return vec4(clamp(s,-2.2,2.2),1.-smoothstep(.0,.6,up),mix(.42,1.,smoothstep(-.25,.6,r.x))); }
// the nap: loose ends of wool that lie about on top of the yarns, whichever way they like
float fluff(vec2 q,float g){ float f=1.-smoothstep(.12,.34,g); if(f<=0.) return .5; vec2 a=mat2(.93,.37,-.37,.93)*q, b=mat2(.86,-.51,.51,.86)*q; return mix(.5,.55*vn(a*vec2(1.3,8.))+.45*vn(b*vec2(9.,1.5)+11.),f); } // the finish of worsted: short fibres brushed over warp and weft alike
float nap(vec2 q){ q+=.7*vec2(vn(q*.6+3.),vn(q*.6+17.)); float a=abs(vn(q*vec2(1.1,.8))-.5), b=abs(vn(q*vec2(.7,1.3)+31.)-.5), c=abs(vn(vec2(q.x+q.y,q.x-q.y)*.9+57.)-.5); return max(max((1.-smoothstep(.0,.022,a))*smoothstep(.45,.7,vn(q*.5+9.)),(1.-smoothstep(.0,.02,b))*smoothstep(.45,.7,vn(q*.5+23.))),(1.-smoothstep(.0,.02,c))*smoothstep(.5,.75,vn(q*.45+41.))); }`;
// the cloth: leaves its colour in col, its slope in g_ and what the yarns shade in ys. at is where the weave starts
export const WOOL = at => /* glsl */`vec2 cx=dFdx(vC), cy=dFdy(vC); vec3 dx=dFdx(vP), dy=dFdy(vP); px=max(length(vec2(cx.x,cy.x)),length(vec2(cx.y,cy.y))); vec3 T=normalize(cross(dy,N)*cx.x+cross(N,dx)*cy.x+1e-12), B=normalize(cross(dy,N)*cx.y+cross(N,dx)*cy.y+1e-12);
  vec2 yq=vC/uYarn+${at}, g_=vec2(0.); float gr=px/uYarn, still_=max(step(.5,uRest),uHold.x), ge=gr*mix(1.,uHold.y,uHold.x), near=(1.-smoothstep(mix(.2,.36,still_),mix(.42,.62,still_),ge))*mix(1.,1.-smoothstep(.6,.95,gr),uHold.x), ys=1.; /* as a move begins the yarns of the finished picture go over into ribs, not all at once: ge is the yarn as that picture saw it */ vec3 far=pow(texture2D(uW,yq/40.).rgb,vec3(2.2)), col=mix(far,pow(textureLod(uW,vec2(.5),9.).rgb,vec3(2.2)),.96*smoothstep(.45,1.25,ge)); { vec3 b=texture2D(uW,yq/40./3.).rgb-textureLod(uW,vec2(.5),9.).rgb; col*=1.+clamp(dot(b,vec3(1.5)),-.16,.16)*smoothstep(.3,.7,ge)*(1.-smoothstep(1.,1.8,ge))*.8; } // of a twill seen from a few steps away the eye keeps the ribs, not the yarns
  float hy=.5; if(near>0.){ vec4 r, s=relief(yq,gr,vec2(dot(uL,T),dot(uL,B)),r); vec3 k=r.y>.5?uWa[int(mod(floor(yq.x),2.))]:uWe[int(mod(floor(yq.y),2.))]; k*=mix(1.,s.w,mix(.8,.6,still_))*(.84+.32*h21(r.y>.5?vec2(floor(yq.x),3.):vec2(9.,floor(yq.y))))*(.8+.4*vn(vec2(r.z*13.,r.w*.8+floor(r.y>.5?yq.x:yq.y)*3.))); hy=mix(hy,r.x,near); { float h=nap(yq*.8)*(1.-smoothstep(.12,.3,gr)), f=vn(yq*vec2(2.1,7.))+vn(yq*vec2(7.,2.1)+5.)-1.; k=mix(k*(1.+.3*f*(1.-smoothstep(.08,.22,gr))),mix(far,vec3(dot(far,vec3(.33))),.25)*2.2,h*.5); } float fz=${LITE ? 'mix(.5,vn(mat2(.93,.37,-.37,.93)*yq*vec2(1.3,7.)),1.-smoothstep(.12,.34,gr))' : 'fluff(yq,gr)'}; vec3 mean=pow(textureLod(uW,vec2(.5),9.).rgb,vec3(2.2)); k=mix(k,mean*(.5+1.2*fz),.4+.24*fz)*(.7+.6*fz); col=mix(col,k,near); g_=s.xy*mix(.29,.4,still_)*near; ys=mix(ys,mix(1.,s.z,.55),near); }
  { float f2=1.-smoothstep(.05,.2,px); col*=.93+.14*mix(.5,vn(vC*7.),f2); col*=mix(1.,.88+.12*(vn(vec2(vC.x*2.6,vC.y*.35))+vn(vec2(vC.x*.35,vC.y*2.6)+5.)),1.-smoothstep(.006,.02,px)); /* a yarn thicker than the next. From across the room these would add up to a check */ }`;
// Bare canvas, yarn by yarn, flat. l: along the lapel's edge and in from it, in centimetres
const CANVAS = /* glsl */`vec2 l=vec2(vE.y,d), lx=dFdx(l), ly=dFdy(l), g=vec2(0.); vec3 tl=normalize(cross(dy,G)*lx.x+cross(G,dx)*ly.x+1e-12), td=normalize(cross(dy,G)*lx.y+cross(G,dx)*ly.y+1e-12); vec2 cq=l/.088; float cg=px/.088, cn=1.-smoothstep(.2,.42,cg), ks=1., silk_=0.; vec3 k=vec3(.33,.265,.18);
    if(cn>0.){ plain_=1.; vec4 r, s=relief(cq,cg,vec2(dot(uL,tl),dot(uL,td)),r); vec2 id=floor(cq); float hair=r.y<.5?step(.62,h21(vec2(id.y,4.))):0.; vec3 y=mix(vec3(.50,.405,.275),vec3(.335,.25,.165),hair)*(.82+.36*h21(r.y>.5?vec2(id.x,1.):vec2(2.,id.y)))*(.78+.44*vn(vec2(r.z*12.,r.w*.8+id.x+id.y)))*s.w; k=mix(k,y,cn); g=s.xy*.5*cn; ks=mix(1.,s.z,cn); }`;
// Pad stitches: slanting bites of silk in rows, each end drawn down into the canvas. uPad counts those already sewn, row after row towards the edge
const PADS = /* glsl */`{ vec2 r=vec2(l.x/.95,l.y/.75); float row=floor(r.y); r.x+=.5*mod(row,2.); float n=floor(r.x); vec2 c=(fract(r)-.5)*vec2(.95,.75); if((11.-row)*40.+n+20.<uPad&&row<12.){ vec2 w=normalize(vec2(1.,-.276)); float s=dot(c,w), a=dot(c,vec2(-w.y,w.x)), e=max(0.,abs(s)-.3), hw=max(.042,px*.6), q=length(vec2(a,e)), m=(1.-smoothstep(hw*.75,hw*1.1,q))*.042/hw, b=length(vec2(a,abs(s)-.33)), dip=exp(-b*b/.006), under=exp(-q*q/.0055);
      k*=1.-(.5*under+.35*dip)*(1.-m); g+=(vec2(w*(abs(s)-.33)*sign(s)+vec2(-w.y,w.x)*a)*dip*11.+vec2(-w.y,w.x)*a*under*7.)*(1.-m); float t=mix(1.,.5+.62*abs(sin((s*1.1+a)*44.)),smoothstep(.03,.012,px)), roll=a/hw; vec3 th=uSilk*1.25*t*(1.-.55*smoothstep(.16,.33,abs(s))); k=mix(k,th,m); g=mix(g,vec2(-w.y,w.x)*-roll*1.1,m*step(px,.06)); ks=mix(ks,1.,m); silk_=m; } }`;
const FRAG = /* glsl */`${LAMP}
${YARN_}
uniform sampler2D uGrain; uniform float uYarn,uWide,uRaw,uFace,uHole,uPad; uniform vec3 uSewn; const vec2 EYE=vec2(${HOLE.eye}), TAIL=vec2(${HOLE.tail});
float hole(vec2 p,vec2 a,vec2 b,out float s){ vec2 d=b-a; float l=length(d); d/=l; vec2 q=p-a; s=dot(q,d); float w=dot(q,vec2(-d.y,d.x)), m=length(q-d*clamp(s,0.,l)), eye=length(q-d*.06)-.14; // a is the eye
  if(abs(s-l)<.045&&abs(w)<.2) return .1; if(eye<.14) s=atan(w,s-.06)*.13; return min(m,max(eye,0.)); }
void main(){
  vec3 V=normalize(cameraPosition-vP), N=normalize(vN), G=N; float ao=vO, px;
  if(uHole>0.&&vQ.x>0.&&vQ.y>3.8){ float h=clamp((vQ.y-3.8)/20.5,0.,1.); snip(19.+(vQ.y-3.8)*.105-uHole*(vQ.z>0.?2.9:1.4)*sin(3.1416*h)+4.*pow(1.-smoothstep(0.,.3,h),2.)+.12*vn(vQ.yz*7.)-vQ.x); } // the armhole, open until the sleeve is in
  if(!gl_FrontFacing) N=G=-N; if(!gl_FrontFacing&&vE.x>3.-3.*uRaw){ vec3 s=mix(uSilk,vec3(dot(uSilk,vec3(.33))),.2)*.5*(.9+.2*vn(vC*vec2(3.,.4))); float sh=min(1.-.75*uRaw,shade(vP,N)); vec3 H=normalize(uL+V); float th=dot(normalize(uM[1]-N*dot(uM[1],N)),H); gl_FragColor=vec4(lit(s,N,V,sh,ao*.8,18.,uSilk*.5,0.)+uSilk*.3*pow(max(0.,1.-th*th),24.)*max(0.,dot(N,uL))*sh,whole_); return; } // the lining: satin in the colour of the silk. The edge itself is faced with cloth
  // the cloth, as the film showed it
  ${WOOL('vec2(5.1,1.)')}
  vec3 grain_=(texture2D(uGrain,vC/21.4,.2).rgb-.5)*7.*smoothstep(.35,.85,ge); col*=1.+grain_.r*.085*vec3(1.15,1.,.9)+.07*(vn(vC*vec2(.33,.1)+3.)-.5)*smoothstep(.35,.85,ge); g_+=grain_.gb*.011; // from across the room: see grain
  float silk=0., worked=.8, d=vE.x, slotted=0.; if(uSewn.y>1.5) snip(length(vQ.xy-EYE)-(d<90.?.17:.9)); // the camera goes through here
 
  if(d<1.6&&vE.y>uSewn.z){                            // the edge is pricked by hand: a small bite of silk, and the dimple it makes
    float u=(fract(vE.y/.6533)-.5)*.6533, a=(d-.6), w=max(.022,px*.6), l=max(0.,abs(u)-.05), r=length(vec2(a,l)), m=(1.-smoothstep(w*.7,w*1.1,r))*.022/w, dip=exp(-(a*a+l*l*.55)/.019), tw=mix(1.,.72+.36*abs(sin((u*1.2+a)*62.)),smoothstep(.03,.01,px));
    float pull=exp(-a*a/.035)*(.45+.55*cos(u*9.617)); col*=1.-mix(.4,.26,still_)*dip*(1.-m); g_+=vec2(a,l*sign(u))*dip*(1.-m)*2.2+vec2(a*1.2*pull,0.)*(1.-m); g_=mix(g_,vec2(a/w,0.)*-.9,m*step(px,.05)); ys=mix(ys,1.,m); silk=m*tw*.62; }
  vec2 p=vQ.xy; float lap=step(0.,p.x), s, d1=1e3; vec2 eye=EYE; if(length(p-EYE)<3.6&&d<90.) d1=hole(p,EYE,TAIL,s)/uWide; else if(abs(p.y+14.6)<.6&&abs(p.x-1.1)<1.6){ eye=vec2(-.2,-14.6); d1=hole(p,eye,vec2(2.3,-14.6),s); }
  if(d1<.5){ float tooth=.5+.5*cos(s*6.283/.075); tooth=mix(.6,tooth,smoothstep(.05,.02,px)); float so=max(0.,px-.03), rim=1.-smoothstep(.155+.025*tooth-so*.4,.18+.025*tooth+so*.6,d1), slot=(1.-smoothstep(.015,.035+so,d1))*(1.-smoothstep(.05,.14,px)*.5), cord=sqrt(max(0.,1.-pow((d1-.1)/.11,2.))); rim*=uSewn.x; silk=max(silk*step(rim,.01),rim*(1.-slot)); worked=mix(1.,(.3+.7*cord)*(.42+.58*tooth),rim); slot*=uSewn.y; g_.y-=rim*(d1-.075)*7.*sign(dot(p-eye,vec2(0.,1.)))*step(.5,1.-slot)*.6; slotted=slot; ao*=1.-.85*slot; ao*=1.-.35*(1.-smoothstep(.15,.4,d1))*(1.-rim); }
  col=mix(col,uSilk*(1.15*worked),silk); col*=1.-.94*slotted; N=normalize(N-T*g_.x-B*g_.y+uM[0]*(vn(vec2(vQ.x*.42+vQ.z*.2,vQ.y*.1))-.5)*.3+uM[1]*(vn(vec2(vQ.x*.12,vQ.y*.34+vQ.z*.2)+9.)-.5)*.22+(d<6.?uM[1]*(vn(vec2(d*.3,vE.y*.8))-.5)*.3*exp(-d/1.6):vec3(0.))); float sh=shade(vP,G)*mix(1.,ys,.8); /* worn cloth is never quite smooth */ if(!gl_FrontFacing) sh*=1.-.75*uRaw;
  if(uRaw>.01){ vec2 q=vQ.xy; float w=.09+px*.5, f=0., bx=abs(q.x); f=max(f,(1.-smoothstep(w*.6,w,abs(q.y+14.6)))*step(bx,4.5)*step(0.,vQ.z)); f=max(f,(1.-smoothstep(w*.6,w,abs(q.y+24.8-(bx-7.6)*.12)))*step(7.6,bx)*step(bx,17.3)*step(0.,vQ.z)); f=max(f,(1.-smoothstep(w*.6,w,abs(q.y-3.2-(q.x-9.6)*.17)))*step(9.6,q.x)*step(q.x,16.4)*step(0.,vQ.z)); f*=mix(1.,smoothstep(.3,.75,vn(q*21.)*.65+vn(q*5.)*.6),1.-smoothstep(.01,.05,px)); col=mix(col,vec3(.8),f*uRaw*(.45+.5*vn(q*6.))); } // chalk: where the button, the pockets and the welt will go
  if(uFace<.999&&d>uFace*17.+(1.-uFace)*1.1){                                                                                // a lapel before it is faced: canvas, and the rows of pad stitches
    ${CANVAS} ${PADS}
    k*=1.-.35*exp(-pow((d-1.1-uFace*16.)/.12,2.)); vec3 M=normalize(G-tl*g.x-td*g.y); gl_FragColor=vec4(lit(k,M,V,shade(vP,G)*mix(1.,ks,.8),ao,8.,vec3(.02)+silk_*.4*uSilk,.4),whole_); return; }
  float rim=pow(1.-clamp(dot(N,V),0.,1.),3.)*smoothstep(-.15,.6,dot(N,normalize(uM*vec3(.85,.3,-.45))))*ao*smoothstep(.03,.1,px); // the cool lamp behind: it draws the edge of dark cloth against the dark room
  gl_FragColor=vec4(lit(col,N,V,sh,ao,7.,vec3(.022)+silk*.42*uSilk,1.+1.4*step(.5,uRest)*smoothstep(.35,.85,ge))+(col*1.6+.022)*vec3(.9,1.,1.12)*rim*mix(1.1,.16,step(.5,uRest)),whole_);
}`;
const FORM = /* glsl */`#define TAPS ${LITE ? 9 : 26}
${LAMP}
uniform vec2 uSew; uniform sampler2D uLinen,uOak; float horn_(vec2 b,float px){ float h=length(abs(b)-.17), q=length(b); return -.034*(1.-smoothstep(.058,.1,h))+.0003*sin(q*105.)*(1.-smoothstep(.006,.02,px))+.004*vn(b*vec2(3.,9.)); } // how high the horn stands: the four holes with their eased rims, the marks of turning
vec3 up_(float s){ vec3 a=dFdx(vP), b=dFdy(vP), n=cross(a,b); return (cross(b,n)*dFdx(s)+cross(n,a)*dFdy(s))/max(dot(n,n),1e-9)*${SCALE.toFixed(4)}; } // which way over the cloth s grows, for each centimetre
void main(){
  if(vE.x>3.5&&vE.x<4.5&&(vE.y>uSew.x||vE.y<uSew.y)) discard;
  vec3 V=normalize(cameraPosition-vP), N=normalize(vN), G=N; if(!gl_FrontFacing) N=-N; float k=vE.x, px=length(fwidth(vQ))*.7, sh=shade(vP,G); vec3 c;
  if(k<.5){ float x=abs(vQ.x), y=vQ.y, f=1.-smoothstep(.04,.14,px); vec2 l=vec2(vC.x*17.,y); vec2 lu=l/27.1; float lm=mean_(uLinen).g, w0=texture2D(uLinen,lu).g/lm; vec3 col=vec3(.42,.355,.265)*pow(vec3(w0),vec3(1.7,1.8,2.))*(.93+.07*vn(l*.11)+.07*vn(l*.3+7.)); // unbleached linen, seamed down the middle and over the bust
    float prin=8.6-1.8*exp(-(y+14.)*(y+14.)/120.)-smoothstep(8.,26.,y)*3.6, w=.07+px, a=min(min(x,abs(x-prin)),abs(y-27.2+.03*x*x)), seam=1.-smoothstep(w*.4,w,a); col*=1.-.42*seam; N=normalize(N+uM[0]*sign(vQ.x)*(1.-smoothstep(0.,.5,a))*.1);
    N=normalize(N+(uM[0]*(w0-texture2D(uLinen,lu+vec2(.0015,0.)).g/lm)+uM[1]*(w0-texture2D(uLinen,lu+vec2(0.,.0015)).g/lm))*.8*f); float tape=1.-smoothstep(.55,.55+px,abs(y+14.)); col=mix(col,vec3(.05,.05,.052),tape*.8); c=lit(col,N,V,sh,vO,10.,vec3(.02),.35); }
  else if(k<1.5&&vE.y<0.){ float w=mix(1.,.62+.5*abs(sin(vC.x*46.+vC.y)),1.-smoothstep(.012,.04,px)); c=lit(uSilk*.9*w,N,V,sh,max(vO,.4),12.,uSilk*.3,.6); }                                         // the thread that holds the button
  else if(k<1.5){ vec2 b=vC; float q=length(b), m=vn(b*vec2(1.6,6.)+3.+2.*vn(b*2.3))*.52+vn(b*vec2(5.,17.)+9.)*.28+mix(.5,vn(b*vec2(9.,58.)+4.*vn(b*3.)),1.-smoothstep(.006,.025,px))*.2, thin=smoothstep(.62,.98,q), h=length(abs(b)-.17), ho=1.-smoothstep(.062,.078+px,h);      // horn, turned and polished: grown in streaks, clearer where it is thin
    vec3 col=mix(vec3(.017,.0125,.0095),vec3(.17,.118,.074),pow(m,2.4)*1.25)*(1.+.35*thin)*(1.-.34*exp(-pow((q-.68)/.085,2.))); float e=max(.004,px*.5); N=normalize(N-(up_(b.x)*(horn_(b+vec2(e,0.),px)-horn_(b-vec2(e,0.),px))+up_(b.y)*(horn_(b+vec2(0.,e),px)-horn_(b-vec2(0.,e),px)))/(2.*e));
    float f=.04+.96*pow(1.-max(dot(N,V),.22),5.), lay=1.-.5*exp(-pow((abs(b.x)-.17)/.1,2.))*step(abs(b.y),.2); vec3 R=reflect(-V,N); col*=lay; c=lit(col*(1.-ho),N,V,mix(sh,1.,.12),max(vO,.5),60.,vec3(.4)*(1.-step(.5,uRest)),.1)+uLc*vec3(.017,.0078,.003)*(.35+.65*m)*thin*(.35+.65*sh)*(1.-ho)+min(studio(R,.06),vec3(5.))*f*mix(.3,1.,sh)*lay*(1.-ho); }
  else if(k<2.5){ vec3 col=vec3(.155,.077,.035)*pow(texture2D(uOak,vec2(vQ.x+vQ.z*.4,vQ.y+vQ.z*.6)/vec2(22.9,45.8)).rgb/mean_(uOak),vec3(1.3)); c=lit(col,N,V,sh,vO,46.,vec3(.42,.38,.33),.5); }
  else if(k<3.5) c=lit(vec3(.02,.021,.023),N,V,sh,vO,34.,vec3(.4),.3);
  else if(k<4.5) c=lit(vec3(.8,.785,.73)*(.8+.2*sin(vC.y*9.+vC.x*2.)),N,V,mix(sh,1.,.4),1.,8.,vec3(.03),.3);                    // basting cotton
  else { vec2 l=vC; float e=vE.y, s_; { vec2 a=dFdx(l), b=dFdy(l), n=vec2(dFdx(e)*b.y-dFdy(e)*a.y,dFdy(e)*a.x-dFdx(e)*b.x); s_=abs(n.x)>abs(n.y)?l.y:l.x; } vec3 out_=e<9.?-up_(e):vec3(0.);
    if(k>4.5&&k<5.5){ float t=s_/.42, r=fract(sin(floor(t)*12.99)*43758.5); snip(e-.1-.75*r*r); if(e<.8) snip((.3-abs(fract(t)-.5))*.42); }       // cut canvas frays: the last threads have fallen out, the ends of the others stand
    if(k>6.5&&k<7.5) snip(e-.8*abs(fract(s_/1.25)-.5)*2.);                                                                             // felt is cut with pinking shears
    float f=1.-smoothstep(.03,.12,px), a=mix(.5,vn(l*vec2(13.,1.6)),f), b=mix(.5,vn(l*vec2(1.6,13.)),f), rim=smoothstep(0.,.18,vE.y); vec3 m; float gl=9.; vec3 sp=vec3(.02);
    float w1=1.-smoothstep(.16,.5,px), edge=1.-smoothstep(.02,.1+px*.5,vE.y), wool=.5; if(k<7.5||k>8.5) N=normalize(N+out_*(k>8.5?.9:.6)*exp(-e*e/(k>8.5?.05:.12))); // w1: a coarse grain that can be seen from across the room
    if(k<5.5){ vec2 t=l/.62, i=floor(t), q=abs(fract(t)-.5)*2.; float over=mod(i.x+i.y,2.), warp=(1.-q.x*q.x)*(.7+.6*vn(vec2(i.x*5.3,l.y*.35)))*(.45+.55*over), weft=(1.-q.y*q.y)*(.7+.6*vn(vec2(l.x*.35,i.y*5.3)))*(1.-.55*over), h=max(warp,weft);
      m=vec3(.46,.345,.205)*(.74+.26*a+.26*b)*mix(1.,.5+.72*h,w1); float r=fract(l.y/2.6)-.5; m=mix(m,vec3(.82,.8,.72),(1.-smoothstep(.02,.035+px*.3,abs(fract(l.x/4.2+.25*floor(l.y/2.6))-.5)))*step(abs(r),.32)*.75*step(-4.,l.y)*step(l.y,20.)); m=mix(m,vec3(.55,.44,.29),edge*.6); }  // wool and hair canvas: an open plain weave, basted
    else if(k<6.5){ float hair=vn(vec2(l.x*.5,l.y*5.)); m=vec3(.10,.074,.055)*(.6+.3*a+.7*b)*mix(1.,.55+.95*hair,w1); gl=26.; sp=vec3(.2)*mix(1.,.4+1.1*hair,w1); float t=abs(fract((l.x+abs(fract(l.y/2.4)-.5)*1.6)/2.2)-.5); m=mix(m,vec3(.7,.68,.6),(1.-smoothstep(.03,.05+px*.4,t))*.75); m=mix(m,vec3(.3,.235,.17),edge*.8); float tp=1.-smoothstep(1.,1.+px,e); m=mix(m,vec3(.40,.33,.235)*(.8+.3*a)*(1.-.45*(1.-smoothstep(.03,.08+px*.4,abs(e-.8)))*step(.3,fract(s_/.9))),tp); sp*=1.-tp; m*=1.-.5*exp(-pow((e-1.12)/.12,2.)); } // haircloth, quilted in zigzags
    else if(k<7.5){ float n1=vn(l*1.3+3.*vn(l*.7)), n2=vn(vec2(l.x*.8+l.y*.6,l.y*.8-l.x*.6)*vec2(1.2,5.)), n3=vn(vec2(l.x*.7-l.y*.7,l.y*.7+l.x*.7)*vec2(6.,1.4)); m=vec3(.37,.365,.345)*(.5+.34*n1+mix(.26,.34*n2+.34*n3,w1)+.16*vn(l*9.)*f); m=mix(m,vec3(.12,.12,.125),.5*w1*smoothstep(.66,.84,vn(vec2(l.x*.8+l.y*.5,l.y*.8-l.x*.5)*vec2(1.1,9.)))); m=mix(m,vec3(.36,.2,.15),.35*w1*smoothstep(.74,.88,vn(vec2(l.x*.5-l.y*.8,l.y*.5+l.x*.8)*vec2(9.,1.2)+4.))); wool=2.6; N=normalize(N+uM[0]*(n2-.5)*.22*w1+uM[1]*(n3-.5)*.22*w1); m=mix(m,vec3(.62,.61,.57),edge*.7); } // felt: no weave, only matted wool
    else if(k<8.5){ rim=1.; float n1=vn(l*1.6+2.*vn(l*.9)), n2=vn(l*vec2(5.,3.)+n1*2.); m=vec3(.45,.40,.31)*(.74+.2*n1+.2*n2+.14*vn(l*13.)*f); wool=2.4;
      if(e<-.5){ float h=-1.-e, q=fract(h/.44-.36), ply=floor(h/.44-.36); m*=(.72+.16*mod(ply,2.)+.24*vn(vec2(l.y*3.,h*16.)))*mix(1.,smoothstep(0.,.22,min(q,1.-q)),.8); } // the straight side: the plies lie on each other
      else { for(int i=0;i<4;i++){ float at=.15+1.88*float(i); m*=1.-.42*exp(-pow((e-at+.05)/.13,2.)); }                                     // the end of each ply
        float w=2.1, tz=(l.x*.6+l.y)/w, t2=(l.y-l.x*.6)/w; float g1=fract(tz)-.5, g2=fract(t2)-.5, a1=abs(g1)*w, a2=abs(g2)*w, din=max(exp(-a1*a1/.03),exp(-a2*a2/.03))*smoothstep(.2,.7,e);
        N=normalize(N-up_(din)*.16); m*=1.-.5*din; float st=max((1.-smoothstep(.035,.075+px*.5,a1))*step(.38,fract(t2*2.6)),(1.-smoothstep(.035,.075+px*.5,a2))*step(.38,fract(tz*2.6)))*smoothstep(.2,.5,e); m=mix(m,vec3(.78,.75,.68),st*.7); } } // wadding, quilted through all four plies in diamonds
    else { float w=vn(vec2(l.x*.2+.04*l.y,l.y*.03))*1.2+.12*vn(vec2(l.x*.6,l.y*.06)+4.); m=mix(uSilk,vec3(dot(uSilk,vec3(.33))),.1)*.34*(.9+.2*vn(l*vec2(3.,.4))); N=normalize(N+uM[0]*(w-.66)*.6); vec3 R=reflect(-V,N); gl=22.; sp=uSilk*.9+.05; m+=(uSilk+.04)*.34*pow(max(0.,1.-abs(dot(R,uM[0])+.25)),3.)*sh; m=mix(m,uSilk*.8,edge*.5); wool=0.; float hem=exp(-pow((e-1.5)/(.07+px*.5),2.)); m*=1.-.6*hem; m*=1.+.22*(1.-smoothstep(1.4,1.5,e)); N=normalize(N-out_*.5*exp(-pow((e-1.62)/.1,2.))); m=mix(m,uSilk*1.3+.03,(1.-smoothstep(.03,.05+px*.4,abs(e-1.3)))*step(.72,fract(s_/.8))*.6); } // its edge is folded in and felled // lining: satin, it shines where it folds
    m*=.72+.28*rim; c=lit(m,N,V,sh,1.,gl,sp,wool); }
  gl_FragColor=vec4(c,whole_);
}`;
const WALL = 'varying vec2 vU; uniform float uDim; void main(){ float d=length((vU-vec2(-.1,.06))*vec2(1.,.9)); gl_FragColor=vec4(mix(vec3(.05,.059,.066),vec3(.016,.021,.024),max(uDim,smoothstep(0.,.34,d))),1.); }'; // the dark of the workroom, a little lighter behind the coat

const BODY = ['fore-', 'side-', 'back-', 'fore+', 'side+', 'back+'];
export function jacket(c) {
  const C = cut(), w = weave(c), scene = new THREE.Group(), v = (...p) => new THREE.Vector3(...p);
  const own = { uM: { value: new THREE.Matrix3() }, uYarn: { value: YARN }, uGrain: { value: grain(c.over) }, uWide: { value: 1.8 }, uPad: { value: 1e4 }, ...w.own, uSilk: { value: v(...linear(c.silk)) }, uRaw: { value: 0 }, uSewn: { value: v(1, 1, -99) }, uSew: { value: new THREE.Vector2() } }, zero = { value: 0 }, one = { value: 1 }, face = { value: 1 }, hole = { value: 0 };
  const mat = (f, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...LIGHT, ...SCAN, ...own, uFlat: zero, uFace: one, uHole: zero, ...o }, vertexShader: VERT, fragmentShader: f, side: THREE.DoubleSide, alphaToCoverage: true });
  // the coat is turned so that the place of the buttonhole lies in the plane of the film
  const [ex, ey] = HOLE.eye, { z, gx, gy } = plane, N = v(-gx, -gy, 1).normalize(), X = v(...HOLE.out, gx * HOLE.out[0] + gy * HOLE.out[1]).normalize(), turn = new THREE.Matrix4().makeBasis(X, N.clone().cross(X), N).transpose(), all = new THREE.Group(); own.uM.value.setFromMatrix4(turn);
  all.quaternion.setFromRotationMatrix(turn); all.scale.setScalar(SCALE); all.position.set(...EYE_AT, 0).sub(v(ex, ey, z).applyMatrix4(turn).multiplyScalar(SCALE)); all.updateMatrix(); scene.add(all);
  const dark = flat => new THREE.ShaderMaterial({ uniforms: { uFlat: flat }, vertexShader: 'attribute vec3 aFlat; uniform float uFlat; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(mix(position,aFlat,uFlat),1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }', side: THREE.DoubleSide }), black = dark(zero), cloth = mat(FRAG), form = mat(FORM), O = {}, flat = {};
  for (const k in C.geo) { let m = cloth, d = black; if (BODY.includes(k)) { flat[k] = { value: 0 }; m = mat(FRAG, { uFlat: flat[k], uHole: k.endsWith('+') ? hole : zero }); d = dark(flat[k]); } else if (k.startsWith('lapel')) m = mat(FRAG, { uFace: face }); else if (/form|button|cuff|baste|canvas|chest|felt|pad|lining/.test(k)) m = form;
    const o = O[k] = new THREE.Mesh(C.geo[k], m); o.name = k; o.frustumCulled = false; o.renderOrder = k.startsWith('lapel') ? 4 : 5; o.userData.depth = d; all.add(o); } // drawn last: what the sewn cloth hides costs nothing
  const wall = O.wall = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).translate(0, 0, -90), new THREE.ShaderMaterial({ uniforms: { uDim: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: WALL })); wall.renderOrder = 6; wall.frustumCulled = false; all.add(wall);
  const spot = (...p) => v(...p).applyMatrix4(all.matrix).add(scene.position).toArray(), way = (...p) => v(...p).applyMatrix4(turn).toArray(), only = (...on_) => { for (const k in O) O[k].visible = on_.includes(k); };
  const WORN = ['form', 'wall', ...BODY, 'lapel-', 'lapel+'], DONE = [...WORN, 'collar', 'sleeve-', 'sleeve+', 'cuff-', 'cuff+', 'pocket-', 'pocket+', 'welt', 'button'], gap = asp => (asp >= 1 ? -1.5 : -4), depth = { lining: 1, pad: 2, felt: 3, chest: 4, canvas: 5, cloth: 6 }, fan = (k, asp, e) => { const a = (C.row.off[k] + depth[k] * gap(asp) + AIR[k]) * e, b = depth[k] * (2 * e + 6 * sin(PI * e)); return [a * cos(FAN) + b * sin(FAN), 0, b * cos(FAN) - a * sin(FAN)]; };
  let apart = 0; const inside = (e, asp) => { apart = e; for (const k in depth) (k === 'cloth' ? ['fore+', 'lapel+'] : [k]).forEach(n => O[n].position.set(...fan(k, asp, e)));
    const o = O.pad, m = v(...PAD.mid), w = smooth(0, 0.4, e), at = v(...on(12, 15, 1, -1.5)).lerp(m.clone().setY(m.y - 3.5), w); o.rotation.set(PAD.turn[0], PAD.turn[1] * w, 0, 'YXZ'); o.scale.set(mix(0.6, 1, w), mix(0.3, 1, w), mix(0.6, 1, w)); o.position.add(at).sub(m.multiply(o.scale).applyEuler(o.rotation)); o.updateMatrix(); /* it waits behind the breast, pressed flat */ };
  let out = 1; const fly = (n, from, k, spin = [0, 0, 0]) => { const q = 1 - k; O[n].position.set(from[0] * out * q, from[1] * q + 14 * sin(k * PI) * (from[1] ? 1 : 0.4), from[2] * q); O[n].rotation.set(...spin.map(a => a * q)); };
  return { scene, turn, update() {}, dispose() { w.dispose(); black.dispose(); },
    // s: { layers 0 to 1 pulled apart; pieces 0 to 1 come to the dummy; sewn: basting in; make 0 to 1: sleeves, collar, pockets }. near: only the lapel and its front, once nothing else of the coat is in the picture, and a way through the eye; open: without the cloth under the eye
    stage(s, { near = false, asp = 1 } = {}) {
      out = max(1, asp / 1.3); // parts still to come wait outside the picture, so further out in a wider one
      for (const k in O) if (k !== 'wall') { O[k].position.set(0, 0, 0); O[k].rotation.set(0, 0, 0); } for (const k in flat) flat[k].value = 0; own.uSewn.value.set(1, 1, -99); own.uPad.value = s.pads ?? 1e4; face.value = 1; hole.value = 0; own.uRaw.value = 0;
      if (s.layers !== undefined) { only('form', 'wall', 'fore+', 'lapel+', ...(s.layers > 0 ? LAYERS.slice(1) : [])); inside(s.layers, asp); own.uSewn.value.set(0, 0, 99); own.uRaw.value = 1; face.value = 0; }
      else if (s.make !== undefined) {
        const m = s.make, p = s.pieces ?? 1; own.uRaw.value = 1 - smooth(0.45, 0.85, m); own.uSewn.value.set(0, s.slit ?? 0, s.pricked ?? 99); face.value = smooth(0.42, 0.8, m); hole.value = 1 - smooth(0.2, 0.3, m); own.uSew.value.set(C.stitches * smooth(0.55, 1, p) + 0.5, C.stitches * smooth(0.45, 0.92, m) + 0.5 * (m > 0));
        only(...(p > 0 ? DONE : ['form', 'wall', 'fore+', 'lapel+']), 'canvas', ...(p > 0.5 && m < 0.93 ? ['baste'] : []));
        const L = smooth, piece = (n, a, b, from, spin) => { const k = L(a, b, p); fly(n, from, k, spin); if (flat[n]) flat[n].value = 1 - L(a + (b - a) * 0.45, b, p); };
        if (p < 1) { piece('side+', 0, 0.4, [130, 10, 30]); piece('back+', 0.06, 0.48, [150, 0, -20], [0, 0.6, 0]); piece('fore-', 0.04, 0.44, [-130, 6, 30]); piece('lapel-', 0.04, 0.44, [-130, 6, 30]); piece('side-', 0.1, 0.5, [-150, -8, 20]); piece('back-', 0.14, 0.54, [-150, 0, -20], [0, -0.6, 0]); piece('sleeve-', 0.25, 0.66, [-120, 26, 40], [0, 0.4, -0.5]); }
        fly('sleeve+', [120, 22, 40], L(0, 0.3, m), [0, -0.5, 0.5]); fly('cuff+', [120, 22, 40], L(0, 0.3, m), [0, -0.5, 0.5]); fly('collar', [0, 95, 25], L(0.16, 0.5, m), [-0.6, 0, 0]); fly('pocket+', [110, -10, 40], L(0.4, 0.72, m)); fly('welt', [110, 6, 40], L(0.44, 0.76, m)); fly('pocket-', [-110, -10, 40], L(0.42, 0.74, m)); fly('button', [30, -80, 60], L(0.55, 0.9, m)); fly('cuff-', [-110, -20, 30], L(0.5, 0.85, m));
      } else { only(...DONE); own.uSewn.value.set(s.sewn ?? 1, near ? 2 : 1, s.pricked ?? -99); }
      if (near) only('lapel+', 'fore+');
    },
    view(name, asp) { const wide_ = asp >= 1, to = C.row.to + 6 * gap(asp) + AIR.cloth, mid = (C.row.from + to) / 2 + 3; const [w, h, a, b, at, focus] = { coat: [...FIT.slice(0, 2), ...VIEW, [0, FIT[2], 0], [3, 3, 11]], house: [wide_ ? 104 : 74, wide_ ? 97 : 112, ...VIEW, [0, FIT[2], 0], [3, 3, 11]], layers: [to - C.row.from + 15, 96, FAN, 0.06, [mid * cos(FAN), -6, 8 - mid * sin(FAN)], [mid, 0, 14]], baste: [wide_ ? 100 : 72, wide_ ? 98 : 110, 0.62, 0.08, [0, -4, 0], [8, 3, 9]], making: [66, 76, 0.5, 0.1, [1, 2, 0], [5, 6, 11]] }[name], size = max(h * min(1, asp), w / max(1, asp)) * SCALE;
      return { at: spot(...at), focus: spot(...focus), dir: way(sin(a) * cos(b), sin(b), cos(a) * cos(b)), up: way(0, 1, 0), size, ap: 0.01, ex: 1, light: way(-0.8, 0.46, name === 'layers' ? 0.75 : name === 'baste' ? 0.62 : 0.4) }; }, // w and h: what must fit in the picture, in centimetres
    marks(name, asp) {
      const pt = { cloth: [17.5, 22], canvas: [12.4, 22], chest: [13, 22], felt: [12.8, 22], pad: [17.5, 26, -5], lining: [16.8, 21.6] }, S = (q, y, o = 0) => on(q, y, 1, o), ready = name === 'layers' ? smooth(0.45, 0.75, apart) : 1;
      return Object.entries(name === 'layers' ? Object.fromEntries(Object.entries(pt).map(([k, [q, y, zz]]) => [k, k === 'pad' ? v(q, y, zz).applyMatrix4(O.pad.matrix).toArray() : S(q, y).map((x, i) => x + fan(k, asp, apart)[i])]))
        : name === 'baste' ? { thread: S(12.2, 8, 0.3), armhole: S(15, 13), canvas: S(8.6, 8, 1.4), inlay: skin(1, seamAt(23, -24), -24), mark: S(3, -14.6) }
        : { shoulder: [16, 25.8, 0], sleeve: [22.6, 18, 2], lapel: S(12.6, 12, 0.8), button: S(0.1, -14.6, 0.5), welt: S(13, 3.4, 0.5), pocket: [-12.5, -27, on(12.5, -27, -1, 1)[2]], front: S(3.6, -42) }).map(([k, p]) => [k, spot(...p), ready]);
    },
    edge: [1.2, 0.6],
    dim(k) { wall.material.uniforms.uDim.value = k; }, // 1: only the dark that lies behind everything else
    // the place on the lapel l centimetres along its edge and d in from it, in the units of the film: [point, the way out of the cloth]
    pin(l, d) {
      const g = C.geo['lapel+'], P = g.attributes.position, E = g.attributes.aE, I = g.index.array; let best = null, off = 1e9;
      for (let i = 0; i < I.length; i += 3) { const [a, b, c] = I.subarray(i, i + 3), ax = E.getY(a), ay = E.getX(a), bx = E.getY(b) - ax, by = E.getX(b) - ay, cx = E.getY(c) - ax, cy = E.getX(c) - ay, D = bx * cy - by * cx; if (abs(D) < 1e-9) continue; const s = ((l - ax) * cy - (d - ay) * cx) / D, t = (bx * (d - ay) - by * (l - ax)) / D, out = max(0, -s) + max(0, -t) + max(0, s + t - 1); if (out < off) { off = out; best = [a, b, c, s, t]; if (!out) break; } }
      const [a, b, c, s, t] = best, V = i => v(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(all.matrix), A = V(a), u = V(b).sub(A), w_ = V(c).sub(A), n = u.clone().cross(w_).normalize(); if (n.z < 0) n.negate(); return [A.addScaledVector(u, s).addScaledVector(w_, t).toArray(), n.toArray()];
    }
  };
}
