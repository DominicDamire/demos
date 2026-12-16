import { $, $$, picker, panel, KEY, asked, flat, TYPES, LIT } from './ui.js';
import { plan } from './draw.js';
import { flight } from './flight.js';
const bar = $('.bar'), section = $('.flight'); let room = false;
const tone = () => { const over = section.getBoundingClientRect().bottom > 70; bar.classList.toggle('over', over && !room); bar.classList.toggle('night', over && !room); };
flight(section, (is) => { if (is !== room) { room = is; tone(); } });
addEventListener('scroll', tone, { passive: true }); tone();

const b = picker($('#building'), { chosen: asked.get('flat') || LIT, onChoose: (f) => { $('#num').textContent = f.id; panel($('#panel'), f); } });
$('#panel').addEventListener('click', (e) => { const go = e.target.closest('[data-go]'); if (go) { b.choose(go.dataset.go); $('#panel a.go').focus({ preventScroll: true }); } });
$('#key').innerHTML = KEY;

// The same number of pixels to the metre in all four, whatever the window
const all = ['skiff', 'wherry', 'lighter', 'barge'].map((id) => TYPES[id]);
$('#fleet').innerHTML = all.map((t) => { const svg = plan(t, { sizes: false, label: false }), w = +svg.match(/viewBox="\S+ \S+ (\S+)/)[1]; return `<a href="flat.html?type=${t.id}" style="flex:${w} 1 0;width:${w / 12 * 100}%">${svg}<b>${t.name}</b><span>${t.said}, ${t.m2} m²</span></a>`; }).join('');
