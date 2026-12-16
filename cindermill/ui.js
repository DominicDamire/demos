// Shared by the pages: photographs, the building one can choose a flat in, the panel beside it, the sums.
import { TYPES, FLATS, LIT, ORDER, SERVICE, flat, photo, pounds, monthly, stampDuty } from './data.js';
import { building, place, spoken, plan } from './draw.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const asked = new URLSearchParams(location.search);
export const remember = (o) => { const q = new URLSearchParams(location.search); for (const k in o) o[k] === '' || o[k] == null || o[k] === false ? q.delete(k) : q.set(k, o[k]); history.replaceState(null, '', `${location.pathname}${q.size ? '?' + q : ''}${location.hash}`); };
export const typeLink = (f) => `flat.html?type=${f.type.id}&flat=${f.id}`;
export const cap = (s) => s[0].toUpperCase() + s.slice(1);

for (const el of $$('[data-photo]')) { const p = photo(el.dataset.photo); el.insertAdjacentHTML('afterbegin', `<img src="${p.src}" alt="${p.alt}" width="1080" height="720" loading="lazy" decoding="async">`); }

// ---- The building: one picture, thirty-two radio buttons over it ----
export function picker(el, { chosen = LIT, onChoose }) {
  const name = `flat-${el.id || 'x'}`;
  el.innerHTML = `${building()}<fieldset><legend class="sr">Choose a flat. Arrow keys go from one to the next.</legend>${FLATS.map((f) => { const p = place(f); return `<label style="left:${p.left}%;top:${p.top}%;width:${p.width}%;height:${p.height}%" title="Flat ${f.id}, ${pounds(f.price)}, ${f.status}"><input type="radio" name="${name}" value="${f.id}"><span class="sr">${spoken(f)}</span></label>`; }).join('')}</fieldset>`;
  let now = null;
  const choose = (id, quiet) => {
    const f = flat(id); if (!f) return; now = f; $(`input[value="${f.id}"]`, el).checked = true;
    $$('.bay', el).forEach((b) => b.classList.toggle('lit', b.dataset.flat === f.id)); $$('.storey', el).forEach((t) => t.classList.toggle('on', +t.dataset.floor === f.floor));
    if (!quiet) onChoose?.(f);
  };
  el.addEventListener('change', (e) => choose(e.target.value));
  choose(flat(chosen) ? chosen : LIT, true); onChoose?.(now, true);
  return { choose, get now() { return now; }, show: (test) => { for (const f of FLATS) { const on = test(f); $(`.bay[data-flat="${f.id}"]`, el).classList.toggle('dim', !on); $(`input[value="${f.id}"]`, el).disabled = !on; } } };
}

const SAY = { free: 'Free', reserved: 'Reserved. Somebody is buying it; ask us and we will tell you if they stop.', sold: 'Sold.' };
export function panel(el, f) {
  const m = monthly({ price: f.price, deposit: 10, rate: 4.5, years: 30, m2: f.type.m2 }), other = f.status === 'free' ? null : FLATS.filter((q) => q.type === f.type && q.status === 'free').sort((a, b) => Math.abs(a.floor - f.floor) - Math.abs(b.floor - f.floor))[0];
  el.innerHTML = `<div class="sheet-top"><h3>Flat ${f.id}</h3><p class="price">${pounds(f.price)}</p></div>
    <p class="facts">${f.type.said}, ${f.type.m2} m², ${ORDER[f.floor]} floor, ${f.side} side. We call this size the ${f.type.name}.</p>
    <a class="mini" href="${typeLink(f)}" tabindex="-1" aria-hidden="true">${plan(f.type, { sizes: false, label: false })}</a>
    ${f.status === 'free' ? `<p class="note">${pounds(m.total)} a month with a 10% deposit at 4.5% over 30 years, service charge included. <a href="${typeLink(f)}#costs">See the sums</a></p>` : `<p class="note strong">${SAY[f.status]}${other ? ` The nearest free one like it is <button type="button" class="text" data-go="${other.id}">flat ${other.id}</button>.` : ''}</p>`}
    <p class="acts"><a class="go" href="${typeLink(f)}">Plan, view and costs</a>${f.status === 'free' ? `<a class="go plain" href="viewing.html?flat=${f.id}">Book a viewing</a>` : ''}</p>`;
}
export const KEY = `<ul class="key" aria-label="What the windows mean"><li><i class="w lit"></i>Yours</li><li><i class="w"></i>Free</li><li><i class="w half"></i>Reserved</li><li><i class="w shut"></i>Sold</li></ul>`;

