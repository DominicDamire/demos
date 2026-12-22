// A suit at the scale of its threads. The API is in README.md. Units: one yarn spacing. Cloth lies in xy, z looks at you.
// Everything lies in one world and is a function of one number, so the same p gives the same picture, forwards and backwards.
import * as THREE from 'three';
import { LITE, Yarns, fibres, solid, needle, aim, spline, LIGHT, linear, clamp, mix, smooth, hash, wave, sin, cos, tan, abs, min, max, sqrt, hypot, floor, exp, PI, TAU, RAD, sign } from './yarn.js';
import { jacket } from './jacket.js';
import { board } from './board.js';
import { CLOTHS, FIRST } from './data.mjs';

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
//   1 wool, 2 yarn (it runs on into) 3 the loom, down the cloth to 4 the cut, which lies on 9 the cutting board; beside the board stands 7 the coat on its dummy; 5 the canvas and 6 the buttonhole lie on its lapel
export const AT = [null, [-180, 4, 0], [-85, 4, 0], [0, 0, 0], [0, -60, 0], [1063, 1355, -14], [1066, 1367, -14], [1066, 1367, -14], null, [0, -60, 0]];
// the room each set takes up, with some to spare: once this is out of the picture the set need not be drawn
const ROOM = [null, [[-62, -14, -10], [62, 14, 10]], [[-40, -7, -7], [36, 7, 7]], [[-60, -38, -13], [90, 31, 13]], [[-70, -40, -8], [110, 60, 40]], [[-60, -36, -10], [50, 50, 32]], [[-70, -50, -12], [70, 60, 45]]];
const inRoom = (n, cam) => { const o = new THREE.Vector3(...AT[n]), [a, b] = ROOM[n].map(v => new THREE.Vector3(...v).add(o)); return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).intersectsBox(new THREE.Box3(a, b)); };
const NEAR = { 1: { set: 2, at: [['single', [0.88, 1.03, 0.6]], ['fold', [6.83, 1.72, 0]]] }, 6: { set: 5, at: [['needle', [-16, 15.5, 0]], ['stitch', [-11.2, 8.1, 0]], ['hair', [-3.3, 17.2, 0]]] }, 8: { set: 6, at: [['silk', [-2.6, 1.6, 0]], ['pricking', [11.2, 3.4, 0]]] } }; // the named parts of the close-ups, in the set they lie in
const HANG = [-185, 3, 48]; // for the first picture the finished buttonhole hangs here, above the wool
const lerpPose = (a, b, t) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((x, i) => mix(x, b[k][i], t)) : mix(a[k], b[k], t); return o; };

// ---------------------------------------------------------------- 1 wool: loose fibres, a comb, a sliver
function combing() {
  const scene = new THREE.Scene(), count = 3000, f = fibres(count, {}), dir = new THREE.Object3D();
  const pins = solid(new THREE.CylinderGeometry(0.2, 0.05, 11, 14).rotateX(PI / 2).rotateX(PI), { count: 57 }), pts = [];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 19; k++) pts.push([r * 2.1, (k - 9) * 1.05 + (r % 2) * 0.52]);
  const bar = solid(new THREE.BoxGeometry(6.6, 23, 1.5), { colour: [0.5, 0.51, 0.52] }); put(scene, f.mesh, pins, bar);
  return { scene, S: 34, glow(k) { f.own.uGlow.value = k; }, update(t) {
    const x = mix(-31, 44, smooth(0, 1, t) * 0.6 + t * 0.4), down = 30 * smooth(0.93, 1, t); f.own.uX.value = x; // once through, the comb drops out of the way
    pts.forEach(([a, b], i) => { dir.position.set(x + a, b, -1.3 - down); dir.updateMatrix(); pins.setMatrixAt(i, dir.matrix); }); pins.instanceMatrix.needsUpdate = true; bar.position.set(x + 2.1, 0, -7.4 - down); bar.visible = pins.visible = t < 1;
  }, pose: t => lerpPose({ at: [-2, 0.5, 0], yaw: -24, tilt: 48, size: 25, focus: [-4, -3, 1.6], ap: 0.13, light: [-0.86, 0.34, 0.27], ex: 0.8 }, { at: [1, 0, 0], yaw: -30, tilt: 40, size: 19, focus: [1, -2, 1.6], ap: 0.15, light: [-0.78, 0.4, 0.4], ex: 0.9 }, t) };
}

// ---------------------------------------------------------------- 2 yarn: two singles are drawn thin, twisted to the right, then wound round each other to the left
const SPUN = { x1: 30, join: -9, turn: 0.8 }; // where the finished yarn leaves this set, and how it is twisted there
function spinning(c) {
  const scene = new THREE.Scene(), m = 420, Y = new Yarns(2, m, { plies: 1, sides: 22, fuzz: 9000, stray: 0.22, loft: 0.5, fr: 0.032, long: 9, sing: 0, fine: 5, segs: 32, shadowFuzz: true, seed: 8 });
  [0, 1].forEach(k => Y.look(k, shade(linear(c.weft[0]), k ? 0.8 : 0.68), 0, [0, 0, 1])); Y.len.fill(64); Y.comb(); put(scene, Y);
  const X0 = -34, X1 = SPUN.x1, R = 1.16, K = SPUN.turn;
  const update = t => {
    const join = mix(36, SPUN.join, smooth(0.05, 1, t)), tw = mix(0.0, 1.25, smooth(0.02, 0.75, t)); Y.own.uDye.value = AT[2][0] + mix(-42, 60, smooth(0, 0.45, t));
    for (const k of [0, 1]) {
      const pts = []; let ph = 0, px = X1;                                               // twist runs in from the right, where the spindle is
      Y.lay(k, (n, u) => {
        const x = mix(X0, X1, u), a = join - x, q = max(0, a) * 0.085, soft = sqrt(q * q + 0.02) - 0.14, an = (x > join ? -(x - join) * K : 0) + k * PI, open = R + min(2.5, soft * 4.2 * (a > 0 ? smooth(0, 5, a) * 0.55 + 0.45 : 0));
        const thick = mix(2.6, 1.24, clamp(smooth(join - 24, join - 3, x) * 0.75 + smooth(0, 0.6, t) * 0.32)); // drawn out: thinner and thinner towards the twist
        return [x, cos(an) * open, sin(an) * R * (a > 0 ? 1 - smooth(0, 9, a) : 1), thick * (1 + 0.06 * wave(x * 0.6, k * 3 + 1)) * (0.12 + 0.88 * smooth(0, 11, x - X0 - k * 2)), 0.6];
      });
      const D = Y.data, o = k * 3 * m * 4;                                                // the twist of a single is tight where it is thin, open where it is still sliver
      for (let n = 0; n < m; n++) { const r = D[o + m * 4 + n * 4]; ph += tw * min(1.25, 1.35 / r) * (X1 - X0) / m; D[o + n * 4 + 3] = ph; }
    }
  };
  return { scene, S: 34, update, pose: t => lerpPose({ at: [-2, 0, 0], yaw: 8, tilt: 36, size: 24, focus: [0, 0, 1.5], ap: 0.12 }, { at: [2, 0, 0], yaw: -14, tilt: 30, size: 19, focus: [2, -0.6, 1.8], ap: 0.13 }, smooth(0, 1, t)) };
}

// ---------------------------------------------------------------- 3 weave: one pick at a time
function weaving(c) {
  const scene = new THREE.Scene(), W = 19, Y0 = -33.5, Y1 = 27, WOVEN = 10, MORE = 14, PRE = 18, picks = WOVEN + MORE, first = -16, nw = W * 2 + 1, m = 216, set_ = [];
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
  return { scene, S: 33, light: [-0.5, -0.42, 0.72], update, pose: t => lerpPose({ at: [0, -3, 0], yaw: -12, tilt: 52, size: 27, focus: [0, -4, 0.4], ap: 0.1, ex: 1.2 }, { at: [1, 11, 0], yaw: -24, tilt: 47, size: 28, focus: [1, 11, 0.4], ap: 0.1, ex: 1.2 }, smooth(0, 1, t)) };
}

