// The children on Baltan's training ground (data/trainees.js): their wooden swords and their practice, laid over the villagers' own
// bodies (cast-models.js layer) with the recorded cuts of the swordsman (militia/militia-body.js: the same drill, carried over to
// their skeleton). The story owns the children themselves, makes them when the player comes near and lets them go (story.js near);
// here are only the two swords of one map visit. No allocation per frame once they practise.
import {Quaternion} from '@babylonjs/core/Maths/math.vector.js';
import {MILITIA_GRIPS} from './data/militia-grips.js';
import {DRILL,SHELTER_DOOR,WASTER} from './data/trainees.js';
import {buildShape,shapeParts} from './militia/militia-arms.js';
import {createMilitiaBody,loadDrill} from './militia/militia-body.js';
import {inSight} from './party/party-ground.js';
import {dressProp} from './prop-models.js';

const {rod,box,at}=shapeParts,WOOD='#a98254',DARK='#6f5136',WRAP='#6e3f35';
// Metres from him: his arm and the wooden sword.
const REACH=1.3;
const waster=()=>[[box(.034,.60,.013),WOOD,at(0,.37,0)],[rod(.05,.010,.004,6),WOOD,at(0,.69,0)],[box(.17,.022,.024),DARK,at(0,.065,0)],[rod(.17,.0135,.0125),WRAP,at(0,-.03,0)],[rod(.03,.020,.018),DARK,at(0,-.125,0)]];

