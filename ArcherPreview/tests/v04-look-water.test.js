// The water of the new look (L4, 2026-12-30): where it is, what lies in it, how the land dries, and that nothing of it stays behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import '../src/babylon-side-effects.js';
import {createGreatPlainsV03Terrain} from '../src/great-plains-terrain.js';
import {createMonsterForestTerrain} from '../src/monster-forest-terrain.js';
import {createWitchCaveTerrain} from '../src/cave-terrain.js';
import {CAVE_POOLS,CAVE_WATERFALLS,caveFlowRows,caveSurface} from '../src/cave-layout.js';
import {CAVE_NEW} from '../src/v03/cave-new/switch.js';
import {lakeSheet,overLake} from '../src/v03/cave-new/lake.js';
import {PLAINS_RIVER_FORDS,PLAINS_STREAM,plainsRoadDistance,plainsStreamDistance} from '../src/great-plains-layout-base.js';
import PLAINS from '../src/generated/great-plains-placements.js';
import {calm,DEEPEST,NEAR,paintRibbon,poolSheet,ribbonMesh,skinTile,streamFinder,streamLine,wetRuns} from '../src/v03/look/water-shape.js';
import {growBank,Heap,planBank,planThread,STEP,stone,STRIDE} from '../src/v03/look/water-grow.js';
import {doublesOf,growDoubles} from '../src/v03/look/water-mirror.js';
import {landWet,rainOn,RILL,rillTable,STREAM_LEVEL,streamTable} from '../src/v03/look/water-ground.js';
import waterParts from '../src/v03/look/water-index.js';
import {RING_POSTS,ringLine,WATER_SKY_GLSL} from '../src/v03/look/water-sky.js';
import {createSkyLight} from '../src/v03/look/sky-light.js';
import * as options from '../src/v03/look/options.js';
import {configurePlainsDecor} from '../src/great-plains-decor.js';

const plains=createGreatPlainsV03Terrain(),ground=(x,z)=>plains.heightAt(x,z),run=calm(wetRuns(streamLine(PLAINS_STREAM,{step:.5,level:STREAM_LEVEL}),ground).reduce((a,b)=>b.rows.length>a.rows.length?b:a));
const ford=(x,z)=>Math.min(...PLAINS_RIVER_FORDS.map(f=>Math.hypot(f.x-x,f.z-z)-f.halfWidth)),avoid=(x,z)=>Math.min(plainsRoadDistance(x,z),ford(x,z)+1);

