// Elena's skirt is cloth (user 2026-12-30: "엘레나 달리기할 때 치마가 너무 딱딱해보여. 골격 움직임은 유지하면서 치마 자체는 부드러운 천 느낌 살려줘"; src/v03/skirt-cloth.js). What made it look like a board is
// measured here on bare joints: how much neighbouring strips do the same, how much of the hem's movement is one bell that opens and tips, what it does in a turn and after a stop. A skirt that follows as it
// did until then (cloth: null) has to fail each of them. And what must not change: no leg comes through, it never flies up, it does not tremble, and it is the same at 60, at 144 and at uneven pictures a second.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createSkirtLegs,SKIRT} from '../src/v03/skirt-legs.js';

const N=8,PACES={'60':[1/60],'144':[1/144],uneven:[1/60,1/30,1/45,1/90,1/24]};
// Hips, legs and strips as the model has them (scripts/cast-rig/skirtw.py). board: the skirt as it was before it had weight.
function lady({board=false}={}){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const nodes=[];
 const add=(name,parent,x,y,z)=>{const n=new TransformNode(name,scene);n.parent=parent;n.position.set(x,y,z);n.rotationQuaternion=new Quaternion();nodes.push(n);return n;};
 const root=add('elena',null,0,0,0),hips=add('mixamorig:Hips',root,.003,SKIRT.hips,.016),legs={};
 for(const [s,x] of [['Left',.071],['Right',-.077]])legs[s]={hip:add('mixamorig:'+s+'UpLeg',hips,x,-.083,-.016)};
 for(const s of ['Left','Right']){const o=s==='Left'?1:-1;legs[s].knee=add('mixamorig:'+s+'Leg',legs[s].hip,.021*o,-.369,-.007);legs[s].foot=add('mixamorig:'+s+'Foot',legs[s].knee,.013*o,-.388,-.023);add('mixamorig:'+s+'ToeBase',legs[s].foot,0,-.07,.13);}
 const [y0,y1,y2]=SKIRT.heights;for(let i=0;i<N;i++){const f=i*2*Math.PI/N,dx=Math.sin(f),dz=Math.cos(f),a=SKIRT.at[i],k=SKIRT.knee[i]-a,h=SKIRT.hem[i]-SKIRT.knee[i];
  const A=add('cloth_sk'+i+'A',hips,SKIRT.middle[0]+dx*a,y0-SKIRT.hips,SKIRT.middle[1]+dz*a),B=add('cloth_sk'+i+'B',A,dx*k,y1-y0,dz*k);add('hem'+i,B,dx*h,y2-y1,dz*h);}
 const by=new Map(nodes.map(n=>[n.name,n])),skirt=createSkirtLegs(nodes,root,{spec:board?{...SKIRT,cloth:null}:SKIRT}),at=name=>{const n=by.get(name);n.computeWorldMatrix(true);return n.getAbsolutePosition();};
 let yaw=0,phase=0,v=0,sway=0;
 return {engine,skirt,legs,root,by,at,
  // [out, round to her left, up] of the knee-height and of the hem of all strips, from the middle of her hips and the way she faces (metres)
  look(){const h=at('mixamorig:Hips').clone(),row=[];for(let i=0;i<N;i++){const f=i*2*Math.PI/N+yaw,s=Math.sin(f),c=Math.cos(f);for(const name of ['cloth_sk'+i+'B','hem'+i]){const p=at(name),x=p.x-h.x,z=p.z-h.z;row.push(x*s+z*c,x*c-z*s,p.y-h.y);}}return row;},
  // One picture later: how fast she goes, which way she turns. The legs go as in her own run: thighs 50 degrees ahead to 25 behind, knees bent as they come through, hips turning 13 degrees each way.
  step(dt,pace=0,to=0){
   v+=(pace-v)*(1-Math.exp(-dt*14));sway+=((pace>0?1:0)-sway)*(1-Math.exp(-dt*12));yaw+=Math.max(-14*dt,Math.min(14*dt,to-yaw));phase+=dt*2*Math.PI*1.45*(pace>3?1:.62);
   root.position.x+=Math.sin(yaw)*v*dt;root.position.z+=Math.cos(yaw)*v*dt;root.position.y=(pace>3?.035:.015)*sway*Math.cos(2*phase);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,yaw,root.rotationQuaternion);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,(pace>3?.22:.09)*sway*Math.sin(phase),hips.rotationQuaternion);
   const reach=(pace>3?1:.62)*sway;for(const [s,o] of [['Left',0],['Right',Math.PI]]){const a=phase+o;Quaternion.RotationAxisToRef(Vector3.RightReadOnly,-(.22+.65*Math.cos(a))*reach,legs[s].hip.rotationQuaternion);Quaternion.RotationAxisToRef(Vector3.RightReadOnly,(.25+.95*Math.max(0,-Math.sin(a)))*reach,legs[s].knee.rotationQuaternion);}
   skirt.update(dt);},
  dispose(){engine.dispose();}};
}
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length,range=a=>Math.max(...a)-Math.min(...a),corr=(a,b)=>{const p=mean(a),q=mean(b);let x=0,y=0,z=0;a.forEach((v,i)=>{x+=(v-p)*(b[i]-q);y+=(v-p)**2;z+=(b[i]-q)**2;});return x/Math.sqrt(y*z||1);};
// What she does for so many seconds, seen 120 times a second whatever the pace of the pictures was; each: asked after every picture.
function film(l,seconds,steps,pace,to,each=null){const rows=[];let t=0,n=0,last=l.look();while(t<seconds-1e-9){const dt=steps[n++%steps.length];l.step(dt,pace,to);t+=dt;each?.(t);const now=l.look();for(;rows.length/120<=t&&rows.length/120<seconds;){const w=Math.max(0,Math.min(1,1-(t-rows.length/120)/dt));rows.push(now.map((v,i)=>last[i]+(v-last[i])*w));}last=now;}return rows;}
// k: 0 out, 1 round her, 2 up at the height of the knee; 3, 4, 5 at the hem
const column=(rows,i,k)=>rows.map(r=>r[i*6+k]);

