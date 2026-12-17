// Our own maps. The country is drawn from a few dozen coast points; a town is drawn as distances from its centre.
// Both are simplified and not for finding your way. Pins are real buttons or links laid over the drawing.
import { CITIES } from './data.js';
import { $, $$, STAR, star, eur, far } from './ui.js';

/* --- the country --- */
const W0 = -10.35, N0 = 35.98, K = .843, SIZE = [690, 606];
const xy = ([lon, lat]) => [(lon - W0) * K * 100, (N0 - lat) * 100].map((v) => +v.toFixed(1));
const COAST = [[-9.9, 29.5], [-9.72, 29.9], [-9.62, 30.42], [-9.85, 30.7], [-9.83, 31.3], [-9.77, 31.51], [-9.24, 32.3], [-9.28, 32.54], [-9.05, 32.73], [-8.51, 33.26], [-8.35, 33.29], [-7.62, 33.6], [-7.39, 33.71], [-6.85, 34.03], [-6.68, 34.3], [-6.16, 35.2], [-5.93, 35.79], [-5.6, 35.84], [-5.4, 35.92], [-5.3, 35.88], [-5.27, 35.62], [-5.08, 35.45], [-4.7, 35.2], [-4.35, 35.15], [-3.93, 35.25], [-3.3, 35.2], [-2.97, 35.44], [-2.93, 35.26], [-2.6, 35.1], [-2, 35.08]];
const PEAKS = [[-8.9, 30.85], [-8.55, 31], [-8.2, 31.02], [-7.85, 31.1], [-7.5, 31.3], [-7.15, 31.45], [-6.8, 31.65], [-6.45, 31.85], [-6.1, 32], [-5.75, 32.15], [-5.4, 32.35], [-5.05, 32.5], [-5.6, 33.1], [-5.25, 33.3], [-4.9, 33.5], [-4.55, 33.7], [-4.95, 34.9], [-4.6, 34.85], [-4.25, 34.8], [-6.3, 31], [-5.9, 31.15]];
const DUNES = [[-3.7, 31.3], [-3.5, 31.05], [-3.75, 30.85], [-3.3, 30.8], [-5.5, 30.2], [-5.2, 30.05]];
const path = (list) => `M${list.map((p) => p.join(' ')).join('L')}`;
const SIZES = [1.25, .8, 1.05, .7, 1.4, .9];
const peak = ([x, y], i) => `<g transform="translate(${x} ${y + i % 3 * 4}) scale(${SIZES[i % 6]}) translate(${-x} ${-y})"><path class="dark" d="M${x - 30} ${y + 11}L${x - 15} ${y - 4}L${x} ${y + 11}Z"/><path class="lit" d="M${x - 19} ${y + 11}L${x} ${y - 15}L${x + 3} ${y - 2}L${x - 2} ${y + 4}L${x + 3} ${y + 11}Z"/><path class="dark" d="M${x + 19} ${y + 11}L${x} ${y - 15}L${x + 3} ${y - 2}L${x - 2} ${y + 4}L${x + 3} ${y + 11}Z"/><path class="snow" d="M${x - 6.500} ${y - 6}L${x} ${y - 15}L${x + 6.500} ${y - 6}L${x + 3} ${y - 4}L${x + .5} ${y - 7}L${x - 2.500} ${y - 3.500}Z"/></g>`;
const dune = ([x, y]) => `<path class="sand" d="M${x - 22} ${y + 8}Q${x - 8} ${y - 14} ${x + 3} ${y - 8}Q${x + 11} ${y + 3} ${x + 26} ${y + 8}Z"/><path class="slip" d="M${x + 3} ${y - 8}Q${x + 11} ${y + 3} ${x + 26} ${y + 8}H${x - 1}Q${x - 6} ${y + 1} ${x + 3} ${y - 8}Z"/>`;
const at = ([x, y], [w, h]) => `left:${(x / w * 100).toFixed(2)}%;top:${(y / h * 100).toFixed(2)}%`;

