// The short way for a draw that is like the last one (src/draw-lane.js) leaves the graphics chip exactly as Babylon's own way does, whatever changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import vm from 'node:vm';
import {Engine,MaterialPluginBase,Matrix,Mesh,MeshBuilder,PBRMaterial,Vector4} from '@babylonjs/core';
import {drawLaneFits,laneCounts,setDrawLane} from '../src/draw-lane.js';
import {compareFrames} from './helpers/gl-ledger.js';
import {createYard} from './helpers/ledger-village.js';
import {changesFor,randomFrom} from './helpers/ledger-changes.js';

const truth=village=>{setDrawLane(false);try{return village.truth();}finally{setDrawLane(true);}};
const refused=(frame,what)=>{for(const e of frame)for(const k in e)if(k.startsWith('uniform REFUSED'))assert.fail(`${what}: ${k} in ${e.kind} with ${e.program}`);};
const same=(village,what)=>{const drawn=village.frame();refused(drawn,what);assert.deepEqual(compareFrames(truth(village),drawn),[],what);assert.deepEqual(compareFrames(truth(village),village.frame()),[],what+', the frame after');return drawn;};
const counted=work=>{const a={...laneCounts};work();return {lane:laneCounts.lane-a.lane,native:laneCounts.native-a.native,kept:laneCounts.kept-a.kept,packed:laneCounts.packed-a.packed};};
const looked=work=>{const n=laneCounts.looked;work();return laneCounts.looked-n;};
const village=await createYard();
// A part that has lost its note again and again (here: switched off and on for every comparison) is tried only now and then; left alone it finds back.
const rest=(of=village)=>{setDrawLane(true);for(let i=0;i<40;i++)of.draw();};

test('it knows the engine it was written against',()=>{
 // Another version of Babylon: the lane then replaces nothing. Read Mesh.render, bindForSubMesh and _renderWithInstances again before this number is changed.
 assert.equal(Engine.Version,'9.31.0');assert.equal(drawLaneFits,true);assert.equal(Mesh.prototype.render.name,'render');
});

test('a still picture goes the short way, every part of it',()=>{
 rest();const n=counted(()=>village.draw()),seen=village.frame().filter(e=>e.kind.startsWith('draw')&&e.target==='0:').length;
 assert.equal(n.native,0,JSON.stringify(laneCounts.why));assert.equal(n.lane,seen);assert.equal(n.packed,0);assert.ok(n.kept>0);same(village,'still');
});

test('a coarser shape drawn for the instances of another mesh goes the short way, too',()=>{
 rest();const far=village.sources.filter(m=>m._masterMesh),drawn=far.filter(m=>m.instances.length===0&&m._getInstanceDataStorage().visibleInstances);assert.ok(drawn.length>3,'coarser shapes in the picture: '+drawn.length);
 for(let i=0;i<6;i++){village.camera.radius+=i<3?1.5:-1.5;const n=counted(()=>village.draw());assert.ok(n.native<=4,'the camera moves: '+n.native);same(village,'nearer and farther '+i);}rest();const n=counted(()=>village.draw());assert.equal(n.native,0);
});

test('a veil whose depth is drawn first, without colour: both draws go the short way, each with its own program',()=>{
 rest();const {veil}=village,gauze=veil.material,seen=village.frame().filter(e=>e.kind.startsWith('draw')&&e.target==='0:'),deep=seen.filter(e=>e.color.includes('false'));
 assert.equal(deep.length,1,'one draw without colour');assert.equal(counted(()=>village.draw()).native,0);same(village,'veil');
 for(const [what,change] of Object.entries({'more of it':()=>{gauze.alpha=.6;},'less light':()=>{gauze.directIntensity=.5;},'fog switched':()=>{village.scene.fogEnabled=false;},'fog back':()=>{village.scene.fogEnabled=true;},'no shadow on it':()=>{veil.receiveShadows=false;},'shadow on it':()=>{veil.receiveShadows=true;},'without its depth first':()=>{gauze.needDepthPrePass=false;},'with it again':()=>{gauze.needDepthPrePass=true;},'one tree more':()=>{veil.thinInstanceAdd(Matrix.Translation(2,1,2));},'gone':()=>{veil.isVisible=false;},'there again':()=>{veil.isVisible=true;gauze.alpha=.22;}})){change();same(village,what);for(let i=0;i<3;i++)same(village,what+', later');}
 rest();const n=counted(()=>village.draw());assert.equal(n.native,0,JSON.stringify(laneCounts.why));
});

