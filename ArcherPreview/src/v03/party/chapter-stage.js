// What a told chapter asks of the stage beyond quests and talk (0.4, chapter 2): who is in the party at this point of
// the story, the hour and the weather, and raids at the palisade as part of a quest step.
// Data comes with the chapter (data/chapter2.js): PARTY rows {at:'quest/step', members, dark, hour, weather, swap, ghost,
// ghostAt, call, from, eased}: the last row reached holds (eased: the scene before it has brought its hour and weather itself, or nobody sees who joins: nothing goes dark). Steps of its own (quests.js PARTY_STEPS): tend (her light, near `at`),
// swap (hands changed), use, numb (his last fight), duel (party-rival.js). One with `beat` waits for its key inside a told scene's picture
// (stage-director.js). `chat` is said over the play (party-chat.js), `chatNext` after it once they go on (nextWhen: as chatWhen; nextOn: on that map). A defeat or numb step may carry `raid`: {queue:[kind], hp, damage, from, maxAlive}; the foes come through
// the village's own raid factory (defense-waves.js) and what already fell stays fallen after a retry.
import {ENEMY_ARENA_RADIUS} from '../../world-limits.js';
import {openSpot} from './party-ground.js';
import {createPartyGuide} from './party-guide.js';
import {createSummerWatch} from './summer-watch.js';
import {createPartyGather} from './party-gather.js';
import {GONE,STILL} from '../../foe-seen.js';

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
// Who joins later in the act this row belongs to: built ahead, behind the arrival cover, instead of in the middle of a raid.
export function joining(rows,row){
 const act=row.at.split('/')[0]+'/',out=[];
 for(let i=rows.indexOf(row)+1;i<rows.length&&rows[i].at.startsWith(act)&&!!rows[i].dark===!!row.dark;i++)for(const id of rows[i].members??[])if(!row.members.includes(id)&&!out.includes(id))out.push(id);
 return out;
}
// The row that begins once the walk to `map` is over, or null: the trip's cover is still up when it is asked for.
export function rowOnArrival(rows,quests,quest,step,map){
 if(!rows||!quest||step?.type!=='reach'||step.map!==map||step.at)return null;
 const i=quest.steps.indexOf(step)+1,next=i<quest.steps.length?quest:quests[quests.indexOf(quest)+1];
 return next?rowAt(rows,quests,next,next.steps[next===quest?i:0]):null;
}
// The kinds of foes of the next raid on this map, if it comes before the story goes to another one: made ready behind the arrival picture (boot.js arrival).
export function foesToCome(quests,quest,step,map){
 let q=quests?.indexOf(quest)??-1;if(q<0)return [];
 for(let i=Math.max(0,quest.steps.indexOf(step));q<quests.length;q++,i=0)for(;i<quests[q].steps.length;i++){const s=quests[q].steps[i];if(s.map&&s.map!==map)return [];if(s.raid)return [...new Set(s.raid.queue)];}
 return [];
}
export function raidPlan(step,done){
 const r=step.raid;return {stage:1,queue:r.queue.slice(Math.min(done,r.queue.length)),hp:r.hp??1,damage:r.damage??1,elite:{hp:.6,damage:.75,...r.elite},eliteKind:'hobgoblin-boss',at:step.at,from:r.from,maxAlive:r.maxAlive??4,...(r.front!==undefined?{front:r.front}:{}),...(r.wild?{wild:true}:{}),...(r.fury?{fury:true}:{})};
}

