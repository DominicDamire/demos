// Every page but the first one and the planner. Each block runs only where its element is.
import { PIECES, PHOTOS, ROOMS, KINDS, PRICES, SORTS, piece, choice, colourName, sizeOf, price, weeks, fits, find, sums, isHome, isPostcode } from './data.js';
import { $, $$, gbp, asked, opts, inWeeks, count, card, picture, thumb, isDrawn, basket, keep, add, slip } from './ui.js';
import { measured, doorway } from './draw.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const CONCEPT = 'This is a concept site. Nothing is sent and nothing is charged.';

/* Places kept for a photograph: the first of the names that exists is shown */
$$('[data-photo]').forEach((e) => { const n = e.dataset.photo.split(' ').find((x) => PHOTOS.includes(x)); if (n) e.innerHTML = `<img src="img/${n}.webp" alt="${n === 'workshop' ? 'The workshop: a sofa frame on trestles, webbing, tacks and wood shavings in cold daylight' : piece(PIECES.find((p) => p.photo === n).id).alt}" width="1248" height="832">`; });

/* --- the shop --- */
if ($('.shelf')) {
  const f = $('.sift'), box = f.parentNode, small = matchMedia('(max-width: 860px)'), fold = () => { box.open = !small.matches; }, G = [['room', ROOMS, 'Room', 'Every room'], ['kind', KINDS, 'Kind', 'Everything'], ['price', PRICES, 'Price', 'Any price']];
  const now = Object.fromEntries(G.map(([k, list]) => [k, Object.hasOwn(list, asked(k)) ? asked(k) : ''])); now.sort = Object.hasOwn(SORTS, asked('sort')) ? asked('sort') : 'ours';
  f.innerHTML = G.map(([k, list, name, all]) => `<fieldset><legend>${name}</legend>${Object.entries({ '': all, ...list }).map(([v, n]) => `<label><input type="radio" name="${k}" value="${v}"${now[k] === v ? ' checked' : ''}>${Array.isArray(n) ? n[0] : n}<small></small></label>`).join('')}</fieldset>`).join('');
  $('#sort').innerHTML = opts(SORTS, now.sort);
  const show = () => {
    const list = find(now);
    $('.shelf').innerHTML = list.map(card).join('') || '<p class="none lead">Nothing here is all of those things at once. <button class="plain" id="clear">Show everything</button></p>';
    $('#found').textContent = list.length === PIECES.length ? `All ${count(list.length)} pieces` : `${cap(count(list.length))} ${list.length === 1 ? 'piece' : 'pieces'}`;
    $$('label', f).forEach((l) => { const i = $('input', l); $('small', l).textContent = find({ ...now, [i.name]: i.value }).length; });
    const q = new URLSearchParams(Object.entries(now).filter(([, v]) => v && v !== 'ours')).toString(); history.replaceState(null, '', q ? `?${q}` : location.pathname);
  };
  f.addEventListener('change', (e) => { now[e.target.name] = e.target.value; show(); }); $('#sort').addEventListener('change', (e) => { now.sort = e.target.value; show(); });
  fold(); small.addEventListener('change', fold); // on a phone the furniture comes first
  $('.shelf').addEventListener('click', (e) => { if (e.target.id !== 'clear') return; now.room = now.kind = now.price = ''; $$('input[value=""]', f).forEach((i) => { i.checked = true; }); show(); (box.open ? $('input', f) : $('summary', box)).focus(); });
  show();
}