test('what happens to one mesh concerns its own notes, not those of the whole picture',()=>{
 rest();assert.equal(looked(()=>village.draw()),0,'nothing happened');
 const {scene,sources,crowd,lighting}=village,one=crowd[0].meshes[0],parts=one.subMeshes.length;
 assert.ok(looked(()=>{one.geometry.setVerticesData('uv',one.getVerticesData('uv'));village.draw();})<=parts*3,'a new buffer in one shape');same(village,'one shape');
 const hung=MeshBuilder.CreateBox('comes later',{size:.4},scene);hung.material=sources[0].material;hung.position.set(1,1,1);village.draw();village.draw();assert.ok(looked(()=>{hung.dispose();village.draw();})<=2,'somebody comes and goes');same(village,'gone');
 // A lamp that is told every picture what it already is.
 rest();assert.equal(looked(()=>{lighting.rim.setEnabled(true);village.draw();}),0,'a light that stays as it was');lighting.rim.setEnabled(false);same(village,'one light less');lighting.rim.setEnabled(true);same(village,'and on again');
 // Another material for the shadow map only.
 one.setMaterialForRenderPass(4711,sources[0].material);same(village,'other paint in another pass');rest();const n=counted(()=>village.draw());assert.equal(n.native,0);
});

test('switched off, Babylon draws everything itself',()=>{setDrawLane(false);const n=counted(()=>village.draw());setDrawLane(true);assert.deepEqual(n,{lane:0,native:0,kept:0,packed:0});});

test('a colour that went and came back while only one of two wearers was seen',()=>{
 const [a,b]=[village.crowd[0].meshes[0],village.crowd[1].meshes[0]],own=b.material;b.material=a.material;same(village,'shared');const c=a.material.albedoColor,was=c.r;
 b.isVisible=false;c.r=.123;village.draw();c.r=was;a.isVisible=false;b.isVisible=true;same(village,'back again');a.isVisible=true;b.material=own;same(village,'own paint');
});

test('two wear one paint and a listener of each colours it before its draw, in the middle of the picture',async()=>{
 const own=await createYard({frames:40}),[a,b]=[own.crowd[0].meshes[0],own.crowd[1].meshes[0]],paint=a.material;b.material=paint;same(own,'one paint');
 const red=[a,b].map((m,i)=>m.onBeforeRenderObservable.add(()=>{paint.albedoColor.r=[.2,.8][i];}));for(let i=0;i<3;i++)same(own,'by turns '+i);
 // One of them is drawn Babylon's way (somebody listens before it is bound): the other must not trust what it noted before.
 const ear=b.onBeforeBindObservable.add(()=>{});for(let i=0;i<3;i++)same(own,'one of them by Babylon '+i);
 a.onBeforeRenderObservable.remove(red[0]);b.onBeforeRenderObservable.remove(red[1]);paint.albedoColor.r=.5;same(own,'at rest');paint.albedoColor.r=.2;setDrawLane(false);own.draw();setDrawLane(true);paint.albedoColor.r=.5;same(own,'changed while it was switched off, and back');
 b.onBeforeBindObservable.remove(ear);same(own,'both by lane');own.scene.dispose();
});

