// c2-woods (act4.js). First she is alone: a hand on the half of the emblem that was left her, and no light comes to it. Then somebody has heard her. What comes first is a light over the leaves, from where the lens is; it stays with the one who came, and at the end it burns
// over the open hand that is held out to her, until hers lies in it.
//
// The head of somebody who lies has no look (party-poses.js): it is turned to the voice here. Her hand goes to Vivian's (reach).
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {loadOwnedModel} from '../../owned-model.js';
import {loadPropModel} from '../../prop-models.js';
import {wristThere} from './wrist-there.js';
import {crack,ease,frameOf,halve,handOf,handTurner,lyingHead,softLights} from './act4a-parts.js';
import {createClasp} from './act4a-clasp.js';

const VIOLET=Object.freeze([.40,.24,.84]),PALE=Object.freeze([.74,.58,1]);
// The turn of her head to the voice, in radians, and how long she takes for it; where the light lies: right, ahead (data/chapter2/stage-act4a.js bargain).
const HEARS=Object.freeze({turn:.82,wait:.45,takes:1.3}),LIGHT=Object.freeze({at:Object.freeze([-.62,.62]),comes:2.6});
// Her hand in Vivian's (act4a-clasp.js), in seconds: it comes over the finger tips (from: metres back along them, and over them) and is there after `comes`, then both of them close; so long after
// the shot began she is half up, and then she stands.
const TAKES=Object.freeze({from:Object.freeze([.060,.045]),comes:1,closes:.45,drawn:2.1,stands:1.3}),CLASPED=new Set(['takeHand','drawn','raised']);
// Her left hand on the half of the emblem under her chin: the wrist from the root of the neck, metres toward the head, out of the breast, to her left; the lowest point of the half likewise, and its turn.
const FOLDED=Object.freeze([-.188,.172,.128]),HELD=Object.freeze({at:Object.freeze([-.190,.139,-.014]),turn:.16});
const UP=Object.freeze(new Vector3(0,1,0));
export default function make(stage,set){
 const at=frameOf(set,stage.height),head=lyingHead(),hand={left:new Vector3()},fold={left:new Vector3()},hers=handOf(),turnHand=handTurner(),hold=createClasp(),f=new Vector3(),t=new Vector3(),palm=new Vector3(),controller=new AbortController();let emblem=null,gone=false;const half=[]/* with its outline */,turned=new Quaternion(),place=new Vector3();let light=null,time=0,lit=0,want=0,burns=0,flame=0,name='',up=false,watch=null;
 // Where her wrist belongs while her hand lies in the one that is held out to her.
 let his=null;const lent=out=>{his=hold.hand(stage.people.get('v')?.rig);if(!his)return false;hold.lies(his,out);return true;};
 // How far her hand has come, and how far the two are closed: in the shot in which it is taken; in every later one they hold each other.
 const come=()=>name==='hands'?ease(stage.age/TAKES.comes):1,closed=()=>name==='hands'?ease((stage.age-TAKES.comes)/TAKES.closes):1;
 const comes=out=>{const k=1-come();if(k>0){his.fingers.scaleAndAddToRef(TAKES.from[0]*k,out);his.palm.scaleAndAddToRef(TAKES.from[1]*k,out);}};
 const laid=rig=>{comes(hand.left);hold.spans(rig,hand.left);wristThere(rig,'Left',hand.left,.3);hold.lies(his,null,f,t);turnHand(rig,'Left',f,t);};
 // Vivian is posed last of all, before the picture is drawn, and breathes on top of it: only then is it known where her hand is, and hers is laid into it (an observer of its own, made after hers).
 function clasp(){
  const e=stage.people.get('e'),v=stage.people.get('v'),held=!!e?.rig&&CLASPED.has(e.pose)&&!stage.veiled?.('v');if(!held||!lent(hand.left)){hold.close(v?.rig,0);return;}
  // Vivian's palm turns to her as far as her wrist asks for it.
  laid(e.rig);const by=hold.eases(e.rig,his);if(by){hold.turn(v.rig,his,by);lent(hand.left);laid(e.rig);}
  hold.close(v.rig,closed(),name==='hands');hold.curl(e.rig,closed());
 }
 return {
  async prepare(){
   light=softLights(stage.scene,'v04-woods-light',4);
   await Promise.all([light.settled,loadPropModel(stage.scene,'holy-emblem',{signal:controller.signal,load:(...a)=>loadOwnedModel(...a).then(asset=>halve(asset,crack))}).then(model=>{
    if(gone){model.dispose();return;}emblem=model;for(const mesh of model.meshes){if(!mesh.getTotalVertices?.())continue;mesh.parent=null;mesh.isPickable=false;mesh.setEnabled(false);if(/-half/.test(mesh.name)){half.push(mesh);mesh.position=place;mesh.rotationQuaternion=turned;}}
   }).catch(error=>{if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] the emblem in the picture',error);})]);
  },
  open(){time=lit=want=burns=flame=0;up=false;light?.show(true);watch=stage.scene.onBeforeRenderObservable.add(clasp);},
  shot(next){name=next;if(next==='voice')want=1;if(/^(high|high2)$/.test(next))want=lit=0;if(next==='hands')up=false;},
  // 'flame': over her open hand. 'take': it goes out in the other one's.
  act(what){if(what==='flame')burns=1;else if(what==='take')burns=0;},
  reach(one){
   if(one.role!=='e')return null;
   if(one.pose==='lyingPray')return over(one.rig,FOLDED,fold.left)?fold:null;
   if(!lent(hand.left))return null;comes(hand.left);return hand;
  },
  update(dt){
   head.undo();time+=dt;/* whoever was loaded since has an observer behind this one */if(watch){const all=stage.scene.onBeforeRenderObservable;if(all.observers.at(-1)!==watch)all.makeObserverBottomPriority(watch);}
   lit+=(want-lit)*(1-Math.exp(-dt*3/LIGHT.comes));flame+=(burns-flame)*(1-Math.exp(-dt*(burns?2.2:5)));
   // The hand is taken; a moment, and she is on her feet.
   if(name==='hands'&&!up&&stage.people.get('e')?.pose==='takeHand'&&stage.age>TAKES.drawn){up=true;stage.cue({cam:'stand',e:{at:set.stands.e,pose:'drawn'},v:{at:set.stands.v,pose:'vDraw'}});}
   else if(name==='stand'&&stage.people.get('e')?.pose==='drawn'&&stage.age>TAKES.stands)stage.cue({e:{pose:'raised'},v:{pose:'vRaise'}});
  },
  draw(){
   const e=stage.people.get('e');
   if(e?.rig&&e.pose==='lyingHear')head.turn(e.rig.find('mixamorig:Neck'),e.rig.find('mixamorig:Head'),e.rig.left*HEARS.turn*(name==='voice'?ease((stage.age-HEARS.wait)/HEARS.takes):1));
   holds(e);if(!light)return;const k=lit*(.88+.12*Math.sin(time*1.7)),p=at(LIGHT.at[0],LIGHT.at[1],.03),q=at(-.18,.36,.035);
   light.pool(0,p[0],p[1],p[2],set.yaw,1.25,1.05,VIOLET,.34*k);light.pool(1,q[0],q[1],q[2],set.yaw,.62,.55,PALE,.13*k);
   const b=flame*(.82+.12*Math.sin(time*11.3)+.06*Math.sin(time*23)),there=flame>.01&&!stage.veiled?.('v')&&hers.read(stage.people.get('v')?.rig,'Right');if(there){palm.copyFrom(hers.at);palm.addInPlace(f.copyFrom(hers.fingers).scaleInPlace(.085));const h=.055+.006*Math.sin(time*9);light.spot(2,palm.x,palm.y+h+.012,palm.z,.028,.060,PALE,.85*b);light.spot(3,palm.x,palm.y+h,palm.z,.26,.26,VIOLET,.34*b);}
   // Her face alone (whoever holds it stands in the lens): what of its light reaches her.
   else{const g=at(-.34,.30,.40);light.spot(2,0,-99,0,0,0,PALE,0);light.spot(3,g[0],g[1],g[2],.42,.36,VIOLET,.20*b);}
   light.send();
  },
  close(){gone=true;controller.abort();hold.dispose();if(watch)stage.scene?.onBeforeRenderObservable.remove(watch);watch=null;head.undo();light?.dispose();emblem?.dispose();light=emblem=null;half.length=0;},
 };
 // A place on her breast, by the root of the neck; f: the way to her head.
 function over(rig,[u,h,l],out){
  const neck=rig.find('mixamorig:Neck'),chest=rig.find('mixamorig:Spine2');if(!neck||!chest)return false;neck.computeWorldMatrix(true);chest.computeWorldMatrix(true);const p=neck.absolutePosition;p.subtractToRef(chest.absolutePosition,f);f.y=0;f.normalize();
  out.set(p.x+f.x*u-f.z*l,p.y+h,p.z+f.z*u+f.x*l);return true;
 }
 // The half of the emblem lies there, its broken edge along the middle of her breast.
 function holds(e){
  if(!half.length)return;const there=!!(e?.rig&&e.pose==='lyingPray'&&over(e.rig,HELD.at,place));for(const mesh of half)if(mesh.isEnabled()!==there)mesh.setEnabled(there);if(!there)return;
  const c=Math.cos(HELD.turn),s=Math.sin(HELD.turn);t.set(f.x*c+f.z*s,0,f.z*c-f.x*s);f.set(-t.z,0,t.x);Quaternion.RotationQuaternionFromAxisToRef(f,t,UP,turned);for(const mesh of half)mesh.markAsDirty();
 }
}
