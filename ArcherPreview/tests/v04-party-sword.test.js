// The longsword at Joachim's hip: the copy beside the player and the warrior's own scabbard while he is played sit alike.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import {SWORD_SADDLE,SWORD_SEAT,createPartySword,wornSeat} from '../src/v03/party/party-sword.js';
import {DEFAULT_SCABBARD_CONFIG as REST} from '../src/v03/scabbard-stance.js';
import {AssetContainer} from '@babylonjs/core/assetContainer.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {parseHTML} from 'linkedom';
import {createParty} from '../src/v03/party/party.js';
import {createWarriorScabbard} from '../src/v03/warrior-scabbard.js';
import {createSlimSheath} from '../src/v03/rika-new/sheath.js';
import {createArmOver} from '../src/v03/rika-new/arm-over.js';
import {setModelLoader} from '../src/v03/rika-new/files.js';
import {createWarriorRig} from './helpers/warrior-rig.js';

const near=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,`${a} ~ ${b}`);
function rig(){
 const engine=new NullEngine(),scene=new Scene(engine),actor=new TransformNode('hero',scene),hips=new TransformNode('Hips',scene),hand=new TransformNode('RightHand',scene);hips.parent=hand.parent=actor;
 const anchor=new TransformNode('v03-scabbard-anchor',scene);anchor.parent=hips;anchor.position.set(REST.posX,REST.posY,REST.posZ);anchor.rotationQuaternion=Quaternion.RotationYawPitchRoll(REST.rotY,REST.rotX,REST.rotZ);
 const sheath=CreateBox('sheath',{size:.1},scene);sheath.parent=anchor;const belt=CreateBox('v03-scabbard-belt-harness',{size:.05},scene);belt.parent=hips;
 const sword=CreateBox('Golden_Oathblade',{size:.1},scene);sword.parent=hand;sword.rotationQuaternion=Quaternion.Identity();
 const scabbard={scabbardAnchor:anchor,beltHarnessMesh:belt,sheathedPose:{position:[0,-.1,0],spin:0,scaling:[1,1,1]},combatSwordScale:1,swordHomeInfo:{parent:hand,pos:new Vector3(),rot:Quaternion.Identity(),scale:Vector3.One()}};
 const own=name=>{const node=new TransformNode('his-'+name,scene);return node;},body={seat:name=>({node:own(name),turn:Quaternion.Identity(),size:1})};
 return {engine,scene,actor,scabbard,body,anchor,belt,sword};
}

test('his sheath hangs broader, lower and further back than hers, and the straps turn with it',()=>{
 const r=rig(),made=createPartySword({scene:r.scene,actor:r.actor,scabbard:r.scabbard,body:r.body,heroAsset:null});
 assert.ok(made.anchor,'the sheath is copied');near(made.anchor.position.x,REST.posX+SWORD_SEAT.fwd);near(made.anchor.position.y,REST.posY+SWORD_SEAT.up);near(made.anchor.position.z,REST.posZ-SWORD_SEAT.out);
 const tip=q=>Vector3.Down().applyRotationQuaternion(q),his=tip(made.anchor.rotationQuaternion),hers=tip(r.anchor.rotationQuaternion);
 assert.ok(his.x<hers.x-.2,'the tip swings back');assert.ok(his.z>hers.z,'and in toward the leg');
 const belt=r.scene.getTransformNodeByName?.('his-Hips')?.getDescendants(false).find(node=>/belt/.test(node.name));assert.ok(belt);
 // The strap keeps its place beside the throat.
 const before=r.belt.position.subtract(r.anchor.position).applyRotationQuaternion(Quaternion.Inverse(r.anchor.rotationQuaternion)),after=belt.position.subtract(made.anchor.position).applyRotationQuaternion(Quaternion.Inverse(made.anchor.rotationQuaternion));
 for(const k of ['x','y','z'])near(before[k],after[k]);
 near(r.anchor.position.z,REST.posZ);made.dispose();r.engine.dispose();
});

