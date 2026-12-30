// Graphics calls that change nothing are left out (src/quiet-gl.js): every draw still finds exactly the state it found before.
import test from 'node:test';
import assert from 'node:assert/strict';
import '@babylonjs/core/Rendering/boundingBoxRenderer.js';
import {Engine,Matrix,MeshBuilder} from '@babylonjs/core';
import {WebGLPipelineContext} from '@babylonjs/core/Engines/WebGL/webGLPipelineContext.js';
import {installQuietGL,quietCalls,setQuietGL} from '../src/quiet-gl.js';
import {setDrawLane} from '../src/draw-lane.js';
import {compareFrames} from './helpers/gl-ledger.js';
import {createYard} from './helpers/ledger-village.js';
import {changesFor,randomFrom} from './helpers/ledger-changes.js';

async function yard(options){
 const own=await createYard(options);assert.ok(installQuietGL(own.engine));setQuietGL(true);
 // The village's question what is hidden: a box drawn without a vertex array, between the picture and the next one (village-occlusion.js).
 const box=MeshBuilder.CreateBox('question',{size:2},own.scene);box.isVisible=false;own.ask=()=>own.scene.getBoundingBoxRenderer().renderOcclusionBoundingBox(box);
 own.scene.onAfterRenderObservable.add(()=>{own.ask();own.ask();});for(let i=0;i<6;i++){own.draw();await new Promise(r=>setTimeout(r,4));}return own;
}
const truth=own=>{setQuietGL(false);try{return own.truth();}finally{setQuietGL(true);}};
const same=(own,what)=>{const seen=own.frame();assert.deepEqual(compareFrames(truth(own),seen),[],what);assert.deepEqual(compareFrames(truth(own),own.frame()),[],what+', the frame after');return seen;};
const calls=(own,work)=>{const a={...own.ledger.calls};work();const b=own.ledger.calls,o={};for(const k in b)if(b[k]!==(a[k]??0))o[k]=b[k]-(a[k]??0);o.all=Object.values(o).reduce((x,y)=>x+y,0);return o;};
const village=await yard();

test('it knows the engine it was written against',()=>{
 // Another version of Babylon: read setMatrix, updateDynamicVertexBuffer, unbindAllAttributes and recordVertexArrayObject again before this number is changed.
 assert.equal(Engine.Version,'9.31.0');assert.equal(WebGLPipelineContext.prototype.setMatrix.name,'setMatrix');assert.equal(installQuietGL(null),null);assert.equal(installQuietGL({webGLVersion:2}),null,'no graphics at all');
});

test('a still picture: the same state with fewer calls',()=>{
 for(const lane of [true,false]){
  setDrawLane(lane);for(let i=0;i<3;i++)village.draw();const quiet=calls(village,()=>village.draw());setQuietGL(false);village.draw();const loud=calls(village,()=>village.draw());setQuietGL(true);
  assert.ok(quiet.all<=loud.all-20,`${quiet.all} of ${loud.all}`);assert.equal((quiet.drawElements??0)+(quiet.drawElementsInstanced??0),loud.drawElements+loud.drawElementsInstanced);
  assert.ok(quiet.uniformMatrix4fv<loud.uniformMatrix4fv);assert.ok((quiet.disableVertexAttribArray??0)<=8,'only the places that are on: '+quiet.disableVertexAttribArray);assert.equal(loud.disableVertexAttribArray>=16,true);
  assert.ok(same(village,'still, lane '+lane).length>20);
 }
 setDrawLane(true);
});

