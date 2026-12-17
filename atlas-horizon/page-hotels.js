// Results: every choice is in the address, so Back from a stay brings the same list
import { $, $$, you, want as base, link, keep, asked, askedList, searchBar, flip, score, klass, icon, mark, eur, swap, many, party, span, far, until, total, onCurrency, calm, stay } from './ui.js';
import { CITIES, TYPES, SCORES, EXTRAS, SORTS, BREAKFAST, find, countIf, money, day, plus } from './data.js';
import { country, town, settle } from './map.js';

const STARS = { 5: '5 stars', 4: '4 stars', 3: '3 stars' }, TYPE = Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [k, v[1]])), down = (a, b) => b[0] - a[0];
const f = { type: askedList('type', TYPE), stars: askedList('stars', STARS), extra: askedList('extra', EXTRAS), score: asked('score', SCORES), min: +asked('min') || 0, max: +asked('max') || 0, sort: asked('sort', SORTS) || 'pick' };
let view = asked('view') === 'map' ? 'map' : 'list', on = '', hi = 400;
const want = (extra) => base({ ...f, ...extra });

/* --- filters: built once, so a box keeps its focus; only counts and bars change --- */
const tick = (key, type, v, label) => `<label class="tick"><input type="${type}" name="${key}" value="${v}"><span>${label}</span><span class="n"></span></label>`;
const set = (title, key, type, list) => `<fieldset><legend>${title}</legend>${list.map(([v, l]) => tick(key, type, v, l)).join('')}</fieldset>`;
$('#filters').innerHTML = `<button type="button" class="btn more-f" aria-expanded="false">${icon('sort')}<span></span></button><div class="sheet">
  <fieldset><legend>Price per night</legend><div class="hist" aria-hidden="true">${'<i></i>'.repeat(16)}</div><div class="slide"><input type="range" id="lo" min="0" step="10" aria-label="Lowest price per night"><input type="range" id="hi" min="0" step="10" aria-label="Highest price per night"></div><p class="p-say"><span></span><span></span></p></fieldset>
  ${set('Type of stay', 'type', 'checkbox', Object.entries(TYPE))}${set('Extras', 'extra', 'checkbox', Object.entries(EXTRAS))}${set('Guest score', 'score', 'radio', [['', 'Any score'], ...Object.entries(SCORES).sort(down)])}${set('Stars', 'stars', 'checkbox', Object.entries(STARS).sort(down))}</div>`;
$('#tools').innerHTML = `<div class="drops"></div><label class="sort"><span>Sort by</span><select>${Object.entries(SORTS).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>${icon('down')}</label><div class="seg" role="group" aria-label="Show as"><button type="button" data-view="list">${icon('list')}List</button><button type="button" data-view="map">${icon('map')}Map</button></div>`;
// What is switched on, as [key, value, words]
const active = () => [...f.type.map((v) => ['type', v, TYPE[v]]), ...f.extra.map((v) => ['extra', v, EXTRAS[v]]), ...f.stars.map((v) => ['stars', v, STARS[v]]), ...(f.score ? [['score', f.score, `Score ${SCORES[f.score]}`]] : []), ...(f.min || f.max ? [['price', '', `${money(f.min, you.cur)} to ${money(f.max || hi, you.cur)} a night`]] : [])];
const without = (k, v) => (k === 'price' ? { min: 0, max: 0 } : k === 'city' ? { city: '' } : { [k]: Array.isArray(f[k]) ? f[k].filter((x) => x !== v) : '' });

