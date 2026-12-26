// The palisade in summer (chapter 2, E26/plan; user 2026-12-26): up to three nights the two may stand there together, or none. Before she
// speaks to the chief a place inside the gate offers it (no menu, no step of the quest). It gets dark, and out there are three
// torches nobody has lit: each that is lit brings more of them (data/chapter2/summer.js waves). Back before the gate they wait for them;
// then the two count, and it is the next day. Whoever falls does not die: Joachim calls it a night, and that night is not counted.
//
// One of party/chapter-stage.js, which keeps the quest: this has no step, its raid is the visit's own (defense-waves.js) and counts for no
// quest, no villager is called (militia.js asks for a step with a raid) and nobody but the two is up. row: who, and the hour, while it lasts.
// Kept: how many nights (`<chapter>:summer`). Left in the middle (another map, the title), the night begins anew.
const KEY='v04-summer-v1',NONE='';

// plan(step, done): chapter-stage.js raidPlan. put(at): where the played one stands. repaint(): the row has changed.
export function createSummerWatch({api,story,party,content,director=null,sound=()=>{},plan,put=()=>{},repaint=()=>{},storage=()=>api.save?.journey??null,makeTorches=null,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}){
 let nights=0,night=null,turning=false,serial=0,where=null,prompt=null,promptOf=null,lost=0,stale=false,disposed=false;
 const goal={x:0,z:0},spec=()=>content.SUMMER??null,word=(key,values=null)=>{let text=spec()?.words[key]??'';if(values)for(const id in values)text=text.replace('{'+id+'}',values[id]);return text;};
 const key=()=>story.storeKey?story.storeKey+':summer':KEY,hero=()=>api.getPlayer?.()?.position??null;
 function read(){nights=0;try{const n=JSON.parse(storage()?.getItem(key())??'null')?.nights;if(Number.isInteger(n)&&n>0)nights=n;}catch{/* none yet */}return nights;}
 function keep(){try{storage()?.setItem(key(),JSON.stringify({nights}));}catch{/* storage is full: this visit only */}}
 // The story stands where the summer is.
 function here(){const S=spec(),log=story.log;return !!S&&story.started===true&&log?.quest?.()?.id===S.quest&&log?.step?.()?.id===S.step;}
 const within=(p,at,reach=at.radius)=>(p.x-at.x)**2+(p.z-at.z)**2<=reach*reach;
 const lit=()=>{let n=0;for(let i=0;i<night.lit.length;i++)if(night.lit[i])n++;return n;};
 const still=()=>api.input?.setSuspended?.(true);
 function show(next){
  if(next===where&&promptOf===spec()?.words)return;where=next;promptOf=spec()?.words??null;
  const [name,action]=next==='spot'?['dusk','watch']:next==='stand'?['gate','here']:['torch','light'];
  prompt=next===null?null:{key:story.touch===true?null:'E',name:word(name),action:word(action),mark:null,label:word(name)+' · '+word(action),act:'talk'};
 }
 // Everybody is whole again, whatever the night was: nothing is lost by it.
 function mend(){
  const b=api.battle,combat=b?.combat,c=api.getController?.();if(combat){combat.hp=b.playerMaxHp??combat.maxHp??combat.hp;combat.invulnerable=0;}
  if(c&&Number.isFinite(c.maxStamina))c.stamina=c.maxStamina;party.revive?.();b?.onChange?.(b);
 }
 const beside=at=>{if(party.beside?.({...at,at:null}))party.beside(null);};
 function clear(){if(!night)return;night.raid?.stop?.();night.torches?.dispose();night=null;lost=0;}
 // Broken off: another map, the title, or the story has gone on. Nothing of it stays.
 // stale: the panel is written again on the next frame, wherever that is.
 function leave(){serial++;if(night||turning)stale=true;turning=false;clear();show(null);}

 // ---- it gets dark ----
 async function begin(){
  if(turning||night||!here()||read()>=spec().nights||(api.battle?.combatCount??0)>0||!director)return false;
  const S=spec(),mine=++serial,gone=()=>disposed||mine!==serial;turning=true;show(null);still();
  await director.open({black:1});if(gone())return false;
  if(api.world?.riding?.active)api.world.riding.leave?.();
  const n=nights+1;night={n,phase:'light',lit:S.torches.map(()=>false),raid:null,rows:[],seen:-1,torches:null,
   // The first night is his: it begins with him, and his sword is shown (LESSONS his-…). After it, with whoever was played.
   row:{at:S.quest+'/'+S.step,members:['elena','joachim'],hour:S.hour,weather:'clear',...(n===1?{active:'joachim'}:{})}};
  repaint();put(S.start);beside(S.mate);
  try{night.torches=makeTorches?.(S.torches)??null;}catch(error){console.warn('[MoonForest 0.4] torches unavailable',error);}
  story.refresh?.();
  for(let i=0;i<40&&party.ready===false&&!gone();i++)await wait(150);if(gone())return false;
  // The later nights begin without a word: the light, and they stand there.
  const lines=content.DIALOGUES['c2-summer-'+n];if(lines){await story.tell?.(lines);if(gone())return false;}
  // Also where it was told without its picture (it could not go up).
  if(director.night)director.light(true);turning=false;api.input?.setSuspended?.(false);story.refresh?.();return true;
 }
 function light(i){night.lit[i]=true;night.torches?.light(i);const at=spec().torches[i];sound('v04_light_burst',{volume:1.2,rate:.58,position:{x:at.x,y:1.6,z:at.z}});sound('charge_ready',{volume:.35,rate:.6});show(null);story.refresh?.();}
 // ---- they come ----
 function send(){
  const S=spec(),visit=api.world?.chapterResidents?.raid?.();if(!visit)return false;
  const raid=plan({at:S.at,raid:{queue:night.rows,from:S.from,hp:S.hp,damage:S.damage,maxAlive:S.maxAlive}},night.fell??0);if(!raid.queue.length)return false;
  // What they carry is not hers to gather: a night here pays nothing but practice.
  raid.purse=false;if(!visit.begin(raid))return false;if(!night.fell)party.resetKills?.();visit.go();night.raid=visit;night.phase='fight';lost=0;sound('boss_warning',{volume:.45,rate:.95});return true;
 }
 function stand(){night.rows=[...spec().waves[lit()-1]];if(send()){show(null);story.refresh?.();}}
 const fell=()=>(night.fell??0)+(night.raid?.killed??0);
 function fight(dt){
  const r=night.raid,b=api.battle;
  if(r.done){night.phase='over';void finish();return;}
  const n=fell();if(n!==night.seen){night.seen=n;story.refresh?.();}
  // Taken off the field by something else (a reset of the battle): those who are left are sent for again.
  if(r.disposed||r.alive>0&&!r.pending&&!(b?.encounters??[]).some(foe=>foe.active)){if((lost+=dt)>3){night.fell=n;if(!r.disposed)r.stop();night.raid=null;if(!send()){night.phase='over';void finish();}}}else lost=0;
 }
 // ---- the next day ----
 async function morning(gone){
  const S=spec();await director.open({black:1});if(gone())return;
  clear();repaint();mend();put(S.morning);beside(S.mateMorning);story.refresh?.();
  // The village is up again behind the dark.
  await wait(700);if(gone())return;turning=false;director.light(true);api.input?.setSuspended?.(false);story.refresh?.();
 }
 async function finish(){
  const mine=serial,gone=()=>disposed||mine!==serial,n=night.n;story.refresh?.();
  await wait(1300);if(gone())return;turning=true;still();night.raid?.end?.();
  await story.tell?.(spec().count(n,party.kills??null,night.rows.length),{stay:true});if(gone())return;
  nights=n;keep();
  // She ties the ribbon, and nothing is said.
  const tying=spec().tying;if(tying?.night===n){const up=await director.open(tying.cue);if(gone())return;if(up)await wait(tying.seconds*1000);if(gone())return;}
  await morning(gone);
 }
 async function giveUp(){
  const mine=serial,gone=()=>disposed||mine!==serial;night.phase='lost';turning=true;still();sound('heart',{});
  await director.open({black:1});if(gone())return;night.raid?.stop?.();night.raid=null;await wait(500);if(gone())return;
  await story.tell?.(content.DIALOGUES['c2-summer-lost'],{stay:true});if(gone())return;await morning(gone);
 }
 return {
  /** Dark, and not theirs to move in: nobody is spoken to meanwhile (chapter-stage.js leaving). */get turning(){return turning;},
  /** It is night at the palisade. */get on(){return !!night;},get row(){return night?.row??null;},get fighting(){return night?.phase==='fight';},
  /** Their last foe waits while his sword is shown (party-lessons.js school). */get schooling(){return night?.n===1&&night.phase==='fight';},
  get nights(){return nights;},
  // What can be done where the player stands, as the story's prompt has it, or null.
  get prompt(){return prompt;},get near(){return where!==null;},
  act(){if(where===null||turning||(api.battle?.combatCount??0)>0)return false;if(where==='spot')void begin();else if(where==='stand')stand();else light(where);return true;},
  // One line under the objective by day; the objective itself by night.
  offer(){return !night&&!turning&&here()&&read()<spec().nights?word('offer'):null;},
  objective(){
   if(!night)return null;const n=lit();if(night.phase==='light')return n===0?word('toLight'):n<night.lit.length?word('toStand',{n}):word('allLit');
   return night.phase==='fight'?word('fight',{n:fell(),all:night.rows.length}):NONE;
  },
  // Where the light leads by night: a torch, then the place before the gate. null: nowhere.
  get goal(){
   if(night?.phase!=='light'||turning)return null;const S=spec();let to=S.stand;const p=hero();
   if(p&&lit()===0){let best=Infinity;for(let i=0;i<S.torches.length;i++){const at=S.torches[i],d=(at.x-p.x)**2+(at.z-p.z)**2;if(d<best){best=d;to=at;}}}
   goal.x=to.x;goal.z=to.z;return goal;
  },
  // By night the village is in bed: nobody but the two is up (story.js npcHere).
  away:npc=>!!night&&npc.map===spec()?.map&&npc.clue!==true,
  // Nobody dies of it (main.js asks before YOU DIED).
  catchDeath(){
   const b=api.battle,combat=b?.combat;if(!night||disposed||!combat)return false;
   combat.hp=Math.max(1,Math.round((b.playerMaxHp??combat.maxHp??100)*.14));combat.invulnerable=Math.max(combat.invulnerable??0,6);
   if(night.phase==='light'||night.phase==='fight'){serial++;void giveUp();}return true;
  },
  // Every frame, on the chapter's own (chapter-stage.js). Returns whether it is night here.
  update(dt,state){
   const S=spec();if(!S){if(night)leave();return false;}
   if((night||turning)&&(state.mapId!==S.map||!here())){leave();repaint();}
   if(stale){stale=false;story.refresh?.();}
   night?.torches?.update(dt);if(turning)still();
   const p=hero();if(!p||turning||!state.ready||story.dialogueOpen||story.sceneActive||director?.active||state.mapId!==S.map){show(null);return !!night;}
   if(!night){show(within(p,S.spot)&&here()&&nights<S.nights?'spot':null);return false;}
   if(night.phase==='fight'){show(null);fight(dt);return true;}
   if(night.phase!=='light'){show(null);return true;}
   let at=null,near=S.reach*S.reach;for(let i=0;i<S.torches.length;i++){if(night.lit[i])continue;const d=(S.torches[i].x-p.x)**2+(S.torches[i].z-p.z)**2;if(d<near){near=d;at=i;}}
   show(at??(lit()>0&&within(p,S.stand)?'stand':null));return true;
  },
  // A chapter begun anew: no night yet.
  fresh(of){try{storage()?.removeItem(of?of+':summer':KEY);}catch{/* optional */}nights=0;},
  leave,dispose(){leave();disposed=true;},
  inspect:()=>({nights,turning,where,night:night?{n:night.n,phase:night.phase,lit:lit(),all:night.rows.length,fell:fell(),raid:night.raid?{left:night.raid.left,alive:night.raid.alive}:null}:null}),
 };
}
