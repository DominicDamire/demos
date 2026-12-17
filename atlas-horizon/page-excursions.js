// The excursions: filters with counts, sorting, photo cards. Every choice is in the address
import { $, $$, you, firstDay, link, keep, asked, askedList, photo, score, icon, mark, eur, swap, many, flip, shut, onCurrency, calm, TODAY } from './ui.js';
import { CITIES, TRIPS, KINDS, LENGTHS, TRIP_SORTS, CROWD, findTrips, countTrips, nextRun, money, isDay, day, plus } from './data.js';
import { field, counter, setCount, calendar, strip } from './days.js';

// The rows on the home page point here with trip=<id>: go straight to that excursion
if (TRIPS.some((t) => t.id === asked('trip'))) location.replace(link('excursion.html', { id: asked('trip') }));

if (asked('people')) you.city = CITIES[asked('to')] ? asked('to') : '';                  // only the box on the home page sends `people`; its town is `to`, and no town means anywhere
const FROM = [...new Set(TRIPS.map((t) => t.city))], SOON = plus(TODAY, 1), size = (k, or) => { const n = Number(asked(k) || NaN); return Number.isInteger(n) ? n : or; };
const f = { kind: askedList('kind', KINDS), len: askedList('len', LENGTHS), pick: asked('pick') === '1', min: +asked('min') || 0, max: +asked('max') || 0, sort: asked('sort', TRIP_SORTS) || 'pick', day: isDay(asked('day')) && asked('day') >= SOON ? asked('day') : firstDay() };
f.k = Math.max(0, Math.min(CROWD - 1, size('k', you.kids))); f.a = Math.max(1, Math.min(CROWD - f.k, size('a', asked('people') ? Math.max(1, size('people', 2) - f.k) : you.adults)));
const want = (x) => ({ city: you.city, kind: f.kind, len: f.len, pick: f.pick, min: f.min, max: f.max, sort: f.sort, ...x }), HI = Math.ceil(Math.max(...TRIPS.map((t) => t.price)) / 20) * 20, STEP = [0, 30, 35, 40, 45, 50, 60, 100, 180, HI];
const long = (h) => (h >= 24 ? many(h / 24, 'day') : many(h, 'hour'));
const group = () => [many(f.a, 'adult'), f.k && many(f.k, 'child', 'children')].filter(Boolean).join(', ');

/* --- the bar --- */
const bar = $('.flat .box'); bar.innerHTML = field('where', icon('pin'), 'Starting in', '', { name: 'Where the day starts' }) + field('day', icon('dates'), 'Day', '', { name: 'Choose a day' }) + field('who', icon('who'), 'People', `${counter('a', f.a, 1, CROWD, 'Adults', 'Aged 12 and over')}${counter('k', f.k, 0, CROWD - 1, 'Children', 'Up to 11, half price')}<button type="button" class="btn" data-done>Done</button>`, { name: 'How many people' });
const W = $('.p-where', bar);
W.addEventListener('open', () => { W.innerHTML = [['', 'All of Morocco', 'Six places to start from'], ...FROM.map((id) => [id, CITIES[id].name, CITIES[id].line])].map(([id, n, l]) => `<button type="button" data-city="${id}" aria-pressed="${id === you.city}">${id ? photo(id, '4rem') : `<span class="all">${mark(.6)}</span>`}<span><b>${n}</b><small>${l}</small></span><span class="n">${countTrips(want(), 'city', id)}</span></button>`).join(''); $('[aria-pressed=true]', W)?.focus({ preventScroll: true }); });
W.addEventListener('click', ({ target }) => { const b = target.closest('[data-city]'); if (b) { you.city = b.dataset.city; shut(true); move(); } });
W.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], all = $$('button', W); if (d) { e.preventDefault(); all.at((all.indexOf(document.activeElement) + d) % all.length).focus(); } });
calendar($('.p-day', bar), { get: () => f.day, set: (d) => { f.day = d; draw(); }, from: () => SOON });
bar.addEventListener('count', ({ detail: { id, n } }) => { f[id] = n; if (id === 'a') f.k = setCount(bar, 'k', f.k, CROWD - n); else setCount(bar, 'a', f.a, CROWD - n); draw(); });
bar.addEventListener('click', ({ target }) => { if (target.closest('[data-done]')) shut(true); });

