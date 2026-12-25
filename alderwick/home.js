// The home page: one suit is made as the visitor scrolls. #making is tall, its stage stays put, the scroll position is the only state.
import { CLOTHS, FIRST, STORY, gbp, seat, shade } from './data.mjs';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const making = $('#making'), stage = $('.stage'), top_ = $('.top'), words = $('.words'), steps = $$('.step'), tabs = $$('[data-go]'), form = $('#visit form'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => x * x * (3 - 2 * x), LAST = steps.length - 1, REST = 0.13;
let cloth = null, p = 0, aim = 0, then = 0, frame = 0, here = -1, f = 0, held = true; // p: the words. f: the film, held back until it is built that far

// every chapter rests a little, the making happens between two rests
const road = () => (making.offsetHeight - stage.offsetHeight) * 0.965; // the last picture stands still for the rest
// every chapter has a road of its own length (data.mjs), so a long move is not a fast one
const ROADS = STORY.slice(1).map(s => s.road), ALL = ROADS.reduce((a, b) => a + b); making.style.setProperty('--roads', ALL);
const at = () => { let w = clamp(-making.getBoundingClientRect().top / road()) * ALL, i = 0; while (i < LAST - 1 && w > ROADS[i]) w -= ROADS[i++]; return i + clamp((w / ROADS[i] - REST) / (1 - 2 * REST)); };
const tell = () => {
  steps.forEach((s, i) => { const d = p - i, on = ease(clamp((d + 0.88) / 0.08)) * ease(clamp((0.12 - d) / 0.08)); s.style.opacity = on.toFixed(3); s.inert = on < 0.5; }); // the words come as soon as the work begins
  const now = Math.round(p); if (now !== here) { here = now; tabs.forEach((b, i) => (i === now ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'))); }
  stage.style.setProperty('--done', (p / LAST).toFixed(4)); stage.style.setProperty('--band', shade(p).toFixed(3));
};
const rise = () => stage.style.setProperty('--rise', `${stage.clientHeight - words.offsetTop}px`); addEventListener('resize', rise); document.fonts.ready.then(rise); // how high the words stand, so the dark behind them reaches as far
const run = (a, b, dt) => (Math.abs(b - a) < 0.0005 ? b : a + Math.sign(b - a) * Math.min(Math.abs(b - a), Math.max(Math.abs(b - a) * (1 - Math.exp(-dt * 8)), dt * 0.12))); // a wheel goes in jumps, the cloth does not. The last bit runs at an even pace, so the sharp picture comes soon
const draw = now => {
  const dt = Math.min(0.12, Math.max(0, now - then) / 1000 || 0.016); then = now;
  p = calm.matches ? Math.round(aim) : run(p, aim, dt);
  const goal = Math.min(p, cloth?.reach ?? 0); f = !held ? p : calm.matches ? Math.floor(goal) : run(f, goal, dt); if (held && cloth?.reach === LAST && f === p) held = false;
  film(); tell(); frame = (p === aim && f === goal) || calm.matches ? 0 : requestAnimationFrame(draw);
};
const film = () => cloth?.place(...seat(f, stage.clientWidth, stage.clientHeight)).making(f); // the words have the lower part of the window, so the picture stands a little higher
const go = () => { top_.classList.toggle('clear', !making.classList.contains('still') && making.getBoundingClientRect().bottom > top_.offsetHeight); if (making.classList.contains('still')) return; aim = at(); if (!frame) { then = performance.now(); frame = requestAnimationFrame(draw); } };
addEventListener('scroll', go, { passive: true }); addEventListener('resize', go); calm.addEventListener('change', go); go();

// the names in the picture, each with a thin line to its part. Where there is no room the last ones in data.mjs are left out
const names = $$('[data-marks]').map(box => ({ n: +box.dataset.marks, box, tags: Object.fromEntries($$('span', box).map(e => [e.dataset.id, e])) })), wires = $('.marks svg');
const LEAD = { 3: 0.8, 4: 0.16, 5: 0.6, 7: 0.3, 9: 0.2 }; // how long before the rest a chapter may name its parts: as soon as each has come to its place
const BOARD = { forepart: 'left', side: 'left', back: 'left', under: 'left', top: 0, flap: 0, collar: 0, facing: 1, welt: 1 }; // the pattern in a wide picture: over it, under it, or left of the piece
const CROWD = ['top', 'flap', 'collar', 'welt']; // a phone on its side has no room over and under the pieces: these four go without a name there, their cards still say it
const TALL = { forepart: 0, top: 0, flap: 0, collar: 0 }; // in a tall one: these on the left, the others on the right
const name = () => {
  let lines = ''; for (const { n, box, tags } of names) {
    const d = f - n, on = Math.abs(p - f) > 0.1 ? 0 : ease(clamp((0.1 - d) / 0.06)) * ease(clamp((d + (LEAD[n] ?? 0.1)) / 0.06)); box.style.opacity = on; if (!on) continue;
    const W = box.clientWidth, H = box.clientHeight, wide = W >= H, rows = [1, 2, 5, 6, 8].includes(n) || (n < 5 ? wide : !wide), pad = 20, gap = rows ? 14 : 6, room = `${W} ${H}`, ids = Object.keys(tags), at = cloth.marks(n).filter(([id]) => tags[id]);
    const near = !rows && wide ? H * 0.43 : 1e4; // beside the coat, not out at the edge of a wide picture
    if (n === 3 && wide && W > 900) { box.style.opacity = 0; continue; } // on a big picture the names printed on the card can be read
    if (box.room !== room) { box.room = room; number(n, box, false); box.top = top_.offsetHeight; }
    const T = box.top + 4, B = words.offsetTop + steps[n].offsetTop - 20, from = rows ? pad : T, till = rows ? W - pad : B; // free of the head and of the words
    const wire = (q, x, y) => { q.e.style.cssText = `visibility:visible;opacity:${q.lit};transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }, thread = (q, a) => { if (!q.lit) return; const l = 'M' + [a, ...[...q.via].reverse(), [q.x, q.y]].map(v => v.map(c => c.toFixed(1))).join('L'); lines += `<g opacity="${(on * q.lit).toFixed(3)}"><path class="dark" d="${l}"/><path d="${l}"/><circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="3"/></g>`; };
    const plan = () => {
      const pts = at.map(([id, x, y, lit, via]) => ({ id, k: ids.indexOf(id), e: tags[id], x, y, lit, via, w: tags[id].offsetWidth, h: tags[id].offsetHeight })).filter(q => (rows || !wide || W > 420 || q.w < W / 2 - H * 0.32 - pad) && !(n === 3 && wide && H < 460 && !box.classList.contains('short') && CROWD.includes(q.id))), beside = n === 3 && wide ? pts.filter(q => BOARD[q.id] === 'left') : [], rest = pts.filter(q => !beside.includes(q));
      const size = q => (rows ? q.w : q.h), full = row => row.reduce((a, q) => a + size(q) + gap, -gap) > till - from;
      const mid = rest.reduce((a, q) => a + (rows ? q.y : q.x), 0) / rest.length, line = n === 5 && !full(rest), side = q => (n === 3 ? (wide ? BOARD[q.id] : TALL[q.id] ?? 1) : +(!line && (n === 5 ? !(q.k % 2) : (rows ? q.y : q.x) > mid))); // the layers are named in one line if there is room
      return { size, full, pts, beside, sides: [0, 1].map(s => rest.filter(q => side(q) === s)) }; };
    let now = plan(); if ((n === 3 || n === 5) && (now.sides.some(now.full) || (!rows && W < 300) || (n === 3 && wide && (H < 300 || now.beside.some(q => q.x - q.w < 34)))) && !box.classList.contains('short')) { number(n, box, true); now = plan(); }
    const { size, full, pts, beside, sides } = now; for (const id of ids) tags[id].style.visibility = 'hidden';
    if (n === 3 && box.classList.contains('short')) { for (const q of pts) wire(q, q.x - q.w / 2 + (q.via.length || beside.includes(q) ? 13 : 0), q.y - q.h / 2); continue; } // a number lies on its piece and needs no line
    for (const q of beside) { const x = q.x - q.w - 22, y = q.y - q.h / 2; wire(q, x, y); thread(q, [x + q.w + 5, q.y]); }
    for (const side of [0, 1]) {
      const to = q => (rows ? (q.via.at(-1)?.[0] ?? q.x) : (q.via.at(-1)?.[1] ?? q.y)), row = sides[side].sort((a, b) => a.k - b.k);
      while (full(row)) row.pop(); row.sort((a, b) => to(a) - to(b));
      let end = from; for (const q of row) { q.s = Math.max(end, to(q) - size(q) / 2); end = q.s + size(q) + gap; } end = till; for (const q of [...row].reverse()) { q.s = Math.min(q.s, end - size(q)); end = q.s - gap; }
      for (const q of row) { const x = rows ? q.s : side ? Math.min(W - pad - q.w, W / 2 + near) : Math.max(pad, W / 2 - near - q.w), y = rows ? (side ? B - q.h : T) : q.s; wire(q, x, y); const ay = q.via.at(-1)?.[1] ?? q.y; if (rows && n !== 3 && (side ? ay > y : ay < y + q.h)) continue; /* the name already lies on its part or just past it: a line would run back through the name, or up into the head */ thread(q, rows ? [Math.min(x + q.w - 6, Math.max(x + 6, to(q))), side ? y - 3 : y + q.h + 3] : [side ? x - 5 : x + q.w + 5, y + q.h / 2]); }
    }
  }
  wires.innerHTML = lines;
};
// chapters 3 and 5, no room for the words: only their numbers stand in the picture, and the text beside it has the key
const number = (n, box, short) => { box.classList.toggle('short', short); steps[n].classList.toggle('short', short); };

// one choice of cloth for the film, the ledger and the form
const pick = id => {
  const c = CLOTHS.find(x => x.id === id) ?? FIRST; cloth?.set(c.id); const put = (k, t) => $$(`[data-${k}]`).forEach(e => { e.textContent = t; }); put('name', c.name); put('kind', c.kind); put('weight', `${c.weight} g a metre`); put('price', gbp(c.price)); put('woven', c.woven);
  form.elements.cloth.value = c.id;
};
const chosen = () => $('.tile :checked').value;
$('#cloths fieldset').addEventListener('change', e => pick(e.target.value)); pick(chosen()); // a browser may bring the old choice back after a reload
// go to the rest of a chapter. The jump is at once, the camera then runs there through all that lies between
const visit = i => (making.classList.contains('still') ? steps[i].scrollIntoView() : scrollTo({ top: making.offsetTop + Math.ceil(road() * ROADS.slice(0, i).reduce((a, b) => a + b, 0) / ALL), behavior: 'instant' }));
tabs.forEach((b, i) => b.addEventListener('click', () => visit(i)));
$('[data-watch]').addEventListener('click', e => { if (making.classList.contains('still')) return; e.preventDefault(); visit(2); });

// the form is part of the concept: it checks what you typed and sends nothing
const day = form.elements.day, d = new Date(); day.min = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
form.addEventListener('submit', e => { e.preventDefault(); const bad = $$(':invalid', form).find(x => x.name); $('[role=status]', form).textContent = bad ? `Please check this one: ${bad.labels[0].firstChild.textContent.toLowerCase()}.` : 'Thank you. This is a concept site, so nothing was sent.'; bad?.focus(); });

// without WebGL the picture stays and the words stand one after another
const still = () => { top_.classList.remove('clear'); cancelAnimationFrame(frame); making.classList.add('still'); making.classList.remove('live'); steps.forEach(s => { s.removeAttribute('style'); s.inert = false; }); };
// the thin line under the head: half of it is the code coming in, by the byte, half is the film being built and compiled. Nothing in it is timed
const bar = $('.load'), load = (k, text) => { const n = Math.floor(k * 100); stage.style.setProperty('--load', k.toFixed(3)); bar.lastElementChild.textContent = n; bar.setAttribute('aria-valuenow', n); if (text) bar.firstElementChild.textContent = text; bar.classList.toggle('on', k < 1); };
const fetchAll = async () => {
  const files = JSON.parse(bar.dataset.files), all = Object.values(files).reduce((a, b) => a + b); let got = 0;
  await Promise.all(Object.keys(files).map(async f => { const r = (await fetch(f)).body.getReader(); for (;;) { const { done, value } = await r.read(); if (done) return; got += value.length; load(Math.min(1, got / all) / 2); } }));
};
try {
  const pic = $('.plate img'); load(0); await (pic.complete || new Promise(ok => { pic.onload = pic.onerror = ok; })); // the picture first, then the film
  await fetchAll().catch(() => {}); // import() below then finds the files at hand, or fetches them itself
  let part = 0.5; const { Cloth } = await import('./cloth.js'); cloth = new Cloth($('#cloth'), { onload: k => { load(1 - part + k * part); if (k === 1) part = 1; if (making.classList.contains('live')) go(); } }); addEventListener('lost', still); making.addEventListener('lost', still); window.alderwick = cloth; cloth.drawn = name;
  pick(chosen()); film(); await cloth.ready; making.classList.add('live'); go();
} catch (e) { console.warn('No live film:', e.message); cloth = null; still(); }
