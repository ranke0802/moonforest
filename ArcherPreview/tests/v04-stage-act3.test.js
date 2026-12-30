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
(0,eval)(readFileSync(new URL('../scripts/check-penetration.js',import.meta.url),'utf8'));

test('no line of act 3 names a painting, none is said on a black screen',()=>{
 for(const [id,lines] of Object.entries(ACT3))for(const [i,line] of lines.entries())if(Array.isArray(line))assert.ok(typeof line[1]==='number',id+'#'+i+' '+line[1]);else assert.ok(!line.black,id+'#'+i+' black');
});
const cuesOf=id=>{const out=[];let cue=null;for(const row of ACT3[id])if(Array.isArray(row)){out.push(cue);cue=null;}else cue={...cue,...row};return out;};
async function put(t,at=[0,0,46]){
 const warn=console.warn;console.warn=(...a)=>{if(!/fetch failed|not implemented/.test(String(a[1]??a[0])))warn(...a);};t.after(()=>{console.warn=warn;});
 const {scene}=bareStage(t),{document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),world={scene,camera:scene.activeCamera,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null},bodies=new Map();let act=null;
 for(const [name,id,height] of [['elena','apprentice-elena',1.6],['joachim','joachim',1.8]]){const body=createPartyBody({world,id,height,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();bodies.set(name,body);}
 const restore=useFrameClock(),actor={position:new Vector3(...at),rotation:{y:0}},director=createStageDirector({doc:document,api:{world,input:{setSuspended(){}},getPlayer:()=>actor,forwardYaw:()=>0},party:{on:true,active:'elena',body:name=>bodies.get(name)??null,stage:value=>{act=value;}}});
 t.after(()=>{restore();director.dispose();for(const body of bodies.values())body.dispose();});
 const frame=async(dt=1/30)=>{passTime(dt*1000);director.update(dt);act?.draw(dt,bodies);for(const body of bodies.values())body.live(dt);await new Promise(resolve=>setImmediate(resolve));};
 const joint=(name,id)=>{const {node}=bodies.get(name).rig.joint(id);node.computeWorldMatrix(true);return node.getAbsolutePosition().clone();};
 return {director,bodies,frame,joint,async run(seconds,dt=1/30){for(let i=Math.round(seconds/dt);i>0;i--)await frame(dt);},async open(cue){let up=false;void director.open(cue).then(()=>{up=true;});for(let i=0;i<900&&!up;i++)await frame();for(let i=0;i<30&&director.covered;i++)await frame();},line(cue){if(cue)director.line({cue});}};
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