export function createChapterStage({api,story,party,content,director=null,chat=null,sound=()=>{},bed=null,makeRival=null,makeTurn=null,makeHorde=null,makeTorches=null}){
 let opens=null,quest=null,step=null,row=null,raid=null,down=false,mapId=null,rest=0,held=0,lost=0,absent=0,carried=null,beating=null,said=null,saidNext=null,numb=null,moving=0,lastX=0,lastZ=0,answered=0,left=0,taught=0,quietFor=0,sent=null,treated=null,swing=null,leaving=null,disposed=false;
 const guide=createPartyGuide({api,story,chat,lines:id=>content.DIALOGUES[id]??null,other:()=>party.ally??null});
 const gather=createPartyGather({api,party,sound});
 const place={quest:null,step:null},later=ms=>new Promise(resolve=>setTimeout(resolve,ms)),lines=id=>content.DIALOGUES[id]??null;
 const heroAt=()=>api.getPlayer?.()?.position??null,within=at=>{const p=heroAt();return !!p&&(!at||(p.x-at.x)**2+(p.z-at.z)**2<=(at.radius??4)**2);};
 // The nights at the palisade that are no step of the quest (summer-watch.js): while it is one, its row stands instead of the step's.
 const summer=createSummerWatch({api,story,party,content,director,sound,plan:raidPlan,put:at=>put(at),repaint:()=>syncRow(),makeTorches,wait:later});
 // The hour or the company of the next step is another one.
 const jumps=(a,b)=>!!a&&!!b&&a!==b&&!b.eased&&(Math.abs((a.hour??0)-(b.hour??0))>=.4||!b.gentle&&(a.weather??'clear')!==(b.weather??'clear')||a.members.length!==b.members.length||a.members.some(id=>!b.members.includes(id)));
 // ---- carried to another map (a step with `carry`) ----
 // User 2026-12-25: "마부와 대화 끝나고 다음으로 전개되는게 매끄럽지 않음". After the last word the camera had jumped back to the play, the buttons
 // had come back and she stood there for more than a second before the loading picture came; and at the gate it was light at once. Now it is
 // dark from the last word on (part), nobody gets the buttons back, what is seen of the leaving (`away`: a picture of a few seconds) comes up
 // out of the dark and goes back into it, the trip begins in it, and the light comes with her standing where the story has her. A scene that is
 // told at once over there keeps the dark until its own picture is up. The same for a record opened at such a step.
 // leaving: {to: the step, passed: no picture of it, set: the last step's scene has let go, go: the trip may begin, tries, still: seconds there}.
 const TRIP=Object.freeze({settle:.45,wait:9,scene:30,tries:3});
 function carriedOn(q,s){
  if(!content.PARTY||!q||!director?.open)return null;const i=q.steps.indexOf(s),to=q.steps[i+1]??content.QUESTS[content.QUESTS.indexOf(q)+1]?.steps[0];
  return to?.carry&&to.map!==api.world?.mapId?to:null;
 }
 // What is said where a fight has just ended, before they go home (chatWhen 'before': only on the other map). A trip the story makes waits for it.
 const parting=(s,map)=>!!s&&s.chatWhen==='before'&&!!chat&&!!lines(s.chat)&&!!map&&s.map!==map&&(said!==s||chat.active&&chat.id===s.chat);
 const still=()=>{if(api.input&&api.input.suspended!==true)api.input.setSuspended?.(true);};
 async function setOut(to,passed){leaving={to,passed,off:false,go:false,tries:0,still:0};still();await director.open({black:1});return null;}
 async function setOff(){
  const mine=leaving,away=mine.passed?null:mine.to.away;mine.off=true;
  if(away&&director.can?.(away.set)){
   const up=await director.open({set:away.set,cam:away.cam});if(leaving!==mine||disposed)return;
   if(up){if(away.sound)sound(away.sound,{});await later(away.seconds*1000);if(leaving!==mine||disposed)return;}
  }
  await director.open({black:1});if(leaving===mine){rest=0;mine.go=true;}
 }
 // The light, and her own feet again. told: a scene has the picture and the buttons already.
 function arrive(told=false){leaving=null;if(told)return;director?.light?.(true);api.input?.setSuspended?.(story.dialogueOpen===true);}
 function stepTrip(dt,s,state){
  if(state.mapId!==leaving.to.map){
   if(s!==leaving.to){if((leaving.still+=dt)>2)arrive();return;}
   leaving.still=0;still();if(!leaving.off)void setOff();return;
  }
  // There, however she came: a picture of the leaving that was still up or on its way does not go on over here.
  if(director.active&&leaving.to.away?.set===director.set){arrive();return;}
  if(director.active||story.dialogueOpen){arrive(true);return;}still();if(!state.ready)return;leaving.still+=dt;
  if(s?.type==='scene'&&!s.at){if(leaving.still>TRIP.scene)arrive();return;}
  if(leaving.still>TRIP.settle&&(party.ready||!party.on||leaving.still>TRIP.wait))arrive();
 }
 const endRow=()=>content.PARTY.find(item=>item.at==='#end')??content.PARTY.at(-1);
 // The step is about to be over (a talk, a told scene): where the story then jumps, the picture goes dark first, so
 // nobody sees the light change or somebody gone. Returns null, or a promise of what lets the light back in.
 function part(event,{passed=false}={}){
  const log=story.log,q=log?.quest?.(),s=log?.step?.(),to=event&&event.type===s?.type&&(s.type==='scene'||s.type==='talk'&&log.snapshot().done.length+1>=(s.need??s.targets.length))?carriedOn(q,s):null;if(to)return setOut(to,passed);
  if(!content.PARTY||!row||!director?.curtain||director.night||!s)return null;
  if(s.type==='talk'&&log.snapshot().done.length+1<(s.need??s.targets.length)||event&&event.type!==s.type)return null;
  const i=q.steps.indexOf(s),then=content.QUESTS[content.QUESTS.indexOf(q)+1],next=q.steps[i+1]?rowAt(content.PARTY,content.QUESTS,q,q.steps[i+1]):then?rowAt(content.PARTY,content.QUESTS,then,then.steps[0]):endRow();
  // The prologue brings the morning itself; passed over in its night, or told without its pictures, it goes dark for it.
  const now=s.first?api.world?.v03Remaster?.hour:null,night=Number.isFinite(now)&&Number.isFinite(next?.hour)&&Math.abs(now-next.hour)>=.4;
  return night||jumps(row,next)?director.curtain():null;
 }
 function syncRow(){
  const next=summer.row??(content.PARTY?rowAt(content.PARTY,content.QUESTS,quest,step):null);
  // Past the last step the chapter has a row of its own ('#end'): the spring stays open to walk about in.
  const now=next??(content.PARTY&&story.started&&!quest?endRow():null);
  // The same row, unless the party was put away meanwhile (back to the title on this page, then on with the record).
  if(now===row&&now&&!!party.on===!!now.members?.length)return;
  // Hours have gone by: last night's blessing does not shine on them at breakfast, and whoever sat up beside a bed all night
  // does not begin the next day in the saddle (both seen in play, 2026-12-24).
  if(row&&now&&Math.abs((row.hour??0)-(now.hour??0))>=1)party.unbless?.();
  if(row&&now&&(now.hour??0)<(row.hour??0)&&api.world?.riding?.active)api.world.riding.leave?.();comes=!!row&&row!==now&&!!now?.gentle;soak=0;row=now;
  // once: he waits there for that one scene. A record opened later in the quest has him beside her: on the plains, on the way to the
  // forest, he was nowhere after a reload (seen in play, 2026-12-29).
  const waits=now?.place&&!(now.place.once&&now.at!==quest?.id+'/'+step?.id)?now.place:null;
  party.set(now?.members?.length?{members:now.members,active:now.active,dark:now.dark,place:waits,swap:now.swap,ghost:now.ghost,ghostAt:now.ghostAt,call:now.call,soon:joining(content.PARTY,now)}:null);
  // Only on the map the step is told on: a record opened somewhere else begins where it was left.
  if(now?.from&&now.at===(quest?.id+'/'+step?.id)){if(!step?.map||!api.world?.mapId||api.world.mapId===step.map)put(now.from);else if(step.carry)landing=now;}
  score(now?.music??null);
  paintSky();
  const look=api.world?.look;
  if(look?.look&&(now?.at==='#end'||look.look.ctx?.season!==(story.scenarioSeason?.()??look.look.ctx?.season))){
   look.syncOptions?.();
  }
 }
 // Where the story carries them to: set down there behind the trip's cover (landing: the row that says where).
 let landing=null;
 function land(map){const at=landing;landing=null;if(at&&at===row&&step?.map===map&&at.at===quest?.id+'/'+step.id)put(at.from);else if(at&&at===row)landing=at;}
 function turnRow(s){
  const next=quest&&step?rowAt(content.PARTY,content.QUESTS,quest,step):null;if(!director?.through||director.covered||s?.type!=='scene'||!jumps(row,next)){syncRow();return;}
  void later(Math.max(0,(s.wait??.6)*1000-380)).then(()=>{if(disposed)return;if(director.covered)syncRow();else return director.through(syncRow);});
 }
 // A row's own music: a track, 'none' for silence, or the place's again.
 let playing=null;
 function score(name){if(name===playing)return;const was=playing;playing=name;if(was==='none'||name==='none')api.setQuiet?.(name==='none',name==='none'?1.6:2);if(name!=='none')api.setScore?.(name,2.2);}
 function put(at){const actor=api.getPlayer?.();if(!actor)return;const free=openSpot(api,at);actor.position.x=free.x;actor.position.z=free.z;api.world?.terrain?.place?.(actor.position);if(at.yaw!==undefined){if(actor.rotation)actor.rotation.y=at.yaw+(api.forwardYaw?.()??0);const camera=api.world?.camera;if(camera)camera.alpha=Math.atan2(-Math.cos(at.yaw),-Math.sin(at.yaw));}}
 // The hour of a scene: the game's own day and weather (remaster-theme.js), held where the story wants them.
 // A row whose weather comes on by itself, seen from the play (gentle:{seconds,wait}: how long it takes, and how long the scene waits for it),
 // and a sky that gathers before it (a step's `sky`:{after: so many of its targets done, weather, cloud, seconds, chat: what is said to it}).
 let comes=false,soak=0,dim=false;
 const gathered=s=>!!s?.sky&&(story.log?.snapshot?.().done.length??0)>=s.sky.after;
 let cueHour=null,cueWeather=null;
 // slow: seconds a weather takes that a line of a scene brings (cueSky); sun: where the first light then falls ({x,z}).
 function paintSky(instant=true,slow=0,sun=null){
  const sky=api.world?.v03Remaster;if(!sky?.setHour)return;const told=row?.hour!=null&&row.at!=='#end';sky.holdHour?.(told);sky.holdWeather?.(told);if(row?.hour==null)return;
  sky.setHour(cueHour??row.hour);const now=dim&&!comes?step?.sky:null;held=0;
  sky.setAutoWeather?.(now?.weather??cueWeather??row.weather??"clear",4,now?{instant,seconds:now.seconds,cloud:now.cloud}:slow?{instant:false,seconds:slow,sun}:comes?{instant:false,seconds:row.gentle.seconds}:{instant});
 }
 // A line's own hour (stage-director.js): kept until the step is over.
 function cueSky(cue){if(cue.hour!=null)cueHour=cue.hour;if(cue.weather)cueWeather=cue.weather;paintSky(true,cue.weather&&cue.slow||0,cue.weather&&cue.slow?content.SUNBREAK?.[quest?.id+'/'+step?.id]??null:null);}
 // Whoever lives there is put away as it comes (foe-seen.js: unseen, so nobody's target either), but for those the story itself sends (sent).
 // They were sunk under the ground as well, and lifted back onto it by the battle in the same frame: alive, unseen, and in reach of every light
 // (user 2026-12-29). fighting: a raid is on; nobody who is in it already goes up in the air before their eyes.
 function emptied(calm,fighting=false){
  const foes=api.battle?.encounters;if(!foes)return;
  for(let i=0;i<foes.length;i++){
   const foe=foes[i],at=foe.active&&!foe.storyHold&&!foe.raider&&!foe.sent&&foe.brain?.hp>0?foe.actor?.position:null;if(!at||fighting&&foe.engaged===true||Math.hypot(at.x-calm.x,at.z-calm.z)>=calm.radius)continue;
   foe.storyHold=GONE;foe.actor.setEnabled?.(false);
  }
 }
 function stopRaid(){raid?.stop?.();raid=null;}
 function startRaid(){
  const visit=api.world?.chapterResidents?.raid?.();if(!visit)return false;
  const plan=raidPlan(step,story.log.snapshot().count);if(!plan.queue.length)return false;
  if(!visit.begin(plan))return false;if(!story.log.snapshot().count)party.resetKills?.();visit.go();raid=visit;sound('boss_warning',{volume:.45,rate:.95});
  // What she sees as she gets there (QUESTS arrival), as the story's other fights say it.
  if(step.arrival&&!story.log.snapshot().count)story.flash?.(step.arrival);return true;
 }
 const done=s=>{if(!disposed&&story.log?.step?.()===s)story.chapterEvent?.({type:s.type,id:s.id});};
 // In a told picture no beast wanders and no blow is announced (one stood in the rain behind the two of them, its red
 // glint over the trees): every living one on the map is held where it is, unseen, and goes on when the picture comes down.
 const hushed=new Set(),wake=foe=>{if(foe.storyHold!==STILL)return;foe.storyHold=null;if(foe.active&&!foe.actor?.isDisposed?.())foe.actor?.setEnabled?.(true);};
 function hush(on){
  if(!on){if(hushed.size){hushed.forEach(wake);hushed.clear();}return;}
  const foes=api.battle?.encounters;if(!foes)return;
  for(let i=0;i<foes.length;i++){const foe=foes[i];if(!foe.active||foe.storyHold||!(foe.brain?.hp>0)||!foe.actor)continue;foe.storyHold=STILL;hushed.add(foe);foe.actor.setEnabled?.(false);}
 }

 // ---- a key inside the picture ----
 const ACTS={
  // Her light into a wound: it closes, or it comes and does not hold.
  async heal(b){const at=(b.patient?director.person(b.patient):null)??director.person('j')??director.person('e')??heroAt();const chest=at?.rig?.find?.('mixamorig:Spine2')?.absolutePosition;/* Whoever lies in the ward has a light of his own (sickbed.js). */const own=!!b.patient&&bed?.tend()===true;if(own)sound('v04_heal_prayer',{volume:1});else{if(at)party.glow(at,{vain:b.vain===true,fade:Number(/(\d)$/.exec(b.say??'')?.[1]??1),chest,close:true});if(at&&!b.vain&&Number.isFinite(at.x))closed(at);}director.cue({e:{pose:b.pose??'kneel',look:'arm'},...(b.wakes?{[b.patient]:{pose:b.wakes}}:{})});await later(b.vain?1250:b.wakes?2600:1700);},
  async bell(){await director.pull?.();sound('v03_watch_bell',{volume:.6});await later(2400);},
  async swap(b){if(b.vain)await later(900);else sound('charge_ready',{volume:.3,rate:1.1});},
 };
 async function runBeat(s){
  // Left for the title or another map meanwhile: nothing of it is told, and the step waits as it did.
  const b=s.beat,visit=left,gone=()=>disposed||left!==visit||story.log?.step?.()!==s;beating=s;let ok=false;
  try{
   if(b.cue)await director.open(b.cue);
   if(gone())return;
   ok=await director.beat({codes:b.codes,key:b.key,label:content.WORDS?.[b.word]??''});
   if(!ok||disposed)return;
   await ACTS[b.act]?.(b);
   if(gone()){ok=false;return;}
   if(b.say&&chat&&lines(b.say)){const whole=await new Promise(resolve=>{if(!chat.play(b.say,lines(b.say),{end:resolve}))resolve(true);});ok=whole&&!gone();}
  }finally{beating=null;if(ok)done(s);director.close(.7);}
 }

 // Torches up the road and throats behind them, for the steps that name it (horde-lights.js).
 const NO_HORDE={update(){},dispose(){}};let horde=null;
 function stepHorde(dt,s,state){
  const wanted=s?.horde===true&&s.map===state.mapId;if(!wanted){if(horde){horde.dispose();horde=null;}return;}
  // Where they cannot be made (no canvas to paint their glow on) the night goes on without them.
  if(!horde&&state.ready)try{horde=makeHorde?.()??NO_HORDE;}catch(error){horde=NO_HORDE;console.warn('[MoonForest 0.4] torches on the road unavailable',error);}
  horde?.update(dt);
 }

 // ---- his last fight ----
 // The dart's poison: legs, then arms, then breath. He is not cut down by a number on a bar; he calls, once.
 function stepNumb(dt,s){
  const b=api.battle;numb??={t:0,call:false,over:false};if(numb.over)return;numb.t+=dt;
  const level=Math.min(1,numb.t/16);party.numb=level;director?.numb(level);
  const combat=b?.combat;if(combat&&combat.hp>0){const floor=(b.playerMaxHp??combat.maxHp??100)*.14;if(combat.hp<floor)combat.hp=floor;if(combat.hp<=floor*1.02)combat.invulnerable=Math.max(combat.invulnerable??0,.4);}
  if(chat&&!numb.said&&numb.t>1.6){numb.said=true;chat.play(s.chat,lines(s.chat).slice(0,-1));}
  // The other picture glows from here: Tab. Unpressed, his body calls by itself.
  if(numb.t>26)callOver(s);
 }
 // Tab in his last fight: the first time he says her name, and only then the word. (Pressed early it was over in six seconds, 2026-12-24.)
 function callAgain(s){
  if(!numb||numb.over||numb.t<(numb.named?numb.named+2.4:7))return;
  if(numb.named){void callOver(s);return;}
  numb.named=numb.t;numb.said=true;const row=lines(s.chat)?.slice(-2,-1);if(row?.length){chat?.stop();chat?.play(s.chat+'-name',[{...row[0],seconds:2.4}]);}
 }
 async function callOver(s){
  if(numb?.over||story.log?.step?.()!==s)return;numb??={t:0};numb.over=true;chat?.stop();const visit=left;
  const last=lines(s.chat)?.slice(-1);if(last)chat?.play(s.chat+'-last',[{...last[0],seconds:2.6}]);
  await later(1500);if(disposed||left!==visit)return;director?.black(true);sound('heart',{});await later(1700);if(disposed||left!==visit)return;
  chat?.stop();stopRaid();const b=api.battle;if(b?.combat)b.combat.hp=b.playerMaxHp??b.combat.maxHp;b?.onChange?.(b);party.numb=0;director?.numb(0);numb=null;done(s);
  await later(900);if(left===visit)director?.black(false);
 }

 // ---- the one who comes in with a sword (E33) ----
 let rival=null,rivalReady=true,bout=null;
 function needRival(q){
  const wanted=!!q&&q.steps.some(row=>row.type==='duel')&&makeRival;
  if(!wanted){if(rival){party.rival=null;rival.dispose();rival=null;}return;}
  if(rival||api.world?.mapId!==q.steps.find(row=>row.type==='duel').map)return;
  rival=makeRival();const at=content.RIVAL_AT;rival.place(at.x,at.z,at.yaw);rivalReady=false;const mine=rival;
  const bring=async()=>{for(let i=0;i<3&&rival===mine;i++){if(await mine.load())return;await later(1500);}};
  void Promise.race([bring(),later(25000)]).then(()=>{if(rival===mine)rivalReady=true;});
 }
 let wanting=0;
 // ---- she becomes the witch (elena-turn-play.js) ----
 let turn=null,turned=null,noRival=false;
 const fromBefore=()=>{const at=content.RIVAL_AT;rival?.place(at.x,at.z,at.yaw);};
 function dropTurn(){turn?.clear();turn=null;turned=null;}
 // Behind the dark: a record opened here stands wherever the cave is entered.
 function before(s){const p=api.getPlayer?.()?.position;if(!s.stand||!p||Math.hypot(p.x-s.stand.x,p.z-s.stand.z)<8)return;p.x=s.stand.x;p.z=s.stand.z;api.world?.terrain?.place?.(p);fromBefore();}
 function stepTurn(dt,s){
  rival?.update(dt,false);if(director?.active)return;if(!turn&&!noRival)turn=makeTurn?.()??null;
  // Rika never came: there is nobody to become the witch before.
  if(noRival){done(s);return;}
  if(!turned){
   turned={over:false};const mine=turned,visit=left;director?.black(true);
   void (async()=>{
    await later(320);if(disposed||turned!==mine||left!==visit)return;before(s);
    if(!rival?.ready)await Promise.race([Promise.resolve(rival?.load?.()),later(8000)]);
    const up=await (turn?.begin(rival)??false);if(disposed||turned!==mine||left!==visit)return;
    // It cannot be shown here (the network, a model that did not come): the bout goes on without it.
    if(!up){turned=null;done(s);}director?.black(false);
   })();return;
  }
 }
 function stepDuel(dt,s,state){
  if(director?.active)return;
  // A record opened here: she is the witch already.
  if(s.form&&!bout&&turn?.phase!=='worn'&&makeTurn&&turned!=='none'&&rival?.ready){
   turn??=makeTurn();if(turned==='putting')return;turned='putting';const visit=left,mine=turn;director?.black(true);
   void later(320).then(()=>{if(disposed||left!==visit||turn!==mine)return false;before(s);return mine.put();}).then(ok=>{if(disposed||left!==visit||turn!==mine)return;turned=ok?null:'none';director?.black(false);});return;
  }
  if(!rival?.ready){
   // Her model did not come: asked for again, and after a while the story goes on without the bout rather than stop here.
   if(!rival)needRival(quest);else if(rivalReady){if(wanting%6+dt>=6)void rival.load();if((wanting+=dt)>24||noRival){wanting=0;noRival=true;done(s);}}
   return;
  }
  wanting=0;noRival=false;
  // She comes in at the altar: whoever has been away walks back there first.
  if(!bout&&!within(s.at))return;
  if(!bout){if(s.form)fromBefore();bout={over:false};party.rival=rival;rival.begin(s.bout??null,{rise:n=>{const id=s.says?.[n-1],row=id&&lines(id);if(row&&chat)chat.play(id,row);}});api.holdCombatMusic?.(true);if(s.chat&&chat)chat.play(s.chat,lines(s.chat));return;}
  if(bout.over)return;
  // What the turn after this bout is made of comes while it is fought, not behind the dark.
  if(!s.form&&makeTurn&&!turn&&(bout.t=(bout.t??0)+dt)>2){turn=makeTurn();void turn.warm();}
  const end=rival.update(dt,state.ready&&!story.dialogueOpen);if(!end)return;
  // Left meanwhile (the title): the picture is not darkened behind it, and the bout is fought again.
  bout.over=true;const visit=left;void (async()=>{sound('heart',{});await later(700);if(disposed||left!==visit)return;director?.black(true);await later(900);if(disposed||left!==visit)return;rival?.end();party.rival=null;api.holdCombatMusic?.(false);bout=null;if(s.form)dropTurn();done(s);await later(500);if(left===visit)director?.black(false);})();
 }

 // ---- her light for a horse ----
 // Whom she would heal here (party.js whom), or null: the step's own patient, once she is near enough. For people on their cots it is theirs who
 // keep them (militia.js tended).
 function tended(list){const s=story.log?.step?.();treated=null;if(!story.started||s?.type!=='tend'||s.beat||!s.at||s.sick||!within(s.at))return null;const one=story.carriage?.patient;if(!one)return null;treated=s;list.push(one);return 'only';}
 // seconds: until all that is seen of it is over, and the story goes on.
 const HORSE=Object.freeze({size:1.2,seconds:2.4,circle:1.9,radius:.2,height:1.15}),PEOPLE=1.5,under={x:0,y:0,z:0};
 function mendHorse(){
  const one=story.carriage?.patient,fx=api.world?.v03?.bossSkillVfx;if(!one?.middle(under))return;fx?.blessing?.(under,{kind:'heal',dur:HORSE.circle,size:HORSE.size,column:false});
  if(one.point(under)){under.y=api.world?.terrain?.heightAt?.(under.x,under.z)??0;fx?.mended?.(under,HORSE);}one.mend();
 }
 // The two of them in the picture: the camera goes round her a little, unless they are both in it, and lets go as soon as the player turns it.
 // On a phone he is rather to the left of her: on the right he stood under the buttons (thumb: radians that is worth).
 const SWING=Object.freeze({aside:2.5,least:1.15,most:2.45,seconds:1.1,thumb:1.2}),wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
 function turnTo(at){
  const p=heroAt(),camera=api.world?.camera;swing=null;if(!p||!Number.isFinite(camera?.alpha))return;const off=wrap(camera.alpha-Math.atan2(at.z-p.z,at.x-p.x));if(Math.abs(off)>=SWING.least&&Math.abs(off)<=SWING.most)return;
  const left=wrap(-SWING.aside-off),right=wrap(SWING.aside-off);
  swing={from:camera.alpha,by:Math.abs(left)<=Math.abs(right)+(api.world.touchDevice?SWING.thumb:0)?left:right,last:camera.alpha,t:0};
 }
 function stepSwing(dt){
  const camera=api.world?.camera;if(!camera||story.dialogueOpen||director?.active||Math.abs(camera.alpha-swing.last)>.004){swing=null;return;}
  const k=Math.min(1,(swing.t+=dt)/SWING.seconds);camera.alpha=swing.last=swing.from+swing.by*k*k*(3-2*k);if(k>=1)swing=null;
 }
 const closed=at=>api.world?.v03?.bossSkillVfx?.mended?.({x:at.x,y:api.world?.terrain?.heightAt?.(at.x,at.z)??0,z:at.z});
 // ---- what the party tells ----
 function heard(event){
  const s=story.log?.step?.();if(!story.started||!s)return;
  if(event.type==='call'){if(s.type==='numb')callAgain(s);return;}
  if(event.type==='tending'){if(s.type==='tend')turnTo(event);return;}
  // Tab, and nobody there.
  if(event.type==='silence'){if(answered>0||chat?.active||story.dialogueOpen)return;answered=9;const row=lines(content.SILENCE??'');if(row)chat?.play(content.SILENCE,row);return;}
  const horse=event.sent===true&&treated===s;if(event.type==='tend')treated=null;
  if(s.beat||event.type!==s.type||!horse&&!within(s.at))return;
  // It closes where the wound is: a horse shows it as people do (militia.js shows it on those of the village).
  if(horse)mendHorse();else if(s.type==='tend'&&s.at&&!s.sick)closed(s.at);
  if(s.type==='swap'||s.type==='tend')void later(horse?HORSE.seconds*1000:s.type==='tend'?PEOPLE*1000:900).then(()=>done(s));
 }
 // Their horse stands where the story has left it (content.TETHER {at:['quest/step'], map, x, z, yaw}) and waits: put there once for a record that is opened in the middle of it; in play the picture before
 // leaves it standing there (stage.js tether).
 let hitched=null;
 function tether(q,s,state){
  const T=content.TETHER,on=!!T&&!!q&&!!s&&T.map===state.mapId&&T.at.includes(q.id+'/'+s.id);if(!on){hitched=null;return;}
  if(hitched===T||!state.ready||director?.active||director?.covered)return;hitched=T;const horse=api.world?.riding;if(horse?.keep&&horse.phase==='on-foot'&&!horse.waitingAt)horse.keep(T);
 }
 const NEXT=3.2;let nextIn=0,off=0; // seconds on the way between the two talks of a step (chatNext)
 // What was said on the way belongs to its own step. Said on a walk, it is finished first (the next scene waits: busy);
 // called out in a run or a fight, it is over with it, and never comes up again over a later picture.
 const lingers=()=>!!said&&chat?.active===true&&(said!==step?chat.id===said.chat||chat.id===said.chatNext:step.type==='scene'&&chat.id===step.chat);
 // gust {id, said}: what is said to the sky that gathers (a step's sky.chat), as soon as they have finished what they were saying; the next step's first word cuts it short, it rains by then.
 let gust=null;
 function endChat(next){if(gust?.said&&chat?.active&&chat.id===gust.id)chat.stop();gust=null;if(lingers()&&((said.chatWhen??'now')==='now'||next?.map!==said.map))chat.stop();}
 // Whether Elena's ribbon is on Joachim's arm yet (content.RIBBON 'quest/step'); the line in which she ties it says so itself.
 const tied=log=>{if(!content.RIBBON)return true;const [quest,step]=content.RIBBON.split('/');return log.hasReached(quest,step);};
 // Lines over the play: when the step starts, while they ride, once they are on their way, or with the first step into the water (chatWhen 'water'; where nobody can tell how deep it is, the old land, at the place
 // chatAt names).
 const wades=at=>{const p=heroAt(),land=api.world?.wading;return !!p&&!api.world?.riding?.active&&(land?.at?(land.at(p.x,p.z)?.deep??0)>.06:within(at));};
 const goes=when=>!!api.world?.riding?.active||when!=='riding';
 function stepChat(dt,s,state){
  if(gust&&!gust.said&&chat&&!chat.active&&!story.dialogueOpen&&!director?.active){const row=lines(gust.id);gust.said=true;if(row){chat.play(gust.id,row);return;}}
  // What is said in the saddle is over with it, once its own step is.
  if(said&&said!==s&&said.chatWhen==='riding'&&chat?.active&&chat.id===said.chat&&!api.world?.riding?.active&&state.ready){if((off+=dt)>.6)chat.stop();}else off=0;
  // While something is being shown them it is not talked over (party-lessons.js waits for the talk in the same way).
  if(story.lessonUp===true&&(s?.chatWhen==='riding'||s?.chatWhen==='moving'||said===s))return;
  // The second talk of a long way: when the first one is over and they have gone on for a while.
  if(s?.chatNext&&said===s&&saidNext!==s&&chat&&!chat.active&&lines(s.chatNext)&&!story.dialogueOpen&&!director?.active&&(api.battle?.combatCount??0)===0){
   if(moving>1.2&&goes(s.nextWhen??s.chatWhen)&&(!s.nextOn||s.nextOn===state.mapId))nextIn+=dt;if(nextIn<NEXT)return;saidNext=s;nextIn=0;chat.play(s.chatNext,lines(s.chatNext));return;
  }
  if(!s?.chat||s.type==='numb'||!chat||said===s||chat.active||!lines(s.chat)||s.cuts&&within(s.at))return;
  // A scene that opens where she stands already says it itself.
  if(s.type==='scene'&&s.chatWhen==='now'&&s.at&&within(s.at)){said=s;return;}
  if(s.chatWhen==='before'){if(s.map===state.mapId||(api.battle?.combatCount??0)>0||(quietFor+=dt)<1.3||story.dialogueOpen||director?.active)return;said=s;chat.play(s.chat,lines(s.chat));return;}
  const when=s.chatWhen??'now',riding=!!api.world?.riding?.active;if(story.dialogueOpen||director?.active)return;
  if(when==='riding'&&!riding||when==='water'&&!wades(s.chatAt))return;if((when==='moving'||when==='riding')&&moving<2.2)return;
  said=s;chat.play(s.chat,lines(s.chat));
 }
 return {
  heard,cueSky,part,tended,
  /** What the first picture of the chapter waits for, or null: it does not begin with one here. */prologue:()=>opens,
  /** They talk over the play, or are about to: what a step begins with. */get speaking(){if(!chat)return false;if(chat.active)return true;const s=story.log?.step?.();return !!s?.chat&&s.type!=='numb'&&(s.chatWhen??'now')==='now'&&said!==s&&!!lines(s.chat);},
  /** On the way to another map by the story: dark, and nothing of the play on the screen. */get leaving(){return !!leaving||summer.turning;},
  // The summer nights at the palisade; what a scene says with a number in it (content.COUNTED), or null: its lines as they are.
  summer,lines:id=>content.COUNTED?.[id]?.(party.kills??null)??null,
  // Somebody goes before them on this step (party-guide.js); gone: whether he has left for home.
  // One great blow took all he had left at once, over the floor stepNumb holds, and YOU DIED stood over his last fight (seen 2026-12-24):
  // he falls as the story has it. main.js asks before it shows that screen.
  catchDeath(){
   if(summer.catchDeath())return true;
   const s=story.log?.step?.(),b=api.battle,combat=b?.combat;if(disposed||s?.type!=='numb'||!raid&&!numb||!combat)return false;
   combat.hp=Math.max(1,Math.round((b.playerMaxHp??combat.maxHp??100)*.14));combat.invulnerable=Math.max(combat.invulnerable??0,6);void callOver(s);return true;
  },
  // The story is a step ahead of what stands here (until the next frame).
  get behind(){return !!content.PARTY&&story.started&&place.step!==(story.log?.step?.()??null);},
  get leading(){return guide.leading;},get toward(){return guide.toward;},gone:npc=>guide.gone(npc),guide,
  get turn(){return turn;},
  foesToCome:map=>content.PARTY&&story.started?foesToCome(content.QUESTS,story.log.quest(),story.log.step(),map):[],
  get row(){return row;},get raiding(){return !!raid;},get busy(){return !!beating||!rivalReady||lingers()||comes&&soak<row.gentle.wait;},get rival(){return rival;},
  // A herb out of the ground, in play.
  // She kneels and takes it herself (party-gather.js), whoever was played; where that cannot be, her clip of old. Resolves with false when it was left.
  async use(npc,member){if(npc.word==='herb'){
   if(party.active==='joachim'&&party.members?.includes('elena'))party.swap('elena');
   const hands=gather.begin(member?.visual?.position??npc,member?.visual);
   if(hands){api.input?.setSuspended?.(true);const whole=await hands;if(!disposed&&!story.dialogueOpen&&!director?.active)api.input?.setSuspended?.(leaving!==null);if(!whole)return false;}
   else{const time=party.perform('Pull_Radish',{seconds:2.1,rate:1.5});sound('herb',{});await later(Math.max(500,time*900));}
   const now=step?.sky;if(now&&!dim&&story.log?.step?.()===step&&story.log.snapshot().done.length+1>=now.after){dim=true;paintSky(false);gust=now.chat?{id:now.chat,said:false}:null;}}return true;},
  // map: where a trip is arriving, its cover still up. Who is wanted there is built with the rest.
  sync(map=null){
   // The trip to the title comes through here too: nobody is wanted there, and the record starts anew.
   if(!story.started){row=null;leaving=null;return;}
   const log=story.log;quest=log?.quest?.()??null;step=log?.step?.()??null;syncRow();if(map)land(map);
   // The prologue is told in the dark first: what its pictures are made of is asked for as that begins.
   opens=step?.first&&(map??api.world?.mapId)===step.map?director?.prepareFilm?.()??null:null;
   // A record opened at a step that carries her off: dark behind the loading picture already.
   if(!leaving&&step?.carry&&content.PARTY&&director?.open&&(map??api.world?.mapId)!==step.map&&!parting(step,map??api.world?.mapId)){sent=step;void setOut(step,true);}
   const next=map&&content.PARTY?rowOnArrival(content.PARTY,content.QUESTS,quest,step,map):null;
   if(next?.members?.length&&!!next.dark===!!row?.dark)party.expect?.([...next.members,...joining(content.PARTY,next)]);
  },
  update(dt,state){
   // Before the story gives them the horse there is none to call.
   const horse=api.world?.riding;if(horse?.withhold){const from=content.HORSE&&story.started?story.log?.quest?.():null;horse.withhold(!!from&&content.QUESTS.indexOf(from)*1000+Math.max(0,from.steps.indexOf(story.log.step?.()))<placeIndex(content.QUESTS,content.HORSE)||!!from&&content.ON_FOOT?.includes(from.id+'/'+story.log.step?.()?.id)===true);}
   if(!story.started||!content.PARTY){if(row){api.world?.v03Remaster?.holdHour?.(false);api.world?.v03Remaster?.holdWeather?.(false);}guide.reset();if(row||party.on){row=null;party.set(null);score(null);}if(raid)stopRaid();summer.leave();if(story.started&&director?.active&&director?.alone){director.update(dt);}else{if(director?.active)director.leave();director?.day?.();}leaving=null;chat?.stop();return;}
   const log=story.log,q=log.quest(),s=log.step(),p=heroAt();answered=Math.max(0,answered-dt);
   if(p&&dt>0){const went=Math.hypot(p.x-lastX,p.z-lastZ);lastX=p.x;lastZ=p.z;if(went<4)moving=went/dt>1.2?moving+dt:Math.max(0,moving-dt*.5);}
   if(q!==place.quest||s!==place.step){const led=place.step?.type;place.quest=quest=q;place.step=step=s;party.tie?.(tied(log));endChat(s);needRival(q);cueHour=cueWeather=null;dim=gathered(s);numb=null;party.numb=0;if(raid&&!s?.raid){raid.end?.();raid=null;}rest=s?.raid?.after??1.2;taught=quietFor=nextIn=0;sent=null;
    // A fight or a key of the player's led here: the hour turns behind the fade the next scene opens with. A map trip has hidden it already.
    if(led==='defeat'||led==='tend')turnRow(s);else syncRow();
    // The light comes back in the hour of the new step, not in that of the old one.
    if(director?.night&&s?.type!=='scene'&&!leaving)director.day();
    if(!leaving&&s?.carry&&s.map!==state.mapId&&director?.open&&!parting(s,state.mapId)){sent=s;void setOut(s,true);}
    party.herald=s?.herald===true;if(s?.type==='tend'||s?.beat)party.freshen?.();}
   if(state.mapId!==mapId){mapId=state.mapId;horde?.dispose();horde=null;dropTurn();if(rival){party.rival=null;rival.dispose();rival=null;rivalReady=true;bout=null;}needRival(q);raid=null;moving=0;if(!director?.opens?.(mapId))director?.leave();paintSky();}
   gather.update(dt);
   const watching=summer.update(dt,state);
   if(rival)rival.lowered=s?.lowered===true;stepHorde(dt,s,state);
   // Where the chapter wants no beasts (content.PEACE): they are out of sight, and it is nobody's fight.
   if(content.PEACE?.map===state.mapId)emptied(content.PEACE);
   // The same for the while of a few steps (content.HUSH), also while the raid of the step is on: those who came to live there meanwhile fought in it.
   if(q&&s&&content.HUSH)for(let i=0;i<content.HUSH.length;i++){const calm=content.HUSH[i];if(calm.map===state.mapId&&calm.at.includes(q.id+'/'+s.id))emptied(calm,!!raid);}
   if(!leaving&&s?.chatWhen==='before'&&s.carry&&sent!==s&&s.map!==state.mapId&&state.ready&&director?.open&&!parting(s,state.mapId)){sent=s;void setOut(s,true);}
   if(said===s&&s?.chatWhen==='before'&&s.map===state.mapId&&chat?.active&&chat.id===s.chat)chat.stop();
   // They come to where the picture begins (cuts): nobody talks on over it.
   if(s?.cuts&&s.map===state.mapId&&chat?.active&&within(s.at))chat.stop();
   tether(q,s,state);
   if(swing)stepSwing(dt);if(leaving)stepTrip(dt,s,state);
   if(bed)bed.update();director?.update(dt);hush(director?.active===true);chat?.update(dt,story.dialogueOpen||!state.ready);
   if(s?.lead||guide.member)guide.update(dt,s,state.mapId,state.ready&&!story.dialogueOpen&&!story.sceneActive&&director?.active!==true);stepChat(dt,s,state);
   // The clock runs on by itself (a game hour a minute): the story's hour is put back now and then.
   if(comes)soak+=dt;if(row?.hour!=null&&row.at!=='#end'&&(held+=dt)>20)paintSky();
   // A step may carry her to where it happens (she does not walk there herself).
   if(s?.carry&&s.map!==state.mapId&&state.ready&&!story.dialogueOpen&&carried!==s&&(!leaving||leaving.go)&&!parting(s,state.mapId)&&(rest-=dt)<=0){
    // A trip that did not begin (another was under way) is asked for again.
    carried=s;const again=()=>{if(carried===s)carried=null;rest=2;if(leaving&&++leaving.tries>=TRIP.tries)arrive(); /* she is not kept in the dark for it */};
    void Promise.resolve(api.travel?.(s.carry)).then(went=>{if(went===false)again();},error=>{again();console.warn('[MoonForest 0.4] chapter travel',error);});}
   if(watching)return;
   if(s?.beat&&director&&!beating&&state.ready&&s.map===state.mapId&&party.ready&&!story.dialogueOpen&&(api.battle?.combatCount??0)===0&&within(s.at)){void runBeat(s);return;}
   const told=turn?.update(dt,state.mapId);if(told&&s?.type==='turn'){turned=null;done(s);return;}
   if(s?.type==='turn'&&s.map===state.mapId&&state.ready){stepTurn(dt,s);return;}
   if(s?.type==='duel'&&s.map===state.mapId&&state.ready){stepDuel(dt,s,state);return;}
   if(rival)rival.update(dt,false);
   if(!s?.raid||s.map!==state.mapId||!state.ready){return;}
   if(s.type==='numb'&&raid)stepNumb(dt,s);
   const b=api.battle,alive=b?.playerAlive!==false&&(b?.playerHp??1)>0;
   if(!alive){down=true;return;}
   if(down){down=false;stopRaid();rest=1.6;return;}
   if(raid?.disposed)raid=null;
   // Its foes were taken off the field by something else (a reset of the battle): it starts again rather than waiting for ever.
   // Only its own count: on the plains others stand about, and the step waited for ever for beasts that were gone (seen 2026-12-26).
   if(raid&&raid.alive>0&&!raid.pending&&!(b?.encounters??[]).some(foe=>foe.active&&foe.sent)){if((lost+=dt)>3){lost=0;stopRaid();rest=.8;}return;}
   // Whoever came has fallen and the count is still short (a foe whose model did not arrive): the rest are sent for again.
   if(raid&&s.type==='defeat'&&raid.done){if((lost+=dt)>3){lost=0;stopRaid();rest=.8;}return;}lost=0;
   if(raid||story.dialogueOpen||story.sceneActive||director?.active)return;
   if(!p||(p.x-s.at.x)**2+(p.z-s.at.z)**2>(s.at.radius??10)**2)return;
   // The two are there first: on a slow machine the goblins came and struck while her body was still on its way (seen 2026-12-23).
   // Nobody waits for ever for a model that does not come.
   if(party.coming&&(absent+=dt)<45)return;
   // First they are shown what they will need (party-lessons.js); it does not wait for ever either.
   if(story.teaching&&(taught+=dt)<60)return;
   // near: they come once she is that near. Else the first ones ran past him, who holds the gate, and struck her from behind on her way there.
   if((rest-=dt)<=0){if(s.raid.near&&!within({x:s.at.x,z:s.at.z,radius:s.raid.near}))return;rest=2;absent=0;startRaid();}
  },
  // A night at the inn (story.js): everybody is rested, and the story's hour stays what it is.
  rested(){if(!row)return;party.revive?.();paintSky();},
  // Up to where a raid's foes may come from (tests, and a guard for data).
  limit:ENEMY_ARENA_RADIUS,
  leave(){left++;bed?.leave();gather.leave();summer.leave();horde?.dispose();horde=null;swing=null;treated=null;leaving=null;dropTurn();guide.leave();hush(false);director?.day?.();score(null);cueHour=cueWeather=null;carried=null;if(rival){party.rival=null;rival.dispose();rival=null;rivalReady=true;bout=null;api.holdCombatMusic?.(false);}stopRaid();director?.leave();chat?.stop();numb=null;},
  dispose(){disposed=true;summer.dispose();horde?.dispose();horde=null;dropTurn();hush(false);rival?.dispose();stopRaid();director?.dispose();chat?.dispose();row=null;},
  inspect:()=>({row:row?.at??null,raid:raid?{left:raid.left,alive:raid.alive}:null,numb:numb?{...numb}:null,beat:beating?.id??null,chat:chat?.id??null,rival:rival?.inspect()??null,stage:director?.inspect()??null,summer:summer.inspect()}),
 };
}
