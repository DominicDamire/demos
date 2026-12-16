// The drawings: floor plans, the building and the map. All from the numbers in data.js, so a window in a plan is the window in the wall.
import { TYPES, FLATS, FLOORS, WIDTH, WALL, ORDER, WALKS, HOME, pounds } from './data.js';

const n2 = (v) => +v.toFixed(3);
const rect = (x, y, w, h, c, more = '') => `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" class="${c}" ${more}/>`;
const line = (x1, y1, x2, y2, c) => `<path d="M${n2(x1)} ${n2(y1)}L${n2(x2)} ${n2(y2)}" class="${c}"/>`;
const text = (x, y, s, c, more = '') => `<text x="${n2(x)}" y="${n2(y)}" class="${c}" ${more}>${s}</text>`;

// ---- A floor plan, one unit to the metre ----------------------------------------------------------------------
const IN = .1;                                                       // inner walls are 10 cm, so a room loses 5 cm at each of them
export const metres = (v) => v.toFixed(2);
export const feet = (v) => { const i = Math.round(v / .0254); return `${Math.floor(i / 12)}'${i % 12}"`; };
export function roomSize(t, [, , x, y, w, d]) {
  const e = 1e-6, cutX = t.cut && y < t.cut[3] - e && Math.abs(x - t.cut[2]) < e, cutY = t.cut && x < t.cut[2] - e && Math.abs(y - t.cut[3]) < e;
  return [w - (x > e && !cutX ? IN / 2 : 0) - (x + w < t.w - e ? IN / 2 : 0), d - (y > e && !cutY ? IN / 2 : 0) - (y + d < t.d - e ? IN / 2 : 0)];
}
const THING = {
  bed: (x, y, w, d, a) => { const p = a === 'd' ? [[x + .08, y + d - .42, w / 2 - .12, .34], [x + w / 2 + .04, y + d - .42, w / 2 - .12, .34]] : [[x + .08, y + .08, .34, d / 2 - .12], [x + .08, y + d / 2 + .04, .34, d / 2 - .12]]; const one = Math.min(w, d) < 1.2; return rect(x, y, w, d, 't', 'rx=".06"') + (one ? [a === 'd' ? [x + .12, y + d - .42, w - .24, .34] : [x + .08, y + .12, .34, d - .24]] : p).map((q) => rect(...q, 't', 'rx=".06"')).join('') + (a === 'd' ? line(x, y + d - .6, x + w, y + d - .6, 't') : line(x + .6, y, x + .6, y + d, 't')); },
  sofa: (x, y, w, d, a) => rect(x, y, w, d, 't', 'rx=".1"') + (a === 'd' ? rect(x + .15, y, w - .3, d - .22, 't', 'rx=".06"') : rect(x + .22, y + .15, w - .22, d - .3, 't', 'rx=".06"')),
  chair: (x, y, w, d) => rect(x, y, w, d, 't', 'rx=".14"') + rect(x + .1, y + .18, w - .2, d - .22, 't', 'rx=".08"'),
  rug: (x, y, w, d) => rect(x, y, w, d, 'rug'), cabinet: (x, y, w, d) => rect(x, y, w, d, 't'), counter: (x, y, w, d) => rect(x, y, w, d, 't'),
  table: (x, y, w, d) => rect(x, y, w, d, 't', 'rx=".05"') + (d >= w ? [[x - .32, y + .15], [x + w + .06, y + .15], [x - .32, y + d - .5], [x + w + .06, y + d - .5]] : [[x + .15, y - .32], [x + w - .5, y - .32], [x + .15, y + d + .06], [x + w - .5, y + d + .06]]).slice(0, w * d < .7 ? 2 : 4).map(([a, b]) => rect(a, b, d >= w ? .26 : .35, d >= w ? .35 : .26, 't', 'rx=".06"')).join(''),
  hob: (x, y, w, d) => [[.3, .3], [.7, .3], [.3, .7], [.7, .7]].map(([a, b]) => `<circle cx="${n2(x + a * w)}" cy="${n2(y + b * d)}" r=".09" class="t"/>`).join(''),
  sink: (x, y, w, d) => rect(x + .09, y + .09, w - .18, d - .18, 't', 'rx=".05"'), tub: (x, y, w, d) => rect(x, y, w, d, 't') + rect(x + .08, y + .08, w - .16, d - .16, 't', 'rx=".24"'),
  showertray: (x, y, w, d) => rect(x, y, w, d, 't') + line(x, y, x + w, y + d, 't') + line(x + w, y, x, y + d, 't'),
  wc: (x, y, w, d) => `<ellipse cx="${n2(x + w / 2)}" cy="${n2(y + d / 2)}" rx="${n2(w / 2)}" ry="${n2(d / 2)}" class="t"/>`, basin: (x, y, w, d) => rect(x, y, w, d, 't', 'rx=".1"'),
  washer: (x, y, w, d) => rect(x, y, w, d, 't') + `<circle cx="${n2(x + w / 2)}" cy="${n2(y + d / 2)}" r=".2" class="t"/>`,
};
export function plan(t, { sizes = true, unit = metres, label = true } = {}) {
  const O = .3, top = Math.min(0, t.balcony?.[1] ?? 0), { w, d, cut } = t; let s = '';
  const outline = cut ? `M${cut[2]} 0H${w}V${d}H0V${cut[3]}H${cut[2]}Z` : `M0 0H${w}V${d}H0Z`;
  const outer = cut ? `M${cut[2] - O} ${-O}H${w + O}V${d + O}H${-O}V${cut[3] - O}H${cut[2] - O}Z` : `M${-O} ${-O}H${w + O}V${d + O}H${-O}Z`;
  s += `<path d="${outer}${outline}" class="outer" fill-rule="evenodd"/><path d="${outline}" class="floor"/>`;
  for (const [key, , x, y, a, b] of t.rooms) s += rect(x, y, a, b, 'room', `data-room="${key}"`);
  for (const [n, x, y, a, b, way] of t.things) s += THING[n](x, y, a, b, way);
  // Inner walls: every room edge that is not on the outside, less where two parts of one room meet
  const e = 1e-6, cutEdge = (x, y, v) => cut && (v ? Math.abs(x - cut[2]) < e && y < cut[3] - e : Math.abs(y - cut[3]) < e && x < cut[2] - e);
  for (const [key, , x, y, a, b] of t.rooms) {
    const right = x + a, low = y + b;
    const open = (px, py) => t.rooms.some((r) => r[0] === key && px > r[2] && px < r[2] + r[4] && py > r[3] && py < r[3] + r[5]);
    if (low < d - e) { if (!open(x + a / 2, low + .05)) s += rect(x - IN / 2, low - IN / 2, a + IN, IN, 'wall'); else { const o = t.rooms.filter((r) => r[0] === key && Math.abs(r[3] - low) < e)[0]; if (o[2] > x + e) s += rect(x, low - IN / 2, o[2] - x, IN, 'wall'); if (o[2] + o[4] < right - e) s += rect(o[2] + o[4], low - IN / 2, right - o[2] - o[4], IN, 'wall'); } }
    if (right < w - e) { const j = t.joins?.find((q) => Math.abs(q[0] - right) < e && q[1] < low && q[2] > y); if (j) s += rect(right - IN / 2, y, IN, Math.max(0, j[1] - y), 'wall') + rect(right - IN / 2, j[2], IN, Math.max(0, low - j[2]), 'wall'); else if (!open(right + .05, y + b / 2)) s += rect(right - IN / 2, y, IN, b, 'wall'); }
    if (y > e && !cutEdge(x + a / 2, y) && !t.rooms.some((r) => Math.abs(r[3] + r[5] - y) < e)) s += rect(x, y - IN / 2, a, IN, 'wall');
  }
  // Windows and the balcony
  const pane = (x, y, a, b) => rect(x, y, a, b, 'gap') + rect(x, y, a, b, 'pane') + (a > b ? line(x, y + b / 2, x + a, y + b / 2, 'glass') : line(x + a / 2, y, x + a / 2, y + b, 'glass'));
  for (const [x, a] of t.windows) s += pane(x, -O, a, O);
  for (const [side, y, a] of t.side_windows) s += pane(side === 'l' ? -O : w, y, O, a);
  if (t.balcony) { const [x, y, a, b] = t.balcony; s += rect(x - (cut ? O : 0), y - (cut ? O : 0), a + (cut ? 0 : 0), b + (cut ? 0 : -O), 'balcony'); if (cut) s += pane(.3, cut[3] - O, 1.7, O); }
  // Doors: a gap, the leaf standing open and the quarter circle it needs
  for (const [x, y, way, a, , to, kind] of t.doors) {
    const th = kind ? O : IN; let hx = x, hy = y, lx, ly, gx, gy;
    if (way === 'h') { const y0 = kind ? d : y; s += rect(x, kind ? d : y - IN / 2, a, th, 'gap'); lx = x; ly = y0 + to * a; gx = x + a; gy = y0; hy = y0; } else { s += rect(x - IN / 2, y, IN, a, 'gap'); lx = x + to * a; ly = y; gx = x; gy = y + a; }
    const sweep = way === 'h' ? (to < 0 ? 1 : 0) : (to < 0 ? 0 : 1);
    s += `<path d="M${n2(lx)} ${n2(ly)}A${a} ${a} 0 0 ${sweep} ${n2(gx)} ${n2(gy)}" class="swing"/>` + line(hx, hy, lx, ly, 'leaf');
    if (kind && sizes) s += `<path d="M${x + a / 2 - .16} ${d + O + .42}h.32l-.16 -.26z" class="entry"/>`;
  }
  // Names
  if (label) { const done = {}; for (const r of t.rooms) { const [key, name, x, y, a, b] = r; if (!name || done[key]) continue; done[key] = 1; const at = TEXT_AT[t.id]?.[key], small = a < 1.6 || b < 1.15, cx = at?.[0] ?? x + a / 2, words = small || a < 2.3 ? name.split(' ') : [name], [mw, md] = roomSize(t, r); const size = small ? .24 : .27;
    const many = words.length + (small ? 0 : 1), top0 = (at?.[1] ?? at ?? y + b / 2) - (many - 1) * size * .62; words.forEach((q, i) => { s += text(cx, top0 + i * size * 1.2 + size * .35, q, 'name', `font-size="${size}"`); });
    if (!small) s += text(cx, top0 + words.length * size * 1.25 + size * .3, `${unit(mw)} × ${unit(md)}`, 'size', `font-size="${unit === feet ? .205 : .225}"`); } }
  let box = [-O, top - O, w + 2 * O, d - top + 2 * O + .25];
  if (sizes) {                                                       // measured lines along two sides and a five-metre rule
    const tick = (x, y, v) => v ? line(x - .12, y - .12, x + .12, y + .12, 'dim') : line(x - .12, y + .12, x + .12, y - .12, 'dim'), my = d + 1.15, mx = w + .95;
    s += line(0, my, w, my, 'dim') + tick(0, my) + tick(w, my) + text(w / 2, my - .14, unit(w) + (unit === metres ? ' m' : ''), 'size', 'font-size=".27"') + line(mx, 0, mx, d, 'dim') + tick(mx, 0) + tick(mx, d) + `<text transform="translate(${mx - .14} ${d / 2}) rotate(-90)" class="size" font-size=".27">${unit(d)}${unit === metres ? ' m' : ''}</text>`;
    s += rect(0, my + .5, 1, .12, 'bar1') + rect(1, my + .5, 1, .12, 'bar0') + rect(2, my + .5, 1, .12, 'bar1') + text(0, my + .98, '0', 'size', 'font-size=".24"') + text(3, my + .98, '3 m', 'size', 'font-size=".24"');
    s += `<g transform="translate(${w - .35} ${my + .68})"><path d="M0 -.34L.13 .22L0 .12L-.13 .22Z" class="entry" transform="rotate(${t.side === 'creek' ? -78 : 102})"/></g>` + text(w - (w > 7 ? 1.3 : 1.06), my + .78, 'north', 'size', 'font-size=".24"');
    box = [-O - .1, top - O - .1, w + 1.75, d - top + 2.95];
  }
  return `<svg class="plan${w > 7 ? ' wide' : ''}" viewBox="${box.map(n2).join(' ')}" style="--ratio:${n2(box[2] / box[3])}" role="img" aria-label="Floor plan of the ${t.name}: ${t.rooms.filter((r) => r[1]).map((r) => r[1].toLowerCase()).join(', ')}${t.balcony ? ', and a balcony' : ''}. ${t.m2} square metres.">${s}</svg>`;
}
const TEXT_AT = { skiff: { main: 4.15, shower: 6.74 }, wherry: { main: 3.55, bed1: 1.2, bath: 7.17 }, lighter: { main: 2.0, bed1: 1.1, bed2: 5.75, kitchen: [1.5, 2.55], bath: 7.17, shower: 7.05 }, barge: { main: 3.85, bed1: 1.15, bed2: 1.15, bed3: 1.15, bath: 6.95, shower: 6.8 } };

