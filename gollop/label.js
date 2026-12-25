// The printed cans. Each label is drawn once on a canvas: the front is a face in the middle, the back is a dark panel with the small print, the upright name stands between them.
import { ink } from './wordmark.mjs';
import { BACK, CAN, KEEP, nutrition } from './data.mjs';
const ART = 1160, UP = 78; // the art is drawn on a taller sheet, the shoulder takes its first 78 lines
export const W = 2048, H = ART - UP; // same number of pixels per unit round the can and up it
const TAU = Math.PI * 2, F = W / 2, WHITE = '#fffdf6';

const wrap = (g, f) => { for (const x of [-W, 0, W]) { g.save(); g.translate(x, 0); f(); g.restore(); } }; // anything that crosses the seam
const dot = (g, x, y, r, c, ry = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, TAU); g.fill(); };
const line = (g, d, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
const wave = (g, y, amp, n, c, from = 0) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, ART); for (let x = 0; x <= W; x += 8) g.lineTo(x, y + Math.sin(from + x / W * TAU * n) * amp); g.lineTo(W, ART); g.fill(); };

const GROUND = {
  rhubarb(g, f) { // stalks, with custard running down over them
    for (let i = 0; i < 16; i++) { const x = i * 128; g.fillStyle = i % 2 ? f.a : '#ff87b0'; g.fillRect(x, 0, 129, ART); g.fillStyle = f.pop; g.fillRect(x + 118, 0, 10, ART); }
    g.fillStyle = f.b; g.beginPath(); g.moveTo(0, 0);
    const deep = [250, 190, 330, 210, 270, 180, 300, 230]; for (let i = 0; i < 16; i++) { const x = i * 128, d = deep[i % 8] + 20; g.lineTo(x, 150); g.bezierCurveTo(x + 14, 150, x + 20, 165, x + 20, 190); g.lineTo(x + 20, d); g.arc(x + 64, d, 44, Math.PI, 0, true); g.lineTo(x + 108, 190); g.bezierCurveTo(x + 108, 165, x + 114, 150, x + 128, 150); }
    g.lineTo(W, 0); g.fill();
  },
  orange(g, f) { // a sun with twenty-eight rays round the mouth
    g.fillStyle = f.a; g.fillRect(0, 0, W, ART);
    wrap(g, () => { for (const c of [F]) { g.save(); g.beginPath(); g.rect(c - F, 0, W, ART); g.clip(); g.fillStyle = f.b; for (let i = 0; i < 28; i += 2) { g.beginPath(); g.moveTo(c, 700); g.arc(c, 700, 1500, i / 28 * TAU, (i + 1) / 28 * TAU); g.fill(); } g.restore(); } });
    dot(g, F, 700, 372, f.pop); dot(g, F, 700, 345, f.a);
  },
  gooseberry(g, f) { // berries with their seams
    g.fillStyle = f.a; g.fillRect(0, 0, W, ART); const at = [[200, 180, 150], [560, 420, 120], [190, 640, 190], [560, 930, 170], [150, 1040, 110], [1480, 300, 170], [1880, 470, 150], [1500, 760, 130], [1850, 900, 190], [1520, 1080, 110], [760, 80, 90], [1290, 70, 110], [1700, 90, 80]];
    for (const [x, y, r] of at) wrap(g, () => { dot(g, x, y, r, f.b); g.strokeStyle = f.pop; g.lineWidth = 9; for (const k of [0.25, 0.62, 0.92]) { g.beginPath(); g.ellipse(x, y, r * k, r, 0, 0, TAU); g.stroke(); } });
  },
  currant(g, f) { // two liquorice wheels, one behind the face
    g.fillStyle = f.a; g.fillRect(0, 0, W, ART);
    for (const c of [0, F]) wrap(g, () => { g.save(); g.beginPath(); g.rect(c - W / 4, 0, W / 2, ART); g.clip(); g.strokeStyle = c ? f.b : f.pop; g.lineWidth = 44; g.beginPath(); for (let a = 0; a < TAU * 11; a += 0.1) { const r = 14 + a * 14.5; g.lineTo(c + Math.cos(a) * r, 680 + Math.sin(a) * r); } g.stroke(); g.restore(); });
  },
  lemon(g, f) { // sun over the sea
    g.fillStyle = f.a; g.fillRect(0, 0, W, ART); dot(g, F, 560, 430, f.b); wrap(g, () => dot(g, 0, 560, 430, f.b));
    wave(g, 740, 26, 9, '#fffdf6'); wave(g, 775, 26, 9, '#2f8ff5', 0.5); wave(g, 890, 24, 9, '#fffdf6', 2); wave(g, 920, 24, 9, f.pop, 2.4);
  },
};
const eye = (g, x, y, r, look = [0, 0]) => { dot(g, x, y, r + 9, '#1c0516', r * 1.12 + 9); dot(g, x, y, r, WHITE, r * 1.12); dot(g, x + look[0], y + look[1], r * 0.5, '#1c0516'); dot(g, x + look[0] - r * 0.16, y + look[1] - r * 0.2, r * 0.15, WHITE); };
function mouth(g, d, f, { tongue = '#ff7aa8', teeth, low }) { // d is a closed outline round 0,0
  const p = new Path2D(d); g.save(); g.translate(F, 760); g.lineJoin = 'round'; g.strokeStyle = '#1c0516'; g.lineWidth = 26; g.stroke(p); g.clip(p); g.fillStyle = f.ink; g.fillRect(-400, -400, 800, 800);
  dot(g, 0, low, 150, tongue, 110); g.strokeStyle = '#1c051655'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, low - 78); g.lineTo(0, low + 60); g.stroke();
  if (teeth) { g.fillStyle = WHITE; g.fill(new Path2D(teeth)); } g.restore();
}
const FACE = {
  rhubarb(g, f) { eye(g, F - 98, 545, 66, [18, 20]); eye(g, F + 98, 545, 66, [-18, 20]); mouth(g, 'M-190 -60Q0 -118 190 -60Q206 170 0 176Q-206 170 -190 -60Z', f, { low: 150, teeth: 'M-150 -130H150V-52Q148 -28 124 -28H26Q2 -28 0 -50Q-2 -28 -26 -28H-124Q-148 -28 -150 -52Z' }); },
  orange(g, f) { eye(g, F - 100, 560, 62, [10, 14]); eye(g, F + 100, 560, 62, [-10, 14]); line(g, `M${F - 185} 455L${F - 50} 505M${F + 185} 455L${F + 50} 505`, 34, '#1c0516'); mouth(g, 'M-175 -50L175 -50Q190 150 0 160Q-190 150 -175 -50Z', f, { low: 160, tongue: f.pop, teeth: 'M-200 -60H200V-40L170 -40L135 12L100 -40L60 -40L0 -14L-60 -40L-100 -40L-135 12L-170 -40H-200Z' });
    for (const [x, y] of [[-232, 640], [232, 610]]) { g.fillStyle = WHITE; const p = new Path2D(`M${F + x} ${y - 46}C${F + x + 44} ${y + 6} ${F + x + 34} ${y + 44} ${F + x} ${y + 44}C${F + x - 34} ${y + 44} ${F + x - 44} ${y + 6} ${F + x} ${y - 46}Z`); line(g, '', 0, '#0000'); g.strokeStyle = '#1c0516'; g.lineWidth = 16; g.stroke(p); g.fill(p); } },
  gooseberry(g, f) { dot(g, F, 700, 310, f.a, 335); eye(g, F - 98, 560, 68, [16, 10]); line(g, `M${F + 38} 580Q${F + 100} 520 ${F + 166} 580`, 34, '#1c0516'); mouth(g, 'M-150 -30Q0 20 150 -30Q150 130 10 136Q-150 130 -150 -30Z', f, { low: 120, teeth: 'M-60 -40H60V22Q58 40 40 40H-40Q-58 40 -60 22Z' }); },
  currant(g, f) { for (const s of [-1, 1]) { eye(g, F + s * 98, 560, 66, [0, 22]); g.fillStyle = f.pop; g.strokeStyle = '#1c0516'; g.lineWidth = 16; g.beginPath(); g.ellipse(F + s * 98, 560, 70, 78, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); } mouth(g, 'M-185 -40Q-60 10 0 -10Q60 10 185 -40Q150 130 0 140Q-150 130 -185 -40Z', f, { low: 130, tongue: '#8d3bff', teeth: 'M-120 -40H-60L-90 46ZM120 -40H60L90 46Z' }); },
  lemon(g, f) { g.fillStyle = '#1c0516'; g.fill(new Path2D(`M${F - 205} 500H${F + 205}L${F + 190} 585Q${F + 178} 645 ${F + 110} 645Q${F + 40} 645 ${F + 20} 560H${F - 20}Q${F - 40} 645 ${F - 110} 645Q${F - 178} 645 ${F - 190} 585Z`)); line(g, `M${F - 160} 535L${F - 120} 535M${F + 60} 535L${F + 100} 535`, 18, WHITE); mouth(g, 'M-160 -20Q0 30 160 -20Q170 140 0 150Q-170 140 -160 -20Z', f, { low: 140, teeth: 'M-190 -40H190V6Q0 56 -190 6Z' }); },
};
const say = (g, text, x, y, size, c, turn = 0, most = 9999) => { g.save(); g.translate(x, y); g.rotate(turn); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.font = `900 ${size}px Gabarito`; const w = g.measureText(text).width; if (w > most) g.font = `900 ${size * most / w}px Gabarito`; g.fillText(text, 0, 0); g.restore(); };

