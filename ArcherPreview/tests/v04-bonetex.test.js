import test from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '@babylonjs/core';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Scene} from '@babylonjs/core/scene.js';
import {setFast} from '../src/fast-switch.js';
import {boneTexStats, setBoneTexSubImage} from '../src/bone-tex-subimage.js';
import {createLedger, createStandIn} from './helpers/gl-ledger.js';

function makeContext(){
 const ledger=createLedger();
 const gl=createStandIn(ledger);
 const canvas={width:64,height:64,style:{},clientWidth:64,clientHeight:64,getContext:()=>gl,addEventListener(){},removeEventListener(){}};
 const engine=new Engine(canvas,false,{doNotHandleContextLost:false,preserveDrawingBuffer:false},false);
 const scene=new Scene(engine);
 return {ledger,gl,engine,scene};
}

test('bonetex: first allocation uses texImage2D, changed updates use texSubImage2D, identical 1D floats skip upload',()=>{
 const {ledger,engine,scene}=makeContext();
 setBoneTexSubImage(true);
 const beforeSub=boneTexStats.subImageUploads,beforeSkip=boneTexStats.unchangedSkips,beforeFull=boneTexStats.fullAllocs;
 const data=new Float32Array(24*4);
 for(let i=0;i<data.length;i++)data[i]=i*0.25;

 const tex=RawTexture.CreateRGBATexture(data,24,1,scene,false,false,Texture.NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_FLOAT);
 const imgAfterCreate=ledger.calls.texImage2D??0;
 const subAfterCreate=ledger.calls.texSubImage2D??0;
 assert.equal(imgAfterCreate,1,'initial create allocates via texImage2D');
 assert.equal(subAfterCreate,0);
 assert.equal(boneTexStats.fullAllocs-beforeFull,1);

 // Identical contents: skip GL upload completely
 tex.update(data);
 assert.equal(ledger.calls.texImage2D??0,1,'identical data does not call texImage2D');
 assert.equal(ledger.calls.texSubImage2D??0,0,'identical data skips texSubImage2D');
 assert.equal(boneTexStats.unchangedSkips-beforeSkip,1);

 // Changed bone matrix: update in-place via texSubImage2D, zero texImage2D
 data[12]+=0.5;
 tex.update(data);
 assert.equal(ledger.calls.texImage2D??0,1,'changed data does not reallocate via texImage2D');
 assert.equal(ledger.calls.texSubImage2D??0,1,'changed data uploads via texSubImage2D');
 assert.equal(boneTexStats.subImageUploads-beforeSub,1);

 // Repeat unchanged after texSubImage2D: skips again
 tex.update(data);
 assert.equal(ledger.calls.texSubImage2D??0,1);
 assert.equal(boneTexStats.unchangedSkips-beforeSkip,2);

 // Context loss (new underlying WebGLTexture handle): falls back to texImage2D once, then texSubImage2D
 tex._texture._hardwareTexture={underlyingResource:{kind:'WebGLTexture',restored:true},release(){}};
 data[12]+=0.25;
 tex.update(data);
 assert.equal(ledger.calls.texImage2D??0,2,'new hardware texture reallocates via texImage2D');
 assert.equal(ledger.calls.texSubImage2D??0,1);

 data[12]+=0.25;
 tex.update(data);
 assert.equal(ledger.calls.texImage2D??0,2);
 assert.equal(ledger.calls.texSubImage2D??0,2,'subsequent update after restore uses texSubImage2D');

 // Resize: falls back to texImage2D once
 tex._texture.width=32;
 const bigger=new Float32Array(32*4);
 tex.update(bigger);
 assert.equal(ledger.calls.texImage2D??0,3,'resize reallocates via texImage2D');

 // Toggle off (?fast-bonetex=0): reverts cleanly to texImage2D and invalidates copy cache
 setFast('bonetex',false);
 bigger[0]=99;
 tex.update(bigger);
 assert.equal(ledger.calls.texImage2D??0,4,'toggle off calls native texImage2D');
 assert.equal(ledger.calls.texSubImage2D??0,2);

 // Toggle back on: does NOT skip stale buffer, updates via texSubImage2D
 setFast('bonetex',true);
 bigger[0]=100;
 tex.update(bigger);
 assert.equal(ledger.calls.texImage2D??0,4);
 assert.equal(ledger.calls.texSubImage2D??0,3,'toggle back on resumes texSubImage2D cleanly');

 tex.dispose();
 scene.dispose();
 engine.dispose();
});