// ---- The building, both sides laid flat, one unit to the metre -------------------------------------------------
const FLOOR_H = 3.1, BASE = 4.6, CROWN = 2.9, GAP = 2.6, EDGE = .55;
const FULL = { w: WIDTH * 2 + GAP + EDGE * 4, h: CROWN + FLOORS * FLOOR_H + BASE + 3.1 };
// Seen from outside, left and right change places
const bays = (side) => { const list = Object.values(TYPES).filter((t) => t.side === side).sort((a, b) => side === 'creek' ? b.end - a.end : a.end - b.end); let x = 0; return list.map((t) => { const at = x; x += t.w + WALL; return { t, x: at }; }); };
const originX = (side) => side === 'creek' ? EDGE : WIDTH + EDGE * 3 + GAP;
export const place = (f) => { const b = bays(f.side).find((q) => q.t === f.type), y = CROWN + (FLOORS - f.floor) * FLOOR_H; return { left: (originX(f.side) + b.x) / FULL.w * 100, top: y / FULL.h * 100, width: f.type.w / FULL.w * 100, height: FLOOR_H / FULL.h * 100 }; };

function bay(f) {
  const t = f.type, H0 = FLOOR_H, out = (x, w) => t.w - x - w; let s = '';
  const one = (x, w, sill, head, kind) => {
    const y = H0 - .28 - head, h = head - sill, X = out(x, w); let q = rect(X - .07, y - .07, w + .14, h + .14, 'reveal') + rect(X, y, w, h, 'glazing');
    q += `<path d="M${n2(X + w * .12)} ${n2(y + h)}L${n2(X + w * .5)} ${n2(y)}h${n2(w * .2)}L${n2(X + w * .32)} ${n2(y + h)}Z" class="sheen"/>`;
    if (f.status !== 'free') q += rect(X, y, w, h * (f.status === 'sold' ? 1 : .5), 'blind') + [.2, .4, .6, .8].map((v) => line(X, y + h * v * (f.status === 'sold' ? 1 : .5), X + w, y + h * v * (f.status === 'sold' ? 1 : .5), 'slat')).join('');
    q += rect(X, y, w, h, 'lamp') + `<g class="home"><path d="M${n2(X + w * .72)} ${n2(y + h)}v-${n2(h * .34)}m-.2 0h.4l-.1 -.3h-.2z"/></g>`;
    return q + line(X + w / (w > 2.5 ? 2.6 : 2), y, X + w / (w > 2.5 ? 2.6 : 2), y + h, 'bar') + rect(X, y, w, h, 'frame') + (kind === 'door' ? '' : rect(X - .1, y + h + .05, w + .2, .09, 'sill'));
  };
  s += rect(-WALL / 2, 0, t.w + WALL, H0, 'brick') + t.windows.map((w) => one(...w)).join('');
  const rail = (x, w, y0) => rect(x, y0, w, .06, 'iron') + rect(x, H0 - .3, w, .07, 'iron') + Array.from({ length: Math.floor(w / .22) + 1 }, (_, i) => line(x + i * .22, y0, x + i * .22, H0 - .26, 'rail')).join('');
  if (t.cut) { const X = out(0, t.cut[2]); s += rect(X, .12, t.cut[2], H0 - .4, 'loggia') + rect(X + .35, .62, 1.7, H0 - .9, 'glazing') + rect(X + .35, .62, 1.7, H0 - .9, 'lamp') + line(X + 1.2, .62, X + 1.2, H0 - .28, 'bar') + (f.status === 'free' ? '' : rect(X + .35, .62, 1.7, (H0 - .9) * (f.status === 'sold' ? 1 : .5), 'blind')) + rail(X, t.cut[2], H0 - 1.35) + rect(X + t.cut[2] - .1, 0, .1 + WALL / 2, H0, 'brick'); }
  else if (t.balcony) { const [x, , w] = t.balcony, X = out(x, w); s += rect(X + .1, H0 - .24, w, .5, 'shade') + rail(X, w, H0 - 1.35) + rect(X - .06, H0 - .26, w + .12, .14, 'iron'); }
  return s + rect(-WALL / 2, H0 - .2, t.w + WALL, .2, 'band') + rect(-WALL / 2, 0, t.w + WALL, .05, 'under');
}
export function building() {
  let s = `<defs><pattern id="courses" width="1.2" height=".6" patternUnits="userSpaceOnUse"><rect width="1.2" height=".6" class="b0"/><path d="M0 .15H1.2M0 .45H1.2" class="course"/><path d="M.1 .3h.35M.7 .6h.3" class="course2"/></pattern><pattern id="piles" width=".7" height="4" patternUnits="userSpaceOnUse"><rect width=".7" height="4" class="pile"/><path d="M.08 0V4" class="pile2"/></pattern></defs>`;
  const foot = CROWN + FLOORS * FLOOR_H;
  for (const side of ['creek', 'street']) {
    const X = originX(side); s += `<g transform="translate(${n2(X)} 0)">`;
    s += rect(-.125, 0, WIDTH + .25, .34, 'band') + [0, 1, 2, 3, 4, 5].map((i) => rect(-.125 + i * (WIDTH - .25) / 5, .3, .5, CROWN - .3, 'brick')).join('') + rect(-.125, CROWN - .16, WIDTH + .25, .18, 'band') + Array.from({ length: 46 }, (_, i) => line(.5 + i * .34, CROWN - 1.2, .5 + i * .34, CROWN - .16, 'rail')).join('') + rect(.5, CROWN - 1.24, WIDTH - 1, .06, 'iron') + [[2.2, 9], [4.9, 6], [8.3, 11], [11.6, 7], [14.1, 8]].map(([x, n]) => `<path d="${Array.from({ length: n }, (_, i) => { const q = x + i * .13, tip = (i - n / 2) * .16 + .25, up = 1.05 + ((i * 7) % 5) * .16; return `M${n2(q)} ${CROWN - .16}q${n2(tip * .2)} ${n2(-up * .7)} ${n2(tip)} ${n2(-up)}`; }).join('')}" class="leafy"/>`).join('');
    s += `</g>`;
    for (const { t, x } of bays(side)) for (const f of FLATS.filter((q) => q.type === t)) s += `<g class="bay" data-flat="${f.id}" data-status="${f.status}" transform="translate(${n2(X + x)} ${n2(CROWN + (FLOORS - f.floor) * FLOOR_H)})">${bay(f)}</g>`;
    s += `<g transform="translate(${n2(X)} ${n2(foot)})">` + rect(-.125, 0, WIDTH + .25, BASE, 'deep') + Array.from({ length: 7 }, (_, i) => { const a = i * (WIDTH - .8) / 6; return (i < 6 ? rect(a + .95, .7, (WIDTH - .8) / 6 - 1.1, BASE - .7, side === 'street' && i === 2 ? 'door' : 'shop') + line(a + .4 + (WIDTH - .8) / 12, .7, a + .4 + (WIDTH - .8) / 12, BASE, 'bar') : '') + rect(i === 0 ? -.125 : a, 0, i === 0 || i === 6 ? .925 : .8, BASE, 'column'); }).join('') + rect(-.125, 0, WIDTH + .25, .5, 'column') + `</g>`;
  }
  const g0 = foot + BASE, C0 = originX('creek'), S0 = originX('street');
  s += rect(0, g0, C0 + WIDTH + EDGE, .22, 'band') + rect(0, g0 + .2, C0 + WIDTH + EDGE, 1.7, 'piles') + rect(0, g0 + 1.75, C0 + WIDTH + EDGE, 1.35, 'creek') + [[1.2, 2.1, 3], [7, 2.45, 4.2], [12.6, 2.05, 2.8]].map(([x, y, w]) => line(x, g0 + y, x + w, g0 + y, 'ripple')).join('');
  s += rect(S0 - EDGE, g0, WIDTH + EDGE * 2, .22, 'band') + rect(S0 - EDGE, g0 + .2, WIDTH + EDGE * 2, 2.9, 'road') + line(S0 + .6, g0 + 1.7, S0 + WIDTH - .6, g0 + 1.7, 'paint');
  s += `<g transform="translate(${n2(S0 + 3.2)} ${n2(g0)})" class="who"><circle cx="0" cy="-1.6" r=".14"/><path d="M-.2 -1.42h.4l.06 .75h-.12l-.03 .67h-.22l-.03 -.67h-.12z"/></g><g transform="translate(${n2(S0 + 12.4)} ${n2(g0 - .34)})" class="bike"><circle cx="0" cy="0" r=".33"/><circle cx="1.05" cy="0" r=".33"/><path d="M0 0L.35 -.55H.85L.5 0ZM.35 -.55L.5 0M.85 -.55L1.05 0M.8 -.75H.98"/></g>`;
  for (let i = 1; i <= FLOORS; i++) s += text(WIDTH + EDGE * 2 + GAP / 2, CROWN + (FLOORS - i) * FLOOR_H + FLOOR_H * .62, i, 'storey', `data-floor="${i}"`);
  return `<svg viewBox="0 0 ${n2(FULL.w)} ${n2(FULL.h)}" aria-hidden="true" focusable="false">${s}</svg>`;
}
export const spoken = (f) => `Flat ${f.id}, ${f.type.name}, ${f.type.said.toLowerCase()}, ${ORDER[f.floor]} floor, ${f.side} side, ${pounds(f.price)}, ${f.status}`;

