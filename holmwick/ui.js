// What every page shares: the basket, the cards and the pictures. Nothing is sent: the basket lives in this browser.
import { PHOTOS, piece, choice, price, weeks, firstColour, sums, KINDS } from './data.js';
import { sketch } from './draw.js';

export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const gbp = (n) => (n < 0 ? '-' : '') + '£' + Math.abs(n).toLocaleString('en-GB');
export const asked = (k) => new URLSearchParams(location.search).get(k) ?? '';
export const still = matchMedia('(prefers-reduced-motion: reduce)');
export const opts = (list, on) => Object.entries(list).map(([v, n]) => `<option value="${v}"${v === on ? ' selected' : ''}>${Array.isArray(n) ? n[0] : n}</option>`).join('');
export const inWeeks = (n) => { const d = new Date(Date.now() + n * 6048e5); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }); };
export const count = (n) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] ?? String(n);

/* --- the basket --- */
const KEY = 'holmwick-basket';
const same = (a, b) => a.id === b.id && a.colour === b.colour && a.size === b.size && a.split === b.split;
let mem = [];                                                           // for a browser that keeps nothing
export function basket() {
  let raw = mem; try { raw = JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { /* unreadable: empty */ }
  return (Array.isArray(raw) ? raw : []).filter((l) => l && piece(l.id)).map((l) => ({ ...choice(piece(l.id), l), n: Math.min(9, Math.max(1, Math.trunc(l.n) || 1)) }));
}
export function keep(lines) { mem = lines; try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* private window */ } tally(); }
export function add(wants) {
  const lines = basket();
  for (const w of wants) { const l = { ...choice(piece(w.id), w), n: w.n ?? 1 }, old = lines.find((x) => same(x, l)); if (old) old.n = Math.min(9, old.n + l.n); else lines.push(l); }
  keep(lines);
}
function tally() { const n = basket().reduce((s, l) => s + l.n, 0); $$('[data-count]').forEach((e) => { e.textContent = n ? ` (${n})` : ''; }); }
tally(); addEventListener('storage', tally); addEventListener('pageshow', tally);

/** A slip at the foot of the window: what went in, and the way to the basket. */
export function slip(text) {
  let s = $('.slip'); if (!s) { s = document.createElement('div'); s.className = 'slip'; s.setAttribute('role', 'status'); document.body.append(s); }
  s.innerHTML = ''; s.classList.remove('up'); void s.offsetWidth;
  s.innerHTML = `<p>${text}</p><a class="go" href="basket.html">To the basket</a>`; s.classList.add('up');
  clearTimeout(slip.t); slip.t = setTimeout(() => s.classList.remove('up'), 6500);
}

/* --- pictures --- */
const file = (p, stem, c) => `img/${stem}${c && c !== firstColour(p) ? `-${c}` : ''}.webp`;
const img = (src, alt, eager, w, h) => `<img src="${src}" alt="${alt}" width="${w}" height="${h}"${eager ? '' : ' loading="lazy"'}>`;
/** The picture of a piece: its photograph, or the piece against a painted wall, or its drawing on one. */
export function picture(p, { colour = firstColour(p), eager, whole } = {}) {
  if (PHOTOS.includes(p.photo) && !whole) return img(p.dyed ? file(p, p.photo, colour) : `img/${p.photo}.webp`, p.alt, eager, 1248, 832);
  if (p.cut && p.cut !== 'sofa') return img(file(p, `still-${p.cut}`, colour), `${p.name}${p.colours ? ` in ${p.colours.list[colour][0].toLowerCase()}` : ''}, in front of a painted wall`, eager, 760, 507);
  return `<div class="drawn">${img(`img/wall-${p.wall}.webp`, '', eager, 760, 507)}${sketch(p, p.colours.list[colour][1])}</div>`;
}
export const isDrawn = (p) => !PHOTOS.includes(p.photo) && !p.cut;
export const thumb = (p, colour) => (p.cut ? `<img class="thumb" src="${file(p, p.cut === 'rug' ? 'rug-flat' : p.cut, colour)}" alt="">` : p.dyed ? `<img class="thumb full" src="${file(p, p.photo, colour)}" alt="">` : PHOTOS.includes(p.photo) ? `<img class="thumb full" src="img/${p.photo}.webp" alt="">` : `<span class="thumb drawn">${sketch(p, p.colours.list[colour][1], true)}</span>`);

export const card = (p) => `<article class="card k-${p.kind}${PHOTOS.includes(p.photo) ? ' shot' : ''}">
  <div class="pic">${picture(p)}</div>
  <h3><a href="piece.html?id=${p.id}">${p.name}</a></h3><b class="cost">${gbp(price(p))}</b>
  <p>${p.line}</p></article>`;

/* --- the menu on a small window closes when you pick something --- */
$('#menu')?.addEventListener('click', (e) => { if (e.target.closest('a')) try { $('#menu').hidePopover(); } catch { /* not open */ } });
export { KINDS, sums, weeks };
