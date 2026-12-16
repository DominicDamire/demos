// The catalogue: every filter is in the address, so Back from a trip brings the same list
import { $, you, asked, keep, opts, FROMS, PEOPLE, card, cap, count, fitSelects } from './ui.js';
import { FILTERS, SORTS, TRIPS, find } from './trips.js';

const NAMES = { type: 'Kind of trip', month: 'Leaving in', length: 'How long', price: 'Price a person' };
const want = Object.fromEntries(Object.keys(FILTERS).map((k) => [k, asked(k, FILTERS[k])]));
let sort = asked('sort', SORTS) || 'soonest';

$('#filters').innerHTML = Object.entries(FILTERS).map(([k, list]) => `<fieldset><legend>${NAMES[k]}</legend>${[['', 'Any'], ...Object.entries(list)]
  .map(([v, label]) => `<label><input class="sr" type="radio" name="${k}" value="${v}"><span>${label}</span></label>`).join('')}</fieldset>`).join('');
$('#from').innerHTML = opts(FROMS, you.from); $('#party').innerHTML = opts(PEOPLE, you.people); $('#sort').innerHTML = opts(Object.entries(SORTS), sort);

function draw() {
  for (const k in want) $(`#filters [name=${k}][value="${want[k]}"]`).checked = true;
  const all = { ...want, ...you, sort }, list = find(all), on = Object.keys(want).filter((k) => want[k]);
  $('#count').textContent = list.length ? cap(count(list.length, 'trip', 'trips')) : 'No trips';
  $('#clear').hidden = !on.length;
  // Nothing found: say which single filter is in the way, and offer to drop it
  const ways = list.length ? [] : on.map((k) => [k, find({ ...all, [k]: '' }).length]).filter(([, n]) => n);
  $('#list').className = list.length ? 'cards' : 'none';
  $('#list').innerHTML = list.length ? list.map((t) => card(t, { month: want.month })).join('')
    : `<h2>Nothing fits all of that</h2><p>${ways.length ? 'Let one thing go and you have a choice again.' : 'Start again and change one thing at a time.'}</p>
      ${ways.map(([k, n]) => `<button type="button" data-drop="${k}">Without “${FILTERS[k][want[k]]}” <span>${count(n, 'trip', 'trips')}</span></button>`).join('')}
      <button type="button" data-drop="all">Show all ${count(TRIPS.length, 'trip', 'trips')}</button>`;
  keep({ ...want, sort: sort === 'soonest' ? '' : sort }); fitSelects();
}
document.addEventListener('change', ({ target: e }) => {
  if (e.name in want) want[e.name] = e.value;
  else if (e.id === 'from') you.from = e.value; else if (e.id === 'party') you.people = +e.value; else if (e.id === 'sort') sort = e.value;
  draw();
});
document.addEventListener('click', (e) => {
  const k = e.target.closest('[data-drop]')?.dataset.drop; if (!k) return;
  for (const f in want) if (k === 'all' || k === f) want[f] = '';
  draw(); $('#count').focus();
});
document.fonts.ready.then(fitSelects); addEventListener('resize', fitSelects); draw();
