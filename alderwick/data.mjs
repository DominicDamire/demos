// Everything the house knows, once: facts, prices, cloths. Used by build.mjs (the page), home.js (the strip) and cloth.js (the 3D).
export const HOUSE = {
  name: 'Alderwick', street: 'Savile Row, London', phone: '020 7946 0148', // 020 7946 0xxx is Ofcom's range for drama, nobody has this number
  hours: 'Monday to Friday, 9am to 5.30pm. Saturday by appointment.',
  handwork: 'at least fifty hours', fittings: 'three', deposit: 'half',
};

// weight is grams per running metre of cloth, about 150 cm wide. price is a two-piece suit from, VAT included.
// warp and weft are the colours of the yarns in the order they are set up, silk is the thread for buttonhole and edge.
// woven is what the weaving chapter says while this cloth is chosen: it must be true of this weave and no other.
export const CLOTHS = [
  { id: 'harbour-twill', name: 'Harbour twill', kind: '2/2 twill, worsted', weave: 'twill', weight: 340, price: 6400, colour: { warp: ['#1b2637'], weft: ['#293a52'], silk: '#66798f' },
    about: 'Navy, with a clear diagonal. Holds a crease all day.',
    woven: 'Each crossing yarn goes over two and under two, and every row moves one step along. Those steps are the diagonal you see in a twill.' },
  { id: 'ashlar-herringbone', name: 'Ashlar herringbone', kind: 'Herringbone, worsted', weave: 'herringbone', weight: 370, price: 6700, colour: { warp: ['#2b3033'], weft: ['#83867f'], silk: '#8f938c' },
    about: 'Dark yarns down, pale ones across. The diagonal turns back on itself.',
    woven: 'Over two and under two, one step along every row, as in a twill. After ten yarns the steps turn the other way, and that draws the bones.' },
  { id: 'fell-hopsack', name: 'Fell hopsack', kind: 'Hopsack, worsted', weave: 'hopsack', weight: 280, price: 6400, colour: { warp: ['#38483b'], weft: ['#4b5c4e'], silk: '#7d8f79' },
    about: 'Yarns woven in pairs. Lets the air through, made for summer.',
    woven: 'The yarns run in pairs, two over two, then two under two. Nothing steps along, so there is no diagonal, only small squares.' },
  { id: 'peat-sharkskin', name: 'Peat sharkskin', kind: 'Pick and pick, 2/2 twill', weave: 'twill', weight: 310, price: 6900, colour: { warp: ['#32251f', '#84715d'], weft: ['#84715d', '#32251f'], silk: '#7a5636' },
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

// The story. Order as cloth.making(): 0 the first picture, 1 to 7 the chapters
export const STORY = [
  ['A suit is sewn one thread at a time', 'Bespoke tailoring on Savile Row. Scroll in and watch one being made.'],
  ['It starts as loose wool', 'Merino fibres, each far finer than a hair. A steel comb draws the long ones parallel and takes the short ones out.'],
  ['Twist makes it yarn', 'The fibres are drawn thin and twisted to the right. Two of these are then twisted together to the left, so neither can come undone.'],
  ['Then it becomes cloth', FIRST.woven],
  ['Chalk first, then shears', 'The cutter chalks your pattern onto the cloth and cuts outside the line. The spare cloth, called the inlay, stays in the seams so the suit can be let out later.'],
  ['The part you never see', 'Canvas of wool and horsehair is basted to the back of the cloth. The tailor bends the lapel over one hand and sews hundreds of small slanting stitches, so it keeps that roll.'],
  ['One buttonhole, all by hand', 'Silk is worked over a cord, stitch against stitch, with a knot at each one. Then the edge is pricked by hand to keep it flat.'],
  ['And from here, you see a suit', 'At least fifty hours of handwork go into a two-piece. Most of it is on the inside.'],
];
