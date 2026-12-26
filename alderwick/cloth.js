// A suit at the scale of its threads. The API is in README.md. Units: one yarn spacing. Cloth lies in xy, z looks at you.
// Everything lies in one world and is a function of one number, so the same p gives the same picture, forwards and backwards.
import * as THREE from 'three';
import { LITE, Yarns, fibres, solid, needle, aim, spline, LIGHT, linear, clamp, mix, smooth, hash, wave, sin, cos, tan, abs, min, max, sqrt, hypot, floor, exp, PI, TAU, RAD, sign } from './yarn.js';
import { jacket, tailor } from './jacket.js';
import { board, cutter, SCALE, ORIGIN, INLAY } from './board.js';
import { CLOTHS, FIRST } from './data.mjs';
import { turn, rays, photograph, scan } from './room.js';

const mod = (a, b) => ((a % b) + b) % b;
// true where the warp (i, left to right) lies over the weft (j, away from you)
export const WEAVES = {
  twill: (i, j) => mod(i - j, 4) < 2,                                                                       // 2/2, right-hand
  herringbone: (i, j) => { const b = floor(i / 10), k = mod(i, 10); return mod(b % 2 ? 3 - k - j : k - j, 4) < 2; }, // the same twill, turned round every ten ends, cut clean at the turn
  plain: (i, j) => mod(i + j, 2) < 1,
  hopsack: (i, j) => mod(floor(i / 2) + floor(j / 2), 2) < 1,                                               // plain weave with the yarns in pairs
};
const AMP = 0.33;
const level = (u, over) => { const k = floor(u), a = over(k) ? 1 : -1, b = over(k + 1) ? 1 : -1; return a === b ? a : mix(a, b, smooth(0.02, 0.98, u - k)); };
const shade = (c, k) => c.map(x => x * k);

// a woven piece. cuts: (warp, i) -> [[from, to], ...]; map moves a point of the flat cloth to where it lies now
function sheet(c, { x0, x1, y0, y1, ppu = 3.4, map = (x, y, z) => [x, y, z], runs, refs, chalk, fuzz = 9000, pitch = 1, r = c.r, amp = AMP, kinds = [0, 0], opt = {} }) {
  const list = [];
  for (let i = floor(x0 / pitch); i <= x1 / pitch; i++) for (const [a, b] of runs?.(true, i) ?? [[y0, y1]]) list.push({ warp: true, i, a, b });
  for (let j = floor(y0 / pitch); j <= y1 / pitch; j++) for (const [a, b] of runs?.(false, j) ?? [[x0, x1]]) list.push({ warp: false, i: j, a, b });
  const longest = max(...list.map(s => s.b - s.a)), m = floor(longest / pitch * ppu) + 1, Y = new Yarns(list.length, m, { fuzz, seed: 5, ...opt });
  list.forEach((s, n) => {
    const cyc = s.warp ? c.warp : c.weft; Y.look(n, shade(linear(cyc[mod(s.i, cyc.length)]), 0.9 + 0.2 * hash(s.i, s.warp ? 1 : 2)), kinds[s.warp ? 0 : 1], s.warp ? refs?.(s.i) ?? [0, 0, 1] : [0, 1, 0], s.warp ? 0.84 : 1.16);
  });
  Y.relay = box => { // box [x0, x1, y0, y1]: only the cloth in it has moved
    list.forEach((s, n) => {
      const seed = hash(s.i, s.warp ? 3 : 4) * 50; let k0, k1; if (box) { const c = s.i * pitch, o = s.warp ? 0 : 2; if (c < box[o] || c > box[o + 1]) return; k0 = floor((box[2 - o] - s.a) / (s.b - s.a) * (m - 1)); k1 = floor((box[3 - o] - s.a) / (s.b - s.a) * (m - 1)) + 1; if (k1 < 0 || k0 > m - 1) return; }
      const at = (k, u) => {
        const v = mix(s.a, s.b, u), g = v / pitch, side = s.warp ? level(g, j => c.over(s.i, j)) : -level(g, i => c.over(i, s.i));
        const w = wave(g * 0.33, seed) * 0.06 * pitch, z = side * amp * pitch, mid = s.i * pitch + w, x = s.warp ? mid : v, y = s.warp ? v : mid;
        const p = map(x, y, z, s), rad = r * pitch * (s.warp ? 1 : 0.92) * (1 + 0.07 * wave(g * 0.8, seed + 7)); p[3] = k === 0 || k === m - 1 ? rad * 0.35 : rad; p[4] = side * amp; p[5] = chalk ? chalk(x, y) : 0; return p;
      };
      if (Y.combed) Y.touch(n, at, k0 ?? 0, k1 ?? m); else Y.lay(n, at, c.twist ?? -1.75, seed); // the twist is set once, when the cloth is made: else it would remember which way the visitor came
    });
    if (!Y.combed) { Y.comb(); Y.combed = true; }
  };
  Y.relay(); return Y;
}
const under = (c, z, x0, x1, y0, y1) => { const m = solid(new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), { kind: 2, colour: shade(linear(c.warp[0]), 0.25) }); m.position.z = z; return m; };
const put = (scene, ...things) => things.forEach(o => scene.add(o.group ?? o));
// Where each part of the work lies in the one world the camera travels through. Cloth meets cloth on whole repeats of the weave (20), so the pattern runs on.
//   1 wool, 2 yarn (it runs on into) 3 the loom, down the cloth to 9 the cutting board, where 4 the shears go; beside the board stands 7 the coat on its dummy. 5 the pad stitching and 6 the buttonhole are only thread and needle: the cloth they lie on is the coat's own
export const AT = [null, [-180, 4, 0], [-85, 4, 0], [0, 0, 0], [0, -60, 0.2], [1480, 1367, -14], [1480, 1367, -14], [1480, 1367, -14], null, [0, -60, 0]];
// the room each set takes up, with some to spare: once this is out of the picture the set need not be drawn
const DYE = -122; // where along the way from set 1 to set 2 the raw wool has taken the dye
const ROOM = [null, [[-62, -14, -10], [84, 14, 10]], [[-68, -8, -7], [36, 8, 7]], [[-60, -38, -13], [90, 31, 13]]];
const inRoom = (n, cam) => { const o = new THREE.Vector3(...AT[n]), [a, b] = ROOM[n].map(v => new THREE.Vector3(...v).add(o)); return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).intersectsBox(new THREE.Box3(a, b)); };
const NEAR = { 1: 2, 6: 5, 8: 6 }; // the chapters whose named parts lie in a close-up, and in which set
// What must be there before the film may run as far as the last number: sets to build, then places in the film to compile and to draw once, very small
const STAGES = [[[7, 6], [0, 0.3], 0.32], [[1], [0.5], 0.64], [[2], [0.8], 1], [[3, 9], [1.3, 1.6, 1.9], 2], [[], [2.5], 3], [[4], [3.5], 4], [[], [4.6], 5], [[5], [5.7], 6], [[], [6.6], 7], [[], [7.8], 8], [[], [8.5], 9]];
const idle = () => new Promise(ok => (window.requestIdleCallback ?? setTimeout)(ok, { timeout: 200 }));
const HANG = [-185, 3, 48]; // for the first picture the finished buttonhole hangs here, above the wool
const lerpPose = (a, b, t) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((x, i) => mix(x, b[k][i], t)) : mix(a[k], b[k], t); return o; };

// ---------------------------------------------------------------- 1 wool: loose fibres, a comb, a sliver
function combing() {
  const scene = new THREE.Scene(), count = 3450, f = fibres(count, {}), dir = new THREE.Object3D();
  const pins = solid(new THREE.CylinderGeometry(0.2, 0.05, 11, 14).rotateX(PI / 2).rotateX(PI), { count: 57 }), pts = [];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 19; k++) pts.push([r * 2.1, (k - 9) * 1.05 + (r % 2) * 0.52]);
  const bar = solid(new THREE.BoxGeometry(6.6, 23, 1.5), { colour: [0.5, 0.51, 0.52] }); put(scene, f.mesh, pins, bar);
  return { scene, S: 34, glow(k) { f.own.uGlow.value = k; }, dye(c) { f.own.uDye.value = DYE; f.own.uDyed.value.set(...shade(linear(c.weft[0]), 0.8)); }, update(t) {
    const x = mix(-31, 44, smooth(0, 1, t) * 0.6 + t * 0.4) + 60 * smooth(0.76, 1, t), down = 40 * smooth(0.84, 1, t); f.own.uX.value = x; // once through, it goes on out of the picture
    pts.forEach(([a, b], i) => { dir.position.set(x + a, b, -1.3 - down); dir.updateMatrix(); pins.setMatrixAt(i, dir.matrix); }); pins.instanceMatrix.needsUpdate = true; bar.position.set(x + 2.1, 0, -7.4 - down); bar.visible = pins.visible = t < 1;
  }, pose: t => lerpPose({ at: [-2, 0.5, 0], yaw: -24, tilt: 48, size: 25, focus: [-4, -3, 1.6], ap: 0.13, light: [-0.86, 0.34, 0.27], ex: 0.8 }, { at: [1, 0, 0], yaw: -30, tilt: 40, size: 19, focus: [1, -2, 1.6], ap: 0.15, light: [-0.78, 0.4, 0.4], ex: 0.9 }, t) };
}

// ---------------------------------------------------------------- 2 yarn: two singles are drawn thin, twisted to the right, then wound round each other to the left
const SPUN = { x1: 30, join: -9, turn: 0.8 }; // where the finished yarn leaves this set, and how it is twisted there
function spinning(c) {
  const scene = new THREE.Scene(), m = 640, Y = new Yarns(2, m, { plies: 1, sides: 22, fuzz: 11500, stray: 0.22, loft: 0.5, fr: 0.032, long: 9, sing: 0, fine: 5, segs: 32, shadowFuzz: true, seed: 8 });
  [0, 1].forEach(k => Y.look(k, shade(linear(c.weft[0]), k ? 0.8 : 0.68), 0, [0, 0, 1])); Y.len.fill(96); Y.comb(); put(scene, Y);
  Y.own.uDye.value = DYE; const X0 = -66, X1 = SPUN.x1, R = 1.16, K = SPUN.turn;
  const update = t => {
    const join = mix(36, SPUN.join, smooth(0.05, 1, t)), tw = mix(0.0, 1.25, smooth(0.02, 0.75, t));
    for (const k of [0, 1]) {
      const pts = []; let ph = 0, px = X1;                                               // twist runs in from the right, where the spindle is
      Y.lay(k, (n, u) => {
        const x = mix(X0, X1, u), a = join - x, q = max(0, a) * 0.085, soft = sqrt(q * q + 0.02) - 0.14, an = (x > join ? -(x - join) * K : 0) + k * PI, open = R + min(2.5, soft * 4.2 * (a > 0 ? smooth(0, 5, a) * 0.55 + 0.45 : 0));
        const thick = mix(2.6, 1.24, clamp(smooth(join - 24, join - 3, x) * 0.75 + smooth(0, 0.6, t) * 0.32)); // drawn out: thinner and thinner towards the twist
        return [x, cos(an) * open, sin(an) * R * (a > 0 ? 1 - smooth(0, 9, a) : 1), thick * (1 + 0.06 * wave(x * 0.6, k * 3 + 1)) * (0.05 + 0.95 * smooth(0, 26, x - X0 - k * 3)), 0.6];
      });
      const D = Y.data, o = k * 3 * m * 4;                                                // the twist of a single is tight where it is thin, open where it is still sliver
      for (let n = 0; n < m; n++) { const r = D[o + m * 4 + n * 4]; ph += tw * smooth(X0 + 14, X0 + 44, D[o + n * 4]) * min(1.25, 1.35 / r) * (X1 - X0) / m; D[o + n * 4 + 3] = ph; }
    }
  };
  return { scene, S: 34, update, marks: () => [['single', [0.88, 1.03, 0.6]], ['fold', [6.83, 1.72, 0]]], pose: t => lerpPose({ at: [-2, 0, 0], yaw: 8, tilt: 36, size: 24, focus: [0, 0, 1.5], ap: 0.12 }, { at: [2, 0, 0], yaw: -14, tilt: 30, size: 19, focus: [2, -0.6, 1.8], ap: 0.13 }, smooth(0, 1, t)) };
}

