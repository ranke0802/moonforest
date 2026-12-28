// The driver's reins (user 2026-12-23: "컷씬에서 마부가 마차 끌 때 고삐가 없네"): from the bit through the pad's rings into his two fists, clear
// of the horse in everything it does; off his hands they fall over the shafts or to the ground; nothing of them stays behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,NullEngine,RawTexture,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {GLTFLoader} from '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {WAGON_SEAT} from '../src/v03/wagon-model.js';
import {TURN,createReinsGrip,createReinsman,createWagonReins} from '../src/v03/wagon-reins.js';
import {createWagonHorse} from '../src/v03/wagon-horse.js';
import {bareCast,decoders} from './helpers/cast-rig.js';

const AHEAD=3.55,FRONT=9,BACK=11,POINTS=25;
async function stage(t){
 const scene=new Scene(new NullEngine());scene.useRightHandedSystem=true;const camera=new ArcRotateCamera('c',0,1,8,new Vector3(0,1.4,3),scene);scene.getEngine().getDeltaTime=()=>1000/30;
 const horse=await bareCast.load(scene,new URL('../src/v03/models/wagon-horse-rig.glb',import.meta.url)),root=new TransformNode('horse',scene),inner=new TransformNode('inner',scene);inner.parent=root;for(const node of horse.rootNodes)node.parent=inner;inner.scaling.setAll(2.05/87);root.position.z=AHEAD;
 const world={scene,camera,mapId:'great-plains',terrain:{heightAt:()=>0},shadows:null,lighting:null},driver=createPartyBody({world,id:'driver',height:WAGON_SEAT.height,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await driver.load();
 const F=WAGON_SEAT.feet;driver.show(true);driver.at(F[0],F[1],F[2],0);driver.play('Sit_Ride',{rate:0});driver.pose(1/30);
 const clips=new Map(horse.animationGroups.map(group=>[group.name,group])),before={meshes:scene.meshes.length,materials:scene.materials.length,watchers:scene.onBeforeCameraRenderObservable.observers.length};
 const reins=createWagonReins({scene,root,nodes:horse.transformNodes,like:horse.meshes.find(mesh=>mesh.name==='harness')});
 t.after(()=>{reins.dispose();driver.dispose();scene.dispose();scene.getEngine().dispose();});
 return {scene,horse,root,driver,reins,before,skin:horse.meshes.find(mesh=>mesh.name!=='harness'&&mesh.getTotalVertices()),
  at(name,k){for(const group of clips.values())group.stop();const group=clips.get(name);group.start(false,1,group.from,group.to,false);group.goToFrame(group.from+(group.to-group.from)*k);group.pause();for(const node of horse.transformNodes)node.computeWorldMatrix(true);},
  point(i){const L=reins.line;return new Vector3(L[i*3],L[i*3+1],L[i*3+2]+AHEAD);}};
}
// How far a point is outside a skin: its nearest triangle, and whether most of five rays from it leave through an odd number of them.
function skinOf(mesh){mesh.skeleton.prepare(true);const p=mesh.getPositionData(true,true),m=mesh.computeWorldMatrix(true).m,o=new Float32Array(p.length);for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2];o[i]=x*m[0]+y*m[4]+z*m[8]+m[12];o[i+1]=x*m[1]+y*m[5]+z*m[9]+m[13];o[i+2]=x*m[2]+y*m[6]+z*m[10]+m[14];}return {o,I:mesh.getIndices()};}
const RAYS=[[.31,.92,.23],[-.41,.83,-.37],[.87,.35,.34],[-.88,.32,-.35],[.1,.2,.97]],NEAR=.05;
function clearance({o,I},P){
 let least=NEAR*NEAR;const a=new Vector3(),b=new Vector3(),c=new Vector3(),q=new Vector3();
 for(let t=0;t<I.length;t+=3){const i=I[t]*3,j=I[t+1]*3,k=I[t+2]*3;let apart=false;for(let n=0;n<3&&!apart;n++){const v=n===0?P.x:n===1?P.y:P.z;apart=Math.min(o[i+n],o[j+n],o[k+n])>v+NEAR||Math.max(o[i+n],o[j+n],o[k+n])<v-NEAR;}if(apart)continue;Vector3.FromArrayToRef(o,i,a);Vector3.FromArrayToRef(o,j,b);Vector3.FromArrayToRef(o,k,c);const d=Vector3.ProjectOnTriangleToRef(P,a,b,c,q);least=Math.min(least,d*d);}
 if(least>=NEAR*NEAR)return NEAR;let inside=0;
 for(const [x,y,z] of RAYS){let hits=0;for(let t=0;t<I.length;t+=3){const i=I[t]*3,j=I[t+1]*3,k=I[t+2]*3,e=[o[j]-o[i],o[j+1]-o[i+1],o[j+2]-o[i+2]],f=[o[k]-o[i],o[k+1]-o[i+1],o[k+2]-o[i+2]],p=[y*f[2]-z*f[1],z*f[0]-x*f[2],x*f[1]-y*f[0]],det=e[0]*p[0]+e[1]*p[1]+e[2]*p[2];if(Math.abs(det)<1e-12)continue;const s=[P.x-o[i],P.y-o[i+1],P.z-o[i+2]],u=(s[0]*p[0]+s[1]*p[1]+s[2]*p[2])/det;if(u<0||u>1)continue;const r=[s[1]*e[2]-s[2]*e[1],s[2]*e[0]-s[0]*e[2],s[0]*e[1]-s[1]*e[0]],v=(x*r[0]+y*r[1]+z*r[2])/det;if(v<0||u+v>1)continue;if((f[0]*r[0]+f[1]*r[1]+f[2]*r[2])/det>0)hits++;}inside+=hits&1;}
 return inside>2?-Math.sqrt(least):Math.sqrt(least);
}

