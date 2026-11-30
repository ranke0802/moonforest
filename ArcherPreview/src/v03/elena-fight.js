// M08 · the fight with Elena (user's brief Docs/0.3/CAVE-DUNGEON-BRIEF.md, approved draft 2026-11-29):
//  0 · facing her: she raves at the altar (step intro 'elena-start', story.js stageFight);
//  1 · the fallen saint: the objective reads "stop her"; at half health one line over her head
//      (her moves between casts get shorter: ElenaBrain v03Phases);
//  · the turn, a ~4 s cut: the hero cannot be hurt or move, the camera pulls back to the altar,
//    a short dark veil hides the swap to the witch (BossBattle.transformResident), one line;
//  2 · the witch of sorrow: the objective reads "defeat her"; after a charge from 30 % comes the
//      ring of loss (ElenaBrain); dying in this phase restarts it here (retryPhase, main.js);
//  · her fall (the brief's "Vivian's intervention"): the witch falls, under a veil the saint lies
//    there again, they talk; a rift opens and Vivian steps out; the shrouded Joachim is brought
//    from the inner room; the three vanish. Elena does not die: she is taken. After M08 her
//    resident no longer comes back to the cave (residentWanted).
// Vivian and the shroud are placeholder blocks (placeholder-actor.js) until models exist.
// 2026-11-30 (user: the entrance was plain, the turn a dull fade, Vivian's coming without weight) the
// three moments are cuts with camera work (elena-cinema.js: letterbox, title cards, flashes; the
// reaching arms out of the saint; the torn space):
//  · entrance: shots follow the talk's lines (her face, the hero's shoulder), her outburst shakes;
//  · turn: arms grow out of the falling saint, a white flash covers the swap (black veil only if the
//    witch is late), the arms draw back into the witch while the camera pulls back and up;
//  · her fall: the rift tears open before Vivian steps out of it, the shroud is carried out of it,
//    everything implodes into it in a white flash.
// Lifetime: one per story runtime. The held foe, the veil, the blocks, the frame and the pulled camera
// live only while a cut plays; end() and reset() (map left, run stopped) drop them. The arms and the
// rift live for the cave visit (prepare on arrival, dispose on leaving).
import {ELENA_HOME,ELENA_SIZE,MOURNING_SIZE} from '../elena-spec.js';
import {createActorVisual} from './placeholder-actor.js';
import {createCinemaFrame,createReachingArms,createRift} from './elena-cinema.js';

export const ELENA_FIGHT=Object.freeze({
 quest:'M08',step:'saint',map:'witch-cave',
 half:.5,pull:2.2,
 // The entrance: which line is her outburst (elena-start), the close-ups' distances.
 intro:Object.freeze({burst:3,last:5,face:3.6,close:2.6,lastClose:3.1,shoulder:2.4}),
 // The turn, seconds from her fall: the arms grow (grow), the red pulse, the white flash (the swap is
 // asked for then: the saint's transformDelay), the black veil only if the witch is not there by veilAt,
 // the give-up cap; after the witch shows: the arms draw back, the camera cranes, her line, the title.
 turn:Object.freeze({grow:Object.freeze([.25,2]),pulse:1,flash:2.2,veilAt:2.9,veilCap:9,retract:1.6,crane:3.2,line:.9,title:2.1,hold:5.2,cap:14}),
 // Her fall: seconds of the witch's collapse before the veil, the longest wait for the saint,
 // the pauses before the rift and the shroud, the vanishing.
 // The swap is asked for only once the veil is dark (its fade is .35 s: Astra 0024 saw opacity 0).
 // swapWait: the longest the veil stays waiting for her (Astra 0026: at 4 s a slow load began the talk
 // over the witch). fallBeta/fallLead: during the talk the camera looks down from higher and its centre
 // sits a little toward the camera, so the bodies on the ground show above a phone's talk box (0026:
 // the cave camera lifts a low view, and 98-100 % of them were behind the box).
 collapse:2.2,dark:.45,swapWait:10,revealAfter:.5,fallPull:2,fallBeta:.78,fallLead:1.3,
 // Her fall's beats (seconds within each): the rift tears open (open), flashes, Vivian steps out
 // (step: from, to), the camera comes back to her (back), the talk (talk); the shroud is carried out
 // (carry) before its talk; the vanishing implodes (implode), flashes white and the rift closes.
 rift:Object.freeze({open:1.2,flash:.9,step:Object.freeze([1,1.9]),back:2.1,talk:2.5,height:2.9}),
 shroud:Object.freeze({carry:1.4,talk:1.7}),
 vanish:Object.freeze({implode:.6,flash:.5,close:1.5,talk:1.9}),
});
const clamp01=v=>v<0?0:v>1?1:v,ease=v=>{v=clamp01(v);return v*v*(3-2*v);};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// The camera on `from`'s side of `to`, looking at it (ArcRotate alpha).
const alphaFrom=(from,to)=>Math.atan2(from.z-to.z,from.x-to.x);