/* --- filters: built once, so a box keeps its focus; only the counts change --- */
const set = (title, key, list) => `<fieldset><legend>${title}</legend>${list.map(([v, l]) => `<label class="tick"><input type="checkbox" name="${key}" value="${v}"><span>${l}</span><span class="n"></span></label>`).join('')}</fieldset>`;
$('#filters').innerHTML = `<button type="button" class="btn more-f" aria-expanded="false">${icon('sort')}<span></span></button><div class="sheet">
  <fieldset><legend>Price per person</legend><div class="hist" aria-hidden="true">${'<i></i>'.repeat(STEP.length - 1)}</div><div class="slide"><input type="range" id="lo" min="0" max="${STEP.length - 1}" step="1" aria-label="Lowest price per person"><input type="range" id="hi" min="0" max="${STEP.length - 1}" step="1" aria-label="Highest price per person"></div><p class="p-say"><span></span><span></span></p></fieldset>
  ${set('Type of day', 'kind', Object.entries(KINDS))}${set('Length', 'len', Object.entries(LENGTHS))}${set('Extras', 'pick', [['1', 'Hotel pick-up']])}</div>`;
$('#tools').innerHTML = `<div class="drops"></div><label class="sort"><span>Sort by</span><select>${Object.entries(TRIP_SORTS).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>${icon('down')}</label>`;
const active = () => [...f.kind.map((v) => ['kind', v, KINDS[v]]), ...f.len.map((v) => ['len', v, LENGTHS[v]]), ...(f.pick ? [['pick', '', 'Hotel pick-up']] : []), ...(f.min || f.max ? [['price', '', `${money(f.min, you.cur)} to ${money(f.max || HI, you.cur)}`]] : [])];
const without = (k, v) => (k === 'price' ? { min: 0, max: 0 } : k === 'city' ? { city: '' } : k === 'pick' ? { pick: false } : { [k]: f[k].filter((x) => x !== v) });

/* --- cards --- */
const free = (t, d) => t.free && plus(d, -t.free) >= TODAY;
const tripCard = (t, d, extra = {}) => {
  const to = link('excursion.html', { id: t.id, day: d, ...extra }), next = nextRun(t, d);
  return `<article class="trip" style="view-transition-name:t-${t.id}">${flip(t, to, '(max-width:860px) 100vw, 22rem')}<h2><a href="${to}">${t.name}</a></h2><p class="t-where">From ${CITIES[t.city].name}. ${long(t.hours)}. ${t.langs.join(', ')}</p><ul class="gets">${next === d ? `<li>${icon('yes')}Runs on ${day(d)}</li>` : `<li class="no">Next on ${day(next)}</li>`}${free(t, next) ? `<li>${icon('yes')}Free to cancel until ${day(plus(next, -t.free), { day: 'numeric', month: 'short' })}</li>` : '<li class="no">No refund if you cancel now</li>'}${t.pick ? `<li>${icon('yes')}Hotel pick-up</li>` : ''}</ul><div class="t-foot">${score(t, 'mid')}<span class="cost">${eur(t.price)}<small>per person</small></span></div></article>`;
};