// ---------------------------------------------------------------- 4 chalk and shears
function blade(L, H, up) {                            // the edge runs along x at z = 0, the back is a gentle curve
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(L, 0); s.quadraticCurveTo(L * 0.6, H * 0.8, 0, H); s.lineTo(-75, H * 1.4); s.lineTo(-75, 0); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.8, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.35, bevelOffset: -0.35, bevelSegments: 2, curveSegments: 24 }); g.rotateX(PI / 2); if (!up) g.scale(1, 1, -1); return solid(g, { kind: 3 });
}
// The spare cloth between chalk and cut is centimetres wide on the board. Here it is drawn in close, so that both fit the frame.
export const LINE = 5.6, CUT = 0.5;
const chalked = (x, y) => (1 - smooth(0.3, 1.7, abs(y - edge(x)))) * (0.5 + 0.5 * smooth(-0.45, 0.35, wave(x * 0.9, 3))) + 0.1 * (1 - smooth(1.2, 5, abs(y - LINE))); // a soft line, broken where the hand was light
const edge = x => LINE + 0.22 * sin(x * 0.4) + 0.12 * sin(x * 1.3);
function cutting(c) {
  const scene = new THREE.Scene(), gone = 40; let front = -99, xc = -99, f0 = null, c0 = 0;
  const map = (x, y, z, s) => {
    const side = (s.warp ? s.a + s.b > 2 * CUT : y > CUT) ? 1 : -1, d = xc - x, open = smooth(-0.5, 14, d), lift = exp(-((d / 7) ** 2)) * exp(-abs(y - CUT) / 7) * smooth(-34, -26, xc), far = abs(y - CUT); let fx = 0, fy = 0, fz = 0;
    if (open > 0 && far < 4) {                              // the cut ends stand out past the last pick and spring apart, the last pick itself works loose
      if (s.warp) { const e = open * smooth(3.4, 0, far), k = s.i * 2 + side; fx = e * (hash(k, 21) - 0.5) * 1.5; fy = -side * e * (0.5 + 1.5 * hash(k, 22)); fz = e * (hash(k, 23) - 0.4) * 1.5; }
      else if (far < 0.8) { fy = -side * open * (0.45 + 0.4 * sin(x * 0.45 + side)); fz = open * 0.3 * sin(x * 0.7 + side * 2); }
    }
    return [x + fx, y + (side < 0 ? -open * (3.4 + 0.25 * sin(x * 0.31)) : 0) + fy, z + lift * 1.6 + fz - (side < 0 ? open * 0.7 * exp(-far / 7) : 0)];
  };
  const chalk = (x, y) => (1 - smooth(front - 0.8, front + 0.4, x)) * chalked(x, y);
  const Y = sheet(c, { x0: -23, x1: 27, y0: -17, y1: 27, map, chalk, runs: warp => (warp ? [[-17, CUT], [CUT, 27]] : [[-23, 27]]), fuzz: 9000 });
  for (let i = 0; i < Y.F.length; i += 12) {                // a third of the loose fibres belong to the cut ends
    const w = floor(hash(i, 5) * 51) * 2, up = w % 4 < 2 ? 1 : 0, n = w; Y.F[i] = n + up; Y.F[i + 2] = (n + up) % 2 ? 0.02 * hash(i, 6) : 1 - 0.02 * hash(i, 6); Y.F[i + 3] = ((n + up) % 2 ? -1 : 1) * (0.5 + 1.6 * hash(i, 7)) / 18;
  } Y.aF.needsUpdate = true; Y.own.uCut.value = 1;
  const DUST = LITE ? 500 : 1300, dust = solid(new THREE.IcosahedronGeometry(1, 0), { kind: 1, count: DUST, colour: [0.3, 0.31, 0.31] }), o = new THREE.Object3D(), weft = { warp: false, i: 0, a: -23, b: 27 };
  const grains = Array.from({ length: DUST }, (_, k) => { const x = mix(-23, 27, hash(k, 31)), wide = hash(k, 32) < 0.86 ? 1.4 : 3.6, g = hash(k, 33) + hash(k, 34) - 1; return [x, edge(x) + g * wide * 1.3, 0.72 - 0.5 * hash(k, 35) ** 2, 0.022 + 0.05 * hash(k, 36) ** 3]; });
  const settle = () => { grains.forEach(([x, y, z, r], k) => { const p = map(x, y, z, weft), on = x < front ? 1 : 0; o.position.set(...p); o.rotation.set(k, k * 2, 0); o.scale.set(r * on, r * on, r * 0.7 * on); o.updateMatrix(); dust.setMatrixAt(k, o.matrix); }); dust.instanceMatrix.needsUpdate = true; };
  const top = blade(40, 6.2, true), low = blade(38, 5.6, false), shears = new THREE.Group(); shears.add(top, low); shears.rotation.order = 'ZXY';
  const s = new THREE.Shape(); s.moveTo(-4.2, 0); s.lineTo(4.2, 0); s.lineTo(5.4, 9); s.quadraticCurveTo(0, 10.6, -5.4, 9); s.closePath();
  const block = solid(new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 4, curveSegments: 12 }).translate(0, 0, -0.55).rotateX(PI / 2), { kind: 1, colour: [0.82, 0.83, 0.81] });
  put(scene, Y, dust, under(c, -4, -23, 28, -24, 27), shears, block); let was = '';
  const update = t => {
    front = mix(-30, 34, smooth(0, 0.34, t)); xc = t < 0.36 ? -40 : mix(-34, gone, smooth(0.36, 0.84, t) * 0.5 + clamp((t - 0.36) / 0.48) * 0.5); const key = front.toFixed(2) + xc.toFixed(2);
    if (key !== was) { was = key; if (f0 === null || (xc !== c0 && front !== f0)) Y.relay(); else if (xc === c0) Y.relay([min(front, f0) - 3, max(front, f0) + 4, LINE - 6, LINE + 6]); else Y.relay([min(xc, c0) - 17, max(xc, c0) + 15, -99, 99]); f0 = front; c0 = xc; settle(); }
    const off = smooth(0.32, 0.38, t); block.position.set(front + off * 14, LINE - off * 3, 0.95 + off * 16); block.rotation.set(-0.5, 0.12 * sin(t * 20) * 0.3, 0); block.visible = t > 0 && t < 0.36;
    const bite = 0.5 + 0.5 * cos((t - 0.36) / 0.48 * TAU * 4), rest = smooth(0.8, 1, t), a = mix(mix(7, 15, bite), 5, rest) * RAD; shears.visible = t > 0.36;
    top.position.set(0, -0.2, 0.9); top.rotation.y = -a; low.position.set(0, 0.75, 0.6); low.rotation.y = a * 0.55;
    // cut through, the shears are laid down on the cloth behind the line
    shears.position.set(mix(xc, REST[0], rest), mix(CUT, REST[1], rest), REST[2] * rest + sin(rest * PI) * 30); shears.rotation.set(-1.45 * rest, 0, (PI + 0.2) * rest);
  };
  return { scene, S: 33, light: [-0.7, -0.3, 0.55], update, pose: t => lerpPose({ at: [0, 3, 0], yaw: 20, tilt: 44, size: 23, focus: [-2, 4, 0.6], ap: 0.13 }, { at: [1, 4.2, 0], yaw: 27, tilt: 44, size: 25, focus: [0, 2.6, 0.7], ap: 0.11 }, smooth(0.3, 0.9, t)) };
}
const REST = [31, 21.5, 2.2]; // where the pivot lies, the points look back along the cut

