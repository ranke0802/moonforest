// Her first day in Mondheim (user 2026-12-28: "처음에 성녀가 물 못데우는 뻘짓하는데 그러지말고 병자부터 치료하고 그 이후에 어설픈 행동 하는걸로 바꿔줘"): whoever is worst off first, by her own hand; the relief; only
// then the kettle. Records from before stand where they stood.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,NullEngine,Quaternion,Scene,Vector3} from '@babylonjs/core';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {createQuestLog} from '../src/v03/quests.js';
import {questKey} from '../src/v03/chapter-progress.js';
import {restPlaces} from '../src/v03/village-works.js';
import {parseHTML} from 'linkedom';
import {TransformNode} from '@babylonjs/core';
import {BED,TENDING,createSickbed} from '../src/v03/party/sickbed.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {bareCast,decoders} from './helpers/cast-rig.js';
import {bareStage} from './helpers/party-stage.js';
import {createBodies,createChapter2,memory,passTime,play,useFrameClock} from './helpers/chapter2-fixture.js';

const quiet=t=>{const real=console.warn;console.warn=(...a)=>{if(!/unavailable|skipped|suppressor/.test(String(a[0])))real(...a);};t.after(()=>{console.warn=real;});};
test('the order of the day: she asks for the one who is worst off, heals him herself, he is well, and after that the water',()=>{
 for(const lang of ['ko','en','ja','zh','vi']){
  const {QUESTS,DIALOGUES,PARTY}=elenaJournal(lang),steps=QUESTS.find(q=>q.id==='E22').steps,ids=steps.map(s=>s.id);assert.deepEqual(ids.slice(0,6),['arrive','herbalist','ward','mend','eased','alarm']);
  const mend=steps[3];assert.equal(mend.type,'tend');assert.equal(mend.beat.key,'F');assert.equal(mend.beat.patient,'g');assert.ok(!mend.beat.vain);for(const step of steps.slice(0,6))assert.ok(step.text,lang+' '+step.id);
  assert.ok(PARTY.some(row=>row.at==='E22/alarm'));for(const id of ['c2-herbalist','c2-ward','c2-eased'])assert.ok(DIALOGUES[id].every(line=>line.text),id);
 }
 const {DIALOGUES}=elenaJournal('ko'),said=id=>DIALOGUES[id].map(line=>line.text).join('\n');
 for(const id of ['c2-arrive','c2-herbalist','c2-ward'])assert.doesNotMatch(said(id),/물은 자신|뜨거|물 온도|데우/,id+': no kettle yet');
 const after=said('c2-eased');assert.ok(after.includes('열도 내렸어요')&&after.indexOf('열도 내렸어요')<after.indexOf('물은 자신 있어요'),'the relief first');
 // Her light closes wounds and brings no illness down (E25 is about nothing else): his fever comes from a wound.
 assert.match(said('c2-herbalist'),/상처가 곪아서 열이/);assert.match(said('c2-eased'),/상처가 아물었어요/);assert.match(said('c2-fever'),/이건 병이에요/);assert.doesNotMatch(said('c2-fever'),/열은 못 내려요/);
});
test('played: from the chief to the boy, the key inside the picture, awake, the kettle, and Jeffrey calls',async t=>{
 quiet(t);const restore=useFrameClock();t.after(restore);const woken=[],g=createChapter2({at:'E22/herbalist'});t.after(()=>g.dispose());
 const seen=[];while(!['E22/alarm','E22/gate'].includes(g.key())){const at=g.key();seen.push(at);assert.ok(await play(g,g.step,{onLine:line=>{const now=g.director.inspect();if(/^E22\/(ward|eased)$/.test(at)&&line&&!line.cue?.black)woken.push([at,now.set,g.director.person('g')?.pose??null]);}}),at);if(seen.length>8)break;}
 assert.deepEqual(seen,['E22/herbalist','E22/ward','E22/mend','E22/eased']);assert.deepEqual(g.errors,[]);
 assert.ok(woken.some(([at,set,pose])=>at==='E22/ward'&&set==='cot'&&pose==='abed'));assert.ok(woken.some(([at,set,pose])=>at==='E22/eased'&&set==='cot'&&pose==='abedWake'));assert.ok(woken.some(([,set])=>set==='kettle'));
 assert.equal(g.key(),'E22/alarm');
});
test('he lies in the ward on that day alone, on a cot of its own, and stands before his post again when she is no longer new',()=>{
 const {NPCS}=elenaJournal('ko'),ill=NPCS.find(npc=>npc.id==='sick-boy'),pupil=NPCS.find(npc=>npc.id==='trainee-boy'),girl=NPCS.find(npc=>npc.id==='trainee-girl');
 assert.ok(restPlaces.some(cot=>Math.hypot(cot.x-ill.x,cot.z-ill.z)<.6));for(const key of ill.during)assert.ok(pupil.absent.includes(key),key+': there is one of him');
 assert.ok(!girl.absent.includes('E22/ward'));assert.ok(pupil.absent.includes('E22/rounds'));assert.ok(!pupil.absent.includes('E23/excuse'));
});
test('a record written before stands on the same step, with or without its name',()=>{
 const {QUESTS}=elenaJournal('ko'),read=row=>{const storage=memory();storage.setItem(questKey(2),JSON.stringify(row));const log=createQuestLog({quests:QUESTS,storage,key:questKey(2)});log.load();return log.quest()?.id+'/'+log.step()?.id;};
 ['arrive','herbalist','alarm','gate','wound','tend','meet','cover','bell','rounds'].forEach((id,step)=>{assert.equal(read({v:2,id:'E22',quest:1,step,count:0,done:[]}),'E22/'+id);assert.equal(read({v:2,id:'E22',at:id,quest:1,step,count:0,done:[]}),'E22/'+id);});
 ['wagon','horse','thanks','village'].forEach((id,step)=>assert.equal(read({v:2,id:'E21',quest:0,step,count:0,done:[]}),'E21/'+id));
});
test('how he lies: on the bedding, his breath short and then slow, his eyes shut and then open; gone with his model',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);const {makeBody}=createBodies(scene),body=makeBody({id:'apprentice-elena',height:1.32});await body.load();
 const root=body.root,asset={transformNodes:root.getDescendants(false)};let layer=null,lids=null,there=true;const visual={height:1.32,roam(){},layer(fn){layer=fn;},lids(v){lids=v;}},bed=createSickbed({member:id=>there&&id==='sick-boy'?{visual}:null});
 bed.update();assert.equal(typeof layer,'function');const run=(seconds,into)=>{let last=null,sign=0;for(let i=0;i<seconds*30;i++){root.position.set(3,1,4);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,.4,root.rotationQuaternion);assert.equal(layer(root,asset,1/30),true);
  // his breast alone goes up and down: the rest of him lies still (user 2026-12-30: "물침대인것처럼 누워있는 훈련병이 자꾸 위아래로 둥둥")
  const now3={},where=root.position.y;assert.equal(bed.breast(now3),true);const y=where+now3.y-(into.base??=now3.y);into.floor=Math.min(into.floor??99,where);into.roof=Math.max(into.roof??-99,where);const head={};if(bed.face(head)){into.headLow=Math.min(into.headLow??99,head.y);into.headHigh=Math.max(into.headHigh??-99,head.y);}if(last!==null){const now=Math.sign(y-last);if(now&&now!==sign){into.turns++;sign=now;}}last=y;into.least=Math.min(into.least,y);into.most=Math.max(into.most,y);}return into;};
 const fresh=()=>({turns:0,least:99,most:-99}),ill=run(6,fresh());assert.ok(ill.roof-ill.floor<1e-6,'the whole of him moves: '+(ill.roof-ill.floor));assert.ok(ill.headHigh-ill.headLow<.0015,'his head moves with it: '+(ill.headHigh-ill.headLow));assert.ok(ill.most-ill.least>.005&&ill.most-ill.least<.012,'his breast: '+(ill.most-ill.least));assert.equal(lids,1);assert.ok(ill.least>1+BED.up-.05&&ill.most<1+BED.up+.05,`on the bed: ${ill.least} to ${ill.most}`);const at={};assert.equal(bed.breast(at),true);assert.ok(at.y>1.3&&at.y<1.8,'laid down: '+at.y);
 bed.pose('abedWake');run(4,fresh());const calm=run(6,fresh());assert.equal(lids,0);assert.ok(calm.turns<ill.turns/2,`${calm.turns} of ${ill.turns}`);assert.ok(Math.abs(calm.most-ill.most)<.03);
 there=false;bed.update();assert.equal(bed.visual,null);assert.equal(bed.breast(at),false);scene.dispose();engine.dispose();
});
// The boy himself as shipped, 1.32 m tall, as a villager's visual for sickbed.js.
async function boy(scene){
 await decoders();const asset=await bareCast.load(scene,new URL('../src/v03/models/village-trainee-boy.glb',import.meta.url)),root=new TransformNode('boy',scene),inner=new TransformNode('boy-in',scene);inner.parent=root;root.rotationQuaternion=new Quaternion();
 for(const node of [...asset.meshes,...asset.transformNodes])if(!node.parent)node.parent=inner;for(const group of asset.animationGroups)group.stop();const group=asset.animationGroups.find(one=>one.name==='Idle_Stand');group.start(true);group.pause();const at=group.from+(group.to-group.from)*.1;group.goToFrame(at);
 const corners=visit=>{for(const mesh of asset.meshes){if(!mesh.isEnabled()||!mesh.getTotalVertices?.()||/outline|silhouette/i.test(mesh.name))continue;mesh.skeleton?.prepare(true);const p=mesh.getPositionData(true,true),m=mesh.computeWorldMatrix(true).m;for(let i=0;i<p.length;i+=3)visit(p[i]*m[0]+p[i+1]*m[4]+p[i+2]*m[8]+m[12],p[i]*m[1]+p[i+1]*m[5]+p[i+2]*m[9]+m[13],p[i]*m[2]+p[i+1]*m[6]+p[i+2]*m[10]+m[14]);}};
 let low=9,high=-9;corners((x,y)=>{low=Math.min(low,y);high=Math.max(high,y);});inner.scaling.setAll(1.32/(high-low));const place={x:0,y:0,z:0,yaw:0};let layer=null;
 return {asset,root,corners,visual:{height:1.32,settled:Promise.resolve(),roam(){},talk(){},gesture(){},lids(){},layer(fn){layer=fn;},get position(){return place;},place(x,y,z,yaw){Object.assign(place,{x,y,z,yaw});}},step(dt){group.goToFrame(at);root.position.set(place.x,place.y,place.z);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,place.yaw,root.rotationQuaternion);layer?.(root,asset,dt);root.computeWorldMatrix(true);}};
}
test('the quilt lies over his legs and his boots at every breath, ill and well: nothing of him stands out of it, nor does it float',async t=>{
 quiet(t);const {scene}=bareStage(t),he=await boy(scene),bed=createSickbed({member:()=>({visual:he.visual})});he.visual.place(3,0,-2,.7);bed.update();he.step(1/30);assert.ok(bed.quilt);
 const sin=Math.sin(.7),cos=Math.cos(.7);let out=-9,lowest=9,feet=0;const look=()=>he.corners((x,y,z)=>{const dx=x-3,dz=z+2,along=dx*sin+dz*cos,over=bed.quilt.over(dx*cos-dz*sin,along);if(!(over>0))return;const by=y-over;out=Math.max(out,by);if(along>.45){feet=Math.max(feet,along);lowest=Math.min(lowest,-by);}});
 for(const pose of ['abed','abedWake']){bed.pose(pose);for(let i=0;i<150;i++){he.step(1/30);if(i%5===0)look();}}
 assert.ok(out<-.004,'out of it by '+(out*100).toFixed(1)+' cm');assert.ok(feet>.85,'his feet are under it');assert.ok(lowest<.06,'over him by '+(lowest*100).toFixed(1)+' cm');
 // Her light: no sign and no ring, over in its time, and all of it goes with him.
 assert.equal(bed.tend(),true);assert.equal(bed.light.mesh.isEnabled(),true);for(let i=0;i<TENDING.seconds*30+2;i++)he.step(1/30);assert.equal(bed.light.active,false);assert.equal(bed.light.mesh.isEnabled(),false);
 const meshes=[bed.quilt.mesh,bed.light.mesh];bed.leave();assert.ok(meshes.every(mesh=>mesh.isDisposed()));assert.equal(bed.tend(),false);
});
test('her hands lie on his breast while the light goes in, and in her lap when it is done',async t=>{
 quiet(t);const {scene}=bareStage(t),restore=useFrameClock();t.after(restore);const he=await boy(scene),her=createPartyBody({world:{scene,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null},id:'apprentice-elena',height:1.6,makeWorld:(w,spec)=>createDirectCastWorld(w,spec,bareCast)});await her.load();t.after(()=>her.dispose());
 const others=new Map([['sick-boy',{npc:{id:'sick-boy'},visual:he.visual}],['herbalist',{npc:{id:'herbalist'},visual:{height:1.72,settled:Promise.resolve(),roam(){},talk(){},gesture(){},position:null,place(x,y,z,yaw){this.position={x,y,z,yaw};}}}]]),bed=createSickbed({member:id=>others.get(id)}),{document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),world={scene,camera:scene.activeCamera,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null};let act=null;
 const director=createStageDirector({doc:document,cot:bed,member:id=>others.get(id)??null,api:{world,input:{setSuspended(){}},getPlayer:()=>({position:new Vector3(),rotation:{y:0}}),forwardYaw:()=>0},party:{on:true,active:'elena',body:name=>name==='elena'?her:null,stage:value=>{act=value;}}});t.after(()=>director.dispose());
 const frames=async n=>{for(let i=0;i<n;i++){passTime(1000/30);bed.update();he.step(1/30);director.update(1/30);act?.draw(1/30,new Map([['elena',her]]));her.live(1/30);await new Promise(resolve=>setImmediate(resolve));}};
 let up=false;void director.open({set:'cot',cam:'hands',e:{look:'arm'}}).then(()=>{up=true;});for(let i=0;i<300&&!up;i++)await frames(1);assert.ok(up);await frames(50);
 const C=STAGE_SETS.cot,top=()=>{const T=new Map();he.corners((x,y,z)=>{const key=Math.round(x*40)+','+Math.round(z*40);if(!(T.get(key)>y))T.set(key,y);});return T;};
 const hands=side=>{const out=[];for(const mesh of her.record.encounter.asset.meshes){if(!mesh.isEnabled()||!mesh.getTotalVertices?.()||!mesh.skeleton||/outline|silhouette|face|lids/i.test(mesh.name))continue;mesh.skeleton.prepare(true);const p=mesh.getPositionData(true,true),m=mesh.computeWorldMatrix(true).m,J=mesh.getVerticesData('matricesIndices'),W=mesh.getVerticesData('matricesWeights');
  for(let i=0;i<p.length/3;i++){let most=0;for(let k=1;k<4;k++)if(W[i*4+k]>W[i*4+most])most=k;if(!mesh.skeleton.bones[J[i*4+most]].name.includes(side+'Hand'))continue;const x=p[i*3],y=p[i*3+1],z=p[i*3+2];out.push([x*m[0]+y*m[4]+z*m[8]+m[12],x*m[1]+y*m[5]+z*m[9]+m[13],x*m[2]+y*m[6]+z*m[10]+m[14]]);}}return out;};
 const lies=side=>{const T=top();let least=9,deep=0;for(const [x,y,z] of hands(side)){const under=T.get(Math.round(x*40)+','+Math.round(z*40));if(under===undefined)continue;least=Math.min(least,Math.abs(y-under));deep=Math.max(deep,under-y);}return {least,deep};};
 for(const side of ['Left','Right']){const {least,deep}=lies(side);t.diagnostic(`${side}: ${(least*100).toFixed(1)} cm off, ${(deep*100).toFixed(1)} cm in`);assert.ok(least<.02,side+' does not touch him: '+least);assert.ok(deep<.03,side+' in him by '+deep);}
 director.line({cue:{cam:'boy',g:{pose:'abedWake',look:'e'},e:{pose:'besideBed',look:'g'}}});await frames(60);const [x,z]=[C.at.x+C.people.g[0],C.at.z+C.people.g[1]];
 for(const side of ['Left','Right']){const all=hands(side),near=Math.min(...all.map(p=>Math.abs(p[0]-x)));assert.ok(near>.28,side+' is back with her: '+near);assert.ok(Math.max(...all.map(p=>p[1]))<.62,side+' is down');}
});
