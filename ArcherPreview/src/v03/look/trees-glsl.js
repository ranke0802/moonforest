// The shaders of all trees, bushes, ferns and logs. Three programs: leaves (cards), wood (stems, limbs, twigs, the dark hearts of the clumps) and the far tree (one picture of the same tree, from the side one sees).
// A drawing is made of small blocks: one instance is 32 bunches of leaves, or 6 patches of wood, of one tree. What a bunch or a patch is lies in two float
// textures; the instance says which tree and where it stands. So every tree of a map, of whatever kind, goes in three draws.
// A tree never changes its form with distance: near and in the middle all its bunches are drawn at their own size; far off (trees-draw.js FAR_PIXELS) its picture takes over, by a dissolve of equal size.
// A tree that stands before the eye is drawn as a veil: first its depth alone, then its colour once over it, so that only the nearest leaf counts and the whole tree is one even glaze (trVeil).
// The light comes from sky-glsl.js (one light for the whole land); the tones of a crown are its own paint, laid out in trees-dress.js.
import {CELL} from './trees-grow.js';
import {BARK_HIGH} from './trees-wood.js';
export const LEAF_BLOCK=32,WOOD_BLOCK=6,TONES=5,DRESSES=12,BARKS=7;
// Steps of the far card from its foot to its top (it is raised and sways as the tree does).
export const FAR_STEPS=8;