// ---------------------------------------------------------------- the hand: a needle that takes one stitch from A to B and draws the thread after it
function sew(N, tail, tip, dir, from, bend = 2) {     // the loose thread, from a hole to the eye
  aim(N, tip, dir); const l = hypot(...dir), eye = tip.map((x, i) => x - dir[i] / l * N.userData.eye);
  if (tail) { const mid = from.map((x, i) => mix(x, eye[i], 0.5)), P = spline([[from[0], from[1], from[2] - 1.2], from, [mix(from[0], mid[0], 0.5), mix(from[1], mid[1], 0.5) - bend * 0.7, max(from[2], mid[2] * 0.6) + bend * 0.9], [mid[0], mid[1] - bend, max(from[2] + 1, mid[2]) + bend * 0.6], eye, [eye[0] - dir[0] * 0.3 + 0.5, eye[1] + 0.9, eye[2] - 0.7], [eye[0] - 3.4, eye[1] + 2.6, eye[2] - 2.2]], tail.m); tail.lay(0, k => [...P[k], tail.r, 0.6], tail.tw); }
  return eye;
}

// ---------------------------------------------------------------- 5 canvas: basted down, then pad stitched to the lapel
function padding(c) {
  const scene = new THREE.Scene(), ZC = 1.75, EDGE = 9, ROWS = 5, PER = 9, DY = 4.6, DX = 4.7, silk = linear(c.silk), DONE = 20, RUN = 5;
  const A = [], hole = k => { const r = floor(k / PER), n = k % PER, up = r % 2 ? PER - 1 - n : n; return [-19 + r * DX, -18 + up * DY]; }; for (let k = 0; k < ROWS * PER; k++) A.push(hole(k));
  let tight = () => 0, bulge = [0, 0, 0];
  const dip = (x, y) => { // how far the stitches near this point pull the canvas down
    let z = 0; const r0 = Math.round((x + 19) / DX), n0 = Math.round((y + 18) / DY);
    for (let r = r0 - 1; r <= r0 + 1; r++) for (let n = n0 - 1; n <= n0 + 1; n++) { if (r < 0 || r >= ROWS || n < 0 || n >= PER) continue; const k = r * PER + (r % 2 ? PER - 1 - n : n), a = A[k], q = tight(k); if (q <= 0) continue; for (const s of [0.9, -0.9]) { const d2 = (x - a[0] - s) ** 2 + (y - a[1]) ** 2; z -= 0.85 * q * exp(-d2 / 1.3) + 0.35 * q * exp(-d2 / 7); } }
    const b2 = ((x - bulge[0]) ** 2) / 1.1 + ((y - bulge[1]) ** 2) / 1.4; return z + bulge[2] * exp(-b2);
  };
  const baste = y => { const d = mod(y + 30, 10.5); return min(abs(d), abs(d - 7), abs(d - 10.5)); };
  const roll = x => -((max(0, -x - 6)) ** 2) * 0.012;   // the lapel begins to roll over the hand
  const cloth = sheet(c, { x0: 5, x1: 18, y0: -19, y1: 26, fuzz: 1800, chalk: (x, y) => chalked(x - 40, y + 20) }); // the same piece, and the same chalk line
  const cv = { over: WEAVES.plain, r: 0.4, warp: ['#cbb793', '#c4ae88'], weft: ['#b59f7b', '#8d7860', '#bba683'], twist: -1.2 };
  const canvas = sheet(cv, { x0: -33, x1: EDGE, y0: -19, y1: 33, pitch: 1.62, ppu: 6, r: 0.37, amp: 0.3, kinds: [2, 3], fuzz: 6500, opt: { fr: 0.034, loft: 1.3, stray: 0.45 },
    map: (x, y, z) => [x + (x > EDGE - 1.5 ? 0.35 * hash(y) : 0), y, z + ZC + dip(x, y) + roll(x) - 0.5 * exp(-((x - 5.6) ** 2)) * exp(-(baste(y) ** 2) / 1.2)] });
  const th = new Yarns(ROWS * PER, 30, { plies: 3, sides: 8, fine: 12, sing: 0.5, fuzz: 500, stray: 0.5, fr: 0.014, loft: 0.5, long: 2.4 }), tail = new Yarns(1, 220, { plies: 3, sides: 8, fine: 12, sing: 0.5, fuzz: 160, stray: 0.5, fr: 0.014, loft: 0.5, long: 2.4 }); tail.r = 0.33; tail.tw = -3;
  for (let k = 0; k < ROWS * PER; k++) th.look(k, silk, 1, [1, 0, 0]); tail.look(0, silk, 1, [0.2, 0.9, 0.3]);
  const bst = new Yarns(7, 60, { plies: 3, sides: 8, fuzz: 900, stray: 0.4, fr: 0.022, loft: 0.8 });
  for (let i = 0; i < 7; i++) { bst.look(i, [0.8, 0.79, 0.74], 2, [1, 0, 0]); const y = -30 + i * 10.5, P = spline([[5.6, y - 0.1, ZC - 1.4], [5.6, y + 0.15, ZC + 0.1], [5.75, y + 2, ZC + 1.05], [5.5, y + 5, ZC + 1.05], [5.6, y + 6.85, ZC + 0.1], [5.6, y + 7.1, ZC - 1.4]], 60); bst.lay(i, k => [...P[k], 0.52, 0.6], -2.2); } bst.comb();
  const N = needle(20, 0.36); put(scene, cloth, canvas, th, tail, bst, N, under(c, -2.4, 5, 18, -20, 26)); let was = '', k0 = -9;
  const surf = (x, y) => ZC + 0.45 + dip(x, y) + roll(x);
  const update = t => {
    const at = DONE + clamp(t) * (RUN - 0.32), k = floor(at), f = at - k; const key = at.toFixed(4); if (key === was) return; was = key;
    tight = j => (j < k ? 1 : j === k ? smooth(0.6, 0.98, f) : 0); const a = A[k], push = smooth(0, 0.4, f), pull = smooth(0.4, 0.74, f), home = smooth(0.74, 1, f), z0 = ZC + 0.35 + roll(a[0]);
    const start = [a[0] + 5, a[1], z0 + 3.4], thru = [a[0] - 7.4, a[1], z0 + 0.3], out = [a[0] - 17, a[1] - 5, z0 + 14], b = A[min(k + 1, A.length - 1)], next = [b[0] + 5, b[1], ZC + 0.35 + roll(b[0]) + 3.4];
    let tip, dir; if (f < 0.4) { const low = smooth(0, 0.14, f); tip = [mix(start[0], thru[0], push), a[1], mix(start[2], thru[2], low)]; dir = [-1, 0, mix(-0.5, 0.02, low)]; }
    else if (f < 0.74) { tip = thru.map((x, i) => mix(x, out[i], pull)); dir = [-1, mix(0, -0.42, pull), mix(0.02, 0.95, pull)]; } else { const h = home; tip = out.map((x, i) => mix(x, next[i], h) + (i === 2 ? 9 : 0) * sin(h * PI)); dir = [-1, mix(-0.42, 0, h), mix(0.95, -0.5, h)]; }
    bulge = [a[0], a[1], f < 0.5 ? 1.0 * smooth(0.1, 0.2, f) * (1 - smooth(0.42, 0.55, f)) : 0];
    const l = hypot(...dir), eye = tip.map((x, i) => x - dir[i] / l * N.userData.eye), passed = eye[0] < a[0] - 0.9 && f > 0.3 && f < 0.999;
    const e = j => { const q = A[j]; return [q[0], q[1], surf(q[0], q[1])]; };
    for (let j = 0; j < A.length; j++) {
      if (j > k || (j === k && !passed)) { th.hide(j); continue; }
      const p = j % PER ? e(j - 1) : [A[j][0] - 0.9, A[j][1] - 0.6 * (floor(j / PER) % 2 ? -1 : 1), surf(...A[j])], q = e(j), slack = j === k ? (1 - smooth(0.5, 0.98, f)) * 2.6 : 0, s0 = p[0] - 0.9, s1 = q[0] + 0.9;
      const P = spline([[s0, p[1], surf(s0, p[1]) - 1.5], [s0, p[1], surf(s0, p[1]) - 0.1], [mix(s0, s1, 0.3), mix(p[1], q[1], 0.25) + slack * 0.3, surf(mix(s0, s1, 0.3), mix(p[1], q[1], 0.25)) + 0.42 + slack], [mix(s0, s1, 0.7), mix(p[1], q[1], 0.75) - slack * 0.3, surf(mix(s0, s1, 0.7), mix(p[1], q[1], 0.75)) + 0.42 + slack], [s1, q[1], surf(s1, q[1]) - 0.1], [s1, q[1], surf(s1, q[1]) - 1.5]], 30);
      th.lay(j, n => [...P[n], 0.33, 0.6], -3);
    }
    const org = passed ? A[k] : A[max(0, k - 1)]; sew(N, tail, tip, dir, [org[0] - 0.9, org[1], surf(org[0] - 0.9, org[1])], mix(2.4, 0.5, f < 0.4 ? 0 : pull)); if (Math.abs(k - k0) > 1) canvas.relay(); else for (const j of new Set([k, k0])) canvas.relay([A[j][0] - 6, A[j][0] + 6, A[j][1] - 6, A[j][1] + 6]); k0 = k;
    if (!th.combed) { th.len.fill(6); th.comb(); tail.len.fill(20); tail.comb(); th.combed = true; }
  };
  return { scene, S: 34, update, pose: t => { const y = mix(-7.5, 9.5, t); return { at: [-7.5, y, 1.5], yaw: mix(24, 14, t), tilt: 45, size: 25, focus: [-8.5, y, 2.4], ap: 0.12 }; } };
}

