// Everything Holmwick sells, and the only place money is worked out.

// The catalogue photographs that exist. One has arrived? Add its name here, that is all:
// the shop and the product page use it instead of the painted-wall picture or the drawing.
export const PHOTOS = ['sofa-three', 'sofa-two', 'sofa-corner', 'armchair-low', 'armchair-wing', 'table-low', 'table-dining', 'lamp-floor', 'lamp-wall', 'bed', 'rug-wool', 'workshop'];

export const ROOMS = { living: 'Living room', dining: 'Dining room', bedroom: 'Bedroom', hall: 'Hall and landing' };
export const KINDS = { sofa: 'Sofas', chair: 'Chairs', table: 'Tables', lamp: 'Lamps', bed: 'Beds', rug: 'Rugs', plant: 'Plants' };
export const PRICES = { low: ['Under £500', 0, 499], mid: ['£500 to £1,500', 500, 1500], high: ['Over £1,500', 1501, 1e6] };
export const SORTS = { ours: 'The order we like', up: 'Price, low to high', down: 'Price, high to low', soon: 'Soonest at your door' };

// Colour on screen, and the name on the order
export const CLOTH = { moss: ['Moss wool', '#5c6a3d'], rust: ['Rust wool', '#a5502f'], oat: ['Oat linen', '#c3b69f'], slate: ['Slate wool', '#5d6d79'] };
export const WOOD = { oak: ['Oiled oak', '#b98549'], walnut: ['Walnut', '#5e3f2b'], black: ['Black-stained oak', '#35322f'] };
export const METAL = { brass: ['Plain brass', '#b5924c'], dark: ['Darkened brass', '#54483a'] };

const cloth = (add, first = 'moss') => ({ word: 'Cloth', list: CLOTH, first, add: { oat: 0, moss: add, rust: add, slate: add } });
const wood = (walnut, black) => ({ word: 'Wood', list: WOOD, first: 'oak', add: { oak: 0, walnut, black } });

