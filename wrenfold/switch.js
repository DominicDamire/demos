// The way between the two collections is straight up, through clouds, and straight down again. The page of the Earth slides down out of the window, one thick layer of cloud comes, and the page of Space already stands behind it: out of the clouds one sees its watch at once, over their horizon. clouds.js draws the clouds.
// The blue edge of the Earth, the strip at the foot of the page of Space, is what that horizon sinks to, so it is never gone: a copy of it (rim) takes over from the clouds at the end.
// home.js and space.js ask for this file once their 3D stands. Then the other page is loaded whole, 3D and all, in a frame over this one that nobody sees or reaches, and rests there. So nothing loads in between.
// The frame stays and is the page from then on, and the way back is the same way backwards. The address, the title and the back button follow.
// Pressed before the other page is ready, it goes as soon as that page stands. Where any of this is missing, the link is a link and arrive.js opens the page on its still.
import { clouds } from './clouds.js';
const LAST = 2900, WAY = 3.4, MOST = 15000; // how long it takes in ms, how fast the page of the Earth leaves, in windows, and how long it waits at most for the other page, in ms
const space = document.body.classList.contains('space'), there = space ? 'earth.html' : './', links = document.querySelectorAll(`a[href="${there}"]`), framed = window.name === 'other' && parent !== window;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), root = document.documentElement, make = (tag, css, name) => { const e = document.createElement(tag); e.style.cssText = css; if (name) e.name = name; document.body.append(e); return e; };
let coming, frame, sheet, sky, rim, edge, busy = false, over = false; // over: the other page is the one that is seen
export let live;

// what the other page has to know of this one
const side = { far: framed, get live() { return live; }, words: on => { root.classList.add('passes'); root.offsetWidth; root.classList.toggle('passing', !on); if (on) setTimeout(() => root.classList.remove('passes'), 500); }, title: document.title, get away() { const r = document.querySelector('#watch').getBoundingClientRect(); return live.at.d > 0.02 || Math.abs(r.top) > innerHeight / 4; } };
export function from(w, home) { live = w; side.home = home; window.side = side; if (framed) live.rest(true); else if (!calm.matches && !navigator.connection?.saveData && !(navigator.deviceMemory < 4)) setTimeout(() => (window.requestIdleCallback ?? setTimeout)(prepared), 800); }

// The name has to be there before the frame goes into the page: Chrome does not take a later one over, and the other page, not knowing it is framed, would load a page of its own, and that one again
const prepared = () => coming ??= new Promise((ok, no) => {
  frame = make('iframe', 'position:fixed;left:0;top:0;width:100vw;height:100%;border:0;z-index:50;opacity:0;pointer-events:none;background:#020203', 'other'); frame.tabIndex = -1; frame.inert = true; frame.setAttribute('aria-hidden', 'true'); frame.title = space ? 'The watches of the Earth' : 'The watches of Space'; frame.src = there;
  const t0 = performance.now(), look = () => { let w; try { w = frame.contentWindow; } catch { /* not there */ } if (w?.side?.live) ok(w); else if (w?.document.body?.classList.contains('still') || performance.now() - t0 > 60000) no(new Error('The other page has no 3D')); else setTimeout(look, 100); }; frame.onload = look;
}).then(async w => { sheet = make('canvas', 'position:fixed;left:0;top:0;width:100vw;height:100%;z-index:52;pointer-events:none;visibility:hidden'); sheet.setAttribute('aria-hidden', 'true'); sky = await clouds(sheet); sky.fit(.14); for (const x of [0.2, 0.5, 0.8]) sky.paint(x, 0); /* once unseen, so that nothing is left to make on the way */ return w; }).catch(e => { frame?.remove(); sheet?.remove(); frame = null; console.warn('The way over is a plain link.', e); });

