// The finished jacket on the tailor's dummy. Units here are centimetres: x to the right as you look, y up, z to you, 0 is the middle of the chest.
// Every part is a small grid laid by a function, as a tailor lays a pattern on a body: torso, fronts, lapels, collar, sleeves, pockets. One half is drawn, the other is its mirror.
import * as THREE from 'three';
import { linear, clamp, mix, smooth, spline, wave, LIGHT, LIT, LITE } from './yarn.js';

const { sin, cos, abs, min, max, sqrt, hypot, exp, PI, asin } = Math;
// The buttonhole of the film is the lapel's own. One yarn of the film is 1/7.5 cm here, so hole and edge fit; HOLE turns the hole square to the lapel's edge
const SCALE = 7.5, EYE_AT = [4.6, 0.5], YARN = 0.05; // YARN: centimetres from yarn to yarn. In life 0.034: half as big again, so that a screen can still show the weave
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

function fronts(G, s) { // one sheet from the front edge round the side to the middle of the back
  const nu = 50, nv = 74;
  lay(G, nu, nv, (i, j) => {
    const v = max(0, j - 1) / (nv - 1), yn = mix(-46.5, 25, mix(v, 0.5 - 0.5 * cos(PI * v), 0.88)), A = wide(yn), e0 = yn < 20 ? edge(yn) : edge(20) + (yn - 20) * 0.2, d = i < 5 ? TUCK[i][0] : null, a0 = asin(clamp((e0 + 0.2) / A, -1, 1)), u = (i - 4) / (nu - 4);
    const f = i < 5 ? asin(clamp((e0 + d) / A, -1, 1)) : mix(a0, PI, u * 0.8 + 0.2 * u * u), q = A * sin(f), y = yn + smooth(0.6, 1, v) * (top(q) - 25), back = f > PI / 2;
    let z = chest(q, y, s, back) + (back ? 0 : flare(q - e0, y)) - (i < 5 ? TUCK[i][1] : 0); const hem = j === 0 ? 0.5 : j === 1 ? 0.12 : 0, k = f / PI * 2 - 1; // the hem is turned in
    return [s * (q - hem * smooth(0.5, 0.95, 1 - abs(k))), y + (j === 0 ? 1.2 : 0), z - hem * (back ? -1 : 1) * (1 - smooth(0.5, 0.95, 1 - abs(k))), ...turned(s * (f < 1 ? q + (1 - cos(f)) * 4 : A * 0.84 + (f - 1) * 14.5 + 1.84), y - hem * 2, 0), y < -12 && i && f < 1 ? q - e0 : 99, y];
  }, { flip: s < 0 });
}
const plane = (() => { const [x, y] = HOLE.eye, h = (x, y) => chest(x, y, 1) + 0.62, e = 0.01, z = h(x, y), gx = (h(x + e, y) - h(x - e, y)) / 2 / e, gy = (h(x, y + e) - h(x, y - e)) / 2 / e; return { z, gx, gy }; })();
// the front as it lies under a pocket, lapel or collar, o centimetres above it
const on = (q, y, s, o) => { const e = 0.05, gx = (chest(q + e, y, s) - chest(q - e, y, s)) / 2 / e, gy = (chest(q, y + e, s) - chest(q, y - e, s)) / 2 / e, l = hypot(gx, gy, 1); return [s * (q - gx / l * o), y - gy / l * o, chest(q, y, s) + o / l]; };
function lapel(G, s) {
  const na = 64, OUT = spline([[-1.8, -13.2, 0], [-1.1, -11.2, 0], [0.7, -9, 0], ...[1, 0.8, 0.6, 0.4, 0.2, 0].map(t => [0, 1].map(i => (1 - t) ** 2 * EDGE[0][i] + 2 * t * (1 - t) * EDGE[1][i] + t * t * EDGE[2][i]).concat(0))], na + 1), S = [0]; for (let j = 1; j <= na; j++) S.push(S[j - 1] + hypot(OUT[j][0] - OUT[j - 1][0], OUT[j][1] - OUT[j - 1][1]));
  let foot = 0, near = 9; OUT.forEach((p, j) => { const d = hypot(p[0] - HOLE.foot[0], p[1] - HOLE.foot[1]); if (d < near) { near = d; foot = S[j] + (HOLE.foot[1] - p[1]); } });
  const IN = [[0.6, -0.1], [-0.12, 0.16], [-0.34, 0.5], [-0.24, 0.86], [0.08, 1.12]], FAR = [[1, 0], [0.55, 0], [0.24, 0], [0.09, 0.04], [0.02, 0.14], [0, 0.28], [0.12, 0.44], [0.6, 0.5]], mid = 13, nu = IN.length + mid + FAR.length - 1;
  lay(G, nu, na, (i, j) => {
    const a = j / na, R = ROLL[0].map((x, k) => mix(x, ROLL[1][k], a)), E = OUT[j], w = hypot(E[0] - R[0], E[1] - R[1]) + 1e-4, big = min(1, w / 3.4); let r, h, drop = 0, d = 99;
    if (i < IN.length) { r = IN[i][0] * big; h = IN[i][1] * big; } else if (i < IN.length + mid) { r = mix(0.08 * big, w - big, ((i - IN.length + 1) / (mid + 1)) ** 1.15); } else { const [x, y] = FAR[i - IN.length - mid]; r = w - x * big; drop = y * big; }
    const t = clamp(r / w); if (i >= IN.length) h = (0.5 + 0.08 * (1 - t)) * big + 1.05 * big * exp(-((r / (3 * big)) ** 2)) * (1 - smooth(0.75, 1, t)); if (i >= IN.length - 1) d = i >= nu ? 2.9 : w - r;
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
  const N = new THREE.Vector3(...n).normalize(), X = new THREE.Vector3(0, 1, 0).cross(N).normalize(), U = N.clone().cross(X), prof = [[1, 0], [1, 0.16], [0.95, 0.25], [0.86, 0.28], [0.76, 0.25], [0.66, 0.17], [0.5, 0.14], [0.25, 0.14], [0.001, 0.14]];
  lay(G, 24, prof.length - 1, (i, j) => { const a = i / 24 * 2 * PI, [k, h] = prof[j], x = cos(a) * k * r, y = sin(a) * k * r, z = h * r + 0.06; return [at[0] + X.x * x + U.x * y + N.x * z, at[1] + X.y * x + U.y * y + N.y * z, at[2] + X.z * x + U.z * y + N.z * z, cos(a) * k, sin(a) * k, 1, r]; }, { ring: true });
}

// how much of the room each point sees: the whole thing is laid out as heights seen from the front, and every point looks round over them
function open_(all) {
  const C = 0.4, W = 170, H = 262, X = -34, Y_ = -56, M = new Float32Array(W * H).fill(-40);
  for (const G of all) for (let t = 0; t < G.idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => { const i = G.idx[t + k] * 3; return [(G.p[i] - X) / C, (G.p[i + 1] - Y_) / C, G.p[i + 2]]; }), D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (abs(D) < 1e-6) continue;
    for (let y = max(0, Math.ceil(min(a[1], b[1], c[1]))); y <= min(H - 1, max(a[1], b[1], c[1])); y++) for (let x = max(0, Math.ceil(min(a[0], b[0], c[0]))); x <= min(W - 1, max(a[0], b[0], c[0])); x++) { const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / D, v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / D; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const z = a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v, o = y * W + x; if (z > M[o]) M[o] = z; }
  }
  for (const G of all) { G.a = []; for (let i = 0; i < G.p.length; i += 3) {
    const [x, y, z] = [G.p[i], G.p[i + 1], G.p[i + 2]], n = [G.n[i], G.n[i + 1], G.n[i + 2]]; let s = 0; const K = 12;
    for (let k = 0; k < K; k++) { const a = k / K * 2 * PI + 0.2, cx = cos(a), cy = sin(a); let best = 0; for (const r of [0.8, 1.7, 3.2, 6, 10]) { const g = Math.round((x + cx * r - X) / C), h = Math.round((y + cy * r - Y_) / C); if (g < 0 || h < 0 || g >= W || h >= H) continue; const dz = M[h * W + g] - z - 0.12; if (dz <= 0 && n[2] > 0.2) { const e = (cx * r * n[0] + cy * r * n[1] + dz * n[2]) / hypot(r, dz); best = max(best, e * (1 - r / 16)); } else if (dz > 0) best = max(best, clamp((cx * r * n[0] + cy * r * n[1] + dz * n[2]) / hypot(r, dz)) * (1 - r / 16)); } s += best; }
    G.a.push(clamp(1 - 1.25 * s / K, 0.06, 1)); } }
}
let parts; // the cut never changes, the cloth does
function cut() {
  if (parts) return parts; const near = pile(), rest = pile(), form = pile(); let half = 0; for (const s of [-1, 1]) { half = near.idx.length; lapel(near, s); fronts(near, s); /* the lapel first: what it hides is then not shaded */ collar(rest, s); sleeve(rest, s); patch(rest, s, 7.6, 17.3, -24.8, -23.6, 5.6, 1.5, 0.35); }
  patch(rest, 1, 9.6, 16.4, 2.5, 3.7, 2.5, 0, 0); stand(form); const [bx, by] = [0.1, -14.6]; button(form, on(bx, by, 1, 0.02), [0, 0, 1], 1.02);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const p = ringAt(57 - 2.4 - k * 1.5, 0.5, s); button(form, p.slice(0, 3), [s * 1, 0, 0.7], 0.74); }
  open_([near, rest, form]);
  // the triangles under the eye of the buttonhole come last, so they can be left out when the camera goes through it
  const I = near.idx, eye = [], other = [], P = near.p, [ex, ey] = HOLE.eye; for (let i = 0; i < I.length; i += 3) { const t = I.slice(i, i + 3), hit = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.33, 0.33, 0.34]].some(w => hypot(w.reduce((a, k, n) => a + k * P[t[n] * 3], 0) - ex, w.reduce((a, k, n) => a + k * P[t[n] * 3 + 1], 0) - ey) < 0.6); (hit ? eye : other).push(...t); } near.idx = [...other, ...eye];
  const make = G => { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', G.p, 3], ['normal', G.n, 3], ['aC', G.c, 2], ['aE', G.e, 2], ['aO', G.a, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(G.idx); return g; };
  return parts = { near: make(near), rest: make(rest), form: make(form), shut: other.length, half };
}

