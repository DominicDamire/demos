// The print. Every label is one sheet of masks, not of colours: red is the flavour's ink, green is white ink, blue is black gloss on matt black. scene.js gives them their colour, shine and height.
import { TABLE, WORD, TOOTH } from './data.mjs';
import { LENGTH, GRIP, vOf, yOf } from './shapes.js';
const TAU = Math.PI * 2;
export const W = 2048, H = Math.round(W * LENGTH / TAU), UNIT = W / TAU; // as many dots per unit round the can as up it
const F = W / 2, y = up => (1 - vOf(up)) * H, INK = '#ff0000', WHITE = '#00ff00', GLOSS = '#0000ff';
const word = (g, c) => { g.fillStyle = c; for (const [i, d] of WORD.letters.entries()) { g.save(); g.translate(i * WORD.step, 0); g.fill(new Path2D(d), 'evenodd'); g.restore(); } };
const face = (g, d, c) => { g.fillStyle = c; g.fill(new Path2D(d)); };
export function mark(g, x, at, k) { g.save(); g.translate(x, at); g.scale(k, k); face(g, TOOTH[0], INK); g.translate(4, 0); face(g, TOOTH[1], WHITE); g.translate(0, 5); face(g, TOOTH[2], GLOSS); g.translate(-4, 0); face(g, TOOTH[3], WHITE); g.restore(); }
const both = f => f.taste.replace('. ', ' + ').replace('.', '').toUpperCase();
export const BACK = { w: 560, top: 1.72, foot: -0.8 }; // the panel: dots round the can, and the heights it runs between
const say = (g, t, x, at, size, col, side = 'left', weight = 900) => { g.font = `${weight} ${size}px Shoulders`; g.textAlign = side; g.fillStyle = col; g.fillText(t, x, at); };
// The back, drawn from its own left edge. Gives the four places the page points at: [x, y, wide, high] in dots, as facts() in data.mjs names them.
function back(g, f) {
  const t = y(BACK.top), e = y(BACK.foot), R = BACK.w - 30, spot = {}; g.fillStyle = '#000'; g.fillRect(0, t - 20, BACK.w, e - t + 20); const rule = (at, h = 5, col = WHITE) => { g.fillStyle = col; g.fillRect(30, at, R - 30, h); };
  say(g, f.name.toUpperCase(), 26, t + 128, 150, INK); mark(g, R - 40, t + 70, 0.84); rule(t + 152, 9); say(g, both(f), 30, t + 200, 40, WHITE, 'left', 800);
  const [fruit, kick] = f.facts.map(x => x[1]), glue = s => s.replaceAll(' ', '\u00a0'); // the words the page points at are never split over two lines
  let at = t + 262, line = 30; for (const w of `Ingredients: ${f.list}`.replace(fruit, glue(fruit)).replace(kick, glue(kick)).split(' ')) { g.font = '700 37px Shoulders'; const l = g.measureText(w + ' ').width; if (line + l > R + 8) { line = 30; at += 42; } say(g, w, line, at, 37, w === 'Ingredients:' ? INK : WHITE, 'left', 700); if (w === glue(fruit) || w === glue(kick)) spot[w === glue(fruit) ? 'fruit' : 'kick'] = [line - 7, at - 34, l + 3, 45]; line += l; }
  at += 28; rule(at); say(g, 'IN 100 ML', 30, at + 42, 37, INK, 'left', 800); rule(at + 56, 2); TABLE.forEach((r, i) => { const b = at + 98 + i * 49; say(g, r, 30, b, 42, WHITE, 'left', 800); say(g, '[placeholder]', R, b, 37, WHITE, 'right', 700); rule(b + 12, 2); spot[r.toLowerCase()] = [22, b - 37, R - 14, 49]; });
  say(g, 'High caffeine content. Not for children.', 30, e - 62, 32, WHITE, 'left', 800); say(g, 'Concept can by 101 Solutions. Not for sale.', 30, e - 22, 31, INK, 'left', 700); return spot;
}
// The same panel on a sheet of its own, sharp enough to fill the window. spot: the places again, 0 to 1 from the left and from the bottom; high: how far up the can.
export function panel(f, k, c = document.createElement('canvas')) {
  const t = y(BACK.top) - 20, h = y(BACK.foot) - t; c.width = Math.round(BACK.w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.scale(k, k); g.translate(0, -t); const spot = back(g, f);
  c.spot = Object.fromEntries(Object.entries(spot).map(([n, [x, at, w, tall]]) => [n, { u: x / BACK.w, v: 1 - (at + tall - t) / h, w: w / BACK.w, h: tall / h, high: yOf(1 - (at + tall / 2) / H) }])); return c;
}
export const PANEL = { v: 1 - y(BACK.foot) / H, h: (y(BACK.foot) - y(BACK.top) + 20) / H }; // where that sheet lies on the label

export function label(f, c = document.createElement('canvas'), wide = W) {
  const k = wide / W; c.width = wide; c.height = Math.round(H * k); const g = c.getContext('2d'); g.scale(k, k); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  // black on black: the grip again, eight times larger, one face of every tooth in gloss, clear of its neighbours
  const n = 11, tw = W / n, th = tw * 1.4; for (let r = -1; r < H / th + 1; r += 0.5) for (let i = -1; i <= n; i++) { g.save(); g.translate((i + (r % 1 ? 0.5 : 0)) * tw, r * th); g.scale(tw / 116, th / 163); face(g, TOOTH[0], GLOSS); g.restore(); }
  // the front: the name climbs the can from the grip to the neck
  const foot = y(GRIP.high + 0.16), head = y(1.98), long = foot - head, tall = 1.3 * UNIT; g.save(); g.translate(F - tall / 2 - 26, foot); g.rotate(-Math.PI / 2); g.scale(long / WORD.wide, tall / WORD.high); g.lineWidth = 15; g.lineJoin = 'miter'; g.strokeStyle = '#000'; for (const [i, d] of WORD.letters.entries()) { g.save(); g.translate(i * WORD.step, 0); g.stroke(new Path2D(d)); g.restore(); } word(g, INK); g.restore();
  g.save(); g.translate(F + tall / 2 + 22, foot); g.rotate(-Math.PI / 2); g.fillStyle = '#000'; g.fillRect(-12, -26, long + 24, 92); say(g, f.name.toUpperCase(), 0, 46, 66, WHITE); say(g, both(f), long, 40, 34, WHITE, 'right', 800); g.restore();
  // the sides: the mark, the flavour
  for (const x of [F - W * 0.235, F + W * 0.235]) { g.fillStyle = '#000'; g.fillRect(x - 118, y(1.75), 236, y(-0.75) - y(1.75)); mark(g, x, y(1.12), 2); say(g, f.name.toUpperCase(), x, y(0.2), 92, INK, 'center'); say(g, 'ENERGY', x, y(0.2) + 50, 44, WHITE, 'center', 800); say(g, 'DRINK', x, y(0.2) + 92, 44, WHITE, 'center', 800); say(g, '500 ML', x, y(-0.66), 58, WHITE, 'center'); }
  // two thin rings hold the grip
  g.fillStyle = INK; g.fillRect(0, y(GRIP.high + 0.075), W, 0.035 * UNIT); g.fillRect(0, y(GRIP.low - 0.04), W, 0.035 * UNIT);
  for (const x of [0, W]) { g.save(); g.translate(x - BACK.w / 2, 0); back(g, f); g.restore(); } // the back, across the seam
  return c;
}
// Cold water: beads from a grain of salt to a pea, tracks where one ran. Red and green are the slope of the water, blue is the frost under the neck.
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const wash = (x, y) => 0.5 + 0.25 * Math.sin(x * 0.011 + 2 * Math.sin(y * 0.008)) + 0.25 * Math.sin(y * 0.017 + x * 0.0061);
function bead(a, b, sag) { // never quite round: two waves on the outline and a heavier foot
  const c = document.createElement('canvas'), n = 96; c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const x = (i % n - 47.5) / 46, y = (Math.floor(i / n) - 47.5) / 46, t = Math.atan2(y, x), r = Math.hypot(x, y) * (1.08 + 0.05 * Math.sin(2 * t + a) + 0.045 * Math.sin(3 * t + b) - sag * y), k = r < 1 ? 0.2 * r + 0.72 * r ** 4 : 0, q = Math.hypot(x, y) || 1; d.data.set([128 + 127 * x / q * k, 128 - 127 * y / q * k, 0, 255 * Math.min(1, Math.max(0, (1 - r) * 12))], i * 4); }
  g.putImageData(d, 0, 0); return c;
}
export function water(wide = W) {
  const k = wide / W, c = document.createElement('canvas'); c.width = wide; c.height = Math.round(H * k); const g = c.getContext('2d'), beads = Array.from({ length: 7 }, () => bead(rnd() * 6, rnd() * 6, rnd() * 0.14)), long = bead(1, 2, 0.24); g.scale(k, k); g.fillStyle = '#808000'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter'; const cold = g.createLinearGradient(0, 20, 0, 330); cold.addColorStop(0, '#000090'); cold.addColorStop(0.4, '#000040'); cold.addColorStop(1, '#000000'); g.fillStyle = cold; g.fillRect(0, 0, W, 330); g.globalCompositeOperation = 'source-over';
  const drop = (x, y, r, h, s) => { for (const o of x < 60 ? [0, W] : x > W - 60 ? [0, -W] : [0]) g.drawImage(s, x + o - r, y - h, r * 2, h * 2); };
  for (let i = 0; i < 2300; i++) { const x = rnd() * W, y = 40 + rnd() * (H - 60); if (rnd() > wash(x, y) * 1.1) continue; const r = 1.6 + rnd() ** 3 * 4; drop(x, y, r, r * (1 + rnd() * 0.2), beads[i % 7]); }
  for (let i = 0; i < 260; i++) { const x = rnd() * W, y = 60 + rnd() * (H - 90); if (rnd() > wash(x + 300, y) * 1.2) continue; const r = 5 + rnd() ** 4 * 14; drop(x, y, r, r * (1 + rnd() * 0.3), beads[i % 7]); }
  for (const [x0, y0, len, r] of [[330, 260, 520, 13], [560, 150, 700, 14], [815, 330, 560, 12], [1190, 210, 760, 15], [1330, 620, 380, 11], [1600, 260, 520, 13], [1760, 190, 800, 14]]) {
    const at = y => x0 + 7 * Math.sin(y * 0.021 + x0) + 4 * Math.sin(y * 0.06); g.strokeStyle = '#808000'; g.lineWidth = r * 1.5; g.lineCap = 'round'; g.beginPath(); for (let y = y0; y < y0 + len; y += 6) g.lineTo(at(y), y); g.stroke();
    for (let y = y0; y < y0 + len - 30; y += 14 + rnd() * 46) { const q = 2 + rnd() * 4.5; drop(at(y), y, q, q * (1.2 + rnd() * 0.8), beads[Math.floor(rnd() * 7)]); } drop(at(y0 + len), y0 + len, r, r * 1.75, long); }
  return c;
}
export function lid(n = 1024) { // black anodised, brushed: the light fans out over the grain
  const c = document.createElement('canvas'), k = 1024 / 1.72, m = 512; c.width = c.height = n; const g = c.getContext('2d'); g.scale(n / 1024, n / 1024); g.fillStyle = '#8d9096'; g.fillRect(0, 0, 1024, 1024);
  const f = g.createConicGradient(-0.5, m, m); [[0, '#ffffff'], [0.09, '#8a8d93'], [0.2, '#5a5d63'], [0.31, '#9ea1a6'], [0.42, '#e8e9eb'], [0.5, '#ffffff'], [0.6, '#85888e'], [0.72, '#54575d'], [0.84, '#989ba0'], [0.94, '#eeeff0'], [1, '#ffffff']].forEach(a => f.addColorStop(...a)); g.fillStyle = f; g.beginPath(); g.arc(m, m, 0.68 * k, 0, TAU); g.fill();
  for (let i = 0; i < 1300; i++) { const y = rnd() * 1024, x = rnd() * 1024 - 200; g.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${0.03 + rnd() * 0.12})` : `rgba(20,22,26,${0.02 + rnd() * 0.12})`; g.fillRect(x, y, 150 + rnd() * 700, 1); }
  const round = (r, w, s) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.arc(m, m, r * k, 0, TAU); g.stroke(); }; round(0.655, 10, '#0a0b0d99'); round(0.608, 5, '#0a0b0d99'); round(0.585, 7, '#ffffffaa'); round(0.56, 5, '#0a0b0d88'); round(0.7, 26, '#050506cc');
  const oval = (x, y, a, b, w, s) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.ellipse(m + x * k, m + y * k, a * k, b * k, 0, 0, TAU); g.stroke(); }; oval(0, 0.36, 0.268, 0.213, 5, '#08090bcc'); oval(0, 0.362, 0.277, 0.222, 2, '#ffffffaa');
  return c;
}
export function pool() { // the drink inside: black, with a ring of foam and one window of light on it
  const c = document.createElement('canvas'); c.width = 256; c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#050506'; g.fillRect(0, 0, 256, 200); g.save(); g.beginPath(); g.ellipse(128, 138, 106, 78, 0, 0, TAU); g.clip(); const f = g.createLinearGradient(0, 60, 0, 216); f.addColorStop(0, '#585858'); f.addColorStop(1, '#c8c8c8'); g.fillStyle = f; g.fillRect(0, 0, 256, 220);
  for (let i = 0; i < 520; i++) { const a = rnd() * TAU, k = 1 - rnd() ** 2.4 * 0.42, r = 1 + rnd() ** 3 * 6; g.fillStyle = `rgba(255,255,255,${0.1 + rnd() * 0.3})`; g.beginPath(); g.arc(128 + Math.cos(a) * 102 * k, 138 + Math.sin(a) * 74 * k, r, 0, TAU); g.fill(); } g.fillStyle = '#ffffffcc'; g.beginPath(); g.ellipse(98, 118, 24, 7, -0.35, 0, TAU); g.fill(); g.restore(); return c;
}
export function noise(n = 256) { // grey clouds that repeat, for smoke, floor and the grain of the paint
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n), out = new Float32Array(n * n);
  for (let o = 4, a = 0.5; o <= 64; o *= 2, a *= 0.55) { const grid = Float32Array.from({ length: o * o }, rnd), s = o / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = Math.floor(x * s), Y = Math.floor(y * s), e = t => t * t * (3 - 2 * t), u = e(x * s - X), v = e(y * s - Y), X1 = (X + 1) % o, Y1 = (Y + 1) % o; out[y * n + x] += a * ((grid[Y * o + X] * (1 - u) + grid[Y * o + X1] * u) * (1 - v) + (grid[Y1 * o + X] * (1 - u) + grid[Y1 * o + X1] * u) * v); } }
  for (let i = 0; i < n * n; i++) { const v = Math.min(1, out[i] / 1.05) * 255; d.data.set([v, rnd() * 255, 0, 255], i * 4); } g.putImageData(d, 0, 0); return c;
}