// In a run: how much of the hem's movement is neither a bell nor a tilted plate (0..1), and how alike neighbouring strips are.
function likeABoard(options,steps){
 const l=lady(options);film(l,1.4,steps,4.4,0);const rows=film(l,1.4,steps,4.4,0),out=Array.from({length:N},(_,i)=>column(rows,i,3)),mid=out.map(mean);l.dispose();let all=0,plate=0;
 for(let j=0;j<rows.length;j++){const d=out.map((o,i)=>o[j]-mid[i]),a=mean(d),c=d.reduce((s,v,i)=>s+v*Math.cos(i*Math.PI/4),0)/4,e=d.reduce((s,v,i)=>s+v*Math.sin(i*Math.PI/4),0)/4;d.forEach((v,i)=>{all+=v*v;plate+=(a+c*Math.cos(i*Math.PI/4)+e*Math.sin(i*Math.PI/4))**2;});}
 return {folds:1-plate/all,same:mean(out.map((o,i)=>corr(o,out[(i+1)%N])))};
}
test('in a run the cloth folds: it does not open, shut and tip as one bell. What moves as one board is told from it',t=>{
 for(const [name,steps] of Object.entries(PACES)){const b=likeABoard({},steps),say=`${name}: folds ${(b.folds*100).toFixed(0)} %, neighbours alike ${b.same.toFixed(2)}`;t.diagnostic(say);assert.ok(b.folds>.33&&b.same<.62,say);}
 const b=likeABoard({board:true},PACES['60']),say=`board: folds ${(b.folds*100).toFixed(0)} %, neighbours alike ${b.same.toFixed(2)}`;t.diagnostic(say);assert.ok(b.folds<.33||b.same>.62,say);
});

