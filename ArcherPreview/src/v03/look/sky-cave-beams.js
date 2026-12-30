// "shafts" in the witch's cave: the moon comes down through the open roof in three places (cave-sanctuary.js), until now as three glass cones with stripes. Here each is a bundle of thin sheets of light that always
// turn their broad side to the eye: one wide and faint, some narrow and brighter, no two alike, with slow folds along them and dust that sinks through. One drawing, 30 triangles; the noise is the look's own tile.
// Lifetime: one visit of the cave; dispose() frees one mesh and shows the cones again. The cones go on saying whether there is anything to see (a domain, a told picture).
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {bare} from './sky-glsl.js';
import {CAVE_NEW} from '../cave-new/switch.js';
import {SHAFT_ENDS} from '../cave-new/places.js';

// Middle, width above and below, length: the same three places as the cones; all lean by .14.
export const SHAFTS=Object.freeze([[-15,9.5,8.5,4,10,26],[-38,10.5,39,2.4,5.8,24],[7,10.5,25,2.5,6,24]].map(Object.freeze));
const LEAN=.14,SHEETS=4,CONE=/^v03-cave-ray-\d/;
// The sheets of one shaft: where they stand in it (share of its half width, angle), how wide, how bright.
export function sheetsOf([x,y,z,above,below,long],k=0){
 const s=Math.sin(LEAN)*long/2,c=Math.cos(LEAN)*long/2;return sheetsBetween([x-s,y-c,z],[x+s,y+c,z],below,above,k);
}
/** The same for a shaft from one place to another (the new cave: from the hole in the roof to what its light falls on). */
export function sheetsBetween(low,high,below,above,k=0,warm=0){
 const rows=[];
 for(let i=0;i<=SHEETS;i++){
  const wide=i===0,a=k*1.9+i*2.399963,r=wide?0:.10+.46*Math.sqrt((i-.5)/SHEETS),w=wide?1:.34+.26*(((i*.618+k*.37)%1)),dx=Math.cos(a)*r,dz=Math.sin(a)*r;
  rows.push([low[0]+dx*below/2,low[1],low[2]+dz*below/2,w*below/2, high[0]+dx*above/2,high[1],high[2]+dz*above/2,w*above/2, (k*.413+i*.271)%1,wide?.60:.26+.22*((i*.77+k*.21)%1),wide?0:1,warm]);
 }
 return rows;
}
const VERTEX=light=>bare(`precision highp float;
attribute vec3 position;attribute vec4 low;attribute vec4 high;attribute vec4 how;
uniform mat4 viewProjection;varying vec3 vAt;varying vec4 vHow;${CAVE_NEW?'varying float vWarm;':''}
${light.glsl}
void main(){${CAVE_NEW?'vWarm=how.w;':''}
 vec3 axis=high.xyz-low.xyz,p=mix(low.xyz,high.xyz,position.y),eye=lkEye.xyz-p;float w=mix(low.w,high.w,position.y),far=length(cross(normalize(axis),eye));
 // whoever stands in the light does not see its sheets
 float near=smoothstep(.35,1.5,far/max(w,.3));
 p+=normalize(cross(axis,eye))*position.x*w;vAt=vec3(position.x,position.y,position.y*length(axis));vHow=vec4(how.x,how.y*near,how.z,position.x*w);gl_Position=viewProjection*vec4(p,1.);
}`);
const FRAGMENT=light=>bare(`precision highp float;
varying vec3 vAt;varying vec4 vHow;${CAVE_NEW?'varying float vWarm;':''}uniform vec4 power;
${light.glsl}
void main(){
 float x=vAt.x,edge=1.-x*x;edge*=edge*mix(1.,edge,vHow.z);float t=lkToward.w,s=vHow.x;
 // folds that run all the way down and wander slowly, dust in slow clouds, and single grains that catch the light
 float folds=texture2D(lkTile,vec2(x*mix(.11,.045,vHow.z)+s*3.7,s*.61+t*.0013)).r,cloud=texture2D(lkTile,vec2(vHow.w*.035+s,vAt.z*.022+t*.0035)).r,grain=texture2D(lkTile,vec2(vHow.w*.31+s*5.+t*.002,vAt.z*.31+t*.011)).b;
 float a=edge*vHow.y*mix(.66,1.16,smoothstep(.22,.78,folds))*mix(.72,1.18,cloud)*smoothstep(0.,.20,vAt.y)*(1.-smoothstep(.62,1.,vAt.y));
 a+=edge*vHow.z*smoothstep(.79,.87,grain)*.55*vHow.y*smoothstep(.05,.3,vAt.y)*(1.-smoothstep(.35,.6,vAt.y));
 gl_FragColor=vec4(${CAVE_NEW?'mix(power.rgb,vec3(1.,.66,.42),vWarm)':'power.rgb'}*min(a*power.w,.5),1.);
}`);
export function createCaveBeams(ctx){
 const {scene,light,options}=ctx,mesh=new Mesh('look-cave-beams',scene),d=new VertexData();d.positions=[-1,0,0,1,0,0,1,1,0,-1,1,0];d.indices=[0,1,2,0,2,3];d.applyToMesh(mesh);
 mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;mesh.alphaIndex=900;mesh.metadata={caveNoShadow:true};mesh.setEnabled(false);
 const rows=CAVE_NEW?SHAFT_ENDS.flatMap((s,k)=>sheetsBetween(s.low,s.high,s.below,s.above,k,s.warm??0)):SHAFTS.flatMap(sheetsOf),n=rows.length,matrix=new Float32Array(n*16),low=new Float32Array(n*4),high=new Float32Array(n*4),how=new Float32Array(n*4);
 rows.forEach((r,i)=>{matrix[i*16]=matrix[i*16+5]=matrix[i*16+10]=matrix[i*16+15]=1;low.set(r.slice(0,4),i*4);high.set(r.slice(4,8),i*4);how.set(r.slice(8),i*4);});
 mesh.thinInstanceSetBuffer('matrix',matrix,16,true);mesh.thinInstanceSetBuffer('low',low,4,true);mesh.thinInstanceSetBuffer('high',high,4,true);mesh.thinInstanceSetBuffer('how',how,4,true);
 const material=new ShaderMaterial('look-cave-beams',scene,{vertexSource:VERTEX(light),fragmentSource:FRAGMENT(light)},{attributes:['position','low','high','how'],uniforms:['viewProjection','power',...light.names],samplers:[...light.samplers],needAlphaBlending:true});
 material.backFaceCulling=false;material.disableDepthWrite=true;material.alphaMode=Constants.ALPHA_SCREENMODE;light.wear(material);material.setVector4('power',new Vector4(.60,.84,1,.34));mesh.material=material;
 // The cones are made when the cave is entered, in the same moment as this: looked for until they are there.
 let cones=[],wait=0,disposed=false;const veiled=new Set();
 function find(){cones=scene.meshes.filter(m=>CONE.test(m.name));for(const cone of cones)if(cone.isVisible){cone.isVisible=false;veiled.add(cone);}}
 return {
  mesh,
  update(dt){
   if(disposed)return;if((wait-=dt)<=0){wait=cones.length?2:.25;if(!cones.length||cones[0].isDisposed())find();}
   const shown=options.on('shafts')&&(!cones.length||cones[0].isEnabled());if(mesh.isEnabled(false)!==shown)mesh.setEnabled(shown);
  },
  show(on){if(disposed)return;if(!on)mesh.setEnabled(false);for(const cone of veiled)if(!cone.isDisposed())cone.isVisible=!on;},
  cost(){return {draws:mesh.isEnabled(false)?1:0,triangles:n*2,textureMB:0};},
  dispose(){if(disposed)return;disposed=true;for(const cone of veiled)if(!cone.isDisposed())cone.isVisible=true;veiled.clear();cones=[];material.dispose();mesh.dispose();},
 };
}
