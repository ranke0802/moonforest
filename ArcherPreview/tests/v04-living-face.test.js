import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {BLINK,BREATH,GLANCE,createLids,createLiving,lidAt,lidData,lidStage} from '../src/v03/living-face.js';
import {DIRECT_CAST} from '../src/v03/cast-direct.js';
import {Bone,FreeCamera,Mesh,PBRMaterial,Skeleton} from '@babylonjs/core';
import {CAST_FACES,createCastLife} from '../src/v03/cast-life.js';
import {createFaceSheet} from '../src/v03/face-sheet.js';
import {HERO_FACE,createHeroBlink} from '../src/v03/hero-blink.js';

const sheets=JSON.parse(readFileSync(new URL('../src/v03/data/eyelids.json',import.meta.url),'utf8'));
function body({lids=null,random=()=>.5}={}){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const nodes=[],add=(name,parent,x,y,z)=>{const n=new TransformNode('mixamorig:'+name,scene);n.parent=parent;n.position.set(x,y,z);n.rotationQuaternion=new Quaternion();nodes.push(n);return n;};
 const root=new TransformNode('root',scene);root.rotationQuaternion=new Quaternion();const hips=add('Hips',root,0,.95,0),spine=add('Spine2',hips,0,.3,0),neck=add('Neck',spine,0,.15,0),head=add('Head',neck,0,.08,0);
 for(const [s,o] of [['Left',1],['Right',-1]])add(s+'Arm',add(s+'Shoulder',spine,.05*o,.1,0),.1*o,0,0);
 const drawn=lids??{shown:[],stage:-1,show(v){this.stage=lidStage(v);this.shown.push(this.stage);},dispose(){}},living=createLiving({scene,nodes,root,lids:drawn,random});
 return {engine,scene,root,nodes,node:name=>nodes.find(n=>n.name==='mixamorig:'+name),head,living,lids:drawn,run(seconds,each=null){for(let t=0;t<seconds;t+=1/60){each?.();living.update(1/60);}}};
}
test('a blink: down, a moment shut, up again, in three painted stages',()=>{
 assert.equal(lidAt(-1),0);assert.equal(lidAt(BLINK.close+.01),1);assert.equal(lidAt(BLINK.close+BLINK.shut+BLINK.open+.01),0);assert.ok(lidAt(BLINK.close/2)>.4&&lidAt(BLINK.close/2)<.6);
 assert.deepEqual([0,.1,.3,.6,.95,1].map(v=>lidStage(v)),[-1,-1,0,1,2,2]);assert.ok(BLINK.close+BLINK.shut+BLINK.open<.3);
});
test('they blink every few seconds, for a fifth of a second, and nothing is drawn in between',()=>{
 const b=body();b.run(60);let blinks=0,shut=0;b.lids.shown.forEach((s,i,all)=>{if(s>=0)shut++;if(s>=0&&(all[i-1]??-1)<0)blinks++;});
 assert.ok(blinks>=60/(BLINK.wait+BLINK.spread+1)&&blinks<=60/BLINK.wait,'blinks '+blinks);assert.ok(shut/60/60<.10,'share '+shut/3600);assert.ok(b.lids.shown.includes(2));b.engine.dispose();
});
test('asleep the eyes stay shut and the head stays where it is; awake they open again',()=>{
 const b=body();b.living.shut(1);b.run(2);assert.equal(b.lids.stage,2);b.run(20);assert.equal(b.lids.stage,2);assert.ok(Math.abs(b.living.state.yaw)<1e-3);b.living.shut(0);b.run(1.2,()=>{});assert.ok(b.living.state.held<.05);b.engine.dispose();
});
test('breath and look are put on the pose once, whether it is written anew or held, and leave nothing behind',()=>{
 const b=body(),chest=b.node('Spine2'),own=Quaternion.RotationAxis(Vector3.Right(),.2);chest.rotationQuaternion.copyFrom(own);let most=0;
 b.run(40,()=>{});for(let i=0;i<600;i++){b.living.update(1/60);most=Math.max(most,2*Math.acos(Math.min(1,Math.abs(Quaternion.Dot(chest.rotationQuaternion,own)))));}
 assert.ok(most>BREATH.chest*.6&&most<BREATH.chestFast*1.4,'chest '+most);b.living.rest();assert.ok(Math.abs(Quaternion.Dot(chest.rotationQuaternion,own))>1-1e-12);b.engine.dispose();
});
test('a look aside now and then, within limits; none when a scene or the warrior’s pose says where to look, none on the move',()=>{
 const turned=b=>Math.abs(b.living.state.yaw),b=body();let most=0;b.run(40,()=>{most=Math.max(most,turned(b));});assert.ok(most>GLANCE.yaw*.3&&most<=GLANCE.yaw,'yaw '+most);
 const c=body();c.living.set({look:false});most=0;c.run(40,()=>{most=Math.max(most,turned(c));});assert.equal(most,0);
 const d=body();most=0;d.run(20,()=>{d.root.position.z+=1/60;most=Math.max(most,turned(d));});assert.equal(most,0);for(const x of [b,c,d])x.engine.dispose();
});
test('out of breath after a run, calm again later; a jump to another place is no run',()=>{
 const b=body();b.run(8,()=>{b.root.position.z+=5/60;});assert.ok(b.living.state.wind>.7);b.run(30);assert.ok(b.living.state.wind<.05);b.root.position.x+=60;b.run(.1);assert.ok(b.living.state.wind<.06);b.engine.dispose();
});
test('the lids lie on the face: every corner is used, inside its picture, and hangs from the head',()=>{
 for(const id of ['elena','joachim']){
  const sheet=sheets[id],data=lidData(sheet);assert.equal(sheet.eyes.length,2);assert.equal(data.positions.length,data.normals.length);assert.equal(data.uvs.length/2,data.positions.length/3);assert.ok(Math.max(...data.indices)===data.positions.length/3-1);
  for(const v of [...data.positions,...data.normals])assert.ok(Number.isFinite(v));for(let i=0;i<data.uvs.length;i+=2){assert.ok(data.uvs[i]>=-1e-6&&data.uvs[i]<=1/sheet.frames+1e-6);assert.ok(data.uvs[i+1]>=-1e-6&&data.uvs[i+1]<=1+1e-6);}
 }
 const b=body(),lids=createLids({scene:b.scene,nodes:b.nodes,skin:null,id:'elena',url:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='});
 assert.equal(lids.mesh.parent,b.head);assert.equal(lids.mesh.isVisible,false);lids.show(1);assert.equal(lids.mesh.isVisible,true);assert.ok(Math.abs(lids.paint.albedoTexture.uOffset-2/3)<1e-9);lids.show(0);assert.equal(lids.mesh.isVisible,false);const {scene}=b,before=scene.materials.length;lids.dispose();assert.equal(scene.materials.length,before-1);
 assert.equal(createLids({scene,nodes:b.nodes,skin:null,id:'nobody',url:'x'}),null);b.engine.dispose();
});
test('both of chapter 2 have painted lids beside their models',()=>{for(const id of ['apprentice-elena','joachim']){const {lids}=DIRECT_CAST[id];assert.ok(sheets[lids.id]);assert.ok(readFileSync(new URL(lids.url)).length>4000);}});

// ----- everybody else whose face is seen near (cast-life.js, user 2026-12-25: "클로즈업 하는 캐릭터는 생활반응 필요할 듯") -----
const people=await Promise.all(Object.entries(CAST_FACES).map(async([key,spec])=>[key,spec,(await spec.data()).default]));
// A body with the joints such a sheet is held by, and a drawn skin on them.
function figure(data){
 const b=body(),skeleton=new Skeleton('bones','bones',b.scene);b.node('Head').getChildren();for(const name of new Set(['mixamorig:Head','Head',...data.joints??[]]))new Bone(name,skeleton);
 const skin=new Mesh('skin',b.scene);skin.setVerticesData('position',[0,0,0]);skin.material=new PBRMaterial('body-face',b.scene);skin.skeleton=skeleton;skin.getTotalVertices=()=>3;
 b.scene.activeCamera=new FreeCamera('c',new Vector3(0,1.5,2),b.scene);return {...b,asset:{meshes:[skin],transformNodes:b.nodes},skin,skeleton};
}
test('whoever has a face in a near picture has painted lids: three stages for both eyes, inside a small picture, laid on the face',()=>{
 assert.deepEqual(people.map(row=>row[0]).sort(),['chief','chief-son','driver','elder','fallen-elena','guard','herbalist','innkeeper','smith','sword-instructor','trainee-boy','trainee-girl','vivian','youth']);
 for(const [key,spec,data] of people){
  for(const stage of ['lid-low','lid-half','lid-closed'])assert.ok(data.cells.eyes[stage],key+' '+stage);
  for(const part of Object.values(data.cells))for(const c of Object.values(part))assert.ok(c[0]>=0&&c[1]>=0&&c[0]+c[2]<=1.0001&&c[1]+c[3]<=1.0001,key);
  let triangles=0;for(const sheet of Object.values(data.sheets)){const n=sheet.p.length/3;triangles+=sheet.i.length/3;assert.equal(sheet.n.length,n*3);assert.equal(sheet.u.length,n*2);assert.ok(Math.max(...sheet.i)<n);for(const v of [...sheet.p,...sheet.n,...sheet.u])assert.ok(Number.isFinite(v),key);for(const v of sheet.u)assert.ok(v>-1e-3&&v<1.001,key);
   if(data.joints){assert.equal(sheet.j.length,n*4);assert.ok(Math.max(...sheet.j)<data.joints.length);for(let i=0;i<n;i++)assert.ok(Math.abs(sheet.w[i*4]+sheet.w[i*4+1]+sheet.w[i*4+2]+sheet.w[i*4+3]-1)<.01,key);}}
  assert.ok(triangles<900,key+' '+triangles);
  // KTX2 with smaller pictures, both sides whole blocks; on the graphics card a byte a point: under .4 MB with them.
  const file=readFileSync(new URL(spec.url)),w=file.readUInt32LE(20),h=file.readUInt32LE(24);assert.equal(file.toString('latin1',1,7),'KTX 20');assert.ok(w%4===0&&h%4===0&&file.readUInt32LE(40)>=9);assert.ok(w*h*4/3<.4e6,key+' '+w+'x'+h);
 }
});
test('open eyes and a still mouth cost nothing: only the coachman’s own eyes lie on his sheet, and only near',()=>{
 for(const [key,spec,data] of people){
  const b=figure(data),sheet=createFaceSheet({scene:b.scene,nodes:b.nodes,skin:b.skin,id:key,url:spec.url,data});assert.ok(sheet,key);
  sheet.near(true);sheet.show(0);sheet.step(.016);assert.equal(sheet.mesh.isVisible,data.rest==='open',key);assert.equal(!!data.rest,key==='driver');
  sheet.near(false);assert.equal(sheet.mesh.isVisible,false);sheet.near(true);
  sheet.show(1);assert.equal(sheet.stage,2);assert.equal(sheet.mesh.isVisible,true);sheet.show(.3);assert.equal(sheet.stage,0);sheet.show(0);assert.equal(sheet.mesh.isVisible,data.rest==='open');
  if(sheet.vowels.length){sheet.say('A');for(let i=0;i<9;i++)sheet.step(.016);assert.equal(sheet.mesh.isVisible,true);sheet.say(null);for(let i=0;i<9;i++)sheet.step(.016);assert.equal(sheet.mesh.isVisible,data.rest==='open');}
  sheet.rest();assert.equal(sheet.mesh.isVisible,data.rest==='open');sheet.dispose();b.engine.dispose();
 }
});
test('a mouth moves while its line is written and is still after it; somebody without one only knows that he speaks',async()=>{
 const [key,,data]=people.find(row=>row[0]==='driver'),b=figure(data),life=await createCastLife({scene:b.scene,key,asset:b.asset,root:b.root}),said=[];
 const say=life.lids.say;life.lids.say=(v,o)=>{said.push(v);say(v,o);};life.speak(1.5);assert.equal(life.speaking,true);let writes=0;const own=life.lids.mesh.updateVerticesData.bind(life.lids.mesh);life.lids.mesh.updateVerticesData=(...a)=>{writes++;return own(...a);};
 for(let i=0;i<150;i++)life.update(1/60);assert.equal(life.speaking,false);assert.equal(said.at(-1),null);const vowels=said.filter(Boolean);assert.ok(vowels.length>=7&&vowels.length<=18,'vowels '+vowels.length);assert.ok(new Set(vowels).size>=2);for(let i=1;i<said.length;i++)assert.notEqual(said[i],said[i-1]===null?undefined:said[i-1]);
 assert.ok(writes>0);life.speak(5);life.update(.05);life.speak(0);assert.equal(life.speaking,false);life.dispose();b.engine.dispose();
 const mute=people.find(row=>row[0]==='guard'),c=figure(mute[2]),guard=await createCastLife({scene:c.scene,key:'guard',asset:c.asset,root:c.root});guard.speak(1);guard.update(.1);assert.equal(guard.speaking,true);for(let i=0;i<80;i++)guard.update(1/60);assert.equal(guard.speaking,false);guard.dispose();c.engine.dispose();
});
test('from far off nobody blinks or speaks, and what cannot be made leaves the body as it is',async()=>{
 const [key,,data]=people.find(row=>row[0]==='chief'),b=figure(data),life=await createCastLife({scene:b.scene,key,asset:b.asset,root:b.root});b.scene.activeCamera.position.set(0,1.5,BLINK.near+6);b.scene.activeCamera.getViewMatrix(true);
 let drawn=0;life.speak(3);for(let i=0;i<1200;i++){life.update(1/60);if(life.lids.mesh.isVisible)drawn++;}assert.equal(drawn,0);assert.equal(life.speaking,false);life.dispose();b.engine.dispose();
 const c=figure(data),warn=console.warn;console.warn=()=>{};try{
  assert.equal(await createCastLife({scene:c.scene,key:'nobody',asset:c.asset,root:c.root}),null);assert.equal(await createCastLife({scene:c.scene,key,asset:{meshes:[],transformNodes:[]},root:c.root}),null);
  const plain=await createCastLife({scene:c.scene,key,asset:c.asset,root:c.root,faces:{chief:{url:'x',data:async()=>{throw new Error('offline');}}}});assert.ok(plain);assert.equal(plain.lids,null);plain.update(.1);plain.dispose();
  assert.equal(await createCastLife({scene:c.scene,key,asset:c.asset,root:c.root,alive:()=>false}),null);
 }finally{console.warn=warn;}c.engine.dispose();
});
test('every model of the cast that has a face of its own is given its life',()=>{for(const [role,spec] of Object.entries(DIRECT_CAST))assert.ok(spec.lids||CAST_FACES[spec.life],role);});

test('Rika: her lids belong to her face, and in play and in a fight nothing of them runs',async()=>{
 const data=(await HERO_FACE.data()).default,b=figure(data);assert.deepEqual(Object.keys(data.cells),['eyes']);assert.ok(data.joints.includes('mixamorig:Head'));assert.equal(await createHeroBlink({scene:b.scene,model:{meshes:[b.skin],transformNodes:b.nodes}}),null,'another face');
 b.skin.material.name=HERO_FACE.material;const blink=await createHeroBlink({scene:b.scene,model:{meshes:[b.skin],transformNodes:b.nodes},random:()=>.5}),sheet=blink.sheet;assert.equal(sheet.mesh.skeleton,b.skin.skeleton);assert.equal(sheet.mesh.metadata.characterStyleGroup,'player');
 let calls=0;const show=sheet.show;sheet.show=v=>{calls++;show(v);};for(let i=0;i<600;i++)blink.update(1/60,false);assert.equal(calls,0);assert.equal(sheet.mesh.isVisible,false);
 let drawn=0,blinks=0,was=-1;for(let i=0;i<1800;i++){blink.update(1/60,true);if(sheet.mesh.isVisible)drawn++;if(blink.stage>=0&&was<0)blinks++;was=blink.stage;}assert.ok(blinks>=4&&blinks<=14,'blinks '+blinks);assert.ok(drawn/1800<.1);
 for(let i=0;i<90;i++)blink.update(1/60,true,true);assert.equal(blink.stage,2);blink.update(1/60,false);assert.equal(blink.stage,-1);assert.equal(sheet.mesh.isVisible,false);
 b.skin.dispose();assert.equal(blink.sheet,null);blink.update(1/60,true);b.engine.dispose();
});
test('every set of files of the warrior has the face her lids were made for, corner for corner',async()=>{
 const assets=new URL('../public/assets/',import.meta.url),seen=new Set();
 for(const name of ['warrior-v3','warrior-v3-mobile2k','warrior-v3-mobile2k-rgba','warrior-v3-mobile4k','warrior-v3-ios']){
  const at=new URL(JSON.parse(readFileSync(new URL(name+'.json',assets))).model,assets),model=JSON.parse(readFileSync(at)),row=model.meshes.flatMap(m=>m.primitives).find(p=>model.materials[p.material].name===HERO_FACE.material);assert.ok(row,name);
  const place=model.accessors[row.attributes.POSITION];seen.add(JSON.stringify([place.count,place.min.map(v=>+v.toFixed(3)),place.max.map(v=>+v.toFixed(3))]));
 }
 assert.equal(seen.size,1,[...seen].join(' '));
});
