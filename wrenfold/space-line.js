// The watches of space.html: a line of their own. The same movement, a body like the frame of a window in a hull, and a dial from the world each one is named after.
// Everything of theirs is here: what they are and say, how they look, how they are made. watch.js is handed LINE and asks it instead of building the four of the Earth page. Node reads the data. Millimetres.
// A new one: a row like FAR, its place in LINE.watches, what it adds to LINE.looks and LINE.cases, and a function in MADE that calls hull(), rampart(), hand() and strap() and makes its own dial. Its world and its name in big letters go into WORLDS of orbit.js, at the same place.
import { take } from './stands.js';
import * as THREE from './vendor/three.module.min.js';
import { TAU, TRAIN, clamp, mix, smooth, disc, bar, join, cut, both, outline, ring, slab, turned, blade, poly, flat, skin } from './shapes.js';
import { FALL } from './cases.js';
const { sin, cos, abs, pow, sign, hypot, sqrt, max, min, floor, PI } = Math;
const S = TRAIN.fourth.at; // here the small seconds turn

// ---------------------------------------------------------------- the watches
// look: names in `looks` and `cases`, as in data.mjs. glow: where the luminous paint is, for the light it throws: the hour marks [from, to, half as wide, half the pair at twelve], the hands [from, to, half as wide]
// open: how far the dial reaches; mirror: how much of it the steel over it shows; cards: how much of the white card each metal gets
const FAR = {
  id: 'far-side', name: 'The Far Side', size: [41, 47, 20], look: { case: 'far-side', dial: 'far-side', marks: 'far-side', hands: 'black', shape: 'far-side', metal: 'steel', strap: 'cloth' },
  world: 'Over the side of the Moon that never faces us.', what: 'Warm grey ceramic and a strap of woven cloth, 41 mm.', side: 'The body is ceramic, fired and left matt. Only what you touch is steel: the crown, the back and the buckle.',
  face: 'The dial is a piece of the far side in relief, cut from the height maps of NASA. The small seconds turn inside the crater Tsiolkovskiy.', night: 'The hour marks and the hands are filled with paint that keeps light. They shine where a light has just been.', end: 'Woven cloth with one orange thread. Made one at a time in Clerkenwell.',
  glow: { uMarks: [14.45, 16.25, 0.42, 0.78], uHour: [3.4, 7.9, 0.5], uMinute: [3.4, 12.3, 0.36] }, open: 13.6, mirror: 0.9, cards: { caseTop: 0.2, caseSide: 0.16 },
};
const RED = {
  id: 'red-mile', name: 'The Red Mile', size: [41, 47, 20], look: { case: 'red-mile', dial: 'red-mile', marks: 'red-mile', hands: 'sand', shape: 'red-mile', metal: 'steel', strap: 'rubber' },
  world: 'Low over the dust of Mars.', what: 'Rust red ceramic and a strap of dark rubber, 41 mm.', side: 'The bezel is cut with 36 slanted cleats, like the wheel of a rover, deep enough to throw a shadow. Only what you touch is steel: the crown, the back and the buckle.',
  face: 'The dial is sand under wind, in relief: wide ripples with small ones on their backs, as they lie on Mars. The seconds hand is blue, because sunsets on Mars are blue.', night: 'The hour marks and the hands are filled with paint that keeps light. They shine where a light has just been.', end: 'Dark brown rubber with a moulded tread. Made one at a time in Clerkenwell.',
  glow: { uMarks: [14.4, 16.3, 0.46, 0.8], uHour: [3.4, 8.2, 0.56], uMinute: [3.6, 12.2, 0.38] }, open: 13.6, mirror: 0.9, cards: { caseTop: 0.2, caseSide: 0.16 },
};
const RINGS = {
  id: 'ring-road', name: 'The Ring Road', size: [41, 47, 20], look: { case: 'ring-road', dial: 'ring-road', marks: 'ring-road', hands: 'champagne', shape: 'ring-road', metal: 'steel', strap: 'sand calf' },
  world: 'Round Saturn, on the lit side of the rings.', what: 'Satin metal in pale champagne and a strap of sand coloured calf, 41 mm. Its ring measures 50.', side: 'A thin ring stands free around the case, open at the gap that Saturn has too. It is turned from one piece with the bezel, and six small bridges carry it.',
  face: 'The dial is Saturn seen from high above its north pole, cloud band by cloud band. The storm on the pole has six sides, so the small seconds have them too.', night: 'The hour marks and the hands are filled with paint that keeps light. They shine where a light has just been.', end: 'Sand coloured calf, sewn with cream thread. Made one at a time in Clerkenwell.',
  glow: { uMarks: [14.4, 16.3, 0.2, 0.52], uHour: [3.7, 7.9, 0.3], uMinute: [3.7, 11.9, 0.22] }, open: 13.6, mirror: 0.9, cards: { caseTop: 0.2, caseSide: 0.16 },
};
const ICE = {
  id: 'thin-ice', name: 'The Thin Ice', size: [41, 47, 20], look: { case: 'thin-ice', dial: 'thin-ice', marks: 'thin-ice', hands: 'ice blue', shape: 'thin-ice', metal: 'steel', strap: 'smooth rubber' },
  world: 'Over the ice of Europa, with Jupiter behind it.', what: 'Cool off-white ceramic and a strap of smooth grey-blue rubber, 41 mm.', side: 'The bezel is cut in twelve flat faces, one for every hour. The body is ceramic, polished to half its gloss. Only what you touch is steel: the crown, the back and the buckle.',
  face: 'The dial is a crust of ice as on Europa, in relief: long cracks with a ridge on either side, stained brown by salt. The small seconds turn where the ice is thin and the dark water shows.', night: 'The hour marks and the hands are filled with paint that keeps light, and some of it lies deep in the cracks. They shine where a light has just been.', end: 'Smooth rubber in grey and blue. Made one at a time in Clerkenwell.',
  glow: { uMarks: [14.45, 16.25, 0.42, 0.78], uHour: [4.7, 8.3, 0.5], uMinute: [4.7, 12.3, 0.36] }, open: 13.6, mirror: 0.9, cards: { caseTop: 0.2, caseSide: 0.16 },
};

