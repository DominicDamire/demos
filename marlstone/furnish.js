// What stands in each flat. The top half is fittings any flat can use, the bottom half is the four flats.
// Inside k.on(...) x runs along the wall, y is up and z comes out into the room.
import * as THREE from 'three';
import { cyl, lathe, tube, loft, pleats } from './flat.js';
import { HEIGHT as H0 } from './layouts.mjs';
import { lobby } from './lobby.js';

const P2 = Math.PI / 2, rnd = Math.round;
const lie = (k, w, d, mat, x, y, z, holes, dens = 1) => k.plane(w, d, mat, k.m.clone().multiply(new THREE.Matrix4().makeRotationX(-P2).setPosition(x - w / 2, y, z + d / 2)), holes, dens);
const stand = (k, w, h, mat, x, y, z, holes) => k.plane(w, h, mat, k.m.clone().multiply(new THREE.Matrix4().makeTranslation(x - w / 2, y, z)), holes);
const rod = (k, len, r, mat, x, y, z, axis = 'x') => k.add(cyl(r, len, 14), mat, x, y, z, axis === 'z' ? P2 : 0, 0, axis === 'x' ? P2 : 0);

// ---- small fixed things ----
function socket(k, x, y = 0.45, z = 0) {
  k.b(0.146, 0.086, 0.009, 'plastic', x, y - 0.043, z + 0.0045, 0.003);
  for (const s of [-1, 1]) {
    k.b(0.014, 0.022, 0.005, 'plastic', x + s * 0.012, y + 0.012, z + 0.01, 0.0015);
    k.b(0.006, 0.01, 0.001, 'dark', x + s * 0.04, y + 0.008, z + 0.0093, 0.0002); for (const q of [-1, 1]) k.b(0.009, 0.005, 0.001, 'dark', x + s * 0.04 + q * 0.011, y - 0.014, z + 0.0093, 0.0002);
  }
}
function lightSwitch(k, x, n = 1, y = 1.1) { k.b(0.086, 0.086, 0.008, 'plastic', x, y - 0.043, 0.004, 0.003); for (let i = 0; i < n; i++) k.b(0.022, 0.034, 0.006, 'plastic', x + (i - (n - 1) / 2) * 0.026, y - 0.017, 0.009, 0.0015); }
const roomSwitch = (k, room, side, c, n) => k.on(room, side, c, () => lightSwitch(k, 0, n), false);
const sockets = (k, room, list) => list.forEach(([side, c, y]) => k.on(room, side, c, () => socket(k, 0, y), false));
function downlights(k, room, pts, power = 1) {
  for (const [x, z] of pts) k.in(room, x, z, 0, () => { k.add(lathe([[0.046, -0.004], [0.05, -0.007], [0.044, 0], [0.03, 0.0]].reverse(), 28), 'plastic', 0, H0, 0); k.add(cyl(0.036, 0.003, 24), 'glow', 0, H0 - 0.003, 0); k.lamp(0, H0 - 0.05, 0, power, '#ffdcb4', 0.035); }, false);
}
function alarm(k, room, x, z) { k.in(room, x, z, 0, () => { k.add(cyl(0.055, 0.03, 32, 0.05), 'plastic', 0, H0 - 0.015, 0); k.add(cyl(0.02, 0.008, 20), 'plastic', 0, H0 - 0.033, 0); }, false); }
function vent(k, room, side, c) { k.on(room, side, c, () => { k.b(0.16, 0.16, 0.012, 'plastic', 0, 2.2, 0.006, 0.004); for (let i = 0; i < 6; i++) k.b(0.12, 0.005, 0.003, 'dark', 0, 2.222 + i * 0.021, 0.0115, 0.0005); }, false); }
function curtains(k, room, side, c, w, { mat = 'curtain', l = 0.42, r = 0.42 } = {}) { // full height, stacked back at the ends of the glass, on a ceiling track
  k.on(room, side, c, () => {
    k.b(w - 0.02, 0.018, 0.03, 'trim', 0, H0 - 0.018, 0.13, 0.002, 0.4);
    for (const [x, q] of [[-w / 2 + 0.03 + l / 2, l], [w / 2 - 0.03 - r / 2, r]]) if (q) k.add(pleats(q, H0 - 0.03, k.rnd), mat, x, 0.012, 0.13);
  }, false);
}
function rollerBlind(k, room, side, c, w, drop = 0.45, mat = 'blind') {
  k.on(room, side, c, () => { rod(k, w - 0.05, 0.02, mat, 0, 2.66, 0.05); k.b(w - 0.06, drop, 0.003, mat, 0, 2.66 - drop, 0.068, 0.001, 0.2); k.b(w - 0.06, 0.022, 0.012, 'trim', 0, 2.64 - drop, 0.068, 0.004); }, false);
}
function picture(k, room, side, c, y, w, h, art, frame = 'oak', mount = 0.045) { // y is the middle
  k.on(room, side, c, () => {
    const t = 0.018, W = w + 2 * (mount + t), H = h + 2 * (mount + t);
    for (const s of [-1, 1]) { k.b(t, H, 0.024, frame, s * (W - t) / 2, y - H / 2, 0.012, 0.002); k.b(W - 2 * t, t, 0.0235, frame, 0, y + (s < 0 ? -H / 2 : H / 2 - t), 0.012, 0.002); }
    if (mount) k.add(new THREE.PlaneGeometry(W - 2 * t, H - 2 * t, 3, 3), 'paper', 0, y, 0.011);
    k.add(new THREE.PlaneGeometry(w, h, 3, 3), art, 0, y, 0.0125);
  }, false);
}
function mirror(k, x, y, w, h, { round, frame = 'black' } = {}) { // y is the middle; call inside k.on
  if (round) { k.add(cyl(w / 2 + 0.008, 0.02, 64), frame, x, y, 0.01, P2); k.add(new THREE.CircleGeometry(w / 2, 64), 'mirror', x, y, 0.0212); } else { k.b(w + 0.016, h + 0.016, 0.02, frame, x, y - h / 2 - 0.008, 0.01, 0.003); k.add(new THREE.PlaneGeometry(w, h), 'mirror', x, y, 0.0212); }
  k.mirrors.push({ M: k.m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, 0.0225)), w, h, round: !!round, room: k.room });
}
export function rug(k, room, x, z, w, d, mat = 'rug', ry = 0) { k.in(room, x, z, ry, () => { k.b(w, 0.006, d, mat, 0, 0.001, 0, 0.0025, 0.6); lie(k, w - 0.005, d - 0.005, mat, 0, 0.0075, 0); }, false); }

// ---- lamps ----
export function tableLamp(k, x, y, z, { s = 1, base = 'ceramicWarm', power = 1.4 } = {}) {
  k.add(lathe([[0, 0], [0.062, 0], [0.066, 0.008], [0.05, 0.03], [0.075, 0.09], [0.07, 0.15], [0.035, 0.2], [0.014, 0.215], [0.012, 0.25]].map((p) => [p[0] * s, p[1] * s])), base, x, y, z);
  k.add(cyl(0.115 * s, 0.18 * s, 40, 0.09 * s, true), 'shade', x, y + 0.33 * s, z); k.add(new THREE.SphereGeometry(0.028 * s, 16, 12), 'glow', x, y + 0.31 * s, z); k.lamp(x, y + 0.31 * s, z, power, '#ffc98f', 0.03);
}
function floorLamp(k, x, z, mat = 'black') {
  k.add(cyl(0.14, 0.02, 40), mat, x, 0.01, z); k.add(cyl(0.01, 1.42, 14), mat, x, 0.73, z); k.add(cyl(0.2, 0.26, 44, 0.16, true), 'shade', x, 1.52, z);
  k.add(new THREE.SphereGeometry(0.035, 16, 12), 'glow', x, 1.5, z); k.lamp(x, 1.5, z, 2.4, '#ffc98f', 0.04);
}
function pendant(k, room, x, z, { y = 1.6, r = 0.21, mat = 'pendant', power = 2.4, shape = 'dome' } = {}) {
  k.in(room, x, z, 0, () => {
    k.add(cyl(0.05, 0.025, 28), mat, 0, H0 - 0.0125, 0); k.add(cyl(0.0035, H0 - 0.02 - y - r * 0.7, 8), 'black', 0, (H0 - 0.02 + y + r * 0.7) / 2, 0);
    if (shape === 'dome') { const p = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * P2 * 0.94 + 0.08; p.push([Math.sin(a) * r, Math.cos(a) * r * 0.72]); } k.add(lathe(p.concat([...p].reverse().map(([a, b]) => [a * 0.975, b - 0.004])), 48), mat, 0, y, 0); k.add(new THREE.SphereGeometry(0.036, 18, 12), 'glow', 0, y + r * 0.28, 0); } else { k.add(new THREE.SphereGeometry(r, 40, 24), 'globe', 0, y + r * 0.2, 0); k.add(cyl(0.03, 0.05, 20), mat, 0, y + r * 1.2, 0); }
    k.lamp(0, shape === 'dome' ? y + 0.02 : y - r, 0, power, '#ffcf9c', 0.04);
  }, false);
}

