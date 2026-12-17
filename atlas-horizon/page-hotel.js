// One stay. What you pick in the table is in the address as r=room.rate.number
import { $, $$, you, guests, stay, link, keep, asked, searchBar, photo, score, klass, icon, eur, swap, many, party, far, until, tile, stepper, setStep, readPicks, onCurrency, nearBy, calm } from './ui.js';
import { CITIES, TYPES, HOTELS, CATS, BREAKFAST, best, bill, rates, roomPrice, day } from './data.js';
import { town, settle } from './map.js';
import { ALT } from './alts.js';

const h = HOTELS.find((x) => x.id === asked('id')) ?? HOTELS[0], c = CITIES[h.city], key = (room, rate) => `${room}.${rate}`;
const picks = new Map(readPicks(h, asked('r')).map((p) => [key(p.room, p.rate), p.n])); let own = picks.size > 0;      // own: the visitor chose the rooms, so we stop suggesting
const chosen = () => [...picks].filter(([, n]) => n).map(([k, n]) => { const [room, rate] = k.split('.'); return { room, rate, n }; }), said = () => chosen().map((p) => `${p.room}.${p.rate}.${p.n}`).join();
const suggest = () => { if (own) return; picks.clear(); for (const [room, n] of Object.entries(best(h, guests(), you.rooms)?.picks ?? {})) picks.set(key(room, rates(h)[0].id), n); };

document.title = `${h.name}, ${c.name}. Atlas Horizon`;
$('#main').innerHTML = `<a class="back under" id="back">${icon('left')}All stays in ${you.city ? CITIES[you.city].name : 'Morocco'}</a>
<header class="s-head"><div><h1>${h.name}</h1><p>${klass(h.stars)}${TYPES[h.type][0]} in ${c.name}. ${h.area}, ${far(h.km)} from ${c.centre}</p></div>${score(h)}</header>
<div class="gal">${h.photos.map((p, i) => `<button type="button" data-photo="${i}" aria-label="Open photo ${i + 1} of ${h.photos.length}: ${ALT[p]}">${photo(p, i ? '(max-width:860px) 90vw, 20rem' : '(max-width:860px) 90vw, 40rem', '', i < 1)}</button>`).join('')}</div>
<div class="body"><div>
  <section><h2>${h.line}</h2><p class="say">${h.text}</p></section>
  <section id="rooms"><h2>Rooms and prices</h2><div class="flat rooms-ask"><div class="box"></div></div><div id="table"></div></section>
  <section><h2>What is included</h2><div class="has">${Object.entries(h.has).map(([t, list]) => `<div><h3>${{ Food: 'Food and drink', Water: 'Water', Rooms: 'In the room', Help: 'Help' }[t]}</h3><ul>${list.map((x) => `<li>${icon('yes')}${x}</li>`).join('')}</ul></div>`).join('')}</div></section>
  <section><h2>What guests say</h2><div class="rate">${score(h, 'big')}<div class="cats">${Object.entries(h.cats).map(([k, v]) => `<div><span>${CATS[k]}</span><i style="--v:${v}"></i><b>${v.toFixed(1)}</b></div>`).join('')}</div></div><div class="said">${h.said.map(([who, where, t]) => `<blockquote><p>${t}</p><footer>${who}, ${where}. Example review</footer></blockquote>`).join('')}</div></section>
  <section><h2>Where it is</h2><div id="where">${town(h.city, [{ id: h.id, at: h.at, on: true, html: h.name, say: h.name, still: true }], `${h.name} on a map of ${c.name}`)}</div><ul class="dist"><li><span>${c.centre}</span><span>${far(h.km)}</span></li>${c.marks.map(([n, x, y]) => `<li><span>${n}</span><span>${far(Math.max(.1, Math.round(Math.hypot(x - h.at[0], y - h.at[1]) * 10) / 10))}</span></li>`).join('')}</ul></section>
  <section><h2>House rules</h2><dl class="rules">${[['Arrival', h.rules.in], ['Departure', h.rules.out], ['Cancelling', h.free ? `Free until ${many(h.free, 'day')} before you arrive, unless you choose the cheaper fixed rate` : 'No refund at any time'], ['Children', h.rules.kids], ['Pets', h.rules.pets], ['Smoking', h.rules.smoke], ['Paying', '[payment terms]']].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>
</div><aside class="hold" aria-label="Your choice"></aside></div>
<section class="also"><h2>Similar stays</h2><div class="three"></div></section>
<dialog class="view" aria-label="Photos of ${h.name}"><figure><img alt=""><figcaption></figcaption></figure><button type="button" class="round" data-v="-1" aria-label="Previous photo">${icon('left')}</button><button type="button" class="round" data-v="1" aria-label="Next photo">${icon('right')}</button><button type="button" class="round" data-v="0" aria-label="Close photos">${icon('no')}</button></dialog>`;

