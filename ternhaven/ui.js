// What every page shares: what the visitor has chosen, and the pieces drawn from it.
// The choice lives in the address, so refresh, Back and a copied link all work. Nothing is sent or kept.
import { FROM, WORDS, MOST, DEPOSIT, gbp, nights, month, day, sums, fits } from './trips.js';

export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const address = new URLSearchParams(location.search);
export const asked = (k, list) => { const v = address.get(k) ?? ''; return !list || Object.hasOwn(list, v) ? v : ''; };
const n = Number(asked('people'));
export const you = { from: asked('from', FROM) || 'Edinburgh', people: Number.isInteger(n) && n >= 1 && n <= MOST ? n : 2 };

export const link = (page, extra = {}) => {
  const all = { ...extra, from: you.from === 'Edinburgh' ? '' : you.from, people: you.people === 2 ? '' : you.people };
  const p = new URLSearchParams(Object.entries(all).filter(([, v]) => v !== '' && v != null)).toString();
  return p ? `${page}?${p}` : page;
};
const carry = () => $$('.logo, .nav nav a, .concept a').forEach((a) => a.setAttribute('href', link(a.getAttribute('href').split('?')[0])));
export const keep = (extra) => { history.replaceState(null, '', link(location.pathname, extra) + location.hash); carry(); };
carry();

export const cap = (w) => w[0].toUpperCase() + w.slice(1);
export const and = (list) => list.join(', ').replace(/, ([^,]*)$/, ' and $1');
export const count = (k, one, many) => `${WORDS[k] ?? k} ${k === 1 ? one : many}`;
export const opts = (list, on) => list.map(([v, label]) => `<option value="${v}"${String(v) === String(on) ? ' selected' : ''}>${label}</option>`).join('');
export const FROMS = Object.keys(FROM).map((f) => [f, f]), PEOPLE = WORDS.slice(1, MOST + 1).map((w, i) => [i + 1, w]);
export const forWhom = () => (you.people === 1 ? 'for one, in a room of your own' : `for ${WORDS[you.people]}`);
export const NOTE = 'This is a concept site. Nothing is sent or charged.';

// A select inside a sentence is as wide as its chosen word, so the sentence reads as one
export const fitSelects = () => $$('.ask-line select').forEach((s) => {
  const g = document.createElement('span'), c = getComputedStyle(s);
  g.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${c.font};letter-spacing:${c.letterSpacing}`;
  g.textContent = s.selectedOptions[0].textContent; document.body.append(g);
  s.style.width = `calc(${Math.ceil(g.getBoundingClientRect().width)}px + 1.15em)`; g.remove();
});

/* --- a trip as a card --- */
export const pic = (t) => `<img src="img/${t.id}.webp" alt="${t.alt}" style="object-position:${t.pos}" width="1248" height="832" loading="lazy">`;
const dateLine = (dates) => Object.entries(Object.groupBy(dates, month)).map(([m, ds]) => `${and(ds.map((d) => +d.slice(8)))}\u00a0${m}`).join(', ');
export const card = (t, extra = {}) => {
  const dates = fits(t, you.people);
  return `<article class="card"><div class="pic">${pic(t)}</div>
  <h3><a href="${link('trip.html', { id: t.id, ...extra })}">${t.name}</a></h3>
  <p>${nights(t)} nights. Leaves ${dateLine(dates)}</p>
  <p class="cost"><b>${gbp(sums(t, { ...you, date: dates[0] }).total)}</b> ${forWhom()}</p></article>`;
};

/* --- the sum --- */
export const lines = (s) => [...s.lines.map(([l, v]) => `<div><span>${l}</span><span>${gbp(v)}</span></div>`),
  `<div class="total"><span>Total</span><b>${gbp(s.total)}</b></div>`,
  `<div><span>To hold the places, ${gbp(DEPOSIT)} each</span><span>${gbp(s.deposit)}</span></div>`,
  `<div><span>The rest by ${day(s.due, { day: 'numeric', month: 'long' })}</span><span>${gbp(s.balance)}</span></div>`].join('');

/* --- the minibus: driver and guide in front, then rows of one and two, four across the back --- */
const SEATS = [0, 1, 2, 3].flatMap((r) => [[196 + r * 84, 34], [196 + r * 84, 120], [196 + r * 84, 164]]).concat([34, 78, 121, 164].map((y) => [534, y]));
const YOURS = [7, 8, 4, 5, 10, 11];                                  // next to each other, by the window, in the middle
const ORDER = [12, 13, 14, 15, 0, 1, 2, 3, 6, 9, 11, 10, 5, 4, 8, 7];  // the others fill up from the back, yours last
const seat = ([x, y], c = '') => `<g class="seat ${c}" transform="translate(${x} ${y})"><rect width="42" height="36" rx="7"/><rect class="rest" x="33" y="-1" width="11" height="38" rx="5"/></g>`;
export const bus = (people, taken = 0) => {
  const mine = YOURS.slice(0, people), gone = ORDER.filter((i) => !mine.includes(i)).slice(0, taken);
  return `<svg class="minibus" viewBox="0 0 640 236" role="img" aria-label="A minibus from above: a driver, our guide and sixteen seats, ${WORDS[people]} of them yours"><path class="body" d="M70 6H590a34 34 0 0 1 34 34V196a34 34 0 0 1-34 34H70C34 230 14 204 14 170V66C14 32 34 6 70 6Z"/><path class="glass" d="M74 24C50 44 42 80 42 118s8 74 32 94"/>${seat([104, 34], 'crew')}${seat([104, 164], 'guide')}${SEATS.map((p, i) => seat(p, mine.includes(i) ? 'you' : gone.includes(i) ? 'taken' : '')).join('')}</svg>`;
};
export const yourSeats = (people) => `<b>${people === 1 ? 'The red seat is yours.' : `The ${WORDS[people]} red seats are yours.`}</b> The dark one in front is our guide.`;