export function createTrainees({api,story,drill:getDrill=loadDrill,makeBody=createMilitiaBody,dress=dressProp,shape=buildShape,random=Math.random}){
 const rows=new Map();let drill=null,job=null,disposed=false,mapId=null;
 const raiding=()=>api.world?.mapId==='village'&&api.world.chapterResidents?.gate?.raid===true;
 const between=([a,b])=>a+random()*(b-a);
 function rowOf(member){
  const id=member.npc.id;let f=rows.get(id);if(f&&f.member===member)return f;if(f)forget(f);
  f={id,spec:DRILL[id],member,visual:member.visual,body:null,sword:null,seated:false,mode:'wait',left:between(DRILL[id].wait),row:Math.round(between(DRILL[id].row)),at:0,cut:null,next:0,run:false,seen:0,
   what:{pose:null,stroke:null,at:0,arms:true,speed:0,yaw:0,reach:null},layer:null};
  f.layer=(root,asset,dt)=>draw(f,root,asset,dt);rows.set(id,f);
  f.visual.layer?.(f.layer);return f;
 }
 // His sword is made with his body, when he is first seen in it.
 function arm(f){
  if(f.sword)return;const made=shape(api.world.scene,'v04-waster-'+f.id,waster());f.sword=made;made.mesh.rotationQuaternion=new Quaternion();made.mesh.setEnabled(false);
  Promise.resolve(dress(api.world.scene,made,{outline:'sword',pixels:.4},{})).catch(error=>{if(!disposed)console.warn('[MoonForest 0.4] practice sword',error);});
 }
 function forget(f){rows.delete(f.id);if(f.sword){f.sword.mesh.parent=null;f.sword.dispose();}f.sword=null;f.body=null;f.visual.layer?.(null);}
 function draw(f,root,asset,dt){
  if(!drill||disposed)return false;
  if(!f.body||f.body.root!==root){
   try{f.body=makeBody({drill,root,asset,height:f.visual.height??1.31,grip:MILITIA_GRIPS[f.id]??null});arm(f);}catch(error){f.visual.layer?.(null);console.warn('[MoonForest 0.4] trainee body',f.id,error);return false;}
   const seat=f.body.seats.hand(WASTER),mesh=f.sword.mesh;mesh.parent=seat.node;mesh.position.copyFrom(seat.place);mesh.rotationQuaternion.copyFrom(seat.turn);mesh.scaling.setAll(seat.size);mesh.setEnabled(true);
  }
  if(f.seen>.35)f.body.forget();f.seen=0;return f.body.draw(f.what,dt);
 }
 // Somebody stands where the wooden sword would go: he waits in his guard until there is room.
 function inReach(f){
  const p=api.getPlayer?.()?.position,at=f.visual.position;if(!p||!at)return false;const dx=p.x-at.x,dz=p.z-at.z,d=Math.hypot(dx,dz),yaw=f.what.yaw;
  return d<REACH&&dx*Math.sin(yaw)+dz*Math.cos(yaw)>-.15*d;
 }
 function step(f,dt,quiet){
  const w=f.what;
  if(!f.run&&!quiet&&f.mode!=='rest'&&inReach(f)){w.arms=true;w.stroke=null;f.cut=null;f.mode='wait';f.left=Math.max(f.left,.5);return;}
  if(f.run||quiet){w.arms=false;w.stroke=null;f.cut=null;if(!f.run)f.left=Math.max(f.left,.6);f.mode='wait';return;}
  if(f.mode==='cut'){f.at+=dt*f.spec.rate;w.at=f.at;if(f.at>=f.cut.seconds){f.cut=null;w.stroke=null;f.row--;f.mode=f.row<=0?'rest':'wait';f.left=between(f.row<=0?f.spec.rest:f.spec.wait);}return;}
  w.arms=f.mode!=='rest';f.left-=dt;if(f.left>0)return;
  if(f.mode==='rest'){f.mode='wait';f.left=.7;f.row=Math.round(between(f.spec.row));return;}
  const id=f.spec.cuts[f.next++%f.spec.cuts.length],cut=drill?.strokes?.clips?.[id];if(!cut){f.left=1;return;}
  f.cut=cut;f.at=0;f.mode='cut';w.stroke=cut;w.at=0;
 }
 const self={
  get rows(){return rows;},
  // s: {ready, mapId}.
  update(dt,s){
   if(disposed||!s?.ready)return;
   if(s.mapId!==mapId){self.leave();mapId=s.mapId;}
   if(mapId!=='village')return;
   const cast=story.people;if(!cast)return;let there=false;const raid=raiding();
   for(let i=0;i<cast.length;i++){
    const member=cast[i];if(!DRILL[member.npc.id])continue;there=true;const f=rowOf(member);f.seen+=dt;
    if(raid&&!f.run){f.run=true;f.visual.walkTo?.(SHELTER_DOOR.x,SHELTER_DOOR.z,{yaw:0,speed:3.1,heightAt:(x,z)=>api.world.terrain?.heightAt?.(x,z)??0});}
    f.what.yaw=f.visual.yaw??member.npc.yaw??0;
    // While others talk beside them they go on (user 2026-12-28: the boy behind Rika stopped in the middle of his practice as she spoke with Valtan); only
    // who is spoken to himself lets his sword sink. Nobody practises on the way out of the rain or under the eave (rain-shelter.js).
    step(f,dt,story.sceneActive||story.talksWith?.(member)===true||f.visual.driven===true||f.visual.walking===true||member.shelter?.out===true);
   }
   for(const f of rows.values())if(!cast.includes(f.member))forget(f);
   if(there&&!drill)job??=Promise.resolve(getDrill()).then(value=>{drill=value;}).catch(error=>{job=null;console.warn('[MoonForest 0.4] trainees drill',error);});
  },
  // Asked by the story (story.js near): behind the door while the bell rings. Nobody comes out then, and whoever is out is let go
  // at the door, or where nobody sees him.
  away(id,member){
   if(!DRILL[id]||!raiding())return false;if(!member)return true;const f=rows.get(id);
   return !f||Math.hypot(member.x-SHELTER_DOOR.x,member.z-SHELTER_DOOR.z)<.75||!inSight(api,member.x,member.z);
  },
  leave(){for(const f of [...rows.values()])forget(f);mapId=null;},
  inspect:()=>[...rows.values()].map(f=>({id:f.id,mode:f.mode,run:f.run,cut:f.cut?.id??null})),
  dispose(){if(disposed)return;self.leave();disposed=true;},
 };
 return self;
}