const COMMON=`
attribute vec4 world0;   // foot of the tree (world), size
attribute vec4 world1;   // its turn, how far the crown is lifted (m), how wide, number of the first bunch or patch
attribute vec4 world2;   // leaves: -, how many bunches there are, share that is drawn, dress | wood: where it is cut (m; above zero only what is below stays, under zero only what is above), girth (below zero: it bends aside), share, bark + 16*dress
attribute vec4 world3;   // its own tint, phase
uniform highp mat4 viewProjection;
uniform highp vec4 lkWind; // x,z: way and strength, z: gust, w: clock
uniform highp vec4 trOn;   // scatter, rough, ao, noise+2*normal
uniform highp vec4 trFell[16]; // the ones that were felled: how they lie (a tree's phase carries a hundred for each)
vec2 trCs;
vec3 trTurn(vec3 v){return vec3(v.x*trCs.x+v.z*trCs.y,v.y,-v.x*trCs.y+v.z*trCs.x);}
// The stem is stretched below its first bough; all above it is raised as it is.
// A crown that hangs too low for the lens is raised, the stem below it drawn out: up to the knee (metres), which lies below the lowest limb. Leaves are always raised by the whole of it: until 2026-12-30, 13:20 those below the knee
// stayed behind, black bars round the stems of the firs.
float trLift(float y,float knee){return world1.y*clamp(y/knee,0.,1.);}
uniform highp vec4 trWho;  // whom the camera follows: x, y, z, how wide
// What is low bends away from whoever walks through it.
vec2 trPush(vec3 w,float up){vec2 d=w.xz-trWho.xz;float l=length(d),k=(1.-smoothstep(trWho.w*.35,trWho.w,l))*smoothstep(.02,.5,up)*(1.-smoothstep(1.5,2.4,up))*step(abs(w.y-trWho.y-.6),2.4);return d/max(l,.05)*k*(trWho.w*.72);}
vec3 trWay(vec2 o){vec3 n=vec3(o.x,1.-abs(o.x)-abs(o.y),o.y);float under=max(-n.y,0.);n.x+=n.x>=0.?-under:under;n.z+=n.z>=0.?-under:under;return normalize(n);}
// Gusts run over the land; a tree leans with them and swings back, more the higher up.
vec2 trSway(float up){
 float t=lkWind.w,run=dot(world0.xz,lkWind.xy)*.10-t*.9,gust=.30+.70*lkWind.z+.35*sin(run)*sin(run*.37+1.3),k=.0019*up*sqrt(up);
 float swing=sin(t*1.05+world3.w)+.45*sin(t*1.93+world3.w*2.7);
 return (lkWind.xy*(gust*1.5+.42*swing)+vec2(-lkWind.y,lkWind.x)*.28*sin(t*.83+world3.w*1.9))*k;
}
`;
const HEAD=`
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;
`;
export const leafVertex=light=>HEAD+`
attribute vec3 position;   // corner -1..1, which of the 32
`+COMMON+light+`
uniform highp sampler2D trCards;
uniform highp vec4 trSeason; // cherries: how many cells on from the blossom they wore (x) and wear now (y; 0: in bloom, -2: leaves); z: how many of the bunches have turned already (0..1)
varying highp vec3 vCell;
varying highp vec4 vLight;  // band of light, light through the leaf, rim, glint of its wax
varying highp vec4 vAir;
varying mediump vec3 vTint;
varying mediump vec3 vSky;
flat varying highp ivec2 vKind;  // dress, share of the tree that is drawn (0..64)
void main(void){
 trCs=vec2(cos(world1.x),sin(world1.x));
 int id=int(world1.w+.5)+int(position.z+.5),from=int(world2.x+.5);ivec2 at=ivec2((id&255)<<2,id>>8);
 vec4 a=texelFetch(trCards,at,0),b=texelFetch(trCards,at+ivec2(1,0),0),c=texelFetch(trCards,at+ivec2(2,0),0),d=texelFetch(trCards,at+ivec2(3,0),0);
 float size=world0.w,on=float(id-from)<world2.y?1.:0.;
 vec3 eye=lkEye.xyz;
 float layer=floor(d.z),own=d.z-layer,turn=abs(c.w),high=d.w;bool kept=c.w<0.,hangs=c.w<-1.;if(hangs)turn-=1.;
 float worn=own<trSeason.z?trSeason.y:trSeason.x;if(layer>${CELL['bloom-a']-1}.5&&layer<${CELL['bloom-b']}.5)layer+=worn;bool rosy=world2.w>5.5&&world2.w<6.5&&worn>-.5;
 vec3 p=trTurn(vec3(a.x*world1.z,a.y,a.z*world1.z))*size;p.y+=world1.y;
 float t=lkWind.w,gust=.35+lkWind.z;
 p.xz+=trSway(p.y);
 // a bough moves slowly in itself, a leaf quickly
 float ph=own*6.283+world3.w,edge=length(a.xz)*.12;
 p+=vec3(lkWind.x,-.35,lkWind.y)*(sin(t*1.7+ph)+.5*sin(t*2.9+ph*2.3))*.020*size*gust*(.4+edge);
 vec2 push=trPush(world0.xyz+p,p.y);p.xz+=push;p.y-=dot(push,push)*.35;
 vec3 w=world0.xyz+p,look=trTurn(trWay(d.xy)),grow=trTurn(trWay(b.xy)),big=trTurn(trWay(b.zw)),sky=trTurn(trWay(c.xy));
 int fell=int(world3.w*.01);if(fell>0){int f=fell*4-4;mat4 m=mat4(trFell[f],trFell[f+1],trFell[f+2],trFell[f+3]);w=(m*vec4(w,1.)).xyz;look=mat3(m)*look;grow=mat3(m)*grow;sky=mat3(m)*sky;big=mat3(m)*big;}
 vec3 v=normalize(eye-w);
 // a bunch on the far side of its cushion is not drawn: one never sees it
 float facing=dot(look,v),seen=turn>.5&&!kept?smoothstep(-.58,-.22,facing):1.;
 vec3 face=normalize(mix(look*(facing<0.&&!hangs?(turn>.5&&!kept?0.:-1.):1.),v,turn));
 float flutter=kept?0.:sin(t*(4.2+3.*own)+ph*3.)*(.03+.085*gust*lkWind.z);
 vec3 right=normalize(cross(grow,face)),up=turn<.3||kept?grow:cross(face,right);
 vec2 q=vec2(position.x+position.y*flutter,position.y-position.x*flutter)*(hangs?vec2(.86,1.):kept?vec2(1.):vec2(.84+.34*fract(own*7.3),1.12-.28*fract(own*13.7)));
 vec3 off=right*q.x+up*q.y;
 w+=off*(a.w*size*on*seen);
 // light: the bunch is a piece of a round cushion, so its light runs on over its edge; the crown as a whole is light towards the sun and above, dark below and behind
 vec3 nn=normalize(sky+off*(kept?.34:.62));float open=mix(1.,c.z,trOn.z),ndl=dot(nn,lkToward.xyz),sun=lkClouds(world0.xz+p.xz*.3),whole=dot(big,lkToward.xyz);
 // a fir is light and dark by tiers, not by halves: every fan lies in the shade of the one above it and comes out into the light at its end
 bool fir=world2.w>4.5&&world2.w<5.5;
 vLight.x=clamp(kept?.57+.43*ndl:.48+.52*ndl,0.,1.)*mix(.46,1.,open)*mix(fir?.80:.62,fir?1.05:1.10,smoothstep(-.75,.75,whole))*mix(.70,1.,sun)+(own-.5)*(kept?.20:.05)+(kept?(fir&&!hangs?position.y*.46-.20:position.y*.29-.15):0.);if(kept&&!hangs)vLight.x*=mix(.55,1.,smoothstep(-.30,.20,facing));
 float against=max(-dot(v,lkToward.xyz),0.);
 float gap=smoothstep(.50,.95,open)*(rosy?1.:smoothstep(.45,.85,fract(own*5.7)));
 vLight.y=trOn.x*sun*(against*against*(.22+.95*gap)+.10*smoothstep(-.1,-.7,ndl)*open);
 vLight.z=trOn.x*sun*smoothstep(.34,-.20,facing)*smoothstep(-.10,.5,ndl)*(.02+.50*against)*(kept?.3:1.);
 vLight.w=trOn.y*sun*smoothstep(.86-.10*lkOut.w,.99,dot(nn,normalize(v+lkToward.xyz)))*smoothstep(.0,.35,ndl)*(rosy?0.:kept?.35:.75+.5*lkOut.w);
 vCell=vec3(position.xy*.5+.5,layer);
 vAir=lkAirOf(w);
 vSky=mix(vec3(1.),clamp(lkSky(nn)/max(lkSkyA.rgb,vec3(.02)),vec3(.65),vec3(1.4)),.20*lkEye.w);
 if(rosy){vLight.x+=.05+.05*high;vSky=mix(vSky,vec3(1.),.75);}
 vTint=world3.xyz*(1.+(own-.5)*vec3(.10,.05,.08))*(rosy?mix(vec3(1.,.985,.985),vec3(1.02,1.01,1.),high):mix(vec3(.94,.98,1.03),vec3(1.03,1.01,.96),high));
 // what hangs right before the lens gives way by itself
 vKind=ivec2(int(world2.w+.5),int(world2.z*64.*smoothstep(.45,1.25,distance(eye,world0.xyz+p))+.5));
 gl_Position=viewProjection*vec4(w,1.);
}
`;