// What sets this one apart, in its own words: the pool, the table (breakfast has its own line), then what they do for you
const points = (h) => [h.pool && h.has.Water[0], h.has.Food.find((x) => !/breakfast/i.test(x)), ...h.has.Help].filter(Boolean).slice(0, 3);
const cancel = (h) => until(h) && `Free to cancel until ${day(plus(you.in, -h.free), { day: 'numeric', month: 'short' })}`;
const card = (r) => {
  const h = r.hotel, c = CITIES[h.city], to = link('hotel.html', { id: h.id }), rooms = Object.entries(r.picks).map(([id, n]) => [h.rooms.find((x) => x.id === id), n]);
  return `<article class="card" style="view-transition-name:c-${h.id}">${flip(h, to, '(max-width:860px) 100vw, 19rem')}<div class="c-main"><div class="c-name"><h2><a href="${to}">${h.name}</a> ${klass(h.stars)}</h2><p class="c-where">${icon('pin')}<span>${you.city ? `${h.area}. ${far(h.km)} from ${c.centre}` : `<b>${c.name}.</b> ${h.area}, ${far(h.km)} from the centre`}</span></p></div>${score(h)}<p class="c-line">${h.line}.</p><ul class="c-points">${points(h).map((x) => `<li>${x}</li>`).join('')}</ul></div>
    <div class="c-deal"><p class="c-room">${rooms.map(([x, n]) => `${n > 1 ? `${n} × ` : ''}${x.name}`).join(' and ')}<small>${rooms.map(([x]) => `${x.beds}, ${x.size} m²`).join('. ')}</small>${rooms.some(([x, n]) => x.left === n) ? '<span class="few">Last one at this price</span>' : ''}</p>
    <ul class="gets"><li${h.breakfast ? `>${icon('yes')}Breakfast included` : ` class="no">Breakfast ${eur(BREAKFAST)} each`}</li>${cancel(h) ? `<li>${icon('yes')}${cancel(h)}</li>` : '<li class="no">No refund if you cancel</li>'}</ul>
    <div class="c-buy">${total(r)}<a class="btn" href="${to}" tabindex="-1" aria-hidden="true">See rooms</a></div></div></article>`;
};

function results(list) {
  const el = $('#list');
  if (!list.length) {
    // Nothing found: say which single filter is in the way, and offer to drop it
    const ways = [...active(), ...(you.city ? [['city', '', `staying in ${CITIES[you.city].name}`]] : [])].map(([k, v, t]) => [k, v, t, find(want(without(k, v))).length]).filter((x) => x[3]).sort((a, b) => b[3] - a[3]).slice(0, 4);
    el.innerHTML = `<div class="none">${mark(0)}<h2>No stay matches all of that</h2><p>${ways.length ? 'Take one filter off and you will see some again.' : `Try fewer than ${many(you.adults + you.kids, 'guest')}, or clear everything and start again.`}</p><div>${ways.map(([k, v, t, n]) => `<button type="button" class="btn" data-drop="${k}.${v}">Without “${t}” <span>${many(n, 'stay')}</span></button>`).join('')}<button type="button" class="btn" data-drop="all">Clear all filters</button></div></div>`;
  } else if (view === 'list') swap(el, `<div class="cards">${list.map(card).join('')}</div>`);
  else if (!you.city) {
    const groups = {}; for (const r of list) { const g = groups[r.hotel.city] ??= { n: 0, night: Infinity }; g.n++; g.night = Math.min(g.night, r.night * stay()); }
    el.innerHTML = country(groups);
  } else {
    const top = list.find((r) => r.hotel.id === on) ?? list[0]; on = top.hotel.id;
    el.innerHTML = `<div class="m-wrap"><button type="button" class="btn m-back" data-city="">${icon('left')}All of Morocco</button>${town(you.city, list.map((r) => ({ id: r.hotel.id, at: r.hotel.at, on: r === top, html: eur(r.night * stay()), say: `${r.hotel.name}, ${money(r.night * stay(), you.cur)}` })), `Stays in ${CITIES[you.city].name}`)}</div><div class="m-card cards">${card(top)}</div>`; settle(el);
  }
}

