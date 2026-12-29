// What the two of chapter 2 can do, taught where it is first needed (user 2026-12-24): her light on the horse of the opening, her
// attack in the first fight, and after the first change of hands the way back to her and the blessing for both. One short line in the
// middle of the screen and the ring on the real button, as the first lessons of chapter 1 (story-coach-drill.js): until it is done.
//
// Until 2026-12-24 these were small cards of the tips: all three in one fight of a few seconds, none at the horse, and what an older
// record had once shown was never shown again, not even in a chapter begun anew: the seen tips are copied into it (chapter-trial.js).
//
// Data (data/chapter2.js LESSONS), in the order they are taught: {id, at:['quest/step'], until, times, who, fight, near, after, needs,
// holds, seconds, target, text, keys, touch}.
//   until: a deed of party.js (deeds), 'dodge', his 'cut' and 'guard', 'near' (at the step's place), 'ride' (on the horse), 'run' (it has run for a moment), 'foot' (off it again),
//   or 'who:<id>' (that one is played now). times: how often it has to be done. mounted: only while they ride.
//   close: not before a foe is that near (metres); once shown it stays.
//   who: only while this one is played. fight: only while a fight is on. near: only where the step wants them. after: not before that
//   lesson is known. needs: the step waits for it itself, so it is shown there whatever is known, for as long as it takes
//   (the way to the horse as well: who looked about for half a minute, or healed too far off, was told nothing more, 2026-12-24).
//   holds: the step's raid waits for it (chapter-stage.js), HOLD seconds at most.
// Known lessons stand beside the chapter's own cursor (`<key>:lessons`), so they go with it: a chapter begun anew teaches anew.
// Nothing here can stop the game: a lesson not done goes away by itself, comes back once in a later fight, and that was it.
//
// Chapter 1 (alone: one hero, no party; user 2026-12-25) uses the same module for what its small cards used to say (data/chapter1.js
// LESSONS), once the first fight's own lessons are over (story-coach-drill.js). Its rows wait for a moment instead of a step:
//   at: may be missing: any step. when: a trigger of story.js has to have come (open()). live: shown only while that is so (own.here).
//   start: that has to be so to begin with; once shown it stays. foe: the same, with a foe that near (metres).
//   calm: never in a fight. style: only with this way of fighting. until: counted by the story (own.deeds), or 'sprint', 'ride'.
// What he does by himself before it was said is known. One that was read (glance) and not done waits for the next fight or step.
import {canStrike} from '../../foe-seen.js';
export const LESSON=Object.freeze({seconds:24,tries:2,breath:.8,again:4,hold:45,wait:7,look:.5,floor:.3,safe:.35,glance:5,sprint:.8});

