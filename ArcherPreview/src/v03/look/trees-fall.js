// A tree that is felled goes on being the new tree: the game's own wreck (v03/destruction-visual.js) keeps the hinge, the sway and what one bumps against, the new crown and trunk follow that hinge,
// and a stump of the new trunk stays. The game's painted pieces are only not drawn. Once a fallen tree is struck a second time and parts (splitFallenTree), the game's pieces take over again.
// Up to four of them lie on a map in this way at once; a fifth shows the game's own pieces.
// A tree that is only struck shakes: the game turns its own old tree about its foot for a second (scenery-strikes.js startSway). Nobody sees that one any more; the new one leans with it, by the same numbers.
// Lifetime: with the part; nothing of its own on the graphics chip but sixteen numbers a tree.
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
export const FELL_MOST=4,CUT=.55;
const A=new Matrix(),B=new Matrix(),P=new Vector3(),REACH=5.5,LEAST=.0005;
/** What the hinge has turned since the tree stood: a matrix for places in the world. node: the upper piece, its parent stands where the tree stood. */
export function hinge(node,out=new Matrix()){
 const own=node.computeWorldMatrix(true),stood=node.parent.computeWorldMatrix(true);own.getTranslationToRef(P);
 stood.invertToRef(A);A.setRowFromFloats(3,0,0,0,1);B.copyFrom(own);B.setRowFromFloats(3,0,0,0,1);A.multiplyToRef(B,out);
 // about the hinge: w' = (w - p) M + p
 const m=out.m,x=P.x-(P.x*m[0]+P.y*m[4]+P.z*m[8]),y=P.y-(P.x*m[1]+P.y*m[5]+P.z*m[9]),z=P.z-(P.x*m[2]+P.y*m[6]+P.z*m[10]);return out.setRowFromFloats(3,x,y,z,1);
}
/** A tree leans about its foot: x, z are the two turns of facing (radians) in the frame of its root. */
export function lean(root,x,z,foot,out=new Matrix()){
 const angle=Math.hypot(x,z)||1e-9;P.copyFromFloats(x/angle,0,z/angle);Vector3.TransformNormalToRef(P,root.computeWorldMatrix(),P);P.normalize();Matrix.RotationAxisToRef(P,angle,out);
 const m=out.m,a=foot.x,b=foot.y,c=foot.z;return out.setRowFromFloats(3,a-(a*m[0]+b*m[4]+c*m[8]),b-(a*m[1]+b*m[5]+c*m[9]),c-(a*m[2]+b*m[6]+c*m[10]),1);
}
export function createFalls({scene}){
 const shaken=new Map(),close=[];let look=0;
 const list=[],numbers=new Float32Array(16*FELL_MOST),M=new Matrix();let wait=0,disposed=false;for(let i=0;i<FELL_MOST;i++)Matrix.IdentityReadOnly.copyToArray(numbers,i*16);
 const find=id=>scene.getTransformNodeByName?.('fallen-'+id+'-1')??scene.getTransformNodeByName?.('wreck-'+id+'-1')??null;
 const drawn=(f,on)=>{for(const mesh of f.root.getChildMeshes())if(/-paint$/.test(mesh.name)&&mesh.isVisible!==on)mesh.isVisible=on;};
 function drop(f){f.row.fell=null;f.row.cut=0;if(!f.root.isDisposed?.())drawn(f,true);list.splice(list.indexOf(f),1);}
 const free=()=>{for(let at=0;at<FELL_MOST;at++){if(list.some(f=>f.at===at))continue;let taken=false;for(const own of shaken.values())if(own===at)taken=true;if(!taken)return at;}return -1;};
 function still(row){row.phase%=100;shaken.delete(row);}
 function shake(dt,rows,records,at){
  let changed=false;if((look-=dt)<=0){look=.25;close.length=0;if(at)for(let i=0;i<rows.length;i++){const row=rows[i],dx=row.x-at.x,dz=row.z-at.z;if(dx*dx+dz*dz<REACH*REACH&&records[row.place].record?.facing?.rotation)close.push(row);}}
  for(let i=0;i<close.length;i++){const row=close[i],record=records[row.place]?.record,turn=record?.facing?.rotation;if(!turn||row.fell||record.facing.isDisposed?.())continue;const x=turn.x,z=turn.z;
   if(Math.abs(x)+Math.abs(z)<LEAST){if(shaken.has(row)){still(row);changed=true;}continue;}
   let slot=shaken.get(row);if(slot===undefined){slot=free();if(slot<0)continue;shaken.set(row,slot);row.phase=row.phase%100+100*(slot+1);}
   lean(record.root,x,z,row,M).copyToArray(numbers,slot*16);changed=true;}
  // one that she has left behind while it shook stands still again
  for(const row of shaken.keys())if(!close.includes(row)){still(row);changed=true;}
  return changed;
 }
 return {
  numbers,get ghosts(){return list.map(f=>f.ghost);},get turning(){return list.length>0||shaken.size>0;},
  /** rows whose record the game has struck out: true when the list of what is drawn has changed. */
  update(dt,rows,records,at=null){
   if(disposed)return false;let changed=shake(dt,rows,records,at);const looked=(wait-=dt)<=0;
   if(looked){wait=.12;
    for(let i=0;i<rows.length;i++){const row=rows[i],record=records[row.place].record;if(!record?.destructionHidden){if(row.fell){drop(row.fell);changed=true;}continue;}
     if(row.fell||list.length>=FELL_MOST)continue;const node=find(records[row.place].id);if(!node?.parent?.isEnabled?.())continue;
     const slot=free();if(slot<0)continue;if(shaken.has(row))still(row);const f={row,node,root:node.parent,at:slot,ghost:{...row,fell:null,none:false,veil:1,cut:-CUT,level:0,goal:0,phase:row.phase%100+100*(slot+1)}};row.fell=f;row.cut=CUT;list.push(f);changed=true;}}
   for(let i=0;i<list.length;i++){
    const f=list[i];if(f.node.isDisposed?.()||looked&&f.node.getChildTransformNodes(true).some(n=>n.name.includes('-section-'))){f.row.done=true;drop(f);changed=true;i--;continue;}
    drawn(f,false);hinge(f.node,M);const o=f.at*16;for(let k=0;k<16;k++)if(Math.abs(numbers[o+k]-M.m[k])>1e-5){M.copyToArray(numbers,o);changed=true;break;}
   }
   return changed;
  },
  reset(){for(const f of [...list])drop(f);for(const row of [...shaken.keys()])still(row);close.length=0;look=0;},
  dispose(){disposed=true;this.reset();},
 };
}
