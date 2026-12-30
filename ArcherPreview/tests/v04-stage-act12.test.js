// Acts 1 and 2 of chapter 2 told by the models (author 2026-12-30: "일단 2장에서 사이사이에 원화 들어가는거 다 빼자"): the sets of data/chapter2/stage-act12.js and their plays (party/plays/act12-*.js, sky-hung.js).
// Real bodies, the real director, a NullEngine: nothing is drawn, everything stands where it would be drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {Vector3} from '@babylonjs/core';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {ACT12_SETS} from '../src/v03/data/chapter2/stage-act12.js';
import {ACT3_SETS} from '../src/v03/data/chapter2/stage-act3.js';
import {ACT4A_SETS} from '../src/v03/data/chapter2/stage-act4a.js';
import {ACT4B_SETS} from '../src/v03/data/chapter2/stage-act4b.js';
import {STREAM_SETS} from '../src/v03/data/chapter2/stage-stream.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {bareCast} from './helpers/cast-rig.js';
import {bareStage} from './helpers/party-stage.js';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {skipWaits} from './helpers/skip-waits.js';

(0,eval)(readFileSync(new URL('../scripts/check-penetration.js',import.meta.url),'utf8'));
const quiet=t=>{const warn=console.warn,said=[];console.warn=(...a)=>{const text=a.map(v=>String(v?.stack??v)).join(' ');if(/in the picture/.test(text))said.push(text.slice(0,300));};t.after(()=>{console.warn=warn;});return said;};
test('acts 1 and 2 name two paintings, the thorn and the cloak in the rain, and nothing is said on a black screen there',()=>{
 const {QUESTS,DIALOGUES}=elenaJournal('ko'),seen=new Set();
 for(const quest of QUESTS)if(/^E2[1-7]$/.test(quest.id))for(const step of quest.steps)for(const line of DIALOGUES[step.scene]??[]){if(line.illustration)seen.add(line.illustration.replace(/^.*\/|\.\w+$/g,''));assert.ok(!line.cue?.black,step.scene+': '+line.text);}
 assert.deepEqual([...seen].sort(),['excuse','rain-tree']);
});
// 2026-12-30: two workers called a set `vigil`; the later one won, and a night in the ward would have been told in the cave.
test('no two pictures of the chapter have one name',()=>{
 const parts={ACT12_SETS,ACT3_SETS,ACT4A_SETS,ACT4B_SETS,STREAM_SETS},of=new Map();
 for(const [part,sets] of Object.entries(parts))for(const id in sets){assert.ok(!of.has(id),`${id} is in ${of.get(id)} and in ${part}`);of.set(id,part);assert.equal(STAGE_SETS[id],sets[id],id+' is its own');}
});
test('a night and an afternoon go by before one’s eyes: the light runs with every frame rate, and never jumps, however quickly somebody reads',async t=>{
 const said=quiet(t),restore=useFrameClock();t.after(restore);
 for(const at of ['E25/wake','E22/eased'])for(const slow of [0,2.5,12]){
  const g=createChapter2({at});let hour=null;const jumps=[],set=g.sky.setHour;g.sky.setHour=h=>{const gap=hour===null?0:Math.abs(((h-hour+36)%24)-12);if(gap>=.4&&!g.director.covered&&!g.director.night)jumps.push(`${g.director.set}/${g.director.inspect().cam} ${hour.toFixed(2)} to ${h.toFixed(2)}`);hour=h;return set.call(g.sky,h);};
  // slow: seconds a reader looks at each picture before he goes on
  assert.ok(await play(g,g.step,{onLine:async()=>{if(slow)await g.frames(Math.round(slow*30));}}),at);assert.deepEqual(jumps,[],at+' '+slow);g.dispose();
 }
 assert.deepEqual(said,[],'every play stood');
});
async function tower(t){
 const {scene}=bareStage(t),{document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),sky={vectors:{},setVector3(name,v){this.vectors[name]=[v.x,v.y,v.z];}},world={scene,camera:scene.activeCamera,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null,sky:{material:sky}},bodies=new Map();let act=null;
 for(const [name,id,height] of [['elena','apprentice-elena',1.6],['joachim','joachim',1.8]]){const body=createPartyBody({world,id,height,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();bodies.set(name,body);}
 const director=createStageDirector({doc:document,api:{world,input:{setSuspended(){}},getPlayer:()=>({position:new Vector3(),rotation:{y:0}}),forwardYaw:()=>0},party:{on:true,active:'elena',body:name=>bodies.get(name)??null,stage:value=>{act=value;}}});
 t.after(()=>{director.dispose();for(const body of bodies.values())body.dispose();});
 const frame=dt=>{director.update(dt);act?.draw(dt,bodies);for(const body of bodies.values()){body.record.living?.update(dt);body.record.cloth?.update(dt);}scene.onBeforeRenderObservable.notifyObservers(scene);};
 return {scene,director,bodies,sky,frame,async open(cue){let up=false;void director.open(cue).then(()=>{up=true;});for(let i=0;i<600&&!up;i++){frame(1/30);await new Promise(done=>setTimeout(done,2));}assert.ok(director.active);}};
}
const root=body=>body.record.encounter.actor,joint=(one,name)=>{const node=one.rig.find('mixamorig:'+name);node.computeWorldMatrix(true);return node.absolutePosition;};