/* --- one piece --- */
if ($('.item')) {
  const p = piece(asked('id'));
  if (!p) { $('main').innerHTML = '<div class="wrap page"><h1>We do not make that one</h1><p class="lead">Perhaps we used to. <a class="under" href="shop.html">Here is what we make now</a>.</p></div>'; }
  else {
    const now = choice(p, { colour: asked('colour'), size: asked('size'), split: asked('split') === '1' });
    let door = Math.min(120, Math.max(50, Number(asked('door')) || 76));
    document.title = `${p.name}, Holmwick`;
    $('.pick').innerHTML = `<h1>${p.name}</h1><p class="amount num" aria-live="polite"></p><p>${p.line}</p>
      ${p.colours ? `<fieldset class="opt"><legend>${p.colours.word}: <span id="cname"></span></legend><div class="swatches">${Object.keys(p.colours.add).map((c) => `<label class="swatch" style="--c:${p.colours.list[c][1]}"><input type="radio" name="colour" value="${c}"${c === now.colour ? ' checked' : ''}><i></i><span>${p.colours.list[c][0]}</span></label>`).join('')}</div></fieldset>` : ''}
      ${p.sizes.length > 1 ? `<fieldset class="opt"><legend>Size</legend><div class="sizes">${p.sizes.map(([id, name]) => `<label><input type="radio" name="size" value="${id}"${id === now.size ? ' checked' : ''}><span>${name}</span><span class="num" data-size="${id}"></span></label>`).join('')}</div></fieldset>` : ''}
      ${p.split ? `<label class="way opt"><input type="checkbox" name="split"${now.split ? ' checked' : ''}><span>Build it in two halves, for narrow stairs</span><span class="num">+ ${gbp(p.split)}</span></label>` : ''}
      <p class="when"></p><button class="go" id="add">Put it in the basket</button>`;
    $('.facts-made').textContent = p.made; $('#door').value = door;
    const show = () => {
      const s = sizeOf(p, now.size), [w, d, h] = s[2], n = weeks(p, now), drawn = isDrawn(p), shot = PHOTOS.includes(p.photo), fixed = shot && !p.dyed && p.colours;
      $('.amount').textContent = gbp(price(p, now)); if ($('#cname')) $('#cname').textContent = colourName(p, now.colour);
      $$('[data-size]').forEach((e) => { const x = price(p, { ...now, size: e.dataset.size }) - price(p, now); e.textContent = x ? `${x > 0 ? '+ ' : '− '}${gbp(Math.abs(x))}` : ''; });
      $('.when').innerHTML = p.kind === 'plant' ? `Comes with the next van: the week of ${inWeeks(n)}.` : `Made when you order it. That takes ${count(n)} weeks, so it would reach you in the week of <b>${inWeeks(n)}</b>.`;
      const main = p.whole ? picture(p, { colour: now.colour, eager: true, whole: true }) + (shot ? picture(p, {}) : '') : picture(p, { colour: now.colour, eager: true }) + (p.cut && p.cut !== 'sofa' && shot ? picture(p, { colour: now.colour, whole: true }) : '');
      $('.show').innerHTML = `${main}${drawn ? '<p class="note">Not photographed yet, so here it is the way we draw it: full size, in chalk, on the workshop wall.</p>' : fixed && !p.whole && now.colour !== p.colours.first ? `<p class="note">The photograph shows it in ${colourName(p, p.colours.first).toLowerCase()}. Yours will be ${colourName(p, now.colour).toLowerCase()}.</p>` : ''}`;
      $('.plan').innerHTML = measured(p, s); $('#dims').textContent = p.kind === 'rug' ? `${w} cm long, ${d} cm wide, about 1 cm thick.` : `${w} cm wide, ${d} cm deep, ${h} cm high.`;
      const f = fits(p, door, now.split); $('#door-pic').innerHTML = doorway(p, door, f);
      $('#fits').innerHTML = f.how === 'yes' ? `<b>Yes, with ${f.spare} cm to spare</b>${['sofa', 'chair'].includes(p.kind) ? `With its legs off and on its side, it is ${f.need} cm across.` : `On its narrowest side it is ${f.need} cm across.`}`
        : f.how === 'tight' ? `<b>Yes, but only just</b>It needs ${f.need} cm. Lift the door off its hinges first: that gains about 4 cm and saves the paint.`
          : `<b>No. It is ${-f.spare} cm too wide</b>${p.split && !now.split ? `We can build it in two halves for ${gbp(p.split)}. Then it needs 62 cm. <button class="plain" id="halve">Do that</button>` : 'Measure the window too, then ring us. It has been done.'}`;
      const q = new URLSearchParams({ id: p.id, ...(p.colours && now.colour !== p.colours.first ? { colour: now.colour } : {}), ...(now.size !== p.sizes[0][0] ? { size: now.size } : {}), ...(now.split ? { split: 1 } : {}), ...(door !== 76 ? { door } : {}) }); history.replaceState(null, '', `?${q}`);
    };
    $('.pick').addEventListener('change', (e) => { if (e.target.name === 'split') now.split = e.target.checked; else now[e.target.name] = e.target.value; show(); });
    $('#door').addEventListener('input', (e) => { const v = Number(e.target.value); if (v >= 50 && v <= 120) { door = v; show(); } });
    $('#door').addEventListener('change', (e) => { e.target.value = door; });
    $('.facts').addEventListener('click', (e) => { if (e.target.id !== 'halve') return; now.split = true; $('[name=split]').checked = true; show(); $('#door').focus(); });
    $('#add').addEventListener('click', () => { add([now]); slip(`${p.name}: in the basket.`); });
    $('.three').innerHTML = PIECES.filter((x) => x.id !== p.id && x.kind !== p.kind && x.rooms.some((r) => p.rooms.includes(r))).slice(0, 3).map(card).join('');
    show();
  }
}