// ---------------------------------------------------------------- 3 weave: one pick at a time
function weaving(c) {
  const scene = new THREE.Scene(), W = LITE ? 19 : 26, Y0 = -33.5, Y1 = 27, WOVEN = 10, MORE = 14, PRE = 18, picks = WOVEN + MORE, first = -16, nw = W * 2 + 1, m = 216, set_ = [];
  const warp = new Yarns(nw, m, { fuzz: 6500, seed: 4 }), weft = new Yarns(picks + PRE, 150, { fuzz: 6300, seed: 6 });
  for (let i = 0; i < nw; i++) warp.look(i, shade(linear(c.warp[mod(i - W, c.warp.length)]), 0.9 + 0.2 * hash(i, 1)), 0, [0, 0, 1], 0.84);
  for (let j = 0; j < picks + PRE; j++) weft.look(j, shade(linear(c.weft[mod(j + first - PRE, c.weft.length)]), 0.9 + 0.2 * hash(j, 2)), 0, [0, 1, 0], 1.16);
  const reed = solid(new THREE.BoxGeometry(0.16, 1.5, 22), { count: 40, colour: [0.55, 0.56, 0.57] }), o = new THREE.Object3D();
  // the rapier of the loom: a thin steel arm that comes in from the right, takes the end of the yarn at the left and draws it through the shed
  const arm = new THREE.Shape(); arm.moveTo(0, 0.3); arm.quadraticCurveTo(1.6, 1, 4.4, 1); arm.lineTo(70, 1); arm.lineTo(70, -1); arm.lineTo(4.4, -1); arm.quadraticCurveTo(1.6, -1, 0.2, -0.75); arm.lineTo(2.6, -0.3); arm.lineTo(2.6, 0); arm.closePath();
  const rapier = solid(new THREE.ExtrudeGeometry(arm, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.16, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -0.25), { colour: [0.72, 0.73, 0.74] }); put(scene, warp, weft, reed, rapier);
  // the yarn that was just spun is the yarn that crosses here. It comes in from the left and gets finer on the way: seen from the camera's path the two scales are one
  const feed = new Yarns(1, 260, { fuzz: 2600, seed: 9, long: 7, sides: 14 }), F0 = AT[2][0] + SPUN.x1, FY = AT[2][1]; put(scene, feed); feed.look(0, shade(linear(c.weft[0]), 0.8), 0, [0, 0, 1]);
  const lead = y => {
    let s = 0, ph = -(SPUN.x1 - SPUN.join) * SPUN.turn - PI / 2, px = 0, py = 0;
    feed.lay(0, (k, u) => [mix(F0, -W - 3.9, u), mix(FY, y, smooth(0.1, 0.95, u)), 0, mix(2.42, c.r * 0.92, smooth(0, 0.8, u)), 0.6]);
    const D = feed.data; for (let k = 0; k < 260; k++) { const x = D[k * 4], y1 = D[k * 4 + 1]; if (k) s = hypot(x - px, y1 - py); px = x; py = y1; ph -= s * mix(SPUN.turn, 1.75, k / 260); D[k * 4 + 3] = ph; }
    if (!feed.combed) { feed.len.fill(45); feed.comb(); feed.combed = true; }
  };
  const HOLD = 0.44, TIP = f => mix(-W - 4, W + 6, f), row = j => first + j - PRE, over = (i, j) => c.over(i - W, row(j));
  const update = t => {
    const done = WOVEN + t * (MORE - 1 + HOLD), j0 = floor(done), f = done - j0, cur = PRE + j0, fell = row(cur - 1); // it rests with the last yarn half way through
    const open = smooth(0, 0.14, f) * (1 - smooth(0.7, 0.96, f)), beat = smooth(0.66, 0.9, f), back = fell + 15, lane = fell + 7.5, fly = smooth(0.2, 0.62, f);
    for (let i = 0; i < nw; i++) {
      const s = over(i, cur) ? 1 : -1, seed = hash(i, 3) * 50, last = over(i, cur - 1) ? 1 : -1;
      warp.lay(i, (k, u) => {
        const y = mix(Y0, Y1, u), x = i - W + wave(y * 0.33, seed) * 0.06 * (y < fell ? 1 : 0.3); let z, h;
        if (y <= fell) { h = level(y - row(0), j => over(i, j)) * AMP; z = h; }
        else { const d = y - fell, a = last * AMP * (1 - smooth(0, 1, d)); z = a + s * open * 5.2 * smooth(0, 15, d) + (s * AMP) * smooth(0, 1, d) * beat * (1 - smooth(1, 3, d)); h = 0.4; }
        return [x, y, z, c.r * (1 + 0.07 * wave(y * 0.8, seed + 7)) * (y > fell ? 0.94 : 1), h];
      }, -1.75, seed);
    }
    lead(mix(mix(row(cur - 1), lane, smooth(0, 0.16, f)), row(cur), beat));
    for (let j = 0; j < picks + PRE; j++) {
      const n = j - cur, seed = hash(j, 4) * 50; if (n < 0 && set_[j]) continue; set_[j] = n < 0; // a pick that is beaten up lies still
      if (n > 0 || (n === 0 && fly <= 0)) { weft.hide(j); continue; }
      const set = n < 0 ? 1 : beat, y = mix(lane, row(j), set), tip = n < 0 ? W + 6 : TIP(fly);
      weft.lay(j, (k, u) => {
        const x = mix(-W - 4, tip, u), h = -level(x + W, i => over(clamp(i, 0, nw - 1), j)) * AMP, loose = n < 0 ? 0 : (1 - set) * 0.5 * sin((x - tip) * 0.16) * smooth(-W - 4, -W + 4, x);
        return [x, y + wave(x * 0.33, seed) * 0.06 + loose, h * set, c.r * 0.92 * (1 + 0.07 * wave(x * 0.8, seed + 7)) * (n === 0 && u > 0.985 ? 0.4 : 1), n < 0 ? h : mix(0.5, h, set)];
      }, -1.75, seed);
    }
    if (!warp.combed) { warp.len.fill(62); warp.comb(); warp.combed = true; } if (first >= 0 || !weft.combed) { weft.len.fill(W * 2 + 10); weft.comb(); weft.combed = true; }
    rapier.position.set(f < 0.2 ? mix(W + 9, TIP(0), smooth(0.03, 0.2, f)) : TIP(fly) + 6 * smooth(0.6, 0.7, f), lane, 0);
    const ry = mix(back, row(cur) + 1.1, smooth(0.64, 0.86, f)) + (f > 0.86 ? smooth(0.86, 1, f) * 14 : 0);
    for (let i = 0; i < 40; i++) { o.position.set((i - 20) * 2 + 0.5, ry, 0); o.updateMatrix(); reed.setMatrixAt(i, o.matrix); } reed.instanceMatrix.needsUpdate = true;
  };
  return { scene, S: 33, light: [-0.5, -0.42, 0.72], update, keep(a, b) { warp.own.uKeep.value.set(1, a, b); weft.own.uKeep.value.set(1, a, b); }, pose: t => lerpPose({ at: [0, -3, 0], yaw: -12, tilt: 52, size: 27, focus: [0, -4, 0.4], ap: 0.1, ex: 1.2 }, { at: [1, 11, 0], yaw: -24, tilt: 47, size: 28, focus: [1, 11, 0.4], ap: 0.1, ex: 1.2 }, smooth(0, 1, t)) };
}

