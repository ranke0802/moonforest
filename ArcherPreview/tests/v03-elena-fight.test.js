// 2026-11-29 (user-approved draft): Elena's fight in beats — talk, saint, a short cut, witch, fall.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {readFileSync} from 'node:fs';
import {NullEngine,Scene,TransformNode} from '@babylonjs/core';
import {ElenaBrain,ELENA_SPELLS,MOURNING_SPELLS,ELENA_SIZE,MOURNING_SIZE} from '../src/elena-spec.js';
import {createElenaFight,ELENA_FIGHT} from '../src/v03/elena-fight.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {ENTRANCE} from '../src/v03/elena-entrance.js';
import {OMEN} from '../src/v03/elena-omen.js';
import {FAREWELL,FAREWELL_SHOTS} from '../src/v03/elena-farewell.js';
import {TURN_CUT,turnSeconds} from '../src/v03/elena-turn-cut.js';
import * as chapter1 from '../src/v03/data/chapter1.js';

test('0.3 phase one: each spell once in order, then a shuffled bag with no repeat; quicker from half health',()=>{
 const brain=new ElenaBrain({});brain.v03Phases=true;let r=0;brain.random=()=>(r=(r*7+3)%10)/10;
 const names=[];for(let i=0;i<ELENA_SPELLS.length;i++)names.push(brain.cast().name);
 assert.deepEqual(names,ELENA_SPELLS.map(s=>s.name),'the first round shows each in order');
 const drawn=[];for(let i=0;i<ELENA_SPELLS.length*3;i++)drawn.push(brain.cast().name);
 for(let i=0;i<3;i++)assert.equal(new Set(drawn.slice(i*7,i*7+7)).size,7,'each bag holds every spell once');
 assert.notEqual(drawn[0],names.at(-1));for(let i=1;i<drawn.length;i++)assert.notEqual(drawn[i],drawn[i-1],'never the same spell twice in a row');
 brain.reposition();const calm=brain.repositionRemaining;brain.finishReposition();assert.equal(brain.wait,.4);
 brain.hp=brain.maxHp*.5;brain.reposition();assert.ok(Math.abs(brain.repositionRemaining-calm*.75)<1e-9||brain.repositionRemaining<calm,'a quarter shorter');brain.finishReposition();assert.equal(brain.wait,.25);
 const plain=new ElenaBrain({});const order=[];for(let i=0;i<ELENA_SPELLS.length+2;i++)order.push(plain.cast().name);
 assert.deepEqual(order.slice(7),[ELENA_SPELLS[0].name,ELENA_SPELLS[1].name],'0.2 keeps its rotation');
});

test('0.3 phase two: from 30 % a charge is followed by the ring of loss, also when the charge is cut short',()=>{
 const witch=new ElenaBrain({},{mourning:true});witch.v03Phases=true;
 const charge=()=>{witch.movementTurn=3;witch.reposition();assert.equal(witch.moveKind,'charge');};
 charge();witch.finishReposition();assert.equal(witch.spell.pattern,MOURNING_SPELLS[0].pattern,'above 30 % the rotation goes on');
 const turn=witch.nextSpell;witch.hp=witch.maxHp*.3;charge();witch.finishReposition();
 assert.equal(witch.spell.pattern,'ring');assert.equal(witch.nextSpell,turn,'the combo does not skip the rotation');
 witch.movementTurn=0;witch.reposition();witch.finishReposition();assert.equal(witch.spell.pattern,MOURNING_SPELLS[turn%MOURNING_SPELLS.length].pattern,'after a walk: the rotation');
 // Astra 0023: the charge hit (a parry stops her); the next thing she does is the ring, not another move.
 charge();witch.parry();witch.stagger=0;witch.update(.1,3,true);assert.equal(witch.mode,'attack');assert.equal(witch.spell.pattern,'ring');
 const plain=new ElenaBrain({},{mourning:true});plain.hp=plain.maxHp*.2;plain.movementTurn=3;plain.reposition();plain.finishReposition();assert.equal(plain.spell.pattern,MOURNING_SPELLS[0].pattern,'0.2: no combo');
});

