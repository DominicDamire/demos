// On every page: the box, the menu, the window filter, one piece, hallmarks, booking. Rules first (tested in tests/shop.test.mjs), then the pages.
import { SHOP, PIECES, METALS, SIZES, gbp, priceOf, ringName, readRing, writeRing, sizeLetter } from './data.mjs';

// ---------- rules: no page needed

export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const inShop = s => s[0] !== '!';
export const bare = s => s.replace('!', '');
export const pieceOf = id => PIECES.find(p => p.id === id);
export const piecePrice = (p, size) => (size === 'Single' ? p.price / 2 : p.price); // one earring is half the pair, as in design 43
export const withSize = (p, letter) => p.sizes.map(bare).filter(s => s.split(' and ').includes(letter)); // a pair of rings has two sizes in one choice
export const sizeWords = (p, size) => (p.kind === 'ring' ? (size.includes(' and ') ? `Sizes ${size}` : `Size ${size}`) : size);
export const ringDetail = r => `${r.carat.toFixed(2)} ct, ${r.width} mm band, size ${r.size}${r.words.trim() ? `, “${r.words.trim()}” inside` : ''}`;
export const sayStock = (p, size) => {
  const two = size === 'Pair' || size.includes(' and '), what = p.kind !== 'ear' ? sizeWords(p, size) : two ? 'These' : 'This one';
  return `${what} ${two ? 'are' : 'is'} ${p.sizes.includes(size) ? 'in the shop today.' : `not in the shop today. We can make ${two ? 'them' : 'this'} in two weeks.`}`;
};

// The window filter. Values are what stands in the address
export const FILTERS = {
  kind: [['', 'Everything'], ['ring', 'Rings'], ['ear', 'Earrings'], ['neck', 'Necklaces'], ['wrist', 'Bangles']],
  metal: [['', 'Any metal'], ...Object.entries(METALS).map(([k, m]) => [k, m.short])],
  price: [['', 'Any price'], ['under-1000', 'Under £1,000'], ['1000-2000', '£1,000 to £2,000'], ['over-2000', 'Over £2,000']],
};
const label = (k, v) => FILTERS[k].find(([x]) => x === v)[1], low = s => s[0].toLowerCase() + s.slice(1);
export const sayFilter = f => label('kind', f.kind) + (f.metal ? ' in ' + low(label('metal', f.metal)) : '') + (f.price ? ' ' + low(label('price', f.price)) : '');
const inPrice = { 'under-1000': n => n < 1000, '1000-2000': n => n >= 1000 && n <= 2000, 'over-2000': n => n > 2000 };
export const readFilter = q => Object.fromEntries(Object.entries(FILTERS).map(([k, all]) => [k, all.some(([v]) => v === q.get(k)) ? q.get(k) : '']));
export const pick = f => PIECES.filter(p => (!f.kind || p.kind === f.kind) && (!f.metal || p.metal === f.metal) && (!f.price || inPrice[f.price](p.price)));
// How the trays stand so that every row of four is full: the first is large, "make" takes what is left (or stays away)
export const shapes = ids => ({
  pieces: ids.map((id, i) => (i === 0 || ids.length === 2 ? 'large' : ids.length === 7 && id === 'swallow-necklace' ? 'tall' : '')),
  make: { 0: 'large', 1: 'large', 3: 'tall', 4: '', 7: '' }[ids.length],
});