// ---------------------------------------------------------------- 4 the shears. The cloth, its chalk and the cut are the board's own
export const LINE = 5.6, CUT = LINE - INLAY * SCALE; // the chalk line, and the cut outside it
const BOW = [-66, 21, 43]; // the two rings for the hand: how far behind the screw, and how high the lower and the upper one stand
// a bar forged along a curve, r thick at t: flat above and below, with well rounded edges
function forged(way, n, r, closed = false) {
  const M = 24, E = 2.7, g = new THREE.TubeGeometry(way, n, 1, M, closed), P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(), pw = (x, e) => sign(x) * abs(x) ** e;
  for (let i = 0; i <= n; i++) { const t = i / n, c = way.getPointAt(t % 1 || (closed ? 0 : t)), a = r(t), b = a * 0.8; for (let j = 0; j <= M; j++) { const k = i * (M + 1) + j; v.fromBufferAttribute(N, k); const h = hypot(v.x, v.z) || 1e-6, u = pw(h, 2 / E) * a / h, m = pw(h, 2 - 2 / E) / a / h;
    P.setXYZ(k, c.x + v.x * u, c.y + pw(v.y, 2 / E) * b, c.z + v.z * u); v.set(v.x * m, pw(v.y, 2 - 2 / E) / b, v.z * m).normalize(); N.setXYZ(k, v.x, v.y, v.z); } }
  return g;
}
function blade(L, H, up, bed) {                            // the edge runs along x at z = 0 from the screw to the point, the back is a gentle curve. As in life the blades cross at the screw: the upper one ends in the lower ring
  const g_ = new THREE.Group(), hi = BOW[up ? 1 : 2], s = new THREE.Shape(); s.moveTo(-6, 0); s.lineTo(L, 0.25); s.quadraticCurveTo(L * 0.6, H * 0.85, 0, H); if (up) { s.bezierCurveTo(-7, H * 1.02, -9, 6.2, -14, 6); s.lineTo(-20, 6.4); s.lineTo(-20, 3); s.quadraticCurveTo(-11, 2.2, -6, 0); } else { s.quadraticCurveTo(-7, H, -13, 0.2); s.lineTo(-17, -2); s.lineTo(-15.6, -4); s.quadraticCurveTo(-11, -1.2, -6, 0); } s.closePath(); // each narrows to a tang, and the tang goes into the handle
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelOffset: -0.3, bevelSegments: 2, curveSegments: 24 }); g.rotateX(PI / 2); if (!up) g.scale(1, 1, -1); g_.add(solid(g, { kind: 3, bed }));
  const enamel = { kind: 5, colour: [0.012, 0.012, 0.014], bed }, [bx] = BOW, arm = new THREE.CatmullRomCurve3((up ? [[-13, 0, 4.2], [-22, 0, 5.2], [-36, 0, 10], [bx + 15.5, 0, hi - 2]] : [[-12, 0.4, 0.6], [-20, 1.3, 7], [-34, 0.8, 23], [bx + 15.5, 0, hi - 2]]).map(p => new THREE.Vector3(...p))), cap = arm.getPoint(0), ring = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => new THREE.Vector3(bx + 16 * cos(i / 24 * TAU), 0, hi + 8.6 * sin(i / 24 * TAU) + 1.6 * cos(i / 24 * TAU))), true);
  g_.add(solid(forged(arm, 40, t => 2.05 - 0.3 * sin(t * PI)), enamel), solid(new THREE.SphereGeometry(2, 28, 20).scale(1.15, 0.8, 1).translate(cap.x, cap.y, cap.z), enamel), solid(forged(ring, 96, t => 2.1 + 0.35 * cos(t * TAU), true), enamel)); return g_;
}
function cutting(c) {
  const bed = linear(c.warp[0]).map((x, i) => (x + linear(c.weft[0])[i]) / 2), scene = new THREE.Scene(), top = blade(46, 8.5, true, bed), low = blade(45, 2.4, false, bed), shears = new THREE.Group();
  const screw = solid(new THREE.CylinderGeometry(1.7, 1.9, 0.7, 40), { kind: 4, bed }), slot = solid(new THREE.BoxGeometry(3, 0.1, 0.36), { kind: 1, colour: [0.02, 0.02, 0.022] }); screw.position.set(-3, -1.2, 4.6); slot.position.set(-3, -1.56, 4.6); slot.rotation.y = 0.5; top.add(screw, slot); shears.add(top, low); put(scene, shears);
  // where the screw is. They come in from the left with the points first, go along the hem, and leave by the right with the rings last. t -1 to 0: on their way, 0 to 1: through the picture, 1 to 2: gone. Never in the picture when they are taken away
  const at = t => (t < 0 ? -112 - 420 * t * t : t > 1 ? 172 + 200 * (t - 1) + 700 * (t - 1) ** 2 : mix(-112, 172, t * 0.72 + smooth(0, 1, t) * 0.28));
  return { scene, S: 33, at, update(t) {
    const x = at(t), a = mix(3, 9, 0.5 + 0.5 * cos(clamp(t) * TAU * 3.5)) * RAD; shears.position.set(x, CUT, 0); top.position.set(0, -0.32, 0.35); top.rotation.y = -a; low.position.set(0, 0.32, -1.7); low.rotation.y = a * 0.12;
  }, pose: t => lerpPose({ at: [-2, 3.5, 0], yaw: 14, tilt: 38, size: 56, focus: [-2, 3, 0], ap: 0.03, ex: 1.15, light: [-0.68, 0.36, 0.6] }, { at: [1, 2.5, 0], yaw: 18, tilt: 36, size: 58, focus: [1, 2, 0], ap: 0.03, ex: 1.15, light: [-0.68, 0.36, 0.6] }, smooth(0, 1, t)) };
}

// ---------------------------------------------------------------- the hand: one thread, from the last stitch to the eye of the needle
const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), m3 = (a, b, k) => a.map((x, i) => mix(x, b[i], k)), unit = a => { const l = hypot(...a); return a.map(x => x / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], far_ = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), bez = ([a, b, c, d], t) => m3(m3(m3(a, b, t), m3(b, c, t), t), m3(m3(b, c, t), m3(c, d, t), t), t);
// thread of length L between two places lies in a bow to one side; as long as the way itself, it is straight
const bow_ = (a, b, L, side, up) => { const c = far_(a, b), w = 0.45 * sqrt(max(0, L * L - c * c)), wide = 0.24 * w * smooth(0.4, 1.6, w / (c + 0.1)) / (c + 0.1); return [0.12, 0.3, 0.5, 0.7, 0.88].map(u => add(add(m3(a, b, u - wide * sin(u * TAU)), side, w * 4 * u * (1 - u)), up, (0.1 + 0.09 * min(w, 12)) * sin(u * PI))); };
const THROUGH = 0.5, TIGHT = 0.74; // of one bite: here the eye is out again, and here the thread is drawn tight, and the stitch lies as it will stay
// One bite of the needle. It goes in at b, comes up at a, is drawn on until the thread is tight, and turns to the next pose. go: from b to a; reach: how much thread is left then
const poised = (len, b, go, up) => { const dir = unit(add(go, up, -0.16)); return { eye: add(add(add(b, go, -3.2), up, 1.3), dir, -len), dir }; };
function bite(len, f, { b, a, go, up, out, reach }, next) {
  const at = (tip, d) => { const dir = unit(d); return { eye: add(tip, dir, -len), dir }; }, p = poised(len, b, go, up), flat = add(go, up, 0.01), low = smooth(0, 0.12, f), thru = add(add(a, go, 7), up, 0.35), free = add(add(a, go, 20), up, 0.5);
  if (f < 0.36) return at(m3(add(p.eye, p.dir, len), m3(add(b, up, 0.25), thru, smooth(0.08, 0.36, f)), low), m3(p.dir, flat, low));
  if (f < 0.56) return at(m3(thru, free, smooth(0.36, 0.56, f)), flat);
  const w = smooth(0.56, TIGHT, f), h = smooth(TIGHT, 1, f), e0 = add(free, unit(flat), -len), e1 = add(a, out, reach), d1 = unit(add(out, go, 0.12));
  if (f < TIGHT) return { eye: m3(e0, e1, w), dir: unit(m3(flat, d1, w)) };
  return { eye: add(m3(e1, next.eye, h), up, 5 * sin(h * PI)), dir: unit(m3(d1, next.dir, h)) };
}
// The needle and its thread. Thread that is sewn in never moves with the needle: from its last hole it runs on to the eye, whatever the needle does
function hand(silk, r) {
  const Y = new Yarns(2, 320, { plies: 3, sides: 9, fine: 13, sing: 0.5, fuzz: 360, stray: 0.4, loft: 0.35, fr: 0.01, long: 1.6 }), N = needle(17, 0.3), group = new THREE.Group(), len = N.userData.eye, TWIST = -2.8; for (const i of [0, 1]) Y.look(i, silk, 1, [0.1, 0.3, 0.95]); group.add(Y.group, N);
  const lay = (i, at, s0, s1, zero = 0) => Y.lay(i, (k, u) => [...at(mix(s0, s1, u)), k === 0 || k === Y.m - 1 ? r * 0.3 : r, 0.6], TWIST, TWIST * (s0 - zero));
  return { group, N, len,
    // P: the way of the thread up to the eye. trail: only so much of it is there, behind the eye. zero: the twist is counted from this point of P, so that it does not turn while the thread is drawn. cut: how much is gone from the beginning. stub: what stays in the cloth then. under: [b, go, gap, i, up, set, j], between the two holes the needle is below the cloth, and the thread from point i of P to point j (or to its end). rest: [point, up], loose thread sinks to the cloth there
    show({ eye, dir }, P, { zero = 0, trail = 0, cut = 0, stub = null, under = null, rest = null, tuck = 0 } = {}) {
      aim(N, add(eye, dir, len), dir); const side = unit([-dir[1], dir[0], 0]), end = [add(add(eye, dir, -1.4), [0, 0, 0.12]), add(eye, [0, 0, 0.1]), add(add(eye, dir, -1.5), side, 0.9 - 0.7 * tuck), add(add(eye, dir, -6), side, 2.2 - 1.9 * tuck)]; end[3][2] -= 0.1;
      const all = [...P, ...end], n = 12, R = spline(all, (all.length - 1) * n + 1), D = [0]; for (let k = 1; k < R.length; k++) D.push(D[k - 1] + far_(R[k], R[k - 1])); const sEye = D[P.length * n], total = D.at(-1), s0 = min(max(cut, trail ? sEye - trail : 0), sEye - 1), sb = under ? D[under[3] * n] : 1e9, sa = under?.[6] ? D[under[6] * n] : 1e9;
      let i = 1; const raw = s => { if (D[i - 1] > s) i = 1; while (i < D.length - 1 && D[i] < s) i++; return m3(R[i - 1], R[i], clamp((s - D[i - 1]) / (D[i] - D[i - 1] || 1))); };
      const at = s => { let p = raw(s); if (rest && s < sEye) { const h = dot(add(p, rest[0], -1), rest[1]); if (h > 0.35) p = add(p, rest[1], max(0.35, h * exp((s - sEye) / 9)) - h); } if (under && s > sb && s < sa) { const w = dot(add(p, under[0], -1), under[1]), g = min(w, under[2] - w); if (g > 0) p = add(p, rest?.[1] ?? under[4], -1.1 * min(1, g * 3)); } return p; };
      lay(0, at, s0, total, D[min(zero, all.length - 1) * n]);
      if (stub) { const Q = spline(stub.P, 40), a = stub.k; lay(1, s => { const u = s / 3.2 * 39, j = min(38, floor(u)); return m3(raw(s), m3(Q[j], Q[j + 1], u - j), a); }, 0, 3.2); } else Y.hide(1);
      Y.comb(); const y = under ? [under[0][1], add(under[0], under[1], under[2])[1]].sort((p, q) => p - q) : null; for (const o of N.children) o.material.uniforms.uUnder.value.set(...(y ? [y[0] + under[5], y[1] + under[5]] : [1e6, 1e6]));
    },
    bare() { for (const o of N.children) o.material.uniforms.uUnder.value.set(1e6, 1e6); }, // the needle is out of the cloth, only its thread is still in
    // on the way in. g 0 to 1: the needle comes from outside, point first; way: four points for the eye. Then P for the thread behind it
    ride(way, g) { const u = 1 - (1 - g) ** 2.2, w = 0.01, eye = bez(way, u), dir = unit(add(bez(way, min(1, u + w)), bez(way, min(1, u + w) - 2 * w), -1)); return { eye, dir, P: Array.from({ length: 25 }, (_, k) => bez(way, u * k / 25)) }; },
    // on the way out: slowly up from the cloth, then away in a bow, the hand turning the point to where it goes
    off(way, g, dir) { const u = g ** 1.9, w = 0.01, eye = bez(way, u); return { eye, dir: unit(m3(dir, unit(add(bez(way, u + w), bez(way, u), -1)), smooth(0, 0.55, g))) }; } };
}

