// The home page: the tower goes up as the visitor scrolls, then the same tower is where a floor is picked.
// The scroll position is the only state of the story; the floor is the only state of the picker, and says which kind of flat it is.
import { Tower, level } from './tower.js';
import { SITE, FLOORS, GARDENS, FLATS, SPEC, flatOn, nearest, floorsOf, priceOf, walkLink, gbp } from './data.mjs';
import { loading, stops } from './loading.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, making = $('#making'), steps = $$('.step'), canvas = $('#building');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), stacked = matchMedia('(max-aspect-ratio: 4/5) and (min-width: 701px) and (max-width: 1199px), (max-aspect-ratio: 3/5) and (max-width: 700px)'); // the same rule as in home.css: words under the picture only when the window is upright
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = x => x * x * (3 - 2 * x);
const LAST = steps.length - 1, REST = 0.2; // steps 0..6, and 7 is the picker. Every step rests a little
let house = null, flying = false, p = 0, aim = 0, then = 0, frame = 0, pick = { floor: 24, id: '' }, shown = 0;
let mouse = null, moved = false, early = false; // where a mouse last was; whether the page has scrolled since; whether somebody pointed at the finished tower before scrolling on to the picker
const open = () => p > 6.4 || early;

const at = () => {
  const h = innerHeight, run = making.offsetHeight - h, y = -making.getBoundingClientRect().top;
  if (y > run) return LAST + ease(clamp((y - run) / h));
  const s = clamp(y / run) * LAST, i = Math.min(LAST - 1, Math.floor(s)); return i + ease(clamp((s - i - REST) / (1 - 2 * REST)));
};
// where the tower stands: a third of the way across, or right of the middle in an upright window, between the lift and the words. Read once per resize, from the top of the stage: it may have been scrolled away
const stage = $('.stage'), sheet = $('.sheet'), bar = $('.top'); let free = null;
const measure = () => {
  const past = root.classList.contains('past'); root.classList.remove('past'); // the menu as it is over the picture
  const w = canvas.clientWidth, h = canvas.clientHeight, up = stage.getBoundingClientRect().top, box = (s, y = up) => { const r = (s.nodeType ? s : $(s)).getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top - y, bottom: r.bottom - y }; }, top = box('.top', 0), wide = !stacked.matches, gap = Math.min(w, h) * 0.02, left = box('.count').right + gap;
  const was = root.classList.contains('picking'); root.classList.add('picking'); const whole = box('.finder'); root.classList.toggle('picking', was); // the finder as it will be when it is open
  const words = box(steps[2]), from = box('.lift').right + gap, low = box('.count').bottom + gap, head = Math.max(words.bottom + gap, low), pit = !wide ? [from, low, w - gap, words.top - gap] : h - head > h * 0.45 ? [from, head, box('.finder').left - gap, h - gap * 2] : [from, low, words.left - gap, h - gap]; // the hole in the ground is wide and flat: it goes under the number, and under the words where there is room
  root.classList.toggle('past', past);
  return Object.assign([box('.step'), whole].map(words => {
    const right = wide ? words.left - gap : w - gap, need = Math.min(h * 0.17, (right - left) / 2), mid = clamp(w * (wide ? 0.36 : 0.57), left + need, right - need), half = Math.min(mid - left, right - mid), under = top.left < mid + need;
    return { box: [mid - half, under ? top.bottom + gap * 1.4 : gap * 1.5, mid + half, wide ? h - gap * 2 : words.top - gap], under };
  }), { pit, rest: { left: box('.lift').right + 8, right: (wide ? whole.left : w) - 8, top: 8, bottom: (wide ? h : whole.top) - 8, count: box('.count'), menu: top } }); // rest: what the label on the tower may use
};
const room = () => { free ||= measure(); const k = ease(clamp((p - LAST) / (stacked.matches ? 0.4 : 1))); // upright, the tower is out of the way before the finder grows up to it
  const d = ease(clamp(1.25 - Math.abs(p - 2) * 1.5)); return [...free[0].box.map((x, i) => mix(mix(x, free[1].box[i], k), free.pit[i], d)), !stacked.matches]; };
