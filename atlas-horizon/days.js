// Shared by transfers, excursions and the checkout: fields, one-month calendar, numbers you can type, and the trip in the address.
import { $, $$, you, icon, link, asked, readPicks, swap, eur, many, stay, guests, shut, STAR, TODAY } from './ui.js';
import { HOTELS, TRIPS, readCar, readDay, carText, dayText, tripTotal, place, carNames, day, plus, iso, nights, weekday } from './data.js';

const PATHS = {
  plane: 'M2 11.500 18 3l-4.500 14-3.500-5.500ZM10 11.500 18 3', clock: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM10 6v4.300l2.800 1.700', turn: 'M6 3v13M3 13l3 3 3-3M14 17V4M11 7l3-3 3 3', bag: 'M4 7h12v9.500H4ZM7.500 7V3.500h5V7M7.500 10v3.500M12.500 10v3.500', child: 'M6 3v8.500a2.500 2.500 0 0 0 2.500 2.500H13M6 8.500h6.500V14l1.500 3',
  bed: 'M2.500 16V5M2.500 13h15M17.500 16v-3.500a3 3 0 0 0-3-3h-6V13M5.500 10.200a1.400 1.400 0 1 0 0-2.800 1.400 1.400 0 0 0 0 2.800Z', car: 'M3 13.500V11l1.800-4.200A1.500 1.500 0 0 1 6.200 6h7.600a1.500 1.500 0 0 1 1.400.8L17 11v2.500ZM5 13.500V15M15 13.500V15M3.500 10.500h13', sun: 'M10 13.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM10 2v1.800M10 16.200V18M2 10h1.800M16.200 10H18M4.300 4.300l1.300 1.300M14.400 14.400l1.300 1.300M4.300 15.700l1.300-1.300M14.400 5.600l1.300-1.300',
};
export const glyph = (n) => `<svg class="icon" viewBox="0 0 20 20" aria-hidden="true"><path d="${PATHS[n]}"/></svg>`;
// The vehicles of ui.js with their doors, hubs and lights drawn in, for where they are shown big
const DOORS = {
  saloon: 'M60.500 11v23M39 20v13M50 23.500h5M72 23.500h5M9 30h9', jeep: 'M56 5v29M33 17v16M47 21h5M68 21h5M32 1.200h40M36 3V1.200M67 3V1.200M9 30h9', van: 'M51 9v25M31 9v25M56 24h5M7 27h13M37 24h6', minibus: 'M83 6v28M63 23v11M4 25.500h60M68 24h5', coach: 'M85 5v30M2 21h83M42 25h16v8H42ZM62 25h16v8H62ZM46 33v0',
};
export const carBig = (svg, id) => svg.replace('<circle', `<path class="doors" d="${DOORS[id]}"/><path class="beam" d="M116 28.500 142 23v14L116 31.500Z"/><circle`).replace('</svg>', `<g class="hubs">${[...svg.matchAll(/cx="(\d+)"/g)].map((m) => `<circle cx="${m[1]}" cy="36" r="2.600"/>`).join('')}</g></svg>`);

/* --- fields, in the look of the search bar --- */
export const field = (id, i, label, body, { pop = true, name = label } = {}) => (pop
  ? `<div class="field f-${id}"><button type="button" data-pop aria-expanded="false" aria-haspopup="dialog">${i}<span class="f-k">${label}</span><span class="f-v"></span></button><div class="pop p-${id}" role="dialog" aria-label="${name}" hidden>${body}</div></div>`
  : `<div class="field f-${id}"><label>${i}<span class="f-k">${label}</span>${body}</label></div>`);
export const TIMES = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
export const times = (name, on, list = TIMES) => `<select name="${name}">${list.map((t) => `<option${t === on ? ' selected' : ''}>${t}</option>`).join('')}</select>`;

/* --- a number with minus and plus that can also be typed. Sends "count" with { id, n } --- */
export const counter = (id, n, min, max, label, hint = '') => `<div class="count" data-count="${id}" data-min="${min}" data-max="${max}"><span><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span><span class="c-in"><button type="button" class="round" data-add="-1" aria-label="Fewer: ${label}"${n <= min ? ' disabled' : ''}>${icon('less')}</button><input inputmode="numeric" maxlength="2" aria-label="${label}" value="${n}"><button type="button" class="round" data-add="1" aria-label="More: ${label}"${n >= max ? ' disabled' : ''}>${icon('plus')}</button></span></div>`;
export function setCount(root, id, n, max) { const c = $(`[data-count="${id}"]`, root); if (max != null) c.dataset.max = max; const v = Math.max(+c.dataset.min, Math.min(+c.dataset.max, n)), [a, b] = $$('button', c); $('input', c).value = v; a.disabled = v <= +c.dataset.min; b.disabled = v >= +c.dataset.max; return v; }
const count = (c, n) => { const b = document.activeElement; n = setCount(c.parentElement, c.dataset.count, n); if (b?.disabled) $('button:not(:disabled)', c)?.focus(); c.dispatchEvent(new CustomEvent('count', { bubbles: true, detail: { id: c.dataset.count, n } })); };
document.addEventListener('click', ({ target }) => { const b = target.closest('[data-add]'), c = b?.closest('.count'); if (c) count(c, +$('input', c).value + +b.dataset.add); });
document.addEventListener('change', ({ target }) => { const c = target.closest('.count'); if (c) count(c, Math.round(Number(target.value.replace(/\D/g, ''))) || +c.dataset.min); });
document.addEventListener('focusin', ({ target }) => { if (target.matches('.count input')) target.select(); });

