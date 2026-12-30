// Where the edge looks in the recorded cuts that begin or end in a guard which stands on its true edge (Alber; 2026-12-30, author: "검 면을 아래로 두는게 아니라 검 날을 아래로 …
// 검술 사용하는 모든 캐릭터 공통으로"). The joints of data/party-strokes.json stay as they are; for every frame of such a cut this works out how far the blade is turned about the hilt from
// the knuckles of the right fist, so that its edge looks where the swordsman's own one looks then (longsword-biomechanics.js), and writes it into the file as `edge`.
//   node scripts/stroke-edges.mjs        (after pack-party-strokes.mjs, or when that guard changes)
import {readFileSync,writeFileSync} from 'node:fs';
import {ArcRotateCamera,NullEngine,Quaternion,Scene,Vector3} from '@babylonjs/core';
import {createLeverController} from '../src/longsword-review/lever-controller.js';
import {createLongswordBiomechanics} from '../src/longsword-review/longsword-biomechanics.js';
import {GUARDS} from '../src/longsword-review/meisterhau-data.js';
import {readPose} from '../src/v03/party/party-rig.js';
import {readStrokes} from '../src/v03/party/party-strokes.js';
import {numbersRig} from '../src/v03/militia/militia-body.js';
import {createWarriorRig} from '../tests/helpers/warrior-rig.js';

const CUTS={scheitelhau:['vom_tag','alber'],unterhau:['alber','vom_tag']},DT=1/60,HOLD=.2,FILE=new URL('../src/v03/data/party-strokes.json',import.meta.url);
const data=JSON.parse(readFileSync(FILE,'utf8')),strokes=readStrokes(data),fighter=numbersRig(JSON.parse(readFileSync(new URL('../src/v03/data/militia-rig.json',import.meta.url),'utf8')));
const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
const rig=await createWarriorRig(scene,'warrior'),bio=createLongswordBiomechanics({scene,actor:rig.root,nodes:rig.nodes,applyInitialScale:false}),target=new Vector3(0,1.2,2.4);bio.setSwordScale(1.15);
const square=(e,b)=>e.subtract(b.scale(Vector3.Dot(e,b))).normalize();
for(const [id,[from,to]] of Object.entries(CUTS)){
 if(!GUARDS[from].placed&&!GUARDS[to].placed)continue;const lever=createLeverController({}),rows=[];
 const step=()=>{lever.step(DT,{});bio.restore();rig.animator.update(DT);rig.root.computeWorldMatrix(true);bio.apply({leverState:lever.state,floorY:0,targetWorldPos:target,walk:null,bindPull:null});const m=bio.metrics;rows.push({live:lever.state.activeCut,edge:m.bladeEdgeWorld.clone(),way:m.tipWorld.subtract(m.guardWorld).normalize()});};
 lever.triggerGuard(from,{keepHolding:true});for(let i=0;i<70;i++)step();lever.clearStrikeCooldown();step();rows.length=0;lever.triggerGuard(to,{keepHolding:true});for(let i=0;i<60;i++)step();
 // The moment of the cut a frame of the file shows (as pack-party-strokes.mjs laid them out: the guard held for a moment, the blow where it was).
 const live=rows.flatMap((r,i)=>r.live?[i*DT]:[]),lands=live[0]*.3+live.at(-1)*.7,hits=data.clips[id].hit-HOLD,wait=Math.max(0,(hits-lands)/2),clip=strokes.clips[id],edge=[];
 for(let i=0;i<data.clips[id].frames;i++){
  const t=i/data.fps-HOLD,at=Math.min(rows.length-1,Math.max(0,t<0?0:t<hits?Math.max(0,t-wait)*lands/(hits-wait):lands+t-hits)/DT),r=rows[Math.round(at)];
  clip.write(fighter,i/data.fps);readPose(fighter);const q=fighter.joint('RightHand').q,hilt=fighter.blade.clone().applyRotationQuaternionInPlace(q).normalize(),fist=square(Vector3.Up().applyRotationQuaternionInPlace(q),hilt),turn=new Quaternion();
  Quaternion.FromUnitVectorsToRef(r.way,hilt,turn);const e=square(r.edge.clone().applyRotationQuaternionInPlace(turn),hilt);let by=Math.atan2(Vector3.Dot(Vector3.Cross(fist,e),hilt),Vector3.Dot(fist,e))*180/Math.PI;
  if(edge.length)by+=360*Math.round((edge.at(-1)-by)/360);edge.push(+by.toFixed(1));
 }
 data.clips[id].edge=edge;console.log(id,'lands',lands.toFixed(3),'degrees from the knuckles',edge.map(x=>x.toFixed(0)).join(' '));
}
writeFileSync(FILE,JSON.stringify(data));process.exit(0);
