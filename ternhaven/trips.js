// The trips, and the only place money is worked out. Checked by tools/check.mjs.
export const FROM = { Edinburgh: 0, Manchester: -25, 'London Gatwick': -40 };   // difference per person
export const OWN_ROOM = 290, DEPOSIT = 200, BALANCE_DAYS = 56;
export const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], MOST = 6;   // MOST: people in one booking

export const TRIPS = [
  {
    id: 'cappadocia', name: 'Cappadocia and the Turkish coast', short: 'Cappadocia',
    alt: 'A red balloon over a misty valley of rock chimneys at sunrise', pos: '88% 40%',
    price: 1480, group: 16, types: ['coast', 'walking'], extra: 'The balloon flight at dawn',
    stays: [['in a cave hotel', 4, 'Göreme', 'Rooms cut into the rock, with a terrace over the valley.'], ['by the sea', 5, 'Side', 'A small hotel four minutes from the beach.']], board: 'breakfast and four dinners',
    text: 'Four nights in a cave hotel, five by the sea, and a dawn balloon flight in between. One guide for the whole route, and no early starts but that one.',
    dates: ['2027-09-24', '2027-10-08', '2027-10-22'], left: [5, 9, 2],
    days: [
      ['1', 'Edinburgh to Göreme', 'A morning flight, one change in Istanbul, and an hour in the minibus from Kayseri. Supper is kept for us.', 'Dinner'],
      ['2', 'Rose Valley on foot', 'Six easy kilometres between the rock chimneys, with a stop for tea. Back by three.', 'Breakfast'],
      ['3', 'The town under the ground', 'Kaymaklı in the morning, before the coaches. The afternoon is yours.', 'Breakfast, dinner'],
      ['4', 'The balloon', 'Up at five, an hour in the air, back for breakfast. If the wind is wrong we try again tomorrow.', 'Breakfast, dinner'],
      ['5', 'South to the sea', 'Six and a half hours on the road with a long lunch in Konya. Five nights in Side start here.', 'Breakfast, dinner'],
      ['6', 'Nothing at all', 'The beach is four minutes away. Our guide is around if you want company.', 'Breakfast'],
      ['7', 'Aspendos', 'A Roman theatre that still puts on a show. Home before the heat.', 'Breakfast'],
      ['8', 'A day on the water', 'A wooden boat, three places to swim, and a grill on board.', 'Breakfast'],
      ['9', 'Nothing again', 'Last swim, last market. We eat together in the evening if you feel like it.', 'Breakfast'],
      ['10', 'Home', 'Antalya to Edinburgh, one change in Istanbul.', 'Breakfast'],
    ],
  },
  {
    id: 'georgia', name: 'Georgia: Tbilisi and Kazbegi', short: 'Georgia',
    alt: 'A brown horse grazing on a hillside below a snowy mountain', pos: '25% 50%',
    price: 1120, group: 14, types: ['city', 'walking'], extra: 'Lunch at the vineyard',
    stays: [['in the old town', 5, 'Tbilisi', 'A house with a wooden balcony, ten minutes from the baths.'], ['under the mountains', 2, 'Kazbegi', 'Plain rooms, thick blankets, and the whole mountain in the window.']], board: 'breakfast and the vineyard lunch',
    text: 'Five nights in the old town, two under the mountains, and a long lunch at a vineyard in Kakheti.',
    dates: ['2027-09-17', '2027-10-01'], left: [3, 8],
    days: [
      ['1', 'Edinburgh to Tbilisi', 'One change on the way. We land late, so the rooms are ready and the kettle is on.', 'No meals'],
      ['2', 'The old town', 'Balconies, courtyards and the sulphur baths, at walking pace.', 'Breakfast'],
      ['3', 'Lunch in Kakheti', 'Two hours east to a family vineyard. Lunch starts at one and is over when it is over.', 'Breakfast, lunch'],
      ['4', 'A day of your own', 'The flea market on the Dry Bridge, or a book and a balcony.', 'Breakfast'],
      ['5', 'Over the pass', 'The old military road to Kazbegi. Three and a half hours, with stops.', 'Breakfast'],
      ['6', 'Up to the church', 'An hour and a half uphill to Gergeti, or ten minutes by car. Both get the same view.', 'Breakfast'],
      ['7', 'Back to the city', 'Down the valley by lunchtime, and one last evening in the old town.', 'Breakfast'],
      ['8', 'Home', 'A morning flight and one change. Edinburgh by late afternoon.', 'Breakfast'],
    ],
  },
  {
    id: 'morocco', name: 'Morocco: Fez, Merzouga, Marrakech', short: 'Morocco',
    alt: 'The flat roofs of an old city at dusk, with two rugs hung over a wall', pos: '50% 75%',
    price: 1690, group: 12, types: ['desert', 'city'], extra: 'A camel into the dunes, if you want one',
    stays: [['in Fez', 4, 'Fez', 'A house with a courtyard, inside the old walls.'], ['on the road', 2, 'Midelt and Dades', 'Two family hotels, one by the cedars and one in the gorge.'], ['in the dunes', 1, 'Merzouga', 'A tent with a proper bed, a lamp and a door that shuts.'], ['in Marrakech', 3, 'Marrakech', 'A quiet house behind the square, with a roof to sit on.']], board: 'breakfast and dinner',
    text: 'Three old cities by minibus and one night in the dunes, in a tent with a proper bed.',
    dates: ['2027-10-11', '2027-10-25', '2027-11-08'], left: [0, 6, 10],
    days: [
      ['1', 'Edinburgh to Fez', 'One change on the way, then a house with a courtyard inside the old walls.', 'Dinner'],
      ['2', 'The medina', 'Nine thousand lanes and one local guide who grew up in them.', 'Breakfast, dinner'],
      ['3', 'Meknes', 'The quiet one of the three old cities, and the Roman town of Volubilis next to it.', 'Breakfast, dinner'],
      ['4', 'A free day in Fez', 'Get lost. Everyone does. Ring us when you want to be found.', 'Breakfast, dinner'],
      ['5', 'Through the cedars', 'Over the Middle Atlas to Midelt, four hours with a walk in the forest.', 'Breakfast, dinner'],
      ['6', 'The dunes', 'Down the Ziz valley to Merzouga, and into the sand on foot or by camel.', 'Breakfast, dinner'],
      ['7', 'The gorges', 'West along the edge of the desert to Todra and Dades.', 'Breakfast, dinner'],
      ['8', 'Over the High Atlas', 'The Tichka pass at 2,260 metres, then down to Marrakech. The longest drive, seven hours with lunch.', 'Breakfast, dinner'],
      ['9', 'Marrakech', 'The gardens early, the square late.', 'Breakfast, dinner'],
      ['10', 'A free day', 'Sleep, shop, sit on the roof.', 'Breakfast, dinner'],
      ['11', 'Home', 'One change on the way.', 'Breakfast'],
    ],
  },
  {
    id: 'crete', name: 'Crete: two gorges and a boat', short: 'Crete',
    alt: 'Two walkers at the bottom of a deep limestone gorge', pos: '46% 65%',
    types: ['walking', 'coast'], extra: 'The boats along the south coast',
    price: 1180, group: 12, board: 'breakfast and four dinners',
    stays: [['in Chania', 4, 'Chania', 'Rooms over the old harbour. The last bit is on foot.'], ['in Sougia', 2, 'Sougia', 'A family place at the end of the road, one street from the beach.'], ['in Loutro', 3, 'Loutro', 'White walls, blue shutters, and a bay that no road reaches.']],
    text: 'Down a gorge to the south coast, then by boat to a village with no road. Walking most days, swimming every day.',
    dates: ['2027-09-11', '2027-09-25', '2027-10-09'], left: [1, 5, 8],
    days: [
      ['1', 'Edinburgh to Chania', 'One change on the way. The minibus stops at the old harbour and we carry the bags from there.', 'Dinner'],
      ['2', 'The old harbour', 'Round the harbour wall to the lighthouse, then nothing planned.', 'Breakfast'],
      ['3', 'Olive groves', 'Two easy hours above the town, with a stop in a village.', 'Breakfast'],
      ['4', 'Down to the south coast', 'The Agia Irini gorge: seven and a half kilometres, downhill, with a swim at the bottom.', 'Breakfast, dinner'],
      ['5', 'Lissos', 'Through a short gorge and over the hill to a ruined temple by the sea. An hour and a half each way.', 'Breakfast'],
      ['6', 'The boat to Loutro', 'No road goes there. The boat follows the cliffs.', 'Breakfast, dinner'],
      ['7', 'The coast path', 'An hour to Sweet Water beach, a long stop, an hour back.', 'Breakfast'],
      ['8', 'Nothing at all', 'One bay, no cars, a good book.', 'Breakfast, dinner'],
      ['9', 'Back over the mountains', 'A short boat to Sfakia, then two hours by road to Chania.', 'Breakfast'],
      ['10', 'Home', 'One change on the way.', 'Breakfast'],
    ],
  },
  {
    id: 'puglia', name: 'Puglia: the heel of Italy', short: 'Puglia',
    alt: 'A narrow street of white houses at dusk, with washing on a line and one lamp lit', pos: '38% 35%',
    types: ['coast', 'city'], extra: 'Lunch at the olive farm',
    price: 1640, group: 14, board: 'breakfast and five dinners',
    stays: [['in the caves of Matera', 2, 'Matera', 'Rooms in the rock, with deep walls and very good beds.'], ['by the harbour', 3, 'Monopoli', 'An old merchant’s house, a minute from the fishing boats.'], ['in Lecce', 3, 'Lecce', 'Stone vaults and a garden with lemon trees.']],
    text: 'Two nights in a town cut from rock, then down the coast to the last bend of Italy.',
    dates: ['2027-09-18', '2027-10-02'], left: [2, 7],
    days: [
      ['1', 'Edinburgh to Matera', 'One change to Bari, then an hour inland. The town is lit up when we arrive.', 'Dinner'],
      ['2', 'A town cut from rock', 'Cave churches and a great many stairs, with a guide who was born there.', 'Breakfast, dinner'],
      ['3', 'To the coast', 'The round stone roofs of Alberobello by noon, the harbour in Monopoli by four.', 'Breakfast, dinner'],
      ['4', 'A free day', 'Swim off the rocks, sleep, repeat.', 'Breakfast'],
      ['5', 'Ostuni and the olives', 'A white town on a hill, and lunch at the farm that presses the oil.', 'Breakfast, lunch'],
      ['6', 'South to Lecce', 'An hour and a half down the road. The afternoon is for the old town.', 'Breakfast, dinner'],
      ['7', 'Otranto', 'The mosaic floor in the cathedral, then a swim below the walls.', 'Breakfast'],
      ['8', 'Nothing at all', 'We eat together in the evening.', 'Breakfast, dinner'],
      ['9', 'Home', 'From Brindisi, one change.', 'Breakfast'],
    ],
  },
  {
    id: 'madeira', name: 'Madeira: the high paths', short: 'Madeira',
    alt: 'A wet stone path beside a water channel, high above the clouds', pos: '50% 75%',
    types: ['walking', 'coast'], extra: 'A head torch for the tunnels',
    price: 1090, group: 14, board: 'breakfast and three dinners',
    stays: [['in Funchal', 4, 'Funchal', 'A small hotel above the harbour. Every room has a balcony.'], ['on the north side', 3, 'Santana', 'Cottages on the green side of the island, with a fire in the evening.']],
    text: 'Flat paths beside old water channels, one big day on the peaks, and warm sea into November.',
    dates: ['2027-09-25', '2027-10-16', '2027-11-13'], left: [4, 7, 12],
    days: [
      ['1', 'Edinburgh to Funchal', 'One change on the way. The bags go up the hill and we go down to the harbour.', 'Dinner'],
      ['2', 'Along the levada', 'Eight flat kilometres beside a stone water channel, with a café at the end.', 'Breakfast'],
      ['3', 'Peak to peak', 'From Arieiro to Ruivo, 1,862 metres up. Four hours and a lot of steps, or the short walk to the first view.', 'Breakfast'],
      ['4', 'A free day', 'The market, the gardens, or the cable car to Monte.', 'Breakfast'],
      ['5', 'Over to the north', 'Through the old laurel forest at Ribeiro Frio, then down to Santana.', 'Breakfast, dinner'],
      ['6', 'The green cauldron', 'A path cut into the cliff, four tunnels, and a waterfall at the end.', 'Breakfast'],
      ['7', 'The sea pools', 'A swim in the lava pools at Porto Moniz, and a late lunch.', 'Breakfast, dinner'],
      ['8', 'Home', 'The airport is half an hour away. One change.', 'Breakfast'],
    ],
  },
  {
    id: 'portugal', name: 'Portugal: Lisbon, Coimbra, Porto', short: 'Portugal',
    alt: 'A man walking up a cobbled street between tiled houses', pos: '60% 80%',
    types: ['city'], extra: 'The port cellar',
    price: 940, group: 16, board: 'breakfast and two dinners',
    stays: [['in Lisbon', 3, 'Lisbon', 'On the edge of Alfama, two streets from the tram.'], ['in Coimbra', 1, 'Coimbra', 'A plain hotel by the river, under the university.'], ['in Porto', 2, 'Porto', 'Tiled front, high ceilings, five minutes from the bridge.']],
    text: 'Our shortest trip. Three cities, one road north, and a day with nothing in it.',
    dates: ['2027-10-07', '2027-10-28', '2027-11-11'], left: [6, 1, 9],
    days: [
      ['1', 'Edinburgh to Lisbon', 'An afternoon flight, then grilled fish two streets from the hotel.', 'Dinner'],
      ['2', 'Alfama before ten', 'Up the hill on foot while it is cool, down again by tram.', 'Breakfast'],
      ['3', 'A free day', 'The tile museum, the river, or the train to Sintra.', 'Breakfast'],
      ['4', 'North, the slow way', 'Óbidos for coffee, Tomar for its round church, Coimbra by evening.', 'Breakfast, dinner'],
      ['5', 'Coimbra to Porto', 'The old library in the morning. An hour and a half up the road after lunch.', 'Breakfast'],
      ['6', 'Porto', 'Both banks of the Douro, and a port cellar that does not hurry you.', 'Breakfast'],
      ['7', 'Home', 'A morning flight from Porto.', 'Breakfast'],
    ],
  },
  {
    id: 'andalusia', name: 'Andalusia: Seville, Córdoba, Granada', short: 'Andalusia',
    alt: 'A white courtyard with an orange tree, a chair and red flowers in blue pots', pos: '42% 50%',
    types: ['city'], extra: 'The first hour at the Alhambra',
    price: 1260, group: 16, board: 'breakfast and three dinners',
    stays: [['in Seville', 3, 'Seville', 'A house round a patio, across the river in Triana.'], ['in Córdoba', 1, 'Córdoba', 'White walls, three minutes from the mosque.'], ['in Granada', 3, 'Granada', 'On the hill that faces the Alhambra.']],
    text: 'Three old cities at the time of year when you can walk in them all day.',
    dates: ['2027-10-15', '2027-10-29', '2027-11-12'], left: [8, 4, 11],
    days: [
      ['1', 'Edinburgh to Seville', 'One change. We sit down to eat at nine, which is early here.', 'Dinner'],
      ['2', 'Seville on foot', 'The cathedral when it opens, the Alcázar after lunch.', 'Breakfast'],
      ['3', 'A free day', 'The ceramics shops are round the corner. So is the river.', 'Breakfast'],
      ['4', 'The mosque in Córdoba', 'An hour and three quarters by road. We go in late, when the coaches have left.', 'Breakfast, dinner'],
      ['5', 'Olives all the way', 'Across the hills to Granada, with lunch in a white village.', 'Breakfast'],
      ['6', 'The Alhambra', 'We have the first hour of the day, before the heat and the crowd.', 'Breakfast'],
      ['7', 'A free day', 'Up to Sacromonte, or down to the baths.', 'Breakfast, dinner'],
      ['8', 'Home', 'From Málaga, an hour and a half away. One change.', 'Breakfast'],
    ],
  },
  {
    id: 'oman', name: 'Oman: Muscat to the Wahiba Sands', short: 'Oman',
    alt: 'Footprints along the ridge of a tall orange dune', pos: '62% 40%',
    types: ['desert', 'coast'], extra: 'The drive into the sands by 4x4',
    price: 2340, group: 12, board: 'breakfast and nine dinners',
    stays: [['in Muscat', 3, 'Muscat', 'By the old harbour, with the fish market next door.'], ['in Nizwa', 3, 'Nizwa', 'Mud-brick walls, palm gardens, and a pool.'], ['in the sands', 2, 'Wahiba Sands', 'Tents with beds and a fire. No signal.'], ['by the sea', 2, 'Sur', 'A plain hotel on the lagoon, near the boatyards.']],
    text: 'A ring through mountains, sand and sea. The furthest we go, and the warmest.',
    dates: ['2027-11-05', '2027-11-19'], left: [6, 3],
    days: [
      ['1', 'Edinburgh to Muscat', 'One change on the way. We land late and sleep in.', 'No meals'],
      ['2', 'The old harbour', 'The Grand Mosque in the morning, the sea after that.', 'Breakfast, dinner'],
      ['3', 'Inland to Nizwa', 'Two hours by road, and the fort before sunset.', 'Breakfast, dinner'],
      ['4', 'The green mountain', 'Jebel Akhdar, 2,000 metres up, where roses grow on terraces. An easy walk between villages.', 'Breakfast, dinner'],
      ['5', 'A free day in Nizwa', 'The souk, the palm gardens, or the pool.', 'Breakfast, dinner'],
      ['6', 'Into the sands', 'Three hours east, and the last part has no road.', 'Breakfast, dinner'],
      ['7', 'A day in the dunes', 'Up early for the light, then shade until four.', 'Breakfast, dinner'],
      ['8', 'Down to Sur', 'Back to the coast, where wooden boats are still built by hand.', 'Breakfast, dinner'],
      ['9', 'Wadi Shab', 'A walk up a green gorge, and a swim at the end of it.', 'Breakfast, dinner'],
      ['10', 'Back to Muscat', 'Two and a half hours beside the sea.', 'Breakfast, dinner'],
      ['11', 'Home', 'One change on the way.', 'Breakfast'],
    ],
  },
];