// ---------------------------------------------------------------- finishes. pars: before main; glsl: where watch.js puts its own. Each takes the light of the paint in its own way
const TREAD = { from: 5.6, pitch: 3.05, half: 0.86, in: 2.7, lean: 0.36, high: 0.6 }; // the tread of The Red Mile's strap in mm: where it begins, from bar to bar, half as wide as a bar, how far from the middle, how much it leans, how high it stands
const SEAM = 1.25; // how far from the edge the calf is sewn
const SEA = '#define PAINT vec3(.10,.44,1.)\n'; // the paint of The Thin Ice shines blue. Put before a finish, all the light it throws there is blue too
const work = {
  // sintered ceramic, blasted: a skin of fine grain, a tone that is not quite even, here and there a dark speck
  ceramic: { glsl: `{ gS=.3; vec2 g=abs(vN0.z)>.6?vP.xy:abs(vN0.y)>.6?vP.xz:vP.yz; float px=fwidth(g.x)+fwidth(g.y), w=clamp(1.3-px*7.,0.,1.), broad=n2(vP.xy*.31+vP.z*.23);
  normal=normalize(normal+normalMatrix*(vec3(n2(g*8.),n2(g.yx*8.+5.),n2(g*8.+11.))-.5)*.13*w+normalMatrix*(vec3(n2(g*21.),n2(g.yx*21.+5.),n2(g*21.+11.))-.5)*.12*clamp(1.3-px*16.,0.,1.));
  vec2 i=floor(g*1.9), o=(g*1.9-i-.5)-(vec2(h2(i+3.),h2(i+8.))-.5)*.7; float speck=step(.94,h2(i))*smoothstep(.05+px,.025,length(o))*.4;
  diffuseColor.rgb*=(.93+.11*broad+.05*(n2(g*3.)-.5))*(1.-speck); roughnessFactor=clamp(roughnessFactor+.10*(n2(g*.9+2.)-.5),.05,1.);
  if(uGlow>0.&&vSoft.z>.1&&vSoft.z<2.2&&length(vSoft.xy)<17.1) totalEmissiveRadiance+=uGlow*LUME*spill(vSoft.xy)*.55*(diffuseColor.rgb*.6+.01); }` },
  // ground: the picture holds the slope [right, up], how light it is and how high. Under a tenth of a millimetre it goes on as dust
  ground: { pars: 'uniform sampler2D uGround;', glsl: `{ gS=.2; if(vN0.z>.1){ vec4 G=texture2D(uGround,vP.xy/28.8+.5); vec2 s=(G.rg*2.-1.)*1.6; float px=fwidth(vP.x)+fwidth(vP.y), w=clamp(1.4-px*12.,0.,1.), fine=clamp(1.4-px*26.,0.,1.), l=G.b*2.;
  s+=(vec2(n2(vP.xy*9.),n2(vP.yx*9.+7.))-.5)*.55*w+(vec2(n2(vP.xy*27.),n2(vP.yx*27.+7.))-.5)*.5*fine; vec3 u=normalize(vec3(-s,1.)); normal=normalize(normalMatrix*u);
  diffuseColor.rgb*=l*mix(vec3(.94,.98,1.06),vec3(1.01,1.,.97),smoothstep(.5,1.3,l))*(1.+.22*(n2(vP.xy*27.)-.5)*fine); roughnessFactor+=.12*(n2(vP.xy*3.)-.5); metalnessFactor*=smoothstep(.35,.75,G.a);
  if(uGlow>0.) totalEmissiveRadiance+=uGlow*LUME*spill(vP.xy)*(diffuseColor.rgb*.8+.008)*(.25+1.1*max(0.,dot(u,normalize(vec3(vP.xy*.06,.6))))); } }` },
  // rust red ceramic: fine pores, a tone that wanders, and pale dust wherever a brush would not get to. uKind: 0 the body, 1 the bezel, where vP is [along the ring, out over it, how deep in a groove], 2 the slope round the dial
  rust: { pars: 'uniform float uKind;', glsl: `{ gS=.3; bool cut=uKind>.5&&uKind<1.5; vec2 g=cut?vP.xy+vP.z*vec2(.8,.6):abs(vN0.z)>.6?vP.xy:abs(vN0.y)>.6?vP.xz:vP.yz; float px=fwidth(g.x)+fwidth(g.y), w=clamp(1.3-px*7.,0.,1.), broad=n2(g*.21+3.)*.6+n2(g*.8+1.)*.4, r=length(vP.xy), dust, bare=0.; vec2 a=vec2(n2(g*8.),n2(g.yx*8.+5.))-.5, b=vec2(n2(g*21.),n2(g.yx*21.+5.))-.5;
  normal=normalize(normal+normalMatrix*(vec3(a,a.x-a.y)*.16*w+vec3(b,b.y-b.x)*.14*clamp(1.3-px*16.,0.,1.)));
  float pore=0.; vec2 bend=3.*vec2(n2(g*.6),n2(g.yx*.6+9.)); for(float k=0.;k<2.;k++){ vec2 q=mat2(.83,.56,-.56,.83)*g*(2.1+2.6*k)+bend+k*7., i=floor(q), o=q-i-.5-(vec2(h2(i+3.),h2(i+8.))-.5)*.66; float size=mix(.04,.17,pow(h2(i+5.),3.)), far=px*(2.1+2.6*k); pore=max(pore,step(.62,h2(i))*smoothstep(size+far*.8,size*.45,length(o))*clamp(1.4-far*2.6,0.,1.)); }
  if(cut){ dust=smoothstep(.30,.60,vP.z)*smoothstep(.25,.75,n2(g*.9+13.)*.6+n2(g*2.6+4.)*.4); bare=1.-smoothstep(.0,.07,vP.z); } else if(uKind<.5) dust=.7*smoothstep(21.6,20.5,r)*smoothstep(19.5,19.8,r)*smoothstep(.15,.6,vN0.z)+.4*smoothstep(1.1,.0,abs(abs(vP.x)-12.6))*smoothstep(1.2,.1,abs(r-20.5))*smoothstep(-5.,0.,vP.z); else dust=(.32*smoothstep(14.4,13.7,r)+.3*smoothstep(16.3,16.9,r))*step(.3,vN0.z);
  dust=clamp(dust*(.45+.8*n2(g*1.7+7.))+.16*smoothstep(.45,.8,broad)+.12*a.x*w,0.,1.); vec3 pale=vec3(.34,.20,.128)*(1.+.3*b.x);
  diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(.80,.74,.72),vec3(1.12,1.10,1.06),broad)*(1.-.62*pore)*(cut?1.-.55*smoothstep(.05,.6,vP.z):1.),pale,dust*(cut?.62:.8)); roughnessFactor=clamp(mix(roughnessFactor+.12*(broad-.5)-.06*bare,.95,dust),.05,1.);
  if(uGlow>0.&&vSoft.z>.1&&vSoft.z<2.2&&length(vSoft.xy)<17.1) totalEmissiveRadiance+=uGlow*LUME*spill(vSoft.xy)*.55*(diffuseColor.rgb*.6+.01); }` },
  // sand: the picture as for `ground`, but how light it is goes from dark basalt over rust to pale dust. Close by it falls apart into grains
  sand: { pars: 'uniform sampler2D uGround;', glsl: `{ gS=.2; if(vN0.z>.1){ vec4 G=texture2D(uGround,vP.xy/28.8+.5); vec2 s=(G.rg*2.-1.)*1.6; float px=fwidth(vP.x)+fwidth(vP.y), w=clamp(1.4-px*12.,0.,1.), fine=clamp(1.4-px*26.,0.,1.), l=G.b*2.;
  vec2 a=vec2(n2(vP.xy*11.),n2(vP.yx*11.+7.))-.5, t=mat2(.84,.54,-.54,.84)*vP.xy, q=t*19.+a*.6, i=floor(q), o=q-i-.5-(vec2(h2(i+3.),h2(i+8.))-.5)*.5; float grain=smoothstep(.52,.28,length(o))*clamp(1.5-px*24.,0.,1.);
  t=t*31.+a*3.; /* turned and bent, or the finest grain shows its square cells */ vec2 b=vec2(n2(t),n2(t.yx+7.))-.5; s+=a*.36*w+b*.4*fine+o*1.5*grain; vec3 u=normalize(vec3(-s,1.)), rust=diffuseColor.rgb; normal=normalize(normalMatrix*u); l+=.16*b.y*fine;
  diffuseColor.rgb=mix(mix(rust*vec3(.13,.13,.16),rust,smoothstep(.08,.92,l)),vec3(.40,.265,.185),clamp((l-.85)/.75,0.,1.))*(1.+(.9*pow(h2(i),2.)-.34)*grain+.25*a.y*w); roughnessFactor+=.12*(l-.6);
  if(uGlow>0.) totalEmissiveRadiance+=uGlow*LUME*spill(vP.xy)*(diffuseColor.rgb*.8+.008)*(.25+1.1*max(0.,dot(u,normalize(vec3(vP.xy*.06,.6))))); } }` },
  // moulded rubber: vP is [across, along, up through it], as for `cloth`. Dust lies at the foot of the tread
  rubber: { glsl: `{ gS=.25; vec2 g=abs(vN0.x)>.75?vP.zy:vP.xy; float px=fwidth(g.x)+fwidth(g.y), w=clamp(1.3-px*6.,0.,1.), broad=n2(g*vec2(.4,.16)+4.), x=abs(vP.x), y=abs(vP.y), end=vP.y>0.?37.:48.5;
  normal=normalize(normal+normalMatrix*(vec3(n2(g*9.),n2(g.yx*9.+5.),n2(g*9.+11.))-.5)*.15*w); float e=abs(fract((y-${TREAD.from.toFixed(2)}-(x-${TREAD.in.toFixed(2)})*${TREAD.lean.toFixed(3)})/${TREAD.pitch.toFixed(2)}+.5)-.5)*${TREAD.pitch.toFixed(2)}-${TREAD.half.toFixed(2)}, on=smoothstep(1.22,.92,vP.z)*step(-.5,vP.z)*smoothstep(${(TREAD.in - 0.9).toFixed(2)},${(TREAD.in + 0.2).toFixed(2)},x)*step(${(TREAD.from - 1.5).toFixed(2)},y)*smoothstep(end,end-3.,y);
  float foot=on*smoothstep(.75,.0,e), dust=clamp(foot*(.25+.75*n2(g*1.9+3.))*.62+.10*smoothstep(.5,.85,broad)*n2(g*3.),0.,1.);
  diffuseColor.rgb=mix(diffuseColor.rgb*(.82+.36*broad)*(1.-.35*foot),vec3(.20,.13,.094),dust*.62); roughnessFactor=clamp(mix(roughnessFactor+.14*(broad-.5),.95,dust),.05,1.); }` },
  // brushed champagne metal. uKind: 0 the body, brushed along the arm; 1 turned; 2 the ring, whose grooves are the strip uRings: how each one leans, its tone, how matt, how deep; 3 the slope round the dial, brushed out from the middle. Edges are worn smooth and a little brighter
  champagne: { pars: 'uniform float uKind; uniform sampler2D uRings;', glsl: `{ float r=length(vP.xy), wear=0.; vec2 d=vP.xy/max(r,.01); bool top=abs(vN0.z)>.5; float broad=n2(vP.xy*.23+vP.z*.31);
  if(uKind<.5){ gS=top?.55:.9; if(!top) gQ=.5; /* the ring's shadow runs down the flank at a flat angle, where one dot of a shadow picture is a long tooth */ bool side=!top&&(r<20.7||abs(vP.x)>11.85||abs(vN0.x)>.8); /* brushed round the body and down over the hoods */ brush(side?normalize(vec3(-vN0.y,vN0.x,1e-4)):normalize(cross(vN0,vec3(1.,0.,0.))+1e-4),side?vP.z*20.:vP.x*20.,.42,normal); wear=max(smoothstep(.55,.88,vP.z)*step(r,20.2),max(smoothstep(.34,.0,abs(abs(vP.x)-11.75))*smoothstep(20.4,20.9,r)*step(-3.4,vP.z),smoothstep(-3.1,-3.36,vP.z)*step(-3.45,vP.z)*step(20.7,r)*.7)); }
  else if(uKind<1.5){ gS=.5; brush(normalize(top?vec3(-d.y,d.x,1e-4):vec3(-vN0.y,vN0.x,1e-4)),top?r*22.:vP.z*22.,.42,normal); wear=smoothstep(19.34,19.56,r)*step(r,19.9); }
  else if(uKind<2.5){ gG=normalize(normalMatrix*vec3(-d.y,d.x,0.)); gW=.42; if(vN0.z>.5){ vec4 T=texture2D(uRings,vec2((r-20.8)/4.4,.5)); float m=T.r*2.-1., a=atan(vP.y,vP.x); gK=(T.g-.5)*1.4+(n2(vec2(r*9.,a*5.))-.5)*.5; normal=normalize(normal-normalMatrix*vec3(d*m*.55,0.)); diffuseColor.rgb*=mix(vec3(.40,.345,.29),vec3(1.10,1.075,1.03),T.g)*mix(.42,1.,T.a); roughnessFactor+=T.b*.3-.1; } wear=max(smoothstep(24.86,24.98,r),smoothstep(21.2,21.08,r))*.8; }
  else { brush(vec3(d+1e-4,0.),atan(d.y,d.x)*260.,.5,normal); gK*=.5; }
  float nick=wear*smoothstep(.30,.62,n2(vP.xy*2.3+vP.z*3.)); diffuseColor.rgb*=(.93+.12*broad)*(1.+.13*nick); roughnessFactor=clamp(roughnessFactor+.07*(broad-.5)-.13*nick,.08,1.); gK*=1.-.6*nick;
  if(uGlow>0.&&vSoft.z>.1&&vSoft.z<2.2&&length(vSoft.xy)<17.1) totalEmissiveRadiance+=uGlow*LUME*spill(vSoft.xy)*.55*(diffuseColor.rgb*.5+.01); }` },
  // clouds: the picture as for `ground`, but how light it is goes from deep honey to cream. The slopes are halved: these are soft
  clouds: { pars: 'uniform sampler2D uGround;', glsl: `{ gS=.35; if(vN0.z>.1){ vec4 G=texture2D(uGround,vP.xy/28.8+.5); vec2 s=(G.rg*2.-1.)*.8; float px=fwidth(vP.x)+fwidth(vP.y), fine=clamp(1.4-px*24.,0.,1.), l=G.b*2.; vec2 q=mat2(.84,.54,-.54,.84)*vP.xy*21., b=vec2(n2(q+n2(q*.31)*3.),n2(mat2(.31,.95,-.95,.31)*q+7.))-.5; s+=b*.14*fine; vec3 u=normalize(vec3(-s,1.)), honey=diffuseColor.rgb; normal=normalize(normalMatrix*u);
  l+=.09*b.x*fine+.10*(n2(vP.xy*.42+3.)-.5); diffuseColor.rgb=l<1.?mix(honey*vec3(.33,.27,.22),honey,smoothstep(0.,1.,l)*.6+l*.4):mix(honey,vec3(.66,.585,.455),min((l-1.)*1.05,1.)); roughnessFactor+=.10*(l-1.);
  if(uGlow>0.) totalEmissiveRadiance+=uGlow*LUME*spill(vP.xy)*(diffuseColor.rgb*.5+.008)*(.25+1.1*max(0.,dot(u,normalize(vec3(vP.xy*.06,.6))))); } }` },
  // sand coloured calf: vP is [across, along, up through it], as for `cloth`; uLoop: 1 on the loops, which lie as they were cut. Fine pebbles, pressed in along the seam, darker where hands and the edge iron have been; the cut edge is painted
  calf: { pars: 'uniform float uLoop;', glsl: `{ gS=.25; bool loop=uLoop>.5, side=!loop&&abs(vN0.x)>.75; vec2 g=loop?(abs(vN0.y)>.6?vP.xz:abs(vN0.x)>.6?vP.yz:vP.xy):side?vP.zy:vP.xy; float px=fwidth(g.x)+fwidth(g.y), w=clamp(1.5-px*3.2,0.,1.), broad=n2(g*vec2(.26,.11)+4.), mid=n2(g*vec2(1.1,.7)+9.), y=abs(vP.y), e=loop?1.9-abs(vP.z):mix(10.,8.7,smoothstep(0.,54.4,y))-abs(vP.x); vec3 pit=w>0.&&!side?cells(g*vec2(4.7,4.3)+1.6*mid):vec3(.8,0.,0.); vec3 A=normalize(normalMatrix*vec3(1.,0.,0.)), L=normalize(cross(normal,A))*(vP.z<0.?-1.:1.);
  float q=(e-${SEAM.toFixed(2)})/.34, press=side||loop?0.:exp(-q*q)*step(7.6,y); vec2 d=-pit.yz*vec2(4.7,4.3)*.0125*w; d.x+=sign(vP.x)*q*press*.55; normal=normalize(normal-(loop?normalMatrix*vec3(d.x,0.,d.y):A*d.x+L*d.y));
  float rub=smoothstep(1.7,.1,e)*.55+.25*smoothstep(.62,.95,mid); vec3 c=diffuseColor.rgb*mix(vec3(.80,.755,.70),vec3(1.09,1.07,1.04),broad)*mix(1.,mix(.70,1.08,pit.x),.75*w)*(1.-.42*press); c*=mix(vec3(1.),vec3(.74,.62,.50),rub);
  diffuseColor.rgb=mix(c,vec3(.115,.062,.032)*(.8+.4*mid),smoothstep(.62,.86,abs(loop?vN0.z:vN0.x))); roughnessFactor=clamp(roughnessFactor-.12*rub+.12*(1.-pit.x)*w,.05,1.); }` },
  // the luminous paint, as on the Night Post, but it is thick in the middle of its own mark and hand
  lume: { glsl: `gS=.8; { vec2 g=vP.xy; float a=n2(g*7.)*.6+n2(g*17.+3.)*.4, w=clamp(1.3-fwidth(g.x)*9.,0.,1.); normal=normalize(normal+normalMatrix*vec3(n2(g*8.)-.5,n2(g.yx*8.+5.)-.5,0.)*.22*w); diffuseColor.rgb*=.80+.16*n2(g*1.1+9.)+.22*(a-.5)*w;
  if(uGlow>0.){ bool mark=vP.z<.4; float wide=vP.z>.75?uMinute.z:mark?uMarks.z:uHour.z, q=clamp(abs(g.x)/wide,0.,1.), dome=sqrt(1.-.92*q*q); vec2 h=mark?vSoft.xy:g+3.; float coat=(.74+.40*n2(h*.9+4.))*(.90+.20*n2(h*.31+8.))*(1.+.34*(a-.5)*w);
  totalEmissiveRadiance+=uGlow*mix(LUME*.42,vec3(.46,.98,.79),dome*dome)*mix(.42,1.,dome)*coat*(mark?lit(vSoft.xy):held(vSoft.xy)); } }` },
  // half-gloss ceramic, off-white: few and small pores, a tone that drifts between grey and blue, a gloss that hands have not worn evenly. uKind 1: the bezel, whose twelve edges are rubbed a little brighter; -1: no pores
  glaze: { pars: SEA + 'uniform float uKind;', glsl: `{ gS=.45; vec2 g=abs(vN0.z)>.6?vP.xy:abs(vN0.y)>.6?vP.xz:vP.yz; float px=fwidth(g.x)+fwidth(g.y), w=clamp(1.3-px*7.,0.,1.), broad=n2(vP.xy*.23+vP.z*.31+3.), mid=n2(g*1.3+7.), r=length(vP.xy), wear=0.;
  normal=normalize(normal+normalMatrix*(vec3(n2(g*2.1),n2(g.yx*2.1+5.),.5)-.5)*.012+normalMatrix*(vec3(n2(g*13.),n2(g.yx*13.+5.),.5)-.5)*.018*w);
  vec2 q=mat2(.83,.56,-.56,.83)*g*2.3, i=floor(q), o=q-i-.5-(vec2(h2(i+3.),h2(i+8.))-.5)*.7; float size=mix(.03,.10,pow(h2(i+5.),4.)), pore=step(.87,h2(i))*step(-.5,uKind)*smoothstep(size+px*1.6,size*.4,length(o))*clamp(1.4-px*5.,0.,1.);
  if(uKind>.5){ float a=abs(fract(atan(vP.x,vP.y)/.5235988)-.5)*.5235988*r; wear=max(smoothstep(.22,.04,a)*step(18.3,r),max(smoothstep(.07,.0,abs(vP.z-1.12)),smoothstep(.05,.0,abs(vP.z-2.44)))*step(.02,vN0.z))*(.35+.65*smoothstep(.3,.7,mid)); }
  diffuseColor.rgb*=mix(vec3(.78,.85,.91),vec3(1.03,1.02,1.01),broad*.7+mid*.3)*(1.-.30*pore)*(1.+.24*wear); roughnessFactor=clamp(roughnessFactor+.12*(broad-.5)+.05*(mid-.5)-.08*wear+.3*pore,.05,1.);
  if(uGlow>0.&&vSoft.z>.1&&vSoft.z<2.2&&length(vSoft.xy)<17.1) totalEmissiveRadiance+=uGlow*LUME*spill(vSoft.xy)*.55*(diffuseColor.rgb*.6+.01); }` },
  // the crust of Europa: the picture as for `ground`, but its third number is salt: 0 clean ice, 1 deep in a crack. Where it lies low the ice is clear: there one looks through it, past white sheets of old fractures, into dark water, and what hangs deeper moves less
  ice: { pars: SEA + 'uniform sampler2D uGround;', glsl: `{ gS=.25; if(vN0.z>.1){ vec2 g=vP.xy/28.8+.5; vec4 G=texture2D(uGround,g); vec2 s=(G.rg*2.-1.)*1.6; float px=fwidth(vP.x)+fwidth(vP.y), w=clamp(1.4-px*12.,0.,1.), fine=clamp(1.4-px*26.,0.,1.), clear=smoothstep(.245,.165,G.a), salt=G.b;
  vec3 E=mat3(uSoftIn)*inverseTransformDirection(normalize(vViewPosition),viewMatrix); vec2 to=E.xy/max(E.z,.4)*.76/28.8; vec4 A=texture2D(uGround,g-to*.16), B=texture2D(uGround,g-to*.62+.006); float a=smoothstep(.30,.16,A.a), b=smoothstep(.30,.16,B.a), veil=clamp(A.b*a+.45*B.b*b,0.,1.), wall=1.-min(a,b*.6+.4);
  vec2 t=mat2(.84,.54,-.54,.84)*vP.xy, e=vec2(n2(t*7.),n2(t.yx*7.+7.))-.5, f=vec2(n2(t*23.+e*3.),n2(t.yx*23.+e*3.+7.))-.5; s=mix(s+e*.13*w+f*.15*fine,s*.25+e*.05,clear); vec3 u=normalize(vec3(-s,1.)); normal=normalize(normalMatrix*u);
  float deep=smoothstep(.62,.36,G.a); vec3 crust=diffuseColor.rgb*mix(vec3(1.06,1.03,1.),vec3(.66,.82,.92),deep)*(1.+.10*e.x*w+.08*f.x*fine)*(1.-.16*A.b); crust=mix(crust,vec3(.36,.215,.13),smoothstep(.16,.62,salt+.10*e.y*w)); crust=mix(crust,vec3(.070,.024,.012),smoothstep(.55,.95,salt));
  vec3 water=mix(mix(vec3(.006,.022,.034),vec3(.030,.082,.125),wall),vec3(.40,.52,.57),veil*.85); diffuseColor.rgb=mix(crust,water,clear); roughnessFactor=mix(roughnessFactor+.22*(salt-.3)+.10*e.x+.3*smoothstep(.35,.9,length(G.rg*2.-1.)),.17,clear);
  if(uGlow>0.){ float seam=smoothstep(.60,.98,salt)*(1.-clear); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.05,.08),seam*uGlow*.9); totalEmissiveRadiance+=uGlow*LUME*(spill(vP.xy)*(diffuseColor.rgb*.8+.008)*(.25+1.1*max(0.,dot(u,normalize(vec3(vP.xy*.06,.6)))))+(seam*.17+clear*(.006+.05*veil))*(.55+.45*lit(vP.xy))*(.7+.6*(e.x+.5))); } } }` },
  // polished steel round the blue paint
  frame: { pars: SEA, glsl: `{ gS=.5; normal=normalize(normal+normalMatrix*vec3(n2(vP.xy*2.3+vP.z)-.5,n2(vP.yx*2.3+5.)-.5,0.)*.035); if(uGlow>0.&&length(vSoft.xy)<17.9) totalEmissiveRadiance+=uGlow*LUME*spill(vSoft.xy)*(.3+.4*n2(vSoft.xy*1.7))*(diffuseColor.rgb*.55+.012); }` },
  // smooth rubber: vP is [across, along, up through it], as for `cloth`; uLoop: 1 on the loops. A fine line is moulded in along both edges, the two halves of the mould have left a seam on the side, and hands a little shine
  smooth: { pars: 'uniform float uLoop;', glsl: `{ gS=.25; bool loop=uLoop>.5, side=!loop&&abs(vN0.x)>.75; vec2 g=loop?(abs(vN0.y)>.6?vP.xz:abs(vN0.x)>.6?vP.yz:vP.xy):side?vP.zy:vP.xy; float px=fwidth(g.x)+fwidth(g.y), w=clamp(1.3-px*6.,0.,1.), broad=n2(g*vec2(.36,.15)+4.), mid=n2(g*vec2(1.3,.8)+9.), y=abs(vP.y), e=mix(10.,8.7,smoothstep(0.,54.4,y))-abs(vP.x);
  vec3 A=normalize(normalMatrix*vec3(1.,0.,0.)); normal=normalize(normal+normalMatrix*(vec3(n2(g*9.),n2(g.yx*9.+5.),.5)-.5)*.09*w); float d=(e-1.45)/.20, line=loop||side?0.:exp(-d*d)*smoothstep(vP.y>0.?38.:49.,vP.y>0.?36.:46.,y), rib=side?exp(-pow(vP.z/.07,2.)):0.; normal=normalize(normal-A*sign(vP.x)*d*line*.75);
  vec2 i=floor(g*1.3), o=(g*1.3-i-.5)-(vec2(h2(i+3.),h2(i+8.))-.5)*.7; float mote=step(.955,h2(i))*smoothstep(.05+px*1.3,.015,length(o))*clamp(1.4-px*4.,0.,1.);
  diffuseColor.rgb*=mix(vec3(.80,.82,.85),vec3(1.12,1.10,1.07),broad*.6+mid*.4)*(1.-.42*line)*(1.+.25*rib); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.29,.32),mote*.4); roughnessFactor=clamp(roughnessFactor+.16*(broad-.5)-.10*smoothstep(.55,.85,mid)+.15*line,.05,1.); }` },
  // woven cloth: vP is [across, along, up through it]. One yarn over, one under; and one orange warp yarn that floats over three
  cloth: { glsl: `{ gS=.2; vec3 A=normalize(normalMatrix*vec3(1.,0.,0.)), L=normalize(cross(normal,A))*(vP.z<0.?-1.:1.); bool side=abs(vN0.x)>.72; vec2 p=side?vec2(vP.z,vP.y):vP.xy, q=p/vec2(.58,.52), px=fwidth(q); float fine=clamp(1.35-max(px.x,px.y)*1.7,0.,1.);
  vec2 i=floor(q), f=q-i-.5; float mine=side?0.:step(abs(i.x+9.),.1), warp=mine>.5?step(.5,mod(i.y,4.)):mod(i.x+i.y,2.), c=warp>.5?f.x:f.y, l=warp>.5?f.y:f.x, r=sqrt(max(.02,1.-3.4*c*c)), arch=.62+.38*cos(l*3.1416); vec2 d=vec2(-3.4*c/r*arch,-1.19*sin(l*3.1416)*r)*.34; if(warp<.5) d=d.yx;
  float fibre=n2(vec2(c*17.+l*3.,l*2.+(i.x*7.+i.y*13.)))-.5, yarn=h2(vec2(warp>.5?i.x:i.y,warp*7.+3.)); d+=vec2(fibre*(warp>.5?.5:.15),fibre*(warp>.5?.15:.5)); if(side) normal=normalize(normal-L*d.y*fine*.6); else normal=normalize(normal-(A*d.x+L*d.y)*fine);
  vec3 grey=diffuseColor.rgb*(.80+.36*yarn+.20*warp), orange=vec3(.66,.155,.022)*(.85+.3*yarn); float line=side?0.:smoothstep(.29+fwidth(vP.x)*.5,.29-fwidth(vP.x)*.5,abs(vP.x+4.93));
  vec3 near=mix(grey,orange,mine*warp)*(.22+.86*r*arch)*(1.+.7*fibre), far=mix(diffuseColor.rgb*.80,orange*.52,line); diffuseColor.rgb=mix(far,near,fine)*(.92+.16*n2(p*.35)); float e=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); diffuseColor.rgb*=1.+.9*e*e*e; /* the nap catches light at the edge */ }` },
};
// where the paint is, in place of the lines of the Night Post in the shader
const paint = `uniform vec4 uMarks; uniform vec3 uHour; uniform vec3 uMinute;
float paint(vec2 p){ float k=floor(atan(p.x,p.y)/.5235988+.5), a=k*.5235988; k=mod(k+12.,12.); if(k<.5) p.x=abs(p.x)-uMarks.w; return strip(p,vec2(sin(a),cos(a)),uMarks.x,uMarks.y,uMarks.z); }
float hour(vec2 p){ return strip(p,uHands.xy,uHour.x,uHour.y,uHour.z); } float minute(vec2 p){ return strip(p,uHands.zw,uMinute.x,uMinute.y,uMinute.z); }
float hands(vec2 p){ return min(hour(p),minute(p)); }`, apart = 'hour(p)-minute(p)';

