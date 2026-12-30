// The light that turns on the way to the forest road. Found on 2026-12-30 by counting in the whole game: from 60 to 18 m before that road it turned a little in every single frame, and the still shadows
// and the shade of the whole land (v04-look-light-steps.test.js) were drawn anew each time. And a listener of the poison pools that stayed on the scene for good at every visit of the forest.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectionalLight,HemisphericLight,NullEngine,Scene,Vector3} from '@babylonjs/core';
import '../src/babylon-side-effects.js';
import {SceneLighting} from '../src/scene-lighting.js';
import {SKY_HORIZON} from '../src/sky.js';
import {VILLAGE_PLAINS_BOUNDARY} from '../src/village-plains-boundary.js';
import {FOREST_PLAINS_BOUNDARY} from '../src/plains-forest-boundary.js';
import {LIGHT_STEP,plainsForestAtmosphereWeight,updatePlainsBoundaryAtmosphere} from '../src/plains-boundary-atmosphere.js';
import {poisonPools} from '../src/v03/poison-pool.js';

const stage=t=>{const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{if(!scene.isDisposed)scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;return {engine,scene};};
// She runs straight at the road, 5 m a second, 60 frames a second. What the light and the sky do in every frame.
function walk(t,edition){
 const {scene}=stage(t);scene.fogColor=SKY_HORIZON.clone();
 const ambient=new HemisphericLight('ambient',new Vector3(0,1,.3),scene),key=new DirectionalLight('key',new Vector3(-.4,-1,-.6),scene),rim=new DirectionalLight('rim',new Vector3(.5,-.3,.7),scene),shadows={getShadowMap:()=>({resetRefreshCounter(){},getSize:()=>({width:1024})})};
 const lighting=new SceneLighting(scene,{ambient,key,rim,shadows,touchDevice:false,village:false}),world={mapId:'great-plains',edition,scene,lighting,sky:{mesh:{rotation:{y:0}}}},p=FOREST_PLAINS_BOUNDARY.plainsPortal;lighting.setWorldYaw(VILLAGE_PLAINS_BOUNDARY.yaw);
 const base=VILLAGE_PLAINS_BOUNDARY.yaw,all=Math.atan2(Math.sin(FOREST_PLAINS_BOUNDARY.yaw-base),Math.cos(FOREST_PLAINS_BOUNDARY.yaw-base));let turns=0,frames=0,off=0,sky=0,was=key.direction.clone();
 for(let d=61;d>17;d-=5/60){updatePlainsBoundaryAtmosphere(world,{x:p.x+d,z:p.z});const right=base+all*plainsForestAtmosphereWeight({x:p.x+d,z:p.z});off=Math.max(off,Math.abs(lighting.worldYaw-right));sky=Math.max(sky,Math.abs(world.sky.mesh.rotation.y-right));if(!key.direction.equals(was)){turns++;was.copyFrom(key.direction);}if(d<60&&d>18)frames++;}
 return {turns,frames,off,sky,end:lighting.worldYaw,target:base+all,all};
}
test('on the way to the forest road the light turns in steps of half a degree, the sky as smoothly as ever',t=>{
 const now=walk(t,'moonforest-0.4'),degrees=Math.abs(now.all)*180/Math.PI;assert.ok(degrees>95&&degrees<105,'the whole turn: '+degrees);
 assert.ok(now.turns<=degrees*2+2&&now.turns<now.frames*.45,`${now.turns} turns in ${now.frames} frames`);assert.ok(now.off<=LIGHT_STEP/2+1e-9,'never more than a quarter of a degree off');assert.ok(now.sky<1e-9);assert.ok(Math.abs(now.end-now.target)<1e-9,'and it ends where it always ended');
 // the editions before keep their light as it was
 const before=walk(t,undefined);assert.ok(before.turns>before.frames*.97);assert.ok(before.off<1e-9);assert.ok(Math.abs(before.end-now.end)<1e-9);
});

test('the poison takes its listener off the scene again',async t=>{
 const {scene}=stage(t),settled=()=>new Promise(done=>setTimeout(done,5)),listeners=()=>scene.onDisposeObservable.observers.length;   // Babylon takes a listener off at the end of the turn
 const start=listeners();for(let i=0;i<12;i++)poisonPools(scene).retain().unuse();await settled();assert.equal(listeners(),start);
 // pools that are still there when the scene goes are let go with it, as before
 const pools=poisonPools(scene).retain();assert.equal(listeners(),start+1);let gone=0;const own=pools.dispose;pools.dispose=function(){gone++;return own.call(this);};scene.dispose();assert.equal(gone,1);
});