// ---- joinery ----
function front(k, w, h, x, y, z, mat, { style = 'shaker', handle = 'bar', hw = 'brass', at = 'side', hs = 1 } = {}) { // one door or drawer face, 20 mm thick
  if (style === 'shaker' && h > 0.17) { const s = 0.062; k.b(w - 2 * s, h - 2 * s, 0.012, mat, x, y + s, z + 0.006, 0.001, 0.12); for (const q of [-1, 1]) { k.b(s, h, 0.021, mat, x + q * (w - s) / 2, y, z + 0.0105, 0.0015); k.b(w - 2 * s, s, 0.0208, mat, x, q < 0 ? y : y + h - s, z + 0.0104, 0.0015); } } else k.b(w, h, 0.02, mat, x, y, z + 0.01, 0.0018);
  const f = z + 0.021;
  if (handle === 'none') return;
  const top = at === 'top', hx = top ? x : x + hs * (w / 2 - 0.032), hy = top ? y + h - Math.min(0.05, h / 2) : at === 'low' ? y + 0.11 : at === 'mid' ? y + h / 2 : y + h - 0.11;
  if (handle === 'knob') { k.add(lathe([[0, 0], [0.007, 0], [0.006, 0.014], [0.014, 0.02], [0.015, 0.026], [0.01, 0.031], [0, 0.032]], 24), hw, hx, hy, f - 0.001, P2); return; }
  const L = top ? Math.min(0.16, w * 0.5) : 0.16; rod(k, L, 0.0052, hw, hx, hy, f + 0.028, top ? 'x' : 'y'); for (const q of [-1, 1]) rod(k, 0.028, 0.004, hw, hx + (top ? q * L * 0.36 : 0), hy + (top ? 0 : q * L * 0.36), f + 0.014, 'z');
}
function kitchen(k, room, side, c, units, o = {}) {
  const st = { style: 'shaker', handle: 'bar', hw: 'brass', ...o }, W = units.reduce((a, u) => a + u[1], 0), g = 0.0016, D = 0.56, wt = 'worktop';
  k.on(room, side, c, () => {
    let x = -W / 2; const run = [];
    for (const [t, w] of units) {
      const m = x + w / 2, f = (h, y, opt, mat = 'front', ww = w, xx = m) => front(k, ww - 2 * g, h - 2 * g, xx, y + g, D, mat, { ...st, ...opt });
      k.b(w, 0.1, 0.018, t === 'gap' ? 'dark' : 'plinth', m, 0, D - 0.05, 0.001);
      if (t === 'tall') { k.b(w - 0.002, 2.07, D, 'front', m, 0.1, D / 2, 0.001, 0.25); f(0.76, 0.1, { hs: -1 }); f(1.31, 0.86, { hs: -1, at: 'low' }); x += w; continue; }
      if (t === 'larder') { k.b(w - 0.002, 2.07, D, 'front', m, 0.1, D / 2, 0.001, 0.25); for (const s of [-1, 1]) { f(0.76, 0.1, { hs: -s }, 'front', w / 2, m + s * w / 4); f(1.31, 0.86, { hs: -s, at: 'low' }, 'front', w / 2, m + s * w / 4); } x += w; continue; }
      if (t === 'ovens') { k.b(w - 0.002, 2.07, D, 'front', m, 0.1, D / 2, 0.001, 0.25); f(0.6, 0.1, { at: 'top' }); oven(k, w, m, 0.71, D); oven(k, w, m, 1.31, D, 0.4); f(0.45, 1.72, { at: 'low', hs: -1 }); x += w; continue; }
      run.push([x, w]); const wet = t === 'sink'; k.b(w - 0.002, wet ? 0.58 : 0.77, D - 0.002, 'carcass', m, 0.1, (D - 0.002) / 2, 0.001, 0.25); // the bowl hangs in the open top of its unit
      if (wet) for (const s of [-1, 1]) k.b(0.018, 0.19, D - 0.002, 'carcass', m + s * (w / 2 - 0.01), 0.68, (D - 0.002) / 2, 0.001);
      if (t === 'drawers') { f(0.3, 0.1, { at: 'top' }); f(0.28, 0.4, { at: 'top' }); f(0.19, 0.68, { at: 'top' }); } else if (t === 'oven') { oven(k, w, m, 0.27, D); f(0.17, 0.1, { handle: 'none' }); } else if (w > 0.65) for (const s of [-1, 1]) f(0.77, 0.1, { hs: -s }, 'front', w / 2, m + s * w / 4); else f(0.77, 0.1, { hs: t === 'doorR' ? 1 : -1 });
      if (t === 'oven') hob(k, m, 0.905, 0.3);
      x += w;
    }
    // worktop over every run of low units, with a hole for the sink
    const a = Math.min(...run.map((r) => r[0])), b = Math.max(...run.map((r) => r[0] + r[1])), w = b - a, mid = (a + b) / 2, sk = units.reduce((s, u) => (s.hit ? s : u[0] === 'sink' ? { hit: 1, x: s.x + u[1] / 2 } : { x: s.x + u[1] }), { x: -W / 2 }), d = 0.62, sw = 0.46, sd = 0.38, sz = 0.315;
    lie(k, w, d, wt, mid, 0.905, d / 2, sk.hit ? [[sk.x - a - sw / 2, d - sz - sd / 2, sk.x - a + sw / 2, d - sz + sd / 2]] : []);
    k.b(w, 0.034, 0.02, wt, mid, 0.8705, d - 0.01, 0.002); for (const e of [a, b]) k.b(0.02, 0.034, d - 0.021, wt, e + (e === a ? 0.01 : -0.01), 0.8705, (d - 0.021) / 2, 0.002); for (const [p, q] of sk.hit ? [[a + 0.025, sk.x - sw / 2 - 0.02], [sk.x + sw / 2 + 0.02, b - 0.025]] : [[a + 0.025, b - 0.025]]) if (q > p) k.b(q - p, 0.004, d - 0.07, 'dark', (p + q) / 2, 0.8675, d / 2 - 0.02, 0.001);
    if (sk.hit) sink(k, sk.x, 0.905, sz, sw, sd, st.tap || st.hw);
    const up = o.up || []; stand(k, w, o.splash || 0.545, 'splashtile', mid, 0.905, 0.007); // tiles, then wall units
    for (const [t, ux, uw] of up) {
      if (t === 'shelf') { for (const y of [1.5, 1.86]) { k.b(uw, 0.028, 0.22, 'shelf', ux, y, 0.11, 0.003); } continue; }
      const h = 0.72, y = 1.45, dd = 0.32; k.b(uw - 0.002, h, dd, 'carcass2', ux, y, dd / 2, 0.001, 0.2); const n = uw > 0.65 ? 2 : 1;
      for (let i = 0; i < n; i++) front(k, uw / n - 2 * g, h - (t === 'hood' ? 0.06 : 0) - 2 * g, ux + (n > 1 ? (i - 0.5) * uw / 2 : 0), y + g + (t === 'hood' ? 0.06 : 0), dd, 'front2', { ...st, at: 'low', hs: n > 1 ? (i ? -1 : 1) : (t === 'R' ? 1 : -1) });
      if (t === 'hood') { k.b(uw - 0.01, 0.055, 0.02, 'steel', ux, y, dd + 0.01, 0.002); k.b(uw - 0.06, 0.004, 0.24, 'steel', ux, y - 0.004, 0.17, 0.001); }
      k.b(uw - 0.08, 0.006, 0.016, 'glow', ux, y - 0.006, 0.06, 0.001); k.lamp(ux, y - 0.03, 0.1, 0.5, '#ffd9ae', 0.02);
    }
  });
}
function oven(k, w, x, y, z, h = 0.6) {
  const W = w - 0.008; k.b(W, h - 0.12, 0.022, 'blackglass', x, y + 0.004, z + 0.011, 0.003); k.b(W, 0.108, 0.022, 'steel', x, y + h - 0.112, z + 0.011, 0.002);
  k.b(W - 0.12, h - 0.26, 0.001, 'dark', x, y + 0.06, z + 0.0224, 0.0003); rod(k, W - 0.08, 0.008, 'steel', x, y + h - 0.16, z + 0.062); for (const s of [-1, 1]) rod(k, 0.04, 0.006, 'steel', x + s * (W / 2 - 0.08), y + h - 0.16, z + 0.042, 'z');
  for (const s of [-1, 1]) { k.add(cyl(0.02, 0.024, 28), 'steel', x + s * 0.2, y + h - 0.058, z + 0.033, P2); k.b(0.002, 0.014, 0.001, 'dark', x + s * 0.2, y + h - 0.055, z + 0.0455, 0.0002); } k.b(0.14, 0.036, 0.001, 'blackglass', x, y + h - 0.076, z + 0.0225, 0.0003);
}
function hob(k, x, y, z) { k.b(0.58, 0.006, 0.51, 'blackglass', x, y + 0.0004, z, 0.002); for (const [a, b, r] of [[-0.15, -0.12, 0.09], [0.15, -0.12, 0.075], [-0.15, 0.11, 0.075], [0.15, 0.11, 0.1]]) k.add(new THREE.RingGeometry(r - 0.0015, r, 48), 'steel', x + a, y + 0.0068, z + b, -P2); }
function sink(k, x, y, z, w, d, hw) {
  k.add(loft([[w + 0.03, d + 0.03, -0.002, 9], [w, d, -0.003, 9], [w - 0.012, d - 0.012, -0.02, 8], [w - 0.03, d - 0.03, -0.17, 7], [w - 0.1, d - 0.1, -0.19, 5], [0.08, 0.08, -0.194, 2]], 56), 'steel', x, y, z); k.add(cyl(0.032, 0.004, 24), 'chrome', x, y - 0.191, z);
  const tz = z - d / 2 - 0.05; k.add(cyl(0.024, 0.045, 24), hw, x, y + 0.022, tz);
  k.add(tube([[x, y + 0.03, tz], [x, y + 0.26, tz], [x, y + 0.33, tz + 0.035], [x, y + 0.352, tz + 0.1], [x, y + 0.33, tz + 0.165], [x, y + 0.27, tz + 0.19]], 0.011, 60, 14), hw); k.add(tube([[x + 0.02, y + 0.03, tz], [x + 0.045, y + 0.035, tz], [x + 0.1, y + 0.06, tz]], 0.005, 16), hw);
}
function wardrobe(k, room, side, c, w, { h = 2.3, d = 0.6, n = rnd(w / 0.5), mat = 'wardrobe', style = 'shaker', handle = 'bar', hw = 'brass' } = {}) {
  k.on(room, side, c, () => { k.b(w, 0.07, d - 0.06, mat, 0, 0, (d - 0.06) / 2, 0.001); k.b(w, h - 0.07, d - 0.02, mat, 0, 0.07, (d - 0.02) / 2, 0.002, 0.25); const q = w / n; for (let i = 0; i < n; i++) front(k, q - 0.004, h - 0.08, -w / 2 + (i + 0.5) * q, 0.075, d - 0.02, mat, { style, handle, hw, at: 'mid', hs: i % 2 ? -1 : 1 }); });
}
function chest(k, room, side, c, w, h, d, rows, cols, mat, o = {}, top) {
  k.on(room, side, c, () => {
    const leg = o.leg ?? 0.12; k.b(w, h - leg - 0.02, d - 0.02, mat, 0, leg, (d - 0.02) / 2 + 0.005, 0.002); k.b(w + 0.012, 0.02, d + 0.01, o.top || mat, 0, h - 0.02, d / 2 + 0.005, 0.003); lie(k, w + 0.006, d + 0.004, o.top || mat, 0, h + 0.0006, d / 2 + 0.005);
    const q = w / cols, r = (h - leg - 0.02) / rows; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) front(k, q - 0.005, r - 0.005, -w / 2 + (i + 0.5) * q, leg + j * r + 0.0025, d - 0.018, mat, { style: 'slab', handle: 'knob', hw: 'brass', at: r > 0.4 ? 'side' : 'top', hs: i % 2 ? -1 : 1, ...o });
    for (const s of [-1, 1]) for (const z of [0.05, d - 0.06]) k.add(cyl(0.012, leg, 14, 0.017), o.legs || 'legs', s * (w / 2 - 0.06), leg / 2, z); top?.();
  });
}
function shelves(k, room, side, c, w, d, ys, mat = 'shelf', fill) { k.on(room, side, c, () => { for (const y of ys) { k.b(w, 0.026, d, mat, 0, y, d / 2, 0.003); for (const s of [-1, 1]) k.b(0.02, 0.1, d * 0.7, 'black', s * (w / 2 - 0.12), y - 0.1, d * 0.35, 0.002); } fill?.(); }); }
function desk(k, room, side, c, w, d = 0.55, mat = 'oak') { k.on(room, side, c, () => { k.b(w, 0.026, d, mat, 0, 0.714, d / 2 + 0.02, 0.003); lie(k, w - 0.004, d - 0.004, mat, 0, 0.7408, d / 2 + 0.02); for (const s of [-1, 1]) { for (const z of [0.06, d - 0.02]) k.b(0.03, 0.714, 0.03, 'black', s * (w / 2 - 0.05), 0, z, 0.002); k.b(0.03, 0.03, d - 0.11, 'black', s * (w / 2 - 0.05), 0.6838, d / 2 + 0.02, 0.002); } tableLamp(k, -w / 2 + 0.17, 0.741, 0.16, { s: 0.9 }); }); }
function tv(k, room, side, c, w = 1.23, y = 0.98) { k.on(room, side, c, () => { const h = w * 0.565; k.b(w, h, 0.028, 'black', 0, y, 0.045, 0.003); k.b(w * 0.5, h * 0.5, 0.03, 'black', 0, y + h * 0.2, 0.016, 0.002); k.add(new THREE.PlaneGeometry(w - 0.014, h - 0.018, 4, 3), 'screen', 0, y + h / 2 + 0.002, 0.0595); }, false); }
function bed(k, room, side, c, { id = 'bed_double', w = 1.5, hh = 1.12, n = 5, extra } = {}) {
  k.on(room, side, c, () => {
    const q = (w + 0.12) / n; for (let i = 0; i < n; i++) k.b(q - 0.004, hh - 0.1, 0.075, 'head', -(w + 0.12) / 2 + (i + 0.5) * q, 0.1, 0.045, 0.022, 0.16); k.b(w + 0.08, 0.1, 0.04, 'black', 0, 0, 0.035);
    k.place(id, 0, 0, 0.0835, 0, { back: true, mats: { sheet: 'sheet', base: 'base', duvet: 'duvet', throw: 'throw', pillow2: 'pillow2', cushA: 'cushA', legs: 'legs' } }); extra?.(); // pillows are part of the model: soft.py leans them on this headboard
  });
}
function nightstand(k, room, side, c, top) { k.on(room, side, c, () => { const w = 0.42, h = 0.5; k.b(w, 0.3, 0.36, 'night', 0, 0.18, 0.2, 0.004); k.b(w + 0.02, 0.018, 0.38, 'night', 0, 0.48, 0.2, 0.004); for (const y of [0.186, 0.335]) front(k, w - 0.02, 0.14, 0, y, 0.38, 'night', { style: 'slab', handle: 'knob', at: 'top' }); for (const s of [-1, 1]) for (const z of [0.05, 0.34]) k.add(cyl(0.01, 0.18, 12, 0.015), 'legs', s * 0.17, 0.09, z); lie(k, w + 0.01, 0.37, 'night', 0, 0.4985, 0.2); tableLamp(k, 0.04, h - 0.001, 0.16); top?.(); }); }
export const book = (k, x, y, z, w, d, h, mat, ry = 0) => { k.at(x, y, z, ry, () => { k.b(w, h, d, mat, 0, 0, 0, 0.0015); k.b(w - 0.008, h - 0.006, 0.004, 'paper', 0.002, 0.003, d / 2 - 0.0005, 0.0005); }); };

