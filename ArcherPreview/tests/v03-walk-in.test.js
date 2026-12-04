// 2026-11-30, user: Jeffrey popped up at the cave mouth when the forest report began. A person who
// joins mid-visit (NPCS walkIn) now starts out of sight behind the camera and walks to their spot.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {Matrix} from '@babylonjs/core';
import {QUESTS,ERRANDS,NPCS,DIALOGUES,REUNIONS,TIPS,ROUTES} from '../src/v03/data/chapter1.js';
import {createStory,walkInRoute,WALK_IN} from '../src/v03/story.js';
import {ArenaNavigation} from '../src/navigation.js';
import {setWorldCharacter} from '../src/world-limits.js';
import {setTypewriterEnabled} from '../src/v03/typewriter.js';
import {setPack} from '../src/v03/i18n.js';
import ko from '../src/v03/locales/ko.js';

setTypewriterEnabled(false);setWorldCharacter('warrior-v4');
const IDENTITY=Matrix.Identity();
const camera=(eye,target)=>({globalPosition:eye,getTarget:()=>target,getViewMatrix:()=>IDENTITY});
const behind=(p,eye,target)=>(p.x-eye.x)*(target.x-eye.x)+(p.z-eye.z)*(target.z-eye.z)<0;
function gapTo(p,a,b){
 const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(a.x+dx*t-p.x,a.z+dz*t-p.z);
}
const legs=(route,spot)=>{const points=[route.start,...route.via,spot],out=[];for(let i=1;i<points.length;i++)out.push([points[i-1],points[i]]);return out;};

test('the walk starts behind the camera, out of the picture, and steps round the player',()=>{
 const spot={x:0,z:0},player={x:0,z:-3},eye={x:0,y:4,z:-9},target={x:0,y:1,z:-3};
 const world={navigation:new ArenaNavigation([]),camera:camera(eye,target),terrain:{heightAt:()=>0}};
 const route=walkInRoute(world,spot,player);
 assert.ok(route);assert.ok(behind(route.start,eye,target),'starts behind the camera');
 const gap=Math.hypot(route.start.x-spot.x,route.start.z-spot.z);
 assert.ok(gap>=WALK_IN.near&&gap<=WALK_IN.far,'a short walk: '+gap.toFixed(2)+' m');
 for(const [a,b] of legs(route,spot))assert.ok(gapTo(player,a,b)>=WALK_IN.pass-.05,'passes beside the player, not through them');
});

test('trees in the way: the walk takes a clear navigation path, and a cliff or no camera gives no walk',()=>{
 const spot={x:0,z:0},eye={x:0,y:4,z:-12},target={x:0,y:1,z:-6};
 // A row of trees across the way with a gap on the left.
 const trees=[];for(let x=-14;x<=14;x+=1.2)if(x>-9.5&&x<-6.5)continue;else trees.push({id:'tree-'+x,x,z:-5,radius:.6,height:6});
 const navigation=new ArenaNavigation(trees),world={navigation,camera:camera(eye,target),terrain:{heightAt:()=>0}};
 const route=walkInRoute(world,spot,null);
 assert.ok(route);assert.ok(behind(route.start,eye,target));assert.ok(route.via.length>0,'goes round by the gap');
 for(const [a,b] of legs(route,spot)){
  for(let i=0;i<=8;i++){const p={x:a.x+(b.x-a.x)*i/8,z:a.z+(b.z-a.z)*i/8};assert.ok(navigation.free(p,WALK_IN.radius-.05),'clear of the trees at '+p.x.toFixed(2)+','+p.z.toFixed(2));}
 }
 // Behind the camera is a ledge three metres down: nobody walks off it.
 const ledge={navigation:new ArenaNavigation([]),camera:camera(eye,target),terrain:{heightAt:(_x,z)=>z<-10?-3:0}};
 assert.equal(walkInRoute(ledge,spot,null),null);
 assert.equal(walkInRoute({navigation:new ArenaNavigation([]),camera:null,terrain:null},spot,null),null);
});

