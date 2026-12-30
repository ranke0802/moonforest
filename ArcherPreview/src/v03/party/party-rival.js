// Rika at the heart of the cave (0.4, chapter 2, E33): the player is Elena, and the one who comes in with a sword is the
// heroine of chapter 1, in the stance Baltan taught her and Joachim both. She is fenced by the duel's own longsword
// (party-fencer.js visible, party-duelist.js); Elena can only throw light. The bout is not there to be won: it ends when
// Elena is worn down far enough, and the story goes on (party/chapter-stage.js).
// She cannot be killed (user 2026-12-24): struck down, she is gone, and a breath later she walks in again from where she first
// came in, whole. It is what the player of chapter 1 did, seen from the other side. Nothing is taken from Elena for it: only Rika's
// blade costs her anything. A bout says how it goes (data/chapter2.js `bout`).
//
// What she can (rival-skill.js): the numbers of this record's own chapter 1, the breath of the player, the eye of the doppelganger from
// advanced to master. What she does against which light, how far off and with how much breath left, she has learned (rival-mind.js;
// scripts/train-rival.mjs): stand behind the blade, roll aside, roll in, press, give ground. Out of breath, and in the middle of her
// own cuts, she can be hit.
//
// Everything of her belongs to one bout on one map visit (dispose()).
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {armoredDamage} from '../../equipment-stats.js';
import {createDuelist} from './party-duelist.js';
import {createFootRing} from './foot-ring.js';
import {createPartyFencer} from './party-fencer.js';
import {GUARD_CUT} from '../strike-power.js';
import {dodgeDistanceAt} from '../../dodge.js';
import {BREATH,CHAPTER_ONE,DRINK,ROLL,chapterOneSpec,skillOf} from './rival-skill.js';
import {createMind,stateOf} from './rival-mind.js';

// down, back: seconds she lies out of the world and until she is let at Elena again. weight, tires: what a cut of the four from guard to guard takes, of Elena and of her own breath, beside one of
// the ring's: they are fewer (author 2026-12-30) and seen coming sooner; what she does in a second of the two bouts of the story is the same (scripts/train-rival.mjs test).
export const RIVAL=Object.freeze({playerEnds:.24,longest:95,reach:22,radius:.36,down:1.15,back:.9,far:5.5,run:1.6,weight:1.8,tires:1.45});
// rises: how often she comes back before the story goes on. skill: 0 advanced, 1 master, [from, to] over her lives.
// might, blow, steady: Elena as the witch: her light weighs more, a cut takes less of the great body and does not throw it back.
// final: her last life of the bout is the one that wins it: Elena's light hardly marks her any more, and she does not breathe between her cuts.
// least: seconds before which the bout cannot be over: until then Elena is not brought down to `ends`, whoever plays her. whole: she begins it unhurt.
const BOUT=Object.freeze({rises:3,skill:Object.freeze([0,1]),might:1,blow:1,steady:false,least:0,whole:false,final:false,ends:RIVAL.playerEnds,longest:RIVAL.longest});
const STYLE='v04-rival-style',CSS=`
.v04-rival{position:fixed;left:50%;top:calc(max(16px,env(safe-area-inset-top)) + 56px);transform:translateX(-50%);z-index:26;width:min(460px,calc(52vw / var(--v03-ui,1)));text-align:center;color:#f7e8c9;pointer-events:none;opacity:0;transition:opacity .5s ease}
.v04-rival.is-in{opacity:1}
.v04-rival b{display:block;font:600 16px/1.3 var(--v03-font,inherit);letter-spacing:.18em;margin-bottom:5px;text-shadow:0 2px 6px #000}
.v04-rival i{display:block;height:9px;border:1px solid #dfb48199;border-radius:5px;background:#17110cd0;overflow:hidden}
.v04-rival span{display:block;height:14px;margin-top:3px;font:13px/14px var(--v03-font,inherit);letter-spacing:.3em;color:#d9b6f5;text-shadow:0 1px 4px #000}
.v04-rival.is-risen i::after{transition:transform .8s cubic-bezier(.2,.7,.2,1)}
.v04-rival i::after{content:'';display:block;height:100%;width:100%;background:linear-gradient(90deg,#7a4a9c,#c79be8);transform-origin:left;transform:scaleX(var(--hp,1));transition:transform .18s ease}
html[data-v03-talk] .v04-rival,html[data-v03-cinema] .v04-rival{opacity:0}
/* On a phone the top edge is taken: his HP on the left, the notices in the middle (seen 2026-12-24). It stands where the bars of the other great foes stand. */
@media (pointer:coarse) and (max-height:480px){.v04-rival{top:calc(max(10px,env(safe-area-inset-top)) + 50px);width:min(280px,calc(34vw / var(--v03-ui,1)))}.v04-rival b{font-size:13px;margin-bottom:3px}.v04-rival i{height:7px}}
`;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

