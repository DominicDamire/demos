// What every page shares: what the visitor has chosen, the search bar, and the small pieces drawn from data.js.
// The choice lives in the address, so refresh, Back and a copied link all work. Nothing is sent or kept.
import { CITIES, TYPES, HOTELS, WA, MAD, iso, isDay, plus, nights, day, weekday, money, word, find, rates } from './data.js';
import { ALT } from './alts.js';

export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
const address = new URLSearchParams(location.search);
export const asked = (k, list) => { const v = address.get(k) ?? ''; return !list || Object.hasOwn(list, v) ? v : ''; };
export const askedList = (k, list) => asked(k).split(',').filter((v) => Object.hasOwn(list, v));
const whole = (k, min, max, or) => { const n = Number(asked(k) || NaN); return Number.isInteger(n) && n >= min && n <= max ? n : or; };

/* --- what the visitor has chosen --- */
export const TODAY = iso(new Date()), STAY = 30;                  // STAY: most nights in one search
const usual = { city: '', in: plus(TODAY, 21), out: plus(TODAY, 24), adults: 2, kids: 0, rooms: 1, cur: 'EUR' };
export const you = { ...usual, city: asked('city', CITIES), adults: whole('adults', 1, 12, 2), kids: whole('kids', 0, 6, 0), rooms: whole('rooms', 1, 5, 1), cur: asked('cur') === 'MAD' ? 'MAD' : 'EUR' };
{ const a = asked('in'), b = asked('out'); if (isDay(a) && isDay(b) && a >= TODAY && nights(a, b) >= 1 && nights(a, b) <= STAY) Object.assign(you, { in: a, out: b }); }
usual.also = ''; you.also = asked('also');                          // the rest of the trip, when one part of it is being chosen. Every link carries it on
export const guests = () => you.adults + you.kids, stay = () => nights(you.in, you.out);
// The day an excursion is offered for: the one after you arrive, when you stay long enough
export const firstDay = () => { const d = plus(you.in, stay() > 1 ? 1 : 0); return d > TODAY ? d : plus(TODAY, 1); };

export const link = (page, extra = {}) => {
  const mine = Object.fromEntries(Object.entries(you).filter(([k, v]) => v !== usual[k]));
  const p = new URLSearchParams(Object.entries({ ...mine, ...extra }).filter(([, v]) => v !== '' && v != null && v !== false)).toString().replaceAll('%2C', ',');
  return p ? `${page}?${p}` : page;
};
const carry = () => $$('.bar a[href*=".html"], .foot a[href*=".html"], a[data-keep]').forEach((a) => a.setAttribute('href', link(a.getAttribute('href').split('?')[0])));
export const keep = (extra) => { history.replaceState(null, '', link(location.pathname, extra) + location.hash); carry(); };
carry();

