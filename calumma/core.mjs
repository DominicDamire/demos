// Plain sums, no page and no graphics card, so they can be tested on their own.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const STONES = {
  emerald: { name: 'Emerald', ramp: ['#0d1a14', '#17452f', '#1f7a52', '#2c9685', '#b9973a', '#cdbb8a'], rim: '#c2506e', ground: ['#4a1127', '#16050d'], gem: ['#020d08', '#08653a', '#46c687'], glow: '#7a1c3f' },
  garnet: { name: 'Garnet', ramp: ['#1c0a0a', '#4b0d12', '#8c1f1a', '#bf5526', '#cf8f3e', '#d3b98c'], rim: '#3f9c94', ground: ['#0f3d3a', '#041313'], gem: ['#140204', '#8f0c17', '#ee5a3c'], glow: '#1a6660' },
  sapphire: { name: 'Sapphire', ramp: ['#0b0d20', '#17204f', '#263f8c', '#3d7f9e', '#bb8079', '#ceb9a2'], rim: '#d98a4a', ground: ['#47230f', '#160a05'], gem: ['#030514', '#1736ad', '#6795ee'], glow: '#7a4019' },
};
/** What the bracelet can be made of: how much of the red, green and blue light the polished metal gives back. */
export const METALS = { gold: { name: 'Yellow gold', tint: [1, .555, .165] }, rose: { name: 'Rose gold', tint: [1, .47, .27] }, silver: { name: 'Silver', tint: [.86, .82, .74] } };
export const linear = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

/** Which job to fetch next: what the reader is looking at comes first, and coarse comes before fine. */
export function nextJob(jobs, t) {
  const cost = j => j.level * 2.5 + Math.max(0, j.at[0] - t, t - j.at[1]); let best = 0;
  jobs.forEach((j, i) => { if (cost(j) < cost(jobs[best])) best = i; }); return best;
}

/** Scroll (in screens) to what the film shows. */
export const SCENES = { tail: 1.75, stand: 3.35, front: 4.5, side: 5.2, back: 6.05, stone: 7.05, end: 7.95 }, LENGTH = 8.0;
export function film(t) {
  const between = (pairs) => { let i = 0; while (i < pairs.length - 2 && t > pairs[i + 1][0]) i++; const [[a, x], [b, y]] = [pairs[i], pairs[i + 1]]; return x + (y - x) * smooth(a, b, t); };
  return {
    name: 1 - smooth(.10, .62, t), tail: clamp((t - 1.15) / 1.6) * 30, gold: smooth(1.4, 2.2, t),
    // how far the stand has come up under the ring: once when the ring has closed, and again on the last screen; `aside` makes room for it
    stand: smooth(2.70, 3.14, t) * (1 - smooth(3.52, 3.98, t)) + smooth(7.32, 7.68, t), aside: smooth(2.5, 3.2, t) * (1 - smooth(3.5, 4.2, t)), turn: between([[4.0, 0], [4.4, 30], [4.65, 30], [5.1, 90], [5.4, 90], [5.95, 180], [6.25, 180], [6.85, 405], [7.25, 405], [7.8, 360]]),
    zoom: between([[2.7, 1], [3.7, 1], [4.2, 1.12], [6.3, 1.12], [6.9, 2.5], [7.25, 2.5], [7.8, 1]]), close: smooth(6.3, 6.9, t) * (1 - smooth(7.25, 7.8, t)), end: smooth(7.3, 7.85, t),
  };
}
/** The still picture that stands in for a moment of the film. */
export const STILLS = [['tail', 2.95], ['stand', 3.9], ['front', 4.85], ['side', 5.6], ['back', 6.5], ['stone', 7.5], ['end', 99]], stillAt = t => STILLS.findIndex(s => t < s[1]);

