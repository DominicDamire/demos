// The measured drawings. One set of lines for every kind of piece, in centimetres, the floor at 0 and up is minus.
// A line is [path, 'cloth' | 'part' | '']: cloth is the body, filled when the drawing stands on a wall; part is everything else.
const R = (x, y, w, h, r = 0) => `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}z`;
const leg = (x, h, top = 7, foot = 5) => `M${x} ${-h}h${top}l${(foot - top) / 2} ${h}h${-foot}z`;
const range = (n) => [...Array(n).keys()];

const FRONT = {
  sofa(w, d, h, seats = 3) {
    const a = 17, in_ = w - 2 * a, s = in_ / seats, l = 14;
    return [[`M${a} ${-l - 14}V${-h + 8}q0 -8 8 -8H${w - a - 8}q8 0 8 8V${-l - 14}z`, 'cloth'], ...range(seats - 1).map((i) => [`M${a + s * (i + 1)} ${-h + 1}V-47`, '']),
      ...range(seats).map((i) => [R(a + s * i + .6, -48, s - 1.2, 17, 5), 'cloth']), [R(3, -31, w - 6, 17, 1), 'cloth'],
      [`M1 ${-l}V-50q-1 -13 8.500 -13t8.500 12V-31H1z`, 'cloth'], [`M${w - 1} ${-l}V-50q1 -13 -8.500 -13t-8.500 12V-31H${w - 1}z`, 'cloth'], [leg(6, l), 'part'], [leg(w - 13, l), 'part']];
  },
  wing: (w, d, h) => [[`M8 -34V${-h + 16}q0 -16 16 -16H${w - 24}q16 0 16 16V-34z`, 'cloth'], [`M19 -50V${-h + 22}q0 -9 9 -9H${w - 28}q9 0 9 9V-50`, ''], [`M4 -32V-56q0 -8 7.500 -8t7.500 8V-32z`, 'cloth'], [`M${w - 4} -32V-56q0 -8 -7.500 -8t-7.500 8V-32z`, 'cloth'],
    [R(19, -50, w - 38, 16, 5), 'cloth'], [R(4, -34, w - 8, 17, 1), 'cloth'], [leg(8, 17), 'part'], [leg(w - 15, 17), 'part']],
  table: (w, d, h) => [[R(0, -h, w, h > 60 ? 5 : 4, .6), 'part'], [`M${w * .08 + 2} ${-h + 5}h7l-4 ${h - 5}h-7z`, 'part'], [`M${w * .92 - 2} ${-h + 5}h-7l4 ${h - 5}h7z`, 'part'], [R(w * .08 + 4, -h * .36, w * .84 - 8, h > 60 ? 5 : 3.500), 'part'], [R(w * .08 + 8, -h + 5, w * .84 - 16, h > 60 ? 7 : 5), 'part']],
  // four square legs at the corners and a rail low down
  dining: (w, d, h) => [[R(0, -h, w, 5, .6), 'part'], [R(4, -h + 5, 9, h - 5), 'part'], [R(w - 13, -h + 5, 9, h - 5), 'part'], [R(13, -h + 5, w - 26, 9), 'part'], [R(13, -18, w - 26, 7), 'part']],
  bed: (w, d, h) => [[R(0, -h, w, 62, 2), 'part'], [R(w * .07, -h + 28, w * .40, 24, 8), 'linen'], [R(w * .53, -h + 28, w * .40, 24, 8), 'linen'],
    [`M2 -34V-50q1 -9 12 -9q${w * .3} -5 ${w * .5} 0t${w * .5 - 26} 0q10 1 10 10V-34z`, 'linen'], [`M${w * .25} -58q-5 12 2 24M${w * .6} -59q6 10 0 25M${w * .8} -59q-3 8 1 18`, ''], [R(0, -36, w, 18, 1), 'part'], [R(0, -40, 8, 40, 1), 'part'], [R(w - 8, -40, 8, 40, 1), 'part']],
  lamp: (w, d, h) => [[`M${w * .16} ${-h}H${w * .84}L${w} ${-h + 27}H0z`, 'linen'], [`M${w / 2 - 1.600} ${-h + 27}h3.200V-5h-3.200z`, 'part'], ...[.3, .42, .72].map((k) => [R(w / 2 - 3, -h * (1 - k), 6, 4, 2), 'part']), [R(w / 2 - 13, -5, 26, 5, 2), 'part']],
  wall: (w) => [[`M${w / 2 - 6} -11.5a6 6 0 1 0 12 0a6 6 0 1 0 -12 0`, 'part'], [R(w / 2 - 1.4, -13, 2.8, 5, .6), 'part'], [`M1 -1.2C1 -6 4 -8.6 ${w / 2} -8.6S${w - 1} -6 ${w - 1} -1.2z`, 'part'], [R(0, -1.2, w, 1.2, .6), 'part']],
  rug: (w, d) => [[R(6, -d, w - 12, d), 'cloth'], [range(Math.round(d / 7)).map((i) => `M6 ${-i * 7 - 3}L0 ${-i * 7 - 2}M${w - 6} ${-i * 7 - 3}L${w} ${-i * 7 - 4}`).join(''), ''], [range(5).map((i) => `M${w * (i + 1) / 6} ${-d}V0`).join(''), '']],
  plant: (w, d, h) => [[`M${w / 2} -38C${w / 2 - 3} -60 ${w / 2 + 3} -70 ${w / 2} ${-h + 40}`, ''], ...[[-26, 62, -60], [22, 58, 55], [-20, 40, -30], [18, 34, 28], [-4, 24, -6], [-30, 84, -80], [27, 80, 78], [2, 66, 10]].map(([x, y, r]) => [`M${w / 2 + x * .3} ${-h + y + 6}q${x * .2 - 9} -16 ${x * .7} -26q${9 + x * .1} 14 ${-x * .7} 26z`, 'leaf']),
    [`M${w / 2 - 21} -38h42l-6 35h-30z`, 'part'], [R(w / 2 - 23, -41, 46, 8, 1), 'part'], [R(w / 2 - 20, -4, 40, 4, 1), 'part']],
};
const sofaSide = (d, h) => [[`M${d - 30} -31L${d - 20} ${-h + 5}q1 -6 8 -5t7 8L${d - 3} -31z`, 'cloth'], [R(0, -48, d - 22, 17, 6), 'cloth'], [`M4 -14V-52q0 -11 12 -11H${d - 20}q4 0 4 5L${d - 3} -14z`, 'cloth'], [`M4 -30H${d - 8}`, ''], [leg(7, 14), 'part'], [leg(d - 14, 14), 'part']];
const SIDE = {
  sofa: (w, d, h) => sofaSide(d, h),
  wing: (w, d, h) => [[`M${d - 46} -62Q${d - 44} ${-h + 4} ${d - 14} ${-h}q8 0 7 10L${d - 8} -34H${d - 34}z`, 'cloth'], [R(0, -50, d - 26, 16, 6), 'cloth'], [`M4 -17V-55q0 -10 11 -10H${d - 28}q5 0 6 6L${d - 6} -17z`, 'cloth'], [leg(6, 17), 'part'], [leg(d - 14, 17), 'part']],
  table: (w, d, h) => [[R(0, -h, d, h > 60 ? 5 : 4, .6), 'part'], [`M${d * .16} ${-h + 5}h7l-5 ${h - 5}h-7z`, 'part'], [`M${d * .84} ${-h + 5}h-7l5 ${h - 5}h7z`, 'part'], [R(d * .13, -h * .36, d * .74, h > 60 ? 5 : 3.500), 'part']],
  dining: (w, d, h) => FRONT.dining(d, w, h),
  bed: (w, d, h) => [[R(d - 5, -h, 5, h, 1), 'part'], [R(d * .72, -64, d * .24, 13, 6), 'linen'], [`M4 -34V-48q2 -8 12 -8H${d * .8}q10 0 10 8V-34z`, 'linen'], [R(0, -36, d - 3, 18, 1), 'part'], [R(0, -40, 7, 40, 1), 'part']],
  lamp: (w, d, h) => FRONT.lamp(d, w, h), plant: (w, d, h) => FRONT.plant(d, w, h),
  wall: (w, d) => [[R(0, -17.5, 2.4, 12, .6), 'part'], [R(2.4, -12.3, d - 11.6, 1.6, .3), 'part'], [R(d - 9.4, -13, 2.8, 5, .6), 'part'], [`M${d - 10.2} -11.500a2.200 2.200 0 1 0 4.400 0a2.200 2.200 0 1 0 -4.400 0`, 'part'], [`M${d - 15} -1.200C${d - 15} -6 ${d - 12} -8.600 ${d - 8} -8.600S${d - 1} -6 ${d - 1} -1.200z`, 'part'], [R(d - 16, -1.2, 16, 1.2, .6), 'part']],
  rug: () => [],
};
const kindOf = (p) => ({ sofa: 'sofa', table: p.id === 'penn' ? 'dining' : 'table', bed: 'bed', lamp: p.id === 'lacey' ? 'wall' : 'lamp', rug: 'rug', plant: 'plant' }[p.kind] ?? (p.id === 'bledlow' ? 'wing' : 'sofa'));
const front = (p, [w, d, h]) => { const k = kindOf(p); return FRONT[k](w, d, h, p.kind === 'chair' ? 1 : w < 200 ? 2 : w > 300 ? 5 : w > 250 ? 4 : 3); };
const paths = (list) => list.map(([d, c]) => `<path class="${c}" d="${d}"/>`).join('');

