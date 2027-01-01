// The second film: the tail curls up, turns to gold, closes, stands on a polished stone and goes round.  A real mesh, lit in the shader; no pictures.
// tools/mesh.py makes what it needs: the centre line in 31 poses (data/line.bin) and every scale as normals, heights, colour numbers and walls (gold/).
//   jobs      what to load: { at: [from, to] in screens of scroll, level: 0 needed | 1 moves well | 2 exact, run: async () => {} }
//   ready(f)  true when this moment can be drawn properly; until then the page shows a still picture of it
//   draw(f)   f is film(t) from core.mjs with place, tilt and metal added; look = { from, to, front } the two stones and the circle in which the new one holds
import { METALS, smooth, linear, lens, curve } from './core.mjs';

const sub = (a, b) => a.map((x, i) => x - b[i]), add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], CAPS = 40;
/** The bracelet as the hand turns it: first round its upright axis, then tipped towards the reader. Three rows. */
export function attitude(turn, tilt, right) {
  const D = Math.PI / 180, a = turn * D, c = Math.cos(a), s = Math.sin(a), b = tilt * D, k = Math.cos(b), q = Math.sin(b), [x, y, z] = right, u = 1 - k;
  const T = [[k + x * x * u, x * y * u - z * q, x * z * u + y * q], [y * x * u + z * q, k + y * y * u, y * z * u - x * q], [z * x * u - y * q, z * y * u + x * q, k + z * z * u]], Z = [[c, -s, 0], [s, c, 0], [0, 0, 1]];
  return T.map(r => [0, 1, 2].map(j => r[0] * Z[0][j] + r[1] * Z[1][j] + r[2] * Z[2][j]));
}
const times = (R, p) => R.map(r => dot(r, p));

/** The cut stone: twelve-fold, a table, two rows of facets, a girdle, a pointed underside. Triangles with one normal each, and its planes. */
export function cutStone() {
  const N = 12, r = .158, z = .182, rows = [[r * .56, z + .058, 0], [r * .80, z + .036, .5], [r, z + .004, 0], [r, z - .008, 0], [r * .52, z - .070, .5]], tip = [0, 0, z - .125], mid = [0, 0, z - .02];
  const p = (j, k) => { const [q, h, o] = rows[j], a = (k + o) / N * 2 * Math.PI; return [q * Math.cos(a), q * Math.sin(a), h]; }, tris = [], planes = [];
  const face = (...v) => { let n = unit(cross(sub(v[1], v[0]), sub(v[2], v[0]))); if (dot(n, sub(v[0], mid)) < 0) n = n.map(x => -x); planes.push([...n, dot(n, v[0])]); for (let i = 1; i < v.length - 1; i++) tris.push([...v[0], ...n], [...v[i], ...n], [...v[i + 1], ...n]); };
  face(...Array.from({ length: N }, (_, k) => p(0, k)));
  for (let k = 0; k < N; k++) { face(p(0, k), p(1, k), p(0, k + 1)); face(p(0, k + 1), p(1, k), p(1, k + 1)); face(p(1, k), p(2, k + 1), p(1, k + 1)); face(p(1, k), p(2, k), p(2, k + 1)); face(p(2, k), p(3, k), p(3, k + 1), p(2, k + 1)); face(p(3, k), p(4, k), p(3, k + 1)); face(p(3, k + 1), p(4, k), p(4, k + 1)); face(p(4, k), tip, p(4, k + 1)); }
  return { tris, planes };
}

