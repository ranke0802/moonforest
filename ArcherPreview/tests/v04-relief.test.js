// "힘들면 교대라고 말하면 옆 사람이 이유를 묻지 않고 바로 앞에 섭니다" (2026-12-26): the change of hands in a fight (party.js between, cover;
// party-ally.js relieve) and who of the two has brought down how many (party-kills.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {SWAP,createParty} from '../src/v03/party/party.js';
import {ALLY,createAlly} from '../src/v03/party/party-ally.js';
import {createKills,readKills} from '../src/v03/party/party-kills.js';

const foe=(x,z,more={})=>({active:true,raider:true,radius:.45,brain:{hp:100,maxHp:100,mode:'move',hit(spec){this.hp=Math.max(0,this.hp-spec.damage);return true;}},actor:{position:{x,y:0,z},rotation:{y:0}},...more});
async function field({foes=[],active='elena',him=[1.5,-2],blocked=()=>false,free=p=>p,villagers=[]}={}){
 const {document:doc,window}=parseHTML('<html><head></head><body><div id="app"></div></body></html>');
 const actor={position:{x:0,y:0,z:0},rotation:{y:0},metadata:{},isEnabled:()=>true,getChildMeshes:()=>[],computeWorldMatrix(){},absoluteScaling:{x:1}};
 const scene={isDisposed:false,onBeforeRenderObservable:{observers:[],add(fn){this.observers.push(fn);return fn;},remove(){}}},sounds=[],wards=[],passes=[],hits=[],guard=[],events=[];
 const controller={state:'idle',stamina:100,maxStamina:100,staggerRemaining:0,staggerLocked:false,get groggy(){return this.staggerLocked&&this.staggerRemaining>0;},spendStamina:()=>true,releaseCapture(){this.staggerRemaining=0;this.staggerLocked=false;this.state='idle';}};
 const lever={state:{mode:'idle',currentGuard:null},triggerGuard(id){guard.push(id);this.state.mode='lever_hold';this.state.currentGuard=id;},releaseToIdle(){guard.push('down');this.state.mode='idle';}};
 const blockBodies=(p,was,r)=>villagers.some(([x,z])=>Math.hypot(p.x-x,p.z-z)<r+.3)?1:0;
 const battle={encounters:foes,combat:{hp:500,invulnerable:0},get playerHp(){return this.combat.hp;},playerMaxHp:500,playerAlive:true,get combatCount(){return foes.filter(f=>f.active&&f.brain.hp>0).length;}};
 const api={world:{scene,terrain:{heightAt:()=>0,place(){}},navigation:{segmentClear:(a,b)=>!blocked(a,b),constrain(){},findFree:free},v03Longsword:{eligible:true,lever},
   v03:{blockBodies,bossSkillVfx:{blessing:()=>[],ward:(at,yaw,o)=>{const slot={active:true,age:0,dur:o.dur,mesh:{position:{x:at.x,y:at.y,z:at.z,set(x,y,z){Object.assign(this,{x,y,z});}}}};wards.push(slot);return [slot];}}}},
  battle,getPlayer:()=>actor,getController:()=>controller,playerModel:()=>null,forwardYaw:()=>0,playerRadius:()=>.35};
 let onHit=null;const plays=[];
 const body=({id})=>{const b={id,ready:false,shown:false,clipTime:0,height:1.7,place:{x:0,y:0,z:0},yaw:0,aura:{strength:0,phase:0},load:async()=>{b.ready=true;},show(on){b.shown=on;},play(clip,o){plays.push([id,clip,o]);},stroke(){},at(x,y,z){b.place.x=x;b.place.z=z;},follow(){},pose(){},attach(){},joint:()=>null,dispose(){}};return b;};
 const store=new Map(),tally={get:()=>store.get('k')??null,set:v=>store.set('k',v)};
 const party=createParty({api,doc,root:doc.getElementById('app'),tally,strokes:async()=>null,sword:()=>null,fencer:async()=>null,sound:n=>sounds.push(n),onEvent:e=>events.push(e),
  magic:o=>{onHit=o.onHit;return {update(){},ring(){},pass:(a,b)=>passes.push([a,b]),charge(){},drop(){},burst:(...a)=>hits.push(a),tap(){},cast(){},reset(){},dispose(){},inspect:()=>null};},bodies:body});
 party.set({members:['elena','joachim'],active});await party.prepare();
 const run=(seconds,each)=>{for(let i=0;i<Math.round(seconds*60);i++){party.update(1/60,{playing:true,blocked:false,ready:true});for(const fn of scene.onBeforeRenderObservable.observers)fn();each?.();}};
 run(.05);const place=party.besideAt??null;party.companion.x=him[0];party.companion.z=him[1];
 const tab=()=>doc.dispatchEvent(Object.assign(new window.Event('keydown',{bubbles:true,cancelable:true}),{code:'Tab'}));
 return {party,actor,controller,battle,foes,doc,sounds,wards,passes,hits,guard,events,plays,run,tab,light:(f,blow)=>onHit(f,blow),store,villagers,place};
}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('the other steps in between the one who called and the foe, and the one who called is behind',async()=>{
 const enemy=foe(0,3.2,{brain:{hp:100,mode:'attack'}}),g=await field({foes:[enemy]}),p=g.actor.position;
 let close=9;assert.equal(g.party.swap(),true);assert.equal(g.party.active,'joachim');assert.ok(gap(p,{x:1.5,z:-2})<.3,'he comes on foot from where he was');
 g.run(.4,()=>{close=Math.min(close,gap(p,g.party.companion));});
 assert.ok(p.z>.8&&p.z<3.2-.35-.45-.3,'between: '+p.z);assert.ok(Math.abs(p.x)<.2);assert.ok(close>.5,'they do not go through each other: '+close);assert.ok(Math.abs(g.actor.rotation.y)<.1,'his face to the foe');
 g.run(1.6);const her=g.party.companion;assert.ok(her.z<p.z-1.6,'behind him: '+her.z);assert.ok(gap(her,enemy.actor.position)>gap(p,enemy.actor.position)+1.5);g.party.dispose();
});
test('a foe at her throat: he stands where she stood and she is moved back; nobody is put into a foe, a wall or a villager',async()=>{
 for(const enemy of [foe(0,1.3),foe(1.1,.6),foe(-.9,-.9)]){const g=await field({foes:[enemy,foe(0,-1.9)],villagers:[[-1,0]]}),p=g.actor.position;assert.ok(g.party.swap());g.run(.4);
  assert.ok(gap(p,enemy.actor.position)>.75);assert.ok(gap(g.party.companion,p)>.6,'apart '+gap(g.party.companion,p));for(const f of g.foes)assert.ok(gap(g.party.companion,f.actor.position)>.7);assert.ok(Math.hypot(g.party.companion.x+1,g.party.companion.z)>.55);g.party.dispose();}
 // A wall right behind her.
 const g=await field({foes:[foe(0,1.4)],him:[2,0],free:p=>p.z<-.3?{x:p.x,z:-.3}:p,blocked:(a,b)=>b.z<-.3});assert.ok(g.party.swap());g.run(.05);assert.ok(g.party.companion.z>=-.31);assert.ok(gap(g.party.companion,g.actor.position)>.5);g.party.dispose();
});
test('from far off, or with the way shut, they come as light; else on foot, round whoever stands on the way',async()=>{
 const far=await field({foes:[foe(0,3)],him:[0,-8]});assert.ok(far.party.swap());assert.ok(far.actor.position.z>.5,'there at once');assert.ok(Math.abs(far.passes[0][0].z+8)<.2,'the light comes from where he was');far.party.dispose();
 const shut=await field({foes:[foe(0,3)],him:[3,0],blocked:(a,b)=>(a.x-2)*(b.x-2)<0});assert.ok(shut.party.swap());assert.ok(Math.abs(shut.actor.position.x)<.6&&shut.actor.position.z>.4);shut.party.dispose();
 // He fences the foe from its other side.
 const enemy=foe(0,2.4),round=await field({foes:[enemy],him:[0,4.2]});assert.ok(round.party.swap());let near=9;round.run(.4,()=>{near=Math.min(near,gap(round.actor.position,enemy.actor.position));});assert.ok(near>.7,'round it: '+near);assert.ok(round.actor.position.z<2);round.party.dispose();
});
test('what comes in the first moment is met: no health is lost, he with the blade up, she with a veil; a grip is not a blow',async()=>{
 const enemy=foe(0,2),g=await field({foes:[enemy]});assert.equal(g.party.cover(enemy,{}),null);assert.ok(g.party.swap());assert.deepEqual(g.guard,[SWAP.guard]);assert.ok(g.battle.combat.invulnerable>=SWAP.cover);
 g.run(.6);const met=g.party.cover(enemy,{source:enemy.actor.position});assert.equal(met.outcome,'blade_block');assert.equal(met.damageScale,0);assert.equal(met.staminaDelta,0);assert.ok(met.point.z>g.actor.position.z);assert.equal(g.party.cover(enemy,{grab:true}),null);
 g.run(.7);assert.equal(g.party.cover(enemy,{}),null,'over');assert.deepEqual(g.guard,[SWAP.guard,'down']);
 g.run(3.2);assert.ok(g.party.swap());assert.equal(g.party.active,'elena');assert.equal(g.wards.length,1);g.run(.3);const veil=g.wards[0].mesh.position;assert.ok(gap(veil,g.actor.position)<.7);assert.ok(g.plays.some(([id,clip,o])=>id==='apprentice-elena'&&o?.rate===0));
 const light=g.party.cover(enemy,{source:enemy.actor.position});assert.equal(light.reason,'veil');assert.equal(g.hits.length,1);assert.ok(g.sounds.includes('v04_light_burst'));g.party.dispose();
});
test('she may call while she reels or cannot stand for breath; whoever steps in does not reel; not dead, held or in the air',async()=>{
 const g=await field({foes:[foe(0,2)]});g.controller.staggerRemaining=.8;g.controller.staggerLocked=true;assert.ok(g.controller.groggy);assert.ok(g.party.swap());assert.equal(g.controller.staggerRemaining,0);g.party.dispose();
 for(const key of ['dead','captured','airborne']){const h=await field({foes:[foe(0,2)]});h.controller[key]=true;assert.equal(h.party.swap(),false,key);h.party.dispose();}
 const h=await field({foes:[foe(0,2)]});h.battle.playerAlive=false;h.battle.active=true;assert.equal(h.party.swap(),false);h.party.dispose();
});
test('four seconds with a foe near, shown on the picture; as before without one, and as soon as the last has fallen',async()=>{
 const enemy=foe(0,3),g=await field({foes:[enemy]}),cool=()=>g.doc.querySelector('[data-member=elena] .cool');g.tab();assert.equal(g.party.active,'joachim');g.run(1);assert.equal(cool().hidden,false);
 g.tab();assert.equal(g.party.active,'joachim');assert.ok(g.sounds.includes('ui_error'));g.run(2.6);g.tab();assert.equal(g.party.active,'joachim');g.run(.6);assert.equal(cool().hidden,true);g.tab();assert.equal(g.party.active,'elena');
 g.run(.5);enemy.brain.hp=0;g.run(.8);g.tab();assert.equal(g.party.active,'joachim','nobody is left: no wait');g.party.dispose();
 const calm=await field();calm.tab();assert.equal(calm.party.active,'joachim');assert.ok(gap(calm.actor.position,{x:1.5,z:-2})<.05,'they change places');assert.ok(gap(calm.party.companion,{x:0,z:0})<.05);calm.run(.75);calm.tab();assert.equal(calm.party.active,'elena');calm.party.dispose();
});
test('behind them the one who called does not strike, and gets health and breath back faster; then fights on',async()=>{
 const enemy=foe(0,4),g=await field({foes:[enemy],active:'elena'});g.battle.combat.hp=100;g.controller.stamina=0;assert.ok(g.party.swap());g.run(3);const v=g.party.vitals('elena');assert.ok(v.hp>.2+.08,'health '+v.hp);assert.ok(v.breath>.9,'breath '+v.breath);g.party.dispose();
 const leader={x:0,z:0,yaw:0,hurt:.9},foes=[{active:true,radius:.45,brain:{hp:100,mode:'move'},actor:{position:{x:0,z:2},rotation:{y:0}}}];
 for(const style of ['light','blade']){const ally=createAlly({style,random:()=>.5});ally.set(0,-1,0);ally.relieve(0,-1);let first=0;for(let i=0;i<60*8;i++){const out=ally.update(1/60,{leader,foes});if(out.act&&!first)first=i/60;if(out.act)ally.hold(.5);if(i===120)assert.ok(Math.abs(Math.hypot(ally.self.x,ally.self.z)-ALLY.rest.back)<1&&ally.self.z<-1);}assert.ok(first>=ALLY.rest.seconds&&first<ALLY.rest.seconds+3,style+' '+first);}
 // Nobody is left: they are at once as ever.
 const ally=createAlly({random:()=>.5});ally.set(0,-1,0);ally.relieve(0,-1);ally.update(1/60,{leader,foes:[]});assert.equal(ally.resting,false);
});
test('?swap=old: the two change places, with nothing met and the short wait',async t=>{
 globalThis.moonforestSwapOld=true;t.after(()=>{delete globalThis.moonforestSwapOld;});const enemy=foe(0,2),g=await field({foes:[enemy]});g.controller.staggerRemaining=.3;assert.equal(g.party.swap(),false);g.controller.staggerRemaining=0;
 assert.ok(g.party.swap());assert.ok(gap(g.actor.position,{x:1.5,z:-2})<.05);assert.ok(gap(g.party.companion,{x:0,z:0})<.05);assert.equal(g.party.cover(enemy,{}),null);g.run(.75);assert.ok(g.party.swap());g.party.dispose();
});
test('who has brought down whom: the player’s blow is whoever’s is played, light is hers, a villager’s is neither’s; kept with the record',async()=>{
 const foes=[0,1,2,3,4].map(i=>foe(i*3-6,9)),g=await field({foes}),p=g.party;assert.equal(p.kills,null,'not counted yet');p.resetKills();assert.deepEqual(p.kills,{elena:0,joachim:0});
 g.run(.05);g.light(foes[0],{damage:500,x:0,z:1});assert.deepEqual(p.kills,{elena:1,joachim:0});assert.ok(p.swap());
 foes[1].brain.hp=0;g.run(.05);assert.deepEqual(p.kills,{elena:1,joachim:1},'his sword');
 g.light(foes[2],{damage:500,x:0,z:1});g.run(.05);assert.deepEqual(p.kills,{elena:2,joachim:1},'her light, whoever is played when it lands');
 foes[3].brain.hp=0;p.spared(foes[3]);g.run(.05);assert.deepEqual(p.kills,{elena:2,joachim:1});
 foes[4].raider=false;foes[4].brain.hp=0;g.run(.05);assert.deepEqual(p.kills,{elena:2,joachim:1},'a beast that is not of the raid');
 // A foe that stands again is another one; a blow and the change of hands in one frame: whose hand it was.
 foes[1].brain.hp=50;g.run(4);foes[1].brain.hp=0;assert.ok(p.swap());assert.deepEqual(p.kills,{elena:2,joachim:2});
 assert.deepEqual(JSON.parse(g.store.get('k')),{elena:2,joachim:2});p.anew();assert.deepEqual(p.kills,{elena:2,joachim:2},'read again');p.resetKills();assert.deepEqual(p.kills,{elena:0,joachim:0});p.dispose();
 for(const junk of [null,'','{','{"elena":1}','{"elena":-1,"joachim":2}','{"elena":"1","joachim":2}'])assert.equal(readKills(junk),null);
 const alone=createKills({foes:()=>[]});alone.step();assert.equal(alone.counts,null);
});

// Seen on the screen, 2026-12-26: he had stepped back (his steps played backwards), came to rest in his guard, and its first moment lay before
// its first picture: no pose, and the game stopped.
test('a baked stroke has a pose at every moment asked of it, before its first picture too',async()=>{
 const {readStrokes}=await import('../src/v03/party/party-strokes.js'),{Quaternion,Vector3}=await import('@babylonjs/core/Maths/math.vector.js');
 const frames=4,q=new Int16Array(frames*4);for(let i=0;i<frames;i++)q[i*4+3]=32767;const text=btoa(String.fromCharCode(...new Uint8Array(q.buffer))),row=loop=>({frames,q:text,hips:Array(frames*3).fill(1),...(loop?{loop}:{})});
 const node={rotationQuaternion:new Quaternion(),position:new Vector3()},rig={joint:()=>({node})},{clips}=readStrokes({fps:30,joints:['Hips'],clips:{guard:row(true),cut:row(false)}});
 for(const clip of [clips.guard,clips.cut])for(const time of [-5,-.0128,0,.05,9]){clip.write(rig,time);const {rotationQuaternion:r,position:p}=node;assert.ok(Number.isFinite(r.x+r.y+r.z+r.w+p.x+p.y+p.z),clip.id+' '+time);}
});
