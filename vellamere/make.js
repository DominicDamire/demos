// Make a ring: the choice lives in the address, the price comes from priceOf(), the ring is drawn by ring.js (and the page works without it).
import { METALS, CUTS, ENGRAVING_MAX, SIZES, gbp, priceOf, ringName, readRing, writeRing } from './data.mjs';
import { $, $$, loadBox, saveBox, putIn, swap, lineKey, said, sizer, ringDetail } from './shop.js';

const form = $('[data-choices]'), canvas = $('#ring'), words = $('[name=words]'), add = $('[data-add]'), tell = $('[data-said]');
const first = new URLSearchParams(location.search), change = first.get('change'); // change: the line in the box this ring replaces
let r = readRing(first), ring = null;

const draw = () => {
  const p = priceOf(r), m = METALS[r.metal], q = writeRing(r);
  for (const k of ['metal', 'cut', 'carat', 'width']) $(`[name=${k}][value="${r[k]}"]`).checked = true;
  $('[name=size]').value = r.size; if (words.value !== r.words) words.value = r.words;
  $('[data-left]').textContent = r.words ? `${ENGRAVING_MAX - [...r.words].length} letters left` : `Up to ${ENGRAVING_MAX} letters, spaces count`;
  $$('[data-mm]').forEach(e => { const [w, h] = CUTS[r.cut].mm.map(n => (n * Math.cbrt(e.dataset.mm)).toFixed(1)); e.textContent = w === h ? `${w} mm` : `${w} × ${h} mm`; });
  $('[data-sumlines]').innerHTML = [
    [m.name, `${p.grams} g at ${gbp(m.rate)}`, p.metal], [`${CUTS[r.cut].name} diamond`, `${r.carat.toFixed(2)} ct, G colour, VS clarity`, p.stone], ['Making and setting', 'by hand, upstairs', p.making],
    ...(p.words ? [['Words inside', '“' + r.words.trim() + '”', p.words]] : []),
  ].map(([a, b, n]) => { const tr = document.createElement('tr'); tr.innerHTML = '<th scope="row"><b></b> <span></span></th><td></td>'; $('b', tr).textContent = a; $('span', tr).textContent = b; $('td', tr).textContent = gbp(n); return tr.outerHTML; }).join('');
  $$('[data-total]').forEach(e => { e.textContent = gbp(p.total); });
  $('[data-name]').textContent = ringName(r); $('[data-detail]').textContent = ringDetail(r);
  canvas.setAttribute('aria-label', `${ringName(r)}, ${ringDetail(r)}`);
  $('[data-visit-link]').href = 'visit.html?' + q;
  try { history.replaceState(null, '', '?' + q + (change ? '&change=' + encodeURIComponent(change) : '')); } catch { /* Safari allows 100 of these in half a minute */ }
  ring?.set({ ...r, words: r.words.trim() });
};

const look = (v, ms = 900) => ring?.view(v, ms).turn(v === 'hero' || v === 'stone'); // from the side and inside it stands still, so the words stay readable
const view = v => { const i = $(`[name=view][value=${v}]`); if (!i.checked) { i.checked = true; look(v); } };
form.addEventListener('input', e => {
  const k = e.target.name; if (!(k in r)) return;
  r = { ...r, [k]: k === 'carat' || k === 'width' ? +e.target.value : e.target.value.slice(0, ENGRAVING_MAX) };
  tell.textContent = ''; if (k === 'words') view('inside'); else if ($('[name=view]:checked').value === 'inside') view('hero');
  draw();
});
words.addEventListener('focus', () => { if (r.words) view('inside'); });
$('[data-views]').addEventListener('change', e => look(e.target.value));
$('[data-sizer]').addEventListener('click', () => sizer({ has: s => SIZES.filter(x => x === s), not: `Here you can choose ${SIZES[0]} to ${SIZES.at(-1)}. For any other size, come and see us.`, done: s => { r.size = s; draw(); $('[name=size]').focus(); } }));
$('[data-copy]').addEventListener('click', async e => {
  const b = e.currentTarget, link = location.origin + location.pathname + '?' + writeRing(r);
  try { await navigator.clipboard.writeText(link); b.textContent = 'Copied'; } catch { b.textContent = 'Copy it from the address bar'; }
  setTimeout(() => { b.textContent = 'Copy a link to this ring'; }, 1800);
});

const picture = async () => { // a small picture of this very ring for the box
  if (!ring) return {};
  try { const b = await ring.still(360, 300); return { pic: await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); }) }; } catch { return {}; }
};
if (change) add.textContent = 'Save the change';
add.addEventListener('click', async () => {
  const mine = { ring: { ...r, words: r.words.trim() }, ...await picture() }, box = loadBox(), i = change ? box.lines.findIndex(l => lineKey(l) === change) : -1;
  saveBox(i < 0 ? putIn(box, mine) : swap(box, i, mine));
  if (change) location.href = 'box.html'; else said(add, tell);
});
draw();

const stage = $('.bench'), free = $('[data-views]');
// The canvas is larger than the stage. The whole ring stands in the part between the menu and the view buttons
const room = () => { const w = canvas.clientWidth, h = canvas.clientHeight, tall = free.offsetTop; if (w && h) ring.place(0, 1 - (tall - 2 * canvas.offsetTop) / h, 0.88 * Math.min(tall, w) / Math.min(h, w)); };
try {
  const { Ring } = await import('./ring.js');
  const it = new Ring(canvas, { quality: 'auto' }); await it.ready;
  ring = it; ring.set({ ...r, words: r.words.trim() }); new ResizeObserver(room).observe(canvas); look($('[name=view]:checked').value, 0); ring.drag(true); stage.classList.add('on');
} catch (e) { // no WebGL, or the file did not come: the drawing stands in, everything else goes on
  console.info('The ring cannot be shown in 3D here:', e?.message); stage.classList.add('off');
  $('.drawing').hidden = false; $('[data-views]').hidden = true; canvas.hidden = true;
}
