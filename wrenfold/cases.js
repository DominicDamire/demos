// The four cases, as numbers: outlines, widths, how the straps fall and how each watch is held in its room. Millimetres, no scene, so node can test it.
// All four take the same movement, 30 mm across, so every case has the same floors: dial at 0, back at -6.5, crown on the line of the stem.
import { TAU, smooth, mix, join, bar, poly, shrink, trace } from './shapes.js';
const { cos, sin, abs, pow, PI } = Math;

// The Yard is round and needs no outline: bowed flanks, and one bent wire at each end for the strap
export const ROUND = { r: 19, wire: { x: 11.3, y: 21.2, r: 0.8, z: -3.5 } };
// The Night Post: a cushion, with two shoulders beside the crown
const pillow = (a, n) => (x, y) => a * (pow(pow(abs(x) / a, n) + pow(abs(y) / a, n), 1 / n) - 1);
export const CUSHION = { half: 20.5, bezel: 18.9, open: 15.3, outline: () => trace(join(1.6, pillow(20.5, 3.4), bar(17.5, 7.4, 21.6, 4.75, 1.15), bar(17.5, -7.4, 21.6, -4.75, 1.15)), 25, 0.3) };
// The Reservoir: eight sides, and the bracelet starts inside the case
const eight = a => Array.from({ length: 8 }, (_, i) => { const t = (i - 0.5) / 8 * TAU, r = a / cos(PI / 8); return [r * cos(t), r * sin(t)]; });
export const OCTAGON = { half: 19.75, bezel: 19.1, open: 15.7, track: 15.25, side: (a, r = 0.3) => poly(eight(a), r, 4),
  shoulder: { top: [[13, -1.1], [17.4, -1.1], [20.4, -1.75], [23.2, -3.7]], low: [[13, -5.6], [17, -5.7], [20, -6], [22.2, -6.6]], half: y => mix(15.4, 13.1, smooth(13, 23, y)) } };
// how far out from the middle the ray at angle a, clockwise from twelve and o beside the middle, meets eight sides that lie d out
export const reach = (a, d, o = 0) => Math.min(...Array.from({ length: 8 }, (_, k) => { const t = a - k / 8 * TAU; return cos(t) > 0.3 ? (d + o * sin(t)) / cos(t) : 1e9; }));
// The Lamplighter: a lantern. Three steps in from the sides, and the glass steps with them
const step = (a, b, c, d) => [[a, -b], [a, b], [c, b], [c, d], [-c, d], [-c, b], [-a, b], [-a, -b], [-c, -b], [-c, -d], [c, -d], [c, -b]];
const BODY = (() => { const q = [[17, 0], [17, 15.4], [14.3, 15.4], [14.3, 19], [11.4, 19], [11.4, 24.2], [8.7, 24.2], [8.7, 20.9]], up = [...q.slice(1), ...q.slice(1).reverse().map(([x, y]) => [-x, y])]; return [...up, ...up.map(([x, y]) => [-x, -y])]; })();
const FRAME = step(15.8, 14.2, 13.1, 17.8);
export const LANTERN = { half: 17, long: 48.4, body: o => poly(shrink(BODY, o)), frame: o => poly(shrink(FRAME, o)), pane: o => shrink(FRAME, 2.2 + o) }; // body: the case, frame: the bezel, pane: the opening. o: how far in from its edge
// a profile of [how far in, how high], from the outside up and in, whose outer edges are rounded to r, as a polishing wheel leaves them. Beside each round comes one more point, so that the flat stays flat
export const eased = (line, r = 0.1, k = 3) => line.flatMap((B, i) => {
  const A = line[i - 1], C = line[i + 1]; if (!A || !C) return [B]; const a = Math.hypot(B[0] - A[0], B[1] - A[1]), c = Math.hypot(C[0] - B[0], C[1] - B[1]), u = [(B[0] - A[0]) / a, (B[1] - A[1]) / a], v = [(C[0] - B[0]) / c, (C[1] - B[1]) / c], turn = Math.atan2(u[1] * v[0] - u[0] * v[1], u[0] * v[0] + u[1] * v[1]); if (turn < 0.2) return [B]; // an inner corner stays sharp
  const t = Math.min(r * Math.tan(turn / 2), a * 0.4, c * 0.4), at = (d, s) => [B[0] + d[0] * s, B[1] + d[1] * s], P = at(u, -t), Q = at(v, t); return [at(u, -t * 1.15), ...Array.from({ length: k + 1 }, (_, j) => { const q = j / k; return [0, 1].map(n => (1 - q) ** 2 * P[n] + 2 * q * (1 - q) * B[n] + q * q * Q[n]); }), at(v, t * 1.15)];
});
// where the ray at angle a, clockwise from twelve, meets a polygon: x, y, and which way that side faces
export const ray = (pts, a) => { const u = [sin(a), cos(a)]; let best = [1e9]; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], d = [q[0] - p[0], q[1] - p[1]], k = u[0] * d[1] - u[1] * d[0], t = (p[0] * d[1] - p[1] * d[0]) / k, s = (p[0] * u[1] - p[1] * u[0]) / k; if (t > 0 && t < best[0] && s >= -1e-9 && s <= 1 + 1e-9) best = [t, Math.atan2(d[1], -d[0])]; }); return [u[0] * best[0], u[1] * best[0], best[1]]; };