// As the light of the landscape does it (v03/look/sky-light.js): plain values of the program, not of the paint's buffer, written once a frame into each program
// by whoever is drawn first with it; its picture is named for every draw.
class Air extends MaterialPluginBase{
 constructor(paint,air){super(paint,'TestAir',330,{TEST_AIR:true});this.registerForExtraEvents=true;this.air=air;this._enable(true);}
 getSamplers(list){list.push('airTile');}
 getUniforms(){return {externalUniforms:['airNow']};}
 hardBindForSubMesh(buffer,scene,engine,part){const {effect}=part,{air}=this;if(effect.airFrame!==air.frame){effect.airFrame=air.frame;effect.setVector4('airNow',air.now);}effect.setTexture('airTile',air.tile);}
 getCustomCode(type){return type==='fragment'?{CUSTOM_FRAGMENT_DEFINITIONS:'uniform vec4 airNow;uniform sampler2D airTile;',CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:'finalColor.rgb=mix(finalColor.rgb,airNow.rgb*texture2D(airTile,vec2(.5)).rgb,airNow.a);'}:null;}
}
// One plain value for every figure: how wet it is.
class Wet extends MaterialPluginBase{
 constructor(paint){super(paint,'TestWet',331,{TEST_WET:true});this.registerForExtraEvents=true;this._enable(true);}
 getUniforms(){return {externalUniforms:['wetHere']};}
 hardBindForSubMesh(buffer,scene,engine,part){part.effect.setFloat4('wetHere',part.getMesh().wetness??0,0,0,1);}
 getCustomCode(type){return type==='fragment'?{CUSTOM_FRAGMENT_DEFINITIONS:'uniform vec4 wetHere;',CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:'finalColor.rgb*=1.-wetHere.x*wetHere.w;'}:null;}
}
test('parts of a paint that send plain values of their own: one for the whole picture that changes on every frame, one for every figure',async()=>{
 const air={frame:0,now:new Vector4(.1,.2,.3,.4),tile:null},own=await createYard({frames:40,dress(paint,tex){if(!(paint instanceof PBRMaterial))return;air.tile??=tex(33);new Air(paint,air);new Wet(paint);}});
 const draws=f=>f.filter(e=>e.kind.startsWith('draw')&&e.target==='0:'&&e['uniform airNow']!==undefined),step=i=>{air.frame++;air.now.x=(air.now.x*1.7+.13)%1;own.crowd[i%4].meshes[i&1].wetness=(i%7)/7;};
 // Two people in one paint, one wet and one dry, drawn right after each other.
 own.crowd[1].meshes[0].material=own.crowd[0].meshes[0].material;own.crowd[0].meshes[0].wetness=.25;own.crowd[1].meshes[0].wetness=.75;same(own,'two in one paint');rest(own);const n=counted(()=>own.draw());assert.equal(n.native,0,JSON.stringify(laneCounts.why));
 for(let i=0;i<12;i++){
  step(i);const drawn=draws(own.frame()),now=[air.now.x,air.now.y,air.now.z,air.now.w].map(Math.fround).join();assert.ok(drawn.length>15,'with that value: '+drawn.length);
  for(const e of drawn)assert.equal(e['uniform airNow'].split(',').map(v=>Math.fround(+v)).join(),now,'the value of this picture in every program, step '+i);
  assert.ok(new Set(drawn.map(e=>e['uniform wetHere'])).size>=2,'wet and dry in one picture');same(own,'step '+i);
 }
 // The picture under the same name is another one from now on; and a value that is changed for one figure only.
 air.tile=own.tex(77);same(own,'another picture');own.veil.wetness=.5;same(own,'the veil is wet');own.scene.dispose();
});

test('a frozen paint keeps its colour until something else in its buffer changes, as ever',()=>{
 const one=village.sources[0].material,rain=village.scene.metadata.v03Remaster;setDrawLane(true);village.draw();one.checkReadyOnlyOnce=true;village.draw();
 const block=one._uniformBuffer,at=block._uniformLocations.vAlbedoColor,before=block._bufferData[at];one.albedoColor.r=.321;village.draw();village.draw();assert.equal(block._bufferData[at],before,'still the old one');
 rain.rainIntensity=.5;village.draw();assert.equal(block._bufferData[at],Math.fround(.321),'now read again');one.checkReadyOnlyOnce=false;rain.rainIntensity=0;same(village,'thawed');
});

