// The light and the skins. One room of soft lamps is asked by every material, so metal, horn and drink all stand in the same light.
import { LENGTH, GRIP, vOf } from '../knurl/shapes.js';
export const MOVE = `
uniform float uBig,uPress,uRoll,uCrimp,uTime,uBang; // uBig: how much larger the flat wall is than the can it becomes; uPress: how far the teeth of the grip are pressed out; uBang: when the wall breaks loose
// The sheet is made flat and rolled up here: uRoll 0 is the wall, 1 the can, whose middle is then 1 behind it
vec3 wrap(vec3 p){ if(uRoll<.001) return p; float a=p.x*uRoll, r=1./uRoll+p.z; return vec3(sin(a)*r,p.y,cos(a)*r-1./uRoll); }
vec3 wrapN(vec3 n,float x){ float a=x*uRoll,c=cos(a),s=sin(a); return vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x); }
float high(vec2 p){ float w=uTime-uBang, r=length(p); return w>0.?.055*sin(r*9.-w*52.)*exp(-w*8.-r*.5)*smoothstep(0.,.03,w):0.; } // the ring that runs through the metal
vec3 dent(vec2 p){ float h=high(p), e=.02; return vec3(high(p+vec2(e,0.))-h,high(p+vec2(0.,e))-h,h*e)/e; } // slope, height
float h1(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }`;
export const ROOM = `
uniform vec4 uShine; uniform vec3 uLamps; uniform vec3 uDrink; uniform float uRim;
float card(vec3 P,vec3 R,vec3 C,vec3 U,vec3 V,vec2 h,float soft){ vec3 N=cross(U,V); float d=dot(R,N); if(abs(d)<1e-3) return 0.; float t=dot(C-P,N)/d; if(t<=0.) return 0.; vec3 q=P+R*t-C; float s=.03+soft*t; vec2 e=abs(vec2(dot(q,U),dot(q,V))), k=1.-smoothstep(h-s,h+s,e); return k.x*k.y*min(1.,h.x/(h.x+s*.6))*min(1.,h.y/(h.y+s*.6)); }
// What comes from the direction R at the place P: a long lamp that travels (the shine), a cool one above, a thin one on each side
vec3 room(vec3 P,vec3 R,float rough){ float s=rough*rough*1.3; vec2 a=normalize(vec2(1.,.42)); vec3 U=vec3(a.x,-a.y,0.),V=vec3(a.y,a.x,0.);
  vec3 c=vec3(1.,.90,.80)*uShine.w*(card(P,R,vec3(uShine.xy,4.4),U,V,vec2(uShine.z,4.2),s)+.35*card(P,R,vec3(uShine.x+.95,uShine.y,4.4),U,V,vec2(uShine.z*.22,4.2),s));
  c+=vec3(.62,.74,.90)*uLamps.x*card(P,R,vec3(-.8,5.2,2.2),vec3(1.,0.,0.),vec3(0.,0.,1.),vec2(3.4,1.1),s);
  c+=vec3(.60,.72,.92)*uLamps.y*card(P,R,vec3(5.4,.6,1.2),vec3(0.,1.,0.),vec3(0.,0.,1.),vec2(3.,.55),s);
  c+=vec3(.84,.80,.72)*uLamps.z*card(P,R,vec3(-5.4,-.4,.9),vec3(0.,1.,0.),vec3(0.,0.,1.),vec2(2.6,.4),s);
  c+=vec3(.30,.33,.38)*uLamps.x*card(P,R,vec3(-3.2,2.4,4.2),normalize(vec3(1.,0.,.7)),vec3(0.,1.,0.),vec2(1.5,1.3),s+.10);
  if(uRim>0.) c+=vec3(.80,.95,.72)*uRim*(card(P,R,vec3(4.4,.6,-4.2),vec3(0.,1.,0.),vec3(.7071,0.,.7071),vec2(3.4,1.1),s)+.8*card(P,R,vec3(-4.6,.6,-4.2),vec3(0.,1.,0.),vec3(.7071,0.,-.7071),vec2(3.4,.9),s)); // two behind the can, for its edges
  return c+vec3(.030,.034,.042)*(uLamps.x+uLamps.y)*(.55+.45*R.y); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float puff(vec2 p){ float a=0.,k=.5; for(int i=0;i<4;i++){ a+=k*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; k*=.5; } return a; }
vec3 bumped(vec3 n,vec3 P,vec2 at,vec2 slope){ vec3 a=dFdx(P),b=dFdy(P); vec2 u=dFdx(at),v=dFdy(at); float d=u.x*v.y-u.y*v.x; if(abs(d)<1e-14) return n; vec3 X=(a*v.y-b*u.y)/d,Y=(b*u.x-a*v.x)/d; return normalize(n-slope.x*X-slope.y*Y); }`;

