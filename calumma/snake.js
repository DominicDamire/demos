// The snake: one drawing (viper-gl.js) from the first picture to the last. A living blue viper looks at the pointer and turns under the hand; then, as the page moves on, it slides off its branch and into a ring, turning to gold scale by scale from the tail (viper-ring.js); and the bracelet it has become stands beside the words and is turned by hand.
// Without the drawing the page's own pictures stay, the viper above the gold.
import { clamp, smooth, SHED } from './core.mjs';

export function snake() {
  const all = document.querySelector('#snake'), box = all.querySelector('.spin'), front = box.querySelector('img'), small = Math.min(screen.width, screen.height) < 700, calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (!document.body.classList.contains('live')) return;
  let yaw = 0, v = 0, held = null, x = 0, last = 0, gliding = false; const film = turning(), free = () => film.gold();
  Object.entries({ tabindex: 0, role: 'slider', 'aria-label': front.alt + '. Turn it with the arrow keys', 'aria-valuemin': 0, 'aria-valuemax': 359, 'aria-valuenow': 0, 'aria-valuetext': '0 degrees' }).forEach(([k, s]) => box.setAttribute(k, s));
  const near = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { near.disconnect(); film.load(); } }, { rootMargin: '100% 0px' }); near.observe(all);
  function draw() { const n = Math.round((yaw % 360 + 360) % 360) % 360; film.turn(); box.setAttribute('aria-valuenow', n); box.setAttribute('aria-valuetext', n + ' degrees'); }

  function glide(time) { const dt = Math.min(.05, Math.max(0, time - last) / 1000); last = time; if (held !== null || Math.abs(v) < 4) { gliding = false; return; } yaw += v * dt; v *= Math.exp(-dt / .45); draw(); requestAnimationFrame(glide); }
  const go = () => { if (!gliding) { gliding = true; last = performance.now(); requestAnimationFrame(glide); } }, used = () => box.classList.add('used');
  box.addEventListener('pointerdown', e => { if (!free() || !e.isPrimary || e.button) return; held = e.pointerId; box.setPointerCapture(held); x = e.clientX; v = 0; last = performance.now(); });
  box.addEventListener('pointermove', e => { if (e.pointerId !== held) return; const t = performance.now(), by = (e.clientX - x) / box.clientWidth * 190, dt = Math.max(4, t - last) / 1000; x = e.clientX; last = t; yaw += by; v += (by / dt - v) * .35; if (by) used(); draw(); });
  const drop = e => { if (e.pointerId !== held) return; held = null; v = calm.matches || performance.now() - last > 90 ? 0 : clamp(v, -500, 500); go(); }; box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop);
  box.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k || e.altKey || e.metaKey || e.ctrlKey) return; e.stopPropagation(); if (!free()) return; e.preventDefault(); used(); if (calm.matches) { yaw += k * 10; draw(); } else { v = clamp(v + k * 110, -400, 400); go(); } });      // stopped here, or the ring below would turn with it

  // ---- the living viper, on top of a still of the same pose in the same place. It draws only while it can be seen
  function living(room) {
    const still = room.querySelector('img'), canvas = document.createElement('canvas'); let S = null, k = true, tell = () => {};
    Object.entries({ tabindex: 0, role: 'img', 'aria-label': 'A living blue viper on a branch. Drag, or use the left and right arrow keys, to turn it' }).forEach(([a, v]) => canvas.setAttribute(a, v));
    const wake = () => { if (S) { S.hold(null); room.classList.add('alive'); } }, gone = why => tell(why);
    canvas.addEventListener('webglcontextlost', () => gone('the graphics were lost')); canvas.addEventListener('pointerdown', wake);
    return {
      async load(lost) { tell = lost; try { const { start } = await import('./viper-gl.js'); room.append(canvas); const s = await start(canvas, { small }); if (!canvas.isConnected) throw Error('it was taken away'); S = s; still.alt = ''; if (!S.W.spin) S.hold({}); S.sleep(!k); canvas.classList.add('on'); setTimeout(wake, 420); } catch (e) { gone(e); throw e; } },      // it moves only once the still under it is covered
      show(there, free) { if (there !== k) S?.sleep(!(k = there)); room.classList.toggle('gone', !free); },
      stop() { S = null; canvas.remove(); room.classList.remove('alive', 'gone'); room.removeAttribute('style'); },
      canvas, get S() { return S; } };
  }

  // ---- viper to gold: the picture is pinned, and the page drives it. D counts screens from the moment it is pinned
  function turning() {
    const [first, worn] = all.querySelectorAll('.worn'), long = all.querySelector('.turns'), viper = living(first.querySelector('.viper')), clean = new AbortController(), on = { signal: clean.signal }, END = SHED.live + SHED.ring;
    let stop = false, ready = false, D = 0, seen = false, was = performance.now(), vw = 0, vh = 0, place = 0, slot = [0, 0, 1];
    /** where the ring comes to rest: the middle and the width of its place beside the words, as the drawing counts them */
    function measure() { vw = long.clientWidth; vh = worn.offsetHeight; slot = [(box.offsetLeft + box.offsetWidth / 2) / vw * 2 - 1, 1 - (box.offsetTop + box.offsetHeight / 2) / vh * 2, box.offsetWidth / vw]; }
    const where = () => -long.getBoundingClientRect().top / vh, gold = () => ready && D >= SHED.live + SHED.gold, goTo = at => scrollTo({ top: scrollY + long.getBoundingClientRect().top + at * vh, behavior: 'instant' });
    addEventListener('resize', () => { const h = vh, at = place; measure(); if (h !== vh && seen && at > 0 && at < END + 1) requestAnimationFrame(() => goTo(at)); }, on);         // the same moment, whatever the window; after the films have measured themselves
    worn.addEventListener('focusin', () => { if (!gold()) goTo(SHED.live + SHED.rest + .01); }, on); viper.canvas.addEventListener('focus', () => { if (where() > .4) goTo(0); }, on);                  // Tab reaches either from anywhere, and the page follows
    const eye = new IntersectionObserver(es => { const now = es.at(-1).isIntersecting; if (now && !seen && !stop) { was = performance.now(); requestAnimationFrame(frame); } seen = now; }); eye.observe(all); measure();
    function frame(time) {
      if (stop || !seen) return; requestAnimationFrame(frame); const dt = clamp((time - was) / 1000, 0, .05); was = time; place = where();
      const to = clamp(place, 0, END), goal = yaw ? Math.max(to, SHED.live + SHED.gold) : ready ? to : Math.min(to, .3); D += (goal - D) * (1 - Math.exp(-dt / .11)); if (Math.abs(goal - D) < .0004) D = goal;            // the viper waits for the gold
      if (to < SHED.live + SHED.gold && yaw) { held = null; v = 0; const h = 360 * Math.round(yaw / 360); yaw = h + (yaw - h) * Math.exp(-dt / .12); if (Math.abs(yaw - h) < .3) yaw = 0; draw(); }               // turned away by hand: it comes round to the front before the ring opens
      viper.show(place > -1 && place < END + 1, D < .3); first.lastElementChild.classList.toggle('on', D < .4); show();
    }
    function show() {
      const at = D - SHED.live, ours = at > SHED.rest - .1; viper.S?.set({ still: smooth(.3, SHED.live, D), go: clamp(at / SHED.gold), rest: clamp((at - SHED.ease) / (SHED.rest - SHED.ease)), yaw, slot }); const there = smooth(SHED.ease, SHED.rest, at); box.style.opacity = there; viper.canvas.parentElement?.style.setProperty('--glow', 1 - there);
      worn.lastElementChild.classList.toggle('on', ours); box.classList.toggle('free', ours);
    }
    function fail(why) {
      if (stop) return; stop = true; console.warn('plain snake:', why); clean.abort(); eye.disconnect(); viper.stop(); const next = all.nextElementSibling, top = next.getBoundingClientRect().top, here = all.getBoundingClientRect().top < innerHeight / 2 && top > 0, late = D >= SHED.live + SHED.gold;
      all.classList.add('plain'); ['style', 'tabindex', 'role', 'aria-label', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext'].forEach(k => box.removeAttribute(k)); box.classList.remove('ready', 'free');
      if (here) (late ? worn : all).scrollIntoView({ behavior: 'instant' }); else if (top <= 0) scrollBy({ top: next.getBoundingClientRect().top - top, behavior: 'instant' });
    }
    return window.snake = { gold, turn: show, get viper() { return viper.S; }, get D() { return D; }, async load() { try { await viper.load(fail); await viper.S.gild(); if (!stop) { ready = true; box.classList.add('ready'); show(); } } catch (e) { fail(e); } } };
  }
}
