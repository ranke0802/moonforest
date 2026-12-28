// The faces on the rolling wagon stand still on the screen (user 2026-12-28, on his phone: "성녀 마차씬에서 매우 떨림"). The lens went round the head of the frame before: with the frame times of his own record (S23,
// 6161e6b4, seconds 819 to 849) her face jumped 33 pixels of his 1080, the coachman 68, the wagon behind them 93. Real body, real stage, those very times.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {Vector3} from '@babylonjs/core';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {jolt} from '../src/v03/wagon-rig.js';
import {bareCast} from './helpers/cast-rig.js';
import {bareStage} from './helpers/party-stage.js';
import {passTime,useFrameClock} from './helpers/chapter2-fixture.js';

const TIMES=[33.6,32.3,34.2,33.8,36.2,38.1,31.5,32,36.2,31.4,29.9,33.3,31.5,37.8,35.7,33.3,25,41.7,33.3,33.3,42,25,33.3,33.3,41.7,25,33.3,52,33.3,25,33.3,33.3,33.3,47,25,33.3,57,33.3,41.7,33.3,76,33.3,50,41.7,98,33.3,58,41.7,33.3,33.3];
const YAW=-2.078,FX=Math.sin(YAW),FZ=Math.cos(YAW),H=1080,W=2340,F=H/2/Math.tan(.4);
async function stage(t){
 const warn=console.warn;console.warn=(...a)=>{if(!/fetch failed|not implemented/.test(String(a[1]??a[0])))warn(...a);};
 const {scene}=bareStage(t),{document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),camera=scene.activeCamera,world={scene,camera,mapId:'great-plains',terrain:{heightAt:(x,z)=>1.2+.12*Math.sin(x*.31)+.09*Math.sin(z*.27+1)},shadows:null,lighting:null};let act=null;
 const body=createPartyBody({world,id:'apprentice-elena',height:1.6,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();const bodies=new Map([['elena',body]]),restore=useFrameClock(),man={x:0,y:0,z:0},at={x:0,y:0,z:0,yaw:YAW,along:0};let beat=0;
 const carriage={at,seat:{feet:[0,.94,1.34]},ready:true,settled:async()=>{},begin(from){this.roll(from,0,0);return true;},end(){},driver:{npc:{id:'driver'},visual:{look(){},eyes(out){out.x=man.x;out.y=man.y+.88;out.z=man.z;return true;}}},
  roll(a,speed,dt){beat+=dt;at.along=a;at.x=-78.4-FX*a;at.z=-29.4-FZ*a;at.y=world.terrain.heightAt(at.x,at.z);man.x=at.x+FX*1.34+FZ*.33;man.z=at.z+FZ*1.34-FX*.33;man.y=at.y+.94+jolt(beat,speed);return at;}};
 const director=createStageDirector({doc:document,carriage:()=>carriage,member:()=>null,api:{world,input:{setSuspended(){}},getPlayer:()=>({position:new Vector3(),rotation:{y:0}}),forwardYaw:()=>0},party:{on:true,active:'elena',body:n=>bodies.get(n)??null,stage:v=>{act=v;}}});
 t.after(()=>{restore();director.dispose();body.dispose();console.warn=warn;});
 const frame=async ms=>{passTime(ms);const dt=Math.min(.1,ms/1000);director.update(dt);act?.draw(dt,bodies);body.live(dt);await new Promise(resolve=>setImmediate(resolve));};
 let up=false;void director.open({set:'ride',cam:'lap',e:{look:'driver'}}).then(()=>{up=true;});for(let i=0;i<900&&!up;i++)await frame(33);assert.ok(director.active);
 const head=body.root.getDescendants(false).find(n=>n.name.endsWith('mixamorig:Head')),dir=new Vector3(),right=new Vector3(),over=new Vector3(),d=new Vector3();
 const project=p=>{const c=director.cameraFocus,r=camera.radius,s=Math.sin(camera.beta),x=Math.cos(camera.alpha)*s,y=Math.cos(camera.beta),z=Math.sin(camera.alpha)*s;dir.set(-x,-y,-z);Vector3.CrossToRef(dir,Vector3.UpReadOnly,right);right.normalize();Vector3.CrossToRef(right,dir,over);d.set(p.x-c.x-r*x,p.y-c.y-r*y,p.z-c.z-r*z);const deep=Vector3.Dot(d,dir);return deep<.05?null:[W/2+F*Vector3.Dot(d,right)/deep,H/2-F*Vector3.Dot(d,over)/deep];};
 return {director,frame,look:()=>{head.computeWorldMatrix(true);return {face:project(head.getAbsolutePosition()),man:project({x:man.x,y:man.y+.8,z:man.z}),wagon:project({x:at.x+FX*1.1+FZ*.6,y:at.y+1.9,z:at.z+FZ*1.1-FX*.6})};}};
}
// How far each stands off the straight way between where it was a frame before and a frame after, in pixels: the 95th of a hundred.
function off(rows,times){const out=[];for(let i=1;i<rows.length-1;i++){const [a,b,c]=[rows[i-1],rows[i],rows[i+1]];if(!a||!b||!c||Math.abs(b[0]-W/2)>W*.75||Math.abs(b[1]-H/2)>H)continue;const u=(times[i]-times[i-1])/(times[i+1]-times[i-1]);out.push(Math.hypot(b[0]-a[0]-(c[0]-a[0])*u,b[1]-a[1]-(c[1]-a[1])*u));}out.sort((x,y)=>x-y);return out.length?out[Math.floor(out.length*.95)]:0;}
test('at the uneven pace of his phone nobody trembles in any shot of the ride: her face, the coachman, the wagon',async t=>{
 const s=await stage(t),told=[];
 for(const [cam,cue] of [['lap',{}],['bed',{e:{look:'driver'}}],['within',{}],['driver',{}],['pass',{e:{look:'driver'}}],['trees',{e:{look:'out'}}],['bed2',{e:{look:'out'}}],['driver2',{}],['bed3',{e:{look:'driver'}}],['limp',{halt:1,e:{look:'out'}}],['stop',{}]]){
  s.director.cue({cam,...cue});const rows={face:[],man:[],wagon:[]},times=[];let clock=0;
  for(let i=0;i<110;i++){const ms=TIMES[i%TIMES.length];await s.frame(ms);clock+=ms;if(i<12)continue;times.push(clock);const now=s.look();for(const key in rows)rows[key].push(now[key]);}
  const now=Object.fromEntries(Object.entries(rows).map(([key,list])=>[key,off(list,times)]));told.push(`${cam} ${Object.values(now).map(v=>v.toFixed(1)).join('/')}`);
  for(const [key,px] of Object.entries(now))assert.ok(px<1.2,`${cam}: ${key} ${px.toFixed(1)} px`);
 }
 t.diagnostic('px off its way, face/coachman/wagon: '+told.join(', '));
});
test('what the road does to them is slow, small and round, and is gone as the wagon stops',()=>{
 let last=null,least=9,most=-9,corner=0,step=null;for(let i=0;i<3000;i++){const y=jolt(i/60);least=Math.min(least,y);most=Math.max(most,y);if(last!==null){if(step!==null)corner=Math.max(corner,Math.abs(y-last-step));step=y-last;}last=y;}
 assert.ok(most-least>.006&&most-least<.016,`${(most-least)*1000} mm`);assert.ok(corner<2e-5,'no corner in it (the bounce before it had one of 3e-3): '+corner);assert.equal(jolt(3.2,0),0);
});
