// The 3D stage: a ring of ten cans, the floor they stand on, fizz and fruit, on a transparent ground, so that the page can put type behind and in front of it.
import * as T from './vendor/three.module.min.js';
import { FLAVOURS } from './data.mjs';
import { label, back, water, lid, pool, PANEL, W, H } from './label.js';
import * as S from './shapes.js';
const { PI, sin, cos, min, max, abs } = Math, TAU = PI * 2, VIEW = 10, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), part = (v, a, b) => ease(clamp((v - a) / (b - a)));
const WHITE = new T.Color('#fff'), Tint = new T.Color;
const breathe = () => new Promise(ok => { const c = new MessageChannel; c.port1.onmessage = ok; c.port2.postMessage(0); });
const E = new T.Euler, Q = new T.Quaternion, Q2 = new T.Quaternion, Y = new T.Vector3, Up = new T.Vector3(0, 1, 0), O = new T.Object3D, M4 = new T.Matrix4, Mid = new T.Matrix4().makeTranslation(0, -S.MID, 0), Ray = new T.Raycaster, Point = new T.Vector2;
const bubbles = `
attribute vec4 seed; uniform float time, burst, tall, wide, level, amount; uniform vec3 from, along; varying vec2 at; varying float kind, tint, thin, soft;
#ifdef SPRAY
vec3 fly(float t){ float a = seed.y*44., s = sqrt(seed.z)*(seed.w<.3?.8:.6); vec3 u = normalize(cross(along, vec3(.3,.1,1.))), v = cross(along, u), d = normalize(along + (u*cos(a)+v*sin(a))*s); float reach = (seed.w<.3 ? 3.+4.*seed.x : 4.+9.*seed.w)*burst; return from + d*reach*(1.-pow(1.-t,2.2)) + vec3(0.,seed.w<.3?-1.5:-7.,0.)*t*t*burst; }
#endif
void main(){ vec3 c; float r; at = position.xy; tint = seed.z; thin = 1.; soft = 0.; vec2 way = vec2(0.,1.); float pull = 1.;
#ifdef SPRAY
  float t = fract(seed.x*7. + time*(.55+.4*seed.y)); c = fly(t); vec2 d = (modelViewMatrix*vec4(fly(min(1.,t+.03))-c,0.)).xy; float l = length(d); if(l>1e-4) way = d/l; kind = step(.3,seed.w);
  if(kind<.5){ r = (.25+1.1*t)*(.6+seed.z); thin = smoothstep(0.,.1,t)*(1.-t)*min(1.,burst*2.); } else { r = (.016+.1*pow(seed.z*seed.w,2.))*smoothstep(0.,.12,t)*smoothstep(1.,.75,t)*min(1.,burst*3.); pull = 1.+min(2.2,l*3.2)*(1.-seed.z*.6); } if(burst<.01) r = 0.;
#elif defined(FOAM)
  // what gathers under the surface while the drink rises over the page: many small ones, a few big, packed towards the top
  float x = (seed.x-.5)*wide*1.05; r = .02+.15*pow(seed.w,3.5); c = vec3(x, level + .42*sin((x/wide+.5)*12.566) - r*1.1 - 1.5*pow(seed.y,3.) + .03*sin(time*3.+seed.z*40.), .5); kind = 2.; thin = 1.-.6*seed.y; way = normalize(vec2(.25*sin(seed.z*50.),1.)); pull = .96;
#else
  // big ones rise faster, sway and flatten; one in three trails close behind another; the far ones and the very near ones are out of focus
  vec4 q4 = seed; float pair = step(.67, fract(seed.x*13.7)); if(pair>.5){ q4 = fract(seed.yxwz*7.31); q4.w *= .7; } float s = .3+.9*q4.w, rise = fract(q4.y + time*.05*s); r = .022+.2*pow(q4.w,3.6); c = vec3((q4.x-.5)*wide*1.15 + sin(time*(1.6-q4.w)+q4.z*30.)*(.05+.1*q4.w), (rise-.5)*(tall+2.) - pair*(r*1.7+.05), q4.z*7.-5.);
  if(pair>.5) r *= .55; kind = 2.; soft = .55*smoothstep(1.2,3.6,abs(c.z+1.)); r *= (1.+soft*.5)*amount; float beat = sin(time*4.+q4.x*40.)*.05; pull = 1.-min(.16,r*.9)+beat; way = normalize(vec2(.3*sin(time*2.+q4.z*20.),1.));
#endif
  vec4 p = modelViewMatrix*vec4(c,1.); vec2 q = position.xy*r; p.xy += way*q.y*pull + vec2(way.y,-way.x)*q.x; gl_Position = projectionMatrix*p; }`;
