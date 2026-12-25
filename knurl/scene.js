// The 3D stage: one can in front, a crowd of them behind, a wall that turns into the world of each flavour, a wet floor, sparks, spray, fruit and the crate. The scroll place p (chapters 0 to 11, see data.mjs) and the picked flavour decide everything but the taps, the sparks, the drift and the half second in which a can lands.
import * as T from './vendor/three.module.min.js';
import { FLAVOURS, CLOSE, MACRO, RING, WORLD, BACKS, OPEN, ROW, LAST, FALL } from './data.mjs';
import { label, panel, water, lid, noise, pool, W, H, BACK, PANEL } from './label.js';
import * as S from './shapes.js';
const { PI, sin, cos, min, max, floor, abs, tan, exp, round, sign } = Math, TAU = PI * 2, VIEW = 10, FOV = 28, FAR = VIEW / 2 / tan(FOV / 2 * PI / 180);
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t, part = (v, a, b) => clamp((v - a) / (b - a)), ease = t => t * t * (3 - 2 * t), hit = t => t * t * t; // hit: falls faster and faster, stops dead
const REST = 5; // the seconds the picture drifts on after the last touch
const N = FLAVOURS.length, MANY = 26, breathe = () => new Promise(ok => { const c = new MessageChannel; c.port1.onmessage = ok; c.port2.postMessage(0); });

// Where the can stands in the first two pictures: x in half widths of the window, y and size in units (the window is 10 high), then its turns. home.css puts the still at HERO. The later places, the nearest look at the grip among them, are worked out in #stage.
const WIDE = [{ x: 0.40, y: -0.05, s: 1.66, rx: 0.2, ry: -0.42, rz: -0.24 }, { x: 0.42, y: 7.0, s: 4.7, rx: 0, ry: 0.5, rz: -0.12 }];
const TALL = [{ x: 0.12, y: 1.72, s: 1.06, rx: 0.2, ry: -0.42, rz: -0.24 }, { x: 0, y: 5.3, s: 2.4, rx: 0, ry: 0.5, rz: -0.12 }];
// How each drink behaves once it is out: its colour, the ribbon (turns, thickness, lumps, speed), the spray (size of a drop, mist, spread) and whether there is ice about.
const LOOK = {
  scald: { drink: '#ff3207', ribbon: [1.35, 0.2, 0.5, 0.5], spray: [1, 1.3, 0.75], ice: 0 }, wince: { drink: '#ffcb12', ribbon: [1.9, 0.12, 0.9, 0.8], spray: [0.9, 0.9, 1.0], ice: 0 },
  bruise: { drink: '#5a12c4', ribbon: [1.1, 0.27, 0.35, 0.25], spray: [1.0, 0.9, 0.7], ice: 0 }, numb: { drink: '#8ff4ff', ribbon: [1.6, 0.12, 0.7, 0.6], spray: [0.7, 1.9, 0.9], ice: 3 },
  flinch: { drink: '#a6f5bf', ribbon: [1.5, 0.14, 0.8, 0.7], spray: [0.85, 0.9, 1.0], ice: 2 }, welt: { drink: '#ffbf45', ribbon: [0.95, 0.31, 0.25, 0.18], spray: [1.25, 0.6, 0.65], ice: 0 },
};

