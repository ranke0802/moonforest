import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {BLINK,BREATH,GLANCE,createLids,createLiving,lidAt,lidData,lidStage} from '../src/v03/living-face.js';
import {DIRECT_CAST} from '../src/v03/cast-direct.js';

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
