// Dialogue box. One line at a time; click, Enter, Space or E advances.
// Lines type out (typewriter.js); the first input while a line is typing
// shows the whole line, the next one advances.
import {createPaintedFx} from './painted-fx.js';
import {t,speaker} from './i18n.js';
import {createTypewriter} from './typewriter.js';
import {createTextBlip} from './text-blip.js';
import {holding,trustedInput} from './dialogue-hold.js';
// A menu takes no pick for this long after it appears, so the tap or key that closed
// the last line (or opened the talk) cannot also choose its first entry.
export const CHOICE_ARM_MS=250;
// A person's press also waits DIALOGUE_MIN_HOLD (dialogue-hold.js) after a line or the
// choices appear before it moves on or picks (2026-11-28, user). Completing a typing line
// is still allowed inside the hold.
// Which way a painting drifts (v03.css v03-paint-*): the same picture always the same way.
export const driftOf=art=>{let n=0;for(let i=0;i<art.length;i++)n=(n*31+art.charCodeAt(i))%9973;return n%4;};
// later(fn): runs fn once before the next paint and returns a cancel function (the window's
// close waits for it, see close()). Default: requestAnimationFrame, else the next macrotask.
function nextFrame(view){
 if(typeof view?.requestAnimationFrame==='function')return fn=>{const id=view.requestAnimationFrame(fn);return ()=>view.cancelAnimationFrame?.(id);};
 // No frames (tests, a DOM without rendering): the next macrotask, after every pending microtask.
 if(typeof globalThis.setImmediate==='function')return fn=>{const id=globalThis.setImmediate(fn);return ()=>globalThis.clearImmediate(id);};
 return fn=>{const id=setTimeout(fn,0);return ()=>clearTimeout(id);};
}
export function createDialogue({doc,mount=doc.body,later=nextFrame(doc.defaultView),portraitFor=()=>null,faceFor=()=>null,/* the speaker's own picture beside the words; false: only paintings (illustration) are shown */faces=true,onLine=null,/* a picture before a line (its cue `before`), shown by whoever has the stage */onBefore=null,/* whether a line that goes on by itself (its cue `auto`) may count its time now */running=()=>true,onOpenMeasure=null,blip=createTextBlip({view:doc.defaultView??globalThis}),typewriter=createTypewriter({doc,onChar:(ch,count,who)=>blip?.onChar(ch,count,who)}),
 now=()=>doc.defaultView?.performance?.now?.()??Date.now(),trusted=trustedInput,
 // A touch screen (no keyboard in use): the choices show no highlight until a key is used.
 coarse=()=>{try{return !!doc.defaultView?.matchMedia?.('(pointer:coarse)')?.matches;}catch{return false;}}}){
 const layer=doc.createElement('section');layer.className='v03-dialogue';layer.hidden=true;layer.dataset.v03Layer='dialogue';layer.setAttribute('role','dialog');layer.setAttribute('aria-live','polite');
 const box=doc.createElement('div');box.className='v03-dialogue-box';
 const who=doc.createElement('strong');who.className='v03-dialogue-who';
 const text=doc.createElement('p');text.className='v03-dialogue-text';text.setAttribute('aria-hidden','true');
 // Screen readers get the whole line once, not every typed character.
 const said=doc.createElement('span');said.className='v03-sr-only';
 const next=doc.createElement('button');next.type='button';next.className='v03-dialogue-next';
 const actions=doc.createElement('div');actions.className='v03-dialogue-actions';
 // The keys, as small text at the top right on the name's line (2026-11-26, user: instead of
 // the boxed E beside the button). Hidden on touch screens (CSS). Not part of any button's name.
 const hint=doc.createElement('span');hint.className='v03-dialogue-hint';hint.setAttribute('aria-hidden','true');
 // No skip (2026-11-30, user: skipping a talk lost the story; the U21 skip button is gone).
 const head=doc.createElement('div');head.className='v03-dialogue-head';head.append(who,hint);
 const setHint=value=>{if(hint.textContent!==value)hint.textContent=value;};
 next.setAttribute('aria-keyshortcuts','E Enter Space');
 // A short choice (2026-11-26, user: the smith and the herbalist ask what the visit is for,
 // and the last entry always ends the talk). Second pass the same day (user: the stacked
 // list covered the art): the speaker's greeting stays in the box and the choices are a row
 // of buttons like Next/Close, in its corner (the last, ending the talk, where Close was).
 // Touch: tap a button. Keyboard: W/A/S/D or the arrows move (no wrap), E (Enter, Space)
 // picks, Escape takes the last entry.
 const menu=doc.createElement('div');menu.className='v03-dialogue-choices';menu.setAttribute('role','menu');menu.hidden=true;
 actions.append(next,menu);box.append(head,text,said,actions);
 // Speaker art on the left, behind the box. Swapped only when the speaker changes.
 const portrait=doc.createElement('img');portrait.className='v03-dialogue-portrait';portrait.alt='';portrait.decoding='async';portrait.draggable=false;portrait.hidden=true;
 layer.append(portrait,box);mount.append(layer);
 const paintFx=createPaintedFx({doc,layer,before:box});
 let auto=null;const AUTO_MS=100;let writing=0,shownArt=null,shownHero=false,shownJournal=false,shownCrop=null,wantedCrop=null,artToken=0,artFallbackTimer=null,disposed=false;
 const decodedArts=new Set(),warmedImages=new Map(),warmingPromises=new Map(),warmTimers=new Set(),view=doc.defaultView;
 const canAsyncDecode=typeof portrait.decode==='function'&&typeof view?.Image==='function';
 function warmArt(art){
  if(!art||!canAsyncDecode)return Promise.resolve();
  if(decodedArts.has(art))return Promise.resolve();
  const pending=warmingPromises.get(art);if(pending)return pending;
  const probe=new view.Image();probe.decoding='async';probe.src=art;
  if(typeof probe.decode!=='function'){
   if(decodedArts.size>=24){decodedArts.clear();warmedImages.clear();}
   decodedArts.add(art);warmedImages.set(art,probe);
   return Promise.resolve();
  }
  let settled=false;
  const finish=()=>{
   if(settled)return;settled=true;
   warmingPromises.delete(art);
   if(disposed)return;
   if(decodedArts.size>=24){decodedArts.clear();warmedImages.clear();}
   decodedArts.add(art);
   warmedImages.set(art,probe);
  };
  let timer=null;
  const clearTimer=()=>{if(timer!=null){clearTimeout(timer);warmTimers.delete(timer);timer=null;}};
  const promise=new Promise(resolve=>{
   timer=setTimeout(()=>{clearTimer();finish();resolve();},2500);
   timer?.unref?.();warmTimers.add(timer);
   probe.decode().then(()=>{clearTimer();finish();resolve();},()=>{clearTimer();finish();resolve();});
  });
  warmingPromises.set(art,promise);
  return promise;
 }
 function warm(arts){
  if(!canAsyncDecode||!Array.isArray(arts)||!arts.length)return null;
  const tasks=[];const seen=new Set();
  for(const art of arts){if(!art||seen.has(art)||decodedArts.has(art))continue;seen.add(art);tasks.push(warmArt(art));}
  return tasks.length?Promise.allSettled(tasks):null;
 }
 let lines=null,index=0,finish=null;
 let choices=null,chosen=0,pick=null,armedAt=0,shownAt=-Infinity,allowEscape=true;
 // A held press: one from a person inside the minimum hold of the line now up.
 const held=event=>trusted(event)&&holding(shownAt,now());
 const clearArtFallback=()=>{if(artFallbackTimer!=null){clearTimeout(artFallbackTimer);artFallbackTimer=null;}};
 const hideArt=()=>{artToken++;clearArtFallback();shownArt=null;shownHero=false;shownJournal=false;shownCrop=null;portrait.hidden=true;portrait.removeAttribute('src');portrait.classList.remove('is-in','is-hero','is-journal');};
 // The art shows only once this element itself has it. decodedArts only says a probe decoded it
 // earlier, and the browser may have let that copy go since (memory pressure: a phone in a big scene).
 // The new src then loads again, and Chrome keeps painting the previous picture meanwhile, so the
 // last speaker faded in, in this speaker's framing (2026-12-07, user: a portrait that did not fit
 // the line flashed mid-talk; reproduced in Chrome with the image caches dropped).
 function commitArt(art,hero,journal,token=artToken){
  clearArtFallback();
  shownArt=art;shownHero=hero;shownJournal=journal;frameArt(wantedCrop);
  portrait.src=art;if(journal)portrait.dataset.drift=String(driftOf(art));
  if(portrait.complete===false){
   portrait.hidden=true;portrait.classList.remove('is-in');
   const ready=()=>{if(!disposed&&token===artToken)revealArt(hero,journal);};
   if(typeof portrait.decode==='function')portrait.decode().then(ready,ready);
   else{portrait.addEventListener('load',ready,{once:true});portrait.addEventListener('error',ready,{once:true});}
   return;
  }
  revealArt(hero,journal);
 }
 function revealArt(hero,journal){
  portrait.classList.toggle('is-hero',hero);
  portrait.classList.toggle('is-journal',journal);
  portrait.hidden=false;
  portrait.classList.remove('is-in');void portrait.offsetWidth;portrait.classList.add('is-in');
 }
 // A close look at one part of a painting (a line's cue crop: [x %, y %, how large, foot]): the same picture, cut to as a film would.
 // foot: which part of its height a wide screen keeps, % from the top (left out: the head of it, v03.css); 100: what lies on the table.
 function frameArt(crop){
  shownCrop=crop;portrait.classList.toggle('is-crop',!!crop);if(!portrait.style?.setProperty)return;
  const foot=crop?.[3]??null,keep=foot===null?'':'50% '+foot+'%';if((portrait.style.objectPosition??'')!==keep)portrait.style.objectPosition=keep;
  if(!crop)return;
  // The place on the painting is brought to the middle, above the words, as far as the picture reaches past the edges. A wide screen shows
  // less of its foot (v03.css object-position 4%).
  const w=layer.clientWidth||16,h=layer.clientHeight||9,tall=Math.max(1,w*9/16/h),wide=Math.max(1,h*16/9/w),zoom=crop[2];
  const x=(crop[0]-50)*wide+50,y=crop[1]*tall-(tall-1)*(foot??(w/h>=1.9?4:50)),move=(at,to)=>Math.max(-(100-at)*(zoom-1),Math.min(at*(zoom-1),to-at));
  for(const [name,value] of [['x',x+'%'],['y',y+'%'],['dx',move(x,50)+'%'],['dy',move(y,40)+'%']])portrait.style.setProperty('--crop-'+name,value);portrait.style.setProperty('--crop',String(zoom));
 }
 function showArt(art,{hero=false,journal=false,crop=null}={}){
  if(!art){hideArt();return;}
  wantedCrop=crop;
  if(art===shownArt&&hero===shownHero&&journal===shownJournal&&!portrait.hidden){if(String(crop)!==String(shownCrop)){frameArt(crop);revealArt(hero,journal);}return;}
  const token=++artToken;clearArtFallback();
  if(!canAsyncDecode||decodedArts.has(art)){commitArt(art,hero,journal,token);return;}
  // Hide the previous speaker immediately so a stale bitmap never flashes in the new speaker's framing.
  // Cap the invisible probe wait so slow mobile connections move straight onto the portrait element
  // (where commitArt's complete===false guard still prevents stale-speaker flashes).
  shownArt=null;portrait.hidden=true;portrait.classList.remove('is-in');
  let committed=false;
  const reveal=()=>{if(committed||disposed||token!==artToken)return;committed=true;commitArt(art,hero,journal,token);};
  artFallbackTimer=setTimeout(reveal,350);artFallbackTimer?.unref?.();
  void warmArt(art).finally(reveal);
 }
 function mark(){
  [...menu.children].forEach((node,i)=>{node.classList.toggle('is-selected',i===chosen);if(i===chosen)node.setAttribute('aria-current','true');else node.removeAttribute('aria-current');});
  if(menu.classList.contains('is-keyed'))menu.children[chosen]?.focus?.({preventScroll:true});
 }
 // Closing waits until just before the next paint (2026-11-26, user: talk → lines → the
 // choices again flickered). A play() or choose() started before then, as a caller does
 // right after a pick or the last line, keeps the window up: no hide, the same picture
 // (not set again), no entrance of the box. Anything else (a shop panel) sees it closed in
 // the same frame. cancel() and dispose() close at once.
 let closing=null;
 const hideNow=()=>{paintFx.show(null);closing?.();closing=null;layer.hidden=true;layer.classList.remove('is-title');talking(false);hideArt();};
 function close(){closing?.();closing=later(()=>{closing=null;if(!lines&&!choices)hideNow();});}
 // Returns true when the window was still up (a continuation).
 function reopen(){const kept=!!closing&&!layer.hidden;closing?.();closing=null;layer.hidden=false;talking(true);return kept;}
 function settle(at,{now:immediate=false,event=null}={}){
  if(!choices||(at!=null&&(now()<armedAt||held(event))))return;
  const done=pick,value=at==null?null:choices[at]?.id??null;
  typewriter.stop();choices=null;pick=null;menu.hidden=true;menu.replaceChildren();next.hidden=false;text.hidden=false;box.classList.remove('is-choosing');
  if(immediate)hideNow();else close();done?.(value);
 }
 // While someone speaks the play HUD steps back (CSS reads this flag).
 // A line may ask for another picture of its speaker (chapter 2: the saint before her fall).
 const faceOf=line=>faces?(line.face?faceFor(line.face):null)??portraitFor(line.who):null;
 const talking=on=>{const data=doc.documentElement?.dataset;if(!data)return;if(on)data.v03Talk='';else delete data.v03Talk;};
 // The prologue of chapter 2 goes on by itself: `auto` seconds after the whole line stands there, counted only while its picture is up. A press is quicker, as everywhere.
 function goOn(line,mine){
  clearTimeout(auto);auto=null;const seconds=line.cue?.auto;if(!(seconds>0))return;let left=seconds*1000;
  const tick=()=>{auto=null;if(mine!==writing||lines?.[index]!==line||away)return;if(running()&&(left-=AUTO_MS)<=0){step();return;}auto=setTimeout(tick,AUTO_MS);};auto=setTimeout(tick,AUTO_MS);
 }
 function show(enter=true){
  const line=lines[index];shownAt=now();who.textContent=line.who?(line.fx==='black'?speaker(line.who).split(' · ').at(-1):speaker(line.who)):'';who.hidden=!line.who;said.textContent=line.text;
  // is-written: the line stands whole (the sign of a caption that goes on comes up then, v03.css).
  const mine=++writing;layer.classList.remove('is-written');layer.classList.toggle('is-title',line.cue?.title===1);const typed=typewriter.start(text,line.text,{who:line.who??null});/* the chapter's name is not typed */if(line.cue?.title===1)typewriter.complete();void Promise.resolve(typed).then(()=>{if(mine===writing&&lines){layer.classList.add('is-written');goOn(line,mine);}});
 
  text.scrollTop=0;
  box.classList.toggle('is-self',line.who==='나'||line.self===true);
  const hero=line.who==='나'&&!line.illustration,journal=!!line.illustration;
  showArt(line.illustration??faceOf(line),{hero,journal,crop:journal?line.crop??null:null});paintFx.show(journal?line.fx??null:null);
  next.textContent=t(index===lines.length-1?'dialogue.close':'dialogue.next');setHint('E '+next.textContent);
  if(enter){box.classList.remove('is-in');void box.offsetWidth;box.classList.add('is-in');}
  // Each line as it shows (story.js: a cut sets its shot by it, elena-fight.js).
  try{onLine?.(index,line,lines.length);}catch(error){console.warn('[Dialogue] line hook',error);}
 }
 // A line whose cue has `before` ({seconds, …}): nothing is written for so long, and what stands before it is seen alone (stage-director.js);
 // then its painting comes up softly. A press after the first second goes on at once.
 let away=null;const LOOK=1000;
 function wait(before){
  // Nobody there to show it: the line at once.
  // (onBefore gives true, or a function that says whether the picture is to be seen yet: the words wait for it, some seconds at most)
  let up=false;try{up=onBefore(before);}catch(error){console.warn('[Dialogue] picture before a line',error);}if(up!==true&&typeof up!=='function'){show();return;}
  const mine={at:now(),timer:null,more:0};away=mine;typewriter.stop();layer.classList.add('is-away');paintFx.show(null);hideArt();
  const due=()=>{if(away!==mine)return;if(typeof up==='function'&&!up()&&++mine.more<=50){mine.timer=setTimeout(due,120);return;}arrive(true);};mine.timer=setTimeout(due,before.seconds*1000);
 }
 function arrive(softly){if(!away)return;clearTimeout(away.timer);away=null;layer.classList.remove('is-away');if(!lines)return;layer.classList.toggle('is-soft',softly);show();}
 function step(event){
  if(!lines)return;
  if(away){if(now()-away.at>=LOOK&&!held(event))arrive(true);return;}
  if(typewriter.complete())return;
  if(held(event))return;
  if(++index<lines.length){layer.classList.remove('is-soft');const before=lines[index].cue?.before;if(before&&onBefore)wait(before);else show();return;}
  over();
 }
 function over(){if(away){clearTimeout(away.timer);away=null;}clearTimeout(auto);auto=null;layer.classList.remove('is-away','is-soft');/* is-title stays: it goes out where it stood, the next line (show) or hideNow takes it off */typewriter.stop();const done=finish,played=lines;lines=null;finish=null;close();done?.(played);}
 next.addEventListener('click',event=>step(event));
 // Touching anywhere on the box advances too (thumb-friendly on phones); the
 // button keeps its own click, so one tap never advances twice.
 // While the choices are up a tap there only completes the greeting; only a button picks.
 box.addEventListener('click',event=>{if(choices){if(!menu.contains(event.target))typewriter.complete();return;}if(!next.contains(event.target))step(event);});
 // Anywhere else on the screen as well, the speaker's picture included (user, 2026-11-21).
 layer.addEventListener('click',event=>{if(box.contains(event.target))return;if(choices){typewriter.complete();return;}step(event);});
 const onKey=event=>{
  if(choices){
   const code=event.code,last=choices.length-1;
   // The first key used on a touch screen shows the highlight (pick keys only show it).
   const keyed=menu.classList.contains('is-keyed'),move=/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(code);
   if(!keyed&&(move||code==='Enter'||code==='Space'||code==='KeyE')){menu.classList.add('is-keyed');if(!move){event.preventDefault();event.stopImmediatePropagation();return;}}
   if(code==='KeyA'||code==='ArrowLeft'||code==='KeyW'||code==='ArrowUp'){chosen=Math.max(0,chosen-1);mark();}
   else if(code==='KeyD'||code==='ArrowRight'||code==='KeyS'||code==='ArrowDown'){chosen=Math.min(last,chosen+1);mark();}
   // While the greeting is still typing the first press shows it whole, as on any line.
   else if(code==='Enter'||code==='Space'||code==='KeyE'){if(event.repeat)return;if(!typewriter.complete())settle(chosen,{event});}
   else if(code==='Escape'){if(allowEscape)settle(last,{event});}
   else return;
   event.preventDefault();event.stopImmediatePropagation();return;
  }
  if(!lines||event.repeat)return;
  // Stop every other listener too: the key that closes the last line must not
  // reach the story's own E handler and reopen the conversation.
  if(event.code==='Enter'||event.code==='Space'||event.code==='KeyE'){event.preventDefault();event.stopImmediatePropagation();step(event);}
 };
 doc.addEventListener('keydown',onKey,true);
 const openStats={opens:0,lastMs:0,maxMs:0,over16ms:0,recent:[]};
 const recordOpen=(kind,started)=>{
  const ms=Math.max(0,Math.round((now()-started)*100)/100);
  openStats.opens++;openStats.lastMs=ms;if(ms>openStats.maxMs)openStats.maxMs=ms;
  if(ms>=16)openStats.over16ms++;
  openStats.recent.push({kind,ms});if(openStats.recent.length>12)openStats.recent.shift();
  onOpenMeasure?.(ms,kind);
 };
 return {
  element:layer,
  warm,
  inspectOpen(){return {opens:openStats.opens,lastMs:openStats.lastMs,maxMs:openStats.maxMs,over16ms:openStats.over16ms,recent:openStats.recent.map(entry=>({...entry}))};},
  get open(){return lines!==null||choices!==null;},
  // Resolves with the played lines when the last one is dismissed.
  play(script){
   if(lines||choices||!Array.isArray(script)||!script.length)return Promise.resolve(null);
   const openStart=now();
   if(canAsyncDecode){
    for(const line of script)void warmArt(line.illustration??faceOf(line));
   }
   lines=script;index=0;blip?.prime?.();const kept=reopen();show(!kept);next.focus?.({preventScroll:true});
   recordOpen('play',openStart);
   return new Promise(resolve=>{finish=resolve;});
  },
  // The talk is over now, as if its last line had been dismissed (a scene seen before, scene-skip.js). False when none is on.
  pass(){if(!lines)return false;over();return true;},
  // options: [{id,label,mark?}]. line: what the speaker says above the choices (typed like
  // any line; none leaves only the name). Resolves with the picked id (null when cancelled).
  // selected: the entry highlighted first (story: the one after what was just done, U22).
  choose(options,{who:name=null,line=null,selected=0,escapeCloses=true}={}){
   if(lines||choices||!Array.isArray(options)||!options.length)return Promise.resolve(null);
   const openStart=now();
   choices=options;allowEscape=escapeCloses!==false;chosen=Math.max(0,Math.min(options.length-1,selected|0));armedAt=now()+CHOICE_ARM_MS;shownAt=now();blip?.prime?.();const kept=reopen();
   who.textContent=name?speaker(name):'';who.hidden=!name;next.hidden=true;box.classList.add('is-choosing');
   if(line){text.hidden=false;said.textContent=line;typewriter.start(text,line,{who:name});text.scrollTop=0;}
   else{typewriter.stop();said.textContent='';text.textContent='';text.hidden=true;}
   box.classList.remove('is-self');showArt(faces?portraitFor(name):null,{hero:false,journal:false});
   menu.replaceChildren(...options.map((option,i)=>{
    const entry=doc.createElement('button');entry.type='button';entry.className='v03-dialogue-choice';entry.setAttribute('role','menuitem');entry.textContent=option.label;
    if(option.mark)entry.dataset.mark='';
    entry.addEventListener('click',event=>{event.stopPropagation();settle(i,{event});});
    entry.addEventListener('pointerenter',()=>{if(choices&&chosen!==i){chosen=i;mark();}});
    return entry;
   }));
   menu.classList.toggle('is-keyed',!coarse());setHint('WASD '+t('talk.hint.move')+' · E '+t('talk.hint.pick'));
   menu.hidden=false;mark();
   if(!kept){box.classList.remove('is-in');void box.offsetWidth;box.classList.add('is-in');}
   recordOpen('choose',openStart);
   return new Promise(resolve=>{pick=resolve;});
  },
  cancel(){
   if(choices){settle(null,{now:true});return;}
   if(!lines){if(closing)hideNow();return;}
   if(away){clearTimeout(away.timer);away=null;}layer.classList.remove('is-away','is-soft');typewriter.stop();clearTimeout(auto);auto=null;layer.classList.remove('is-title');const done=finish;lines=null;finish=null;hideNow();done?.(null);
  },
  dispose(){disposed=true;clearArtFallback();for(const id of warmTimers)clearTimeout(id);warmTimers.clear();decodedArts.clear();warmedImages.clear();warmingPromises.clear();this.cancel();closing?.();closing=null;doc.removeEventListener('keydown',onKey,true);layer.remove();},
 };
}