function weave(c) { // forty ends by forty picks, drawn once. rgb is colour, a is height
  const N = 40, K = 16, S = N * K, d = new Uint8Array(S * S * 4), wa = c.warp.map(linear), we = c.weft.map(linear);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = Math.floor(x / K), j = Math.floor(y / K), u = (x + 0.5) / K - i - 0.5, v = (y + 0.5) / K - j - 0.5, up = c.over(i, j), col = up ? wa[i % wa.length] : we[j % we.length];
    const across = up ? u : v, on = up ? v : u, k = Math.sqrt(Math.max(0, 1 - (across * 1.9) ** 2)), ends = 1 - 0.35 * (2 * on) ** 4, ply = 0.86 + 0.14 * Math.sin((on * 2.2 + across * 1.6) * 6.283), hgt = k * ends, o = (y * S + x) * 4;
    for (let q = 0; q < 3; q++) d[o + q] = 255 * Math.pow(clamp(col[q] * (0.25 + 0.85 * hgt) * ply), 1 / 2.2); d[o + 3] = 255 * hgt;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

const VERT = 'attribute vec2 aC,aE; attribute float aO; varying vec3 vP,vN,vQ; varying vec2 vC,vE; varying float vO; void main(){ vQ=position; vC=aC; vE=aE; vO=aO; vN=mat3(modelMatrix)*normal; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }';
const LAMP = /* glsl */`${LIT}
varying vec3 vP,vN,vQ; varying vec2 vC,vE; varying float vO; uniform vec3 uSilk; uniform mat3 uM;
float shade(vec3 p,vec3 n){                           // as shadow() in yarn.js, but as wide as a window makes it at the size of a coat
  vec3 c=(uShM*vec4(p+n*uShZ*.0011,1.)).xyz*.5+.5; if(any(lessThan(c,vec3(0)))||any(greaterThan(c,vec3(1)))) return 1.;
  float a=ign(gl_FragCoord.xy)*6.2832, w=2./uShZ, b=0., k=0., big=min(13.,uShZ*.02);
  for(int i=0;i<6;i++){ float r=sqrt((float(i)+.5)/6.)*big*w, t=a+float(i)*2.39996; float d=texture2D(uSh,c.xy+r*vec2(cos(t),sin(t))).r; if(d<c.z-.0011){ b+=d; k+=1.; } }
  if(k<.5) return 1.; float pen=clamp((c.z-b/k)*uShZ*.3,big*.12,big)*w, s=0.;
  for(int i=0;i<${LITE ? 7 : 12};i++){ float r=sqrt((float(i)+.5)/${LITE ? 7 : 12}.)*pen, t=a+float(i)*2.39996; s+=step(c.z-.0011,texture2D(uSh,c.xy+r*vec2(cos(t),sin(t))).r); }
  return s/${LITE ? 7 : 12}.;
}
vec3 lit(vec3 col,vec3 N,vec3 V,float sh,float ao,float gloss,vec3 spec,float wool){
  float ndl=dot(N,uL), wrap=clamp((ndl+.22)/1.22,0.,1.); vec3 up=uM[1], c=col*(vec3(3.5,3.36,3.15)*wrap*mix(.05,1.,sh)*mix(.6,1.,ao)+vec3(.33,.38,.44)*(.55+.45*dot(N,up))*ao+vec3(.5,.46,.42)*max(0.,dot(N,normalize(uM*vec3(.8,-.1,.45))))*.5*ao);
  float graz=pow(1.-clamp(dot(N,V),0.,1.),2.5); c+=(col+.03)*graz*wool*(1.6*sh*max(0.,ndl+.3)+.5*ao);                  // wool: a soft bloom where it turns away
  return c+pow(max(0.,dot(N,normalize(uL+V))),gloss)*sh*spec;
}`;
const FRAG = /* glsl */`${LAMP}
uniform sampler2D uW; uniform float uYarn,uWide; const vec2 EYE=vec2(${HOLE.eye}), TAIL=vec2(${HOLE.tail});
float hole(vec2 p,vec2 a,vec2 b,out float s){ vec2 d=b-a; float l=length(d); d/=l; vec2 q=p-a; s=dot(q,d); float w=dot(q,vec2(-d.y,d.x)), m=length(q-d*clamp(s,0.,l)), eye=length(q-d*.06)-.075; // a is the eye
  if(abs(s-l)<.045&&abs(w)<.2) return .1; if(eye<.09) s=atan(w,s-.06)*.13; return min(m,max(eye,0.)); }
void main(){
  vec3 V=normalize(cameraPosition-vP), N=normalize(vN), G=N; vec2 cx=dFdx(vC), cy=dFdy(vC); vec3 dx=dFdx(vP), dy=dFdy(vP); float px=max(length(vec2(cx.x,cy.x)),length(vec2(cx.y,cy.y))), ao=vO;
  if(!gl_FrontFacing) N=G=-N; if(!gl_FrontFacing&&vE.x>3.){ vec3 s=mix(uSilk,vec3(dot(uSilk,vec3(.33))),.2)*.5*(.9+.2*vn(vC*vec2(3.,.4))); gl_FragColor=vec4(lit(s,N,V,shade(vP,N),ao*.8,18.,uSilk*.8,0.),1.); return; } // the lining: satin in the colour of the silk. The edge itself is faced with cloth
  // the cloth, as the film showed it
  vec3 T=normalize(cross(dy,N)*cx.x+cross(N,dx)*cy.x+1e-12), B=normalize(cross(dy,N)*cx.y+cross(N,dx)*cy.y+1e-12); vec2 uv=vC/(uYarn*40.)+vec2(${EYE_AT.map(x => (x + 0.5) / 40)}), g=vec2(0.); vec4 w=texture2D(uW,uv,.9*smoothstep(.02,.1,px));
  float gr=px/(uYarn*40.); if(gr<.05){ float t=max(1./480.,gr*.7); g+=vec2(texture2D(uW,uv+vec2(t,0)).a-texture2D(uW,uv-vec2(t,0)).a,texture2D(uW,uv+vec2(0,t)).a-texture2D(uW,uv-vec2(0,t)).a)*(1./480.)/t*.5; }
  vec3 col=pow(w.rgb,vec3(2.2))*.8; float f1=1.-smoothstep(.03,.11,px), f2=1.-smoothstep(.05,.2,px);                    // what is finer than a pixel is left out, or it would crawl as the camera moves
  float thick=mix(1.,vn(vec2(vC.x*11.,vC.y*.7))+vn(vec2(vC.x*.7,vC.y*11.)+9.),f1), nap=mix(1.,vn(vC*7.)+vn(vC*15.+4.),f2); col*=.62+.27*thick+.12*nap; col*=.86+.14*(vn(vec2(vC.x*2.6,vC.y*.35))+vn(vec2(vC.x*.35,vC.y*2.6)+5.));
  if(f2>0.){ float t=.63; g+=vec2(vn(vC*9.+vec2(t,0.))-vn(vC*9.-vec2(t,0.)),vn(vC*9.+vec2(0.,t))-vn(vC*9.-vec2(0.,t)))*.1*f2; }
  float silk=0., worked=.8, d=vE.x;
  if(d<1.6){                                          // the edge is pricked by hand
    float u=fract(vE.y/.6533)-.5, wd=max(.055,px*.6), k=exp(-pow((d-.6)/wd,2.))*.055/wd*step(d,1.5)*step(-45.6,vQ.y), m=k*exp(-pow(u/.3,4.)), dip=exp(-pow((d-.6)/.16,2.)); col*=1.-.35*k*(1.-m); col*=1.-.16*dip*(.5+.5*cos(u*6.283)); g.x+=(d-.6)/.16*dip*.22*(.4+.6*cos(u*6.283)); silk=max(silk,mix(smoothstep(.4,.7,m)*.6,m*.38,smoothstep(.03,.08,px))); }
  vec2 p=vQ.xy; float lap=step(0.,p.x), s, d1=1e3; vec2 eye=EYE; if(length(p-EYE)<3.6&&d<90.) d1=hole(p,EYE,TAIL,s)/uWide; else if(abs(p.y+14.6)<.6&&abs(p.x-1.1)<1.6){ eye=vec2(-.2,-14.6); d1=hole(p,eye,vec2(2.3,-14.6),s); }
  if(d1<.5){ float tooth=.5+.5*cos(s*6.283/.075); tooth=mix(.6,tooth,smoothstep(.05,.02,px)); float so=max(0.,px-.03), rim=1.-smoothstep(.155+.025*tooth-so*.4,.18+.025*tooth+so*.6,d1), slot=(1.-smoothstep(.015,.035+so,d1))*(1.-smoothstep(.05,.14,px)*.5), cord=sqrt(max(0.,1.-pow((d1-.1)/.11,2.))); silk=max(silk,rim*(1.-slot)); worked=mix(1.,(.3+.7*cord)*(.42+.58*tooth),rim); g.y-=rim*(d1-.075)*7.*sign(dot(p-eye,vec2(0.,1.)))*step(.5,1.-slot)*.6; ao*=1.-.85*slot; ao*=1.-.35*(1.-smoothstep(.15,.4,d1))*(1.-rim); }
  col=mix(col,uSilk*(1.15*worked),silk); N=normalize(N-T*g.x-B*g.y); float sh=shade(vP,G);
  gl_FragColor=vec4(lit(col,N,V,sh,ao,9.,vec3(.035)+silk*.35*uSilk,1.),1.);
}`;
const FORM = /* glsl */`${LAMP}
void main(){
  vec3 V=normalize(cameraPosition-vP), N=normalize(vN), G=N; if(!gl_FrontFacing) N=-N; float k=vE.x, px=length(fwidth(vQ))*.7, sh=shade(vP,G); vec3 c;
  if(k<.5){ float x=abs(vQ.x), y=vQ.y, f=1.-smoothstep(.04,.14,px); vec2 l=vec2(vC.x*17.,y); vec3 col=vec3(.42,.355,.265)*(.88+.16*f*(vn(l*vec2(9.,1.2))+vn(l*vec2(1.2,9.))-1.)+.12*vn(l*vec2(3.,.4))+.1*vn(l*vec2(.4,3.)+7.)); // unbleached linen, seamed down the middle and over the bust
    float prin=8.6-1.8*exp(-(y+14.)*(y+14.)/120.)-smoothstep(8.,26.,y)*3.6, w=.07+px, a=min(min(x,abs(x-prin)),abs(y-27.2+.03*x*x)), seam=1.-smoothstep(w*.4,w,a); col*=1.-.42*seam; N=normalize(N+uM[0]*sign(vQ.x)*(1.-smoothstep(0.,.5,a))*.1);
    float tape=1.-smoothstep(.55,.55+px,abs(y+14.)); col=mix(col,vec3(.05,.05,.052),tape*.8); c=lit(col,N,V,sh,vO,10.,vec3(.02),.35); }
  else if(k<1.5){ vec2 b=vC; float m=vn(b*vec2(2.,7.)+3.+vQ.y)*.6+vn(b*vec2(5.,16.))*.4; vec3 col=mix(vec3(.013,.011,.01),vec3(.17,.125,.085),m*m*m*1.6); float ho=1.-smoothstep(.07,.1+px,length(abs(b)-.17)), th=(1.-smoothstep(.05,.07+px,abs(abs(b.x)-.17)))*step(abs(b.y),.19); col=mix(col*(1.-.9*ho),uSilk*.6,th); c=lit(col,N,V,sh,max(vO,.5),60.,vec3(.5),.15); }
  else if(k<2.5){ float a=vn(vec2(vQ.x*1.3+vQ.z*.4,vQ.y*.25))*3.+vn(vec2(vQ.x*5.,vQ.y*.6+vQ.z*2.)), r=.5+.5*sin(a*7.); vec3 col=mix(vec3(.1,.046,.02),vec3(.2,.1,.046),r*.6+.2*vn(vQ.xy*vec2(14.,2.))); c=lit(col,N,V,sh,vO,46.,vec3(.42,.38,.33),.5); }
  else c=lit(vec3(.02,.021,.023),N,V,sh,vO,34.,vec3(.4),.3);
  gl_FragColor=vec4(c,1.);
}`;
const WALL = 'varying vec2 vU; void main(){ float d=length((vU-vec2(-.1,.06))*vec2(1.,.9)); gl_FragColor=vec4(mix(vec3(.034,.041,.046),vec3(.016,.021,.024),smoothstep(0.,.36,d)),1.); }'; // the dark of the workroom, a little lighter behind the coat

export function jacket(c) {
  const C = cut(), w = weave(c), scene = new THREE.Group(), own = { uM: { value: new THREE.Matrix3() }, uYarn: { value: 1 / SCALE }, uWide: { value: 1 }, uW: { value: w }, uSilk: { value: new THREE.Vector3(...linear(c.silk)) } }, uniforms = { ...LIGHT, ...own }, mat = (f, o = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: f, side: THREE.DoubleSide, ...o }), v = (...p) => new THREE.Vector3(...p);
  // the coat is turned so that the place of the buttonhole lies in the plane of the film
  const [ex, ey] = HOLE.eye, { z, gx, gy } = plane, N = v(-gx, -gy, 1).normalize(), X = v(...HOLE.out, gx * HOLE.out[0] + gy * HOLE.out[1]).normalize(), turn = new THREE.Matrix4().makeBasis(X, N.clone().cross(X), N).transpose(), all = new THREE.Group(); own.uM.value.setFromMatrix4(turn);
  all.quaternion.setFromRotationMatrix(turn); all.scale.setScalar(SCALE); all.position.set(...EYE_AT, -1.25).sub(v(ex, ey, z).applyMatrix4(turn).multiplyScalar(SCALE)); all.updateMatrix(); scene.add(all);
  const dark = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }', side: THREE.DoubleSide }), cloth = mat(FRAG), put = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; if (cast) o.userData.depth = dark; all.add(o); return o; }; // drawn last: what the sewn cloth hides costs nothing
  put(C.near, cloth); const more = [put(C.rest, cloth), put(C.form, mat(FORM)), put(new THREE.PlaneGeometry(900, 900).translate(0, 0, -90), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vU; void main(){ vU=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: WALL }), false)]; more[2].renderOrder = 6;
  const spot = (...p) => v(...p).applyMatrix4(all.matrix).add(scene.position).toArray(), way = (...p) => v(...p).applyMatrix4(turn).toArray();
  return { scene, update() {}, dispose() { w.dispose(); dark.dispose(); },
    show(whole, open) { const from = whole ? 0 : C.half; more.forEach(o => { o.visible = whole; }); C.near.setDrawRange(from, (open ? C.shut : C.near.index.count) - from); }, // close by only the lapel with the buttonhole and its front are there; open: without the cloth under the eye
    away(asp) { const size = max(FIT[1] * min(1, asp), FIT[0] / max(1, asp)) * SCALE, [a, b] = VIEW; return { at: spot(0, FIT[2], 0), focus: spot(3, 3, 11), dir: way(sin(a) * cos(b), sin(b), cos(a) * cos(b)), up: way(0, 1, 0), size, ap: 0.012, ex: 1.22, light: way(-0.8, 0.46, 0.4) }; }, // the whole coat
    // from close by the yarn of the coat is as big as the yarn of the film. While the camera draws back it shrinks to its own size, round the buttonhole
    far(size) { const f = smooth(120, 322, size); own.uYarn.value = exp(mix(Math.log(1 / SCALE), Math.log(YARN), f)); own.uWide.value = mix(2.5, 1, f); } };
}