// ---- where things stand. A place is [half width, half height, middle x, middle y], all in -1..1 of the stage.
export const SHAPE = 1424 / 2560; const D2R = Math.PI / 180;                                                   // both master pictures have this shape
export const onPicture = (m, p) => { const r = m.map(q => q[0] * p[0] + q[1] * p[1] + q[2] * p[2] + q[3]); return [r[0] / r[3], r[1] / r[3]]; };
/** Where the near eye may look, [round, up] in degrees, while the head is turned by [yaw, pitch]. Nearer the nose than this the lid sinks into the cheek, sooner when it looks up or down; further out the lid hides its own stone from the camera, which does not turn with the head. */
export const inLid = ([az, el], [yaw, pitch]) => { const e = clamp(el - pitch, -26, 26); return [clamp(az, 46 + .018 * e * e + yaw, 102), e + pitch]; };
/** A point of the head after the head has turned [yaw, pitch]; `w` is how much the point follows. */
export function swing(V, p, d, w = 1) { const a = d[0] * D2R * w, b = d[1] * D2R * w, x0 = p[0] - V.pivot[0], z0 = p[2] - V.pivot[2], x = x0 * Math.cos(b) - z0 * Math.sin(b), z = x0 * Math.sin(b) + z0 * Math.cos(b); return [x * Math.cos(a) - p[1] * Math.sin(a) + V.pivot[0], x * Math.sin(a) + p[1] * Math.cos(a), z + V.pivot[2]]; }
export const isTall = (w, h) => w < h || w <= 700 && h > 430;
/** The animal at the top of the page. calumma.css says the same sums for the very first paint. */
export function heroPlace(V, w, h) {
  const tall = isTall(w, h), unit = tall ? Math.min(w / 2.95, h / 4.1) : Math.max(h / 3.86, w * .152), kx = unit * 7.1 / w, ky = unit * 7.1 * SHAPE / h, a = onPicture(V.matrix, [.05, .1, .2]);
  return { tall, kx, ky, x: (tall ? .47 : .53) * 2 - 1 - a[0] * kx, y: 1 - (tall ? .44 : .50) * 2 - a[1] * ky };
}
/** How large the bracelet may stand on its stone, and how high, so that both fit between `top` and `bottom` pixels: they are 2.8 units tall, .99 of them above the middle. */
const fit = (h, unit, top, bottom, most) => { const room = h - top - bottom, z = Math.min(most, room / (2.8 * unit)); return [z, 1 - 2 * (top + (room - 2.8 * z * unit) / 2 + .99 * z * unit) / h]; };
/** Where the bracelet stands once it is alone, and where its stone is on the stage. */
export function reelPlace(V, w, h, t, f = film(t)) {
  const tall = isTall(w, h), unit = tall ? Math.min(w / 2.75, h / 4.3) : Math.min(h / 3.3, w / 5.4), kx = unit * 7.4 / w, ky = unit * 7.4 * SHAPE / h;
  const [aside, end] = tall ? [fit(h, unit, 60, 216, .94), fit(h, unit, 54, 312, .8)] : h < 430 ? [fit(h, unit, 44, 8, .9), fit(h, unit, 40, 70, .9)] : [fit(h, unit, 84, 44, .84), fit(h, unit, 92, 124, .92)], mix = (a, i) => { const b = a + (aside[i] - a) * f.aside; return b + (end[i] - b) * f.end; };
  const side = f.aside * (tall ? .06 : .20) + (tall ? 0 : f.end * .40 + (t > 4.1 ? .16 * (1 - f.end) * smooth(4.1, 4.5, t) : 0) * (1 - f.close)), lift = mix(tall ? (126 + 134 * f.close) / h : 0, 1), room = Math.min(1, (h - 278) / (2.35 * unit));
  const z = mix(tall ? (1 + (f.zoom - 1) * .62) * room : f.zoom, 0), J = V.film.jewel, a = f.turn * D2R, jewel = onPicture(V.film.matrix, [J[0] * Math.cos(a) - J[1] * Math.sin(a), J[0] * Math.sin(a) + J[1] * Math.cos(a), J[2]]);
  const X = kx * z, Y = ky * z, y = lift - jewel[1] * f.close * Y; let x = side - jewel[0] * f.close * X;
  const half = .27 / 3.7 * X, inside = clamp(x, half - .97 - jewel[0] * X, .97 - half - jewel[0] * X); x = inside;     // the whole stone stays in the picture on a narrow screen
  return { place: [X, Y, x, y], stone: [jewel[0] * X + x, jewel[1] * Y + y] };
}

