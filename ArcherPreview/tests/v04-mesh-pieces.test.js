// One large still net is drawn only where the lens looks (src/mesh-pieces.js): it stays the same net, nothing that can be seen is left out, also in one strip of the kept land and in the sun's map, and behind the lens nothing of it is sent.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import '@babylonjs/core/Meshes/instancedMesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {MOST,PIECE,Pieces,cutIntoPieces} from '../src/mesh-pieces.js';
import {RUNS} from '../src/ground-squares.js';
import {setFast} from '../src/fast-switch.js';
import {strip} from '../src/v03/look/kept-strip.js';

let seed=3;const some=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
// a village of 420 houses of twelve triangles, 80 by 90 metres
const points=[],indices=[];for(let h=0;h<420;h++){const x=(some()-.5)*80,z=(some()-.5)*90,w=1+some()*3,d=1+some()*3,t=2+some()*7,o=points.length/3;for(let k=0;k<8;k++)points.push(x+(k&1?w:-w)/2,k&2?t:0,z+(k&4?d:-d)/2);for(const f of [0,2,1,1,2,3,4,5,6,5,7,6,0,1,4,1,5,4,2,6,3,3,6,7,0,4,2,2,4,6,1,3,5,3,7,5])indices.push(o+f);}
const net=Uint32Array.from(indices),keys=list=>{const s=[];for(let i=0;i<list.length;i+=3)s.push(list[i]+' '+list[i+1]+' '+list[i+2]);return s;};
const lens=(eye,aim,shape=2.1)=>Matrix.LookAtRH(eye,aim,Vector3.Up()).multiply(Matrix.PerspectiveFovRH(.8,shape,.1,900,false));
// places on a triangle: its corners, its middle, the middles of its sides
const marks=(list,i)=>{const p=[0,1,2].map(k=>list[i*3+k]*3).map(o=>[points[o],points[o+1],points[o+2]]),mid=(a,b)=>a.map((v,k)=>(v+b[k])/2);return [...p,mid(p[0],p[1]),mid(p[1],p[2]),mid(p[0],p[2]),p[0].map((v,k)=>(v+p[1][k]+p[2][k])/3)];};
const inside=(m,[x,y,z],from=-1,to=1)=>{const w=x*m[3]+y*m[7]+z*m[11]+m[15],u=(x*m[0]+y*m[4]+z*m[8]+m[12])/w,v=(x*m[1]+y*m[5]+z*m[9]+m[13])/w;return w>.1&&u>=from&&u<=to&&Math.abs(v)<=1;};
const sentBy=p=>{const s=new Set();for(let r=0;r<p.runs;r++)for(let i=p.from[r];i<p.to[r];i+=3)s.add(i/3);return s;};

