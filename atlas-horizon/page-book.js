// The checkout: one trip with a stay, cars and excursions in any mix. The parts are in the address; a name or an email never is. Nothing leaves the page.
import { $, $$, you, guests, stay, link, keep, asked, want, photo, mark, star, eur, swap, many, party, until, car, tile, wa, span, onCurrency, TODAY } from './ui.js';
import { CITIES, TRIPS, BREAKFAST, find, fleet, road, place, carNames, carBill, tripBill, airportFor, nextRun, shutOn, startsOn, startNear, money, nights, day, plus } from './data.js';
import { carBig, times, readTrip, writeTrip, packed, also, sum } from './days.js';
import { roadMap } from './road.js';

const main = $('#main'), own = readTrip(new URLSearchParams(location.search)), rest = also(), T = (id) => TRIPS.find((t) => t.id === id), SOON = plus(TODAY, 1);
if (own.stay && !own.stay.h.breakfast && new URLSearchParams(you.also).get('breakfast') === '1') own.stay.breakfast = true;        // kept while the rooms were changed
const trip = { stay: own.stay ?? rest.stay, cars: [...rest.cars, ...own.cars], days: [...rest.days, ...own.days] }, lost = own.lost + rest.lost; let undo = null, landing = '14:00'; you.also = '';
// No stay yet: what is offered below is for the people and the days of the car or the excursion
const lead = trip.days[0] ?? trip.cars[0]; if (!trip.stay && lead) { you.adults = Math.min(12, lead.adults ?? lead.people); you.kids = Math.min(6, lead.kids ?? 0); }
const date = (d) => day(d, { day: 'numeric', month: 'short' }), people = (x) => [many(x.adults, 'adult'), x.kids && many(x.kids, 'child', 'children')].filter(Boolean).join(', ');

/* --- every part in words: used in the list, in the summary and in the message --- */
const STAY = () => { const { h, picks } = trip.stay; return { kind: 'stay', on: you.in, when: `${day(you.in)} to ${day(you.out)}`, what: h.name, more: [`${picks.map((p) => `${p.n > 1 ? `${p.n} × ` : ''}${h.rooms.find((r) => r.id === p.room).name}`).join(', ')}`, `${many(stay(), 'night')}, ${party()}${h.breakfast || trip.stay.breakfast ? ', with breakfast' : ''}`], note: picks.every((p) => p.rate === 'flex') ? until(h) : 'No refund if you cancel' }; };
const CAR = (c) => ({ kind: 'car', on: c.day, when: `${day(c.day)}, ${c.time}`, what: `${place(c.from).name} to ${place(c.to).name}`, more: [`${carNames(c.cars)}, ${many(c.people, 'person', 'people')}, ${c.bags ? many(c.bags, 'bag') : 'no bags'}${c.seats ? `, ${many(c.seats, 'child seat')}` : ''}${c.flight ? `, flight ${c.flight}` : ''}`, ...(c.back ? [`Return on ${day(c.back.day)}, ${c.back.time}`] : [])], note: 'Free changes until [24] hours before' });
const DAY = (x) => { const t = T(x.id); return { kind: 'day', on: x.day, when: `${day(x.day)}, ${x.time}`, what: t.name, more: [`${t.hours >= 24 ? many(t.hours / 24, 'day') : many(t.hours, 'hour')}, ${people(x)}, ${x.own ? 'private group' : 'small group'}`, t.pick ? `Hotel pick-up in ${CITIES[t.city].name}` : `Meet: ${t.meet[0]}`], note: t.free && plus(x.day, -t.free) >= TODAY ? `Free cancellation until ${day(plus(x.day, -t.free), { day: 'numeric', month: 'long' })}` : 'Too late to cancel for free' }; };
// In the order they happen. The stay comes after the car that takes you there
const parts = () => {
  const all = sum(trip).parts, cost = (kind, i) => all.filter((p) => p.kind === kind)[i].total, s = trip.stay, first = s && trip.cars.filter((c) => c.day === you.in && place(c.to).node === s.h.city).map((c) => c.time).sort().at(-1);
  return [...(s ? [{ ...STAY(), key: 'stay', eur: cost('stay', 0), at: `${you.in}${first ?? '00:00'}b` }] : []), ...trip.cars.map((c, i) => ({ ...CAR(c), key: `cars.${i}`, eur: cost('car', i), at: `${c.day}${c.time}a` })), ...trip.days.map((x, i) => ({ ...DAY(x), key: `days.${i}`, eur: cost('day', i), at: `${x.day}${x.time}c` }))].sort((a, b) => (a.at < b.at ? -1 : 1));
};
const changeLink = (key) => { const [k, i] = key.split('.'), all = packed(trip); if (k === 'stay') return link('hotel.html', { id: trip.stay.h.id, r: writeTrip(trip).r, also: `${packed({ ...trip, stay: null })}${trip.stay.breakfast ? '&breakfast=1' : ''}` }); if (k === 'cars') { const c = trip.cars[i]; return link('transfers.html', { from: c.from, to: c.to, day: c.day, time: c.time, ret: c.back ? 1 : '', bday: c.back?.day, btime: c.back?.time, flight: c.flight, people: c.people, bags: c.bags, seats: c.seats || '', car: c.cars.join('-'), also: all, edit: i }); } const x = trip.days[i]; return link('excursion.html', { id: x.id, day: x.day, time: x.time, a: x.adults, k: x.kids || '', own: x.own ? 1 : '', also: all, edit: i }); };
// Things that do not go together, as [words, what the button says, how to mend it]
const hoursOf = (x) => { const from = Date.parse(`${x.day}T${x.time}Z`); return [from, from + T(x.id).hours * 36e5]; }, meet = (x, y) => { const [a, b] = hoursOf(x), [c, d] = hoursOf(y); return a < d && c < b; };
// An airport car on the same day: you cannot be out before you land, or after the car home has left
const byCar = (x) => { const [a, b] = hoursOf(x), at = (d, time) => Date.parse(`${d}T${time}Z`); for (const c of trip.cars) {
  const air = place(c.from).kind === 'air', off = place(c.to).kind === 'air' ? c : air && c.back; if (air && c.day === x.day && a < at(c.day, c.time) + road(c.from, c.to).min * 6e4) return `You land at ${c.time} that day, so you would miss the start.`;
  if (off && a < at(off.day, off.time) + 432e5 && b > at(off.day, off.time)) return `Your car to the airport leaves at ${off.time} on ${day(off.day)}, before this ends.`; } return ''; };
