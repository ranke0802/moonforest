import {CHAPTER_BOSS_ATTACKS} from './chapter-boss-attacks.js';

// Metres and seconds in the chapter maps. Attack animation time is normalized
// to the published wind-up and recovery, independently of its source frame rate.
export const CHAPTER_COMBAT = {
  'goblin-warrior': {name:'전사 · 고블린', hp:415, damage:68, speed:2.35, reach:1.42, windup:.52, recover:.52, cooldown:.64},
  'goblin-archer': {name:'궁수 · 고블린', hp:392, damage:67, speed:1.95, reach:7.6, windup:.72, recover:.58, cooldown:1.15, missile:'arrow', velocity:11, push:.45},
  'goblin-shaman': {name:'주술사 · 고블린', hp:428, damage:77, speed:1.6, reach:6.5, windup:1.1, recover:.75, cooldown:1.4, missile:'spell', velocity:6.2, push:.8},
  // The club telegraphs each heavy contact for 0.3 s.
  'hobgoblin-boss': {name:'홉 · 고블린', boss:true, hp:1000, damage:94, speed:1.95, reach:2.64, windup:.88, recover:.85, cooldown:.9, heavy:true, telegraph:.3},
  'ghoul-warrior': {name:'전사 · 구울', boss:true, hp:720, damage:42, speed:2.55, reach:2.18, windup:.48, recover:.62, cooldown:.72},
  // strike: where in its Attack clip the claw is out (the middle for the drawn bow and the raised staff); line: attack-lines.js.
  zombie: {name:'좀비', hp:138, damage:19, speed:1.04, reach:1.36, windup:.82, recover:.78, cooldown:.85, strike:.28, line:'high_left'},
};

