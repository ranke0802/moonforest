// The smith's bench stands in the village's own smithy, and the player's two arms are whole (user 2026-12-28, S23: "대장간 모델 만들었으니
// 대장간에서 작업하게 해주고, 팔 끊겨있는거 자연스럽게 해줘": the picture behind the anvil had gone white and a forearm ended in mid-air).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArcRotateCamera,Matrix,Mesh,MeshBuilder,NullEngine,Quaternion,Scene,StandardMaterial,Vector3,VertexData} from '@babylonjs/core';
import {createForgeBench,FORGE_VIEW} from '../src/v03/forge-bench.js';
import {SMITHY_BENCH,SMITHY_ID} from '../src/v03/forge-smithy.js';
import {SMITHY,VILLAGE_WORKS,worksPoint} from '../src/v03/village-works.js';
import {createMeter,flips,over,FLIP} from './helpers/joint-angles.js';
import {createWarriorRig} from './helpers/warrior-rig.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {readMapContainer} from '../src/map-container.js';

const canvas={getBoundingClientRect:()=>({left:0,top:0,width:1280,height:720})};
// [what, width, height, where the strike point sits (share of the width)]: the bench's own layouts (forge-bench.css).
const SCREENS=[['phone 2340x1080',2340,1080,.70],['phone 16:9',1280,720,.72],['tablet 4:3',1600,1200,.52],['PC 16:9',1920,1080,.51],['PC 21:9',2560,1080,.51],['tablet 4:3, crafting',1600,1200,.62],['PC 21:9, crafting',2560,1080,.60],['phone upright',1080,2340,.5,[.243,.3,.5]]];
const stage=()=>{const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;return {engine,scene,camera:new ArcRotateCamera('play',.6,1.1,11,new Vector3(2,1,5),scene)};};
const lay=(bench,[,w,h,x],y=w>h*1.6?.625:.575)=>bench.layout({x:w*x,y:h*y},{left:0,top:0,width:w,height:h});
const tick=(bench,t,pulse)=>{try{bench.draw(t,pulse);}catch{/* NullEngine: placed before it draws */}};
async function smithyMesh(scene){
 const base=new URL('../public/assets/',import.meta.url),config=JSON.parse(readFileSync(new URL('village-works.json',base))).assets.smithy;
 const {gltf,files}=await readRuntimeGltf(new URL(config.lods[0].model,base));
 for(const b of gltf.buffers)if(b.uri)b.uri='data:application/octet-stream;base64,'+files.get(b.uri).data.toString('base64');
 delete gltf.extensionsRequired;delete gltf.extensionsUsed;
 const container=await readMapContainer(scene,gltf,'',{skipMaterials:true}),mesh=container.meshes.find(m=>m.getTotalVertices()>0);container.addAllToScene();
 mesh.material??=new StandardMaterial('smithy paint',scene);
 let top=mesh;while(top.parent)top=top.parent;top.position.set(SMITHY.x,SMITHY.yOffset,SMITHY.z);top.rotationQuaternion=null;top.rotation.set(0,SMITHY.yaw,0);
 return mesh;
}
// The arms as a meter sees them: her chest leans over the anvil, the arm's bones where the bench has put them.
function meterOf(bench,skeleton){
 const plain=n=>n.split(':').pop(),{arms}=bench,nodes=skeleton.bones.map(b=>({name:plain(b.name),parent:b.getParent()?skeleton.bones.indexOf(b.getParent()):-1,bind:b.getAbsoluteInverseBindMatrix().clone().invert()}));
 const L=arms.parts.Left,R=arms.parts.Right,scale=R.scale,across=L.S.subtract(R.S);across.y=0;across.normalize();
 const yaw=Math.atan2(-across.z,across.x),q=Quaternion.RotationAxis(across,.42).multiply(Quaternion.RotationAxis(Vector3.Up(),yaw)),middle=Vector3.Center(L.o.arm,R.o.arm),to=Vector3.Center(L.S,R.S);
 const body=Matrix.Compose(new Vector3(scale,scale,scale),q,Vector3.Zero()),at=Vector3.TransformNormal(middle,body);body.setTranslation(to.subtract(at));
 const slot=new Map(arms.skeleton.bones.map(b=>[b.name,b])),world=nodes.map(()=>null);
 return {meter:createMeter(nodes.map(n=>({...n,bind:Array.from(n.bind.m)})),{flexTo:{L:[-.004,.12,.993],R:[.004,.12,.993]}}),
  read(){nodes.forEach((n,i)=>{const b=/(Arm|Hand)/.test(n.name)?slot.get(n.name):null;world[i]=Array.from(n.bind.multiply(b?b.getLocalMatrix():body).m);});return i=>world[i];}};
}

