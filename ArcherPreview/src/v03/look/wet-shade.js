// What water does to the paint of a figure (0.4, 2026-12-30): one part for everybody who is drawn in our cel manner (character-style.js applyCharacterSurfaceStyle: hero, companions, villagers, foes, horse,
// animals), not one for each. How wet somebody is comes from wet-figures.js, what his shape does with water from wet-body.js; dry, nothing of this is asked and every pixel is as it was.
//
// As real things take water (the author, 13:45), in light steps and matt:
//   linen     single dark spots of a centimetre that spread within a second or two and flow together; from the shoulders it creeps down in tongues; two thirds of its light, fuller in colour, light and shade nearer to each other
//   wool      (dark cloth of the upper body, capes) drops stand on it as small lights first, then it takes them, half as fast as linen
//   leather   dark blotches with soft edges, a little sheen; metal takes nothing: drops stand and run
//   hair      darker, its band of light narrower and clearer; skin nearly unchanged: a few drops that run on face, neck and arms, nowhere else, and are gone in seconds
//   fur       darker, its tips together
// Drying, every place has its own time (wet.js). Now and then a thin run of water goes down a fold or a lock (wet-body.js `runs`, moved in wet-figures.js). Cloth stays as thick as it is: nobody is ever seen through it, and it
// does not cling (the shape is not touched at all).
//
// The noises stick to the body: they are asked at the place in the pose the model was built in, so that nothing swims over cloth while he moves.
// Price: 128 bytes in the buffer a figure has anyway, eight bytes a corner; while wet, one look into each of two pictures of 32x32x32 (150 KB each, one for all, made here by formula). The program is the same dry and wet:
// nothing is compiled when rain begins.
// Lifetime: the part lies on its material and goes with it; the pictures belong to the scene.
import {MaterialPluginBase} from '@babylonjs/core/Materials/materialPluginBase.js';
import {RawTexture3D} from '@babylonjs/core/Materials/Textures/rawTexture3D.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {setFigureOver} from '../../character-style.js';
import {WET,WHERE,SNOWY} from './wet.js';
import {meet,shapeOf} from './wet-figures.js';

