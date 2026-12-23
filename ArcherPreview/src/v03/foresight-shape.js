// The red shape of a beast that will charge (foresight-fx.js): its own body as it is when the charge strikes, set down once as a
// still mesh while the foe is being prepared (wolf-v02-telegraph.js), one per kind. Up to three of it run the way ahead of the
// beast, one behind the other, and become one where it will strike. Thin instances: one draw call for all of a kind.
// The numbers stay for the page; the mesh is made when the first of its kind charges and goes with reset() (map leave).
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';

const baked=new Map(),COPIES=3,HERD=4,LAG=[0,.17,.34],WEIGHT=[1,.55,.30],BIGGER=1.13;
const kindOf=foe=>foe.regularWolfId??foe.kind;
// The body as it is posed now, in metres from where the actor stands: the actor's own size (a wolf's is about two) is in it.
export function bakeForesightShape(foe,key=kindOf(foe)){
 if(baked.has(key))return baked.get(key);let shape=null;
 try{
  foe.actor.computeWorldMatrix(true);const own=foe.actor.scaling,inverse=Matrix.Invert(foe.actor.getWorldMatrix()).multiply(Matrix.Scaling(own?.x??1,own?.y??1,own?.z??1)),positions=[],normals=[],indices=[],skin=new Matrix(),part=new Matrix(),at=new Vector3(),n=new Vector3();
  for(const mesh of foe.asset.meshes){
   if(!(mesh.getTotalVertices?.()>0)||/outline|ink/i.test(mesh.name))continue;
   const p=mesh.getVerticesData('position'),m=mesh.getVerticesData('normal'),index=mesh.getIndices();if(!p||!m||!index)continue;
   const bones=mesh.skeleton?mesh.getVerticesData('matricesIndices'):null,weights=bones?mesh.getVerticesData('matricesWeights'):null;let palette=null;
   if(bones&&weights){mesh.skeleton.prepare(true);palette=mesh.skeleton.getTransformMatrices(mesh);}
   const world=mesh.computeWorldMatrix(true).multiply(inverse),base=positions.length/3;
   for(let i=0;i<p.length/3;i++){
    at.set(p[i*3],p[i*3+1],p[i*3+2]);n.set(m[i*3],m[i*3+1],m[i*3+2]);
    if(palette){skin.reset();for(let k=0;k<4;k++){const w=weights[i*4+k];if(w>0){Matrix.FromFloat32ArrayToRefScaled(palette,bones[i*4+k]*16,w,part);skin.addToSelf(part);}}Vector3.TransformCoordinatesToRef(at,skin,at);Vector3.TransformNormalToRef(n,skin,n);}
    Vector3.TransformCoordinatesToRef(at,world,at);Vector3.TransformNormalToRef(n,world,n);n.normalize();positions.push(at.x,at.y,at.z);normals.push(n.x,n.y,n.z);
   }
   for(let i=0;i<index.length;i++)indices.push(index[i]+base);
  }
  if(indices.length){
   // From the front to the back: it runs at whoever sees it, so the nearest skin is painted first and hides the rest of it.
   // One flat shape in one draw, no pass before it.
   const far=i=>positions[indices[i]*3+2]+positions[indices[i+1]*3+2]+positions[indices[i+2]*3+2],order=Array.from({length:indices.length/3},(_,i)=>i*3).sort((a,b)=>far(b)-far(a)),sorted=[];for(const i of order)sorted.push(indices[i],indices[i+1],indices[i+2]);indices.length=0;for(const i of sorted)indices.push(i);
   let reach=0;for(let i=2;i<positions.length;i+=3)reach=Math.max(reach,positions[i]);shape={key,positions:new Float32Array(positions),normals:new Float32Array(normals),indices:positions.length/3>65535?new Uint32Array(indices):new Uint16Array(indices),reach};}
 }catch(error){console.warn('[MoonForest 0.4] foresight shape',key,error);}
 baked.set(key,shape);return shape;
}

const vertex=`precision highp float;
attribute vec3 position;attribute vec3 normal;attribute float strength;
uniform mat4 viewProjection;uniform vec3 uEye;
varying vec3 vNormal;varying vec3 vEye;varying float vStrength;varying float vHigh;
#include<instancesDeclaration>
void main(){
 #include<instancesVertex>
 vec4 p=finalWorld*vec4(position,1.);vNormal=normalize(mat3(finalWorld)*normal);vEye=uEye-p.xyz;vStrength=strength;vHigh=position.y;gl_Position=viewProjection*p;
}`;
const fragment=`precision highp float;
uniform float uNear;
varying vec3 vNormal;varying vec3 vEye;varying float vStrength;varying float vHigh;
void main(){
 if(vStrength<=.004)discard;
 vec3 n=normalize(vNormal);float rim=1.-abs(dot(n,normalize(vEye))),line=smoothstep(.66,.80,rim);
 vec3 col=mix(mix(vec3(.26,.014,.030),vec3(.70,.085,.105),smoothstep(-.5,.9,n.y)),vec3(1.,.227,.188),max(line,uNear*.30));
 float a=(.62+.32*line+.10*uNear)*vStrength*smoothstep(-.02,.14,vHigh);
 gl_FragColor=vec4(col*a,a);
}`;

