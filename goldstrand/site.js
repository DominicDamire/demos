'use strict'
/* Everything the pages share. app.js holds the strand and loads on the home page only. */
const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => [...el.querySelectorAll(s)]
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches
const bar = $('.bar')
const query = new URLSearchParams(location.search)

/* the bar wears the colour of whatever it is lying on */
function tone() {
  const y = bar.offsetHeight / 2
  const under = $$('[data-tone]:not(.bar)').find(s => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y })
  if (under) bar.dataset.tone = under.dataset.tone
}
addEventListener('scroll', tone, { passive: true })
addEventListener('resize', tone, { passive: true })
/* on a phone the links are a popover, and a link to a part of the same page must put it away */
$('nav', bar).addEventListener('click', e => { const n = e.currentTarget; if (e.target.closest('a') && n.matches(':popover-open')) n.hidePopover() })

/* ---------- the tests ----------
   One place for names, prices and times. Three steps in words on every result and no percentages
   anywhere: likelihood, not a verdict. A row is: name, genes, scale, the invented result, meaning. */
const ODDS = ['Less likely', 'Typical', 'More likely']
const COPIES = ['Not found', 'One copy', 'Two copies']
const SPEED = ['Slower', 'Typical', 'Faster']
const MANY = 'Many small variants'
const TESTS = [
  { id: 'heart', name: 'Heart', line: 'Cholesterol, clots and blood pressure.', subject: ['health'], price: 150, weeks: 4, talk: '40 minutes', related: ['medicines', 'family', 'full'],
    looks: [
      ['Inherited high cholesterol', 'LDLR, APOB, PCSK9', ODDS, 0, 'Some changes in these genes keep cholesterol high from birth. A blood test shows what yours is today.'],
      ['Blood clots in the veins', 'F5, F2', ODDS, 2, 'Two known variants raise the chance of a clot. Most people who carry one never have a clot.'],
      ['High blood pressure', MANY, ODDS, 1, 'Each variant adds a little. Weight, salt and exercise count too.'],
    ],
    cannot: ['Whether you will have a heart attack or a stroke.', 'How your heart is working today. That takes a doctor and other tests.', 'That you are in the clear. Keep going to your usual check-ups.'],
    note: '“More likely” means more than most people, not certain. We would ask about your family and, if you agree, write to your GP.' },
  { id: 'medicines', name: 'Medicines', line: 'How fast your body handles three common ones.', subject: ['health'], price: 130, weeks: 3, talk: '20 minutes', related: ['heart', 'food', 'full'],
    looks: [
      ['Clopidogrel, to prevent clots', 'CYP2C19', SPEED, 0, 'The body has to switch this medicine on. Some people do that slowly, so it may work less well for them.'],
      ['Codeine, for pain', 'CYP2D6', SPEED, 1, 'The body turns codeine into morphine. Some people do it very fast, others hardly at all.'],
      ['Ibuprofen, for pain', 'CYP2C9', SPEED, 1, 'Some people clear it slowly, so it stays in the body for longer.'],
    ],
    cannot: ['Which medicine or dose to take. That is for whoever prescribes it.', 'Whether you are allergic to a medicine.', 'How your medicines will mix with each other.'],
    note: 'This is how fast your body is likely to process them. Never change a medicine because of a report. Show it to whoever prescribed it.' },
  { id: 'food', name: 'Food', line: 'Milk, gluten and coffee.', subject: ['daily'], price: 95, weeks: 3, talk: '20 minutes', related: ['sleep', 'everyday', 'medicines'],
    looks: [
      ['Trouble with milk', 'LCT', ODDS, 0, 'Shows whether you are likely to go on making lactase, which digests milk, as an adult.'],
      ['Coeliac disease', 'HLA-DQ2, HLA-DQ8', ODDS, 1, 'Nearly everyone with coeliac disease carries one of these. So do many people who never get it.'],
      ['Coffee keeping you awake', 'CYP1A2, ADORA2A', ODDS, 2, 'Some people clear caffeine slowly, or feel it more.'],
    ],
    cannot: ['Whether you have coeliac disease. That starts with a blood test from your GP, while you are still eating gluten.', 'Whether you have a food allergy.', 'What to eat, or what you should weigh.'],
    note: 'Genes are one part of this. If a food makes you ill, see your GP, whatever this page says.' },
  { id: 'family', name: 'Family planning', line: 'What you could pass on without knowing.', subject: ['family'], price: 165, weeks: 4, talk: '40 minutes', related: ['heart', 'medicines', 'full'],
    looks: [
      ['Cystic fibrosis', 'CFTR', COPIES, 0, 'It takes two changed copies of one gene, one from each parent.'],
      ['Sickle cell', 'HBB', COPIES, 0, 'Two copies cause the disease. People with one copy are usually well.'],
      ['Haemochromatosis', 'HFE', COPIES, 1, 'Two copies can make the body store too much iron. Many people with two never fall ill.'],
    ],
    cannot: ['Whether a baby will be healthy.', 'Every inherited condition. We look for three, and for the known changes, not the rarest ones.', 'Anything about a pregnancy that has already begun. Speak to your midwife or GP.'],
    note: 'People with one copy are usually well. It can matter if you are planning children, so your partner may want a test too.' },
  { id: 'everyday', name: 'Everyday traits', line: 'Muscle, bitter tastes and a red face after wine.', subject: ['daily'], price: 70, weeks: 2, talk: '20 minutes', related: ['food', 'sleep', 'skin'],
    looks: [
      ['Fast-twitch muscle', 'ACTN3', ODDS, 1, 'One gene with a small effect on sprinting and power. Training matters far more.'],
      ['Tasting bitterness', 'TAS2R38', ['Weaker', 'Typical', 'Stronger'], 2, 'Part of why sprouts taste bitter to some people and not to others.'],
      ['Going red after alcohol', 'ALDH2', ODDS, 0, 'Some people break alcohol down in a way that turns the face red.'],
    ],
    cannot: ['How good you will be at a sport.', 'Intelligence, talent or character.', 'Whether alcohol is safe for you.'],
    note: 'The lighter end of the report. Good to know, and nothing you need to act on.' },
  { id: 'sleep', name: 'Sleep', line: 'Your body clock, and how long you tend to sleep.', subject: ['daily'], price: 80, weeks: 3, talk: '20 minutes', related: ['food', 'everyday', 'skin'],
    looks: [
      ['Body clock', MANY, ['Earlier', 'Typical', 'Later'], 0, 'Whether you lean towards early mornings or late nights. Age and habit shift it too.'],
      ['Restless legs', 'MEIS1, BTBD9', ODDS, 1, 'Some variants are more common in people with restless legs. Low iron can play a part too.'],
      ['Length of sleep', 'PAX8 and others', ['Shorter', 'Typical', 'Longer'], 1, 'A small pull towards shorter or longer nights.'],
    ],
    cannot: ['Why you are sleeping badly now.', 'Whether you have insomnia or sleep apnoea. Your GP can help with both.', 'Exactly how much sleep you need.'],
    note: 'If you are tired most days, see your GP, whatever this page says.' },
  { id: 'skin', name: 'Skin', line: 'Sunburn, eczema and psoriasis.', subject: ['health'], price: 80, weeks: 2, talk: '20 minutes', related: ['everyday', 'sleep', 'heart'],
    looks: [
      ['Burning in the sun', 'MC1R', ODDS, 2, 'Variants linked with red hair, fair skin and burning easily.'],
      ['Eczema', 'FLG', ODDS, 1, 'This gene helps skin hold water. Changes in it make eczema more likely.'],
      ['Psoriasis', 'HLA-C', ODDS, 0, 'One version of this gene is more common in people with psoriasis. Most who carry it never get it.'],
    ],
    cannot: ['Whether a mole is safe. Show your GP any mole that changes.', 'Whether you will get skin cancer.', 'Which cream will suit you.'],
    note: 'Sun cream is worth it either way. Show your GP any mole that changes, whatever this page says.' },
]
const SINGLES = [...TESTS]
const SUM = SINGLES.reduce((n, t) => n + t.price, 0)
TESTS.push({ id: 'full', name: 'The full test', line: 'All seven, read from one tube.', subject: ['health', 'daily', 'family'], price: 450, weeks: 5, talk: 'An hour', related: ['heart', 'medicines', 'family'],
  looks: SINGLES.map(t => [t.name, '', null, 0, t.looks.map(r => r[0].split(',')[0]).join(', ') + '.']),
  cannot: ['What you will or will not get. It shows what is more or less likely.', 'Everything. We read some of your genes, not all of them.', 'Your inherited risk of cancer. We do not test for it. If it runs in your family, ask your GP about NHS genetics services.'] })
