// Prologue: the dream. It opens on the cosmic cut (00, 'the table of fate'):
// tight on the warrior in the square, then drawing back and up to the vast
// figure with fork and cloche over the village. The cloche's shadow sweeps
// down into five painted memories, each drifting into view under a dark veil.
// After "Find that child." the cosmic cut stabs back for a heartbeat, rushes
// at the fork, whites out, and the warrior wakes: the black lids open on the
// live scene (about 36 seconds, skippable).
// The interface (play → Promise, release, cover, cancel) is unchanged.
import {language,t} from './i18n.js';
import {createTypewriter,typingMs,typewriterEnabled} from './typewriter.js';
import {createTextBlip} from './text-blip.js';
import {holding,trustedInput} from './dialogue-hold.js';
const art=name=>new URL(`./prologue/${name}.webp`,import.meta.url).href;
// 00 is no longer the loading cover: its first sight is the dream's entrance.
export const PROLOGUE_COVER=art('00');
export const INTRO=Object.freeze({image:PROLOGUE_COVER,seconds:8.6,lines:[{key:'opening.intro.0',at:.9,until:4.0},{key:'opening.intro.1',at:4.6,until:8.2}]});
export const WAKE_SECONDS=1.3;
export const FADE_SECONDS=1.4;
export const DREAM_BEATS=Object.freeze([
 {seconds:3.6,tone:'warm',key:'opening.0',image:art('01'),drift:'in-left'},
 {seconds:3.6,tone:'day',key:'opening.1',image:art('02'),drift:'in-up'},
 {seconds:3.4,tone:'alarm',key:'opening.2',image:art('03'),drift:'rush'},
 {seconds:3.4,tone:'void',key:'opening.3',image:art('04'),drift:'down'},
 {seconds:3.4,tone:'voice',key:'opening.4',image:art('05'),drift:'breathe'},
]);
// Real running time: opening pause + every caption's hold and fade-out.
export const dreamSeconds=()=>.5+INTRO.seconds+FADE_SECONDS+DREAM_BEATS.reduce((sum,beat)=>sum+beat.seconds+FADE_SECONDS,0)+WAKE_SECONDS;
const MOTES=14;
// Captions: 60 ms a character (talk is 25), starting once the line is up. A letter is less than a syllable: at 60 ms each the dream took 63 s in English
// and 62 in Vietnamese, ten more than in Korean, and its narration had long ended while the line was still being written. At this pace it is 54 in both.
export const TYPE_PACE=2.4,TYPE_PACE_LETTERS=1.5,TYPE_DELAY_MS=450;
export const captionPace=(lang=language())=>lang==='en'||lang==='vi'?TYPE_PACE_LETTERS:TYPE_PACE;
// 2026-11-28 user: a skip still shows the dream's last words ("그 아이를 찾아라", the last beat),
// typed at the caption pace and kept 2 s once whole; taps cannot hurry or cut it.
export const FINAL_HOLD_MS=2000;
// Narration (prologue-voice.js, 2026-12-02): a line starts this long after its caption (its first word lands as the
// typing begins) and the caption stays at least this long after the last word.
export const VOICE_DELAY_S=.3,VOICE_TAIL_MS=350;
// The wait after the dream (skipped or not) for the wagon, the driver and the first wolf
// (2026-11-28, user: no "preparing" sentence, only a progress bar). Steps come from the
// shell (progress(done,total)); inside a step the bar eases toward the next one so it never
// stands still. The way back to the title appears only if the wait runs long.
export const PREP_CREEP_MS=2500,PREP_BACK_AFTER_MS=10000,PREP_TICK_MS=250;
// Captions type out (typewriter.js). A caption's hold starts only once it is
// fully shown; a tap, click, Enter or Space on the dream shows it at once.
export function createOpening({doc,mount=doc.body,flat=false,onCut=()=>{},wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),blip=createTextBlip({view:doc.defaultView??globalThis}),voice=null,mute={on:false},typewriter=createTypewriter({doc,onChar:(ch,count,who)=>{if(!mute.on)blip?.onChar(ch,count,who);}}),typing=()=>typewriterEnabled(doc.defaultView??globalThis),now=()=>doc.defaultView?.performance?.now?.()??Date.now(),trusted=trustedInput,every=(fn,ms)=>{const id=setInterval(fn,ms);id?.unref?.();return ()=>clearInterval(id);}}){
 // Use the same resolution for the cover, reveal, preloads and final flash.
 const wide=!flat&&doc.defaultView?.matchMedia?.('(min-width: 1100px) and (pointer: fine)')?.matches;
 const introImage=wide?art('00-hd'):INTRO.image;
 const layer=doc.createElement('section');layer.className='v03-opening';layer.hidden=true;layer.dataset.v03Layer='opening';layer.setAttribute('aria-live','polite');
 // The same two planes display and preload cuts. Only the rich composition
 // adds a second, blurred drawing of the visible painting.
 const planes=[0,1].map(()=>{
  const plane=doc.createElement('div');plane.className='v03-opening-plane';
  const sharp=doc.createElement('img');sharp.className='v03-opening-art';sharp.alt='';sharp.decoding='async';plane.append(sharp);
  const haze=flat?null:doc.createElement('div');
  if(haze){haze.className='v03-opening-haze';plane.append(haze);}
  return {plane,sharp,haze};
 });
 const veil=doc.createElement('div');veil.className='v03-opening-veil';
 const motes=doc.createElement('div');motes.className='v03-opening-motes';
 for(let i=0;i<MOTES;i++){const mote=doc.createElement('i');mote.style.setProperty('--x',`${(i*61)%100}%`);mote.style.setProperty('--d',`${7+(i*37)%9}s`);mote.style.setProperty('--delay',`${-((i*53)%11)}s`);mote.style.setProperty('--s',`${2+(i*29)%4}px`);motes.append(mote);}
 const glow=doc.createElement('div');glow.className='v03-opening-glow';
 const line=doc.createElement('p');line.className='v03-opening-line';line.setAttribute('aria-hidden','true');
 const said=doc.createElement('span');said.className='v03-sr-only';
 const skip=doc.createElement('button');skip.type='button';skip.className='v03-opening-skip';
 // Dream frame (blurred, doubled rim), the cloche's shadow, the wake flash and the lids.
 const rim=doc.createElement('div');rim.className='v03-opening-rim';
 const shade=doc.createElement('div');shade.className='v03-opening-shade';
 const flash=doc.createElement('div');flash.className='v03-opening-flash';
 const lids=[0,1].map(i=>{const lid=doc.createElement('div');lid.className='v03-opening-lid '+(i?'is-low':'is-high');return lid;});
 // Out-of-focus world behind the opening lids (a backdrop blur inside this
 // layer: filtering the game canvas itself let it paint over the lids).
 const focus=doc.createElement('div');focus.className='v03-opening-focus';
 layer.append(...planes.map(p=>p.plane),rim,veil,motes,glow,shade,line,said,flash,focus,...lids,skip);mount.append(layer);
 const prep=doc.createElement('div');prep.className='v03-opening-preparation';prep.hidden=true;
 const status=doc.createElement('p');status.setAttribute('role','status');
 const retry=doc.createElement('button'),back=doc.createElement('button');retry.type=back.type='button';
 // The bar (transform only, written when the whole percent changes). Its name is the old
 // sentence, for screen readers only.
 const bar=doc.createElement('div');bar.className='v03-opening-progress';bar.setAttribute('role','progressbar');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.hidden=true;
 const fill=doc.createElement('i');bar.append(fill);
 prep.append(bar,status,retry,back);layer.append(prep);
 let stepsDone=0,stepsTotal=1,stepAt=0,waitFrom=0,shownPct=-1,stopCreep=null,backLater=false;
 const paint=()=>{
  const at=now(),span=1/stepsTotal,base=Math.min(1,stepsDone*span);
  const ease=stepsDone>=stepsTotal?0:span*.9*(1-Math.exp(-Math.max(0,at-stepAt)/PREP_CREEP_MS));
  const pct=Math.max(0,Math.min(100,Math.floor((base+ease)*100)));
  if(pct!==shownPct){shownPct=pct;fill.style.transform=`scaleX(${pct/100})`;bar.setAttribute('aria-valuenow',String(pct));}
  if(backLater&&at-waitFrom>=PREP_BACK_AFTER_MS){backLater=false;back.hidden=false;}
 };
 const endCreep=()=>{stopCreep?.();stopCreep=null;backLater=false;};
 const hidePrep=()=>{endCreep();prep.hidden=true;bar.hidden=true;retry.onclick=back.onclick=null;};
 let run=0,front=0,retireTimer;
 // How long a caption takes to type (0 when typing is off): the paintings
 // hold that much longer so a caption never outlives its picture.
 // The caption's line fades in first (v03.css, 0.5 s), then types at a
 // reading pace (2026-11-20, user: the first row was already there when the
 // line became visible and the second rattled out).
 const typeMs=key=>key&&typing()?TYPE_DELAY_MS+typingMs(t(key),captionPace()):0;
 // A tap (or Enter/Space) while a caption types shows all of it; the next one
 // moves on to the next caption without waiting out its hold (user, 2026-11-21).
 let advance=false,shownAt=-Infinity;
 let locked=false;
 const hurry=event=>{if(layer.hidden||locked||skip.contains(event.target))return;if(event.type==='keydown'&&event.code!=='Enter'&&event.code!=='Space')return;if(event.type==='keydown'&&event.repeat)return;if(!typewriter.complete()){if(trusted(event)&&holding(shownAt,now()))return;advance=true;}};
 layer.addEventListener('click',hurry);
 function setPicture(p,url){
  if(url){if(p.sharp.getAttribute('src')!==url)p.sharp.setAttribute('src',url);}
  else p.sharp.removeAttribute('src');
 }
 const show=(beat,following)=>{
  clearTimeout(retireTimer);
  const next=planes[front=1-front],prev=planes[1-front];
  setPicture(next,beat.image);
  if(next.haze)next.haze.style.backgroundImage=`url("${beat.image}")`;
  next.plane.dataset.drift=beat.drift;next.plane.style.setProperty('--hold',`${beat.seconds+FADE_SECONDS*2}s`);
  next.plane.classList.remove('is-in');void next.plane.offsetWidth;next.plane.classList.add('is-in');prev.plane.classList.remove('is-in');
  // The outgoing plane becomes the next cut's preload slot after its 1.6s fade.
  // At most two distinct paintings are referenced, including rapid skips.
  const recycle=()=>{if(prev.haze)prev.haze.style.backgroundImage='';setPicture(prev,following);};
  if(prev.sharp.hasAttribute('src'))retireTimer=setTimeout(recycle,1650);else recycle();
 };
 const clear=()=>{for(const p of planes)p.plane.classList.remove('is-in');};
 // U31 (2026-11-29): continuing a record covered the swap in plain black. The game's own loading
 // card (with its picture and percent) sits under this layer and stayed hidden for the whole trip
 // to the record's map. A resuming cover steps aside while that card is up (v03.css
 // html[data-loading] .v03-opening[data-resume]) and says what it waits for after a moment.
 const waiting=on=>{if(on){layer.dataset.resume='';layer.dataset.wait=t('opening.resuming');}else{delete layer.dataset.resume;delete layer.dataset.wait;}};
 const dropPictures=()=>{clearTimeout(retireTimer);clear();for(const p of planes){setPicture(p,null);if(p.haze)p.haze.style.backgroundImage='';}};
 return {
  element:layer,
  // The wait after the dream. Loading: the bar only (the way back after a long wait).
  // failed: the sentence with retry and back. hold: the wait is over but the scene is
  // still starting; a bar already up stays (without buttons) until release(). Nothing: hidden.
  preparation({failed=false,onRetry=null,onBack,hold=false}={}){
   if(hold&&!onBack){
    if(prep.hidden)return;
    retry.hidden=back.hidden=true;retry.onclick=back.onclick=null;backLater=false;status.hidden=true;return;
   }
   skip.hidden=!!onBack;
   if(!onBack){hidePrep();return;}
   const fresh=prep.hidden;prep.hidden=false;
   retry.onclick=onRetry;back.onclick=onBack;
   retry.textContent=t('opening.castRetry');back.textContent=t('settings.toTitle');
   if(failed){
    endCreep();bar.hidden=true;status.hidden=false;status.textContent=t('opening.castFailed');retry.hidden=false;back.hidden=false;return;
   }
   status.hidden=true;status.textContent='';retry.hidden=true;
   bar.hidden=false;bar.setAttribute('aria-label',t('opening.castLoading'));
   if(fresh||bar.dataset.shown!=='1'){waitFrom=now();back.hidden=true;backLater=true;}
   bar.dataset.shown='1';stepAt=Math.max(stepAt,waitFrom);
   paint();stopCreep??=every(paint,PREP_TICK_MS);
  },
  // done of total waiting steps are finished (the shell reports them as they end).
  progress(done,total=stepsTotal){
   const count=Math.max(1,total|0),value=Math.max(0,Math.min(count,done|0));
   if(count!==stepsTotal||value!==stepsDone){stepsTotal=count;stepsDone=value;stepAt=now();}
   if(!bar.hidden)paint();
  },
  get progressValue(){return shownPct;},
  get active(){return !layer.hidden;},
  // Resolves 'done' or 'skipped'. The layer stays black until release().
  async play(){
   const id=++run;let skipped=false,onFinal=false,finalTyped=null,finalShownAt=null,finalHeld=false,spokenUntil=0;
   // On the last beat a skip lets its caption finish typing (the line is kept below), and its narration finish too.
   const onSkip=()=>{if(skipped)return;skipped=true;skip.hidden=true;if(!onFinal){typewriter.stop();voice?.stop?.();}};
   // The narration of the chosen language, if it has one (decoded at the title; asked again here in case it was not).
   mute.on=false;try{void voice?.prepare?.();}catch{/* narration is optional */}
   skip.addEventListener('click',onSkip);doc.addEventListener('keydown',hurry);
   // The blip's audio starts now, so it runs by the first caption's first character.
   blip?.prime?.();
   skip.textContent=t('opening.skip');layer.hidden=false;layer.classList.remove('is-releasing','is-flash','is-white','is-shading');delete layer.dataset.woke;line.textContent='';said.textContent='';
   // hold: a caption's reading time, cut short by the second tap. pause: fades and the wake, never cut.
   const hold=async ms=>{for(let left=ms;left>0&&!skipped&&!advance&&id===run;left-=100)await wait(Math.min(100,left));};
   const pause=async ms=>{for(let left=ms;left>0&&!skipped&&id===run;left-=100)await wait(Math.min(100,left));};
   // fixed: neither a skip nor a tap shortens it (the last words after a skip).
   const fixed=async ms=>{for(let left=ms;left>0&&id===run;left-=100)await wait(Math.min(100,left));};
   const last=DREAM_BEATS[DREAM_BEATS.length-1];
   // Types the caption; resolves when it is fully shown (or skipped).
   // A caption with narration is read aloud instead of ticking: the line starts with it. After a skip only the last
   // words are read (user, 2026-12-02 17:36: they are heard even when the dream is skipped).
   const speak=key=>{spokenUntil=0;mute.on=false;if(!key||!voice||(skipped&&key!==last.key))return;let ms=0;try{ms=voice.play(key,VOICE_DELAY_S)||0;}catch{ms=0;}if(ms>0){spokenUntil=now()+ms;mute.on=true;}};
   const spoken=()=>spokenUntil?spokenUntil-now()+VOICE_TAIL_MS:0;
   // A caption's reading time: its own hold, or until the narration has been said. A tap that passes the caption
   // (or a skip) ends the line being read; keep: the last words are not cut.
   const read=async(ms,keep=false)=>{await hold(Math.max(ms,spoken()));if(!keep&&(advance||skipped))voice?.stop?.();};
   const voiced=key=>{const seconds=voice?.seconds?.(key)||0;return seconds?VOICE_DELAY_S+seconds+VOICE_TAIL_MS/1000:0;};
   const caption=key=>{advance=false;shownAt=now();speak(key);const text=key?t(key):'';said.textContent=text;const typed=typewriter.start(line,text,{who:null,pace:captionPace(),delay:key?TYPE_DELAY_MS:0});line.classList.remove('is-in');if(key){void line.offsetWidth;line.classList.add('is-in');}return typed;};
   try{
    setPicture(planes[1-front],introImage);
    await wait(500);
    // 1. The entrance: the table of fate, revealed from the warrior upward.
    if(!skipped&&id===run){
     onCut('intro');layer.dataset.tone='cosmic';layer.dataset.dream='1';show({image:introImage,drift:'reveal',seconds:INTRO.seconds-FADE_SECONDS*2+INTRO.lines.reduce((sum,row)=>sum+typeMs(row.key),0)/1000},DREAM_BEATS[0].image);
     let clock=0;
     for(const row of INTRO.lines){await hold((row.at-clock)*1000);if(skipped||id!==run)break;await caption(row.key);await read((row.until-row.at)*1000);line.classList.remove('is-in');clock=row.until;}
     await hold((INTRO.seconds-clock)*1000);
     // The cloche's shadow falls over the village, into the memories.
     if(!skipped&&id===run){layer.classList.add('is-shading');await pause(FADE_SECONDS*1000);}
    }
    for(const [index,beat] of DREAM_BEATS.entries()){
     if(skipped||id!==run)break;
     onCut(beat.tone);layer.dataset.tone=beat.tone;show({...beat,seconds:Math.max(beat.seconds+typeMs(beat.key)/1000,voiced(beat.key))},DREAM_BEATS[index+1]?.image??introImage);layer.classList.remove('is-shading');
     if(beat===last){onFinal=true;locked=true;finalTyped=caption(beat.key);await finalTyped;finalShownAt=now();}
     else await caption(beat.key);
     // Poll in short steps so a skip never waits for a whole caption.
     await read(beat.seconds*1000,beat===last);
     if(beat===last&&!skipped)finalHeld=true;
     line.classList.remove('is-in');
     await pause(FADE_SECONDS*1000);
    }
    // A skip: the last words still appear at their own pace and stay FINAL_HOLD_MS once whole.
    if(skipped&&id===run&&!finalHeld){
     locked=true;
     if(!onFinal){
      onFinal=true;onCut(last.tone);layer.dataset.tone=last.tone;layer.classList.remove('is-shading');
      show({...last,seconds:Math.max((FINAL_HOLD_MS+typeMs(last.key))/1000,voiced(last.key))},introImage);
      finalTyped=caption(last.key);
     }
     await finalTyped;finalShownAt??=now();
     if(id===run)await fixed(Math.max(0,FINAL_HOLD_MS-(now()-finalShownAt),spoken()));
     if(id===run)line.classList.remove('is-in');
    }
    // 2. The wake: the table stabs back, rushes at the fork, whites out.
    if(!skipped&&id===run){
     onCut('wake');layer.dataset.tone='wake';show({image:introImage,drift:'fork',seconds:1});
     await pause(450);
     if(!skipped&&id===run){layer.classList.add('is-flash');await pause(380);}
     if(!skipped&&id===run){clear();layer.classList.add('is-white');await pause(WAKE_SECONDS*1000-830);}
     // The white stays up: release() dissolves it into the scene.
     if(!skipped&&id===run)layer.dataset.woke='1';
    }
   }finally{
    skip.removeEventListener('click',onSkip);locked=false;
    if(id===run){mute.on=false;voice?.release?.();typewriter.stop();doc.removeEventListener('keydown',hurry);line.textContent='';said.textContent='';line.classList.remove('is-in');layer.classList.remove('is-shading');}
   }
   if(skipped&&id===run)layer.dataset.woke='1';
   return skipped?'skipped':'done';
  },
  // True while the opaque black stage fully hides the 3D scene (not while it
  // fades or opens like eyelids onto the world).
  get covering(){return !layer.hidden&&!layer.classList.contains('is-releasing')&&!layer.classList.contains('is-waking')&&layer.dataset.woke!=='1';},
  // Fades the stage away to reveal the game.
  async release(){
   if(layer.hidden)return;
   // One cross-fade for every case (v03.css: 1.3 s after the dream, 0.85 s
   // for a plain cover). Before 2026-11-20 the dream ended on black that
   // dimmed and brightened like eyes opening.
   const id=run;
   layer.classList.add('is-releasing');await wait(layer.dataset.woke==='1'?1350:900);
   if(id!==run)return;
   layer.hidden=true;layer.classList.remove('is-releasing','is-flash','is-white','is-shading');delete layer.dataset.woke;delete layer.dataset.tone;delete layer.dataset.dream;waiting(false);dropPictures();hidePrep();delete bar.dataset.shown;skip.hidden=false;
  },
  // Shows the black stage without captions (used to hide a stage swap).
  // art: keep the prologue cover painting up (new game, before the dream).
  cover({art=false,resuming=false}={}){run++;mute.on=false;voice?.stop?.(0);typewriter.stop();doc.removeEventListener('keydown',hurry);layer.classList.remove('is-releasing','is-flash','is-white','is-shading');delete layer.dataset.woke;delete layer.dataset.tone;delete layer.dataset.dream;waiting(resuming);line.textContent='';said.textContent='';dropPictures();layer.hidden=false;if(art)show({image:introImage,drift:'breathe',seconds:30});},
  cancel(){run++;mute.on=false;voice?.stop?.(0);voice?.release?.();typewriter.stop();doc.removeEventListener('keydown',hurry);dropPictures();hidePrep();delete bar.dataset.shown;waiting(false);layer.hidden=true;},
  dispose(){this.cancel();layer.removeEventListener('click',hurry);layer.remove();},
 };
}
