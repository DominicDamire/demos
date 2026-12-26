// Everything the house knows, once: facts, prices, cloths. Used by build.mjs (the page), home.js (the film) and cloth.js (the 3D).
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
// name is the small label, facts the slim line of particulars. A fact with @ is filled in from the chosen cloth.
// marks name the parts in the picture: the ids come from board.js and jacket.js. first is what stays when there is no room for all.
export const STORY = [
  { name: 'The order', facts: [['Suit from', '@price'], ['Handwork', 'At least fifty hours'], ['Ready', 'In about three months']],
    title: 'A coat cut for one person', text: 'Alderwick makes bespoke suits on Savile Row. Soft in the shoulder, shaped at the waist, one button. Scroll to see one made, from the wool to the last stitch.' },
  { road: 2.4, name: 'The wool', facts: [['Fibre', 'Merino'], ['Yarn', 'Worsted, two-fold'], ['Spun in', 'West Yorkshire']],
    title: 'It starts with merino wool', text: 'The long fibres are combed straight and twisted to the right into a smooth yarn, called worsted. Two are then twisted together to the left, and that makes them stronger.',
    marks: { single: 'One yarn, twisted right', fold: 'Two together, twisted left' } },
  { road: 1.9, name: 'The cloth', facts: [['Cloth', '@name'], ['Weave', '@kind'], ['Weight', '@weight']],
    title: 'The yarn becomes your cloth', text: FIRST.woven,
    marks: { roll: 'The roll of cloth', selvedge: 'Selvedge: the woven edge' } },
  { road: 1.5, name: 'The pattern', facts: [['Pieces', 'Nine'], ['Drafted', 'For you alone'], ['Kept', 'For your next suit']],
    title: 'A coat is flat pieces first', text: 'The cutter drafts your pattern on paper, lays it on the cloth and chalks round every piece. The cloth is folded, so left and right are cut together.',
    marks: { forepart: 'Forepart', back: 'Back', top: 'Top sleeve', side: 'Side body', facing: 'Facing', under: 'Under sleeve', collar: 'Collar', flap: 'Pocket flap', welt: 'Breast welt' } },
  { road: 2, name: 'The shears', facts: [['Cut', 'By hand'], ['Where', 'Outside the chalk'], ['Spare', 'The inlay, in the seams']],
    title: 'The shears leave a little more', text: 'The cutter cuts outside the line. That spare cloth, the inlay, stays hidden in the seams, so the coat can be let out if you change.', marks: { inlay: 'Inlay', chalk: 'Chalk line<i>: the seam</i>' } },
  { road: 1.4, name: 'The layers', facts: [['Layers', 'Six'], ['Canvas', 'Wool and horsehair'], ['Fixed', 'Sewn, never glued']],
    title: 'The shape is on the inside', text: 'Behind the cloth lie a canvas, a firmer chest piece, soft felt, a thin shoulder pad and the lining. They are sewn in, never glued, so the front bends with you.',
    marks: { cloth: 'Cloth', canvas: 'Canvas', chest: 'Chest piece', felt: 'Felt', pad: 'Shoulder pad', lining: 'Lining' } },
  { road: 1.7, name: 'The lapel', facts: [['Stitch', 'Pad stitch, slanting'], ['Thread', 'Silk'], ['Count', 'Hundreds in a lapel']],
    title: 'Small stitches make the lapel roll', text: 'The tailor bends the lapel over one hand and sews the canvas to it with hundreds of slanting stitches. The lapel keeps that curve. An iron alone could not give it.',
    marks: { stitch: 'Pad stitch', hair: 'Canvas', needle: 'Needle' } },
  { road: 1.7, name: 'The baste', facts: [['Fitting', 'The first'], ['Thread', 'White, sewn long'], ['Next', 'Taken apart, cut again']],
    title: 'You try it on half made', text: 'At the first fitting long white stitches hold the coat and one sleeve is still off. The cutter chalks shoulder, waist and length, then it is taken apart and cut again.',
    marks: { thread: 'Basting thread', armhole: 'Open armhole', canvas: 'Bare canvas', mark: 'Chalk for the button', inlay: 'Side body seam' } },
  { road: 2.3, name: 'The sewing', facts: [['Buttonhole', 'Silk over a cord'], ['Sleeves', 'Set in by hand'], ['Edge', 'Pricked by hand']],
    title: 'Then it is sewn for good', text: 'The collar goes on and the sleeves are set in by hand. Last come the buttonhole, with a knot at every stitch, and the fine pricking that keeps the edge flat.',
    marks: { silk: 'Silk over a cord', pricking: 'Pricked edge' } },
  { road: 1.6, name: 'The coat', facts: [['Cloth', '@name'], ['Suit from', '@price'], ['Handwork', 'At least fifty hours']],
    title: 'This is the Alderwick cut', text: 'A soft shoulder, a sleeve head with a little rise, one button at the waist and straight flap pockets.',
    marks: { shoulder: 'Soft shoulder', lapel: 'Notch lapel, hand rolled', button: 'One button, at the waist', pocket: 'Straight flap pocket', front: 'Fronts cut away', sleeve: 'Sleeve head with a rise', welt: 'Breast welt' } },
];

