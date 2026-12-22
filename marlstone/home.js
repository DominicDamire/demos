// The home page: the tower goes up as the visitor scrolls, then the same tower is where a floor is picked.
// The scroll position is the only state of the story; { floor, id } is the only state of the picker.
import { Tower, level } from './tower.js';
import { SITE, FLOORS, FLATS, SPEC, flatsOn, floorsOf, priceOf, walkLink, gbp } from './data.mjs';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, making = $('#making'), steps = $$('.step'), canvas = $('#building');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), stacked = matchMedia('(max-aspect-ratio: 4/5) and (min-width: 701px) and (max-width: 1199px), (max-aspect-ratio: 3/5) and (max-width: 700px)'); // the same rule as in home.css: words under the picture only when the window is upright
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = x => x * x * (3 - 2 * x);
const LAST = steps.length - 1, REST = 0.2; // steps 0..6, and 7 is the picker. Every step rests a little
let house = null, flying = false, p = 0, aim = 0, then = 0, frame = 0, pick = { floor: 24, id: 'two-bed', want: 'two-bed' }, shown = 0;

const at = () => {
  const h = innerHeight, run = making.offsetHeight - h, y = -making.getBoundingClientRect().top;
  if (y > run) return LAST + ease(clamp((y - run) / h));
  const s = clamp(y / run) * LAST, i = Math.min(LAST - 1, Math.floor(s)); return i + ease(clamp((s - i - REST) / (1 - 2 * REST)));
};
// where the tower stands: a third of the way across, or right of the middle in an upright window, between the lift and the words. Read once per resize, from the top of the stage: it may have been scrolled away
const stage = $('.stage'), sheet = $('.sheet'), bar = $('.top'); let free = null;
const measure = () => {
  const past = root.classList.contains('past'); root.classList.remove('past'); // the menu as it is over the picture
  const w = canvas.clientWidth, h = canvas.clientHeight, up = stage.getBoundingClientRect().top, box = (s, y = up) => { const r = (s.nodeType ? s : $(s)).getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top - y, bottom: r.bottom - y }; }, top = box('.top', 0), wide = !stacked.matches, gap = Math.min(w, h) * 0.02, left = box('.count').right + gap;
  const was = root.classList.contains('picking'); root.classList.add('picking'); const whole = box('.finder'); root.classList.toggle('picking', was); // the finder as it will be when it is open
  const words = box(steps[2]), from = box('.lift').right + gap, low = box('.count').bottom + gap, head = Math.max(words.bottom + gap, low), pit = !wide ? [from, low, w - gap, words.top - gap] : h - head > h * 0.45 ? [from, head, box('.finder').left - gap, h - gap * 2] : [from, low, words.left - gap, h - gap]; // the hole in the ground is wide and flat: it goes under the number, and under the words where there is room
  root.classList.toggle('past', past);
  return Object.assign([box('.step'), whole].map(words => {
    const right = wide ? words.left - gap : w - gap, need = Math.min(h * 0.17, (right - left) / 2), mid = clamp(w * (wide ? 0.36 : 0.57), left + need, right - need), half = Math.min(mid - left, right - mid), under = top.left < mid + need;
    return { box: [mid - half, under ? top.bottom + gap * 1.4 : gap * 1.5, mid + half, wide ? h - gap * 2 : words.top - gap], under };
  }), { pit });
};
const room = () => { free ||= measure(); const k = ease(clamp((p - LAST) / (stacked.matches ? 0.4 : 1))); // upright, the tower is out of the way before the finder grows up to it
  const d = ease(clamp(1.25 - Math.abs(p - 2) * 1.5)); return [...free[0].box.map((x, i) => mix(mix(x, free[1].box[i], k), free.pit[i], d)), !stacked.matches]; };
