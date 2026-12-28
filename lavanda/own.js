// «Свой букет»: what can be chosen, how it is counted, written in words and kept in the address. No 3D and no page here, so check.mjs can try it
import { C } from './data.mjs';
export const LEAST = 3, MOST = 35, FULL = 6.3; // stems; FULL: how much room there is on the largest dome, in squares of a bloom's half width
// group: which tab it stands in, flowers if nothing is said. Every kind and colour of the ten ready bouquets is here (the table in HANDOFF.md)
// words: one, two to four, five and more. he: a masculine word, its colour bends differently. r: half width of the bloom, as KINDS and room() in flora.js have it
export const FLOWERS = {
  garden: { title: 'Пионовидная роза', words: ['пионовидная роза', 'пионовидные розы', 'пионовидных роз'], r: .455, tones: ['blush', 'ohara', 'pink', 'peach', 'cream', 'white'] },
  rose: { title: 'Роза', words: ['роза', 'розы', 'роз'], r: .396, tones: ['red', 'hot', 'blush', 'lemon', 'cream', 'white'] },
  spray: { title: 'Кустовая роза', words: ['кустовая роза', 'кустовые розы', 'кустовых роз'], r: .29, tones: ['pink', 'rasp', 'lilac', 'peach', 'lemon', 'cream', 'mauve', 'blush', 'lime'] },
  hydrangea: { title: 'Гортензия', words: ['гортензия', 'гортензии', 'гортензий'], r: .7, tones: ['sky', 'blue', 'ice', 'blush', 'lime', 'green', 'white'] },
  ranunculus: { title: 'Ранункулюс', words: ['ранункулюс', 'ранункулюса', 'ранункулюсов'], he: true, r: .342, tones: ['peach', 'marigold', 'lemon', 'rasp', 'wine', 'mauve', 'ice', 'white', 'blush', 'cream'] },
  mum: { title: 'Хризантема', words: ['хризантема', 'хризантемы', 'хризантем'], r: .441, tones: ['white', 'lilac', 'pink', 'marigold', 'lemon', 'lime', 'cream', 'peach', 'ohara'] },
  pom: { title: 'Хризантема помпон', words: ['шаровидная хризантема', 'шаровидные хризантемы', 'шаровидных хризантем'], r: .441, tones: ['white', 'lilac', 'pink', 'marigold', 'lemon', 'lime', 'cream', 'peach', 'ohara'] },
  carnation: { title: 'Гвоздика', words: ['гвоздика', 'гвоздики', 'гвоздик'], r: .371, tones: ['blush', 'ohara', 'hot', 'wine', 'lilac', 'lime', 'green', 'white', 'cream'] },
  eustoma: { title: 'Эустома', words: ['эустома', 'эустомы', 'эустом'], r: .29, tones: ['white', 'blush', 'violet', 'picotee'] },
  chamomile: { title: 'Ромашка', words: ['ромашка', 'ромашки', 'ромашек'], r: .3, tones: ['white'] },
  tulip: { title: 'Тюльпан', words: ['тюльпан', 'тюльпана', 'тюльпанов'], he: true, r: .22, tones: ['white', 'blush', 'pink', 'lilac', 'lemon', 'rasp', 'lime'] },
  delphinium: { title: 'Дельфиниум', words: ['дельфиниум', 'дельфиниума', 'дельфиниумов'], he: true, r: .23, tones: ['sky', 'ice', 'lilac', 'white'] },
  eucalyptus: { title: 'Эвкалипт', words: ['ветка эвкалипта', 'ветки эвкалипта', 'веток эвкалипта'], r: .17, group: 'greens', green: true, tones: ['euca'] },
  foliage: { title: 'Зелень', words: ['ветка зелени', 'ветки зелени', 'веток зелени'], r: .17, group: 'greens', green: true, tones: ['leaf'] },
  fir: { title: 'Ель', words: ['еловая ветка', 'еловые ветки', 'еловых веток'], r: .17, group: 'greens', green: true, tones: ['fir'] },
};
// the small pictures, img/own.webp: twelve in a row, every flower in every colour, then what it can stand in. stills.html takes them in this order
export const PICS = { list: [], wide: 12 }; for (const [k, f] of Object.entries(FLOWERS)) for (const t of f.tones) PICS.list.push(`${k}.${t}`);
const TONES = { blush: 'пудров', pink: 'розов', peach: 'персиков', white: 'бел', red: 'красн', lemon: 'жёлт', cream: 'кремов', sky: 'голуб', lime: 'лаймов', rasp: 'малинов', lilac: 'сиренев', wine: 'бордов', ohara: 'нежно-розов', hot: 'ярко-розов', blue: 'васильков', ice: 'бледно-голуб', green: 'зелён', marigold: 'янтарн', mauve: 'лилов', violet: 'фиолетов', picotee: 'бело-сиренев' }, OY = /голуб$/; // the greens have none: their name says it
export const VESSELS = { // [what gather() calls it, how the shop would say it, its name in the choice]
  basket: ['basket:#C9A66B', 'плетёная корзина', 'Корзина'], white: ['basket:#F3EBE0', 'белая корзина', 'Белая корзина'], bowl: ['bowl', 'стальная чаша', 'Стальная чаша'], pail: ['pail:#F6F5F0', 'белое ведёрко', 'Ведёрко'], wrap: ['wrap:#C79A66', 'обёртка', 'Обёртка'],
  grey: ['basket:#8E8A86', 'серая корзина', 'Серая корзина'], green: ['pail:#C2D84C', 'салатовое ведёрко', 'Салатовое ведёрко'], bag: ['bag:#4A8FD6', 'мягкая сумочка', 'Сумочка'],
};
// What the bouquet lies on in its vessel or is wrapped in, SHEETS in paper.js: how the shop would say it, its name in the choice. The first two are what comes by itself, tissue in a vessel, kraft round the stems
export const PAPERS = { tissue: ['белая бумага тишью', 'Тишью'], kraft: ['крафт-бумага', 'Крафт'], lavender: ['лавандовая матовая бумага', 'Лаванда'], pink: ['розовая матовая бумага', 'Розовая'], graphite: ['графитовая матовая бумага', 'Графит'], film: ['прозрачная плёнка', 'Плёнка'], none: ['без бумаги', 'Без бумаги'] };
export const usual = vessel => vessel === 'wrap' ? 'kraft' : 'tissue', goes = (vessel, paper) => paper !== (vessel === 'wrap' ? 'none' : ''), sheet = s => s.paper && goes(s.vessel, s.paper) ? s.paper : usual(s.vessel);
for (const k in VESSELS) PICS.list.push(k); for (const k in PAPERS) if (k !== 'none') PICS.list.push(`paper.${k}`); PICS.rows = Math.ceil(PICS.list.length / PICS.wide); export const pic = name => { const i = PICS.list.indexOf(name); return `--col:${i % PICS.wide};--row:${Math.floor(i / PICS.wide)}`; };
export const RIBBONS = { rose: ['#F3A9CB', 'розовая'], cream: ['#EFE8D2', 'кремовая'], lilac: ['#B79FD6', 'лавандовая'], wine: ['#A3123A', 'бордовая'], gold: ['#E3B23A', 'золотистая'],
  pale: ['#F6C3D3', 'бледно-розовая'], sun: ['#F6B800', 'жёлтая'], orchid: ['#C79BD9', 'сиреневая'], haze: ['#D8C4EC', 'бледно-сиреневая'], sky: ['#A9C3EA', 'голубая'], white: ['#FFFFFF', 'белая'] };
