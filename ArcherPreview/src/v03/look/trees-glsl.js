// The shaders of all trees, bushes, ferns and logs. Three programs: leaves (cards), wood (stems, limbs, twigs, the dark hearts of the clumps) and the far tree (one picture of the same tree, from the side one sees).
// A drawing is made of small blocks: one instance is 32 bunches of leaves, or 6 patches of wood, of one tree. What a bunch or a patch is lies in two float
// textures; the instance says which tree and where it stands. So every tree of a map, of whatever kind, goes in three draws.
// A tree never changes its form with distance: near and in the middle all its bunches are drawn at their own size; far off (trees-draw.js FAR_PIXELS) its picture takes over, by a dissolve of equal size.
// A tree that stands before the eye is drawn as a veil: first its depth alone, then its colour once over it, so that only the nearest leaf counts and the whole tree is one even glaze (trVeil).
// The light comes from sky-glsl.js (one light for the whole land); the tones of a crown are its own paint, laid out in trees-dress.js.
// Winter (lkSnow, sky-light.js): broad-leaved trees wear their second list, sprays of bare twigs (trees-winter.js), instead of leaves. Snow lies on what looks up: limbs, forks, stumps, the wind side of a stem's foot and the fans of the firs are the ground's own snow
// (ground-snow-glsl.js); a twig or a bough carries it as a white line above its dark one, which is the same picture looked at a little lower down.
import {CELL} from './trees-grow.js';
import {BARK_HIGH} from './trees-wood.js';
import {CARDS_CUT,CUT_GLSL,ROOT} from './trees-cut.js';
import {SNOW_GLSL} from './ground-snow-glsl.js';
import {fastOn} from '../../fast-switch.js';
const foliageVs=()=>fastOn('foliagevs');
export const LEAF_BLOCK=32,WOOD_BLOCK=6,TONES=5,DRESSES=12,BARKS=7;
// Steps of the far card from its foot to its top (it is raised and sways as the tree does).
export const FAR_STEPS=8;
// The row of tones that dry leaves wear in winter (trees-dress.js DRESS: litter).
const WITHERED=10,CHERRY_TWIG=11;   // (… and the twigs of a cherry, which stands bare in autumn already: its own row is that of its leaves)
// Who stands bare: how 0: nobody, 1: the cherries alone (autumn), 2: every tree and bush that sheds its leaves (winter).
const BARE=`bool trSheds(float dress){return dress<4.5||dress>5.5&&dress<7.5||dress>8.5&&dress<9.5;}
float trBare(float dress,float how){return how>1.5?(trSheds(dress)?1.:0.):how>.5&&dress>5.5&&dress<6.5?1.:0.;}
`;