test('Jeffrey joins the forest report on foot: placed behind the camera, walks to his spot, ends there if it stalls',async()=>{
 setPack('ko',ko);
 const memory=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};
 const settle=async(n=3)=>{for(let i=0;i<n;i++)await new Promise(resolve=>setTimeout(resolve,0));};
 const {document,window}=parseHTML('<html><body><main id="app"></main></body></html>'),journey=memory(),player={position:{x:0,z:0}};
 Object.defineProperty(window,'performance',{value:{now:()=>0},configurable:true});
 const quest=QUESTS.findIndex(q=>q.id==='M07'),step=QUESTS[quest].steps.findIndex(s=>s.id==='trace');
 journey.setItem('v03-story-v1',JSON.stringify({v:2,id:'M07',quest,step,count:0,done:['clue-armor']}));
 journey.setItem('v03-greeted-v1',JSON.stringify(NPCS.map(n=>n.id)));
 const eye={x:24,y:5,z:-44},target={x:24,y:1,z:-37};
 const world={scene:{isDisposed:false},mapId:'monster-forest',terrain:{heightAt:()=>0},navigation:new ArenaNavigation([]),camera:camera(eye,target)};
 const api={world,battle:{encounters:[],combatCount:0},input:{setSuspended(){}},getPlayer:()=>player,getController:()=>null,creditGold:(_s,n)=>n,addPotions:n=>n,grantArmor:()=>true,toast(){},rest(){}};
 const visuals=new Map();
 const story=createStory({api,doc:document,save:{journey,touch:()=>true},content:{QUESTS,ERRANDS,NPCS,DIALOGUES,REUNIONS,TIPS,ROUTES},
  createVisual:(_scene,key,{id})=>{
   const visual={id,key,placed:[],walks:[],position:null,place(x,y,z,yaw){this.position={x,z};this.placed.push({x,z,yaw});},walkTo(x,z,options){this.walks.push({x,z,...options});},dispose(){}};
   visuals.set(id,visual);return visual;
  },
  createGuide:()=>({show(){},hide(){},dispose(){}})});
 story.start();
 const frame=(dt=1/60)=>story.update(dt,{ready:true,mapId:world.mapId,character:'warrior-v4'});frame();
 assert.equal(visuals.has('youth'),false,'not at the cave mouth before the report');
 // Look at the trace by the cave; the report step begins.
 const clue=story.castVisual('clue-cave').position;Object.assign(player.position,{x:clue.x+1,z:clue.z-1});frame();
 document.querySelector('.v03-prompt').click();
 for(let i=0;i<40&&story.dialogueOpen;i++){document.querySelector('.v03-dialogue-next').click();await settle(1);}
 await settle();frame();
 const youth=visuals.get('youth');assert.ok(youth,'Jeffrey comes for the report');
 // Set on his spot as he is made, then moved behind the camera in the same frame (the model is not up yet).
 const start=youth.placed.at(-1),home=NPCS.find(n=>n.id==='youth'&&n.map==='monster-forest');
 assert.equal(youth.placed.length,2);
 assert.ok(behind(start,eye,target),'he starts behind the camera');
 assert.ok(Math.hypot(start.x-home.x,start.z-home.z)>=WALK_IN.near,'some way off his spot');
 const [walk]=youth.walks;
 assert.ok(Math.hypot(walk.x-home.x,walk.z-home.z)<.8,'walks to his spot');
 assert.equal(walk.yaw,home.yaw);assert.equal(walk.speed,WALK_IN.speed);assert.equal(typeof walk.heightAt,'function');
 // A walk that stalls (here the stand-in never moves) ends on the spot.
 for(let i=0;i<60;i++)frame(1);
 const last=youth.placed.at(-1);
 assert.ok(Math.hypot(last.x-walk.x,last.z-walk.z)<1e-6,'placed on the spot after the stall');
 assert.equal(last.yaw,home.yaw);
 story.dispose();
});
