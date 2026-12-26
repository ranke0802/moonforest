// The chins of the men and the light on the villagers' heads (v03/face-care.js; user 2026-12-26).
import test from 'node:test';
import assert from 'node:assert/strict';
import {CHINS,chinMove,coverOf,finerHead,newChins,newFaces,roundNormal,shapeChin} from '../src/v03/face-care.js';

test('a chin is wider and stays where the mouth is; Elena has none of it',()=>{
 assert.deepEqual(Object.keys(CHINS).filter(key=>/elena/.test(key)),[]);
 for(const key of ['joachim','youth','chief-son','chief','sword-instructor','smith'])assert.ok(CHINS[key],key);
 assert.equal(CHINS.driver,undefined);   // a generated head of his own, approved as it is (2026-12-26)
 const out=[0,0,0];
 for(const [key,c] of Object.entries(CHINS)){
  chinMove(c,c.x+.020,c.y+(c.mouth-c.y)*.15,c.z-.010,1,out);const wider=(out[0]-c.x)/.020;assert.ok(wider>1.08&&wider<1.6,key+' '+wider.toFixed(2));
  assert.equal(chinMove(c,c.x+.03,c.mouth+.004,c.z-.01,1,out),false,key+': nothing above the mouth');
  assert.equal(chinMove(c,c.x+.03,c.y+.01,c.z-.10,1,out),false,key+': not the neck');
  assert.equal(chinMove(c,c.x+.03,c.y+.01,c.z-.01,0,out),false,key+': not the collar');
  // never through itself: from the middle outward the corners keep their order
  for(let t=-.1;t<=1.05;t+=.05){let last=-1;for(let d=0;d<=.07;d+=.002){chinMove(c,c.x+d,c.y+(c.mouth-c.y)*t,c.z-.02,1,out);assert.ok(out[0]-c.x>=last-1e-9,key);last=out[0]-c.x;}}
  let below=-1;for(let t=-.05;t<=1.1;t+=.01){chinMove(c,c.x,c.y+(c.mouth-c.y)*t,c.z,1,out);assert.ok(out[1]>below,key+' folds at '+t.toFixed(2));below=out[1];}
 }
});
test('what hangs from the head goes with the bound net',()=>{
 const c=CHINS.youth,head=[1,0,0,0,0,1,0,0,0,0,1,0,.004,1.566,-.063,1],back=[1,0,0,0,0,1,0,0,0,0,1,0,-.004,-1.566,.063,1],p=[.012,1.575,.072],n=[0,-.6,.8];
 const bound=Float32Array.from(p),bn=Float32Array.from(n),hung=Float32Array.from([p[0]-.004,p[1]-1.566,p[2]+.063]),hn=Float32Array.from(n);
 assert.equal(shapeChin(c,bound,bn,()=>1),1);assert.equal(shapeChin(c,hung,hn,null,head,back),1);
 for(let k=0;k<3;k++){assert.ok(Math.abs(hung[k]+[.004,1.566,-.063][k]-bound[k])<1e-6);assert.ok(Math.abs(hn[k]-bn[k])<1e-5);}
 assert.ok(Math.abs(Math.hypot(...bn)-1)<1e-5);
});
test('a finer head has no cracks, keeps its corners and stays flat under the drawn face',()=>{
 // an octahedron whose faces have corners of their own (seams everywhere), and one triangle beside it that the head does not hold
 const V=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],F=[[0,2,4],[2,1,4],[1,3,4],[3,0,4],[2,0,5],[1,2,5],[3,1,5],[0,3,5]],positions=[],normals=[],uvs=[],indices=[],joints=[],weights=[],hold=[];
 const add=(v,h)=>{positions.push(...v);normals.push(...v);uvs.push(v[0],v[1]);joints.push(5,2,0,0);weights.push(.75,.25,0,0);hold.push(h);return hold.length-1;};
 for(const f of F)indices.push(...f.map(i=>add(V[i],1)));indices.push(add([1,0,0],1),add([0,-1,0],1),add([3,-3,0],0));
 const made=finerHead({indices,positions:Float32Array.from(positions),normals:Float32Array.from(normals),uvs:Float32Array.from(uvs),joints:Float32Array.from(joints),weights:Float32Array.from(weights)},hold);
 assert.equal(made.divided,8);assert.equal(made.indices.length/3,8*4+1);assert.deepEqual([...made.positions.slice(0,positions.length)],[...Float32Array.from(positions)]);
 const at=i=>[0,1,2].map(d=>made.positions[i*3+d].toFixed(5)).join(),sides=new Map();
 for(let t=0;t<made.indices.length-3;t+=3)for(let k=0;k<3;k++){const a=at(made.indices[t+k]),b=at(made.indices[t+(k+1)%3]);const side=[a,b].sort().join('|');sides.set(side,(sides.get(side)??0)+1);}
 assert.ok([...sides.values()].every(n=>n===2),'closed as it was');
 let out=0;for(let i=positions.length/3;i<made.positions.length/3;i++){const r=Math.hypot(...made.positions.slice(i*3,i*3+3));assert.ok(r>.72&&r<1.01);out=Math.max(out,r);assert.ok(Math.abs([0,1,2,3].reduce((s,k)=>s+made.weights[i*4+k],0)-1)<1e-6);}
 assert.ok(out>.8,'rounder than the straight side');
 const flat=finerHead({indices,positions:Float32Array.from(positions),normals:Float32Array.from(normals),uvs:null,joints:Float32Array.from(joints),weights:Float32Array.from(weights)},hold,()=>0);
 for(let i=positions.length/3;i<flat.positions.length/3;i++)assert.ok(Math.abs(Math.hypot(...flat.positions.slice(i*3,i*3+3))-Math.SQRT1_2)<1e-5);
});
test('the light of a head is that of a round one; a brim and a lining keep their own',()=>{
 const head=[0,1.5,0],n=[.8,0,.6];assert.equal(roundNormal(0,1.585,.112,head,1,n),true);assert.ok(n[2]>.9);assert.ok(Math.abs(Math.hypot(...n)-1)<1e-9);
 const brim=[0,1,0];assert.equal(roundNormal(.18,1.62,0,head,1,brim),false);assert.deepEqual(brim,[0,1,0]);
 const inside=[0,0,-1];assert.equal(roundNormal(0,1.585,.112,head,1,inside),false);
 const coat=[0,0,1];assert.equal(roundNormal(0,1.5,.1,head,.2,coat),false);
});
test('what lies on the face is covered closely, whatever its triangles; a net that cannot be read is left out',()=>{
 const all=coverOf([0,0,0,.05,0,0,0,.05,0],[0,1,2],.008);for(let x=0;x<=.05;x+=.005)for(let y=0;y<=.05-x;y+=.005){let best=1;for(let i=0;i<all.length;i+=3)best=Math.min(best,Math.hypot(all[i]-x,all[i+1]-y));assert.ok(best<.008);}
 assert.deepEqual(coverOf([0,0,0,Infinity,0,0,0,NaN,0],[0,1,2],.008),[]);
});
test('both can be turned off',()=>{
 assert.equal(newChins(),true);assert.equal(newFaces(),true);globalThis.moonforestChins=globalThis.moonforestFaceCare=false;
 try{assert.equal(newChins(),false);assert.equal(newFaces(),false);}finally{delete globalThis.moonforestChins;delete globalThis.moonforestFaceCare;}
});