const count = $('.count'), lift = $('.lift'), told = new Map(), put = (el, k, v) => { if (told.get(k) !== v) { told.set(k, v); el.style.setProperty(k, v); } };
const NAMES = ['Ground', 'Drawing', 'Piles', 'Core', 'Floors', 'Glass', 'Lights']; // the stops of the lift, seven floors apart, one for each chapter
const tell = () => {
  steps.forEach((s, i) => { // a chapter's words stay solid until the next ones take their place
    const d = p - i, on = i === LAST && early ? 0 : clamp((i === LAST && d > 0 ? 0.28 - d : 0.5 - Math.abs(d)) / 0.06), k = `o${i}`; if (told.get(k) !== on) { told.set(k, on); s.style.opacity = on; s.style.visibility = on ? 'visible' : 'hidden'; s.inert = on < 0.5; } });
  const { night } = Tower.mood(p), picking = open(), at = early ? pick.floor : mix(Math.min(p, LAST) * 7, pick.floor, ease(clamp((p - 6.2) / 0.7))), n = Math.round(at);
  put($('.car'), '--car', (at / 42).toFixed(4));
  if (told.get('n') !== n) { told.set('n', n); $('b', count).textContent = n || 'G'; $('span', count).textContent = n ? 'Floor' : 'Ground'; }
  const stop = Math.min(LAST, Math.round(p)); if (told.get('stop') !== stop) { told.set('stop', stop); $$('a', lift).forEach((a, i) => (i === stop ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'))); }
  root.classList.toggle('dusky', night > 0.5); root.classList.toggle('picking', picking); $('#floor').disabled = !picking;
  root.classList.toggle('past', sheet.getBoundingClientRect().top <= bar.offsetTop + bar.offsetHeight);
};
const draw = now => {
  const dt = clamp((now - then) / 1000 || 0.016, 0, 0.12); // on a busy machine the first frame's time can be earlier than the scroll that asked for it: never step backwards
  then = now;
  p = calm.matches ? Math.round(aim) : Math.abs(aim - p) < 0.0006 ? aim : p + (aim - p) * (1 - Math.exp(-dt * 9)); // a wheel goes in jumps, the building does not
  if (early && (p < 5.9 || p > 6.4)) early = false;
  house?.place(...room()).making(p); light(); tell();
  frame = p === aim || calm.matches ? 0 : requestAnimationFrame(draw); if (!frame && moved) { moved = false; under(); }
};
const go = () => { if (flying || root.classList.contains('nogl')) return; aim = at(); if (!frame) { then = performance.now(); frame = requestAnimationFrame(draw); } };
addEventListener('scroll', () => { moved = true; go(); }, { passive: true }); const anew = () => { free = null; go(); }; addEventListener('resize', anew); calm.addEventListener('change', go); stacked.addEventListener('change', anew); document.fonts?.ready.then(anew);
$('[data-start]').addEventListener('click', () => scrollTo({ top: stopAt(1) }));
stage.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && e.target.getBoundingClientRect().bottom > sheet.getBoundingClientRect().top) scrollTo({ top: $('#flats').offsetTop }); }); // from the keyboard, back to something the sheet covers
const stopAt = i => making.offsetTop + (making.offsetHeight - innerHeight) * i / LAST;
lift.insertAdjacentHTML('afterbegin', NAMES.map((n, i) => `<a href="#making" style="--at:${(i / LAST).toFixed(4)}"><span class="glass">${n}</span></a>`).join(''));
lift.addEventListener('click', e => { const a = e.target.closest('a'); if (a) { e.preventDefault(); scrollTo({ top: stopAt($$('a', lift).indexOf(a)) }); } });