const byId = id => TESTS.find(t => t.id === id)
const pounds = n => '£' + n.toLocaleString('en-GB')
const hrefOf = t => `test.html?id=${t.id}`

/* a photo of its own for each test; the number keeps the subject in view when the crop is narrow */
const SHOT = { heart: 80, medicines: 79, food: 80, family: 88, everyday: 79, sleep: 85, skin: 82, full: 100 }
const pic = (t, how) => `<img src="img/test-${t.id}.webp" alt="" width="1344" height="756" style="object-position:${SHOT[t.id]}% 50%" ${how}>`

/* ---------- depth ----------
   In five of the photos the object stands free of its scene: layers.py cut them in two. With a mouse the object moves a little
   more than what is behind it, and a little on scroll. At most 3.3% of the picture, which is 12% of the object, as on ligarent.com.
   Without a mouse or with reduced motion none of this runs and the one photo stays. */
const deep = t => ['heart', 'medicines', 'food', 'family', 'everyday'].includes(t.id) ? ` data-deep="${t.id}"` : ''
const DEPTH = !REDUCE && matchMedia('(hover:hover) and (pointer:fine)').matches
const REACH = .033, BEHIND = .25
const scenes = new Set()
const within = v => Math.max(-1, Math.min(1, v))
let ticking = 0, then = 0
const wake = () => { if (!ticking && scenes.size) { then = performance.now(); ticking = requestAnimationFrame(step) } }
function step(now) {
  const ease = 1 - Math.exp(-Math.max(1, Math.min(50, now - then)) / 90)
  let busy = false
  then = now
  for (const s of scenes) {
    if (!s.frame.isConnected) { scenes.delete(s); continue }
    const r = s.frame.getBoundingClientRect(), w = s.back.offsetWidth, h = s.back.offsetHeight
    if (r.bottom < 0 || r.top > innerHeight) continue
    /* a card sits still in the middle of the window, the top of a page when nothing is scrolled */
    const scrolled = s.host === s.frame ? Math.min(0, r.top / r.height) : (r.top + r.height / 2) / innerHeight * 2 - 1
    const far = REACH * Math.max(w, h * 16 / 9), x = -s.px * far, y = within(scrolled - s.py) * far * .6
    s.x += (x - s.x) * ease
    s.y += (y - s.y) * ease
    if (Math.abs(x - s.x) + Math.abs(y - s.y) > .05) busy = true
    const bx = s.x * BEHIND, by = s.y * BEHIND
    s.cut.style.transform = `translate3d(${s.x.toFixed(2)}px,${s.y.toFixed(2)}px,0)`
    /* the scene grows by just what it moved, so its edge never shows */
    s.back.style.transform = `translate3d(${bx.toFixed(2)}px,${by.toFixed(2)}px,0) scale(${(1 + 2 * Math.max(Math.abs(bx) / w, Math.abs(by) / h)).toFixed(4)})`
  }
  ticking = busy ? requestAnimationFrame(step) : 0
}
const nearby = DEPTH && new IntersectionObserver(all => all.forEach(async ({ isIntersecting, target: frame }) => {
  if (!isIntersecting) return
  nearby.unobserve(frame)
  const photo = $('img', frame)
  const [back, cut] = ['back', 'cut'].map(k => {
    const i = photo.cloneNode()
    i.loading = 'eager'
    i.src = `img/test-${frame.dataset.deep}-${k}.webp`
    return i
  })
  /* swapped only when both are ready: until then, and if one fails, the photo stays */
  try { await Promise.all([back.decode(), cut.decode()]) } catch { return }
  photo.replaceWith(back, cut)
  const host = frame.closest('.card') || frame, s = { frame, host, back, cut, x: 0, y: 0, px: 0, py: 0 }
  scenes.add(s)
  host.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return
    const r = host.getBoundingClientRect()
    s.px = within((e.clientX - r.left) / r.width * 2 - 1)
    s.py = within((e.clientY - r.top) / r.height * 2 - 1)
    wake()
  })
  host.addEventListener('pointerleave', () => { s.px = s.py = 0; wake() })
  wake()
}), { rootMargin: '300px' })
const setFree = () => DEPTH && $$('[data-deep]').forEach(f => nearby.observe(f))
if (DEPTH) { addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake, { passive: true }) }

