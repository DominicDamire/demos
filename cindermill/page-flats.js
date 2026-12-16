import { $, $$, picker, panel, KEY, asked, remember, FLATS, flat, LIT, cap } from './ui.js';
import { match, count, pounds } from './data.js';
const form = $('#filters'), rows = $('#rows'), sort = $('#sort');
$('#free').textContent = count('free'); $('#key').innerHTML = KEY;
for (const n of ['floor', 'beds', 'max', 'side']) if ([...form[n].options].some((o) => o.value === asked.get(n))) form[n].value = asked.get(n);
form.free.checked = asked.has('free');
const b = picker($('#building'), { chosen: asked.get('flat') || LIT, onChoose: (f) => { panel($('#panel'), f); remember({ flat: f.id }); mark(f.id); } });
function mark(id) { $$('button', rows).forEach((r) => r.setAttribute('aria-pressed', r.dataset.id === id)); }
const ORDER = { price: (x, y) => x.price - y.price, floor: (x, y) => y.floor - x.floor || x.price - y.price, size: (x, y) => y.type.m2 - x.type.m2 || x.price - y.price };
function list() {
  const w = { floor: form.floor.value, beds: form.beds.value, max: form.max.value, side: form.side.value, free: form.free.checked }, hits = FLATS.filter((f) => match(f, w)).sort(ORDER[sort.value]);
  b.show((f) => match(f, w)); remember({ floor: w.floor, beds: w.beds, max: w.max, side: w.side, free: w.free && 1 });
  const free = hits.filter((f) => f.status === 'free').length;
  $('#found').textContent = hits.length ? `${hits.length} ${hits.length === 1 ? 'flat' : 'flats'}, ${free} free` : w.beds === '0' && w.side === 'creek' ? 'None. All studios are on the street side.' : w.beds === '1' && w.side === 'street' ? 'None. All one-bedroom flats are on the creek side.' : 'No flat fits all of that. Try a higher price or another floor.';
  rows.innerHTML = hits.map((f) => `<li><button type="button" data-id="${f.id}" class="${f.status === 'free' ? '' : 'gone'}"><b>${f.id}</b><span>${f.type.said}</span><small>${f.type.m2} m², ${f.side}</small><small class="state">${cap(f.status)}</small><span class="sum">${pounds(f.price)}</span></button></li>`).join('');
  // What is chosen is always one of those still standing in the list
  if (hits.length && !hits.includes(b.now)) b.choose((hits.find((f) => f.status === 'free') || hits[0]).id); else mark(b.now.id);
}
rows.addEventListener('click', (e) => { const r = e.target.closest('button'); if (r) b.choose(r.dataset.id); });
$('#panel').addEventListener('click', (e) => { const go = e.target.closest('[data-go]'); if (!go) return; if (!match(flat(go.dataset.go), { floor: form.floor.value, max: form.max.value })) { form.reset(); list(); } b.choose(go.dataset.go); $('#panel a.go').focus({ preventScroll: true }); });
form.addEventListener('input', list); form.addEventListener('reset', () => setTimeout(list)); form.addEventListener('submit', (e) => e.preventDefault()); sort.addEventListener('input', list);
list();