// The box. Only what was chosen is kept, prices always come from data.mjs, and anything odd in storage is dropped
export const lineKey = l => (l.ring ? writeRing(l.ring) : l.id + '/' + l.size);
export const cleanBox = raw => {
  const lines = [];
  for (const l of Array.isArray(raw?.lines) ? raw.lines : []) {
    const n = Math.min(9, Math.max(1, Math.floor(l?.n) || 1));
    if (l?.ring) lines.push({ ring: readRing(new URLSearchParams(Object.entries(l.ring))), n, ...(/^data:image\/(png|webp|jpeg);base64,/.test(l.pic) && { pic: l.pic }) });
    else if (pieceOf(l?.id)?.sizes.some(s => bare(s) === l.size)) lines.push({ id: l.id, size: l.size, n });
  }
  return { how: raw?.how === 'deliver' ? 'deliver' : 'collect', lines };
};
export const putIn = (box, line) => {
  const same = box.lines.find(l => lineKey(l) === lineKey(line));
  if (same) { same.n = Math.min(9, same.n + (line.n || 1)); if (line.pic) same.pic = line.pic; } else box.lines.push({ n: 1, ...line });
  return box;
};
// A changed line keeps its place and its number. If the box has the same thing already, the two become one
export const swap = (box, i, line) => {
  const next = { ...line, n: box.lines[i].n }, same = box.lines.find((l, j) => j !== i && lineKey(l) === lineKey(next));
  if (same) { same.n = Math.min(9, same.n + next.n); if (next.pic) same.pic = next.pic; box.lines.splice(i, 1); } else box.lines[i] = next;
  return box;
};
export const linePrice = l => (l.ring ? priceOf(l.ring).total : piecePrice(pieceOf(l.id), l.size));
export const boxSum = box => box.lines.reduce((a, l) => a + l.n * linePrice(l), 0);

// Days and times. A day is "2026-12-17", a time is "10:30", both as the clock in Birmingham shows them
const STEP = 30; // minutes
export const SHUT = { '12-25': 'Christmas Day', '12-26': 'Boxing Day', '01-01': 'New Year’s Day' }; // not in SHOP.open, but no shop opens on these
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
export const london = (d = new Date()) => { const p = Object.fromEntries(fmt.formatToParts(d).map(x => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }; };
const utc = (day, time = '00:00') => new Date(`${day}T${time}:00Z`);
export const addDays = (day, n) => new Date(+utc(day) + n * 864e5).toISOString().slice(0, 10);
export const weekday = day => utc(day).getUTCDay();
const mins = t => +t.slice(0, 2) * 60 + +t.slice(3);
const time = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const shopOpens = day => SHOP.open.includes(weekday(day)) && !SHUT[day.slice(5)];
export const slots = (day, now = new Date()) => {
  const l = london(now); if (!shopOpens(day) || day < l.day) return [];
  const all = []; for (let m = mins(SHOP.from); m + STEP <= mins(SHOP.to); m += STEP) all.push(time(m));
  return day === l.day ? all.filter(t => t > l.time) : all;
};
export const firstDay = (now = new Date()) => { let d = london(now).day; while (!slots(d, now).length) d = addDays(d, 1); return d; };
export const clock = t => { const h = +t.slice(0, 2), m = t.slice(3); return t === '12:00' ? '12 noon' : `${h % 12 || 12}${m === '00' ? '' : '.' + m}${h < 12 ? 'am' : 'pm'}`; };
export const sayDay = (day, o = { weekday: 'long', day: 'numeric', month: 'long' }) => utc(day).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' }).replace(',', '');
export const openNow = (now = new Date()) => {
  const l = london(now);
  if (shopOpens(l.day) && l.time >= SHOP.from && l.time < SHOP.to) return `Open now, until ${clock(SHOP.to)}`;
  const d = shopOpens(l.day) && l.time < SHOP.from ? l.day : (() => { let x = addDays(l.day, 1); while (!shopOpens(x)) x = addDays(x, 1); return x; })();
  return `Closed now. Open ${d === l.day ? 'today' : d === addDays(l.day, 1) ? 'tomorrow' : sayDay(d, { weekday: 'long' })} from ${clock(SHOP.from)}`;
};
// The moment when a clock in Birmingham shows this day and time
export const moment = (day, t) => { const g = utc(day, t), l = london(g); return new Date(+g - (utc(l.day, l.time) - g)); };
export const ics = ({ day, time: t, about, now = new Date() }) => {
  const z = d => d.toISOString().replace(/[-:]|\.\d+/g, ''), say = s => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n'), from = moment(day, t);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//101 Solutions//Vellamere concept site//EN', 'BEGIN:VEVENT', `UID:${z(from)}-vellamere@101solutions.dev`, `DTSTAMP:${z(now)}`,
    `DTSTART:${z(from)}`, `DTEND:${z(new Date(+from + STEP * 6e4))}`, `SUMMARY:${say(`Visit to ${SHOP.name}`)}`, `LOCATION:${say(`${SHOP.name}, ${SHOP.street}, ${SHOP.area}`)}`,
    `DESCRIPTION:${say(`${about}\nThis comes from a concept site by 101 Solutions. No shop is expecting you.`)}`, 'END:VEVENT', 'END:VCALENDAR', '']
    .map(l => l.match(/.{1,60}/gu)?.join('\r\n ') ?? '').join('\r\n'); // long lines are folded, as the format asks
};

