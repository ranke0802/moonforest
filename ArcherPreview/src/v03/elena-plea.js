// What Rika found in the cave is said to Elena in the fight (user 2026-12-26). While she gathers one of her great spells a button
// comes up (F, on a phone the talk button in the sword's place); it calls out what one of the relics tells (cave-dungeon.js), the spell
// comes undone and she stands still for a while, open to the sword. Each relic once in a fight; a new attempt has them all again
// (reset). Whoever found nothing, or says nothing, has the fight as it was.
//
// She stands as she does whenever her cast is broken: `stagger` on her brain holds her, bends her (elena-motion.js, the witch's own
// recoil) and gives her the face of pain (fallen-boss.js). Nothing of hers is held here once hush() has been called: a cut calls it.
import {playElenaSfx} from './elena-sfx.js';

// seconds: how long she stands. great: the damage from which a spell is one worth breaking (the death ray, the turned healing; the
// swords, the wail). from, left: seconds into the gathering and before its release between which it can be done. reply: her answer.
export const PLEA=Object.freeze({seconds:2.5,great:60,from:.12,left:.1,reply:1.5,rika:1.45,elena:2.3,height:1.62,
 relics:Object.freeze([['prayer-book','caveDungeon.clue1Title'],['chalice','caveDungeon.clue2Title'],['alchemy-journal','caveDungeon.clue3Title']]
  .map(([id,title])=>Object.freeze({id,title,line:'elena-plea-'+id})))});

// Is she gathering a great spell that can still be broken?
export function gathering(foe){
 const brain=foe?.brain;
 if(!brain||!(brain.hp>0)||foe.engaged!==true||foe.storyHold||brain.stagger>0||brain.mode!=='attack'||brain.impacted||brain.raysFired>0||!((brain.spell?.damage??0)>=PLEA.great))return false;
 const at=brain.castWarningElapsed;return at>=PLEA.from&&brain.castWarningDuration-at>=PLEA.left;
}

export function createElenaPlea({api,relic=()=>false,line,say,over,t=key=>key,touch=false,lang=()=>null}){
 const P=PLEA,used=new Set();
 // One prompt per relic and language, made when it is first asked for (play-hud.js compares by content).
 const prompts=new Map();let target=null,prompt=null,next=null,answer=null,left=0,speaking=0;
 // Over the hero's own head (story.js sayOver reads visual.position and visual.height).
 const rika={visual:{get position(){return api.getPlayer?.()?.position??null;},height:P.height}};
 function unused(){for(let i=0;i<P.relics.length;i++){const row=P.relics[i];if(!used.has(row.id)&&relic(row.id)===true)return row;}return null;}
 function promptFor(row){
  const key=row.id+'|'+lang();let made=prompts.get(key);
  if(!made){const name=t(row.title),action=t('caveDungeon.plea');made={key:touch?null:'F',name,action,mark:null,label:name+' · '+action,act:'talk'};prompts.set(key,made);}
  return made;
 }
 function able(){
  const battle=api.battle,combat=battle?.combat;
  return !(battle?.playerHp<=0)&&!combat?.grabOwner&&api.getController?.()?.captured!==true;
 }
 function clear(){target=null;prompt=null;next=null;}
 return {
  get prompt(){return prompt;},
  // Every frame of the fight outside its cuts.
  update(dt,foe){
   if(speaking>0)speaking-=dt;
   if(answer&&(left-=dt)<=0){
    const row=answer,who=target;answer=null;target=null;
    if(who?.brain?.hp>0&&who.active!==false){say(over(who),line(row.line,1),P.elena);who.life?.speak?.(P.elena*.7);speaking=P.elena;}
   }
   if(answer)return;
   next=foe&&gathering(foe)&&able()?unused():null;
   prompt=next?promptFor(next):null;target=next?foe:null;
  },
  // The button: what this relic has to say. false: there was nothing to break.
  call(){
   const foe=target,row=next;if(!prompt||!row||!gathering(foe)||!able())return false;
   used.add(row.id);prompt=null;next=null;
   const brain=foe.brain;brain.cancelCast?.();brain.stagger=Math.max(brain.stagger??0,P.seconds);foe.spell?.reset?.();
   say(rika,line(row.line,0),P.rika);speaking=P.rika;answer=row;left=P.reply;
   playElenaSfx(api.playSound,'postureBreak',{position:foe.actor?.position,volumeScale:.7});
   return true;
  },
  // A cut takes over, or the fight is left: no button, no answer still to come, and no words left over their heads.
  hush(){if(speaking>0)say(null,'',0);speaking=0;answer=null;left=0;clear();},
  // A new attempt.
  reset(){this.hush();used.clear();},
  inspect:()=>({used:[...used],prompt:prompt?.name??null,answering:!!answer}),
 };
}
