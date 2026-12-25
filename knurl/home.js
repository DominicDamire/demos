// The scroll is a film of eleven stages, 0 to 10. The same place in the scroll gives the same picture, both ways.
import { loading, stops } from './loading.js';
import { FLAVOURS, CANS, START, add, lift, packed, mixed, facts } from './data.mjs';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), root = document.documentElement, body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)');
const film = $('.film'), stage = $('.stage'), RING = 2, WORLD = 3, BACKS = 4, ROW = 9, LAST = 10, REST = 0.25, HOLD = 0.6, N = FLAVOURS.length; // REST: how much of a stage, at each end, stands still
body.classList.remove('flat');
let scene, p = 0, raf = 0, last = 0, top = 0, run = 1, W = 1, H = 1, now = 0, was = -1, gone = false, aim = null;
let far = 1; // how far the film may run. The later parts are still being made: it waits by the grip, then at the line-up, and never shows a part that is not ready
const steps = $$('.step').map(e => ({ e, from: +e.dataset.at, to: +(e.dataset.to ?? e.dataset.at) })), tabs = $$('.tabs li button'), cards = $$('.fact'), lead = $('.lead'), wire = lead.querySelector('path'), dot = lead.querySelector('circle');
const box = e => { const a = e.getBoundingClientRect(), b = stage.getBoundingClientRect(); return { left: a.left - b.left, right: a.right - b.left, top: a.top - b.top, bottom: a.bottom - b.top }; };
function fit() { // the two big words fill their column, whatever the flavour is called
  for (const e of $$('.fit')) { const b = e.firstElementChild; e.style.fontSize = '100px'; e.style.fontSize = `${Math.min(e.parentElement.clientWidth / b.offsetWidth * 100, H * (W < H * 0.85 ? 0.13 : 0.27)).toFixed(1)}px`; }
}
function room() { // the words are laid out by the page. The cans take the height they leave
  if (!scene) return; const tall = W < H * 0.85, y = px => (H / 2 - px) / H * 10, head = box($('header')).bottom, tab = box($('.tabs ul')).top, low = q => Math.min(...$$(q).map(e => box(e).top));
  scene.room = { ring: [y(head + H * 0.01), y(low('.s2 h2') - H * 0.012)], world: [y(head), y(tall ? low('.s3 h2') - 6 : tab - 6)], back: [y(tall ? box($('.over h2')).bottom + 8 : Math.min(head, H * 0.07)), y(tall ? low('.fact h3') - 10 : H * 0.96)], open: [y(head), y(tall ? low('.s8 h2') : H)], row: [y(box($('.s9 h2')).bottom + H * 0.01), y(H * (tall ? 0.955 : 0.93))], crate: [y(tall ? box($('.said')).bottom + 4 : head), y((tall ? box($('.act')).top : box($('.shelf')).top) - 8)] }; scene.fit();
}
const measure = () => { top = film.getBoundingClientRect().top + scrollY; W = stage.offsetWidth; H = stage.offsetHeight; run = film.offsetHeight - H * (1 + HOLD); fit(); room(); };
const place = () => { const all = clamp((scrollY - top) / run) * LAST, v = Math.min(all, far); body.classList.toggle('waits', all > far + 0.3); if (calm.matches) return Math.round(v); const i = Math.min(LAST - 1, Math.floor(v)), t = clamp((v - i - REST) / (1 - 2 * REST)); return i + (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2); };
const goTo = (i, soft = true) => scrollTo({ top: top + run * i / LAST + 1, behavior: soft && !calm.matches ? 'smooth' : 'instant' });
function tell() { // the words slam in when their stage is near, and go before the next
  const at = Math.round(p); if (at === was) return; was = at; for (const s of steps) { const on = at >= s.from && at <= s.to; s.e.classList.toggle('on', on); s.e.inert = !on; if (on && s.e === aim) { aim = null; s.e.focus({ preventScroll: true }); } }
}
function draw(t) { raf = 0; const to = place(), dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016; last = t; p = calm.matches || Math.abs(to - p) < 0.0008 ? to : p + (to - p) * (1 - Math.exp(-dt * 15)); tell(); scene?.film(p); if (p !== to) ask(); else last = 0; }
const ask = () => { if (!gone) raf ||= requestAnimationFrame(draw); }, fresh = () => { measure(); ask(); };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', fresh); calm.addEventListener('change', fresh); document.fonts.ready.then(fresh); measure(); ask();
for (const [q, i] of [['a[href="#flavours"]', RING], ['a[href="#crate"]', LAST], ['a[href="#top"]', 0]]) $(q).addEventListener('click', e => { if (gone) return; e.preventDefault(); const to = i && $(q.slice(8, -2)); if (to) { if (to.inert) aim = to; else to.focus({ preventScroll: true }); } goTo(i, false); ask(); });