// ---------- pages

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const KEY = 'vellamere-box';
export const loadBox = () => { try { return cleanBox(JSON.parse(localStorage.getItem(KEY))); } catch { return cleanBox(); } };
export const saveBox = box => { try { localStorage.setItem(KEY, JSON.stringify(box)); } catch { for (const l of box.lines) delete l.pic; try { localStorage.setItem(KEY, JSON.stringify(box)); } catch { /* private window: the box lasts as long as the page */ } } count(box); };
const count = (box = loadBox()) => { const n = box.lines.reduce((a, l) => a + l.n, 0); $$('[data-count]').forEach(e => { e.textContent = n; }); };
export const root = globalThis.document?.documentElement.dataset.root ?? '';

// Say on the button what happened, and leave a way to the box beside it
export const said = (btn, where) => {
  btn.dataset.was ??= btn.textContent; btn.textContent = 'In your box';
  clearTimeout(btn.timer); btn.timer = setTimeout(() => { btn.textContent = btn.dataset.was; }, 1800);
  where.innerHTML = `It is in your box. <a href="${root}box.html">See your box</a>`;
};

// Your ring size from a strip of paper. has(size) gives the choices with that size, done(choice) is called by their buttons
export const sizer = ({ has, done, not }) => {
  const d = document.createElement('dialog'); d.className = 'panel'; d.setAttribute('aria-labelledby', 'sizer-h');
  d.innerHTML = `<form method="dialog"><button class="x" aria-label="Close"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg></button></form>
    <h2 id="sizer-h">Find your ring size</h2><p>Wrap a strip of paper around your finger, mark where it meets and measure it in millimetres.</p>
    <div class="finger"><svg viewBox="-13 -13 26 26" aria-hidden="true"><circle/></svg><output></output></div>
    <label class="slide"><span><b data-mm></b> mm around</span><input type="range" min="45" max="68" step="0.5" value="54"></label>
    <p class="quiet">UK sizes. If you fall between two, take the larger one. Fingers are smaller in the cold, so measure when your hands are warm.</p><div class="after"></div>`;
  const draw = () => {
    const mm = +$('input', d).value, s = sizeLetter(mm);
    $('circle', d).setAttribute('r', mm / Math.PI / 2); $('output', d).textContent = s; $('[data-mm]', d).textContent = mm;
    $('input', d).setAttribute('aria-valuetext', `${mm} millimetres, size ${s}`);
    const all = has(s), pair = all[0] !== s;
    $('.after', d).innerHTML = !all.length ? `<p>${not}</p>` : (pair ? `<p>Size ${s} comes in ${all.length > 1 ? 'these pairs' : 'this pair'}. Measure the other finger too.</p>` : '')
      + all.map(x => `<button class="${all.length > 1 ? 'quiet-btn' : 'main'}" data-take="${x}">Choose ${pair ? '' : 'size '}${x}</button>`).join('');
  };
  d.addEventListener('input', draw);
  d.addEventListener('click', e => { if (e.target === d) d.close(); const t = e.target.closest('[data-take]'); if (t) { d.close(); done(t.dataset.take); } });
  d.addEventListener('close', () => d.remove());
  document.body.append(d); draw(); d.showModal(); $('input', d).focus();
};