function rig(){
 const {document}=parseHTML('<html><body></body></html>');
 const foe=(phase,hp)=>({kind:'elena',phase,active:true,engaged:false,risesAgain:phase===1,onTransform:phase===1?()=>{}:undefined,
  brain:{hp,maxHp:hp,idle:'idle'},actor:{position:{x:29,y:0,z:-25.5}},animator:{clips:[],transition(c){this.clips.push(c);},update(){}}});
 const calls=[],hidden=[],ended=[];let closeTalk=null;
 const battle={encounters:[],combat:{invulnerable:0},residentPhase:1,combatCount:0,
  activateResident(player,options){calls.push(options);const saint=foe(1,1200);saint.actor.position={x:options.home.x,y:0,z:options.home.z};saint.brain.durations={Knock_Down:2};this.encounters.splice(0,this.encounters.length,saint);this.residentPhase=1;return Promise.resolve(true);},
  hide(){hidden.push(this.encounters.length);for(const f of this.encounters)f.active=false;this.encounters.length=0;}};
 const camera={fov:.8,radius:6,upperRadiusLimit:6,alpha:0,beta:1.2,target:{x:20,y:1,z:-20}},suspended=[],said=[],stages=[],played=[];let intro=false;
 const engine=new NullEngine(),scene=new Scene(engine);
 const api={battle,world:{camera,scene},input:{setSuspended:on=>suspended.push(on)}};
 const fight=createElenaFight({api,makeVivian:({scene})=>{const root=new TransformNode('v03-actor-elena-fall-vivian',scene);return {root,place:(x,y,z)=>root.position.set(x,y,z),dispose:()=>root.dispose(),settled:Promise.resolve()};},doc:document,line:(id,i)=>`${id}:${i}`,say:(m,text)=>text&&said.push([text,m.visual.height]),onStage:s=>stages.push(s),onCutEnd:kind=>ended.push(kind),playScene:id=>{played.push(id);return new Promise(resolve=>{closeTalk=resolve;});},introduced:()=>intro});
 const step=chapter1.QUESTS.find(q=>q.id==='M08').steps[0];
 const player={position:{x:29,y:0,z:-20}};
 const frame=(dt=.1,map='witch-cave',s=step)=>fight.update(dt,{mapId:map,step:s,player});
 const tick=async(n,dt=.1)=>{for(let i=0;i<n;i++){frame(dt);for(let k=0;k<4;k++)await Promise.resolve();}};
 return {document,player,foe,battle,camera,suspended,said,stages,played,fight,step,frame,tick,scene,engine,calls,hidden,ended,close:()=>{closeTalk?.();closeTalk=null;},setIntro:v=>{intro=v;}};
}

test('M08 data: the talk at her altar, two objectives, five-language lines',()=>{
 const step=chapter1.QUESTS.find(q=>q.id==='M08').steps[0];
 assert.equal(step.intro,'elena-start');assert.deepEqual(step.at,{x:29,z:-25.5,radius:11});assert.equal(step.fight.length,2);
 for(const [id,n] of [['elena-start',7],['elena-half',1],['elena-omen',4],['elena-turn',1],['elena-fall',4],['elena-vivian',3],['elena-shroud',2],['elena-seal',4],['elena-gone',1]])assert.equal(chapter1.DIALOGUES[id].length,n,id);
 assert.equal(chapter1.DIALOGUES['elena-end'],undefined,'she is not killed: Vivian takes her (CAVE-DUNGEON-BRIEF)');
 assert.ok(chapter1.DIALOGUES['elena-vivian'].some(l=>l.who==='비비앙')&&chapter1.DIALOGUES['inn-ending'].some(l=>/비비앙/.test(l.text)),'the inn hears who took her');
 // Astra 0024: M08 is done only after her fall plays (a save right after the blow skipped it); a charge that strikes ends there.
 const story=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8'),encounter=readFileSync(new URL('../src/elena-encounter.js',import.meta.url),'utf8');
 assert.match(story,/if\(event\.kind==='elena'&&event\.phase===2&&elenaFight\.holdsDefeat\(step\)\)\{heldDefeat=row;return;\}/);
 assert.match(story,/const row=heldDefeat;heldDefeat=null;hud\.holdBanner\(1\.6\);emit\(row\);/);
 assert.match(encounter,/if\(this\.brain\.ringDue&&this\.brain\.repositioning&&this\.locomotion\?\.finish\)\{this\.locomotion\.finish\(this,result\);return stop;\}/);
});

