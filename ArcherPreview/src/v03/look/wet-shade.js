// What water does to the paint of a figure (0.4, 2026-12-30): one part for everybody who is drawn in our cel manner (character-style.js applyCharacterSurfaceStyle: hero, companions, villagers, foes, horse,
// animals), not one for each. How wet somebody is comes from wet-figures.js; dry, nothing of this is asked and every pixel is as it was.
//
// Light steps, no filter of gloss over the whole of him: cloth a quarter to a third darker and a little fuller in colour, with a soft darker line where the wet ends; hair darker with a broad calm band of light;
// leather and metal hardly darker, with two or three small lights as long as water runs on them; skin as good as unchanged, with a few drops that run on face, neck and arms, nowhere else; fur darker as a whole, its locks a little more and a little less. Cloth stays as thick as it is: nobody is
// ever seen through it, and it does not cling (the shape is not touched at all).
//
// The edge is ragged by one noise that sticks to the body: it is asked at the place in the pose the model was built in, so that nothing swims over cloth while he moves.
// Price: 64 bytes in the buffer a figure has anyway; while wet, one look into a picture of 32x32x32 (150 KB, one for all, made here by formula). The program is the same dry and wet: nothing is compiled when rain begins.
// Lifetime: the part lies on its material and goes with it; the picture belongs to the scene.
import {MaterialPluginBase} from '@babylonjs/core/Materials/materialPluginBase.js';
import {RawTexture3D} from '@babylonjs/core/Materials/Textures/rawTexture3D.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {setFigureOver} from '../../character-style.js';
import {WHERE} from './wet.js';
import {meet,shapeOf} from './wet-figures.js';

export const GRAIN=32,TILE=3.1;   // the picture's side; how often it lies on a metre (32 cm each)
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
const pictures=new WeakMap();
function picture(scene){let t=pictures.get(scene);if(t)return t;t=new RawTexture3D(grain(),GRAIN,GRAIN,GRAIN,Constants.TEXTUREFORMAT_RGBA,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);t.name='wet-grain';t.wrapU=t.wrapV=t.wrapR=Texture.WRAP_ADDRESSMODE;pictures.set(scene,t);return t;}

// ---- whose skin is what. From how much colour on (red over blue, as a share of the red) and from how bright on a pixel of him is skin; the hue between red and yellow is the same for all. Read off the painted sheets
// (look-lab/G1/palette.mjs). hard: his plates are metal. In the order in which they are asked; the last is for everybody else.
// Skin in the shade has more colour, hair in the shade has not: the darker, the more colour is asked for. Then: how far the hue may go to the red (Vivian's is nearly rose), and 1 for who wears plates: what is grey on him is steel.
const SKINS=[
 [/^elena|apprentice/,.195,.70],[/^rika-body/,.13,.80,1.03,1],[/^(joachim-body|village-guard)/,.27,.62,1.03,1],[/^rika/,.20,.80],[/^herbalist/,.215,.93],[/^fallen/,.05,.90],[/^(innkeeper|farmer)/,.36,.66],[/^(driver|tripo[_-]material[_-]a8347c6d)/,.33,.62],
 [/^tripo[_-]material[_-]f320c64c/,.03,.74,1.4],[/^tripo[_-]mat[_-]e3ca34a3/,.21,.70,1.03,1],[/^Hair[_-]Clean/,.21,.70],[/./,.27,.62],
];
// A sheet that lies over a face to let it blink and speak (living-face.js, face-sheet.js, face-line.js: "elena / lids"), and the old hero's face, which has a picture of its own, are face and nothing else. Skin does not
// change, so they may stay as they are: no edge can show.
export const FACE_NAMES=/ \/ (face|lids)|^(V6[_-]Face|Face[_-]Skin)/;
const lin=v=>Math.sqrt(v**2.2);   // the shader's own measure of brightness: the root of the light
const rows=new Map();
export function skinOf(name){let row=rows.get(name);if(!row){const [,c,v,red=1.03,steel=0]=SKINS.find(r=>r[0].test(name));row=[1-(1-c)**1.1,lin(v),/-(head|face)(-painted-unlit)?$/.test(name)?1:0,red,steel];rows.set(name,row);}return row;}

