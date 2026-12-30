// Walking into the water (0.4, 2026-12-30; the author: "물에도 들어갈 수 있게 해줘. 자연스럽게 참방참방대도록."): where the plains' stream is open, how deep it is there, and that every foot that falls into it splashes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import '../src/babylon-side-effects.js';
import {createGreatPlainsV03Terrain} from '../src/great-plains-terrain.js';
import {createMonsterForestTerrain} from '../src/monster-forest-terrain.js';
import {PLAINS_RIVER_FORDS,PLAINS_SPRING_Z,PLAINS_STREAM,plainsObstacles} from '../src/great-plains-layout-base.js';
import PLAINS from '../src/generated/great-plains-placements.js';
import BROOK_STONES from '../src/generated/brook-stones.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {brookStones} from '../scripts/look-water/bodies.mjs';
import {calm,streamFinder,streamLine,threadFinder,wetRuns} from '../src/v03/look/water-shape.js';
import {RILL,STREAM_LEVEL} from '../src/v03/look/water-ground.js';
import {createWading,feetOf,KIND,STEPS,STEP_LIFE} from '../src/v03/look/water-wade.js';
import {LOOK_WORDS} from '../src/v03/look/look-words.js';
import {createWaterSound,WATER_SOUNDS} from '../src/v03/look/water-sound.js';
import {createSkirtLegs,SKIRT} from '../src/v03/skirt-legs.js';
import {outdoorTerrainBlocked} from '../src/outdoor-camera-guard.js';

const T=createGreatPlainsV03Terrain(),ground=(x,z)=>T.heightAt(x,z),run=calm(wetRuns(streamLine(PLAINS_STREAM,{step:.5,level:STREAM_LEVEL}),ground).reduce((a,b)=>b.rows.length>a.rows.length?b:a)),find=streamFinder([run],ground);
const RIM=106,BODY=.34,open=new VillageNavigation(plainsObstacles(PLAINS,{fords:true,wade:true})),shut=new VillageNavigation(plainsObstacles(PLAINS,{fords:true}));

test('where one can stand in the stream it reaches to the knee at most: 40 cm nowhere, a quarter of a metre and more in its middle',()=>{
 let stood=0,deepest=0;for(const r of run.rows)for(let q=-r.wide[0];q<=r.wide[1];q+=.3){const x=r.x-r.tz*q,z=r.z+r.tx*q;if(!open.free({x,z},BODY,RIM))continue;stood++;deepest=Math.max(deepest,r.y-ground(x,z));}
 assert.ok(stood>4000,'places to stand: '+stood);assert.ok(deepest<.40&&deepest>.30,'deepest '+deepest);
 const middle=run.rows.filter(r=>r.z>PLAINS_SPRING_Z+4&&Math.hypot(r.x,r.z)<RIM-2).map(r=>r.y-ground(r.x,r.z)).sort((a,b)=>a-b);assert.ok(middle[middle.length>>1]>.25,'the middle is '+middle[middle.length>>1]);
});
test('one walks through it from bank to bank, round its stones, and not into its spring',()=>{
 // straight across, a step of 8 cm at a time, as the game moves her; not where one of the map's own boulders lies in the way, as it always has
 const boulders=open.obstacles.filter(o=>o.id.startsWith('river-stone')&&o.radius>.9);
 const cross=(nav,z)=>{const m=run.rows.reduce((a,b)=>Math.abs(b.z-z)<Math.abs(a.z-z)?b:a);let p={x:m.x-m.tz*-6,z:m.z+m.tx*-6};const to={x:m.x-m.tz*6,z:m.z+m.tx*6};if(!nav.free(p,BODY,RIM)||!nav.free(to,BODY,RIM)||boulders.some(o=>{const t=Math.max(-6,Math.min(6,(o.x-m.x)*-m.tz+(o.z-m.z)*m.tx));return Math.hypot(m.x-m.tz*t-o.x,m.z+m.tx*t-o.z)<o.radius+BODY+.25;}))return null;for(let i=0;i<400&&Math.hypot(to.x-p.x,to.z-p.z)>.1;i++){const l=Math.hypot(to.x-p.x,to.z-p.z),q={x:p.x+(to.x-p.x)/l*Math.min(l,.08),z:p.z+(to.z-p.z)/l*Math.min(l,.08)};p=nav.move(p,q,BODY,RIM);}return Math.hypot(to.x-p.x,to.z-p.z)<.2;};
 let tried=0,through=0,before=0;for(let z=-28;z<80;z+=3){const now=cross(open,z);if(now===null)continue;tried++;if(now)through++;if(cross(shut,z)){before++;const m=run.rows.reduce((a,b)=>Math.abs(b.z-z)<Math.abs(a.z-z)?b:a);assert.ok(PLAINS_RIVER_FORDS.some(f=>Math.hypot(f.x-m.x,f.z-m.z)<f.halfWidth+1),`until now it was open only at the fords, not at z ${z}`);}}
 assert.ok(tried>=12,'tried '+tried);assert.ok(through>=tried-1,`through at ${through} of ${tried} places`);assert.ok(before>0&&before<through/2);
 const spring=PLAINS_STREAM.filter(p=>p[1]<=PLAINS_SPRING_Z);assert.ok(spring.length>20&&spring.every(([x,z])=>!open.free({x,z},BODY,1e3)));for(const f of PLAINS_RIVER_FORDS)assert.ok(open.free({x:f.x,z:f.z},BODY,RIM),f.id+' is open as before');
});
test('its stones that are higher than a step are bodies: the picture and the list agree',()=>{
 assert.deepEqual(BROOK_STONES.map(r=>[...r]),brookStones(),'run node scripts/look-water/bodies.mjs');assert.ok(BROOK_STONES.length>15);for(const [x,z] of BROOK_STONES)assert.ok(!open.free({x,z},BODY,RIM));
 assert.equal(plainsObstacles(PLAINS,{fords:true}).filter(o=>o.id.startsWith('brook')).length,0,'the edition without the new land keeps its stream as it was');
});