export function createForesightShapes({scene}){
 const material=new ShaderMaterial('v03-foresight-shape',scene,{vertexSource:vertex,fragmentSource:fragment},{attributes:['position','normal','strength'],uniforms:['world','viewProjection','uEye','uNear'],needAlphaBlending:true});
 material.backFaceCulling=true;material.disableDepthWrite=false;material.forceDepthWrite=true;material.alphaMode=Constants.ALPHA_PREMULTIPLIED;material.setFloat('uNear',0);material.setVector3('uEye',Vector3.Zero());
 const rows=new Map(),turn=new Matrix();let disposed=false,live=0;
 function build(shape){
  const mesh=new Mesh('v03-foresight-shape-'+shape.key,scene),data=new VertexData();data.positions=shape.positions;data.normals=shape.normals;data.indices=shape.indices;data.applyToMesh(mesh);
  mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;
  const matrices=new Float32Array(16*COPIES*HERD),strengths=new Float32Array(COPIES*HERD);for(let i=0;i<COPIES*HERD;i++)Matrix.IdentityReadOnly.copyToArray(matrices,i*16);
  mesh.thinInstanceSetBuffer('matrix',matrices,16,false);mesh.thinInstanceSetBuffer('strength',strengths,1,false);mesh.thinInstanceCount=1;mesh.setEnabled(false);
  return {mesh,matrices,strengths,count:0,near:0,reach:shape.reach*BIGGER};
 }
 // A small body stands in for the program before the first beast comes.
 const probe=build({key:'probe',positions:new Float32Array([0,0,0,.01,0,0,0,.01,0]),normals:new Float32Array([0,0,1,0,0,1,0,0,1]),indices:new Uint16Array([0,1,2]),reach:0});
 const preparation=prepareModelShaders({meshes:[probe.mesh]},{includeInstanceVariants:false,keepPrograms:true});
 return {
  preparation,
  // The shape of this foe's kind, or null: nobody of it was prepared here.
  of(foe){const shape=baked.get(kindOf(foe));if(!shape||disposed)return null;let row=rows.get(shape.key);if(!row)rows.set(shape.key,row=build(shape));return row;},
  // The same ahead of time. true: it was made just now.
  make(foe){const before=rows.size;this.of(foe);return rows.size>before;},
  begin(_clock,eye){live=0;material.setVector3('uEye',eye);for(const row of rows.values()){row.count=0;row.near=0;}},
  // slot: x, y, z, yaw, arrive (metres), near, wipe, length, strength; run: 0 it sets out .. 1 it is there.
  show(row,slot,run,ground){
   const sin=Math.sin(slot.yaw),cos=Math.cos(slot.yaw),left=Math.max(0,Math.min(1,(slot.arrive-slot.wipe*slot.length)/.9))*slot.strength*(slot.after>=0?Math.max(0,1-slot.after/.12):1);
   row.near=Math.max(row.near,slot.near);
   for(let i=0;i<COPIES&&row.count<COPIES*HERD;i++){
    const k=Math.max(0,Math.min(1,run-LAG[i]));if(i&&(k<=0||k>=1))continue;
    const far=slot.arrive*k*k*(3-2*k),x=slot.x+sin*far,z=slot.z+cos*far,h=ground(x,z),o=row.count++;
    Matrix.RotationYToRef(slot.yaw,turn);const m=turn.m,a=row.matrices,b=o*16;for(let c=0;c<16;c++)a[b+c]=m[c]*(c<12?BIGGER:1);
    a[b+12]=x;a[b+13]=Number.isFinite(h)?h:slot.y;a[b+14]=z;a[b+15]=1;row.strengths[o]=WEIGHT[i]*left*Math.min(1,run*5);
   }
  },
  end(ready){
   let near=0;for(const row of rows.values()){
    const on=ready&&row.count>0;if(on){row.mesh.thinInstanceCount=row.count;row.mesh.thinInstanceBufferUpdated('matrix');row.mesh.thinInstanceBufferUpdated('strength');near=Math.max(near,row.near);live+=row.count;}
    if(row.mesh.isEnabled(false)!==on)row.mesh.setEnabled(on);
   }
   material.setFloat('uNear',near);
  },
  reset(){for(const row of rows.values())row.mesh.dispose(false,false);rows.clear();live=0;},
  inspect:()=>({live,kinds:[...rows.keys()]}),
  dispose(){if(disposed)return;disposed=true;this.reset();probe.mesh.dispose(false,false);material.dispose();},
 };
}