export const GRAIN=32,TILE=3.1,CLOSE=14;   // the pictures' side; how often the noises lie on a metre (32 cm each), and the drops (7 cm each, turned so that they never lie in rows)
const TAU=Math.PI*2;
/** Four noises that close on themselves in all three directions. r: columns, nearly the same from top to bottom (how water runs down). g: threads, fine and upright. b: single round drops. a: patches of a hand's breadth. */
export function grain(n=GRAIN){
 let seed=20261230;const random=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
 const count=n*n*n,out=new Uint8Array(count*4),sum=new Float32Array(count);
 // adds values on a net of a x b x c cells with a smooth way between them, `share` of it
 const axis=cells=>{const at=new Int32Array(n),to=new Int32Array(n),k=new Float32Array(n);for(let i=0;i<n;i++){const v=i/n*cells,t=v-(v|0);at[i]=v|0;to[i]=((v|0)+1)%cells;k[i]=t*t*(3-2*t);}return {at,to,k};};
 const net=(a,b,c,share)=>{
  const v=new Float32Array(a*b*c);for(let i=0;i<v.length;i++)v[i]=random();const X=axis(a),Y=axis(b),Z=axis(c);
  for(let z=0,i=0;z<n;z++){const z0=Z.at[z]*b,z1=Z.to[z]*b,w=Z.k[z];for(let y=0;y<n;y++){const y0=Y.at[y],y1=Y.to[y],q=Y.k[y],r00=(z0+y0)*a,r01=(z0+y1)*a,r10=(z1+y0)*a,r11=(z1+y1)*a;for(let x=0;x<n;x++,i++){
   const p=X.at[x],o=X.to[x],u=X.k[x],e=v[r00+p]+(v[r00+o]-v[r00+p])*u,f=v[r01+p]+(v[r01+o]-v[r01+p])*u,g=v[r10+p]+(v[r10+o]-v[r10+p])*u,h=v[r11+p]+(v[r11+o]-v[r11+p])*u,j=e+(f-e)*q,l=g+(h-g)*q;sum[i]+=(j+(l-j)*w)*share;}}}
 };
 // the whole of 0..1 is used, evenly: a threshold at a half then takes half of him
 const bins=new Uint32Array(4097),even=k=>{let lo=Infinity,hi=-Infinity;for(let i=0;i<count;i++){if(sum[i]<lo)lo=sum[i];if(sum[i]>hi)hi=sum[i];}const f=4095/(hi-lo||1);bins.fill(0);for(let i=0;i<count;i++)bins[((sum[i]-lo)*f|0)+1]++;for(let i=1;i<bins.length;i++)bins[i]+=bins[i-1];for(let i=0;i<count;i++)out[i*4+k]=Math.round(bins[(sum[i]-lo)*f|0]/count*255);sum.fill(0);};
 net(4,1,4,.68);net(7,2,7,.32);even(0);net(13,3,13,.6);net(16,5,16,.4);even(1);net(3,2,3,.62);net(6,5,6,.38);even(3);
 // drops: round, each laid down where it is
 for(let d=0;d<120;d++){const x=random()*n,y=random()*n,z=random()*n,r=(.027+.020*random()*random())*n,strong=.55+.45*random(),far=Math.ceil(r*1.5);
  for(let k=-far;k<=far;k++)for(let j=-far;j<=far;j++)for(let i=-far;i<=far;i++){const X=Math.floor(x)+i,Y=Math.floor(y)+j,Z=Math.floor(z)+k,q=((X-x)**2+(Y-y)**2+(Z-z)**2)/(r*r);if(q>2.17)continue;const o=((((Z%n+n)%n)*n+(Y%n+n)%n)*n+(X%n+n)%n)*4+2;out[o]=Math.max(out[o],Math.round(255*strong*Math.max(0,Math.min(1,1.35-.62*q))));}}
 return out;
}
/** The drops that fall on cloth, in two layers: larger ones (r, g) and three times as many small ones (b, a). g, a: how far off the middle of the nearest drop a place is (0 .. 1, the farthest it ever grows to). r, b: when a drop
 *  is there (0 .. 3 times WHERE.reach, spread as drops come down), and a little later the farther out, steeply beyond its rim: so the number goes over smoothly from one drop to the next, and the rims are round, not stepped.
 *  What it is later by within a drop (LATER) the shader takes off again. So each spot has an age of its own, and new ones fall on old ones. */
export const LATER=.10;
export function fall(n=GRAIN){
 let seed=77031;const random=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
 const count=n*n*n,out=new Uint8Array(count*4),near=new Float32Array(count),when=new Float32Array(count);
 [[270,2.5,2.6],[820,1.75,1.0]].forEach(([many,least,more],layer)=>{near.fill(1);when.fill(3);for(let d=0;d<many;d++){
  const x=random()*n,y=random()*n,z=random()*n,wide=least+more*random()**3,t=Math.min(3,Math.pow(-Math.log(1-.995*random()),1/WHERE.curve)),far=Math.ceil(wide*1.6),X0=Math.floor(x),Y0=Math.floor(y),Z0=Math.floor(z);
  for(let k=-far;k<=far;k++)for(let j=-far;j<=far;j++){const Y=Y0+j,Z=Z0+k,side=(Y-y)*(Y-y)+(Z-z)*(Z-z);if(side>wide*wide*2.56)continue;const row=((Z%n+n)%n*n+(Y%n+n)%n)*n;for(let i=-far;i<=far;i++){const X=X0+i,l=Math.sqrt((X-x)*(X-x)+side)/wide;if(l>=1.6)continue;const o=row+(X%n+n)%n,v=t+(l<1?LATER*l*l:LATER+1.7*(l-1));if(l<near[o])near[o]=l;if(v<when[o])when[o]=v;}}}
  for(let i=0;i<count;i++){out[i*4+layer*2]=Math.round(when[i]*85);out[i*4+layer*2+1]=Math.round(near[i]*255);}});
 return out;
}
const pictures=new WeakMap();
function pictureOf(scene){let two=pictures.get(scene);if(two)return two;two=[['wet-grain',grain],['wet-fall',fall]].map(([name,make])=>{const t=new RawTexture3D(make(),GRAIN,GRAIN,GRAIN,Constants.TEXTUREFORMAT_RGBA,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);t.name=name;t.wrapU=t.wrapV=t.wrapR=Texture.WRAP_ADDRESSMODE;return t;});pictures.set(scene,two);return two;}

