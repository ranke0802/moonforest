// The light, the sky and the haze of the plains stay as they are wherever she goes (user 2026-12-30: the sky ran past the hills and the far land flickered on the way home from the monsters' forest). Until
// then the light turned by 100 degrees between 60 and 18 m from that road, in every single frame. And a listener of the poison pools that stayed on the scene for good at every visit of the forest.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight,HemisphericLight,NullEngine,Scene,Vector3} from '@babylonjs/core';
import '../src/babylon-side-effects.js';
import {SceneLighting} from '../src/scene-lighting.js';
import {SKY_HORIZON} from '../src/sky.js';
import {VILLAGE_PLAINS_BOUNDARY} from '../src/village-plains-boundary.js';
import {FOREST_PLAINS_BOUNDARY} from '../src/plains-forest-boundary.js';
import {plainsForestAtmosphereWeight,updatePlainsBoundaryAtmosphere} from '../src/plains-boundary-atmosphere.js';
import {poisonPools} from '../src/v03/poison-pool.js';

const stage=t=>{const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{if(!scene.isDisposed)scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;return {engine,scene};};
// She runs straight at the road, 5 m a second, 60 frames a second, and the hour writes the haze anew four times a second, as in the game. What the light, the sky and the haze do.
function walk(t,edition){
 const {scene}=stage(t),haze=SKY_HORIZON.clone();scene.fogColor=haze.clone();
 const ambient=new HemisphericLight('ambient',new Vector3(0,1,.3),scene),key=new DirectionalLight('key',new Vector3(-.4,-1,-.6),scene),rim=new DirectionalLight('rim',new Vector3(.5,-.3,.7),scene),shadows={getShadowMap:()=>({resetRefreshCounter(){},getSize:()=>({width:1024})})};
 const lighting=new SceneLighting(scene,{ambient,key,rim,shadows,touchDevice:false,village:false}),world={mapId:'great-plains',edition,scene,lighting,sky:{mesh:{rotation:{y:0}}}},p=FOREST_PLAINS_BOUNDARY.plainsPortal,base=VILLAGE_PLAINS_BOUNDARY.yaw;
 lighting.setWorldYaw(base);world.sky.mesh.rotation.y=base;updatePlainsBoundaryAtmosphere(world,{x:p.x+70,z:p.z},true);
 let turns=0,sky=0,jumps=0,n=0,was=key.direction.clone(),air=scene.fogColor.clone(),turned=world.sky.mesh.rotation.y;
 for(let d=61;d>17;d-=5/60){
  if(n++%15===0)scene.fogColor.copyFrom(haze);const seen=scene.fogColor.r;if(Math.abs(seen-air.r)>.02)jumps++;air.copyFrom(scene.fogColor);
  updatePlainsBoundaryAtmosphere(world,{x:p.x+d,z:p.z});air.copyFrom(scene.fogColor);if(!key.direction.equals(was)){turns++;was.copyFrom(key.direction);}sky=Math.max(sky,Math.abs(world.sky.mesh.rotation.y-turned));turned=world.sky.mesh.rotation.y;
 }
 return {turns,sky,jumps,yaw:lighting.worldYaw,dome:world.sky.mesh.rotation.y,haze:scene.fogColor.r,base,start:haze.r,weight:plainsForestAtmosphereWeight({x:p.x+30,z:p.z})};
}
test('on the way to the forest road and home from it neither the light nor the sky turns, and the haze of the far land does not flicker',t=>{
 const now=walk(t,'moonforest-0.4');assert.ok(now.weight>.5,'the walk goes through where it turned');
 assert.equal(now.turns,0);assert.equal(now.sky,0);assert.equal(now.jumps,0);assert.ok(Math.abs(now.yaw-now.base)<1e-9);assert.ok(Math.abs(now.dome-now.base)<1e-9);assert.ok(Math.abs(now.haze-now.start)<1e-6);
 // the editions before keep theirs
 const before=walk(t,undefined);assert.ok(before.turns>400&&before.sky>.001&&before.jumps>10&&Math.abs(before.yaw-before.base)>1.6);
});

test('the poison takes its listener off the scene again',async t=>{
 const {scene}=stage(t),settled=()=>new Promise(done=>setTimeout(done,5)),listeners=()=>scene.onDisposeObservable.observers.length;   // Babylon takes a listener off at the end of the turn
 const start=listeners();for(let i=0;i<12;i++)poisonPools(scene).retain().unuse();await settled();assert.equal(listeners(),start);
 // pools that are still there when the scene goes are let go with it, as before
 const pools=poisonPools(scene).retain();assert.equal(listeners(),start+1);let gone=0;const own=pools.dispose;pools.dispose=function(){gone++;return own.call(this);};scene.dispose();assert.equal(gone,1);
});