// ---------------------------------------------------------------- 5 the canvas is pad stitched to the lapel. The stitches are drawn on the canvas (PADS in jacket.js); here the hand makes the next few
const PAD = { row: 4, from: -8, count: 4 }; // the row in work, its first stitch here, and how many of them the film shows
function padding(c, coat) {
  const scene = new THREE.Scene(), H = hand(linear(c.silk), 0.3), N = H.N, cm = n => (n + 0.5 - 0.5 * mod(PAD.row, 2)) * 0.95, din = (PAD.row + 0.5) * 0.75, LONG = 19; put(scene, H);
  const pin = (l, d, h = 0) => { const [p, n] = coat.pin(l, d); return add(p, n, h); }, A = [], B = []; for (let n = -1; n <= PAD.count + 2; n++) { const l = cm(PAD.from + n); A[n + 1] = [pin(l - 0.318, din + 0.088, 0.16), pin(l - 0.318, din + 0.088, -0.5)]; B[n + 1] = pin(l + 0.318, din - 0.088, 0.16); }
  const up = coat.pin(cm(PAD.from + 2), din)[1], centre = t => m3(A[1][0], A[PAD.count + 1][0], t), row = pin(cm(PAD.from + 1) + 0.3, din + 0.3), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; let was = '';
  // T below 0: the needle comes in and takes its first bite where the row stopped; 0 to 1: the stitches of this chapter; above 1: one more, and away. -> [stitch, how far it is, on the way in or out]
  const IN = 0.52, OUT = 0.4, when = T => { if (T < 0) return T < IN - 1 ? [-1, 0, (T + 1) / IN] : [-1, (T + 1 - IN) / (1 - IN), 1]; if (T > 1) return T < 1 + OUT ? [PAD.count, (T - 1) / OUT * TIGHT, 0] : [PAD.count, TIGHT, (T - 1 - OUT) / (1 - OUT)]; const at = T * PAD.count, k = min(PAD.count - 1, floor(at)); return [k, at - k, 0]; };
  const update = T => {
    const key = T.toFixed(4); if (key === was) return; was = key;
    const [k, f, g] = when(T), a = A[k + 1], b = B[k + 1], a1 = A[k + 2], b1 = B[k + 2], go = unit(add(a1[0], b, -1)), gap = far_(a1[0], b), side = unit(cross(go, up)), sag = unit(add(side, go, -0.8)), flat = far_(a[0], b), reach = (LONG - gap - flat) / 1.02, out = unit(add(add(side, go, -0.5), up, 0.16));
    const go1 = k > PAD.count - 0.5 ? go : unit(add(A[k + 3][0], b1, -1)), next = poised(H.len, b1, go1, up), hole = (i, j) => [b, go, gap, i, up, AT[5][1], j], q = { b, a: a1[0], go, up, out, reach }, start = [a1[1], a1[0]];
    if (T > 1 && f === TIGHT) {                         // tight: the needle goes on out of the picture and the thread with it; once it has gone, the thread is cut and its end follows
      const e = add(a1[0], out, reach), d = unit(add(out, go, 0.12)), to = (s, y, z) => add(add(add(e, side, s), go, y), up, z), pose = H.off([e, add(e, d, 18), to(60, -34, 14), to(300, -40, 34)], g, d), c = far_(a1[0], pose.eye), w = smooth(0, 0.3, g);
      H.show(pose, [...start, ...bow_(a1[0], pose.eye, c * (1.02 + 0.012 * w), unit(m3(side, sag, w)), up)], { zero: 1, cut: g > 0.5 ? 3.2 + c * 1.02 * ((g - 0.5) / 0.46) ** 1.5 : 0, stub: g > 0.5 ? { P: [a1[1], a1[0], add(add(a1[0], go, 0.9), up, 0.12), add(add(add(a1[0], go, 1.7), side, 0.35), up, 0.1), add(add(add(a1[0], go, 2.4), side, 1), up, 0.05)], k: smooth(0.5, 0.66, g) } : null }); return;
    }
    if (k < 0 && g < 1) { const p = poised(H.len, b, go, up), e = p.eye, to = (s, y, z) => add(add(add(e, side, s), go, y), up, z), r = H.ride([to(250, -120, 40), to(70, -75, 26), add(e, p.dir, -26), e], g); H.show({ eye: r.eye, dir: g > 0.9 ? unit(m3(r.dir, p.dir, smooth(0.9, 1, g))) : r.dir }, r.P, { trail: 26, zero: 99, rest: [b, up] }); return; }
    const pose = bite(H.len, f, q, next), { eye } = pose, w = f < THROUGH ? dot(add(eye, b, -1), go) : 1e3, tuck = smooth(0.2, 0.36, f) * (1 - smooth(TIGHT, 0.9, f));
    if (f >= TIGHT) { H.show(pose, [...start, ...bow_(a1[0], eye, mix(max(LONG - gap - flat, far_(a1[0], eye)), LONG, smooth(TIGHT, 1, f)), side, up)], { zero: 1, tuck }); return; }
    const lead = k < 0 ? H.ride([[250, -120, 40], [70, -75, 26]].map(([s, y, z]) => add(add(add(poised(H.len, b, go, up).eye, side, s), go, y), up, z)).concat([add(poised(H.len, b, go, up).eye, poised(H.len, b, go, up).dir, -26), poised(H.len, b, go, up).eye]), 1).P : [a[1], a[0]], from = a[0], c = far_(a1[0], eye), o = { zero: k < 0 ? 99 : 1, tuck, trail: k < 0 ? mix(26, reach + gap, smooth(0.3, 0.72, f)) : 0, rest: k < 0 ? [b, up] : null };
    if (w < 0) H.show(pose, k < 0 ? lead : [...lead, ...bow_(from, eye, LONG, side, up)], f > 0.06 ? { ...o, under: hole(99) } : o);
    else { const past = w > gap, left = past ? max(flat, LONG - gap - c * 1.02) : LONG - w, P = k < 0 ? [...lead, b] : [...lead, ...bow_(from, b, left, side, up), b], i = P.length - 1; H.show(pose, past ? [...P, a1[0], ...bow_(a1[0], eye, LONG - gap - left, side, up)] : P, f < 0.56 || past ? { ...o, under: hole(i, past && i + 1) } : o); if (f >= 0.56) H.bare(); }
  };
  return { scene, S: 34, update, done: T => { const [k, f] = when(T); return (11 - PAD.row) * 40 + PAD.from + 20 + (k < 0 ? 0 : k + (f >= TIGHT ? 1 : 0)); }, marks: () => [['needle', add(N.position.toArray(), unit(out_(N)), -9)], ['stitch', pin(cm(PAD.from + 3), din + 0.75)], ['hair', row]],
    pose: t => { const p = add(centre(t * 0.8 + 0.1), LITE ? [9, 0, 0] : [16, 0, 0]); return { at: p, yaw: mix(24, 14, t), tilt: 38, size: LITE ? 52 : 45, focus: p, ap: 0.03, ex: 1.25 }; } };
}
const out_ = N => new THREE.Vector3(1, 0, 0).applyQuaternion(N.quaternion).toArray();

// ---------------------------------------------------------------- 6 the buttonhole. The cloth, the slit and the pricked edge are the coat's own; finished, it is also the first picture of the page
// the line of the slit: along the near side, round the eye, back along the far side. -> [x, y, outward x, outward y, length so far]
function slit(x0, eye, rad, gap, y0) {
  const L = [], a0 = Math.asin(min(1, gap / rad)), xa = eye - rad * cos(a0); let s = 0, p = null; const add = (x, y, nx, ny) => { if (p) s += hypot(x + nx * 0.8 - p[0], y + ny * 0.8 - p[1]); p = [x + nx * 0.8, y + ny * 0.8]; L.push([x, y + y0, nx, ny, s]); };
  for (let k = 0; k <= 60; k++) add(mix(x0, xa, k / 60), -gap, 0, -1);
  for (let k = 0; k <= 80; k++) { const a = mix(-PI + a0, PI - a0, k / 80), e = smooth(0, 0.12, k / 80) * (1 - smooth(0.88, 1, k / 80)); let nx = cos(a) * e, ny = mix(k < 40 ? -1 : 1, sin(a), e); const l = hypot(nx, ny); add(eye + cos(a) * rad, sin(a) * rad, nx / l, ny / l); }
  for (let k = 0; k <= 60; k++) add(mix(xa, x0, k / 60), gap, 0, 1); return L;
}
const along = (L, s) => { let i = 1; while (i < L.length - 1 && L[i][4] < s) i++; const a = L[i - 1], b = L[i], t = clamp((s - a[4]) / (b[4] - a[4] || 1)); return a.map((x, q) => mix(x, b[q], t)); };
// one buttonhole stitch as points: out of the cloth, flat over the cord, a tight purl at the slit. Nothing of it stands higher than a millimetre
export const purl = ([x, y, nx, ny], wide) => { const tx = -ny, ty = nx; return [[wide, -0.5, 0], [wide - 0.05, 0.02, 0], [wide - 0.35, 0.24, 0], [wide * 0.55, 0.36, 0], [0.5, 0.44, -0.02], [0.08, 0.26, -0.12], [-0.1, -0.06, 0], [0.04, 0.04, 0.22], [0.3, 0.52, 0.3], [0.2, 0.74, 0.24], [-0.06, 0.52, 0.2], [-0.16, 0.12, 0.3]].map(([o, h, t]) => [x + nx * o + tx * t, y + ny * o + ty * t, h]); };
function buttonhole(c, coat) {
  const scene = new THREE.Scene(), Y0 = 0.5, X0 = -13, EYE = 4.15, silk = linear(c.silk), L = slit(X0, EYE, 1.3, 0.2, Y0), total = L.at(-1)[4], n = floor(total / 0.55), R0 = 0.265;
  const S = new Yarns(n + 5, 40, { plies: 3, sides: 8, fine: 13, sing: 0.5, fuzz: 1200, stray: 0.4, loft: 0.3, fr: 0.009, long: 1.5, segs: 7 }), gimp = new Yarns(1, 300, { plies: 3, sides: 10, fine: 9, sing: 0.4 }), H = hand(silk, 0.25); put(scene, S, gimp, H);
  const Q = []; for (let k = 0; k < n; k++) { const q = along(L, (k + 0.5) * total / n); Q.push(q); S.look(k, shade(silk, 0.92 + 0.16 * hash(k, 8)), 1, [-q[3], q[2], 0]); } for (let k = 0; k < 5; k++) S.look(n + k, silk, 1, [1, 0, 0]); gimp.look(0, shade(silk, 0.8), 1, [0, 0, 1]);
  let was = '', sewn = '';
  const sew = t => {
    const key = t.toFixed(4); if (key === sewn) return; sewn = key;
    const cord = smooth(0, 0.12, t), at = clamp((t - 0.06) / 0.74) * n, bar = clamp((t - 0.8) / 0.05) * 5;
    gimp.lay(0, (k, u) => { const q = along(L, u * total * cord); return [q[0] + q[2] * 0.75, q[1] + q[3] * 0.75, 0.16, 0.26, 0.6]; }, -1.7);
    for (let k = 0; k < n; k++) { const f = clamp(at - k); if (f <= 0) { S.hide(k); continue; } const slack = 1 - smooth(0.2, 1, f), R = spline(purl(Q[k], 2.35 + 0.14 * (hash(k, 9) - 0.5)), 40); S.lay(k, j => { const p = R[j], h = sin(j / 39 * PI); return [p[0] + Q[k][2] * slack * h, p[1] + Q[k][3] * slack * h, p[2] + slack * h * 1.6, R0, 0.6]; }, -2.8, k); }
    for (let k = 0; k < 5; k++) { if (bar <= k) { S.hide(n + k); continue; } const x = X0 - 0.9 + k * 0.46, R = spline([[x, Y0 - 2.4, -0.5], [x, Y0 - 2.3, 0.1], [x, Y0 - 1.2, 0.74], [x, Y0 + 1.2, 0.74], [x, Y0 + 2.3, 0.1], [x, Y0 + 2.4, -0.5]], 40); S.lay(n + k, j => [...R[j], R0, 0.6], -2.8, k); }
    if (!S.combed) { S.len.fill(5); S.comb(); S.combed = true; }
  };
  // T below 0: the needle comes in and brings up its thread at the end of the slit; 0 to 1: it works its way round and is laid down; above 1: it is taken up again and goes. Nothing that is sewn moves with it
  const UP = [0, 0, 1], END = [X0 + 0.9, Y0 + 2.3, 0.1], IN = 0.55;
  const work = t => { // the needle rises and falls once for every stitch, then it is laid down on the cloth
    const at = clamp((t - 0.06) / 0.74) * n, lie = smooth(0.85, 1, t), i = clamp(floor(at), 0, n - 1), q = m3(Q[i], Q[min(i + 1, n - 1)], at % 1), go = 0.5 - 0.5 * cos(at * TAU / 2), from = m3([q[0], q[1], 0.4], END, smooth(0.8, 0.85, t));
    const tip = m3([q[0] + 5 + go * 2.5, q[1] - 5 - go * 2, 3.4 + go * 3], [6.5, -10.5, 0.42], lie), dir = unit(m3([0.62, -0.72, 0.18], [0.97, -0.2, 0], lie)); tip[2] += 3 * sin(lie * PI); return { eye: add(tip, dir, -H.len), dir, from, lie };
  };
  const update = T => {
    sew(clamp(T)); const key = T.toFixed(4); if (key === was) return; was = key; H.group.visible = T > -1 && T < 2; if (!H.group.visible) return;
    const w = work(clamp(T)), LONG = 13, side = unit(m3([-0.8, 0.5, 0.5], [-0.93, -0.36, 0], w.lie));
    if (T > 1) { const g = T - 1, e = w.eye, pose = H.off([e, add(add(e, w.dir, 20), UP, 7), [62, 2, 30], [215, 120, 40]], g, w.dir), c = far_(END, pose.eye), k = smooth(0.05, 0.45, g), long = max(17.5, c * 1.03); H.show(pose, [add(END, UP, -0.7), END, ...bow_(END, pose.eye, long, unit(m3(side, [0.35, -0.93, 0.1], k)), UP)], { zero: 1, cut: g > 0.62 ? c * 1.03 * ((g - 0.62) / 0.38) ** 1.4 + 0.6 : 0 }); return; }
    if (T >= 0) { H.show(w, [add(w.from, UP, -0.7), w.from, ...bow_(w.from, w.eye, mix(LONG, 17.5, w.lie), side, UP)], { zero: 1 }); return; }
    const a = w.from, b = add(a, [-0.35, 2.7, 0]), go = unit(add(a, b, -1)), gap = far_(a, b), p = poised(H.len, b, go, UP), way = [add(p.eye, [150, 200, 44]), add(p.eye, [38, 70, 26]), add(p.eye, p.dir, -24), p.eye], e = T + 1, reach = 9.5;
    if (e < IN) { const g = e / IN, r = H.ride(way, g); H.show({ eye: r.eye, dir: unit(m3(r.dir, p.dir, smooth(0.9, 1, g))) }, r.P, { trail: 26, zero: 99, rest: [b, UP] }); return; }
    const f = (e - IN) / (1 - IN), pose = bite(H.len, f, { b, a, go, up: UP, out: unit([0.45, -0.75, 0.5]), reach }, w), y = f < THROUGH ? dot(add(pose.eye, b, -1), go) : 1e3, tuck = smooth(0.2, 0.36, f) * (1 - smooth(TIGHT, 0.9, f));
    if (f >= TIGHT) { H.show(pose, [add(a, UP, -0.7), a, ...bow_(a, pose.eye, mix(max(reach * 1.02, far_(a, pose.eye)), LONG, smooth(TIGHT, 1, f)), side, UP)], { zero: 1, tuck }); return; }
    const P = H.ride(way, 1).P, o = { zero: 99, tuck, trail: mix(26, reach + gap, smooth(0.3, 0.72, f)), rest: [b, UP] }; if (y >= 0) P.push(b); if (y > gap) P.push(a, ...bow_(a, pose.eye, far_(a, pose.eye) * 1.02, side, UP)); H.show(pose, P, f > 0.06 ? { ...o, under: [b, go, gap, y >= 0 ? 25 : 99, UP, AT[6][1], y > gap && 26] } : o); if (f >= 0.56) H.bare();
  };
  return { scene, S: 36, update, keep(k) { for (const o of [S, gimp]) o.own.uKeep.value.x = k; scene.visible = k > 0; }, marks: () => [['silk', [-4, Y0 + 1.6, 0.4]], ['pricking', coat.pin(...coat.edge)[0]]], hero: { at: [2.5, 0.5, 0], yaw: 3, tilt: 36, size: 44, focus: [2.5, 0.5, 0.3], ap: 0.03, ex: 1.2 },
    pose: t => lerpPose({ at: [0, -0.5, 0], yaw: -8, tilt: 38, size: 42, focus: [0, -0.5, 0.3], ap: 0.03, ex: 1.2 }, { at: [2.5, -1, 0], yaw: 3, tilt: 34, size: 45, focus: [2.5, -1, 0.3], ap: 0.03, ex: 1.2 }, smooth(0.05, 1, t)) };
}

