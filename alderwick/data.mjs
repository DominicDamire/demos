// Everything the house knows, once: facts, prices, cloths. Used by build.mjs (the page), home.js (the strip) and cloth.js (the 3D).
export const HOUSE = {
  name: 'Alderwick', street: 'Savile Row, London', phone: '020 7946 0148', // 020 7946 0xxx is Ofcom's range for drama, nobody has this number
  hours: 'Monday to Friday, 9am to 5.30pm. Saturday by appointment.',
  wool: 'Merino, spun and woven in West Yorkshire',
  handwork: 'at least fifty hours', fittings: 'three', deposit: 'half',
};

// weight is grams per running metre of cloth, about 150 cm wide. price is a two-piece suit from, VAT included.
// warp and weft are the colours of the yarns in the order they are set up, silk is the thread for buttonhole and edge.
// good is what it is good for on the cloth card. woven is what the weaving chapter says while this cloth is chosen: it must be true of this weave and no other.
export const CLOTHS = [
  { id: 'harbour-twill', name: 'Harbour twill', kind: '2/2 twill, worsted', weave: 'twill', weight: 340, price: 6400, colour: { warp: ['#1b2637'], weft: ['#293a52'], silk: '#66798f' },
    good: 'Business, most of the year',
    about: 'Navy, with a clear diagonal. Holds a crease well.',
    woven: 'Each crossing yarn goes over two and under two, and every row moves one step along. Those steps are the diagonal you see in a twill.' },
  { id: 'ashlar-herringbone', name: 'Ashlar herringbone', kind: 'Herringbone, worsted', weave: 'herringbone', weight: 370, price: 6700, colour: { warp: ['#2b3033'], weft: ['#83867f'], silk: '#8f938c' },
    good: 'Autumn and winter',
    about: 'Dark yarns down, pale ones across. The diagonal turns back on itself.',
    woven: 'Over two and under two, one step along every row, as in a twill. After ten yarns the steps turn the other way, and that draws the bones.' },
  { id: 'fell-hopsack', name: 'Fell hopsack', kind: 'Hopsack, worsted', weave: 'hopsack', weight: 280, price: 6400, colour: { warp: ['#38483b'], weft: ['#4b5c4e'], silk: '#7d8f79' },
    good: 'Warm days, and as an odd jacket',
    about: 'Yarns woven in pairs. Lets the air through.',
    woven: 'The yarns run in pairs, two over two, then two under two. Nothing steps along, so there is no diagonal, only small squares.' },
  { id: 'peat-sharkskin', name: 'Peat sharkskin', kind: 'Pick and pick, 2/2 twill', weave: 'twill', weight: 310, price: 6900, colour: { warp: ['#32251f', '#84715d'], weft: ['#84715d', '#32251f'], silk: '#7a5636' },
    good: 'The office, most of the year',
    about: 'One dark yarn, one light, both ways. From across a room it is one colour.',
    woven: 'It is woven as a twill, over two and under two, but a dark yarn and a light one take turns both ways. Up close they climb like small stairs.' },
];
export const FIRST = CLOTHS[0];
export const gbp = n => '£' + Math.round(n).toLocaleString('en-GB');

export const STEPS = [
  ['Consultation', 'We talk about where you will wear it, choose a cloth together, and the cutter takes your measurements.'],
  ['Pattern', 'A cutter drafts a paper pattern for you alone, chalks it onto the cloth and cuts by hand. Then the tailors sew. We keep the pattern for your next suit.'],
  ['Fittings', 'Usually three. The first, called the baste, is held together with loose white thread, so it can come apart and be cut again.'],
  ['Finishing', 'Linings are felled, buttonholes worked and edges stitched by hand. Then it is pressed and it is yours, about three months after your first visit.'],
];