function draw() {
  hi = Math.max(100, Math.ceil(Math.max(0, ...find(base({ city: '' })).map((r) => r.night)) / 20) * 20); if (f.max >= hi) f.max = 0; if (f.min >= (f.max || hi)) f.min = 0;
  const list = find(want()), a = f.min, b = f.max || hi, lo = $('#lo'), up = $('#hi'), tags = active();
  $('#title').textContent = `Places to stay in ${CITIES[you.city]?.name ?? 'Morocco'}`; document.title = `${$('#title').textContent}. Atlas Horizon`;
  $('#count').textContent = `${list.length ? many(list.length, 'stay') : 'No stays'} for ${party()}, ${span()}, ${many(stay(), 'night')}`;
  lo.max = hi; up.max = hi; lo.value = a; up.value = b; lo.style.zIndex = a > hi / 2 ? 2 : ''; $('.slide').style.cssText = `--a:${a / hi * 100}%;--b:${b / hi * 100}%`;
  const bins = Array(16).fill(0); for (const r of find(want(), 'price')) bins[Math.min(15, Math.floor(r.night / hi * 16))]++; const most = Math.max(1, ...bins);
  $$('.hist i').forEach((x, i) => { x.style.setProperty('--h', bins[i] / most); x.classList.toggle('on', (i + 1) / 16 * hi > a && i / 16 * hi < b); });
  const [l, h] = $$('.p-say span'); l.textContent = money(a, you.cur); h.textContent = money(b, you.cur);
  $$('.tick').forEach((t) => { const i = $('input', t), n = countIf(want(), i.name, i.value); $('.n', t).textContent = n; i.checked = Array.isArray(f[i.name]) ? f[i.name].includes(i.value) : f[i.name] === i.value; i.disabled = !n && !i.checked; t.classList.toggle('zero', i.disabled); });
  $('.drops').innerHTML = tags.map(([k, v, t]) => `<button type="button" class="drop" data-drop="${k}.${v}" aria-label="Remove: ${t}">${t}${icon('no')}</button>`).join('') + (tags.length > 1 ? '<button type="button" class="under" data-drop="all">Clear all</button>' : '');
  $('.more-f span').textContent = tags.length ? `Filters, ${tags.length} on` : 'Filters'; $('.sort select').value = f.sort;
  $$('[data-view]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.view === view));
  keep({ type: f.type.join(), stars: f.stars.join(), extra: f.extra.join(), score: f.score, min: f.min || '', max: f.max || '', sort: f.sort === 'pick' ? '' : f.sort, view: view === 'map' ? 'map' : '' });
  results(list);
}
// Cards slide to their new place instead of jumping
const move = () => { if (document.startViewTransition && !calm.matches && view === 'list') document.startViewTransition(draw); else draw(); };
const bar = searchBar($('.flat .box'), { on: move });

$('#filters').addEventListener('input', ({ target: t }) => {
  if (t.type === 'range') { const a = $('#lo'), b = $('#hi'); if (+a.value > b.value - 20) { if (t === a) a.value = b.value - 20; else b.value = +a.value + 20; } f.min = +a.value; f.max = +b.value >= hi ? 0 : +b.value; draw(); return; }
  if (Array.isArray(f[t.name])) f[t.name] = t.checked ? [...f[t.name], t.value] : f[t.name].filter((v) => v !== t.value); else f[t.name] = t.value;
  move();
});
$('#filters').addEventListener('submit', (e) => e.preventDefault());
$('.sort select').addEventListener('change', ({ target }) => { f.sort = target.value; move(); });
document.addEventListener('click', ({ target }) => {
  const d = target.closest('[data-drop]')?.dataset.drop, v = target.closest('[data-view]'), c = target.closest('#list [data-city]'), p = target.closest('#list [data-pin]');
  if (d) {
    const [k, ...x] = d.split('.'); if (k === 'city') you.city = ''; else if (k !== 'all') Object.assign(f, without(k, x.join('.')));
    else { Object.assign(f, { type: [], stars: [], extra: [], score: '', min: 0, max: 0 }); if (!find(want()).length) Object.assign(you, { city: '', adults: 2, kids: 0, rooms: 1 }); }
    bar.say(); move(); $('#count').focus({ preventScroll: true });
  }
  if (v) { view = v.dataset.view; draw(); }
  if (c) { you.city = c.dataset.city; on = ''; bar.say(); draw(); $('#list button:not(:disabled)')?.focus({ preventScroll: true }); }
  if (p) { on = p.dataset.pin; draw(); $(`[data-pin="${on}"]`).focus({ preventScroll: true }); }
  if (target.closest('.more-f')) $('.more-f').setAttribute('aria-expanded', $('#filters').classList.toggle('open'));
});
addEventListener('resize', () => settle($('#list'))); onCurrency(draw); document.fonts.ready.then(() => settle($('#list')));
draw();
