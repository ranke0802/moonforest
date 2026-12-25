// The chief and Halian come to her and go home side by side (user 2026-12-23: their hands and sleeves touched): about a metre
// apart and half a step back all the way, on the road, and never into a wall. The village's own walls and roads.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createGather} from '../src/v03/story-gather.js';
import {guideRoadWeight} from '../src/v03/guide-roads.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {villageObstacles} from '../src/village-layout.js';

const nav=new VillageNavigation(villageObstacles()),road=guideRoadWeight('village'),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// A resident who walks as cast-models.js does: turns first, follows the corners, takes another pace on the way.
function walker(x,z){
 const at={x,z},one={yaw:0,walking:false,height:1.75,position:at,roam(){},place(nx,y,nz,yaw=0){at.x=nx;at.z=nz;one.yaw=yaw;one.walking=false;},pace(v){one.speed=v;},
  walkTo(tx,tz,{yaw,speed,via}){one.route=[...(via??[]),{x:tx,z:tz}];one.last=yaw;one.speed=speed;one.walking=true;},
  step(dt){if(!one.walking)return;let p=one.route[0];if(Math.hypot(p.x-at.x,p.z-at.z)<.15){one.route.shift();p=one.route[0];if(!p){one.walking=false;one.yaw=one.last;return;}}
   const want=Math.atan2(p.x-at.x,p.z-at.z),by=wrap(want-one.yaw);one.yaw+=Math.sign(by)*Math.min(Math.abs(by),3.2*dt);const d=Math.hypot(p.x-at.x,p.z-at.z),s=Math.min(d,one.speed*(Math.abs(by)<.35?1:.35)*dt);at.x+=(p.x-at.x)/d*s;at.z+=(p.z-at.z)/d*s;}};
 return one;
}
const steps=elenaJournal('ko').QUESTS.flatMap(quest=>quest.steps).filter(step=>step.gather?.some(row=>row.id==='halian')&&step.gather.some(row=>row.id==='chief'));
// Where she can stand as they come up to her: a scene with a place of its own opens as she steps over its edge, on the way in from the gate
// (and a step further, at a run); after the raid she is anywhere before the palisade.
const spots=step=>step.at?[-1.8,-.6,.4,1.4,2.6].flatMap(x=>[0,.45].map(past=>[x,+(step.at.z+Math.sqrt((step.at.radius-past)**2-(x-step.at.x)**2)).toFixed(2)])):[[.4,46],[.2,52],[-.6,54.6],[1.2,47.5],[0,57]];
const HOME={chief:[7.2,9.4],halian:[9.1,10.6],youth:[-2.6,52]};

test('the chief and Halian walk abreast to her and home again',()=>{
 assert.ok(steps.length>=2,'the arrival and the evening after the raid');
 for(const step of steps)for(const [x,z] of spots(step)){
  const hero={position:{x,y:0,z},rotation:{y:Math.PI}},cast=step.gather.map(row=>({npc:{id:row.id,x:HOME[row.id][0],z:HOME[row.id][1],yaw:0},visual:walker(row.x,row.z)}));
  const api={world:{mapId:'village',camera:null,terrain:{heightAt:()=>0},navigation:nav},getPlayer:()=>hero},gather=createGather({api,cast,log:{step:()=>step}}),chief=cast.find(one=>one.npc.id==='chief').visual,halian=cast.find(one=>one.npc.id==='halian').visual;
  const at=`${step.id} with her at ${x},${z}`;
  // The whole walk (the road is known by the metre: .2 is half a metre off it): how near they come, how far off the road he is where the other is on it, whether a wall touches him, how far back he is.
  const walk=seconds=>{
   const seen={least:9,off:0,wall:0,back:[9,-9]};
   for(let t=0;t<seconds*30;t++){
    gather.update(1/30);for(const one of cast)one.visual.step(1/30);const a=chief.position,b=halian.position;if(!chief.walking&&!halian.walking)break;
    seen.least=Math.min(seen.least,Math.hypot(a.x-b.x,a.z-b.z));if(road(a.x,a.z)===1&&a.z>24)seen.off=Math.max(seen.off,road(b.x,b.z)-1);if(!nav.free(b,.3,80))seen.wall++;
    if(chief.walking&&halian.walking&&t>90&&a.z>24){const back=(a.x-b.x)*Math.sin(chief.yaw)+(a.z-b.z)*Math.cos(chief.yaw);seen.back=[Math.min(seen.back[0],back),Math.max(seen.back[1],back)];}
   }
   return seen;
  };
  gather.begin(step);const up=walk(12);gather.end();const home=walk(60);assert.equal(chief.walking||halian.walking,false,`${at}: both are home`);
  assert.ok(up.least>1&&home.least>.8,`${at}: ${up.least.toFixed(2)} m apart coming, ${home.least.toFixed(2)} m going`);
  assert.ok(up.off===0&&home.off<.2,`${at}: on the road (${up.off.toFixed(2)}, ${home.off.toFixed(2)})`);assert.equal(up.wall+home.wall,0,`${at}: clear of the walls`);
  assert.ok(home.back[0]>.1&&home.back[1]<.7,`${at}: half a step back (${home.back.map(v=>v.toFixed(2))})`);
 }
});

test('seen from the side, Halian does not stand straight behind the chief',()=>{
 const step=steps.find(one=>one.shots?.some(shot=>shot.two)),line=step.shots.findIndex(shot=>shot.two==='chief');assert.ok(line>0);
 assert.equal(step.id,'arrive');for(const [x,z] of spots(step)){assert.ok(z>48&&z<52,'inside the gate: '+z);
  const hero={position:{x,y:0,z},rotation:{y:Math.PI}},camera={alpha:.7,beta:1.02,radius:12,lowerRadiusLimit:4,upperRadiusLimit:18,upperBetaLimit:1.5,minZ:.2,fov:.8};
  const cast=step.gather.map(row=>({npc:{id:row.id,x:HOME[row.id][0],z:HOME[row.id][1],yaw:0},visual:walker(row.x,row.z)})),gather=createGather({api:{world:{mapId:'village',camera,terrain:{heightAt:()=>0},navigation:nav},getPlayer:()=>hero},cast,log:{step:()=>step}});
  gather.begin(step);for(let t=0;t<360;t++){gather.update(1/30);for(const one of cast)one.visual.step(1/30);}gather.line(line);
  const F=gather.cameraFocus,away=camera.radius*Math.sin(camera.beta),ex=F.x+away*Math.cos(camera.alpha),ez=F.z+away*Math.sin(camera.alpha),[a,b]=['chief','halian'].map(id=>cast.find(one=>one.npc.id===id).visual.position),turn=p=>Math.atan2(p.x-ex,p.z-ez),apart=Math.abs(wrap(turn(a)-turn(b)))*Math.hypot(a.x-ex,a.z-ez);
  assert.ok(apart>.38,`with her at ${x},${z}: ${apart.toFixed(2)} m beside him in the picture`);assert.ok(Math.hypot(b.x-ex,b.z-ez)>1,'and the eye is not in him');
 }
});
