// Lines of a face that depend on where it is seen from (user 2026-12-24, Joachim: "측면에서도 턱선이 보이게 해줘"). The ink hull (character-outlines.js) draws a face's outer
// contour only: turned to the side, jaw and neck run into each other. A row is a thin ribbon lying on an edge of the face, in the ink of the hull and as wide; it comes in
// as the head turns its side to the camera and is hidden by the face itself where it goes round. All rows of a face are one mesh and one draw; strengths are written only
// when they change, nothing is made while it runs.
//   spec: {color:[r,g,b] as the look's `ink`, near?,far?: metres of its own instead of FACE_LINE's, center:[x,y,z], rows:[{side:-1|1 (the head's right | left), shows:'toward'|'away',
//          fade:{from,full,hold,gone} degrees the camera stands to that side, front?: strength at 0, p,n,a,i}]} in the space of the Head joint
//          (Docs: scripts/cast-rig/head2/jaw_line.py reads the jaw's edge off any head and writes it).
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {writeVertices} from '../vertex-write.js';
import {goesWithFigure} from './cast-lighter.js';

// near..far: metres to the camera, beyond which the line is thinner than a pixel and goes. step: a change smaller than this is not written.
export const FACE_LINE=Object.freeze({near:5,far:9,step:.015,fade:Object.freeze({from:12,full:35,hold:120,gone:150})});
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
// Strength of a row with the camera at `yaw` degrees round the head (+ towards its own left): 0..1. It is a function of the view alone, so it neither flickers nor lags at a cut.
export function lineStrength(row,yaw,distance=0,o=FACE_LINE,near=o.near,far=o.far){
 const f=row.fade??o.fade,turned=yaw*row.side*(row.shows==='away'?-1:1),front=row.front??0;
 if(turned<=0)return front*(1-smooth(0,f.from,-turned))*(1-smooth(near,far,distance));
 return (front+(1-front)*smooth(f.from,f.full,turned))*(1-smooth(f.hold,f.gone,turned))*(1-smooth(near,far,distance));
}
// All rows in one set of arrays; spans says where each one's corners are.
export function lineArrays(rows){
 const positions=[],normals=[],indices=[],colors=[],spans=[];
 for(const row of rows){const first=positions.length/3,count=row.a.length;positions.push(...row.p);normals.push(...row.n);for(let k=0;k<count;k++)colors.push(1,1,1,0);for(const i of row.i)indices.push(first+i);spans.push({first,count,row});}
 return {positions,normals,indices,colors,spans};
}
const inverse=new Matrix(),seen=new Vector3(),linear=x=>Math.pow(x,2.2);
// skin: the drawn face, whose picture settings the line shares. Null for a face without lines.
export function createFaceLine({scene,head,spec,skin=null,id='face'}){
 if(!head||!spec?.rows?.length)return null;
 const {spans,...arrays}=lineArrays(spec.rows),data=Object.assign(new VertexData(),arrays),color=new Float32Array(arrays.colors),mesh=new Mesh(id+' / face line',scene),now=spans.map(()=>0);
 data.applyToMesh(mesh,true);mesh.parent=head;mesh.isPickable=false;goesWithFigure(mesh);mesh.hasVertexAlpha=true;mesh.isVisible=false;mesh.receiveShadows=false;
 const paint=new PBRMaterial(id+' / face line-unlit',scene);paint.albedoColor.copyFromFloats(...spec.color.map(linear));paint.unlit=true;paint.disableLighting=true;paint.metallic=0;paint.roughness=1;
 paint.backFaceCulling=false;paint.transparencyMode=PBRMaterial.PBRMATERIAL_ALPHABLEND;paint.disableDepthWrite=true;paint.zOffset=-1;paint.zOffsetUnits=-1;
 if(skin?.material?.imageProcessingConfiguration)paint.imageProcessingConfiguration=skin.material.imageProcessingConfiguration;mesh.material=paint;
 function update(camera=scene.activeCamera){
  if(!camera||!head.isEnabled())return;
  head.getWorldMatrix().invertToRef(inverse);Vector3.TransformCoordinatesToRef(camera.globalPosition,inverse,seen);
  const yaw=Math.atan2(seen.x-(spec.center?.[0]??0),seen.z-(spec.center?.[2]??0))*57.29578,distance=Vector3.Distance(camera.globalPosition,head.getAbsolutePosition());
  let any=false,dirty=false;
  for(let k=0;k<spans.length;k++){
   let s=lineStrength(spans[k].row,yaw,distance,FACE_LINE,spec.near,spec.far);if(s<.01)s=0;any||=s>0;if(s!==0&&s!==1&&Math.abs(s-now[k])<FACE_LINE.step||s===now[k])continue;
   now[k]=s;dirty=true;for(let i=0,o=spans[k].first*4+3,a=spans[k].row.a;i<a.length;i++)color[o+i*4]=a[i]*s;
  }
  if(dirty)writeVertices(mesh,VertexBuffer.ColorKind,color);mesh.isVisible=any;
 }
 const observer=scene.onBeforeCameraRenderObservable?.add(update);
 return {mesh,strengths:now,update,ready:()=>paint.forceCompilationAsync(mesh),dispose(){if(observer)scene.onBeforeCameraRenderObservable.remove(observer);mesh.dispose(false,false);paint.dispose();}};
}
