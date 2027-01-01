// The print. Every label is one sheet of masks, not of colours: red is the flavour's ink, green is white ink, blue is black gloss on matt black. stage.js gives them their colour, shine and height.
import { table, TOOTH } from './data.mjs';
import { LENGTH, GRIP, vOf, yOf } from '../knurl/shapes.js';
const TAU = Math.PI * 2;
export const W = 2048, H = Math.round(W * LENGTH / TAU), UNIT = W / TAU; // as many dots per unit round the can as up it
const F = W / 2, y = up => (1 - vOf(up)) * H, INK = '#ff0000', WHITE = '#00ff00', GLOSS = '#0000ff';
const face = (g, d, c) => { g.fillStyle = c; g.fill(new Path2D(d)); };
export function mark(g, x, at, k) { g.save(); g.translate(x, at); g.scale(k, k); face(g, TOOTH[0], INK); g.translate(4, 0); face(g, TOOTH[1], WHITE); g.translate(0, 5); face(g, TOOTH[2], GLOSS); g.translate(-4, 0); face(g, TOOTH[3], WHITE); g.restore(); }
const both = f => f.taste.replace('. ', ' + ').replace('.', '').toUpperCase();
export const BACK = { w: 560, top: 1.72, foot: -0.8 }; // the panel: dots round the can, and the heights it runs between
const say = (g, t, x, at, size, col, side = 'left', weight = 900) => { g.font = `${weight} ${size}px Shoulders`; g.textAlign = side; g.fillStyle = col; g.fillText(t, x, at); };
// The back, drawn from its own left edge. Gives the four places the page points at: [x, y, wide, high] in dots, as facts() in data.mjs names them.
function back(g, f) {
  const t = y(BACK.top), e = y(BACK.foot), R = BACK.w - 30, spot = {}; g.fillStyle = '#000'; g.fillRect(0, t - 20, BACK.w, e - t + 20); const rule = (at, h = 5, col = WHITE) => { g.fillStyle = col; g.fillRect(30, at, R - 30, h); };
  say(g, f.name.toUpperCase(), 26, t + 128, 150, INK); mark(g, R - 40, t + 70, 0.84); rule(t + 152, 9); say(g, both(f), 30, t + 200, 40, WHITE, 'left', 800);
  if (!f.idea) { say(g, 'Concept can by 101 Solutions. Not for sale.', 30, e - 22, 31, INK, 'left', 700); return spot; } // a drink of theirs: nothing is claimed about it
  const [fruit, kick] = f.facts.map(x => x[1]), glue = s => s.replaceAll(' ', '\u00a0'); // the words the page points at are never split over two lines
  let at = t + 262, line = 30; for (const w of `Ingredients: ${f.list}`.replace(fruit, glue(fruit)).replace(kick, glue(kick)).split(' ')) { g.font = '700 37px Shoulders'; const l = g.measureText(w + ' ').width; if (line + l > R + 8) { line = 30; at += 42; } say(g, w, line, at, 37, w === 'Ingredients:' ? INK : WHITE, 'left', 700); if (w === glue(fruit) || w === glue(kick)) spot[w === glue(fruit) ? 'fruit' : 'kick'] = [line - 7, at - 34, l + 3, 45]; line += l; }
  at += 28; rule(at); say(g, 'INSIDE', 30, at + 42, 37, INK, 'left', 800); rule(at + 56, 2); table(f).forEach(([r, what], i) => { const b = at + 98 + i * 49; say(g, r, 30, b, 42, WHITE, 'left', 800); say(g, what, R, b, 37, WHITE, 'right', 700); rule(b + 12, 2); spot[r.toLowerCase()] = [22, b - 37, R - 14, 49]; });
  say(g, 'High caffeine content. Not for children.', 30, e - 62, 32, WHITE, 'left', 800); say(g, 'Taste idea by 101 Solutions. Not for sale.', 30, e - 22, 31, INK, 'left', 700); return spot;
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
  // the front: stage.js puts the black panel and the picture of the logo there. Here comes what stands under it, the name of the flavour
  g.fillStyle = '#000'; g.fillRect(F - 0.92 * UNIT, 0, 1.84 * UNIT, H); g.font = '900 100px Shoulders'; const big = Math.min(176, 1.22 * UNIT / g.measureText(f.name.toUpperCase()).width * 100); say(g, f.name.toUpperCase(), F, y(-0.47), big, INK, 'center'); say(g, f.idea ? 'TASTE IDEA BY 101 SOLUTIONS' : 'CONCEPT CAN', F, y(-0.65), f.idea ? 31 : 37, WHITE, 'center', 800);
  // the sides: the mark, the flavour
  for (const x of [F - W * 0.235, F + W * 0.235]) { g.fillStyle = '#000'; g.fillRect(x - 118, y(1.75), 236, y(-0.75) - y(1.75)); mark(g, x, y(1.12), 2); say(g, f.name.toUpperCase(), x, y(0.2), 92, INK, 'center'); say(g, f.idea ? 'TASTE IDEA' : 'CONCEPT', x, y(0.2) + 50, 44, WHITE, 'center', 800); say(g, f.idea ? 'BY 101 SOLUTIONS' : 'CAN', x, y(0.2) + 92, f.idea ? 32 : 44, WHITE, 'center', 800); say(g, 'CUT TO BITE', x, y(-0.66), 46, WHITE, 'center'); }
  // two thin rings hold the grip
  g.fillStyle = INK; g.fillRect(0, y(GRIP.high + 0.075), W, 0.035 * UNIT); g.fillRect(0, y(GRIP.low - 0.04), W, 0.035 * UNIT);
  for (const x of [0, W]) { g.save(); g.translate(x - BACK.w / 2, 0); back(g, f); g.restore(); } // the back, across the seam
  return c;
}
// Cold water: beads from a grain of salt to a pea, many of them run together, in patches; dry rings round the big ones, which drank their neighbours; tracks where one ran. Red and green are the slope of the water, blue says where there is any. About 10 dots are a millimetre.
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const wash = (x, y) => 0.5 + 0.25 * Math.sin(x * 0.011 + 2 * Math.sin(y * 0.008)) + 0.25 * Math.sin(y * 0.017 + x * 0.0061);
function bead(blobs, a, sag) { // one skin over one to four beads, each [x, y, size]: how high the water stands is worked out first, its slope from that
  const c = document.createElement('canvas'), n = 64; c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n), p = d.data, high = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) { const x = (i % n - 31.5) / 30.6, y = (Math.floor(i / n) - 31.5) / 30.6, t = Math.atan2(y, x), out = 1 + 0.07 * Math.sin(2 * t + a) + 0.06 * Math.sin(3 * t + a * 2.3) + 0.03 * Math.sin(5 * t + a * 4) - sag * y; let q = 0; for (const b of blobs) { const u = x - b[0], v = y - b[1], w = 1 - (u * u + v * v) / (b[2] * b[2] * 1.9); if (w > 0) q += w * w; } high[i] = q / out - 0.224; } // .224: where one bead alone ends
  const at = (x, y) => Math.sqrt(Math.max(0, high[Math.min(n - 1, Math.max(0, y)) * n + Math.min(n - 1, Math.max(0, x))]));
  for (let i = 0; i < n * n; i++) { const X = i % n, Y = Math.floor(i / n), sx = (at(X - 1, Y) - at(X + 1, Y)) * 9.3, sy = (at(X, Y - 1) - at(X, Y + 1)) * 9.3, l = Math.hypot(sx, sy), k = 0.94 / Math.sqrt(1 + l * l); p[i * 4] = 128 + 127 * sx * k; p[i * 4 + 1] = 128 - 127 * sy * k; p[i * 4 + 2] = 255; p[i * 4 + 3] = 255 * high[i] * 14; }
  g.putImageData(d, 0, 0); return c;
}
const made = {};
export function water(wide = W) { // drawn once for the shot and the line: the very same drops
  if (made[wide]) return made[wide]; seed = 7;
  const k = wide / W, c = document.createElement('canvas'); c.width = wide; c.height = Math.round(H * k); const g = c.getContext('2d'), one = (a, sag) => bead([[0, 0, 0.8]], a, sag), s2 = [one(1, 0.05), one(2.6, 0.12), one(4.4, 0), one(5.7, 0.2)], joined = [[[-0.3, -0.1, 0.52], [0.34, 0.16, 0.42]], [[-0.1, -0.42, 0.36], [0.08, 0.26, 0.55]], [[-0.36, 0.2, 0.42], [0.2, -0.24, 0.46], [0.42, 0.36, 0.3]], [[0, -0.5, 0.26], [0.06, -0.08, 0.34], [-0.04, 0.38, 0.46]], [[-0.4, -0.3, 0.36], [0.12, -0.12, 0.42], [-0.1, 0.42, 0.36], [0.5, 0.3, 0.26]]].map((b, i) => bead(b, i * 1.7, 0.08)), long = bead([[0, 0.34, 0.5], [0, -0.1, 0.4], [0, -0.5, 0.28]], 1, 0.1); g.scale(k, k); g.fillStyle = '#808000'; g.fillRect(0, 0, W, H);
  const line = y(-0.65); // the small print under the name: no water touches it, so it can be read
  const each = (x, r, f) => { for (const o of x < r + 30 ? [0, W] : x > W - r - 30 ? [0, -W] : [0]) f(x + o); }, onText = (x, y, r, h) => Math.abs(x - W / 2) < 0.7 * UNIT + r && y + h > line - 46 && y - h < line + 18, drop = (x, y, r, h, s) => onText(x, y, r, h) || each(x, r, X => g.drawImage(s, X - r, y - h, r * 2, h * 2)), dry = (x, y, r, h) => each(x, r, X => { g.fillStyle = '#808000'; g.beginPath(); g.ellipse(X, y, r, h, 0, 0, 7); g.fill(); }), any = a => a[Math.floor(rnd() * a.length)], near = x => Math.abs(x - W / 2) < 0.7 * UNIT ? 0.4 : 1; // fewer drops on the logo
  for (let i = 0; i < 6200; i++) { const x = rnd() * W, y = 40 + rnd() * (H - 60), w = wash(x, y); if (rnd() > w * w * 1.9 * near(x)) continue; const r = 1.8 + rnd() ** 2.2 * 6; drop(x, y, r, r * (0.9 + rnd() * 0.3), any(s2)); } // the fine dew
  for (let i = 0; i < 1500; i++) { const x = rnd() * W, y = 60 + rnd() * (H - 90), w = wash(x + 300, y); if (rnd() > w * w * 1.5 * near(x)) continue; const r = 6 + rnd() ** 3 * 16; if (r > 9) dry(x, y, r * 1.35, r * 1.4); drop(x, y, r, r * (0.85 + rnd() * 0.4), any(r > 6.5 && rnd() < 0.55 ? joined : s2)); }
  for (let i = 0; i < 60; i++) { const x = rnd() * W, y = 90 + rnd() * (H - 150); if (rnd() > wash(x + 300, y) * 1.3 * near(x)) continue; const r = 18 + rnd() ** 2 * 16; dry(x, y, r * 1.45, r * 1.5); drop(x, y, r, r * (0.95 + rnd() * 0.35), any(rnd() < 0.6 ? joined : s2)); }
  for (const [x0, y0, len, r] of [[330, 260, 520, 13], [560, 150, 700, 17], [815, 330, 560, 12], [1190, 210, 760, 19], [1330, 620, 380, 11], [1600, 260, 520, 14], [1760, 190, 800, 16]]) { // a track: swept clean, a few beads left behind in it, a heavy head
    const go = y => x0 + 9 * Math.sin(y * 0.017 + x0) + 5 * Math.sin(y * 0.05 + x0 * 2); g.strokeStyle = '#808000'; g.lineWidth = r * 1.7; g.lineCap = 'round'; g.beginPath(); for (let y = y0; y < y0 + len; y += 6) g.lineTo(go(y), y); g.stroke();
    for (let y = y0; y < y0 + len - 40; y += 10 + rnd() ** 2 * 80) { const q = 1.8 + rnd() ** 2 * 6; drop(go(y) + (rnd() - 0.5) * r * 0.5, y, q, q * (1.1 + rnd() * 1.3), any(s2)); } drop(go(y0 + len), y0 + len, r * 1.15, r * 2.3, long); }
  return made[wide] = c;
}
export function noise(n = 256) { // grey clouds that repeat, for smoke, floor and the grain of the paint
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n), out = new Float32Array(n * n);
  for (let o = 4, a = 0.5; o <= 64; o *= 2, a *= 0.55) { const grid = Float32Array.from({ length: o * o }, rnd), s = o / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = Math.floor(x * s), Y = Math.floor(y * s), e = t => t * t * (3 - 2 * t), u = e(x * s - X), v = e(y * s - Y), X1 = (X + 1) % o, Y1 = (Y + 1) % o; out[y * n + x] += a * ((grid[Y * o + X] * (1 - u) + grid[Y * o + X1] * u) * (1 - v) + (grid[Y1 * o + X] * (1 - u) + grid[Y1 * o + X1] * u) * v); } }
  for (let i = 0; i < n * n; i++) { const v = Math.min(1, out[i] / 1.05) * 255; d.data.set([v, rnd() * 255, 0, 255], i * 4); } g.putImageData(d, 0, 0); return c;
}
