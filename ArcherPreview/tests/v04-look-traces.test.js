// Footprints (0.4, 2026-12-30; the author: "Can one leave footprints when walking? On earth, on ground wet with rain"): one print for each foot that falls, where it fell, and nothing kept that is no longer true.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {ACROSS,PER_METRE,REACH,ROOM,SLOTS,SOLE,STAY,WANE,createTraceMap} from '../src/v03/look/trace-map.js';
import {createWalkers,soleOf} from '../src/v03/look/trace-steps.js';
import {TRACE_GLSL,TRACE_SAMPLERS,TRACE_UNIFORMS} from '../src/v03/look/trace-glsl.js';

const lay=(map,x,z,fx=0,fz=1,kind=SOLE.boot,long=.26)=>map.put(x,z,fx,fz,kind,long,1,.9,0,0,0,0,0,0,0);
test('a step is known where it lies and nowhere else',()=>{
 const map=createTraceMap(),a=lay(map,3.1,-7.4);for(const [dx,dz] of [[0,0],[0,.12],[0,-.12],[.04,.1],[-.04,-.1]])assert.ok(map.at(3.1+dx,-7.4+dz).includes(a),`${dx},${dz}`);
 for(const [dx,dz] of [[.5,0],[-.5,0],[0,.6],[0,-.6],[3,3]])assert.deepEqual(map.at(3.1+dx,-7.4+dz),[]);
 // turned across the cells it is still known in every corner of its sole
 for(let k=0;k<40;k++){const t=k*.157,m=createTraceMap(),fx=Math.sin(t),fz=Math.cos(t),id=lay(m,-20.03+k*.013,55.5-k*.031,fx,fz);for(const [u,v] of [[0,.13],[0,-.13],[.045,.06],[-.045,.06],[.03,-.1],[-.03,-.1]])assert.ok(m.at(-20.03+k*.013+fz*u+fx*v,55.5-k*.031-fx*u+fz*v).includes(id),`turn ${t.toFixed(2)} ${u} ${v}`);}
});
test('the map goes round with the hero: 32 metres on the same cells are used again, and an overwritten step is gone from them',()=>{
 const map=createTraceMap(),wide=ACROSS/PER_METRE;assert.ok(wide>=2*REACH);const first=lay(map,1,1),far=lay(map,1+wide,1);assert.deepEqual(map.at(1,1).sort(),[first,far].sort());
 // (the shader looks at the place of a step too: 32 metres off it is nothing)
 const [x]=map.where(far);assert.ok(Math.abs(x-1)>=wide-.01);
 for(let i=0;i<SLOTS-3;i++)lay(map,60+(i%40)*.7,40+Math.floor(i/40)*.7);assert.ok(map.at(1,1).includes(first));lay(map,5,5);
 assert.ok(!map.at(1,1).includes(first),'the oldest gave its number away');for(let i=0;i<4*SLOTS;i++)lay(map,-90+(i*7919%997)*.18,-80+(i*104729%991)*.16,Math.sin(i),Math.cos(i));
 // every number that stands anywhere belongs to a step that touches that cell
 let seen=0;for(let cz=0;cz<ACROSS;cz++)for(let cx=0;cx<ACROSS;cx++)for(const id of map.at((cx+.5)/PER_METRE,(cz+.5)/PER_METRE)){const [px,pz]=map.where(id),dx=((px*PER_METRE-cx-.5)%ACROSS+ACROSS*1.5)%ACROSS-ACROSS/2,dz=((pz*PER_METRE-cz-.5)%ACROSS+ACROSS*1.5)%ACROSS-ACROSS/2;seen++;assert.ok(Math.hypot(dx,dz)/PER_METRE<.36,`step ${id} in a cell ${(Math.hypot(dx,dz)/PER_METRE).toFixed(2)} m away`);}
 assert.ok(seen>3000,'cells in use '+seen);
});
test('where many have trodden the newest count, and a step goes as a whole, never by cells (photo, 2026-12-30, 21:15: prints cut off along straight lines)',()=>{
 const map=createTraceMap(),ids=[];for(let i=0;i<9;i++)ids.push(lay(map,2,2));assert.equal(ROOM,6);assert.deepEqual(map.at(2,2),ids.slice(-ROOM).reverse());map.move(ids[8],2.04,2,0,1);assert.deepEqual(map.at(2.04,2)[0],ids[8]);
 // whoever has four others over him fades within WANE seconds, all of him, and is gone; the four stay
 const many=createTraceMap(),steps=[];for(let i=0;i<5;i++)steps.push(lay(many,2+i*.02,2+i*.03));assert.equal(many.going,1,'the first has four over it');const words=many.words,floats=new Float32Array(words.buffer),late=()=>-floats[128*128*4+steps[0]*8+4];let was=late();for(let t=0;t<WANE*.9;t+=1/60){many.tidy(0,0,0,true,32,8,1/60);const now=late();assert.ok(now>was&&now-was<.02,'it fades, it does not leap');was=now;}
 const places=[];for(let x=1.6;x<2.5;x+=.02)for(let z=1.6;z<2.6;z+=.02)places.push([x,z]);assert.ok(places.some(([x,z])=>many.at(x,z).includes(steps[0])),'to the end it lies in all its cells');for(let t=0;t<WANE;t+=1/60)many.tidy(0,0,0,true,32,8,1/60);assert.equal(many.going,0);assert.ok(places.every(([x,z])=>!many.at(x,z).includes(steps[0])),'and then in none');for(const id of steps.slice(1))assert.ok(places.some(([x,z])=>many.at(x,z).includes(id)));
 // a place where people come and go for minutes: no step that still counts is missing from a cell its sole touches
 const gate=createTraceMap(),all=new Float32Array(gate.words.buffer);let seed=5;const some=()=>{seed=Math.imul(seed^seed>>>15,2246822519)+0x6d2b79f5|0;return ((seed^seed>>>13)>>>0)/4294967296;},laid=[];let torn=0,looked=0;
 for(let k=0;k<600;k++){const now=k*.45,t=some()*6.28,x=(some()-.5)*1.6,z=(some()-.5)*1.6,id=gate.put(x,z,Math.sin(t),Math.cos(t),k%2,.26,k%2?1:-1,.9,0,0,0,.06,now/78,now/1500,now);laid.push([id,x,z,t]);for(let i=0;i<27;i++)gate.tidy(now/78,now/1500,now+i/60,true,32,8,1/60);
  if(k%20===19)for(const [step,X,Z,T] of laid.slice(-60)){if(!gate.bounds[step*6+4])continue;const old=now/1500-all[128*128*4+step*8+5];if(old>.5)continue;for(const v of [-.1,-.05,0,.05,.1]){looked++;if(!gate.at(X+Math.sin(T)*v,Z+Math.cos(T)*v).includes(step))torn++;}}}
 assert.ok(looked>1000,'asked '+looked);assert.ok(torn/looked<.002,`${torn} of ${looked} places of steps that still count have forgotten them`);
});

