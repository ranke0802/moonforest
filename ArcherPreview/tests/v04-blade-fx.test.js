// Rika's blade on the screen (0.4, 2026-12-23): the trail follows the real path of the point, a hit is drawn the way the
// blade went, a heavy longsword cut marks the ground under its point. Looks only; nothing here is asked for by a hit rule.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ShaderMaterial} from '@babylonjs/core';
import {createHitMarks,CUT_NEAR,FLASH_KINDS,MARK_CAPACITY,MARK_LIFT,MARK_STATIONS} from '../src/v03/hit-marks.js';
import {createSwordTrailV03} from '../src/v03/sword-trail-v03.js';
import {createBossSkillVfx} from '../src/v03/boss-skill-vfx.js';
import {createRidingChargeFx,PULSE_CAPACITY} from '../src/v03/riding-charge-fx.js';
import {bareStage} from './helpers/party-stage.js';

const DT=1/60,rest=()=>new Promise(resolve=>setTimeout(resolve,0)),compiled=t=>t.mock.method(ShaderMaterial.prototype,'forceCompilationAsync',async()=>{});
// A cut from above her head to the ground in front: the hilt stands still, the point (1.1 m of blade) swings round it.
function arc({seconds=.2,from=1.9,to=-.55,hilt=[0,1.05,.35],length=1.1,plane=0}={}){
 const at=k=>{const a=from+(to-from)*k,out=Math.cos(a)*length;return [hilt[0]+Math.sin(plane)*out,hilt[1]+Math.sin(a)*length,hilt[2]+Math.cos(plane)*out];};
 const frames=[],n=Math.round(seconds/DT);for(let i=0;i<=n;i++)frames.push({blade:[hilt,at(i/n)],previous:[hilt,at(Math.max(0,i-1)/n)]});return frames;
}
const sampleOf=(row,extra={})=>({actionId:1,contacts:[row],blade:row.blade,powerTier:1,activeCut:true,pierces:false,...extra});
const pairs=mesh=>{const p=mesh.getVerticesData('position'),out=[];for(let i=0;i<p.length;i+=6)out.push([[p[i],p[i+1],p[i+2]],[p[i+3],p[i+4],p[i+5]]]);return out;};
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

test('the trail is a crescent on the path of the point: pointed at both ends, round, a heavy one broad and a light one slim',async t=>{
 const {scene}=bareStage(t);compiled(t);const trail=createSwordTrailV03(scene);await rest();await rest();let clock=1;
 for(const [tier,past,inward] of [['slash',.21,.68],['judgment',.51,.93]]){
  trail.clear();const swing=arc();for(const row of swing){clock+=DT;trail.update(sampleOf(row),'longsword',clock,'original',0,tier);}
  const rows=pairs(trail.mesh),hilt=swing[0].blade[0],wide=rows.map(([a,b])=>gap(a,b));
  for(const [inner,outer] of rows){
   const reach=gap(outer,hilt);assert.ok(reach>1.09&&reach<1.1*(1+past)+.02,`${tier}: its outer side at ${reach.toFixed(2)} m for a point at 1.10 m`);
   assert.ok(gap(inner,hilt)>1.1*(1-inward)-.02,`${tier}: its inner side stays ${gap(inner,hilt).toFixed(2)} m from her hands`);
  }
  const most=Math.max(...wide);assert.ok(wide.at(-1)<most*.2&&wide[0]<most*.4,'a point at either end');
 }
 // No corner: a quick turn (1.4 m of path between two frames) stays round.
 trail.clear();for(const row of arc({seconds:.1,from:2.6,to:-1.6})){clock+=DT;trail.update(sampleOf(row),'longsword',clock,'original',0,'judgment');}
 const outer=pairs(trail.mesh).map(row=>row[1]).slice(6,-6);let bend=0;for(let i=1;i<outer.length-1;i++){const a=outer[i-1],b=outer[i],c=outer[i+1],u=b.map((v,k)=>v-a[k]),w=c.map((v,k)=>v-b[k]),m=Math.hypot(...u)*Math.hypot(...w);if(m>1e-6)bend=Math.max(bend,Math.acos(Math.max(-1,Math.min(1,u.reduce((n,v,k)=>n+v*w[k],0)/m))));}
 assert.ok(bend<.12,'sharpest corner between its pointed ends '+(bend*180/Math.PI).toFixed(1)+' degrees');
 trail.clear();for(const row of arc()){clock+=DT;trail.update(sampleOf(row),'longsword',clock,'original',0,'judgment');}
 const heavy=pairs(trail.mesh).map(([a,b])=>gap(a,b));trail.clear();for(const row of arc()){clock+=DT;trail.update(sampleOf(row),'longsword',clock,'original',0,'slash');}
 assert.ok(Math.max(...heavy)>1.4*Math.max(...pairs(trail.mesh).map(([a,b])=>gap(a,b))),'a heavy cut is a broad stroke, a light one a slim one');trail.dispose();
});

