// One excursion: photos, the day hour by hour, where to meet, and a booking box that follows
import { $, $$, you, firstDay, link, keep, asked, photo, score, icon, mark, eur, swap, many, flip, onCurrency, calm, TODAY } from './ui.js';
import { CITIES, TRIPS, KINDS, CROWD, shutOn, nextRun, tripBill, isDay, day, plus, sunOn, bySun, startsOn, startNear, planOn } from './data.js';
import { ALT } from './alts.js';
import { town, settle } from './map.js';
import { field, glyph, counter, setCount, calendar, bookLink, edit, strip } from './days.js';

const t = TRIPS.find((x) => x.id === asked('id')) ?? TRIPS[0], c = CITIES[t.city], SOON = plus(TODAY, 1), size = (k, or, min, max) => { const n = Number(asked(k) || NaN); return Math.max(min, Math.min(max, Number.isInteger(n) ? n : or)); }, changing = edit('days') >= 0, swapping = changing ? asked('edit') : '';      // set when this takes the place of an excursion already in the trip
const long = (h) => (h >= 24 ? many(h / 24, 'day') : many(h, 'hour')), asking = isDay(asked('day')) && asked('day') >= SOON ? asked('day') : firstDay();
const f = { day: nextRun(t, asking), k: size('k', you.kids, 0, CROWD - 1), own: asked('own') === '1' }; f.a = size('a', you.adults, 1, CROWD - f.k); f.time = /^\d\d:\d\d$/.test(asked('time')) ? startNear(t, f.day, asked('time')) : startsOn(t, f.day)[0];
let moved = f.day !== asking ? asking : '';                                           // the day asked for, when the excursion does not run on it
const free = (d) => (t.free && plus(d, -t.free) >= TODAY ? `Free cancellation until ${day(plus(d, -t.free), { day: 'numeric', month: 'long' })}` : '');
const list = (items, i, cls = '') => `<ul class="gets tall ${cls}">${items.map((x) => `<li${i === 'no' ? ' class="no"' : ''}>${i ? icon(i) : ''}${x}</li>`).join('')}</ul>`;
const clock = (min) => { const [h, m] = f.time.split(':').map(Number), x = (h * 60 + m + min) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
const sun = (min) => { const [h, m] = clock(min).split(':').map(Number), { sunrise: a, sunset: b } = sunOn(plus(f.day, onDay(min)), t.city), x = (h * 60 + m - a) / (b - a); return (x > 0 && x < 1 ? Math.sin(x * Math.PI) : 0).toFixed(2); };    // how high the sun really stands
const onDay = (min) => { const [h, m] = f.time.split(':').map(Number); return Math.floor((h * 60 + m + min) / 1440); };

document.title = `${t.name}. Atlas Horizon`;
$('#page').innerHTML = `<a class="back under" id="back">${icon('left')}All days out from ${c.name}</a>
<header class="s-head"><div><h1>${t.name}</h1><p>${t.kinds.map((k) => KINDS[k]).join(' and ')}. Starts in ${c.name}</p></div>${score(t)}</header>
<div class="gal four">${t.photos.map((p, i) => `<button type="button" data-photo="${i}" aria-label="Open photo ${i + 1} of ${t.photos.length}: ${ALT[p]}">${photo(p, i ? '(max-width:860px) 90vw, 24rem' : '(max-width:860px) 90vw, 46rem', '', i < 1)}</button>`).join('')}</div>
<div class="body"><div>
  <section><p class="say">${t.text}</p><dl class="facts">${[['Length', long(t.hours)], ['Guide speaks', t.langs.join(', ')], ['Small group', `${t.most} people at most`], ['Minimum age', t.age || 'None'], ['Getting there', t.pick ? `Hotel pick-up in ${c.name}` : 'Meet at the starting point'], ['Cancellation', t.free ? `Free until ${many(t.free, 'day')} before` : 'No refund']].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>
  <section><h2>Hour by hour</h2><ol class="plan"></ol></section>
  <section><div class="has"><div><h3>Included</h3>${list(t.includes, 'yes')}</div><div><h3>Not included</h3>${list(t.not, 'no')}</div></div></section>
  <section><h2>What to bring</h2>${list(t.bring, '', 'bring')}</section>
  <section><h2>Where you meet</h2><p class="say"><b>${t.meet[0]}.</b> ${t.meet[2]}</p><div id="where">${town(t.city, [{ id: t.id, at: t.meet[1], on: true, html: t.meet[0], say: t.meet[0], still: true }], `${t.meet[0]} on a map of ${c.name}`)}</div></section>
  <section><h2>What guests say</h2>${score(t, 'big')}<div class="said">${t.said.map(([who, where, x]) => `<blockquote><p>${x}</p><footer>${who}, ${where}. Example review</footer></blockquote>`).join('')}</div></section>
</div><aside class="hold book-box" id="box" aria-label="Book this excursion"><p class="cost">${eur(t.price)}<small>per person</small></p>
  ${field('day', icon('dates'), 'Day', '', { name: 'Choose a day' })}<p class="tip moved" role="status"></p>
  ${t.starts.length > 1 ? '<div class="seg wide" role="group" aria-label="Start time"></div>' : `<p class="one">${glyph('clock')}<span></span></p>`}
  ${counter('a', f.a, 1, CROWD, 'Adults', 'Aged 12 and over')}${counter('k', f.k, 0, CROWD - 1, 'Children', `${t.age ? `Aged ${t.age} to 11` : 'Up to 11'}, half price`)}
  <div class="seg wide" role="group" aria-label="Kind of group"><button type="button" data-own="">Small group</button><button type="button" data-own="1">Private</button></div><p class="tip own" role="status"></p><div id="sum"></div></aside></div>
<section class="also"><h2>${TRIPS.filter((x) => x.city === t.city).length > 1 ? `More days out from ${c.name}` : 'More days out'}</h2><div class="three"></div></section>
<dialog class="view" aria-label="Photos: ${t.name}"><figure><img alt=""><figcaption></figcaption></figure><button type="button" class="round" data-v="-1" aria-label="Previous photo">${icon('left')}</button><button type="button" class="round" data-v="1" aria-label="Next photo">${icon('right')}</button><button type="button" class="round" data-v="0" aria-label="Close photos">${icon('no')}</button></dialog>
<div class="dock" hidden><span class="cost"></span><a class="go" href="#box">Choose a day</a></div>`;

/* --- the day. The sun of the mark stands as high as it really would at that hour --- */
function plan() {
  let last = -1; const many = t.hours >= 24;
  $('.plan').innerHTML = planOn(t, f.day, f.time).map(([min, what, say]) => { const d = onDay(min), head = many && d !== last ? `<li class="p-head">Day ${d + 1}, ${day(plus(f.day, d))}</li>` : ''; last = d; return `${head}<li><time>${clock(min)}</time><span${sun(min) > 0 ? '' : ' class="dark"'}>${mark(sun(min))}</span><div><h3>${what}</h3><p>${say}</p></div></li>`; }).join('');
  if (calm.matches || !('IntersectionObserver' in window)) return; const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' }); $('.plan').classList.add('rise'); $$('.plan li').forEach((x) => seen.observe(x));
}

/* --- the box --- */
const box = $('#box');
calendar($('.p-day', box), { get: () => f.day, set: (d) => { const i = startsOn(t, f.day).indexOf(f.time); f.day = d; f.time = startsOn(t, d)[i]; moved = ''; all(); if (t.hours >= 24 || bySun(t)) plan(); }, from: () => SOON, why: (d) => shutOn(t, d), foot: '<p class="c-note">A line through a day means it is sold out or does not run.</p>' });
function all() {
  const big = f.a + f.k > t.most, own = f.own || big, b = tripBill(t, { adults: f.a, kids: f.k, own });
  const { sunrise, sunset } = sunOn(f.day, t.city), say = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, set = $('[aria-label="Start time"]', box);
  if (set) { if (set.dataset.for !== f.day) { set.dataset.for = f.day; set.innerHTML = startsOn(t, f.day).map((x) => `<button type="button" data-time="${x}">${x}</button>`).join(''); } } else $('.one span', box).textContent = `Starts at ${f.time}${t.starts[0].startsWith('sunr') ? `, sunrise is at ${say(sunrise)}` : bySun(t) ? `, sunset is at ${say(sunset)}` : ''}`;
  $('.f-day .f-v', box).textContent = day(f.day); $('.moved', box).textContent = moved ? `It does not run on ${day(moved)}. This is the next day it does.` : '';
  $$('[data-time]', box).forEach((x) => x.setAttribute('aria-pressed', x.dataset.time === f.time)); $$('[data-own]', box).forEach((x) => { x.setAttribute('aria-pressed', !!x.dataset.own === own); x.disabled = big && !x.dataset.own; });
  $('.own', box).textContent = big ? `A small group takes ${t.most}, so the ${f.a + f.k} of you go privately.` : own ? 'Your own guide, at your own pace.' : `With up to ${t.most} people.`;
  const go = `<a class="go" href="${bookLink('days', { id: t.id, day: f.day, time: f.time, adults: f.a, kids: f.k, own })}">${changing ? 'Save the change' : you.also ? 'Add to your trip' : 'Book this excursion'}</a>`;
  swap($('#sum'), `<div class="bill">${b.lines.map((l) => `<div><span>${l.what}</span>${eur(l.eur, l.key)}</div>`).join('')}<div class="sum"><span>Total</span>${eur(b.total, 'total')}</div></div>${go}<p class="tip">${free(f.day) ? `${free(f.day)}. ` : 'Too late to cancel for free. '}You pay nothing now.</p>`);
  swap($('.dock .cost'), `${eur(b.total, 'dock')}<small>${day(f.day)}</small>`); $('#back').href = link('excursions.html', { city: t.city, day: f.day, a: f.a, k: f.k || '', edit: swapping }); strip();
  keep({ id: t.id, day: f.day, time: t.starts.length > 1 ? f.time : '', a: f.a, k: f.k || '', own: f.own ? 1 : '', edit: swapping });
}
box.addEventListener('click', ({ target }) => { const h = target.closest('[data-time]'), o = target.closest('[data-own]'); if (h) { f.time = h.dataset.time; const now = planOn(t, f.day, f.time); $$('.plan time').forEach((x, i) => { x.textContent = clock(now[i][0]); }); $$('.plan .m-sun').forEach((x, i) => { const up = sun(now[i][0]); x.style.setProperty('--up', up); x.closest('span').classList.toggle('dark', !(up > 0)); }); all(); } if (o) { f.own = !!o.dataset.own; all(); } });
box.addEventListener('count', ({ detail: { id, n } }) => { f[id] = n; if (id === 'a') f.k = setCount(box, 'k', f.k, CROWD - n); else setCount(box, 'a', f.a, CROWD - n); all(); });

/* --- photos, full size --- */
const view = $('.view'); let at = 0;
const show = (i) => { at = (i + t.photos.length) % t.photos.length; const p = t.photos[at], img = new Image(); img.src = `img/${p}.webp`; img.alt = ALT[p]; $('img', view).replaceWith(img); $('figcaption', view).textContent = `${ALT[p]}. ${at + 1} of ${t.photos.length}`; };
$('.gal').addEventListener('click', ({ target }) => { const b = target.closest('[data-photo]'); if (b) { show(+b.dataset.photo); view.showModal(); } });
view.addEventListener('click', ({ target }) => { const b = target.closest('[data-v]'); if (b) { if (+b.dataset.v) show(at + +b.dataset.v); else view.close(); } else if (target.tagName === 'FIGURE') view.close(); });
view.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) show(at + d); });
view.addEventListener('close', () => $(`[data-photo="${at}"]`).focus());

/* --- more, and on a phone a bar that leads to the box --- */
const near = TRIPS.filter((x) => x !== t).sort((a, b) => (b.city === t.city) - (a.city === t.city) || b.kinds.some((k) => t.kinds.includes(k)) - a.kinds.some((k) => t.kinds.includes(k))).slice(0, 3);
const more = () => { $('.three').innerHTML = near.map((x) => { const to = link('excursion.html', { id: x.id, day: f.day, a: f.a, k: f.k || '', edit: swapping }); return `<article class="trip">${flip(x, to, '24rem')}<h3><a href="${to}">${x.name}</a></h3><p class="t-where">From ${CITIES[x.city].name}. ${long(x.hours)}</p><div class="t-foot">${score(x, 'mid')}<span class="cost">${eur(x.price)}<small>per person</small></span></div></article>`; }).join(''); };
new IntersectionObserver(([e]) => { $('.dock').hidden = e.isIntersecting || e.boundingClientRect.top < 0 && innerWidth > 1100; }).observe(box);
onCurrency(() => { all(); more(); }); document.fonts.ready.then(() => settle($('#where'))); addEventListener('resize', () => settle($('#where'))); plan(); all(); more();
