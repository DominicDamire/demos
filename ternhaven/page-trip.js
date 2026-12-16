// One page for every trip: trip.html?id=crete
import { $, $$, you, asked, link, keep, opts, FROMS, PEOPLE, pic, card, cap, and, count, lines, NOTE } from './ui.js';
import { TRIPS, WORDS, OWN_ROOM, gbp, nights, plus, day, month, ownRooms, sums, leftOn, fits } from './trips.js';
import { routeMap } from './maps.js';

const main = $('#main'), t = TRIPS.find((x) => x.id === asked('id'));
const like = (x) => x.types.filter((k) => t?.types.includes(k)).length;
const others = () => TRIPS.filter((x) => x !== t).sort((a, b) => like(b) - like(a)).slice(0, 3).map((x) => card(x)).join('');

if (!t) {
  document.title = 'We do not go there. Ternhaven';
  main.innerHTML = `<h1>We do not go there</h1><p class="lead">At least not yet. These three are a good place to start, and the <a class="under" href="${link('trips.html')}">other ${WORDS[TRIPS.length - 3]}</a> are one click away.</p><div class="cards">${others()}</div>`;
} else {
  document.title = `${t.name}. Ternhaven`;
  let date = [asked('date'), t.dates.find((d) => month(d).toLowerCase() === asked('month') && leftOn(t, d) >= you.people)].find((d) => t.dates.includes(d)) ?? '', own = Number(asked('own') || NaN);
  main.innerHTML = `
<p class="crumb"><a class="under" href="${link('trips.html')}">All trips</a></p>
<h1>${t.name}</h1>
<section class="top">
  <div class="pic">${pic(t)}</div>
  <div><p class="big">${t.text}</p>
    <dl><div><dt>${nights(t)} nights</dt><dd>${and(t.stays.map(([w, n]) => `${WORDS[n]} ${w}`))}</dd></div>
    <div><dt>${t.group} people</dt><dd>at most, with one guide</dd></div>
    <div><dt>${gbp(t.price)}</dt><dd>a person from Edinburgh, with flights, ${t.board}</dd></div></dl>
    <a class="go" href="#price">Dates and price</a></div>
</section>
<section class="open">
  <div class="plan"><h2>Day by day</h2>
    <ol>${t.days.map(([n, what, text, food]) => `<li><span class="n">Day ${n}</span><div><h3>${what}</h3><p>${text}</p></div><span class="food">${food}</span></li>`).join('')}</ol></div>
  <form class="count" id="price" aria-label="Work out the price">
    <h2>What it comes to</h2>
    <fieldset><legend>Leaving in 2027</legend>${t.dates.map((d) => `<label><input type="radio" name="date" value="${d}"><span>${day(d)}</span><span></span></label>`).join('')}</fieldset>
    <div class="pair"><label>People<select id="party">${opts(PEOPLE, you.people)}</select></label><label>Rooms of one’s own<select id="own"></select></label></div>
    <label class="wide">Flying from<select id="from">${opts(FROMS, you.from)}</select></label>
    <div class="lines" aria-live="polite"></div>
    <a class="go" id="hold"></a>
    <p class="call">${NOTE}</p>
  </form>
</section>
<section class="with-pic">
  <h2>Where you stay</h2>
  <div class="pic">${routeMap(t)}</div>
  <ul>${t.stays.map(([, n, where, text]) => `<li><h3>${where}</h3><p>${text}</p><span>${count(n, 'night', 'nights')}</span></li>`).join('')}</ul>
</section>
<section class="covers">
  <h2>What the price covers</h2>
  <div><h3>In the price</h3><ul><li>${t.extra}</li><li>Flights with one 20 kg bag</li><li>Rooms, with ${t.board}</li><li>The guide and the minibus, airport to airport</li><li>Entrance to everything on the plan</li></ul></div>
  <div><h3>Not in the price</h3><ul><li>Travel insurance</li><li>Other meals, drinks and tips</li><li>A room of your own, ${gbp(OWN_ROOM)}</li></ul></div>
</section>
<section class="others"><h2>Other trips</h2><div class="cards">${others()}</div></section>`;

  const draw = () => {
    if (leftOn(t, date) < you.people) date = fits(t, you.people)[0];     // always at least one date for six, see tools/check.mjs
    const s = sums(t, { ...you, own, date }); own = s.own;
    $$('[name=date]').forEach((i) => {
      const left = leftOn(t, i.value); i.checked = i.value === date; i.disabled = left < you.people;
      i.parentNode.lastElementChild.textContent = !left ? 'full' : left < you.people ? `only ${WORDS[left]} left` : count(left, 'place left', 'places left');
    });
    $('#own').innerHTML = opts(ownRooms(you.people).map((n) => [n, n ? WORDS[n] : 'none']), own);
    $('.lines').innerHTML = `<div><span>Back home</span><span>${day(plus(date, nights(t)))}</span></div>${lines(s)}`;
    $('#hold').textContent = `Hold ${count(you.people, 'place', 'places')}`;
    $('#hold').href = link('book.html', { trip: t.id, date, own, step: 'summary' });
    keep({ id: t.id, date, own });
    $('.others .cards').innerHTML = others();
  };
  document.addEventListener('change', ({ target: e }) => {
    if (e.id === 'from') you.from = e.value; else if (e.id === 'party') { you.people = +e.value; own = NaN; }
    else if (e.id === 'own') own = +e.value; else date = e.value;
    draw();
  });
  draw();
  if (location.hash) $(location.hash)?.scrollIntoView();
}