// ---- somebody of wood: seven joints, whose places are set by hand
function puppet({four=false}={}){
 const names=four?['hips','fore.L.upper','fore.L.lower','fore.L.paw','fore.R.upper','fore.R.lower','fore.R.paw','hind.L.upper','hind.L.lower','hind.L.paw','hind.R.upper','hind.R.lower','hind.R.paw','head']:['mixamorig:Hips','mixamorig:LeftUpLeg','mixamorig:LeftLeg','mixamorig:LeftFoot','mixamorig:LeftToeBase','mixamorig:RightUpLeg','mixamorig:RightLeg','mixamorig:RightFoot','mixamorig:RightToeBase','mixamorig:Head',...Array.from({length:8},(_,i)=>['cloth_sk'+i+'A','cloth_sk'+i+'B']).flat()];
 const at=four?[[0,.62,0],[.1,.55,.25],[.1,.3,.25],[.1,.05,.25],[-.1,.55,.25],[-.1,.3,.25],[-.1,.05,.25],[.1,.55,-.25],[.1,.3,-.25],[.1,.05,-.25],[-.1,.55,-.25],[-.1,.3,-.25],[-.1,.05,-.25],[0,.8,.4]]:[[0,.95,0],[.09,.9,0],[.09,.5,0],[.09,.1,0],[.09,.03,.12],[-.09,.9,0],[-.09,.5,0],[-.09,.1,0],[-.09,.03,.12],[0,1.6,0],...Array.from({length:8},(_,i)=>{const a=i*Math.PI/4,at=(r,y)=>[SKIRT.middle[0]+Math.sin(a)*r,y,SKIRT.middle[1]+Math.cos(a)*r];return [at(SKIRT.at[i],SKIRT.heights[0]),at(SKIRT.knee[i],SKIRT.heights[1])];}).flat()];
 const up=four?[-1,0,1,2,0,4,5,0,7,8,0,10,11,0]:[-1,0,1,2,3,0,5,6,7,0,...Array.from({length:8},(_,i)=>[0,10+i*2]).flat()],bones=names.map((name,i)=>({name,index:i,getIndex:()=>i,getAbsoluteInverseBindMatrix:()=>Matrix.Translation(-at[i][0],-at[i][1],-at[i][2]),getParent:()=>up[i]<0?null:bones[up[i]]}));
 const skeleton={bones,_transformMatrices:new Float32Array((bones.length+1)*16)},world=Matrix.Identity(),mesh={skeleton,worldMatrixFromCache:world,isDisposed:()=>false,isEnabled:()=>true};
 // move(i,dx,dy,dz): how far a joint stands from its place in the rest pose
 const move=(i,x,y,z)=>{const o=i*16,m=skeleton._transformMatrices;m.fill(0,o,o+16);m[o]=m[o+5]=m[o+10]=m[o+15]=1;m[o+12]=x;m[o+13]=y;m[o+14]=z;};for(let i=0;i<bones.length;i++)move(i,0,0,0);
 return {skeleton,mesh,move,feet:four?[3,6,9,12]:[3,7],toes:four?null:[4,8],knees:four?[2,5,8,11]:[2,6],put(x,y,z){world.setTranslationFromFloats(x,y,z);}};
}
// Walks a puppet along +x at z, its feet lifted in turn. Each foot stands while the body goes over it, then swings: what a real gait does to the joints.
function stroll({who=puppet(),speed=1.35,z=5.2,from=-5,to=5,finder=find,floor=ground,lift=.13,options=null,middle=null}={}){
 let time=0;const wading=createWading({map:{shadows:{getShadowMap:()=>({renderList:[who.mesh]})}},find:finder,now:()=>time,options}),heard=[],m=middle??run.rows.reduce((a,b)=>Math.abs(b.z-z)<Math.abs(a.z-z)?b:a),dt=1/60,stride=speed>3?1.35:.68,falls=[],stood=who.feet.map(()=>true);wading.listen((kind,x,y,zz,strong)=>heard.push({kind,x,y,z:zz,strong,time}));
 for(let x=m.x+from;x<m.x+to;x+=speed*dt){
  time+=dt;const y=floor(x,z);who.put(x,y,z);
  who.feet.forEach((joint,i)=>{const turn=((x/stride/2+i/2)%1+1)%1,swing=turn>.5?(turn-.5)*2:0,dx=turn<=.5?stride*(.5-turn*2):stride*(-.5+swing),h=Math.sin(swing*Math.PI)*lift,own=floor(x+dx,z)-y;who.move(joint,dx,h+own,0);if(who.toes)who.move(who.toes[i],dx,h+own,0);who.move(who.knees[i],dx*.5,h*.6+own*.5,0);
   const down=swing===0;if(down&&!stood[i]){const w=finder(x+dx,z);falls.push({x:x+dx,time,wet:!!w&&w.deep>.03});}stood[i]=down;});
  wading.update(dt);
 }
 return {wading,heard,falls,time};
}
test('its feet are found by themselves, on two legs and on four, and no hem is taken for one',()=>{
 const two=feetOf(puppet().skeleton,Matrix.Identity());assert.equal(two.feet.length,2);assert.deepEqual(two.feet.map(f=>[f.ankle,f.toe,f.knee]).sort(),[[3,4,2],[7,8,6]]);assert.ok(Math.abs(two.feet[0].sole-.1)<1e-6&&Math.abs(two.feet[0].tip-.03)<1e-6);assert.equal(two.hips,0);
 assert.ok(two.skirt);for(let i=0;i<8;i++){const a=i*Math.PI/4;assert.ok(Math.hypot(two.hem.at[i*3]-SKIRT.middle[0]-Math.sin(a)*SKIRT.hem[i],two.hem.at[i*3+1]-SKIRT.heights[2],two.hem.at[i*3+2]-SKIRT.middle[1]-Math.cos(a)*SKIRT.hem[i])<.012,'the hem of strip '+i);}
 const four=feetOf(puppet({four:true}).skeleton,Matrix.Identity());assert.equal(four.feet.length,4);assert.ok(four.four);assert.deepEqual(four.feet.map(f=>f.ankle).sort((a,b)=>a-b),[3,6,9,12]);
});
for(const [name,speed,lift] of [['walking',1.35,.11],['running',4.4,.42]])test(`${name} through the stream: no step without a splash, and none on land`,()=>{
 const {heard,falls}=stroll({speed,lift}),wet=falls.filter(f=>f.wet),dry=falls.filter(f=>!f.wet);assert.ok(wet.length>=(speed>3?3:6)&&dry.length>1,`${wet.length} wet, ${dry.length} dry`);
 // the water is hit on the way down, a moment before the foot stands on the bed
 for(const f of wet)assert.ok(heard.some(h=>(h.kind===KIND.in||h.kind===KIND.tread)&&h.time>f.time-.22&&h.time<f.time+.05&&Math.abs(h.x-f.x)<.5+.15*speed),`a silent step at x ${f.x.toFixed(2)}`);
 for(const h of heard){const w=find(h.x,h.z);assert.ok(w,'a splash on land');assert.ok(h.strong>0&&h.strong<=1.4);}
 assert.ok(heard.length<=falls.length*2.2,`${heard.length} splashes for ${falls.length} steps`);
});
test('a foot that skims over the bed in the middle of its swing is no step: Elena\'s own run, foot by foot',()=>{
 // where her feet are against her hips, and how high, through one round of her clip Running (0.63 s; read out of her model, 2026-12-30)
 const L=[[.28,.06],[.33,.10],[.33,.11],[.31,.11],[.33,.11],[.27,.10],[.27,.08],[.30,.04],[.19,.02],[.09,.01],[-.03,.01],[-.19,.01],[-.36,.04],[-.52,.11],[-.63,.22],[-.57,.33],[-.56,.34],[-.53,.32],[-.59,.28],[-.51,.19],[-.39,.11],[-.20,.04],[.02,.01],[.21,.03]],
  R=[[-.27,.03],[-.43,.07],[-.54,.15],[-.60,.25],[-.51,.29],[-.46,.26],[-.48,.19],[-.34,.09],[-.11,.01],[.23,.04],[.50,.17],[.52,.19],[.50,.18],[.48,.18],[.44,.17],[.40,.15],[.39,.13],[.42,.11],[.44,.10],[.39,.05],[.28,.03],[.17,.02],[.06,.02],[-.08,.01]];
 const who=puppet(),m=run.rows.reduce((a,b)=>Math.abs(b.z-5.2)<Math.abs(a.z-5.2)?b:a);let time=0,x=m.x-1.4,y=0;const w=createWading({map:{shadows:{getShadowMap:()=>({renderList:[who.mesh]})}},find,now:()=>time}),hits=[];w.listen((kind,hx,hy,hz,strong)=>{if(kind!==KIND.rest)hits.push([hx-x,strong,time]);});
 const at=(rows,share)=>{const q=(share%1)*24,i=Math.floor(q),t=q-i,a=rows[i],b=rows[(i+1)%24];return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];};
 for(let i=0;i<120;i++){time+=1/60;x+=3.4/60;y=m.y-.37;who.put(x,y,m.z);const share=time/(.63*4.4/3.4);for(const [rows,foot,toe,knee] of [[L,3,4,2],[R,7,8,6]]){const [ahead,high]=at(rows,share);who.move(foot,ahead,high,0);who.move(toe,ahead,high,0);who.move(knee,ahead*.5,high*.5,0);}w.update(1/60);if(x>m.x+1.4)break;}
 assert.ok(hits.length>=2,'steps: '+hits.length);for(const [ahead] of hits)assert.ok(ahead>.05&&ahead<.6,`a hit ${ahead.toFixed(2)} m ahead of her`);
 const rounds=time/(.63*4.4/3.4);assert.ok(hits.length<=Math.ceil(rounds*2)+1,`${hits.length} hits in ${rounds.toFixed(1)} rounds of two steps`);assert.ok(hits.every(h=>h[1]>.6),'and each throws as a run does');
});
test('who runs splashes more than who walks; a fall more than both; standing only breathes',()=>{
 const most=o=>Math.max(...stroll(o).heard.filter(h=>h.kind===KIND.in).map(h=>h.strong)),walk=most({speed:1.35,lift:.34}),race=most({speed:4.4,lift:.42});assert.ok(race>walk*1.4,`${walk} walking, ${race} running`);
 // she rolls: the hips come down to the water
 const who=puppet(),m=run.rows.reduce((a,b)=>Math.abs(b.z-5.2)<Math.abs(a.z-5.2)?b:a);let time=0;const w=createWading({map:{shadows:{getShadowMap:()=>({renderList:[who.mesh]})}},find,now:()=>time}),heard=[];w.listen((kind,x,y,z,strong)=>heard.push([kind,strong]));
 for(let i=0;i<90;i++){time+=1/60;who.put(m.x-1.2+i*.026,ground(m.x,m.z),m.z);who.move(0,0,i>30&&i<60?-.62:0,0);w.update(1/60);}const burst=heard.filter(h=>h[0]===KIND.burst);assert.equal(burst.length,1,'one roll, one burst');assert.ok(w.of(who.skeleton).deep>.2&&w.of(who.skeleton).left===0,'and whoever paints her wet is told how deep she stands');assert.ok(burst[0][1]>race*.9);
 heard.length=0;for(let i=0;i<60*6;i++){time+=1/60;w.update(1/60);}assert.ok(heard.length>=3&&heard.length<=6,'breathing: '+heard.length);assert.ok(heard.every(h=>h[0]===KIND.rest&&h[1]<.2));assert.equal(w.legCount,2);assert.equal(w.hemOn,1);for(let i=0;i<8;i++){const r=Math.hypot(w.hem[i*4]-(m.x-1.2+89*.026),w.hem[i*4+1]-m.z);assert.ok(r>.15&&r<.32&&w.hem[i*4+2]>.2,'her hem goes into the water all round');}
 // the line round it is one closed curve through these eight: the shader needs their middle, and how far each is from it
 let cx=0,cz=0,far=0;for(let i=0;i<8;i++){cx+=w.hem[i*4]/8;cz+=w.hem[i*4+1]/8;}assert.ok(Math.hypot(w.waist[0]-cx,w.waist[1]-cz)<1e-4);for(let i=0;i<8;i++){const r=Math.hypot(w.hem[i*4]-cx,w.hem[i*4+1]-cz);far=Math.max(far,r);assert.ok(Math.abs(r-w.hem[i*4+3])<1e-4);}assert.ok(Math.abs(far-w.waist[2])<1e-4);assert.ok(w.waist[3]<.05,'six seconds of standing: the cloth no longer stirs the water');
 assert.ok(!w.flying,'and nothing flies');
});
test('with the shadows switched off everybody still splashes',()=>{
 const who=puppet(),m=run.rows.reduce((a,b)=>Math.abs(b.z-5.2)<Math.abs(a.z-5.2)?b:a);let time=0;for(const list of [[],[{skeleton:null}]]){const w=createWading({scene:{meshes:[{skeleton:null},who.mesh]},map:{shadows:{getShadowMap:()=>({renderList:list})}},find,now:()=>time});for(let i=0;i<20;i++){time+=1/60;who.put(m.x,ground(m.x,m.z),m.z);w.update(1/60);}assert.equal(w.near.length,1);assert.equal(w.legCount,2);w.dispose();}
});
test('whoever paints figures wet is told: how deep, whether it rolled, and how long ago it left',()=>{
 const who=puppet(),m=run.rows.reduce((a,b)=>Math.abs(b.z-5.2)<Math.abs(a.z-5.2)?b:a);let time=0,x=m.x;const w=createWading({map:{shadows:{getShadowMap:()=>({renderList:[who.mesh]})}},find,now:()=>time}),go=n=>{for(let i=0;i<n;i++){time+=1/60;who.put(x,ground(x,m.z),m.z);w.update(1/60);}};
 assert.equal(w.of(who.skeleton),null);go(30);const a=w.of(who.skeleton);assert.ok(Math.abs(a.deep-(m.y-ground(m.x,m.z)))<.02&&a.left===0&&a.spray===0);
 who.move(0,0,-.62,0);go(2);assert.ok(w.of(who.skeleton).spray>.9);who.move(0,0,0,0);go(40);assert.equal(w.of(who.skeleton).spray,0);
 x=m.x-9;go(120);const b=w.of(who.skeleton);assert.equal(b.deep,0);assert.ok(Math.abs(b.left-2)<.3,'left '+b.left);w.dispose();
});
test('four legs, a film of water in the forest, and the switch',()=>{
 const wolf=stroll({who:puppet({four:true}),speed:3,lift:.2});assert.ok(wolf.heard.filter(h=>h.kind===KIND.in||h.kind===KIND.tread).length>=6);
 const F=createMonsterForestTerrain(),floor=(x,z)=>F.heightAt(x,z),thread=threadFinder(RILL,floor),film=stroll({finder:thread,floor,z:-35.5,middle:{x:26.6,z:-35.5},from:-3,to:3,speed:1.35});assert.ok(film.heard.length>=1,'the thread is stepped into');assert.ok(film.heard.every(h=>h.strong<.25),'a film splashes little');
 const off=stroll({speed:4.4,lift:.42,options:{on:()=>false}});assert.equal(off.heard.length,0);assert.equal(off.wading.stir[3],0);assert.ok(!off.wading.flying);
});
test('the numbers for the shader: sixteen steps, the oldest gives way, rings go with the stream and end; the clock may be set back',()=>{
 const {wading,time}=stroll({speed:4.4,lift:.42,to:1});assert.equal(wading.rings.length,STEPS*4);assert.ok(wading.stir[3]===1&&wading.wakeCount===1&&wading.flying);const live=[...Array(STEPS).keys()].filter(i=>wading.rings[i*4+3]>0);assert.ok(live.length>=2&&live.length<=STEPS);for(const i of live)assert.ok(time-wading.rings[i*4+2]<=STEP_LIFE+.02);
 const o=live[0]*4,x0=wading.rings[o],z0=wading.rings[o+1];wading.update(.1,()=>({x:.2,z:-.1}));assert.ok(Math.abs(wading.rings[o]-x0-.02)<1e-5&&Math.abs(wading.rings[o+1]-z0+.01)<1e-5);const born=wading.rings[o+2];wading.back(3);assert.ok(Math.abs(wading.rings[o+2]-born+3)<1e-4);
 assert.ok(wading.pace(0,0,4)===1);const m=run.rows[run.rows.length>>1];assert.ok(Math.abs(wading.pace(m.x,m.z,1.3)-.85)<.03&&Math.abs(wading.pace(m.x,m.z,5)-.75)<.03,'slower in the water');wading.dispose();assert.equal(wading.near.length,0);
});
test('the switch has its words in all five languages',()=>{for(const id of ['ko','en','ja','vi','zh'])assert.ok(LOOK_WORDS[id].splash?.[0]&&LOOK_WORDS[id].splash[1]);assert.equal(LOOK_WORDS.ko.splash[0],'물 튀김');
 assert.ok(readFileSync(new URL('../src/world.js',import.meta.url),'utf8').includes('wade:gameplayV03&&lookOn()'));});
