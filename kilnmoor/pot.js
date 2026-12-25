// One stoneware pot, made in front of you. The API is in README.md. Units are centimetres, y is up, the pot turns round y.
// Its surface is one line (under the foot, up the outside, over the lip, down the inside) turned on a lathe in the vertex shader.
// Every stage is the same line with other points, so any stage can become any other.
import * as THREE from 'three';
import { SHAPES, GLAZES, FIRST, WET, LEATHER, DRY, BISQUE } from './data.mjs';

const TAU = Math.PI * 2, { sin, cos, min, max, abs, hypot, PI } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a * (1 - t) + b * t, smooth = t => t * t * (3 - 2 * t);
// A value that rests at its keys: [[p, value], ...]
const keys = (p, k) => { if (p <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (p <= k[i][0]) { const [a, x] = k[i - 1], [b, y] = k[i]; return mix(x, y, smooth((p - a) / (b - a))); } return k.at(-1)[1]; };
const LAST = 8;

// ---------------------------------------------------------------- the line: under, outside, lip, inside, floor
const UNDER = 18, OUT = 180, LIP = 14, IN = 84, FLOOR = 14, N = UNDER + OUT + LIP + IN + FLOOR, ROUND = 144;

function resample(pts, n) {
  const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const out = []; let j = 1;
  for (let i = 0; i < n; i++) { const d = at.at(-1) * i / (n - 1); while (j < pts.length - 1 && at[j] < d) j++; const t = clamp((d - at[j - 1]) / (at[j] - at[j - 1] || 1)); out.push([mix(pts[j - 1][0], pts[j][0], t), mix(pts[j - 1][1], pts[j][1], t)]); }
  return out;
}
const curve = pts => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getSpacedPoints(OUT - 1).map(v => [v.x, v.y]);

// foot: how deep the ring under the pot is cut, 0 for none
function vessel(outer, wall, { foot = 0, floor = foot + 0.7 } = {}) {
  const r0 = outer[0][0], ri = r0 - 0.95, line = [];
  for (let i = 0; i < 8; i++) line.push([(ri - 0.3) * i / 7, foot]);
  for (const [x, k] of [[-0.14, 0.95], [-0.03, 0.75], [0, 0.45], [0.05, 0.14], [0.16, 0]]) line.push([ri + x, foot * k]);
  for (const x of [0.4, 0.6, 0.76]) line.push([ri + x, 0]);
  line.push([r0 - 0.08, 0.03], [r0 - 0.02, 0.1]);
  const normal = outer.map((_, i) => { const a = outer[max(0, i - 1)], b = outer[min(OUT - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; });
  line.push(...outer);
  const e = outer.at(-1), n = normal.at(-1), w = wall(1) / 2;
  for (let i = 1; i <= LIP; i++) { const f = PI * i / (LIP + 1); line.push([e[0] - n[0] * w + n[0] * w * cos(f) - n[1] * w * sin(f), e[1] - n[1] * w + n[1] * w * cos(f) + n[0] * w * sin(f)]); }
  const inside = outer.map((q, i) => [max(0.15, q[0] - normal[i][0] * wall(i / (OUT - 1))), q[1] - normal[i][1] * wall(i / (OUT - 1))]).reverse(), stop = floor + 0.9, k = inside.findIndex(q => q[1] < stop);
  const down = resample(k > 0 ? inside.slice(0, k) : inside, IN), [rx, ry] = down.at(-1);
  line.push(...down);
  for (let i = 1; i <= FLOOR; i++) { const t = i / FLOOR; line.push([rx * (1 - t), floor + (ry - floor) * (1 - t) ** 3]); }
  return Float32Array.from(line.flat());
}
function ball(R) {
  const line = [], from = -0.98 * PI / 2 * 0.62, y0 = -R * 0.9 * sin(from), at = f => [R * 1.05 * cos(f), y0 + R * 0.9 * sin(f)], r0 = at(from)[0], end = PI / 2 - 0.09;
  for (let i = 0; i < UNDER; i++) line.push([r0 * i / UNDER, 0]);
  for (let i = 0; i < OUT; i++) line.push(at(mix(from, end, i / (OUT - 1))));
  const [re, ye] = line.at(-1), rest = LIP + IN + FLOOR;
  for (let i = 1; i <= rest; i++) line.push([re * (1 - i / rest), ye + 0.02 * i / rest]);
  return Float32Array.from(line.flat());
}
const volume = a => { let v = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N, r = a[i * 2], q = a[j * 2]; v += PI / 3 * (r * r + r * q + q * q) * (a[j * 2 + 1] - a[i * 2 + 1]); } return abs(v); };

const lin = c => new THREE.Color(c).toArray();
export function spec({ shape, glaze }) {
  const s = SHAPES[shape], g = GLAZES[glaze], outer = curve(s.out), H = s.out.at(-1)[1], thin = u => s.wall * mix(1.25, 0.72, u);
  const fired = vessel(outer, thin, { foot: 0.55 });
  const fat = outer.map(([r, y]) => { const k = clamp(1 - y / (H * 0.2)); return [r + 0.75 * k * k, y]; }), wet = vessel(fat, u => s.wall * mix(1.9, 0.85, clamp(u * 2.2)), { floor: 1.25 });
  const V = volume(wet), k = Math.cbrt(V / 900), wide = clamp(s.out.at(-1)[0] / H, 0.12, 1.2);   // the same clay all the way
  const low = curve([[8.1, 0.2], [8.3, 1], [8.4, 3], [8.2, 5], [7.6, 6]].map(q => q.map(x => x * k)));
  const tall = curve([[6.6, 0.2], [6.5, 2], [6.2, 8], [5.9, 14], [5.6, 19]].map(([r, y]) => [r * k * (1 + wide * 0.35), y * k / (1 + wide * 0.5)]));
  return {
    ball: ball(Math.cbrt(V * 3 / 4 / PI / 0.93)), low: vessel(low, u => k * mix(3, 2.3, u), { floor: 1.2 * k }), tall: vessel(tall, u => k * mix(1.4, 0.95, u), { floor: 1.1 * k }), wet, fired,
    n: Float32Array.of(H, s.line, g.cloud, volume(fired), k, s.out.at(-1)[0]), raw: lin(g.raw), deep: lin(g.deep), mid: lin(g.mid), thin: lin(g.thin), milk: lin(g.milk), kind: [g.craze || 0, g.ran || 0, g.breaks || 0],
  };
}
const blend = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, a[k].map((x, i) => mix(x, b[k][i], t))]));