// ---- the picker
const light = (ms = 350) => { const n = open() ? pick.floor : 0; if (n !== shown) { shown = n; house?.floor(n, calm.matches ? 0 : ms); tell(); } if (n) house?.room(pick.id); };
const plan = ({ plan: f }) => { // the plan of the walk-through itself, the same way up as in its corner: the main windows at the top
  const box = (x0, y0, x1, y1, c) => `<rect class="${c}" x="${x0}" y="${y0}" width="${+(x1 - x0).toFixed(2)}" height="${+(y1 - y0).toFixed(2)}"/>`, out = f.rooms.find(r => r.out), left = out ? out.x0 : 0;
  const line = f.rooms.map(r => box(r.x0, r.z0, r.x1, r.z1, r.out ? 'deck' : 'inner')).join(''), gaps = f.openings.map(o => { const a = o.c - o.w / 2, b = o.c + o.w / 2, [p, q] = o.at, c = o.glaze ? 'pane' : 'gap', e = o.glaze ? 0.1 : 0; return o.entry ? '' : o.axis === 'z' ? box(a, p + e, b, q - e, c) : box(p + e, a, q - e, b, c); }).join('');
  return `<svg viewBox="${left - 0.35} -.35 ${Math.max(f.w - left, 13) + 0.7} 8.7" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${box(-0.3, -0.3, f.w + 0.3, f.d + 0.3, 'wall')}${line}${gaps}</svg>`;
};
const fits = () => { const n = $('form [name=floor]'); n.setCustomValidity(flatOn(+n.value) ? '' : 'not there'); }; // the floor says which flat it is, so only a floor without flats is wrong
$('.kinds').innerHTML = Object.entries(FLATS).map(([id, f]) => `<button type="button" data-id="${id}" aria-label="${f.name}, floors ${floorsOf(id)}">${f.short}</button>`).join('');
const step = by => FLOORS[FLOORS.indexOf(pick.floor) + by]; // the next floor with flats: it steps over the gardens
const say = () => {
  const id = flatOn(pick.floor), f = FLATS[id], r = $('#floor'); r.value = pick.floor; r.setAttribute('aria-valuetext', `Floor ${pick.floor}, ${f.name}`); $$('[data-by]').forEach(b => { b.disabled = !step(+b.dataset.by); });
  if (id !== pick.id) { pick.id = id; $('.drawing').innerHTML = plan(f); $('[data-name]').textContent = f.name; $$('.kinds button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id)); $$('.zone').forEach(z => z.classList.toggle('on', z.dataset.id === id)); }
  $('.floors output').textContent = `Floor ${pick.floor}`; $('.facts').innerHTML = `<b>${f.area} m²</b> ${f.aspect}. ${Math.round(level(pick.floor))} metres up.`;
  $('[data-more]').textContent = `Floor ${pick.floor}`; $('[data-price]').textContent = gbp(priceOf(id, pick.floor)); $('[data-walk]').href = walkLink(id, pick.floor);
  $('form [name=flat]').value = id; $('form [name=floor]').value = pick.floor; fits(); $$('.board li').forEach(li => { $('a', li).href = walkLink(li.dataset.id, nearest(pick.floor, FLATS[li.dataset.id].floors)); });
};
const choose = (n, ms) => { over = 0; pick.floor = n; say(); light(ms); tell(); label(); };
const jump = e => { const b = e.target.closest('[data-id]'); if (b) choose(FLATS[b.dataset.id].floors[0], 600); }; // up or down to where that kind of flat begins
$('.kinds').addEventListener('click', jump);
$('#floor').addEventListener('input', e => { const n = nearest(+e.target.value); if (n !== pick.floor) choose(n, 220); else say(); }); $('.floors').addEventListener('click', e => { const b = e.target.closest('[data-by]'); if (b) choose(step(+b.dataset.by)); });

// ---- the tower is the control. Point at a floor and it lights; click it and you go in. With a finger: tap to light, tap again to go in, or slide up and down it
let held = null, yaw = 0, over = 0, again = false, touch = matchMedia('(pointer: coarse)').matches, dwell = 0; // over: a storey without flats that you point at
stage.insertAdjacentHTML('beforeend', `<div class="zones" aria-hidden="true">${Object.entries(FLATS).map(([id, f]) => `<i class="zone" data-id="${id}"><span>${f.short}<small>${floorsOf(id).replace(' to ', '\u2013')}</small></span></i>`).join('')}</div><i class="lead"></i><a class="tag glass" tabindex="-1" aria-hidden="true"></a>`); // for the eye and the pointer only: the finder says the same to everyone else
const tag = $('.tag'), lead = $('.lead'), zones = $$('.zone'); let tw = 0, th = 0; $('.zones').addEventListener('click', jump);
const label = () => {
  const n = over || pick.floor, f = FLATS[pick.id]; tag.classList.toggle('none', !!over); if (over) tag.removeAttribute('href'); else tag.href = walkLink(pick.id, n);
  tag.innerHTML = over ? `<p><b>${n < 3 ? 'Ground' : `Floor ${n}`}</b> <span>${n < 3 ? 'Lobby' : 'Garden'}</span></p><p><em>No flats here</em></p>` : `<p><b>Floor ${n}</b> <span>${f.short}</span></p><p><span>${gbp(priceOf(pick.id, n))}</span> <em>${touch ? (again ? 'Tap again to walk in' : 'Tap to walk in') : 'Click to walk in'}</em></p>`;
  tw = 0; ride();
};
const pin = (el, k, v) => { if (el[`_${k}`] !== v) el.style[k] = el[`_${k}`] = v; }; // write only what moved
const ride = () => { // after every frame the label rides beside the light, and the names of the four parts stand along the other side
  if (!house || !open() || flying) return; const { rest: r } = free ||= measure(), W = house.mark(level(3), level(43) - 0.2), f = over ? house.mark(level(over), level(over + 1)) : house.mark(), mid = (f[1] + f[3]) / 2, gap = 22;
  const right = r.right - W[2] > 262; if (told.get('side') !== right) { told.set('side', right); stage.classList.toggle('leftward', !right); tw = 0; } if (!tw) { tw = tag.offsetWidth; th = tag.offsetHeight; }
  const x = right ? W[2] + gap : Math.max(r.left, W[0] - gap - tw), meets = b => x < b.right + 6 && x + tw > b.left - 6, top = Math.max(r.top, meets(r.count) ? r.count.bottom + 8 : 0, meets(r.menu) ? r.menu.bottom + 8 : 0), y = clamp(mid - th / 2, top, r.bottom - th);
  const names = right ? W[0] - 12 - 74 > r.left : W[2] + 12 + 54 < Math.min(r.right, W[1] < r.menu.bottom ? r.menu.left : 1e4), tight = !right && x + tw > W[0] - 4; if (told.get('fit') !== `${names} ${tight}`) { told.set('fit', `${names} ${tight}`); stage.classList.toggle('nameless', !names); stage.classList.toggle('tight', tight); } // a very small window: no room beside the tower, the finder says it all
  pin(tag, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`); const x0 = right ? f[2] : f[0], dx = (right ? x : x + tw) - x0, dy = clamp(mid, y + 14, y + th - 14) - mid; pin(lead, 'transform', `translate(${x0.toFixed(1)}px,${mid.toFixed(1)}px) rotate(${Math.atan2(dy, dx).toFixed(3)}rad) scaleX(${Math.hypot(dx, dy).toFixed(1)})`);
  zones.forEach((z, i) => { const on = FLATS[z.dataset.id].floors, s = house.mark(level(on[0]), level(on.at(-1) + 1)); pin(z, 'transform', `translate(${(right ? W[0] - 12 : W[2] + 12).toFixed(1)}px,${(s[1] + 2).toFixed(1)}px)`); pin(z, 'height', `${(s[3] - s[1] - 4).toFixed(1)}px`); });
};
const point = n => { if (!n) { if (over) { over = 0; label(); } } else if (flatOn(n)) { if (n !== pick.floor || over) choose(n, 220); } else if (n !== over) { over = n; label(); } canvas.style.cursor = n && flatOn(n) ? 'pointer' : ''; };
// the scroll can bring the tower under a mouse that lies still: light that floor without waiting for it to move. And the tower is finished one chapter before the picker, so there it answers too
const under = () => { if (mouse && !held && !flying && house && document.elementFromPoint(...mouse) === canvas) aimAt(...mouse); };
const aimAt = (x, y) => { const n = house.hit(x, y); if (p < 6.5 && !early) { if (p < 5.9 || p > 6.4 || !flatOn(n) || stacked.matches) return 0; early = true; } point(n); light(); return n; };
addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; }, { passive: true, capture: true });
canvas.addEventListener('touchstart', e => { if (p > 6.5 && e.touches.length === 1 && house?.hit(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault(); }, { passive: false }); // a finger that starts on the tower is for the floors; anywhere else it scrolls the page as always
canvas.addEventListener('pointerdown', e => {
  if ((p < 6.5 && !early) || e.button || !house) return; const n = house.hit(e.clientX, e.clientY), f = house.mark(); touch = e.pointerType === 'touch';
  held = { x: e.clientX, y: e.clientY, t: e.timeStamp, yaw, n, from: pick.floor, way: '', lit: !over && n > 0 && Math.abs(e.clientY - canvas.getBoundingClientRect().top - (f[1] + f[3]) / 2) <= Math.max(12, (f[3] - f[1]) / 2) }; canvas.setPointerCapture(e.pointerId); // lit: on the lit floor, or as near as a finger can be told to
  if (flatOn(n)) { house.room(flatOn(n)); fetchAll(flatOn(n)); }
});
canvas.addEventListener('pointermove', e => {
  if (!held) { if (p > 5.9 && house && e.pointerType !== 'touch') { if (touch) { touch = false; label(); } const n = aimAt(e.clientX, e.clientY); clearTimeout(dwell); if (flatOn(n) && !calm.matches) dwell = setTimeout(() => fetchAll(flatOn(n)), 400); } return; }
  const dx = e.clientX - held.x, dy = e.clientY - held.y; if (!held.way && Math.hypot(dx, dy) > (touch ? 9 : 6)) held.way = held.n && Math.abs(dy) > Math.abs(dx) ? 'floors' : 'turn';
  if (held.way === 'turn') house.turn(yaw = clamp(held.yaw - dx * 0.25, -50, 14)); else if (held.way && (!touch || e.timeStamp - held.t > 140)) { const n = house.hit(held.x, e.clientY); if (n) { again = true; point(n); } }
});
canvas.addEventListener('pointerup', e => {
  const h = held; held = null; if (!h) return; const dy = e.clientY - h.y, ms = e.timeStamp - h.t;
  if (!h.way) { if (touch ? h.lit : flatOn(h.n)) { if (!touch) point(h.n); enter(); } else { again ||= h.n > 0; point(h.n); } }
  else if (h.way === 'floors' && touch && ms < 400 && Math.abs(dy) > 50 && Math.abs(dy) / ms > 0.7) { choose(h.from); scrollBy({ top: clamp(-dy / ms * 500, -innerHeight, innerHeight) }); } // a flick is somebody on the way down the page, not choosing
  else if (over) point(0);
});
canvas.addEventListener('click', e => { if (p < 5.9 || p > 6.4 || early || flying || !house) return; const n = house.hit(e.clientX, e.clientY); if (!flatOn(n)) return; touch = e.pointerType === 'touch'; again = true; choose(n); scrollTo({ top: $('#flats').offsetTop }); }); // a tap on the finished tower goes on to the picker with that floor lit
canvas.addEventListener('pointercancel', () => { held = null; }); canvas.addEventListener('pointerleave', e => { clearTimeout(dwell); if (!held && e.pointerType !== 'touch') point(0); }); // a lifted finger also leaves: what it tapped stays named
addEventListener('keydown', e => { // up, down and Enter while the tower is there to pick from. Past the last floor the arrows scroll the page again
  const by = { ArrowUp: 1, ArrowDown: -1 }[e.key], on = document.activeElement, slider = on?.id === 'floor'; if ((!by && e.key !== 'Enter') || (p < 6.9 && !early) || flying || !house || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || sheet.getBoundingClientRect().top < innerHeight * 0.6) return;
  if (!slider && on?.matches('input, select, textarea') || (!by && on?.matches('a, button'))) return; const n = by && step(by); if (by && !n && !slider) return; e.preventDefault(); if (!by) enter(); else if (n) choose(n, 220);
});

// ---- the flat you are about to walk into: its picture for the window, and its files, fetched while you point, press and fly so that walk.html finds them in the browser's cache
let list = null; const asked = new Set(), linkOf = e => e.target.closest?.('a[href^="walk.html"]'), flatOf = a => new URL(a.href).searchParams.get('flat');
const fetchAll = async id => {
  if (asked.has(id) || navigator.connection?.saveData) return; asked.add(id);
  try { const small = matchMedia('(pointer: coarse)').matches || innerWidth < 700, all = (await (list ||= fetch('assets/arrive/files.json').then(r => r.json())))[id].filter(f => !small || !f.endsWith('/view-far.webp')); await Promise.all(Array.from({ length: 6 }, async () => { while (all.length) await fetch(all.shift()).then(r => r.arrayBuffer()); })); } catch { asked.delete(id); /* walk.html fetches for itself */ }
};
for (const k of ['pointerover', 'pointerdown']) document.addEventListener(k, e => { const a = linkOf(e); if (!a || !house || calm.matches || (k === 'pointerover' && e.pointerType !== 'mouse')) return; house.room(flatOf(a)); fetchAll(flatOf(a)); });

// ---- walking inside: fly to the window of that flat, then let walk.html carry on from there. Only for a plain click or tap; every other way of following the link stays a link
document.addEventListener('click', e => { const a = linkOf(e); if (!a || !house || calm.matches || e.button || !e.detail || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); walkIn(a.href); });
const enter = () => { house.press(); tag.classList.add('press'); walkIn(walkLink(pick.id, pick.floor)); }; // from the tower itself, or Enter
const walkIn = async href => {
  if (flying) return; if (calm.matches) { location.href = href; return; } flying = true; cancelAnimationFrame(frame); frame = 0; root.classList.add('flying');
  const to = new URL(href, location.href), q = to.searchParams, id = q.get('flat'), n = +q.get('floor'); fetchAll(id); q.set('arrive', 1); if (flatOn(n) === id) { pick.floor = n; say(); }
  if (HTMLScriptElement.supports?.('speculationrules')) { const s = document.createElement('script'); s.type = 'speculationrules'; s.textContent = JSON.stringify({ prerender: [{ urls: [to.href] }] }); document.head.append(s); } // the flat gets ready out of sight while you fly, in a process of its own, so it is there when you are. Other browsers open it at the glass
  try { await house.fly(id, n); house.sharp(true, 2.5e6); house.draw(); sessionStorage.setItem('arrive', canvas.toDataURL('image/jpeg', 0.9)); } catch (x) { console.warn(x); } // the last frame, for walk.html to show while it loads
  location.href = to;
};
// ---- and out again: walk.html leaves its last picture and which flat it was. The camera goes back the way it came and the same floor is lit
const left = () => { try { const v = JSON.parse(sessionStorage.getItem('leave')); sessionStorage.removeItem('leave'); if (!v || flatOn(v.floor) !== v.id) return null; if (!/^data:image\/jpeg;base64,[\w+/=]+$/.test(v.shot || '')) v.shot = ''; return v; } catch { return null; } };
const stand = v => { // the page as it was: at the picker, on that floor
  pick.floor = v.floor; over = 0; say(); root.style.scrollBehavior = 'auto'; scrollTo(0, $('#flats').offsetTop); root.style.scrollBehavior = ''; free = null; p = aim = at();
};
const flyOut = async v => {
  mouse = null; early = false;
  let shot = $('#shot'); if (!shot && v.shot) { shot = new Image(); shot.id = 'shot'; shot.alt = ''; shot.src = v.shot; document.body.append(shot); }
  flying = true; cancelAnimationFrame(frame); frame = 0; root.classList.add('flying'); tag.classList.remove('press'); stand(v); await shot?.decode().catch(() => {}); house.land(); house.place(...room()).making(p); shown = pick.floor; tell(); await house.room(v.id); house.room(pick.id);
  const gone = shot?.animate({ opacity: [1, 0] }, { duration: 280, fill: 'forwards' }).finished.then(() => shot.remove());
  if (calm.matches) house.floor(pick.floor, 0); else await house.fly(v.id, v.floor, 0, true).catch(console.warn);
  flying = false; root.classList.remove('flying'); await gone; label(); go();
};
addEventListener('pageshow', e => { if (!e.persisted || !house) return; const v = left(); if (v) flyOut(v); else if (flying) { flying = false; root.classList.remove('flying'); tag.classList.remove('press'); shown = 0; house.land(); light(); go(); } }); // back again, from the browser's memory

// ---- the rest of the page
$('.board').innerHTML = Object.entries(FLATS).reverse().map(([id, f]) => `<li data-id="${id}"><p class="on"><span>Floors</span> <b>${floorsOf(id).replace(' to ', '\u2013')}</b></p><div><h3>${f.name}</h3><p>${f.area} m². ${f.aspect}.</p></div>${plan(f)}<p class="from"><span>From</span> <b>${gbp(f.from)}</b></p><a class="main" href="${walkLink(id, f.floors[0])}" aria-label="Walk inside: ${f.name}">Walk inside</a></li>`).join('');
$('#specification dl').innerHTML = SPEC.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
$('#visit address').innerHTML = `${SITE.street}, ${SITE.area}<br><a href="tel:+44${SITE.phone.replace(/\s/g, '').slice(1)}">${SITE.phone}</a>`;
$('form [name=flat]').innerHTML = Object.entries(FLATS).map(([id, f]) => `<option value="${id}">${f.name}</option>`).join('');
$('form [name=flat]').addEventListener('change', e => { const n = $('form [name=floor]'), on = FLATS[e.target.value].floors; n.value = nearest(+n.value, on); fits(); }); $('form [name=floor]').addEventListener('input', e => { const id = flatOn(+e.target.value); if (id) $('form [name=flat]').value = id; fits(); });
$$('a[href="#flats"]').forEach(a => a.addEventListener('click', e => { if (!e.detail) setTimeout(() => $('.kinds [aria-pressed=true]').focus({ preventScroll: true }), 50); })); // from the keyboard: on to the picker itself, which stands before its place in the page

$('form').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, fields = [...f.elements], bad = fields.filter(x => x.willValidate && !x.checkValidity()); fields.forEach(x => bad.includes(x) ? x.setAttribute('aria-invalid', 'true') : x.removeAttribute('aria-invalid'));
  $('.answer').textContent = bad.length ? ({ name: 'Add your name so we know who is coming.', email: 'Check the email address, for example name@example.com.', floor: `Flats are on floors 3 to 42, except ${GARDENS.slice(0, -1).join(', ')} and ${GARDENS.at(-1)}, which are gardens.` })[bad[0].name] ?? 'Check the day you picked.' : 'This is a concept site, so nothing was sent. A real one would confirm your visit here.'; bad[0]?.focus();
});
const from = /walk\.html/.test(document.referrer) && performance.getEntriesByType('navigation')[0]?.type !== 'reload' || performance.getEntriesByType('navigation')[0]?.type === 'back_forward' ? left() : null; if (from) { history.scrollRestoration = 'manual'; stand(from); addEventListener('load', () => setTimeout(() => { history.scrollRestoration = 'auto'; })); }
say(); go();

loading.to(0.5);
try {
  const first = new Tower(canvas); await first.ready; loading.to(0.75); await loading.until(first.whole); await loading.until(first.room(flatOn(pick.floor)));
  await loading.each(stops(LAST + 1), q => first.making(q).draw()); house = first; // the whole story once, behind the loading screen
  shown = 0; house.place(...room()).making(p); house.after = ride; if (from?.shot) { root.classList.add('live'); window.house = house; await flyOut(from); } else { light(); label(); root.classList.add('live'); window.house = house; loading.done(canvas); }
} catch (e) { loading.done(); console.warn(e); $('#shot')?.remove(); root.classList.remove('flying'); root.classList.add('nogl'); steps.forEach(s => { s.removeAttribute('style'); s.inert = false; }); }