// She runs, turns by 90 degrees, runs on and stops: how far round her the hem stays behind the waist in the turn (metres), how far it swings past where it comes to rest (metres), and when it rests (seconds).
function turnAndStop(options,steps){
 const l=lady(options);film(l,2,steps,4.4,0);const rest=lady(options);film(rest,3,[1/60],0,0);const hang=rest.look();rest.dispose();
 const turn=film(l,.35,steps,4.4,1.57);film(l,1.2,steps,4.4,1.57);const stop=film(l,2.6,steps,0,1.57),end=stop.at(-1);l.dispose();
 const behind=Math.max(...Array.from({length:N},(_,i)=>Math.max(...column(turn,i,4).map(v=>-v)))),past=Math.max(...[3,4,5].map(i=>end[i*6+3]-Math.min(...column(stop,i,3))));
 let still=0;stop.forEach((r,j)=>{if(r.some((v,k)=>Math.abs(v-end[k])>.006))still=j/120;});return {behind,past,still,off:Math.max(...end.map((v,k)=>Math.abs(v-hang[k])))};
}
test('it comes after her in a turn, swings on once when she stops, and hangs again as it hung',t=>{
 for(const [name,steps] of Object.entries(PACES)){const b=turnAndStop({},steps),say=`${name}: ${(b.behind*100).toFixed(1)} cm behind in the turn, ${(b.past*100).toFixed(1)} cm past the mark, at rest after ${b.still.toFixed(2)} s, ${(b.off*1000).toFixed(1)} mm from where it hangs`;t.diagnostic(say);
  assert.ok(b.behind>.05&&b.behind<.30,say);assert.ok(b.past>.03&&b.past<.20,say);assert.ok(b.still<2.2,say);assert.ok(b.off<.012,say);}
 const b=turnAndStop({board:true},PACES['60']),say=`board: ${(b.behind*100).toFixed(1)} cm behind, ${(b.past*100).toFixed(1)} cm past`;t.diagnostic(say);assert.ok(b.past<.02,say);
});

test('what a leg needs stays the least: the cloth lies over it in every picture, and never flies up',t=>{
 for(const [name,steps] of Object.entries(PACES)){
  // asked: what a leg asks for, no faster than SOFT.rise (when another part of a leg comes to bear it leaps by 20 degrees in 7 ms: that is taken in two or three pictures). high: how high it was lately
  const l=lady(),{cut}=l.skirt,{rise,sink}=SKIRT.cloth;let least=Infinity,most=-Infinity,low=Infinity,before=0;const asked=[new Float64Array(N).fill(-.4),new Float64Array(N).fill(-.4)],high=[new Float64Array(N),new Float64Array(N)];
  for(const [seconds,pace,to] of [[1,1.5,0],[2,4.4,0],[.8,4.4,1.6],[.8,4.4,-.8],[1,0,-.8]]){before=0;film(l,seconds,steps,pace,to,now=>{const dt=now-before,need=l.skirt.need;before=now;l.skirt.strips.forEach((s,i)=>{for(const [h,lean] of [[0,cut.upper[i]+s.x],[1,cut.lower[i]+s.y]]){
   const n=asked[h][i]=Math.min(need[h][i],Math.max(-.4,asked[h][i])+rise[h]*dt);if(n>-.02)least=Math.min(least,lean-n);high[h][i]=Math.max(n,h?cut.lower[i]:cut.upper[i],high[h][i]-sink[h]*dt);most=Math.max(most,lean-high[h][i]);}low=Math.min(low,l.at('hem'+i).y-l.root.position.y);});});}
  const say=`${name}: ${(least*57.3).toFixed(1)} degrees over the leg at least, ${(most*57.3).toFixed(1)} at most over where a leg had it`;t.diagnostic(say);assert.ok(least>-.03,say);assert.ok(most<.48,say);assert.ok(low>.05,'the hem is on the ground '+low);l.dispose();}
});

test('standing it does not tremble: every joint within a millimetre of its own mean over 80 ms; and in a run no strip leaps from one picture to the next',t=>{
 for(const [name,steps] of Object.entries(PACES)){
  const l=lady();film(l,.6,steps,1.5,0);film(l,1.6,steps,0,0);const rows=film(l,1.2,steps,0,0);let most=0;for(let j=5;j<rows.length-5;j++)for(let k=0;k<rows[j].length;k++){let m=0;for(let q=-5;q<=5;q++)m+=rows[j+q][k]/11;most=Math.max(most,Math.abs(rows[j][k]-m));}
  assert.ok(most<.001,`${name}: ${(most*1000).toFixed(2)} mm`);
  film(l,1,steps,4.4,0);let fast=0,old=null,then=0;film(l,1.5,steps,4.4,0,now=>{const p=l.look();if(old)for(let i=0;i<N*2;i++)fast=Math.max(fast,Math.hypot(p[i*3]-old[i*3],p[i*3+1]-old[i*3+1],p[i*3+2]-old[i*3+2])/(now-then));old=p;then=now;});
  t.diagnostic(`${name}: ${(most*1000).toFixed(3)} mm at rest, ${fast.toFixed(1)} m/s at most`);assert.ok(fast<9.5,`${name}: ${fast.toFixed(1)} m/s`);l.dispose();}
});