const card = (t, h = 'h2') => `<li><a class="card${t.id === 'full' ? ' card--full' : ''}" href="${hrefOf(t)}">
  <span class="slice"${deep(t)}>${pic(t, 'loading="lazy" decoding="async"')}</span>
  <${h}>${t.name}</${h}><p>${t.line}</p>
  <p class="card__foot"><b>${pounds(t.price)}</b><span>Results in ${t.weeks} weeks</span></p></a></li>`

/* ---------- home ---------- */
if ($('.menu-list')) {
  $('.menu-list').innerHTML = TESTS.map(t => `<li><a href="${hrefOf(t)}"><b>${t.name}</b><span>${t.line}</span><em>${pounds(t.price)}</em></a></li>`).join('')
  /* the picture beside the list belongs to the test you are pointing at */
  const frame = $('.offer__pic'), rows = [...document.querySelectorAll('.menu-list a')]
  frame.innerHTML = TESTS.map(t => pic(t, 'loading="lazy" decoding="async"')).join('')
  const show = i => [...frame.children].forEach((p, k) => p.classList.toggle('is-on', k === i))
  rows.forEach((a, i) => ['pointerenter', 'focus'].forEach(on => a.addEventListener(on, () => show(i))))
  show(0)
  $('[data-full]').textContent = pounds(byId('full').price)
  $('[data-sum]').textContent = pounds(SUM)
}