const moved = (x, d) => ({ ...x, day: d, time: startNear(T(x.id), d, x.time) });
// The first day from `d` that it runs with nothing in the way
const roomFor = (me, d) => { for (let n = 0; n < 40; n++, d = plus(d, 1)) { const y = moved(me, d); if (d !== me.day && d >= SOON && !shutOn(T(me.id), d) && !byCar(y) && !trip.days.some((z) => z !== me && meet(y, z))) return d; } return ''; };
const clash = (key) => { const [k, i] = key.split('.'), s = trip.stay, me = k === 'days' && trip.days[i], other = me && trip.days.find((y, j) => j < i && meet(me, y)), good = (d) => d && (!s || d <= you.out);
  const move = (from) => { const d = [from, you.in].map((x) => roomFor(me, x)).find(good); return [d && `Move it to ${date(d)}`, () => { Object.assign(me, moved(me, d)); }]; };
  if (other) return [`This is at the same time as ${T(other.id).name}.`, ...move(plus(me.day, 1))];
  if (me && byCar(me)) return [byCar(me), ...move(plus(me.day, 1))];
  if (!s || k === 'stay') return null;
  if (k === 'cars') { const c = trip.cars[i]; if (place(c.from).kind === 'air' && place(c.to).node === s.h.city && c.day !== you.in) return [`Your stay starts on ${day(you.in)}, but this car comes on ${day(c.day)}.`, `Move the car to ${date(you.in)}`, () => { c.day = you.in; if (c.back && c.back.day <= c.day) c.back.day = you.out; }]; return null; }
  return me.day >= you.in && me.day <= you.out ? null : [`This is outside your stay, ${span()}.`, ...move(you.in)]; };

