// The site under the shot of home.js. The scroll is a film of stops (data.mjs). The same stop gives the same picture, both ways: six of them are the flavours, and the scroll alone says which one it is.
import { FLAVOURS, BACKED, CANS, START, SCROLL, add, lift, packed, mixed, facts, MACRO, RING, WORLD, BACKS, ROW, LAST, FALL, STOPS, partOf, stopAt, chapter, stopOf, inWorld, flavourAt } from './data.mjs';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), root = document.documentElement, body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)');
// one tab and one shelf for each flavour
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }, press = (className, label, text) => { const b = make('button', { type: 'button', className }, text); if (label) b.setAttribute('aria-label', label); return b; };
$('.tabs ul').append(...FLAVOURS.map(f => make('li', {}, press('', '', f.name), make('p', {}, make('b', {}, f.taste), ` ${f.line}`, ...(f.idea ? [make('em', {}, 'Taste idea by 101 Solutions')] : [])))));
$('.shelf').append(...FLAVOURS.map(f => make('li', {}, make('h3', {}, f.name), press('less', `One ${f.name} less`, '\u2212'), make('output', {}, '0'), press('more', `One ${f.name} more`, '+'))));
root.style.setProperty('--n', FLAVOURS.length); root.style.setProperty('--long', SCROLL + 160); for (const e of $$('.backed')) e.textContent = BACKED.name;
const film = $('.film'), stage = $('.stage'), REST = 0.25, HOLD = 0.6, N = FLAVOURS.length; // REST: how much of a stage, at each end, stands still
let scene, p = 0, raf = 0, last = 0, top = 0, run = 1, W = 1, H = 1, now = 0, was = -1, gone = false, aim = null;
let far = MACRO; // the last stop the film may run to. The later parts are still being made: it waits by the grip, then at the line-up, and never shows a part that is not ready
const steps = $$('.step').map(e => ({ e, from: +e.dataset.at, to: +(e.dataset.to ?? e.dataset.at) })), tabs = $$('.tabs li button'), cards = $$('.fact'), lead = $('.lead'), wire = lead.querySelector('path'), dot = lead.querySelector('circle');
const box = e => { const a = e.getBoundingClientRect(), b = stage.getBoundingClientRect(); return { left: a.left - b.left, right: a.right - b.left, top: a.top - b.top, bottom: a.bottom - b.top }; };
const big = $('.fit'), name = big.firstElementChild, under = $('.two b');
function fit() { // the name fills its column, whatever the flavour is called
  big.style.fontSize = '100px'; big.style.fontSize = `${Math.min(big.parentElement.clientWidth / name.offsetWidth * 100, H * (W < H * 0.85 ? 0.13 : 0.27)).toFixed(1)}px`;
}
let clear = [], crack; function widths() { // where the words of each flavour end, and their top and bottom, in the scene's own measure: no fruit floats behind them
  const said = [name.textContent, under.textContent], tall = W < H * 0.85, end = e => { const r = document.createRange(); r.selectNodeContents(e); return (r.getBoundingClientRect().right - stage.getBoundingClientRect().left - W / 2) / H * 10; };
  crack = tall ? undefined : Math.max(...$$('.s8 h2 b').map(end)); clear = tall ? [] : FLAVOURS.map(f => { name.textContent = f.name; under.textContent = f.taste; fit(); return [name, under].map(e => { const { top, bottom } = box(e); return [end(e), (H / 2 - top) / H * 10, (H / 2 - bottom) / H * 10]; }); }); [name.textContent, under.textContent] = said;
}
function room() { // the words are laid out by the page. The cans take the height they leave
  if (!scene) return; const tall = W < H * 0.85, y = px => (H / 2 - px) / H * 10, head = box($('header')).bottom, tab = box($('.tabs ul')).top, low = q => Math.min(...$$(q).map(e => box(e).top));
  scene.room = { line: [y(box($('.s0 h1')).bottom + H * 0.015), y(box($('.s0 .low')).top - H * 0.02)], clear, crack, ring: [y(head + H * 0.01), y(low('.s2 h2') - H * 0.012)], world: [y(head), y(tall ? low('.s3 h2') - 6 : tab - 6)], back: [y(tall ? box($('.over h2')).bottom + 8 : Math.min(head, H * 0.07)), y(tall ? low('.fact h3') - 10 : H * 0.96)], open: [y(head), y(tall ? low('.s8 h2') : H)], row: [y(box($('.s9 h2')).bottom + H * 0.01), y(H * (tall ? 0.955 : 0.93))], crate: [y(tall ? box($('.said')).bottom + 4 : head), y((tall ? box($('.act')).top : box($('.shelf')).top) - 8)] }; scene.fit();
}
const measure = () => { top = film.getBoundingClientRect().top + scrollY; W = stage.offsetWidth; H = stage.offsetHeight; run = film.offsetHeight - H * (1 + HOLD); widths(); fit(); room(); };
const place = () => { const all = stopAt((scrollY - top) / run), v = Math.min(all, far); body.classList.toggle('waits', all > far + 0.3); if (calm.matches) return Math.round(v); const i = Math.min(STOPS - 1, Math.floor(v)), t = clamp((v - i - REST) / (1 - 2 * REST)); return i + (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2); };
const goTo = (i, soft = true) => scrollTo({ top: top + run * partOf(i) + 1, behavior: soft && !calm.matches ? 'smooth' : 'instant' });
function tell() { // the words slam in when their stage is near, and go before the next
  const at = Math.round(p); if (at === was) return; was = at; for (const s of steps) { const on = at >= s.from && at <= s.to; s.e.classList.toggle('on', on); s.e.inert = !on; if (on && s.e === aim) { aim = null; s.e.focus({ preventScroll: true }); } }
}
let stop = -1; function follow(at, t) { // the scroll came to another flavour. From above, or from the next flavour, it falls in
  const f = flavourAt(at), from = stop; stop = at; if (from < 0 || !scene || calm.matches) { scene?.slam(null); return f === now || set(f); } if (at === from || (f === flavourAt(from) && inWorld(at) === inWorld(from))) return;
  if (inWorld(at) && from < WORLD + N) { way = from < WORLD ? 1 : Math.sign(f - flavourAt(from)); fall(f, scene.slam(f, way, t), inWorld(from)); } else { scene.slam(null); still2(); if (f !== now) set(f); }
}
const set = i => scene ? scene.pick(i) : words(i);
function draw(t) { raf = 0; const at = place(), to = chapter(at), dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016; last = t; p = calm.matches || Math.abs(to - p) < 0.0008 ? to : p + (to - p) * (1 - Math.exp(-dt * 15)); follow(Math.round(at), t); tell(); scene?.film(p); if (p !== to) ask(); else last = 0; }
const ask = () => { if (!gone) raf ||= requestAnimationFrame(draw); }, fresh = () => { measure(); ask(); };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', fresh); calm.addEventListener('change', fresh); document.fonts.ready.then(fresh); measure(); ask();
for (const [q, i] of [['a[href="#flavours"]', RING], ['a[href="#crate"]', STOPS], ['a[href="#top"]', 0]]) $(q).addEventListener('click', e => { if (gone) return; e.preventDefault(); const to = i && $(q.slice(8, -2)); if (to) { if (to.inert) aim = to; else to.focus({ preventScroll: true }); } goTo(i, false); ask(); });

