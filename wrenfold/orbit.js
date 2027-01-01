// The four watches of space-line.js: no room, no stand. One flight round the watch, never cut; a world behind it; and every part can be taken out and turned.
// watch.js draws the watch and asks this file where the camera is, what stands behind and which light falls. It takes the place of the rooms (Walk in rooms.js) and answers to the same names.
// The Moon and Mars are worked out from NASA's maps, the other pictures are photographs by NASA: see README.md.
import * as THREE from './vendor/three.module.min.js';
import { TAU, TRAIN, clamp, mix, smooth } from './shapes.js';
import { letter } from './letters.js';
import { take, texture } from './stands.js';
const { PI, sin, cos, min, max, abs, floor, exp, hypot, sqrt } = Math;

// Which watch flies in front of which world: this table, in the order of LINE.watches in space-line.js, and nothing else.
// kind 0: a globe [middle x, y, radius]. kind 1: a picture that fills the window [middle x, y, how far drawn in]. In halves of the window's height; `up` is the same for an upright window.
// light: a photographed studio, much dimmed, and the sun as small hard lamps [where, how wide in degrees, how bright, its haze]. fire: the colour of the sun and of the wave when this watch comes. day: how much of this light is left where the parts float over the day side, 1 without it. wide: how far the ring with the glass reaches from the middle, in mm, where it is wider than the body. spread: in an upright window both halves of the name are as wide as the longer one, so that a short word is not hidden by the strap. pale: a white case takes less light on the way from its side to its dial, or its faces go white: how much is left of the sky, the lamp and the sun behind it
// land: the near ground of the picture and what stands on it are real shapes, see #ground
// globe: its picture as a whole globe, from which one comes down when this watch is chosen, see DOWN. from: where it hangs then [middle x, y, radius], fromUp: in an upright window
const JUPITER = false; // Jupiter low behind the horizon of Europa: the same picture with it is space-europa-jupiter
export const WORLDS = [
  { id: 'far-side', kind: 0, at: [-0.5, 0.1, 1.28], up: [-0.16, 0.12, 0.7], stars: 1, name: ['FAR', 'SIDE'], ink: 1.1, sun: [1, 0.95, 0.86], wave: [0.95, 0.9, 0.8], key: [-0.74, 0.42, 0.52],
    light: { turn: 0.75, room: [0.86, 0.87, 0.9], deep: 1, lift: 0.6, fill: [0.004, 0.0045, 0.006], ground: [0.09, 0.09, 0.1], wall: [[-0.9, 0.44], [1.2, 1.16, 1.08]], by: [0.12, 0.12, 0.13], suns: [[[0, 0.9, -0.42], 26, [0.42, 0.44, 0.48], 0.6], [[-0.74, 0.42, 0.52], 5, [88, 84, 76], 0.05]] } },
  { id: 'mars', kind: 1, at: [0, 0, 1.06], up: [0, 0, 1.04], stars: 0.9, name: ['RED', 'MILE'], ink: 1.3, sun: [1, 0.88, 0.74], wave: [1, 0.52, 0.28], key: [0.74, 0.42, 0.52],
    light: { turn: 0.75, room: [0.95, 0.86, 0.78], deep: 1, lift: 0.62, fill: [0.008, 0.005, 0.0035], ground: [0.2, 0.1, 0.06], wall: [[0.9, 0.3], [1.25, 0.98, 0.8]], by: [0.4, 0.17, 0.09], suns: [[[0, 0.9, -0.42], 26, [0.42, 0.42, 0.44], 0.6], [[0.74, 0.42, 0.52], 5, [84, 74, 60], 0.05]] } },
  { id: 'saturn', wide: 25, kind: 1, at: [0, 0, 1.06], up: [0, 0, 1.04], stars: 0.8, name: ['RING', 'ROAD'], ink: 2.1, sun: [1, 0.92, 0.76], wave: [1, 0.82, 0.5], key: [-0.62, 0.55, 0.56],
    light: { turn: 0.75, room: [0.96, 0.9, 0.8], deep: 1, lift: 0.64, fill: [0.007, 0.006, 0.004], ground: [0.17, 0.13, 0.08], wall: [[0.9, -0.1], [1.2, 1.05, 0.84]], by: [0.34, 0.25, 0.13], suns: [[[0, 0.9, -0.42], 26, [0.42, 0.43, 0.46], 0.6], [[-0.62, 0.55, 0.56], 5, [80, 72, 58], 0.05]] } },
  { id: JUPITER ? 'europa-jupiter' : 'europa', land: true, globe: 'europa-globe', from: [-0.74, 0.1, 0.7], fromUp: [0, 0.4, 0.42], kind: 1, at: [0, 0, 1.06], up: [0, 0, 1.04], stars: 0.8, name: ['THIN', 'ICE'], spread: true, ink: 1.9, sun: [0.94, 0.97, 1], pale: [0.8, 0.28, 0.005], wave: [0.55, 0.8, 1], key: [-0.7, 0.45, 0.56],
    light: { turn: 0.75, room: [0.8, 0.88, 0.98], deep: 1, lift: 0.62, fill: [0.004, 0.006, 0.009], ground: [0.13, 0.2, 0.27], wall: [[-0.9, 0.3], [1.02, 1.08, 1.16]], by: [0.2, 0.32, 0.44], suns: [[[0, 0.9, -0.42], 26, [0.42, 0.45, 0.5], 0.6], [[-0.7, 0.45, 0.56], 5, [76, 80, 84], 0.05]] } },
];
const file = f => new URL(`assets/${f}`, import.meta.url).href;

// ---------------------------------------------------------------- the parts one can take out
// name, a few true words, its groups in watch.js; where it stands when the watch is apart [right, up, along the axis] in mm; tag: it gets a name plate in the column; back: its better side is the one towards the wrist
// tag: the side its name plate stands on, how far its edge is from its middle, and how far its middle is from where it was drawn, in mm
export const PARTS = [
  { id: 'glass', name: 'Glass and bezel', short: 'Glass', words: 'Sapphire, the same mineral as the rubies inside, in a ring of its own.', of: ['top'], off: [0, 0, 64], tag: [1, 20] },
  { id: 'second', name: 'Seconds hand', words: 'It sits on the fourth wheel and goes round once a minute.', of: ['second'], off: [0, 0, 50] },
  { id: 'minute', name: 'Minute hand', words: 'Pressed on, once an hour round the dial.', of: ['minute'], off: [0, 0, 44], tag: [-1, 13] },
  { id: 'hour', name: 'Hour hand', words: 'Twelve times slower than the hand above it.', of: ['hour'], off: [0, 0, 38] },
  { id: 'dial', name: 'Dial', words: 'The sloping ring round it belongs to it, and the hour marks stand on that.', of: ['dial'], off: [0, 0, 25], tag: [1, 17] },
  { id: 'motion', name: 'Wheels under the dial', words: 'They slow the minute hand down twelve times for the hour hand.', of: ['cannon', 'minuteWheel', 'hourWheel', 'settingWheel'], off: [0, 0, 12] },
  { id: 'plate', name: 'Main plate', words: 'The floor of the watch, 30 mm across.', of: ['plate'], off: [0, 0, 0], tag: [-1, 15.5], back: 1 },
  { id: 'barrel', name: 'Barrel', words: 'The mainspring lies in it and runs the watch for 48 hours.', of: ['barrel'], off: [0, 0, -14], tag: [1, 11], back: 1 },
  { id: 'centre', name: 'Centre wheel', words: 'It goes round once an hour and carries the minute hand.', of: ['centre'], off: [0, 0, -14], back: 1 },
  { id: 'third', name: 'Third wheel', words: 'It passes the power on, faster and lighter.', of: ['third'], off: [0, 0, -14], back: 1 },
  { id: 'fourth', name: 'Fourth wheel', words: 'Once round a minute.', of: ['fourth'], off: [0, 0, -14], back: 1 },
  { id: 'escape', name: 'Escape wheel', words: 'Fifteen teeth, let through one at a time.', of: ['escape'], off: [0, 0, -14], back: 1 },
  { id: 'lever', name: 'Lever', words: 'It stops the escape wheel and lets it go, and each time it gives the balance a push.', of: ['fork'], off: [0, 0, -14], back: 1 },
  { id: 'winding', name: 'Winding work', words: 'From the crown to the mainspring.', of: ['winding', 'stem'], off: [0, 0, -20], back: 1 },
  { id: 'bridges', name: 'Bridges', words: 'They hold the wheels from above, in rubies.', of: ['trainBridge', 'barrelBridge', 'forkBridge'], off: [0, 0, -31], tag: [1, 15], back: 1 },
  { id: 'balance', name: 'Balance and hairspring', short: 'Balance', words: 'Five beats a second. This is what keeps the time.', of: ['balance', 'spring'], off: [0, 0, -29], tag: [-1, 6], back: 1 },
  { id: 'cock', name: 'Balance cock', words: 'One foot, one screw, and the upper bearing of the balance.', of: ['cock'], off: [0, 0, -39], back: 1 },
  { id: 'crown', name: 'Crown', words: 'Wound by hand, once a day is enough.', of: ['crown'], off: [14, 0, -58], tag: [1, 5, 22] },
  { id: 'case', name: 'Case', words: 'Everything above goes into it. The two hoods cover the ends of the strap.', of: ['case'], off: [0, 0, -58], tag: [-1, 21] },
  { id: 'back', name: 'Case back', words: 'Six screws hold it, and it closes the watch against water, to 50 metres.', of: ['back'], off: [0, 0, -80], tag: [1, 19], back: 1 },
  { id: 'strap', name: 'Strap', words: 'Two halves, each on a steel bar under the hood of the case.', of: ['strapA', 'strapB', 'tips'], off: [0, 0, 0], tag: [1, 0] },
];
const HOLD = new Map(PARTS.flatMap(p => p.of.map(n => [n, p])));