// ---- how the bracelet is made: one picture of it, as forge.js draws it
export const MAKING = { wax: .45, cast: 1.55, rod: 2.5, chase: 3.75, set: 5.15, polish: 6.75 }, MAKING_LENGTH = 7.2;
const line = (a, b, t) => clamp((t - a) / (b - a), 0, 1);
/** At `t` screens: how far each step has run (0 to 1), where the stone is (`lift` 1 to 0, then the `rim` closes), and `look`: [x, y, width, height] of the picture on a screen `ratio` wide.  S is data/forge.json.
 *  `top` and `foot` are the parts of the screen the menu and, on an upright screen, the words take: a stop that names a stretch of the picture stands between them, so the piece never lies behind the menu. */
export function made(t, S, ratio, top = .09, foot = .04) {
  const pour = line(1.0, 1.95, t), sawn = line(2.35, 2.95, t), chase = line(3.2, 4.4, t), polish = line(5.85, 6.75, t), tall = ratio < 1, m = tall ? 0 : .24, room = 1 - top - foot, wide = tall ? ratio * .97 : 9;
  const fit = (x, lo, hi, most = 9, across = .54) => { const z = Math.min(room / (hi - lo), wide / across, most); return [x, (lo + hi) / 2, z]; }, RING = [.285, .945], turret = tall ? S.eye[0] : S.eye[0] - .055;
  // the whole piece on its rod; closer, the foot of the rod may leave; the rod and the turret, the ring runs out above; the ring alone; the stone going in; the ring
  const stops = [[.7, ...fit(.575, .06, .945, 1.04)], [1.6, ...fit(.575, tall ? .09 : .13, .945)], [2.5, ...fit(tall ? .50 : .52, .17, .76, 1.55, .50)], [3.4, ...fit(.60, ...RING)], [4.2, ...fit(.585, ...RING)], [4.7, turret, S.eye[1], Math.min(2.1, room / .36)], [5.75, turret, S.eye[1], Math.min(2.16, room / .35)], [6.7, ...fit(.575, ...RING)]];
  let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++; const [a, b] = [stops[i], stops[i + 1]], k = smooth(a[0], b[0], t), [x, y, z] = [1, 2, 3].map(j => a[j] + (b[j] - a[j]) * k), w = 2 * z / ratio, h = 2 * z;
  return { pour, sawn, chase, polish, lift: t < 4.35 ? -1 : 1.35 * (1 - smooth(4.35, 5.2, t)), rim: line(5.2, 5.6, t), look: [m - (x - .5) * w, foot - top - (y - .5) * h, w, h] };
}

