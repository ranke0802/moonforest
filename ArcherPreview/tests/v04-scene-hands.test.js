// What the hands of a told scene are at, they touch (chapter 2, user 2026-12-22 "모델 관통 금지"): Elena's hands lie on the arm he
// holds out (E22) and on his breast where he fell (E30), and neither body goes into the other. Real bodies, the real director,
// eight moments of each; a NullEngine draws nothing, the skins are worked out on the CPU.
import {SCENERY_ITEMS} from '../src/v03/scenery-items.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {TransformNode,Vector3} from '@babylonjs/core';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {bareCast} from './helpers/cast-rig.js';
import {bareStage} from './helpers/party-stage.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {HINGES,bonesOf} from '../src/v03/joint-settle.js';
import {createMeter} from './helpers/joint-angles.js';
import {Matrix} from '@babylonjs/core';
import {skipWaits} from './helpers/skip-waits.js';
skipWaits();

(0,eval)(readFileSync(new URL('../scripts/check-penetration.js',import.meta.url),'utf8'));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),skins=body=>body.record.encounter.asset.meshes.filter(m=>m.getTotalVertices?.()&&m.skeleton&&!/outline|ink/i.test(m.name)&&!m.metadata?.moonforestOutline);
const at=(p,m,i)=>[p[i*3]*m[0]+p[i*3+1]*m[4]+p[i*3+2]*m[8]+m[12],p[i*3]*m[1]+p[i*3+1]*m[5]+p[i*3+2]*m[9]+m[13],p[i*3]*m[2]+p[i*3+1]*m[6]+p[i*3+2]*m[10]+m[14]];
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function handOf(hers,side){
 const hand=[],name=new RegExp('^(?:'+side+'Hand|hand_\\w+'+side[0]+'$)');
 for(const mesh of skins(hers)){mesh.skeleton.prepare(true);const p=mesh.getPositionData(true,true),m=mesh.computeWorldMatrix(true).m,joints=mesh.getVerticesData('matricesIndices'),w=mesh.getVerticesData('matricesWeights');
  for(let i=0;i<p.length/3;i++){let most=0,joint=0;for(let k=0;k<4;k++)if(w[i*4+k]>most){most=w[i*4+k];joint=joints[i*4+k];}if(name.test(mesh.skeleton.bones[joint].name.replace('mixamorig:','')))hand.push(at(p,m,i));}}
 return hand;
}
// Her joints in degrees (helpers/joint-angles.js).
function meterOf(asset,hinge){
 const made=new Map(bonesOf(asset).map(row=>[row.node,row])),all=[],index=new Map(),visit=node=>{if(index.has(node))return index.get(node);const up=node.parent&&node.parent.name!=='__root__'&&made.has(node.parent)?visit(node.parent):-1;index.set(node,all.length);all.push({node,parent:up});return all.length-1;};
 for(const node of made.keys())visit(node);const meter=createMeter(all.map(({node,parent})=>({name:node.name,parent,bind:Array.from(Matrix.Compose(Vector3.One(),made.get(node).restQ,made.get(node).restP).m)})),{flexTo:{L:hinge[0],R:hinge[1]}});
 return ()=>{for(const one of all)one.node.computeWorldMatrix(true);return meter.measure(i=>all[i].node.getWorldMatrix().m);};
}
// The nearest a hand's skin comes to him: to the corners, the edges' middles and the middle of each of his triangles nearby.
function reach(hers,his,side){
 const hand=[],name=new RegExp('^(?:'+side+'Hand|hand_\\w+'+side[0]+'$)');
 for(const mesh of skins(hers)){mesh.skeleton.prepare(true);const p=mesh.getPositionData(true,true),m=mesh.computeWorldMatrix(true).m,joints=mesh.getVerticesData('matricesIndices'),w=mesh.getVerticesData('matricesWeights');
  for(let i=0;i<p.length/3;i++){let most=0,joint=0;for(let k=0;k<4;k++)if(w[i*4+k]>most){most=w[i*4+k];joint=joints[i*4+k];}if(name.test(mesh.skeleton.bones[joint].name.replace('mixamorig:','')))hand.push(at(p,m,i));}}
 assert.ok(hand.length>100,side+' hand');const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const v of hand)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]-.03);hi[k]=Math.max(hi[k],v[k]+.03);}
 const points=[],near=v=>v[0]>lo[0]&&v[0]<hi[0]&&v[1]>lo[1]&&v[1]<hi[1]&&v[2]>lo[2]&&v[2]<hi[2],mid=(...v)=>[0,1,2].map(k=>v.reduce((n,q)=>n+q[k],0)/v.length);
 for(const mesh of skins(his)){mesh.skeleton.prepare(true);const p=mesh.getPositionData(true,true),m=mesh.computeWorldMatrix(true).m,tri=mesh.getIndices();
  for(let t=0;t<tri.length;t+=3){const a=at(p,m,tri[t]);if(!near(a))continue;const b=at(p,m,tri[t+1]),c=at(p,m,tri[t+2]);points.push(a,b,c,mid(a,b),mid(b,c),mid(a,c),mid(a,b,c));}}
 let best=9;for(const v of hand)for(const q of points){const d=gap(v,q);if(d<best)best=d;}return best;
}
async function scene(t){
 const {scene}=bareStage(t),{document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),world={scene,camera:scene.activeCamera,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null},bodies=new Map();let act=null;
 for(const [name,id,height] of [['elena','apprentice-elena',1.6],['joachim','joachim',1.8]]){const body=createPartyBody({world,id,height,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();bodies.set(name,body);}
 const director=createStageDirector({doc:document,api:{world,input:{setSuspended(){}},getPlayer:()=>({position:new Vector3(),rotation:{y:0}}),forwardYaw:()=>0},party:{on:true,active:'elena',body:name=>bodies.get(name)??null,stage:value=>{act=value;}}});
 t.after(()=>{director.dispose();for(const body of bodies.values())body.dispose();});
 return {director,bodies,frames(n){for(let i=0;i<n;i++){director.update(1/30);act?.draw(1/30,bodies);for(const body of bodies.values()){body.record.living?.update(1/30);body.record.cloth?.update(1/30);}}}};
}
// How deep in him she is, measured once for a moment and then asked part by part.
const root=body=>body.record.encounter.actor,depths=(a,b)=>{const rows=checkPenetration(root(a),root(b)).parts;return parts=>Math.max(0,...rows.filter(row=>parts.test(row.part)).map(row=>row.depth));};
for(const [name,cue] of [
 ['on the arm he holds out (E22)',{set:'gate',cam:'hands',j:{pose:'sitOffer',look:'e'},e:{pose:'kneel',look:'arm',at:[-.02,.72,170]}}],
 ['on his breast where he fell (E30)',{set:'fallen',cam:'near',e:{pose:'kneelLow',look:'arm'}}],
])test('her hands lie '+name+', and she is nowhere in him',async t=>{
 const s=await scene(t),e=s.bodies.get('elena'),j=s.bodies.get('joachim');await Promise.all([s.director.open(cue),wait(0)]);assert.ok(s.director.active);s.frames(90);
 for(let moment=0;moment<8;moment++){
  s.frames(13);const hands=['Left','Right'].map(side=>reach(e,j,side));
  for(const d of hands)assert.ok(d<.016,moment+': '+hands.map(v=>(v*100).toFixed(1)+' cm').join(', '));
  const worst=depths(e,j);assert.ok(worst(/^(hand|arm)/)<=.022,moment+": hands in him");assert.ok(worst(/^(head|body|leg)/)<=.012,moment+": she in him");
 }
});
// User 2026-12-26: "천 묶을때 손가락 관통함. 어깨 자세 불편해보임." Every time she ties the ribbon: an end is between the fingers of each hand until the knot is drawn, no finger is in his arm, his armour or
// the other hand, her elbows are bent and her arms low, and he leaves her an arm at rest. From the first frame of the shot (filmed 2026-12-23: her hands came up through his forearm then).
const told=(id,text)=>{const lines=elenaJournal('ko').DIALOGUES[id],at=lines.findIndex(line=>line.text?.includes(text));assert.ok(at>0,id+' '+text);return {cues:lines.slice(0,at+1).map(line=>line.cue)};};
for(const [name,{cues},wide] of [['kneeling at his side (E22)',told('c2-meet','보랏빛 끈')],['on the tower (E27)',told('c2-moon','저번에도'),true],['on their feet (E30)',told('c2-water','한 번 더 돌려')]])test('she ties the ribbon, '+name+': the ends in her fingers, her fingers in nothing',async t=>{
 // The picture she ties it in: the last one the scene goes over to before it (c2-water begins at the apothecary's pot since 2026-12-30).
 const s=await scene(t),e=s.bodies.get('elena'),j=s.bodies.get('joachim');let first=-1,set=null;for(const [i,cue] of cues.entries())if(cue?.set&&cue.set!==set){set=cue.set;first=i;}await Promise.all([s.director.open(cues[first]),wait(0)]);assert.ok(s.director.active);s.frames(20);
 for(const cue of cues.slice(first+1,-1))if(cue&&!cue.fade){s.director.line({cue});s.frames(16);}else if(cue){s.director.cue(cue,true);s.frames(16);}
 const meter=meterOf(e.record.encounter.asset,HINGES[e.spec.id]);s.director.line({cue:cues.at(-1)});const his=j.rig.joint('LeftForeArm').node;let seen=0,low=180,high=0,deep=0;
 for(let time=0;time<5.6;){
  const n=time?7:1;s.frames(n);time+=n/30;const ends=root(e).getScene().getMeshByName('v04-ribbon-ends'),held=!!ends?.isEnabled(false);
  if(held&&time>.1){seen++;const p=ends.getVerticesData('position'),row=6;for(const [k,side] of [[0,'Left'],[1,'Right']]){const at=(k*16+12)*row,end=[(p[at]+p[at+3])/2,(p[at+1]+p[at+4])/2,(p[at+2]+p[at+5])/2];let near=9;for(const v of handOf(e,side))near=Math.min(near,gap(v,end));assert.ok(near<.014,`${time.toFixed(1)}: ${side} holds nothing, ${(near*100).toFixed(1)} cm`);}}
  const worst=depths(e,j),inHim=worst(/^hand/);deep=Math.max(deep,inHim);assert.ok(inHim<=.003,time.toFixed(1)+': fingers in him '+inHim);assert.ok(worst(/^arm/)<=(wide?.022:.012),time.toFixed(1)+': a sleeve in him '+worst(/^arm/));if(time>.25)assert.ok(worst(/^(head|body|leg)/)<=.02,time.toFixed(1)+': she in him '+worst(/^(head|body|leg)/));
  const a=meter();for(const k of ['L','R']){low=Math.min(low,time>.3&&time<4.2?a[k+'.elbow']:180);high=Math.max(high,a[k+'.armLift']);assert.ok(Math.abs(a[k+'.wristFlex'])<42&&Math.abs(a[k+'.wristSide'])<26,time.toFixed(1)+' '+k+' wrist '+a[k+'.wristFlex'].toFixed(0)+' '+a[k+'.wristSide'].toFixed(0));}
  assert.ok(his);
 }
 t.diagnostic(`elbows bent by ${low.toFixed(0)} at least, upper arms raised by ${high.toFixed(0)} at most, fingers ${(deep*1000).toFixed(0)} mm in him`);assert.ok(seen>=15,'the ends '+seen);assert.ok(low>(wide?35:42),'elbow '+low);assert.ok(high<68,'arm '+high);
 assert.equal(root(e).getScene().getMeshByName('v04-ribbon-ends')?.isEnabled(false),false,'the knot is drawn');assert.ok(j.rig.joints.some(row=>row.name==='cloth_band'&&Math.abs(row.node.scaling.x-1)<1e-6));
 s.director.end();assert.equal(root(e).getScene().getMeshByName('v04-ribbon-ends'),null,'nothing is left of them');
});
// User 2026-12-23: "성녀가 종을 잡고 있지 않음."
test('both her hands hold the bell’s rope, before the pull, all through it and after',async t=>{
 const s=await scene(t),e=s.bodies.get('elena'),bell=new TransformNode('v03-scenery-watch-bell',root(e).getScene());const hung=SCENERY_ITEMS.find(row=>row.id==='watch-bell');bell.position.set(hung.x,hung.lift,hung.z);
 await Promise.all([s.director.open({set:'tower',cam:'bell',e:{pose:'ring',look:'j',at:[.215,-.275,215]},j:{pose:'sleepWall',at:[-.46,.42,175]}}),wait(0)]);assert.ok(s.director.active);s.frames(60);
 // How far the rope runs from the hollow of each fist: between the palm and the bent fingers.
 const held=()=>{bell.computeWorldMatrix(true);const m=bell.getWorldMatrix(),top=bell.getAbsolutePosition(),way=Vector3.TransformNormal(new Vector3(0,-1,0),m).normalize();return ['L','R'].map(k=>{const joint=name=>{const n=e.rig.joint(name).node;n.computeWorldMatrix(true);return n.getAbsolutePosition();},one=joint('hand_f1'+k),two=joint('hand_f2'+k),wrist=joint(k==='L'?'LeftHand':'RightHand'),hollow=one.add(two).scale(.5).add(wrist.subtract(one).scale(.3)),off=hollow.subtract(top),along=Vector3.Dot(off,way);assert.ok(along>.6&&along<.93,k+' '+along.toFixed(2)+' m down the rope');return off.subtract(way.scale(along)).length();});};
 let most=Math.max(...held()),swung=0;assert.ok(most<.02,'still: '+held().map(v=>(v*100).toFixed(1)));void s.director.pull();
 for(let i=0;i<48;i++){s.frames(3);for(const v of held())most=Math.max(most,v);swung=Math.max(swung,Math.abs(2*Math.acos(Math.min(1,Math.abs(bell.rotationQuaternion?.w??1)))));}
 assert.ok(most<.022,'at the worst '+(most*100).toFixed(1)+' cm');assert.ok(swung>.1,'the bell swings: '+swung);s.frames(40);assert.equal(bell.rotationQuaternion,null,'and hangs still again');
});
