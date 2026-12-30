// Works out how two arms hold the sword all through the four cuts of the normal attack (longsword-review/tap-cuts.js, and the four at something low) and puts them into
// src/longsword-review/sword-arm-routes.js ('from>to*tap', '…*tap low', the first one from the hip and out of the other guards '…*tap first'); all else in that file stays. Run it again when a cut, a guard's arms or a cost in sword-arms.js changes;
// tests/v04-tap-cuts.test.js says whether it is due.
//   node scripts/bake-tap-arms.mjs [file] [cut…]     (half a minute; file: where to write, cut: oberhau, low_unterhau, …)
// As scripts/bake-sword-arms.mjs: every stance of both arms in every frame and the best way through them (sword-arm-search.mjs), near the arms of the two guards at its ends, then downhill frame by frame.
import {writeFileSync} from 'node:fs';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {createLongswordBiomechanics} from '../src/longsword-review/longsword-biomechanics.js';
import {LOW_TAP_CUTS,TAP_BEATS,TAP_CUTS,tapPhase} from '../src/longsword-review/tap-cuts.js';
import {GUARDS} from '../src/longsword-review/meisterhau-data.js';
import * as KEPT from '../src/longsword-review/sword-arm-routes.js';
import {createWarriorRig} from '../tests/helpers/warrior-rig.js';
import {meterOf} from '../tests/helpers/warrior-meter.js';
import {bestWay,drawn,readMoment,survey,writeMoment} from './sword-arm-search.mjs';
const FILE=process.argv[2]??new URL('../src/longsword-review/sword-arm-routes.js',import.meta.url),ONLY=process.argv.slice(3),SIDES=['right','left'],STIFF=3,NEAR=45,EACH=!!process.env.EACH;
const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
const rig=await createWarriorRig(scene,'warrior'),bio=createLongswordBiomechanics({scene,actor:rig.root,nodes:rig.nodes,applyInitialScale:false,arms:'human'});bio.setSwordScale(1.15);
const arms=Object.assign(bio.arms,{survey:true}),hint=new Float64Array(18),meter=meterOf(rig),homes=Object.fromEntries(Object.entries(KEPT.HOMES).map(([id,text])=>[id,readMoment(text)]));for(const k of SIDES)arms[k].solver.strictly(true);
const walk={blend:0,phase:0,mode:'walk_fb',stride:.34,localFwd:1,localRight:0,useClipRun:false,sprintBlend:0},target=new Vector3(0,1.2,2.4);let seq=1;
const pose=context=>{bio.restore();rig.animator.update(1/60);rig.root.computeWorldMatrix(true);bio.apply(context);};
const at=(from,to,transition,phase,still)=>({leverState:{active:true,weight:1,mode:transition?'lever_move':'lever_hold',fromGuard:from,toGuard:to,currentGuard:to,phase,stepProgress:phase,holdClock:.3,leverNx:0,leverNy:0,pivotSeq:seq,activeCut:!!transition&&phase>=transition.activeWindow[0]&&phase<=transition.activeWindow[1],transition,feet:null},floorY:0,targetWorldPos:target,walk,bindPull:null,oneHanded:false,deterministic:!!still});
// The guard, the cut at sixty pictures a second as it goes when she has just come into that guard, the next guard. (first: she was in no guard before, so every frame for itself)
function run(cut,move,each,out=null){
 rig.animator.transition('idle',{clipTime:0,loop:true});bio.restore();for(const k of SIDES)arms[k].solver.forget();let n=0;const beat=TAP_BEATS[cut.tap];
 const from=out??cut.from;seq++;if(!move.first||out)for(let i=0;i<4;i++)each(n++,at(from,from,null,1,i===0),'from');seq++;
 for(let t=0;;t+=1/60){const p=tapPhase(cut.tap,t/beat.seconds,out?'over':move.first?'up':'');if(p>0)each(n++,at(from,cut.to,move,p,move.first&&!out),'cut');if(p>=1)break;}
 seq++;for(let i=0;i<4;i++)each(n++,at(cut.to,cut.to,null,1),'to');
}
const set=(i,v,p)=>{for(let j=0;j<6;j++)hint[i*6+j]=v[j];for(let j=0;j<3;j++)hint[12+i*3+j]=p[j];},numbers=()=>[...arms.right.solver.kept.slice(0,6),...arms.left.solver.kept.slice(0,6),...arms.right.solver.x.slice(2),...arms.left.solver.x.slice(2)];
const unit=v=>{for(let k=0;k<12;k+=3){const l=Math.hypot(v[k],v[k+1],v[k+2])||1;v[k]/=l;v[k+1]/=l;v[k+2]/=l;}return v;},apart=(a,b,k)=>Math.acos(Math.max(-1,Math.min(1,a[k]*b[k]+a[k+1]*b[k+1]+a[k+2]*b[k+2])))*180/Math.PI,FOUR=[0,3,6,9];
const D=180/Math.PI,back=(R,v)=>R.map(c=>c[0]*v[0]+c[1]*v[1]+c[2]*v[2]),between=(A,B)=>Math.acos(Math.max(-1,Math.min(1,(back(A,B[0])[0]+back(A,B[1])[1]+back(A,B[2])[2]-1)/2)))*D;
const made={};
// (OTHERS: the guards no cut of the chain begins in)
const OTHERS=Object.keys(GUARDS).filter(id=>KEPT.HOMES[id]&&!TAP_CUTS.some(c=>c.from===id));
for(const [cut,move,out] of [...TAP_CUTS,...LOW_TAP_CUTS].flatMap(c=>[[c,c.move,null],...(c.first?[[c,c.first,null],...OTHERS.map(id=>[c,c.first,id])]:[])])){
 const from=out??cut.from,plain=move.first&&!out,name=(cut.low?'low_':'')+(move.first?'first_':'')+(out?out+'_':'')+cut.id;if(ONLY.length&&!ONLY.includes(name))continue;const began=Date.now(),rows=[[],[]];
 arms.train=null;run(cut,move,(n,context,where)=>{pose(context);const p=context.leverState.phase,home=where==='from'?homes[from]:where==='to'||p>.95?homes[cut.to]:p<.05&&!plain?homes[from]:null;
  SIDES.forEach((k,i)=>{const row=survey(arms[k].solver,{clear:arms.clear});row.stiff=STIFF;if(home)drawn(row,home.slice(i*6,i*6+6),where==='cut'?NEAR/3:NEAR);rows[i].push(row);});},out);
 const ways=rows.map(r=>bestWay(r,1)),kept=[],seen=[];let now=0;arms.train=(solver,i)=>{const w=ways[i][now];set(i,w.v,w.p);solver.refine(hint,i,5);};for(const k of SIDES)arms[k].solver.forget();
 run(cut,move,(n,context,where)=>{now=n;pose(context);meter.settle();if(where==='cut')kept.push([context.leverState.phase,numbers()]);seen.push({p:context.leverState.phase,where,a:meter.measure(),turns:meter.turns()});},out);
 made[from+'>'+cut.to+'*tap'+(move.first?' first':'')+(cut.low?' low':'')]=KEPT.ROUTE_PHASES.map(p=>{let k=0;while(k<kept.length-2&&kept[k+1][0]<p)k++;const a=kept[k],b=kept[Math.min(k+1,kept.length-1)],u=b[0]>a[0]?Math.max(0,Math.min(1,(p-a[0])/(b[0]-a[0]))):0,v=unit(a[1].map((x,j)=>x+(b[1][j]-x)*u)),home=p===1?homes[cut.to]:p===0&&!plain?homes[from]:null;return writeMoment(home&&FOUR.every(j=>apart(v,home,j)<45)?home:v);}).join('');
 const worst=k=>seen.reduce((m,s)=>Math.abs(s.a[k])>Math.abs(m)?s.a[k]:m,0);let leap=0;for(let i=1;i<seen.length;i++)for(const k in seen[i].turns)if(/shoulder|elbow|wrist/.test(k))leap=Math.max(leap,between(seen[i-1].turns[k],seen[i].turns[k]));
 console.log(name.padEnd(30),['R','L'].map(s=>s+' '+['wristFlex','wristSide','foreTwist','elbow'].map(k=>String(Math.round(worst(s+'.'+k))).padStart(5)).join('')).join(' | '),'| most a joint turns in a sixtieth',Math.round(leap),((Date.now()-began)/1000).toFixed(0)+' s');
 if(EACH)for(const s of seen)console.log('  ',s.where.padEnd(4),s.p.toFixed(2),['R','L'].map(q=>['wristFlex','wristSide','foreTwist','elbow'].map(k=>String(Math.round(s.a[q+'.'+k])).padStart(5)).join('')).join(' |'));
}
const table=rows=>'{\n '+Object.entries(rows).map(([k,v])=>`'${k}':'${v}'`).join(',\n ')+'}',text=(await import('node:fs')).readFileSync(new URL('../src/longsword-review/sword-arm-routes.js',import.meta.url),'utf8'),from=text.indexOf('export const ROUTES=');
writeFileSync(FILE,text.slice(0,from)+`export const ROUTES=Object.freeze(${table({...KEPT.ROUTES,...made})});\n`);console.log(Object.keys(made).length,'cuts');process.exit(0);