// The story. Order as cloth.making(): 0 the first picture, 1 to 9 the chapters. road is how much scrolling a chapter gets on the way to it.
// name and facts are the first and the third column of the ledger. A fact with @ is filled in from the chosen cloth. The first three are what a phone shows.
// marks name the parts in the picture: the ids come from board.js and jacket.js. first is what stays when there is no room for all.
export const STORY = [
  { name: 'The order', facts: [['Cloth', '@name'], ['Suit from', '@price'], ['Fittings', 'Usually three'], ['Handwork', 'At least fifty hours'], ['Ready', 'In about three months']],
    title: 'A coat cut for one person', text: 'Alderwick makes bespoke suits on Savile Row. Soft in the shoulder, shaped at the waist, one button. Scroll and see how one is made, from the wool to the last stitch.' },
  { road: 2.4, name: 'The wool', facts: [['Fibre', 'Merino'], ['Yarn', 'Worsted, two-fold'], ['Twist', 'Right, then left'], ['Spun', 'West Yorkshire']],
    title: 'It starts with merino wool', text: 'Merino sheep grow a fine, soft wool, much of it in Australia. The long fibres are combed straight and twisted to the right into a smooth yarn, called worsted. Then two are twisted together to the left, and that makes them stronger.',
    marks: { single: 'One yarn, twisted right', fold: 'Two together, twisted left' } },
  { road: 1.9, name: 'The cloth', facts: [['Cloth', '@name'], ['Wool', 'Merino, spun and woven in West Yorkshire'], ['Weave', '@kind'], ['Weight', '@weight'], ['Good for', '@good']],
    title: 'The yarn becomes your cloth', text: FIRST.woven,
    marks: { roll: 'The roll of cloth', selvedge: 'Selvedge: the woven edge' } },
  { road: 1.5, name: 'The pattern', facts: [['Pieces', 'Nine'], ['Drafted', 'For you alone'], ['Cloth', '@name'], ['Laid', 'On folded cloth'], ['Kept', 'For your next suit']],
    title: 'A coat is flat pieces first', text: 'The cutter drafts your pattern on paper from your measurements, lays it on the cloth and chalks round every piece. The cloth is folded, so left and right are cut together.',
    marks: { forepart: 'Forepart', back: 'Back', top: 'Top sleeve', side: 'Side body', facing: 'Facing', under: 'Under sleeve', collar: 'Collar', flap: 'Pocket flap', welt: 'Breast welt' } },
  { road: 2, name: 'The shears', facts: [['Cut', 'By hand'], ['Where', 'Outside the chalk'], ['Spare', 'The inlay, in the seams'], ['Cloth', '@name'], ['Weight', '@weight']],
    title: 'The shears leave a little more', text: 'The cutter cuts outside the line. That spare cloth, the inlay, stays hidden in the seams, so the coat can be let out if you change.', marks: { inlay: 'Inlay', chalk: 'Chalk line<i>: the seam</i>' } },
  { road: 1.4, name: 'The layers', facts: [['Layers', 'Six'], ['Canvas', 'Wool and horsehair'], ['Fixed', 'Sewn, never glued'], ['Cloth', '@name'], ['Weight', '@weight']],
    title: 'The shape is on the inside', text: 'Behind the cloth lies a canvas of wool and horsehair, then a firmer chest piece, soft felt, a thin shoulder pad and the lining. They are sewn in, never glued, so the front bends with you.',
    marks: { cloth: 'Cloth', canvas: 'Canvas', chest: 'Chest piece', felt: 'Felt', pad: 'Shoulder pad', lining: 'Lining' } },
  { road: 1.7, name: 'The lapel', facts: [['Stitch', 'Pad stitch, slanting'], ['Thread', 'Silk'], ['Count', 'Hundreds in a lapel'], ['Into', 'Wool and horsehair']],
    title: 'Small stitches make the lapel roll', text: 'The tailor bends the lapel over one hand and sews the canvas to it with hundreds of slanting pad stitches. The lapel keeps that curve. An iron alone could not give it.',
    marks: { stitch: 'Pad stitch', hair: 'Canvas', needle: 'Needle' } },
  { road: 1.7, name: 'The baste', facts: [['Fitting', 'The first'], ['Thread', 'White, sewn long'], ['Chalked', 'Shoulder, waist, length'], ['Next', 'Taken apart, cut again'], ['Cloth', '@name']],
    title: 'You try it on half made', text: 'At the first fitting, the baste, the coat is held by long white stitches and one sleeve is still off. The cutter reads how you stand, marks the shoulder, waist and length in chalk, and the coat is taken apart and cut again.',
    marks: { thread: 'Basting thread', armhole: 'Open armhole', canvas: 'Bare canvas', mark: 'Chalk for the button', inlay: 'Side body seam' } },
  { road: 2.3, name: 'The sewing', facts: [['Sleeves', 'Set in by hand'], ['Buttonhole', 'Silk over a cord'], ['Edge', 'Pricked by hand'], ['Cloth', '@name']],
    title: 'Then it is sewn for good', text: 'Pockets go in, the collar goes on, and the sleeves are set into the armholes by hand. Last come the buttonhole, silk worked over a cord with a knot at every stitch, and the fine pricking that keeps the edge flat.',
    marks: { silk: 'Silk over a cord', pricking: 'Pricked edge' } },
  { road: 1.6, name: 'The coat', facts: [['Cloth', '@name'], ['Suit from', '@price'], ['Handwork', 'At least fifty hours'], ['Buttons', 'One, at the waist'], ['Ready', 'In about three months']],
    title: 'This is the Alderwick cut', text: 'A soft shoulder, a sleeve head with a little rise, one button at the waist and straight flap pockets. At least fifty hours of handwork go into a two-piece suit.',
    marks: { shoulder: 'Soft shoulder', lapel: 'Notch lapel, hand rolled', button: 'One button, at the waist', pocket: 'Straight flap pocket', front: 'Fronts cut away', sleeve: 'Sleeve head with a rise', welt: 'Breast welt' } },
];