/* ---------- the sample report ----------
   report.html#heart is a page of it, so a refresh and the Back button land where you were. */
const resultRow = ([name, genes, scale, at, means]) => `<details class="row"><summary>
  <span class="row__n">${name}<small>${genes}</small></span>
  <span class="row__s">${scale.map((s, k) => k === at ? `<b>${s}</b>` : `<i aria-hidden="true">${s}</i>`).join('')}</span></summary><p>${means}</p></details>`
const worthTalking = ([, , scale, at]) => scale === ODDS ? at === 2 : scale === SPEED ? at !== 1 : scale === COPIES && at > 0
function drawSheet(id) {
  const t = byId(id), i = SINGLES.indexOf(t), sheet = $('.sheet')
  sheet.style.setProperty('--at', (i + 1) / SINGLES.length)
  $('h2,h3', $('.sheet__body', sheet)).textContent = t ? t.name : 'Summary'
  $('.sheet__rows').innerHTML = t ? t.looks.map(resultRow).join('')
    : SINGLES.flatMap(s => s.looks.filter(worthTalking).map(r => `<a class="row" href="#${s.id}"><span class="row__n">${r[0]}<small>${s.name}</small></span><span class="row__w">${r[2][r[3]]}</span></a>`)).join('')
  $('.sheet__note p').textContent = t ? t.note : 'These are the results worth talking about first. None of them is a diagnosis. Nothing in the rest needs following up.'
}
if ($('.sheet')) {
  const pages = $('.areas')
  if (!pages) drawSheet('heart')
  else {
    const ids = ['summary', ...SINGLES.map(t => t.id)], nameOf = id => id === 'summary' ? 'Summary' : byId(id).name
    const sheet = $('.sheet'), pager = $('.pager')
    pages.innerHTML = ids.map(id => `<a href="#${id}">${nameOf(id)}</a>`).join('')
    const show = first => {
      const at = Math.max(0, ids.indexOf(location.hash.slice(1)))
      drawSheet(ids[at])
      $$('a', pages).forEach((a, k) => {
        if (k === at) { a.setAttribute('aria-current', 'true'); pages.scrollTo({ left: a.offsetLeft - 20 }) } else a.removeAttribute('aria-current')
      })
      pager.innerHTML = (at ? `<a href="#${ids[at - 1]}">Back to ${nameOf(ids[at - 1])}</a>` : '') +
        (ids[at + 1] ? `<a href="#${ids[at + 1]}">Next, ${nameOf(ids[at + 1])}</a>` : '<a href="tests.html">See the tests</a>')
      if (first === true) return
      sheet.classList.remove('is-in'); void sheet.offsetWidth; sheet.classList.add('is-in')
      if (sheet.getBoundingClientRect().top < 0) sheet.scrollIntoView()
    }
    addEventListener('hashchange', show)
    show(true)
  }
}

