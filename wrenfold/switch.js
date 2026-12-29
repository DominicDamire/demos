// The way between the two collections: the page drops away, through the cloud, past the blue edge of the Earth, and the first watch of the other page comes in. home.js and space.js ask for this file once their 3D stands.
// It is one tall picture that slides past the window. From the top: the page of Space, the sky (img/sky.webp, whose upper end is the strip at the foot of Space), the page of the Earth. All of it moves as one. The movement runs from Earth, 0, to Space, 1, or back.
// The other page is really that page, its own html and css without the scripts, in a frame that nobody can reach. So its menu, its words and its strip stand where they will stand, and its picture is the still it opens with.
// At the end the browser follows the link as always and arrive.js sees where the visitor came from. Where any of this is missing, the link is a link.
const LAST = 1800, EASE = 'cubic-bezier(.56, 0, .24, 1)', BACK = 'cubic-bezier(.76, 0, .44, 1)'; // how long it takes, and its pace (BACK is EASE turned round, for a run in reverse)
const TALL = 1140, FADE = 0.28, EDGE = 244, STRIP = 156; // img/sky.webp in its own pixels: how high it is, the part of it that fades out at the foot, how much of it stands in the window in Space, and how much of that is the strip
const space = document.body.classList.contains('space'), there = space ? './' : 'space.html', links = document.querySelectorAll(`a[href="${there}"]`), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), make = (tag, css, to) => { const e = document.createElement(tag); e.style.cssText = css; to?.append(e); return e; };
const drawn = async (i, tries = 5) => { try { await i.decode(); } catch (e) { if (tries) { await new Promise(ok => setTimeout(ok, 150)); return drawn(i, tries - 1); } if (!i.naturalWidth) throw e; } }; // decode() also fails when a picture takes another of its sources just then, as in a frame that is new
let coming, ready, asked, skies, clouds, frame, moves = [];

async function prepare() {
  const page = new DOMParser().parseFromString(await (await fetch(there)).text(), 'text/html'); page.querySelectorAll('script, link[rel*=preload], #loading, .skip, main > section, footer').forEach(e => e.remove());
  page.querySelectorAll('.early img').forEach(i => { i.loading = 'eager'; }); // far outside the window a lazy one never comes
  page.documentElement.className = 'arrived'; if (space) page.body.dataset.room = 'yard';
  const over = make('div', 'position:fixed;inset:0;z-index:50;overflow:hidden;pointer-events:none;contain:strict'); over.inert = true; over.setAttribute('aria-hidden', 'true');
  frame = make('iframe', `position:absolute;left:0;top:0;width:100%;height:100svh;border:0;transform:translateY(${space ? 200 : -200}%);will-change:transform`, over); frame.tabIndex = -1;
  skies = [make('div', 'position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none;contain:strict'), over].map(to => { const sky = make('img', 'position:absolute;left:50%;top:0;width:max(100%, 720px);max-width:none;translate:-50% 0;opacity:0;will-change:transform,opacity', to); sky.src = 'img/sky.webp'; sky.alt = ''; return sky; }); // behind both pages, so that nothing shows where one ends, and before them, where its foot fades over the Earth
  clouds = [0, 1, 2].map(i => { const c = make('img', `position:absolute;left:${[-46, 8, -20][i]}%;top:0;width:${[130, 150, 170][i]}%;height:${[50, 62, 74][i]}%;max-width:none;opacity:0;will-change:transform,opacity`, over); c.src = 'img/cloud.webp'; c.alt = ''; return c; });
  const loaded = new Promise((ok, no) => { frame.onload = ok; setTimeout(no, 20000); }); frame.srcdoc = '<!doctype html>' + page.documentElement.outerHTML; skies[0].parentNode.setAttribute('aria-hidden', 'true'); document.body.append(skies[0].parentNode, over);
  await Promise.all([loaded, ...[...skies, ...clouds].map(i => drawn(i))]); const inside = frame.contentDocument; inside.documentElement.style.overflow = 'hidden'; await inside.fonts.ready;
  await Promise.all([...inside.querySelectorAll('.early img')].filter(i => i.offsetWidth).map(i => drawn(i))); ready = true;
}