test('from the bit into both fists, clear of the horse while it walks, stands, shies and rears',async t=>{
 const s=await stage(t),{driver,reins}=s,grip=createReinsGrip(driver.root,driver.record.encounter.asset.transformNodes);assert.ok(grip,'he has hands to hold them with');grip.apply(1);assert.equal(grip.ready,true);
 for(const node of driver.record.encounter.asset.transformNodes)node.computeWorldMatrix(true);reins.hold(grip);
 const bit=s.horse.transformNodes.find(node=>node.name==='head'),buffer=reins.mesh.getVertexBuffer('position'),joint=name=>driver.record.encounter.asset.transformNodes.find(node=>node.name==='mixamorig:'+name).getAbsolutePosition();
 for(const [clip,moments] of [['Horse_Walk',8],['Horse_Idle',4],['Horse_Nervous',6],['Horse_Rear',6]])for(let i=0;i<moments;i++){
  s.at(clip,i/moments);reins.update();assert.equal(reins.held,true);const skin=skinOf(s.skin),at=clip+' '+i;
  for(let side=0;side<2;side++){
   const first=side*POINTS,mouth=Vector3.TransformCoordinates(new Vector3((side?-1:1)*3.32,18.3,2.2),bit.getWorldMatrix()),into=s.point(first+FRONT+BACK-1),out=s.point(first+FRONT+BACK),name=side?'RightHand':'LeftHand';
   assert.ok(Vector3.Distance(s.point(first),mouth)<.04,at+': at the bit');
   // In the fist: between its first and its last finger.
   assert.ok(Vector3.Distance(into,joint(name+'Middle1'))<.075&&Vector3.Distance(out,joint(name+'Pinky1'))<.075,`${at}: in his hand (${Vector3.Distance(into,joint(name+'Middle1')).toFixed(3)}, ${Vector3.Distance(out,joint(name+'Pinky1')).toFixed(3)})`);
   let long=0;for(let k=1;k<FRONT+BACK;k++){long+=Vector3.Distance(s.point(first+k),s.point(first+k-1));}assert.ok(long>2&&long<3.4,at+': '+long.toFixed(2)+' m, neither short nor stretched');
   for(let k=0;k<FRONT+BACK-1;k++){const P=s.point(first+k),half=P.add(s.point(first+k+1)).scaleInPlace(.5);for(const one of [P,half]){const d=clearance(skin,one);assert.ok(d>.002,`${at}: ${(d*100).toFixed(1)} cm at ${side?'right':'left'} ${k}`);}}
  }
  // What is left hangs over his lap, between the two hands.
  const low=s.point(POINTS-1);assert.ok(low.y>1.40&&low.y<s.point(FRONT+BACK).y-.08,at+': the loop at '+low.y.toFixed(2));
 }
 assert.equal(reins.mesh.getVertexBuffer('position'),buffer,'one buffer all along');
});