// ---------------------------------------------------------------- a cloth on its own, for the tiles
function swatch(c) {
  const scene = new THREE.Scene(), fold = (x, y, z) => { const u = y * 0.9 + x * 0.42, h = 3.4 * exp(-((u - 7) ** 2) / 26); return [x, y, z + h]; };
  put(scene, sheet(c, { x0: -26, x1: 26, y0: -22, y1: 34, map: fold, fuzz: 11000 }), under(c, -5, -80, 80, -80, 80));
  return { scene, S: 36, update() {}, pose: () => ({ at: [0, 1, 0.5], yaw: -24, tilt: 42, size: 23, focus: [-1, -2, 0.6], ap: 0.13 }) };
}

// ---------------------------------------------------------------- the lens: depth of field, tone, grain
const OPEN = 'vec3 wide_(sampler2D t,vec2 p){ vec3 c=texture2D(t,p).rgb; c*=c; return min(c/max(1.-max(c.r,max(c.g,c.b)),.02),vec3(6.)); }', FLAT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
// the finished picture is as bright as the moving one it takes the place of: 256 points of both are compared, once a corner
const BALANCE = `${OPEN} uniform sampler2D uC,uSum; uniform float uDone; varying vec2 vUv; varying float vBal; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); vBal=1.; if(uDone>0.){ vec3 a=vec3(.05),b=a; for(int i=0;i<256;i++){ vec2 p=(vec2(float(i%16),float(i/16))+.5)/16.; vec4 s=texture2D(uSum,p); a+=min(wide_(uC,p),vec3(3.)); b+=min(s.rgb/max(s.a,1.),vec3(3.)); } vec3 w=vec3(.3,.6,.1); vBal=clamp(dot(a,w)/dot(b,w),.3,1.7); } }`;
const LENS = /* glsl */`
uniform sampler2D uC,uD; uniform vec2 uRes; uniform float uNear,uFar,uFocus,uAp,uMax,uStep,uEx; varying vec2 vUv;
${OPEN} uniform sampler2D uSum,uWas; uniform float uDone,uIn; varying float vBal; // uDone: how far the picture has gone from the one lamp to the light of the room; uIn: and before that from the coarser picture of the move (uWas) to the full one
vec3 one_(vec2 p){ vec3 c=wide_(uC,p); return uIn<1.?mix(wide_(uWas,p),c,uIn):c; }
vec3 open_(vec2 p){ if(uDone<=0.) return one_(p); vec4 s=texture2D(uSum,p); vec3 c=min(s.rgb/max(s.a,1.),vec3(6.))*vBal; return uDone<1.?mix(one_(p),c,uDone):c; } // see even() below
float z(vec2 p){ float d=texture2D(uD,p).r; return uNear*uFar/(uFar-d*(uFar-uNear)); }
float coc(float d){ return min(uMax,uAp*abs(1.-uFocus/d)); }
vec3 tone(vec3 x){ x*=.66*uEx; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  float cz=z(vUv),cs=coc(cz); vec3 c=open_(vUv); float n=1., r=uStep; vec2 px=1./uRes;
  float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;
  for(int i=0;i<96;i++){ if(r>uMax) break; vec2 p=vUv+vec2(cos(a),sin(a))*px*r; float d=z(p),s=coc(d); if(d>cz) s=min(s,cs*2.); float m=smoothstep(r-.5,r+.5,s); c+=mix(c/n,open_(p),m); n+=1.; a+=2.39996323; r+=uStep/r; }
  c/=n; vec2 q=vUv-.5; c*=1.-.42*dot(q,q)*1.5; c=tone(c); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.74); c=pow(c,vec3(1./2.2));   // dyed wool is greyer than the curve makes it
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.012; gl_FragColor=vec4(c,1.);
}`;

// An edge is smooth only if its four samples are averaged as the eye sees them. Averaged as raw light, a bright blade or a white thread on dark cloth keeps its staircase.
// So every surface is squeezed into 0 to 1 as it is drawn, and the lens opens it again
const squeeze = c => { const m = 1 + max(...c); return c.map(x => sqrt(x / m)); }, SQUEEZED = 'void main(){ main_(); vec3 c=max(gl_FragColor.rgb,vec3(0.)); gl_FragColor.rgb=sqrt(c/(1.+max(c.r,max(c.g,c.b)))); }', even = scene => scene.traverse(o => { const m = o.material; if (m && !m.even) { m.even = true; m.fragmentShader = `${m.fragmentShader.replace('void main(', 'void main_(')}\n${SQUEEZED}`; } });

// The film as a list of moves: from, to, name. A chapter ends on every whole number, and the camera is at rest there
export const LEGS = [
  [0, 0.32, 'coat to buttonhole'], [0.32, 0.64, 'through the buttonhole'], [0.64, 1, 'wool to yarn'],
  [1, 1.36, 'yarn to loom'], [1.36, 1.72, 'down the cloth'], [1.72, 2, 'back to the board'],
  [2, 3, 'pattern'], [3, 3.3, 'down to the chalk'], [3.3, 3.76, 'shears'], [3.76, 4, 'pieces apart'],
  [4, 5, 'to the dummy'], [5, 5.56, 'layers close, down to the lapel'], [5.56, 6, 'pad stitches'],
  [6, 7, 'back, the coat comes together'], [7, 7.42, 'sleeves and collar'], [7.42, 7.7, 'down to the buttonhole'], [7.7, 8, 'buttonhole'], [8, 9, 'back to the coat'],
];
const BARE = 1.45; // the table comes into the picture just after this
const SOFT = 250; // ms in which the cloth goes from the ribs of the move to the yarns of rest, and back
const FAST = 1; // pixels to a CSS pixel while the camera moves. At rest it is the screen's own number, 2 at most
const RISE = 0.35, SUN = [-0.72, 0.42, 0.5], BAND = [-30, -15]; // how far it draws back between two near things; where, down the cloth, the yarns of the loom give way to the drawn cloth of the board
const look = ({ yaw, tilt }) => { const y = yaw * RAD, t = tilt * RAD; return { dir: [sin(t) * sin(y), -sin(t) * cos(y), cos(t)], up: [-cos(t) * sin(y), cos(t) * cos(y), sin(t)] }; };

