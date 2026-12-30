// Chapter 2, act 3, told by its own models (user 2026-12-30: "2장에서 사이사이에 원화 들어가는거 다 빼자"). What the joints and the lens tests do not look at: that hands which touch do touch, that a needle is
// between the fingers that hold it, and that nothing shakes for as long as somebody reads.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {Vector3} from '@babylonjs/core';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {PINCH} from '../src/v03/party/pose-parts.js';
import {NEEDLE} from '../src/v03/party/plays/act3-farewell.js';
import {ACT3} from '../src/v03/data/chapter2/act3.js';
import {STAGE_SETS} from '../src/v03/data/chapter2/stage.js';
import {bareCast} from './helpers/cast-rig.js';
import {bareStage} from './helpers/party-stage.js';
import {passTime,useFrameClock} from './helpers/chapter2-fixture.js';
import {smithVisual} from './helpers/smith-visual.js';
import {STAGE_PLAYS} from '../src/v03/party/stage-plays.js';
import makeForge,{BEAT,LOUD,ROUND,blowAt} from '../src/v03/party/plays/act3-forge.js';
(0,eval)(readFileSync(new URL('../scripts/check-penetration.js',import.meta.url),'utf8'));

test('no line of act 3 names a painting, none is said on a black screen',()=>{
 for(const [id,lines] of Object.entries(ACT3))for(const [i,line] of lines.entries())if(Array.isArray(line))assert.ok(typeof line[1]==='number',id+'#'+i+' '+line[1]);else assert.ok(!line.black,id+'#'+i+' black');
});
const cuesOf=id=>{const out=[];let cue=null;for(const row of ACT3[id])if(Array.isArray(row)){out.push(cue);cue=null;}else cue={...cue,...row};return out;};
async function put(t,at=[0,0,46],more={}){
 const warn=console.warn;console.warn=(...a)=>{if(!/fetch failed|not implemented/.test(String(a[1]??a[0])))warn(...a);};t.after(()=>{console.warn=warn;});
 const {scene}=bareStage(t),{document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),world={scene,camera:scene.activeCamera,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null},bodies=new Map();let act=null;
 for(const [name,id,height] of [['elena','apprentice-elena',1.6],['joachim','joachim',1.8]]){const body=createPartyBody({world,id,height,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();bodies.set(name,body);}
 const restore=useFrameClock(),actor={position:new Vector3(...at),rotation:{y:0}},director=createStageDirector({doc:document,api:{world,input:{setSuspended(){}},getPlayer:()=>actor,forwardYaw:()=>0},party:{on:true,active:'elena',body:name=>bodies.get(name)??null,stage:value=>{act=value;}},...more});
 t.after(()=>{restore();director.dispose();for(const body of bodies.values())body.dispose();});
 const frame=async(dt=1/30)=>{passTime(dt*1000);director.update(dt);act?.draw(dt,bodies);for(const body of bodies.values())body.live(dt);await new Promise(resolve=>setImmediate(resolve));};
 const joint=(name,id)=>{const {node}=bodies.get(name).rig.joint(id);node.computeWorldMatrix(true);return node.getAbsolutePosition().clone();};
 return {scene,director,bodies,frame,joint,async run(seconds,dt=1/30){for(let i=Math.round(seconds/dt);i>0;i--)await frame(dt);},async open(cue){let up=false;void director.open(cue).then(()=>{up=true;});for(let i=0;i<900&&!up;i++)await frame();for(let i=0;i<30&&director.covered;i++)await frame();},line(cue){if(cue)director.line({cue});}};
}
// The skin of one hand, in the world.
function handOf(body,side){
 const out=[],own=new RegExp('^(?:'+side+'Hand|hand_\\w+'+side[0]+'$)');
 for(const mesh of body.record.encounter.asset.meshes){if(!mesh.getTotalVertices?.()||!mesh.skeleton||/outline|ink|silhouette/i.test(mesh.name)||mesh.metadata?.moonforestOutline)continue;mesh.skeleton.prepare(true);const p=mesh.getPositionData(true,true),m=mesh.computeWorldMatrix(true).m,joints=mesh.getVerticesData('matricesIndices'),w=mesh.getVerticesData('matricesWeights');
  for(let i=0;i<p.length/3;i++){let most=0;for(let k=1;k<4;k++)if(w[i*4+k]>w[i*4+most])most=k;if(!own.test(mesh.skeleton.bones[joints[i*4+most]].name.replace('mixamorig:','')))continue;const x=p[i*3],y=p[i*3+1],z=p[i*3+2];out.push([x*m[0]+y*m[4]+z*m[8]+m[12],x*m[1]+y*m[5]+z*m[9]+m[13],x*m[2]+y*m[6]+z*m[10]+m[14]]);}}
 return out;
}
const gap=(a,b)=>{let best=9;for(const v of a)for(const q of b)best=Math.min(best,(v[0]-q[0])**2+(v[1]-q[1])**2+(v[2]-q[2])**2);return Math.sqrt(best);};
const deep=(s,part)=>Math.max(0,...checkPenetration(s.bodies.get('elena').root,s.bodies.get('joachim').root).parts.filter(row=>part.test(row.part)).map(row=>row.depth));

test('the last evening: the backs of their hands touch, and are a finger’s breadth apart before and after it',async t=>{
 const s=await put(t),cues=cuesOf('c2-promise');await s.open(cues[0]);for(const cue of cues.slice(1)){s.line(cue);await s.frame();}
 const hands=()=>gap(handOf(s.bodies.get('elena'),'Right'),handOf(s.bodies.get('joachim'),'Left'));
 await s.run(.7);const before=hands();assert.ok(before>.012&&before<.05,'before '+before);await s.run(2.5);const there=hands();assert.ok(there<.006,'touching '+there);assert.ok(deep(s,/hand/)<=.01,'not in each other');await s.run(4);assert.ok(hands()>.003,'after');
});
test('farewell: what she draws from his neck is between her finger and thumb all the way, his hand between hers, and hers at last by the ribbon on his arm',async t=>{
 const s=await put(t),cues=cuesOf('c2-farewell'),e=s.bodies.get('elena'),j=s.bodies.get('joachim');await s.open(cues[0]);await s.run(.5);s.line(cues[1]);await s.run(.5);s.line(cues[2]);await s.run(.6);
 const needle=s.bodies.get('elena').root.getScene().meshes.find(mesh=>mesh.name.startsWith('v04-needle'));assert.ok(needle,'the needle is there');let worst=0;
 for(let i=0;i<24;i++){
  await s.run(.15);const H=s.joint('elena','RightHand'),M=s.joint('elena','RightHandMiddle1'),T=s.joint('elena','RightHandThumb1'),f=M.subtract(H).normalize(),q=T.subtract(H),u=q.subtract(f.scale(Vector3.Dot(q,f))).normalize(),p=Vector3.Cross(f,u).scale(-1),at=H.add(f.scale(PINCH[0])).add(u.scale(PINCH[1])).add(p.scale(PINCH[2]));
  // The needle's line, from its point to its end.
  needle.computeWorldMatrix(true);const m=needle.getWorldMatrix(),box=needle.getBoundingInfo().boundingBox;let near=9;for(const point of box.vectorsWorld)near=Math.min(near,Vector3.Distance(point,at));worst=Math.max(worst,near);assert.ok(m);
 }
 assert.ok(worst<.024,'thumb and finger are '+(worst*100).toFixed(1)+' cm from the end of it');
 s.line(cues[3]);await s.run(1.2);const his=handOf(j,'Left');for(const side of ['Left','Right'])assert.ok(gap(handOf(e,side),his)<.012,side+' at his hand');assert.ok(deep(s,/hand/)<=.02,'no deeper than two centimetres');
 s.line(cues[4]);await s.run(.8);assert.ok(gap(handOf(e,'Left'),handOf(j,'Left'))>.10,'his hand is theirs no more');await s.run(3);
 const band=j.rig.joint('cloth_band')?.node??j.record.encounter.asset.transformNodes.find(node=>node.name==='cloth_band');band.computeWorldMatrix(true);const B=band.getAbsolutePosition(),near=gap(handOf(e,'Left'),[[B.x,B.y,B.z]]);assert.ok(near<.12,'her hand is by the ribbon: '+near);assert.ok(deep(s,/hand|arm/)<=.02);
 assert.ok(NEEDLE.long<.08);
});
test('she runs to him, falls short and stays there: nothing shakes at 60, at 144 and with uneven frames, and a hand’s breadth stays between them',async t=>{
 for(const steps of [[1/60],[1/144],[1/60,1/30,1/90,1/24]]){
  const s=await put(t),cues=cuesOf('c2-reach');await s.open(cues[0]);let k=0;const go=async seconds=>{for(let past=0;past<seconds;k++){const dt=steps[k%steps.length];past+=dt;await s.frame(dt);}};await go(1.5);s.line(cues[1]);await go(3.2);
  const at=()=>['Head','LeftHand','RightHand','Hips'].map(name=>s.joint('elena',name));let was=at(),most=0;
  for(let i=0;i<60;i++){const dt=steps[k++%steps.length];await s.frame(dt);const now=at();for(const [n,p] of now.entries())most=Math.max(most,Vector3.Distance(p,was[n])/dt);was=now;}
  assert.ok(most<.12,'metres a second '+most.toFixed(3));const between=gap(handOf(s.bodies.get('elena'),'Left'),handOf(s.bodies.get('joachim'),'Left'));assert.ok(between>.06&&between<.42,'between them '+between);s.director.end();
 }
 assert.equal(STAGE_SETS.reach.play,'act3-reach');
});
// 2026-12-30: he stood a step beside them and looked at them while Joachim told her "가릭 씨한테도 그냥 쓸 데가 있다고만 했고요".
test('the smith talks to them, then he has turned to his anvil and works: every blow comes down on the bar and is heard softly, his feet stay where they are, and nothing is left of it',async t=>{
 const own=globalThis.fetch;globalThis.fetch=async(url,...rest)=>String(url).startsWith('file:')?new Response(readFileSync(new URL(String(url)))):own(url,...rest);t.after(()=>{globalThis.fetch=own;});
 let smith=null,play=null;const heard=[],plays={...STAGE_PLAYS,'act3-forge':async()=>({default:(stage,set)=>play=makeForge(Object.defineProperty(Object.create(stage),'load',{value:bareCast.load}),set)})};
 const s=await put(t,[0,0,46],{plays,sound:(name,options)=>heard.push([name,options]),member:id=>id==='smith'?smith:null}),d=s.director;smith={npc:{id:'smith'},visual:await smithVisual(s.scene)};t.after(()=>smith.visual.dispose());
 // His body is drawn after the stage has spoken, as in the game.
 const frame=async dt=>{await s.frame(dt);smith.visual.update(dt);},run=async(seconds,dt=1/30)=>{for(let i=Math.round(seconds/dt);i>0;i--)await frame(dt);};
 const cues=cuesOf('c2-day-smith'),{hold,then,...first}=cues[0];assert.ok(hold>0&&then==='s');await s.open(first);await run(.5);const away=()=>{const one=d.person('s'),he=d.person('j'),by=Math.atan2(he.x-one.x,he.z-one.z)-one.yaw;return Math.abs(Math.atan2(Math.sin(by),Math.cos(by)))*180/Math.PI;};
 for(const cue of cues.slice(1,3)){s.line(cue);await run(.6);}assert.ok(away()<20,'he speaks to them');assert.equal(smith.visual.layered,false);assert.deepEqual(heard,[]);
 const {before,...said}=cues[3];s.line(before);await frame(1/60);assert.ok(away()>80,'he has turned from them '+away());assert.equal(smith.visual.layered,true);
 const find=name=>smith.visual.asset.transformNodes.find(node=>node.name==='mixamorig:'+name),at=name=>{const line=[];for(let up=find(name);up;up=up.parent)line.unshift(up);for(const one of line)one.computeWorldMatrix(true);return find(name).absolutePosition.clone();},FEET=['LeftFoot','RightFoot','LeftToeBase','RightToeBase'],stood=FEET.map(at);
 const hammer=s.scene.getTransformNodeByName('v04-told-hammer'),bar=s.scene.getMeshByName('v04-told-iron').position,low=()=>{hammer.computeWorldMatrix(true);let y=9,x=0,z=0;for(const a of [-.83,-.77])for(const b of [-.043,.043]){const p=Vector3.TransformCoordinates(new Vector3(a,.135,b),hammer.getWorldMatrix());y=Math.min(y,p.y);x+=p.x/4;z+=p.z/4;}return {over:y-bar.y-.022,beside:Math.hypot(x-bar.x,z-bar.z)};};
 let slid=0,toes=0,deepest=9,rests=0,beside=0,was=play.beat;
 for(const steps of [[1/60],[1/144],[1/60,1/60,1/22,1/144,1/30,1/60,1/45]]){let time=0;for(let i=0;time<ROUND*2;i++){
  const dt=steps[i%steps.length];await frame(dt);time+=dt;assert.ok(play.beat>was,'it never begins anew');was=play.beat;const now=FEET.map(at);now.forEach((p,k)=>{const by=Math.hypot(p.x-stood[k].x,p.z-stood[k].z);if(k<2)slid=Math.max(slid,by);else toes=Math.max(toes,by);});
  const face=low();deepest=Math.min(deepest,face.over);const into=play.beat%ROUND;if(into>BEAT.down+BEAT.spring+.02&&into<BEAT.down+BEAT.spring+BEAT.rest-.02){rests++;beside=Math.max(beside,face.beside);assert.ok(Math.abs(face.over)<.012,'on the bar '+face.over);}
  if(i===40)s.line(said);
 }}
 t.diagnostic(`${heard.length} blows; deepest ${(-deepest*1000).toFixed(0)} mm into the bar, ${(beside*1000).toFixed(0)} mm beside its mark; ankles ${(slid*1000).toFixed(1)} mm, toes ${(toes*1000).toFixed(1)} mm`);
 assert.ok(rests>12&&beside<.03);assert.ok(deepest>-.012,'never through it');assert.ok(slid<.006,'feet '+slid);assert.ok(toes<.012);
 assert.ok(heard.length>=5&&heard.length<=7);for(const [name,options] of heard){assert.match(name,/^v03_forge_hit_/);assert.ok(options.volume<=.2,'under the words');assert.ok(Math.hypot(options.position.x-bar.x,options.position.z-bar.z)<.01);}assert.ok(Math.max(...LOUD)<=.2);
 for(let t0=0;t0<ROUND*3;t0+=.001)assert.ok(Math.abs(blowAt(t0+.001)-blowAt(t0))<.003,'no jump in the cut');
 // The picture comes down: his body is his own again.
 const blows=heard.length;d.end();await run(ROUND*2);assert.equal(heard.length,blows);assert.equal(smith.visual.layered,false);assert.equal(smith.visual.driven,false);assert.ok(!s.scene.meshes.some(mesh=>/^v04-told-(iron|forge)/.test(mesh.name)));assert.equal(s.scene.getTransformNodeByName('v04-told-hammer'),null);
});