export const colours = (kind, tone) => C[tone];
export const toneName = (kind, tone) => TONES[tone] ? TONES[tone] + (FLOWERS[kind].he ? OY.test(TONES[tone]) ? 'ой' : 'ый' : 'ая') : '';
export const GROUPS = { flowers: 'Цветы', greens: 'Зелень' }, groupOf = kind => FLOWERS[kind].group ?? 'flowers', inGroup = (s, g) => s.stems.filter(f => groupOf(f.kind) === g).length;
// what born() in nest.js needs to know about one stem
const THREE_BUILDS = ['garden', 'spray', 'rose', 'ranunculus', 'tulip', 'eustoma', 'chamomile'], ONE = ['carnation', 'pom', 'delphinium']; // ONE: approved as they are online, where every one is build 0 // as `builds` in flora.js: neighbours are never the same bloom
export const stem = f => ({ ...f, variant: ONE.includes(f.kind) ? 0 : (f.id ?? 0) % (THREE_BUILDS.includes(f.kind) ? 3 : 2) /* two builds of every other kind: two of a kind side by side are not copies */, colours: C[f.tone] });
export const plural = n => n % 10 === 1 && n % 100 !== 11 ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 1 : 2;

export const blank = () => ({ stems: [], vessel: 'basket', ribbon: 'rose' });
export const count = (s, kind, tone) => s.stems.filter(f => f.kind === kind && (!tone || f.tone === tone)).length;
export const room = s => s.stems.reduce((n, f) => n + FLOWERS[f.kind].r ** 2, 0);
// why one more does not go in, or nothing
export const refuses = (s, kind) => s.stems.length >= MOST ? `${MOST} стеблей, больше рука не удержит. Для букета крупнее позвоните нам.` : room(s) + FLOWERS[kind].r ** 2 > FULL ? 'Букет уже полный. Уберите крупный цветок, и место найдётся.' : '';
export const add = (s, kind, tone) => { if (refuses(s, kind)) return false; let id = 1; while (s.stems.some(f => f.id === id)) id++; s.stems.push({ id, kind, tone }); return true; };
export const drop = (s, kind, tone) => { const i = s.stems.findLastIndex(f => f.kind === kind && f.tone === tone); if (i < 0) return false; s.stems.splice(i, 1); return true; };

