// The scroll is a film of nine stages, 0 to 8. The same place in the scroll always gives the same picture, both ways.
import { FLAVOURS, NIGHT, CRATE, START, add, lift, packed, mixed, gbp, full, facts } from './data.mjs';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), root = document.documentElement, body = document.body;
body.classList.remove('flat'); // without scripts the page stays as it is without 3D
const film = $('#film'), cans = $('.cans'), stage = $('.stage'), bed = $('.bed'), flood = $('.flood'), canvas = $('#soda'), LAST = 8, ROW = 7, HOLD = 0.3, REST = 0.2, FACTS = 2, calm = matchMedia('(prefers-reduced-motion: reduce)');
let far = 1; // how far the film may run. The 3D parts are still being made: it waits in the first world, then in the row, and never shows a part that is not ready
let scene, now = 0, top = 0, run = 1, W = 1, H = 1, p = 0, v = 0, raf = 0, last = 0, under = -1;

const moves = $$('.move').map(e => { const way = k => (e.dataset[k] || '0,0').split(',').map(Number); return { e, at: +e.dataset.at, from: way('in'), to: way('out'), was: null }; }), steps = $$('.step').map(e => ({ e, at: +e.dataset.at }));
const dark = i => i === 0 || i === ROW, ground = i => dark(i) ? NIGHT.ground : FLAVOURS[now][i === 1 || i === ROW - 1 || i === LAST ? 'a' : 'b'], glow = i => dark(i) ? FLAVOURS[now].a : ground(i);
function fit() { // the two big words fill the width, whatever the flavour is called
  for (const q of ['.one', '.two']) { const e = $(q), s = e.firstElementChild; e.style.setProperty('--dip', /[gjpqy]/.test(s.textContent) ? 1 : 0); e.style.setProperty('--fit', '100px'); const w = s.offsetWidth; e.style.setProperty('--fit', `${Math.min(W * 0.95 / w * 100, H * 0.42)}px`); }
}
const cards = $$('.fact').map(e => ({ e, side: e.dataset.in[0] === '-' ? 1 : 0 })), leads = $$('.leads g').map(e => ({ lines: [...e.querySelectorAll('path')], ring: e.querySelector('circle'), was: '' }));
const measure = () => { top = film.getBoundingClientRect().top + scrollY; W = stage.offsetWidth; H = stage.offsetHeight; run = film.offsetHeight - H * (1 + HOLD); /* the crate stays a while before the page moves on */ fit(); seat(); };
const seat = () => cards.forEach(c => { const b = c.e.firstElementChild; c.x = c.e.offsetLeft + b.offsetLeft + (c.side ? b.offsetWidth + 10 : -10); c.y = c.e.offsetTop + b.offsetTop + b.offsetHeight * 0.52; c.mid = c.e.offsetLeft + b.offsetLeft + b.offsetWidth / 2; c.half = b.offsetWidth / 2 + 10; });
function place() { const all = clamp((scrollY - top) / run) * LAST; v = Math.min(all, far); body.classList.toggle('waits', all > far + 0.3); if (calm.matches) return Math.round(v); const i = Math.min(LAST - 1, Math.floor(v)), t = clamp((v - i - REST) / (1 - 2 * REST)); return i + t * t * (3 - 2 * t); }
const goTo = i => scrollTo({ top: top + run * i / LAST, behavior: calm.matches ? 'auto' : 'smooth' });