/* --- words --- */
export const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export const party = () => [many(you.adults, 'adult'), you.kids && many(you.kids, 'child', 'children')].filter(Boolean).join(', ');
export const span = (a = you.in, b = you.out) => (a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)} to ${day(b, { day: 'numeric', month: 'long' })}` : `${day(a, { day: 'numeric', month: 'short' })} to ${day(b, { day: 'numeric', month: 'short' })}`);
export const far = (km) => (km < 1 ? `${Math.round(km * 1000 / 50) * 50} m` : `${km} km`);
export const hours = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`);
export const wa = (text) => `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;

/* --- the eight-point star: two squares, one turned by 45 degrees --- */
export const STAR = `M${Array.from({ length: 16 }, (_, i) => { const r = i % 2 ? 38.27 : 50, a = i * Math.PI / 8; return `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`; }).join('L')}Z`;
export const star = (c = '') => `<svg class="star ${c}" viewBox="0 0 100 100" aria-hidden="true"><path d="${STAR}"/></svg>`;
// The mark: the star with the sun at a height of your choice, 0 below the horizon and 1 up
export const mark = (up = .5, c = '') => `<svg class="mark ${c}" viewBox="0 0 100 100" aria-hidden="true"><path class="m-sky" d="${STAR}"/><g class="m-sun" style="--up:${up}"><circle cx="50" cy="60" r="19"/><path d="M50 35v-7M67.7 42.3l5-5M32.3 42.3l-5-5"/></g><path class="m-land" d="M10 60H90L85.4 64.6V85.4H64.6L50 100L35.4 85.4H14.6V64.6Z"/><path class="m-line" d="M10 60H90M36 71H64M43 80H57"/></svg>`;
export const score = (h, c = '') => `<span class="score ${c}"><span class="s-mark">${star()}<b>${h.score.toFixed(1)}</b></span><span class="s-say"><strong>${word(h.score)}</strong> <small>${h.votes} reviews</small></span></span>`;
export const klass = (n) => `<span class="klass" role="img" aria-label="${n} stars">${star().repeat(n)}</span>`;
const ICONS = {
  pin: 'M10 18s6-5.6 6-10A6 6 0 0 0 4 8c0 4.4 6 10 6 10Zm0-8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z', dates: 'M3 5h14v12H3ZM3 9h14M7 3v4M13 3v4', who: 'M10 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM4 17c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5', find: 'M8.5 14a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11ZM12.6 12.6 17 17',
  yes: 'M4 10.5 8.2 15 16 5.5', no: 'M5 5l10 10M15 5 5 15', left: 'M12 4 6 10l6 6', right: 'M8 4l6 6-6 6', down: 'M4 7.5l6 6 6-6', list: 'M3 5h14M3 10h14M3 15h14', map: 'M3 5l5-2 4 2 5-2v12l-5 2-4-2-5 2ZM8 3v12M12 5v12', sort: 'M6 4v12M3 13l3 3 3-3M14 16V4M11 7l3-3 3 3', plus: 'M10 4v12M4 10h12', less: 'M4 10h12',
};
export const icon = (n) => `<svg class="icon" viewBox="0 0 20 20" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;

/* --- photos: the small file for cards, the big one when there is room --- */
export const photo = (n, sizes = '20rem', c = '', eager = false) => `<img class="${c}" src="img/s/${n}.webp" srcset="img/s/${n}.webp 600w, img/${n}.webp 1200w" sizes="${sizes}" alt="${ALT[n]}"${eager ? '' : ' loading="lazy"'} decoding="async">`;