test('stages, the half line, the turn cut and her fall with Vivian',async()=>{
 const r=rig(),saint=r.foe(1,1200);r.battle.encounters.push(saint);
 const $=sel=>r.document.querySelector(sel),enabled=name=>!!r.scene.getMeshByName(name)?.isEnabled();
 r.frame();assert.equal(r.fight.stage,0);assert.equal(r.fight.stepText(r.step),null,'facing her: the step text');
 assert.equal(saint.brain.v03Phases,true,'the 0.3 beats are on for her brain');
 r.setIntro(true);r.frame();assert.equal(r.fight.stage,1);assert.equal(r.fight.stepText(r.step),r.step.fight[0]);assert.deepEqual(r.stages,[1]);
 saint.brain.hp=600;r.frame();r.frame();assert.deepEqual(r.said,[['elena-half:0',1.7]],'once, over her head');
 // She falls (2026-11-30): letterbox, arms out of her, a red pulse, then a white flash when the swap is asked for.
 let taken=0;saint.spell={endFight(){taken++;}};r.frame();assert.equal(taken,0);saint.brain.hp=0;r.frame();
 assert.ok(taken>=1,'the red of a blow that will not come is off the floor before the story takes her');
 assert.equal(r.fight.cutActive,true);assert.deepEqual(r.suspended,[true]);assert.ok(r.battle.combat.invulnerable>0);assert.ok(r.fight.cameraFocus);
 assert.ok($('.v03-cine').classList.contains('is-bars'),'letterbox');assert.ok($('.v03-ending-skip'),'it can be skipped like her fall');
 // 2026-12-24 (user: the finished witch popped out): flesh closes over the kneeling saint; the witch is asked for under it.
 const enabledMass=()=>r.scene.getMeshByName('v04-elena-turn-mass').isEnabled();let asked=0;saint.onTransform=()=>{asked++;};
 assert.equal(r.fight.parts().omen.on,true,'what comes before it (elena-omen.js)');while(r.fight.parts().omen.on)r.frame();assert.equal(asked,0);
 for(let i=0;i<Math.round(TURN_CUT.swell/.1)-3;i++)r.frame();
 assert.equal(saint.actor.position.x,29);assert.equal(typeof saint.storyHold,'function','on her knees');assert.equal(enabledMass(),false,'the hush: nothing yet');assert.equal(asked,0);
 for(let i=0;i<12;i++)r.frame();assert.equal(enabledMass(),true,'it swells');assert.equal(asked,0,'nobody is swapped while she can be seen');
 while(!asked&&r.fight.parts().cut.seconds<9)r.frame();assert.equal(asked,1);const b0=r.fight.parts().fx.show.beat;assert.ok(b0>=TURN_CUT.swap&&b0<TURN_CUT.swap+.2);
 assert.notEqual($('.v03-cine-flash').style.getPropertyValue('--v03-flash'),'#d9cfe6','no pale flash');
 // She is late: the clock waits inside the flesh, it does not run on without her.
 for(let i=0;i<20;i++)r.frame();assert.ok(r.fight.parts().fx.show.beat<TURN_CUT.gate);assert.equal(asked,1,'asked once');
 assert.equal(r.document.querySelector('.v03-turn-veil'),null,'no dark veil while the witch comes in time');
 // The witch stands (BossBattle swapped them): held in her prayer until the cut ends.
 const witch=r.foe(2,1800);r.battle.encounters.splice(0,1,witch);r.battle.residentPhase=2;
 r.frame();assert.equal(typeof witch.storyHold,'function');witch.storyHold(.1);assert.deepEqual(witch.animator.clips,['idle']);
 const show=()=>r.fight.parts().fx.show;while(show().beat<TURN_CUT.rise+.3)r.frame();const low=r.fight.cameraFocus.y;
 while(show().beat<TURN_CUT.pray-.2)r.frame();assert.ok(r.fight.cameraFocus.y>low+2,'from the floor up to her face');assert.equal(r.said.some(row=>row[0]==='elena-turn:0'),false,'quiet until the prayer is over');
 while(show().beat<TURN_CUT.end-.1)r.frame();assert.equal(enabledMass(),false,'the flesh has gone back to shadow');
 for(let i=0;i<Math.ceil(ELENA_FIGHT.turn.line/.1)+3;i++)r.frame();assert.deepEqual(r.said.at(-1),['elena-turn:0',4.5]);
 for(let i=0;i<14;i++)r.frame();
 assert.ok(r.camera.radius>6,'pulled back to her whole height, past the default zoom limit (Astra 0023)');assert.ok(r.camera.upperRadiusLimit>6);
 assert.ok(!$('.v03-cine-title').hidden&&/cine\.witch/.test($('.v03-cine-title').textContent),'her title');
 for(let i=0;i<Math.ceil(ELENA_FIGHT.turn.hold/.1)+10&&r.fight.cutActive;i++)r.frame();
 assert.equal(r.fight.cutActive,false);assert.equal(witch.storyHold,null,'her own AI again');assert.equal(r.camera.radius,6,'camera back');assert.equal(r.camera.alpha,0);
 assert.deepEqual(r.suspended,[true,false]);assert.equal(r.document.querySelector('.v03-turn-veil'),null,'veil removed');
 assert.equal($('.v03-cine').classList.contains('is-bars'),false,'letterbox gone');assert.equal(enabled('v03-elena-arms'),false,'arms gone');
 assert.equal(r.fight.stage,2);assert.equal(r.fight.stepText(r.step),r.step.fight[1]);assert.equal(r.fight.retryPhase(),2,'a restart brings the witch back');
 // Her fall (Vivian's intervention): the saint again where the witch fell, the talk, the rift tearing open
 // and Vivian stepping out of it, the shroud carried out, everything drawn into the rift; then handed back.
 // (The turn stood the hero out of its shots.)
 r.player.position.x=29;r.player.position.z=-20;witch.actor.position={x:31,y:0,z:-24};witch.brain.hp=0;await r.tick(1);
 assert.equal(r.fight.cutActive,true);assert.deepEqual(r.suspended.slice(2),[true]);
 assert.equal(r.fight.holdsDefeat(r.step),true,'M08 waits for her fall to play');
 // 2026-11-30: her whole collapse and a while on her before the veil (ELENA_FIGHT.ending; was 2.2 s).
 const E=ELENA_FIGHT.ending;await r.tick(Math.round((E.clip+E.hold)/.1)-2);assert.equal(r.document.querySelector('.v03-turn-veil'),null,'no veil while she goes down');
 await r.tick(3);assert.ok(r.document.querySelector('.v03-turn-veil').classList.contains('is-on'));
 assert.deepEqual(r.calls,[],'the saint is asked for only once the veil is dark');
 await r.tick(5);assert.deepEqual(r.calls,[{reset:true,phase:1,home:FAREWELL.at}],'told before the altar, wherever the witch fell (2026-12-28)');
 await r.tick(6);const fallen=r.battle.encounters[0];
 assert.equal(typeof fallen.storyHold,'function');fallen.storyHold(.1);assert.equal(fallen.animator.clips.at(-1),'Knock_Down');
 // Her face, before anybody speaks (elena-farewell.js); then the talk.
 const F=ELENA_FIGHT,ticks=seconds=>Math.ceil(seconds/.1);
 assert.deepEqual(r.played,[]);assert.equal(r.fight.inspect().endingShot,'FACE');assert.equal(fallen.storyFace,'closed');
 await r.tick(ticks(F.hand));assert.deepEqual(r.played,['elena-fall']);await r.tick(5);assert.deepEqual(r.played,['elena-fall'],'the talk holds the scene');r.fight.line(0,{});await r.tick(1);assert.equal(r.fight.inspect().endingShot,'TWO');assert.ok(r.camera.beta>1.2&&r.camera.beta<Math.PI/2+.3,'low, from beside her: '+r.camera.beta);
 r.close();await r.tick(2);const named=()=>r.scene.transformNodes.map(n=>n.name),node=name=>r.scene.transformNodes.find(n=>n.name===name);
 assert.ok(named().includes('v03-actor-elena-fall-vivian'),named().join());
 await r.tick(ticks(F.rift.tear)-4);assert.equal(enabled('v03-elena-rift'),false,'the lamps go, steps are heard, before the tear');await r.tick(6);assert.ok(enabled('v03-elena-rift'),'the space tears before Vivian appears');assert.equal(node('v03-actor-elena-fall-vivian').isEnabled(),false,'Vivian is not out yet');
 await r.tick(ticks(F.rift.step[0]-F.rift.tear)+2);assert.equal(node('v03-actor-elena-fall-vivian').isEnabled(),true,'she steps out of it');
 assert.equal(r.played.length,1,'no talk while it opens');await r.tick(ticks(F.rift.talk-F.rift.step[0]));assert.deepEqual(r.played,['elena-fall','elena-vivian']);
 r.close();await r.tick(ticks(F.shroud.hand));assert.ok(Math.abs(r.player.position.x-29-FAREWELL.rika.bar[0])<1e-9,'Rika stands between them');await r.tick(ticks(F.shroud.talk-F.shroud.hand)+2);assert.deepEqual(r.played.at(-1),'elena-shroud');
 assert.ok(Math.abs(r.player.position.x-29-FAREWELL.rika.swept[0])<1e-9,'and is swept aside');
 r.fight.line(1,{});await r.tick(3);assert.ok(named().includes('v03-actor-elena-fall-joachim-shroud'),'laid there over her second line');
 // All that comes after her stands on the altar's side of her.
 for(const key of ['vivian','joachim-shroud'])assert.ok(-31.8-node('v03-actor-elena-fall-'+key).position.z>1,key+' beyond her');
 // She breaks the suppressor before she goes (user 2026-12-24; here there is none, and she only speaks of it).
 r.close();await r.tick(3);assert.equal(r.played.at(-1),'elena-seal');assert.deepEqual(r.hidden,[]);
 r.close();await r.tick(ticks(F.vanish.gone)+2);assert.deepEqual(r.hidden,[1],'the saint goes with Vivian');assert.equal(r.fight.inspect().endingShot,'TAKE');
 await r.tick(ticks(F.vanish.talk-F.vanish.gone)+2);assert.equal(named().filter(n=>/elena-fall-(vivian|joachim)/.test(n)).length,0,'they are gone');
 assert.equal(enabled('v03-elena-rift'),false,'the rift closed');
 assert.deepEqual(r.played,['elena-fall','elena-vivian','elena-shroud','elena-seal','elena-gone']);
 // A quiet beat on the empty altar after her last line before control comes back.
 r.close();await r.tick(Math.round(E.after/.1)-3);assert.equal(r.fight.cutActive,true,'a beat after the last line');assert.deepEqual(r.ended,['turn']);
 await r.tick(6);assert.equal(r.fight.cutActive,false);assert.deepEqual(r.suspended.slice(2),[true,false]);
 assert.equal(r.camera.radius,6);assert.equal(r.camera.upperRadiusLimit,6,'the zoom limit is back');assert.equal(r.camera.beta,1.2,'the pitch is back');assert.equal(r.document.querySelector('.v03-turn-veil'),null);
 assert.equal(r.fight.holdsDefeat(r.step),false);assert.deepEqual(r.ended,['turn','fall']);
 assert.equal(r.fight.residentWanted(false),false,'she does not come back to the altar');assert.equal(r.fight.residentWanted(true),false);
 // Leaving the cave lets go of everything; a later visit asks the quest log (M08 done: not wanted).
 r.frame(.1,'monster-forest');assert.equal(r.fight.stage,0);assert.equal(r.fight.retryPhase(),1);assert.equal(r.fight.residentWanted(false),true);
 assert.equal(r.scene.getMeshByName('v03-elena-arms'),null,'the cut pieces go with the cave');assert.equal($('.v03-cine'),null);
 r.scene.dispose();r.engine.dispose();
});

