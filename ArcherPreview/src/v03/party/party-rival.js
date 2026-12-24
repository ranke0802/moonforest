// Rika at the heart of the cave (0.4, chapter 2, E33): the player is Elena, and the one who comes in with a sword is the
// heroine of chapter 1, in the stance Baltan taught her and Joachim both. She is fenced by the duel's own longsword
// (party-fencer.js visible, party-duelist.js); Elena can only throw light. The bout is not there to be won: it ends when
// Elena is worn down far enough, and the story goes on (party/chapter-stage.js).
// She cannot be killed (user 2026-12-24): struck down, she is gone, and a breath later she walks in again from where she first
// came in, whole, and quicker than before. It is what the player of chapter 1 did, seen from the other side: nothing Elena has
// lost comes back to her. A bout says how it goes (data/chapter2.js `bout`): how much each of her lives takes, when it ends.
//
// She turns small bolts aside with the blade while she holds a guard; a lance goes through. Everything of her belongs to
// one bout on one map visit (dispose()).
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {armoredDamage} from '../../equipment-stats.js';
import {createDuelist} from './party-duelist.js';
import {createPartyFencer} from './party-fencer.js';
import {lightLance} from '../strike-power.js';

// down, back: seconds she lies out of the world and until she is let at Elena again. Each return: more of the bolts turned aside, a
// harder and a quicker blade (the player of chapter 1 knows the way by then).
export const RIVAL=Object.freeze({hp:420,playerEnds:.24,longest:95,parry:.38,parryMore:.09,parryMost:.76,reach:22,radius:.36,damage:15,harder:.14,quicker:.1,down:1.15,back:.9,far:5.5,run:1.6});
// blow: what her cuts are worth. might, parry, steady: how it is when Elena is the witch: her light weighs more, less of it is turned aside, and no
// cut throws her back (each one had broken off the cast she was in). least: seconds before which the bout cannot be over: until then Elena is not brought down to `ends`, whoever plays her.
// lances: what one of her lives takes, counted in Elena's own lances, so that it is as long at any level. toll: what lies with Elena of each time she
// gets up, a share of her life. drain: the same each second. What is lost in the bout stays lost: no rest, and of a healing only a part.
const BOUT=Object.freeze({hp:RIVAL.hp,lances:0,rises:3,toll:0,drain:0,blow:1,might:1,parry:RIVAL.parry,steady:false,least:0,whole:false,ends:RIVAL.playerEnds,longest:RIVAL.longest}),KEPT=.4;
const STYLE='v04-rival-style',CSS=`
.v04-rival{position:fixed;left:50%;top:max(16px,env(safe-area-inset-top));transform:translateX(-50%);z-index:26;width:min(460px,calc(52vw / var(--v03-ui,1)));text-align:center;color:#f7e8c9;pointer-events:none;opacity:0;transition:opacity .5s ease}
.v04-rival.is-in{opacity:1}
.v04-rival b{display:block;font:600 16px/1.3 var(--v03-font,inherit);letter-spacing:.18em;margin-bottom:5px;text-shadow:0 2px 6px #000}
.v04-rival i{display:block;height:9px;border:1px solid #dfb48199;border-radius:5px;background:#17110cd0;overflow:hidden}
.v04-rival span{display:block;height:14px;margin-top:3px;font:13px/14px var(--v03-font,inherit);letter-spacing:.3em;color:#d9b6f5;text-shadow:0 1px 4px #000}
.v04-rival.is-risen i::after{transition:transform .8s cubic-bezier(.2,.7,.2,1)}
.v04-rival i::after{content:'';display:block;height:100%;width:100%;background:linear-gradient(90deg,#7a4a9c,#c79be8);transform-origin:left;transform:scaleX(var(--hp,1));transition:transform .18s ease}
html[data-v03-talk] .v04-rival,html[data-v03-cinema] .v04-rival{opacity:0}
/* On a phone the top edge is taken: his HP on the left, the notices in the middle (seen 2026-12-24). It stands where the bars of the other great foes stand. */
@media (pointer:coarse) and (max-height:480px){.v04-rival{top:calc(max(10px,env(safe-area-inset-top)) + 50px);width:min(300px,calc(40vw / var(--v03-ui,1)))}.v04-rival b{font-size:13px;margin-bottom:3px}.v04-rival i{height:7px}}
`;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

