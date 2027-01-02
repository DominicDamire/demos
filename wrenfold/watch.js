// One hand-wound watch, made in front of you. The API is in README.md. Units are millimetres.
// The dial faces +z. The movement is built from behind, so it lives in a group turned round, and there +z points at the bridges.
import * as THREE from './vendor/three.module.min.js';
import { WATCH, WATCHES, FIRST } from './data.mjs';
import { SoftLight } from './soft-light.js';
import { texture, again, early } from './stands.js';
import { Walk, STAND, LIFTED, halfHigh, upright } from './rooms.js';
import { way, INSIDE, halfInside, APART, leaves, OFF, leave } from './inside.js';
import { Ring, SPREAD } from './wave.js';
import { ROUND, CUSHION, OCTAGON, LANTERN, CASES, FALL, HANGS, STANDS, SIZE, SWAY, rise, lift, HAZE, ray, reach, eased } from './cases.js';
import { TAU, clamp, mix, smooth, disc, bar, join, cut, both, outline, ring, slab, turned, blade, mirror, teeth, windows, escape, TRAIN, MESH, angles, WINDING, MOTION, motion, CLUB, SWING, FORK, PIN, PINR, JEWELS, PHASE, escapement, untilRest, lug, BAR, flankAt, caster, shrink, off, flat, skin, hood, link } from './shapes.js';

const { sin, cos, PI, abs, exp, floor, sign, pow, hypot, max, min } = Math;
const STEEL = 0xc8c9c9, SILVER = 0xb3b1ab, BRASS = 0xdcb060, GOLD = 0xe6b566, BLUE = 0x14307f, RUBY = 0xb3062f, INK = 0xe6d3a6, GILT = 0xffdf98; // GILT: yellow gold of 18 carat, for a case. The warm lamps do the rest
export const LOOKS = {
  dial: { silver: [0xcfd0ce, 0x141d38], midnight: [0x122457, 0xeef1f4], green: [0x0d3f2f, 0xeff1ea], cream: [0xf6eedc, 0x2b2016] }, // the dial, and what is printed on it
  hands: { blue: BLUE, steel: 0xe4e8ea }, metal: { steel: STEEL, gold: GILT }, marks: { figures: 1, glow: 1, batons: 1, deco: 1 },
  shape: { leaf: 1, baton: 1, dauphine: 1, moon: 1 }, case: CASES, // the hands; the case, and with it the bezel, the back and the crown
  strap: { chestnut: [0x74401f, 0xe9d3ad], black: [0x17181b, 0x6d7076], slate: [0x3a4650, 0xb9c4ca], brown: [0x3a2115, 0xc9a77c], bracelet: [STEEL, STEEL] }, // leather, thread
};
// how the camera stands at every step: turn, tilt, how many millimetres around the middle have to fit; then the point it looks at (in the watch, seen from the dial), its roll, and how shallow the focus is.
// The camera keeps its distance: a part is always seen with what stands around it
const at = (x, y, z) => [-x, y, -3 - z]; // a place in the movement, seen from the bridges
const END = 20; // on the way back to its room the camera is about this near. How much it sees there says halfHigh in rooms.js
const POSES = [
  [0.5, 0.98, 23.5, 1.5, 22.5, -8, -0.62, 0.4],
  [0, 0, 30, 0, 0, 0, 0, 0],
  [PI + 0.08, -0.48, 22, ...at(-0.3, -0.5, 2), 0.2, 0.25],
  [PI + 0.32, -0.72, 20, ...at(-0.3, 0.1, 1), -0.16, 0.28],
  [PI + 0.3, -0.24, 19.5, ...at(1.6, -1.1, 1), -0.6, 0.16],
  [TAU + 0.3, -0.5, 20.5, 0, -0.6, 0.2, 0.06, 0.4],
  [TAU - 0.5, 0.16, 31, 2.5, 0, -4, 0, 0.2],
  [TAU, 0, END, 0, 0, 0, 0, HAZE]]; // the last: how the watch hangs in its room. #stand fills it in, every model has its own
// one movement, and each watch has it in its own metals
const METALS = {
  round: { bridge: SILVER, edge: 0xe2dfd8, brass: BRASS, brassEdge: 0xefcb80, plate: SILVER, floor: SILVER, ratchet: STEEL, blue: BLUE, coil: 0x2a55c8 },
  cushion: { bridge: 0x6a7282, edge: 0xdfe3ea, brass: 0xb9bdc2, brassEdge: 0xdfe2e5, plate: 0x5a616e, floor: 0x4c535f, ratchet: 0x6a7282, blue: 0xc8c9c9, coil: 0x2a55c8 },
  octagon: { bridge: 0xcf8f6c, edge: 0xf0c0a0, brass: 0xc3c6c4, brassEdge: 0xe4e6e4, plate: 0xa9aaa6, floor: 0xa9aaa6, ratchet: STEEL, blue: BLUE, coil: 0x6d737c },
  lantern: { bridge: 0xe3b45e, edge: 0xffe0a0, brass: 0xcd8a66, brassEdge: 0xeeb694, plate: 0xcfa75c, floor: 0xcfa75c, ratchet: 0xe3b45e, blue: BLUE, coil: 0x2a55c8 },
};
const TINTS = [[1, 0.8, 0.56], [0.5, 0.76, 1]]; // the ring that opens the Yard and the one that opens the Night Post: dusk, and the cold lamps of the tunnel
const TRIP = 3.8; // seconds from one watch to the next
const LIFT = [0.2, 0, 0.1, 0.2, 0.7, 0.3, 0.1]; // how far the camera draws back on its way to the next step, so it glides round the watch and not through it
const pad = a => [...a, 0, 0, 0, 0, 0].slice(0, 8);
// The light on the watch in each room, gathered by soft-light.js: a photographed studio, how far it is turned, its tint; the ground below it, which mirrors what is above; and a wall [where, its tint]. Or the room itself, see #yard and #store
export const AIR = [
  // its own yard, seen from where it stands (bake/rooms.py, pano), and the sun: where, how wide in degrees, how bright
  // steel: open sky and pale paving all round leave polished steel milky. A photographer hangs black cloth beside it: [how much deeper its dark places, how bright a place stays as it is, how much of the colour is left, the brightest it may get]
  { view: [1.05, 1.05, 1.05], fill: [0.02, 0.021, 0.024], at: [-0.52, 0.6, 0.608], wide: 7, sun: [72, 59, 43], steel: [1.3, 0.62, 0.5, 1.25], blur: 1.7 },
  // its own tunnel, and the lamps on this side of it that are out of the picture: the working light over the left shoulder, the next one along the crown, and the dim end behind the visitor
  { view: [0.7, 0.7, 0.7], fill: [0.004, 0.005, 0.007], at: [-0.48, 0.527, 0.702], wide: 7, sun: [46, 51, 56], more: [[[0.59, 0.6, 0.54], 4, [62, 68, 74]]], room: 'night' },
  { turn: 0.75, room: [1.61, 1.63, 1.6], deep: 1, lift: 0.7, fill: [0.013, 0.015, 0.0135], ground: [0.112, 0.127, 0.116], wall: [[-0.9, 0.44], [1.03, 0.99, 0.93]], by: [0.5, 0.5, 0.47], steel: [1.9, 0.62, 0.6, 1.3] },
  // its own square, and its lanterns, brighter than a picture can hold: the two beside and behind the visitor, and the first one of the row
  { view: [1, 1, 1], fill: [0.012, 0.01, 0.009], at: [-0.66, 0.21, 0.72], wide: 4, sun: [62, 40, 20], more: [[[0.57, 0.15, 0.81], 3, [40, 26, 13]], [[0.91, 0.26, -0.32], 4, [48, 31, 15]]], room: 'lamplighter', blur: 2, steel: [1.55, 1.1, 1, 0] }];
export const STUDIO = { turn: 0.75, room: [1.24, 1.24, 1.24], deep: 1, lift: 0.7, fill: [0.014, 0.014, 0.015], ground: [0.16, 0.16, 0.17], wall: [[-0.9, 0.44], [1, 1, 1]], by: [0.3, 0.3, 0.31] }; // and on the bench
STUDIO.gilt = { ...STUDIO, room: [1.5, 1.29, 0.98], fill: [0.024, 0.018, 0.012], ground: [0.22, 0.18, 0.13], by: [0.4, 0.33, 0.22] }; // for gold the same lamps are turned warmer: under a cool one it looks like olive
// a gold case takes more of the lamps before it goes white, and no card: uCard of these parts
const GOLDEN = { caseTop: [0, 1.65, 0.016, 0], caseSide: [0, 1.2, 0, 0], satin: [0.22, 1.3, 0, 0], ray: [0, 1.5, 0, 0], hands: [0.34, 1.5, 0.075, 5] }, BLUED = 0x1f4fbe; // thin blued steel: near black, and bright blue where a lamp or the card meets it
const TINY = 0.05; // how much of the picture is drawn behind the loading screen: every shader, shape and picture of a place goes through the graphics card, and hardly a dot is painted that nobody sees
const REST = 9e6, SMALL = 2.5e6, MOVING = 2.6e6; // how many pixels a picture may have, standing still and while the page scrolls: 1920 x 1080 on a Retina screen is 8.3 million, so the picture there is never stretched. SMALL: the limit on phones
const DUSK = 0.3, OUTAGE = 3.1, WANE = 3.6; // the lamps of the Night Post's tunnel: how far down they are when the visitor stands there (0 all of their light, 1 out), what is left of them then, exp(-OUTAGE), and how fast they fade
const BEATS = WATCH.beats / 3600, SHOWN = (10 * 60 + 8) * 60 + 36, OUT = 1; // beats a second; the time on the dial when the page opens

// ---------------------------------------------------------------- finishes, written into the standard metal
// where the luminous paint of the Night Post is, and how much nearer a place is to its hour hand than to its minute hand. The line of Space brings its own two
const POST = { paint: `float paint(vec2 p){ float k=floor(atan(p.x,p.y)/.5235988+.5), a=k*.5235988, l=3.; k=mod(k+12.,12.); if(k==6.) l=2.6; else if(mod(k,3.)<.5) l=3.8; if(k<.5) p.x=abs(p.x)-.78; return min(strip(p,vec2(sin(a),cos(a)),15.2-l,14.8,.45),length(p-vec2(k<.5?-.78:0.,16.98))-.45); }
float hands(vec2 p){ return min(strip(p,uHands.xy,2.75,8.4,.55),strip(p,uHands.zw,2.75,13.2,.38)); }`, apart: 'strip(p,uHands.xy,2.75,8.4,.55)-strip(p,uHands.zw,2.75,13.2,.38)' };
const tools = ({ paint, apart }) => `
varying vec3 vP; varying vec3 vN0; varying float vWy; varying vec2 vStrap; uniform vec2 uWipe; uniform float uPat; uniform float uHoles; uniform float uGlow; uniform float uLit[14]; uniform vec4 uHands; uniform vec2 uMid; uniform mat3 normalMatrix; uniform float uGilt; uniform vec4 uCard, uFrom; varying float vSeed; vec3 gG=vec3(0.); float gW=0., gK=0., gS=0., gQ=1., gCut=0., gN=0., gBox=0.; // the lines of a brushed face in the soft light: their direction, how wide they spread, light or dark here; gS: how much of it is lacquer, which takes a shadow like paint does; gQ: how much a part of the gold case darkens another, whose steps are as small as a dot of the shadow; gN: how near the things are that it mirrors, 1 by millimetres from the middle of the watch, 0 for far away. Near ones move along a flat face, so it runs from bright to dark; gBox: how bright the two lit panels with straight edges are that a glaze mirrors, one above the camera and a dim one to the left
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
float hide(vec2 p){ return n2(p*3.2)*.6+n2(p*8.)*.4; }
// fine short lines along t, no two links alike. They go before they get finer than a pixel
float hairs(float s, float t){ float w=fwidth(s); s=s*1.7+vSeed*17.3; w*=1.7; return (n2(vec2(s,t*.7))-.5)*clamp(1.-w*1.1,0.,1.)+(n2(vec2(s*.43,t*.33+9.))-.5)*.5*clamp(1.-w*.5,0.,1.)+(n2(vec2(s*.15,t*.15+4.))-.5)*.12*clamp(1.-w*.16,0.,1.); }
// scratches along g: the reflection spreads across them. s is the coordinate over the scratches, a how strong
vec3 cells(vec2 p){ mat2 turn=mat2(1.); float loose=.47; if(uHoles>.5){ turn=mat2(.81,.59,-.59,.81); p=turn*p*1.3; p+=1.5*vec2(n2(p*.37),n2(p.yx*.37+7.))+.45*vec2(n2(p*1.1+3.),n2(p.yx*1.1+11.)); loose=.74; } vec2 i=floor(p), A=vec2(1.), B=vec2(1.); float a=9., b=9.; for(int k=0;k<9;k++){ vec2 c=i+vec2(k%3,k/3)-1., o=c+.5+loose*(vec2(h2(c+.37),h2(c+9.7))-.5)-p; float d=dot(o,o); if(d<a){ b=a; B=A; a=d; A=o; } else if(d<b){ b=d; B=o; } } a=sqrt(a)+1e-4; b=sqrt(b); float t=clamp((b-a)/.34,0.,1.); return vec3(t*t*(3.-2.*t),(A/a-B/b)*turn*17.6*t*(1.-t)); } // small round pebbles with creases between them: how high, and the slope, so that one look is enough. It is most of what the calf costs
// the luminous paint of the Night Post in the dark. uGlow: how strongly it shines, 0 on the other three. uHands: where the hour and the minute hand point. paint: how far a place on the dial is from the nearest of it, in millimetres

#ifndef PAINT
#define PAINT vec3(.17,.92,.66)
#endif
const vec3 LUME=PAINT; float strip(vec2 p, vec2 to, float a, float b, float w){ float y=dot(p,to); return length(vec2(max(abs(dot(p,vec2(to.y,-to.x)))-w,0.),y-clamp(y,a,b))); }
${paint}
// what it throws on the dial, the inner bezel and the steel beside it
// uLit: how much light each mark, the hour and the minute hand have taken in, 1 for all of it
float lit(vec2 p){ float a=atan(p.x,p.y)/.5235988+12., f=fract(a); int k=int(a); return mix(uLit[k%12],uLit[(k+1)%12],smoothstep(.35,.65,f)); } float held(vec2 p){ return mix(uLit[12],uLit[13],smoothstep(-.5,.5,${apart})); }
float spill(vec2 p){ float d=max(paint(p),0.), e=hands(p); return (.70*exp(-d*2.4)+.20*exp(-d*.85))*lit(p)+(.36*exp(-e*1.8)+.10*exp(-e*.7))*held(p); }
void brush(vec3 g, float s, float a, inout vec3 nrm){ vec3 G=normalize(normalMatrix*g), across=normalize(cross(G,nrm)); gG=G; gW=a; gK=hairs(s,dot(vP,g))*(1.+1.1*uGilt); nrm=normalize(nrm+across*gK*.05); }`;
const WORK = {
  // under the soft light a neighbour's edge in so small a mirror is softened, or it shows steps. And no hand-polished edge is quite flat: along its length the reflection moves a little
  polished: `gS=.4; if(uCard.w<-.5&&uGilt<.5){ vec2 g=(abs(vN0.z)>.6?vP.xy:abs(vN0.y)>.6?vP.xz:vP.yz)*5.4; vec3 pit=cells(g); float h0=pit.x; normal=normalize(normal-normalMatrix*vec3(pit.yz*.10,0.)*.5); diffuseColor.rgb*=1.5*mix(.78,1.12,h0)*(.8+.4*n2(g*.13)); } /* loops of the same calf */ if(uGilt>.5){ gQ=.5; if(uCard.z>0.&&uCard.w==0.) gN=.02; } if(uCard.z>0.){ gS=.8; roughnessFactor=max(roughnessFactor,uSteel.x>1.?.05:uPat<.5?.1:.16); vec2 t=normalize(vec2(-vN0.y,vN0.x)+1e-5); normal=normalize(normal+normalMatrix*vec3(t*clamp(dot(vP.xy-vec2(0.,uCard.w),t),-9.,9.)*uCard.z,0.)); }`,
  // paint that glows: a little grainy, thinner towards its edge, no two strokes alike
  lume: `gS=.8; { vec2 g=vP.xy; float a=n2(g*7.)*.6+n2(g*17.+3.)*.4, w=clamp(1.3-fwidth(g.x)*9.,0.,1.); normal=normalize(normal+normalMatrix*vec3(n2(g*8.)-.5,n2(g.yx*8.+5.)-.5,0.)*.22*w); diffuseColor.rgb*=.80+.16*n2(g*1.1+9.)+.22*(a-.5)*w;
    // in the dark: thickest and so brightest along the middle, thin at the edge where the brush lifted, and no two marks quite alike
    if(uGlow>0.){ bool top=length(vSoft.xy)>15.8; float x=abs(g.x), q=clamp(top?1.-min(.72-g.y,((g.y+.8)*.95-x*1.52)/1.792)/.45:x/(vP.z>.75?.4:vP.z>.3?.58:.45),0.,1.), dome=sqrt(1.-.92*q*q); vec2 h=vP.z>.3?g+3.:vSoft.xy;
      float coat=(.74+.40*n2(h*.9+4.))*(.90+.20*n2(h*.31+8.))*(1.+.34*(a-.5)*w); totalEmissiveRadiance+=uGlow*mix(LUME*.42,vec3(.46,.98,.79),dome*dome)*mix(.42,1.,dome)*coat*(top||vP.z<=.3?lit(vSoft.xy):held(vSoft.xy)); } }`,
  seconds: `if(uPat<.5){ vec2 d=vP.xy-uMid; float e=4.25-length(d+vec2(-.30,.36)); diffuseColor.rgb*=vec3(1.,.972,.918)*mix(.42,1.08,smoothstep(-.10,.5,e)); metalnessFactor=.7; roughnessFactor=max(roughnessFactor,.34); gS=.8; }
    if(uGilt>.5){ vec2 d=vP.xy-uMid; float e=4.25-length(d+vec2(-.36,.46)); diffuseColor.rgb*=mix(.34,1.,smoothstep(-.10,.42,e))*1.38; metalnessFactor=.55; }`,
  sunray: `if(abs(vN0.z)>.9){ vec2 d=vP.xy-uMid; brush(vec3(normalize(d+1e-4),0.),atan(d.y,d.x)*150.,.5,normal); }`,
  stripes: `if(vN0.z>.9){ vec2 u=vec2(.83,.56); float t=dot(vP.xy,u)/2.1, f=fract(t)-.5; vec2 arc=vec2(-u.y,u.x); float s=dot(vP.xy,arc)+f*f*2.6;
    normal=normalize(normal+normalize(normalMatrix*vec3(u,0.))*(f*.2*smoothstep(.5,.4,abs(f))+(n1(s*16.)-.5)*.05*clamp(1.-fwidth(s)*14.,0.,1.))); diffuseColor.rgb*=mix(.7,1.06,f+.5); }`,
  turned: `{ if(uGilt>.5&&uCard.y>1.) gN=.02; vec2 d=vP.xy-uMid; float r=length(d); brush(normalize(abs(vN0.z)>.5?vec3(-d.y,d.x,1e-4):vec3(-vN0.y,vN0.x,1e-4)),abs(vN0.z)>.5?r*22.:vP.z*22.,.45,normal); if(uPat<.5&&uCard.x>0.&&abs(vN0.z)<.5){ float a=atan(vN0.y,vN0.x); gK+=(n2(vec2(vP.z*7.,a*3.))-.5)*1.5; diffuseColor.rgb*=vec3(.90,.965,1.05)*(.92+.10*n2(vec2(vP.z*5.3,a*2.+3.))); } /* the band of the Yard's case: the marks of the lathe, and steel rather than cream under the warm wall */ }`,
  perlage: `if(vN0.z>.9){ vec2 q=vP.xy/.8, best=vec2(0.); float top=-1.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 c=floor(q)+vec2(i,j); vec2 m=c+.5+vec2(mod(c.y,2.)*.5-.25,0.); vec2 d=q-m;
    float o=c.x+c.y*40.+4000.; if(length(d)<.74&&o>top){ top=o; best=d; } } float r=length(best); brush(vec3(normalize(vec2(-best.y,best.x)+1e-4),0.),r*14.,.13,normal); diffuseColor.rgb*=.74+.26*smoothstep(.76,.6,r); }`,
  frosted: `{ float w=clamp(1.-fwidth(vP.x)*7.,0.,1.); vec2 g=vec2(n2(vP.xy*9.)-.5,n2(vP.yx*9.+7.)-.5); normal=normalize(normal+normalMatrix*vec3(g*.09*w,0.)); }`,
  // the four dials: rays from the middle; fine grain that falls into the dark; rings on water; and rays turned on a rose engine
  dial: `if(abs(vN0.z)>.9){ vec2 d=vP.xy; float r=length(d), a=atan(d.y,d.x);
    if(uPat<.5){ brush(vec3(normalize(d+1e-4),0.),a*150.,.6,normal); // silvered by hand: warm, matt, brushed out from the middle, and a little deeper towards the edge
      roughnessFactor=.36; metalnessFactor=.7; gS=.8; diffuseColor.rgb*=vec3(1.,.972,.918)*(.97+.06*n2(d*.35+2.))*mix(1.12,.88,smoothstep(8.,16.4,r)); }
    else if(uPat<1.5){ float w=fwidth(d.x), w1=clamp(1.2-w*7.,0.,1.), w2=clamp(1.3-w*15.,0.,1.), g=n2(d*7.)*.6+n2(d.yx*15.+7.)*.4-.5; // grained like the skin of a plum: the lamp lies on it as a soft bloom, and towards the edge it falls into the night
      normal=normalize(normal+normalMatrix*vec3((n2(d*9.)-.5)*w1*.20+(n2(d*19.+3.)-.5)*w2*.16+d.x*.007,(n2(d.yx*9.+7.)-.5)*w1*.20+(n2(d.yx*19.+11.)-.5)*w2*.16+d.y*.007,0.)); roughnessFactor=.46; metalnessFactor=.62; gS=.8;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.21,.72,.07))),0.42)*mix(0.78,0.14,smoothstep(3.5,15.6,r))*(1.+.35*g*w1)*(.93+.14*n2(d*.3+4.)); }
    else if(uPat<2.5){ brush(vec3(normalize(d+1e-4),0.),a*150.,.62,normal); // rays from the middle, and over them the rings of a drop, each a shallow step with a sharp edge, right to the eight sides
      vec2 q=d-vec2(4.6,8.2); float s=length(q), x=s*5.2, w=fwidth(x), v=0.; for(int i=1;i<6;i++) v+=sin(x*float(i))/float(i)*clamp(1.5-w*float(i)*.6,0.,1.); normal=normalize(normal+normalMatrix*vec3(q/(s+.01),0.)*v*.08);
      roughnessFactor=.3; gS=.8; diffuseColor.rgb*=mix(2.1,1.6,smoothstep(5.,16.,max(max(abs(d.x),abs(d.y)),(abs(d.x)+abs(d.y))*.70711))); }
    else { brush(vec3(normalize(d+1e-4),0.),a*150.,.55,normal); // silvered and lacquered cream: fine rays from the middle, and over them waves turned on the rose engine, long and slow, sixteen to the round, so shallow that only the light finds them
      float x=r*3.6+.95*cos(a*16.)*smoothstep(3.,8.,r), w=fwidth(x); normal=normalize(normal+normalMatrix*vec3(d/(r+.01),0.)*sin(x)*.026*clamp(1.6-w*.7,0.,1.)); roughnessFactor=.36; metalnessFactor=.5; gS=.8; gK*=.3; diffuseColor.rgb*=1.42; } }`,
  // small steel parts are drawn over a stone in one direction
  grain: `if(abs(vN0.z)>.9){ float s=vP.y*34.+n1(vP.x*.8)*1.2; brush(vec3(1.,0.,0.),s,.4,normal); }`,
  // a ruby is lit from within: what enters at the top comes back from the sloping underside, redder the longer its way
  ruby: `{ vec3 V=normalize(vViewPosition), T=refract(-V,normal,.568), up=normalize(normalMatrix*vec3(0.,0.,1.)), side=normalize(normalMatrix*vec3(vP.xy+1e-4,0.)), light=vec3(0.);
    #ifdef ENVMAP_TYPE_CUBE_UV
    for(int i=0;i<2;i++){ vec3 u=normalize(up+side*(i==0?-.34:.62)), o=reflect(T,u); light+=min(textureCubeUV(envMap,envMapRotation*inverseTransformDirection(normalize(o+normal*.35),viewMatrix),.16).rgb,vec3(1.7))*(i==0?.6:.4); }
    #endif
    float way=1.+1.3*(1.-abs(dot(T,up)))+.5*n2(vP.xy*2.3); totalEmissiveRadiance=(light*.62+.03)*pow(vec3(.8,.03,.085),vec3(way)); diffuseColor.rgb*=.4; }`,
  // waxed thread, twisted
  cord: `gS=.4; { float t=sin(vCord.y*24.+atan(vCord.z,vCord.x)); diffuseColor.rgb*=.86+.22*t; normal=normalize(normal+normalMatrix*vec3(0.,t*.22,0.)); }`,
  // brushed lengthways: the lugs
  satin: `{ bool side=abs(vN0.x)>.8; brush(side?vec3(0.,1.,0.):normalize(cross(vN0,vec3(1.,0.,0.))+1e-4),side?vP.z*20.:vP.x*20.,.45,normal); roughnessFactor+=.1; if(uGilt>.5){ gQ=.6; gN=.02; vec2 g=side?vP.zy:vP.xy; float w=clamp(1.6-fwidth(g.x)*9.,0.,1.); diffuseColor.rgb*=1.+w*(.24*(n2(vec2(g.x*24.,g.y*.3))-.5)+.05*(n2(vec2(g.x*2.3+9.,g.y*.12))-.5)); } }` /* gold: the strokes of the brush, long and unequal, seen from here */,
  // calf: darker towards the edge, pressed in along the stitches, a hole wherever the thread goes through, and the cut edge painted. vStrap: how far along in millimetres, and where the stitches end
  leather: `{ float x=abs(vP.x), h=mix(9.85,8.4,smoothstep(0.,54.4,vStrap.x)), e=x-h+1.25, k=exp(-pow(e/.27,2.)), q=(fract((vStrap.x-3.4)/1.55)-.5)*1.55, w=fwidth(x)+fwidth(vStrap.x);
    float hole=smoothstep(.24+w,.15,length(vec2(e,q*.8)))*step(2.6,vStrap.x)*step(vStrap.x,vStrap.y), paint=smoothstep(h-.34-w,h-.3,x);
    diffuseColor.rgb*=mix(.6,1.,smoothstep(h-.3,h-1.1,x))*(1.-.38*k)*(1.-.9*hole); diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*.16,paint); { float w2=clamp(1.-w*9.,0.,1.), po=uHoles>.5?.33:n2(vec2(vP.x,vStrap.x)*9.)*n2(vec2(vP.x,vStrap.x)*17.+5.); diffuseColor.rgb*=mix(1.,.72+.75*po,w2); }
    { vec2 g=vec2(vP.x,vStrap.x)*5.4; float w3=clamp(1.4-w*6.,0.,1.); vec3 pit=cells(g); float h0=pit.x; normal=normalize(mix(normal,normalize(vNormal)*faceDirection,.62)-normalMatrix*vec3(pit.yz*.10,0.)*.62*w3); diffuseColor.rgb*=1.5*mix(1.,.80+.32*h0,w3); // fine calf: small even pebbles, and where a sleeve rubs it, along the edge, the brown is worn lighter and smoother
      float worn=exp(-pow((x-h+.52)/.24,2.))*(.35+.65*n2(vec2(vStrap.x*.9,3.))); diffuseColor.rgb*=1.+1.5*worn; roughnessFactor-=.22*worn; } diffuseColor.rgb*=.86+.28*n2(vec2(vP.x*.16,vStrap.x*.11)+3.); roughnessFactor=mix(roughnessFactor*(.66+.3*n2(vec2(vP.x,vStrap.x)*.5)),.72,paint);
    // the big holes of the Night Post: punched through, the lip pressed round by the punch. Through the hole one sees the cut wall of the leather, and past it the dark
    if(uHoles>.5){ float i=clamp(floor((vStrap.x-2.6)/7.6),0.,2.), r=1.72-.12*i; vec2 c=vec2(vP.x,vStrap.x-6.4-7.6*i); float l=length(c), s=l-r, wd=max(fwidth(l),1e-4)*.75, in0=smoothstep(wd,-wd,s);
      if(s<1.2){ vec3 M=normalize(vNormal)*faceDirection, X=normalize(normalMatrix*vec3(1.,0.,0.)), Y=cross(M,X), E=normalize(vViewPosition), dx=dFdx(vViewPosition), dy=dFdy(vViewPosition); Y*=sign(-dFdx(vStrap.x)*dot(dx,Y)-dFdy(vStrap.x)*dot(dy,Y)+1e-9); vec2 out2=c/max(l,1e-3);
        float lip=smoothstep(.62,.12,s)*smoothstep(-.02,.10,s); normal=normalize(mix(normal,M,.75*smoothstep(.55,.2,s))+(X*out2.x+Y*out2.y)*(1.2*exp(-pow((s-.40)/.16,2.))-1.5*exp(-pow((s-.05)/.12,2.)))); diffuseColor.rgb*=1.-.35*lip; roughnessFactor=mix(roughnessFactor,.5,lip);
        if(in0>0.){ vec3 e=vec3(dot(E,X),dot(E,Y),max(dot(E,M),.08)); vec2 k=-e.xy/e.z; float A=dot(k,k)+1e-5, H=dot(c,k), D=max(H*H-A*(dot(c,c)-r*r),0.), deep=(-H+sqrt(D))/A; vec2 at=(c+k*deep)/r; float wall=smoothstep(2.35,2.15,deep);
          vec3 cut=vec3(.030,.025,.022)*(.7+.6*n2(vec2(atan(at.y,at.x)*9.,deep*5.)))*exp(-deep*2.2); normal=normalize(mix(normal,normalize(-(X*at.x+Y*at.y)+M*.35),in0)); diffuseColor.rgb=mix(diffuseColor.rgb,cut*wall+vec3(.0012),in0); roughnessFactor=mix(roughnessFactor,1.,in0); gCut=in0; } } }
    normal=normalize(mix(normal,normalize(vNormal)*faceDirection,paint)+normalMatrix*vec3(sign(vP.x)*(e*1.5*k-.5*exp(-pow((x-h+.36)/.07,2.))),0.,0.)); }`,
};