let aim = null; // the part that takes the focus when the scroll gets there
const standIn = () => { // until the 3D cans are there the stills play the first step: the one in front comes to the middle, the others leave by the sides. The figures are those of #inArc and #stage in scene.js
  const k = clamp(p), tall = W < H * 0.8, wide = 10 * W / H, a = Math.min(tall ? 4.5 : 5.6, wide * (tall ? 0.92 : 0.36)), b = Math.min(tall ? 5 : 6.8, wide * 0.8 / 2.3 * 3.48), rise = (tall ? 0.5 : 1.15) - (tall ? -1.6 : -1.95) - a / 2;
  for (const [n, x] of [['up', `${-rise * k * H / 10}px`], ['big', 1 + (b / a - 1) * k], ['lean', `${-0.1 * k}rad`], ['away', `${k * W * 0.75}px`], ['pool', 0.6 * (1 - k)]]) cans.style.setProperty(`--${n}`, x);
};
let tell = () => {
  if (!scene) standIn();
  for (const m of moves) { const d = p - m.at, off = Math.abs(d) >= 0.82; if (off && m.was === 'off') continue; if (off) { m.was = 'off'; m.e.style.visibility = 'hidden'; continue; }
    const q = Math.max(0, Math.abs(d) - 0.16) / 0.66, k = q * q * (3 - 2 * q), /* a word stays whole well past its rest, then goes */ [x, y] = d < 0 ? m.from : m.to, s = `translate(${(x * k * W / 100).toFixed(1)}px,${(y * k * H / 100).toFixed(1)}px)`; if (s !== m.was) { m.was = s; m.e.style.transform = s; m.e.style.visibility = ''; } }
  for (const s of steps) { const away = Math.abs(p - s.at) > 0.5; if (s.e.inert !== away) { s.e.inert = away; if (!away && s.e === aim) { aim = null; s.e.focus({ preventScroll: true }); } } }
  const night = p < 0.93 || p > ROW - 0.07 && p < ROW + 0.8; if (body.classList.contains('night') !== night) body.classList.toggle('night', night);
  const i = Math.min(LAST - 1, Math.floor(p)), t = p - i, same = ground(i) === ground(i + 1);
  if (i !== under) { under = i; bed.classList.toggle('dark', dark(i)); bed.style.setProperty('--field', ground(i)); flood.classList.toggle('dark', dark(i + 1)); flood.style.setProperty('--field', ground(i + 1)); }
  flood.style.transform = `translateY(${same ? 125 : ((1 - t) * 116).toFixed(2)}%)`; scene?.page(glow(i), glow(i + 1), same ? 1 : t);
};
function point() { // the thin line from a number to the place on the label it was read from. The can never stands quite still, so the line follows it
  leads.forEach((l, n) => { const k = 1 - clamp((Math.abs(p - FACTS - n) - 0.1) / 0.26); let s = ''; if (k > 0) { const [x, y] = scene.at(n), c = cards[n], way = W < H * 0.8 ? [[c.mid + (c.side ? -1 : 1) * c.half, c.y], [c.side ? 9 : W - 9, c.y], [c.side ? 9 : W - 9, y + 26], [x, y]] /* on a phone the number is under the can, so the line goes round it */ : [[c.x, c.y], [c.x + (x - c.x) * 0.42, c.y], [x, y]]; s = way.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(''); l.ring.setAttribute('cx', x.toFixed(1)); l.ring.setAttribute('cy', y.toFixed(1)); l.ring.style.opacity = clamp(k * 4 - 3); for (const e of l.lines) e.style.strokeDashoffset = 1 - k; }
    if (s !== l.was) { l.was = s; for (const e of l.lines) e.setAttribute('d', s); if (!s) l.ring.style.opacity = 0; } });
}
function draw(t = 0) {
  raf = 0; const to = place(), dt = last ? (t - last) / 1000 : 0.016; last = t; p = calm.matches || Math.abs(to - p) < 0.0006 ? to : p + (to - p) * (1 - Math.exp(-dt * 10));
  tell(); scene?.film(p, v); body.classList.toggle('after', scrollY > top + run + H * HOLD + 40); // below the film the bar leaves
  if (p !== to) ask(); else last = 0;
}
const ask = () => { raf ||= requestAnimationFrame(draw); };

