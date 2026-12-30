// In-game 0.3 HUD pieces: quest tracker, coaching hint, interaction prompt and
import {t} from './i18n.js';
import {reducedMotion} from './accessibility.js';
import {createInteractButton} from './interact-button.js';
import {releaseFocusAfterPointer} from './hud-focus.js';
import {createQuestPager,writeStep} from './quest-pages.js';
import {createBalloon,toneOf,REACH,TAIL} from './speech-balloon.js';
// a short banner. Text nodes are written only when their value changes.
// The focus-line picture: FOCUS_LINES wedges with their points toward the
// middle, in a fixed pseudo-random order (the same picture every visit).
// k: distance from the middle as a share of the way to the screen's edge.
const FOCUS_LINES=84;
// Seconds of calm after a fight before the folded quest panel opens again (setCombat).
export const COMBAT_CALM=1.6;
export function paintFocus(canvas){
 const ctx=canvas.getContext?.('2d');if(!ctx)return false;
 const w=canvas.width,h=canvas.height,cx=w/2,cy=h/2;let seed=20261120;
 const rand=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
 ctx.clearRect(0,0,w,h);
 for(let i=0;i<FOCUS_LINES;i++){
  const angle=(i+rand()*.9)/FOCUS_LINES*Math.PI*2,half=.0025+rand()*rand()*.016,tip=.6+rand()*.34,out=1.7;
  const ax=Math.cos(angle),ay=Math.sin(angle),bx=Math.cos(angle-half),by=Math.sin(angle-half),dx=Math.cos(angle+half),dy=Math.sin(angle+half);
  ctx.fillStyle='rgba(255,244,214,'+(.45+rand()*.5).toFixed(2)+')';
  ctx.beginPath();ctx.moveTo(cx+ax*cx*tip,cy+ay*cy*tip);ctx.lineTo(cx+bx*cx*out,cy+by*cy*out);ctx.lineTo(cx+dx*cx*out,cy+dy*cy*out);ctx.closePath();ctx.fill();
 }
 return true;
}
export function createPlayHud({doc,mount=doc.body,onInteract=()=>{},onQuestPage=()=>{},now=null}){
 const make=(tag,className)=>{const node=doc.createElement(tag);node.className=className;return node;};
 const root=make('div','v03-hud');root.dataset.v03Hud='';
 const quest=make('section','v03-quest'),kicker=make('small','v03-quest-kicker'),title=make('strong','v03-quest-title'),objective=make('p','v03-quest-objective'),aside=make('p','v03-quest-aside');aside.hidden=true;
 kicker.textContent=t('hud.main');quest.hidden=true;
 // Pages (2026-11-27): the main quest, then each accepted errand (quest-pages.js).
 const mainPage=make('div','is-main');mainPage.append(kicker,title,objective,aside);
 const pager=createQuestPager({doc,host:quest,mainPage,onPage:id=>onQuestPage(id)});
 // Why the target ahead does not open (a fight holds it, setPrompt blocked): one line under
 // the objective, where the player looks for what to do next (2026-11-27 player review).
 const held=make('p','v03-quest-held');held.hidden=true;quest.append(held);
 // A finished chapter: the way on, under the objective (chapter-end.js).
 const onward=make('button','v03-quest-onward');onward.type='button';onward.dataset.ui='';onward.hidden=true;quest.append(onward);let onOnward=null;onward.addEventListener('click',event=>{event.stopPropagation();onOnward?.();});
 // Two lines at most: what to do, then how (keys or touch control), each on one line.
 const hint=make('div','v03-hint'),hintWhat=make('strong','v03-hint-what'),hintHow=make('span','v03-hint-how');hint.append(hintWhat,hintHow);hint.hidden=true;
 // Interaction plate: key cap · name · action. The whole plate is the touch target.
 const prompt=make('button','v03-prompt');prompt.type='button';prompt.hidden=true;
 const promptKey=make('span','v03-prompt-key'),promptMark=make('span','v03-prompt-mark'),promptName=make('strong','v03-prompt-name'),promptAction=make('span','v03-prompt-action');
 const promptText=make('span','v03-prompt-text');promptText.append(promptName,promptAction);prompt.append(promptKey,promptText,promptMark);
 const banner=make('div','v03-banner');banner.hidden=true;
 // The banner is one-shot: once its animation ends it is hidden, so hiding
 // and showing the HUD (map loading) cannot replay the last message.
 banner.addEventListener('animationend',()=>{banner.classList.remove('is-shown');banner.hidden=true;});
 // Top-centre lane (2026-11-29, U13~U19): this banner and the level-up banner
 // (reward-celebration.js, held through holdBanner) share the place above the hero,
 // so one waits for the other instead of covering it. A line stays longer the more
 // it says. One timer at most; it runs only while a line waits.
 // The place name on arrival takes the lane too, first (Astra 0020, 2026-11-29: on the first
 // village arrival LEVEL UP, the horse line and the place name showed at once).
 // Under the loading card (html[data-loading]), and behind a window, a talk or a told picture, the HUD is display:none and a CSS animation
 // there starts over when the card lifts, so a line shown under it was not seen. The lane is
 // busy while covered; lines wait. When the card lifts a waiting place name goes first and a
 // line not yet seen to its end (still not hidden) goes again after it; with no place name
 // waiting, a line still up holds the lane anew for its seconds.
 const COVERS=['data-loading','data-v03-window','data-v03-talk','data-v04-stage','data-v03-cinema'];
 const lane={until:0,queue:[],timer:null,seconds:0,holder:null,covered:false};
 const clock=now??(()=>doc.defaultView?.performance?.now?.()??Date.now());
 const bannerSeconds=text=>Math.min(6,Math.max(3.6,2.4+String(text).length*.06));
 const PLACE_SECONDS=4.2,COVER_RETRY=250,docEl=doc.documentElement;
 const isPlace=item=>!!(item&&typeof item==='object'&&'place' in item);
 const bannerText=item=>typeof item==='string'?item:item?.banner??null;
 function laneCovered(){
  let on=false;for(let i=0;i<COVERS.length&&!on;i++)on=docEl?.hasAttribute?.(COVERS[i])===true;
  if(on===lane.covered)return on;
  lane.covered=on;
  if(!on){
   const at=clock();
   if(lane.queue.length&&isPlace(lane.queue[0])){
    yieldBanner();if(!place.hidden){place.classList.remove('is-shown');place.hidden=true;}
    if(lane.holder!=='level')lane.until=at;
   }else{
    if(!banner.hidden)lane.until=Math.max(lane.until,at+lane.seconds*1000);
    if(!place.hidden)lane.until=Math.max(lane.until,at+PLACE_SECONDS*1000);
   }
   clearTimeout(lane.timer);lane.timer=null;laneSchedule();
  }
  return on;
 }
 // A place name goes first: a line still on screen (its animation has not ended) steps
 // back to right after it and plays again.
 function yieldBanner(){
  if(banner.hidden)return;
  const text=banner.textContent,tone=banner.dataset.tone||null;banner.classList.remove('is-shown');banner.hidden=true;
  const entry=tone?{banner:text,seconds:lane.seconds||null,tone}:text;
  if(text&&bannerText(lane.queue[0])!==text&&bannerText(lane.queue[1])!==text)lane.queue.splice(lane.queue.length&&isPlace(lane.queue[0])?1:0,0,entry);
 }
 function laneSchedule(){
  if(lane.timer!==null||!lane.queue.length)return;
  lane.timer=setTimeout(laneNext,lane.covered?COVER_RETRY:Math.max(0,lane.until-clock()));
 }
 function laneNext(){
  lane.timer=null;
  if(laneCovered()||clock()<lane.until){laneSchedule();return;}
  const next=lane.queue.shift();
  if(typeof next==='string')showBanner(next);
  else if(next&&'banner' in next)showBanner(next.banner,next.seconds,next.tone);
  else if(next){yieldBanner();showPlaceNow(next.place);}
 }
 function showPlaceNow(name){
  lane.until=clock()+PLACE_SECONDS*1000;lane.holder='place';
  placeName.textContent=name;place.hidden=false;place.classList.remove('is-shown');void place.offsetWidth;place.classList.add('is-shown');
  laneSchedule();
 }
 function showBanner(text,overrideSeconds=null,tone=null){
  const seconds=overrideSeconds>0?overrideSeconds:bannerSeconds(text);lane.until=clock()+seconds*1000;lane.holder='banner';
  if(!place.hidden){place.hidden=true;place.classList.remove('is-shown');}
  if(tone)banner.dataset.tone=tone;else delete banner.dataset.tone;
  banner.textContent=text;banner.hidden=false;
  if(lane.seconds!==seconds){lane.seconds=seconds;banner.style.animationDuration=seconds+'s';}
  banner.classList.remove('is-shown');void banner.offsetWidth;banner.classList.add('is-shown');
  laneSchedule();
 }
 // Cutscene subtitle: speaker + line, bottom centre.
 const caption=make('div','v03-caption'),captionWho=make('strong','v03-caption-who'),captionText=make('p','v03-caption-text');caption.append(captionWho,captionText);caption.hidden=true;
 // Title plus one body paragraph clamped to two lines (v03.css): a guide card stays within three lines.
 const tip=make('aside','v03-tip'),tipTitle=make('strong','v03-tip-title'),tipBody=make('p','v03-tip-body'),tipLead=make('span','v03-tip-lead'),tipText=make('span','v03-tip-text');
 // The control line and the explanation each hold one line (2026-11-23, user: a bright line running
 // straight into the dim one looked uneven). Copy is written to fit one line each.
 tipBody.append(tipLead,tipText);tip.append(tipTitle,tipBody);tip.hidden=true;
 // Its one-shot animation over, the card is gone (the lesson line it stood in for comes back, v03.css).
 tip.addEventListener('animationend',event=>{if(event.target!==tip)return;tip.classList.remove('is-shown');tip.hidden=true;});
 // A pulsing ring over the real game button a lesson is about (touch play).
 const ring=make('div','v03-ring');ring.hidden=true;
 // A speech bubble over a speaker in the world (the driver's shouts). One
 // element, reused; the story moves it with the speaker (transform only).
 const bubble=make('div','v03-bubble'),bubbleBox=make('div','v03-bubble-box'),bubbleBody=make('span','v03-bubble-body'),bubbleWho=make('span','v03-bubble-who'),balloon=createBalloon(doc);
 bubbleBox.append(balloon.element,bubbleBody,bubbleWho);bubble.append(bubbleBox);bubble.hidden=true;
 // Focus lines for the slow-motion beat (2026-11-20, user: light, a little
 // like a comic). One small canvas drawn once here, stretched over the screen:
 // wedges from the edge toward the middle, the middle left clear. Showing it
 // is a class: opacity and mirrored transforms only (v03.css), no frame work.
 const focus=make('canvas','v03-focus');focus.width=640;focus.height=360;focus.setAttribute('aria-hidden','true');paintFocus(focus);
 // The name of the place on arrival: one line between two ruled ornaments,
 // one-shot like the banner (opacity and transform only, v03.css).
 const place=make('div','v03-place'),placeName=make('strong','v03-place-name');place.append(make('i','v03-place-rule'),placeName,make('i','v03-place-rule'));place.hidden=true;
 place.addEventListener('animationend',event=>{if(event.target!==place)return;place.classList.remove('is-shown');place.hidden=true;});
 root.append(focus,quest,hint,banner,place,tip,prompt,ring,caption,bubble);mount.append(root);
 // Floating words in the world (2026-12-08, user: the dozing "..zzZZ" at his face, twice a nod). Two
 // reused spans, so a second puff does not cut the first; each runs its CSS drift once and hides.
 const puffs=[0,1].map(()=>{const el=make('span','v03-puff');el.hidden=true;root.append(el);return {el,timer:0};});let puffTurn=0;
 prompt.addEventListener('click',event=>{event.preventDefault();if(prompt.classList.contains('is-blocked'))return;onInteract();});
 // The prompt lives on <body> beside the game: a tap or click leaves no focus behind (hud-focus.js).
 const releasePrompt=releaseFocusAfterPointer(prompt);
 // Touch: the attack button stands in for the prompt while one can be acted on (interact-button.js).
 const interactButton=createInteractButton({doc,onInteract});
 const last={title:null,objective:null,hint:null,hintHow:null,prompt:null,ring:null,bubble:null,bubbleX:NaN,bubbleY:NaN,bubbleHalf:0,bubbleTall:0,bubbleTone:'say'};
 // The guide line in the middle of the screen (2026-11-30, user: what the player must do or why an
 // action failed is a yellow line at the centre, not a notice). It shows the step's lesson (setHint)
 // or, for a few seconds, a passing guide (guide()): a stamina shortfall, the first ride, no room for
 // the horse. shown: what is on screen; the DOM is written only when that changes.
 const shown={text:null,how:null};let guideText=null,guideTimer=0,guideKeepsHow=false;
 function paintHint(){
  const text=guideText??last.hint,how=guideText!=null&&!guideKeepsHow?null:last.hintHow;
  if(shown.text===text&&shown.how===how)return;
  const fresh=shown.text!==text;shown.text=text;shown.how=how;
  hint.hidden=!text;hintWhat.textContent=text??'';hintHow.textContent=text&&how?how:'';hintHow.hidden=!(text&&how);
  // The pop animates `scale` on its own: the line's place (its CSS transform) stays.
  if(text&&fresh&&!reducedMotion())try{hint.animate?.([{opacity:0,scale:.86},{opacity:1,scale:1.06,offset:.6},{opacity:1,scale:1}],{duration:420,easing:'ease-out'});}catch{}
 }
 // A line that broke leaves its box at the widest it may be: the balloon closes in on the words.
 const bubbleWords=doc.createRange?.()??null;
 function fitBubble(){
  bubbleBody.style.width='';if(!bubbleWords?.getBoundingClientRect||!view?.getComputedStyle)return;
  bubbleWords.selectNodeContents(bubbleBody);const words=bubbleWords.getBoundingClientRect().width,style=view.getComputedStyle(bubbleBody),room=parseFloat(style.paddingLeft)+parseFloat(style.paddingRight);
  if(words>0&&room>=0&&words+room+3<bubbleBody.offsetWidth)bubbleBody.style.width=Math.ceil(words+room+2)+'px';
 }
 // Steps from the bubble's place toward the screen's middle when the HUD covers it (U40).
 const BUBBLE_STEPS=16;
 // Combat (2026-11-27 player review, 844×390: health, stamina, the quest and hit numbers
 // crowded the left side in a fight). Engaged, the quest folds to its one objective line
 // and the page strip steps aside (v03.css "Combat HUD"). It folds at once and opens again
 // COMBAT_CALM seconds after the last foe lets go, so a fight between two foes does not
 // flicker. One attribute on <html>, written only when it changes.
 const combat={on:false,calm:0},html=doc.documentElement;
 // 0019 (Astra, 2026-11-29): on touch the lesson line sits just under the quest panel (at the top
 // centre it covered the wolf ahead of the hero). Where the panel ends is read only when it changes
 // size (ResizeObserver) or the window does, never in the frame, and written as --v03-quest-end on
 // the HUD only when it moves. A hidden panel leaves the CSS fallback.
 const view=doc.defaultView;let questEnd='';
 function placeUnderQuest(){
  const box=quest.hidden?null:quest.getBoundingClientRect?.(),next=box&&box.height>0?Math.round(box.bottom)+'px':'';
  if(next===questEnd)return;questEnd=next;
  // Also on <html>: the PC reward and pickup notices (in #app) sit under the panel (2026-11-30, user:
  // at the bottom left they covered the potion slots).
  for(const node of [root,html]){if(next)node.style.setProperty('--v03-quest-end',next);else node.style.removeProperty('--v03-quest-end');}
 }
 const questSize=view?.ResizeObserver?new view.ResizeObserver(placeUnderQuest):null;questSize?.observe(quest);
 const onResize=()=>{placeUnderQuest();if(last.ring)placeRing(last.ring);};
 view?.addEventListener?.('resize',onResize);
 function writeCombat(on){combat.on=on;if(on)html.dataset.v03Combat='';else delete html.dataset.v03Combat;if(!questSize)placeUnderQuest();}
 return {
  element:root,
  setQuest(nextTitle,nextObjective){
   if(last.title===nextTitle&&last.objective===nextObjective)return;
   const changedStep=last.objective!==null&&last.objective!==nextObjective;
   last.title=nextTitle;last.objective=nextObjective;quest.hidden=!nextTitle;kicker.textContent=t('hud.main');title.textContent=nextTitle??'';writeStep(objective,nextObjective);
   if(changedStep){quest.classList.remove('is-updated');void quest.offsetWidth;quest.classList.add('is-updated');}
   if(!questSize)placeUnderQuest();
  },
  // What may be done besides, one small line under the objective (chapter 2, the summer at the palisade); null: nothing.
  setAside(text){const next=text??'';if(aside.textContent===next)return;aside.textContent=next;aside.hidden=!next;if(!questSize)placeUnderQuest();},
  setOnward(label,act=null){onOnward=act;const next=label??'';if(onward.textContent!==next)onward.textContent=next;onward.hidden=!label;if(!questSize)placeUnderQuest();},
  // The errand pages ([{id,title,step,special?}]) in accepted order, null: none) and the page
  // shown (an errand id, null: main). Returns the page actually shown.
  setQuestPages(errands,page=null){const shown=pager.set(errands,page);if(!questSize)placeUnderQuest();return shown;},
  // A new errand was taken: the count line lights up, the page stays.
  pulseErrands(){pager.pulse();},
  get questPage(){return pager.page;},
  // Called every play frame: engaged (a foe is fighting the player), dt in seconds.
  setCombat(engaged,dt=0){
   if(engaged){combat.calm=COMBAT_CALM;if(!combat.on)writeCombat(true);return;}
   if(!combat.on)return;combat.calm-=dt;if(combat.calm<=0)writeCombat(false);
  },
  get combat(){return combat.on;},
  setCaption(value){
   // The prompt moves up out of a caption's way (v03.css).
   root.classList.toggle('has-caption',!!value);
   if(!value){caption.classList.remove('is-in');caption.hidden=true;return;}
   captionWho.textContent=value.who??'';captionWho.hidden=!value.who;captionText.textContent=value.text;caption.hidden=false;caption.classList.remove('is-in');void caption.offsetWidth;caption.classList.add('is-in');
  },
  // A new step pops in (scale + fade, compositor only). Called every frame:
  // two arguments, no joined string, DOM written only when either changes.
  setHint(text,how=null){
   if(last.hint===text&&last.hintHow===how)return;
   last.hint=text;last.hintHow=how;paintHint();
  },
  // A passing guide line for `seconds`; it stands over the lesson, which comes back after it.
  // A line break in text breaks the line on screen.
  // keepHow: the lesson's keys stay under the line (2026-12-08, user: the move keys came only after
  // "protect the driver" went away).
  guide(text,{seconds=2.8,keepHow=false}={}){
   if(text==null||text==='')return;
   clearTimeout(guideTimer);guideText=text;guideKeepsHow=keepHow;paintHint();
   // A line nobody could read, because a talk had the screen, stands again when the talk is over (2026-12-25).
   let unread=false;const done=()=>{
    if(doc.documentElement?.dataset?.v03Talk!==undefined){unread=true;guideTimer=setTimeout(done,300);return;}
    if(unread){unread=false;guideTimer=setTimeout(done,seconds*1000);return;}
    guideTimer=0;guideText=null;guideKeepsHow=false;paintHint();
   };
   guideTimer=setTimeout(done,seconds*1000);
  },
  // A word that drifts gently up from (x, y) in CSS pixels and fades (seconds), then hides.
  puff(text,x,y,{seconds=1.5,slow=false}={}){
   if(!text||!Number.isFinite(x)||!Number.isFinite(y))return;
   const puff=puffs[puffTurn];puffTurn=(puffTurn+1)%puffs.length;
   clearTimeout(puff.timer);const el=puff.el;el.textContent=text;el.style.transform=`translate3d(${x}px,${y}px,0)`;
   el.style.setProperty('--v03-puff-seconds',seconds+'s');el.classList.toggle('is-slow',slow===true);el.hidden=false;el.classList.remove('is-on');void el.offsetWidth;el.classList.add('is-on');
   puff.timer=setTimeout(()=>{puff.timer=0;el.hidden=true;el.classList.remove('is-on','is-slow');},seconds*1000+50);
  },
  clearPuffs(){for(const puff of puffs){clearTimeout(puff.timer);puff.timer=0;puff.el.hidden=true;puff.el.classList.remove('is-on','is-slow');}},
  setFocus(on){on=!!on;if(last.focus===on)return;last.focus=on;focus.classList.toggle('is-on',on);},
  // The bubble's line (null hides it). A new line pops in.
  // float: no balloon, the text drifts up over the head (2026-12-08, user: the dozing "z z Z").
  // who: the speaker's name on the small plate. tone: 'say'|'shout' (null: read from the line).
  setBubble(text,{float=false,who=null,tone=null}={}){
   if(last.bubble===text&&last.bubbleFloat===float)return;last.bubble=text;last.bubbleFloat=float;bubble.classList.toggle('is-float',float);
   last.bubbleTone=tone??toneOf(text);bubble.classList.toggle('is-shout',!!text&&!float&&last.bubbleTone==='shout');bubbleWho.textContent=float?'':who??'';bubbleWho.hidden=float||!who;bubble.hidden=!text;bubbleBody.textContent=text??'';
   if(!text){last.bubbleX=last.bubbleY=NaN;return;}
   // U40 (2026-11-29): its size, read once per line (not per frame), keeps the whole bubble on screen.
   fitBubble();last.bubbleHalf=(bubbleBody.offsetWidth||0)/2;last.bubbleTall=bubbleBody.offsetHeight||0;last.bubbleX=last.bubbleY=NaN;
   // It opens out of its tail (the box's origin, v03.css); a shout shakes once as it lands.
   if(!reducedMotion())try{bubbleBox.animate?.(last.bubbleTone==='shout'&&!float?[{opacity:0,transform:'scale(.6)'},{opacity:1,transform:'scale(1.12) rotate(-1.6deg)',offset:.4},{transform:'scale(1) rotate(1.2deg)',offset:.62},{transform:'scale(1.03) rotate(-.6deg)',offset:.8},{opacity:1,transform:'none'}]:[{opacity:0,transform:'scale(.72) rotate(-1.5deg)'},{opacity:1,transform:'scale(1.04)',offset:.62},{opacity:1,transform:'none'}],{duration:last.bubbleTone==='shout'?340:240,easing:'ease-out'});}catch{}
  },
  // Where the speaker's head is on screen (CSS pixels), kept inside the view
  // (width, height). Written only when it moved.
  // space: the HUD's measured boxes (v03/hud-occupancy.js), or null. U40 (2026-11-29): the driver's bubble,
  // pinned to the left edge while he was off screen, was cut in half there and lay on the quest panel.
  moveBubble(x,y,width,height,space=null){
   const half=Math.max(90,last.bubbleHalf+REACH),lift=last.bubbleTall+TAIL+10;
   let px=Math.max(half,Math.min(width-half,x)),py=Math.max(Math.max(64,lift+10),Math.min(height-40,y));
   if(space&&width>0&&height>0&&space.covers){
    // The whole body, not only its middle: slide toward the screen's middle until no corner is on a HUD box.
    const cx=px/width*2-1,cy=1-(py-TAIL-last.bubbleTall/2)/height*2,hx=(last.bubbleHalf+6)/width*2,hy=(last.bubbleTall/2+6)/height*2;
    for(let i=0;i<=BUBBLE_STEPS;i++){
     const k=1-i/BUBBLE_STEPS,x=cx*k,y=cy*k;
     if(space.covers(x-hx,y+hy)||space.covers(x+hx,y+hy)||space.covers(x-hx,y-hy)||space.covers(x+hx,y-hy)||space.covers(x,y))continue;
     if(i){px=Math.max(half,Math.min(width-half,(x+1)/2*width));py=Math.max(lift+10,Math.min(height-40,(1-y)/2*height+TAIL+last.bubbleTall/2));}
     break;
    }
   }
   px=Math.round(px);py=Math.round(py);
   // Moved in from the edge or off the HUD, its tail still points to the speaker.
   if(!last.bubbleFloat)balloon.draw(last.bubbleHalf*2,last.bubbleTall,{tip:Number.isFinite(x)?x-px:0,tone:last.bubbleTone,text:last.bubble??''});
   if(px===last.bubbleX&&py===last.bubbleY)return;last.bubbleX=px;last.bubbleY=py;
   bubble.style.transform=`translate3d(${px}px,${py}px,0)`;
  },
  // value: null | {key,name,action,label,mark:'?'|'!'|null,act:'talk'|'push'|null,blocked}
  // act: what a press does now (null: shown only, like waiting for the driver).
  // blocked: the target is there but a fight holds it (story.js, prompt.clearFoes): the
  // plate reads as shut (v03.css .is-blocked) and a press does nothing.
  setPrompt(value){
   const id=value?`${value.key}|${value.name}|${value.action}|${value.mark}|${value.act??''}|${value.blocked?1:''}|${value.touchOnly?1:''}`:null;if(last.prompt===id)return;last.prompt=id;
   interactButton.sync(value);
   if(!value||value.touchOnly){prompt.classList.remove('is-in');prompt.hidden=true;held.hidden=true;return;}
   const blocked=value.blocked===true;prompt.classList.toggle('is-blocked',blocked);
   held.hidden=!blocked;held.textContent=blocked?value.action:'';
   if(blocked)prompt.setAttribute('aria-disabled','true');else prompt.removeAttribute('aria-disabled');
   promptKey.textContent=value.key??'';promptKey.hidden=!value.key;promptName.textContent=value.name;promptAction.textContent=value.action;
   const sign=value.mark==='*'||value.mark==='+'?'?':[...(value.mark??'')].length===1?value.mark:'';promptMark.textContent=sign;promptMark.hidden=!sign;/* a kind that is a word ('clue') is no sign */promptMark.dataset.mark=value.mark??'';
   prompt.setAttribute('aria-label',value.label??`${value.name} ${value.action}`);
   prompt.hidden=false;prompt.classList.remove('is-in');void prompt.offsetWidth;prompt.classList.add('is-in');
  },
  // One-shot message (quest complete, saved). CSS runs the whole animation.
  // An arrival line wins over a region name on screen (both sit in the upper middle); a waiting
  // line does not cut it short. now: combat feedback (a just guard) shows at once over whatever
  // is up; it is gone in moments.
  flash(text,{now=false,seconds=null,tone=null}={}){
   if(text==null||text==='')return;
   const covered=laneCovered();
   if(!covered&&(now||!lane.queue.length&&(clock()>=lane.until||lane.holder==='place'))){
    if(now&&!banner.hidden&&lane.holder==='banner'&&banner.textContent!==text)yieldBanner();
    showBanner(text,seconds??(now?1.3:null),tone);return;
   }
   // The same line twice in a row is one; at most three lines wait, the oldest line goes first.
   if(bannerText(lane.queue.at(-1))===text||banner.textContent===text&&!lane.queue.length&&clock()<lane.until)return;
   lane.queue.push(tone||seconds?{banner:text,seconds,tone}:text);
   if(lane.queue.length>3){let i=0;while(i<lane.queue.length-1&&isPlace(lane.queue[i]))i++;lane.queue.splice(i,1);}
   laneSchedule();
  },
  // reward-celebration.js: the level-up banner takes the lane for its seconds.
  bannerBusy(){return laneCovered()||clock()<lane.until||lane.queue.length>0;},
  // A level-up goes first (2026-12-08, user: after a quest it showed only once the next talk had
  // begun, behind the quest banner and card). It waits only for the loading card and a place name
  // on arrival; a quest line already up steps back and is shown again after it.
  levelCanTake(){return !laneCovered()&&!(lane.holder==='place'&&clock()<lane.until);},
  holdBanner(seconds){if(lane.holder==='banner')yieldBanner();lane.until=clock()+seconds*1000;lane.holder='level';laneSchedule();},
  // The name of a place is on the screen (on a phone it stands where the guide card comes).
  get placeUp(){return lane.holder==='place'&&!place.hidden&&clock()<lane.until;},
  // story.js, every frame: notices the loading card lifting while nothing else asks.
  watchCover(){laneCovered();},
  // The arrival name goes first: over a line (that line plays again after it) and over an
  // older place name. Only a level-up banner keeps the lane; the name waits at the front.
  // Covered: it waits at the front for the card to lift. One waits at most (the newest).
  showPlace(name){
   for(let i=lane.queue.length-1;i>=0;i--)if(isPlace(lane.queue[i]))lane.queue.splice(i,1);
   if(laneCovered()||lane.holder==='level'&&clock()<lane.until){lane.queue.unshift({place:name});laneSchedule();return;}
   yieldBanner();showPlaceNow(name);
  },
  // The title is asked for (story.js stop()): a name still up, or waiting for a cover to lift, belongs to where one was. (2026-12-30: "몬트하임 마을" stood over the first lesson on the plains.)
  leavePlace(){
   for(let i=lane.queue.length-1;i>=0;i--)if(isPlace(lane.queue[i]))lane.queue.splice(i,1);
   if(!place.hidden){place.classList.remove('is-shown');place.hidden=true;}if(lane.holder==='place')lane.until=clock();
  },
  // A boss bar fixed at the top centre is up (boss-health-bar.js). story.js asks only while a fight is on and a
  // tip is up or waiting: no layout read, one selector match.
  bossBarUp(){return !!doc.querySelector('#app>.boss-hud[data-hud="fixed"]:not([hidden])');},
  // One-time tutorial card; pass null to hide it.
  setTip(value){
   if(!value){tip.hidden=true;tip.classList.remove('is-shown');return;}
   tipTitle.textContent=value.title;tipLead.textContent=value.lead;tipText.textContent=value.text??'';
   tip.style.animationDuration=value.seconds>0?value.seconds+'s':'';
   tip.hidden=false;tip.classList.remove('is-shown');void tip.offsetWidth;tip.classList.add('is-shown');
  },
  // Points at a game control. Layout is read once here and on resize, never per frame.
  setRing(selector){
   if(last.ring===selector)return;last.ring=selector;
   placeRing(selector);
  },
  // The control it points at was not there yet, or has another place now.
  keepRing(){if(last.ring&&ring.hidden)placeRing(last.ring);},
  dispose(){for(const puff of puffs)clearTimeout(puff.timer);clearTimeout(guideTimer);guideTimer=0;guideText=null;questSize?.disconnect();html.style.removeProperty('--v03-quest-end');view?.removeEventListener?.('resize',onResize);clearTimeout(lane.timer);lane.timer=null;lane.queue.length=0;if(combat.on)writeCombat(false);releasePrompt();interactButton.dispose();pager.dispose();root.remove();},
 };
 function placeRing(selector){
  const target=selector?doc.querySelector(selector):null;let box=target&&!target.hidden&&target.offsetParent!==null?target.getBoundingClientRect?.():target&&!target.hidden?target.getBoundingClientRect?.():null;
  if(!box||!box.width||!box.height){ring.hidden=true;return;}
  let size=Math.max(box.width,box.height)+18;
  // With the mouse the attack button's box holds its key letter too, and the band of guards stands round the painted disc
  // alone (blade-band.js): the ring goes round the band, not across it.
  const face=box.width>box.height*1.2&&target.classList.contains('has-blade-band')?target.querySelector('.hud-v1-sprite')?.getBoundingClientRect?.():null;
  if(face?.width>0){box=face;size=face.width*1.75;}
  ring.style.width=ring.style.height=size+'px';ring.style.left=box.left+box.width/2-size/2+'px';ring.style.top=box.top+box.height/2-size/2+'px';ring.hidden=false;
 }
}
