// The roads of the plains lie level from side to side (user 2026-12-28: "언덕에 걸쳐있는 길인데 경사 없애고 … 길인데 저게 뭐야"): the dam
// that led up the lookout hill lay across the village road, which leant 48 degrees there (1.13 metres in one).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createGreatPlainsV03Terrain} from '../src/great-plains-terrain.js';
import {PLAINS_LOOKOUT,PLAINS_ROUTES} from '../src/great-plains-layout-base.js';
import {plainsPlacements} from '../src/fixed-layouts.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {cherryPlaces} from '../src/v03/cherry-layout.js';

const terrain=createGreatPlainsV03Terrain(),height=(x,z)=>terrain.heightAt(x,z),road=id=>PLAINS_ROUTES.find(r=>r.id===id);
// The steepest metre from one edge of a road to the other, and the steepest one along it.
function slopes(route){
 let across=0,along=0,where=null;const half=route.width/2,rows=route.samples;
 for(let i=1;i<rows.length-1;i++){
  const [ax,az]=rows[i-1],[x,z]=rows[i],[bx,bz]=rows[i+1],l=Math.hypot(bx-ax,bz-az)||1,tx=(bx-ax)/l,tz=(bz-az)/l;if(Math.hypot(x,z)>112)continue;
  for(let u=-half;u<=half-1+1e-6;u+=.25){const s=Math.abs(height(x-tz*(u+1),z+tx*(u+1))-height(x-tz*u,z+tx*u));if(s>across){across=s;where=[x,z];}}
  along=Math.max(along,Math.abs(height(x+tx,z+tz)-height(x-tx,z-tz))/2);
 }
 return {across,along,where};
}
test('no road of the plains leans to the side',()=>{
 for(const route of PLAINS_ROUTES){const s=slopes(route);assert.ok(s.across<.22,`${route.id} leans ${s.across.toFixed(2)} at ${s.where}`);}
 const s=slopes(road('village-road'));assert.ok(s.across<.1&&s.along<.1,`past the hill: ${s.across.toFixed(2)} across, ${s.along.toFixed(2)} along`);
});
test('the track up the hill still reaches the top, no steeper than it was, and stays off the road it leaves',()=>{
 const track=road('lookout-top'),big=road('village-road'),s=slopes(track),end=track.samples.at(-1);
 assert.ok(s.along<.6,'climb '+s.along.toFixed(2));assert.ok(height(...end)>PLAINS_LOOKOUT.height);
 for(const [x,z] of track.samples)if(x>-55)assert.ok(Math.min(...big.samples.map(([a,b])=>Math.hypot(a-x,b-z)))-big.width/2-track.width/2>.5,`at ${x.toFixed(1)}, ${z.toFixed(1)}`);
});
test('the hill beside the road is one even slope: nowhere a step, and grass between its foot and the road',()=>{
 const big=road('village-road');
 for(let x=-57;x<=-44;x+=.5)for(let z=-34;z<=-8;z+=.5){
  const lean=Math.hypot(height(x+.5,z)-height(x-.5,z),height(x,z+.5)-height(x,z-.5));assert.ok(lean<1.35,`${lean.toFixed(2)} at ${x}, ${z}`);
 }
 for(const [x,z] of big.samples)if(x>-60&&x<-30)for(let a=0;a<8;a++){const r=big.width/2+.3,px=x+Math.cos(a*.785)*r,pz=z+Math.sin(a*.785)*r;assert.ok(Math.abs(height(px,pz)-height(x,z))<.3,`the foot is on the road at ${px.toFixed(1)}, ${pz.toFixed(1)}`);}
});
test('nothing stands on the new track, and no cherry of the road was moved up onto the hill',()=>{
 const places=settlementPlacements('great-plains',plainsPlacements()),track=road('lookout-top'),big=road('village-road');
 for(const p of places)if(!p.decorative&&(p.colliderRadius>0||p.asset==='grass-tuft'))for(const [x,z] of track.samples)assert.ok(Math.hypot(p.x-x,p.z-z)>track.width/2+(p.colliderRadius??0)-.05,p.id+' stands on it');
 for(const tree of cherryPlaces(places)){const [x,z]=big.samples.reduce((a,b)=>Math.hypot(a[0]-tree.x,a[1]-tree.z)<Math.hypot(b[0]-tree.x,b[1]-tree.z)?a:b);assert.ok(height(tree.x,tree.z)-height(x,z)<1.3,tree.id+' stands above the road');}
});
