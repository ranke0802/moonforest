// The meadow (new look of the land, L1, 2026-12-30): one square of real grass (ground-blades.js) drawn many times over, thinned, coloured, lit and bent in the vertex shader by the ground it stands on
// (ground-grass-glsl.js). It stands to the end of what one sees: near by whole blades in two degrees of fineness, from eight metres on one long triangle for each, and the farther the fewer and broader, every one of
// them the stem of those that come out of it as one walks up. Three draws; the processor only says which squares are in the picture, and only when the camera has moved.
// It takes the place of nature-meadow.js while the look is worn (map.lookMeadow) and of the single modelled tufts.
// Lifetime: three meshes, one material and one small picture of numbers for one visit of one map; dispose() frees them. The grown square (50 KB of numbers) is kept for the next map.
import {Buffer} from '@babylonjs/core/Buffers/buffer.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import {BLADE_GLSL,TURN_OF_GLSL} from './ground-grass-glsl.js';
import {SITE_GLSL} from './ground-glsl.js';
import {RAMP_COUNT} from './ground-colours.js';
import {rampFor} from './ground-cover.js';
import {ROWS_OF,TILE_SIZE,farBlades,manyAt,nearBlades,tileOfBlades} from './ground-blades.js';

// How rich: blades on a square (4 m2). full: metres to which all of them stand, beyond that they grow fewer and broader; even: from there on they keep their breadth and only grow fewer; end: the last ones (they sink away over
// the last third of the way). knees: where a short blade has become one triangle and a long one lost its neck, and where a long one has become one triangle (the shader straightens it before, so that nobody sees the change);
// from the second on the far ones begin. blocks: from where on four, then sixteen squares go in one. room: squares near by, bunches far off.
export const RICH=Object.freeze({
 touch:Object.freeze({count:1050,full:7.5,even:28,end:112,knees:Object.freeze([3.4,8]),blocks:Object.freeze([20,42]),room:Object.freeze([20,64,1400])}),
 desk:Object.freeze({count:1400,full:9.5,even:34,end:124,knees:Object.freeze([5.5,12]),blocks:Object.freeze([26,52]),room:Object.freeze([34,130,3200])}),
});
/** blades of a bunch, the piece in which the far ones are sent */
export const BUNCH=64;
/** places where nothing may stand high: warnings on the ground, loot, traps, whoever speaks. x, z, radius of up to eight of them, nearest first (map.lookClear, see ground-clear.js) */
export const CLEARINGS=8;