// ---------------------------------------------------------------- what is true at p. No memory: the same p gives the same picture
// 0 finished, 1 ball, 2 opened, 3 pulled up, 4 trimmed, 5 bisque, 6 raw glaze, 7 in the glaze kiln, 8 finished again
export const heatAt = p => max(keys(p, [[4.6, 0], [4.78, 0.72], [4.85, 0.72], [4.99, 0]]), keys(p, [[6.36, 0], [6.8, 1], [6.9, 1], [7.04, 0.74], [7.4, 0]]));
const CLAY = [[0, '#7d5236'], [0.35, '#6b5b4d'], [3, '#706052'], [3.6, '#8d7e6e'], [4, '#978877'], [4.619, '#978877'], [4.62, '#b3a796'], [4.8, '#b0a399'], [6.4, '#b0a399'], [6.9, '#7d5236'], [8, '#7d5236']].map(([p, c]) => [p, lin(c)]);
const DRIED = lin('#b3a796');
const CUT = [3.7, 4.12];
const LINE = [[0, 'fired'], [0.3, 'wet'], [0.95, 'ball'], [1.12, 'ball'], [1.9, 'low'], [2.1, 'low'], [2.48, 'tall'], [2.95, 'wet'], [CUT[0], 'wet'], [CUT[1], 'fired'], [8, 'fired']];
// Trimming goes along the line: how far the tool has come, up the wall to the edge of the foot, then over it and in to the middle
const cutAt = p => keys(p, [[CUT[0], UNDER + 42], [3.9, UNDER + 1], [3.93, 9], [CUT[1], -2]]);
const colourAt = p => { let i = 1; while (i < CLAY.length - 1 && CLAY[i][0] < p) i++; const [a, x] = CLAY[i - 1], [b, y] = CLAY[i], t = clamp((p - a) / (b - a)); return x.map((v, j) => mix(v, y[j], t)); };
const SHELF = 3; // the pot does not stand in the middle of the kiln shelf, so the camera can come closer to it
const DIP = 2.2; // the glaze stands this far below the rim of its bucket
const LEAN = 8 * PI / 180; // cones are set leaning, the way they will bend
const SWAP = [0.2, 3.32, 4.24, 5.15, 5.83, 7.6];   // where the thing under the pot changes, out of the picture: wheel, chuck, kiln shelf, bucket, kiln shelf, floor
// The camera, one line for each place it passes: p, size (cm shown, at the point looked at), look (its height), pitch, near (how far in front of the middle of the pot that point is: the clay itself in a close-up)
// Heights are over the floor. While the pot is lifted and turned over the camera rides along with it (ride), so it stays as close as it is
const shot = (p, H, tub, ride) => {
  const wet = H * WET + 4, up = H * LEATHER + 4.4, dry = H * DRY + 4, path = [
    [0, H * 1.17, H * 0.5, 0.15, 0], [0.17, 9, H * 0.6, 0.1, 6], [0.24, 9, H * 0.66, 0.1, 6], [0.36, 13, H * 0.72, 0.14, 5], [0.62, 27, 13, 0.24, 0], [1, 18, 9.6, 0.36, 3],             // into the glaze until it is clay, out to the lump
    [1.5, 14, 9.6, 0.5, 4], [2, 15, 8.8, 0.72, 3], [2.22, 12, 9.4, 0.2, 8], [2.42, 11.5, 12.8, 0.06, 7], [2.72, 11, wet * 0.62, 0.1, 7], [3, 17, wet - 5.4, 0.42, 3], [3.08, 17, wet - 5.4, 0.42, 3],   // over the hole, down beside the wall, up with it to the rim
    [SWAP[1], 15, ride(SWAP[1]) + 4 + H * 0.56, 0.06, 15], [3.5, H * 0.95, ride(3.5) + 4 + H * 0.74, 0.24, 3], [3.68, 17, ride(3.68) + up - 4.5, 0.3, 5],                                       // the pot turns over and shows its foot
    [3.8, 14.5, up - 5, 0.26, 6], [3.92, 14, up - 2.6, 0.36, 5], [4, 13.5, up - 2, 0.42, 4], [4.1, 13.5, up - 2, 0.42, 4], [SWAP[2], 15, ride(SWAP[2]) + 4 + H * 0.54, 0.06, 14],                // the tool on the foot
    [4.36, H * 0.98, H * 0.64, 0.2, 0], [4.44, 14, dry - 5.5, 0.26, 4], [4.6, 13, dry * 0.58, 0.14, 6], [4.78, 14, 11, 0.14, 6], [5, 11.5, 8.4, 0.16, 5], [5.04, 11.5, 8.4, 0.16, 5],         // down with the drying, to the shelf for the first fire
    [SWAP[3], 16, ride(SWAP[3]) + 4 + H * 0.53, 0.06, 14], [5.245, 21, ride(5.245) + 4 + H * 0.38, 0.12, 8], [5.28, H * 1.4, tub + 7, 0.36, 0], [5.38, H, tub - 6, 0.5, 0], [5.5, H, tub - 6, 0.5, 0], [5.62, H * 1.4, tub + 10, 0.34, 0], [5.72, H * 1.4, tub + 10, 0.34, 0], [5.78, 26, ride(5.78) + 4 + H * 0.56, 0.16, 6],
    [SWAP[4], 16, ride(SWAP[4]) + 4 + H * 0.53, 0.06, 14], [5.92, H * 1.14, H * 0.5, 0.16, 0], [6, 8.6, 9, -0.16, 6], [6.2, 7.6, 8.7, -0.17, 6], [6.42, 17, 9.8, 0.16, 4], [6.7, 14, 8.6, 0.12, 5], [7, 13, 8.7, 0.12, 5],   // the powder, then the cones
    [7.06, 13, 8.7, 0.12, 5], [7.22, 12, 10, 0.12, 5], [7.34, 9, 14.5, 0.1, 6], [7.5, 5, H * 0.71, 0.1, 7], [7.62, 5.6, H * 0.76 + 4, 0.12, 6], [7.74, 10, H - 2.6, 0.3, 3], [8, H * 1.17, H * 0.5, 0.15, 0]];       // up over the finished glaze, over the lip and back
  for (const k of path) k[2] -= ride(k[0]);
  const [size0, look, pitch, near] = [1, 2, 3, 4].map(i => glide(p, path, i)); return { size0, look: look + ride(p), pitch, near };
};
// Goes through its keys without stopping at each one (a cubic that never overshoots)
const glide = (p, k, c) => {
  if (p <= k[0][0]) return k[0][c]; let i = 1; while (i < k.length && k[i][0] < p) i++; if (i === k.length) return k.at(-1)[c];
  const slope = j => (k[j + 1][c] - k[j][c]) / (k[j + 1][0] - k[j][0]), tan = j => { if (j === 0 || j === k.length - 1) return 0; const a = slope(j - 1), b = slope(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const w = k[i][0] - k[i - 1][0], t = (p - k[i - 1][0]) / w, u = 1 - t; return k[i - 1][c] * (1 + 2 * t) * u * u + k[i][c] * (3 - 2 * t) * t * t + w * (tan(i - 1) * t * u * u - tan(i) * t * t * u);
};
const stage = (p, H) => {
  const tub = H * BISQUE + 4, deep = tub - DIP + (1.7 - H) * BISQUE, hi = 46, top = tub + 34, on = (a, b) => (p >= a && p < b ? 1 : 0),
    LIFT = [[0, 0], [SWAP[0], 0], [0.34, 4], [3.1, 4], [SWAP[1], hi], [3.68, 4.4], [4.14, 4.4], [SWAP[2], hi], [4.38, 4], [5.02, 4], [SWAP[3], top], [5.28, tub + 5], [5.4, deep], [5.47, deep], [5.62, tub + 10], [5.72, tub + 10], [SWAP[4], top], [5.93, 4], [SWAP[5], 4], [7.74, 0], [8, 0]], lift = p => keys(p, LIFT),
    ride = p => (p > 5.28 && p < 5.72 ? keys(p, [[5.28, tub + 1], [5.72, tub + 6]]) : p > 3.1 && p < 5.93 ? lift(p) - 4 : 0);   // deep: only the foot stays dry. hi, top: so high that nothing below the pot is in the picture
  return {
    clay: colourAt(p), heat: heatAt(p),
    size: keys(p, [[0, 1], [0.35, 1.03], [0.9, WET], [3.05, WET], [4, LEATHER], [4.4, DRY], [4.62, DRY], [4.9, BISQUE], [6.5, BISQUE], [6.95, 1], [8, 1]]),
    flip: -PI * (keys(p, [[3.14, 0], [3.5, 1], [4.14, 1], [4.34, 0]]) + keys(p, [[5.06, 0], [5.24, 1], [5.74, 1], [5.92, 0]])),   // foot towards the camera
    lift: lift(p),
    // One take: what the pot stands on changes while the camera is so close, or so high up with the pot, that it is out of the picture. Nothing fades, nothing is seen to change
    wheel: on(SWAP[0], SWAP[2]), chuck: on(SWAP[1], SWAP[2]), tool: keys(p, [[3.56, 24], [3.7, 0], [4.12, 0], [4.19, 24]]), fresh: keys(p, [[4.14, 1], [4.34, 0]]),
    shelf: max(on(SWAP[2], SWAP[3]), on(SWAP[4], SWAP[5])),
    tub: on(SWAP[3], SWAP[4]), tubTop: tub,
    tilt: keys(p, [[5.56, 0], [5.63, 0.17], [5.68, 0.17], [5.74, 0]]), pour: keys(p, [[5.5, 0], [5.55, 1.3], [5.62, 1], [5.7, 0]]), drip: keys(p, [[5.66, 0], [5.69, 1], [5.72, 1], [5.75, 0]]),
    stir: keys(p, [[5.27, 0.12], [5.36, 1], [5.47, 0.45], [5.56, 1], [5.74, 0.25]]), poured: keys(p, [[5.08, 0], [5.2, 1]]),
    glazed: p < 1 ? (p < 0.36 ? 1 : 0) : p < 5.43 ? 0 : 1, melt: p < 1 ? 1 : keys(p, [[6.5, 0], [6.9, 1]]),
    wet: keys(p, [[0.12, 0], [0.3, 1], [3.1, 1], [3.75, 0.12], [4.2, 0]]), rawWet: keys(p, [[5.5, 1], [5.6, 1], [6.2, 0]]),
    bare: keys(p, [[0.06, 0], [0.34, 1]]), dry: p > 4 && p < 4.62 ? keys(p, [[4.36, 1.15], [4.61, -0.25]]) : 9,   // the glaze line climbs off the pot on the way back to clay; the drying comes down from the rim
    ring: keys(p, [[0, 0.75], [0.4, 0.9], [0.9, 0], [1.3, 0], [1.9, 0.7], [2.5, 0.85], [3, 0.9], [3.75, 0.85], [8, 0.75]]), lump: keys(p, [[0.6, 0], [0.98, 1], [1.05, 1], [1.45, 0]]), off: keys(p, [[0.6, 0], [0.95, 1], [1.05, 1], [1.5, 0]]),
    shine: keys(p, [[0, 0], [0.3, 1]]),
    ...shot(p, H, tub, ride),
    board: keys(p, [[5.85, 1], [5.98, 0], [6.21, 0], [6.32, 1], [7.22, 1], [7.34, 0]]),   // 0: only the pot is framed, the shelf may run out of the picture
    walk: keys(p, [[5.15, 0], [5.83, -1.95], [6.24, -1.95], [6.5, 0], [7.05, 0], [7.24, -1.95]]),   // the camera walks round the kiln shelf: the cones come out from behind the pot and go back there, never over the edge of the picture
    side: keys(p, [[6.24, 0], [6.44, 7.4], [7.18, 7.4], [7.36, 0]]),   // cm to the left, where the picture is full width: to have the cones in it
    speed: keys(p, [[0, 0.25], [0.4, 2], [1, 3.2], [3, 3.2], [3.15, 0], [3.6, 0], [3.7, 2.6], [4.08, 2.6], [4.14, 0], [7.9, 0], [8, 0.25]]),
  };
};

// ---------------------------------------------------------------- the surface
const NOISE = /* glsl */`
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(0., 1.);
  return mix(mix(mix(hash(i), hash(i + o.yxx), f.x), mix(hash(i + o.xyx), hash(i + o.yyx), f.x), f.y), mix(mix(hash(i + o.xxy), hash(i + o.yxy), f.x), mix(hash(i + o.xyy), hash(i + o.yyy), f.x), f.y), f.z); }
float fbm(vec3 p) { return noise(p) * .55 + noise(p * 2.07 + 7.) * .29 + noise(p * 4.3 + 13.) * .16; }
// round spots of iron, one at most in each cell
float spots(vec3 p) { vec3 i = floor(p); float b = hash(i + 17.), r = .1 + .17 * b * b; return (1. - smoothstep(r * .35, r, length(p - i - .3 - .4 * vec3(hash(i + 5.), b, hash(i + 41.))))) * step(.45, hash(i + 73.)); }
float lumps(vec3 p) { return fbm(p * .2 + 3.) * 2.2 - 1.1; }`;
// Grog: the coarse grains in stoneware clay, a photographed surface laid on from three sides
const GRIT = /* glsl */`
uniform sampler2D tGrit; vec3 gW;
float grit(vec3 p) { p *= .062; return (texture2D(tGrit, p.zy).r * gW.x + texture2D(tGrit, p.xz).r * gW.y + texture2D(tGrit, p.xy).r * gW.z - .5) * 2.; }
void lay(vec3 n) { gW = pow(abs(n), vec3(4.)); gW /= gW.x + gW.y + gW.z; }`;
const RIDGE = /* glsl */`
uniform float uWet, uRing;
// throwing rings: one spiral from the foot to the lip, deeper here and there, as fingers leave it. While it is wet: round troughs with a crest between them
float ridge(float s, float th) { s += .34 * sin(s * .83 + 1.) + .13 * sin(s * 2.1 + sin(th) * 1.4); float a = s / 1.15 - th / 6.28318, x = sin(6.28318 * a), c = sin(3.14159 * a + .785), y = sin(6.28318 * (s / .52 + th / 6.28318) + 1.3); return mix(x, 1. - 2. * sqrt(c * c + .012), uWet) * .78 + y * .22 * (1. - .6 * uWet); }
float deepness(vec3 p) { return mix(mix(.12, .7, uWet), mix(1.45, 1.2, uWet), smoothstep(.22, .8, noise(vec3(p.y * .55, p.xz * .09 + 4.)))); }
float groove() { return .046 * uRing * (1. + 1.1 * uWet); }`;
const POT_V = /* glsl */`
uniform sampler2D tLine; uniform float uLump; varying vec3 vP, vO, vTs, vTt; varying float vS, vIn, vTh, vCut;`;
const POT_V_NORMAL = /* glsl */`
int k = int(position.x + .5); vec4 A = texelFetch(tLine, ivec2(k, 0), 0), B = texelFetch(tLine, ivec2(k, 1), 0); float ca = cos(position.y), sa = sin(position.y);
vec3 objectNormal = vec3(A.z * ca, A.w, A.z * sa); vP = vec3(A.x * ca, A.y, A.x * sa); vS = B.x; vIn = B.y; vCut = B.z; vTh = position.y;
vO = vec3(-A.w * ca, A.z, -A.w * sa); vTs = normalMatrix * vO; vTt = normalMatrix * vec3(-sa, 0., ca);`;
const POT_F = /* glsl */`
uniform vec3 uClay, uRaw, uDeep, uMid, uThin, uMilk, uKind;   // uKind: fine cracks, runs of ash, breaks to rust on every ridge
uniform float uGlazed, uMelt, uHeat, uLump, uLine, uCloud, uLip, uRawWet, uMouth, uTop, uFired, uPoured, uDryF; uniform vec3 uDryC;
varying vec3 vP, vO, vTs, vTt; varying float vS, vIn, vTh, vCut;
float gRough, gCoat, gCoatR, gAO, gGrit, gDeep, gPx, gFine, gGlass; vec3 gGlow;
// where the glaze was wiped off the foot, and the few places where it ran down after that
float drips(float th) { float x = th / 6.28318 * 13., i = floor(x), h = hash(vec3(i, 3., 7.)), d = (fract(x) - .5 - (h - .5) * .5) * 2.4 / (.2 + .16 * h); return step(.3, hash(vec3(i, 9., 2.))) * (.3 + .75 * h) * sqrt(max(0., 1. - d * d)); }
float edge(vec3 p, float th) { vec2 d = vec2(cos(th), sin(th)); return uLine + (noise(vec3(d * 2.3, 2.)) - .5) * .5 + (noise(vec3(d * 8., 5.)) - .5) * .2 - drips(th) * mix(1., .7, uMelt) - uMelt * .22 * smoothstep(.45, .8, noise(vec3(d * 4.6, 9.))); }
float cover(vec3 p, float th) { if (abs(p.y - uLine) > 1.7) return max(step(uLine, p.y) * uGlazed, step(.5, vIn) * max(uGlazed, uPoured)); float e = edge(p, th); return max(smoothstep(e - .04, e + .04, p.y) * uGlazed, step(.5, vIn) * max(uGlazed, uPoured)); }
// lines the wet fingers and the grit under them drew all the way round
float drag(float s, float th) { vec2 d = vec2(cos(th), sin(th)); if (vS < .001) { s = length(vP.xz); d = vec2(.3); } return (noise(vec3(d * 1.7, s * 9.)) - .5) + (gFine > 0. ? (noise(vec3(d * 3.1 + 5., s * 23.)) - .5) * .55 * gFine : 0.); }
// the net of cracks in a glaze that shrank more than the clay: how far to the nearest one, 0 on it
float crack(vec2 p) { p += .22 * sin(p.yx * 2.7 + vec2(0., 2.)); vec2 i = floor(p), f = p - i; float a = 9., b = 9.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 c = vec2(x, y), q = i + c; q.x = mod(q.x, 100.); float h = hash(vec3(q, 3.)); c += .5 + .42 * sin(6.28318 * vec2(h, fract(h * 57.3))) - f; float d = dot(c, c); if (d < a) { b = a; a = d; } else b = min(b, d); } return sqrt(b) - sqrt(a); }
float rivulets(vec3 p, float th) { vec2 d = vec2(cos(th), sin(th)); float x = noise(vec3(d * 17., p.y * .2 + 3.)); return smoothstep(.54, .86, x + (noise(vec3(d * 44., p.y * .34)) - .5) * .5); }
float height(vec3 p, float s, float th, float g) {
  float up = ridge(s, th), h = up * groove() * gDeep * mix(1., .72, g * uMelt), c = 1. - g, raw = g * (1. - uMelt);
  if (uLump > 0.) h += lumps(p) * uLump * .75;
  h += grit(p) * .011 * mix(mix(1., .5 - .38 * smoothstep(.3, -.4, up), uWet), mix(.4, 0., uMelt), g);
  if (g * uMelt < .99) { h += drag(s, th) * uRing * mix(.007, .03, uWet) * mix(1., .4, g); if (uWet < 1.) h += (noise(p * 7.) - .5) * .008 * (1. - uWet);
    if (gFine > 0.) h += (noise(p * 34.) - .5) * .0045 * gFine * (1. - .7 * uWet); }
  if (vCut > .01) { float q = vS > .001 ? s : length(p.xz); h += vCut * ((noise(vec3(q * 9., 1., 1.)) - .5) * .05 + (noise(vec3(q * 26., 4., 1.)) - .5) * .018); }   // turning lines the tool leaves
  if (raw > 0.) h += raw * ((noise(p * 1.9 + 4.) - .5) * .05 + (noise(p * vec3(3., .7, 3.)) - .5) * .035 - spots(p * 3.4 + 9.) * .05);
  if (uMelt * g > 0.) h += (noise(p * 1.5) - .5) * .022 * uMelt * g;
  if (uKind.y * uMelt * g > 0.) h += rivulets(p, th) * .05 * uKind.y * uMelt * g;
  float k = cover(p, th) * mix(.06, .085, uMelt); if (abs(p.y - uLine) < 1.7) k *= 1. + .6 * exp(-abs(p.y - edge(p, th)) / .22);
  return h + k;
}`;
const POT_F_COLOUR = /* glsl */`
{
  gPx = length(fwidth(vP)); gFine = 1. - smoothstep(.01, .026, gPx); lay(cross(vec3(-sin(vTh), 0., cos(vTh)), normalize(vO))); float g = cover(vP, vTh), up = ridge(vS, vTh), deepn = gDeep = deepness(vP) * (1. - .85 * vCut), lip = exp(-pow(abs(vS - uLip) / .62, 1.35)); vec2 dir = vec2(cos(vTh), sin(vTh));
  float grain = noise(vP * 9.), patchy = fbm(vP * .55 + 2.);
  gGrit = grit(vP);
  // clay: slip lies in the rings while it is wet, iron shows as specks once it is stoneware. Drying starts at the rim
  float dryer = uDryF > 5. ? 0. : smoothstep(uDryF - .1, uDryF + .1, vP.y / uTop + (patchy - .5) * .22 + up * .035);
  float film = 0., wetL = 0., T = .6, runs = .5; vec3 clay = uClay, powder = uRaw, glass = uMid; bool bare = g * uMelt < .999;   // only what shows is worked out
  if (bare) { float line = drag(vS, vTh); film = uWet * smoothstep(-.35, .75, -up * .62 + (patchy - .5) * 2.2 + line * .5); float fine = gFine > 0. ? gFine * (noise(vP * 34.) - .5) : 0.;
  clay = mix(uClay, uDryC, dryer) * (1. + (patchy - .5) * mix(.14, .1, uWet) + (grain - .5) * .06 + fine * mix(.34, .14, uWet) + gGrit * mix(.17, .22 * (1. - film), uWet) + up * mix(.07, .15, uWet) * uRing + line * mix(.06, .3, uWet) * uRing);
  clay = mix(clay, uClay * vec3(1.32, 1.28, 1.22) * (1. + line * .3), smoothstep(.5, .95, film) * .6);                                       // slip: the finest part of the clay, smooth and a little paler
  clay *= 1. - .3 * (1. - uWet) * spots(vP * 4.2 + 3.) * step(.5, hash(floor(vP * 4.2 + 3.)));      // pores where a grain has gone
  clay *= 1. - .2 * vCut;   // damper under the skin
  float speck = spots(vP * 2.6 + 31.); clay = mix(clay, clay * .42, speck * uFired * .8);
  clay *= mix(1., 1.35, uFired * smoothstep(.9, 0., abs(vP.y - uLine)) * .5);                        // the toasted line beside the glaze
  if (uGlazed + uPoured > 0. && uMelt < 1.) {
  wetL = smoothstep(0., .6, uRawWet * 1.95 - (1. - vP.y / uTop) * .75 - patchy * .55);   // out of the bucket upside down: the foot dries first, the lip last
  powder = uRaw * (1. + (patchy - .5) * .16 + (grain - .5) * .05 + gGrit * .07 - up * .035 * uRing) * mix(1., .7, wetL) * (1. - lip * .06) * (1. + fine * .1);
  powder = mix(powder, clay * .9, max(spots(vP * 3.4 + 9.) * .75, .34 * smoothstep(.45, 1., up * deepn * .8) * smoothstep(.35, .7, noise(vec3(dir * 21., vP.y * 5.))) * smoothstep(.3, .6, patchy)));   // pinholes, and the body showing where it lies thin
  clay = mix(clay, uRaw, uGlazed * (1. - uMelt) * (1. - vIn) * .55 * smoothstep(uLine - 1.5, uLine - .3, vP.y) * smoothstep(.4, .75, noise(vec3(dir * 3., vP.y * 6.)) * .6 + noise(vec3(dir * 14., vP.y * 13.)) * .4));   // what the sponge left
  } }
  // glaze: thick in the rings and at the foot, thin on the lip and over every ridge
  if (uMelt * g > 0.) { float e = edge(vP, vTh); runs = noise(vec3(dir * 7., vP.y * .16)) * .4 + noise(vec3(dir * 19., vP.y * .3 + 3.)) * .34 + noise(vec3(dir * 47., vP.y * .55 + 7.)) * .26; float cloudy = uCloud > .01 ? fbm(vec3(dir * 3.4, vP.y * .2) * 1.6 + 11.) : 0., riv = uKind.y > 0. ? rivulets(vP, vTh) * uKind.y : 0.;
  float pool = (1. - vIn) * smoothstep(4.2, 0., vP.y - e) + vIn * exp(-max(0., vP.y - 1.4) / 1.3);
  T = .62 - up * .27 * (1. - .6 * uKind.y) * deepn * uRing + (runs - .5) * .5 - smoothstep(.78, 1.04, up) * (.06 + .32 * noise(vec3(dir * 31., vP.y * 2.))) * deepn * uRing + gFine * ((noise(vec3(dir * 150., vP.y * 1.1)) - .5) * .2 + (noise(vec3(dir * 330., vP.y * 4.)) - .5) * .12) + pool * .42 - lip * 1.2 + riv * .21 - uKind.x * up * .2 * deepn - uKind.z * smoothstep(.3, .95, up) * (.12 + .62 * smoothstep(.35, .7, runs)) * deepn * uRing;
  glass = mix(uThin * mix(vec3(1.), vec3(.6, .5, .45), smoothstep(.7, .9, up) * (1. - lip)), uMid, smoothstep(.02, .34, T)); glass = mix(glass, uDeep, smoothstep(.55, .98, T));
  float milk = smoothstep(.42, .8, cloudy * .62 + runs * .42) * smoothstep(.22, .5, T) * (1. - smoothstep(.85, 1.2, T)); glass = mix(glass, uMilk, milk * uCloud);
  glass = mix(glass, uThin * .14, spots(vP * vec3(2.6, 1.7, 2.6) + 50.) * .6 * (1. - .8 * uKind.x)); if (uKind.y > 0.) glass = mix(glass, uThin * .3, spots(vP * vec3(5.4, 4., 5.4) + 7.) * .55 * uKind.y);
  if (uKind.x > 0. && gPx < .05) { float c = crack(vec2(vTh * 15.91549, vS * 2.1)); glass *= 1. - .34 * uKind.x * (1. - smoothstep(.012, .04 + gPx * 2.4, c)) * (1. - smoothstep(.02, .045, gPx)); }                // iron coming through
  if (gFine > 0.) {   // close by: bubbles hang at two depths in the glass, so they slide over the clay as the camera moves
    vec3 V = normalize(vViewPosition), os = normalize(vO), ot = vec3(-sin(vTh), 0., cos(vTh)), in_ = (os * dot(V, normalize(vTs)) + ot * dot(V, normalize(vTt))) / max(.3, dot(V, normalize(vNormal)));
    float b = spots((vP - in_ * .03) * 21.) * .8 + spots((vP - in_ * .08) * 14. + 20.) * .55; glass += (uMilk * .3 + .008) * b * gFine * smoothstep(.2, .7, T);
    glass *= 1. + (noise((vP - in_ * .06) * vec3(6., 2.2, 6.)) - .5) * .5 * gFine;
    glass *= 1. + gFine * ((noise((vP - in_ * .05) * 27.) - .5) * .4 + (noise(vec3(dir * 240., vP.y * 2.4)) - .5) * .42); }   // and fine crystals and streaks where the glass ran
  }
  diffuseColor.rgb = mix(clay, mix(powder, glass, uMelt), g);
  gGlass = g * uMelt;
  gRough = mix(mix(mix(.97, .62, uFired), .58 - film * .2, uWet), mix(mix(.98, .3, wetL), .34, uMelt), g);
  gCoat = mix(uWet * mix(.35, 1., film), mix(wetL, 1., uMelt), g); gCoatR = mix(mix(.34, .13, film), mix(.09, .04, uMelt), g);
  float deepIn = max(0., uTop - vP.y) * vIn; gAO = mix(1., .1 + .9 * exp(-deepIn / (uMouth * .85)), vIn);
  float late = clamp(.55 + .5 * exp(-vP.y / 5.) - lip * .7 - up * .16 * uRing + (patchy - .5) * .7, 0., 1.), warm = clamp(uHeat * (1. + .55 * late) - .55 * late, 0., 1.);
  vec3 hot = mix(vec3(.34, .008, .0), vec3(.85, .13, .008), smoothstep(.2, .75, warm)); hot = mix(hot, vec3(1.2, .27, .022), smoothstep(.7, 1., warm));
  gGlow = hot * warm * (.8 - g * uMelt * ((runs - .5) * .5 + (T - .6) * .35) + vIn * .35 - .3 * exp(-vP.y / 3.2) + lip * .4 + up * .07 * uRing + (patchy - .5) * .22);   // thin clay runs hotter: the lip and the ridges glow first
  diffuseColor.rgb *= 1. - .85 * uHeat; gCoat *= 1. - .25 * uHeat;
}`;

// The things around the pot: the same grit, and slip where wet hands have been
const gritty = (m, tGrit, { bump = 0.02, tone = 0.2, slip = null } = {}) => {
  m.onBeforeCompile = s => {
    s.uniforms.tGrit = { value: tGrit }; s.uniforms.uSlip = slip || { value: 0 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ, vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position; vM = objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ, vM; uniform float uSlip; float gSlip, gG;' + NOISE + GRIT + `
      float slipAt(vec3 p) { float r = length(p.xz), a = atan(p.z, p.x) + r * .11; return uSlip * smoothstep(.42, .62, noise(vec3(cos(a) * 2.6, sin(a) * 2.6, r * 1.5)) * .5 + noise(vec3(cos(a) * 7., sin(a) * 7., r * 5.)) * .22 + .42 * smoothstep(11.6, 6.4, r)); }
      float rise(vec3 p) { return grit(p) * ${bump.toFixed(4)} * (1. - uSlip) + slipAt(p) * .05; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      lay(vM); gG = grit(vQ); gSlip = slipAt(vQ); diffuseColor.rgb *= 1. + gG * ${tone.toFixed(3)} * (1. - uSlip); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .155, .115) * (1. + gG * .08), gSlip);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .42, gSlip);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - gSlip;')
      .replace('#include <normal_fragment_maps>', `{ vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), a = cross(dy, normal), b = cross(normal, dx); float d = dot(dx, a), h = rise(vQ);
        normal = normalize(abs(d) * normal - sign(d) * ((rise(vQ + dFdx(vQ)) - h) * a + (rise(vQ + dFdy(vQ)) - h) * b)); }`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance *= (1. + gG * ${(tone * 0.9).toFixed(3)}) * (.62 + .38 * smoothstep(-.4, 1., vM.y));`);
  };
  m.customProgramCacheKey = () => 'gritty' + bump + tone; return m;
};

const LINE_KEYS = ['uWet', 'uGlazed', 'uMelt', 'uHeat', 'uRing', 'uLump', 'uLine', 'uCloud', 'uLip', 'uRawWet', 'uMouth', 'uTop', 'uFired', 'uPoured', 'uDryF'];
function potMaterial(tLine, tGrit, low) {
  const u = { tLine: { value: tLine }, tGrit: { value: tGrit } }; for (const k of LINE_KEYS) u[k] = { value: 0 }; for (const k of ['uClay', 'uRaw', 'uDeep', 'uMid', 'uThin', 'uMilk', 'uDryC', 'uKind']) u[k] = { value: new THREE.Vector3() };
  const m = new THREE.MeshPhysicalMaterial({ roughness: 1, clearcoat: 1, ior: 1.5 }); m.userData.u = u; if (low) m.defines.LOW = '';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    const put = (where, chunk, code, keep = true) => { const tag = `#include <${chunk}>`; if (!s[where].includes(tag)) throw new Error('three has no ' + chunk); s[where] = s[where].replace(tag, (keep ? tag + '\n' : '') + code); };
    put('vertexShader', 'common', NOISE + RIDGE + POT_V); put('vertexShader', 'beginnormal_vertex', POT_V_NORMAL, false); put('vertexShader', 'begin_vertex', 'vec3 transformed = vP + objectNormal * (lumps(vP) * uLump * .75 + ridge(vS, vTh) * groove() * deepness(vP) * (1. - .85 * vCut) * (1. - A.w * A.w));', false);
    put('fragmentShader', 'common', NOISE + GRIT + RIDGE + POT_F); put('fragmentShader', 'color_fragment', POT_F_COLOUR); put('fragmentShader', 'roughnessmap_fragment', 'roughnessFactor = gRough;');
    put('fragmentShader', 'normal_fragment_maps', /* glsl */`
      #ifdef LOW
      { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), a = cross(dy, normal), b = cross(normal, dx); float d = dot(dx, a), h = height(vP, vS, vTh, cover(vP, vTh));   // phones: one height instead of three
        normal = normalize(abs(d) * normal - sign(d) * (dFdx(h) * a + dFdy(h) * b)); }
      #else
      { float d = clamp(gPx * 1.4, .008, .035), r = max(.2, length(vP.xz)), g = cover(vP, vTh), h0 = height(vP, vS, vTh, g); vec3 ot = vec3(-sin(vTh), 0., cos(vTh)), os = normalize(vO);
        float hs = height(vP + os * d, vS + d, vTh, g), ht = height(vP + ot * d, vS, vTh + d / r, g); normal = normalize(normal - ((hs - h0) * normalize(vTs) + (ht - h0) * normalize(vTt)) / d); }
      #endif
      { vec3 V = normalize(vViewPosition); normal = normalize(normal + V * max(0., .09 - dot(normal, V))); }`);
    put('fragmentShader', 'clearcoat_normal_fragment_maps', 'clearcoatNormal = normalize(mix(clearcoatNormal, normal, mix(.42, .75, uWet))); { vec3 V = normalize(vViewPosition); clearcoatNormal = normalize(clearcoatNormal + V * max(0., .09 - dot(clearcoatNormal, V))); }');
    put('fragmentShader', 'emissivemap_fragment', 'totalEmissiveRadiance += gGlow * (.42 + .72 * pow(abs(normal.z), 1.3) + .2 * normal.y); { vec3 V = normalize(vViewPosition), R = reflect(-V, clearcoatNormal); float k = pow(.5 + .5 * sin(R.y * 17. + .6), 9.) * smoothstep(.9, .1, R.z); totalEmissiveRadiance += vec3(1.5, .62, .2) * k * gGlass * sqrt(uHeat) * (.12 + .88 * pow(1. - clamp(dot(V, clearcoatNormal), 0., 1.), 2.)); }');
    put('fragmentShader', 'lights_physical_fragment', 'material.clearcoat = gCoat; material.clearcoatRoughness = max(.03, gCoatR);');
    put('fragmentShader', 'aomap_fragment', 'reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO; reflectedLight.directDiffuse *= gAO; reflectedLight.directSpecular *= gAO; clearcoatSpecularIndirect *= gAO; clearcoatSpecularDirect *= gAO;');
  };
  return m;
}

// The room the glaze mirrors: a photographed one with small windows, and a big north window of our own on the left
function room(photo) {
  const s = new THREE.Scene(), box = (w, h, x, y, z, power, tint = [1, 1, 1]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...tint.map(v => v * power)), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); return m; };
  const wall = new THREE.Mesh(new THREE.SphereGeometry(40, 64, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { t: { value: photo } }, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    // the file holds (light / 16) ^ (1 / 2.2). The timber is greyed a little, or every pot turns brown
    fragmentShader: `varying vec3 v; uniform sampler2D t; void main(){ vec3 n = normalize(v); vec3 c = pow(textureLod(t, vec2(atan(n.z, n.x) / 6.28318 + .5, asin(clamp(n.y, -1., 1.)) / 3.14159 + .5), 0.).rgb, vec3(2.2)) * 16.;
      c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, .4) * vec3(.93, 1., 1.06); gl_FragColor = vec4(min(c, 11.) * .62 + mix(vec3(.12), vec3(.42, .45, .47), smoothstep(-.4, 1., n.y)), 1.); }` }));
  s.add(wall);
  for (const x of [-1, 1]) for (const y of [-1, 0, 1]) { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 9.4, 9.8), side: THREE.DoubleSide })); m.position.set(x * 3.35, y * 6.5, 0); g.add(m); g.position.set(-17, 9, 13); g.lookAt(0, 1, 0); s.add(g); }
  box(2.4, 20, 20, 6, 1, 3.6, [1, 0.97, 0.92]); box(18, 8, 4, 22, -6, 2);
  return s;
}

