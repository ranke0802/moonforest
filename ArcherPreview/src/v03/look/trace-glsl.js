// What a shader has to know to show footprints (0.4, 2026-12-30). Text for the ground's own shader and for the blades of the meadow, not a second ground: no draw, no sheet over the land.
//   vec4 lkTraceOf(vec2 xz)      once a pixel. x: how deep pressed 0..1 (1: a boot's full weight), y: the edge thrown up round it 0..1, zw: how the ground leans there (add it to the x and z of the normal)
//   vec3 lkTraceMore             left behind by it. x: how wet the sole was (dries in half a minute), y: how wet the ground was when it was trodden, z: how much turf is pressed there, a dent without an edge (gone when the blades stand again)
//   float lkTraceBare(float here) here: metres of snow at that very place. 1: a step goes down to the ground, 0: it stays white (THROUGH)
//   vec4 lkTraceDeep(...)        after lkTraceOf, where snow lies: a print is a hole one looks into at an angle. What comes back is the place one really sees in it
//   vec3 lkTraceGrass(vec2 xz)   once a blade. xy: which way it was pressed over, z: how much 0..1; it gets up again within half a minute
// Where nobody trod it is one look into a small texture. What a sole looks like is worked out here by formula: a boot with its heel, a soft shoe, a paw, a horse's shoe, a wheel. Nothing of it is a picture, so it is sharp however near one stands.
// Lifetime: shared by everybody who asks for the same visit of a map (traceGround); the last release() disposes it.
import {createTraceMap,PER_METRE,ACROSS,MORE,REACH,ROOM,SOLE} from './trace-map.js';
import {SOLES,createSoles,soleSteps} from './trace-soles.js';
import {pieceNow,turn} from './turns.js';
import {fastOn} from '../../fast-switch.js';

export const GRASS_LIES=32,SOLE_DRIES=30;
/** Metres of snow, right where the foot comes down: up to the first the step is down to the ground and shows it, from the second on it stays white and is a hole; between them both. */
export const THROUGH=Object.freeze([.022,.058]);
/** How dark a hole is s metres deep: what it takes of the sun and of the sky. A shallow one has a tone of its own as well (pressed snow is greyer, and it lies in its own shade): it must be told from the snow about it at every depth. */
export const HOLE=Object.freeze({told:.006,sun:.36,first:.42,more:6.5,sky:.18,down:4.6,most:.66});
/** How far a step stands out from the snow about it, as a share of its brightness on the screen, where `here` metres lie: the same sums as in lkTraceBare and lkTraceDeep. For the tests: there must be no depth at which it is neither a hole nor bare
 *  ground (the author walked over a road worn thin and left nothing: 2026-12-30, 15:36). ground: how bright a sole down to the ground is beside the snow about it (measured on the picture with the pressed snow left in it: .67 in a dusting, .70 in one to four centimetres; 17:00), deep: how hard the foot came down */