function go(e) {
  if (moves.length || calm.matches || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !coming || asked && !ready) return; e.preventDefault();
  if (!ready) { const a = e.currentTarget; asked = true; Promise.race([coming, new Promise(ok => setTimeout(ok, 1200))]).then(() => ready ? a.click() : location.href = there); return; } // pressed before the other page is here: it gets a moment, then the link is a link
  const inside = frame.contentDocument, H = innerHeight, k = (space ? document : inside).querySelector('.go .pic').offsetHeight / STRIP, tall = TALL * k, end = frame.offsetHeight - EDGE * k, start = FADE * tall - tall; // the sky begins with only its fading foot in the window, and ends on the strip
  const run = (el, frames) => moves.push(el.animate(frames, { duration: LAST, easing: space ? BACK : EASE, fill: 'both', direction: space ? 'reverse' : 'normal' })), slide = (el, a, b) => run(el, { transform: [a, b].map(v => `translateY(${v.toFixed(1)}px)`) });
  root.classList.add('flying'); for (const i of skies) { i.style.height = tall + 'px'; slide(i, start, end); } const mine = document.querySelectorAll('main, footer');
  for (const m of mine) { const { top, bottom } = m.getBoundingClientRect(); m.style.clipPath = `inset(${Math.max(0, -top)}px 0 ${Math.max(0, bottom - H)}px)`; } // of this page only what the window shows
  for (const m of space ? [frame] : mine) slide(m, 0, end - start); for (const m of space ? mine : [frame]) slide(m, start - end, 0);
  run(skies[0], { opacity: [1, 1] }); run(skies[1], [{ opacity: 0 }, { opacity: 1, offset: 0.03 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }]);
  clouds.forEach((c, i) => { slide(c, -H * [1, 1.5, 2.6][i], H * [2.6, 2.4, 2.1][i]); run(c, [{ opacity: 0 }, { opacity: 0.8, offset: 0.15 }, { opacity: 0.8, offset: 0.8 }, { opacity: 0 }]); });
  const words = d => [...d.querySelectorAll('header, .words, .rooms, .worlds, .lights, .tags, .go .in')].map(w => [w, getComputedStyle(w).opacity]), [low, high] = space ? [inside, document] : [document, inside];
  for (const [w, opacity] of words(low)) run(w, [{ opacity }, { opacity: 0, offset: 0.12 }, { opacity: 0 }]); for (const [w, opacity] of words(high)) run(w, [{ opacity: 0 }, { opacity: 0, offset: 0.84 }, { opacity }]);
  Promise.all(moves.map(m => m.finished)).then(() => { try { sessionStorage.setItem('flew', Date.now()); } catch { /* then it opens with the loading screen */ } location.href = there; }, () => {});
}
for (const n of ['wheel', 'touchmove']) addEventListener(n, e => { if (moves.length && e.cancelable) e.preventDefault(); }, { passive: false });
addEventListener('pageshow', e => { if (e.persisted) { moves.forEach(m => m.cancel()); moves = []; root.classList.remove('flying'); document.querySelectorAll('main, footer').forEach(m => { m.style.clipPath = ''; }); } }); // the back button may show this very page again, as it was left
links.forEach(a => a.addEventListener('click', go));
const prepared = () => coming ??= prepare().catch(e => console.warn('The way over is a plain link.', e));
if (!calm.matches && !navigator.connection?.saveData && 'inert' in root && root.animate) { setTimeout(() => (window.requestIdleCallback ?? setTimeout)(prepared), 1500); links.forEach(a => a.addEventListener('pointerenter', prepared, { once: true })); }
