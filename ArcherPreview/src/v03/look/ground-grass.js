// The meadow (new look of the land, L1, 2026-12-30): one square of real grass (ground-blades.js) drawn many times over, thinned, coloured, lit and bent in the vertex shader by the ground it stands on
// (ground-grass-glsl.js). It stands to the end of what one sees: near by whole blades in two degrees of fineness, from eight metres on one long triangle for each, and the farther the fewer and broader, every one of
// them the stem of those that come out of it as one walks up. Three draws; the processor only says which blades are sent (ground-pick.js: four and four of them, near by by tussock, farther off by square), and only when the camera has moved.
// It takes the place of nature-meadow.js while the look is worn (map.lookMeadow) and of the single modelled tufts.
// Lifetime: three meshes, one material and one small picture of numbers for one visit of one map; dispose() frees them. The grown square (50 KB of numbers) is kept for the next map.
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Matrix,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {fastSwitch} from '../../fast-switch.js';
import {BLADE_GLSL,TURN_OF_GLSL} from './ground-grass-glsl.js';
import {SITE_GLSL} from './ground-glsl.js';
import {SNOW_GLSL} from './ground-snow-glsl.js';
import {RAMP_COUNT} from './ground-colours.js';
import {rampFor} from './ground-cover.js';
import {ROWS_OF,TILE_SIZE,tileOfBlades} from './ground-blades.js';
import {FOUR,tussocksOf} from './ground-grow.js';
import {LIST_GLSL,blocksAround,createPicker} from './ground-pick.js';
import {listMesh,listPicture,stripCount} from './ground-list.js';
import {groundLayOn,groundLayStats} from './ground-lay-fast.js';
export {blocksAround,turnOf} from './ground-pick.js';

// How rich: blades on a square (4 m2). full: metres to which all of them stand, beyond that they grow fewer and broader; even: from there on they keep their breadth and only grow fewer; end: the last ones (they sink away over
// the last third of the way). knees: where a short blade has become one triangle and a long one lost its neck, and where a long one has become one triangle (the shader straightens it before, so that nobody sees the change).
// blocks: as far as the first of them blades are chosen by tussock, from there on by square. room: rows of the list (ROW fours each) for blades of five triangles, of three and of one
// (in play a third of it is used; a told scene that looks straight down from sixty metres needs all of it).
export const RICH=Object.freeze({
 touch:Object.freeze({count:1050,full:7.5,even:28,end:112,knees:Object.freeze([3.4,8]),blocks:Object.freeze([20,42]),room:Object.freeze([3,10,50])}),
 desk:Object.freeze({count:1400,full:9.5,even:34,end:124,knees:Object.freeze([5.5,12]),blocks:Object.freeze([26,52]),room:Object.freeze([6,24,96])}),
});
// Off: ?fast-tufts=0 (or ?fast=0): as many blades as before 2026-12-30 are sent, whole squares near by and whole blocks farther off (the same picture).
let tufts=fastSwitch('tufts',value=>{tufts=value;});
/** the share of the blades that has rotted away by winter (the same number stands in lgBlade): they are the last of the list, so they are not even sent */
export const ROTTEN=.36;
/** places where nothing may stand high: warnings on the ground, loot, traps, whoever speaks. x, z, radius of up to eight of them, nearest first (map.lookClear, see ground-clear.js) */
export const CLEARINGS=8;

