// The home page: one ring is made as the visitor scrolls. #making is tall, its stage stays put, the scroll position is the only state.
import { Ring } from './ring.js';
import { FIRST, METALS, CUTS, priceOf, writeRing, gbp } from './data.mjs';
import { loading, stops } from './loading.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const making = $('#making'), stage = $('.stage', making), steps = $$('.step', making), bar = $('.strip'), menu = $('.top');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 899px)');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => x * x * (3 - 2 * x);
const LAST = steps.length - 1; // steps 0..7: as ring.making()
let choice = { ...FIRST }, ring = null, p = 0, aim = 0, then = 0, frame = 0;

// Every step rests for a little, the change happens between two rests
const REST = 0.22;
const at = () => {
  const s = clamp(-making.getBoundingClientRect().top / (making.offsetHeight - stage.offsetHeight)) * LAST, i = Math.min(LAST - 1, Math.floor(s));
  return i + ease(clamp((s - i - REST) / (1 - 2 * REST)));
};

// On a phone the ring stands above the words and gets the room they leave: the first and the last step say more than the others
const room = () => {
  if (!narrow.matches) return [0.4, 0.04, 0.8];
  if (innerWidth > innerHeight * 1.25) { const near = clamp(1 - Math.abs(p - 5)) * 0.2; return [0.34, 0.16 + near, 0.6 - near]; } // a phone on its side: words on the left, ring on the right, above the price bar
  const k = clamp(Math.min(p, LAST - p)), low = innerHeight < 720, least = innerHeight < 620, mix = (a, b) => a + (b - a) * k;
  const near = clamp(1 - Math.abs(p - 5)) * 0.15; // the camera goes close to the stone: without this the band would lie on the words
  if (least) return [0, mix(0.53, 0.32) + near * 1.33, mix(0.42, 0.64) - near * 1.33]; // an iPhone SE: its words are smaller too, see home.css
  return low ? [0, mix(0.45, 0.3) + near, mix(0.56, 0.66) - near] : [0, mix(0.35, 0.3) + near, mix(0.78, 0.82) - near];
};

// The menu gets a ground at the marks, where the band runs behind it, and at the end, before the price bar slides under it
const ground = () => menu.classList.toggle('ground', Math.abs(p - 6) < 0.7 || making.getBoundingClientRect().bottom < menu.offsetHeight + bar.offsetHeight + 40);
const tell = () => {
  steps.forEach((s, i) => { const d = p - i, on = clamp(1 - Math.abs(d) * 2.6); s.style.opacity = on; s.style.translate = calm.matches ? '' : `0 ${(-d * 46).toFixed(1)}px`; s.inert = on < 0.5; });
  stage.style.setProperty('--heat', clamp(1 - Math.abs(p - 2.55) * 1.7).toFixed(3));
  bar.style.setProperty('--done', (p / LAST).toFixed(4));
  ground();
};
const draw = now => {
  const dt = Math.min(0.12, (now - then) / 1000 || 0.016); then = now;
  p = calm.matches ? Math.round(aim) : Math.abs(aim - p) < 0.0005 ? aim : p + (aim - p) * (1 - Math.exp(-dt * 9)); // a wheel goes in jumps, the ring does not
  ring?.place(...room()); ring?.making(p); tell();
  frame = p === aim || calm.matches ? 0 : requestAnimationFrame(draw);
};
const go = () => { if (making.classList.contains('still')) return; ground(); aim = at(); if (!frame) { then = performance.now(); frame = requestAnimationFrame(draw); } };

const gold = new Map($$('[data-platinum]', making).map(e => [e, e.textContent]));
const say = () => {
  gold.forEach((words, e) => { e.textContent = choice.metal === 'platinum' ? e.dataset.platinum : words; });
  const sum = priceOf(choice);
  $('[data-ring-name]', bar).textContent = `${CUTS[choice.cut].name} diamond ring`;
  $('[data-ring-made]', bar).textContent = `${METALS[choice.metal].name}, ${choice.carat.toFixed(2)} ct`;
  $('[data-ring-price]', bar).textContent = gbp(sum.total);
  $$('[data-make]').forEach(a => { a.href = 'make.html?' + writeRing(choice); });
};
making.addEventListener('change', e => { choice = { ...choice, [e.target.name]: e.target.value }; ring?.set(choice); say(); });

addEventListener('scroll', go, { passive: true }); addEventListener('resize', go); calm.addEventListener('change', go);
say(); go();

// No WebGL: the picture stays and the words stand under it, one after another
const still = () => { making.classList.add('still'); steps.forEach(s => { s.removeAttribute('style'); s.inert = false; }); };
loading.to(0.5);
try {
  const first = new Ring($('#ring'), { quality: 'auto' });
  await first.ready; first.set(choice).place(...room()); await loading.each(stops(LAST, 3), q => first.making(q).draw()); // the whole making once, behind the loading screen
  ring = first; ring.set(choice); ring.place(...room()); ring.making(p); ring.draw(); making.classList.add('live'); loading.done($('#ring'));
} catch (e) { loading.done(); console.warn(e); still(); }