/* ---------- the catalogue ----------
   Filters and the comparison live in the address, so a refresh, a shared link and Back keep them. */
if ($('.cards')) {
  const filters = $('.filters'), pair = $('.pair')
  const PRICE = { low: p => p < 100, mid: p => p >= 100 && p <= 200, high: p => p > 200 }
  for (const s of [pair.a, pair.b]) s.innerHTML = TESTS.map(t => `<option value="${t.id}">${t.id === 'full' ? 'the full test' : t.name.toLowerCase()}</option>`).join('')
  pair.a.value = 'heart'; pair.b.value = 'full'
  for (const s of $$('select')) if ([...s.options].some(o => o.value === query.get(s.name))) s.value = query.get(s.name)
  if (pair.a.value === pair.b.value) pair.b.value = pair.a.value === 'full' ? 'heart' : 'full'

  const draw = () => {
    const { subject, price, weeks } = Object.fromEntries(new FormData(filters))
    const found = TESTS.filter(t => (!subject || t.subject.includes(subject)) && (!price || PRICE[price](t.price)) && (!weeks || t.weeks <= +weeks))
    $('.cards').innerHTML = found.map(t => card(t)).join('')
    setFree()
    $('.none').hidden = found.length > 0
    $('.count').textContent = found.length === 1 ? '1 test' : `${found.length} tests`
    $('[data-clear]').hidden = !(subject || price || weeks)

    const two = [byId(pair.a.value), byId(pair.b.value)]
    for (const [s, other] of [[pair.a, pair.b], [pair.b, pair.a]]) for (const o of s.options) o.disabled = o.value === other.value
    const list = a => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`
    const line = (h, f) => `<tr><th scope="row">${h}</th>${two.map(t => `<td>${f(t)}</td>`).join('')}</tr>`
    $('.versus').innerHTML = `<thead><tr><td></td>${two.map(t => `<th scope="col"><a href="${hrefOf(t)}">${t.name}</a></th>`).join('')}</tr></thead><tbody>` +
      line('Price', t => `<b>${pounds(t.price)}</b>`) + line('Results in', t => `About ${t.weeks} weeks`) + line('With a clinician', t => t.talk) +
      line('Looks at', t => list(t.looks.map(r => r[0]))) + line('Cannot tell you', t => list(t.cannot)) +
      line('', t => `<a class="btn btn--ink" href="book.html?test=${t.id}">Book ${t.id === 'full' ? 'the full test' : t.name.toLowerCase()}</a>`) + '</tbody>'
  }
  const change = () => {
    const q = new URLSearchParams([...new FormData(filters), ...new FormData(pair)].filter(([, v]) => v))
    history.replaceState(null, '', '?' + q + location.hash)
    draw()
  }
  for (const f of [filters, pair]) { f.addEventListener('change', change); f.addEventListener('submit', e => e.preventDefault()) }
  for (const b of $$('[data-clear]')) b.addEventListener('click', () => { for (const s of filters.elements) if (s.name) s.value = ''; change(); filters.subject.focus() })
  draw()
}

/* ---------- one test ---------- */
if ($('[data-test]')) {
  const t = byId(query.get('id')), main = $('main')
  if (!t) {
    document.title = 'Test not found | Goldstrand (concept site)'
    main.innerHTML = `<section class="lost" data-tone="ice"><h1>We don’t have that test.</h1>
      <p class="lede">The link may be old, or a letter may be missing. These are the ones we do have.</p>
      <ul class="menu-list">${TESTS.map(t => `<li><a href="${hrefOf(t)}"><b>${t.name}</b><span>${t.line}</span><em>${pounds(t.price)}</em></a></li>`).join('')}</ul></section>`
  } else {
    const full = t.id === 'full'
    document.title = `${t.name} | Goldstrand (concept site)`
    main.innerHTML = `
      <section class="face" data-tone="strand"${deep(t)}>
        ${pic(t, 'fetchpriority="high"')}
        <div class="scrim" aria-hidden="true"></div><div class="scrim scrim--lines" aria-hidden="true"></div>
        <div><h1>${t.name}</h1><p class="lede">${t.line}</p>
          <div class="face__foot"><a class="btn" href="book.html?test=${t.id}">Book for ${pounds(t.price)}</a><p>Results in about ${t.weeks} weeks</p></div></div>
      </section>
      <section class="pairing pairing--ice" data-tone="ice"><h2>What it looks at</h2>
        <ul class="facts">${t.looks.map(([n, g, , , m]) => `<li><h3>${n}</h3>${g ? `<small>${g}</small>` : ''}<p>${m}</p></li>`).join('')}</ul></section>
      <section class="pairing" data-tone="night"><h2>What it cannot tell you</h2>
        <ul class="facts facts--plain">${t.cannot.map(c => `<li><p>${c}</p></li>`).join('')}</ul></section>
      <section class="steps" data-tone="ice"><ul>
        <li><h3>How the sample is taken</h3><p>At home, with saliva. Nothing to eat or drink for half an hour, then fill one small tube. No needles.</p></li>
        <li><h3>When results come</h3><p>About ${t.weeks} weeks after the lab has your tube. We ring to arrange a time to talk.</p></li>
        <li><h3>Who explains them</h3><p>A clinician, in person or by video. ${t.talk === 'An hour' ? 'You have an hour' : `You have ${t.talk}`}, and you can bring someone.</p></li></ul>
        <p><a class="more" href="how-it-works.html">How it works</a></p></section>
      <section class="price" data-tone="gold"><p class="price__n">${pounds(t.price)}</p>
        <div class="price__what"><h2>Nothing to add.</h2>
          <ul><li>Kit and courier, both ways</li><li>Laboratory analysis</li><li>${t.talk} with a clinician</li><li>A written report to keep</li><li>A letter for your GP, if you want one</li></ul>
          ${full ? `<p>One by one, the seven come to ${pounds(SUM)}.</p>` : ''}
          <a class="btn btn--ink" href="book.html?test=${t.id}">Book this test</a></div></section>
      <section class="related" data-tone="night"><h2>Related tests</h2>
        <ul class="cards">${t.related.map(id => card(byId(id), 'h3')).join('')}</ul>
        <p><a class="more" href="tests.html?a=${t.id}&amp;b=${t.related[0]}#compare">Compare with ${byId(t.related[0]).name.toLowerCase()}</a></p></section>`
    setFree()
  }
}

/* ---------- booking ----------
   It works, and it goes nowhere: the choice lives in these variables until the page closes. Only the
   test is in the address, so a link can arrive with it chosen. */
if ($('.booking')) {
  const WINDOWS = ['8am to 10am', '10am to 12pm', '12pm to 2pm', '2pm to 4pm', '4pm to 6pm', '6pm to 8pm']
  const CLOSED = ['12-25', '12-26', '01-01']
  const MONTHS_AHEAD = 3
  const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-')
  const say = (d, o) => d.toLocaleDateString('en-GB', o)
  const LONG = { weekday: 'long', day: 'numeric', month: 'long' }
  let test = byId(query.get('test')), month = 0, day = null, slot = null

  const firstOf = k => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth() + k, 1) }
  const isOpen = d => {
    const n = new Date()
    /* the courier needs a full day, and does not run on Sundays */
    return d > new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) && d.getDay() !== 0 && !CLOSED.includes(iso(d).slice(5))
  }
  $('.pick').innerHTML = TESTS.map(t => `<label><input type="radio" name="test" value="${t.id}"><span>${t.name}<b>${pounds(t.price)}</b></span></label>`).join('')
  $('.pick').addEventListener('change', e => { test = byId(e.target.value); history.replaceState(null, '', '?test=' + test.id); drawBook() })

  function drawBook() {
    for (const r of $$('.pick input')) r.checked = !!test && r.value === test.id
    const first = firstOf(month), y = first.getFullYear(), m = first.getMonth()
    $('.cal__head p').textContent = say(first, { month: 'long', year: 'numeric' })
    $('[data-step="-1"]').disabled = month === 0
    $('[data-step="1"]').disabled = month === MONTHS_AHEAD
    $('.cal__days').replaceChildren(...Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
      const d = new Date(y, m, i + 1), b = document.createElement('button')
      b.type = 'button'
      b.textContent = i + 1
      b.dataset.d = iso(d)
      b.disabled = !isOpen(d)
      b.setAttribute('aria-label', say(d, LONG))
      b.setAttribute('aria-pressed', !!day && iso(day) === iso(d))
      b.onclick = () => { day = d; drawBook(); $(`[data-d="${iso(d)}"]`).focus() }
      if (!i) b.style.gridColumnStart = (d.getDay() + 6) % 7 + 1   /* Monday first */
      return b
    }))
    $('.slots div').replaceChildren(...WINDOWS.map(w => {
      const b = document.createElement('button')
      b.type = 'button'
      b.textContent = w
      b.setAttribute('aria-pressed', slot === w)
      b.onclick = () => { slot = w; drawBook(); $$('.slots button').find(x => x.textContent === w).focus() }
      return b
    }))
    const put = (k, v) => { const el = $(`[data-sum-${k}]`); el.textContent = v || 'Not chosen yet'; el.classList.toggle('is-empty', !v) }
    put('test', test?.name)
    put('day', day && say(day, LONG))
    put('slot', slot)
    put('results', test && `About ${test.weeks} weeks after the lab has your tube`)
    put('talk', test && test.talk)
    $('[data-total]').textContent = test ? pounds(test.price) : '£0'
    const go = $('.summary .btn')
    go.disabled = !test || !day || !slot
    go.textContent = !test ? 'Choose a test' : !day ? 'Choose a day' : !slot ? 'Choose a courier window' : 'Book this test'
  }
  function start() {
    const f = firstOf(0)
    /* at the end of a month there may be no day left in it */
    month = Array.from({ length: 31 }, (_, i) => new Date(f.getFullYear(), f.getMonth(), i + 1)).some(d => d.getMonth() === f.getMonth() && isOpen(d)) ? 0 : 1
    day = slot = null
    $('.booking').hidden = false
    $('.done').hidden = true
    drawBook()
  }
  for (const b of $$('[data-step]')) b.addEventListener('click', () => { month += +b.dataset.step; drawBook() })
  $('.summary .btn').addEventListener('click', () => {
    $('.done h1').textContent = `${say(day, LONG)}, ${slot}.`
    $('[data-done]').textContent = `${test.name}, ${pounds(test.price)}.`
    $('.booking').hidden = true
    $('.done').hidden = false
    scrollTo(0, 0)
    $('.done').focus()
  })
  $('[data-again]').addEventListener('click', () => { start(); scrollTo(0, 0); $('.pick input').focus({ preventScroll: true }) })
  start()
}

tone()