// Where the film stands in the window, so that the words have the lower part: [right, up, size] of each chapter, right and up in half windows. The camera itself is not touched. Between two chapters it glides.
const SEAT = {
  wide: [[0, 0.02, 0.9], [0, 0.08, 1], [0, 0.02, 1], [0, 0.24, 0.76], [0, 0.18, 0.76], [0, 0.13, 0.78], [0.04, 0.32, 1], [0, 0.02, 0.9], [0, 0.12, 1], [0, 0.02, 0.9]],
  tall: [[0, 0.26, 1], [0, 0.24, 1], [0, 0.26, 1], [0, 0.23, 0.9], [0, 0.23, 0.92], [0, 0.3, 1], [0, 0.24, 1], [0, 0.26, 1], [0, 0.24, 1], [0, 0.26, 1]],
};
// The pattern fills the width, so in a tall window that is not very tall its top pieces, the collar first, stood behind the head. There it is drawn smaller.
const fit = (s, i, w, h) => (i === 3 && w < h ? [s[0], s[1], s[2] * Math.min(1, Math.max(0.78, 0.49 * h / w))] : s);
export const seat = (p, w, h) => { const S = w >= h ? SEAT.wide : SEAT.tall, i = Math.min(8, Math.max(0, Math.floor(p))), f = p - i, k = f * f * (3 - 2 * f), to = fit(S[i + 1], i + 1, w, h); return fit(S[i], i, w, h).map((x, j) => x + (to[j] - x) * k); };

// What lies under the cloth: picture, name, where it is from and why, what the picture shows, whether it is a wide one. Only what is true of the trade.
export const STUFF = [
  ['canvas-close', 'Horsehair canvas', 'Wool one way, horsehair the other. The hair springs back when it is bent, so the front keeps its line and still moves with you.', 'Pale canvas of wool and horsehair, seen very close', 1],
  ['silk', 'Silk twist', 'Buttonholes are worked in silk over a cord, with a knot at every stitch. Silk is strong for its thickness, and it keeps its shine.', 'A buttonhole worked in pale blue silk on navy cloth'],
  ['horn', 'Horn buttons', 'Cut from real horn and polished. The markings grow in it, so no two buttons are quite the same.', 'A polished horn button with four holes, its growth rings and dark flecks showing'],
  ['lining', 'The lining', 'Smooth, so the coat slides on over a shirt. It is felled by hand, with a little ease left in it to move.', 'Smooth blue satin, shining along its soft folds', 1],
  ['leather', 'The order book', 'Your measures and notes are kept in a book bound in grained leather, saddle stitched with waxed thread. Leather is chosen here for the same reason as cloth: it gets better with use.', 'Dark brown leather seen very close, with its pores and creases and a row of waxed saddle stitches', 2],
];
// Four numbers. Each is already told somewhere on the page.
export const CRAFT = [
  ['50<sup>+</sup>', 'Hours by hand', 'At least fifty hours of handwork go into a two-piece suit.'],
  ['3', 'Fittings', 'Usually three. The first is held together with loose white thread.'],
  ['9', 'Pattern pieces', 'Drafted on paper for you alone, and kept for your next suit.'],
  ['6', 'Layers in a front', 'Sewn to one another, never glued.'],
];
// How much of the lower part has to go dark for the words: a coat leaves them room on both sides, a table or a close-up does not.
export const shade = p => { const at = i => +![0, 7, 9].includes(i), i = Math.min(8, Math.max(0, Math.floor(p))); return at(i) + (at(i + 1) - at(i)) * (p - i); };

