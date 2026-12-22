// The longsword of the companion who is not being played (0.4, chapter 2): a copy of the very blade, scabbard and belt
// the warrior carries, seated on his joints (party-body.js seat()), so changing hands never changes the sword. Copies
// share geometry, materials and outline with the originals; dispose() releases the copies only.
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

// hip: his hips are broader than hers; metres outward (her left) and forward.
export const SWORD_SEAT=Object.freeze({out:.035,up:-.01});
export function createPartySword({scene,actor,scabbard,body,heroAsset,heroScale=1}){
 const nodes=actor.getDescendants(false),find=name=>nodes.find(node=>node.name===name&&!node.isDisposed?.()),source=find('Golden_Oathblade'),home=scabbard?.swordHomeInfo;
 if(!source||!home)return null;
 const holder=(name,joint)=>{const seat=body.seat(joint,heroAsset,heroScale),node=new TransformNode(name,scene);node.parent=seat.node;node.rotationQuaternion=seat.turn;node.scaling.setAll(seat.size);return node;};
 const hand=holder('party-sword-hand','RightHand'),hip=holder('party-sword-hip','Hips');
 const show=node=>{for(const mesh of [node,...node.getDescendants(false)]){mesh.setEnabled?.(true);if(mesh.getTotalVertices){mesh.isVisible=true;mesh.isPickable=false;}}return node;};
 const blade=show(source.clone('party-blade',hand)),anchorSource=scabbard.scabbardAnchor??find('v03-scabbard-anchor'),beltSource=scabbard.beltHarnessMesh??find('v03-scabbard-belt-harness');
 // The scabbard's own blade socket may hold the original sword right now: only the sheath itself is copied.
 let anchor=null;if(anchorSource){const inside=source.parent!==home.parent?source.parent:null;if(inside)source.parent=null;anchor=show(anchorSource.clone('party-scabbard',hip));if(inside)source.parent=inside;anchor.position.x+=SWORD_SEAT.out;anchor.position.y+=SWORD_SEAT.up;}
 if(beltSource&&anchor){const belt=show(beltSource.clone('party-belt',hip));belt.position.x+=SWORD_SEAT.out;belt.position.y+=SWORD_SEAT.up;}
 const rested=scabbard.sheathedPose,size=scabbard.combatSwordScale??1;let place=null,gone=false;
 blade.rotationQuaternion??=new Quaternion();
 return {
  blade,anchor,geometry:source.geometry,get place(){return place;},
  put(where){
   if(gone||where===place)return;place=where;
   if(where==='hand'||!anchor||!rested){blade.parent=hand;blade.position.copyFrom(home.pos);blade.rotationQuaternion.copyFrom(home.rot);blade.scaling.copyFrom(home.scale).scaleInPlace(size);}
   else{blade.parent=anchor;blade.position.copyFromFloats(...rested.position);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,rested.spin,blade.rotationQuaternion);blade.scaling.copyFromFloats(...rested.scaling);}
  },
  // Where another blade stands right now (the fencer's, party-fencer.js), in the world.
  follow(node){
   if(gone||!node)return;if(place!=='free'){place='free';blade.parent=null;}
   node.computeWorldMatrix(true);node.getWorldMatrix().decompose(blade.scaling,blade.rotationQuaternion,blade.position);
  },
  show(on){hand.setEnabled(on);hip.setEnabled(on);if(place==='free')blade.setEnabled(on);},
  // The originals go with the player model: copies never take shared geometry or materials with them.
  dispose(){if(gone)return;gone=true;blade.parent=hand;hand.dispose(false,false);hip.dispose(false,false);},
 };
}
