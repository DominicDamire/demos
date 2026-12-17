// The road map: the same simplified country as map.js, with a camera. It flies to the route and draws it.
// Long routes show the country; a short hop goes so close that the rings are kilometres from the town centre.
import { CITIES, TOWNS, place, road } from './data.js';
import { $, $$, star, far, calm } from './ui.js';
import { COAST, PEAKS, DUNES, W0, N0, K, path, peak, dune } from './map.js';

const P = ([lon, lat]) => [(lon - W0) * K * 100, (N0 - lat) * 100], KM = 100 / 111;                 // world units: a hundredth of a degree north
const off = ([x, y], [e, n]) => [x + e * KM, y - n * KM];
const LANDED = { RAK: 'marrakech', FEZ: 'fes', ESU: 'essaouira' };                                   // airports whose place in town is in CITIES.marks
const spot = (n) => (LANDED[n] ? off(P(CITIES[LANDED[n]].at), CITIES[LANDED[n]].marks.find((m) => m[0] === 'Airport').slice(1)) : P(CITIES[n]?.at ?? TOWNS[n]));
// More coast than map.js needs, because this map is wider: south to Tarfaya, east to Algiers, and the edge of Spain
const SOUTH = [[-13, 27.6], [-11.6, 28.2], [-10.6, 28.95]], EAST = [[-1.2, 35.35], [0, 35.9], [1.6, 36.5], [4, 36.9]], SPAIN = [[-7.4, 39], [-7.4, 37.2], [-6.4, 36.75], [-6.2, 36.35], [-5.61, 36.02], [-5.32, 36.15], [-4.4, 36.7], [-3, 36.73], [-2.1, 36.75], [-.8, 37.6], [0, 39]];
const DIM = { water: [['Atlantic', [-9.1, 33.75]]], hill: [['High Atlas', [-6.35, 31.75]], ['Rif', [-4.5, 34.95]], ['Sahara', [-4.9, 30.5]]] };

const sit = ([x, y], art) => `<g class="sit" style="transform-origin:${x}px ${y}px">${art}</g>`;             // keeps a mountain its own size while the camera comes closer
const smooth = (p) => {
  if (p.length === 2) { const [[a, b], [c, d]] = p; return `M${a} ${b}Q${(a + c) / 2 + (d - b) * .16} ${(b + d) / 2 - (c - a) * .16} ${c} ${d}`; }
  return p.slice(1).reduce((s, c, i) => { const a = p[i], z = p[i - 1] ?? a, n = p[i + 2] ?? c; return `${s}C${a[0] + (c[0] - z[0]) / 6} ${a[1] + (c[1] - z[1]) / 6} ${c[0] - (n[0] - a[0]) / 6} ${c[1] - (n[1] - a[1]) / 6} ${c[0]} ${c[1]}`; }, `M${p[0].join(' ')}`);
};