// The work by hand, in the order it is done: [name, text, photograph, a smaller second one]. The words say what the step is, never whose bench it is.
export const WORK = [
  ['Chalked', 'The paper pattern is laid on the cloth and drawn round in chalk. Where a line must show on both layers, loops of thread are sewn through and snipped apart.', 'chalk'],
  ['Cut', 'Long shears, kept for cloth alone. The cut runs outside the chalk, and the spare cloth stays in the seams as inlay, so the coat can be let out later.', 'cut', 'bench'],
  ['Sewn by hand', 'A needle, a thimble and a length of silk. The canvas is stitched to the lapel, the linings are felled, and each buttonhole is worked with a knot at every stitch.', 'sew', 'needle'],
  ['Pressed', 'Wool takes a shape from heat, steam and weight, and keeps it when it cools. Seams are pressed as they are sewn, and the whole coat once more before it is yours.'],
  ['Fitted', 'Usually three fittings. Between them the coat waits on a stand, comes apart where it must change, and is sewn again.', 'stand', 'lapel'],
];
export const ROOM = { title: "Combination Room", by: "Sergej Majboroda", page: "https://polyhaven.com/a/combination_room", deed: "https://creativecommons.org/publicdomain/zero/1.0/" }; // the room whose light falls on the finished picture
export const SCANS = [ // the photographed surfaces in the film, all CC0
  { file: "table", what: "The cutting table", title: "Wood Table 001", by: "Dimitrios Savva and Rico Cilliers, Poly Haven", page: "https://polyhaven.com/a/wood_table_001", work: "Half its width, 75 cm, by its whole length, 150 cm" },
  { file: "card", what: "The pattern card", title: "Paper 002", by: "ambientCG", page: "https://ambientcg.com/a/Paper002", work: "Made smaller; coloured brown in the film" },
  { file: "linen", what: "The dummy's cover", title: "Rough Linen", by: "colormass and Rico Cilliers, Poly Haven", page: "https://polyhaven.com/a/rough_linen", work: "Made smaller, without its blue" },
  { file: "oak", what: "The dummy's neck cap and stand", title: "Oak Veneer 01", by: "Jenelle van Heerden, Poly Haven", page: "https://polyhaven.com/a/oak_veneer_01", work: "A piece 23 by 46 cm; stained darker in the film" },
];
// Photographs from Wikimedia Commons, each cropped and colour graded, each still under its own licence. Fetched 2026-12-25. build.mjs writes credits.html and CREDITS.md from this.
export const PHOTOS = {
  horn: { w: 1200, h: 1200, alt: "A polished horn button with four holes", cap: "A horn button from the nineteenth century, in a museum collection.", work: "Cropped and colour graded, its background darkened and widened", title: "Buttons (USA), 19th century (CH 18351919).jpg", by: "Cooper Hewitt, Smithsonian Design Museum (maker unknown)", licence: "Public domain", deed: "https://creativecommons.org/publicdomain/mark/1.0/", page: "https://commons.wikimedia.org/wiki/File:Buttons_(USA),_19th_century_(CH_18351919).jpg" },
  lining: { w: 1600, h: 1000, alt: "Smooth blue satin in soft folds", cap: "Charmeuse, a satin with one shining side.", title: "Charmeuse.jpg", by: "Enby", licence: "CC BY-SA 4.0", deed: "https://creativecommons.org/licenses/by-sa/4.0/", page: "https://commons.wikimedia.org/wiki/File:Charmeuse.jpg" },
  leather: { w: 1600, h: 688, alt: "Dark brown leather with a row of saddle stitches", cap: "Saddle stitches on leather, close by. The piece is a dog collar.", title: "Leather dog collar made by Les cuirs d'Agathe (DSC06406).jpg", by: "Trougnouf (Benoit Brummer), collar by Les cuirs d'Agathe", licence: "CC BY 4.0", deed: "https://creativecommons.org/licenses/by/4.0/", page: "https://commons.wikimedia.org/wiki/File:Leather_dog_collar_made_by_Les_cuirs_d%27Agathe_(DSC06406).jpg" },
  chalk: { w: 1230, h: 820, alt: "Chalk lines and loops of yellow thread on dark wool cloth", cap: "Chalk lines and thread tacks on wool.", title: "Tailors tacks.jpg", by: "kellyhogaboom", licence: "CC BY-SA 2.0", deed: "https://creativecommons.org/licenses/by-sa/2.0/", page: "https://commons.wikimedia.org/wiki/File:Tailors_tacks.jpg" },
  cut: { w: 1240, h: 827, alt: "A hand guiding shears along a chalk line on cloth", cap: "Shears following a chalk line.", title: "Cloths Tailoring.jpg", by: "Yemi festus", licence: "CC BY-SA 4.0", deed: "https://creativecommons.org/licenses/by-sa/4.0/", page: "https://commons.wikimedia.org/wiki/File:Cloths_Tailoring.jpg" },
  bench: { w: 800, h: 600, alt: "Heavy tailor's shears and a tape measure on a worn wooden bench", cap: "Shears and a tape measure on a cutting bench.", title: "Tailor´s shop - Werkstatt 2.jpg", by: "Wolfgang Sauber", licence: "CC BY-SA 3.0", deed: "https://creativecommons.org/licenses/by-sa/3.0/", page: "https://commons.wikimedia.org/wiki/File:Tailor%C2%B4s_shop_-_Werkstatt_2.jpg" },
  sew: { w: 1280, h: 853, alt: "Fingers and a thimble working a buttonhole in grey-green wool", cap: "A buttonhole worked by hand, with a thimble.", title: "Handgenähtes Knopfloch Sven Krolczik.jpg", by: "Sven Krolczik", licence: "CC BY-SA 4.0", deed: "https://creativecommons.org/licenses/by-sa/4.0/", page: "https://commons.wikimedia.org/wiki/File:Handgen%C3%A4htes_Knopfloch_Sven_Krolczik.jpg" },
  needle: { w: 800, h: 600, alt: "Thread through the eye of a needle, seen very close", cap: "Thread in the eye of a needle.", title: "A stitch in time - Flickr - Ray Best Through the lens.jpg", by: "Ray Best Through the lens", licence: "CC BY 2.0", deed: "https://creativecommons.org/licenses/by/2.0/", page: "https://commons.wikimedia.org/wiki/File:A_stitch_in_time_-_Flickr_-_Ray_Best_Through_the_lens.jpg" },
  stand: { w: 1040, h: 1300, alt: "An old tailor's stand covered in linen, with a turned wooden cap", cap: "A tailor's stand, covered in linen.", title: "Dress form IMGP0821.jpg", by: "Nikodem Nijaki", licence: "CC BY-SA 3.0", deed: "https://creativecommons.org/licenses/by-sa/3.0/", page: "https://commons.wikimedia.org/wiki/File:Dress_form_IMGP0821.jpg" },
  lapel: { w: 720, h: 900, alt: "The lapel of a dark twill coat with a hand-worked buttonhole", cap: "A lapel and its buttonhole, finished.", title: "English tailoring lapel.jpg", by: "Cantabrucu", licence: "CC0", deed: "https://creativecommons.org/publicdomain/zero/1.0/", page: "https://commons.wikimedia.org/wiki/File:English_tailoring_lapel.jpg" },
};
