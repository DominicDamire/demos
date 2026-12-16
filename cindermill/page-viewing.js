import { $, $$, asked, flat, FLATS, LIT } from './ui.js';
import { pounds, iso, day, long, times } from './data.js';
const form = $('#booking'), today = new Date(), last = new Date(today.getFullYear(), today.getMonth() + 3, 0), pick = { day: '', at: '' };
let month = new Date(today.getFullYear(), today.getMonth(), 1);
form.flat.innerHTML = FLATS.filter((f) => f.status === 'free').reverse().map((f) => `<option value="${f.id}">${f.id}, ${f.type.said.toLowerCase()}, ${f.side} side, ${pounds(f.price)}</option>`).join('');
form.flat.value = flat(asked.get('flat'))?.status === 'free' ? asked.get('flat') : LIT;
const open = (s) => day(s) > today && day(s) <= last && times(s).some((t) => !t.gone);
// Start in the first month that still has a day left
const hasDay = (m) => { for (let d = new Date(m); d.getMonth() === m.getMonth(); d.setDate(d.getDate() + 1)) if (open(iso(d))) return true; return false; };
if (!hasDay(month)) month = new Date(month.getFullYear(), month.getMonth() + 1, 1);

function calendar(focus) {
  const y = month.getFullYear(), m = month.getMonth(), lead = (month.getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate(), cells = [...Array(lead).fill(0), ...Array.from({ length: n }, (_, i) => i + 1)]; while (cells.length % 7) cells.push(0);
  const name = month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  $('#cal').innerHTML = `<div class="cal-head"><button type="button" data-turn="-1" aria-label="Month before" ${m === today.getMonth() && y === today.getFullYear() ? 'disabled' : ''}>←</button><span aria-live="polite">${name}</span><button type="button" data-turn="1" aria-label="Month after" ${y === last.getFullYear() && m === last.getMonth() ? 'disabled' : ''}>→</button></div>
    <table class="cal"><caption class="sr">${name}. Viewings are from Thursday to Sunday.</caption><thead><tr>${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<th scope="col">${d}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: cells.length / 7 }, (_, r) => `<tr>${cells.slice(r * 7, r * 7 + 7).map((d) => { if (!d) return '<td></td>'; const s = iso(new Date(y, m, d)); return `<td><button type="button" data-day="${s}" aria-label="${long(s)}" aria-pressed="${s === pick.day}" ${open(s) ? '' : 'disabled'}>${d}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
  if (focus) ($(focus, $('#cal'))?.disabled ? $('[data-turn]:not(:disabled)', $('#cal')) : $(focus, $('#cal')))?.focus();
}
function slots() { $('#times').innerHTML = pick.day ? `<div class="slots">${times(pick.day).map((t) => `<button type="button" data-at="${t.at}" aria-pressed="${t.at === pick.at}" ${t.gone ? 'disabled aria-label="' + t.at + ', taken"' : ''}>${t.at}</button>`).join('')}</div>` : '<p class="note">Choose a day first.</p>'; }
function ticket() { const f = flat(form.flat.value); $('#ticket').innerHTML = [['Flat', `${f.id}, ${f.type.said.toLowerCase()}`], ['Day', pick.day ? long(pick.day) : 'Not chosen'], ['Time', pick.at || 'Not chosen'], ['People', form.people.value]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); }
$('#cal').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.turn) { month = new Date(month.getFullYear(), month.getMonth() + +b.dataset.turn, 1); calendar(`[data-turn="${b.dataset.turn}"]`); } else { pick.day = b.dataset.day; pick.at = ''; calendar(`[data-day="${pick.day}"]`); slots(); ticket(); $('#e-all').textContent = ''; } });
$('#cal').addEventListener('keydown', (e) => { const b = e.target.closest('[data-day]'), d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key]; if (!b || !d) return; e.preventDefault(); const all = $$('[data-day]:not(:disabled)', $('#cal')), want = day(b.dataset.day); want.setDate(want.getDate() + d); const list = d > 0 ? all : all.reverse(), next = list.find((q) => d > 0 ? q.dataset.day >= iso(want) : q.dataset.day <= iso(want)); next?.focus(); });
$('#times').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; pick.at = b.dataset.at; slots(); ticket(); $(`[data-at="${pick.at}"]`).focus(); $('#e-all').textContent = ''; });
form.addEventListener('input', (e) => { ticket(); if (e.target.getAttribute('aria-invalid')) check(e.target.name); });
const RULE = { name: (v) => v.trim().length > 1 ? '' : 'Please tell us your name.', contact: (v) => /^\S+@\S+\.\S+$/.test(v.trim()) || v.replace(/\D/g, '').length >= 10 ? '' : 'We need an email address or a phone number with at least ten digits.' };
function check(n) { const say = RULE[n](form[n].value); form[n].setAttribute('aria-invalid', !!say); if (!say) form[n].removeAttribute('aria-invalid'); form[n].setAttribute('aria-describedby', `e-${n}`); $(`#e-${n}`).textContent = say; return !say; }
form.addEventListener('submit', (e) => {
  e.preventDefault(); const ok = ['name', 'contact'].map(check);
  $('#e-all').textContent = !pick.day ? 'Please choose a day.' : !pick.at ? 'Please choose a time.' : ok.includes(false) ? 'Something is missing under your name.' : '';
  if (!pick.day) return $('#cal [data-day]:not(:disabled)').focus(); if (!pick.at) return $('#times button:not(:disabled)').focus(); if (ok.includes(false)) return form[ok[0] ? 'contact' : 'name'].focus();
  const f = flat(form.flat.value), done = $('#done'); form.hidden = true; $('.concept').hidden = true; done.hidden = false;
  done.innerHTML = `<h2></h2><p class="lead">You would see flat ${f.id} at ${pick.at}, with ${form.people.value === '1' ? 'nobody else' : `${form.people.value} of you`}. We would meet you at the door on Cinder Lane.</p><p><b>Nothing was sent or stored.</b> This is a concept site, so nobody is waiting for you. On a real one a confirmation would now go to the address you gave.</p><p class="acts"><button type="button" class="go" id="again">Change something</button><a class="go plain" href="flat.html?type=${f.type.id}&amp;flat=${f.id}">Back to flat ${f.id}</a></p>`;
  $('h2', done).textContent = `${form.name.value.trim()}, that would be ${long(pick.day)}`; scrollTo(0, 0); done.focus({ preventScroll: true });
  $('#again').addEventListener('click', () => { done.hidden = true; form.hidden = false; $('.concept').hidden = false; form.flat.focus(); });
});
calendar(); slots(); ticket();