export function createPartyLessons({api,hud,touch=false,rows=()=>null,party=()=>null,html=null,alone=()=>false,own=null,talks=()=>false}){
 let store=null,key='',known=new Set(),tries={},list=null,step=null,stepKey='',due=[],now=null,shown=0,from=0,pause=0,held=0,look=0,wasDodge=false,dodges=0,cuts=0,guards=0,wasCut=false,wasGuard=false,strikeId=null,up=false,waited=0;
 let solo=false,runs=0,ran=0,wasEngaged=false,base=null,galloped=0;const opened=new Set();
 function load(){known=new Set();tries={};try{const value=JSON.parse(store?.getItem(key)??'null');for(const id of value?.known??[])if(typeof id==='string')known.add(id);for(const [id,n] of Object.entries(value?.tries??{}))if(Number.isInteger(n))tries[id]=n;}catch{/* taught anew */}}
 function keep(){try{store?.setItem(key,JSON.stringify({known:[...known],tries}));}catch{/* learnt anyway */}}
 const learnt=id=>known.has(id)||(tries[id]??0)>=LESSON.tries;
 function clear(){if(!up)return;up=false;if(html)delete html.dataset.v03Lesson;hud.setHint(null);hud.setRing(null);}
 function drop(){now=null;clear();}
 const count=until=>until==='dodge'?dodges:until==='sprint'?runs:until==='cut'&&!solo?cuts:until==='guard'&&!solo?guards:solo?own?.deeds?.(until)??0:party()?.deeds?.[until]??0;
 const mounted=()=>api.world?.riding?.active===true;
 // Alone: done since the lessons began, asked or not.
 const did=row=>row.until==='ride'?mounted():count(row.until)>base[row.until];
 const wanted=row=>(!row.at||row.at.includes(stepKey))&&(row.needs||!learnt(row.id));
 const there=()=>{const p=api.getPlayer?.()?.position,at=step?.at;return !!p&&!!at&&(p.x-at.x)**2+(p.z-at.z)**2<=(at.radius??4)**2;};
 const met=row=>solo?did(row):row.until==='near'?there():row.until==='ride'?mounted():row.until==='foot'?!mounted():row.until==='run'?galloped>=LESSON.sprint:row.until.startsWith('who:')?party()?.active===row.until.slice(4):count(row.until)-from>=(row.times??1);
 // His sword's own (chapter 2): a cut, tapped or drawn from a guard; a guard taken up.
 const CUTS=/^(attack|slash|judgment)$/;
 function sword(){
  const c=api.getController?.(),blade=api.world?.v03Longsword,s=blade?.state,cut=CUTS.test(c?.state??''),guard=blade?.isGuardingBlade===true,drawn=s?.transition?.isStrike===true&&s.mode==='lever_move'?s.strikeId:strikeId;
  if(cut&&!wasCut||drawn!==strikeId&&drawn!=null)cuts++;if(guard&&!wasGuard)guards++;wasCut=cut;wasGuard=guard;strikeId=drawn;
 }
 // The first fight of a kind holds its last foe back until they have been shown: the step's, or the first summer night's (summer-watch.js).
 const kept=()=>step?.school===true||!solo&&own?.schooling?.()===true;
 // Somebody is there to dodge: she had been told to with the goblins still at the edge of the wood (2026-12-24).
 function foeWithin(reach){
  const p=api.getPlayer?.()?.position,foes=api.battle?.encounters;if(!p||!foes)return false;
  for(let i=0;i<foes.length;i++){const foe=foes[i],at=canStrike(foe)?foe.actor.position:null;if(at&&(p.x-at.x)**2+(p.z-at.z)**2<=reach*reach)return true;}
  return false;
 }
 // words: the two are talking over the play (talks): on the horse nothing is taught meanwhile, both stand at the foot of the screen (seen 2026-12-28).
 function fits(row,engaged,words=true){
  if(solo){
   if(row.when&&!opened.has(row.when)||row.calm&&engaged||row.fight&&!engaged||mounted()||row.style&&row.style!==own?.style?.())return false;
   if(row.live&&own?.here?.(row.live)!==true)return false;
   return row===now||!(row.start&&own?.here?.(row.start)!==true||row.foe&&!foeWithin(row.foe));
  }
  if(row.mounted&&(!mounted()||words&&row!==now&&talks()))return false;
  if(row.who&&party()?.active!==row.who||row.fight&&!engaged||row.after&&!learnt(row.after))return false;
  if(row.near&&!there()||row.until==='near'&&row!==now&&there())return false;
  if(row.close&&row!==now&&!foeWithin(row.close))return false;
  return true;
 }
 function begin(row){now=row;shown=0;from=row.until.startsWith('who:')?0:count(row.until);look=0;if(!solo)party()?.freshen?.();}
 function finish(row,done){
  if(done)known.add(row.id);else tries[row.id]=(tries[row.id]??0)+1;keep();
  // The step still wants it (done too far off): it is said again.
  if(row.needs&&done)pause=row.until==='near'?LESSON.breath:LESSON.again;else{due.splice(due.indexOf(row),1);pause=LESSON.breath;}
  drop();
 }
 // Alone: what has been done is known, whatever was being said.
 function notice(){
  if(!base){base={};for(const row of list)base[row.until]=count(row.until);}
  for(let i=due.length-1;i>=0;i--){const row=due[i];if(!did(row))continue;known.add(row.id);keep();own?.learnt?.(row.id);due.splice(i,1);if(row===now){pause=LESSON.breath;drop();}}
 }
 // The first fight is short and Joachim is quick: its last foe stands, and she is not cut down, while she is being shown how.
 function school(){
  const b=api.battle,combat=b?.combat;if(combat&&combat.hp>0&&combat.maxHp>0)combat.hp=Math.max(combat.hp,combat.maxHp*LESSON.safe);
  const foes=b?.encounters;let last=null;if(foes)for(let i=0;i<foes.length;i++){const foe=foes[i];if(!canStrike(foe))continue;if(last)return;last=foe;}
  if(last)last.brain.hp=Math.max(last.brain.hp,(last.brain.maxHp??1)*LESSON.floor);
 }
 return {
  // A record is opened (story.js start).
  bind(storage,storyKey,fresh){store=storage;key=storyKey+':lessons';if(fresh)try{store?.removeItem(key);}catch{/* optional */}load();list=null;step=null;stepKey='';due=[];held=0;pause=0;opened.clear();base=null;runs=0;ran=0;wasEngaged=false;drop();if(fresh&&alone())keep();},
  // A record from before these lessons: what its small cards have said (ids of TIPS) is not said again.
  adopt(seen){
   if(!alone()||!seen?.size)return;try{if(store?.getItem(key)!=null)return;}catch{return;}
   for(const row of rows()??[])if(seen.has(row.id))known.add(row.id);keep();
  },
  // A trigger of story.js has come (rows' when).
  open(when){opened.add(when);},
  // quest, step: where the story is; ready: play runs, nobody talks, no picture is up; engaged: a fight is on.
  update(dt,quest,at,{ready,engaged}){
   const all=rows();if(!all)return false;solo=alone()===true;
   if(all!==list||at!==step){list=all;step=at;galloped=0;stepKey=quest&&at?quest.id+'/'+at.id:'';due=all.filter(wanted);held=0;pause=0;waited=0;drop();}
   const rolling=api.getController?.()?.state==='dodge';if(rolling&&!wasDodge)dodges++;wasDodge=rolling;if(!solo&&party()?.active==='joachim')sword();if(!solo&&galloped<LESSON.sprint&&api.world?.riding?.running===true)galloped+=dt;
   if(solo){
    if(api.getController?.()?.sprinting===true&&!mounted()){if(ran<LESSON.sprint&&(ran+=dt)>=LESSON.sprint)runs++;}else ran=0;
    // Another fight, another chance.
    if(engaged&&!wasEngaged)due=all.filter(wanted);wasEngaged=engaged;notice();
   }
   if(!due.length&&!now)return true;
   if(!ready||!solo&&!party()?.ready){clear();return true;}
   if(now&&met(now)){finish(now,true);return true;}
   if(pause>0){pause-=dt;return true;}
   if(now&&!fits(now,engaged)){if(solo&&shown>=LESSON.glance){finish(now,false);return true;}drop();}
   if(!now)for(let i=0;i<due.length;i++)if(fits(due[i],engaged)){if(due[i].until.startsWith('who:')&&met(due[i])){finish(due[i],true);return true;}begin(due[i]);break;}
   // What waits for a foe to come near keeps the last one standing as well.
   // Not for long: Joachim may keep him off her, and a goblin who gets up again and again is no lesson. It comes in a later fight.
   if(!now){
    if(solo)return true;
    if(engaged&&due.some(row=>row.close)&&!due.some(row=>!row.close)){waited+=dt;if(waited>LESSON.wait)due=due.filter(row=>!row.close);else if(kept()&&held<LESSON.hold){held+=dt;school();}}
    return true;
   }
   shown+=dt;held+=dt;if(now.fight&&held<LESSON.hold&&kept())school();
   if(!now.needs&&shown>(now.seconds??LESSON.seconds)){finish(now,false);return true;}
   if(!up){up=true;if(html)html.dataset.v03Lesson='';hud.setHint(now.text,touch?now.touch:now.keys);hud.setRing(now.target??null);}
   else if((look-=dt)<=0){look=LESSON.look;hud.keepRing?.();} // the button may have come after the word
   return true;
  },
  // The raid of this step waits while the two are shown something first.
  get holds(){if(held>=LESSON.hold||!party()?.ready)return false;for(let i=0;i<due.length;i++)if(due[i].holds&&(now===due[i]||pause>0||fits(due[i],false,false)))return true;return false;},
  // A lesson's words are on the screen.
  get up(){return up;},
  leave(){step=null;stepKey='';due=[];pause=0;drop();},
  inspect:()=>({now:now?.id??null,due:due.map(row=>row.id),known:[...known],tries:{...tries},held:+held.toFixed(1)}),
 };
}
