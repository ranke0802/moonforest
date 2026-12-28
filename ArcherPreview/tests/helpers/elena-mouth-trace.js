// What Elena's mouth and head do with a line, to the last bit: her drawings and her way of speaking are approved as they are, while everybody else has another way (speech-line.js phrasePlan,
// user 2026-12-28: "입모양은 d안으로 가자"). The hash of it is kept in tests/v04-mouths.test.js; it was taken before that change.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion} from '@babylonjs/core/Maths/math.vector.js';
import {createFaceSheet} from '../../src/v03/face-sheet.js';
import {createLiving} from '../../src/v03/living-face.js';

const LINES=['저는 괜찮아요. 조금만 더 가면 마을이에요.','요아힘, 물 좀 마셔요!','…무서워요. 그래도 갈 거예요?','My lamb, we are almost home. Can you hear the bells?','もうすぐです。まだ、歩けますか？','我没事，再走一会儿就到村子了。','Mình ổn mà. Sắp đến làng rồi, phải không?'];
export function elenaTrace(id){
 const data=JSON.parse(readFileSync(new URL(`../../src/v03/data/faces-${id}.json`,import.meta.url),'utf8')),engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 let seed=20261228;const random=()=>(seed=seed*16807%2147483647)/2147483647,nodes=[],add=(name,parent,x,y,z)=>{const n=new TransformNode('mixamorig:'+name,scene);n.parent=parent;n.position.set(x,y,z);n.rotationQuaternion=new Quaternion();nodes.push(n);return n;};
 const root=new TransformNode('root',scene);root.rotationQuaternion=new Quaternion();const hips=add('Hips',root,0,.95,0),spine=add('Spine2',hips,0,.3,0),neck=add('Neck',spine,0,.15,0),head=add('Head',neck,0,.08,0);for(const [s,o] of [['Left',1],['Right',-1]])add(s+'Arm',add(s+'Shoulder',spine,.05*o,.1,0),.1*o,0,0);
 const lids=createFaceSheet({scene,nodes,id,url:'data:,',data}),living=createLiving({scene,nodes,root,lids,id,random}),hash=createHash('sha256'),said=[];const say=lids.say;lids.say=(mouth,o)=>{said.push(mouth);return say(mouth,o);};
 const bits=new Float64Array(8);let frame=0;
 for(const face of ['neutral','sad','angry','smile'])for(const [n,line] of LINES.entries()){
  living.face(face);living.watch(n%2?{x:.6,y:1.2,z:2}:null);living.speak(2.6+n*.1,null,n%3===2?null:line);
  for(let i=0;i<190;i++){living.update(1/60);bits[0]=head.rotationQuaternion.x;bits[1]=head.rotationQuaternion.y;bits[2]=head.rotationQuaternion.z;bits[3]=head.rotationQuaternion.w;bits[4]=neck.rotationQuaternion.x;bits[5]=neck.rotationQuaternion.y;bits[6]=neck.rotationQuaternion.z;bits[7]=neck.rotationQuaternion.w;hash.update(new Uint8Array(bits.buffer));if(++frame%6===0){hash.update(new Uint8Array(new Float32Array(lids.mesh.getVerticesData('color')).buffer));hash.update(new Uint8Array(new Float32Array(lids.mesh.getVerticesData('uv')).buffer));}}
 }
 hash.update(JSON.stringify(said));engine.dispose();return {hash:hash.digest('hex'),said};
}
