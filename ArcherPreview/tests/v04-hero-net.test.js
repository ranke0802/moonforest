// The heroine under a shorter list of triangles while she is small in the picture (src/v03/hero-net.js): the shipped model, no pictures.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {createWarriorRig} from './helpers/warrior-rig.js';
import {mergePlayerMeshes} from '../src/player-mesh-merge.js';
import {createHeroNet,HERO_NET,wholeHero} from '../src/v03/hero-net.js';

const engine=new NullEngine({renderWidth:1170,renderHeight:540,textureSize:512,deterministicLockstep:false,lockstepMaxSteps:4}),scene=new Scene(engine);scene.useRightHandedSystem=true;
const rig=await createWarriorRig(scene);mergePlayerMeshes(rig.container,{keep:['Bunnyguard_Shield','Golden_Oathblade']});
const root=new TransformNode('she',scene),camera=new ArcRotateCamera('eye',Math.PI/2,1.25,8.5,new Vector3(0,.8,0),scene);camera.fov=.8;scene.activeCamera=camera;
const mesh=name=>rig.container.meshes.find(m=>m.name===name),body=mesh('Warrior_Body_primitive0'),hair=mesh('Warrior_Hair'),hull=mesh('Warrior_Body_Outline'),sword=mesh('Golden_Oathblade');
const was=new Map(rig.container.meshes.filter(m=>m.geometry).map(m=>[m,Array.from(m.getIndices())]));
const shell=body.clone('ink over the body',null,true);shell.metadata={moonforestOutline:true};// a hull drawn from the body's own corners, as character-outlines.js makes them
const asking=()=>scene.onBeforeRenderObservable.observers.filter(o=>!o._willBeUnregistered).length;
let close=false;const make=()=>createHeroNet({scene,root,meshes:rig.container.meshes,height:1.6,key:'test',closed:()=>close});
const net=make();await net.settled;
const stand=(far,view=net)=>{camera.radius=far;camera.getViewMatrix(true);view.look();return view.level;},range=m=>[m.subMeshes[0].indexStart,m.subMeshes[0].indexCount];
const drawn=m=>{const [from,n]=range(m);return m.geometry._indices.subarray(from,from+n);};

test('each list is made of her own corners, face and hands are whole, and the second one is a third of her',()=>{
 const all=[0,0,0,0];for(const s of net.inspect().shapes)s.triangles.forEach((n,i)=>{all[i]+=n;});
 assert.ok(all[0]>90000);assert.ok(all[1]<all[0]*.52&&all[1]>all[0]*.35,all.join());assert.ok(all[2]<all[0]*.36&&all[2]>all[0]*.22,all.join());assert.ok(all[3]<all[2]*.65,all.join());
 const joints=body.getVerticesData('matricesIndices'),weights=body.getVerticesData('matricesWeights'),bones=body.skeleton.bones,hand=i=>{let w=0;for(let k=i*4;k<i*4+4;k++)if(/Hand/.test(bones[joints[k]].name))w+=weights[k];return w>.5;};
 const full=was.get(body),own=new Set(full),hands=[];for(let i=0;i<full.length;i+=3)if(hand(full[i])&&hand(full[i+1])&&hand(full[i+2]))hands.push([full[i],full[i+1],full[i+2]].join());assert.ok(hands.length>1500,'hands '+hands.length);
 for(const far of [6.5,8.5,17]){
  stand(far);const list=drawn(body),have=new Set();assert.ok(list.length<full.length);
  for(let i=0;i<list.length;i+=3){assert.ok(own.has(list[i])&&own.has(list[i+1])&&own.has(list[i+2]));for(const [a,b,c] of [[0,1,2],[1,2,0],[2,0,1]])have.add([list[i+a],list[i+b],list[i+c]].join());}
  // a hand's corner may close a seam with its twin, no more
  const missing=hands.filter(t=>!have.has(t)).length;assert.ok(missing<=hands.length*.01,far+' m: '+missing+' of '+hands.length+' triangles of the hands are gone');
 }
 stand(1);
});

test('which list is drawn follows from the points of the picture, a tenth later on the way back',()=>{
 assert.equal(stand(3),0);assert.equal(stand(8.5),2);assert.equal(stand(17),3);assert.equal(stand(8.5),2);assert.equal(stand(3),0);
 const edge=error=>{let a=1,b=60;for(let i=0;i<40;i++){const m=(a+b)/2;stand(1);stand(m);if(net.points*error<HERO_NET.most)b=m;else a=m;}return b;};
 HERO_NET.errors.forEach((error,i)=>{const at=edge(error);stand(1);assert.equal(stand(at*.995),i,'not yet');assert.equal(stand(at*1.005),i+1,'now');assert.equal(stand(at*.95),i+1,'still, a little nearer');assert.equal(stand(at*.85),i,'and back');});
 // a larger picture of the same place shows more of her
 const height=engine.getRenderHeight;stand(1);assert.equal(stand(8.5),2);engine.getRenderHeight=()=>1440;try{assert.equal(stand(8.5),0);}finally{engine.getRenderHeight=height;}
 const fov=camera.fov;assert.equal(stand(8.5),2);camera.fov=.3;assert.equal(stand(8.5),0,'a long lens');camera.fov=fov;assert.equal(stand(8.5),2);
});