// ---------------------------------------------------------------- what all of them share: a body like the frame of a window in a hull
// how wide the body is at a height, and how far the hood over the strap reaches: [z, mm]
const BODY = [[-6.9, 17.6], [-6.75, 17.95], [-6.35, 18.6], [-5.8, 19.3], [-5, 20.0], [-4.2, 20.38], [-3.4, 20.5], [-2.3, 20.5], [-1.5, 20.44], [-0.7, 20.3], [0, 20.1], [0.45, 19.92], [0.8, 19.72], [0.9, 19.58]], LIP = -3.4;
const REACH = [[LIP, 23.1], [-3.3, 23.3], [-3.1, 23.42], [-2.8, 23.44], [-2.3, 23.32], [-1.7, 23.05], [-1.1, 22.65], [-0.6, 22.2], [-0.2, 21.75], [0.15, 21.2], [0.45, 20.55], [0.65, 19.9], [0.8, 19], [0.9, 14.5]]; // the last one lies inside the round body, or a slit stays open beside the ring
export const HOOD = { half: 11.9, bar: [19.9, -5.1], pocket: 18.1, room: 10.55 }; // half as wide; the spring bar [y, z]; here the body is cut flat for the strap; half the room between its cheeks
const read = (l, z) => { let i = 1; while (i < l.length - 1 && z > l[i][0]) i++; return mix(l[i - 1][1], l[i][1], clamp((z - l[i - 1][0]) / (l[i][0] - l[i - 1][0]))); };
const box = (w, h, q) => (x, y) => { const a = abs(x) - w + q, b = abs(y) - h + q; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - q; };
const oblong = (w, h, r) => flat(poly([[-w, -h], [w, -h], [w, h], [-w, h]], r, 5));
const RAYS = (() => { const steps = (a, b, n) => Array.from({ length: n }, (_, i) => mix(a, b, i / n)), q = [...steps(0, 0.36, 8), ...steps(0.36, 0.66, 44), ...steps(0.66, PI / 2, 24)], half = [...q, PI / 2, ...q.slice(1).reverse().map(a => PI - a)]; return [...half, ...half.map(a => a + PI)]; })(); // from twelve against the clock, close together at the corners of the hood
// the edge of a field along those rays, with the way it faces
const star = f => RAYS.map(a => { const u = -sin(a), v = cos(a); let lo = 12, hi = 28; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (f(u * m, v * m) < 0) lo = m; else hi = m; } const x = u * lo, y = v * lo, e = 1e-3, p = f(x + e, y) - f(x - e, y), q = f(x, y + e) - f(x, y - e), l = hypot(p, q); return [x, y, p / l, q / l]; });
// words as solid letters
function write(kit, home, s, size, X, Y, z, mat, deep = 0.03) { const w = [...s].map(c => kit.cast.wide(c) * size); let x = X - w.reduce((a, b) => a + b, 0) / 2; [...s].forEach((c, i) => { if (c !== ' ') kit.mesh(kit.cast(c, size, deep, min(0.02, deep * 0.35)), [mat, mat], home, [x + w[i] / 2, Y, z]); x += w[i]; }); }
// the case, the ring with the glass, the crown and the back. shell: the body; rim: the same, polished; accent: the ring on the crown; words: what stands on the back
// flank, reach: a slimmer body and a lower hood, where the bezel is to stand out over them; bezel: makes another one; tube, crown: how far out they stand
function* hull(kit, k, { shell, rim, accent, words, flank = 1, reach = REACH, bezel, tube = 1.05, crown = 1.3, satin = false }) {
  const { mesh, group, mat: m } = kit, body = group(`case-${k}`, 'case'), rings = [], round = BODY.map(([z, r]) => [z, r > 19.58 ? 19.58 + (r - 19.58) * flank : r]);
  // the outside is one skin, from the back up to the ring. Under the lip the body is cut flat for the strap
  for (const [z, r] of round) if (z <= LIP) { rings.push([star(both(0.3, disc(0, 0, r), (x, y) => abs(y) - HOOD.pocket)), z]); yield; }
  for (const z of [...new Set([...round, ...reach].map(q => q[0]))].filter(z => z >= LIP).sort((a, b) => a - b)) { rings.push([star(join(1.7, disc(0, 0, read(round, z)), box(HOOD.half, read(reach, z), 1.3))), z]); yield; }
  const hide = skin(rings); mesh(hide, shell, body); yield;
  // satin metal shows every pleat where a hood's corner wanders from ring to ring, so its normals come from the shape itself and not from the triangles; and the cheeks stay a hair behind the skin
  if (satin) {
    const p = hide.attributes.position, n = hide.attributes.normal, F = (x, y, z) => join(1.7, disc(0, 0, read(round, z)), box(HOOD.half, read(reach, z), 1.3))(x, y), d = (a, b, e) => (a - b) / e;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (z < LIP + 0.02 && (z < LIP - 0.02 || hypot(x, y) > 20.55 || abs(n.getZ(i)) > 0.5)) continue; const v = [d(F(x + 0.02, y, z), F(x - 0.02, y, z), 0.04), d(F(x, y + 0.02, z), F(x, y - 0.02, z), 0.04), d(F(x, y, z + 0.12), F(x, y, z - 0.12), 0.24)], l = hypot(...v); n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); if (!(i % 6000)) yield; }
  }
  mesh(turned([[19.58, 0.9], [18.35, 0.9], [18.35, 0.24], [17.14, 0.24], [17.14, -0.42], [15.6, -0.42], [15.6, -6.9], [17.6, -6.9]], 160), shell, body);
  // the cheeks hold the spring bars
  const tuck = satin ? 0.05 : 0;
  const cheek = flat(poly([[12.6, -6.2], [19.6, -6.5], [21.2, -5.9], [22.1, -4.6], [22.2, -3.2], [12.6, -3.2]], 0.7, 5)), turn = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0));
  for (const y of [1, -1]) for (const x of [HOOD.room, -HOOD.half + tuck]) mesh(slab([cheek.map(([a, b]) => [a * y, b])], 0, HOOD.half - HOOD.room - tuck, 0.22).applyMatrix4(turn).translate(x, 0, 0), [shell, shell], body);
  kit.tube(body, tube); yield;
  // the ring that holds the glass stands a hair above the body
  const top = group(`top-${k}`, 'top'); if (bezel) yield* bezel(top); else mesh(turned([[17.3, 0.32], [18.25, 0.32], [18.25, 1], [19.42, 1], [19.54, 1.09], [19.5, 1.3], [19.24, 1.68], [18.8, 2.07], [18.25, 2.42], [17.86, 2.6]], 200), shell, top); mesh(turned([[17.86, 2.6], [17.62, 2.68], [17.45, 2.66], [17.3, 2.55], [17.3, 0.32]], 200), rim, top);
  kit.glass(turned([[17.36, 2.46], [14, 2.68], [9, 2.86], [4, 2.94], [0, 2.96]], 160, 0.5), top); yield;
  // the crown: steel, 26 flutes, a groove with a coloured ring, and a W
  const flute = Array.from({ length: 208 }, (_, i) => { const a = i / 208 * TAU, r = 2.98 - 0.2 * pow(abs(sin(a * 13)), 2.2); return [r * cos(a), r * sin(a)]; });
  kit.knob(k, crown, [[turned([[0, 0], [2.3, 0], [2.3, 0.3], [0, 0.3]], 64), m.caseSide, 0], [slab([flute], 0, 1.35, 0.14), [m.caseTop, m.caseTop], 0.28], [turned([[2.62, 0], [2.62, 0.42]], 96), accent, 1.6], [turned([[0, 0], [2.86, 0], [2.98, 0.1], [2.98, 0.42], [2.84, 0.62], [2.5, 0.72], [2.3, 0.66], [0, 0.66]], 96), m.caseTop, 2], [kit.cast('W', 2.6, 0.12, 0.03), [m.caseTop, m.caseTop], 2.64]]); yield;
  // the back: steel, a neck in the bore, six screws, raised words
  const out = new THREE.Group(); out.rotation.y = PI; group(`back-${k}`, 'back').add(out);
  mesh(turned([[0, 6.62], [14.7, 6.62], [14.7, 6.05], [15.4, 6.05], [15.4, 6.96], [17.5, 6.96], [17.62, 7.08], [17.55, 7.35], [17.2, 7.66], [16.7, 7.84], [15.1, 7.86], [15.02, 7.78], [14.86, 7.78], [14.78, 7.88], [14.6, 7.94], [0, 7.94]], 200), m.caseSide, out); yield;
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU; kit.screw(out, [16.02 * sin(a), 16.02 * cos(a)], 7.76, 0.5 + i * 1.3, 0.62, m.caseTop); }
  for (const [s, size, y] of words) { yield; write(kit, out, s, size, 0, y, 7.92, m.caseTop, 0.1); }
  return body;
}