test('off his hands they fall over the shafts; with the horse down they lie on the ground; up again, over the shafts',async t=>{
 const s=await stage(t),{driver,reins}=s,grip=createReinsGrip(driver.root,driver.record.encounter.asset.transformNodes);grip.apply(1);s.at('Horse_Rear',.9);reins.hold(grip);reins.update();
 const tail=()=>[0,1].flatMap(side=>Array.from({length:POINTS-FRONT},(_,i)=>s.point(side*POINTS+FRONT+i))),was=tail(),frames=n=>{for(let i=0;i<n;i++)reins.update();};
 reins.hold(null);frames(1);let before=was,most=0;for(let i=0;i<30;i++){const now=tail();now.forEach((p,k)=>{most=Math.max(most,Vector3.Distance(p,before[k]));assert.ok(p.y>0,'not into the ground');});before=now;frames(1);}
 assert.equal(reins.held,false);assert.ok(most<.30,'no jump: '+most.toFixed(2)+' m in a frame');
 const loose=()=>{const ring=s.point(FRONT);for(const p of tail())assert.ok(p.z<ring.z+.1&&p.z>ring.z-.8&&p.y<ring.y+.08&&p.y>.4,'beside the shafts: '+p);for(const side of [0,1]){const end=s.point(side*POINTS+POINTS-1);assert.ok(Math.abs(end.x)>.48&&Math.sign(end.x)===(side?-1:1),'each on its own side');}};
 s.at('Horse_Idle',.2);frames(3);loose();
 s.at('Horse_Down',.4);frames(3);for(let side=0;side<2;side++)for(let i=FRONT+4;i<POINTS;i++){const p=s.point(side*POINTS+i);assert.ok(p.y>0&&p.y<.05,'on the ground: '+p.y);}
 s.at('Horse_Idle',.6);frames(3);loose();
});

test('clear of the wagon itself: its front, the bench and the footboard while he drives, the shafts when they lie over them',async t=>{
 await decoders();const s=await stage(t),{scene,driver,reins}=s,wagon=await bareCast.load(scene,new URL('../src/v03/models/covered-wagon-v3.glb',import.meta.url)),turned=new TransformNode('wagon',scene),faces=[];turned.rotation.y=Math.PI/2;for(const node of wagon.rootNodes)node.parent=turned;
 for(const mesh of wagon.meshes){if(!mesh.getTotalVertices())continue;const m=mesh.computeWorldMatrix(true),p=mesh.getVerticesData('position'),I=mesh.getIndices(),at=i=>Vector3.TransformCoordinates(new Vector3(p[i*3],p[i*3+1],p[i*3+2]),m);for(let i=0;i<I.length;i+=3){const face=[at(I[i]),at(I[i+1]),at(I[i+2])];if(Math.max(...face.map(v=>v.z))>1.1)faces.push(face);}}
 const q=new Vector3(),nearest=()=>{let least=9;for(let i=0;i<POINTS*2;i++){const P=s.point(i),points=i%POINTS<POINTS-1?[P,P.add(s.point(i+1)).scaleInPlace(.5)]:[P];for(const one of points)for(const [a,b,c] of faces){if(Math.min(a.y,b.y,c.y)>one.y+least||Math.max(a.y,b.y,c.y)<one.y-least||Math.min(a.z,b.z,c.z)>one.z+least||Math.max(a.z,b.z,c.z)<one.z-least)continue;least=Math.min(least,Vector3.ProjectOnTriangleToRef(one,a,b,c,q));}}return least;};
 const grip=createReinsGrip(driver.root,driver.record.encounter.asset.transformNodes);grip.apply(1);reins.hold(grip);for(const [clip,k] of [['Horse_Walk',.25],['Horse_Nervous',.5],['Horse_Rear',.6]]){s.at(clip,k);reins.update();const d=nearest();assert.ok(d>.25&&d<1,clip+': '+d.toFixed(3));}
 reins.hold(null);s.at('Horse_Idle',.2);for(let i=0;i<30;i++){reins.update();if(i%5===0||i===29){const d=nearest();assert.ok(d>.015,'let go, frame '+i+': '+d.toFixed(3));}}
});