// ---- somebody of wood: joints whose places are set by hand
function puppet({four=false,name='rika-body'}={}){
 const names=four?['hips','fore.L.upper','fore.L.lower','fore.L.paw','fore.R.upper','fore.R.lower','fore.R.paw','hind.L.upper','hind.L.lower','hind.L.paw','hind.R.upper','hind.R.lower','hind.R.paw','head']:['mixamorig:Hips','mixamorig:LeftUpLeg','mixamorig:LeftLeg','mixamorig:LeftFoot','mixamorig:LeftToeBase','mixamorig:RightUpLeg','mixamorig:RightLeg','mixamorig:RightFoot','mixamorig:RightToeBase','mixamorig:Head'];
 const at=four?[[0,.62,0],[.1,.55,.25],[.1,.3,.25],[.1,.05,.25],[-.1,.55,.25],[-.1,.3,.25],[-.1,.05,.25],[.1,.55,-.25],[.1,.3,-.25],[.1,.05,-.25],[-.1,.55,-.25],[-.1,.3,-.25],[-.1,.05,-.25],[0,.8,.4]]:[[0,.95,0],[-.09,.9,0],[-.09,.5,0],[-.09,.1,0],[-.09,.03,.12],[.09,.9,0],[.09,.5,0],[.09,.1,0],[.09,.03,.12],[0,1.6,0]];
 const up=four?[-1,0,1,2,0,4,5,0,7,8,0,10,11,0]:[-1,0,1,2,3,0,5,6,7,0],bones=names.map((n,i)=>({name:n,getIndex:()=>i,getAbsoluteInverseBindMatrix:()=>Matrix.Translation(-at[i][0],-at[i][1],-at[i][2]),getParent:()=>up[i]<0?null:bones[up[i]]}));
 const skeleton={bones,_transformMatrices:new Float32Array((bones.length+1)*16)},world=Matrix.Identity(),mesh={name,skeleton,parent:null,worldMatrixFromCache:world,isDisposed:()=>false,isEnabled:()=>true};
 const move=(i,x,y,z)=>{const o=i*16,m=skeleton._transformMatrices;m.fill(0,o,o+16);m[o]=m[o+5]=m[o+10]=m[o+15]=1;m[o+12]=x;m[o+13]=y;m[o+14]=z;};for(let i=0;i<bones.length;i++)move(i,0,0,0);
 return {skeleton,mesh,move,feet:four?[3,6,9,12]:[3,7],toes:four?null:[4,8],put(x,y,z){world.setTranslationFromFloats(x,y,z);}};
}
// Walks it along +z from `from` to `to`; each foot stands while the body goes over it, then swings.
function stroll({who=puppet(),speed=1.35,from=0,to=9,floor=()=>0,over=0,dt=1/60,lift=.13}={}){
 const steps=[],at={x:0,y:0,z:0},walkers=createWalkers({map:{shadows:{getShadowMap:()=>({renderList:[who.mesh]})}},height:floor,focus:()=>at,tread:(b,f)=>steps.push({...f,z0:at.z}),settle:(id,f)=>Object.assign(steps[id-1],{x:f.x,z:f.z,fx:f.fx,fz:f.fz})}),stride=speed>3?1.35:.68,falls=[],stood=who.feet.map(()=>true);let time=0;
 for(let z=from;z<to;z+=speed*dt){
  time+=dt;at.z=z;const y=floor(0,z)+over;who.put(0,y,z);
  who.feet.forEach((joint,i)=>{const turn=((z/stride/2+(i%2)/2+(i>1?.25:0))%1+1)%1,swing=turn>.5?(turn-.5)*2:0,dz=turn<=.5?stride*(.5-turn*2):stride*(-.5+swing),h=Math.sin(swing*Math.PI)*lift,own=floor(0,z+dz)-floor(0,z);who.move(joint,0,h+own,dz);if(who.toes)who.move(who.toes[i],0,h+own,dz);const down=swing===0;if(down&&!stood[i])falls.push({i,z:z+dz,time});stood[i]=down;});
  walkers.update(dt);
 }
 return {walkers,steps,falls,time,who,at};
}
const near=(a,b,most,what)=>assert.ok(Math.abs(a-b)<=most,`${what}: ${a.toFixed(3)} against ${b.toFixed(3)}`);
test('one print for each foot that falls, where it stands, left and right in turn',()=>{
 for(const [speed,dt] of [[1.35,1/60],[1.35,1/30],[4.4,1/60],[4.4,1/30],[1.35,1/20]]){
  const {steps,falls}=stroll({speed,dt}),word=`${speed} m/s at ${Math.round(1/dt)} pictures`;assert.ok(Math.abs(steps.length-falls.length)<=1,`${word}: ${steps.length} prints for ${falls.length} falls`);
  // the middle of a sole 1.57 m tall somebody stands on lies 6.7 cm before the ankle
  const long=steps[0]&&soleOf('rika',1.57,false).long*.27;for(const s of steps){const f=falls.reduce((a,b)=>Math.abs(b.z+long-s.z)<Math.abs(a.z+long-s.z)?b:a);near(s.z,f.z+long,.05,word);near(Math.abs(s.x),.09,.01,word);near(s.fz,1,.01,word);}
  for(let i=1;i<steps.length;i++)assert.ok(steps[i].x*steps[i-1].x<0,'left and right');
  // the big toe lies to the other foot: for the left one (x<0) that is to the right of it
  for(const s of steps)assert.equal(s.inner,s.x<0?1:-1);
 }
});
test('who stands leaves nothing more; who stops leaves both feet',()=>{const {walkers,steps,who,at}=stroll({to:3}),n=steps.length;who.feet.forEach((j,i)=>{who.move(j,0,0,0);if(who.toes)who.move(who.toes[i],0,0,0);});for(let i=0;i<600;i++)walkers.update(1/60);assert.ok(steps.length-n<=2,`${steps.length-n} more while standing`);void at;});
test('up and down a slope and over bumps every step is found',()=>{for(const floor of [(x,z)=>z*.22,(x,z)=>-z*.22,(x,z)=>Math.sin(z*.9)*.25]){const {steps,falls}=stroll({floor});assert.ok(Math.abs(steps.length-falls.length)<=2,`${steps.length} for ${falls.length}`);}});
test('on planks, on a cart and in the saddle nobody leaves a print on the earth below',()=>{for(const over of [.12,.3,1.1])assert.equal(stroll({over}).steps.length,0,'raised by '+over);});
test('four legs: a wolf\'s paws, a horse\'s shoes',()=>{const wolf=stroll({who:puppet({four:true,name:'wolf'}),speed:1.2,lift:.08});assert.ok(wolf.steps.length>=wolf.falls.length*.8,`${wolf.steps.length} for ${wolf.falls.length}`);
 assert.equal(soleOf('wolf-grey',.85,true).kind,SOLE.paw);assert.ok(Math.abs(soleOf('wolf-grey',.85,true).long-.09)<.02);assert.equal(soleOf('horse-roan',2,true).kind,SOLE.hoof);assert.equal(soleOf('apprentice-elena',1.6,false).kind,SOLE.shoe);const boot=soleOf('joachim',1.85,false);assert.equal(boot.kind,SOLE.boot);assert.ok(boot.long>.27&&boot.long<.31);});