export const gbp = (n) => (n < 0 ? '−£' : '£') + Math.abs(n).toLocaleString('en-GB');
export const nights = (t) => t.stays.reduce((n, s) => n + s[1], 0);
// Dates are plain calendar days, so everything stays in UTC
export const plus = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
export const day = (iso, o = { weekday: 'short', day: 'numeric', month: 'long' }) => new Date(iso).toLocaleDateString('en-GB', { timeZone: 'UTC', ...o }).replace(',', '');
export const month = (iso) => day(iso, { month: 'long' });

// People share in twos, and nobody shares with a stranger: an odd number means one room of one's own.
export const ownRooms = (people) => Array.from({ length: people + 1 }, (_, i) => i).filter((i) => (people - i) % 2 === 0);

export function sums(trip, { people, own, from, date }) {
  own = ownRooms(people).includes(own) ? own : people % 2;
  const lines = [[`${people} × ${gbp(trip.price)}`, people * trip.price]];
  if (FROM[from]) lines.push([`From ${from}, ${gbp(FROM[from])} each`, people * FROM[from]]);
  if (own) lines.push([own === 1 ? 'A room of one’s own' : `${own} rooms of one’s own`, own * OWN_ROOM]);
  const total = lines.reduce((n, l) => n + l[1], 0), deposit = people * DEPOSIT;
  return { own, lines, total, deposit, balance: total - deposit, due: plus(date, -BALANCE_DAYS), back: plus(date, nights(trip)) };
}

