// Keep the authored clip names, including Meshy's original spelling.
export const ELENA_HOME=Object.freeze({x:29,z:-25.5});
export const ELENA_SIZE_SCALE=1.7/1.6;
export const ELENA_SIZE=Object.freeze({
  bodyHeight:1.7,sourceBodyHeight:1.6,scale:ELENA_SIZE_SCALE,
  radius:.34*ELENA_SIZE_SCALE,stopDistance:1.08*ELENA_SIZE_SCALE,
  separationRadius:.42*ELENA_SIZE_SCALE,contactScale:ELENA_SIZE_SCALE,
  reviewFocusHeight:1.45*ELENA_SIZE_SCALE,
});
// The authored body is 2.7 m; the manifest's 3.2 m includes the halo.
// Keep the packed rig untouched and apply this one ratio to world dimensions.
export const MOURNING_SIZE_SCALE=4.5/2.7;
export const MOURNING_SIZE=Object.freeze({
  bodyHeight:4.5,sourceBodyHeight:2.7,radius:.9*MOURNING_SIZE_SCALE,
  separationRadius:1.1*MOURNING_SIZE_SCALE,stopDistance:3*MOURNING_SIZE_SCALE,
  contactScale:3*MOURNING_SIZE_SCALE,renderRangePadding:3*MOURNING_SIZE_SCALE,
  sightHeight:3.5*(4.5/5.7),sightRadius:6.3*(4.5/5.7),slamAdvance:.9*(4.5/5.7),chargeDistance:6.3*(4.5/5.7),
  homeRadius:9.5,engagementRange:8+.9*(MOURNING_SIZE_SCALE-1),homeDetectionRange:12+.9*(MOURNING_SIZE_SCALE-1),
});
export const ELENA_SPELLS=Object.freeze([
  {name:'mage_soell_cast_6',label:'붉은 마력로',pattern:'corridor',impact:.58,range:10,damage:28},
  {name:'mage_soell_cast_2',label:'타락의 부채',pattern:'fan',impact:.60,range:8,damage:26},
  {name:'mage_soell_cast_3',label:'금단의 고리',pattern:'ring',impact:.58,range:7,damage:30},
  {name:'mage_soell_cast_4',label:'교차하는 저주',pattern:'cross',impact:.58,range:9,damage:26},
  {name:'mage_soell_cast_5',label:'추모의 의식',pattern:'cluster',impact:.58,range:9,damage:34},
  {name:'mage_soell_cast_7',label:'성역의 균열',pattern:'fan',impact:.58,range:10,damage:30},
  {name:'Axe_Spin_Attack',label:'붉은 환상진',pattern:'ring',impact:.60,range:5,damage:25},
].map(s=>Object.freeze({...s,kind:'ground'})));
export const ELENA_CAST=ELENA_SPELLS[0];
export const ELENA_SPIN=ELENA_SPELLS.at(-1); // Animation only; now an area spell.
export const ELENA_ACTIVE_CLIPS=Object.freeze(['Elena_Idle','Walking','Running','Knock_Down','Stand_Up9',...ELENA_SPELLS.map(s=>s.name)]);
export const MOURNING_SPELLS=Object.freeze([
  ['corridor','비탄의 격류',13,38],['fan','절규의 부채',11,36],['ring','상실의 고리',10,40],
  ['cross','갈라진 성역',12,36],['cluster','추모의 낙인',10,38],
].map(([pattern,label,range,damage])=>Object.freeze({name:'cast',label,pattern,motion:pattern==='ring'||pattern==='cluster'?'cast_slam':pattern==='fan'||pattern==='cross'?'cast_alternate':'cast',range:Math.min(14,range*MOURNING_SIZE_SCALE),damage,kind:'ground',impact:.55})));
// Chapter one uses the packed actors' original animations with different combat footprints.
const saintRay=Object.freeze({...ELENA_SPELLS[0],label:'데스레이',magic:'ray',damage:120,halfWidth:.68});
const saintPoison=Object.freeze({...ELENA_SPELLS[1],label:'침식의 독구름',magic:'poison',damage:33,area:2.5,seconds:6});
// 0.4 rites (v03/elena-rites.js): spells that go on by themselves after the cast. self: her own circle, not the player's
// place; reach: how near the player must be for it to be worth casting (metres, [from,to]).
const saintPillars=Object.freeze({...ELENA_SPELLS[4],label:'속죄의 기둥',magic:'pillars',damage:58,area:1.3,range:11,reach:Object.freeze([0,12])});
const saintShards=Object.freeze({...ELENA_SPELLS[5],label:'깨진 성표',magic:'shards',damage:44,range:10,halfAngle:.72,reach:Object.freeze([2.4,10])});
const saintDrain=Object.freeze({...ELENA_SPELLS[2],label:'뒤집힌 치유',magic:'drain',damage:62,area:4.1,range:10,self:true,reach:Object.freeze([0,5.2])});
const witchRay=Object.freeze({...MOURNING_SPELLS[0],label:'팔연 데스레이',magic:'ray',damage:125,halfWidth:.82,shots:8});
const witchHands=Object.freeze({...MOURNING_SPELLS[2],label:'지옥의 손아귀',magic:'hands',area:2.8});
const witchPoison=Object.freeze({...MOURNING_SPELLS[1],label:'비탄의 독지대',magic:'poison',area:3.5,damage:38,seconds:10});
const witchSummon=Object.freeze({...MOURNING_SPELLS[4],label:'망자의 부름',magic:'summon',area:2.4});
const witchSwords=Object.freeze({...MOURNING_SPELLS[3],label:'장송의 검진',magic:'swords',damage:72,area:2.2,range:14,reach:Object.freeze([0,14])});
const witchWail=Object.freeze({...MOURNING_SPELLS[2],label:'통곡의 파문',magic:'wail',motion:'cast_slam',damage:64,area:2.6,range:14,self:true,reach:Object.freeze([0,11])});
// The order of the first round; after it she draws from a bag without repeating herself (ElenaBrain.nextRite). One death
// ray among five spells (user 2026-12-22: "너무 데스레이만 남발하지말고").
const saintMagic=Object.freeze([saintPillars,saintRay,saintShards,saintPoison,saintDrain]), witchMagic=Object.freeze([witchSwords,witchRay,witchWail,witchHands,witchPoison]);
// Phase 1 cycles across the 6 authored spell-cast clips already bundled in elena.json so she never looks repetitive.
const SAINT_CAST_CLIPS=Object.freeze({
  ray:Object.freeze(['mage_soell_cast_6','mage_soell_cast_4','mage_soell_cast_7']),
  poison:Object.freeze(['mage_soell_cast_2','mage_soell_cast_3','mage_soell_cast_5']),
  pillars:Object.freeze(['mage_soell_cast_5','mage_soell_cast_3']),
  shards:Object.freeze(['mage_soell_cast_7','mage_soell_cast_2']),
  drain:Object.freeze(['mage_soell_cast_3','mage_soell_cast_5']),
});
export const DEATH_RAY_INTERVAL=.48;
export function spellImpact(spec,duration){return Math.min(Math.max(1,duration*spec.impact),duration-.25);}
export const SAINT_CAST_RATE=1.4;
export const MOURNING_CAST_RATE=1.4;
export const MOURNING_WALK_RATE=1.4;
// Give the enlarged floor patterns a readable lead-in, then play the authored
// cast at the requested 1.4x speed. Release still matches its 1.65 s pose.
export const MOURNING_CAST_LEAD_IN=.65;
export const MOURNING_MOVEMENT=Object.freeze({walkSpeed:+(.3368*MOURNING_SIZE_SCALE*MOURNING_WALK_RATE).toFixed(3),skitterSpeed:3.6,chargeSpeed:5.4,chargeWarning:.9,chargeDamage:42,gaitCap:8});
const MOURNING_MOVE_ORDER=['walk','skitter','walk','charge'];