// groups: { cityId: { n, night } }. Every city is a button with data-city
export const country = (groups) => {
  const c = COAST.map(xy);
  return `<div class="map m-country" style="aspect-ratio:${SIZE.join('/')}"><svg viewBox="0 0 ${SIZE.join(' ')}" aria-hidden="true"><rect class="sea" width="100%" height="100%"/><g class="shore">${[30, 18, 8].map((w) => `<path d="${path(c)}" stroke-width="${w}"/>`).join('')}</g><path class="land" d="${path(c)}L720 ${c.at(-1)[1]}V650H${c[0][0]}Z"/><g class="relief">${PEAKS.map(xy).map(peak).join('')}${DUNES.map(xy).map(dune).join('')}</g><text class="water" x="84" y="236">Atlantic</text><text class="water" x="520" y="30">Mediterranean</text><text class="hill" x="226" y="560" transform="rotate(-24 226 560)">High Atlas</text><text class="hill" x="572" y="574">Sahara</text></svg>
  ${Object.entries(CITIES).map(([id, t]) => { const g = groups[id]; return `<button type="button" class="town${g ? '' : ' none'}" data-city="${id}" style="${at(xy(t.at), SIZE)}"${g ? '' : ' disabled'}>${star()}<span><b>${t.name}</b><small>${g ? `${g.n} from ${eur(g.night)}` : 'nothing fits'}</small></span></button>`; }).join('')}</div>`;
};