const nothing=()=>{};
export function createPartyRival({api,doc,host,name='리카',sound=()=>{},incoming=()=>null,gathering=()=>false,spec:known=null,makeMind=createMind,makeFencer=createPartyFencer,random=Math.random}){
 if(doc.head&&!doc.getElementById(STYLE)){const style=doc.createElement('style');style.id=STYLE;style.textContent=CSS;doc.head.append(style);}
 const bar=doc.createElement('div'),title=doc.createElement('b'),track=doc.createElement('i'),tally=doc.createElement('span');bar.className='v04-rival';title.textContent=name;tally.setAttribute('aria-hidden','true');bar.append(title,track,tally);host?.append(bar);
 const self={x:0,z:0,yaw:0},before={x:0,z:0},pos=new Vector3(),spot=new Vector3(),aim=new Vector3(),struck={id:-1,set:new Set()},duelist=createDuelist({random});
 let fencer=null,job=null,disposed=false,active=false,clock=0,flinch=0,over=null,observer=null,drawDt=0,scene=null,cutId=-1,heardId=-1;
 // This bout: its terms, how often she has got up, where she comes in, how long she has been down (null: she stands).
 let ring=null,terms=BOUT,rises=0,fallen=null,wait=0,onRise=null;const door={x:0,z:0,yaw:0};
 // What she can, how much breath she has, and the roll she is in.
 let spec=known??CHAPTER_ONE,skill=skillOf(0),breath=BREATH.max,still=0,spent=false,eager=0,seen=null,seenFor=0,judged=null,plan='press',planFor=0,thinkAt=0,bottles=0,drink=0,last=false;
 const mind=makeMind({random});let lastHer=null,lastHis=null;
 const roll={on:false,t:0,end:1,x:0,z:0,from:0,yaw:0};
 const battle=()=>api.battle,hero=()=>api.getPlayer?.()??null,ground=(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0;
 const brain={hp:spec.hp,maxHp:spec.hp,mode:'idle',defense:null};
 const ends=()=>terms.least>clock?Math.max(terms.ends,Math.min(.62,terms.ends+.3*(1-clock/terms.least)+.03)):terms.ends;
 function pay(cost){if(last)return;breath=Math.max(0,breath-cost);still=BREATH.delay;if(breath<=BREATH.low)spent=true;}
 function ready(){breath=BREATH.max;still=0;spent=false;eager=0;seen=judged=null;seenFor=0;plan='press';planFor=thinkAt=0;drink=0;roll.on=false;const [from,to]=terms.skill;skill=skillOf(from+(to-from)*Math.min(1,rises/Math.max(1,terms.rises)));last=terms.final&&rises>=terms.rises;mind.slip=skill.slip;duelist.tempo=last?.35:skill.tempo;bottles=last?0:skill.bottles;}
 // Off the line of what comes (or into the gap), and nearer to her whenever there is room.
 function tumble(p,d,ahead){
  const motion=fencer?.config?.dodge,toward=Math.atan2(p.x-self.x,p.z-self.z),nav=api.world?.navigation;if(roll.on||breath<BREATH.roll)return false;
  let way=toward+(ahead==='away'?Math.PI+(random()-.5)*.9:ahead?0:(random()<.5?-1:1)*(d>3.4?.95:1.7));
  if(!ahead&&nav?.free){const free=a=>{try{return nav.free({x:self.x+Math.sin(a)*2.4,z:self.z+Math.cos(a)*2.4},RIVAL.radius);}catch{return true;}};if(!free(way))way=2*toward-way;}
  pay(BREATH.roll);roll.on=true;roll.t=0;roll.from=0;roll.yaw=way;roll.end=motion?.forward?.length?motion.forward.length/(motion.fps||60)*.9:.9;roll.x=Math.sin(way);roll.z=Math.cos(way);self.yaw=way;duelist.reset();sound('dodge',{volume:.5,position:at()});return true;
 }
 function stepRoll(dt){
  const motion=fencer?.config?.dodge,total=motion?.forward?.at?.(-1)||0;roll.t+=dt*ROLL.rate;
  const share=total?dodgeDistanceAt(roll.t,motion)/total:Math.min(1,roll.t/roll.end),go=(share-roll.from)*ROLL.length;roll.from=share;
  before.x=self.x;before.z=self.z;self.x+=roll.x*go;self.z+=roll.z*go;api.world?.navigation?.constrain?.(self,before,RIVAL.radius);
  if(roll.t>=roll.end){roll.on=false;const p=hero()?.position;if(p)self.yaw=Math.atan2(p.x-self.x,p.z-self.z);eager=1.2;}
 }
 // The world's own end for her (a rift of light), and the same light where she comes in.
 const light=()=>api.world?.v03?.bossSkillVfx?.mended?.({x:self.x,y:ground(self.x,self.z),z:self.z});
 function fall(){fallen=0;foe.active=false;fencer?.show?.(false);light();sound('v04_emblem_shatter',{volume:.5,rate:.8,position:at()});bar.style.setProperty('--hp','0');}
 function rise(){
  fallen=null;rises++;mind.fell();lastHer=null;self.x=door.x;self.z=door.z;self.yaw=door.yaw;brain.hp=brain.maxHp;foe.active=true;wait=RIVAL.back;flinch=0;duelist.reset();fencer?.show?.(true);light();ready();sound('v04_heartbeat',{volume:.9});
  bar.classList.add('is-risen');bar.style.setProperty('--hp','1');tally.textContent='✦'.repeat(rises);onRise?.(rises);
 }
 // Outside of a bout nothing steps her blade on: it is brought all the way to where it is to be. (It had stood still in the middle of a cut
 // while she said that she would put it away, 2026-12-24.)
 // bears: how a told scene has her (cue r:{blade}, stage-director.js): 'stance' (raised in both hands), 'low' (its point to the floor), 'drawn' (in her right hand, she only stands there), 'sheathed'; null: as the step has it.
 let lowered=false,bears=null,sight=null;const RESTS=Object.freeze({drawn:'drawn',sheathed:'sheathed'});
 function stand(){duelist.reset();duelist.ctrl.triggerGuard?.((bears?bears==='low':lowered)?'alber':'vom_tag',{keepHolding:true});for(let i=0;i<90;i++)duelist.ctrl.step?.(1/60,{});}
 // cut: with a new picture; else she does it before one's eyes (from 'drawn' to 'sheathed' and back). A row: how she has it now, and how `after` seconds later.
 let then=null,after=0;
 function holds(next,cut=false){
  then=null;if(Array.isArray(next)){[next,then=null,after=1.1]=next;}next=next??null;if(active||next===bears&&!cut)return;const same=next===bears;bears=next;if(!same&&!RESTS[bears])stand();if(cut)fencer?.cut?.();
 }
 // What the light flies at (party-magic.js), and what her blade is meant for.
 const foe={active:false,kind:'rika',actor:{position:pos},brain,radius:RIVAL.radius,bodyRadius:RIVAL.radius,attackBodyHeight:1.68,renderVisible:true,rival:true,risesAgain:true,
  // Where the numbers over her stay (damage-numbers.js follows whoever was hit): without it the first hit stopped the game (2026-12-24).
  damageNumberPosition:()=>spot.set(pos.x,pos.y+1.75,pos.z)};
 const mark={active:true,actor:null,bodyRadius:.34,brain:{hp:1}};
 // The way to her: straight, or around what stands between (she came in behind the altar and stayed there, 2026-12-24).
 const goal={position:new Vector3()};let way=null,wayAt=0;
 function steer(p,d){
  const nav=api.world?.navigation;let clear=true;try{clear=d<2.2||!nav?.segmentClear||nav.segmentClear(self,p,RIVAL.radius);}catch{/* straight on */}
  if(clear){way=null;return null;}
  if(!way||clock>=wayAt){wayAt=clock+.6;try{way=nav.path?.(self,{x:p.x,z:p.z},RIVAL.radius)?.map(q=>({x:q.x,z:q.z}))??null;}catch{way=null;}}
  while(way?.length>1&&Math.hypot(way[0].x-self.x,way[0].z-self.z)<.5)way.shift();
  const next=way?.[0];if(!next)return null;goal.position.set(next.x,p.y,next.z);return goal;
 }
 // The eye of chapter 1's player, and what she has learned to do about it. She thinks a few times a second, and at once when a light she
 // has not seen yet comes into her eye. Her own blows and Elena's are what she goes on learning from while the bout lasts.
 // As the player of chapter 1 does: out of a cut that has gone through, or not begun to bite, into a roll, when a lance is on its way.
 function breaksOff(){const threat=incoming(foe);return !!threat?.heavy&&judged!==threat.id&&threat.seconds<.34&&!duelist.biting&&breath>=BREATH.roll;}
 // What the rays of one gathered light (party-volley.js) have taken from her: together no more than one great light may.
 const poured={id:0,sum:0};let quiet=0;
 function think(dt,p,d){
  const threat=incoming(foe);if(!threat)seen=null;else{if(seen!==threat.id){seen=threat.id;seenFor=0;}seenFor+=dt;}
  const known=threat&&seenFor>=skill.see?threat:null,fresh=known&&judged!==known.id&&(!known.heavy||known.seconds<.34);
  planFor-=dt;if(!fresh&&planFor>0)return false;if(duelist.cutting&&!fresh)return false;if(fresh)judged=known.id;
  const his=battle()?.playerHp??0,most=battle()?.playerMaxHp||1,her=brain.hp;
  if(lastHer!==null)mind.reward((lastHis-his)/most*1.15-Math.max(0,lastHer-her)/brain.maxHp-.004);lastHer=her;lastHis=his;
  plan=mind.choose(stateOf({threat:known,d,breath,gathering:gathering()}));if(breath<BREATH.roll&&(plan==='side'||plan==='into'))plan=spent?'back':'guard';
  planFor=plan==='guard'?.3:plan==='back'?.45:.22;
  // Nobody waits behind the blade for ever: with nothing on its way to her she goes in after a moment. (What she had learned was to stand
  // there until the light came; before somebody who did nothing she stood for a whole minute, 2026-12-25.)
  if(plan!=='guard'||known||gathering())quiet=0;else if((quiet+=planFor)>.8&&breath>=BREATH.cut*3){quiet=0;plan='press';planFor=1.1;}
  return plan==='side'?tumble(p,d,false):plan==='into'?tumble(p,d,true):false;
 }
 const at=()=>{pos.set(self.x,ground(self.x,self.z),self.z);return pos;};
 function draw(){
  const dt=drawDt;drawDt=0;if(!fencer||disposed)return;const p=hero()?.position,y=at().y;if(active&&p)aim.set(p.x,y,p.z);else aim.set(self.x+Math.sin(self.yaw)*2,y,self.z+Math.cos(self.yaw)*2);
  if(then&&(after-=dt)<=0)holds(then);
  if(roll.on&&fencer.roll){fencer.roll(dt,{x:self.x,y,z:self.z,yaw:self.yaw,t:roll.t});fencer.cloth(dt,y);return;}
  fencer.pose(dt,{state:duelist.state,cut:duelist.blow,x:self.x,y,z:self.z,yaw:self.yaw,aim,walk:duelist.walk,rest:active?null:RESTS[bears]??null,look:active?null:sight?.()??null});fencer.trail(dt);fencer.cloth(dt,y);
 }
 return {
  foe,get active(){return active;},get ready(){return !!fencer;},get over(){return over;},self,
  // Her body, behind whatever covers the screen. Asked again after a failure, it tries again.
  load(){
   const world=api.world;scene=world?.scene;if(!scene||disposed)return Promise.resolve(false);
   return job??=Promise.resolve(makeFencer({scene,world,visible:true,trails:()=>api.swordTrails?.()!==false,base:new URL((()=>{try{return import.meta.env.BASE_URL??'./';}catch{return './';}})()+'assets/',doc.defaultView?.location?.href??'http://localhost/'),isCurrent:()=>!disposed&&api.world?.scene===scene}))
    .then(made=>{if(!made||disposed){made?.dispose();return false;}fencer=made;if(!ring){ring=createFootRing(scene);void ring?.prepare();}observer=scene.onBeforeRenderObservable?.add(draw)??null;if(!active)stand();return true;})
    .catch(error=>{job=null;if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] rival unavailable',error);return false;});
  },
  // Her line in a told scene (hero-blink.js).
  speak(seconds=0,text=null){fencer?.speak?.(seconds,text);},
  place(x,z,yaw=0){self.x=x;self.z=z;self.yaw=yaw;at();},
  get rises(){return rises;},get down(){return fallen!==null;},
  // terms: see BOUT, and reach (how wide Elena is to her blade); rise(n): she has got up for the nth time.
  begin(bout=null,{rise:heard=null}={}){
   bears=then=sight=null;terms={...BOUT,...bout};onRise=heard;rises=0;fallen=null;wait=0;door.x=self.x;door.z=self.z;door.yaw=self.yaw;mark.bodyRadius=terms.reach??.34;
   spec=known??chapterOneSpec(api.save);active=foe.active=true;over=null;clock=0;lastHer=lastHis=null;mind.begin();brain.hp=brain.maxHp=spec.hp;
   const b=battle(),combat=b?.combat;if(combat&&terms.whole)combat.hp=b.playerMaxHp??combat.maxHp??combat.hp;
   tally.textContent='';bar.classList.remove('is-risen');bar.style.setProperty('--hp','1');bar.classList.add('is-in');fencer?.show?.(true);duelist.reset();ready();
  },
  end(){ring?.step(false);active=foe.active=false;fallen=null;roll.on=false;fencer?.show?.(true);bar.classList.remove('is-in');stand();},
  // In a told scene: the sword up, or (lowered) its point to the floor.
  get lowered(){return lowered;},set lowered(on){on=on===true;if(on===lowered)return;lowered=on;if(!active)stand();},
  // Elena's light reaches her. Returns 'hit', 'blocked', or 'evaded' (she has rolled out from under it).
  take({damage,heavy=false,x=0,z=0,volley=0,last:end=false}){
   if(!active||fallen!==null||!(brain.hp>0))return 'missed';at();
   if(roll.on&&roll.t<roll.end*ROLL.safe)return 'evaded';
   const facing=x*Math.sin(self.yaw)+z*Math.cos(self.yaw)<.2,free=!roll.on&&!spent&&flinch<=0&&drink<=0,sure=skill.defend*(duelist.cutting?skill.sweep:plan==='guard'?1:skill.loose);
   if(!heavy&&free&&facing&&random()<sure){
    pay(BREATH.block);duelist.parry?.();api.world?.v03?.swordParrySparks?.(new Vector3(self.x-x*.5,pos.y+1.25,self.z-z*.5),{clash:false});sound('v04_sword_parry',{volume:.7,position:pos});
    // The last of her breath went into it: the sword is thrown wide.
    if(spent){flinch=.6;sound('guard_break',{volume:.6,position:pos});}return 'blocked';
   }
   // One great light does not end a life of hers from whole (the witch's took all 230 at once, 1.5 s into the bout; played 2026-12-25).
   const cut=Math.min(armoredDamage(damage*(last?.22:terms.might),spec.defense),Math.ceil(brain.maxHp*.6)-(volley&&volley===poured.id?poured.sum:0));if(volley){if(volley!==poured.id){poured.id=volley;poured.sum=0;}poured.sum+=Math.max(0,cut);}if(cut<=0)return 'hit';brain.hp=Math.max(0,brain.hp-cut);bar.classList.remove('is-risen');bar.style.setProperty('--hp',String(brain.hp/brain.maxHp));
   if(drink>0){drink=0;sound('ui_error',{volume:.25,position:pos});}
   if(heavy){flinch=.34;const far=!volley?.55:end?.40:.10;self.x+=x*far;self.z+=z*far;}
   battle()?.onDamage?.(new Vector3(pos.x,pos.y+1.75,pos.z),cut,heavy,'enemy',0,false,foe);return 'hit';
  },
  // One step of the bout. Returns 'lost' | 'time' once it is over: there is no winning it.
  update(dt,playing){
   drawDt=Math.min(.1,drawDt+Math.max(0,dt));if(!active||!playing||over)return over;const actor=hero(),b=battle(),combat=b?.combat;if(!actor||!fencer)return null;clock+=dt;
   // Rika is no foe of the battle's own list. Once the last beast of the cave is gone the battle rests, and with it what runs down on the
   // player: the moment after a blow in which nothing hits stayed for good, and a potion stood still (measured in play, 2026-12-25).
   if(b&&b.active===false)combat?.update?.(dt,actor,b.onDamage??nothing);
   ring?.step(terms.mark===true&&fallen===null,self,ground(self.x,self.z),clock);
   if(brain.hp<=0&&fallen===null)fall();
   if(fallen!==null){fallen+=dt;if(fallen<RIVAL.down)return over;if(rises>=terms.rises)return over='lost';rise();}
   if(wait>0)wait-=dt;
   mark.actor=actor;const p=actor.position,d=Math.hypot(p.x-self.x,p.z-self.z);
   if(still>0)still-=dt;else if(!duelist.cutting&&!roll.on&&breath<BREATH.max){breath=Math.min(BREATH.max,breath+BREATH.regen*dt);if(spent&&breath>=BREATH.enough)spent=false;}
   if(eager>0)eager-=dt;
   if(flinch>0)flinch-=dt;
   else if(roll.on)stepRoll(dt);
   else if(drink>0){
    // Drinking: she backs away, the sword down.
    duelist.update(dt,{self,foe:mark,d,crowd:1,calm:true});self.x-=Math.sin(self.yaw)*dt*1.1;self.z-=Math.cos(self.yaw)*dt*1.1;api.world?.navigation?.constrain?.(self,null,RIVAL.radius);
    if((drink-=dt)<=0){drink=0;brain.hp=Math.min(brain.maxHp,brain.hp+Math.round(brain.maxHp*DRINK.share));bar.style.setProperty('--hp',String(brain.hp/brain.maxHp));light();sound('heal_start',{volume:.5,position:at()});}
   }
   else if(wait<=0&&bottles>0&&!duelist.cutting&&brain.hp<brain.maxHp*DRINK.under&&d<=DRINK.away&&breath>=BREATH.roll)tumble(p,d,'away');
   else if(wait<=0&&bottles>0&&!duelist.cutting&&brain.hp<brain.maxHp*DRINK.under&&d>DRINK.away){bottles--;drink=DRINK.seconds;sound('potion_drink',{volume:.6,position:at()});}
   else if(wait<=0&&!(!last&&(!duelist.cutting||breaksOff())&&think(dt,p,d))){
    const held=!last&&!duelist.cutting&&plan==='guard',away=spent||!last&&plan==='back';
    const corner=steer(p,d);if(corner)mark.actor=corner;
    const step=duelist.update(dt,{self,foe:mark,d:corner?Math.max(d,RIVAL.far):d,crowd:1,calm:away||held});mark.actor=actor;
    // Far off, or fresh from a roll, she runs. Out of breath she gives ground.
    if(!duelist.cutting){if(!held&&!away&&(d>RIVAL.far||eager>0&&d>2)){step.dx*=RIVAL.run;step.dz*=RIVAL.run;}else if(held){step.dx*=.3;step.dz*=.3;if(d>1.9){step.dx+=Math.sin(self.yaw)*dt*1.5;step.dz+=Math.cos(self.yaw)*dt*1.5;}}else if(away&&d<5.2){step.dx-=Math.sin(self.yaw)*dt*1.9;step.dz-=Math.cos(self.yaw)*dt*1.9;}}before.x=self.x;before.z=self.z;
    const turn=wrap((step.yaw??self.yaw)-self.yaw);self.yaw+=Math.max(-dt*5.2,Math.min(dt*5.2,turn));self.x+=step.dx;self.z+=step.dz;
    api.world?.navigation?.constrain?.(self,before,RIVAL.radius);
    if(duelist.cutting&&duelist.stroke!==cutId){cutId=duelist.stroke;pay(BREATH.cut*(duelist.blow.on?RIVAL.tires:1));}
    if(duelist.loud&&duelist.stroke!==heardId){heardId=duelist.stroke;const heavy=duelist.heavy;sound(heavy?'v04_sword_heavy':'v04_sword_swing',{volume:heavy?.42:.36,rate:1,position:at()});}
    duelist.blows([mark],self,struck,(_,{heavy})=>{
     if(!combat||combat.invulnerable>0||!(combat.hp>0))return;const max=b.playerMaxHp??combat.maxHp??100,floor=Math.round(max*(terms.least>clock?ends():terms.ends-.06)),damage=armoredDamage(((heavy?GUARD_CUT.heavy:duelist.blow.on?GUARD_CUT.strong:GUARD_CUT.thrust)+spec.attack)*(duelist.blow.on?RIVAL.weight:1)*(last?Math.max(1,terms.blow*1.8):terms.blow),combat.defense);
     combat.hp=Math.min(combat.hp,Math.max(floor,combat.hp-damage));combat.invulnerable=Math.max(combat.invulnerable??0,.45);combat.onPlayerDamaged?.();b.playerHit?.(heavy?.42:.26);if(!terms.steady)b.playerReaction?.start?.(p.subtract(at()),{recoil:true,...(heavy?{distance:.7}:{})});
     b.onDamage?.(new Vector3(p.x,p.y+1.6,p.z),'−'+damage,false,'player',0,false);b.onChange?.(b);sound('player_hit',{volume:.6});
    });
   }
   const share=(b?.playerHp??1)/(b?.playerMaxHp||1);
   if(share<=terms.ends&&clock>=terms.least)over='lost';else if(clock>=terms.longest)over='time';
   return over;
  },
  // For the told scenes (stage-director.js): somebody with a place and a face.
  member:{npc:{id:'rika'},visual:{height:1.7,get settled(){return job;},roam(){},talk(on,at){sight=on?at??null:null;},blade:holds,get position(){return self;},place(x,y,z,yaw){self.x=x;self.z=z;self.yaw=yaw;at();}}},
  get mind(){return mind;},
  inspect:()=>({plan,breath:Math.round(breath),spent,rolling:roll.on,drinking:drink>0,bottles,spec,skill,active,ready:!!fencer,over,hp:brain.hp,rises,down:fallen!==null,clock,x:self.x,z:self.z}),
  dispose(){if(disposed)return;disposed=true;ring?.dispose();ring=null;active=foe.active=false;if(observer)scene?.onBeforeRenderObservable?.remove(observer);observer=null;fencer?.dispose();fencer=null;bar.remove();},
 };
}