// ---------------------------------------------------------------- the flight
// d: 0 the opening, 1 along the side, 2 the dial and low over it, 3 to 4.5 all parts apart, 5 the balance, 6 the night, 7 choose yours, 8 the end.
// turn, tilt, roll: how the watch lies to the camera. half: how many mm fit between the middle and the nearer edge of the window. x y z: the point of the watch in the middle. blur: how shallow the focus is. sx sy: moved aside for the words.
// open: the parts stand apart; lid: the back and the strap are off. env, lamp, sun: the light of the world, of the pointer, of the bare sun behind the watch, and where that stands [ux, uy].
// px py pz: the world moves away and is drawn in; day: the clouds of the Earth come up from below, for the parts. name: how far the two halves of the name stand apart. sea: how far the stars have travelled
// A row says only what changes. In between, every line runs on smoothly and never past its two ends
const FLIGHT = [
  { d: 0, turn: -0.46, tilt: 0.1, half: 27.5, x: 0, y: 0, z: -13, roll: 0.05, blur: 0.015, sx: 0, sy: 0, open: 0, lid: 0, env: 1, lamp: 0.55, sun: 0, ux: -2.4, uy: 0.5, px: 0, py: 0, pz: 1, day: 0, name: 0, sea: 0, seaX: 0 },
  { d: 0.3, turn: -0.3, tilt: 0.08, half: 26.5, pz: 1.03, py: 0.02, name: 0.05, sea: 0.02 },
  { d: 1, turn: 0, tilt: -1.555, half: 21, x: 0, y: 0, z: -7, roll: -PI / 2, blur: 0.05, sy: 0.02, env: 0.42, lamp: 0.5, sun: 1, ux: -0.52, uy: 0.54, py: 2.9, pz: 1.2, name: 1, sea: 1.6 },
  { d: 1.35, tilt: -1.53, half: 19, sun: 1, ux: 0.5, uy: 0.565, sea: 1.72, env: 0.42, roll: -PI / 2 + 0.06 },
  { d: 2, turn: 0.1, tilt: -0.34, half: 13, x: -4, y: 0.6, z: 0, roll: -0.1, blur: 0.2, sy: 0, env: 1.02, lamp: 0.7, sun: 0, ux: 2.6, uy: 0.6, sea: 2.8 },
  { d: 2.2, tilt: -0.42, half: 12.4, y: 1, roll: -0.04, sea: 2.86 },
  { d: 2.7, turn: 0, tilt: -1.24, half: 6.2, x: 1.4, y: 9.4, z: 0.4, roll: 0.62, blur: 0.42, env: 0.42, lamp: 0.2, sea: 3.6 },
  { d: 2.85, tilt: -1.22, half: 6.4, x: 0, y: 9, roll: 0.5, blur: 0.4, open: 0, lid: 0, day: 0, sea: 3.66 },
  { d: 3.35, tilt: -1.0, half: 82, x: 0, y: 0, z: -6, roll: 0.42, blur: 0.012, open: 1, lid: 1, env: 1, lamp: 0.34, day: 1, sea: 4.4 }, // all of it, from the glass to the back
  { d: 3.45, half: 82, z: -6, roll: 0.38 },
  { d: 3.7, tilt: -1.0, half: 44, z: 40, roll: 0.3, blur: 0.02, day: 1 },
  { d: 4.3, tilt: -0.98, half: 44, z: -56, roll: -0.16, day: 1.1 },
  { d: 4.45, tilt: -0.94, half: 50, z: -50, roll: -0.2, open: 1, day: 1.12, sea: 4.5 },
  { d: 5, turn: PI + 0.26, tilt: -0.3, half: 7.6, x: -TRAIN.balance.at[0] + 0.8, y: TRAIN.balance.at[1] + 0.2, z: -5.6, roll: -0.5, blur: 0.2, open: 0, lid: 1, env: 1, lamp: 0.75, day: 2.4, sea: 5.6 },
  { d: 5.4, turn: PI + 0.36, tilt: -0.26, half: 7.1, roll: -0.42, lid: 1, env: 1, day: 2.4, sea: 5.7 },
  { d: 6, turn: TAU - 0.24, tilt: -0.12, half: 20, x: 0, y: 0.5, z: -1, roll: 0.04, blur: 0.05, lid: 0, env: 0.045, lamp: 1.5, sea: 6.6 },
  { d: 6.55, turn: TAU + 0.1, tilt: -0.1, half: 18.5, env: 0.045, lamp: 1.5, py: 2.9, sea: 6.66 },
  { d: 7, turn: TAU + 0.4, tilt: 0.06, half: 33, x: 0, y: 0, z: -13, roll: -0.04, blur: 0.012, sy: 0.24, env: 1, lamp: 0.55, px: 0.35, py: 0.08, pz: 0.92, sea: 7.6 },
  { d: 7.45, turn: TAU + 0.28, half: 33, sy: 0.24, px: 0.35, py: 0.08, pz: 0.94, sea: 7.63 },
  { d: 8, turn: TAU - 0.38, tilt: 0.12, half: 54, sy: 0.16, roll: 0.05, px: 0.5, py: -0.05, pz: 0.74, sea: 8 },
];
// what is different in an upright window: the column stands higher than wide, and the words lie below
const UP = { 0: { half: 30.5, sy: 0.17 }, 0.3: { half: 29.5, sy: 0.17 }, 1: { half: 25, sy: 0.12, ux: -0.27, uy: 0.455 }, 1.35: { half: 23.5, ux: 0.25, uy: 0.47 }, 2: { half: 14, x: 0, sy: 0.1 }, 2.2: { half: 13.4, x: 0 }, 2.7: { half: 8.4 }, 2.85: { half: 8.4 }, 3.35: { half: 46.5, z: -8, sy: 0.105 }, 3.45: { half: 46.5, z: -8 }, 3.7: { half: 31, z: 26, sy: 0.02 }, 4.3: { half: 31, z: -40 }, 4.45: { half: 36, z: -36 }, 5: { half: 9, sy: 0.1 }, 5.4: { half: 8.4 }, 6: { half: 24, sy: 0.12 }, 6.55: { half: 23 }, 7: { half: 31, sy: 0.27, px: 0.1 }, 7.45: { half: 31, sy: 0.27, px: 0.1 }, 8: { half: 44, sy: 0.2, px: 0.12 } };
const GAP = [30.5, 25]; // how far from the middle the two halves of the name begin, in mm: clear of the widest watch, 50 mm, which shows more of itself to the left
const NEAR = 0.58; // how much of the way to the camera a part comes that is taken out
const AGAIN = 8000; // ms, after which the picture of a world that did not come is asked for once more