// 2026-11-30 (user: her entrance was plain): the entrance talk is a cut. Each line takes its shot
// (her face, the hero's shoulder); her outburst shakes and flashes red; her title follows the talk.
test('the entrance: a cut over her talk, a shot per line, her title after it',()=>{
 const r=rig(),saint=r.foe(1,1200);saint.actor.rotation={y:0};r.battle.encounters.push(saint);const $=sel=>r.document.querySelector(sel);
 r.frame();assert.equal(r.fight.beginIntro(),true);assert.equal(r.fight.cutActive,true);assert.deepEqual(r.suspended,[true]);
 assert.equal(typeof saint.storyHold,'function','she waits at the altar');assert.ok($('.v03-cine').classList.contains('is-bars'));
 // 2026-12-28 (user: "첫 만남부터 클로즈업이 없음"): before the altar, her back to Rika; her face near; round at Halian's name; the wreath over her at the end.
 const lines=chapter1.DIALOGUES['elena-start'],E=ENTRANCE,p=saint.actor.position,eye=()=>{const c=r.camera,f=r.fight.cameraFocus;return {x:f.x+Math.cos(c.alpha)*Math.sin(c.beta)*c.radius,y:f.y+Math.cos(c.beta)*c.radius,z:f.z+Math.sin(c.alpha)*Math.sin(c.beta)*c.radius};};
 const near=()=>{const e=eye();return Math.hypot(e.x-p.x,e.y-(p.y+1.4),e.z-p.z);};
 assert.deepEqual([p.x,p.z],[E.her.x,E.her.z]);assert.equal(saint.actor.rotation.y,Math.PI,'her back to him');assert.deepEqual([r.player.position.x,r.player.position.z],[E.her.x+E.hero[0],E.her.z+E.hero[1]]);
 for(const l of lines)assert.ok(E.shots[l.cut],l.text);let close=0;
 for(const [i,l] of lines.entries()){
  r.fight.line(i,l);let least=9;for(let k=0;k<45;k++){r.frame();least=Math.min(least,near());assert.ok(r.camera.radius>.8);assert.ok(eye().y>p.y+.3,'over the floor');}
  if(l.who==='엘레나'&&least<1.9)close++;
  if(l.burst)assert.equal($('.v03-cine-flash').style.getPropertyValue('--v03-flash'),'#7a0a1c','her outburst flashes red');
  if(i<3)assert.equal(saint.actor.rotation.y,Math.PI);else assert.ok(Math.abs(saint.actor.rotation.y-Math.atan2(E.hero[0],E.hero[1]))<1e-6,'she has come round');
 }
 assert.ok(close>=4,'her face is near in most of her lines: '+close);
 r.fight.endIntro(true);assert.equal(r.fight.cutActive,true,'her name over the last picture');assert.ok(/cine\.saint/.test($('.v03-cine-title').textContent));
 for(let i=0;i<Math.ceil(E.hold/.1)+1;i++)r.frame();assert.equal(r.fight.cutActive,false);assert.deepEqual(r.ended,['intro']);assert.equal(r.suspended.at(-1),false);
 assert.equal(r.camera.radius,6);assert.equal(r.camera.alpha,0);assert.equal(saint.storyHold,null);assert.deepEqual([saint.actor.position.x,saint.actor.position.z,r.player.position.x,r.player.position.z],[29,-25.5,29,-21.8],'the fight begins where it did');
 assert.equal(r.fight.beginIntro(),false,'once');
 const s=rig();s.battle.encounters.push(s.foe(1,1200));s.frame();s.fight.beginIntro();s.fight.endIntro(false);
 assert.deepEqual(s.ended,[],'cut short: nothing counted');assert.equal(s.document.querySelector('.v03-cine-title').hidden,true,'no title');
 r.scene.dispose();r.engine.dispose();s.scene.dispose();s.engine.dispose();
});

