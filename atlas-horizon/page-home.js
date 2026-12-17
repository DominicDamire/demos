// Home: the search box, places, stays, transfers, days out, how it works, WhatsApp. The intro itself lives in intro/.
import { $, $$, you, firstDay, guests, want, link, keep, asked, searchBar, photo, icon, eur, swap, tile, car, mark, many, party, span, hours, wa, onCurrency, calm } from './ui.js';
import { intro } from './intro/intro.js';
import { CITIES, AIRPORTS, VEHICLES, TRIPS, PHONE, find, ride, day, plus } from './data.js';

/* --- the intro, and the bar that lies over its sky: white at night, dark by day, the normal bar at the end --- */
intro($('#intro'), { skip: '#box', under: () => $('.bar').offsetHeight + (calm.matches ? $('.mock').offsetHeight : 0), on: (p) => { const sky = p < .59 ? 'night' : p < .985 ? 'day' : 'page'; if (document.body.dataset.sky !== sky) document.body.dataset.sky = sky; } });
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('live')));      // only now may the bar fade: coming back halfway down must not start with the night

const opts = (list, on) => list.map(([v, t]) => `<option value="${v}"${v === on ? ' selected' : ''}>${t}</option>`).join('');
const pick = (i, label, name, list, on) => `<div class="field"><label>${icon(i)}<span class="f-k">${label}</span><select name="${name}">${opts(list, on)}</select></label></div>`;
const places = Object.entries(CITIES).map(([id, c]) => [id, c.name]), air = Object.entries(AIRPORTS).map(([id, a]) => [id, `${a.name} airport`]);
const people = Array.from({ length: 12 }, (_, i) => [String(i + 1), many(i + 1, 'person', 'people')]);

/* --- the box: three tabs, one form at a time --- */
const TABS = { hotels: 'Hotels', transfers: 'Transfers', excursions: 'Excursions' }, box = $('#box');
let tab = asked('book', TABS) || 'hotels';
function fill() {
  $('.tabs').innerHTML = Object.entries(TABS).map(([id, t]) => `<button type="button" role="tab" id="tab-${id}" aria-controls="box" aria-selected="${id === tab}" tabindex="${id === tab ? 0 : -1}" data-tab="${id}">${t}</button>`).join('');
  box.setAttribute('aria-labelledby', `tab-${tab}`);
  if (tab === 'hotels') { searchBar(box, { steps: true, go: 'hotels.html', on: stays }); return; }
  box.innerHTML = tab === 'transfers'
    ? `${pick('pin', 'From', 'from', air, 'RAK')}${pick('pin', 'To', 'to', places, you.city || 'marrakech')}${pick('who', 'Passengers', 'people', people, String(guests()))}<a class="go">${icon('find')}See cars</a>`
    : `${pick('pin', 'Starting in', 'to', [['', 'Anywhere'], ...places], you.city)}${pick('dates', 'Day', 'day', Array.from({ length: 30 }, (_, i) => plus(firstDay(), i)).map((d) => [d, day(d)]), firstDay())}${pick('who', 'People', 'people', people, String(guests()))}<a class="go">${icon('find')}See excursions</a>`;
  aim();
}
const aim = () => { if (tab !== 'hotels') $('.go', box).href = link(`${tab}.html`, Object.fromEntries($$('select', box).map((s) => [s.name, s.value]))); };
box.addEventListener('change', aim);
$('.tabs').addEventListener('click', ({ target }) => { const b = target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; fill(); } });
$('.tabs').addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], ids = Object.keys(TABS); if (!d) return; tab = ids.at((ids.indexOf(tab) + d) % 3); fill(); $('[aria-selected=true]').focus(); });

/* --- places and stays --- */
function stays() {
  keep();
  $('#places').innerHTML = Object.entries(CITIES).map(([id, c], i) => { const r = find(want({ city: id, sort: 'price' })); return `<a href="${link('hotels.html', { city: id })}">${photo(id, i ? '(max-width:860px) 50vw, 30rem' : '(max-width:860px) 100vw, 40rem')}<div><h3>${c.name}</h3><p><span>${c.line}</span>${r.length ? `${many(r.length, 'stay')} from ${eur(r[0].night)} a night` : 'Nothing for this group'}</p></div></a>`; }).join('');
  const list = find(want({ sort: 'score' })).slice(0, 8), old = $('.rail')?.scrollLeft ?? 0;
  swap($('#stays'), `<div class="h-row"><div><h2>${you.city ? `Top-rated stays in ${CITIES[you.city].name}` : 'Top-rated stays'}</h2><p>${span()}, ${party()}</p></div><div class="arrows"><a class="under" href="${link('hotels.html')}">See all ${find(want()).length}</a><button type="button" class="round" data-rail="-1" aria-label="Earlier stays">${icon('left')}</button><button type="button" class="round" data-rail="1" aria-label="More stays">${icon('right')}</button></div></div><div class="rail">${list.map(tile).join('')}</div>`);
  $('.rail').scrollLeft = old;
}
document.addEventListener('click', ({ target }) => { const b = target.closest('[data-rail]'), r = $('.rail'); if (b) r.scrollBy({ left: b.dataset.rail * r.clientWidth * .6, behavior: calm.matches ? 'auto' : 'smooth' }); });