const near = (n, ms = calm.matches ? 0 : 800) => house?.near(n, ms, (free ||= measure())[1].under ? 0 : 1); // closer to the floor, unless the menu hangs over the tower
const count = $('.count'), lift = $('.lift'), told = new Map(), put = (el, k, v) => { if (told.get(k) !== v) { told.set(k, v); el.style.setProperty(k, v); } };
const NAMES = ['Ground', 'Drawing', 'Piles', 'Core', 'Floors', 'Glass', 'Lights']; // the stops of the lift, seven floors apart, one for each chapter
const tell = () => {
  steps.forEach((s, i) => { // a chapter's words stay solid until the next ones take their place
    const d = p - i, on = clamp((i === LAST && d > 0 ? 0.28 - d : 0.5 - Math.abs(d)) / 0.06), k = `o${i}`; if (told.get(k) !== on) { told.set(k, on); s.style.opacity = on; s.style.visibility = on ? 'visible' : 'hidden'; s.inert = on < 0.5; } });
  const { night } = Tower.mood(p), picking = p > 6.4, at = mix(Math.min(p, LAST) * 7, shown || pick.floor, ease(clamp((p - 6.2) / 0.7))), n = Math.round(at);
  put($('.car'), '--car', (at / 42).toFixed(4));
  if (told.get('n') !== n) { told.set('n', n); $('b', count).textContent = n || 'G'; $('span', count).textContent = n ? 'Floor' : 'Ground'; }
  const stop = Math.min(LAST, Math.round(p)); if (told.get('stop') !== stop) { told.set('stop', stop); $$('a', lift).forEach((a, i) => (i === stop ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'))); }
  root.classList.toggle('dusky', night > 0.5); root.classList.toggle('picking', picking); $('#floor').disabled = !picking;
  root.classList.toggle('past', sheet.getBoundingClientRect().top <= bar.offsetTop + bar.offsetHeight);
};
const draw = now => {
  const dt = clamp((now - then) / 1000 || 0.016, 0, 0.12); // on a busy machine the first frame's time can be earlier than the scroll that asked for it: never step backwards
  then = now;
  p = calm.matches ? Math.round(aim) : Math.abs(aim - p) < 0.0006 ? aim : p + (aim - p) * (1 - Math.exp(-dt * 9)); // a wheel goes in jumps, the building does not
  house?.place(...room()).making(p); light(); tell();
  frame = p === aim || calm.matches ? 0 : requestAnimationFrame(draw);
};
const go = () => { if (flying || root.classList.contains('nogl')) return; aim = at(); if (!frame) { then = performance.now(); frame = requestAnimationFrame(draw); } };
addEventListener('scroll', go, { passive: true }); const anew = () => { free = null; near(pick.floor, 0); go(); }; addEventListener('resize', anew); calm.addEventListener('change', go); stacked.addEventListener('change', anew); document.fonts?.ready.then(anew);
$('[data-start]').addEventListener('click', () => scrollTo({ top: stopAt(1) }));
stage.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && e.target.getBoundingClientRect().bottom > sheet.getBoundingClientRect().top) scrollTo({ top: $('#flats').offsetTop }); }); // from the keyboard, back to something the sheet covers
const stopAt = i => making.offsetTop + (making.offsetHeight - innerHeight) * i / LAST;
lift.insertAdjacentHTML('afterbegin', NAMES.map((n, i) => `<a href="#making" style="--at:${(i / LAST).toFixed(4)}"><span class="glass">${n}</span></a>`).join(''));
lift.addEventListener('click', e => { const a = e.target.closest('a'); if (a) { e.preventDefault(); scrollTo({ top: stopAt($$('a', lift).indexOf(a)) }); } });