// Old glaze on the bucket: a crust round the rim, runs with a bead at the end, splashes
const crusted = (m, uRawC, uTall) => {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uRawC, uTall });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ, vM; uniform float uTall;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = vec3(position.x, position.y * uTall, position.z); vM = objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ, vM; uniform vec3 uRawC; uniform float uTall; float gC;' + NOISE + `
      float runs(float a, float y, float n, float reach) { float x = a / 6.28318 * n, i = floor(x), h = hash(vec3(i, n, 3.)), len = .6 + reach * h * h * h, w = .16 + .3 * hash(vec3(i, n, 8.)), d = abs(fract(x) - .5 - (hash(vec3(i, n, 21.)) - .5) * .4) * 94. / n;
        w *= .72 + .5 * smoothstep(len - 2.2, len, y) + .9 * smoothstep(1.4, 0., y); return smoothstep(.07, -.12, length(vec2(d, max(0., y - len))) - w); }
      float crust(vec3 p) { float a = atan(p.z, p.x), y = uTall - p.y, in_ = step(dot(vM.xz, p.xz), 0.);
        float o = max(max(runs(a, y, 38., 17.), runs(a + .05, y, 62., 9.)), smoothstep(1.5, .7, y + (noise(vec3(cos(a) * 9., sin(a) * 9., 1.)) - .5) * 1.6)); vec3 q = p * .9 + 2.6 * vec3(noise(p * .37), noise(p * .41 + 5.), noise(p * .33 + 9.)); o = max(o, spots(q) * step(.62, noise(p * .13 + 3.))); return mix(o, 1., in_); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      gC = crust(vQ); float dust = fbm(vQ * vec3(.5, .12, .5)); diffuseColor.rgb = mix(diffuseColor.rgb + uRawC * .1 * smoothstep(.4, .75, dust), uRawC * (.74 + .3 * noise(vQ * 1.7)), gC * (.86 + .14 * dust));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .9, gC);')
      .replace('#include <normal_fragment_maps>', `{ vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), a = cross(dy, normal), b = cross(normal, dx); float d = dot(dx, a);
        normal = normalize(abs(d) * normal - sign(d) * .07 * ((crust(vQ + dFdx(vQ)) - gC) * a + (crust(vQ + dFdy(vQ)) - gC) * b)); }`);
  }; return m;
};
// The liquid: thick as cream. It climbs a little where it touches the pot and the bucket, and rings run out from whatever goes in (uSrc: x, z, radius)
const POOL = 14.05;
const liquid = (m, u) => {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ; uniform vec3 uRaw, uSrc; uniform float uStir, uTime;' + NOISE + `
      float level(vec2 q) { float d = length(q - uSrc.xy) - uSrc.z, r = ${POOL.toFixed(2)} - length(q), near = max(d, 0.);
        float h = uStir * (sin(d * 2.1 - uTime * 5.) * .07 * exp(-near * .13) + sin(r * 1.7 - uTime * 3.4) * .03 * exp(-r * .2)) * smoothstep(-.1, .8, d);
        return h + step(.5, uSrc.z) * .4 * exp(-near / .5) + .34 * exp(-r / .42) + (noise(vec3(q * .3, uTime * .12)) - .5) * .09; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float r = ${POOL.toFixed(2)} - length(vQ), d = max(0., length(vQ - uSrc.xy) - uSrc.z), an = atan(vQ.y, vQ.x) + length(vQ) * .22; float skin = fbm(vec3(cos(an) * 2.2, sin(an) * 2.2, length(vQ) * .55));
        diffuseColor.rgb = uRaw * (.62 + .26 * smoothstep(.3, .7, skin)) * (1. - .45 * exp(-r / 1.3)) * (1. - .35 * step(.5, uSrc.z) * exp(-d / 1.6)); }`)
      .replace('#include <normal_fragment_maps>', `{ const float e = .06; float h = level(vQ); normal = normalize((viewMatrix * vec4(-(level(vQ + vec2(e, 0.)) - h) / e, 1., -(level(vQ + vec2(0., e)) - h) / e, 0.)).xyz); }`)
      .replace('#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal = normal;');
  }; return m;
};

// The last touch while something is hot, not on phones: light spills over the edges and the air over the shelf shimmers. Everything else is drawn straight to the page
const HAZE = /* glsl */`
varying vec2 v; uniform sampler2D t; uniform float uHeat, uTime, uCm, uAspect, uFloor, uLod;
vec4 blur(float l) { vec2 o = exp2(l) / vec2(textureSize(t, 0)); vec4 c = textureLod(t, v, l) * .25; for (int i = 0; i < 8; i++) { float a = float(i) * .7854; c += textureLod(t, v + vec2(cos(a), sin(a)) * o * 1.3, l) * .09375; } return c; }
void main() {
  vec2 q = vec2((v.x - .5) * uAspect, v.y - uFloor) / uCm; float rise = smoothstep(-2., 16., q.y);
  vec2 off = vec2(noise(vec3(q.x * .42, q.y * .2 - uTime * .55, uTime * .16)) - .5 + (noise(vec3(q.x * 1.1, q.y * .5 - uTime * 1.1, 4.)) - .5) * .35, (noise(vec3(q.x * .4 + 9., q.y * .24 - uTime * .5, uTime * .14)) - .5) * .5);
  vec4 c = texture2D(t, v + off * uCm * .62 * rise * uHeat * vec2(1. / uAspect, 1.));
  vec3 b = (blur(uLod).rgb * .3 + blur(uLod + 1.3).rgb * .36 + blur(uLod + 2.5).rgb * .34) * uHeat * uHeat * .3;
  gl_FragColor = vec4(c.rgb + b * (1. - .8 * c.a), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.a = max(c.a, max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)));
}`;

const shadowMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uA: { value: 0 }, uR: { value: 5 }, uSoft: { value: 1 }, uLong: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 v; uniform float uA, uR, uSoft, uLong; void main(){ float d = length(v) - uR, near = exp(-max(0., d) / (.55 + uSoft)) * .62; vec2 q = v - vec2(uR * .55, uR * .35); float far = exp(-dot(q, q) / (uR * uR * 2.4)) * .3 * uLong; float a = (1. - (1. - near) * (1. - far)) * uA * smoothstep(1., .55, length(v) / 60. * 2.); gl_FragColor = vec4(.035, .055, .06, a); #include <colorspace_fragment>
  }`.replace('; #include', ';\n#include'),
});

