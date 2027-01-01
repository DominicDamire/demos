// The way between the two collections goes through the watch, as from one watch to the next (inside.js): it comes apart, the camera goes in as far as the bare plate, and round that plate the watch of the other collection closes.
// home.js and space.js ask for this file once their 3D stands. Then the other page is loaded whole, 3D and all, in a frame over this one that nobody sees or reaches, and rests there. On the plate both pages show the same picture in their own metals, so there the frame can come in.
// The frame stays and is the page from then on: nothing is loaded again, and the way back is the same way backwards. The address, the title and the back button follow.
// Pressed before the other page is ready, the watch waits open with its wheels running. Where any of this is missing, the link is a link and arrive.js opens the page on its still.
import { SWAP } from './inside.js';
const HOLD = 0.33, MOST = 15000, FADE = 200; // where it waits in the open watch and how long at most, and how the one plate gives way to the other, in ms
const space = document.body.classList.contains('space'), there = space ? 'earth.html' : './', links = document.querySelectorAll(`a[href="${there}"]`), framed = window.name === 'other' && parent !== window;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), root = document.documentElement, make = (tag, css, name) => { const e = document.createElement(tag); e.style.cssText = css; if (name) e.name = name; document.body.append(e); return e; };
let coming, frame, busy = false, over = false; // over: the other page is the one that is seen
export let live;

// what the other page has to know of this one
const stage = document.querySelector('.stage'), TRIP = 2900; // as in watch.js
let grown;
// Only one of these runs at a time: a former one that is only covered comes back when the later one is called off, and the page stays too large.
// the strip at the edge of the window has stepped back: the picture grows over the whole of it while the camera goes in, and shrinks to its place on the way out. In the middle both pages fill the window alike
function grow(from, to) { shrunk(); const r = stage.getBoundingClientRect(), k = Math.max(innerHeight / r.height, innerWidth / r.width), full = `translateY(${innerHeight / 2 - r.top - r.height / 2}px) scale(${k})`; grown = stage.animate([{ transform: from ? full : 'none' }, { transform: to ? full : 'none' }], { duration: from === to ? 1 : TRIP * (to ? HOLD : 1 - SWAP[1]), easing: 'cubic-bezier(.45,0,.4,1)', fill: 'forwards' }); }
function shrunk() { grown?.cancel(); grown = null; }
const side = { far: framed, get live() { return live; }, go: (from, to) => live.pass(framed, from, to), grow, shrunk, words: on => { root.classList.add('passes'); root.offsetWidth; root.classList.toggle('passing', !on); if (on) setTimeout(() => root.classList.remove('passes'), 500); }, title: document.title, get away() { const r = document.querySelector('#watch').getBoundingClientRect(); return live.at.d > 0.02 || Math.abs(r.top) > innerHeight / 4; } };
export function from(w, home) { live = w; side.home = home; window.side = side; if (framed) live.rest(true); else if (!calm.matches && !navigator.connection?.saveData && !(navigator.deviceMemory < 4)) setTimeout(() => (window.requestIdleCallback ?? setTimeout)(prepared), 800); }

// The name has to be there before the frame goes into the page: Chrome does not take a later one over, and the other page, not knowing it is framed, would load a page of its own, and that one again
const prepared = () => coming ??= new Promise((ok, no) => {
  frame = make('iframe', 'position:fixed;left:0;top:0;width:100vw;height:100%;border:0;z-index:50;opacity:0;pointer-events:none;background:#020203', 'other'); frame.tabIndex = -1; frame.inert = true; frame.setAttribute('aria-hidden', 'true'); frame.title = space ? 'The watches of the Earth' : 'The watches of Space'; frame.src = there;
  const t0 = performance.now(), look = () => { let w; try { w = frame.contentWindow; } catch { /* not there */ } if (w?.side?.live) ok(w); else if (w?.document.body?.classList.contains('still') || performance.now() - t0 > 60000) no(new Error('The other page has no 3D')); else setTimeout(look, 100); }; frame.onload = look;
}).catch(e => { frame?.remove(); frame = null; console.warn('The way over is a plain link.', e); });

const fade = (e, to, ms) => { const a = e.animate([{ opacity: getComputedStyle(e).opacity }, { opacity: to }], { duration: ms, easing: 'linear' }); e.style.opacity = to; return a.finished.catch(() => {}); };
async function cross(push = true) {
  if (busy) return; busy = true; const away = over, leave = () => { location.href = away ? location.pathname : there; };
  const mine = away ? frame.contentWindow.side : side;
  if (mine.away) { const c = make('div', 'position:fixed;inset:0;z-index:52;background:#020203;opacity:0;pointer-events:none'); await fade(c, 1, 140); await mine.home(); fade(c, 0, 260).then(() => c.remove()); } // further down the page there is no watch: first back to it
  mine.words(false); let other = away ? window : null; prepared().then(w => { other ??= w; }); mine.grow(0, 1);
  await mine.go(0, HOLD); if (!other) { await Promise.race([prepared(), new Promise(ok => setTimeout(ok, MOST))]); if (!other) return leave(); }
  const next = other.side; if (next.away) await next.home(); next.words(false); next.grow(1, 1); const at = next.go(SWAP[1], SWAP[1]); await mine.go(HOLD, SWAP[0]); await at;
  await fade(frame, away ? 0 : 1, FADE); over = !away; mine.live.rest(true);
  for (const e of document.body.children) if (e !== frame) e.inert = over; frame.inert = !over; frame.style.pointerEvents = over ? 'auto' : 'none'; if (over) frame.removeAttribute('aria-hidden'); else frame.setAttribute('aria-hidden', 'true'); root.style.overflow = over ? 'hidden' : '';
  if (push) history.pushState(null, '', over ? there : home); document.title = next.title;
  mine.shrunk(); next.grow(1, 0); const rest = next.go(SWAP[1], 1); setTimeout(() => next.words(true), 900); await rest; next.shrunk(); next.live.pass(); mine.live.pass(); mine.live.rest(true); mine.words(true); if (over) frame.contentWindow.focus(); busy = false;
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
