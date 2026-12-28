// The autumn of chapter 2 (src/v03/season-tint.js).
import test from 'node:test';import assert from 'node:assert/strict';
import {SEASON_TINT,createSeasonTint} from '../src/v03/season-tint.js';import {elenaJournal} from '../src/v03/data/chapter2.js';
const color=(r,g,b)=>({r,g,b,set(x,y,z){this.r=x;this.g=y;this.b=z;}}),material=(name,...c)=>({name,albedoColor:color(...c)}),of=m=>[m.albedoColor.r,m.albedoColor.g,m.albedoColor.b].map(v=>+v.toFixed(3));
test('leaves alone turn, those that stream in later too, once, and all are as they were when the season is over',()=>{
 const oak=material('tree-01-round-oak_lod1',1,1,1),pine=material('tree-02-slender-pine_lod1',1,1,1),house=material('house-01-cottage_lod1',1,1,1),scene={materials:[oak,pine,house]},s=createSeasonTint(),T=[...SEASON_TINT.autumn];
 s.update(.1,scene,null);assert.deepEqual(of(oak),[1,1,1]);s.update(.1,scene,'autumn');assert.deepEqual(of(oak),T);assert.deepEqual([of(pine),of(house)],[[1,1,1],[1,1,1]]);
 const cherry=material('cherry-green-painted-unlit',.5,.5,.5);scene.materials.push(cherry);for(let i=0;i<30;i++)s.update(.1,scene,'autumn');assert.deepEqual(of(oak),T,'not twice');assert.deepEqual(of(cherry),T.map(v=>+(v*.5).toFixed(3)));
 // The hour writes its own colour: painted again on that.
 oak.albedoColor.set(.5,.5,.5);for(let i=0;i<30;i++)s.update(.1,scene,'autumn');assert.deepEqual(of(oak),T.map(v=>+(v*.5).toFixed(3)));
 s.update(.1,scene,null);assert.deepEqual([of(oak),of(cherry)],[[.5,.5,.5],[.5,.5,.5]]);assert.equal(s.count,0);
 s.update(.1,scene,'autumn');scene.materials.length=0;for(let i=0;i<30;i++)s.update(.1,scene,'autumn');assert.equal(s.count,0,'nothing is kept of a map that is gone');
});
// The avenue before the gate had red trunks on some visits: its material was made from one that was autumn already.
test('what comes in the colour of the season already is not painted a second time, and is green again after it',()=>{
 const T=SEASON_TINT.autumn,copy=material('cherry-green-painted-unlit',...T),dusk=material('tree-01-round-oak_lod1',...T.map(v=>v*.7)),scene={materials:[copy,dusk]},s=createSeasonTint();
 for(let i=0;i<30;i++)s.update(.1,scene,'autumn');assert.deepEqual(of(copy),[...T]);assert.deepEqual(of(dusk),T.map(v=>+(v*.7).toFixed(3)));
 s.update(.1,scene,null);assert.deepEqual([of(copy),of(dusk)],[[1,1,1],[.7,.7,.7]]);
});
test('autumn is from the smoke in the woods to the night in the cave; spring, summer and chapter 1 have their own leaves',()=>{
 const story=elenaJournal('ko'),seen=[];for(const quest of story.QUESTS){const log={finished:false,hasReached:(id)=>story.QUESTS.findIndex(q=>q.id===quest.id)>=story.QUESTS.findIndex(q=>q.id===id)};seen.push([quest.id,story.leaves(log)]);}
 assert.deepEqual(seen.filter(row=>row[1]==='autumn').map(row=>row[0]),['E28','E29','E30','E31']);assert.equal(story.leaves(null),null);
});