test('the building the bench stands in is the one in the village; its own anvil, stump and hammer make room',async t=>{
 const {engine,scene,camera}=stage();t.after(()=>engine.dispose());
 assert.ok(VILLAGE_WORKS.some(p=>p.id===SMITHY_ID&&p.asset==='smithy'));
 const mesh=await smithyMesh(scene),triangles=mesh.getIndices().length/3,ticks=[];
 const before=[scene.meshes.length,scene.materials.length,scene.textures.length,scene.transformNodes.length,scene.skeletons.length,scene.cameras.length,scene.geometries.length,mesh.material.onDisposeObservable.observers.length];
 const body=MeshBuilder.CreateBox('smith',{size:1},scene);body.material=new StandardMaterial('smith paint',scene);body.scaling.setAll(1.1);
 // His face sheet hangs from his head, over the body.
 const lids=MeshBuilder.CreateBox('lids',{size:.1},scene);lids.parent=body;lids.position.y=1.5;lids.material=body.material;
 const smith={ensureModel:async()=>body.parent??(()=>{const root=MeshBuilder.CreateBox('smith root',{size:.1},scene);body.parent=root;return root;})(),live(dt){ticks.push(dt);}};
 await smith.ensureModel();const paints=[],counted=[scene.meshes.length,scene.geometries.length];
 for(let round=0;round<3;round++){
  const bench=createForgeBench({scene,camera,canvas,slot:'sword',smithy:{mesh,smith}});await bench.smithy.settled;
  lay(bench,SCREENS[0]);tick(bench,0,1);tick(bench,40,.5);
  const copy=scene.getMeshByName('v03-forge-smithy');
  assert.equal(copy.material,mesh.material,'the village paint: the hour and the rain lie on it');
  assert.equal(scene.getMeshByName('v03-forge-smithy-bg'),null,'no picture behind it');
  // What was taken out stood where the bench stands, and nothing of it is left above the floor.
  assert.ok(copy.dropped>300&&copy.dropped<triangles*.25,'taken out: '+copy.dropped+' of '+triangles);
  const P=copy.getVerticesData('position'),I=copy.getIndices(),W=copy.getWorldMatrix(),v=new Vector3();let left=0;
  for(const i of I){Vector3.TransformCoordinatesFromFloatsToRef(P[i*3],P[i*3+1],P[i*3+2],W,v);const dx=v.x-SMITHY.x,dz=v.z-SMITHY.z,c=Math.cos(SMITHY.yaw),s=Math.sin(SMITHY.yaw),x=dx*c-dz*s,z=dx*s+dz*c;if(Math.hypot(x-SMITHY_BENCH.anvil[0],z-SMITHY_BENCH.anvil[1])<.5&&v.y-W.getTranslation().y>.25&&v.y<1.2)left++;}
  assert.equal(left,0,'the building\'s own anvil is gone');
  // From her eyes no way leads through the back wall: a board painted on its outer side alone is not there from within (a green hole behind the smith's head, 2026-12-31).
  if(round===0){
   const N=copy.getVerticesData('normal'),Q=new Float32Array(P.length),n=P.length/3,eye=worksPoint(SMITHY,SMITHY_BENCH.anvil[0],SMITHY_BENCH.anvil[1]+.73),from=new Vector3(eye.x,W.getTranslation().y+SMITHY_BENCH.floor+1.46,eye.z);let holes=0;
   for(let i=0;i<n;i++){Vector3.TransformCoordinatesFromFloatsToRef(P[i*3],P[i*3+1],P[i*3+2],W,v);Q.set([v.x,v.y,v.z],i*3);}
   for(let x=-2.9;x<=2.5;x+=.15)for(let y=.9;y<=2.4;y+=.12){
    const to=worksPoint(SMITHY,x,-2.45),d=[to.x-from.x,W.getTranslation().y+y-from.y,to.z-from.z];let seen=false;
    for(let i=0;i<I.length&&!seen;i+=3){
     const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3,e=[Q[b]-Q[a],Q[b+1]-Q[a+1],Q[b+2]-Q[a+2]],f=[Q[c]-Q[a],Q[c+1]-Q[a+1],Q[c+2]-Q[a+2]],p=[d[1]*f[2]-d[2]*f[1],d[2]*f[0]-d[0]*f[2],d[0]*f[1]-d[1]*f[0]],det=e[0]*p[0]+e[1]*p[1]+e[2]*p[2];if(Math.abs(det)<1e-9)continue;
     const o=[from.x-Q[a],from.y-Q[a+1],from.z-Q[a+2]],u=(o[0]*p[0]+o[1]*p[1]+o[2]*p[2])/det;if(u<0||u>1)continue;const q=[o[1]*e[2]-o[2]*e[1],o[2]*e[0]-o[0]*e[2],o[0]*e[1]-o[1]*e[0]],w=(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])/det;if(w<0||u+w>1||(f[0]*q[0]+f[1]*q[1]+f[2]*q[2])/det<.05)continue;
     Vector3.TransformNormalFromFloatsToRef(N[a]+N[b]+N[c],N[a+1]+N[b+1]+N[c+1],N[a+2]+N[b+2]+N[c+2],W,v);seen=v.x*d[0]+v.y*d[1]+v.z*d[2]<0;
    }
    if(!seen)holes++;
   }
   assert.equal(holes,0,'ways through the wall: '+holes);assert.ok(copy.turned>500,'turned boards: '+copy.turned);
  }
  // The bench stands on the floor there, the game's camera has not moved, and the eye is at the anvil's open side.
  const anvil=scene.getMeshByName('v03-forge-anvil')??scene.meshes.find(m=>/anvil/.test(m.name)),root=scene.getTransformNodeByName('v03-forge-bench').getAbsolutePosition();
  assert.ok(anvil&&Math.hypot(root.x-SMITHY.x,root.z-SMITHY.z)<2.5);assert.ok(Math.abs(root.y-(SMITHY.yOffset+SMITHY_BENCH.floor+.79))<.02,'the anvil\'s face is its height over the floor');
  assert.ok(bench.eye.position.x<root.x,'the smithy opens to the west: the eye stands before it, looking in');
  {const at=name=>scene.getMeshByName('v03-forge-smith:'+name).getWorldMatrix().getTranslation();assert.ok(Math.abs(at('lids').y-at('smith').y-1.5*1.1)<.01,'his eyelids are at his head, not at his feet');}
  assert.ok(ticks.length>round,'the smith goes on breathing while the world waits');
  bench.dispose();
  assert.deepEqual([scene.meshes.length,scene.geometries.length],counted,'round '+round);
  // The scene keeps one ink and one paint for the bench's tools (caches of the first round); after that nothing grows.
  assert.deepEqual([scene.textures.length,scene.transformNodes.length,scene.skeletons.length,scene.cameras.length],before.slice(2,6));paints.push(scene.materials.length);
  assert.equal(mesh.isDisposed(),false);assert.ok(scene.materials.includes(mesh.material));
 }
 assert.equal(paints[1],paints[0]);assert.equal(paints[2],paints[0]);
});