main.innerHTML = '<div id="trip"></div><div id="end" hidden></div>'; const page = $('#trip'), end = $('#end'), any = () => trip.stay || trip.cars.length || trip.days.length;
const field = (id, label, attrs, wide) => `<label${wide ? ' class="wide"' : ''}>${label}<input class="in" id="${id}" name="${id}" ${attrs}></label>`;
page.innerHTML = `<h1>Your trip</h1><p class="lead" id="top"></p><p class="said-so" role="status" tabindex="-1"></p><div class="body"><div><section id="parts" aria-label="Your trip, item by item"></section><section id="offers"></section>
  <form novalidate><section><h2>Your details</h2><p class="lead">This form is only for show. Nothing you type leaves this page.</p><div class="who-row"><div class="grid">${field('name', 'Full name', 'autocomplete="name" maxlength="60" required', 1)}${field('email', 'Email', 'type="email" autocomplete="email" inputmode="email" maxlength="90" required')}${field('phone', 'Phone with country code', 'type="tel" autocomplete="tel" inputmode="tel" placeholder="+44" maxlength="24" required')}<label class="wide">Anything we should know? <span>Optional</span><textarea class="in" name="note" maxlength="600"></textarea></label></div>
  <figure class="sign"><div>${star()}<b></b></div><figcaption>The driver holds this up at arrivals</figcaption></figure></div></section>
  <section><h2>Check and book</h2><p class="lead" id="terms"></p><p class="err all" role="alert"></p><p class="duo"><button class="go">Book for <span class="now"></span></button></p><p class="tip">This is a design mockup: no booking is made and no money moves.</p></section></form></div>
  <aside class="hold" aria-label="The price"></aside></div>`;
const form = $('form', page);

/* --- the list --- */
const pic = (p) => { if (p.kind === 'car') return `<div class="p-road" data-road="${p.key.split('.')[1]}"></div>`; return photo(p.kind === 'stay' ? trip.stay.h.photos[0] : T(trip.days[p.key.split('.')[1]].id).photos[0], '9rem'); };
function list() {
  const all = parts(), s = trip.stay; let last = '';
  swap($('#parts'), all.map((p) => { const bad = clash(p.key), same = p.on === last; last = p.on; return `<article class="part" data-key="${p.key}"><div class="p-date${same ? ' same' : ''}">${same ? '' : `<b>${+p.on.slice(8)}</b><span>${day(p.on, { month: 'short' })}</span><small>${day(p.on, { weekday: 'short' })}</small>`}</div><div class="p-card">${pic(p)}<div class="p-main"><p class="p-when">${p.when}</p><h2>${p.what}</h2>${p.more.map((x) => `<p>${x}</p>`).join('')}<p class="p-note">${p.note}</p>${p.kind === 'stay' && !s.h.breakfast ? `<label class="tick"><input type="checkbox" name="breakfast"${s.breakfast ? ' checked' : ''}><span>Breakfast every morning, ${eur(BREAKFAST * guests() * stay())}</span></label>` : ''}${bad ? `<p class="clash">${bad[0]}${bad[1] ? ` <button type="button" class="under" data-mend="${p.key}">${bad[1]}</button>` : ''}</p>` : ''}</div><div class="p-side">${eur(p.eur, p.key)}<span><a class="under" href="${changeLink(p.key)}" aria-label="Change: ${p.what}">Change</a><button type="button" class="under" data-away="${p.key}" aria-label="Remove: ${p.what}">Remove</button></span></div></div></article>`; }).join(''));
  $$('[data-road]').forEach((el) => { const c = trip.cars[el.dataset.road]; roadMap(el, { small: true })(c.from, c.to); });
}

