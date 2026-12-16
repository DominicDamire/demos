// Holding a place, one question at a time. Every step is an address of its own, so Back and refresh need no code here.
// Nothing leaves the page: there is no form to send and the page is not allowed to connect anywhere.
import { $, you, asked, link, keep, opts, FROMS, PEOPLE, pic, cap, count, lines, bus, yourSeats, NOTE } from './ui.js';
import { TRIPS, WORDS, MOST, OWN_ROOM, gbp, nights, plus, day, ownRooms, sums, leftOn, each } from './trips.js';

const STEPS = { trip: ['Trip', 'Which trip?'], date: ['Date', 'When?'], people: ['People', 'How many of you?'], rooms: ['Rooms', 'Who shares a room?'], summary: ['Summary', 'Is this right?'] };
const ORDER = Object.keys(STEPS);
let t = TRIPS.find((x) => x.id === asked('trip')), date = t && leftOn(t, asked('date')) ? asked('date') : '', own = Number(asked('own') || NaN);
const wished = you.people; if (date) you.people = Math.min(you.people, leftOn(t, date));
const may = (s) => s === 'trip' || (s === 'date' ? !!t : !!date);
const step = [asked('step', { ...STEPS, done: 1 }), 'people', 'date', 'trip'].find((s) => s && may(s));
const to = (s) => link('book.html', { trip: t?.id, date, own: Number.isNaN(own) ? '' : own, step: s });
const sum = () => sums(t, { ...you, own, date });

const room = (beds) => `<svg viewBox="0 0 ${beds > 1 ? 92 : 62} 72" aria-hidden="true"><path d="M1 46V1H${beds > 1 ? 91 : 61}V71H24"/>${Array.from({ length: beds }, (_, i) => `<g transform="translate(${18 + i * 32} 8)"><rect width="24" height="40" rx="3"/><rect class="pillow" x="4" y="4" width="16" height="9" rx="3"/></g>`).join('')}</svg>`;
const rooms = (alone) => { const pairs = (you.people - alone) / 2; return [pairs && count(pairs, 'room to share', 'rooms to share'), alone && count(alone, 'room of one’s own', 'rooms of one’s own')].filter(Boolean).join(', '); };

const ASK = {
  trip: () => `<fieldset class="rows"><legend class="sr">Trip</legend>${TRIPS.map((x) => `<label><input type="radio" name="trip" value="${x.id}" required${x === t ? ' checked' : ''}><b>${x.name}</b><span>${nights(x)} nights</span><span>${gbp(each(x, you.from))} each</span></label>`).join('')}</fieldset>`,
  date: () => `<fieldset class="rows"><legend class="sr">Date</legend>${t.dates.map((d) => { const left = leftOn(t, d); return `<label><input type="radio" name="date" value="${d}" required${d === date ? ' checked' : ''}${left ? '' : ' disabled'}><b>${day(d)}</b><span>back ${day(plus(d, nights(t)))}</span><span>${left ? count(left, 'place left', 'places left') : 'full'}</span></label>`; }).join('')}</fieldset>`,
  people: () => { const left = leftOn(t, date); return `<fieldset class="heads"><legend class="sr">People</legend>${PEOPLE.map(([n, w]) => `<label><input class="sr" type="radio" name="people" value="${n}"${n === you.people ? ' checked' : ''}${n > left ? ' disabled' : ''}><span>${w}</span></label>`).join('')}</fieldset>
    ${left < MOST ? `<p class="lead">${cap(count(left, 'place is', 'places are'))} left on ${day(date, { day: 'numeric', month: 'long' })}${wished > left ? `, so ${WORDS[wished]} will not fit` : ''}. <a class="under" href="${to('date')}">See the other dates</a></p>` : ''}
    <div class="bus"><div id="bus"></div><p id="seat-line"></p></div>
    <label class="wide">Flying from<select name="from">${opts(FROMS, you.from)}</select></label>`; },
  rooms: () => `<fieldset class="rooms"><legend class="sr">Rooms</legend>${ownRooms(you.people).map((n) => `<label><input type="radio" name="own" value="${n}"${n === sum().own ? ' checked' : ''}><span class="plan-of">${room(2).repeat((you.people - n) / 2)}${room(1).repeat(n)}</span><b>${cap(rooms(n))}</b><span>${n ? `+ ${gbp(n * OWN_ROOM)}` : 'in the price'}</span></label>`).join('')}</fieldset>
    <p class="lead">We never put strangers in one room.</p>`,
  summary: () => `<dl class="recap">${[['trip', 'Trip', t.name], ['date', 'Dates', `${day(date)} to ${day(plus(date, nights(t)))}`], ['people', 'People', `${cap(WORDS[you.people])}, flying from ${you.from}`], ['rooms', 'Rooms', cap(rooms(sum().own))]]
    .map(([s, k, v]) => `<div><dt>${k}</dt><dd>${v}</dd><dd><a class="under" href="${to(s)}" aria-label="Change: ${k}">Change</a></dd></div>`).join('')}</dl>`,
};

