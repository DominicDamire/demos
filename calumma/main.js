import { STONES, METALS, SCENES, STILLS, LENGTH, film, clamp, smooth, swing, reelPlace, stagePlace, walk, lens, ALONE, stillAt, onPicture, visit, VISIT, nearer, turnBy, spread, inLid } from './core.mjs';
import { second, sizer, fit } from './more.js';
import { making } from './forge.js';
import { snake } from './snake.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], body = document.body, root = document.documentElement;
const WORD = { emerald: 'an emerald', garnet: 'a garnet', sapphire: 'a sapphire' }, q = new URLSearchParams(location.search);
let picked = null, stone = 'emerald', metal = 'gold', live = null, more = null, forge = null;

// ---- the stone
const say = (text, where) => $$(where).forEach(e => { if (e.textContent !== text) { e.textContent = text; if (live) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' }); } });
function words(name) { body.dataset.stone = name; say(STONES[name].name, '[data-stone-name]'); say(WORD[name], '[data-stone-word]'); }
const same = (group, value) => $$(group + ' input').forEach(r => { r.checked = r.value === value; }), lit = () => $$('#care dl div').forEach(e => e.classList.toggle('on', e.dataset.gem === stone || e.dataset.metal === metal));
function choose(name) { stone = name; same('.stones', name); lit(); more?.change(name); forge?.change(name); $$('[data-near]').forEach(i => { i.srcset = `img/near/${i.dataset.near}-${name}-s.avif 1440w, ${i.src = `img/near/${i.dataset.near}-${name}.avif`} 2880w`; }); if (live) live.change(name); else { words(name); $$('[data-still]').forEach(i => i[i.srcset ? 'srcset' : 'src'] = `img/${i.dataset.still}-${name}.webp`); } }
$$('.stones input').forEach(r => r.addEventListener('change', () => choose(r.value)));
$$('.metals input').forEach(r => r.addEventListener('change', () => { metal = r.value; if (picked) picked.metal = metal; same('.metals', metal); lit(); say(METALS[metal].name, '[data-metal-word]'); }));
const under = new Set(), top_ = new IntersectionObserver(es => { es.forEach(e => under[e.isIntersecting ? 'add' : 'delete'](e.target)); body.classList.toggle('reads', under.size > 0); }, { rootMargin: '0px 0px -94% 0px' }); $$('#materials, #details, #snake, #size, #care').forEach(e => top_.observe(e));   // where words scroll under the menu, its shade is solid

// ---- the reserve panel
const box = $('dialog'), told = $('.told');
const PIECES = { bracelet: ['the Tail Bracelet', '£4,800', 'wrist'], ring: ['the Ring', '£2,200', 'ring'], earrings: ['the Earrings', '£3,100'], necklace: ['the Necklace', '£3,900'], snake: ['the Snake Bracelet', '£5,400', 'wrist'] };
const FIT = { wrist: ['Wrist, in centimetres', 12, 24, .5, 16], ring: ['Inside of a ring that fits, in millimetres', 13, 24, .1, 16.5] };
function ask(piece = 'bracelet') {
  const [name, price, need] = PIECES[piece], field = $('#round-wrist'), F = FIT[need]; $('[data-piece-name]').textContent = name; $('[data-piece-price]').textContent = price; $('.as-made').hidden = !($('.as-picked').hidden = piece === 'snake'); $('.fit').hidden = !F; field.disabled = !F; told.textContent = '';
  if (F) { $('.fit label').textContent = F[0]; Object.assign(field, { min: F[1], max: F[2], step: F[3], placeholder: F[4], value: fit[need + 'Set'] ? fit[need] : '' }); } box.showModal();
}
$$('.ask').forEach(b => b.addEventListener('click', () => ask(b.dataset.piece)));
const menu = $('.menu'); menu.addEventListener('click', e => { if (e.target.closest('a')) menu.open = false; }); document.addEventListener('click', e => { if (!menu.contains(e.target)) menu.open = false; }); menu.addEventListener('keydown', e => { if (e.key === 'Escape') { menu.open = false; $('summary', menu).focus(); } });
sizer(); lit(); snake();
$('form', box).addEventListener('submit', e => { e.preventDefault(); told.textContent = 'This is a concept page, so nothing was sent or saved.'; });        // Enter in the field does the same as the button
$('.plain').addEventListener('click', () => box.close()); box.addEventListener('click', e => { if (e.target === box) box.close(); });

async function goLive() {
  const V = await (await fetch('data/view.json')).json();
  const reel = $('#film'), stage = $('.stage', reel), canvas = $('canvas'), place = $$('.ground i'), name = $('.name'), warm = $('.ground b'), says = $$('.say', reel), end = says.at(-1), picks = $('.picks'), turn = $('.turn'), hint = $('.hint'), shade = $('.shade'), marks = Object.values(SCENES);
  const coarse = matchMedia('(pointer: coarse)'), small = Math.min(screen.width, screen.height) < 700 || q.has('small'), clean = []; let G = null, stop = false;
  const listen = (to, type, f, o) => { to.addEventListener(type, f, o); clean.push(() => to.removeEventListener(type, f, o)); };

  // ---- back to the plain page, wherever the reader is: nothing the film did to the page may stay
  live = {
    fail(why) {
      if (stop) return; stop = true; live = null; console.warn('plain page:', why); clean.forEach(f => f()); root.classList.remove('glide'); body.className = 'flat';
      more?.stop(why); forge?.stop(why); more = forge = null; pins.forEach(([pin, say]) => { say.id = pin.id; pin.remove(); }); $$('.stills').forEach(e => e.remove()); [name, warm, shade, canvas, ...place].forEach(e => e.removeAttribute('style'));
      picks.inert = false; picks.classList.remove('away', 'aside'); choose(stone); if (goal > .5) says[Math.max(0, on)].scrollIntoView({ behavior: 'instant' });
    },
  };

  // ---- the links go to a moment of the film. The captions stand still on the screen, so their names move to points down the page; history, typed addresses and Back then work by themselves.
  const pins = says.filter(s => s.id).map(s => { const pin = document.createElement('i'); pin.className = 'pin'; pin.id = s.id; s.removeAttribute('id'); pin.style.setProperty('--at', marks[s.dataset.at - 1]); reel.append(pin); return [pin, s]; });
  picked = { stone, metal }; forge = making(picked, small); more = second(picked, small, V);
  const goTo = id => document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
  if (location.hash.length > 1 && performance.getEntriesByType('navigation')[0]?.type === 'navigate') goTo(decodeURIComponent(location.hash.slice(1)));
  listen($('.skip'), 'click', e => { e.preventDefault(); if (location.hash !== '#end') history.pushState(null, '', '#end'); goTo('end'); end.focus({ preventScroll: true }); });
  let clicked = -1e9; listen(document, 'click', e => { if (e.target.closest?.('a[href^="#"]')) clicked = performance.now(); });
  listen(window, 'popstate', () => { if (performance.now() - clicked < 300) return; root.classList.remove('glide'); setTimeout(() => { if (!stop) root.classList.add('glide'); }, 400); });      // Back lands at once; only links glide
  listen(end, 'focusin', () => { if (!end.classList.contains('on')) goTo('end'); });                                                       // Tab reaches the last button from anywhere, and the film follows

  // ---- sizes
  let vw = 0, vh = 0, cap = 2, sharp = 0, top = 0, bar = 0, veilWas = '', goal = 0, D = 0;
  const now = () => clamp((scrollY - top) / vh, 0, LENGTH);
  function measure() {
    vw = stage.clientWidth; vh = stage.clientHeight; top = reel.offsetTop; bar = $('header').offsetHeight + 4; veilWas = ''; sharp = Math.min(devicePixelRatio || 1, cap);
    const w = Math.round(vw * sharp), h = Math.round(vh * sharp); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  measure(); D = goal = now();
  listen(window, 'resize', () => { const at = goal, h = vh; measure(); if (h !== vh && at > 0 && at < LENGTH) scrollTo({ top: top + at * vh, behavior: 'instant' }); });             // the same moment of the film, whatever the window

  // ---- one small picture for every screen, first of all. It stands exactly where the drawing will be.
  const soon = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
  function picture(box, k, name, after) { const i = new Image(), go = () => { i.src = `img/pic/${k}-${name}.webp`; return i.decode(); }; i.className = 'pic'; i.alt = ''; i.came = (after ? soon(after, 4000).then(go) : go()).catch(() => {}); box.append(i); return i; }
  function stillsOf(name, box = document.createElement('div')) {                                             // the one the reader is looking at has the line to itself; the others follow
    box.className = 'stills'; box.setAttribute('aria-hidden', 'true'); const at = goal < 1 ? -1 : stillAt(goal), lead = at < 0 ? null : picture(box, STILLS[at][0], name); let h = $('.top', box);
    if (h) h.came = h.decode().catch(() => {}); else { h = picture(box, 'hero', name, lead?.came); h.classList.add('top'); }
    box.pics = STILLS.map(([k], i) => i === at ? lead : picture(box, k, name, (lead ?? h).came)); box.top = h; box.lead = lead ?? h; if (!box.parentNode) shade.before(box); return box;
  }
  let stills = stillsOf(stone, $('.stills')), fresh = null, heroShown = 1; const shown = STILLS.map(() => 0); if (stone !== 'emerald') stills.top.src = `img/pic/hero-${stone}.webp`;
  const lay = (e, p) => { e.style.transform = `translate(${((p[2] - p[0]) * .5 + .5) * vw}px,${(.5 - (p[3] + p[1]) * .5) * vh}px) scale(${p[0]},${p[1]})`; };

  // ---- the pose of the still picture. The drawing starts in exactly this one and only wakes when the picture has gone.
  const S = { head: [0, 0], vel: [0, 0], near: [48, 0], far: [-45, 0], wave: 1 }, P = { x: .3, y: .45, seen: false, at: -9, heat: 0 }; let awake = 0;
  const eyeOnScreen = () => { const W = walk(V, D), p = stagePlace(V, vw, vh, D).place, e = [...swing(V, V.eye, S.head), 1], [x, y, , w] = lens(W, W.body).map(r => r.reduce((a, v, i) => a + v * e[i], 0)); return [(x / w * p[0] + p[2]) * .5 + .5, .5 - (y / w * p[1] + p[3]) * .5]; };

  // ---- another stone: one circle grows from the eye, or from the stone itself, and everything inside it is new: ground, animal, stone, picture
  let to = stone, want = stone, busy = false, waved = null, centre = [.5, .5], round = 9; const SOFT = .16;
  const tint = (e, n) => { const s = STONES[n]; Object.entries({ '--a': s.ground[0], '--b': s.glow, '--c': s.ground[1] }).forEach(([k, v]) => e.style.setProperty(k, v)); };
  const mask = (e, on) => { e.style.maskImage = e.style.webkitMaskImage = on ? `radial-gradient(circle at ${centre[0] * vw}px ${centre[1] * vh}px,#000 ${(round - SOFT) * vh}px,transparent ${round * vh}px)` : ''; };
  tint(place[0], stone); words(stone);
  live.change = async n => {
    want = n; look(0); if (busy) return; busy = true;
    while (want !== to && !stop) {
      const from = to, n = want; if (stills) { const b = stillsOf(n); b.style.visibility = 'hidden'; if (heroShown > .02 || shown.some(o => o > .02)) await soon(b.lead.came, 4000); b.style.visibility = ''; fresh = b; }
      if (stop) return; to = n; words(n); S.wave = 0; S.quick = N.to; round = 0; centre = [.5, .5]; G?.stones(STONES[from], STONES[to]); tint(place[1], to); mask(place[1], true); if (fresh) mask(fresh, true); place[1].style.opacity = 1;
      await new Promise(r => { waved = r; }); tint(place[0], to); place[1].style.opacity = 0; mask(place[1]); if (fresh) { stills?.remove(); mask(fresh); stills = fresh; fresh = null; }
    }
    busy = false;
  };

  // ---- a pick is seen from close by (visit() in core.mjs): a stone at the eye or the stone, a metal on the scales under the stone. The metal's own circle starts at the stone and runs down the tail.
  const N = visit(), M = { was: metal, now: metal, wave: 1, front: [.5, .5, 9, 1] }, SCALES = [-.25, -1.15, -.35]; let aim = 0, aimTo = 0, cameAt = 0, clear = false;
  const look = i => { if (picks.inert || !clear || stage.getBoundingClientRect().bottom < vh * .6) return; if (!N.k) aim = i; aimTo = i; cameAt = goal; N.come(D > 2.6 && !i ? Math.abs(turnBy(45 - film(D).turn - R.yaw)) / 300 : 0); };

  // ---- pointer
  const move = e => { P.x = e.clientX / vw; P.y = e.clientY / vh; P.at = performance.now() / 1000; P.heat = 1; P.seen = true; }, cool = () => { P.heat = 0; }, calm = { passive: true };
  listen(window, 'pointermove', move, calm); listen(window, 'pointerdown', move, calm); listen(window, 'touchmove', e => move(e.touches[0]), calm); listen(document, 'pointerleave', cool); listen(window, 'pointerup', e => { if (e.pointerType !== 'mouse') cool(); }); listen(window, 'touchend', cool, calm);

  // ---- the reader's own hand on the bracelet: across turns it, up and down tips it a little. It stays where it is left, and goes home when the page moves on.
  const R = { yaw: 0, tilt: 0, v: 0, held: null, at: 0, used: false }, D2R = Math.PI / 180, free = () => D > 3.99, home = () => 360 * Math.round(R.yaw / 360);
  listen(stage, 'pointerdown', e => { if (!free() || !e.isPrimary || e.button || e.target.closest('button, a, .picks')) return; N.leave(); R.held = e.pointerId; R.x = e.clientX; R.y = e.clientY; R.v = 0; R.last = performance.now(); });
  listen(window, 'pointermove', e => {
    if (e.pointerId !== R.held) return; const t = performance.now(), px = reelPlace(V, vw, vh, D).place[0] * vw / 7.4, by = (e.clientX - R.x) / px / D2R, dt = Math.max(4, t - R.last) / 1000; R.x = e.clientX; R.last = t;
    R.yaw += by; R.v += (by / dt - R.v) * .35; if (e.pointerType === 'mouse') R.tilt = clamp(R.tilt + (e.clientY - R.y) / px / D2R * .6, -30, 30); R.y = e.clientY; R.at = goal; R.used = true;
  }, { passive: true });
  const drop = e => { if (e.pointerId !== R.held) return; R.held = null; if (performance.now() - R.last > 90) R.v = 0; R.v = clamp(R.v, -500, 500); R.at = goal; }; listen(window, 'pointerup', drop); listen(window, 'pointercancel', drop);
  listen(window, 'keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k || !free() || $('#film').getBoundingClientRect().bottom < innerHeight / 2 || e.altKey || e.metaKey || e.ctrlKey || box.open || e.target.closest?.('input')) return; e.preventDefault(); R.v = clamp(R.v + k * 110, -400, 400); R.at = goal; R.used = true; });
  function hand(dt) {
    if (!free()) { R.held = null; R.v = 0; } if (R.held !== null) return;
    R.yaw += R.v * dt; R.v *= Math.exp(-dt / .45); R.tilt *= Math.exp(-dt / .6);
    if (!free() || Math.abs(goal - R.at) > .06) { const h = home(); R.v = 0; R.yaw = h + (R.yaw - h) * Math.exp(-dt / .28); if (Math.abs(R.yaw - h) < .05) R.yaw = 0; }
  }

  let last = performance.now(), slow = 0, over = 0, roam = [48, 0], roamFar = [-58, 0], roamAt = 0, nameWas = -1, on = -2, drawn = false;
  const follow = (v, goal, k) => { v[0] += (goal[0] - v[0]) * k; v[1] += (goal[1] - v[1]) * k; };
  function step(time) {
    if (stop) return; requestAnimationFrame(step); const dt = Math.min(.05, (time - last) / 1000); if (dt <= 0) return; last = time; const T = time / 1000;
    goal = now(); if (Math.abs(goal - D) > 1.5) D = goal; D += (goal - D) * (1 - Math.exp(-dt / .11)); if (Math.abs(goal - D) < .0004) D = goal; if (document.hidden) return;
    hand(dt); const f = film(D), idle = T - P.at > 4.5 || !P.seen, W = D < ALONE ? walk(V, D) : null, r = stagePlace(V, vw, vh, D, f), face = 1 - smooth(.1, .7, D), heroReady = !!G?.ready(), ease = 1 - Math.exp(-dt / .11);
    if (heroReady && heroShown > 0) heroShown = Math.max(0, heroShown - dt / .45); if (heroReady && !heroShown) awake = Math.min(1, awake + dt / 1.2);
    // where it looks: the pointer, or its own slow wandering
    if (awake && face) {
      let px = P.x, py = P.y; const e = eyeOnScreen(), one = r.place[0] * vw / (2 * W.far * W.wide); if (idle) { px = .5 + .42 * Math.sin(T * .31) + .08 * Math.sin(T * .83); py = .46 + .22 * Math.sin(T * .23 + 1); }
      const dx = (px - e[0]) * vw / one, dy = (e[1] - py) * vh / one, aim = [clamp((dx + .15) * 9, -16, 18) * face, clamp(dy * 7, -10, 10) * face];
      for (let i = 0; i < 2; i++) { const k = (idle ? 7 : 26) * awake, c = 2 * Math.sqrt(k) * 1.02; S.vel[i] += ((aim[i] - S.head[i]) * k - S.vel[i] * c) * dt; S.head[i] += S.vel[i] * dt; }
      const R = [-.743, .669, 0], d = [.667, .741, .0785], g = [0, 1, 2].map(i => R[i] * dx + (i === 2 ? dy : 0) + d[i] * 1.5), az = Math.atan2(g[1], g[0]) / D2R, el = Math.atan2(g[2], Math.hypot(g[0], g[1])) / D2R;
      if (T > roamAt) { roamAt = T + .7 + Math.random() * 1.9; roam = [74 + (Math.random() - .5) * 64, (Math.random() - .5) * 46]; roamFar = [-58 - Math.random() * 16, (Math.random() - .5) * 44]; }
      follow(S.near, inLid(idle ? roam : [az, el], S.head), 1 - Math.exp(-dt / (idle ? .05 : .075))); S.near = inLid(S.near, S.head);                // and once more: the head may have turned faster than the eye
      follow(S.far, [roamFar[0] + S.head[0], roamFar[1]], 1 - Math.exp(-dt / .06));
    }
    if (M.wave === 1 && metal !== M.now) { M.was = M.now; M.now = metal; M.wave = 0; look(1); }
    if (Math.abs(goal - cameAt) > .04) N.leave(); const close = N.step(dt, want !== to || S.wave < 1 || M.wave < 1), open = N.open && (!close || Math.abs(aimTo - aim) < .1); aim += (aimTo - aim) * ease;
    const turn_ = f.turn % 360 + R.yaw, T_ = turn_ + (D > 2.6 ? turnBy(45 - turn_) * close * (1 - aim) : 0), on_ = p => { const a = T_ * D2R, q = onPicture(V.film.matrix, [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]]); return [q[0] * r.place[0] + r.place[2], q[1] * r.place[1] + r.place[3]]; };
    const stone_ = D < .7 ? eyeOnScreen().map((v, i) => i ? 1 - v * 2 : v * 2 - 1) : on_(V.film.jewel), scales = on_(SCALES), c = D < .7 ? stone_ : stone_.map((v, i) => v + (scales[i] - v) * aim * .55), m = vw < vh ? [0, .2] : [-.12, .08], zoom = D < .7 ? 2.3 : clamp(.19 * Math.min(vw, vh) / (.27 / 3.7 * r.place[0] * vw / 2), 1, 5);
    const seen = p => nearer(p, c, m, zoom, close), spot = seen([0, 0, ...stone_]).slice(2).map(v => v * .5 + .5);
    if (M.wave < 1 && open) M.wave = Math.min(1, M.wave + dt / VISIT.change); M.front = [...spot, M.wave < 1 ? spread(M.wave, vw, vh) : 9, vw / vh];
    if (S.wave < 1 && open) { S.wave = Math.min(1, S.wave + dt / (S.quick ? VISIT.change : want !== to ? 1 : 2.7)); if (D < .7 || D > 2.6) centre = [spot[0], 1 - spot[1]]; round = S.quick ? spread(S.wave, vw, vh) : S.wave ** 1.5 * 1.6 * Math.hypot(vw, vh) / vh; mask(place[1], true); if (fresh) mask(fresh, true); if (S.wave >= 1) { waved(); round = 9; } }

    // ---- where everything stands, and whether it is drawn or still a picture
    const breath = 1 + .0028 * Math.sin(T * 1.35) * awake * face, F = { ...f, turn: T_, tilt: R.tilt * (1 - f.stand), metal: METALS[M.now].tint, was: METALS[M.was].tint, pour: M.front, grow: smooth(1.95, 2.3, D) }, filmReady = !!G?.film.ready(), able = D < 1.4 ? heroReady : filmReady && (heroReady || !W), at = stillAt(D), place_ = seen([r.place[0] * breath, r.place[1] * breath, r.place[2], r.place[3]]); stage.classList.toggle('near', N.to > 0 || close > .3);
    if (stills) for (const b of fresh ? [stills, fresh] : [stills]) {
      b.top.style.opacity = heroShown * (1 - smooth(.3, .9, D));
      b.pics.forEach((p, i) => { if (b === stills) shown[i] += ((i === at && !able ? 1 : 0) - shown[i]) * ease; const o = shown[i] < .01 ? 0 : shown[i] * smooth(1.0, 1.2, D); p.style.opacity = o; if (o) lay(p, r.place); });
    }
    clear = able && !shown.some(o => o > .01) && (D > 1 || !heroShown);
    if (G && scrollY < top + (LENGTH + 1) * vh) {                                                              // not while the second reel has the screen
      drawn = able || drawn && shown[at] < .97; G.warm(P.x, P.y, awake && (D < 1.4 && T - P.at < .25 || P.heat && !coarse.matches && T - P.at < 1.2) ? 1 : 0, dt);
      G.draw({ place: place_, walk: W, front: [centre[0], 1 - centre[1], round, vw / vh], animal: drawn && D < 2.6 ? { head: S.head, eyes: [S.near, S.far].map(e => [e[0] - S.head[0], e[1] - S.head[1]]) } : null, film: drawn ? F : { gold: 0 } });
    }
    const veil = (smooth(1.2, 1.5, D) * (1 - smooth(2.4, 2.75, D))).toFixed(2); if (veil !== veilWas) { veilWas = veil; canvas.style.maskImage = +veil ? `linear-gradient(rgb(0 0 0/${(1 - veil).toFixed(2)}) ${bar}px,#000 ${bar + .1 * vh}px)` : ''; }      // the tail runs out above: it is gone before it reaches the words of the menu
    warm.style.opacity = Math.max(f.end, .45 * f.aside).toFixed(3); body.classList.toggle('last', f.end > .5); shade.style.opacity = Math.max(f.close, vw < vh ? .75 * (1 - smooth(.25, .6, Math.abs(D - SCENES.tail))) : 0).toFixed(3);   // upright, the tail's words stand on the tail
    const title = f.name * (1 - close); if (title !== nameWas) { nameWas = title; name.style.opacity = title; name.style.transform = `translate3d(${-smooth(.12, 1.25, D) * 34}vw,0,0)`; name.style.visibility = title < .004 ? 'hidden' : ''; }
    let k = D < .3 ? 0 : -1; marks.forEach((m, i) => { if (D > m - (i === 1 ? (vw < vh ? .80 : .90) : i === marks.length - 1 ? .30 : .40) && D < m + (i === 0 ? (vw < vh ? .30 : .60) : i === 1 ? .23 : i === marks.length - 1 ? .30 : .40)) k = i + 1; }); if (k !== on) { on = k; says.forEach((e, i) => e.classList.toggle('on', i === k)); } hint.classList.toggle('away', k !== 0 || !awake); turn.classList.toggle('away', R.used || D < 4.2 || D > 6.3); stage.classList.toggle('grab', free()); stage.classList.toggle('grabbing', R.held !== null);
    const away = D > .45 && D < 4; picks.classList.toggle('away', away); picks.inert = away; picks.classList.toggle('aside', D > 2);
    if (body.classList.contains('hold')) body.classList.remove('hold');
    // a slow machine gets fewer pixels, never fewer pictures
    if (body.dataset.ready === 'all' && !q.has('hold')) { slow = slow * .95 + dt * .05; if (slow > .027 && cap > 1 && ++over > 90) { cap = Math.max(1, cap - .5); over = 0; slow = 0; measure(); } }
  }
  requestAnimationFrame(step); requestAnimationFrame(() => root.classList.add('glide')); window.calumma = { S, P, R, stones: STONES, get G() { return G; }, get D() { return D; }, V, film }; body.dataset.ready = 'still';

  const [{ start }] = await Promise.all([import('./gl.js'), soon(Promise.all([stills.top.came, ...stills.pics.map(p => p.came)]), 6000)]); if (stop) return;
  listen(canvas, 'webglcontextlost', e => { e.preventDefault(); live?.fail('the graphics were lost'); });
  G = start(canvas, small, V); G.stones(STONES[to], STONES[to]); const first = setInterval(() => { if (stop || G.ready()) { clearInterval(first); body.dataset.ready = body.dataset.ready === 'all' ? 'all' : 'first'; } }, 60);
  await G.load(() => goal); if (stop) return; body.dataset.ready = 'all'; if (!G.ready()) return; const rest = () => { if (busy || heroShown || shown.some(o => o > .01)) return setTimeout(rest, 500); stills?.remove(); stills = null; }; rest();
}
if (body.classList.contains('live')) goLive().catch(e => { if (live) live.fail(e); else { console.warn('plain page:', e); body.className = 'flat'; } });
