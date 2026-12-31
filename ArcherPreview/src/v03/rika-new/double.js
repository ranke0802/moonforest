// The new Rika over another instance of the old one: the Rika whom Elena meets in chapter 2 (party/party-fencer.js, visible) and the shadow of ink that Baltan sets against her
// (village-doppelganger.js). They stand with the sword in both hands, step, cut and roll, and the shadow falls and gets up. So this body is told the same words as the played one is with the
// sword in both hands (frame.js), and no others; her own standing, walking and running are not wanted here.
//
//  const double=await createDouble({world,scene,container,root,sword,scabbard,idle,cape});   root: the node the old model hangs from; idle: its standing clip; cape: false: none, whatever is chosen (cloak.js)
//  double.meets('player'|'block'): a blow has just hit her, or she has caught one: her face takes it (frame.js)
//  double.draw(dt,{y,state,roll,down,moving})   once a frame, when the pose of the old skeleton is complete, before the picture.   y: the ground; state: the longsword's (lever-controller.js) or null;
//    roll: 0..1 of a roll, or null; down: she is thrown, lies there or gets up: clip 'knockdown' or 'getUp', time: how far it is
//    stands: her sheath (warrior-scabbard.js) while she does nothing, the sword in one hand or put away (at-ease.js), or null
// Sword and sheath are back on the old skeleton after each picture. Lifetime: whoever made it calls dispose(), before the old model goes. Nothing is made per frame.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {bareModel,clothe} from './old-skin.js';
import {createNewRika} from './body.js';
import {seatOf} from './frame.js';
import {createEase} from './at-ease.js';
import {createScenes} from './scenes.js';
import {NO_TAP,swordAtRest,tellSword} from './sword-words.js';

// Along the sword, in its own measure: where her right hand has it (frame.js). Farther than this in one frame (metres) she has been put somewhere else.
// From a guard into a roll, out of it, down to the ground and up again the old pose is another one from one frame to the next (steel and cape hid it): over so many seconds this body goes from the one into the other.
const GLIDE=.15,GRIP_AT=.62,AWAY=1.2;

/** The old model without the pictures of its skin, which is not drawn: what the loader takes in place of the file, or null. */
export const bare=url=>bareModel(url).catch(()=>null);
/** The painting of her sword, for whoever has made a double of the bare model: to be waited for before she is shown (old-skin.js). */
export {paintGear} from './old-skin.js';
/** Her old skin after all, when there is no new body. */
export const dressAgain=(scene,container,source)=>source?clothe({scene,container,source}):null;