// the back of the can the film stops at is always the same one: the last of our own tastes
cards.forEach((c, n) => ['h3 b', '.amount span', '.why span'].forEach((q, k) => { c.querySelector(q).textContent = facts(BACKED)[n][k + 1]; }));
// ---- the flavours
let way = 1;
function words(i) { // the page takes the names, the figures and the colour of the flavour
  now = i; const f = FLAVOURS[i]; body.classList.toggle('idea', !!f.idea); root.style.setProperty('--a', f.a); root.style.setProperty('--b', f.b); root.style.setProperty('--say', f.say ?? f.b); for (const e of $$('[data-word]')) e.textContent = f[e.dataset.word];
  tabs.forEach((b, n) => b.setAttribute('aria-current', n === i));
  if (!calm.matches && !gone) for (const e of $$('.on.s2 :is(h2 b, p span)')) e.animate([{ transform: `translateX(${way * 40}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.16,1,.3,1)' });
  fit(); if (gone) print(); else room();
}
// The slam. The name falls as long as the can does and hits on the same frame (scene.slam says when the fall began). The old name stays till then
const kill = e => e.getAnimations().forEach(a => a.cancel()), still2 = () => { $('.s3').classList.remove('wait'); big.querySelector('.ghost')?.remove(); kill(name); };
function fall(i, t0, over) {
  if (over && !big.querySelector('.ghost')) { const g = name.cloneNode(true); g.className = 'ghost'; g.removeAttribute('data-word'); g.setAttribute('aria-hidden', 'true'); Object.assign(g.style, { fontSize: getComputedStyle(big).fontSize, top: `${name.offsetTop}px`, left: `${name.offsetLeft}px` }); big.append(g); }
  $('.s3').classList.toggle('wait', !over); kill(name); name.textContent = FLAVOURS[i].name; fit(); const how = { duration: FALL * 1000, easing: 'cubic-bezier(.33, 0, .67, .33)', fill: 'both' }, g = big.querySelector('.ghost'), way2 = box(big).bottom; // the easing is free fall
  const drop = name.animate(W < H * 0.85 ? [{ transform: 'scale(2.7)', opacity: 0 }, { opacity: 0, offset: 0.12 }, { opacity: 1, offset: 0.5 }, { transform: 'none' }] : [{ transform: `translateY(${-Math.round(way2)}px) rotate(${-3 * way}deg)` }, { transform: 'none' }], how); drop.startTime = t0;
  if (g) { kill(g); g.animate(W < H * 0.85 ? [{ opacity: 1 }, { opacity: 0, offset: 0.25 }, { opacity: 0 }] : [{ transform: 'none' }, { transform: 'none', offset: Math.max(0.3, 1 - name.offsetHeight * 0.8 / way2) }, { transform: 'scale(1.06, 0)' }], how).startTime = t0; } // the old name is crushed under the new one
}
function hit(i) { // the can is down: the page takes the colour, the old name is knocked out from under the new one, and the words jump with the floor
  still2(); words(i); const jump = (e, frames, duration) => e.animate(frames, { duration, easing: 'ease-out' });
  jump(name, [{ transform: 'scale(1.05, .8)' }, { transform: 'scale(1.05, .8)', offset: 0.14 }, { transform: 'scale(.985, 1.06)', offset: 0.42 }, { transform: 'scale(1.004, .985)', offset: 0.7 }, { transform: 'none' }], 320); for (const [e, d] of [[under, 26], [$('.s3 > p span'), 40]]) jump(e, [{ transform: `translateY(${d}px)`, opacity: 0 }, { transform: 'translateY(-7px)', opacity: 1, offset: 0.4 }, { transform: 'none' }], 300);
}
const choose = i => { way = Math.sign(i - now) || 1; if (!scene) return words(i); goTo(WORLD + i, false); ask(); }; // every way to pick a flavour goes to its place in the scroll
const step = d => choose(((scene ? flavourAt(stop) : now) + d + N) % N); // from the flavour on its way down, not the one it is about to knock out: two quick presses are two steps
tabs.forEach((b, i) => { b.style.setProperty('--f', FLAVOURS[i].a); b.addEventListener('click', () => choose(i)); });
$('.prev').addEventListener('click', () => step(-1)); $('.next').addEventListener('click', () => step(1));
const picking = () => scene && p > RING - 0.4 && p < WORLD + 0.4, ring = () => p < RING + 0.5, end = () => scene && p > LAST - 0.1, row = () => scene && (p < 0.25 || Math.abs(p - ROW) < 0.3);
addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && picking() && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); step(d); }
  // the lines of cans and the crate: the arrows walk from can to can, Enter or the space bar presses the one that is up
  if ((!row() && !end()) || e.metaKey || e.ctrlKey || e.altKey) return; const many = end() ? CANS : p < 1 ? N : START.filter(f => f !== null).length, has = i => !end() || crate[i] !== null; if (d) { e.preventDefault(); for (let k = 0; k < many; k++) { key = key < 0 ? (d > 0 ? 0 : many - 1) : (key + d + many) % many; if (has(key)) { scene.feel(key); return; } } }
  if (key >= 0 && has(key) && (e.key === 'Enter' || e.key === ' ') && (e.target === document.body || e.target === stage || e.target.tagName === 'CANVAS')) { e.preventDefault(); if (!e.repeat) end() ? take(key) : scene.feel(key, undefined, true); } });
addEventListener('keyup', e => { if (key >= 0 && row() && (e.key === 'Enter' || e.key === ' ')) scene.feel(key); });
let key = -1;
// drag the cans, or push them sideways on a trackpad: they follow, and settle on the nearest
const pitch = () => W * (W < H * 0.85 ? 0.5 : 0.24), spot = e => [e.clientX / W * 2 - 1, 1 - e.clientY / H * 2]; let held = null, grip = null, speed = 0, moved = 0, rest = 0, first = null;
const push = d => { first ??= [ring(), now]; if (first[0]) scene.drag(d); else { scene.tug = clamp(scene.tug + d, -0.6, 0.6); scene.ask(); } }; // among the cans the whole ring turns. A can that stands in its world only leans, and gives way to the next
function letGo(flick = 0, keep = true) { if (!first) return; const [turned, from] = first, d = scene.tug + flick; first = null; scene.tug = 0; const i = turned ? scene.drop(flick) : Math.abs(d) > 0.2 ? clamp(from - Math.sign(d), 0, N - 1) : from; if (i === from) scene.ask(); else if (keep) choose(i); else scene.pick(from); }
stage.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button, a, .shelf')) return; key = -1; if (end() || row()) { grip = [e.clientX, e.clientX, e.clientY, false]; scene.over(...spot(e), true); } else if (picking()) { held = [e.clientX, e.timeStamp]; speed = moved = 0; clearTimeout(rest); } else return; stage.setPointerCapture(e.pointerId); stage.classList.add('held'); });
stage.addEventListener('pointermove', e => {
  if (grip) { const d = e.clientX - grip[0]; grip[0] = e.clientX; if (!grip[3] && Math.hypot(e.clientX - grip[1], e.clientY - grip[2]) > (e.pointerType === 'mouse' ? 8 : 14)) grip[3] = true; if (grip[3] && end()) scene.spin(d / Math.min(W, 900) * 2.6); scene.over(...spot(e), true); } // the can under the finger is up, and the finger can walk on to the next. A hand that only trembles has not dragged
  else if (held) { const d = e.clientX - held[0], t = Math.max(1, e.timeStamp - held[1]); if (d) { speed = speed * 0.5 + d / t * 0.5; held = [e.clientX, e.timeStamp]; moved += Math.abs(d); way = -Math.sign(d); push(d / pitch()); } }
  else if (e.pointerType === 'mouse' && scene) { scene.look(...spot(e)); const on = !e.target.closest('button, a, .shelf'); key = -1; stage.classList.toggle('tap', on && (end() || row()) && scene.over(...spot(e)) >= 0); if (!on) scene.over(null); stage.classList.toggle('grab', on && (end() || picking())); }
});
stage.addEventListener('pointerleave', () => { if (!grip) scene?.over(null); });
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => {
  if (!grip && !held) return; stage.classList.remove('held'); const up = n === 'pointerup';
  if (grip) { const tap = up && !grip[3] && end(); grip = null; const i = scene.over(...(up ? spot(e) : [null])); if (tap && i >= 0) take(i); if (e.pointerType !== 'mouse') scene.over(null); return; }
  const flick = up && e.timeStamp - held[1] < 90 ? speed * 130 / pitch() : 0, tap = up && moved < 6; held = null; if (tap && ring()) { if (first) scene.drop(); first = null; choose((now + scene.onto(...spot(e)) + N) % N); } else letGo(flick, up);
});
stage.addEventListener('wheel', e => { if (!picking() || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); way = Math.sign(e.deltaX); push(clamp(-e.deltaX / pitch(), -0.6, 0.6)); clearTimeout(rest); rest = setTimeout(letGo, 110); }, { passive: false });
let drawn = ''; function point() { // the thin line from the words to the marked line on the can. The can never stands quite still, so the line follows it
  const n = clamp(Math.round(p) - BACKS, 0, 3), k = 1 - clamp((Math.abs(p - BACKS - n) - 0.1) / 0.22), at = k > 0 && scene.spotAt(['fruit', 'kick', 'sugars', 'caffeine'][n]); let s = '';
  if (at) { const c = box(cards[n].querySelector('h3 b')), x = at[0] - 12, y = at[1], way2 = W < H * 0.85 ? [[c.left + 2, c.top - 2], [c.left + 2, y], [x, y]] : [[c.right + 18, (c.top + c.bottom) / 2], [Math.max(c.right + 30, x - 70), (c.top + c.bottom) / 2], [x, y]]; s = way2.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(''); dot.setAttribute('cx', x.toFixed(1)); dot.setAttribute('cy', y.toFixed(1)); wire.style.strokeDashoffset = 1 - k; dot.style.opacity = clamp(k * 4 - 3); }
  if (s !== drawn) { drawn = s; lead.style.visibility = s ? 'visible' : 'hidden'; wire.setAttribute('d', s); }
}
let sheet; const print = async () => { const { panel } = await import('./print.js'); await document.fonts.load('900 40px Shoulders'); sheet ??= document.createElement('canvas'); panel(BACKED, 1.6, sheet);
  const g = sheet.getContext('2d'), d = g.getImageData(0, 0, sheet.width, sheet.height), q = d.data, hue = [1, 3, 5].map(i => parseInt(BACKED.a.slice(i, i + 2), 16)), base = [13, 13, 15]; // the print is drawn as inks: red is the flavour, green is white, blue is gloss black
  for (let i = 0; i < q.length; i += 4) { const [ink, white, gloss] = [q[i] / 255, q[i + 1] / 255, q[i + 2] / 255]; for (let j = 0; j < 3; j++) q[i + j] = base[j] * (1 - ink - white) + hue[j] * ink + 240 * white + 40 * gloss; } g.putImageData(d, 0, 0);
  sheet.setAttribute('role', 'img'); sheet.setAttribute('aria-label', `The back of the ${BACKED.name} can`); if (!sheet.parentNode) $('.over').append(sheet); };

// ---- the crate
let crate = START; const lots = $$('.shelf li'), squares = $$('.squares i'), said = $('.said');
function count(note = '') { // the page, the words and the 3D crate all show the same twelve places
  const n = packed(crate), left = CANS - n, off = (b, on) => b.setAttribute('aria-disabled', on); lots.forEach((l, i) => { const many = crate.filter(f => f === i).length; l.querySelector('output').value = many; off(l.querySelector('.less'), !many); off(l.querySelector('.more'), !left); });
  squares.forEach((s, i) => { s.style.background = crate[i] === null ? '' : FLAVOURS[crate[i]].a; }); off($('.none'), !n); said.innerHTML = `<b>${n}/${CANS}</b> `; said.append(note || (left ? `Room for ${left} more.` : 'Full.'));
}
const pack = (next, note) => { if (next === crate) return false; crate = next; scene?.pack(crate); count(note); return true; }, NAME = f => FLAVOURS[f].name;
const put = f => { if (!pack(add(crate, f), `${NAME(f)} in.${packed(crate) === CANS - 1 ? ' That’s the lot.' : ''}`)) count('No room. Lift one out first.'); }, take = i => pack(lift(crate, i), `${NAME(crate[i])} out.`);
lots.forEach((l, i) => { l.style.setProperty('--f', FLAVOURS[i].a); l.querySelector('.less').addEventListener('click', () => { const at = crate.lastIndexOf(i); if (at >= 0) take(at); }); l.querySelector('.more').addEventListener('click', () => put(i));
  l.addEventListener('focusin', e => { if (end() && e.target.matches(':focus-visible')) scene.feel(crate.lastIndexOf(i)); }); l.addEventListener('focusout', () => scene?.feel(-1)); }); // by keyboard, the can a button would take is the one that is up
$('.mix').addEventListener('click', () => pack(mixed(), 'Your problem now.')); $('.none').addEventListener('click', () => pack(packed(crate) ? crate.map(() => null) : crate, 'Empty. Start again.'));
count();

// ---- start. The shot in home.js runs in front while the scene is made behind it. handOver() is the one place where the shot hands over: its can becomes the can in the middle of the line, and the rest drop in beside it
const shot = $('body > main'), over = shot.classList.contains('done') ? Promise.resolve() : new Promise(ok => addEventListener('strike:over', ok, { once: true })), wait = ms => new Promise(ok => setTimeout(ok, ms));
let goal = 0; const upTo = to => { if (calm.matches || stopAt((scrollY - top) / run) <= far) { far = to; return ask(); } goal = to; let t = performance.now(); const roll = n => { if (goal !== to) return; far = Math.min(to, far + Math.min(50, Math.max(0, n - t)) / 1000 * 7); t = n; ask(); if (far < to) requestAnimationFrame(roll); }; requestAnimationFrame(roll); }; // someone who scrolled ahead sees the film run up to them, not jump
function handOver() { // the page opens
  if (root.classList.contains('in')) return; const hold = { seat: null }; dispatchEvent(new CustomEvent('strike:hold', { detail: hold })); root.classList.add('in'); $('#site').inert = false; measure(); const hash = { '#crate': STOPS, '#flavours': RING }[location.hash]; if (hash) goTo(hash, false);
  if (scene) { stop = -1; const at = place(); follow(Math.round(at)); scene.film(p = chapter(at)); tell(); scene.wake(); scene.enter(hash ? null : hold.seat); body.classList.add('live'); }
  shot.classList.add('away'); setTimeout(() => { dispatchEvent(new Event('strike:gone')); shot.remove(); }, calm.matches ? 0 : 240); ask(); dispatchEvent(new Event('site:open'));
}
const flat = why => { if (gone) return; console.info('No 3D here, showing the still page.', why?.message ?? why); gone = true; scene = null; body.classList.remove('live', 'waits'); body.classList.add('gone', 'whole'); steps.forEach(s => { s.e.classList.add('on'); s.e.inert = false; }); const photo = (name, lazy = true) => make('img', { alt: '', loading: lazy ? 'lazy' : 'eager', src: `art/${name}.webp` });
  $('.s0 h1').after(photo(W < H * 0.85 ? 'line-phone' : 'line', false)); tabs.forEach((b, i) => b.parentElement.append(photo(FLAVOURS[i].id))); words(now); over.then(handOver); };
try {
  for (const href of 'stage.js print.js box.js food.js ../knurl/shapes.js ../knurl/soft-light.js'.split(' ')) document.head.append(make('link', { rel: 'modulepreload', href }));
  if (!shot.classList.contains('live')) await Promise.race([over, new Promise(ok => new MutationObserver((_, m) => { if (shot.classList.contains('live')) { m.disconnect(); ok(); } }).observe(shot, { attributes: true }))]); // the shot has the machine to itself until its first picture is there
  const { Scene } = await import('./stage.js'), s = new Scene($('.stage > canvas'), { calm, asleep: true }); s.onlost = () => flat('The graphics card let go.'); s.onwhole = () => upTo(stopOf(ROW)); s.oncrate = () => { upTo(STOPS); body.classList.add('whole'); }; await s.ready;
  if (location.hash === '#still') window.scene = s; scene = s; s.onflavour = words; s.onhit = hit; s.onplaced = point; s.pack(crate); room();
  new IntersectionObserver(([e]) => s.show(e.isIntersecting)).observe(stage); document.addEventListener('visibilitychange', () => s.ask()); let all = false; s.full.then(() => { all = true; }, flat);
  let begun = false; over.then(() => { begun = true; }); if (!s.small) { await Promise.race([over, s.full.catch(() => {})]); for (let q = 0; all && scene && !begun && q <= LAST; q += 0.5) { s.look1(q); await new Promise(ok => { const c = new MessageChannel; c.port1.onmessage = ok; c.port2.postMessage(0); }); } } // while the film plays every chapter is drawn once unseen, so nothing is left to make in the middle of a scroll
  await over; if (!s.small) await Promise.race([s.full.catch(() => {}), wait(1000)]); // a slow machine: the can stands a moment longer, then the cans come in smoothly
  handOver();
} catch (e) { flat(e); }