// Lines through the rows that never swing past a value (Fritsch and Carlson)
function lines(rows) {
  const D = rows.map(r => r.d), n = D.length, out = {}, all = []; let last = {}; for (const r of rows) all.push(last = { ...last, ...r });
  for (const k of Object.keys(all[0])) {
    const Y = all.map(r => r[k]), s = [], m = []; for (let i = 0; i < n - 1; i++) s.push((Y[i + 1] - Y[i]) / (D[i + 1] - D[i])); m[0] = m[n - 1] = 0;
    for (let i = 1; i < n - 1; i++) { const h = D[i] - D[i - 1], g = D[i + 1] - D[i], a = 2 * g + h, b = g + 2 * h; m[i] = s[i - 1] * s[i] <= 0 ? 0 : (a + b) / (a / s[i - 1] + b / s[i]); }
    out[k] = [Y, m];
  }
  return d => { d = clamp(d, D[0], D[n - 1]); let i = 0; while (i < n - 2 && d > D[i + 1]) i++; const h = D[i + 1] - D[i], t = (d - D[i]) / h, t2 = t * t, t3 = t2 * t, r = {}; for (const k in out) { const [Y, m] = out[k]; r[k] = (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * Y[i + 1] + (t3 - t2) * h * m[i + 1]; } return r; };
}
const WIDE = lines(FLIGHT), TALL = lines(FLIGHT.map(r => ({ ...r, ...UP[r.d] })));
export const flight = (d, tall) => (tall ? TALL : WIDE)(d);

// ---------------------------------------------------------------- what is painted
const NOISE = `float h1(float n){ return fract(sin(n*127.1)*43758.5453); } float h2(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z); }
`;
// the world: a globe or a picture, and the Earth that comes up over it. These are photographs, so their colours go to the page as they are
const VIEW = `uniform sampler2D tA, tB; uniform vec4 uA, uB; uniform vec3 uFrame; uniform float uSoft;
// uA, uB: middle x, y, size, how bright. uFrame: the shape of the window, of picture A (0: a globe), of picture B
vec2 fill(vec2 p, vec4 k, float shape){ float s=max(1.,uFrame.x/shape)*k.z; return (p-k.xy)/vec2(shape*s,s)*.5+.5; }
vec3 world(vec2 p){ if(uA.w<=0.) return vec3(0.); if(uFrame.y<=0.){ vec2 q=(p-uA.xy)/uA.z; float l=length(q), e=2.2/(uSoft*uA.z); return (l<1.+e?textureLod(tA,q*.4985*vec2(1.,1.)+.5,0.).rgb*smoothstep(1.+e*.4,1.-e,l):vec3(0.))*uA.w; }
  vec2 u=fill(p,uA,uFrame.y), k=smoothstep(vec2(0.),vec2(.10),u)*smoothstep(vec2(1.),vec2(.90),u); return texture2D(tA,clamp(u,0.,1.)).rgb*mix(1.,k.x*k.y,min(1.,length(uA.xy)*1.2+max(0.,1.-uA.z)*4.))*uA.w; }
vec4 earth(vec2 p){ if(uB.w<=0.) return vec4(0.); vec2 u=fill(p,uB,uFrame.z); if(u.y>1.) return vec4(0.); u.y=abs(u.y); float on=smoothstep(1.,.84,u.y); return vec4(texture2D(tB,vec2(clamp(u.x,0.,1.),u.y)).rgb*uB.w*on,on); } // under its lower edge the clouds go on as in a mirror
`;
const SKY = VIEW + NOISE + `varying vec2 vU; uniform vec4 uSun; uniform vec3 uFire; uniform float uDip;
void main(){ vec2 p=(vU*2.-1.)*vec2(uFrame.x,1.); vec4 b=earth(p); vec3 c=world(p)*(1.-b.a)+b.rgb;
  // the bare sun: a small disc, too bright to have a colour
  float s=length(p-uSun.xy); c+=uSun.w*(1.-b.a)*(vec3(1.,.985,.95)*smoothstep(.022,.014,s)*1.4+uFire*.9*exp(-s*26.)); // its edge is soft, and it is a little yellow round it
  gl_FragColor=vec4(c*uDip+(h2(gl_FragCoord.xy)-.5)/190.,1.); }`;
// the near ground of a world one stands on, and the pieces on it: shapes from bake/europa.py, in metres, seen with the camera that made the picture; the light of the pieces is that part of the view (uRect) in which they stand. So at rest they lie exactly on it, and when the eye moves the near ones move more than the far ones. At FAR metres nothing moves any more: there the shapes end, and no edge is seen
// uView: how long the lens is and where the height of the eye lies, in halves of the picture's height; how high the eye is. uEye: how far it has moved, in metres
const FAR = 60, LAND_AT = `uniform vec4 uA; uniform vec3 uFrame, uView; uniform vec2 uEye; uniform vec4 uRect, uCam; varying vec2 vU, vP; void main(){ float k=1./position.y, s=max(1.,uFrame.x/uFrame.y)*uA.z; vec2 p=vec2(0.,uView.y)+uView.x*k*vec2(position.x,position.z-uView.z), q=p-uView.x*uEye*(k-1./${FAR}.);
#ifdef PIECES
vU=(k*vec2(position.x,position.z-uView.z)-uRect.xy)/uRect.zw; vec3 c=vec3(position.x,position.y+uCam.w,position.z-uCam.x); float w=c.y*uCam.z+c.z*uCam.y, z=.9999-.003*(1./max(w,.01)-1./${FAR}.); q+=vec2(0.,uView.y)+uView.x*vec2(c.x,c.z*uCam.z-c.y*uCam.y)/w-p; // uCam: as uGo in DOWN; at rest nothing is added
#else
float w=1.;
vU=vec2(p.x/uFrame.y,p.y)*.5+.5; float z=.99995;
#endif
vP=vec2(q.x/uFrame.y,q.y)*.5+.5; gl_Position=vec4((uA.xy+q*s)/vec2(uFrame.x,1.),z,1.)*w; }`;
const LAND = NOISE + `uniform float uThere; uniform sampler2D tMap; uniform vec4 uA; uniform float uDip; varying vec2 vU, vP; void main(){ if(h2(gl_FragCoord.xy+7.)>=uThere) discard; vec2 k=smoothstep(vec2(0.),vec2(.10),vP)*smoothstep(vec2(1.),vec2(.90),vP); gl_FragColor=vec4(texture2D(tMap,1.-abs(1.-abs(vU))).rgb*mix(1.,k.x*k.y,min(1.,length(uA.xy)*1.2+max(0.,1.-uA.z)*4.))*uA.w*uDip+(h2(gl_FragCoord.xy)-.5)/190.,1.); }`; // it grows dark towards its edges as the picture does, in `world`. Beyond the picture the ice goes on as in a mirror
// The way down: one camera over one ball, from far away to the height of the eye on the ice, so there is never a second picture that takes the place of the first. Its last view is the picture itself, dot for dot.
// On the ball lies first the photograph of the whole globe, and nearer by the ice of the picture, laid out flat: once much enlarged, then as large as it is. In each step the bright cracks come first
// uGo, uWas: now and a moment ago, for the streaks: how high, the sine and cosine of how far it looks down, how far it is behind its last place. uBody: how large the ball is, how much of the large ice and of the ice, how blue. uOff: moved aside, and the height of the edge. uFine: how many dots of the screen the picture is high
const BIG = 6, WIDE_BALL = 3500, DOWN = NOISE + `varying vec2 vU; uniform sampler2D tA, tGlobe; uniform vec4 uA, uGo, uWas, uBody; uniform vec3 uFrame, uView, uOff; uniform float uDip, uFine;
vec3 at(vec2 p, float more){ float lod=max(0.,log2(float(textureSize(tA,0).y)/uFine))+more; vec2 u=vec2(p.x/uFrame.y,p.y)*.5+.5; return textureLod(tA,abs(mod(u+1.,2.)-1.),lod).rgb; }
vec3 ice(vec2 g, float s, float high){ g/=s; g.y+=20.*uGo.y*uGo.y; float n=uView.x*uView.z/(uView.y+1.); g.y=min(n+abs(g.y-n),130.); float z=uView.z+dot(g,g)/${2 * WIDE_BALL}.; return at(vec2(uView.x*g.x,-uView.x*z)/g.y+vec2(0.,uView.y),max(0.,log2(high/(s*g.y)))); } // nearer than the lower edge of the picture, and beside it, the ice goes on as in a mirror
float first(float w, vec3 c){ return clamp(w*1.8-.8*(1.-min(1.,dot(c,vec3(.5,.9,.9)))),0.,1.); }
vec3 look(vec2 p, vec4 go){ vec2 q=p-uOff.xy; q.y-=uView.y; float R=uBody.x, H=go.x; vec3 d=normalize(vec3(q.x,uView.x*go.z-q.y*go.y,uView.x*go.y+q.y*go.z)); float b=d.z*(R+H), c=H*(2.*R+H), e=b*b-c;
  if(e<=0.||b>=0.) return uBody.z>0.?at(vec2(p.x,p.y-uOff.z+uView.y-uView.x*sqrt(2.*uView.z/${WIDE_BALL}.)),0.)*uBody.z:vec3(0.); // over the edge: the far blocks
  vec3 g=d*(c/(sqrt(e)-b)); vec3 n=vec3(g.xy,g.z+R+H)/R, col=vec3(0.); g.y-=go.w;
  if(uBody.y<1.){ vec2 m=vec2(n.x+n.y,n.y-n.x)*.7071; m.y=m.y*.92+n.z*.39; col=textureLod(tGlobe,vec2(m.x,m.y)*.496+.5,0.).rgb; float l=dot(col,vec3(.3,.5,.2)); col=mix(col*vec3(.72,.84,.95),vec3(.20,.46,.72)*(l*1.1+.03),uBody.w)*smoothstep(0.,.16,-dot(d,n)); }
  if(uBody.y>0.&&uBody.z<1.){ vec3 i=ice(g.xy,${BIG}.,H); col=mix(col,i,first(uBody.y,i)); } if(uBody.z>0.){ vec3 i=ice(g.xy,1.,H); col=mix(col,i,first(uBody.z,i)); } return col; }
void main(){ vec2 p=((vU*2.-1.)*vec2(uFrame.x,1.)-uA.xy)/(max(1.,uFrame.x/uFrame.y)*uA.z), u=vec2(p.x/uFrame.y,p.y)*.5+.5, k=smoothstep(vec2(0.),vec2(.10),u)*smoothstep(vec2(1.),vec2(.90),u); vec3 c=vec3(0.); float j=h2(gl_FragCoord.xy);
  for(int i=0;i<TAPS;i++) c+=look(p,mix(uGo,uWas,(float(i)+j)/float(TAPS))); gl_FragColor=vec4(c/float(TAPS)*mix(1.,k.x*k.y,min(1.,length(uA.xy)*1.2+max(0.,1.-uA.z)*4.))*uDip+(j-.5)/190.,1.); }`;
const LANDING = 2.1; // seconds
// where that camera is, t from 0 to 1. f: how long the lens is, r: how large the globe is at first, in halves of the picture's height
export function landing(t, f, eye, r) { const u = clamp((t - 0.3) / 0.7, 0, 1), k = u ** 3 * (u * (u * 6 - 15) + 10), R0 = 400, far = R0 * (1 / sin(Math.atan(r / f)) - 1), R = R0 * (WIDE_BALL / R0) ** k, H = eye * (far / eye) ** (1 - k) * (1 - 0.3 * t * (1 - k)), down = -PI / 2 * (1 - smooth(0.55, 0.96, t)), T = (H - eye) * max(0, 1 / Math.tan(0.3 - down)); return { R, H, down, T, k }; }
// stars: points, and lines while the camera moves
const STAR = VIEW + `attribute vec4 star; attribute vec3 tone; varying vec2 vQ; varying vec3 vC; varying float vL; uniform vec2 uSea, uRush; uniform float uMany, uDip; uniform vec3 uBall[2];
float over(vec2 p, vec3 b){ return b.z>0.?smoothstep(max(b.z*.985,b.z-.03),b.z,length(p-b.xy)):1.; } // no star shines through the night side of a world
void main(){ vec2 B=vec2(max(uFrame.x,.6)*1.08,1.08); vec2 p=mod(star.xy*B+uSea*star.z*.42+B,2.*B)-B, v=uRush*star.z; float len=length(v), r=star.w*(1.+min(len*2.,.5)); vec2 a=len>1e-5?v/len:vec2(1.,0.), n=vec2(-a.y,a.x);
  vec4 b=earth(p); vec3 w=world(p); float on=step(fract(star.x*91.7+star.y*37.3),uMany)*(1.-b.a)*(1.-smoothstep(.02,.10,max(w.r,max(w.g,w.b))))*over(p,uBall[0])*over(p,uBall[1]);
  vec2 q=position.xy*(vec2(len*.5,0.)+r*2.4); vQ=q/r; vL=len*.5/r; vC=tone*on*uDip/(1.+vL*.55); p+=a*q.x+n*q.y; gl_Position=on>0.?vec4(p/vec2(uFrame.x,1.),.99999,1.):vec4(2.,2.,2.,1.); }`;
const SPARK = `varying vec2 vQ; varying vec3 vC; varying float vL; void main(){ vec2 q=vec2(max(abs(vQ.x)-vL,0.),vQ.y); float d=dot(q,q); gl_FragColor=vec4(vC*(exp(-d*1.6)+.10*exp(-d*.35)),1.); }`;
// the pieces that float before a world: one ball for all of them, and each is broken into its own shape here: flat faces with worn edges, roughness on them. The faces are found again for every dot, so an edge is as sharp as the screen
// uKind: 0 grey broken ground, 1 red-brown stone under dust, 2 dirty ice, 3 clear ice
const BODY = `uniform float uKind; uniform sampler2D tCuts; vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
vec3 wide(float s){ vec3 h=h33(vec3(s,s*1.7+3.,9.)); return uKind>2.5?vec3(1.,.36+.26*h.x,.24+.20*h.y):vec3(1.,.74+.2*h.x,.62+.24*h.y); }
float body(vec3 d, float s, out vec3 n, out float edge){ float r=1.12, r2=1.12; vec3 a=d, b=d; for(int i=0;i<CUTS;i++){ vec4 h=texelFetch(tCuts,ivec2(i,int(s)-1),0); vec3 c=h.xyz; float k=dot(d,c), q=k>.05?h.w/k:9.; if(q<r){ r2=r; b=a; r=q; a=c; } else if(q<r2){ r2=q; b=c; } }
  edge=1.-smoothstep(0.,uKind>2.5?.025:.09,r2-r); n=normalize(a+b*edge*.5); float w=uKind>2.5?.45:1.; return r*(1.+w*(.20*(n3(d*2.1+s*3.)-.5)+.11*(n3(d*5.2+s*7.)-.5)))-edge*.02; }
`;
const STONE_AT = NOISE + BODY + `varying vec3 vP, vD; varying vec2 vQ; varying float vS; varying mat3 vM; void main(){ float s=float(gl_InstanceID)+uKind*MOST+1., e; vec3 n, w=wide(s); vD=normalize(position); vS=s; vec3 q=vD*body(vD,s,n,e)*w; mat3 m=mat3(instanceMatrix); vM=mat3(normalize(m[0])/w.x,normalize(m[1])/w.y,normalize(m[2])/w.z);
  vec4 p=instanceMatrix*vec4(q,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; vQ=gl_Position.xy/gl_Position.w; }`;
const STONE = VIEW + NOISE + BODY + `varying vec3 vP, vD; varying vec2 vQ; varying float vS; varying mat3 vM; uniform vec3 uKey, uFire, uLampAt, uAir; uniform float uLamp, uEnv;
vec3 slope(vec3 o){ const float e=.16; return vec3(n3(o+vec3(e,0,0)),n3(o+vec3(0,e,0)),n3(o+vec3(0,0,e)))-n3(o); }
void main(){ vec3 d=normalize(vD), n; float e, r=body(d,vS,n,e); vec3 q=d*r, o=q+vS*2.7; float px=length(fwidth(q)); bool clear=uKind>2.5; vec3 n0=n;
  vec3 g=slope(o*4.2)*1.5+slope(o*11.)*1.3*(1.-smoothstep(.03,.09,px))+slope(o*29.)*1.1*(1.-smoothstep(.012,.035,px)); if(uKind>1.5) g*=clear?.42:.8; n=normalize(vM*normalize(n-g)); if(!gl_FrontFacing) n=-n;
  float a=n3(o*2.6)*.6+n3(o*8.)*.4, f=mix(.5,n3(o*21.),1.-smoothstep(.012,.04,px)), low=n3(q*4.2+vS*2.7); vec3 c, v=normalize(cameraPosition-vP), h=normalize(uKey+v); float sun=dot(n,uKey), shine=0.;
  if(uKind<.5){ c=mix(vec3(.052,.050,.048),vec3(.125,.120,.112),a); c=mix(c,vec3(.27,.262,.245),smoothstep(.52,.86,n3(o*5.1)*.7+f*.3)*.55); c*=.72+.56*f; } // light pieces in a dark ground, as the stones of the highlands are
  else if(uKind<1.5){ float dust=smoothstep(.25,.75,a+.28*n.y+.18*(.5-e)); c=mix(vec3(.050,.039,.033),vec3(.190,.104,.062),dust); c*=.7+.6*f; }
  else if(!clear){ float dirt=smoothstep(.45,.75,a); c=mix(vec3(.60,.565,.50),vec3(.21,.155,.10),dirt*.85); c*=.86+.28*f; shine=pow(max(dot(n,h),0.),40.)*.25; }
  else { c=vec3(.42,.56,.66)*(.18+.82*smoothstep(.42,.78,n3(o*vec3(1.4,5.,5.))*.65+f*.35)); shine=pow(max(dot(n,h),0.),160.)*5.; }
  c*=mix(.55,1.,smoothstep(.2,.55,low)); float soft=uKind>1.5?.16:0., day=max((sun+soft)/(1.+soft),0.); vec3 l=uFire*4.2*day*uEnv+uAir*(.35+.65*max(dot(n,vec3(-uKey.x*.5,-.62,-.6)),0.)); vec3 t=uLampAt-vP; float k=dot(t,t); l+=vec3(1.,.97,.9)*uLamp*max(dot(n,t),0.)/(k*sqrt(k));
  c=c*l+uFire*shine*uEnv*step(0.,sun);
  if(clear){ // what stands behind it is seen through it, bent. The view runs on to the facet on the far side, found from the same cuts: how thick the ice is there, and whether that facet lets the sun in
    vec3 k0=normalize(vM*normalize(n0)), in3=refract(-v,k0,.763); vec3 to=normalize(in3*vM), far=-to; float go=9.; for(int i=0;i<CUTS;i++){ vec4 h2=texelFetch(tCuts,ivec2(i,int(vS)-1),0); float a2=dot(to,h2.xyz), g2=(h2.w-dot(q,h2.xyz))/a2; if(a2>.02&&g2<go){ go=max(g2,0.); far=h2.xyz; } } go=min(go,2.2);
    vec3 m=normalize(vM*normalize(far-slope((q+to*go)*3.+vS)*.35)); float in0=max(dot(m,uKey),0.), rim=pow(1.-abs(dot(n,v)),3.), deep=exp(-go*.7);
    vec3 at=o+to*go*.45; float white=smoothstep(.50,.78,n3(at*vec3(1.6,5.,5.))*.7+n3(at*13.)*.3), crack=smoothstep(.05,0.,abs(n3(at*2.3+3.)-.5))*.6+smoothstep(.03,0.,abs(n3(o*4.7)-.47))*.3; // old air in it, and cracks half way down
    vec2 p=vQ*vec2(uFrame.x,1.); vec3 back=pow(world(p-n.xy*.10-m.xy*.09),vec3(2.2))*1.9, blue=mix(vec3(.16,.40,.56),vec3(.62,.84,.94),deep);
    vec3 sunny=uFire*uEnv*(.62*in0+.26*day+.27); // the sun comes in through the far side, through this one, and a little of it runs about inside
    vec3 within=back*blue*(1.-rim)+blue*sunny*(.34+.85*white+.9*crack)+uFire*uEnv*pow(max(dot(refract(-uKey,m,.763),v),0.),24.)*.9*(1.-white)+vec3(.55,.76,.9)*rim*(.16+.9*max(0.,dot(uKey,vec3(n.xy,0.))))*uEnv; c=c*.34+within+vec3(.6,.8,.92)*e*(.10+.30*day+.22*in0)*uEnv; }
  gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
// the nearest pieces are far out of focus: only a soft lump with a light and a dark side is left of them, so a flat square is enough
const BLUR_AT = 'varying vec2 vU; varying float vS; void main(){ vU=position.xy; vS=float(gl_InstanceID); gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }';
const BLUR = `varying vec2 vU; varying float vS; uniform vec3 uKey, uFire, uAir, uTone; uniform float uEnv, uKind, uTurn; void main(){ vec2 p=vU; float t=atan(p.y,p.x)+uTurn*(1.+vS*.3)+vS*2.+uKind, r=length(p), R=.56+.05*sin(t*2.+1.)+.035*sin(t*3.+vS)+.02*sin(t*5.+2.), w=.23; if(uKind>2.5) R*=mix(1.,.52,pow(abs(sin(t)),1.4));
  float on=smoothstep(R+w,R-w,r); if(on<.004) discard; vec2 q=p/(R+w*.6); vec3 n=vec3(q,sqrt(max(0.,1.-dot(q,q)))); float day=smoothstep(-.35,1.,dot(n,uKey)); vec3 c=uTone*(uFire*4.2*day*uEnv+uAir*.6); if(uKind>2.5){ c*=.34+.5*pow(1.-n.z,1.5); on*=.74; } gl_FragColor=vec4(c,on); // ice lets the dark behind it through, most in the middle
#include <tonemapping_fragment>
#include <colorspace_fragment>
  gl_FragColor.a*=.96; }`;
// over the finished picture: the glare of the sun, as far as nothing stands before it; the wave, with the old picture still outside it; the corners a little darker
const GLARE = `varying vec2 vU; varying float vSee; uniform sampler2D tD; uniform vec2 uPart; uniform vec4 uSun; uniform vec3 uFrame;
void main(){ vU=uv; float n=0.; if(uSun.w>0.) for(int i=0;i<24;i++){ float a=float(i)*2.39996, r=sqrt((float(i)+.5)/24.)*.02; vec2 p=(uSun.xy+vec2(cos(a),sin(a))*r)/vec2(uFrame.x,1.)*.5+.5; if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.) n+=step(.999999,texture2D(tD,p*uPart).x); } vSee=n/24.; gl_Position=vec4(position.xy,0.,1.); }`;
const FINISH = NOISE + `varying vec2 vU; varying float vSee; uniform sampler2D tOld; uniform vec4 uSun, uWave; uniform vec3 uFire, uTint, uFrame;
void main(){ vec2 p=(vU*2.-1.)*vec2(uFrame.x,1.), s=p-uSun.xy; float k=uSun.w*vSee, l=length(s), a=atan(s.y,s.x); vec3 add=vec3(0.); float hide=0.;
  if(k>0.){ float rays=pow(abs(sin(a*3.+.4)),60.)*.5+pow(abs(sin(a*3.+1.7)),160.)*.35; add+=k*uFire*(.55*exp(-l*7.)+.16*exp(-l*2.2)+rays*.30*exp(-l*5.)); add+=k*mix(uFire,vec3(1.),.55)*(.95*exp(-abs(s.y)*230.)+.22*exp(-abs(s.y)*46.))*exp(-abs(s.x)*1.05); // one line of light
    for(int i=0;i<3;i++){ float f=float(i); vec2 g=p+uSun.xy*(.35+.4*f); add+=k*uFire.bgr*.022*smoothstep(.05+.03*f,.03+.025*f,length(g)); } }
  // uWave: middle x, y, how far it has come, how strong
  if(uWave.w>0.){ vec2 q=p-uWave.xy; float r=length(q), e=r-uWave.z*(1.+.012*sin(atan(q.y,q.x)*7.)); hide=smoothstep(-.012,.012,e); vec2 push=q/max(r,1e-3)*.075*exp(-abs(e)*11.); vec2 u=(p-push)/vec2(uFrame.x,1.)*.5+.5; vec3 old=texture2D(tOld,u).rgb;
    float rim=exp(-abs(e)*70.)+.42*exp(-abs(e)*13.)+.16*exp(-max(-e,0.)*3.4)*step(e,0.); gl_FragColor=vec4(add*(1.-hide)+old*hide+uTint*rim*uWave.w,hide); return; }
  gl_FragColor=vec4(add,0.); }`;
const GHOST = `varying vec3 vN, vV; void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
p=modelViewMatrix*p; vN=normalMatrix*n; vV=-p.xyz; gl_Position=projectionMatrix*p; }`;
const FLAT = 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,1.,1.); }';

// The pieces before each world, placed by hand so that none ever stands over the dial, the big letters or the words: [across, up, in halves of the window; how deep, in mm, minus is behind the watch; how large, in halves of the window's height].
// pass: it goes slowly up and down behind the watch. band: [height in the middle, how much it falls to the right], and all of them float along that line, as in the plane of the ring. near: before the watch and out of focus, at the edges. up: the same for an upright window
const DRIFT = [
  { tone: [0.066, 0.063, 0.059], wide: [[-0.86, -0.36, 10, 0.074], [-0.44, 0.60, -70, 0.046], [-0.60, 0.42, -110, 0.020], [0.60, -0.42, -40, 0.060], [0.82, -0.60, -100, 0.026], [0.50, 0.44, -110, 0.030], [0.92, 0.42, -130, 0.016], [0.40, -0.80, -60, 0.034], [-0.42, -0.30, -120, 0.018], [0.70, -0.24, -140, 0.013], [-0.10, 0.90, -120, 0.020]], pass: [[0.13, 0.76, -46, 0.050], [-0.16, -0.78, -80, 0.030]], near: [[1.02, -0.34, 90, 0.17], [-0.50, 1.02, 80, 0.13]],
    up: [[-0.84, 0.56, -60, 0.034], [0.88, 0.54, -40, 0.046], [0.90, -0.04, -90, 0.022], [-0.93, -0.02, -70, 0.026], [0.60, 0.60, -120, 0.012]], upNear: [[-1.06, 0.30, 80, 0.075]] },
  { tone: [0.12, 0.066, 0.040], wide: [[-0.80, -0.34, 6, 0.070], [-0.56, 0.52, -60, 0.050], [-0.80, 0.68, -120, 0.022], [0.52, -0.34, -30, 0.052], [0.78, -0.56, -90, 0.032], [0.44, 0.46, -100, 0.024], [-0.42, -0.42, -110, 0.024], [-0.93, 0.40, -140, 0.014], [0.34, -0.80, -120, 0.020], [-0.36, 0.78, -140, 0.013]], pass: [[-0.15, 0.78, -50, 0.046], [0.17, -0.76, -84, 0.028]], near: [[-1.02, -0.20, 90, 0.15], [0.42, -1.03, 84, 0.15]],
    up: [[0.86, 0.55, -50, 0.040], [-0.88, 0.53, -60, 0.034], [-0.92, -0.04, -60, 0.030], [0.92, -0.05, -90, 0.020], [-0.58, 0.60, -120, 0.012]], upNear: [[1.06, 0.24, 80, 0.075]] },
  { tone: [0.24, 0.21, 0.175], band: [-0.73, -0.62], wide: [[0, 0, -20, 0.056], [0.12, -0.05, -90, 0.020], [0.19, 0.04, -60, 0.030], [0.27, 0.02, -120, 0.014], [0.33, -0.03, -34, 0.042], [0.41, 0.05, -110, 0.016], [0.46, -0.04, -80, 0.024], [0.53, 0.01, -130, 0.012], [0.58, 0.04, -40, 0.036], [0.64, -0.05, -100, 0.017], [0.70, 0, -70, 0.026], [0.77, 0.04, -120, 0.013], [0.83, -0.03, -50, 0.034], [0.90, 0.02, -90, 0.019], [0.95, 0.05, -110, 0.014], [0.07, 0.05, -130, 0.012]], pass: [], near: [[-1.03, -0.30, 90, 0.14]],
    upBand: [0.42, -0.09], up: [[0, 0, -30, 0.040], [0.16, 0.02, -80, 0.018], [0.30, -0.02, -50, 0.028], [0.46, 0.02, -100, 0.014], [0.58, -0.01, -40, 0.034], [0.72, 0.02, -90, 0.016], [0.86, -0.02, -60, 0.024]], upNear: [[1.07, 0.52, 80, 0.07]] },
  { tone: [0, 0, 0], wide: [], pass: [], near: [], up: [], upNear: [] }, // here one stands on the ground: its pieces lie there, see #ground
];
const MOST = max(...DRIFT.map(k => k.wide.length + k.pass.length));
// where the globes stand in the pictures (bake/worlds.py), in halves of the picture's height: [across, up, how large], wide and upright. Europa: its horizon is the edge of a very large one, and then comes Jupiter
const VIEWS = [[2952 / 900, 1 - 630 / 900, 2.5], [1500 / 1200, 1 - 943 / 1200, 2.5]]; // uView, as VIEW in bake/europa.py
const HORIZON = VIEWS.map(([f, y, h], i) => { const dip = sqrt(2 * h / 3500), R = f / dip; return [[0, y - f * dip - R + 0.006, R], ...JUPITER ? [[[0.689, 0.289, 0.622], [0.217, 0.242, 0.358]][i]] : []]; });
const BALLS = [null, null, [[[0.925, -0.528, 0.82]], [[0.288, 0.5, 0.41]]], HORIZON];
const CUTS = 14;
function cuts() { // where each piece is broken: the planes, spread round it but never evenly, and how near the middle each one passes
  const n = DRIFT.length * MOST, a = new Float32Array(n * CUTS * 4); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let j = 0; j < n; j++) { const long = j >= 3 * MOST, turn = rnd() * 9; for (let i = 0; i < CUTS; i++) { const y = long && i > 5 ? (i % 2 ? 1 : -1) * mix(0.35, 0.98, rnd()) : long ? (rnd() - 0.5) * 0.16 : 1 - 2 * (i + rnd()) / CUTS, r = sqrt(1 - y * y), w = turn + i * (long && i < 6 ? 1.05 : 2.4) + rnd() * 0.9;
    a.set([y, r * cos(w), r * sin(w), long ? (i < 6 ? mix(0.42, 0.88, rnd()) : mix(0.5, 0.9, rnd())) : mix(0.56, 0.92, rnd())], (j * CUTS + i) * 4); } } // ice splits along its length
  const t = new THREE.DataTexture(a, CUTS, n, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}
function ball(fine) { // one point for each place
  const g = new THREE.IcosahedronGeometry(1, fine), p = g.attributes.position, key = new Map(), pos = [], index = []; for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)], k = q.reduce((s, a) => s * 4001 + Math.round(a * 1600) + 2000, 0); if (!key.has(k)) { key.set(k, pos.length / 3); pos.push(...q); } index.push(key.get(k)); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setIndex(index); g.dispose(); return out;
}

const A = new THREE.Matrix4(), B = new THREE.Matrix4(), C = new THREE.Matrix4(), V = new THREE.Vector3(), X = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), E = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1), NONE = new THREE.Quaternion();
const upright = (w, h) => w / h <= 1.1;

export class Orbit {
  root = new THREE.Group(); lamp = 1; loaded = 0; alive = true; charge = new Float32Array(14).fill(1);
  #r; #told; #heat; #pictures = []; #again = []; #wait = new Map(); #u; #sky; #stars; #stones; #letters = []; #veil; #finish; #bulb; #back; #ghosts = []; #ghost; #lit = null; #kit; #dead = false; #phone; #land = null; #laid = null; #down = null; #way = null; #settled = 1;
  #shot = null; #size = [1, 1]; #tall = false; #model = 0; #sea = null; #rush = [0, 0]; #wave = null; #old = null; #kick = 0; #rate = 1; slow = false; #hand = [-0.35, -0.4]; #charged = false; #night = 0;
  out = null; #ray = new THREE.Raycaster(); #cam = null; #W = null;

  constructor(renderer, { told, heat }) {
    this.#r = renderer; this.#told = told; this.#heat = heat; const phone = this.#phone = matchMedia('(pointer: coarse)').matches || min(innerWidth, innerHeight) < 500, none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
    const u = this.#u = { tA: { value: none }, tB: { value: none }, tD: { value: null }, tOld: { value: none }, uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() }, uFrame: { value: new THREE.Vector3(1, 0, 1) }, uSoft: { value: 900 }, uSun: { value: new THREE.Vector4(9, 9, 0, 0) }, uFire: { value: new THREE.Vector3(1, 1, 1) }, uTint: { value: new THREE.Vector3() }, uSea: { value: new THREE.Vector2() }, uRush: { value: new THREE.Vector2() }, uMany: { value: 1 }, uDip: { value: 1 }, uKey: { value: new THREE.Vector3(0, 1, 0) }, uLampAt: { value: new THREE.Vector3() }, uLamp: { value: 0 }, uEnv: { value: 1 }, uAir: { value: new THREE.Vector3() }, uBall: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uKind: { value: 0 }, tCuts: { value: null }, uView: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector4() }, uThere: { value: 1 }, uTurn: { value: 0 }, uTone: { value: new THREE.Vector3() }, uWave: { value: new THREE.Vector4() }, uPart: { value: new THREE.Vector2(1, 1) } };
    const paint = (vertexShader, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, toneMapped: false, depthWrite: false, ...o });
    const whole = m => { const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; return o; };
    this.#sky = whole(paint(FLAT, SKY)); this.#sky.renderOrder = 50; this.root.add(this.#sky); // last, and only where nothing stands before it
    // the stars: few bright ones, many faint ones, as in the sky; a little blue, a little yellow
    { const n = phone ? 520 : 1100, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), c = new Float32Array(n * 3), rnd = (i, k) => { const s = sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - floor(s); }; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      for (let i = 0; i < n; i++) { const m = rnd(i, 1) ** 5, warm = rnd(i, 2) - 0.45, l = 0.16 + 0.95 * m; a.set([rnd(i, 3) * 2 - 1, rnd(i, 4) * 2 - 1, 0.25 + 0.75 * rnd(i, 5) ** 2, (phone ? 0.0013 : 0.00105) * (1 + 1.3 * m)], i * 4); c.set([l * (1 + 0.25 * warm), l * (0.97 - 0.06 * abs(warm)), l * (1 - 0.42 * warm)], i * 3); }
      g.setAttribute('star', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('tone', new THREE.InstancedBufferAttribute(c, 3)); g.instanceCount = n; const o = this.#stars = new THREE.Mesh(g, paint(STAR, SPARK, { transparent: true, blending: THREE.AdditiveBlending })); o.frustumCulled = false; o.renderOrder = -5; this.root.add(o); }
    // the pieces before the world, sharp ones and out of focus ones
    { u.tCuts.value = cuts(); const own = { toneMapped: true, uniforms: u, defines: { CUTS, MOST: MOST.toFixed(1) } }, a = new THREE.InstancedMesh(ball(phone ? 11 : 15), new THREE.ShaderMaterial({ ...own, vertexShader: STONE_AT, fragmentShader: STONE }), MOST), b = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...own, vertexShader: BLUR_AT, fragmentShader: BLUR, transparent: true, depthWrite: false }), 2); b.renderOrder = 60; this.#stones = [a, b]; for (const o of this.#stones) { o.frustumCulled = false; this.root.add(o); } }
    // a part that is taken out stands before a dark veil
    this.#veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x030405, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); this.#veil.visible = false; this.root.add(this.#veil);
    this.#bulb = new THREE.PointLight(0xfff4e4, 0, 0, 2); this.#back = new THREE.DirectionalLight(0xffffff, 0); this.root.add(this.#bulb, this.#back, this.#back.target); for (const l of [this.#bulb, this.#back]) l.layers.enable(1); // layer 1 is what watch.js draws ahead of time: without these lights in it every metal was made twice, once for nothing
    this.#ghost = new THREE.ShaderMaterial({ uniforms: { uOn: { value: 0 } }, vertexShader: GHOST, fragmentShader: 'varying vec3 vN, vV; uniform float uOn; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(vec3(1.,.84,.56)*uOn*(.13+.62*f*f*f),1.); }', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -2, side: THREE.DoubleSide });
    this.#finish = whole(new THREE.ShaderMaterial({ uniforms: u, vertexShader: GLARE, fragmentShader: FINISH, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.#kit = { steel: new THREE.MeshStandardMaterial({ color: 0xd8d4ca, metalness: 0.9, roughness: 0.42 }) };
  }

  // ---- what rooms.js also has
  get tall() { return this.#tall; }
  get giants() { return this.#letters; }
  sky(n) { return WORLDS[n].light; }
  size(w, h) { const was = this.#tall; this.#size = [w, h]; this.#tall = upright(w, h); if (this.out && was !== this.#tall) this.out.ball = null; this.#set(); }
  has(v) { return !!this.#pictures[v]; }
  #name(what) { return `space-${what}${this.#phone ? '-s' : ''}.webp`; }
  files(i) { return [this.#name(i < 0 ? 'day' : WORLDS[i].id), ...WORLDS[i]?.land ? ['europa.bin', `europa-slabs${this.#phone ? '-s' : ''}.webp`] : []]; }
  async #picture(name) {
    if (!this.#wait.has(name)) this.#wait.set(name, texture(file(this.#name(name))).then(t => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.premultiplyAlpha = false; this.#r.initTexture(t); return t; }).catch(() => { this.#wait.delete(name); return null; }));
    return this.#wait.get(name);
  }
  async tend(v) { // runs on every frame. A picture that does not come leaves the stars, and is asked for again after AGAIN ms
    v = Math.round(clamp(v, 0, 3)); if (this.#pictures[v] && !(performance.now() > this.#again[v])) return; this.#again[v] = performance.now() + AGAIN; const [t] = await Promise.all([this.#picture(WORLDS[v].id), WORLDS[v].land && this.#ground(v)]); if (this.#dead) return;
    if (t && WORLDS[v].globe) this.#globe(v); if (t) this.#again[v] = undefined; else setTimeout(() => this.#dead || this.#told(), AGAIN + 50); /* at rest no frame would come to ask */ this.#pictures[v] = t ?? this.#pictures[v] ?? new THREE.DataTexture(new Uint8Array(4), 1, 1); this.loaded++; this.#told();
  }
  // the ground and the pieces on it. Without them there is still the picture
  #ground(v) {
    return this.#laid ??= (async () => {
      const [shapes, slabs] = this.files(v).slice(1).map(file), [b, map] = await Promise.all([take(shapes).then(b => new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), texture(slabs)]); if (this.#dead) return map.dispose(); map.colorSpace = THREE.NoColorSpace; map.anisotropy = 4; this.#wait.set('slabs', Promise.resolve(map));
      const long = new DataView(b).getUint32(0, true), { n, i, lo, sz, grid: [nx, ny, wide, from, to], h, rect } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, long))); let o = 4 + long; const next = k => { const a = new Uint16Array(b, o, k); o += k * 2; return a; };
      const p = Float32Array.from(next(n * 3), (q, k) => lo[k % 3] + q / 65535 * sz[k % 3]), index = next(i), H = next(nx * ny), g = new THREE.BufferGeometry(), f = new THREE.BufferGeometry(), q = [], ix = []; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(index, 1));
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const Y = from * (to / from) ** (y / (ny - 1)), k = y * nx + x; q.push(mix(-wide, wide, x / (nx - 1)) * Y, Y, h[0] + H[k] / 65535 * h[1]); if (x && y) ix.push(k - nx - 1, k - nx, k, k - nx - 1, k, k - 1); } f.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); f.setIndex(ix);
      const set = this.#land = new THREE.Group(); [[f, this.#u.tA, { depthWrite: false }, 51], [g, { value: map }, { defines: { PIECES: 1 } }, 52]].forEach(([shape, tMap, more, order]) => { const m = new THREE.Mesh(shape, new THREE.ShaderMaterial({ uniforms: { ...this.#u, tMap, uRect: { value: new THREE.Vector4(...rect) } }, vertexShader: LAND_AT, fragmentShader: LAND, toneMapped: false, side: THREE.DoubleSide, ...more })); m.frustumCulled = false; m.renderOrder = order; set.add(m); }); set.visible = false; this.root.add(set);
    })().catch(() => { this.#laid = null; });
  }
  // the globe one comes down to. Nothing waits for it: without it this watch comes as the others do
  async #globe(v) {
    if (this.#down) return; const map = await this.#picture(WORLDS[v].globe); if (!map || this.#dead || this.#down) return; const r = this.#r, o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { ...this.#u, tGlobe: { value: map }, uGo: { value: new THREE.Vector4() }, uWas: { value: new THREE.Vector4() }, uBody: { value: new THREE.Vector4() }, uOff: { value: new THREE.Vector3() }, uFine: { value: 0 } }, defines: { TAPS: this.#phone ? 6 : 10 }, vertexShader: FLAT.replace('1.,1.)', '.99995,1.)'), fragmentShader: DOWN, toneMapped: false, depthWrite: false })); o.frustumCulled = false; o.renderOrder = 51;
    const rt = new THREE.WebGLRenderTarget(1, 1), was = r.getRenderTarget(); r.setRenderTarget(rt); const ready = r.compileAsync(o, this.#cam ?? new THREE.PerspectiveCamera()); r.setRenderTarget(was); await ready.catch(() => {}); rt.dispose(); if (this.#dead) return; o.visible = false; this.root.add(o); this.#down = o; // made ready here, so that the switch does not wait for it
  }
  // the camera on its way down. It takes the place of the picture until it stands where the picture was taken from
  #fall(k, a) {
    const o = this.#down, w = this.#way; if (o) o.visible = !!w; if (!w) return; const u = this.#u, q = o.material.uniforms, shape = u.uFrame.value.y, S = max(1, a / shape) * u.uA.value.z, [x, y, r] = this.#tall ? k.fromUp : k.from, view = VIEWS[shape < 1 ? 1 : 0], [f, y0, eye] = view, one = t => landing(t, f, eye, r / S), n = one(w.t), p = one(max(0, w.t - 0.011)); u.uView.value.set(...view);
    q.uGo.value.set(n.H, sin(n.down), cos(n.down), n.T); q.uWas.value.set(p.H, sin(p.down), cos(p.down), p.T); if (w.t > 0.97) q.uWas.value.lerp(q.uGo.value, (w.t - 0.97) / 0.03);
    const l = Math.log(n.H), on = (from, to) => smooth(-Math.log(from), -Math.log(to), -l), near = on(60, 16); u.uCam.value.copy(q.uGo.value); u.uThere.value = on(40, 18); if (this.#land) this.#land.visible = u.uThere.value > 0; q.uBody.value.set(n.R, on(520, 130), near, on(1100, 330)); const aside = 1 - smooth(0.36, 0.66, w.t), half = Math.asin(n.R / (n.R + n.H)), mid = -PI / 2 - n.down, tan = v => f * Math.tan(clamp(v, -1.5, 1.5)), top = y0 + tan(mid + half), low = y0 + tan(mid - half);
    q.uOff.value.set((x / S) * aside, (y / S - y0) * aside, top); q.uFine.value = u.uSoft.value * S;
    const g = u.uA.value; u.uBall.value[0].set(g.x + q.uOff.value.x * S, g.y + ((top + low) / 2 + q.uOff.value.y) * S, (top - low) / 2 * S);
  }
  async first(v) { this.#model = Math.round(v); this.#set(); await this.tend(v); }
  *letters() { yield; }
  async ahead() { this.day = await this.#picture('day'); for (const v of WORLDS.keys()) await this.tend(v); }
  stand() { return [[0, 0, 0], 0]; }
  reflect() {}
  dispose() { this.#dead = true; this.#u.tCuts.value?.dispose(); for (const t of this.#wait.values()) t.then(t => t?.dispose()); this.#old?.dispose(); this.#unlight(); this.#ghost.dispose(); this.#finish.geometry.dispose(); this.#finish.material.dispose(); this.#kit.steel.dispose(); this.#down?.geometry.dispose(); this.#down?.material.dispose(); }

  // ---- the name behind the watch, in two halves, as letters of steel. In an upright window one half stands above the watch and one below
  #set() {
    const key = [this.#model, ...this.#size].join(); if (this.#letters.key === key) return; for (const o of this.#letters) this.root.remove(o); const [w, h] = this.#size, tall = this.#tall, ab = WORLDS[this.#model].name, list = this.#letters = []; list.key = key;
    this.#kit.steel.envMapIntensity = WORLDS[this.#model].ink; const far = -62, H = (tall ? 30.5 * h / w : max(27.5, 44)), wide = H * w / h, z = H / Math.tan(PI / 18), k = (z - far) / z, long = s => [...s].reduce((a, c) => a + letter.wide(c) + 0.05, -0.05), most = max(...ab.map(long));
    const em = tall ? min(1.8 * wide / most, H * 0.36) * k : min(...ab.map((s, i) => (wide * 0.95 - GAP[i]) / long(s)), H * 0.92) * k;
    ab.forEach((s, side) => { const gap = tall && WORLDS[this.#model].spread ? 0.05 + (most - long(s)) / (s.length - 1) : 0.05; let x = tall ? -(long(s) + (gap - 0.05) * (s.length - 1)) * em / 2 : side ? GAP[1] * k : -GAP[0] * k - long(s) * em; for (const c of s) { const e = letter.wide(c), o = new THREE.Mesh(letter(c, 0.1, 0.012), this.#kit.steel); o.scale.setScalar(em); o.userData = { home: [x + e * em / 2, tall ? (side ? -0.40 : 0.585) * H * k : H * 0.06 * k, far], side: side * 2 - 1, wide: wide * k }; x += (e + gap) * em; this.root.add(o); list.push(o); } });
  }

  // ---- where everything is at d. No memory, but for what the visitor does: the wave, the pointer, a part in his hand
  shot(d, w, h, { time, lean, model, beat }) {
    if (this.out && model !== this.#model) this.out.ball = null; // the same part has another size there
    if (w !== this.#size[0] || h !== this.#size[1] || model !== this.#model) { this.#model = model; this.size(w, h); } const s = this.#shot = flight(d, this.#tall), out = this.out; s.d = d; s.time = time; const pale = WORLDS[model].pale; if (pale) { const t = smooth(1, 1.4, d) * (1 - smooth(1.7, 2, d)); s.env *= mix(1, pale[0], t); s.lamp *= mix(1, pale[1], t); s.back = mix(1, pale[2], t); } if (out) s.lamp = mix(s.lamp, min(s.lamp, 0.34), this.near); // bright steel before the camera takes no more
    s.half *= max(1, h / w); if (!this.#tall) s.uy += WORLDS[model].high ?? 0; s.glow = smooth(5.55, 5.95, d) * (1 - smooth(6.6, 6.95, d)); const wideHero = this.#tall ? 1 : 1.62; s.half *= mix(1, wideHero, max(1 - smooth(0.2, 1, d), smooth(6.55, 7, d)));
    const sway = 1 - smooth(0.5, 1, d) + smooth(6.6, 7, d); s.turn += sway * (0.05 * sin(time * 0.42) + lean[0] * 0.16) + lean[0] * 0.05 * (1 - sway) + this.#kick; s.tilt += sway * (0.02 * sin(time * 0.31 + 1) + lean[1] * 0.07) + lean[1] * 0.03 * (1 - sway);
    s.pose = [s.turn, s.tilt, s.half, s.x, s.y, s.z, s.roll, s.blur]; s.wave = this.#wave ? this.#wave.t : 0; return s;
  }
  // puts the parts where they belong: at home, along the axis, or before the visitor's eyes
  arrange(g, m, later, soft) {
    const s = this.#shot, o = this.out, apart = s.open > 0.001 || s.lid > 0.001, inner = o && ['plate', 'motion', 'barrel', 'centre', 'third', 'fourth', 'escape', 'lever', 'winding', 'bridges', 'balance', 'cock'].includes(o.part.id); m.visible = later.visible = apart || !!inner; if (apart) soft.inside = [];
    for (const p of PARTS) for (const n of p.of) {
      const q = g[n]; if (!q) continue; if (!q.matrixAutoUpdate) { q.matrixAutoUpdate = true; } const at = q.userData.at, f = q.parent === m ? -1 : 1, k = this.#away(p, s.open); let [x, y, z] = p.off.map(v => v * k), show = true; if (this.#tall) x *= 0.3;
      if (p.id === 'strap') { const side = n === 'strapA' ? 1 : -1, t = smooth(0, 0.62, s.lid); if (n === 'tips') { show = t < 0.02; } else { const wide = this.#tall ? 63 : side > 0 ? 78 : 88; /* clear of the longest name plates: Dial on the right, Balance and hairspring on the left */ y = side * 74 * t * (1 - s.open) + side * 6 * s.open; x = side * wide * s.open * t; z = -10 * t * (1 - s.open) + 16 * s.open * t; if (o?.part === p) { const k = 1 - this.near; x *= k; y *= k; z *= k; } /* taken out it closes to a loop again */ show = s.open > 0.01 || t < 0.97; } }
      if (p.id === 'back') { const t = smooth(0.1, 0.8, s.lid) * (1 - s.open); y -= 66 * t; z -= 20 * t; show = s.open > 0.01 || t < 0.97; }
      if (p.id === 'case' && s.open < 0.001 && s.lid > 0.5) show = true;
      q.position.set(at[0] + x * f, at[1] + y, at[2] + z * f); q.visible = show && (apart || inner || !m.children.includes(q)); if (inner && !apart && !o.part.of.includes(n) && (q.parent === m || q.parent === later)) q.visible = false;
    }
  }
  // the parts leave one after the other, the outer ones first
  #away(p, open) { const z = abs(p.off[2]) / 80, a = 0.45 * (1 - z); return smooth(a, a + 0.55, open); }

  // the light of the pointer, the sun behind, the world, the stars and stones: after the camera and the watch have their places
  dress({ cam, W, z, half, w, h, lean, dt }) {
    this.#cam = cam; this.#W = W; const s = this.#shot, u = this.#u, k = WORLDS[this.#model], a = w / h, d = s.d, tall = this.#tall, at = tall ? k.up : k.at, hand = this.#hand;
    u.uFrame.value.set(a, k.kind ? this.#shape(this.#pictures[this.#model]) : 0, 1); u.uSoft.value = h * min(2, devicePixelRatio || 1); u.tA.value = this.#pictures[this.#model] ?? u.tA.value; const gone = s.py > 2.6 || !this.#pictures[this.#model] ? 0 : 1;
    const f = [lean[0] * -0.012, lean[1] * 0.012]; u.uA.value.set(at[0] + (s.px * (k.kind ? 0.35 : 1)) + f[0], at[1] + s.py + f[1], at[2] * (k.kind ? max(1.02, 1 + (s.pz - 1) * 0.5) : s.pz) , gone);
    { const g = u.uA.value, f = k.kind ? max(1, a / u.uFrame.value.y) * g.z : g.z, own = k.kind ? BALLS[this.#model]?.[(k.land ? u.uFrame.value.y < 1 : this.#tall) ? 1 : 0] ?? [] : [[0, 0, 1]]; u.uBall.value.forEach((v, i) => { const b = own[i]; if (b && gone) v.set(g.x + b[0] * f, g.y + b[1] * f, b[2] * f); else v.set(0, 0, 0); }); }
    if (this.#land) { const on = this.#land.visible = !!(k.land && gone); if (on) { u.uView.value.set(...VIEWS[u.uFrame.value.y < 1 ? 1 : 0]); u.uCam.value.set(u.uView.value.z, 0, 1, 0); u.uThere.value = 1; this.#land.children[0].visible = !this.#way; u.uEye.value.set(lean[0] * 0.5 + 0.28 * sin(s.time * 0.42) + s.px * 1.5, -lean[1] * 0.14 + 0.04 * sin(s.time * 0.31) - s.py * 0.6).multiplyScalar(smooth(0, 1, this.#settled)); } }
    if (!gone || !k.globe) this.#way = null; this.#fall(k, a);
    const E2 = this.day, up = s.day; if (E2 && up > 0.001 && up < 2.35) { u.tB.value = E2; const shape = this.#shape(E2); u.uFrame.value.z = shape; const rest = 0.06, size = 1.12, y = up <= 1 ? mix(-2.2 - size, rest, smooth(0, 1, up)) : rest + min(up - 1, 0.4) * 2; u.uB.value.set(f[0] * 1.6, y + f[1] * 1.6, size, 1 - smooth(1.14, 1.8, up)); } else u.uB.value.w = 0; // it comes up from below, and goes dark as we go into the watch
    u.uSun.value.set(s.ux, s.uy, 0, s.sun < 0.02 ? 0 : s.sun); u.uFire.value.set(...k.sun); u.uKey.value.set(k.key[0], k.key[1], k.key[2] * 0.4).normalize(); u.uEnv.value = s.env; u.uAir.value.set(...k.light.by).multiplyScalar(0.9 * s.env); u.uMany.value = k.stars * gone * (1 - smooth(0.2, 1.2, s.py)) + smooth(0.2, 1.2, s.py) || 1; u.uMany.value *= 1 - 0.85 * smooth(0.1, 0.4, s.blur); // out of focus a crowd of stars is only grain
    // the stars run with the camera, and leave lines as long as the camera moved in this picture
    const sea = [s.turn * 0.35 + lean[0] * -0.02, -s.sea * 1.5 + s.tilt * 0.3 + lean[1] * 0.02]; if (dt > 0 && this.#sea) { const q = 1 - exp(-dt * 14); for (let i = 0; i < 2; i++) this.#rush[i] += (clamp((sea[i] - this.#sea[i]) / dt * 0.05, -0.42, 0.42) - this.#rush[i]) * q; } else if (dt === 0) this.#rush = [0, 0]; if (dt !== null) this.#sea = sea; u.uSea.value.set(...sea); u.uRush.value.set(...this.#rush);
    // the pointer: a lamp a little before the watch
    const near = this.out ? this.near : 0, tan = Math.tan(cam.fov * PI / 360), front = max(5, half * (1 - NEAR * near) * 0.62), e = cam.projectionMatrix.elements, px = hand[0], py = -hand[1], dist = z * (1 - NEAR * near) - front; X.set((px + e[8]) * tan * a * dist, (py + e[9]) * tan * dist, z - dist); this.#bulb.position.copy(X); const power = s.lamp * front * front * 3.4; this.#bulb.intensity = power; u.uLampAt.value.copy(X); u.uLamp.value = power * 0.8;
    this.#back.position.set((s.ux + e[8]) * tan * 160, (s.uy + e[9]) * tan * 160 + 14, -100); this.#back.color.setRGB(...k.sun); this.#back.intensity = 3 * s.sun * (s.back ?? 1);
    this.#drift(d, s.time, half, z, a); const spread = s.name; for (const o of this.#letters) { const { home, side, wide } = o.userData; o.visible = d < 0.97; o.position.set(home[0] + (tall ? 0 : side * spread * wide * 1.4) + lean[0] * 1.6, home[1] - (tall ? side * spread * wide * 4 : 0) - lean[1] * 1.6 + (tall ? 0 : spread * 30), home[2]); }
    // the wave comes from the middle of the dial
    V.set(0, 0, 0).applyMatrix4(W.matrixWorld).project(cam); this.mid = [V.x * a, V.y]; if (this.#wave) { const t = this.#wave.t, q = t * t * (3 - 2 * t); u.uWave.value.set(...this.mid, 0.02 + q * (hypot(a, 1) * 1.5 + 0.2), min(1, 5 * (1 - t))); } else u.uWave.value.w = 0;
    this.#night = d > 5.6 && d < 6.95 ? 1 : 0;
  }
  #shape(t) { const i = t?.image; return t?.userData.shape ?? (i?.width ? i.width / i.height : 1); }
  #drift(d, time, half, z, a) {
    const here = (1 - smooth(0.7, 1.6, d) + smooth(6.6, 7, d)) * (1 - (this.#shot.near ?? 0)), [m, f] = this.#stones, u = this.#u, tall = this.#tall, k = DRIFT[this.#model]; m.visible = f.visible = here > 0.01; if (!m.visible) return; u.uKind.value = this.#model; u.uTurn.value = time * 0.05; u.uTone.value.set(...k.tone);
    const rnd = (i, j) => { const s = sin((this.#model * 17 + i * 5.3 + j * 2.1) * 12.9898) * 43758.5453; return s - floor(s); }, mm = tall ? 30.5 : 44.55, band = tall ? k.upBand : k.band, list = tall ? k.up : k.wide, rows = tall ? [] : k.pass, near = tall ? k.upNear : k.near;
    const put = (o, i, X0, Y0, deep, size, flat) => { const q = (z - deep) / z, H = half * q, low = d > 3 && Y0 < -0.3 && abs(X0) < 0.8 ? smooth(7.6, 7.95, d) : 1; // they keep clear of the four buttons at the end
      if (flat) Q.identity(); else { const w = time * (0.05 + 0.10 * rnd(i, 9)) * (rnd(i, 8) < 0.5 ? -1 : 1); Q.setFromAxisAngle(X.set(rnd(i, 10) - 0.5, rnd(i, 11) - 0.5, rnd(i, 12) - 0.5).normalize(), w).multiply(R.setFromEuler(E.set(rnd(i, 1) * 9, rnd(i, 2) * 9, rnd(i, 3) * 9))); }
      V.set(X0 * H * a, Y0 * H + (d < 3 ? d * mix(50, 210, rnd(i, 7)) : (d - 8) * mix(6, 24, rnd(i, 7))), deep); A.compose(V, Q, X.setScalar(max(1e-4, size * mm * q * here * low))); o.setMatrixAt(i, A); };
    list.forEach(([x, y, deep, size], i) => { if (band) { const X0 = mix(-1.15, 1.15, (x + time * (0.0016 + 0.0010 * rnd(i, 5))) % 1); put(m, i, X0, band[0] + band[1] * X0 + y, deep, size); } else put(m, i, x + 0.012 * sin(time * 0.05 + rnd(i, 5) * 9), y + 0.02 * sin(time * 0.041 + rnd(i, 6) * 9), deep, size); });
    rows.forEach(([x, y, deep, size], j) => { const p = Math.asin(y / 1.15) + time * 0.035; put(m, list.length + j, x * cos(p * 0.5), 1.15 * sin(p), deep, size); });
    near.forEach(([x, y, deep, size], i) => put(f, i, x + 0.02 * sin(time * 0.06 + i), y + 0.03 * sin(time * 0.045 + i * 2), deep, size * 1.7, true)); m.count = list.length + rows.length; f.count = near.length; m.instanceMatrix.needsUpdate = f.instanceMatrix.needsUpdate = true;
  }
  // draws over the finished picture
  over(rt, q) {
    const u = this.#u; if (u.uSun.value.w <= 0 && u.uWave.value.w <= 0) return; const r = this.#r, keep = r.autoClear; u.tD.value = rt.depthTexture; u.uPart.value.set(q[0], q[1]); r.autoClear = false; r.setRenderTarget(null); r.render(this.#finish, this.#cam); r.autoClear = keep;
  }

  // ---- the change of watch: the picture that is there is kept, and the new one opens in it from the middle of the dial
  keep(canvas) { const { width: w, height: h } = canvas; if (!this.#old || this.#old.image.width !== w || this.#old.image.height !== h) { this.#old?.dispose(); this.#old = new THREE.FramebufferTexture(w, h); this.#old.minFilter = this.#old.magFilter = THREE.LinearFilter; } this.#r.copyFramebufferToTexture(this.#old); this.#u.tOld.value = this.#old; }
  open(v) { this.#u.uTint.value.set(...WORLDS[v].wave); this.#wave = { t: 0 }; this.#way = WORLDS[v].globe && this.#down ? { t: 0 } : null; this.#settled = this.#way ? 0 : 1; this.#kick = -0.55; }
  // says whether the next picture has to come at once
  tick(dt, calm, hands, aim) {
    let more = false; const none = !aim[0] && !aim[1], s = this.#shot, t = s?.time ?? 0, side = s ? mix(-0.35, min(-0.35, -(24 + s.x) * this.#size[1] / (s.half * this.#size[0])), smooth(1.3, 1.7, s.d) * (1 - smooth(2.35, 2.7, s.d))) : -0.35, to2 = none ? this.#night ? [0.42 * sin(t * 0.9), -0.05 - 0.5 * cos(t * 0.9)] : [side, -0.4] : aim, follow = calm ? 1 : 1 - exp(-dt * (none ? 2 : 9)); for (let i = 0; i < 2; i++) { const step = (to2[i] - this.#hand[i]) * follow; this.#hand[i] += step; if (abs(step) > 2e-4) more = true; } // no pointer: the lamp waits at the upper left, over the dial 24 mm from its middle, or the glass shows it as a hard white dot; at night it goes round by itself
     const w = this.#wave; if (w) { w.t += calm ? 1 : dt / 1.5; if (w.t >= 1) this.#wave = null; more = true; }
    const f = this.#way; if (f) { f.t += calm ? 1 : min(dt, 0.05) / LANDING; if (f.t >= 1) this.#way = null; more = true; } else if (this.#settled < 1) this.#settled = calm ? 1 : min(1, this.#settled + dt / 2.5); // on the ice the eye begins to sway only slowly
    if (this.#kick) { this.#kick *= exp(-dt * 2.6); if (abs(this.#kick) < 0.002 || calm) this.#kick = 0; more = true; }
    const rate = this.slow ? 0.07 : 1; if (rate !== this.#rate) { this.#rate += (rate - this.#rate) * (1 - exp(-dt * 5)); if (abs(rate - this.#rate) < 0.004) this.#rate = rate; }
    const d = this.#shot?.d ?? 0; if (!calm && d > 4.4 && d < 5.8) more = true; // the balance is in sight, and it runs
    const l = this.#ghost.uniforms.uOn, to = this.#lit && !(this.out && this.out.want) ? 1 : 0; if (l.value !== to) { l.value += (to - l.value) * (1 - exp(-dt * 12)); if (abs(to - l.value) < 0.01) l.value = to; more = true; } if (!l.value && !this.#lit && this.#ghosts.length) this.#unlight();
    if (this.#rush.some(v => abs(v) > 0.001)) more = true;
    if (this.#night && this.#W) { this.#fill(dt, hands); more = true; } else if (this.#charged) { this.#charged = false; this.charge.fill(1); }
    return this.#hold(dt, calm) || more;
  }
  get rate() { return this.#rate; }
  // in the dark the luminous paint shines only where light has been. Every marker and both hands keep their own charge
  #fill(dt, hand) {
    if (!this.#charged) this.charge.fill(0.12); this.#charged = true; V.copy(this.#bulb.position); A.copy(this.#W.matrixWorld).invert(); V.applyMatrix4(A); const [x, y] = [V.x, V.y];
    for (let i = 0; i < 14; i++) { let px, py; if (i < 12) { const a = i * PI / 6; px = 15.4 * sin(a); py = 15.4 * cos(a); } else { const h = hand?.[i - 12] ?? [0, 1], l = i === 12 ? 5.5 : 8; px = h[0] * l; py = h[1] * l; } const q = (x - px) ** 2 + (y - py) ** 2; this.charge[i] = clamp(this.charge[i] * exp(-dt / 26) + dt * 2.6 * exp(-q / 34), 0.1, 1); }
  }

  // ---- pointing at a part, taking it out
  // x, y: from -1 to 1 across the window. wide: a finger is not a needle, look around it as well, in pixels
  get deep() { return WORLDS[this.#model].deep ?? 1; } get left() { return WORLDS[this.#model].day ?? 1; }
  pick(x, y, wide = 0) {
    if (!this.#cam || this.out) return null; const [w, h] = this.#size, tries = [[0, 0]]; if (wide) for (const r of [wide / 2, wide]) for (let k = 0; k < 8; k++) tries.push([cos(k * PI / 4) * r / w * 2, sin(k * PI / 4) * r / h * 2]);
    const all = []; this.#W.traverseVisible(o => { if (o.isMesh && !o.userData.ghost && !o.material.transparent) all.push(o); });
    for (const [a, b] of tries) { this.#ray.setFromCamera(V.set(x + a, y + b, 0), this.#cam); const hit = this.#ray.intersectObjects(all, false).find(q => this.#part(q.object)); if (hit) return this.#part(hit.object); }
    return null;
  }
  #part(o) { for (; o && o !== this.#W; o = o.parent) for (const [n, p] of HOLD) if (o === this.#g?.[n]) return p; return null; }
  #g; know(g) { this.#g = g; }
  light(id) { if (this.#lit === id) return; this.#lit = id; if (id) { this.#unlight(); const p = PARTS.find(q => q.id === id); for (const n of p.of) this.#g[n].traverseVisible(o => { if (!o.isMesh || o.userData.ghost || o.material.transparent) return; let q; if (o.isInstancedMesh) { q = new THREE.InstancedMesh(o.geometry, this.#ghost, o.count); q.instanceMatrix = o.instanceMatrix; } else q = new THREE.Mesh(o.geometry, this.#ghost); q.userData.ghost = true; q.frustumCulled = false; this.#ghosts.push([o, q]); }); for (const [o, q] of this.#ghosts) o.add(q); } this.#told(); }
  #unlight() { for (const [o, q] of this.#ghosts) { o.remove(q); if (q.isInstancedMesh) q.dispose(); } this.#ghosts = []; }
  // where the name plates of the column point at: [part, x, y, how far its edge is from there] in pixels of the page
  spots() { const [w, h] = this.#size; if (!this.#W || !this.#shot) return []; return PARTS.filter(p => p.tag).map(p => { const g = this.#g[p.of[0]]; if (p.id === 'strap') return null; V.set(p.tag[2] || 0, 0, 0).applyMatrix4(g.matrixWorld); X.copy(V).setX(V.x + (p.id === 'glass' && WORLDS[this.#model].wide || p.tag[1])).project(this.#cam); V.project(this.#cam); return [p, (V.x + 1) * w / 2, (1 - V.y) * h / 2, (X.x - V.x) * w / 2]; }).filter(Boolean); }

  get near() { const t = this.out?.t ?? 0; return t * t * (3 - 2 * t); }
  // t: 0 at home, 1 before the visitor. It keeps its own turn, `spin`, and the watch keeps still
  take(id) { const part = PARTS.find(p => p.id === id); if (!part || this.out) return false; this.out = { part, t: 0, want: 1, turn: new THREE.Quaternion(), run: [0, 0], age: 0, held: false, zoom: 1, to: 1, idle: true }; this.#told(); return true; }
  back() { if (this.out) { this.out.want = 0; this.out.held = false; this.#told(); } }
  hold(on) { const o = this.out; if (o) { o.held = on; if (on) { o.idle = false; o.run = [0, 0]; } this.#told(); } }
  turn(x, y) { const o = this.out; if (!o) return; o.idle = false; o.run = [x * 60 * 0.5 + o.run[0] * 0.5, y * 60 * 0.5 + o.run[1] * 0.5]; this.#spin(x, y); this.#told(); }
  zoom(f) { const o = this.out; if (o) { o.to = clamp(o.to * f, 0.7, 3.4); this.#told(); } }
  #spin(x, y) { const q = this.out.turn; q.premultiply(R.setFromAxisAngle(V.set(0, 1, 0), x)).premultiply(R.setFromAxisAngle(V.set(1, 0, 0), y)).normalize(); }
  #hold(dt, calm) {
    const o = this.out; if (!o) return false; const step = calm ? 1 : dt / (o.want ? 0.85 : 0.6); o.t = o.want ? min(1, o.t + step) : max(0, o.t - step); o.zoom += (o.to - o.zoom) * (1 - exp(-dt * 10));
    if (!o.held && o.want) { if (o.idle && !calm) o.run[0] = 0.32 * Math.sin(0.64 * (o.age += dt)); /* until somebody takes hold of it, it only sways */ this.#spin(o.run[0] * dt, o.run[1] * dt); if (!o.idle) o.run = o.run.map(v => v * exp(-dt * 2.4)); }
    if (!o.want && !o.t) { for (const n of o.part.of) this.#g[n].matrixAutoUpdate = true; this.out = null; this.gone?.(); } return true;
  }
  // moves the part that is out. Says how far away it is from the camera, and the ball round it in the watch's own measure, for the shadows
  bring(cam, W, z) {
    const o = this.out, v = this.#veil; v.visible = !!o; if (!o) return null; const t = this.near, tan = Math.tan(cam.fov * PI / 360), a = cam.aspect; W.updateMatrixWorld(true);
    for (const n of o.part.of) if (n !== 'tips') this.#g[n].visible = true; // before it is measured
    if (!o.ball || o.part.id === 'strap' && t < 1) { const box = new THREE.Box3(), one = new THREE.Box3(); B.copy(W.matrixWorld).invert(); for (const n of o.part.of) this.#g[n].traverseVisible(q => { if (!q.isMesh || q.userData.ghost) return; if (q.isInstancedMesh) { if (!o.ball) q.computeBoundingBox(); one.copy(q.boundingBox); } else { q.geometry.boundingBox ?? q.geometry.computeBoundingBox(); one.copy(q.geometry.boundingBox); } box.union(one.applyMatrix4(A.multiplyMatrices(B, q.matrixWorld))); }); const size = box.getSize(new THREE.Vector3()); o.ball = { at: box.getCenter(new THREE.Vector3()), r: max(size.length() / 2 * 0.86, 0.5) }; }
    const dist = z * (1 - NEAR), fit = 0.56 * min(1, a) * dist * tan * (this.#tall ? 1.35 : 1) / o.ball.r, e = cam.projectionMatrix.elements, home = V.copy(o.ball.at).applyMatrix4(W.matrixWorld), to = X.set(e[8] * tan * a * dist, (e[9] + (this.#tall ? 0.12 : 0.02)) * tan * dist, z - dist), s = mix(1, fit * o.zoom, t);
    W.matrixWorld.decompose(new THREE.Vector3(), Q, new THREE.Vector3()); const view = new THREE.Quaternion().setFromEuler(E.set(-0.42, (o.part.back ? PI : 0) + (WORLDS[this.#model].face ?? -0.12 /* any further and a flat part throws the sun straight into the camera */), 0)), whole = o.turn.clone().multiply(view), rot = Q.clone().slerp(whole, t).multiply(Q.clone().invert());
    const c = home.clone(), p = home.lerp(to, t); A.compose(p, rot, new THREE.Vector3(s, s, s)); B.makeTranslation(-c.x, -c.y, -c.z); A.multiply(B); // first to the origin, then turned, made larger and put before the camera
    for (const n of o.part.of) { const g = this.#g[n]; g.matrixAutoUpdate = true; g.updateMatrix(); C.copy(g.parent.matrixWorld).invert(); g.matrix.premultiply(g.parent.matrixWorld).premultiply(A).premultiply(C); g.matrixAutoUpdate = false; g.matrixWorldNeedsUpdate = true; }
    v.position.set(0, 0, z - dist * 1.75); const H = dist * 1.75 * tan * 2.6; v.scale.set(H * max(1, a), H, 1); v.material.opacity = 0.7 * t; W.updateMatrixWorld(true);
    return { t, far: dist, at: p.clone().applyMatrix4(C.copy(W.matrixWorld).invert()), r: o.ball.r * s * 1.12 };
  }
}
