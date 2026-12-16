import { $, $$, hours, costs, asked, remember, TYPES, FLATS, flat, cap } from './ui.js';
import { ORDER, photo, pounds } from './data.js';
import { plan, roomSize, metres, feet } from './draw.js';
let f = flat(asked.get('flat')); const t = TYPES[asked.get('type')] || f?.type || TYPES.lighter, mine = FLATS.filter((q) => q.type === t).reverse();
if (f?.type !== t) f = mine.find((q) => q.status === 'free');
document.title = `${t.name}, ${t.said.toLowerCase()}. Cindermill Wharf`;
$('#types').innerHTML = ['skiff', 'wherry', 'lighter', 'barge'].map((id) => `<a href="flat.html?type=${id}" ${id === t.id ? 'aria-current="page"' : ''}>${TYPES[id].name}</a>`).join('');
$('#name').textContent = `${t.name}: ${t.said.toLowerCase()}, ${t.m2} m²`; $('#what').textContent = t.what;
const list = $('#rooms'), light = (key) => { $$('.room', $('#plan')).forEach((r) => r.classList.toggle('on', r.dataset.room === key)); $$('li', list).forEach((r) => r.classList.toggle('on', !!key && r.dataset.room === key)); };
function draw(unit) {
  $('#plan').innerHTML = plan(t, { unit });
  const keys = [...new Set(t.rooms.map((r) => r[0]))];
  list.innerHTML = keys.map((k) => { const parts = t.rooms.filter((r) => r[0] === k), [a, b] = roomSize(t, parts[0]); return `<li data-room="${k}">${parts[0][1]}<span>${parts.length > 1 ? 'in two parts' : `${unit(a)} × ${unit(b)}`}</span></li>`; }).join('') + (t.balcony ? `<li>Balcony<span>${unit(t.balcony[2])} × ${unit(t.balcony[3])}</span></li>` : '') + `<li class="all">Whole flat, without balcony<span>${unit === feet ? Math.round(t.area * 10.7639) + ' sq ft' : t.area.toFixed(1) + ' m²'}</span></li>`;
  for (const r of $$('[data-room]', $('#plan'))) { r.addEventListener('pointerenter', () => light(r.dataset.room)); r.addEventListener('pointerleave', () => light()); }
}
list.addEventListener('pointerover', (e) => light(e.target.closest('li')?.dataset.room)); list.addEventListener('pointerleave', () => light());
draw(metres);
$$('.units button').forEach((b) => b.addEventListener('click', () => { $$('.units button').forEach((q) => q.setAttribute('aria-pressed', q === b)); draw(b.dataset.unit === 'ft' ? feet : metres); }));

$('#view').innerHTML = t.side === 'creek'
  ? `<div class="wrap view-head"><h2>The view, from early to late</h2><p class="note">This is one picture, taken at blue hour from the fifth floor. For the other three we only changed the light, so the tide stays low and the lamps stay on. From the first floor you see more wall and less sky.</p></div><div id="hours"></div>`
  : `<div class="wrap view-head"><h2>The street side looks at the old warehouses</h2><p class="note">You do not see the water from a ${t.name}. We have no picture from these windows yet. This one was taken from the creek wall, so you will look at the roofs from higher up.</p></div><figure class="pic"><img src="img/warehouses.webp" alt="Old brick warehouses on the creek, with hoist doors and slate roofs" width="1080" height="720" loading="lazy"></figure>`;
if ($('#hours')) hours($('#hours'));

const ROOMS = { skiff: ['living', 'kitchen', 'bathroom'], wherry: ['bedroom', 'kitchen', 'bathroom'], lighter: ['bedroom', 'bathroom', 'balcony'], barge: ['living', 'bedroom', 'kitchen'] };
$('#trio').innerHTML = `<h2>Pictures from flat 501, the one we show</h2>` + ROOMS[t.id].map((n) => `<figure class="pic"><img src="${photo(n).src}" alt="${photo(n).alt}" width="1080" height="720" loading="lazy"></figure>`).join('');

const setCost = costs($('#sum'), f);
$('#stack').innerHTML = mine.map((q) => `<li><button type="button" data-id="${q.id}" ${q.status === 'free' ? '' : 'disabled'}>${q.id}<small>${cap(q.status)}</small></button></li>`).join('');
function choose(id) { f = flat(id); $$('#stack button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === f.id)); $('#pick').textContent = `Flat ${f.id}, ${ORDER[f.floor]} floor: ${pounds(f.price)}${f.status === 'free' ? '' : `. It is ${f.status}`}`; $('#book').href = f.status === 'free' ? `viewing.html?flat=${f.id}` : 'viewing.html'; $('#inb').href = `flats.html?flat=${f.id}`; setCost(f.id); remember({ type: t.id, flat: f.id }); }
$('#stack').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choose(b.dataset.id); });
choose(f.id);
$('#sum').addEventListener('change', (e) => { if (e.target.name === 'flat') choose(e.target.value); });
if (location.hash) document.fonts.ready.then(() => $(location.hash)?.scrollIntoView());