export class Cloth {
  get reach() { return this.#table === true ? this.#reach : min(this.#reach, BARE); } // how far the film can run without building or fetching anything on the way
  #r; #c; #p = 0; #raf = 0; #run = 0; #reach = 0; #table = null; #told = 0; #first = null; #dead = false; #place = [0, 0, 1]; #view = 'auto'; #cloth = { ...FIRST }; #s = {}; #old = []; #ratio; #cap; #fast; #rest = 0; #seen = true; #eye; #g = null; #stood; #in = 1; #from = 0; #slow = 0; #t = 0; #size = [0, 0]; #obs; #calm = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(canvas, { quality = 'auto', onload = () => {}, renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }) } = {}) { // another renderer only in the tests
    this.onload = k => { this.#told = k; onload(k); }; this.#c = canvas; this.#r = renderer; this.#r.autoClear = false; this.#r.outputColorSpace = THREE.LinearSRGBColorSpace;
    const dpr = devicePixelRatio || 1; this.#cap = this.#ratio = quality === 'low' ? 1 : Math.min(dpr, quality === 'high' || !LITE ? 2 : 1.75); this.#fast = Math.min(this.#cap, FAST);
    this.cam = new THREE.PerspectiveCamera(24, 1, 2, 400); this.sun = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 140);
    const M = LITE ? 1024 : 1536; this.map = new THREE.WebGLRenderTarget(M, M, { depthTexture: new THREE.DepthTexture(M, M, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.world = new THREE.Scene();
    this.lens = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uC: { value: null }, uD: { value: null }, uRes: { value: new THREE.Vector2() }, uNear: { value: 1 }, uFar: { value: 1 }, uFocus: { value: 1 }, uAp: { value: 1 }, uMax: { value: 10 }, uStep: { value: 1.7 }, uEx: { value: 1 } },
      vertexShader: BALANCE, fragmentShader: LENS }); Object.assign(this.lens.uniforms, { uSum: { value: null }, uDone: { value: 0 }, uWas: { value: null }, uIn: { value: 1 } });
    const pour = (f, o = {}) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uC: { value: null } }, vertexShader: FLAT, fragmentShader: `uniform sampler2D uC; varying vec2 vUv; ${OPEN} void main(){ ${f} }`, ...o });
    this.keep_ = pour('gl_FragColor=texture2D(uC,vUv);'); this.add = pour('vec3 c=wide_(uC,vUv); if(any(isnan(c))) c=vec3(0.); gl_FragColor=vec4(c,1.);', { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.quad = new THREE.Scene(); this.quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lens)); this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad.children[0].frustumCulled = false;
    this.#obs = new ResizeObserver(() => this.#ask()); this.#obs.observe(canvas); this.#eye = new IntersectionObserver(e => { this.#seen = e.at(-1).isIntersecting; this.#ask(); }); this.#eye.observe(canvas);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.#dead = true; canvas.dispatchEvent(new Event('lost', { bubbles: true })); });
    this.ready = new Promise(ok => Promise.resolve().then(() => this.#prepare(this.#s, () => ok()))); // a cloth chosen at once is still in time
    this.ready.then(async () => { if (typeof createImageBitmap !== 'function') return; const t = await photograph(); if (this.#dead) return t.dispose(); LIGHT.uRoom.value = t; LIGHT.uLit.value = 1; this.#ask(); }).catch(() => {}); // after the first picture. Without it the steel mirrors a room that is only drawn
  }
  // The film is built and compiled in small steps, a chapter at a time, in the order they come. s is the world on show, or the same world in another cloth, which takes its place when it is whole
  async #prepare(s, first = null) {
    this.#first = first;
    const LONG = { 7: [tailor, 6, 155], 9: [cutter, 3, 78] }, run = ++this.#run, stale = () => this.#dead || run !== this.#run, all = STAGES.reduce((n, [sets, at]) => n + sets.reduce((a, k) => a + 1 + (LONG[k]?.[1] ?? 0), 0) + at.length, 0); let done = 0;
    const step = async f => { await idle(); if (stale()) return; this.#with(s, f); this.onload(++done / all); };
    const spread = async (work, worth = 0, of = 1) => { for (let more = true, n = 0; more;) { await idle(); if (stale()) return; const t = performance.now(); while (more && performance.now() - t < 6) { more = !work.next().done; n++; } this.onload((done + worth * min(1, n / of)) / all); } done += worth; };
    const dummy = this.#fetch('uLinen', 'uOak').then(() => this.#ask());
    for (const [sets, at, reach] of STAGES) {
      for (const n of sets) { if (LONG[n]) { const [work, worth, of] = LONG[n]; await spread(work(), worth, of); } await step(() => this.#set(n)); if (!stale()) await spread(this.#send(s[n].scene)); if (stale()) return this.#waste(s); }
      await this.#compile(); for (const p of at) { await step(() => this.#shoot(p, 48, 48, this.tiny ??= new THREE.WebGLRenderTarget(48, 48), [0, 0, 1])); if (stale()) return this.#waste(s); }
      if (s === this.#s) this.#reach = reach;
      if (first) { await Promise.race([dummy, new Promise(ok => setTimeout(ok, 4000))]); if (stale()) return this.#waste(s); this.#first = null; this.#ratio = min(this.#fast, this.#cap - 1e-6); this.draw(); this.#ratio = this.#cap; this.draw(); first(); first = null; } // both sizes of picture are ready before anybody scrolls
      this.onload(done / all);
    }
    if (s !== this.#s) { this.#drop(); this.#s = s; s[1].dye(this.#spec()); this.#reach = 9; this.#sweep(); this.#ask(); this.onload(1); }
  }
  #with(s, f) { const was = this.#s; this.#s = s; try { f(); } finally { this.#s = was; if (s !== was) for (const k in s) s[k].scene.visible = false; } }
  #waste(s) { if (s !== this.#s && !this.#dead) { for (const k in s) if (k !== '1') { this.world.remove(s[k].scene); this.#old.push(s[k]); } this.#sweep(); } }
  // pictures go to the graphics card one by one, before anything is drawn with them
  *#send(scene) { const all = new Set(); scene.traverse(o => { for (const u of Object.values(o.material?.uniforms ?? {})) if (u.value?.isTexture && !u.value.isRenderTargetTexture && u.value.image) all.add(u.value); }); for (const t of all) { this.#r.initTexture(t); yield; } }
  // every shader of the world, the shadow's too, is compiled beside the page and not at first sight
  #compile() { const r = this.#r, kept = [], a = r.compileAsync(this.world, this.cam); this.world.traverse(o => { if (o.userData.depth) { kept.push([o, o.material]); o.material = o.userData.depth; } }); const b = r.compileAsync(this.world, this.cam); kept.forEach(([o, m]) => { o.material = m; }); const m = this.quad.children[0], q = [this.keep_, this.add, this.lens].map(x => { m.material = x; return r.compileAsync(this.quad, this.flat); }); return Promise.all([a, b, ...q]); }
  // photographs of real surfaces, up to the graphics card before they are needed. One that does not come leaves its surface plain
  #fetch(...names) { return Promise.all(names.map(async k => { const t = await scan(k); if (!this.#dead) this.#r.initTexture(t); })).catch(() => {}); }
  #lay() { return this.#table ??= this.#fetch('uDeal', 'uCard').then(() => { this.#table = true; this.onload(this.#told); if (this.#p > BARE) this.#ask(); }); } // the table top and the pattern card: from the first move on, and the film waits short of the table until they are here
  #spec() { const { weave, colour, weight } = this.#cloth; return { over: WEAVES[weave], ...colour, r: 0.43 * (0.9 + (weight - 280) / 1200) }; }
  #set(n) { if (this.#s[n]) return this.#s[n]; const s = this.#s[n] = [null, combing, spinning, weaving, cutting, padding, buttonhole, jacket, swatch, board][n](this.#spec(), n === 5 || n === 6 ? this.#set(7) : null); even(s.scene); if (n !== 8) { s.scene.position.set(...AT[n]); s.scene.visible = false; this.world.add(s.scene); } if (n === 1) s.dye(this.#spec()); return s; }
  #drop() { this.map.shot = ''; for (const k in this.#s) { if (k === '1') continue; this.world.remove(this.#s[k].scene); this.#old.push(this.#s[k]); delete this.#s[k]; } }
  #sweep() { for (const s of this.#old.splice(0)) { s.scene.traverse(o => { if (!o.geometry?.userData.kept) o.geometry?.dispose(); if (o.material) { o.material.uniforms?.uY?.value?.dispose?.(); o.material.dispose(); o.userData.depth?.dispose?.(); } }); s.dispose?.(this.#r); } } // only once the new cloth is ready: the two share their compiled shaders
  #ask(more = false) { if (!more) this.#g = null; if (!this.#raf && !this.#dead && this.#seen) this.#raf = requestAnimationFrame(t => { this.#raf = 0; if (this.#first) return; if (this.#g) return this.#gather(t); this.#pace(t); this.draw(); }); }
  #pace(t) { const d = t - this.#t; this.#t = t; if (this.#ratio < this.#cap) this.#in = max(0, this.#in - min(d, 34) / SOFT); if (d > 90 || this.steady) { this.#slow = 0; return; } this.#slow = this.#slow * 0.9 + d * 0.1; if (this.#slow > 24 && this.#fast > 0.6) { this.#fast = max(0.6, this.#fast * 0.85); this.#slow = 12; } } // too slow for a while: fewer pixels
  #move() { this.#ratio = min(this.#fast, this.#cap - 1e-6); clearTimeout(this.#rest); this.#rest = setTimeout(() => { this.#ratio = this.#cap; this.#fast = min(FAST, this.#cap, this.#fast * 1.1); this.#ask(); }, 120); this.#ask(); }                   // fewer pixels on the way, all of them on arrival
  draw() {
    const c = this.#c, w = c.clientWidth, h = c.clientHeight; if (!w || !h || this.#dead) return; const going = this.#ratio < this.#cap, full = min(this.#cap, sqrt((LITE ? 2.5e6 : 6e6) / (w * h))), ratio = going ? min(this.#ratio, sqrt((LITE ? 0.5e6 : 0.75e6) * this.#fast ** 2 / (w * h))) : full, W = Math.round(w * ratio), H = Math.round(h * ratio); // a big window on a sharp screen gets no more pixels than this
    if (this.#size[0] !== W || this.#size[1] !== H) { this.#r.setSize(W, H, false); this.#size = [W, H]; }
    const at = [this.#p, ...this.#place, w, h].join(), hold = LIGHT.uHold.value, u = this.lens.uniforms, soft = !going && this.#in < 1 && this.fast?.at === at; if (going) hold.set(smooth(0, 1, this.#in), ratio / full); else { this.#from = this.#in; if (!soft) this.#in = 1; } // the picture of the move, taken from this very place, is what the full one comes in over
    if (soft) { u.uWas.value = this.fast.texture; u.uIn.value = 0; this.fast.at = ''; } this.#shoot(this.#p, W, H, null, this.#place); hold.set(0, 1); u.uIn.value = 1; if (going) this.fast.at = at; else { this.#g = this.#start(this.#p, W, H, null, this.#place); this.#ask(true); } this.drawn?.();
  }
  // Nothing moves any more: the same picture again and again, each time lit from another point of the room and a hair to the side, all added up. Then nothing is drawn until the next move
  #start(p, W, H, target, place) {
    for (const [k, type] of [['was', THREE.UnsignedByteType], ['sum', THREE.HalfFloatType]]) if (this[k]?.width !== W || this[k].height !== H) { this[k]?.dispose(); this[k] = new THREE.WebGLRenderTarget(W, H, { type, depthBuffer: false }); }
    this.#pour(this.keep_, this.was); this.#r.setRenderTarget(this.sum); this.#r.setClearColor(0, 0); this.#r.clear(); this.#r.setRenderTarget(null); return { p, W, H, target, place, list: rays(...this.#stood, LITE ? 40 : 56), i: 0, t: 0, each: 1, lens: Object.entries(this.lens.uniforms).map(([k, u]) => [k, u.value]) }; // lens: later chapters are tried out in a tiny picture meanwhile, and that sets its own focus
  }
  #pour(m, to) { const mesh = this.quad.children[0]; m.uniforms.uC.value = this.rt.texture; mesh.material = m; this.#r.setRenderTarget(to); this.#r.render(this.quad, this.flat); mesh.material = this.lens; }
  #gather(t = 0) {
    const g = this.#g, d = t - g.t, n = g.list.length; if (g.t) g.each = clamp(g.each + (d < 21 ? 1 : d > 38 ? -1 : 0), 1, 4); g.t = t;
    for (let k = 0; k < g.each && g.i < n; k++) { this.#shoot(g.p, g.W, g.H, g.target, g.place, g.list[g.i], ++g.i); this.#pour(this.add, this.sum); }
    const u = this.lens.uniforms; for (const [k, v] of g.lens) u[k].value = v; u.uRes.value.set(g.W, g.H); u.uC.value = this.was.texture; u.uSum.value = this.sum.texture; u.uDone.value = g.i < n ? smooth(0.12, 1, g.i / n) : 1; if (this.#in < 1) { this.#in = g.i < n ? min(1, this.#in + min(d, 34) / SOFT) : 1; u.uIn.value = smooth(this.#from, 1, this.#in); } this.#show(g.target); u.uDone.value = 0; u.uIn.value = 1; if (g.i < n) this.#ask(true); else this.#g = null;
  }
  settle() { clearTimeout(this.#rest); this.#in = 1; this.#ratio = this.#cap; this.draw(); while (this.#g) this.#gather(); cancelAnimationFrame(this.#raf); this.#raf = 0; } // the finished picture at once, for tests and stills
  // a set's own pose, put into the world
  #stand(n, t, q = this.#set(n).pose(t), o = AT[n]) {
    const s = this.#set(n), near = LITE ? 0.6 : 0.72;
    return { ...look(q), yaw: q.yaw, tilt: q.tilt, at: q.at.map((x, i) => mix(x, q.focus[i], 0.55) + o[i]), focus: q.focus.map((x, i) => x + o[i]), size: q.size * near, ap: q.ap, ex: q.ex ?? 1, light: q.light ?? s.light ?? SUN };
  }
  // from pose a to pose b. Between near and far the size runs evenly to the eye and the camera stays over the near one
  #fly(a, b, k) {
    const wide = abs(Math.log(b.size / a.size)) > 0.7, size = exp(mix(Math.log(a.size), Math.log(b.size), k)), m = wide ? (size - a.size) / (b.size - a.size) : k, v = (x, y, t) => x.map((n, i) => mix(n, y[i], t)), turn = a.yaw !== undefined && b.yaw !== undefined ? { yaw: mix(a.yaw, b.yaw, k), tilt: mix(a.tilt, b.tilt, k) } : null;
    return { at: v(a.at, b.at, m), focus: v(a.focus, b.focus, m), size, ap: mix(a.ap, b.ap, k), ex: mix(a.ex, b.ex, k), light: v(a.light, b.light, k), ...(turn ? { ...turn, ...look(turn) } : { dir: v(a.dir, b.dir, k), up: v(a.up, b.up, k) }) };
  }
  // From the buttonhole of the finished coat, hung above the loose wool, the camera goes down through the eye, and there the making starts
  #dive(t, go, asp) {
    const G = HANG.map((x, i) => x + [4.6, 0.5, 0][i]), a = this.#stand(6, 1, this.#set(6).hero, HANG), b = this.#stand(1, t), far = q => q.size / 2 / tan(12 * RAD) / min(1, asp), eye = q => { const l = hypot(...q.dir); return q.at.map((x, i) => x + q.dir[i] / l * far(q)); };
    const A = eye(a), B = eye(b), z = mix(A[2], B[2], go), up = z > G[2], k = up ? smooth(0, 1, (z - G[2] - 2) / (A[2] - G[2] - 2)) : smooth(0, 1, (G[2] - z - 2) / (G[2] - B[2] - 2)), e = up ? A : B, q = up ? a : b, deep = [G[0], G[1], G[2] - 14 * smooth(14, 2, z - G[2])];
    const E = [mix(G[0], e[0], k), mix(G[1], e[1], k), z], at = deep.map((x, i) => mix(x, q.at[i], k)), dir = E.map((x, i) => x - at[i]), y = mix(a.yaw, b.yaw, smooth(0, 1, go)) * RAD, m = smooth(G[2] + 9, G[2] - 6, z);
    return { over: z > G[2] - 1.5 && (up || !k), glow: smooth(G[2] + 14, G[2] + 3, z), q: { at, dir, up: [-sin(y), cos(y), 0], size: hypot(...dir) * 2 * tan(12 * RAD) * min(1, asp), focus: a.focus.map((x, i) => mix(mix(G[i], x, up ? k : 0), b.focus[i], m)), ap: mix(a.ap, b.ap, m), ex: mix(a.ex, b.ex, m), light: a.light.map((x, i) => mix(x, b.light[i], m)), near: max(0.25, (z - G[2] - 3) * 0.4) } };
  }
  // The film is one move. Each leg begins where the last one ended. Only what the camera can reach is drawn
  #shoot(p, W, H, target, place, ray = null, k = 0) {
    if (this.#view === 'swatch') { const s = this.#set(8), q = s.pose(1); s.update(1); return this.#take(s.scene, { ...q, ...look(q), at: q.at.map((x, i) => mix(x, q.focus[i], 0.55)), size: q.size * (LITE ? 0.6 : 0.72), light: SUN }, 'swatch', W, H, target, place, ray, k); }
    const asp = W / H, run = (k, u) => { const s = this.#set(k); if (s.last !== u) { s.update(u); s.last = u; } return k; }, S = smooth, on = new Set(), near = (n, t) => { on.add(run(n, t)); return this.#stand(n, t); };
    const coat = (name, o = AT[7]) => { const s = this.#set(7); s.scene.position.set(...o); on.add(7); return s.view(name, asp); }, table = name => { const v = this.#set(9).view(name, asp); on.add(9); return { ...v, ...look(v), at: v.at.map((x, i) => x + AT[9][i]), focus: v.focus.map((x, i) => x + AT[9][i]) }; };
    const between = (a, b, k, pair) => { const q = this.#fly(a, b, k); q.size *= 1 + RISE * sin(k * PI); q.pair = pair; return q; };
    let q, over = false, worn = {}, laid = {}, dim = 0;
    if (p < 0.32) { const b = this.#stand(6, 1, this.#set(6).hero, HANG); on.add(run(6, 2)); q = this.#fly(coat('coat', HANG), b, S(0, 0.32, p) * 0.7 + p / 0.32 * 0.3); over = true; dim = S(0.04, 0.24, p); }
    else if (p < 0.64) { const u = (p - 0.32) / 0.32, t = clamp((p - 0.46) / 0.22), w = 1 - (1 - u) ** 1.35, d = this.#dive(t, S(0, 1, w) * 0.6 + w * 0.4, asp); q = d.q; over = d.over; on.add(run(1, t)); this.#set(1).glow(d.glow); if (over) { on.add(run(6, 2)); coat('coat', HANG); } }
    else if (p < 1) { const t = clamp((p - 0.46) / 0.22), k = S(0.66, 0.9, p); this.#set(1).glow(1); q = between(near(1, t), near(2, clamp((p - 0.72) / 0.26)), k, k > 0 && k < 1 ? [1, 2] : null); if (k >= 1) on.delete(1); }
    else if (p < 2) {
      const f = p - 1, t = clamp((f - 0.16) / 0.46);
      if (f < 0.36) q = between(near(2, 1), near(3, t), S(0, 0.36, f), [2, 3]);
      else {
        const flat = this.#stand(3, 0, { at: [1, 6, 0], yaw: 4, tilt: 38, size: 29, focus: [1, 6, 0.2], ap: 0.05, ex: 1.2, light: [-0.62, 0.2, 0.62] }, AT[9]);
        if (f < 0.72) { q = this.#fly(near(3, t), flat, S(0.44, 0.72, f)); if (f > 0.5) { table('cloth'); laid.band = BAND; } this.#set(3).keep(...(f > 0.5 ? BAND : [-1e6, -1e6 + 1])); } else q = this.#fly(flat, table('cloth'), S(0.72, 1, f));
      }
      laid.open = S(0.78, 1, f);
    }
    else if (p < 3) { const f = p - 2; q = this.#fly(table('cloth'), table('pattern'), S(0.03, 0.42, f)); laid = { lay: clamp((f - 0.08) / 0.5), chalk: S(0.54, 0.92, f) }; }
    else if (p < 4) {
      const f = p - 3, t = f < 0.3 ? max(-1, (f - 0.3) / 0.08) : f < 0.76 ? (f - 0.3) / 0.46 : 1 + (f - 0.76) / 0.1; laid = { lay: 1, chalk: 1, lift: S(0.02, 0.24, f), cut: f > 0.86, part: S(0.84, 1, f) };
      if (f < 0.36) q = this.#fly(table('pattern'), this.#stand(4, max(0, t)), S(0.06, 0.3, f)); else if (f < 0.76) { q = this.#stand(4, t); table('pattern'); } else q = this.#fly(this.#stand(4, 1), table('apart'), S(0.76, 0.985, f));
      if (f > 0.22 && f <= 0.86) { on.add(run(4, t)); laid.shear = ORIGIN[0] + (this.#set(4).at(t) + 5) / SCALE; laid.gape = 1 - S(0.77, 0.86, f); }
    }
    else if (p < 5) { const f = p - 4; laid = { lay: 1, chalk: 1, lift: 1, cut: true, part: 1 }; const k = S(0.24, 0.74, f); q = this.#fly(this.#fly(table('apart'), table('leave'), S(0.02, 0.42, f)), coat('layers'), k); q.size *= 1 + 0.22 * sin(k * PI); if (f > 0.93) on.delete(9); if (f < 0.12) on.delete(7); worn = { layers: S(0.44, 0.84, f) }; }
    else if (p < 6) { const f = p - 5, t = f < 0.58 ? min(0, (f - 0.58) / 0.18) : clamp((f - 0.58) / 0.39); worn = { layers: 1 - S(0.03, 0.34, f), pads: this.#set(5).done(t) }; q = this.#fly(coat('layers'), this.#stand(5, max(0, t)), S(0.24, 0.56, f)); if (f > 0.4) on.add(run(5, t)); }
    else if (p < 7) { const f = p - 6, t = 1 + clamp((f - 0.01) / 0.33); worn = { make: 0, pieces: clamp((f - 0.24) / 0.74), pads: this.#set(5).done(t) + 400 * S(0.34, 0.58, f) }; q = this.#fly(this.#stand(5, 1), coat('baste'), S(0.1, 0.54, f)); if (f < 0.345) on.add(run(5, t)); }
    else if (p < 8) { const f = p - 7, t = f < 0.68 ? max(-1, (f - 0.68) / 0.16) : clamp((f - 0.68) / 0.29); worn = { make: clamp((f - 0.02) / 0.46), slit: S(0.44, 0.52, f), pricked: mix(30, -99, S(0.42, 0.62, f)) }; q = this.#fly(this.#fly(coat('baste'), coat('making'), S(0.02, 0.3, f)), this.#stand(6, max(0, t)), S(0.42, 0.67, f)); if (f > 0.52) on.add(run(6, t)); }
    else { const f = p - 8; q = this.#fly(this.#stand(6, 1), coat('house'), S(0.02, 0.96, f) * 0.6 + clamp((f - 0.02) / 0.94) * 0.4); if (q.size < 170) on.add(run(6, 1 + clamp((f - 0.01) / 0.37))); }
    if (p < 0.32 && q.size > 170) on.delete(6);
    const size = q.size;
    const sewn = on.has(6) ? 1 - S(90, 165, size) : 0, through = over && p >= 0.44; // far away the stitches are drawn on the coat, close by they are thread: of each point one of the two
    if (on.has(6)) { const h = this.#set(6); h.scene.position.set(...(over ? HANG : AT[6])); h.keep(sewn); }
    if (on.has(7)) { const c = this.#set(7); c.stage(worn.make === undefined ? { ...worn, sewn: 1 - sewn } : worn, { near: through, asp }); c.dim(dim); }
    laid.fine = p > 2.42; // the weave takes its true size while the whole length is in view and no yarn can be told
    if (on.has(9)) this.#set(9).stage(laid);
    q.S = 36 * max(1, size / min(1, asp) * max(1, asp * 0.9) / 69 * (on.has(7) && !through ? 1 + 0.8 * smooth(400, 150, size) : 1)); // the shadows reach past the picture on every side: at the end of the map they would stop dead
    for (const k in this.#s) this.#s[k].scene.visible = on.has(+k);
    if (typeof this.#view === 'object') { const v = this.#view, o = AT[v.set ?? 7], put = k => (v[k] ? { [k]: v[k].map((x, i) => x + o[i]) } : {}); q = { ...q, ...v, ...('yaw' in v ? look(v) : {}), ...put('at'), ...put('focus') }; }
    q.stand = p < 0.32 ? 1 : p < 0.64 ? (over ? 1 : 0) : p < 4 ? 0 : smooth(4.24, 4.74, p); this.#take(this.world, q, p, W, H, target, place, ray, k);
  }
  // where the named parts are on the canvas now, in CSS pixels, and the points a line to them has to go by
  marks(n) {
    const c = this.#c, w = c.clientWidth, h = c.clientHeight, asp = w / h, k = NEAR[n] ?? (n < 5 ? 9 : 7), s = this.#s[k]; if (!s) return []; const list = NEAR[n] ? s.marks() : n < 5 ? s.marks(n, asp) : s.marks({ 5: 'layers', 7: 'baste', 9: 'house' }[n], asp);
    const to = p => { const v = new THREE.Vector3(...p); if (k !== 7) v.add(new THREE.Vector3(...AT[k])); v.project(this.cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; }; return list.map(([id, p, on = 1, via = []]) => [id, ...to(p), on, via.map(to)]);
  }
  #take(scene, q, state, W, H, target, place, ray, k) {
    const key = target === this.tiny && target ? 'mini' : this.#ratio < this.#cap ? 'fast' : 'rt'; let rt = this[key]; // one for the way, one for arrival: no new memory while scrolling
    if (!rt || rt.width !== W || rt.height !== H) { rt?.depthTexture.dispose(); rt?.dispose(); rt = this[key] = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); }
    const r = this.#r, cam = this.cam, asp = W / H, d = q.size / place[2] / 2 / tan(12 * RAD) / min(1, asp), at = new THREE.Vector3(...q.at); cam.aspect = asp;
    cam.near = min(max(0.5, d * 0.25), q.near ?? 1e3); cam.far = d * 4 + 60; cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] -= place[0] + (ray ? (k * 0.7549 % 1 - 0.5) * 1.5 / W : 0); cam.projectionMatrix.elements[9] -= place[1] + (ray ? (k * 0.5698 % 1 - 0.5) * 1.5 / H : 0); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.position.copy(at).addScaledVector(new THREE.Vector3(...q.dir).normalize(), d); cam.up.set(...q.up); cam.lookAt(at); cam.updateMatrixWorld(); scene.updateMatrixWorld();
    const only = c => q.pair?.forEach(k => { this.#s[k].scene.visible = inRoom(k, c); }); // on the way between two chapters, draw each only while it is in the picture (or in the lamp's)
    const L = LIGHT, S = q.S ?? 36, sun = this.sun; L.uL.value.set(...q.light).normalize(); L.uPx.value = 2 * tan(12 * RAD) / H;
    const up = new THREE.Vector3(0, 0, 1).lerp(new THREE.Vector3().setFromMatrixColumn(this.#s[7] ? this.#s[7].turn : new THREE.Matrix4(), 1), this.#s[7] ? q.stand ?? 0 : 0).normalize(), lamp = L.uL.value.clone(), to = new THREE.Vector3(...q.dir).normalize(); turn(lamp, up);
    if (ray) { L.uL.value.copy(ray.way); L.uLc.value.copy(ray.colour); } else { this.#stood = [lamp, up, { to, floor: q.stand ? -0.3 : 0.05, bright: 3.4 * max(0.25, lamp.dot(to)) + 0.3 }]; L.uLc.value.set(3.5, 3.3, 3); }
    L.uRest.value = ray ? k : 0; const part = ray ? 0.3 : 1; L.uLc2.value.set(0.42, 0.5, 0.6).multiplyScalar(part * part); L.uSky.value.set(0.44, 0.47, 0.5).multiplyScalar(part); L.uGround.value.set(0.07, 0.07, 0.075);
    Object.assign(sun, { left: -S, right: S, top: S, bottom: -S, near: 1, far: S * 4 }); sun.position.copy(at).addScaledVector(L.uL.value, S * 2); sun.up.set(0, 0, 1); sun.lookAt(at); sun.updateMatrixWorld(); sun.updateProjectionMatrix();
    L.uShM.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse); L.uShR.value = 0.62 / (2 * S); L.uShZ.value = S * 4; L.uSh.value = null; const map = this.map, shot = [state, ...q.at, k].join();
    if (map.shot !== shot) { map.shot = shot; only(sun); const kept = []; scene.traverseVisible(o => { if (o.isMesh) kept.push([o, o.material]); }); kept.forEach(([o]) => { if (o.userData.depth) { o.material = o.userData.depth; const s = o.geometry.userData.shade; if (s) o.geometry.setDrawRange(...s[0]); } else o.visible = false; });
      r.setRenderTarget(map); r.clear(); r.render(scene, sun); kept.forEach(([o, m]) => { o.material = m; o.visible = true; const s = o.geometry.userData.shade; if (s) o.geometry.setDrawRange(...s[1]); }); }
    L.uSh.value = map.depthTexture; only(cam);
    r.setRenderTarget(rt); r.setClearColor(new THREE.Color(...squeeze([0.016, 0.021, 0.024])), 1); r.clear(); r.render(scene, cam); if (ray) return;
    const u = this.lens.uniforms, v = new THREE.Vector3(...q.focus).applyMatrix4(cam.matrixWorldInverse), base = min(W, H); u.uC.value = rt.texture; u.uD.value = rt.depthTexture; u.uRes.value.set(W, H); u.uNear.value = cam.near; u.uFar.value = cam.far; u.uFocus.value = -v.z; u.uAp.value = q.ap * base; u.uEx.value = q.ex ?? 1; u.uMax.value = base * min(0.016, q.ap * 0.16); u.uStep.value = this.#ratio < this.#cap ? 2.6 : min((LITE ? 2.2 : 1.7) * max(1, (base / 900) ** 2), max(0.4, u.uMax.value ** 2 / 56)); // a small blur is closely sampled, or it shows as a hatching; // a wider blur on a bigger stage, never more samples of it
    this.#show(target);
  }
  #show(target) { const r = this.#r; r.setRenderTarget(target); r.setClearColor(0, 1); r.clear(); r.render(this.quad, this.flat); r.setRenderTarget(null); }
  set(part) { // { weave, colour, weight } in any mix, or the id of a cloth in data.mjs
    const c = typeof part === 'string' ? CLOTHS.find(x => x.id === part) : part; const { weave, colour, weight } = { ...this.#cloth, ...c }; if (JSON.stringify([weave, colour, weight]) === JSON.stringify([this.#cloth.weave, this.#cloth.colour, this.#cloth.weight])) return this;
    this.#cloth = { weave, colour, weight }; if (this.#first) { this.#s[1]?.dye(this.#spec()); this.#drop(); this.#prepare(this.#s, this.#first); } else if (this.#s[7]) { const s = {}; if (this.#s[1]) s[1] = this.#s[1]; this.#prepare(s); } return this; // the old cloth stays until the new one is whole
  }
  making(p) { p = clamp(+p || 0, 0, 9); if (this.#calm.matches) p = Math.round(p); if (p > 0) this.#lay(); if (p !== this.#p) { this.#p = p; this.#move(); } return this; }
  view(v = 'auto') { this.#view = v; this.#ask(); return this; }
  place(x, y, scale) { if (this.#place.join() !== [x, y, scale].join()) { this.#place = [x, y, scale]; this.#ask(); } return this; }
  get info() { return { ratio: this.#ratio, triangles: this.#r.info.render.triangles, p: this.#p }; }
  async still(W, H, { p = 0, view = null, place = [0, 0, 1], type = 'image/webp', quality = 0.86 } = {}) {
    await this.ready; await this.#lay(); const t = new THREE.WebGLRenderTarget(W, H), was = this.#view; this.#view = view ?? was; this.#shoot(p, W, H, t, place); const gone = this.#g; this.#g = this.#start(p, W, H, t, place); while (this.#g) this.#gather(); this.#g = gone; this.#view = was;
    const px = new Uint8Array(W * H * 4), c = document.createElement('canvas'); this.#r.readRenderTargetPixels(t, 0, 0, W, H, px); t.dispose(); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H);
    for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0); this.#ask(); return new Promise(ok => c.toBlob(ok, type, quality));
  }
  dispose() { this.#dead = true; cancelAnimationFrame(this.#raf); this.#obs.disconnect(); this.#eye.disconnect(); clearTimeout(this.#rest); this.#drop(); this.#sweep(); for (const k of ['rt', 'fast', 'mini', 'tiny', 'was', 'sum']) this[k]?.dispose(); this.map.dispose(); for (const m of [this.lens, this.keep_, this.add]) m.dispose(); if (LIGHT.uLit.value) LIGHT.uRoom.value.dispose(); this.#r.dispose(); }
}