/* --- a town: the direction is true, and each ring is a distance. Near things get more room than far ones --- */
const T = [900, 640], MID = [450, 320], REACH = 292, RINGS = [.5, 1, 2, 5, 10];
export const town = (id, pins, label = 'Map') => {
  const c = CITIES[id], top = RINGS.find((r) => r >= Math.max(...pins.map((p) => Math.hypot(...p.at)))) ?? 10;
  const R = (km) => Math.log(1 + km / .15) / Math.log(1 + top / .15) * REACH;
  // What is farther than the last ring goes to the edge of the paper in its own direction, inside the square a phone shows
  const rim = ([e, n]) => { const km = Math.hypot(e, n), r = Math.min(270 / (Math.abs(e) / km), 272 / (Math.abs(n) / km)); return [MID[0] + e / km * r, MID[1] - n / km * r].map((v) => +v.toFixed(1)); };
  const put = ([e, n], edge = 1.06) => { const km = Math.hypot(e, n), r = Math.min(R(km), REACH * edge); return km ? [MID[0] + e / km * r, MID[1] - n / km * r].map((v) => +v.toFixed(1)) : MID; };
  const sea = c.sea && `<path class="sea" d="M0 0L${[[6, 12], [1.6, 4], [.1, 1.5], [-.28, .8], [-.36, .45], [-.3, 0], [-.3, -.35], [.02, -.75], [.3, -1.2], [.45, -2], [.2, -4], [-1, -9]].map((p) => put(p, 1.5).join(' ')).join('L')}L0 640Z"/>`;
  const ring = RINGS.filter((r) => r <= top).reverse().map((r) => `<circle cx="${MID[0]}" cy="${MID[1]}" r="${R(r).toFixed(1)}"/>`).join('');
  return `<div class="map m-town" style="aspect-ratio:${T.join('/')}" role="group" aria-label="${label}"><div class="m-in"><svg viewBox="0 0 ${T.join(' ')}" aria-hidden="true"><rect class="land" width="100%" height="100%"/><g class="bands">${ring}</g>${sea || ''}
  <g class="rings">${ring}</g><g class="relief">${c.dunes ? [[1.9, 1.5], [2.6, -.6], [3.4, 3.4], [4.4, .1], [3, -2.6], [4.9, -2], [2.1, 3.6]].map((p) => dune(put(p))).join('') : id === 'agafay' ? [[-3, -2.5], [-2, -4], [3.5, 1], [2, 3.6], [-3.5, 2.4], [-.5, -3.6]].map((p) => dune(put(p))).join('') : ''}</g>
  <g class="r-say">${RINGS.filter((r) => r <= top).map((r) => `<text x="${MID[0]}" y="${(MID[1] + R(r) + 5).toFixed(1)}">${far(r)}</text>`).join('')}</g>
  <path class="core" d="${STAR}" transform="translate(${MID[0] - 15} ${MID[1] - 15}) scale(.3)"/></svg><span class="place core-name" style="${at([MID[0], MID[1] + 17], T)}">${c.centre}</span>
  ${c.marks.map(([n, ...p]) => { const km = Math.hypot(...p); return `<span class="place" style="${at(km > top ? rim(p) : put(p), T)}">${n}${km > top ? `, ${far(Math.round(km))}` : ''}</span>`; }).join('')}
  ${pins.map((p) => { const t = p.still ? 'div' : 'button'; return `<${t} class="pin${p.on ? ' on' : ''}" style="${at(put(p.at), T)}"${p.still ? '' : ` type="button" data-pin="${p.id}" aria-label="${p.say}" aria-pressed="${!!p.on}"`}><span>${p.html}</span></${t}>`; }).join('')}</div></div>`;
};
// Each tag, then each name, takes the free spot nearest its own point: off the others, the points, the distances and the edge, and never nearer to another point than to its own
const SPOTS = Array.from({ length: 61 * 41 }, (_, i) => [(i % 61 - 30) * 5, (Math.floor(i / 61) - 20) * 5]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
export const settle = (root) => {
  const map = $('.m-town', root)?.getBoundingClientRect(); if (!map) return;
  const tags = [...$$('.pin', root), ...$$('.place:not(.core-name)', root)]; tags.forEach((p) => { p.classList.remove('two'); p.style.setProperty('--dx', '0px'); p.style.setProperty('--dy', '0px'); });
  const rect = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }, dot = (x, y, r) => [x - r, y - r, x + r, y + r];
  const free = tags.map((p) => rect($('span', p) ?? p)), taken = $$('.core, .core-name, .m-back, .r-say text', root).map(rect);
  const own = tags.map((p, i) => { const [l, t, r] = free[i], b = rect(p); return p.matches('.pin') ? [b[0], b[1], 5] : [(l + r) / 2, t - 7, 2.5]; }), gap = ([l, t, r, b], [x, y]) => Math.hypot(Math.max(l - x, 0, x - r), Math.max(t - y, 0, y - b)); own.forEach((o) => taken.push(dot(...o)));
  const place = (p, i) => { const [l, t, r, b] = rect($('span', p) ?? p), moved = ([x, y]) => [l + x, t + y, r + x, b + y];
    const ok = (s) => { const [a, c, d, e] = moved(s); return a > map.left + 5 && c > map.top + 5 && d < map.right - 5 && e < map.bottom - 5 && !taken.some((k) => a < k[2] + 3 && d > k[0] - 3 && c < k[3] + 3 && e > k[1] - 3); }, near = (s) => { const m = moved(s), g = gap(m, own[i]); return own.every((o, n) => n === i || gap(m, o) > g + 2); };
    const far = (s) => gap(moved(s), own[i]) + Math.hypot(...s) * .15, spot = SPOTS.filter((s) => ok(s) && near(s)).sort((a, b) => far(a) - far(b))[0]; if (!spot && p.matches('.place:not(.two)')) { p.classList.add('two'); return place(p, i); }       // no room on one line: the name takes two
    const [x, y] = spot ?? SPOTS.find(ok) ?? [0, 0];
    taken.push(moved([x, y])); p.style.setProperty('--dx', `${x}px`); p.style.setProperty('--dy', `${y}px`); };
  tags.forEach(place);
};
export { COAST, PEAKS, DUNES, W0, N0, K, path, peak, dune };            // for the road map in road.js
