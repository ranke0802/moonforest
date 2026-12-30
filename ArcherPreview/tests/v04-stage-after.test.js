// A told picture after another one. As a set goes up its people still have their marks of the picture before (stage-director.js begin: the play opens, then they are stood): whatever a play lays, hangs or puts down by them at that moment lies
// where they were. The linen of c2-fall hung over the stone he had lain on, over nobody, and no test saw it, for each of them had opened the set by itself, when nobody had an old mark (photo and main, 2026-12-30).
// Here every set that has a play goes up twice: by itself, and after a picture in which all its people stood somewhere else. What the play has made lies in both in the same place.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {Vector3} from '@babylonjs/core';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {AWAY} from '../src/v03/look/away.js';
import {bareCast} from './helpers/cast-rig.js';
import {bareStage} from './helpers/party-stage.js';
import {passTime,useFrameClock} from './helpers/chapter2-fixture.js';

// (the sets are fetched in real time, the story's own waits run on the clock of the frames)
const later=setTimeout,rest=ms=>new Promise(done=>later(done,ms));
// On wheels, or on the ground of the plains itself: the wagon and the wolf are placed as they are wanted (v04-wagon-ride, v04-stage-act4b); the stream and the hall stand by themselves.
const APART=new Set(['watch','stream','hall']);
const ELSEWHERE=people=>Object.fromEntries(Object.keys(people).map((role,i)=>[role,[-3.1+i*1.3,2.4-i*.9,70+i*35]]));
// One stage for all of them: two bodies, the others only as marks that can be stood somewhere.
const names=Object.keys(STAGE_SETS).filter(id=>STAGE_SETS[id].play&&!STAGE_SETS[id].ride&&!APART.has(id));
async function stage(t){
 const warn=console.warn,restore=useFrameClock();console.warn=(...a)=>{if(!/fetch failed|not implemented|dark behind|Failed to|in the picture/.test(a.map(String).join(' ')))warn(...a);};
 const sets={...STAGE_SETS};for(const id of names)sets['before '+id]={at:{x:-24,z:18},yaw:.7,side:1,people:ELSEWHERE(STAGE_SETS[id].people),look:{},cam:'wide',cams:{wide:{eye:[0,-6,1.6],aim:[0,0,1.1]}}};
 /* and one that puts a stack of wood of the map away */sets.away={at:{x:4,z:-3},yaw:0,side:1,hide:['a-stack','no-such-thing'],people:{e:[0,0,0]},look:{},cam:'wide',cams:{wide:{eye:[0,-6,1.6],aim:[0,0,1.1]}}};
 const {scene,engine}=bareStage(t),{document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),sky={material:{setVector3(){}}},world={scene,camera:scene.activeCamera,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null,sky,v03Remaster:{setHour(){}}},bodies=new Map(),others=new Map();let act=null;
 for(const [name,id,height] of [['elena','apprentice-elena',1.6],['joachim','joachim',1.8]]){const body=createPartyBody({world,id,height,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();bodies.set(name,body);}
 const member=name=>{if(!others.has(name)){const visual={height:1.75,position:null,settled:Promise.resolve(),place(x,y,z,yaw){visual.position={x,y,z,yaw};},roam(){},talk(){},gesture(){},hold(){},face(){},veil(){}};others.set(name,{npc:{id:name},visual});}return others.get(name);};
 const director=createStageDirector({doc:document,sets,member,api:{world,input:{setSuspended(){}},getPlayer:()=>({position:new Vector3(),rotation:{y:0}}),forwardYaw:()=>0},party:{on:true,active:'elena',body:name=>bodies.get(name)??null,stage:value=>{act=value;}}});
 const frame=async(dt=1/30)=>{passTime(dt*1000);director.update(dt);const f=director.cameraFocus;if(f){world.camera.target.set(f.x,f.y,f.z);world.camera.getViewMatrix(true);}act?.draw(dt,bodies);for(const body of bodies.values())body.live(dt);scene.onBeforeRenderObservable.notifyObservers(scene);await new Promise(done=>setImmediate(done));};
 const up=async cue=>{let open=false;if(director.active)director.line({cue});else void director.open(cue).then(()=>{open=true;});/* what it brings with it is read from the disk first, in real time; what never comes here it gives up after its twelve seconds */for(let i=0;i<2000&&(director.inspect().set!==cue.set||!open&&!director.active);i++){await frame(i<900?1/600:1/30);if(i%8===7)await rest(4);}assert.equal(director.inspect().set,cue.set,'up: '+cue.set);};
 t.after(()=>{director.dispose();for(const body of bodies.values())body.dispose();scene.dispose();engine.dispose();console.warn=warn;restore();});return {scene,world,director,up,frame};
}
// What stands in the picture and is nobody's own: made by a play, or by a thing of its.
const made=scene=>{const rows=[];for(const mesh of scene.meshes){if(!/^v04-/.test(mesh.name)||/outline|ink/.test(mesh.name)||!mesh.getTotalVertices?.()||!mesh.isEnabled())continue;const P=mesh.getVerticesData('position');if(!P)continue;const m=mesh.computeWorldMatrix(true).m;let x=0,y=0,z=0,n=0;for(let i=0;i<P.length;i+=3){const a=P[i],b=P[i+1],c=P[i+2];if(b<-40)continue;x+=a*m[0]+b*m[4]+c*m[8]+m[12];y+=a*m[1]+b*m[5]+c*m[9]+m[13];z+=a*m[2]+b*m[6]+c*m[10]+m[14];n++;}if(n)rows.push({name:mesh.name,at:[x/n,y/n,z/n]});}return rows.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);};
test('there are sets with something laid, hung or put down in them',()=>{assert.ok(names.length>=20,names.join(' '));});
test('what a play lays, hangs or puts down lies in the same place, whoever stood where in the picture before',async t=>{
 const s=await stage(t);
 for(const id of names)await t.test(id,async t=>{
  const got=[],cam=STAGE_SETS[id].cam??Object.keys(STAGE_SETS[id].cams??{})[0]??'wide';
  for(const later of [false,true]){if(later){await s.up({set:'before '+id,cam:'wide'});for(let i=0;i<6;i++)await s.frame();}await s.up({set:id,cam});for(let i=0;i<12;i++)await s.frame();got.push(made(s.scene));s.director.end();for(let i=0;i<3;i++)await s.frame();}
  const [alone,then]=got;t.diagnostic(`${alone.length} things: ${[...new Set(alone.map(row=>row.name))].join(' ')}`);assert.deepEqual(then.map(row=>row.name),alone.map(row=>row.name));
  for(const [i,row] of alone.entries()){const d=Math.hypot(...row.at.map((v,k)=>v-then[i].at[k]));assert.ok(d<.15,`${row.name} lies ${d.toFixed(2)} m away from where it belongs`);}
 });
 await t.test('a thing of the map that is put away is not seen, nor the dark earth at its foot; both are back with the picture',async()=>{
  const stack={placement:{id:'a-stack',x:6,z:-1,colliderRadius:1.05},meshes:[{layerMask:3},{layerMask:0}]};s.world.villageRenderRecords=[stack];await s.up({set:'away',cam:'wide'});for(let i=0;i<4;i++)await s.frame();
  assert.deepEqual(stack.meshes.map(m=>m.layerMask),[0,0]);assert.equal(AWAY.count,1,'once, however often it is looked for');assert.deepEqual([AWAY.spots[0],AWAY.spots[2],+AWAY.spots[3].toFixed(2),AWAY.share[0]],[6,-1,1.05,0]);
  s.director.end();await s.frame();assert.deepEqual(stack.meshes.map(m=>m.layerMask),[3,0]);assert.equal(AWAY.count,0);
 });
});