/* --- what is missing --- */
const first = () => [...trip.cars.map((c) => c.day), ...trip.days.map((x) => x.day)].sort()[0];
const town = () => trip.stay?.h.city ?? (trip.days[0] ? T(trip.days[0].id).city : CITIES[place(trip.cars[0].to).node] ? place(trip.cars[0].to).node : CITIES[place(trip.cars[0].from).node] ? place(trip.cars[0].from).node : '');
// Without a stay you arrive with the first car, or the day before the first excursion
const land = () => (trip.cars.length || plus(first(), -1) < TODAY ? first() : plus(first(), -1));
function airportCar(both) { const s = trip.stay, city = town(), air = airportFor(city), n = guests(), to = s?.h.id ?? city, d = s ? you.in : land(), back = both ? { day: s ? you.out : plus(trip.days.map((x) => x.day).sort().at(-1) ?? d, 1), time: '10:00' } : null; return { from: air.code, to, cars: fleet(n, n, road(air.code, to).km)[0].cars, day: d, time: landing, people: n, bags: n, seats: 0, flight: '', back }; }
// The first day it runs once you are there: never the day you land, and never the day a car takes you home
const home = () => trip.cars.find((c) => c.back)?.back.day, dayFor = (t) => { const start = trip.stay ? plus(you.in, 1) : trip.cars.length ? plus(first(), 1) : first(), d = nextRun(t, start < SOON ? SOON : start), n = guests(); return { id: t.id, day: d, time: startsOn(t, d)[0], adults: you.adults, kids: you.kids, own: n > t.most }; };
function offers() {
  const el = $('#offers'), s = trip.stay, city = town(), near = city === 'agafay' ? ['agafay', 'marrakech'] : [city], out = [];
  if (!trip.cars.length && city) { const one = airportCar(), two = airportCar(true), a = place(one.from), w = road(one.from, one.to); out.push(`<div class="offer"><span class="pics">${one.cars.map((c) => carBig(car(c), c)).join('')}</span><div><h3>A car from ${a.name}</h3><p>${day(one.day)}, ${w.km} km to ${place(one.to).name}. ${carNames(one.cars)} for ${many(one.people, 'person', 'people')}.</p><label class="land">You land at ${times('landing', landing)}</label></div><div class="o-do"><button type="button" class="btn" data-add-car="">One way ${eur(carBill(one).total)}</button><button type="button" class="btn" data-add-car="1">Return ${eur(carBill(two).total)}</button></div></div>`); }
  const days = !trip.days.length && TRIPS.filter((t) => near.includes(t.city) && t.hours < 24).map((t) => [t, dayFor(t)]).filter(([, x]) => (home() ? x.day < home() : !s || x.day <= you.out)).sort((a, b) => b[0].score - a[0].score).slice(0, 3);
  if (days?.length) out.push(`<h3 class="o-head">A day out from ${CITIES[city].name}</h3><div class="minis">${days.map(([t, x]) => `<div class="o-day">${photo(t.photos[0], '16rem')}<h4><a href="${link('excursion.html', { id: t.id, day: x.day, also: packed(trip) })}">${t.name}</a></h4><p>${day(x.day)}, ${x.time}</p><button type="button" class="btn" data-add-day="${t.id}">Add for ${eur(tripBill(t, x).total)}</button></div>`).join('')}</div>`);
  if (!s && city) { const f = land(), end = home(); if (end && nights(f, end) <= 30 && end > f) { you.in = f; you.out = end; } else if (f < you.in || f >= you.out) { you.in = f; you.out = plus(f, 3); } you.also = packed(trip); const stays = find(want({ city })).slice(0, 3); if (stays.length) out.push(`<h3 class="o-head">A place to stay in ${CITIES[city].name}, ${span()}</h3><div class="minis">${stays.map(tile).join('')}</div>`); you.also = ''; }
  el.hidden = !out.length; swap(el, out.length ? `<h2>${s && !trip.cars.length ? 'How will you get there?' : 'Anything missing?'}</h2>${out.join('')}` : '');
}