test('one sound for each foot that falls: soft for a walk, sharp for a run, its own for a fall; never the same twice running; a quiet gurgle while one stands in it',()=>{
 const told=new Set(),wading={listen(f){told.add(f);return ()=>told.delete(f);},at:()=>({y:-.27,deep:.3})},played=[],hums=[],sound=createWaterSound({wading,play:(name,o)=>played.push([name,o]),hum:v=>hums.push(v),at:()=>({x:80,y:-.6,z:5})}),step=(kind,strong,body=null)=>{sound.update(.3);for(const f of told)f(kind,80,-.27,5,strong,body);};
 for(let i=0;i<12;i++)step(KIND.in,.35);assert.ok(played.every(p=>p[0].startsWith('water-walk')));for(let i=1;i<played.length;i++)assert.notEqual(played[i][0],played[i-1][0]);assert.equal(new Set(played.map(p=>p[0])).size,3);
 const soft=played[0][1].volume;played.length=0;for(let i=0;i<6;i++)step(KIND.in,.9);assert.ok(played.every(p=>p[0].startsWith('water-run')&&p[1].volume>soft&&p[1].volume<=1&&p[1].rate>.8&&p[1].rate<1.25));played.length=0;step(KIND.burst,1);step(KIND.out,.5);step(KIND.rest,.16);assert.deepEqual(played.map(p=>p[0]),['water-burst','water-out']);
 // a pack comes through: not twenty sounds in one instant
 played.length=0;sound.update(.3);for(let i=0;i<8;i++)for(const f of told)f(KIND.in,80,-.27,5,.5,{four:true,tall:.8});assert.equal(played.length,1);
 for(let i=0;i<300;i++)sound.update(1/60);assert.ok(Math.max(...hums)>.35&&Math.max(...hums)<.5,'it gurgles while she stands');sound.dispose();assert.equal(told.size,0);assert.equal(hums.at(-1),0);
 for(const name of WATER_SOUNDS)assert.ok(existsSync('/home/claude/look-lab/assets/sound/'+name+'.mp3')||!existsSync('/home/claude/look-lab'),name);
});
test('the game itself does not play them yet: generated sounds wait for the author\'s yes',()=>{const files=['main.js','v03/boot.js','v03/sfx-extra.js','v03/look/game.js','v03/look/index.js','v03/look/water-part.js'];for(const f of files)assert.ok(!readFileSync(new URL('../src/'+f,import.meta.url),'utf8').includes('water-sound'),f);});

