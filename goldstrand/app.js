'use strict'
/* Home page only. $, bar and REDUCE come from site.js. */

/* ==========================================================================================
   THE STRAND. Ported number for number from app/src/v2/V2.tsx, where the reasons are written
   down. The motion there is locked, so it is locked here too: clinic/check.py runs both pages
   through the same scroll and fails if one frame differs.

   Scrolling moves an unbounded phase; the frame on screen is a triangle wave of it, so the shell
   opens and then closes again however far you go. When nobody is scrolling it drifts by itself.
   ========================================================================================== */
const LOOP_SPEED = 1.5, LOOP_COMP = 1.4388
const BREAK = 0.431, PIVOT = 0.318
const FPS = 50, SEEK_MS = 16
const warp = p => p <= PIVOT ? (p / PIVOT) * BREAK : BREAK + ((p - PIVOT) / (1 - PIVOT)) * (1 - BREAK)
const mod2 = x => ((x % 2) + 2) % 2

const stage = $('.stage')
const video = $('.bg video')
/* chosen once: swapping the file mid-scroll would lose the place in it. Not the 40 MB file: Safari's
   engine stops for 1.7 s while scrolling it. */
video.src = innerWidth < 700 ? 'dna-loop-sm.mp4' : 'dna-loop-c.mp4'

/* iOS will not seek a video it has never been allowed to play, so play and pause it once, and
   keep trying on every touch until a seek has really landed */
let armed = false
const arm = () => { if (!armed) video.play().then(() => video.pause()).catch(() => {}) }
video.addEventListener('seeked', () => { armed = true }, { once: true })
video.addEventListener('loadedmetadata', arm)
video.addEventListener('canplay', arm)
for (const e of ['touchstart', 'pointerdown', 'click']) addEventListener(e, arm, { passive: true })
arm()

let rawY = 0, travelPx = 1, offscreen = false

/* The words follow the strand, not the scroll position. It drifts while nobody scrolls, so the
   scroll alone cannot know whether the shell is on or off. dir is the way the phase is moving. */
let lineSince = 0
function sayLine(clip, now) {
  const opening = dir > 0 === mod2(phase) <= 1
  const say = clip < 0.4 ? 'closed' : clip >= 0.74 ? 'gold' : opening ? 'opening' : 'closing'
  /* half a second at least, so a fast flick does not strobe through all four */
  if (say === stage.dataset.say || now - lineSince < 500) return
  stage.dataset.say = say
  lineSince = now
}
function onScroll() {
  const rect = stage.getBoundingClientRect()
  const travel = stage.offsetHeight - innerHeight
  const p = travel > 0 ? Math.min(1, Math.max(0, -rect.top / travel)) : 0
  offscreen = rect.bottom <= 0
  rawY = Math.max(0, scrollY)          /* never negative: a rubber-band pull must not scrub */
  travelPx = Math.max(1, travel)
  const over = Math.max(0, 1 - p * 5)
  stage.style.setProperty('--over', over.toFixed(3))
  stage.classList.toggle('is-read', over === 0)

  bar.classList.toggle('is-first', over > 0.15)
}

let phase = 0, dir = 1, lastY = 0, quiet = 9, touching = false
let last = performance.now(), lastSeek = 0, mirrored = false, flipTimer = 0

function tick(now) {
  requestAnimationFrame(tick)
  if (!video.duration) return
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  const dp = (rawY - lastY) / travelPx
  lastY = rawY
  if (offscreen) return

  const was = phase
  phase += dp
  if (dp !== 0) dir = dp > 0 ? 1 : -1
  quiet = touching ? 0 : quiet + dt
  const idle = Math.max(0.22, Math.min(1, Math.max(0, (quiet - 0.02) / 0.12)))
  const tri = mod2(phase)
  const bell = Math.max(Math.abs(Math.sin(warp(tri <= 1 ? tri : 2 - tri) * Math.PI)), 0.55)
  if (!REDUCE) phase += dir * (Math.PI / (2 * video.duration)) * LOOP_SPEED * LOOP_COMP * bell * dt * idle
  const t2 = mod2(phase)
  const clip = warp(t2 <= 1 ? t2 : 2 - t2)
  const t = Math.round(clip * (video.duration - 0.05) * FPS) / FPS

  /* a seek into a part that has not downloaded cancels the download, so wait for it instead */
  let here = false
  for (let i = 0; i < video.buffered.length; i++)
    if (t >= video.buffered.start(i) && t <= video.buffered.end(i)) { here = true; break }
  if (!here) { phase = was; return }
  sayLine(clip, now)

  /* the way back is shown upside down, so the strand keeps turning the same way. The cut is spent
     where the frame is full of flying shell. */
  const mir = mod2(Math.floor(phase)) === 1
  if (!REDUCE && mir !== mirrored) {
    mirrored = mir
    video.classList.toggle('is-mir', mir)
    video.classList.add('is-flip')
    clearTimeout(flipTimer)
    flipTimer = setTimeout(() => video.classList.remove('is-flip'), 200)
  }
  if (now - lastSeek < SEEK_MS) return
  if (Math.abs(video.currentTime - t) >= 0.5 / FPS) { video.currentTime = t; lastSeek = now }
}

const down = () => { touching = true; quiet = 0 }
const up = () => { touching = false }
addEventListener('touchstart', down, { passive: true })
addEventListener('touchmove', down, { passive: true })
addEventListener('touchend', up, { passive: true })
addEventListener('touchcancel', up, { passive: true })
addEventListener('wheel', e => { if (Math.abs(e.deltaY) > 4) quiet = 0 }, { passive: true })
addEventListener('scroll', onScroll, { passive: true })
addEventListener('resize', onScroll, { passive: true })
/* a reload starts the strand over, so it has to start at the top as well. A link to a part of the
   page, and the Back button from another page, go where they point. */
if (!location.hash && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') {
  history.scrollRestoration = 'manual'
  scrollTo(0, 0)
}
addEventListener('click', e => { if (e.target.closest('a[href]')) history.scrollRestoration = 'auto' })
onScroll()
requestAnimationFrame(tick)
