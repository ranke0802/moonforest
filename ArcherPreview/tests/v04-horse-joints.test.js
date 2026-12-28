// The horse's legs bend at their joints and nowhere else (user 2026-12-26: "말이 발 절 때 관절이 휘어진 다리가 열받아 휘어진 파이프 같음. 관절
// 같게 바꿔줘"), and how he goes lame on the near foreleg. The shipped model (scripts/cast-rig/horse-joints.py) in the game's own actor.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,NullEngine,RawTexture,Scene,Vector3,VertexBuffer} from '@babylonjs/core';
import {GLTFLoader} from '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import '@babylonjs/loaders/glTF/index.js';
import {createWagonHorse} from '../src/v03/wagon-horse.js';
import {decoders} from './helpers/cast-rig.js';
import {skipWaits} from './helpers/skip-waits.js';
skipWaits();

const UNIT=2.05/87; // metres in a unit of the model
async function stand(t,{mounted=false}={}){
 await decoders();t.mock.method(console,'warn',()=>{});
 const file=readFileSync(new URL('../src/v03/models/wagon-horse-rig.glb',import.meta.url));t.mock.method(globalThis,'fetch',async()=>new Response(file));
 t.mock.method(GLTFLoader.prototype,'_loadTextureAsync',async function(_context,_info,assign=()=>{}){const texture=RawTexture.CreateRGBATexture(new Uint8Array([180,160,140,255]),1,1,this.babylonScene);assign(texture);return texture;});
 const engine=new NullEngine({deterministicLockstep:true,lockstepMaxSteps:4}),scene=new Scene(engine);new ArcRotateCamera('eye',0,1.2,6,Vector3.Zero(),scene);scene.useRightHandedSystem=true;t.after(()=>{scene.dispose();engine.dispose();});
 engine.getDeltaTime=()=>1000/60;scene.useConstantAnimationDeltaTime=true;
 const horse=createWagonHorse({scene,mounted,wagon:{x:0,z:0,yaw:0,exact:true},signal:new AbortController().signal});assert.ok(await horse.ready);t.after(()=>horse.dispose());
 const mesh=scene.meshes.find(one=>one.name==='wagon_horse'),skeleton=mesh.skeleton,bind=mesh.getVerticesData(VertexBuffer.PositionKind),slots=mesh.getVerticesData(VertexBuffer.MatricesIndicesKind),weights=mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
 const run=n=>{for(let i=0;i<n;i++)scene.render();},node=name=>scene.transformNodes.find(one=>one.name===name),index=name=>skeleton.bones.findIndex(bone=>bone.name===name);
 // The skin as it is drawn, in the model's units, and one bone's own way of carrying a point.
 const carry=(m,at,p,out)=>{const x=bind[p],y=bind[p+1],z=bind[p+2];out[0]=m[at]*x+m[at+4]*y+m[at+8]*z+m[at+12];out[1]=m[at+1]*x+m[at+5]*y+m[at+9]*z+m[at+13];out[2]=m[at+2]*x+m[at+6]*y+m[at+10]*z+m[at+14];return out;};
 const matrices=()=>{skeleton.prepare(true);return skeleton.getTransformMatrices(mesh);};
 const skin=(m,v,out)=>{out[0]=out[1]=out[2]=0;for(let k=0;k<4;k++){const w=weights[v*4+k];if(!w)continue;carry(m,slots[v*4+k]*16,v*3,one);for(let c=0;c<3;c++)out[c]+=one[c]*w;}return out;},one=[0,0,0];
 return {scene,horse,mesh,bind,run,node,index,matrices,skin,carry};
}
const y=(s,name)=>{const n=s.node(name);n.computeWorldMatrix(true);return n.absolutePosition.y;};
// Which vertices are this leg between two heights of the bind pose.
const parts=new WeakMap();
function part(s,{side,fore,from,to}){const key=[side,fore,from,to].join(),of=parts.get(s)??parts.set(s,new Map()).get(s);if(of.has(key))return of.get(key);const list=[];of.set(key,list);for(let v=0;v<s.bind.length/3;v++){const X=s.bind[v*3]*(side==='L'?1:-1),Y=s.bind[v*3+1],Z=s.bind[v*3+2];if(X>3.5&&X<10.5&&Y>from&&Y<to&&(fore?Z>8&&Z<24:Z<-26&&Z>-40))list.push(v);}return list;}
// The forearm below its muscle, the cannon, and the hoof with the pastern: [bone, from, to].
const FORE=[['fore',28.9,31.8],['fcan',11.2,22],['fhoof',0,5.8]],HIND=[['hcan',11.2,22],['hhoof',0,5.8]];
const STRAIGHT=.12; // units: 3 mm
function straight(s,when){
 const m=s.matrices(),a=[0,0,0],b=[0,0,0];let worst=0;
 for(const side of ['L','R'])for(const fore of [true,false])for(const [bone,from,to] of fore?FORE:HIND){
  const at=s.index(bone+'.'+side)*16,list=part(s,{side,fore,from,to});assert.ok(list.length>25,bone+' has skin: '+list.length);
  for(const v of list){s.skin(m,v,a);s.carry(m,at,v*3,b);const d=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);if(d>worst)worst=d;if(d>=STRAIGHT)assert.fail(`${when}: ${bone}.${side} is bent ${d.toFixed(2)} units at y ${s.bind[v*3+1].toFixed(1)}`);}
 }
 return worst;
}
// How far the knee is folded (degrees, to the back) and how far its front stands before the joint.
function knee(s,side){
 const at=['fore','fcan','fhoof'].map(name=>{const n=s.node(name+'.'+side);n.computeWorldMatrix(true);return n.absolutePosition;}),angle=(p,q)=>Math.atan2(q.z-p.z,p.y-q.y)*180/Math.PI;
 return angle(at[0],at[1])-angle(at[1],at[2]);
}
function thick(s,side){
 const m=s.matrices(),at=s.index('knee.'+side)*16,a=[0,0,0],b=[0,0,0];let most=0;
 // The front of the carpus, held against where the block alone would carry it.
 for(const v of part(s,{side,fore:true,from:24,to:27})){if(s.bind[v*3+2]<18)continue;s.skin(m,v,a);s.carry(m,at,v*3,b);most=Math.max(most,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]));}
 return most;
}