const STAND = `const float SR=1.12,SH=.34;`;                                                    // the stone it stands on: how wide, how high
const VS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
layout(location=0) in vec3 at; layout(location=1) in vec3 face;
uniform int part; uniform sampler2D line,A; uniform vec3 off; uniform mat4 M; uniform vec4 place; uniform ivec2 size; uniform mat3 spin,seat; uniform vec3 seatAt; uniform float gone,TOP,HT,grow,standAt; uniform vec2 rho; ${STAND}
out vec3 P,U,W,N,grain; out vec2 uv,scr; out vec4 more; flat out vec3 F; // more: radius, stretch, along, inner or smooth
void main(){vec3 p;F=vec3(0);
  if(part==0){int r=gl_VertexID/size.y,c=gl_VertexID%size.y;float th=6.2831853*float(c)/float(size.y-1);
    vec4 C=texelFetch(line,ivec2(r,0),0),T=texelFetch(line,ivec2(r,1),0),S=texelFetch(line,ivec2(r,2),0),K=texelFetch(line,ivec2(r,3),0);vec3 B=cross(T.xyz,S.xyz);float a=th+S.w;
    N=cos(a)*S.xyz+sin(a)*B;W=cos(a)*B-sin(a)*S.xyz;U=T.xyz;uv=vec2(C.w,th/6.2831853);
    float inner=smoothstep(1.948,2.513,abs(th>3.14159265?th-6.2831853:th))*gone,h=textureLod(A,uv,1.).a*HT,q=(T.w+h*(1.-.85*inner))*(1.-.10*inner);
    p=r==size.x-1?C.xyz+T.xyz*.012:C.xyz+N*q;more=vec4(q,1.-dot(K.xyz,N)*q,C.w,inner);grain=vec3(C.w*8.16,cos(th)*T.w,sin(th)*T.w);}
  else if(part==1){int r=gl_VertexID/size.y,c=gl_VertexID%size.y;float f=6.2831853*float(c)/float(size.y-1),t=TOP+(3.14159265-TOP)*float(max(r-4,0))/float(size.x-5);
    uv=vec2(f/6.2831853,(t-TOP)/(3.14159265-TOP));vec3 d=vec3(sin(t)*cos(f),sin(t)*sin(f),cos(t));float q=mix(rho.x,rho.y,textureLod(A,uv,0.).a);
    U=vec3(cos(t)*cos(f),cos(t)*sin(f),-sin(t));W=vec3(-sin(f),cos(f),0);N=d;p=d*q;more=vec4(q,1,0,0);
    if(r<4){more.w=1.;vec3 o=vec3(cos(f),sin(f),0);if(r==3)p*=.985;if(r==2)p*=.955;if(r==1)p=o*.171+vec3(0,0,.176);if(r==0)p=o*.02+vec3(0,0,.012);N=r>1?normalize(-o+vec3(0,0,.35)):normalize(vec3(0,0,.68)-o*.73);}
    grain=p*1.7;U=seat*U;W=seat*W;N=seat*N;p=seat*p*grow+seatAt;}
  else if(part==4){int r=gl_VertexID/size.y,c=gl_VertexID%size.y;float f=6.2831853*float(c)/float(size.y-1),k=float(r)/float(size.x-1);vec2 q,m; // the stand: a low drum with a soft upper edge
    if(k<.3){q=vec2(k/.3*(SR-.11),0);m=vec2(0,1);}else if(k<.6){float a=(k-.3)/.3*1.5707963;m=vec2(sin(a),cos(a));q=vec2(SR-.11,-.11)+.11*m;}else if(k<.8){q=vec2(SR,mix(-.11,.05-SH,(k-.6)/.2));m=vec2(1,0);}else{float a=(k-.8)/.2*1.5707963;m=vec2(cos(a),-sin(a));q=vec2(SR-.05,.05-SH)+.05*m;}
    vec3 o=vec3(cos(f),sin(f),0);p=o*q.x+vec3(0,0,standAt+q.y);N=o*m.x+vec3(0,0,m.y);W=vec3(-o.y,o.x,0);U=cross(W,N);grain=vec3(o.xy*q.x,q.y);uv=vec2(0);more=vec4(0,1,2,0);}
  else if(part==5){vec2 q=(vec2(gl_VertexID/2,gl_VertexID%2)*2.-1.)*2.6;p=vec3(q,standAt-SH);N=vec3(0,0,1);U=W=vec3(0);grain=p;uv=vec2(0);more=vec4(0,1,2,0);} // the floor under it, only as a shadow
  else{F=face;grain=at;p=seat*at*grow+seatAt;N=seat*face;U=W=vec3(0);uv=vec2(0);more=vec4(0);}
  P=spin*p+off;U=spin*U;W=spin*W;N=spin*N;vec4 c=M*vec4(P,1.);vec2 s=c.xy/c.w*place.xy+place.zw;gl_Position=vec4(s*c.w,c.z,c.w);scr=s*.5+.5;}`;
/** The studio's lamps and the way light runs through a cut stone: the other pieces (pieces.js) use the same. */
export const LAMPS = `// ---- the lamps of the studio, as anything polished sees them: rectangles, softened by how rough the metal is.  r key, g rim, b fill, strip and sky
vec3 lamps(vec3 p,vec3 r,float a,int n){vec3 c=vec3(0,0,mix(.015,.30,clamp((r.z+.4)/1.4,0.,1.)));
  for(int i=0;i<n;i++){float d=-dot(r,Ln[i]);if(d<.02)continue;vec3 v=p-Lc[i];float t=dot(v,Ln[i])/d;if(t<0.)continue;vec3 h=v+r*t;vec2 q=abs(vec2(dot(h,Lx[i]),dot(h,Ly[i])))-Lh[i];
    float w=max(t*a,1e-3),out_=length(max(q,0.)),e=(out_+min(max(q.x,q.y),0.))/w,ar=4.*Lh[i].x*Lh[i].y;c+=Lw[i]*(.5-.5*e/sqrt(1.+e*e))*ar/(ar+.8*out_*out_)*ar/(ar+2.*w*w);}
  return c;}