// how the two halves of a strap fall: from the spring bar, out under the lip, then as on a wrist
const DROP = FALL.calf.map(l => [HOOD.bar, [22.2, -5.62], [25, -8.5], [26.8, -13.8], ...l.slice(4)]);
// a flat strap, sewn round its bars. Its `own` is [across, along, up through it]: mat must be `loose`, so watch.js leaves that as it is. half: half as wide, at the bar and behind; thick: half as thick; layer: how long the end is that is folded back, 0 without
// tread: puts more on it, see `lugs`; seam: how far from the edge it is sewn lengthways; eye: what the rims of the holes are made of
function* strap(kit, k, mat, { half = [10, 8.7], thick = [0.98, 0.84], layer = 8.6, square = 0.15, tread, seam, eye = kit.mat.caseTop, keeper = kit.mat.keeper } = {}) {
  const { mesh, group, mat: m } = kit, V = 36, LA = 68;
  for (const [s, name] of [[1, 'strapA'], [-1, 'strapB']]) {
    const path = new THREE.CatmullRomCurve3(DROP[s > 0 ? 0 : 1].map(([y, z]) => new THREE.Vector3(0, y, z)), false, 'centripetal'), L = path.getLength(), long = s < 0, home = group(`${name}-${k}`, name), pos = [], own = [], ix = [];
    const span = d => mix(half[0], half[1], smooth(0, 0.8, d / LA)), tip = d => long ? sqrt(clamp(1 - clamp((d - L + 9) / 9) ** 2, 0.0004)) : 1, pad = d => mix(thick[0], thick[1], smooth(0, 0.4, d / LA)), frame = d => { const p = path.getPointAt(clamp(d / L)), q = path.getTangentAt(clamp(d / L)); return { y: p.y, z: p.z, ny: -q.z, nz: q.y }; };
    const sheet = (a, b, n, off, thin) => {
      const at = pos.length / 3; for (let i = 0; i <= n; i++) { const d = mix(a, b, i / n), f = frame(d), end = i === 0 || i === n ? 0.6 : 1; for (let j = 0; j < V; j++) { const t = j / V * TAU, X = sign(cos(t)) * pow(abs(cos(t)), square) * span(d) * tip(d), H = pad(d) * thin * end * sign(sin(t)) * pow(abs(sin(t)), 0.4) + off; pos.push(X, s * (f.y + f.ny * H), f.z + f.nz * H); own.push(X, s * d, H); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < V; j++) { const p = at + i * V + j, q = at + i * V + (j + 1) % V; ix.push(p, q, p + V, q, q + V, p + V); }
      for (const [row, d, last] of [[at, a, 0], [at + n * V, b, 1]]) { const e = pos.length / 3, f = frame(d); pos.push(0, s * (f.y + f.ny * off), f.z + f.nz * off); own.push(0, s * d, off); for (let j = 0; j < V; j++) { const p = row + j, q = row + (j + 1) % V; ix.push(e, ...(last ? [p, q] : [q, p])); } }
    };
    sheet(0.9, L, 130, 0, 1); if (layer) sheet(0.9, layer, 14, -1.62, 0.72); tread?.({ pos, own, ix, frame, pad, span, s, end: long ? 46 : 36 }); yield;
    { const at = pos.length / 3, n = 28, r = 1.32, w = half[0] * 0.995; for (let i = 0; i <= n; i++) for (const x of [-w, w]) { const t = i / n * TAU; pos.push(x, s * (HOOD.bar[0] + r * cos(t)), HOOD.bar[1] - 0.25 + r * sin(t)); own.push(x, (tread ? 0.4 : 1) * r * t, 1); } for (let i = 0; i < n; i++) ix.push(at + i * 2, at + i * 2 + 1, at + i * 2 + 2, at + i * 2 + 1, at + i * 2 + 3, at + i * 2 + 2); } // round the bar
    if (s > 0) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; // the other half is mirrored, so its triangles already face out
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('own', new THREE.Float32BufferAttribute(own, 3)); g.setIndex(ix); g.computeVertexNormals(); mesh(g, mat, home); yield;
    mesh(turned([[0, -11.2], [0.32, -11.2], [0.32, -10.4], [0.6, -10.4], [0.6, 10.4], [0.32, 10.4], [0.32, 11.2], [0, 11.2]], 24), m.steel, home, [0, s * HOOD.bar[0], HOOD.bar[1]]).rotation.y = PI / 2; // the spring bar, its pins in the cheeks
    // what lies on it: x across, y along, z out of it
    const o = new THREE.Object3D(), lay = (d, x, out) => { const f = frame(d), H = pad(d) + out; o.position.set(x, s * (f.y + f.ny * H), f.z + f.nz * H); o.rotation.set(s * Math.atan2(-f.ny, f.nz), 0, 0); o.updateMatrix(); }, on = (q, d, out, tilt = 0) => { lay(d, 0, out); q.position.copy(o.position); q.rotation.x = o.rotation.x + tilt; };
    if (layer) { const rows = [5.7, 6.9], n = 15, I = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.13, 0.72, 4, 8).rotateZ(PI / 2), m.thread, n * rows.length); rows.forEach((d, r) => { for (let i = 0; i < n; i++) { lay(d, (i - (n - 1) / 2) * 1.24, -0.03); I.setMatrixAt(r * n + i, o.matrix); } }); I.receiveShadow = true; I.frustumCulled = false; home.add(I); yield; }
    if (seam) { // up one side; the long half goes on round its tip
      const line = d => max(0, (span(d) - seam) * (long ? sqrt(max(0, 1 - clamp((d - L + 9) / (9 - seam)) ** 2)) : 1)), at = []; let x = line(8.1), d = 8.1, run = 0;
      while (d < (long ? L - seam - 0.02 : L - 5.5)) { const X = line(d + 0.02); run += hypot(0.02, X - x); if (run > 1.42) { run = 0; at.push([d, X, Math.atan2(0.02, X - x)]); } d += 0.02; x = X; }
      const I = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.125, 0.78, 4, 8).rotateZ(PI / 2), m.thread, at.length * 2); at.forEach(([d, x, a], i) => { for (const j of [0, 1]) { lay(d, j ? -x : x, -0.045); o.rotation.z = j ? PI - s * a - 0.1 : s * a - 0.1; o.updateMatrix(); I.setMatrixAt(i * 2 + j, o.matrix); } }); I.receiveShadow = true; I.frustumCulled = false; home.add(I); yield;
    }
    if (long) for (let i = 0; i < 6; i++) { const d = L - 13 - i * 5.2; on(mesh(turned([[0.6, -0.4], [0.6, 0.02], [0, 0.02]], 28), m.dark, home), d, 0.02); on(mesh(turned([[1.08, -0.1], [1.1, 0.02], [1.02, 0.13], [0.86, 0.17], [0.7, 0.12], [0.62, -0.02], [0.62, -0.3]], 36), eye, home), d, 0); } // holes with eyelets
    else yield* buckle(kit, home, on, L, keeper);
  }
}
// a pin buckle of steel, and two loops that hold the long end down
function* buckle({ mesh, mat: m }, home, on, L, keeper) {
  const loop = (w, h, t, q) => outline(cut(0.02, box(w, h, q), box(w - t, h - t, q * 0.6)), 14, 0.09);
  on(mesh(slab(loop(10.7, 4.5, 1.35, 1.7), -0.65, 0.65, 0.35), [m.satin, m.caseTop], home), L, -0.2); yield; on(mesh(new THREE.CapsuleGeometry(0.5, 7.6, 6, 16), m.caseTop, home), L - 0.4, 1.0);
  for (const d of [L - 9, L - 22]) { yield; on(mesh(slab(loop(9.5, 2.35, 0.5, 0.8), -2, 2, 0.18), [keeper, keeper], home), d, 0, PI / 2); }
}