const left = (r, rate) => r.left - rates(h).filter((x) => x.id !== rate).reduce((s, x) => s + (picks.get(key(r.id, x.id)) ?? 0), 0);
const row = (r, x, i) => {
  const n = picks.get(key(r.id, x.id)) ?? 0, on = n ? ' picked' : '', flex = x.id === 'flex';
  return `<tr>${i ? '' : `<th scope="rowgroup" class="r-name" rowspan="${rates(h).length}"><h3>${r.name}</h3><span class="beds" role="img" aria-label="For ${many(r.sleeps, 'person', 'people')}">${icon('who').repeat(r.sleeps)}</span><small>${r.beds}, ${r.size} m²</small>${r.left < 3 ? `<p class="few">Only ${r.left} left</p>` : ''}</th>`}
    <td class="r-get${on}"><ul class="gets">${h.breakfast ? `<li>${icon('yes')}Breakfast included</li>` : `<li class="no">Breakfast ${eur(BREAKFAST)} each, if you want it</li>`}${flex ? (until(h) ? `<li>${icon('yes')}${until(h)}</li>` : '<li class="no">Too late to cancel for free</li>') : `<li class="no">${h.free ? '10% less, no refund if you cancel' : 'No refund if you cancel'}</li>`}</ul></td>
    <td class="r-cost${on}">${eur(roomPrice(h, r, x.id) * stay(), key(r.id, x.id))}<small>${eur(roomPrice(h, r, x.id))} a night</small></td><td class="r-many${on}">${stepper(key(r.id, x.id), n, 0, left(r, x.id), `${r.name}, ${flex ? 'free cancellation' : 'no refund'}`)}</td></tr>`;
};
const table = () => swap($('#table'), `<table class="rooms"><thead><tr><th scope="col">Room</th><th scope="col">What you get</th><th scope="col">${many(stay(), 'night')}</th><th scope="col">How many</th></tr></thead>${h.rooms.map((r) => `<tbody>${rates(h).map((x, i) => row(r, x, i)).join('')}</tbody>`).join('')}</table>`);
function hold() {
  const was = $('.hold .bill')?.offsetHeight, had = new Set($$('.hold [data-line]').map((x) => x.dataset.line));
  const list = chosen(), b = bill(h, { picks: list, stay: stay(), guests: guests() }), rooms = list.reduce((s, p) => s + p.n, 0), beds = list.reduce((s, p) => s + p.n * h.rooms.find((r) => r.id === p.room).sleeps, 0), short = guests() - beds;
  const tip = !rooms ? 'Choose a room in the table first.' : short > 0 ? `Space for ${many(beds, 'person', 'people')}. ${short} of you still ${short === 1 ? 'needs' : 'need'} a bed.` : 'You pay nothing now.';
  swap($('.hold'), `<p class="cost">${eur(b.total, 'total')}<small>${many(stay(), 'night')}, ${party()}</small></p><div class="when"><div><small>Arrive</small><b>${day(you.in)}</b><small>${h.rules.in.toLowerCase()}</small></div><div><small>Leave</small><b>${day(you.out)}</b><small>${h.rules.out.toLowerCase()}</small></div></div><div class="bill">${b.lines.map((l, i) => { const k = key(list[i].room, list[i].rate); return `<div${had.has(k) ? '' : ' class="new"'} data-line="${k}"><span>${l.what}<small>${list[i].rate === 'flex' && until(h) ? until(h) : 'No refund if you cancel'}</small></span>${eur(l.eur, k)}</div>`; }).join('')}</div>${rooms && short <= 0 ? `<a class="go" href="${link('book.html', { id: h.id, r: said() })}">Book ${many(rooms, 'room')}</a>` : `<a class="go off" href="#rooms">${rooms ? 'Add a room' : 'Choose a room'}</a>`}<p class="tip${short > 0 && rooms ? ' warn' : ''}" role="status">${tip}</p>`);
  // The list grows or closes to its new height, and the whole price answers the choice
  const now = $('.hold .bill').offsetHeight; if (was === undefined || calm.matches) return;
  if (was !== now) $('.hold .bill').animate([{ height: `${was}px` }, { height: `${now}px` }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)' });
}
function all() { suggest(); table(); hold(); $('.three').innerHTML = nearBy(h).map(tile).join(''); $('#back').href = link('hotels.html'); keep({ id: h.id, r: own ? said() : '' }); }
searchBar($('.rooms-ask .box'), { where: false, on: all });
$('#table').addEventListener('step', ({ detail: { id, n } }) => {
  own = true; picks.set(id, n); const [room] = id.split('.'), r = h.rooms.find((x) => x.id === room);
  // Only this room's cells change, so the button you pressed keeps the focus
  for (const x of rates(h)) { const s = $(`[data-step="${key(room, x.id)}"]`), now = picks.get(key(room, x.id)) ?? 0; s.dataset.max = left(r, x.id); setStep($('#table'), key(room, x.id), now); $$('td', s.closest('tr')).forEach((t) => t.classList.toggle('picked', !!now)); }
  hold(); keep({ id: h.id, r: said() });
});

/* --- photos, full size --- */
const view = $('.view'); let at = 0;
const show = (i) => { at = (i + h.photos.length) % h.photos.length; const p = h.photos[at], img = new Image(); img.src = `img/${p}.webp`; img.alt = ALT[p]; $('img', view).replaceWith(img); $('figcaption', view).textContent = `${ALT[p]}. ${at + 1} of ${h.photos.length}`; };
$('.gal').addEventListener('click', ({ target }) => { const b = target.closest('[data-photo]'); if (b) { show(+b.dataset.photo); view.showModal(); } });
view.addEventListener('click', ({ target }) => { const b = target.closest('[data-v]'); if (b) { if (+b.dataset.v) show(at + +b.dataset.v); else view.close(); } else if (target.tagName === 'FIGURE') view.close(); });
view.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) show(at + d); });
view.addEventListener('close', () => $(`[data-photo="${at}"]`).focus());

onCurrency(all); document.fonts.ready.then(() => settle($('#where'))); all();