let way = 1; const slide = [];
function words(i) { // the page takes the names, the numbers and the colours of the flavour
  now = i; const f = FLAVOURS[now], told = facts(f); for (const e of $$('[data-word]')) e.textContent = e.dataset.word === 'full' ? full(f) : f[e.dataset.word]; for (const k of ['a', 'b', 'ink', 'pop']) root.style.setProperty(`--${k}`, f[k]);
  cards.forEach((c, n) => { const [b, s] = c.e.children; b.textContent = told[n][1]; s.textContent = told[n][2]; }); $$('.dots button').forEach((b, i) => b.setAttribute('aria-pressed', i === now)); $$('.can').forEach((c, i) => { c.className = `can c${(i - now + 5) % 5}`; });
  if (!calm.matches && p < 0.5) $$('.named h2, .named p').forEach((e, n) => { slide[n]?.cancel(); slide[n] = e.animate([{ opacity: 0, transform: `translateX(${way * 46}px)` }, { opacity: 1, transform: 'none' }], { duration: 420, delay: n * 50, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' }); });
  fit(); seat(); print(); under = -1; ask();
}
const choose = n => { way = Math.sign(n); if (scene) scene.turn(n); else words((now + n + 5) % 5); };
$$('.dots button').forEach((b, i) => { b.style.setProperty('--fa', FLAVOURS[i].a); b.style.setProperty('--fb', FLAVOURS[i].b); b.addEventListener('click', () => { const d = (i - now + 7) % 5 - 2; if (d) choose(d); }); });
$('.prev').addEventListener('click', () => choose(-1)); $('.next').addEventListener('click', () => choose(1));
addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && p < 0.5 && scrollY < top + H && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); choose(d); } });
// drag the arc, or push it sideways on a trackpad: it follows, and settles on the nearest can
const pitch = () => W * (W < H * 0.8 ? 0.36 : 0.235); let held = null, grip = null, speed = 0, rest = 0; const spot = e => [e.clientX / W * 2 - 1, 1 - e.clientY / H * 2];
stage.addEventListener('pointerdown', e => { if (p > LAST - 0.1 && scene && !e.target.closest('button, a, .shelf') && e.button === 0) { grip = [e.clientX, 0]; stage.setPointerCapture(e.pointerId); stage.classList.add('held'); } else if (p < 0.3 && scene && !e.target.closest('button, a') && e.button === 0) { held = [e.clientX, e.timeStamp]; speed = 0; clearTimeout(rest); stage.setPointerCapture(e.pointerId); stage.classList.add('held'); } });
stage.addEventListener('pointermove', e => { if (grip) { const d = e.clientX - grip[0]; grip[1] += Math.abs(d); grip[0] = e.clientX; if (grip[1] > 6) scene.spin(d / Math.min(W, 900) * 2.6); } else if (held) { const d = e.clientX - held[0], t = Math.max(1, e.timeStamp - held[1]); if (d) { speed = speed * 0.5 + d / t * 0.5; held = [e.clientX, e.timeStamp]; way = -Math.sign(d); scene.drag(d / pitch()); } } else if (e.pointerType === 'mouse' && scene) { scene.look(...spot(e)); if (p > LAST - 0.1) stage.classList.toggle('on', !e.target.closest('button, .shelf') && scene.pick(...spot(e), true) >= 0); } });
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => { if (grip) { const still = grip[1] <= 6; grip = null; stage.classList.remove('held'); if (still && n === 'pointerup') { const i = scene.pick(...spot(e)); if (i >= 0) take(i); } return; } if (!held) return; const flick = n === 'pointerup' && e.timeStamp - held[1] < 90 ? speed * 130 / pitch() : 0; held = null; stage.classList.remove('held'); scene.drop(flick); });
stage.addEventListener('wheel', e => { if (p > 0.3 || !scene || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); way = Math.sign(e.deltaX); scene.drag(clamp(-e.deltaX / pitch(), -0.6, 0.6)); clearTimeout(rest); rest = setTimeout(() => scene.drop(), 110); }, { passive: false });
let sheet; const print = async () => { if (body.classList.contains('flat')) { const { back } = await import('./label.js'); sheet = back(FLAVOURS[now], 900, sheet); sheet.setAttribute('role', 'img'); sheet.setAttribute('aria-label', `The back of the ${full(FLAVOURS[now])} can`); if (!sheet.parentNode) $('.read').prepend(sheet); } };

// ---- the crate
let crate = START; const lots = $$('.shelf li'), slots = $$('.slots i'), said = $('#said'), order = $('#order'), told = f => full(FLAVOURS[f]).replace(' & ', ' and ');
function count(note) { // the page, the words and the 3D crate all show the same twelve places
  const n = packed(crate), left = CRATE.cans - n, off = (b, on) => b.setAttribute('aria-disabled', on); lots.forEach((l, i) => { const many = crate.filter(f => f === i).length; l.querySelector('output').value = many; off(l.querySelector('.less'), !many); off(l.querySelector('.more'), !left); });
  slots.forEach((s, i) => { s.style.background = crate[i] === null ? '' : FLAVOURS[crate[i]].a; }); off(order, left > 0); order.classList.toggle('awake', !left); order.textContent = `Order for ${gbp(CRATE.price)}`; off($('#empty'), !n); said.textContent = note || `${n} of ${CRATE.cans} cans in the crate.${left ? ` Room for ${left} more.` : ''}`;
}
const pack = (next, note) => { if (next === crate) return false; crate = next; scene?.pack(crate); count(note && `${packed(crate)} of ${CRATE.cans}. ${note}${packed(crate) === CRATE.cans ? ' The crate is full.' : ''}`); return true; };
const put = f => { if (!pack(add(crate, f), `${told(f)} added.`)) count('The crate is full. Lift a can out to make room.'); }, take = i => pack(lift(crate, i), `${told(crate[i])} lifted out.`);
lots.forEach((l, i) => { l.querySelector('.less').addEventListener('click', () => { const at = crate.lastIndexOf(i); if (at >= 0) take(at); }); l.querySelector('.more').addEventListener('click', () => put(i)); l.style.setProperty('--fa', FLAVOURS[i].a); l.style.setProperty('--fb', FLAVOURS[i].b); l.style.setProperty('--fi', FLAVOURS[i].ink); });
$('#surprise').addEventListener('click', () => pack(mixed(), 'A surprise, mixed for you.')); $('#empty').addEventListener('click', () => pack(packed(crate) ? crate.map(() => null) : crate, 'All yours to fill.'));
order.addEventListener('click', () => { if (order.getAttribute('aria-disabled') === 'true') count(); else count('Lovely choice. This is a concept site, so nothing was ordered or paid.'); }); count();
$$('a[href="#crate"]').forEach(a => a.addEventListener('click', e => { if (scene) { e.preventDefault(); const to = $('#crate'); if (to.inert) aim = to; else to.focus({ preventScroll: true }); goTo(LAST); } }));
$('a[href="#flavours"]').addEventListener('click', e => { if (scene) { e.preventDefault(); goTo(0); } });