const menu = () => {
  const m = $('dialog.menu');
  $('[data-menu]').addEventListener('click', () => m.showModal());
  m.addEventListener('click', e => { if (e.target.closest('[data-shut]')) m.close(); });
  matchMedia('(min-width:900px)').addEventListener('change', () => m.close());
};

const windowPage = tray => {
  const empty = $('.none'), many = $('[data-many]'), make = $('[data-make]');
  const draw = () => {
    const f = readFilter(new URLSearchParams(location.search)), got = pick(f).map(p => p.id), shape = shapes(got);
    for (const k in f) $(`[name=${k}][value="${f[k]}"]`).checked = true;
    $$('[data-id]', tray).forEach(e => { const i = got.indexOf(e.dataset.id); e.hidden = i < 0; e.dataset.shape = shape.pieces[i] ?? ''; });
    make.hidden = shape.make === undefined; make.dataset.shape = shape.make ?? '';
    $('a', make).href = `make.html?metal=${f.metal || 'rose'}&cut=emerald&carat=1`; // the ring in the tile's picture, in the metal asked for
    many.textContent = got.length === 1 ? '1 piece' : `${got.length} pieces`;
    const on = Object.keys(f).filter(k => f[k]); $('[data-fold]').textContent = on.filter(k => k !== 'kind').map(k => label(k, f[k])).join(', ') || 'Metal and price';
    empty.hidden = got.length > 0;
    if (!got.length) {
      const without = on.map(k => [k, pick({ ...f, [k]: '' }).length]).filter(([, n]) => n);
      $('div', empty).innerHTML = (without.length ? without.map(([k, n]) => `<button class="quiet-btn" data-drop="${k}">${sayFilter({ ...f, [k]: '' })}, ${n === 1 ? '1 piece' : n + ' pieces'}</button>`).join('') : '')
        + '<button class="quiet-btn" data-drop="all">Show the whole window</button>';
    }
  };
  const go = f => { const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString(); history.pushState(null, '', q ? '?' + q : location.pathname); draw(); };
  addEventListener('popstate', draw);
  $('.filters').addEventListener('change', e => go({ ...readFilter(new URLSearchParams(location.search)), [e.target.name]: e.target.value }));
  empty.addEventListener('click', e => {
    const k = e.target.dataset.drop; if (!k) return;
    go(k === 'all' ? {} : { ...readFilter(new URLSearchParams(location.search)), [k]: '' }); $('.filters input:checked').focus();
  });
  if (matchMedia('(max-width:899px)').matches) $('details.fold').open = false;
  draw();
};