/** The piece drawn at full size on the wall, or small for a list. */
export function sketch(p, fill, small) {
  const lacey = p.id === 'lacey', [w0, d0, h] = p.sizes[0][2], w = lacey ? d0 : w0, pad = small ? 6 : 0, span = small ? [w, h] : lacey ? [w * 2.700, h * 2.100] : [Math.max(w * 1.500, h * 2.100), Math.max(w, h * 1.400)];
  const [vw, vh] = small ? [w + 2 * pad, h + 2 * pad] : [span[0], span[0] / 1.500];
  return `<svg class="sketch" viewBox="${(w - vw) / 2} ${small ? -h - pad : lacey ? -vh * .70 : -vh * .925} ${vw} ${vh}" style="--fill:${fill}" aria-hidden="true">${paths(lacey ? SIDE.wall(w0, d0, h) : front(p, p.sizes[0][2]))}</svg>`;
}

const dim = (x1, y1, x2, y2, text) => { const up = x1 === x2, mx = (x1 + x2) / 2, my = (y1 + y2) / 2; return `<path class="dim" d="M${x1} ${y1}L${x2} ${y2}${up ? `M${x1 - 5} ${y1}h10M${x2 - 5} ${y2}h10` : `M${x1} ${y1 - 5}v10M${x2} ${y2 - 5}v10`}"/><text x="${mx + (up ? 9 : 0)}" y="${my + (up ? 5 : 20)}"${up ? '' : ' text-anchor="middle"'}>${text}</text>`; };
const view = (list, w, h, name, word) => {
  const W = 340, H = 250, k = Math.min((W - 84) / w, (H - 46) / h), x = (W - 46 - w * k) / 2, y = H - 36;
  return `<figure><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${word}: ${w} cm wide, ${h} cm high"><g transform="translate(${x} ${y}) scale(${k})">${paths(list)}</g><path class="floor" d="M0 ${y}H${W}"/>${dim(x, y + 11, x + w * k, y + 11, `${w} cm`)}${dim(x + w * k + 13, y, x + w * k + 13, y - h * k, `${h} cm`)}</svg><figcaption>${name}</figcaption></figure>`;
};
/** Front and side with their measurements. The rug from above, the corner sofa with its plan. */
export function measured(p, size) {
  const [w, d, h] = size[2];
  if (p.kind === 'rug') return view(front(p, size[2]), w, d, 'From above', 'The rug from above');
  const side = p.id === 'hambleden'
    ? view([[size[0] === 'right' ? `M0 ${-d}H${w}V0H${w - 96}V${96 - d}H0z` : `M0 ${-d}H${w}V${96 - d}H96V0H0z`, 'cloth'], [size[0] === 'right' ? `M0 ${22 - d}H${w - 22}V0` : `M${w} ${22 - d}H22V0`, '']], w, d, 'From above', 'The sofa from above')
    : view(SIDE[kindOf(p)](w, d, h), d, h, 'Side', 'The side');
  return view(front(p, size[2]), w, h, 'Front', 'The front') + side;
}

/** Your door, to scale, with the piece going through it end on. */
export function doorway(p, door, { need, how }) {
  const H = 198, W = 170, x = (W - door) / 2, t = Math.min(p.carry[1], 190), tone = how === 'no' ? 'bad' : 'good';
  return `<svg class="door" viewBox="-6 -214 ${W + 12} 236" role="img" aria-label="A door ${door} cm wide and a piece ${need} cm across"><path class="frame" d="M${x - 7} 0V${-H - 7}H${x + door + 7}V0H${x + door}V${-H}H${x}V0z"/><path class="gap" d="M${x} 0V${-H}H${x + door}V0z"/><rect class="load ${tone}" x="${x + (door - need) / 2}" y="${-t}" width="${need}" height="${t}" rx="5"/><path class="floor" d="M-6 0H${W + 6}"/><text x="${W / 2}" y="17" text-anchor="middle">${door} cm</text><text class="on" x="${W / 2}" y="${-t / 2 + 5}" text-anchor="middle">${need}</text></svg>`;
}
