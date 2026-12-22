// The longsword of the companion who is not being played (0.4, chapter 2): a copy of the very blade, scabbard and belt
// the warrior carries, seated on his joints (party-body.js seat()), so changing hands never changes the sword. Copies
// share geometry, materials and outline with the originals; dispose() releases the copies only.
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {DEFAULT_SCABBARD_CONFIG} from '../scabbard-stance.js';

// hip: his hips are broader than hers and her two-handed grip would stand before his chest: metres outward (his left),
// up and forward from her place; the sheath swung further back about its throat and its tip turned in behind the hand
// (radians). Measured with scripts/check-penetration.js in nine moments of standing, walking and running.
export const SWORD_SEAT=Object.freeze({out:.024,up:-.062,fwd:.048,swing:-.54,splay:-.2});
// In the saddle she sits behind him: the sheath swings clear of her lap.
export const SWORD_SADDLE=Object.freeze({out:.07,up:0,fwd:.05,swing:-.54,splay:.06});
const turnOf=at=>Quaternion.RotationAxis(new Vector3(0,0,1),at.swing).multiply(Quaternion.RotationAxis(new Vector3(1,0,0),at.splay));
// The same seat for the warrior's own scabbard while he is the one being played (warrior-scabbard.js wear()).
export function wornSeat(at=SWORD_SEAT,rest=DEFAULT_SCABBARD_CONFIG){
 const angles=turnOf(at).multiply(Quaternion.RotationYawPitchRoll(rest.rotY,rest.rotX,rest.rotZ)).toEulerAngles();
 return {posX:rest.posX+at.fwd,posY:rest.posY+at.up,posZ:rest.posZ-at.out,rotX:angles.x,rotY:angles.y,rotZ:angles.z};
}
export function createPartySword({scene,actor,scabbard,body,heroAsset,heroScale=1}){
 const nodes=actor.getDescendants(false),find=name=>nodes.find(node=>node.name===name&&!node.isDisposed?.()),source=find('Golden_Oathblade'),home=scabbard?.swordHomeInfo;
 if(!source||!home)return null;
 const holder=(name,joint)=>{const seat=body.seat(joint,heroAsset,heroScale),node=new TransformNode(name,scene);node.parent=seat.node;node.rotationQuaternion=seat.turn;node.scaling.setAll(seat.size);return node;};
 const hand=holder('party-sword-hand','RightHand'),hip=holder('party-sword-hip','Hips');
 // Joint space of her hips: +x forward, +y up, -z to the left. Sheath and straps turn together about the throat.
 const throat=(scabbard.scabbardAnchor??find('v03-scabbard-anchor'))?.position.clone(),worn=[],arm=new Vector3();
 const seat=node=>{if(throat)worn.push({node,from:node.position.subtract(throat),turn:(node.rotationQuaternion??=Quaternion.FromEulerVector(node.rotation)).clone()});return node;};
 const hang=at=>{const swing=turnOf(at);for(const {node,from,turn} of worn){from.rotateByQuaternionToRef(swing,arm);node.position.copyFromFloats(throat.x+arm.x+at.fwd,throat.y+arm.y+at.up,throat.z+arm.z-at.out);swing.multiplyToRef(turn,node.rotationQuaternion);}};
 const show=node=>{for(const mesh of [node,...node.getDescendants(false)]){mesh.setEnabled?.(true);if(mesh.getTotalVertices){mesh.isVisible=true;mesh.isPickable=false;}}return node;};
 const blade=show(source.clone('party-blade',hand)),anchorSource=scabbard.scabbardAnchor??find('v03-scabbard-anchor'),beltSource=scabbard.beltHarnessMesh??find('v03-scabbard-belt-harness');
 // The scabbard's own blade socket may hold the original sword right now: only the sheath itself is copied.
 let anchor=null;if(anchorSource){const inside=source.parent!==home.parent?source.parent:null;if(inside)source.parent=null;anchor=show(anchorSource.clone('party-scabbard',hip));if(inside)source.parent=inside;seat(anchor);}
 if(beltSource&&anchor)seat(show(beltSource.clone('party-belt',hip)));
 hang(SWORD_SEAT);let riding=false;
 // Taken off and laid on the ground beside him while he sits: the sheath flat, its mouth along `yaw`.
 const ground=new TransformNode('party-sword-laid',scene),along=new Vector3(),side=new Vector3();ground.rotationQuaternion=new Quaternion();const belt=worn.find(row=>row.node!==anchor)?.node??null;
 const rested=scabbard.sheathedPose,size=scabbard.combatSwordScale??1;let place=null,gone=false;
 blade.rotationQuaternion??=new Quaternion();
 return {
  blade,anchor,geometry:source.geometry,get place(){return place;},
  lay(spot){
   if(gone||!anchor||!rested)return;
   if(place!=='laid'){this.put('hip');place='laid';hip.computeWorldMatrix(true);ground.scaling.copyFrom(hip.absoluteScaling);anchor.parent=ground;anchor.position.setAll(0);anchor.rotationQuaternion.copyFromFloats(0,0,0,1);belt?.setEnabled(false);}
   along.copyFromFloats(Math.sin(spot.yaw),0,Math.cos(spot.yaw));Vector3.CrossToRef(along,Vector3.UpReadOnly,side);Quaternion.RotationQuaternionFromAxisToRef(side,along,Vector3.UpReadOnly,ground.rotationQuaternion);ground.position.copyFromFloats(spot.x,spot.y,spot.z);
  },
  put(where){
   if(gone||where===place)return;if(place==='laid'){anchor.parent=hip;belt?.setEnabled(true);hang(riding?SWORD_SADDLE:SWORD_SEAT);}place=where;
   if(where==='hand'||!anchor||!rested){blade.parent=hand;blade.position.copyFrom(home.pos);blade.rotationQuaternion.copyFrom(home.rot);blade.scaling.copyFrom(home.scale).scaleInPlace(size);}
   else{blade.parent=anchor;blade.position.copyFromFloats(...rested.position);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,rested.spin,blade.rotationQuaternion);blade.scaling.copyFromFloats(...rested.scaling);}
  },
  // She rides behind him, or not.
  saddle(on){if(!gone&&on!==riding){riding=on;hang(on?SWORD_SADDLE:SWORD_SEAT);}},
  // Where another blade stands right now (the fencer's, party-fencer.js), in the world.
  follow(node){
   if(gone||!node)return;if(place!=='free'){place='free';blade.parent=null;}
   node.computeWorldMatrix(true);node.getWorldMatrix().decompose(blade.scaling,blade.rotationQuaternion,blade.position);
  },
  show(on){hand.setEnabled(on);hip.setEnabled(on);ground.setEnabled(on);if(place==='free')blade.setEnabled(on);},
  // The originals go with the player model: copies never take shared geometry or materials with them.
  dispose(){if(gone)return;gone=true;blade.parent=hand;if(anchor)anchor.parent=hip;ground.dispose(false,false);hand.dispose(false,false);hip.dispose(false,false);},
 };
}
