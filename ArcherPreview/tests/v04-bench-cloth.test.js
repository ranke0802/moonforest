// The first scene of chapter 2 on his phone (user 2026-12-26: "마차씬에서 성녀 팔쪽 천이 엄청 부들부들 떨림. 갑자기 원화 나오는게 좀 위화감드네"): the cuff that lies on her bag was thrown 3 cm to and
// fro every frame; the skirt hung through the bench; a painting cut into the ride. The real body on the real stage, at the uneven pace of a phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {Vector3} from '@babylonjs/core';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {createGallery} from '../src/v03/gallery.js';
import {bareCast} from './helpers/cast-rig.js';
import {bareStage} from './helpers/party-stage.js';
import {passTime,useFrameClock} from './helpers/chapter2-fixture.js';

const YAW=-2.4,GROUND=3.2,BENCH={top:1.36,wall:1.13,front:1.59};
async function ride(t){
 const warn=console.warn;console.warn=(...a)=>{if(!/fetch failed|not implemented/.test(String(a[1]??a[0])))warn(...a);};t.after(()=>{console.warn=warn;});
 const {scene}=bareStage(t),{document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),camera=scene.activeCamera,world={scene,camera,mapId:'great-plains',terrain:{heightAt:()=>0},shadows:null,lighting:null};let act=null;
 const body=createPartyBody({world,id:'apprentice-elena',height:1.6,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();const bodies=new Map([['elena',body]]),restore=useFrameClock();
 // far from the middle of the map, and rolling
 const at={x:0,y:GROUND,z:0,yaw:YAW,along:0},carriage={at,seat:{feet:[0,.94,1.34]},ready:true,settled:async()=>{},begin(from){this.roll(from);return true;},roll(a){at.along=a;at.x=-81.2-Math.sin(YAW)*a;at.z=-28.4-Math.cos(YAW)*a;return at;},end(){},driver:null};
 const director=createStageDirector({doc:document,carriage:()=>carriage,member:()=>null,api:{world,input:{setSuspended(){}},getPlayer:()=>({position:new Vector3(),rotation:{y:0}}),forwardYaw:()=>0},party:{on:true,active:'elena',body:name=>bodies.get(name)??null,stage:value=>{act=value;}}});
 t.after(()=>{restore();director.dispose();body.dispose();});
 const frame=async ms=>{passTime(ms);director.update(ms/1000);const f=director.cameraFocus;if(f){camera.target.set(f.x,f.y,f.z);camera.getViewMatrix(true);}act?.draw(ms/1000,bodies);body.live(ms/1000);await new Promise(resolve=>setImmediate(resolve));};
 let up=false;void director.open({set:'ride',cam:'bed',e:{look:'driver'}}).then(()=>{up=true;});for(let i=0;i<900&&!up;i++)await frame(33);assert.ok(director.active);for(let i=0;i<70;i++)await frame(17);
 const mesh=body.record.encounter.asset.meshes.find(m=>m.skeleton&&/primitive1/.test(m.name)),names=mesh.skeleton.bones.map(b=>b.name.replace(/^.*mixamorig:/,'')),X=mesh.getVerticesData('position'),J=mesh.getVerticesData('matricesIndices'),W=mesh.getVerticesData('matricesWeights'),still=mesh.skeleton.bones.map(b=>b.getAbsoluteInverseBindMatrix());
 const of=(re,most=.5)=>{const out=[];for(let i=0;i<X.length/3;i++){let s=0;for(let k=0;k<4;k++)if(re.test(names[J[i*4+k]]))s+=W[i*4+k];if(s>most)out.push(i);}return out;};
 // Corners where they stand, seen from her place on the wagon: [right, up, ahead].
 const M=new Float32Array(16),place=list=>{const used=new Map();return list.map(i=>{let x=0,y=0,z=0;for(let k=0;k<4;k++){const w=W[i*4+k];if(!w)continue;const b=J[i*4+k];let m=used.get(b);if(!m){const node=mesh.skeleton.bones[b].getTransformNode();node.computeWorldMatrix(true);still[b].multiplyToArray(node.getWorldMatrix(),M,0);used.set(b,m=Float32Array.from(M));}const p=X[i*3],q=X[i*3+1],r=X[i*3+2];x+=w*(p*m[0]+q*m[4]+r*m[8]+m[12]);y+=w*(p*m[1]+q*m[5]+r*m[9]+m[13]);z+=w*(p*m[2]+q*m[6]+r*m[10]+m[14]);}const dx=x-body.place.x,dz=z-body.place.z,s=Math.sin(YAW),c=Math.cos(YAW);return [dx*c-dz*s-.345,y-GROUND,dx*s+dz*c+1.27];});};
 return {body,director,frame,of,place};
}
test('nothing of her sleeves and her cape goes to and fro, whatever the pace',async t=>{
 const s=await ride(t),parts={cuffs:s.of(/^cloth_sv/).filter((_,i)=>i%4===0),cape:s.of(/^drape_/,.3).filter((_,i)=>i%5===0),sleeves:s.of(/^sleeve_u/).filter((_,i)=>i%4===0)};
 for(const steps of [[17],[17,17,33,17,50],[17,17,17,33]])for(const [name,list] of Object.entries(parts)){
  assert.ok(list.length>40,name);const seen=[];for(let i=0;i<90;i++){await s.frame(steps[i%steps.length]);seen.push(s.place(list));}
  // where one step goes one way and the next the other: the smaller of the two, millimetres
  const worst=[];for(let f=2;f<seen.length;f++){let most=0;for(let i=0;i<list.length;i++){const [a,b,c]=[seen[f-2][i],seen[f-1][i],seen[f][i]],u=b.map((v,k)=>v-a[k]),w=c.map((v,k)=>v-b[k]),dot=u[0]*w[0]+u[1]*w[1]+u[2]*w[2];if(dot<0){const l=Math.hypot(...u),r=Math.hypot(...w);most=Math.max(most,Math.min(l,r)*-dot/(l*r||1));}}worst.push(most*1000);}
  worst.sort((a,b)=>a-b);assert.ok(worst[Math.floor(worst.length*.95)]<1.5&&worst.at(-1)<4,`${name} at ${steps}: ${worst[Math.floor(worst.length*.95)].toFixed(1)}, ${worst.at(-1).toFixed(1)} mm`);
 }
});
test('her skirt lies on the bench and hangs before it, not through its boards nor the wall behind her; on her feet it is whole again',async t=>{
 const s=await ride(t),list=s.of(/^cloth_sk/,.6),now=s.place(list),through=now.filter(([x,y,z])=>z<BENCH.wall-.005||z<BENCH.front-.03&&y<BENCH.top-.04).length;
 assert.ok(list.length>5000);assert.ok(through<list.length*.02,'corners in the wood: '+through);
 const skirt=s.body.record.cloth.skirt;assert.ok(skirt.strips[4].a.scaling.x<.5);s.director.end();s.body.show(true);s.body.play('Idle_Stand',{cut:true});for(let i=0;i<3;i++){s.body.pose(1/30);s.body.live(1/30);}for(const strip of skirt.strips)assert.equal(strip.a.scaling.x,1);
});
test('the ride is told in the world to its last word; it is a page of the gallery',()=>{
 const journal=elenaJournal('ko'),lines=journal.DIALOGUES['c2-wagon'];assert.ok(lines.length>=9);for(const line of lines)assert.equal(line.illustration,undefined,line.text);
 const line=lines.find(one=>/다음 봄에는/.test(one.text));assert.equal(line.cue.cam,'bed2');assert.equal(line.who,'엘레나');
 const store=new Map([['v03-gallery-v1:scene:c2-wagon','1']]),storage={getItem:key=>store.get(key)??null,setItem(){}},gallery=createGallery({slot:1,journey:storage,index:()=>[{slot:1,used:true}],inspectSlot:()=>storage});
 const row=gallery.sections({QUESTS:[]},journal).find(one=>one.id==='scenes').entries.find(one=>/spring-wagon|c2-wagon/.test(String(one.image)));assert.ok(row,'the wagon under the blossoms');
});