// ---- the second reel: the ring, the earrings, the necklace
export const MORE = { ring: .5, claws: 1.45, earrings: 2.55, necklace: 3.65 }, MORE_LENGTH = 3.95;
const run = (t, pairs) => { let i = 0; while (i < pairs.length - 2 && t > pairs[i + 1][0]) i++; const [[a, x], [b, y]] = [pairs[i], pairs[i + 1]]; return x + (y - x) * smooth(a, b, t); };
/** What the second reel shows at `t` screens. A piece leaves upwards while the next one comes from below (`up`, in screens). */
export function bench(t) {
  const pass = b => smooth(b - .32, b + .32, t), a = pass(2.0), b = pass(3.1), close = smooth(.85, 1.3, t) * (1 - smooth(1.6, 1.9, t)), list = [];
  if (a < 1) list.push({ name: 'ring', up: a, turn: run(t, [[0, -34], [.7, -14], [1.35, 38], [2.2, 60]]), tilt: 6 * close, close });
  if (a > 0 && b < 1) list.push({ name: 'earring', up: a - 1 + b, turn: run(t, [[1.7, -40], [2.5, -8], [3.4, 26]]), tilt: 0, close: 0, pair: true });
  if (b > 0) list.push({ name: 'necklace', up: b - 1, turn: run(t, [[2.8, -26], [3.6, 0], [4.5, 20]]), tilt: 0, close: 0 });
  return list;
}
/** The turn that brings the front of a piece (its -y side) round to the camera. */
export const facing = V => Math.atan2(V.film.cam[1], V.film.cam[0]) / D2R + 90;
/** Where a piece of the second reel stands: [half width, half height, x, y], as in reelPlace. `side` is -1 or 1 for one of a pair. */
export function benchPlace(V, w, h, I, p, side = 0) {
  const tall = isTall(w, h), low = h < 430, unit = tall ? Math.min(w / 2.75, h / 4.3) : Math.min(h / 3.3, w / 5.4), top = tall ? (h > 700 ? 84 : 58) : low ? 40 : 76, bottom = tall ? (h > 620 ? 318 : 262) : low ? 12 : 104, room = h - top - bottom, wide = (p.pair ? 2.15 : 1) * I.wide * 2.8 / I.tall, free = tall ? w * .96 : w * (low ? .52 : .60);
  const z = Math.min(room / (2.8 * unit), free / (wide * unit)) * (1 + 1.35 * p.close), X = unit * 7.4 / w * z, Y = unit * 7.4 * SHAPE / h * z, o = onPicture(V.film.matrix, [0, 0, 0]), mid = tall ? 0 : low ? .18 : .30;
  let look = [0, 0, 0]; if (p.close) { const s = I.stones.find(s => !s.eye).at.map((v, i) => (v - I.centre[i]) * 2.8 / I.tall), a = p.turn * D2R; look = [s[0] * Math.cos(a) - s[1] * Math.sin(a), s[0] * Math.sin(a) + s[1] * Math.cos(a), s[2]].map(v => v * p.close); }
  const c = onPicture(V.film.matrix, look), step = side * unit * z * wide * .25 / w * 2; return { place: [X, Y, mid - c[0] * X + step - (tall ? 0 : .12 * p.close), 1 - 2 * (top + room / 2) / h - c[1] * Y + 2.3 * p.up + (tall ? -.25 * p.close : 0)], centre: [mid, o[1]], pixels: unit * z };
}

// ---- sizes. Nothing here knows how large a screen is: the reader matches a bank card first (85.60 x 53.98 mm, ISO/IEC 7810 ID-1).
export const CARD = [85.60, 53.98];
/** A ring by how wide it is inside, in millimetres: the distance round, the ISO 8653 size (that distance, rounded) and the US size. */
export const ringSize = mm => { const round = Math.PI * mm; return { round: Math.round(round * 10) / 10, iso: Math.round(round), us: Math.round((mm - 11.63) / .8128 * 2) / 2 }; };
/** A bracelet for a wrist: `ease` centimetres longer than the wrist, an oval a fifth wider than it is high. Gives the inside in centimetres and the oval's width and height in millimetres. */
export function braceletSize(wrist, ease) { const inside = wrist + ease, k = 1.2, height = inside * 10 / (Math.PI * (3 * (k + 1) - Math.sqrt((3 * k + 1) * (k + 3))) / 2); return { inside, w: Math.round(height * k), h: Math.round(height) }; }

// ---- the walk: one world, one camera, from the face along the body and down the tail to the bracelet.  The world is the animal's own; the tail's curling is worked out in a room of its own
// (tools/tail.py), and is hung on the animal by its root, so the root never moves on the body.  Later, when the body is far out of the picture, the camera goes round the coil and ends where the bracelet stands.
/** Which of the 72 pictures of the snake shows it turned by `deg`, any number of times round either way; `step` 2 uses every second one. */
export const frameAt = (deg, step = 1) => (Math.round(deg / 5 / step) * step % 72 + 72) % 72;

