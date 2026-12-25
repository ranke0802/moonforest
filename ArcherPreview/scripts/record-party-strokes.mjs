// The companion's cuts anew, without a browser (2026-12-25): the warrior's own swordsmanship on her skeleton, carried over to Joachim's as in play, joint by
// joint into a recording that pack-party-strokes.mjs packs. The blade keeps one place in the right fist all through (15 degrees aslant, as her own seat has it: party-sword.js puts it there): whoever
// plays these holds it by that hand alone.
//   node scripts/record-party-strokes.mjs recording.json && node scripts/pack-party-strokes.mjs recording.json && node scripts/pack-militia-rig.mjs
import {writeFileSync} from 'node:fs';
import {ArcRotateCamera,DynamicTexture,NullEngine,Quaternion,Scene,Vector3} from '@babylonjs/core';
import {createLeverController} from '../src/longsword-review/lever-controller.js';
import {HILTS} from '../src/longsword-review/sword-arms.js';
import {createLongswordBiomechanics} from '../src/longsword-review/longsword-biomechanics.js';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {createWarriorRig} from '../tests/helpers/warrior-rig.js';
import {bareCast} from '../tests/helpers/cast-rig.js';
import {bestWay,survey} from './sword-arm-search.mjs';

const CUTS={'oberhau-right':['ochs_right','pflug_left'],'oberhau-left':['ochs_left','pflug_right'],scheitelhau:['vom_tag','alber'],zwerchhau:['pflug_left','pflug_right'],unterhau:['alber','vom_tag'],thrust:['pflug_right',null],guard:['pflug_right']},DT=1/60,SEAT=15.2*Math.PI/180;
DynamicTexture.prototype.getContext=()=>null;
const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
const rig=await createWarriorRig(scene,'warrior'),bio=createLongswordBiomechanics({scene,actor:rig.root,nodes:rig.nodes,applyInitialScale:false});bio.setSwordScale(1.15);
const world={scene,camera:scene.activeCamera,mapId:'village',terrain:{heightAt:()=>0},shadows:null,lighting:null},body=createPartyBody({world,id:'joachim',height:1.8,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();body.show(true);body.follow(rig.container,{cut:true});
const arms=Object.assign(bio.arms,{survey:true}),hint=new Float64Array(18);
const joints=body.rig.joints.filter(j=>/^(Hips|Spine\d?|Neck|Head|(Left|Right)(Shoulder|Arm|ForeArm|Hand|UpLeg|Leg|Foot|ToeBase|Hand(Thumb|Index|Middle|Ring|Pinky)[123]))$/.test(j.name)),names=joints.map(j=>j.name),hips=body.rig.joint('Hips').node,out={},target=new Vector3(0,1.2,2.4);
// One bout from its guard on, the same each time: on(k): k 0.. from the moment that is kept, below 0 before it.
async function play(id,on){
 const [from,to]=CUTS[id],lever=createLeverController({});let k=-70;bio.restore();rig.animator.transition('idle',{clipTime:0,loop:true});for(const arm of [arms.right,arms.left])arm.solver.forget();
 const step=()=>{lever.step(DT,{});bio.restore();rig.animator.update(DT);rig.root.computeWorldMatrix(true);bio.apply({leverState:lever.state,floorY:0,targetWorldPos:target,walk:null,bindPull:null});body.pose(DT,{carrier:rig.root});on(k++,lever.state);};
 lever.triggerGuard(from,{keepHolding:true});for(let i=0;i<70;i++)step();
 if(id==='guard'){for(let i=0;i<134;i++)step();return;}
 lever.clearStrikeCooldown();step();if(to)lever.triggerGuard(to,{keepHolding:true});else lever.triggerThrust({});for(let i=0;i<60;i++)step();
}
const held=[];HILTS.get(rig.nodes.find(node=>/mixamorig:RightHand$/.test(node.name))).fixed=true;
for(const id of Object.keys(CUTS)){
 // First every stance of every frame, then the best way through them, then that way itself, smoothed.
 const seen=[[],[]],rows=[];arms.train=(solver,i)=>solver.solve(arms.hint,i,0);
 await play(id,k=>{if(k>=-6)for(const i of [0,1])seen[i].push(survey((i?arms.left:arms.right).solver,i?{}:{slants:[SEAT]}));});
 const hand=body.rig.joint('RightHand').node,sword=rig.nodes.find(node=>/Golden_Oathblade$/.test(node.name)),turn=new Quaternion(),along=new Vector3(),at=new Vector3();
 const ways=seen.map(row=>bestWay(row));let now=0;arms.train=(solver,i)=>{const w=ways[i][Math.max(0,now)];for(let j=0;j<6;j++)hint[i*6+j]=w.v[j];for(let j=0;j<3;j++)hint[12+i*3+j]=w.p[j];solver.refine(hint,i,5,i===0?SEAT:null);};
 now=0;await play(id,(k,state)=>{if(k>=-6)now=Math.min(k+7,ways[0].length-1);if(k>=0){hand.computeWorldMatrix(true);sword.computeWorldMatrix(true);turn.copyFrom(hand.absoluteRotationQuaternion).conjugateInPlace();Vector3.TransformNormalToRef(Vector3.DownReadOnly,sword.getWorldMatrix(),along);along.normalize();along.rotateByQuaternionToRef(turn,along);Vector3.TransformCoordinatesFromFloatsToRef(0,.67,0,sword.getWorldMatrix(),at);at.subtractInPlace(hand.getAbsolutePosition()).rotateByQuaternionToRef(turn,at);at.scaleInPlace(1/body.root.scaling.x);held.push([along.asArray(),at.asArray()]);}
  if(k>=0)rows.push({t:k*DT,b:!!state.activeCut,q:joints.map(j=>j.node.rotationQuaternion.asArray()),h:hips.position.asArray()});});
 out[id]={t0:0,rows};console.log(id,'cost a frame',ways.map(way=>(way.reduce((s,w)=>s+w.c,0)/way.length).toFixed(1)).join(' '));
}
const middle=k=>[0,1,2].map(j=>held.reduce((s,h)=>s+h[k][j],0)/held.length),hilt={along:middle(0),at:middle(1)},size=Math.hypot(...hilt.along);hilt.along=hilt.along.map(x=>x/size);console.log('hilt in his right hand',hilt.along.map(x=>+x.toFixed(4)),hilt.at.map(x=>+x.toFixed(4)),'spread',Math.max(...held.map(h=>Math.acos(Math.min(1,h[0].reduce((s,x,j)=>s+x*hilt.along[j],0)))*180/Math.PI)).toFixed(1));
writeFileSync(process.argv[2],JSON.stringify({names,out,hilt}));console.log(names.length,'joints',Object.entries(out).map(([k,v])=>k+' '+v.rows.length+' live '+v.rows.filter(r=>r.b).length).join(', '));process.exit(0);