// ---- the flavours
let way = 1;
function words(i) { // the page takes the names, the figures and the colour of the flavour
  now = i; const f = FLAVOURS[i], told = facts(f); root.style.setProperty('--a', f.a); root.style.setProperty('--b', f.b); for (const e of $$('[data-word]')) e.textContent = f[e.dataset.word];
  cards.forEach((c, n) => ['h3 b', '.amount span', '.why span'].forEach((q, k) => { c.querySelector(q).textContent = told[n][k + 1]; })); tabs.forEach((b, n) => b.setAttribute('aria-current', n === i));
  if (!calm.matches && !gone) for (const e of $$('.on:is(.s2, .s3) :is(h2 b, p span)')) e.animate([{ transform: `translateX(${way * 40}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.16,1,.3,1)' });
  fit(); if (gone) print(); else room();
}
const choose = i => { let d = (i - now + N) % N; if (d > N / 2) d -= N; if (!d) return; way = Math.sign(d); if (scene) scene.turn(d); else words(i); };
tabs.forEach((b, i) => { b.style.setProperty('--f', FLAVOURS[i].a); b.addEventListener('click', () => choose(i)); });
$('.prev').addEventListener('click', () => choose((now + N - 1) % N)); $('.next').addEventListener('click', () => choose((now + 1) % N));
const picking = () => scene && p > RING - 0.4 && p < WORLD + 0.4, end = () => scene && p > LAST - 0.1;
addEventListener('keydown', e => { const d = { ArrowLeft: N - 1, ArrowRight: 1 }[e.key]; if (d && picking() && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); choose((now + d) % N); } });
// drag the cans, or push them sideways on a trackpad: they follow, and settle on the nearest
const pitch = () => W * (W < H * 0.85 ? 0.5 : 0.24), spot = e => [e.clientX / W * 2 - 1, 1 - e.clientY / H * 2]; let held = null, grip = null, speed = 0, moved = 0, rest = 0;
stage.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button, a, .shelf')) return; if (end()) grip = [e.clientX, 0]; else if (picking()) { held = [e.clientX, e.timeStamp]; speed = moved = 0; clearTimeout(rest); } else return; stage.setPointerCapture(e.pointerId); stage.classList.add('held'); });
stage.addEventListener('pointermove', e => {
  if (grip) { const d = e.clientX - grip[0]; grip = [e.clientX, grip[1] + Math.abs(d)]; if (grip[1] > 6) scene.spin(d / Math.min(W, 900) * 2.6); }
  else if (held) { const d = e.clientX - held[0], t = Math.max(1, e.timeStamp - held[1]); if (d) { speed = speed * 0.5 + d / t * 0.5; held = [e.clientX, e.timeStamp]; moved += Math.abs(d); way = -Math.sign(d); scene.drag(d / pitch()); } }
  else if (e.pointerType === 'mouse' && scene) { scene.look(...spot(e)); const on = !e.target.closest('button, a, .shelf'); stage.classList.toggle('tap', on && end() && scene.over(...spot(e)) >= 0); stage.classList.toggle('grab', on && (end() || picking())); }
});
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => {
  if (!grip && !held) return; stage.classList.remove('held'); const up = n === 'pointerup';
  if (grip) { const tap = up && grip[1] <= 6; grip = null; if (tap) { const i = scene.over(...spot(e)); if (i >= 0) take(i); if (e.pointerType !== 'mouse') scene.over(null); } return; }
  const flick = up && e.timeStamp - held[1] < 90 ? speed * 130 / pitch() : 0, tap = up && moved < 6; held = null; scene.drop(flick); if (tap && p < RING + 0.4) { const d = scene.onto(...spot(e)); if (d) choose((now + d + N) % N); }
});
stage.addEventListener('wheel', e => { if (!picking() || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); way = Math.sign(e.deltaX); scene.drag(clamp(-e.deltaX / pitch(), -0.6, 0.6)); clearTimeout(rest); rest = setTimeout(() => scene.drop(), 110); }, { passive: false });
let drawn = ''; function point() { // the thin line from the words to the marked line on the can. The can never stands quite still, so the line follows it
  const n = clamp(Math.round(p) - BACKS, 0, 3), k = 1 - clamp((Math.abs(p - BACKS - n) - 0.1) / 0.22), at = k > 0 && scene.spotAt(['fruit', 'kick', 'sugars', 'caffeine'][n]); let s = '';
  if (at) { const c = box(cards[n].querySelector('h3 b')), x = at[0] - 12, y = at[1], way2 = W < H * 0.85 ? [[c.left + 2, c.top - 2], [c.left + 2, y], [x, y]] : [[c.right + 18, (c.top + c.bottom) / 2], [Math.max(c.right + 30, x - 70), (c.top + c.bottom) / 2], [x, y]]; s = way2.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(''); dot.setAttribute('cx', x.toFixed(1)); dot.setAttribute('cy', y.toFixed(1)); wire.style.strokeDashoffset = 1 - k; dot.style.opacity = clamp(k * 4 - 3); }
  if (s !== drawn) { drawn = s; lead.style.visibility = s ? 'visible' : 'hidden'; wire.setAttribute('d', s); }
}
let sheet; const print = async () => { const { panel } = await import('./label.js'); await document.fonts.load('900 40px Shoulders'); sheet ??= document.createElement('canvas'); panel(FLAVOURS[now], 1.6, sheet);
  const g = sheet.getContext('2d'), d = g.getImageData(0, 0, sheet.width, sheet.height), q = d.data, hue = [1, 3, 5].map(i => parseInt(FLAVOURS[now].a.slice(i, i + 2), 16)), base = [13, 13, 15]; // the print is drawn as inks: red is the flavour, green is white, blue is gloss black
  for (let i = 0; i < q.length; i += 4) { const [ink, white, gloss] = [q[i] / 255, q[i + 1] / 255, q[i + 2] / 255]; for (let j = 0; j < 3; j++) q[i + j] = base[j] * (1 - ink - white) + hue[j] * ink + 240 * white + 40 * gloss; } g.putImageData(d, 0, 0);
  sheet.setAttribute('role', 'img'); sheet.setAttribute('aria-label', `The back of the ${FLAVOURS[now].name} can`); if (!sheet.parentNode) $('.over').append(sheet); };

// ---- the crate
let crate = START; const lots = $$('.shelf li'), squares = $$('.squares i'), said = $('.said'), order = $('.order');
function count(note = '') { // the page, the words and the 3D crate all show the same twelve places
  const n = packed(crate), left = CANS - n, off = (b, on) => b.setAttribute('aria-disabled', on); lots.forEach((l, i) => { const many = crate.filter(f => f === i).length; l.querySelector('output').value = many; off(l.querySelector('.less'), !many); off(l.querySelector('.more'), !left); });
  squares.forEach((s, i) => { s.style.background = crate[i] === null ? '' : FLAVOURS[crate[i]].a; }); off(order, left > 0); off($('.none'), !n); said.innerHTML = `<b>${n}/${CANS}</b> `; said.append(note || (left ? `Room for ${left} more.` : 'Full.'));
}
const pack = (next, note) => { if (next === crate) return false; crate = next; scene?.pack(crate); count(note); return true; }, NAME = f => FLAVOURS[f].name;
const put = f => { if (!pack(add(crate, f), `${NAME(f)} in.${packed(crate) === CANS - 1 ? ' That’s the lot.' : ''}`)) count('No room. Lift one out first.'); }, take = i => pack(lift(crate, i), `${NAME(crate[i])} out.`);
lots.forEach((l, i) => { l.style.setProperty('--f', FLAVOURS[i].a); l.querySelector('.less').addEventListener('click', () => { const at = crate.lastIndexOf(i); if (at >= 0) take(at); }); l.querySelector('.more').addEventListener('click', () => put(i)); });
$('.mix').addEventListener('click', () => pack(mixed(), 'Your problem now.')); $('.none').addEventListener('click', () => pack(packed(crate) ? crate.map(() => null) : crate, 'Empty. Start again.'));
order.addEventListener('click', () => count(order.getAttribute('aria-disabled') === 'true' ? `Not yet. ${CANS - packed(crate)} to go.` : 'Not for sale. This is a concept, so nothing was ordered or paid.')); count();

// ---- start. The loading screen (loading.js) fills with what is really made: the first picture, then the rest, then every chapter drawn once unseen. After 8 seconds it leaves anyway, and the film waits at `far` for the parts still to come
const still = $('.still'), img = still.querySelector('img'), FIRST = 19, ALL = 63; let made = 0; // FIRST and ALL: how many steps the scene takes to the first picture, and to the last part. window.made says so at #still
let goal = 0; const upTo = to => { if (calm.matches || clamp((scrollY - top) / run) * LAST <= far) { far = to; return ask(); } goal = to; let t = performance.now(); const roll = n => { if (goal !== to) return; far = Math.min(to, far + Math.min(50, Math.max(0, n - t)) / 1000 * 7); t = n; ask(); if (far < to) requestAnimationFrame(roll); }; requestAnimationFrame(roll); }; // someone who scrolled ahead sees the film run up to them, not jump
const flat = why => { if (gone) return; console.info('No 3D here, showing the still page.', why?.message ?? why); gone = true; scene = null; body.classList.remove('live', 'waits'); body.classList.add('gone', 'whole'); loading.done(); steps.forEach(s => { s.e.classList.add('on'); s.e.inert = false; }); tabs.forEach((b, i) => { const e = new Image; e.loading = 'lazy'; e.alt = ''; e.src = `img/${FLAVOURS[i].id}.webp`; b.parentElement.append(e); }); words(now); };
try {
  await img.decode().then(() => still.classList.add('sharp'), () => {}); // the first picture has the line to itself, then everything for the 3D is asked for at once
  for (const f of ['vendor/three.core.min.js', 'vendor/three.module.min.js', 'scene.js', 'shapes.js', 'label.js']) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: f }));
  const { Scene } = await import('./scene.js'), s = new Scene($('canvas'), { calm, step: () => { made++; loading.to(Math.min(0.84, made <= FIRST ? 0.5 * made / FIRST : 0.5 + 0.34 * (made - FIRST) / (ALL - FIRST))); } }); s.onlost = () => flat('The graphics card let go.'); s.onwhole = () => upTo(ROW); s.oncrate = () => { upTo(LAST); body.classList.add('whole'); }; await s.ready;
  if (location.hash === '#still') { window.scene = s; window.made = () => made; } scene = s; s.onflavour = words; s.onplaced = point; s.pick(now); s.pack(crate); room(); if (['#crate', '#flavours'].includes(location.hash)) goTo(location.hash === '#crate' ? LAST : RING, false); p = place(); s.film(p); tell(); body.classList.add('live');
  new IntersectionObserver(([e]) => s.show(e.isIntersecting)).observe(stage); document.addEventListener('visibilitychange', () => s.ask()); s.full.catch(flat); await loading.until(s.full); if (!loading.over && scene) { await loading.each(stops(LAST), q => s.look1(q)); s.film(p = place()); } await loading.done($('canvas')); if (scene && p < 0.5) s.burst(0.9);
} catch (e) { flat(e); }