test('one mesh, one paint, and nothing left when it goes',async t=>{
 const s=await stage(t),{scene,before}=s;assert.equal(scene.meshes.length,before.meshes+1);assert.equal(scene.materials.length,before.materials+1);assert.equal(s.reins.mesh.subMeshes.length,1);assert.ok(s.reins.mesh.getTotalIndices()/3<2200);
 // The leather shows its outside, wound as the horse's own skin is; the ink line about it only its inside (filmed: it was all ink).
 s.reins.update();const mesh=s.reins.mesh,facing=(one,keep)=>{const p=one.getVerticesData('position'),n=one.getVerticesData('normal'),I=one.getIndices(),v=(a,i)=>new Vector3(a[i*3],a[i*3+1],a[i*3+2]);let out=0,all=0;for(let k=0;k<I.length;k+=3){if(!keep(I[k]))continue;const a=v(p,I[k]);all++;if(Vector3.Dot(Vector3.Cross(v(p,I[k+1]).subtract(a),v(p,I[k+2]).subtract(a)),v(n,I[k]).add(v(n,I[k+1])).add(v(n,I[k+2])))>0)out++;}return out/all;},ink=i=>(i%8)>3;
 assert.ok(facing(s.skin,()=>true)>.95);assert.ok(facing(mesh,i=>!ink(i))>.95,'leather '+facing(mesh,i=>!ink(i)));assert.ok(facing(mesh,ink)<.05,'ink '+facing(mesh,ink));
 s.reins.dispose();assert.equal(scene.meshes.length,before.meshes);assert.equal(scene.materials.length,before.materials);assert.equal(scene.onBeforeCameraRenderObservable.observers.filter(one=>!one._willBeUnregistered).length,before.watchers);s.reins.update();s.reins.dispose();
});

test('the pose is over his seated clip while he drives and gone when he does not; the next to lay a pose over it keeps his own',()=>{
 const held=[],reins={hold:value=>held.push(value)},driver=()=>{const one={visual:{over:null,overlay(fn){one.visual.over=fn;}}};return one;},man=createReinsman(()=>reins),a=driver(),b=driver();
 man.drive(a,.8);const pose=a.visual.over;assert.equal(typeof pose,'function');man.drive(a,.8);assert.equal(a.visual.over,pose);
 man.drive(b);assert.equal(a.visual.over,null);assert.equal(typeof b.visual.over,'function');man.leave();assert.equal(b.visual.over,null);assert.equal(held.at(-1),null);
 // Thrown off the bench: the fall lays its own pose over him first.
 man.drive(a);const fall=()=>{};a.visual.overlay(fall);man.letGo();man.leave();assert.equal(a.visual.over,fall);
});