// ---------------------------------------------------------------- 6 the buttonhole and the edge. Finished, it is also the first picture of the page
// the line of the slit: along the near side, round the eye, back along the far side. -> [x, y, outward x, outward y, length so far]
function slit(x0, eye, rad, gap, y0) {
  const L = [], a0 = Math.asin(min(1, gap / rad)), xa = eye - rad * cos(a0); let s = 0, p = null; const add = (x, y, nx, ny) => { if (p) s += hypot(x + nx * 0.8 - p[0], y + ny * 0.8 - p[1]); p = [x + nx * 0.8, y + ny * 0.8]; L.push([x, y + y0, nx, ny, s]); };
  for (let k = 0; k <= 60; k++) add(mix(x0, xa, k / 60), -gap, 0.55 * smooth(0.93, 1, k / 60) * -1 * 0, -1);
  for (let k = 0; k <= 80; k++) { const a = mix(-PI + a0, PI - a0, k / 80), e = smooth(0, 0.12, k / 80) * (1 - smooth(0.88, 1, k / 80)); let nx = cos(a) * e, ny = mix(k < 40 ? -1 : 1, sin(a), e); const l = hypot(nx, ny); add(eye + cos(a) * rad, sin(a) * rad, nx / l, ny / l); }
  for (let k = 0; k <= 60; k++) add(mix(xa, x0, k / 60), gap, 0, 1); return L;
}
const along = (L, s) => { let i = 1; while (i < L.length - 1 && L[i][4] < s) i++; const a = L[i - 1], b = L[i], t = clamp((s - a[4]) / (b[4] - a[4] || 1)); return a.map((x, q) => mix(x, b[q], t)); };
// one buttonhole stitch as points: out of the cloth, over the gimp, a purl at the slit
export const purl = (q, wide, z = 0) => { const [x, y, nx, ny] = q, tx = -ny, ty = nx; return [[wide, -0.7, 0], [wide - 0.06, 0.42, 0], [wide * 0.72, 1.02, 0], [1.25, 1.5, 0], [0.55, 1.32, -0.03], [0.02, 0.72, -0.2], [-0.12, 0.2, 0], [0.16, 0.22, 0.42], [0.5, 0.86, 0.6], [0.34, 1.42, 0.5], [-0.05, 1.1, 0.42], [-0.22, 0.45, 0.62]].map(([o, h, t]) => [x + nx * o + tx * t, y + ny * o + ty * t, h + z]); };
function buttonhole(c) {
  const scene = new THREE.Scene(), Y0 = 0.5, X0 = -13, EYE = 4.6, RE = 1.45, E = 14, RF = 2.3, silk = linear(c.silk), L = slit(X0, EYE, RE, 0.42, Y0), total = L.at(-1)[4], n = floor(total / 0.86), PX = E - 2.7, PY = [];
  for (let y = -21.5; y < 30; y += 4.9) PY.push(y);
  let pulled = () => 1;
  const push = (x, y) => { const dy = y - Y0, in_ = smooth(X0 - 1.5, X0 + 1.5, x) * (1 - smooth(EYE - 1, EYE, x)); y += (dy >= 0 ? 1 : -1) * in_ * 0.5 * exp(-abs(dy) / 2.2); const rx = x - EYE, ry = y - Y0, r = hypot(rx, ry) || 1e-3, k = 1.75 * exp(-r / 1.7); return [x + rx / r * k, y + ry / r * k]; };
  const sunk = (x, y) => 2.4 * smooth(0.45, 1, hypot(min(0, x + 2) / 20, (y - Y0) / (y > Y0 ? 26 : 18)) + 0.09 * wave(x * 0.5, 2) + 0.09 * wave(y * 0.5, 5)); // all round it goes down into the cloth of the coat, so it has no border
  const map = (x, y, z, s) => {
    z -= sunk(x, y); if (x < E - 6) { [x, y] = s.warp && s.b - s.a < 45 ? push(x, s.b < 2 ? min(y, Y0 - 0.01) : max(y, Y0 + 0.01)) : push(x, y); }
    const near = (1 - smooth(1.5, 5.2, abs(y - Y0))) * smooth(X0 - 4, X0, x) * (1 - smooth(EYE + 2, EYE + 6, x)); let h = -0.35 * near, i = Math.round((y - PY[0]) / 4.9);
    if (i >= 0 && i < PY.length) { const d2 = ((x - PX) ** 2) / 1.5 + max(0, abs(y - PY[i]) - 0.5) ** 2; h -= 1.0 * pulled(i) * exp(-d2); } h -= 0.22 * exp(-((x - PX) ** 2) / 3);
    const a = (x - E) / RF; if (a <= 0) return [x, y, z + h]; if (a < PI) return [E + sin(a) * (RF + z), y, -RF + cos(a) * (RF + z)]; return [E - (x - E - PI * RF), y, -2 * RF - z];
  };
  const Y = sheet(c, { x0: -22, x1: E + PI * RF + 1, y0: -18, y1: 27, map, refs: x => { const a = clamp((x - E) / RF, 0, PI); return [sin(a), 0, cos(a)]; }, runs: (warp, i) => (warp ? (i > X0 - 0.5 && i < EYE + 1 ? [[-18, Y0], [Y0, 27]] : [[-18, 27]]) : [[-22, E + PI * RF + 1]]), fuzz: 10000, opt: { stray: 0.4 } });
  const S = new Yarns(n + 5, 44, { plies: 3, sides: 9, fine: 13, sing: 0.5, fuzz: 1500, stray: 0.55, loft: 0.45, fr: 0.013, long: 2.4, segs: 7 }), gimp = new Yarns(1, 300, { plies: 3, sides: 12, fine: 9, sing: 0.4 }), P = new Yarns(PY.length, 26, { plies: 3, sides: 9, fine: 13, sing: 0.5, fuzz: 200, stray: 0.5, loft: 0.4, fr: 0.013, long: 2 }), tail = new Yarns(1, 260, { plies: 3, sides: 9, fine: 13, sing: 0.5, fuzz: 260, stray: 0.5, loft: 0.45, fr: 0.013, long: 2.4 }); tail.r = 0.36; tail.tw = -2.8;
  const Q = []; for (let k = 0; k < n; k++) { const q = along(L, (k + 0.5) * total / n); Q.push(q); S.look(k, shade(silk, 0.94 + 0.12 * hash(k, 8)), 1, [-q[3], q[2], 0]); } for (let k = 0; k < 5; k++) S.look(n + k, silk, 1, [1, 0, 0]);
  gimp.look(0, shade(silk, 0.8), 1, [0, 0, 1]); PY.forEach((_, i) => P.look(i, silk, 1, [1, 0, 0])); tail.look(0, silk, 1, [0.1, 0.3, 0.95]);
  const N = needle(21, 0.38), low = under(c, -1.2, -22, E, -18, 27), holed = new THREE.Shape([[-22, -18], [E, -18], [E, 27], [-22, 27]].map(p => new THREE.Vector2(...p))), _ = holed.holes.push(new THREE.Path().absarc(EYE, Y0, 1.75, 0, TAU, true)), pierced = solid(new THREE.ShapeGeometry(holed), { kind: 2, colour: shade(linear(c.warp[0]), 0.25) }); pierced.position.z = -1.2; const loose = new THREE.Group(); loose.add(tail.group, N); put(scene, Y, S, gimp, P, loose, low, pierced);
  let was = '', pkWas = -1;
  const update = t => {
    const key = t.toFixed(4); if (key === was) return; was = key;
    const cord = smooth(0, 0.1, t), at = clamp((t - 0.06) / 0.66) * n, bar = clamp((t - 0.72) / 0.05) * 5, pk = clamp((t - 0.77) / 0.23) * (PY.length - 5) + 0.001;
    gimp.lay(0, (k, u) => { const q = along(L, u * total * cord); return [q[0] + q[2] * 1.0, q[1] + q[3] * 1.0, 0.62, 0.5, 0.6]; }, -1.7);
    const wide = k => 3.35 + 0.22 * (hash(k, 9) - 0.5) - 0.0;
    for (let k = 0; k < n; k++) { const f = clamp(at - k); if (f <= 0) { S.hide(k); continue; } const slack = 1 - smooth(0.2, 1, f), R = spline(purl(Q[k], wide(k)), 44); S.lay(k, j => { const p = R[j], h = sin(j / 43 * PI); return [p[0] + Q[k][2] * slack * h, p[1] + Q[k][3] * slack * h, p[2] + slack * h * 2.4, 0.41, 0.6]; }, -2.8, k); }
    for (let k = 0; k < 5; k++) { if (bar <= k) { S.hide(n + k); continue; } const x = X0 - 0.5 + k * 0.62 - 1.1, R = spline([[x, Y0 - 3.3, -0.8], [x, Y0 - 3.1, 0.6], [x, Y0 - 1.4, 1.55], [x, Y0 + 1.4, 1.55], [x, Y0 + 3.1, 0.6], [x, Y0 + 3.3, -0.8]], 44); S.lay(n + k, j => [...R[j], 0.41, 0.6], -2.8, k); }
    pulled = i => smooth(0, 1, pk + 3 - i); const ip = floor(pk) + 2;
    PY.forEach((y, i) => { if (i > ip) return P.hide(i); const f = pulled(i), R = spline([[PX, y - 0.95, -1.4], [PX, y - 0.78, 0.0], [PX, y - 0.35, 0.62 + (1 - f) * 1.4], [PX, y + 0.35, 0.62 + (1 - f) * 1.4], [PX, y + 0.78, 0.0], [PX, y + 0.95, -1.4]], 26); P.lay(i, j => [...R[j], 0.36, 0.6], -2.8, i); });
    // the needle: over the buttonhole while it is worked, then along the edge, then laid down on the cloth
    const edge = smooth(0.7, 0.79, t), lie = smooth(0.93, 1, t), q = Q[clamp(floor(at), 0, n - 1)], q2 = Q[clamp(floor(at) + 1, 0, n - 1)], f = at % 1, go = 0.5 - 0.5 * cos(f * TAU), qx = mix(q[0], q2[0], f), qy = mix(q[1], q2[1], f);
    const hx = [qx + 9 + go * 4, qy - 5 - go * 3, 9 + go * 5], hd = [0.75, -0.5, 0.42], ex = [PX + 5, PY[min(ip + 1, PY.length - 1)] + 5, 6 + 3 * sin(pk * TAU)], ed = [0.35, 0.85, 0.3], lx = [-11.5, -8.6, 1.15], ld = [-0.92, 0.38, -0.012];
    const m3 = (a, b, k) => a.map((x, i) => mix(x, b[i], k)), tip = m3(m3(hx, ex, edge), lx, lie), dir = m3(m3(hd, ed, edge), ld, lie); if (lie > 0 && lie < 1) tip[2] += sin(lie * PI) * 5;
    aim(N, tip, dir); const l = hypot(...dir), eye = tip.map((x, i) => x - dir[i] / l * N.userData.eye), last = [PX, PY[min(ip, PY.length - 1)] + 0.8, 0.2], from = m3([qx + q[2] * 0.2, qy + q[3] * 0.2, 1.1], last, edge);
    N.visible = t > 0.05; if (t <= 0.05) tail.hide(0); else {
      const air = [from, m3(from, eye, 0.35).map((x, i) => x + [0, -1.6, 1.8][i]), m3(from, eye, 0.7).map((x, i) => x + [0, -1.2, 0.8][i]), eye], still = [from, [E + 1.6, last[1] - 1.5, 0.2], [E + 5, 7, -5], [E + 4.4, -7, -5], [E + 0.8, -13.5, 0.3], [E - 4, -17.6, 1.1], eye];
      const a = spline([[from[0], from[1], -1], ...air, [eye[0] + 0.4, eye[1] + 0.8, eye[2] - 0.7], [eye[0] - 2.5, eye[1] + 2.6, max(1, eye[2] - 2.4)]], 260), b = spline([[from[0], from[1], -1], ...still, [eye[0] + 0.5, eye[1] + 0.8, 1.0], [eye[0] - 3, eye[1] + 3.2, 0.95], [eye[0] - 7, eye[1] + 2.6, 0.95]], 260);
      tail.lay(0, k => [...m3(a[k], b[k], lie), tail.r, 0.6], tail.tw);
    }
    if (pkWas !== pk) { if (pkWas < 0) Y.relay(); else { const a = floor(min(pk, pkWas)) + 2, b = floor(max(pk, pkWas)) + 3; Y.relay([PX - 5, PX + 5, PY[min(a, PY.length - 1)] - 4, (PY[min(b, PY.length - 1)]) + 4]); } pkWas = pk; } if (!S.combed) { S.len.fill(7); S.comb(); P.len.fill(3); P.comb(); tail.len.fill(30); tail.comb(); S.combed = true; }
  };
  // when the camera draws back the thread is cut and the needle takes it out of the picture
  const leave = u => { loose.visible = u < 1; loose.position.set(110 * u, -70 * u, 14 * sin(u * PI)); }; // u 0 to 1
  return { scene, S: 36, update, leave, open(yes, near) { low.visible = !yes && near; pierced.visible = yes; }, hero: { at: [1.5, 0.5, 0], yaw: 24, tilt: 52, size: 27, focus: [3.5, 0.5, 1.2], ap: 0.12 },
    pose: t => { const work = lerpPose({ at: [-6, 0, 0], yaw: -14, tilt: 46, size: 17, focus: [-8, -1, 1.3], ap: 0.13 }, { at: [2, 0.5, 0], yaw: 16, tilt: 42, size: 18, focus: [3, 0, 1.3], ap: 0.13 }, smooth(0.05, 0.7, t)); return lerpPose(work, { at: [4.5, 1.5, 0], yaw: 22, tilt: 40, size: 28, focus: [4, 1, 1.2], ap: 0.12 }, smooth(0.72, 1, t)); } };
}