// ---- start. The stills stand where the 3D cans will stand: the places in home.css follow #inArc in scene.js
const fresh = () => { measure(); scene?.fit(); ask(); };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', fresh); calm.addEventListener('change', () => { ask(); scene?.ask(); }); document.fonts.ready.then(fresh); fresh();
// ---- the pour. The name fills with what has really arrived and what has really been made: half for the files, by their size, half for the steps of the scene
const FILES = { 'fonts/gabarito.woff2': 34, 'img/can-rhubarb.webp': 36, 'vendor/three.core.min.js': 99, 'vendor/three.module.min.js': 85, 'scene.js': 20, 'shapes.js': 7, 'label.js': 7, 'wordmark.mjs': 1 }, KB = 289, SIPS = 56, marks = $$('.pour'), bar = $('.wait'); let got = 0, sips = 0;
const pour = () => { const full = Math.min(1, got / KB * 0.5 + sips / SIPS * 0.5); marks.forEach(e => e.style.setProperty('--pour', full.toFixed(3))); bar.setAttribute('aria-valuenow', Math.round(full * 100)); };
const upTo = to => { if (calm.matches || clamp((scrollY - top) / run) * LAST <= far) { far = to; return ask(); } let t = performance.now(); const roll = n => { if (goal !== to) return; far = Math.min(to, far + Math.min(50, Math.max(0, n - t)) / 1000 * 7); t = n; ask(); if (far < to) requestAnimationFrame(roll); }; goal = to; requestAnimationFrame(roll); }; let goal = 0; // someone who scrolled ahead sees the film run up to them, not jump
const poured = () => { upTo(LAST); body.classList.remove('pouring'); body.classList.add('ready'); bar.hidden = true; ask(); };
new PerformanceObserver(l => { for (const e of l.getEntries()) { for (const f in FILES) if (e.name.endsWith('/' + f)) { got += FILES[f]; delete FILES[f]; } } pour(); }).observe({ type: 'resource', buffered: true });
$$('.can').forEach(e => { const sharp = () => e.decode().then(() => { e.style.background = 'none'; }, () => {}); if (e.complete) sharp(); else e.addEventListener('load', sharp, { once: true }); }); // the sharp still is there, its blurred stand-in goes

const flat = why => { console.info('No 3D here, showing the still page.', why); scene = null; poured(); body.classList.remove('live'); body.classList.add('flat', 'night'); moves.forEach(m => { m.e.style.transform = ''; m.e.style.visibility = ''; }); steps.forEach(s => { s.e.inert = false; }); removeEventListener('scroll', ask); cancelAnimationFrame(raf); p = 0; tell = () => {}; print(); };
try {
  await $('.c0').decode().catch(() => {}); /* the first picture has the line to itself, then everything for the 3D is asked for at once */ for (const f in FILES) if (/js$/.test(f)) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: f }));
  const { Scene } = await import('./scene.js'), s = new Scene(canvas, { calm, first: now, sip: () => { sips++; pour(); } }); s.onlost = () => flat('The graphics card let go.'); s.onwhole = () => upTo(ROW); await s.ready; s.begin(now); s.onflavour = words; s.onplaced = point; scene = s; s.pack(crate); if (location.hash === '#crate') scrollTo({ top: top + run, behavior: 'instant' }); s.film(p, v); under = -1; tell(); body.classList.add('live'); ask();
  new IntersectionObserver(([e]) => s.show(e.isIntersecting)).observe(stage); document.addEventListener('visibilitychange', () => s.ask()); if (location.hash === '#still') window.scene = s; s.full.then(() => { if (!scene) return; body.classList.add('whole'); poured(); });
} catch (e) { flat(e); }