// The faces of a blade (ground-blades.js: 0,1 foot, 2,3 knee, 4,5 neck, 6 tip): whole, without its neck, one long triangle.
const FACES=[[0,1,2,1,3,2,2,3,4,3,5,4,4,5,6],[0,1,2,1,3,2,2,3,6],[0,1,6]],clip=new Matrix();
const vertexSource=(light,trace)=>`precision highp float;precision highp int;precision highp sampler2D;
in vec2 aId;in float aFrom;
uniform mat4 viewProjection;uniform vec4 lgSite;uniform vec4 lgFrom;uniform vec4 lgOn;uniform vec4 lgHoldAt;uniform vec4 lgThin;uniform vec4 lgKnees;uniform vec4 lgHero;uniform vec4 lgWind;uniform vec4 lgWorm;uniform int lgCount;uniform int lgClearings;uniform vec4 lgClear[${CLEARINGS}];uniform vec4 lgRamp[${RAMP_COUNT}];
uniform sampler2D lgNoise;uniform sampler2D lgWay;uniform sampler2D lgPlace;uniform sampler2D lgHold;uniform sampler2D lgTile;uniform highp usampler2D lgList;
out vec3 vCol;
${light.glsl}
${trace.grass??trace.glsl}
${SNOW_GLSL}
${SITE_GLSL.replace(/\/\/[^\n]*/g,'')}
${BLADE_GLSL.replace(/\/\/[^\n]*/g,'')}
${TURN_OF_GLSL}
${LIST_GLSL}
// aId: which blade of the piece, which corner of it; aFrom: where in the list the piece begins
void main(void){
 ivec2 c;int i=lgFour(int(aId.x+.5),int(aFrom+.5),c);
 if(i<0||i>=lgCount){gl_Position=vec4(2.,2.,2.,1.);vCol=vec3(0.);}
 else lgBlade(i,int(aId.y+.5),vec3((vec2(c)+.5)*2.-lgSite.x+lgFrom.xy,lgTurnOf(c)));
}`;
const fragmentSource='precision mediump float;in vec3 vCol;void main(void){gl_FragColor=vec4(vCol,1.);}';

/** Which squares of the map can grow anything, how high their middle lies, and the same for blocks of four and of sixteen (most growth, height of the middle, how far the ground rises or falls from there). A generator
 *  (every yield is a good place to let a frame through); tileTable() runs it in one go. */
export function* tileSteps(site,terrain){
 const {half,way,place}=site,n=Math.ceil(half*2/TILE_SIZE/4)*4,grow=new Uint8Array(n*n),high=new Float32Array(n*n),w=Math.sqrt(way.length/4),m=Math.sqrt(place.length/4),at=(v,size)=>{const i=Math.floor((v+half)/(2*half)*size);return i<0?0:i>=size?size-1:i;};
 for(let r=0;r<n;r++){
  for(let c=0;c<n;c++){
   const x=(c+.5)*TILE_SIZE-half,z=(r+.5)*TILE_SIZE-half;let most=0;high[r*n+c]=terrain.heightAt(x,z);if(x>half||z>half)continue;
   // five places of the square: grass where something grows and no road runs, a little on the hump between two ruts
   for(let q=0;q<5;q++){const px=x+(q===0?0:q&1?-.7:.7),pz=z+(q===0?0:q<3?-.7:.7),i=(at(pz,w)*w+at(px,w))*4,k=(at(pz,m)*m+at(px,m))*4,g=place[k+3];if(g<=25)continue;const edge=way[i+2]/255*6.4-2.4;if(edge>-1.6&&place[k]>0){if(g>most)most=g;}else if(way[i+3]>51&&most<76)most=76;}
   grow[r*n+c]=most;
  }
  if(r%6===5)yield 'squares';
 }
 // how the ground of a square leans (metres a metre, along x and along z), and how far it departs from that: at the corners of the terrain's own triangles in it and round it
 const rise=new Float32Array(n*n).fill(.8),lean=new Float32Array(n*n*2),off=new Float32Array(n*n).fill(.8),{hold}=site;
 if(hold)for(let r=0;r<n;r++){
  for(let c=0;c<n;c++){
   const k=(hold.n-1)/hold.size,x0=Math.max(0,Math.floor((c*TILE_SIZE-half+hold.size/2)*k)),x1=Math.min(hold.n-1,Math.ceil(((c+1)*TILE_SIZE-half+hold.size/2)*k)),z0=Math.max(0,Math.floor((hold.size/2-(r+1)*TILE_SIZE+half)*k)),z1=Math.min(hold.n-1,Math.ceil((hold.size/2-r*TILE_SIZE+half)*k));
   const id=r*n+c,x=(c+.5)*TILE_SIZE-half,z=(r+.5)*TILE_SIZE-half,at=(Math.round((hold.size/2-z)*k)*hold.n+Math.round((x+hold.size/2)*k))*4,ax=-hold.data[at+1],az=-hold.data[at+2];let most=0,odd=0;
   for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){const d=hold.data[(j*hold.n+i)*4]-high[id];most=Math.max(most,Math.abs(d));odd=Math.max(odd,Math.abs(d-ax*(i/k-hold.size/2-x)-az*(hold.size/2-j/k-z)));}
   rise[id]=most+.02;off[id]=odd+.02;lean[id*2]=ax;lean[id*2+1]=az;
  }
  if(r%30===29)yield 'squares';
 }
 const levels=[{n,grow,high,rise,lean,off}];
 for(let l=1;l<3;l++){
  const below=levels[l-1],k=below.n/2,g=new Uint8Array(k*k),h=new Float32Array(k*k),e=new Float32Array(k*k);
  for(let r=0;r<k;r++)for(let c=0;c<k;c++){let most=0,lo=1e9,hi=-1e9;for(let q=0;q<4;q++){const i=(r*2+(q>>1))*below.n+c*2+(q&1);most=Math.max(most,below.grow[i]);lo=Math.min(lo,below.high[i]-below.rise[i]);hi=Math.max(hi,below.high[i]+below.rise[i]);}const i=r*k+c;g[i]=most;h[i]=(lo+hi)/2;e[i]=(hi-lo)/2;}
  levels.push({n:k,grow:g,high:h,rise:e});
 }
 return {n,grow,high,levels};
}
export function tileTable(site,terrain){const steps=tileSteps(site,terrain);let r;do r=steps.next();while(!r.done);return r.value;}
let kept=null;
/** the grown square: the same for every map, grown once in pieces of a few milliseconds */
export function* meadowTile(touch){const {count}=touch?RICH.touch:RICH.desk;if(kept?.count!==count){kept=yield* tileOfBlades(count);yield 'tussocks';kept.tussocks=tussocksOf(kept);}return kept;}