test('the stream is as wide as its bed: no sheet hangs over the ground, none goes through a dry place',()=>{
 assert.ok(run.rows[0].z<-37&&run.rows.at(-1).z>105,'from the spring at the wood to the rim of the plains');
 for(const r of run.rows){assert.ok(r.y-ground(r.x,r.z)>.12,'water over its bed at z '+r.z);for(const [i,side] of [[0,-1],[1,1]]){const d=r.wide[i];assert.ok(ground(r.x-r.tz*d*side,r.z+r.tx*d*side)>=r.y-.005,`the edge at z ${r.z.toFixed(1)} ends in the bank`);assert.ok(d>1.9&&d<5.6,'as wide as a brook: '+d);}}
 const m=ribbonMesh(run);assert.ok(m.positions.every(Number.isFinite)&&m.uvs.every(v=>v>=0&&v<=1));assert.ok(m.indices.length/3<4000);assert.ok(m.indices.every(i=>i<m.positions.length/3));
});
test('its small picture says how deep, how near and which way',()=>{
 const at=run.rows[200],pic=paintRibbon(run,ground,{stones:[{x:at.x,z:at.z,r:.4}]}),{width:w,height:h,data}=pic;assert.equal(data.length,w*h*4);
 const read=(s,u)=>{const o=(Math.round(s*(h-1))*w+Math.round(u*(w-1)))*4;return [data[o]/255*DEEPEST,data[o+1]/255*NEAR,data[o+2]/127.5-1,data[o+3]/127.5-1];},s=200/(run.rows.length-1),mid=at.wide[0]/(at.wide[0]+at.wide[1]);
 assert.ok(Math.abs(read(s,mid)[0]-(at.y-ground(at.x,at.z)))<.05,'as deep as the ground says');assert.ok(read(s,mid)[1]<.05,'a stone is there');assert.ok(Math.hypot(read(s,mid)[2],read(s,mid)[3])<.05,'and nothing flows through it');assert.ok(read(s,0)[0]<.01&&read(s,1)[0]<.01,'the edges are dry');
 const far=run.rows[80],f=read(80/(run.rows.length-1),far.wide[0]/(far.wide[0]+far.wide[1])),l=Math.hypot(f[2],f[3]);assert.ok(l>.4&&(f[2]*far.tx+f[3]*far.tz)/l>.97,'it runs along its bed');
 const skin=skinTile(64);for(let c=0;c<2;c++){let sum=0;for(let i=c;i<skin.length;i+=4)sum+=skin[i];assert.ok(Math.abs(sum/(64*64)-127.5)<3,'the ripples lean to no side');}
});
test('what lies and grows in it stands on its ground, off the roads and the fords',()=>{
 const rocks=PLAINS.filter(p=>p.kind==='rock'&&p.colliderRadius),free=(x,z)=>Math.min(avoid(x,z),...rocks.map(o=>Math.hypot(o.x-x,o.z-z)-o.colliderRadius*.92)),plan=planBank(run,ground,{avoid:free});
 assert.ok(plan.stones.length>60&&plan.reeds.length>120&&plan.tufts.length>150&&plan.pads.length>8,JSON.stringify(Object.fromEntries(Object.entries(plan).map(([k,v])=>[k,v.length]))));
 for(const o of [...plan.stones.filter(o=>o.seed<9000),...plan.reeds,...plan.tufts,...plan.pads]){assert.ok(plainsRoadDistance(o.x,o.z)>.3,'on a road');assert.ok(ford(o.x,o.z)>-1.01,'in a ford');}
 for(const p of plan.pads){assert.ok(p.level-ground(p.x,p.z)>.06,'a lily needs water');for(const q of plan.pads)assert.ok(q===p||Math.hypot(p.x-q.x,p.z-q.z)>(p.r+q.r)*.9,'leaves lie beside each other');}
 // Looked at as they are built: the underside of a stone is in its bed on every side; where legs can go (the game stops one 2.34 m from the points of the stream) it shows no more than a step.
 const built=(o,h)=>{const heap=new Heap(256,512);stone(heap,{...o,fine:o.r>.2?2:o.r>.085?1:0});let low=1e9,top=-1e9;for(let i=0;i<heap.n;i++){low=Math.min(low,heap.f[i*9+1]);top=Math.max(top,heap.f[i*9+1]);}for(let i=0;i<heap.n;i++)if(heap.f[i*9+1]<low+.004)assert.ok(heap.f[i*9+1]<=h(heap.f[i*9],heap.f[i*9+2])+.005,`a stone hangs over its bed at ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`);return top-h(o.x,o.z);};
 for(const o of plan.stones){const high=built(o,ground);if(plainsStreamDistance(o.x,o.z)+o.r>2.02)assert.ok(high<STEP+.02,`one would walk through the stone at ${o.x.toFixed(1)}, ${o.z.toFixed(1)}: ${high.toFixed(2)} m`);}
 {const T=createMonsterForestTerrain(),h=(x,z)=>T.heightAt(x,z);for(const o of planThread(RILL,h).stones)assert.ok(built(o,h)<STEP+.02);}
 for(const [name,lean,most] of [['desk',false,66000],['phone',true,47000]]){const b=growBank(plan,{light:lean});assert.equal(b.corners.length,b.count*STRIDE/4);assert.ok(b.indices.every(i=>i<b.count));for(let i=0;i<b.count;i++)for(let k=0;k<7;k++)assert.ok(Number.isFinite(b.corners[i*9+k]));assert.ok(b.triangles<most,name+' '+b.triangles);for(let i=1;i<b.marks.length;i++)assert.ok(b.marks[i]>=b.marks[i-1]);assert.equal(b.marks.at(-1),b.indices.length);}
 const near=(x,z)=>Math.min(...run.rows.map(r=>Math.hypot(r.x-x,r.z-z)))-2.5,twins=growDoubles(doublesOf(PLAINS,near,ground));assert.ok(twins.triangles>5000&&twins.triangles<60000,'doubles '+twins.triangles);assert.ok(twins.indices.every(i=>i<twins.count));
});
test('whoever steps in finds the water, and only there',()=>{
 const find=streamFinder([run],ground);assert.ok(find(80,10).deep>.3);assert.equal(find(60,10),null);assert.equal(find(0,0),null);const f=PLAINS_RIVER_FORDS[0];assert.ok(find(f.x,f.z).deep>.2);
});
test('pools end in the rock, falls end in their pool',()=>{
 const T=createWitchCaveTerrain(),h=(x,z)=>T.heightAt(x,z);
 if(CAVE_NEW){// one lake there, of ellipses that run into one another, and one sheet over all of it: its rim (whatever edge belongs to one triangle only) must be hidden in the shore or in the rock, never hang in the open
  const sheet=lakeSheet({}),P=sheet.positions,rim=new Map(),level=CAVE_POOLS[0].height;for(let t=0;t<sheet.indices.length;t+=3)for(let e=0;e<3;e++){const a=sheet.indices[t+e],b=sheet.indices[t+(e+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);rim.set(key,(rim.get(key)??0)+1);}
  let edges=0;for(const [key,times] of rim){if(times!==1)continue;edges++;for(const v of key.split(':').map(Number)){const x=P[v*3],z=P[v*3+2];assert.equal(P[v*3+1],level);assert.ok(h(x,z)>level-.01||caveSurface(x,z).distance>0,`the lake hangs in the open at ${x.toFixed(1)},${z.toFixed(1)}: ${(level-h(x,z)).toFixed(2)} m`);}}
  assert.ok(edges>40);assert.ok(sheet.width<=512&&sheet.height<=512);assert.ok(sheet.uvs.every(v=>v>=0&&v<=1.02));assert.ok(sheet.points.some(p=>h(p.x,p.z)<p.y-.3));
  for(const f of CAVE_WATERFALLS){const e=caveFlowRows(f).at(-1);assert.ok(overLake(e[0],e[2])||h(e[0],e[2])<=f.bottom+.02,f.id+' ends in its pool');}
  return;
 }
 const sheet=poolSheet(CAVE_POOLS,h,{});let k=0,open=0;
 for(const p of CAVE_POOLS){k++;for(let i=0;i<=56;i++,k++){assert.equal(sheet.positions[k*3+1],p.height);if(h(sheet.positions[k*3],sheet.positions[k*3+2])<p.height-.01){open++;assert.ok(CAVE_WATERFALLS.some(f=>{const e=caveFlowRows(f).at(-1);return Math.hypot(e[0]-sheet.positions[k*3],e[2]-sheet.positions[k*3+2])<9;}),'an open rim away from any fall');}}}
 assert.ok(open<=3,'open rims: '+open);assert.ok(sheet.width<=512&&sheet.height<=512);assert.ok(sheet.uvs.every(v=>v>=0&&v<=1));assert.ok(sheet.points.every(p=>h(p.x,p.z)<p.y));
});
test('the thread out of the cave runs downhill, past the three places of the watercourse',()=>{
 const T=createMonsterForestTerrain(),h=(x,z)=>T.heightAt(x,z),t=rillTable(RILL),x=z=>{const k=Math.min(t.size-1,Math.max(0,Math.round((z-t.box[2])/(t.box[3]-t.box[2])*t.size-.5)));return t.data[k*4]+t.side;};
 let low=1e9;for(let z=RILL[0][1];z<=RILL.at(-1)[1];z+=.5){const y=h(x(z),z);assert.ok(y<low+.03,`uphill at z ${z}`);low=Math.min(low,y);}
 for(const [px,pz] of [[28,-39],[26,-36],[24,-32]])assert.ok(Math.abs(x(pz)-px)<1.6,`by the place ${px},${pz}: ${x(pz)}`);
 const plan=planThread(RILL,h);assert.ok(plan.stones.length>10&&plan.stones.every(o=>o.r<.35),'nothing one would have to walk round');assert.ok(growBank(plan,{light:true}).triangles<4000);
 const s=streamTable(run);assert.ok(s.data.every(Number.isFinite));assert.ok(s.box[0]<62&&s.box[1]>84);
});
test('rain wets the land soon, fills the hollows slowly; the film goes first, the puddles last, slower by night',()=>{
 const s={film:0,full:0};for(let i=0;i<60*12;i++)rainOn(1/60,1,1,s);assert.equal(s.film,1);assert.ok(s.full>.2&&s.full<.4);for(let i=0;i<60*40;i++)rainOn(1/60,1,1,s);assert.equal(s.full,1);
 const day={...s},night={...s};let dryAt=0,emptyAt=0;for(let i=0;i<60*600;i++){rainOn(1/60,0,1,day);rainOn(1/60,0,0,night);if(!dryAt&&day.film===0)dryAt=i/60;if(!emptyAt&&day.full===0)emptyAt=i/60;if(i===60*60){assert.ok(night.film>day.film);}}
 assert.ok(dryAt>80&&dryAt<120,'dry after '+dryAt);assert.ok(emptyAt>dryAt*2,'puddles stay longer: '+emptyAt);
});

// ---- on a scene without a screen
const working={textures:true};
const observers=line=>line.observers.filter(o=>!o._willBeUnregistered).length,count=s=>({meshes:s.meshes.length,materials:s.materials.length,textures:s.textures.length,geometries:s.geometries.length,targets:s.customRenderTargets.length,before:observers(s.onBeforeRenderObservable),gone:observers(s.onDisposeObservable)});
function stage(mapId,terrain,placements){
 const engine=new NullEngine({renderWidth:900,renderHeight:415,textureSize:256,deterministicLockstep:false,lockstepMaxSteps:1}),scene=new Scene(engine);scene.useRightHandedSystem=true;
 // the engine without a screen never calls a texture of numbers ready; a real one does at once
 const make=engine.createRawTexture.bind(engine);engine.createRawTexture=(...a)=>{const t=make(...a);t.isReady=working.textures;return t;};
 const camera=new ArcRotateCamera('c',1.2,1.2,6,new Vector3(80,1,10),scene);scene.metadata={v03Remaster:{active:true,hour:10,sunTint:[1.06,1.03,.94],shadowTint:[.62,.81,.92],groundShadowTint:[.47,.62,.78],skyNight:0,cloudIntensity:0,rainIntensity:0,fogIntensity:0,sunDir:[.2,.5,-.4],moonDir:[0,-1,0]}};
 const floor=new StandardMaterial('forest-floor-material',scene),river=MeshBuilder.CreateBox('plains-stream',{},scene),old=mapId==='witch-cave'?['cave-still-water','cave-water-pool-1','cave-waterfall-0'].map(n=>{const m=new Mesh(n,scene);m.material=floor;return m;}):[];
 const map={mapId,scene,camera,placements,terrain,floorMaterial:floor,cave:mapId==='witch-cave',lighting:{key:{direction:new Vector3(.65,-1,-.45),shadowFrustumSize:56},focus:new Vector3()},plainsDecor:mapId==='great-plains'?{river:{mesh:river}}:null,shadows:{getShadowMap:()=>({renderList:[]})}};
 const light=createSkyLight({scene,camera,map}),at=new Vector3(80,-.6,10),ctx={scene,engine,camera,map,touch:true,quality:'high',options,light,sun:light.sun,time:light.time,weather:light.weather,season:'summer',focus:()=>at,groundWearsWater:true};return {engine,scene,camera,map,ctx,light,river,old,at};
}
const maker=mapId=>waterParts.find(p=>p.maps.includes(mapId));
for(const [mapId,terrain,placements] of [['great-plains',()=>plains,PLAINS],['village',()=>({heightAt:()=>0}),[]],['monster-forest',createMonsterForestTerrain,[]],['witch-cave',createWitchCaveTerrain,[]]])test(`${mapId}: four visits leave the scene as it was, and the old water comes back`,async()=>{
 options.setupLook({store:null,search:''});const s=stage(mapId,terrain(),placements),{scene,ctx,light}=s;let bare=count(scene);
 for(let i=0;i<4;i++){
  const part=maker(mapId).create(ctx);await part.ready;for(let k=0;k<12;k++){light.update(1/60);part.update(1/60);s.at.x+=.11;scene.render();}
  if(mapId==='great-plains'){assert.equal(s.river.isEnabled(false),false);assert.ok(part.mirror.target.renderList.length>=2,'the mirror has the bank and the doubles');assert.ok(part.wet.mirrorOn>.3);}
  if(mapId==='witch-cave')assert.ok(s.old.every(m=>!m.isVisible));
  // off and on again as the page's big switch does it: nothing made, nothing freed
  const worn=count(scene);part.show(false);scene.render();part.update(1/60);assert.deepEqual(count(scene),worn);if(mapId==='great-plains'){assert.equal(s.river.isEnabled(false),true);assert.equal(part.mesh.isVisible,false);assert.equal(part.wet.mirrorOn,0);}if(mapId==='witch-cave')assert.ok(s.old.every(m=>m.isVisible));part.show(true);part.season?.('autumn');for(let k=0;k<4;k++){part.update(1/60);scene.render();}assert.deepEqual(count(scene),worn);
  assert.ok(part.cost().draws<=2);part.dispose();await new Promise(r=>setTimeout(r,5));scene.render();
  // the cave's own painted light is made once for the scene by whoever asks for it first (cave-painted-light-runtime.js); from the second visit on nothing may be added
  // (the new cave's rock brings its light with it, view.js: the water makes none)
  if(i===0&&mapId==='witch-cave'){assert.equal(count(scene).textures,bare.textures+(CAVE_NEW?0:1));bare=count(scene);}
  assert.deepEqual(count(scene),bare,`visit ${i+1}`);assert.equal(s.river.isEnabled(false),true);assert.ok(s.old.every(m=>m.isVisible));
 }
 light.dispose();options.disposeLook();scene.dispose();s.engine.dispose();
});
test('away from the water nothing of it is drawn or mirrored; with "물 반사" off no mirror is made',async()=>{
 options.setupLook({store:null,search:''});const s=stage('great-plains',plains,PLAINS),{scene,ctx,light,camera}=s,part=maker('great-plains').create(ctx);await part.ready;const frames=n=>{for(let i=0;i<n;i++){light.update(1/60);part.update(1/60);scene.render();}};
 let passes=0;part.mirror.target.onAfterRenderObservable.add(()=>{passes++;});frames(40);assert.ok(passes>8&&passes<=21,'every second frame or rarer: '+passes);
 camera.target.set(-60,1,-20);camera.computeWorldMatrix(true);frames(30);passes=0;frames(20);assert.equal(part.mesh.isVisible,false);assert.equal(part.bank.mesh.isVisible,false);assert.equal(passes,0);assert.equal(part.wet.mirrorOn,0);
 camera.target.set(80,1,10);options.change('mirror',false);frames(60);passes=0;frames(20);assert.equal(part.mesh.isVisible,true);assert.equal(passes,0);assert.equal(part.wet.mirrorOn,0);options.change('mirror',true);options.setPace('mirror',3);frames(10);passes=0;frames(40);assert.ok(passes>0&&passes<=8,'leanest pace: '+passes);assert.ok(landWet().film>=0);
 part.dispose();light.dispose();options.disposeLook();scene.dispose();s.engine.dispose();
});
test('a device that will not build the new water keeps the old one',async t=>{
 options.setupLook({store:null,search:''});working.textures=false;const said=[],warn=console.warn;console.warn=(...a)=>said.push(a.join(' '));t.after(()=>{working.textures=true;console.warn=warn;});
 const s=stage('witch-cave',createWitchCaveTerrain(),[]),part=maker('witch-cave').create(s.ctx);assert.ok(s.old.every(m=>!m.isVisible));await part.ready;assert.ok(s.old.every(m=>m.isVisible),'the old pools stand again');assert.ok(said.some(l=>l.includes('[look]')));part.show(true);assert.ok(s.old.every(m=>m.isVisible),'and stay');
 part.dispose();s.light.dispose();options.disposeLook();s.scene.dispose();s.engine.dispose();
});
test('in the new land the game\'s old stream is not made; it comes when it is wanted back, and goes with its map',async()=>{
 options.setupLook({store:null,search:''});const s=stage('great-plains',plains,PLAINS),{scene,map,ctx,light}=s;s.river.dispose();const stream=()=>scene.meshes.filter(m=>m.name==='plains-stream').length;
 Object.assign(map,{edition:'moonforest-0.4',look:{},plains:true,gameplayV03:true,plainsDecor:null,isSceneryOff:true});const bare=count(scene);configurePlainsDecor(map);assert.equal(stream(),0,'nothing of the old stream is made');const {river}=map.plainsDecor;assert.equal(river.mesh,null);river.tick(1);river.setPlayer(1,2,0);
 const part=maker('great-plains').create(ctx);await part.ready;assert.equal(stream(),0);assert.ok(part.mesh);part.show(false);assert.equal(stream(),1,'whoever wants the land as it was gets it');assert.equal(river.mesh.isEnabled(false),true);part.show(true);assert.equal(river.mesh.isEnabled(false),false);
 part.dispose();map.plainsDecor.dispose();await new Promise(r=>setTimeout(r,5));scene.render();const now=count(scene);assert.equal(stream(),0);assert.equal(now.meshes,bare.meshes);assert.equal(now.materials,bare.materials);assert.equal(now.textures,bare.textures);
 // the edition before, and the land without the new look: as ever
 for(const change of [{edition:'moonforest-0.3'},{edition:'moonforest-0.4',look:null}]){Object.assign(map,change);configurePlainsDecor(map);assert.equal(stream(),1);map.plainsDecor.dispose();map.plainsDecor=null;}
 light.dispose();options.disposeLook();scene.dispose();s.engine.dispose();
});
test('and in the cave: none of its old water is made; Elena\'s domain still takes the new one away; it comes back when wanted',async()=>{
 options.setupLook({store:null,search:''});const s=stage('witch-cave',createWitchCaveTerrain(),[]),{scene,map,ctx,light}=s;for(const m of s.old)m.dispose();const kept={on:true,made:0,back(){if(!this.made++)for(const n of ['cave-still-water','cave-water-pool-1','cave-waterfall-0']){const m=new Mesh(n,scene);m.material=map.floorMaterial;}}};map.caveAtmosphere={water:kept};
 const old=()=>scene.meshes.filter(m=>/^cave-(still|water)/.test(m.name)),frame=()=>{light.update(1/60);part.update(1/60);scene.render();},part=maker('witch-cave').create(ctx);await part.ready;frame();assert.equal(old().length,0);assert.equal(part.mesh.isEnabled(false),true);
 kept.on=false;frame();assert.equal(part.mesh.isEnabled(false),false,'the domain hides it');kept.on=true;frame();assert.equal(part.mesh.isEnabled(false),true);
 part.show(false);assert.equal(old().length,3);assert.ok(old().every(m=>m.isVisible));assert.equal(part.mesh.isEnabled(false),false);part.show(true);frame();assert.ok(old().every(m=>!m.isVisible));part.dispose();light.dispose();options.disposeLook();scene.dispose();s.engine.dispose();
 const source=readFileSync(new URL('../src/witch-cave-atmosphere.js',import.meta.url),'utf8');assert.ok(source.includes("world.edition==='moonforest-0.4'&&world.look&&lookOn()?caveWaterLater(world):caveWater(world)"));
});
test('the painted wood runs on in the water without steps: no direction is a post away from the ring itself (2026-12-30: blocks of one column each, 1.4 degrees wide)',()=>{
 // a ring as the game makes it: 65 posts, the painting five times round, nearer and farther, higher and lower
 const n=65,TURNS=5,at=i=>{const a=i/(n-1)*Math.PI*2,r=142+9*Math.sin(a*3);return {a,r,top:20+4*Math.cos(a*5),u:i/(n-1)*TURNS};},position=[],uv=[],uv2=[];
 for(let i=0;i<n;i++){const p=at(i);for(const y of [-2,p.top]){position.push(Math.cos(p.a)*p.r,y,Math.sin(p.a)*p.r);uv.push(p.u,y>0?1:0);uv2.push(1,0);}}
 const line=ringLine({getVerticesData:kind=>({position,uv,uv2})[kind]}),texel=(i,c)=>line.data[((i%RING_POSTS+RING_POSTS)%RING_POSTS)*4+c],fract=v=>v-Math.floor(v),apart=(a,b)=>{const d=fract(a-b+.5)-.5;return Math.abs(d);};
 // as wsPost() in the shader does it, and as it was read before
 const post=(a,smooth=true)=>{const x=(a/(Math.PI*2)+.5)*RING_POSTS-.5,i=Math.floor(x),f=x-i;if(!smooth)return [0,1,2].map(c=>texel(Math.round(x),c));const A=[0,1,2].map(c=>texel(i,c)),B=[0,1,2].map(c=>texel(i+1,c));B[2]+=Math.floor(A[2]-B[2]+.5);return A.map((v,c)=>v+(B[c]-v)*f);};
 const true_=a=>{const f=((a<0?a+Math.PI*2:a)/(Math.PI*2))*(n-1),i=Math.min(n-2,Math.floor(f)),t=f-i,A=at(i),B=at(i+1);return [A.r+(B.r-A.r)*t,A.top+(B.top-A.top)*t,A.u+(B.u-A.u)*t];};
 let worst=0,before=0,far=0,jump=0,last=null;for(let k=0;k<20000;k++){const a=(k+.5)/20000*Math.PI*2-Math.PI,want=true_(a),got=post(a),old=post(a,false);worst=Math.max(worst,apart(got[2],want[2]));before=Math.max(before,apart(old[2],want[2]));far=Math.max(far,Math.abs(got[0]-want[0]),Math.abs(got[1]-want[1]));if(last!==null)jump=Math.max(jump,apart(got[2],last));last=got[2];}
 assert.ok(worst<.0015,'place in the painting '+worst);assert.ok(before>.008,'the old way had the fault '+before);assert.ok(far<.12,'distance and height '+far);assert.ok(jump<.0006,'one step '+jump);
 assert.equal(WATER_SKY_GLSL.match(/texture2D\(wsRingMap/g).length,2,'the line is read nowhere else');assert.equal(WATER_SKY_GLSL.match(/=wsPost\(at\)/g).length,2);assert.match(WATER_SKY_GLSL,/b\.z\+=floor\(a\.z-b\.z\+\.5\)/);assert.ok(WATER_SKY_GLSL.includes('*'+RING_POSTS+'.-.5'));
});