// ---- her long skirt (skirt-legs.js) in it
function lady(){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const nodes=[],add=(name,parent,x,y,z)=>{const n=new TransformNode(name,scene);n.parent=parent;n.position.set(x,y,z);n.rotationQuaternion=new Quaternion();nodes.push(n);return n;};
 const root=add('elena',null,0,0,0),hips=add('mixamorig:Hips',root,.003,SKIRT.hips,.016);for(const [side,x,o] of [['Left',.071,1],['Right',-.077,-1]]){const hip=add('mixamorig:'+side+'UpLeg',hips,x,-.083,-.016),knee=add('mixamorig:'+side+'Leg',hip,.021*o,-.369,-.007);add('mixamorig:'+side+'Foot',knee,.013*o,-.388,-.023);}
 const [y0,y1,y2]=SKIRT.heights;for(let i=0;i<8;i++){const f=i*Math.PI/4,dx=Math.sin(f),dz=Math.cos(f),a=SKIRT.at[i],k=SKIRT.knee[i]-a,h=SKIRT.hem[i]-SKIRT.knee[i],A=add('cloth_sk'+i+'A',hips,SKIRT.middle[0]+dx*a,y0-SKIRT.hips,SKIRT.middle[1]+dz*a),B=add('cloth_sk'+i+'B',A,dx*k,y1-y0,dz*k);add('hem'+i,B,dx*h,y2-y1,dz*h);}
 const by=new Map(nodes.map(n=>[n.name,n])),hem=i=>{const n=by.get('hem'+i);n.computeWorldMatrix(true);return n.getAbsolutePosition();};
 return {engine,scene,root,skirt:createSkirtLegs(nodes,root),hem};
}
test('a long skirt lies on the water with its hem, hangs again on land, and on dry land nothing of it is changed',()=>{
 const l=lady(),dry=lady(),run=n=>{for(let i=0;i<n;i++){l.skirt.update(1/60);dry.skirt.update(1/60);}},lowest=x=>Math.min(...Array.from({length:8},(_,i)=>x.hem(i).y));run(90);assert.ok(Math.abs(lowest(l)-lowest(dry))<1e-12);
 // 37 cm of water: her hem would hang six under it
 l.scene.metadata={wading:{at:()=>({y:.37,deep:.37})}};run(120);assert.ok(lowest(dry)<.33);for(let i=0;i<8;i++){const h=l.hem(i);assert.ok(h.y>.37-.03&&h.y<.37+.03,`the hem of strip ${i} lies on the water: ${h.y.toFixed(3)}`);assert.ok(Math.hypot(h.x,h.z)<.55,'and does not fly out');}
 // shallow water does not touch it
 l.scene.metadata.wading.at=()=>({y:.12,deep:.12});run(240);assert.ok(Math.abs(lowest(l)-lowest(dry))<.002);l.scene.metadata.wading=null;run(200);for(let i=0;i<8;i++)assert.ok(Vector3.Distance(l.hem(i),dry.hem(i))<1e-3);l.engine.dispose();dry.engine.dispose();
});
test('the eye of the camera stays over the water, not only over its bed',()=>{
 const terrain={heightAt:()=>-.64};assert.equal(outdoorTerrainBlocked(terrain,80,.1,5),false);terrain.waterAt=()=>-.27;assert.equal(outdoorTerrainBlocked(terrain,80,.1,5),true);assert.equal(outdoorTerrainBlocked(terrain,80,.4,5),false);terrain.waterAt=()=>-Infinity;assert.equal(outdoorTerrainBlocked(terrain,80,.1,5),false);
});
