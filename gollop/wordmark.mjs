// The lettering is our own: fat monoline letters 100 high, and every O is a mouth. Used by the page (SVG) and by the cans (canvas).
export const LINE = 33;
export const LETTERS = { // width, stroked path
  G: [95, 'M66 20.5C61 17.8 55 16.5 49 16.5C29 16.5 16.5 31 16.5 50C16.5 69 29 83.5 49 83.5C65 83.5 77.5 76 77.5 60L57 60'],
  O: [98, 'M49 16.5C68 16.5 81.5 31 81.5 50C81.5 69 68 83.5 49 83.5C30 83.5 16.5 69 16.5 50C16.5 31 30 16.5 49 16.5Z'],
  L: [66, 'M16.5 16.5L16.5 83.5L50 83.5'],
  P: [87, 'M16.5 83.5L16.5 16.5L46 16.5C62 16.5 70 26 70 38.5C70 51 62 60 46 60L22 60'],
};
export const TONGUE = 'M31 62C36 53 43 52 49 56C55 52 62 53 67 62C62 72 36 72 31 62Z';
const GAP = 2;
export const lay = word => { let x = 0; const out = [...word].map(c => { const at = x; x += LETTERS[c][0] + GAP; return [c, at]; }); return { out, width: x - GAP }; };
export function svg(word, cls = '') {
  const { out, width } = lay(word);
  return `<svg class="mark ${cls}" viewBox="0 0 ${width} 100" aria-hidden="true">${out.map(([c, x]) => `<g transform="translate(${x} 0)">${c === 'O' ? `<ellipse class="hole" cx="49" cy="50" rx="20" ry="22"/><path class="tongue" d="${TONGUE}"/>` : ''}<path class="line" d="${LETTERS[c][1]}"/></g>`).join('')}</svg>`;
}
export function ink(g, word, x, y, h, { fill, hole, tongue, outline, by = 0 }) { // centred on x, y
  const { out, width } = lay(word), k = h / 100; g.save(); g.translate(x - width * k / 2, y - h / 2); g.scale(k, k); g.lineCap = g.lineJoin = 'round';
  const pass = f => out.forEach(([c, at]) => { g.save(); g.translate(at, 0); f(c, new Path2D(LETTERS[c][1])); g.restore(); });
  if (outline) pass((c, p) => { g.strokeStyle = g.fillStyle = outline; g.lineWidth = LINE + by * 2; g.stroke(p); if (c === 'O') g.fill(p); });
  pass((c, p) => { if (c === 'O' && hole) { g.fillStyle = hole; g.beginPath(); g.ellipse(49, 50, 20, 22, 0, 0, 7); g.fill(); g.fillStyle = tongue; g.fill(new Path2D(TONGUE)); } g.strokeStyle = fill; g.lineWidth = LINE; g.stroke(p); });
  g.restore();
}