// the room behind the can, 12 back. The flat wall wears the same light, so nothing but the shape changes when it rolls up
const BACK = `uniform float uTime,uOpen; uniform vec2 uGlow; // uGlow: where the glow is, so that it stands behind the logo
vec3 back(vec3 p){ vec2 q=(p.xy-uGlow)*vec2(.16,.20); float r=length(q); vec3 c=vec3(.0105,.0110,.0118)*exp(-r*r*1.6)+vec3(.0032,.0034,.0037); return c*(.75+.5*puff(p.xy*.35+vec2(uTime*.04,0.)))*uOpen; }`;

// ---- metal: the sheet, the lid and the foot
export const METAL_V = `${MOVE}
varying vec3 vP,vW,vN; varying vec2 vCan; // vCan: the place on the label, 0 to 1 round the can and up it
#ifdef SHEET
attribute vec4 prof; attribute float bite;
#endif
void main(){ vec3 p,n; vCan=vec2(0.);
#ifdef SHEET
  vec2 at=vec2(position.x,position.y-.92)*uBig+vec2(0.,.03); vec3 hi=dent(at); p=vec3(at.x,(mix(position.y,prof.y,uCrimp)-.92)*uBig+.03,hi.z-((1.-prof.x)*uCrimp+bite*uPress)*uBig); float a=prof.w*uCrimp; n=normalize(vec3(-hi.xy,1.)); n=vec3(n.x,n.y*cos(a)+n.z*sin(a),n.z*cos(a)-n.y*sin(a)); vP=vec3(at,0.); vCan=vec2(position.x/6.283185+.5,prof.z);
#endif
#ifdef TIN
  vW=(modelMatrix*vec4(position,1.)).xyz; vN=mat3(modelMatrix)*normal; vP=vec3(atan(position.x,position.z),position.y,0.);
#else
  vW=(modelMatrix*vec4(wrap(p),1.)).xyz; vN=mat3(modelMatrix)*wrapN(n,p.x);
#endif
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const METAL_F = `${ROOM}${BACK}
uniform sampler2D uScar; // what the claws left round the logo: red and green the slope of the metal, blue shade below a half, torn bare metal above. make/scar.py
uniform float uSite; // 1: the can stands in the light of the site that takes over from this shot
uniform float uWall; // 1: the wall in the light of the room, 0: the can in its own
uniform sampler2D uRelief,uWater,uLogo,uLabel; uniform float uPress,uPrint; uniform vec3 uHue; float saw(float x){ return 1.-abs(fract(x)*2.-1.); } uniform vec4 uSkin,uBox; uniform vec3 uBase; uniform float uWet,uCoat,uClay; varying vec3 vP,vW,vN; varying vec2 vCan;
void main(){
  vec3 V=normalize(cameraPosition-vW), N=normalize(vN); if(dot(N,V)<0.) N=-N;
  vec2 u=vP.xy*uSkin.w; float px=1./1024.; vec4 r=texture2D(uRelief,u), far=texture2D(uRelief,u*.23+.37); vec2 g=vec2(texture2D(uRelief,u+vec2(px,0.)).r-texture2D(uRelief,u-vec2(px,0.)).r,texture2D(uRelief,u+vec2(0.,px)).r-texture2D(uRelief,u-vec2(0.,px)).r);
  float wet=0.; vec2 wg=vec2(0.);
#ifndef TIN
  if(uWet>0.){ vec4 q=texture2D(uWater,vCan); wet=q.b*uWet; wg=(q.rg*2.-1.)*wet; wet*=smoothstep(.05,.3,q.b); }
#endif
  float inked=0., lip=0., pit=0.; vec2 sc=vec2(0.); vec2 dg=vec2(puff(vP.xy*2.3+vec2(.02,0.)),puff(vP.xy*2.3+vec2(0.,.02)))-puff(vP.xy*2.3); float shell=uCoat, mark=0.;
#ifdef SHEET
  { vec2 l=(vP.xy-uBox.xy)/uBox.zw; if(all(lessThan(abs(l-.5),vec2(.47)))){ vec4 q=textureLod(uLogo,l,0.); mark=smoothstep(.03,.12,max(q.r,max(q.g,q.b))*q.a); shell=max(shell,mark); } vec2 k=(l-.5)/1.4+.5; if(all(lessThan(abs(k-.5),vec2(.5)))){ vec3 q=texture2D(uScar,k).rgb*2.-1.; lip=smoothstep(.25,.7,q.b)*(1.-mark); pit=max(0.,-q.b)*(1.-mark); sc=q.rg*1.6*(1.-mark); sc*=smoothstep(.01,.04,length(sc)); shell*=1.-lip; } } // the logo is whole on the bare metal, the black paint comes after
#endif
#ifdef TIN
  shell=0.; vec3 n=N;
#else
  /* the grip: the same metal, bare, every tooth a real one */ float px1=fwidth(vCan.y), band=smoothstep(${vOf(GRIP.low).toFixed(5)}-px1,${vOf(GRIP.low).toFixed(5)}+px1,vCan.y)*smoothstep(${vOf(GRIP.high).toFixed(5)}+px1,${vOf(GRIP.high).toFixed(5)}-px1,vCan.y)*uCoat; shell*=1.-band; wet*=1.-band; wg*=1.-band; if(band*uPress>.001){ vec3 T=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(T,V)<0.) T=-T; N=normalize(mix(N,T,band*min(1.,uPress*1.4))); }
  vec3 n=bumped(N,vW,vP.xy,(g*uSkin.z+dg*uSkin.y*1.2)*mix(1.,.12,shell)-wg*.9); { vec3 Rt=normalize(cross(vec3(0.,1.,0.),N)), Uq=cross(N,Rt); n=normalize(n-(Rt*sc.x+Uq*sc.y)); } // the dents are in the metal, so paint does not hide them, and they roll up with it