const vec3 WT=vec3(1.,.35,.8);
`, GEM = `// ---- the stone: the ray goes in, runs from facet to facet, and out again
float glass(float c,float n){float s=sqrt(max(0.,1.-(1.-c*c)*n*n));if((1.-c*c)*n*n>=1.)return 1.;float a=(n*c-s)/(n*c+s),b=(c-n*s)/(c+n*s);return .5*(a*a+b*b);}
vec3 gem(vec3 p,vec3 v,vec3 n,mat3 X){ // light through, light off the face, length of the way
  const float I=1.72;float f=glass(max(dot(-v,n),0.),1./I);vec3 r=reflect(v,n),d=refract(v,n,1./I);float skin=f*dot(lamps(X*p+seatAt,X*r,.02,9),vec3(1.,.4,.8)),e=0.,w=1.-f,way=0.;p-=n*1e-4;
  for(int b=0;b<7;b++){float t=1e3;vec3 m=n;for(int i=0;i<97;i++){float k=dot(F_[i].xyz,d);if(k>1e-4){float q=(F_[i].w-dot(F_[i].xyz,p))/k;if(q<t){t=max(q,0.);m=F_[i].xyz;}}}
    p+=d*t;way+=t;float k=glass(dot(d,m),I);
    if(k<1.){vec3 u=refract(d,-m,I);float g;if(m.z<.05){vec3 c=normalize(vec3(-normalize(p.xy+1e-5)*.68,.73));g=.62*dot(lamps(X*p+seatAt,X*reflect(u,c),.10,9),WT)+.05;}else g=dot(lamps(X*p+seatAt,X*u,.02,9),WT)*smoothstep(.10,.45,u.z);e+=w*(1.-k)*min(g,9.);w*=k;}
    d=reflect(d,m);p-=m*1e-5;if(w<.03)break;}
  return vec3(e,skin,way);}
`;
const FS = (G, drum) => `#version 300 es
${drum ? '#define DRUM' : ''}
precision highp float; precision highp int; precision highp sampler2D;
uniform int part,dbg; uniform sampler2D A,B,C,D; uniform vec3 eye,Lc[9],Lx[9],Ly[9],Ln[9],Lw[9],metal,metalWas; uniform vec4 pour; uniform vec2 Lh[9]; uniform vec4 cap[${CAPS + 1}],ball,F_[97]; uniform float capS[${CAPS + 1}]; uniform mat3 spin,seat; uniform vec3 seatAt;
uniform vec3 rampA[6],rampB[6],rimA,rimB,gemA[3],gemB[3]; uniform vec4 place,front; uniform float fine,stand,standAt,gold; ${STAND} uniform vec4 tw;
in vec3 P,U,W,N,grain; in vec2 uv,scr; in vec4 more; flat in vec3 F; out vec4 o;
${G}
${LAMPS}// ---- what the bracelet hides from itself: it is a chain of 40 round links and a ball.  How much of the ray is stopped, where, and which way the thing it meets faces
float stopped(vec3 p,vec3 r,float s,float a,out vec3 q,out vec3 m){float best=0.;q=p;m=-r;
  for(int i=0;i<${CAPS};i++){vec4 A_=cap[i],B_=cap[i+1];if(abs(s-.5*(capS[i]+capS[i+1]))*8.16<2.6*more.x+.6*(capS[i+1]-capS[i])*8.16)continue;
    vec3 d=B_.xyz-A_.xyz,w=p-A_.xyz;float b=dot(r,d),c=dot(d,d),dd=dot(r,w),e=dot(d,w),k=clamp((e-b*dd)/max(c-b*b,1e-6),0.,1.),t=k*b-dd;if(t<=0.)continue;
    vec3 x=p+r*t,y=A_.xyz+d*k;float R=mix(A_.w,B_.w,k),l=length(x-y),f=.012+t*a,v=1.-smoothstep(R-f,R+f,l);if(v>best){best=v;q=x-r*sqrt(max(R*R-l*l,0.));m=normalize(q-y+1e-5);}}
  if(part!=1&&s>.05){vec3 w=ball.xyz-p;float t=dot(w,r);if(t>0.){float l=length(w-r*t),f=.012+t*a,v=1.-smoothstep(ball.w-f,ball.w+f,l);if(v>best){best=v;q=p+r*(t-sqrt(max(ball.w*ball.w-l*l,0.)));m=normalize(q-ball.xyz);}}}
  return best;}