// the sloping ring between the dial and the glass; the hour marks stand on it. up: lays a thing on the slope at angle a, r from the middle, x beside it, with its y uphill
const SLOPE = { r: 13.65, z: 0.34, k: 0.5563 }, climb = r => SLOPE.z + (r - SLOPE.r) * SLOPE.k, up = (q, a, r, x = 0) => { q.rotation.order = 'ZXY'; q.rotation.set(Math.atan(SLOPE.k), 0, -a); q.position.set(sin(a) * r + x * cos(a), cos(a) * r - x * sin(a), climb(r)); return q; };
const rampart = () => turned([[14.3, -0.4], [17.04, -0.4], [17.04, 2.06], [16.94, climb(16.94) - 0.02], [16.8, climb(16.8)], [13.72, climb(13.72)], [13.6, 0.27], [13.56, 0.16], [13.56, -0.06], [14.3, -0.06], [14.3, -0.4]], 220);
// a frame, and the luminous paint that lies in it a little deeper. open: more holes, with nothing in them
function filled({ mesh, mat: m }, home, frame, hole, z0, z1, mat, lume = m.lume, edge = 0.05, open = []) { mesh(slab([[...hole]], z0 + 0.04, z1 - 0.05, 0.02), [lume, lume], home).castShadow = false; mesh(slab([frame, ...[hole, ...open].map(l => Object.assign(l, { hole: true }))], z0, z1, edge), [mat, mat], home); }
// an hour or a minute hand of that kind, L long and w to each side
function* hand(kit, home, z, L, w, mat) { const edge = f => outline(f, L + 0.6, 0.07)[0]; yield; filled(kit, home, edge(join(0.35, bar(0, -2.5, 0, 2.6, 0.34), bar(0, 3.1 + w, 0, L - w, w))), edge(bar(0, 3.35 + w, 0, L - w, w - 0.27)), z, z + 0.2, mat); }

// the ground of a dial, high(x, y) mm up: a mesh of its own on a brass plate, and the two sleeves through which the hands come
function* land({ mesh, mat: m }, dial, soil, high) {
  const R = 68, A = 240, pos = [], nor = [], ix = []; for (let i = 0; i <= R; i++) for (let j = 0; j < A; j++) { const r = mix(1.15, 14.24, i / R), a = j / A * TAU, x = r * cos(a), y = r * sin(a); pos.push(x, y, high(x, y)); nor.push(0, 0, 1); }
  for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const a = i * A + j, b = i * A + (j + 1) % A; if ([a, b, a + A, b + A].every(q => hypot(pos[q * 3] - S[0], pos[q * 3 + 1] - S[1]) > 0.42)) ix.push(a, a + A, b, b, a + A, b + A); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); mesh(g, soil, dial); yield;
  const hole = (r, x, y) => Object.assign(ring(r, 48, x, y), { hole: true }); mesh(slab([ring(14.24, 200), hole(1.15, 0, 0), hole(0.42, ...S)], -0.42, -0.35, 0.02), [m.brass, m.brass], dial); mesh(turned([[14.24, -0.36], [14.24, -0.1]], 200), soil, dial);
  mesh(turned([[1.1, -0.4], [1.42, -0.4], [1.42, 0.06], [1.36, 0.11], [1.16, 0.11], [1.1, 0.06], [1.1, -0.4]], 64), m.steel, dial); mesh(turned([[0.4, -0.4], [0.62, -0.4], [0.62, -0.13], [0.58, -0.1], [0.44, -0.1], [0.4, -0.13], [0.4, -0.4]], 40), m.steel, dial, [...S, 0]); yield; // sleeves, where the hands come through
}

// ---------------------------------------------------------------- The Far Side
const LOW = -0.335, HIGH = 0.255, WIDE = 28.8; // the lowest and the highest ground, and how wide the picture is, as in bake/far-side.py
function* farSide(kit, k, { ground }) {
  const { mesh, group, metal, mat: m } = kit, matt = { metalness: 0 }, shell = metal(`${k}-shell`, 0x94908a, 0.62, 'ceramic', { more: matt }), rim = metal(`${k}-rim`, 0x88857e, 0.24, 'ceramic', { more: matt }), black = metal(`${k}-black`, 0x17181a, 0.36, 'polished', { more: { metalness: 0.4 } }), orange = metal(`${k}-orange`, 0xc2481a, 0.55, 'polished', { more: matt }), bone = metal(`${k}-bone`, 0xcbc2b2, 0.5, 'polished', { more: matt });
  yield* hull(kit, k, { shell, rim, accent: orange, words: [['The Far Side', 2.7, 1.5], ['Wrenfold London', 1.35, -2.4]] });
  // the dial: a brass plate, and on it the ground itself. Round the middle, under the name and at the edge it is levelled
  const dial = group(`plate-${k}`, 'dial'), soil = metal(`${k}-ground`, 0x4a4947, 0.66, 'ground', { more: { metalness: 0.35 }, uniforms: { uGround: { value: ground.map } } }), name = { y: 7.1, w: 4.1, h: 1.42 };
  const high = (x, y) => { const r = hypot(x, y); return mix(mix(min(ground.at(x, y), mix(0.02, HIGH, smooth(1.4, 2.2, r))), -0.1, smooth(13.45, 14, r)), -0.06, 1 - smooth(0, 0.7, max(abs(x) - name.w, abs(y - name.y) - name.h))); };
  yield* land(kit, dial, soil, high);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = S[0] + 3.3 * sin(a), y = S[1] + 3.3 * cos(a), r = i % 3 ? 0.07 : 0.12, z = high(x, y); mesh(turned([[r, z - 0.1], [r, z + 0.05], [r * 0.6, z + 0.08], [0, z + 0.085]], 16), bone, dial, [x, y, 0]); } // pins in the wall of the crater, one for every five seconds
  mesh(slab([oblong(name.w, name.h, 0.35)], -0.12, 0.12, 0.05), [black, black], dial, [0, name.y, 0]); for (const x of [-1, 1]) mesh(turned([[0.17, 0.1], [0.17, 0.14], [0.1, 0.18], [0, 0.19]], 20), m.steel, dial, [x * (name.w - 0.42), name.y, 0]);
  write(kit, dial, 'Wrenfold', 1.5, 0, name.y + 0.4, 0.115, m.print, 0.025); write(kit, dial, 'London', 0.8, 0, name.y - 0.76, 0.115, m.print, 0.025); yield;
  // the ring, its hour marks and its minutes
  mesh(rampart(), shell, dial); const marks = group(`marks-${k}`, 'dial');
  for (let i = 0; i < 60; i++) { const h = i % 5 === 0; up(mesh(slab([oblong(h ? 0.09 : 0.055, h ? 0.2 : 0.17, 0.03)], -0.02, 0.022, 0.006), [black, black], marks), i / 60 * TAU, 13.97).castShadow = false; } yield;
  for (let h = 0; h < 12; h++) for (const x of h ? [0] : [-0.78, 0.78]) { const w = h % 3 ? 0.58 : h ? 0.76 : 0.6, q = new THREE.Group(); marks.add(q); up(q, h / 12 * TAU, 15.38, x); filled(kit, q, oblong(w, 1.27, 0.24), oblong(w - 0.19, 1.08, 0.12), -0.08, 0.36, black); if (h % 4 === 3) yield; }
  for (const [n, z, L, w, hub] of [['hour', 0.42, 8.7, 0.86, 1], ['minute', 0.76, 13.15, 0.66, 0.84]]) { const o = group(`${n}-${k}`, n); yield* hand(kit, o, z, L, w, black); mesh(turned([[0, z - 0.02], [hub, z - 0.02], [hub, z + 0.24], [hub - 0.08, z + 0.32], [0, z + 0.32]], 48), black, o); if (n === 'minute') mesh(turned([[0.42, z + 0.3], [0.42, z + 0.4], [0.34, z + 0.46], [0, z + 0.46]], 32), m.steel, o); yield; }
  { const o = group(`second-${k}`, 'second'); mesh(blade([[-1.45, 0.2], [-0.5, 0.13], [0, 0.13], [3.05, 0.05]], -0.05, 0.05), bone, o); mesh(turned([[0, -0.07], [0.34, -0.07], [0.34, 0.1], [0.28, 0.14], [0, 0.14]], 32), bone, o); }
  const cloth = metal(`${k}-cloth`, 0x3a3b3c, 0.95, 'cloth', { more: matt }); cloth.userData.loose = true; yield* strap(kit, k, cloth);
}

