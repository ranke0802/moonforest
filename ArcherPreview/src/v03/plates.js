// Shoulder plates (user 2026-12-23: things move as their stuff would; metal does not bend). A plate had been shared out between shoulder, arm and chest
// and bent like cloth when the arm went up. Now it is one piece on a joint of its own that turns half as far as the arm (scripts/cast-rig/trinketw.py):
// cloth_plL on the shoulder carries the plate, cloth_pgL on the arm only shows how the arm would hold it.
import {Quaternion} from '@babylonjs/core/Maths/math.vector.js';
const held=new Quaternion(),raised=new Quaternion(),turn=new Quaternion(),inverse=new Quaternion();
export function createPlates(nodes,{share=.5}={}){
 const named=new Map(nodes.map(node=>[node.name.replace('mixamorig:',''),node])),sides=[];
 for(const [s,l] of [['Left','L'],['Right','R']]){const shoulder=named.get(s+'Shoulder'),arm=named.get(s+'Arm'),plate=named.get('cloth_pl'+l),ghost=named.get('cloth_pg'+l);if(!shoulder||!arm||!plate||!ghost)continue;
  const line=[];for(let k=arm;k?.computeWorldMatrix;k=k.parent)line.unshift(k);sides.push({shoulder,arm,plate,line,rest:(plate.rotationQuaternion??=plate.rotation.toQuaternion()).clone(),onArm:(ghost.rotationQuaternion??=ghost.rotation.toQuaternion()).clone()});}
 if(!sides.length)return null;
 return {sides,rest(){for(const o of sides)o.plate.rotationQuaternion.copyFrom(o.rest);},
  update(){for(const o of sides){
   o.line[0].computeWorldMatrix(true);for(let i=1;i<o.line.length;i++){o.line[i].markAsDirty();o.line[i].computeWorldMatrix();}
   o.shoulder.absoluteRotationQuaternion.multiplyToRef(o.rest,held);o.arm.absoluteRotationQuaternion.multiplyToRef(o.onArm,raised);Quaternion.SlerpToRef(held,raised,share,turn);
   Quaternion.InverseToRef(o.shoulder.absoluteRotationQuaternion,inverse);inverse.multiplyToRef(turn,o.plate.rotationQuaternion);o.plate.rotationQuaternion.normalize();o.plate.markAsDirty();}}};
}