// ---- bathroom ----
function tub(k, room, side, c, { w = 1.7, d = 0.75, screen = 1, taps = 1, panel = 'tilePanel', hw = 'chrome' } = {}) { // taps: which end
  k.on(room, side, c, () => {
    const h = 0.55, z = d / 2, o = [[w, d, h - 0.045, 40], [w, d, h - 0.006, 40], [w - 0.012, d - 0.012, h, 40], [w - 0.13, d - 0.13, h, 7], [w - 0.15, d - 0.15, h - 0.012, 6], [w - 0.2, d - 0.2, h - 0.12, 5], [w - 0.36, d - 0.27, 0.19, 4.5], [w - 0.5, d - 0.36, 0.145, 4], [0.1, 0.08, 0.138, 2]];
    k.add(loft(o, 96), 'ceramic', 0, 0, z); stand(k, w, h - 0.045, panel, 0, 0, d - 0.018); k.b(w, h - 0.05, 0.02, 'dark', 0, 0, d - 0.04, 0.001, 0.4);
    const tx = taps * (w / 2 - 0.33); k.add(cyl(0.026, 0.004, 28), hw, tx, 0.147, z); k.add(cyl(0.03, 0.008, 28), hw, taps * (w / 2 - 0.115), 0.43, z, 0, 0, P2);
    shower(k, taps * (w / 2 - 0.36), hw, true);
    if (screen) { const sx = taps * (w / 2 - 0.42); k.b(0.8, 1.4, 0.008, 'glassSheet', sx, h + 0.004, d - 0.045, 0.002, 1); k.b(0.02, 1.4, 0.02, hw, taps * (w / 2 - 0.012), h, d - 0.045, 0.002); }
  });
}
function shower(k, x, hw, bath) { // bar valve, riser, round head and hand set on the wall at x
  const y = bath ? 0.95 : 1.05; rod(k, 0.26, 0.017, hw, x, y, 0.055); for (const s of [-1, 1]) { k.add(cyl(0.02, 0.04, 24), hw, x + s * 0.15, y, 0.055, 0, 0, P2); rod(k, 0.05, 0.011, hw, x + s * 0.075, y, 0.028, 'z'); k.add(cyl(0.026, 0.006, 24), hw, x + s * 0.075, y, 0.004, P2); }
  k.add(tube([[x, y + 0.01, 0.055], [x, 2.06, 0.055], [x, 2.13, 0.08], [x, 2.14, 0.16], [x, 2.14, 0.36]], 0.009, 60, 12), hw); k.add(cyl(0.11, 0.012, 48), hw, x, 2.118, 0.36); k.add(cyl(0.1, 0.002, 48), 'steel', x, 2.111, 0.36); k.b(0.012, 0.012, 0.05, hw, x, 1.85, 0.026, 0.002);
  k.add(tube([[x + 0.03, y - 0.015, 0.06], [x + 0.08, y - 0.3, 0.07], [x + 0.12, y - 0.1, 0.08], [x + 0.055, 1.5, 0.09]], 0.006, 60, 10), 'steel'); k.add(cyl(0.011, 0.17, 18), hw, x + 0.045, 1.57, 0.1, 0.15); k.add(cyl(0.045, 0.018, 32, 0.035), hw, x + 0.045, 1.66, 0.12, 1.25); k.b(0.05, 0.02, 0.05, hw, x + 0.02, 1.5, 0.07, 0.003);
}
function showerTray(k, room, side, c, w, d, { open: op = 1, hw = 'chrome', at = 0 } = {}) { k.on(room, side, c, () => { k.b(w, 0.035, d, 'tray', 0, 0, d / 2, 0.008, 0.12); k.add(cyl(0.045, 0.005, 32), hw, 0, 0.036, d * 0.5); shower(k, at, hw); k.b(w * op, 1.95, 0.008, 'glassSheet', -w * (1 - op) / 2, 0.035, d - 0.03, 0.002, 1); k.b(w * op, 0.02, 0.022, hw, -w * (1 - op) / 2, 1.985, d - 0.03, 0.002); if (op < 1) k.b(0.02, 1.95, 0.02, hw, -w / 2 + 0.01, 0.035, d - 0.03, 0.002); }); }
function wc(k, room, side, c, { box = 0.9, plate = 'chrome' } = {}) { // hidden cistern in a tiled ledge
  k.on(room, side, c, () => {
    const b = 0.17; stand(k, box, 1.05, 'tilePanel', 0, 0, b); lie(k, box, b, 'ledge', 0, 1.05, b / 2); k.b(box, 0.02, 0.012, 'ledge', 0, 1.029, b + 0.004, 0.002); for (const s of [-1, 1]) k.plane(b, 1.05, 'tilePanel', k.m.clone().multiply(new THREE.Matrix4().makeRotationY(s * P2).setPosition(s * box / 2, 0, s < 0 ? 0 : b)));
    k.b(0.24, 0.16, 0.012, plate, 0, 0.82, b + 0.006, 0.004); k.b(0.09, 0.1, 0.004, plate, -0.05, 0.85, b + 0.013, 0.002); k.b(0.09, 0.1, 0.004, plate, 0.055, 0.85, b + 0.013, 0.002);
    const z = b + 0.265; k.add(loft([[0.22, 0.44, 0, 3.2, 0, -0.035], [0.23, 0.45, 0.02, 3.2, 0, -0.035], [0.24, 0.46, 0.18, 3, 0, -0.03], [0.32, 0.5, 0.31, 2.7, 0, -0.01], [0.355, 0.525, 0.385, 2.6], [0.36, 0.53, 0.398, 2.6]], 64), 'ceramic', 0, 0, z);
    k.add(loft([[0.355, 0.45, 0.401, 2.6], [0.366, 0.46, 0.406, 2.6], [0.366, 0.46, 0.417, 2.6], [0.355, 0.45, 0.42, 2.6]], 64), 'plastic', 0, 0, z + 0.03); k.add(loft([[0.35, 0.445, 0.422, 2.6], [0.364, 0.458, 0.427, 2.6], [0.362, 0.456, 0.436, 2.6], [0.33, 0.42, 0.444, 2.5]], 64), 'plastic', 0, 0, z + 0.03); for (const s of [-1, 1]) k.add(cyl(0.012, 0.03, 16), plate, s * 0.08, 0.42, b + 0.05, 0, 0, P2);
  });
}
function vanity(k, room, side, c, w, { round, mw = w, mh = 0.75, hw = 'chrome', d = 0.45 } = {}) {
  k.on(room, side, c, () => {
    k.b(w - 0.01, 0.385, d - 0.02, 'vanity', 0, 0.34, (d - 0.02) / 2, 0.003); for (const s of [-1, 1]) k.b(0.018, 0.48, d - 0.02, 'vanity', s * (w / 2 - 0.014), 0.34, (d - 0.02) / 2, 0.003); // open top: the basin hangs into it
    for (const y of [0.342, 0.582]) front(k, w - 0.012, 0.235, 0, y, d - 0.02, 'vanity', { style: 'slab', hw, at: 'top' });
    const y = 0.82, z = d / 2; k.add(loft([[w, d, y, 40], [w, d, y + 0.034, 40], [w - 0.008, d - 0.008, y + 0.038, 40], [w * 0.74, d - 0.17, y + 0.038, 7, 0, 0.035], [w * 0.72, d - 0.19, y + 0.03, 6, 0, 0.035], [w * 0.64, d - 0.25, y - 0.07, 4.5, 0, 0.035], [0.05, 0.05, y - 0.085, 2, 0, 0.035]], 80), 'ceramic', 0, 0, z); k.add(cyl(0.03, 0.006, 24), hw, 0, y - 0.079, z + 0.035);
    k.add(cyl(0.022, 0.1, 24), hw, 0, y + 0.088, 0.06); k.add(tube([[0, y + 0.115, 0.06], [0, y + 0.128, 0.11], [0, y + 0.118, 0.17]], 0.011, 24, 12), hw); k.add(tube([[0, y + 0.138, 0.06], [0, y + 0.16, 0.055], [0, y + 0.178, 0.03]], 0.005, 14), hw);
    k.add(cyl(0.028, 0.11, 28), 'ceramicWarm', w / 2 - 0.07, y + 0.093, 0.07); k.add(cyl(0.006, 0.035, 10), hw, w / 2 - 0.07, y + 0.165, 0.07); k.add(cyl(0.03, 0.09, 28), 'glassSheet', -w / 2 + 0.08, y + 0.083, 0.08); for (const s of [-1, 1]) k.add(cyl(0.005, 0.17, 8), s < 0 ? 'throw' : 'plastic', -w / 2 + 0.08 + s * 0.008, y + 0.125, 0.08, 0, 0, s * 0.16);
    mirror(k, 0, round ? 1.55 : 1.52, mw, round ? mw : mh, { round, frame: hw }); k.b(0.3, 0.035, 0.06, hw, 0, round ? 1.55 + mw / 2 + 0.07 : 2.0, 0.03, 0.004); k.b(0.28, 0.012, 0.045, 'glow', 0, round ? 1.538 + mw / 2 + 0.07 : 1.988, 0.034, 0.003); k.lamp(0, round ? 1.5 + mw / 2 + 0.07 : 1.95, 0.09, 0.7, '#ffdfba', 0.03);
  });
}
function towelRail(k, room, side, c, hw = 'chrome') { k.on(room, side, c, () => { for (const s of [-1, 1]) k.add(cyl(0.013, 1.1, 16), hw, s * 0.235, 1.05, 0.08); for (let i = 0; i < 12; i++) if (i % 5 !== 4) rod(k, 0.47, 0.0095, hw, 0, 0.56 + i * 0.088, 0.08); for (const y of [0.62, 1.48]) for (const s of [-1, 1]) rod(k, 0.07, 0.008, hw, s * 0.235, y, 0.04, 'z'); hang(k, 0.02, 1.265, 0.08, 0.38, 0.55); }, false); }
function hang(k, x, y, z, w, h) { k.b(w, h, 0.012, 'towel', x, y - h, z + 0.02, 0.005, 0.08); k.b(w, h * 0.86, 0.012, 'towel', x, y - h * 0.86, z - 0.02, 0.005, 0.08); k.add(new THREE.CylinderGeometry(0.0255, 0.0255, w - 0.004, 20, 4, false, 0, Math.PI), 'towel', x, y - 0.001, z, 0, 0, P2); }

// ---- store and hall ----
function washer(k, x = 0, y = 0) {
  k.b(0.596, 0.84, 0.56, 'plastic', x, y + 0.008, 0.31, 0.008); k.b(0.58, 0.1, 0.004, 'tray', x, y + 0.735, 0.591, 0.001); k.b(0.17, 0.075, 0.008, 'plastic', x - 0.18, y + 0.747, 0.594, 0.003); k.add(cyl(0.024, 0.02, 32), 'steel', x + 0.04, y + 0.785, 0.602, P2); k.b(0.12, 0.04, 0.002, 'blackglass', x + 0.18, y + 0.765, 0.594, 0.0005);
  k.add(new THREE.TorusGeometry(0.175, 0.026, 16, 56), 'steel', x, y + 0.42, 0.592); k.add(new THREE.SphereGeometry(0.165, 36, 16, 0, Math.PI * 2, 0, P2), 'blackglass', x, y + 0.42, 0.575, P2, 0, 0).scale(1, 1, 1); k.b(0.02, 0.075, 0.018, 'steel', x + 0.185, y + 0.385, 0.622, 0.004);
}
function hooks(k, room, side, c, n = 5) { k.on(room, side, c, () => { const w = n * 0.16; k.b(w, 0.09, 0.02, 'shelf', 0, 1.62, 0.01, 0.003); for (let i = 0; i < n; i++) k.add(tube([[(i - (n - 1) / 2) * 0.155, 1.67, 0.02], [(i - (n - 1) / 2) * 0.155, 1.665, 0.055], [(i - (n - 1) / 2) * 0.155, 1.685, 0.075], [(i - (n - 1) / 2) * 0.155, 1.7, 0.075]], 0.006, 24), 'brass'); bag(k, 0.155 * (n > 3 ? 1 : 0), 0.055); }, false); }
function bag(k, x, z) { // canvas tote on a hook
  k.add(tube([[x - 0.09, 1.3, z + 0.02], [x - 0.05, 1.56, z + 0.012], [x, 1.69, z + 0.012], [x + 0.05, 1.56, z + 0.012], [x + 0.09, 1.3, z + 0.02]], 0.007, 40), 'tote'); k.add(loft([[0.27, 0.05, 0.94, 5], [0.31, 0.1, 0.96, 4], [0.33, 0.1, 1.1, 3.4], [0.34, 0.07, 1.25, 3], [0.34, 0.035, 1.33, 3], [0.33, 0.026, 1.332, 3], [0.3, 0.02, 1.26, 3]], 48), 'tote', x, 0, z);
}
function console_(k, room, side, c, w, d, top) { k.on(room, side, c, () => { k.b(w, 0.03, d, 'shelf', 0, 0.8, d / 2, 0.003); lie(k, w - 0.004, d - 0.004, 'shelf', 0, 0.8306, d / 2); for (const s of [-1, 1]) { k.b(0.022, 0.8, 0.022, 'black', s * (w / 2 - 0.04), 0, d - 0.03, 0.002); k.b(0.022, 0.8, 0.022, 'black', s * (w / 2 - 0.04), 0, 0.02, 0.002); } k.b(w - 0.08, 0.02, d - 0.02, 'shelf', 0, 0.16, d / 2, 0.003); top?.(); }); }
function intercom(k, room, side, c) { k.on(room, side, c, () => { k.b(0.13, 0.19, 0.022, 'plastic', 0, 1.36, 0.011, 0.006); k.b(0.1, 0.075, 0.002, 'blackglass', 0, 1.455, 0.0225, 0.0005); for (let i = 0; i < 3; i++) k.add(cyl(0.008, 0.004, 18), 'steel', (i - 1) * 0.03, 1.4, 0.023, P2); }, false); }
function storeStuff(k, y) { k.place('wicker_basket_01', -0.37, y[0], 0.17, 0.2, { s: 0.8 }); k.place('all_purpose_cleaner', 0.02, y[0], 0.12, 0.3); k.place('bleach_bottle', 0.16, y[0], 0.13, -0.2); if (y[1]) { k.place('cardboard_box_01', -0.3, y[1], 0.17, 0.1, { s: 0.55 }); for (let i = 0; i < 4; i++) k.b(0.34 - i * 0.008, 0.045, 0.25, i % 2 ? 'towel' : 'sheet', 0.32, y[1] + i * 0.046, 0.15, 0.014, 0.1); } }
export const chair = (k, room, x, z, ry, id = 'dining_chair_02', o) => k.in(room, x, z, ry + k.rnd() * 0.12 - 0.06, () => k.place(id, 0, 0, 0, 0, o));
// three lemons settled in the wooden bowl (heights solved against its real surface, so they touch it and each other, no more)
const lemons = (k, x, y, z) => { k.place('wooden_bowl_01', x, y, z, 0); for (const [dx, dy, dz, ry] of [[-0.013, 0.016, -0.012, 2.88], [0.013, 0.021, 0.053, 3.72], [0.058, 0.0235, -0.037, 4.76]]) k.place('lemon', x + dx, y + dy, z + dz, ry); };
// the set comes laid out in a grid: here each cup stands on its saucer, within a hand's reach of the pot
const teaSet = (k, x, y, z, ry = 0) => k.at(x, y, z, ry, () => {
  const p = (only, px, pz, r = 0, h = 0) => k.place('tea_set_01', px, h, pz, r, { s: 0.8, only });
  p(/teapot/, 0, -0.06, 0.4); p(/sugar_cup/, 0.17, -0.05, 0.5); p(/saucer_circular_03/, -0.1, 0.12); p(/cup_small_01/, -0.1, 0.12, 0.7, 0.006); p(/saucer_circular_04/, 0.08, 0.13); p(/cup_small_02/, 0.08, 0.13, -0.5, 0.006);
});
function crockery(k, x, y, z, cups = 3) { for (let i = 0; i < 5; i++) k.add(lathe([[0, 0.004], [0.05, 0], [0.09, 0.012], [0.115, 0.02], [0.113, 0.023], [0.06, 0.006], [0, 0.007]], 40), 'ceramic', x, y + i * 0.007, z); for (let i = 0; i < cups; i++) k.add(lathe([[0, 0], [0.03, 0], [0.036, 0.006], [0.038, 0.085], [0.035, 0.085], [0.033, 0.01], [0, 0.008]], 28), i === 1 ? 'ceramicWarm' : 'ceramic', x + 0.2 + i * 0.095, y, z); }