// ---------------------------------------------------------------- The Red Mile
// its bezel: slanted cleats, as on the wheel of a rover. The skin follows the line EDGE from the glass out and down over the side; between two cleats it lies DEEP under that. Its `own` is [along the ring, out over it, how deep], so its material must be `loose`
const EDGE = [[18.2, 2.44], [19.0, 2.13], [19.72, 1.74], [20.22, 1.28], [20.48, 0.78], [20.55, 0.2]], CLEATS = 36, DEEP = 0.6, LEAN = 2.5;
const LOW_HOOD = [...REACH.slice(0, 8), [-0.35, 21.75], [-0.1, 21], [0.05, 20.2], [0.12, 19], [0.16, 14.5], [0.9, 14.5]]; // its hood ends under the cleats
function* cleats({ mesh }, home, shell, mat) {
  const T = 22, line = new THREE.CatmullRomCurve3(EDGE.map(([r, z]) => new THREE.Vector3(r, z, 0)), false, 'centripetal'), long = line.getLength(), wide = 20 * TAU / CLEATS;
  const rows = Array.from({ length: T + 1 }, (_, i) => { const t = i / T, p = line.getPointAt(t), q = line.getTangentAt(t); return { t, r: p.x, z: p.y, nr: -q.y, nz: q.x, most: DEEP * smooth(0.02, 0.24, t) }; }); // most: at its inner end a groove runs out, as a cutter leaves it
  const at = [[0, 0], [1.36, 0], [1.49, 0.12], [1.62, DEEP - 0.15], [1.78, DEEP - 0.04], [1.94, DEEP], [wide - 0.58, DEEP], [wide - 0.42, DEEP - 0.04], [wide - 0.26, DEEP - 0.15], [wide - 0.13, 0.12], [wide, 0]], round = [0, 1, 0, 1, 1, 0, 1, 1, 0, 1]; // across one: [mm along, how deep], and which of the strips between them are round edges
  const sub = (a, b) => a.map((v, i) => v - b[i]), one = v => { const l = hypot(...v) || 1; return v.map(x => x / l); }, plus = (a, b) => one(a.map((v, i) => v + b[i])), J = at.length - 1, pos = [], nor = [], own = [];
  const grid = rows.map(({ t, r, z, nr, nz, most }) => at.map(([x, y]) => { const u = x + LEAN * t, d = min(y, most), R = r - nr * d; return { p: [R * sin(u / 20), R * cos(u / 20), z - nz * d], o: [u, t * long, d] }; }));
  const F = rows.map((_, i) => at.slice(0, J).map((_, j) => { const [a, b, c] = sub(grid[i][j + 1].p, grid[i][j].p), [d, e, f] = sub(grid[min(T, i + 1)][j].p, grid[max(0, i - 1)][j].p); return one([b * f - c * e, c * d - a * f, a * e - b * d]); })); // the way each strip faces
  const light = (i, j, me) => { const l = (j + J - 1) % J, r = j % J, a = F[i][l], b = F[i][r]; return j === 0 || j === J || round[l] === round[r] && !round[l] ? F[i][me] : round[l] && round[r] ? plus(a, b) : round[l] ? b : a; }; // a round strip takes over the light of the flat one it meets
  const tri = (...v) => { for (const [q, n, o] of v) { pos.push(...q); nor.push(...n); own.push(...o); } }, foot = 19.92, down = [0, 0, -1];
  for (let i = 0; i < T; i++) for (let j = 0; j < J; j++) { const [a, b, c, d] = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([i, k]) => [grid[i][k].p, light(i, k, j), grid[i][k].o]); tri(a, b, c, a, c, d); }
  for (let j = 0; j < J; j++) { const [a, b, c, d] = [grid[T][j], grid[T][j + 1]].flatMap(({ p, o }) => { const l = hypot(p[0], p[1]) / foot; return [[p, down, o], [[p[0] / l, p[1] / l, 0.2], down, o]]; }); tri(a, c, d, a, d, b); } // its lower rim
  yield; const n = pos.length, P = new Float32Array(n * CLEATS), Q = new Float32Array(P.length), O = new Float32Array(P.length);
  for (let k = 0, w = 0; k < CLEATS; k++) { const c = cos(k / CLEATS * TAU), d = sin(k / CLEATS * TAU); for (let i = 0; i < n; i += 3, w += 3) { for (const [to, a] of [[P, pos], [Q, nor]]) { to[w] = a[i] * c + a[i + 1] * d; to[w + 1] = a[i + 1] * c - a[i] * d; to[w + 2] = a[i + 2]; } O[w] = own[i] + k * wide; O[w + 1] = own[i + 1]; O[w + 2] = own[i + 2]; } }
  const g = new THREE.BufferGeometry(); for (const [name, a] of [['position', P], ['normal', Q], ['own', O]]) g.setAttribute(name, new THREE.BufferAttribute(a, 3)); mesh(g, mat, home); yield;
  mesh(turned([[17.3, 0.32], [18.25, 0.32], [18.25, 1], [19.78, 1], [foot, 0.2]], 200), shell, home); mesh(turned([[18.2, 2.44], [17.86, 2.6]], 200), shell, home);
}
// the tread of its strap: slanted bars left and right, over the edge and down the side, a smooth lane between them for the pin and the holes
function lugs({ pos, own, ix, frame, pad, span, s, end }) {
  const { from, pitch, half: w, in: X0, lean, high } = TREAD, across = [[-w - 0.1, -0.12], [-w - 0.02, 0.5], [-w + 0.1, 0.86], [-w + 0.3, 1], [0, 1], [w - 0.3, 1], [w - 0.1, 0.86], [w + 0.02, 0.5], [w + 0.1, -0.12]], n = across.length;
  for (let d0 = from; d0 < end; d0 += pitch) for (const side of [1, -1]) {
    const W = span(d0 + 1.5), H = pad(d0), tall = high * (0.45 + 0.55 * smooth(0, 7, end - d0)), at = pos.length / 3; // the last ones are lower
    const path = [[X0, H, 0, 1, 0], [X0 + 0.1, H, 0, 1, 0.6], [X0 + 0.34, H, 0, 1, 1], ...[0.3, 0.55, 0.8].map(t => [mix(X0, W - 0.6, t), H, 0, 1, 1]), [W - 0.6, H, 0, 1, 1], [W - 0.18, H - 0.1, 0.5, 0.87, 0.9], [W - 0.04, H - 0.34, 0.87, 0.5, 0.8], [W, H - 0.7, 1, 0, 0.7], [W, -H + 0.7, 1, 0, 0.6], [W, -H + 0.45, 1, 0, 0]]; // [across, up, the way out there (two), how high]
    for (const [x, h, nx, nh, k] of path) for (const [e, f] of across) { const d = d0 + (x - X0) * lean + e, q = frame(d), up = tall * k * f, X = side * (x + nx * up), Z = h + nh * up; pos.push(X, s * (q.y + q.ny * Z), q.z + q.nz * Z); own.push(X, s * d, Z); }
    for (let i = 0; i < path.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = at + i * n + j, b = a + 1, c = a + n, d = c + 1; ix.push(...(side > 0 ? [a, b, c, b, d, c] : [a, c, b, b, c, d])); }
  }
}
// a field for the outline of a shape with straight sides: its corners against the clock
const sides = pts => { const e = pts.map((p, i) => { const q = pts[(i + 1) % pts.length], l = hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, (p[0] - q[0]) / l, p]; }); return (x, y) => max(...e.map(([a, b, p]) => (x - p[0]) * a + (y - p[1]) * b)); };
function* redMile(kit, k, { ground }) {
  const { mesh, group, metal } = kit, matt = { metalness: 0 }, fired = (n, color, rough, kind) => metal(`${k}-${n}`, color, rough, 'rust', { more: matt, uniforms: { uKind: { value: kind } } }), shell = fired('shell', 0x613b32, 0.68, 0), tyre = fired('tyre', 0x613b32, 0.7, 1), slope = fired('slope', 0x2b1e1d, 0.74, 2); tyre.userData.loose = true;
  const rim = metal(`${k}-rim`, 0x4a2c27, 0.24, 'ceramic', { more: matt }), pale = metal(`${k}-pale`, 0xb8a78e, 0.42, 'ceramic', { more: matt }), blue = metal(`${k}-blue`, 0x3f7fc4, 0.5, 'polished', { more: matt }), lume = metal(`${k}-lume`, 0xcdc6b2, 0.7, 'lume', { more: { ...matt, emissive: 0x2e3a2c } });
  yield* hull(kit, k, { shell, rim, accent: blue, words: [['The Red Mile', 2.7, 1.5], ['Wrenfold London', 1.35, -2.4]], flank: 0.5, reach: LOW_HOOD, tube: 0.65, crown: 0.95, bezel: top => cleats(kit, top, shell, tyre) });
  // the dial: sand on a brass plate. The name lies on it in solid letters
  const dial = group(`plate-${k}`, 'dial'), soil = metal(`${k}-sand`, 0x784539, 0.86, 'sand', { more: matt, uniforms: { uGround: { value: ground.map } } });
  const high = (x, y) => { const r = hypot(x, y); return mix(min(ground.at(x, y), mix(0.02, HIGH, smooth(1.4, 2.2, r))), -0.1, smooth(13.45, 14, r)); }; yield* land(kit, dial, soil, high);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, l = i % 3 ? 0.17 : 0.34, w = i % 3 ? 0.045 : 0.065, r = 3.62 - l, x = S[0] + r * sin(a), y = S[1] + r * cos(a), o = mesh(slab([oblong(w, l, 0.03)], -0.2, 0.05, 0.02), [pale, pale], dial, [x, y, high(x, y)]); o.rotation.z = -a; } // twelve stakes in the hollow, one for every five seconds
  { const z = max(...[-3, -1.5, 0, 1.5, 3].flatMap(x => [6.4, 7, 7.7].map(y => high(x, y)))) - 0.02; write(kit, dial, 'Wrenfold', 1.75, 0, 7.43, z, pale, 0.1); write(kit, dial, 'London', 0.95, 0, 6.1, z, pale, 0.08); } yield;
  // the slope, its hour marks, a little wider at the outside, and its minutes
  mesh(rampart(), slope, dial); const marks = group(`marks-${k}`, 'dial'), block = (w, h, r) => flat(poly([[-w * 0.8, -h], [w * 0.8, -h], [w, h], [-w, h]], r, 5));
  for (let i = 0; i < 60; i++) { const h = i % 5 === 0; up(mesh(slab([oblong(h ? 0.09 : 0.055, h ? 0.2 : 0.17, 0.03)], -0.02, 0.022, 0.006), [pale, pale], marks), i / 60 * TAU, 13.97).castShadow = false; } yield;
  for (let h = 0; h < 12; h++) for (const x of h ? [0] : [-0.8, 0.8]) { const w = h % 3 ? 0.62 : h ? 0.84 : 0.66, q = new THREE.Group(); marks.add(q); up(q, h / 12 * TAU, 15.38, x); filled(kit, q, block(w, 1.27, 0.12), block(w - 0.18, 1.08, 0.06), -0.08, 0.36, pale, lume); if (h % 4 === 3) yield; }
  // the hands: broad at the end, with a point
  for (const [n, z, L, hub, l] of [['hour', 0.42, 9.2, 1, [[-0.6, 3.05], [0.6, 3.05], [1.0, 7.5], [0, 9.0], [-1.0, 7.5]]], ['minute', 0.76, 13.3, 0.84, [[-0.44, 3.2], [0.44, 3.2], [0.68, 11.5], [0, 13.1], [-0.68, 11.5]]]]) {
    const o = group(`${n}-${k}`, n), f = sides(l), edge = f => outline(f, L + 0.5, 0.07)[0]; yield; filled(kit, o, edge(join(0.4, bar(0, -2.7, 0, 3.3, 0.36), f)), edge((x, y) => f(x, y) + 0.26), z, z + 0.2, pale, lume);
    mesh(turned([[0, z - 0.02], [hub, z - 0.02], [hub, z + 0.24], [hub - 0.08, z + 0.32], [0, z + 0.32]], 48), pale, o); if (n === 'minute') mesh(turned([[0.42, z + 0.3], [0.42, z + 0.4], [0.34, z + 0.46], [0, z + 0.46]], 32), kit.mat.steel, o); yield; }
  { const o = group(`second-${k}`, 'second'); mesh(blade([[-1.35, 0.17], [-0.5, 0.14], [0, 0.15], [3.1, 0.06]], -0.05, 0.06), blue, o); mesh(turned([[0, -0.07], [0.36, -0.07], [0.36, 0.1], [0.3, 0.14], [0, 0.14]], 32), blue, o); mesh(turned([[0, -0.05], [0.33, -0.05], [0.33, 0.06], [0.28, 0.1], [0, 0.1]], 28), blue, o, [0, -1.4, 0]); }
  const rubber = metal(`${k}-rubber`, 0x231a18, 0.66, 'rubber', { more: matt }); rubber.userData.loose = true; yield* strap(kit, k, rubber, { layer: 0, tread: lugs, eye: rubber, keeper: rubber });
}

