import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {firstPersonArm} from './first-person-arms.js';

// Bake the paused warrior's actual skinned hand once. The hammer then swings the
// finished arm as a rigid group; the world actor and its skeleton stay untouched.
// reach: elbow to grip in metres (forge-bench.js FORGE_VIEW.arm).
export function benchArm(sources,side,parent,grip,elbowDirection,across,reach=.38){
 const {parts}=firstPersonArm(sources,null,parent,side),meshes=[];
 for(const {source,mesh} of parts){
  const rig=source.skeleton;
  rig.prepare(true);rig.computeAbsoluteMatrices(true);
  const joint=suffix=>rig.bones.find(b=>b.name.split(':').pop()===side+suffix)?.getAbsolutePosition();
  const wrist=joint('Hand'),elbow=joint('ForeArm');
  if(!wrist||!elbow){mesh.dispose();continue;}
  const finger=joint('HandMiddle2')??joint('HandMiddle1');
  const pivot=finger?Vector3.Lerp(wrist,finger,.72):wrist;
  const axis=elbow.subtract(pivot),length=axis.length();
  if(length<1e-6){mesh.dispose();continue;}
  axis.scaleInPlace(1/length);
  const index=joint('HandIndex1'),pinky=joint('HandPinky1');
  const acrossPalm=index&&pinky?index.subtract(pinky):Vector3.Up();
  let normal=Vector3.Cross(axis,acrossPalm);
  if(normal.lengthSquared()<1e-8)normal=Vector3.Cross(axis,Math.abs(axis.x)<.8?Vector3.Right():Vector3.Forward());
  normal.normalize();const lateral=Vector3.Cross(normal,axis);
  const dstAxis=elbowDirection.clone().normalize(),dstNormal=Vector3.Cross(dstAxis,across).normalize(),dstLateral=Vector3.Cross(dstNormal,dstAxis);
  const scale=reach/length,p=new Vector3();
  for(const [kind,data] of [['position',mesh.getPositionData(true)],['normal',mesh.getNormalsData(true)]]){
   if(!data)continue;
   for(let i=0;i<data.length;i+=3){
    p.set(data[i],data[i+1],data[i+2]);
    if(kind==='position')p.subtractInPlace(pivot).scaleInPlace(scale);
    const x=Vector3.Dot(p,axis),y=Vector3.Dot(p,lateral),z=Vector3.Dot(p,normal);
    p.set(dstAxis.x*x+dstLateral.x*y+dstNormal.x*z,dstAxis.y*x+dstLateral.y*y+dstNormal.y*z,dstAxis.z*x+dstLateral.z*y+dstNormal.z*z);
    if(kind==='position')p.addInPlace(grip);else p.normalize();
    p.toArray(data,i);
   }
   mesh.setVerticesData(kind,data);
  }
  mesh.skeleton=null;mesh.renderingGroupId=0;mesh.metadata={...source.metadata};
  mesh.name='v03-forge-'+side.toLowerCase()+'-forearm';mesh.refreshBoundingInfo();
  meshes.push(mesh);
 }
 return meshes;
}