// ---- the picker
const light = (over = 0) => { const n = p > 6.4 ? over || pick.floor : 0; if (n !== shown) { shown = n; house?.floor(n, calm.matches ? 0 : 350); tell(); } if (p > 6.4) house?.room(pick.id); };
const plan = ({ plan: f }) => { // the plan of the walk-through itself, the same way up as in its corner: the main windows at the top
  const box = (x0, y0, x1, y1, c) => `<rect class="${c}" x="${x0}" y="${y0}" width="${+(x1 - x0).toFixed(2)}" height="${+(y1 - y0).toFixed(2)}"/>`, out = f.rooms.find(r => r.out), left = out ? out.x0 : 0;
  const line = f.rooms.map(r => box(r.x0, r.z0, r.x1, r.z1, r.out ? 'deck' : 'inner')).join(''), gaps = f.openings.map(o => { const a = o.c - o.w / 2, b = o.c + o.w / 2, [p, q] = o.at, c = o.glaze ? 'pane' : 'gap', e = o.glaze ? 0.1 : 0; return o.entry ? '' : o.axis === 'z' ? box(a, p + e, b, q - e, c) : box(p + e, a, q - e, b, c); }).join('');
  return `<svg viewBox="${left - 0.35} -.35 ${Math.max(f.w - left, 13) + 0.7} 8.7" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${box(-0.3, -0.3, f.w + 0.3, f.d + 0.3, 'wall')}${line}${gaps}</svg>`;
};
const fits = () => { const n = $('form [name=floor]'), id = $('form [name=flat]').value, on = FLATS[id].floors; n.min = on[0]; n.max = on.at(-1); n.setCustomValidity(on.includes(+n.value) ? '' : 'not there'); };
const SHORT = { studio: 'Studio', 'one-bed': '1 bed', 'two-bed': '2 bed', 'three-bed': '3 bed' };
$('.kinds').innerHTML = Object.entries(FLATS).map(([id, f]) => `<button type="button" data-id="${id}" aria-label="${f.name}">${SHORT[id]}</button>`).join('');
const closest = (id, n) => FLATS[id].floors.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));
const say = () => {
  const ids = flatsOn(pick.floor); pick.id = ids.includes(pick.want) ? pick.want : ids.at(-1); // back to the kind you chose as soon as a floor has it
  const f = FLATS[pick.id], r = $('#floor'); r.value = pick.floor; r.setAttribute('aria-valuetext', `Floor ${pick.floor}`); $$('[data-by]').forEach(b => { b.disabled = !FLOORS.includes(pick.floor + +b.dataset.by); });
  $$('.kinds button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.id === pick.id); b.classList.toggle('else', !ids.includes(b.dataset.id)); });
  $('.floors output').textContent = `Floor ${pick.floor}`; $('.drawing').innerHTML = plan(f); $('.facts').innerHTML = `<b>${f.area} m²</b> ${f.aspect}. ${Math.round(level(pick.floor))} metres above the street.`;
  $('[data-name]').textContent = f.name; $('[data-more]').textContent = `Floor ${pick.floor}`; $('[data-price]').textContent = gbp(priceOf(pick.id, pick.floor)); $('[data-walk]').href = walkLink(pick.id, pick.floor);
  $('form [name=flat]').value = pick.id; $('form [name=floor]').value = pick.floor; fits(); $$('.board li').forEach(li => { $('a', li).href = walkLink(li.dataset.id, closest(li.dataset.id, pick.floor)); });
};
const choose = n => { pick.floor = n; say(); light(); tell(); near(n); };
$('.kinds').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) { pick.want = b.dataset.id; choose(closest(pick.want, pick.floor)); } }); // a kind that is not on this floor takes you to the nearest floor that has it
$('#floor').addEventListener('input', e => choose(+e.target.value)); $('.floors').addEventListener('click', e => { const b = e.target.closest('[data-by]'); if (b) choose(pick.floor + +b.dataset.by); });