const COMMON=`
attribute vec4 world0;   // foot of the tree (world), size
attribute vec4 world1;   // its turn, how far the crown is lifted (m), how wide, number of the first bunch or patch
attribute vec4 world2;   // leaves: how many of this block there are, girth of the stem, share that is drawn, dress (16 more: this is what it wears in winter) | wood: where it is cut (m; above zero only what is below stays, under zero only what is above), girth (below zero: it bends aside), share, bark + 16*dress + 256*(how far its limbs run out into a point 0..15, + 16*at which radius)
attribute vec4 world3;   // its own tint, phase
uniform highp mat4 viewProjection;
uniform highp vec4 lkWind; // x,z: way and strength, z: gust, w: clock
uniform highp vec4 trOn;   // scatter, rough, ao, noise+2*normal
uniform highp vec4 trFell[16]; // the ones that were felled: how they lie (a tree's phase carries a hundred for each)
uniform highp vec4 trSeason; // cherries: how many cells on from the blossom they wore (x) and wear now (y; 0: in bloom, -2: leaves); z: how many of the bunches have turned already (0..1); w: how bare they were before + 4 * how bare they are now
`+BARE+`// A loaded bough sinks, most at its end.
float trSink(vec2 xz){return .024*lkSnow.x*dot(xz,xz);}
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
// cut: the four corners of a card stand close round its picture (trees-cut.js) instead of round everything.
export const leafVertex=(light,cut=CARDS_CUT)=>HEAD+`
attribute vec3 position;   // which corner (0 to 3; of a whole card: -1 or 1 across and up), which of the 32
`+light+SNOW_GLSL+COMMON+(cut?CUT_GLSL:'')+`
uniform highp sampler2D trCards;
varying highp vec3 vCell;
varying highp vec4 vLight;  // band of light, light through the leaf, rim, glint of its wax | twigs, and boughs under snow: band of light, how far the picture is moved for what lies on it 2, how much lies there
varying highp vec4 vAir;
varying mediump vec3 vTint;
varying mediump vec3 vSky;
varying mediump vec3 vWhite;     // the snow on it, as it is lit here
flat varying highp ivec2 vKind;  // dress, share of the tree that is drawn (0..64)
vec3 trSky(vec3 n){return clamp(lkSky(n)/max(lkSkyA.rgb,vec3(.02)),vec3(.65),vec3(1.4));}
vec2 trLit;vec3 trSnowy(vec3 n){n=normalize(n*.55+vec3(0.,.75,0.));return lkSnowLight(n,dot(n,lkToward.xyz)-lkToward.y,0.,trLit.x,trLit.y);}
void main(void){
${foliageVs()?' if(position.z>=world2.x-.5){gl_Position=vec4(2.,2.,2.,1.);return;}\n':''} trCs=vec2(cos(world1.x),sin(world1.x));
 int id=int(world1.w+.5)+int(position.z+.5);ivec2 at=ivec2((id&255)<<2,id>>8);
 vec4 a=texelFetch(trCards,at,0),b=texelFetch(trCards,at+ivec2(1,0),0),c=texelFetch(trCards,at+ivec2(2,0),0),d=texelFetch(trCards,at+ivec2(3,0),0);
 float size=world0.w,on=position.z<world2.x-.5?1.:0.;bool wintry=world2.w>15.5;float dress=wintry?world2.w-16.:world2.w;
 vec3 eye=lkEye.xyz;
 float layer=floor(d.z),own=d.z-layer,turn=abs(c.w),high=d.w;bool kept=c.w<0.,hangs=c.w<-1.,twig=layer>${CELL.twigs-1}.5,fir=dress>4.5&&dress<5.5;if(hangs)turn-=1.;
 // leaves or bare twigs: one bunch after the other changes when the season does
 {float how=own<trSeason.z?floor(trSeason.w*.25):mod(trSeason.w,4.);if(trSheds(dress)){float bare=trBare(dress,how);on*=wintry?bare:1.-bare;}
  // (what a cherry has kept in autumn is gone in winter)
  if(wintry&&!twig&&dress>5.5&&dress<6.5&&how>1.5)on=0.;}
${foliageVs()?' if(on<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}\n':''} float worn=own<trSeason.z?trSeason.y:trSeason.x;if(layer>${CELL['bloom-a']-1}.5&&layer<${CELL['bloom-b']}.5)layer+=worn;${cut?`int nth=int(position.x+.5);
 // (a card that stays whole: a spray is narrow at its root already, and snow lies above the outline of a fan)
 bool one=twig||fir&&lkSnow.x>0.;vec2 me=one&&!twig?vec2(nth==1||nth==2?1.:-1.,nth>1?1.:-1.):trCorner(int(layer+.5),nth);`:'vec2 me=position.xy;'}bool rosy=!wintry&&dress>5.5&&dress<6.5&&worn>-.5;
 // (a spray of twigs has its place at its root, and its root on a limb: it goes where the wood goes, woodVertex)
 float broad=wintry?mix(world2.y,world1.z,smoothstep(.55,2.2,length(a.xz))):world1.z;
 vec3 p=trTurn(vec3(a.x*broad,a.y,a.z*broad))*size;p.y+=wintry?trLift(a.y,1.4):world1.y;if(fir)p.y-=trSink(a.xz)*size;
 float t=lkWind.w,gust=.35+lkWind.z;
 p.xz+=trSway(max(p.y,0.));
 // a bough moves slowly in itself, a leaf quickly
 float ph=own*6.283+world3.w,edge=length(a.xz)*.12,tip=twig?me.y*.5+.5:1.;
 p+=tip*vec3(lkWind.x,-.35,lkWind.y)*(sin(t*1.7+ph)+.5*sin(t*2.9+ph*2.3))*.020*size*gust*(.4+edge);
 vec2 push=trPush(world0.xyz+p,p.y);p.xz+=push;p.y-=dot(push,push)*.35;
 vec3 w=world0.xyz+p,look=trTurn(trWay(d.xy)),grow=trTurn(trWay(b.xy)-vec3(0.,fir&&!hangs?.16*lkSnow.x:0.,0.)),big=trTurn(trWay(b.zw)),sky=trTurn(trWay(c.xy));
 int fell=int(world3.w*.01);if(fell>0){int f=fell*4-4;mat4 m=mat4(trFell[f],trFell[f+1],trFell[f+2],trFell[f+3]);w=(m*vec4(w,1.)).xyz;look=mat3(m)*look;grow=mat3(m)*grow;sky=mat3(m)*sky;big=mat3(m)*big;}
 vec3 v=normalize(eye-w);
 // a bunch on the far side of its cushion is not drawn: one never sees it
 float facing=dot(look,v),seen=turn>.5&&!kept?smoothstep(-.58,-.22,facing):1.;
${foliageVs()?' if(!twig&&seen<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}\n':''} vec3 face=normalize(mix(look*(facing<0.&&!hangs?(turn>.5&&!kept?0.:-1.):1.),v,turn));
 float flutter=kept?0.:sin(t*(4.2+3.*own)+ph*3.)*(.03+.085*gust*lkWind.z);
 vec3 right=normalize(cross(grow,face)),up=turn<.3||kept?grow:cross(face,right);
 if(twig){
  // It never turns to the eye: a flat thing like a feather, only a little less thin when one looks along it; its root stays where it is, its tip shivers.
  seen=1.;face=normalize(look+v*(facing*1.4));right=normalize(cross(grow,face));up=grow;flutter=0.;kept=false;
 }
 // where the way up lies in the picture: what is seen so far below a place stands under it, and carries what lies there
 vec2 lies=vec2(0.);if(lkSnow.x>0.&&(twig||fir)){float half_=max(a.w*size,.05),deep=twig?min(lkSnow.y*.34,.032):min(lkSnow.y*1.1,.10)+.10*half_;lies=vec2((twig&&own<=.5?-right.y:right.y)/(twig?turn:1.),up.y)*(deep/(2.*half_));}
 vec2 wide=hangs?vec2(.86,1.):kept?vec2(1.):vec2(.84+.34*fract(own*7.3),1.12-.28*fract(own*13.7));
 // (a spray is narrow at its root, as its picture is; its tip shivers)
 float slim=twig?${ROOT.toFixed(2)}:1.,side=(own>.5?1.:-1.)*turn,shiver=twig?sin(t*(2.3+1.9*own)+ph*2.)*(.006+.030*gust*lkWind.z):0.;
${cut?` vec2 q=twig?vec2(side*me.x+(me.y*.5+.5)*shiver,me.y+1.):vec2(me.x+me.y*flutter,me.y-me.x*flutter)*wide;
 // The light is reckoned where the whole card has its corners and laid between them as the chip lays it over its two triangles: a card that is cut is as light and as dark as a whole one, dot by dot.
 // share: how much of the first of them (left, below), of the third (right, above) and of the one on this side of the diagonal counts here.
 float much=kept?.34:.62;vec3 share=vec3(1.,0.,0.);mat3 nn;
 if(one){nn[0]=normalize(sky+(right*q.x+up*q.y)*much);nn[1]=nn[2]=nn[0];}
 else{
  float rise=me.y*.5+.5;bool low=nth<2;if(low){share.y=rise;share.z=.5*(1.+me.x)-rise;share.x=1.-share.y-share.z;}else{share.x=1.-rise;share.y=.5*(1.+me.x);share.z=rise-share.y;}
  vec2 beside=low?vec2(1.,-1.):vec2(-1.,1.),q0=vec2(-1.-flutter,-1.+flutter)*wide,q2=vec2(beside.x+beside.y*flutter,beside.y-beside.x*flutter)*wide;
  nn[0]=normalize(sky+(right*q0.x+up*q0.y)*much);nn[1]=normalize(sky-(right*q0.x+up*q0.y)*much);nn[2]=normalize(sky+(right*q2.x+up*q2.y)*much);
 }`:` if(twig)me.x*=mix(slim,1.,me.y*.5+.5);
 vec2 q=twig?vec2(side*me.x+(me.y*.5+.5)*shiver,me.y+1.):vec2(me.x+me.y*flutter,me.y-me.x*flutter)*wide;
 vec3 nn=normalize(sky+(right*q.x+up*q.y)*(kept?.34:.62));`}
 w+=(right*q.x+up*q.y)*(a.w*size*on*seen);
 // light: the bunch is a piece of a round cushion, so its light runs on over its edge; the crown as a whole is light towards the sun and above, dark below and behind
 // (l, h: how far each of the corners looks towards the light, and towards half way between light and eye)
 ${cut?'vec3':'float'} l=${cut?'lkToward.xyz*nn':'dot(nn,lkToward.xyz)'},h=${cut?'normalize(v+lkToward.xyz)*nn':'dot(nn,normalize(v+lkToward.xyz))'};float open=mix(1.,c.z,trOn.z),sun=lkClouds(world0.xz+p.xz*.3),whole=dot(big,lkToward.xyz);
 // a fir is light and dark by tiers, not by halves: every fan lies in the shade of the one above it and comes out into the light at its end
 vLight.x=${cut?'dot(share,':'('}clamp(kept?.57+.43*l:.48+.52*l,0.,1.))*mix(.46,1.,open)*mix(fir?.80:.62,fir?1.05:1.10,smoothstep(-.75,.75,whole))*mix(.70,1.,sun)+(own-.5)*(kept?.20:.05)+(kept?(fir&&!hangs?me.y*.46-.20:me.y*.29-.15):0.);if(kept&&!hangs)vLight.x*=mix(.55,1.,smoothstep(-.30,.20,facing));
 float against=max(-dot(v,lkToward.xyz),0.);
 float gap=smoothstep(.50,.95,open)*(rosy?1.:smoothstep(.45,.85,fract(own*5.7)));
 vLight.y=trOn.x*sun*(against*against*(.22+.95*gap)+.10*${cut?'dot(share,':'('}smoothstep(-.1,-.7,l))*open);
 vLight.z=trOn.x*sun*smoothstep(.34,-.20,facing)*${cut?'dot(share,':'('}smoothstep(-.10,.5,l))*(.02+.50*against)*(kept?.3:1.);
 vLight.w=trOn.y*sun*${cut?'dot(share,':'('}smoothstep(.86-.10*lkOut.w,.99,h)*smoothstep(.0,.35,l))*(rosy?0.:kept?.35:.75+.5*lkOut.w);
 vCell=vec3(me*.5+.5,layer+own*.4);
 vAir=lkAirOf(w);
 vSky=mix(vec3(1.),${cut?'one?trSky(nn[0]):trSky(nn[0])*share.x+trSky(nn[1])*share.y+trSky(nn[2])*share.z':'trSky(nn)'},.20*lkEye.w);
 if(rosy){vLight.x+=.05+.05*high;vSky=mix(vSky,vec3(1.),.75);}
 vWhite=vec3(0.);
 if(twig)vLight=vec4(${cut?'dot(share,':'('}clamp(.50+.40*l,0.,1.))*mix(.66,1.,open)*mix(.72,1.,sun)+(own-.5)*.16,0.,0.,0.);
 if(lkSnow.x>0.&&(twig||fir)){
  vLight.yz=lies;
  trLit=vec2(sun*mix(.55,1.,open),mix(.6,1.,open));vWhite=trSnowy(${cut?'nn[0]':'nn'});
  // twigs: what one sees of it from above; boughs: how much there is on this one
  vLight.w=twig?smoothstep(.15,.75,v.y)*abs(face.y)*.7:hangs?-.80-(c.z<.2?9.:0.):-.10+.26*smoothstep(-.1,.7,look.y)+.45*(c.z-.75)+(own-.5)*.20;
 }
 vTint=world3.xyz*(1.+(own-.5)*vec3(.10,.05,.08))*(rosy?mix(vec3(1.,.985,.985),vec3(1.02,1.01,1.),high):mix(vec3(.94,.98,1.03),vec3(1.03,1.01,.96),high));
 // what hangs right before the lens gives way by itself
 bool cherry=dress>5.5&&dress<6.5;vKind=ivec2(cherry&&twig?${CHERRY_TWIG}:wintry&&!twig&&!cherry?${WITHERED}:int(dress+.5),int(world2.z*64.*smoothstep(.45,1.25,distance(eye,world0.xyz+p))+.5));
 gl_Position=viewProjection*vec4(w,1.);
}
`;

const PIXEL=`
// How a pale round stem stands in the light, whatever the hour: darker away from the side it comes from (sun or shut sky), one soft step broken by the brush
float trRound(vec3 n,float brush){return mix(.60,1.08,smoothstep(-.34,.60,dot(n,normalize(vec3(lkToward.x,.30,lkToward.z)))+brush));}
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
// The same for what is only lines (twigs): there is no outline, only how much of the pixel they cover. From afar they are a veil, and its share has to be right between two steps of the samples: the eye's own grain decides.
float trLace(float c,int share){
 if(c<.015)discard;   // (nothing there: no need to ask the grain)
 if(trVeil.x>1.5){if(c<.04)discard;return c*float(share)/64.;}
 if(trVeil.x>.5)share=64;
 c+=(texelFetch(lkTile,ivec2(gl_FragCoord.xy)&255,0).a-.5)*(trVeil.y>.5?.22:.8)*step(.015,c);
 if(trVeil.y>.5){c*=trShare(share);if(c<.10)discard;return min(c,1.);}
 if(c<.5||trGone(share))discard;return 1.;
}
// The edge between two planes of paint: as sharp as the picture allows, from wherever one looks.
float trEdge(float at,float v,float w){return clamp((v-at)/w+.5,0.,1.);}
`;
export const leafFragment=light=>HEAD+`
varying highp vec3 vCell;varying highp vec4 vLight;varying highp vec4 vAir;varying mediump vec3 vTint;varying mediump vec3 vSky;varying mediump vec3 vWhite;flat varying highp ivec2 vKind;
uniform highp sampler2DArray trCells;
uniform highp vec3 trTones[${TONES*DRESSES}];
uniform highp vec4 trOn;
`+light+SNOW_GLSL+PIXEL+`
void main(void){
 vec4 q=texture(trCells,vCell);int k=vKind.x*${TONES};
 if(vCell.z>${CELL.twigs-1}.5){
  // (without snow the bare line has to be seen against the sky alone: a little stronger and darker)
  float plain=1.-smoothstep(.05,.40,lkSnow.x),line=min(q.a*mix(1.35,1.70,plain),1.),snow=0.;
  if(lkSnow.x>0.){float over=texture(trCells,vec3(vCell.xy-vLight.yz,vCell.z)).a*1.35;snow=clamp(max(over-line*.55,0.)*smoothstep(.02,.22,lkSnow.x)*1.25+line*vLight.w,0.,1.);}
  float all=min(line*(1.-vLight.w*.5)+snow,1.),cover=trLace(all,vKind.y),t=vLight.x+(q.r-.5)*.5-.13*plain;
  vec3 c=mix(trTones[k+1]*vSky,trTones[k+2]*mix(vec3(1.),vSky,.4),smoothstep(.30,.50,t));c=mix(c,trTones[k+3],smoothstep(.62,.86,t));c=mix(c,trTones[k+4],smoothstep(.78,.90,q.g)*.8);
  c*=vTint*(1.-.18*lkOut.w);c=mix(c,vWhite,snow/max(all,.001));
  gl_FragColor=vec4(lkShow(mix(c,vAir.rgb,vAir.a)),cover);return;
 }
 float inside=clamp((q.a-.5)/max(fwidth(q.a),.02)+.5,0.,1.),lies=0.,under=0.;bool laden=vKind.x==5&&lkSnow.x>0.;
 if(laden){
  // Snow on a bough: it lies above the needles by its own height, leaves the lowest of them free, breaks open where it is thin; its lower side is blue.
  float over=texture(trCells,vec3(vCell.xy-vLight.yz,vCell.z)).a,n=texture2D(lkTile,vCell.xy*vec2(.34,.52)+fract(vCell.z)*vec2(1.7,2.9)).r;
  lies=clamp((over-.5)/max(fwidth(over),.02)+.5,0.,1.)*smoothstep(-.10,.10,lkSnowMuch()*.80-.44+vLight.w+(n-.54)*2.1+(q.b-.5)*.35);under=smoothstep(.02,.20,q.a-over);inside=max(inside,lies);
 }
 float cover=trCover(inside,vKind.y);
 float t=vLight.x+(q.r-.54)*.42+(q.g-.5)*.20;
 vec3 c=mix(trTones[k]*vSky,trTones[k+1]*vSky,smoothstep(.06,.26,t));
 c=mix(c,trTones[k+2]*mix(vec3(1.),vSky,.3),smoothstep(.34,.52,t));
 c=mix(c,trTones[k+3],smoothstep(.58,.76,t));
 c*=.93+.14*q.r;
 // The sun behind the crown: a breath of it everywhere, and here and there one leaf that lets it through. Which leaf it is says its own number, never the edge of the picture: that would draw a bright line round every bunch.
 if(laden){c=mix(trTones[k]*vSky,c,.62);c=mix(c,vWhite*mix(vec3(1.),vec3(.52,.64,.86),under*.75),lies);c*=mix(vTint,vec3(1.),lies);gl_FragColor=vec4(lkShow(mix(c,vAir.rgb,vAir.a)),cover);return;}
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
`+light+COMMON+`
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
 int kind=int(world2.w+.5),tip=kind>>8;kind&=255;int dress=kind>>4;
 // Where the thinner wood is left out (it is farther off) a limb does not end like a sawn beam: it runs out into a point.
 if(tip>0){int at=tip>>4;float r=at==0?.030:at==1?.046:at==2?.060:.085;a.xyz-=trWay(b.xy)*c.w*(1.-smoothstep(r*.9,r*2.,c.w))*float(tip&15)/15.;}
 // how wide the crown is and how thick the stem are told apart: near the axis the stem's number counts
 float broad=mix(girth,world1.z,smoothstep(.55,2.2,length(a.xz)));
 float knee=(kind&15)==${CELL['bark-fir']-CELL['bark-oak']}?.9:1.4;vec3 p=trTurn(vec3(a.x*broad,a.y,a.z*broad))*size;p.y+=trLift(a.y,knee);
 float bare=mix(trBare(float(dress),mod(trSeason.w,4.)),trBare(float(dress),floor(trSeason.w*.25)),trSeason.z);if(dress==5&&a.y>.9)p.y-=trSink(a.xz)*size;
 p.xz+=trSway(max(p.y,0.));
 // (where she stands in it the leaves are pushed aside, and their dark heart ducks under them)
 if(world2.y<0.){vec2 u=trPush(world0.xyz+p,p.y);p.xz+=u;if(a.w<0.)p.y*=1.-.80*smoothstep(.04,.45,length(u)/max(trWho.w,.1));}
 // (what was the heart of a bush has fallen with its leaves; its few sticks stand among the twigs as part of them)
 if(a.w<0.||dress==7)p*=1.-bare;
 vec3 w=world0.xyz+p;
 vNormal=trTurn(trWay(b.xy));int fell=int(world3.w*.01);if(fell>0){int f=fell*4-4;mat4 m=mat4(trFell[f],trFell[f+1],trFell[f+2],trFell[f+3]);w=(m*vec4(w,1.)).xyz;vNormal=mat3(m)*vNormal;}
 // snow makes a limb thicker above, by its own height, but never by more than such a limb can carry
 if(lkSnow.x>0.&&a.w>=0.)w.y+=smoothstep(.12,.85,vNormal.y)*min(lkSnow.y*.80,c.w*size*broad*1.5+.003);vPlace=w;
 // bark keeps its measure in metres: a tree half as big shows half as much of it, a stem twice as thick has it round it once more
 float rise=trLift(a.y,knee)*${(1/BARK_HIGH).toFixed(3)},round=max(1.,floor(size*girth+.5));
 vBark=b.z>50.?vec4(b.zw,b.zw):vec4(b.z*round,b.w*size+rise,c.x*round,c.y*size+rise);
 vAt=vec4(c.z,a.w<0.?a.w:mix(a.w,max(a.w,.86*smoothstep(-.1,.9,a.y)+.10),bare),c.w*size*broad,p.y);
 vAir=lkAirOf(w);
 vTint=vec4(world3.xyz,lkClouds(world0.xz));
 vKind=ivec4(dress,int(world2.z*64.+.5),kind&15,int(floor(world2.x*100.+.5)));
${own?` // depth = x + y / distance, as this view reckons it
 vec4 zs=vec4(viewProjection[0].z,viewProjection[1].z,viewProjection[2].z,viewProjection[3].z),ws=vec4(viewProjection[0].w,viewProjection[1].w,viewProjection[2].w,viewProjection[3].w);
 vDeep.x=dot(zs.xyz,ws.xyz)/dot(ws.xyz,ws.xyz);vDeep.y=zs.w-vDeep.x*ws.w;`:''}
 gl_Position=viewProjection*vec4(w,1.);
}
`;
// lean (?fast-wood=0: not): the same picture, but no read that counts for nothing (a dot of a cherry's wood read 7.6 pictures, now 5.2, counted with the game's lens), and what says its own depth says as well that it only ever lies deeper:
// where a browser knows that word (EXT_conservative_depth, turned on in program-queue.js: the iPhone, most computers, one Android phone in ten) the chip keeps its early test and leaves out what is hidden.
// (One text for all of them, the start's list of programs compares letters. '# ifdef' with a gap, or Babylon answers the question itself.)
export const woodFragment=(light,own=false,lean=true)=>(own&&lean?'#extension GL_EXT_conservative_depth : enable\n':'')+HEAD+(own&&lean?'# ifdef GL_EXT_conservative_depth\nlayout(depth_greater) out highp float gl_FragDepth;\n# endif\n':'')+`
varying highp vec4 vBark;varying highp vec4 vAt;varying highp vec3 vNormal;varying highp vec4 vAir;varying highp vec3 vPlace;varying mediump vec4 vTint;flat varying highp ivec4 vKind;${own?'flat varying highp vec2 vDeep;':''}
uniform highp sampler2DArray trCells;
uniform highp vec3 trTones[${TONES*DRESSES}];
uniform highp vec3 trBarks[${5*BARKS+5}];
uniform highp vec4 trOn;
uniform highp vec4 lkWind;
uniform highp vec4 trSeason;
`+BARE+light+SNOW_GLSL+PIXEL+`
// what a slope across and along the bark means in the world: how its two numbers run over the picture says which way they go on the surface
vec3 trSlope(vec3 n,vec3 px,vec3 py,vec2 ux,vec2 uy,vec2 s){vec3 a=cross(py,n),b=cross(n,px),T=a*ux.x+b*uy.x,B=a*ux.y+b*uy.y;return (T*s.x+B*s.y)*inversesqrt(max(max(dot(T,T),dot(B,B)),1e-24));}
void main(void){
 float tall=vAt.w;if(vKind.w<0?int(tall*100.)<-vKind.w:vKind.w>0&&int(tall*100.)>vKind.w)discard;
 vec3 n=normalize(vNormal),c,eye=lkEye.xyz-vPlace;float away=length(eye),cover;
${own?` // A bunch of leaves is a flat picture: a limb that runs through it would be cut off by a straight line, like a sawn stump. So the wood in a crown lies up to a hand's breadth deeper than it is, in spots of the size and shape
 // of leaves: at the cut the leaves lie over it one by one. Above everyone's head only, and not at a joint.
${lean?` float back=mix(.13,.36,smoothstep(.05,.18,vAt.z))*smoothstep(2.0,2.9,tall)*smoothstep(.90,1.,vAt.x)*smoothstep(.030,.060,vAt.z)*(1.-trBare(float(vKind.x),floor(trSeason.w*.25)));vec3 ax=dFdx(vPlace),ay=dFdy(vPlace);
 if(back>.004)back*=smoothstep(.42,.58,textureGrad(trCells,vec3(vPlace.xy*1.3+vPlace.z*vec2(1.07,.53),${CELL.leaves}.),ax.xy*1.3+ax.z*vec2(1.07,.53),ay.xy*1.3+ay.z*vec2(1.07,.53)).r);
`:` float back=mix(.13,.36,smoothstep(.05,.18,vAt.z))*smoothstep(2.0,2.9,tall)*smoothstep(.90,1.,vAt.x)*smoothstep(.030,.060,vAt.z)*smoothstep(.42,.58,texture(trCells,vec3(vPlace.xy*1.3+vPlace.z*vec2(1.07,.53),${CELL.leaves}.)).r)*(1.-trBare(float(vKind.x),floor(trSeason.w*.25)));
`} gl_FragDepth=back>.004?.5+.5*(vDeep.x+vDeep.y*gl_FragCoord.w/(1.+back*gl_FragCoord.w)):gl_FragCoord.z;`:''}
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
${lean?`  // Every read only where it counts for something: a height at which no moss grows and no foot is stained needs no brush for them, bark that is not smooth none for its level bands.
  // (A read inside a question says itself how its place runs over the picture, or the chip would guess it from dots that did not ask; that may cost it more than an ordinary read. So only where the height decides: what kind of bark it is
  // is the same for all neighbours of a dot.)
  float cloud=.5,tuft=.5,wool=.5;bool smooth_=aged||vKind.z==${CELL['bark-beech']-CELL['bark-oak']},white_=lkSnow.x>0.;
  vec2 cloudAt=vPlace.xz*.21+vPlace.y*vec2(.31,.23),tuftAt=vPlace.xy*.83+vPlace.z*vec2(.61,.37),woolAt=vPlace.xy*2.3+vPlace.z*vec2(1.7,1.1);
  if(!aged)cloud=texture2D(lkTile,cloudAt).r;else if(tall<(white_?3.1:1.56))cloud=textureGrad(lkTile,cloudAt,px.xz*.21+px.y*vec2(.31,.23),py.xz*.21+py.y*vec2(.31,.23)).r;
  if(smooth_||white_)tuft=texture2D(lkTile,tuftAt).r;else if(tall<.29)tuft=textureGrad(lkTile,tuftAt,px.xy*.83+px.z*vec2(.61,.37),py.xy*.83+py.z*vec2(.61,.37)).r;
  if(smooth_)wool=texture2D(lkTile,woolAt).r;else if(tall<1.4)wool=textureGrad(lkTile,woolAt,px.xy*2.3+px.z*vec2(1.7,1.1),py.xy*2.3+py.z*vec2(1.7,1.1)).r;
`:`  float cloud=texture2D(lkTile,vPlace.xz*.21+vPlace.y*vec2(.31,.23)).r,tuft=texture2D(lkTile,vPlace.xy*.83+vPlace.z*vec2(.61,.37)).r,wool=texture2D(lkTile,vPlace.xy*2.3+vPlace.z*vec2(1.7,1.1)).r;
`}  // R tone (above .75: what is of another colour), G height (0 the ground of a furrow), B A its slope across and along. The same bark from another place takes turns with it, so that nothing is seen twice within
  // reach of the eye, and one goes over into the other along the furrows; the feet of cherries and birches wear old, torn bark instead.
${lean?`  vec4 q=texture(trCells,vec3(vBark.xy,cut?${CELL.rings}.:layer));
  float other=aged?1.-smoothstep(.30,1.10,tall+(cloud-.5)*.9):smoothstep(.40,.60,cloud);
  if(cut||other<.01)other=0.;
  else{
   vec2 way=vec2(aged?1.:-1.,1.);vec4 q2=textureGrad(trCells,vec3(aged?vBark.xy:vBark.xy*way+vec2(.37,.61),aged?${CELL['bark-old']}.:layer),ux.xy*way,uy.xy*way);if(!aged)q2.b=1.-q2.b;
   other=smoothstep(.34,.66,other+(q2.g-q.g)*.36*step(other,.99));q=mix(q,q2,other);
  }
`:`  vec4 q=texture(trCells,vec3(vBark.xy,cut?${CELL.rings}.:layer)),q2=texture(trCells,vec3(aged?vBark.xy:vBark.xy*vec2(-1.,1.)+vec2(.37,.61),aged?${CELL['bark-old']}.:layer)),q3=texture(trCells,vec3(vBark.zw,layer));
  if(!aged)q2.b=1.-q2.b;
  float other=aged?1.-smoothstep(.30,1.10,tall+(cloud-.5)*.9):smoothstep(.40,.60,cloud);other=cut?0.:smoothstep(.34,.66,other+(q2.g-q.g)*.36*step(.01,other)*step(other,.99));q=mix(q,q2,other);
`}  // over a fork the bark of what carries it runs over into that of the limb
${lean?`  vec3 bump=trSlope(n,px,py,ux.xy,uy.xy,q.ba*2.-1.);float joint=1.-own;
  if(own<1.){vec4 q3=textureGrad(trCells,vec3(vBark.zw,layer),ux.zw,uy.zw);bump=bump*own+trSlope(n,px,py,ux.zw,uy.zw,q3.ba*2.-1.)*(1.-own);q=mix(q3,q,own);}
`:`  vec3 bump=trSlope(n,px,py,ux.xy,uy.xy,q.ba*2.-1.)*own+trSlope(n,px,py,ux.zw,uy.zw,q3.ba*2.-1.)*(1.-own);float joint=1.-own;q=mix(q3,q,own);
`}  if(cut){bump=vec3(0.);q.g=.8;q.r=min(q.r,.74);}
  if(grain<.5){q=vec4(.5,.75,.5,.5);bump=vec3(0.);}
  vec3 nb=normalize(n-bump*1.7*more*slim);float ndl=dot(nb,lkToward.xyz),round_=dot(n,lkToward.xyz);
  // The shade of the crown comes down over a metre and a half, broken by leaves; no line runs across the stem.
  float leaf=texture2D(lkTile,vBark.xy*vec2(.22,.30)+lkWind.xy*sin(lkWind.w*.6)*.010).r,lit=smoothstep(.30,.86,open+(leaf-.5)*.42)*mix(1.,vTint.w,.8);
  float t=clamp(.46+.40*ndl+.14*round_,0.,1.)+(min(q.r,.72)-.5)*.30+(q.g-.6)*.10;
  // On smooth bark, where no ridge breaks it, the line between light and shade is broken as a brush would do it: level bands on a cherry and a birch, clouds on a beech.
${lean?'':`  bool smooth_=aged||vKind.z==${CELL['bark-beech']-CELL['bark-oak']};
`}  if(smooth_)t+=(1.-other*float(aged))*more*slim*((texture2D(lkTile,aged?vBark.xy*vec2(.16,.95)+.31:vBark.xy*vec2(.55,.60)).r-.5)*(aged?.34:.13)+(tuft-.5)*(aged?.10:.06)+(wool-.5)*(aged?.10:.05));
  t=mix(min(t,.56),t,lit)*mix(.80,1.,open);
  float w=max(fwidth(t)*1.2,aged||!smooth_?.06:.15)+joint*.16;int k=vKind.z*5;
  vec3 s=mix(vec3(1.),clamp(lkSky(n)/max(lkSkyA.rgb,vec3(.02)),vec3(.70),vec3(1.3)),.22*lkEye.w),deep=trBarks[k]*s;
  // three planes of paint, cool in the shade and warm in the light; then what is of another colour, and the furrows as drawn lines
  c=mix(trBarks[k+1]*s,trBarks[k+2]*mix(vec3(1.),s,.4),trEdge(.38,t,w));c=mix(c,trBarks[k+3],trEdge(.71,t,w)*.85*lit);
  c*=1.+(min(q.r,.72)-.5)*.30;
  float mark=smoothstep(.73,.79,q.r)*slim;c=mix(c,trBarks[k+4]*(.62+.55*clamp(t,0.,1.)),mark*.85);
  // A birch keeps its marks at every distance. In the bark's picture, made small, none of them are left, and thirty metres off three stems of one foot were a flat pale board (author's picture, 2026-12-30). From eight metres on
  // they are drawn by rule instead: a hand high, drawn out round the stem, every stem its own; and the stem is turned as something round, lighter to the side the light comes from, under a shut sky too.
  if(vKind.z==${CELL['bark-birch']-CELL['bark-oak']}&&!cut){
   float yon=smoothstep(8.,18.,away)*smoothstep(.015,.05,vAt.z)*grain;
   if(yon>0.){
    float fat=max(length(px),length(py)),m=0.;
    for(int i=0;i<2;i++){
     float far_=float(i),every=i==0?.56:.90;vec2 g=vec2(vBark.x+far_*.41,vBark.y*${BARK_HIGH}/every+far_*.63),id=floor(g),r=fract(g)-.5;
     float a=fract(sin(dot(id,vec2(12.9898,78.233))+far_)*43758.5453),b=fract(a*57.31),x=(r.x-(a-.5)*.34)/mix(.17,.48,b),f=fract(a*91.7),high=mix(.016,.076,f*f)/every,e=max(fat/every*.75,.004);
     if(a<.86&&abs(x)<1.)m=max(m,smoothstep(e,-e,abs(r.y-(b-.5)*.44)-high*(1.-x*x))*min(1.,high*2.8/e));
    }
    c=mix(c,trBarks[k+4]*(.85+.5*clamp(t,0.,1.)),m*.80*yon);
    c*=mix(1.,trRound(n,(wool-.5)*.22)*mix(.74,1.,smoothstep(.05,.55,abs(dot(n,eye/away)))),yon);
   }
  }
  // (once a cleft is thinner than a pixel its line would fall into dots, and the stem look spotted: from there on only its share of shade is left)
  float fine=smoothstep(.020,.006,max(length(px),length(py))),line=1.-trEdge(.26,q.g,max(fwidth(q.g)*1.2,.10));c=mix(c,deep,slim*mix((1.-q.g)*.34,line*.80,fine));if(cut)c*=vec3(1.22,1.02,.80);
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
  if(lkSnow.x>0.){
   // What lies on it: on limbs and stumps, deeper in a fork; blown against the foot of the stem on the side the wind comes from, ragged, caught in the furrows; and a low rim all round, where the snow of the ground ends.
   float blown=smoothstep(.25,.95,dot(n.xz,-normalize(lkWind.xy)))*(1.-smoothstep(.25,2.3,tall+(cloud-.5)*1.5))*smoothstep(.12,.70,lkSnow.x),
    rim=1.-smoothstep(.0,.10+.10*blown,tall-lkSnow.y+(tuft-.5)*.10);
   // (under a fir little has come down, and none of it lies round its stem)
   if(tall<1.){float sky=smoothstep(.22,.75,lkSnowSky(vPlace));rim*=sky;blown*=mix(.35,1.,sky);n.y-=.45*(1.-sky)*smoothstep(1.,.5,tall);}
   vec2 on=lkSnowOn(vPlace,n,mix(.72,1.,open),joint*.30+(q.g-.5)*.12);float stuck=max(smoothstep(.46,.70,blown*.80+(tuft-.5)*.62+(.55-q.g)*.45*slim),rim*step(.05,lkSnow.x));on=max(on,vec2(stuck,stuck*.7));
   if(on.x>.004)c=mix(c,lkSnowLit(vPlace,n,on,vTint.w*mix(.75,1.,lit),mix(.7,1.,open)),on.x);
  }
 }
 gl_FragColor=vec4(lkShow(mix(c,vAir.rgb,vAir.a)),cover);
}
`;
// ---- the far tree. Its picture holds no colour: r the band of light its leaves lie in (above .5) or its wood (below), g its outline; and, half as fine, the way each place looks. So it is lit by the hour as the tree is.
export const farVertex=light=>HEAD+`
attribute vec3 position;   // -1..1 across, 0..1 up
`+light+COMMON+`
// here world1: its turn, how far it is lifted, floor(100*girth)+wide/2, share; world2: half its width, its top (m at size 1), where its picture begins (texels; the third holds x, the fourth y + 4096*(bark + 16*dress + 32*its texels from top to bottom))
uniform highp vec4 trPage;  // how bare they stand on this page (trBare), 1/width, 1/height of the page, height under the foot that is in the picture (m)
varying highp vec4 vUv;     // place in the picture, height over the foot (share of its top), half width
varying highp vec4 vAir;varying mediump vec4 vTint;varying mediump vec3 vSkyA;varying highp vec3 vRay;
flat varying highp ivec4 vKind;flat varying highp vec4 vBox;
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
 int kind=int(code+.5);vKind=ivec4(kind>>4,kind&15,int(world1.w*64.+.5),int(trBare(float(kind>>4),trPage.x)+.5));
 gl_Position=viewProjection*vec4(w,1.);
}
`;
export const farFragment=light=>HEAD+`
varying highp vec4 vUv;varying highp vec4 vAir;varying mediump vec4 vTint;varying highp vec3 vRay;flat varying highp ivec4 vKind;flat varying highp vec4 vBox;
uniform highp sampler2D trFar;uniform highp sampler2D trFarWay;
uniform highp vec3 trTones[${TONES*DRESSES}];
uniform highp vec3 trBarks[${5*BARKS+5}];
uniform highp vec4 trOn;
uniform highp vec4 trSeason;
uniform highp vec4 trPage;
`+light+SNOW_GLSL+PIXEL+`
vec3 trWay(vec2 o){vec3 n=vec3(o.x,1.-abs(o.x)-abs(o.y),o.y);float under=max(-n.y,0.);n.x+=n.x>=0.?-under:under;n.z+=n.z>=0.?-under:under;return normalize(n);}
void main(void){
 // the stem is as thick as this tree's own (its girth), the crown as wide as it is
 vec2 uv=vUv.xy;float low=1.-smoothstep(.16,.34,vUv.z);uv.x=vBox.y+clamp((uv.x-vBox.y)/mix(1.,vBox.x,low),-vBox.z,vBox.z);
 // (a bare crown has no outline: its second number says how much of the place is covered. Snow makes it denser, most above.)
 vec2 q=texture2D(trFar,uv).rg;bool lace=vKind.w>0;
 vec3 n=trWay(texture2D(trFarWay,uv).rg*2.-1.);float cs=cos(vBox.w),sn=sin(vBox.w);n=vec3(n.x*cs+n.z*sn,n.y,-n.x*sn+n.z*cs);
 float cover,much=lkSnow.x>0.?min(lkSnowMuch(),1.3):0.,white=0.;if(lace){white=much*mix(.24,.62,smoothstep(-.25,.85,n.y));cover=trLace(mix(q.g*.58,q.g,smoothstep(.90,1.,q.g))*(1.+.35*white+.26*(1.-smoothstep(.05,.40,lkSnow.x))),vKind.z);}else cover=trCover(trEdge(.5,q.g,max(fwidth(q.g),.10)),vKind.z);
 float ndl=dot(n,lkToward.xyz),sun=vTint.w;vec3 c,s=mix(vec3(1.),clamp(lkSky(n)/max(lkSkyA.rgb,vec3(.02)),vec3(.65),vec3(1.4)),.20*lkEye.w);
 if(lace){
  // twigs in their winter tones, stem and limbs in those of their bark
  int k=(vKind.x==6?${CHERRY_TWIG}:vKind.x)*${TONES},b=vKind.y*5;float own=clamp(1.-q.r*2.,0.,1.),t=clamp(.50+.42*ndl,0.,1.)*(.42+.62*own)*mix(.75,1.,sun),stem=smoothstep(.93,1.,q.g);
  c=mix(mix(trTones[k+1]*s,trTones[k+2],smoothstep(.22,.42,t)),trTones[k+3],smoothstep(.52,.76,t));
  c=mix(c,mix(mix(trBarks[b+1]*s,trBarks[b+2]*mix(vec3(1.),s,.4),trEdge(.38,t,.12)),trBarks[b+3],trEdge(.66,t,.12)*.8),stem)*vTint.xyz*(1.-.18*lkOut.w);white*=1.-.8*stem;
 }else if(q.r>.5){
  int k=vKind.x*${TONES};bool rosy=vKind.x==6&&(trSeason.z>.5?trSeason.y:trSeason.x)>-.5;float own=mix(.70,min(1.,(q.r-.5)*(vKind.x==5&&trPage.x>1.5?4.:2.)),mix(.45,1.,trOn.z))*(vKind.x==5?.90:.955),high=clamp((vUv.z-.35)*1.6,0.,1.);   // (measured against the near trees)
  float t=clamp(.48+.52*ndl,0.,1.)*mix(.62,1.10,smoothstep(-.75,.75,ndl))*own*1.62*mix(.70,1.,sun)+(rosy?.05+.05*high:0.);if(rosy)s=mix(s,vec3(1.),.75);
  c=mix(trTones[k]*s,trTones[k+1]*s,smoothstep(.06,.26,t));c=mix(c,trTones[k+2]*mix(vec3(1.),s,.3),smoothstep(.34,.52,t));c=mix(c,trTones[k+3],smoothstep(.58,.76,t));
  float against=max(-dot(normalize(vRay),lkToward.xyz),0.);c=mix(c,trTones[k+4],clamp(trOn.x*sun*against*against*(.16+.42*own),0.,1.));
  c*=vTint.xyz*(rosy?mix(vec3(1.,.985,.985),vec3(1.02,1.01,1.),high):mix(vec3(.94,.98,1.03),vec3(1.03,1.01,.96),high))*(1.-.13*lkOut.w);
 }else{
  int k=vKind.y*5;float own=mix(.80,1.-q.r*2.,mix(.4,1.,trOn.z)),t=clamp(.46+.54*ndl,0.,1.)*(.30+.72*own);
  c=mix(trBarks[k+1]*s,trBarks[k+2]*mix(vec3(1.),s,.4),trEdge(.38,t,.12));c=mix(c,trBarks[k+3],trEdge(.71,t,.12)*.80)*mix(.72,1.,own)*(1.-.24*lkOut.w);
  // (a birch's marks and its round, as on the tree itself: woodFragment. Ten metres: as high as a birch is)
  if(vKind.y==${CELL['bark-birch']-CELL['bark-oak']}){
   float y=vUv.z*10./.56,row=floor(y),lane=floor((uv.x-vBox.y)/vBox.z*9.),a=fract(sin(dot(vec2(lane,row),vec2(12.9898,78.233)))*43758.5453),e=max(fwidth(y)*.75,.01),high=mix(.06,.14,fract(a*91.7));
   c=mix(c,trBarks[k+4]*(.85+.5*t),step(a,.72)*smoothstep(e,-e,abs(fract(y)-.5-(fract(a*57.31)-.5)*.44)-high)*min(1.,high*2.6/e)*.70)*trRound(n,0.);
  }
 }
 // snow: on a fir it lies where a bough comes out into the light, tier upon tier
 if(much>0.){
  // (the winter page says where it lies on a fir: the upper half of its light and shade)
  if(!lace&&q.r>.5)white=trPage.x>1.5?smoothstep(.72,.78,q.r)*smoothstep(.10,.45,lkSnow.x):0.;
  vec3 up=normalize(n*.55+vec3(0.,.75,0.));c=mix(c,lkSnowLight(up,dot(up,lkToward.xyz)-lkToward.y,0.,sun,mix(.7,1.,clamp((q.r-.5)*2.,0.,1.))),clamp(white,0.,1.));
 }
 gl_FragColor=vec4(lkShow(mix(c,vAir.rgb,vAir.a)),cover);
}
`;
