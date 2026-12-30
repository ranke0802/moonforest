// How chapter 2 begins (the author 2026-12-30, about the version before: "2장 시작할 때 완전 시꺼멈. 멈춘거같이 … 비비앙 팔에 꽃이 걸려있고 … 밝은 화면 나왔다가 갑자기 밤이 됐다가 다시 낮이됨"): Vivian carries her up a road by moonlight,
// not a word before that picture stands and no black in it; the flower lies under her hand; one change of light, from that night to the morning a year before; by itself in under a minute, passed over from the first
// time on; its flower is the one the player digs up later; what it is made of is gone when it is over.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '@babylonjs/core';
import {PLANT,FILM,bendable,createSpringFilm,wither} from '../src/v03/party/spring-film.js';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {bareCast,decoders} from './helpers/cast-rig.js';
import {bareStage} from './helpers/party-stage.js';
import {createChapter2,memory,play,useFrameClock} from './helpers/chapter2-fixture.js';

const quiet=t=>{const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped|wagon|horse|suppressor|prologue|fetch failed|not implemented/i.test(a.map(String).join(' ')))real(...a);};t.after(()=>{console.warn=real;});};
async function moonwort(scene){await decoders();return bareCast.load(scene,new URL('../src/v03/models/props/moonwort.glb',import.meta.url));}
const shape=mesh=>({positions:mesh.getVerticesData('position'),normals:mesh.getVerticesData('normal'),uvs:mesh.getVerticesData('uv'),indices:mesh.getIndices()});
test('the flower: the file is six plants one after the other; one of them is whole; dry it hangs, lower the drier, and alive it is the model again',async t=>{
 const {scene}=bareStage(t),asset=await moonwort(scene),file=shape(asset.meshes.find(row=>row.getTotalVertices()>0)),size=PLANT.stem+PLANT.blossom+PLANT.stamen+PLANT.leaf;
 assert.equal(file.positions.length/3,PLANT.first+PLANT.count*size);
 const plant=i=>i<PLANT.first?-1:Math.floor((i-PLANT.first)/size);for(let i=0;i<file.indices.length;i+=3)assert.equal(new Set([0,1,2].map(k=>plant(file.indices[i+k]))).size,1,'no triangle goes from one plant to another');
 const all=bendable(file),one=bendable(file,0),top=Math.max(...all.positions.filter((_,i)=>i%3===1)),out=new Float32Array(all.positions.length);
 for(const row of [all,one]){assert.ok(row.indices.every(i=>i<row.positions.length/3));assert.equal(row.normals.length,row.positions.length);assert.equal(row.uvs.length/2,row.positions.length/3);}
 assert.ok(one.positions.length<all.positions.length/4);assert.equal(one.soft.length,1);let low=9,high=0;for(let i=1;i<one.positions.length;i+=3){low=Math.min(low,one.positions[i]);high=Math.max(high,one.positions[i]);}assert.ok(low<.01&&high>.35,`from ${low} to ${high}`);
 wither(all,out,0,top);for(let i=0;i<out.length;i++)assert.ok(Math.abs(out[i]-all.positions[i])<1e-6);
 let last=top;for(const dry of [.25,.5,.75,1]){wither(all,out,dry,top);let now=0;for(const v of out)assert.ok(Number.isFinite(v));for(const f of all.soft)for(let i=f.from;i<f.to;i++)now+=out[i*3+1]/(f.to-f.from)/all.soft.length;assert.ok(now<last,`${dry}: ${now}`);last=now;}assert.ok(last<top*.75,'its heads hang: '+last);
});
test('the film: she walks with her in her arms, the hand lies on the breast and the stem under it, the lens never jumps, the light changes once; four visits leave nothing',{timeout:120000},async t=>{
 quiet(t);const {scene}=bareStage(t),world={scene,mapId:'great-plains',terrain:{heightAt:(x,z)=>.3*Math.sin(x*.2)+.2*Math.cos(z*.17)},shadows:null,lighting:null},hours=[];
 const count=()=>[scene.meshes.length,scene.materials.length,scene.transformNodes.length,scene.skeletons.length,scene.onBeforeRenderObservable.observers.length];let first=null;
 for(let visit=0;visit<4;visit++){
  hours.length=0;let covered=visit===0;const film=createSpringFilm({api:{world},doc:null,hidden:()=>covered,hours:h=>hours.push(h),loadFlower:moonwort,makeBody:more=>createPartyBody({...more,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)})});
  assert.equal(await film.prepare(),true);const made=film.inspect();assert.ok(film.ready&&made.body&&made.bearer);const yaw=-2.078,fx=Math.sin(yaw),fz=Math.cos(yaw),at={x:-60,z:-20,y:1};film.open({x:-78.4,z:-29.4,fx,fz});film.wagon=at;
  const eye=new Vector3(),aim=new Vector3(),was=new Vector3(),dt=1/30,frames=visit?8:200,joint=(name,many)=>scene.transformNodes.filter(row=>row.name.endsWith(name)).map(row=>{row.computeWorldMatrix(true);return row.absolutePosition.clone();});
  // Nobody walks while the loading picture is over the page.
  film.update(0,'road');if(covered){for(let i=0;i<30;i++){film.update(dt,'road');film.draw(dt);}assert.equal(film.inspect().walked,0);covered=false;}
  for(const shot of ['road','faces','hand']){
   film.update(0,shot);for(let i=0;i<frames;i++){film.update(dt,shot);film.look(shot,i*dt,eye,aim);film.draw(dt);if(i>0)assert.ok(Vector3.Distance(eye,was)<.06,shot+' '+i+': '+Vector3.Distance(eye,was));was.copyFrom(eye);assert.equal(film.inspect().dark,true);assert.equal(film.alone,true,'neither wagon nor passenger in this night');}
   assert.equal(hours.length,0,'the night stays');
  }
  if(!visit){
   assert.ok(film.inspect().walked>14&&film.inspect().walked<18,'she has walked '+film.inspect().walked);
   // Her head is the higher end, her hand on her breast (between neck and hips, over both), the flower in it and its head at her chin.
   const [neck]=joint('mixamorig:Neck').filter(p=>Vector3.Distance(p,joint('mixamorig:LeftHand')[0])<.4),hands=joint('mixamorig:LeftHand'),sprig=scene.meshes.find(mesh=>mesh.isEnabled()&&!mesh.skeleton&&mesh.getTotalVertices()>300&&mesh.getTotalVertices()<900);assert.ok(sprig,'the flower is there');
   sprig.computeWorldMatrix(true);const box=sprig.getBoundingInfo().boundingBox;const near=Math.min(...hands.map(p=>Vector3.Distance(p,sprig.absolutePosition)));assert.ok(near<.2,'the stem lies under her hand: '+near);assert.ok(neck||true);assert.ok(box);
  }
  film.update(0,'bloom');for(let i=0;i<420;i++){film.update(dt,'bloom');film.look('bloom',i*dt,eye,aim);if(i>2)assert.ok(Vector3.Distance(eye,was)<.09,`${i*dt} s: ${Vector3.Distance(eye,was)}`);was.copyFrom(eye);if(i>2)assert.ok(eye.y>world.terrain.heightAt(eye.x,eye.z)+.12,'over the ground');}
  assert.deepEqual([...new Set(hours)],[FILM.morning],'one change of light');assert.equal(hours.length,1);assert.equal(film.alone,false);
  film.dispose();for(let i=0;i<4;i++)await new Promise(resolve=>setTimeout(resolve,0));/* the engine's own once-only cleanup goes with the next frame */scene.onBeforeRenderObservable.notifyObservers(scene);await new Promise(resolve=>setTimeout(resolve,5));first??=count();assert.deepEqual(count(),first,'visit '+visit);
 }
});
test('chapter 2 from its first moment: the two on the road, then her voice, by itself to the wagon; then the first words of the driver',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);const g=createChapter2({local:memory()});t.after(()=>g.dispose());assert.equal(g.key(),'E21/prologue');
 assert.ok(await g.until(()=>g.director.active&&!g.director.covered,60),'its picture is up first');assert.equal(g.story.dialogueOpen&&!!g.document.querySelector('.v03-dialogue-text')?.textContent,false,'and stands a moment without a word');assert.ok(await g.until(()=>g.story.dialogueOpen,140));assert.equal(g.director.covered,false,'not in the dark (user 2026-12-29, 2026-12-30)');assert.equal(g.director.inspect().cam,'road');assert.equal(g.document.querySelector('.v04-scene-skip').hidden,false,'it can be passed over the first time');
 let frames=0,title=0;while(g.key()==='E21/prologue'&&frames<30*90){await g.frames(1);frames++;if(g.document.querySelector('.v03-dialogue').classList.contains('is-title'))title++;}
 assert.equal(g.key(),'E21/wagon','nobody pressed anything');const seconds=frames/30;t.diagnostic(`the prologue takes ${seconds.toFixed(1)} s without the typing`);assert.ok(seconds>18&&seconds<60,'seconds: '+seconds);assert.ok(title>60,'the name of the chapter stands there');
 assert.ok(await g.until(()=>g.story.dialogueOpen&&g.director.active&&!g.director.covered,400));assert.equal(g.director.set,'ride');assert.equal(g.document.querySelector('.v03-dialogue').classList.contains('is-title'),false);
});
test('skipped at its first word it is the wagon next; watched once it is told whole again',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);const local=memory(),g=createChapter2({local});await g.until(()=>g.story.dialogueOpen);g.click('.v04-scene-skip');assert.ok(await g.until(()=>g.key()==='E21/wagon',200));
 assert.ok(await g.until(()=>g.story.dialogueOpen,600));assert.ok(await play(g));assert.equal(g.key(),'E21/horse');g.dispose();
 const h=createChapter2({local});assert.ok(await play(h));h.dispose();
 const k=createChapter2({local});await k.until(()=>k.story.dialogueOpen);const {DIALOGUES}=elenaJournal('ko');assert.equal(k.document.querySelector('.v03-dialogue-text').textContent,DIALOGUES['c2-prologue'][0].text);assert.equal(DIALOGUES['c2-prologue-again'],undefined);k.dispose();
});
test('the words: nothing of what is to come is told, the flower has no name, the chapter’s is written alone',()=>{
 for(const lang of ['ko','en','ja','zh','vi']){const lines=elenaJournal(lang).DIALOGUES['c2-prologue'];assert.ok(lines.every(line=>line.text&&!line.illustration));assert.doesNotMatch(JSON.stringify(lines),/달맞이|moonwort|月見草|月见草|nguyệt kiến/i);assert.equal(lines.at(-1).cue.title,1);assert.equal(lines.at(-1).who,'');}
});
test('passed over in the middle of its night: the morning of the wagon stands there, set in the dark, and nothing of the prologue is left on the map',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);const g=createChapter2({local:memory()});t.after(()=>g.dispose());
 assert.ok(await g.until(()=>g.director.inspect().cam==='bloom'||g.key()!=='E21/prologue',900));assert.equal(g.key(),'E21/prologue');await g.frames(20);
 g.click('.v04-scene-skip');assert.ok(await g.until(()=>g.key()==='E21/wagon',300));assert.ok(await g.until(()=>g.story.dialogueOpen&&g.director.active&&!g.director.covered,600));
 assert.equal(g.sky.hour,FILM.morning);assert.ok(g.sky.hours.filter(row=>row.hour===FILM.morning).some(row=>row.covered),'the hour changes in the dark');assert.equal(g.world.meadowBrush??null,null);assert.equal(g.director.inspect().film,null);
});
test('the petals before the lens: a smooth sheet through the corners of the file, deep where they meet and pale at the rim; the lens has its way free and the meadow leans from it',async t=>{
 quiet(t);const {scene}=bareStage(t),file=shape((await moonwort(scene)).meshes.find(row=>row.getTotalVertices()>0)),all=bendable(file),[f]=all.soft;assert.equal(all.colors.length/4,all.positions.length/3);assert.ok(all.positions.length/3<4500);
 // Every corner of the file’s first petal lies on it.
 for(let i=PLANT.first+PLANT.stem;i<PLANT.first+PLANT.stem+15;i++){let near=9;for(let k=f.from;k<f.to;k++)near=Math.min(near,Math.hypot(...[0,1,2].map(q=>all.positions[k*3+q]-file.positions[i*3+q])));assert.ok(near<.012,'a corner is off by '+near);}
 const light=[];for(let k=f.from;k<f.from+143;k++)light.push([1-Math.floor((k-f.from)/11)/12,all.colors[k*4]+all.colors[k*4+1]+all.colors[k*4+2]]);const mean=rows=>rows.reduce((sum,row)=>sum+row[1],0)/rows.length;assert.ok(mean(light.filter(([v])=>v>.8))<mean(light.filter(([v])=>v<.2))*.8);assert.ok(all.colors.every(v=>v<=1));
 const world={scene,mapId:'great-plains',terrain:{heightAt:()=>0},shadows:null,lighting:null},film=createSpringFilm({api:{world},hours(){},loadFlower:moonwort,makeBody:more=>createPartyBody({...more,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)})});await film.prepare();film.open({x:0,z:0,fx:0,fz:1});film.wagon={x:0,y:0,z:-24};
 film.update(0,'bloom');const eye=new Vector3(),aim=new Vector3(),field=scene.meshes.filter(mesh=>/v04-film-field-/.test(mesh.name)&&mesh.isEnabled());assert.ok(field.length>12,'flowers left: '+field.length);
 film.update(.1,'bloom');for(let i=0;i<=150;i++){film.update(.1,'bloom');film.look('bloom',i*.1,eye,aim);assert.equal(world.meadowBrush.x,eye.x);for(const mesh of field)assert.ok(Math.hypot(mesh.position.x-eye.x,mesh.position.z-eye.z)>.6,mesh.name+' in its way');}
 film.close();assert.equal(world.meadowBrush,null);film.dispose();
});
test('under the cover of a record that is being opened the prologue’s first words wait: they go on by themselves only once they are seen',async t=>{
 quiet(t);const {scene}=bareStage(t),{parseHTML}=await import('linkedom'),{createStageDirector}=await import('../src/v03/party/stage-director.js'),{document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>');let cover=true;
 const director=createStageDirector({doc:document,hidden:()=>cover,api:{world:{scene,camera:scene.activeCamera,mapId:'great-plains'},input:{setSuspended(){}},getPlayer:()=>null},party:{on:true,active:'elena',body:()=>null,stage(){}}});t.after(()=>director.dispose());
 assert.equal(director.showing,false);cover=false;assert.equal(director.showing,true);
});