// a drop is a small lens: dark where the page above bends into it, bright at its foot, with the window of the studio on its shoulder
const bubblesInk = `
uniform vec3 drink, page; varying vec2 at; varying float kind, tint, thin, soft;
void main(){ float d = length(at); if(d>1.) discard; float e = fwidth(d)*1.4, edge = smoothstep(1.,1.-e,d), z = sqrt(1.-min(1.,d*d)), fres = pow(1.-z,2.);
  vec2 w = abs(at-vec2(-.36,.4)); float glint = smoothstep(.2,.1,max(w.x*1.5,w.y)), back = smoothstep(.5,.95,d)*smoothstep(.1,.9,dot(at,vec2(.5,-.8))); vec4 c;
  if(kind<.5) c = vec4(mix(drink,vec3(1.),.8), .11*thin*pow(1.-d,1.5));
  else if(kind<1.5){ vec3 juice = mix(drink, vec3(1.), .1+.35*tint), deep = drink*drink*.75, col = mix(juice, vec3(1.), .55*smoothstep(-.2,.9,-at.y+at.x*.25)); float rim = fres*smoothstep(-.5,.7,at.y); col = mix(col, deep, rim*.8); c = vec4(mix(col,vec3(1.),max(glint,back*.8)), max(max(.42+.4*back, rim*.95), max(glint,fres*.8))); }
  else { // air in drink: the rim bends the light away and goes dark, a crescent of light gathers at the far side, the window shows twice, once upside down
    float turn = (tint-.5)*.8; vec2 g = mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*at, w1 = abs(g-vec2(-.4,.42)), w2 = abs(g-vec2(.34,-.4)); float win = smoothstep(.17,.09,max(w1.x*1.35+.25*w1.y,w1.y*.85)), low = .45*smoothstep(.13,.03,max(w2.x,w2.y));
    float dark = smoothstep(.62,.9,d)*smoothstep(1.02,.93,d)*(.35+.65*smoothstep(-.6,.8,at.y)), light = smoothstep(.55,.88,d)*smoothstep(1.,.92,d)*smoothstep(.15,.95,dot(at/max(d,.01),normalize(vec2(.45,-.85))));
    float lit = max(max(win*.95, low), max(light*.85, .32*smoothstep(.93,.99,d))); c = vec4(mix(page*page*.62, vec3(1.), lit/max(lit+dark*.42,.001)), max(lit, max(dark*.42,.05)));
    float ease = smoothstep(1.,.35,d); c = mix(c, vec4(vec3(1.), .16*ease+.1*smoothstep(.5,.8,d)*ease), smoothstep(0.,.5,soft)); c.a *= thin; edge = mix(edge, 1., step(.3,soft)); }
  gl_FragColor = vec4(c.rgb, c.a*edge);
  #include <colorspace_fragment>
}`;
// What a camera sees close up on each kind of food. sort: 1 flesh of citrus, 2 its peel, 3 berry, 4 leaf, 5 rhubarb, 6 pudding, 7 salt, 8 liquorice, 9 chilli, 10 pith, 11 cut end of a stalk, 12 leaf with veins
const NOISE = `
float hash(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float cells(vec2 x, out float id){ vec2 i = floor(x), f = fract(x); float a = 9., b = 9.; for(int u=-1;u<2;u++) for(int v=-1;v<2;v++){ vec2 g = vec2(u,v), o = vec2(hash(vec3(i+g,1.)),hash(vec3(i+g,7.))); float d = length(g+o-f); if(d<a){ b = a; a = d; id = o.x; } else b = min(b,d); } return b-a; }
`;
const BEND = `
vec3 bend(vec3 n, float h){ vec3 v = -vViewPosition, x = dFdx(v), y = dFdy(v), a = cross(y,n), b = cross(n,x); float d = dot(x,a); vec3 g = sign(d)*(dFdx(h)*a + dFdy(h)*b); return normalize(abs(d)*n - g); }
`;
// the lid: the brush leaves fine scratches that pull every highlight into a streak, rings and a score line are pressed in, water stands on it, and no light reaches the bottom of the groove
const RELIEF = `float gap = 1.;
#ifdef USE_MAP
{ vec2 p = (vMapUv-.5)*1.72; float r = length(p), flat_ = step(r,.66), px = fwidth(r)*1.5; gap = mix(1., .3, smoothstep(.05,.0,abs(r-.704)))*mix(1.,.6,smoothstep(.09,.0,abs(r-.76)));
  float o = length((p-vec2(0.,.36))/vec2(.268,.213)), well = length((p-vec2(0.,-.02))/vec2(.17,.2)); float high = (.005*smoothstep(.02,.0,abs(r-.608)) - .006*smoothstep(.035,.0,abs(o-1.)) - .007*smoothstep(1.12,.9,well))*smoothstep(.02,.006,px)*flat_;
  normal = bend(normal, high); float line = noise(vec3(p.x*5.,p.y*420.,2.))-.5; normal = normalize(normal + (viewMatrix*vec4(0.,0.,1.,0.)).xyz*line*.13*flat_*smoothstep(.006,.0015,px));
#ifdef FINE
  vec2 w = texture2D(wetMap, p*.55+.31).xy*2.-1.; w *= flat_*smoothstep(.0002,.002,dot(w,w)); normal = normalize(normal + (viewMatrix*vec4(w.x,0.,-w.y,0.)).xyz*.9);
#endif
}
#endif`;
const SKIN = `varying float vSort; varying vec3 vAt; varying vec2 vRun;` + NOISE + BEND + `
float px; float fade(float f){ return smoothstep(.42,.12,f*px); } // detail finer than a pixel is left out, or it sparkles
void skin(inout vec3 c, inout float high, inout float gloss, inout float wet, inout float thin){ vec3 p = vAt; int s = int(vSort+.5); float r = length(p.xz), id = 0.; px = length(fwidth(p))*.7;
  if(s==1){ float a = atan(p.z,p.x), e = cells(vec2(a*(9.+8.*r), r*7.+2.*noise(vec3(a*9.,r*3.,2.))), id); high = .018*fade(20.)*smoothstep(0.,.4,e); c = mix(c*1.06+.03, c*(.8+.3*id), smoothstep(.02,.22,e)*fade(26.)); gloss = .16; wet = 1.; thin = .85; }
  else if(s==2){ float n = noise(p*34.); high = -.01*fade(34.)*smoothstep(.55,.9,n); c *= .9+.16*noise(p*9.); gloss = .4+.12*n; wet = .22; thin = .45; }
  else if(s==3){ float n = noise(p*5.), m = noise(p*60.); float bloom = smoothstep(.3,.8,n)*(.12+.1*noise(p*vec3(3.,17.,3.))); c = mix(c, vec3(.62,.66,.86), bloom*(1.-r)); high = .0006*fade(60.)*m; gloss = .2+bloom*1.6; wet = 1.-3.2*bloom; thin = .5; }
  else if(s==4){ float n = noise(p*vec3(26.,26.,26.)), v = noise(vec3(p.x*70.,p.y*20.,p.z*70.)); high = .006*fade(26.)*n+.003*fade(70.)*v; c *= .8+.34*n; gloss = .48; wet = .18; thin = .95; }
  else if(s==12){ float S = abs(vRun.y-.5)*2., q = vRun.x*9.-S*1.6, w = fwidth(q)*.7, rib = 1.-smoothstep(.03,.075,S), vein = max(rib, (1.-smoothstep(.02+w,.07+w,.5-abs(fract(q)-.5)))*(1.-.5*S)), e = cells(vRun*vec2(46.,26.), id); float net = smoothstep(0.,.3,e), n = noise(p*9.); c *= .72+.3*n+.2*mix(.7,net,fade(40.)); c = mix(c, vec3(.42,.68,.3), .75*vein); high = .012*fade(16.)*(.5-.5*cos(q*6.283)) + .004*fade(40.)*net + .01*rib; gloss = .44; wet = .3; thin = .95; }
  else if(s==5){ float fib = noise(vec3(vRun.y*150.,vRun.x*5.,3.)), big = noise(vec3(vRun.y*42.,vRun.x*2.5,8.)); high = .006*fade(110.)*fib+.01*fade(36.)*big; fib = mix(.5,fib,fade(110.)); c *= .74+.3*fib+.24*big; c = mix(c, vec3(.62,.74,.24), .4*smoothstep(.6,.9,big)*smoothstep(.45,1.,vRun.x)); gloss = .33; wet = .55; thin = .3; }
  else if(s==6){ // custard is matt and lets light in, with the pores of its bubbles; burnt sugar is thin glass over it
    float sugar = smoothstep(.62,.3,c.g/max(c.r,.001)), n = noise(p*14.), h = smoothstep(.74,.86,noise(p*40.)); high = (1.-sugar)*(.004*fade(14.)*n-.007*fade(40.)*h)+.0015*sugar*n; c *= .9+.16*noise(p*5.)-.1*h*(1.-sugar)*fade(40.); c = mix(c, c*vec3(1.05,.86,.62), (1.-sugar)*.35*noise(p*3.+4.)); gloss = mix(.5+.16*n,.16,sugar); wet = mix(.22,1.,sugar); thin = mix(.8,.35,sugar); }
  else if(s==7){ // clear salt with milky veils inside: most of what you see is the light of the page coming through
    float n = noise(p*19.), m = noise(p*70.), veil = smoothstep(.35,.75,noise(p*vec3(5.,9.,5.))*.7+.3*noise(p*17.)); high = .004*fade(19.)*n+.002*fade(70.)*m; c = mix(mix(c*.62, page, .42), c*1.02, veil); gloss = .1+.3*veil; wet = 1.; thin = .8; }
  else if(s==8){ float n = noise(vec3(vRun.x*300.,vRun.y*9.,1.)), g = .5+.5*cos(vRun.y*75.4); high = .01*fade(30.)*g+.0015*fade(60.)*n; g = mix(.5,g,fade(30.)); c *= .75+.4*g; gloss = .4; wet = .5; thin = .05; }
  else if(s==9){ float n = noise(vec3(p.x*3.,p.y*14.,p.z*14.)), w = noise(vec3(p.x*52.,p.y*9.,p.z*9.)), k = smoothstep(-.3,-.55,p.x); high = .016*n+.004*w*k*fade(52.); c *= .78+.3*n; gloss = .2+.12*noise(p*6.); wet = 1.; thin = .32; }
  else if(s==10){ float n = noise(p*40.); high = .006*fade(40.)*n; c *= .92+.1*n; gloss = .6; wet = .15; thin = .5; }
  else if(s==11){ float e = cells(vec2(p.y,p.z)*46., id); high = .005*fade(46.)*smoothstep(0.,.3,e); c *= vec3(.86,.9,.7)*(.68+.26*mix(.7,smoothstep(0.,.25,e),fade(46.))); gloss = .42; wet = .5; thin = .6; } }
`;
const iceShape = `
varying vec3 vAt, vFrom, vN, vV, vW;
void main(){ mat4 m = modelMatrix*instanceMatrix; vAt = position; vN = normal; vec4 w = m*vec4(position,1.); vFrom = (inverse(m)*vec4(cameraPosition,1.)).xyz; vW = normalize(mat3(m)*normal); vV = normalize(w.xyz-cameraPosition); gl_Position = projectionMatrix*viewMatrix*w; }`;
// a ray goes in, bends, crosses the cloudy heart and two cracks, and leaves by a far face whose edges it lights up
const iceInk = `
uniform vec3 page; varying vec3 vAt, vFrom, vN, vV, vW;` + NOISE + `
float box(vec3 r, vec3 d, float w, float h){ vec3 s = normalize(cross(vec3(0.,1.,0.),d)), u = cross(d,s); float f = dot(r,d); vec2 q = abs(vec2(dot(r,s),dot(r,u))/max(f,.01)); return step(0.,f)*smoothstep(w,w*.75,q.x)*smoothstep(h,h*.85,q.y); }
void main(){ vec3 n = normalize(vN), n2 = normalize(n + .22*(vec3(noise(vAt*9.),noise(vAt*9.+7.),noise(vAt*9.+19.))-.5)); vec3 d = refract(normalize(vAt-vFrom), n2, .763); const float H = .425; vec3 far = (sign(d)*H-vAt)/d; float t = min(far.x,min(far.y,far.z)); vec3 e = vAt+d*t, q = abs(e)/H;
  float second = q.x+q.y+q.z-max(q.x,max(q.y,q.z))-min(q.x,min(q.y,q.z)); float side = far.y<=t+1e-4 ? .15 : far.x<=t+1e-4 ? .55 : 1.;
  float line = smoothstep(.80,.93,second)*smoothstep(1.02,.95,second), cloud = 0.; for(int i=1;i<6;i++){ vec3 x = vAt+d*t*float(i)/6.; cloud += exp(-dot(x*vec3(1.,.8,1.),x)*22.)*(.35+1.1*noise(x*vec3(26.,9.,26.))); } cloud *= t*.3;
  float crack = 0.; for(int i=0;i<2;i++){ vec3 k = i==0 ? normalize(vec3(.8,.35,-.5)) : normalize(vec3(-.3,.75,.6)); float at = ((i==0?.07:-.1)+.05*noise(vAt*5.)-dot(k,vAt))/dot(k,d); vec3 x = vAt+d*at; float f = noise(x*8.+float(i)*9.), g = noise(x*31.); if(at>0.&&at<t) crack += smoothstep(.5,.66,f)*(.06+.5*g*g)+.55*smoothstep(.022,.0,abs(f-.5)); }
  vec3 r = reflect(normalize(vV), normalize(vW + .1*(n2-n))); float fres = .03+.97*pow(1.-saturate(-dot(normalize(vV),normalize(vW))),4.), spec = box(r,normalize(vec3(-.9,.2,.35)),.42,1.1)+.8*box(r,normalize(vec3(.75,.1,-.6)),.3,1.4)+.9*box(r,normalize(vec3(-.2,.95,.3)),.8,.35);
  vec3 deep = page*page*vec3(.5,.62,.7), body = mix(deep, vec3(.93,.98,1.), side); float a = .14+.3*(1.-side)+.1*side; float bent = smoothstep(.62,.82,second)*smoothstep(.95,.86,second); body = mix(body, deep, bent*.8); a = max(a, bent*.42); vec3 c = body;
  float airy = 0.; for(int i=0;i<2;i++){ vec3 x = (vAt+d*t*(.35+.3*float(i)))*vec3(17.,7.,17.), g = fract(x)-.5; float h = hash(floor(x)+float(i)*5.); airy += step(.8,h)*smoothstep(.2*h,.1*h,length(g.xz))*smoothstep(.5,.3,abs(g.y)); }
  float w = saturate(cloud+crack*.6+line*.55+airy*.45); c = mix(c, vec3(.96,.99,1.), w); a = mix(a, .9, w); float s = saturate(spec*(.3+fres*2.2)+fres*.6); c = mix(c, vec3(1.), s); a = max(a, s);
  gl_FragColor = vec4(c,a);
  #include <colorspace_fragment>
}`;
const TIME = { value: 3 }, WET = { value: null }, LABELS = { value: null }, BACKS = { value: null }, SHARP = { value: 0 }, MARK = { value: new T.Vector2 }, PEN = { value: new T.Color }; let FINE = true; // a phone goes without the running drops and the water on the lid
const page = { value: new T.Color('#ffcf24') }; // the colour of the page falls back on everything that stands in front of it
function real(m, kind) { // the parts of a photograph that a stock material leaves out
  m.customProgramCacheKey = () => kind + FINE; m.onBeforeCompile = s => { Object.assign(s.uniforms, { page, time: TIME, wetMap: WET, labels: LABELS, backs: BACKS, sharp: SHARP, mark: MARK, penInk: PEN }); /* each: page of the atlas, how much water and print, how much light */ if (kind !== 'fruit') s.vertexShader = 'attribute vec3 each; varying vec3 vEach;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvEach = each;\n#else\nvEach = vec3(0.,1.,1.);\n#endif');
    let f = `uniform vec3 page; ${kind === 'fruit' ? '' : 'varying vec3 vEach;'} uniform sampler2D wetMap; float material_wet = 0.;\n#define HIGH ${S.LABEL_SHAPE.toFixed(4)}\n${FINE ? '#define FINE' : ''}\n` + s.fragmentShader;
    if (kind === 'label') { f = f.replace('#include <map_fragment>', `vec4 wet = texture2D(normalMap, vNormalMapUv); vec2 slope = wet.xy*2.-1.; vec2 q0 = vec2((vMapUv.x > .5 ? vMapUv.x-1. : vMapUv.x)*PANEL_W+.5, (vMapUv.y-PANEL_Y)*PANEL_H), q1 = smoothstep(0.,.02,q0)*smoothstep(0.,.02,1.-q0); float print = q1.x*q1.y; /* the small print is matt and nearly dry, so that it can be read */ slope *= smoothstep(.0002,.002,dot(slope,slope))*vEach.y*(1.-.8*print); wet.b *= vEach.y;
#ifdef FINE
  if(vEach.y > .3) for(int i=0;i<4;i++){ float k = float(i), l = time*(.021+.006*k)+k*.37, t = fract(l), id = floor(l), x = fract(k*.271+.09+id*.377), y = .9-.92*(t+.02*sin(t*37.+k)); vec2 d = vec2(vMapUv.x-x-.0022*sin(y*31.+k*2.)-.0012*sin(y*83.), vMapUv.y-y)*vec2(1.,HIGH); d.x -= floor(d.x+.5); float size = .0068+.0016*k, on = smoothstep(0.,.05,t)*smoothstep(1.,.9,t);
    float path = smoothstep(size*.8,size*.55,abs(d.x))*step(0.,d.y)*smoothstep(.3,.2,d.y)*on; slope *= 1.-path; wet.b *= 1.-path; vec2 q = d/size; q.y *= q.y>0. ? .42 : .8; float r = length(q); if(r<1.&&on>.5) slope = q/max(r,.01)*(.2*r+.7*pow(r,4.)); }
#endif
  float frost = wet.b * (.75+.25*sin(vMapUv.x*90.+3.*sin(vMapUv.y*40.)));
  vec2 lie = vMapUv - slope*vec2(.006,.011); vec4 ink = texture(labels, vec3(lie, floor(vEach.x+.5)), vEach.y < .3 ? .6 : 0.); q0 = vec2((lie.x > .5 ? lie.x-1. : lie.x)*PANEL_W+.5, (lie.y-PANEL_Y)*PANEL_H); vec4 large = texture2D(backs, q0); if(vEach.y > .99 && sharp > .5 && min(q0.x,q0.y) > 0. && max(q0.x,q0.y) < 1.) { ink.rgb = mix(ink.rgb, large.rgb, large.a*smoothstep(0.,.012,min(min(q0.x,1.-q0.x),min(q0.y,1.-q0.y)))); vec2 pen = smoothstep(vec2(.5,.024),vec2(.488,.021),abs(q0-vec2(.5,mark.x)))*step(.045,min(q0.x,1.-q0.x)); ink.rgb = mix(ink.rgb, penInk, pen.x*pen.y*mark.y*(1.-smoothstep(.1,.5,dot(ink.rgb,vec3(.33))))); } float hi = max(ink.r,max(ink.g,ink.b)), sat = hi - min(ink.r,min(ink.g,ink.b)), sheen = smoothstep(.2,.7,sat)*smoothstep(.3,.9,hi); float dry = smoothstep(.02,.0,dot(slope,slope)), hand = .5+.25*sin(vMapUv.x*18.85+2.*sin(vMapUv.y*7.))+.25*sin(vMapUv.x*31.42-vMapUv.y*11.), grain = noise(vec3(vMapUv.x*1300.,vMapUv.y*7.,3.))-.5; grain *= smoothstep(1.1,.35,fwidth(vMapUv.x)*1300.)*dry;
  diffuseColor.rgb *= ink.rgb * (1. - .42*slope.y); diffuseColor.rgb *= 1.+.16*grain*sheen; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9,.94,.97), frost*.24);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness + .16*(hand-.5) + .2*grain*sheen, .85, frost);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * sheen * (1.-frost) * (1.-print);')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3(slope*normalScale, sqrt(max(.05,1.-dot(slope,slope)))); normal = normalize(tbn*mapN);').replace('#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal = normal;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= (1.-.75*frost)*(1.-.72*print); material.clearcoatRoughness += .4*frost + .13*smoothstep(.45,.8,hand)*dry;')
      .replace('#include <opaque_fragment>', 'outgoingLight *= mix(.3, 1., smoothstep(.0,.045,1.-vMapUv.y))*mix(.55, 1., smoothstep(.0,.05,vMapUv.y)) * (1.-.85*saturate(vEach.z-1.)*smoothstep(.72,.22,vMapUv.y));\n#include <opaque_fragment>').replace('void main() {', NOISE + `uniform float time, sharp; uniform vec2 mark; uniform vec3 penInk; uniform sampler2DArray labels; uniform sampler2D backs;\n#define vMapUv vNormalMapUv\n#define PANEL_W ${(W / PANEL.w).toFixed(5)}\n#define PANEL_H ${(H / PANEL.h).toFixed(5)}\n#define PANEL_Y ${(1 - (PANEL.top + PANEL.h) / H).toFixed(5)}\nvoid main() {`); }
    if (kind === 'steel') f = f.replace('void main() {', NOISE + BEND + 'void main() {').replace('#include <normal_fragment_maps>', RELIEF).replace('#include <opaque_fragment>', 'outgoingLight *= gap;\n#include <opaque_fragment>');
    if (kind === 'fruit') { s.vertexShader = 'attribute float sort; varying float vSort; varying vec3 vAt; varying vec2 vRun;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSort = sort; vAt = position; vRun = uv;'); f = f.replace('void main() {', SKIN + 'void main() {')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat high = 0., gloss = .35, wet = .6, thin = .3; skin(diffuseColor.rgb, high, gloss, wet, thin);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gloss;')
      .replace('#include <normal_fragment_maps>', 'normal = bend(normal, high);').replace('#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal = normalize(mix(nonPerturbedNormal, normal, .55));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= wet; vec3 nx = dFdx(normal), ny = dFdy(normal); float jag = min(.4, dot(nx,nx)+dot(ny,ny)); material.roughness = sqrt(min(1., material.roughness*material.roughness + jag)); material.clearcoatRoughness = sqrt(min(1., material.clearcoatRoughness*material.clearcoatRoughness + jag*.5));')
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * thin * (.1 + .75*pow(saturate(.55 - .5*dot(nonPerturbedNormal, vec3(-.447,.537,.716))), 1.5));\n#include <opaque_fragment>'); }
    if (kind !== 'fruit') f = f.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = mix(vec3(dot(gl_FragColor.rgb,vec3(.3,.6,.1))), gl_FragColor.rgb, .6+.4*min(vEach.z,1.))*min(vEach.z,1.);'); // light over 1: how deep the can stands in the crate
    s.fragmentShader = f.replace('#include <opaque_fragment>', `float turned = 1. - saturate(dot(normal, normalize(vViewPosition))); outgoingLight += page * ${kind === 'steel' ? '(.10 + .30*turned*turned) * diffuseColor.rgb' : '(.03 + .24*pow(turned,3.))'} * (.65 - .35*normal.y);\n#include <opaque_fragment>`); };
  return m; }

const castShape = 'attribute float sort; varying float vSort; varying vec2 at; varying float power; void main(){ at = position.xy; vSort = sort; power = instanceMatrix[2][2]; mat4 m = instanceMatrix; m[2] = vec4(0.,0.,1.,0.); gl_Position = projectionMatrix*viewMatrix*m*vec4(position,1.); }';
const castInk = `uniform vec3 page; varying float vSort; varying vec2 at; varying float power;` + NOISE + `
void main(){ int s = int(vSort+.5); float a; vec3 c = page*page*page*.16; if(s==1){ vec2 q = smoothstep(vec2(1.,1.),vec2(.12,.32),abs(at)); a = q.x*q.y*.32; } else { float d = length(at); a = smoothstep(1.,.05,d); a *= a*.3; if(s==2){ // light that ice has bent: a bright heart with soft folds in it
    vec2 w = at*2.6; for(int i=1;i<4;i++) w += vec2(.55*sin(w.y*1.5+float(i)*1.7), .55*cos(w.x*1.4+float(i)*2.3)); float web = pow(.5+.5*sin(w.x+w.y),4.), lit = smoothstep(.75,.0,d)*(.35+.65*web); c = mix(c, min(vec3(1.),page*1.2+.22), smoothstep(.1,.5,lit)); a = max(a*.6, lit*.42); } }
  a *= power; gl_FragColor = vec4(c, saturate(a + step(.002,a)*(hash(vec3(gl_FragCoord.xy,1.))-.5)*.012)); // a grain of noise, or the soft edge shows its steps
  #include <colorspace_fragment>
}`;

// the dark stage: a pool of the flavour's light on the floor, with the shade of the can in it
const floorShape = 'varying vec3 vAt; void main(){ vec4 w = modelMatrix*vec4(position,1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
const floorInk = `uniform vec3 page; uniform vec4 pool; uniform float foot; varying vec3 vAt;` + NOISE + `
void main(){ vec2 q = vAt.xz/pool.xy; float d = dot(q,q), wide = exp(-d*1.6), heart = exp(-d*7.), ring = exp(-pow((length(q)-.62)*9.,2.))*.16, c = length(vAt.xz/vec2(foot)); float a = (wide*.55+heart*.45*pool.w+ring)*pool.z; vec3 light = mix(page, vec3(1.), heart*.35*pool.w);
  light *= 1.-.9*pool.w*smoothstep(1.25,.8,c); a += (hash(vec3(gl_FragCoord.xy,3.))-.5)*.014*step(.004,a); gl_FragColor = vec4(light, saturate(a));
  #include <colorspace_fragment>
}`;
// what the polished floor gives back of each can: its label upside down, soft, gone within half a can
const mirrorShape = `attribute vec3 each; varying vec3 vEach, vN; varying vec2 vUv; varying float vDeep; uniform float floorAt; void main(){ vEach = each; vUv = uv; mat4 m = modelMatrix*instanceMatrix; vec4 w = m*vec4(position,1.); vN = normalize(mat3(m)*normal); vDeep = floorAt - w.y; gl_Position = projectionMatrix*viewMatrix*w; }`;
const mirrorInk = `uniform sampler2DArray labels; uniform float power; varying vec3 vEach, vN; varying vec2 vUv; varying float vDeep;
void main(){ float z = saturate(vN.z), side = smoothstep(-1.,.2,vN.x)*.5+.5; vec3 c = texture(labels, vec3(vUv, floor(vEach.x+.5)), 1.5+vDeep*1.6).rgb; gl_FragColor = vec4(c*(.25+.75*z)*side, power*vEach.z*vEach.z*.5*exp(-max(0.,vDeep)*1.15));
  #include <colorspace_fragment>
}`;

export const RING = 10, LAST = 7, MANY = 24; // ten cans in the ring, every flavour twice. After the row comes one more part, the crate: twelve cans, and those on their way out
const SIDE = [-1, 1, -1, 1]; // where the words of each fact stand, the can leans the other way
export class Scene {
  #r; #cam; #scene = new T.Scene; #calm; #p = 0; #v = 0; #arc = 0; #to = 0; #speed = 0; #held = null; #now = 0; #t = 0; #last = 0; #raf = 0; #seen = true; #dead = false; #look = [0, 0]; #lookTo = [0, 0]; #fruit = []; #tall = false; #wide = 16; #low = -9; #ground = new T.Color('#ff6a9c'); #ground2 = new T.Color; #posing; #warm; #stale = true; #sheet; #crate; #want; #pairs = new Map; #hue = -1; #sip; #born = 0; #made = false; /* no drawing before every shader is ready: a draw asked for too early is what held a first visit up for half a second */ #main = new T.Matrix4; #marks = [];
  ready; full;
  constructor(canvas, { calm, first = 0, sip }) {
    this.#sip = () => { sip?.(); return breathe(); }; // the page counts every step, for its progress
    this.canvas = canvas; this.#calm = calm; this.#now = this.#arc = this.#to = first;
    this.#r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); this.#r.toneMapping = T.NeutralToneMapping; this.#r.setClearColor(0, 0); this.#r.shadowMap.enabled = true; this.#r.shadowMap.autoUpdate = false; this.#r.shadowMap.needsUpdate = true; /* only the crate throws real shadows, but switching them on later would build every shader again */ this.#r.debug.checkShaderErrors = false;
    this.#cam = new T.PerspectiveCamera(20, 1, 5, 80); this.#cam.position.z = VIEW / 2 / Math.tan(PI / 18);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.dispose(); this.onlost?.(); });
    FINE = !(min(screen.width, screen.height) < 700 || innerWidth < 700);
    let ok; this.full = new Promise(r => { ok = r; }); this.ready = this.#make().then(() => { this.#made = true; this.fit(); this.#draw(performance.now()); this.#rest().catch(e => { if (!this.#dead) console.info('Part of the film is missing.', e); }).then(ok); });
  }
  async #make() {
    const r = this.#r, scene = this.#scene; await document.fonts.load('900 40px Gabarito'); await this.#sip();
    // a photographer's room: one tall soft box to the left, a strip behind on the right for the edge, one overhead, dark flags between them
    const room = new T.Scene, walls = new T.SphereGeometry(20, 32, 24), tone = new Float32Array(walls.attributes.position.count * 3); for (let i = 0; i < tone.length / 3; i++) { const y = walls.attributes.position.getY(i) / 20; tone.fill(0.3 + 0.34 * y + 0.3 * max(0, -y), i * 3, i * 3 + 3); } walls.setAttribute('color', new T.BufferAttribute(tone, 3)); room.add(new T.Mesh(walls, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    const lamp = (turn, up, wide, tall, power) => { const a = turn * PI / 180, b = up * PI / 180; for (const [k, l] of [[1, 0.45], [0.8, 1]]) { const m = new T.Mesh(new T.PlaneGeometry(wide * k, tall * k), new T.MeshBasicMaterial({ color: new T.Color().setScalar(power * l), side: T.DoubleSide })); m.position.set(sin(a) * cos(b), sin(b), cos(a) * cos(b)).multiplyScalar(11 + k); m.lookAt(0, 0, 0); room.add(m); } };
    lamp(-78, 8, 5.5, 17, 11); lamp(140, 5, 4, 18, 13); lamp(62, 0, 1.6, 15, 4.5); lamp(-20, 72, 13, 5, 7); lamp(-155, 0, 3, 16, 5);
    const pm = new T.PMREMGenerator(r); scene.environment = pm.fromScene(room, 0.012, 1, 40).texture; pm.dispose(); room.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); await this.#sip();
    const key = this.key = new T.DirectionalLight('#fff', 1.9); key.position.set(-5, 6, 8); key.castShadow = true; key.shadow.mapSize.setScalar(FINE ? 1536 : 1024); key.shadow.radius = 2.4; key.shadow.normalBias = 0.035; key.shadow.bias = -0.0006; Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5.5, bottom: -5, near: 0.5, far: 24 }); key.shadow.camera.updateProjectionMatrix(); scene.add(key.target); scene.add(key, this.hemi = new T.HemisphereLight('#fff', '#fff', 0.9)); scene.environmentIntensity = 0.8;
    const wet = this.wet = new T.CanvasTexture(water()); wet.anisotropy = 4; wet.wrapS = wet.wrapT = T.RepeatWrapping; WET.value = wet; await this.#sip(); r.initTexture(wet); await this.#sip();
    const top = new T.CanvasTexture(lid()); top.colorSpace = T.SRGBColorSpace; top.anisotropy = 8; await this.#sip(); r.initTexture(top); await this.#sip();
    // one atlas, a page for every flavour, and one large back label for the can in front
    const atlas = LABELS.value = new T.DataArrayTexture(null, W, H, 5); atlas.colorSpace = T.SRGBColorSpace; atlas.wrapS = T.RepeatWrapping; atlas.magFilter = T.LinearFilter; atlas.minFilter = T.LinearMipmapLinearFilter; atlas.anisotropy = 8; atlas.flipY = true; atlas.source.dataReady = false; atlas.needsUpdate = true;
    const paper = document.createElement('canvas'); for (let i = 0; i < 5; i++) { const t = new T.CanvasTexture(label(FLAVOURS[i], paper)); this.#marks[i] = paper.at; await this.#sip(); atlas.generateMipmaps = i === 4; r.copyTextureToTexture(t, atlas, null, new T.Vector3(0, 0, i)); await this.#sip(); } paper.width = 0;
    const g = {}; for (const [k, make] of [['body', () => S.body(128)], ['metal', () => S.metal(96)], ['tab', S.tab]]) { g[k] = make(); await this.#sip(); } this.wall = g.body;
    const each = this.each = new T.InstancedBufferAttribute(new Float32Array(MANY * 3), 3); each.setUsage(T.DynamicDrawUsage); for (const k in g) g[k].setAttribute('each', each);
    const steel = real(new T.MeshStandardMaterial({ color: '#eceef0', metalness: 1, roughness: 0.27, map: top }), 'steel'), tabs = real(new T.MeshStandardMaterial({ color: '#e8ebef', metalness: 1, roughness: 0.24 }), 'steel'), paint = real(new T.MeshPhysicalMaterial({ metalness: 0.55, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.07, normalMap: wet, normalScale: new T.Vector2(1, 1) }), 'label');
    const many = (g, m) => { const n = new T.InstancedMesh(g, m, MANY); n.frustumCulled = false; n.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(n); return n; };
    this.cans = many(g.body, paint); this.lids = many(g.metal, steel); this.lids.instanceMatrix = this.cans.instanceMatrix; this.tabs = many(g.tab, tabs); for (let i = 0; i < MANY; i++) this.tabs.setColorAt(i, WHITE);
    this.mirror = many(g.body, new T.ShaderMaterial({ uniforms: { labels: LABELS, floorAt: { value: 0 }, power: { value: 1 } }, vertexShader: mirrorShape, fragmentShader: '#include <common>\n' + mirrorInk, transparent: true })); this.mirror.instanceMatrix = this.cans.instanceMatrix; this.mirror.scale.y = -1; this.mirror.renderOrder = -2;
    this.floor = new T.Mesh(new T.PlaneGeometry(90, 44).rotateX(-PI / 2).translate(0, 0, -6), new T.ShaderMaterial({ uniforms: { page, pool: { value: new T.Vector4(5, 9, 1, 1) }, foot: { value: 1 } }, vertexShader: floorShape, fragmentShader: '#include <common>\n' + floorInk, transparent: true, depthWrite: false })); this.floor.renderOrder = -3; scene.add(this.floor);
    // the opening of the can in front
    const lead = this.lead = new T.Group; lead.matrixAutoUpdate = false; scene.add(lead); const flap = this.flap = new T.Mesh(S.planar(S.opening(1)), steel), hole = this.hole = new T.Mesh(S.opening(1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(pool()) })), lip = this.lip = new T.Mesh(S.seam(), tabs);
    hole.position.y = S.LID + 0.004; flap.position.y = S.LID + 0.009; lip.position.y = S.LID + 0.006; lead.add(hole, flap, lip); hole.material.map.colorSpace = T.SRGBColorSpace;
    // the key light throws a soft shadow of everything on to the page behind it; ice lets the light through and gathers it in a bright net
    const casts = this.casts = new T.InstancedMesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { page }, vertexShader: castShape, fragmentShader: '#include <common>\n' + castInk, /* not `transparent`: three draws those after the cans, and a shadow must lie behind them */ blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, depthWrite: false, depthTest: false }), 14); casts.geometry.setAttribute('sort', new T.InstancedBufferAttribute(new Float32Array(14).map((_, i) => i < 1 ? 1 : i < 11 ? 0 : 2), 1)); casts.renderOrder = -2; casts.frustumCulled = false; scene.add(casts); await this.#sip();
    const quad = n => { const b = new T.InstancedBufferGeometry; b.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); b.setIndex([0, 1, 2, 0, 2, 3]); let s = n; const a = new Float32Array(n * 4).map(() => (s = (s * 48271 + 11) % 2147483647) / 2147483647); b.setAttribute('seed', new T.InstancedBufferAttribute(a, 4)); b.instanceCount = n; return b; };
    const uni = this.uni = { time: TIME, page, level: { value: -20 }, burst: { value: 0 }, amount: { value: 0 }, tall: { value: VIEW }, wide: { value: 16 }, from: { value: new T.Vector3 }, along: { value: new T.Vector3(0, 1, 0) }, drink: { value: new T.Color } };
    const fizz = (n, defines) => { const m = new T.Mesh(quad(n), new T.ShaderMaterial({ uniforms: uni, vertexShader: bubbles, fragmentShader: bubblesInk, defines, transparent: true, depthWrite: false })); m.frustumCulled = false; scene.add(m); return m; };
    this.air = fizz(70, {}); this.spray = fizz(560, { SPRAY: 1 }); this.spray.renderOrder = 2; this.foam = fizz(FINE ? 260 : 120, { FOAM: 1 }); await this.#sip();
    this.#paint(); this.fit(); this.#place(); await r.compileAsync(scene, this.#cam); await this.#sip();
    // compiled is not yet ready to draw: the card builds the last part of a program at its first drawing, and the next question to the card waits for it. So every shape is drawn once, in one pixel, and nothing is asked until the card is done
    const parts = scene.children.filter(o => !o.isLight && !o.target && o !== key.target), was = parts.map(o => o.visible), only = one => parts.forEach((o, i) => { o.visible = one ? o === one : was[i]; });
    for (const o of parts) { if (!was[parts.indexOf(o)]) continue; if (this.#dead) return; only(o); this.#pixel(); only(); await this.#done(); await this.#sip(); }
  }
  async #rest() { // what comes later in the film is made while the arc is already moving
    this.#large(); await this.#sip(); this.#r.initTexture(this.#sheet); await this.#sip();
    const skin = real(new T.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.1, side: T.DoubleSide, normalMap: this.wet, clearcoatNormalMap: this.wet }), 'fruit'), ice = new T.ShaderMaterial({ uniforms: { page }, vertexShader: iceShape, fragmentShader: '#include <common>\n' + iceInk, transparent: true, depthWrite: false });
    for (const f of FLAVOURS) { const set = new T.Group; for (const make of S.FRUIT[f.id]) { const m = new T.InstancedMesh(make(), skin, 5); m.frustumCulled = false; set.add(m); await this.#sip(); } set.visible = false; this.#fruit.push(set); }
    const cubes = this.ice = new T.InstancedMesh(S.ice(), ice, 3); cubes.frustumCulled = false;
    const spare = new T.Group; this.#fruit.forEach(s => { s.visible = true; }); spare.add(cubes, ...this.#fruit); if (this.#dead) return; await this.#r.compileAsync(spare, this.#cam, this.#scene); if (this.#dead) return;
    // The first drawing on the real canvas makes the card finish a shape's program. Do it now, one shape a frame, in one pixel, not in the middle of a scroll
    this.#fruit.forEach(g => { g.visible = false; });
    for (const o of [this.air, this.spray, this.foam, this.hole, ...this.#fruit, cubes]) { await this.#show(o); if (this.#dead) return; }
    this.whole = true; this.onwhole?.(); this.ask(); await this.#bring().catch(e => { if (!this.#dead) console.info('No crate in 3D.', e); });
  }
  async #bring() { // the crate is fetched and made last, long before the film gets to it
    const { Crate } = await import('./crate.js'), c = new Crate({ noise: NOISE, page }); await this.#sip(); c.paint(FLAVOURS[this.#hue = this.#now]); await this.#sip(); if (this.#dead) return; this.#r.initTexture(c.ink); await this.#sip();
    const spare = new T.Group; spare.add(c.group, c.solid); c.solid.count = 1; /* so that its shadow is compiled now too */ await this.#r.compileAsync(spare, this.#cam, this.#scene); if (this.#dead) return; for (const o of [c.group, c.solid]) { o.visible = false; await this.#show(o); if (this.#dead) return; }
    this.#crate = c; if (this.#want) c.pack(this.#want, true); this.#pair(); this.ask(); }
  #show(o) { return new Promise(ok => { this.#warm = [o, ok]; this.ask(); }).then(() => this.#done()).then(() => this.#sip()); }
  async #done() { // wait for the card without holding up the page
    const g = this.#r.getContext(), f = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush(); if (!f) return; for (const from = performance.now(); !this.#dead && performance.now() - from < 3000 && g.getSyncParameter(f, g.SYNC_STATUS) !== g.SIGNALED;) await new Promise(ok => setTimeout(ok, 8)); g.deleteSync(f); }
  #pixel() { const r = this.#r; r.shadowMap.needsUpdate = true; r.autoClear = false; r.setScissorTest(true); r.setScissor(0, 0, 1, 1); r.render(this.#scene, this.#cam); r.setScissorTest(false); r.autoClear = true; }
  #pair() { // every can of the row looks for a place in the crate with its flavour. Those that find none leave by the sides, places without a partner ride up with the crate
    const lead = Math.round(this.#arc), free = this.#crate.cans.map(c => c.f); this.#pairs.clear(); this.#pairs.lead = lead; for (let d = -5; d < 5; d++) { const i = free.indexOf(((lead + d) % 5 + 5) % 5); if (i >= 0) { free[i] = -1; this.#pairs.set(d, i); } } }
  #paint() { const f = FLAVOURS[this.#now]; this.hole.material.color.set(f.b).lerp(new T.Color('#fff'), 0.25); this.uni.drink.value.set(f.b); this.#stale = true; SHARP.value = 0; const m = this.#marks[this.#now]; this.spots = ['fruit', 'energy', 'sugar', 'caffeine'].map((k, n) => S.spot(this.wall, SIDE[n] < 0 ? 1 - 327 / W : 327 / W, 1 - (PANEL.top + m[k]) / H)); }
  #large() { // the small print again, sharp, for the can in front. Until it is there the page of the atlas serves
    const s = this.#sheet; if (s) { back(FLAVOURS[this.#now], s.image.width, s.image); s.needsUpdate = true; } else { const t = this.#sheet = new T.CanvasTexture(back(FLAVOURS[this.#now], FINE ? 1536 : 1024)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; BACKS.value = t; } SHARP.value = 1; this.#stale = false; }

  // ---------------------------------------------------------------- for the page
  fit() { const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h || this.#posing) return; const k = min(devicePixelRatio, 2, Math.sqrt(2.5e6 / (w * h))); this.#r.setPixelRatio(k); this.#r.setSize(w, h, false); this.#cam.aspect = w / h; this.#cam.updateProjectionMatrix(); this.#wide = VIEW * w / h; this.#tall = w / h < 0.8; this.#low = this.#tall ? 174 * VIEW / h - 3.55 : -9; /* where the line of words under the crate begins on an upright phone: it stands on so many pixels */ this.uni.wide.value = this.#wide; this.ask(); }
  pack(want) { this.#want = want; if (!this.#crate) return; this.#crate.pack(want, this.#calm.matches || this.#p < LAST + 0.9); this.#pair(); this.ask(); } // twelve places, each a flavour or null
  spin(by) { this.#crate?.spin(by * (this.#calm.matches ? 1 : 1.15)); this.ask(); }
  pick(x, y, hover) { if (!this.#crate) return -1; Ray.setFromCamera(Point.set(x, y), this.#cam); const i = this.#crate.pick(Ray.ray); if (hover) { this.#crate.over = i; this.ask(); } return i; }
  film(p, v) { if (p === this.#p && v === this.#v) return; this.#p = p; this.#v = v; this.ask(); } // 0..8. v is the plain place of the scroll, it keeps things drifting while p rests
  look(x, y) { this.#lookTo = [x, y]; if (!this.#calm.matches) this.ask(); }
  page(a, b = a, t = 0) { this.uni.level.value = VIEW * (0.5 - (1 - t) * 1.16 + 0.07); this.foam.visible = t > 0.02 && t < 0.98; this.#ground.set(a).lerp(this.#ground2.set(b), t); this.ask(); }
  show(on) { this.#seen = on; if (on) this.ask(); }
  begin(i) { this.#now = this.#arc = this.#to = i; this.#paint(); this.ask(); } // the flavour that was chosen while the stills were still standing in
  turn(steps) { this.#to += steps; this.#turned(this.#to); } // the arc slides on like a weight on a spring, so a click or a finger in mid-slide simply gives it a new place to go
  drag(cans) { if (this.#held === null) this.#held = this.#arc; this.#held -= cans; this.#turned(Math.round(this.#held)); }
  drop(flick = 0) { if (this.#held === null) return; this.#held = null; this.#to = Math.round(this.#arc - clamp(flick, -1.4, 1.4)); this.#turned(this.#to); }
  #turned(n) { const i = (n % 5 + 5) % 5; if (i !== this.#now) { this.#now = i; this.#paint(); this.onflavour?.(i); } this.ask(); }
  at(n) { const v = Y.copy(this.spots[n]).applyMatrix4(this.#main).project(this.#cam); return [(v.x + 1) / 2 * this.canvas.clientWidth, (1 - v.y) / 2 * this.canvas.clientHeight]; } // where on the page a place of the back label is now
  ask() { if (!this.#raf && !this.#dead && this.#made) this.#raf = requestAnimationFrame(t => this.#draw(t)); }

  // Every place is [x, y, z, size, tilt to us, lean, turn, detail, light]
  #inArc(d) { const W = this.#wide, tall = this.#tall, step = tall ? 0.8 : 0.36, a = min(PI * 0.62, abs(d) * step) * Math.sign(d), size = min(tall ? 4.5 : 5.6, W * (tall ? 0.92 : 0.36)) / S.TALL, near = max(0, 1 - abs(d)), c = near * near * (3 - 2 * near), lean = -0.13 * sin(clamp(d, -1.5, 1.5) * 1.05), s = size * (0.93 + 0.07 * c) * clamp((tall ? 2.4 : 4.9) - abs(d)); // the far end of the ring is out of sight
    return [(tall ? 0.52 : 0.68) * W * sin(a), this.floorAt + s * (S.TALL / 2 * cos(lean) + 0.72 * abs(sin(lean))), -(tall ? 14 : 21) * (1 - cos(a)), max(1e-3, s), 0.02, lean, d * 0.62, c, lerp(0.3 * (1 - 0.1 * abs(d)), 1, c)]; }
  #inFan(d) { const W = this.#wide, u = d + 0.5, k = d + 5; return this.#tall ? [u * W * 0.082, 0.55 + u * 0.56, u * 0.3, 1.95 / S.TALL * min(1.25, W / 4.2), 0.1 + k * 0.075, 0.3 - k * 0.075, u * 0.36, 0, 1] : [u * W * 0.083 - W * 0.006, 0.25 + u * 0.27, u * 0.35, min(3.1, W * 0.2) / S.TALL, 0.08 + k * 0.085, 0.24 - k * 0.055, u * 0.36, FINE ? 0.9 : 0, 1]; }
  #stage(i, d) { const W = this.#wide, tall = this.#tall; if (i === 0) return this.#inArc(d); if (i === 7) { const f = this.#inFan(d); f[6] += TAU * 2; return f; }
    const say = i - 2, side = SIDE[say] ?? 0, k = i === 1 ? (tall ? [0, 0.05, 0.5, 0.08, 0.12, 1] : [0, 0.115, 0.68, 0.08, 0.1, 1]) : i === 6 ? (tall ? [0, -0.08, 0.58, 0.86, 0.1, 2] : [0, -0.345, 0.86, 0.86, 0.06, 2]) : tall ? [0, 0.085, 0.7, 0.03, side * 0.015, 1.5 + side * 0.012] : [-side * min(0.13, 0.05 + 0.55 / W), -0.015, 0.89, 0.03, -side * 0.02, 1.5 + side * 0.018];
    let size = k[2] * VIEW / S.TALL; size = min(size, W * (i > 1 && i < 6 ? (tall ? 0.87 / 2 : 0.52 / 2) : 0.8 / 2.3)); return [k[0] * W, k[1] * VIEW, 0, size, k[3], k[4], k[5] * TAU, 1, 1]; }
  #place() {
    const q = this.#p, p = min(LAST, q), c = this.#crate ? clamp(q - LAST) : 0, v = this.#v, t = this.#t, calm = this.#calm.matches, i = min(LAST - 1, Math.floor(p)), f = p - i, W = this.#wide, bob = calm ? 0 : 1, floating = part(p, 0, 0.5), night = max(1 - part(p, 0, 0.75), part(p, 6.25, 7) * (1 - part(q, LAST, LAST + 0.6))), lead = Math.round(this.#arc), size = min(this.#tall ? 4.5 : 5.6, W * (this.#tall ? 0.92 : 0.36)) / S.TALL;
    this.floorAt = this.#tall ? -1.6 : -1.95; const { cans, tabs, each } = this; let n = 0;
    const open = part(p, 5.45, 5.8) * (1 - part(p, 6.35, 6.7)), put = (j, k, folded, d = 0) => { E.set(k[4], 0, k[5], 'ZXY'); Q.setFromEuler(E); O.position.set(k[0], k[1], k[2]); O.quaternion.copy(Q).multiply(Q2.setFromAxisAngle(Up, k[6])); O.scale.setScalar(k[3]); if (c) this.#fly(k, d, c); O.updateMatrix(); if (c) this.#crate.solid.setMatrixAt(n, M4.multiplyMatrices(O.matrix, Mid)); O.matrix.multiply(Mid); cans.setMatrixAt(n, O.matrix); if (folded !== undefined) this.#main.copy(O.matrix);
      const taste = (j % 5 + 5) % 5; each.setXYZ(n, taste, k[7], k[8]); tabs.setColorAt(n, Tint.set(FLAVOURS[taste].pop)); tabs.setMatrixAt(n, O.matrix.multiply(M4.makeRotationX(folded || 0).setPosition(0, S.LID + 0.03, 0))); n++; };
    const crate = c && this.#crate, wet = FINE ? 0.3 : 0; if (crate) this.#stand(crate, c); else if (this.#crate) this.#crate.group.visible = this.#crate.solid.visible = false;
    // the can in front travels through the whole film
    const a = this.#stage(i, lead - this.#arc), b = this.#stage(i + 1, 0), k = a.map((x, j) => lerp(x, b[j], f)), drift = calm ? 0 : clamp((v - Math.round(p)) * 2, -1, 1) * (p > 5.5 && p < 6.5 ? 0.12 : p > 1.5 ? 0.07 : p > 0.5 ? 0.3 : 0); if (i === 0) k[1] += sin(f * PI) * 0.8; const [x, y, , s, tilt, lean] = k, still = p > 1.5 && p < 5.5 ? 0.35 : 1; // small print is easier to read on a can that hardly moves
    k[1] += bob * floating * still * sin(t * 1.3) * 0.07; k[4] += bob * floating * still * sin(t * 0.9) * 0.025 - this.#look[1] * 0.06 * floating; k[5] += bob * floating * still * sin(t * 0.7 + 1) * 0.03; k[6] += drift + this.#look[0] * 0.2 * still; put(lead, k, open * 1.02 * (1 - 0.72 * part(p, 5.8, 6)));
    // the others stand beside it, leave by the wings, and come back for the last picture one after the other
    for (let d = -5; d < 5; d++) { if (!d) continue; const away = part(p, 0, 0.72), home = part(p, 6.12 + abs(d) * 0.05, 6.72 + abs(d) * 0.055); let k; if (p < 0.72) { k = this.#inArc(lead + d - this.#arc); k[0] += Math.sign(d) * away * W * (0.75 + 0.1 * abs(d)); k[5] -= Math.sign(d) * away * 0.5; k[6] += this.#look[0] * 0.2; if (k[3] < 0.05 || abs(k[0]) > W * 0.5 * (1 - k[2] / 28) + k[3] * 2.2) continue; } else if (home > 0.001) { k = this.#inFan(d); k[0] += Math.sign(d) * (1 - home) * W * 0.8; k[1] -= Math.sign(d) * (1 - home) * -2; k[6] += (1 - home) * Math.sign(d) * -2.5 + this.#look[0] * 0.15; k[1] += bob * sin(t * 1.1 + d * 0.7) * 0.04; } else continue; put(lead + d, k, undefined, d); }
    if (crate) { // the places that have no partner in the row, and the cans that are being lifted out
      const taken = new Set(this.#pairs.values()), alone = (f, i, h) => put(f, [0, 0, 0, crate.group.scale.x, 0, 0, 0, wet, 1 + clamp(1 - h / 1.7)], undefined, [i, h]);
      crate.cans.forEach((q, i) => { if (q.f !== null && !taken.has(i)) alone(q.f, i, q.h + q.lift); }); for (const q of crate.gone) if (n < MANY) alone(q.f, q.i, q.h); crate.solid.count = n; crate.solid.instanceMatrix.needsUpdate = true; }
    for (const m of [cans, tabs, this.lids, this.mirror]) m.count = n; cans.instanceMatrix.needsUpdate = tabs.instanceMatrix.needsUpdate = tabs.instanceColor.needsUpdate = each.needsUpdate = true;
    // the stage: light on the floor, the cans once more in its polish
    const shine = max(1 - part(p, 0, 0.35), part(p, 6.6, 7) * (1 - part(c, 0, 0.25))); this.floor.visible = night > 0.01; this.mirror.visible = shine > 0.01; const last = p > 3, m = this.mirror.material.uniforms, u = this.floor.material.uniforms, base = this.floorAt - (last ? 1.1 : 0); this.floor.position.y = base; this.mirror.position.y = base * 2; m.floorAt.value = base; m.power.value = shine; u.pool.value.set(last ? W * 0.55 : min(W * 0.42, size * 3.4), 9.5, night, last ? 0 : 1 - part(p, 0, 0.3)); u.foot.value = size * 1.02;
    this.key.intensity = lerp(lerp(1.9, 1.5, night), 2.5, part(c, 0.1, 0.8)); this.hemi.intensity = lerp(0.9, 0.45, night); this.#scene.environmentIntensity = 0.8 - 0.14 * part(c, 0.1, 0.8); cans.receiveShadow = this.lids.receiveShadow = tabs.receiveShadow = c > 0; this.uni.amount.value = 1 - night; this.air.visible = night < 0.99;
    const cast = (n, x, y, w, h, turn, power) => { O.position.set(x, y, 0); O.rotation.set(0, 0, turn); O.scale.set(w, h, max(1e-4, power)); O.updateMatrix(); this.casts.setMatrixAt(n, O.matrix); O.scale.setScalar(1); }; this.casts.instanceMatrix.needsUpdate = true; for (let n = 1; n < 14; n++) cast(n, 0, 99, 1, 1, 0, 0);
    cast(0, x + s * 0.55, y - s * 0.62, s * 1.75, s * 2.75 * (0.45 + 0.55 * cos(tilt)), lean, part(p, 0.4, 1) * (1 - part(p, 6, 6.5)));
    // the lid
    this.lead.matrix.copy(this.#main); this.lead.matrixWorldNeedsUpdate = true; this.lead.visible = p > 1.02 && c < 0.04; this.flap.visible = open < 0.5; this.hole.visible = open >= 0.5;
    const burst = part(p, 5.62, 5.95) * (1 - part(p, 6.12, 6.6)); this.uni.burst.value = burst; this.spray.visible = burst > 0.01; if (burst > 0.01) { this.uni.from.value.set(0, S.LID, 0.355).applyMatrix4(this.#main); this.uni.along.value.set(0, 1, 0).transformDirection(this.#main); }
    // fruit and ice, on a ring round the can: with the big words, and once more when it opens
    if (this.whole) {
      const near = ease(this.#born) * max(part(p, 0.3, 0.95) * (1 - part(p, 1.15, 1.75)), part(p, 5.4, 6) * (1 - part(p, 6.1, 6.6))), set = this.#fruit[this.#now], out = near > 0.002, rx = this.#tall ? W * (p > 3 ? 0.56 : 0.47) : min(W * 0.33, 6.6), ry = this.#tall ? (p > 3 ? 4.6 : 3.5) : 3.7; this.#fruit.forEach(s => { s.visible = out && s === set; }); this.ice.visible = out;
      if (out) { const put = (mesh, n, at, big, m) => { const a = at / 13 * TAU + (calm ? 0 : v * 0.55 + t * 0.07), r = lerp(0.1, 1, near) * (1 + 0.12 * sin(at * 5)); O.position.set(cos(a) * rx * r, (p < 3 ? k[1] * 0.4 : 0.6) + sin(a) * ry * r * (1 + 0.1 * cos(at * 3)) + bob * sin(t + at) * 0.1, sin(at * 2.3) * 2.2 - 0.6); O.rotation.set(at * 1.7 + v * 0.9 + t * 0.13 * bob, at * 2.9 + v * 0.7 + t * 0.17 * bob, at); O.scale.setScalar(big * near * (this.#tall ? 0.8 : 1)); O.updateMatrix(); mesh.setMatrixAt(n, O.matrix); mesh.instanceMatrix.needsUpdate = true; const { x, y } = O.position, r2 = O.scale.x * 0.85; cast(m, x + 0.45, y - 0.55, r2, r2, 0, near * (1 - part(p, 6, 6.5))); };
        set.children.forEach((m, k) => { for (let n = 0; n < 5; n++) put(m, n, n * 2.6 + k * 1.3 + (n % 2) * 0.35, [1.7, 1.6][k] * (1 + 0.28 * sin(n * 4 + k)), 1 + k * 5 + n); }); for (let n = 0; n < 3; n++) put(this.ice, n, n * 4.33 + 2.2, 1.1, 11 + n); }
    }
    { const n = clamp(Math.round(p) - 2, 0, 3); MARK.value.set(1 - this.#marks[this.#now][['fruit', 'energy', 'sugar', 'caffeine'][n]] / PANEL.h, max(0, 1 - max(0, abs(p - n - 2) - 0.1) / 0.3)); PEN.value.set(FLAVOURS[this.#now].ink).lerp(Tint.set(FLAVOURS[this.#now].a), 0.42); } // a stroke of highlighter over the line the fact came from
    this.uni.time.value = calm ? 3 : t;
  }
  #stand(crate, c) { // the crate comes up with the colour, and stands on the page
    if (this.#hue !== this.#now) crate.paint(FLAVOURS[this.#hue = this.#now]); if (this.#pairs.lead !== Math.round(this.#arc)) this.#pair(); const W = this.#wide, up = part(c, 0, 0.56), size = min(0.62, W * (this.#tall ? 0.97 : 0.5) / 11.1, (3.1 - this.#low) / 8.23), /* in a short window the crate fits between the title and the words */ key = this.key;
    crate.group.visible = crate.solid.visible = true; Y.set(-5, 6, 8); crate.place(0, lerp(-VIEW / 2 - 7 * size, (this.#tall ? max(0.45, this.#low + 3.34 * size) : -1.05) + Math.abs(crate.turn) * 0.35, up), size, -0.5 + (1 - up) * 0.8 + this.#look[0] * 0.05, 0.64 - this.#look[1] * 0.03, Y); const u = crate.shade.material.uniforms; u.up.value = (1 - up) * 2.5; u.power.value = up;
    key.target.position.copy(crate.group.position); key.position.copy(key.target.position).add(Y); key.shadow.intensity = part(c, 0.15, 0.5); this.#r.shadowMap.needsUpdate = true; }
  #fly(k, d, c) { // a can on its way from the row into the crate: O holds its place in the row
    const crate = this.#crate; if (Array.isArray(d)) { crate.seat(d[0], d[1], O.position, O.quaternion); return; } const i = this.#pairs.get(d); if (i === undefined) { O.position.x += (Math.sign(d) || 1) * ease(clamp(c * 1.6)) * this.#wide * 1.3; return; }
    const own = crate.cans[i], u = clamp((c - 0.05 - i * 0.036) / 0.5), go = ease(clamp(u / 0.64)), h = own.h + own.lift + 5 * (1 - clamp((u - 0.52) / 0.48) ** 2); crate.seat(i, h, Y, Q2); O.position.lerp(Y, go); O.position.y += sin(go * PI) * 0.9; O.quaternion.slerp(Q2, go); O.scale.setScalar(lerp(k[3], crate.group.scale.x, go)); k[7] = lerp(k[7], FINE ? 0.3 : 0, go); /* small cans: full drops would fray the print */ k[8] = 1 + go * clamp(1 - h / 1.7); }
  #draw(now) {
    cancelAnimationFrame(this.#raf); this.#raf = 0; if (this.#dead || this.#posing) return; const gone = (now - this.#last) / 1000 || 0.016, dt = min(0.05, gone), calm = this.#calm.matches; this.#last = now; this.#t += dt; if (this.whole) this.#born = calm ? 1 : min(1, this.#born + dt * 2.2); // cancel: never two loops at once
    const to = this.#held ?? this.#to, pull = this.#held === null ? 8.5 : 28; let slid = false; if (calm) this.#arc = to; else { const x = this.#arc - to, e = Math.exp(-pull * gone), j = (this.#speed + pull * x) * gone; this.#arc = to + (x + j) * e; this.#speed = (this.#speed - pull * j) * e; slid = abs(this.#arc - to) > 4e-4; if (!slid) { this.#arc = to; this.#speed = 0; } } // a spring that never overshoots, worked out exactly, so a slow tab lands in the same place
    if (this.#stale && this.whole && !slid && this.#held === null) this.#large();
    else if (this.#crate && this.#p > 0.6 && this.#hue !== this.#now) this.#crate.paint(FLAVOURS[this.#hue = this.#now]);
    if (calm) this.#look = [0, 0]; else for (const j of [0, 1]) this.#look[j] += (this.#lookTo[j] - this.#look[j]) * (1 - Math.exp(-gone * 5));
    page.value.lerp(this.#ground, calm ? 1 : 1 - Math.exp(-gone * 7)); this.hemi.groundColor.copy(page.value).lerp(WHITE, 0.45); if (this.#p > LAST) this.#crate?.step(gone, calm); this.#place(); this.#r.render(this.#scene, this.#cam); this.onplaced?.(); if (this.#warm) this.#first(...this.#warm); if (this.#seen && !document.hidden && !calm) this.ask();
  }
  #first(o, done) { const was = o.visible; this.#warm = null; if (!o.parent || o.parent !== this.#scene && o !== this.hole) this.#scene.add(o); const lead = this.lead.visible; this.lead.visible = true; o.visible = true; o.traverse(c => { c.frustumCulled = false; }); this.#pixel(); o.visible = was; this.lead.visible = lead; done(); }
  // one can alone, for the stills in img/, as it stands in the arc
  async still(i, size) { await this.full; this.#posing = true; const c = Math.round(this.#arc); this.#p = this.#v = 0; this.#scene.traverse(o => { if (o.isMesh) o.visible = false; }); for (const m of [this.cans, this.lids, this.tabs]) { m.visible = true; m.count = 1; }
    const lean = -0.13 * sin(clamp(i > 2 ? i - 5 : i, -1.5, 1.5) * 1.05); E.set(0.02, 0, lean, 'ZXY'); O.position.set(0, 0, 0); O.quaternion.setFromEuler(E).multiply(Q2.setFromAxisAngle(Up, i ? (i > 2 ? -0.35 : 0.35) : 0)); O.scale.setScalar(VIEW / 1.25 / S.TALL); O.updateMatrix(); O.matrix.multiply(Mid); this.cans.setMatrixAt(0, O.matrix); this.each.setXYZ(0, i, 1, 1); this.tabs.setColorAt(0, Tint.set(FLAVOURS[i].pop)); this.tabs.setMatrixAt(0, O.matrix.multiply(M4.makeTranslation(0, S.LID + 0.03, 0))); this.cans.instanceMatrix.needsUpdate = this.tabs.instanceMatrix.needsUpdate = this.tabs.instanceColor.needsUpdate = this.each.needsUpdate = true;
    TIME.value = 3; this.#r.setPixelRatio(1); this.#r.setSize(size, size, false); this.#cam.aspect = 1; this.#cam.updateProjectionMatrix(); this.#r.render(this.#scene, this.#cam); return this.canvas.toDataURL('image/webp', 0.86); }
  dispose() { if (this.#dead) return; this.#dead = true; cancelAnimationFrame(this.#raf); this.#r.dispose(); }
}