// ---------------------------------------------------------------- a cloth on its own, for the tiles
function swatch(c) {
  const scene = new THREE.Scene(), fold = (x, y, z) => { const u = y * 0.9 + x * 0.42, h = 3.4 * exp(-((u - 7) ** 2) / 26); return [x, y, z + h]; };
  put(scene, sheet(c, { x0: -26, x1: 26, y0: -22, y1: 34, map: fold, fuzz: 11000 }), under(c, -5, -80, 80, -80, 80));
  return { scene, S: 36, update() {}, pose: () => ({ at: [0, 1, 0.5], yaw: -24, tilt: 42, size: 23, focus: [-1, -2, 0.6], ap: 0.13 }) };
}

// ---------------------------------------------------------------- the lens: depth of field, tone, grain
const LENS = /* glsl */`
uniform sampler2D uC,uD; uniform vec2 uRes; uniform float uNear,uFar,uFocus,uAp,uMax,uStep,uEx; varying vec2 vUv;
float z(vec2 p){ float d=texture2D(uD,p).r; return uNear*uFar/(uFar-d*(uFar-uNear)); }
float coc(float d){ return min(uMax,uAp*abs(1.-uFocus/d)); }
vec3 tone(vec3 x){ x*=.66*uEx; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  float cz=z(vUv),cs=coc(cz); vec3 c=min(texture2D(uC,vUv).rgb,vec3(6.)); float n=1., r=uStep; vec2 px=1./uRes;
  float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832;
  for(int i=0;i<96;i++){ if(r>uMax) break; vec2 p=vUv+vec2(cos(a),sin(a))*px*r; float d=z(p),s=coc(d); if(d>cz) s=min(s,cs*2.); float m=smoothstep(r-.5,r+.5,s); c+=mix(c/n,min(texture2D(uC,p).rgb,vec3(6.)),m); n+=1.; a+=2.39996323; r+=uStep/r; }
  c/=n; vec2 q=vUv-.5; c*=1.-.42*dot(q,q)*1.5; c=tone(c); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.74); c=pow(c,vec3(1./2.2));   // dyed wool is greyer than the curve makes it
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.012; gl_FragColor=vec4(c,1.);
}`;

