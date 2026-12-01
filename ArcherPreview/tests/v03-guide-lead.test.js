// 2026-11-30, user: the guide light hung just in front of the character instead of showing the way.
// It now keeps well ahead while the way runs into the view, stays by the player on the side the way
// lies when they look elsewhere, and rebuilds its route from where a straying player stands.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createStory,GUIDE_LEAD} from '../src/v03/story.js';
import {createGuideTrack} from '../src/v03/guide-track.js';

const memory=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};

test('the track keeps the lead it is given, drifts back when it shrinks, and reports where the player stands',()=>{
 const track=createGuideTrack(),player={x:0,z:0};
 track.setPath([{x:0,z:0},{x:0,z:40}]);
 for(let i=0;i<180;i++)track.update(1/60,player,{lead:7.2});
 assert.ok(Math.abs(track.position.z-7.2)<.2,'far lead: '+track.position.z);
 for(let i=0;i<240;i++)track.update(1/60,player,{lead:2.6});
 assert.ok(Math.abs(track.position.z-2.6)<.35,'comes back to the near lead: '+track.position.z);
 assert.ok(Math.abs(track.ahead.z-3)<1e-9&&track.ahead.x===0,'the way three metres on');
 track.update(1/60,{x:4,z:10},{lead:2.6});assert.ok(Math.abs(track.offRoute-4)<1e-9);
});

test('ahead in the view the light leads far; looking away it waits by the player on the side of the way; a stray rebuilds',ctx=>{
 const {document}=parseHTML('<html><body><main id="app"></main></body></html>');
 const player={position:{x:0,z:0}},goal={x:0,z:60};let shown=null,paths=0;
 const guide={show(x,y,z){shown={x,y,z};},hide(){shown=null;},dispose(){}};
 // An orbit camera six metres behind the player, looking the way `facing` says.
 const eye={x:0,y:4,z:-6},aim={x:0,y:1,z:0};let facing=1;
 const camera={get globalPosition(){eye.x=player.position.x;eye.z=player.position.z-6*facing;return eye;},getTarget(){aim.x=player.position.x;aim.z=player.position.z;return aim;}};
 const world={scene:{isDisposed:false},mapId:'village',camera,terrain:{heightAt:()=>0},
  navigation:{free:()=>true,path(_from,to){paths++;return [to];}}};
 const api={world,battle:{encounters:[],combatCount:0},input:{setSuspended(){}},getPlayer:()=>player,getController:()=>null};
 const quest={id:'go',title:'Go',steps:[{id:'exit',type:'reach',map:'great-plains',text:'Exit'}]};
 const story=createStory({api,doc:document,save:{journey:memory(),touch(){}},content:{QUESTS:[quest],NPCS:[],ROUTES:{village:{'great-plains':goal}}},createGuide:()=>guide});
 ctx.after(()=>story.dispose());story.start();
 const frames=seconds=>{for(let i=0;i<seconds*60;i++)story.update(1/60,{ready:true,mapId:'village',character:'warrior-v3'});};
 frames(4);
 const lead=()=>Math.hypot(shown.x-player.position.x,shown.z-player.position.z);
 assert.ok(lead()>GUIDE_LEAD.far-1.3&&lead()<GUIDE_LEAD.far+1,'the way ahead: a long lead '+lead().toFixed(2));
 assert.ok(shown.z>player.position.z,'toward the goal');
 // Turned round: the way is behind, so the light comes back and waits close by, still toward the goal.
 facing=-1;frames(4);
 assert.ok(lead()<GUIDE_LEAD.near+1.2,'close by when the way lies behind: '+lead().toFixed(2));
 assert.ok(shown.z>player.position.z+1,'still on the goal side');
 // Wandered well off to the side: the route is rebuilt from there and the light points from the player to the goal.
 facing=1;const before=paths;player.position.x=14;player.position.z=6;frames(3);
 assert.ok(paths>before,'rebuilt from where the player stands');
 const dx=shown.x-player.position.x,dz=shown.z-player.position.z,gx=goal.x-player.position.x,gz=goal.z-player.position.z;
 assert.ok((dx*gx+dz*gz)/(Math.hypot(dx,dz)*Math.hypot(gx,gz))>.95,'it points the way to the goal from the player');
 assert.ok(lead()<GUIDE_LEAD.far+1.5,'and stays near them');
});

test('M07: a galloping rider can see the way to the forest even with a sideways camera',ctx=>{
 const {document}=parseHTML('<html><body><main id="app"></main></body></html>');
 const player={position:{x:-45,z:-72}},goal={x:65,z:-72};
 let light=null;
 const camera={get globalPosition(){return {x:player.position.x,y:10,z:player.position.z+2};},getTarget(){return player.position;}};
 const world={mapId:'great-plains',scene:{},camera,riding:{active:true},terrain:{heightAt:()=>0},navigation:{path:()=>[goal],free:()=>true}};
 const api={world,battle:{encounters:[],combatCount:0},input:{setSuspended(){}},getPlayer:()=>player,getController:()=>null};
 const story=createStory({api,doc:document,save:{journey:memory(),touch(){}},content:{
  QUESTS:[{id:'M07',title:'Forest',steps:[{id:'forest',type:'reach',map:'monster-forest',text:'Forest'}]}],
  NPCS:[],ROUTES:{'great-plains':{'monster-forest':goal}}},createGuide:()=>({show(x,y,z){light={x,z};},hide(){},dispose(){}})});
 ctx.after(()=>story.dispose());story.start();
 const frame=()=>story.update(1/60,{mapId:'great-plains',character:'warrior-plains',ready:true});
 for(let i=0;i<240;i++)frame();
 let shortest=Infinity;
 for(let i=0;i<240;i++){player.position.x+=15/60;frame();if(i>30)shortest=Math.min(shortest,light.x-player.position.x);}
 assert.ok(shortest>=4,'light stays ahead on the route during the gallop: '+shortest.toFixed(2)+' m');
});
