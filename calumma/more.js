// The second reel (ring, earrings, necklace) and the sizer under it.
import { STONES, METALS, MORE, MORE_LENGTH, CARD, bench, benchPlace, facing, clamp, onPicture, ringSize, braceletSize, visit, VISIT, nearer, turnBy, spread } from './core.mjs';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement;

/** `start` is what the reader has picked: { stone, metal }. Gives change(stone), stop(why). Runs only when the page has its film. */
export function second(start, small, view) {
  const box = $('#pieces'), stage = $('.stage', box), canvas = $('canvas', box), says = $$('.say', box), marks = Object.values(MORE), turnHint = $('.turn', box), picks = $('.picks', box), warm = $('.ground b', box), posters = $('.posters', box), clean = []; let stop = false, C = null, list = null;
  const listen = (to, type, f, o) => { to.addEventListener(type, f, o); clean.push(() => to.removeEventListener(type, f, o)); };
  const pins = says.map((s, i) => { const pin = document.createElement('i'); pin.className = 'pin'; pin.id = s.id; s.removeAttribute('id'); pin.style.setProperty('--at', marks[i]); box.append(pin); return [pin, s]; });
  const goTo = i => pins[i][0].scrollIntoView({ behavior: 'instant' });
  says.forEach((s, i) => listen(s, 'focusin', () => { if (!s.classList.contains('on')) goTo(i); }));

  let vw = 0, vh = 0, top = 0, cap = 2, D = 0, goal = 0; const now = () => (scrollY - top) / vh;
  function measure() { vw = stage.clientWidth; vh = stage.clientHeight; top = box.offsetTop; const k = Math.min(devicePixelRatio || 1, cap), w = Math.round(vw * k), h = Math.round(vh * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }
  measure(); D = goal = now();
  const taller = new ResizeObserver(measure); taller.observe($('main')); clean.push(() => taller.disconnect());                     // the fonts come late and move the lines above, and this reel with them
  listen(window, 'resize', () => { const at = goal, h = vh, past = scrollY - top - (MORE_LENGTH + 1) * vh; measure(); if (h === vh) return; if (at > 0 && at < MORE_LENGTH) scrollTo({ top: top + at * vh, behavior: 'instant' }); else if (past >= -h) scrollTo({ top: top + (MORE_LENGTH + 1) * vh + past, behavior: 'instant' }); });

  // ---- the reader's hand
  const R = { yaw: 0, tilt: 0, v: 0, held: null, at: 0, used: false, px: 200 }, P = { x: 0, y: .2, to: [0, .2], at: -9 }, D2R = Math.PI / 180, inside = () => goal > -.6 && goal < MORE_LENGTH + .9;
  listen(window, 'pointermove', e => { P.to = [e.clientX / vw * 2 - 1, 1 - e.clientY / vh * 2]; P.at = performance.now(); }, { passive: true });
  listen(stage, 'pointerdown', e => { if (!e.isPrimary || e.button || e.target.closest('button, a, .picks')) return; N.leave(); R.held = e.pointerId; R.x = e.clientX; R.y = e.clientY; R.v = 0; R.last = performance.now(); });
  listen(window, 'pointermove', e => { if (e.pointerId !== R.held) return; const t = performance.now(), by = (e.clientX - R.x) / R.px / D2R, dt = Math.max(4, t - R.last) / 1000; R.x = e.clientX; R.last = t; R.yaw += by; R.v += (by / dt - R.v) * .35; if (e.pointerType === 'mouse') R.tilt = clamp(R.tilt + (e.clientY - R.y) / R.px / D2R * .6, -35, 35); R.y = e.clientY; R.at = goal; R.used = true; }, { passive: true });
  const drop = e => { if (e.pointerId !== R.held) return; R.held = null; if (performance.now() - R.last > 90) R.v = 0; R.v = clamp(R.v, -500, 500); R.at = goal; }; listen(window, 'pointerup', drop); listen(window, 'pointercancel', drop);
  listen(window, 'keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k || goal < -.3 || goal > MORE_LENGTH + .3 || e.altKey || e.metaKey || e.ctrlKey || $('dialog').open || e.target.closest?.('input')) return; e.preventDefault(); R.v = clamp(R.v + k * 110, -400, 400); R.at = goal; R.used = true; });

  // ---- a cut-out picture of the piece stands in until the drawing is there, in the same place
  let stone = start.stone; const poster = {};
  const lay = (e, p) => { e.style.transform = `translate(${((p[2] - p[0]) * .5 + .5) * vw}px,${(.5 - (p[3] + p[1]) * .5) * vh}px) scale(${p[0]},${p[1]})`; };
  function stand(name, place) { let i = poster[name]; if (!i) { i = poster[name] = new Image(); i.className = 'pic'; i.alt = ''; i.src = `img/pic/${name}-${stone}.webp`; posters.append(i); } i.style.opacity = 1; lay(i, place); }

  // ---- a pick is seen from close by, as in the first reel: at the stone, or for a metal at the animal's face. A change is a circle that grows from the stone.
  const N = visit(), G = { was: stone, now: stone, wave: 1, front: [.5, .5, 9, 1] }, M = { was: start.metal, now: start.metal, wave: 1, front: [.5, .5, 9, 1] }; let aim = 0, aimTo = 0, cameAt = 0;
  const main = list => list.reduce((a, b) => Math.abs(b.up) < Math.abs(a.up) ? b : a), look = i => { if (picks.inert || !inside() || !C?.has(main(bench(clamp(D, 0, MORE_LENGTH))).name)) return; if (!N.k) aim = i; aimTo = i; cameAt = goal; N.come(); };

  const front = facing(view); let last = performance.now(), on = -2, slow = 0, over = 0, wanted = false, failed = false;
  async function open() {
    wanted = true; try { list = await (await fetch('data/pieces.json')).json(); const { cabinet } = await import('./pieces.js'); if (stop) return; C = cabinet(canvas, small, view, list); listen(canvas, 'webglcontextlost', e => { e.preventDefault(); api.stop('the graphics were lost'); }); for (const n of ['ring', 'earring', 'necklace'].sort((a, b) => near(a) - near(b))) await C.load(n); box.dataset.ready = 'all'; } catch (e) { api.stop(e); }
  }
  const near = n => Math.min(...bench(clamp(goal, 0, MORE_LENGTH)).map(p => p.name === n ? 0 : 1));
  function step(time) {
    if (stop) return; requestAnimationFrame(step); const dt = Math.min(.05, (time - last) / 1000); if (dt <= 0) return; last = time; goal = now();
    if (!wanted && goal > -5.2) open(); if (document.hidden) return;
    if (Math.abs(goal - D) > 1.5) D = goal; D += (goal - D) * (1 - Math.exp(-dt / .11)); if (Math.abs(goal - D) < .0004) D = goal;
    [[G, stone], [M, start.metal]].forEach(([s, v], i) => { if (s.wave === 1 && v !== s.now) { s.was = s.now; s.now = v; s.wave = 0; look(i); } });
    if (Math.abs(goal - cameAt) > .04) N.leave(); const k = 1 - Math.exp(-dt / .22), close = N.step(dt, G.wave < 1 || M.wave < 1), open_ = N.open && (!close || Math.abs(aimTo - aim) < .1); aim += (aimTo - aim) * (1 - Math.exp(-dt / .11)); stage.classList.toggle('near', N.to > 0 || close > .3);
    for (const s of [G, M]) if (s.wave < 1 && open_) s.wave = Math.min(1, s.wave + dt / VISIT.change); if (!inside()) return;
    if (R.held === null) { R.yaw += R.v * dt; R.v *= Math.exp(-dt / .45); R.tilt *= Math.exp(-dt / .6); if (Math.abs(goal - R.at) > .06) { const h = 360 * Math.round(R.yaw / 360); R.v = 0; R.yaw = h + (R.yaw - h) * Math.exp(-dt / .28); if (Math.abs(R.yaw - h) < .05) R.yaw = 0; } }
    if (performance.now() - P.at > 4000) P.to = [.7 * Math.sin(time / 2600), .35 + .3 * Math.sin(time / 3700)]; P.x += (P.to[0] - P.x) * k; P.y += (P.to[1] - P.y) * k;
    const t = clamp(D, 0, MORE_LENGTH), show = bench(t), draw = [], first = main(show), yaw = R.yaw + turnBy(-R.yaw) * close; let seen = p => p; Object.values(poster).forEach(i => { i.style.opacity = 0; });
    if (list) for (const p of show) {
      const I = list[p.name], turn = front + p.turn + yaw, tilt = p.tilt + R.tilt;
      if (p === first) {
        const B = benchPlace(view, vw, vh, I, p, p.pair ? -1 : 0), a = turn * D2R, gem = I.stones.find(s => !s.eye), at = v => { const [x, y, z] = v.map((v, i) => (v - I.centre[i]) * 2.8 / I.tall), q = onPicture(view.film.matrix, [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z]); return [q[0] * B.place[0] + B.place[2], q[1] * B.place[1] + B.place[3]]; };
        const s = at(gem.at), e = at(I.stones.find(s => s.eye && s.at[1] < 0).at), c = s.map((v, i) => v + (e[i] - v) * aim), zoom = clamp(.19 * Math.min(vw, vh) / (gem.r * 2.8 / I.tall * B.pixels), 1, 5); seen = p => nearer(p, c, vw < vh ? [0, .2] : [-.12, .08], zoom, close);
        const spot = seen([0, 0, ...s]).slice(2).map(v => v * .5 + .5); for (const s of [G, M]) s.front = [...spot, s.wave < 1 ? spread(s.wave, vw, vh) : 9, vw / vh];
      }
      for (const side of p.pair ? [-1, 1] : [0]) { const B = benchPlace(view, vw, vh, I, p, side); R.px = B.pixels; draw.push({ ...p, turn: side > 0 ? 2 * front - turn + 2 * yaw : turn, tilt, twin: side > 0, place: B.place }); }
      if (!C?.has(p.name)) stand(p.name, benchPlace(view, vw, vh, I, p, 0).place);
    }
    draw.forEach(p => { p.place = seen(p.place); });
    if (C) C.draw(draw, { from: STONES[G.was], to: STONES[G.now], front: G.front, metal: METALS[M.now].tint, was: METALS[M.was].tint, pour: M.front, light: [P.x, P.y] });
    let now_ = -1; marks.forEach((m, i) => { if (Math.abs(D - m) < .42) now_ = i; }); if (now_ !== on) { on = now_; says.forEach((s, i) => s.classList.toggle('on', i === on)); }
    warm.style.opacity = '.55'; const away = D < -.45 || D > MORE_LENGTH + .45 || D > 1.1 && D < 1.75; picks.classList.toggle('away', away); picks.inert = away; turnHint.classList.toggle('away', R.used || D < .2 || D > .85);
    if (box.dataset.ready === 'all') { slow = slow * .95 + dt * .05; if (slow > .027 && cap > 1 && ++over > 90) { cap = Math.max(1, cap - .5); over = 0; slow = 0; measure(); } }
  }
  requestAnimationFrame(step);
  const api = {
    change(n) { if (n === stone) return; stone = n; Object.entries(poster).forEach(([k, i]) => { i.src = `img/pic/${k}-${n}.webp`; }); },
    stop(why) { if (stop) return; stop = true; console.warn('plain pieces:', why); clean.forEach(f => f()); const at = on, here = inside(); box.classList.add('plain'); pins.forEach(([pin, s]) => { s.id = pin.id; pin.remove(); }); posters.remove(); warm.removeAttribute('style'); picks.inert = false; picks.classList.remove('away'); if (here) says[Math.max(0, at)].scrollIntoView({ behavior: 'instant' }); },
  };
  window.pieces = { R, get D() { return D; }, get C() { return C; } }; return api;
}

// ---- the sizer. The drawing is in millimetres; `mm` is how many page pixels one of them takes, once the reader has matched a bank card.
export const fit = { ring: 16.5, wrist: 16, known: false };
export function sizer(tell) {
  const box = $('#size'), svg = $('svg', box), g = $('g', svg), scale = $('.scale', box), card = $('#card'), ring = $('#ring-mm'), wrist = $('#wrist-cm'), loose = $('#loose'); let step = 'card', mm = matchMedia('(pointer: coarse)').matches ? 6 : 96 / 25.4, dpr = devicePixelRatio; card.value = mm;
  function draw() {
    const w = svg.clientWidth, h = svg.clientHeight; svg.setAttribute('viewBox', `${-w / 2} ${-h / 2} ${w} ${h}`); let s = '';
    if (step === 'card') { const up = CARD[0] * 8.2 > w && w < 620, W = (up ? CARD[1] : CARD[0]) * mm, H = (up ? CARD[0] : CARD[1]) * mm, y = Math.max(-H / 2, -h / 2 + 8); s = `<rect class="card" x="${-W / 2}" y="${y}" width="${W}" height="${H}" rx="${3.18 * mm}"/><path class="tick" d="M${-W / 2} ${y - 6}V${y + H + 6}M${W / 2} ${y - 6}V${y + H + 6}"/>`; }
    else if (step === 'finger') { const r = fit.ring / 2 * mm; s = `<circle class="metal" r="${r + 1.1 * mm}" stroke-width="${2.2 * mm}"/><circle class="line" r="${r}"/>`; }
    else { const b = braceletSize(fit.wrist, loose.checked ? 2 : 1), a = braceletSize(fit.wrist, 0), k = Math.min(1, (w - 20) / ((b.w + 9) * mm), (h - 12) / ((b.h + 9) * mm)); s = `<g transform="scale(${k})"><ellipse class="skin" rx="${a.w / 2 * mm}" ry="${a.h / 2 * mm}"/><ellipse class="metal" rx="${(b.w / 2 + 2) * mm}" ry="${(b.h / 2 + 2) * mm}" stroke-width="${4 * mm}"/></g>`; box.dataset.shrunk = k < 1; }
    g.innerHTML = s;
    const { round, iso, us } = ringSize(fit.ring); $('#ring-out').innerHTML = `<b>${fit.ring.toFixed(1)} mm</b> across, ${round.toFixed(1)} mm round. ISO size ${iso}, US size ${us}.`;
    const b = braceletSize(fit.wrist, loose.checked ? 2 : 1); $('#wrist-out').innerHTML = `<b>${fit.wrist.toFixed(1)} cm</b> wrist, bracelet ${b.inside.toFixed(1)} cm inside: about ${b.w} by ${b.h} mm.`;
    scale.textContent = step === 'card' ? 'Card 85.6 by 54 mm' : step === 'wrist' && box.dataset.shrunk === 'true' ? 'Drawn smaller to fit' : fit.known ? 'Life size, as well as you matched the card' : 'Example size, not to scale yet. Match a bank card first.';
    ring.setAttribute('aria-valuetext', `${fit.ring.toFixed(1)} millimetres across`); wrist.setAttribute('aria-valuetext', `${fit.wrist} centimetres`); tell?.();
  }
  const go = s => { step = s; $$('[name=step]', box).forEach(r => { r.checked = r.value === s; }); $$('.how', box).forEach(e => { e.hidden = e.dataset.step !== s; }); draw(); };
  $$('[name=step]', box).forEach(r => r.addEventListener('change', () => go(r.value))); card.addEventListener('input', () => { mm = +card.value; fit.known = false; draw(); }); $('.matched', box).addEventListener('click', () => { fit.known = true; go('finger'); $('[name=step][value=finger]', box).focus({ preventScroll: true }); });
  ring.addEventListener('input', () => { fit.ring = +ring.value; fit.ringSet = true; draw(); }); wrist.addEventListener('input', () => { fit.wrist = +wrist.value; fit.wristSet = true; draw(); }); loose.addEventListener('change', draw);
  addEventListener('resize', () => { if (devicePixelRatio !== dpr) { dpr = devicePixelRatio; fit.known = false; } draw(); }); draw();           // zooming the page breaks the match
}