// Cold water on the can: beads from a grain of salt to a pea, clean tracks where one ran, a breath of frost under the neck. Red and green are the slope of the water, blue is the frost.
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const wash = (x, y) => 0.5 + 0.25 * Math.sin(x * 0.011 + 2 * Math.sin(y * 0.008)) + 0.25 * Math.sin(y * 0.017 + x * 0.0061); // where the can is wetter
function bead(a, b, sag) { // a drop is never quite round: two waves on its outline and a heavier foot
  const c = document.createElement('canvas'), n = 96; c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const x = (i % n - 47.5) / 46, y = (Math.floor(i / n) - 47.5) / 46, t = Math.atan2(y, x), r = Math.hypot(x, y) * (1.08 + 0.05 * Math.sin(2 * t + a) + 0.045 * Math.sin(3 * t + b) - sag * y), k = r < 1 ? 0.2 * r + 0.72 * r ** 4 : 0, q = Math.hypot(x, y) || 1; d.data.set([128 + 127 * x / q * k, 128 - 127 * y / q * k, 0, 255 * Math.min(1, Math.max(0, (1 - r) * 12))], i * 4); }
  g.putImageData(d, 0, 0); return c;
}
export function water() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), beads = Array.from({ length: 7 }, () => bead(rnd() * 6, rnd() * 6, rnd() * 0.14)), long = bead(1, 2, 0.24); g.fillStyle = '#808000'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter'; const cold = g.createLinearGradient(0, 40, 0, 380); cold.addColorStop(0, '#0000a0'); cold.addColorStop(0.4, '#000050'); cold.addColorStop(1, '#000000'); g.fillStyle = cold; g.fillRect(0, 0, W, 380); g.globalCompositeOperation = 'source-over';
  const drop = (x, y, r, h, s) => { for (const o of x < 60 ? [0, W] : x > W - 60 ? [0, -W] : [0]) g.drawImage(s, x + o - r, y - h, r * 2, h * 2); };
  for (let i = 0; i < 2600; i++) { const x = rnd() * W, y = 60 + rnd() * (H - 80); if (rnd() > wash(x, y) * 1.1) continue; const r = 1.6 + rnd() ** 3 * 4; drop(x, y, r, r * (1 + rnd() * 0.2), beads[i % 7]); }
  for (let i = 0; i < 330; i++) { const x = rnd() * W, y = 70 + rnd() * (H - 100); if (rnd() > wash(x + 300, y) * 1.3) continue; const r = 5 + rnd() ** 4 * 15; drop(x, y, r, r * (1 + rnd() * 0.3), beads[i % 7]); }
  for (const [x0, y0, len, r] of [[130, 220, 420, 13], [420, 120, 520, 15], [790, 170, 300, 11], [1395, 130, 610, 16], [1290, 420, 330, 11], [1660, 240, 360, 13], [1900, 150, 500, 15]]) { // it ran: the way down is wiped, a few beads stay behind
    const at = y => x0 + 7 * Math.sin(y * 0.021 + x0) + 4 * Math.sin(y * 0.06); g.strokeStyle = '#808000'; g.lineWidth = r * 1.5; g.lineCap = 'round'; g.beginPath(); for (let y = y0; y < y0 + len; y += 6) g.lineTo(at(y), y); g.stroke();
    for (let y = y0; y < y0 + len - 30; y += 14 + rnd() * 46) { const q = 2 + rnd() * 4.5; drop(at(y), y, q, q * (1.2 + rnd() * 0.8), beads[Math.floor(rnd() * 7)]); } drop(at(y0 + len), y0 + len, r, r * 1.75, long); }
  return c;
}
export function lid() { // brushed aluminium seen from above: the light fans out over the grain, a stamped ring, the score line, a few stamped words
  const n = 1024, c = document.createElement('canvas'), k = n / 1.72, m = n / 2; c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#d4d7db'; g.fillRect(0, 0, n, n);
  if (g.createConicGradient) { const f = g.createConicGradient(-0.5, m, m); [[0, '#ffffff'], [0.09, '#a9adb3'], [0.2, '#7d8188'], [0.31, '#b9bdc2'], [0.42, '#f1f2f4'], [0.5, '#ffffff'], [0.6, '#a2a6ac'], [0.72, '#74787f'], [0.84, '#b4b8bd'], [0.94, '#f4f5f6'], [1, '#ffffff']].forEach(a => f.addColorStop(...a)); g.fillStyle = f; g.beginPath(); g.arc(m, m, 0.68 * k, 0, TAU); g.fill(); }
  for (let i = 0; i < 1500; i++) { const y = rnd() * n, x = rnd() * n - 200; g.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${0.03 + rnd() * 0.13})` : `rgba(40,44,52,${0.02 + rnd() * 0.1})`; g.fillRect(x, y, 150 + rnd() * 700, 1); }
  const round = (r, w, s) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.arc(m, m, r * k, 0, TAU); g.stroke(); }; round(0.655, 10, '#2a2d3455'); round(0.608, 5, '#2a2d3466'); round(0.585, 7, '#ffffffaa'); round(0.56, 5, '#2a2d3444'); round(0.7, 26, '#23262c88');
  const oval = (x, y, a, b, w, s) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.ellipse(m + x * k, m + y * k, a * k, b * k, 0, 0, TAU); g.stroke(); }; oval(0, 0.36, 0.268, 0.213, 4, '#22252b99'); oval(0, 0.362, 0.276, 0.221, 2, '#ffffffcc'); oval(0, -0.02, 0.17, 0.2, 5, '#22252b33');
  g.font = '800 34px Gabarito'; g.textAlign = 'center'; g.textBaseline = 'middle'; const words = 'GULP IT  ·  BURP IT  ·  BLAME THE DOG'; [...words].forEach((l, i) => { const a = (i - (words.length - 1) / 2) * 0.088; g.save(); g.translate(m, m); g.rotate(a); g.translate(0, -0.49 * k); g.fillStyle = '#ffffffcc'; g.fillText(l, 0, 1.6); g.fillStyle = '#3a3e46aa'; g.fillText(l, 0, 0); g.restore(); });
  return c;
}
export function pool() { // through the hole: the near lip hides the front, the far wall is dark, the drink lies below with a ring of foam
  const c = document.createElement('canvas'); c.width = 256; c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#0b0708'; g.fillRect(0, 0, 256, 200); g.save(); g.beginPath(); g.ellipse(128, 142, 104, 74, 0, 0, TAU); g.clip(); const f = g.createLinearGradient(0, 70, 0, 200); f.addColorStop(0, '#2e2e2e'); f.addColorStop(0.45, '#6d6d6d'); f.addColorStop(1, '#3c3c3c'); g.fillStyle = f; g.fillRect(0, 0, 256, 200);
  g.lineWidth = 2; for (let i = 0; i < 46; i++) { const a = -Math.PI + rnd() * Math.PI, r = 2 + rnd() * 6, q = 0.9 + rnd() * 0.08, x = 128 + Math.cos(a) * 104 * q, y = 142 + Math.sin(a) * 74 * q; g.fillStyle = '#8a8a8a88'; g.strokeStyle = '#ffffffaa'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); } g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(88, 122, 26, 6, -0.25, 0, TAU); g.fill(); g.restore(); return c;
}
// The back of the can. 660 by 808 lines of the sheet, centred on the seam. Drawn small on the label of every can, and once more, large, for the can that turns its back to you.
export const PANEL = { w: 660, h: 808, top: 206 - UP };
const BARS = [3, 1, 2, 1, 1, 3, 2, 1, 1, 2, 3, 1, 1, 1, 2, 2, 1, 3, 1, 2, 2, 1, 1, 1, 3, 2, 1, 2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 1, 1, 3];
function panel(g, f) { // gives back how far down each fact stands
  const at = {}, L = 42, R = 618, b = BACK[f.id], put = (t, x, y, size, weight = 600, c = WHITE, side = 'left') => { g.font = `${weight} ${size}px Gabarito`; g.fillStyle = c; g.textAlign = side; g.fillText(t, x, y); return g.measureText(t).width; }, rule = (y, h, c = WHITE) => { g.fillStyle = c; g.fillRect(L, y, R - L, h); };
  g.save(); g.textBaseline = 'alphabetic'; g.fillStyle = f.ink; g.beginPath(); g.roundRect(0, 0, 660, 808, 44); g.fill(); g.strokeStyle = f.b; g.lineWidth = 7; g.beginPath(); g.roundRect(13, 13, 634, 782, 33); g.stroke();
  g.font = '900 44px Gabarito'; const name = `${f.one} & ${f.two.toLowerCase()}`, wide = g.measureText(name).width; put(name, L, 72, Math.min(44, 44 * 452 / wide), 900, f.b); put(`${CAN} ml`, R, 72, 32, 900, WHITE, 'right'); rule(90, 6);
  // the list, broken into lines by hand: the canvas has no paragraphs
  const words = [['Ingredients:', 901], ['sparkling', 600], ['water,', 600], [b.fruit, 900], ['juice', 900], [`${b.share}%,`, 900], ...b.rest.join(', ').concat('.').split(' ').map(w => [w, 600])];
  const flow = (lead, y, ink) => { let x = L, n = 1; for (const [w, weight] of words) { g.font = `${weight > 600 ? 900 : 600} 30px Gabarito`; const long = g.measureText(w).width; if (x + long > R) { x = L; y += lead; n++; } if (ink) put(w, x, y, 30, weight > 600 ? 900 : 600, weight === 900 ? f.b : WHITE); if (w.includes('%')) at.fruit = y - 10; x += long + 8; } return n; };
  if (flow(0, 0) > 3) flow(36, 126, true); else flow(41, 134, true);
  rule(248, 6); put('Nutrition', L, 284, 27, 900); put('in 100 ml', 408, 284, 23, 800, f.b, 'right'); put('in this can', R, 284, 23, 800, f.b, 'right');
  nutrition(f).forEach(([n, a, c], i) => { const y = 319 + i * 34, sub = n.startsWith('of'), key = i === 0 ? 'energy' : i === 4 ? 'sugar' : ''; rule(y - 26, 1.5, '#ffffff66'); const w = put(n, L + (sub ? 16 : 0), y, 25, key ? 900 : 600); put(a, 408, y, 24, key ? 900 : 600, WHITE, 'right'); put(c, R, y, 24, key ? 900 : 600, WHITE, 'right'); if (key) at[key] = y - 9; });
  rule(536, 6); g.fillStyle = f.b; g.beginPath(); g.roundRect(R - 206, 556, 206, 44, 22); g.fill(); put('Caffeine free', R - 103, 586, 27, 900, f.ink, 'center'); at.caffeine = 578; g.strokeStyle = f.b; g.lineWidth = 3; g.beginPath(); g.roundRect(L + 1.5, 557.5, 220, 41, 20); g.stroke(); put('No sweeteners', L + 111, 586, 25, 800, f.b, 'center');
  const cut = KEEP.indexOf('. ') + 1; put(KEEP.slice(0, cut), L, 634, 25); put(KEEP.slice(cut + 1), L, 664, 25);
  // a barcode that no till can read, and the marks for the bin: two arrows chasing each other round a can, a hand dropping a can
  g.fillStyle = WHITE; g.beginPath(); g.roundRect(L, 682, 252, 92, 10); g.fill(); g.fillStyle = '#120812'; let bar = L + 16; BARS.forEach((n, i) => { if (i % 2 === 0) g.fillRect(bar, 692, n * 3.05, 54); bar += n * 3.05; }); put('GULP  330  GULP', L + 126, 767, 18, 800, '#120812', 'center');
  g.save(); g.translate(388, 727); g.strokeStyle = g.fillStyle = f.b; g.lineWidth = 8; g.lineCap = 'butt'; for (const turn of [0, Math.PI]) { g.save(); g.rotate(turn); g.beginPath(); g.arc(0, 0, 37, -2.75, -0.55); g.stroke(); g.translate(37 * Math.cos(-0.42), 37 * Math.sin(-0.42)); g.rotate(1.15); g.beginPath(); g.moveTo(-3, -15); g.lineTo(19, 0); g.lineTo(-3, 15); g.fill(); g.restore(); } g.beginPath(); g.roundRect(-11, -18, 22, 36, 5); g.fill(); g.restore();
  g.save(); g.translate(466, 727); g.strokeStyle = g.fillStyle = f.b; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-26, -2); g.lineTo(-19, 40); g.lineTo(19, 40); g.lineTo(26, -2); g.stroke(); g.save(); g.translate(2, -24); g.rotate(0.5); g.beginPath(); g.roundRect(-10, -16, 20, 32, 4); g.fill(); g.restore(); g.restore(); put('Empty?', 516, 722, 27, 900); put('Bin it.', 516, 752, 27, 900, f.b);
  g.restore(); return at;
}
export function back(f, wide, c = document.createElement('canvas')) { const k = wide / PANEL.w; c.width = wide; c.height = Math.round(PANEL.h * k); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); panel(g, f); return c; }
export function label(f, c = document.createElement('canvas')) {
  c.width = W; c.height = H; const g = c.getContext('2d'), white = { fill: WHITE, hole: f.ink, tongue: '#ff7aa8', outline: f.ink, by: 9 }; g.translate(0, -UP);
  GROUND[f.id](g, f); FACE[f.id](g, f);
  ink(g, 'GOLLOP', F, 335, 124, white);
  for (const s of [-1, 1]) { g.save(); g.translate(F + s * 500, 650); g.rotate(-Math.PI / 2); ink(g, 'GOLLOP', 0, 0, 112, white); g.restore(); }
  g.fillStyle = f.ink; g.fillRect(0, 1046, W, ART); g.fillStyle = f.b; g.fillRect(0, 1034, W, 12); const name = `${f.one} & ${f.two}`;
  wrap(g, () => say(g, '330 ml of bad manners', 0, 1090, 40, f.b)); say(g, name, F, 1090, 52, f.b, 0, 560);
  for (const x of [F - 512, F + 512]) { say(g, 'Gulp it.', x, 1090, 46, WHITE); }
  wrap(g, () => { g.translate(-PANEL.w / 2, PANEL.top + UP); c.at = panel(g, f); });
  return c;
}