/* --- prices: every price on the page is a .eur, so the currency switch can turn them all --- */
export const eur = (n, key = '') => `<data class="eur" value="${n}"${key ? ` data-k="${key}"` : ''}>${money(n, you.cur)}</data>`;
const roll = (el, from, to, show = (n) => money(n, you.cur)) => {
  cancelAnimationFrame(el._roll); el.textContent = show(to); if (calm.matches || from === to) return;
  const t0 = performance.now(), step = (t) => { const p = Math.min(1, (t - t0) / 360), e = 1 - (1 - p) ** 4; el.textContent = show(from + (to - from) * e); if (p < 1) el._roll = requestAnimationFrame(step); };
  el._roll = requestAnimationFrame(step);
};
// Put new HTML in place; prices with the same key count from the old value to the new one
export const swap = (el, html) => {
  const old = new Map($$('.eur[data-k]', el).map((e) => [e.dataset.k, +e.value])); el.innerHTML = html;
  for (const e of $$('.eur[data-k]', el)) if (old.has(e.dataset.k)) roll(e, old.get(e.dataset.k), +e.value);
};
const showCur = () => $$('[data-cur]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.cur === you.cur));
const turned = new Set(); export const onCurrency = (fn) => turned.add(fn);
document.addEventListener('click', ({ target }) => {
  const b = target.closest('[data-cur]'); if (!b || b.dataset.cur === you.cur) return;
  const by = you.cur === 'EUR' ? 1 / MAD : MAD; you.cur = b.dataset.cur; showCur();
  $$('.eur').forEach((e) => roll(e, e.value * by, +e.value)); turned.forEach((fn) => fn());
});
showCur();

/* --- one thing open at a time: [data-pop] opens the .pop after it --- */
export const shut = (back) => $$('[data-pop][aria-expanded=true]').forEach((b) => { b.setAttribute('aria-expanded', 'false'); b.nextElementSibling.hidden = true; b.nextElementSibling.dispatchEvent(new Event('shut')); if (back) b.focus(); });
export const open = (b) => { shut(); b.setAttribute('aria-expanded', 'true'); const p = b.nextElementSibling; p.hidden = false; p.dispatchEvent(new Event('open')); p.scrollIntoView({ block: 'nearest' }); };
document.addEventListener('click', ({ target }) => { const b = target.closest?.('[data-pop]'); if (b) b.getAttribute('aria-expanded') === 'true' ? shut() : open(b); else if (target.isConnected && !target.closest('.pop')) shut(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('[data-pop][aria-expanded=true]')) { e.stopPropagation(); shut(true); } });
document.addEventListener('focusin', ({ target }) => { const p = $('.pop:not([hidden])'); if (p && !p.parentElement.contains(target)) shut(); });

/* --- the search bar. on(): something changed. steps: choosing one field opens the next one --- */
export function searchBar(root, { where = true, steps = false, on = () => {}, go = '' }) {
  const field = (id, i, label, body, name) => `<div class="field f-${id}"><button type="button" data-pop aria-expanded="false" aria-haspopup="dialog">${icon(i)}<span class="f-k">${label}</span><span class="f-v"></span></button><div class="pop p-${id}" role="dialog" aria-label="${name}" hidden>${body}</div></div>`;
  root.innerHTML = (where ? field('where', 'pin', 'Where', '', 'Choose a place') : '') + field('dates', 'dates', 'Dates', '', 'Choose your dates') + field('who', 'who', 'Guests', '', 'How many guests') + (go ? `<a class="go" href="${go}">${icon('find')}Search</a>` : '');
  const [W, C, P] = ['.p-where', '.p-dates', '.p-who'].map((s) => $(s, root)), next = (s) => { if (steps) open($(`${s} [data-pop]`, root)); else shut(true); };
  const say = () => {
    if (where) $('.f-where .f-v', root).textContent = CITIES[you.city]?.name ?? 'All of Morocco';
    $('.f-dates .f-v', root).textContent = `${day(you.in)} to ${day(you.out)}`; $('.f-who .f-v', root).textContent = `${party()}, ${many(you.rooms, 'room')}`;
    if (go) $('.go', root).href = link(go);
  };
  const changed = () => { say(); on(); };

  if (where) {
    const row = ([id, name, line, n]) => `<button type="button" data-city="${id}" aria-pressed="${id === you.city}">${id ? photo(id, '4rem') : `<span class="all">${mark(.6)}</span>`}<span><b>${name}</b><small>${line}</small></span><span class="n">${many(n, 'stay')}</span></button>`;
    const draw = () => { W.innerHTML = [['', 'All of Morocco', 'Six places, from the coast to the dunes', HOTELS.length], ...Object.entries(CITIES).map(([id, c]) => [id, c.name, c.line, HOTELS.filter((h) => h.city === id).length])].map(row).join(''); };
    W.addEventListener('open', () => { draw(); $('[aria-pressed=true]', W).focus({ preventScroll: true }); });
    W.addEventListener('click', ({ target }) => { const b = target.closest('[data-city]'); if (!b) return; you.city = b.dataset.city; changed(); next('.f-dates'); });
    W.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const all = $$('button', W); all[(all.indexOf(document.activeElement) + d + all.length) % all.length].focus(); });
  }

  // The calendar. `first` is the month on the left; `half` is true between choosing the first and the last day
  let first, half = false, was = 3;
  const MONTHS = 14, floor = TODAY.slice(0, 7), shift = (m, n) => { const d = new Date(`${m}-01T12:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return iso(d).slice(0, 7); };
  const paint = (end = half ? '' : you.out) => $$('[data-d]', C).forEach((b) => { const d = b.dataset.d; b.className = d === you.in ? `on${end ? ' a' : ''}` : d === end ? 'on z' : end && d > you.in && d < end ? 'mid' : ''; b.setAttribute('aria-pressed', d === you.in || (!half && d === you.out)); });
  const foot = () => { $('.c-say', C).textContent = half ? `Arriving ${day(you.in)}. Now the day you leave.` : `${day(you.in)} to ${day(you.out)}, ${many(stay(), 'night')}`; };
  const month = (m) => { const a = `${m}-01`, last = nights(a, `${shift(m, 1)}-01`);
    return `<div class="month"><h3>${day(a, { month: 'long', year: 'numeric' })}</h3><div class="week" aria-hidden="true">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((x) => `<span>${x}</span>`).join('')}</div><div class="days">${Array.from({ length: last }, (_, i) => { const d = plus(a, i); return `<button type="button" data-d="${d}" tabindex="-1" aria-label="${day(d, { weekday: 'long', day: 'numeric', month: 'long' })}"${i ? '' : ` style="grid-column:${weekday(a) + 1}"`}${d < TODAY ? ' disabled' : ''}>${i + 1}</button>`; }).join('')}</div></div>`; };
  const draw = (focus) => {
    C.innerHTML = `<div class="c-top"><button type="button" class="round" data-go="-1" aria-label="Earlier months"${first <= floor ? ' disabled' : ''}>${icon('left')}</button><button type="button" class="round" data-go="1" aria-label="Later months"${first >= shift(floor, MONTHS) ? ' disabled' : ''}>${icon('right')}</button></div><div class="months">${month(first)}${month(shift(first, 1))}</div><div class="c-foot"><p class="c-say" aria-live="polite"></p><button type="button" class="btn" data-done>Done</button></div>`;
    paint(); foot(); const b = $(`[data-d="${focus ?? you.in}"]`, C) ?? $('[data-d]:not(:disabled)', C); b.tabIndex = 0; if (focus) b.focus({ preventScroll: true });
  };
  C.addEventListener('open', () => { half = false; was = stay(); first = you.in.slice(0, 7); draw(you.in); });
  C.addEventListener('shut', () => { if (half) { half = false; you.out = plus(you.in, was); changed(); } });
  C.addEventListener('click', ({ target }) => {
    const g = target.closest('[data-go]'), b = target.closest('[data-d]');
    if (g) { first = shift(first, +g.dataset.go); draw(); $(`[data-go="${g.dataset.go}"]`, C).focus(); }
    if (target.closest('[data-done]')) next('.f-who');
    if (!b) return;
    const d = b.dataset.d;
    if (!half || d <= you.in) { you.in = d; half = true; } else { half = false; you.out = nights(you.in, d) > STAY ? plus(you.in, STAY) : d; changed(); }
    paint(); foot(); $$('[data-d]', C).forEach((x) => { x.tabIndex = x === b ? 0 : -1; });
  });
  C.addEventListener('pointerover', ({ target }) => { const d = target.closest('[data-d]')?.dataset.d; if (half && d) paint(d > you.in ? d : ''); });
  C.addEventListener('keydown', (e) => {
    const d = document.activeElement.dataset.d, by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, PageUp: -28, PageDown: 28 }[e.key]; if (!d || !by) return;
    e.preventDefault(); const to = plus(d, by) < TODAY ? TODAY : plus(d, by), b = $(`[data-d="${to}"]`, C);
    if (b && b.offsetParent) { document.activeElement.tabIndex = -1; b.tabIndex = 0; b.focus(); } else { first = by < 0 || innerWidth < 760 ? to.slice(0, 7) : shift(first, 1); draw(to); }
    if (half) paint(to > you.in ? to : '');
  });

  // Guests
  const WHO = { adults: ['Adults', 'From 18', 1, 12], kids: ['Children', 'Up to 17', 0, 6], rooms: ['Rooms', 'At least', 1, 5] };
  P.innerHTML = `${Object.entries(WHO).map(([k, [n, s]]) => `<div class="line"><span><b>${n}</b><small>${s}</small></span>${stepper(k, you[k], ...WHO[k].slice(2), n)}</div>`).join('')}<button type="button" class="btn" data-done>Done</button>`;
  P.addEventListener('click', ({ target }) => { if (target.closest('[data-done]')) { if (steps && go) { shut(); $('.go', root).focus(); } else shut(true); } });
  P.addEventListener('step', (e) => { you[e.detail.id] = e.detail.n; if (you.rooms > guests()) { you.rooms = guests(); setStep(P, 'rooms', you.rooms); } changed(); });
  say(); return { say };
}

/* --- a number with minus and plus. It sends a "step" event with { id, n } --- */
export function stepper(id, n, min, max, label) { return `<span class="stepper" data-step="${id}" data-min="${min}" data-max="${max}"><button type="button" class="round" data-by="-1" aria-label="Fewer: ${label}"${n <= min ? ' disabled' : ''}>${icon('less')}</button><output aria-live="polite" aria-label="${label}">${n}</output><button type="button" class="round" data-by="1" aria-label="More: ${label}"${n >= max ? ' disabled' : ''}>${icon('plus')}</button></span>`; }
export const setStep = (root, id, n) => { const s = $(`[data-step="${id}"]`, root); if (!s) return; const o = $('output', s), d = n - o.textContent; o.textContent = n;
  const [a, b] = $$('button', s); a.disabled = n <= +s.dataset.min; b.disabled = n >= +s.dataset.max; if (d && !calm.matches) o.animate([{ transform: `translateY(${d > 0 ? 60 : -60}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'cubic-bezier(.23,1,.32,1)' }); };