export function createElenaFight({api,doc=globalThis.document,line,say,t=key=>key,onStage=()=>{},onCutEnd=()=>{},playScene=()=>Promise.resolve(),introduced=()=>false,ground=()=>0}){
 const F=ELENA_FIGHT;
 const cut={active:false,done:false,kind:null,time:0,revealAt:null,radius:null,limit:null,lower:null,beta:null,betaLimit:null,alpha:null,veil:null,veilOn:false,held:null,lineSaid:false,
  focus:{x:0,y:0,z:0,snap:false},view:{x:0,y:0,z:0,snap:false},shot:{alpha:null,beta:null,radius:null,rate:1.5},shake:0,at:{x:0,y:0,z:0},
  pulsed:false,flashed:false,titled:false,introLine:-1,introWho:null,introDone:false};
 const fall={phase:null,done:false,at:{x:0,z:0},away:{x:0,z:1},summoned:null,talking:false,blocks:[],rift:{x:0,y:0,z:0},vivian:null,shroud:null,from:{x:0,z:0},to:{x:0,z:0},flashed:false};
 // A block's placement (placeholder-actor.js visuals freeze their matrices: moving or scaling means placing again).
 const shown=(visual,on)=>visual?.root?.setEnabled?.(on);
 function put(visual,x,y,z,yaw,scale=1){if(!visual)return;visual.root?.scaling?.setAll?.(scale);visual.place(x,y,z,yaw);visual.at={x,y,z,yaw};}
 let stage=0,halfSaid=false,fightStep=false,player=null,frameDom=null,fx=null,fxScene=null,fxReady=null;
 // Over a foe's head for story.js sayOver (it reads visual.position and visual.height).
 const anchor={foe:null,visual:{get position(){return anchor.foe?.actor?.position??null;},height:ELENA_SIZE.bodyHeight}};
 const over=(foe,height)=>{anchor.foe=foe;anchor.visual.height=height;return anchor;};
 const isFightStep=step=>step?.id===F.step&&step.kind==='elena';
 const frame=()=>frameDom??=createCinemaFrame(doc);
 // The arms and the rift: made (and compiled) on arriving in the cave; made on first use otherwise.
 function effects(){
  const scene=api.world?.scene;if(!scene||scene.isDisposed)return null;
  if(fx&&fxScene===scene)return fx;
  disposeEffects();fxScene=scene;fx={arms:createReachingArms(scene),rift:createRift(scene)};return fx;
 }
 function disposeEffects(){fx?.arms.dispose();fx?.rift.dispose();fx=null;fxScene=null;fxReady=null;}
 function setStage(next){if(next!==stage){stage=next;onStage(stage);}}
 function hold(foe,pose){
  if(cut.held===foe)return;release();cut.held=foe;
  let clock=0;
  // The boss loop skips a held foe's own AI (BossBattle storyHold): the witch prays; the fallen
  // saint stays down at the end of her knock-down; at her entrance the saint stands in her idle.
  const lying=pose==='down',end=Math.max(0,(foe.brain?.durations?.Knock_Down??1.6)-.05);
  foe.storyHold=dt=>{clock+=dt;foe.animator?.transition?.(lying?'Knock_Down':foe.brain.idle,{clipTime:lying?end:clock,actionId:lying?'story-fall':'story-turn',loop:!lying});foe.animator?.update?.(dt);};
 }
 function release(){const foe=cut.held;cut.held=null;if(foe?.storyHold)foe.storyHold=null;}
 // Written only when it changes; the element goes when the cut ends (its fade is over by then).
 function veil(on){
  if(on===cut.veilOn)return;cut.veilOn=on;
  if(on&&!cut.veil&&doc?.createElement){const v=doc.createElement('div');v.className='v03-turn-veil';v.setAttribute('aria-hidden','true');doc.body?.append(v);cut.veil=v;void v.offsetWidth;}
  cut.veil?.classList.toggle('is-on',on);
 }
 function start(kind,x,y,z){
  const camera=api.world?.camera;
  cut.active=true;cut.kind=kind;cut.time=0;cut.revealAt=null;cut.lineSaid=false;cut.pulsed=false;cut.flashed=false;cut.titled=false;cut.shake=0;
  cut.radius=camera?.radius??null;cut.limit=camera?.upperRadiusLimit??null;cut.lower=camera?.lowerRadiusLimit??null;cut.beta=camera?.beta??null;cut.betaLimit=camera?.upperBetaLimit??null;cut.alpha=camera?.alpha??null;
  // At the default zoom the radius already sits at its upper limit (Astra 0023): the limits open for the cut
  // (close-ups, the crane back from the witch, a level look at a face).
  if(camera&&cut.radius!==null){camera.upperRadiusLimit=Math.max(cut.limit??0,cut.radius+F.pull+.5,12);if(Number.isFinite(cut.lower))camera.lowerRadiusLimit=Math.min(cut.lower,2.2);if(Number.isFinite(cut.betaLimit))camera.upperBetaLimit=Math.max(cut.betaLimit,1.48);}
  cut.shot.alpha=null;cut.shot.beta=null;cut.shot.radius=null;
  const target=camera?.target;cut.focus.x=target?.x??x;cut.focus.y=target?.y??y;cut.focus.z=target?.z??z;cut.focus.snap=false;cut.veilOn=false;cut.at.x=x;cut.at.y=y;cut.at.z=z;
  api.input?.setSuspended?.(true);frame().bars(true);
 }
 // complete: the cut played to its end (a reset or a stop is not: nothing is counted then, Astra 0026).
 function end(complete=false){
  if(!cut.active)return;
  const kind=cut.kind;cut.active=false;cut.kind=null;release();
  const camera=api.world?.camera;
  if(camera){
   if(cut.radius!==null)camera.radius=cut.radius;if(cut.limit!==null||cut.radius!==null)camera.upperRadiusLimit=cut.limit;if(cut.lower!==null&&cut.radius!==null)camera.lowerRadiusLimit=cut.lower;
   if(cut.beta!==null)camera.beta=cut.beta;if(cut.betaLimit!==null&&cut.radius!==null)camera.upperBetaLimit=cut.betaLimit;if(cut.alpha!==null)camera.alpha=cut.alpha;
  }
  cut.radius=null;cut.limit=null;cut.lower=null;cut.beta=null;cut.betaLimit=null;cut.alpha=null;cut.shake=0;
  cut.veil?.remove();cut.veil=null;cut.veilOn=false;anchor.foe=null;
  for(const block of fall.blocks)block.dispose();fall.blocks.length=0;fall.vivian=null;fall.shroud=null;
  fx?.arms.hide();fx?.rift.hide();frameDom?.bars(false);
  if(kind==='turn')cut.done=true;else if(kind==='fall'){fall.done=true;fall.phase=null;}else if(kind==='intro')cut.introDone=true;
  api.input?.setSuspended?.(false);
  if(complete)onCutEnd(kind);
 }
 function common(dt){
  cut.time+=dt;cut.shake*=Math.exp(-dt*2.6);
  const combat=api.battle?.combat;if(combat)combat.invulnerable=Math.max(combat.invulnerable??0,.5);
 }
 // The camera eases toward the shot (alpha, beta, radius; null leaves that one).
 function aim(alpha,beta,radius,rate=1.5){cut.shot.alpha=alpha;cut.shot.beta=beta;cut.shot.radius=radius;cut.shot.rate=rate;}
 function steer(dt){
  const camera=api.world?.camera;if(!camera)return;const k=1-Math.exp(-cut.shot.rate*dt);
  if(cut.shot.alpha!==null&&Number.isFinite(camera.alpha))camera.alpha+=wrap(cut.shot.alpha-camera.alpha)*k;
  if(cut.shot.beta!==null&&Number.isFinite(camera.beta))camera.beta+=(cut.shot.beta-camera.beta)*k;
  if(cut.shot.radius!==null&&Number.isFinite(camera.radius))camera.radius+=(cut.shot.radius-camera.radius)*k;
 }
 // What the camera is given: the focus, shaken.
 function view(){
  const v=cut.view,f=cut.focus,a=cut.shake,s=cut.time;
  v.x=f.x+Math.sin(s*37)*a;v.y=f.y+Math.sin(s*29+1)*a*.6;v.z=f.z+Math.cos(s*31)*a;v.snap=f.snap;f.snap=false;
 }
 // A point on the ground seen from above, its view centre moved toward the camera (fallLead).
 function framed(dt,x,y,z,snap=false){
  const a=api.world?.camera?.alpha??0,lx=x+Math.cos(a)*F.fallLead,lz=z+Math.sin(a)*F.fallLead;
  if(snap)jump(lx,y,lz);else look(dt,lx,y,lz);
 }
 function look(dt,x,y,z,rate=4){const f=cut.focus,k=1-Math.exp(-rate*dt);f.x+=(x-f.x)*k;f.y+=(y-f.y)*k;f.z+=(z-f.z)*k;}
 function jump(x,y,z){const f=cut.focus;f.x=x;f.y=y;f.z=z;f.snap=true;}
 function findSaint(){const foes=api.battle?.encounters;if(foes)for(let i=0;i<foes.length;i++){const foe=foes[i];if(foe.kind==='elena'&&foe.phase!==2&&foe.active&&foe.brain)return foe;}return null;}
 // ── the entrance ───────────────────────────────────────────────────────────────────────────
 function updateIntro(dt,first){
  common(dt);const I=F.intro,p=first?.actor?.position??cut.at,hero=player?.position;
  if(first&&first.brain?.hp>0)hold(first,'idle');
  const base=hero?alphaFrom(hero,p):(cut.alpha??0),drift=.05*Math.sin(cut.time*.4);
  if(cut.introWho==='나'&&hero){
   // Over the hero's shoulder, toward her.
   const fx=hero.x+(p.x-hero.x)*.45,fz=hero.z+(p.z-hero.z)*.45;
   look(dt,fx,(hero.y??0)+1.25,fz,3);aim(base-.3+drift,1.3,Math.hypot(hero.x-fx,hero.z-fz)+I.shoulder,1.6);
  }else{
   const close=cut.introLine<0?I.face+1.4:cut.introLine===I.burst?I.close:cut.introLine===I.last?I.lastClose:I.face;
   look(dt,p.x,(p.y??0)+ELENA_SIZE.bodyHeight*.84,p.z,3);aim(base+.32+drift,1.4,close,cut.introLine===I.burst?3:1.3);
  }
  steer(dt);
 }
 // ── the turn ───────────────────────────────────────────────────────────────────────────────
 function updateTurn(dt,first,second){
  common(dt);const T=F.turn,now=cut.time,arms=effects()?.arms;
  if(second?.brain?.hp>0)hold(second,'pray');
  const witch=cut.held;
  if(!witch){
   const sp=first?.actor?.position;if(sp){cut.at.x=sp.x;cut.at.y=sp.y??0;cut.at.z=sp.z;}
   // Arms out of the falling saint, the camera low and close, a slow turn about her.
   arms?.update(cut.at.x,cut.at.y,cut.at.z,1,clamp01((now-T.grow[0])/(T.grow[1]-T.grow[0])),now);
   look(dt,cut.at.x,cut.at.y+1.05,cut.at.z);aim((cut.alpha??0)+.12*now,1.36,3.6,1.2);
   cut.shake=Math.max(cut.shake,.02+.05*clamp01(now/2));
   if(!cut.pulsed&&now>=T.pulse){cut.pulsed=true;frame().flash('#6a0716',.38,700);}
   if(!cut.flashed&&now>=T.flash){cut.flashed=true;frame().flash('#ffffff',.95,650);cut.shake=.18;}
   // The witch late: dark until she stands (the flash has faded by then).
   if(now>=T.veilAt)veil(true);
   if(now>=T.veilCap){end(true);setStage(2);}
  }else{
   if(cut.revealAt===null){
    cut.revealAt=now;veil(false);cut.shake=Math.max(cut.shake,.12);
    if(!cut.flashed){cut.flashed=true;frame().flash('#ffffff',.9,600);}
   }
   const k=now-cut.revealAt,p=witch.actor.position,e=ease(k/T.crane);
   // The arms draw back into the witch while the camera pulls back and up to her whole height.
   arms?.update(p.x,p.y??0,p.z,1.9,clamp01(1-k/T.retract),now);
   look(dt,p.x,(p.y??0)+1+1.5*e,p.z,3);aim((cut.alpha??0)+.12*T.flash+.25*e,1.36-.24*e,3.6+7*e,1.1);
   if(!cut.lineSaid&&k>=T.line){cut.lineSaid=true;say(over(witch,MOURNING_SIZE.bodyHeight),line('elena-turn',0),3);}
   if(!cut.titled&&k>=T.title){cut.titled=true;frame().title(t('cine.witch'),t('cine.elena'));}
   if(k>=T.hold){end(true);setStage(2);return;}
  }
  if(cut.active){steer(dt);if(now>=T.cap){end(true);setStage(2);}}
 }
 // ── her fall ───────────────────────────────────────────────────────────────────────────────
 // Her fall, one step after another; talks are story dialogues (playScene resolves when closed).
 function talk(id,next){fall.talking=true;Promise.resolve(playScene(id)).catch(()=>{}).then(()=>{fall.talking=false;if(cut.kind==='fall'&&fall.phase===id){fall.phase=next;cut.time=0;}});fall.phase=id;}
 function block(key,x,z,yaw){
  const scene=api.world?.scene;if(!scene)return null;
  const visual=createActorVisual(scene,key,{id:'elena-fall-'+key});visual.place(x,ground(x,z),z,yaw);fall.blocks.push(visual);return visual;
 }
 function updateFall(dt,second){
  common(dt);const now=cut.time,at=fall.at,R=F.rift;
  const gy=ground(at.x,at.z),talking=fall.phase!=='collapse'&&fall.phase!=='dark'&&fall.phase!=='swap',opening=fall.phase==='rift'&&now<R.back;
  const camera=api.world?.camera;if(talking&&!opening&&Number.isFinite(camera?.beta))camera.beta+=(F.fallBeta-camera.beta)*Math.min(1,dt*1.5);
  if(camera&&cut.radius!==null&&!opening)camera.radius+=(cut.radius+(fall.phase==='collapse'?F.pull:F.fallPull)-camera.radius)*Math.min(1,dt*1.5);
  // Her late arrival (a slow load past the wait) still lies down.
  if(talking&&!cut.held&&fall.phase!=='vanish'&&fall.phase!=='elena-gone'&&fall.phase!=='over'){const saint=findSaint();if(saint)hold(saint,'down');}
  const rift=effects()?.rift;
  switch(fall.phase){
   case 'collapse':{
    // The witch goes down: a slow turn about her, a jolt as she lands.
    const p=second?.actor?.position;look(dt,p?.x??at.x,(p?.y??gy)+MOURNING_SIZE.bodyHeight*.4,p?.z??at.z);
    if(camera&&cut.alpha!==null)camera.alpha=cut.alpha+.1*now;
    if(!cut.pulsed&&now>=.6){cut.pulsed=true;cut.shake=.16;}
    if(now>=F.collapse){veil(true);fall.phase='dark';cut.time=0;}
    break;
   }
   case 'dark':{
    if(now>=F.dark){
     fall.phase='swap';cut.time=0;fall.summoned=null;
     if(camera&&cut.alpha!==null)camera.alpha=cut.alpha;
     // The saint again, where the witch fell (BossBattle hides the witch as she comes).
     Promise.resolve(api.battle?.activateResident?.(player,{reset:true,phase:1,home:{x:at.x,z:at.z}})).then(ok=>{fall.summoned=ok!==false;},()=>{fall.summoned=false;});
    }
    break;
   }
   case 'swap':{
    const saint=fall.summoned?findSaint():null;
    if(saint)hold(saint,'down');
    // The veil lifts on her already down (held a few frames), or at the cap.
    if((fall.summoned!==null&&(cut.held||fall.summoned===false)&&now>=F.revealAfter)||now>=F.swapWait){
     framed(dt,at.x,gy,at.z,true);veil(false);talk('elena-fall','rift');
    }
    break;
   }
   case 'rift':{
    const a=fall.away,qx=at.x+a.x*2.2,qz=at.z+a.z*2.2,rx=qx+a.x*.7,rz=qz+a.z*.7;
    if(!fall.blocks.length){
     // Beyond her, away from the hero: the rift (the torn light; a block marks it for tests and tools),
     // Vivian steps out of it toward her.
     fall.rift.x=rx;fall.rift.z=rz;fall.rift.y=ground(rx,rz);
     shown(block('rift',rx,rz,Math.atan2(a.x,a.z)+Math.PI/2),false);
     fall.vivian=block('vivian',rx,rz,Math.atan2(-a.x,-a.z));shown(fall.vivian,false);
     fall.from.x=rx;fall.from.z=rz;fall.to.x=qx;fall.to.z=qz;cut.shake=.08;cut.flashed=false;
    }
    // The tear opens; the camera swings to it, then comes back to her before anyone speaks.
    rift?.set(fall.rift.x,fall.rift.y,fall.rift.z,clamp01(now/R.open),{height:R.height,glow:1+.6*Math.max(0,1-Math.abs(now-R.flash)*3)});
    cut.shake=Math.max(cut.shake,now<R.open?.05+.08*now:0);
    if(!cut.flashed&&now>=R.flash){cut.flashed=true;frame().flash('#b98cff',.55,600);cut.shake=.2;}
    const k=ease((now-R.step[0])/(R.step[1]-R.step[0]));
    if(now>=R.step[0]&&fall.vivian){shown(fall.vivian,true);const vx=fall.from.x+(fall.to.x-fall.from.x)*k,vz=fall.from.z+(fall.to.z-fall.from.z)*k;put(fall.vivian,vx,ground(vx,vz),vz,Math.atan2(-a.x,-a.z));}
    if(now<R.back){
     look(dt,(at.x+rx)/2,gy+1.2,(at.z+rz)/2,3);aim((cut.alpha??0)+.45,1.18,(cut.radius??6)+1,2);steer(dt);
    }else{
     // The view stays on her: she is the nearest to the camera, so the lowest on screen (Astra 0026:
     // turning toward Vivian put 59 % of her behind a phone's talk box). Vivian and the rift stand
     // farther off, higher up.
     framed(dt,at.x,gy,at.z);aim(cut.alpha,null,null,2);steer(dt);
    }
    if(now>=R.talk)talk('elena-vivian','shroud');
    break;
   }
   case 'shroud':{
    rift?.set(fall.rift.x,fall.rift.y,fall.rift.z,1,{height:R.height});
    // Carried out of the rift to beside Vivian, beyond her (0026: laid beside her, nearer the camera,
    // 97.7 % of it was behind the talk box).
    const a=fall.away,sx=at.x+a.x*1.4-a.z*.9,sz=at.z+a.z*1.4+a.x*.9,k=ease(now/F.shroud.carry);
    if(!fall.shroud)fall.shroud=block('joachim-shroud',fall.rift.x,fall.rift.z,Math.atan2(a.x,a.z));
    if(fall.shroud&&now<=F.shroud.carry+.1){const x=fall.rift.x+(sx-fall.rift.x)*k,z=fall.rift.z+(sz-fall.rift.z)*k;put(fall.shroud,x,ground(x,z)+.35*Math.sin(Math.PI*k),z,Math.atan2(a.x,a.z));}
    framed(dt,at.x,gy,at.z);
    if(now>=F.shroud.talk)talk('elena-shroud','vanish');
    break;
   }
   case 'vanish':{
    const V=F.vanish,k=ease(now/V.implode);
    // Everything is drawn into the rift, which flares, flashes white and closes.
    if(now<V.flash){
     cut.shake=Math.max(cut.shake,.06+.1*k);
     for(const b of fall.blocks)if(b.at){const f=Math.max(.05,1-k);put(b,b.at.x+(fall.rift.x-b.at.x)*k*.12,b.at.y,b.at.z+(fall.rift.z-b.at.z)*k*.12,b.at.yaw,f);}
     rift?.set(fall.rift.x,fall.rift.y,fall.rift.z,1,{height:R.height,glow:1+1.8*k});
    }else{
     if(!fall.flashed||fall.blocks.length||cut.held){
      if(!fall.flashed){fall.flashed=true;frame().flash('#ffffff',1,800);cut.shake=.22;}
      release();api.battle?.hide?.();for(const b of fall.blocks)b.dispose();fall.blocks.length=0;fall.vivian=null;fall.shroud=null;
     }
     rift?.set(fall.rift.x,fall.rift.y,fall.rift.z,clamp01(1-(now-V.flash)/(V.close-V.flash)),{height:R.height,glow:1.4});
    }
    framed(dt,at.x,gy,at.z);
    if(now>=V.talk){rift?.hide();talk('elena-gone','over');}
    break;
   }
   case 'over':end(true);break;
   default:break; // a talk is open
  }
 }
 return {
  get stage(){return stage;},
  get cutActive(){return cut.active;},
  get cameraFocus(){return cut.active?cut.view:null;},
  // The objective for this step now: null keeps the step's own text.
  stepText(step){return isFightStep(step)&&stage>0&&Array.isArray(step.fight)?step.fight[stage-1]??null:null;},
  // main.js (death screen restart): the witch again, not the saint, once she has turned.
  retryPhase(){return fightStep&&api.battle?.residentPhase===2?2:1;},
  // story.js arrive (behind the loading picture): the cut pieces made and compiled for this visit.
  prepare(mapId){
   if(mapId!==F.map)return null;
   const made=effects();if(!made)return null;
   return fxReady??=Promise.all([made.arms.prepare(),made.rift.prepare()]).then(()=>true,()=>false);
  },
  // story.js: the entrance talk is about to play (true: this cut frames it).
  beginIntro(){
   if(cut.active||cut.introDone||!fightStep)return false;
   const first=findSaint();if(!first)return false;
   const p=first.actor.position,hero=player?.position;
   if(hero&&first.actor.rotation)first.actor.rotation.y=Math.atan2(hero.x-p.x,hero.z-p.z);
   start('intro',p.x,p.y??0,p.z);cut.introLine=-1;cut.introWho=null;hold(first,'idle');updateIntro(0,first);view();
   return true;
  },
  // dialogue.js onLine: each line of the entrance sets its shot; her outburst shakes and flashes red.
  line(index,said){
   if(cut.kind!=='intro')return;
   cut.introLine=index;cut.introWho=said?.who??null;
   if(index===F.intro.burst){cut.shake=.22;frame().flash('#7a0a1c',.45,520);}
  },
  // The entrance talk closed: the title, then the fight (played false: cut short, nothing shown).
  endIntro(played=true){
   if(cut.kind!=='intro')return;
   end(played!==false);if(played!==false)frame().title(t('cine.saint'),t('cine.elena'));
  },
  update(dt,{mapId,step,player:who=null,done=false}){
   player=who;fightStep=mapId===F.map&&isFightStep(step);
   if(mapId!==F.map){if(cut.active||stage||anchor.foe||fall.phase||fx||frameDom)this.reset();return;}
   if(!fightStep&&!cut.active&&stage===0)return;
   let first=null,second=null;
   const foes=api.battle?.encounters;
   if(foes)for(let i=0;i<foes.length;i++){const foe=foes[i];if(foe.kind!=='elena'||!foe.active||!foe.brain)continue;if(fightStep)foe.brain.v03Phases=true;if(foe.phase===2)second=foe;else first=foe;}
   if(cut.active){if(cut.kind==='intro')updateIntro(dt,first);else if(cut.kind==='turn')updateTurn(dt,first,second);else updateFall(dt,second);if(cut.active)view();return;}
   if(fall.done||done)return;
   if(second||cut.done||api.battle?.residentPhase===2)setStage(2);
   else if(fightStep&&first&&(introduced()||first.engaged||first.brain.hp<first.brain.maxHp))setStage(Math.max(stage,1));
   if(first&&stage===1){
    const hp=first.brain.hp;
    if(!halfSaid&&hp>0&&hp<=first.brain.maxHp*F.half){halfSaid=true;say(over(first,ELENA_SIZE.bodyHeight),line('elena-half',0),2.6);}
    if(hp<=0&&!cut.done&&first.risesAgain===true&&typeof first.onTransform==='function'){
     // The swap waits for the arms (EncounterElena transformDelay).
     first.transformDelay=F.turn.flash;
     const p=first.actor.position;start('turn',p.x,p.y??0,p.z);updateTurn(0,first,second);view();return;
    }
   }
   if(stage===2&&second&&second.brain.hp<=0&&!fall.phase){
    const p=second.actor.position,from=player?.position;
    fall.at.x=p.x;fall.at.z=p.z;
    // "Away" is away from the camera (it looks along -cos/-sin of alpha), so all that comes after her
    // stands beyond her on screen; without a camera, away from the hero.
    const alpha=api.world?.camera?.alpha;
    let ax=Number.isFinite(alpha)?-Math.cos(alpha):from?p.x-from.x:0,az=Number.isFinite(alpha)?-Math.sin(alpha):from?p.z-from.z:1;
    const n=Math.hypot(ax,az)||1;fall.away.x=ax/n;fall.away.z=az/n;
    fall.phase='collapse';fall.flashed=false;start('fall',p.x,p.y+2,p.z);updateFall(0,second);view();
   }
  },
  // story.js: the witch's defeat counts for M08 only when her fall has played (Astra 0024: the quest
  // was done 33 ms after the blow, so a save then skipped the ending).
  // Only when her fall plays or is about to (the witch is down); otherwise the defeat counts at once.
  holdsDefeat(step){
   if(!isFightStep(step)||stage!==2||fall.done)return false;
   if(fall.phase!==null)return true;
   const foes=api.battle?.encounters;
   if(foes)for(let i=0;i<foes.length;i++){const foe=foes[i];if(foe.kind==='elena'&&foe.phase===2&&foe.active&&foe.brain&&foe.brain.hp<=0)return true;}
   return false;
  },
  // story.js and main.js: once she is taken (M08 done), her resident does not come back.
  residentWanted(done){return !done&&!fall.done;},
  // Map left or the run stopped: nothing held, the camera back, blocks, frame and effects gone.
  reset(){end(false);cut.done=false;cut.introDone=false;fall.phase=null;fall.done=false;fall.talking=false;stage=0;halfSaid=false;anchor.foe=null;disposeEffects();frameDom?.dispose();frameDom=null;},
  dispose(){this.reset();},
  inspect(){return {stage,cut:cut.active?{kind:cut.kind,time:+cut.time.toFixed(2),reveal:cut.revealAt,held:!!cut.held}:null,cutDone:cut.done,fall:fall.phase,fallDone:fall.done,halfSaid,effects:!!fx};},
 };
}