if (step === 'done') {
  document.title = 'The end of the concept. Ternhaven';
  $('#main').innerHTML = `<div class="done"><h1>Here a real booking would begin</h1>
    <p class="big">Nothing was sent and nothing was charged. Ternhaven is a concept, so no places are held on ${day(date)}.</p>
    <p class="big">In a real shop you would now pay ${gbp(sum().deposit)}, and we would ring you the same day.</p>
    <p><a class="go" href="${link('trips.html')}">Back to the trips</a> <a class="under" href="${to('summary')}">Back to the summary</a></p></div>`;
} else {
  const i = ORDER.indexOf(step), next = ORDER[i + 1] ?? 'done';
  document.title = `${STEPS[step][0]}. Hold a place with Ternhaven`;
  $('#main').innerHTML = `<nav aria-label="Steps"><ol class="steps"></ol></nav>
  <div class="book"><form><h1>${STEPS[step][1]}</h1>${ASK[step]()}
    <p class="turn"><button class="go">${next === 'done' ? `Hold ${count(you.people, 'place', 'places')}` : `Next: ${STEPS[next][0].toLowerCase()}`}</button>${i ? `<a class="under" id="back">Back</a>` : ''}</p>
    ${next === 'done' ? `<p class="lead">${NOTE}</p>` : ''}</form>
  <aside class="count" aria-label="Your trip so far"></aside></div>`;

  const draw = () => {
    $('.steps').innerHTML = ORDER.map((s) => `<li>${may(s) ? `<a href="${to(s)}"${s === step ? ' aria-current="step"' : ''}>${STEPS[s][0]}</a>` : `<span>${STEPS[s][0]}</span>`}</li>`).join('');
    if (i) $('#back').href = to(ORDER[i - 1]);
    $('.count').innerHTML = t ? `<div class="pic">${pic(t)}</div><h2>${t.short}</h2>${date ? `<p class="call">${day(date)} to ${day(plus(date, nights(t)))}</p><div class="lines" aria-live="polite">${lines(sum())}</div>` : `<p class="call">${t.text}</p>`}${next === 'done' ? '' : `<p class="call">${NOTE}</p>`}`
      : `<h2>Your trip</h2><p class="call">Choose one and the price shows up here.</p><p class="call">${NOTE}</p>`;
    if (step === 'people') { $('#bus').innerHTML = bus(you.people, t.group - leftOn(t, date)); $('#seat-line').innerHTML = `${yourSeats(you.people)} ${leftOn(t, date) < t.group ? `${cap(WORDS[t.group - leftOn(t, date)])} more ${t.group - leftOn(t, date) === 1 ? 'is' : 'are'} taken.` : ''}`; }
  };
  $('form').addEventListener('change', ({ target: e }) => {
    if (e.name === 'trip') { t = TRIPS.find((x) => x.id === e.value); date = ''; own = NaN; }
    if (e.name === 'date') { date = e.value; own = NaN; }
    if (e.name === 'people') { you.people = +e.value; own = NaN; }
    if (e.name === 'from') you.from = e.value;
    if (e.name === 'own') own = +e.value;
    keep({ trip: t?.id, date, own: Number.isNaN(own) ? '' : own, step }); draw();
  });
  $('form').addEventListener('submit', (e) => { e.preventDefault(); location.href = to(next); });
  draw();
}
