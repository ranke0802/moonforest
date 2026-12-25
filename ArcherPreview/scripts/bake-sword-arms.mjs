// Works out how two arms hold the sword all through longsword-biomechanics.js' guards and cuts and writes src/longsword-review/sword-arm-routes.js.
//   node scripts/bake-sword-arms.mjs [every nth frame, 2] [file]     (about ten minutes on a slow machine; run it again when a guard, a cut, a cost in
//   sword-arms.js or her skeleton changes; tests/v04-sword-joints.test.js says whether it is due)
// 1. every guard, held: the best two arms there are. 2. every stance of every frame of a bout and the best way through them (sword-arm-search.mjs), near
// those arms where a guard is held. 3. that way smoothed frame by frame. 4. fourteen moments of every move, 22 letters a moment (sword-arms.js told()).
import {writeFileSync} from 'node:fs';
import {ArcRotateCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import {createLongswordBiomechanics} from '../src/longsword-review/longsword-biomechanics.js';
import {runCleanCuts,runMoreSwordStates,runSwordStates} from '../tests/helpers/sword-pose-run.js';
import {createWarriorRig} from '../tests/helpers/warrior-rig.js';
import {bestWay,drawn,survey} from './sword-arm-search.mjs';

const EVERY=+(process.argv[2]??2),FILE=process.argv[3]??new URL('../src/longsword-review/sword-arm-routes.js',import.meta.url),LETTERS='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',PHASES=[0,.06,.12,.17,.22,.27,.32,.37,.44,.51,.58,.67,.8,1],SIDES=['right','left'];
const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
const rig=await createWarriorRig(scene,'warrior'),bio=createLongswordBiomechanics({scene,actor:rig.root,nodes:rig.nodes,applyInitialScale:false,arms:'human'});bio.setSwordScale(1.15);const arms=Object.assign(bio.arms,{survey:true}),hint=new Float64Array(18);
const pose=(context,dt=1/60)=>{bio.restore();if(dt)rig.animator.update(dt);rig.root.computeWorldMatrix(true);bio.apply(context);};
// Every cut from a guard that is held, looked at frame by frame; then all else there is in a bout.
function cuts(each){rig.animator.transition('idle',{clipTime:0,loop:true});bio.restore();for(const k of SIDES)arms[k].solver.forget();runCleanCuts(each);}
function bout(each,first=false){rig.animator.transition('idle',{clipTime:0,loop:true});bio.restore();for(const k of SIDES)arms[k].solver.forget();let n=0;runSwordStates((f,c,l)=>each(n++,c,l),{pairs:first});runMoreSwordStates((f,c,l)=>each(n++,c,l),{clip:name=>rig.animator.transition(name,{loop:true,blendDuration:.12})});}
const numbers=()=>[...arms.right.solver.kept.slice(0,6),...arms.left.solver.kept.slice(0,6),...arms.right.solver.x.slice(2),...arms.left.solver.x.slice(2)],plain=(solver,i)=>solver.solve(arms.hint,i,0);
const set=(i,v,p)=>{for(let j=0;j<6;j++)hint[i*6+j]=v[j];for(let j=0;j<3;j++)hint[12+i*3+j]=p[j];};

// 1
const homes={};arms.train=plain;
bout((n,context,label)=>{
 const guard=context.leverState.currentGuard;pose(context);if(homes[guard]||label!=='ready '+guard||context.leverState.mode!=='lever_hold'||context.leverState.holdClock<.2)return;
 arms.train=(solver,i)=>{const row=survey(solver,{slants:[0,.4,.8]});let s=0;for(let k=1;k<row.cost.length;k++)if(row.cost[k]<row.cost[s])s=k;set(i,row.vec.subarray(s*6,s*6+6),row.par.subarray(s*3,s*3+3));solver.refine(hint,i,8);};
 for(let k=0;k<3;k++)pose(context,0);homes[guard]=numbers();console.log(guard.padEnd(13),SIDES.map(k=>`${k} ${arms[k].solver.cost.toFixed(1)} wrist ${arms[k].solver.flex.toFixed(0)}/${arms[k].solver.aside.toFixed(0)} turn ${arms[k].solver.turn.toFixed(0)}`).join('  '));arms.train=plain;for(const k of SIDES)arms[k].solver.forget();
});
// 2, 3
const frames=[],between=(way,t)=>{const a=way[Math.min(Math.floor(t),way.length-1)],b=way[Math.min(Math.floor(t)+1,way.length-1)],u=t%1,v=a.v.map((x,j)=>x+(b.v[j]-x)*u);for(const o of [0,3]){const l=Math.hypot(v[o],v[o+1],v[o+2])||1;for(let j=0;j<3;j++)v[o+j]/=l;}return [v,a.p.map((x,j)=>x+(b.p[j]-x)*u)];};
let from0=0;
for(const [run,every] of [[cuts,1],[bout,EVERY]]){
 const rows=[[],[]];arms.train=null;
 run((n,context,label)=>{
  pose(context);if(n%every)return;const {mode,phase,currentGuard}=context.leverState,home=homes[currentGuard];
  SIDES.forEach((k,i)=>{const row=survey(arms[k].solver,{free:i===1&&arms.leftHold<1});if(home&&(mode==='lever_hold'||mode==='lever_move'&&phase>.93)&&!/one hand|bind/.test(label))drawn(row,home.slice(i*6,i*6+6),/run|halt/.test(label)?12:45);rows[i].push(row);});
 });
 const ways=rows.map(row=>bestWay(row,every));rows.length=0;console.log('cost a frame',ways.map(way=>(way.reduce((s,w)=>s+w.c,0)/way.length).toFixed(2)).join(' '));let now=0;
 arms.train=(solver,i)=>{set(i,...between(ways[i],now/every));solver.refine(hint,i,5);};
 run((n,context,label)=>{now=n;pose(context);const s=context.leverState,t=s.transition;frames.push({n:from0+n,label,clean:run===cuts,p:s.phase,mode:s.mode,guard:s.currentGuard,from:s.fromGuard,to:s.toGuard,arc:t?.arcStyle??'',answers:!!(t?.answers&&t.kind),blow:t?.blowDown?'down':(t?.blowBack?'back':'')+(t?.blowSide<0?'left':'right'),run:!!context.walk.useClipRun,both:arms.leftHold>=1,v:numbers(),c:Math.min(80,arms.right.solver.cost)+Math.min(80,arms.left.solver.cost)});});
 from0+=1e5;
}
// 4
const angle=x=>{const n=Math.round((x%1+1)%1*4096)%4096;return LETTERS[n>>6]+LETTERS[n&63];},digit=x=>LETTERS[Math.max(0,Math.min(63,Math.round(x)))];
const write=v=>{let s='';for(let i=0;i<4;i++){const x=v[i*3],y=v[i*3+1],z=v[i*3+2],l=Math.hypot(x,y,z);s+=angle(Math.atan2(y,x)/(2*Math.PI))+angle(Math.min(.9998,Math.asin(Math.max(-1,Math.min(1,z/l)))/Math.PI+.5));}for(let i=0;i<6;i++)s+=digit(i%3?(v[12+i]+.27)*100:v[12+i]*180/Math.PI);return s;};
const unit=v=>{for(let k=0;k<12;k+=3){const l=Math.hypot(v[k],v[k+1],v[k+2])||1;v[k]/=l;v[k+1]/=l;v[k+2]/=l;}return v;},apart=(a,b,k)=>Math.acos(Math.max(-1,Math.min(1,a[k]*b[k]+a[k+1]*b[k+1]+a[k+2]*b[k+2])))*180/Math.PI,WAYS=[0,3,6,9];
const groups={},moves={};
for(const f of frames){
 if(/one hand|bind|halt/.test(f.label)||!f.both&&f.arc!=='wrestle_throw')continue;
 if(f.mode==='lever_hold'&&f.run){const list=groups['run '+f.guard]??=[];let g=list.find(x=>WAYS.every(k=>apart(x.v,f.v,k)<32));if(!g)list.push(g={v:f.v,all:[],c:0});g.all.push(f.v);g.c+=f.c;}
 else if(f.mode==='lever_move'||f.mode==='lever_deflect'){const key=f.arc==='thrust'?f.from+'*thrust':f.arc==='wide_deflect'?f.from+'*wide_deflect '+f.blow:/throw|execute/.test(f.arc)?'*'+f.arc:f.from+'>'+f.to+(f.arc==='spin_cleave'?'*spin':f.answers?'*answer':''),list=moves[key]??=[];let m=list.at(-1);if(!m||m.last!==f.n-1||m.p>f.p+.02)list.push(m={rows:[],c:0,clean:f.clean});m.rows.push([f.p,f.v]);m.c+=f.c*(f.run?1.5:1);m.last=f.n;m.p=f.p;}
}
const HOMES=Object.fromEntries(Object.entries(homes).map(([k,v])=>[k,write(v)])),ROUTES={};
for(const [key,list] of Object.entries(groups)){const all=list.reduce((s,g)=>s+g.all.length,0),best=list.sort((a,b)=>(b.all.length>all*.2)-(a.all.length>all*.2)||a.c/a.all.length-b.c/b.all.length)[0].all;HOMES[key]=write(unit(best[0].map((_,k)=>best.reduce((s,v)=>s+v[k],0)/best.length)));}
for(const [key,list] of Object.entries(moves)){
 const [from,to]=key.replace(/\*(spin|answer)/,'').split('>'),start=homes[from.split('*')[0]],end=homes[to],fit=m=>m.c/m.rows.length+(end?WAYS.reduce((s,k)=>s+apart(m.rows.at(-1)[1],end,k)*.12,0):0)+(start?WAYS.reduce((s,k)=>s+apart(m.rows[0][1],start,k)*.06,0):0);
 const m=list.filter(m=>m.rows.at(-1)[0]>(/\*(wide|thrust|wrest|exec)/.test(key)?.5:.6)).sort((a,b)=>(b.clean-a.clean)||fit(a)-fit(b))[0];if(!m){console.log('too short',key);continue;}
 ROUTES[key]=PHASES.map(p=>{let k=0;while(k<m.rows.length-2&&m.rows[k+1][0]<p)k++;const a=m.rows[k],b=m.rows[Math.min(k+1,m.rows.length-1)],u=b[0]>a[0]?Math.max(0,Math.min(1,(p-a[0])/(b[0]-a[0]))):0,v=unit(a[1].map((x,j)=>x+(b[1][j]-x)*u)),held=p===1?end:p===0?start:null;return write(held&&WAYS.every(k=>apart(v,held,k)<45)?held:v);}).join('');
}
const table=rows=>'{\n '+Object.entries(rows).map(([k,v])=>`'${k}':'${v}'`).join(',\n ')+'}';
writeFileSync(FILE,`// Where two arms go while the sword goes from guard to guard, worked out beforehand (scripts/bake-sword-arms.mjs, 2026-12-25): a search over every elbow, every
// side of the grip and the collar bones that keeps each joint in what a body can do and never lets one jump. sword-arms.js reads it; nothing is searched for in
// play. In the chest's own frame; a moment is 22 letters (sword-arms.js told()): right elbow, right hand, left elbow, left hand, two angles each of two
// letters; then for the right and the left the hilt's slant in the hand (degrees) and the collar bone ahead and up.
export const ROUTE_PHASES=Object.freeze([${PHASES.join(',')}]);
export const HOMES=Object.freeze(${table(HOMES)});
export const ROUTES=Object.freeze(${table(ROUTES)});
`);console.log(Object.keys(HOMES).length,'guards',Object.keys(ROUTES).length,'moves');process.exit(0);
