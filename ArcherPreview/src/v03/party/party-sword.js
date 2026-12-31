// The longsword of the companion who is not being played (0.4, chapter 2): a copy of the very blade, scabbard and belt
// the warrior carries, seated on his joints (party-body.js seat()), so changing hands never changes the sword. Copies
// share geometry, materials and outline with the originals; dispose() releases the copies only.
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {DEFAULT_SCABBARD_CONFIG} from '../scabbard-stance.js';
import {goesWithFigure} from '../cast-lighter.js';

// hip: his hips are broader than hers and her two-handed grip would stand before his chest: metres outward (his left),
// up and forward from her place; the sheath swung further back about its throat and its tip turned in behind the hand
// (radians). Measured with scripts/check-penetration.js in nine moments of standing, walking and running.
export const SWORD_SEAT=Object.freeze({out:.024,up:-.062,fwd:.048,swing:-.54,splay:-.2});
// In the saddle she sits behind him, her knee where the sheath pointed (it stood 6 to 10 cm in her thigh and came out through
// her skirt, 2026-12-23): it hangs down between his boot and hers. Measured standing, walking and galloping: 0 in her, 1 cm at his calf.
export const SWORD_SADDLE=Object.freeze({out:.07,up:0,fwd:.05,swing:.30,splay:.12});
// While she climbs past it, or down: swung this much farther forward, along the horse's shoulder (the sheath only, not its belt).
export const SWORD_ASIDE=.71;
const AXIS_Z=new Vector3(0,0,1),AXIS_X=new Vector3(1,0,0),half=new Quaternion(),mix=(a,b,k)=>a+(b-a)*k;
const turnTo=(swing,splay,out)=>{Quaternion.RotationAxisToRef(AXIS_Z,swing,out);Quaternion.RotationAxisToRef(AXIS_X,splay,half);return out.multiplyToRef(half,out);};
const turnOf=at=>turnTo(at.swing,at.splay,new Quaternion());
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
 const swung=new Quaternion();
 // k: from the hip of one who stands to the saddle; aside: and out of her way. Nothing is allocated: he may be moving.
 const hang=(k,aside=0)=>{
  const a=SWORD_SEAT,b=SWORD_SADDLE,out=mix(a.out,b.out,k),up=mix(a.up,b.up,k),fwd=mix(a.fwd,b.fwd,k),swing=mix(a.swing,b.swing,k),splay=mix(a.splay,b.splay,k);
  for(const {node,from,turn} of worn){turnTo(swing+(node===anchor?SWORD_ASIDE*aside:0),splay,swung);from.rotateByQuaternionToRef(swung,arm);node.position.copyFromFloats(throat.x+arm.x+fwd,throat.y+arm.y+up,throat.z+arm.z-out);swung.multiplyToRef(turn,node.rotationQuaternion);}
 };
 const show=node=>{for(const mesh of [node,...node.getDescendants(false)]){mesh.setEnabled?.(true);if(mesh.getTotalVertices){mesh.isVisible=true;mesh.isPickable=false;goesWithFigure(mesh);}}return node;};
 const blade=show(source.clone('party-blade',hand)),anchorSource=scabbard.scabbardAnchor??find('v03-scabbard-anchor'),beltSource=scabbard.beltHarnessMesh??find('v03-scabbard-belt-harness');
 // The scabbard's own blade socket may hold the original sword right now: only the sheath itself is copied.
 let anchor=null;if(anchorSource){const inside=source.parent!==home.parent?source.parent:null;if(inside)source.parent=null;anchor=show(anchorSource.clone('party-scabbard',hip));if(inside)source.parent=inside;seat(anchor);}
 if(beltSource&&anchor)seat(show(beltSource.clone('party-belt',hip)));
 hang(0);let riding=0,away=0;
 // Taken off and laid on the ground beside him while he sits: the sheath flat, its mouth along `yaw`.
 const ground=new TransformNode('party-sword-laid',scene),along=new Vector3(),side=new Vector3();ground.rotationQuaternion=new Quaternion();const belt=worn.find(row=>row.node!==anchor)?.node??null;
 const rested=scabbard.sheathedPose,size=scabbard.combatSwordScale??1;let place=null,gone=false;
 blade.rotationQuaternion??=new Quaternion();const geometry=source.geometry;
 // How far the true edge (+x of the blade) lies from the knuckles in this seat, about the hilt; and turned from there where a recorded cut asks for it (party-strokes.js edge).
 const homeEdge=(()=>{const b=new Vector3(0,-1,0).applyRotationQuaternion(home.rot).normalize(),e=new Vector3(1,0,0).applyRotationQuaternion(home.rot).normalize(),k=new Vector3(0,1,0);k.subtractInPlace(b.scale(Vector3.Dot(k,b)));return Math.atan2(Vector3.Dot(Vector3.Cross(k,e),b),Vector3.Dot(k,e));})();let turned=0;
 return {
  blade,anchor,geometry,get place(){return place;},
  /** The original has become another sword since: this one has the shape of the old and, as they share it, the painting of the new. */
  get stale(){return !gone&&!source.isDisposed?.()&&source.geometry!==geometry;},
  lay(spot){
   if(gone||!anchor||!rested)return;
   if(place!=='laid'){this.put('hip');place='laid';hip.computeWorldMatrix(true);ground.scaling.copyFrom(hip.absoluteScaling);anchor.parent=ground;anchor.position.setAll(0);anchor.rotationQuaternion.copyFromFloats(0,0,0,1);belt?.setEnabled(false);}
   along.copyFromFloats(Math.sin(spot.yaw),0,Math.cos(spot.yaw));Vector3.CrossToRef(along,Vector3.UpReadOnly,side);Quaternion.RotationQuaternionFromAxisToRef(side,along,Vector3.UpReadOnly,ground.rotationQuaternion);ground.position.copyFromFloats(spot.x,spot.y,spot.z);
  },
  put(where){
   if(gone||where===place)return;turned=0;if(place==='laid'){anchor.parent=hip;belt?.setEnabled(true);hang(riding,away);}place=where;
   if(where==='hand'||!anchor||!rested){blade.parent=hand;blade.position.copyFrom(home.pos);blade.rotationQuaternion.copyFrom(home.rot);blade.scaling.copyFrom(home.scale).scaleInPlace(size);}
   else{blade.parent=anchor;blade.position.copyFromFloats(...rested.position);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,rested.spin,blade.rotationQuaternion);blade.scaling.copyFromFloats(...rested.scaling);}
  },
  // The blade about its own line in the fist: angle from the knuckles (radians), or null as it always sits there; share 0..1: how far it has gone there.
  edge(angle,share=1){
   if(gone||place!=='hand')return;const by=angle===null?0:(angle-homeEdge-2*Math.PI*Math.round((angle-homeEdge)/(2*Math.PI)))*Math.max(0,Math.min(1,share));if(by===turned)return;turned=by;
   Quaternion.RotationAxisToRef(Vector3.UpReadOnly,-by,half);home.rot.multiplyToRef(half,blade.rotationQuaternion);
  },
  // She rides behind him, or not; 0..1 while he gets on, and aside 0..1 while she does.
  saddle(on,aside=0){const k=Number(on);if(!gone&&(k!==riding||aside!==away)){riding=k;away=aside;if(place!=='laid')hang(k,aside);}},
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