export async function createDouble({world,scene=world.scene,container,root,sword=null,scabbard=null,idle=null,cape=true}){
 const body=await createNewRika({world,scene,container,actor:root,sword,scabbard:()=>scabbard,idle,cape});if(!body)return null;
 const {rika,puppet,rig}=body,{saddle}=puppet.body,by=new Map([...container.transformNodes,...container.meshes].filter(n=>/^mixamorig:/.test(n.name)).map(n=>[n.name.slice(10),n])),
  scenes=createScenes({rig,root:body.root,scene,game:name=>by.get(name)??null,meshes:body.meshes.filter(m=>m.skeleton&&m.metadata?.moonforestOutline!==true&&!m.metadata?.skirtLining&&!m.metadata?.foldShade),fit:()=>rika.fit,fingers:()=>rika.grip2,puppet:()=>puppet,record:body.rika.record});
 scabbard?.wear?.(seatOf(body));
 const BOTH=[true,true],RIGHT=[false,true],mouth={p:new Vector3(),d:new Vector3()},hilt={p:new Vector3(),t:new Vector3(),on:true},at=new Vector3(NaN,0,0),turned=new Quaternion();
 const told={state:'idle',moving:false,sprinting:false,speed:0,back:false,strolls:false,airborne:false,jump:null,plunge:false,landed:9,rollT:null,rollWay:{x:0,z:1},...swordAtRest(),attackT:null,drawing:null,drawT:0,inSheath:false,hilt:null,mouth,holds:BOTH,yaw:0,result:null,scene:false,fight:true,struck:null,caught:null};
 const carry={mode:null,still:true,mouth,full:false,closes:.45,rise:0,pace:0,step:null,yaw:0,lean:0,aside:0,stretch:1,rest:1,sole:false,lunge:0,hilt:null,moved:o=>{saddle.position.copyFrom(o).scaleInPlace(rika.scale/root.scaling.x);}};
 const fallen={knockedDown:true,state:'knockdown',clipTime:0},foot={bears:0,lies:false,own:false,terrain:null},state={plain:false,adapt:null,footing:foot,skirt:null,hands:true,grip:true,holds:BOTH,on:BOTH,look:null,ground:0,now:told,carry};let disposed=false,ring=false,rolls=false,lies=false,mode=null,glide=0,met=null,fell=false,eases=null;const ease=createEase({body,told,carry,hilt,state,foot});
 // a place, or a way, of the world as she has it: from where she stands, turned as she is
 const inside=v=>{v.subtractInPlace(saddle.getAbsolutePosition()).rotateByQuaternionToRef(turned,v);return v.scaleInPlace(1/rika.scale);};
 // ---- the edges between those ways: the copy of the old skeleton goes over, sword in hand, so that hand and hilt stay together
 const joints=puppet.asset.skeletons[0].bones.map(bone=>bone.getTransformNode()),row=()=>[...joints,sword].map(()=>({q:new Quaternion(),p:new Vector3()})),shown=row(),from=row();
 function over(dt){
  const next=rolls?'roll':lies?'down':ring?'ring':'free';if(next!==mode){if(mode){glide=GLIDE;for(let i=0;i<shown.length;i++){from[i].q.copyFrom(shown[i].q);from[i].p.copyFrom(shown[i].p);}}mode=next;}
  const t=glide/GLIDE,k=t*t*(3-2*t);for(let i=0;i<shown.length;i++){const n=i<joints.length?joints[i]:sword,q=n?.rotationQuaternion;if(!q)continue;if(k>0){Quaternion.SlerpToRef(q,from[i].q,k,q);Vector3.LerpToRef(n.position,from[i].p,k,n.position);n.markAsDirty();}shown[i].q.copyFrom(q);shown[i].p.copyFrom(n.position);}
  glide=Math.max(0,glide-dt);
 }
 // The words, when the copy of the old skeleton stands as it does (body.js begin).
 function before(dt){
  ease.lead(dt,!!eases);over(dt);puppet.settle();Quaternion.RotationAxisToRef(Vector3.UpReadOnly,-told.yaw,turned);const n=scabbard?.scabbardAnchor;
  if(n){n.computeWorldMatrix(true).getTranslationToRef(mouth.p);inside(mouth.p);Vector3.TransformNormalToRef(Vector3.UpReadOnly,n.getWorldMatrix(),mouth.d);mouth.d.normalize().rotateByQuaternionToRef(turned,mouth.d);}
  if(sword){const M=sword.computeWorldMatrix(true);Vector3.TransformCoordinatesFromFloatsToRef(0,GRIP_AT,0,M,hilt.p);inside(hilt.p);Vector3.TransformNormalToRef(Vector3.DownReadOnly,M,hilt.t);hilt.t.normalize().rotateByQuaternionToRef(turned,hilt.t);}
 }
 state.before=before;
 const behind=scene.onAfterRenderObservable.add(()=>body.leave()),first=scene.onBeforeRenderObservable.add(()=>{if(!root.isEnabled())body.show(false);});
 return {
  body,root:body.root,meshes:body.meshes,get shown(){return body.shown;},
  draw(dt,{y,state:sword2=null,roll=null,down=false,clip='knockdown',time=0,moving=false,sheathed=false,stands=null,look=null}){
   if(disposed)return;const N=told,p=root.position;if(Math.hypot(p.x-at.x,p.z-at.z)>AWAY||!(at.x===at.x)){body.leave();body.rest();scenes.rest();mode=null;glide=0;}at.copyFrom(p);
   rolls=roll!==null;lies=down;eases=rolls||down?null:stands;state.look=look;ring=!!sword2?.active&&!rolls&&!down;
   // (state is the lever's or, while a plain cut is on, the cuts' own: tap-cuts.js)
   const cut=ring&&'tapShare' in sword2?sword2:NO_TAP;tellSword(N,dt,{tap:cut,lever:cut.active?null:sword2,ring,raised:sword2?.weight??1,cuts:cut.mode==='lever_enter'||cut.mode==='lever_move'});
   N.inSheath=sheathed;N.state=rolls?'dodge':down?'knockdown':'idle';N.rollT=rolls?Math.max(0,Math.min(1,roll)):null;N.moving=moving;N.yaw=carry.yaw=root.rotation.y;carry.still=!moving;N.hilt=!ring||cut.active&&N.raised<.98?hilt:null;carry.hilt=ring?null:hilt;N.holds=state.holds=state.on=ring?BOTH:RIGHT;
   fallen.state=clip;fallen.clipTime=time;N.result=down?fallen:null;N.struck=met==='player'||down&&!fell||null;N.caught=met==='block'||null;met=null;fell=down;N.scene=scene.metadata?.toldScene===true;foot.bears=ring||rolls?0:1;foot.terrain=rolls?null:world.terrain??null;
   state.plain=false;state.adapt=state.skirt=null;state.hands=!rolls;state.grip=ring;state.ground=y;if(eases)ease.tell(dt,eases);else ease.off();scenes.ask(dt,state);body.take(dt,state);
  },
  rest(){at.x=NaN;},meets(kind){met=kind;},
  dispose(){if(disposed)return;disposed=true;scene.onAfterRenderObservable.remove(behind);scene.onBeforeRenderObservable.remove(first);scenes.dispose();body.dispose();},
 };
}
