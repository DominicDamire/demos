// The scroll is a film of nine stages, 0 to 8. The same place in the scroll gives the same picture, both ways.
import { FLAVOURS, SLOTS, next, told } from './data.mjs';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), root = document.documentElement, body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)');
const film = $('.film'), stage = $('.stage'), LAST = 8, REST = 0.27, HOLD = 0.6; // REST: how much of a stage, at each end, stands still
body.classList.remove('flat');
let scene, p = 0, raf = 0, last = 0, top = 0, run = 1, now = -1, was = -1, gone = false;
const steps = $$('.step').map(e => ({ e, from: +e.dataset.at, to: +(e.dataset.to ?? e.dataset.at) })), names = $$('.s3 li button'), jump = matchMedia('(prefers-reduced-motion: no-preference)');
const measure = () => { top = film.getBoundingClientRect().top + scrollY; run = film.offsetHeight - stage.offsetHeight * (1 + HOLD); };
const place = () => { const v = clamp((scrollY - top) / run) * LAST; if (calm.matches) return Math.round(v); const i = Math.min(LAST - 1, Math.floor(v)), t = clamp((v - i - REST) / (1 - 2 * REST)); return i + (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2); };
const goTo = (i, soft = true) => scrollTo({ top: top + run * i / LAST + 1, behavior: soft && jump.matches ? 'smooth' : 'instant' });
function tell() { // the words slam in when their stage is near, and go before the next
  const at = Math.round(p); if (at !== was) { was = at; for (const s of steps) { const on = at >= s.from && at <= s.to; s.e.classList.toggle('on', on); s.e.inert = !on; } }
  const f = clamp(at - 3, 0, 3); if (f !== now) { now = f; root.style.setProperty('--a', FLAVOURS[f].a); names.forEach((b, i) => b.setAttribute('aria-current', i === f)); }
}
function draw(t) { raf = 0; const to = place(), dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016; last = t; p = calm.matches || Math.abs(to - p) < 0.0008 ? to : p + (to - p) * (1 - Math.exp(-dt * 15)); tell(); scene?.film(p); if (p !== to) ask(); else last = 0; }
const ask = () => { if (!gone) raf ||= requestAnimationFrame(draw); }, fresh = () => { measure(); scene?.fit(); ask(); };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', fresh); calm.addEventListener('change', fresh); measure(); ask();
names.forEach((b, i) => b.addEventListener('click', () => goTo(i + 3)));
for (const [q, i] of [['a[href="#flavours"]', 3], ['a[href="#four"]', LAST], ['a[href="#top"]', 0]]) $(q).addEventListener('click', e => { if (gone) return; e.preventDefault(); goTo(i, false); p = place(); ask(); });

// ---- the four
let pack = [...SLOTS], locked = false; const slots = $$('.slots button'), lock = $('.lock'), said = $('.said');
function count(note = '') { slots.forEach((b, i) => { const f = FLAVOURS[pack[i]]; b.textContent = f.name; b.style.setProperty('--f', f.a); b.setAttribute('aria-label', `Can ${i + 1}: ${f.name}. Change it`); }); lock.textContent = locked ? 'Open it' : 'Lock it'; lock.setAttribute('aria-pressed', locked); said.textContent = note; }
function change(i) { if (locked) { locked = false; scene?.lock(false); } pack = next(pack, i); scene?.pack(pack); count(`${FLAVOURS[pack[i]].name} in.`); }
slots.forEach((b, i) => b.addEventListener('click', () => change(i)));
lock.addEventListener('click', () => { locked = !locked; scene?.lock(locked); count(locked ? `Locked: ${told(pack)}. Not for sale, sorry.` : 'Open.'); }); count();
let grip = null; const spot = e => [e.clientX / stage.offsetWidth * 2 - 1, 1 - e.clientY / stage.offsetHeight * 2], end = () => p > LAST - 0.2;
stage.addEventListener('pointerdown', e => { if (!scene || !end() || e.button || e.target.closest('button, a')) return; grip = [e.clientX, 0]; scene.held = true; stage.setPointerCapture(e.pointerId); stage.classList.add('held'); });
stage.addEventListener('pointermove', e => { if (grip) { const d = e.clientX - grip[0]; grip = [e.clientX, grip[1] + Math.abs(d)]; if (grip[1] > 6) scene.spin(d / Math.min(innerWidth, 900) * 3.2); } else if (scene && e.pointerType === 'mouse') { scene.look(...spot(e)); stage.classList.toggle('grab', end() && !e.target.closest('button, a')); } });
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => { if (!grip) return; const tap = grip[1] <= 6 && n === 'pointerup'; grip = null; scene.held = false; stage.classList.remove('held'); if (tap) { const i = scene.pick(...spot(e)); if (i >= 0) change(i); } });

// ---- start. The still is there first; the line at the top is half files that have really come, half steps of the scene that are really made
const still = $('.still'), img = still.querySelector('img'), bar = $('.load'), STEPS = 35, FILES = ['three.core.min.js', 'three.module.min.js', 'scene.js', 'shapes.js', 'label.js']; let files = 0, made = 0;
const told2 = () => { const k = Math.min(1, files / FILES.length * 0.5 + made / STEPS * 0.5); bar.style.setProperty('--done', k.toFixed(3)); bar.setAttribute('aria-valuenow', Math.round(k * 100)); };
new PerformanceObserver(l => { for (const e of l.getEntries()) if (FILES.some(f => e.name.endsWith('/' + f))) files++; told2(); }).observe({ type: 'resource', buffered: true });
const flat = why => { if (gone) return; console.info('No 3D here, showing the still page.', why?.message ?? why); gone = true; scene = null; body.classList.remove('live'); body.classList.add('gone', 'ready'); bar.hidden = true; steps.forEach(s => { s.e.classList.add('on'); s.e.inert = false; }); root.style.setProperty('--a', FLAVOURS[0].a); names.forEach((b, i) => { b.style.setProperty('--f', FLAVOURS[i].a); }); $('.s7').append($('.cans')); $$('.cans img').forEach((e, i) => { e.src = e.dataset.src; names[i].parentElement.append(e.cloneNode()); }); };
try {
  await img.decode().then(() => still.classList.add('sharp'), () => {}); // the first picture has the line to itself, then everything for the 3D is asked for at once
  for (const f of ['vendor/three.core.min.js', 'vendor/three.module.min.js', 'scene.js', 'shapes.js', 'label.js']) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: f }));
  const { Scene } = await import('./scene.js'), s = new Scene($('canvas'), { calm, step: () => { made++; told2(); } }); s.onlost = () => flat('The graphics card let go.'); await s.ready;
  if (location.hash === '#still') { window.scene = s; window.made = made; } scene = s; if (['#four', '#flavours'].includes(location.hash)) goTo(location.hash === '#four' ? LAST : 3, false); p = place(); s.film(p); s.pack(pack); tell(); made = STEPS; files = FILES.length; told2(); body.classList.add('live', 'ready'); if (p < 0.5) s.burst(0.9); setTimeout(() => { bar.hidden = true; }, 600);
  new IntersectionObserver(([e]) => s.show(e.isIntersecting)).observe(stage); document.addEventListener('visibilitychange', () => s.ask());
} catch (e) { flat(e); }