// el: an empty box. clear(): how many pixels on each side are covered by something else. small: no names, for a thumbnail
export function roadMap(el, { clear = () => ({}), small = false } = {}) {
  const coast = [...SOUTH, ...COAST, ...EAST].map(P), names = small ? [] : [...Object.entries(CITIES).map(([id, c]) => [id, c.name, P(c.at), 'spot']), ...Object.entries(TOWNS).filter(([, t]) => t[2] && t[2] !== 'Casablanca').map(([id, t]) => [id, t[2], P(t), 'stop']), ...Object.entries(DIM).flatMap(([k, list]) => list.map(([n, at]) => [n, n, P(at), k]))];
  el.classList.add('roads'); el.innerHTML = `<svg aria-hidden="true"><g class="cam"><g class="shore">${[46, 28, 12].map((w) => `<path d="${path(coast)}" stroke-width="${w}"/>`).join('')}</g><path class="land" d="${path(coast)}L2600 ${coast.at(-1)[1]}V2600H${coast[0][0]}Z"/><path class="land" d="${path(SPAIN.map(P))}Z"/><g class="relief">${[...PEAKS.map(P).map((p, i) => sit(p, peak(p, i))), ...DUNES.map(P).map((p) => sit(p, dune(p)))].join('')}</g><g class="rings"></g><path class="case" pathLength="1"/><path class="line" pathLength="1"/></g></svg><div class="names" aria-hidden="true">${names.map(([id, n, , k]) => `<span class="n ${k}" data-n="${id}">${n}</span>`).join('')}<i class="local"></i>${small ? '' : `<span class="end" data-e="0">${star()}<b></b></span><span class="end" data-e="1">${star()}<b></b></span>`}</div>`;
  const at = new Map(names.map(([id, , p]) => [id, p])), g = $('.cam', el); let now = null;

  function camera() {
    if (!now) return; const { pts, way, ends } = now, w = el.clientWidth, h = el.clientHeight, c = { l: 0, r: 0, t: 0, b: 0, ...clear() }; if (!w || !h) return;
    const pad = small ? 14 : Math.min(84, w * .13), tall = small ? 14 : Math.max(pad, 68), fw = Math.max(60, w - c.l - c.r - pad * 2), fh = Math.max(60, h - c.t - c.b - tall * 2), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), lo = [Math.min(...xs), Math.min(...ys)], hi = [Math.max(...xs), Math.max(...ys)];
    const s = Math.min(fw / Math.max(.01, hi[0] - lo[0]), fh / Math.max(.01, hi[1] - lo[1]), 260), x = c.l + pad + fw / 2 - s * (lo[0] + hi[0]) / 2, y = c.t + tall + fh / 2 - s * (lo[1] + hi[1]) / 2, put = ([a, b]) => [a * s + x, b * s + y], near = way.nodes.length < 3 && s > 5;
    g.style.transform = `translate(${x}px,${y}px) scale(${s})`; el.style.setProperty('--s', s); el.classList.toggle('near', near);
    // Close up: rings around the town centre, and what stands there
    const city = LANDED[way.nodes[0]] ?? (CITIES[way.nodes[0]] ? way.nodes[0] : LANDED[way.nodes.at(-1)] ?? way.nodes.at(-1)), mid = CITIES[city] && P(CITIES[city].at), local = $('.local', el); local.innerHTML = '';
    $('.rings', el).innerHTML = near && mid ? [.5, 1, 2, 5, 10, 20].map((r) => `<circle cx="${mid[0]}" cy="${mid[1]}" r="${r * KM}"/>`).join('') : '';
    if (small) return;
    if (near && mid) local.innerHTML = [...[.5, 2, 5, 10, 20].map((r) => `<span class="n ring" data-at="${mid[0]},${mid[1] + r * KM}">${far(r)}</span>`), ...CITIES[city].marks.filter((m) => m[0] !== 'Airport' || !ends.some((e) => e.kind === 'air')).map(([n, ...p]) => `<span class="n stop" data-at="${off(mid, p).join()}">${n}</span>`)].join('');
    // The road and its two ends first, then the towns on the way, then the rest. A name looks for room right, left, below and above its dot, or stays away
    const line = $('.line', el), took = Array.from({ length: 48 }, (_, i) => { const p = line.getPointAtLength(line.getTotalLength() * i / 47), [a, b] = put([p.x, p.y]); return [a - 4, b - 4, a + 4, b + 4]; }), hits = (r) => took.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]), free = [c.l + 8, c.t + 8, w - c.r - 8, h - c.b - 8], P2 = ends.map((e) => put(e.p)), up = P2[0][1] < P2[1][1] ? 0 : 1;
    $$('.end', el).forEach((e, i) => { const [a, b] = P2[i], t = $('b', e), tw = t.offsetWidth, th = t.offsetHeight, l = Math.max(free[0], Math.min(free[2] - tw, a - tw / 2)), top = i === up ? b - th - 20 : b + 20; e.style.transform = `translate(${a}px,${b}px)`; t.style.transform = `translate(${l - a}px,${top - b}px)`; took.push([l - 4, top - 4, l + tw + 4, top + th + 4], [a - 14, b - 14, a + 14, b + 14]); });
    for (const n of $$('.n', el).sort((a, b) => way.nodes.includes(b.dataset.n) - way.nodes.includes(a.dataset.n))) {
      const id = n.dataset.n, [a, b] = put(n.dataset.at ? n.dataset.at.split(',').map(Number) : at.get(id)), on = way.nodes.includes(id), nw = n.offsetWidth, nh = n.offsetHeight, spots = n.matches('.ring,.water,.hill') ? [[a - nw / 2, b - nh / 2]] : [[a + 10, b - nh / 2], [a - nw - 10, b - nh / 2], [a - nw / 2, b + 9], [a - nw / 2, b - nh - 9]], box = ([l, t]) => [l - 3, t - 1, l + nw + 3, t + nh + 1], fits = (r) => !hits(r) && r[0] > free[0] && r[2] < free[2] && r[1] > free[1] && r[3] < free[3], [l, t] = spots.find((p) => fits(box(p))) ?? spots[0];
      const show = !ends.some((e) => e.id === id) && fits(box([l, t])); n.style.transform = `translate(${l}px,${t}px)`; n.style.setProperty('--x', `${a - l}px`); n.style.setProperty('--y', `${b - t}px`); n.classList.toggle('on', on); n.classList.toggle('away', !show); if (show) took.push(box([l, t]));
    }
  }
  const jump = () => { el.classList.add('still'); camera(); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('still'))); };      // in place at once: the first time, a new size, or when the fonts arrive
  new ResizeObserver(jump).observe(el); document.fonts.ready.then(jump);
  return (from, to) => {
    const a = place(from), b = place(to), way = road(from, to), key = `${from}>${to}`; if (!way) { el.classList.add('lost'); return; } if (now?.key === key) return;
    const pts = way.nodes.map(spot); pts[0] = off(pts[0], a.at); if (way.nodes.length > 1) pts[pts.length - 1] = off(pts.at(-1), b.at); else pts.push(off(spot(b.node), b.at));
    const first = !now; now = { key, way, pts, ends: [{ ...a, p: pts[0] }, { ...b, p: pts.at(-1) }] }; el.classList.remove('lost');
    $$('.case,.line', el).forEach((p) => { p.setAttribute('d', smooth(pts)); if (!calm.matches) p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: small ? 700 : 1100, delay: first ? 200 : 380, fill: 'backwards', easing: 'cubic-bezier(.65,0,.35,1)' }); });
    $$('.end b', el).forEach((t, i) => { t.textContent = [a, b][i].name; }); if (first) jump(); else camera();
  };
}
