// Everything the site knows, once. Facts: REFERENCE.md. Used by build.mjs (the page), home.js and bouquet.js.
export const SHOP = {
  name: 'Лаванда Цветы', latin: 'LAVANDE FLOWERS', phone: '8-917-241-73-25', tel: '+79172417325', insta: 'https://www.instagram.com/lavande_flowers/', handle: '@lavande_flowers',
  hours: ['Пн–Сб 8:00–20:00', 'Вс 9:00–18:00'], street: 'Ленина 28', city: 'Альметьевск', love: 'с любовью', once: ['Один в один', 'не повторяем'],
};
export const ASK = 'Цена по запросу';
const rub = n => `${n.toLocaleString('ru-RU').replace(/\s/g, '\u00a0')}\u00a0₽`;

// Colours come in pairs: the petal and the heart of the flower
export const C = {
  blush: ['#E9B4B0', '#D0757F'], ohara: ['#EE96AE', '#CF3F70'], peach: ['#F0BE9F', '#DD7F58'], rasp: ['#D0327C', '#9A1553'], hot: ['#D93A86', '#9C0E58'], cream: ['#F3E9D2', '#E2C57E'], white: ['#F8F6EC', '#DDDDA4'],
  lilac: ['#C08AD6', '#8C4FB0'], mauve: ['#B068A6', '#83407F'], lime: ['#C6D096', '#93A85E'], lemon: ['#F6DC40', '#E6B81E'], sky: ['#8FB2E6', '#5B82CC'], blue: ['#4A84D2', '#2E52A6'], ice: ['#CBDCF2', '#94B4E0'],
  marigold: ['#F8AE26', '#EE8A14'], rust: ['#C2521F', '#8E2C0C'], green: ['#A3B96C', '#6F8A44'], pink: ['#E46FA5', '#B83274'], red: ['#C8102E', '#7E0A1C'], wine: ['#A3123F', '#7C0C2E'],
  euca: ['#66876A', '#3D5F45'], leaf: ['#3E6A2A', '#24471A'], fir: ['#4F8360', '#35592F'], bark: ['#C08F66', '#84583A'], orange: ['#FFA32E', '#FB8A1C'], copper: ['#A65A35', '#A65A35'], champagne: ['#CBB48A', '#CBB48A'],
};
// The ranges: the shop's own highlight titles in its order. A look is [kind, colour, share]. The acid note is always one kind, a few heads.
// A price stands only where a caption in REFERENCE.md has a figure for that very type (section 3 and "Also sold"); it belongs to the name next to it, not to the range. «от» only where the caption says so
export const RANGES = [
  { title: 'Новогодний вайб', name: 'Еловая композиция', still: 7310, line: 'Еловые ветки, белые ранункулюсы, садовые розы, шишки и шары цвета шампанского.', looks: [
    { full: .62, mix: [['ranunculus', 'white', 4], ['garden', 'white', 3], ['cone', 'bark', 6], ['bauble', 'champagne', 5]], green: [['fir', 'fir', 34]], acid: ['ranunculus', 'wine'], in: ['bowl'], ribbon: ['#A3123A', '#EFE8D2'] }] },
  { title: 'STICH 💙', name: 'Цветы в сумочке', price: `от ${rub(2650)}`, still: 2471, line: 'Хризантемы, гортензия и ранункулюсы в мягкой сумочке.', looks: [
    { mix: [['hydrangea', 'blue', 3], ['mum', 'lemon', 3], ['carnation', 'white', 5], ['ranunculus', 'ice', 4], ['mum', 'white', 3]], green: [['eucalyptus', 'euca', 6]], acid: ['mum', 'lemon'], in: ['bag:#4A8FD6'], ribbon: ['#A9C3EA', '#FFFFFF'] }] },
  { title: 'ВЫГОДНЫЕ/ПЫШНЫЕ', name: 'Корзина хризантем', price: rub(5500), still: 5132, line: 'Хризантемы малиновые, сиреневые, белые и зелёные.', looks: [
    { mix: [['mum', 'pink', 6], ['mum', 'white', 6], ['mum', 'lilac', 5]], green: [['foliage', 'leaf', 10]], acid: ['mum', 'lime'], in: ['basket:#C9A66B'], ribbon: ['#F3A9CB', '#FFFFFF'] },
    { mix: [['mum', 'cream', 6], ['mum', 'peach', 6], ['mum', 'ohara', 4]], green: [['eucalyptus', 'euca', 9]], acid: ['mum', 'lemon'], in: ['basket:#C9A66B', 'basket:#8E8A86'], ribbon: ['#FFFFFF'] }] },
  { title: 'LUXE', name: 'Цветы в стальной чаше', still: 4173, line: 'Садовые розы, ранункулюсы, белая гортензия и зелёные гвоздики.', looks: [
    { mix: [['garden', 'ohara', 7], ['garden', 'blush', 3], ['spray', 'rasp', 9], ['ranunculus', 'white', 5], ['hydrangea', 'white', 1], ['ranunculus', 'mauve', 4], ['carnation', 'ohara', 3]], green: [['eucalyptus', 'euca', 7], ['foliage', 'leaf', 8]], acid: ['carnation', 'lime'], in: ['bowl'], ribbon: ['#F6C3D3'] },
    { mix: [['rose', 'cream', 6], ['garden', 'white', 6], ['ranunculus', 'white', 8], ['carnation', 'cream', 5], ['hydrangea', 'white', 1]], green: [['eucalyptus', 'euca', 9]], acid: ['ranunculus', 'lemon'], in: ['bowl'], ribbon: ['#FFFFFF', '#F5F0E3'] },
    { mix: [['rose', 'hot', 7], ['garden', 'ohara', 6], ['spray', 'mauve', 6], ['ranunculus', 'blush', 5]], green: [['eucalyptus', 'euca', 9]], acid: ['carnation', 'lime'], in: ['bowl'], ribbon: ['#FFFFFF', '#E9A0C8'] }] },
  { title: 'ДЛЯ ДОМА', name: 'Букет в белом ведёрке', price: rub(3700), still: 1094, line: 'Яркие ранункулюсы, кремовые розы и зелёная гортензия.', looks: [
    { mix: [['ranunculus', 'marigold', 9], ['garden', 'cream', 5], ['hydrangea', 'ice', 2], ['ranunculus', 'lemon', 3]], green: [['foliage', 'leaf', 7]], acid: ['hydrangea', 'lime'], in: ['pail:#F6F5F0'], ribbon: ['#F6B800'] }] },
  { title: 'ДОФАМИН🩷', name: 'Цветы и фрукты в корзине', still: 3025, line: 'Гвоздики, розы и мандарины. Ярко и вкусно.', looks: [
    { mix: [['carnation', 'hot', 6], ['rose', 'hot', 4], ['carnation', 'lilac', 5], ['spray', 'lilac', 4], ['mandarin', 'orange', 7]], green: [['foliage', 'leaf', 7]], acid: ['carnation', 'lime'], in: ['basket:#C49A62'], ribbon: ['#C79BD9', '#FFFFFF'] }] },
  { title: 'СОБРАН В САДУ', name: 'Садовая композиция', still: 6286, line: 'Голубой дельфиниум, хризантемы, гвоздики и гортензия.', looks: [
    { mix: [['delphinium', 'sky', 7], ['delphinium', 'ice', 4], ['hydrangea', 'green', 3], ['mum', 'marigold', 4], ['carnation', 'white', 4]], green: [['eucalyptus', 'euca', 10], ['foliage', 'leaf', 4]], acid: ['carnation', 'lime'], in: ['basket:#8E8A86'], ribbon: ['#D8C4EC', '#FFFFFF'] },
    { mix: [['delphinium', 'lilac', 6], ['delphinium', 'ice', 4], ['garden', 'peach', 5], ['ranunculus', 'cream', 6], ['hydrangea', 'green', 2]], green: [['eucalyptus', 'euca', 10]], acid: ['mum', 'lemon'], in: ['basket:#8E8A86', 'pail:#F6F5F0'], ribbon: ['#D8C4EC', '#FFFFFF'] }] },
  { title: 'До 5000', name: 'Кустовые розы в корзине', still: 8257, line: 'Кустовые розы, розовые и жёлтые, в белой плетёной корзине.', looks: [
    { mix: [['spray', 'rasp', 20], ['spray', 'pink', 6]], green: [['eucalyptus', 'euca', 9]], acid: ['spray', 'lemon'], in: ['basket:#F3EBE0'], ribbon: ['#F6C3D3'] },
    { mix: [['spray', 'blush', 16], ['spray', 'peach', 9]], green: [['eucalyptus', 'euca', 9]], acid: ['spray', 'lime'], in: ['basket:#C9A66B'], ribbon: ['#FFFFFF', '#F3C3CE'] }] },
  { title: 'свадьба', name: 'Белая свадебная композиция', still: 9348, line: 'Белые розы, ранункулюсы, тюльпаны и зелёные гвоздики.', looks: [
    { mix: [['garden', 'white', 6], ['rose', 'cream', 5], ['ranunculus', 'white', 8], ['tulip', 'white', 5], ['garden', 'blush', 2]], green: [['eucalyptus', 'euca', 10]], acid: ['carnation', 'green'], in: ['bowl', 'pail:#F6F5F0'], ribbon: ['#FFFFFF'] }] },
  { title: '2000₽', name: 'Тюльпаны в ведёрке', still: 1749, line: 'Розовые и жёлтые тюльпаны. Просто и весело.', looks: [
    { small: 1, mix: [['tulip', 'pink', 10], ['tulip', 'blush', 7]], green: [], acid: ['tulip', 'lemon'], in: ['pail:#C2D84C', 'pail:#F6F5F0', 'pail:#16265C'], ribbon: ['#FFFFFF', '#F3A9CB'] },
    { small: 1, mix: [['tulip', 'rasp', 9], ['tulip', 'lilac', 7]], green: [], acid: ['tulip', 'lime'], in: ['pail:#F6F5F0', 'pail:#C2D84C'], ribbon: ['#FFFFFF'] }] },
];
export const FIRST = 4173;