// How many pixels to draw, in millions: while scrolling or in the kiln and the bucket, where every frame is new, and otherwise. A big window on a sharp screen has nine, no laptop likes that
const FAST = 1.15, FINE = 2.5;
const FOV = 20, HALF = Math.tan(FOV / 2 * PI / 180);
export class Pot {
  #c; #r; #scene = new THREE.Scene(); #cam = new THREE.PerspectiveCamera(FOV, 1, 1, 2000); #m = {}; #u; #tex; #dpr = 1; #ease = 1; #fast = false; #moved = -1e9; #raf = 0; #last = 0; #slow = 0; #off = []; #calm; #seen = true; #dead = false; #shown = false;
  #pot = { ...FIRST }; #now; #from = null; #to; #t0 = 0; #p = 0; #spin = 0; #turning = false; #dragging = false; #grab = null; #dx = 0; #dy = 0; #place = [0, 0, 1]; #view = null; #time = { value: 0 }; #hot = null;

  constructor(canvas, { quality = 'auto' } = {}) {
    this.#c = canvas; this.#calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.ready = this.#start(quality); this.ready.catch(() => {});   // the page decides what to show instead
  }

  async #start(quality) {
    const gl = this.#c.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL 2 is missing');
    const low = quality === 'low' || quality === 'auto' && (matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) < 4);
    this.#dpr = min(devicePixelRatio || 1, low ? 1.75 : 2);
    const r = this.#r = new THREE.WebGLRenderer({ canvas: this.#c, context: gl, alpha: true, antialias: true }), s = this.#scene, m = this.#m;
    r.setClearColor(0, 0); r.toneMapping = THREE.NeutralToneMapping;
    const load = async name => { const t = await new THREE.TextureLoader().loadAsync(new URL(`./textures/${name}.webp`, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    const [photo, grit] = await Promise.all([load('room'), load('grit')]); if (this.#dead) return;
    grit.anisotropy = min(8, r.capabilities.getMaxAnisotropy()); m.grit = grit; photo.generateMipmaps = false; photo.minFilter = THREE.LinearFilter;
    const pm = new THREE.PMREMGenerator(r), rm = room(photo); m.env = pm.fromScene(rm, 0, 0.1, 100, { size: 512 }); s.environment = m.env.texture; pm.dispose(); photo.dispose(); rm.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    m.key = new THREE.DirectionalLight(0xfff6ea, 0.9); m.key.position.set(-17, 14, 13); m.fire = new THREE.HemisphereLight(0xff8a3a, 0xff5a14, 0); m.lamp = new THREE.PointLight(0xff7420, 0, 0, 1.5); s.add(m.key, m.fire, m.lamp);

    this.#tex = new THREE.DataTexture(new Float32Array(N * 2 * 4), N, 2, THREE.RGBAFormat, THREE.FloatType);
    const pos = new Float32Array(N * (ROUND + 1) * 3), ix = [];
    for (let j = 0; j <= ROUND; j++) for (let i = 0; i < N; i++) { const o = j * N + i; pos.set([i, j / ROUND * TAU, 0], o * 3); if (i < N - 1 && j < ROUND) ix.push(o, o + 1, o + N, o + N, o + 1, o + N + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix);
    g.setAttribute('normal', g.attributes.position);   // never read, the shader works the normal out. Without one three.js shades every facet flat
    const add = (name, mesh, to = s) => { m[name] = mesh; mesh.frustumCulled = false; to.add(mesh); return mesh; };
    m.hold = new THREE.Group(); s.add(m.hold); add('pot', new THREE.Mesh(g, potMaterial(this.#tex, grit, low)), m.hold); this.#u = m.pot.material.userData.u;
    this.#props(add);
    this.#now = this.#to = spec(this.#pot); this.#prepare(); await r.compileAsync(s, this.#cam);
    if (this.#dead) return;
    s.traverse(o => { o.visible = true; }); r.setSize(8, 8, false); r.render(s, this.#cam);   // everything goes to the graphics card once, behind the picture, so nothing stutters when it first comes in
    this.#listen(); this.#ask(); this.fired = low ? Promise.resolve() : this.#warm();   // fired: the fire can be drawn too
  }

  #warm() {   // the shaders for the fire, made before they are needed
    if (this.#dead) return;
    const r = this.#r, t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.NoBlending,
      uniforms: { t: { value: t.texture }, uTime: this.#time, uHeat: { value: 0 }, uCm: { value: 1 }, uAspect: { value: 1 }, uFloor: { value: 0 }, uLod: { value: 3 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: NOISE + HAZE })), s = new THREE.Scene(); q.frustumCulled = false; s.add(q);
    this.#hot = { t, q, s, ready: false }; const wait = [r.compileAsync(s, this.#cam)]; r.setRenderTarget(t); wait.push(r.compileAsync(this.#scene, this.#cam)); r.setRenderTarget(null); return Promise.all(wait).then(() => { if (this.#dead) return; this.#hot.ready = true; this.#ask(); });
  }
  #paint(st) {
    const r = this.#r, h = st.heat; if (h <= 0.001 || !this.#hot?.ready) return r.render(this.#scene, this.#cam);
    const { t, q, s } = this.#hot, u = q.material.uniforms, k = min(1, Math.sqrt(FAST * 1e6 / this.#c.width / this.#c.height)), W = Math.round(this.#c.width * k), Q = Math.round(this.#c.height * k); if (t.width !== W || t.height !== Q) t.setSize(W, Q);
    const at = new THREE.Vector3(0, 4, 0).project(this.#cam).y, up = new THREE.Vector3(0, 14, 0).project(this.#cam).y;
    u.uHeat.value = h; u.uAspect.value = W / Q; u.uFloor.value = at / 2 + 0.5; u.uCm.value = (up - at) / 20; u.uLod.value = Math.log2(max(2, u.uCm.value * Q * 0.55));
    r.setRenderTarget(t); r.render(this.#scene, this.#cam); r.setRenderTarget(null); r.render(s, this.#cam);
  }

  #props(add) {
    const std = o => new THREE.MeshStandardMaterial(o), grit = this.#m.grit, lathe = (pts, n = 96) => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), n), m = this.#m;
    // the wheel head: aluminium, with the rings that help to centre
    const top = [[0, 4]]; for (let r = 1.8; r < 12; r += 2) top.push([r, 4], [r + 0.06, 3.93], [r + 0.16, 3.93], [r + 0.22, 4]); top.push([12.35, 4], [12.5, 3.92], [12.55, 3.75], [12.55, 2.8], [12.4, 2.62], [12.1, 2.55], [6, 2.5]);
    const wheel = m.wheel = new THREE.Group(); this.#scene.add(wheel);
    const flat = lathe(top.reverse(), 128).toNonIndexed(); flat.computeVertexNormals(); m.slip = { value: 0 }; m.head = new THREE.Mesh(flat, gritty(std({ color: 0x9aa2a2, metalness: 0.9, roughness: 0.36 }), grit, { bump: 0.0021, tone: 0.021, slip: m.slip })); wheel.add(m.head, new THREE.Mesh(lathe([[7.6, 0], [7.6, 2.2], [7.2, 2.5], [0, 2.52]]), std({ color: 0x27343a, roughness: 0.6 })));
    m.chuck = new THREE.Mesh(lathe([[5.1, 4], [8, 4], [8.05, 4.35], [7.6, 9], [7.42, 9.42], [7.05, 9.6], [6.65, 9.45], [6.2, 8.7], [5, 4]]), gritty(std({ color: 0x86776a, roughness: 0.9 }), grit, { bump: 0.014, tone: 0.16 })); this.#scene.add(m.chuck);
    // the trimming tool: a loop of flat steel on a wooden handle, and the ribbon it takes off
    const tool = m.tool = new THREE.Group(), steel = std({ color: 0xb9c0c2, metalness: 1, roughness: 0.28 }), bow = [[0, 0], [0.75, 0.08], [1.05, 0.6], [0.62, 1.7], [0.16, 2.7], [-0.16, 2.7], [-0.62, 1.7], [-1.05, 0.6], [-0.75, 0.08]].map(([x, y]) => new THREE.Vector3(x, y, 0));
    const loop = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bow, true, 'centripetal'), 96, 0.075, 6, true), steel); loop.scale.set(0.82, 1, 3); tool.add(loop, new THREE.Mesh(lathe([[0, 2.5], [0.2, 2.55], [0.2, 4.4], [0.4, 4.5], [0.44, 5.9], [0.4, 6]], 32), steel),
      new THREE.Mesh(lathe([[0.4, 5.95], [0.52, 6.1], [0.62, 7.4], [0.6, 9.5], [0.74, 13], [0.7, 17], [0.45, 18.4], [0, 18.7]], 40), gritty(std({ color: 0x9c6a3c, roughness: 0.55 }), grit, { bump: 0.006, tone: 0.16 }))); this.#scene.add(tool);
    const strip = new THREE.BufferGeometry(), I = []; strip.setAttribute('position', new THREE.BufferAttribute(new Float32Array(181 * 6), 3)); for (let o = 0; o < 360; o += 2) I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); strip.setIndex(I); strip.computeVertexNormals();
    m.ribbon = new THREE.Mesh(strip, std({ color: 0x8b7b6a, roughness: 0.72, side: THREE.DoubleSide })); m.ribbon.frustumCulled = false; this.#scene.add(m.ribbon);
    // the kiln shelf on its three props
    const shelf = m.shelf = new THREE.Group(); const slab = gritty(std({ color: 0xc6b8a0, roughness: 1 }), grit, { bump: 0.03, tone: 0.3 }); this.#scene.add(shelf); m.slab = slab;
    shelf.add(new THREE.Mesh(lathe([[0, 1.9], [13.3, 1.9], [13.55, 2.0], [13.62, 2.2], [13.62, 3.7], [13.55, 3.9], [13.3, 4], [0, 4]], 128).toNonIndexed(), slab)); shelf.children[0].geometry.computeVertexNormals();
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + PI / 2, q = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 1.9, 24), slab); q.position.set(cos(a) * 9.5, 0.95, sin(a) * 9.5); shelf.add(q); }
    // three cones, as in every kiln: the first bends as a warning, the middle one at the right heat, the last should stay up
    m.cones = [0, 1, 2].map(k => { const g = new THREE.CylinderGeometry(0.12, 0.62, 5.6, 3, 16); g.translate(0, 2.8, 0); const q = new THREE.Mesh(g, gritty(std({ color: [0xd9cbb4, 0xcdb9a2, 0xe0d6c4][k], roughness: 0.9, flatShading: true, side: THREE.DoubleSide }), grit, { bump: 0.01, tone: 0.1 })); q.userData.rest = g.attributes.position.array.slice(); q.position.set(-11.6 + k, 4.55, 3.4 + k * 1.75); q.rotation.set(0, 0.2, LEAN); shelf.add(q); return q; });
    m.clod = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 4.2, 6, 24).rotateX(PI / 2), slab); m.clod.position.set(-10.6, 4.25, 5.15); m.clod.rotation.y = 0.52; m.clod.scale.y = 0.75; shelf.add(m.clod);
    // the glaze bucket, black plastic with old glaze run down it: a unit high, stretched to the pot. In it the liquid, and what runs off the pot
    const tub = m.tub = new THREE.Group(), raw = m.raw = { value: new THREE.Vector3() }; this.#scene.add(tub); m.tall = { value: 1 }; m.src = { value: new THREE.Vector3() }; m.stir = { value: 0 };
    m.wall = new THREE.Mesh(lathe([[0, 0], [11.9, 0], [12.25, 0.012], [14.1, 0.845], [14.75, 0.85], [14.85, 0.86], [14.75, 0.87], [14.2, 0.875], [14.35, 0.945], [15, 0.95], [15.2, 0.965], [15.2, 0.985], [15, 0.998], [14.75, 1], [14.5, 0.99], [14.1, 0.95], [13.65, 0.86], [11.7, 0.03]], 160), crusted(std({ color: 0x1c2326, roughness: 0.55, side: THREE.DoubleSide }), raw, m.tall));
    m.bath = new THREE.Mesh(new THREE.CircleGeometry(POOL, 96).rotateX(-PI / 2), liquid(new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.12 }), { uRaw: raw, uSrc: m.src, uStir: m.stir, uTime: this.#time }));
    m.wire = new THREE.Group(); m.wire.add(new THREE.Mesh(new THREE.TorusGeometry(15.5, 0.17, 10, 96, PI), std({ color: 0xaab2b2, metalness: 0.9, roughness: 0.35 })), new THREE.Mesh(new THREE.TorusGeometry(15.5, 0.62, 16, 32, 0.62).rotateZ(PI / 2 - 0.31), std({ color: 0x1c2326, roughness: 0.6 }))); m.wire.rotation.x = PI - 1.17;
    const wet = m.wetGlaze = new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }), neck = []; for (let i = 0; i <= 40; i++) { const t = i / 40; neck.push([0.2 + 0.75 * t ** 14 + 0.6 * (1 - t) ** 22 + 0.05 * sin(t * 19), t]); }
    m.stream = new THREE.Mesh(lathe(neck, 20), wet); m.drops = [0, 1, 2, 3].map(() => new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), wet)); tub.add(m.wall, m.bath, m.wire, m.stream, ...m.drops);
    for (const name of ['under', 'beneath']) { const q = add(name, new THREE.Mesh(new THREE.PlaneGeometry(120, 120), shadowMaterial())); q.rotation.x = -PI / 2; q.renderOrder = name === 'under' ? 1 : 2; }
  }

  #listen() {
    const on = (t, e, f) => { t.addEventListener(e, f); this.#off.push(() => t.removeEventListener(e, f)); }, c = this.#c;
    const size = new ResizeObserver(() => this.#ask()), see = new IntersectionObserver(e => { this.#seen = e.at(-1).isIntersecting; if (this.#seen) this.#ask(); });
    size.observe(c); see.observe(c); this.#off.push(() => { size.disconnect(); see.disconnect(); });
    on(c, 'webglcontextrestored', () => { this.#tex.needsUpdate = true; this.#ask(); });
    on(c, 'pointerdown', e => { if (this.#dragging && this.#free()) { this.#grab = [e.clientX, e.clientY, this.#dx, this.#dy]; c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing'; this.#ask(); } });
    on(c, 'pointermove', e => { if (!this.#grab) return; const [x, y, dx, dy] = this.#grab; this.#dx = dx + (e.clientX - x) * 0.009; this.#dy = clamp(dy + (e.clientY - y) * 0.005, -0.2, 0.75); this.#ask(); });
    const drop = () => { if (this.#grab) { this.#grab = null; c.style.cursor = 'grab'; this.#ask(); } }; on(c, 'pointerup', drop); on(c, 'pointercancel', drop);
  }
  #free() { return this.#p <= 0 || this.#p >= LAST; }
  #ask() { if (!this.#raf && this.#u && !this.#dead) this.#raf = requestAnimationFrame(t => this.#tick(t)); }

  #tick(t) {
    this.#raf = 0;
    if (!this.#seen || this.#dead) { this.#last = 0; return; }
    const gap = this.#last ? t - this.#last : 16, dt = min(0.05, gap / 1000); let live = false, busy = t - this.#moved < 250;
    if (this.#from) { const k = clamp((t - this.#t0) / 620); this.#now = k < 1 ? blend(this.#from, this.#to, smooth(k)) : this.#to; if (k < 1) live = true; else this.#from = null; }
    const st = stage(this.#p, this.#now.n[0]); if (!this.#calm.matches && (st.heat > 0 || st.tub > 0)) { this.#time.value += dt; live = busy = true; }   // hot air and wet glaze never stand still
    if (this.#turning && !this.#calm.matches && !this.#grab) { const v = st.speed; if (v > 0.001) { this.#spin = (this.#spin + dt * v) % TAU; live = true; } }
    if (!this.#grab && this.#dy) { this.#dy *= Math.exp(-dt * 2.2); if (abs(this.#dy) < 0.0005) this.#dy = 0; live = true; }   // it tips back up, the turn it was given stays
    this.#fast = busy; if (busy) live = true;
    this.#shown = true; this.draw(live ? this.#ease : 1);
    if (live) {                                       // too slow for a while: fewer pixels. A picture that stands still is always drawn sharp
      if (this.#last && gap > 23 && gap < 200) this.#slow++; else this.#slow = max(0, this.#slow - 0.5);
      if (this.#slow > 8 && this.#ease > 0.5) { this.#ease *= 0.84; this.#slow = 0; }
      this.#last = t; this.#ask();
    } else { this.#last = 0; this.#ease = min(1, this.#ease * 1.1); }   // at rest: a passing hiccup is forgiven
  }

  // ---- brings the line, the props and the numbers up to date for this p
  #prepare() {
    const s = this.#now, p = this.#p, m = this.#m, u = this.#u, [H, line, cloud, , k, mouth] = s.n, st = stage(p, H), D = this.#tex.image.data;
    let i = 1; while (i < LINE.length - 1 && LINE[i][0] < p) i++;
    const [a, from] = LINE[i - 1], [b, to] = LINE[i], t = smooth(clamp((p - a) / (b - a))), A = s[from], B = s[to], cutting = p > CUT[0] && p < CUT[1], J = cutAt(p),
      part = j => (cutting && j < UNDER + OUT ? smooth(clamp((j - J) / (j < UNDER ? 1.6 : 4))) : t), X = j => mix(A[j * 2], B[j * 2], part(j)), Y = j => mix(A[j * 2 + 1], B[j * 2 + 1], part(j)), fresh = p > CUT[0] && p < 4.34 ? st.fresh : 0;
    let run = 0, lip = 0, top = 0;
    for (let j = 0; j < N; j++) {
      const x = X(j), y = Y(j), q = max(0, j - 1), w = min(N - 1, j + 1), dx = X(w) - X(q), dy = Y(w) - Y(q), l = hypot(dx, dy), o = j * 4, e = (N + j) * 4;
      if (j > UNDER) run += hypot(x - X(j - 1), y - Y(j - 1));
      if (j === UNDER + OUT + (LIP >> 1)) lip = run; top = max(top, y);
      D[o] = max(0, x); D[o + 1] = y; D[o + 2] = l > 1e-6 ? dy / l : 0; D[o + 3] = l > 1e-6 ? -dx / l : 1; D[e] = run; D[e + 1] = j >= UNDER + OUT + LIP / 2 ? 1 : 0; D[e + 2] = j < UNDER + 42 ? fresh * (cutting ? part(j) : 1) * clamp((UNDER + 42 - j) / 5) : 0;
    }
    D[2] = 0; D[3] = -1; this.#tex.needsUpdate = true;
    u.uClay.value.fromArray(st.clay); u.uDryC.value.fromArray(DRIED); for (const c of ['raw', 'deep', 'mid', 'thin', 'milk', 'kind']) u['u' + c[0].toUpperCase() + c.slice(1)].value.fromArray(s[c]);
    const hollow = keys(p, [[0.3, 1], [0.9, 0], [1.12, 0], [1.9, 1]]);
    Object.entries({ uWet: st.wet, uGlazed: st.glazed, uMelt: st.melt, uHeat: st.heat, uRing: st.ring, uLump: st.lump, uLine: p < 1 ? mix(line, H + 4, st.bare) : line, uDryF: st.dry, uCloud: cloud, uLip: lip, uRawWet: st.rawWet, uMouth: mix(60, max(2.2, mouth), hollow), uTop: top, uPoured: p > 5 ? st.poured : 0, uFired: p < 1 ? 1 - st.wet : keys(p, [[6.5, 0], [6.95, 1]]) }).forEach(([n, v]) => { u[n].value = v; });

    const turn = this.#spin + p * 5 + (this.#free() ? this.#dx : 0), mid = top * st.size / 2, over = abs(st.flip) / PI, back = ((3 * PI - 2 * this.#spin) % TAU + TAU) % TAU - PI;   // back: upside down it turns the other way in its own eyes, this is the short way there
    m.hold.position.set(cos(turn) * st.off * 0.55, st.lift + mid, -sin(turn) * st.off * 0.55); m.hold.rotation.set(st.flip, 0, -st.tilt);
    m.pot.position.y = -mid; m.pot.scale.setScalar(st.size); m.pot.rotation.y = turn + over * back - 10 * (clamp(p, SWAP[1], SWAP[2]) + clamp(p, SWAP[3], SWAP[4])) + st.walk;
    m.wheel.visible = st.wheel > 0; m.wheel.rotation.y = turn;
    m.chuck.visible = st.chuck > 0;
    m.tool.visible = m.ribbon.visible = st.tool < 23.5 && p > 3.5 && p < 4.3; if (m.tool.visible) {
      const at = clamp(J + 1.5, 0, N - 1), j = min(N - 2, Math.floor(at)), f = at - j, h = o => mix(D[j * 4 + o], D[j * 4 + 4 + o], f), base = clamp((UNDER + 6 - J) / 8), C = 0.6, u = [cos(C), 0, sin(C)];   // it works on the right, a little towards us
      const d = new THREE.Vector3(u[0] * mix(0.95, 0.62, base), mix(0.3, 0.72, base), u[2] * mix(0.95, 0.62, base) + 0.12).normalize(), z = new THREE.Vector3(-u[2], 0, u[0]), x = new THREE.Vector3().crossVectors(d, z).normalize(); z.crossVectors(x, d);
      const tip = new THREE.Vector3(u[0] * h(0) * st.size, st.lift + 2 * mid - h(1) * st.size, u[2] * h(0) * st.size).addScaledVector(d, st.tool - 0.12); m.tool.position.copy(tip); m.tool.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, d, z));
      // the ribbon: a flat strip in a coil, out of the loop, over the edge and down. It gets longer as the tool goes on
      const long = 0.6 + 12.5 * clamp((p - CUT[0]) / 0.22), q = m.ribbon.geometry.attributes.position, far = max(0, 5 - h(0)), axis = c => { const o = (5.6 + 1.6 * far) * (1 - Math.exp(-c / 4.4)), w = max(0, c - 1.6 - 1.3 * far), U = d.x * 0.3 + o * 0.22; return new THREE.Vector3(-u[2] * o + u[0] * U, 0.4 + 0.55 * c * Math.exp(-c / (2.2 + far)) - 0.06 * w * w, u[0] * o + u[2] * U); };
      const n = q.count / 2 - 1, a = new THREE.Vector3(), b = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(); for (let i = 0; i <= n; i++) {
        const c = long * i / n; a.copy(axis(c)); b.copy(axis(c + 0.05)).sub(a).normalize(); side.crossVectors(b, up.set(0, 1, 0)).normalize(); up.crossVectors(side, b);
        const g = c * 3.3 - turn * 2.6, R = (0.12 + 0.55 * smooth(clamp(c / 3))) * (1 + 0.16 * sin(c * 1.9)), w = 0.42 * min(1, 0.45 + c, (long - c) * 0.8 + 0.12); a.addScaledVector(side, R * cos(g)).addScaledVector(up, R * sin(g)).add(tip);
        q.setXYZ(i * 2, a.x - b.x * w, a.y - b.y * w, a.z - b.z * w); q.setXYZ(i * 2 + 1, a.x + b.x * w, a.y + b.y * w, a.z + b.z * w); }
      q.needsUpdate = true; m.ribbon.geometry.computeVertexNormals();
    }
    m.shelf.visible = st.shelf > 0; m.shelf.rotation.y = st.walk; m.shelf.position.set(SHELF * cos(st.walk), 0, -SHELF * sin(st.walk)); m.slip.value = keys(p, [[0.3, 0.5], [1, 0.8], [2, 1], [3.1, 1], [3.6, 0.35]]);
    m.clod.visible = p > 6.2; m.cones.forEach((q, i) => {   // glaze firing only. They soften one after another near the top of the fire and never straighten again
      q.visible = p > 6.2; const bend = keys(p, [[[6.66, 0], [6.86, 2.5 - LEAN]], [[6.78, 0], [6.98, 1.75 - LEAN]], [[6.9, 0], [7, 0.1]]][i]); if (q.userData.bend === bend) return; q.userData.bend = bend;
      const a = q.geometry.attributes.position, z = q.userData.rest; for (let o = 0; o < z.length; o += 3) { const y = z[o + 1], t = clamp((y - 0.7) / 4.9), f = bend * t, R = 4.9 / max(1e-4, bend), along = min(y, 0.7); a.array[o] = bend > 1e-3 && y > 0.7 ? -R * (1 - cos(f)) + z[o] * cos(f) : z[o]; a.array[o + 1] = bend > 1e-3 && y > 0.7 ? along + R * sin(f) + z[o] * sin(f) : y; } a.needsUpdate = true; q.geometry.computeVertexNormals();
    });
    m.tub.visible = st.tub > 0;
    if (m.tub.visible) {
      const L = st.tubTop - DIP, now = this.#time.value, wet = m.wetGlaze.color.fromArray(s.raw).multiplyScalar(0.72); m.wall.scale.y = m.tall.value = st.tubTop; m.bath.position.y = L; m.wire.position.y = st.tubTop * 0.91; m.raw.value.fromArray(s.raw);
      // where the pot, upside down, goes through the surface; once it is out, where the last glaze runs off its lowest point
      const cut = (st.lift + top * st.size - L) / st.size, lowX = -mouth * st.size * cos(st.tilt) + mid * sin(st.tilt), lowY = st.lift + mid - mouth * st.size * sin(st.tilt) - mid * cos(st.tilt); let R = 0;
      if (cut > 0 && cut < top && over > 0.95) for (let j = UNDER; j < UNDER + OUT; j++) if (D[j * 4 + 1] >= cut) { R = D[j * 4] * st.size; break; }
      m.src.value.set(R ? 0 : lowX, 0, R); m.stir.value = st.stir;
      const drop = lowY - L; m.stream.visible = st.pour > 0.01 && drop > 0.05; m.stream.position.set(lowX + 0.25, L, 0); m.stream.scale.set(st.pour, max(0.01, drop + 0.4), st.pour);
      m.drops.forEach((q, i) => { const t = (now * 0.9 + i * 0.27) % 1, f = t * t; q.visible = st.drip > 0.01 && drop > 1; q.position.set(lowX + 0.25, lowY - f * drop, 0); q.scale.set(1, 1 + t * 0.5, 1).multiplyScalar(st.drip * (0.7 + i * 0.1)); });
    }
    // fire: the daylight goes, everything in the kiln gives its own light
    const h = st.heat; const day = (1 - h) ** 2; this.#scene.environmentIntensity = mix(0.1, 1, day); m.key.intensity = 0.9 * day; m.fire.intensity = 0.35 * h; m.lamp.position.set(0, st.lift + mid * 0.5, 3); m.lamp.intensity = 170 * h * h; for (const q of m.cones) { q.material.emissive.setRGB(0.78, 0.13, 0.008); q.material.emissiveIntensity = h; }
    m.slab.emissive.setRGB(0.26, 0.018, 0.001); m.slab.emissiveIntensity = h; m.slab.color.set(0xc6b8a0).multiplyScalar(1 - 0.55 * h);
    // shadows: one on the floor under whatever stands there, one on top of it under the pot
    const prop = m.tub.visible ? [st.tub, 13] : m.wheel.visible && st.wheel > st.shelf ? [st.wheel, 9] : m.shelf.visible ? [st.shelf, 11] : null, foot = (over > 0.5 ? mouth : D[(UNDER) * 4]) * st.size, gap = st.lift - (prop ? 4 : 0);
    const put = (q, x, y, r, soft, a, long) => { q.position.set(x, y, 0); q.material.uniforms.uR.value = r; q.material.uniforms.uSoft.value = soft; q.material.uniforms.uA.value = a * (1 - h); q.material.uniforms.uLong.value = long; q.visible = a * (1 - h) > 0.003; };
    const on = prop && !m.tub.visible ? prop[0] ** 3 : 0, bare = 1 - clamp(st.lift / 4);
    put(m.beneath, 0, 0.01, prop ? prop[1] : foot, prop ? 0.7 : 0.4 + st.lift * 0.5, prop ? max(prop[0], bare) : bare, 1);
    put(m.under, 0, 4.03, foot, 0.25 + max(0, gap) * 0.6, on * clamp(1 - gap / 9) * 0.9, 0.25);
    return st;
  }

  // keep: nothing solid may stand left of this line (in halves of the canvas), there are words. In a close-up the edge of the pot stands on it
  #camera(st, aspect, [x, y, k, keep = -99]) {
    const v = this.#view || st, near = v.near || 0, dist = v.size0 / 2 / HALF, pitch = clamp(v.pitch + (this.#free() ? this.#dy : 0), -0.2, 1.4), c = this.#cam, z = k * min(1, aspect) * (keep < -9 ? 1 - 0.027 * (st.side || 0) : 1);   // and a little further back while the cones are in it
   
    c.position.set(0, v.look + dist * sin(pitch), near + dist * cos(pitch)); c.near = max(1, (near + dist) * 0.12); c.far = dist * 3 + 60; c.aspect = aspect; c.lookAt(0, v.look, near); c.updateProjectionMatrix(); c.updateMatrixWorld();
    if (keep < -9) x += z * (st.side || 0) * 2 / (v.size0 * aspect); else x = max(x, keep - z * this.#left(st, (-1 - y) / z, (1 - y) / z));
    c.projectionMatrix.premultiply(new THREE.Matrix4().set(z, 0, 0, x, 0, z, 0, y, 0, 0, 1, 0, 0, 0, 0, 1)); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  // How far left the pot and what it stands on reach in the picture, between two heights of it
  #left(st, low, high) {
    const D = this.#tex.image.data, m = this.#m, top = this.#u.uTop.value, e = new THREE.Matrix4().multiplyMatrices(this.#cam.projectionMatrix, this.#cam.matrixWorldInverse).elements, A = 24; let least = 9;
    const cut = (a, b) => { if (a[1] > b[1]) [a, b] = [b, a]; if (b[1] < low || a[1] > high) return; const at = y => mix(a[0], b[0], clamp((y - a[1]) / (b[1] - a[1] || 1))); least = min(least, at(low), at(high)); };
    const solid = (rings, cx = 0, cz = 0, half = 2, turned = null) => { let last = null; for (const [r, y0] of rings) { const now = []; for (let i = 0; i <= A; i++) { const f = i / A * half, X = cx - r * sin(f); let Z = cz + r * cos(f), y = y0; if (turned) [y, Z] = turned(y, Z); const w = max(0.5, e[3] * X + e[7] * y + e[11] * Z + e[15]); now.push([(e[0] * X + e[4] * y + e[8] * Z + e[12]) / w, (e[1] * X + e[5] * y + e[9] * Z + e[13]) / w]); if (i) cut(now[i - 1], now[i]); if (last) cut(last[i], now[i]); } last = now; } };
    const pot = [], mid = top * st.size / 2, c = cos(st.flip), n = sin(st.flip); for (let j = UNDER; j < UNDER + OUT; j += 6) pot.push([D[j * 4] * st.size + st.off * 0.55 + 0.1, D[j * 4 + 1] * st.size - mid]); solid(pot, 0, 0, PI, (y, z) => [st.lift + mid + y * c - z * n, y * n + z * c]);
    if (m.wheel.visible) solid([[12.6, 4], [12.6, 2.5]]); if (m.shelf.visible) { const R = mix(4, 13.7, st.board); solid([[R, 4], [R, 1.9], [R * 0.83, 0]], SHELF * st.board * cos(st.walk), -SHELF * st.board * sin(st.walk));
      if (m.clod.visible) { const pt = (X, y, Z) => { [X, Z] = [X * cos(st.walk) + Z * sin(st.walk), Z * cos(st.walk) - X * sin(st.walk)]; X = mix(-4, X, st.board); const w = e[3] * X + e[7] * y + e[11] * Z + e[15]; return [(e[0] * X + e[4] * y + e[8] * Z + e[12]) / w, (e[1] * X + e[5] * y + e[9] * Z + e[13]) / w]; }; cut(pt(-9.5, 4.3, 5), pt(-10.3, 9, 5)); cut(pt(-10.3, 9, 5), pt(-9.7, 10.4, 5)); if (this.#p > 6.7) cut(pt(-9.5, 4.3, 5), pt(-12.7, 9, 5)); } } if (m.tub.visible) solid([[15.3, st.tubTop], [14.8, st.tubTop * 0.86], [12, 0]]);
    return least;
  }
  draw(ease = 1) {
    const c = this.#c, w = c.clientWidth || c.width, h = c.clientHeight || c.height, d = c.clientWidth && c.clientHeight ? min(this.#dpr, Math.sqrt((this.#fast ? FAST : FINE) * 1e6 / w / h)) * ease : 1, W = Math.round(w * d), Q = Math.round(h * d);   // off the page it keeps its own size
    if (!W || !Q) return;
    if (c.width !== W || c.height !== Q) this.#r.setSize(W, Q, false);
    const st = this.#prepare(); this.#camera(st, W / Q, this.#place); this.#paint(st);
  }

  // ---------------------------------------------------------------- for the pages
  set(part) {
    const next = { ...this.#pot, ...part };
    if (!SHAPES[next.shape] || !GLAZES[next.glaze]) throw new RangeError('This pot cannot be made: ' + JSON.stringify(part));
    const same = next.shape === this.#pot.shape && next.glaze === this.#pot.glaze; this.#pot = next; if (same) return this;
    this.#to = spec(next);
    if (!this.#shown || this.#calm.matches) { this.#now = this.#to; this.#from = null; } else { this.#from = this.#now; this.#t0 = performance.now(); }
    this.#ask(); return this;
  }
  making(p) { p = clamp(+p || 0, 0, LAST); if (this.#calm.matches) p = Math.round(p); if (p !== this.#p) { this.#p = p; this.#moved = performance.now(); this.#grab = null; this.#ask(); } return this; }
  view(v) { this.#view = v && { size0: v.size, look: v.look, pitch: v.pitch }; this.#ask(); return this; }
  turn(on) { this.#turning = !!on; this.#ask(); return this; }
  drag(on) { this.#dragging = !!on; this.#c.style.cursor = on ? 'grab' : ''; return this; }
  place(...at) { if (at.some((v, i) => v !== this.#place[i])) { this.#place = at; this.#ask(); } return this; }
  async still(width, height, type = 'image/webp') {   // the pot as it stands now, in the middle of its own picture
    await this.ready; this.#now = this.#to; this.#from = null;   // never a pot halfway between two
    const r = this.#r, out = document.createElement('canvas'), w = this.#c.width, h = this.#c.height; out.width = width; out.height = height;
    r.setSize(width, height, false); const st = this.#prepare(); this.#camera(st, width / height, [0, 0, 1]); this.#paint(st); out.getContext('2d').drawImage(this.#c, 0, 0);
    r.setSize(w, h, false); this.draw();
    return new Promise((ok, no) => out.toBlob(b => (b ? ok(b) : no(new Error('No picture'))), type, 0.9));
  }
  dispose() {
    this.#dead = true; cancelAnimationFrame(this.#raf); this.#off.forEach(f => f());
    this.#scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.#tex?.dispose(); this.#m.grit?.dispose(); this.#m.env?.dispose(); this.#hot?.t.dispose(); this.#hot?.q.material.dispose(); this.#r?.dispose();
  }
}
