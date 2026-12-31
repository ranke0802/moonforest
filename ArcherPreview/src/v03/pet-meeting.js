// She is beside an animal of the village: what the buttons offer, and a stroke or something to eat from the first step to the last (user 2026-12-29). One for the scene; the animals come and go with
// each visit (attach). The hand itself is pet-touch.js's, how fond they are pet-bond.js's, where they walk village-pets.js's.
//  - Offered only while she stands before it at peace, on her feet, and nobody has her ear: people, quest things, chests and her horse go first (story.js asks for `prompt` last of all).
//  - The animal comes to her: she turns, it takes its place before her right hand, and she goes down where she stands. A step, a blow, a foe, a told picture: it is over at once.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {CreateIcoSphere} from '@babylonjs/core/Meshes/Builders/icoSphereBuilder.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {HINGES,bonesOf} from './joint-settle.js';
import {foodFor,PET_FOOD} from './pet-bond.js';
import {createTouchBody,HANDS,HELD,STROKES,TOUCH,strokeAt,touchAt,touchAway,touchDeep,touchSeconds} from './pet-touch.js';
import {itemName} from './town-items.js';
import {language,t} from './i18n.js';

export const MEET=Object.freeze({reach:1.75,cone:.95,still:.18,turn:6.5,patience:3.2,heart:.55,near:.42});
// When it takes a bite, in seconds after the food is before it, and how much is left of it then.
const BITES=Object.freeze([[.45,.68],[1.05,.36],[1.6,0]]),TINT=Object.freeze({'pet-treat':'#c99a5b','moon-herb':'#8fb27a'}),MEAT='#a4553f';
const SIDES=Object.freeze([0,.45,-.45,.9,-.9,1.5,-1.5,2.2,-2.2,Math.PI]),FEED_KEY='KeyG',HOME_KEY='KeyB';
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),NOTHING=Object.freeze({});