// Places: which dates still have room for this many people
export const leftOn = (t, date) => t.left[t.dates.indexOf(date)] ?? 0;
export const fits = (t, people) => t.dates.filter((d) => leftOn(t, d) >= people);

// The catalogue. The price is for one person from the chosen airport, the dates are the ones with room.
export const FILTERS = {
  type: { walking: 'Walking', city: 'City', coast: 'Coast', desert: 'Desert' },
  month: { september: 'September', october: 'October', november: 'November' },
  length: { week: 'Up to a week', nine: '8 or 9 nights', more: '10 or more' },
  price: { low: 'Under £1,200', mid: '£1,200 to £1,600', high: 'Over £1,600' },
};
export const SORTS = { soonest: 'soonest first', cheapest: 'cheapest first', shortest: 'shortest first' };
export const each = (t, from) => t.price + FROM[from];
const OK = {
  type: (t, v) => t.types.includes(v),
  month: (t, v, w) => fits(t, w.people).some((d) => month(d).toLowerCase() === v),
  length: (t, v) => (nights(t) <= 7 ? 'week' : nights(t) <= 9 ? 'nine' : 'more') === v,
  price: (t, v, w) => (each(t, w.from) < 1200 ? 'low' : each(t, w.from) <= 1600 ? 'mid' : 'high') === v,
};
const BY = { soonest: (t, w) => Date.parse(fits(t, w.people)[0] ?? '2099-01-01'), cheapest: (t, w) => each(t, w.from), shortest: (t) => nights(t) };
export const find = (want) => TRIPS.filter((t) => Object.keys(OK).every((k) => !want[k] || OK[k](t, want[k], want)))
  .sort((a, b) => BY[want.sort](a, want) - BY[want.sort](b, want) || a.price - b.price);
