// Nothing that grows in the village hangs in the air (red-team report 2026-12-22, "a floating bush near the gate").
// Two causes to keep out: a placement above the ground under it, and a far tree whose trunk is lost with distance.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Scene} from '@babylonjs/core';
import {createVillageTransform} from '../src/village-transform.js';
import {createVillageTerrain} from '../src/village-terrain.js';
import {prepareFixedLayouts,villagePlacements} from '../src/fixed-layouts.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {decimateToBudget} from '../src/v04/cluster-decimate.js';
import {DETAIL_LOD_KIND_TIERS} from '../src/v04/detail-lod.js';

const PLANTS=new Set(['shrub','tree','rock','ground-detail','garden']),LIMIT=.08;
test('every village plant and rock stands on the ground it is planted in',async t=>{
 await prepareFixedLayouts(['village']);
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});
 const assets=JSON.parse(readFileSync(new URL('../public/assets/village.json',import.meta.url))).assets,terrain=createVillageTerrain();
 const world={scene,terrain,gameplayV03:true,cave:false,mapId:'village'};let seen=0;
 for(const p of settlementPlacements('village',villagePlacements())){
  if(!PLANTS.has(p.kind)||p.villagePlainsOutskirts||!assets[p.asset])continue;seen++;
  // Every one of these models has its lowest point at its origin (manifest `origin`), so the root is the foot.
  assert.equal(assets[p.asset].origin,'bottom-center',p.asset);
  const {root}=createVillageTransform(world,p,assets[p.asset]),gap=root.position.y-terrain.heightAt(p.x,p.z);root.dispose();
  assert.ok(gap<=LIMIT,`${p.id} hangs ${gap.toFixed(2)} m above the ground`);
  assert.ok(gap>=-.8,`${p.id} is ${(-gap).toFixed(2)} m under the ground`);
 }
 assert.ok(seen>450,`${seen} checked`);
});

// A trunk .8 m across under a crown 9 m wide, like the round oak.
function tree(){
 const positions=[],indices=[],ring=(y,r,n=12)=>{const at=positions.length/3;for(let i=0;i<n;i++){const a=i/n*Math.PI*2;positions.push(Math.cos(a)*r,y,Math.sin(a)*r);}return at;};
 const join=(a,b,n=12)=>{for(let i=0;i<n;i++){const j=(i+1)%n;indices.push(a+i,b+i,a+j,a+j,b+i,b+j);}};
 let last=ring(0,.8);for(let y=.4;y<=3.2;y+=.4){const next=ring(y,.6);join(last,next);last=next;}
 const N=40;let low=ring(3.2,.6,N);for(let k=1;k<=26;k++){const a=k/26*Math.PI,next=ring(6-Math.cos(a)*3,Math.max(.05,Math.sin(a)*4.4),N);join(low,next,N);low=next;}
 return {positions:Float32Array.from(positions),indices};
}
const reachAt=(g,from,to)=>{let min=Infinity,max=-Infinity;for(const i of g.indices){const y=g.positions[i*3+1];if(y<from||y>to)continue;min=Math.min(min,g.positions[i*3]);max=Math.max(max,g.positions[i*3]);}return max-min;};
test('the far tree keeps a trunk under its crown within the same triangle budget',()=>{
 const far=DETAIL_LOD_KIND_TIERS.tree[1],g=tree(),budget=Math.min(far.cap,Math.max(far.floor,Math.floor(g.indices.length/3*far.share)));
 assert.equal(far.id,'far');assert.ok(far.stem);
 const kept=decimateToBudget(g,budget,{stem:far.stem});
 assert.ok(kept.triangles<=budget);
 assert.ok(reachAt(kept,0,1)>=.7,`trunk ${reachAt(kept,0,1).toFixed(2)} m wide at its foot`);
 assert.ok(reachAt(kept,4,8)>6.5,'the crown keeps its width');
});