const vertexSource=light=>`precision highp float;precision highp int;precision highp sampler2D;
in vec2 aId;in vec4 aTile;
uniform mat4 viewProjection;uniform vec4 lgSite;uniform vec4 lgOn;uniform vec4 lgHoldAt;uniform vec4 lgThin;uniform vec4 lgKnees;uniform vec4 lgHero;uniform vec4 lgWind;uniform vec4 lgWorm;uniform int lgCount;uniform int lgClearings;uniform vec4 lgClear[${CLEARINGS}];uniform vec4 lgRamp[${RAMP_COUNT}];
uniform sampler2D lgNoise;uniform sampler2D lgWay;uniform sampler2D lgPlace;uniform sampler2D lgHold;uniform sampler2D lgTile;
out vec3 vCol;
${light.glsl}
${SITE_GLSL.replace(/\/\/[^\n]*/g,'')}
${BLADE_GLSL.replace(/\/\/[^\n]*/g,'')}
${TURN_OF_GLSL}
// aTile: middle of the first square of its block, how many squares the block is wide, the first of its blades. They go through the block blade by blade: all squares' first, all squares' second ...
void main(void){
 int wide=int(aTile.z+.5),all=wide*wide,k=int(aTile.w+.5)+int(aId.x+.5),i=k/all,sub=k-i*all;
 if(i>=lgCount){gl_Position=vec4(2.,2.,2.,1.);vCol=vec3(0.);}
 else{vec2 mid=aTile.xy+2.*vec2(float(sub%wide),float(sub/wide));lgBlade(i,int(aId.y+.5),vec3(mid,lgTurnOf(ivec2(floor((mid+lgSite.x)*.5)))));}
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
 const levels=[{n,grow,high,rise:new Float32Array(n*n).fill(.6)}];
 for(let l=1;l<3;l++){
  const below=levels[l-1],k=below.n/2,g=new Uint8Array(k*k),h=new Float32Array(k*k),e=new Float32Array(k*k);
  for(let r=0;r<k;r++)for(let c=0;c<k;c++){let most=0,lo=1e9,hi=-1e9;for(let q=0;q<4;q++){const i=(r*2+(q>>1))*below.n+c*2+(q&1);most=Math.max(most,below.grow[i]);lo=Math.min(lo,below.high[i]-below.rise[i]);hi=Math.max(hi,below.high[i]+below.rise[i]);}const i=r*k+c;g[i]=most;h[i]=(lo+hi)/2;e[i]=(hi-lo)/2;}
  levels.push({n:k,grow:g,high:h,rise:e});
 }
 return {n,grow,high,levels};
}
export function tileTable(site,terrain){const steps=tileSteps(site,terrain);let r;do r=steps.next();while(!r.done);return r.value;}
/** blocks of sixteen squares by their distance from the eye's own: near ones are drawn first, so that they hide what is behind them */
export function blocksAround(end){const wide=TILE_SIZE*4,reach=Math.ceil(end/wide)+1,near=[];for(let a=-reach;a<=reach;a++)for(let b=-reach;b<=reach;b++)if(Math.hypot(a,b)*wide<end+wide*1.5)near.push([a,b]);near.sort((p,q)=>Math.hypot(...p)-Math.hypot(...q));const order=new Int16Array(near.length*2);near.forEach(([a,b],i)=>{order[i*2]=a;order[i*2+1]=b;});return order;}
/** which of the eight turns a square has; the shader asks the same (lgTurnOf) */
export const turnOf=(c,r)=>{let h=Math.imul(c,374761393)^Math.imul(r,668265263);h=Math.imul(h^(h>>>13),1274126177);return (h>>>16)&7;};
// The eye of the frame, written by pickMeadow and read by seen(): numbers of this file, nothing is made for them.
let ex=0,ey=0,ez=0,fx=0,fy=0,fz=0,rx=0,ry=0,rz=0,ux=0,uy=0,uz=0,k_=0,w_=0,side=0,top_=0;
// how far away a block is (its nearest corner, along the ground), -1 when it is not in the picture
function seen(x,y,z,round,rise){
 const dx=x-ex,dy=y-ey,dz=z-ez,ahead=dx*fx+dy*fy+dz*fz,r=round+rise*.6;if(ahead<-r)return -1;
 if(Math.abs(dx*rx+dy*ry+dz*rz)>ahead*w_+r*side||Math.abs(dx*ux+dy*uy+dz*uz)>ahead*k_+r*top_)return -1;
 return Math.max(0,Math.sqrt(dx*dx+dz*dz)-round);
}
function put(part,x,z,wide,first){if(part.laid>=part.room)return;const o=part.laid++*4,t=part.tiles;t[o]=x;t[o+1]=z;t[o+2]=wide;t[o+3]=first;}
/** Which squares are in the picture: into parts[0], parts[1] whole squares near by, into parts[2] bunches of far blades, as many of each block as its nearest corner asks for. parts: {room, laid, tiles: x, z, squares across, first
 *  blade}. law: {count, full, even, end, knees, blocks}. eye, f ahead, r right, u up; k: tangent of half the lens, wide: the same across. Nothing new is made. */
export function pickMeadow({levels},order,law,parts,half,eye,m,k,wide){
 ex=eye.x;ey=eye.y;ez=eye.z;fx=-m[2];fy=-m[6];fz=-m[10];rx=m[0];ry=m[4];rz=m[8];ux=m[1];uy=m[5];uz=m[9];k_=k;w_=wide;side=Math.sqrt(1+wide*wide);top_=Math.sqrt(1+k*k);
 const [one,four,many]=levels,{count,full,even,end,knees,blocks}=law,far=parts[2],T=TILE_SIZE;for(const p of parts)p.laid=0;
 const lay=(c,r,wide_,d)=>{const x=(c+.5)*T-half,z=(r+.5)*T-half,use=Math.min(count,Math.ceil(count*manyAt(d,full,even)))*wide_*wide_;for(let first=0;first<use;first+=BUNCH)put(far,x,z,wide_,first);};
 const cx=Math.floor((ex+half)/(T*4)),cz=Math.floor((ez+half)/(T*4));
 for(let i=0;i<order.length;i+=2){
  const c=cx+order[i],r=cz+order[i+1];if(c<0||r<0||c>=many.n||r>=many.n)continue;const id=r*many.n+c;if(many.grow[id]<16)continue;
  const d=seen((c+.5)*T*4-half,many.high[id],(r+.5)*T*4-half,T*2.83,many.rise[id]);if(d<0||d>end)continue;if(d>=blocks[1]){lay(c*4,r*4,4,d);continue;}
  for(let q=0;q<4;q++){
   const c2=c*2+(q&1),r2=r*2+(q>>1),id2=r2*four.n+c2;if(four.grow[id2]<16)continue;const d2=seen((c2+.5)*T*2-half,four.high[id2],(r2+.5)*T*2-half,T*1.415,four.rise[id2]);if(d2<0)continue;if(d2>=blocks[0]){lay(c2*2,r2*2,2,d2);continue;}
   for(let p=0;p<4;p++){
    const c1=c2*2+(p&1),r1=r2*2+(p>>1),id1=r1*one.n+c1;if(one.grow[id1]<16)continue;const x=(c1+.5)*T-half,z=(r1+.5)*T-half,d1=seen(x,one.high[id1],z,T*.71,.8);if(d1<0)continue;
    if(d1>=knees[1])lay(c1,r1,1,d1);else put(parts[d1>=knees[0]?1:0],x,z,1,0);
   }
  }
 }
}
let kept=null;
/** the grown square: the same for every map, grown once in pieces of a few milliseconds */
export function* meadowTile(touch){const {count}=touch?RICH.touch:RICH.desk;return kept?.count===count?kept:kept=yield* tileOfBlades(count);}

export function createMeadow({scene,engine,camera,map,touch,options,light,sun,art,site,tone,focus,clear,table,tile}){
 const rich=touch?RICH.touch:RICH.desk,{count}=rich;
 const material=new ShaderMaterial('look-meadow',scene,{vertexSource:vertexSource(light),fragmentSource},{attributes:['aId','aTile'],uniforms:['viewProjection','lgSite','lgOn','lgHoldAt','lgThin','lgKnees','lgHero','lgWind','lgWorm','lgCount','lgRamp','lgClearings','lgClear',...light.names],samplers:['lgNoise','lgWay','lgPlace','lgHold','lgTile',...light.samplers]});
 material.backFaceCulling=false;light.wear(material);
 const numbers=RawTexture.CreateRGBATexture(tile.data,count,ROWS_OF,scene,false,false,Texture.NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_FLOAT);numbers.name='look-ground-blades';numbers.wrapU=numbers.wrapV=Texture.CLAMP_ADDRESSMODE;
 const at={site:new Vector4(site.half,.5/site.half,0,1),on:new Vector4(1,1,1,1),hold:site.holdAt,thin:new Vector4(rich.full,rich.even,rich.end,.002),knees:new Vector4(rich.knees[0],rich.knees[1],0,0),hero:new Vector4(0,-99,0,.55),worm:new Vector4(0,0,0,0)};
 material.setVector4('lgSite',at.site);material.setVector4('lgOn',at.on);material.setVector4('lgHoldAt',at.hold);material.setVector4('lgThin',at.thin);material.setVector4('lgKnees',at.knees);material.setVector4('lgHero',at.hero);material.setVector4('lgWind',sun.wind);material.setVector4('lgWorm',at.worm);material.setInt('lgCount',count);material.setInt('lgClearings',0);material.setArray4('lgClear',clear.numbers);const paint=rampFor(material,tone);
 material.setTexture('lgNoise',art.noise);material.setTexture('lgWay',site.wayTexture);material.setTexture('lgPlace',site.placeTexture);material.setTexture('lgHold',site.holdTexture);material.setTexture('lgTile',numbers);
 const parts=[nearBlades(tile,0),nearBlades(tile,1),farBlades(BUNCH)].map(({ids,faces},i)=>{
  const mesh=new Mesh('look-meadow-'+i,scene),room=rich.room[i],tiles=new Float32Array(room*4),still=new Float32Array(room*16);
  for(let k=0;k<room;k++)still[k*16]=still[k*16+5]=still[k*16+10]=still[k*16+15]=1;
  const buffer=new Buffer(engine,ids,false,2);mesh.setVerticesBuffer(buffer.createVertexBuffer('aId',0,2,2));mesh.setIndices(faces,ids.length/2);mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;mesh.freezeWorldMatrix();
  mesh.thinInstanceSetBuffer('matrix',still,16,true);mesh.thinInstanceSetBuffer('aTile',tiles,4,false);mesh.thinInstanceCount=0;mesh.setEnabled(false);
  return {mesh,buffer,tiles,room,laid:0,triangles:faces.length/3};
 });
 const order=blocksAround(rich.end);
 // How far the degrees of fineness reach. On a phone held upright as written above; lying, everything in the picture is less than half as high, and they are drawn in with it. A phone that gets warm (sky-governor.js,
 // options.pace('ao')) has the same meadow with fewer blades: nothing vanishes, they only become fewer and broader sooner. It goes over within a second and a half.
 const law={count,whole:rich.knees[1],full:rich.full,even:rich.even,end:rich.end,knees:[...rich.knees],blocks:[...rich.blocks]},REACH=[1,.86,.74,.63];let reach=1,wanted=1,upright=1,high=0;
 const measure=()=>{const h=engine.getRenderHeight()*engine.getHardwareScalingLevel();if(h===high)return;high=h;upright=touch?Math.max(.62,Math.min(1,(h/740)**.62)):1;last[0]=NaN;stretch();};
 function stretch(){const s=reach*upright;law.full=rich.full*s;law.even=rich.even*(.4+.6*s);for(let i=0;i<2;i++){law.knees[i]=rich.knees[i]*s;law.blocks[i]=rich.blocks[i]*s;}at.thin.x=law.full;at.thin.y=law.even;at.knees.x=law.knees[0];at.knees.y=law.knees[1];}
 const draw=dt=>{reach=reach<wanted?Math.min(wanted,reach+dt*.25):Math.max(wanted,reach-dt*.25);stretch();last[0]=NaN;};
 let gone=false,ready=false,last=[NaN,0,0,0,0,0,0],stamp=-1;
 function lay(){
  const eye=camera.globalPosition,m=camera.getViewMatrix().m,k=Math.tan(camera.fov/2);
  if(Math.abs(eye.x-last[0])+Math.abs(eye.y-last[1])+Math.abs(eye.z-last[2])<.22&&-m[2]*last[3]-m[6]*last[4]-m[10]*last[5]>.99985&&Math.abs(k-last[6])<.004)return;
  last[0]=eye.x;last[1]=eye.y;last[2]=eye.z;last[3]=-m[2];last[4]=-m[6];last[5]=-m[10];last[6]=k;
  at.thin.w=2*k/engine.getRenderHeight();
  pickMeadow(table,order,law,parts,site.half,eye,m,k,k*engine.getAspectRatio(camera));
  for(let i=0;i<parts.length;i++){const part=parts[i],n=part.laid;part.mesh.thinInstanceCount=n;part.mesh.setEnabled(n>0);if(n)part.mesh.thinInstanceBufferUpdated('aTile');}
 }
 const waiting=(async()=>{for(const part of parts){part.mesh.thinInstanceCount=1;await material.forceCompilationAsync(part.mesh,{useInstances:true}).catch(()=>{});part.mesh.thinInstanceCount=0;}ready=!gone;})();
 return {
  waiting,parts,material,table,law,hero:at.hero,get ready(){return ready;},
  update(dt=.016){
   if(gone||!ready)return;const f=map.meadowBrush??focus?.();if(f){at.hero.x=f.x;at.hero.y=f.y;at.hero.z=f.z;at.hero.w=f===map.meadowBrush?f.r:.55;}   // who walks through it presses it aside; in the prologue of chapter 2 it is the lens
   at.on.set(tone.on[0],tone.on[1],tone.on[2],tone.on[3]);at.worm.set(tone.worm[0],tone.worm[1],tone.worm[2],tone.worm[3]);
   material.setInt('lgClearings',clear.count);measure();
   if(stamp!==options.stamp()){stamp=options.stamp();at.site.w=options.amount('scatter');wanted=REACH[options.pace?.('ao')??0];}if(reach!==wanted)draw(dt);
   paint();lay();
  },
  rest(){for(const p of parts)p.mesh.setEnabled(false);last[0]=NaN;},show(on){if(!on)this.rest();last[0]=NaN;},
  cost(){let triangles=0,draws=0;for(const p of parts)if(p.laid){triangles+=p.laid*p.triangles;draws++;}return {draws,triangles,squares:parts.map(p=>p.laid)};},
  dispose(){if(gone)return;gone=true;ready=false;for(const part of parts){part.mesh.dispose();part.buffer.dispose();}material.dispose(false,false);numbers.dispose();},
 };
}
