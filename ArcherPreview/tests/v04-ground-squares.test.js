// The ground is drawn only where the lens looks (src/ground-squares.js): nothing that can be seen is left out, and it stays the same ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,NullEngine,Scene,StandardMaterial,Vector3} from '@babylonjs/core';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {MOST,RUNS,Squares,cutGround,placeOnCurve} from '../src/ground-squares.js';
import {createTerrainGround} from '../src/terrain-mesh.js';
import {createGreatPlainsV03Terrain} from '../src/great-plains-terrain.js';
import {createVillageTerrain} from '../src/village-terrain.js';
import {createMonsterForestTerrain} from '../src/monster-forest-terrain.js';
import {buildEditedTerrain,publishEditedTerrain} from '../src/terrain-edit.js';
import {setFast} from '../src/fast-switch.js';
import {laneCounts,setDrawLane} from '../src/draw-lane.js';
import {compareFrames} from './helpers/gl-ledger.js';
import {createYard} from './helpers/ledger-village.js';
import {prepareShadowFade} from '../src/village-shadow-fade.js';
import {strip} from '../src/v03/look/kept-strip.js';

const MAPS=[['plains',createGreatPlainsV03Terrain(),310],['village',createVillageTerrain(),105],['forest',createMonsterForestTerrain(),105]];
let seed=11;const some=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
/** A lens behind somebody at x, z of the map: upright or lying phone, near or far, looking up as well. */
function lens(terrain,i){
 const x=(some()-.5)*terrain.size*.95,z=(some()-.5)*terrain.size*.95,a=some()*Math.PI*2,beta=[1.42,1.2,.6,1.75][i%4],far=[6,3,30,5][i%4],h=terrain.heightAt(x,z)+1.5;
 return [new Vector3(x+Math.cos(a)*Math.sin(beta)*far,h+Math.cos(beta)*far,z+Math.sin(a)*Math.sin(beta)*far),new Vector3(x,h,z),i%2?810/1463:1755/810];
}
const seenWith=([eye,target,aspect])=>Matrix.LookAtRH(eye,target,Vector3.Up()).multiply(Matrix.PerspectiveFovRH(.8,aspect,.1,900,false)).m;
/** For every triangle: do all three corners lie beyond one and the same side of what is seen? left, right: of the picture's width only this share. */
function beyond(list,points,m,left=0,right=1){
 const wide=[2*left-1,1-2*right];
 const n=points.length/3,code=new Uint8Array(n);
 for(let i=0,p=0;i<n;i++,p+=3){const x=points[p],y=points[p+1],z=points[p+2],w=x*m[3]+y*m[7]+z*m[11]+m[15];let c=0;for(let k=0;k<3;k++){const v=x*m[k]+y*m[4+k]+z*m[8+k]+m[12+k];if(v<(k?-w:wide[0]*w))c|=1<<k*2;if(v>(k?w:-wide[1]*w))c|=2<<k*2;}code[i]=c;}
 const out=new Uint8Array(list.length/3);for(let t=0;t<out.length;t++)out[t]=(code[list[t*3]]&code[list[t*3+1]]&code[list[t*3+2]])?1:0;return out;
}

test('neighbours on the curve are neighbours on the ground, and every place is taken once',()=>{
 for(const n of [1,2,4,32]){const at=[];for(let r=0;r<n;r++)for(let c=0;c<n;c++){const d=placeOnCurve(n,c,r);assert.equal(at[d],undefined);at[d]=[c,r];}assert.equal(at.length,n*n);for(let d=1;d<at.length;d++)assert.equal(Math.abs(at[d][0]-at[d-1][0])+Math.abs(at[d][1]-at[d-1][1]),1);}
});

test('on three maps, with lenses of every kind: what is left out nobody can see, and little is sent for nothing',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
  for(const [name,terrain,border] of MAPS){
   const mesh=createTerrainGround(scene,terrain,{borderExtension:border}),{squares}=mesh[RUNS],points=mesh.getVerticesData('position'),list=squares.list(),rows=mesh.getIndices();let sent=0,needed=0,most=0;
   // the same triangles, each with its three corners in the same turn
   assert.equal(list.length,rows.length);const word=(l,i)=>l[i]+','+l[i+1]+','+l[i+2],all=new Set();for(let i=0;i<rows.length;i+=3)all.add(word(rows,i));assert.equal(all.size,rows.length/3);for(let i=0;i<list.length;i+=3)assert.ok(all.delete(word(list,i)));assert.equal(all.size,0);
   for(let i=0;i<48;i++){
    const m=seenWith(lens(terrain,i));squares.look(m);const out=beyond(list,points,m),{runs,from,to}=squares;assert.ok(runs<=MOST);let at=0,drawn=0;
    for(let r=0;r<runs;r++){assert.ok(from[r]>=at&&to[r]>from[r]&&from[r]%3===0&&to[r]%3===0);for(let t=at/3;t<from[r]/3;t++)if(!out[t])assert.fail(`${name}, lens ${i}: triangle ${t} may be seen and is not drawn`);at=to[r];drawn+=to[r]-from[r];}
    for(let t=at/3;t<out.length;t++)if(!out[t])assert.fail(`${name}, lens ${i}: triangle ${t} may be seen and is not drawn`);
    assert.equal(squares.drawn,drawn/3);sent+=drawn/3;most=Math.max(most,drawn/3);for(let t=0;t<out.length;t++)if(!out[t])needed++;
   }
   const whole=list.length/3;assert.ok(sent<needed*1.35+48*2500,`${name}: ${Math.round(sent/48)} sent, ${Math.round(needed/48)} needed`);assert.ok(sent/48<whole*.3,`${name}: ${Math.round(sent/48)} of ${whole} on an average`);mesh.dispose();
  }
 }finally{scene.dispose();engine.dispose();}
});

