// The omen of the first road (omen.js) with and without her picture (src/v03/omen/grief.webp may be missing).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FreeCamera,NullEngine,Scene,Texture,TransformNode,Vector3} from '@babylonjs/core';
import {OMEN,createOmen} from '../src/v03/omen.js';

function stage(t,options={}){
 const engine=new NullEngine(),scene=new Scene(engine);new FreeCamera('eye',new Vector3(0,2,-10),scene);const omen=createOmen({scene,random:()=>.5,...options});
 t.after(()=>{omen.dispose();scene.dispose();engine.dispose();});return {scene,omen,figure:scene.getMeshByName('omen-figure')};
}
test('without the picture nothing is asked for, nobody stands there, and the crows and the eyes still come',t=>{
 const {scene,omen,figure}=stage(t,{figureUrl:null});
 assert.equal(scene.textures.filter(texture=>texture instanceof Texture&&texture.url).length,0,'no file is requested');
 assert.equal(omen.stand({x:0,z:4}),false);assert.equal(figure,null,'no empty card in the trees');assert.equal(omen.figureShown,false);
 omen.crows({x:0,z:8,toward:{x:0,z:0}});assert.equal(scene.getMeshByName('omen-crows').isEnabled(false),true);
 omen.taint(new TransformNode('head',scene),[new Vector3(.1,0,0),new Vector3(-.1,0,0)],{seconds:1});assert.equal(scene.getMeshByName('omen-eye-0').isEnabled(false),true);
 for(let i=0;i<60*(OMEN.seconds+1);i++)omen.update(1/60);assert.equal(omen.active,false,'all of it is over');
});
test('with the picture she stands there for a moment and is gone',t=>{
 const {omen,figure}=stage(t,{figureUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='});
 assert.equal(omen.stand({x:0,z:4,seconds:1}),true);assert.equal(figure.isEnabled(false),true);for(let i=0;i<70;i++)omen.update(1/60);assert.equal(figure.isEnabled(false),false);
});
test('the opening waits for the programs of what can be shown, never for a picture that does not come',async t=>{
 const {omen}=stage(t,{figureUrl:null});let ready=false;await Promise.race([omen.prepare().then(()=>{ready=true;}),new Promise(resolve=>setTimeout(resolve,3000))]);assert.equal(ready,true);
 // A lost download: she is left out (the engine would leave a card without a picture), and the cover goes up all the same.
 t.mock.timers.enable({apis:['setTimeout']});const second=stage(t,{figureUrl:'http://localhost/gone.webp'}),paint=second.scene.textures.find(texture=>texture.url?.endsWith('gone.webp'));paint.isReady=()=>false;
 let up=false;void second.omen.prepare().then(()=>{up=true;});for(let i=0;i<60&&!up;i++){await new Promise(resolve=>setImmediate(resolve));t.mock.timers.tick(200);}
 assert.equal(up,true);assert.equal(second.omen.stand({x:0,z:4}),false);
});
test('the source names the picture in one place, where a missing file is looked up by the build and not by the page',()=>{
 const code=readFileSync(new URL('../src/v03/omen.js',import.meta.url),'utf8'),story=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8');
 assert.doesNotMatch(code,/new URL\('\.\/omen/);assert.match(code,/import\.meta\.glob\('\.\/omen\/grief\.webp'/);
 assert.match(story,/if\(scene\.seen&&!reducedMotion\(\)\)blink\(\)/);
});
