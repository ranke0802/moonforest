import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createParty} from '../src/v03/party/party.js';
import {joining,rowOnArrival} from '../src/v03/party/chapter-stage.js';
import {createPartyHud} from '../src/v03/party/party-hud.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';

const tick=()=>new Promise(resolve=>setImmediate(resolve));
function field(){
 const {document:doc}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),line={observers:[],add(fn){this.observers.push(fn);return fn;},remove(fn){this.observers.splice(this.observers.indexOf(fn),1);}};
 const node=()=>({position:{x:0,y:0,z:0},rotation:{y:0},metadata:{},isEnabled:()=>true,getChildMeshes:()=>[],computeWorldMatrix(){},absoluteScaling:{x:1}}),actor=node(),scene={isDisposed:false,onBeforeRenderObservable:line};
 const api={world:{scene,terrain:{heightAt:()=>0}},battle:{encounters:[],combat:{hp:5},playerHp:5,playerMaxHp:5},getPlayer:()=>actor,getController:()=>({state:'idle'}),playerModel:()=>null};
 const made=[],hold=new Map();
 const party=createParty({api,doc,root:doc.getElementById('app'),strokes:async()=>null,sword:()=>null,fencer:async()=>null,magic:()=>({update(){},ring(){},pass(){},reset(){},dispose(){},inspect:()=>null}),
  bodies:({id})=>{const body={id,ready:false,disposed:false,shown:false,load:async()=>{const wait=hold.get(id);if(wait)await wait;if(body.disposed)throw Object.assign(new Error('gone'),{name:'AbortError'});body.ready=true;},show(on){body.shown=on;},play(){},at(){},follow(){},pose(){},dispose(){body.disposed=true;body.ready=false;}};made.push(body);return body;}});
 return {party,made,hold,ids:()=>made.map(body=>body.id)};
}
test('who joins later in the act is built with the others, and joining builds nobody again',async()=>{
 const f=field();f.party.set({members:['elena'],soon:['joachim']});await f.party.prepare();
 assert.deepEqual(f.ids(),['apprentice-elena','joachim']);assert.equal(f.party.ready,true);assert.equal(f.party.ally,null,'he is not there yet');
 f.party.set({members:['elena','joachim'],swap:false});assert.equal(f.party.ready,true,'at once, in the middle of a raid');assert.equal(f.party.ally.id,'joachim');
 f.party.set({members:['elena']});f.party.set({members:['elena','joachim']});await tick();
 assert.equal(f.made.length,2);assert.ok(f.made.every(body=>!body.disposed));f.party.dispose();assert.ok(f.made.every(body=>body.disposed));
});
test('a companion nobody announced is loaded beside the one who stands there',async()=>{
 const f=field();f.party.set({members:['elena']});await f.party.prepare();
 let come;f.hold.set('joachim',new Promise(resolve=>{come=resolve;}));f.party.set({members:['elena','joachim']});await tick();
 assert.deepEqual(f.ids(),['apprentice-elena','joachim']);assert.equal(f.made[0].disposed,false);assert.equal(f.party.ready,false);assert.equal(f.party.ally,null);
 come();await f.party.prepare();assert.equal(f.party.ready,true);assert.equal(f.party.ally.id,'joachim');f.party.dispose();
});
test('a companion who failed to load is asked for again the next time, the other one stays',async()=>{
 const f=field(),warn=console.warn;console.warn=()=>{};
 try{f.party.set({members:['elena']});await f.party.prepare();f.hold.set('joachim',Promise.reject(new Error('offline')));f.party.set({members:['elena'],soon:['joachim']});await tick();await tick();
  assert.equal(f.party.ready,true);f.hold.delete('joachim');f.party.set({members:['elena','joachim']});await tick();await tick();
  assert.equal(f.party.ready,true);assert.equal(f.made[0].disposed,false);assert.equal(f.party.ally.id,'joachim');}finally{console.warn=warn;f.party.dispose();}
});
// Seen in the game 2026-12-23 on a slow machine: Joachim, who only comes at the gate, took too long, and Elena was gone from her own arrival.
test('while one who is still to come fails again and again, whoever stands there stays and is not made anew',async()=>{
 const f=field(),warn=console.warn;console.warn=()=>{};const late=Promise.reject(new Error('too slow'));late.catch(()=>{});f.hold.set('joachim',late);const state={playing:true,blocked:false,ready:true};
 try{f.party.set({members:['elena'],soon:['joachim']});await f.party.prepare();await tick();const her=f.made[0];assert.equal(her.ready,true);
  for(let i=0;i<4;i++){f.party.update(6,state);await tick();await tick();assert.equal(f.party.ready,true);assert.equal(f.party.body('elena'),her);assert.equal(her.disposed,false);}
  assert.equal(f.ids().filter(id=>id==='apprentice-elena').length,1);assert.ok(f.ids().filter(id=>id==='joachim').length>=3,'he is asked for each time');
  f.hold.delete('joachim');f.party.update(6,state);await tick();await tick();f.party.set({members:['elena','joachim']});await tick();assert.equal(f.party.ready,true);assert.equal(f.party.ally.id,'joachim');
 }finally{console.warn=warn;f.party.dispose();}
});
test('the first trip to the village already knows that Joachim joins there',async()=>{
 const {PARTY,QUESTS}=elenaJournal('ko'),quest=QUESTS.find(row=>row.id==='E21'),walk=quest.steps.at(-1),row=rowOnArrival(PARTY,QUESTS,quest,walk,'village');
 assert.equal(row.at,'E22/arrive');assert.deepEqual([...row.members,...joining(PARTY,row)],['elena','joachim']);
 assert.equal(rowOnArrival(PARTY,QUESTS,quest,walk,'great-plains'),null);assert.equal(rowOnArrival(PARTY,QUESTS,quest,quest.steps[0],'village'),null);assert.equal(rowOnArrival(PARTY,QUESTS,null,null,'village'),null);
 const f=field();f.party.expect(['joachim']);f.party.set({members:['elena']});f.party.expect(['elena','joachim']);await f.party.prepare();
 assert.deepEqual(f.ids(),['apprentice-elena','joachim']);f.party.dispose();
});
test('only the same act and the same bodies are looked at',()=>{
 const rows=[{at:'E21/a',members:['elena']},{at:'E22/a',members:['elena']},{at:'E22/b',members:['elena','joachim']},{at:'E22/c',members:['elena','rika'],dark:true}];
 assert.deepEqual(joining(rows,rows[0]),[]);assert.deepEqual(joining(rows,rows[1]),['joachim']);assert.deepEqual(joining(rows,rows[2]),[]);
});
test('the pictures follow the roster and the one played; the same state again touches nothing',()=>{
 const {document:doc}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),hud=createPartyHud({doc,host:doc.getElementById('app')}),both=['elena','joachim'],faces=()=>[...hud.element.querySelectorAll('button')].map(b=>b.dataset.member+(b.classList.contains('is-active')?'*':''));
 const state={members:['elena'],active:'elena',shown:true,heals:true,ghost:null,call:null,swap:true};hud.set(state);assert.equal(hud.element.hidden,true,'one alone needs no choice');
 state.members=both;hud.set(state);assert.equal(hud.element.hidden,false);assert.deepEqual(faces(),['elena*','joachim']);
 state.active='joachim';hud.set(state);assert.deepEqual(faces(),['elena','joachim*']);
 const button=hud.element.querySelector('button');button.classList.remove('is-active');button.setAttribute('aria-label','kept');hud.set(state);assert.equal(button.getAttribute('aria-label'),'kept');
 state.shown=false;hud.set(state);assert.equal(hud.element.hidden,true);state.members=['elena'];state.ghost='joachim';state.shown=true;hud.set(state);assert.ok(hud.element.querySelector('.is-gone'));hud.dispose();
});