#endif
  float dirt=(r.g-.5)*2.+(far.g-.5)*1.4, rough=clamp(uSkin.x+dirt*.16+(1.-far.r)*.05,.12,.85);
  vec3 base=mix(uBase*(1.+dirt*.35),vec3(.07,.072,.075),lip);
  float nv=clamp(dot(n,V),0.,1.), F=pow(1.-nv,5.); vec3 R=reflect(-V,n), spec=(base+(1.-base)*F*(1.-rough*.7)), E=room(vW,n,1.);
  vec3 c=room(vW,R,rough)*spec*1.9+base*.035*E;
  // paint: black under a clear coat, and the picture printed on it
  if(shell>0.){ vec3 ink=vec3(0.); float on=0.; vec2 l=(vP.xy-uBox.xy)/uBox.zw; if(all(greaterThan(l,vec2(0.))) && all(lessThan(l,vec2(1.)))){ vec4 q=texture2D(uLogo,l-wg*.006); ink=q.rgb*q.a; vec2 rim=smoothstep(vec2(.5),vec2(.47),abs(l-.5)); ink*=rim.x*rim.y; on=smoothstep(.03,.12,max(ink.r,max(ink.g,ink.b))); }
    /* what is printed round the logo: ring, name, small print, the panel. It comes up as the light settles */ vec2 seen=vCan-wg*vec2(.0011,.0014); vec4 lab=texture2D(uLabel,seen); vec2 onCan=vec2((vCan.x-.5)*6.2831853,(vCan.y-${vOf(0).toFixed(5)})*${LENGTH.toFixed(5)}); float fine=fwidth(onCan.x)+1e-4, panel=smoothstep(-fine,fine,.86+.055*saw(onCan.y*5.)-abs(onCan.x))*smoothstep(-fine,fine,1.93-onCan.y); vec3 word=mix(uHue,vec3(.7,.685,.64),step(lab.r,lab.g)); float said=smoothstep(.3,.7,max(lab.r,lab.g))*uPrint; ink=mix(ink,word,said); on=max(on,said);
    float gloss=mix(.20+dirt*.04,.05,smoothstep(.05,.5,wet)); vec3 under=mix(vec3(.010,.011,.011)*(1.+dirt*.3)*(E*2.+.05)+room(vW,R,.42)*vec3(.020,.021,.022),ink*(.50+.62*dot(E,vec3(.6))),on); vec3 k=under+room(vW,R,gloss)*(.035+.965*F)*1.15; k+=uDrink*wet*.012*max(0.,-wg.y)+vec3(.74,.76,.72)*uPrint*(smoothstep(.45,.85,dot(wg,vec2(-.45,.89)))*.55+smoothstep(.5,.95,-wg.y)*.12); inked=on*shell; c=mix(c,k,shell); }