/** site: the map of roads and feet it stands on; a second meadow may stand on a second one (ground-vista.js), then its middle is site.from */
export function createMeadow({scene,engine,camera,map,touch,options,light,sun,art,site,tone,focus,clear,trace,table,tile}){
 const from=site.from??[0,0],rich=touch?RICH.touch:RICH.desk,{count}=rich,picker=createPicker({table,tile,site,noise:art.noiseData??null,from,rooms:rich.room});
 const material=new ShaderMaterial('look-meadow',scene,{vertexSource:vertexSource(light,trace),fragmentSource},{attributes:['aId','aFrom'],uniforms:['viewProjection','lgSite','lgFrom','lgOn','lgHoldAt','lgThin','lgKnees','lgHero','lgWind','lgWorm','lgCount','lgRamp','lgClearings','lgClear',...light.names,...trace.uniforms],samplers:['lgNoise','lgWay','lgPlace','lgHold','lgTile','lgList',...light.samplers,...trace.samplers]});
 material.backFaceCulling=false;light.wear(material);material.onBindObservable.add(()=>trace.bind(material.getEffect()));
 // the blades: three rows of numbers (ground-blades.js), and which of them stands at each place of the fours (ground-grow.js tussocksOf)
 const across=Math.max(count,picker.order.length),rows=new Float32Array(across*4*(ROWS_OF+1));for(let r=0;r<ROWS_OF;r++)rows.set(tile.data.subarray(r*count*4,(r+1)*count*4),r*across*4);picker.order.forEach((blade,i)=>{rows[(ROWS_OF*across+i)*4]=blade;});
 const numbers=RawTexture.CreateRGBATexture(rows,across,ROWS_OF+1,scene,false,false,Texture.NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_FLOAT);numbers.name='look-ground-blades';numbers.wrapU=numbers.wrapV=Texture.CLAMP_ADDRESSMODE;
 const list=listPicture(scene,picker,'look-ground-list');
 const at={site:new Vector4(site.half,.5/site.half,0,1),on:new Vector4(1,1,1,1),hold:site.holdAt,thin:new Vector4(rich.full,rich.even,rich.end,.002),knees:new Vector4(rich.knees[0],rich.knees[1],0,0),hero:new Vector4(0,-99,0,.55),worm:new Vector4(0,0,0,0)};
 material.setVector4('lgSite',at.site);material.setVector4('lgFrom',new Vector4(from[0],from[1],0,0));material.setVector4('lgOn',at.on);material.setVector4('lgHoldAt',at.hold);material.setVector4('lgThin',at.thin);material.setVector4('lgKnees',at.knees);material.setVector4('lgHero',at.hero);material.setVector4('lgWind',sun.wind);material.setVector4('lgWorm',at.worm);material.setInt('lgCount',count);material.setInt('lgClearings',0);material.setArray4('lgClear',clear.numbers);const paint=rampFor(material,tone);
 material.setTexture('lgNoise',art.noise);material.setTexture('lgWay',site.wayTexture);material.setTexture('lgPlace',site.placeTexture);material.setTexture('lgHold',site.holdTexture);material.setTexture('lgTile',numbers);material.setTexture('lgList',list);
 // Three meshes, one for each number of triangles that a blade has.
 const strips=stripCount(()=>{last[0]=NaN;}),parts=FACES.map((faces,i)=>{
  const own=picker.lists[i],blades=own.piece*FOUR,used=[...new Set(faces)].sort((a,b)=>a-b),corners=new Float32Array(blades*used.length*2),index=new Uint16Array(blades*faces.length);
  for(let k=0;k<blades;k++){used.forEach((c,q)=>{corners[(k*used.length+q)*2]=k;corners[(k*used.length+q)*2+1]=c;});faces.forEach((c,q)=>{index[k*faces.length+q]=k*used.length+used.indexOf(c);});}
  return listMesh({scene,engine,name:(site.from?'look-meadow-beyond-':'look-meadow-')+i,list:own,kinds:[['aId',2]],corners,index,material,tell:strips.tell});
 });
 // How far the degrees of fineness reach. On a phone held upright as written above; lying, everything in the picture is less than half as high, and they are drawn in with it. A phone that gets warm (sky-governor.js,
 // options.pace('ao')) has the same meadow with fewer blades: nothing vanishes, they only become fewer and broader sooner. It goes over within a second and a half.
 const law={count,whole:rich.knees[1],full:rich.full,even:rich.even,end:rich.end,knees:[...rich.knees],blocks:[...rich.blocks],near:rich.blocks[0],around:blocksAround(rich.end)},REACH=[1,.86,.74,.63];let reach=1,wanted=1,upright=1,high=0;
 const measure=()=>{const h=engine.getRenderHeight()*engine.getHardwareScalingLevel();if(h===high)return;high=h;upright=touch?Math.max(.62,Math.min(1,(h/740)**.62)):1;last[0]=NaN;stretch();};
 function stretch(){const s=reach*upright;law.full=rich.full*s;law.even=rich.even*(.4+.6*s);for(let i=0;i<2;i++){law.knees[i]=rich.knees[i]*s;law.blocks[i]=rich.blocks[i]*s;}law.near=law.blocks[0];at.thin.x=law.full;at.thin.y=law.even;at.knees.x=law.knees[0];at.knees.y=law.knees[1];}
 const draw=dt=>{reach=reach<wanted?Math.min(wanted,reach+dt*.25):Math.max(wanted,reach-dt*.25);stretch();last[0]=NaN;};
 let gone=false,ready=false,last=[NaN,0,0,0,0,0,0],stamp=-1,waitCooldown=0;
 const how={cold:0,cut:0,grows:true,wholeSquares:false,pad:false};let was=null,wasLay=null;
 function lay(){
  const layFast=groundLayOn();
  strips.step();if(was!==tufts||wasLay!==layFast){was=tufts;wasLay=layFast;last[0]=NaN;waitCooldown=0;}
  const widePad=layFast&&!strips.cut;
  const eye=camera.globalPosition,m=camera.getViewMatrix().m,k=Math.tan(camera.fov/2);
  const maxMove=widePad?.95:.44,minDot=widePad?.99619:layFast?.99900:.99939;
  const moved=!(Math.abs(eye.x-last[0])+Math.abs(eye.y-last[1])+Math.abs(eye.z-last[2])<maxMove&&-m[2]*last[3]-m[6]*last[4]-m[10]*last[5]>minDot&&Math.abs(k-last[6])<.004);
  if(!moved){
   if(!waitCooldown){if(layFast)groundLayStats.grassSkips++;return;}
   if(--waitCooldown>0){if(layFast)groundLayStats.grassSkips++;return;}
  }
  if(layFast)groundLayStats.grassRuns++;
  last[0]=eye.x;last[1]=eye.y;last[2]=eye.z;last[3]=-m[2];last[4]=-m[6];last[5]=-m[10];last[6]=k;
  at.thin.w=2*k/engine.getRenderHeight();
  // (what grows is reckoned with the whole noise of the ground: while the author's switch for it is moving, all is sent)
  how.cold=light.uniforms?.lkSnow?.z??0;how.wholeSquares=!tufts;how.cut=strips.cut;how.grows=tone.on[0]===1;how.pad=widePad;picker.pick(camera.getViewMatrix().multiplyToRef(camera.getProjectionMatrix(),clip).m,eye,law,how);
  waitCooldown=picker.waits?(widePad?4:1):0;
  for(let i=0;i<parts.length;i++)parts[i].send(list);
 }
 const waiting=(async()=>{for(const part of parts){part.mesh.thinInstanceCount=1;await material.forceCompilationAsync(part.mesh,{useInstances:true}).catch(()=>{});part.mesh.thinInstanceCount=0;}ready=!gone;})();
 return {
  waiting,parts,material,table,law,picker,hero:at.hero,get ready(){return ready;},
  // nothing of it is under way (ground-part.js calm)
  get calm(){return !ready||reach===wanted&&stamp===options.stamp();},
  update(dt=.016){
   if(gone||!ready)return;const f=map.meadowBrush??focus?.();if(f){at.hero.x=f.x;at.hero.y=f.y;at.hero.z=f.z;at.hero.w=f===map.meadowBrush?f.r:.55;}   // who walks through it presses it aside; in the prologue of chapter 2 it is the lens
   at.on.set(tone.on[0],tone.on[1],tone.on[2],tone.on[3]);at.worm.set(tone.worm[0],tone.worm[1],tone.worm[2],tone.worm[3]);
   material.setInt('lgClearings',clear.count);measure();
   const stands=Math.ceil(count*(1-ROTTEN*(light.uniforms?.lkSnow?.z??0)));if(stands!==law.count){law.count=stands;material.setInt('lgCount',stands);last[0]=NaN;}
   if(stamp!==options.stamp()){stamp=options.stamp();at.site.w=options.amount('scatter');wanted=REACH[options.pace?.('ao')??0];}if(reach!==wanted)draw(dt);
   paint();
  },
  /** which squares are in the picture: asked when the frame is drawn, with its own camera (ground-part.js) */
  lay(){if(!gone&&ready)lay();},
  rest(){for(const p of parts)p.mesh.setEnabled(false);last[0]=NaN;},show(on){if(!on)this.rest();last[0]=NaN;},
  cost(){let triangles=0,draws=0;for(const p of parts)if(p.list.pieces){triangles+=p.list.pieces*p.triangles;draws++;}return {draws,triangles,pieces:parts.map(p=>p.list.pieces)};},
  dispose(){if(gone)return;gone=true;ready=false;for(const part of parts){part.mesh.dispose();part.buffer.dispose();}material.dispose(false,false);numbers.dispose();list.dispose();},
 };
}
