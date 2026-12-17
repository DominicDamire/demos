// Transfers: from, to, when and how many on the sea; the road on the map; what fits below it; one sum at the side.
import { $, $$, you, guests, keep, asked, photo, icon, eur, swap, many, hours, car, far, shut, onCurrency, calm, TODAY } from './ui.js';
import { CITIES, HOTELS, AIRPORTS, MOST, MOST_BAGS, place, road, fleet, carBill, carNames, late, airportFor, isDay, day, plus } from './data.js';
import { field, glyph, carBig, times, TIMES, counter, setCount, calendar, bookLink, edit, strip } from './days.js';
import { roadMap } from './road.js';

const whole = (k, min, max, or) => { const n = Number(asked(k) || NaN); return Number.isInteger(n) ? Math.max(min, Math.min(max, n)) : or; }, when = (k, or) => (isDay(asked(k)) ? asked(k) : or), hour = (k, or) => (TIMES.includes(asked(k)) ? asked(k) : or);
const to = place(asked('to'))?.id ?? place(new URLSearchParams(you.also).get('id'))?.id ?? (you.city || 'marrakech'), people = whole('people', 1, MOST, guests());
const f = { from: place(asked('from'))?.id ?? airportFor(place(to).node)?.code ?? 'RAK', to, day: when('day', you.in), time: hour('time', '14:00'), ret: asked('ret') === '1', bday: when('bday', you.out), btime: hour('btime', '10:00'), flight: asked('flight').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8), people, bags: whole('bags', 0, MOST_BAGS, people), seats: Math.min(whole('seats', 0, 6, 0), people - 1), car: asked('car') };
const changing = edit('cars') >= 0;

/* --- the form --- */
const who = [['people', 1, MOST, 'People'], ['bags', 0, MOST_BAGS, 'Bags'], ['seats', 0, 6, 'Child seats']];
$('#ask').innerHTML = `<div class="seg" role="group" aria-label="One way or both ways"><button type="button" data-ret="">One way</button><button type="button" data-ret="1">Return</button></div>
  <div class="ways">${field('from', icon('pin'), 'From', '', { name: 'Where the car picks you up' })}<button type="button" class="round turn" aria-label="Swap the two places">${glyph('turn')}</button>${field('to', icon('pin'), 'To', '', { name: 'Where you are going' })}</div><p class="err" id="e-to" role="alert"></p>
  <div class="pair">${field('day', icon('dates'), 'Day', '', { name: 'Pick-up day' })}${field('time', glyph('clock'), 'Pick-up at', times('time', f.time), { pop: false })}</div><p class="err" id="e-day" role="alert"></p>
  <div class="more"><div><div class="pair">${field('bday', icon('dates'), 'Return day', '')}${field('btime', glyph('clock'), 'Return at', times('btime', f.btime), { pop: false })}</div><p class="err" id="e-bday" role="alert"></p></div></div>
  ${field('flight', glyph('plane'), 'Flight number, if you have it', `<input name="flight" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="AT 765" value="${f.flight}">`, { pop: false })}
  <div class="trio">${who.map(([id, min, max, l]) => counter(id, f[id], min, max, l)).join('')}</div>`;
const form = $('#ask'), map = roadMap($('#roads'), { clear: () => ({ b: $('#roads').getBoundingClientRect().bottom - $('#say').getBoundingClientRect().top }) });

// The two lists of places: airports, towns, stays. Typing makes the list shorter
const PLACES = [['Airports', Object.keys(AIRPORTS)], ['Towns', Object.keys(CITIES)], ['Places to stay', HOTELS.map((h) => h.id)]];
const about = (p) => (p.kind === 'air' ? p.id : p.kind === 'city' ? CITIES[p.id].centre : `${CITIES[p.node].name}. ${HOTELS.find((h) => h.id === p.id).area}`);
for (const k of ['from', 'to']) {
  const pop = $(`.p-${k}`, form), list = (q = '') => PLACES.map(([t, ids]) => [t, ids.map(place).filter((p) => `${p.name} ${about(p)}`.toLowerCase().includes(q.toLowerCase().trim()))]).filter(([, l]) => l.length).map(([t, l]) => `<p class="p-group">${t}</p>${l.map((p) => `<button type="button" data-place="${p.id}" aria-pressed="${p.id === f[k]}">${p.kind === 'air' ? `<span class="all">${glyph('plane')}</span>` : photo(p.kind === 'city' ? p.id : HOTELS.find((h) => h.id === p.id).photos[0], '4rem')}<span><b>${p.name}</b><small>${about(p)}</small></span></button>`).join('')}`).join('') || '<p class="p-none">Nothing by that name. Choose the nearest town and tell us the address later.</p>';
  pop.innerHTML = `<label class="p-find">${icon('find')}<span class="sr">Type the name of a place</span><input type="text" placeholder="Type a name" autocomplete="off" spellcheck="false"></label><div class="p-list"></div>`;
  const draw = () => { $('.p-list', pop).innerHTML = list($('input', pop).value); };
  pop.addEventListener('open', () => { $('input', pop).value = ''; draw(); if (matchMedia('(pointer:fine)').matches) $('input', pop).focus({ preventScroll: true }); const on = $('[aria-pressed=true]', pop); if (on) $('.p-list', pop).scrollTop = on.offsetTop - 90; });
  pop.addEventListener('input', draw);
  pop.addEventListener('click', ({ target }) => { const b = target.closest('[data-place]'); if (b) { f[k] = b.dataset.place; shut(true); all(); } });
  pop.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], bs = $$('button', pop); if (e.key === 'Enter' && e.target.matches('input') && bs[0]) { e.preventDefault(); bs[0].click(); } if (!d || !bs.length) return; e.preventDefault(); const i = bs.indexOf(document.activeElement) + d; if (i < 0) $('input', pop).focus(); else bs[i % bs.length].focus(); });
}
calendar($('.p-day', form), { get: () => f.day, set: (d) => { const was = f.bday < f.day || f.bday === f.day; f.day = d; if (f.bday < d || was) f.bday = plus(d, was ? 0 : 3); all(); } });
calendar($('.p-bday', form), { get: () => f.bday, set: (d) => { f.bday = d; all(); }, from: () => (f.day > TODAY ? f.day : TODAY) });