export function standsOut(here,{ground=.70,deep=.62}={}){
 const ease=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);},bare=1-ease(THROUGH[0],THROUGH[1],here),s=here*Math.min(.92,.62+.24*deep),told=ease(0,HOLE.told,s),dim=told*Math.min(1,HOLE.first+s*HOLE.more);
 // in the open by day the sun gives about .62 of the light on level snow, the sky the rest; what is thinner than a centimetre does not close, so the ground about it is darker as well
 const hole=(.62*(1-HOLE.sun*dim)+.38*(1-Math.min(HOLE.most,HOLE.sky*told+s*HOLE.down)))**(1/2.2),about=ground+(1-ground)*(.55+.45*ease(0,.010,here));return Math.abs(1-(bare*ground+(1-bare)*hole)/about);
}
const f1=n=>Number.isInteger(n)?n+'.':String(n);
export const TRACE_UNIFORMS=Object.freeze(['lkTraceAt','lkTraceNow']),TRACE_SAMPLERS=Object.freeze(['lkTrace']);
export const TRACE_GLSL=(`
uniform highp usampler2D lkTrace;
uniform highp vec4 lkTraceAt;    // xy: the middle of what is known (the hero), z: how much of it is to be seen 0..1 (the switch), w: how wide a pixel is one metre off
uniform highp vec4 lkTraceNow;   // the clocks: x earth, y snow (a step is gone 1 after it was made), z seconds
vec3 lkTraceMore;float lkTraceShade;float lkTraceGrain;   // Shade: how much of the sun the edge of a sole keeps from the ground in it, on the sun's side (only where snow stands round it); Grain: -.5..+.5, what breaks up a trodden place
highp uint trIds;
// an egg: x: metres to its edge (inside less than 0), yz: straight away from it
vec3 trEgg(vec2 q,vec2 r){vec2 a=q/r,b=a/r;float k=length(a),l=length(b)+1e-4;return vec3(k*(k-1.)/l,b/l);}
vec3 trLess(vec3 a,vec3 b){return a.x<b.x?a:b;}
// two that grow into one another over k metres
vec3 trJoin(vec3 a,vec3 b,float k){float h=clamp(.5+.5*(b.x-a.x)/k,0.,1.);return vec3(mix(b.x,a.x,h)-k*h*(1.-h),mix(b.yz,a.yz,h));}
// the edge of a sole L long at q (x: to the side of the other foot, y: ahead). part: how much of the weight stands on that piece of it
vec3 trSole(int kind,vec2 q,float L,float run,out float part){
 part=1.;
 if(kind<=${SOLE.shoe}){
  // the toes lean a little to the other foot; broadest at the ball, narrower to the tip
  float t=q.y/L+.12;q.x-=.10*L*t*max(t,0.);float slim=1.+.55*max(q.y/L-.16,0.);
  vec3 ball=trEgg(vec2((q.x+.004*L)*slim,q.y-.180*L),vec2(.196,.320)*L),heel=trEgg(q-vec2(0.,-.345*L),vec2(.140,.155)*L);
  if(kind==${SOLE.shoe}){part=1.-.26*exp(-(q.y+.13*L)*(q.y+.13*L)/(.012*L*L));return trJoin(trJoin(ball,trEgg(q-vec2(-.016*L,-.14*L),vec2(.138,.27)*L),.07*L),heel,.07*L);}
  // a built heel: straight in front
  float front=q.y+.232*L;if(front>heel.x)heel=vec3(front,0.,1.);
  part=ball.x<heel.x?mix(.86,1.12+.5*max(q.y/L-.15,0.),run):mix(1.,.50,run);return trLess(ball,heel);
 }
 if(kind==${SOLE.paw}){
  vec2 m=vec2(abs(q.x),q.y);vec3 pad=trEgg(m-vec2(0.,-.20*L),vec2(.27,.21)*L),in_=trEgg(m-vec2(.13,.29)*L,vec2(.095,.160)*L),out_=trEgg(m-vec2(.34,.06)*L,vec2(.090,.150)*L),claw=trEgg(m-vec2(.12,.52)*L,vec2(.022,.05)*L);
  vec3 d=trLess(trLess(pad,in_),trLess(out_,claw));d.y*=q.x<0.?-1.:1.;part=d.x==pad.x?.85:1.;return d;
 }
 if(kind==${SOLE.hoof}){
  // the iron: a bow with two branches that come a little together, open behind; the sole inside it stands higher, with the wedge of the frog in it
  float n=1.+.42*clamp(-q.y/L,0.,.5);vec2 u=vec2(q.x*n,max(q.y,0.));float r=length(u)+1e-4,ring=abs(r-.385*L)-.080*L,end=-.43*L-q.y;vec2 g=u/r*(r>.385*L?1.:-1.);
  if(r<.306*L&&end<0.){float frog=abs(q.x)-.13*L*clamp(.62-(q.y+.43*L)/(.62*L),0.,1.);if(frog<0.){part=.80;return vec3(frog,sign(q.x),0.);}part=.40;return vec3(max(r-.45*L,end),u/r);}
  return end>ring?vec3(end,0.,-1.):vec3(ring,g);
 }
 vec2 w=vec2(abs(q.x)-.034,abs(q.y)-L*.5);return w.x>w.y?vec3(w.x,sign(q.x),0.):vec3(w.y,0.,sign(q.y));
}
highp uint trAt(vec2 xz){highp ivec2 c=ivec2(floor(xz*${f1(PER_METRE)}))&${ACROSS-1};highp uvec4 t=texelFetch(lkTrace,c>>1,0);return t[(c.x&1)+2*(c.y&1)];}
vec4 lkTraceOf(vec2 xz){
 lkTraceMore=vec3(0.);lkTraceShade=lkTraceGrain=0.;trIds=0u;vec2 off=xz-lkTraceAt.xy,lean=vec2(0.);float far=dot(off,off),press=0.,edge=0.;if(lkTraceAt.z<=0.||far>${f1(REACH*REACH)})return vec4(0.);
 highp uint ids=trAt(xz);if(ids==0u)return vec4(0.);trIds=ids;
 float seen=lkTraceAt.z*(1.-smoothstep(${f1(REACH-3.5)},${f1(REACH-.2)},sqrt(far))),px=distance(vec3(xz.x,lkEye.y-1.5,xz.y),lkEye.xyz)*lkTraceAt.w*1.3,open=1.;vec4 crumb=vec4(texture2D(lkTile,xz*1.9+.31).gb,texture2D(lkTile,xz*4.7).gb)-.5;lkTraceGrain=crumb.x*.45+crumb.z*.30+crumb.w*.25;float yields=.62+.72*texture2D(lkTile,xz*.55+.13).r;
 for(int i=0;i<3;i++){
  highp int k=int((ids>>uint(10*i))&1023u);if(k==0)break;highp ivec2 at=ivec2((k*2)&127,128+((k*2)>>7));highp uvec4 A=texelFetch(lkTrace,at,0);
  vec2 o=xz-uintBitsToFloat(A.xy);if(dot(o,o)>.16)continue;
  highp uvec4 B=texelFetch(lkTrace,at+ivec2(1,0),0);vec2 ahead=unpackSnorm2x16(A.z),side=vec2(ahead.y,-ahead.x)*(((A.w>>12)&1u)==1u?1.:-1.);
  float L=float(A.w&255u)*${f1(.64/255)},run=float(A.w>>24)/255.,lay=float((A.w>>16)&255u)*${f1(.20/255)},deep=float(B.w&255u)*${f1(1.6/255)},soft_=float((B.w>>8)&255u)/255.,wet=float((B.w>>16)&255u)/255.;
  // how old: snow keeps its own time
  float age=lay>.004?lkTraceNow.y-uintBitsToFloat(B.y):lkTraceNow.x-uintBitsToFloat(B.x);if(lay>.004&&lkSnow.x<.02)age=1.;age=clamp(age,0.,1.);
  float dries=wet*(1.-smoothstep(.25,1.,(lkTraceNow.z-uintBitsToFloat(B.z))/${f1(SOLE_DRIES)})),stays=1.-smoothstep(.35,1.,age);if(stays<=0.&&dries<=0.)continue;
  vec2 q=vec2(dot(o,side),dot(o,ahead));float part;int kind=int((A.w>>8)&15u);vec3 d=trSole(kind,q,L,run,part);d.x+=(crumb.y*.008+crumb.w*.006)*min(1.,L*5.);
  // the edge is crisp at first and crumbles with time; far off it is as soft as a pixel
  vec2 away=side*d.y+ahead*d.z;float turned=dot(away,normalize(lkToward.xz+1e-4)),firm=smoothstep(-.26,.10,crumb.x*.8+crumb.z*.35+crumb.y*.35+.05);
  float e=max((mix(.0070,.024,age)+.04*lay)*(1.+1.1*max(-turned,0.))*(1.45-.45*firm),px),t=clamp((d.x+e)/(1.5*e),0.,1.),in_=1.-t*t*(3.-2.*t),wall=4.*t*(1.-t);
  float c=(d.x-.005-.45*e)/(.0045+.45*e),lip=exp(-c*c)*(.55+.45*max(soft_,min(lay*20.,1.)))*(1.+run*clamp(-q.y/L*2.2,0.,1.))*smoothstep(-.16,.16,crumb.x+.5*crumb.z+.06),weight=deep*stays*yields;
  press=max(press,in_*part*weight);edge=max(edge,lip*open*(1.-in_)*min(weight,1.));lean+=away*(-wall*part*.95*mix(.30,1.,max(firm,min(lay*20.,1.)))+2.*c*lip*.30)*weight*open*min(1.,.014/e+.20);
  lkTraceMore=vec3(max(lkTraceMore.x,in_*dries*(.6+.4*part)),lkTraceMore.y+soft_*in_*stays*open,max(lkTraceMore.z,(1.-smoothstep(-.045,.060,d.x))*(1.-smoothstep(.30,1.,(lkTraceNow.z-uintBitsToFloat(B.z))/${f1(GRASS_LIES)}))*min(1.,deep)));
  if(lay>.004&&in_>.02){float p2;vec2 to=lkToward.xz/max(lkToward.y,.22)*(min(lay,.030)*.55+.0045);lkTraceShade=max(lkTraceShade,in_*stays*open*smoothstep(-.012,.014,trSole(kind,q+vec2(dot(to,side),dot(to,ahead)),L,run,p2).x+crumb.y*.010));}
  open*=1.-smoothstep(.15,.75,in_);if(open<.02)break;
 }
 lkTraceMore=lkTraceMore*seen;lkTraceShade*=seen;return vec4(vec2(min(press,1.),min(edge,1.))*seen,lean*seen);
}
float lkTraceBare(float here){return 1.-smoothstep(${f1(THROUGH[0])},${f1(THROUGH[1])},here);}
// how deep the hole of a step goes at q, 0..1, and straight away from its edge. w: how wide its wall stands open above the sole
vec3 trPit(int kind,vec2 q,float L,float run,float w,float rough){
 if(kind==${SOLE.wheel}){float a=abs(q.x)-.034+rough;return vec3(1.-smoothstep(-.004,w,a),sign(q.x),0.);}   // a wheel goes on: no wall between one piece of its track and the next
 float part;vec3 d=trSole(kind,q,L,run,part);d.x+=rough;return vec3((1.-smoothstep(-.004,w,d.x))*mix(.86,1.,min(part,1.)),d.yz);
}
// xz: a place on the snow's surface, v: to the eye, D: metres of snow there. x: how deep under the surface what one sees lies (metres), y: the sun there 0..1, z: how much of the sky is open there 0..1, w: a little wall of snow thrown up beside it 0..1.
// lean: which way it leans there (the x and z of the normal, y being 1)
vec4 lkTraceDeep(vec2 xz,vec3 v,float D,out vec2 lean){
 lean=vec2(0.);vec4 r=vec4(0.,1.,1.,0.);if(trIds==0u||D<.004)return r;
 vec2 crumb=texture2D(lkTile,xz*1.3+.31).gb-.5,sunWay=lkToward.xz/max(lkToward.y,.22),in_=-v.xz/max(v.y,.16);float fade=lkTraceAt.z*(1.-smoothstep(${f1(REACH-3.5)},${f1(REACH-.2)},distance(xz,lkTraceAt.xy))),rough=(texture2D(lkTile,xz*.85+.17).r-.5)*.030+crumb.x*.004;
 for(int i=0;i<3;i++){
  highp int k=int((trIds>>uint(10*i))&1023u);if(k==0)break;highp ivec2 at=ivec2((k*2)&127,128+((k*2)>>7));highp uvec4 A=texelFetch(lkTrace,at,0),B=texelFetch(lkTrace,at+ivec2(1,0),0);
  float lay=float((A.w>>16)&255u)*${f1(.20/255)};if(lay<.004)continue;vec2 o=xz-uintBitsToFloat(A.xy);if(dot(o,o)>.16)continue;
  float age=clamp(lkTraceNow.y-uintBitsToFloat(B.y),0.,1.),stays=(1.-smoothstep(.15,1.,age))*fade;if(stays<=.01)continue;
  vec2 ahead=unpackSnorm2x16(A.z),side=vec2(ahead.y,-ahead.x)*(((A.w>>12)&1u)==1u?1.:-1.);float L=float(A.w&255u)*${f1(.64/255)},run=float(A.w>>24)/255.,H=min(lay,D)*min(.92,.62+.24*float(B.w&255u)*${f1(1.6/255)})*stays,w=.007+.24*H+.03*age;int kind=int((A.w>>8)&15u);
  // whoever wades through deep snow draws the hole out long
  vec2 q=vec2(dot(o,side),dot(o,ahead)),go=vec2(dot(in_,side),dot(in_,ahead)),to=vec2(dot(sunWay,side),dot(sunWay,ahead));float long_=1./(1.+1.2*H);q.y*=long_;go.y*=long_;to.y*=long_;
  if(kind==${SOLE.wheel}&&abs(q.y)>L*.5)continue;vec3 p=trPit(kind,q,L,run,w,rough);
  if(p.x<.02){// beside the hole: pushed up a little, crumbs lie about
   float part,c=(trSole(kind,q,L,run,part).x+rough-w-.012)/.013,lip=exp(-c*c)*smoothstep(-.20,.12,crumb.x+crumb.y*.6)*min(1.,H*22.);if(lip>r.w){r.w=lip;lean=(side*p.y+ahead*p.z)*(2.*c*lip*.55);}continue;}
  // down along the look until it meets the snow
  float s0=0.,h0=p.x*H,s1=0.,h1=h0;for(int j=1;j<=9;j++){s1=H*float(j)/9.;p=trPit(kind,q+go*s1,L,run,w,rough);h1=p.x*H;if(h1<=s1)break;s0=s1;h0=h1;}
  float t=clamp((h0-s0)/max((h0-s0)-(h1-s1),1e-4),0.,1.),s=mix(s0,s1,t);vec2 a=q+go*s;p=trPit(kind,a,L,run,w,rough);s=min(s,H);
  // the sun over its edge, and how much of the sky one sees from down there
  float near=trPit(kind,a+to*s*.45,L,run,w,rough).x*H-s*.55,far=trPit(kind,a+to*s*.9,L,run,w,rough).x*H-s*.1,lit=smoothstep(-.012,.012,min(near,far)+.004),edge=clamp((1.-p.x)*2.,0.,1.);
  float steep=clamp(H*6.*p.x*(1.-p.x)/w,0.,2.6);lean=-(side*p.y+ahead*p.z)*steep*fade;float told=smoothstep(0.,${f1(HOLE.told)},s),dim=told*min(1.,${f1(HOLE.first)}+s*${f1(HOLE.more)});r=vec4(s,mix(1.,lit,min(1.,s*60.))*(1.-${f1(HOLE.sun)}*dim*(1.-.45*edge)),1.-min(${f1(HOLE.most)},${f1(HOLE.sky)}*told+s*${f1(HOLE.down)})*(1.-.35*edge),0.);return r;
 }
 return r;
}
vec3 lkTraceGrass(vec2 xz){
 vec3 m=vec3(0.);vec2 off=xz-lkTraceAt.xy;float far=dot(off,off);if(lkTraceAt.z<=0.||far>${f1(REACH*REACH)})return m;highp uint ids=trAt(xz);if(ids==0u)return m;
 for(int i=0;i<3;i++){
  highp int k=int((ids>>uint(10*i))&1023u);if(k==0)break;highp ivec2 at=ivec2((k*2)&127,128+((k*2)>>7));highp uvec4 A=texelFetch(lkTrace,at,0),B=texelFetch(lkTrace,at+ivec2(1,0),0);
  vec2 o=xz-uintBitsToFloat(A.xy),ahead=unpackSnorm2x16(A.z);float L=float(A.w&255u)*${f1(.64/255)},y=dot(o,ahead);vec2 a=o-ahead*clamp(y,-.55*L,.50*L);float r=length(a),since=(lkTraceNow.z-uintBitsToFloat(B.z))/${f1(GRASS_LIES)};
  float lies=(1.-smoothstep(.055+.18*L,.075+.42*L,r))*(1.-smoothstep(.30,1.,since))*smoothstep(0.,.004,since)*min(1.,float(B.w&255u)*${f1(1.6/255)});if(lies<=m.z)continue;m=vec3((ahead*.75+a/max(r,.02)*.55)*lies,lies);
 }
 return m*lkTraceAt.z*(1.-smoothstep(${f1(REACH-3.5)},${f1(REACH-.2)},sqrt(far)));
}
`).replace(/\/\/[^\n]*/g,'');