const turn = t => { t = Math.min(1, Math.max(0, t)); return t * t * t * (t * (6 * t - 15) + 10); }, pace = t => 0.35 * t + 0.65 * turn(t); // away at once, fastest in the clouds
// x: 0 at the page of the Earth, 1 at the page of Space
function stand(x) {
  const H = innerHeight, s = Math.min(1, Math.max(0, (x - 0.34) / 0.62)), above = x < 0.32 ? -WAY : -0.16 * (1 - s * s * (3 - 2 * s)), below = x * WAY, y = k => `translateY(${(k * H).toFixed(1)}px)`, mine = space ? above : below, other = space ? below : above; /* the page of Space takes its place while there is nothing but cloud to see */ for (const e of document.body.children) if (e !== frame && e !== sheet && e !== rim && !e.matches('.skip')) e.style.transform = y(mine); /* the link that waits above the window for the keyboard stays there */ if (frame) frame.style.transform = y(other);
  sky.paint(x, 1 - below); rim.style.opacity = Math.min(1, Math.max(0, (x - 0.84) / 0.13));
}
async function cross(push = true) {
  if (busy) return; busy = true; const away = over, mine = away ? frame.contentWindow.side : side, leave = () => { location.href = away ? location.pathname : there; }, up = away === space; // up: from the Earth to Space
  const w = await Promise.race([prepared(), new Promise(ok => setTimeout(ok, MOST))]), other = away ? window : w; if (!w || sky.lost) return leave();
  const next = other.side; if (next.away) await next.home(); next.words(false); mine.words(false); next.live.rest(false); mine.live.rest(true); // it moves too fast to see its hands stand still
  edge = (space ? document : frame.contentDocument).querySelector('.go .pic'); const look = edge.ownerDocument.defaultView.getComputedStyle(edge), tall = edge.offsetHeight; // the page of Space has it
  rim = make('div', `position:fixed;left:0;right:0;bottom:0;height:${tall}px;z-index:53;pointer-events:none`); for (const k of ['backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat', 'maskImage', 'webkitMaskImage']) rim.style[k] = look[k]; edge.style.visibility = 'hidden';
  sky.fit(tall * 0.8 / innerHeight); sheet.style.visibility = 'visible'; frame.style.opacity = 1; let t = 0, was = 0, said = false;
  await new Promise(done => { const step = now => { t += was ? Math.min(50, now - was) / LAST : 0; was = now; if (t > 0.7 && !said) { said = true; next.words(true); } const x = pace(Math.min(1, t)); stand(up ? x : 1 - x); t < 1 ? requestAnimationFrame(step) : done(); }; requestAnimationFrame(step); });
  rim.remove(); edge.style.visibility = ''; if (up) edge.parentElement.querySelector('.in').animate([{ opacity: 0 }, { opacity: 1 }], 400); over = !away; for (const e of document.body.children) if (e !== frame && e !== sheet) { e.style.transform = ''; e.inert = over; } frame.style.transform = ''; frame.style.opacity = over ? 1 : 0; sheet.style.visibility = 'hidden';
  frame.inert = !over; frame.style.pointerEvents = over ? 'auto' : 'none'; if (over) frame.removeAttribute('aria-hidden'); else frame.setAttribute('aria-hidden', 'true'); root.style.overflow = over ? 'hidden' : '';
  if (push) history.pushState(null, '', over ? there : home); document.title = next.title; mine.words(true); if (over) frame.contentWindow.focus(); busy = false;
  if (wanted() !== over) cross(false); // the back button was pressed on the way
}
const home = location.pathname + location.search, wanted = () => /earth\.html$/.test(location.pathname) === space; // which page the address in the bar asks for
function go(e) {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || calm.matches || !live) return;
  try { sessionStorage.removeItem('flew'); } catch { /* no storage */ } // arrive.js took it for a plain link
  if (framed) { e.preventDefault(); parent.dispatchEvent(new Event('cross')); } else if (coming && frame || !coming) { prepared(); e.preventDefault(); cross(); }
}
links.forEach(a => a.addEventListener('click', go));
if (!framed) { addEventListener('cross', () => cross()); addEventListener('popstate', () => { if (frame && !busy && wanted() !== over) cross(false); }); }