test('the warrior\'s own scabbard takes the same seat while he is played',()=>{
 const r=rig(),made=createPartySword({scene:r.scene,actor:r.actor,scabbard:r.scabbard,body:r.body,heroAsset:null}),worn=wornSeat();
 near(worn.posX,made.anchor.position.x);near(worn.posY,made.anchor.position.y);near(worn.posZ,made.anchor.position.z);
 const turn=Quaternion.RotationYawPitchRoll(worn.rotY,worn.rotX,worn.rotZ);assert.ok(Math.abs(Quaternion.Dot(turn,made.anchor.rotationQuaternion))>1-1e-6);
 // With her in the saddle behind him both swing clear, and come back.
 made.saddle(true);const ride=wornSeat(SWORD_SADDLE);near(ride.posZ,made.anchor.position.z);near(made.anchor.position.z,REST.posZ-SWORD_SADDLE.out);
 made.saddle(false);near(made.anchor.position.z,REST.posZ-SWORD_SEAT.out);
 made.dispose();r.engine.dispose();
});
// 2026-12-30: in Alber a sword stands on its true edge. Where he cuts by the recorded strokes (no fencer under him yet) the blade turns about its own line in his fist, and nothing else of it moves.
test('the blade turns about its own line in his fist where a recorded cut asks for an edge, and lies as before when it is over',()=>{
 const r=rig(),home=Quaternion.RotationYawPitchRoll(.4,.3,1.1);r.scabbard.swordHomeInfo.rot=home;const made=createPartySword({scene:r.scene,actor:r.actor,scabbard:r.scabbard,body:r.body,heroAsset:null});made.put('hand');
 const look=()=>{const q=made.blade.rotationQuaternion,b=new Vector3(0,-1,0).applyRotationQuaternion(q),e=new Vector3(1,0,0).applyRotationQuaternion(q),k=new Vector3(0,1,0);k.subtractInPlace(b.scale(Vector3.Dot(k,b)));return {b,turn:Math.atan2(Vector3.Dot(Vector3.Cross(k,e),b),Vector3.Dot(k,e)),at:made.blade.position.clone()};},before=look();
 for(const a of [-1.5,.7,2.9]){made.edge(a);const now=look();near(Math.cos(now.turn-a),1,1e-4);near(Vector3.Dot(now.b,before.b),1);near(Vector3.Distance(now.at,before.at),0);}
 made.edge(null);near(Math.cos(look().turn-before.turn),1);made.edge(1);made.put('hip');made.put('hand');near(Math.cos(look().turn-before.turn),1);made.dispose();r.engine.dispose();
});
// 2026-12-30: a flat grey loop hung at his hip. The page is opened before the chapter is known, so on the first map of every visit the new Rika waits under it: the game's sheath comes without its picture then, and her slim one
// hangs on the same node. He copied both, or wore both when he was the one played.
test('whatever hangs there when the chapter begins, he carries the game\'s own sheath, painted, and nothing of hers',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{setModelLoader(null);scene.dispose();engine.dispose();});scene.useRightHandedSystem=true;const rig=await createWarriorRig(scene,'warrior'),asked=[];
 const piece=(name,picture)=>{const c=new AssetContainer(scene),mesh=CreateBox(name,{size:.1},scene),m=new StandardMaterial(name,scene);scene.removeMesh(mesh);m.albedoTexture=RawTexture.CreateRGBATexture(new Uint8Array(4),1,1,scene);m.albedoTexture.name=picture;mesh.material=m;c.meshes.push(mesh);c.rootNodes.push(mesh);c.materials.push(m);c.textures.push(m.albedoTexture);return c;};
 const scabbard=createWarriorScabbard({scene,actor:rig.root,nodes:rig.nodes,sword:rig.nodes.find(n=>n.name==='Golden_Oathblade'),initialMode:'noncombat',bare:true,loadModel:async url=>{const bare=/-bare\.glb$/.test(url.pathname);asked.push(bare?'bare':'painted');return piece('thick',bare?'grey':'leather');}});assert.equal(await scabbard.ready,true);
 setModelLoader(async()=>{const c=piece('slim','hers');c.own=()=>{};return c;});const slim=await createSlimSheath({scene});assert.ok(slim,'her sheath is one of her files');slim.hang(scabbard.scabbardAnchor);let straps=1;const over=createArmOver();over.from({over:Float32Array.of(.09,.2,.3,.09,.2,.3,.09,0),nape:[0,1.4,0]});assert.ok(over.hers.over[6]>0,'and the sword is drawn nearer than it is');
 const {document:doc}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),own=new Map(),actor=rig.root,seat=name=>{if(!own.has(name))own.set(name,new TransformNode('his-'+name,scene));return {node:own.get(name),turn:Quaternion.Identity(),size:1};};
 const party=createParty({api:{world:{scene,terrain:{heightAt:()=>0},warriorScabbard:scabbard,newRika:{rika:{sheath:slim,straps:{dispose(){straps=0;}},over}}},battle:{encounters:[],combat:{hp:5},playerHp:5,playerMaxHp:5},getPlayer:()=>actor,getController:()=>({state:'idle'}),playerModel:()=>rig.container},doc,root:doc.getElementById('app'),
  strokes:async()=>null,fencer:async()=>null,programs:async()=>{},magic:()=>({update(){},ring(){},pass(){},reset(){},dispose(){},inspect:()=>null}),
  bodies:({id})=>{const body={id,ready:false,shown:false,load:async()=>{body.ready=true;},seat,show(on){body.shown=on;},play(){},at(){},follow(){},pose(){},dispose(){body.ready=false;}};return body;}});t.after(()=>party.dispose());
 const seen=node=>node.getDescendants(false).filter(m=>m.getTotalVertices?.()&&m.isVisible&&m.isEnabled()&&m.metadata?.moonforestOutline!==true&&!/blade/i.test(m.name)).map(m=>m.material?.albedoTexture?.name);
 assert.ok(seen(scabbard.scabbardAnchor).includes('hers')&&!seen(scabbard.scabbardAnchor).includes('grey'),'so it hangs under her');
 party.set({members:['elena','joachim']});await party.prepare();const his=own.get('Hips');assert.ok(his,'he has a sword of his own');assert.deepEqual(asked,['bare','painted'],'its picture is asked for, once, before the cover goes up');assert.equal(straps,0);assert.ok(over.hers.over.every(v=>v===0),'his blade is where it is, in the leather and not over it');
 const there=seen(his);assert.ok(there.length>=2,'sheath and belt: '+there);assert.deepEqual([...new Set(there)],['leather']);
 // played, he wears the original
 assert.deepEqual([...new Set(seen(scabbard.scabbardAnchor))],['leather']);
});
