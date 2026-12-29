// The loading screen: #loading in index.html, its look is in home.css. It stays until everything the scroll will show has been made and drawn once,
// so that nothing is left to make in the middle of a scroll. It has a script tag of its own, so it moves while home.js and three.js are still on their way. After data-most seconds the page opens as it is, and the rest is made while it is read.
const box = document.querySelector('#loading'), num = box?.querySelector('[data-to]'), MOST = (box?.dataset.most ?? 0) * 1000, KEYS = [' ', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown'];
const sleep = ms => new Promise(ok => setTimeout(ok, ms)), frame = () => Promise.race([new Promise(requestAnimationFrame), sleep(120)]); // a hidden tab has no frames
const came = document.documentElement.classList.contains('arrived'); // on a still of the first picture (arrive.js): the work goes on behind it, unseen, and ends as soon as the page is scrolled
let over = !box || !came && getComputedStyle(box).display === 'none' || performance.now() > MOST, goal = 0.3, shown = 0, last = 0;
const under = over || came ? [] : [...document.body.children].filter(e => e !== box && !e.inert), late = over ? Promise.resolve() : Promise.race([sleep(MOST - performance.now()), ...came ? [new Promise(ok => addEventListener('scroll', ok, { once: true }))] : []]);

const stay = e => { if (e.type === 'wheel' || (KEYS.includes(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey)) e.preventDefault(); };
const paint = t => { // the number walks to where the work under way will end, and never back
  shown += (goal - shown) * (1 - Math.exp(-Math.min(0.1, (t - last) / 1000 || 0.016) * (over ? 16 : 3))); last = t; const p = over && shown > 0.99 ? 1 : shown, { from = 0, to = 100 } = num?.dataset ?? {}, n = Math.round(+from + (to - from) * p);
  box.style.setProperty('--p', p.toFixed(4)); box.style.setProperty('--n', n); box.setAttribute('aria-valuenow', Math.round(p * 100)); if (num) num.textContent = n.toLocaleString('en-GB'); if (box.isConnected) requestAnimationFrame(paint);
};
const lift = async () => {
  if (over) return; over = true; if (came) return; goal = 1; await sleep(260); removeEventListener('keydown', stay); under.forEach(e => { e.inert = false; }); box.classList.add('gone'); setTimeout(() => box.remove(), 700);
};
if (over || came) { box?.remove(); late.then(lift); } else { under.forEach(e => { e.inert = true; }); box.addEventListener('wheel', stay, { passive: false }); addEventListener('keydown', stay); requestAnimationFrame(paint); late.then(lift); }

export const loading = {
  get over() { return over; },
  to(part) { goal = Math.max(goal, part); }, // the work that starts now ends here, 0 to 1
  until(work) { return Promise.race([Promise.resolve(work).catch(e => console.warn('Loading:', e)), late]); }, // the work, or the end of the time
  async each(places, draw) { // one picture for each place in the scroll
    const from = goal; for (const [i, p] of places.entries()) { if (over) return; goal = from + (0.98 - from) * (i + 1) / places.length; try { await draw(p); } catch (e) { console.warn('Loading:', e); return; } await frame(); }
  },
  async done(canvas) { // canvas: the graphics card finishes what it was given before the page opens
    if (over) return; const gl = canvas?.getContext('webgl2');
    if (gl) { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (!over && !gl.isContextLost() && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED) await sleep(8); gl.deleteSync(f); }
    await lift();
  },
};
export const stops = (last, parts = 2) => Array.from({ length: last * parts + 1 }, (_, i) => i / parts); // every rest of the story and the places between