// ---- Four times of day in one picture ----
export function hours(el) {
  const set = [['morning', 'Early', 'view/morning'], ['noon', 'Midday', 'view/noon'], ['blue', 'Blue hour', 'flight/view'], ['late', 'Late', 'view/late']];
  el.innerHTML = `<div class="hours-pic">${set.map(([k, , src], i) => `<img src="img/${src}.webp" alt="${i === 2 ? 'The creek from the fifth floor: boats on the mud, railway arches and the city behind them' : ''}" width="1344" height="756" data-k="${k}" ${i === 2 ? '' : 'loading="lazy"'}>`).join('')}</div>
    <div class="hours-bar"><input type="range" min="0" max="3" step="0.02" value="2" aria-label="Time of day"><div class="hours-names">${set.map(([, n], i) => `<button type="button" data-i="${i}">${n}</button>`).join('')}</div></div>`;
  const r = $('input', el), pics = $$('img', el), names = $$('button', el); let frame = 0;
  const show = () => { const v = +r.value, near = Math.round(v); pics.forEach((p, i) => { p.style.opacity = i === 0 ? 1 : Math.min(1, Math.max(0, v - i + 1)); }); names.forEach((b, i) => b.setAttribute('aria-pressed', i === near)); r.setAttribute('aria-valuetext', set[near][1]); };
  const glide = (to) => { cancelAnimationFrame(frame); if (matchMedia('(prefers-reduced-motion: reduce)').matches) { r.value = to; return show(); } const step = () => { const d = to - r.value; r.value = Math.abs(d) < .03 ? to : +r.value + Math.sign(d) * Math.max(.03, Math.abs(d) * .12); show(); if (+r.value !== to) frame = requestAnimationFrame(step); }; step(); };
  r.addEventListener('input', () => { cancelAnimationFrame(frame); show(); });
  r.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); glide(Math.min(3, Math.max(0, Math.round(+r.value) + d))); } });
  names.forEach((b) => b.addEventListener('click', () => glide(+b.dataset.i))); show();
}

// ---- The monthly sum, written out ----
export function costs(el, f) {
  const same = FLATS.filter((q) => q.type === f.type && q.status !== 'sold').sort((a, b) => a.floor - b.floor), list = same.some((q) => q.id === f.id) ? same : [f, ...same];
  el.innerHTML = `<form class="sum-in">
      <label>Flat<select name="flat">${list.map((q) => `<option value="${q.id}" ${q.id === f.id ? 'selected' : ''}>${q.id}, ${pounds(q.price)}${q.status === 'free' ? '' : `, ${q.status}`}</option>`).join('')}</select></label>
      <label>Deposit <output name="dep"></output><input type="range" name="deposit" min="5" max="60" step="1" value="10"></label>
      <label>Interest, % a year<input type="number" name="rate" min="0" max="15" step="0.05" value="4.5" inputmode="decimal"></label>
      <label>Years<input type="number" name="years" min="5" max="40" step="1" value="30" inputmode="numeric"></label>
      <label>Service charge, £ for a m² a year<input type="number" name="service" min="0" max="200" step="1" value="${SERVICE}" inputmode="numeric"></label>
      <label class="tick"><input type="checkbox" name="first"> I have never owned a home</label>
    </form><div class="sum-out" aria-live="polite"></div>`;
  const form = $('form', el), num = (n, lo, hi, d) => { const v = form[n].valueAsNumber; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  const show = () => {
    const q = flat(form.flat.value), o = { price: q.price, deposit: +form.deposit.value, rate: num('rate', 0, 15, 0), years: Math.round(num('years', 5, 40, 30)), service: num('service', 0, 200, 0), m2: q.type.m2 }, m = monthly(o), tax = stampDuty(q.price, form.first.checked);
    form.dep.value = `${o.deposit}%, ${pounds(m.down)}`;
    $('.sum-out', el).innerHTML = `<p class="big"><strong>${pounds(m.total, 1)}</strong> a month</p>
      <dl class="lines"><div><dt>The bank lends you<small>${pounds(q.price)} − ${pounds(m.down)}</small></dt><dd>${pounds(m.loan)}</dd></div>
      <div><dt>Mortgage each month<small>${o.rate}% a year, ${m.n} equal payments</small></dt><dd>${pounds(m.mortgage, 1)}</dd></div>
      <div><dt>Service charge each month<small>${o.m2} m² × £${o.service} ÷ 12</small></dt><dd>${pounds(m.charge, 1)}</dd></div>
      <div class="total"><dt>Together</dt><dd>${pounds(m.total, 1)}</dd></div></dl>
      <p class="note">Of the first mortgage payment ${pounds(m.interest, 1)} is interest (${pounds(m.loan)} × ${o.rate}% ÷ 12) and ${pounds(Math.max(0, m.mortgage - m.interest), 1)} pays back the loan. Council tax, energy and insurance for your things are not in here.</p>
      <p class="note">You also pay stamp duty once: <b>${pounds(tax)}</b>${form.first.checked && q.price > 500000 ? '. The lower rate for a first home stops at £500,000' : ''}. There is no ground rent.</p>`;
  };
  form.addEventListener('submit', (e) => e.preventDefault()); form.addEventListener('input', show); show();
  return (id) => { if ([...form.flat.options].some((x) => x.value === id)) { form.flat.value = id; show(); } };
}
export { TYPES, FLATS, LIT, flat };
