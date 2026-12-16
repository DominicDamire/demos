import { flight } from './scene.js';
import { $, $$, you, asked, link, keep, opts, FROMS, PEOPLE, card, count, fitSelects, bus, yourSeats } from './ui.js';
import { TRIPS, FILTERS, find } from './trips.js';

flight($('.flight'));

/* --- the sentence, three trips that fit it, and the seats --- */
const PICKS = ['georgia', 'oman', 'andalusia', 'crete', 'cappadocia'];   // shown first when they fit: three places that look nothing alike
const rank = (t) => (PICKS.includes(t.id) ? PICKS.indexOf(t.id) : 9);
let month = asked('month', FILTERS.month);
$('#from').innerHTML = opts(FROMS, you.from); $('#party').innerHTML = opts(PEOPLE, you.people);
$('#month').innerHTML = opts([['', 'any month'], ...Object.entries(FILTERS.month)], month);

function draw() {
  const list = find({ month, ...you, sort: 'soonest' }).sort((a, b) => rank(a) - rank(b));
  $('#picks').innerHTML = list.slice(0, 3).map((t) => card(t, { month })).join('') || `<p class="big">No trip in ${FILTERS.month[month]} has that many places left.</p>`;
  $('#all').textContent = !list.length || list.length === TRIPS.length ? 'See all nine trips' : `See all ${count(list.length, 'trip', 'trips')} in ${FILTERS.month[month]}`;
  $('#all').href = link('trips.html', { month: list.length ? month : '' });
  $('#bus').innerHTML = bus(you.people); $('#seat-line').innerHTML = yourSeats(you.people);
  keep({ month }); fitSelects();
}
document.addEventListener('change', ({ target: e }) => {
  if (e.id === 'from') you.from = e.value; else if (e.id === 'party') you.people = +e.value; else month = e.value;
  draw();
});
document.fonts.ready.then(fitSelects); addEventListener('resize', fitSelects); draw();

/* --- the bar on top turns to paper once we are over the page --- */
const under = new Set(), io = new IntersectionObserver((xs) => {
  xs.forEach((x) => under[x.isIntersecting ? 'add' : 'delete'](x.target)); $('.nav').classList.toggle('paper', under.size > 0);
}, { rootMargin: '0px 0px -40%' });
$$('.page, .office').forEach((n) => io.observe(n));