test('whoever is close sees her whole in the same picture',()=>{
 assert.equal(stand(8.5),2);close=true;assert.equal(stand(8.5),0);assert.deepEqual(range(body),[0,was.get(body).length]);assert.deepEqual(Array.from(drawn(hair)),was.get(hair));close=false;assert.equal(stand(8.5),2);
 // the character window draws her outside the frame, with the camera brought close for that one drawing
 assert.equal(wholeHero(scene,()=>range(body)[1]),was.get(body).length);assert.equal(net.level,2);assert.throws(()=>wholeHero(scene,()=>{throw new Error('no picture');}),/no picture/);assert.equal(net.level,2);
 net.hold(0);assert.equal(stand(8.5),0);net.hold(3);assert.equal(stand(3),3);net.hold();assert.equal(stand(8.5),2);
});

test('ink over a skin changes with it, to a list of its own; a range of somebody else stays',()=>{
 stand(3);assert.deepEqual(range(shell),range(body));stand(8.5);const whole=was.get(body).length,[from,ink]=range(shell);assert.notEqual(from,range(body)[0]);assert.ok(ink<whole*.65&&ink>whole*.1,ink+' of '+whole);assert.notDeepEqual(range(hull),[0,was.get(hull).length]);
 const late=body.clone('glow',null,true);stand(3);stand(8.5);assert.deepEqual(range(late),range(body),'what is laid over her later goes with her');
 late.metadata={moonforestOutline:true};stand(8.5);assert.deepEqual(range(late),range(shell),'and as ink with her ink');late.dispose();
 const twin=body.clone('somebody else',null,true);twin.skeleton=body.skeleton.clone('his','his');stand(8.5);assert.deepEqual(range(twin),[0,was.get(body).length],'he may be nearer than she is');stand(3);stand(8.5);assert.deepEqual(range(twin),[0,was.get(body).length]);twin.skeleton.dispose();twin.dispose();
 const part=shell.subMeshes[0];part.indexStart=30;part.indexCount=60;stand(3);stand(8.5);assert.deepEqual(range(shell),[30,60]);part.indexStart=from;part.indexCount=ink;
});

test('whoever asks for her triangles gets the whole list, and after a lost picture both come back',()=>{
 stand(8.5);for(const m of [body,hair,sword]){assert.deepEqual(Array.from(m.getIndices()),was.get(m));assert.equal(m.getTotalIndices(),was.get(m).length);assert.equal(m.geometry.getIndices(false,true).length,was.get(m).length);}
 const make=engine.createIndexBuffer;let sent=null;engine.createIndexBuffer=function(list,...rest){sent=list;return make.call(this,list,...rest);};try{body.geometry._rebuild();}finally{engine.createIndexBuffer=make;}
 assert.ok(sent.length>was.get(body).length);assert.ok(sent instanceof Uint16Array,'short numbers: she has fewer than 65,535 corners');
 // another sword and back: whole at first, then as far away as she is
 const {geometry}=sword,other=body.geometry.copy('other');stand(8.5);other.applyToMesh(sword);stand(8.5);geometry.applyToMesh(sword);assert.equal(sword.geometry,geometry);assert.equal(stand(8.5),2);assert.ok(range(sword)[1]<was.get(sword).length*.3,range(sword).join());
});

test('without it she is what she was',()=>{
 stand(8.5);const before=asking();net.dispose();net.dispose();assert.equal(asking(),before-1);
 for(const [m,list] of was){assert.deepEqual(range(m),[0,list.length],m.name);assert.deepEqual(Array.from(m.geometry._indices),list,m.name);assert.equal(Object.hasOwn(m.geometry,'getIndices'),false);}
 assert.deepEqual(range(shell),[0,was.get(body).length]);
});

test('thrown away before the lists are there: nothing is touched',async()=>{
 const before=asking(),two=make();two.dispose();await two.settled;assert.deepEqual(range(body),[0,was.get(body).length]);assert.equal(asking(),before);assert.equal(two.inspect().shapes.length,0);
 // the lists are known now: they are there at once, and a model that goes takes them with it
 const three=make();await three.settled;assert.equal(stand(8.5,three),2);const held=body.geometry._indices;three.dispose(true);assert.equal(body.geometry._indices,held);assert.equal(asking(),before);assert.equal(three.inspect().shapes.length,0);
});
test.after(()=>{scene.dispose();engine.dispose();});