// point at a floor of the building itself, or drag it round
let held = null, yaw = 0;
canvas.addEventListener('pointerdown', e => { if (p > 6.5) { held = { x: e.clientX, yaw, far: false }; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', e => {
  if (held) { const d = e.clientX - held.x; if (Math.abs(d) > 6) held.far = true; if (held.far) { house?.turn(yaw = clamp(held.yaw - d * 0.25, -50, 14)); } }
  else if (p > 6.5 && e.pointerType === 'mouse') light(house?.hit(e.clientX, e.clientY) || 0);
});
canvas.addEventListener('pointerup', e => { if (held && !held.far) { const n = house?.hit(e.clientX, e.clientY); if (n) choose(n); } held = null; });
canvas.addEventListener('pointercancel', () => { held = null; }); canvas.addEventListener('pointerleave', () => light());

// ---- the flat you are about to walk into: its picture for the window, and its files, fetched while you point, press and fly so that walk.html finds them in the browser's cache
let list = null; const asked = new Set(), linkOf = e => e.target.closest?.('a[href^="walk.html"]'), flatOf = a => new URL(a.href).searchParams.get('flat');
const fetchAll = async id => {
  if (asked.has(id) || navigator.connection?.saveData) return; asked.add(id);
  try { const small = matchMedia('(pointer: coarse)').matches || innerWidth < 700, all = (await (list ||= fetch('assets/arrive/files.json').then(r => r.json())))[id].map(f => (small ? f.replace('/view.webp', '/view-s.webp') : f)); await Promise.all(Array.from({ length: 6 }, async () => { while (all.length) await fetch(all.shift()).then(r => r.arrayBuffer()); })); } catch { asked.delete(id); /* walk.html fetches for itself */ }
};
for (const k of ['pointerover', 'pointerdown']) document.addEventListener(k, e => { const a = linkOf(e); if (!a || !house || calm.matches || (k === 'pointerover' && e.pointerType !== 'mouse')) return; house.room(flatOf(a)); fetchAll(flatOf(a)); });

// ---- walking inside: fly to the window of that flat, then let walk.html carry on from there. Only for a plain click or tap; every other way of following the link stays a link
document.addEventListener('click', async e => {
  const a = e.target.closest?.('a[href^="walk.html"]'); if (!a || !house || calm.matches || e.button || !e.detail || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); if (flying) return; flying = true; cancelAnimationFrame(frame); frame = 0; root.classList.add('flying');
  const to = new URL(a.href), q = to.searchParams; fetchAll(q.get('flat'));
  try { await house.fly(q.get('flat'), +q.get('floor')); sessionStorage.setItem('arrive', canvas.toDataURL('image/jpeg', 0.9)); } catch (x) { console.warn(x); } // the last frame, for walk.html to show while it loads
  q.set('arrive', 1); location.href = to;
});
addEventListener('pageshow', e => { if (e.persisted && flying) { flying = false; root.classList.remove('flying'); shown = 0; house.land(); light(); go(); } }); // back again, from the browser's memory

// ---- the rest of the page
$('.board').innerHTML = Object.entries(FLATS).reverse().map(([id, f]) => `<li data-id="${id}"><p class="on"><span>Floors</span> <b>${floorsOf(id).replace(/ to /g, '\u2013').replace(' and ', ', ')}</b></p><div><h3>${f.name}</h3><p>${f.area} m². ${f.aspect}.</p></div>${plan(f)}<p class="from"><span>From</span> <b>${gbp(f.from)}</b></p><a class="main" href="${walkLink(id, f.floors[0])}" aria-label="Walk inside: ${f.name}">Walk inside</a></li>`).join('');
$('#specification dl').innerHTML = SPEC.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
$('#visit address').innerHTML = `${SITE.street}, ${SITE.area}<br><a href="tel:+44${SITE.phone.replace(/\s/g, '').slice(1)}">${SITE.phone}</a>`;
$('form [name=flat]').innerHTML = Object.entries(FLATS).map(([id, f]) => `<option value="${id}">${f.name}</option>`).join('');
$('form [name=flat]').addEventListener('change', e => { const n = $('form [name=floor]'), on = FLATS[e.target.value].floors; if (!on.includes(+n.value)) n.value = on.reduce((a, b) => (Math.abs(b - n.value) < Math.abs(a - n.value) ? b : a)); fits(); }); $('form [name=floor]').addEventListener('input', fits);
$$('a[href="#flats"]').forEach(a => a.addEventListener('click', e => { if (!e.detail) setTimeout(() => $('.kinds [aria-pressed=true]').focus({ preventScroll: true }), 50); })); // from the keyboard: on to the picker itself, which stands before its place in the page

$('form').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, fields = [...f.elements], bad = fields.filter(x => x.willValidate && !x.checkValidity()); fields.forEach(x => bad.includes(x) ? x.setAttribute('aria-invalid', 'true') : x.removeAttribute('aria-invalid'));
  $('.answer').textContent = bad.length ? ({ name: 'Add your name so we know who is coming.', email: 'Check the email address, for example name@example.com.', floor: `That flat is on floors ${floorsOf($('form [name=flat]').value)}.` })[bad[0].name] ?? 'Check the day you picked.' : 'This is a concept site, so nothing was sent. A real one would confirm your visit here.'; bad[0]?.focus();
});
say(); go();

try {
  const first = new Tower(canvas); await first.ready; house = first; shown = 0; house.place(...room()).making(p); light(); near(pick.floor, 0); root.classList.add('live'); window.house = house;
} catch (e) { console.warn(e); root.classList.add('nogl'); steps.forEach(s => { s.removeAttribute('style'); s.inert = false; }); }