// size: width, depth, height in cm. carry: the narrowest way through a door and the other measurement, legs off.
// cut: the cutout in the room. photo: the photograph's name. dyed: the photograph exists in the other cloths too.
export const PIECES = [
  { id: 'turville', name: 'Turville sofa', kind: 'sofa', rooms: ['living'], photo: 'sofa-three', dyed: true, cut: 'sofa', base: 2340, colours: cloth(140), weeks: 8, split: 180,
    sizes: [['three', 'Three seats', [225, 96, 86], 0], ['four', 'Four seats', [262, 96, 86], 420], ['less', 'Two and a half', [188, 96, 86], -260]], carry: [72, 94],
    line: 'Low arms, deep seat, loose cushions you can turn over when nobody is looking.', made: 'Beech frame, glued and screwed. Webbed seat. Feather round a foam middle, so it looks slept on without feeling it.', alt: 'A long three-seat sofa with low scrolled arms on old floorboards. One cushion has been sat in.' },
  { id: 'fingest', name: 'Fingest two-seater', kind: 'sofa', rooms: ['living', 'bedroom'], photo: 'sofa-two', dyed: true, base: 1750, colours: cloth(110, 'rust'), weeks: 8, split: 160,
    sizes: [['two', 'Two seats', [168, 92, 84], 0], ['snug', 'Snug', [146, 92, 84], -120]], carry: [66, 90],
    line: 'For attics, box rooms and people who like each other.', made: 'Beech frame, turned oak legs. Two small cushions come with it. They go on the floor every night, as cushions do.', alt: 'A small two-seat sofa with turned legs under the sloping ceiling of an attic.' },
  { id: 'hambleden', name: 'Hambleden corner sofa', kind: 'sofa', rooms: ['living', 'hall'], photo: 'sofa-corner', base: 3620, colours: cloth(220, 'oat'), weeks: 10,
    sizes: [['left', 'Corner on the left', [262, 188, 84], 0], ['right', 'Corner on the right', [262, 188, 84], 0], ['large', 'One seat longer', [326, 188, 84], 480]], carry: [70, 92],
    line: 'Seats five, or one person lying down in an L.', made: 'Built in two halves that hook together, so it gets up the stairs. Beech frame, webbed seat.', alt: 'A pale corner sofa seen from the landing above, with window light on the floor.' },
  { id: 'speen', name: 'Speen armchair', kind: 'chair', rooms: ['living', 'bedroom'], photo: 'armchair-low', cut: 'armchair', whole: true, base: 1120, colours: cloth(60, 'oat'), weeks: 6,
    sizes: [['one', 'One size', [84, 90, 88], 0]], carry: [68, 84],
    line: 'It will have a regular occupant within the week. Order two to keep the peace.', made: 'Beech frame, sprung seat. The front of each arm is pleated by hand, which is slow, and shows.', alt: 'The arm of the chair up close: linen, piping and the small pleats round the scroll.' },
  { id: 'bledlow', name: 'Bledlow wing chair', kind: 'chair', rooms: ['living', 'bedroom'], photo: 'armchair-wing', wall: 'brick', base: 1290, colours: cloth(60), weeks: 7,
    sizes: [['one', 'One size', [78, 86, 112], 0]], carry: [71, 96],
    line: 'The wings keep off the draught, and conversation.', made: 'Beech frame, sprung seat, high back you can lean your whole head against.', alt: 'A high-backed wing chair by a fireplace, seen from behind.' },
  { id: 'radnage', name: 'Radnage low table', kind: 'table', rooms: ['living'], photo: 'table-low', cut: 'table', base: 560, colours: wood(190, 40), weeks: 5,
    sizes: [['short', '120 cm', [120, 72, 46], 0], ['long', '150 cm', [150, 90, 46], 110]], carry: [46, 72],
    line: 'Put your feet on it. We did, to check.', made: 'Solid wood, pegged joints, oiled. Cup rings sand out with fine paper and ten quiet minutes.', alt: 'The low table from straight above, with the ring of a cup on it.' },
  { id: 'penn', name: 'Penn dining table', kind: 'table', rooms: ['dining'], photo: 'table-dining', wall: 'night', base: 1840, colours: wood(520, 120), weeks: 9,
    sizes: [['six', 'Seats six', [180, 90, 75], 0], ['eight', 'Seats eight', [220, 95, 75], 320], ['ten', 'Seats ten', [260, 100, 75], 640]], carry: [12, 95],
    line: 'Long enough for everyone, including whoever brings the folding chair.', made: 'Solid planks on four square legs, with rails low down to put your feet on. The top lifts off, so it travels flat. The one in the photograph seats six. We got seven chairs round it.', alt: 'A long dining table after a meal, with crumbs, a jug and seven chairs that do not match.' },
  { id: 'naphill', name: 'Naphill floor lamp', kind: 'lamp', rooms: ['living', 'bedroom', 'hall'], photo: 'lamp-floor', cut: 'lamp', base: 340, colours: { word: 'Wood', list: WOOD, first: 'oak', add: { oak: 0, black: 20 } }, weeks: 3,
    sizes: [['one', 'One size', [40, 40, 140], 0]], carry: [40, 40],
    line: 'Stands behind your shoulder and reads along.', made: 'Turned from one length of oak. Linen shade, cloth flex, a switch you can find in the dark.', alt: 'The floor lamp switched on at dusk in a dark corner.' },
  { id: 'lacey', name: 'Lacey wall lamp', kind: 'lamp', rooms: ['bedroom', 'hall'], photo: 'lamp-wall', wall: 'forest', base: 145, colours: { word: 'Finish', list: METAL, first: 'brass', add: { brass: 0, dark: 15 } }, weeks: 2,
    sizes: [['one', 'One size', [16, 28, 18], 0]], carry: [16, 18],
    line: 'Brass, unlacquered. It will show fingerprints, and then it will look better for them.', made: 'Spun shade, straight arm, one knuckle joint with a thumbscrew. Wired in by an electrician, please, not by a confident relative.', alt: 'A small brass wall lamp very close, with fingerprints on the shade.' },
  { id: 'hughenden', name: 'Hughenden bed', kind: 'bed', rooms: ['bedroom'], photo: 'bed', wall: 'night', base: 1680, colours: wood(460, 110), weeks: 8,
    sizes: [['double', 'Double', [146, 202, 98], 0], ['king', 'King', [161, 212, 98], 140], ['super', 'Super king', [191, 212, 98], 290]], carry: [14, 98],
    line: 'It does not creak. We cannot answer for the floor.', made: 'Solid wood, sprung slats. Arrives as four pieces and a bag of bolts, and we put it together.', alt: 'An oak bed with creased linen and a grey-green throw, seen from the door.' },
  { id: 'bradenham', name: 'Bradenham rug', kind: 'rug', rooms: ['living', 'bedroom', 'hall'], photo: 'rug-wool', cut: 'rug', base: 690, colours: { word: 'Colour', list: { rust: ['Rust', '#a8553a'], moss: ['Moss', '#707550'], slate: ['Slate', '#687882'], oat: ['Undyed', '#beb29c'] }, first: 'rust', add: { rust: 0, moss: 0, slate: 0, oat: -40 } }, weeks: 4,
    sizes: [['mid', '230 x 160 cm', [230, 160, 1], 0], ['big', '300 x 200 cm', [300, 200, 1], 380], ['hall', '240 x 75 cm', [240, 75, 1], -250]], carry: [24, 24],
    line: 'Flat-woven wool. Both sides are the good side.', made: 'Woven for us in one piece, fringe left long. It moves about a little until you put something heavy on it. We sell sofas.', alt: 'The rust wool rug very close, folded back on itself so that both sides show.' },
  { id: 'fig', name: 'Fig tree in a pot', kind: 'plant', rooms: ['living', 'hall'], cut: 'plant', base: 85, weeks: 1,
    sizes: [['one', 'One size', [80, 80, 154], 0]], carry: [50, 60],
    line: 'We do not make these. We just think the corner looks bare without one.', made: 'A fiddle-leaf fig, already past the sulking stage. Likes a window, hates being moved, drinks on Sundays.', alt: 'A fiddle-leaf fig in a terracotta pot.' },
];
export const piece = (id) => PIECES.find((p) => p.id === id);
// What stands in the room on the first page, in the order it is carried in
export const ROOM = ['bradenham', 'turville', 'naphill', 'speen', 'radnage', 'fig'];