// ---------------------------------------------------------------- The Ring Road
// its ring, in mm from the middle: where the metal is, the open gap between, and how high it lies: over the hood and the crown, and clear of both
const RING = { in: 21.05, gap: [23.42, 23.86], out: 25, low: 0.8, top: 1.36, bridges: 6 };
// the grooves of the ring as a strip of dots across it. No two are as wide, as deep or as matt as each other: thin and dark at the inside, broad and bright before the gap, quiet outside it with one fine dark line, as on Saturn
function grooves() {
  const N = 1024, A = 20.8, W = 4.4, high = new Float32Array(N), tone = new Float32Array(N), matt = new Float32Array(N), out = new Uint8Array(N * 4); let n = 0; const any = () => { const v = sin(++n * 91.7 + 3.1) * 43758.5453; return v - floor(v); };
  for (let r = A; r < A + W;) {
    const inner = 1 - smooth(21.7, 22.0, r), far = r > RING.gap[0], w = 0.022 + (inner > 0.5 ? 0.07 : far ? 0.12 : 0.17) * any() ** 2.2, t = inner > 0.5 ? 0.16 + 0.42 * any() : far ? 0.46 + 0.26 * any() : 0.42 + 0.58 * any() ** 0.7, h = (any() - 0.5) * (far ? 0.6 : 1), l = (any() - 0.5) * 0.7, m = any();
    for (let i = max(0, Math.ceil((r - A) / W * N)); i < min(N, (r + w - A) / W * N); i++) { const x = (i / N * W + A - r) / w * 2 - 1; high[i] = h * 0.03 + l * 0.012 * x - 0.012 * x ** 6; tone[i] = t + 0.05 * (any() - 0.5); matt[i] = m; } r += w;
  }
  for (let i = 0; i < N; i++) { const r = i / N * W + A, line = Math.exp(-(((r - 24.62) / 0.028) ** 2)); high[i] -= 0.05 * line; tone[i] *= 1 - 0.8 * line; }
  for (let i = 0; i < N; i++) { const a = max(0, i - 1), b = min(N - 1, i + 1); let all = 0; for (let k = -14; k <= 14; k++) all += high[clamp(i + k, 0, N - 1)] / 29; out.set([128 + 127 * clamp((high[b] - high[a]) / (2 * W / N) / 1.2, -1, 1), 255 * clamp(tone[i]), 255 * matt[i], 255 * clamp(1 - (all - high[i]) * 26)], i * 4); }
  const map = new THREE.DataTexture(out, N, 1); Object.assign(map, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8, needsUpdate: true }); return map;
}
// the bezel and the ring, one piece of metal: turned, then the slots cut through from below, which leaves the bridges
function* halo({ mesh }, home, lathe, disk) {
  const { in: a, gap: [b, c], out: d, low, top, bridges } = RING, e = 0.05, lip = (r0, r1) => turned([[r0 + 0.14, low], [r1 - 0.14, low], [r1, low + 0.14], [r1, top - e], [r1 - e, top], [r0 + e, top], [r0, top - e], [r0, low + 0.14], [r0 + 0.14, low]], 256);
  mesh(turned([[17.3, 0.32], [18.25, 0.32], [18.25, 1], [19.5, 1], [19.62, 1.1], [19.62, 1.34], [19.5, 1.47], [19.1, 1.8], [18.7, 2.12], [18.25, 2.42], [17.86, 2.6]], 200), lathe, home); yield;
  mesh(lip(a, b), disk, home); mesh(lip(c, d), disk, home); yield;
  const foot = (r0, r1, w) => { const pts = [], n = 10; for (const s of [1, -1]) for (let i = 0; i <= n; i++) { const t = s > 0 ? i / n : 1 - i / n, q = 2 * t - 1; pts.push([s * (w + 0.34 * abs(q) ** 5), mix(r0, r1, t)]); } return pts; }; // it runs wider into the metal at both ends, as a cutter leaves it
  for (let i = 0; i < bridges; i++) for (const [r0, r1, w] of [[19.5, a + 0.06, 0.3], [b - 0.06, c + 0.06, 0.24]]) mesh(slab([foot(r0, r1, w)], low + 0.17, top - 0.12, 0.05), [lathe, lathe], home).rotation.z = -(i + 0.5) / bridges * TAU;
}
function* ringRoad(kit, k, { ground }) {
  const { mesh, group, metal } = kit, uRings = { value: grooves() }, sheen = (n, color, rough, kind, card = 0.15) => metal(`${k}-${n}`, color, rough, 'champagne', { card: [card, 1.25, 0, 0], uniforms: { uRings, uKind: { value: kind } } }), PALE = 0xcac1b3, shell = sheen('shell', PALE, 0.29, 0), lathe = sheen('lathe', PALE, 0.27, 1), disk = sheen('disk', PALE, 0.3, 2), slope = sheen('slope', 0x33291f, 0.4, 3, 0.05);
  const bright = metal(`${k}-bright`, 0xc4b8a4, 0.07, 'polished', { card: [0.16, 1, 0.012, 0] }), gold = metal(`${k}-gold`, 0xb4925f, 0.12, 'polished', { card: [0.26, 1.3, 0.05, 5] }), umber = metal(`${k}-umber`, 0x2c2119, 0.42, 'polished', { more: { metalness: 0.5 } }), lume = metal(`${k}-lume`, 0xd8ccae, 0.7, 'lume', { more: { metalness: 0, emissive: 0x2e3324 } });
  const hide = loop => { const q = metal(`${k}-calf-${loop}`, 0xaca08a, 0.72, 'calf', { more: { metalness: 0 }, uniforms: { uLoop: { value: loop } } }); q.userData.loose = true; return q; };
  const own = { ...kit, mat: Object.assign(Object.create(kit.mat), { caseTop: bright, caseSide: lathe, satin: shell }) }; // here the crown, the back and the buckle are of the same metal as the body
  const body = yield* hull(own, k, { shell, rim: bright, accent: umber, words: [['The Ring Road', 2.5, 1.5], ['Wrenfold London', 1.35, -2.4]], flank: 0.4, reach: LOW_HOOD, tube: 3.05, crown: 3.35, satin: true, bezel: top => halo(own, top, lathe, disk) });
  mesh(turned([[2.32, 17.4], [2.32, 22.25], [2.2, 22.42], [2.0, 22.46], [1.3, 22.46]], 72), lathe, body, [0, 0, -4.1]).rotation.y = PI / 2; yield; // a long neck, so that the crown stands out from under the ring, where fingers get at it
  // the dial: clouds on a brass plate. In the frame with six sides they lie deeper
  const dial = group(`plate-${k}`, 'dial'), sky = metal(`${k}-clouds`, 0xa98a62, 0.6, 'clouds', { more: { metalness: 0 }, uniforms: { uGround: { value: ground.map } } });
  yield* land({ mesh, mat: { brass: kit.mat.brass, steel: bright } }, dial, sky, (x, y) => { const r = hypot(x, y); return mix(min(ground.at(x, y), mix(0.02, HIGH, smooth(1.4, 2.2, r))), -0.1, smooth(13.45, 14, r)); });
  const six = R => flat(poly(Array.from({ length: 6 }, (_, i) => [-R * sin(i / 6 * TAU), R * cos(i / 6 * TAU)]), 0.12, 4)), at = [...S, 0]; mesh(slab([six(4.12), Object.assign(six(3.66), { hole: true })], -0.32, 0.2, 0.17), [gold, gold], dial, at);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, l = i % 2 ? 0.13 : 0.26, o = mesh(slab([oblong(0.045, l, 0.03)], -0.33, -0.17, 0.02), [gold, gold], dial, [S[0] + (3.02 - l) * sin(a), S[1] + (3.02 - l) * cos(a), 0]); o.rotation.z = -a; }
  write(kit, dial, 'Wrenfold', 1.7, 0, 7.4, 0.04, umber, 0.09); write(kit, dial, 'London', 0.92, 0, 6.12, 0.04, umber, 0.07); yield;
  // the slope, slim hour marks and the minutes
  mesh(rampart(), slope, dial); const marks = group(`marks-${k}`, 'dial');
  for (let i = 0; i < 60; i++) { const h = i % 5 === 0; up(mesh(slab([oblong(h ? 0.075 : 0.045, h ? 0.2 : 0.17, 0.03)], -0.02, 0.03, 0.01), [gold, gold], marks), i / 60 * TAU, 13.97).castShadow = false; } yield;
  for (let h = 0; h < 12; h++) for (const x of h ? [0] : [-0.52, 0.52]) { const w = h % 3 ? 0.35 : h ? 0.48 : 0.36, q = new THREE.Group(); marks.add(q); up(q, h / 12 * TAU, 15.38, x); filled(kit, q, oblong(w, 1.27, 0.08), oblong(w - 0.13, 1.12, 0.05), -0.08, 0.4, gold, lume, 0.058); if (h % 4 === 3) yield; }
  // slim hands: a stem that opens into a long leaf with paint in it. The paint is as pale as the clouds, so the broad gold edge is what one reads
  for (const [n, z, L, hub, l] of [['hour', 0.42, 9.1, 0.86, [[-0.3, 2.6], [0.3, 2.6], [0.76, 6.5], [0, 9.1], [-0.76, 6.5]]], ['minute', 0.76, 13.3, 0.74, [[-0.24, 2.6], [0.24, 2.6], [0.6, 9.6], [0, 13.3], [-0.6, 9.6]]]]) {
    const o = group(`${n}-${k}`, n), f = sides(l), edge = f => outline(f, L + 0.5, 0.05)[0], slot = 0.27; yield; filled(kit, o, edge(join(0.5, bar(0, -2.6, 0, 3.2, 0.2), f)), edge((x, y) => max(f(x, y) + slot, 3.7 - y)), z, z + 0.22, gold, lume, 0.08);
    mesh(turned([[0, z - 0.02], [hub, z - 0.02], [hub, z + 0.22], [hub - 0.1, z + 0.32], [0, z + 0.32]], 48), gold, o); if (n === 'minute') mesh(turned([[0.4, z + 0.3], [0.4, z + 0.38], [0.32, z + 0.45], [0, z + 0.46]], 32), bright, o); yield; }
  { const o = group(`second-${k}`, 'second'); mesh(blade([[-1.15, 0.13], [-0.4, 0.1], [0, 0.12], [2.62, 0.045]], -0.05, 0.05), gold, o); mesh(turned([[0, -0.07], [0.32, -0.07], [0.32, 0.1], [0.26, 0.14], [0, 0.14]], 32), gold, o); }
  yield* strap(own, k, hide(0), { seam: SEAM, keeper: hide(1) });
}
// ---------------------------------------------------------------- The Thin Ice
// its bezel: twelve flat faces, one to an hour, each a slope and an upright side. Its edges are rounded by a tenth of a millimetre, so each of them holds a line of light
const twelve = a => poly(Array.from({ length: 12 }, (_, i) => { const q = (i + 0.5) / 12 * TAU, r = a / cos(PI / 12); return [r * cos(q), r * sin(q)]; }), 0.3, 5);
const FACET = [[19.2, 0.02], [20.36, 0.02], [20.39, 0.02], [20.46, 0.05], [20.5, 0.12], [20.5, 0.15], [20.5, 1.0], [20.5, 1.03], [20.475, 1.1], [20.42, 1.155], [20.39, 1.176], [18.62, 2.4], [18.59, 2.421], [18.52, 2.455], [18.44, 2.465], [18.41, 2.465], [17.36, 2.465]]; // how far out a face stands, and how high; near a rounded edge one more, so the flat stays flat
function* faces({ mesh }, home, shell, mat) {
  mesh(skin(FACET.map(([a, z]) => [twelve(a), z])), mat, home); yield;
  mesh(turned([[17.3, 0.32], [18.25, 0.32], [18.25, 1], [19.4, 1], [19.4, 0.02]], 200), shell, home); mesh(turned([[18.1, 2.44], [18.06, 2.5], [18.0, 2.555], [17.93, 2.59], [17.86, 2.6]], 200), shell, home);
}
function* thinIce(kit, k, { ground }) {
  const { mesh, group, metal } = kit, matt = { metalness: 0 }, fired = (n, color, rough, kind) => metal(`${k}-${n}`, color, rough, 'glaze', { more: matt, uniforms: { uKind: { value: kind } } }), shell = fired('shell', 0x8f989c, 0.31, 0), facet = fired('facet', 0x8f989c, 0.2, 1), slope = fired('slope', 0x1a2a35, 0.42, -1), rim = fired('rim', 0x7f8d97, 0.16, 0);
  const steel = metal(`${k}-steel`, 0xc4ccd2, 0.13, 'frame', { card: [0.3, 1.2, 0, 0] }), pale = metal(`${k}-pale`, 0xc3cccf, 0.45, 'frame', { more: matt }), navy = metal(`${k}-navy`, 0x122a3d, 0.34, 'frame', { more: matt }), blue = metal(`${k}-blue`, 0x2c5f88, 0.45, 'frame', { more: matt }), lume = metal(`${k}-lume`, 0x41799f, 0.62, 'blue lume', { more: { ...matt, emissive: 0x0c2036 } });
  yield* hull(kit, k, { shell, rim, accent: blue, words: [['The Thin Ice', 2.7, 1.5], ['Wrenfold London', 1.35, -2.4]], flank: 0.5, reach: LOW_HOOD, tube: 0.65, crown: 0.95, bezel: top => faces(kit, top, shell, facet) });
  // the dial: ice on a brass plate. The name is let into it
  const dial = group(`plate-${k}`, 'dial'), crust = metal(`${k}-ice`, 0x96a2aa, 0.43, 'ice', { more: matt, uniforms: { uGround: { value: ground.map } } });
  const high = (x, y) => { const r = hypot(x, y); return mix(min(ground.at(x, y), mix(0.02, HIGH, smooth(1.4, 2.2, r))), -0.1, smooth(13.45, 14, r)); }; yield* land({ mesh, mat: { brass: kit.mat.brass, steel } }, dial, crust, high);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, l = i % 3 ? 0.17 : 0.32, r = 3.55 - l, o = mesh(slab([oblong(i % 3 ? 0.05 : 0.07, l, 0.03)], -0.3, -0.17, 0.02), [steel, steel], dial, [S[0] + r * sin(a), S[1] + r * cos(a), 0]); o.rotation.z = -a; } // twelve bars frozen in, one for every five seconds
  write(kit, dial, 'Wrenfold', 1.75, 0, 7.43, 0.02, navy, 0.09); write(kit, dial, 'London', 0.95, 0, 6.1, 0.02, navy, 0.07); yield;
  // the slope is as dark as the water. On it the marks, their corners cut, and the minutes
  mesh(rampart(), slope, dial); const marks = group(`marks-${k}`, 'dial'), cut8 = (w, h, c) => flat(poly([[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]], 0.03, 2));
  for (let i = 0; i < 60; i++) { const h = i % 5 === 0; up(mesh(slab([oblong(h ? 0.085 : 0.05, h ? 0.2 : 0.17, 0.03)], -0.02, 0.026, 0.008), [pale, pale], marks), i / 60 * TAU, 13.97).castShadow = false; } yield;
  for (let h = 0; h < 12; h++) for (const x of h ? [0] : [-0.78, 0.78]) { const w = h % 3 ? 0.58 : h ? 0.78 : 0.61, q = new THREE.Group(); marks.add(q); up(q, h / 12 * TAU, 15.38, x); filled(kit, q, cut8(w, 1.27, 0.26), cut8(w - 0.17, 1.1, 0.19), -0.08, 0.36, steel, lume); if (h % 4 === 3) yield; }
  // the hands: one width from the hub to a cut tip. Behind the paint they are open, and the ice shows through
  for (const [n, z, L, w, hub] of [['hour', 0.42, 8.9, 0.8, 1.02], ['minute', 0.76, 13.2, 0.62, 0.86]]) {
    const o = group(`${n}-${k}`, n), f = sides([[-w * 0.72, 0], [w * 0.72, 0], [w, 3.6], [w, L - 0.9], [w * 0.3, L], [-w * 0.3, L], [-w, L - 0.9], [-w, 3.6]]), tail = sides([[-w * 0.42, -2.3], [w * 0.42, -2.3], [w * 0.72, 0], [-w * 0.72, 0]]), edge = f => outline(f, L + 0.6, 0.06)[0], b = n === 'hour' ? 0.2 : 0.17; yield;
    filled(kit, o, edge(join(0.2, tail, f)), edge((x, y) => max(f(x, y) + b, 4.5 - y)), z, z + 0.2, steel, lume, 0.06, [edge((x, y) => max(f(x, y) + b, hub + 0.45 - y, y - 4.12))]);
    mesh(turned([[0, z - 0.02], [hub, z - 0.02], [hub, z + 0.24], [hub - 0.08, z + 0.32], [0, z + 0.32]], 48), steel, o); if (n === 'minute') mesh(turned([[0.42, z + 0.3], [0.42, z + 0.4], [0.34, z + 0.46], [0, z + 0.46]], 32), blue, o); yield; }
  { const o = group(`second-${k}`, 'second'); mesh(blade([[-1.4, 0.2], [-0.5, 0.13], [0, 0.14], [3.05, 0.055]], -0.05, 0.06), pale, o); mesh(turned([[0, -0.07], [0.35, -0.07], [0.35, 0.1], [0.29, 0.14], [0, 0.14]], 32), pale, o); }
  const hide = loop => { const q = metal(`${k}-rubber-${loop}`, 0x4a5661, 0.56, 'smooth', { more: matt, uniforms: { uLoop: { value: loop } } }); q.userData.loose = true; return q; }, rubber = hide(0); yield* strap(kit, k, rubber, { layer: 0, eye: hide(1), keeper: hide(1) });
}
// the pictures of these dials are four grey pictures side by side. They go to the card as one, with four numbers to a dot
async function relief(src) {
  const img = new Image(), url = URL.createObjectURL(await take(src)); img.src = url; try { await img.decode(); } finally { URL.revokeObjectURL(url); } const n = img.height, c = Object.assign(document.createElement('canvas'), { width: n * 4, height: n }).getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0); const d = c.getImageData(0, 0, n * 4, n).data, out = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let q = 0; q < 4; q++) out[((n - 1 - j) * n + i) * 4 + q] = d[(j * n * 4 + q * n + i) * 4];
  const h = (i, j) => out[(clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)) * 4 + 3]; return { map: numbers(out, n), at: (x, y) => { const u = (x / WIDE + 0.5) * n - 0.5, v = (y / WIDE + 0.5) * n - 0.5, i = floor(u), j = floor(v), a = u - i, b = v - j; return mix(LOW, HIGH, mix(mix(h(i, j), h(i + 1, j), a), mix(h(i, j + 1), h(i + 1, j + 1), a), b) / 255); } };
}
const numbers = (data, n) => Object.assign(new THREE.DataTexture(data, n, n), { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8, needsUpdate: true });
const level = () => ({ map: numbers(new Uint8Array([128, 128, 128, 145]), 1), at: () => 0 }); // a missing picture costs the relief, not the page