// The same for the ground's lean program (ground-cache-glsl.js): the sole is looked up in a small picture of all soles (trace-soles.js) instead of being worked out, and of the prints of a place only that one is painted which counts there: the newest whose
// edge lies here or beyond it, otherwise the nearest. So nothing of it stands in the program more than once: lkTraceOf finds the print and leaves it to lkTraceDeep. Same picture where one print lies (all but its last bits); where two overlap the
// upper one covers what lies under it with its rim, as it does in earth. ?fast-soles=0: the formulas above.
const across=f1(+(.5/SOLES.ACROSS).toFixed(5)),along=f1(+(.5/SOLES.ALONG).toFixed(5)),EX=f1(+(SOLES.ACROSS*(1-1/SOLES.wide)).toFixed(5)),EY=f1(+(SOLES.ALONG*(1-1/SOLES.high)).toFixed(5));
export const PRINT_SAMPLERS=Object.freeze(['lkTrace','lkSoles']);
export const PRINT_GLSL=(`
uniform highp usampler2D lkTrace;
uniform highp sampler2D lkSoles;   // trace-soles.js: x: how far to the edge in lengths of the sole, yz: straight away from it, w: weight
uniform highp vec4 lkTraceAt;    // xy: the middle of what is known (the hero), z: how much of it is to be seen 0..1 (the switch), w: how wide a pixel is one metre off
uniform highp vec4 lkTraceNow;   // the clocks: x earth, y snow (a step is gone 1 after it was made), z seconds
vec3 lkTraceMore;float lkTraceShade;float lkTraceGrain;
highp uint trIds;
highp vec4 trQ;     // the print that counts here. xy: the place in its own directions, metres (to the side of the other foot, ahead), z: how long it is, w: which sole
highp vec4 trWay;   // xy: its side, zw: ahead
highp vec4 trHow;   // x: how old 0..1, y: metres of snow it was trodden in, z: how hard, w: run 0..1
highp vec4 trStep;  // how far the place moves from one dot of the picture to the next
// which steps lie in the cell of a place, three at a time: down 0 the newest, ${MORE} those before them
highp uint trAt(highp vec2 xz,int down){highp ivec2 c=ivec2(floor(xz*${f1(PER_METRE)}))&${ACROSS-1};highp uvec4 t=texelFetch(lkTrace,(c>>1)+ivec2(0,down),0);return (c.y&1)==0?((c.x&1)==0?t.x:t.y):((c.x&1)==0?t.z:t.w);}
// the edge of a sole L long at q: x: metres to it (inside less than 0), yz: straight away from it, w: how much of the weight stands there at a walk. Beyond the picture: as far again as it is to its border
highp vec4 trSoleAt(highp vec2 q,highp float L,highp float kind){
 highp vec2 u=q/L,c=clamp(u,vec2(-${EX},-${EY}),vec2(${EX},${EY})),o=u-c;highp vec4 s=textureLod(lkSoles,vec2((c.x*${across}+.5+kind)*${f1(1/SOLES.KINDS)},c.y*${along}+.5),0.);highp float l=dot(o,o);
 if(l>0.){l=sqrt(l);s.x+=l;s.yz=normalize(s.yz*.3+o/l*.7+1e-5);}s.x*=L;return s;
}
// who runs stands on the ball of the foot (a boot's heel hardly touches the ground)
float trPart(float part,highp float y){return trQ.w<.5?mix(part,part>.93?.50:1.12+.5*max(y/trQ.z-.15,0.),trHow.w):part;}
vec4 lkTraceOf(highp vec2 xz){
 trStep=vec4(dFdx(xz),dFdy(xz));highp vec2 off=xz-lkTraceAt.xy;highp float far=dot(off,off);lkTraceMore=vec3(0.);lkTraceShade=lkTraceGrain=0.;trIds=0u;trQ=trWay=trHow=vec4(0.);if(lkTraceAt.z<=0.||far>${f1(REACH*REACH)})return vec4(0.);
 highp uint ids=trAt(xz,0);if(ids==0u)return vec4(0.);
 highp uvec2 more=uvec2(0u);highp vec4 S=vec4(9.,0.,0.,0.);highp float since=0.;
 for(int i=0;i<${ROOM};i++){
  if(i==3)ids=trAt(xz,${MORE});highp int k=int(ids&1023u);ids=ids>>10u;if(k==0)break;highp ivec2 at=ivec2((k*2)&127,128+((k*2)>>7));highp uvec4 A=texelFetch(lkTrace,at,0),B=texelFetch(lkTrace,at+ivec2(1,0),0);
  highp vec2 o=xz-uintBitsToFloat(A.xy);if(dot(o,o)>.16)continue;
  // how old: snow keeps its own time
  highp float lay=float((A.w>>16)&255u)*${f1(.20/255)},age=lay>.004?(lkSnow.x<.02?1.:lkTraceNow.y-uintBitsToFloat(B.y)):lkTraceNow.x-uintBitsToFloat(B.x),t=lkTraceNow.z-uintBitsToFloat(B.z);
  if(age>=1.&&(t>=${f1(SOLE_DRIES)}||((B.w>>16)&255u)==0u))continue;
  highp vec2 ahead=unpackSnorm2x16(A.z),side=vec2(ahead.y,-ahead.x)*(((A.w>>12)&1u)==1u?1.:-1.),q=vec2(dot(o,side),dot(o,ahead));highp float L=float(A.w&255u)*${f1(.64/255)},kind=float((A.w>>8)&15u);
  highp vec4 s=trSoleAt(q,L,kind);bool own=s.x<(lay>.004?.007+.20*lay+.03*age:.018);
  if(own||s.x<S.x){S=s;trQ=vec4(q,L,kind);trWay=vec4(side,ahead);trHow=vec4(clamp(age,0.,1.),lay,float(B.w&255u)*${f1(1.6/255)},float(A.w>>24)/255.);more=B.ww;since=t;}
  if(own)break;
 }
 if(trQ.z<=0.)return vec4(0.);trIds=1u;
 vec4 crumb=vec4(textureGrad(lkTile,xz*1.9+.31,trStep.xy*1.9,trStep.zw*1.9).gb,textureGrad(lkTile,xz*4.7,trStep.xy*4.7,trStep.zw*4.7).gb)-.5;lkTraceGrain=crumb.x*.45+crumb.z*.30+crumb.w*.25;float yields=.62+.72*textureGrad(lkTile,xz*.55+.13,trStep.xy*.55,trStep.zw*.55).r;
 float seen=lkTraceAt.z*(1.-smoothstep(${f1(REACH-3.5)},${f1(REACH-.2)},sqrt(far))),px=distance(vec3(xz.x,lkEye.y-1.5,xz.y),lkEye.xyz)*lkTraceAt.w*1.3;
 float L=trQ.z,age=trHow.x,lay=trHow.y,run=trHow.w,soft_=float((more.x>>8)&255u)/255.,dries=float((more.x>>16)&255u)/255.*(1.-smoothstep(.25,1.,since/${f1(SOLE_DRIES)})),stays=1.-smoothstep(.35,1.,age),part=trPart(S.w,trQ.y);
 highp float d=S.x+(crumb.y*.008+crumb.w*.006)*min(1.,L*5.);
 // the edge is crisp at first and crumbles with time; far off it is as soft as a pixel
 vec2 away=trWay.xy*S.y+trWay.zw*S.z;float turned=dot(away,normalize(lkToward.xz+1e-4)),firm=smoothstep(-.26,.10,crumb.x*.8+crumb.z*.35+crumb.y*.35+.05);
 float e=max((mix(.0070,.024,age)+.04*lay)*(1.+1.1*max(-turned,0.))*(1.45-.45*firm),px),t=clamp((d+e)/(1.5*e),0.,1.),in_=1.-t*t*(3.-2.*t),wall=4.*t*(1.-t);
 float c=(d-.005-.45*e)/(.0045+.45*e),lip=exp(-c*c)*(.55+.45*max(soft_,min(lay*20.,1.)))*(1.+run*clamp(-trQ.y/L*2.2,0.,1.))*smoothstep(-.16,.16,crumb.x+.5*crumb.z+.06),weight=trHow.z*stays*yields;
 lkTraceMore=vec3(in_*dries*(.6+.4*part),soft_*in_*stays,(1.-smoothstep(-.045,.060,d))*(1.-smoothstep(.30,1.,since/${f1(GRASS_LIES)}))*min(1.,trHow.z))*seen;
 if(lay>.004&&in_>.02){vec2 to=lkToward.xz/max(lkToward.y,.22)*(min(lay,.030)*.55+.0045);lkTraceShade=in_*stays*smoothstep(-.012,.014,trSoleAt(trQ.xy+vec2(dot(to,trWay.xy),dot(to,trWay.zw)),L,trQ.w).x+crumb.y*.010)*seen;}
 return vec4(min(in_*part*weight,1.),min(lip*(1.-in_)*min(weight,1.),1.),away*((-wall*part*.95*mix(.30,1.,max(firm,min(lay*20.,1.)))+2.*c*lip*.30)*weight*min(1.,.014/e+.20)))*seen;
}
float lkTraceBare(float here){return 1.-smoothstep(${f1(THROUGH[0])},${f1(THROUGH[1])},here);}
// how deep the hole of the step goes at q, 0..1, and straight away from its edge. w: how wide its wall stands open above the sole
highp vec3 trPit(highp vec2 q,float w,float rough){highp vec4 s=trSoleAt(q,trQ.z,trQ.w);return vec3((1.-smoothstep(-.004,w,s.x+rough))*mix(.86,1.,min(trPart(s.w,q.y),1.)),s.yz);}
// xz: a place on the snow's surface, v: to the eye, D: metres of snow there. x: how deep under the surface what one sees lies (metres), y: the sun there 0..1, z: how much of the sky is open there 0..1, w: a little wall of snow thrown up beside it 0..1.
// lean: which way it leans there (the x and z of the normal, y being 1)
vec4 lkTraceDeep(highp vec2 xz,vec3 v,highp float D,out highp vec2 lean){
 lean=vec2(0.);vec4 r=vec4(0.,1.,1.,0.);if(trIds==0u||D<.004||trHow.y<.004)return r;
 float age=trHow.x,fade=lkTraceAt.z*(1.-smoothstep(${f1(REACH-3.5)},${f1(REACH-.2)},distance(xz,lkTraceAt.xy))),stays=(1.-smoothstep(.15,1.,age))*fade;if(stays<=.01)return r;
 vec2 crumb=textureGrad(lkTile,xz*1.3+.31,trStep.xy*1.3,trStep.zw*1.3).gb-.5,sunWay=lkToward.xz/max(lkToward.y,.22),in_=-v.xz/max(v.y,.16);float rough=(textureGrad(lkTile,xz*.85+.17,trStep.xy*.85,trStep.zw*.85).r-.5)*.030+crumb.x*.004;
 highp float H=min(trHow.y,D)*min(.92,.62+.24*trHow.z)*stays,w=.007+.24*H+.03*age,L=trQ.z;
 // whoever wades through deep snow draws the hole out long
 highp vec2 q=trQ.xy,go=vec2(dot(in_,trWay.xy),dot(in_,trWay.zw)),to=vec2(dot(sunWay,trWay.xy),dot(sunWay,trWay.zw));float long_=1./(1.+1.2*H);q.y*=long_;go.y*=long_;to.y*=long_;
 if(trQ.w>3.5&&abs(q.y)>L*.5)return r;highp vec3 p=trPit(q,w,rough);
 if(p.x<.02){// beside the hole: pushed up a little, crumbs lie about
  float c=(trSoleAt(q,L,trQ.w).x+rough-w-.012)/.013,lip=exp(-c*c)*smoothstep(-.20,.12,crumb.x+crumb.y*.6)*min(1.,H*22.);r.w=lip;lean=(trWay.xy*p.y+trWay.zw*p.z)*(2.*c*lip*.55);return r;}
 // down along the look until it meets the snow
 highp float s0=0.,h0=p.x*H,s1=0.,h1=h0;for(int j=1;j<=9;j++){s1=H*float(j)/9.;h1=trPit(q+go*s1,w,rough).x*H;if(h1<=s1)break;s0=s1;h0=h1;}
 highp float t=clamp((h0-s0)/max((h0-s0)-(h1-s1),1e-4),0.,1.),s=mix(s0,s1,t);highp vec2 a=q+go*s;p=trPit(a,w,rough);s=min(s,H);
 // the sun over its edge, and how much of the sky one sees from down there
 float near=trPit(a+to*s*.45,w,rough).x*H-s*.55,far=trPit(a+to*s*.9,w,rough).x*H-s*.1,lit=smoothstep(-.012,.012,min(near,far)+.004),edge=clamp((1.-p.x)*2.,0.,1.);
 float steep=clamp(H*6.*p.x*(1.-p.x)/w,0.,2.6);lean=-(trWay.xy*p.y+trWay.zw*p.z)*steep*fade;float told=smoothstep(0.,${f1(HOLE.told)},s),dim=told*min(1.,${f1(HOLE.first)}+s*${f1(HOLE.more)});
 return vec4(s,mix(1.,lit,min(1.,s*60.))*(1.-${f1(HOLE.sun)}*dim*(1.-.45*edge)),1.-min(${f1(HOLE.most)},${f1(HOLE.sky)}*told+s*${f1(HOLE.down)})*(1.-.35*edge),0.);
}
`).replace(/\/\/[^\n]*/g,'');