function draw() {
  const list = findTrips(want()), tags = active(), a = STEP.indexOf(f.min) < 0 ? 0 : STEP.indexOf(f.min), z = STEP.indexOf(f.max) < 1 ? STEP.length - 1 : STEP.indexOf(f.max), lo = $('#lo'), up = $('#hi'), n = STEP.length - 1;
  f.min = STEP[a]; f.max = z === n ? 0 : STEP[z]; lo.value = a; up.value = z; lo.style.zIndex = a > n / 2 ? 2 : ''; $('.slide').style.cssText = `--a:${a / n * 100}%;--b:${z / n * 100}%`;
  const v = (id, t) => { $(`.f-${id} .f-v`, bar).textContent = t; }; v('where', CITIES[you.city]?.name ?? 'All of Morocco'); v('day', day(f.day)); v('who', group());
  $('#title').textContent = you.city ? `Days out from ${CITIES[you.city].name}` : 'Days out in Morocco'; document.title = `${$('#title').textContent}. Atlas Horizon`;
  $('#count').textContent = `${list.length ? many(list.length, 'excursion') : 'No excursions'} for ${group()}, around ${day(f.day)}`;
  const bins = STEP.slice(1).map((s, i) => findTrips(want(), 'price').filter((t) => t.price >= STEP[i] && (t.price < s || i === n - 1)).length), most = Math.max(1, ...bins); $$('.hist i').forEach((x, i) => { x.style.setProperty('--h', bins[i] / most); x.classList.toggle('on', i >= a && i < z); });
  const [l, h] = $$('.p-say span'); l.textContent = money(STEP[a], you.cur); h.textContent = money(STEP[z], you.cur); for (const [x, i] of [[lo, a], [up, z]]) x.setAttribute('aria-valuetext', money(STEP[i], you.cur));
  $$('.tick').forEach((t) => { const i = $('input', t), c = countTrips(want(), i.name, i.name === 'pick' ? true : i.value); $('.n', t).textContent = c; i.checked = i.name === 'pick' ? f.pick : f[i.name].includes(i.value); i.disabled = !c && !i.checked; t.classList.toggle('zero', i.disabled); });
  $('.drops').innerHTML = tags.map(([k, x, t]) => `<button type="button" class="drop" data-drop="${k}.${x}" aria-label="Remove: ${t}">${t}${icon('no')}</button>`).join('') + (tags.length > 1 ? '<button type="button" class="under" data-drop="all">Clear all</button>' : '');
  $('.more-f span').textContent = tags.length ? `Filters, ${tags.length} on` : 'Filters'; $('.sort select').value = f.sort; strip();
  keep({ kind: f.kind.join(), len: f.len.join(), pick: f.pick ? 1 : '', min: f.min || '', max: f.max || '', sort: f.sort === 'pick' ? '' : f.sort, day: f.day, a: f.a, k: f.k || '', edit: asked('edit') });
  if (list.length) { swap($('#list'), `<div class="trips">${list.map((t) => tripCard(t, f.day, { a: f.a, k: f.k || '', edit: asked('edit') })).join('')}</div>`); return; }
  // Nothing found: say which single filter is in the way, and offer to drop it
  const ways = [...tags, ...(you.city ? [['city', '', CITIES[you.city].name]] : [])].map(([k, x, t]) => [k, x, t, findTrips(want(without(k, x))).length]).filter((x) => x[3]).sort((p, q) => q[3] - p[3]).slice(0, 4);
  $('#list').innerHTML = `<div class="none">${mark(0)}<h2>No excursion matches all of that</h2><p>Take one filter off and you will see some again.</p><div>${ways.map(([k, x, t, c]) => `<button type="button" class="btn" data-drop="${k}.${x}">Without “${t}” <span>${many(c, 'excursion')}</span></button>`).join('')}<button type="button" class="btn" data-drop="all">Clear all filters</button></div></div>`;
}
const move = () => { if (document.startViewTransition && !calm.matches) document.startViewTransition(draw); else draw(); };

$('#filters').addEventListener('input', ({ target: t }) => {
  if (t.type === 'range') { const a = $('#lo'), b = $('#hi'); if (+a.value >= +b.value) { if (t === a) a.value = b.value - 1; else b.value = +a.value + 1; } f.min = STEP[a.value]; f.max = +b.value === STEP.length - 1 ? 0 : STEP[b.value]; draw(); return; }
  if (t.name === 'pick') f.pick = t.checked; else f[t.name] = t.checked ? [...f[t.name], t.value] : f[t.name].filter((v) => v !== t.value); move();
});
$('#filters').addEventListener('submit', (e) => e.preventDefault());
$('.sort select').addEventListener('change', ({ target }) => { f.sort = target.value; move(); });
document.addEventListener('click', ({ target }) => {
  const d = target.closest('[data-drop]')?.dataset.drop;
  if (d) { const [k, ...x] = d.split('.'); if (k === 'city') you.city = ''; else if (k !== 'all') Object.assign(f, without(k, x.join('.'))); else { Object.assign(f, { kind: [], len: [], pick: false, min: 0, max: 0 }); if (!findTrips(want()).length) you.city = ''; } move(); $('#count').focus({ preventScroll: true }); }
  if (target.closest('.more-f')) $('.more-f').setAttribute('aria-expanded', $('#filters').classList.toggle('open'));
});
onCurrency(draw); draw();