/* --- basket and checkout --- */
if ($('.till')) {
  let code = '';
  const main = $('main'), says = (l) => { const p = piece(l.id); return [colourName(p, l.colour), p.sizes.length > 1 ? sizeOf(p, l.size)[1] : '', l.split ? 'in two halves' : ''].filter(Boolean).join(', '); };
  const show = () => {
    const lines = basket(), s = sums(lines, code), any = lines.length > 0;
    $('#empty').hidden = any; $('.till').hidden = !any;
    $('.lines').innerHTML = lines.map((l, i) => { const p = piece(l.id); return `<li>${thumb(p, l.colour)}<div><h3><a href="piece.html?id=${p.id}&colour=${l.colour}&size=${l.size}${l.split ? '&split=1' : ''}">${p.name}</a></h3><p class="quiet">${says(l)}</p><button class="off" data-off="${i}" aria-label="Take out ${p.name}">Take it out</button></div>
      <div class="amt"><button class="step" data-less="${i}" aria-label="One ${p.name} fewer"${l.n < 2 ? ' disabled' : ''}>−</button><span class="num">${l.n}</span><button class="step" data-more="${i}" aria-label="One more ${p.name}"${l.n > 8 ? ' disabled' : ''}>+</button></div><b class="cost num">${gbp(price(p, l) * l.n)}</b></li>`; }).join('');
    $('#goods').textContent = gbp(s.goods); $('#van').textContent = s.van ? gbp(s.van) : 'Free'; $('#all').textContent = gbp(s.total);
    $('#van-say').textContent = isHome(code) ? 'You are round the corner. We will bring it on the way home.' : s.van === 12 ? 'By parcel. Two people are not needed for this one.' : 'Two people carry it in, put it where you point and take the packaging away. Free if your postcode starts with HP.';
    if (any) $('#week').innerHTML = `Everything together, in the week of <b>${inWeeks(s.weeks)}</b>. The slowest piece sets the date.`;
  };
  main.addEventListener('click', (e) => {
    const b = e.target.closest('button'), lines = basket(); if (!b) return; const { off, less, more } = b.dataset;
    if (off !== undefined) lines.splice(+off, 1); else if (less !== undefined) lines[+less].n--; else if (more !== undefined) lines[+more].n++; else return;
    keep(lines); show(); const again = $(less !== undefined ? `[data-less="${less}"]:enabled` : more !== undefined ? `[data-more="${more}"]:enabled` : '.off') ?? $('h1'); again.tabIndex = again.tabIndex < 0 ? -1 : again.tabIndex; again.focus();
  });
  const form = $('.form'), RULES = { name: [(v) => v.trim().length > 1, 'Who should we ask for at the door?'], email: [(v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'That does not look like an email address.'], street: [(v) => v.trim().length > 4, 'The van needs a street and a number.'], town: [(v) => v.trim().length > 1, 'And a town.'], postcode: [isPostcode, 'A full postcode, for example ZZ1 1ZZ.'] };
  const check = (n) => { const i = form.elements[n], ok = RULES[n][0](i.value); i.setAttribute('aria-invalid', !ok); $(`#e-${n}`).textContent = ok ? '' : RULES[n][1]; return ok; };
  form.addEventListener('input', (e) => { const n = e.target.name; if (n === 'postcode') { code = e.target.value; show(); } if (RULES[n] && e.target.getAttribute('aria-invalid') === 'true') check(n); });
  form.addEventListener('submit', (e) => {
    e.preventDefault(); const bad = Object.keys(RULES).filter((n) => !check(n)); if (bad.length) { form.elements[bad[0]].focus(); return; }
    const lines = basket(), s = sums(lines, code);
    main.innerHTML = `<div class="wrap page done"><h1 tabindex="-1">This is as far as it goes</h1><p class="concept">${CONCEPT} What you typed has not left this page.</p><p class="lead" style="margin-top:1.2rem">If Holmwick were real, two people would now be choosing the wood for this:</p>
      <ul>${lines.map((l) => `<li><span>${l.n > 1 ? `${l.n} x ` : ''}${piece(l.id).name}${says(l) ? `, ${says(l).toLowerCase()}` : ''}</span><span class="num">${gbp(price(piece(l.id), l) * l.n)}</span></li>`).join('')}<li><span>Delivery</span><span class="num">${s.van ? gbp(s.van) : 'Free'}</span></li><li><b>Total</b><b class="num">${gbp(s.total)}</b></li></ul>
      <p>It would arrive in the week of ${inWeeks(s.weeks)}.</p><div class="row"><button class="go" id="clear">Empty the basket</button><a class="plain" href="shop.html">Back to the shop</a></div></div>`;
    $('h1').focus(); scrollTo(0, 0); $('#clear').addEventListener('click', () => { keep([]); location.href = 'shop.html'; });
  });
  show(); addEventListener('pageshow', show);
}

/* --- how it is made: the sofa comes apart --- */
if ($('.apart')) {
  const T = [['Finished', 'Wool or linen, cut so that the weave runs straight across all three cushions. Pin, look, swear, pin again, stitch.'], ['Without its cover', 'Underneath it wears plain calico, like everybody. The cushions have a foam middle and a feather coat. The foam holds you up, the feathers are for show and for Sunday afternoon.'],
    ['Without its cushions', 'Wool felt over everything hard, so you never meet the frame. This is the part nobody sees, and the first part a cheap sofa leaves out.'], ['Down to the webbing', 'Jute webbing, stretched by hand until it sounds like a low drum and tacked at both ends. This is what gives when you sit.'], ['The frame', 'Beech, because it holds a tack and does not mind being leant on. The joints are glued, screwed and blocked at the corners. If it ever creaks, bring it back.']];
  const go = () => { const n = +$('#layer').value; $('#l-name').textContent = T[n][0]; $('#l-text').textContent = T[n][1]; $('#layer').setAttribute('aria-valuetext', T[n][0]); $$('.apart g[data-l]').forEach((g) => g.classList.toggle('off', +g.dataset.l < n)); };
  $('#layer').addEventListener('input', go); go();
}

/* --- visit --- */
if ($('#visit')) {
  const DAYS = { 3: 'Wednesday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday' }, list = []; const d = new Date(); d.setHours(12, 0, 0, 0);
  while (list.length < 9) { d.setDate(d.getDate() + 1); if (DAYS[d.getDay()]) list.push(d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })); }
  $('#day').innerHTML = list.map((x) => `<option>${x}</option>`).join(''); $('#what').innerHTML = PIECES.filter((p) => ['sofa', 'chair', 'bed', 'table'].includes(p.kind)).map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
  const fill = () => { const sat = $('#day').value.startsWith('Saturday'), was = $('#hour').value; $('#hour').innerHTML = (sat ? ['10 o\'clock', '11 o\'clock', 'Noon', '1 o\'clock'] : ['10 o\'clock', 'Noon', '2 o\'clock', '4 o\'clock']).map((x) => `<option${x === was ? ' selected' : ''}>${x}</option>`).join(''); };
  $('#day').addEventListener('change', fill); fill();
  $('#visit').addEventListener('submit', (e) => { e.preventDefault(); $('#visit-say').innerHTML = `<b>${$('#day').value}, ${$('#hour').value.toLowerCase()}.</b> The ${piece($('#what').value).name} would be by the window, kettle on. ${CONCEPT}`; });
}

/* --- care --- */
if ($('#spill')) {
  const A = { wine: 'Blot it, do not rub it. Cold water on a white cloth, from the outside in. No salt: it fixes the colour. No white wine either. That is for you.', wax: 'Let it go hard, lift off what comes with a spoon, then iron the rest through brown paper on low. The paper takes the wax.', cat: 'A stiff brush while it is dry, always in one direction. Claws in wool close up by themselves in a day or two. The cat will not apologise.',
    tea: 'Blot, then lukewarm water with a drop of washing-up liquid. Milk is the part that smells, so do it today.', ink: 'Do nothing. Ring us. Most ink gets worse the moment somebody helps.', ring: 'On oiled wood: fine paper along the grain, then a little oil on a rag. Ten minutes. Put the rag outside flat to dry, because oily rags can catch fire by themselves.', brass: 'Leave them, and the brass goes brown and even. If you cannot leave them, a soft cloth and a little lemon juice, then dry it well.' };
  const go = () => { $('#spill-say').textContent = A[$('#spill').value]; }; $('#spill').addEventListener('change', go); go();
}