// how a strap falls away from the case: y and z, for the long side at twelve and the one at six
const CALF = [[19.7, -2.9], [22.6, -4.1], [25.6, -7.4], [27.2, -13], [27.2, -21], [24.6, -32], [16.5, -42]];
export const FALL = { calf: [[...CALF, [0, -46.5]], [...CALF, [8, -46.6], [0, -48.9], [-8.5, -48], [-17.5, -43.4], [-24, -35.5]]],
  bracelet: [[[22.6, -4.9], [26.2, -7.8], [28.4, -12.6], [28.6, -18.5], [26, -24.5], [20.5, -29], [13, -31.5]], [[22.6, -4.9], [26.4, -7.8], [28.8, -12.6], [29, -18.5], [26.8, -24.5], [21.5, -29.4], [14, -32.2], [5, -33.2]]] };
// what each case takes from the shared parts: its back, its dial plate, its minute track; then the strap: how wide, how far out, how far down
export const CASES = {
  round: { back: 'round', plate: 'round', track: 'round', strap: [1, 0.2, -0.3] },
  cushion: { back: 'round', plate: 'round', track: 'cushion', strap: [1, 0, 0] },
  octagon: { back: 'round', plate: 'octagon', track: 'octagon', strap: [1, 0, 0] },
  lantern: { back: 'lantern', plate: 'lantern', track: 'lantern', strap: [0.85, 2, -1] },
};

// What the closed strap rests on, stands.js has its shape. high: its top over the ground. axis: how far behind the dial its middle lies, under the lowest part of the strap
export const STANDS = { high: 3, axis: 17 };
// How each watch stands in its room: like a piece in a jeweller's window. Twelve is straight up and nothing is ever rolled, so there is no number for it. The watches only turn about the upright axis of the stand: left, right, left, right on the walk.
// at: tilt and turn, in radians; the tilt is the same for all, it is the camera looking down a little. x: where the stand is, right of the middle, mm. floor: the ground of the room, from rooms.js. from, to: how much further it is turned when it comes in out of the room before and when it leaves for the next
export const HAZE = 0.022; // how shallow the focus is there
export const SIZE = 0.95, DOWN = 0.025, SWAY = [0.06, 13]; // SWAY: how far they turn by themselves to either side, and how long there and back takes, in seconds
export const HANGS = [
  { at: [DOWN, -0.4], x: 2, haze: 0.09, floor: -31, from: 0, to: -0.9 },
  { at: [DOWN, 0.4], x: -2, floor: -32, from: 0.9, to: 0.9 },
  { at: [DOWN, -0.4], x: 2, floor: -31, from: -0.9, to: -1.2 },
  { at: [DOWN, 0.4], x: -2, floor: -33, from: 1.2, to: 0 },
];
// how high the middle of the dial is over the ground, so that the strap just touches the stand
export const rise = look => { const metal = look.strap === 'bracelet', thick = metal ? 1.3 : 1.3 + CASES[look.case].strap[1], l = (metal ? FALL.bracelet : FALL.calf)[1]; return STANDS.high + SIZE * Math.max(...l.map(([y, z]) => (y + thick) * cos(DOWN) + z * sin(DOWN))); };
// The points of the finished straps that can ever be the lowest while the watch leans and turns: half the width, y, z, the same on both sides. Measured on the built watches to 0.2 mm, before CASES moves the strap; the tests hold them against FALL. lantern: the foot of that case
const LOWEST = {
  calf: [[0, -25.4, -3.9], [8.7, -25.5, -4.4], [0, -26.5, -5.2], [8.5, -26.6, -5.8], [9.3, -26.8, -7], [0, -27.7, -7.5], [8.5, -28, -9.1], [0, -28.4, -9.8], [9.5, -27.8, -10.8], [8.4, -28.6, -12.4], [9.4, -28.2, -14.4], [6.9, -28.8, -14.4], [8.4, -28.7, -17.3], [0, -28.8, -18.1], [9.2, -28.1, -19.5], [8.3, -28.4, -20.4], [9, -27.3, -25.3], [7.8, -27.3, -27.4], [0, -26.8, -29.7], [8.5, -26.2, -30.3], [7.7, -26.4, -30.6], [8.7, -24.5, -33.6], [7.6, -24.6, -34.3], [0, -22, -38.1], [7.3, -20.3, -39.9]],
  bracelet: [[12.4, -26.8, -6.2], [12.5, -28, -7.6], [12.5, -29.7, -10.6], [11.6, -30.6, -15.8], [12, -30.5, -15.8], [11.4, -29.9, -20.8], [10.2, -29.5, -22.4], [10.6, -27.8, -25.5]], lantern: [[11.2, -24.2, -0.9]] };
// how deep under the middle of the dial the watch reaches, tilted and turned, as a negative number. three.js turns by y, then x
const depth = (look, tilt, turn) => { const metal = look.strap === 'bracelet', [wide, out, down] = metal ? [1, 0, 0] : CASES[look.case].strap, c = cos(tilt), a = abs(sin(tilt) * sin(turn)), b = sin(tilt) * cos(turn), d = (x, y, z) => y * c - x * a - z * b;
  return Math.min(...LOWEST[metal ? 'bracelet' : 'calf'].map(([x, y, z]) => d(x * wide, y - out, z + down)), ...(LOWEST[look.case] ?? []).map(p => d(...p))); };
// A visitor tips the watch about the middle of its dial, and then the strap would go into the stand or leave it. How much higher it has to be, now that it is held like `now` and not like `own` (tilt and turn), so that it rolls on the stand instead
export const lift = (look, own, now) => depth(look, ...own) - depth(look, ...now);