// The arms and the rift are made and compiled on arriving in her cave; leaving takes them; four visits
// leave the scene as it was.
test('the cut pieces live for the cave visit and leave nothing behind',async()=>{
 // The 1x1 cave-fog sampler is the scene's, shared by every cave material (the witch's limbs bind it); so are the plain
 // colours of the blocks that stand in for models that do not come here (placeholder-actor.js).
 const r=rig();caveFogFallback(r.scene);const count=()=>[r.scene.meshes.length,r.scene.materials.filter(m=>!m.name.startsWith('v03-block-')).length,r.scene.geometries.length,r.scene.textures.length].join('/'),before=count();
 for(let round=0;round<4;round++){
  assert.equal(r.fight.prepare('monster-forest'),null,'only her cave');
  const ready=r.fight.prepare('witch-cave');assert.ok(ready);assert.equal(r.fight.prepare('witch-cave'),ready,'once per visit');
  await Promise.race([ready,new Promise(resolve=>setTimeout(resolve,200))]);
  assert.equal(r.scene.getMeshByName('v03-elena-rift').isEnabled(),false,'hidden until a cut');
  r.frame(.1,'monster-forest');
 }
 assert.equal(count(),before);r.scene.dispose();r.engine.dispose();
});

test('the cut ends at its cap when the witch never comes; nothing outside M08 or the cave',()=>{
 const r=rig(),saint=r.foe(1,1200);r.battle.encounters.push(saint);r.setIntro(true);r.frame();
 saint.brain.hp=0;r.frame();assert.equal(r.fight.cutActive,true);for(let i=0;i<Math.ceil((ELENA_FIGHT.turn.cap+turnSeconds()+OMEN.fall+OMEN.seconds)/.1)+10&&r.fight.cutActive;i++)r.frame();
 assert.equal(r.fight.cutActive,false);assert.deepEqual(r.suspended,[true,false]);assert.equal(r.camera.radius,6);
 const other=rig(),s2=other.foe(1,1200);other.battle.encounters.push(s2);
 other.frame(.1,'witch-cave',{id:'report',type:'talk'});assert.equal(s2.brain.v03Phases,undefined,'not her fight step');
 other.frame(.1,'village');assert.equal(other.fight.stage,0);
});