// ---- whose skin is what. From how much colour on (red over blue, as a share of the red) and from how bright on a pixel of him is skin; the hue between red and yellow is the same for all. Read off the painted sheets
// (look-lab/G1/palette.mjs). hard: his plates are metal. In the order in which they are asked; the last is for everybody else.
// Skin in the shade has more colour, hair in the shade has not: the darker, the more colour is asked for. Then: how far the hue may go to the red (Vivian's is nearly rose); 1 for who wears plates: what is grey on him is steel; and how much colour is enough for bare legs, and from how
// far down on (new Rika's under a short skirt, Elena's between hem and boots: cloth of theirs is as pale as they are). A new figure needs a row of his own if his skin is paler than the last row allows: look-lab/G1/skin.py prints the colours of his sheet.
const SKINS=[
 [/^elena-body/,.195,.70,1.03,0,.05,.80],[/^elena|apprentice/,.195,.70],[/^rika[-_]body/,.096,.80,1.03,1,.05,.46],[/^rika[-_]head/,.10,.75],[/^(joachim-body|village-guard)/,.27,.62,1.03,1],[/^rika/,.20,.80],[/^herbalist/,.215,.93],[/^fallen/,.05,.90],[/^(innkeeper|farmer)/,.36,.66],[/^(driver|tripo[_-]material[_-]a8347c6d)/,.33,.62],
 [/^tripo[_-]material[_-]f320c64c/,.03,.74,1.4],[/^tripo[_-]mat[_-]e3ca34a3/,.21,.70,1.03,1],[/^Hair[_-]Clean/,.21,.70],[/./,.27,.62],
];
// A sheet that lies over a face to let it blink and speak (living-face.js, face-sheet.js, face-line.js: "elena / lids"), and the old hero's face, which has a picture of its own, are face and nothing else. Skin does not
// change, so they may stay as they are: no edge can show.
export const FACE_NAMES=/ \/ (face|lids)|^(V6[_-]Face|Face[_-]Skin)/;
const lin=v=>Math.sqrt(v**2.2);   // the shader's own measure of brightness: the root of the light
const rows=new Map();
export function skinOf(name){let row=rows.get(name);if(!row){const [,c,v,red=1.03,steel=0,legs=0,from=0]=SKINS.find(r=>r[0].test(name));row=[1-(1-c)**1.1,lin(v),/[-_](head|face)(-painted-unlit)?$/.test(name)?1:0,red,steel,Math.round(from*100)+1-(1-legs)**1.1];rows.set(name,row);}return row;}