// The blue viper turns to gold. `at` is in screens from where its picture is pinned. Tail to neck first, then slower over the head; then the camera takes it to its place beside the words, and the hand may turn it.
export const SHED = { neck: .83, gold: 1.33, rest: 1.65, ring: 1.85, head: .65 };                                           // ring, head: how long each of the two pictures is pinned
export const shed = at => at < SHED.neck ? .78 * clamp((at - .08) / (SHED.neck - .08)) : .78 + .22 * clamp((at - SHED.neck) / (SHED.gold - SHED.neck));       // how far the gold has come, 0 to 1
export const shedHead = at => .775 + .225 * clamp((at + .25) / .75);                                                        // the same last stretch again, from close by: it starts as the gold reaches the neck
/** Where the picture stands: [width, left, top] in pixels. `slot` is its last place, the page's own. Upright it opens close on the head and the tail's tip, and comes near again for the head. */
export function shedPlace(at, vw, vh, slot) {
  const up = vw <= vh, near = up ? [Math.min(1.85 * vw, 1.05 * vh), .48, .60, .5 * vw, .44 * vh] : [Math.min(vw, 1.55 * vh), .514, .497, .5 * vw, .46 * vh], far = up ? [vw, .514, .497, .5 * vw, .46 * vh] : near, home = [slot[0], .5, .5, slot[1] + slot[0] / 2, slot[2] + slot[0] * 19 / 60];
  const mix = (a, b, k) => a.map((v, i) => i ? v + (b[i] - v) * k : v * (b[0] / v) ** k), [w, fx, fy, x, y] = mix(mix(far, near, 1 - smooth(.15, .6, at) + smooth(.7, .95, at)), home, smooth(SHED.gold, SHED.rest, at)); return [w, x - fx * w, y - fy * w * 19 / 30];
}