test('her fall cut short (a stop, a map change) counts nothing; a late saint still lies down (Astra 0026)',async()=>{
 const r=rig(),witch=r.foe(2,1800);r.battle.encounters.push(witch);r.battle.residentPhase=2;r.setIntro(true);
 r.frame();assert.equal(r.fight.stage,2);
 // Slow load: the saint comes only after the old 4 s cap.
 let release;r.battle.activateResident=function(player,options){r.calls.push(options);return new Promise(res=>{release=()=>{const saint=r.foe(1,1200);saint.brain.durations={Knock_Down:2};this.encounters.splice(0,this.encounters.length,saint);res(true);};});};
 const E=ELENA_FIGHT.ending;witch.brain.hp=0;await r.tick(Math.round((E.clip+E.hold+ELENA_FIGHT.dark)/.1)+3);assert.equal(r.calls.length,1);
 await r.tick(50);assert.deepEqual(r.played,[],'still waiting under the veil at 5 s');
 release();await r.tick(8+Math.ceil(ELENA_FIGHT.hand/.1));assert.deepEqual(r.played,['elena-fall']);const saint=r.battle.encounters[0];assert.equal(typeof saint.storyHold,'function');
 r.fight.reset();assert.equal(r.fight.cutActive,false);assert.deepEqual(r.ended,[],'a reset is not her fall playing out');
 assert.equal(r.camera.radius,6);assert.equal(r.camera.beta,1.2);assert.equal(saint.storyHold,null);
 r.scene.dispose();r.engine.dispose();
});