test('a matrix is sent when one number of it differs, and after it was written in another way',()=>{
 const sent=[],pipe=new WebGLPipelineContext();pipe.engine={setMatrices(place,m){if(!place)return false;sent.push([place,...m]);return true;},setArray(){}};pipe._uniforms={world:'w',gone:null};
 const a=Matrix.Translation(1,2,3),b=Matrix.Translation(1,2,3);pipe.setMatrix('world',a);pipe.setMatrix('world',b);pipe.setMatrix('world',a);assert.equal(sent.length,1);
 b.setTranslationFromFloats(1,2,3.0000002);pipe.setMatrix('world',b);assert.equal(sent.length,2);pipe.setMatrix('world',b);assert.equal(sent.length,2);
 pipe.setMatrices('world',Matrix.Identity().asArray());assert.equal(sent.length,3);pipe.setMatrix('world',b);assert.equal(sent.length,4,'what stood there was overwritten');
 pipe.setMatrix('gone',a);pipe.setMatrix('gone',a);assert.equal(sent.length,4,'a program without the place');
 // Turned off and on again while the numbers change: nothing old is believed.
 setQuietGL(false);const c=Matrix.Translation(7,7,7);pipe.setMatrix('world',c);assert.equal(sent.length,5);setQuietGL(true);const d=b.clone();pipe.setMatrix('world',d);assert.equal(sent.length,6);assert.equal(sent.at(-1)[13],1);
});

test('uploads of every size, place and kind leave the same numbers in the buffer',()=>{
 const {engine,ledger}=village,random=randomFrom(5),A=engine.createDynamicVertexBuffer(new Float32Array(1200)),B=engine.createDynamicVertexBuffer(new Float32Array(1200));let kept=0;
 for(let i=0;i<4000;i++){
  const long=random()<.2,n=1+Math.floor(random()*(long?1100:random()<.5?40:300)),data=new Float32Array(n+3).map(()=>Math.floor(random()*2)*(random()<.01?NaN:1)),view=random()<.3?data.subarray(3):data;
  const at=random()<.75?undefined:random()<.5?0:4*Math.floor(random()*60),bytes=random()<.5?undefined:Math.min(view.byteLength,4*(1+Math.floor(random()*n))),given=random()<.1?new Uint8Array(view.buffer.slice(view.byteOffset,view.byteOffset+view.byteLength)):random()<.1?[...view]:view;
  const again=random()<.6?2:1;for(let k=0;k<again;k++){setQuietGL(false);engine.updateDynamicVertexBuffer(A,given,at,bytes);setQuietGL(random()>.03);const c=quietCalls.uploads;engine.updateDynamicVertexBuffer(B,given,at,bytes);kept+=quietCalls.uploads-c;setQuietGL(true);}
  if(i%7===0)assert.deepEqual(Buffer.from(ledger.contentOf(B.underlyingResource)).equals(Buffer.from(ledger.contentOf(A.underlyingResource))),true,'step '+i);
 }
 assert.ok(kept>300,'some were left out: '+kept);A.references=B.references=1;engine._releaseBuffer(A);engine._releaseBuffer(B);same(village,'after the uploads');
});

test('a lost and restored graphics context: nothing from before it is believed',async()=>{
 const own=await yard();same(own,'before');await own.lose();const seen=same(own,'after');assert.ok(seen.filter(e=>e.kind.startsWith('draw')).length>20);own.scene.dispose();own.engine.dispose();
});

test('somebody else used the context: the engine is told, and all places are turned off again',()=>{
 const {engine,ledger}=village;village.draw();const gl=engine._gl;gl.bindVertexArray(null);gl.enableVertexAttribArray(11);assert.equal(ledger.state.array.attributes[11].on,true);engine.wipeCaches(true);assert.equal(ledger.state.array.attributes[11].on,false);same(village,'afterwards');
});

for(const seed of [11,13,14])test('everything changed at random, seed '+seed,async()=>{
 const own=await yard(),random=randomFrom(seed),changes=changesFor(own,random,setDrawLane),names=Object.keys(changes),done=[];setDrawLane(true);let draws=0;
 for(let i=0;i<40;i++){
  for(let k=0;k<1+Math.floor(random()*3);k++){const name=names[Math.floor(random()*names.length)];done.push(name);changes[name]();if(random()<.5)own.draw();if(random()<.05)setQuietGL(false);if(random()<.3)own.draw();setQuietGL(true);}
  draws+=same(own,`round ${i} after ${done.slice(-6).join(' < ')}`).length;if(i%5===4)await new Promise(r=>setTimeout(r,3));
 }
 assert.ok(draws>800,'enough was drawn: '+draws);own.scene.dispose();own.engine.dispose();
});
