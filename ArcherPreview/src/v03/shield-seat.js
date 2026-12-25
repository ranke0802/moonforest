// Where the board of the shield sits on her arm (user 2026-12-25: "리카의 방패가 팔을 뚫고 들어감"). As it came, its upper edge stood in the plates of the upper arm in
// every frame of the run (6 to 9 cm) and in her side (5 cm), and in the thigh when she lunged. Fitted to the points of her body round the shield
// in all her clips and stances (joints/seat-fit.mjs): 5 cm to the side, 1 along, 2.4 off the arm, and turned by 7 degrees.
// Only what is seen moves: the board's node stays in the hand exactly as it was, and a blow is held against the arm of the clips as they came
// (shield-judge.js). One shape serves every shield (equipment.js), so all of them sit alike.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

// In the board's own space (its width x, its length y, its face +z); by: units of it, turn: about its length, tip: about its width (radians).
export const SHIELD_SEAT=Object.freeze({by:Object.freeze([-.161,.032,.075]),turn:-.124,tip:-.023});
// Of the strap, in the same space: from where on (z) it goes with the board, where wholly, and how much of the board's way along the arm.
const STRAP=Object.freeze({arm:-.24,board:-.06,along:.5});
const PARTS=/^Shield_(MountPad|Rivet|Rear_Leather_Pad)/;
/** The points of the board and of what is fixed to its back; the strap reaches from the arm to it. Once per loaded model, before anything copies the mesh. */
export function seatShield(container,{seat=SHIELD_SEAT,on=!/[?&]shieldseat=0\b/.test(globalThis.location?.search??'')}={}){
 const nodes=[...container?.meshes??[],...container?.transformNodes??[]],board=nodes.find(node=>node.name==='Bunnyguard_Shield');if(!on||!board||board.metadata?.seated)return false;
 // asItCame: the face the wolves are pushed with (wolf-v02-shield.js) is measured on the points from before.
 board.metadata={...board.metadata,seated:true,asItCame:board.getVerticesData?.('position')?.slice()};
 const local=node=>Matrix.Compose(node.scaling,node.rotationQuaternion??Quaternion.FromEulerVector(node.rotation),node.position),own=local(board),back=Matrix.Invert(own);
 // p' = turn(p) + by
 const move=Matrix.Compose(Vector3.One(),Quaternion.RotationAxis(Vector3.Right(),seat.tip).multiply(Quaternion.RotationAxis(Vector3.Up(),seat.turn)),Vector3.FromArray(seat.by)),inHand=back.multiply(move).multiply(own);
 const bake=(node,m)=>{for(const mesh of [node,...node.getChildMeshes?.()??[]])if(mesh.getTotalVertices?.()){const to=mesh===node?m:mesh.computeWorldMatrix(true).multiply(Matrix.Invert(node.computeWorldMatrix(true)));mesh.bakeTransformIntoVertices(mesh===node?m:to.multiply(m).multiply(Matrix.Invert(to)));}};
 bake(board,move);
 for(const node of nodes)if(PARTS.test(node.name)&&node.parent===board.parent){const at=local(node);bake(node,at.multiply(inHand).multiply(Matrix.Invert(at)));}
 // The strap stays round the arm where it was; its side to the board goes out to where the board is now (it hung 2.8 cm short of it).
 const slope=Math.tan(-seat.turn),along=seat.by[0]*STRAP.along;
 for(const node of nodes)if(/^Shield_Forearm_Strap/.test(node.name)&&node.parent===board.parent)for(const mesh of [node,...node.getChildMeshes?.()??[]]){
  const p=mesh.getVerticesData?.('position');if(!p)continue;const to=(mesh===node?local(node):mesh.computeWorldMatrix(true).multiply(Matrix.Invert(node.parent.computeWorldMatrix(true)))).multiply(back),from=Matrix.Invert(to),out=new Float32Array(p.length),q=new Vector3();
  for(let i=0;i<p.length;i+=3){Vector3.TransformCoordinatesFromFloatsToRef(p[i],p[i+1],p[i+2],to,q);const t=Math.max(0,Math.min(1,(q.z-STRAP.arm)/(STRAP.board-STRAP.arm))),k=t*t*(3-2*t);q.x+=along*k;q.z+=(seat.by[2]+(q.x-seat.by[0])*slope)*k;Vector3.TransformCoordinatesToRef(q,from,q);out[i]=q.x;out[i+1]=q.y;out[i+2]=q.z;}
  mesh.setVerticesData('position',out);mesh.refreshBoundingInfo();
 }
 return true;
}
