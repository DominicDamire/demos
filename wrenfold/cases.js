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
export const OCTAGON = { half: 19.75, bezel: 19.1, open: 15.7, side: (a, r = 0.3) => poly(eight(a), r, 4),
  shoulder: { top: [[13, -1.1], [17.4, -1.1], [20.4, -1.75], [23.2, -3.7]], low: [[13, -5.6], [17, -5.7], [20, -6], [22.2, -6.6]], half: y => mix(15.4, 13.1, smooth(13, 23, y)) } };
// The Lamplighter: a lantern. Three steps in from the sides, and the glass steps with them
const step = (a, b, c, d) => [[a, -b], [a, b], [c, b], [c, d], [-c, d], [-c, b], [-a, b], [-a, -b], [-c, -b], [-c, -d], [c, -d], [c, -b]];
const BODY = (() => { const q = [[17, 0], [17, 15.4], [14.3, 15.4], [14.3, 19], [11.4, 19], [11.4, 24.2], [8.7, 24.2], [8.7, 20.9]], up = [...q.slice(1), ...q.slice(1).reverse().map(([x, y]) => [-x, y])]; return [...up, ...up.map(([x, y]) => [-x, -y])]; })();
const FRAME = step(15.8, 14.2, 13.1, 17.8);
export const LANTERN = { half: 17, long: 48.4, body: o => poly(shrink(BODY, o)), frame: o => poly(shrink(FRAME, o)), pane: o => shrink(FRAME, 2.2 + o) }; // body: the case, frame: the bezel, pane: the opening. o: how far in from its edge
// where the ray at angle a, clockwise from twelve, meets a polygon: x, y, and which way that side faces
export const ray = (pts, a) => { const u = [sin(a), cos(a)]; let best = [1e9]; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], d = [q[0] - p[0], q[1] - p[1]], k = u[0] * d[1] - u[1] * d[0], t = (p[0] * d[1] - p[1] * d[0]) / k, s = (p[0] * u[1] - p[1] * u[0]) / k; if (t > 0 && t < best[0] && s >= -1e-9 && s <= 1 + 1e-9) best = [t, Math.atan2(d[1], -d[0])]; }); return [u[0] * best[0], u[1] * best[0], best[1]]; };

// how a strap falls away from the case: y and z, for the long side at twelve and the one at six
const CALF = [[19.7, -2.9], [22.6, -4.1], [25.6, -7.4], [27.2, -13], [27.2, -21], [24.6, -32], [16.5, -42]];
export const FALL = { calf: [[...CALF, [0, -46.5]], [...CALF, [8, -46.6], [0, -48.9], [-8.5, -48], [-17.5, -43.4], [-24, -35.5]]],
  bracelet: [[[22.6, -4.9], [26.2, -7.8], [28.4, -12.6], [28.6, -18.5], [26, -24.5], [20.5, -29], [13, -31.5]], [[22.6, -4.9], [27.4, -7.6], [32, -11.6], [35, -17], [35, -23], [31, -28.4], [24, -31.6], [15, -33], [5, -33.2]]] };
// what each case takes from the shared parts: its back, its dial plate, its minute track; then the strap: how wide, how far out, how far down
export const CASES = {
  round: { back: 'round', plate: 'round', track: 'round', strap: [1, 0.2, -0.3] },
  cushion: { back: 'round', plate: 'round', track: 'cushion', strap: [1, 0, 0] },
  octagon: { back: 'round', plate: 'octagon', track: 'round', strap: [1, 0, 0] },
  lantern: { back: 'lantern', plate: 'lantern', track: 'lantern', strap: [0.85, 2, -1] },
};

// How each watch is held in its room. at: tilt, turn, roll. size: in a wide window and in an upright one. place: how far from the middle, right and up, mm.
// drift: how far it swings by itself (tilt, turn, roll in radians, up and down in mm) and how long one swing takes, in seconds. from, to: how it comes in out of the room before and leaves for the next: tilt, turn, roll, x, y
export const HAZE = 0.022; // how shallow the focus is there
export const HANGS = [
  { at: [-0.14, -0.5, 0.05], size: [1, 1], place: [-3.8, -1.5], drift: [0.05, 0.15, 0.02, 0.7, 13], from: [0, 0, 0, 0, 0], to: [0.35, 1.5, -0.2, 0, 5] },
  { at: [0.42, -0.62, 1.42], size: [1, 0.8], place: [-8, -3], drift: [0.07, 0.12, 0.03, 0.6, 11], from: [-0.5, 0.5, -1.3, 0, 9], to: [0.3, -0.9, 0.9, 6, 0] },
  { at: [-0.72, 0.34, -0.42], size: [0.94, 0.84], place: [5, 5], drift: [0.09, 0.1, 0.05, 0.8, 12], from: [0.8, 1.2, 0.7, -8, 4], to: [0.5, 2.3, 0.35, 0, 0] },
  { at: [-0.05, 0.66, -0.09], size: [0.94, 0.94], place: [8, -5], drift: [0.04, 0.16, 0.02, 0.5, 14], from: [-0.2, 1.9, 0.2, 0, -3], to: [0, 0, 0, 0, 0] },
];