// ---- prints: drawn, not photographed, so there is nothing to license ----
const paint = (bg, fn) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); fn(g, w, h); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},.025)`; g.fillRect((i * 7919) % w, (i * 104729) % h, 2, 2); } };
const hills = (bg, cols, sun) => paint(bg, (g, w, h) => { if (sun) { g.fillStyle = sun; g.beginPath(); g.arc(w * 0.66, h * 0.3, w * 0.13, 0, 7); g.fill(); } cols.forEach((c, i) => { const y = h * (0.42 + i * 0.13); g.fillStyle = c; g.beginPath(); g.moveTo(0, h); g.lineTo(0, y); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / w * (3.1 + i * 1.7) + i * 2.1) * h * 0.06 + Math.sin(x / w * 9 + i) * h * 0.012); g.lineTo(w, h); g.fill(); }); });
const stem = (bg, ink, n = 7) => paint(bg, (g, w, h) => { g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = w * 0.008; g.beginPath(); g.moveTo(w * 0.5, h * 0.92); g.quadraticCurveTo(w * 0.42, h * 0.5, w * 0.55, h * 0.1); g.stroke(); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const t = i / n, x = w * (0.49 + 0.03 * Math.sin(t * 3)), y = h * (0.8 - t * 0.64), l = w * (0.27 - t * 0.14); g.save(); g.translate(x, y); g.rotate(s * (0.95 - t * 0.35)); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * l * 0.35, -l * 0.6, 0, -l * 1.15); g.quadraticCurveTo(-s * l * 0.22, -l * 0.5, 0, 0); g.fill(); g.restore(); } });
const forms = (bg, list) => paint(bg, (g, w, h) => list.forEach(([c, x, y, r, sy = 1]) => { g.fillStyle = c; g.beginPath(); g.ellipse(x * w, y * h, r * w, r * w * sy, 0.25, 0, 7); g.fill(); }));
const bars = (bg, list) => paint(bg, (g, w, h) => list.forEach(([c, x, y, a, b]) => { g.fillStyle = c; g.fillRect(x * w, y * h, a * w, b * h); }));

const SHARED = {
  mirror: { color: '#f4f6f6', metal: 1, rough: 0.0 }, glassSheet: { color: '#dcebe8', rough: 0.02, opacity: 0.12, transparent: true }, globe: { color: '#fff4e2', emissive: '#ffdcae', ei: 1.5, rough: 0.35 },
  ceramicWarm: { color: '#cfc0a8', rough: 0.55 }, plinth: { color: '#2b2c2b', rough: 0.6 }, carcass: { color: '#d9d6cf', rough: 0.6 }, carcass2: { color: '#e6e3dc', rough: 0.6 }, ledge: { color: '#efeeea', rough: 0.3 }, pillow2: { tex: 'rough_linen', color: '#d8d0c0' },
};

export const FURNISH = {
  // ------------------------------------------------------------------ one bedroom: bottle green, brass, warm white
  'one-bed': {
    style: {
      door: 'panel', handle: 'brass',
      mats: {
        ...SHARED, floor: { tex: 'laminate_floor_02' }, wall: { color: '#e9e3d6', rough: 0.93 }, clay: { color: '#c9b29b', rough: 0.93 }, green: { color: '#5f6f62', rough: 0.93 }, leaf: { color: '#eeebe3', rough: 0.42 }, entry: { color: '#23372f', rough: 0.45 },
        tileWall: { tex: 'Tiles107' }, tilePanel: { tex: 'Tiles107' }, tileFloor: { tex: 'Tiles074' }, splashtile: { tex: 'Tiles133A' }, front: { color: '#2f4a3d', rough: 0.48 }, front2: { color: '#2f4a3d', rough: 0.48 }, worktop: { tex: 'Marble012' }, shelf: { tex: 'white_oak_veneer', color: '#d9bd93' },
        rug: { tex: 'Carpet016', color: '#e6dcc8' }, rug2: { tex: 'poly_wool_herringbone', color: '#8c7f6c' }, mat: { tex: 'Carpet014', color: '#4a4238' }, sofa: { tex: 'velour_velvet', color: '#8a5b46' }, head: { tex: 'rough_linen', color: '#8b8672' }, base: { tex: 'rough_linen', color: '#8b8672' }, throw: { tex: 'poly_wool_herringbone', color: '#8f6450' },
        duvet: { tex: 'stretch_poplin', color: '#f0ebe0', n: 0.5 }, pillow2: { tex: 'rough_linen', color: '#a9b2a2' }, cushA: { tex: 'velour_velvet', color: '#8f6450' }, cushB: { tex: 'rough_linen', color: '#d9cdb4' }, cushC: { tex: 'poly_wool_herringbone', color: '#55685b' }, curtain: { tex: 'rough_linen', color: '#ded5c3', side: 2 },
        wardrobe: { tex: 'white_oak_veneer', color: '#fff6e6', rough: 0.65 }, night: { tex: 'oak_veneer_01', color: '#b0926f', rough: 0.7 }, vanity: { color: '#2f4a3d', rough: 0.45 }, pendant: { color: '#2f4a3d', rough: 0.35, side: 2 }, tote: { tex: 'rough_linen', color: '#d6c8a8' }, bookA: { color: '#7c3f2b', rough: 0.7 }, bookB: { color: '#d9c79f', rough: 0.7 }, bookC: { color: '#33463f', rough: 0.7 },
        art1: { draw: hills('#eadfc8', ['#c98f62', '#a4603f', '#5d6b58', '#2f4a3d'], '#d9a441'), rough: 0.9 }, art2: { draw: stem('#efe8d8', '#2f4a3d'), rough: 0.9 }, art3: { draw: forms('#e8dcc6', [['#2f4a3d', 0.4, 0.62, 0.26, 1.25], ['#b9693f', 0.62, 0.4, 0.2], ['#d9a441', 0.36, 0.26, 0.09]]), rough: 0.9 },
      },
      rooms: { '*': { floor: 'floor', wall: 'wall' }, bed: { floor: 'floor', wall: 'wall', walls: { e: 'clay' } }, hall: { floor: 'floor', wall: 'wall', walls: { w: 'green' } }, bath: { floor: 'tileFloor', wall: 'wall', walls: { e: 'tileWall', s: 'tileWall' }, half: { n: { mat: 'tileWall', h: 1.2 }, w: { mat: 'tileWall', h: 1.2 } } } },
    },
    build(k) {
      const L = 'living', B = 'bed', H = 'hall', S = 'store', T = 'bath';
      // living
      if (k.second) { // sofa on the other side, an armchair by the window, a round table
        k.on(L, 'e', 1.72, () => { k.place('sofa_two', 0, 0, 0.04, 0, { back: true, mats: { fabric: 'sofa', legs: 'legs', c1: 'cushA', c2: 'cushC' } }); });
        rug(k, L, 2.4, 2.0, 1.8, 2.3);
        k.in(L, 2.5, 1.95, 0.3, () => { k.place('coffee_table_round_01', 0, 0, 0, 0, { s: [0.7, 0.8, 0.7] }); book(k, 0.17, 0.393, 0.1, 0.2, 0.27, 0.022, 'bookA', 0.4); k.place('brass_vase_03', -0.16, 0.393, -0.08, 0, { s: 0.8 }); });
        k.on(L, 'w', 2.36, () => { k.place('modern_wooden_cabinet', 0, 0, 0.02, 0, { s: [0.76, 1, 1], back: true }); k.place('horse_statue_01', 0.78, 0.68, 0.24, 0.3, { s: 0.8 }); k.place('book_encyclopedia_set_01', -0.56, 0.68, 0.2, 0, { s: 0.8 }); });
        tv(k, L, 'w', 2.36, 1.3, 0.95);
        k.in(L, 1.02, 0.88, 0.75, () => k.place('mid_century_lounge_chair', 0, 0, 0, 0, { s: 0.88 })); k.in(L, 3.95, 0.5, 0, () => floorLamp(k, 0, 0, 'brass')); k.in(L, 2.55, 0.58, 1.2, () => k.place('potted_plant_01'));
        curtains(k, L, 'n', 2.2, 4.4);
        picture(k, L, 'e', 1.38, 1.62, 0.5, 0.68, 'art3'); picture(k, L, 'e', 2.06, 1.62, 0.5, 0.68, 'art2');
        k.in(L, 1.3, 4.6, 0, () => { k.place('round_wooden_table_01', 0, 0, 0, 0, { s: [0.66, 0.75, 0.66] }); k.place('ceramic_vase_02', 0, 0.752, 0, 0, { s: 0.8 }); });
        for (const a of [0.7, 2.6, 4.4]) chair(k, L, 1.3 + Math.sin(a) * 0.74, 4.6 + Math.cos(a) * 0.74, a + Math.PI, 'SchoolChair_01');
        pendant(k, L, 1.3, 4.6, { r: 0.24, y: 1.62 }); picture(k, L, 'w', 4.6, 1.6, 0.42, 0.56, 'art1');
      } else {
        k.on(L, 'w', 1.9, () => { k.place('sofa_three', 0, 0, 0.04, 0, { back: true, mats: { fabric: 'sofa', legs: 'legs', c1: 'cushB', c2: 'cushC', c3: 'cushB' } }); });
        rug(k, L, 2.0, 1.9, 1.9, 2.6);
        k.in(L, 1.95, 1.9, 0, () => { k.place('modern_coffee_table_01'); book(k, 0.05, 0.392, 0.28, 0.2, 0.27, 0.022, 'bookC', 0.2); book(k, 0.04, 0.414, 0.28, 0.17, 0.23, 0.018, 'bookB', 0.05); k.place('brass_vase_03', -0.02, 0.392, -0.3, 0, { s: 0.8 }); });
        k.on(L, 'e', 1.5, () => { k.place('modern_wooden_cabinet', 0, 0, 0.02, 0, { back: true }); k.place('ceramic_vase_02', -0.98, 0.68, 0.24, 0.4, { s: 0.8 }); k.place('book_encyclopedia_set_01', 0.88, 0.68, 0.2, 0, { s: 0.8 }); });
        tv(k, L, 'e', 1.5, 1.3, 0.95);
        k.in(L, 0.42, 3.22, 0, () => floorLamp(k, 0, 0, 'brass')); k.in(L, 2.2, 0.56, 0.6, () => k.place('potted_plant_01'));
        curtains(k, L, 'n', 2.2, 4.4);
        picture(k, L, 'w', 1.45, 1.62, 0.5, 0.68, 'art1'); picture(k, L, 'w', 2.3, 1.62, 0.5, 0.68, 'art3');
        k.in(L, 1.35, 4.35, 0, () => { k.place('wooden_table_02', 0, 0, 0, 0, { s: [1.1, 0.93, 1.1] }); lemons(k, 0.05, 0.745, 0); });
        for (const x of [1.05, 1.68]) { chair(k, L, x, 3.74, 0); chair(k, L, x, 4.98, Math.PI); }
        pendant(k, L, 1.35, 4.35, { r: 0.24, y: 1.62 }); picture(k, L, 'w', 4.35, 1.6, 0.42, 0.56, 'art2');
      }
      kitchen(k, L, 's', 1.8, [['tall', 0.6], ['drawers', 0.6], ['oven', 0.6], ['door', 0.4], ['sink', 0.8], ['doorR', 0.6]], { up: [['shelf', -0.89, 0.62], ['hood', -0.3, 0.6], ['L', 0.2, 0.4], ['L', 0.8, 0.8], ['R', 1.5, 0.6]] });
      k.on(L, 's', 1.8, () => {
        crockery(k, -1.05, 1.528, 0.12); k.place('ceramic_vase_03', -1.05, 1.888, 0.11, 0, { s: 0.6 }); k.place('potted_plant_04', -0.75, 1.888, 0.12, 0, { s: 0.75 });
        k.place('vintage_electric_kettle', 1.55, 0.905, 0.22, -0.5); k.place('wooden_cutting_board', 0.12, 0.905, 0.0075, 0, { rx: -1.35, back: true }); k.place('pot_enamel_01', -0.45, 0.912, 0.18, 0.4, { s: 0.85 }); k.place('jug_01', -1.02, 0.905, 0.2, 0.7); k.place('wine_bottles_01', 1.3, 0.905, 0.13, 0, { s: 0.9, only: /alsace|bordeaux/ });
        socket(k, -0.98, 1.16, 0.0075); socket(k, 1.35, 1.16, 0.0075);
      }, false);
      downlights(k, L, [[0.9, 5.45], [2.3, 5.45], [3.7, 5.2], [3.5, 3.6]], 1);
      roomSwitch(k, L, 'e', 4.78, 2); sockets(k, L, k.second ? [['w', 3.5], ['e', 0.62]] : [['w', 0.62], ['w', 3.55], ['e', 2.84]]); alarm(k, L, 2.9, 4.2);
      // bedroom
      rug(k, B, 6.35, 1.45, 1.9, 2.3, 'rug2'); bed(k, B, 'e', 1.45); nightstand(k, B, 'e', 0.42, () => k.place('alarm_clock_01', -0.13, 0.5, 0.22, 0.2, { s: 0.8 })); nightstand(k, B, 'e', 2.53, () => { book(k, -0.1, 0.5, 0.25, 0.13, 0.2, 0.02, 'bookA', 0.3); });
      wardrobe(k, B, 's', 6.98, 2.0); curtains(k, B, 'n', 6.25, 3.5);
      if (k.second) { k.in(B, 5.22, 0.98, 0.9, () => k.place('modern_arm_chair_01', 0, 0, 0, 0, { s: 0.9 })); k.in(B, 4.76, 1.78, 0, () => floorLamp(k, 0, 0, 'brass')); k.on(B, 'w', 2.42, () => mirror(k, 0, 1.1, 0.5, 1.6, { frame: 'brass' })); picture(k, B, 'w', 0.98, 1.6, 0.5, 0.68, 'art1'); }
      else chest(k, B, 'w', 1.35, 1.1, 0.78, 0.42, 3, 2, 'night', {}, () => { mirror(k, 0, 1.45, 0.62, 0.62, { round: true, frame: 'brass' }); k.place('ceramic_vase_01', 0.4, 0.781, 0.2, 0, { s: 0.75 }); k.place('potted_plant_04', -0.38, 0.781, 0.2, 1); });
      picture(k, B, 'e', 1.45, 1.75, 0.78, 0.5, 'art3', 'brass'); pendant(k, B, 6.0, 1.6, k.second ? { r: 0.2, y: 2.0, power: 1.8 } : { shape: 'globe', r: 0.13, y: 2.02, mat: 'brass', power: 1.8 });
      roomSwitch(k, B, 's', 5.66, 1); sockets(k, B, [['e', 0.08, 0.6], ['w', k.second ? 2.95 : 2.3]]);
      // hall
      console_(k, H, 'w', 5.5, 0.9, 0.24, () => { mirror(k, 0, 1.5, 0.55, 0.8, { frame: 'brass' }); k.place('ceramic_vase_04', -0.3, 0.831, 0.12, 0, { s: 0.7 }); k.place('carved_wooden_plate', 0.25, 0.831, 0.12, 0, { s: 0.6 }); k.place('wicker_basket_02', 0, 0.18, 0.12, 0, { s: 0.5 }); });
      hooks(k, H, 'e', 6.0, 4); rug(k, H, 5.12, 6.1, 0.8, 0.5, 'mat'); intercom(k, H, 'e', 5.62); roomSwitch(k, H, 'e', 6.42, 1); sockets(k, H, [['e', 4.47]]); downlights(k, H, [[5.12, 4.2], [5.12, 5.7]], 0.9); alarm(k, H, 5.12, 4.95);
      // store
      k.on(S, 'e', 3.95, () => washer(k)); shelves(k, S, 'e', 3.95, 0.88, 0.32, [1.25, 1.7]); k.on(S, 'e', 3.95, () => { k.place('all_purpose_cleaner', -0.25, 1.277, 0.14, 0.3); k.place('bleach_bottle', -0.08, 1.277, 0.13); k.place('wicker_basket_01', 0.2, 1.277, 0.16, 0.1, { s: 0.7 }); k.place('cardboard_box_01', -0.15, 1.727, 0.16, 0, { s: 0.55 }); }, false);
      k.in(S, 7.05, 4.17, Math.PI, () => k.place('plastic_broom', 0, 0, 0, 0, { rx: 0.06 })); k.in(S, 6.35, 4.2, 2.8, () => k.place('rubber_boots', 0, 0, 0, 0, { only: /boots_[lr]\b/ })); downlights(k, S, [[6.8, 3.95]], 0.8); picture(k, S, 's', 6.5, 1.55, 0.2, 0.28, 'art2');
      // bathroom
      tub(k, T, 'e', 5.65, { taps: 1 }); k.on(T, 'e', 4.65, () => { stand(k, 0.3, 0.55, 'tilePanel', 0, 0, 0.732); lie(k, 0.3, 0.732, 'ledge', 0, 0.55, 0.366); k.place('potted_plant_04', 0, 0.55, 0.3, 0); k.b(0.2, 0.06, 0.28, 'towel', 0, 0.551, 0.56, 0.016, 0.08); });
      wc(k, T, 's', 6.9, { box: 0.68 }); vanity(k, T, 's', 6.2, 0.6, { mw: 0.55, round: true }); towelRail(k, T, 'w', 5.76);
      rug(k, T, 6.75, 5.4, 0.75, 0.48, 'towel', P2); downlights(k, T, [[6.4, 5.1], [6.4, 6.0], [7.55, 5.5]], 0.9); vent(k, T, 'n', 7.2);
    },
  },
  // ------------------------------------------------------------------ studio: pale oak, ink blue, ochre
  studio: {
    style: {
      door: 'flush', handle: 'black',
      mats: {
        ...SHARED, floor: { tex: 'laminate_floor_03' }, wall: { color: '#e6e6e1', rough: 0.93 }, blue: { color: '#3b4f63', rough: 0.93 }, leaf: { tex: 'white_oak_veneer', color: '#e2c9a4', rough: 0.8 }, entry: { color: '#2d3a48', rough: 0.45 },
        tileWall: { tex: 'Tiles101' }, tilePanel: { tex: 'Tiles107' }, tilePlain: { tex: 'Tiles107' }, tileFloor: { tex: 'Tiles138' }, splashtile: { tex: 'Tiles107' }, front: { tex: 'white_oak_veneer', color: '#e2c9a4', rough: 0.75 }, front2: { color: '#e9e8e3', rough: 0.4 }, worktop: { tex: 'Marble016' }, shelf: { tex: 'white_oak_veneer', color: '#e2c9a4' },
        rug: { tex: 'poly_wool_herringbone', color: '#b3a27d' }, mat: { tex: 'Carpet014', color: '#33383d' }, sofa: { tex: 'rough_linen', color: '#3f556b' }, head: { tex: 'velour_velvet', color: '#9c7c42' }, base: { tex: 'rough_linen', color: '#6b6f72' }, throw: { tex: 'poly_wool_herringbone', color: '#a98a4e' }, duvet: { tex: 'stretch_poplin', color: '#cdd6dc', n: 0.5 },
        pillow2: { tex: 'rough_linen', color: '#4a6077' }, cushA: { tex: 'velour_velvet', color: '#a98a4e' }, cushB: { tex: 'rough_linen', color: '#e4dfd2' }, cushC: { tex: 'poly_wool_herringbone', color: '#a98a4e' }, wardrobe: { color: '#e9e8e3', rough: 0.45 }, night: { tex: 'white_oak_veneer', color: '#e2c9a4', rough: 0.75 }, vanity: { tex: 'white_oak_veneer', color: '#e2c9a4', rough: 0.7 },
        pendant: { color: '#c39a45', rough: 0.4, side: 2 }, tote: { tex: 'rough_linen', color: '#4a6077' }, bookA: { color: '#c39a45', rough: 0.7 }, bookB: { color: '#e4dfd2', rough: 0.7 }, bookC: { color: '#2d3a48', rough: 0.7 },
        art1: { draw: bars('#ece8dc', [['#2d3a48', 0.12, 0.14, 0.34, 0.72], ['#c39a45', 0.5, 0.14, 0.38, 0.3], ['#8fa1b0', 0.5, 0.48, 0.38, 0.38]]), rough: 0.9 }, art2: { draw: hills('#dfe4e6', ['#aebcc6', '#7f93a3', '#4a6077', '#2d3a48'], '#c39a45'), rough: 0.9 }, art3: { draw: stem('#e9e4d6', '#3b4f63', 9), rough: 0.9 },
      },
      rooms: { '*': { floor: 'floor', wall: 'wall' }, main: { floor: 'floor', wall: 'wall', walls: { e: 'blue' } }, bath: { floor: 'tileFloor', wall: 'wall', walls: { n: 'tileWall', w: 'tilePlain' }, half: { s: { mat: 'tilePlain', h: 1.2 }, e: { mat: 'tilePlain', h: 1.2 } } } },
    },
    build(k) {
      const M = 'main', H = 'hall', T = 'bath', S = 'store';
      if (k.second) { // a table for two along the wall, a round low table, a tub chair with its back to the light
        k.on(M, 'w', 1.4, () => { k.place('sofa_two', 0, 0, 0.04, 0, { back: true, mats: { fabric: 'sofa', legs: 'legs', c1: 'cushA', c2: 'cushC' } }); });
        rug(k, M, 1.8, 1.4, 1.7, 2.1); k.in(M, 1.72, 1.5, 0.4, () => { k.place('coffee_table_round_01', 0, 0, 0, 0, { s: [0.6, 0.8, 0.6] }); book(k, 0.12, 0.393, 0.08, 0.18, 0.25, 0.022, 'bookC', 0.4); });
        k.in(M, 2.72, 0.78, -0.75, () => k.place('tub_chair', 0, 0, 0, 0, { s: 0.74, mats: { fabric: 'head', legs: 'legs' } })); k.in(M, 0.3, 2.6, 0, () => floorLamp(k, 0, 0)); k.in(M, 2.95, 2.4, 0, () => k.place('potted_plant_02', 0, 0, 0, 0.4, { s: 0.9 }));
        k.in(M, 0.38, 3.45, P2, () => { k.place('wooden_table_02', 0, 0, 0, 0, { s: [0.95, 0.93, 0.9] }); k.place('ceramic_vase_03', 0.05, 0.745, 0, 0, { s: 0.7 }); }); for (const z of [3.2, 3.7]) chair(k, M, 1.0, z, -P2);
        pendant(k, M, 0.42, 3.45, { r: 0.17, y: 1.65, power: 2 }); picture(k, M, 'w', 1.1, 1.62, 0.42, 0.56, 'art1'); picture(k, M, 'w', 1.7, 1.62, 0.42, 0.56, 'art3'); picture(k, M, 'w', 3.45, 1.6, 0.4, 0.54, 'art2');
      } else {
        k.on(M, 'w', 1.42, () => { k.place('sofa_two', 0, 0, 0.04, 0, { back: true, mats: { fabric: 'sofa', legs: 'legs', c1: 'cushB', c2: 'cushC' } }); });
        rug(k, M, 1.7, 1.42, 1.7, 2.1); k.in(M, 1.75, 1.42, 0.3, () => { k.place('industrial_coffee_table', 0, 0, 0, 0, { s: [0.8, 0.62, 0.8] }); book(k, 0.05, 0.4, 0.05, 0.2, 0.26, 0.022, 'bookC', 0.3); });
        k.in(M, 0.34, 0.4, 0, () => floorLamp(k, 0, 0)); k.in(M, 2.85, 1.45, 0, () => k.place('potted_plant_02', 0, 0, 0, 0.4));
        k.in(M, 0.85, 3.2, 0, () => { k.place('round_wooden_table_01', 0, 0, 0, 0, { s: [0.58, 0.75, 0.58] }); k.place('ceramic_vase_03', 0.05, 0.75, 0, 0, { s: 0.7 }); }); chair(k, M, 1.5, 3.2, -P2, 'SchoolChair_01'); chair(k, M, 0.85, 2.61, 0, 'SchoolChair_01');
        pendant(k, M, 0.85, 3.2, { r: 0.19, y: 1.65, power: 2 }); picture(k, M, 'w', 1.42, 1.62, 0.9, 0.6, 'art1', 'black'); picture(k, M, 'w', 3.2, 1.6, 0.4, 0.54, 'art3');
      }
      kitchen(k, M, 's', 1.2, [['drawers', 0.5], ['oven', 0.6], ['sink', 0.7], ['tall', 0.6]], { style: 'slab', hw: 'black', tap: 'black', up: [['shelf', -0.95, 0.48], ['hood', -0.4, 0.6], ['L', 0.25, 0.7]] });
      k.on(M, 's', 1.2, () => { crockery(k, -1.06, 1.528, 0.12, 2); k.place('potted_plant_04', -0.95, 1.888, 0.12, 0, { s: 0.75 }); k.place('vintage_electric_kettle', -1.0, 0.905, 0.22, 0.5); k.place('brass_pan_01', -0.55, 0.912, 0.4, 0.8, { s: 0.8 }); k.place('wooden_cutting_board', 0.02, 0.905, 0.0075, 0, { rx: -1.35, back: true }); socket(k, -0.78, 1.16, 0.0075); }, false);
      bed(k, M, 'e', 1.55); nightstand(k, M, 'e', 0.46, () => k.place('alarm_clock_01', -0.13, 0.5, 0.22, 0.2, { s: 0.8 })); nightstand(k, M, 'e', 2.64); wardrobe(k, M, 's', 4.6, 2.0, { style: 'slab', hw: 'black' });
      curtains(k, M, 'n', 2.8, 5.6); picture(k, M, 'e', 1.55, 1.75, 0.8, 0.52, 'art2', 'oak'); picture(k, M, 'e', 3.55, 1.55, 0.4, 0.54, 'art3');
      downlights(k, M, [[0.7, 3.95], [1.8, 3.95], [3.2, 3.6], [4.6, 3.6]]); roomSwitch(k, M, 's', 3.5, 2); sockets(k, M, [['w', 0.3], ['w', 2.35], ['e', 3.0]]); alarm(k, M, 3.0, 2.5);
      hooks(k, H, 'e', 6.49, 5); console_(k, H, 's', 2.62, 0.56, 0.22, () => { mirror(k, 0, 1.5, 0.5, 0.75); k.place('ceramic_vase_04', 0.18, 0.831, 0.11, 0, { s: 0.6 }); }); rug(k, H, 3.5, 6.6, 0.8, 0.5, 'mat'); intercom(k, H, 's', 4.18); downlights(k, H, [[3.3, 5.6], [3.3, 6.5]], 0.9); alarm(k, H, 3.0, 6.05); roomSwitch(k, H, 'n', 3.52, 1); picture(k, H, 'n', 3.95, 1.55, 0.35, 0.48, 'art2');
      showerTray(k, T, 'n', 0.62, 1.2, 0.85, { open: 0.62, hw: 'black' }); vanity(k, T, 'n', 1.78, 0.6, { hw: 'black', mw: 0.55, mh: 0.8 }); wc(k, T, 'w', 6.35, { box: 1.0, plate: 'black' }); towelRail(k, T, 'e', 5.55, 'black'); rug(k, T, 1.2, 6.1, 0.8, 0.5, 'towel'); downlights(k, T, [[0.6, 5.4], [1.5, 6.0]], 0.9); vent(k, T, 'w', 5.3);
      k.on(S, 's', 5.05, () => washer(k)); shelves(k, S, 's', 5.05, 1.06, 0.32, [1.25, 1.7], 'shelf', () => storeStuff(k, [1.277, 1.727])); k.in(S, 5.3, 5.75, -P2, () => k.place('plastic_broom', 0, 0, 0, 0)); downlights(k, S, [[5.05, 5.9]], 0.8);
    },
  },
  // ------------------------------------------------------------------ two bedroom: herringbone, plaster pink, walnut
  'two-bed': {
    style: {
      door: 'groove', handle: 'chrome',
      mats: {
        ...SHARED, floor: { tex: 'herringbone_parquet', n: 0.35 }, wall: { color: '#d6c8b7', rough: 0.93 }, wall2: { color: '#d2c9bc', rough: 0.93 }, /* the second bedroom: sun on the lighter paint burns out to white */ pink: { color: '#cda896', rough: 0.93 }, teal: { color: '#567078', rough: 0.93 }, leaf: { color: '#efece5', rough: 0.4 }, entry: { color: '#4b2f2a', rough: 0.45 },
        tileWall: { tex: 'Tiles141' }, tilePanel: { tex: 'Tiles141' }, tileFloor: { tex: 'Tiles138' }, splashtile: { tex: 'Marble012' }, front: { tex: 'oak_veneer_01', color: '#a08468', rough: 0.65 }, front2: { color: '#e8e1d6', rough: 0.4 }, worktop: { tex: 'Marble012' }, shelf: { tex: 'oak_veneer_01', color: '#a08468' },
        rug: { tex: 'Carpet015', color: '#d8a08a' }, rug2: { tex: 'Carpet016', color: '#e9e0d2' }, mat: { tex: 'Carpet014', color: '#3a302c' }, sofa: { tex: 'Fabric062', color: '#c2b6a2' }, tubf: { tex: 'velour_velvet', color: '#8d4f45' }, head: { tex: 'velour_velvet', color: '#8d4f45' }, base: { tex: 'rough_linen', color: '#b8ab98' }, throw: { tex: 'poly_wool_herringbone', color: '#b06f5c' }, duvet: { tex: 'stretch_poplin', color: '#f3ede4', n: 0.5 },
        pillow2: { tex: 'rough_linen', color: '#cda896' }, cushA: { tex: 'poly_wool_herringbone', color: '#567078' }, cushB: { tex: 'velour_velvet', color: '#8d4f45' }, cushC: { tex: 'rough_linen', color: '#567078' }, curtain: { tex: 'rough_linen', color: '#d8bfae', side: 2 }, wardrobe: { tex: 'oak_veneer_01', color: '#a08468', rough: 0.65 }, wardrobe2: { color: '#e8e1d6', rough: 0.45 },
        night: { tex: 'oak_veneer_01', color: '#a08468', rough: 0.65 }, vanity: { tex: 'oak_veneer_01', color: '#a08468', rough: 0.6 }, pendant: { color: '#ece5dc', rough: 0.5, side: 2 }, tote: { tex: 'rough_linen', color: '#d8d0c2' }, bookA: { color: '#8d4f45', rough: 0.7 }, bookB: { color: '#ece5dc', rough: 0.7 }, bookC: { color: '#567078', rough: 0.7 },
        art1: { draw: forms('#ece0d2', [['#8d4f45', 0.36, 0.4, 0.25, 1.1], ['#567078', 0.62, 0.62, 0.23], ['#dcb27a', 0.66, 0.24, 0.1]]), rough: 0.9 }, art2: { draw: stem('#e6d3c6', '#8d4f45', 8), rough: 0.9 }, art3: { draw: hills('#f0e4d6', ['#dcb8a4', '#c08a75', '#8d4f45', '#4b2f2a'], '#e9c48e'), rough: 0.9 },
      },
      rooms: { '*': { floor: 'floor', wall: 'wall' }, bed: { floor: 'floor', wall: 'wall', walls: { e: 'pink' } }, bed2: { floor: 'floor', wall: 'wall2', walls: { s: 'teal' } }, lobby: { floor: 'floor', wall: 'wall', walls: { w: 'pink' } }, bath: { floor: 'tileFloor', wall: 'tileWall' } },
    },
    build(k) {
      const L = 'living', B = 'bed', C = 'bed2', H = 'hall', E = 'lobby', T = 'bath', S = 'store', slab = { style: 'slab', hw: 'chrome' };
      k.on(L, 'e', 2.0, () => { k.place('sofa_three', 0, 0, 0.04, 0, { back: true, mats: { fabric: 'sofa', legs: 'legs', c1: 'cushB', c2: 'cushA' }, only: /^(?!c3)/ }); });
      rug(k, L, 2.75, 2.0, 2.0, 2.7); k.in(L, 2.7, 2.0, 0, () => { k.place('coffee_table_round_01', 0, 0, 0, 0, { s: [0.72, 0.8, 0.72] }); book(k, 0.2, 0.393, 0.12, 0.2, 0.27, 0.024, 'bookA', 0.4); teaSet(k, -0.14, 0.393, -0.06, 0.4); });
      k.on(L, 'w', 1.62, () => { k.place('modern_wooden_cabinet', 0, 0, 0.02, 0, { back: true }); k.place('horse_statue_01', 0.98, 0.68, 0.24, 0.3, { s: 0.8 }); k.place('book_encyclopedia_set_01', -0.88, 0.68, 0.2, 0, { s: 0.8 }); }); tv(k, L, 'w', 1.62, 1.35, 0.97);
      k.in(L, 4.2, 0.46, 0, () => floorLamp(k, 0, 0, 'chrome')); k.in(L, 2.3, 0.56, 0.6, () => k.place('potted_plant_01', 0, 0, 0, 0, { s: 0.95 }));
      k.in(L, 1.5, 4.55, 0, () => { k.place('round_wooden_table_01', 0, 0, 0, 0, { s: [0.78, 0.75, 0.78] }); k.place('ceramic_vase_02', 0, 0.752, 0, 0, { s: 0.8 }); }); for (const a of [0.4, 2.5, 4.55]) chair(k, L, 1.5 + Math.sin(a) * 0.86, 4.55 + Math.cos(a) * 0.86, a + Math.PI, 'tub_chair', { s: 0.68, mats: { fabric: 'tubf', legs: 'legs' } });
      pendant(k, L, 1.5, 4.55, { r: 0.26, y: 1.6 }); picture(k, L, 'e', 1.55, 1.62, 0.52, 0.7, 'art1', 'walnut'); picture(k, L, 'e', 2.42, 1.62, 0.52, 0.7, 'art2', 'walnut');
      kitchen(k, L, 's', 2.1, [['larder', 0.8], ['ovens', 0.6], ['drawers', 0.8], ['door', 0.6], ['sink', 0.8], ['doorR', 0.6]], { ...slab, up: [['L', -0.2, 0.5], ['hood', 0.4, 0.7], ['L', 1.1, 0.7], ['R', 1.775, 0.65]] }); k.on(L, 's', 2.1, () => { hob(k, 0.4, 0.905, 0.3); k.place('pot_enamel_01', 0.25, 0.912, 0.2, 0.4, { s: 0.85 }); k.place('vintage_electric_kettle', 1.8, 0.905, 0.22, -0.5); k.place('wooden_cutting_board', -0.2, 0.905, 0.0075, 0, { rx: -1.35, back: true }); k.place('wooden_bowl_01', -0.35, 0.905, 0.38, 0); k.place('croissant', -0.35, 0.9336, 0.38, 0.6); socket(k, 0.88, 1.16, 0.0075); }, false);
      curtains(k, L, 'n', 2.3, 4.6); curtains(k, L, 'w', 4.75, 2.6);
      downlights(k, L, [[0.9, 5.9], [2.2, 5.9], [3.5, 5.9], [3.4, 4.2]]); roomSwitch(k, L, 'e', 3.98, 2); sockets(k, L, [['e', 0.6], ['e', 3.4], ['w', 3.1]]); alarm(k, L, 3.2, 5.0);
      rug(k, B, 5.95, 1.7, 1.7, 2.3, 'rug2'); bed(k, B, 'e', 1.7); nightstand(k, B, 'e', 0.62, () => book(k, -0.1, 0.5, 0.25, 0.13, 0.2, 0.02, 'bookC', 0.3)); nightstand(k, B, 'e', 2.78, () => k.place('alarm_clock_01', -0.13, 0.5, 0.22, 0.2, { s: 0.8 })); wardrobe(k, B, 's', 6.83, 1.74, slab); curtains(k, B, 'n', 6.2, 3);
      picture(k, B, 'e', 1.7, 1.75, 0.8, 0.5, 'art3', 'walnut'); picture(k, B, 'w', 1.7, 1.6, 0.5, 0.68, 'art2', 'walnut'); pendant(k, B, 5.9, 1.9, { shape: 'globe', r: 0.13, y: 2.02, mat: 'chrome', power: 1.8 }); roomSwitch(k, B, 's', 5.83, 1); sockets(k, B, [['w', 2.6]]);
      bed(k, C, 's', 9.97, { id: 'bed_single', w: 0.92, n: 3, hh: 1.0 }); desk(k, C, 'n', 8.95, 1.2); chair(k, C, 8.95, 0.92, Math.PI, 'SchoolChair_01'); wardrobe(k, C, 'w', 2.1, 1.2, { mat: 'wardrobe2', ...slab }); rollerBlind(k, C, 'n', 9.2, 2.8); rug(k, C, 9.2, 2.2, 0.9, 1.5, 'rug'); picture(k, C, 'e', 1.9, 1.55, 0.5, 0.68, 'art1', 'walnut'); k.on(C, 'e', 0.9, () => k.place('Ukulele_01', 0, 0, 0.16, 0, { rx: -0.2 })); shelves(k, C, 'e', 3.0, 0.8, 0.2, [1.35], 'shelf', () => k.place('book_encyclopedia_set_01', 0, 1.377, 0.1, 0, { s: 0.75 }));
      pendant(k, C, 9.2, 2.0, { r: 0.2, y: 2.0, power: 1.8 }); k.on(C, 'n', 8.95, () => { k.b(0.33, 0.012, 0.23, 'steel', 0.05, 0.741, 0.32, 0.004); k.b(0.33, 0.21, 0.008, 'steel', 0.05, 0.751, 0.19, 0.003); k.add(new THREE.PlaneGeometry(0.31, 0.19), 'screen', 0.05, 0.858, 0.1945); }, false); roomSwitch(k, C, 's', 8.95, 1); sockets(k, C, [['s', 9.3]]);
      rug(k, H, 7.6, 4.52, 3.6, 0.62, 'rug'); for (const [x, a] of [[6.35, 'art1'], [7.2, 'art2'], [9.6, 'art3']]) picture(k, H, 'n', x, 1.55, 0.4, 0.54, a, 'walnut'); downlights(k, H, [[5.35, 4.5], [7, 4.5], [8.6, 4.5], [10, 4.5]], 0.8); alarm(k, H, 7.8, 4.5); roomSwitch(k, H, 's', 7.22, 1);
      console_(k, E, 'e', 6.3, 0.9, 0.22, () => { mirror(k, 0, 1.5, 0.5, 0.8, { frame: 'black' }); k.place('ceramic_vase_01', 0.3, 0.831, 0.11, 0, { s: 0.65 }); k.place('wicker_basket_02', 0, 0.18, 0.11, 0, { s: 0.45 }); }); hooks(k, E, 'w', 6.1, 5); rug(k, E, 5.35, 6.6, 0.8, 0.5, 'mat'); intercom(k, E, 'e', 5.6); downlights(k, E, [[5.35, 6.0]], 0.9);
      tub(k, T, 's', 7.55, { taps: 1 }); k.on(T, 's', 6.4, () => { stand(k, 0.6, 0.55, 'tilePanel', 0, 0, 0.732); lie(k, 0.6, 0.732, 'ledge', 0, 0.55, 0.366); k.b(0.3, 0.12, 0.22, 'towel', 0, 0.551, 0.4, 0.03, 0.08); k.place('potted_plant_04', 0.1, 0.55, 0.16, 0); }); wc(k, T, 'e', 5.72, { box: 1.06 }); vanity(k, T, 'n', 7.45, 0.6, { mw: 0.55, round: true }); towelRail(k, T, 'w', 6.13); rug(k, T, 7.25, 5.95, 0.75, 0.45, 'towel'); downlights(k, T, [[6.7, 5.7], [7.6, 5.7], [7.5, 6.6]], 0.9); vent(k, T, 'e', 6.6);
      k.on(S, 's', 10.2, () => washer(k)); shelves(k, S, 's', 9.95, 1.2, 0.34, [1.25, 1.7], 'shelf', () => storeStuff(k, [1.277, 1.727])); k.in(S, 9.42, 6.72, 0, () => k.place('vintage_suitcase', 0, 0, 0, 0, { s: 0.9, only: /suitcase_01/ })); k.in(S, 10.3, 5.7, -P2, () => k.place('plastic_broom')); k.in(S, 10.3, 6.1, -P2, () => k.place('rubber_boots', 0, 0, 0, 0, { only: /boots_[lr]\b/ })); downlights(k, S, [[9.5, 6]], 0.9);
    },
  },
  // ------------------------------------------------------------------ three bedroom: long oak boards, ink blue island, stone
  'three-bed': {
    style: {
      door: 'panel', handle: 'black',
      mats: {
        ...SHARED, floor: { tex: 'wood_floor' }, wall: { color: '#d5cec0', rough: 0.93 }, ink: { color: '#34414d', rough: 0.93 }, moss: { color: '#7d8268', rough: 0.93 }, sand: { color: '#cdb994', rough: 0.93 }, leaf: { color: '#ecebe6', rough: 0.42 }, entry: { color: '#1d2a35', rough: 0.45 }, deck: { tex: 'wood_floor_deck', color: '#b3aba0' },
        tileWall: { tex: 'Tiles141' }, tilePanel: { tex: 'Tiles141' }, tileFloor: { tex: 'Tiles141', color: '#9c9a94' }, tileDark: { tex: 'Tiles138' }, tileChk: { tex: 'Tiles074' }, splashtile: { tex: 'Marble012' }, front: { color: '#22313f', rough: 0.45 }, front2: { color: '#e4e1d9', rough: 0.42 }, worktop: { tex: 'Marble012' }, shelf: { tex: 'white_oak_veneer', color: '#cfae80' },
        soil: { color: '#2b211a' }, rug: { tex: 'Carpet016', color: '#c2b8a6' }, rug2: { tex: 'Carpet014', color: '#7a7d78' }, mat: { tex: 'Carpet014', color: '#2f3335' }, sofa: { tex: 'Fabric030', color: '#8f9284' }, head: { tex: 'rough_linen', color: '#5d6a74' }, base: { tex: 'rough_linen', color: '#77756d' }, throw: { tex: 'poly_wool_herringbone', color: '#5d6a74' }, duvet: { tex: 'stretch_poplin', color: '#f2efe8', n: 0.5 },
        pillow2: { tex: 'rough_linen', color: '#b7ad98' }, cushA: { tex: 'velour_velvet', color: '#8a6a3a' }, cushB: { tex: 'velour_velvet', color: '#34414d' }, cushC: { tex: 'rough_linen', color: '#d2b98c' }, curtain: { tex: 'rough_linen', color: '#cfcabd', side: 2 }, wardrobe: { tex: 'white_oak_veneer', color: '#fff6e6', rough: 0.65 }, night: { tex: 'white_oak_veneer', color: '#cfae80', rough: 0.75 }, vanity: { color: '#22313f', rough: 0.45 },
        pendant: { color: '#1b1d1f', rough: 0.4, side: 2 }, tote: { tex: 'rough_linen', color: '#cfcabd' }, bookA: { color: '#8a6a3a', rough: 0.7 }, bookB: { color: '#dcd7cb', rough: 0.7 }, bookC: { color: '#22313f', rough: 0.7 },
        art1: { draw: hills('#dfe0da', ['#b9bdb4', '#8c958d', '#56646a', '#22313f'], '#c79b4e'), rough: 0.9 }, art2: { draw: bars('#e8e2d3', [['#22313f', 0.14, 0.12, 0.28, 0.5], ['#c79b4e', 0.46, 0.12, 0.4, 0.22], ['#7d8268', 0.46, 0.38, 0.4, 0.5], ['#cdb994', 0.14, 0.66, 0.28, 0.22]]), rough: 0.9 }, art3: { draw: stem('#e6e0cf', '#4d5440', 10), rough: 0.9 },
      },
      rooms: { '*': { floor: 'floor', wall: 'wall' }, bed: { floor: 'floor', wall: 'wall', walls: { e: 'ink' } }, bed2: { floor: 'floor', wall: 'wall', walls: { e: 'moss' } }, bed3: { floor: 'floor', wall: 'wall', walls: { n: 'sand' } }, bath: { floor: 'tileFloor', wall: 'tileWall' }, shower: { floor: 'tileChk', wall: 'wall', walls: { s: 'tileDark', w: 'tileDark' }, half: { e: { mat: 'tileDark', h: 1.2 }, n: { mat: 'tileDark', h: 1.2 } } }, terrace: { floor: 'deck', wall: 'wall' } },
    },
    build(k) {
      const L = 'living', B = 'bed', C = 'bed2', D = 'bed3', H = 'hall', E = 'lobby', T = 'bath', W = 'shower', S = 'store', R = 'terrace', kn = { handle: 'bar', hw: 'black' };
      k.on(L, 'e', 1.9, () => { k.place('sofa_chaise', 0, 0, 0.04, 0, { back: true, mats: { fabric: 'sofa', legs: 'legs', c1: 'cushB', c2: 'cushC', c3: 'cushA' } }); });
      rug(k, L, 2.9, 1.9, 2.4, 2.9); k.in(L, 2.65, 1.75, 0, () => { k.place('modern_coffee_table_01', 0, 0, 0, 0); book(k, 0.04, 0.392, 0.25, 0.2, 0.27, 0.024, 'bookC', 0.2); k.place('brass_vase_03', 0, 0.392, -0.25, 0, { s: 0.8 }); });
      k.in(L, 1.45, 0.85, 0.75, () => k.place('mid_century_lounge_chair', 0, 0, 0, 0, { s: 0.9 })); k.in(L, 4.8, 0.46, 0, () => floorLamp(k, 0, 0)); k.in(L, 0.52, 0.6, 0.6, () => k.place('potted_plant_01')); k.in(L, 0.45, 4.1, 1.6, () => k.place('potted_plant_02', 0, 0, 0, 0, { s: 1.1 }));
      k.in(L, 2.5, 4.15, 0, () => { k.place('wooden_table_02', 0, 0, 0, 0, { s: [1.65, 0.93, 1.25] }); lemons(k, -0.4, 0.745, 0); k.place('ceramic_vase_02', 0.3, 0.745, 0, 0, { s: 0.8 }); }); for (const x of [1.9, 2.5, 3.1]) { chair(k, L, x, 3.48, 0); chair(k, L, x, 4.82, Math.PI); }
      for (const x of [2.0, 3.0]) pendant(k, L, x, 4.15, { r: 0.2, y: 1.62, power: 1.8 });
      kitchen(k, L, 's', 2.3, [['larder', 1.0], ['ovens', 0.6], ['tall', 0.6], ['drawers', 0.8], ['sink', 0.8], ['doorR', 0.8]], { ...kn, up: [['L', 0.3, 0.8], ['L', 1.1, 0.8], ['R', 1.9, 0.8]] });
      k.on(L, 's', 2.3, () => { k.place('vintage_electric_kettle', 1.9, 0.905, 0.22, -0.5); k.place('wooden_cutting_board', 0.2, 0.905, 0.0075, 0, { rx: -1.35, back: true }); k.place('jug_01', 0.5, 0.905, 0.2, 0.7); socket(k, 1.6, 1.16, 0.0075); }, false);
      k.in(L, 2.4, 6.05, 0, () => { const w = 2.2, d = 0.8; k.b(w - 0.1, 0.77, 0.56, 'front', 0, 0.1, 0.08, 0.002); k.b(w - 0.16, 0.1, 0.48, 'plinth', 0, 0, 0.08, 0.001); for (let i = 0; i < 3; i++) front(k, (w - 0.1) / 3 - 0.004, 0.76, (i - 1) * (w - 0.1) / 3, 0.103, 0.36, 'front', { ...kn, hs: i ? -1 : 1 }); for (const s of [-1, 1]) k.b(0.05, 0.87, d - 0.03, 'front', s * (w / 2 - 0.03), 0, 0, 0.002); lie(k, w, d, 'worktop', 0, 0.905, 0); for (const s of [-1, 1]) { k.b(w, 0.034, 0.02, 'worktop', 0, 0.8705, s * (d / 2 - 0.01), 0.002); k.b(0.02, 0.034, d - 0.04, 'worktop', s * (w / 2 - 0.01), 0.8705, 0, 0.002); } hob(k, 0.45, 0.905, 0.08); k.place('pot_enamel_01', 0.6, 0.912, 0.18, 0.4, { s: 0.85 }); teaSet(k, -0.6, 0.905, -0.05, 0.4); });
      for (const x of [1.75, 2.4, 3.05]) k.in(L, x, 5.48, 0.2, () => k.place('metal_stool_01', 0, 0, 0, 0, { s: [0.95, 0.75, 0.95] })); for (const x of [1.8, 3.0]) pendant(k, L, x, 6.0, { r: 0.16, y: 1.75, power: 1.5 });
      curtains(k, L, 'n', 2.6, 5.2); picture(k, L, 'e', 1.4, 1.65, 0.55, 0.74, 'art1', 'black'); picture(k, L, 'e', 2.35, 1.65, 0.55, 0.74, 'art2', 'black'); picture(k, L, 'w', 5.4, 1.6, 0.5, 0.68, 'art3', 'black');
      downlights(k, L, [[1, 6.95], [2.4, 6.95], [3.8, 6.95], [4.4, 5.6], [4.3, 3.8]]); roomSwitch(k, L, 'e', 4.28, 3); sockets(k, L, [['e', 0.35], ['e', 3.6], ['w', 4.6]]); alarm(k, L, 3.9, 4.9);
      rug(k, B, 7.35, 1.9, 1.9, 2.4, 'rug'); bed(k, B, 'e', 1.9); nightstand(k, B, 'e', 0.82, () => k.place('alarm_clock_01', -0.13, 0.5, 0.22, 0.2, { s: 0.8 })); nightstand(k, B, 'e', 2.98, () => book(k, -0.1, 0.5, 0.25, 0.13, 0.2, 0.02, 'bookA', 0.3)); wardrobe(k, B, 's', 7.98, 2.6, { hw: 'black' }); curtains(k, B, 'n', 7.3, 4); chest(k, B, 'w', 2.1, 1.2, 0.78, 0.44, 3, 2, 'night', { hw: 'black' }, () => { mirror(k, 0, 1.45, 0.65, 0.65, { round: true }); k.place('ceramic_vase_01', 0.4, 0.781, 0.2, 0, { s: 0.75 }); });
      k.in(B, 5.95, 0.72, 0.7, () => k.place('modern_arm_chair_01', 0, 0, 0, 0, { s: 0.9 })); picture(k, B, 'e', 1.9, 1.75, 0.85, 0.52, 'art1', 'oak'); pendant(k, B, 7.0, 2.2, { shape: 'globe', r: 0.14, y: 2.0, mat: 'black', power: 2 }); roomSwitch(k, B, 's', 6.4, 1); sockets(k, B, [['w', 3.1]]);
      rug(k, C, 11.3, 1.8, 1.6, 2.2, 'rug2'); bed(k, C, 'e', 1.8); nightstand(k, C, 'e', 0.72); nightstand(k, C, 'e', 2.88); wardrobe(k, C, 's', 11.95, 2.0, { hw: 'black' }); curtains(k, C, 'n', 11.2, 3.6); picture(k, C, 'e', 1.8, 1.75, 0.8, 0.5, 'art3', 'oak'); picture(k, C, 'w', 1.6, 1.6, 0.5, 0.68, 'art2', 'oak'); pendant(k, C, 10.6, 2.2, { shape: 'globe', r: 0.13, y: 2.02, mat: 'black', power: 1.8 }); roomSwitch(k, C, 's', 10.55, 1); sockets(k, C, [['w', 2.4]]);
      bed(k, D, 'n', 12.3, { id: 'bed_single', w: 0.92, n: 3, hh: 1.0 }); wardrobe(k, D, 'w', 7.2, 1.4, { hw: 'black', d: 0.55 }); chest(k, D, 's', 11.29, 0.9, 0.78, 0.4, 3, 1, 'night', { hw: 'black' }, () => { k.place('horse_statue_01', 0.2, 0.781, 0.2, 0.3, { s: 0.8 }); tableLamp(k, -0.25, 0.78, 0.2); }); rollerBlind(k, D, 'e', 6.7, 2.6, 0.35); rug(k, D, 11.35, 6.6, 0.8, 1.3, 'rug2'); picture(k, D, 's', 12.5, 1.6, 0.8, 0.52, 'art2', 'oak'); pendant(k, D, 11.3, 6.7, { r: 0.2, y: 2.0, power: 1.8 }); roomSwitch(k, D, 'n', 11.2, 1); sockets(k, D, [['n', 11.55]]);
      rug(k, H, 8.3, 4.8, 4.6, 0.65, 'mat'); for (const [x, a] of [[7.2, 'art1'], [8.0, 'art3'], [8.8, 'art2']]) picture(k, H, 'n', x, 1.55, 0.42, 0.56, a, 'black'); downlights(k, H, [[6, 4.8], [7.7, 4.8], [9.4, 4.8], [11, 4.8]], 0.8); alarm(k, H, 8.6, 4.8); roomSwitch(k, H, 's', 7.93, 1);
      console_(k, E, 'w', 6.8, 1.0, 0.24, () => { mirror(k, 0, 1.5, 0.6, 0.85); k.place('ceramic_vase_04', 0.3, 0.831, 0.12, 0, { s: 0.7 }); k.place('wicker_basket_02', 0, 0.18, 0.12, 0, { s: 0.5 }); }); hooks(k, E, 'e', 6.7, 5); rug(k, E, 6, 7.6, 0.8, 0.5, 'mat'); intercom(k, E, 'e', 7.5); downlights(k, E, [[6, 6.1], [6, 7.3]], 0.9);
      tub(k, T, 's', 7.75, { taps: -1, hw: 'black' }); wc(k, T, 'e', 6.72, { box: 0.9, plate: 'black' }); vanity(k, T, 'e', 5.86, 0.78, { hw: 'black', mw: 0.7, mh: 0.8 }); towelRail(k, T, 'w', 6.65, 'black'); rug(k, T, 7.6, 6.9, 0.8, 0.5, 'towel'); downlights(k, T, [[7.5, 5.9], [7.5, 6.8], [7.75, 7.6]], 0.9); vent(k, T, 'w', 7.6);
      showerTray(k, W, 's', 9.4, 1.2, 0.9, { open: 0.55, hw: 'black' }); wc(k, W, 'e', 6.72, { box: 0.7, plate: 'black' }); vanity(k, W, 'e', 6.1, 0.5, { hw: 'black', mw: 0.45, round: true, d: 0.4 }); downlights(k, W, [[9.4, 6.0], [9.4, 7.4]], 0.9); vent(k, W, 'w', 6.8);
      k.on(S, 'e', 4.95, () => washer(k)); shelves(k, S, 'e', 4.8, 0.98, 0.32, [1.25, 1.7], 'shelf', () => { k.place('wicker_basket_01', -0.25, 1.277, 0.16, 0.2, { s: 0.75 }); k.place('all_purpose_cleaner', 0.1, 1.277, 0.12, 0.3); k.place('bleach_bottle', 0.24, 1.277, 0.13, -0.2); k.place('cardboard_box_01', 0, 1.727, 0.16, 0.1, { s: 0.55 }); }); downlights(k, S, [[12.2, 4.8]], 0.8);
      // terrace: frameless glass balustrade with a metal cap, table, planters
      const wall = (x, z, w, d) => k.in(R, x, z, 0, () => { const along = w > d, len = along ? w : d, n = rnd(len / 1.25), at = (q) => [along ? q : 0, along ? 0 : q]; k.b(w, 0.16, d, 'metalOut', 0, -0.06, 0, 0.004, 0.4); for (let i = 0; i < n; i++) { const [px, pz] = at(((i + 0.5) / n - 0.5) * len); k.b(along ? len / n - 0.02 : 0.016, 1.06, along ? 0.016 : len / n - 0.02, 'glassSheet', px, 0.1, pz, 0.002, 1); } k.b(along ? w : 0.045, 0.03, along ? 0.045 : d, 'metalOut', 0, 1.15, 0, 0.004, 0.4); });
      wall(-2.05, -0.12, 3.74, 0.24); wall(-2.05, 8.12, 3.74, 0.24); wall(-3.92, 4, 0.24, 8);
      k.in(R, -2.2, 5.5, 0.15, () => k.place('outdoor_table_chair_set_01')); for (const z of [1.2, 2.2, 3.2]) k.in(R, z === 2.2 ? -3.46 : -3.5, z, P2, () => { const tall = z === 2.2, y = tall ? 0.76 : 0.35; k.place(tall ? 'planter_box_03' : 'planter_box_01'); k.b(0.8, 0.02, tall ? 0.5 : 0.3, 'soil', 0, y, 0, 0.002, 0.15); for (const x of [-0.24, 0.02, 0.27]) k.place('fern_02', x, y + 0.01, 0, x * 9 + z, { s: tall ? 0.8 : 0.65, only: x === 0.02 ? /fern_02_d/ : /fern_02_a/ }); }); k.in(R, -0.75, 7.4, 0.5, () => k.place('potted_plant_01', 0, 0, 0, 0, { s: 1.05 })); k.in(R, -0.62, 4.3, 1, () => k.place('potted_plant_02')); k.in(R, -1.6, 1.5, 1.2, () => k.place('modern_arm_chair_01', 0, 0, 0, 0, { s: 0.9 }));
    },
  },
};

// ------------------------------------------------------------------ the second set of a flat: other colours and, where build() asks for k.second, other furniture
FURNISH.lobby = { ...lobby, style: { ...lobby.style, mats: { ...SHARED, ...lobby.style.mats } } };
const second = (id, mats) => { const f = FURNISH[id]; FURNISH[id + '-b'] = { ...f, style: { ...f.style, mats: { ...f.style.mats, ...mats } } }; };
second('one-bed', { // sage, oat and dark oak
  floor: { tex: 'laminate_floor_03', color: '#d8dcdc' }, wall: { color: '#dcdacf', rough: 0.93 }, clay: { color: '#8d9484', rough: 0.93 }, green: { color: '#93846f', rough: 0.93 }, front: { color: '#6f6858', rough: 0.48 }, front2: { color: '#6f6858', rough: 0.48 }, vanity: { color: '#6f6858', rough: 0.45 },
  sofa: { tex: 'Fabric030', color: '#7d7f6d' }, cushA: { tex: 'poly_wool_herringbone', color: '#b3a383' }, cushB: { tex: 'rough_linen', color: '#cfc6b2' }, cushC: { tex: 'velour_velvet', color: '#7c5442' }, rug: { tex: 'Carpet015', color: '#b9ab98' }, rug2: { tex: 'Carpet016', color: '#9a9484' },
  throw: { tex: 'poly_wool_herringbone', color: '#7d7c6e' }, duvet: { tex: 'stretch_poplin', color: '#cfc9bb', n: 0.5 }, pillow2: { tex: 'rough_linen', color: '#8d9484' }, head: { tex: 'velour_velvet', color: '#665a4c' }, base: { tex: 'rough_linen', color: '#7a7063' }, curtain: { tex: 'rough_linen', color: '#c9c3b1', side: 2 }, wardrobe: { tex: 'oak_veneer_01', color: '#c2bba9', rough: 0.65 }, pendant: { color: '#cfc6b2', rough: 0.5, side: 2 },
  art1: { draw: forms('#e2ddd0', [['#6f7a63', 0.42, 0.6, 0.25, 1.2], ['#b9a37c', 0.6, 0.36, 0.2], ['#7c5442', 0.32, 0.26, 0.08]]), rough: 0.9 }, art2: { draw: hills('#e4dfd0', ['#c4bda6', '#98a08c', '#6f7a63', '#4a5144'], '#c9a15e'), rough: 0.9 }, art3: { draw: stem('#e6e0d0', '#5a5042'), rough: 0.9 },
});
second('studio', { // clay, oat and olive
  floor: { tex: 'laminate_floor_02' }, wall: { color: '#e3dccf', rough: 0.93 }, blue: { color: '#9c8574', rough: 0.93 }, sofa: { tex: 'rough_linen', color: '#a99b85' }, head: { tex: 'velour_velvet', color: '#6d5546' }, base: { tex: 'rough_linen', color: '#857a6b' }, throw: { tex: 'poly_wool_herringbone', color: '#827f69' }, duvet: { tex: 'stretch_poplin', color: '#dcd1c0', n: 0.5 }, pillow2: { tex: 'rough_linen', color: '#96705d' },
  cushA: { tex: 'velour_velvet', color: '#8a5f4d' }, cushC: { tex: 'poly_wool_herringbone', color: '#7b7a62' }, rug: { tex: 'Carpet016', color: '#a89683' }, front: { tex: 'oak_veneer_01', color: '#c2bba9', rough: 0.7 }, leaf: { tex: 'oak_veneer_01', color: '#c2bba9', rough: 0.75 }, shelf: { tex: 'oak_veneer_01', color: '#c2bba9' }, night: { tex: 'oak_veneer_01', color: '#c2bba9', rough: 0.7 }, pendant: { color: '#4a3b32', rough: 0.4, side: 2 },
  art1: { draw: bars('#e8e0d0', [['#6d5546', 0.12, 0.14, 0.34, 0.72], ['#a9785f', 0.5, 0.14, 0.38, 0.3], ['#8b8f74', 0.5, 0.48, 0.38, 0.38]]), rough: 0.9 }, art2: { draw: hills('#e8ddcc', ['#cdb49c', '#ad826a', '#7a5a48', '#4a3b32'], '#c9a15e'), rough: 0.9 }, art3: { draw: stem('#e6dccb', '#5f6549', 9), rough: 0.9 },
});