const rng = s => () => { let t = s += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// One number is one bouquet, for ever: the last digit is the range, the rest decides everything else
export function gather(seed) {
  const R = rng(seed * 7919 + 13), pick = a => a[Math.floor(R() * a.length)], range = RANGES[seed % 10], still = seed === range.still || seed === FIRST, look = still ? range.looks[0] : pick(range.looks);
  const shares = look.mix.map(([kind, colour, n]) => ({ kind, colours: C[colour], n: still ? n : n * (.35 + 1.3 * R()) }));
  const [kind, colour] = look.acid, jar = still ? look.in[0] : pick(look.in), [container, tint] = jar.split(':');
  return { seed, range: seed % 10, title: range.title, name: range.name, line: seed === range.still ? range.line : 'Такого ещё не было. Понравился? Позвоните и назовите его номер.', price: range.price ?? ASK, small: !!look.small, full: look.full, shares, greens: look.green.map(([k, c, n]) => ({ kind: k, colours: C[c], n })),
    acid: { kind, colours: C[colour], n: kind === 'hydrangea' ? 2 : 3 + Math.floor(R() * 3) }, container, tint, ribbon: still ? look.ribbon[0] : pick(look.ribbon), drift: still ? 0 : (R() - .5) * .07 };
}
// A new number that has not been seen on this visit
const seen = new Set([FIRST, ...RANGES.map(r => r.still)]);
export const another = last => { let s; do s = 1000 + Math.floor(Math.random() * 9000); while (seen.has(s) || s % 10 === last % 10); seen.add(s); return s; };
export const READY = [FIRST, ...RANGES.map(r => r.still)]; // worked out beforehand by build.mjs: plans/<number>.json
// The range on the first screen: each of the ten turns once round in a film of its own (img/turn-<i>), in three parts, see above TURN. Every film begins near the front, where the bow and the card are. stills.html films it, home.js shows it and takes the live 3D over at the same angle. first: which one stands in the middle to begin with. size: the tall ones a little smaller, so that all ten fit under the header
// One picture of a film, top to bottom, w x h being the cell: the colours, run on past the outline so that no edge has black or white mixed in; how solid it is; and the shade on the counter alone (it lies in the lowest `floor` rows of the cell) at half width: left how dark, right its colour
// How far the eye goes, in radians from the first look: a little under it, and nearly straight above. VIEWS: [turn, height] of the three quick looks, null leaves the turn as it is
export const TILT = [-.22, 1.2], VIEWS = { top: [null, TILT[1]], side: [Math.PI / 2, 0], front: [0, 0] };
export const TURN = { frames: 720, fps: 30, cell: [648, 720], floor: 144, first: 3, size: [.9, .9, 1, 1, .83, 1, .71, 1, .97, .83], start: [.1, -.3, .2, 0, .25, -.2, .3, .05, -.1, .15] };