// ---------------------------------------------------------------- the line, as watch.js wants it
// load: the pictures a watch needs, from the addresses that `file` gives; make: its parts, in short pieces of work
work['blue lume'] = { pars: SEA, glsl: work.lume.glsl.replace('vec3(.46,.98,.79)', 'vec3(.42,.76,1.)') };
const MADE = { 'thin-ice': { load: async file => ({ ground: await relief(file('thin-ice.webp')).catch(level) }), make: thinIce }, 'ring-road': { load: async file => ({ ground: await relief(file('ring-road.webp')).catch(level) }), make: ringRoad }, 'red-mile': { load: async file => ({ ground: await relief(file('red-mile.webp')).catch(level) }), make: redMile }, 'far-side': { load: async file => ({ ground: await relief(file('far-side.webp')).catch(level) }), make: farSide } };
export const LINE = {
  watches: [FAR, RED, RINGS, ICE],
  looks: { dial: { 'far-side': [0x4a4640, 0xc9c1b2], 'red-mile': [0x6e3a28, 0xd2b68c], 'ring-road': [0xa98a62, 0x2c2119], 'thin-ice': [0xa3b3bb, 0x122a3d] }, hands: { black: 0x17181a, sand: 0xb8a78e, champagne: 0xb4925f, 'ice blue': 0x4a96cf }, marks: { 'far-side': 1, 'red-mile': 1, 'ring-road': 1, 'thin-ice': 1 }, shape: { 'far-side': 1, 'red-mile': 1, 'ring-road': 1, 'thin-ice': 1 }, strap: { 'smooth rubber': [0x4a5661, 0x333e48], 'sand calf': [0xaca08a, 0xcfc2a8], cloth: [0x3a3b3c, 0x2a2b2c], rubber: [0x352722, 0x231a18] } },
  cases: { 'far-side': { back: 'far-side', plate: 'far-side', belt: 'far-side', strap: [1, 0, 0] }, 'red-mile': { back: 'red-mile', plate: 'red-mile', belt: 'red-mile', strap: [1, 0, 0] }, 'ring-road': { back: 'ring-road', plate: 'ring-road', belt: 'ring-road', strap: [1, 0, 0] }, 'thin-ice': { back: 'thin-ice', plate: 'thin-ice', belt: 'thin-ice', strap: [1, 0, 0] } }, // as CASES in cases.js; belt: the strap that belongs to it
  work, paint, apart, uniforms: { uMarks: { value: new THREE.Vector4() }, uHour: { value: new THREE.Vector3() }, uMinute: { value: new THREE.Vector3() } },
  files: i => [LINE.watches[i].id + '.webp'], load(kit, i) { return MADE[this.watches[i].id].load(kit.file); }, make(kit, i, pictures) { const { id } = this.watches[i]; return MADE[id].make(kit, id, pictures); },
};
