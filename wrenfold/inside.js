// The way from one watch to the next goes through the watch itself: it comes apart, the camera goes in between the parts as far as the running wheels, and around them the next watch closes.
// In there the old parts lift off the plate one after another and leave the picture, and the parts of the next watch come in: the same shapes, for it is one movement, in the metals of that watch.
// t: 0 the first watch whole, 0.5 inside, 1 the next one whole. No memory: the same t, the same picture
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const SWAP = [0.465, 0.535]; // between these both watches are drawn, one over the other: nothing is left but the bare plate
// open: how far it is apart. near: how far the camera is in. turn: half a turn to its back on the way in, the other half on the way out. out: how far the parts have left the plate. over: how much of the second watch is seen
export function way(t) { const s = 1 - Math.abs(2 * clamp(t) - 1); return { open: smooth(0.04, 0.72, s), near: smooth(0.18, 0.76, s), out: clamp((s - 0.6) / 0.33), turn: smooth(0.02, 0.92, s), over: smooth(...SWAP, t) }; }
// how the camera stands in the middle: turn, tilt, half the picture in mm, the point it looks at (see POSES in watch.js), its roll and how shallow the focus is
export const INSIDE = [Math.PI + 0.24, -0.4, 0, 0.3, -0.5, -5, 0.2, 0.22];
export const halfInside = (w, h) => 10.6 / Math.hypot(1, w / h); // the plate is 15 mm in radius: seen aslant, with this it reaches past the corners of every window
// where the parts go, in mm, seen from the dial. The bezel goes far and first, and the hands stay near the dial: closer together, the hands went through the ring of the bezel. The case comes towards the camera, which goes through its ring; the back and the strap leave to the sides
export const APART = { top: [0, 0, 64], second: [0, 0, 30], minute: [0, 0, 27], hour: [0, 0, 24], dial: [0, 0, 20], cannon: [0, 0, 9], minuteWheel: [0, 0, 9], hourWheel: [0, 0, 9], settingWheel: [0, 0, 9], barrel: [0, 0, -3], centre: [0, 0, -3], third: [0, 0, -3], fourth: [0, 0, -3], escape: [0, 0, -3], fork: [0, 0, -3], winding: [0, 0, -4], stem: [0, 0, -4], balance: [0, 0, -7], spring: [0, 0, -7], trainBridge: [0, 0, -8], barrelBridge: [0, 0, -8], forkBridge: [0, 0, -8], cock: [0, 0, -12], crown: [16, 0, -34], case: [0, 0, -66], back: [0, -110, -56], strapA: [0, 60, -30], strapB: [0, -60, -30] };
// the outer parts leave first and come back last
export const leaves = ([x, y, z], open) => { const a = 0.4 * (1 - Math.min(1, Math.hypot(x, y, z) / 50)); return smooth(a, a + 0.6, open); };

// off the plate: where each part goes from there, in mm, and when it starts, 0 to 0.5. First it lifts towards the camera, then it slides away. What lies on top goes first
export const OFF = { cock: [-36, -14, -9, 0], spring: [-38, -6, -6, 0.1], balance: [-38, -6, -6, 0.1], forkBridge: [-14, -36, -7, 0.14], trainBridge: [36, -20, -8, 0.2], barrelBridge: [16, 40, -8, 0.28], winding: [34, 30, -7, 0.3], stem: [40, 10, -4, 0.34], fork: [-12, -34, -4, 0.36], escape: [-20, -34, -4, 0.38], fourth: [4, -38, -4, 0.4], third: [26, -32, -4, 0.43], centre: [38, -8, -4, 0.46], barrel: [22, 38, -4, 0.5] };
export const leave = ([x, y, z, from], out) => { const k = clamp((out - from) / 0.5), go = k * k; return [x * go, y * go, z * smooth(0, 0.5, k)]; };