test('one strip of the kept land: of the ground only what lies in it, and nothing of that is left out',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
  const [,terrain,border]=MAPS[0],mesh=createTerrainGround(scene,terrain,{borderExtension:border}),{squares}=mesh[RUNS],points=mesh.getVerticesData('position'),list=squares.list();let whole=0,parts=0;
  for(let i=0;i<24;i++){
   const m=seenWith(lens(terrain,i));squares.look(m);const all=squares.drawn;whole+=all;const n=i%3?3:2,cuts=Array.from({length:n+1},(_,k)=>k/n);
   for(let k=0;k<n;k++){
    assert.equal(squares.look(m,cuts[k],cuts[k+1]),true,'another strip is another choice');assert.equal(squares.look(m,cuts[k],cuts[k+1]),false);parts+=squares.drawn;assert.ok(squares.drawn<=all+1600);const out=beyond(list,points,m,cuts[k],cuts[k+1]),{runs,from,to}=squares,drawn=new Uint8Array(out.length);
    for(let r=0;r<runs;r++)drawn.fill(1,from[r]/3,to[r]/3);for(let t=0;t<out.length;t++)if(!out[t]&&!drawn[t])assert.fail(`lens ${i}, strip ${k} of ${n}: triangle ${t} may be seen and is not drawn`);
   }
  }
  assert.ok(parts<whole*1.9,`all strips together ${Math.round(parts/24)}, the whole ${Math.round(whole/24)}`);mesh.dispose();
 }finally{scene.dispose();engine.dispose();}
});

test('in the picture: only the runs, in one draw where the browser knows how; whole when switched off or when the list on the chip is not ours',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;setDrawLane(false);
 try{
  const camera=new ArcRotateCamera('c',1,1.4,6,new Vector3(0,3,0),scene);camera.fov=.8;const mesh=createTerrainGround(scene,MAPS[1][1],{borderExtension:105}),{squares}=mesh[RUNS],total=mesh.getTotalIndices();mesh.material=new StandardMaterial('g',scene);mesh.freezeWorldMatrix();await mesh.material.forceCompilationAsync(mesh);
  const seen=[],rows=Array.from(mesh.getIndices().slice(0,12));engine.drawElementsType=(mode,from,count)=>seen.push([from,count]);const picture=()=>{seen.length=0;scene.render();return seen.reduce((n,s)=>n+s[1],0);};
  scene.render();assert.equal(picture(),squares.drawn*3);assert.equal(seen.length,squares.runs);assert.ok(squares.drawn>1000&&squares.drawn*3<total/3,'drawn '+squares.drawn);const first=squares.drawn;camera.alpha+=2;picture();assert.notEqual(squares.drawn,first,'the lens has turned');
  // while a strip is drawn only what lies in it; afterwards all of it again
  const wide=picture();strip.from=.7;strip.to=1;try{assert.ok(picture()<wide*.8);}finally{strip.from=0;strip.to=1;}assert.equal(picture(),wide);
  // looking up at the sky from above everything: nothing of it, and no draw at all
  camera.setPosition(new Vector3(0,60,0));camera.setTarget(new Vector3(0,90,1));assert.equal(picture(),0);assert.equal(seen.length,0);camera.setTarget(new Vector3(0,3,0));camera.setPosition(new Vector3(5,5,2));
  setFast('squares',false);assert.equal(picture(),total);assert.equal(seen.length,1);setFast('squares',true);assert.ok(picture()<total/3);
  // The list as everybody else reads it is what it was.
  assert.deepEqual(Array.from(mesh.getIndices().slice(0,12)),rows);
  // The graphics chip has lost everything: Babylon lays the list in rows, all of it is drawn; then ours is there again.
  mesh.geometry._rebuild();assert.equal(picture(),total);engine.onContextRestoredObservable.notifyObservers(engine);assert.ok(picture()<total/3);
  // Several runs in one draw.
  const calls=[];engine._gl={TRIANGLES:4,UNSIGNED_SHORT:0x1403,UNSIGNED_INT:0x1405,getExtension:name=>name==='WEBGL_multi_draw'?{multiDrawElementsWEBGL:(mode,counts,a,type,offsets,b,n)=>calls.push([type,Array.from(counts).slice(a,a+n),Array.from(offsets).slice(b,b+n)]),multiDrawElementsInstancedWEBGL:(mode,counts,a,type,offsets,b,pieces,c,n)=>{assert.deepEqual(Array.from(pieces).slice(c,c+n),new Array(n).fill(1));calls.push([type,Array.from(counts).slice(a,a+n),Array.from(offsets).slice(b,b+n)]);}}:null};engine.applyStates=()=>{};
  engine.onContextRestoredObservable.notifyObservers(engine);let together=0;
  for(let i=0;i<12;i++){camera.alpha+=.5;calls.length=0;const alone=picture();if(squares.runs===1){assert.equal(alone,squares.drawn*3);continue;}together++;assert.equal(alone,0);assert.equal(calls.length,1);const [type,counts,offsets]=calls[0];assert.equal(type,0x1403);assert.equal(counts.length,squares.runs);for(let r=0;r<squares.runs;r++){assert.equal(offsets[r],squares.from[r]*2);assert.equal(counts[r],squares.to[r]-squares.from[r]);}}
  assert.ok(together>8);calls.length=0;mesh[RUNS].draw(mesh.subMeshes[0],1);assert.equal(calls.length,squares.runs>1?1:0);engine._gl=undefined;
  // It goes with its mesh.
  const before=engine.onContextRestoredObservable.observers.length;mesh.dispose();await new Promise(r=>setTimeout(r,20));assert.equal(engine.onContextRestoredObservable.observers.length,before-1);
 }finally{setDrawLane(true);setFast('squares',true);scene.dispose();engine.dispose();}
});