// 2026-12-02 (user): once she stands, her front with all of her in view (it was her front-left from below,
// from inside her at first).
test('the witch title sees her from her front with room for all of her, independently of the approach orbit',()=>{
 for(const [start,yaw] of [[0,.4],[Math.PI,2.2],[-1.8,-2.7]]){
  const r=rig(),saint=r.foe(1,1200);r.camera.alpha=start;r.camera.upperBetaLimit=1.45;
  try{
   r.battle.encounters.push(saint);r.setIntro(true);r.frame();saint.brain.hp=0;r.frame();
   while(r.fight.parts().fx.show.beat<TURN_CUT.swap)r.frame();
   const witch=r.foe(2,1800);witch.actor.rotation={y:yaw};r.battle.encounters.splice(0,1,witch);r.battle.residentPhase=2;
   while(r.fight.parts().cut.after<2)r.frame();// the crawl, the rise, the prayer; then the camera has come round to her front
   for(let i=0;i<24;i++){
    r.frame();const {alpha,beta,radius}=r.camera,side=Math.atan2(Math.sin(Math.PI/2-yaw-alpha),Math.cos(Math.PI/2-yaw-alpha));
    assert.ok(Math.abs(side)<1e-6,'her front: '+side);assert.equal(beta,ELENA_FIGHT.turn.frontBeta);
    // Her standing size (no hurt capsules in this rig) fits the letterboxed view at this distance.
    const half=(MOURNING_SIZE.bodyHeight+ELENA_FIGHT.ending.pad)/2;assert.ok(radius*Math.tan(r.camera.fov/2)*ELENA_FIGHT.ending.bars>=half*.9,'all of her: radius '+radius.toFixed(2));
    assert.ok(Math.abs(r.fight.cameraFocus.y-witch.actor.position.y-half)<.6,'looking at her middle');
   }
   assert.equal(r.document.querySelector('.v03-cine-title').hidden,false);
   r.fight.reset();assert.equal(r.camera.alpha,start);assert.equal(r.camera.upperBetaLimit,1.45);
  }finally{r.fight.dispose();r.engine.dispose();}
 }
});

test('ending shots follow the spoken line, move within a shot and return the lens',async t=>{
 const r=rig();t.after(()=>{r.fight.reset();r.engine.dispose();});
 const witch=r.foe(2,1);r.battle.encounters.push(witch);r.battle.residentPhase=2;r.setIntro(true);
 r.frame();witch.brain.hp=0;const shots=new Set();
 const until=async id=>{for(let i=0;i<300&&r.played.at(-1)!==id;i++){await r.tick(1);if(r.fight.inspect().endingShot)shots.add(r.fight.inspect().endingShot);}assert.equal(r.played.at(-1),id);};
 async function check(names){
  for(const [index,name] of names.entries()){
   r.fight.line(index,{});await r.tick(1);assert.equal(r.fight.inspect().endingShot,name);shots.add(name);
   assert.ok(r.camera.radius>0&&Number.isFinite(r.camera.fov));
  }
 }
 await until('elena-fall');await check(['TWO','FACE','TWO','TWO']);
 const eye=()=>[r.camera.alpha,r.camera.beta,r.camera.radius].join(),was=eye(),lens=r.camera.fov;
 await r.tick(20);assert.notEqual(eye(),was,'a slow push however long somebody reads');assert.equal(r.camera.fov,lens,'the lens stays');
 // Her face is hers alone: nobody's legs stand behind it.
 r.fight.line(1,{});await r.tick(1);assert.ok(r.player.position.x-29>2,'out of the picture');r.fight.line(2,{});await r.tick(1);assert.ok(Math.abs(r.player.position.x-29-FAREWELL.rika.knee[0])<1e-9,'and back by her');
 r.close();await until('elena-vivian');await check(['COME','FACE','VIVIAN']);
 r.close();await until('elena-shroud');await check(['BAR','BAR']);
 r.close();await until('elena-seal');await check(['COME','COME','VIVIAN','VIVIAN']);
 r.close();await until('elena-gone');await check(['LEFT']);
 assert.deepEqual([...shots].sort(),Object.keys(FAREWELL_SHOTS).sort(),'seven pictures, all of them used');
 r.close();await r.tick(30);assert.equal(r.camera.fov,.8);assert.deepEqual(r.ended,['fall']);
});

test('skip is available throughout the ending, releases controls and ignores a late dialogue close',async t=>{
 for(const phase of ['collapse','dark','hand','elena-fall','rift','shroud','elena-shroud','elena-seal','vanish','elena-gone']){
  const r=rig();try{
   const witch=r.foe(2,1);r.battle.encounters.push(witch);r.battle.residentPhase=2;r.setIntro(true);
   r.frame();witch.brain.hp=0;
   for(let i=0;i<500;i++){
    await r.tick(1);const active=r.fight.inspect().fall;
    if(active===phase)break;
    if(['elena-fall','elena-vivian','elena-shroud','elena-seal'].includes(active))r.close();
   }
   assert.equal(r.fight.inspect().fall,phase);
   const skip=r.document.querySelector('.v03-ending-skip');assert.ok(skip);
   if(phase==='elena-fall'){
    const win=r.document.defaultView,event=new win.Event('keydown');
    Object.assign(event,{code:'Escape'});win.dispatchEvent(event);
   }else skip.click();
   r.close();await Promise.resolve();
   assert.deepEqual(r.ended,['fall']);assert.equal(r.fight.cameraFocus,null);
   assert.deepEqual(r.suspended,[true,false]);assert.equal(r.camera.fov,.8);
   assert.equal(r.document.querySelector('.v03-ending-skip'),null);
   assert.equal(r.fight.inspect().fallDone,true);
   if(r.fight.inspect().domain)assert.equal(r.fight.inspect().domain.mode,'idle','skipping fall resets Elena domain cleanly so mirror dome never lingers in cave');
  }finally{r.fight.reset();r.engine.dispose();}
 }
});