/* --- the price at the side, and the address --- */
function side() {
  const x = sum(trip), name = { stay: () => trip.stay.h.name, car: () => 'Car', day: () => '' }; let c = 0, d = 0;
  swap($('.hold', page), `<h2>The price</h2>${x.parts.map((p) => { const i = p.kind === 'car' ? c++ : p.kind === 'day' ? d++ : 0, title = p.kind === 'stay' ? name.stay() : p.kind === 'car' ? `Car to ${place(trip.cars[i].to).name}` : T(trip.days[i].id).name; return `<div class="bill"><b>${title}</b>${p.lines.map((l, n) => `<div><span>${l.what}</span>${eur(l.eur, `${p.kind}${i}${n}`)}</div>`).join('')}</div>`; }).join('')}<div class="bill"><div class="sum"><span>Total</span>${eur(x.total, 'total')}</div></div>${you.cur === 'MAD' ? '<p class="tip">Dirhams at one fixed sample rate.</p>' : ''}<p class="tip">You pay nothing now.</p>`);
  swap($('.now', page), eur(x.total, 'total'));
}
function all() {
  const p = any() ? parts() : []; $('.body', page).hidden = !p.length; $('.said-so button')?.remove();
  if (!p.length) { $('#top').innerHTML = 'Nothing here yet. Start with any of these and add the rest later.'; if (!$('.start', page)) $('.body', page).insertAdjacentHTML('beforebegin', `<div class="start">${[['hotels.html', 'azulan-1', 'A place to stay'], ['transfers.html', 'road', 'A car and a driver'], ['excursions.html', 'x-camels-4', 'A day out']].map(([to, n, t]) => `<a href="${link(to)}">${photo(n, '(max-width:860px) 100vw, 26rem')}<b>${t}</b></a>`).join('')}</div>`); }
  else { $('.start', page)?.remove(); $('#top').textContent = p.length === 1 ? 'One item so far. You can still change everything.' : `${many(p.length, 'item')}, in date order. You can still change everything.`; list(); offers(); side();
    $('.sign', page).hidden = !trip.cars.some((c) => place(c.from).kind === 'air'); $('#terms').textContent = `${trip.stay?.picks.some((x) => x.rate === 'fixed') ? 'One of your rooms has a fixed rate, so there is no refund for it. ' : ''}Payment: [payment terms].`; }
  keep({ ...writeTrip(trip), done: end.hidden ? '' : 1 });
  for (const a of $$('.bar a[href*=".html"], .foot a[href*=".html"]')) a.href = link(a.getAttribute('href').split('?')[0], p.length && !/book\.html/.test(a.href) ? { also: packed(trip) } : {});
}
const say = (text, back) => { const el = $('.said-so', page); undo = back ?? null; el.textContent = text; if (back) { el.insertAdjacentHTML('beforeend', ' <button type="button" class="under">Undo</button>'); } };
const copy = () => ({ stay: trip.stay && { ...trip.stay }, cars: trip.cars.map((c) => ({ ...c, back: c.back && { ...c.back } })), days: trip.days.map((x) => ({ ...x })) });
const change = (text, fn) => { const was = copy(); fn(); all(); say(text, was); $('.said-so', page).scrollIntoView({ block: 'nearest' }); $('.said-so button', page).focus({ preventScroll: true }); };
page.addEventListener('click', ({ target }) => {
  const q = (a) => target.closest(`[data-${a}]`), away = q('away'), mend = q('mend'), c = q('add-car'), d = q('add-day');
  if (away) { const [k, i] = away.dataset.away.split('.'), name = parts().find((p) => p.key === away.dataset.away).what; change(`${name} is removed from your trip.`, () => { if (k === 'stay') trip.stay = null; else trip[k].splice(i, 1); }); }
  if (mend) change('Moved.', clash(mend.dataset.mend)[2]);
  if (c) change('The car is added to your trip. Use Change to give us your flight number.', () => trip.cars.push(airportCar(!!c.dataset.addCar)));
  if (d) change(`${T(d.dataset.addDay).name} is added to your trip.`, () => trip.days.push(dayFor(T(d.dataset.addDay))));
  if (target.closest('.said-so button') && undo) { Object.assign(trip, undo); all(); say('Undone. Your trip is as it was.'); $('.said-so', page).focus(); }
});
page.addEventListener('change', ({ target: t }) => { if (t.name === 'breakfast') { trip.stay.breakfast = t.checked; all(); $('[name=breakfast]', page).focus({ preventScroll: true }); } if (t.name === 'landing') { landing = t.value; offers(); $('[name=landing]', page).focus({ preventScroll: true }); } });