// api: {getPlayer, battle, playerModel, getController, forwardYaw, move() → {x,y}, bag() → {id:count}, spend(id), weapon() → a mesh in her hand that has no sheath, or null}
export function createPetMeeting({world,bonds,api,doc=globalThis.document,plates=null}){
 let pets=null,near=null,spot=null,ask=0,still=0,lastX=NaN,lastZ=NaN,run=null,melt=0,asked=false,food=null,bodies=new WeakMap(),treat=null,paint=null,disposed=false,laid=null,sheath=null,hidden=null;
 const at=new Vector3(),look=new Vector3(),normal=new Vector3(),held=new Vector3(),way={},head={up:0,ahead:0,aside:0,slope:0},before={x:0,z:0},spots={pet:{x:0,z:0,yaw:0,side:0},feed:{x:0,z:0,yaw:0,side:0}},ground=(x,z)=>world.terrain?.heightAt?.(x,z)??0;
 const story=()=>world.v03?.story,party=()=>world.v03?.party,yawOf=actor=>actor.rotation.y-(api.forwardYaw?.()??0);
 // Rika in another body (rika-new/scenes.js), or null. She kneels to an animal, as Elena does: places and seconds are Elena's.
 const hers=()=>party()?.on?null:api.getPlayer?.()?.metadata?.rikaNew??null,who=()=>{const two=party();return two?.on?two.active:hers()?'elena':'rika';};
 const prompt={key:'E',name:'',action:'',label:'',mark:null,act:'push'};let shown=null;
 const touchPlay=()=>story()?.touch===true;

 // ----- where they stand -----
 // Before her right hand, turned to her. She may have to turn a little further for it to have the room.
 function placeFor(p,player,id,mode,out){
  const spec=HANDS[id],away=touchAway(id,p.config.id,mode),toward=Math.atan2(p.x-player.x,p.z-player.z),nav=world.navigation;
  for(const more of SIDES){
   const a=toward+more,x=player.x+Math.sin(a)*away,z=player.z+Math.cos(a)*away;before.x=x;before.z=z;
   if(nav?.free&&!nav.free(before,p.config.radius+.05)||nav?.segmentClear&&(!nav.segmentClear(player,before,.05)||!nav.segmentClear(p,before,p.config.radius)))continue;
   if(Math.abs(ground(x,z)-ground(player.x,player.z))>.12||taken(x,z,p))continue;
   out.x=x;out.z=z;out.yaw=wrap(a+Math.PI);out.side=wrap(a+spec.aside);return out;
  }
  return null;
 }
 // Her right hand is at aside radians to the right of where she looks (from above, she looks along +z and her right is at -x: a smaller heading).
 function taken(x,z,p){
  const cast=story()?.people;if(cast)for(const one of cast){if(one.npc?.clue===true)continue;const q=one.visual?.position??one;if((q.x-x)**2+(q.z-z)**2<(.36+p.config.radius)**2)return true;}
  const ally=party()?.ally;if(ally&&(ally.x-x)**2+(ally.z-z)**2<(.36+p.config.radius)**2)return true;
  for(const other of pets.residents)if(other!==p&&other.visual&&other.mode==='home'&&(other.x-x)**2+(other.z-z)**2<(other.config.radius+p.config.radius)**2)return true;
  return false;
 }

 // ----- the body -----
 function bodyFor(id){
  let key,made;const two=party();
  if(two?.on){const body=two.body?.(id);if(!body?.ready||!body.root)return null;key=body;made=bodies.get(key);if(!made)bodies.set(key,made=createTouchBody({id,root:body.root,nodes:body.rig.joints.map(joint=>joint.node),bones:body.rig.joints,hinge:HINGES[body.spec?.id],height:body.height,eyes:body.record?.living?.eyes??null,room:body.record?.cloth?.room??null}));}
  else if(hers()){key=hers();made=bodies.get(key);if(!made)bodies.set(key,made=key.touch());}
  else{const model=api.playerModel?.(),actor=api.getPlayer();if(!model?.skeletons?.length||!actor)return null;key=model;made=bodies.get(key);if(!made)bodies.set(key,made=createTouchBody({id,root:actor,nodes:model.transformNodes,bones:bonesOf(model),hinge:HINGES.warrior,height:1.47}));}
  return made??null;
 }
 function begin(mode,p=near){
  const actor=api.getPlayer?.(),id=who();if(run||!p||!actor||!free())return false;const body=bodyFor(id),stand=placeFor(p,actor.position,id,mode,spots[mode]);if(!body||!stand)return false;
  let item=null;if(mode==='feed'){item=foodFor(p.config.id,api.bag?.()??NOTHING);if(!item||bonds.sated(p.config.id))return false;}
  body.begin();melt=0;near=null;run={mode,p,id,body,item,t:-1,waited:0,yaw:stand.side,x:actor.position.x,z:actor.position.z,counted:false,bites:0,left:1,said:false,end:touchSeconds(mode,body.kneels),kneels:body.kneels};
  pets.meet(p,stand.x,stand.z,stand.yaw,Math.max(1,Math.hypot(stand.x-p.x,stand.z-p.z)/.8));
  const sword=world.warriorScabbard;if(!party()?.casting&&sword&&!sword.swordInScabbard)sword.beginPreMountSheathe?.();
  if(two()){act.who=id;party().act(act);}
  return true;
 }
 const two=()=>party()?.on===true;
 function free(){
  const c=api.getController?.(),s=story();
  return !disposed&&!!pets&&!world.riding?.active&&!/^(loading|approaching|mounting|mounted|dismounting|sheathing)$/.test(world.riding?.phase??'')&&!((api.battle?.combatCount??0)>0)&&!s?.dialogueOpen&&!s?.chatting&&!s?.pictured&&!s?.sceneActive&&!world.villageDoppelganger?.active&&!world.firstPerson?.active&&!c?.dead&&!c?.airborne&&!c?.captured&&!c?.groggy;
 }
 function over(broken){
  const one=run;if(!one)return;run=null;one.body.end();one.p.state.bow=one.p.state.press=one.p.state.lean=0;pets?.leave(one.p);treat?.setEnabled(false);
  if(broken&&one.t>=0&&laid){melt=TOUCH.melt;laid.body=one.body;}else{melt=0;if(act.who&&party()?.on)party().act(null);act.who=null;}
  if(hidden){if(!hidden.isDisposed?.())hidden.setEnabled(true);hidden=null;}
  if(one.won&&!broken||one.won)tell(one.p.config.id);
 }
 const tell=id=>story()?.guide?.(t('pet.follows',{name:t('pet.name.'+id)}),{seconds:4});
 // Quietly, over its head: one, two or three hearts, as fond as it is; an empty one when it was only pleasant.
 function heart(one,counted){at.set(one.p.x,one.p.y+STROKES[one.p.config.id].from[0]+.22,one.p.z);story()?.puff?.(counted?'♥'.repeat(bonds.hearts(one.p.config.id)):'♡',at,{seconds:1.7,slow:true});}

 // ----- once a frame, after the animals have been moved -----
 function update(dt,{paused=false}=NOTHING){
  if(disposed)return;const actor=api.getPlayer?.();bonds.sync();if(!paused)bonds.tick(dt);
  if(!pets||!actor){if(run)over(false);show(false);return;}
  const x=actor.position.x,z=actor.position.z,moved=Math.hypot(x-lastX,z-lastZ);still=moved<.004?still+dt:0;lastX=x;lastZ=z;
  if(run){step(dt,actor);show(false);return;}
  if(paused||!free()){near=null;show(false);return;}
  if((ask-=dt)<=0||!near){
   ask=.12;const p=still>=MEET.still?pets.nearest(x,z,yawOf(actor),MEET.reach,MEET.cone):null,id=who();
   near=p&&HANDS[id]&&placeFor(p,actor.position,id,'pet',spots.pet)?p:null;if(near){food=foodFor(p.config.id,api.bag?.()??NOTHING);spot=!!placeFor(p,actor.position,id,'feed',spots.feed);}
  }
  // Whoever goes first has the button: the prompt was not asked for since the last frame.
  show(!!near&&asked);asked=false;
 }
 function step(dt,actor){
  const one=run,c=api.getController?.(),move=api.move?.(),pushed=!!move&&Math.hypot(move.x||0,move.y||0)>.2;
  if(!free()||who()!==one.id||pushed&&one.waited>.12||Math.hypot(actor.position.x-one.x,actor.position.z-one.z)>.08||c?.state&&!/^(idle|run|walk)$/.test(c.state)){over(true);return;}
  one.waited+=dt;const turn=wrap(one.yaw+(api.forwardYaw?.()??0)-actor.rotation.y);actor.rotation.y+=Math.max(-MEET.turn*dt,Math.min(MEET.turn*dt,turn));
  const T=TOUCH[one.mode],down=T.down+(one.kneels?TOUCH.knees:0),s=one.p.state,gap=Math.hypot(one.p.goal.x-one.p.x,one.p.goal.z-one.p.z);
  if(one.t<0){
   if(one.waited>MEET.patience){over(true);return;}
   if(Math.abs(turn)<.10&&gap<MEET.near&&(party()?.casting||world.warriorScabbard?.swordInScabbard!==false||api.weapon?.()))one.t=0;else return;
   hidden=api.weapon?.()??null;hidden?.setEnabled(false);
  }
  // The hand does not come down before it is there.
  const next=one.t+dt;one.t=one.p.arrived||next<down*.62?next:Math.min(next,down*.62);if(!one.p.arrived&&one.waited>MEET.patience+1.2){over(true);return;}
  const u=one.t-down;touchAt(way,one.mode,one.t,one.kneels);const on=way.holds?Math.min(1,u*4):Math.max(0,1-(one.t-down-T.hold)*3)*(u>0?1:0);
  if(one.mode==='pet'){s.press=on;s.lean=on*(.5+.5*Math.sin(one.t*2.1));s.wag=on;}
  else{
   s.bow=on*STROKES[one.p.config.id].bow;s.wag=on*.8;
   while(one.bites<BITES.length&&u>=BITES[one.bites][0]){
    if(one.bites===0&&!api.spend?.(one.item)){over(true);return;}
    one.left=BITES[one.bites][1];one.bites++;
   }
  }
  if(!one.counted&&u>=(one.mode==='pet'?MEET.heart:BITES[1][0])){one.counted=true;const got=one.mode==='pet'?bonds.petted(one.p.config.id):bonds.fed(one.p.config.id);one.won=got?.won===true;heart(one,got?.counted===true);}
  if(one.t>=one.end)over(false);
 }

 // ----- the pose, laid last over the stance that is drawn and taken off first -----
 function keep(body){
  if(!laid||laid.of!==body){const joints=body.joints();laid={of:body,joints,base:joints.map(()=>new Quaternion()),was:joints.map(()=>new Quaternion()),hips:new Vector3(),wasHips:new Vector3(),root:new Vector3(),on:false,body:null};}
  for(let i=0;i<laid.joints.length;i++)laid.base[i].copyFrom(laid.joints[i].rotationQuaternion??=laid.joints[i].rotation.toQuaternion());laid.hips.copyFrom(body.hips.position);laid.on=true;return laid;
 }
 function restore(){
  if(sheath?.on){sheath.on=false;if(!sheath.node.isDisposed?.()){sheath.node.position.copyFrom(sheath.position);sheath.node.rotationQuaternion.copyFrom(sheath.turn);}}
  if(!laid?.on)return;laid.on=false;if(laid.of.later)return;for(let i=0;i<laid.joints.length;i++)laid.joints[i].rotationQuaternion.copyFrom(laid.base[i]);laid.of.hips.position.copyFrom(laid.hips);
 }
 // carried: a party body's root, which is set anew each frame; Rika's hips otherwise.
 const rootAt=new Vector3(),hipsAt=new Vector3(),hipsNow=new Vector3();
 function lay(dt,body,carried){
  if(!run&&!(melt>0))return;const kept=keep(body),root=carried?.root??null;if(root)rootAt.copyFrom(root.position);body.hips.computeWorldMatrix(true);hipsAt.copyFrom(body.hips.absolutePosition);
  if(run){
   const one=run;if(one.body!==body||one.t<0){return;}
   const actor=api.getPlayer(),S=STROKES[one.p.config.id],fig=one.p.visual?.body,pet=one.mode==='pet',yaw=yawOf(actor);touchAt(way,one.mode,one.t,one.kneels);
   if(!fig)return;
   if(pet){strokeAt(head,one.p.config.id,way.along);fig.pointToRef(head.up,head.ahead,true,at,head.aside);}else fig.pointToRef(S.mouth[0],S.mouth[1],false,at);
   fig.pointToRef(S.from[0]-.06,S.from[1],true,look);const deep=touchDeep(one.p.config.id,one.mode);
   way.at=at;way.look=look;way.slope=pet?head.slope:HELD[0]+(HELD[1]-HELD[0])*deep;way.roll=pet?0:1;way.deep=deep;way.yaw=yaw;body.apply(dt,way);
   for(let i=0;i<kept.joints.length;i++)kept.was[i].copyFrom(kept.joints[i].rotationQuaternion);kept.wasHips.copyFrom(body.hips.position).subtractInPlace(kept.hips);if(root)kept.root.copyFrom(root.position).subtractInPlace(rootAt);
   if(!pet)hold(one,body,way);
  }else{
   // Broken off: out of what it was and into what she does now.
   melt=Math.max(0,melt-dt);const k=melt/TOUCH.melt,w=k*k*(3-2*k);if(kept.body!==body){melt=0;return;}
   for(let i=0;i<kept.joints.length;i++){const q=kept.joints[i].rotationQuaternion;Quaternion.SlerpToRef(q,kept.was[i],w,q);kept.joints[i].markAsDirty();}
   body.hips.position.x+=kept.wasHips.x*w;body.hips.position.y+=kept.wasHips.y*w;body.hips.position.z+=kept.wasHips.z*w;if(root){root.position.x+=kept.root.x*w;root.position.y+=kept.root.y*w;root.position.z+=kept.root.z*w;}
   if(!(melt>0)){if(act.who&&party()?.on)party().act(null);act.who=null;}
  }
  hang(body,carried);
 }
 // The sheath at her hip does not go into the ground as she goes down: it swings back about the frog it hangs from. On Joachim it hangs from her own bones, which stay up (party-sword.js).
 const side=new Vector3(),out=new Vector3(),place=new Vector3(),q0=new Quaternion(),q1=new Quaternion(),q2=new Quaternion();
 function hang(body,carried){
  const node=world.warriorScabbard?.scabbardAnchor;if(!node?.parent||!node.rotationQuaternion||body.kneels)return;
  if(!sheath||sheath.node!==node)sheath={node,position:new Vector3(),turn:new Quaternion(),on:false};sheath.position.copyFrom(node.position);sheath.turn.copyFrom(node.rotationQuaternion);sheath.on=true;
  body.hips.computeWorldMatrix(true);hipsNow.copyFrom(body.hips.absolutePosition).subtractInPlace(hipsAt);node.computeWorldMatrix(true);place.copyFrom(node.absolutePosition);if(carried)place.addInPlace(hipsNow);
  Vector3.TransformCoordinatesFromFloatsToRef(0,-.473,0,node.getWorldMatrix(),out);out.subtractInPlace(node.absolutePosition);const actor=api.getPlayer(),floor=actor.position.y+.06,yaw=yawOf(actor),s=Math.sin(yaw),c=Math.cos(yaw),l=out.length(),fwd=out.x*s+out.z*c,r=Math.hypot(fwd,out.y),most=place.y-floor;
  let turn=0;if(r>1e-3&&-out.y>most&&l>.1){const want=Math.max(-1,Math.min(1,-most/r));turn=wrap(Math.atan2(want,-Math.sqrt(Math.max(0,1-want*want)))-Math.atan2(out.y,fwd));}
  if(carried){node.parent.getWorldMatrix().invertToRef(body.inverse);Vector3.TransformCoordinatesToRef(place,body.inverse,node.position);}
  if(turn){side.set(c,0,-s);Quaternion.RotationAxisToRef(side,-turn,q0);q0.multiplyToRef(node.absoluteRotationQuaternion,q1);Quaternion.InverseToRef(node.parent.absoluteRotationQuaternion,q2);q2.multiplyToRef(q1,node.rotationQuaternion);node.rotationQuaternion.normalize();}
  node.markAsDirty();
 }
 // What she holds out: one small piece between her fingers, made before it is first wanted.
 function make(){
  if(treat||!world.scene||world.scene.isDisposed)return;treat=CreateIcoSphere('pet-treat',{radius:.016,subdivisions:1,flat:true},world.scene);treat.scaling.set(1,.7,1.35);treat.isPickable=false;treat.setEnabled(false);
  paint=new StandardMaterial('pet-treat',world.scene);paint.disableLighting=true;paint.emissiveColor=Color3.FromHexString(TINT['pet-treat']);treat.material=paint;try{void paint.forceCompilationAsync?.(treat)?.catch?.(()=>{});}catch{/* a scene without a picture */}
 }
 function hold(one,body,{firm}){
  if(!treat)return;const on=firm>.35&&one.left>0&&one.t<=TOUCH.feed.down+TOUCH.feed.hold+.6;if(treat.isEnabled(false)!==on){treat.setEnabled(on);if(on)paint.emissiveColor=Color3.FromHexString(TINT[one.item]??MEAT);}
  if(!on)return;body.palmAt(held,normal,body.spec.food);treat.position.copyFrom(held);treat.rotation.y=one.yaw;treat.scaling.set(one.left,.7*one.left,1.35*one.left);
 }
 // For a body of chapter 2 (party.js act). Suppress chest/shoulder breath & idle gestures while petting/feeding so body.live() never pushes the IK-placed palm into or off the animal's head.
 const act={who:null,get at(){return run?run.t:-1;},draw(dt,body){const own=run?.body??laid?.of;if(own){if(run)body.record?.living?.set({look:false,breath:0,still:false});lay(dt,own,body);}},after(){}};

 // ----- the buttons -----
 function words(){
  if(!near)return null;const lang=language(),id=near.config.id,hand=touchPlay();if(shown?.id===id&&shown.lang===lang&&shown.hand===hand)return prompt;
  shown={id,lang,hand};const value={...prompt,key:hand?null:'E',name:t('pet.name.'+id),action:t('pet.stroke'),label:t('pet.name.'+id)+' · '+t('pet.stroke')};Object.assign(prompt,value);return prompt;
 }
 function show(on){
  if(!plates)return;if(!on){plates.set(null);return;}
  const id=near.config.id,full=bonds.sated(id),hand=touchPlay();
  plates.set(id,{key:hand?null:'G',off:full||!food||!spot,name:t('pet.feed'),action:full?t('pet.full'):food?itemName(food):t('pet.eats',{list:PET_FOOD[id].map(itemName).join(', ')})},
   bonds.fond(id)?{key:hand?null:'B',off:false,name:t(bonds.follows(id)?'pet.stay':'pet.come'),action:t('pet.name.'+id)}:null);
 }
 const send=()=>{const id=near?.config.id;if(!id||!bonds.fond(id))return false;return bonds.stay(id,bonds.follows(id));};
 const onKey=event=>{
  if(event.repeat||event.defaultPrevented||event.ctrlKey||event.altKey||event.metaKey||event.code!==FEED_KEY&&event.code!==HOME_KEY||!plates?.up||doc.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(event.target?.tagName??''))return;
  event.preventDefault();event.stopPropagation();if(event.code===FEED_KEY)begin('feed');else send();
 };
 doc?.addEventListener?.('keydown',onKey,true);plates?.on?.({feed:()=>begin('feed'),home:send});
 return {
  attach(host){if(pets===host)return;if(run)over(false);pets=host;near=null;make();},
  detach(){if(run)over(false);restore();pets=null;near=null;show(false);},
  update,restore,
  /** main.js, last over Rika's own pose. */
  pose(dt){if((run||melt>0)&&!two()){const body=run?.body??laid?.of;if(body&&!body.later)lay(dt,body,null);}},
  /** A body that is laid over hers later in the frame (rika-new/scenes.js). carried: {root}. */
  poseLater(dt,carried){const body=run?.body??laid?.of;if((run||melt>0)&&body?.later)lay(dt,body,carried);},
  get busy(){return run!==null||melt>0;},get running(){return run;},get pets(){return pets;},
  /** story.js asks for it when nothing else has the button. */
  get prompt(){if(run||!near)return null;asked=true;return words();},
  get near(){return !run&&near!==null&&plates?.up!==false;},
  act:()=>begin('pet'),begin,send,bonds,
  dispose(){if(disposed)return;if(run)over(false);restore();disposed=true;doc?.removeEventListener?.('keydown',onKey,true);plates?.dispose?.();treat?.dispose();paint?.dispose();treat=paint=null;pets=null;},
 };
}
