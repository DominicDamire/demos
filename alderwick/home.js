// The home page: one suit is made as the visitor scrolls. #making is tall, its stage stays put, the scroll position is the only state.
import { CLOTHS, FIRST, STORY, gbp } from './data.mjs';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const making = $('#making'), stage = $('.stage'), steps = $$('.step'), strip = $('.strip'), form = $('#visit form'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => x * x * (3 - 2 * x), LAST = steps.length - 1, REST = 0.13;
let cloth = null, p = 0, aim = 0, then = 0, frame = 0;

// every chapter rests a little, the making happens between two rests
const road = () => (making.offsetHeight - stage.offsetHeight) * 0.965; // the last picture stands still for the rest
// every chapter has a road of its own length (data.mjs), so a long move is not a fast one
const ROADS = STORY.slice(1).map(s => s.road), ALL = ROADS.reduce((a, b) => a + b); making.style.setProperty('--roads', ALL);
const at = () => { let w = clamp(-making.getBoundingClientRect().top / road()) * ALL, i = 0; while (i < LAST - 1 && w > ROADS[i]) w -= ROADS[i++]; return i + clamp((w / ROADS[i] - REST) / (1 - 2 * REST)); };
const tell = () => {
  steps.forEach((s, i) => { const d = p - i, on = ease(clamp((d + 0.88) / 0.08)) * ease(clamp((0.12 - d) / 0.08)); s.style.opacity = on.toFixed(3); s.inert = on < 0.5; }); // the words come as soon as the work begins
  stage.style.setProperty('--done', (p / LAST).toFixed(4));
};
const draw = now => {
  const dt = Math.min(0.12, (now - then) / 1000 || 0.016); then = now;
  p = calm.matches ? Math.round(aim) : Math.abs(aim - p) < 0.0005 ? aim : p + (aim - p) * (1 - Math.exp(-dt * 8)); // a wheel goes in jumps, the cloth does not
  cloth?.making(p); tell(); frame = p === aim || calm.matches ? 0 : requestAnimationFrame(draw);
};
const go = () => { if (making.classList.contains('still')) return; aim = at(); if (!frame) { then = performance.now(); frame = requestAnimationFrame(draw); } };
addEventListener('scroll', go, { passive: true }); addEventListener('resize', go); calm.addEventListener('change', go); go();

// the names in the picture: each stands at the edge of the plate, with a thin line to its part. Where there is no room the last ones in data.mjs are left out
const names = $$('[data-marks]').map(box => ({ n: +box.dataset.marks, box, tags: Object.fromEntries($$('span', box).map(e => [e.dataset.id, e])) })), wires = $('.marks svg');
const LEAD = { 3: 0.8, 4: 0.16, 5: 0.6, 7: 0.3, 9: 0.2 }; // how long before the rest a chapter may name its parts: as soon as each has come to its place
const name = () => {
  let lines = ''; for (const { n, box, tags } of names) {
    const d = p - n, on = ease(clamp((0.1 - d) / 0.06)) * ease(clamp((d + (LEAD[n] ?? 0.1)) / 0.06)); box.style.opacity = on; if (!on) continue;
    const W = box.clientWidth, H = box.clientHeight, wide = W >= H, rows = [1, 2, 5, 6, 8].includes(n) || (n < 5 ? wide : !wide), pad = 12, gap = rows ? 14 : 6, room = `${W} ${H}`, ids = Object.keys(tags), at = cloth.marks(n).filter(([id]) => tags[id]);
    if (box.room !== room) { box.room = room; number(n, box, false); }
    const plan = () => {
      const pts = at.map(([id, x, y, lit]) => ({ k: ids.indexOf(id), e: tags[id], x, y, lit, w: tags[id].offsetWidth, h: tags[id].offsetHeight })), long = rows ? W : H, size = q => (rows ? q.w : q.h), full = row => row.reduce((a, q) => a + size(q) + gap, pad * 2 - gap) > long;
      const mid = pts.reduce((a, q) => a + (rows ? q.y : q.x), 0) / pts.length, line = n === 5 && !full(pts), side = q => +(!line && (n === 5 ? !(q.k % 2) : (rows ? q.y : q.x) > mid)); // the layers are named in one line if there is room
      return { long, size, full, pts, sides: [0, 1].map(s => pts.filter(q => side(q) === s)) }; };
    let now = plan(); if ((n === 3 || n === 5) && (now.sides.some(now.full) || (!rows && W < 300)) && !box.classList.contains('short')) { number(n, box, true); now = plan(); }
    const { long, size, full, pts, sides } = now; for (const q of pts) q.e.style.visibility = 'hidden';
    for (const side of [0, 1]) {
      const to = q => (rows ? q.x : q.y), row = sides[side].sort((a, b) => a.k - b.k);
      while (full(row)) row.pop(); row.sort((a, b) => to(a) - to(b));
      let end = pad; for (const q of row) { q.s = Math.max(end, to(q) - size(q) / 2); end = q.s + size(q) + gap; } end = long - pad; for (const q of [...row].reverse()) { q.s = Math.min(q.s, end - size(q)); end = q.s - gap; }
      for (const q of row) { const x = rows ? q.s : side ? W - pad - q.w : pad, y = rows ? (side ? H - pad - q.h : pad) : q.s; q.e.style.cssText = `visibility:visible;opacity:${q.lit};transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (!q.lit) continue; const a = rows ? [Math.min(x + q.w - 6, Math.max(x + 6, q.x)), side ? y - 3 : y + q.h + 3] : [side ? x - 5 : x + q.w + 5, y + q.h / 2], l = `M${a.map(v => v.toFixed(1))}L${q.x.toFixed(1)} ${q.y.toFixed(1)}`; lines += `<g opacity="${(on * q.lit).toFixed(3)}"><path class="dark" d="${l}"/><path d="${l}"/><circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="3"/></g>`; }
    }
  }
  wires.innerHTML = lines;
};
// chapters 3 and 5, no room for the words: only their numbers stand in the picture, and the text beside it has the key
const number = (n, box, short) => { box.classList.toggle('short', short); steps[n].classList.toggle('short', short); };

// one choice of cloth for the film, the strip and the form
const pick = id => {
  const c = CLOTHS.find(x => x.id === id) ?? FIRST; cloth?.set(c.id); const put = (k, t) => $$(`[data-${k}]`).forEach(e => { e.textContent = t; }); put('name', c.name); put('kind', c.kind); put('weight', `${c.weight} g a metre`); put('good', c.good); $('[data-price]').textContent = gbp(c.price); $('[data-woven]').textContent = c.woven;
  form.elements.cloth.value = c.id; document.documentElement.style.setProperty('--cloth', c.colour.warp[0]); document.documentElement.style.setProperty('--silk', c.colour.silk);
};
const chosen = () => $('.tile :checked').value;
$('.tiles').addEventListener('change', e => pick(e.target.value)); pick(chosen()); // a browser may bring the old choice back after a reload
$('[data-watch]').addEventListener('click', e => { if (making.classList.contains('still')) return; e.preventDefault(); scrollTo({ top: making.offsetTop + road() * (ROADS[0] + ROADS[1]) / ALL, behavior: 'instant' }); });

// the form is part of the concept: it checks what you typed and sends nothing
const day = form.elements.day, d = new Date(); day.min = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
form.addEventListener('submit', e => { e.preventDefault(); const bad = $$(':invalid', form).find(x => x.name); $('[role=status]', form).textContent = bad ? `Please check this one: ${bad.labels[0].firstChild.textContent.toLowerCase()}.` : 'Thank you. This is a concept site, so nothing was sent.'; bad?.focus(); });

// without WebGL the picture stays and the words stand one after another
const still = () => { cancelAnimationFrame(frame); making.classList.add('still'); making.classList.remove('live'); steps.forEach(s => { s.removeAttribute('style'); s.inert = false; }); };
try {
  const { Cloth } = await import('./cloth.js'); cloth = new Cloth($('#cloth')); addEventListener('lost', still); making.addEventListener('lost', still); window.alderwick = cloth; cloth.drawn = name;
  pick(chosen()); cloth.making(p); await cloth.ready; making.classList.add('live');
} catch (e) { console.warn('No live film:', e.message); cloth = null; still(); }