test('the words for the shader: one texture of whole numbers, asked once where nobody trod, and nothing of it unfinished',()=>{
 assert.deepEqual([...TRACE_SAMPLERS],['lkTrace']);for(const u of TRACE_UNIFORMS)assert.ok(TRACE_GLSL.includes(u+';'));assert.ok(!/undefined|NaN|\/\//.test(TRACE_GLSL));for(const [a,b] of ['()','{}','[]'])assert.equal(TRACE_GLSL.split(a).length,TRACE_GLSL.split(b).length);
 const body=TRACE_GLSL.slice(TRACE_GLSL.indexOf('vec4 lkTraceOf'));assert.ok(body.indexOf('if(ids==0u)return vec4(0.);')>0&&body.indexOf('if(ids==0u)return vec4(0.);')<body.indexOf('texelFetch'),'the way out comes first');
});

// ---- standing in the snow (trace-sink.js)
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import '../src/babylon-side-effects.js';
import {PACE,SINKS,createSink} from '../src/v03/look/trace-sink.js';
function winter({deep=.10,yaw=.7,scale=1}={}){
 const engine=new NullEngine(),scene=new Scene(engine);new FreeCamera('eye',new Vector3(0,2,-6),scene);
 const actor=new TransformNode('actor',scene),carrier=new TransformNode('carrier',scene),hand=new TransformNode('hand',scene),ring=new TransformNode('ring',scene);actor.position.set(3,1.25,-2);actor.rotation.y=yaw;actor.scaling.setAll(scale);carrier.parent=actor;carrier.position.set(.01,.02,.03);hand.parent=carrier;hand.position.set(.3,1.1,.1);ring.parent=actor;ring.position.y=.02;
 const mesh=new TransformNode('mesh',scene);mesh.parent=carrier;const body={mesh,bones:{bones:[{getTransformNode:()=>hand}]},hx:3,hz:-2,ground:true,upright:1,four:false,tall:1.65,drawn:0,sink:0,mount:null},lie={deep},sink=createSink({scene,depthAt:()=>lie.deep});
 const places=()=>[actor,carrier,hand,ring,mesh].map(n=>n.getAbsolutePosition().asArray()),drawn=[];scene.onAfterActiveMeshesEvaluationObservable.add(()=>drawn.push(places()));
 return {engine,scene,actor,carrier,hand,ring,body,lie,sink,places,drawn,go(n=1){for(let i=0;i<n;i++){sink.update(1/60,[body]);scene.render();}}};
}
test('in the picture he stands four fifths deep in the snow, straight down however he is turned; the ring round him stays on top',()=>{
 for(const yaw of [0,.7,2.9])for(const scale of [1,1.3]){const w=winter({yaw,scale}),was=w.places();w.go(120);const now=w.drawn.at(-1),deep=SINKS*.10;
  for(const i of [1,2,4]){assert.ok(Math.abs(now[i][1]-was[i][1]+deep)<1e-6,`node ${i} by ${(was[i][1]-now[i][1]).toFixed(4)}`);assert.ok(Math.hypot(now[i][0]-was[i][0],now[i][2]-was[i][2])<1e-6);}
  for(const i of [0,3])assert.ok(Math.abs(now[i][1]-was[i][1])<1e-9,'his own node and what hangs on it');w.engine.dispose();}
});
test('put back after the picture: whoever asks between two pictures finds him where he was',()=>{const w=winter(),was=w.places();for(let i=0;i<200;i++){w.go();assert.equal(w.sink.lowered,0);if(i%20===0)assert.deepEqual(w.places(),was);}assert.deepEqual([w.carrier.position.x,w.carrier.position.y,w.carrier.position.z],[.01,.02,.03]);w.engine.dispose();});
test('also when pictures are left out, and when one breaks off in the middle',()=>{
 const w=winter(),was=w.places();w.go(60);for(let i=0;i<9;i++)w.sink.update(1/60,[w.body]);assert.deepEqual(w.places(),was);
 const trap=w.scene.onAfterActiveMeshesEvaluationObservable.add(()=>{throw new Error('context lost');});assert.throws(()=>w.scene.render(),/context lost/);assert.ok(w.sink.lowered>0,'it broke off while he was let down');w.scene.onAfterActiveMeshesEvaluationObservable.remove(trap);
 w.sink.update(1/60,[w.body]);assert.equal(w.sink.lowered,0);assert.deepEqual(w.places(),was);w.go(5);assert.deepEqual(w.places(),was);
 // two eyes in one picture: let down once
 w.scene.activeCameras=[w.scene.activeCamera,new FreeCamera('second',new Vector3(0,2,-6),w.scene)];w.go(3);const d=w.drawn.at(-1);assert.ok(Math.abs(was[1][1]-d[1][1]-w.body.sink)<1e-6);assert.deepEqual(w.places(),was);
 // whoever moves him while the picture is drawn is not undone
 const push=w.scene.onAfterActiveMeshesEvaluationObservable.add(()=>{w.carrier.position.y+=.5;});w.scene.activeCameras=null;w.go(1);w.scene.onAfterActiveMeshesEvaluationObservable.remove(push);assert.ok(Math.abs(w.carrier.position.y-.52)<1e-9);w.sink.dispose();w.go(0);w.engine.dispose();
});
test('it comes and goes within a step or two and never jumps: the edge of the snow, planks, a leap, a bench, the saddle',()=>{
 const w=winter({deep:.14}),b=w.body,goal=SINKS*.14;let most=0,was=0;const watch=n=>{for(let i=0;i<n;i++){w.go();most=Math.max(most,Math.abs(b.sink-was));was=b.sink;}};
 watch(60);assert.ok(b.sink>.9*goal,`after a second ${b.sink.toFixed(3)}`);w.lie.deep=0;watch(60);assert.ok(b.sink<.1*goal);w.lie.deep=.14;watch(90);b.ground=false;watch(60);assert.ok(b.sink<.1*goal,'on planks and in the air');b.ground=true;watch(90);b.upright=.5;watch(90);assert.ok(b.sink<.005,'on a bench');b.upright=1;watch(90);
 assert.ok(most<=PACE/60+1e-9,`at most ${(most*1000).toFixed(1)} mm in a picture`);
 // in the saddle: with the horse, exactly
 const horse={...b,four:true,tall:2,mount:null,sink:.07,mesh:b.mesh};b.ground=false;b.mount=horse;w.sink.update(1/60,[b]);assert.equal(b.sink,.07);w.sink.settle();w.sink.dispose();w.engine.dispose();
});
test('the foot finder asks where he stands, not where he was drawn',()=>{
 // the matrices it reads are those of the last picture, in which he was ten centimetres lower
 const lowered=puppet(),put=lowered.put;lowered.put=(x,y,z)=>put(x,y-.10,z);const steps=[],at={x:0,y:0,z:0},walkers=createWalkers({map:{shadows:{getShadowMap:()=>({renderList:[lowered.mesh]})}},height:()=>0,focus:()=>at,tread:(b,f)=>steps.push(f.z),settle(){}}),stride=.68;
 for(let z=0;z<9;z+=1.35/60){at.z=z;lowered.put(0,0,z);lowered.feet.forEach((joint,i)=>{const turn=((z/stride/2+i/2)%1+1)%1,swing=turn>.5?(turn-.5)*2:0,dz=turn<=.5?stride*(.5-turn*2):stride*(-.5+swing),h=Math.sin(swing*Math.PI)*.13;lowered.move(joint,0,h,dz);lowered.move(lowered.toes[i],0,h,dz);});for(const b of walkers.near)b.drawn=.10;walkers.update(1/60);}
 const flat=stroll().steps.length;assert.ok(Math.abs(steps.length-flat)<=1,`${steps.length} steps against ${flat}`);assert.ok(walkers.near[0].ground&&Math.abs(walkers.near[0].upright-1)<.02);
});

// ---- what it sounds like (snow-sound.js)
import {existsSync,readFileSync} from 'node:fs';
import {SNOW_SOUNDS,createSnowSound} from '../src/v03/look/snow-sound.js';
test('a step in deep snow gives way, in thin snow it crunches, on frozen earth it knocks; in summer it says nothing; never the same twice running; the wind only while it snows',()=>{
 let fn=null,deep=0,winter=1,falls=0;const heard=[],hum=[],traces={listen:f=>{fn=f;return ()=>{fn=null;};},snowAt:()=>deep},s=createSnowSound({traces,play:(name,o)=>heard.push([name,o.volume,o.rate]),hum:v=>hum.push(v),winter:()=>winter,falls:()=>falls});
 const step=(n,speed=1.35,tall=1.7)=>{for(let i=0;i<n;i++){s.update(.3);fn(0,0,0,{tall,four:false},{speed,fall:0});}},names=()=>new Set(heard.map(h=>h[0].replace(/-\d$/,'')));
 deep=.09;step(9);assert.deepEqual([...names()],['snow-deep']);for(let i=1;i<heard.length;i++)assert.notEqual(heard[i][0],heard[i-1][0]);const walk=heard.at(-1)[1];step(1,4.6);assert.ok(heard.at(-1)[1]>walk*1.3,'running is louder');
 heard.length=0;deep=.015;step(4);assert.deepEqual([...names()],['snow-thin']);heard.length=0;deep=0;step(4);assert.deepEqual([...names()],['frost']);heard.length=0;winter=0;step(4);assert.equal(heard.length,0);
 winter=1;fn(0,0,0,{tall:1.7},{speed:1,fall:0});fn(0,0,0,{tall:1.7},{speed:1,fall:0});assert.equal(heard.length,0+1,'two feet in one instant are one sound');
 assert.ok(hum.every(v=>v===0));falls=.8;for(let i=0;i<60;i++)s.update(.1);assert.ok(hum.at(-1)>.7);falls=0;for(let i=0;i<200;i++)s.update(.1);assert.equal(hum.at(-1),0);falls=.5;for(let i=0;i<30;i++)s.update(.1);s.dispose();assert.equal(hum.at(-1),0);assert.equal(fn,null);
 for(const [name,o] of heard.map(h=>[h[0],h]))assert.ok(SNOW_SOUNDS.includes(name)&&o[1]<=1&&o[2]>.6&&o[2]<1.4);
});
test('the game itself does not play them yet: generated sounds wait for the author\'s yes',()=>{for(const f of ['main.js','v03/boot.js','v03/sfx-extra.js','v03/look/game.js','v03/look/index.js','v03/look/trace-part.js'])assert.ok(!readFileSync(new URL('../src/'+f,import.meta.url),'utf8').includes('snow-sound'),f);assert.ok(!existsSync(new URL('../src/v03/audio/sfx/snow-deep-1.mp3',import.meta.url)));});

// ---- a line of steps that lies there already (chapter 2, act 4: she walks alone up the snowy road)
import {createTraces} from '../src/v03/look/trace-part.js';
import * as lookOptions from '../src/v03/look/options.js';
test('for a told scene a line of steps can lie there already, thirty metres of it, seen as a whole; and it goes without taking others with it',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),camera=new FreeCamera('eye',new Vector3(0,2,-6),scene),hero={x:0,y:0,z:30};Object.defineProperty(engine,'webGLVersion',{get:()=>2});engine.updateTextureData=()=>{};
 const ctx={scene,engine,camera,map:{terrain:{heightAt:()=>0}},options:lookOptions,weather:{rain:0,snow:0},light:{glsl:'',names:[],samplers:[],wear(){}},focus:()=>hero,snow:0,snowDepth:.09},part=createTraces(ctx),own=part.store.put(5,5,0,1,SOLE.boot,.28,1,1,0,0,0,.09,0,0,0);
 const path=Array.from({length:16},(_,i)=>[Math.sin(i*.3)*1.5,i*2]),line=part.lay(path);assert.ok(line.count>=46&&line.count<=50,'steps '+line.count);
 // left and right of the way in turn, a pace apart, along it
 const words=part.store.words,floats=new Float32Array(words.buffer),from=128*128*4,row=k=>{const o=from+(own+1+k)*8;return {x:floats[o],z:floats[o+1],snow:((words[o+3]>>>16)&255)*.2/255,inner:(words[o+3]>>>12)&1,late:floats[o+5]};};
 for(let k=1;k<line.count;k++){const a=row(k-1),b=row(k),d=Math.hypot(b.x-a.x,b.z-a.z);assert.ok(d>.5&&d<.85,`pace ${d.toFixed(2)}`);assert.notEqual(a.inner,b.inner);assert.ok(b.late>=a.late,'the first are the oldest');assert.ok(Math.abs(b.snow-.09)<.002);}
 assert.ok(Math.abs(row(line.count-1).z-30)<.2,'it ends where she stands');
 part.update(1/60);assert.equal(part.face.at[1],30);part.frame(0,15);part.update(1/60);assert.deepEqual([part.face.at[0],part.face.at[1]],[0,15]);for(let k=0;k<line.count;k++)assert.ok(Math.hypot(row(k).x,row(k).z-15)<REACH+.3);part.frame();part.update(1/60);assert.equal(part.face.at[1],30);
 const mid=row(20);assert.ok(part.store.at(mid.x,mid.z).length>0);line.clear();assert.equal(part.store.at(mid.x,mid.z).length,0);assert.deepEqual(part.store.at(5,5),[own]);line.clear();part.dispose();engine.dispose();
});
test('the reins go down with the horse, the horse before the wagon stays between its shafts, and nobody goes down twice',()=>{
 const w=winter(),reins=new TransformNode('v03-riding-reins',w.scene);reins.parent=w.actor;reins.position.y=1.4;const was=w.places(),high=reins.getAbsolutePosition().y;let drawn=0;w.scene.onAfterActiveMeshesEvaluationObservable.add(()=>{drawn=reins.getAbsolutePosition().y;});w.go(120);assert.ok(Math.abs(high-drawn-SINKS*.10)<1e-6);assert.equal(reins.getAbsolutePosition().y,high);
 // somebody whose body hangs under the horse's own
 const rider=new TransformNode('rider',w.scene),mesh=new TransformNode('rider-mesh',w.scene);rider.parent=w.hand;mesh.parent=rider;const up=mesh.getAbsolutePosition().y,b={...w.body,mesh,bones:{bones:[]},mount:w.body,ground:false,carriers:undefined,sink:0};let seen=0;w.scene.onAfterActiveMeshesEvaluationObservable.add(()=>{seen=mesh.getAbsolutePosition().y;});w.sink.update(1/60,[w.body,b]);w.scene.render();assert.ok(Math.abs(up-seen-w.body.sink)<1e-6,`by ${(up-seen).toFixed(3)}`);assert.deepEqual(w.places(),was);
 w.body.harnessed=true;w.go(200);assert.equal(w.body.sink,0);w.engine.dispose();
});