document.addEventListener('click', ({ target }) => { const b = target.closest('[data-by]'); if (!b) return; const s = b.closest('.stepper'), n = +$('output', s).textContent + +b.dataset.by; if (n < +s.dataset.min || n > +s.dataset.max) return; setStep(s.parentElement, s.dataset.step, n); if (b.disabled) $('button:not(:disabled)', s)?.focus(); s.dispatchEvent(new CustomEvent('step', { bubbles: true, detail: { id: s.dataset.step, n } })); });

/* --- photos you can flip through: a native scroller, with arrows for the mouse --- */
export const flip = (h, href, sizes) => `<div class="flip"><div class="reel">${h.photos.map((p) => `<a href="${href}" tabindex="-1" aria-hidden="true">${photo(p, sizes)}</a>`).join('')}</div><button type="button" class="round" data-flip="-1" aria-label="Previous photo of ${h.name}" disabled>${icon('left')}</button><button type="button" class="round" data-flip="1" aria-label="Next photo of ${h.name}">${icon('right')}</button><span class="bars" aria-hidden="true">${h.photos.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</span></div>`;
document.addEventListener('click', ({ target }) => { const b = target.closest('[data-flip]'); if (b) { const r = $('.reel', b.parentElement); r.scrollBy({ left: b.dataset.flip * r.clientWidth, behavior: calm.matches ? 'auto' : 'smooth' }); } });
document.addEventListener('scroll', ({ target }) => { if (!target.classList?.contains('reel')) return; const i = Math.round(target.scrollLeft / target.clientWidth), f = target.parentElement, [a, b] = $$('[data-flip]', f); $$('.bars i', f).forEach((x, k) => x.classList.toggle('on', k === i)); a.disabled = !i; b.disabled = i === target.children.length - 1; }, true);