export const sub3 = (a, b) => a.map((v, i) => v - b[i]), dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit3 = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
export const mul = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])), flip = A => [0, 1, 2].map(i => A.map(r => r[i])), on = (A, p) => A.map(r => dot3(r, p)), lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/** Part of the way from one turn to another, the short way round. */
export function between3(A, B, k) {
  const R = mul(B, flip(A)), c = clamp((R[0][0] + R[1][1] + R[2][2] - 1) / 2, -1, 1), a = Math.acos(c); if (a < 1e-5) return B; const n = unit3([R[2][1] - R[1][2], R[0][2] - R[2][0], R[1][0] - R[0][1]]), q = a * k, C = Math.cos(q), S = Math.sin(q), u = 1 - C, [x, y, z] = n;
  return mul([[C + x * x * u, x * y * u - z * S, x * z * u + y * S], [y * x * u + z * S, C + y * y * u, y * z * u - x * S], [z * x * u - y * S, z * y * u + x * S, C + z * z * u]], A);
}
/** Rows: right, up and towards the eye, for an eye that stands in direction `d`. */
const stands = d => { const r = unit3(cross3([0, 0, 1], d)); return [r, cross3(d, r), d]; }, side = (az, el) => [Math.cos(az * D2R) * Math.cos(el * D2R), Math.sin(az * D2R) * Math.cos(el * D2R), Math.sin(el * D2R)];
const HERO = { at: [-.72, 0, -.24], far: 12.5, wide: 7.1 / 25, H: [.1, .1, .15] }, REEL = { at: [.05, 0, 0], far: 11, wide: 7.4 / 22, H: [0, 0, 0] }, TURNED = [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], EL = 10, HANG = 10;       // HANG: the pose in which the tail hangs from the animal exactly as the camera of the bracelet sees it from behind
/** The five lamps go with the camera: [at, towards] in its own right, up and depth, seen from the point it looks at. */
const rig = (P, B) => { const [r, , d] = B, up = [0, 0, 1], o = sub3(P.H, P.at), s = (a, b, c) => [0, 1, 2].map(i => o[i] + d[i] * a + r[i] * b + up[i] * c); return [[s(3.6, -3.6, 4.4), o], [s(-3.6, 2.6, 3.4), s(0, .7, 0)], [s(-3.4, -3.6, .4), o], [s(4.5, 4.2, -.6), o], [s(2, 1.2, 5), o]].map(l => l.map(p => on(B, p))); };
export const poseAt = t => t < 1.6 ? HANG * smooth(.75, 1.85, t) / smooth(.75, 1.85, 1.6) : HANG + (30 - HANG) * smooth(1.35, 2.75, t) - (30 - HANG) * smooth(1.35, 2.75, 1.6) * (1 - smooth(1.6, 2.4, t));
/** One value of a list along a smooth curve through its neighbours; `x` counts in points. */
export function curve(at, n, x) { const i = Math.min(n - 2, Math.max(0, Math.floor(x))), f = x - i, a = at(Math.max(0, i - 1)), b = at(i), c = at(i + 1), d = at(Math.min(n - 1, i + 2)); return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }
/** `tail` and `body`: [turn, place] into the camera's own room (right, up, depth from the point looked at). `far`, `wide`: how far the eye stands and half the picture's width at one unit. `lamps` in the camera's room. */
export function walk(V, t, pose = poseAt(t)) {
  const roots = V.film.roots, q = roots[0].map((_, k) => curve(i => roots[i][k], roots.length, pose)), frame = v => { const T = unit3(v.slice(3, 6)), o0 = v.slice(6, 9), o = unit3(sub3(o0, T.map(x => x * dot3(o0, T)))); return flip([T, o, cross3(T, o)]); };
  const Bh = stands(side(48, 4.5)), Bc = stands(side(48, EL)), Bf = stands(unit3(sub3(V.film.cam, REEL.at))), hung = mul(flip(Bc), mul(TURNED, mul(Bf, frame(roots[HANG]))));                  // which way the tail leaves the body: columns along, crest, across
  const X = mul(hung, flip(frame(q))), r0 = q.slice(0, 3), toWorld = p => on(X, sub3(p, r0)).map((v, k) => v + V.root[k]);
  // the point it looks at: over the back to the hips, down the root of the tail, to the middle of the coil
  const go = smooth(.1, 1.42, t) * 3, way = [HERO.at, [-3.3, 0, -.22], [-5.7, .75, -.95], toWorld(REEL.at)], a = Math.min(2, Math.floor(go)), f = go - a, P = k => way[clamp(k, 0, 3)], look = [0, 1, 2].map(k => { const [p, b, c, d] = [P(a - 1)[k], P(a)[k], P(a + 1)[k], P(a + 2)[k]]; return b + .5 * f * (c - p + f * (2 * p - 5 * b + 4 * c - d + f * (3 * (b - c) + d - p))); });
  const near = smooth(.2, 1.3, t), stand = between3(Bh, Bc, near), hold = smooth(1.3, 1.6, t), k = smooth(1.5, 2.6, t), behind = mul(TURNED, Bf), over = stands(side(140, -20)), round = mul(between3(between3(behind, over, k), between3(over, Bf, k), k), flip(Bf));        // round the coil past `over`: the way on which it never turns into a stick (tests/core.test.mjs measures that)
  const R = mul(round, between3(mul(TURNED, mul(stand, X)), Bf, hold)), g = lerp(on(flip(X), sub3(look, V.root)).map((v, k) => v + r0[k]), REEL.at, hold), Rb = mul(R, flip(X));
  const L0 = rig(HERO, Bh), L1 = rig(REEL, Bf);
  return { t, pose, home: [Bf, REEL.at], tail: [R, on(R, g).map(v => -v)], body: [Rb, on(Rb, toWorld(g)).map(v => -v)], far: HERO.far + (REEL.far - HERO.far) * near, wide: HERO.wide + (REEL.wide - HERO.wide) * near, lamps: L0.map((l, k) => l.map((p, j) => lerp(p, L1[k][j], near))) };
}
/** What the eye of the walk sees, as a 4x4 matrix on points of a room that lies in the camera's as [turn, place]: rows. */
export function lens(W, [R, o]) { const n = 2, f = 40, a = (f + n) / (f - n), b = 2 * f * n / (f - n), rows = [[1 / W.wide, 0, 0, 0], [0, 1 / W.wide / SHAPE, 0, 0], [0, 0, -a, a * W.far - b], [0, 0, -1, W.far]]; return rows.map(r => [0, 1, 2].map(j => r[0] * R[0][j] + r[1] * R[1][j] + r[2] * R[2][j]).concat(r[0] * o[0] + r[1] * o[1] + r[2] * o[2] + r[3])); }
/** Where the walk stands on the screen: [half width, half height, x, y] of a picture that is 2 `far` `wide` units across. */
export function walkPlace(V, w, h, t) {
  const h0 = heroPlace(V, w, h), W = walk(V, t), u0 = h0.kx * w / 7.1, tall = isTall(w, h), film_ = tall ? Math.min(w / 2.75, h / 4.3) : Math.min(h / 3.3, w / 5.4), coil = Math.max(h / 2.5, w / 3.7), way = [[.15, u0], [.85, u0 * (tall ? 1.02 : .94)], [1.6, coil], [2.2, coil], [2.75, film_]];
  let i = 0; while (i < way.length - 2 && t > way[i + 1][0]) i++; const k = smooth(way[i][0], way[i + 1][0], t), U = way[i][1] ** (1 - k) * way[i + 1][1] ** k, n = 1 - smooth(.15, 1.0, t), wide = 2 * W.far * W.wide * U;
  return [wide / w, wide * SHAPE / h, h0.x * n, h0.y * n];
}
/** From here on the bracelet is alone and the walk is over. */
export const ALONE = 2.75;
/** The one place everything stands in at `t`: the walk, which settles into where the bracelet stands. */
export function stagePlace(V, w, h, t, f = film(t)) { const r = reelPlace(V, w, h, t, f); return t >= ALONE ? r : { ...r, place: lerp(walkPlace(V, w, h, t), r.place, smooth(2.2, ALONE, t)) }; }
/** How far the animal has walked off, in its own room, once its tail is gold: forwards, and out of the picture before the bracelet is alone. */
export const leave = t => { const k = smooth(2.0, 2.6, t) * 9; return [k, 0, k * .3]; };

