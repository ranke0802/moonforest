// Party play of chapter 2 (0.4, user 2026-12-22): Elena and Joachim both stand in the world; the player chooses which
// one to be, the other fights beside them.
//
// The warrior's controller stays the only one that moves, dodges, is hit and swings: it carries whoever is played.
// Her own model is hidden and the companion's body follows it.
//  - Joachim takes her pose bone by bone (party-rig.js): the guards, cuts and binds of the longsword are the ones
//    Baltan taught them both. Her blade and scabbard stay visible in his hands and at his hip.
//  - Elena plays her own clips and casts light instead of the blade (party-magic.js); what she has no clip for (a roll,
//    a fall, a blow taken) is the warrior's motion on her body.
// The one not played is an ally (party-ally.js) with a place of its own; changing hands swaps the two places.
//
// Lifetime: bodies and light belong to one player model (one map visit); a new one rebuilds them behind the arrival
// cover (prepare()). Nothing runs while the chapter has no party. No allocation in the frame path.
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {t} from '../i18n.js';
import {createAlly} from './party-ally.js';
import {createDuelist} from './party-duelist.js';
import {createPartyFencer} from './party-fencer.js';
import {createPartyBody} from './party-body.js';
import {createPartyHud} from './party-hud.js';
import {createPartyMagic,strikeFoe} from './party-magic.js';
import {loadStrokes} from './party-strokes.js';
import {createPartySword} from './party-sword.js';

export const PARTY=Object.freeze({
 elena:Object.freeze({cast:'apprentice-elena',height:1.60,style:'light'}),
 joachim:Object.freeze({cast:'joachim',height:1.80,style:'blade'}),
});
export const CAST=Object.freeze({
 // clip, from: where the throw starts, at: when the light leaves the hand, end; rate.
 quick:Object.freeze({clip:'mage_soell_cast_6',from:.60,at:.90,end:1.42,rate:1.75,stamina:6}),
 charge:Object.freeze({clip:'mage_soell_cast_3',from:.40,hold:.72,rate:1.5}),
 lance:Object.freeze({clip:'mage_soell_cast_3',from:.72,at:1.03,end:1.62,rate:1.5,stamina:20}),
 heal:Object.freeze({clip:'mage_soell_cast',from:.34,at:.75,end:1.30,rate:1.45,wait:12}),
 // F held (user 2026-12-22): stamina comes back twice as fast for a while.
 bless:Object.freeze({clip:'mage_soell_cast',from:.20,at:.80,end:1.45,rate:1.05,wait:24,seconds:15,stamina:2}),
 hold:.42,skillHold:.40,reach:15,heal_:.26,
});
// Two on one horse (user 2026-12-22): he sits in front with the reins, she behind with her arms round him.
export const PILLION=Object.freeze({behind:.30,raise:-.13,lean:.16,hold:Object.freeze({out:.06,up:-.17,fwd:.37})});
const FRONT=Object.freeze({});
const BASE=(()=>{try{return import.meta.env.BASE_URL??'./';}catch{return './';}})();
// What the warrior does that a caster has no clip for.
const BORROWED=/^(dodge|jump|air|land|plunge|fall|hit|stagger|knock|down|dead|death|groggy|grab|captured)/i;
const SWAP_WAIT=.7,KEEP=/oathblade|longsword|scabbard|sword/i;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