const F=v=>{const s=String(+v.toFixed(5));return /[.e]/.test(s)?s:s+'.';};
const W=WHERE;
// vWetAt: the place in the noise, how much it faces up. vWetWay: how far down, metres above the soles, the slow waves, how much sooner it dries (wet.js lowWave, thinOf).
// vWetBare: 1 where drops may run over skin: face and neck, arms and hands. Nowhere else, for nobody.
const VERTEX_NAMES='varying highp vec4 vWetAt;varying highp vec4 vWetWay;varying mediump float vWetBare;';
const VERTEX=`
 vWetAt=vec4(0.);vWetWay=vec4(0.);vWetBare=0.;
 if(wetState.x+wetState.z>0.){
  float wetUnit=abs(wetBody.x);vec3 wetP=vec3(position.x,position.y-wetBody.y,position.z)*wetUnit;
  float wetOut=max(0.,abs(wetP.x)-.115*wetBody.z),wetWay=(wetBody.z-wetP.y+wetOut)/max(wetBody.z,.1);
  // an arm held out from the shoulder hangs when he lives: what runs down runs along it
  float wetArm=smoothstep(0.,.07,wetOut)*step(.7*wetBody.z,wetP.y);
  if(wetBody.x<0.){wetWay=.34;wetP.y+=9.;wetArm=0.;}
  #ifdef UV1
  if(wetBody.w>2.5){float wetDown=(uv.y-wetBody.y)*wetBody.z;wetP=vec3(uv.x*wetBody.x,1.36-wetDown,0.);wetWay=.17+wetDown*.60;wetArm=0.;}
  #endif
  float wetFace=0.;
  #ifdef NORMAL
  wetFace=normal.y;
  #endif
  vWetWay=vec4(wetWay,wetP.y,.62*sin(11.3*wetP.x+1.9*wetP.y+6.1*wetP.z+1.2*sin(-5.1*wetP.x+2.2*wetP.y+8.3*wetP.z))+.38*sin(-7.9*wetP.x+3.1*wetP.y+10.3*wetP.z+2.1),
   .10*max(0.,wetFace)+.10*smoothstep(.02,.08,wetOut)*smoothstep(.44,.56,wetWay)*(1.-smoothstep(.62,.75,wetWay))+.09*smoothstep(.66,.79,wetWay)*(1.-smoothstep(.81,.92,wetWay))-.13*(1.-smoothstep(0.,.13,abs(wetWay-.405))));
  vWetAt.xyz=mix(wetP,wetP.yxz,wetArm)*${F(TILE)};
  // fur: locks of a finger's breadth, long and hanging
  if(wetBody.w>.5&&wetBody.w<1.5)vWetAt.xyz*=vec3(2.1,.55,2.1)*1.3/max(1.3,wetBody.z);
  vWetAt.w=wetFace;vWetBare=max(1.-smoothstep(.160,.178,wetWay),smoothstep(.02,.05,wetOut));
 }
`;
const FRAGMENT_NAMES=`varying highp vec4 vWetAt;varying highp vec4 vWetWay;varying mediump float vWetBare;uniform mediump sampler3D wetGrain;
float wetHash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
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
 if(wetState.x+wetState.z>0.){
  vec4 wetN=texture(wetGrain,vWetAt.xyz);float wetPx=length(vec2(dFdx(vWetWay.y),dFdy(vWetWay.y)))+length(vec2(dFdx(vWetAt.x),dFdy(vWetAt.x)))*${F(1/TILE)};
  bool wetFur=wetBody.w>.5&&wetBody.w<1.5;float wetHead=max(wetSkin.z,1.-smoothstep(.135,.160,vWetWay.x));
  // how wet it is here (wet.js wetAt, the same numbers)
  float wetTop=0.,wetLow=0.;
  if(wetState.x>0.){
   float wetAsk=max(${F(W.soft)},${F(W.start)}+${F(W.way)}*vWetWay.x-${F(W.up)}*vWetAt.w+${F(W.low)}*vWetWay.z);
   wetTop=smoothstep(wetAsk-${F(W.soft)},wetAsk+${F(W.soft)},wetState.x)*mix(${F(W.front)},1.,smoothstep(${F(W.rest)}+${F(W.late)}*vWetWay.x,${F(W.full)}+${F(W.late)}*vWetWay.x,wetState.x));
   if(wetState.x<${F(W.spotTo)})wetTop=max(wetTop,${F(W.spot)}*smoothstep(.45,.80,wetN.b)*smoothstep(0.,${F(W.spotUp)},wetState.x)*(1.-smoothstep(${F(W.spotFrom)},${F(W.spotTo)},wetState.x)));
   if(wetState.y>0.){float wetFrom=max(${F(W.edge)},min(${F(W.end-W.edge)},${F(W.first)}+${F(W.below)}*vWetWay.x+${F(W.hair)}*wetHead+${F(W.fold)}*(1.-smoothstep(.45,.85,dot(sqrt(max(surfaceAlbedo,0.)),vec3(.34))))-vWetWay.w+${F(W.wave)}*vWetWay.z));wetTop*=1.-smoothstep(wetFrom-${F(W.edge)},wetFrom+${F(W.edge)},wetState.y*${F(W.end)});}
  }
  if(wetState.z>0.){
   float wetLine=wetState.z*(1.-${F(W.sink)}*wetMore.x)+${F(W.rag)}*(wetN.r-.5)+${F(W.thread)}*(wetN.g-.5),wetSoft=${F(W.line)}+${F(W.airy)}*wetMore.x;
   wetLow=(1.-smoothstep(wetLine-wetSoft,wetLine+wetSoft,vWetWay.y))*(1.-smoothstep(${F(W.gone)},${F(W.gone+.25)},wetMore.x*(.75+.5*wetN.a)));
  }
  float wetHere=max(wetTop,wetLow);
  if(wetHere>.004){
   vec3 wetC=surfaceAlbedo,wetS=sqrt(max(wetC,0.));float wetRB=wetS.r-wetS.b,wetTint=wetRB/max(wetS.r,.02),wetHue=(wetS.r-wetS.g)/max(wetRB,.004);
   float wetIsSkin=wetFur||wetBody.x<0.?0.:smoothstep(-.02,.02,wetTint-wetSkin.x-.2*(1.-wetS.r))*smoothstep(wetSkin.y-.055,wetSkin.y+.055,wetS.r)*smoothstep(.34,.46,wetHue)*(1.-smoothstep(wetSkin.w,wetSkin.w+.1,wetHue));
   // the white of an eye and what is amber or red in it are not hair (auburn, between the two, is)
   float wetEye=wetFur?0.:wetHead*max(smoothstep(.90,.94,wetS.g)*(1.-smoothstep(.05,.09,abs(wetTint))),smoothstep(.54,.62,wetTint)*smoothstep(.45,.55,wetS.r)*(1.-smoothstep(.46,.54,wetHue)*(1.-smoothstep(.74,.84,wetHue))));
   float wetIsHair=wetFur?0.:wetHead*(1.-wetIsSkin)*(1.-wetEye),wetHide=wetFur||wetBody.x<0.?0.:(1.-wetHead)*(1.-wetIsSkin)*smoothstep(.22,.36,wetTint)*smoothstep(.40,.50,wetHue)*(1.-smoothstep(.50,.66,wetS.r));
   float wetSteel=wetMore.z*(1.-wetHead)*(1.-wetIsSkin)*(1.-smoothstep(.15,.20,wetTint))*smoothstep(-.14,-.08,wetTint)*smoothstep(.40,.48,wetS.r)*(1.-smoothstep(.73,.79,wetS.r));wetHide=max(wetHide,wetSteel);
   // wet: less light comes back, from the folds least of all, and what does is fuller in colour
   vec3 wetD=wetC*max(pow(max(wetC,.0001),vec3(.27))*mix(.57,.60,wetIsHair),vec3(.49));wetD=max(mix(vec3(dot(wetD,vec3(.2126,.7152,.0722))),wetD,1.12),0.);wetD=mix(wetD,wetC*mix(.66,.86,wetSteel),wetHide);
   if(wetFur)wetD*=mix(.96,.77,smoothstep(.18,.82,wetN.g));
   if(wetBody.x<0.)wetD=wetC*.88;
   wetD=mix(wetD,wetC,max(wetIsSkin,wetEye));
   // the line that water leaves where it has stood
   float wetTide=smoothstep(.45,.80,wetLow)*(1.-smoothstep(.82,1.,wetLow))*(1.-wetTop)*(1.-max(wetIsSkin,wetEye));wetD*=1.-.13*wetTide;
   vec3 wetNew=mix(wetC,wetD,wetHere);
   // lights: what the wet mirrors of the bright sky overhead, in one step
   #ifdef NORMAL
   float wetUp=reflect(-viewDirectionW,normalW).y,wetRun=wetState.w*wetHere;
   float wetBand=smoothstep(.40,.56,wetUp+.10*(wetN.g-.5))*(1.-smoothstep(.80,.96,wetUp+.06*(wetN.g-.5)))*wetIsHair*wetHere*(.42+.58*wetState.w);
   wetNew+=wetBand*(wetC*.42+.018);
   // beads that stand on leather and metal where they face the sky: round, because the drops of the noise are
   float wetSpark=smoothstep(.42,.60,wetN.b)*smoothstep(.58,.80,wetUp)*(wetHide+(wetBody.x<0.?1.:0.))*wetRun;wetNew+=wetSpark*(wetC*.60+.09);
   #endif
   // a few drops that run over face, neck and arms, as far as they are large enough to be seen
   float wetNear=wetIsSkin*wetTop*wetState.w*vWetBare*(1.-smoothstep(.0018,.0036,wetPx));
   if(wetNear>.02){vec4 q=wetDrops(vec2(vWetAt.x*${F(1/TILE)},-vWetWay.y),.36*wetState.w,wetMore.y);wetNew=mix(wetNew,wetC*mix(vec3(1.10,1.12,1.13),vec3(.66,.58,.58),q.z),q.x*wetNear*.80);wetNew+=q.x*q.y*wetNear*.55+wetC*q.w*(1.-q.x)*wetNear*.10;}
   surfaceAlbedo=wetNew;
  }
 }
`;
export class WetFigure extends MaterialPluginBase{
 constructor(material){super(material,'MoonforestWet',338,{MOONFOREST_WET:true},true,false);this.doNotSerialize=true;this.registerForExtraEvents=true;this.skin=skinOf(material.name);this.face=FACE_NAMES.test(material.name);this.gear=/harness|saddle|leather|tack/i.test(material.name);this._enable(true);}
 getClassName(){return 'MoonforestWetFigure';}
 getSamplers(samplers){samplers.push('wetGrain');}
 getUniforms(){return {ubo:['wetState','wetBody','wetSkin','wetMore'].map(name=>({name,size:4,type:'vec4'})),vertex:'uniform vec4 wetState;uniform vec4 wetBody;',fragment:'uniform vec4 wetState;uniform vec4 wetBody;uniform vec4 wetSkin;uniform vec4 wetMore;'};}
 bindForSubMesh(buffer,scene){buffer.setTexture('wetGrain',picture(scene));}
 hardBindForSubMesh(buffer,_scene,_engine,subMesh){
  const mesh=subMesh.getRenderingMesh(),who=this.face?null:meet(mesh);
  if(who===null){buffer.updateFloat4('wetState',0,0,0,0);return;}
  const s=who.shown;buffer.updateFloat4('wetState',s[0],s[1],s[2],s[3]);if(s[0]+s[2]===0)return;
  const b=shapeOf(who,mesh),k=this.skin;buffer.updateFloat4('wetBody',b[0],b[1],b[2],this.gear?0:b[3]);buffer.updateFloat4('wetSkin',k[0],k[1],k[2],k[3]);buffer.updateFloat4('wetMore',s[4],s[5],k[4],0);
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
export const WET_TEXT=Object.freeze({vertex:VERTEX,fragment:FRAGMENT});
