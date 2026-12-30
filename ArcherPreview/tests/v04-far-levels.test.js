import test from 'node:test';
import assert from 'node:assert/strict';
import {clusterDecimate,decimateToBudget} from '../src/v04/cluster-decimate.js';

// The far levels of the scenery are searched for by counting (2026-12-30). The plain way, building every grid whole, stays here as the measure.
function plain(geometry,maxTriangles,{maxCells=14,stem=null}={}){
 let chosen=null;
 for(let cells=2;cells<=maxCells;cells++){const result=clusterDecimate(geometry,cells,{stem});if(result.triangles>maxTriangles)break;if(result.triangles>0)chosen={...result,cells};}
 return chosen;
}
const random=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
function shape(r,{vertices,triangles,kind}){
 const positions=new Float32Array(vertices*3),uv=new Float32Array(vertices*2),normal=new Float32Array(vertices*3);
 for(let i=0;i<vertices;i++){
  const a=r()*Math.PI*2,h=r();
  if(kind==='tree'){const trunk=h<.35,wide=trunk?.12+.05*r():1.4*Math.sin((h-.3)*3.4)*Math.sqrt(r());positions.set([Math.cos(a)*wide,h*6-1,Math.sin(a)*wide],i*3);}
  else if(kind==='flat')positions.set([r()*9-2,0,r()*3],i*3);
  else positions.set([r()*2-1,Math.round(r()*4)/2,r()*r()*3],i*3);
  uv.set([r(),r()],i*2);normal.set([r()-.5,r()-.5,r()-.5],i*3);
 }
 const indices=new Uint32Array(triangles*3);
 // Neighbours mostly, some across, some twice, some of no width: what models have.
 for(let t=0;t<triangles;t++){const a=Math.floor(r()*vertices),near=()=>Math.min(vertices-1,Math.max(0,a+Math.floor(r()*24)-12));const row=r()<.06&&t?[indices[t*3-1],indices[t*3-3],indices[t*3-2]]:r()<.05?[a,a,near()]:[a,near(),r()<.1?Math.floor(r()*vertices):near()];indices.set(row,t*3);}
 return {positions,indices:r()<.5?indices:Array.from(indices),attributes:{uv:{data:uv,size:2},normal:{data:normal,size:3}}};
}
const plainOf=value=>value&&{...value,positions:[...value.positions],attributes:Object.fromEntries(Object.entries(value.attributes).map(([k,v])=>[k,{size:v.size,data:[...v.data]}]))};

test('the counted search ends at the same grid with the same triangles, attributes and order, on 400 shapes',()=>{
 const r=random(4711);let found=0,none=0;
 for(let n=0;n<400;n++){
  const kind=['tree','box','flat'][n%3],g=shape(r,{vertices:4+Math.floor(r()*r()*900),triangles:1+Math.floor(r()*r()*1600),kind}),budget=Math.floor(r()*r()*900);
  const stem=n%4===0?{below:.05+r()*.4,finer:1+Math.floor(r()*3)}:null,maxCells=n%7===0?2+Math.floor(r()*20):14;
  const was=plain(g,budget,{stem,maxCells}),is=decimateToBudget(g,budget,{stem,maxCells});
  assert.deepEqual(plainOf(is),plainOf(was),`shape ${n}`);was?found++:none++;
 }
 assert.ok(found>100&&none>10,`${found} found, ${none} without a grid that fits`);
});

test('a point, a line and a shape without triangles end as they did',()=>{
 for(const positions of [[0,0,0,0,0,0,0,0,0],[0,0,0,1,0,0,2,0,0]])for(const indices of [[],[0,1,2]]){const g={positions:new Float32Array(positions),indices,attributes:{}};assert.deepEqual(plainOf(decimateToBudget(g,9)),plainOf(plain(g,9)));}
});