// The film as a list of moves: from, to, name. A chapter ends on every whole number, and the camera is at rest there
export const LEGS = [
  [0, 0.32, 'coat to buttonhole'], [0.32, 0.64, 'through the buttonhole'], [0.64, 1, 'wool to yarn'],
  [1, 1.36, 'yarn to loom'], [1.36, 1.72, 'down the cloth'], [1.72, 2, 'back to the board'],
  [2, 3, 'pattern'], [3, 3.36, 'down to the chalk'], [3.36, 3.7, 'shears'], [3.7, 4, 'pieces apart'],
  [4, 5, 'to the dummy'], [5, 5.56, 'layers close, down to the lapel'], [5.56, 6, 'pad stitches'],
  [6, 7, 'back, the coat comes together'], [7, 7.42, 'sleeves and collar'], [7.42, 7.7, 'down to the buttonhole'], [7.7, 8, 'buttonhole'], [8, 9, 'back to the coat'],
];
const RISE = 0.35, SINK = [28, 62], SUN = [-0.72, 0.42, 0.5]; // how far it draws back between two near things; the frame sizes between which a sewn close-up sinks into the drawn cloth it lies on
const look = ({ yaw, tilt }) => { const y = yaw * RAD, t = tilt * RAD; return { dir: [sin(t) * sin(y), -sin(t) * cos(y), cos(t)], up: [-cos(t) * sin(y), cos(t) * cos(y), sin(t)] }; };