export const firstColour = (p) => p.colours?.first ?? '';
export const sizeOf = (p, id) => p.sizes.find((s) => s[0] === id) ?? p.sizes[0];
export const colourName = (p, c) => p.colours?.list[c]?.[0] ?? '';
/** Any choice in, a possible one out: what comes from an address or from storage may be anything. */
export const choice = (p, { colour, size, split } = {}) => ({ id: p.id, colour: p.colours && Object.hasOwn(p.colours.add, colour ?? '') ? colour : firstColour(p), size: sizeOf(p, size)[0], split: !!(p.split && split) });
export const price = (p, want) => { const c = choice(p, want); return p.base + (p.colours?.add[c.colour] ?? 0) + sizeOf(p, c.size)[3] + (c.split ? p.split : 0); };
export const weeks = (p, want) => { const c = choice(p, want); return p.weeks + (c.colour === 'walnut' ? 2 : c.colour === 'black' || c.colour === 'dark' ? 1 : 0) + (c.split ? 1 : 0); };

/** The legs come off, the piece goes through on its best side. Standard doors are about 198 cm high, so only the width decides. */
export const fits = (p, door, split) => { const need = split && p.split ? Math.min(p.carry[0], 62) : p.carry[0], spare = Math.round((door - need) * 10) / 10; return { need, spare, how: spare < 0 ? 'no' : spare < 4 ? 'tight' : 'yes' }; };

export const isHome = (code) => /^HP\d/i.test((code || '').trim());
export const isPostcode = (code) => /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test((code || '').trim());
const SMALL = ['lamp', 'plant', 'rug'];
export const delivery = (lines, code) => !lines.length || isHome(code) ? 0 : lines.every((l) => SMALL.includes(piece(l.id).kind)) ? 12 : 75;
export const sums = (lines, code) => { const goods = lines.reduce((n, l) => n + price(piece(l.id), l) * l.n, 0), van = delivery(lines, code); return { goods, van, total: goods + van, weeks: Math.max(0, ...lines.map((l) => weeks(piece(l.id), l))) }; };

export function find({ room, kind, price: band, sort } = {}) {
  const [, lo, hi] = PRICES[band] ?? ['', 0, 1e6];
  const list = PIECES.filter((p) => (!room || p.rooms.includes(room)) && (!kind || p.kind === kind) && price(p) >= lo && price(p) <= hi);
  const by = { up: (a, b) => price(a) - price(b), down: (a, b) => price(b) - price(a), soon: (a, b) => weeks(a) - weeks(b) }[sort];
  return by ? list.sort(by) : list;
}