/* --- one month, one day. get(): the day chosen, set(day), from(): first day allowed, why(day): 'off', 'full' or '' --- */
export function calendar(pop, { get, set, from = () => TODAY, why = () => '', foot = '' }) {
  const shift = (m, n) => { const d = new Date(`${m}-01T12:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return iso(d).slice(0, 7); }, END = shift(TODAY.slice(0, 7), 14); let month;
  const draw = (focus) => {
    const a = `${month}-01`, low = from(), last = nights(a, `${shift(month, 1)}-01`), SAY = { off: ', does not run', full: ', sold out' };
    pop.innerHTML = `<div class="c-top"><button type="button" class="round" data-go="-1" aria-label="Earlier month"${month <= low.slice(0, 7) ? ' disabled' : ''}>${icon('left')}</button><button type="button" class="round" data-go="1" aria-label="Later month"${month >= END ? ' disabled' : ''}>${icon('right')}</button></div><div class="month"><h3 aria-live="polite">${day(a, { month: 'long', year: 'numeric' })}</h3><div class="week" aria-hidden="true">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((x) => `<span>${x}</span>`).join('')}</div><div class="days">${Array.from({ length: last }, (_, i) => { const d = plus(a, i), no = d < low ? 'past' : why(d); return `<button type="button" data-d="${d}" tabindex="-1" class="${d === get() ? 'on' : no}" aria-pressed="${d === get()}" aria-label="${day(d, { weekday: 'long', day: 'numeric', month: 'long' })}${SAY[no] ?? ''}"${i ? '' : ` style="grid-column:${weekday(a) + 1}"`}${no === 'past' ? ' disabled' : no ? ' aria-disabled="true"' : ''}>${i + 1}</button>`; }).join('')}</div></div>${foot}`;
    const b = $(`[data-d="${focus ?? get()}"]`, pop) ?? $('[data-d]:not(:disabled)', pop); if (b) { b.tabIndex = 0; if (focus) b.focus({ preventScroll: true }); }
  };
  pop.addEventListener('open', () => { month = get().slice(0, 7); draw(get()); });
  pop.addEventListener('click', ({ target }) => {
    const g = target.closest('[data-go]'), b = target.closest('[data-d]');
    if (g) { month = shift(month, +g.dataset.go); draw(); ($(`[data-go="${g.dataset.go}"]:not(:disabled)`, pop) ?? $('[data-go]:not(:disabled)', pop)).focus(); }
    if (b && !b.hasAttribute('aria-disabled')) { set(b.dataset.d); shut(true); }
  });
  pop.addEventListener('keydown', (e) => {
    const d = document.activeElement.dataset.d, by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, PageUp: -28, PageDown: 28 }[e.key]; if (!d || !by) return;
    e.preventDefault(); const to = plus(d, by) < from() ? from() : plus(d, by); if (to.slice(0, 7) > END) return; month = to.slice(0, 7); draw(to);
  });
}

/* --- the trip: a stay, cars and excursions, kept as text in the address ---
   id + r + breakfast is the stay (as page-hotel.js writes it), t the cars, x the excursions. While one part is being chosen the rest travels in `also` */
export function readTrip(p) {
  const h = HOTELS.find((x) => x.id === p.get('id')), picks = h ? readPicks(h, p.get('r') ?? '') : [], all = (k, read) => (p.get(k) ?? '').split(',').filter(Boolean).map((t) => read(t, TODAY));
  const cars = all('t', readCar), days = all('x', readDay);
  return { stay: picks.length ? { h, picks, breakfast: !h.breakfast && p.get('breakfast') === '1' } : null, cars: cars.filter(Boolean), days: days.filter(Boolean), lost: [...cars, ...days].filter((x) => !x).length };
}
export const writeTrip = ({ stay: s, cars, days }) => ({ id: s?.h.id, r: s?.picks.map((p) => `${p.room}.${p.rate}.${p.n}`).join(), breakfast: s?.breakfast ? 1 : '', t: cars.map(carText).join(), x: days.map(dayText).join() });
export const packed = (trip) => new URLSearchParams(Object.entries(writeTrip(trip)).filter(([, v]) => v)).toString().replaceAll('%2C', ',');
export const also = () => readTrip(new URLSearchParams(you.also));
export const sum = (trip) => tripTotal({ ...trip, stay: trip.stay && { ...trip.stay, nights: stay(), guests: guests() } });
// Where "book" goes once this part is chosen: a new part, or in the place of number `edit`
export function bookLink(kind, part) { const trip = also(), n = edit(kind, trip); if (n < 0) trip[kind].push(part); else trip[kind][n] = part; return link('book.html', { ...writeTrip(trip), also: '' }); }
export const edit = (kind, trip = also()) => { const n = asked('edit'); return /^\d$/.test(n) && trip[kind][n] ? +n : -1; };
// What is in the trip already, as one line above the page
export function strip() {
  const trip = also(), el = $('#strip'), list = [trip.stay?.h.name, ...trip.cars.map((c) => `${carNames(c.cars)} to ${place(c.to).name}`), ...trip.days.map((x) => TRIPS.find((t) => t.id === x.id).name)].filter(Boolean);
  el.hidden = !list.length; if (list.length) swap(el, `<svg class="star" viewBox="0 0 100 100" aria-hidden="true"><path d="${STAR}"/></svg><p><b>Your trip so far</b> <span>${list.slice(0, 2).join(', ')}${list.length > 2 ? ` and ${many(list.length - 2, 'more', 'more')}` : ''}</span></p>${eur(sum(trip).total, 'strip')}<a class="under" href="${link('book.html', { ...writeTrip(trip), also: '' })}">Back to your trip</a>`);
}
