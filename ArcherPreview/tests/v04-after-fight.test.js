// User, 2026-12-23: "컷씬 사이 전투에서 몬스터 잡자 마자 윈드몬 대평원으로 이동했어 … 몬스터 다 잡고 3초간은 이동 하지 않도록 해줘".
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createStory} from '../src/v03/story.js';
import {setTypewriterEnabled} from '../src/v03/typewriter.js';
setTypewriterEnabled(false);
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{m.set(k,String(v));},removeItem:k=>{m.delete(k);}};};
function world(t,steps){
 const {document}=parseHTML('<!doctype html><html><body><main id="app"></main></body></html>'),player={position:{x:45,z:45}};let foes=0;
 const battle={encounters:[],get combatCount(){return foes;}},scene={isDisposed:false};
 const api={world:{scene,mapId:'village',terrain:{heightAt:()=>0}},battle,input:{setSuspended(){}},getPlayer:()=>player,getController:()=>null,setMapMarkers(){}};
 const story=createStory({api,doc:document,save:{journey:memory(),touch(){}},content:{QUESTS:[{id:'Q',title:'Q',steps}],NPCS:[],DIALOGUES:{}},createVisual:()=>({place(){},dispose(){}})});
 t.after(()=>story.dispose());story.start();
 return {story,fight:n=>{foes=n;},run(seconds){for(let i=0;i<Math.round(seconds*30);i++)story.update(1/30,{ready:true,mapId:'village',character:'warrior-v3'});}};
}
test('no road for three seconds after the last foe has fallen, then all of them again',t=>{
 const g=world(t,[{id:'speak',type:'talk',text:'x',targets:['nobody']}]),shut=()=>g.story.travelBlocked('warrior-plains');
 g.run(.2);assert.equal(shut(),false);
 g.fight(2);g.run(.5);assert.equal(shut(),true,'not in the middle of a fight');
 g.fight(0);g.run(2.7);assert.equal(shut(),true,'the breath after it');
 g.run(.5);assert.equal(shut(),false);
});
test('nor while a told scene is about to begin on this very map; one that waits at a place of its own leaves the roads open',t=>{
 const near=world(t,[{id:'told',type:'scene',map:'village',dialogue:'none',text:'x',wait:60}]);near.run(.2);assert.equal(near.story.travelBlocked('warrior-plains'),true);
 const far=world(t,[{id:'told',type:'scene',map:'village',dialogue:'none',text:'x',at:{x:0,z:0,radius:2}}]);far.run(.2);assert.equal(far.story.travelBlocked('warrior-plains'),false);
});
