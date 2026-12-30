import { BOSS_BY_NAME } from './boss-spec.js';
import { CombatMusicGate } from './combat-music-gate.js';
import { TAP_BEATS } from './longsword-review/tap-cuts.js';
const attacks={slash:[[.30,'slash']],attack:[[.48,'slash'],[1.04,'slash']],judgment:[[.2,'jump'],[.86,'slash_heavy'],[1.42,'land']],shieldPush:[[0,'shield_up'],[1.0,'slash_heavy']],
  // 0.3 Chain of Light: the throw starts in the push clip at .55 and lets go at 1.05 (v03/data/light-chain.js).
  chainThrow:[[.55,'shield_up'],[1.05,'slash']]};
// 0.4: a tap as a cut of the longsword (result.cut) is one passage of the blade, heard as it comes; in the clock of the old clips.
const cuts=Object.freeze({slash:Object.freeze([Object.freeze([TAP_BEATS.slash.sound*1.5,'slash'])]),attack:Object.freeze([Object.freeze([TAP_BEATS.attack.sound*3,'slash'])])});
// NO_ENCOUNTERS is only read (a frozen array would make the gate's for-of polymorphic).
const NO_ENCOUNTERS=[],EQUIP_SOFT=Object.freeze({volume:.5}),LAND_SOFT=Object.freeze({volume:.4});
// boss()'s tests as module functions (no closure per frame).
const heardBoss=b=>b.kind!=='elena'||b.engaged||(!b.corpseGone&&b.brain?.hp<=0),livingBoss=boss=>boss.active&&boss.brain.hp>0,scoreBoss=b=>b.kind!=='goblin'&&!b.regularWolfId;
// One recorded growl serves every beast; its pitch goes with the size of the throat (0.4, 2026-12-23, user: "이상한 소리와 함께" of
// the hollow thump that warned of a wolf: a fox and a wolf spoke with the bear's voice, and a tone was laid over it).
export const BEAST_VOICE=Object.freeze({fox:1.6,'wolf-3':1.34,'gray-wolf':1.3,'stylized-wolf':1.26,boar:1.08,wolf:.94,'hobgoblin-boss':.86,'ghoul-warrior':.8,zombie:1.12});
export const beastVoice=foe=>BEAST_VOICE[foe.regularWolfId??foe.kind]??1;
export class ActionAudio {
  constructor(audio){this.audio=audio;this.reset();}
  reset(){this.playerKey=null;this.keyCharacter=this.keyPart=undefined;this.keyFor=false;this.playerTime=0;this.bossStates=new WeakMap();this.musicGate=new CombatMusicGate();this.footDistance=0;this.foot=0;this.charged=false;this.bossDefeated=false;this.combatHold=0;this.heldBoss=false;this.lowHealth=false;}
  player(result,dt,{character,position,duration=1,clipTime=result.clipTime??0,strideScale=1,mounted=false}){
    this.audio.listener=position;
    // The key string is built only when its parts change (the same text as before, compared as before).
    const part=result.actionId??result.state;
    if(!this.keyFor||character!==this.keyCharacter||part!==this.keyPart){this.keyFor=true;this.keyCharacter=character;this.keyPart=part;this.keyText=`${character}:${part}`;}
    const archer=character==='archer',key=this.keyText;
    const changed=key!==this.playerKey,previous=changed?-1:this.playerTime;
    if(result.knockedDown){if(result.state==='knockdown')this.cue(previous,clipTime,position,.8,'land');else this.cue(previous,clipTime,position,0,'equip',EQUIP_SOFT);}
    if(!result.captured&&!result.staggered){
      if(result.actionId!=null){
        if(archer){if(changed&&['attack','moveAttack'].includes(result.state))this.audio.play('bow_draw',{position});if(changed&&result.state==='hit')this.audio.play('player_hit',{position});}
        else {
          if(changed&&result.state==='judgment'&&!this.charged)this.audio.play('charge_ready');
          const holdingShield=result.state==='shieldPush'&&(result.shieldPending||result.guarding);
          for(const [at,name] of (result.cut?cuts:attacks)[result.state]??[])if(!holdingShield||name==='shield_up')this.cue(previous,clipTime,position,at,name);
        }
        if(result.state==='dodge'){this.cue(previous,clipTime,position,0,'roll');this.cue(previous,clipTime,position,duration*.75,'land',LAND_SOFT);}
      }
      if(archer&&changed&&result.state==='death')this.audio.play('death');
      if(result.moving&&!mounted){const stride=.85*strideScale;this.footDistance+=result.speed*(result.movementDt??dt);if(this.footDistance>=stride){this.footDistance%=stride;const surface=character==='warrior-v5'?'cave_':(character==='warrior-v4'||character==='warrior-plains')?'forest_':'';this.audio.play(`foot_${surface}${this.foot++%3}`,{position});}}
      else this.footDistance=0;
    }
    if(result.chargeProgress>=1&&!this.charged)this.audio.play('charge_ready');
    this.charged=result.chargeProgress>=1;this.playerKey=key;this.playerTime=clipTime;
  }
  // A clip cue crossed this frame (was a closure made every frame).
  cue(previous,clipTime,position,at,name,options){if(previous<at&&clipTime>=at)this.audio.play(name,{position,...options});}
  boss(encounter,dt){
    // bosses: one list per router, refilled each frame and emptied at the end (it holds the map's foes);
    // pop() keeps its capacity (length=0 would drop it and regrow it every frame).
    const source=encounter?.encounters??(encounter?[encounter]:NO_ENCOUNTERS),bosses=this.heard??=[];while(bosses.length)bosses.pop();
    for(let i=0;i<source.length;i++)if(heardBoss(source[i]))bosses.push(source[i]);
    const fighting=this.musicGate.update(encounter?.active?bosses:NO_ENCOUNTERS),living=fighting.length>0;
    const surviving=bosses.some(livingBoss);
    const alive=!encounter?.active||encounter.playerHp>0,bossAlive=fighting.some(scoreBoss);
    this.audio.setBossContext?.(fighting);
    if(encounter?.active&&living){this.combatHold=2.5;this.heldBoss=bossAlive;}else this.combatHold=Math.max(0,this.combatHold-dt);
    // GameAudio.setCombat reads the three values at once: one object per router, refilled.
    if(this.audio.setCombat){const state=this.combatState??={active:false,boss:false,alive:true};state.active=!!encounter?.active&&this.combatHold>0;state.boss=this.heldBoss;state.alive=alive;this.audio.setCombat(state);}
    else this.audio.setBossMusic?.(!!encounter?.active&&bossAlive&&alive);
    const health=(encounter?.playerHp??1)/(encounter?.playerMaxHp||1);
    if(encounter?.active&&alive&&health<=.25&&!this.lowHealth){this.audio.play('low_health');this.lowHealth=true;}
    if(health>.3||!alive)this.lowHealth=false;
    if(!encounter?.active){while(bosses.length)bosses.pop();return;}
    for(const boss of bosses)if(boss.active)this.bossMotion(boss,dt);
    if(bosses.length&&!surviving&&alive&&!this.bossDefeated){this.audio.play('victory');this.bossDefeated=true;}
    if(surviving)this.bossDefeated=false;
    while(bosses.length)bosses.pop();
  }
  bossMotion(encounter,dt){
    let memory=this.bossStates.get(encounter);
    if(!memory){memory={key:null,time:0,feet:0,hp:encounter.brain.hp};this.bossStates.set(encounter,memory);}
    const b=encounter.brain,position=encounter.actor.position,key=b.serial,changed=key!==memory.key,previous=changed?-1:memory.time;
    // Neutral cues only: no borrowed monster voices or magic audio before VFX approval.
    if(encounter.kind==='elena'){
      if(changed&&b.mode==='attack')this.audio.play('equip',{position,volume:.3});
      if(b.mode==='move'){memory.feet+=dt;if(memory.feet>.45){memory.feet%=.45;this.audio.play(`foot_cave_${this.foot++%3}`,{position,volume:.35});}}
      else memory.feet=0;
      memory.key=key;memory.time=b.time;memory.hp=b.hp;return;
    }
    const duration=b.durations[b.state],phase=b.time/duration;
    const isGoblin=encounter.kind==='goblin'||String(encounter.kind).startsWith('goblin-');
    const kind=isGoblin?'goblin':'bear',voice=!isGoblin&&encounter.world?.gameplayV03?beastVoice(encounter):1;
    if(b.hp<memory.hp)this.audio.play(`${kind}_${b.hp<=0?'death':'hurt'}`,{position,rate:voice});
    memory.hp=b.hp;
    if(b.hp<=0){memory.key=key;memory.time=b.time;return;}
    if(changed){
      // A great blow is told by the throat too, deeper: the old clang of metal run backwards came from no beast.
      const great=/Skill|Flying|Spin/.test(b.state),throat=!isGoblin&&!!encounter.world?.gameplayV03;
      if(b.mode==='attack')this.audio.play(kind+'_attack',{position,rate:throat&&great?voice*.8:voice});
      if(b.mode==='evade')this.audio.play('roll',{position,rate:.8});
      if(b.mode==='guard')this.audio.play('shield_up',{position,rate:.8});
      if(b.mode==='attack'&&great&&!throat)this.audio.play('boss_warning',{position});
    }
    if(b.mode==='attack'&&!b.stagger){
      const at=Math.max(0,duration*((encounter.motionSpec?.(b.state)??BOSS_BY_NAME[b.state])?.impact??.45)-.10);
      if(previous<at&&b.time>=at)this.audio.play(isGoblin?'slash':'slash_heavy',{position,rate:isGoblin?1.12:.72,volume:isGoblin?.45:.8});
      if(b.state==='Skill_02'&&encounter.grab?.holding)for(const phase of [.3,.55,.78])if(previous<duration*phase&&b.time>=duration*phase)this.audio.play('slash_heavy',{position,rate:.65,volume:.6});
    }
    if(b.mode==='move'||b.mode==='approach'){memory.feet+=dt;if(memory.feet>.38){memory.feet%=.38;this.audio.play(`foot_${this.foot++%3}`,{position,volume:isGoblin?.4:1.7,rate:isGoblin?1.15:.65});}}
    else memory.feet=0;
    if(b.mode==='down'&&previous<duration*.45&&phase>=.45)this.audio.play('land',{position,rate:.65});
    if(b.mode==='recover'&&previous<duration*.4&&phase>=.4)this.audio.play('equip',{position,rate:.7,volume:.6});
    memory.key=key;memory.time=b.time;
  }
  damage(position,damage,heavy=false,kind='enemy',burstIndex=0,critical=false){
    if(kind==='guard-break')return; // The confirmed hit already plays its impact sound.
    const name=kind==='heal'?'heal_tick':kind==='block'?'block':kind==='evade'?'evade_success':kind==='player'?'player_hit':heavy?'land':'boss_hit';
    if(name)this.audio.play(name,{position,rate:heavy?.8:1});
    if(critical)this.audio.play('critical',{position});
  }
}