#ifndef TIN
  /* the bare teeth settle to the hard black and white they have in the line */ float grey=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(.98,.99,1.)*grey*mix(.45,1.35+.45*uSite,smoothstep(.02,.22,grey)),band*uPrint);
#endif
  { /* the site's lamps are neutral and harder: black goes black, what shines goes white. The can has that light before it lands, so nothing is left to switch */ float lum=dot(c,vec3(.3,.6,.1)); vec3 hard=vec3(1.,.985,.95)*lum*mix(.42,1.5,smoothstep(.015,.20,lum)); c=mix(mix(c,hard,uSite),c*mix(1.32,1.08,uSite)+vec3(.012,.010,.050),inked); }
#ifndef TIN
  { float rake = dot(normalize(vec3(-sc,1.)),vec3(-.34,.74,.58))-.58; c*=(1.-.8*pit)*(1.-.7*smoothstep(0.,.5,-rake)); c+=vec3(.93,.97,1.)*(max(0.,rake)*mix(.34,.55,uWall)*(1.-pit)*(1.-lip)+lip*(.006+mix(.10,.34,uWall)*smoothstep(.05,.40,rake)))*step(1e-5,dot(sc,sc)+lip); } // one lamp grazes the dents from above, or black paint would swallow them. The same line is in stage.js
#endif
#ifdef TIN
  c+=base*E*.35; c*=mix(1.,.04,(1.-smoothstep(-.35,.05,N.y))*step(vP.y,0.)); // no light reaches the hollow under the can
#endif
#ifdef SHEET
  if(uWall>0.){ float l=dot(c,vec3(.25,.6,.15)); vec3 at=cameraPosition+(vW-cameraPosition)*((-12.-cameraPosition.z)/(vW.z-cameraPosition.z)); c=mix(c,back(at)*(.25+1.5*l/(l+.022)),uWall*(1.-mark)); } // how bright the metal is stays as shade on the light of the room: dents and brushing are seen, the blue is not