// ---- the author, 15:36: where the snow lies thin there were none
import {HOLE,THROUGH,standsOut} from '../src/v03/look/trace-glsl.js';
import {GROUND_BODY} from '../src/v03/look/ground-glsl.js';
/** a step must stand out by at least this share of the brightness about it (measured with the ground's real shader from the player's camera, 6.2 m: .18 to .58 from two millimetres of snow on; .10 is just to be seen on a phone in the sun) */
const LEAST=.14;
test('a step is to be seen at every depth of snow from a dusting to twenty centimetres: no gap between the print down to the ground and the hole',()=>{
 for(const ground of [.55,.62,.67,.70,.72])for(const deep of [.4,.62,1]){let last=null;for(let here=.001;here<=.2;here+=.0005){const c=standsOut(here,{ground,deep});assert.ok(c>=LEAST,`${(here*100).toFixed(2)} cm on ground ${ground}: ${c.toFixed(3)}`);if(last!==null)assert.ok(Math.abs(c-last)<.03,`a jump at ${(here*100).toFixed(2)} cm`);last=c;}}
 // both at once where one goes over into the other, and the shader has these very numbers
 assert.ok(THROUGH[1]-THROUGH[0]>=.02);for(const n of [...THROUGH,HOLE.told,HOLE.sun,HOLE.first,HOLE.more,HOLE.sky,HOLE.down,HOLE.most])assert.ok(TRACE_GLSL.includes(Number.isInteger(n)?n+'.':String(n)),String(n));
});
test('what counts is the snow at that very place, not how much has fallen on the land',()=>{
 const line=GROUND_BODY.match(/here=lkSnow\.y\*clamp\(lay[^;]*;/);assert.ok(line,'the ground works out what lies here');assert.ok(GROUND_BODY.includes('lkTraceBare(here)'));assert.ok(GROUND_BODY.includes('lkTraceDeep(lgP.xz,lgV,here,down)'));
 assert.ok(!/trod\.x\*mix\([^)]*deep\)/.test(GROUND_BODY),'no longer by the snow of the whole land');
});