test('without a smithy a picture hangs behind the anvil, laid on and not added to a colour',t=>{
 const {engine,scene,camera}=stage();t.after(()=>engine.dispose());
 const bench=createForgeBench({scene,camera,canvas,slot:'sword'}),{material}=scene.getMeshByName('v03-forge-smithy-bg');
 // StandardMaterial adds emissiveColor to the emissive texture: .93 and a picture is white (the user's screen).
 assert.ok(material.emissiveTexture);lay(bench,SCREENS[0]);for(const time of [0,300,900]){tick(bench,time,.5);assert.ok(material.emissiveColor.r+material.emissiveColor.g+material.emissiveColor.b<.01);assert.ok(material.emissiveTexture.level<=1.2);}
 bench.dispose();
});

test('both arms: joints within a person\'s reach, no jump, through the whole blow; hands on the handles',async t=>{
 const {engine,scene,camera}=stage();t.after(()=>engine.dispose());
 const hero=await createWarriorRig(scene),skeleton=hero.container.meshes.find(m=>/^Warrior_Body/.test(m.name)&&m.skeleton).skeleton;
 const sword=hero.container.meshes.find(m=>m.name==='Golden_Oathblade');
 for(const slot of ['sword','shield','armor']){
  const bench=createForgeBench({scene,camera,canvas,slot,piece:slot==='sword'?{mesh:sword}:null,warriorMeshes:hero.container.meshes.filter(m=>m.getTotalVertices?.()>0)});
  lay(bench,SCREENS[0]);const {meter,read}=meterOf(bench,skeleton),worst={},bad=[];let before=null,most=0,mostAt='';
  // The ring closes and opens (450 ms each way), a blow falls from the top and lifts, then the last one stays down.
  const frame=(time,pulse,what)=>{
   tick(bench,time,pulse);const world=read(),a=meter.measure(world);
   for(const key in a){if(typeof a[key]!=='number'||!/^[LR]\./.test(key)||/clavicle|armLift/.test(key))continue;const w=worst[key]??=[a[key],a[key]];w[0]=Math.min(w[0],a[key]);w[1]=Math.max(w[1],a[key]);const o=over(key,a[key],a);if(o>.5)bad.push(`${slot} ${what} ${key} ${a[key].toFixed(0)}`);}
   const turns=meter.turns(world);if(before){const f=flips(before,turns);for(const k in f)if(f[k]>most){most=f[k];mostAt=what+' '+k;}}before=turns;
  };
  const step=1000/60;let time=1000;for(let i=0;i<54;i++,time+=step)frame(time,Math.abs(1-(i%54)/27),'ring '+i);
  bench.strike('Perfect',time,false);for(const end=time+600;time<end;time+=step)frame(time,1,'blow '+Math.round(600-(end-time)));
  bench.strike('Failed',time,true);for(const end=time+600;time<end;time+=step)frame(time,1,'last '+Math.round(600-(end-time)));
  if(process.env.SHOW)console.log(slot,Object.fromEntries(Object.entries(worst).map(([k,v])=>[k,v.map(Math.round).join('..')])),'fastest',most.toFixed(1),mostAt);
  assert.deepEqual(bad,[]);assert.ok(most<FLIP,`${mostAt}: ${most.toFixed(0)} degrees in a frame`);
  // At ease but for the blow itself: the wrist stays within what is comfortable (CLAUDE.md, 인체 관절 각도).
  for(const side of ['L','R']){const f=worst[side+'.wristFlex'],s=worst[side+'.wristSide'],w=worst[side+'.foreTwist'],e=worst[side+'.elbow'];assert.ok(f[0]>-35&&f[1]<35,side+' wrist '+f);assert.ok(s[0]>-20.5&&s[1]<20.5,side+' wrist to the side '+s);assert.ok(w[0]>-80&&w[1]<80,side+' forearm '+w);assert.ok(e[0]>0&&e[1]<145,side+' elbow '+e);}
  // Neither arm had to be drawn out to reach.
  assert.ok(bench.arms.parts.Left.stretch<=.001&&bench.arms.parts.Right.stretch<=.001);
  bench.dispose();
 }
});