/* --- a stay as a small card --- */
export const until = (h) => (h.free && plus(you.in, -h.free) >= TODAY ? `Free cancellation until ${day(plus(you.in, -h.free), { day: 'numeric', month: 'long' })}` : '');
export const total = (r) => `<span class="cost">${eur(r.night * stay(), `s-${r.hotel.id}`)}<small>${many(stay(), 'night')}, ${many(guests(), 'guest')}</small></span>`;
export const tile = (r) => { const h = r.hotel, to = link('hotel.html', { id: h.id }); return `<article class="tile">${flip(h, to, '22rem')}<div class="t-top"><h3><a href="${to}">${h.name}</a></h3>${score(h, 'small')}</div><p>${TYPES[h.type][0]} in ${CITIES[h.city].name}. ${h.line}.</p>${total(r)}</article>`; };
export const want = (extra = {}) => ({ city: you.city, guests: guests(), rooms: you.rooms, type: [], stars: [], extra: [], sort: 'pick', ...extra });
export const nearBy = (h) => find(want({ city: '' })).filter((r) => r.hotel !== h).sort((a, b) => (b.hotel.city === h.city) - (a.hotel.city === h.city) || (b.hotel.type === h.type) - (a.hotel.type === h.type)).slice(0, 3);
// The photo you clicked grows into the next page, where the browser can do that
document.addEventListener('click', ({ target }) => { const a = target.closest('a[href^="hotel.html"]'); const p = a && !calm.matches && $('.reel, .r-pic', a.closest('article') ?? a); if (p) p.style.viewTransitionName = 'stay'; });
addEventListener('pageshow', () => $$('[style*=view-transition-name]').forEach((e) => { e.style.viewTransitionName = ''; }));

