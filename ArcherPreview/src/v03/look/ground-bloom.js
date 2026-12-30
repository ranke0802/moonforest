// The flowers of the meadow on a running map (new look, L1, 2026-12-30): beds of 2 x 2 m (ground-flowers.js), petal by petal near by, a stem and six corners farther off, dots of their colour as far as a dot can be seen. Three draws; which beds are in the
// picture is only asked when the camera has moved, and where they can be at all was worked out once from the same slow noise the shader reads.
// Lifetime: three meshes, one material and one small table for one visit of one map; dispose() frees them.
import {Buffer} from '@babylonjs/core/Buffers/buffer.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import {bare} from './sky-glsl.js';
import {SITE_GLSL,STAND_GLSL} from './ground-glsl.js';
import {SNOW_GLSL} from './ground-snow-glsl.js';
import {TURN_GLSL} from './ground-grass-glsl.js';
import {FLOWER_GLSL} from './ground-flower-glsl.js';
import {CLEARINGS} from './ground-grass.js';
import {RAMP_COUNT} from './ground-colours.js';
import {rampFor} from './ground-cover.js';
import {BED,NUMBERS,PATCH,SEASONS,growBed} from './ground-flowers.js';

// from: where the six corners and where the dots begin; end: the last dots (they have faded into the meadow before). Drawn in with the grass when the phone lies (ground-grass.js: law)
export const BLOOM=Object.freeze({touch:Object.freeze({from:Object.freeze([7,17]),end:62,room:Object.freeze([48,170,560])}),desk:Object.freeze({from:Object.freeze([9,22]),end:76,room:Object.freeze([100,330,900])})});
const vertexSource=light=>`precision highp float;precision highp int;precision highp sampler2D;
in vec4 aRoot;in vec4 aForm;in vec4 aPart;in vec4 aBed;
uniform mat4 viewProjection;uniform vec4 lgSite;uniform vec4 lgFrom;uniform vec4 lgOn;uniform vec4 lgHoldAt;uniform vec4 lgThin;uniform vec4 lgHero;uniform vec4 lgWind;uniform vec4 lgPatch;uniform vec4 lgSeason_;uniform float lgGlow;uniform float lgFar_;uniform int lgClearings;uniform vec4 lgClear[${CLEARINGS}];uniform vec4 lgRamp[${RAMP_COUNT}];
uniform sampler2D lgNoise;uniform sampler2D lgWay;uniform sampler2D lgPlace;uniform sampler2D lgHold;
out vec3 vCol;
${light.glsl}${SNOW_GLSL}${bare(SITE_GLSL)}${bare(STAND_GLSL)}${bare(TURN_GLSL)}${bare(FLOWER_GLSL).replace('lgSeason[int(sort+.5)]','dot(lgSeason_,vec4(step(sort,.5),step(.5,sort)*step(sort,1.5),step(1.5,sort)*step(sort,2.5),step(2.5,sort)))')}
void main(void){lgFlower(aRoot,aForm,aPart,aBed);}`;
const fragmentSource='precision mediump float;in vec3 vCol;void main(void){gl_FragColor=vec4(vCol,1.);}';
export function createBloom({scene,engine,camera,touch,light,sun,options,season,art,site,tone,clear,beds,hero,law}){
 const share=Float32Array.from(SEASONS[season]??SEASONS.summer);let to=null;if(!beds)return null;
 const {from,end,room}=touch?BLOOM.touch:BLOOM.desk,bed=growBed(),{wide,table}=beds;
 const material=new ShaderMaterial('look-flowers',scene,{vertexSource:vertexSource(light),fragmentSource},{attributes:['aRoot','aForm','aPart','aBed'],uniforms:['viewProjection','lgSite','lgFrom','lgOn','lgHoldAt','lgThin','lgHero','lgWind','lgPatch','lgSeason_','lgGlow','lgFar_','lgClearings','lgClear','lgRamp',...light.names],samplers:['lgNoise','lgWay','lgPlace','lgHold',...light.samplers]});
 material.backFaceCulling=false;light.wear(material);const thin=new Vector4(0,0,0,.002),on=new Vector4(1,1,1,1),bloom=new Vector4(...share);
 material.setVector4('lgSite',new Vector4(site.half,.5/site.half,0,0));material.setVector4('lgFrom',new Vector4(0,0,0,0));material.setVector4('lgOn',on);material.setVector4('lgHoldAt',site.holdAt);material.setVector4('lgThin',thin);material.setVector4('lgHero',hero);material.setVector4('lgWind',sun.wind);material.setVector4('lgPatch',new Vector4(PATCH,0,0,0));material.setVector4('lgSeason_',bloom);
 material.setFloat('lgGlow',1);material.setFloat('lgFar_',end);material.setInt('lgClearings',0);material.setArray4('lgClear',clear.numbers);const paint=rampFor(material,tone);
 material.setTexture('lgNoise',art.noise);material.setTexture('lgWay',site.wayTexture);material.setTexture('lgPlace',site.placeTexture);material.setTexture('lgHold',site.holdTexture);
 const buffer=new Buffer(engine,bed.data,false,NUMBERS),corners=bed.data.length/NUMBERS,parts=[bed.indices,bed.far,bed.dots].map((indices,i)=>{
  const mesh=new Mesh('look-flowers-'+i,scene),still=new Float32Array(room[i]*16),lay=new Float32Array(room[i]*4);for(let k=0;k<room[i];k++)still[k*16]=still[k*16+5]=still[k*16+10]=still[k*16+15]=1;
  for(const [kind,offset] of [['aRoot',0],['aForm',4],['aPart',8]])mesh.setVerticesBuffer(buffer.createVertexBuffer(kind,offset,4,NUMBERS));
  mesh.setIndices(indices,corners);mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;mesh.freezeWorldMatrix();
  mesh.thinInstanceSetBuffer('matrix',still,16,true);mesh.thinInstanceSetBuffer('aBed',lay,4,false);mesh.thinInstanceCount=0;mesh.setEnabled(false);return {mesh,lay,laid:0,triangles:indices.length/3};
 });
 const reach=Math.ceil(end/BED)+1,squares=[];for(let a=-reach;a<=reach;a++)for(let b=-reach;b<=reach;b++)if(Math.hypot(a,b)*BED<end+BED)squares.push([a,b]);squares.sort((p,q)=>Math.hypot(...p)-Math.hypot(...q));
 const order=new Int16Array(squares.length*2);squares.forEach(([a,b],i)=>{order[i*2]=a;order[i*2+1]=b;});
 let ready=false,gone=false,last=[NaN,0,0,0,0,0,0],stamp=-1;
 const waiting=(async()=>{for(const part of parts){part.mesh.thinInstanceCount=1;await material.forceCompilationAsync(part.mesh,{useInstances:true}).catch(()=>{});part.mesh.thinInstanceCount=0;}ready=!gone;})();
 function lay(){
  const eye=camera.globalPosition,m=camera.getViewMatrix().m,fx=-m[2],fy=-m[6],fz=-m[10],k=Math.tan(camera.fov/2),view=k*engine.getAspectRatio(camera);
  if(Math.abs(eye.x-last[0])+Math.abs(eye.y-last[1])+Math.abs(eye.z-last[2])<.26&&fx*last[3]+fy*last[4]+fz*last[5]>.9998&&Math.abs(k-last[6])<.004)return;
  last[0]=eye.x;last[1]=eye.y;last[2]=eye.z;last[3]=fx;last[4]=fy;last[5]=fz;last[6]=k;thin.w=2*k/engine.getRenderHeight();
  const cx=Math.floor((eye.x+site.half)/BED),cz=Math.floor((eye.z+site.half)/BED),sideRoom=1.9*Math.sqrt(1+view*view),topRoom=2.1*Math.sqrt(1+k*k),hold=site.hold,rowOf=hold.n,drawn=law?Math.min(1,law.knees[1]/law.whole):1,last_=end*(.45+.55*drawn);for(let i=0;i<parts.length;i++)parts[i].laid=0;material.setFloat('lgFar_',last_);
  for(let i=0;i<order.length;i+=2){
   const c=cx+order[i],r=cz+order[i+1];if(c<0||r<0||c>=wide||r>=wide)continue;const id=(r*wide+c)*4;if(!(table[id]|table[id+1]|table[id+2]|table[id+3]))continue;
   const x=(c+.5)*BED-site.half,z=(r+.5)*BED-site.half,gx=Math.min(rowOf-1,Math.round((x+hold.size/2)/hold.size*(rowOf-1))),gz=Math.min(rowOf-1,Math.round((hold.size/2-z)/hold.size*(rowOf-1))),dx=x-eye.x,dy=hold.data[(gz*rowOf+gx)*4]+.3-eye.y,dz=z-eye.z,ahead=dx*fx+dy*fy+dz*fz;
   if(ahead<-1.5||Math.abs(dx*m[0]+dy*m[4]+dz*m[8])>ahead*view+sideRoom||Math.abs(dx*m[1]+dy*m[5]+dz*m[9])>ahead*k+topRoom)continue;
   const d=Math.sqrt(dx*dx+dz*dz)-1.41;if(d>last_)break;const far=d<from[0]*drawn?0:d<from[1]*drawn?1:2,part=parts[far];
   for(let sort=0;sort<4;sort++){if(!table[id+sort]||share[sort]<=.01||part.laid>=room[far])continue;const o=part.laid++*4;part.lay[o]=x;part.lay[o+1]=z;part.lay[o+2]=(c*7+r*13+sort*3)&7;part.lay[o+3]=sort;}
  }
  for(let i=0;i<parts.length;i++){const p=parts[i];p.mesh.thinInstanceCount=p.laid;p.mesh.setEnabled(p.laid>0);if(p.laid)p.mesh.thinInstanceBufferUpdated('aBed');}
 }
 return {
  waiting,parts,material,get ready(){return ready;},get calm(){return !ready||to===null&&stamp===options.stamp();},
  // the season turns: what fades goes on standing until it is gone
  season(name){to=SEASONS[name]??SEASONS.summer;},rest(){for(const p of parts)p.mesh.setEnabled(false);last[0]=NaN;},show(seen){if(!seen)this.rest();last[0]=NaN;},
  update(dt=0){if(gone||!ready)return;if(to){let left=0;for(let i=0;i<4;i++){const d=to[i]-share[i],step=Math.min(Math.abs(d),dt*.5);share[i]+=Math.sign(d)*step;left+=Math.abs(d)-step;}bloom.copyFromFloats(share[0],share[1],share[2],share[3]);last[0]=NaN;if(left<1e-4)to=null;}paint();on.copyFromFloats(tone.on[0],tone.on[1],tone.on[2],tone.on[3]);material.setInt('lgClearings',clear.count);if(stamp!==options.stamp()){stamp=options.stamp();material.setFloat('lgGlow',options.amount('scatter'));}},
  /** which beds are in the picture: asked when the frame is drawn (ground-part.js) */
  lay(){if(!gone&&ready)lay();},
  cost(){let draws=0,triangles=0;for(const p of parts)if(p.laid){draws++;triangles+=p.laid*p.triangles;}return {draws,triangles,beds:parts.map(p=>p.laid)};},
  dispose(){if(gone)return;gone=true;ready=false;for(const p of parts)p.mesh.dispose();buffer.dispose();material.dispose(false,false);},
 };
}