// What a blade of the meadow asks of it (lkTraceGrass above), and nothing else: the rest was read, checked and thrown away in its program for nothing.
const cut=(from,to)=>{const a=TRACE_GLSL.indexOf(from),b=to?TRACE_GLSL.indexOf(to,a):TRACE_GLSL.length;if(a<0||b<0)throw new Error('footprints: '+from);return TRACE_GLSL.slice(a,b);};
export const GRASS_GLSL=cut('\nuniform highp usampler2D lkTrace;','\nvec3 lkTraceMore')+cut('\nhighp uint trAt(','\nvec4 lkTraceOf(')+cut('\nvec3 lkTraceGrass(');

const shared=new WeakMap();
export function traceGround(ctx){
 let one=shared.get(ctx.map);if(one){one.users++;return one.face;}
 let soles=null,busy=null;const map=createTraceMap({scene:ctx.scene}),at=new Float32Array(4),now=new Float32Array(4),face={
  map,at,now,uniforms:TRACE_UNIFORMS,samplers:TRACE_SAMPLERS,glsl:TRACE_GLSL,
  // what the lean ground reads instead (PRINT_GLSL): the same names, with the picture of soles
  print:fastOn('soles')?{glsl:PRINT_GLSL,samplers:PRINT_SAMPLERS,each(picture){picture('lkSoles',soles);},
   /** The picture of soles, before the first program that reads it is put on: worked out in pieces of a few milliseconds, no picture waits for it. */
   ready(){return busy??=(async()=>{for(const rows=soleSteps();;){const from=performance.now(),most=pieceNow();let row;do row=rows.next();while(!row.done&&performance.now()-from<most);if(row.done)break;await turn();}if(one.users>0&&!ctx.scene.isDisposed)soles=createSoles(ctx.scene);})();}}:null,grass:GRASS_GLSL,
  each(four,picture){four('lkTraceAt',at[0],at[1],at[2],at[3]);four('lkTraceNow',now[0],now[1],now[2],now[3]);picture('lkTrace',map.texture);},
  bind(effect){effect.setFloat4('lkTraceAt',at[0],at[1],at[2],at[3]);effect.setFloat4('lkTraceNow',now[0],now[1],now[2],now[3]);effect.setTexture('lkTrace',map.texture);},
  release(){if(--one.users>0)return;shared.delete(ctx.map);map.dispose();soles?.dispose();soles=null;},
 };
 one={users:1,face};shared.set(ctx.map,one);return face;
}