// studio.webp, a photographed studio, holds light from 0 to 524 as log2(1 + 64 x) / 15.0335, so it fits in an ordinary picture
const picture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const file = f => new URL('./assets/' + f, import.meta.url).href;
const frame = () => new Promise(requestAnimationFrame), pause = () => new Promise(go => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); go(); }; c.port2.postMessage(0); }); // lets the browser paint and scroll. A timer would add 4 ms each time
const LATER = ['plate', 'barrel', 'centre', 'third', 'fourth', 'escape', 'trainBridge', 'barrelBridge', 'forkBridge', 'winding', 'stem', 'fork', 'balance', 'spring', 'cock', 'cannon', 'minuteWheel', 'hourWheel', 'settingWheel', 'drawing', 'dims'];
const pane = (l, z) => new THREE.ShapeGeometry(new THREE.Shape(flat(l).map(p => new THREE.Vector2(...p)))).translate(0, 0, z); // a flat sheet of glass
const points = p => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; };

// the lens: what is out of focus gets spread, by its distance from the plane of focus. One pass over the finished picture
// first, at half the size: how little light gets into a corner (red), what is bright enough to flare (green) and how blurred a point is (blue). Its mipmaps do the spreading
const DEPTH = `varying vec2 vU; uniform sampler2D tC; uniform sampler2D tD; uniform vec4 uK; uniform vec2 uPart; uniform vec2 uPx; uniform float uMost;
float deep(vec2 u){ return uK.x*uK.y/(uK.y-texture2D(tD,u).x*(uK.y-uK.x)); }
float soft(vec2 u, out float z){ z=deep(u); return min(uMost,uK.w*abs(z-uK.z)/z); }`;
const CORNERS = DEPTH + `uniform vec4 uTan; uniform float uReach;
vec3 spot(vec2 u){ u=(floor(u/uPx)+.5)*uPx; float z=deep(u); return vec3((u/uPart*2.-1.-uTan.zw)*uTan.xy*z,-z); }
void main(){ vec2 u=vU*uPart, edge=uPart-uPx; vec3 C=texture2D(tC,min(u,edge)).rgb; u=(floor(u/uPx+.25)+.5)*uPx; float z, c=soft(u,z); // here a point lies on the border of four pixels: take the middle of one, or its neighbours may turn out to be itself
  float glint=smoothstep(.988,1.,max(C.r,max(C.g,C.b))); if(z>uK.y*.97){ gl_FragColor=vec4(1.,glint,0.,1.); return; }
  vec3 P=spot(u), l=P-spot(u-vec2(uPx.x,0.)), r=spot(u+vec2(uPx.x,0.))-P, d=P-spot(u-vec2(0.,uPx.y)), t=spot(u+vec2(0.,uPx.y))-P, n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(t.z)?d:t));
  vec2 g=mod(floor(gl_FragCoord.xy),4.); float a=.3927*(g.x*4.+g.y), sum=0.; // sixteen turns in a square of four by four, and the lens takes the mean of just such a square
  vec2 far=uReach/(2.*z*uTan.xy)*uPart;
  for(int i=0;i<TAPS;i++){ a+=2.39996; vec3 v=spot(clamp(u+vec2(cos(a),sin(a))*far*(float(i)+.5)/float(TAPS),uPx,edge))-P; float q=dot(v,v), f=max(0.,1.-q/(uReach*uReach)); sum+=f*max(0.,dot(v,n)-.025*uReach)/sqrt(q+1e-5); }
  gl_FragColor=vec4(max(0.,1.-3.1*sum/float(TAPS)),glint,c/uMost,1.); }`;
// then the lens: what is out of focus gets spread, by its distance from the plane of focus, corners go darker and true glints bleed a little. The points to look at lie only as far out as the blur here reaches
const LENS = DEPTH + `uniform sampler2D tA;
vec4 lin(vec2 u){ vec4 c=texture2D(tC,u); c.rgb*=c.rgb; return c; }
void main(){ vec2 u=vU*uPart, edge=uPart-uPx; float z, c=soft(u,z); vec4 sum=lin(min(u,edge)); float n=1.;
  if(uK.w>0.){ float R=clamp(1.6*max(c,textureLod(tA,u,2.5).b*uMost),0.,uMost), a=2.4*fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))));
    if(R>.6) for(int i=0;i<TAPS;i++){ float r=sqrt((float(i)+.5)/float(TAPS))*R, zs; a+=2.39996; vec2 v=clamp(u+vec2(cos(a),sin(a))*r*uPx,vec2(0.),edge); float s=soft(v,zs); if(zs>z) s=min(s,c*1.5); sum+=mix(sum/n,lin(v),smoothstep(r-1.,r+1.,s)); n+=1.; } }
  sum/=n; float dark=0., most=0.; for(int i=0;i<4;i++){ vec2 v=u+(vec2(i&1,i>>1)*2.-1.)*uPx*2.; float k=1./(.02+abs(deep(v)-z)); dark+=k*textureLod(tA,v,clamp(c*.25-.5,0.,2.)).r; most+=k; }
  float top=max(sum.r,max(sum.g,sum.b)), ao=mix(dark/most,1.,smoothstep(.6,1.,top)*.7), glow=0.; vec2 w=uPx*7.; float wide=0.; for(int i=0;i<4;i++){ vec2 v=u+(vec2(i&1,i>>1)*2.-1.)*w; glow+=.07*textureLod(tA,v,1.5).g+.05*textureLod(tA,v,2.8).g; wide+=.25*textureLod(tA,u+(v-u)*4.,4.).g; }
  glow*=1.-smoothstep(.03,.25,wide); // a point flares, a lit surface does not
  ao=mix(1.,ao,.45); sum.rgb*=mix(vec3(ao),vec3(1.),sum.rgb*(1.-ao)*.8); // light that bounces about in a corner takes the colour of the metal
  gl_FragColor=vec4(sqrt(sum.rgb+glow*vec3(.3,.31,.33)),sum.a); }`;

WORK.seconds = WORK.turned + WORK.seconds;
// how a metal in the soft light finds what it mirrors. A brushed one mirrors a fan of directions, across its lines. What a part hides is dark, with a little light that comes back from the part itself.
// uCard: a broad white card beside the camera, as a photographer holds it, for the parts that would mirror only a dark room: how much of it, the brightest it may get (0: no limit), how much an edge is bent along its length, and round which y. With a y it is a hand or a marker: a quarter of the shade, its steps are as wide as the part and read as stains
// uFrom: where that card stands, and from where on it is seen. For the hands it stands above: at eight past ten each then has one light side and one dark
// uPlane: the opening over the dial [half its size, 1 for eight sides], how much of the dial a steep wall or a marker shows. In a real watch the markers are half green
const LIGHT = `
uniform vec3 uPlane; uniform vec3 uDialC; uniform vec4 uSteel; uniform float uDeep; // uSteel: the Yard's polished steel, see steel in AIR. 1 at first: nothing changes
#if defined(USE_ENVMAP)&&defined(ENVMAP_TYPE_CUBE_UV)
vec3 fromDial(vec3 r, vec3 light){ // r: the mirrored direction, in the watch
  if(uPlane.z<=0.||r.z>-.02||vSoft.z<.004||vSoft.z>1.4) return light; vec2 h=vSoft.xy-r.xy*(vSoft.z/r.z);
  float e=uPlane.y>1.5?uPlane.x+min(max(abs(h.x)-13.6,abs(h.y)-12.),max(abs(h.x)-10.9,abs(h.y)-15.6)):mix(length(h),max(max(abs(h.x),abs(h.y)),(abs(h.x)+abs(h.y))*.70711),uPlane.y), on=smoothstep(uPlane.x+.12,uPlane.x-.12,e)*smoothstep(-.02,-.12,r.z); vec3 up=normalize(vec3(r.xy,-r.z)*mat3(uSoftIn));
  light=mix(light,textureCubeUV(envMap,envMapRotation*up,.42).rgb*envMapIntensity*uDialC*uPlane.z,on); if(uGlow>0.) light+=uGlow*on*LUME*.75*lit(h)*smoothstep(.30,-.10,min(paint(h),hands(h))); return light; }
// a lit panel with straight edges in the direction C, moved and half as big as w says; k: how soft its edge is
float panel(vec3 q, vec3 C, vec4 w, float k){ C=normalize(C); vec3 X=normalize(vec3(C.z,0.,-C.x)); vec2 b=abs(vec2(dot(q,X),dot(q,cross(C,X)))/max(dot(q,C),1e-3)-w.xy)-w.zw; return step(0.,dot(q,C))*smoothstep(k,-k,b.x)*smoothstep(k,-k,b.y); }
void softMetal(vec3 V, vec3 N, vec3 G, float ro, inout vec3 radiance, inout vec3 even){
  vec3 W=reflect(-V,N), R=inverseTransformDirection(W,viewMatrix), r=normalize(mat3(uSoftIn)*R), n=normalize(mat3(uSoftIn)*inverseTransformDirection(N,viewMatrix)), g=normalize(mat3(uSoftIn)*inverseTransformDirection(G,viewMatrix)); vec3 light=vec3(0.);
  if(gW>0.){ vec3 T=normalize(cross(gG,N)); vec3 near=vSoft*gN*mat3(uSoftIn); float s=0., ro4=pow4(ro), m1=clamp(roughnessToMip(ro),cubeUV_m0,CUBEUV_MAX_MIP), m0=floor(m1); m1-=m0; for(int i=-FAN;i<=FAN;i++){ float a=float(i)/float(FAN), w=exp(-1.6*a*a); vec3 q=normalize(N+T*a*gW*.62), d=envMapRotation*(inverseTransformDirection(normalize(mix(reflect(-V,q),q,ro4)),viewMatrix)+near); light+=w*mix(bilinearCubeUV(envMap,d,m0),bilinearCubeUV(envMap,d,m0+1.),m1); s+=w; } light*=envMapIntensity/s; } else light=gN>0.?textureCubeUV(envMap,envMapRotation*(R+vSoft*gN*mat3(uSoftIn)),ro).rgb*envMapIntensity:getIBLRadiance(V,N,ro);
  vec2 see=softLight(vSoft,g,n,r,mix(8.,4.,clamp(ro*1.6+gW,0.,1.))); if(uCard.w>0.) see=mix(vec2(1.),see,.25); else see=mix(vec2(1.),see,gQ); if(gBox>0.){ vec3 q=R+vSoft*gN*mat3(uSoftIn); float k=.008+ro*(ro<.2?.14:.6); light+=gBox*(panel(q,vec3(.12,.72,.68),vec4(0.,-.065,.55,.235),k)+.30*panel(q,vec3(-.93,.02,.36),vec4(0.,0.,.16,.21),k)); if(gBox>9.) light+=gBox*(.50*panel(q,vec3(-.6,.76,0.),vec4(0.,0.,.19,.42),k)+.36*panel(q,vec3(-.93,.02,.36),vec4(-.22,-.2,.14,.2),k)+.32*panel(q,vec3(.4,.15,.88),vec4(0.,0.,.11,.5),k)); /* on a polished slope the edge of a lamp is a clean line */ }
  vec3 e=getIBLIrradiance(N); light=light*mix(see.y,see.x*see.x,gS)*(1.+.3*gK)+(e*RECIPROCAL_PI*.3*(1.-see.y)+uCard.x*envMapIntensity*smoothstep(uFrom.w,1.,dot(W,uFrom.xyz))*(1.+.5*gK))*see.x; float most=uCard.y; if(uSteel.x>1.&&uDeep>0.){ float l=dot(light,vec3(.21,.72,.07)); light=mix(vec3(l),light,uSteel.z)*(1.+.2*gK)*pow(l/uSteel.y+1e-4,(uSteel.x-1.)*uDeep)+.028*see.x; /* what the watch's own parts and the ground send back: never black */ most=uSteel.w; } if(most>0.){ float l=max(light.r,max(light.g,light.b)), k=most*.5; if(l>k) light*=(k+k*(1.-exp(1.-l/k)))/l; } if(uGilt>.5&&gN>0.) light*=mix(vec3(1.17,.91,.66),vec3(1.,1.03,1.08),smoothstep(.1,1.8,light.r)); /* gold beside gold: its shade is deep and brown, and where it shines it is pale */ radiance+=fromDial(r,light); even+=e*see.x; }
#endif
`;
// the spill, on whatever lies under the glass. The dial is lacquered, so it also shows the paint once more, dimly: by way of the underside of the glass
const SPILL = `
if(uGlow>0.&&vSoft.z>-.5&&vSoft.z<1.35){ float r=length(vSoft.xy); if(r<17.9){ float s=spill(vSoft.xy)*(r>15.75?.35:vSoft.z>.05?.3+.4*n2(vSoft.xy*1.7):1.); totalEmissiveRadiance+=uGlow*LUME*s*(diffuseColor.rgb*.55+.012); if(vSoft.z<.05){ vec3 E=mat3(uSoftIn)*inverseTransformDirection(normalize(vViewPosition),viewMatrix); totalEmissiveRadiance+=uGlow*LUME*.007*smoothstep(.55,-.50,paint(vSoft.xy-E.xy/max(E.z,.2)*2.1)); } } }`;
const V = new THREE.Vector3(), M4 = new THREE.Matrix4();
export class Watch {
  #canvas; #r; #scene = new THREE.Scene(); #cam = new THREE.PerspectiveCamera(20, 1, 10, 900); #w = new THREE.Group(); #m = new THREE.Group(); #g = {}; #mat = {}; #lines = []; #letter; #inkA = { value: 0 }; #inkB = { value: 0 }; #now;
  #u = { uWipe: { value: new THREE.Vector2(1e4, 1) }, uCoil: { value: 0 }, uPat: { value: 0 }, uGilt: { value: 0 }, uHoles: { value: 0 }, uGlow: { value: 0 }, uLit: { value: new Float32Array(14).fill(1) }, uHands: { value: new THREE.Vector4(0, 1, 0, 1) }, uPlane: { value: new THREE.Vector3() }, uDialC: { value: new THREE.Color() }, uSteel: { value: new THREE.Vector4() } };
  #soft; #skies = new Map(); #fresh = true; #fan;
  #asleep = false; #p = 0; #v = 0; #d = 0; #to = [0, 0]; #model = 0; #trip = null; #wave = null; #waves = null; #late = false; #in = null; #over = 1; #odd = false; #turns = null; #behind = false; #jump = 0; #walk; #photo; #view; #varied = false; #time = 0; #look = { ...FIRST.look }; #place = [0, 0, 1]; #pose = null; #drag = false; #pull = [0, 0]; #held = null;
  #dark = DUSK; #wish = DUSK; #beat = 0.5; #spin = 0; #clock = SHOWN; #stale = false; #lean = [0, 0]; #away = new THREE.Vector3(); #aim = [0, 0]; #level = null; #last = 0; #raf = 0; #timer = 0; #size = null; #rt; #lens; #half; #corners; #cap = 1; #most = REST; #still = false; #low = 1; #slow = 0; #flow = false; #moved = 0; #at = pad([0, 0, 28.5]); #seen = true; #dead = false; #box = null; #later = new THREE.Group(); #warmed = new Set(); whole = false; space = null; #off = []; #line; #list; #tools; #calm = matchMedia('(prefers-reduced-motion: reduce)');