const groups = s => { const g = new Map(); for (const f of s.stems) { const k = `${f.kind}.${f.tone}`; g.set(k, (g.get(k) ?? 0) + 1); } return [...g].map(([k, n]) => [...k.split('.'), n]); };
export const summary = s => {
  if (!s.stems.length) return '';
  const flowers = groups(s).map(([kind, tone, n]) => { const f = FLOWERS[kind], p = plural(n), t = TONES[tone], end = f.he ? [OY.test(t) ? 'ой' : 'ый', 'ых', 'ых'][p] : ['ая', 'ые', 'ых'][p]; return `${n} ${f.words[p]}${t ? ` ${t}${end}` : ''}`; });
  const paper = PAPERS[sheet(s)][0]; return [...flowers, ...s.vessel === 'wrap' ? [`${VESSELS.wrap[1]}: ${paper}`] : [VESSELS[s.vessel][1], paper], `лента атласная ${RIBBONS[s.ribbon][1]}`].join(', ');
};
// Where a stem stands, in five signs: its number (its own size and shade hang on it), then round and down from the top, and whether the visitor put it there (n: a direction from the middle, y up)
const SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', ROUND = 2 * Math.PI / 4096, DOWN = 1.9 / 2047, put = x => SIGNS[x >> 6] + SIGNS[x & 63], get = (t, i) => SIGNS.indexOf(t[i]) * 64 + SIGNS.indexOf(t[i + 1]);
const code = n => [Math.round(Math.atan2(n.z, n.x) / ROUND) & 4095, Math.min(2047, Math.round(Math.acos(Math.max(-1, Math.min(1, n.y))) / DOWN))], way = (a, b, n = {}) => { n.x = Math.cos(a * ROUND) * Math.sin(b * DOWN); n.y = Math.cos(b * DOWN); n.z = Math.sin(a * ROUND) * Math.sin(b * DOWN); return n; };
export const snap = n => way(...code(n), n);
const spot = f => { const [a, b] = code(f.n); return SIGNS[f.id] + put(a) + put(b * 2 + (f.pin ? 1 : 0)); };
// The address: #svoy=garden.blush.3,fir.fir.2/basket/rose, and after each number the places of its stems, after the ribbon how far the dome has grown (s.step), once the 3D has set them. Last the paper, if it is not the usual one
export const write = s => { const set = s.stems.length && s.stems.every(f => f.n && f.id < 64); return `#svoy=${groups(s).map(([k, t, n]) => [k, t, n, ...set ? [s.stems.filter(f => f.kind === k && f.tone === t).map(spot).join('')] : []].join('.')).join(',')}/${s.vessel}/${s.ribbon}${set ? `/${s.step ?? 0}` : ''}${sheet(s) === usual(s.vessel) ? '' : `/${sheet(s)}`}`; };
export const read = hash => { // whatever stands there, only what the shop has comes out, and never more than goes in. Until December 26, 2026 there were mandarins, cones and balls: an old link opens without them, and as after taking them out by hand (no step) the others close up
  const m = /^#svoy(?:=([\w.,-]*)(?:\/([a-z]+))?(?:\/([a-z]+))?(?:\/(\d\d?))?(?:\/([a-z]+))?)?$/.exec(hash); if (!m) return null; const s = blank(), own = (o, k) => k && Object.hasOwn(o, k), at = []; let gone = false;
  if (own(VESSELS, m[2])) s.vessel = m[2]; if (own(RIBBONS, m[3])) s.ribbon = m[3]; if (own(PAPERS, m[5]) && goes(s.vessel, m[5])) s.paper = m[5];
  for (const g of (m[1] ?? '').split(',')) { const [kind, tone, n, where = ''] = g.split('.'); if (!own(FLOWERS, kind) || !FLOWERS[kind].tones.includes(tone)) { gone ||= !!g; continue; } for (let i = 0; i < Math.min(MOST, Number(n) || 0); i++) { if (!add(s, kind, tone)) break; at.push(where.slice(i * 5, i * 5 + 5)); } }
  if (m[4] && at.every(t => t.length === 5) && new Set(at.map(t => t[0])).size === at.length) { if (!gone) s.step = Math.min(20, +m[4]); s.stems.forEach((f, i) => { const t = at[i], low = get(t, 3); f.id = SIGNS.indexOf(t[0]); f.n = way(get(t, 1), low >> 1); f.pin = !!(low & 1); }); } return s;
};