test('a sole in thin snow is the ground\'s own colour, wet, with pressed snow left in it: nothing darkens it twice',()=>{
 // its tone holds instead of the foot's dark factor, the shade between the blades and the wet factor, not on top of them (main, 2026-12-30: .60 to .75 of what lies about it, with an inner shade; until then it was a black sticker).
 // Measured on the picture of the ground's own shader, same pixels with and without steps: .67 of the snow about it in half a centimetre, .70 in one to four
 const tone=GROUND_BODY.match(/tone=mix\(1\.,\((\.\d+)-(\.\d+)\*few\+(\.\d+)\*lkTraceGrain\)\*\(1\.-\.44\*k0\)\/\(1\.-\.44\*max\(lgW\.y,lgW\.z\)\),sole\)/);assert.ok(tone,'the tone of a sole and the wet factor taken out of it');
 const seen=few=>(tone[1]-tone[2]*few)**(1/2.2);assert.ok(seen(1)>.74&&seen(1)<.82,'in a dusting, where hardly any snow is left in it: '+seen(1).toFixed(3));assert.ok(seen(0)>.88&&seen(0)<.97,'in a centimetre and more: '+seen(0).toFixed(3));
 assert.match(GROUND_BODY,/-trod\.x\*\(1\.-sole\)\*mix/);assert.match(GROUND_BODY,/lkLinear\(alb\)\*tone\*/);assert.match(GROUND_BODY,/\(1\.-min\(1\.,lkSnow\.x\*12\.\)\)/,'no puddle in a sole while snow lies');
 // the inner shade: a crescent at the sun's side, not the whole sole
 const reach=TRACE_GLSL.match(/\(min\(lay,\.030\)\*(\.\d+)\+(\.\d+)\)/);assert.ok(reach);assert.ok((.014*reach[1]+ +reach[2])/Math.tan(24*Math.PI/180)<.034,'with the low sun of a winter morning, in a centimetre and a half of snow: less than half of a sole nine centimetres wide');
});