export class Cloth {
  #r; #c; #p = 0; #raf = 0; #run = 0; #dead = false; #place = [0, 0, 1]; #view = 'auto'; #cloth = { ...FIRST }; #s = {}; #old = []; #ratio; #cap; #fast; #rest = 0; #seen = true; #eye; #slow = 0; #t = 0; #size = [0, 0]; #obs; #calm = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(canvas, { quality = 'auto' } = {}) {
    this.#c = canvas; this.#r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }); this.#r.autoClear = false; this.#r.outputColorSpace = THREE.LinearSRGBColorSpace;
    const dpr = devicePixelRatio || 1; this.#cap = this.#ratio = quality === 'low' ? 1 : Math.min(dpr, quality === 'high' ? 2 : LITE ? 1.75 : 1.5); this.#fast = Math.min(this.#cap, LITE ? 1 : 0.9);
    this.cam = new THREE.PerspectiveCamera(24, 1, 2, 400); this.sun = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 140);
    const M = LITE ? 1024 : 1536; this.map = new THREE.WebGLRenderTarget(M, M, { depthTexture: new THREE.DepthTexture(M, M, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.world = new THREE.Scene();
    this.lens = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uC: { value: null }, uD: { value: null }, uRes: { value: new THREE.Vector2() }, uNear: { value: 1 }, uFar: { value: 1 }, uFocus: { value: 1 }, uAp: { value: 1 }, uMax: { value: 10 }, uStep: { value: 1.7 }, uEx: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: LENS });
    this.quad = new THREE.Scene(); this.quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lens)); this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad.children[0].frustumCulled = false;
    this.#obs = new ResizeObserver(() => this.#ask()); this.#obs.observe(canvas); this.#eye = new IntersectionObserver(e => { this.#seen = e.at(-1).isIntersecting; this.#ask(); }); this.#eye.observe(canvas);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.#dead = true; canvas.dispatchEvent(new Event('lost', { bubbles: true })); });
    this.ready = (async () => { this.#set(7); this.#set(6); this.#set(1).update(0); this.#r.compile(this.world, this.cam); await new Promise(ok => setTimeout(ok, 60)); if (this.#dead) return; this.draw(); this.#warm(); })();
  }
  // the rest of the world is built and compiled while nobody waits for it
  #warm() { const run = ++this.#run; const at = [0.5, 0.8, 1.3, 1.6, 1.9, 2.5, 3.5, 4.6, 5.7, 6.6, 7.8]; let n = 0; const next = () => { if (this.#dead || run !== this.#run) return; if (n >= at.length) { this.#sweep(); return; } this.#shoot(at[n], 48, 48, this.tiny ??= new THREE.WebGLRenderTarget(48, 48), [0, 0, 1]); n++; setTimeout(() => (window.requestIdleCallback ?? setTimeout)(next), 60); }; (window.requestIdleCallback ?? setTimeout)(next); }
  #spec() { const { weave, colour, weight } = this.#cloth; return { over: WEAVES[weave], ...colour, r: 0.43 * (0.9 + (weight - 280) / 1200) }; }
  #set(n) { if (this.#s[n]) return this.#s[n]; const s = this.#s[n] = [null, combing, spinning, weaving, cutting, padding, buttonhole, jacket, swatch, board][n](this.#spec()); if (n !== 8) { s.scene.position.set(...AT[n]); s.scene.visible = false; this.world.add(s.scene); } return s; }
  #drop() { this.map.shot = ''; for (const k in this.#s) { if (k === '1') continue; this.world.remove(this.#s[k].scene); this.#old.push(this.#s[k]); delete this.#s[k]; } }
  #sweep() { for (const s of this.#old.splice(0)) { s.scene.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.uniforms?.uY?.value?.dispose?.(); o.material.dispose(); o.userData.depth?.dispose?.(); } }); s.dispose?.(this.#r); } } // only once the new cloth is ready: the two share their compiled shaders
  #ask() { if (!this.#raf && !this.#dead && this.#seen) this.#raf = requestAnimationFrame(t => { this.#raf = 0; this.#pace(t); this.draw(); }); }
  #pace(t) { const d = t - this.#t; this.#t = t; if (d > 90 || this.steady) { this.#slow = 0; return; } this.#slow = this.#slow * 0.9 + d * 0.1; if (this.#slow > 24 && this.#fast > 0.6) { this.#fast = max(0.6, this.#fast * 0.85); this.#slow = 12; } } // too slow for a while: fewer pixels
  #move() { this.#ratio = this.#fast; clearTimeout(this.#rest); this.#rest = setTimeout(() => { this.#ratio = this.#cap; this.#fast = min(LITE ? 1 : 0.9, this.#cap, this.#fast * 1.1); this.#ask(); }, 180); this.#ask(); }                   // fewer pixels on the way, all of them on arrival
  draw() {
    const c = this.#c, w = c.clientWidth, h = c.clientHeight; if (!w || !h || this.#dead) return; const most = this.#ratio < this.#cap ? 0.5e6 * this.#fast ** 2 : 2.5e6, ratio = min(this.#ratio, sqrt(most / (w * h))), W = Math.round(w * ratio), H = Math.round(h * ratio); // a big window on a sharp screen gets no more pixels than this
    if (this.#size[0] !== W || this.#size[1] !== H) { this.#r.setSize(W, H, false); this.#size = [W, H]; } this.#shoot(this.#p, W, H, null, this.#place); this.drawn?.();
  }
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
    const E = [mix(G[0], e[0], k), mix(G[1], e[1], k), z], at = deep.map((x, i) => mix(x, q.at[i], k)), dir = E.map((x, i) => x - at[i]), y = mix(24, b.yaw, smooth(0, 1, go)) * RAD, m = smooth(G[2] + 9, G[2] - 6, z);
    return { over: z > G[2] - 1.5, glow: smooth(G[2] + 14, G[2] + 3, z), q: { at, dir, up: [-sin(y), cos(y), 0], size: hypot(...dir) * 2 * tan(12 * RAD) * min(1, asp), focus: a.focus.map((x, i) => mix(mix(G[i], x, up ? k : 0), b.focus[i], m)), ap: mix(a.ap, b.ap, m), ex: mix(a.ex, b.ex, m), light: a.light.map((x, i) => mix(x, b.light[i], m)), near: max(0.25, (z - G[2] - 3) * 0.4) } };
  }
  // The film is one move. Each leg begins where the last one ended. Only what the camera can reach is drawn
  #shoot(p, W, H, target, place) {
    if (this.#view === 'swatch') { const s = this.#set(8), q = s.pose(1); s.update(1); return this.#take(s.scene, { ...q, ...look(q), at: q.at.map((x, i) => mix(x, q.focus[i], 0.55)), size: q.size * (LITE ? 0.6 : 0.72), light: SUN }, 'swatch', W, H, target, place); }
    const asp = W / H, run = (k, u) => { const s = this.#set(k); if (s.last !== u) { s.update(u); s.last = u; } return k; }, S = smooth, on = new Set(), near = (n, t) => { on.add(run(n, t)); return this.#stand(n, t); };
    const coat = (name, o = AT[7]) => { const s = this.#set(7); s.scene.position.set(...o); on.add(7); return s.view(name, asp); }, table = name => { const v = this.#set(9).view(name, asp); on.add(9); return { ...v, ...look(v), at: v.at.map((x, i) => x + AT[9][i]), focus: v.focus.map((x, i) => x + AT[9][i]) }; };
    const between = (a, b, k, pair) => { const q = this.#fly(a, b, k); q.size *= 1 + RISE * sin(k * PI); q.pair = pair; return q; };
    let q, over = false, worn = {}, laid = {}, gone = 1;
    if (p < 0.32) { const b = this.#stand(6, 1, this.#set(6).hero, HANG); on.add(run(6, 1)); q = this.#fly(coat('coat', HANG), b, S(0, 0.32, p) * 0.7 + p / 0.32 * 0.3); over = true; }
    else if (p < 0.64) { const u = (p - 0.32) / 0.32, t = clamp((p - 0.46) / 0.22), d = this.#dive(t, S(0, 1, u) * 0.6 + u * 0.4, asp); q = d.q; over = d.over; on.add(run(1, t)); this.#set(1).glow(d.glow); if (over) { on.add(run(6, 1)); coat('coat', HANG); } }
    else if (p < 1) { const t = clamp((p - 0.46) / 0.22), k = S(0.66, 0.9, p); this.#set(1).glow(1); q = between(near(1, t), near(2, clamp((p - 0.72) / 0.26)), k, k > 0 && k < 1 ? [1, 2] : null); if (k >= 1) on.delete(1); }
    else if (p < 2) {
      const f = p - 1, t = clamp((f - 0.16) / 0.46);
      if (f < 0.36) q = between(near(2, 1), near(3, t), S(0, 0.36, f), [2, 3]);
      else { const flat = { ...this.#stand(4, 0, { at: [1, 5, 0], yaw: 8, tilt: 34, size: 23, focus: [1, 5, 0.6], ap: 0.11, ex: 1.15 }) }; on.add(run(4, 0)); if (f < 0.72) { q = this.#fly(near(3, t), flat, S(0.5, 0.72, f)); if (f > 0.55) table('cloth'); } else { q = this.#fly(flat, table('cloth'), S(0.72, 1, f)); if (q.size > 45) on.delete(4); } }
      laid = { open: S(0.78, 1, f) };
    }
    else if (p < 3) { const f = p - 2; q = this.#fly(table('cloth'), table('pattern'), S(0.03, 0.42, f)); laid = { lay: clamp((f - 0.08) / 0.5), chalk: S(0.54, 0.92, f) }; }
    else if (p < 4) {
      const f = p - 3, t = 0.36 + 0.64 * clamp((f - 0.34) / 0.36); laid = { lay: 1, chalk: 1, lift: S(0.02, 0.24, f), cut: f > 0.345, part: S(0.76, 1, f) };
      if (f < 0.36) q = this.#fly(table('pattern'), this.#stand(4, t), S(0.08, 0.36, f)); else if (f < 0.7) { q = this.#stand(4, t); table('pattern'); } else q = this.#fly(this.#stand(4, 1), table('apart'), S(0.7, 0.97, f));
      if (q.size < 60) on.add(run(4, t));
    }
    else if (p < 5) { const f = p - 4; laid = { lay: 1, chalk: 1, lift: 1, cut: true, part: 1 }; const k = S(0.24, 0.74, f); q = this.#fly(this.#fly(table('apart'), table('leave'), S(0.02, 0.42, f)), coat('layers'), k); q.size *= 1 + 0.22 * sin(k * PI); if (f > 0.93) on.delete(9); if (f < 0.12) on.delete(7); worn = { layers: S(0.44, 0.84, f) }; }
    else if (p < 6) { const f = p - 5, t = clamp((f - 0.5) / 0.46); worn = { layers: 1 - S(0.03, 0.34, f) }; q = this.#fly(coat('layers'), this.#stand(5, t), S(0.24, 0.56, f)); if (q.size < 90) on.add(run(5, t)); }
    else if (p < 7) { const f = p - 6; worn = { make: 0, pieces: clamp((f - 0.24) / 0.74) }; q = this.#fly(this.#stand(5, 1), coat('baste'), S(0.03, 0.5, f)); if (q.size < 90) on.add(run(5, 1)); }
    else if (p < 8) { const f = p - 7, t = clamp((f - 0.62) / 0.35); worn = { make: clamp((f - 0.02) / 0.46), done: S(0.9, 0.99, f) }; q = this.#fly(this.#fly(coat('baste'), coat('making'), S(0.02, 0.3, f)), this.#stand(6, t), S(0.42, 0.7, f)); gone = 0; if (q.size < 64) on.add(run(6, t)); }
    else { const f = p - 8; q = this.#fly(this.#stand(6, 1), coat('house'), S(0.02, 0.96, f) * 0.6 + clamp((f - 0.02) / 0.94) * 0.4); gone = S(0, 0.42, f); if (q.size < 64) on.add(run(6, 1)); }
    const size = q.size;
    if (on.has(4)) this.#set(4).scene.position.z = AT[4][2] - 3.4 * S(20, 38, size);
    if (on.has(5)) this.#set(5).scene.position.z = AT[5][2] - 9 * S(26, 64, size);
    if (on.has(6)) { const o = over ? HANG : AT[6], h = this.#set(6); h.scene.position.set(o[0], o[1], o[2] - 4 * S(...SINK, size) - 18 * S(65, 150, size)); h.open(over && p >= 0.32, size <= SINK[0]); h.leave(gone); }
    if (on.has(7)) { const c = this.#set(7); c.stage(worn, { near: size < 45, open: over && p >= 0.32, asp }); c.far(size); }
    if (on.has(9)) this.#set(9).stage(laid, size);
    q.S = 36 * max(1, size / min(1, asp) * max(1, asp * 0.9) / 69);
    for (const k in this.#s) this.#s[k].scene.visible = on.has(+k);
    if (typeof this.#view === 'object') { const v = this.#view, o = AT[v.set ?? 7], put = k => (v[k] ? { [k]: v[k].map((x, i) => x + o[i]) } : {}); q = { ...q, ...v, ...('yaw' in v ? look(v) : {}), ...put('at'), ...put('focus') }; }
    this.#take(this.world, q, p, W, H, target, place);
  }
  // where the named parts are on the canvas now, in CSS pixels, and the points a line to them has to go by
  marks(n) {
    const c = this.#c, w = c.clientWidth, h = c.clientHeight, asp = w / h, k = NEAR[n]?.set ?? (n < 5 ? 9 : 7), s = this.#s[k]; if (!s) return []; const list = NEAR[n]?.at ?? (n < 5 ? s.marks(n, asp) : s.marks({ 5: 'layers', 7: 'baste', 9: 'house' }[n], asp));
    const to = p => { const v = new THREE.Vector3(...p); if (k !== 7) v.add(new THREE.Vector3(...AT[k])); v.project(this.cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; }; return list.map(([id, p, on = 1, via = []]) => [id, ...to(p), on, via.map(to)]);
  }
  #take(scene, q, state, W, H, target, place) {
    const key = target === this.tiny && target ? 'mini' : this.#ratio < this.#cap ? 'fast' : 'rt'; let rt = this[key]; // one for the way, one for arrival: no new memory while scrolling
    if (!rt || rt.width !== W || rt.height !== H) { rt?.depthTexture.dispose(); rt?.dispose(); rt = this[key] = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); }
    const r = this.#r, cam = this.cam, asp = W / H, d = q.size / place[2] / 2 / tan(12 * RAD) / min(1, asp), at = new THREE.Vector3(...q.at); cam.aspect = asp;
    cam.near = min(max(0.5, d * 0.25), q.near ?? 1e3); cam.far = d * 4 + 60; cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] -= place[0]; cam.projectionMatrix.elements[9] -= place[1]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.position.copy(at).addScaledVector(new THREE.Vector3(...q.dir).normalize(), d); cam.up.set(...q.up); cam.lookAt(at); cam.updateMatrixWorld(); scene.updateMatrixWorld();
    const only = c => q.pair?.forEach(k => { this.#s[k].scene.visible = inRoom(k, c); }); // on the way between two chapters, draw each only while it is in the picture (or in the lamp's)
    const L = LIGHT, S = q.S ?? 36, sun = this.sun; L.uL.value.set(...q.light).normalize(); L.uPx.value = 2 * tan(12 * RAD) / H;
    Object.assign(sun, { left: -S, right: S, top: S, bottom: -S, near: 1, far: S * 4 }); sun.position.copy(at).addScaledVector(L.uL.value, S * 2); sun.up.set(0, 0, 1); sun.lookAt(at); sun.updateMatrixWorld(); sun.updateProjectionMatrix();
    L.uShM.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse); L.uShR.value = 0.62 / (2 * S); L.uShZ.value = S * 4; L.uSh.value = null; const map = this.map, shot = [state, ...q.at].join();
    if (map.shot !== shot) { map.shot = shot; only(sun); const kept = []; scene.traverseVisible(o => { if (o.isMesh) kept.push([o, o.material]); }); kept.forEach(([o]) => { if (o.userData.depth) { o.material = o.userData.depth; const s = o.geometry.userData.shade; if (s) o.geometry.setDrawRange(...s[0]); } else o.visible = false; });
      r.setRenderTarget(map); r.clear(); r.render(scene, sun); kept.forEach(([o, m]) => { o.material = m; o.visible = true; const s = o.geometry.userData.shade; if (s) o.geometry.setDrawRange(...s[1]); }); }
    L.uSh.value = map.depthTexture; only(cam);
    r.setRenderTarget(rt); r.setClearColor(new THREE.Color(0.016, 0.021, 0.024), 1); r.clear(); r.render(scene, cam);
    const u = this.lens.uniforms, v = new THREE.Vector3(...q.focus).applyMatrix4(cam.matrixWorldInverse), base = min(W, H); u.uC.value = rt.texture; u.uD.value = rt.depthTexture; u.uRes.value.set(W, H); u.uNear.value = cam.near; u.uFar.value = cam.far; u.uFocus.value = -v.z; u.uAp.value = q.ap * base; u.uEx.value = q.ex ?? 1; u.uMax.value = base * min(0.016, q.ap * 0.16); u.uStep.value = this.#ratio < this.#cap ? 2.6 : (LITE ? 2.2 : 1.7) * max(1, (base / 900) ** 2); // a wider blur on a bigger stage, never more samples of it
    r.setRenderTarget(target); r.setClearColor(0, 1); r.clear(); r.render(this.quad, this.flat); r.setRenderTarget(null);
  }
  set(part) { // { weave, colour, weight } in any mix, or the id of a cloth in data.mjs
    const c = typeof part === 'string' ? CLOTHS.find(x => x.id === part) : part; const { weave, colour, weight } = { ...this.#cloth, ...c }; if (JSON.stringify([weave, colour, weight]) === JSON.stringify([this.#cloth.weave, this.#cloth.colour, this.#cloth.weight])) return this;
    this.#cloth = { weave, colour, weight }; this.#drop(); this.#ask(); this.#warm(); return this;
  }
  making(p) { p = clamp(+p || 0, 0, 9); if (this.#calm.matches) p = Math.round(p); if (p !== this.#p) { this.#p = p; this.#move(); } return this; }
  view(v = 'auto') { this.#view = v; this.#ask(); return this; }
  place(x, y, scale) { if (this.#place.join() !== [x, y, scale].join()) { this.#place = [x, y, scale]; this.#ask(); } return this; }
  get info() { return { ratio: this.#ratio, triangles: this.#r.info.render.triangles, p: this.#p }; }
  async still(W, H, { p = 0, view = null, type = 'image/webp', quality = 0.86 } = {}) {
    await this.ready; const t = new THREE.WebGLRenderTarget(W, H), was = this.#view; this.#view = view ?? was; this.#shoot(p, W, H, t, [0, 0, 1]); this.#view = was;
    const px = new Uint8Array(W * H * 4), c = document.createElement('canvas'); this.#r.readRenderTargetPixels(t, 0, 0, W, H, px); t.dispose(); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H);
    for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0); this.#ask(); return new Promise(ok => c.toBlob(ok, type, quality));
  }
  dispose() { this.#dead = true; cancelAnimationFrame(this.#raf); this.#obs.disconnect(); this.#eye.disconnect(); clearTimeout(this.#rest); this.#drop(); this.#sweep(); for (const k of ['rt', 'fast', 'mini', 'tiny']) this[k]?.dispose(); this.map.dispose(); this.lens.dispose(); this.#r.dispose(); }
}
