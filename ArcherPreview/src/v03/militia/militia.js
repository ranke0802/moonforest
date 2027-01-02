// The village fights with them (0.4, user 2026-12-24). When a raid begins (data/militia.js CALLS) a guard runs to the bell and rings
// it; whoever can hold a weapon leaves what he was doing, takes one from the rack behind the west tower (Jeffrey has his on his back)
// and runs to the palisade. There each keeps a place of the line, meets what comes to him, is hit, and goes down on a knee when he has
// had enough. Nobody dies. Whoever went down lives hurt for two days (militia-wounds.js) and stays out of the fights.
//
// It moves the story's own cast (story.people; cast-models.js drive, layer) and owns only the arms, the bandages and what it knows of
// each of them for one map visit. The raiders turn to them through militia-prey.js. Together they do a fixed share of what the
// player's side does and never more (CALLS share), so the fight is won by the player or not at all.
//
// Lifetime: prepare(map) behind the arrival cover, leave() with the map; nothing of a map is kept past it. No allocation per frame
// once everybody stands in the line.
import {followFast} from '../../fast-switch.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {BELL,CALLS,FIGHTERS,GATE,HEALING,OWING,RACK,SHOUTS,WOUNDED,restPlaces,wordsOf} from '../data/militia.js';
import {MILITIA_GRIPS} from '../data/militia-grips.js';
import {VILLAGE_GATE} from '../village-works.js';
import {canStrike} from '../../foe-seen.js';
import {blockBodies} from '../body-block.js';
import {speaker} from '../i18n.js';
import {inSight,openSpot,roadWay} from '../party/party-ground.js';
import {strikeFoe} from '../party/party-magic.js';
import {createArms,wrapJoint} from './militia-arms.js';
import {createMilitiaBody,loadDrill} from './militia-body.js';
import {createPrey,dropPrey,free,shareFoes} from './militia-prey.js';
import {WOUND_KEY,createWounds} from './militia-wounds.js';
import {dressProp} from '../prop-models.js';

// run, stride, step: metres a second to the rack and the line, in the line, a step aside. leash: metres from his place he goes for a
// foe; out: how far before the gate the whole line goes with the player; rear: the one behind the line. room: his width. armour: what of a blow he feels. wait: seconds between two blows of his.
// ease: how much of a blow is left once they have done their share. first: what they may do before the player has done anything.
export const MILITIA=Object.freeze({run:4.7,stride:1.7,step:2.5,leash:7,out:7,rear:2.6,room:.34,elbow:.86,armour:.62,wait:Object.freeze([.8,1.7]),ease:.02,first:140,take:.52,draw:.42,reel:.36,rest:16,share:.25,say:6.5,home:1.35});
// joint, how wide at most, and where along it (metres).
const LINEN=Object.freeze([['Head',.2,[.15,.2]],['LeftForeArm',.1,[.09,.165],[.12,.19],[.15,.215]]]);
// Her light in the middle of a fight is a debt when he was down, or had less than this left.
const OWED_FROM=.6;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