const piecePage = page => {
  const p = pieceOf(page.dataset.piece), chosen = () => $('[name=size]:checked').value, note = $('[data-note]'), tell = $('[data-said]');
  const draw = () => {
    const s = chosen(); note.textContent = sayStock(p, s);
    $$('[data-price]').forEach(e => { e.textContent = gbp(piecePrice(p, s)); });
  };
  page.addEventListener('change', () => { draw(); tell.textContent = ''; });
  $('[data-add]').addEventListener('click', e => { saveBox(putIn(loadBox(), { id: p.id, size: chosen() })); said(e.target, tell); });
  $('[data-sizer]')?.addEventListener('click', () => sizer({
    has: s => withSize(p, s), not: `This one comes in ${p.sizes.map(bare).join(', ')}. For any other size, <a href="${root}visit.html?piece=${p.id}">come and see us</a> and we will measure you.`,
    done: s => { const i = $(`[name=size][value="${s}"]`); i.checked = true; i.focus(); draw(); },
  }));
  draw();

  // The loupe: follows the pointer, or is put down with a tap or with the button, then moved with the arrow keys
  const mat = $('.look'), img = $('img', mat), lens = $('.loupe'), btn = $('[data-loupe]'), Z = 2.4, at = img.dataset.at.split(' ').map(n => n / 100);
  let x = 0, y = 0, by = 'mouse'; // by: what pressed last. WebKit calls every click a mouse's, also a finger's
  const put = () => {
    const W = mat.clientWidth, H = mat.clientHeight, k = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k, r = lens.offsetWidth / 2;
    const [px, py] = getComputedStyle(img).objectPosition.split(' ').map(n => parseFloat(n) / 100), l = (W - w) * px, t = (H - h) * py;
    x = Math.min(W, Math.max(0, x)); y = Math.min(H, Math.max(0, y));
    lens.style.backgroundImage = `url("${img.currentSrc}")`; lens.style.backgroundSize = `${w * Z}px ${h * Z}px`; lens.style.backgroundPosition = `${r - (x - l) * Z}px ${r - (y - t) * Z}px`;
    lens.style.translate = `${x - r}px ${y - r}px`;
    return { l, t, w, h };
  };
  const show = on => { mat.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); btn.textContent = on ? 'Put the loupe down' : 'Look closer'; };
  const from = e => { const b = mat.getBoundingClientRect(); x = e.clientX - b.left; y = e.clientY - b.top; put(); };
  mat.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { from(e); mat.classList.add('on'); } else if (mat.classList.contains('on') && e.pointerType !== 'mouse') from(e); });
  mat.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') show(false); });
  mat.addEventListener('pointerdown', e => { by = e.pointerType; });
  mat.addEventListener('click', e => { if (by === 'mouse') return; const on = !mat.classList.contains('on'); from(e); show(on); });
  btn.addEventListener('click', () => { const on = btn.getAttribute('aria-pressed') !== 'true'; if (on) { const b = put(); x = b.l + b.w * at[0]; y = b.t + b.h * at[1]; put(); } show(on); });
  btn.addEventListener('keydown', e => {
    const step = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
    if (e.key === 'Escape') show(false); else if (step && mat.classList.contains('on')) { e.preventDefault(); x += step[0]; y += step[1]; put(); }
  });
};

const marksPage = marks => marks.addEventListener('change', e => $$('[data-mark]').forEach(m => { m.hidden = m.dataset.mark !== e.target.value; }));