/* --- the form --- */
const BAD = { name: (v) => v.trim().length < 2 && 'Write your first and last name.', email: (v) => !/^\S+@\S+\.\S{2,}$/.test(v.trim()) && 'Write an email address like name@example.com.', phone: (v) => !/^\s*(\+|00)/.test(v) ? 'Start with the country code, like +44 7700 900123.' : (v.replace(/\D/g, '').length < 8 || /[^\d\s()+./-]/.test(v)) && 'This number looks too short or has letters in it.' };
const check = (i) => {
  const bad = BAD[i.name](i.value); let e = $('.err', i.parentElement); i.setAttribute('aria-invalid', !!bad); if (!bad) { e?.remove(); return true; }
  if (!e) { e = document.createElement('span'); e.className = 'err'; e.id = `${i.id}-err`; i.after(e); i.setAttribute('aria-describedby', e.id); } e.textContent = bad; return false;
};
const sign = () => { const n = form.elements.name.value.trim(), b = $('.sign b'); b.textContent = n || 'Your name'; b.classList.toggle('yet', !n); b.style.fontSize = `${Math.max(1, Math.min(2.1, 26 / Math.max(8, n.length)))}rem`; };
form.addEventListener('focusout', ({ target: t }) => { if (BAD[t.name] && t.value) check(t); });
form.addEventListener('input', ({ target: t }) => { if (t.name === 'name') sign(); if (BAD[t.name] && t.getAttribute('aria-invalid') === 'true') check(t); if (!$$('[aria-invalid=true]', form).length) $('.err.all').textContent = ''; });
form.addEventListener('submit', (e) => {
  e.preventDefault(); const bad = Object.keys(BAD).map((k) => form.elements[k]).filter((i) => !check(i)), NAME = { name: 'your name', email: 'your email', phone: 'your phone number' };
  $('.err.all').textContent = bad.length ? `Please look at ${bad.map((i) => NAME[i.name]).join(', ').replace(/, ([^,]*)$/, ' and $1')} again.` : ''; if (bad.length) { bad[0].focus(); return; }
  history.pushState(null, '', link('book.html', { ...writeTrip(trip), done: 1 })); finish(); scrollTo({ top: 0, behavior: 'instant' }); $('h1', end).focus({ preventScroll: true });
});

/* --- the end --- */
function finish() {
  const name = form.elements.name.value.trim(), rows = parts(), total = sum(trip).total, note = form.elements.note.value.trim();
  const text = [`Hello Atlas Horizon${name ? `, this is ${name}` : ''}. I would like to ask about this trip:`, '', ...rows.map((p) => `${p.when}: ${p.what}. ${p.more.join('. ')}. ${money(p.eur, you.cur)}`), '', `Total: ${money(total, you.cur)}`, ...(note ? ['', note] : []), '', '(Example from a design mockup)'].join('\n');
  page.hidden = true; end.hidden = false; document.title = 'End of the mockup. Atlas Horizon';
  end.innerHTML = `<div class="done">${mark(1)}<h1 tabindex="-1"></h1><p class="lead">This is a mockup, so nothing was sent and nothing is booked. On the real site a person would now check the rooms and the driver and write back to you.</p><div class="end-cols"><ol class="hold sum-list">${rows.map((p) => `<li><small>${p.when}</small><b>${p.what}</b>${p.more.map((x) => `<span>${x}</span>`).join('')}${eur(p.eur)}</li>`).join('')}<li class="sum"><b>Total</b>${eur(total)}</li></ol>
    <div class="note"><h2>Send it on WhatsApp</h2><p></p><a class="go" target="_blank" rel="noopener">Send on WhatsApp</a><small>It opens WhatsApp with these words filled in. You can change them, and you press send yourself.</small></div></div><p><button type="button" class="btn" data-again>Change something</button><a class="btn" href="index.html">Home</a></p></div>`;
  $('h1', end).textContent = name ? `That is your whole trip, ${name.split(/\s+/)[0]}` : 'That is your whole trip'; $('.note p', end).textContent = text; $('.note .go', end).href = wa(text);
}
const back = () => { end.hidden = true; page.hidden = false; document.title = 'Your trip. Atlas Horizon'; all(); };
end.addEventListener('click', ({ target }) => { if (target.closest('[data-again]')) { history.replaceState(null, '', link('book.html', writeTrip(trip))); back(); scrollTo({ top: 0, behavior: 'instant' }); $('h1', page).setAttribute('tabindex', '-1'); $('h1', page).focus({ preventScroll: true }); } });
addEventListener('popstate', () => { if (new URLSearchParams(location.search).get('done') === '1' && any()) finish(); else back(); });
onCurrency(() => { all(); if (!end.hidden) finish(); });
document.title = 'Your trip. Atlas Horizon'; sign(); if (asked('done') === '1' && any()) finish(); all();
if (lost) say(`${lost === 1 ? 'One item' : `${lost} items`} in this link can no longer be booked, so ${lost === 1 ? 'it is' : 'they are'} not in the list.`);