  // v: the room to begin in, 0 to 3. space: Orbit from orbit.js, and the watches fly instead of standing in their rooms. line: LINE from space-line.js, the watches that do; the two come together. asleep: behind a loading screen, until wake()
  constructor(canvas, { quality = 'auto', v = 0, space = null, line = null, asleep = false } = {}) {
    this.#asleep = asleep;
    if (!space !== !line) throw new TypeError('In space it needs both, space and line'); this.#line = line; this.#list = line?.watches ?? WATCHES; this.#tools = tools(line ?? POST); if (line) { for (const k in line.looks) Object.assign(LOOKS[k], line.looks[k]); Object.assign(CASES, line.cases); Object.assign(this.#u, line.uniforms); }
    this.#canvas = canvas; this.#v = this.#to[0] = Math.round(v); this.#model = this.#v; this.#look = { ...this.#list[this.#v].look };
    const r = this.#r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' }), phone = matchMedia('(pointer: coarse)').matches || min(innerWidth, innerHeight) < 500;
    this.#cap = quality === 'low' ? 1 : 2; this.#most = phone ? SMALL : REST; r.toneMapping = THREE.NeutralToneMapping; r.localClippingEnabled = true; r.debug.checkShaderErrors = location.hash === '#shaders'; /* the reports: each stops the page until the graphics card has done everything before it. For us, at index.html#shaders */ r.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id); // the nearest first: three goes by material, and then the whole movement is lit before the dial covers it
    // the scene is drawn here first, smoothed and with its depth, and the lens puts it on the page. isXRRenderTarget: three writes finished colours, as it does on the canvas
    const t = this.#rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, colorSpace: THREE.SRGBColorSpace, depthTexture: new THREE.DepthTexture(4, 4) }); t.isXRRenderTarget = t.scissorTest = true; t.texture.internalFormat = 'RGBA8';
    const half = this.#half = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); half.scissorTest = true;
    this.#fan = phone ? 1 : 2; const uniforms = { tC: { value: t.texture }, tD: { value: t.depthTexture }, tA: { value: half.texture }, uK: { value: new THREE.Vector4() }, uPart: { value: new THREE.Vector2(1, 1) }, uPx: { value: new THREE.Vector2() }, uMost: { value: 1 }, uTan: { value: new THREE.Vector4() }, uReach: { value: 1 } };
    const over = (TAPS, fragmentShader) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ defines: { TAPS }, uniforms, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false })); o.frustumCulled = false; return o; };
    this.#corners = over(phone ? 4 : 7, CORNERS); this.#lens = over(phone ? 16 : 26, LENS); Object.assign(this.#lens.material, { blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor }); /* for the moment two watches are drawn one over the other */
    this.#walk = new (space ?? Walk)(r, { slices: g => this.#slices(g, this.#breath), told: () => this.#ask(), heat: async o => { await this.#compile(o); await this.#slices(this.#warm([], o)); } }); this.#scene.add(this.#walk.root); this.#walk.size(canvas.clientWidth || 1, canvas.clientHeight || 1); this.space = space ? this.#walk : null;
    this.#soft = new SoftLight(THREE, { renderer: r, scene: this.#scene, root: this.#w, directions: phone ? 10 : 16, tile: 512, every: 1 });
    this.ready = this.#build(); this.full = this.ready.then(() => this.#rest()); this.full.catch(() => {}); // whoever needs the whole watch waits for `full`
  }

  // ---- a metal, or anything else that stands in the light
  #metal(color, rough = 0.2, finish = 'polished', o = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 1, side: o.side ?? THREE.FrontSide, ...o.more }), card = m.userData.card = new THREE.Vector4(...(o.card || [0, 0, 0, 0])), own = this.#line?.work[finish], // a finish of the line, which takes the light of the paint in its own way
       mid = new THREE.Vector2(...(o.mid || [0, 0])), u = this.#u;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u, this.#soft.uniforms, { uMid: { value: mid }, uCard: { value: card }, uDeep: { value: o.deep ?? 0 }, uFrom: { value: new THREE.Vector4(...(o.from || [-0.37, 0.58, 0.726, -0.7])) } }, o.uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vP; varying vec3 vN0; varying float vWy; varying vec2 vStrap; varying float vSeed; uniform float uCoil;${finish === 'cord' ? ' varying vec3 vCord; uniform float uGilt;' : ''} ${this.#soft.vertex} attribute vec3 own;${finish === 'leather' ? '\nattribute vec2 along;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vP=own; vN0=normal; vStrap=${finish === 'leather' ? 'along' : 'vec2(0.)'}; ${o.coil ? 'float ck=uCoil*(1.-smoothstep(.6,2.7,length(transformed.xy))); transformed.xy=mat2(cos(ck),sin(ck),-sin(ck),cos(ck))*transformed.xy;' : ''}${finish === 'cord' ? 'vCord=transformed; transformed.xz*=1.+.45*uGilt;' : ''}
          vec4 wq=vec4(transformed,1.); vSeed=0.;
          #ifdef USE_INSTANCING
          wq=instanceMatrix*wq; vSeed=float(gl_InstanceID+1);
          #endif
          wq=modelMatrix*wq; vWy=wq.y; vSoft=(uSoftIn*wq).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n' + (finish === 'cord' ? 'varying vec3 vCord;\n' : '') + (own?.pars ?? '') + this.#tools + `\n#define FAN ${this.#fan}\n` + this.#soft.glsl + LIGHT)
        .replace('#include <lights_fragment_maps>', `#if defined(USE_ENVMAP)&&defined(ENVMAP_TYPE_CUBE_UV)
softMetal(geometryViewDir,normal,nonPerturbedNormal,material.roughness,radiance,iblIrradiance);
#endif`)
        .replace('void main() {', 'void main() {\n if((vWy-uWipe.x)*uWipe.y>0.) discard;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (own?.glsl ?? WORK[finish]) + (own || finish === 'lume' || finish === 'leather' ? '' : SPILL))
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + (finish === 'leather' ? '{ reflectedLight.indirectSpecular*=1.-gCut; float e=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); reflectedLight.indirectDiffuse*=1.+1.6*e*e*e; /* inside the loop a sliver of sun gets past the case: on calf it glows, it does not flash */ if(uPat<.5&&vSoft.z<-6.){ float l=dot(reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular,vec3(.33)), c=(.05+.22*max(l-.05,0.))/max(l,.05); reflectedLight.indirectDiffuse*=c; reflectedLight.indirectSpecular*=c; } }' : ''))
        .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(.85,.66,.32),smoothstep(.22,0.,abs(vWy-uWipe.x)));\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'wrenfold-' + finish + (o.coil ? '-coil' : '');
    return m;
  }
  #mesh(geometry, material, parent, at) { const m = new THREE.Mesh(geometry, material); m.castShadow = true; if (at) m.position.set(...at); parent?.add(m); return m; }
  // `case-round`, `crown-octagon`: one of several, and #paint says which. Until then it is hidden: the page may be open already, and a frame between two pieces of this work showed all four watches in one
  #group(name, parent, at = [0, 0, 0]) { const o = this.#g[name] = new THREE.Group(); o.visible = !name.includes('-'); o.position.set(...at); o.userData.at = at; parent.add(o); return o; }

  // The work is cut into short pieces, so the page can scroll and paint in between. Every `yield` below is a place to stop
  async #slices(work, wait = pause) { let t = performance.now(); for (const _ of work) if (performance.now() - t > 7) { await wait(); if (this.#dead) throw new Error('Taken apart'); t = performance.now(); } }
  #calf(small) { const load = (f, colour) => texture(file(`leather_${f}${small}.webp`)).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; }).catch(() => null); return Promise.all([load('tone', true), load('normal'), load('rough')]); }
  // Every file is asked for before its turn comes: at once what the first picture shows, then the others in the order in which the page makes them
  #order() {
    const v = this.#v, w = this.#walk, line = this.#line, calf = small => ['tone', 'normal', 'rough'].map(f => `leather_${f}${small}.webp`), [next, ...far] = [...this.#list.keys()].filter(i => i !== v).sort((a, b) => abs(a - v) - abs(b - v));
    if (line) early(['studio.webp', ...line.files(v), ...w.files(v)], w.files(-1), [next, ...far].flatMap(line.files), ...[next, ...far].map(i => w.files(i)));
    else early(['studio.webp', 'yard-view.webp', 'night-view.webp', 'lamplighter-view.webp', ...calf('_first'), ...w.files(v)], w.files(next), calf(''), ...far.map(i => w.files(i)));
  }
  // First what the opening picture shows: case, dial, hands and strap. A missing file costs some beauty, not the page
  async #build() {
    this.#order(); const light = f => texture(file(f)).then(t => { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; }).catch(() => null), photo = light('studio.webp'), view = this.space ? null : light('yard-view.webp'), tunnel = this.space ? null : light('night-view.webp'), square = this.space ? null : light('lamplighter-view.webp'), calf = this.space ? [] : this.#calf('_first');
    await document.fonts.load('500 40px "Ysabeau"', 'Wrenfold 0123456789').catch(() => null);
    const s = this.#scene, W = this.#w; s.add(W); W.add(this.#m, this.#later); this.#m.rotation.y = PI; this.#m.position.z = -3; // the top of the mainplate lies 3 behind the dial, which leaves 1 under the dial for the motion work
    this.#materials(); this.#soft.depth.clippingPlanes = this.#mat.crystal.clippingPlanes;
    for (const n of LATER) { const o = this.#g[n] = new THREE.Group(); o.userData.at = [0, 0, 0]; } this.space?.know(this.#g); // empty places, until the parts are made
    if (this.#line) this.#bare(); else { await this.#slices(this.#front()); await this.#slices(this.#casing()); await this.#slices(this.#weld([W])); }
    const [map, normalMap, roughnessMap] = await calf; Object.assign(this.#mat.leather, { map, normalMap, roughnessMap }); this.#photo = await photo; this.#view = { yard: await view, night: await tunnel, lamplighter: await square }; this.#lit(this.#v); await pause(); if (this.#line) await this.#make(this.#v); else if (this.#v) await this.#slices(this.#variants()); await this.#walk.first(this.#v);
    this.#paint(this.#colours(this.#look)); await this.#compile(); await this.#slices(this.#warm()); this.#fit(); this.#shoot(this.#size, this.#place, this.#asleep ? TINY : 1); this.#events(); if (this.#line) this.#early();
  }
  // Then, while the visitor reads the first words, the movement, the motion work, the drawing and the fine leather
  async #rest() {
    await pause(); if (this.#line || !this.#varied) { if (this.#line) for (const i of this.#list.keys()) await this.#make(i); else await this.#slices(this.#variants()); await this.#compile(); await this.#slices(this.#warm()); this.#varied = true; } this.#ask(); await this.#walk.tend(this.#to[0]); this.#lit(4); await pause(); await this.#slices(this.#movement()); await this.#slices(this.#motion()); await this.#slices(this.#weld([this.#m, this.#later])); if (!this.#line) await this.#slices(this.#drawing()); // in space nothing is drawn, and nothing is of calf
    const calf = this.#line ? [] : await this.#calf(''), leather = this.#mat.leather; await this.#compile(); await this.#slices(this.#warm(calf));
    ['map', 'normalMap', 'roughnessMap'].forEach((n, i) => { if (calf[i] && leather[n]) { leather[n].dispose(); leather[n] = calf[i]; } });
    this.whole = true; this.#ask(); await this.#slices(this.#walk.letters(), this.#breath); for (const n of this.#list.keys()) { await this.#breath(); if (this.#dead) return; this.#lit(n); } this.#ask(); await this.#walk.ahead(); // the names and the reflections of the rooms still to come
  }

  // ---- the line of Space makes its own watches, in the same empty places, with the same few tools
  #bare() {
    const W = this.#w, S = TRAIN.fourth.at; this.#letter = caster('500 180px Ysabeau, sans-serif'); for (const n of ['dial', 'hour', 'minute', 'case', 'top', 'tips', 'back', 'strapA', 'strapB']) this.#group(n, W); this.#group('second', W, [...S, 0]).userData.quiet = true; this.#group('crown', W, [0, 0, this.#m.position.z - WINDING.stem.z]);
  }
  async #make(i) {
    const line = this.#line, fresh = []; if (this.#g['case-' + line.watches[i].look.case]) return; // it is made already
    const kit = { mat: this.#mat, cast: this.#letter, file, group: (n, home) => { const o = this.#group(n, this.#g[home]); o.visible = false; fresh.push(o); return o; }, metal: (n, ...a) => this.#mat[n] = this.#metal(...a), mesh: (...a) => this.#mesh(...a), screw: (...a) => this.#screw(...a), glass: (...a) => this.#glass(...a), tube: (...a) => this.#tube(...a), knob: (n, ...a) => { this.#knob(n, ...a); fresh.push(this.#g['crown-' + n]); } };
    await this.#slices(line.make(kit, i, await line.load(kit, i))); this.#g.second.traverse(q => { q.userData.quiet = true; }); await this.#slices(this.#weld(fresh)); this.#g.second.traverse(q => { q.userData.quiet = true; }); if (this.#now) this.#paint(this.#now);
  }

  #materials() {
    const k = (...a) => this.#metal(...a), soft = { metalness: 0 };
    this.#mat = {
      floor: k(SILVER, 0.3, 'perlage'), plate: k(SILVER, 0.44, 'frosted'), bridge: k(SILVER, 0.2, 'stripes'), edge: k(0xe2dfd8, 0.1), brass: k(BRASS, 0.22, 'turned'), brassEdge: k(0xefcb80, 0.14),
      steel: k(STEEL, 0.12), grain: k(STEEL, 0.24, 'grain'), ratchet: k(STEEL, 0.2, 'sunray'), blue: k(BLUE, 0.2, 'turned'), coil: k(0x2a55c8, 0.25, 'polished', { coil: true, side: THREE.DoubleSide }), gold: k(GOLD, 0.12),
      ruby: k(RUBY, 0.05, 'ruby', { more: { metalness: 0, emissive: 0x200006 } }), dark: k(0x0a0d16, 0.6, 'polished', { more: { metalness: 0.2 } }),
      dial: k(0xffffff, 0.34, 'dial', { more: { metalness: 0.9 } }), sub: k(0xffffff, 0.3, 'seconds', { mid: TRAIN.fourth.at, more: { metalness: 0.9 } }), hands: k(BLUE, 0.13, 'polished', { card: [0.72, 1.1, 0.012, 7], from: [-0.08, 0.68, 0.73, -0.52], deep: 0.8 }), print: k(0xffffff, 0.8, 'polished', { more: { metalness: 0 } }), marks: k(STEEL, 0.1, 'polished', { card: [0.95, 1.2, 0.03, 11.5], deep: 0.8 }),
      ray: k(STEEL, 0.22, 'sunray', { card: [0.2, 0, 0, 0], deep: 0.8 }), insert: k(0x070c1a, 0.2, 'polished', { more: { metalness: 0.3 } }), lume: k(0xc9d8c6, 0.7, 'lume', { more: { metalness: 0, emissive: 0x1c3a34 } }), sapphire: k(0x17349e, 0.05, 'polished', { more: { metalness: 0.25 } }),
      caseTop: k(STEEL, 0.05, 'polished', { card: [0.13, 1, 0.012, 0], deep: 1 }), caseSide: k(STEEL, 0.24, 'turned', { card: [0.12, 0, 0, 0], deep: 0.7 }), satin: k(STEEL, 0.26, 'satin', { deep: 0.8 }), inner: k(STEEL, 0.3, 'turned'), leather: k(0xffffff, 0.95, 'leather', { side: THREE.DoubleSide, more: { ...soft, normalScale: new THREE.Vector2(0.8, 0.8) } }), links: k(STEEL, 0.25, 'satin', { card: [0, 1.5, 0, 0], deep: 0.8 }), linkEdge: k(STEEL, 0.07, 'polished', { deep: 1 }), keeper: k(0xffffff, 0.62, 'polished', { card: [0, 0, 0, -1], more: soft }), thread: k(0xffffff, 0.7, 'cord', { more: soft }),
      // sapphire adds its reflections and nothing else. It is coated against glare, as on a real watch, so they stay faint
      crystal: new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.02, metalness: 0, ior: 1.77, specularIntensity: 0.24, specularColor: 0xe7e7e7, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, clippingPlanes: [new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e4)] }),
    };
  }

  // ---------------------------------------------------------------- the movement
  #jewel(parent, [x, y], z, r = 0.62, cap = false) { // a hole jewel with its oil cup, or the cap over it, on which the balance runs
    const m = this.#mat; if (cap) { this.#mesh(turned([[r, z - 0.3], [r, z - 0.04], [r * 0.9, z + 0.02], [r * 0.5, z + 0.05], [0, z + 0.06]], 64), m.ruby, parent, [x, y, 0]); return; } this.#mesh(turned([[r * 0.24, z - 0.3], [r, z - 0.3], [r, z - 0.03], [r * 0.9, z + 0.02], [r * 0.62, z], [r * 0.5, z - 0.05], [r * 0.38, z - 0.12], [r * 0.3, z - 0.2], [r * 0.24, z - 0.3]], 64), m.ruby, parent, [x, y, 0]);
  }
  #screw(parent, [x, y], z, turn = 0.6, r = 0.78, metal = this.#mat.blue) { // the head is two halves with a real slot between them
    const m = this.#mat, a = Math.asin(0.15), half = Array.from({ length: 25 }, (_, i) => { const t = mix(a, PI - a, i / 24); return [r * cos(t), r * sin(t)]; });
    this.#mesh(turned([[0, z - 0.4], [r, z - 0.4], [r, z - 0.02], [0, z - 0.02]], 48), m.dark, parent, [x, y, 0]);
    for (const k of [0, PI]) this.#mesh(slab([half], z - 0.1, z + 0.14, 0.055), metal, parent, [x, y, 0]).rotation.z = turn + k;
  }
  *#movement() {
    const M = this.#m, m = this.#mat, T = TRAIN, lines = this.#lines, grp = (n, at) => this.#group(n, M, at && [...at, 0]), both1 = [m.grain, m.steel], B = T.balance.at;
    // the mainplate: a grained floor, and a frosted top with the hollows cut out of it
    const V = WINDING, slot = bar(V.pinion.x, -1.55, V.pinion.x, 1.55, 0.42), plate = grp('plate'), land = join(0.2, cut(0.3, disc(0, 0, 15), disc(...T.barrel.at, 7.15), disc(...B, 5.35), disc(0, 0, 5.7), disc(...T.fourth.at, 4.5)), disc(...T.third.at, 1), disc(...T.escape.at, 1), bar(...T.escape.at, ...T.fork.at, 0.85)), hollow = outline(cut(0.02, land, slot), 15.4, 0.1), through = outline(slot, 11, 0.08)[0]; through.hole = true; yield;
    this.#mesh(slab([ring(14.98, 220), through], -1.6, -0.55, 0.12), [m.floor, m.edge], plate); this.#mesh(slab(hollow, -0.56, 0, 0.12), [m.plate, m.edge], plate);
    yield; for (const [k, z] of [['centre', -0.48], ['third', 0.06], ['fourth', -0.48], ['escape', 0.06], ['fork', 0.06], ['balance', -0.48]]) this.#jewel(plate, T[k].at, z, 0.62, k === 'balance');
    yield; { const u = new THREE.Group(); u.rotation.y = PI; plate.add(u); for (const k of JEWELS.plate.slice(1)) this.#jewel(u, [-T[k].at[0], T[k].at[1]], 1.64, 0.62, k === 'balance'); } // the same arbors, seen from the dial
    yield; this.#mesh(turned([[0, -0.45], [1.5, -0.45], [1.5, -0.6]].reverse(), 40), m.steel, plate, [...T.barrel.at, 0]);

    const wheel = (name, N, mod, z, thick, arms, hub, w) => { const l = [teeth(N, mod), ...windows(arms, hub, N * mod / 2 - mod * 1.2 - 0.62, w)]; this.#mesh(slab(l, z, z + thick, 0.035), [m.brass, m.brassEdge], this.#g[name]); lines.push([l, name]); };
    const pinion = (name, mesh, z0, z1) => { this.#mesh(slab([teeth(T[name].leaves, mesh.m)], z0, z1, 0.04, 0.6), both1, this.#g[name]).rotation.z = mesh.leaf; };
    // lo and hi: the pivots, which end in the jewels
    const arbor = (name, z0, z1, r = 0.32, lo = z0, hi = z1) => { this.#mesh(turned([[0, lo], [0.12, lo], [0.12, hi - 0.03], [0.09, hi], [0, hi]], 20), m.steel, this.#g[name]); return this.#mesh(turned([[0, z0], [r * 0.6, z0], [r * 0.6, z0 + 0.25], [r, z0 + 0.3], [r, z1 - 0.3], [r * 0.6, z1 - 0.25], [r * 0.6, z1], [0, z1]], 24), m.steel, this.#g[name]); };
    yield; const drum = [teeth(80, MESH[0].m)], barrel = grp('barrel', T.barrel.at); this.#mesh(slab(drum, 0.42, 0.85, 0.04), [m.brass, m.brassEdge], barrel); lines.push([[...drum, ring(6)], 'barrel']);
    yield; this.#mesh(turned([[6.02, 0.8], [6.02, 1.9], [5.9, 2.02], [5.35, 2.02], [5.3, 1.94], [1.5, 1.94], [1.45, 2.05], [0.8, 2.05], [0.8, 2.25], [0, 2.25]], 160), m.brass, barrel);
    yield; grp('centre', T.centre.at); wheel('centre', 80, MESH[1].m, 0.08, 0.2, 5, 1.25, 0.62); pinion('centre', MESH[0], 0.34, 1.0); arbor('centre', -1.7, 2.8, 0.5, -1.7, 3.14);
    yield; grp('third', T.third.at); wheel('third', 75, MESH[2].m, 0.86, 0.18, 5, 0.95, 0.5); pinion('third', MESH[1], 0.05, 0.7); arbor('third', 0, 1.7, 0.32, -1.66, 2.02);
    yield; grp('fourth', T.fourth.at); wheel('fourth', 80, MESH[3].m, 1.16, 0.17, 5, 0.9, 0.46); pinion('fourth', MESH[2], 0.72, 1.12); arbor('fourth', -2.95, 1.7, 0.32, -2.95, 2.02); // long enough to reach the small seconds hand
    yield; const club = [escape(CLUB), ...windows(4, 0.5, 1.4, 0.26)]; this.#mesh(slab(club, 0.5, 0.72, 0.03, 0.9), both1, grp('escape', T.escape.at)).rotation.z = PHASE; pinion('escape', MESH[3], 1.02, 1.4); arbor('escape', 0.08, 1.7, 0.24, -1.66, 2.02); lines.push([club, 'escape']);

    const SET = { balance: 1.02, centre: 0.66, third: 0.66, fourth: 0.66, escape: 0.34, fork: 0.42 }; // the jewels, smaller for the light parts
    // the bridges stand on feet, under their screws
    const bridge = (name, f, z0, z1, screws, jewels, b = 0.2) => {
      const G = grp(name), loops = outline(cut(0.02, f, ...screws.map(q => disc(...q, 0.95)), ...jewels.map(q => disc(...T[q].at, SET[q] * 1.18))), 15.2, 0.08);
      this.#mesh(slab(loops, z0, z1, b), [m.bridge, m.edge], G); lines.push([loops, name]);
      screws.forEach((q, i) => { this.#screw(G, q, z1 - 0.06, 0.6 + i * 1.1); this.#mesh(turned([[1.2, 0.01], [1.2, z0 + 0.02]], 40), m.edge, G, [...q, 0]); });
      jewels.forEach(q => this.#jewel(G, T[q].at, z1 - 0.05, SET[q], q === 'balance')); return G;
    };
    const trim = disc(0, 0, 14.4);
    yield; bridge('trainBridge', both(0.3, trim, join(0.6, join(1.6, bar(-13, -5.6, ...T.third.at, 1.5), bar(...T.third.at, ...T.fourth.at, 1.35), bar(...T.fourth.at, -2.6, -13.4, 1.5)), bar(-2, -11.6, 4.5, -10.4, 0.62), bar(4.5, -10.4, ...T.escape.at, 0.42), disc(...T.escape.at, 0.78))), 1.5, 2.08, [[-12.1, -5.3], [-2.4, -12.4]], ['third', 'fourth', 'escape'], 0.12);
    yield; const bb = bridge('barrelBridge', cut(0.8, both(0.5, trim, join(2.2, (x, y) => (1.5 + 0.16 * x - y) / 1.013, disc(0, 0, 1.9), disc(...V.second.at, 3.3))), disc(...B, 5.7), disc(...V.second.at, 2.46), slot), 2.42, 3.2, [[-12.6, 4.6], [-5.6, 11.9], [10.6, 7.9]], ['centre']);
    yield; { const map = picture(1024, 512, x => { x.fillStyle = '#3a2c12'; x.textAlign = 'center'; x.font = '500 235px Ysabeau, sans-serif'; x.fillText('Wrenfold', 512, 235); x.font = '500 150px Ysabeau, sans-serif'; x.fillText('London', 512, 420); });
      const o = this.#mesh(new THREE.PlaneGeometry(6.6, 3.3), new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), bb, [9.0, 4.6, 3.21]); o.castShadow = false; }
    yield; bridge('forkBridge', join(0.8, bar(...T.fork.at, 8.35, -5.3, 0.56), bar(8.35, -5.3, 8.2, -8, 0.56), disc(7.9, -8.2, 1.05)), 1.02, 1.42, [[7.9, -8.3]], ['fork'], 0.09);
    // on the barrel bridge: two crown wheels take the turn of the stem to the ratchet wheel, and that winds the spring
    yield; const winding = grp('winding'), keyless = grp('stem'), flat = (w, r) => { const l = teeth(w.N, V.m); this.#mesh(slab([l], 3.24, 3.58, 0.06), [m.ratchet, m.steel], winding, [...w.at, 0]).rotation.z = w.turn; this.#screw(winding, w.at, 3.62, 1.1 + w.turn, r); lines.push([[l.map(([x, y]) => [x * cos(w.turn) - y * sin(w.turn), x * sin(w.turn) + y * cos(w.turn)])], 'winding', w.at]); };
    yield; flat(V.ratchet, 1.35); flat(V.first, 1); flat(V.second, 1);
    // the second one has cogs underneath, over the winding pinion. It sits in the bridge, on a floor with a post
    yield; const [x2] = V.second.at, seat = slab(outline(cut(0.02, disc(x2, 0, 2.9), slot), 11, 0.08), 2.43, 2.68, 0.03); this.#mesh(seat, [m.bridge, m.edge], bb); this.#mesh(turned([[1.1, 2.6], [1.1, 3.22], [0, 3.22]], 40), m.steel, bb, [x2, 0, 0]);
    const cog = slab([[[0.15, 0.36], [-0.15, 0.36], [-0.11, 0], [-0.06, -0.137], [0.06, -0.137], [0.11, 0]]], V.cogs.r - 0.21, V.cogs.r + 0.2, 0.02), cogs = new THREE.InstancedMesh(cog, [m.steel, m.steel], 30), M4 = new THREE.Matrix4();
    for (let i = 0; i < 30; i++) { const a = V.second.turn + i / 30 * TAU; cogs.setMatrixAt(i, M4.set(-sin(a), 0, cos(a), x2, cos(a), 0, sin(a), 0, 0, 1, 0, V.cogs.z, 0, 0, 0, 1)); } cogs.castShadow = true; winding.add(cogs);
    yield; this.#mesh(turned([[V.cogs.r - 0.21, 3.26], [V.cogs.r - 0.21, 3.05], [V.cogs.r + 0.2, 3.05], [V.cogs.r + 0.2, 3.26]], 80), m.steel, winding, [x2, 0, 0]);
    // the stem with its pinion, lying along the plate between two bearings
    yield; const S = V.stem, lying = (g, x, turn, mat) => this.#mesh(g, mat, keyless, [x, 0, S.z]).rotation.set(0, PI / 2, turn); lying(slab([teeth(V.pinion.N, V.pinion.m)], -0.27, 0.27, 0.04, 0.6), V.pinion.x, V.pinion.turn, both1);
    lying(turned([[0, S.to], [S.r, S.to], [S.r, S.from - 0.4], [0.26, S.from - 0.36], [0.26, S.from], [0, S.from]], 32), 0, 0, m.steel); lying(turned([[0, 0], [0.85, 0], [0.85, 0.3], [0, 0.3]], 32), V.pinion.x - 0.57, 0, m.steel);
    // the sliding pinion on the square of the stem, with a groove for the yoke. Pulled in, its teeth meet the setting wheel, which goes through the plate to the minute wheel
    yield; { const { N, m: k, from, to } = V.slide, r = N * k / 2; for (const x of [from + 0.12, to - 0.12]) lying(slab([teeth(N, k)], -0.12, 0.12, 0.03, 0.6), x, 0, both1); lying(turned([[0, from], [r * 0.72, from], [r * 0.72, to], [0, to]], 32), 0, 0, m.steel); }
    yield; this.#mesh(slab([teeth(V.setting.N, V.slide.m)], 0.04, 0.24, 0.03, 0.6), both1, plate, [...V.setting.at, 0]);
    yield; for (const [x, w, d, z, h, home] of [[-6.95, 0.4, 1, 0.76, 2.45, bb], [-13, 1.5, 2.2, -0.02, S.z + 0.75, plate]]) this.#mesh(slab([[[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]], z, h, 0.08), [m.plate, m.edge], home, [x, 0, 0]);
    // the click lets the ratchet wheel go one way only, its spring presses it into the teeth
    yield; this.#mesh(slab(outline(V.click.shape, 4.8, 0.05), 3.24, 3.55, 0.05), [m.ratchet, m.steel], winding, [...V.click.at, 0]); this.#screw(winding, V.click.at, 3.6, 2, 0.5);
    yield; { const at = [8.7, 10.1], run = [[0, 0], [-0.75, -1.05], [-1.7, -1.45], [-2.55, -1.1], [-2.86, -0.55]], f = join(0.12, disc(0, 0, 0.62), ...run.slice(1).map((p, i) => bar(...run[i], ...p, 0.09))); this.#mesh(slab(outline(f, 3.4, 0.04), 3.24, 3.46, 0.03), both1, winding, [...at, 0]); this.#screw(winding, at, 3.52, 0.4, 0.42); }

    // the lever with its two pallets, the balance with its spring, and the cock over them
    yield; const F = T.fork.at, dir = FORK.dir, fork = grp('fork', F); this.#mesh(slab(outline(FORK.lever, 3, 0.03), 0.5, 0.72, 0.03), both1, fork); this.#mesh(slab(outline(FORK.dart, 3, 0.03), 0.24, 0.52, 0.02), both1, fork); // the lever, and the guard pin under its notch
    yield; for (const [x, y] of FORK.pins) this.#mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.32, 14), m.steel, plate, [F[0] + x * cos(dir) - y * sin(dir), F[1] + x * sin(dir) + y * cos(dir), 0.1]).rotation.x = PI / 2; // two banking pins stop it
    yield; for (const l of FORK.stones) this.#mesh(slab([[...l].reverse()], 0.47, 0.77, 0.02), [m.ruby, m.ruby], fork);
    yield; arbor('fork', 0.08, 1.1, 0.2, -1.66, 1.36);
    yield; const bal = grp('balance', B), rim = [ring(4.55, 160), ...windows(3, 0.85, 3.95, 0.5)], a0 = dir + PI; this.#mesh(slab(rim, 2.2, 2.62, 0.07), [m.brass, m.brassEdge], bal); lines.push([rim, 'balance']);
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; this.#mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 16), m.gold, bal, [4.68 * cos(a), 4.68 * sin(a), 2.41]).rotation.z = a - PI / 2; }
    yield; this.#mesh(turned([[0, -0.5], [0.1, -0.5], [0.1, -0.2], [0.2, -0.1], [0.2, 1.5], [0.98, 1.5], [0.98, 1.72], [0.3, 1.72], [0.3, 2.72], [0.58, 2.72], [0.58, 2.98], [0.2, 2.98], [0.1, 3.2], [0.1, 3.5], [0, 3.5]], 40), m.steel, bal); // staff, roller, and the collet that holds the inner end of the spring
    yield; this.#mesh(slab(outline(FORK.roller, 0.8, 0.02), 0.22, 0.44, 0.02), both1, bal).rotation.z = a0; this.#mesh(new THREE.CylinderGeometry(PINR, PINR, 1.05, 16), m.ruby, bal, [PIN * cos(a0), PIN * sin(a0), 1.02]).rotation.x = PI / 2;
    // the hairspring is a ribbon on edge: its side, and a top edge a little wider than life so it can be seen
    yield; const side = [], top = [], N = 900, at = (j, z, d = 0) => { const t = j / N, a = t * TAU * 11, r = mix(0.6, 2.75, t) + d; return [r * cos(a), r * sin(a), z]; };
    for (let i = 0; i < N; i++) { side.push(...at(i, 2.74), ...at(i + 1, 2.74), ...at(i + 1, 2.96), ...at(i, 2.74), ...at(i + 1, 2.96), ...at(i, 2.96)); top.push(...at(i, 2.96, -0.035), ...at(i, 2.96, 0.035), ...at(i + 1, 2.96, 0.035), ...at(i, 2.96, -0.035), ...at(i + 1, 2.96, 0.035), ...at(i + 1, 2.96, -0.035)); }
    const spring = grp('spring', B); for (const p of [side, top]) { const g = points(p); g.computeVertexNormals(); this.#mesh(g, m.coil, spring).castShadow = false; }
    yield; const cock = bridge('cock', both(0.3, trim, join(1.4, bar(...B, 10, -9.2, 1.25), disc(...B, 1.95), disc(9.9, -9.4, 1.9))), 3.1, 3.8, [[9.9, -9.6]], ['balance']);
    yield; this.#mesh(turned([[1.0, 3.76], [1.35, 3.76], [1.35, 3.92], [1.0, 3.92], [1.0, 3.76]], 48), m.gold, cock, [...B, 0]); // the setting around its jewel
    // the outer end of the spring hangs from a stud. The regulator takes it between two pins a little before that: moved towards F the free part gets shorter and the watch runs faster
    yield; { const ray = (a, r) => [r * cos(a), r * sin(a)], foot = -1.47, pin = -0.6, on = [...B, 0], post = (r, z0, z1, q) => this.#mesh(turned([[0, z0], [r, z0], [r, z1 - 0.03], [r - 0.03, z1], [0, z1]], 20), m.steel, cock, [B[0] + q[0], B[1] + q[1], 0]);
      this.#mesh(slab(outline(cut(0.02, join(0.3, disc(0, 0, 1.8), bar(1.6, 0, 2.75, 0, 0.3)), disc(0, 0, 1.42)), 3.2, 0.05), 3.79, 3.91, 0.03), both1, cock, on); post(0.2, 2.7, 3.97, ray(0, 2.8));
      this.#mesh(slab(outline(cut(0.02, join(0.3, disc(0, 0, 1.68), bar(...ray(pin, 1.5), ...ray(pin, 2.8), 0.17), bar(...ray(foot, 1.5), ...ray(foot, 3.3), 0.09)), disc(0, 0, 1.42)), 3.6, 0.05), 3.92, 4.02, 0.025), both1, cock, on); for (const r of [2.63, 2.86]) post(0.05, 2.72, 3.95, ray(pin, r));
      const map = picture(512, 224, x => { x.fillStyle = x.strokeStyle = '#2c2417'; x.lineWidth = 7; x.textAlign = 'center'; x.font = '500 110px Ysabeau, sans-serif'; x.fillText('F', 60, 190); x.fillText('S', 452, 190); for (let i = -4; i <= 4; i++) { x.beginPath(); x.moveTo(256 + i * 34, 40 + i * i * 1.2); x.lineTo(256 + i * 38, (i ? 86 : 110) + i * i * 1.2); x.stroke(); } });
      const o = this.#mesh(new THREE.PlaneGeometry(2.1, 0.92), new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), cock, [B[0] + 3.85 * cos(foot), B[1] + 3.85 * sin(foot), 3.81]); o.rotation.z = foot + PI / 2; o.castShadow = false; }
  }

  // ---------------------------------------------------------------- the motion work: under the dial, from the centre arbor to the hands
  *#motion() {
    const W = this.#later, m = this.#mat, M = MOTION, both = [m.grain, m.steel], tooth = (N, k, z0, z1, mats, parent, turn = 0) => { this.#mesh(slab([teeth(N, k)], z0, z1, 0.03, 0.6), mats, parent).rotation.z = turn; }, pipe = (r, z0, z1, parent) => this.#mesh(turned([[0, z0], [r, z0], [r, z1 - 0.06], [r - 0.06, z1], [0, z1]], 40), m.steel, parent);
    const wheel = (N, k, z0, z1, parent, turn) => { this.#mesh(slab([teeth(N, k), ...windows(4, 1.2, N * k / 2 - k * 1.2 - 0.45, 0.5)], z0, z1, 0.03), [m.brass, m.brassEdge], parent).rotation.z = turn; };
    const cannon = this.#group('cannon', W); tooth(12, M.m1, -1.36, -0.92, both, cannon); pipe(0.5, -1.36, 0.9, cannon);
    yield; const minute = this.#group('minuteWheel', W, [...M.at, 0]); wheel(36, M.m1, -1.32, -1.12, minute, M.minute.turn); tooth(10, M.m2, -1.12, -0.6, both, minute); pipe(0.3, -1.4, -0.5, minute);
    yield; const hour = this.#group('hourWheel', W); wheel(40, M.m2, -0.84, -0.64, hour, M.hour.turn); const set = this.#group('settingWheel', W, [...M.set.at, 0]); tooth(M.set.N, M.m1, -1.34, -1.1, both, set, M.set.turn); pipe(0.3, -1.6, -1, set);
    pipe(0.78, -0.9, 0.5, hour);
  }

  // ---------------------------------------------------------------- dial and hands
  // print is lacquer that stands a hair above the dial, cut from the outlines of the letters, so it stays sharp however close you look
  *#text(home, s, size, X, Y, z = 0) { const cast = this.#letter, wide = [...s].map(c => cast.wide(c) * size), print = this.#mat.print; let x = X - wide.reduce((a, b) => a + b, 0) / 2; for (const [i, c] of [...s].entries()) { this.#mesh(cast(c, size), [print, print], home, [x + wide[i] / 2, Y, z]); x += wide[i]; yield; } }
  // a flat bar w wide and l long, its middle at x, y, turned by a. It can carry another one, narrower, that glows
  #dash(home, w, l, [x, y, z = 0], a = 0, mat = this.#mat.print, high = 0.03, b = 0.01) { const o = this.#mesh(slab([[[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]]], 0, high, b), [mat, mat], home, [x, y, z]); o.rotation.z = -a; o.castShadow = high > 0.1; return o; }
  #ticks(home, r, long, short, wide, thin, [X, Y] = [0, 0], z = 0) { for (let i = 0; i < 60; i++) { const h = i % 5 === 0, l = h ? long : short, a = i / 60 * TAU; this.#dash(home, h ? wide : thin, l, [X + sin(a) * (r - l / 2), Y + cos(a) * (r - l / 2), z], a); } }
  #ring(home, r0, r1, z = 0) { this.#mesh(slab([ring(r1, 220), Object.assign(ring(r0, 220), { hole: true })], z, z + 0.03, 0.008), [this.#mat.print, this.#mat.print], home).castShadow = false; }
  *#front() {
    const W = this.#w, m = this.#mat, S = TRAIN.fourth.at, dial = this.#group('dial', W), track = this.#group('track-round', dial), figures = this.#group('marks-figures', dial), hole = ring(4.25, 120, ...S); hole.hole = true;
    this.#mesh(slab([ring(16.3, 220), hole], -0.36, 0, 0.09), [m.dial, m.dial], this.#group('plate-round', dial)); this.#mesh(slab([ring(4.4, 96, ...S)], -0.38, -0.24, 0.02), [m.sub, m.sub], dial);
    yield; this.#letter = caster('500 180px Ysabeau, sans-serif'); this.#ticks(track, 15.6, 1.1, 0.75, 0.26, 0.11); this.#ring(track, 15.57, 15.64); yield* this.#text(dial, 'Wrenfold', 2.05, 0, 6.35); yield* this.#text(dial, 'London', 1, 0, 4.65);
    for (let h = 1; h <= 12; h++) if (h !== 6) yield* this.#text(figures, String(h), 3.5, 12.35 * sin(h / 12 * TAU), 12.35 * cos(h / 12 * TAU) - 0.12);
    this.#ticks(dial, 4, 0.62, 0.34, 0.09, 0.09, S, -0.24); for (const [i, c] of ['60', '15', '30', '45'].entries()) yield* this.#text(dial, c, 1.15, S[0] + 2.72 * sin(i * PI / 2), S[1] + 2.72 * cos(i * PI / 2) - 0.05, -0.24);
    const hand = (name, z, at, prof, h, hub, top) => { const o = this.#group(name, W, [...at, 0]); this.#mesh(blade(prof, z, h), m.hands, name === 'second' ? o : this.#group(name + '-leaf', o)); this.#mesh(turned([[0, z - 0.02], [hub, z - 0.02], [hub, z + top - 0.08], [hub - 0.08, z + top], [0, z + top]], 40), m.hands, o); };
    yield; hand('hour', 0.42, [0, 0], [[-2.2, 0.28], [0, 0.42], [2, 0.36], [5.2, 0.86], [9.1, 0.03]], 0.2, 0.95, 0.24);
    hand('minute', 0.76, [0, 0], [[-2.8, 0.24], [0, 0.36], [3.4, 0.3], [8, 0.68], [14.3, 0.03]], 0.17, 0.78, 0.3);
    hand('second', -0.08, S, [[-1.3, 0.16], [0, 0.12], [3.7, 0.035]], 0.05, 0.36, 0.2);
    this.#g.second.traverse(q => { q.userData.quiet = true; }); // it always runs, and its shadow is a hair: it does not ask for new shadow pictures
  }

  // ---------------------------------------------------------------- case, crystal, crown, strap
  // the crystal: one clear surface over the hands (they reach 1.06). Its edge lies inside the metal, under the lip of the bezel, so no wall or rim of glass is ever seen
  #glass(g, home) { const o = this.#mesh(g, this.#mat.crystal, home); o.castShadow = false; o.renderOrder = 5; }
  // the crown's tube stands in the flank, with its seal. x: where the flank of a round case would be, moved by
  #tube(home, x) { const m = this.#mat, mid = this.#g.crown.userData.at[2]; for (const [prof, mat] of [[[[1.3, 18], [1.3, 19.28], [1.18, 19.4], [1.0, 19.4]], m.caseTop], [[[0.98, 18.6], [0.98, 19.62], [0.9, 19.7], [0.7, 19.7]], m.caseTop], [[[1.06, 19.5], [1.06, 19.6]], m.dark]]) this.#mesh(turned(prof, 48), mat, home, [x, 0, mid]).rotation.y = PI / 2; }
  // a crown, its parts standing along x: [geometry, metal, where]
  #knob(name, x, parts) { const o = this.#group('crown-' + name, this.#g.crown); for (const [g, mat, at] of [...parts, [turned([[0.7, -4.2], [0.7, 0.1]], 24), this.#mat.steel, 0]]) this.#mesh(g, mat, o, [19.7 + x + at, 0, 0]).rotation.y = PI / 2; }
  *#casing() {
    const W = this.#w, m = this.#mat, body = this.#group('case', W), top = this.#group('top', W), mid = this.#m.position.z - WINDING.stem.z; this.#group('tips', W); this.#group('crown', W, [0, 0, mid]);
    { // the Yard: a slim round case with bowed flanks, polished all over
      const o = this.#group('case-round', body); this.#mesh(turned([[17.9, -0.42], [16.5, -0.42], [16.5, -6.5]], 200), m.inner, o); // the bore, open at the back
      this.#mesh(turned([[16.5, -6.5], [17.7, -6.5], [18.35, -6.05], [18.8, -5.2], [19, -4.1], [18.95, -3], [18.7, -1.9], [18.3, -1], [17.9, -0.42]], 220), m.caseTop, o); this.#tube(o, 0); yield;
      const { x, y, r, z } = ROUND.wire; for (const s of [1, -1]) this.#mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[x, 13, z + 0.5], [x, 16, z + 0.4], [x, y - 1.7, z + 0.05], [x - 0.5, y - 0.5, z], [x - 1.7, y, z], [0, y, z], [1.7 - x, y, z], [0.5 - x, y - 0.5, z], [-x, y - 1.7, z + 0.05], [-x, 16, z + 0.4], [-x, 13, z + 0.5]].map(([a, b, c]) => new THREE.Vector3(a, s * b, c)), false, 'centripetal'), 150, r, 18), m.caseTop, o); // one bent wire at each end
    }
    yield; // the case back is a part of its own: a neck in the bore, a fine gap all round, six screws
    const back = this.#group('back-round', this.#group('back', W)), out = new THREE.Group(), at6 = Array.from({ length: 6 }, (_, i) => [14.2 * cos((i + 0.5) / 6 * TAU), 14.2 * sin((i + 0.5) / 6 * TAU)]); out.rotation.y = PI; back.add(out);
    this.#mesh(turned([[16.4, -6.1], [16.1, -6.1], [16.1, -7.05], [0, -7.05]], 200), m.inner, back); this.#mesh(turned([[15.6, -7.88], [16.2, -7.88], [16.45, -7.62]], 200), m.caseTop, back); this.#mesh(turned([[16.45, -7.62], [17.5, -7.4]], 200), m.caseSide, back); this.#mesh(turned([[17.5, -7.4], [17.95, -6.98], [17.95, -6.6], [16.4, -6.6], [16.4, -6.1]], 200), m.caseTop, back);
    this.#mesh(slab([ring(15.62, 200), ...at6.map(q => Object.assign(ring(1.05, 40, ...q), { hole: true }))], 7.3, 7.9, 0.09), [m.caseSide, m.caseTop], out); at6.forEach((q, i) => this.#screw(out, q, 7.72, 0.5 + i * 1.3, 0.92, m.caseTop));
    yield; { // a thin polished bezel, and a shallow dome of glass inside it
      const o = this.#group('top-round', top); this.#mesh(turned([[16.35, -0.34], [17.86, -0.34], [17.92, -0.22], [17.8, 0.12], [17.55, 0.5], [17.25, 0.75], [16.95, 0.86], [16.85, 0.8], [16.85, 0.6], [16.35, 0.02], [16.35, -0.34]], 220), m.caseTop, o);
      this.#glass(turned(Array.from({ length: 13 }, (_, i) => { const r = 16.88 * (1 - i / 12); return [r, 0.72 + 0.5 * (1 - (r / 16.88) ** 2)]; }), 160), o); }
    yield; { // the onion crown
      const p = [], ix = [], U = 26, V = 168, prof = t => t < 0.12 ? 1.5 + t * 5 : 2.62 * Math.sqrt(max(0, 1 - pow((t - 0.42) / 0.6, 2))) + 0.12; for (let i = 0; i <= U; i++) for (let j = 0; j < V; j++) { const t = i / U, a = j / V * TAU, r = prof(min(t, 1)) * (1 + 0.075 * pow(abs(cos(a * 7)), 0.7) * smooth(0, 0.2, t) * smooth(1, 0.75, t)) * (t > 0.999 ? 0.02 : 1); p.push(-r * cos(a), r * sin(a), 0.1 + 3.3 * t); }
      for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * V + j, b = i * V + (j + 1) % V; ix.push(a, a + V, b, b, a + V, b + V); } const f = points(p); f.setIndex(ix); f.computeVertexNormals(); this.#knob('round', 0, [[f, m.caseTop, 0]]); }
    yield; 
    yield; // the strap closes behind, as it does on a wrist: the short half ends in a buckle, the long half goes through it and lies over
    const NV = 28, TILE = 30;
    for (const [s, name] of [[1, 'strapA'], [-1, 'strapB']]) {
      const path = new THREE.CatmullRomCurve3(FALL.calf[s > 0 ? 0 : 1].map(([y, z]) => new THREE.Vector3(0, y, z))), L = path.getLength(), NU = 130, long = s < 0, home = this.#group(name, W), st = this.#group(name + '-calf', home), pos = [], uv = [], along = [], ix = [], LA = 68, n = floor((long ? L - 14 : L - 9) / 1.55), seam = 3.4 + (n - 0.3) * 1.55;
      const wide = d => mix(9.85, 8.4, smooth(0, 0.8, d / LA)), tip = d => long ? Math.sqrt(clamp(1 - clamp((d - L + 9) / 9) ** 2, 0.0004)) : 1, pad = (d, x) => mix(1.75, 1, smooth(0, 0.4, d / LA)) * (1 + 0.16 * (1 - x * x)), frame = d => { const p = path.getPointAt(clamp(d / L)), q = path.getTangentAt(clamp(d / L)); return { y: p.y, z: p.z, ny: -q.z, nz: q.y }; };
      for (let i = 0; i <= NU; i++) { const d = i / NU * L, f = frame(d); for (let j = 0; j < NV; j++) { const a = j / NV * TAU, x = sign(cos(a)) * pow(abs(cos(a)), 0.22), X = x * wide(d) * tip(d), H = pad(d, x) * (i ? 1 : 0.72) * sign(sin(a)) * pow(abs(sin(a)), 0.55); pos.push(X, s * (f.y + f.ny * H), f.z + f.nz * H); uv.push(X / TILE + 0.5, d / TILE * -s + (long ? 0.37 : 0)); along.push(d, seam); } }
      for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * NV + j, b = i * NV + (j + 1) % NV; ix.push(a, b, a + NV, b, b + NV, a + NV); }
      for (const [d, row, flip] of [[0, 0, 0], [L, NU * NV, 1]]) { const e = pos.length / 3, f = frame(d); pos.push(0, s * f.y, f.z); uv.push(0.5, 0); along.push(0, 0); for (let j = 0; j < NV; j++) { const a = row + j, b = row + (j + 1) % NV; ix.push(e, ...(flip ? [a, b] : [b, a])); } }
      if (s < 0) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; // mirrored, so the triangles turn round
      const g = points(pos); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('along', new THREE.Float32BufferAttribute(along, 2)); g.setIndex(ix); g.computeVertexNormals(); this.#mesh(g, m.leather, st);
      yield; const I = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.15, 0.8, 4, 8), m.thread, n * 2), o = new THREE.Object3D();
      const lay = (d, x, k, out = 0) => { const f = frame(d), H = k * (pad(d, x) * pow(1 - pow(abs(x), 2 / 0.22), 0.275) + out); o.position.set(x * wide(d), s * (f.y + f.ny * H), f.z + f.nz * H); o.rotation.set(s * Math.atan2(-f.ny, f.nz), 0, 0); o.updateMatrix(); return o; };
      for (let i = 0; i < n; i++) for (const k of [-1, 1]) { lay(3.4 + i * 1.55, k * (1 - 1.25 / wide(3.4 + i * 1.55)), OUT, -0.05); I.setMatrixAt(i * 2 + (k > 0), o.matrix); }
      I.receiveShadow = true; I.frustumCulled = false; st.add(I); this.#mesh(turned([[0, -10.6], [0.3, -10.6], [0.3, -9.9], [0.55, -9.9], [0.55, 9.9], [0.3, 9.9], [0.3, 10.6], [0, 10.6]], 24), m.steel, home, [0, s * BAR[0], BAR[1]]).rotation.y = PI / 2; // its spring bar
      yield; // small parts lie on the strap in its own plane: x across, y along, z outwards
      const on = (mesh, d, out, tilt = 0) => { lay(d, 0, OUT, out); mesh.position.copy(o.position); mesh.rotation.x = o.rotation.x + tilt; return mesh; };
      if (long) for (let i = 0; i < 6; i++) on(this.#mesh(turned([[0.62, -0.3], [0.62, 0.05], [0, 0.05]], 28), m.dark, st), L - 13 - i * 5.2, 0);
      else {
        const box = (w, h, q) => (x, y) => { const a = abs(x) - w + q, b = abs(y) - h + q; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - q; }, loop = (w, h, t, q) => outline(cut(0.02, box(w, h, q), box(w - t, h - t, q * 0.6)), 14, 0.09);
        yield; on(this.#mesh(slab(loop(10.6, 4.4, 1.3, 1.6), -0.65, 0.65, 0.35), [m.caseTop, m.caseTop], st), L + 0.0, -0.2); on(this.#mesh(new THREE.CapsuleGeometry(0.5, 7.6, 6, 16), m.caseTop, st), L - 0.4, 1.1);
        for (const d of [L - 9, L - 22]) { yield; on(this.#mesh(slab(loop(9.2, 2.7, 0.55, 0.9), -1.9, 1.9, 0.2), [m.keeper, m.keeper], st), d, 0, PI / 2); } // two keepers hold the long end down
      }
    }
  }

  // ---------------------------------------------------------------- the other three watches: their cases, dials, hands, crowns, and the bracelet
  *#variants() {
    const g = this.#g, m = this.#mat, fresh = [], grp = (n, home) => { const o = this.#group(n, home); fresh.push(o); return o; }, S = TRAIN.fourth.at, seat = Object.assign(ring(4.25, 120, ...S), { hole: true }), bore = r => Object.assign(ring(r, 200), { hole: true });
    const plain = x => [[slab([teeth(40, 0.135)], 0, 2.5, 0.2, 0.7), m.caseTop, 0], [turned([[2.3, 0], [2.12, 0.18], [1.9, 0.18], [1.8, 0.06]], 80), m.caseTop, 2.48], [turned([[1.8, 0.06], [0, 0.06]], 80), m.caseSide, 2.48], [this.#letter('W', 2.5).clone().scale(1, 1, 3.4), m.caseTop, 2.52]].map(([a, b, c]) => [a, a.groups.length > 1 ? [b, b] : b, c]);
    // ---- hands: filled batons, dauphines, and moons, which are shorter: they turn inside a narrow frame
    for (const [name, z, wall] of [['hour', 0.42, 0.2], ['minute', 0.76, 0.17]]) {
      const hour = name === 'hour', o = grp(name + '-baton', g[name]), dart = grp(name + '-dauphine', g[name]), moon = grp(name + '-moon', g[name]); let L = hour ? 8.9 : 13.7, w = hour ? 0.78 : 0.6;
      const sword = (w, a, b, n) => [[-n, a], [n, a], [n, 1.5], [w, 2.4], [w, b - w * 1.3], [0, b], [-w, b - w * 1.3], [-w, 2.4], [-n, 1.5]]; this.#mesh(slab([sword(w, -2.5, L, 0.3)], z, z + 0.16, 0.06), [m.hands, m.hands], o); this.#mesh(slab([[[-w + 0.2, 2.75], [w - 0.2, 2.75], [w - 0.2, L - w * 1.3 - 0.15], [0, L - 0.45], [0.2 - w, L - w * 1.3 - 0.15]]], z + 0.12, z + 0.19, 0.02), [m.lume, m.lume], o).castShadow = false; yield;
      L = hour ? 9.1 : 14.65; this.#mesh(blade([[-2.6, 0.04], [0.9, hour ? 1.12 : 0.82], [L, 0.02]], z, hour ? 0.28 : 0.24, 0.03), m.hands, dart); // the ridges stay below what lies over them: the minute hand, its cap, the glass at 1.12
      if (!hour) this.#mesh(turned(Array.from({ length: 9 }, (_, i) => { const a = (8 - i) / 8; return [0.72 * a, 1.1 - 0.045 * a * a]; }), 48), m.hands, dart); yield; // and the cap is a low dome: a flat one mirrored one white
      L = hour ? 7.9 : 12; w = hour ? 0.46 : 0.34; const y = L * 0.72, R = hour ? 1.02 : 0.74; this.#mesh(blade([[-2.4, w * 0.55], [0, w * 0.75], [y - R * 0.9, w * 0.5]], z, wall * 0.8), m.hands, moon); this.#mesh(blade([[y + R * 0.9, w * 0.62], [L, 0.03]], z, wall * 0.8), m.hands, moon);
      this.#mesh(slab([ring(R, 60, 0, y), Object.assign(ring(R * 0.62, 48, 0, y + R * 0.16), { hole: true })], z, z + 0.08 + wall * 0.8, 0.05), [m.hands, m.hands], moon); yield;
    }
    // ---- the Night Post: a cushion, brushed in rays on top, with a bezel that turns
    { const L = CUSHION.outline(), o = grp('case-cushion', g.case), t = grp('top-cushion', g.top), tips = grp('tips-cushion', g.tips); yield;
      this.#mesh(skin([[off(L, -0.7), -6.5], [L, -5.8]]), m.caseTop, o); this.#mesh(skin([[L, -5.8], [L, -1.2]]), m.caseSide, o); this.#mesh(skin([[L, -1.2], [off(L, -0.65), -0.55]]), m.caseTop, o); yield;
      this.#mesh(slab([flat(off(L, -0.65)), bore(16.5)], -0.7, -0.55, 0.004), [m.ray, m.ray], o); this.#mesh(slab([flat(off(L, -0.7)), bore(16.5)], -6.5, -6.4, 0.004), [m.caseSide, m.caseSide], o); this.#mesh(turned([[16.5, -0.55], [16.5, -6.5]], 160), m.inner, o); this.#tube(o, 1.4); yield;
      // four lugs, and in each a drilled hole with a countersink. The tips of the spring bars show in them once the strap is on
      const horn = lug(), to = new THREE.Matrix4().makeRotationZ(-Math.atan(0.1375)).multiply(new THREE.Matrix4().makeRotationY(PI / 2)).setPosition(flankAt(BAR[0]), ...BAR), into = prof => turned(prof, 32).applyMatrix4(to);
      const sink = into([[0.6, 0], [0.46, -0.14]]), drill = into([[0.46, -0.14], [0.46, -1.2], [0, -1.2]]), tip = into([[0.34, -1.1], [0.34, -0.42], [0.28, -0.36], [0, -0.36]]);
      for (const x of [1, -1]) for (const y of [1, -1]) { this.#mesh(mirror(horn, x, y), [m.satin, m.caseTop], o); this.#mesh(mirror(sink, x, y), m.caseTop, o); this.#mesh(mirror(drill, x, y), m.dark, o); this.#mesh(mirror(tip, x, y), m.steel, tips); } yield;
      this.#mesh(slab([teeth(120, 0.31), bore(17)], -0.5, 0.52, 0.14, 0.6), [m.caseTop, m.caseTop], t); yield; this.#mesh(turned([[18.2, 0.5], [18.12, 0.64], [17.98, 0.66]], 200), m.caseTop, t); this.#mesh(turned([[17.98, 0.63], [15.98, 1.12]], 200), m.insert, t); this.#mesh(turned([[15.98, 1.12], [15.94, 1.24], [15.82, 1.28], [15.72, 1.2], [15.3, 0.02], [15.3, -0.3], [16.35, -0.3]], 200), m.caseTop, t); yield;
      for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, q = new THREE.Group(), n = new THREE.Group(); q.rotation.z = -a; n.position.set(0, 16.98, 0.875); n.rotation.x = -Math.atan(0.245); q.add(n); t.add(q); if (i % 10 === 0 && i) { yield* this.#text(n, String(i), 1.85, 0, -0.03); } else if (i % 5 === 0 && i) this.#dash(n, 0.34, 1.15, [0, 0]); else if (!i) { this.#mesh(slab([[[-0.95, 0.72], [0, -0.8], [0.95, 0.72]]], 0, 0.06, 0.02), [m.lume, m.lume], n); } else if (i < 15) this.#dash(n, 0.13, 0.7, [0, 0.2]); }
      this.#glass(turned([[15.76, 1.2], [0, 1.2]], 160), t); this.#knob('cushion', 1.4, plain()); yield;
      const track = grp('track-cushion', g.dial), marks = grp('marks-glow', g.dial); this.#ticks(track, 15.1, 0.01, 0.75, 0.01, 0.12); yield;
      for (let h = 0; h < 12; h++) for (const dx of h ? [0] : [-0.78, 0.78]) { const a = h / 12 * TAU, l = h === 6 ? 2.6 : h % 3 ? 3 : 3.8, r = 15 - l / 2, at = [sin(a) * r + dx * cos(a), cos(a) * r - dx * sin(a)]; this.#dash(marks, 1.3, l, at, a, m.marks, 0.24, 0.07); this.#dash(marks, 0.9, l - 0.4, [...at, 0.2], a, m.lume, 0.08, 0.02); } yield; }
    // ---- the Reservoir: eight flat sides, brushed, with a polished edge between them, and shoulders that run into the bracelet
    { const E = OCTAGON, o = grp('case-octagon', g.case), t = grp('top-octagon', g.top), side = d => E.side(E.half - d);
      this.#mesh(skin([[side(0.6), -6.5], [side(0), -5.9]]), m.caseTop, o); this.#mesh(skin([[side(0), -5.9], [side(0), -1.1]]), m.caseSide, o); this.#mesh(skin([[side(0), -1.1], [side(0.65), -0.45]]), m.caseTop, o);
      this.#mesh(slab([flat(side(0.65)), bore(16.5)], -0.6, -0.45, 0.004), [m.ray, m.ray], o); this.#mesh(slab([flat(side(0.6)), bore(16.5)], -6.5, -6.4, 0.004), [m.caseSide, m.caseSide], o); this.#mesh(turned([[16.5, -0.45], [16.5, -6.5]], 160), m.inner, o); this.#tube(o, 0.65); yield;
      const s = hood(E.shoulder); this.#mesh(s, [m.satin, m.caseTop], o); this.#mesh(mirror(s, 1, -1), [m.satin, m.caseTop], o); yield;
      const B = d => E.side(E.bezel - d), crown = ([a, y], [b, z], h) => Array.from({ length: 6 }, (_, i) => { const t = i / 5, l = hypot(b - a, z - y), o = h * 4 * t * (1 - t) / l; return [B(mix(a, b, t) - (z - y) * o), mix(y, z, t) + (b - a) * o]; }); this.#mesh(skin([[B(0.15), -0.42], [B(0), -0.27], ...crown([0, 0.3], [0.45, 0.72], 0.03)], 0.96), m.caseTop, t); this.#mesh(skin([[B(0.45), 0.72], [B(2.35), 1.2]]), m.ray, t); this.#mesh(skin([...crown([2.35, 1.2], [2.8, 0.95], 0.03), [B(3.35), 0.02], [B(3.35), -0.3]]), m.caseTop, t); yield;
      this.#glass(pane(B(2.42), 1.12), t);
      this.#mesh(slab([flat(E.side(16.1)), seat], -0.36, 0, 0.09), [m.dial, m.dial], grp('plate-octagon', g.dial)); yield;
      const eight = d => E.side(d, 0.2); this.#knob('octagon', 0.65, [[skin([[eight(2.1), 0], [eight(2.45), 0.3], [eight(2.45), 1.9], [eight(2), 2.4]]), m.caseTop, 0], [skin([[eight(2), 2.4], [eight(0.01), 2.4]]), m.caseSide, 0], [this.#letter('W', 2.3).clone().scale(1, 1, 3.4), [m.caseTop, m.caseTop], 2.38]]); yield;
      const marks = grp('marks-batons', g.dial), track = grp('track-octagon', g.dial), T = E.track, line = (loop, more) => { this.#mesh(slab([loop, ...more], 0, 0.03, 0.008), [m.print, m.print], track).castShadow = false; };
      line(flat(E.side(T, 0.12)), [Object.assign(flat(E.side(T - 0.07, 0.1)), { hole: true })]); // the minutes follow the eight sides: one line, and every stroke cut off along it, long or short
      for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, w = i % 5 ? 0.055 : 0.13, l = i % 5 ? 0.75 : 1.1, at = (d, o) => { const t = reach(a, d, o); return [sin(a) * t + cos(a) * o, cos(a) * t - sin(a) * o]; }; line([at(T - l, -w), at(T - l, w), at(T, w), at(T, -w)], []); } yield;
      // the markers are all as long, except at six, and all end at one distance from the track, cut along it too
      for (let h = 0; h < 12; h++) { const a = h / 12 * TAU, r1 = reach(a, T - 1.55), r0 = r1 - (h === 6 ? 2.5 : 3.8), q = new THREE.Group(), tilt = ((h * 30 + 22.5) % 45 - 22.5) / 180 * PI; q.rotation.z = -a; marks.add(q);
        for (const dx of h ? [0] : [-0.66, 0.66]) { const b = blade([[r0, 0.02], [r0 + 0.25, 0.5], [r1 - 0.25, 0.5], [r1, 0.02]], 0, 0.34, 0.24), p = b.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > (r0 + r1) / 2) p.setY(i, p.getY(i) + (p.getX(i) + dx) * Math.tan(tilt)); b.computeVertexNormals(); this.#mesh(b, m.marks, q, [dx, 0, 0]); } } yield; }
    // ---- the Lamplighter: a gold lantern. Its frame goes up in three steps, and the glass lies inside it
    { const N = LANTERN, o = grp('case-lantern', g.case), t = grp('top-lantern', g.top), back = grp('back-lantern', g.back), F = N.frame;
      const polish = (loop, line, home) => this.#mesh(skin(eased(line).map(([d, z]) => [loop(d), z])), m.caseTop, home); // the polished edges reach round their corners into the brushed faces, so each holds a thin line of light
      polish(N.body, [[0.6, -6.5], [0, -5.9], [0, -5.8]], o); yield; for (const [a, b] of [[-5.8, -4.05], [-2.85, -1.05]]) this.#mesh(skin([[N.body(0), a], [N.body(0), b]]), m.caseSide, o); polish(N.body, [[0, -4.05], [0, -3.95], [0.4, -3.7], [0.4, -3.2], [0, -2.95], [0, -2.85]], o); yield; polish(N.body, [[0, -1.05], [0, -0.95], [0.5, -0.45], [0.6, -0.45]], o); yield;
      this.#mesh(slab([flat(N.body(0.6)), bore(15.9)], -0.6, -0.45, 0.004), [m.satin, m.satin], o); this.#mesh(slab([flat(N.body(0.6)), bore(15.9)], -6.5, -6.4, 0.004), [m.satin, m.satin], o); this.#mesh(turned([[15.9, -0.45], [15.9, -6.5]], 160), m.inner, o); this.#tube(o, -2.1); yield;
      polish(F, [[0.12, -0.45], [0, -0.33], [0, 0.5], [0.22, 0.72], [0.32, 0.72]], t); this.#mesh(skin([[F(0.32), 0.72], [F(1), 0.72]]), m.satin, t); yield; polish(F, [[1, 0.72], [1, 1.4], [1.22, 1.62], [1.95, 1.62], [2.15, 1.45], [2.5, 0.02], [2.5, -0.3]], t); yield;
      this.#glass(pane(F(2.1), 1.42), t);
      const out = new THREE.Group(); out.rotation.y = PI; back.add(out); this.#mesh(slab([flat(F(-0.3))], 6.5, 7.5, 0.4), [m.satin, m.caseTop], out); this.#mesh(turned([[15.8, -6.1], [15.8, -6.55]], 120), m.inner, back); [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([x, y], i) => { this.#screw(out, [x * 11.3, y * 15.9], 7.46, 0.5 + i * 1.3, 0.85, m.caseTop); }); yield;
      this.#knob('lantern', -2.1, [[slab([teeth(22, 0.19)], 0, 2.1, 0.25, 0.6), [m.caseTop, m.caseTop], 0], [turned([[1.75, 2.1], [1.7, 2.35], [1.45, 2.4]], 60), m.caseTop, 0], [turned([[1.45, 2.3], [1.4, 2.62], [1.1, 2.98], [0.6, 3.2], [0, 3.27]], 60), m.sapphire, 0]]); yield;
      this.#mesh(slab([flat(shrink(N.pane(0), 0.2 - 0.35)), seat], -0.36, 0, 0.09), [m.dial, m.dial], grp('plate-lantern', g.dial)); const track = grp('track-lantern', g.dial), marks = grp('marks-deco', g.dial), rail = (a, b) => { this.#mesh(slab([N.pane(a), Object.assign(N.pane(b), { hole: true })], 0, 0.03, 0.008), [m.print, m.print], track).castShadow = false; }; rail(0.95, 1.03); rail(1.75, 1.83); yield;
      for (let i = 0; i < 60; i++) { const [x, y, a] = ray(N.pane(1.39), i / 60 * TAU); this.#dash(track, i % 5 ? 0.1 : 0.42, 0.78, [x, y], a); } yield;
      for (let h = 1; h <= 12; h++) if (h !== 6) { const [x, y] = ray(N.pane(3.75), h / 12 * TAU), q = new THREE.Group(); q.position.set(x, y, 0); q.scale.y = 1.32; marks.add(q); yield* this.#text(q, String(h), 2.9, 0, -0.1); } yield; }
    // ---- the bracelet: broad brushed plates with a polished bevel, narrower and narrower, a pair of small polished links in the notches between them, and a clasp that closes it behind
    { const wide = d => mix(1, 0.62, smooth(0, 46, d)), STEP = 4.5, X = 6.2, H = 2.03, box = (w, l) => [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]], own = g => g.setAttribute('own', g.attributes.position);
      // two notches in each end of a plate, and the small links lie in them, half in one plate and half in the next
      const end = [-X, X].flatMap(x => [[x - 1.85, H], [x - 1.85, H - 1.2], [x + 1.85, H - 1.2], [x + 1.85, H]]).reverse(), plate = own(link([[-13, -H], ...end.map(([x, y]) => [-x, -y]), [13, -H], [13, H], ...end, [-13, H]], 2.6, { screw: true })), pin = own(link(box(3.4, 2.6), 2.3, { wide: 0.35, ends: 0.35, drop: 0.35, bow: [0.05, 0.3] }));
      for (const s of [1, -1]) {
        const st = grp(s > 0 ? 'strapA-bracelet' : 'strapB-bracelet', s > 0 ? g.strapA : g.strapB), path = new THREE.CatmullRomCurve3(FALL.bracelet[s > 0 ? 0 : 1].map(([y, z]) => new THREE.Vector3(0, y, z)), false, 'centripetal'), L = path.getLength(), n = Math.round((L - 4.4) / STEP) + 1, step = (L - 4.4) / (n - 1), M = new THREE.Matrix4(), S = new THREE.Vector3();
        const lay = (I, i, d, x) => { const t = clamp(d / L), p = path.getPointAt(t), q = path.getTangentAt(t); I.setMatrixAt(i, M.makeRotationX((s > 0 ? Math.atan2(q.z, q.y) : Math.atan2(q.z, -q.y) + PI) + sin(i * 78.233 + s * 4) * 0.022).scale(S.set(wide(d), 1, 1)).setPosition(x * wide(d), s * p.y, p.z)); };
        for (const [geo, mats, count, each] of [[plate, [m.links, m.linkEdge, m.dark], n, (I, i) => lay(I, i, 2.4 + i * step, 0)], [pin, [m.links, m.linkEdge], n * 2 + 2, (I, i) => lay(I, i, 0.15 + floor(i / 2) * step, i % 2 ? X : -X)]]) { const I = new THREE.InstancedMesh(geo, mats, count); for (let i = 0; i < count; i++) each(I, i); I.castShadow = true; I.frustumCulled = false; st.add(I); }
        if (s < 0) { const [a, b] = FALL.bracelet.map((l, i) => { const [y, z] = l.at(-1); return [i ? -y : y, z]; }), o = this.#mesh(own(link(box(16.4, hypot(a[0] - b[0], a[1] - b[1]) + 1), 2.3, { bow: [0.006, 0.03] })), [m.links, m.linkEdge], st, [0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); o.rotation.x = Math.atan2(a[1] - b[1], a[0] - b[0]) + PI; o.rotation.y = 0; } yield;
      } }
    yield* this.#weld(fresh); this.#varied = true; if (this.#now) this.#paint(this.#now);
  }

  // ---------------------------------------------------------------- the drawing: the same outlines, inked flat
  *#drawing() {
    const D = this.#group('drawing', this.#later, [0, 0, -2.2]), P = [], A = [], Q = [];
    const seg = (out, a, b, w) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2, ex = dx / l * w * 0.3, ey = dy / l * w * 0.3, q = [[a[0] + nx - ex, a[1] + ny - ey], [a[0] - nx - ex, a[1] - ny - ey], [b[0] - nx + ex, b[1] - ny + ey], [b[0] + nx + ex, b[1] + ny + ey]]; for (const i of [0, 1, 2, 0, 2, 3]) out.push(...q[i], 0); };
    const line = (l, w, a, closed = false) => { const n0 = P.length; for (let i = 0; i < l.length - (closed ? 0 : 1); i++) seg(P, l[i], l[(i + 1) % l.length], w); for (let i = n0; i < P.length; i += 3) A.push(a); };
    for (const [loops, name, at = TRAIN[name]?.at || [0, 0]] of this.#lines) { const wheel = !!TRAIN[name]; for (const l of loops) line(l.map(([x, y]) => [-(x + at[0]), y + at[1]]), wheel ? 0.085 : 0.07, wheel ? 0.95 : 0.5, true); yield; } // seen from the front, so left is right
    for (const [r, w, a] of [[15, 0.12, 0.9]]) line(ring(r, 200), w, a, true);
    for (const [a, b] of [[[0, 21], [0, -21]], [[-21, 0], [21, 0]]]) for (let i = 0, at = t => [mix(a[0], b[0], t), mix(a[1], b[1], t)]; i < 26; i++) line([at(i / 26), at((i + (i % 2 ? 0.2 : 0.78)) / 26)], 0.06, 0.55);
    const ink = (pos, alpha, parent, uO) => { const g = points(pos); g.setAttribute('aA', new THREE.Float32BufferAttribute(alpha, 1)); parent.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(INK) }, uO },
      vertexShader: 'attribute float aA; varying float vA; void main(){ vA=aA; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float vA; uniform vec3 uC; uniform float uO; void main(){ gl_FragColor=vec4(uC,vA*uO);\n#include <colorspace_fragment>\n}' }))); };
    ink(P, A, D, this.#inkA); const dims = this.#g.dims = new THREE.Group(), v3 = (p, z = 0) => [...p, z]; D.add(dims);
    // each case, and its dimensions
    const four = (x, y) => [[x, y], [-x, y], [x, -y], [-x, -y]], cap = (x, r, l = 2.6) => { line([[x - 0.8, r - 0.3], [x, r], [x + l, r], [x + l, -r], [x, -r], [x - 0.8, 0.3 - r]], 0.17, 1); for (let i = -2; i <= 2; i++) line([[x + 0.1, i], [x + l - 0.1, i]], 0.07, 0.7); };
    const SIDES = {
      round: () => { const { x, y, r } = ROUND.wire; line(ring(19, 200), 0.17, 1, true); line(ring(17.2, 200), 0.09, 0.8, true); for (const s of [1, -1]) for (const o of [r, -r]) line([[x + o, 15.2 - o], [x + o, y - 1.4], [x + o - 0.5, y + o - 0.4], [x - 1.4 + o * 0.4, y + o], [1.4 - x - o * 0.4, y + o], [0.5 - x - o, y + o - 0.4], [-x - o, y - 1.4], [-x - o, 15.2 - o]].map(([a, b]) => [a, s * b]), 0.14, 1); cap(19.8, 2.7, 3.2); },
      cushion: () => { line(flat(CUSHION.outline()), 0.17, 1, true); line(ring(18.8, 200), 0.12, 0.9, true); line(ring(15.8, 200), 0.09, 0.8, true); for (const [sx, sy] of four(1, 1)) line([[10.05, 20.3], [10.05, 23], [12.6, 23], [13, 20.2]].map(([a, b]) => [a * sx, b * sy]), 0.17, 1); cap(21.1, 2.8, 2.5); },
      octagon: () => { for (const [d, w, a] of [[0, 0.17, 1], [0.65, 0.09, 0.8], [3.4, 0.1, 0.9]]) line(flat(OCTAGON.side(OCTAGON.half - d)), w, a, true); const h = OCTAGON.shoulder.half; for (const s of [1, -1]) line([[h(13.4), 13.4], [h(17), 17], [h(20), 20], [h(23.2), 23.2], [-h(23.2), 23.2], [-h(20), 20], [-h(17), 17], [-h(13.4), 13.4]].map(([a, b]) => [a, s * b]), 0.17, 1); cap(20.4, 2.4, 2.4); },
      lantern: () => { line(flat(LANTERN.body(0)), 0.17, 1, true); for (const d of [0, 1, 2.2]) line(flat(LANTERN.frame(d)), 0.1, 0.85, true); cap(17.6, 2.1, 3); } };
    for (const { size: [w, h, strap], look } of WATCHES) {
      yield; const home = this.#group('drawing-' + look.case, D), marks = this.#group('dims-' + look.case, dims); P.length = A.length = Q.length = 0; SIDES[look.case](); ink(P, A, home, this.#inkA);
      // a dimension from a to b with its words in the middle; off: how far the witness lines reach back to the part
      for (const [a, b, s, off, turn] of [[[-w / 2, -26.8], [w / 2, -26.8], w, 5, 0], [[-26.4, -h / 2], [-26.4, h / 2], h, -11, PI / 2], [[-strap / 2, 26.8], [strap / 2, 26.8], strap, -3, 0]]) {
        const l = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], v = [-u[1], u[0]], go = (p, k, j = 0) => [p[0] + u[0] * k + v[0] * j, p[1] + u[1] * k + v[1] * j]; seg(Q, a, go(a, l / 2 - 3.2), 0.08); seg(Q, go(a, l / 2 + 3.2), b, 0.08);
        for (const [p, k] of [[a, 1], [b, -1]]) { Q.push(...v3(p), ...v3(go(p, k * 1.3, 0.32)), ...v3(go(p, k * 1.3, -0.32))); seg(Q, go(p, 0, off), go(p, 0, -0.8 * sign(off)), 0.05); }
        const map = picture(320, 128, x => { x.font = '500 84px Ysabeau, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#e6d3a6'; x.fillText(`${s} mm`, 160, 66); });
        const o = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.4), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0); o.rotation.z = turn; marks.add(o);
      }
      ink(Q, Array(Q.length / 3).fill(1), marks, this.#inkB);
    }
    if (this.#now) this.#paint(this.#now);
  }
  // Parts that move together and are of one metal become one mesh. `own` keeps the place in the part itself, for the pattern of the finish
  *#weld(roots) {
    const named = new Set(Object.values(this.#g)), metals = new Set(Object.values(this.#mat)), heaps = new Map(), gone = [], all = [], M = new THREE.Matrix4(), N = new THREE.Matrix3(); this.#w.updateMatrixWorld(true); for (const q of roots) q.traverse(o => { if (o.isMesh) all.push(o); });
    for (const o of all) {
      const g = o.geometry; if (!g.attributes.own) g.setAttribute('own', g.attributes.position);
      const mats = [o.material].flat(); if (o.isInstancedMesh || !mats.every(m => metals.has(m) && !m.userData.loose) || mats.some(m => m === this.#mat.leather || m === this.#mat.crystal || m === this.#mat.coil)) continue;
      let home = o.parent; while (!named.has(home)) home = home.parent; const flat = g.index ? g.toNonIndexed() : g;
      for (const { start, count, materialIndex } of mats.length > 1 ? flat.groups : [{ start: 0, count: flat.attributes.position.count, materialIndex: 0 }]) {
        const m = mats[materialIndex], key = home.uuid + m.uuid + o.castShadow; if (!heaps.has(key)) heaps.set(key, { home, m, cast: o.castShadow, size: 0, bits: [] }); const h = heaps.get(key); h.bits.push([o, flat.attributes, start, count]); h.size += count * 3;
      }
      gone.push(o);
    }
    for (const { home, m, cast, size, bits } of heaps.values()) {
      const p = new Float32Array(size), n = new Float32Array(size), own = new Float32Array(size); let k = 0; home.updateWorldMatrix(true, true); const back = home.matrixWorld.clone().invert();
      for (const [o, { position: { array: P }, normal: { array: Q } }, start, count] of bits) {
        const e = M.multiplyMatrices(back, o.matrixWorld).elements, f = N.getNormalMatrix(M).elements;
        for (let i = start * 3, end = i + count * 3; i < end; i += 3, k += 3) {
          const x = own[k] = P[i], y = own[k + 1] = P[i + 1], z = own[k + 2] = P[i + 2], a = Q[i], b = Q[i + 1], c = Q[i + 2]; p[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          const u = f[0] * a + f[3] * b + f[6] * c, v = f[1] * a + f[4] * b + f[7] * c, w = f[2] * a + f[5] * b + f[8] * c, l = Math.sqrt(u * u + v * v + w * w) || 1; n[k] = u / l; n[k + 1] = v / l; n[k + 2] = w / l;
        }
      }
      const g = new THREE.BufferGeometry(); for (const [name, a] of [['position', p], ['normal', n], ['own', own]]) g.setAttribute(name, new THREE.BufferAttribute(a, 3)); this.#mesh(g, m, home).castShadow = cast; yield;
    }
    gone.forEach(o => { o.removeFromParent(); o.geometry.dispose(); });
  }
  // The shaders are made beside the page, then every buffer and picture goes to the graphics card a few at a time, not in the middle of the scroll
  async #compile(what = this.#scene) { const r = this.#r; r.setRenderTarget(this.#rt); const done = r.compileAsync(what, this.#cam, this.#scene); r.setRenderTarget(null); await done; }
  // In space the shaders of everything still to come are asked for in one go after the first picture: they are made while the other shapes are worked out. A later #compile() finds them by their names
  #early() { const all = new THREE.Group(), none = points([0, 0, 0]).setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1], 3)), r = this.#r; for (const m of [...Object.keys(this.#line.work).map(n => this.#metal(0, 0, n)), ...['grain', 'coil', 'bridge', 'ruby', 'plate', 'ratchet', 'floor'].map(n => this.#mat[n])]) all.add(new THREE.Mesh(none, m)); r.setRenderTarget(this.#rt); r.compile(all, this.#cam, this.#scene); r.setRenderTarget(null); }
  *#warm(pictures = [], what = this.#w) {
    for (const t of pictures) if (t) { this.#r.initTexture(t); yield; }
    const cam = this.#cam, r = this.#r, t = this.#rt, fresh = []; what.traverse(o => { if (o.isMesh && !this.#warmed.has(o)) { fresh.push(o); this.#warmed.add(o); } });
    while (fresh.length) {
      const some = [], all = []; let size = 0; while (fresh.length && some.length < 8 && size < 30000) { const o = fresh.pop(); some.push([o, o.frustumCulled]); size += o.geometry.attributes.position.count; }
      if (what === this.#w) this.#stand(0.5); what.traverse(o => { all.push([o, o.visible]); o.visible = true; }); for (const [o] of some) { o.layers.enable(1); o.frustumCulled = false; }
      cam.layers.set(1); t.viewport.set(0, 0, 1, 1); t.scissor.set(0, 0, 1, 1); r.setRenderTarget(t); r.render(this.#scene, cam); r.setRenderTarget(null); cam.layers.set(0); for (const [o, v] of all) o.visible = v; for (const [o, f] of some) { o.layers.disable(1); o.frustumCulled = f; } yield;
    }
  }

  // ---------------------------------------------------------------- how it looks
  #colours(l) { const c = v => new THREE.Color(v); return { dial: c(LOOKS.dial[l.dial][0]), print: c(LOOKS.dial[l.dial][1]), pat: Object.keys(LOOKS.dial).indexOf(l.dial), hands: c(LOOKS.hands[l.hands]), metal: c(LOOKS.metal[l.metal]), strap: c(LOOKS.strap[l.strap][0]), thread: c(LOOKS.strap[l.strap][1]) }; }
  #paint(c) {
    const m = this.#mat, g = this.#g; m.dial.color.copy(c.dial); m.sub.color.copy(c.dial).multiplyScalar(0.94); m.print.color.copy(c.print); m.hands.color.copy(c.hands); for (const k of ['marks', 'caseTop', 'caseSide', 'ray', 'satin', 'inner', 'links', 'linkEdge']) m[k].color.copy(c.metal); m.leather.color.copy(c.strap); m.keeper.color.copy(c.strap).multiplyScalar(0.55); m.thread.color.copy(c.thread); if (!this.#line) for (const [k, v] of Object.entries(METALS[this.#look.case])) m[k].color.set(v);
    const gilt = +(this.#look.metal === 'gold'); this.#u.uGilt.value = gilt; for (const k in GOLDEN) { const own = m[k].userData; own.steel ??= own.card.clone(); own.card.copy(own.steel); if (gilt || k === 'hands' && this.#look.hands === 'blue') own.card.set(...GOLDEN[k]); } if (this.#look.hands === 'blue') m.hands.color.set(BLUED);
    const l = this.#look, own = CASES[l.case], on = (what, now) => { for (const k in g) if (k.startsWith(what + '-')) g[k].visible = k === `${what}-${now}`; }; this.#now = c; this.#u.uPat.value = c.pat; this.#u.uDialC.value.copy(c.dial);
    for (const what of ['case', 'top', 'crown', 'tips', 'drawing', 'dims']) on(what, l.case); this.#u.uHoles.value = +(l.case === 'cushion'); for (const what of ['back', 'plate', 'track']) on(what, own[what]); on('marks', l.marks); on('hour', l.shape); on('minute', l.shape); on('second', l.shape);
    for (const [n, s] of [['strapA', 1], ['strapB', -1]]) if (own.belt) on(n, own.belt); else { const [x, y, z] = own.strap, o = g[n + '-calf']; on(n, l.strap === 'bracelet' ? 'bracelet' : 'calf'); o.scale.x = x; o.position.set(0, s * y, z); }
  }

  // ---------------------------------------------------------------- what stands where at P. No memory: the same P, the same picture
  #stand(P) {
    const g = this.#g, u = this.#u, into = this.#in, far = into ? 1 - into.near : 1, p = P < 1 ? 7 : P, i = min(6, floor(P)), go = i === 4 ? smooth(0, 0.6, P - 4) : P - i, pose = this.#pose || this.#at, share = this.#share(), own = HANGS[this.#model], [tilt, turn] = own.at, hang = [turn, tilt, 0, 0, 0, 0, 0, own.haze ?? HAZE], next = k => i === 6 && k === 7 ? hang[7] : POSES[i + 1][k] + (i === 6 && k !== 2 && k !== 7 ? hang[k] : 0);
    if (!this.#pose) { for (let k = 0; k < 8; k++) pose[k] = mix(POSES[i][k], next(k), go); pose[2] = POSES[i][2] * pow(POSES[i + 1][2] / POSES[i][2], go) * exp(LIFT[i] * 4 * go * (1 - go)); if (i === 1) pose[7] *= smooth(1.6, 1.95, P); if (this.#d < 1) for (let k = 0; k < 8; k++) if (k !== 2) pose[k] = mix(pose[k], hang[k], share); if (into) for (let k = 0; k < 8; k++) if (k !== 2) pose[k] = k ? mix(pose[k], INSIDE[k], into.near) : mix(pose[0] + (into.far ? TAU : 0), INSIDE[0], into.turn); else pose[7] *= 1 - 0.75 * sin(PI * (this.#v % 1)) * share; } // towards 5 it turns first, so the wheels under the dial can be seen before the dial covers them
    // a part flies in from `far` between a and b; with c and d it first waits at `near` and closes up later
    const bring = (n, a, b, far, near = [0, 0, 0], c = 0, d = 1) => { const o = g[n], h = o.userData.at, t = smooth(a, b, p), k = smooth(c, d, p); o.visible = t > 0; o.position.set(h[0] + mix(far[0], near[0] * (1 - k), t), h[1] + mix(far[1], near[1] * (1 - k), t), h[2] + mix(far[2], near[2] * (1 - k), t)); };
    // the drawing: the watch is wiped away downwards and leaves its lines, then the plate comes over the lines the same way
    const dims = smooth(0.55, 0.95, P) * (1 - smooth(1, 1.25, P)); g.drawing.visible = P > 0 && P < 2; this.#inkA.value = 1 - smooth(1.3, 1.8, P); this.#inkB.value = dims; g.dims.visible = dims > 0; g.dims.traverse(o => { if (o.material?.map) o.material.opacity = dims; });
    if (P > 0 && P < 1) u.uWipe.value.set(mix(32, -32, smooth(0.12, 0.92, P)), 1); else if (P > 1 && P < 2) u.uWipe.value.set(mix(50, -50, clamp((P - 1.12) / 0.75)), -1); else u.uWipe.value.set(1e4, 1);
    this.#mat.crystal.clippingPlanes[0].constant = P < 1 ? u.uWipe.value.x : 1e4; // the glass goes with the same edge
    g.plate.visible = P !== 1; this.#m.visible = P !== 1 && P > 0 && P < 6.6; this.#later.visible = P > 0 && P < 6.6; this.#soft.inside = P > 5 ? [...this.#m.children, ...this.#later.children].filter(o => o !== g.plate) : []; // the dial lies over the movement by then: the plate alone keeps the light out; once the case is shut nobody sees the movement
    // the bridges: first held over the plate, taken off for the wheels, then screwed down
    for (const [n, h, s, a, b] of [['forkBridge', 1.6, 0, 3.5, 3.7], ['trainBridge', 1.6, 0.05, 3.05, 3.35], ['barrelBridge', 2.2, 0.1, 3.12, 3.45], ['cock', 2.2, 0.15, 3.72, 3.97]]) {
      const o = g[n]; if (p < 2.8) { const t = smooth(1.45 + s, 1.85 + s, p), k = smooth(2.17 - s, 2.45 - s, p); o.visible = t > 0 && k < 1; o.position.set(0, 46 * (1 - t + k), h + 4 * (1 - t)); }
      else { const t = smooth(a, b, p); o.visible = t > 0; o.position.set(0, 46 * (1 - clamp(t * 1.6)) ** 2, 9 * (1 - clamp(t * 2.2 - 1.2))); }
    }
    ['barrel', 'centre', 'third', 'fourth', 'escape'].forEach((n, k) => bring(n, 2.22 + k * 0.11, 2.52 + k * 0.11, [0, 44, 14]));
    bring('winding', 3.3, 3.6, [0, 46, 9]); bring('stem', 3.3, 3.6, [-34, 0, 0]); bring('fork', 3.3, 3.52, [0, -40, 9]); bring('balance', 3.55, 3.85, [0, -44, 10]); bring('spring', 3.55, 3.85, [0, -44, 10]);
    bring('settingWheel', 4.06, 4.28, [0, 50, 8]); bring('cannon', 4.08, 4.3, [0, 50, 8]); bring('minuteWheel', 4.14, 4.36, [0, 50, 8]); bring('hourWheel', 4.2, 4.42, [0, 50, 8]);
    bring('dial', 4.66, 4.86, [0, -60, 14]); bring('hour', 4.76, 4.93, [0, 50, 8]); bring('minute', 4.8, 4.96, [0, 50, 8]); bring('second', 4.84, 4.99, [0, -50, 8]);
    const y = smooth(5.05, 5.45, p), z = smooth(5.4, 5.75, p); g.case.visible = y > 0; g.case.position.set(0, -80 * (1 - y), -14 * (1 - z));
    bring('back', 5.6, 5.95, [0, -70, -30], [0, 0, -4], 6.1, 6.5); bring('top', 5.45, 5.9, [0, 70, 13], [0, 0, 2.6], 6.12, 6.55); bring('crown', 5.6, 5.95, [45, 0, 0], [2.4, 0, 0], 6.2, 6.6); g.tips.visible = p > 6.8; bring('strapA', 5.55, 5.95, [0, 70, 0], [0, 6, -2], 6.35, 6.85); bring('strapB', 5.6, 6, [0, -70, 0], [0, -6, -2], 6.35, 6.85);
    // the going train: the lever lets the escape wheel through, and that one number turns every wheel and every hand
    const b8 = escapement(this.#beat), q = angles((this.#clock + b8.step / BEATS) * TAU / 60 + this.#spin), under = motion(-q.centre); // the hands are on the wheels: seen from the dial everything turns the other way
    for (const k in q) g[k].rotation.z = q[k];
    g.balance.rotation.z = u.uCoil.value = SWING * sin(PI * this.#beat); g.fork.rotation.z = FORK.dir + b8.fork;
    g.cannon.rotation.z = g.settingWheel.rotation.z = g.minute.rotation.z = under.cannon; g.minuteWheel.rotation.z = under.minute; g.hourWheel.rotation.z = g.hour.rotation.z = under.hour; g.second.rotation.z = -q.fourth;
    // in its room it only ever turns about its upright axis: a little by itself, a little towards the pointer, and more when it comes and goes. The pointer never tips it
    const W = this.#w, bare = !!this.#pose, k = bare ? 0 : share, away = clamp(2 * (this.#v - this.#model), -1, 1), yaw = pose[0] + this.#pull[0] * far + k * far * (SWAY[0] * sin(this.#time * TAU / SWAY[1]) + this.#lean[0] * 0.07 + away * away * (away < 0 ? own.from : own.to)), size = bare ? 1 : mix(1, SIZE, share * far), S = STANDS.axis * size, look = this.#list[this.#model].look;
    W.rotation.set(pose[1] + this.#pull[1] * far, yaw, pose[6]); W.scale.setScalar(size);
    W.position.set(pose[3], pose[4], pose[5]).multiplyScalar(size).applyEuler(W.rotation).negate(); this.#away.set(own.x + S * sin(yaw), own.floor + rise(look) + (k && size * lift(look, [pose[1], pose[0]], [W.rotation.x, yaw])), S * (cos(yaw) - cos(turn))).multiplyScalar(k * far); W.position.add(this.#away); if (into) this.#spread(into.open, into.out);
    return pose;
  }
  // on the way to the next watch: every part as far from its place as inside.js says
  #spread(open, out = 0) {
    const m = this.#m; m.visible = this.#later.visible = this.#g.plate.visible = open > 0; if (open > 0) this.#soft.inside = [];
    for (const n in APART) { const o = this.#g[n], at = o.userData.at, f = o.parent === m ? -1 : 1, k = leaves(APART[n], open), [x, y, z] = APART[n], [X, Y, Z] = OFF[n] && out ? leave(OFF[n], out) : [0, 0, 0]; o.matrixAutoUpdate = o.visible = true; o.position.set(at[0] + (x * k + X) * f, at[1] + y * k + Y, at[2] + (z * k + Z) * f); }
  }
  #share(d = this.#d) { return d < 1 ? 1 - smooth(0, 1, d) : smooth(7, 8, d); } // 1: the watch hangs in its room, 0: the camera is close to it
  // the light of room n, or of the bench, 4. Each is worked out once, when it is first needed
  #lit(n) {
    if (this.space) { for (const [k, x] of Object.entries(this.#list[this.#model].cards)) this.#mat[k].userData.card.x = x; return this.#softly(this.space.sky(n % 4)); }
    // the Yard is made for a bright yard: on the dark bench its dial and case get more of the white card
    const pale = n > 3 && !this.#model, card = (k, x) => { this.#mat[k].userData.card.x = x; }; card('ray', this.#model === 1 ? 0 : 0.2); card('dial', pale ? 0.42 : 0); card('sub', pale ? 0.42 : 0); if (this.#model < 3) { const room = this.#model < 2; card('caseTop', pale ? 0.45 : room ? 0 : 0.13); card('caseSide', pale ? 0.38 : room ? 0 : 0.12); }
    const own = AIR[this.#model]; this.#softly(n < 4 ? AIR[n] : this.#model === 3 ? STUDIO.gilt : STUDIO); if (n > 3 && own.steel) this.#u.uSteel.value.set(...own.steel); // the bench has two lights: it takes the one of the watch on it
  }
  #softly(a) {
    const suns = a.suns ?? [], n = suns.length; // the bare suns of space: where, how wide in degrees, how bright, how much of it is a haze round it
    let t = this.#skies.get(a); if (!t) { const sky = a.view ? this.#yard(a) : this.#soft.paint(1024, 512, `uniform sampler2D uPhoto; uniform vec3 uRoom, uFill, uGround, uWall, uSide, uBy; uniform vec2 uTone;${n ? ` uniform vec3 uAt[${n}], uSun[${n}]; uniform vec2 uWide[${n}];` : ''}
// the photo as a lens sees it that looks at a watch: out of focus. uTone: its white floor and walls are made deeper, so the steel gets a few bright places with dark between them, and what is above the horizon is pulled up. The lamps are held back to about 20 times white
vec3 sky(vec3 d){ vec3 c=vec3(0.); float up=asin(abs(d.y))*.63661977, n=0.; vec2 q=vec2(fract((atan(d.z,d.x)+uSide.z)*.15915494),up*mix(1.,up*up,uTone.y)*.5+.5)*vec2(1024.,512.); up=1./max(.2,cos(up*1.5708));
  for(int k=0;k<64;k++){ float r=sqrt((float(k)+.5)/64.), a=float(k)*2.39996, w=exp(-1.5*r*r); ivec2 p=ivec2(floor(q+vec2(cos(a)*up,sin(a)*.7)*r*7.)); c+=w*(exp2(texelFetch(uPhoto,ivec2((p.x+2048)%1024,clamp(p.y,256,511)),0).rgb*15.0335)-1.)/64.; n+=w; } c/=n; float l=dot(c,vec3(.21,.72,.07)); c*=l/(l+uTone.x); c/=1.+.05*c;
  c=c*uRoom*mix(vec3(1.),uWall,smoothstep(-.1,.8,dot(normalize(d.xz+1e-5),uSide.xy)))+uFill; c+=uBy*smoothstep(.62,.98,dot(d,vec3(.62,.06,-.782))); /* the lit wall behind it, to the right: the crown and that flank mirror it */ c*=mix(vec3(1.),uGround,smoothstep(.015,-.03,d.y));${n ? ` for(int i=0;i<${n};i++){ float a=degrees(acos(clamp(dot(d,uAt[i]),-1.,1.))), w=uWide[i].x; c+=uSun[i]*(smoothstep(w*1.25,w*.75,a)+uWide[i].y*exp(-a*a/500.)); }` : ''} return c; }`, { ...(n && { uAt: { value: suns.map(l => new THREE.Vector3(...l[0]).normalize()) }, uSun: { value: suns.map(l => new THREE.Vector3(...l[2])) }, uWide: { value: suns.map(l => new THREE.Vector2(l[1], l[3])) } }), uBy: { value: a.by }, uPhoto: { value: this.#photo }, uRoom: { value: a.room }, uFill: { value: a.fill }, uTone: { value: [a.deep, a.lift] }, uGround: { value: a.ground }, uWall: { value: a.wall[1] }, uSide: { value: [...a.wall[0], a.turn] } }); this.#skies.set(a, t = this.#soft.read(sky)); sky.dispose(); }
    this.#soft.use(t); this.#scene.environment = t.env; this.#u.uSteel.value.set(...(a.steel || [1, 1, 1, 0]));
  }
  // what the Yard, the Night Post and the Lamplighter mirror: their own room, about two degrees out of focus, and the sun, spread as thin cloud spreads it, or the lamps
  #yard({ view, fill, at, wide, sun, more = [], room = 'yard', blur = 3.4 }) {
    const all = [[at, wide, sun], ...more], n = all.length;
    return this.#soft.paint(1024, 512, `uniform sampler2D uPhoto; uniform vec3 uRoom, uFill, uAt[${n}], uSun[${n}]; uniform float uWide[${n}];
vec3 sky(vec3 d){ vec3 c=vec3(0.); float n=0., up=asin(clamp(d.y,-1.,1.)), wide=1./max(.2,cos(up)); vec2 q=vec2(.5+atan(d.x,-d.z)*.15915494,.5+up*.31830989)*vec2(512.,256.);
  for(int k=0;k<48;k++){ float r=sqrt((float(k)+.5)/48.), a=float(k)*2.39996, w=exp(-1.5*r*r); ivec2 p=ivec2(floor(q+vec2(cos(a)*wide,sin(a))*r*${blur.toFixed(2)})); c+=w*(exp2(texelFetch(uPhoto,ivec2((p.x+1024)%512,clamp(p.y,0,255)),0).rgb*15.0335)-1.)/64.; n+=w; }
  c=c/n*uRoom+uFill; for(int i=0;i<${n};i++){ float a=degrees(acos(clamp(dot(d,normalize(uAt[i])),-1.,1.))); c+=uSun[i]*(smoothstep(uWide[i]*1.25,uWide[i]*.75,a)+.05*exp(-a*a/500.)); } return c; }`, { uPhoto: { value: this.#view[room] }, uRoom: { value: view }, uFill: { value: fill }, uAt: { value: all.map(l => new THREE.Vector3(...l[0])) }, uSun: { value: all.map(l => new THREE.Vector3(...l[2])) }, uWide: { value: all.map(l => l[1]) } });
  }
  #shoot(size, place = this.#place, q = 1, dt = null) {
    this.#picture(size, place, q, dt); const ring = this.#wave; if (ring) { V.set(0, 0, 0).applyMatrix4(this.#w.matrixWorld).project(this.#cam); this.#waves.draw(ring.t, size[0] / size[1], V.x, V.y); }
  }
  // the picture as it is now is kept, and from here on room n opens in it
  #open(n) { this.#shoot(this.#size); (this.#waves ??= new Ring(this.#r)).keep(TINTS[n]); this.#wave = { t: 0, from: 1 - n, to: n }; if (!this.#held) this.#pull[0] = -0.55; /* it swings in, as in space */ }
  #picture(size, place, q, dt) {
    if (this.space) return this.#float(...size, q, dt);
    const v = this.#v, a = floor(v), trip = this.#trip ?? (this.#d === 0 && v > a && !this.#pose ? { a, b: a + 1, t: v - a } : null); if (!trip || !this.#trip && a === 2) return this.#side(size, place, q); // from the Reservoir to the Lamplighter one walks, through the arch
    const s = way(trip.t), side = (n, out) => { this.#v = n; this.#in = { ...s, far: out !== trip.b < trip.a }; this.#side(size, place, q); };
    if (s.over < 1) side(trip.a, false); this.#over = s.over || 1; if (s.over > 0) side(trip.b, true); this.#over = 1; this.#in = null; this.#v = v;
  }
  #side([w, h], [x, y, s], q) {
    // which watch: the one of the room behind or before us. Between rooms it changes where nobody can see it, behind the ground or in the dark
    const m = clamp(floor(this.#v + (this.#v > 2 ? 0.55 : 0.5)), 0, 3); if (m !== this.#model || !this.#now) { this.#model = m; this.set(WATCHES[m].look); this.#fresh = true; }
    const into = this.#in, near = into?.near ?? 0, d = this.#d, v = this.#v, P = this.#p = clamp(d - 1, 0, 7), bare = !!this.#pose, share = bare ? 0 : this.#share(), pose = this.#stand(P), c = this.#cam, tall = upright(w, h), H = halfHigh(w, h), tan10 = Math.tan(PI / 18), wide = max(1, h / w);
    // the ring of the page takes over between the strap and the first step, and gives the picture back at the end
    const loupe = bare ? 1 : smooth(1, 1.9, d) * (1 - smooth(7, 8, d)), close = bare ? 0 : (1 - share) * (1 - loupe) * (d < 7), S = mix(1, s, loupe), end = near ? halfInside(w, h) : 1, half = exp(mix(mix(Math.log(pose[2] / S * wide), Math.log(H), share), Math.log(end), near)), z = exp(mix(mix(Math.log(half / tan10), Math.log(STAND), share), Math.log(end / tan10), near));
    x = x * loupe + (tall ? 0.2 : 0.6) * close; y = y * loupe + (tall ? 0.3 : 0) * close + (tall ? LIFTED / H : 0) * share * (1 - near);
    c.fov = Math.atan(half / z) * 360 / PI; c.aspect = w / h; c.position.z = z; const dim = bare ? 0 : (d < 1.5 ? 1 - smooth(1, 1.3, d) : smooth(7.45, 7.95, d)) * (1 - this.#jump); c.near = dim ? 8 : max(4, z - 130); c.far = dim ? 1500 : z + 160; c.updateProjectionMatrix();
    c.projectionMatrix.elements[8] = -x; c.projectionMatrix.elements[9] = -y; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    // the tunnel of the Night Post: its lamps are down while the visitor stands there, and what they no longer light, the paint on the dial does
    const dark = m === 1 && !bare ? this.#dark * smooth(0.5, 0.1, abs(v - 1)) * share * (1 - smooth(0, 0.4, into?.open ?? 0)) : 0, lamp = exp(-OUTAGE * dark), hour = this.#g.hour.rotation.z, minute = this.#g.minute.rotation.z; this.#walk.lamp = lamp; this.#u.uGlow.value = dark; this.#u.uHands.value.set(-sin(hour), cos(hour), -sin(minute), cos(minute)); this.#mat.crystal.emissive.setRGB(0.0004, 0.0019, 0.0015).multiplyScalar(dark);
    const W = this.#w, [hang, turn] = this.#walk.stand(v, m, dim, this.#time, z, V.copy(W.position).sub(this.#away).toArray()); // the room stays put, only the piece moves in it
    W.position.add(V.set(...hang).multiplyScalar(1 - near)); if (turn) W.rotation.y += turn;
    // on the way to the square the light goes out and the lamps there bring it back. At the end of the bench it dips for a moment, while the room's own takes over
    const f = v - 2, bench = !bare && P > 0.96 && P < 6.55 && this.whole, night = f > 0 && f < 1 ? 1 - smooth(0.24, 0.42, f) * (1 - smooth(0.56, 0.86, f)) * 0.97 : 1, dip = P > 6 ? 1 - 0.92 * exp(-pow((P - 6.55) / 0.1, 2)) : 1; this.#lit(bench || bare ? 4 : m); this.#scene.environmentIntensity = night * dip * lamp * (m === 1 ? 1 + 0.45 * smooth(0, 0.6, into?.open ?? 0) : 1); // blued steel in a tunnel: to see into it, it takes more light
    W.visible = this.#jump < 0.5 || dim > 0;
    // the opening over the dial mirrors in what stands round it, once the dial is there
    const eight = this.#look.case === 'octagon', steps = this.#look.case === 'lantern', up = P < 1 || P > 4.95; this.#u.uPlane.value.set(eight ? OCTAGON.open : 16.35, eight ? 1 : steps ? 2 : 0, up ? (m === 1 ? 0.12 : 1.05) * (1 - smooth(0, 0.12, into?.open ?? 0)) : 0);
    if (into?.open > 0.02) this.#soft.fit([0, 0, -4], mix(40, 30, near)); else if (P > 1 && P < 4.9) this.#soft.fit([0, 0, -4], 18); else if (steps) this.#soft.fit([0, 0, -19], 33, 2); else this.#soft.fit([0, 0, -16], 31); this.#soft.update(this.#fresh); this.#fresh = false;
    this.#draw(q, z, pose[7], min(half, 40), x, y);
  }
  // In space: orbit.js says how the watch lies, where its parts are, what stands behind it and which light falls. dt: how long this picture took, null for one that stands alone
  #float(w, h, q, dt) {
    const o = this.space, m = Math.round(this.#v), own = this.#list[m], c = this.#cam, W = this.#w, g = this.#g, u = this.#u; if (m !== this.#model || !this.#now) { this.#model = m; this.set(own.look); this.#fresh = true; }
    const s = o.shot(this.#d, w, h, { time: this.#time, lean: this.#lean, model: m }); this.#p = 7; this.#pose = s.pose; this.#stand(7); this.#pose = null; o.arrange(g, this.#m, this.#later, this.#soft); W.updateMatrixWorld(true);
    const half = s.half, z = half / Math.tan(PI / 18); c.fov = 20; c.aspect = w / h; c.position.z = z; c.near = o.out ? max(3, min(z - 150, z * 0.2)) : max(3, z - 150); c.far = z + 420; /* a part that is out comes close to the camera */ c.updateProjectionMatrix(); c.projectionMatrix.elements[8] = -s.sx; c.projectionMatrix.elements[9] = -s.sy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld();
    const glow = own.glow ? s.glow : 0, hour = g.hour.rotation.z, minute = g.minute.rotation.z; u.uGlow.value = glow; for (const k in own.glow) u[k].value.fromArray(own.glow[k]); u.uLit.value = o.charge; u.uHands.value.set(-sin(hour), cos(hour), -sin(minute), cos(minute)); this.#mat.crystal.emissive.setRGB(0.0004, 0.0019, 0.0015).multiplyScalar(glow);
    o.dress({ cam: c, W, z, half, w, h, lean: this.#lean, dt }); const out = o.bring(c, W, z); this.#lit(m); this.#scene.environmentIntensity = mix(s.env * (1 - s.open * (1 - o.left) - s.lid * (1 - s.open) * (1 - o.deep)), min(0.72, 0.88 * o.left), out ? out.t : 0); W.visible = true;
    u.uPlane.value.set(own.open, 0, s.open > 0.02 || out ? 0 : own.mirror);
    if (out && out.t > 0.3) this.#soft.fit(out.at.toArray(), out.r); else if (s.open > 0.04) this.#soft.fit([0, 0, -4], 92); else if (s.lid > 0.6) this.#soft.fit([0, 0, -6], 24); else if (s.half < 13 && s.lid < 0.01) this.#soft.fit([0, 5, 0], 13, 2.5); else this.#soft.fit([0, 0, -16], 31);
    this.#soft.update(this.#fresh); this.#fresh = false; this.#draw(q, out ? mix(z, out.far, out.t) : z, out ? mix(s.blur, 0.03, out.t) : s.blur, min(half, 40), s.sx, s.sy); o.over(this.#rt, this.#lens.material.uniforms.uPart.value.toArray());
  }
  // in the close-ups the page shows only what is inside the ring: leave the rest out
  #cut(w, h) {
    const b = this.#box, t = this.#rt, r = this.#r; if (this.#asleep) { t.scissor.set(0, 0, w, h); r.setScissor(0, 0, 1, 1); r.setScissorTest(true); return; } if (!b) { t.scissor.set(0, 0, w, h); r.setScissorTest(false); return; }
    const [W, H] = this.#size, edge = h * 0.0125 + 3, x = max(0, floor(b[0] / W * w - edge)), y = max(0, floor(b[1] / H * h - edge)); t.scissor.set(x, y, min(w - x, b[2] / W * w + 2 * edge), min(h - y, b[3] / H * h + 2 * edge)); r.setScissor(b[0] - 2, b[1] - 2, b[2] + 4, b[3] + 4); r.setScissorTest(true);
  }
  // q: draw on a part of the buffer only and stretch it. A new buffer in the middle of a scroll would cost a hitch, this costs nothing
  #draw(q, z, blur, high, x, y) {
    const r = this.#r, t = this.#rt, u = this.#lens.material.uniforms, W = t.width, H = t.height, w = max(1, floor(W * q)), h = max(1, floor(H * q)), c = this.#cam; t.viewport.set(0, 0, w, h); r.setScissorTest(false); const near = this.#in?.near ?? 0, room = this.#walk.root; if (near < 0.55 && (!near || this.#size !== this.#turns || (this.#odd = !this.#odd))) this.#walk.reflect(this.#scene, c, w, h); this.#turns = this.#size; /* on the way the wet floor is drawn every second time, and inside the watch not at all, nor the room behind the plate */ room.visible = !!this.space || !(this.#in?.turn > 0.995); this.#cut(w, h); r.setRenderTarget(t); r.render(this.#scene, c); r.setRenderTarget(null);
    u.uK.value.set(c.near, c.far, z, blur * h * 0.075); u.uMost.value = h * 0.0125; u.uPart.value.set(w / W, h / H); u.uPx.value.set(1 / W, 1 / H);
    const g = this.#half, k = t.scissor, tan = Math.tan(c.fov * PI / 360); u.uTan.value.set(tan * c.aspect, tan, x, y); u.uReach.value = high * 0.17; g.viewport.set(0, 0, w / 2, h / 2); g.scissor.set(k.x / 2, k.y / 2, k.z / 2, k.w / 2); r.setRenderTarget(g); r.render(this.#corners, c); r.setRenderTarget(null); const m = this.#lens.material; m.blending = this.#over < 1 ? THREE.CustomBlending : THREE.NoBlending; m.blendAlpha = this.#over; r.autoClear = this.#over === 1; r.render(this.#lens, c); r.autoClear = room.visible = true;
  }
  #scale(w, h, k = min(devicePixelRatio || 1, this.#cap, Math.sqrt(this.#most / (w * h)))) { this.#r.setPixelRatio(k); this.#r.setSize(w, h, false); this.#rt.setSize(max(1, floor(w * k)), max(1, floor(h * k))); this.#half.setSize(max(1, this.#rt.width >> 1), max(1, this.#rt.height >> 1)); this.#walk.size(w, h); }
  #fit() { const c = this.#canvas; this.#size = [c.clientWidth || 1, c.clientHeight || 1]; this.#scale(...this.#size); }
  #breath = () => (this.whole && !this.#asleep ? frame : pause)(); // between two pieces of work: a frame when somebody scrolls, else only a moment
  #ask() { if (!this.#raf && !this.#dead && this.#size && !this.#asleep) this.#raf = requestAnimationFrame(t => this.#frame(t)); }
  #frame(t) {
    this.#raf = 0; clearTimeout(this.#timer); if (!this.#seen || document.hidden) { this.#last = 0; return; }
    if (this.#still && this.#last && t - this.#last < 25 && this.#to[0] === this.#v && this.#to[1] === this.#d) { this.#ask(); return; } // at rest the watch and its room only drift: every second frame, in full
    const dt = this.#last ? min(0.25, (t - this.#last) / 1000) : 0, calm = this.#calm.matches; this.#last = t; let more = this.#go(dt, calm); const d = this.#d, p = clamp(d - 1, 0, 7), out = !!this.space || d < 2 || p > 6.6;
    if (this.space) { const o = this.space, r = o.rate, a = this.#g.hour.rotation.z, b = this.#g.minute.rotation.z, h = this.#pull; if (this.#stale) this.#set(); if (!calm) { this.#time += dt; this.#beat += dt * BEATS * r; for (let i = 0; i < 2; i++) this.#lean[i] += (this.#aim[i] - this.#lean[i]) * (1 - exp(-dt * 2.6)); } if (!this.#held) for (let i = 0; i < 2; i++) { h[i] = calm || abs(h[i]) < 1e-3 ? 0 : h[i] * exp(-dt * 3.2); if (h[i]) more = true; } if (o.tick(dt, calm, [[-sin(a), cos(a)], [-sin(b), cos(b)]], this.#aim)) more = true; }
    else if (calm) { if (!this.#held) this.#pull = [0, 0]; }
    else {
      this.#time += dt; for (let i = 0; i < 2; i++) this.#lean[i] += (this.#aim[i] - this.#lean[i]) * (1 - exp(-dt * 2.6)); if (!out) this.#stale = true; else if (this.#stale && (p > 6.55 || p < 0.5)) this.#set(); const run = smooth(2.8, 2.98, p) * (1 - smooth(3.1, 3.34, p)); if (p < 1 || p > 3.95) this.#beat += dt * BEATS; if (run) { this.#spin += dt * run * 0.62; more = true; }
      if (p > 3.95 && p < 4.95) more = true; // the balance is in sight
      if (!this.#held) { const a = this.#pull; for (let i = 0; i < 2; i++) { a[i] = abs(a[i]) < 1e-3 ? 0 : a[i] * exp(-dt * 3.2); if (a[i]) more = true; } }
    }
    const ring = this.#wave; if (ring) { ring.t += calm ? 1 : min(dt, 0.05) / SPREAD; if (ring.t >= 1) this.#wave = null; more = true; }
    const still = !calm && !more && !this.#moved && out && this.#walk.alive; if (still !== this.#still) { this.#still = still; this.#slow = 0; if (still) this.#low = 1; } /* the way here may have made the picture coarser: at rest it starts again in full */ if (still) more = true;
    if (this.#dark !== this.#wish) { const left = this.#wish - this.#dark; if (calm || abs(left) < 0.004) this.#dark = this.#wish; else { this.#dark += left * (1 - exp(-dt * WANE)); more = true; } }
    // while the page scrolls the picture may be a little coarser, and more so when it comes too slowly. When the scroll rests, it goes up in full again
    if (dt && dt < 0.2 && this.#flow) this.#slow = this.#slow * 0.8 + dt * 0.2; if (this.#slow > (still ? 0.045 : 0.0195) && this.#low > 0.6) { this.#low -= 0.1; this.#slow = still ? 0.033 : 0.0167; }
    let q = this.#low; if (this.#moved) { if (t - this.#moved > 120) { q = this.#low = 1; this.#slow = this.#moved = 0; } else { q = min(q, Math.sqrt(MOVING / (this.#rt.width * this.#rt.height))); more = true; } }
    this.#shoot(this.#size, this.#place, q, dt);
    this.#flow = more; // a pause between two beats is not a slow frame
    if (more) this.#ask(); else if (!calm && (out || p < 1 || p > 4.7)) this.#timer = setTimeout(() => this.#ask(), out ? untilRest(this.#beat) * 1000 / BEATS + 1 : 1000 / BEATS / 3); else this.#last = 0; // only the seconds hand moves: one picture a beat, when it has stepped, and three while the balance may still be seen from the side
  }
  // in its room a watch shows eight past ten, as in a shop window: the hands stand clear of the name on the dial. The seconds are the real ones. Whole teeth of the escape wheel, 0.4 s, so the lever still meets one
  #set() { const now = SHOWN - 36 + Date.now() / 1000 % 60; this.#clock = Math.round((now - escapement(this.#beat).step / BEATS) / 0.4) * 0.4; this.#spin = 0; this.#stale = false; }
  // Goes to where the page says. A room or a part that is not there yet is waited for, and then the camera comes after at its own pace. A jump over a whole room is a short blackout
  #go(dt, calm) {
    const [v, d] = this.#to, from = this.#v, was = this.#d, o = this.space, can = this.whole ? d : o ? min(d, 2.8) : d >= 7.99 ? 0 : min(d, 1), there = this.#varied || v < 0.45; this.#walk.tend(v); let V = from, D = can, more = false;
    if (o) { if (Math.round(v) !== from && this.#varied /* not one of the others is there before that, number 0 neither: the page may begin with any of them */ && o.has(v)) { if (!calm) { this.#shoot(this.#size); o.keep(); o.open(v); } V = Math.round(v); more = true; } }
    else if (!calm && !this.#trip && !this.#jump && was === 0 && from + Math.round(v) === 1) { // the Yard and the Night Post: as from planet to planet, a ring of light
      D = 0; if (there && this.#walk.has(1 - from)) { this.#open(1 - from); V = 1 - from; more = true; }
    }
    else if (!this.#trip && was === 0 && !this.#jump && from >= 2 && (from > 2 || v > 2) && (from < 3 || v >= 2 && v < 3)) {
      // the old way between the last two: on foot, as the scroll goes. Who wants to go elsewhere from the middle of it first walks out of it
      const to = clamp(v, 2, 3), ok = there && this.#walk.has(to); if (!ok || abs(to - from) > 0.25) this.#late = true; if (ok) { if (!this.#late || calm) V = to; else { V = from + sign(to - from) * min(abs(to - from), dt * 1.5); more = true; } if (V === to) this.#late = false; } more ||= to !== v;
    }
    else if (this.#trip || !calm && was === 0 && abs(v - from) > 0.004 && !this.#jump) {
      // one watch comes apart and closes as the next. It goes at its own pace, at most as far as the scroll says, and waits before the middle for a room that is not there yet
      const k = this.#trip ??= { a: Math.round(from), b: 0, t: 0 }, s = sign(v - k.a); let back = false; if (k.t < 0.4 && s) { const b = abs(v - k.a) <= 1 ? k.a + s : Math.round(v); back = k.a + b === 1; /* first home, then the ring */ if (!back && b !== k.b) { k.b = b; if (s !== sign(from - k.a)) k.t = 0; } }
      const want = back ? 0 : abs(k.b - k.a) === 1 ? clamp((v - k.a) / (k.b - k.a)) : Math.round(v) === k.a ? 0 : 1, most = !this.whole ? 0 : there && this.#walk.has(k.b) ? 1 : 0.43, step = dt / TRIP; k.t = clamp(min(k.t + clamp(want - k.t, -step, step), max(most, 0)));
      const to = sign(k.b - k.a); V = k.t < 0.5 ? k.a + to * k.t : k.b - to * (1 - k.t); more = true; D = 0; if (k.t === want && (want === 0 || want === 1)) { V = want ? k.b : k.a; this.#trip = null; } else if (k.t === want) more = false;
    }
    else if (abs(v - from) > 1.2 || this.#jump && v !== from) { this.#jump = calm ? 1 : min(1, this.#jump + dt * 5); more = true; if (this.#jump === 1 && there && this.#walk.has(v)) V = v; }
    else { if (this.#jump) { this.#jump = calm ? 0 : max(0, this.#jump - dt * 3.4); more = this.#jump > 0; } if (there && this.#walk.has(v)) V = v; }
    if (D !== d) this.#behind = true; else if (this.#behind && !calm && abs(d - was) > 0.004) { D = was + sign(d - was) * min(abs(d - was), dt * max(1.2, abs(d - was) * 4)); more = true; } else this.#behind = false;
    if (V !== from || D !== was) { this.#v = V; this.#d = D; this.#moved = this.#last; more = true; } return more;
  }
  #events() {
    const c = this.#canvas, on = (t, n, f) => { t.addEventListener(n, f); this.#off.push(() => t.removeEventListener(n, f)); };
    const ro = new ResizeObserver(() => { this.#fit(); if (this.#asleep) return; this.#shoot(this.#size); this.#ask(); }), io = new IntersectionObserver(l => { this.#seen = l.at(-1).isIntersecting; this.#last = 0; if (this.#seen) { this.#stale = true; this.#ask(); } }); ro.observe(c); io.observe(c); this.#off.push(() => { ro.disconnect(); io.disconnect(); });
    on(document, 'visibilitychange', () => { this.#last = 0; this.#stale = true; this.#ask(); }); this.#set();
    for (const n of ['pointermove', 'pointerdown']) on(window, n, e => { if (e.pointerType === 'mouse' || this.space) { this.#aim = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; if (this.space) this.#ask(); } }); on(document.documentElement, 'pointerleave', () => { this.#aim = [0, 0]; }); for (const n of ['pointerup', 'pointercancel']) on(window, n, e => { if (this.space && e.pointerType !== 'mouse') this.#aim = [0, 0]; }); // in space the pointer, or the finger, is a lamp; without one it goes its own way
    on(window, 'deviceorientation', e => { if (this.space || e.gamma === null) return; const q = this.#level ??= [e.gamma, e.beta]; this.#aim = [e.gamma, e.beta].map((a, i) => { q[i] += (a - q[i]) * 0.01; return clamp((a - q[i]) / 18, -1, 1); }); }); // where the phone is held becomes level after a while
    on(this.#calm, 'change', () => this.#ask()); on(c, 'webglcontextrestored', async () => { await again().catch(() => {}); if (this.#dead) return; this.#skies.clear(); this.#fresh = true; this.#ask(); }); // the reflections were only on the graphics card: they are painted again
    on(c, 'pointerdown', e => { if (!this.#drag || e.button) return; this.#held = [e.clientX, e.clientY, ...this.#pull]; c.setPointerCapture(e.pointerId); });
    on(c, 'pointermove', e => { const h = this.#held; if (!h) return; this.#pull = [clamp(h[2] + (e.clientX - h[0]) * 0.006, -1.1, 1.1), e.pointerType === 'mouse' ? clamp(h[3] + (e.clientY - h[1]) * 0.005, -0.5, 0.7) : 0]; this.#ask(); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) on(c, n, () => { this.#held = null; this.#ask(); });
  }

  // ---------------------------------------------------------------- for the pages
  set(part) { const next = { ...this.#look, ...part }; for (const k in next) if (!LOOKS[k] || !(next[k] in LOOKS[k])) throw new RangeError('This watch cannot be made: ' + JSON.stringify(part)); this.#look = next; if (this.#now) this.#paint(this.#colours(next)); }
  // v: the room, 0 to 3, and the way between them. d: 0 the watch in its room, 1 close to its strap, 2 to 7 the making, 8 finished, in its room again. No memory: the same v and d, the same picture
  go(v, d = 0) { v = clamp(v, 0, 3); d = clamp(d, 0, 8); if (this.#calm.matches) { v = Math.round(v); if (!this.space) d = Math.round(d); } if (v !== this.#to[0] || d !== this.#to[1]) { this.#to = [v, d]; this.#ask(); } }
  lights(on) { this.#wish = on ? DUSK : 1; this.#ask(); } // the lamps in the tunnel of the Night Post
  get at() { const r = this.#wave; return { ring: !!r, words: r ? mix(r.from, r.to, min(1, r.t * 2.5)) : this.#v, /* where the words are: they change while the ring opens */ v: this.#v, d: this.#d, model: this.#model, rooms: this.#walk.loaded }; }
  drag(on) { this.#drag = !!on; this.#canvas.style.cursor = on ? 'grab' : ''; if (!on) this.#held = null; }
  loupe(box) { this.#box = box; } // the part of the canvas the page shows: left, bottom, width, height in pixels, or null for all of it. Say it before `go`
  place(...at) { if (at.some((v, i) => v !== this.#place[i])) { this.#place = at; this.#ask(); } }
  // A picture of a room, or with a `pose` of the bare watch on a transparent ground. Drawn on the live canvas and put back before the browser paints, so nobody sees it
  async still(width, height, { look, v = this.#v, d = this.#d, pose = null, place = [0, 0, 0.96], beat = 0.5, time = 0, dark = DUSK, type = 'image/png', quality } = {}) {
    await this.full; while (!this.#walk.has(v)) { this.#to[0] = v; await this.#walk.tend(v); await pause(); } const box = this.#box; this.#box = null; const keep = [this.#look, this.#v, this.#d, this.#pose, this.#pull, this.#beat, this.#spin, this.#model, this.#clock, this.#time, this.#lean, this.#jump, this.#dark, this.#wave];
    this.#wave = null; this.#dark = dark; this.#v = v; this.#d = d; this.#pose = pose && pad(pose); this.#pull = [0, 0]; this.#beat = beat; this.#spin = 0; this.#clock = SHOWN; this.#time = time; this.#lean = [0, 0]; this.#jump = 0; const size = this.#size; this.#size = [width, height]; if (look) this.set(look); this.#scale(width, height, 1); this.#fresh = true; this.#shoot([width, height], place); this.#fresh = true;
    const c = document.createElement('canvas'); c.width = width; c.height = height; c.getContext('2d').drawImage(this.#canvas, 0, 0); const look2 = keep[0];
    [, this.#v, this.#d, this.#pose, this.#pull, this.#beat, this.#spin, this.#model, this.#clock, this.#time, this.#lean, this.#jump, this.#dark, this.#wave] = keep; this.#size = size; this.set(look2); this.#box = box; this.#fit(); this.#shoot(this.#size);
    return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('No picture'))), type, quality));
  }
  // for the loading screen: draws the canvas as it will be at v, d, so that everything in that picture is on the graphics card. The next go() puts the page's own place back
  async show(v, d = 0, dark = DUSK) { while (!this.#walk.has(v)) { await this.#walk.tend(v); await pause(); } this.#to = [this.#v, this.#d] = [v, d]; this.#jump = 0; this.#trip = this.#wave = null; this.#dark = dark; if (!this.space && v === 1 && !d) { const pull = this.#pull; this.#pull = [...pull]; this.#open(1); this.#pull = pull; } /* the ring too is made ready */ this.#shoot(this.#size, this.#place, this.#asleep ? TINY : 1); this.#wave = null; this.#dark = DUSK; }
  rest(on) { this.#seen = !on; this.#last = 0; if (!on) this.#ask(); } // the page lies behind the other one: nothing is drawn
  // the loading screen is about to go: the page's own place, at once and in full
  wake() { if (!this.#asleep) return; this.#asleep = false; if (this.whole && this.#walk.has(this.#to[0])) { [this.#v, this.#d] = this.#to; this.#jump = 0; this.#trip = this.#wave = null; this.#shoot(this.#size); } this.#ask(); }
  // where the whole watch stands on the page: left, top, right, bottom in parts of the canvas. The tests ask
  bounds() {
    const c = this.#cam, b = [9, 9, -9, -9], p = new THREE.Vector3(); this.#w.updateMatrixWorld(true); c.updateMatrixWorld(true);
    this.#w.traverseVisible(o => { const a = o.isMesh && o.geometry.attributes.position; if (!a) return; for (let k = 0, n = o.isInstancedMesh ? o.count : 1; k < n; k++) for (let i = 0; i < a.count; i += 7) { p.fromBufferAttribute(a, i); if (o.isInstancedMesh) { o.getMatrixAt(k, M4); p.applyMatrix4(M4); } p.applyMatrix4(o.matrixWorld).project(c); const x = p.x / 2 + 0.5, y = 0.5 - p.y / 2; b[0] = min(b[0], x); b[1] = min(b[1], y); b[2] = max(b[2], x); b[3] = max(b[3], y); } }); return b;
  }
  dispose() {
    this.#dead = true; cancelAnimationFrame(this.#raf); clearTimeout(this.#timer); this.#off.forEach(f => f()); this.#walk.dispose(); this.#waves?.dispose(); this.#photo?.dispose(); this.#soft.dispose(); this.#skies.forEach(t => t.env.dispose());
    this.#scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { m.map?.dispose(); m.dispose(); } }); this.#rt.depthTexture.dispose(); this.#rt.dispose(); this.#half.dispose(); for (const o of [this.#lens, this.#corners]) { o.geometry.dispose(); o.material.dispose(); } this.#r.dispose();
  }
}
