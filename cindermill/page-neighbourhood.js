import { $, $$ } from './ui.js';
import { WALKS } from './data.js';
import { map, walkPath } from './draw.js';
$('#map').innerHTML = map();
$('#walks').innerHTML = WALKS.map((w) => `<li><button type="button" data-walk="${w.id}"><b>${w.name}</b><span class="min">${w.min} min</span><small>${w.kind}, ${w.m.toLocaleString('en-GB')} m</small></button></li>`).join('');
const line = $('.walk'), still = matchMedia('(prefers-reduced-motion: reduce)');
function go(id, quick) {
  const w = WALKS.find((q) => q.id === id); $$('#walks button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.walk === id)); $$('.stop').forEach((s) => s.classList.toggle('on', s.dataset.walk === id));
  line.setAttribute('d', walkPath(w)); const n = line.getTotalLength(); line.getAnimations().forEach((a) => a.cancel());
  if (!quick && !still.matches) line.animate([{ strokeDasharray: `${n} ${n}`, strokeDashoffset: n }, { strokeDasharray: `${n} ${n}`, strokeDashoffset: 0 }], { duration: Math.min(900, 250 + n), easing: 'cubic-bezier(.77,0,.175,1)' });
}
document.addEventListener('click', (e) => { const t = e.target.closest('[data-walk]'); if (t) go(t.dataset.walk); });
go('greenwich', true);