// User 2026-12-28: an arm that ended in mid-air; 2026-12-29: "팔 모양 이상함. 1인칭으로 하고 상완부 부분은 안보여도 되니까 위치나 비율 잘 조절해줘". Of the arms only
// the hands and the forearms are drawn, and the elbow's end of them (and with it the cut) lies outside every screen, all through the blow.
test('her own two hands: no screen shows an elbow or where an arm was cut, both hands and the smith\'s face are in the picture',async t=>{
 const {engine,scene,camera}=stage();t.after(()=>engine.dispose());
 const hero=await createWarriorRig(scene),sword=hero.container.meshes.find(m=>m.name==='Golden_Oathblade'),smithy=MeshBuilder.CreateBox('smithy',{size:.01},scene);smithy.material=new StandardMaterial('m',scene);smithy.position.set(SMITHY.x,SMITHY.yOffset,SMITHY.z);
 for(const slot of ['sword','shield','armor'])for(const yard of [{mesh:smithy},null]){
  const bench=createForgeBench({scene,camera,canvas,slot,piece:slot==='sword'?{mesh:sword}:null,itemId:slot==='armor'?'leather-coat':null,warriorMeshes:hero.container.meshes.filter(m=>m.getTotalVertices?.()>0),smithy:yard});
  const mesh=scene.getMeshByName('v03-forge-arms'),P=mesh.getVerticesData('position'),J=mesh.getVerticesData('matricesIndices'),W=mesh.getVerticesData('matricesWeights'),bones=mesh.skeleton.bones,elbow=[],hands={Left:[],Right:[]};
  // How far along the forearm a corner sits (0 at the elbow, 1 at the wrist).
  for(let i=0;i<P.length/3;i++){
   let best=0;for(let j=1;j<4;j++)if(W[i*4+j]>W[i*4+best])best=j;const name=bones[J[i*4+best]].name,side=name.startsWith('Left')?'Left':'Right',{o}=bench.arms.parts[side];
   const along=Vector3.Dot(new Vector3(P[i*3],P[i*3+1],P[i*3+2]).subtractInPlace(o.fore),o.f)/o.lower;
   assert.ok(along>-.35,'nothing of the upper arm is drawn: '+along.toFixed(2));if(along<.2)elbow.push(i);if(name===side+'Hand')hands[side].push(i);
  }
  assert.ok(elbow.length>30,'the elbow\'s end is found: '+elbow.length);
  const at=(i,vp)=>{const p=new Vector3();for(let j=0;j<4;j++){const w=W[i*4+j];if(w)p.addInPlace(Vector3.TransformCoordinates(new Vector3(P[i*3],P[i*3+1],P[i*3+2]),bones[J[i*4+j]].getLocalMatrix()).scale(w));}return seen(Vector3.TransformCoordinates(p,mesh.getWorldMatrix()),vp);};
  const seen=(q,m)=>[0,1,2,3].map(r=>q.x*m[r]+q.y*m[4+r]+q.z*m[8+r]+m[12+r]);
  for(const screen of SCREENS)for(const [name,pulse,strike] of [['raised',1],['rest',.45],['low',0],['landed',1,85],['lifted',1,320]])for(const y of screen[4]??[.51,.55,.6]){
   engine.getRenderWidth=()=>screen[1];engine.getRenderHeight=()=>screen[2];bench.reset();lay(bench,screen,y);
   if(strike){bench.strike('Perfect',0);tick(bench,strike,1);}else tick(bench,5000,pulse);
   const {eye}=bench,vp=eye.getViewMatrix(true).multiply(eye.getProjectionMatrix(true)).m,where=`${slot} ${screen[0]} ${name} ${y}`;mesh.computeWorldMatrix(true);let least=9;
   for(const i of elbow){const [x,Y,,w]=at(i,vp);if(w<=eye.minZ)continue;least=Math.min(least,Math.max(Math.abs(x),Math.abs(Y))/w);}
   if(process.env.SHOW&&least<1.12)console.log(where,least.toFixed(2));
   assert.ok(least>1.02,`${where}: the elbow's end of an arm is in the picture (${least.toFixed(2)} of the way to the edge)`);
   // The strike point lies where the ring is drawn; both hands are in a wide picture whenever the hammer is down
   // (a small phone's panels leave the bench its right quarter only: there the hammer's hand goes over the edge).
   const hit=seen(scene.getMeshByName('v03-forge-flash').getAbsolutePosition().add(new Vector3(0,0,0)),vp);assert.ok(Math.abs(hit[0]/hit[3]-(screen[3]*2-1))<.02,where+': under the ring '+(hit[0]/hit[3]).toFixed(2));
   if(screen[1]>screen[2]*1.7&&screen[3]<.71&&name!=='raised'&&name!=='lifted')for(const side of ['Left','Right']){const part=hands[side].filter(i=>{const [x,Y,,w]=at(i,vp);return w>eye.minZ&&Math.abs(x)<w&&Math.abs(Y)<w;}).length/hands[side].length;assert.ok(part>.6,`${where}: ${side} hand ${part.toFixed(2)} in the picture`);}
   // The smith by the back wall: his face is in the picture and not behind the hammer (a 21:9 screen is too low for his head).
   if(yard&&screen[1]>screen[2]&&screen[1]<screen[2]*2.2&&y>.52){
    const p=worksPoint(SMITHY,...SMITHY_BENCH.smith.at),[x,Y,,w]=seen(new Vector3(p.x,SMITHY.yOffset+SMITHY_BENCH.floor+1.7,p.z),vp);assert.ok(Math.abs(x/w)<1&&Y/w<1,`${where}: the smith's face ${(x/w).toFixed(2)}, ${(Y/w).toFixed(2)}`);
    const head=scene.getMeshByName('v03-forge-hammer')??scene.meshes.find(m=>/hammer/.test(m.name)&&m.getTotalVertices());const box=head.computeWorldMatrix(true)&&(head.refreshBoundingInfo?.(),head.getBoundingInfo().boundingBox.vectorsWorld).map(q=>{const c=seen(q,vp);return c[0]/c[3];});
    assert.ok(Math.min(...box)>x/w+.03,`${where}: the hammer hides his face`);
   }
  }
  bench.dispose();
 }
});