test('walking, galloping, rearing and lame, every leg bone is straight and the knee keeps its front',async t=>{
 const s=await stand(t);let folded=0;s.run(30);straight(s,'standing');
 for(const [clip,frames] of [['Horse_Walk',9],['Horse_Gallop',5],['Horse_Rear',18]]){s.horse.play(clip);s.run(20);for(let i=0;i<8;i++){s.run(frames);straight(s,clip+' '+i);for(const side of ['L','R']){folded=Math.max(folded,knee(s,side));assert.ok(thick(s,side)<.05,clip+': the front of the knee gives way');}}}
 assert.ok(folded>85,'and they did bend: '+folded);
 s.horse.play('Horse_Idle');s.run(30);s.horse.lame(true);s.run(60);let most=0;for(let i=0;i<10;i++){s.run(20);straight(s,'lame '+i);most=Math.max(most,knee(s,'L'));}assert.ok(most>50,'the lame one is folded: '+most);
});
test('he can be ridden the same way: the joints turn on the personal horse too',async t=>{
 const s=await stand(t,{mounted:true});s.horse.play('Horse_Gallop');s.run(20);for(let i=0;i<7;i++){s.run(5);straight(s,'ridden '+i);}
});
test('standing lame: the knee folds to the back only, the tip of the hoof rests on the ground or is off it, never in it',async t=>{
 const s=await stand(t);s.run(30);const hoof=part(s,{side:'L',fore:true,from:-1,to:3}),low=()=>{const m=s.matrices(),a=[0,0,0];let least=9,back=9;for(const v of hoof){s.skin(m,v,a);if(a[1]<least)least=a[1];if(s.bind[v*3+2]<17)back=Math.min(back,a[1]);}return [least,back];};
 s.horse.lame(true);s.run(50);let least=9,most=0,rests=0;
 for(let i=0;i<220;i++){s.run(1);const [tip,heel]=low(),k=knee(s,'L');assert.ok(k>25&&k<75,'the knee: '+k);assert.ok(heel>tip+1.5,'on its tip');least=Math.min(least,tip);most=Math.max(most,tip);if(tip<.8)rests++;}
 assert.ok(least>-.25,'not in the ground: '+least);assert.ok(rests>60,'it rests: '+rests);assert.ok(most>2.5&&most<7,'now and then he takes it up: '+most);
});
test('walking lame: a short time on the bad foot, the head up over it and down onto the sound one; the sound walk has neither',async t=>{
 const s=await stand(t);s.run(10);const hooves={L:part(s,{side:'L',fore:true,from:-1,to:2}),R:part(s,{side:'R',fore:true,from:-1,to:2})},a=[0,0,0];
 const low=side=>{const m=s.matrices();let least=99;for(const v of hooves[side]){s.skin(m,v,a);if(a[1]<least)least=a[1];}return least;};
 const measure=()=>{const on={L:0,R:0},head={L:0,R:0},only={L:0,R:0};let least=9;for(let i=0;i<198;i++){s.run(1);const L=low('L'),R=low('R'),h=y(s,'head')/UNIT;least=Math.min(least,L,R);if(L<1.9)on.L++;if(R<1.9)on.R++;if(L<1.9&&R>2.2){only.L++;head.L+=h;}if(R<1.9&&L>2.2){only.R++;head.R+=h;}}return {on,least,nod:head.L/only.L-head.R/only.R};};
 s.horse.play('Horse_Walk');s.run(60);const sound=measure();s.horse.lame(true);s.run(60);const lame=measure();
 assert.ok(Math.abs(sound.on.L-sound.on.R)<.12*198,'a sound horse stands as long on both: '+JSON.stringify(sound));assert.ok(lame.on.L<sound.on.L*.8&&lame.on.L<lame.on.R*.8,'he is soon off the bad one: '+JSON.stringify({sound,lame}));
 assert.ok(lame.least>sound.least-.3,'and not through the ground: '+lame.least);assert.ok(Math.abs(sound.nod)<1.5,'sound: '+sound.nod);assert.ok(lame.nod>3,'the head: '+lame.nod);
 // He stops: from the walk into the stance without a jump.
 s.horse.play('Horse_Idle');let last=null;for(let i=0;i<60;i++){s.run(1);const k=knee(s,'L');if(last!==null)assert.ok(Math.abs(k-last)<9,'a jump of '+(k-last));last=k;}
});
