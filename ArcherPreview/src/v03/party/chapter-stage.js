// What a told chapter asks of the stage beyond quests and talk (0.4, chapter 2): who is in the party at this point of
// the story, the hour and the weather, and raids at the palisade as part of a quest step.
// Data comes with the chapter (data/chapter2.js): PARTY rows {at:'quest/step', members, dark, hour, weather}: the last
// row reached holds. A defeat step may carry `raid`: {queue:[kind], hp, damage, from, maxAlive}; the foes come through
// the village's own raid factory (defense-waves.js) and what already fell stays fallen after a retry.
import {ENEMY_ARENA_RADIUS} from '../../world-limits.js';

export function placeIndex(quests,at){
 const [quest,step]=at.split('/'),q=quests.findIndex(row=>row.id===quest);if(q<0)return -1;
 const s=step?quests[q].steps.findIndex(row=>row.id===step):0;return s<0?-1:q*1000+s;
}
export function rowAt(rows,quests,quest,step){
 const q=quests.indexOf(quest);if(q<0||!rows)return null;
 const now=q*1000+Math.max(0,quest.steps.indexOf(step));let found=null,best=-1;
 for(const row of rows){const at=placeIndex(quests,row.at);if(at>=0&&at<=now&&at>=best){found=row;best=at;}}
 return found;
}
export function raidPlan(step,done){
 const r=step.raid;return {stage:1,queue:r.queue.slice(Math.min(done,r.queue.length)),hp:r.hp??1,damage:r.damage??1,elite:{hp:.6,damage:.75,...r.elite},eliteKind:'hobgoblin-boss',at:step.at,from:r.from,maxAlive:r.maxAlive??4};
}

export function createChapterStage({api,story,party,content,sound=()=>{}}){
 let quest=null,step=null,row=null,raid=null,down=false,mapId=null,rest=0,held=0,lost=0,carried=null;
 const place={quest:null,step:null};
 function syncRow(){
  const next=content.PARTY?rowAt(content.PARTY,content.QUESTS,quest,step):null;
  // Past the last step the chapter has a row of its own ('#end'): the spring stays open to walk about in.
  const now=next??(content.PARTY&&story.started&&!quest?content.PARTY.find(item=>item.at==='#end')??content.PARTY.at(-1):null);
  if(now===row&&now)return;row=now;
  party.set(now?.members?.length?{members:now.members,active:now.active,dark:now.dark,place:now.place}:null);paintSky();
 }
 // The hour of a scene: the game's own day and weather (remaster-theme.js), held where the story wants them.
 function paintSky(instant=true){
  const sky=api.world?.v03Remaster;if(!sky?.setHour||row?.hour==null)return;
  sky.setHour(row.hour);sky.setAutoWeather?.(row.weather??"clear",4,{instant});held=0;
 }
 function stopRaid(){raid?.stop?.();raid=null;}
 function startRaid(){
  const visit=api.world?.chapterResidents?.raid?.();if(!visit)return false;
  const plan=raidPlan(step,story.log.snapshot().count);if(!plan.queue.length)return false;
  if(!visit.begin(plan))return false;visit.go();raid=visit;sound('boss_warning',{volume:.45,rate:.95});return true;
 }
 return {
  get row(){return row;},get raiding(){return !!raid;},
  sync(){const log=story.log;quest=log?.quest?.()??null;step=log?.step?.()??null;syncRow();},
  update(dt,state){
   if(!story.started||!content.PARTY){if(row||party.on){row=null;party.set(null);}if(raid)stopRaid();return;}
   const log=story.log,q=log.quest(),s=log.step();
   if(q!==place.quest||s!==place.step){place.quest=quest=q;place.step=step=s;if(raid&&!s?.raid){raid.end?.();raid=null;}rest=s?.raid?.after??1.2;syncRow();}
   if(state.mapId!==mapId){mapId=state.mapId;raid=null;paintSky();}
   // The clock runs on by itself (a game hour a minute): the story's hour is put back now and then.
   if(row?.hour!=null&&(held+=dt)>20)paintSky();
   // A step may carry her to where it happens (she does not walk there herself).
   if(s?.carry&&s.map!==state.mapId&&state.ready&&!story.dialogueOpen&&carried!==s&&(rest-=dt)<=0){carried=s;void Promise.resolve(api.travel?.(s.carry)).catch(error=>{carried=null;console.warn('[MoonForest 0.4] chapter travel',error);});}
   if(!s?.raid||s.map!==state.mapId||!state.ready){return;}
   const b=api.battle,alive=b?.playerAlive!==false&&(b?.playerHp??1)>0;
   if(!alive){down=true;return;}
   if(down){down=false;stopRaid();rest=1.6;return;}
   if(raid?.disposed)raid=null;
   // Its foes were taken off the field by something else (a reset of the battle): it starts again rather than waiting for ever.
   if(raid&&raid.alive>0&&!raid.pending&&!(b?.encounters??[]).some(foe=>foe.active)){if((lost+=dt)>3){lost=0;stopRaid();rest=.8;}return;}lost=0;
   if(raid||story.dialogueOpen||story.sceneActive)return;
   const p=api.getPlayer?.()?.position;if(!p||(p.x-s.at.x)**2+(p.z-s.at.z)**2>(s.at.radius??10)**2)return;
   if((rest-=dt)<=0){rest=2;startRaid();}
  },
  // Up to where a raid's foes may come from (tests, and a guard for data).
  limit:ENEMY_ARENA_RADIUS,
  leave(){stopRaid();},
  dispose(){stopRaid();row=null;},
  inspect:()=>({row:row?.at??null,raid:raid?{left:raid.left,alive:raid.alive}:null}),
 };
}