test('the way into a cut is a breath of the cut itself, a slow blade draws nothing, a thrust is drawn from its start',async t=>{
 const {scene}=bareStage(t);compiled(t);const trail=createSwordTrailV03(scene);await rest();await rest();let clock=1;
 const strength=()=>Math.max(...[...trail.mesh.getVerticesData('trailTint')].filter((_,i)=>i%3===0));
 const play=(frames,extra)=>{trail.clear();for(const row of frames){clock+=DT;trail.update(sampleOf(row,extra),'longsword',clock,'original',0,'slash');}return strength();};
 const live=play(arc()),before=play(arc(),{activeCut:false}),slow=play(arc({seconds:2.4}));
 assert.ok(live>.95,'live '+live);assert.ok(before>.05&&before<.5,'before it '+before);assert.ok(slow<.05,'slow '+slow);
 const lunge=[];for(let i=0;i<=10;i++){const z=.4+i*.1,row=k=>[[0,1.2,z-k],[0,1.2,z+1.1-k]];lunge.push({blade:row(0),previous:row(.1)});}
 assert.ok(play(lunge,{activeCut:false,pierces:true})>.3,'the lunge');
 const needle=Math.max(...[...trail.mesh.getVerticesData('trailTint')].filter((_,i)=>i%3===2));assert.ok(needle>.95,'its point runs along the blade');
 assert.ok(Math.max(...pairs(trail.mesh).map(([a,b])=>gap(a,b)))>.05,'seen as a needle beside its line, not as a sheet without width');trail.dispose();
});

const grooves=(options={})=>{const {scene}=options.stage;let time=1000;const marks=createHitMarks({scene,now:()=>time,ground:options.ground??(()=>0),clear:options.clear??(()=>true)});return {marks,tick(){time+=DT*1000;marks.tick(DT,1);}};};
const feet={x:0,y:0,z:0};
test('a heavy longsword cut opens the ground under the path of its point, once; light, high and thrust leave it whole',async t=>{
 const stage=bareStage(t);compiled(t);
 const cut=(options,frames,extra)=>{const g=grooves({stage,...options});let id=0;const play=(rows,more)=>{id++;for(const row of rows){g.marks.cut(sampleOf(row,{actionId:id,powerTier:3,...extra,...more}),feet);g.tick();}g.marks.cut(null,feet);g.tick();};play(frames);return {...g,play};};
 const low=arc({to:-.75}),one=cut({},low);assert.equal(one.marks.inspect().live,1);
 const mesh=one.marks.meshes[0],near=low.map(row=>row.blade[1]).filter(tip=>tip[1]<CUT_NEAR);
 const line=mesh=>{const p=mesh.getVerticesData('position'),at=i=>(i*3+1)*3;return Array.from({length:MARK_STATIONS},(_,i)=>[...p.slice(at(i),at(i)+3)]);};
 for(const [x,y] of line(mesh)){assert.ok(Math.abs(x)<1e-6,'under the point');assert.ok(Math.abs(y-MARK_LIFT)<1e-6);}
 const [start,end]=[line(mesh)[0][2],line(mesh).at(-1)[2]],down=near.at(-1)[2];assert.ok(start<down&&end>down+.4,`a cut straight down opens away from her: ${start.toFixed(2)}..${end.toFixed(2)} round ${down.toFixed(2)}`);
 // One that sweeps along the ground is followed all the way.
 const sweep=[];for(let i=0;i<=12;i++){const a=-1.1+i*.19,at=k=>[Math.sin(k)*1.3,.4,Math.cos(k)*1.3];sweep.push({blade:[[0,1,.2],at(a)],previous:[[0,1,.2],at(a-.19)]});}
 const wide=cut({},sweep),rows=line(wide.marks.meshes[0]);assert.equal(wide.marks.inspect().live,1);for(const [x,,z] of rows)assert.ok(Math.abs(Math.hypot(x,z)-1.3)<.03,'on the arc of the point');
 assert.ok(rows[0][0]<-1.1&&rows.at(-1)[0]>1.1);wide.marks.dispose();
 one.play(low);assert.equal(one.marks.inspect().marks,2,'the next cut has its own');one.marks.dispose();
 for(const [name,frames,extra] of [['a light one',low,{powerTier:2}],['one that stays high',arc({to:.1}),{}],['a thrust',low,{pierces:true}]]){const g=cut({},frames,extra);assert.equal(g.marks.inspect().marks,0,name);g.marks.dispose();}
 // It stops where the ground steps, and in the air there is none.
 const step=cut({ground:(x,z)=>z>.95?-2:0},low);assert.equal(step.marks.inspect().marks,0,'nothing across a ledge');step.marks.dispose();
 const air=grooves({stage});for(const row of low)air.marks.cut(sampleOf(row,{actionId:9,powerTier:3}),{x:0,y:1.4,z:0});air.marks.cut(null,{x:0,y:1.4,z:0});assert.equal(air.marks.inspect().marks,0,'nor under a jump');air.marks.dispose();
});