// User 2026-12-28 of the first picture: "망치 쥐는 방향이 잘못된거 같은데? 내려쳐야하는 부분이 위에있음".
test('the broad face of the hammer strikes, its peen looks up',async t=>{
 const {scene,camera,engine}=stage();t.after(()=>{scene.dispose();engine.dispose();});
 const {MeshoptDecoder}=await import('meshoptimizer/decoder');await MeshoptDecoder.ready;
 const file=readFileSync(new URL('../src/v03/models/props/forge-hammer.glb',import.meta.url)),n=file.readUInt32LE(12),g=JSON.parse(file.subarray(20,20+n)),bin=file.subarray(28+n);
 const a=g.accessors[g.meshes[0].primitives[0].attributes.POSITION],view=g.bufferViews[a.bufferView],x=view.extensions.EXT_meshopt_compression,out=new Uint8Array(x.count*x.byteStride);
 MeshoptDecoder.decodeGltfBuffer(out,x.count,x.byteStride,bin.subarray(x.byteOffset??0,(x.byteOffset??0)+x.byteLength),x.mode,x.filter);
 const T={5120:[Int8Array,127],5122:[Int16Array,32767],5126:[Float32Array,1]}[a.componentType],raw=new T[0](out.buffer),step=x.byteStride/T[0].BYTES_PER_ELEMENT,p=[];for(let i=0;i<a.count;i++)for(let k=0;k<3;k++)p.push(raw[i*step+k]/(a.normalized?T[1]:1));
 const template=new Mesh('hammer',scene),data=new VertexData();data.positions=p;data.indices=[0,1,2];data.applyToMesh(template);template.material=new StandardMaterial('hammer',scene);
 const lo=a.min,hi=a.max;assert.ok(Math.abs(Math.min(...p.filter((_,i)=>i%3===1))-lo[1])<.01&&Math.abs(Math.max(...p.filter((_,i)=>i%3===1))-hi[1])<.01,'read as the file says');
 const bench=createForgeBench({scene,camera,canvas,slot:'sword',models:{hammer:template,armor:{}}});lay(bench,SCREENS[0]);tick(bench,.1,0);
 const hammer=scene.getMeshByName('v03-forge-hammer');hammer.computeWorldMatrix(true);const world=[];for(let i=0;i<p.length;i+=3)world.push(Vector3.TransformCoordinates(new Vector3(p[i],p[i+1],p[i+2]),hammer.getWorldMatrix()));
 const up=Vector3.TransformNormal(Vector3.Up(),hammer.getWorldMatrix());assert.ok(up.y<0,'the side that is up in the file looks down');
 const head=p.reduce((l,_,i)=>(i%3===0&&p[i]<-.68&&l.push(i/3),l),[]),wide=side=>{const rows=head.filter(i=>side*p[i*3+1]>.115);return Math.max(...rows.map(i=>p[i*3]))-Math.min(...rows.map(i=>p[i*3]));};
 assert.ok(wide(1)>wide(-1)*1.5,`the end that strikes is the broad one: ${wide(1).toFixed(3)} m against ${wide(-1).toFixed(3)} m`);bench.dispose();
});
