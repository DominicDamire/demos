// The page: a thin bar while the film comes, then the film: the paw, the wall with the logo, the wall becomes the can. The line of cans is built in 3D behind it (site.js) and takes the can over where it stands.
// Nothing waits on purpose. A click, a tap or a key during the film goes to the can.
// The film is made beforehand (make/tail.mjs, join.py, steady.py). Drawn live, the can came out of the wall at half the pictures, and a second 3D scene had to be built first
const main = document.querySelector('main'), drawn = main.querySelector('.drawn'), bar = main.querySelector('.bar'), film = main.querySelector('video'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const over = () => { main.classList.add('done'); dispatchEvent(new CustomEvent('strike:over')); }; // the line of cans starts here
const still = (src = 'art/still.jpg') => { film.remove(); drawn.hidden = false; drawn.src = src; main.classList.remove('live'); main.classList.add('still'); bar.setAttribute('aria-valuenow', 100); over(); }; // the last picture of the film
const wait = ms => new Promise(ok => setTimeout(ok, ms)), first = (...names) => new Promise(ok => { for (const n of names) film.addEventListener(n, () => ok(n), { once: true }); });
const aspect = innerWidth / innerHeight, tall = aspect < 1.02, near = Math.max(1, aspect / (tall ? 0.7 : 2)); // the films are 0.7 and 2 wide. A wider window cuts them above and below, and the can comes that much nearer
const SEAT = [1, -0.00017, -0.00001, 0, 0.00017, 0.99372, 0.11195, 0, 0, -0.11195, 0.99371, 0, 0.00035, 0.17867, -16.68488, 1].map((x, i) => i < 14 ? x * near : x); // where the can stands in the film's last picture, as the eye sees it. tail.mjs prints it
async function shot() {
  let fail, cut; const failed = new Promise(ok => { fail = ok; }), skipped = new Promise(ok => { cut = ok; }), ready = first('canplaythrough'), playing = first('playing').then(() => main.classList.add('paw')), ended = first('ended'), late = wait(8000); film.addEventListener('error', fail); ready.then(() => film.play()).catch(fail); // refused: a phone that saves power plays no film by itself
  film.addEventListener('progress', () => { const b = film.buffered, p = b.length && film.duration ? b.end(b.length - 1) / film.duration : 0; bar.style.setProperty('--p', p); bar.setAttribute('aria-valuenow', Math.round(p * 100)); });
  const skip = e => { if (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Tab') return; if (main.classList.contains('paw') && film.duration) { film.currentTime = film.duration - 0.05; setTimeout(cut, 400); } }, on = ['pointerdown', 'keydown']; for (const k of on) addEventListener(k, skip);
  addEventListener('strike:hold', e => { e.detail.seat = SEAT; }, { once: true }); film.src = `art/open-${tall ? 'phone' : 'wide'}.mp4`;
  await Promise.race([ready, failed, wait(2500)]); main.classList.add('live'); // site.js starts on the line of cans
  await Promise.race([playing, failed, late]); if (main.classList.contains('paw')) await Promise.race([ended, skipped, failed, wait(7000)]); for (const k of on) removeEventListener(k, skip);
  bar.setAttribute('aria-valuenow', 100); if (main.classList.contains('paw') && !film.error) over(); else still(tall ? 'art/open-phone.jpg' : undefined);
}
const able = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
if (calm || !able()) still(); else shot().catch(e => { console.warn('Film:', e); still(); });
