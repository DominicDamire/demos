// Scrolling builds the watch: 0 is the finished watch, 1 to 6 are the steps, 7 is the finished watch again, to choose from.
import { Watch } from './watch.js';
import { WATCHES, FIRST, gbp } from './data.mjs';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const making = $('#making'), stage = $('.stage'), steps = $$('.step'), strip = $('.strip'), radios = $$('input[name=watch]'), LAST = steps.length - 1, REST = 0.24;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let watch, shown = 0, last = 0, raf = 0;

// where the scroll stands, 0 to LAST. Around every step the picture rests for a while, so there is time to read
let top = 0, run = 1; // read when the page changes size, never while scrolling
const measure = () => { const { offsetWidth: w, offsetHeight: h } = $('.view'), head = $('header').offsetHeight, k = Math.min((h - head) * 0.97 / 55.5, w * 0.95 / 43.5); whole = [6.4 * k / w, (10.6 * k - head) / h, 57 * k / Math.min(w, h)]; top = making.getBoundingClientRect().top + scrollY; run = making.offsetHeight - stage.offsetHeight; };
const aim = () => { const v = clamp((scrollY - top) / run) * LAST, i = Math.min(LAST - 1, Math.floor(v)), t = clamp((v - i - REST) / (1 - 2 * REST)); return i + t * t * (3 - 2 * t); };
const goTo = i => scrollTo({ top: top + run * i / LAST, behavior: calm.matches ? 'auto' : 'smooth' });
// the canvas has its own part of the stage, beside or above the words (home.css), and the close-ups fill it.
// The whole watch, at both ends, takes up 43.5 by 55.5 mm, and its dial is 3.2 mm right of and 5.3 mm above the middle of that: as large as fits under the header. k: pixels per mm
let whole = [0, 0, 0.8];
const room = p => { const ends = Math.max(1 - p, clamp(p - LAST + 1), 0); return [whole[0] * ends, whole[1] * ends, 1 + ends * (whole[2] - 1)]; };

const seen = steps.map(() => -1);
function tell(p) {
  steps.forEach((s, i) => { const d = p - i, o = clamp(1.18 - Math.abs(d) * 2.9); if (o === 0 && !seen[i]) return; seen[i] = o; s.style.opacity = o; s.style.transform = calm.matches ? '' : `translateY(${(-d * 48).toFixed(1)}px)`; s.style.visibility = o ? 'visible' : 'hidden'; s.inert = o < 0.5; });
  strip.style.setProperty('--done', (p / LAST).toFixed(4));
}
function draw(t = 0) {
  raf = 0; const to = calm.matches ? Math.round(aim()) : aim(), dt = last ? Math.min(0.1, (t - last) / 1000) : 0.016;
  shown = calm.matches || Math.abs(to - shown) < 0.0008 ? to : shown + (to - shown) * (1 - Math.exp(-dt * 9)); last = t; tell(shown);
  if (watch) { watch.place(...room(shown)); watch.making(shown); }
  if (shown !== to) ask(); else last = 0;
}
const fresh = () => { measure(); ask(); }, ask = () => { raf ||= requestAnimationFrame(draw); };

function choose(id) {
  const w = WATCHES.find(w => w.id === id); radios.forEach(r => { r.checked = r.value === id; });
  $('.which strong').textContent = w.name; $('.which span').textContent = w.short; $('.strip .price').textContent = gbp(w.price); watch?.set(w.look);
}
radios.forEach(r => r.addEventListener('change', () => choose(r.value)));
$$('[data-watch]').forEach(a => a.addEventListener('click', e => { if (document.body.classList.contains('still')) return; e.preventDefault(); choose(a.dataset.watch); goTo(LAST); }));

addEventListener('scroll', ask, { passive: true }); addEventListener('resize', fresh); calm.addEventListener('change', ask); measure(); draw();
const picked = radios.find(r => r.checked)?.value; // a browser may restore the choice after going back
try { watch = new Watch($('#watch')); await watch.ready; watch.drag(true); if (picked && picked !== FIRST.id) choose(picked); draw(); document.body.classList.add('live'); }
catch (e) {
  console.warn('No 3D here, showing the picture instead.', e); watch = undefined;
  removeEventListener('scroll', ask); removeEventListener('resize', fresh); calm.removeEventListener('change', ask); cancelAnimationFrame(raf);
  document.body.classList.add('still'); steps.forEach(s => { s.removeAttribute('style'); s.inert = false; });
}
