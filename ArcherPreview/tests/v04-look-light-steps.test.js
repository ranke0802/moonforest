// The shade of the whole land and the light that turns on the way to the forest road. Found on 2026-12-30 by counting in the whole game: from 60 to 18 m before that road all trees were gathered, eight buffers
// made and a picture of 1024 x 1024 laid anew in every single frame. And a listener of the ground beyond the gate that stayed on the scene for good at every visit of the village.
import test from 'node:test';
import assert from 'node:assert/strict';
import {InternalTexture,NullEngine,RawTexture,Scene,Vector3} from '@babylonjs/core';
import '../src/babylon-side-effects.js';
import {createShade} from '../src/v03/look/sky-shade.js';
import {bareVista} from '../src/village-plains-outskirts-ground.js';

const stage=t=>{const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{if(!scene.isDisposed)scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;return {engine,scene};};
const turnedBy=(v,degrees)=>{const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return new Vector3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);};
function land(t,toward){
 const {engine,scene}=stage(t);Object.defineProperty(engine,'webGLVersion',{value:2});engine.createRawTexture=function(data,w,h){const t=new InternalTexture(this,3);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.isReady=true;this._internalTexturesCache.push(t);return t;};const made={buffers:0,renewed:0,pictures:0};
 for(const name of ['createVertexBuffer','createDynamicVertexBuffer']){const own=engine[name];engine[name]=function(...a){made.buffers++;return own.apply(this,a);};}const renew=engine.updateDynamicVertexBuffer;engine.updateDynamicVertexBuffer=function(...a){made.renewed++;return renew.apply(this,a);};
 const placements=Array.from({length:40},(_,i)=>({asset:i%2?'tree-02-slender-pine':i%4?'house-01-cottage':'rock-01-mossy-boulder',x:i%8*9-30,z:(i>>3)*11-20,scale:1+i%3*.1,yaw:i}));
 const light={sun:{toward:toward.clone()},tile:RawTexture.CreateRGBATexture(new Uint8Array(64),4,4,scene),setShade(){}},shade=createShade({scene,engine,map:{terrain:{size:288,subdivisions:16,heightAt:(x,z)=>.02*x-.01*z},placements},light});
 shade.texture.onBeforeRenderObservable.add(()=>{made.pictures++;});
 return {shade,made,dir:light.sun.toward,fields:()=>shade.texture.renderList.map(mesh=>Array.from(mesh._userThinInstanceBuffersStorage.data.field)),frames(n=1){for(let i=0;i<n;i++)shade.update(1/60);}};
}
test('the shade of the land is laid anew at every full degree and when the light has come to rest, with the buffers it has',t=>{
 const toward=new Vector3(.51,.78,-.35).normalize(),w=land(t,toward);w.frames();assert.equal(w.made.pictures,1);assert.ok(w.shade.ready);w.frames(120);assert.equal(w.made.pictures,1,'nothing turns: one picture for the visit');
 const buffers=w.made.buffers;let turns=0;
 for(let step=1;step<=40;step++){w.dir.copyFrom(turnedBy(toward,step*.5));w.frames(2);turns++;}
 assert.equal(turns,40);assert.equal(w.made.pictures,1+20,'20 degrees in 40 steps');assert.equal(w.made.buffers,buffers,'no buffer was made');assert.equal(w.made.renewed,20*2,'only where the shade lies, for the crowns and for what is solid');
 // the very numbers a fresh one would have
 assert.deepEqual(w.fields(),(()=>{const fresh=land(t,turnedBy(toward,20));fresh.frames();return fresh.fields();})());
 w.dir.copyFrom(turnedBy(toward,20.5));w.frames(10);assert.equal(w.made.pictures,21,'half a degree more: not yet');w.frames(10);assert.equal(w.made.pictures,22,'she has stopped: exactly as the light is');
 assert.deepEqual(w.fields(),(()=>{const fresh=land(t,turnedBy(toward,20.5));fresh.frames();return fresh.fields();})());w.frames(200);assert.equal(w.made.pictures,22);
 // something fell: everything is gathered as before
 w.shade.dirty();w.frames();assert.equal(w.made.pictures,23);assert.ok(w.made.buffers>buffers);
});

test('the ground beyond the gate takes its listener off the scene again',async t=>{
 const {scene}=stage(t),settled=()=>new Promise(done=>setTimeout(done,5)),listeners=()=>scene.onDisposeObservable.observers.length;   // Babylon takes a listener off at the end of the turn
 const start=listeners();for(let i=0;i<12;i++)bareVista(scene).dispose();await settled();assert.equal(listeners(),start);assert.equal(scene.meshes.length+scene.materials.length,0);
 // one that is still there when the scene goes is let go with it, as before
 const left=bareVista(scene);assert.equal(listeners(),start+1);assert.equal(left.meshes.length,1);scene.dispose();assert.equal(left.meshes.length,0);
});