// 2026-12-28 (user: "늑대오는거 발견하고 늑대를 봐야함"): his shoulders come round to what he looks at; the reins stay in his fists and off the horse.
test('turned aside on his bench: a part of the way and no farther, slowly, with the reins in both fists and clear of the horse',async t=>{
 const s=await stage(t),{driver,reins}=s,{root,record}=driver,asset=record.encounter.asset,node=name=>asset.transformNodes.find(one=>one.name==='mixamorig:'+name),heading=()=>{const m=node('Spine2').getWorldMatrix().m;return Math.atan2(m[8],m[10]);};
 let pose=null;const man=createReinsman(()=>reins),member={visual:{overlay(fn){pose=fn;}}},frame=()=>{man.drive(member,0);driver.pose(0);pose(root,asset,1/30);for(const one of asset.transformNodes)one.computeWorldMatrix(true);reins.update();};
 for(let i=0;i<10;i++)frame();const ahead=heading();
 for(const angle of [1.55,-1.55]){
  man.face(0);for(let i=0;i<75;i++)frame();let was=heading(),most=0;for(let i=0;i<75;i++){assert.ok(Math.abs(man.face(angle))<=TURN.most+1e-9);frame();const now=heading();most=Math.max(most,Math.abs(now-was));was=now;}
  const by=heading()-ahead;assert.ok(Math.abs(by-Math.sign(angle)*TURN.most)<.03,`${angle}: ${by.toFixed(3)}`);assert.ok(most<5*Math.PI/180,'in one frame '+(most*180/Math.PI).toFixed(1));assert.ok(Math.abs(man.face(angle)-TURN.most)<.01);
  assert.equal(reins.held,true);
  for(const [clip,k] of [['Horse_Walk',.2],['Horse_Walk',.7],['Horse_Nervous',.3],['Horse_Nervous',.8],['Horse_Rear',.4],['Horse_Rear',.9]]){
   s.at(clip,k);reins.update();const skin=skinOf(s.skin);
   for(let side=0;side<2;side++){const first=side*POINTS,name=side?'RightHand':'LeftHand';assert.ok(Vector3.Distance(s.point(first+FRONT+BACK-1),node(name+'Middle1').getAbsolutePosition())<.075,clip+': out of his '+name);
    for(let i=0;i<FRONT+BACK-1;i++){const P=s.point(first+i),half=P.add(s.point(first+i+1)).scaleInPlace(.5);for(const one of [P,half]){const d=clearance(skin,one);assert.ok(d>.002,`${angle} ${clip} ${k}: ${(d*100).toFixed(1)} cm at ${side?'right':'left'} ${i}`);}}}
  }
 }
 man.face(0);for(let i=0;i<90;i++)frame();assert.ok(Math.abs(heading()-ahead)<.02,'and back to the road');
 // Off the bench: whoever drives next begins straight.
 man.face(1.55);for(let i=0;i<60;i++)frame();man.letGo();assert.equal(man.face(0),0);
});

test('the wagon horse of the game brings them and takes them away with it: three visits, nothing kept; the ridden horse has its own',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;new ArcRotateCamera('c',0,1,8,Vector3.Zero(),scene);t.after(()=>{scene.dispose();engine.dispose();});
 const file=readFileSync(new URL('../src/v03/models/wagon-horse-rig.glb',import.meta.url));t.mock.method(globalThis,'fetch',async()=>new Response(file));
 t.mock.method(GLTFLoader.prototype,'_loadTextureAsync',function(_context,_texture,assign){const image=RawTexture.CreateRGBATexture(new Uint8Array([70,45,35,255]),1,1,this.babylonScene,false,false);image.getInternalTexture().isReady=true;assign(image);return Promise.resolve(image);});
 const signal=new AbortController().signal,count=()=>[scene.meshes.length,scene.materials.length,scene.transformNodes.length,scene.onBeforeCameraRenderObservable.observers.filter(one=>!one._willBeUnregistered).length,scene.onBeforeRenderObservable.observers.filter(one=>!one._willBeUnregistered).length],kept=[];
 for(let visit=0;visit<3;visit++){
  const horse=createWagonHorse({scene,wagon:{x:3,z:2,yaw:.6},signal});assert.ok(await horse.ready);assert.ok(horse.reins);assert.equal(scene.meshes.filter(mesh=>mesh.name==='v03-wagon-reins').length,1);assert.equal(horse.reins.mesh.parent,horse.root);
  horse.reins.update();horse.dispose();scene.render();assert.equal(horse.reins,null);assert.equal(scene.getMeshByName('v03-wagon-reins'),null);assert.equal(scene.materials.some(one=>one.name.startsWith('v03-wagon-reins')),false);kept.push(count());
 }
 assert.deepEqual(kept[2],kept[0]);
 const ridden=createWagonHorse({scene,wagon:{x:0,z:0,exact:true},mounted:true});await ridden.ready;assert.equal(ridden.reins,null);ridden.dispose();
});