test('the short way of a draw sends the same as Babylon\'s own; also where the ground is drawn as one instance of itself, as in the game',async()=>{
 for(const [how,kind] of [['alone','drawElements'],['one instance','drawElementsInstanced']]){
  const yard=await createYard({frames:40}),{scene,camera}=yard,mesh=createTerrainGround(scene,MAPS[1][1],{borderExtension:105});mesh.material=new StandardMaterial('g',scene);mesh.receiveShadows=true;mesh.freezeWorldMatrix();if(how!=='alone')prepareShadowFade(mesh);
  const truth=()=>{setDrawLane(false);try{return yard.truth();}finally{setDrawLane(true);}},{squares}=mesh[RUNS],draws=()=>yard.frame().filter(e=>e.kind===kind).length;
  for(let i=0;i<20;i++)yard.draw();const {lane,native}=laneCounts;yard.draw();assert.ok(laneCounts.lane>lane);assert.equal(laneCounts.native,native,how+': all by lane');
  for(let i=0;i<5;i++){camera.alpha+=.7;for(let k=0;k<3;k++)yard.draw();assert.deepEqual(compareFrames(truth(),yard.frame()),[],how+', turn '+i);assert.ok(squares.drawn>0&&squares.drawn<mesh.getTotalIndices()/3/2);}
  const drawn=draws();setFast('squares',false);const whole=draws();setFast('squares',true);assert.ok(squares.runs>1);assert.equal(drawn-whole,squares.runs-1,how);
  const {_activeIndices:sum}=scene;setFast('squares',false);yard.draw();const all=sum.current;setFast('squares',true);yard.draw();assert.equal(all-sum.current,mesh.getTotalIndices()-squares.drawn*3,'what is counted is what is drawn');
  // Somebody moves it: then all of it is drawn, at its new place; and back.
  mesh.unfreezeWorldMatrix();mesh.position.y=.5;for(let k=0;k<2;k++)assert.deepEqual(compareFrames(truth(),yard.frame()),[],how+', moved');assert.equal(draws(),whole);mesh.position.y=0;assert.deepEqual(compareFrames(truth(),yard.frame()),[],how+', back');assert.equal(draws(),drawn);scene.dispose();
 }
});

test('ground that has been levelled is measured anew',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
  const terrain=createVillageTerrain(),world={scene,terrain,ground:createTerrainGround(scene,terrain,{})},{squares}=world.ground[RUNS],before=squares.boxes.slice();
  publishEditedTerrain(world,buildEditedTerrain(terrain,terrain.heights.slice(),[{x:10,z:10,halfWidth:4,halfDepth:4,blend:2,height:30}]));
  assert.notDeepEqual(squares.boxes,before);assert.ok(squares.boxes[(squares.boxes.length/6-1)*6+4]>=30,'the highest of all');assert.equal(cutGround(world.ground),null,'once');
 }finally{scene.dispose();engine.dispose();}
});