// ---- the stand comes up from under the picture as solid stone, it never fades: dark green serpentine, clouds and a few thin pale veins, polished; the gold stands in it as in still water
vec3 serpentine(vec3 g){vec3 x=g+vec3(3.1,1.7,.4),y=x+.26*vec3(vn(x*1.9),vn(x*1.9+9.2),vn(x*2.3+4.))+.07*vec3(vn(x*7.+2.),vn(x*7.+7.),vn(x*7.+13.));float cl=.5*vn(y*vec3(2.2,3.6,3.))+.3*vn(y*8.)+.2*vn(y*21.);
  float a=dot(y,vec3(1.25,-.80,.5))+.31,b=dot(y,vec3(.62,2.1,-1.1))+.3,ea=fwidth(a)+.0006,eb=fwidth(b)+.0006,wa=mix(.002,.034,pow(vn(x*3.1+20.),3.)),wb=mix(.001,.016,pow(vn(x*4.3+31.),3.));
  float v=(1.-smoothstep(0.,wa+ea,abs(fract(a)-.5)))*wa/(wa+.4*ea)*smoothstep(.25,.6,vn(x*1.7+40.))+.6*(1.-smoothstep(0.,wb+eb,abs(fract(b)-.5)))*wb/(wb+.4*eb)*smoothstep(.35,.7,vn(x*2.3+50.));
  return mix(mix(vec3(.0045,.020,.0135),vec3(.013,.064,.041),smoothstep(.36,.68,cl)),vec3(.105,.185,.125),min(v,1.)*.7)*(.8+.4*vn(g*85.));}
float under(vec3 p,vec3 n){float ao=0.;for(int i=0;i<${CAPS};i++){vec3 A_=cap[i].xyz,d=cap[i+1].xyz-A_,w=p-A_;vec3 y=A_+d*clamp(dot(d,w)/max(dot(d,d),1e-6),0.,1.)-p;float l2=dot(y,y),R=cap[i].w;ao=max(ao,max(dot(n,y),0.)*R/l2);}
  vec3 y=ball.xyz-p;float l2=dot(y,y);ao=1.-min(.9*ao+.9*max(dot(n,y),0.)*ball.w*ball.w/(l2*sqrt(l2)),.94);return ao;}