export const GOBLIN_FAMILY = new Set(['goblin-warrior', 'goblin-archer', 'goblin-shaman', 'hobgoblin-boss']);
export const HOBGOBLIN_DOWN_POISE_HITS = 3;
// Telegraph: the hold starts this many seconds before the heavy contact; glow strength (hit flash is .23 s).
const TELEGRAPH_LEAD=.12,TELEGRAPH_FLASH=.3;
const labels = {idle:'대기', move:'이동', attack:'공격', dead:'격파', hit:'경직', down:'다운', recover:'기상'};
// Metres outside its reach a foe waits while another one attacks (boss-encounter.js attack turn).
const HOVER=1.6;
export class ChapterEnemyBrain {
  constructor(profile, durations, kind) {
    this.permit=true;this.kind=kind;this.isGoblinFamily=GOBLIN_FAMILY.has(kind);
    this.profile=profile;this.durations=durations;this.hp=this.maxHp=profile.hp;
    this.visited=new Set();this.flash=0;this.flashDuration=.23;this.stagger=0;this.serial=0;
    this.heavyPoiseHits=0;this.downHold=0;this.downEnd=0;
    this.wait=.35;this.hasSight=false;this.engaged=false;this.returning=false;
    this.moves=CHAPTER_BOSS_ATTACKS[kind];
    this.nextMove=0;this.guardFacing=true;
    this.flankDir=1;this.flankTimer=2.4;this.retreatRemaining=0;this.retreatCooldown=0;
    // One events list and one result per brain, refilled by every update(): the encounter consumes them in the
    // same frame (pendingEvents aliases the list until poseAndContacts replaces it) and keeps neither.
    this.events=[];this.result={events:this.events,speed:0,strafe:0,retreat:false};
    this.change('idle','idle');
  }
  change(state,mode) {
    this.state=state;this.mode=mode;this.serial++;this.time=0;this.elapsed=0;
    this.impacted=false;this.move=null;this.nextHit=0;this.poseKey=1;this.visited.add(state);this.hold=0;this.heldHit=-1;
  }
  get label(){return labels[this.mode];}
  get defense(){
    const guard=this.move?.guard;
    return this.guardFacing&&guard&&this.elapsed>=guard.from&&this.elapsed<guard.to?'block':null;
  }
  advanceMove(dt,events){
    const move=this.move,tele=this.profile.telegraph,pending=move.hits[this.nextHit];
    // profile.telegraph (seconds): the pose holds just before a heavy hit and glows once.
    if(tele>0&&pending?.heavy&&this.heldHit!==this.nextHit&&this.elapsed+dt>=pending.at-TELEGRAPH_LEAD){
      if(!(this.hold>0)){this.telegraphSerial=(this.telegraphSerial??0)+1;if(this.flash<TELEGRAPH_FLASH){this.flash=TELEGRAPH_FLASH;this.flashDuration=TELEGRAPH_FLASH*2;}}
      // A long frame reaches the hold point, holds, and goes on with what is left of it.
      const lead=pending.at-TELEGRAPH_LEAD;let left=dt-Math.max(0,lead-this.elapsed);this.elapsed=Math.max(this.elapsed,lead);
      const used=Math.min(left,tele-this.hold);this.hold+=used;left-=used;
      if(this.hold>=tele-1e-9){this.heldHit=this.nextHit;this.hold=0;}
      dt=left;
    }
    const previous=this.elapsed;
    this.elapsed+=dt;
    const now=this.elapsed;
    while(this.nextHit<move.hits.length&&now>=move.hits[this.nextHit].at){
      const hit=move.hits[this.nextHit++];
      if(this.hasSight)events.push({
        type:'attack',kind:'melee',name:move.id,pass:this.nextHit,
        damage:Math.round(this.profile.damage*hit.power),heavy:!!hit.heavy,push:hit.push??0,reach:move.reach,facing:move.facing,
      });
    }
    // Show the warning again during the wind-up of a separate follow-up.
    const next=move.hits[this.nextHit];
    this.impacted=!next||(this.nextHit>0&&next.at-now>.5);
    const poses=move.poses;
    while(this.poseKey<poses.length-1&&now>poses[this.poseKey][0])this.poseKey++;
    const before=poses[this.poseKey-1],after=poses[this.poseKey],start=before[0],from=before[1],end=after[0],to=after[1];
    const mix=Math.min(1,(now-start)/(end-start));
    this.time=this.durations.attack*(from+(to-from)*mix);
    const step=move.step;
    let travelled=0;
    if(step){
      const seconds=Math.max(0,Math.min(now,step.to)-Math.max(previous,step.from));
      travelled=step.metres*seconds/(step.to-step.from);
    }
    if(now>=poses.at(-1)[0]){this.change('idle','idle');this.wait=this.profile.cooldown;}
    return this.out(events,dt>0?travelled/dt:0);
  }
  triggerKnockdown(anyone=false){
    if(this.hp<=0||!(anyone||this.isGoblinFamily)||this.mode==='down'||this.mode==='recover')return false;
    const dDur=Math.max(.4,this.durations?.death??1.0);
    this.downEnd=dDur*.85;this.downHold=.55;this.heavyPoiseHits=0;this.stagger=0;
    this.change('death','down');
    return true;
  }
  hit({damage=18,heavy=false,stun=0,knockdown=false,forceDown=false,keepPattern=false,noKnockdown=false,brief=false}={}) {
    if(this.hp<=0)return false;
    this.hp=Math.max(0,this.hp-damage);this.flash=this.flashDuration=.23;
    if(!this.hp){this.change('death','dead');this.stagger=0;return true;}
    this.engaged=true;this.returning=false;
    if(this.mode==='down'||this.mode==='recover')return true;
    // Opened by a parry and struck from above (blade-rules.js): whoever it is goes down.
    if(forceDown&&!noKnockdown){this.triggerKnockdown(true);return true;}
    if(this.isGoblinFamily&&!noKnockdown){
      if(!this.profile.boss&&(heavy||knockdown||forceDown)){
        this.triggerKnockdown();
        return true;
      }
      if(this.profile.boss){
        if(forceDown){this.triggerKnockdown();return true;}
        if(heavy||knockdown){
          this.heavyPoiseHits=(this.heavyPoiseHits??0)+1;
          if(this.heavyPoiseHits>=HOBGOBLIN_DOWN_POISE_HITS){
            this.triggerKnockdown();
            return true;
          }
        }
      }
    }
    if(keepPattern)return true;
    this.change('hit','hit');this.stagger=brief?stun:Math.max(heavy?.48:.25,stun);
    return true;
  }
  parry(){if(!this.hp)return false;if(this.mode==='down'||this.mode==='recover')return true;this.change('hit','hit');this.stagger=.92;return true;}
  out(events,speed,strafe=0,retreat=false){const result=this.result;result.events=events;result.speed=speed;result.strafe=strafe;result.retreat=retreat;return result;}
  update(dt,distance,available=true) {
    this.flash=Math.max(0,this.flash-dt);this.wait=Math.max(0,this.wait-dt);
    this.retreatCooldown=Math.max(0,this.retreatCooldown-dt);
    this.flankTimer-=dt;if(this.flankTimer<=0){this.flankTimer=2.4;this.flankDir=-this.flankDir;}
    const events=this.events, p=this.profile;if(events.length)events.length=0;
    if(this.mode==='dead'){
      this.time=Math.min(this.durations.death,this.time+dt);return this.out(events,0);
    }
    if(this.mode==='down'){
      this.retreatRemaining=0;
      const end=this.downEnd||Math.max(.4,(this.durations?.death??1)*.85);
      if(this.time<end){
        this.time=Math.min(end,this.time+dt*1.35);
      }else if(this.downHold>0){
        this.downHold=Math.max(0,this.downHold-dt);
      }else{
        this.change('death','recover');
        this.time=end;
      }
      return this.out(events,0);
    }
    if(this.mode==='recover'){
      this.retreatRemaining=0;
      this.time=Math.max(0,this.time-dt*1.55);
      if(this.time<=0){
        this.change('idle','idle');
        this.wait=Math.min(this.profile.cooldown??.6,.35);
      }
      return this.out(events,0);
    }
    if(this.stagger>0){
      this.retreatRemaining=0;
      this.time=Math.min(this.durations.hit,this.time+dt);this.stagger=Math.max(0,this.stagger-dt);
      if(this.stagger<=0)this.change('idle','idle');
      return this.out(events,0);
    }
    if(this.mode==='attack'&&(!this.engaged||!available))this.change('idle','idle');
    if(this.mode==='attack'){
      this.retreatRemaining=0;
      if(this.move)return this.advanceMove(dt,events);
      this.elapsed+=dt;
      // For the drawn bow and the cast the authored release is at the middle of the
      // clip; a claw's is where profile.strike says. Keep its timing legible on all rigs.
      const strike=p.strike??.5,ratio=this.elapsed<p.windup?strike*this.elapsed/p.windup:strike+(1-strike)*(this.elapsed-p.windup)/p.recover;
      this.time=this.durations.attack*Math.min(1,ratio);
      if(!this.impacted&&this.elapsed>=p.windup){
        this.impacted=true;
        if(this.hasSight)events.push({type:'attack',kind:p.missile??'melee',damage:p.damage,push:p.push??0});
      }
      if(this.elapsed>=p.windup+p.recover){this.change('idle','idle');this.wait=p.cooldown;}
      return this.out(events,0);
    }
    const pursue=this.engaged&&available;
    // Ranged foes (goblin archer / shaman): back away during cooldown if the warrior rushes close.
    if(pursue&&!this.returning&&p.missile&&this.hasSight){
      if(this.retreatRemaining>0){
        this.retreatRemaining=Math.max(0,this.retreatRemaining-dt);
        if(distance<5.2){
          if(this.mode!=='move')this.change('walk','move');
          this.time=(this.time+dt*(this.durations.walk/1.1))%Math.max(.1,this.durations.walk);
          return this.out(events,p.speed*1.15,0,true);
        }
        this.retreatRemaining=0;
      }else if(this.wait>0&&distance<3.8&&this.retreatCooldown<=0){
        this.retreatRemaining=.85;this.retreatCooldown=3.4;
        if(this.mode!=='move')this.change('walk','move');
        this.time=(this.time+dt*(this.durations.walk/1.1))%Math.max(.1,this.durations.walk);
        return this.out(events,p.speed*1.15,0,true);
      }
    }else this.retreatRemaining=0;
    const move=this.moves?.[this.nextMove],startReach=p.reach*(move?.startReach??1);
    // permit (boss-encounter.js, 0.3): false while another foe's attack is under way. Then it circles
    // outside its reach (HOVER) to flank instead of freezing in place, and strikes when its turn comes.
    if(pursue&&this.hasSight&&distance<=startReach&&this.wait<=0&&this.permit!==false){
      this.change('attack','attack');
      if(move){
        this.move=move;
        this.nextMove=(this.nextMove+1)%this.moves.length;
        this.time=this.durations.attack*move.poses[0][1];
      }
      return this.out(events,0);
    }
    const keep=this.permit===false?p.reach+HOVER:p.reach;
    const flanking=pursue&&!this.returning&&!p.missile&&this.hasSight&&this.permit===false&&distance<=keep+1.4&&distance>=p.reach+.35;
    if(flanking){
      if(this.mode!=='move')this.change('walk','move');
      this.time=(this.time+dt*(this.durations.walk/1.25))%Math.max(.1,this.durations.walk);
      return this.out(events,p.speed*.56,this.flankDir,false);
    }
    const moving=this.returning||(pursue&&(distance>keep||!this.hasSight));
    const state=moving?'walk':'idle',mode=moving?'move':'idle';
    if(this.mode!==mode)this.change(state,mode);
    this.time=(this.time+dt*(moving?(this.durations.walk/1.1):1))%Math.max(.1,this.durations[state]);
    return this.out(events,moving?p.speed:0);
  }
}