const time = { value: 0 }, soot = { value: null }, wet = { value: null }, labels = { value: null }, backs = { value: null }, sharp = { value: 0 }, spot = { value: new T.Vector4 }, wipe = { value: 0 }, sweep = { value: 0 }, hues = { value: FLAVOURS.map(f => new T.Color(f.a)) }, page = { value: new T.Color }, lampA = { value: new T.Color }, lampB = { value: new T.Color('#f3f6ff') };
// There is one room of light for everything. Its red is the lamp in the flavour's colour, its green the white lamps, its blue the lamp on the right; here they get their real colours.
const GLOW = 'vec3 glow(vec3 c){ return lampA*c.r + vec3(c.g) + lampB*c.b; }\n', USE = '#include <lights_fragment_maps>\niblIrradiance = glow(iblIrradiance); radiance = glow(radiance);\n#ifdef USE_CLEARCOAT\nclearcoatRadiance = glow(clearcoatRadiance);\n#endif';
const lamps = { uniforms: { lampA, lampB }, ink: 'uniform vec3 lampA, lampB; ' + GLOW, use: USE };
const EACH = 'attribute vec4 each, more; uniform vec3 hues[' + N + ']; flat varying vec4 vEach, vMore; flat varying vec3 hueA, hueB;\n', EACHUSE = '#include <begin_vertex>\nvEach = each; vMore = more; hueA = hues[int(each.x+.5)]; hueB = hues[int(each.y+.5)];'; // each: flavour, the next flavour, how far that has burnt down, how wet. more: light, how deep in the crate, is it the can in front
const SEEN = 'flat varying vec4 vEach, vMore; flat varying vec3 hueA, hueB; vec3 lampA; uniform vec3 lampB; ' + GLOW;
const GLSL = `
float saw(float x){ return abs(fract(x)-.5)*2.; }
float side(float x, float w){ float f = fract(x); return clamp((f-.5)/w,-1.,1.)*clamp((.5-abs(f-.5))/w,0.,1.); }
vec2 any2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
float row(float x, float s){ float i = floor(x), f = fract(x); return mix(fract(sin(i*12.9898+s)*43758.5453), fract(sin((i+1.)*12.9898+s)*43758.5453), f*f*(3.-2.*f))-.5; }
// the marks the cutter left: fine lines along the groove. x: down the face, y: along it. Lines too fine for the window fade out before they can flicker
float mill(vec2 p, float fw){ float wave = p.x+.012*row(p.y*2.3,3.); return .28*row(wave*37.,1.)*smoothstep(.6,.25,fw*37.)*(.7+row(p.y*3.+floor(wave*37.)*5.,7.)) + .95*(abs(fract(wave*58.)-.5)*2.-.5)*(.65+row(wave*11.+p.y*1.7,9.))*smoothstep(.36,.14,fw*58.) + .7*row(wave*97.,2.)*smoothstep(.6,.25,fw*97.) + .75*row(wave*211.,4.)*smoothstep(.65,.3,fw*211.); }
// a bead of water on the cut metal: how far from its middle (right, up, both; the edge is 1) and how much of the dot it covers. ab, the place on the grip, comes back as it looks through the water
vec4 bead(inout vec2 ab, inout float dark, float k, float keep, vec2 size, float stray, float fw){
  vec2 p = ab*k, c = floor(p), h = any2(c+k); if(h.x > keep) return vec4(0.,0.,9.,0.); vec2 d = (p-c-.5-(any2(c+9.)-.5)*stray)/k; float r = mix(size.x,size.y,h.y*h.y);
  vec2 v = vec2(d.x+d.y,d.x-d.y)*vec2(.0714,.1)/r; v.y *= .84; float q = length(v)*(1.+.05*sin(atan(v.y,v.x)*3.+h.y*40.)), e = fw*.09/r, m = smoothstep(1.+e,1.-e,q); dark *= 1.-.6*(1.-m)*smoothstep(1.4,.95,length(v+vec2(-.12,.2)));
  if(m > 0.){ vec2 w = v*r*(.52+.26*q*q)*vec2(1.,1.19)/vec2(.1428,.2); ab += vec2(w.x+w.y,w.x-w.y)-d; } return vec4(v,q,m); }
`;
// the paint: matt black, gloss black, two inks that stand a hair above it, and bare black metal where the grip is cut
function skin() {
  const m = new T.MeshStandardMaterial({ color: '#fff', roughness: 0.5, metalness: 0 }); m.defines = { USE_UV: '' }; m.customProgramCacheKey = () => 'can';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { time, soot, wet, labels, backs, sharp, spot, wipe, sweep, hues, lampB });
    s.vertexShader = EACH + 'varying vec3 vUp, vOut, vHere, vSee;\n' + s.vertexShader.replace('#include <begin_vertex>', EACHUSE + ' vUp = normalMatrix*(mat3(instanceMatrix)*vec3(0.,1.,0.)); vOut = normalMatrix*(mat3(instanceMatrix)*vec3(position.x,0.,position.z)); mat4 mI = modelViewMatrix*instanceMatrix; vHere = position; vSee = position + (mI[3].xyz*mat3(mI))/dot(mI[0].xyz,mI[0].xyz);');
    s.fragmentShader = `uniform highp sampler2DArray labels; uniform sampler2D backs, wet, soot; uniform float sharp, wipe, sweep; uniform vec4 spot; varying vec3 vUp, vOut, vHere, vSee; ${SEEN}
#define LOW ${S.vOf(S.GRIP.low).toFixed(5)}
#define HIGH ${S.vOf(S.GRIP.high).toFixed(5)}
#define BOX vec3(${(BACK.w / 2 / W).toFixed(5)},${S.vOf(BACK.foot).toFixed(5)},${S.vOf(BACK.top).toFixed(5)})
#define LONG ${S.LENGTH.toFixed(5)}
#define cut vEach.z
#define damp vEach.w
#define A(p) texture(labels, vec3(p,vEach.x))
#define B(p) texture(labels, vec3(p,vEach.y))
${GLSL}\n` + s.fragmentShader
      .replace('#include <map_fragment>', `
  vec3 N0 = normalize(vNormal), Up = normalize(vUp), Tn = normalize(cross(Up,N0)), Bn = cross(N0,Tn); vec2 at = vUv, px = fwidth(at);
  float band = smoothstep(LOW-px.y,LOW+px.y,at.y)*smoothstep(HIGH+px.y,HIGH-px.y,at.y);
  float read = step(abs(fract(at.x+.5)-.5),BOX.x)*step(BOX.y,at.y)*step(at.y,BOX.z); /* the small print is nearly dry, so that it can be read */ vec4 w4 = texture2D(wet, at); vec2 slope = w4.xy*2.-1.; slope *= smoothstep(.0002,.002,dot(slope,slope))*damp*(1.-band)*(1.-.95*read); float frost = w4.b*damp*(.7+.6*texture2D(soot,at*vec2(5.,3.)).r), drop = smoothstep(.0,.04,dot(slope,slope));
  vec2 see = at - slope*vec2(.006,.007);
  float edge = at.y + .012*saw(at.x*${S.GRIP.teeth}.), over = smoothstep(cut-px.y,cut+px.y,edge), burn = exp(-abs(edge-cut)*70.);
  vec2 dot1 = vec2(1./${W}.,1./${H}.); vec4 ink = mix(A(see),B(see),over), inkX = mix(A(see+vec2(dot1.x*1.6,0.)),B(see+vec2(dot1.x*1.6,0.)),over), inkY = mix(A(see+vec2(0.,dot1.y*1.6)),B(see+vec2(0.,dot1.y*1.6)),over);
  vec3 hue = mix(hueA,hueB,over); lampA = hue; vec2 lift = vec2(max(inkX.r,inkX.g)-max(ink.r,ink.g), max(inkY.r,inkY.g)-max(ink.r,ink.g))*(1.-read);
  float crisp = clamp(dot1.x/max(px.x,1e-6)*1.1,1.,6.); ink = clamp((ink-.5)*crisp+.5,0.,1.);
  if(vMore.z > .5){ /* the can in front carries its small print on a sheet of its own, and one line of it is marked */ vec2 b0 = vec2((at.x > .5 ? at.x-1. : at.x)/(BOX.x*2.)+.5, (at.y-${PANEL.v.toFixed(5)})/${PANEL.h.toFixed(5)}); vec4 fine4 = texture2D(backs, b0); vec2 in2 = step(vec2(.004),b0)*step(b0,vec2(.996)); ink = mix(ink, fine4, in2.x*in2.y*sharp);
    vec2 r = (b0-spot.xy)/spot.zw; float on = step(0.,r.x)*step(r.x,wipe*1.02)*step(0.,r.y)*step(r.y,1.)*in2.x*in2.y; ink = mix(ink, vec4(1.-max(ink.r,ink.g),0.,0.,0.), on); }
  ink *= 1.-band; float printed = max(ink.r,ink.g), gloss = ink.b*(1.-printed);
  vec2 g2 = vec2(at.x*${S.GRIP.teeth}., (at.y-LOW)*LONG/${S.GRIP.tall}); vec2 ab = vec2(g2.x+g2.y, g2.x-g2.y); float fw = max(fwidth(ab.x),fwidth(ab.y)), det = vMore.z*band*smoothstep(.045,.016,fw), dark = 1.; vec4 drip = vec4(0.,0.,9.,0.); /* det: near enough to see how it was cut */
  if(det > 0.){ vec3 way = normalize(vSee); float qa = dot(way.xz,way.xz), qb = dot(vHere.xz,way.xz), qc = dot(vHere.xz,vHere.xz)-.972, qd = qb*qb-qa*qc, go = qd > 0. ? (-qb-sqrt(qd))/qa : 0.; vec3 on = vHere+way*go; vec2 dg = vec2(atan(on.x*vHere.z-on.z*vHere.x,dot(on.xz,vHere.xz))*${(S.GRIP.teeth / TAU).toFixed(5)},(on.y-vHere.y)/${S.GRIP.tall}), ab1 = ab+vec2(dg.x+dg.y,dg.x-dg.y);
    drip = bead(ab1, dark, 1., .2, vec2(.022,.046), .1, fw); if(drip.w <= 0.) drip = bead(ab1, dark, 2.7, .09, vec2(.004,.014), .5, fw); if(drip.w > 0.) ab = ab1; drip.w *= det; dark = mix(1.,dark,det); }
  float a = ab.x, b = ab.y, ta = saw(a), tb = saw(b), tw = max(fw*1.5,mix(.03,.05,det)), pick = smoothstep(-tw,tw,tb-ta), near = smoothstep(.55,.18,fw), sw = max(fw*1.2,.03);
  vec2 face = mix(vec2(side(b,sw),-side(b,sw)), vec2(side(a,sw),side(a,sw)), pick)*near; float high = mix(.55, mix(tb,ta,pick), near), cutter = 0., worn = 0., flat1 = 0.;
  if(det > 0.){ cutter = mix(mill(b*vec2(1.,0.)+a*vec2(0.,1.),fw), mill(vec2(a,b),fw), step(.5,pick))*det; flat1 = det*smoothstep(.885-fw*2.,.885+fw*2.,min(ta,tb)); face *= (1.+cutter*.34)*(1.-flat1); /* the points are blunted, the ridges rubbed bright */
    worn = det*max(smoothstep(.05+fw,.0,abs(ta-tb)-.012)*smoothstep(.12,.3,high)*(.55+.9*row(high*23.+floor(a)*3.+floor(b)*7.,5.)), flat1*.8); }
  float rim = smoothstep(0.,.012,min(at.y-LOW,HIGH-at.y));
  float grain = texture2D(soot,at*vec2(60.,47.)).g-.5, fine = smoothstep(.004,.001,px.x);
  diffuseColor.rgb = vec3(.0105); diffuseColor.rgb = mix(diffuseColor.rgb, hue*.05+.004, gloss); diffuseColor.rgb = mix(diffuseColor.rgb, hue, ink.r); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82,.81,.78), ink.g);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.30,.31,.33)*(1.+cutter*.5),vec3(.74,.75,.77),clamp(worn,0.,1.))*mix(mix(.3,.12,det),1.,smoothstep(.0,mix(.35,.26,det),high)), band); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5,.55,.58), frost*.05*(1.-band));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.5+.12*grain*fine,.13,gloss); roughnessFactor = mix(roughnessFactor,.24,printed); roughnessFactor = mix(roughnessFactor,.55,read); roughnessFactor = mix(roughnessFactor,.3+.2*(1.-near)+det*(.1*cutter-.05*worn+.25*smoothstep(.14,.0,high)),band); roughnessFactor = mix(roughnessFactor,.75,frost*(1.-band)); roughnessFactor = mix(roughnessFactor,.05,drop);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = band*(1.-drop);')
      .replace('#include <normal_fragment_maps>', `normal = N0 - Tn*(lift.x*.5*(1.-band) + band*rim*face.x*.62 + grain*.05*fine*(1.-gloss)*(1.-printed)*(1.-band)) - Bn*(lift.y*.5*(1.-band) + band*rim*face.y*.42); normal = normalize(normal + (Tn*slope.x + Bn*slope.y)*1.5);`)
      .replace('#include <lights_fragment_maps>', USE)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= mix(.5,1.,max(max(gloss,printed),max(band,drop)))*(1.-.7*read); /* matt black stays black */')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nvec3 jx = dFdx(normal), jy = dFdy(normal); material.roughness = sqrt(min(1., material.roughness*material.roughness + min(mix(.18,.05,det),.35*(dot(jx,jx)+dot(jy,jy)))));')
      .replace('#include <opaque_fragment>', `outgoingLight *= mix(1., smoothstep(.3,.8,at.y)*.92+.08, vMore.y);
  outgoingLight *= mix(.4,1.,smoothstep(0.,.05,at.y))*mix(1.,mix(mix(.35,.16,det),1.,rim*smoothstep(0.,mix(.3,.36,det),high+.12)),band);
  if(det > 0.){ outgoingLight = mix(outgoingLight, outgoingLight/(1.+.55*outgoingLight), det); vec3 V1 = normalize(vViewPosition), L1 = normalize(vec3(sweep,.45,.8)); float shut = smoothstep(.05,.5,high)*rim; /* a lamp is carried past: each face lights up in its turn */ outgoingLight += (vec3(1.,.95,.88)*(.45+.55*worn)+hue*.12)*pow(saturate(dot(normal,normalize(L1+V1))),70.)*1.5*shut*det; outgoingLight *= dark;
    if(drip.w > 0.){ vec3 No = normalize(vOut), To = normalize(cross(Up,No)), nd = normalize(No*(sqrt(max(0.,1.-drip.z*drip.z))+.16) + (To*drip.x + cross(No,To)*drip.y)*.9); float fr = .03+.97*pow(1.-saturate(dot(nd,V1)),5.), low = saturate(dot(drip.xy,vec2(.55,-.83))); vec3 inside = outgoingLight*mix(1.3,.3,smoothstep(.4,.98,drip.z)) + (vec3(.42)+hue*.35)*pow(low,5.)*smoothstep(.45,.85,drip.z)*smoothstep(1.,.88,drip.z)*.8;
      vec3 bright = inside + glow(getIBLRadiance(V1,nd,.04))*min(1.,fr*1.6) + vec3(1.7)*smoothstep(.955,.972,dot(nd,normalize(vec3(-.5,.62,.62)))) + vec3(.5)*smoothstep(.985,.992,dot(nd,normalize(vec3(.42,.3,.8)))); outgoingLight = mix(outgoingLight, bright, drip.w); } }
  outgoingLight += hue*ink.r*.1*(1.-drop) + vec3(.16)*ink.g*read*vMore.z + mix(hueA,hueB,.5)*burn*step(-.04,cut)*step(cut,1.04)*3.; outgoingLight *= vMore.x;\n#include <opaque_fragment>`); };
  return m;
}
// lid and ring pull: plain metal that knows which can it belongs to
const steel = (m, tint) => { m.customProgramCacheKey = () => 'steel' + tint; m.onBeforeCompile = s => { Object.assign(s.uniforms, { hues, lampB }); s.vertexShader = EACH + s.vertexShader.replace('#include <begin_vertex>', EACHUSE); s.fragmentShader = SEEN + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\nlampA = vEach.z < .5 ? hueB : hueA; ${tint ? 'diffuseColor.rgb *= lampA;' : ''}`).replace('#include <lights_fragment_maps>', USE).replace('#include <opaque_fragment>', 'outgoingLight *= vMore.x;\n#include <opaque_fragment>'); }; return m; };
const FULL = 'varying vec2 at; void main(){ at = position.xy; gl_Position = vec4(position.xy,1.,1.); }';
// The wall behind: one huge tooth of the grip, lit on one face, with smoke in front of it. In the picker it is a window onto the world of the flavour, and then it opens until that world fills the screen.
const WALL = `uniform sampler2D soot; uniform float time, wide, power, turn, dim, open, wipe, tall, flash; uniform int was, now; uniform vec2 can; uniform vec3 base; uniform vec2 foot; uniform vec3 hue, tooth; varying vec2 at;
float cloud(vec2 p){ return texture2D(soot,p).r; }
float puff(vec2 p){ return cloud(p)*.62+cloud(p*2.3+.37)*.3+cloud(p*5.1+.11)*.14; }
vec2 cell(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for(int x=-1;x<2;x++) for(int y=-1;y<2;y++){ vec2 g = vec2(x,y), h = fract(sin(vec2(dot(i+g,vec2(127.1,311.7)),dot(i+g,vec2(269.5,183.3))))*43758.5453); float d = length(g+h-f); if(d<a){ b = a; a = d; } else b = min(b,d); } return vec2(a,b-a); }
vec3 world(int k, vec2 q, vec2 o){ // q runs over the window, 10 high; o is seen from the can
  float t = time, far = length(o*vec2(1.,.8));
  if(k==0){ /* Scald: a wall of heat, burning upwards */ vec2 p = q*vec2(.055,.034); float lick = puff(p*vec2(1.5,1.)+vec2(.02*sin(t*.6),-t*.05)), n = puff(p*vec2(2.2,1.1)+vec2(lick*.22,-t*.085)); float h = n*1.35-.25-.055*(q.y+3.6)+.36*exp(-far*far*.045);
    vec3 c = mix(vec3(.02,.0015,.0006), vec3(.5,.022,.003), smoothstep(.02,.42,h)); c = mix(c, vec3(1.15,.17,.012), smoothstep(.36,.66,h)); c = mix(c, vec3(1.7,.72,.12), smoothstep(.66,.95,h)); return c; }
  if(k==1){ /* Wince: hard light, straight in the eye */ /* 16 rays go round without a seam: the angle jumps on the left, so the edge width is taken from the side that does not jump */ float a = atan(o.y-.4,o.x)*2.54648+t*.05, s = mod(floor(a),16.), f = fract(a), w = .36+.3*fract(sin(s*91.7)*431.), aa = min(fwidth(a),fwidth(atan(.4-o.y,-o.x)*2.54648))*1.5+.004; float ray = far < .4 ? 1. : smoothstep(0.,aa,f)*smoothstep(w+aa,w,f); float core = exp(-far*far*.09);
    vec3 c = mix(vec3(.075,.043,.0), vec3(1.0,.62,.0), ray)*(.5+.6*puff(q*.03+t*.004)); c *= mix(.62,1.25,exp(-far*.14)); return mix(c, vec3(1.7,1.45,.8), core*.85); }
  if(k==2){ /* Bruise: ink that spreads under the skin */ vec2 p = q*.03; vec2 w = vec2(puff(p+t*.006), puff(p*1.2+vec2(.5,.2)-t*.005)); vec2 w2 = vec2(puff(p*1.1+w*.7+.3), puff(p+w*.8-t*.004)); float n = puff(p*.9+w2*.85); vec3 c = mix(vec3(.022,.002,.075), vec3(.2,.022,.72), smoothstep(.38,.72,n)); c = mix(c, vec3(.95,.035,.36), smoothstep(.5,.82,w2.x)*smoothstep(.42,.75,n)); c = mix(c, vec3(.008,.0,.03), smoothstep(.06,.0,abs(n-.56))*.75); return c*(.75+.7*exp(-far*far*.03)); }
  if(k==3){ /* Numb: frost, growing in from the edges */ vec2 e = cell(q*.62+vec2(0.,t*.01)), f = cell(q*1.9+7.); float grow = smoothstep(1.5,7.5,length(o*vec2(.9,1.15))+1.6*puff(q*.05)); float line = smoothstep(.05,.0,e.y)*.9+smoothstep(.07,.0,f.y)*.35; vec3 c = mix(vec3(.62,.98,1.0)*.5*exp(-far*far*.035)+vec3(.0,.07,.10), vec3(.03,.42,.55), grow*(.45+.55*e.x)); c += vec3(.55,.95,1.)*line*(.12+.75*grow); c += vec3(.25,.6,.7)*smoothstep(.45,.75,puff(q*.04+vec2(-t*.01,t*.006)))*.35; return c; }
  if(k==4){ /* Flinch: a walled garden seen through slats, sharp green shade */ float d = (q.x*.42+q.y)*.62; float s = fract(d), slat = smoothstep(.0,.03,s)*smoothstep(.60,.55,s); vec2 p = q*.05+vec2(t*.006,.0); float leaf = smoothstep(.44,.56,puff(p*1.6+.02*sin(t*.5+q.y))); vec3 sun = mix(vec3(.055,.36,.2), vec3(.42,.93,.56), leaf), shade = mix(vec3(.003,.028,.018), vec3(.008,.075,.045), leaf); vec3 c = mix(shade, sun, slat*(.45+.75*exp(-far*far*.022))); return c*(.9+.25*smoothstep(.0,.1,s)*smoothstep(.2,.1,s)); }
  /* Welt: custard poured over raw pink */ float x = q.x*.55, lobe = .55*sin(x*1.3+1.)+.9*pow(.5+.5*sin(x*2.1+sin(x*.9)*1.7),3.)*3.1+.5*cloud(vec2(q.x*.03,.2)), edge = 2.9-lobe-.25*sin(t*.15+x), d = q.y-edge; float rib = .5+.5*cos(q.x*5.2+.5*sin(q.y*.4)), skin2 = puff(vec2(q.x*.09,q.y*.012)); vec3 pink = mix(vec3(.38,.006,.075), vec3(1.02,.085,.27), rib*.55+.45*skin2)*(.62+.6*exp(-far*far*.025));
  float in2 = smoothstep(-.02,.02,d), fat = smoothstep(.0,.75,d); vec3 cream = mix(vec3(.72,.31,.035), vec3(1.15,.70,.20), fat)*(.86+.2*cloud(q*.02)); cream += vec3(1.,.9,.7)*smoothstep(.10,.16,d)*smoothstep(.30,.2,d)*.5; pink *= 1.-.55*smoothstep(-.9,.0,d); return mix(pink, cream, in2); }
void main(){ vec2 q = at*vec2(wide,1.)*5., p = (q-tooth.xy)/tooth.z; p.y /= 1.4; float d = abs(p.x)+abs(p.y), aa = fwidth(d);
  vec2 s = q*.045; float m1 = texture2D(soot, s+vec2(time*.012,-time*.02)).r, m2 = texture2D(soot, s*2.1+vec2(-time*.02,-time*.034)+m1*.25).r, smoke = smoothstep(.28,.85,m1*.6+m2*.5);
  vec3 c = mix(vec3(.0035),vec3(.013,.0135,.015),smoothstep(-5.,5.,q.y)); float right = smoothstep(-aa,aa,p.x), top = smoothstep(-aa,aa,p.y), in_ = smoothstep(1.+aa,1.-aa,d);
  float lamp = mix(mix(.10,.0,right),mix(1.,.24,right),top); lamp = mix(lamp, mix(mix(1.,.24,right),mix(.24,.03,right),top), turn); lamp *= .35+.65*smoothstep(.1,1.,d); vec3 face = mix(vec3(.02),hue*.62,lamp)*(.55+.6*smoke);
  if(open > 0.){ vec2 q0 = q; float wetf = 0., crest = 0., dark = 1., low = base.x-(1.-base.y)*6., line2 = low+.88; // base: height of the floor, how much of it is up, seconds since the blow. The floor gives the world back upside down, and the blow runs out over it
    if(base.y > .001 && q.y < line2){ float s1 = 3.4/(low+3.4-q.y), r, w0, n = cloud(q*.11*vec2(1.,3.))-.5, dep = line2-q.y; vec2 f = vec2(q.x*s1-foot.x, 20.*(1.-s1)); r = length(f)/foot.y; w0 = r-1.-10.*(1.-exp(-3.4*base.z)); float ring = cos(w0*5.)*exp(-w0*w0*1.4)*exp(-base.z*3.6); n += .5*(texture2D(soot,f*vec2(.09,.05)).r-.5);
      q.y = line2+dep*1.7*(1.+n*.7)+ring*1.1; q.x += (n*1.1+ring*.6)*dep; crest = max(0.,ring)*(.4+n); wetf = 1.; dark = (1.-.9*smoothstep(1.7,.85,r))*mix(1.,.62,smoothstep(0.,.05,dep))*mix(1.,.55,smoothstep(.2,2.2,dep)); }
    vec2 o = q-can; vec3 w = world(now, q, o); o = q0-can; if(wipe < 1.){ float e = (abs(o.x)+abs(o.y)/1.4)-wipe*wipe*(wide*10.+8.); if(e > -.03) w = mix(w, world(was, q, q-can), smoothstep(-.02,.02,e)); w += hue*exp(-abs(e)*5.)*2.*(1.-wipe); }
    float clear = tall > .5 ? smoothstep(-2.6,1.2,q.y) : smoothstep(-wide*3.2,wide*1.3,q.x); w *= mix(1., mix(.045,1.,clear), smoothstep(4.5,9.,tooth.z)); /* the words stand on the dark side */ w = w*dark+(hue*.7+.3)*crest*1.5; q = q0; w *= .8+.35*smoke; w += mix(hue,vec3(1.,.96,.9),.45)*flash*(1.6*exp(-length(o*vec2(1.,.75))*.42)+.12); w *= 1.-.32*dot(at,at)*.5; face = mix(face, w, open); }
  float line = smoothstep(3.*aa+.012,.0,abs(d-1.)); c = mix(c, c*.6+face, in_*power); c += hue*line*.5*power*(.3+.7*smoke); c += hue*exp(-max(0.,d-1.)*2.6)*.09*power*(1.-in_)*(.3+smoke);
  c += vec3(.028,.029,.032)*smoke*smoothstep(4.,-5.,q.y); c *= dim*(1.-.35*dot(at,at)*.5); c += (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.0016;
  gl_FragColor = vec4(max(c,0.),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const FLOORV = 'varying vec3 vAt; void main(){ vec4 w = modelMatrix*vec4(position,1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
const FLOOR = `uniform sampler2D soot; uniform vec3 hue; uniform vec4 feet[12]; uniform vec4 box; uniform vec3 glow; uniform vec2 size; uniform float show; varying vec3 vAt;
void main(){ vec2 p = vAt.xz; float n = texture2D(soot,p*.06).r, n2 = texture2D(soot,p*.31).r, g = texture2D(soot,p*1.7).g, d = length((p-glow.xy)/glow.z);
  vec3 c = vec3(.014,.0145,.016)*(.6+.8*n)*(.85+.3*g); c += hue*(.13*exp(-d*d*1.4))*(.45+.8*smoothstep(.35,.7,n*.6+n2*.5)); c += vec3(.05)*exp(-d*d*3.);
  float shade = 1.; for(int i=0;i<12;i++) if(feet[i].w > .001){ float r = length(p-feet[i].xy)/feet[i].z; shade *= 1.-feet[i].w*(.94*smoothstep(1.35,.82,r)+.45*smoothstep(2.6,.9,r))/1.39; }
  if(box.w > .001){ vec2 b = p-box.xy; b = mat2(cos(box.z),sin(box.z),-sin(box.z),cos(box.z))*b; vec2 q = abs(b)-size; float e = length(max(q,0.))+min(max(q.x,q.y),0.); shade *= 1.-box.w*(.62*smoothstep(.28,-.05,e)+.33*exp(-max(e,0.)*.9)); }
  c *= shade; float a = show*smoothstep(-26.,-7.,p.y)*smoothstep(17.,9.,abs(p.x)); gl_FragColor = vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// what the wet floor gives back of a can: its print upside down, softer the deeper it lies
const MIRRORV = EACH + 'varying vec2 vUv; varying vec3 vN, vAt; void main(){ vEach = each; vMore = more; hueA = hues[int(each.x+.5)]; hueB = hueA; vUv = uv; mat4 m = modelMatrix*instanceMatrix; vN = normalize(mat3(m)*normal); vec4 w = m*vec4(position,1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
const MIRROR = `uniform highp sampler2DArray labels; uniform sampler2D soot; uniform float level, show; varying vec2 vUv; varying vec3 vN, vAt; flat varying vec4 vEach, vMore; flat varying vec3 hueA, hueB;
void main(){ float deep = level-vAt.y; vec2 q = vUv + (texture2D(soot,vAt.xz*.4+vAt.y*.2).r-.5)*.02*deep; vec4 m = texture(labels,vec3(q,vEach.x),1.5+deep*2.2); float band = smoothstep(${S.vOf(S.GRIP.low).toFixed(4)},${S.vOf(S.GRIP.low + 0.03).toFixed(4)},vUv.y)*smoothstep(${S.vOf(S.GRIP.high).toFixed(4)},${S.vOf(S.GRIP.high - 0.03).toFixed(4)},vUv.y), z = max(vN.z,0.), e = pow(1.-z,3.);
  vec3 c = (hueA*m.r+vec3(.8)*m.g)*(1.-band)*(.1+.35*z)+vec3(.045)*band*(.3+z)+vec3(.35)*e*.4; gl_FragColor = vec4(c*vMore.x, show*.75*exp(-deep*1.1)*step(0.,deep)*(.55+.7*texture2D(soot,vAt.xz*.13).r));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SPARKV = `attribute vec2 corner; attribute vec4 seed; uniform float age, force; uniform vec3 from; varying float heat; varying vec2 at;
vec3 fly(float t){ float a = seed.x*6.283, up = seed.y*1.5-.35; vec3 d = normalize(vec3(cos(a),up,sin(a)*.6)); float v = (3.+15.*seed.z*seed.z)*force; return from + d*v*(1.-exp(-3.2*t))/3.2 + vec3(0.,-5.*t*t,0.); }
void main(){ float life = .25+.65*seed.w, t = clamp(age/life,0.,1.); vec4 a = viewMatrix*vec4(fly(age),1.), b = viewMatrix*vec4(fly(max(0.,age-.028)),1.); vec2 way = a.xy-b.xy; float l = max(length(way),1e-4); way /= l; heat = (1.-t)*step(age,life)*step(.0001,age);
  vec4 p = mix(b,a,corner.y*.5+.5); p.xy += vec2(-way.y,way.x)*corner.x*(.012+.014*seed.y); at = corner; gl_Position = heat > 0. ? projectionMatrix*p : vec4(2.,2.,2.,1.); }`;
const SPARK = 'uniform vec3 hue; varying float heat; varying vec2 at; void main(){ float a = (1.-at.x*at.x)*(.3+.7*(at.y*.5+.5))*heat; gl_FragColor = vec4(mix(hue,vec3(1.,.93,.8),heat*.75)*a*1.6,a); }';
// The drink on its way out: a jet of drops, drawn long where they are fast, and the mist round it. how: size of a drop, mist, spread.
const SPRAYV = `attribute vec2 corner; attribute vec4 seed; uniform float time, burst; uniform vec3 from, along, how; varying vec2 at; varying float kind, tint, thin;
vec3 fly(float t){ float a = seed.y*44., s = sqrt(seed.z)*(kind<.5?.8:.55)*how.z; vec3 u = normalize(cross(along, vec3(.3,.1,1.))), v = cross(along, u), d = normalize(along + (u*cos(a)+v*sin(a))*s); float reach = (kind<.5 ? 2.5+3.6*seed.x : 3.5+7.5*seed.w)*burst; return from + d*reach*(1.-pow(1.-t,2.2)) + vec3(0.,kind<.5?-.8:-6.,0.)*t*t*burst; }
void main(){ at = corner; tint = seed.z; kind = step(.3,seed.w); thin = 1.; float t = fract(seed.x*7. + time*(.5+.4*seed.y)), r, pull = 1.; vec3 c = fly(t); vec2 d = (viewMatrix*vec4(fly(min(1.,t+.03))-c,0.)).xy, way = vec2(0.,1.); float l = length(d); if(l>1e-4) way = d/l;
  if(kind<.5){ r = (.2+1.*t)*(.6+seed.z)*how.y; thin = smoothstep(0.,.1,t)*(1.-t)*min(1.,burst*2.); } else { r = (.018+.1*pow(seed.z*seed.w,1.7))*how.x*smoothstep(0.,.12,t)*smoothstep(1.,.75,t)*min(1.,burst*3.); pull = 1.+min(2.2,l*3.2)*(1.-seed.z*.6); }
  vec4 p = viewMatrix*vec4(c,1.); vec2 q = corner*r; p.xy += way*q.y*pull + vec2(way.y,-way.x)*q.x; gl_Position = burst < .01 ? vec4(2.,2.,2.,1.) : projectionMatrix*p; }`;
// What the blow throws up: a crown of drops from under the foot, and a low ring of mist that runs out over the floor. It is drawn by SPRAY too
const SPLASHV = `attribute vec2 corner; attribute vec4 seed; uniform float age, size; uniform vec3 from; varying vec2 at; varying float kind, tint, thin;
vec3 fly(float t){ float a = seed.x*44., v = kind<.5 ? 5.+8.*seed.z : 3.+15.*seed.z; vec3 p = from + vec3(cos(a),0.,sin(a))*size*(.95+v*(1.-exp(-3.6*t))/3.6); p.y += kind<.5 ? (.2+1.3*seed.y)*t : (4.+21.*seed.y*seed.y*(1.-.5*seed.z))*t-21.*t*t; return p; }
void main(){ at = corner; tint = seed.z; kind = step(.2,seed.w); float life = kind<.5 ? .5+.45*seed.y : (4.+21.*seed.y*seed.y*(1.-.5*seed.z))/21., t = age/life; thin = 0.; vec3 c = fly(age); vec2 d = (viewMatrix*vec4(fly(age+.012)-c,0.)).xy, way = vec2(0.,1.); float l = length(d), r, pull = 1.; if(l>1e-4) way = d/l;
  if(kind<.5){ r = (.35+1.5*t)*(.6+.6*seed.z)*size; thin = 3.2*(1.-t)*(1.-t); way = vec2(0.,1.); pull = .55; } else { r = (.022+.17*pow(seed.w*seed.y,2.2))*size*smoothstep(1.,.8,t); pull = 1.+min(2.6,l*7.)*(1.-seed.w*.5); }
  vec4 p = viewMatrix*vec4(c,1.); vec2 q = corner*r; p.xy += way*q.y*pull + vec2(way.y,-way.x)*q.x; gl_Position = t > 1. ? vec4(2.,2.,2.,1.) : projectionMatrix*p; }`;
const SPRAY = `uniform vec3 drink, lampB; varying vec2 at; varying float kind, tint, thin;
void main(){ float d = length(at); if(d>1.) discard; float e = fwidth(d)*1.4, edge = smoothstep(1.,1.-e,d), z = sqrt(1.-min(1.,d*d)); vec4 c;
  if(kind<.5) c = vec4(mix(drink,vec3(1.),.45), .17*thin*pow(1.-d,1.4)); // a drop is a small lens: dark at the edge, the lamp behind it shining through, a white window on its shoulder
  else { vec2 w = abs(at-vec2(-.42+.2*tint,.46-.12*tint)); float glint = smoothstep(.2,.07,max(w.x*(1.3+tint),w.y)), through = smoothstep(.1,.9,dot(at,vec2(.55,-.75))), rim = smoothstep(.55,1.,d)*smoothstep(-.2,.8,at.x); c = vec4(drink*(.22+.9*through+.35*tint)*mix(1.,.45,smoothstep(.6,1.,d)) + lampB*rim*.7 + vec3(1.4)*glint, .55+.4*max(glint,d)); }
  gl_FragColor = vec4(c.rgb, c.a*edge);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// The drink itself, thrown round the can: a torn sheet of it, flat and twisting, thick and thin, and the drops that come off it. how: turns, thickness, lumps, speed; ring: how wide, how high, and how much of it is there.
const LINE = `uniform vec4 how; uniform vec3 ring; uniform float time;
vec3 line(float s, float side){ float a = s*how.x*6.283+side*3.6+.35*sin(time*.35+side)+time*how.w*.12, w = ring.x*(1.+.13*sin(s*9.+side*2.+time*.5)+.05*sin(s*23.+side)); return vec3(cos(a)*w, (s-.5)*ring.y*(1.-.18*side)+.42*sin(s*6.+side*4.+time*.4), sin(a)*w); }
float fat(float s, float side){ float in2 = smoothstep(0.,.22,s)*smoothstep(1.,.72,s)*smoothstep(s-.05,s+.12,ring.z*1.2-.05), n = .5*sin(s*27.+time*how.w*2.+side*5.)+.3*sin(s*51.-time*how.w*1.5+side*2.)+.2*sin(s*93.+side); return how.y*(1.-.35*side)*in2*max(0.,.62+how.z*1.15*n); }
`;
function rope(m, u) { m.customProgramCacheKey = () => 'rope'; m.onBeforeCompile = s => { Object.assign(s.uniforms, u, lamps.uniforms); s.vertexShader = LINE + s.vertexShader.replace('#include <beginnormal_vertex>', `float s0 = uv.y, e0 = .003, side0 = float(gl_InstanceID); vec3 c0 = line(s0,side0), t0 = normalize(line(s0+e0,side0)-line(s0-e0,side0)), n1 = normalize(cross(t0,vec3(0.,1.,0.))), b1 = cross(t0,n1); float tw = s0*9.+side0*2.; vec3 n0 = n1*cos(tw)+b1*sin(tw), b0 = b1*cos(tw)-n1*sin(tw); float ang = uv.x*6.28318, r0 = fat(s0,side0), wide0 = 1.9, slant = (fat(s0+e0,side0)-fat(s0-e0,side0))/max(length(line(s0+e0,side0)-line(s0-e0,side0)),1e-4); vec3 out0 = n0*cos(ang)*.42+b0*sin(ang)*wide0; vec3 objectNormal = normalize(n0*cos(ang)*wide0+b0*sin(ang)*.42 - t0*slant*.8);`).replace('#include <begin_vertex>', 'vec3 transformed = c0 + out0*r0;');
  s.fragmentShader = s.fragmentShader.replace('void main() {', lamps.ink + 'void main() {').replace('#include <color_fragment>', 'float body0 = saturate(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.rgb *= mix(.16, .75, body0*body0);').replace('#include <lights_fragment_maps>', USE).replace('#include <opaque_fragment>', 'outgoingLight += diffuse*body0*body0*.32; diffuseColor.a = 1.;\n#include <opaque_fragment>'); }; return m; }
const DROPV = 'attribute vec2 corner; attribute vec4 seed; varying vec2 at; varying float kind, tint, thin;\n' + LINE + `void main(){ at = corner; kind = 1.; thin = 1.; tint = seed.z; float side = step(.6,seed.y), s = seed.x, k = pow(seed.w,2.5); vec3 c = line(s,side), t = line(min(1.,s+.02),side)-c; float a = seed.y*57.; c += normalize(vec3(c.x,cos(a)*3.,c.z)+vec3(sin(a*3.))*.6)*(.1+1.3*seed.z*seed.z)*ring.x*.3; c.y += .1*sin(time*.6+a);
  float r = (.018+.085*k)*ring.x*.52*smoothstep(s-.05,s+.12,ring.z*1.2-.05); vec4 p = modelViewMatrix*vec4(c,1.); vec2 way = normalize((modelViewMatrix*vec4(t,0.)).xy+vec2(1e-4)), q = corner*r; float pull = 1.+.9*seed.y*(1.-k); p.xy += way*q.y*pull+vec2(way.y,-way.x)*q.x; gl_Position = r < .001 ? vec4(2.,2.,2.,1.) : projectionMatrix*p; }`;

const O = new T.Object3D, M4 = new T.Matrix4, EU = new T.Euler, V = new T.Vector3, QT = new T.Quaternion, Tint = new T.Color, mod = n => (n % N + N) % N, CROWD = [0, 1, 2, 3, 4, 5, 0, 1, 2, 3]; // CROWD: the ten cans of the line-up, the same ten the crate arrives with
O.rotation.order = 'ZXY';
export class Scene {
  #r; #cam; #scene = new T.Scene; #calm; #p = 0; #was = 0; #tall = false; #wide = 1.6; #half = 8; #px = 90; #raf = 0; #seen = true; #dead = false; #made = false; #last = 0; #step; #shake = 0; #age = 9; #slow = 0; #ratio; #clean = false; #look = [0, 0]; #lookTo = [0, 0]; #idle = 0; #rate = 1; #slam = null; #since = 9; #jolt = 9; #lean = 0; tug = 0;
  #arc = 0; #to = 0; #speed = 0; #held = null; #now = 0; #from = 0; #wipe = 1; #born = 0; #fruit = []; #crate = null; #want = null; #pairs = new Map; #warm = null; #lead = new T.Matrix4; #at = [0, 0, 0, 1]; #sheet; #stale = true; #mark = 0;
  room = { ring: [2.9, -2.7], world: [4.2, -3.6], back: [4.2, -4.4], open: [4, -4], row: [2.6, -4.4], crate: [4.2, -2.6] }; // free height for the cans in each picture, in units from the middle of the window. home.js measures it
  constructor(canvas, { calm, step }) {
    this.canvas = canvas; this.#calm = calm; this.#step = () => { step?.(); return breathe(); }; this.small = min(screen.width, screen.height) < 700 || innerWidth < 700;
    const r = this.#r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.setClearColor(0, 0); r.debug.checkShaderErrors = location.hash === '#still';
    this.#cam = new T.PerspectiveCamera(FOV, 1, 1, 90); this.#ratio = min(devicePixelRatio, this.small ? 1.75 : 2);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.dispose(); this.onlost?.(); });
    this.ready = this.#make(); this.full = this.ready.then(() => this.#dead || this.#rest());
  }
  #tex(c, srgb) { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
  #set(n, parts) { // n cans that share their places: one draw for the walls, one for the metal, one for the ring pulls
    const set = { n: 0, mat: new T.InstancedBufferAttribute(new Float32Array(n * 16), 16), pull: new T.InstancedBufferAttribute(new Float32Array(n * 16), 16), each: new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), more: new T.InstancedBufferAttribute(new Float32Array(n * 4), 4) }; for (const k of ['mat', 'pull', 'each', 'more']) set[k].setUsage(T.DynamicDrawUsage);
    set.dress = (g, m, own = set.mat) => { const d = new T.BufferGeometry; d.index = g.index; Object.assign(d.attributes, g.attributes, { each: set.each, more: set.more }); const mesh = new T.InstancedMesh(d, m, n); mesh.instanceMatrix = own; mesh.frustumCulled = false; mesh.count = 0; return mesh; };
    set.meshes = [set.dress(parts[0], this.paint), set.dress(parts[1], this.black), set.dress(parts[2], this.pull, set.pull)]; return set;
  }
  async #make() { // what the first picture needs, and nothing else
    const r = this.#r, scene = this.#scene, wide = this.wideLabel = this.small ? 1280 : W;
    await document.fonts.load('900 40px Shoulders'); await document.fonts.load('700 40px Shoulders'); await this.#step();
    // the room: black, one hard strip behind each shoulder, a thin one in front, a small one overhead
    const pm = new T.PMREMGenerator(r), room = new T.Scene, lamp = (turn, up, w, h, c, power) => { const a = turn * PI / 180, b = up * PI / 180, m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(...c).multiplyScalar(power), side: T.DoubleSide })); m.position.set(sin(a) * cos(b), sin(b), cos(a) * cos(b)).multiplyScalar(11); m.lookAt(0, 0, 0); room.add(m); };
    room.background = new T.Color(0, 0.0125, 0); lamp(-112, 4, 5.5, 20, [1, 0, 0], 26); lamp(116, 4, 4.4, 20, [0, 0, 1], 22); lamp(48, 6, 1.1, 15, [0, 1, 0], 7); lamp(-38, 14, 2.6, 9, [0, 1, 0], 1.5); lamp(0, 78, 9, 3, [0, 1, 0], 6);
    scene.environment = pm.fromScene(room, 0.008, 1, 40).texture; room.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); pm.dispose(); await this.#step();
    const key = new T.DirectionalLight('#fff', 1.5); key.position.set(-4, 5, 9); scene.add(key); const fill = new T.DirectionalLight('#cfe0ff', 0.35); fill.position.set(6, -1, 7); scene.add(fill);
    soot.value = this.#tex(noise()); soot.value.wrapS = soot.value.wrapT = T.RepeatWrapping; r.initTexture(soot.value); await this.#step();
    const drops = water(wide); await this.#step(); wet.value = this.#tex(drops); wet.value.wrapS = T.RepeatWrapping; r.initTexture(wet.value); await this.#step();
    const top = this.#tex(lid(this.small ? 512 : 1024), true); r.initTexture(top); await this.#step();
    const atlas = labels.value = new T.DataArrayTexture(null, wide, Math.round(H * wide / W), N); atlas.wrapS = T.RepeatWrapping; atlas.magFilter = T.LinearFilter; atlas.minFilter = T.LinearMipmapLinearFilter; atlas.anisotropy = 8; atlas.flipY = true; atlas.generateMipmaps = true; atlas.source.dataReady = false; atlas.needsUpdate = true;
    backs.value = this.#tex(document.createElement('canvas')); await this.#print(0);
    this.paint = skin(); this.black = steel(new T.MeshStandardMaterial({ color: '#3a3c41', metalness: 1, roughness: 0.32, map: top }), 0); this.pull = steel(new T.MeshStandardMaterial({ metalness: 0.85, roughness: 0.3 }), 1);
    const wall = S.body(); await this.#step(); const metal = S.metal(this.small ? 64 : 96); await this.#step(); const pull = S.tab(); await this.#step(); this.lead = this.#set(1, [wall, metal, pull]); scene.add(...this.lead.meshes);
    const quad = new T.BufferGeometry; quad.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.wall = { soot, time, wipe, wide: { value: 1.6 }, power: { value: 1 }, turn: { value: 0 }, dim: { value: 1 }, flash: { value: 0 }, base: { value: new T.Vector3(-3, 0, 9) }, foot: { value: new T.Vector2(0, 1) }, open: { value: 0 }, tall: { value: 0 }, was: { value: 0 }, now: { value: 0 }, can: { value: new T.Vector2 }, hue: { value: hues.value[0].clone() }, tooth: { value: new T.Vector3(3, 0, 4.4) } };
    this.back = new T.Mesh(quad, new T.ShaderMaterial({ uniforms: this.wall, vertexShader: FULL, fragmentShader: '#include <common>\n' + WALL, depthTest: false, depthWrite: false })); this.back.frustumCulled = false; this.back.renderOrder = -9; scene.add(this.back);
    this.spark = { age: { value: 9 }, force: { value: 1 }, from: { value: new T.Vector3 }, hue: this.wall.hue }; this.sparks = new T.Mesh(this.#quads(this.small ? 60 : 110), new T.ShaderMaterial({ uniforms: this.spark, vertexShader: SPARKV, fragmentShader: SPARK, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); this.sparks.frustumCulled = false; this.sparks.renderOrder = 5; scene.add(this.sparks);
    this.fit(); this.#pose(); await r.compileAsync(scene, this.#cam); await this.#step();
    // compiled is not yet ready to draw: the card finishes a program at its first drawing. So every part is drawn once, small, before anything shows
    r.setSize(8, 8, false); const all = scene.children.filter(o => !o.isLight), was = all.map(o => o.visible); for (const o of all) { all.forEach(x => { x.visible = x === o; }); r.render(scene, this.#cam); await this.#step(); } all.forEach((o, i) => { o.visible = was[i]; });
    if (this.#dead) return; this.#made = true; this.fit(); this.#pose(); r.render(scene, this.#cam); await this.#step();
  }
  #quads(n) { const s = new T.InstancedBufferGeometry; s.setAttribute('corner', new T.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)); s.setIndex([0, 1, 2, 0, 2, 3]); let q = 91; s.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(n * 4).map(() => (q = q * 48271 % 2147483647) / 2147483647), 4)); s.instanceCount = n; return s; }
  async #print(i) { const c = label(FLAVOURS[i], this.paper ??= document.createElement('canvas'), this.wideLabel); await this.#step(); const t = new T.CanvasTexture(c); this.#r.copyTextureToTexture(t, labels.value, null, new T.Vector3(0, 0, i)); await this.#step(); }
  async #rest() { // everything the later pictures need, made while the first one is already moving
    const r = this.#r, scene = this.#scene; labels.value.generateMipmaps = false; for (let i = 1; i < N; i++) { if (i === N - 1) labels.value.generateMipmaps = true; await this.#print(i); if (this.#dead) return; } this.paper.width = 0;
    const far = [S.body(1), S.metal(28), S.tab(1)]; await this.#step(); const crowd = this.#set(MANY, far); this.level = { value: 0 }; this.show2 = { value: 0 }; this.show3 = { value: 0 };
    const under = new T.ShaderMaterial({ uniforms: { labels, hues, soot, level: this.level, show: this.show3 }, vertexShader: MIRRORV, fragmentShader: '#include <common>\n' + MIRROR, transparent: true }); this.under = [this.lead, crowd].map(set => { const m = set.dress(far[0], under); m.matrixAutoUpdate = false; m.renderOrder = 2; return m; });
    this.ground = { soot, hue: this.wall.hue, show: this.show2, glow: { value: new T.Vector3(0, 0, 6) }, feet: { value: Array.from({ length: 12 }, () => new T.Vector4) }, box: { value: new T.Vector4 }, size: { value: new T.Vector2 } };
    this.floor = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: this.ground, vertexShader: FLOORV, fragmentShader: '#include <common>\n' + FLOOR, transparent: true, depthWrite: false })); this.floor.renderOrder = 1;
    this.jet = { time, burst: { value: 0 }, from: { value: new T.Vector3 }, along: { value: new T.Vector3(0, 1, 0) }, how: { value: new T.Vector3(1, 1, 1) }, drink: { value: new T.Color }, lampB }; this.spray = new T.Mesh(this.#quads(this.small ? 460 : 900), new T.ShaderMaterial({ uniforms: this.jet, vertexShader: SPRAYV, fragmentShader: '#include <common>\n' + SPRAY, transparent: true, depthWrite: false })); this.spray.renderOrder = 6; this.thrown = { age: { value: 9 }, size: { value: 1 }, from: { value: new T.Vector3 }, drink: this.jet.drink, lampB }; this.splash = new T.Mesh(this.#quads(this.small ? 170 : 340), new T.ShaderMaterial({ uniforms: this.thrown, vertexShader: SPLASHV, fragmentShader: '#include <common>\n' + SPRAY, transparent: true, depthWrite: false })); this.splash.renderOrder = 7; this.splash.frustumCulled = false;
    this.rope = { how: { value: new T.Vector4 }, ring: { value: new T.Vector3 }, time }; this.ropes = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 16, this.small ? 220 : 360, true), rope(new T.MeshPhysicalMaterial({ roughness: 0.09, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04 }), this.rope), 2); for (const i of [0, 1]) this.ropes.setMatrixAt(i, M4.identity()); this.drops = new T.Mesh(this.#quads(this.small ? 110 : 190), new T.ShaderMaterial({ uniforms: { ...this.rope, drink: this.jet.drink, lampB }, vertexShader: DROPV, fragmentShader: '#include <common>\n' + SPRAY, transparent: true, depthWrite: false })); this.drops.renderOrder = 4; this.drops.frustumCulled = false;
    const well = this.#tex(pool(), true); this.hole = new T.Group; this.hole.add(new T.Mesh(S.opening(), this.pond = new T.MeshBasicMaterial({ map: well })), new T.Mesh(S.lip(), new T.MeshStandardMaterial({ color: '#9a9ca2', metalness: 1, roughness: 0.28 }))); this.hole.matrixAutoUpdate = false; await this.#step();
    const F = await import('./food.js'); await this.#step(); this.page = page; const stuff = F.food(new T.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.1, side: T.DoubleSide }), page, lamps);
    for (const f of FLAVOURS) { const set = new T.Group; for (const make of F.FOOD[f.id]) { const m = new T.InstancedMesh(make(), stuff, 4); m.frustumCulled = false; set.add(m); await this.#step(); } this.#fruit.push(set); }
    this.ice = new T.InstancedMesh(F.ice(), F.iced(page), 3); this.ice.frustumCulled = this.ropes.frustumCulled = this.spray.frustumCulled = false;
    const late = [...crowd.meshes, ...this.under, this.floor, this.spray, this.splash, this.ropes, this.drops, this.hole, ...this.#fruit, this.ice], spare = new T.Group; spare.add(...late); if (this.#dead) return; await r.compileAsync(spare, this.#cam, scene); if (this.#dead) return; this.crowd = crowd;
    for (const o of late) { o.visible = false; await this.#show(o); if (this.#dead) return; }
    this.#sharpen(N - 1); this.whole = true; this.onwhole?.(); this.ask(); await this.#bring();
  }
  async #bring() { // the crate comes last, long before the film gets to it
    const { Crate } = await import('./crate.js'), c = new Crate({ hue: this.wall.hue, soot, lamps, landed: (i, k) => { const s = c.group.scale.x, q = i < 0 ? V.set(0, 0, 0) : c.seat(i, -S.HALF + 2.4, V, QT) && V; this.burst(k * 0.75, i < 0 ? [c.group.position.x, c.group.position.y + 0.4, 5 * s] : [q.x, q.y, q.z + s]); } }); await this.#step(); if (this.#dead) return; this.#r.initTexture(c.box.material.map); await this.#step();
    const spare = new T.Group; spare.add(c.group); await this.#r.compileAsync(spare, this.#cam, this.#scene); if (this.#dead) return; c.group.visible = false; await this.#show(c.group); if (this.#dead) return;
    this.#crate = c; if (this.#want) c.pack(this.#want, true); this.#pair(); this.oncrate?.(); this.ask();
  }
  // The first drawing on the real canvas makes the card finish a shape's program. Do it now, one shape a frame, in one dot, not in the middle of a scroll
  #show(o) { return new Promise(ok => { this.#warm = [o, ok]; this.#next(true); }).then(() => this.#done()).then(() => this.#step()); }
  async #done() { const g = this.#r.getContext(), f = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush(); if (!f) return; for (const from = performance.now(); !this.#dead && performance.now() - from < 3000 && g.getSyncParameter(f, g.SYNC_STATUS) !== g.SIGNALED;) await new Promise(ok => setTimeout(ok, 8)); g.deleteSync(f); }
  #first(o, done) { const r = this.#r; this.#warm = null; this.#scene.add(o); o.visible = true; const n = o.count; if (o.isInstancedMesh && !n) o.count = 1; r.autoClear = false; r.setScissorTest(true); r.setScissor(0, 0, 1, 1); r.render(this.#scene, this.#cam); r.setScissorTest(false); r.autoClear = true; if (o.isInstancedMesh) o.count = n; o.visible = false; done(); }
  #sharpen(i = this.#now) { this.#stale = false; sharp.value = +(i === this.#now); if (this.#sheet === i) return; const t = this.#tex(panel(FLAVOURS[i], this.small ? 1.8 : 2.4)); t.spot = t.image.spot; backs.value.dispose(); backs.value = t; this.spots = t.spot; this.#r.initTexture(t); this.#sheet = i; } // the small print again, sharp, for the can in front. Until it is there the page of the atlas serves. The scroll reads the back of the last flavour, so that sheet is made while the page loads

  fit() { const { clientWidth: w, clientHeight: h } = this.canvas; if (!w || !h) return; this.#size(w, h); this.#r.setPixelRatio(this.#ratio); this.#r.setSize(w, h, false); this.ask(); }
  #size(w, h) { this.#wide = w / h; this.#half = VIEW / 2 * this.#wide; this.#px = h / VIEW; this.#tall = this.#wide < 0.85; this.#cam.aspect = this.#wide; this.#cam.updateProjectionMatrix(); if (this.wall) { this.wall.wide.value = this.#wide; this.wall.tall.value = +this.#tall; } }
  film(p) { // sparks fly where the can lands, on the way down only
    for (const s of [CLOSE, MACRO]) if (this.#was < s - 0.1 && p >= s - 0.1) this.thud(s === MACRO ? 0.9 : 0.5);
    for (const s of [RING, OPEN, ROW]) if (this.#was < s - 0.12 && p >= s - 0.12) this.burst(s === ROW ? 0.6 : 0.9, s === ROW ? [0, this.level?.value ?? -3, 1.5] : null);
    this.#was = this.#p = p; this.ask();
  }
  look1(p) { const was = this.#p; this.#p = p; this.#pose(); this.#r.render(this.#scene, this.#cam); this.#p = was; } // one chapter drawn at once, behind the loading screen
  burst(force = 1, at) { if (this.#calm.matches || !this.#made) return; const [x, y, , s] = this.#at; this.spark.from.value.set(...(at ?? [x, y - s * 0.95, s + 0.2])); this.spark.force.value = force; this.#age = 0; this.thud(force * 0.3); }
  thud(force) { if (this.#calm.matches) return; this.#jolt = 0; this.#shake = force; this.ask(); }
  // A new flavour lands. The can falls freely for FALL seconds, stops dead, and only then the world, the light and the colour are its own. t: the time of the frame, so that the word on the page falls with it. Gives back when the fall began: a can that is still in the air is simply another can
  slam(i, way = 1, t = 0) {
    const L = this.#slam; if (i === null) { if (this.falling) this.#slam = null; this.ask(); return t; } if (this.falling) { L.to = i; return L.t0; }
    this.#slam = { to: i, way, t0: t, age: 0, hit: false, old: [...this.#at], was: this.#now, knock: this.#p < WORLD - 0.02 ? 0 : -1, first: this.#p < WORLD - 0.02 }; this.ask(); return t;
  }
  get falling() { return !!this.#slam && !this.#slam.hit; }
  #land(L) { L.hit = true; this.#from = this.#now; this.#now = this.#to = this.#arc = L.to; this.#speed = 0; this.#wipe = 1; this.#born = 1; this.#mark = 0; this.#since = L.age - FALL; this.#stale = true; sharp.value = +(this.#sheet === this.#now); this.#pair(); const [x, , z, s] = this.#stage(WORLD, 0), y = this.lowWorld; this.thrown.from.value.set(x, y + 0.03, z); this.thrown.size.value = s; this.burst(1.15, [x, y + 0.1, z + s * 0.6]); this.thud(1.25); this.onhit?.(L.to); }
  #fallen(L) { // where the can is: falling, squeezed on the blow, held there for a moment, a short hop, and a rattle till it stands
    const k = this.#stage(WORLD, 0), s = k[3], low = this.lowWorld, a = L.age - FALL; let up = 0, tilt = 0, q = 0;
    if (a < 0) { const u = L.age / FALL; up = (VIEW / 2 + 0.3 - low) * (1 - u * u); q = 0.06 * u; tilt = L.way * 0.24 * (1 - u); k[4] -= 0.25 * (1 - u); k[5] += L.way * 1.5 * (1 - u); }
    else { const b = max(0, a - 0.045), h = clamp((a - 0.085) / 0.15); q = -0.115 * exp(-b * 15) * cos(b * 44); up = s * 0.4 * h * (1 - h); tilt = L.way * 0.045 * exp(-a * 6.5) * sin(max(0, a - 0.085) * 27); k[5] -= L.way * 0.16 * exp(-a * 6) * sin(min(a, 0.3) * 10); }
    k[1] = low + (S.HALF * (1 + q) * cos(tilt) + abs(sin(tilt)) * 0.9) * s + up; k[6] += tilt; k[8] = q; return k;
  }
  #knocked(L, m) { // the can that stood there is struck from above, tips over and shoots out past us
    const o = L.old, s = o[3], dx = o[0] - m[0]; if (L.knock < 0 && (L.hit || (abs(dx) < s + m[3] && m[1] - S.HALF * m[3] < o[1] + S.HALF * s))) L.knock = L.age; const v = L.knock < 0 ? 0 : L.age - L.knock; if (v > 0.22) return;
    const way = abs(dx) > 0.5 ? sign(dx) : L.way, turn = min(1.75, 11 * v + 70 * v * v); this.#stand([o[0] + way * (16 * v + 230 * v * v), o[1] + s * (S.HALF * cos(turn) + 0.95 * sin(turn) - S.HALF), o[2] + 34 * v, s, o[4], o[5] + v * 6, o[6] - way * turn]); this.#put(this.crowd, null, L.was, L.was, 2, 0.8, 1, 0);
  }
  look(x, y) { this.#lookTo = [x, y]; if (!this.#calm.matches) this.ask(); }
  // the arc slides like a weight on a spring, so a click or a finger in mid-slide simply gives it a new place to go
  turn(steps) { this.#to += steps; if (abs(this.#p - RING) > 0.6) { this.#arc = this.#to; this.#speed = 0; } this.#turned(this.#to); }
  pick(i) { let d = mod(i - this.#now); if (d > N / 2) d -= N; if (d) this.turn(d); }
  drag(cans) { if (this.#held === null) this.#held = this.#arc; this.#held -= cans; this.#turned(round(this.#held)); }
  drop(flick = 0) { if (this.#held === null) return 0; this.#held = null; this.#to = round(this.#arc - clamp(flick, -1.4, 1.4)); this.#turned(this.#to); return mod(this.#to); }
  #turned(n) { const i = mod(n); if (i !== this.#now) { this.#from = this.#now; this.#now = i; this.#wipe = this.#calm.matches ? 1 : 0; this.#mark = 0; sharp.value = 0; this.#stale = true; this.#pair(); this.onflavour?.(i); } this.ask(); }
  pack(want) { this.#want = [...want]; if (this.#crate) { this.#crate.pack(want, this.#calm.matches || this.#p < ROW + 0.5); this.#pair(); } this.ask(); }
  spin(d) { this.#crate?.spin(d); this.ask(); }
  over(x, y) { const c = this.#crate; if (!c || !c.group.visible) return -1; let i = -1; if (x !== null) { const ray = new T.Raycaster; ray.setFromCamera(V2.set(x, y), this.#cam); i = c.pick(ray.ray); } if (i !== c.over) { c.over = i; this.ask(); } return i; }
  onto(x, y) { const q = V.set(x, y, 0.5).unproject(this.#cam).sub(this.#cam.position); q.multiplyScalar(-this.#cam.position.z / q.z).add(this.#cam.position); return abs(q.x) < this.#at[3] * 1.25 ? 0 : sign(q.x); } // the can in the middle, or the side a finger is on
  spotAt(n) { // where on the page the marked line of the back begins, at the edge of the print
    const m = this.spots?.[n]; if (!m || !this.whole) return null; const a = PI - 0.5 * BACK.w / W * TAU; V.set(sin(a), m.high, cos(a)).applyMatrix4(this.#lead).project(this.#cam); return [(V.x + 1) / 2 * this.canvas.clientWidth, (1 - V.y) / 2 * this.canvas.clientHeight];
  }
  show(on) { this.#seen = on; this.ask(); }
  ask() { this.#idle = 0; this.#next(); } // something happened: draw, and keep the clock going a while
  #next(must) { if (!this.#raf && this.#made && !this.#dead && (must || (this.#seen && !document.hidden))) this.#raf = requestAnimationFrame(t => this.#draw(t)); }
  dispose() { this.#dead = true; cancelAnimationFrame(this.#raf); this.#r.dispose(); }

  // Every place is [x, y, z, size, tilt to us, turn, lean]
  #ring(d) { const [top, low] = this.room.ring, W2 = this.#half * 2, tall = this.#tall, big = min(1.24, (top - low) / 5.15), a = min(PI * 0.62, abs(d) * min(0.62, 2.5 * big / (0.7 * W2))) * sign(d), near = ease(max(0, 1 - abs(d))), lean = -0.09 * sin(clamp(d, -1.5, 1.5) * 1.05), s = max(1e-3, big * (0.9 + 0.1 * near) * clamp((tall ? 2.6 : 5.4) - abs(d)));
    return [0.7 * W2 * sin(a), this.lowRing + s * (S.HALF * cos(lean) + 0.86 * abs(sin(lean))), -(tall ? 13 : 20) * (1 - cos(a)), s, 0.02, TAU + d * 0.5, lean, lerp(0.42 * (1 - 0.09 * abs(d)), 1, near)]; }
  #row(j) { const [top, low] = this.room.row, W2 = this.#half * 2, k = j - 6; if (!this.#tall) { const s = min(1, W2 * 0.92 / 13.6, (top - low) / 5.3); return [(k < 0 ? j - 2.5 : [-2, -1, 1, 2][k]) * 2.32 * s, this.lowRow + S.HALF * s, k < 0 ? 0 : -2.3 * s, s, 0, TAU * 4 - 0.1 + (j % 2 ? 0.16 : -0.06), 0, k < 0 ? 1 : 0.5]; }
    const s = min(W2 * 0.92 / 6.5, (top - low) / 10.5), up = 1 - floor((k < 0 ? j : k * 1.5) / 3); return [(k < 0 ? j % 3 - 1 : k % 2 - 0.5) * 2.24 * s, this.lowRow + (S.HALF + up * 5.07) * s, k < 0 ? 0 : -2.2 * s, s, 0, TAU * 4 + (j % 2 ? 0.1 : -0.12), 0, k < 0 ? 1 : 0.4]; } // on a phone they stand three by three, one lot on the other
  #stage(i, d) {
    const tall = this.#tall, half = this.#half, K = (tall ? TALL : WIDE)[i]; if (K) return [K.x * half, K.y, 0, K.s, K.rx, K.ry, K.rz]; if (i === RING) return this.#ring(d); if (i >= ROW) return this.#row(this.#now);
    if (i === MACRO) { const s = tall ? 21 : 30, rx = 0.12, rz = -0.3, a = tall ? 0.2 : 0.36; V.set(sin(a), -1.5, cos(a)).applyEuler(EU.set(rx, 0, rz, 'ZXY')).multiplyScalar(-s); return [V.x + (tall ? 0 : half * 0.12), V.y, V.z, s, rx, 1.35, rz]; } // so near that a few teeth fill the window, seen a little from the side
    if (i === WORLD) { const [top, low] = this.room.world; const s = min(tall ? half * 0.5 : 1.5, (top - low) / 5.35); return [tall ? half * 0.02 : half * 0.43, this.lowWorld + S.HALF * s, 0, s, 0, TAU * 2 - 0.3, 0]; }
    if (i === OPEN) { const [top, low] = this.room.open, s = tall ? min(half * 0.72, 1.9) : 2.2, rx = 0.86, rz = tall ? -0.06 : -0.1, x = tall ? 0 : half * 0.44, l = 2.42 * s; return [x + sin(rz) * cos(rx) * l, (top + low) / 2 - 0.35 * s - cos(rz) * cos(rx) * l, -sin(rx) * l, s, rx, TAU * 3 - 0.35, rz]; }
    const [top, low] = this.room.back, x = tall ? 0 : half * 0.45, s = max(128 / this.#px, tall ? min(half * 0.93, (top - low) / 2.62) : min(3.05, half * 0.45, (top - low) / 2.55)), a = top - BACK.top * s, b = low - BACK.foot * s, high = this.spots?.[['fruit', 'kick', 'sugars', 'caffeine'][i - BACKS]]?.high ?? 0.4; // the whole label fits in the window, or it slides past until the marked line is in the middle
    return [x, a >= b ? (a + b) / 2 : clamp((top + low) / 2 - high * s, a, b), 0, s, 0, TAU * 2 + PI - Math.atan(x / FAR) * 0.9 + (i % 2 ? 0.05 : -0.03), tall ? 0 : -0.012];
  }
  #put(set, k, a, b, cut, damp, lit, deep) { if (set.n >= set.mat.count) return; const n = set.n++; O.matrix.toArray(set.mat.array, n * 16); O.matrix.toArray(set.pull.array, n * 16); set.each.setXYZW(n, a, b, cut, damp); set.more.setXYZW(n, lit, deep, +(set === this.lead), 0); }
  #stand(k) { O.position.set(k[0], k[1], k[2]); O.rotation.set(k[4], k[5], k[6]); O.scale.setScalar(k[3]); if (k[8]) { O.scale.y *= 1 + k[8]; O.scale.x = O.scale.z *= 1 - k[8] * 0.5; } O.updateMatrix(); }
  #foot(x, z, s, w) { if (this.feet < 12 && w > 0.001) this.ground.feet.value[this.feet++].set(x, z, s, w); }
  #pair() { // every can of the line-up looks for a place in the crate with its flavour. Those that find none leave by the sides, places without a partner ride up with the crate
    if (!this.#crate) return; const free = this.#crate.cans.map(c => c.f); this.#pairs.clear(); CROWD.forEach((f, j) => { const i = free.indexOf(f); if (i >= 0) { free[i] = -1; this.#pairs.set(j, i); } }); }

  #pose() {
    const p = this.#p, tall = this.#tall, half = this.#half, t = time.value, still = this.#calm.matches || this.#clean ? 0 : 1, i = min(LAST - 1, floor(p)), k = p - i, { lead, crowd, room } = this, now = this.#now, c = part(p, ROW, LAST), from = hues.value[this.#from], to = hues.value[now], w = this.wall, go = ease(this.#wipe);
    const tip = { [RING]: 0.07, [ROW]: tall ? 0.1 : 0.17, [LAST]: tall ? 0.8 : 0.62 }, pitch = lerp(tip[i] ?? 0, tip[i + 1] ?? 0, ease(k)); this.lowRing = room.ring[1] + 0.12; this.lowWorld = room.world[1] + 0.14; const small = this.#half * 2 * 0.07; this.lowRow = (room.row[1] + small * sin(tip[ROW])) / cos(tip[ROW]);
    lead.n = 0; if (crowd) crowd.n = 0; this.feet = 0;
    // the can in front goes through the whole film
    const slot = round(this.#arc), a = this.#stage(i, slot - this.#arc), b = this.#stage(i + 1, i + 1 === RING ? slot - this.#arc : 0), q = i === MACRO || i === OPEN ? ease(k) : k, zoom = i === CLOSE || i === MACRO, S1 = a[3] * (b[3] / a[3]) ** q, L = this.#slam, m = a.map((x, n) => n > 6 ? x : n === 3 && zoom ? S1 : n < 3 && zoom ? S1 * lerp(x / a[3], b[n] / b[3], q) : lerp(x, b[n], q)), stands = part(p, RING + 0.4, WORLD) * (1 - part(p, WORLD, WORLD + 0.4)), quiet = p > BACKS - 0.6 && p < BACKS + 3.6 ? 0.25 : p > ROW - 0.4 ? 0 : 1, drift = still * quiet, eye = this.#look; // small print is easier to read on a can that hardly moves
    if (i === RING && p > RING) m[1] += sin(k * PI) * 0.5; if (zoom) m.splice(0, 4, ...m.slice(0, 4).map(x => x * (1 - 0.05 * exp(-this.#jolt * 8) * sin(this.#jolt * 22) * still))); m[4] += drift * (1 - stands) * (0.02 * sin(t * 0.9) + eye[1] * 0.05); m[5] += drift * (0.05 * sin(t * 0.6) + eye[0] * 0.12) + this.#lean * 0.9 * stands; m[6] += drift * (1 - stands) * 0.012 * sin(t * 0.7); m[1] += drift * 0.03 * sin(t * 1.1) * part(p, WORLD + 0.4, BACKS); const seat = [...m]; if (L) { const there = this.#stage(WORLD, 0), hit = this.#fallen(L), hold = !L.hit ? 1 : ease(1 - clamp((L.age - FALL - 0.5) / 0.3)) * part(p, RING + 0.2, RING + 0.5) * (1 - part(p, WORLD, WORLD + 0.5)); there.forEach((x, n) => { seat[n] = lerp(seat[n], x, hold); m[n] = lerp(m[n], hit[n] + (n === 5 ? this.#lean * 0.9 : 0), hold); }); m[8] = hit[8] * hold; }
    const flash = exp(-this.#since * 13) * still;
    this.#at = m; this.#stand(m); this.#lead.copy(O.matrix); const late = p > RING + 0.5, live = this.#wipe < 1 && (late || p < RING - 0.6), lid = part(p, OPEN - 0.45, OPEN - 0.18) * (1 - part(p, OPEN + 0.3, OPEN + 0.7));
    const mine = L ? L.to : late || p < RING - 0.6 ? now : mod(slot);
    if (c <= 0) { this.#put(lead, m, live ? this.#from : mine, mine, live ? lerp(1.08, -0.08, this.#wipe) : 2, 1, p < RING + 0.5 && p > RING - 0.5 && crowd ? lerp(1, this.#ring(slot - this.#arc)[7], 1 - abs(p - RING) * 2) : 1 + flash * 1.4, 0); if (lid > 0) M4.copy(O.matrix).multiply(M5.makeTranslation(0, S.TAB, 0)).multiply(M6.makeRotationX(lid * 1.02 * (1 - 0.7 * part(p, OPEN - 0.18, OPEN)))).multiply(M6.makeTranslation(0, -S.TAB, 0)).toArray(lead.pull.array, 0); }
    // the colours of the moment
    const hue = w.hue.value.copy(from).lerp(to, go), inside = part(p, RING + 0.3, WORLD) * (1 - part(p, OPEN + 0.4, ROW)); wipe.value = this.#wipe < 1 ? this.#wipe : still ? (1 - (1 - clamp((this.#since + 0.012) / 0.3)) ** 3) ** 0.5 : 1; sweep.value = 2.1 * sin(t * 0.8 + p * 2.4); w.flash.value = flash; w.was.value = this.#from; w.now.value = now; lampA.value.copy(hue).lerp(Tint.set('#fff'), 0.3); lampB.value.set('#f3f6ff').lerp(Tint.set(FLAVOURS[now].b), 0.75 * inside); page.value.copy(hue).multiplyScalar(0.18 + 0.4 * inside);
    // the wall: a tooth of the grip, a window, a world, and a tooth again
    const macro = clamp(min(p, 3 - p)), grow = part(p, RING + 0.08, WORLD - 0.08) * (1 - part(p, OPEN + 0.35, ROW)), back = part(p, WORLD + 0.2, BACKS) * (1 - part(p, OPEN - 0.9, OPEN - 0.2)), r0 = tall ? 2.6 : 4.1, onRing = part(p, MACRO + 0.3, RING), mid = (room.ring[0] + room.ring[1]) / 2, base = [lerp(clamp(m[0] * 0.86, -half, half), 0, onRing), lerp(clamp(m[1], -0.5, 1.4), mid + 0.1, onRing), lerp(r0, tall ? 2.2 : 3.7, onRing)], end = [lerp(0, this.crateAt?.[0] ?? 0, ease(c)), lerp(0.4, 1.2, c), r0 * lerp(tall ? 1 : 1.4, 1.1, c)], far = part(p, OPEN, ROW), g2 = grow * grow * (3 - 2 * grow);
    w.tooth.value.set(lerp(lerp(base[0], end[0], far), m[0], g2 * (1 - far)), lerp(lerp(base[1], end[1], far), clamp(m[1], -1, 1), g2 * (1 - far)), lerp(lerp(base[2], end[2], far), this.#half * 2 + 13, g2 ** 1.6)); w.open.value = part(p, MACRO + 0.45, RING) * (1 - part(p, OPEN + 0.5, ROW - 0.05)); w.can.value.set(seat[0], clamp(seat[1], -1.5, 2)); w.base.value.set(this.lowWorld, ease(part(p, RING + 0.1, RING + 0.7) * (1 - part(p, WORLD + 0.05, WORLD + 0.7))), min(this.#since, 9)); w.foot.value.set(seat[0], seat[3]); w.turn.value = ease(part(p, ROW, LAST)); w.power.value = lerp(1, 0.35, macro) * lerp(1, 0.75, part(p, OPEN + 0.5, ROW)); w.dim.value = lerp(1, 0.3, ease(back)) * (1 - 0.35 * part(p, WORLD, OPEN));
    const j = this.#jolt, sh = this.#shake * exp(-j * 9.5) * still * 0.26, sx = sin(j * 71) * sh * 0.45, sy = cos(j * 49) * sh, back2 = FAR * (1 - 0.055 * clamp(this.#shake - 0.5) * exp(-j * 7) * still); this.#cam.position.set(sx, sin(pitch) * back2 + sy, cos(pitch) * back2); this.#cam.lookAt(sx, sy, 0); this.#cam.updateMatrixWorld();
    if (crowd) this.#others(p, c, m, seat, still, inside, pitch, lid);
    for (const s of crowd ? [lead, crowd] : [lead]) { s.meshes.forEach(x => { x.count = s.n; x.visible = s.n > 0; }); s.mat.needsUpdate = s.pull.needsUpdate = s.each.needsUpdate = s.more.needsUpdate = true; }
  }
  #others(p, c, m, seat, still, inside, pitch, lid) { // all that was made after the first picture: the crowd, the floor, the drink, the fruit, the crate
    const { lead, crowd, room } = this, half = this.#half, tall = this.#tall, t = time.value, now = this.#now, here = lerp(m[1] - S.HALF * m[3], 0, 0), slot = round(this.#arc);
    const onRing = part(p, MACRO + 0.4, MACRO + 0.95) * (1 - part(p, RING + 0.02, RING + 0.9)), stood = part(p, RING + 0.3, RING + 0.7) * (1 - part(p, WORLD + 0.05, WORLD + 0.5)), onRow = part(p, OPEN + 0.3, ROW), crate = c > 0 && this.#crate, up = part(c, 0, 0.56);
    if (crate) { const [top, low] = room.crate, sp = sin(pitch), cp = cos(pitch), size = min(0.8, (top - low) / (tall ? 10.4 : 9.7), half * (tall ? 1.84 : 0.98) / 10.6), y = ((top + low) / 2 - 2.05 * size) / cp, x = tall ? 0 : half * 0.44; this.crateAt = [x, y]; crate.group.visible = true; crate.place(x, lerp(-VIEW / 2 / cp - 9 * size, y, ease(up)), size, -0.46 + (1 - up) * 0.8 + this.#look[0] * 0.04 * still); }
    else { this.crateAt ??= [tall ? 0 : half * 0.44, -2]; if (this.#crate) this.#crate.group.visible = false; }
    if (this.#slam) this.#knocked(this.#slam, m); this.thrown.age.value = this.#since; this.splash.visible = still > 0 && this.#since < 1.1 && stood > 0;
    const level = this.level.value = p < RING + 0.3 ? this.lowRing : p < BACKS ? this.lowWorld : lerp(this.lowRow, this.crateAt[1], ease(c)); this.floor.position.y = level; const show = this.show2.value = max(ease(onRing), ease(onRow)); this.show3.value = max(show, stood); this.floor.visible = show > 0.01; this.ground.glow.value.set(lerp(0, this.crateAt[0], c), 0, (tall ? 4.2 : 8) * lerp(1, 0.8, c)); this.under.forEach((u, n) => { u.visible = this.show3.value > 0.01 && (n ? crowd : lead).n >= 0; u.matrix.makeScale(1, -1, 1).setPosition(0, level * 2, 0); u.matrixWorldNeedsUpdate = true; });
    if (c <= 0) this.#foot(m[0], m[2], m[3], exp(-max(0, here - level) * 1.6) * show);
    // the arc
    if (onRing > 0) for (let d = -5; d <= 6; d++) { if (!d) continue; const k = this.#ring(slot + d - this.#arc), out = 1 - ease(onRing); k[0] += sign(d) * out * half * 1.9; k[6] -= sign(d) * out * 1.1; k[2] += out * 5; if (k[3] < 0.05 || abs(k[0]) > half * (1 - k[2] / FAR) + k[3] * 1.4) continue; this.#stand(k); const f = mod(slot + d); this.#put(crowd, k, f, f, 2, this.small ? 0.5 : 0.8, k[7] * ease(onRing), 0); if (abs(d) < 5) this.#foot(k[0], k[2], k[3], show * 0.9); }
    // the line-up, and from there into the crate
    if (onRow > 0) CROWD.forEach((f, j) => { if (j === now && c <= 0) return; const k = this.#row(j), on = hit(part(p, OPEN + 0.3 + (j % 6) * 0.05 + (j > 5 ? 0.12 : 0), OPEN + 0.62 + (j % 6) * 0.05 + (j > 5 ? 0.12 : 0))); if (on <= 0) return; k[1] += (1 - on) * 10; k[5] += (1 - on) * 3; k[6] = (1 - on) * 0.3; this.#stand(k); let lit = k[7], deep = 0, h0 = (1 - on) * 10;
      if (crate) { const i = this.#pairs.get(j); if (i === undefined) { O.position.x += (sign(k[0]) || 1) * ease(clamp(c * 1.6)) * half * 2.4; O.updateMatrix(); } else { const own = crate.cans[i], u = clamp((c - 0.05 - i * 0.03) / 0.5), go = ease(clamp(u / 0.64)), h = own.h + own.lift + 6 * (1 - clamp((u - 0.52) / 0.48) ** 2); crate.seat(i, h, V, QT); O.quaternion.setFromEuler(O.rotation); O.position.lerp(V, go); O.position.y += sin(go * PI) * 1.4; O.quaternion.slerp(QT, go); O.scale.setScalar(lerp(k[3], crate.group.scale.x, go)); O.matrix.compose(O.position, O.quaternion, O.scale); lit = lerp(lit, 1, go); deep = go * clamp(1 - h / 3); h0 = go * 9; } }
      this.#put(crowd, k, f, f, 2, this.small ? 0.5 : 0.8, lit, deep); this.#foot(O.position.x, O.position.z, O.scale.x, exp(-max(h0, O.position.y - S.HALF * O.scale.x - level) * 1.6) * show * (1 - c)); });
    if (crate) { const taken = new Set(this.#pairs.values()), alone = (f, i, h) => { crate.seat(i, h, V, QT); O.matrix.compose(V, QT, SC.setScalar(crate.group.scale.x)); this.#put(crowd, null, f, f, 2, this.small ? 0.5 : 0.8, 1, clamp(1 - h / 3)); }; crate.cans.forEach((q, i) => { if (q.f !== null && !taken.has(i)) alone(q.f, i, q.h + q.lift); }); for (const q of crate.gone) alone(q.f, q.i, q.h); const s = crate.group.scale.x; this.ground.box.value.set(this.crateAt[0], crate.group.position.z, crate.group.rotation.y, ease(part(up, 0.5, 1))); this.ground.size.value.set(4.45 * s, 3.35 * s); } else this.ground.box.value.w = 0;
    for (let n = this.feet; n < 12; n++) this.ground.feet.value[n].w = 0;
    // the hole, the hiss
    this.hole.visible = lid > 0.45; if (this.hole.visible) { this.hole.matrix.copy(this.#lead).multiply(M4.makeTranslation(0, 2.432, 0)); this.hole.matrixWorldNeedsUpdate = true; }
    const f = LOOK[FLAVOURS[now].id], jet = part(p, OPEN - 0.3, OPEN - 0.05) * (1 - part(p, OPEN + 0.12, OPEN + 0.5)) * ease(clamp(this.#rate * 1.15)) * still, u = this.jet; u.burst.value = jet; this.spray.visible = jet > 0.01; if (jet > 0.01) { u.from.value.set(0, 2.42, 0.36).applyMatrix4(this.#lead); u.along.value.set(0, 1, 0).transformDirection(this.#lead); u.how.value.set(...f.spray); u.how.value.x *= m[3] / 1.9; u.how.value.y *= m[3] / 2; }
    // the drink wound round the can, and what is in it. All of it bursts out anew when the flavour changes
    const first = part(p, RING + 0.35, WORLD - 0.02) * (1 - part(p, WORLD + 0.15, WORLD + 0.65)), again = part(p, OPEN - 0.4, OPEN - 0.05) * (1 - part(p, OPEN + 0.15, OPEN + 0.6)), a = this.#since, near = ease(max(first, again)) * ease(this.#born) * (still && a < 1 ? 1 - exp(-10 * a) * cos(14 * a) : 1); u.drink.value.set(f.drink); this.pond.color.set(f.drink).lerp(Tint.set('#fff'), 0.3); this.ropes.visible = this.drops.visible = first * this.#born > 0.01; if (this.ropes.visible) { this.ropes.position.set(seat[0], seat[1], seat[2]); this.ropes.rotation.set(seat[4] + 0.16, (1 - min(1, near)) * -2.5, seat[6] - 0.14); this.drops.position.copy(this.ropes.position); this.drops.rotation.copy(this.ropes.rotation); this.rope.how.value.set(...f.ribbon); const k = tall ? 1.52 : 1.75; this.rope.ring.value.set(seat[3] * k * lerp(0.4, 1, near), seat[3] * 4.7, ease(first) * min(1, near)); this.rope.how.value.y *= seat[3] / 1.1; this.ropes.material.color.set(f.drink); }
    this.#fruit.forEach((s, n) => { s.visible = near > 0.004 && n === now; }); this.ice.visible = near > 0.004 && f.ice > 0;
    if (near > 0.004) { const s0 = tall ? half * 0.46 : 1.45, open = p > BACKS + 1, cx = open ? (tall ? 0 : half * 0.44) : seat[0], cy = open ? (room.open[0] + room.open[1]) / 2 : seat[1], free = ((open ? room.crack : room.clear?.[now]) ?? -99) + 0.15, rx = tall ? half * 0.82 : min(half * 0.42, 3.4), place = (mesh, n, [x, y, z], big, turn) => { const k = lerp(0.25, 1, near); O.position.set(max(cx + x * rx * k, (free + big * s0 * 1.02) * min(1, near)), cy + y * (open ? 2.9 : s0 * 2.45) * k + still * 0.09 * sin(t * 0.8 + turn * 3), z * s0 * 1.35 * k); O.rotation.set(turn * 1.7 + p * 0.9 + t * 0.12 * still, turn * 2.9 + p * 0.7 + t * 0.15 * still, turn); O.scale.setScalar(big * s0 * near); O.updateMatrix(); mesh.setMatrixAt(n, O.matrix); mesh.instanceMatrix.needsUpdate = true; };
      this.#fruit[now].children.forEach((mesh, k) => AROUND[k].forEach((q, n) => place(mesh, n, q, q[3], n * 2.1 + k * 1.3 + 0.4))); this.ice.count = f.ice; if (f.ice) AROUND[2].forEach((q, n) => place(this.ice, n, q, q[3], n + 4)); }
    // one line of the small print is marked while the page talks about it
    const n = clamp(round(p) - BACKS, 0, 3), at = this.spots?.[['fruit', 'kick', 'sugars', 'caffeine'][n]]; if (at) spot.value.set(at.u, at.v, at.w * ease(clamp(this.#mark)), at.h);
  }
  #draw(now) {
    this.#raf = 0; if (this.#dead) return; const gone = this.#last ? (now - this.#last) / 1000 : 0.016, dt = min(0.05, gone); this.#last = now; const calm = this.#calm.matches, p = this.#p; this.#idle += dt; this.#rate += ((this.#idle < REST ? 1 : 0) - this.#rate) * (1 - exp(-dt * 3)); if (!calm) time.value += dt * this.#rate; this.#age += dt; this.#jolt += dt; this.#since += dt; this.#lean += (this.tug - this.#lean) * (1 - exp(-dt * 14)); this.spark.age.value = this.#age; this.sparks.visible = this.#age < 1;
    this.#look = this.#look.map((v, i) => v + (this.#lookTo[i] - v) * (1 - exp(-dt * 8)));
    let busy = false; const L = this.#slam; if (L) { busy = true; L.age = max(0, (now - L.t0) / 1000); this.#pose(); if (!L.hit && L.age >= FALL) this.#land(L); if (L.age > FALL + 0.8) this.#slam = null; }
    const to = this.#held ?? this.#to, pull = this.#held === null ? 8.5 : 28; if (calm) this.#arc = to; else { const x = this.#arc - to, e = exp(-pull * gone), j = (this.#speed + pull * x) * gone; this.#arc = to + (x + j) * e; this.#speed = (this.#speed - pull * j) * e; busy = abs(this.#arc - to) > 4e-4; if (!busy) { this.#arc = to; this.#speed = 0; } } // a spring that never overshoots, worked out exactly, so a slow tab lands in the same place
    if (this.#wipe < 1) { this.#wipe = min(1, this.#wipe + dt / 0.75); busy = true; if (this.#wipe === 1) this.#from = this.#now; } this.#born = L && L.first && !L.hit ? 0 : this.#wipe < 0.18 ? max(0, this.#born - dt * 9) : min(1, this.#born + dt * 2.4); if (this.#born < 1) busy = true;
    if (this.whole && this.#stale && this.#wipe === 1 && !busy && p > WORLD + 0.02 && p < ROW) this.#sharpen(); const read = p > BACKS - 0.45 && p < BACKS + 3.45 && abs(p - round(p)) < 0.35; this.#mark = calm ? +read : clamp(this.#mark + (read ? dt * 2.6 : -dt * 7)); if (this.#mark > 0 && this.#mark < 1) busy = true;
    if (this.#crate && p > ROW) { this.#crate.step(dt, calm); busy ||= this.#crate.busy; }
    if (!calm && gone < 0.12) { this.#slow += gone > 0.024 ? 1 : -0.5; this.#slow = max(0, this.#slow); if (this.#slow > 45 && this.#ratio > 1) { this.#ratio = max(1, this.#ratio * 0.8); this.#slow = 0; const i = this.#idle; this.fit(); this.#idle = i; } } // a slow card gets fewer dots
    this.#pose(); this.#r.render(this.#scene, this.#cam); this.onplaced?.(); if (this.#warm) this.#first(...this.#warm);
    // left alone, the clock runs down and drawing stops until something happens
    if (calm && !busy || (this.#idle > REST && this.#rate < 0.005 && this.#age > 1 && !busy)) this.#last = 0; else this.#next();
  }
  // for the stills in img/: the can alone, on nothing. home.js?#still
  shot(p, w, h, only) { this.#clean = true; this.#p = p; this.#look = [0, 0]; if (only !== undefined) { this.#now = this.#from = only; this.#to = this.#arc = only; } this.#wipe = 1; this.#r.setPixelRatio(1); this.#r.setSize(w, h, false); this.#size(w, h); this.#pose(); this.#scene.traverse(o => { if (o.isMesh && !this.lead.meshes.includes(o)) o.visible = false; });
    if (only !== undefined) { this.lead.n = 0; this.#stand([0, 0, 0, 1.8, 0.1, -0.25, 0]); this.#put(this.lead, null, only, only, 2, 1, 1, 0); this.lead.mat.needsUpdate = this.lead.pull.needsUpdate = this.lead.each.needsUpdate = this.lead.more.needsUpdate = true; }
    this.#r.render(this.#scene, this.#cam); const c = document.createElement('canvas'), x = only === undefined ? (this.#tall ? TALL : WIDE)[0].x : 0; c.width = c.height = h; c.getContext('2d').drawImage(this.canvas, w / 2 + x * w / 2 - h / 2, 0, h, h, 0, 0, h, h); this.back.visible = true; return c; }
}
// where the food floats round the can: across and up in parts of the ring, near or far in can widths, size. Never straight in front of the name
const AROUND = [[[-0.86, 0.62, 0.35, 0.8], [0.92, 0.1, 0.55, 0.92], [-0.7, -0.78, 0.9, 0.7], [0.55, 0.95, -1.5, 0.75]], [[0.8, 0.72, 0.3, 0.72], [-1.0, -0.12, 0.2, 0.74], [0.74, -0.72, 1.0, 0.68], [-0.45, 1.02, -1.4, 0.6]], [[1.08, -0.35, -0.9, 0.42], [-0.62, 0.22, 1.25, 0.34], [0.32, -1.02, 0.9, 0.38]]];
const M5 = new T.Matrix4, M6 = new T.Matrix4, SC = new T.Vector3, V2 = new T.Vector2;
export const HERO = [WIDE[0].x, TALL[0].x];