export class ElenaBrain {
  constructor(durations,{mourning=false,chapterMagic=false}={}){
    this.durations=durations;this.mourning=mourning;this.chapterMagic=chapterMagic;this.spells=chapterMagic?(mourning?witchMagic:saintMagic):(mourning?MOURNING_SPELLS:ELENA_SPELLS);this.summoned=false;this.poisonWait=0;
    this.idle=mourning?'idle':'Elena_Idle';this.walk=mourning?'walk':'Walking';
    this.hp=this.maxHp=mourning?1800:1200;this.serial=0;this.stagger=0;this.flash=0;this.flashDuration=.18;
    this.wait=1.2;this.nextSpell=0;this.movementTurn=0;this.moveKind=null;this.visited=new Set();this.start(this.idle,'idle');
  }
  start(state,mode){this.state=state;this.mode=mode;this.time=0;this.serial++;this.impacted=false;this.castLeadInRemaining=mode==='attack'&&this.mourning?MOURNING_CAST_LEAD_IN:0;this.visited.add(state);if(mode!=='move')this.repositioning=false;if(mode==='attack'&&!this.mourning&&!this.chapterMagic)this.spell=this.spells.find(s=>s.name===state)??this.spell;}
  configureAttacks(config={}){const old=this.attackSettings;if(old?.custom!==config.custom||old?.sequence?.join('|')!==config.sequence?.join('|'))this.customSpellIndex=0;this.attackSettings=config;}
  // 0.3 story fight (v03/elena-fight.js sets v03Phases; 0.2 never does): phase one shows each
  // spell once in order, then draws them from a shuffled bag (no spell twice in a row); from half
  // health its moves between casts are a quarter shorter. Phase two follows a charge with the
  // ring of loss from 30 % health, also when the charge was cut short (a hit, a parry: Astra 0023).
  // pattern: that spell now, outside the rotation.
  cast(pattern=null){
    const config=this.attackSettings,sequence=config?.custom?config.sequence:null;
    const forced=pattern?(this.chapterMagic&&this.mourning&&pattern==='ring'?MOURNING_SPELLS[2]:this.spells.find(s=>s.pattern===pattern)??null):null;
    const id=!forced&&sequence?.length?sequence[(this.customSpellIndex??0)%sequence.length]:null;
    if(id)this.customSpellIndex=(this.customSpellIndex??0)+1;
    if(forced)this.spell=forced;
    else if(this.chapterMagic&&!id){this.spell=this.nextRite();this.nextSpell++;}
    else{
      const index=this.v03Phases===true&&!this.mourning&&this.nextSpell>=this.spells.length?this.drawSpell():this.nextSpell%this.spells.length;
      this.spell=(id&&this.spells.find(s=>(this.mourning?s.pattern:s.name)===id))||this.spells[index];this.lastSpell=index;this.nextSpell++;
    }
    // summonFailed (v03/elena-chapter-magic.js): nobody could rise. She tries once more, then goes on with her own spells
    // (without it every cast after half health was the empty call).
    if(this.chapterMagic&&this.mourning&&!this.summoned&&!(this.summonFailed>=2)&&this.hp<=this.maxHp*.5)this.spell=witchSummon;
    this.raysFired=0;
    this.afterCharge=false;
    // Snapshot on cast entry: changing the slider mid-telegraph cannot jump
    // release time or make warning progress run backwards.
    this.castSpeed=Number.isFinite(config?.speed)?Math.max(.5,Math.min(2,config.speed)):1;
    let clip=this.spell.name;
    if(this.chapterMagic&&!this.mourning){
      const pool=SAINT_CAST_CLIPS[this.spell.magic];
      if(pool?.length){
        const available=pool.filter(name=>Number.isFinite(this.durations?.[name])&&this.durations[name]>0);
        if(available.length){
          const turn=(this.saintClipTurn??0);this.saintClipTurn=turn+1;
          clip=available[turn%available.length];
        }
      }
    }
    this.start(clip,'attack');return this.spell;
  }
  // 0.4: the next spell of the chapter's Elena. The first round in its order, then a shuffled bag; never the same one
  // twice in a row, no second poison while the first still stands, two other spells between two death rays, and only what
  // reaches the player from here.
  nextRite(){
    const spells=this.spells,n=spells.length,distance=this.distance??6,random=this.random??Math.random;
    const ready=i=>i!==this.lastSpell&&!(spells[i].magic==='poison'&&this.poisonWait>0)&&!(spells[i].magic==='ray'&&this.sinceRay<2),fits=i=>ready(i)&&(!spells[i].reach||distance>=spells[i].reach[0]&&distance<=spells[i].reach[1]);
    const queue=this.riteQueue??=spells.map((_,i)=>i);
    let at=queue.findIndex(fits);
    if(at<0){
      // Nothing left in this round reaches the player from here: the next round is shuffled in behind it.
      const round=[];for(let i=0;i<n;i++)if(!queue.includes(i))round.push(i);
      for(let i=round.length-1;i>0;i--){const j=Math.floor(random()*(i+1)),k=round[i];round[i]=round[j];round[j]=k;}
      queue.push(...round);at=queue.findIndex(fits);if(at<0)at=queue.findIndex(ready);if(at<0)at=0;
    }
    const index=queue.splice(at,1)[0];this.lastSpell=index;this.sinceRay=spells[index].magic==='ray'?0:(this.sinceRay??2)+1;return spells[index];
  }
  drawSpell(){
    const bag=this.bag??=[],n=this.spells.length,random=this.random??Math.random;
    if(!bag.length){
      for(let i=0;i<n;i++)bag.push(i);
      for(let i=n-1;i>0;i--){const j=Math.floor(random()*(i+1)),k=bag[i];bag[i]=bag[j];bag[j]=k;}
      // pop() takes from the end: the first draw of a new bag is never the spell just cast.
      if(n>1&&bag[n-1]===this.lastSpell){const k=bag[0];bag[0]=bag[n-1];bag[n-1]=k;}
    }
    return bag.pop();
  }
  get hasted(){return this.v03Phases===true&&!this.mourning&&this.hp>0&&this.hp<=this.maxHp*.5;}
  get ringDue(){return this.v03Phases===true&&this.mourning&&this.afterCharge===true&&this.hp>0&&this.hp<=this.maxHp*.3;}
  reposition(){
    this.start(this.walk,'move');this.repositioning=true;
    if(this.mourning){this.moveKind=MOURNING_MOVE_ORDER[this.movementTurn++%MOURNING_MOVE_ORDER.length];this.repositionRemaining=this.moveKind==='charge'?2.2:this.moveKind==='skitter'?1.45:2.3;this.afterCharge=this.moveKind==='charge';}
    else this.repositionRemaining=(2.2+(this.nextSpell%3)*.25)*(this.hasted?.75:1);
  }
  finishReposition(){
    this.repositionRemaining=0;
    if(this.mourning)this.cast(this.ringDue?'ring':null);
    else{this.start(this.idle,'idle');this.wait=this.hasted?.25:.4;}
  }
  redirectMovement(kind='walk'){
    this.start(this.walk,'move');this.repositioning=true;this.moveKind=kind;
    this.repositionRemaining=kind==='skitter'?1.45:2.3;
  }
  cancelCast(){if(this.mode!=='attack')return false;this.start(this.idle,'idle');this.wait=1.2;return true;}
  cancelMovement(){if(!this.repositioning)return false;this.start(this.idle,'idle');this.repositionRemaining=0;this.moveKind=null;return true;}
  get defense(){return null;}
  get effectiveCastDuration(){const raw=this.durations?.[this.state]??1;return this.chapterMagic&&!this.mourning&&this.mode==='attack'?Math.min(raw,3.4):raw;}
  get attackPlaybackRate(){return (this.mourning?MOURNING_CAST_RATE:SAINT_CAST_RATE)*(this.castSpeed??1);}
  get castWarningDuration(){return (this.mourning?MOURNING_CAST_LEAD_IN:0)+spellImpact(this.spell,this.effectiveCastDuration)/this.attackPlaybackRate;}
  get castWarningElapsed(){return (this.mourning?MOURNING_CAST_LEAD_IN-this.castLeadInRemaining:0)+this.time/this.attackPlaybackRate;}
  get label(){return this.mode==='attack'?this.spell?.label:this.repositioning?(this.mourning?this.moveKind==='charge'?(this.time<MOURNING_MOVEMENT.chargeWarning?'돌진 예고':'비탄의 돌진'):this.moveKind==='skitter'?'급속 횡이동':'끊임없는 배회':'자리 바꾸기'):({idle:'경계',move:'접근',down:'쓰러짐',recover:'일어나기',dead:this.mourning?'비탄의 끝':'광폭화'})[this.mode]??'경계';}
  hit({damage=14,heavy=false,stun=0,interruptsBoss=false,keepPattern=false,noKnockdown=false}={}){
    if(this.hp<=0)return false;
    this.hp=Math.max(0,this.hp-damage);this.flash=this.flashDuration;
    if(!this.hp){this.stagger=0;this.start(this.mourning?'dead':'Knock_Down','dead');}
    else if(keepPattern)return true;
    else if(heavy&&!noKnockdown&&!this.mourning&&!['down','recover'].includes(this.mode)){this.stagger=0;this.start('Knock_Down','down');}
    else if(this.mourning&&this.chapterMagic){
      // 0.3 Mourning Witch boss super-armor: heavy sword strikes (Judgment/Starfall/Plunge),
      // interruptsBoss flags, and short sword-wave stuns (<1s) never interrupt her cast or charge.
      // Only a full defensive stun (>=1s, e.g., shield push) or parry() can break her posture.
      if(stun>=1&&!['down','recover'].includes(this.mode)){
        this.stagger=Math.max(this.stagger,stun);
        if(this.mode==='attack'||(this.repositioning&&this.moveKind==='charge')){this.start(this.idle,'idle');this.wait=1.2;}
      }
    }
    else if((heavy||stun||interruptsBoss)&&!['down','recover'].includes(this.mode)){
      this.stagger=Math.max(this.stagger,stun||.35);
      if(this.mode==='attack'||(this.mourning&&this.repositioning&&this.moveKind==='charge')){this.start(this.idle,'idle');this.wait=1.2;}
    }
    return true;
  }
  parry(){this.stagger=1;this.impacted=true;if(this.mode==='attack'||(this.mourning&&this.repositioning&&this.moveKind==='charge')){this.start(this.idle,'idle');this.wait=1.2;}}
  update(dt,distance,playerAlive,{manual=false}={}){
    this.distance=distance;
    this.flash=Math.max(0,this.flash-dt);this.poisonWait=Math.max(0,this.poisonWait-dt);const events=[];
    if(this.stagger>0){this.stagger=Math.max(0,this.stagger-dt);return {events,speed:0};}
    // time stays in authored clip seconds: pose, corrective morphs, telegraph
    // progress and release all use this same accelerated cast clock.
    const lead=this.mode==='attack'?Math.min(dt,this.castLeadInRemaining):0;
    this.castLeadInRemaining-=lead;
    this.time+=(dt-lead)*(this.mode==='attack'?this.attackPlaybackRate:1);if(this.hp<=0)return {events,speed:0};
    const duration=this.effectiveCastDuration;
    if(this.mode==='down'){if(this.time>=duration)this.start('Stand_Up9','recover');return {events,speed:0};}
    if(this.mode==='recover'){if(this.time>=duration){this.start(this.idle,'idle');this.wait=.9;}return {events,speed:0};}
    if(!playerAlive){if(this.mode!=='idle')this.start(this.idle,'idle');return {events,speed:0};}
    if(this.mode==='attack'){
      const attack=this.spell;
      const release=spellImpact(attack,duration),shots=attack.shots??1;
      if(!this.impacted&&this.time>=release+(this.raysFired??0)*DEATH_RAY_INTERVAL*this.attackPlaybackRate){
        this.raysFired=(this.raysFired??0)+1;this.impacted=this.raysFired>=shots;events.push(attack);
        if(attack.magic==='poison')this.poisonWait=attack.seconds;
      }
      // Keep the release event even when a long frame crosses the clip's end.
      if(this.time>=duration&&this.impacted&&!events.length){if(manual){this.start(this.idle,'idle');this.wait=1.2;}else this.reposition();}
      return {events,speed:0};
    }
    if(manual)return {events,speed:0};
    if(this.repositioning){
      this.repositionRemaining-=dt;
      if(this.repositionRemaining<=0){this.finishReposition();return {events,speed:0};}
      if(!this.mourning)return {events,speed:1.1};
      const speed=this.moveKind==='charge'?(this.time<MOURNING_MOVEMENT.chargeWarning?0:MOURNING_MOVEMENT.chargeSpeed):this.moveKind==='skitter'?MOURNING_MOVEMENT.skitterSpeed:MOURNING_MOVEMENT.walkSpeed;
      return {events,speed};
    }
    // Phase two has no idle gap. Each movement action leads to a fresh cast,
    // preserving frame-zero aim locking and the full ground-spell warning.
    if(this.mourning){if(this.ringDue)this.cast('ring');else this.reposition();return {events,speed:0};}
    this.wait-=dt;
    if(distance<=10&&this.wait<=0){this.cast();return {events,speed:0};}
    if(distance>5){const state=this.mourning?'walk':distance>7?'Running':'Walking';if(this.state!==state)this.start(state,'move');return {events,speed:this.mourning?MOURNING_MOVEMENT.walkSpeed:distance>7?2.1:1.1};}
    if(this.mode!=='idle')this.start(this.idle,'idle');
    return {events,speed:0};
  }
}