test('the flash carries the way of the blade, and none once the blade has rested',async t=>{
 const stage=bareStage(t);compiled(t);const g=grooves({stage}),way=()=>[...g.marks.meshes[1]._thinInstanceDataStorage.matrixData.slice(4,7)];
 g.marks.cut(sampleOf({blade:[[0,1,0],[1,1,1]],previous:[[0,1,0],[0,1,1]]}),feet);g.marks.flash('light',0,1,1);
 assert.deepEqual(way().map(Math.round),[1,0,0]);assert.equal(g.marks.meshes[1]._thinInstanceDataStorage.matrixData[0],Math.fround(FLASH_KINDS.light.size));
 g.marks.cut(null,feet);for(let i=0;i<30;i++)g.tick();g.marks.reset();g.marks.flash('light',0,1,1);assert.deepEqual(way(),[0,0,0]);
 // The warrior's own clips hand over blades without a cut sample: two in a row are enough.
 g.marks.strike({state:'slash',actionId:1},[[0,1,0],[0,2,0]],feet,0);g.tick();g.marks.strike({state:'slash',actionId:1},[[0,1,0],[0,1.4,.6]],feet,0);g.marks.flash('heavy',0,1,1);
 const [x,y,z]=[...g.marks.meshes[1]._thinInstanceDataStorage.matrixData.slice(20,23)];assert.ok(x===0&&y<-.6&&z>.6,`${y} ${z}`);g.marks.dispose();
 assert.equal(MARK_CAPACITY,6);
});

test('steel on steel: a block, a perfect parry and a broken posture cost no more than two draws above the old ring',async t=>{
 const {scene}=bareStage(t);compiled(t);const vfx=createBossSkillVfx({scene,prepare:false,ground:()=>0}),at={x:0,y:1.2,z:1};
 const shown=options=>{vfx.reset();vfx.swordParrySparks(at,options);vfx.update(DT);return scene.meshes.filter(mesh=>/^v03-bs-/.test(mesh.name)&&mesh.isEnabled(false)).length;};
 assert.equal(shown({blockOnly:true}),1,'a held guard: splinters only');assert.equal(shown({}),2,'a perfect parry: splinters and one ring');
 assert.ok(shown({broken:true})<=4);assert.ok(shown({guardBreak:true})<=2);vfx.dispose();
});

test('the charge: the same five cards, one shape, made and let go four times',async t=>{
 const {scene}=bareStage(t);compiled(t);const count=()=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.geometries.length],seen=[];
 for(let i=0;i<4;i++){const fx=createRidingChargeFx({scene,camera:()=>null});await rest();await rest();fx.launch(0,0,0,0,1);fx.impact(0,0,2);fx.finish(0,0,3);for(let k=0;k<20;k++)fx.update(DT);assert.ok(fx.inspect().busy<=PULSE_CAPACITY);fx.dispose();seen.push(count());}
 for(const row of seen)assert.deepEqual(row,seen[0]);
});
