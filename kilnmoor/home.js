// The home page: one pot is made as the visitor scrolls. #making is tall, its stage stays put, the scroll position is the only state.
import { FIRST, PIECES, GLAZES, MAKING, potName, heightOf, gbp } from './data.mjs';
import { loading, stops } from './loading.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const making = $('#making'), stage = $('.stage', making), steps = $$('.step', making), bar = $('.strip'), menu = $('.top'), poster = $('.poster', making);
const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-aspect-ratio: 0.9999)');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => x * x * (3 - 2 * x);
const LAST = steps.length - 1; // steps 0..8: as pot.making()
let choice = { ...FIRST }, pot = null, heatAt = () => 0, p = 0, aim = 0, then = 0, frame = 0, said = null, shown = -1;

// Every step rests for a little, the change happens between two rests. The drying, the dip and the fires take longer: SPAN
const REST = 0.2, SPAN = [1.3, 1, 1.5, 1.4, 2, 1.8, 1.7, 1.9], ALL = SPAN.reduce((a, b) => a + b);
const at = () => {
  let s = clamp(-making.getBoundingClientRect().top / Math.max(1, making.offsetHeight - stage.offsetHeight)) * ALL, i = 0;
  while (i < LAST - 1 && s > SPAN[i]) s -= SPAN[i++];
  return i + ease(clamp((s / SPAN[i] - REST) / (1 - 2 * REST)));
};

// Which words are up: each step has its own stretch of p, so the words always say what the pot is doing
const TURN = [0.3, 1.2, 2.2, 3.15, 4.27, 5.05, 6.3, 7.68], stepAt = q => { const i = TURN.findIndex(t => q < t); return i < 0 ? LAST : i; };

// Where the pot stands. In a window on its side: right of the words, from edge to edge. In one that stands up: above the heading. #pot covers that part of the stage (home.css), the soft strip on its left lies under the words, only shadow and glow may go there
let tops = [], soft = 0, W = 1, H = 1, head = 0; // read once, so scrolling never makes the browser lay the page out again
const measure = () => {
  const c = $('#pot'), box = c.getBoundingClientRect(), all = stage.getBoundingClientRect(); head = box.top - all.top; W = c.clientWidth; H = c.clientHeight; soft = narrow.matches ? 0 : steps[0].offsetWidth - (box.left - all.left);
  tops = steps.map(s => s.firstElementChild.offsetTop - head - 2);
};
// x, y in halves of the canvas, how much of its shorter side the shown size fills, the line the pot must stay right of, and how high the picture is
const room = () => {
  let h = H;
  if (narrow.matches) {   // the floor of the picture moves from one step's words to the next one's, by way of the higher of the two
    let i = TURN.findIndex(t => p < t + 0.15); if (i < 0) i = LAST;
    const t = i < LAST ? clamp((p - TURN[i] + 0.15) / 0.3) * 2 : 0, a = tops[i], b = tops[Math.min(LAST, i + 1)], m = Math.min(a, b); h = t < 1 ? a + (m - a) * ease(t) : m + (b - m) * ease(t - 1);
  }
  const k = h / H * Math.min(1, (W - soft) / h / 0.72) / Math.min(1, W / H);   // 0.72: narrower than this and the wheel would not fit
  return [soft / W, 1 - h / H, k, soft ? 2 * (soft + 10) / W - 1 : -99, h];
};
const hang = () => { const [x, , k, , h] = room(), left = stage.clientWidth - W / 2 + x * W / 2, top = head + h / 2; stage.style.setProperty('--cx', `${left.toFixed(1)}px`); stage.style.setProperty('--cy', `${top.toFixed(1)}px`); poster.style.cssText = `left: ${left.toFixed(1)}px; top: ${top.toFixed(1)}px; height: ${Math.round(k * Math.min(W, H))}px`; }; // the picture stands where the live pot will

const put = () => { const [x, y, k, keep, h] = room(); if (narrow.matches) stage.style.setProperty('--floor', `${h.toFixed(1)}px`); pot?.place(x, y, k, keep).making(p); };
const strip = () => {
  const now = MAKING.findLast(m => m[0] <= p); if (now === said) return; said = now;
  const [, words, size] = now, cm = Math.round(heightOf(choice.shape) * size);
  $('[data-name]', bar).textContent = potName(choice);
  $('[data-made]', bar).textContent = words ? words + (size ? `, ${cm} cm` : '') : `${cm} cm tall`;
  $('[data-price]', bar).textContent = gbp(PIECES.find(q => q.shape === choice.shape).price);
};
const tell = () => {
  const now = stepAt(p); if (now !== shown) { shown = now; steps.forEach((s, i) => { s.classList.toggle('on', i === now); s.inert = i !== now; }); }   // words are there or not, never half (.on in home.css)
  const heat = heatAt(p), foot = making.getBoundingClientRect().bottom;
  const dark = ease(clamp((heat - 0.02) / 0.3)); // the room goes dark well before the fire is at its height, so the words are never grey on grey
  stage.style.setProperty('--heat', dark.toFixed(3)); menu.classList.toggle('hot', dark > 0.42); stage.classList.toggle('hot', dark > 0.42); menu.classList.toggle('ground', foot < innerHeight * 0.9);
  bar.style.setProperty('--done', (p / LAST).toFixed(4)); strip();
};
const draw = now => {
  const dt = clamp((now - then) / 1000 || 0.016, 0, 0.12); then = now;
  p = calm.matches ? Math.round(aim) : Math.abs(aim - p) < 0.0005 ? aim : p + (aim - p) * (1 - Math.exp(-dt * 9)); // a wheel goes in jumps, the pot does not
  put(); tell();
  frame = p === aim || calm.matches ? 0 : requestAnimationFrame(draw);
};
const go = () => { if (making.classList.contains('still')) return; aim = at(); if (!frame) { then = performance.now(); frame = requestAnimationFrame(draw); } };

making.addEventListener('change', e => {
  choice = { ...choice, glaze: e.target.value }; pot?.set(choice); said = null; strip(); measure();
  $('[data-powder]', making).textContent = GLAZES[choice.glaze].powder;
  $('.step:last-of-type h2', making).textContent = `Out comes ${GLAZES[choice.glaze].word}`;
});
addEventListener('scroll', go, { passive: true }); addEventListener('resize', () => { measure(); hang(); go(); }); document.fonts.ready.then(() => { measure(); hang(); go(); }); calm.addEventListener('change', go);
measure(); p = calm.matches ? Math.round(at()) : at(); hang(); tell(); go();

// No WebGL: the picture stays and the words stand under it, one after another
loading.to(0.45);
try {
  const { Pot, heatAt: fire } = await import('./pot.js'), first = new Pot($('#pot'));
  await first.ready; heatAt = fire; loading.to(0.65); await loading.until(first.fired); await loading.each(stops(LAST, 4), q => first.making(q).draw()); // the whole making once, behind the loading screen
  pot = first; pot.set(choice).turn(true).drag(true); put(); pot.draw(); making.classList.add('live'); tell(); loading.done($('#pot'));
} catch (e) { loading.done(); console.warn(e); cancelAnimationFrame(frame); frame = 0; making.classList.add('still'); poster.removeAttribute('style'); steps.forEach(s => { s.inert = false; }); }
