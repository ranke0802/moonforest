// The drifting petals ask for the ground under them only when they can have come down to it (src/v03/cherry-trees.js, ?fast-petals=0), and beyond the
// village gate by the quick way (src/great-plains-terrain.js). What is seen is the same to the last bit.
import test from 'node:test';import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera.js';
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {greatPlainsHeight,quickPlainsHeight} from '../src/great-plains-terrain.js';
import {PLAINS_STREAM} from '../src/great-plains-layout-base.js';
import {villageToPlains} from '../src/village-plains-boundary.js';
import {VILLAGE_BLOSSOMS} from '../src/v03/village-blossoms.js';
import {setFast} from '../src/fast-switch.js';
import {RISE,createCherryRoad} from '../src/v03/cherry-trees.js';

const there=(x,z)=>{const p=villageToPlains({x,z});return quickPlainsHeight(p.x,p.z);};
test('the quick height of the plains is the same number everywhere, at the stream too',()=>{
 for(let x=-107;x<108;x+=2.37)for(let z=-107;z<108;z+=2.41)assert.equal(quickPlainsHeight(x,z),greatPlainsHeight(x,z),x+' '+z);
 for(let i=0;i<PLAINS_STREAM.length;i+=5){const [sx,sz]=PLAINS_STREAM[i];for(const away of [0,1.19,1.2,1.21,3,4.39,4.4,4.41,6])for(const [dx,dz] of [[1,0],[0,1],[-.6,.8]]){const x=sx+dx*away,z=sz+dz*away;assert.equal(quickPlainsHeight(x,z),greatPlainsHeight(x,z),x+' '+z);}}
});
test('round the trees beyond the gate the ground rises well under what the petals reckon with',()=>{
 // A petal comes at most some 20 m from its tree before it is down.
 let steepest=0;for(let across=-34;across<=26;across+=1.5){let a=null;for(let z=56;z<=175;z+=.1){const h=there(across,z);if(a!==null)steepest=Math.max(steepest,Math.abs(h-a)/.1);a=h;}}
 for(let z=56;z<=175;z+=1.5){let a=null;for(let x=-34;x<=26;x+=.1){const h=there(x,z);if(a!==null)steepest=Math.max(steepest,Math.abs(h-a)/.1);a=h;}}
 assert.ok(steepest>.2&&steepest<RISE*.75,'steepest '+steepest);
});
test('every petal is where it was, picture for picture, and the ground is asked a fraction as often',async()=>{
 const run=async quick=>{
  setFast('petals',quick);let seed=20261230,asked=0;const random=()=>(seed=(seed*16807)%2147483647)/2147483647,engine=new NullEngine({renderWidth:800,renderHeight:400}),scene=new Scene(engine);scene.useRightHandedSystem=true;
  new ArcRotateCamera('c',-Math.PI/2,1.3,8,new Vector3(-4,1.4,84),scene);
  const load=async()=>{const meshes=['cherry-near','cherry-far','cherry-swatch'].map(name=>{const mesh=CreateBox(name,{size:1},scene);mesh.material=new StandardMaterial(name,scene);return mesh;});return {meshes,materials:[],transformNodes:[],own(){},dispose(){for(const mesh of meshes)mesh.dispose();}};};
  const road=createCherryRoad({world:{},scene,places:VILLAGE_BLOSSOMS,season:'bloom',random,load,shadows:false,ground:(x,z)=>{asked++;return there(x,z);}});await road.settled;scene.render();
  const petals=scene.getMeshByName('v04-cherry-petals'),pictures=[];asked=0;let most=0;
  // Uneven pictures as on a phone: 60 a second, 45, a hitch.
  for(let i=0;i<2400;i++){road.update([1/60,1/60,1/45,.1][i%97===96?3:i%3]);const n=petals.thinInstanceCount;most=Math.max(most,n);if(i%4===0)pictures.push([n,...petals._thinInstanceDataStorage.matrixData.subarray(0,16*n)]);}
  road.dispose();scene.dispose();engine.dispose();return {pictures,asked,most,next:random()};
 };
 try{
  const before=await run(false),now=await run(true);
  assert.ok(before.most>20,'petals in the air: '+before.most);assert.deepEqual(now.pictures,before.pictures);assert.equal(now.next,before.next,'as many random numbers were drawn');
  assert.ok(now.asked<before.asked/3,`${before.asked} -> ${now.asked}`);
 }finally{setFast('petals',true);}
});