test('the same triangles in another order, every one inside the box of its piece',()=>{
 const p=new Pieces(net,points);assert.deepEqual(keys(p.list).sort(),keys(net).sort());assert.equal(p.count,Math.ceil(net.length/3/PIECE));
 let wide=0;for(let b=0;b<p.count;b++){const B=p.boxes.subarray(b*6,b*6+6);wide+=(B[3]-B[0])*(B[5]-B[2]);for(let i=b*p.size;i<Math.min(p.total,(b+1)*p.size);i++)for(let k=0,o=p.list[i]*3;k<3;k++)assert.ok(points[o+k]>=B[k]-1e-3&&points[o+k]<=B[k+3]+1e-3);}
 assert.ok(wide<80*90*2.2,'they are neighbours: all boxes together '+wide.toFixed(0)+' m2');
});
test('whatever has a place in the picture is sent; behind the lens nothing is; one strip of it holds what is in that strip',()=>{
 const p=new Pieces(net,points);let sent=0,seen=0;
 for(let i=0;i<60;i++){
  const eye=new Vector3((some()-.5)*150,1+some()*12,(some()-.5)*160),yaw=some()*6.283,m=lens(eye,eye.add(new Vector3(Math.sin(yaw),-.1-some()*.2,Math.cos(yaw))),i%3?2.1:.5).m,all=[];p.look(m);const s=sentBy(p);assert.ok(p.runs<=MOST);assert.equal(s.size,p.drawn);sent+=s.size;
  for(let q=0;q<net.length/3;q++)if(marks(p.list,q).some(at=>inside(m,at))){all.push(q);assert.ok(s.has(q),'lens '+i+': triangle '+q+' is in the picture and is not sent');}seen+=all.length;
  assert.equal(p.look(m),false,'the same lens: no new choice');for(let k=0;k<3;k++){p.look(m,k/3,(k+1)/3);const one=sentBy(p);for(const q of all)if(marks(p.list,q).some(at=>inside(m,at,k*2/3-1,(k+1)*2/3-1)))assert.ok(one.has(q),`lens ${i}, strip ${k}`);}
 }
 assert.ok(sent<60*net.length/3*.6,`${sent/60} of ${net.length/3} sent, ${seen/60} seen`);p.look(lens(new Vector3(0,3,60),new Vector3(0,3,70)).m);assert.equal(p.runs,0);assert.equal(p.drawn,0);
});
test('on a mesh of the map: its one instance is asked where it stands, the sun by her own numbers, and any other case is drawn whole as before',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const camera=new FreeCamera('c',new Vector3(0,3,0),scene);camera.fov=.8;const make=()=>{const mesh=new Mesh('works',scene),data=new VertexData();data.positions=points;data.indices=[...net];data.applyToMesh(mesh);return mesh;};
 const mesh=make(),copy=mesh.createInstance('one');copy.position.set(200,0,0);copy.rotation.y=1;copy.computeWorldMatrix(true);let light=null,dark=false;engine.getColorWrite=()=>!dark;const cut=cutIntoPieces(mesh,{sun:()=>light}),part=mesh.subMeshes[0],calls=[];
 assert.ok(cut&&mesh[RUNS]===cut);assert.deepEqual(keys([...mesh.getIndices()]).sort(),keys(net).sort());engine.drawElementsType=(mode,from,count,many)=>{calls.push([from,count,many]);};
 const look=(eye,aim)=>{const v=Matrix.LookAtRH(eye,aim,Vector3.Up());scene.setTransformMatrix(v,Matrix.PerspectiveFovRH(.8,2,.1,900,false));},ask=()=>{calls.length=0;const n=cut.draw(part,1);assert.equal(calls.reduce((s,c)=>s+c[1],0),n);assert.ok(calls.every(c=>c[2]===1));return n;};
 look(new Vector3(120,3,0),new Vector3(200,3,0));const near=ask();assert.ok(near>net.length*.3);look(new Vector3(120,3,0),new Vector3(40,3,0));assert.equal(ask(),0,'it stands behind the lens');look(new Vector3(-20,3,0),new Vector3(0,3,60));assert.equal(ask(),0,'where the net itself would lie there is nothing');
 // the sun's map: not the lens's numbers; no sun known: all of it
 dark=true;assert.equal(ask(),net.length);light={getTransformMatrix:()=>Matrix.LookAtRH(new Vector3(200,60,0),new Vector3(200,0,1),Vector3.Up()).multiply(Matrix.OrthoOffCenterRH(-14,14,-14,14,1,20,false))};const lit=ask();assert.ok(lit>0&&lit<net.length*.5,'round her only: '+lit/3);dark=false;
 setFast('pieces',false);assert.equal(ask(),net.length);setFast('pieces',true);assert.equal(ask(),0);const second=mesh.createInstance('two');assert.equal(ask(),net.length,'two of them are drawn whole');second.dispose();
 // a small net and one that is cut already stay as they are
 assert.equal(cutIntoPieces(mesh),null);const small=new Mesh('small',scene),data=new VertexData();data.positions=points.slice(0,240);data.indices=[...net.subarray(0,360)];data.applyToMesh(small);assert.equal(cutIntoPieces(small),null);assert.deepEqual([strip.from,strip.to],[0,1]);
 scene.dispose();engine.dispose();
});
