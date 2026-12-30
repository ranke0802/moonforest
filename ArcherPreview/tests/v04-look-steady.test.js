// Whatever changes with the place changes with every step she takes, never in jumps (author, 2026-12-30: "하늘 이동속도가 너무 빠르고 원경이 깜빡거림"): the air, the far dots and the mountains on the village's road out to its north gate, the
// colour of the air on the forest's last steps to the witch's cave, the bank of the forest's thread of water. And sun and moon come up from behind the land and go down behind it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,Color4,NullEngine,Scene,Vector3} from '@babylonjs/core';
import '../src/babylon-side-effects.js';
import {createV03Remaster,moonDirectionForHour,sampleDayPalette,sunDirectionForHour} from '../src/v03/remaster-theme.js';
import {createSkyLight} from '../src/v03/look/sky-light.js';
import {disposeLook,setupLook} from '../src/v03/look/options.js';
import {plainsRenderRange} from '../src/plains-view-distance.js';
import {THREAD} from '../src/v03/look/water-part.js';

const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};},colours={setColor3(){},setFloat(){},setVector2(){},setVector3(){},setVector4(){},_colors3:{},_vectors3:{}};
/** She walks a way of `metres` at six metres a second, sixty pictures a second. What every number of light and air does: its whole way and its largest step from one picture to the next. */
function walk(t,{mapId,at,metres,hour,weather,touch=true}){
 setupLook({store:store(),search:''});const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{disposeLook();if(!scene.isDisposed)scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;scene.clearColor=new Color4(0,0,0,1);
 const camera=new ArcRotateCamera('eye',-Math.PI/2,1.3,6,new Vector3(0,1.3,0),scene),world={edition:'moonforest-0.4',gameplayV03:true,mapId,scene,camera,touchDevice:touch,plainsViewDistance:2.4,villageVistaScale:1,sky:{material:{...colours}},mountains:{metadata:{paintedPanorama:true,midgroundMaterial:{...colours}},scaling:{y:.9},material:{...colours}},terrain:{heightAt:()=>.12},lighting:{key:{direction:new Vector3(-.51,-.78,.35)}}};
 const theme=createV03Remaster({world,storage:store(),getWeather:()=>weather});theme.setHour(hour);theme.apply({instantWeather:true});const light=createSkyLight({scene,camera,map:world}),state=scene.metadata.v03Remaster,rows=[],u=light.uniforms;
 for(let i=0,s=0;s<=metres;i++,s=i*.1){
  const [x,z]=at(s);camera.target.set(x,1.3,z);theme.tick(i/60,1/60,{x,y:.12,z},{playing:true});light.update(1/60);const f=scene.fogColor;
  rows.push({fogStart:scene.fogStart,fogEnd:scene.fogEnd,dotsStart:state.farClipStart,dotsEnd:state.farClipEnd,mountains:world.mountains.scaling.y,fogR:f.r,fogG:f.g,fogB:f.b,farR:u.lkFar.x**(1/2.2),farG:u.lkFar.y**(1/2.2),farB:u.lkFar.z**(1/2.2),thick:u.lkFar.w,glowR:u.lkGlow.x**(1/2.2),glowB:u.lkGlow.z**(1/2.2),sunR:u.lkSun.x**(1/2.2),sunB:u.lkSun.z**(1/2.2),skyR:Math.max(0,u.lkSkyA.x)**(1/2.2),skyB:Math.max(0,u.lkSkyA.z)**(1/2.2),clouds:u.lkCloud.w,cells:plainsRenderRange(world,touch).cellCull});
 }
 const out={};for(const k of Object.keys(rows[0])){let step=0,low=Infinity,high=-Infinity;for(let i=0;i<rows.length;i++){const v=rows[i][k];assert.ok(Number.isFinite(v),k);low=Math.min(low,v);high=Math.max(high,v);if(i>0)step=Math.max(step,Math.abs(v-rows[i-1][k]));}out[k]={way:high-low,step,from:rows[0][k],to:rows.at(-1)[k]};}
 theme.dispose?.();light.dispose();return out;
}
const DISTANCES=['fogStart','fogEnd','dotsStart','dotsEnd','mountains','clouds','thick'],TONES=['fogR','fogG','fogB','farR','farG','farB','glowR','glowB','sunR','sunB','skyR','skyB'];
/** No number makes more than a sixtieth of its way in one picture (as fast as an even ease over thirty metres goes at its middle, and a little), no colour more than a shade and a half of a screen. */
function steady(seen,where){
 for(const k of DISTANCES)assert.ok(seen[k].step<=Math.max(seen[k].way/60,1e-3),`${where}, ${k}: ${seen[k].step.toFixed(4)} in one picture of ${seen[k].way.toFixed(3)} on the whole way`);
 for(const k of TONES)assert.ok(seen[k].step<=1.6/255,`${where}, ${k}: ${(seen[k].step*255).toFixed(2)} shades in one picture`);
}
test('on the village\'s road out to the north gate the air, the far dots and the mountains go with every step',t=>{
 for(const touch of [true,false])for(const [hour,weather] of [[10,'clear'],[23,'clear'],[17.2,'cloudy'],[13,'rain'],[6.6,'fog']]){
  const seen=walk(t,{mapId:'village',at:s=>[.35,20+s],metres:56,hour,weather,touch});steady(seen,`${hour} h, ${weather}, ${touch?'phone':'desk'}`);
  assert.ok(seen.mountains.to>1.099&&Math.abs(seen.mountains.from-.9)<1e-9,'they stand at the gate as high as on the plains');assert.ok(seen.dotsEnd.way>40,'and one sees farther there');
  assert.ok(seen.cells.way>0,'which cells are drawn is still counted in few steps');
 }
 const night=walk(t,{mapId:'village',at:s=>[.35,20+s],metres:56,hour:23,weather:'clear'});assert.ok(night.sunR.way>.01,'the night grows as light as it is out there, on the way and not at the border');
});
test('on the last steps to the witch\'s cave the air turns dark and blue with every step',t=>{
 for(const [hour,weather] of [[10,'clear'],[23,'clear'],[13,'rain']]){
  const seen=walk(t,{mapId:'monster-forest',at:s=>[28-40+s,-43],metres:37,hour,weather});steady(seen,`${hour} h, ${weather}`);
  if(hour===10&&weather==='clear'){assert.ok(seen.fogR.way>.05,'it does turn');assert.ok(seen.farR.way>.03,'and the look\'s own air with it, while she walks, not when the clock moves on');}
 }
});
test('the bank of the forest\'s thread has sunk into the ground before it is no longer drawn',()=>{
 // its stones lie within sixteen metres of its middle
 assert.ok(THREAD.seen-16>=THREAD.ends[1],'nothing of it is left where it goes');assert.ok(THREAD.ends[1]-THREAD.ends[0]>=12,'over a dozen metres of way');
});
test('sun and moon rise from behind the land and set behind it: neither goes out in the open sky',()=>{
 const ease=(a,b,v)=>{const x=Math.max(0,Math.min(1,(v-a)/(b-a)));return x*x*(3-2*x);},high=d=>d[1]/Math.hypot(...d);let last=null;
 for(let h=0;h<=24;h+=1/60){const night=sampleDayPalette(h%24,'great-plains').skyNight,sun=high(sunDirectionForHour(h%24)),moon=high(moonDirectionForHour(h%24)),over=moon<-.9?0:moon>=0?1:ease(.93,1,Math.sqrt(1-moon*moon)),now=[(1-night)*ease(.02,.16,sun),night*over];   // (the very weights of sky.js)
  if(last){assert.ok(Math.abs(now[0]-last[0])<.03,`the sun at ${h.toFixed(2)} h: ${last[0].toFixed(2)} to ${now[0].toFixed(2)}`);assert.ok(Math.abs(now[1]-last[1])<.03,`the moon at ${h.toFixed(2)} h`);}last=now;}
});