test('nothing of the scene is held once the picture is drawn',()=>{
 village.draw();const notes=Object.values(village.engine._compiledEffects).flatMap(e=>{const p=e._pipelineContext;return p?Object.getOwnPropertySymbols(p).map(s=>p[s]):[];}).filter(n=>n?.buffers);
 assert.ok(notes.length>0);for(const n of notes){assert.ok(n.buffers.every(b=>b===null));assert.ok(n.maps.every(m=>m===null));assert.equal(n.look,null);}
 // Another paint: the note is gone from the part, and with it the hold on the old paint and its pictures.
 const mesh=village.crowd[2].meshes[0],noted=()=>mesh.subMeshes[0]._drawWrappers.some(w=>w&&Object.getOwnPropertySymbols(w).some(s=>w[s]?.material)),old=mesh.material;
 assert.equal(noted(),true);mesh.material=village.crowd[1].meshes[0].material;assert.equal(noted(),false);mesh.material=old;
});

test('a picture that is swapped for a larger one under the same name, as when the village is walked up to',()=>{
 const t=village.sources[1].material.albedoTexture,was=t._texture;setDrawLane(true);village.draw();village.draw();const seen=()=>village.frame().filter(e=>e.kind==='drawElementsInstanced').map(e=>e['texture albedoSampler']).join();
 const old=seen();t.releaseInternalTexture();same(village,'while it is on its way');const fresh=village.tex(201,4);t._texture=fresh._texture;fresh._texture=null;fresh.dispose();same(village,'arrived');assert.notEqual(seen(),old);assert.notEqual(t._texture,was);
 rest();const n=counted(()=>village.draw());assert.equal(n.native,0);
});

test('a map that is left: no note holds a mesh, a paint or a part that Babylon alone would let go',async()=>{
 v8.setFlagsFromString('--expose-gc');const gc=vm.runInNewContext('gc');
 const held=async lane=>{
  setDrawLane(lane);const own=await createYard({recoverContext:false,frames:20}),gone=[];for(let i=0;i<20;i++)own.draw();
  (()=>{for(const m of [...own.crowd.splice(0).flatMap(c=>c.asset.meshes),...own.sources.splice(0)]){const paint=m.material,part=m.subMeshes?.[0];for(const one of [m,paint,part])if(one)gone.push(new WeakRef(one));own.lighting.shadows.removeShadowCaster(m);m.dispose();if(!m.metadata?.moonforestOutline)paint?.dispose(true,true);}own.instances.length=0;})();
  for(let i=0;i<8;i++){own.draw();await new Promise(r=>setTimeout(r,5));gc();}
  const names=gone.map(r=>r.deref()).filter(Boolean).map(r=>r.constructor.name+' '+(r.name??''));own.scene.dispose();assert.ok(names.length<gone.length);return names;
 };
 const alone=await held(false),lanes=laneCounts.lane,both=await held(true);assert.ok(laneCounts.lane>lanes+200);assert.deepEqual(both,alone);setDrawLane(true);
});

test('a lost and restored graphics context: nothing from before it is used',async()=>{
 const own=await createYard();setDrawLane(true);same(own,'before');await own.lose();const seen=same(own,'after');assert.ok(seen.filter(e=>e.kind.startsWith('draw')).length>20);
 assert.ok(!JSON.stringify(seen).includes('DEAD'),'something from before the loss is still used');rest(own);const n=counted(()=>own.draw());assert.equal(n.native,0);assert.ok(n.lane>20);own.scene.dispose();
 // Without the help of village-instancing.js Babylon itself keeps drawing with some old buffers; the lane must not add any.
 const bare=await createYard({recoverContext:false});await bare.lose();same(bare,'as Babylon alone');bare.scene.dispose();
});

for(const seed of [1,2,3])test('everything changed at random, seed '+seed,async()=>{
 const own=await createYard(),random=randomFrom(seed),changes=changesFor(own,random,setDrawLane),names=Object.keys(changes),done=[];setDrawLane(true);let draws=0;
 for(let i=0;i<30;i++){
  for(let k=0;k<1+Math.floor(random()*3);k++){const name=names[Math.floor(random()*names.length)];done.push(name);changes[name]();if(random()<.5)own.draw();}
  draws+=same(own,`round ${i} after ${done.slice(-6).join(' < ')}`).length;if(i%5===4)await new Promise(r=>setTimeout(r,3));
 }
 assert.ok(draws>500,'enough was drawn: '+draws);own.scene.dispose();own.engine.dispose();
});