/* --- transfers --- */
const way = { from: 'RAK', to: 'essaouira' };
$('#road').innerHTML = `${photo('road', '100vw')}<div class="ticket"><h2 id="road-h">Your driver waits at the airport</h2><p class="lead">One price for the whole car, not per person.</p><div class="fromto">${pick('pin', 'From airport', 'from', Object.entries(AIRPORTS).map(([id, a]) => [id, a.name]), way.from)}<div class="field"><label>${icon('pin')}<span class="f-k">To</span><select name="to"></select></label></div></div><p class="way"></p><ul class="cars"></ul><p class="duo"><a class="btn">All five vehicles</a></p></div>`;
const cars = () => {
  const { to } = AIRPORTS[way.from]; if (!to[way.to]) [way.to] = Object.keys(to);
  $('#road [name=to]').innerHTML = opts(Object.keys(to).map((c) => [c, CITIES[c].name]), way.to);
  const [km, min] = to[way.to]; $('.way').textContent = `${km} km, about ${hours(min)} on the road`;
  swap($('.cars'), VEHICLES.filter((v) => v.seats >= Math.min(guests(), 16)).slice(0, 3).map((v) => `<li>${car(v.id)}<span><b>${v.name}</b><small>${v.seats} people, ${v.bags} bags</small></span>${eur(ride(v, km), `v-${v.id}`)}</li>`).join(''));
  $('#road .btn').href = link('transfers.html', way);
};
$('#road').addEventListener('change', ({ target }) => { way[target.name] = target.value; cars(); });

/* --- days out: the photo follows the row you are on --- */
const long = (h) => (h >= 24 ? many(h / 24, 'day') : many(h, 'hour'));
const SOME = ['camels', 'balloon', 'ksar', 'night', 'tanneries', 'akchour', 'horses'].map((id) => TRIPS.find((t) => t.id === id));       // one for every kind of day and five of the towns
$('#days').innerHTML = `<h2>Days out from where you stay</h2><div class="out"><div class="stage" aria-hidden="true">${SOME.map((t) => photo(`x-${t.id}`, '34rem')).join('')}<p></p></div><div><ul class="rows">${SOME.map((t) => `<li><a href="${link('excursions.html', { trip: t.id })}" data-trip="${t.id}">${photo(`x-${t.id}`, '5rem')}<span><b>${t.name}</b><small>From ${CITIES[t.city].name}</small></span><span>${long(t.hours)}</span>${eur(t.price)}</a></li>`).join('')}</ul><a class="btn" data-keep href="excursions.html">See all ${TRIPS.length} excursions</a></div></div>`;
const show = (id) => { const i = SOME.findIndex((t) => t.id === id); $$('.stage img').forEach((m, k) => m.classList.toggle('on', k === i)); $$('.rows a').forEach((a, k) => a.classList.toggle('on', k === i)); $('.stage p').textContent = SOME[i].text; };
for (const ev of ['pointerover', 'focusin']) $('.rows').addEventListener(ev, ({ target }) => { const a = target.closest('a'); if (a && !a.classList.contains('on')) show(a.dataset.trip); });
show('camels');

/* --- how it works, and WhatsApp --- */
$('#how').innerHTML = `<h2>How booking works</h2><ol>${[[0, 'Choose', 'Pick a stay, a car and a day out. The price on the page is the whole price.'], [.55, 'We check', 'A person checks the rooms and the driver, then writes back on WhatsApp.'], [1.1, 'You go', 'One message has it all: the address, the driver’s name and the times.']].map(([up, t, p]) => `<li>${mark(up)}<h3>${t}</h3><p>${p}</p></li>`).join('')}</ol>`;
const ASKS = { route: ['A route', 'Hello, we are two people with eight days in March. Which route would you suggest?'], car: ['A driver', 'Hello, we land in Marrakech at 23:10. Can a driver still meet us?'], group: ['A group', 'Hello, we are 14 people and need a minibus for five days. What would it cost?'], other: ['Something else', 'Hello, I have a question about a trip to Morocco.'] };
$('#talk').innerHTML = `<div><h2 id="talk-h">Rather talk to a person?</h2><a class="num" href="tel:${PHONE.replaceAll(' ', '')}">${PHONE}</a><p class="lead">Call, or pick a question and send it on WhatsApp.</p><div class="pick" role="group" aria-label="What is it about?">${Object.entries(ASKS).map(([id, [t]]) => `<button type="button" data-ask="${id}">${t}</button>`).join('')}</div></div><div class="note"><p aria-live="polite"></p><a class="go" target="_blank" rel="noopener">Open in WhatsApp</a><small>You can change the words before you send it.</small></div>`;
const say = (id) => { $$('[data-ask]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.ask === id)); const p = $('.note p'); p.textContent = ASKS[id][1]; $('.note .go').href = wa(ASKS[id][1]); if (!calm.matches) p.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.23,1,.32,1)' }); };
$('.pick').addEventListener('click', ({ target }) => { const b = target.closest('[data-ask]'); if (b) say(b.dataset.ask); });

onCurrency(() => { keep(); aim(); if (tab === 'hotels') $('.go', box).href = link('hotels.html'); $$('a[data-trip]').forEach((a) => { a.href = link('excursions.html', { trip: a.dataset.trip }); }); $$('#places a, .rail a').forEach((a) => { const q = Object.fromEntries(new URLSearchParams(a.getAttribute('href').split('?')[1])); delete q.cur; a.href = link(a.getAttribute('href').split('?')[0], q); }); });
say('route'); cars(); stays(); fill();
