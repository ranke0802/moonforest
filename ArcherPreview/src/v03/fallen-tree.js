import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';

export const TREE_SPLIT_SECONDS=.46;
const identity=Quaternion.Identity();
// These samples bracket the slopes used by the fall animation. Keep the actual
// painted vertices that can support each section, once per prepared template.
const slopes=[1.09,1.49,1.89].map(a=>({y:Math.cos(a),z:-Math.sin(a)}));
export function* treeSectionSupport(section,positions){
  section.feet??=slopes.map(()=>({d:Infinity,point:Vector3.Zero()}));
  const point=Vector3.Zero();
  for(let i=0;i<positions.length;i+=3){
    if(i%768===0)yield;
    Vector3.FromArrayToRef(positions,i,point);
    section.min.minimizeInPlace(point);
    section.max.maximizeInPlace(point);
    for(let k=0;k<slopes.length;k++){
      const d=point.y*slopes[k].y+point.z*slopes[k].z;
      const foot=section.feet[k];
      if(d<foot.d){foot.d=d;foot.point.copyFrom(point);}
    }
  }
}

// Distances in world metres along and across the fallen trunk. Spread at the
// lower joint opens a crossing while the full-size crown stays with its limb.
const landings={
  '10': {along:-.32,across:-.18,yaw:-.09,lift:.10},
  '110':{along:1.42,across:.22,yaw:.16,lift:.18},
  '111':{along:2.20,across:-.16,yaw:-.08,lift:.09},
};

export function splitFallenTree(state,terrain){
  if(state.splitTree)return;
  const stem=state.pieces.find(p=>p.path==='1');
  if(!stem?.sections)return;
  const matrix=stem.node.computeWorldMatrix(true), inverse=matrix.clone().invert();
  const along=Vector3.TransformNormal(Vector3.Up(),matrix);
  along.y=0;along.normalize();
  const across=new Vector3(along.z,0,-along.x);
  const up=Vector3.TransformNormal(Vector3.Up(),inverse);
  const axis=up.clone().normalize(), meshes=stem.node.getChildMeshes(true);
  state.splitTree=[];
  for(const [section,shape] of stem.sections){
    const landing=landings[section];
    const start=Vector3.Center(shape.min,shape.max);
    const node=new TransformNode(stem.node.name+'-section-'+section,stem.node.getScene());
    node.parent=stem.node;node.rotationQuaternion=Quaternion.Identity();
    node.position.copyFrom(start);
    for(const mesh of meshes){
      if(mesh.metadata?.treeSection!==section)continue;
      mesh.parent=node;
      start.negateToRef(mesh.position);
    }
    const shift=along.scale(landing.along).addInPlace(across.scale(landing.across));
    const end=start.add(Vector3.TransformNormal(shift,inverse));
    const turn=Quaternion.RotationAxis(axis,landing.yaw);
    const contact=Vector3.Zero();
    let dy=-Infinity;
    for(const foot of shape.feet){
      foot.point.subtractToRef(start,contact);
      contact.rotateByQuaternionToRef(turn,contact);
      contact.addInPlace(end);
      Vector3.TransformCoordinatesToRef(contact,matrix,contact);
      dy=Math.max(dy,terrain.heightAt(contact.x,contact.z)-contact.y);
    }
    end.addInPlace(up.scale(dy-.015));
    state.splitTree.push({node,start,end,turn,lift:up.scale(landing.lift)});
  }
}

export function poseSplitTree(state,t){
  if(!state.splitTree)return;
  const travel=1-(1-t)*(1-t),arc=4*t*(1-t);
  for(const p of state.splitTree){
    Vector3.LerpToRef(p.start,p.end,travel,p.node.position);
    p.node.position.x+=p.lift.x*arc;
    p.node.position.y+=p.lift.y*arc;
    p.node.position.z+=p.lift.z*arc;
    Quaternion.SlerpToRef(identity,p.turn,travel,p.node.rotationQuaternion);
  }
}