// ---- The map ---------------------------------------------------------------------------------------------------
const LAT = 51.4852, LON = -.0288, U = 61760, xy = ([lat, lon]) => [n2((lon - LON) * .6228 * U), n2((LAT - lat) * U)];
const path = (pts) => 'M' + pts.map((p) => xy(p).join(' ')).join('L');
// A drawn line bends, it does not break: the middle of each stretch is kept, the corners are rounded
const bend = (pts) => { const q = pts.map(xy); let d = `M${q[0].join(' ')}`; for (let i = 1; i < q.length - 1; i++) { const m = [(q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2]; d += `Q${q[i].join(' ')} ${m.map(n2).join(' ')}`; } return d + `L${q.at(-1).join(' ')}`; };
const CREEK = [[51.4846, -.0201], [51.4835, -.0199], [51.4825, -.0193], [51.4811, -.0187], [51.4797, -.0192], [51.4781, -.0198], [51.4767, -.0192], [51.4752, -.0203], [51.4740, -.0214], [51.4722, -.0211]];
const ROADS = [
  ['Creek Road', [[51.4820, -.0300], [51.4817, -.0255], [51.4811, -.0187], [51.4814, -.0148], [51.4819, -.0107], [51.4812, -.0090]], [51.4814, -.0216], 3],
  ['', [[51.4812, -.0098], [51.4812, -.0063], [51.4824, -.0020]], null],
  ['Norman Road', [[51.4813, -.0148], [51.4792, -.0172], [51.4786, -.0176], [51.4774, -.0175], [51.4767, -.0168]], [51.48045, -.01525], -55],
  ['Greenwich High Road', [[51.4741, -.0212], [51.4767, -.0168], [51.4779, -.0143], [51.4797, -.0113], [51.4812, -.0098]], [51.4751, -.0189], -44],
  ['Deptford Church Street', [[51.4815, -.0240], [51.4785, -.0233], [51.4776, -.0232], [51.4745, -.0232]], [51.4799, -.0231], 79],
  ['Deptford High Street', [[51.4817, -.0264], [51.4790, -.0263], [51.4775, -.0257], [51.4745, -.0246]], null],
  ['Deptford Broadway', [[51.4742, -.0300], [51.4745, -.0246], [51.4741, -.0212], [51.4737, -.0160], [51.4735, -.0080]], [51.4736, -.0186], 3],
];
export function map() {
  const [w, h] = xy([51.4725, -.0034]);
  let s = `<path d="${path([[51.49, -.04], [51.49, 0], [51.4846, -.0005], [51.4842, -.003], [51.4838, -.0055], [51.4835, -.0097], [51.4836, -.015], [51.4840, -.0185], [51.4843, -.0215], [51.4853, -.0245], [51.487, -.03]])}Z" class="water"/><path d="${bend(CREEK)}" class="creekline"/><path d="${path([[51.4803, -.0066], [51.4799, -.0020], [51.4700, -.0020], [51.4716, -.0078], [51.4745, -.0079], [51.4785, -.0071]])}Z" class="park"/>`;
  for (const [, pts] of ROADS) s += `<path d="${bend(pts)}" class="road2"/>`;
  const rail = bend([[51.4799, -.0300], [51.47898, -.02664], [51.4784, -.0207], [51.4781, -.0143]]), dlr = bend([[51.4781, -.0143], [51.4776, -.0180], [51.4767, -.0197], [51.4752, -.0213], [51.47416, -.02239], [51.4722, -.0222]]);
  s += `<path d="${rail}" class="rail1"/><path d="${rail}" class="rail2"/><path d="${dlr}" class="dlr"/><path d="${bend([[51.4781, -.0143], [51.4797, -.0128], [51.4819, -.0107], [51.4842, -.0103]])}" class="dlr under"/>`;
  s += `<path d="${path([[51.4781, -.0209], [51.4781, -.0178]])}" class="bridge"/><path class="walk" d=""/>`;
  for (const [n, , at, a] of ROADS) if (n && at) { const [x, y] = xy(at); s += `<text transform="translate(${x} ${y}) rotate(${a})" class="street">${n}</text>`; }
  const put = (at, t, c, a = 0) => { const [x, y] = xy(at); return `<text transform="translate(${x} ${y}) rotate(${a})" class="${c}">${t}</text>`; };
  s += put([51.48455, -.0150], 'River Thames', 'wet') + put([51.4829, -.02005], 'Deptford Creek', 'wet small', 68) + put([51.47765, -.0193], 'Ha&#8217;penny Hatch', 'street dark');
  for (const q of WALKS) { const [x, y] = xy(q.at), left = ['high', 'deptford'].includes(q.id), end = q.id === 'park'; s += `<g class="stop" data-walk="${q.id}" transform="translate(${x} ${y})"><circle r="17" class="hit"/><circle r="7" class="pin1"/><text x="${left ? 0 : end ? -13 : 13}" y="${left ? -14 : 5}" ${left ? 'text-anchor="middle"' : end ? 'text-anchor="end"' : ''}>${q.name}</text></g>`; }
  const [hx, hy] = xy(HOME); s += `<image href="img/logo.webp" x="${hx - 34}" y="${hy - 62}" width="68" height="68"/>`;
  return `<svg class="map" viewBox="0 0 ${w} ${h}" role="img" aria-label="Map of the streets between Deptford and Greenwich, with Cindermill Wharf on the west bank of Deptford Creek">${s}</svg>`;
}
export const walkPath = (w) => path(w.way);