export function createPartyRival({api,doc,host,name='리카',sound=()=>{},makeFencer=createPartyFencer,random=Math.random}){
 if(doc.head&&!doc.getElementById(STYLE)){const style=doc.createElement('style');style.id=STYLE;style.textContent=CSS;doc.head.append(style);}
 const bar=doc.createElement('div'),title=doc.createElement('b'),track=doc.createElement('i'),tally=doc.createElement('span');bar.className='v04-rival';title.textContent=name;tally.setAttribute('aria-hidden','true');bar.append(title,track,tally);host?.append(bar);
 const self={x:0,z:0,yaw:0},before={x:0,z:0},pos=new Vector3(),spot=new Vector3(),aim=new Vector3(),struck={id:-1,set:new Set()},duelist=createDuelist({random});
 let fencer=null,job=null,disposed=false,active=false,clock=0,flinch=0,over=null,observer=null,drawDt=0,scene=null,cutId=-1;
 // This bout: its terms, how often she has got up, where she comes in, how long she has been down (null: she stands).
 let terms=BOUT,rises=0,fallen=null,wait=0,onRise=null,held=0,owed=0;const door={x:0,z:0,yaw:0};
 const battle=()=>api.battle,hero=()=>api.getPlayer?.()??null,ground=(x,z)=>api.world?.terrain?.heightAt?.(x,z)??0;
 const brain={hp:RIVAL.hp,maxHp:RIVAL.hp,mode:'idle',defense:null};
 const ends=()=>terms.least>clock?Math.max(terms.ends,Math.min(.62,terms.ends+.3*(1-clock/terms.least)+.03)):terms.ends;
 const parry=()=>Math.min(RIVAL.parryMost,terms.parry+RIVAL.parryMore*rises);
 // The world's own end for her (a rift of light), and the same light where she comes in.
 const light=()=>api.world?.v03?.bossSkillVfx?.mended?.({x:self.x,y:ground(self.x,self.z),z:self.z});
 function fall(){fallen=0;foe.active=false;fencer?.show?.(false);light();sound('v04_emblem_shatter',{volume:.5,rate:.8,position:at()});bar.style.setProperty('--hp','0');}
 function rise(){
  fallen=null;rises++;self.x=door.x;self.z=door.z;self.yaw=door.yaw;brain.hp=brain.maxHp;foe.active=true;wait=RIVAL.back;flinch=0;duelist.reset();fencer?.show?.(true);light();sound('v04_heartbeat',{volume:.9});
  bar.classList.add('is-risen');bar.style.setProperty('--hp','1');tally.textContent='✦'.repeat(rises);onRise?.(rises);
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
 const at=()=>{pos.set(self.x,ground(self.x,self.z),self.z);return pos;};
 function draw(){
  const dt=drawDt;drawDt=0;if(!fencer||disposed)return;const p=hero()?.position,y=at().y;if(active&&p)aim.set(p.x,y,p.z);else aim.set(self.x+Math.sin(self.yaw)*2,y,self.z+Math.cos(self.yaw)*2);
  fencer.pose(dt,{state:duelist.state,x:self.x,y,z:self.z,yaw:self.yaw,aim,walk:duelist.walk});fencer.trail(dt,duelist.state);fencer.cloth(dt,y);
 }
 return {
  foe,get active(){return active;},get ready(){return !!fencer;},get over(){return over;},self,
  // Her body, behind whatever covers the screen. Asked again after a failure, it tries again.
  load(){
   const world=api.world;scene=world?.scene;if(!scene||disposed)return Promise.resolve(false);
   return job??=Promise.resolve(makeFencer({scene,world,visible:true,trails:()=>api.swordTrails?.()!==false,base:new URL((()=>{try{return import.meta.env.BASE_URL??'./';}catch{return './';}})()+'assets/',doc.defaultView?.location?.href??'http://localhost/'),isCurrent:()=>!disposed&&api.world?.scene===scene}))
    .then(made=>{if(!made||disposed){made?.dispose();return false;}fencer=made;observer=scene.onBeforeRenderObservable?.add(draw)??null;duelist.ctrl.triggerGuard('vom_tag',{keepHolding:true});return true;})
    .catch(error=>{job=null;if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] rival unavailable',error);return false;});
  },
  place(x,z,yaw=0){self.x=x;self.z=z;self.yaw=yaw;at();},
  get rises(){return rises;},get down(){return fallen!==null;},
  // terms: {hp, rises, ends, longest, reach} (see BOUT); rise(n): she has got up for the nth time.
  begin(bout=null,{rise:heard=null}={}){
   terms={...BOUT,...bout};onRise=heard;rises=0;fallen=null;wait=0;door.x=self.x;door.z=self.z;door.yaw=self.yaw;mark.bodyRadius=terms.reach??.34;
   active=foe.active=true;over=null;clock=0;brain.hp=brain.maxHp=Math.max(terms.hp,Math.round(terms.lances*lightLance(api.attackPower?.()??0)));
   const b=battle(),combat=b?.combat;if(combat&&terms.whole)combat.hp=b.playerMaxHp??combat.maxHp??combat.hp;held=combat?.hp??0;owed=0;if(combat)combat.unrested=true;
   tally.textContent='';bar.classList.remove('is-risen');bar.style.setProperty('--hp','1');bar.classList.add('is-in');fencer?.show?.(true);duelist.reset();
  },
  end(){active=foe.active=false;const combat=battle()?.combat;if(combat)combat.unrested=false;fallen=null;fencer?.show?.(true);bar.classList.remove('is-in');duelist.leave();duelist.ctrl.triggerGuard?.('vom_tag',{keepHolding:true});},
  // Elena's light reaches her. Returns 'hit' or 'blocked'.
  take({damage,heavy=false,x=0,z=0}){
   if(!active||fallen!==null||!(brain.hp>0))return 'missed';at();
   if(!heavy&&!duelist.cutting&&random()<parry()){api.world?.v03?.swordParrySparks?.(new Vector3(self.x-x*.5,pos.y+1.25,self.z-z*.5),{clash:false});sound('v04_sword_parry',{volume:.7,position:pos});return 'blocked';}
   const cut=Math.max(1,Math.round(damage*terms.might));brain.hp=Math.max(0,brain.hp-cut);bar.classList.remove('is-risen');bar.style.setProperty('--hp',String(brain.hp/brain.maxHp));
   if(heavy){flinch=.34;self.x+=x*.55;self.z+=z*.55;}
   battle()?.onDamage?.(new Vector3(pos.x,pos.y+1.75,pos.z),cut,heavy,'enemy',0,false,foe);return 'hit';
  },
  // One step of the bout. Returns 'lost' | 'time' once it is over: there is no winning it.
  update(dt,playing){
   drawDt=Math.min(.1,drawDt+Math.max(0,dt));if(!active||!playing||over)return over;const actor=hero(),b=battle(),combat=b?.combat;if(!actor||!fencer)return null;clock+=dt;
   if(combat){
    const top=b.playerMaxHp??combat.maxHp??100,more=combat.hp-held;if(more>0)combat.hp=Math.round(held+(more>top*.08?more*KEPT:0));
    // The power that has broken out of her burns her up.
    if(terms.drain&&combat.hp>top*ends()&&(owed+=dt*top*terms.drain)>=1){const whole=Math.floor(owed);owed-=whole;combat.hp=Math.max(Math.floor(top*(terms.ends-.01)),Math.round(combat.hp)-whole);b.onChange?.(b);}held=combat.hp;
   }
   if(brain.hp<=0&&fallen===null)fall();
   if(fallen!==null){fallen+=dt;if(fallen<RIVAL.down)return over;if(rises>=terms.rises)return over='lost';rise();if(terms.toll&&combat){const top=b.playerMaxHp??combat.maxHp??100;held=combat.hp=Math.round(Math.max(Math.min(combat.hp,top*Math.max(ends(),terms.ends+.02)),combat.hp-top*terms.toll));b.onChange?.(b);}}
   if(wait>0)wait-=dt;
   mark.actor=actor;const p=actor.position,d=Math.hypot(p.x-self.x,p.z-self.z);
   if(flinch>0)flinch-=dt;
   else if(wait<=0){
    const corner=steer(p,d);if(corner)mark.actor=corner;
    const step=duelist.update(dt*(1+RIVAL.quicker*rises),{self,foe:mark,d:corner?Math.max(d,RIVAL.far):d,crowd:1});mark.actor=actor;
    // Far off she runs.
    if(d>RIVAL.far&&!duelist.cutting){step.dx*=RIVAL.run;step.dz*=RIVAL.run;}before.x=self.x;before.z=self.z;
    const turn=wrap((step.yaw??self.yaw)-self.yaw);self.yaw+=Math.max(-dt*5.2,Math.min(dt*5.2,turn));self.x+=step.dx;self.z+=step.dz;
    api.world?.navigation?.constrain?.(self,before,RIVAL.radius);
    const moving=duelist.cutting,now=duelist.state;if(moving&&now.strikeId!==cutId){cutId=now.strikeId;const heavy=(now.transition?.powerTier??1)>=3;sound(heavy?'v04_sword_heavy':'v04_sword_swing',{volume:heavy?.42:.36,rate:1,position:at()});}
    duelist.blows([mark],self,struck,(_,{power,heavy})=>{
     if(!combat||combat.invulnerable>0||!(combat.hp>0))return;const max=b.playerMaxHp??combat.maxHp??100,floor=Math.round(max*(terms.least>clock?ends():terms.ends-.06)),damage=Math.max(1,Math.round(armoredDamage(RIVAL.damage*power+max*.05,combat.defense)*terms.blow*(1+RIVAL.harder*rises)));
     held=combat.hp=Math.min(combat.hp,Math.max(floor,combat.hp-damage));combat.invulnerable=Math.max(combat.invulnerable??0,.45);combat.onPlayerDamaged?.();b.playerHit?.(heavy?.42:.26);if(!terms.steady)b.playerReaction?.start?.(p.subtract(at()),{recoil:true,...(heavy?{distance:.7}:{})});
     b.onDamage?.(new Vector3(p.x,p.y+1.6,p.z),'−'+damage,false,'player',0,false);b.onChange?.(b);sound('player_hit',{volume:.6});
    });
   }
   const share=(b?.playerHp??1)/(b?.playerMaxHp||1);
   if(share<=terms.ends&&clock>=terms.least)over='lost';else if(clock>=terms.longest)over='time';
   return over;
  },
  // For the told scenes (stage-director.js): somebody with a place and a face.
  member:{npc:{id:'rika'},visual:{height:1.7,get settled(){return job;},roam(){},talk(){},get position(){return self;},place(x,y,z,yaw){self.x=x;self.z=z;self.yaw=yaw;at();}}},
  inspect:()=>({active,ready:!!fencer,over,hp:brain.hp,rises,down:fallen!==null,clock,x:self.x,z:self.z}),
  dispose(){if(disposed)return;if(active){const combat=battle()?.combat;if(combat)combat.unrested=false;}disposed=true;active=foe.active=false;if(observer)scene?.onBeforeRenderObservable?.remove(observer);observer=null;fencer?.dispose();fencer=null;bar.remove();},
 };
}