test('phase 2 Mourning Witch state persists across reload/reset and clears only when M08 fall completes',async()=>{
 let persisted=1;
 const r=rig();
 const fight=createElenaFight({
  api:{battle:r.battle,world:{camera:r.camera,scene:r.scene},input:{setSuspended(){}}},
  doc:r.document,line:(id,i)=>`${id}:${i}`,say(){},playScene:()=>Promise.resolve(true),
  savedPhase:()=>persisted,savePhase:p=>{persisted=p===2||p==='turn'?p:1;},turnOwed:()=>persisted==='turn',introduced:()=>true,
 });
 try{
  const saint=r.foe(1,1200);r.battle.encounters.push(saint);
  fight.update(.1,{mapId:'witch-cave',step:r.step,player:{position:{x:29,y:0,z:-20}}});
  assert.equal(persisted,1);
  saint.brain.hp=0;
  fight.update(.1,{mapId:'witch-cave',step:r.step,player:{position:{x:29,y:0,z:-20}}});
  assert.equal(persisted,'turn','her turn is owed until it has been told');
  for(let i=0;i<600&&fight.cutActive;i++)fight.update(.1,{mapId:'witch-cave',step:r.step,player:{position:{x:29,y:0,z:-20}}});
  assert.equal(persisted,2,'over: the witch from now on');
  // Simulate full reload: a brand new ElenaFight instance reads savedPhase()=2 before any update().
  const reloaded=createElenaFight({
   api:{battle:{encounters:[],combat:{invulnerable:0},residentPhase:1},world:{camera:r.camera,scene:r.scene},input:{setSuspended(){}}},
   doc:r.document,line:(id,i)=>`${id}:${i}`,say(){},savedPhase:()=>persisted,savePhase:p=>{persisted=p===2?2:1;},
  });
  assert.equal(reloaded.retryPhase(),2,'reloaded instance resumes directly into Mourning Witch phase 2');
  reloaded.dispose();
 }finally{fight.dispose();r.fight.dispose();r.engine.dispose();}
});

test('a restart in place prepares the cut pieces again on the fight step, not when the rift opens',()=>{
 const r=rig();let made=0;
 const fight=createElenaFight({
  api:{battle:r.battle,world:{camera:r.camera,scene:r.scene},input:{setSuspended(){}}},
  makeVivian:({scene})=>{made++;const root=new TransformNode('v03-actor-elena-fall-vivian',scene);return {root,place:(x,y,z)=>root.position.set(x,y,z),dispose:()=>root.dispose(),settled:Promise.resolve()};},
  doc:r.document,line:(id,i)=>`${id}:${i}`,say(){},playScene:()=>Promise.resolve(true),introduced:()=>true,
 });
 try{
  const player={position:{x:29,y:0,z:-20}},frame={mapId:'witch-cave',step:r.step,player};
  fight.update(.1,frame);assert.equal(made,0,'nothing was prepared: the step alone makes no Vivian');
  assert.ok(fight.prepare('witch-cave'));assert.equal(made,1,'the arrival prepares her');
  fight.update(.1,frame);assert.equal(made,1);
  fight.reset();fight.update(.1,frame);assert.equal(made,2,'dropped by the restart: made again on the step');
  fight.update(.1,frame);assert.equal(made,2,'once');
 }finally{fight.dispose();}
});

test('cave arrival prepares Elena rift & domain even during M12 first entry and disables unused fog on rift meshes',async()=>{
 const story=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8');
 assert.match(story,/id===ELENA_FIGHT\.map&&!log\.isDone\(ELENA_FIGHT\.quest\)\?elenaFight\.prepare\(id\):null/,'M12 first cave arrival must precompile Elena rift and domain behind the loading cover');
 const r=rig();caveFogFallback(r.scene);
 try{
  const ready=r.fight.prepare('witch-cave');assert.ok(ready);
  await Promise.race([ready,new Promise(resolve=>setTimeout(resolve,200))]);
  for(const name of ['v03-elena-rift','v03-elena-rift-shards','v03-elena-rift-ground','v03-elena-rift-pillar']){
   const m=r.scene.getMeshByName(name);
   assert.ok(m,name+' exists after prepare');
   assert.equal(m.applyFog,false,name+' skips unused FOG define variant');
  }
 }finally{r.fight.dispose();r.scene.dispose();r.engine.dispose();}
});