// The rooms in an address, r=room.rate.number,... Anything that does not exist, or is more than there are, is left out
export const readPicks = (h, text) => { const seen = {}; return text.split(',').map((t) => t.split('.')).filter(([room, rate, n]) => { const r = h.rooms.find((x) => x.id === room); if (!r || !rates(h).some((x) => x.id === rate) || !(Number.isInteger(+n) && +n > 0)) return false; seen[room] = (seen[room] ?? 0) + +n; return seen[room] <= r.left; }).map(([room, rate, n]) => ({ room, rate, n: +n })); };

/* --- vehicles from the side, facing right: [body, windows, wheels] --- */
const CARS = {
  saloon: ['M8 36V28q0-5 7-6l17-3 11-9q3-3 8-3h20q5 0 9 4l10 8 16 3q7 1 7 8v6Z', 'M37 19l9-7q2-2 5-2h7v9ZM62 10h9q3 0 5 2l8 7H62Z', [29, 89]],
  jeep: ['M9 36V21q0-5 5-5h12l6-10q2-3 6-3h38q5 0 7 4l5 10 15 2q7 1 7 7v10ZM5 15h5v13H5Z', 'M33 16l5-8q1-1 3-1h13v9ZM59 7h15q3 0 4 2l4 7H59Z', [30, 88]],
  van: ['M7 36V11q0-6 6-6h60q6 0 10 5l11 12 13 3q6 1 6 7v4Z', 'M13 10h16v10H13ZM33 10h16v10H33ZM53 10h19q4 0 6 3l6 7H53Z', [28, 90]],
  minibus: ['M4 37V8q0-5 5-5h82q7 0 10 5l8 14 4 2q4 1 4 6v7Z', 'M10 8h14v11H10ZM28 8h14v11H28ZM46 8h14v11H46ZM64 8h14v11H64ZM82 8h8q4 0 6 4l4 8H82Z', [26, 93]],
  coach: ['M2 37V6q0-5 5-5h103q6 0 7 5l1 18v13Z', 'M7 6h17v12H7ZM27 6h17v12H27ZM47 6h17v12H47ZM67 6h17v12H67ZM87 6h23l2 14H87Z', [22, 34, 96]],
};
export const car = (id) => { const [b, g, w] = CARS[id]; return `<svg class="car" viewBox="0 0 120 46" aria-hidden="true"><path class="body" d="${b}"/><path class="glass" d="${g}"/><path class="lamp" d="M111 27h5v4h-5Z"/>${w.map((x) => `<circle class="wheel" cx="${x}" cy="36" r="8"/>`).join('')}</svg>`; };
