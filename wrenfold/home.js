// Scrolling builds the watch: 0 is the finished watch, 1 to 6 are the steps, 7 is the finished watch again, to choose from.
import { Watch } from './watch.js';
import { WATCHES, FIRST, gbp } from './data.mjs';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const making = $('#making'), stage = $('.stage'), steps = $$('.step'), radios = $$('input[name=watch]'), LAST = steps.length - 1, REST = 0.24;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const early = $('.early');
let watch, shown = 0, last = 0, raf = 0, near = 0, late = false; // near: where the watch stands. It is the same as shown, unless somebody scrolls on before the movement is ready

// where the scroll stands, 0 to LAST. Around every step the picture rests for a while, so there is time to read
let top = 0, run = 1; // read when the page changes size, never while scrolling
const measure = () => {
  const v = $('.view').getBoundingClientRect(), b = $('.bezel').getBoundingClientRect(), s = stage.getBoundingClientRect(); ring(b, s);
  // the whole watch, at both ends, is 40 by 54.2 mm. From the middle of its dial 30.6 of them go down, so there it may stand a little in front of the ring. k: pixels per mm
  const k = Math.min(b.height / 57.2, (v.width - 12) / 40.5), up = Math.max(0, 30.6 * k - b.height / 2 - Math.max(14, 0.06 * b.height)), short = Math.min(v.width, v.height), half = Math.min(b.width, b.height) / 2 - GAP;
  frame = { up: 2 * up / v.height, whole: 57 * k / short, macro: 2 * half / short * (b.height > b.width ? 1.12 : 1), x: (v.width - b.width) / 2 + GAP, y: (v.height - b.height) / 2 + GAP, r: half };
  glass = -1; top = making.getBoundingClientRect().top + scrollY; run = making.offsetHeight - stage.offsetHeight;
};
const aim = () => { const v = clamp((scrollY - top) / run) * LAST, i = Math.min(LAST - 1, Math.floor(v)), t = clamp((v - i - REST) / (1 - 2 * REST)); return i + t * t * (3 - 2 * t); };
const goTo = i => scrollTo({ top: top + run * i / LAST, behavior: calm.matches ? 'auto' : 'smooth' });
// The ring is the bezel of the page: round, or a tall oval in an upright window. It starts and ends at twelve, with a chapter at every mark.
// Inside it the close-ups are seen as through a loupe, and at both ends the glass opens up and the whole watch stands in front of it
const GAP = 9, TWELVE = 15, bezel = $('.bezel svg'), done = $('.done'), lens = $('.view'); let frame, length = 1, glass = -1;
const marks = steps.map((s, i) => { const b = document.createElement('button'), name = s.firstElementChild.textContent, tip = document.createElement('span'); b.type = 'button'; b.setAttribute('aria-label', name); tip.textContent = name; b.append(tip); const baton = document.createElementNS('http://www.w3.org/2000/svg', 'path'); baton.setAttribute('d', 'M0-9V9'); bezel.append(baton); b.addEventListener('click', () => goTo(i)); $('.marks').append(b); return [b, baton]; });
function ring({ width: w, height: h, left, top: t }, s) {
  const oval = o => { const r = Math.min(w, h) / 2 + o, a = `A${r} ${r} 0 0 1 `; return `M${w / 2} ${-o}H${w + o - r}${a}${w + o} ${r - o}V${h + o - r}${a}${w + o - r} ${h + o}H${r - o}${a}${-o} ${h + o - r}V${r - o}${a}${r - o} ${-o}Z`; };
  bezel.setAttribute('viewBox', `0 0 ${w} ${h}`); $('.line').setAttribute('d', oval(0)); done.setAttribute('d', oval(0)); $('.minutes').setAttribute('d', oval(6)); $('.minutes').setAttribute('pathLength', 240);
  length = done.getTotalLength(); done.setAttribute('stroke-dashoffset', -TWELVE);
  marks.forEach(([b, baton], i) => { // the button lies on top, its baton is drawn behind the watch
    const at = TWELVE + (length - 2 * TWELVE) * i / LAST, p = done.getPointAtLength(at), q = done.getPointAtLength(at + 1), o = done.getPointAtLength(at - 1);
    b.style.left = `${left - s.left + p.x}px`; b.style.top = `${t - s.top + p.y}px`; baton.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${Math.atan2(q.y - o.y, q.x - o.x) * 180 / Math.PI})`); b.classList.toggle('west', p.x < w / 2);
  });
}
const room = p => { const ends = Math.max(1 - p, clamp(p - LAST + 1), 0); return [0, frame.up * ends, frame.macro + ends * (frame.whole - frame.macro)]; };
function iris(p) {
  const o = clamp(Math.max(1 - 2.4 * p, 1 - 2.4 * (LAST - p))), c = 1 - o * o * (3 - 2 * o), { x, y, r } = frame;
  if (c === glass) return; glass = c; // nothing to change through all the close-ups
  lens.style.clipPath = c ? `inset(${y * c}px ${x * c}px round ${r * c}px)` : ''; lens.style.setProperty('--glass', c.toFixed(3)); watch?.loupe(x * c, y * c);
}

const seen = steps.map(() => -1); let chapter = -1;
function tell(p) {
  steps.forEach((s, i) => { const d = p - i, o = clamp(1.18 - Math.abs(d) * 2.9); if (o === 0 && !seen[i]) return; seen[i] = o; s.style.opacity = o; s.style.transform = calm.matches ? '' : `translateY(${(-d * 20).toFixed(1)}px)`; s.style.visibility = o ? 'visible' : 'hidden'; s.inert = o < 0.5; });
  done.setAttribute('stroke-dasharray', `${(length - 2 * TWELVE) * p / LAST} ${length * 2}`);
  if (Math.round(p) !== chapter) { chapter = Math.round(p); marks.forEach(([b, baton], i) => { baton.setAttribute('class', i === chapter ? 'baton now' : i < chapter ? 'baton past' : 'baton'); if (i === chapter) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); }
}
const head = $('header');
function draw(t = 0) {
  head.classList.toggle('over', scrollY > top + run + 40);
  raf = 0; const to = calm.matches ? Math.round(aim()) : aim(), dt = last ? Math.min(0.1, (t - last) / 1000) : 0.016;
  shown = calm.matches || Math.abs(to - shown) < 0.0008 ? to : shown + (to - shown) * (1 - Math.exp(-dt * 9)); last = t; tell(shown);
  if (!watch?.whole) { late = shown > 0; near = 0; } // the finished watch waits, then it comes after
  else if (late) { near += (shown - near) * (1 - Math.exp(-dt * 5)); late = !calm.matches && shown < LAST && Math.abs(shown - near) > 0.002; }
  if (!late) near = shown; iris(near); early.style.visibility = near > 0.1 ? 'hidden' : ''; // it may still be fading when somebody scrolls on
  if (watch) { watch.place(...room(near)); watch.making(near); }
  if (shown !== to || late && watch?.whole) ask(); else last = 0;
}
const fresh = () => { measure(); ask(); }, ask = () => { raf ||= requestAnimationFrame(draw); };

function choose(id) {
  const w = WATCHES.find(w => w.id === id); radios.forEach(r => { r.checked = r.value === id; });
  $('.which strong').textContent = w.name; $('.which span').textContent = w.short; $('.buy .price').textContent = gbp(w.price); watch?.set(w.look);
}
radios.forEach(r => r.addEventListener('change', () => choose(r.value)));
$$('[data-watch]').forEach(a => a.addEventListener('click', e => { if (document.body.classList.contains('still')) return; e.preventDefault(); choose(a.dataset.watch); goTo(LAST); }));

addEventListener('scroll', ask, { passive: true }); addEventListener('resize', fresh); calm.addEventListener('change', ask); measure(); draw();
const picked = radios.find(r => r.checked)?.value; // a browser may restore the choice after going back
try { watch = new Watch($('#watch')); draw(); await watch.ready; watch.drag(true); if (picked && picked !== FIRST.id) choose(picked); document.body.classList.add('live'); watch.full.then(ask, e => console.warn('The movement could not be made.', e)); }
catch (e) {
  console.warn('No 3D here, showing the picture instead.', e); watch = undefined;
  removeEventListener('scroll', ask); removeEventListener('resize', fresh); calm.removeEventListener('change', ask); cancelAnimationFrame(raf);
  document.body.classList.add('still'); steps.forEach(s => { s.removeAttribute('style'); s.inert = false; });
}