export function createParty({api,doc,root,game=()=>null,combat={},sound=()=>{},bodies:makeBody=createPartyBody,magic:makeMagic=createPartyMagic,strokes:getStrokes=loadStrokes,sword:makeSword=createPartySword,fencer:makeFencer=createPartyFencer}){
 const world=()=>api.world,battle=()=>api.battle,hero=()=>api.getPlayer?.()??null,controller=()=>api.getController?.()??null;
 let wanted=null,members=[],active=null,dark=false,owner=null,scene=null,job=null,disposed=false,shownHero=true,fresh=null;
 let magic=null,hud=null,strokes=null,sword=null,ally=null,allyId=null,swapWait=0,collectIn=0,playing=false,striking=false;
 const bodies=new Map(),health=new Map(),hidden=[];
 let casting=null,press=null,gather=null,healWait=0,blessWait=0,blessed=0,skill=null,circles=[],queued=false,lastX=0,lastZ=0,pace=0,allyStroke=null,strokeAt=0,meet=null,observer=null,drawDt=0,fencer=null,duelist=null,fencing=false,pillion=false,cutId=-1;
 const struck={id:-1,set:new Set()},aim=new Vector3(),vfx=()=>world()?.v03?.bossSkillVfx??null;
 const leader={x:0,z:0,yaw:0,hurt:0},hand={x:0,y:0,z:0},here={x:0,y:0,z:0};
 const on=()=>members.length>0;
 const casterNow=()=>on()&&PARTY[active]?.style==='light';
 const heightAt=(x,z)=>world()?.terrain?.heightAt?.(x,z)??0;
 const carrier=()=>hero()?.metadata?.saddleOffset??hero();
 const heading=()=>(hero()?.rotation.y??0)-(api.forwardYaw?.()??0);

 // ---- the warrior's own model steps out of sight ----
 function collect(){
  const actor=hero();if(!actor)return;const keep=active==='joachim';
  for(const mesh of actor.getChildMeshes?.(false)??[]){
   if(!mesh.getTotalVertices?.()||bodyOwns(mesh))continue;
   let node=mesh,held=false;if(keep)for(;node&&node!==actor;node=node.parent)if(KEEP.test(node.name)&&!/shield/i.test(node.name)){held=true;break;}
   const row=hidden.find(item=>item.mesh===mesh);
   if(held){if(row){mesh.isVisible=row.was;hidden.splice(hidden.indexOf(row),1);}continue;}
   if(!row)hidden.push({mesh,was:mesh.isVisible});
  }
 }
 const bodyOwns=mesh=>{for(const body of bodies.values())if(body.root&&mesh.isDescendantOf?.(body.root))return true;return false;};
 function hideHero(){for(const row of hidden)if(!row.mesh.isDisposed?.()&&row.mesh.isVisible){row.was=true;row.mesh.isVisible=false;}shownHero=false;}
 function showHero(){for(const row of hidden)if(!row.mesh.isDisposed?.())row.mesh.isVisible=row.was;hidden.length=0;shownHero=true;}

 // ---- bodies ----
 function release(){
  job=null;owner=null;if(observer){scene?.onBeforeRenderObservable?.remove(observer);observer=null;}endCast();magic?.reset();magic?.dispose();magic=null;
  sword?.dispose();sword=null;fencer?.dispose();fencer=null;duelist=null;fencing=false;pillion=false;endBless();for(const body of bodies.values())body.dispose();bodies.clear();ally=null;allyId=null;allyStroke=null;
  if(!shownHero)showHero();
 }
 function wants(){return wanted&&!disposed;}
 async function build(actor,sceneNow){
  const need=[...wanted.members];
  magic=makeMagic({scene:sceneNow,encounters:()=>battle()?.encounters,navigation:()=>world()?.navigation,ground:heightAt,onHit:(foe,blow)=>{if(casterNow())ally?.assist(foe);return blowOf(foe,blow);},onSound:kind=>sound(kind==='burst-heavy'?'critical':'arrow_hit',{volume:kind==='burst-heavy'?.5:.32,rate:kind==='burst-heavy'?1.2:1.65})});
  await Promise.all(need.map(async id=>{
   const spec=PARTY[id],body=makeBody({world:world(),id:spec.cast,height:spec.height});bodies.set(id,body);await body.load();
  }).concat(need.includes('joachim')?[getStrokes().then(found=>{strokes=found;}),
   // The longsword he fences with beside the player: the duel's own, on a skeleton nobody sees.
   Promise.resolve(makeFencer({scene:sceneNow,home:world()?.warriorScabbard?.swordHomeInfo??null,base:new URL(BASE+'assets/',doc.defaultView?.location?.href??'http://localhost/'),isCurrent:()=>owner===actor&&!disposed}))
    .then(made=>{if(owner!==actor||disposed){made?.dispose();return;}fencer=made;duelist=made?createDuelist():null;}).catch(error=>{if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] fencer unavailable',error);})]:[]));
 }
 // Both bodies stand ready (models, programs, light); joined by the arrival cover.
 function prepare(){
  if(!wants())return Promise.resolve(false);
  const actor=hero(),sceneNow=world()?.scene;if(!actor||!sceneNow||sceneNow.isDisposed)return Promise.resolve(false);
  if(owner===actor&&scene===sceneNow&&job)return job;
  release();owner=actor;scene=sceneNow;const mine=actor;
  // Last of all layers: the frame's own animations and the warrior's pose are complete by now.
  watch();
  return job=build(actor,sceneNow).then(()=>{if(owner!==mine||disposed)return false;settle();return true;}).catch(error=>{if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] party unavailable',error);if(owner===mine){job=null;}return false;});
 }
 const draw=()=>{const dt=drawDt;drawDt=0;pose(dt);};
 // Always the last of the layers: a horse mounted later adds its rider's seat behind this one.
 function watch(){
  const line=scene?.onBeforeRenderObservable,all=line?.observers;if(!line||observer&&all?.at(-1)===observer)return;
  if(observer)line.remove(observer);observer=line.add(draw)??null;
 }
 const ready=()=>on()&&members.every(id=>bodies.get(id)?.ready);
 const makeAlly=id=>createAlly({style:PARTY[id].style,duelist:PARTY[id].style==='blade'?duelist:null});
 // The bodies take the roster's places: the played one with the warrior, the other two steps behind.
 function settle(){
  for(const [id,body] of bodies){if(!members.includes(id)){body.show(false);}}
  const other=members.find(id=>id!==active)??null;
  if(other&&bodies.get(other)?.ready){
   if(allyId!==other||!ally){allyId=other;ally=makeAlly(other);const actor=hero(),yaw=heading(),spot={x:actor.position.x-Math.sin(yaw)*1.5+Math.cos(yaw)*.9,z:actor.position.z-Math.cos(yaw)*1.5-Math.sin(yaw)*.9},free=world().navigation?.findFree?.(spot,.34)??spot;ally.set(free.x,free.z,yaw);
    if(meet){const at=world().navigation?.findFree?.(meet,.34)??meet;if(Math.hypot(at.x-actor.position.x,at.z-actor.position.z)>9){ally.set(at.x,at.z,meet.yaw??0);ally.stand();}meet=null;}}
  }else{ally=null;allyId=null;}
  attachSword();collectIn=0;
 }
 // ---- the sword of the one who is not played: in his hand in a fight, else at his hip ----
 function attachSword(){
  const body=bodies.get('joachim'),show=allyId==='joachim';if(!body?.ready){return;}
  if(!show){sword?.show(false);return;}
  const actor=hero(),source=world().warriorScabbard;
  if(sword&&sword.source!==source?.swordHomeInfo){sword.dispose();sword=null;}
  if(!sword){carrier().computeWorldMatrix(true);sword=makeSword({scene,actor,scabbard:source,body,heroAsset:api.playerModel(),heroScale:carrier().absoluteScaling.x});if(sword)sword.source=source.swordHomeInfo;}
  sword?.show(true);sword?.put('hip');
 }
 const placeSword=drawn=>sword?.put(drawn?'hand':'hip');

 // ---- blows of the companions ----
 const attack=()=>Math.max(0,api.attackPower?.()??0);
 function blowOf(foe,blow){striking=true;try{return strikeFoe(foe,blow);}finally{striking=false;}}
 function nearestFoe(from,reach,yaw=null){
  let best=null,score=Infinity;
  for(const foe of battle()?.encounters??[]){
   if(!foe?.active||!(foe.brain?.hp>0)||foe.renderVisible===false)continue;
   const p=foe.actor.position,dx=p.x-from.x,dz=p.z-from.z,d=Math.hypot(dx,dz);if(d>reach)continue;
   const value=d+(yaw===null?0:Math.abs(wrap(Math.atan2(dx,dz)-yaw))*3.2);if(value<score){score=value;best=foe;}
  }
  return best;
 }
 const cameraYaw=()=>{const a=world()?.camera?.alpha;return Number.isFinite(a)?Math.atan2(-Math.cos(a),-Math.sin(a)):heading();};
 function handOf(body,yaw,forward=.55,up=1.2){hand.x=body.place.x+Math.sin(yaw)*forward;hand.y=body.place.y+up;hand.z=body.place.z+Math.cos(yaw)*forward;return hand;}

 // ---- Elena played: light instead of the blade ----
 const canAct=()=>{const c=controller(),b=battle();return playing&&ready()&&!!c&&!c.dead&&!c.captured&&!c.groggy&&!(c.staggerRemaining>0)&&!c.airborne&&c.state!=='dodge'&&!(b?.active&&!b.playerAlive);};
 function endCast(){if(gather){magic?.release(gather);gather=null;}casting=null;press=null;queued=false;}
 function begin(kind){
  const spec=CAST[kind],body=bodies.get(active);if(!body)return false;
  if(spec.stamina&&controller()?.spendStamina?.('slash',spec.stamina)===false)return false;
  const actor=hero(),target=kind==='heal'||kind==='bless'?null:nearestFoe(actor.position,CAST.reach,cameraYaw());
  const calm=kind==='heal'||kind==='bless',yaw=target?Math.atan2(target.actor.position.x-actor.position.x,target.actor.position.z-actor.position.z):calm?heading():cameraYaw();
  if(!calm)actor.rotation.y=yaw+(api.forwardYaw?.()??0);
  // He goes for what she aims at, before the light has even landed.
  if(target)ally?.assist(target);
  casting={kind,spec,target,yaw,t:spec.from,loosed:false};body.play(spec.clip,{rate:spec.rate,loop:false,restart:true,time:spec.from});return true;
 }
 function loose(){
  const c=casting,body=bodies.get(active);c.loosed=true;if(gather){magic.release(gather);gather=null;}
  if(c.kind==='heal'){healAll();return;}
  if(c.kind==='bless'){bless();return;}
  const lance=c.kind==='lance';if(c.target&&!(c.target.active&&c.target.brain?.hp>0))c.target=nearestFoe(hero().position,CAST.reach,c.yaw);
  magic.cast({from:handOf(body,c.yaw,lance?.62:.5,1.18),yaw:c.yaw,target:c.target,damage:lance?74+attack()*2.6:24+attack()*.95,heavy:lance,dark:dark?1:0,pierce:lance?1:0});
  sound(lance?'slash_heavy':'bow_release',{volume:lance?.42:.3,rate:lance?1.55:1.9});
 }
 function healAll(){
  const b=battle(),max=b?.playerMaxHp??1,gain=Math.round(max*CAST.heal_);healWait=CAST.heal.wait;
  if(b?.combat){const before=b.combat.hp;b.combat.hp=Math.min(max,before+gain);const got=Math.round(b.combat.hp-before);if(got>0)api.showHealNumber?.(got);}
  for(const id of members)if(id!==active)health.set(id,Math.min(1,(health.get(id)??1)+CAST.heal_));
  const actor=hero();if(!vfx()?.blessing?.(actor.position,{kind:'heal'})?.length)magic.ring({radius:1.9,seconds:1.5,dark:dark?1:0,follow:()=>actor.position});if(ally)magic.ring({x:ally.self.x,y:heightAt(ally.self.x,ally.self.z),z:ally.self.z,radius:1.3,seconds:1.3,dark:dark?1:0,turn:1});
  sound('heal_start',{volume:.5,rate:1.12});b?.onChange?.(b);
 }
 // The blessing: stamina comes back twice as fast for as long as the circle turns under whoever is played.
 function bless(){
  blessWait=CAST.bless.wait;blessed=CAST.bless.seconds;const c=controller();if(c)c.staminaBlessing=CAST.bless.stamina;
  for(const slot of circles)slot.age=slot.dur;circles=vfx()?.blessing?.(hero().position,{kind:'bless',dur:CAST.bless.seconds+.4})??[];
  const actor=hero();magic.ring({radius:2.2,seconds:1.1,dark:dark?1:0,follow:()=>actor.position});sound('charge_ready',{volume:.4,rate:.82});sound('heal_start',{volume:.35,rate:.8});
 }
 function endBless(){blessed=0;for(const slot of circles)slot.age=Math.max(slot.age,slot.dur-.3);circles=[];const c=controller();if(c&&c.staminaBlessing!==1)c.staminaBlessing=1;}
 function stepBless(dt){
  blessWait=Math.max(0,blessWait-dt);if(blessed<=0)return;blessed-=dt;const c=controller(),actor=hero();if(c)c.staminaBlessing=CAST.bless.stamina;
  if(blessed<=0||!actor){endBless();return;}
  for(const slot of circles)if(slot.active)slot.mesh.position.set(actor.position.x,heightAt(actor.position.x,actor.position.z)+.055,actor.position.z);
 }
 // F goes down and up: a tap heals, a hold blesses.
 function skillHeld(held){
  if(held){if(!casterNow()||skill)return false;if(canAct())skill={t:0,done:false};return true;}
  const was=skill;skill=null;if(!was)return false;if(!was.done)heal();return true;
 }
 function attackHeld(source,held){
  if(!casterNow())return false;
  if(!playing||!ready())return true;
  if(held){if(!canAct())return true;if(casting&&!casting.loosed){queued=true;return true;}if(casting&&casting.t<casting.spec.end-.22){queued=true;return true;}press={t:0,source};return true;}
  if(!press)return true;const long=press.t>=CAST.hold;press=null;
  if(!canAct()){endCast();return true;}
  if(long){if(!begin('lance'))endCast();}else begin('quick');
  return true;
 }
 function heal(){if(!casterNow()||!canAct()||casting&&!casting.loosed)return false;if(healWait>0){sound('ui_error',{volume:.3});return false;}press=null;if(gather){magic.release(gather);gather=null;}return begin('heal');}
 function stepCast(dt){
  if(skill&&!skill.done){skill.t+=dt;if(!canAct())skill=null;else if(skill.t>=CAST.skillHold){skill.done=true;if(blessWait>0)sound('ui_error',{volume:.3});else{press=null;if(gather){magic.release(gather);gather=null;}begin('bless');}}}
  const body=bodies.get(active);if(press){
   press.t+=dt;if(!canAct()){endCast();return;}
   if(press.t>=CAST.hold*.55&&!gather){const spec=CAST.charge;body.play(spec.clip,{rate:spec.rate,loop:false,restart:true,time:spec.from});gather=magic.gather({dark:dark?1:0});sound('charge_ready',{volume:.2,rate:1.5});}
   if(gather){const spec=CAST.charge;casting=null;if(body.clipTime>spec.hold)body.play(spec.clip,{rate:0,loop:false});const p=handOf(body,heading(),.34,1.12);gather.x=p.x;gather.y=p.y;gather.z=p.z;gather.size=.2+.26*Math.min(1,press.t/1.1);const foe=nearestFoe(hero().position,CAST.reach,cameraYaw());if(foe){const want=Math.atan2(foe.actor.position.x-hero().position.x,foe.actor.position.z-hero().position.z)+(api.forwardYaw?.()??0);hero().rotation.y+=wrap(want-hero().rotation.y)*Math.min(1,dt*10);}}
   return;
  }
  if(!casting)return;
  if(!canAct()){endCast();return;}
  casting.t+=dt*casting.spec.rate;
  if(!casting.loosed&&casting.t>=casting.spec.at)loose();
  if(casting.t>=casting.spec.end){casting=null;if(queued){queued=false;begin('quick');}}
 }

 // ---- the one who is not played ----
 function stepAlly(dt,inFight){
  if(!ally)return;const body=bodies.get(allyId),w=world(),nav=w.navigation,actor=hero(),b=battle();
  leader.x=actor.position.x;leader.z=actor.position.z;leader.yaw=heading();leader.hurt=1-(b?.playerHp??1)/(b?.playerMaxHp||1);
  const limit=api.movementLimit??null,out=ally.update(dt,{leader,foes:b?.encounters??null,alert:inFight,navigation:nav,limit});
  fencing=out.gait==='duel'&&!!fencer&&!!duelist;
  const blade=PARTY[allyId].style==='blade';
  if(fencing){
   allyStroke=null;const now=duelist.state,moving=duelist.cutting;
   if(moving&&now.strikeId!==cutId){cutId=now.strikeId;const heavy=(now.transition?.powerTier??1)>=3;sound(heavy?'slash_heavy':'slash',{volume:heavy?.34:.3,rate:(heavy?1:.98)+Math.random()*.14,position:body.place});}
   duelist.blows(b?.encounters,ally.self,struck,(foe,{power,heavy,sweep})=>{const p=foe.actor.position,dx=p.x-ally.self.x,dz=p.z-ally.self.z,d=Math.hypot(dx,dz)||1,result=blowOf(foe,{damage:(26+attack()*.95)*power,heavy,stun:heavy?.32:.17,force:sweep?4.4:heavy?4.2:2.6,x:dx/d,z:dz/d});if(result==='hit')sound('sword_hit_flesh',{volume:.34,rate:.95+Math.random()*.12,position:p});});
  }else if(out.act==='strike'&&strokes){
   const cut=strokes.cuts[Math.floor(Math.random()*strokes.cuts.length)];allyStroke={cut,target:out.target,hit:false};strokeAt=0;ally.hold(cut.seconds*.92);body.stroke(cut.write,{restart:true});placeSword(true);sound('slash',{volume:.3,rate:.94+Math.random()*.12,position:actor.position});
  }else if(out.act==='cast'){
   const spec=CAST.quick;allyStroke={cast:spec,target:out.target,hit:false};strokeAt=0;ally.hold((spec.end-spec.from)/spec.rate);body.play(spec.clip,{rate:spec.rate,loop:false,restart:true,time:spec.from});
  }else if(out.act==='heal'){
   const spec=CAST.heal;allyStroke={cast:spec,heal:true,hit:false};strokeAt=0;ally.hold((spec.end-spec.from)/spec.rate);body.play(spec.clip,{rate:spec.rate,loop:false,restart:true,time:spec.from});
  }
  if(allyStroke){
   strokeAt+=dt;const s=allyStroke;
   if(s.cut){
    const u=strokeAt/s.cut.seconds;if(u>.18&&u<.55&&s.target?.active){const p=s.target.actor.position,gap=Math.hypot(p.x-ally.self.x,p.z-ally.self.z)-(s.target.radius??.5);if(gap>.95)ally.lunge(Math.min(gap-.95,dt*2.6),nav,limit);}
    if(!s.hit&&strokeAt>=s.cut.hit){s.hit=true;const foe=s.target;if(foe?.active&&foe.brain?.hp>0){const p=foe.actor.position,dx=p.x-ally.self.x,dz=p.z-ally.self.z,d=Math.hypot(dx,dz)||1;if(d<2.1+(foe.radius??.5)){const result=blowOf(foe,{damage:(30+attack()*1.05)*s.cut.power,heavy:false,stun:.16,x:dx/d,z:dz/d});if(result==='hit')sound('boss_hit',{volume:.26,rate:1.06,position:p});}}}
    if(strokeAt>=s.cut.seconds)allyStroke=null;
   }else{
    const lead=(s.cast.at-s.cast.from)/s.cast.rate;
    if(!s.hit&&strokeAt>=lead){s.hit=true;const yaw=ally.self.yaw;if(s.heal){const max=b.playerMaxHp??1,before=b.combat.hp;if(before>0){b.combat.hp=Math.min(max,before+Math.round(max*.18));const got=Math.round(b.combat.hp-before);if(got>0)api.showHealNumber?.(got);b.onChange?.(b);}magic.ring({radius:1.7,seconds:1.4,dark:dark?1:0,follow:()=>actor.position});sound('heal_start',{volume:.4,rate:1.1});}
     else if(s.target?.active){magic.cast({from:handOf(body,yaw,.5,1.18),yaw,target:s.target,damage:22+attack()*.85,dark:dark?1:0});sound('bow_release',{volume:.2,rate:1.9,position:actor.position});}}
    if(strokeAt>=(s.cast.end-s.cast.from)/s.cast.rate)allyStroke=null;
   }
  }
  if(!allyStroke&&!fencing){
   const drawn=blade&&(inFight||!!ally.focus);if(blade)placeSword(drawn);
   if(out.gait==='run')body.play('Running',{rate:Math.max(.8,Math.min(1.3,out.speed/4.3))});
   else if(out.gait==='walk')body.play('Casual_Walk',{rate:Math.max(.8,Math.min(1.6,out.speed/1.3))});
   else if(out.gait==='guard'&&blade&&strokes)body.stroke(strokes.guard);
   else if(drawn&&strokes)body.stroke(strokes.guard);
   else body.play('Idle_Stand');
  }
  body.at(ally.self.x,heightAt(ally.self.x,ally.self.z),ally.self.z,ally.self.yaw);
 }

 // ---- change of hands ----
 function canSwap(){const c=controller(),b=battle();return playing&&ready()&&members.length>1&&swapWait<=0&&!ally?.posted&&!!c&&!c.dead&&!c.captured&&!c.groggy&&!c.airborne&&!(c.staggerRemaining>0)&&c.state!=='dodge'&&!(b?.active&&!b.playerAlive)&&!world().riding?.active;}
 function swap(to=null){
  if(!canSwap())return false;const next=to??members.find(id=>id!==active);if(!next||next===active||!members.includes(next))return false;
  const actor=hero(),b=battle(),spot={x:ally?.self.x??actor.position.x,z:ally?.self.z??actor.position.z,yaw:ally?.self.yaw??heading()},old={x:actor.position.x,z:actor.position.z,yaw:heading()},previous=active;
  endCast();allyStroke=null;api.cancelAttack?.();
  if(b?.combat){const max=b.playerMaxHp||1;health.set(previous,b.combat.hp/max);b.combat.hp=Math.max(1,Math.round(max*(health.get(next)??1)));}
  const radius=api.playerRadius?.()??.35,free=world().navigation?.free?.(spot,radius)===false?world().navigation.findFree?.(spot,radius)??spot:spot;
  actor.position.x=free.x;actor.position.z=free.z;world().terrain?.place?.(actor.position);actor.rotation.y=spot.yaw+(api.forwardYaw?.()??0);
  active=next;allyId=previous;ally=makeAlly(previous);ally.set(old.x,old.z,old.yaw);
  swapWait=SWAP_WAIT;settle();collect();hideHero();applyMode();lastX=actor.position.x;lastZ=actor.position.z;
  magic?.ring({radius:1.25,seconds:.7,dark:dark?1:0,follow:()=>actor.position});sound('charge_ready',{volume:.34,rate:1.25});
  b?.onChange?.(b);api.onPartySwap?.(active);return true;
 }
 function applyMode(){if(root)root.dataset.party=on()?PARTY[active].style:'';if(root&&!on())delete root.dataset.party;}

 // Right before the frame is drawn, after every layer of the warrior's own pose.
 function pose(dt){
   if(!on()||disposed)return;
   if((collectIn-=dt)<=0||hidden.length===0){collectIn=.5;collect();}hideHero();
   const actor=hero();if(!actor||!ready())return;
   const body=bodies.get(active),enabled=actor.isEnabled?.()!==false;
   if(pillion){
    // One horse, two riders: her riding pose on both, he where she sits, she behind him.
    const first=bodies.get('joachim'),second=bodies.get('elena'),model=api.playerModel(),yaw=api.forwardYaw?.()??0;
    for(const one of [first,second]){one.show(enabled);one.follow(model);}
    first.pose(dt,{carrier:carrier(),forwardYaw:yaw,saddle:FRONT});second.pose(dt,{carrier:carrier(),forwardYaw:yaw,saddle:PILLION,lean:PILLION.lean,hold:PILLION.hold});fencer?.rest();return;
   }
   body.show(enabled);
   const state=controller()?.state??'idle',c=controller();
   if(PARTY[active].style==='blade')body.follow(api.playerModel());
   else{
    const borrowed=BORROWED.test(state)||c?.airborne||c?.captured||c?.dead||c?.staggerRemaining>0||c?.groggy||world().riding?.active;
    if(borrowed)body.follow(api.playerModel());
    else{
     here.x=actor.position.x;here.y=actor.position.y;here.z=actor.position.z;body.at(here.x,here.y,here.z,heading());
     if(casting||gather){/* the cast's clip runs */if(body.mode!=='clip'){const spec=casting?.spec??CAST.charge;body.play(spec.clip,{rate:casting?spec.rate:0,loop:false,time:casting?.t??spec.hold});}}
     else if(pace>2.3)body.play('Running',{rate:Math.max(.85,Math.min(1.45,pace/4.2))});
     else if(pace>.35)body.play('Casual_Walk',{rate:Math.max(.85,Math.min(1.7,pace/1.25))});
     else body.play('Idle_Stand');
    }
   }
   body.pose(dt,{carrier:carrier(),forwardYaw:api.forwardYaw?.()??0,hands:!/^(dodge|death|dead)/.test(state)});
   if(ally){
    const other=bodies.get(allyId);other.show(enabled);
    if(fencing&&enabled){
     const at=ally.self,foe=ally.target?.actor?.position,y=heightAt(at.x,at.z);if(foe)aim.set(foe.x,y,foe.z);else aim.set(at.x+Math.sin(at.yaw)*2,y,at.z+Math.cos(at.yaw)*2);
     fencer.pose(dt,{state:duelist.state,x:at.x,y,z:at.z,yaw:at.yaw,aim,walk:duelist.walk});other.follow(fencer.asset);other.pose(dt,{carrier:fencer.root});sword?.follow(fencer.sword);fencer.trail(dt,duelist.state);
    }else{fencer?.rest();other.pose(dt);}
   }
  }

 const onKey=event=>{
  if(event.code!=='Tab'||event.repeat||event.altKey||event.ctrlKey||event.metaKey||!playing||members.length<2)return;
  if(doc.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(event.target?.tagName??''))return;
  event.preventDefault();event.stopPropagation();swap();
 };
 doc.addEventListener('keydown',onKey,true);

 return {
  // roster: {members, active?, dark?} or null. Called whenever the story's place changes.
  set(roster){
   const list=roster?.members??[];wanted=list.length?{members:list}:null;
   if(!wanted){if(on()||owner){members=[];active=null;release();hud?.set({members:[],active:null,shown:false,heals:false});applyMode();}return;}
   const same=list.length===members.length&&list.every((id,i)=>id===members[i]);const joined=same?null:list.find(id=>members.length&&!members.includes(id))??null;
   dark=!!roster.dark;if(same)return;
   members=[...list];if(joined){fresh=joined;meet=roster.place??null;}
   if(!active||!members.includes(active)){const next=roster.active&&members.includes(roster.active)?roster.active:members[0];if(active&&battle()?.combat){health.set(active,battle().combat.hp/(battle().playerMaxHp||1));}active=next;}
   for(const id of members)if(!health.has(id))health.set(id,1);
   endCast();allyStroke=null;applyMode();
   if(owner&&members.some(id=>!bodies.has(id))){release();void prepare();}else if(owner)settle();
  },
  prepare,release,swap,heal,skillHeld,attackHeld,
  get active(){return on()?active:null;},get members(){return members;},get on(){return on();},get ready(){return ready();},get casting(){return casterNow();},get striking(){return striking;},get dark(){return dark;},
  get style(){return on()?(casterNow()?'light':'longsword'):null;},
  get ally(){return ally&&allyId?{id:allyId,x:ally.self.x,z:ally.self.z,yaw:ally.self.yaw}:null;},
  body:id=>bodies.get(id)??null,
  // Movement of the played one: a caster stands to cast (a roll breaks it off).
  steer(value,still){if(!casterNow())return value;return press&&gather||casting&&casting.t<casting.spec.at+.18?still:value;},
  // Once per game frame. state: {playing, blocked}.
  update(dt,state){
   playing=!!state?.playing&&!state.blocked;drawDt=Math.min(.1,drawDt+Math.max(0,dt));
   if(!on()||disposed)return;
   const actor=hero();if(!actor)return;
   if((owner!==actor||scene!==world()?.scene)&&state?.ready)void prepare();
   swapWait=Math.max(0,swapWait-dt);healWait=Math.max(0,healWait-dt);stepBless(dt);
   if(!ready()){hud?.set({members,active,shown:false,heals:false});return;}
   const dx=actor.position.x-lastX,dz=actor.position.z-lastZ,went=Math.hypot(dx,dz);lastX=actor.position.x;lastZ=actor.position.z;if(dt>0&&went<2)pace+=(went/dt-pace)*Math.min(1,dt*14);
   const inFight=(battle()?.combatCount??0)>0;
   const both=ally&&members.includes('elena')&&members.includes('joachim')&&!ally.posted&&!!world().riding?.active;
   if(both!==pillion){pillion=!!both;fencing=false;duelist?.leave();allyStroke=null;if(pillion)placeSword(false);else if(ally){const yaw=heading(),spot={x:actor.position.x+Math.cos(yaw)*1.15,z:actor.position.z-Math.sin(yaw)*1.15},free=world().navigation?.findFree?.(spot,.34)??spot;ally.set(free.x,free.z,yaw);}}
   if(pillion){ally.self.x=actor.position.x;ally.self.z=actor.position.z;ally.self.yaw=heading();}
   if(playing){if(casterNow())stepCast(dt);if(!pillion)stepAlly(dt,inFight);}
   magic?.update(dt);watch();
   hud??=createPartyHud({doc,host:root,onPick:id=>{if(id!==active)swap(id);},onSkill:held=>skillHeld(held)});
   const b=battle();hud.set({members,active,shown:playing,heals:casterNow(),fresh});if(playing)fresh=null;
   for(const id of members)hud.life(id,id===active?(b?.playerHp??1)/(b?.playerMaxHp||1):health.get(id)??1);hud.cooldown(healWait/CAST.heal.wait);hud.blessing(blessed/CAST.bless.seconds);
  },
  // A map trip or the title: bodies and light go with the player model that is leaving.
  leave(){endCast();endBless();release();hud?.set({members,active,shown:false,heals:false});},
  revive(){for(const id of members)health.set(id,1);endCast();},
  inspect:()=>({members:[...members],active,ready:ready(),pace,casting:casting?.kind??null,ally:ally?{id:allyId,...ally.self,busy:ally.busy}:null,hidden:hidden.length,magic:magic?.inspect()??null,healWait,blessed,blessWait,pillion,fencing,fencer:!!fencer,target:ally?.target?.id??ally?.target?.kind??null}),
  dispose(){if(disposed)return;this.leave();disposed=true;doc.removeEventListener('keydown',onKey,true);hud?.dispose();hud=null;},
 };
}