// Snow on him, as light that comes back of white light: where it lies thick, where it is thin.
const SNOW_FULL='vec3(.82,.85,.90)',SNOW_THIN='vec3(.70,.75,.83)';
const F=v=>{const s=String(+v.toFixed(5));return /[.e]/.test(s)?s:s+'.';};
const W=WHERE;
// vWetAt: the place in the noise; which run of water is near and how far along it (twice its number and metres). vWetWay: how far down, metres above the soles, 1 where drops may run over skin (face and neck, arms and
// hands; nowhere else, for nobody), how far off the run is. vWetMask: rain, fold, hem, tuck (wet-body.js).
const VERTEX_NAMES='attribute vec4 wetMask;attribute vec4 wetRun;varying highp vec4 vWetAt;varying highp vec4 vWetWay;varying mediump vec4 vWetMask;';
const VERTEX=`
 vWetAt=vec4(0.);vWetWay=vec4(0.);vWetMask=vec4(0.);
 if(wetState.x+wetState.y+wetState.z>0.){
  float wetUnit=abs(wetBody.x);vec3 wetP=vec3(position.x,position.y-wetBody.y,position.z)*wetUnit;
  float wetOut=max(0.,abs(wetP.x)-.115*wetBody.z),wetWay=(wetBody.z-wetP.y+wetOut)/max(wetBody.z,.1),wetFace=0.;
  // an arm held out from the shoulder hangs when he lives: what runs down runs along it
  float wetArm=smoothstep(0.,.07,wetOut)*step(.7*wetBody.z,wetP.y);
  #ifdef NORMAL
  wetFace=normal.y;
  #endif
  // no net read yet, or none to read (the buffer is not there: 0,0,0,1): by facing alone
  vec4 wetM=wetMask.w>.995?vec4(clamp(.42+.55*wetFace,.05,1.),.5,0.,.2):wetMask;
  if(wetBody.x<0.){wetWay=.34;wetP.y+=9.;wetArm=0.;wetM=vec4(.6,.5,0.,0.);}
  #ifdef UV1
  if(wetBody.w>2.5){float wetDown=(uv.y-wetBody.y)*wetBody.z;wetP=vec3(uv.x*wetBody.x,1.36-wetDown,0.);wetWay=.17+wetDown*.60;wetArm=0.;wetM=vec4(mix(.9,.45,smoothstep(0.,.35,wetDown)),.5,0.,.1);}
  #endif
  vWetWay=vec4(wetWay,wetP.y,max(1.-smoothstep(.160,.178,wetWay),smoothstep(.02,.05,wetOut)),wetRun.w>.5?1.:wetRun.x);
  vWetMask=wetM;vWetAt.xyz=mix(wetP,wetP.yxz,wetArm)*${F(TILE)};
  // fur: locks of a finger's breadth, long and hanging
  if(wetBody.w>.5&&wetBody.w<1.5)vWetAt.xyz*=vec3(2.1,.55,2.1)*1.3/max(1.3,wetBody.z);
  vWetAt.w=2.*floor(wetRun.z*12.75+.5)+1.275*wetRun.y;
 }
`;
const FRAGMENT_NAMES=`varying highp vec4 vWetAt;varying highp vec4 vWetWay;varying mediump vec4 vWetMask;uniform mediump sampler3D wetGrain;uniform mediump sampler3D wetFall;
float wetHash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// One drop on cloth, so many seconds after it fell, so far from its middle (wet.js dropAt)
float wetSpot(float age,float off,float thread){
 float wide=1.-${F(1-W.small)}/(1.+max(age,0.)*${F(W.grow)}),aged=smoothstep(${F(W.young)},${F(W.old)},age),rim=mix(${F(W.rim)},${F(W.soft)},aged);
 return smoothstep(0.,.12,age)*(1.-${F(W.fades)}*smoothstep(${F(W.young*.6)},${F(W.faded)},age))*(1.-${F(W.middle)}*off)*(1.-smoothstep(wide-rim,wide+.5*rim,off+${F(W.ragged)}*(thread-.5)*aged));
}
// Drops on skin: x beside, y down (metres), how many (0..1), the clock. Back: how much of a drop is here, its light, its shade, the trail it leaves.
vec4 wetDrops(vec2 p,float many,float clock){
 float col=floor(p.x*46.),own=wetHash(vec2(col,3.7));
 // each waits, then runs on a little way, faster at the end
 float t=clock*(.10+.16*own)+own*9.,step_=floor(t),run=fract(t);run=(step_+run*run*run)*.42;
 vec2 g=vec2(p.x*46.,p.y*24.-run-own*5.),id=floor(g),f=fract(g)-.5;float h=wetHash(id+vec2(.5,17.3)),k=wetHash(id.yx+vec2(5.1,.7));
 if(h>many)return vec4(0.);
 f-=vec2(k-.5,wetHash(id+9.2)-.5)*vec2(.44,.40);float r=.0020+.0020*k;vec2 q=f/vec2(46.,24.)/r;
 float trail=(1.-smoothstep(.16,.40,abs(q.x+.18*sin(q.y*.9+k*9.))))*smoothstep(-6.5-5.*k,-1.,q.y)*step(q.y,-.6);q.x*=q.y<0.?1.-.42*q.y:1.;q.y*=q.y<0.?.60:1.;
 float d=length(q);
 // light above at the left, shade along its lower rim
 return vec4(1.-smoothstep(.80,1.02,d),1.-smoothstep(.20,.44,length(q-vec2(-.26,-.22))),smoothstep(.25,.85,d)*smoothstep(-.35,.55,q.y),trail);
}`;
const FRAGMENT=`
 if(wetState.x+wetState.y+wetState.z>0.){
  // (how much snow lies on him goes with how far he has dried: 4 for each 250th)
  float wetSnow=floor(wetState.y*.25)*.004,wetDry=wetState.y-4.*floor(wetState.y*.25);vec4 wetD4=vec4(1.);
  if(wetState.x+wetSnow>0.)wetD4=texture(wetFall,mat3(0.,-.8,-.6,.8,.36,-.48,.6,-.48,.64)*vWetAt.xyz*${F(CLOSE/TILE)});
  vec4 wetN=texture(wetGrain,vWetAt.xyz);float wetPx=length(vec2(dFdx(vWetWay.y),dFdy(vWetWay.y)))+length(vec2(dFdx(vWetAt.x),dFdy(vWetAt.x)))*${F(1/TILE)};
  bool wetFur=wetBody.w>.5&&wetBody.w<1.5,wetThing=wetBody.x<0.;float wetHead=max(wetSkin.z,1.-smoothstep(.135,.160,vWetWay.x)),wetOwn=wetFur||wetThing?0.:1.;
  // ---- what it is, by its painted colour
  vec3 wetC=surfaceAlbedo,wetS=sqrt(max(wetC,0.));float wetRB=wetS.r-wetS.b,wetTint=wetRB/max(wetS.r,.02),wetHue=(wetS.r-wetS.g)/max(wetRB,.004);
  float wetLegs=floor(wetMore.w)*.01,wetPale=mix(wetSkin.x,fract(wetMore.w),step(.001,wetMore.w)*smoothstep(wetLegs,wetLegs+.02,vWetWay.x)*(1.-vWetWay.z)
   *(1.-step(.6,wetLegs)*max(smoothstep(.12,.22,vWetMask.x),smoothstep(.2,.5,vWetMask.z))*(1.-smoothstep(wetLegs+.05,wetLegs+.06,vWetWay.x))));   // (what no rain reaches down there is under the hem)
  float wetIsSkin=wetOwn*smoothstep(-.02,.02,wetTint-wetPale-.2*(1.-wetS.r))*smoothstep(wetSkin.y-.055,wetSkin.y+.055,wetS.r)*smoothstep(.34,.46,wetHue)*(1.-smoothstep(wetSkin.w,wetSkin.w+.1,wetHue));
  // the white of an eye and what is amber or red in it are not hair (auburn, between the two, is)
  float wetEye=wetFur?0.:wetHead*max(smoothstep(.90,.94,wetS.g)*(1.-smoothstep(.05,.09,abs(wetTint))),smoothstep(.54,.62,wetTint)*smoothstep(.45,.55,wetS.r)*(1.-smoothstep(.46,.54,wetHue)*(1.-smoothstep(.74,.84,wetHue))));
  float wetIsHair=wetFur?0.:wetHead*(1.-wetIsSkin)*(1.-wetEye),wetHide=wetOwn*(1.-wetHead)*(1.-wetIsSkin)*smoothstep(.22,.36,wetTint)*smoothstep(.40,.50,wetHue)*(1.-smoothstep(.50,.66,wetS.r));
  float wetSteel=wetMore.z*(1.-wetHead)*(1.-wetIsSkin)*(1.-smoothstep(.15,.20,wetTint))*smoothstep(-.14,-.08,wetTint)*smoothstep(.40,.48,wetS.r)*(1.-smoothstep(.73,.79,wetS.r));
  float wetWool=wetBody.w>2.5?1.:wetOwn*(1.-wetHead)*(1.-wetIsSkin)*(1.-wetHide)*(1.-wetSteel)*(1.-smoothstep(.62,.74,max(wetS.r,max(wetS.g,wetS.b))))*(1.-smoothstep(.40,.46,vWetWay.x))*(1.-vWetWay.z);
  // ---- how wet it is here (wet.js wetAt, the same numbers)
  float wetSlow=1.-.5*wetWool,wetTop=0.,wetLow=0.,wetDeep=max(0.,2.*vWetMask.y-1.),wetAge=-1.,wetAgeOf=-1.,wetOff=1.;
  if(wetState.x>0.){
   float wetR=wetState.x*wetSlow,wetT=wetR*${F(WET.soak)},wetQ=vWetMask.x*sqrt(vWetMask.x)+.0001,wetFine=wetT*wetQ,wetFar=smoothstep(.0035,.011,wetPx),wetSoft=max(wetHide,.85*wetIsHair);
   vec2 wetBorn=(wetD4.rb-${F(LATER/3)}*wetD4.ga*wetD4.ga)*${F(3*W.reach)}/wetQ;wetAge=wetT-wetBorn.y;wetAgeOf=wetT/wetSlow-wetBorn.y;wetOff=wetD4.a;
   float wetDrop=(1.-(1.-wetSpot(wetT-wetBorn.x,wetD4.g,wetN.g))*(1.-wetSpot(wetAge,wetD4.a,1.-wetN.g))*(1.-${F(W.damp)}*smoothstep(.6,9.,wetFine)));
   // too far off for single drops: as dark as they are together
   wetDrop=mix(wetDrop,.62*wetFine/(wetFine+4.),wetFar);
   // leather takes no spots, it darkens in soft blotches, hair in strands
   wetDrop=mix(wetDrop,smoothstep(-${F(W.blotch)},${F(W.blotch)},1.3*wetFine/(wetFine+5.)-mix(wetN.r,wetN.a,wetHide)),wetSoft);
   float wetG=wetState.x*(1.-.3*wetWool),wetDown=smoothstep(-${F(W.ahead)},${F(W.behind)},(wetG-${F(W.begin)})*${F(W.creep)}+${F(W.from)}-vWetWay.x+${F(W.tongue)}*(wetN.r-.5)+${F(W.more)}*(vWetMask.x-.42)-${F(W.inner)}*wetDeep-${F(W.under)}*smoothstep(.35,.85,vWetMask.w))*smoothstep(${F(W.begin-.09)},${F(W.begin+.13)},wetG);
   wetTop=(1.-(1.-wetDrop)*(1.-wetDown)*(1.-smoothstep(${F(W.through)},${F(W.done)},wetR-${F(W.cover)}*vWetMask.w)))*mix(${F(W.first)},1.,smoothstep(.25,.9,wetR));
   if(wetDry>0.){
    float wetGone=min(1.,wetDry*wetSlow),wetK=clamp(${F(W.dry)}+${F(W.below)}*vWetWay.x+${F(W.deep)}*(2.*vWetMask.y-1.)+${F(W.hem)}*vWetMask.z+${F(W.tuck)}*vWetMask.w-${F(W.open)}*(vWetMask.x-.42)+mix(${F(W.patch)},-.4,wetHide)*(wetN.a-.5)+${F(W.thread)}*(wetN.g-.5),${F(W.soonest)},${F(W.last)});
    wetTop*=(1.-smoothstep(wetK-${F(W.edge)},wetK+${F(W.edge)},wetGone*${F(W.end)}))*(1.-${F(W.pale)}*wetGone);
   }
  }
  if(wetState.z>0.){
   float wetLine=wetState.z+${F(W.up)}*(vWetMask.y-.5)+${F(W.rag)}*(wetN.r-.5)+${F(W.fine)}*(wetN.g-.5),wetK=clamp(${F(W.low)}+${F(W.lowHem)}*vWetMask.z+${F(W.lowFold)}*(2.*vWetMask.y-1.)+${F(W.lowUp)}*(1.-min(1.,vWetWay.y/wetState.z))+${F(W.lowPatch)}*(wetN.a-.5),.13,1.);
   wetLow=(1.-smoothstep(wetLine-${F(W.line)},wetLine+${F(W.line)},vWetWay.y))*mix(1.,${F(W.least)},smoothstep(wetLine-${F(W.fade)},wetLine,vWetWay.y))*(1.-smoothstep(wetK-${F(W.lowEdge)},wetK+${F(W.lowEdge)},wetMore.x*${F(W.end)}));
  }
  float wetHere=max(wetTop,wetLow);
  // ---- the paint
  // wet: less light comes back, from the folds least of all (light and shade come nearer to each other), and what does is fuller in colour
  vec3 wetD=wetC*max(pow(max(wetC,.0001),vec3(.27))*mix(.57,.60,wetIsHair),vec3(.49));wetD=max(mix(vec3(dot(wetD,vec3(.2126,.7152,.0722))),wetD,1.12),0.);wetD=mix(mix(wetD,wetC*.66,wetHide),wetC*.88,wetSteel);
  if(wetFur)wetD*=mix(.96,.77,smoothstep(.18,.82,wetN.g));
  if(wetThing)wetD=wetC*.90;
  wetD=mix(wetD,wetC,max(wetIsSkin,wetEye));vec3 wetNew=mix(wetC,wetD,wetHere);
  float wetTakes=1.-max(wetIsSkin,wetEye),wetSmall=1.-smoothstep(.0022,.0065,wetPx);
  // a run of water: a thin darker line with a small light at its head
  if(vWetWay.w<.5&&wetState.w>.02){
   float wetId=floor(vWetAt.w*.5),wetPos=wetId<4.?wetRuns0[int(wetId)]:wetId<8.?wetRuns1[int(wetId)-4]:wetId<12.?wetRuns2[int(wetId)-8]:wetId<13.?wetRuns3.x:-1.;
   if(wetPos>=0.){float wetB=wetPos-(vWetAt.w-2.*wetId),wetWide=max(.10,wetPx*34.),wetBead=(1.-smoothstep(wetWide*1.1,wetWide*2.0,vWetWay.w))*(1.-smoothstep(.0032,.0032+max(.003,wetPx),abs(wetB)));
    float wetTrail=(1.-smoothstep(wetWide*.6,wetWide*1.5,vWetWay.w))*smoothstep(-.001,.003,wetB)*exp(-max(wetB,0.)*6.);wetNew*=1.-.36*wetTrail*wetTakes;wetNew+=wetBead*wetTakes*(wetC*.60+.10);}
  }
  #ifdef NORMAL
  // lights: what the wet mirrors of the bright sky overhead, in one step
  float wetUp=reflect(-viewDirectionW,normalW).y;
  float wetBand=smoothstep(.46,.56,wetUp+.12*(wetN.g-.5))*(1.-smoothstep(.76,.88,wetUp+.08*(wetN.g-.5)))*wetIsHair*wetHere*(.40+.60*wetState.w);
  wetNew+=wetBand*(wetC*.50+.020);
  // drops that stand: on wool until it has taken them, on leather and metal as long as water runs (a light point with a dark foot)
  float wetStand=wetSmall*smoothstep(0.,.10,wetAgeOf)*max(wetWool*(1.-smoothstep(.2,2.4,wetAge)),wetState.w*max(max(wetHide,wetSteel),wetThing?1.:0.)*smoothstep(.15,.5,vWetMask.x));
  wetNew*=1.-.26*wetStand*smoothstep(.52,.36,wetOff)*smoothstep(.16,.32,wetOff);wetNew+=wetStand*(1.-smoothstep(.12,.30,wetOff))*(wetC*.42+.050);
  // soaked through it shines a very little where it faces the sky
  wetNew+=smoothstep(.62,.90,wetUp)*smoothstep(.85,1.1,wetState.x*wetSlow)*wetState.w*wetHere*wetOwn*(1.-wetHead)*(1.-wetIsSkin)*(wetC*.10+.006);
  #endif
  // a few drops that run over face, neck and arms, as far as they are large enough to be seen, and gone in seconds
  float wetNear=wetIsSkin*smoothstep(.10,.35,wetState.x)*wetState.w*wetState.w*vWetWay.z*(1.-smoothstep(.0018,.0036,wetPx));
  if(wetNear>.02){vec4 q=wetDrops(vec2(vWetAt.x*${F(1/TILE)},-vWetWay.y),.36*wetState.w,wetMore.y);wetNew=mix(wetNew,wetC*mix(vec3(1.10,1.12,1.13),vec3(.66,.58,.58),q.z),q.x*wetNear*.80);wetNew+=q.x*q.y*wetNear*.55+wetC*q.w*(1.-q.x)*wetNear*.10;}
  // ---- snow that lies on him (wet.js snowAt, the same numbers)
  if(wetSnow>0.){
   float wetFlat=.6;
   #ifdef NORMAL
   wetFlat=normalW.y;
   #endif
   float wetLies=wetSnow*smoothstep(${F(SNOWY.open)},${F(SNOWY.opens)},vWetMask.x)*smoothstep(${F(SNOWY.flat)},${F(SNOWY.flats)},wetFlat),wetSize=${F(SNOWY.flake)}+${F(SNOWY.grows)}*wetSnow,wetRim=${F(SNOWY.rim)}+wetPx*30.;
   vec2 wetFlakes=step(wetD4.rb-${F(LATER/3)}*wetD4.ga*wetD4.ga,vec2(wetLies*${F(SNOWY.taken)}))*(1.-smoothstep(vec2(wetSize-wetRim),vec2(wetSize+wetRim),wetD4.ga));
   float wetHeap=smoothstep(-${F(SNOWY.edge)},${F(SNOWY.edge)},wetLies*${F(SNOWY.heap)}-${F(SNOWY.least)}-${F(SNOWY.patch)}*(wetN.a-.5)-${F(SNOWY.thread)}*(wetN.g-.5)-${F(SNOWY.column)}*(wetN.r-.5));
   float wetWhite=max(wetHeap,mix(max(wetFlakes.x,wetFlakes.y),.30*wetLies,smoothstep(.0035,.011,wetPx)))*step(.0001,wetLies)*(1.-max(wetIsSkin,wetEye));
   // where it is thin and at its rim the cloth shows through a little, and it is bluer there
   wetNew=mix(wetNew,mix(${SNOW_THIN},${SNOW_FULL},wetHeap),wetWhite*(.80+.20*wetHeap));
  }
  surfaceAlbedo=wetNew;
 }
`;
const UNIFORMS=['wetState','wetBody','wetSkin','wetMore','wetRuns0','wetRuns1','wetRuns2','wetRuns3'],NO_RUNS=new Float32Array(16).fill(-1);
export class WetFigure extends MaterialPluginBase{
 constructor(material){super(material,'MoonforestWet',338,{MOONFOREST_WET:true},true,false);this.doNotSerialize=true;this.registerForExtraEvents=true;this.skin=skinOf(material.name);this.face=FACE_NAMES.test(material.name);this.gear=/harness|saddle|leather|tack/i.test(material.name);this._enable(true);}
 getClassName(){return 'MoonforestWetFigure';}
 getSamplers(samplers){samplers.push('wetGrain','wetFall');}
 getAttributes(attributes){attributes.push('wetMask','wetRun');}
 getUniforms(){return {ubo:UNIFORMS.map(name=>({name,size:4,type:'vec4'})),vertex:'uniform vec4 wetState;uniform vec4 wetBody;',fragment:UNIFORMS.map(name=>`uniform vec4 ${name};`).join('')};}
 bindForSubMesh(buffer,scene){const two=pictureOf(scene);buffer.setTexture('wetGrain',two[0]);buffer.setTexture('wetFall',two[1]);}
 hardBindForSubMesh(buffer,_scene,_engine,subMesh){
  const mesh=subMesh.getRenderingMesh(),who=this.face?null:meet(mesh);
  if(who===null){buffer.updateFloat4('wetState',0,0,0,0);return;}
  const s=who.shown;buffer.updateFloat4('wetState',s[0],s[1],s[2],s[3]);if(s[0]+s[1]+s[2]===0)return;
  const b=shapeOf(who,mesh),k=this.skin;buffer.updateFloat4('wetBody',b[0],b[1],b[2],this.gear?0:b[3]);buffer.updateFloat4('wetSkin',k[0],k[1],k[2],k[3]);buffer.updateFloat4('wetMore',s[4],s[5],k[4],k[5]);
  const r=who.heads??NO_RUNS;for(let i=0;i<4;i++)buffer.updateFloat4(UNIFORMS[4+i],r[i*4],r[i*4+1],r[i*4+2],r[i*4+3]);
 }
 getCustomCode(type){
  if(type==='vertex')return {CUSTOM_VERTEX_DEFINITIONS:VERTEX_NAMES,CUSTOM_VERTEX_MAIN_END:VERTEX};
  return type==='fragment'?{CUSTOM_FRAGMENT_DEFINITIONS:FRAGMENT_NAMES,CUSTOM_FRAGMENT_BEFORE_LIGHTS:FRAGMENT}:null;
 }
}
const worn=new WeakSet();
function over(material,mesh){
 if(worn.has(material)||/outline/i.test(mesh.name)||/outline/i.test(material.name)||!(mesh.getScene().getEngine().webGLVersion>=2))return;
 worn.add(material);new WetFigure(material);
}
/** Before the first figure is loaded: from then on everybody's paint can be wet. Not called in 0.3, nor with ?look=0: then no program has any of it. */
export function wearWet(on=true){setFigureOver(on?over:null);}
export const WET_TEXT=Object.freeze({vertex:VERTEX,fragment:FRAGMENT,names:FRAGMENT_NAMES});
