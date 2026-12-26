// One step with the keys, in the metres of the plan. Straight on, else along the wall, else round whatever stands square in the way: an armchair does not stop you, a long sofa does
const { abs, hypot } = Math, GAP = 0.17, ROUND = 1.2; // how near you come to a thing, and how far aside its corner may be
export const inR = (x, z, [a, b, c, d], e = 0) => x > a - e && x < c + e && z > b - e && z < d + e;
// moves `at`; gives back the side it is going round by, to hand in again with the next step, or it would turn round halfway
export const stride = (ok, solids, at, dx, dz, side = 0) => {
  const { x, z } = at, far = hypot(dx, dz); if (ok(x + dx, z)) at.x += dx; if (ok(at.x, z + dz)) at.z += dz; if (hypot(at.x - x, at.z - z) > far * 0.35) return 0;
  const s = solids.find((r) => inR(x + dx, z + dz, r, GAP)); if (!s) return 0;
  const i = abs(dx) > abs(dz) ? 1 : 0, p = i ? z : x, low = p - s[i] + GAP, high = s[i + 2] + GAP - p; side ||= low < high ? -1 : 1; if ((side < 0 ? low : high) > ROUND) return 0;
  const q = p + side * far * 0.8; if (i ? ok(x, q) : ok(q, z)) { at.x = i ? x : q; at.z = i ? q : z; } return side;
};