// ---- a pick is shown from close by: the view goes in, the change runs while it is there, it rests, and goes back out
export const VISIT = { in: .7, change: 1.15, rest: .35, out: .85 };
/** `k` is how close the view is, 0 to 1. come(): go in, or stay. leave(): back out from wherever it is. step(dt, busy): `busy` while a change waits or runs. `open`: a change may run now. `more` seconds for a long way. */
export function visit() {
  let from = 0, speed = 0, to = 0, at = 1, time = 1, rest = 0; const v = { k: 0, open: true, get to() { return to; }, come(more = 0) { rest = VISIT.rest; go(1, VISIT.in + more); }, leave() { go(0, VISIT.out); }, step(dt, busy) {
    at = Math.min(1, at + dt / time); const a = at * at, b = a * at; v.k = at === 1 ? to : from * (2 * b - 3 * a + 1) + speed * time * (b - 2 * a + at) + to * (3 * a - 2 * b); v.open = !to || v.k > .96;
    if (to && v.open && !busy && (rest -= dt) <= 0) v.leave(); else if (busy) rest = VISIT.rest; return v.k; } };
  function go(where, secs) { if (where === to) return; const a = at * at; speed = at === 1 ? 0 : (from * (6 * a - 6 * at) + speed * time * (3 * a - 4 * at + 1) + to * (6 * at - 6 * a)) / time; from = v.k; to = where; at = 0; time = secs; }       // it turns round without a jolt
  return v;
}
/** A place seen from `z` times nearer, by `k`: the point `c` of the stage travels to `m`. At 0 it is the place itself. */
export function nearer(place, c, m, z, k) { if (!k) return place; const [X, Y, x, y] = place, s = z ** k, a = lerp(c, m, k); return [X * s, Y * s, a[0] + (x - c[0]) * s, a[1] + (y - c[1]) * s]; }
/** The shortest way round from one turn to another, in degrees. */
export const turnBy = d => d - 360 * Math.round(d / 360);
/** How large the circle of a change is at `w`, 0 to 1, in stage heights: from nothing to past every corner. */
export const spread = (w, vw, vh) => w ** 1.8 * 1.25 * Math.hypot(vw, vh) / vh;