float schlick(float c,float f){return f+(1.-f)*pow(1.-clamp(c,0.,1.),5.);}
// another metal: a circle too, from the stone down the tail, each scale a little early or late, with a flash on its edge
vec3 tint;float poured(float id){float k=1.-smoothstep(pour.z-.10,pour.z,length((scr-pour.xy)*vec2(pour.w,1.))+(pour.z>8.9?0.:.20*(id-.5)));tint=mix(metalWas,metal,k);return metal==metalWas?0.:k*(1.-k)*4.;}
${GEM}void main(){
  vec3 V=normalize(P-eye);float cov=1.;if(part==5)cov*=stand;
#ifdef DRUM
  if(part==5){float d=length(P.xy)-SR,n=1.-smoothstep(-.12,.40,d),w=1.-smoothstep(-.35,1.05,length(P.xy+normalize(Lc[0].xy)*.32)-SR);o=vec4(.035,.012,.016,1.)*(1.-(1.-.70*n*n)*(1.-.46*w*w))*cov;return;}
#endif
  if(cov<.004)discard;
  float k=1.-smoothstep(front.z-.16,front.z,length((scr-front.xy)*vec2(front.w,1.)));vec3 c;
#ifdef DRUM
  {poured(.5);vec3 n=normalize(N),R=reflect(V,n),q,mm,a1,a2;float E=.10+.10*n.z,up=smoothstep(.2,.7,n.z),ao=mix(1.,under(P,n),up);
    for(int i=0;i<5;i++){vec3 v=Lc[i]-P;float d2=dot(v,v);v/=sqrt(d2);float a=max(dot(n,v),0.)*max(-dot(v,Ln[i]),0.);if(a<=0.)continue;if(i<2&&up>0.)a*=1.-up*stopped(P,v,2.,.13,a1,a2);E+=dot(Lw[i],WT)*4.*Lh[i].x*Lh[i].y*a/d2/3.14159;}
    float st=up>0.?stopped(P+n*.003,R,2.,.035,q,mm):0.,fr=schlick(-dot(n,V),.05),sky=min(dot(lamps(P,R,.07,5),WT),14.);
    vec3 au=vec3(0);if(st>0.)au=tint*(.16+.75*smoothstep(-1.,.5,q.z))*(.55+.9*vn(q*13.))*smoothstep(0.,.6,-dot(mm,R));
    c=serpentine(grain)*E*ao*.8+mix(min(sky*fr,.42)*vec3(1.,.90,.72)+fr*vec3(.13,.055,.06),au*fr*2.1,st)*mix(1.,ao,.7);c*=1.-.55*smoothstep(.12-SH,-SH,P.z-standAt);}
#else
  if(part==2){vec3 lp=grain,lv=transpose(seat)*(transpose(spin)*V),dx=dFdx(grain),dy=dFdy(grain);mat3 X=spin*seat;vec3 g=vec3(0);int n=fine>.5?4:2;for(int i=0;i<n;i++){vec2 j=n==4?vec2(i==0?-.125:i==1?.375:i==2?.125:-.375,i==0?-.375:i==1?-.125:i==2?.375:.125):vec2(i==0?.25:-.25);vec3 h=gem(lp+dx*j.x+dy*j.y,lv,F,X);g+=vec3(min(h.x,2.6),min(h.y,3.),h.z);}g/=float(n);
    float lit=.02+.46*g.x*g.x/(g.x+.50);vec3 heart=mix(gemA[1],gemB[1],k);heart/=max(heart.r,max(heart.g,heart.b));c=mix(stone(gemA,lit),stone(gemB,lit),k)*mix(vec3(1.05),.25+.45*heart,smoothstep(.1,.9,g.z))+mix(vec3(1.,.90,.74),heart,.30)*.34*g.y*g.y/(g.y+.8);if(dbg==1)c=vec3(g.x);}
  else{
    vec3 u=normalize(U),w=normalize(W),n0=normalize(N);bool plain=part==1&&more.w>.02;float inner=part==0?more.w:0.,keep=1.-.85*inner,s=more.z;
    vec4 t=texture(A,uv),h0=texture(C,uv),h1=texture(D,uv);vec2 ig=texture(B,uv).rg;
    vec2 m=(t.xy*2.-1.)*keep;m.x/=clamp(more.y,.4,2.5);if(plain)m=vec2(0);
    float z=plain?1.:mix(max(t.z,.05),1.,inner*.8),len=length(vec3(m,z)),bumpy=plain?0.:clamp((1.-len)/len-.012,0.,.35);
    float gr=vn(grain*7.),rough=mix(.15,.30,smoothstep(.35,.65,gr));vec3 gb=vec3(vn(grain*46.),vn(grain*46.+7.7),vn(grain*46.+3.1))-.5;
    vec3 n=normalize(u*m.x+w*m.y+n0*z+gb*tw.w);if(dot(n,V)>-.02)n=normalize(n-V*(dot(n,V)+.02));float al=sqrt(rough*rough*rough*rough+bumpy*.35),nv=-dot(n,V);
    // the walls of the neighbouring scales
     vec3 R=reflect(V,n),rl=vec3(dot(R,u),dot(R,w),dot(R,n0));if(plain)h0=h1=vec4(0);h0*=keep;h1*=keep;
    #define WALL(l) (atan((l).y,(l).x)/.78539816)
    float az=WALL(rl);vec4 w0=max(1.-abs(mod(az-vec4(0,1,2,3)+4.,8.)-4.),0.),w1=max(1.-abs(mod(az-vec4(4,5,6,7)+4.,8.)-4.),0.);float el=sin((dot(w0,h0)+dot(w1,h1))*1.5708),soft=tw.z+al*1.2,open=smoothstep(-soft,soft,rl.z-el);
    vec4 q0=cos(h0*1.5708),q1=cos(h1*1.5708);float ao=(dot(q0,q0)+dot(q1,q1))/8.;
    vec3 q,mm;float st=stopped(P,R,s,2.*al,q,mm);
    float foot=1.;vec3 moss=vec3(0);if(stand>0.){float t=(standAt-P.z)/min(R.z,-1e-3),on=stand*smoothstep(0.,-.08,R.z)*(1.-smoothstep(SR-.1,SR+.1,length(P.xy+R.xy*t)));foot=1.-stand*.82*(1.-smoothstep(0.,.17,P.z-standAt));moss=on*(1.-st)*open*vec3(.012,.046,.029);open*=1.-on;} // looking down, the gold sees the green stone
    float g1=dot(lamps(P,R,2.*al,5),WT)*open*(1.-st);
    float g2=(1.-open)*(1.-.8*st)*dot(lamps(P,normalize(n0+R*.35),.9,5),WT)*.55*ao+open*st*(dot(lamps(q,reflect(R,mm),.45,5),WT)*.6+.05);
    float fr=schlick(nv,.92);g1=min(g1*fr*tw.x,3.2);g2=min(g2*fr*tw.y,2.6);
    float idx=ig.r,gro=min(ig.g*1.12,1.1),id=smoothstep(.10,.75,idx*.8);if(plain){idx=.3;gro=.4;id=.4;}
    float flash=poured(id),g=(g1+g2),lift=1.+.8*flash;g1*=lift;g2*=lift;vec3 warm=tint*tint/max(tint.r,.01),au=tint*g1*(.62+.50*g1/(1.+g1))+mix(tint,warm,.8)*g2*(.62+.50*g2/(1.+g2));au=(mix(au,au*mix(vec3(1.),1./(tint+.12),.28),smoothstep(1.,3.,g))+tint*moss*fr)*foot;
    float at=turned(gold,ig.r,plain||part==1?1.:s,uv.y),G=smoothstep(-.02,.03,at),glint=G*(1.-smoothstep(.02,.16,at));if(part==0&&at<.012)discard; // the live animal still has this scale (gl.js)
    c=min(au*1.12*(1.+glint*.45),mix(vec3(9.),tint*1.5,glint))+glint*G*vec3(.05,.033,.012);
    if(G<.999){vec3 col=mix(ramp(rampA,idx),ramp(rampB,idx),k);c=mix(col*(.10+.35*min(g1,.9)+.5*min(g2,.8))*ao,c,G);}                       // the moment it turns: only a blink of its old colour
    if(dbg==1)c=vec3(g);if(dbg==2)c=vec3(st);if(dbg==3)c=n*.5+.5;}
#endif
  if(dbg>0){o=vec4(pow(clamp(c/(dbg==1?2.6:1.),0.,1.),vec3(1./2.2)),1.);return;}
  o=finish(c)*cov;
}`;
const PV = `#version 300 es
layout(location=0) in vec4 pos;void main(){gl_Position=vec4(pos.xy*2.-1.,0,1);}`;
// a sheet of grey planes, one under the other, becomes textures the shader can read at any size
const PF = `#version 300 es
precision highp float;precision highp int;uniform highp sampler2D S;uniform ivec2 size;uniform int pass;out vec4 o;
float g(int k){ivec2 p=ivec2(gl_FragCoord.xy);return texelFetch(S,p+ivec2(0,k*size.y),0).r;}
float h(int k){ivec2 p=ivec2(gl_FragCoord.xy);return texelFetch(S,p+ivec2((k&1)*size.x/2,5*size.y+(k>>1)*size.y/2),0).r;}
void main(){if(pass==0){vec2 n=vec2(g(0),g(1));vec2 m=n*2.-1.;o=vec4(n,sqrt(max(0.,1.-dot(m,m))),g(2));}else if(pass==1)o=vec4(g(3),g(4),0,1);else{int k=(pass-2)*4;o=vec4(h(k),h(k+1),h(k+2),h(k+3));}}`;

const lamp = (at, to, w, h, colour, power) => { const f = unit(sub(to, at)), up = [0, 0, 1], y = unit(add(up, f, -dot(up, f))), x = cross(f, y); return { at, f, x, y, h: [w / 2, h / 2], e: colour.map(c => c * power / (Math.PI * w * h)) }; };
/** Where the camera looks from, and the nine lamps; `more` are extra lamps [at, to, w, h, colour, power] put in front of the four small ones. */
export function studio(cam, more = []) {
  const d = unit(sub(cam, [.05, 0, 0])), up = [0, 0, 1], right = unit(cross(d.map(x => -x), up)), spot = (a, b, c) => add(add(d.map(x => x * a), right, b), up, c), O = [0, 0, 0];
  const lamps = [lamp(spot(3.6, -3.6, 4.4), O, 2.6, 1.7, [1, 0, 0], 760), lamp(spot(-3.6, 2.6, 3.4), right.map(x => x * .7), 3.2, 1.2, [0, 1, 0], 640), lamp(spot(-3.4, -3.6, .4), O, .9, 3.4, [0, 1, 0], 260), lamp(spot(4.5, 4.2, -.6), O, 3, 3, [0, 0, 1], 110), lamp(spot(2, 1.2, 5), O, 5, .5, [0, 0, 1], 170),
    ...more.map(m => lamp(...m)), ...[[.34, .22], [-.27, .12], [.06, -.30], [-.10, .44]].slice(more.length).map(([x, y]) => lamp(unit(spot(1, x, y)).map(v => v * 5), O, .45, .45, [1, 0, 0], 90))], flat = k => new Float32Array(lamps.flatMap(l => l[k]));
  return { d, right, up, spot, lamps, L: { Lc: flat('at'), Ln: flat('f'), Lx: flat('x'), Ly: flat('y'), Lw: flat('e') }, Lh: flat('h') };
}

export function bracelet({ gl, V, small, bin, sheet, prog, col, SHARED, quadVao }) {
  const X = V.gold, { matrix, cam } = V.film, M = col(matrix), main = prog(VS, FS(SHARED)), stone = prog(VS, FS(SHARED, true)), unpack = prog(PV, PF), ROWS = small ? 760 : 1300, COLS = small ? 49 : 73, TR = (small ? 72 : 120) + 5, TC = small ? 97 : 181;
  let u = main.u;                                                                                          // the stand has a program of its own: one for all made every gold pixel slower
  const set = (k, v) => { if (u[k]) { if (typeof v === 'number') gl.uniform1f(u[k], v); else gl[`uniform${v.length}fv`](u[k], v); } }, aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  // ---- a grid of corners that needs no list of points: the shader works them out from their number
  const grid = (n, m) => { const v = gl.createVertexArray(), b = gl.createBuffer(), t = new Uint32Array((n - 1) * (m - 1) * 6); let k = 0; for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; t.set([a, a + 1, a + m + 1, a, a + m + 1, a + m], k); k += 6; } gl.bindVertexArray(v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, t, gl.STATIC_DRAW); gl.bindVertexArray(null); return { v, n: k }; };
  const DR = 101, DC = small ? 97 : 161, drum = grid(DR, DC), floor = grid(2, 2), tube = grid(ROWS, COLS), turret = grid(TR, TC), cut = cutStone(), jewel = gl.createVertexArray(); gl.bindVertexArray(jewel); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cut.tris.flat()), gl.STATIC_DRAW); for (const l of [0, 1]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, l * 12); } gl.bindVertexArray(null);
  const maps = {}, load = name => async () => {
    const img = await sheet(`gold/${name}${small ? '-s' : ''}.avif`); if (gl.isContextLost()) return; const w = img.width, h = img.height / 7, src = gl.createTexture(), fbo = gl.createFramebuffer(), out = [];
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.useProgram(unpack.p); gl.uniform1i(unpack.u.S, 0); gl.uniform2i(unpack.u.size, w, h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(quadVao);
    for (let k = 0; k < 4; k++) {
      const t = gl.createTexture(), a = k < 2 ? w : w / 2, b = k < 2 ? h : h / 2; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 6, k === 1 ? gl.RG8 : gl.RGBA8, a, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, a, b); gl.uniform1i(unpack.u.pass, k); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, name === 'turret' ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, name === 'turret' ? gl.CLAMP_TO_EDGE : gl.REPEAT); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); out.push(t);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fbo); gl.deleteTexture(src); img.close?.(); maps[name] = out;
  };
  // ---- the centre line, in between its 31 poses
  let pts = null, ends = null, was = -1, seat, seatAt, caps, capS; const lineTex = gl.createTexture(), restTex = gl.createTexture(), gone = p => smooth(10, 22, p), buf = new Float32Array(ROWS * 16), n = X.points; let foot = 0;
  const shape = async () => { const b = await bin('data/line.bin'), at = X.poses * n * 12; pts = Float32Array.from(new Int16Array(b, 0, at / 2), (v, i) => v / 32767 * (i % 6 < 3 ? 6 : 1)); ends = new Float32Array(b, at); for (const t of [restTex, lineTex]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, ROWS, 4); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); } pose(0, restTex); };
  const now = new Float32Array(n * 6);
  function pose(p, into = lineTex) {
    if (p === was) return lineTex; was = into === lineTex ? p : -1; for (let i = 0; i < n * 6; i++) now[i] = curve(k => pts[k * n * 6 + i], X.poses, p);
    const get = (r, o) => { const x = r / (ROWS - 1) * (n - 1); return [0, 1, 2].map(c => curve(j => now[j * 6 + o + c], n, x)); }, end = (r, c) => curve(j => ends[j * 3 + c], n, r / (ROWS - 1) * (n - 1)), C = [], T = [], N = [], S = [];
    for (let r = 0; r < ROWS; r++) { C.push(get(r, 0)); N.push(get(r, 3)); S.push(end(r, 0)); }
    for (let r = 0; r < ROWS; r++) { T.push(unit(sub(C[Math.min(ROWS - 1, r + 1)], C[Math.max(0, r - 1)]))); N[r] = unit(add(N[r], T[r], -dot(N[r], T[r]))); }
    for (let r = 0; r < ROWS; r++) { const a = Math.max(0, r - 2), b = Math.min(ROWS - 1, r + 2), l = Math.hypot(...sub(C[b], C[a])) || 1, K = sub(T[b], T[a]).map(x => x / l); buf.set([...C[r], S[r]], r * 4); buf.set([...T[r], end(r, 1)], (ROWS + r) * 4); buf.set([...N[r], end(r, 2) * 4], (ROWS * 2 + r) * 4); buf.set([...K, 0], (ROWS * 3 + r) * 4); }
    gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, into); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ROWS, 4, gl.RGBA, gl.FLOAT, buf);
    const a = end(0, 2) * 4, B = cross(T[0], N[0]), o = add(N[0].map(x => x * Math.cos(a)), B, Math.sin(a)), y = unit(cross(o, T[0])), x = cross(y, o); seat = [x, y, o]; seatAt = add(add(C[0], o, .035), T[0], -.03);
    foot = Math.min(...C.map((c, i) => c[2] - end(i, 1)));                                                          // its lowest point; the scales sink a little into the stand
    caps = []; capS = []; for (let i = 0; i <= CAPS; i++) { const r = Math.round(i / CAPS * (ROWS - 1)); caps.push([...C[r], end(r, 1) * 1.08 + .004]); capS.push(S[r]); } return lineTex;
  }
  /** core.mjs' walk(), said in the room the bracelet ends in: where the eye, the lamps, the tail and the animal stand in it */
  const setup = W => { const [B, at] = W.home, back = m => [0, 1, 2].map(i => [0, 1, 2].map(j => B[0][i] * m[0][j] + B[1][i] * m[1][j] + B[2][i] * m[2][j])), to = p => [0, 1, 2].map(i => B[0][i] * p[0] + B[1][i] * p[1] + B[2][i] * p[2] + at[i]), l = W.lamps.map(([a, b], i) => { const q = lamps[i], e = lamp(to(a), to(b), 1, 1, [0, 0, 0], 0); return { ...q, ...e, e: q.e, h: q.h }; }).concat(lamps.slice(5)), all = k => new Float32Array(l.flatMap(q => q[k]));
    return { M: col(lens(W, [B, times(B, at).map(v => -v)])), eye: to([0, 0, W.far]), spin: back(W.tail[0]), off: to(W.tail[1]), L: { Lc: all('at'), Ln: all('f'), Lx: all('x'), Ly: all('y'), Lw: all('e') } }; };
  // ---- the lamps, where they stood when the first pictures were made: they stay still while the bracelet turns
  const { d, right, up, lamps, L, Lh } = studio(cam), fl = a => new Float32Array(a.flatMap(linear));
  const planes = new Float32Array(cut.planes.flat()), cols3 = m => new Float32Array([0, 1, 2].flatMap(j => [0, 1, 2].map(i => m[i][j])));
  return {
    right, jobs: [{ at: [0, 8], level: 0, run: shape }, { at: [.4, 8], level: 0, run: load('tail') }, { at: [.4, 8], level: 0, run: load('turret') }],
    pose, gone, line: () => pts && restTex, scales: () => maps.tail?.[1],           // what the live animal shares: its tail lies along the same line and has the same scales
    ready: () => !!(pts && maps.tail && maps.turret),
    draw(f, look) {
      if (!pts || !maps.tail || !maps.turret) return; pose(Math.min(X.poses - 1, f.tail)); const R = attitude(f.turn, f.tilt || 0, right), turnd = p => K ? add(times(K.spin, p), K.off) : times(R, p), { from, to, front } = look, grow = f.grow ?? 1, K = f.walk && setup(f.walk);
      const dress = pr => { u = pr.u; gl.useProgram(pr.p); gl.uniformMatrix4fv(u.M, false, K ? K.M : M); set('place', f.place); set('eye', K ? K.eye : cam); set('off', K ? K.off : [0, 0, 0]); set('gold', f.gold); set('stand', f.stand); set('standAt', foot + .012 - (1 - f.stand) * 3.8); set('front', front); const metal = f.metal ?? METALS.gold.tint; set('metal', metal); set('metalWas', f.was ?? metal); set('pour', f.pour ?? [.5, .5, 9, 1]); set('fine', small ? 0 : 1); gl.uniform1i(u.dbg, f.dbg || 0); set('tw', [1.1 + .12 * f.end, 2 + .5 * f.end, .07, .05]);
      set('grow', grow); set('gone', gone(f.tail)); set('TOP', X.top); set('HT', X.height); set('rho', X.rho); gl.uniformMatrix3fv(u.seat, false, new Float32Array(seat.flat())); set('seatAt', seatAt);
      for (const k in L) gl.uniform3fv(u[k], K ? K.L[k] : L[k]); gl.uniform2fv(u.Lh, Lh); gl.uniform4fv(u.F_, planes); gl.uniform4fv(u.cap, new Float32Array(caps.flatMap(c => [...turnd(c), c[3]]))); gl.uniform1fv(u.capS, capS); set('ball', [...turnd(seatAt), .265 * grow]);
      gl.uniform3fv(u.rampA, fl(from.ramp)); gl.uniform3fv(u.rampB, fl(to.ramp)); gl.uniform3fv(u.rimA, linear(from.rim)); gl.uniform3fv(u.rimB, linear(to.rim)); gl.uniform3fv(u.gemA, fl(from.gem)); gl.uniform3fv(u.gemB, fl(to.gem)); };
      gl.enable(gl.DEPTH_TEST);
      const unit_ = (i, t, k) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[k], i); };
      const parts = () => { gl.uniformMatrix3fv(u.spin, false, cols3(K ? K.spin : R)); unit_(8, lineTex, 'line'); [[0, tube, 'tail', ROWS, COLS], grow > .02 && [1, turret, 'turret', TR, TC]].filter(Boolean).forEach(([k, g, m, a, b]) => { gl.uniform1i(u.part, k); gl.uniform2i(u.size, a, b); maps[m].forEach((t, i) => unit_(10 + i, t, 'ABCD'[i])); gl.bindVertexArray(g.v); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); }); if (grow > .02) { gl.uniform1i(u.part, 2); gl.bindVertexArray(jewel); gl.drawArrays(gl.TRIANGLES, 0, cut.tris.length); } };
      if (f.stand > .004) { dress(stone); unit_(8, lineTex, 'line'); maps.tail.forEach((t, i) => unit_(10 + i, t, 'ABCD'[i])); gl.uniformMatrix3fv(u.spin, false, cols3(R)); gl.depthMask(false); for (const [k, g, a, b] of [[5, floor, 2, 2], [4, drum, DR, DC]]) { gl.uniform1i(u.part, k); gl.uniform2i(u.size, a, b); gl.bindVertexArray(g.v); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); gl.depthMask(true); } }
      dress(main);
      parts(); gl.bindVertexArray(null);
    },
  };
}