test('60, 144 and uneven pictures a second show the same swing',t=>{
 const paths=Object.values(PACES).map(steps=>{const l=lady(),rows=[...film(l,1.6,steps,4.4,0),...film(l,1.4,steps,0,0)];l.dispose();return rows;});
 for(const k of [1,2]){const off=[];paths[0].forEach((r,j)=>r.forEach((v,c)=>off.push(Math.abs(v-paths[k][j][c]))));off.sort((a,b)=>a-b);const half=off[off.length>>1],most=off[Math.floor(off.length*.95)];t.diagnostic(`${Object.keys(PACES)[k]}: ${(half*1000).toFixed(1)} mm, 95 % within ${(most*1000).toFixed(0)} mm`);assert.ok(half<.008&&most<.05,`${half} ${most}`);}
});

test('from the horse, out of a roll and after a cut it goes on from where it lay, or hangs at once',()=>{
 const l=lady(),far=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));film(l,1.2,PACES['60'],4.4,0);
 // taken off her at once and given back at once: it goes on from what the follower without weight had
 for(const [on,off] of [[()=>l.skirt.astride(1),()=>l.skirt.astride(0)],[()=>l.skirt.perch(1),()=>l.skirt.perch(0)]]){on();film(l,.5,PACES['60'],0,0);off();l.step(1/60,0,0);const a=l.look();l.step(1/60,0,0);assert.ok(far(a,l.look())<.06);film(l,.6,PACES['60'],0,0);}
 // put down somewhere else in the middle of a run: no throw, no swing from the old place
 const s=lady();film(s,2.5,PACES['60'],0,0);const hang=s.look();s.root.position.x+=40;s.step(1/60,0,0);assert.ok(far(hang,s.look())<.01);s.step(1/60,0,0);assert.ok(far(hang,s.look())<.01);
 // a cut that turns her round where she stands, or puts her half a metre aside: the same
 Quaternion.RotationAxisToRef(Vector3.UpReadOnly,2.6,s.root.rotationQuaternion);s.root.position.z+=.5;s.skirt.update(1/60);const up=()=>[0,1,2,3,4,5,6,7].map(i=>s.at('hem'+i).y-s.at('mixamorig:Hips').y),then=up();for(let k=0;k<30;k++){s.skirt.update(1/60);assert.ok(far(then,up())<.004,'it swings after a cut');}
 s.dispose();l.dispose();
});

test('whatever she holds still in, standing, with a knee up, kneeling, sitting, bent or lying, it comes to lie exactly where it lay before it had weight',()=>{
 const one=lady(),two=lady({board:true}),held={stand:[0,0,0,0],guard:[.45,-.35,.5,.35],'a knee up':[1.35,0,1.5,0],lunge:[1,-.55,1,.3],sit:[1.45,1.38,1.5,1.42],kneel:[.25,.2,2.05,2],'one knee':[1.4,-.1,1.5,1.6],bent:[.9,.8,.4,.3,.95],lies:[0,0,0,0,1.5]};
 for(const [name,[l,r,lk,rk,tip=0]] of Object.entries(held)){
  for(const o of [one,two]){Quaternion.RotationAxisToRef(Vector3.RightReadOnly,tip,o.by.get('mixamorig:Hips').rotationQuaternion);for(const [s,thigh,shin] of [['Left',l,lk],['Right',r,rk]]){Quaternion.RotationAxisToRef(Vector3.RightReadOnly,-thigh,o.legs[s].hip.rotationQuaternion);Quaternion.RotationAxisToRef(Vector3.RightReadOnly,shin,o.legs[s].knee.rotationQuaternion);}for(let k=0;k<240;k++)o.skirt.update(1/60);}
  const a=one.look(),b=two.look(),off=Math.max(...a.map((v,i)=>Math.abs(v-b[i])));assert.ok(off<.004,`${name}: ${(off*1000).toFixed(1)} mm`);}
 one.dispose();two.dispose();
});