const visitPage = page => {
  const q = new URLSearchParams(location.search), why = $('[data-why]'), cal = $('[data-cal]'), times = $('[data-times]'), sum = $('[data-sum]');
  const piece = pieceOf(q.get('piece')), ring = q.has('metal') || q.has('cut') ? readRing(q) : null;
  if (piece || ring) {
    const l = $('label', why).cloneNode(true), i = $('input', l); i.value = 'this'; i.dataset.say = piece ? `Trying on: ${piece.name}` : `The ring I made: ${ringName(ring)}, ${ringDetail(ring)}`;
    $('span', l).textContent = piece ? `Trying on the ${piece.name[0].toLowerCase() + piece.name.slice(1)}` : 'The ring I made on this site'; why.prepend(l);
  }
  const asked = $(`[name=why][value="${piece || ring ? 'this' : /^[a-z]+$/.test(q.get('why')) ? q.get('why') : ''}"]`); if (asked) asked.checked = true;
  const now = new Date(), first = firstDay(now), months = [0, 1, 2].map(i => { const d = new Date(Date.UTC(+first.slice(0, 4), +first.slice(5, 7) - 1 + i, 1)); return d.toISOString().slice(0, 7); });
  let month = 0, day = '', at = '';
  const drawDays = () => {
    const m = months[month], one = m + '-01', blank = (weekday(one) + 6) % 7, n = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
    $('[data-month]').textContent = sayDay(one, { month: 'long', year: 'numeric' }); $('[data-back]').disabled = month === 0; $('[data-next]').disabled = month === 2;
    cal.innerHTML = '<i></i>'.repeat(blank) + Array.from({ length: n }, (_, i) => { const d = addDays(one, i), free = slots(d, now).length; return `<label class="pick"><input type="radio" name="day" value="${d}" aria-label="${sayDay(d)}"${d === day ? ' checked' : ''}${free ? '' : ' disabled'}>${i + 1}</label>`; }).join('');
  };
  const drawTimes = () => { times.innerHTML = day ? slots(day, now).map(t => `<label class="pick"><input type="radio" name="time" value="${t}"${t === at ? ' checked' : ''}>${clock(t)}</label>`).join('') : '<p class="quiet">Choose a day first.</p>'; };
  const drawSum = () => {
    const about = $('[name=why]:checked'), say = about?.dataset.say, left = !about ? 'Tell us what it is about.' : !day ? 'Now choose a day.' : !at ? 'Now choose a time.' : '';
    $('h2', sum).textContent = day && at ? `${sayDay(day)}, ${clock(at)}` : 'Your visit';
    $('[data-about]').textContent = say || 'Not chosen yet'; $('[data-when]').textContent = day ? sayDay(day) + (at ? `, ${clock(at)}` : '') : 'Not chosen yet';
    $('[data-left]').textContent = left; $('[data-done]').hidden = !!left;
  };
  page.addEventListener('change', e => {
    if (e.target.name === 'day') { day = e.target.value; if (!slots(day, now).includes(at)) at = ''; drawTimes(); }
    if (e.target.name === 'time') at = e.target.value;
    drawSum();
  });
  $('[data-back]').addEventListener('click', () => { month--; drawDays(); }); $('[data-next]').addEventListener('click', () => { month++; drawDays(); });
  $('[data-ics]').addEventListener('click', () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics({ day, time: at, about: $('[name=why]:checked').dataset.say })], { type: 'text/calendar' }));
    a.download = `vellamere-${day}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); $('[data-filed]').textContent = 'The file is in your downloads. Open it to put the visit in your calendar.';
  });
  drawDays(); drawTimes(); drawSum();
};

const boxPage = page => {
  let box = loadBox(), gone = null;
  const draw = () => {
    const done = new URLSearchParams(location.search).has('ordered') && box.lines.length;
    $('[data-ordered]').hidden = !done; $('[data-empty]').hidden = !!box.lines.length; $('[data-full]').hidden = !box.lines.length || !!done; $('[data-title]').hidden = !!done;
    $('[data-undo]').innerHTML = gone ? `${esc(gone.name)} is out of your box. <button class="link" data-undo-go>Put it back</button>` : '';
    $('.lines').innerHTML = box.lines.map((l, i) => {
      const p = l.ring ? null : pieceOf(l.id), name = p ? p.name : ringName(l.ring), key = lineKey(l);
      const wait = p ? (p.sizes.includes(l.size) ? 'In the shop today' : 'Made for you in two weeks') : 'Made for you. We agree the day with you';
      return `<li data-i="${i}"><div class="mat${p ? '' : ' dark'}"><img src="${p ? `img/${p.id}.jpg` : l.pic || 'img/43-obruch.jpg'}" alt="" style="object-position:${p ? p.pos : l.pic ? '50% 50%' : '50% 15%'}"></div>
        <div><h2><a href="${p ? `piece/${p.id}.html` : `make.html?${esc(key)}`}">${name}</a></h2><p>${p ? `${p.made}, ${p.more[0].toLowerCase() + p.more.slice(1)}` : esc(ringDetail(l.ring))}</p><p class="quiet">${wait}</p>
        <div class="does">${p ? `<label class="select"><span class="sr">Size of ${name}</span><select data-size>${p.sizes.map(bare).map(s => `<option value="${s}"${s === l.size ? ' selected' : ''}>${sizeWords(p, s)}</option>`).join('')}</select></label>`
          : `<a class="quiet-btn" href="make.html?${esc(key)}&amp;change=${encodeURIComponent(key)}">Change this ring</a>`}
          <span class="many"><button data-less aria-label="One fewer of ${name}"${l.n === 1 ? ' disabled' : ''}>−</button><b aria-live="polite">${l.n}</b><button data-more aria-label="One more of ${name}"${l.n === 9 ? ' disabled' : ''}>+</button></span>
          <button class="link" data-out aria-label="Remove ${name}">Remove</button></div></div>
        <b class="price">${gbp(l.n * linePrice(l))}</b></li>`;
    }).join('');
    $(`[name=how][value=${box.how}]`).checked = true;
    $('[data-sumlines]').innerHTML = box.lines.map(l => `<tr><th scope="row">${l.ring ? ringName(l.ring) : pieceOf(l.id).name}${l.n > 1 ? `, ${l.n} of them` : ''}</th><td>${gbp(l.n * linePrice(l))}</td></tr>`).join('')
      + `<tr><th scope="row">${box.how === 'deliver' ? 'Delivery, insured' : 'Collecting it yourself'}</th><td>No charge</td></tr>`;
    $$('[data-total]').forEach(e => { e.textContent = gbp(boxSum(box)); });
    document.title = (done ? 'Nothing was ordered' : 'Your box') + '. Vellamere';
  };
  const keep = focus => { saveBox(box); draw(); if (focus) $(focus)?.focus(); };
  page.addEventListener('change', e => {
    const i = +e.target.closest('[data-i]')?.dataset.i;
    if (e.target.name === 'how') { box.how = e.target.value; keep(`[name=how][value=${box.how}]`); }
    if (e.target.matches('[data-size]')) { swap(box, i, { ...box.lines[i], size: e.target.value }); keep(`[data-i="${Math.min(i, box.lines.length - 1)}"] select`); }
  });
  page.addEventListener('click', e => {
    const b = e.target.closest('button'), i = +b?.closest('[data-i]')?.dataset.i; if (!b) return;
    if (b.matches('[data-less]')) { box.lines[i].n--; keep(`[data-i="${i}"] [data-${box.lines[i].n === 1 ? 'more' : 'less'}]`); }
    if (b.matches('[data-more]')) { box.lines[i].n++; keep(`[data-i="${i}"] [data-${box.lines[i].n === 9 ? 'less' : 'more'}]`); }
    if (b.matches('[data-out]')) { const [line] = box.lines.splice(i, 1); gone = { line, i, name: line.ring ? ringName(line.ring) : pieceOf(line.id).name }; keep('[data-undo-go]'); }
    if (b.matches('[data-undo-go]')) { box.lines.splice(gone.i, 0, gone.line); const i2 = gone.i; gone = null; keep(`[data-i="${i2}"] a`); }
    if (b.matches('[data-order]')) { history.pushState(null, '', '?ordered'); draw(); scrollTo(0, 0); $('[data-ordered] h1').focus(); }
    if (b.matches('[data-back]')) history.back();
    if (b.matches('[data-clear]')) { box.lines = []; gone = null; saveBox(box); history.replaceState(null, '', location.pathname); draw(); $('[data-title]').focus(); }
  });
  addEventListener('popstate', draw);
  addEventListener('storage', e => { if (e.key === KEY) { box = loadBox(); gone = null; draw(); } });
  if (location.search) history.replaceState(null, '', location.pathname); // the end of an order is only reached by its button
  draw();
};

if (globalThis.document) {
  menu(); count();
  addEventListener('pageshow', e => { if (e.persisted) count(); }); addEventListener('storage', e => { if (e.key === KEY) count(); });
  $$('[data-open]').forEach(e => { e.textContent = openNow(); });
  const today = $(`[data-weekday="${weekday(london().day)}"]`); if (today) today.setAttribute('aria-current', 'date');
  for (const [s, f] of [['.tray', windowPage], ['[data-piece]', piecePage], ['.marks', marksPage], ['[data-visit]', visitPage], ['[data-box]', boxPage]]) { const e = $(s); if (e) f(e); }
}