#endif
  if(uClay>0.) c=vec3(.30)*(.15+.85*max(0.,dot(N,normalize(vec3(-.55,.75,.45)))));
  gl_FragColor=vec4(c,1.); }`;

// ---- drink in the air. Clear: what is behind it is seen bent and coloured by the way the light has through it
const WET = `uniform sampler2D uBehind; uniform vec2 uSize; vec3 drink(vec3 P,vec3 n,vec3 V,float th){ float nv=clamp(dot(n,V),0.,1.), full=min(th/max(nv,.35),.7), F=.025+.975*pow(1.-nv,5.), edge=smoothstep(.55,.10,nv)*smoothstep(.02,.10,th); vec2 s=gl_FragCoord.xy/uSize, off=-(viewMatrix*vec4(n,0.)).xy*vec2(uSize.y/uSize.x,1.)*(.03+.20*min(th,.4));
  vec3 seen=texture2D(uBehind,clamp(s+off,.002,.998)).rgb, soak=exp(-vec3(1.30,.20,5.2)*(full*7.+.05)), T=refract(-V,n,.75); float body=1.-exp(-full*3.4);
  vec3 through=mix(seen,room(P,T,.45)*1.5,body*.3)*soak, own=uDrink*(vec3(.30)*dot(room(P,n,1.),vec3(.5))+room(P,T,.30)*1.7+.010)*body*(.35+1.25*smoothstep(.03,.10,th)); return (through+own)*(1.-.62*edge)+room(P,reflect(-V,n),.05)*(F*4.5+.045); }`;
export const BIT_V = `${MOVE} attribute vec4 from,fly; attribute vec2 odd; uniform vec4 uFling; uniform float uFloor; uniform vec3 uAt; varying vec3 vW,vN; varying float vK; // uFling: speed, drag, weight, clock: seconds since the bang or the landing
void main(){ float w=uFling.w-odd.x*odd.x*.12; vec3 v, o=vec3(from.xy,.03);
#ifdef RING
  o=vec3(from.x*.9,uFloor+.03,from.y*.9-1.); v=vec3(from.x*(.8+1.3*odd.y),.5+1.5*fly.z*odd.y,from.y*(.8+1.3*odd.y))*uFling.x;
#else
  v=vec3(fly.xy*1.1+from.xy*vec2(1.5,.55),.5+fly.z*1.5)*uFling.x*(.25+1.1*odd.y*odd.y);
#endif
  float e=exp(-uFling.y*w); vec3 p=o+v*(1.-e)/uFling.y-vec3(0.,.5*uFling.z*w*w,0.), s=v*e-vec3(0.,uFling.z*w,0.); float q=length(s); vec3 d=s/max(q,1e-4), x=normalize(cross(d,vec3(.13,.31,.94))), y=cross(x,d); float own=from.w, R=fly.w*.6*(.25+1.7*own*own*own)*(w<=0.||p.y<uFloor?0.:1.);
  float a=own*40.+w*(6.+9.*own), sq=.85+.3*own, long_=1.3+min(3.2,q*(.12+.30*own)), tail=1.-.55*position.z*(.3+.7*own); vec3 l=vec3(position.x*sq,position.y/sq,position.z); l.xy+=.22*sin(position.z*2.6+a); // a rag of water, not a ball
  vec3 off=(x*l.x*tail+y*l.y*tail+d*l.z*long_)*R; vec3 n=normalize(x*position.x/sq+y*position.y*sq+d*(position.z/long_+.25*own)); vW=p+off; vN=n; vK=R*1.6; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const BIT_F = `${ROOM}${WET} varying vec3 vW,vN; varying float vK; void main(){ gl_FragColor=vec4(drink(vW,normalize(vN),normalize(cameraPosition-vW),max(vK,.08)),1.); }`;
// uPour: seconds since it broke out, 1 for a burst that falls, how far it is turned, how far it is shaken
export const POUR_V = `uniform vec4 uPour; uniform vec3 uAt; uniform float uTime; varying vec3 vW,vN; varying vec3 vK,vO;
#ifdef DROP
attribute vec4 from,fly;
#else
attribute vec2 more;
#endif
vec3 run(vec3 p,float s){ float w=max(0.,uPour.x), g=1.-exp(-5.*w), burst=uPour.y; float a=uPour.z-(1.-g)*1.1+(1.-burst)*.07*sin(uTime*.5+s*3.); p.xz*=mix(mix(.86,1.,g),mix(.45,1.05,g)+.55*w,burst); p.y*=mix(1.,.30+.50*g,burst); p.y-=burst*5.*max(0.,w-.10)*max(0.,w-.10)*(.7+.5*sin(s*9.)); p+=(1.-burst)*vec3(sin(uTime*.7+s*5.),.8*sin(uTime*.55+s*4.+1.),sin(uTime*.62+s*6.+2.))*.028; p.y+=uPour.w*(.5+.5*sin(s*11.)); float c=cos(a),q=sin(a); return vec3(c*p.x-q*p.z,p.y,q*p.x+c*p.z); }
void main(){
#ifdef DROP
  float s=fly.w; vec3 d=normalize(fly.xyz+vec3(0.,-.4,0.)), x=normalize(cross(d,vec3(.13,.31,.94))), y=cross(x,d), l=position; l.xy*=1.-.4*position.z; l.xy+=.25*sin(position.z*2.4+s*40.); vec3 o=(x*l.x*.7+y*l.y*.8+d*l.z*(1.5+1.9*s))*from.w*.72*smoothstep(.12,.5,uPour.x-s*.2)*(1.-uPour.y*smoothstep(.4,.7,uPour.x)); vec3 n=normalize(x*position.x+y*position.y+d*position.z*.6), p=run(from.xyz,s)+o; vK=vec3(from.w*1.5,1.,0.); vO=from.xyz+o;
#else
  float s=more.y, here=smoothstep(s-.02,s+.12,(1.-exp(-4.6*max(0.,uPour.x)))*1.16-.02)*(1.-uPour.y*smoothstep(.30,.66,uPour.x-.12*sin(position.x*7.+position.y*5.))), beat=sin(position.x*5.+position.y*7.-uTime*1.9)*sin(position.z*6.+s*30.-uTime*1.3);
  float c=cos(uPour.z),q=sin(uPour.z); vec3 n=vec3(c*normal.x-q*normal.z,normal.y,q*normal.x+c*normal.z), p=run(position-normal*more.x*.5*(1.-here),s)+n*.013*beat*smoothstep(.02,.12,more.x); vK=vec3(more.x,here,0.); vO=position;
#endif
  vW=uAt+p; vN=n; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
export const POUR_F = `${ROOM}${WET} uniform float uTime,uFloor; varying vec3 vW,vN,vK,vO; void main(){ if(vK.y<.03||vW.y<uFloor) discard; vec3 V=normalize(cameraPosition-vW),n=normalize(vN); if(dot(n,V)<0.) n=-n; vec3 q=vO*7.+vec3(0.,uTime*.5,0.), w=vec3(sin(q.y*1.7+1.9*sin(q.z*1.1+q.x*.7)),sin(q.x*1.5+q.z*1.3+1.7*sin(q.y*.9)),sin(q.z*1.9+1.6*sin(q.x*1.2-q.y))); q=vO.zxy*17.+w*1.6; w+=.7*vec3(sin(q.x+q.y*.6),sin(q.y*1.2-q.z*.5),sin(q.z+q.x*.4)); n=normalize(n+.13*w); gl_FragColor=vec4(drink(vW,n,V,max(vK.x,.08)),1.); }`; // ripples lie on the drink itself (vO), and thin drink stays green: neither may change while it flies

// ---- the stage: a dark room and a wet floor that shows the can
export const STAGE_F = `${ROOM}${BACK} uniform sampler2D uMirror; uniform float uFloor; uniform vec2 uSize; uniform vec4 uStand; varying vec3 vW; // uStand: how high the can is, seconds since it landed
void main(){ vec3 V=normalize(cameraPosition-vW), c; c=back(vW);
#ifdef FLOOR
  { vec2 a=vW.xz-vec2(0.,-1.); float r=length(a), w=puff(vW.xz*.9)*.7+.3*puff(vW.xz*4.), wet=smoothstep(.36,.56,w); vec2 g=(vec2(puff(vW.xz*2.5+vec2(.05,0.)),puff(vW.xz*2.5+vec2(0.,.05)))-puff(vW.xz*2.5))*mix(.45,.05,wet);
  float l=uStand.y, ring=l>0.?sin((r-1.-l*4.5)*16.)*exp(-pow((r-1.-l*4.5)*2.2,2.))*exp(-l*2.6):0.; g+=a/max(r,.01)*ring*.10; vec3 n=normalize(vec3(-g.x,1.,-g.y)), R=reflect(-V,n); float F=mix(.10,.42,wet)+.5*pow(1.-clamp(dot(n,V),0.,1.),4.);
  vec2 s=vec2(gl_FragCoord.x/uSize.x,1.-gl_FragCoord.y/uSize.y)+g*vec2(.22,.5); vec3 m=vec3(0.); float b=mix(.022,.009,wet)*(.7+r*.30); for(int i=-2;i<=2;i++) for(int j=-1;j<=1;j++) m+=min(texture2D(uMirror,clamp(s+vec2(float(j)*b*.5,float(i)*b),.003,.997)).rgb,vec3(4.)); m/=15.;
  float sh=mix(.10,1.,smoothstep(.75,2.3+uStand.x*2.,r))*mix(1.,1.,uStand.x); c=m*F+(vec3(.010,.012,.011)*(.6+.8*w)*(room(vW,vec3(0.,1.,0.),1.)*3.+.2))*sh*uOpen; c=mix(c*exp(-max(0.,r-4.)*.10),back(vec3(vW.x,uFloor,0.)),smoothstep(3.5,11.,r)); }
#endif
  gl_FragColor=vec4(c,1.); }`;
export const STAGE_V = `varying vec3 vW; void main(){ vec4 p=modelMatrix*vec4(position,1.); vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`;

// ---- the film: blur of the bright parts, a push outwards at the bang, colour, grain
export const FLAT_V = `varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export const COPY_F = `uniform sampler2D uA; uniform float uK; varying vec2 vU; void main(){ gl_FragColor=vec4(clamp(texture2D(uA,vU).rgb,0.,40.)*uK,1.); }`;
export const BLUR_F = `uniform sampler2D uA; uniform vec2 uStep; varying vec2 vU; void main(){ vec3 c=vec3(0.); float s=0.; for(int i=-6;i<=6;i++){ float w=exp(-float(i*i)/14.); c+=min(texture2D(uA,vU+uStep*float(i)).rgb,vec3(12.))*w; s+=w; } gl_FragColor=vec4(c/s,1.); }`;
export const FILM_F = `uniform sampler2D uA,uB,uC; uniform float uTime,uPush,uFade,uFlare; uniform vec2 uSize; uniform vec3 uDrink; varying vec2 vU; float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){ vec2 q=vU-.5; vec3 c=texture2D(uA,vU).rgb, b=texture2D(uB,vU).rgb, w=texture2D(uC,vU).rgb; if(uPush>.001){ vec3 s=vec3(0.); float j=hash(gl_FragCoord.xy); for(int i=0;i<14;i++) s+=texture2D(uB,.5+q*(1.-uPush*(float(i)+j)/14.)).rgb; w+=s/14.*uPush*2.2; }
  c=c*.94+b*(.075+.10*uFlare)+w*(.10+.30*uFlare); q.x*=uSize.x/uSize.y; c*=1.-.42*smoothstep(.25,1.05,length(q)); c*=1.12; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=clamp(c,0.,1.); c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); c+=(hash(gl_FragCoord.xy+fract(uTime*7.13)*431.)-.5)*.022; c=c*.972+vec3(.006,.006,.007); gl_FragColor=vec4(c*uFade,1.); }`;