/* --- what is wrong, as [where, words], or nothing --- */
const now = () => new Date().toISOString().slice(0, 16);
const wrong = () => (!road(f.from, f.to) ? ['to', 'Both places are the same. Where do you want to go?'] : `${f.day}T${f.time}` <= now() ? ['day', f.day < TODAY ? 'That day has passed. Choose another one.' : 'That time has already passed in Morocco. Choose a later one.'] : f.ret && `${f.bday}${f.btime}` <= `${f.day}${f.time}` ? ['bday', 'The return is before the trip out.'] : null);

/* --- the vehicles --- */
const part = () => ({ from: f.from, to: f.to, cars: f.car.split('-'), day: f.day, time: f.time, people: f.people, bags: f.bags, seats: f.seats, flight: f.flight, back: f.ret ? { day: f.bday, time: f.btime } : null });
const full = (n, max, word) => `<span class="load" role="img" aria-label="${n} of ${max} ${word}">${max <= 16 ? Array.from({ length: max }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('') : `<i class="rest" style="--v:${Math.min(1, n / max)}"></i>`}</span>`;
function cars() {
  const way = road(f.from, f.to), box = $('#cars'), bad = wrong(); if (!way) { box.innerHTML = `<p class="lead">Choose two different places, then the cars and their prices appear here.</p>`; $('#fit').textContent = 'No route yet'; return; }
  const list = fleet(f.people, f.bags, way.km), fit = list.filter((x) => x.fits), id = (x) => x.cars.join('-'); if (!fit.some((x) => id(x) === f.car)) f.car = id(fit[0]);
  const pairs = fit.some((x) => x.cars.length > 1), load = `${many(f.people, 'person', 'people')} and ${f.bags ? many(f.bags, 'bag') : 'no bags'}`;
  $('#fit').textContent = pairs ? `Two cars for ${load}` : `${['', 'One of the five vehicles fits', 'Two of the five vehicles fit', 'Three of the five vehicles fit', 'Four of the five vehicles fit', 'All five vehicles fit'][fit.length]} ${load}`;
  swap(box, (pairs ? `<p class="lead">No single vehicle takes you all, so here are two that drive together.</p>` : '') + list.map((x) => {
    const k = id(x), on = k === f.car, whole = carBill({ ...part(), cars: x.cars });
    return `<label class="veh${x.fits ? '' : ' small'}"><input type="radio" name="car" value="${k}"${on ? ' checked' : ''}${x.fits ? '' : ' disabled'}><span class="pics">${x.cars.map((c) => carBig(car(c), c)).join('')}</span><span class="v-say"><b>${carNames(x.cars)}</b>${x.fits ? `<span class="v-room"><span>${full(f.people, x.seats, 'seats')}<small>${x.seats} seats</small></span><span>${full(f.bags, x.bags, 'bags')}<small>${x.bags} bags</small></span></span>` : `<small class="why">Too small: ${x.why[0].toLowerCase() + x.why.slice(1)}</small>`}</span><span class="v-cost">${eur(x.fits ? whole.total : x.eur, `v-${k}`)}<small>${x.fits ? `${x.cars.length > 1 ? 'for both cars' : 'for the whole car'}${f.ret ? ', return' : ''}${f.people > 1 ? ` <br>${whole.total % f.people ? 'about ' : ''}${eur(Math.round(whole.total / f.people), `p-${k}`)} each` : ''}` : 'one way'}</small></span></label>`;
  }).join(''));
  $('#bill').classList.toggle('off', !!bad);
}