const PIXEL=`
// x: 0 as it stands, 1 only its depth, 2 the colour of the veil. y: 1 when the picture has several samples a pixel.
uniform highp vec2 trVeil;
// Shares of a tree (the change from one weight of its wood to the next, from the tree to its far picture) are taken by whole pixels, or finer, by samples of a pixel with a little of the eye's own grain.
bool trGone(int share){if(share>=64)return false;ivec2 p=ivec2(gl_FragCoord.xy)&3;int b=((p.x^p.y)&1)*8+(p.y&1)*4+(((p.x>>1)^(p.y>>1))&1)*2+((p.y>>1)&1);return share*16<=b*64+32;}
float trShare(int share){if(share>=64)return 1.;return clamp(float(share)/64.*1.06+(texelFetch(lkTile,ivec2(gl_FragCoord.xy)&255,0).a-.5)*.26-.03,0.,1.);}
// How much of this pixel is written. inside: how far within the leaf's outline it lies (0..1, .5 on the line).
float trCover(float inside,int share){
 if(trVeil.x>1.5){if(inside<.03)discard;return float(share)/64.;}
 if(trVeil.x>.5)share=64;
 if(trVeil.y>.5){float c=inside*trShare(share);if(c<.10)discard;return c;}
 if(inside<.5||trGone(share))discard;return 1.;
}
// The edge between two planes of paint: as sharp as the picture allows, from wherever one looks.
float trEdge(float at,float v,float w){return clamp((v-at)/w+.5,0.,1.);}
`;
export const leafFragment=light=>HEAD+`
varying highp vec3 vCell;varying highp vec4 vLight;varying highp vec4 vAir;varying mediump vec3 vTint;varying mediump vec3 vSky;flat varying highp ivec2 vKind;
uniform highp sampler2DArray trCells;
uniform highp vec3 trTones[${TONES*DRESSES}];
uniform highp vec4 trOn;
`+light+PIXEL+`
void main(void){
 vec4 q=texture(trCells,vCell);
 float cover=trCover(clamp((q.a-.5)/max(fwidth(q.a),.02)+.5,0.,1.),vKind.y);
 int k=vKind.x*${TONES};
 float t=vLight.x+(q.r-.54)*.42+(q.g-.5)*.20;
 vec3 c=mix(trTones[k]*vSky,trTones[k+1]*vSky,smoothstep(.06,.26,t));
 c=mix(c,trTones[k+2]*mix(vec3(1.),vSky,.3),smoothstep(.34,.52,t));
 c=mix(c,trTones[k+3],smoothstep(.58,.76,t));
 c*=.93+.14*q.r;
 // The sun behind the crown: a breath of it everywhere, and here and there one leaf that lets it through. Which leaf it is says its own number, never the edge of the picture: that would draw a bright line round every bunch.
 float alone=smoothstep(.62,.90,q.g)*smoothstep(1.,.50,q.b),thin=clamp(vLight.y*(vKind.x==6?.34:.13+.80*alone)+vLight.z*smoothstep(.45,.80,t)*.55,0.,1.);
 c=mix(c,trTones[k+4]*(.75+.45*q.r),thin);
 c=mix(c,trTones[k+3]*1.12+lkSun.rgb*.10,vLight.w*step(.62,q.g)*smoothstep(.50,.72,q.r));
 c*=vTint*(1.-.13*lkOut.w);
 gl_FragColor=vec4(lkShow(mix(c,vAir.rgb,vAir.a)),cover);
}
`;
// own: near the lens the wood has a depth of its own (woodFragment); it costs the chip its early test, so what is farther off goes without.
export const woodVertex=(light,own=false)=>HEAD+`
attribute vec3 position;   // which of the 20 points, which of the 6 patches
`+COMMON+light+`
uniform highp sampler2D trWood;
varying highp vec4 vBark;   // its own bark u, v; that of the wood it grows from
varying highp vec4 vAt;     // how much of its own it wears, open sky (below zero: the heart of a clump), thickness, height over the foot
varying highp vec3 vNormal;
varying highp vec4 vAir;
varying highp vec3 vPlace;
varying mediump vec4 vTint;
flat varying highp ivec4 vKind;  // dress, share that is drawn, bark, where it is cut (cm)
${own?'flat varying highp vec2 vDeep;':''}
void main(void){
 trCs=vec2(cos(world1.x),sin(world1.x));
 int id=int(world1.w+.5)+int(position.y+.5),pt=int(position.x+.5);ivec2 at=ivec2((id%17)*60+pt*3,id/17);
 vec4 a=texelFetch(trWood,at,0),b=texelFetch(trWood,at+ivec2(1,0),0),c=texelFetch(trWood,at+ivec2(2,0),0);
 float size=world0.w,girth=abs(world2.y);
 // how wide the crown is and how thick the stem are told apart: near the axis the stem's number counts
 float broad=mix(girth,world1.z,smoothstep(.55,2.2,length(a.xz)));
 float knee=(int(world2.w+.5)&15)==${CELL['bark-fir']-CELL['bark-oak']}?.9:1.4;vec3 p=trTurn(vec3(a.x*broad,a.y,a.z*broad))*size;p.y+=trLift(a.y,knee);
 p.xz+=trSway(max(p.y,0.));
 // (where she stands in it the leaves are pushed aside, and their dark heart ducks under them)
 if(world2.y<0.){vec2 u=trPush(world0.xyz+p,p.y);p.xz+=u;if(a.w<0.)p.y*=1.-.80*smoothstep(.04,.45,length(u)/max(trWho.w,.1));}
 vec3 w=world0.xyz+p;
 vNormal=trTurn(trWay(b.xy));int fell=int(world3.w*.01);if(fell>0){int f=fell*4-4;mat4 m=mat4(trFell[f],trFell[f+1],trFell[f+2],trFell[f+3]);w=(m*vec4(w,1.)).xyz;vNormal=mat3(m)*vNormal;}vPlace=w;
 // bark keeps its measure in metres: a tree half as big shows half as much of it, a stem twice as thick has it round it once more
 float rise=trLift(a.y,knee)*${(1/BARK_HIGH).toFixed(3)},round=max(1.,floor(size*girth+.5));
 vBark=b.z>50.?vec4(b.zw,b.zw):vec4(b.z*round,b.w*size+rise,c.x*round,c.y*size+rise);
 vAt=vec4(c.z,a.w,c.w*size*broad,p.y);
 vAir=lkAirOf(w);
 vTint=vec4(world3.xyz,lkClouds(world0.xz));
 int kind=int(world2.w+.5);vKind=ivec4(kind>>4,int(world2.z*64.+.5),kind&15,int(floor(world2.x*100.+.5)));
${own?` // depth = x + y / distance, as this view reckons it
 vec4 zs=vec4(viewProjection[0].z,viewProjection[1].z,viewProjection[2].z,viewProjection[3].z),ws=vec4(viewProjection[0].w,viewProjection[1].w,viewProjection[2].w,viewProjection[3].w);
 vDeep.x=dot(zs.xyz,ws.xyz)/dot(ws.xyz,ws.xyz);vDeep.y=zs.w-vDeep.x*ws.w;`:''}
 gl_Position=viewProjection*vec4(w,1.);
}
`;
export const woodFragment=(light,own=false)=>HEAD+`
varying highp vec4 vBark;varying highp vec4 vAt;varying highp vec3 vNormal;varying highp vec4 vAir;varying highp vec3 vPlace;varying mediump vec4 vTint;flat varying highp ivec4 vKind;${own?'flat varying highp vec2 vDeep;':''}
uniform highp sampler2DArray trCells;
uniform highp vec3 trTones[${TONES*DRESSES}];
uniform highp vec3 trBarks[${5*BARKS+5}];
uniform highp vec4 trOn;
uniform highp vec4 lkWind;
`+light+PIXEL+`
// what a slope across and along the bark means in the world: how its two numbers run over the picture says which way they go on the surface
vec3 trSlope(vec3 n,vec3 px,vec3 py,vec2 ux,vec2 uy,vec2 s){vec3 a=cross(py,n),b=cross(n,px),T=a*ux.x+b*uy.x,B=a*ux.y+b*uy.y;return (T*s.x+B*s.y)*inversesqrt(max(max(dot(T,T),dot(B,B)),1e-24));}
void main(void){
 float tall=vAt.w;if(vKind.w<0?int(tall*100.)<-vKind.w:vKind.w>0&&int(tall*100.)>vKind.w)discard;
 vec3 n=normalize(vNormal),c,eye=lkEye.xyz-vPlace;float away=length(eye),cover;
${own?` // A bunch of leaves is a flat picture: a limb that runs through it would be cut off by a straight line, like a sawn stump. So the wood in a crown lies up to a hand's breadth deeper than it is, in spots of the size and shape
 // of leaves: at the cut the leaves lie over it one by one. Above everyone's head only, and not at a joint.
 float back=mix(.13,.36,smoothstep(.05,.18,vAt.z))*smoothstep(2.0,2.9,tall)*smoothstep(.90,1.,vAt.x)*smoothstep(.030,.060,vAt.z)*smoothstep(.42,.58,texture(trCells,vec3(vPlace.xy*1.3+vPlace.z*vec2(1.07,.53),${CELL.leaves}.)).r);
 gl_FragDepth=back>.004?.5+.5*(vDeep.x+vDeep.y*gl_FragCoord.w/(1.+back*gl_FragCoord.w)):gl_FragCoord.z;`:''}
 if(vAt.y<0.){
  // the heart of a clump: leaves deep in the crown
  vec4 q=texture(trCells,vec3(vBark.xy,${CELL.leaves}.));float rim=abs(dot(n,eye/away));cover=trCover(trEdge(0.,rim*2.1+.12-q.g,.08),vKind.y);
  float t=clamp(.5+.5*dot(n,lkToward.xyz),0.,1.)*.40*mix(.5,1.,-vAt.y)+(q.r-.5)*.85+(q.g-.5)*.16;int k=vKind.x*${TONES};
  vec3 s=mix(vec3(1.),clamp(lkSky(n)/max(lkSkyA.rgb,vec3(.02)),vec3(.65),vec3(1.4)),.20*lkEye.w);
  c=mix(trTones[k]*s,trTones[k+1]*s,smoothstep(.20,.36,t));c=mix(c,trTones[k+2],smoothstep(.52,.68,t)*.6*vTint.w)*vTint.xyz;
 }else{
  cover=trCover(1.,vKind.y);
  float own=clamp(vAt.x,0.,1.),layer=float(${CELL['bark-oak']}+vKind.z);bool cut=vBark.x>50.,aged=vKind.z==${CELL['bark-cherry']-CELL['bark-oak']}||vKind.z==${CELL['bark-birch']-CELL['bark-oak']};
  float open=mix(1.,vAt.y,trOn.z),more=step(1.5,trOn.w),grain=mod(trOn.w,2.),slim=smoothstep(.010,.045,vAt.z);
  vec3 px=dFdx(vPlace),py=dFdy(vPlace);vec4 ux=dFdx(vBark),uy=dFdy(vBark);
  float cloud=texture2D(lkTile,vPlace.xz*.21+vPlace.y*vec2(.31,.23)).r,tuft=texture2D(lkTile,vPlace.xy*.83+vPlace.z*vec2(.61,.37)).r,wool=texture2D(lkTile,vPlace.xy*2.3+vPlace.z*vec2(1.7,1.1)).r;
  // R tone (above .75: what is of another colour), G height (0 the ground of a furrow), B A its slope across and along. The same bark from another place takes turns with it, so that nothing is seen twice within
  // reach of the eye, and one goes over into the other along the furrows; the feet of cherries and birches wear old, torn bark instead.
  vec4 q=texture(trCells,vec3(vBark.xy,cut?${CELL.rings}.:layer)),q2=texture(trCells,vec3(aged?vBark.xy:vBark.xy*vec2(-1.,1.)+vec2(.37,.61),aged?${CELL['bark-old']}.:layer)),q3=texture(trCells,vec3(vBark.zw,layer));
  if(!aged)q2.b=1.-q2.b;
  float other=aged?1.-smoothstep(.30,1.10,tall+(cloud-.5)*.9):smoothstep(.40,.60,cloud);other=cut?0.:smoothstep(.34,.66,other+(q2.g-q.g)*.36*step(.01,other)*step(other,.99));q=mix(q,q2,other);
  // over a fork the bark of what carries it runs over into that of the limb
  vec3 bump=trSlope(n,px,py,ux.xy,uy.xy,q.ba*2.-1.)*own+trSlope(n,px,py,ux.zw,uy.zw,q3.ba*2.-1.)*(1.-own);float joint=1.-own;q=mix(q3,q,own);
  if(cut){bump=vec3(0.);q.g=.8;q.r=min(q.r,.74);}
  if(grain<.5){q=vec4(.5,.75,.5,.5);bump=vec3(0.);}
  vec3 nb=normalize(n-bump*1.7*more*slim);float ndl=dot(nb,lkToward.xyz),round_=dot(n,lkToward.xyz);
  // The shade of the crown comes down over a metre and a half, broken by leaves; no line runs across the stem.
  float leaf=texture2D(lkTile,vBark.xy*vec2(.22,.30)+lkWind.xy*sin(lkWind.w*.6)*.010).r,lit=smoothstep(.30,.86,open+(leaf-.5)*.42)*mix(1.,vTint.w,.8);
  float t=clamp(.46+.40*ndl+.14*round_,0.,1.)+(min(q.r,.72)-.5)*.30+(q.g-.6)*.10;
  // On smooth bark, where no ridge breaks it, the line between light and shade is broken as a brush would do it: level bands on a cherry and a birch, clouds on a beech.
  bool smooth_=aged||vKind.z==${CELL['bark-beech']-CELL['bark-oak']};
  if(smooth_)t+=(1.-other*float(aged))*more*slim*((texture2D(lkTile,aged?vBark.xy*vec2(.16,.95)+.31:vBark.xy*vec2(.55,.60)).r-.5)*.34+(tuft-.5)*.10+(wool-.5)*.10);
  t=mix(min(t,.56),t,lit)*mix(.80,1.,open);
  float w=max(fwidth(t)*1.2,.06)+joint*.16;int k=vKind.z*5;
  vec3 s=mix(vec3(1.),clamp(lkSky(n)/max(lkSkyA.rgb,vec3(.02)),vec3(.70),vec3(1.3)),.22*lkEye.w),deep=trBarks[k]*s;
  // three planes of paint, cool in the shade and warm in the light; then what is of another colour, and the furrows as drawn lines
  c=mix(trBarks[k+1]*s,trBarks[k+2]*mix(vec3(1.),s,.4),trEdge(.38,t,w));c=mix(c,trBarks[k+3],trEdge(.71,t,w)*.85*lit);
  c*=1.+(min(q.r,.72)-.5)*.30;
  float mark=smoothstep(.73,.79,q.r)*slim;c=mix(c,trBarks[k+4]*(.62+.55*clamp(t,0.,1.)),mark*.85);
  float line=1.-trEdge(.26,q.g,max(fwidth(q.g)*1.2,.10));c=mix(c,deep,line*slim*.84*smoothstep(46.,14.,away));if(cut)c*=vec3(1.22,1.02,.80);
  // deep in the crown the wood stands in the light its leaves let through: it takes something of their shade (not under blossom: that would make it violet; within a fir it is all but lost in the dark)
  int w0=vKind.x*${TONES};if(vKind.x!=6)c=mix(c,mix(trTones[w0],trTones[w0+1],.55)*s*vTint.xyz,smoothstep(.58,.36,vAt.y)*trOn.z*(vKind.x==5?.86:mix(vKind.x==2?.10:.20,vKind.x==2?.20:.46,smoothstep(6.,20.,away))));
  // Moss on the side away from the sun: olive, brown-green in the shade. It creeps up in the clefts, a yard high at the most, and closes over the ridges only near the foot; its edge is soft everywhere.
  // Over the last hand's breadths the foot takes the colour of the ground it stands in. (Both stand after the barks in trBarks.)
  float side=smoothstep(.25,-.80,dot(normalize(n.xz+vec2(.0001)),normalize(lkToward.xz+vec2(.0001))));
  // (what lies level, a root or a fallen stem, wears it on top)
  side=max(side,smoothstep(.30,.85,n.y)*(1.-smoothstep(.9,1.3,tall)));
  float moss=side*(1.-smoothstep(-.05,1.20,tall+(cloud-.5)*.35))*grain*slim,grown=moss*1.05+(.62-q.g)*.62*step(.02,moss)+(wool-.5)*.16;int m=${5*BARKS};
  c=mix(c,mix(mix(trBarks[m+1],trBarks[m+2],smoothstep(.35,.65,wool)),trBarks[m+3],smoothstep(.50,.72,t)*lit*.6)*mix(vec3(1.),s,.5)*mix(.72,1.,q.g),smoothstep(.34,.80,grown)*.80);
  c=mix(c,trBarks[m+4]*s*mix(.80,1.08,tuft),(1.-smoothstep(-.04,.22,tall+(tuft-.5)*.12))*.66);
  // no two stems have quite the same tone
  c*=mix(vec3(1.),vTint.xyz,.6)*mix(.74,1.,smoothstep(0.,.60,open))*(1.-.24*lkOut.w);
  // smooth or wet bark takes one soft light, drawn out along the grain: silk on a cherry, a breath of it on beech and birch
  float shine=trOn.y*vTint.w*smoothstep(.930-.05*lkOut.w,.990,dot(nb,normalize(eye/away+lkToward.xyz)))*open*lit*(1.-mark);
  c+=trBarks[k+3]*shine*(lkOut.w+(vKind.z==${CELL['bark-cherry']-CELL['bark-oak']}?.34*(1.-other):vKind.z==${CELL['bark-beech']-CELL['bark-oak']}||vKind.z==${CELL['bark-birch']-CELL['bark-oak']}?.14:.05));
 }
 gl_FragColor=vec4(lkShow(mix(c,vAir.rgb,vAir.a)),cover);
}
`;
// ---- the far tree. Its picture holds no colour: r the band of light its leaves lie in (above .5) or its wood (below), g its outline; and, half as fine, the way each place looks. So it is lit by the hour as the tree is.
export const farVertex=light=>HEAD+`
attribute vec3 position;   // -1..1 across, 0..1 up
`+COMMON+light+`
// here world1: its turn, how far it is lifted, floor(100*girth)+wide/2, share; world2: half its width, its top (m at size 1), where its picture begins (texels; the third holds x, the fourth y + 4096*(bark + 16*dress + 32*its texels from top to bottom))
uniform highp vec4 trPage;  // -, 1/width, 1/height of the page, height under the foot that is in the picture (m)
varying highp vec4 vUv;     // place in the picture, height over the foot (share of its top), half width
varying highp vec4 vAir;varying mediump vec4 vTint;varying mediump vec3 vSkyA;varying highp vec3 vRay;
flat varying highp ivec3 vKind;flat varying highp vec4 vBox;
void main(void){
 trCs=vec2(cos(world1.x),sin(world1.x));
 float size=world0.w,wide=fract(world1.z)*2.,girth=floor(world1.z)*.01,top=world2.y,h=mix(-trPage.w,top,position.y),code=floor(world2.w/4096.),y0=world2.w-code*4096.,tall=floor(code/256.);code-=tall*256.;tall*=8.;
 vec2 to=lkEye.xz-world0.xz;to/=max(length(to),.01);
 vec3 p=vec3(to.y,0.,-to.x)*(position.x*world2.x*wide*size);p.y=h*size+trLift(h,1.4);p.xz+=trSway(max(p.y,0.));
 vec3 w=world0.xyz+p;float px=tall/(top+trPage.w);
 // half a texel inside its own box: no neighbour bleeds in
 vUv=vec4(world2.z+(position.x*.5+.5)*(world2.x*2.*px-1.)+.5,y0+(1.-position.y)*(tall-1.)+.5,h/top,position.x);vUv.xy*=trPage.yz;
 vBox=vec4(girth/max(wide,.1),(world2.z+world2.x*px)*trPage.y,world2.x*px*trPage.y,world1.x);
 vAir=lkAirOf(w);vTint=vec4(world3.xyz,lkClouds(world0.xz));vRay=lkEye.xyz-w;
 int kind=int(code+.5);vKind=ivec3(kind>>4,kind&15,int(world1.w*64.+.5));
 gl_Position=viewProjection*vec4(w,1.);
}
`;
export const farFragment=light=>HEAD+`
varying highp vec4 vUv;varying highp vec4 vAir;varying mediump vec4 vTint;varying highp vec3 vRay;flat varying highp ivec3 vKind;flat varying highp vec4 vBox;
uniform highp sampler2D trFar;uniform highp sampler2D trFarWay;
uniform highp vec3 trTones[${TONES*DRESSES}];
uniform highp vec3 trBarks[${5*BARKS+5}];
uniform highp vec4 trOn;
uniform highp vec4 trSeason;
`+light+PIXEL+`
vec3 trWay(vec2 o){vec3 n=vec3(o.x,1.-abs(o.x)-abs(o.y),o.y);float under=max(-n.y,0.);n.x+=n.x>=0.?-under:under;n.z+=n.z>=0.?-under:under;return normalize(n);}
void main(void){
 // the stem is as thick as this tree's own (its girth), the crown as wide as it is
 vec2 uv=vUv.xy;float low=1.-smoothstep(.16,.34,vUv.z);uv.x=vBox.y+clamp((uv.x-vBox.y)/mix(1.,vBox.x,low),-vBox.z,vBox.z);
 vec2 q=texture2D(trFar,uv).rg;float cover=trCover(trEdge(.5,q.g,max(fwidth(q.g),.10)),vKind.z);
 vec3 n=trWay(texture2D(trFarWay,uv).rg*2.-1.);float cs=cos(vBox.w),sn=sin(vBox.w);n=vec3(n.x*cs+n.z*sn,n.y,-n.x*sn+n.z*cs);
 float ndl=dot(n,lkToward.xyz),sun=vTint.w;vec3 c,s=mix(vec3(1.),clamp(lkSky(n)/max(lkSkyA.rgb,vec3(.02)),vec3(.65),vec3(1.4)),.20*lkEye.w);
 if(q.r>.5){
  int k=vKind.x*${TONES};bool rosy=vKind.x==6&&(trSeason.z>.5?trSeason.y:trSeason.x)>-.5;float own=mix(.70,(q.r-.5)*2.,mix(.45,1.,trOn.z))*(vKind.x==5?.90:.955),high=clamp((vUv.z-.35)*1.6,0.,1.);   // (measured against the near trees)
  float t=clamp(.48+.52*ndl,0.,1.)*mix(.62,1.10,smoothstep(-.75,.75,ndl))*own*1.62*mix(.70,1.,sun)+(rosy?.05+.05*high:0.);if(rosy)s=mix(s,vec3(1.),.75);
  c=mix(trTones[k]*s,trTones[k+1]*s,smoothstep(.06,.26,t));c=mix(c,trTones[k+2]*mix(vec3(1.),s,.3),smoothstep(.34,.52,t));c=mix(c,trTones[k+3],smoothstep(.58,.76,t));
  float against=max(-dot(normalize(vRay),lkToward.xyz),0.);c=mix(c,trTones[k+4],clamp(trOn.x*sun*against*against*(.16+.42*own),0.,1.));
  c*=vTint.xyz*(rosy?mix(vec3(1.,.985,.985),vec3(1.02,1.01,1.),high):mix(vec3(.94,.98,1.03),vec3(1.03,1.01,.96),high))*(1.-.13*lkOut.w);
 }else{
  int k=vKind.y*5;float own=mix(.80,1.-q.r*2.,mix(.4,1.,trOn.z)),t=clamp(.46+.54*ndl,0.,1.)*(.30+.72*own);
  c=mix(trBarks[k+1]*s,trBarks[k+2]*mix(vec3(1.),s,.4),trEdge(.38,t,.12));c=mix(c,trBarks[k+3],trEdge(.71,t,.12)*.80)*mix(.72,1.,own)*(1.-.24*lkOut.w);
 }
 gl_FragColor=vec4(lkShow(mix(c,vAir.rgb,vAir.a)),cover);
}
`;