let byTurns=false;followFast('asks',value=>{byTurns=value;});
export function createMilitia({api,story,content=null,language=()=>'ko',sound=()=>{},storage=()=>null,chapterKey=()=>null,ally=()=>null,onKill=()=>{},random=Math.random,makeArms=createArms,drill:getDrill=loadDrill,makeBody=createMilitiaBody,dress=dressProp,fighters=FIGHTERS,calls=CALLS}={}){
 let rallyAt=0;const wounds=createWounds({storage}),rows=new Map(),line=[],preys=[],bars=[],friends=[],bodies=[],spot={x:0,z:0},before={x:0,z:0};
 let arms=null,armsMap=null,drill=null,drillJob=null,call=null,key=null,mapId=null,bound=null,clock=0,dealAt=0,dayAt=0,sayAt=0,yours=0,ours=0,phase='',restLeft=0,down=false,disposed=false,searched=false,ringing=null,thanked=0,rallied=true;
 const ground=(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0,hero=()=>api.getPlayer?.()?.position??null,foes=()=>api.battle?.encounters??[];
 const between=([a,b])=>a+random()*(b-a),words=list=>wordsOf(list,language()),pick=list=>list[Math.floor(random()*list.length)%list.length];
 const memberOf=id=>{const cast=story.people;if(cast)for(let i=0;i<cast.length;i++)if(cast[i].npc.id===id)return cast[i];return null;};

 // Where he has it when it is not in his hand: across his back, or at his hip.
 const worn=f=>f.spec.hip?'hip':'back';
 // ---- one villager ----
 function rowOf(member){
  const id=member.npc.id;let f=rows.get(id);if(f&&f.member===member)return f;if(f)forget(f);
  const spec=fighters[id];f={id,spec,member,visual:member.visual,hp:spec.hp,maxHp:spec.hp,mode:'',left:0,wait:0,x:0,z:0,yaw:0,want:null,path:null,at:0,goalX:NaN,goalZ:NaN,stuck:0,foe:null,landed:false,seen:0,owed:false,earned:false,body:null,bands:[],hurt:false,strokes:0,shouted:false,gone:false,heading:0,
   drive:{x:0,y:0,z:0,yaw:0,speed:0},what:{pose:null,stroke:null,at:0,arms:false,speed:0,yaw:0,reach:null},reach:{right:new Vector3()},prey:null,bar:null,layer:null};
  f.prey=createPrey(id,(foe,damage,heavy,arrow)=>takeBlow(f,foe,damage,heavy,arrow));
  // The same bar the foes have (boss-health-bar.js), in the villagers' colour (v03.css data-kind=villager).
  f.bar={id:'villager-'+id,active:true,corpseGone:false,renderVisible:true,fogVisible:true,kind:'villager',villager:true,minorEnemy:true,displayName:speaker(member.npc.name),actor:{position:f.prey.position},brain:{hp:f.hp,maxHp:f.maxHp,label:'',mode:'idle',stagger:0}};
  f.layer=(root,asset,dt)=>draw(f,root,asset,dt);rows.set(id,f);return f;
 }
 function forget(f){
  dropPrey(foes(),f.prey);f.prey.open=false;const at=line.indexOf(f);if(at>=0)line.splice(at,1);
  for(const band of f.bands)band.dispose();f.bands.length=0;f.body=null;arms?.store(f.spec.weapon,{cut:true});if(f.spec.sheath)arms?.store(f.spec.sheath,{cut:true});rows.delete(f.id);
 }
 // After the clip of this frame, before it is drawn.
 function draw(f,root,asset,dt){
  if(!drill||disposed)return false;
  if(!f.body||f.body.root!==root){try{f.body=makeBody({drill,root,asset,height:f.visual.height??1.75,grip:MILITIA_GRIPS[f.id]??null});}catch(error){f.body=null;f.visual.layer?.(null);console.warn('[MoonForest 0.4] militia body',f.id,error);return false;}}
  if(f.seen>.35)f.body.forget();f.seen=0;if(f.what.pose==='down'&&arms)lean(f,root);const own=f.body.draw(f.what,dt),weapon=arms?.get(f.spec.weapon);
  if(weapon){
   if(f.want&&f.want!=='rack'&&f.want!==weapon.where)weapon.put(f.want,f.want==='ground'?groundSeat(f,root):f.body.seats[f.want](weapon.spec,f.want==='hip'?f.spec.hip:undefined),{cut:weapon.where===null});
   const swings=f.spec.hip?hangs(f,root,dt):null;if(f.want&&f.want===weapon.where)weapon.step(dt,f.want==='ground'?f.body.raise:0,f.want==='hip'?swings:null);
   // The sheath stays where it is, whatever he does with the sword.
   const sheath=f.spec.sheath?arms.get(f.spec.sheath):null;if(sheath&&f.want){if(sheath.where!=='hip'||sheath.on!==root)sheath.put('hip',f.body.seats.hip(sheath.spec,f.spec.hip),{cut:true});sheath.on=root;sheath.step(dt,0,swings);}
  }
  if(f.hurt&&!f.bands.length)bind(f,root,asset);
  return own;
 }
 // What hangs from a belt goes after the hips: a little back and forth, and to the side, as they are shaken; a turn about the loops it hangs by. Its own time is long and it is soon still.
 const HANG=Object.freeze({pull:62,damp:7.5,most:.10}),AHEAD=new Vector3(0,0,1),shaken=new Vector3(),ahead3=new Vector3(),tilt=new Quaternion(),lean3=new Quaternion();
 function hangs(f,root,dt){
  const s=f.sway??={a:0,b:0,va:0,vb:0,x:NaN,z:0,vx:0,vz:0,turn:new Quaternion(),at:new Vector3()},hips=f.body.rig.joint('Hips').node;hips.computeWorldMatrix(true);const p=hips.getAbsolutePosition();if(!(dt>0))return s;
  const vx=(p.x-s.x)/dt,vz=(p.z-s.z)/dt;if(!Number.isFinite(vx)||Math.hypot(vx,vz)>9){s.a=s.b=s.va=s.vb=s.vx=s.vz=0;s.x=p.x;s.z=p.z;return s;}
  const k=1-Math.exp(-dt*14),nx=s.vx+(vx-s.vx)*k,nz=s.vz+(vz-s.vz)*k;shaken.set(nx-s.vx,0,nz-s.vz);s.vx=nx;s.vz=nz;s.x=p.x;s.z=p.z;root.getDirectionToRef(AHEAD,ahead3);ahead3.y=0;ahead3.normalize();
  s.va+=shaken.x*ahead3.x+shaken.z*ahead3.z;s.vb+=shaken.x*ahead3.z-shaken.z*ahead3.x;
  for(let left=Math.min(dt,.1);left>1e-5;left-=1/120){const h=Math.min(left,1/120);s.va+=(-s.a*HANG.pull-s.va*HANG.damp)*h;s.vb+=(-s.b*HANG.pull-s.vb*HANG.damp)*h;s.a+=s.va*h;s.b+=s.vb*h;}
  const a=Math.max(-HANG.most,Math.min(HANG.most,s.a)),b=Math.max(0,Math.min(HANG.most*.5,s.b));Quaternion.RotationAxisToRef(shaken.set(ahead3.z,0,-ahead3.x),a,tilt);Quaternion.RotationAxisToRef(ahead3,b*f.body.left,lean3);lean3.multiplyToRef(tilt,s.turn);
  const g=f.spec.hip.grip,size=root.scaling.x||1;s.at.copyFrom(p);s.at.y+=g[0]*size;s.at.addInPlaceFromFloats(ahead3.x*g[1]*size+ahead3.z*f.body.left*g[2]*size,0,ahead3.z*g[1]*size-ahead3.x*f.body.left*g[2]*size);return s;
 }
 // Beside him on the ground, for his hand to lean on: a shaft on its butt, a blade on its point.
 function groundSeat(f,root){
  const spec=arms.get(f.spec.weapon).spec,size=root.scaling.x||1,left=f.body.left,tip=spec.down?-1:1;
  return {node:root,...f.body.stand(spec,new Vector3(-left*.31,spec.down?spec.foot-.05:spec.foot,.36),new Vector3(-left*.06,tip,.03),size)};
 }
 // Where his right wrist is then: beside the shaft, or over the pommel.
 function lean(f,root){
  const spec=arms.get(f.spec.weapon)?.spec;if(!spec)return;const size=root.scaling.x||1,h=spec.down?spec.foot+(spec.model==='forge-hammer'?.24:.16):.74;
  f.reach.right.copyFromFloats(-f.body.left*.235/size,(h-f.body.raise)/size,.30/size);Vector3.TransformCoordinatesToRef(f.reach.right,root.computeWorldMatrix(true),f.reach.right);f.what.reach=f.reach;
 }
 // Linen round the head and the left forearm, once per wound.
 function bind(f,root,asset){
  f.bands.push({dispose(){}});const scene=api.world.scene,mine=f.bands;
  for(const [joint,most,...slabs] of LINEN){
   if(joint==='Head'&&f.spec.helmet)continue;
   const row=f.body.rig.joint(joint);if(!row)continue;const unit=row.scale||1;let band=null;
   // Where the arm is slimmest: not over a rolled sleeve or the cuff of a glove.
   try{for(const [from,to] of slabs){const made=wrapJoint(scene,asset,row.node,{from,to,unit,name:'v04-bandage-'+f.id+'-'+joint});if(!made)continue;if(made.wide>most||band&&band.wide<=made.wide)made.dispose();else{band?.dispose();band=made;}}}catch(error){console.warn('[MoonForest 0.4] bandage',error);}
   if(!band)continue;band.mesh.parent=row.node;band.mesh.scaling.setAll(1/unit);mine.push(band);void dress(scene,band,{outline:'sword',pixels:.3}).catch(()=>{});
  }
 }
 function unbind(f){for(const band of f.bands)band.dispose();f.bands.length=0;}

 // ---- hurt ----
 function setHurt(f,on){
  if(f.hurt===on)return;f.hurt=on;f.visual.slow?.(on?.62:1);
  if(on){f.what.pose=resting(f)?.pose==='sit'?'hurtSit':'hurt';f.visual.layer?.(f.layer);if(!line.includes(f))settle(f);}
  else{unbind(f);if(!line.includes(f)&&/^hurt/.test(f.what.pose??''))f.what.pose=null;}
 }
 // Whoever leads the defense of the palisade answers for it at the gate, hurt or not: from his cot he could not be found for the next stage.
 const resting=f=>api.world?.mapId==='village'&&story.waves?.leads?.(f.id)!==true?restPlaces[f.id]??null:null;
 // The place the wounded have (data/militia.js restPlaces), set down there while nobody looks.
 function settle(f){
  const place=resting(f),p=f.visual.position;if(!place||!p||flat(place,p)<.5)return;
  if(inSight(api,p.x,p.z)||inSight(api,place.x,place.z)){f.moveHome=true;return;}
  f.moveHome=false;f.visual.roam?.(null);f.visual.place(place.x,ground(place.x,place.z),place.z,place.yaw??0);f.member.x=place.x;f.member.z=place.z;f.what.yaw=place.yaw??0;
 }
 // Whom a step of the story finds hurt (chapter2.js `sick`): once, as it begins.
 let ward=null;
 function admit(){const step=story.log?.step?.()??null;if(step===ward)return;ward=step;for(const id of step?.sick??none)if(!wounds.is(id))wounds.hurt(id);}
 // Everybody of the cast: the one who always carries his weapon, and whoever is hurt.
 function attend(){
  const cast=story.people;if(!cast)return;
  for(const f of rows.values())if(!cast.includes(f.member))forget(f);
  for(let i=0;i<cast.length;i++){
   const member=cast[i],spec=fighters[member.npc.id];if(!spec||!member.visual.layer)continue;const hurt=wounds.is(member.npc.id);if(!hurt&&!spec.always&&!rows.has(member.npc.id))continue;
   const f=rowOf(member);if(line.includes(f))continue;
   if(spec.always&&arms?.get(spec.weapon)&&!f.want){f.want=worn(f);}
   setHurt(f,hurt);if(f.moveHome)settle(f);
   // On his way home from the line, or among the wounded: nobody sends him out of the rain (rain-shelter.js).
   member.tied=!!f.back||f.hurt||f.moveHome===true;
   if((f.want||f.hurt||f.body&&!f.body.done)&&!f.visual.layered)f.visual.layer(f.layer);
   // The weapon he walked home with is back in its place as soon as nobody sees it.
   if(f.want==='back'&&!spec.always){const p=f.visual.position;if(!p||!inSight(api,p.x,p.z,26)){f.want=null;arms?.store(spec.weapon,{cut:true});}}
   if(!f.want&&!f.hurt&&f.visual.layered&&(!f.body||f.body.done))f.visual.layer(null);
   if(f.back)homeward(f);
  }
 }
 // After a fight: by the roads to his own place, and his stroll there. A told scene that wants him meanwhile has him.
 function homeward(f){
  if(story.log?.step?.()?.gather?.some(row=>row.id===f.id)){f.back=0;return;}if(story.dialogueOpen||story.cutActive)return;
  if(f.back===1){
   if((f.left-=.5)>0)return;const {npc}=f.member,place=resting(f)??npc,home=openSpot(api,place),p=f.visual.position,via=p?roadWay(api,p,home):null;
   if(!p||!via||flat(p,home)<.6){f.back=0;story.rehome?.(f.member);if(resting(f)&&f.hurt)settle(f);return;}
   f.visual.walkTo?.(home.x,home.z,{yaw:place.yaw??0,heightAt:ground,speed:MILITIA.home*(f.hurt?.62:1),via});f.back=2;f.homeX=home.x;f.homeZ=home.z;return;
  }
  const p=f.visual.position;if(!p)return;
  if(Math.hypot(p.x-f.homeX,p.z-f.homeZ)<.5){f.back=0;story.rehome?.(f.member);if(resting(f)&&f.hurt)f.visual.roam?.(null);}
  else if(!f.visual.walking)f.back=1;
 }

 // ---- the call ----
 // The raid that is on now: a key of CALLS, or null.
 const asked={step:null,quest:null,name:null};
 function raidOn(){
  if(api.world?.mapId!=='village')return null;if(story.waves?.phase==='fight')return 'W01';
  const log=story.log,step=log?.step?.(),quest=log?.quest?.();if(!step?.raid||step.map!=='village'||!quest)return null;
  if(step!==asked.step||quest!==asked.quest){asked.step=step;asked.quest=quest;const name=quest.id+'/'+step.id;asked.name=calls[name]?name:null;}return asked.name;
 }
 function begin(name){
  front=0;  key=name;call=calls[name];phase='fight';yours=ours=0;ringing=null;searched=false;restLeft=0;down=false;for(const foe of foes())foe.militiaHp=undefined;
  rallied=fallen()>=(call.after??0);enlist();if(!line.length)return;
  if(rallied)cry();else{line[0].shouted=true;say(line[0],SHOUTS.owed,true);}
 }
 const cry=()=>say(ringing??line.find(f=>f.id===call.ring)??line[0],SHOUTS.bell,true);
 // How many of this step's raiders have fallen (kept with the record). A story that does not count holds nobody back.
 const fallen=()=>story.log?.snapshot?.().count??Infinity;
 // Enough have fallen: the bell, and everybody else. What the two did alone is theirs: the shares are counted from here.
 function rally(){rallied=true;yours=ours=0;for(const foe of foes())if(foe.brain)foe.militiaHp=Math.max(0,foe.brain.hp);enlist();if(line.length)cry();}
 // Whoever owes her comes, with his wound if he still has it. Chapter 1 knows nothing of it.
 const owes=id=>tells()&&wounds.owes(id);
 const tells=()=>!!content?.PARTY&&key!=='W01';
 function enlist(){
  for(let i=0;i<call.who.length;i++){
   const id=call.who[i],owed=owes(id);if(wounds.is(id)&&!owed||!rallied&&!owed)continue;const member=memberOf(id);if(!member?.visual.drive||!fighters[id])continue;const f=rowOf(member);if(line.includes(f)){if(f.mode==='rest')f.mode='post';continue;}
   const p=member.visual.position;if(!p||member.visual.walking&&member.walkingIn)continue;
   f.back=0;f.x=p.x;f.z=p.z;f.yaw=member.visual.yaw??0;f.owed=owed;f.earned=false;f.hp=f.maxHp=f.bar.brain.maxHp=Math.round(f.spec.hp*(owed?OWING.health:1));f.foe=null;f.wait=random();f.path=null;f.goalX=NaN;f.shouted=false;f.gone=false;f.what.pose=f.what.stroke=null;f.what.reach=null;f.what.arms=false;f.strokes=0;f.prey.open=false;
   f.mode=rallied&&!ringing&&id===ringer()?'bell':arms?.get(f.spec.weapon)?.where==='rack'?'rack':'draw';if(f.mode==='bell')ringing=f;f.left=0;
   member.walkingIn=null;member.visual.roam?.(null);member.visual.talk?.(false);sync(f,0);member.visual.drive(f.drive);member.visual.layer(f.layer);line.push(f);
  }
 }
 // Who runs to the bell: the one whose task it is, or, if he stands in the line already, the first who is not.
 function ringer(){if(!line.some(f=>f.id===call.ring))return call.ring;for(const id of call.who)if(!line.some(f=>f.id===id)&&!wounds.is(id)&&memberOf(id))return id;return null;}
 // The raid is over (or lost, or left): the arms go on their backs, whoever is down gets up, hurt.
 function end(won=true){
  if(!call)return;for(const f of [...line])release(f,won);line.length=0;preys.length=0;dropPrey(foes());call=null;key=null;phase='';ringing=null;swing(0);
 }
 function release(f,won){
  const fell=f.mode==='down';f.prey.open=false;f.foe=null;f.what.pose=f.what.stroke=f.what.reach=null;f.what.arms=false;f.what.speed=0;
  if(f.want)f.want=worn(f);f.visual.drive?.(null);f.maxHp=f.bar.brain.maxHp=f.spec.hp;f.hp=f.maxHp;f.mode='';f.back=1;f.left=2.2+random()*2.2;f.member.x=f.x;f.member.z=f.z;f.member.tied=true;
  if(won&&tells()){if(f.earned)wounds.owe(f.id);else if(f.owed)wounds.quit(f.id);}f.owed=f.earned=false;
  if(fell&&won){wounds.hurt(f.id);setHurt(f,true);}else if(f.hurt)f.what.pose='hurt';
 }
 // ---- the bell ----
 const TOLL=Object.freeze({pull:.26,beat:1.5,die:.8});let swung=0,tolling=-1;const PULL=new Vector3(1,0,0),half=new Quaternion();
 function swing(angle){
  const scene=api.world?.scene,node=scene?.getTransformNodeByName?.(BELL.node);if(node&&(angle||swung)){node.rotationQuaternion=angle?Quaternion.RotationAxisToRef(PULL,angle,node.rotationQuaternion??new Quaternion()):null;node.computeWorldMatrix(true);for(const mesh of node.getChildMeshes?.()??[])mesh.freezeWorldMatrix?.();}
  const rope=arms?.rope;if(rope&&(angle||swung)){Quaternion.RotationAxisToRef(PULL,-angle*.12,half);half.multiplyToRef(rope.metadata.hang,rope.rotationQuaternion);rope.position.y=rope.metadata.top+Math.min(0,-Math.sin(Math.max(0,angle))*.5);}
  swung=angle;
 }
 function toll(dt){if(tolling<0)return;tolling+=dt;const fade=Math.exp(-tolling*TOLL.die);if(fade<.02){tolling=-1;swing(0);return;}swing(TOLL.pull*Math.sin(tolling/TOLL.beat*Math.PI*2)*fade);}

 // ---- in the line ----
 function sync(f,speed){const d=f.drive;d.x=f.x;d.z=f.z;d.y=ground(f.x,f.z);d.yaw=f.yaw;d.speed=f.what.speed=speed;f.what.yaw=f.yaw;f.prey.position.set(f.x,d.y,f.z);f.prey.rotation.y=f.yaw;f.member.x=f.x;f.member.z=f.z;}
 // The line goes out with the player, as far as `out` metres before the gate, and comes back with them.
 let front=0;const advance=dt=>{const h=hero(),to=h?Math.max(0,Math.min(MILITIA.out,h.z-GATE.z-1.2)):0;front+=Math.max(-dt*1.6,Math.min(dt*2.4,to-front));};
 const postOf=f=>{spot.x=GATE.x+f.spec.post[0];spot.z=GATE.z+f.spec.post[1]+(f.spec.rear?0:front);return spot;};
 function turn(f,yaw,dt,rate=8){const by=wrap(yaw-f.yaw);f.yaw=wrap(f.yaw+Math.max(-rate*dt,Math.min(rate*dt,by)));return Math.abs(by);}
 // Whoever stands about: nobody goes through anybody.
 let count=0;function near(f,p,r){if(!p||Math.abs(p.x-f.x)>3||Math.abs(p.z-f.z)>3)return;bodies[count*3]=p.x;bodies[count*3+1]=p.z;bodies[count*3+2]=r;count++;}
 function others(f){
  count=0;for(let i=0;i<line.length;i++)if(line[i]!==f)near(f,line[i],.62);
  near(f,hero(),.72);near(f,ally(),.7);
  const list=foes();for(let i=0;i<list.length;i++)if(free(list[i]))near(f,list[i].actor?.position,(list[i].radius??.4)+.36);
  return count;
 }
 // One step toward a place; round corners by a way that is looked for once per goal (one search a frame at most). Returns what is left.
 function go(f,x,z,pace,dt,look=null){
  const nav=api.world?.navigation,far=Math.hypot(x-f.x,z-f.z);
  if(Math.hypot(x-f.goalX,z-f.goalZ)>1.2||f.stuck>1.4){
   f.goalX=x;f.goalZ=z;f.stuck=0;f.path=null;f.at=0;let clear=true;try{clear=nav?.segmentClear?.(f,{x,z},MILITIA.room)!==false;}catch{/* straight on */}
   if(!clear){if(searched){f.goalX=NaN;sync(f,0);return far;}searched=true;f.path=roadWay(api,f,{x,z},MILITIA.room);}
  }
  let tx=x,tz=z;if(f.path){while(f.at<f.path.length&&Math.hypot(f.path[f.at].x-f.x,f.path[f.at].z-f.z)<.7)f.at++;const p=f.path[f.at];if(p){tx=p.x;tz=p.z;}}
  const dx=tx-f.x,dz=tz-f.z,d=Math.hypot(dx,dz);if(d<1e-3){sync(f,0);return far;}
  const step=Math.min(d,pace*dt);before.x=f.x;before.z=f.z;f.x+=dx/d*step;f.z+=dz/d*step;const n=others(f);
  if(n&&blockBodies(f,before,bodies,n)>0){f.x+=dz/d*.4*step;f.z-=dx/d*.4*step;blockBodies(f,before,bodies,n);}
  try{nav?.constrain?.(f,before,MILITIA.room,api.movementLimit?.(before));}catch{/* off the grid: as he stepped */}
  const went=Math.hypot(f.x-before.x,f.z-before.z);f.stuck=went<step*.3?f.stuck+dt:Math.max(0,f.stuck-dt);
  turn(f,look??Math.atan2(dx,dz),dt,look===null?9:7);sync(f,dt>0?went/dt:0);return Math.hypot(x-f.x,z-f.z);
 }
 // A step aside without a goal: pushed, giving way, backing off.
 function slide(f,dx,dz,pace,dt){
  before.x=f.x;before.z=f.z;f.x+=dx*pace*dt;f.z+=dz*pace*dt;const n=others(f);if(n)blockBodies(f,before,bodies,n);
  try{api.world?.navigation?.constrain?.(f,before,MILITIA.room,api.movementLimit?.(before));}catch{/* off the grid */}
  f.goalX=NaN;sync(f,dt>0?Math.hypot(f.x-before.x,f.z-before.z)/dt:0);
 }
 // For its doors: a guard is on his way to the bell or pulls its rope; where everybody stands.
 const atBell=()=>ringing?.mode==='bell',standing=()=>line;
 // The doors of the north gate wait while somebody is on his way out to the line (village-gate.js).
 const outbound=()=>{if(!call||phase==='rest')return false;for(let i=0;i<line.length;i++){const f=line[i];if(!f.spec.rear&&f.mode!=='down'&&f.z<VILLAGE_GATE.z+.9)return true;}return false;};
 // Out of the player's way, and never inside anybody.
 function yieldWay(f,dt){
  const h=hero();if(!h)return false;const dx=f.x-h.x,dz=f.z-h.z,d=Math.hypot(dx,dz);if(d>MILITIA.elbow||d<1e-4)return false;
  slide(f,dx/d*.9+dz/d*.35,dz/d*.9-dx/d*.35,MILITIA.step,dt);return true;
 }
 function chooseFoe(f){
  const list=foes(),post=postOf(f),leash=f.spec.rear?MILITIA.rear:MILITIA.leash;let best=null,score=Infinity;
  for(let i=0;i<list.length;i++){
   const foe=list[i];if(!foe.raider||!canStrike(foe))continue;const p=foe.actor.position,d=flat(p,f),mine=foe.prey===f.prey;if(Math.hypot(p.x-post.x,p.z-post.z)>leash+(mine?2.4:0))continue;
   // Two of them on one is enough; what goes for the player is the player's first.
   let on=0;for(let k=0;k<line.length;k++)if(line[k]!==f&&line[k].foe===foe)on++;if(on>1&&!mine)continue;
   const value=d-(mine?4:0)+on*1.2+(foe.prey?0:1.5)-(foe===f.foe?.8:0);if(value<score){score=value;best=foe;}
  }
  return best;
 }
 function strike(f){
  const foe=f.foe;if(!foe||!free(foe))return;const p=foe.actor.position,dx=p.x-f.x,dz=p.z-f.z,d=Math.hypot(dx,dz)||1,spec=arms?.get(f.spec.weapon)?.spec;
  if(d>(spec?.reach??1)+(foe.radius??.4)+.75||(dx*Math.sin(f.yaw)+dz*Math.cos(f.yaw))/d<.4)return;
  const full=(30+Math.max(0,api.attackPower?.()??0)*.8)*f.spec.power*(f.what.stroke?.power??1),spare=ours<MILITIA.first+call.share*yours;let damage=full*(spare?1:MILITIA.ease);
  // The last blow of a foe is somebody's who has a share left, and never where the story counts.
  const keep=call.spare||!spare||last(foe)?Math.max(1,Math.round((foe.brain.maxHp??1)*.04)):0;if(keep)damage=Math.min(damage,foe.brain.hp-keep);if(!(damage>=1))damage=0;
  const had=foe.brain.hp,result=damage?strikeFoe(foe,{damage,stun:.1,x:dx/d,z:dz/d,force:1.5,quiet:true}):'blocked',lost=had-Math.max(0,foe.brain.hp);
  if(lost>0){ours+=lost;foe.militiaHp=foe.brain.hp;if(!(foe.brain.hp>0))onKill(foe);}
  sound(result==='hit'?'sword_hit_flesh':'v04_sword_parry',{volume:.2,rate:.92+random()*.16,position:p});
 }
 function last(foe){const list=foes();for(let i=0;i<list.length;i++)if(list[i]!==foe&&list[i].raider&&free(list[i]))return false;return true;}
 function takeBlow(f,foe,damage,heavy,arrow){
  if(!call||!f.prey.open||f.mode==='down')return;const p=f.prey.position;
  // The other's blow is met with the weapon about half the time: a clash, a step back.
  if(!heavy&&random()<f.spec.guard*(arrow?.5:1)&&!f.what.stroke){sound('v04_sword_parry',{volume:.3,rate:.95+random()*.12,position:p});f.wait=Math.min(f.wait,.25);return;}
  f.hp=Math.max(0,f.hp-Math.max(1,Math.round(damage*MILITIA.armour)));f.bar.brain.hp=f.hp;f.what.stroke=null;sound('player_hit',{volume:.28,rate:.9+random()*.15,position:p});
  if(f.hp<=0){fall(f);return;}
  f.mode='reel';f.left=MILITIA.reel;f.what.pose='reel';const at=foe.actor?.position;if(at)f.heading=Math.atan2(f.x-at.x,f.z-at.z);
 }
 function fall(f){f.mode='down';f.prey.open=false;f.foe=null;f.what.pose='down';f.what.arms=false;f.what.stroke=null;f.want='ground';f.what.reach=null;f.left=0;dropPrey(foes(),f.prey);say(f,SHOUTS.down,true);}
 function rise(f,share){f.hp=Math.max(f.hp,Math.round(f.maxHp*share));f.bar.brain.hp=f.hp;if(f.mode==='down'){f.mode='fight';f.what.pose=null;f.what.reach=null;f.what.arms=true;f.want='hand';f.wait=.8;}}
 function say(f,list,now=false){if(!f||!now&&clock<sayAt)return;const rows2=words(list);if(!rows2.length)return;sayAt=clock+MILITIA.say;story.say?.(f.member,pick(rows2),2.2);}

 function stepOne(f,dt){
  f.seen+=dt;f.wait=Math.max(0,f.wait-dt);const w=f.what,weapon=arms?.get(f.spec.weapon);
  switch(f.mode){
   case 'bell':{
    if(f.left<=0){if(go(f,BELL.stand.x,BELL.stand.z,MILITIA.run,dt)<.4){f.left=BELL.strokes*BELL.every;f.strokes=0;w.pose='reachUp';}return;}
    // At the rope: it is pulled every beat, and the bell answers.
    go(f,BELL.stand.x,BELL.stand.z,1,dt,Math.atan2(BELL.x-f.x,BELL.z-f.z));f.left-=dt;const beat=(BELL.strokes*BELL.every-f.left)/BELL.every,down2=beat%1>.38;w.pose=down2?'pull':'reachUp';
    const rope=arms?.rope;if(rope){f.reach.right.set(BELL.x,rope.position.y-rope.metadata.length+(down2?.22:.55),BELL.z);w.reach=f.reach;}
    if(down2&&f.strokes<=Math.floor(beat)){f.strokes=Math.floor(beat)+1;tolling=0;api.world?.chapterResidents?.gate?.rung?.();if(f.strokes%2===1)sound('v03_alarm_bell',{volume:.8,position:f.prey.position});}
    if(f.left<=0){w.pose=null;w.reach=null;f.mode=weapon?.where==='rack'?'rack':'draw';f.left=0;}
    return;}
   case 'rack':{
    const i=Math.max(0,RACK.slots.indexOf(f.spec.weapon)),x=(i-(RACK.slots.length-1)/2)*.27,s=Math.sin(RACK.yaw),c=Math.cos(RACK.yaw),tx=RACK.x+x*c+.72*s,tz=RACK.z-x*s+.72*c;
    if(f.left<=0){if(!weapon){f.mode='post';return;}if(go(f,tx,tz,MILITIA.run,dt)<.62||f.stuck>1.1&&flat(f,RACK)<2){f.left=MILITIA.take;w.pose='take';}return;}
    turn(f,RACK.yaw+Math.PI,dt,12);sync(f,0);f.left-=dt;if(f.left<MILITIA.take*.45&&f.want!=='hand')f.want='hand';if(f.left<=0){w.pose=null;w.arms=true;f.mode='post';}
    return;}
   case 'draw':{
    // From his own back, or his hip.
    if(f.left<=0){f.left=MILITIA.draw;w.pose=f.spec.hip?'across':'behind';}sync(f,0);f.left-=dt;if(f.left<MILITIA.draw*.4)f.want='hand';if(f.left<=0){w.pose=null;w.arms=true;f.mode='post';}return;}
   case 'post':{
    const p=postOf(f),x=p.x,z=p.z,far=Math.hypot(x-f.x,z-f.z);w.pose=null;w.arms=true;f.prey.open=far<9;
    if(far<.7||f.stuck>1.2&&far<2.6||f.prey.open&&chooseFoe(f)){f.mode='fight';f.goalX=NaN;return;}
    go(f,x,z,MILITIA.run,dt);return;}
   case 'reel':{
    w.pose='reel';f.left-=dt;turn(f,wrap(f.heading+Math.PI),dt,6);slide(f,Math.sin(f.heading),Math.cos(f.heading),.9,dt);f.drive.speed=w.speed=0;if(f.left<=0){w.pose=null;f.mode='fight';f.wait=Math.max(f.wait,.35);}return;}
   case 'down':{
    sync(f,0);w.pose='down';return;}
   case 'rest':{
    w.arms=false;w.stroke=null;w.pose=null;f.want=worn(f);f.prey.open=false;if(yieldWay(f,dt))return;const p=postOf(f),x=p.x,z=p.z;if(Math.hypot(x-f.x,z-f.z)>.8)go(f,x,z,MILITIA.stride,dt);else{turn(f,.05*f.spec.post[0],dt,3);sync(f,0);}return;}
   default:{
    f.prey.open=true;w.arms=true;f.want='hand';if(!f.shouted&&clock>=sayAt&&SHOUTS[f.id]&&random()<dt*.7){f.shouted=true;say(f,f.owed?SHOUTS.owed:SHOUTS[f.id]);}
    if(w.stroke){
     w.at+=dt;const foe=f.foe;if(foe&&free(foe)&&w.at<w.stroke.hit){const p=foe.actor.position;turn(f,Math.atan2(p.x-f.x,p.z-f.z),dt,4.5);
      // Into the blow, as far as the arm still lacks.
      const lacks=flat(f,p)-(weapon?.spec.reach??1)-(foe.radius??.4)*.6;if(w.at>w.stroke.hit*.4&&lacks>.05)go(f,p.x,p.z,Math.min(2.2,lacks*5),dt,f.yaw);}
     if(!f.landed&&w.at>=w.stroke.hit){f.landed=true;strike(f);}
     if(w.at>=w.stroke.seconds*.94){w.stroke=null;f.wait=between(MILITIA.wait);}
     sync(f,0);return;
    }
    if(yieldWay(f,dt))return;
    if(f.foe&&(!free(f.foe)||f.scan<=0)||!f.foe&&!(f.scan>0)){f.foe=chooseFoe(f);f.scan=.35+random()*.2;}f.scan-=dt;
    const foe=f.foe;
    if(!foe){const p=postOf(f),x=p.x,z=p.z,far=Math.hypot(x-f.x,z-f.z);if(far>.8||f.drive.speed>.2&&far>.35)go(f,x,z,far>4?MILITIA.run*.8:MILITIA.stride,dt);else{turn(f,.08*f.spec.post[0],dt,3.5);sync(f,0);}return;}
    const p=foe.actor.position,d=flat(f,p),toward=Math.atan2(p.x-f.x,p.z-f.z),want=(weapon?.spec.reach??1)+(foe.radius??.4)*.6;
    if(d<=want+.35&&f.wait<=0&&weapon&&drill){
     const id=pick(f.spec.cuts),stroke=drill.strokes.clips[id];if(stroke){w.stroke=stroke;w.at=.1;f.landed=false;turn(f,toward,dt,12);sync(f,0);sound('v04_sword_swing',{volume:.2,rate:.9+random()*.15,position:f.prey.position});return;}
    }
    if(d>want+.3)go(f,p.x,p.z,d>3.5?MILITIA.run*.8:MILITIA.step,dt,d>3.5?null:toward);
    else if(d<want*.62){turn(f,toward,dt,7);slide(f,-(p.x-f.x)/d,-(p.z-f.z)/d,1.5,dt);}
    else{turn(f,toward,dt,7);sync(f,0);}
   }
  }
 }
 function tally(){
  const list=foes();for(let i=0;i<list.length;i++){const foe=list[i];if(!foe.raider||!foe.brain)continue;const hp=Math.max(0,foe.brain.hp);if(foe.militiaHp===undefined)foe.militiaHp=foe.brain.maxHp??hp;if(foe.militiaHp>hp)yours+=foe.militiaHp-hp;foe.militiaHp=hp;}
 }
 let watched=0,whose=0;
 const none=Object.freeze([]);
 const self={
  wounds,restPlaces,get calling(){return key;},get line(){return line;},get arms(){return arms;},
  // Behind the arrival cover: the arms of this map, and the drill. Resolves when they are there.
  prepare(map){
   if(disposed||!api.world?.scene||typeof api.world.scene.getUniqueId!=='function')return Promise.resolve(false);
   if(armsMap!==map||!arms){
    arms?.dispose();arms=null;armsMap=map;const village=map==='village',always=Object.values(fighters).filter(row=>row.always&&content?.NPCS?.some?.(npc=>npc.map===map&&fighters[npc.id]===row)).flatMap(row=>row.sheath?[row.weapon,row.sheath]:[row.weapon]),here=village||content?.NPCS?.some?.(npc=>npc.map===map&&fighters[npc.id]?.always);
    if(here){arms=makeArms({scene:api.world.scene,world:api.world,wanted:village?null:always,rack:village?RACK:null,heightAt:ground});}
   }
   drillJob??=Promise.resolve(getDrill()).then(value=>{drill=value;}).catch(error=>{drillJob=null;console.warn('[MoonForest 0.4] militia drill',error);});
   return Promise.all([arms?.ready,drillJob]).then(()=>true,()=>false);
  },
  // Once a game frame. s: {ready, mapId}; dt on the game's own (slowed) clock.
  update(dt,s){
   if(disposed||!story.started||!s?.ready)return;clock+=dt;searched=false;
   const own=chapterKey();if(own!==bound){bound=own;wounds.bind(own??WOUND_KEY);}
   // The arms of this map may have come behind the arrival cover already.
   if(s.mapId!==mapId){self.leave(armsMap===s.mapId);mapId=s.mapId;}
   if(armsMap!==mapId)void self.prepare(mapId);
   if((dayAt-=dt)<=0){dayAt=.5;wounds.pass(api.world?.v03Remaster?.hour,days());admit();attend();}
   toll(dt);
   // Only a told picture and the camera of a talk put somebody out of sight: then all are asked in every picture, and for a moment after. Else one a picture, by turns: each question
   // builds a joint and all above it anew (64 us of a village's 12,000, 2026-12-30). Only with the story's own trial (?fast-asks=1).
   if(arms?.weapons.size){
    if(!byTurns||story.dialogueOpen||story.cutActive||story.sceneActive)watched=.6;else watched-=dt;let i=0;whose=(whose+1)%arms.weapons.size;
    for(const weapon of arms.weapons.values())if(watched>0||i++===whose)weapon.gone?.();
   }
   if(!arms?.weapons.size||!drill)return;
   const told=story.dialogueOpen||story.cutActive||story.sceneActive,name=raidOn();
   if(name&&!told){if(name!==key){if(call&&phase==='rest'&&calls[name]===call){phase='fight';}else end(false);if(!call)begin(name);else enlist();}else if((clock%1)<dt)enlist();}
   else if(call&&!name){
    // Chapter 1: the next wave may be a word away, so they keep their places a while.
    if(key==='W01'&&!told&&phase!=='rest'){phase='rest';restLeft=MILITIA.rest;for(const f of [...line])if(f.mode==='down'){line.splice(line.indexOf(f),1);release(f,!down);}else{f.mode='rest';f.back=0;}dropPrey(foes());key='W01';}
    else if(phase==='rest'){const h=hero();if((restLeft-=dt)<=0||told&&restLeft<MILITIA.rest-4||h&&Math.hypot(h.x-GATE.x,h.z-GATE.z)>32)end(false);}
    else end(!down);
    if(!call)return;
   }
   if(!call||told&&phase!=='rest')return;
   if(phase==='rest'&&name===key&&name){phase='fight';yours=ours=0;for(const f of line)if(f.mode==='rest'){f.mode='draw';f.left=0;f.hp=f.maxHp;f.bar.brain.hp=f.hp;}enlist();}
   const battle=api.battle;if((battle?.playerHp??1)<=0){if(!down){down=true;dropPrey(foes());}return;}
   // The player has got up again: so has everybody else, and the raid begins anew.
   if(down){down=false;yours=ours=0;for(const f of line){f.hp=f.maxHp;f.bar.brain.hp=f.hp;f.what.pose=f.what.stroke=f.what.reach=null;f.foe=null;if(f.mode==='down'||f.mode==='reel'){f.mode='post';f.want='hand';f.what.arms=true;}}}
   const doors=api.world?.chapterResidents?.gate;if(doors){doors.waiting=outbound;doors.ringer=atBell;doors.others=standing;}
   if(!rallied&&(rallyAt-=dt)<=0){rallyAt=.25;if(fallen()>=call.after)rally();}
   advance(dt);tally();for(let i=0;i<line.length;i++)stepOne(line[i],dt);
   if((dealAt-=dt)<=0&&phase==='fight'){dealAt=MILITIA.share;preys.length=0;for(let i=0;i<line.length;i++)preys.push(line[i].prey);const h=hero();if(h)shareFoes(foes(),preys,h,clock);}
  },
  // The bars over the field: the foes', and those of the villagers who are in it (main.js updateHealthBars).
  bars(list=none){
   if(!call||!line.length||phase==='rest')return list;bars.length=friends.length=0;for(let i=0;i<list.length;i++)bars.push(list[i]);
   for(let i=0;i<line.length;i++){const f=line[i];if(f.mode==='bell'||f.mode==='rack'||f.mode==='draw')continue;f.bar.brain.hp=f.hp;f.bar.brain.stagger=f.mode==='reel'?1:0;f.bar.brain.mode=f.mode==='down'?'down':'idle';f.bar.renderVisible=f.seen<.3;bars.push(f.bar);friends.push(f.bar);}
   return bars;
  },
  // The villagers' own of them, as they are now, or null (vitality-hud.js).
  get friends(){return call&&phase!=='rest'?friends:null;},
  // Whom her light would reach from where she stands (party.js whom): fills the list, says 'fight', 'calm' or null. The same people heard() heals.
  tended(list){
   const h=hero();if(!h)return null;
   if(call&&phase==='fight'){for(const f of line)if(Math.hypot(f.x-h.x,f.z-h.z)<HEALING.fightReach&&f.hp<f.maxHp)list.push(breast(f));return list.length?'fight':null;}
   for(const f of rows.values()){const p=f.visual.position;if(f.hurt&&p&&Math.hypot(p.x-h.x,p.z-h.z)<=HEALING.reach&&wounds.open(f.id))list.push(breast(f));}
   return list.length?'calm':null;
  },
  // Her light (party.js tend, F): who is near gets up or gets better; after the fight a wound heals a day sooner, once.
  heard(event){
   if(event?.type!=='tend'||!Number.isFinite(event.x))return;
   if(call&&phase==='fight'){for(const f of line)if(Math.hypot(f.x-event.x,f.z-event.z)<HEALING.fightReach&&f.hp<f.maxHp){if(tells()&&(f.mode==='down'||f.hp<f.maxHp*OWED_FROM))f.earned=true;rise(f,Math.min(1,f.hp/f.maxHp+HEALING.fightShare));shine(f);}return;}
   for(const f of rows.values()){
    const p=f.visual.position;if(!f.hurt||!p||Math.hypot(p.x-event.x,p.z-event.z)>HEALING.reach)continue;const done=wounds.ease(f.id);if(!done)continue;if(tells())wounds.owe(f.id);shine(f);if(done==='well')setHurt(f,false);
    if(clock>thanked){thanked=clock+3;story.say?.(f.member,pick(words(SHOUTS.healed)),2.6);}
   }
  },
  // Lines of somebody who is hurt and has nothing of the story to say (story.js interact), or null.
  sore(member){const id=member?.npc?.id;if(!fighters[id]||!wounds.is(id))return null;const list=WOUNDED[id]??WOUNDED.any,n=(clock/7|0)%list.length;return [{who:member.npc.name,text:words(list)[n]}];},
  hurt:id=>wounds.is(id),
  // In the middle of it: nothing is said to him now. While they keep their places between two waves (phase 'rest') anybody of them can be spoken to
  // (user 2026-12-28: after a stage nobody answered for the whole of those sixteen seconds).
  fighting:member=>{const f=member&&rows.get(member.npc.id);return !!f&&phase!=='rest'&&line.includes(f);},
  // Somebody is spoken to (story.js interact). Out of the line he turns to her and answers; he stays there as long as the others would have, then goes home.
  heed(member){
   const f=member&&rows.get(member.npc.id),at=f?line.indexOf(f):-1;if(at<0||phase!=='rest')return;
   line.splice(at,1);release(f,true);f.left=Math.max(f.left,restLeft);
  },
  // A new record in this place: everybody is well.
  fresh(name){bound=name;wounds.bind(name??WOUND_KEY,{fresh:true});for(const f of rows.values())if(!line.includes(f))setHurt(f,false);},
  leave(keepArms=false){
   for(const f of line){f.visual.drive?.(null);f.prey.open=false;}dropPrey(foes());line.length=preys.length=bars.length=friends.length=0;call=null;key=null;phase='';ringing=null;tolling=-1;swung=0;mapId=null;
   for(const f of rows.values()){f.visual.layer?.(null);for(const band of f.bands)band.dispose();f.bands.length=0;f.body=null;}rows.clear();if(keepArms!==true){arms?.dispose();arms=null;armsMap=null;}
  },
  dispose(){if(disposed)return;self.leave();disposed=true;},
  inspect:()=>({call:key,phase,yours:Math.round(yours),ours:Math.round(ours),wounds:wounds.inspect(),line:line.map(f=>({id:f.id,mode:f.mode,hp:f.hp,x:+f.x.toFixed(2),z:+f.z.toFixed(2),foe:f.foe?.id??null,want:f.want,seen:+f.seen.toFixed(2)})),prey:foes().filter(foe=>foe.raider).map(foe=>[foe.id,foe.prey?.id??'player',Math.round(foe.brain?.hp??0)])}),
 };
 // Where the light meets him: at his breast, lower while he sits on his cot or lies in the field.
 const breast=f=>f.breast??={point(out){const p=line.includes(f)?f:f.visual.position;if(!p)return false;out.x=p.x;out.z=p.z;out.y=ground(p.x,p.z)+(f.mode==='down'&&line.includes(f)?.35:f.what.pose==='hurtSit'?.95:1.2);return true;}};
 function shine(f){const p=f.visual.position,fx=api.world?.v03?.bossSkillVfx;if(p)(fx?.mended??fx?.blessing)?.call(fx,{x:p.x,y:ground(p.x,p.z),z:p.z});}
 // A told chapter's days are its quests (militia-wounds.js); null: the clock.
 function days(){if(!content?.PARTY)return null;const log=story.log,quest=log?.quest?.();return quest?content.QUESTS.indexOf(quest):content.QUESTS.length;}
 return self;
}