/* --- the sum --- */
const at = (d, t) => `${day(d)}, ${t}`;
function bill() {
  const way = road(f.from, f.to), bad = wrong(), a = place(f.from), b = place(f.to), el = $('#bill');
  if (!way) { el.innerHTML = `<p class="cost"><b>No price yet</b></p><p class="tip warn">${bad[1]}</p><a class="go off" href="#ask">Change your route</a>`; return; }
  const x = carBill(part()), gets = [a.kind === 'air' ? 'The driver waits at arrivals with your name on a sign' : 'The driver rings when the car is outside', a.kind === 'air' ? '[60] minutes of waiting after you land' : '[15] minutes of waiting at the door', 'Free changes until [24] hours before', 'Fuel, tolls and parking'];
  swap(el, `<h2>${carNames(f.car.split('-'))}</h2><ol class="legs"><li><b>${a.name} to ${b.name}</b><small>${at(f.day, f.time)}${f.flight && a.kind === 'air' ? `, flight ${f.flight}` : ''}</small></li>${f.ret ? `<li><b>${b.name} to ${a.name}</b><small>${at(f.bday, f.btime)}${f.flight && a.kind !== 'air' && b.kind === 'air' ? `, flight ${f.flight}` : ''}</small></li>` : ''}</ol>
    <div class="bill">${x.lines.map((l) => `<div><span>${l.what}</span>${eur(l.eur, l.key)}</div>`).join('')}<div class="sum"><span>Total</span>${eur(x.total, 'total')}</div></div>${you.cur === 'MAD' ? '<p class="tip">Dirhams at one fixed sample rate.</p>' : ''}
    ${bad ? `<a class="go off" href="#ask">Check the times</a><p class="tip warn">${bad[1]}</p>` : `<a class="go" href="${bookLink('cars', part())}">${changing ? 'Save the change' : you.also ? 'Add to your trip' : `Book ${f.car.includes('-') ? 'both cars' : 'this car'}`}</a><p class="tip">You pay nothing now.</p>`}
    <h3>Included</h3><ul class="gets tall">${gets.map((t) => `<li>${icon('yes')}${t}</li>`).join('')}</ul>`);
}

function all() {
  const way = road(f.from, f.to), bad = wrong(), [a, b] = [place(f.from), place(f.to)], v = (id, t) => { $(`.f-${id} .f-v`, form).textContent = t; };
  v('from', a.name); v('to', b.name); v('day', day(f.day)); v('bday', day(f.bday)); $('.f-flight', form).hidden = ![a.kind, b.kind].includes('air');
  $$('[data-ret]', form).forEach((x) => x.setAttribute('aria-pressed', !!x.dataset.ret === f.ret)); $('.more', form).classList.toggle('open', f.ret); $('.more', form).inert = !f.ret;
  for (const k of ['to', 'day', 'bday']) { $(`#e-${k}`).textContent = bad?.[0] === k ? bad[1] : ''; $(`.f-${k}`, form).classList.toggle('bad', bad?.[0] === k); }
  setCount(form, 'seats', f.seats, Math.min(6, f.people - 1)); $('#hero').classList.toggle('night', late(f.time));
  $('#say').innerHTML = way ? `<b>${far(way.km)}</b><b>about ${hours(way.min)}</b>${way.via.length ? `<small>Via ${way.via.join(', ')}</small>` : `<small>${a.node === b.node ? `Inside ${CITIES[a.node].name}` : 'Straight there'}</small>`}${way.min > 480 ? '<small class="long">A long day. Ask us for a night on the way.</small>' : ''}` : '<b>Choose two different places</b>';
  map(f.from, f.to); cars(); bill(); strip(); document.title = `${way ? `${a.name} to ${b.name}` : 'Transfers'}. Atlas Horizon`;
  keep({ from: f.from, to: f.to, day: f.day, time: f.time, ret: f.ret ? 1 : '', bday: f.ret ? f.bday : '', btime: f.ret ? f.btime : '', flight: f.flight, people: f.people, bags: f.bags, seats: f.seats || '', car: f.car, edit: changing ? asked('edit') : '' });
}
form.addEventListener('click', ({ target }) => {
  const r = target.closest('[data-ret]'), t = target.closest('.turn'); if (r) { f.ret = !!r.dataset.ret; if (f.ret && f.bday < f.day) f.bday = plus(f.day, 3); all(); }
  if (t) { [f.from, f.to] = [f.to, f.from]; all(); if (!calm.matches) { $('svg', t).animate([{ rotate: '-180deg' }, { rotate: '0deg' }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)' }); for (const [k, y] of [['from', 60], ['to', -60]]) $(`.f-${k} .f-v`, form).animate([{ transform: `translateY(${y}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' }); } }
});
form.addEventListener('change', ({ target: t }) => { if (t.name === 'time' || t.name === 'btime') { f[t.name] = t.value; all(); } });
form.addEventListener('input', ({ target: t }) => { if (t.name === 'flight') { f.flight = t.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); all(); } });
form.addEventListener('count', ({ detail: { id, n } }) => { if (id === 'people') { if (f.bags === f.people) f.bags = setCount(form, 'bags', n); f.seats = Math.min(f.seats, n - 1); } f[id] = n; all(); });
form.addEventListener('submit', (e) => e.preventDefault());
$('#cars').addEventListener('change', ({ target }) => { f.car = target.value; all(); $(`[value="${f.car}"]`).focus({ preventScroll: true }); });
onCurrency(all); all();
