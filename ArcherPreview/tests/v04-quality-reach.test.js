// The player's own settings reach what 0.4 added: turned off means off for every blade, not only the warrior's.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ShaderMaterial} from '@babylonjs/core';
import {createSwordTrailV03} from '../src/v03/sword-trail-v03.js';
import {createPartyRival} from '../src/v03/party/party-rival.js';
import {bareStage,partyStage} from './helpers/party-stage.js';

// Nothing is painted here: the programs count as built.
const compiled=t=>t.mock.method(ShaderMaterial.prototype,'forceCompilationAsync',async()=>{});
const rest=()=>new Promise(resolve=>setTimeout(resolve,0)),trailsDrawn=scene=>scene.meshes.filter(mesh=>/sword-trail/.test(mesh.name)&&mesh.isEnabled(false)).length;

test('a trail that follows the setting: off at once, on again at once',async t=>{
 const {scene}=bareStage(t);compiled(t);let wanted=false,x=0;const trail=createSwordTrailV03(scene,{shown:()=>wanted}),blade=[[0,1,0],[0,2,0]],previous=[[0,1,0],[0,2,0]],sample={contacts:[{blade,previous}]};let clock=0;
 const swing=async n=>{for(let i=0;i<n;i++){previous[1][0]=x;x+=.2;blade[1][0]=x;trail.update(sample,'longsword',clock+=1/60,'original',0,'slash');await rest();}};
 await swing(8);assert.equal(trailsDrawn(scene),0);assert.equal(trail.inspect().prepared,false,'nothing built for a trail nobody wants');
 wanted=true;await swing(8);assert.ok(trailsDrawn(scene)>0);
 wanted=false;await swing(1);assert.equal(trailsDrawn(scene),0);trail.dispose();
});

for(const wanted of [true,false])test(`the companion and the rival fence ${wanted?'with':'without'} the trail the player ${wanted?'has':'turned off'}`,async t=>{
 compiled(t);const {scene,party,frame,api,document,root,world,loadFencer}=await partyStage(t);api.swordTrails=()=>wanted;let drawn=0;
 party.set({members:['elena','joachim'],active:'elena'});assert.equal(await party.prepare(),true);
 for(let i=0;i<240;i++){frame();if(i%6===0)await rest();drawn+=trailsDrawn(scene);}
 assert.equal(party.inspect().fencing,true);assert.equal(drawn>0,wanted,`${drawn} trails drawn beside her`);party.leave();
 const rival=createPartyRival({api:{...api,world:{...world}},doc:document,host:root,makeFencer:options=>loadFencer({...options,world:null,visible:false}),random:()=>.4});assert.equal(await rival.load(),true);rival.place(0,3);rival.begin();drawn=0;
 for(let i=0;i<240;i++){rival.update(1/60,true);scene.onBeforeRenderObservable.notifyObservers(scene);if(i%6===0)await rest();drawn+=trailsDrawn(scene);}
 assert.equal(drawn>0,wanted,`${drawn} trails of the rival`);rival.dispose();
});

test('the game hands its setting to the party and to the double',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.equal(main.match(/swordTrails:\(\)=>swordTrailSettings\.enabled/g)?.length,2);
 assert.match(readFileSync(new URL('../src/v03/village-doppelganger.js',import.meta.url),'utf8'),/createSwordTrailV03\(scene, \{ shown: swordTrails \}\)/);
});
