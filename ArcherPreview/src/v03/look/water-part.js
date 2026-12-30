// Water on a running map (worker L4, 2026-12-30): puts the new water in the place of the old one, and takes it off again.
// Lifetime: one visit of one map. Everything made here is in `own` and goes with dispose(); the old water is only hidden and comes back.
// While somebody is on the map, map.wading (water-wade.js) says who stands in water: at(x,z) → {y, deep}, pace(x,z,speed) → how much of one's pace is left, listen(fn) → every step in it. The game and the lab page ask there.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {DEEPEST,NEAR,ribbonMesh,ribbonSteps,streamFinder,threadFinder} from './water-shape.js';
import {createWaterSky} from './water-sky.js';
import {createWaterSurface} from './water-surface.js';
import {RILL,WELL,waterGround,wetOldGround} from './water-ground.js';
import {awayFromRoads,bankSteps,growBank,planBank,planThread} from './water-grow.js';
import {createWaterBank} from './water-bank.js';
import {createWaterMirror,doublesOf,doubleSteps} from './water-mirror.js';
import {createWading,STEPS} from './water-wade.js';
import {createSplash} from './water-splash.js';
import {pieceNow,turn} from './turns.js';

const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,lin=c=>c.map(v=>Math.pow(v,2.2));
// Clear and deep: the two paints of the water before the light of the hour. thick: how quickly it closes over the bed.
const PAINT=Object.freeze({'great-plains':Object.freeze({clear:lin([.47,.58,.41]),deep:lin([.13,.33,.29]),thick:2.5})});
/** Takes the steps of a function* in slices of a few milliseconds, so that nothing stands still while a map arrives. null: what it was for has gone meanwhile. */
export async function slowly(steps,alive,slice=0){for(;;){const from=performance.now(),most=slice||pieceNow();let r;do{r=steps.next();if(r.done)return r.value;}while(performance.now()-from<most);await turn();if(!alive())return null;}}
// Who wades here, and what flies: for the plains' stream and for the forest's thread.
function waders(ctx,keep,find,now,box){
 const {scene,map,options}=ctx,wading=createWading({scene,map,find,now,options}),splash=createSplash({scene,light:ctx.light,wading,options,now,box}),ground=map.terrain,said=scene.metadata??={};
 // map.wading: for the game and the page. scene.metadata.wading: for a figure's own cloth, which knows no map (skirt-legs.js). terrain.waterAt: for the camera, which asks only the ground (outdoor-camera-guard.js).
 map.wading=said.wading=wading;const waterAt=(x,z)=>{const w=wading.at(x,z);return w&&w.deep>.03?w.y:-Infinity;};ground.waterAt=waterAt;
 keep({dispose(){splash.dispose();wading.dispose();if(map.wading===wading)map.wading=null;if(scene.metadata?.wading===wading)scene.metadata.wading=null;if(ground.waterAt===waterAt)delete ground.waterAt;}});return {wading,splash};
}
/** The forest's thread of water: its middle, from how far it is drawn at all, over which metres it comes out of the ground. */
export const THREAD=Object.freeze({x:25,z:-32,seen:66,ends:Object.freeze([34,48])});
export function createWater(ctx){
 const {scene,map,options,weather}=ctx,own=[],keep=x=>(own.push(x),x),engine=scene.getEngine(),heightAt=(x,z)=>map.terrain.heightAt(x,z);
 const wet=waterGround(ctx);own.push({dispose:()=>wet.release()});
 // The ground that wears the text itself (L1) says so; otherwise today's ground gets it as a plugin.
 const worn=ctx.groundWearsWater?null:wetOldGround(map.floorMaterial,wet);if(worn)own.push({dispose(){if(!map.floorMaterial?.isDisposed)worn.off?.();}});
 const free=()=>{for(let i=own.length-1;i>=0;i--)own[i].dispose();own.length=0;},run=wet.run;
 // The water's clock, for everything that moves in it. Set back every ten minutes: the shaders keep their fine steps.
 let time=0,on=true;const now=()=>time,tick=(dt,wading)=>{time+=dt;if(time>600){time-=600;wading?.back(600);}};
 if(!run){
  const well=map.mapId==='village'?wellWater(ctx,wet,keep):null,edge=wet.thread?keep(createWaterBank({scene,light:ctx.light,grown:growBank(planThread(RILL,heightAt),{light:ctx.touch}),runBox:[...wet.box,3],focus:ctx.focus,wet,options,season:ctx.season,ends:THREAD.ends})):null,feet=wet.thread?waders(ctx,keep,threadFinder(RILL,heightAt),now,wet.box):null;
  // The stones and the grass of the thread are drawn within sixty-six metres of its middle; by then they have sunk into the ground (water-bank.js ends).
  return {wet,well,edge,wading:feet?.wading??null,ready:compiled(scene,[well?.mesh,edge?.mesh,feet?.splash.mesh]),season(name){edge?.season(name);},show(v){on=v;worn?.[v?'on':'off']();if(!v){if(well)well.mesh.isVisible=false;if(edge)edge.mesh.isVisible=false;if(feet)feet.splash.mesh.isVisible=false;}},
   update(dt){if(!on)return;tick(dt,feet?.wading);wet.update(dt);well?.update(dt);edge?.update(dt);if(feet){feet.wading.update(dt);feet.splash.update();}const e=scene.activeCamera?.globalPosition;if(edge&&e){const dx=e.x-THREAD.x,dz=e.z-THREAD.z;edge.mesh.isVisible=dx*dx+dz*dz<THREAD.seen**2;}},
   cost:()=>({draws:(well?1:0)+(edge?.mesh.isVisible?1:0)+(feet?.splash.mesh.isVisible?1:0),triangles:(well?24:0)+(edge?.mesh.isVisible?edge.triangles:0)+(feet?.splash.mesh.isVisible?feet.splash.triangles:0),textureMB:.09}),dispose:free};
 }
 // The old stream: hidden while the new one stands, or in the new land not made at all until somebody wants it back (great-plains-decor.js).
 const paint=PAINT[map.mapId],river=map.plainsDecor?.river??null,oldRiver=on=>{if(on)river?.back?.();const m=river?.mesh;if(m&&!m.isDisposed?.())m.setEnabled(on);},find=streamFinder([run],heightAt),{wading,splash}=waders(ctx,keep,find,now,wet.box);
 // What is there already and touches the water: the map's own rocks. What we lay: stones, reeds, sedge, lilies (never on a road or a ford).
 const rocks=(map.placements??[]).filter(p=>p.kind==='rock'&&p.colliderRadius&&!p.background).map(p=>({x:p.x,z:p.z,r:p.colliderRadius*.92}));
 const toWater=(x,z)=>{let d=1e9;for(let i=0;i<run.rows.length;i+=3){const r=run.rows[i],dx=r.x-x,dz=r.z-z,q=dx*dx+dz*dz;if(q<d)d=q;}return Math.sqrt(d)-2.5;};
 // The rings of a step go with the stream, slower at its banks.
 const going={x:0,z:0},drift=(x,z)=>{const w=find(x,z);if(!w)return null;const edge=w.off/Math.max(.5,(w.row.wide[0]+w.row.wide[1])*.5),v=.26*(1-.7*edge*edge);going.x=w.row.tx*v;going.z=w.row.tz*v;return going;};
 // How much water is in sight, how near and how high it stands: asked of every fourth row of the stream.
 const sight={seen:Infinity,at:0,x:0,z:0,near:(x,z)=>toWater(x,z)<5};
 function look(cam){
  const m=cam.getTransformationMatrix().m,e=cam.globalPosition;let best=1e9,at=0;
  for(let i=0;i<run.rows.length;i+=4){const r=run.rows[i],dx=r.x-e.x,dz=r.z-e.z,d=dx*dx+dz*dz;if(d>best)continue;const w=r.x*m[3]+r.y*m[7]+r.z*m[11]+m[15],X=r.x*m[0]+r.y*m[4]+r.z*m[8]+m[12],Y=r.x*m[1]+r.y*m[5]+r.z*m[9]+m[13],k=w+5;if(w<-4||Math.abs(X)>k*1.15||Math.abs(Y)>k*1.4)continue;best=d;at=r.y;}
  sight.seen=best<1e9?Math.sqrt(best):Infinity;sight.at=at;
 }
 let gone=false,whole=false,turned=null,last=0,shown=0;const alive=()=>!gone,body={mesh:null,bank:null,mirror:null,plan:null,triangles:0,textureMB:0};
 // Worked out in slices; until all of it is there the old river stays. Then everything at once.
 async function build(){
  const plan=planBank(run,heightAt,{avoid:awayFromRoads(run,rocks)}),grown=await slowly(bankSteps(plan,{light:ctx.touch}),alive);if(!grown)return;
  const picture=await slowly(ribbonSteps(run,heightAt,{stones:[...plan.stones.filter(o=>o.y+o.r*o.tall>o.level-.01).map(o=>{const k=clamp((o.level-o.y)/(o.r*o.tall),-1,1);return {x:o.x,z:o.z,r:o.r*Math.sqrt(1-k*k)*1.02};}),...rocks]}),alive);if(!picture)return;
  const doubles=await slowly(doubleSteps(doublesOf(map.placements??[],toWater,heightAt)),alive);if(!doubles)return;
  const shape=ribbonMesh(run),sky=keep(createWaterSky({scene,map,far:()=>ctx.far})),{material}=keep(createWaterSurface({scene,light:ctx.light,skin:wet.skin}));
  const shapeMap=keep(new RawTexture(picture.data,picture.width,picture.height,Constants.TEXTUREFORMAT_RGBA,scene,false,false,Texture.BILINEAR_SAMPLINGMODE));shapeMap.name='look-water-stream';shapeMap.wrapU=shapeMap.wrapV=Texture.CLAMP_ADDRESSMODE;material.setTexture('shapeMap',shapeMap);
  const mesh=body.mesh=keep(new Mesh('look-water-stream',scene)),data=new VertexData();data.positions=shape.positions;data.uvs=shape.uvs;data.indices=shape.indices;data.applyToMesh(mesh,false);
  mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.checkCollisions=false;mesh.freezeWorldMatrix();mesh.alphaIndex=-400;mesh.metadata={lookWater:true};mesh.isVisible=false;
  const bank=body.bank=keep(createWaterBank({scene,light:ctx.light,grown,doubles,runBox:wet.box,focus:ctx.focus,wet,options,season:turned??ctx.season,ends:ctx.touch?[26,37]:[54,69]})),mirror=body.mirror=keep(createWaterMirror({scene,engine,map,options,touch:ctx.touch,face:wet}));bank.mesh.isVisible=false;
  body.plan=plan;body.triangles=shape.indices.length/3;body.textureMB=+((picture.data.length+128*128*4*1.33+256*16+512*8)/1048576).toFixed(2);mirror.still.push(bank.mesh);if(bank.twin)mirror.still.push(bank.twin);
  const bound=material.onBindObservable.add(()=>{
   const e=material.getEffect(),cam=scene.activeCamera,way=wet.sunWay,shut=clamp(weather.cloud/.74),night=ctx.sun.night;
   e.setFloat4('clock',time,weather.rain,0,2*Math.tan(cam.fov/2)/Math.max(1,engine.getRenderHeight()));e.setFloat4('sunWay',way.x,way.y,way.z,(1-shut)*(night>.42?.45:.95));
   e.setFloat3('clearColor',paint.clear[0],paint.clear[1],paint.clear[2]);e.setFloat3('deepColor',paint.deep[0],paint.deep[1],paint.deep[2]);
   e.setFloat4('how',options.on('mirror')?1:.55,paint.thick,wet.mirrorOn*(options.on('mirror')?1:0),.03);e.setFloat4('scale',DEEPEST,NEAR,sight.at,0);e.setFloat4('lid',0,0,0,0);e.setFloat4('rain',weather.rain,0,0,0);
   e.setArray4('rings',wading.rings);e.setArray4('legs',wading.legs);e.setArray4('drag',wading.drag);e.setArray4('wakes',wading.wakes);e.setArray4('hem',wading.hem);e.setFloat4('waist',wading.waist[0],wading.waist[1],wading.waist[2],wading.waist[3]);e.setFloat4('stir',wading.stir[0],wading.stir[1],wading.stir[2],wading.stir[3]);e.setFloat4('counts',wading.legCount,wading.wakeCount,wading.hemOn,0);
   e.setTexture('mirrorMap',wet.mirror);e.setMatrix('mirrorView',wet.mirrorView);sky.write(e);
  });own.push({dispose(){material.onBindObservable.remove(bound);}});
  // Asked when the camera of this frame stands (after the game has moved it), so that a cut to the water never shows a frame without it.
  const watch=scene.onBeforeRenderObservable.add(()=>{
   const cam=scene.activeCamera;if(!cam||!on||!whole)return;look(cam);const any=sight.seen<Infinity,e=cam.globalPosition,f=ctx.focus?.();mesh.isVisible=any;shown=any?bank.near(e.z,ctx.touch?38:70):(bank.mesh.isVisible=false,0);sight.x=f?.x??e.x;sight.z=f?.z??e.z;mirror.update(last,sight);last=0;
  });own.push({dispose(){scene.onBeforeRenderObservable.remove(watch);}});
  const ok=await compiled(scene,[mesh,bank.mesh,splash.mesh]);if(gone)return;
  if(!ok){console.warn('[look] the new water could not be built here; the old river stays');oldRiver(true);return;}
  whole=true;part.show(on);
 }
 const part={
  run,find,wet,sight,wading,splash,get mesh(){return body.mesh;},get bank(){return body.bank;},get mirror(){return body.mirror;},get plan(){return body.plan;},
  season(name){turned=name;body.bank?.season(name);},
  // The land as it was, and back: nothing is freed, fetched or built.
  show(v){on=v;worn?.[v?'on':'off']();if(!whole)return;oldRiver(!v);if(!v){body.mesh.isVisible=body.bank.mesh.isVisible=splash.mesh.isVisible=false;body.mirror.rest();}},
  update(dt){if(!on)return;tick(dt,wading);wet.update(dt);wading.update(dt,drift);splash.update();if(!whole)return;body.bank.update(dt);last=dt;},
  cost(){return {draws:whole?(river?.mesh?1:2)+(splash.mesh.isVisible?1:0):0,triangles:whole?body.triangles+shown+(splash.mesh.isVisible?splash.triangles:0):0,textureMB:body.textureMB};},
  dispose(){gone=true;free();const m=river?.mesh;if(m&&!m.isDisposed?.())m.setEnabled(true);},
 };
 part.ready=build().catch(error=>{console.warn('[look] water',error);if(!gone)oldRiver(true);});
 return part;
}
// The dark round of water down in the village's well: sky at its rim, the well's own roof in the middle, now and then a drop off the bucket. Drawn only for whoever stands near enough to look in.
function wellWater(ctx,wet,keep){
 const {scene,map,options,weather}=ctx,engine=scene.getEngine(),{material}=keep(createWaterSurface({scene,light:ctx.light,name:'look-water-well',skin:wet.skin})),sky=keep(createWaterSky({scene,map,far:()=>ctx.far})),n=24,positions=[WELL.x,0,WELL.z],uvs=[.5,.5],indices=[],base=(map.terrain.heightAt(WELL.x,WELL.z)||0)+WELL.y;
 const full=keep(RawTexture.CreateRGBATexture(new Uint8Array([255,255,127,127]),1,1,scene,false,false,Texture.NEAREST_SAMPLINGMODE));full.name='look-water-full';material.setTexture('shapeMap',full);
 for(let k=0;k<=n;k++){const a=k/n*Math.PI*2;positions.push(WELL.x+Math.cos(a)*WELL.r,0,WELL.z+Math.sin(a)*WELL.r);uvs.push(.5,.5);if(k)indices.push(0,k+1,k);}for(let i=1;i<positions.length;i+=3)positions[i]=base;
 const mesh=keep(new Mesh('look-water-well',scene)),data=new VertexData(),rings=new Float32Array(STEPS*4);data.positions=positions;data.uvs=uvs;data.indices=indices;data.applyToMesh(mesh,false);mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();mesh.alphaIndex=-400;mesh.metadata={lookWater:true};
 let time=0,next=2,count=0,at=0;const clear=lin([.20,.30,.27]),deep=lin([.045,.085,.085]);
 const bound=material.onBindObservable.add(()=>{
  const e=material.getEffect(),cam=scene.activeCamera,w=wet.sunWay;e.setFloat4('clock',time,weather.rain,0,2*Math.tan(cam.fov/2)/Math.max(1,engine.getRenderHeight()));e.setFloat4('sunWay',w.x,w.y,w.z,0);e.setFloat3('clearColor',clear[0],clear[1],clear[2]);e.setFloat3('deepColor',deep[0],deep[1],deep[2]);
  e.setFloat4('how',options.on('mirror')?1:.55,6,0,.24);e.setFloat4('scale',DEEPEST,NEAR,-1e3,0);e.setFloat4('lid',WELL.lid[0],base-WELL.y+WELL.lid[1],WELL.lid[2],WELL.lid[3]);e.setFloat4('rain',0,0,0,0);e.setArray4('rings',rings);e.setFloat4('stir',WELL.x,WELL.z,2.2,1);e.setFloat4('counts',0,0,0,0);e.setTexture('mirrorMap',full);e.setMatrix('mirrorView',wet.mirrorView);sky.write(e);
 });keep({dispose(){material.onBindObservable.remove(bound);}});
 return {mesh,update(dt){
  time=(time+dt)%600;const e=scene.activeCamera?.globalPosition;if(e){const dx=e.x-WELL.x,dz=e.z-WELL.z;mesh.isVisible=dx*dx+dz*dz<256&&e.y>base+.55;}
  if((next-=dt)<=0){next=3.5+(count*2.7+time)%4;const o=at*4;rings[o]=WELL.x+.08*Math.sin(time*3);rings[o+1]=WELL.z+.08*Math.cos(time*5);rings[o+2]=time;rings[o+3]=.45;at=(at+1)%STEPS;count++;}
 }};
}
// Resolves when the programs of these meshes are built (behind the picture of an arrival, not at the first sight of water): true, or false when a device will not build one of them (it says so) or a whole minute has not been enough.
// (Until 2026-12-30 it gave up after eight seconds. A graphics chip that sees the game for the first time builds the programs of the whole land one after the other, and the ground alone takes it nine: a slow one would have kept the old river.)
// From then on nobody asks a material again whether it is ready: Babylon would write its list of names anew for every draw.
export function compiled(scene,meshes,most=60000){
 const list=meshes.filter(Boolean),from=performance.now(),refused=m=>{const effect=m.material.getEffect?.();return !!effect?.getCompilationError?.()&&effect.allFallbacksProcessed?.()!==false;};
 return new Promise(done=>{const ask=()=>{if(scene.isDisposed)return done(true);let all=true,no=false;for(const m of list)if(!m.isDisposed()&&!m.material.isReady(m)){all=false;if(refused(m))no=true;}if(all){for(const m of list)if(!m.isDisposed())m.material.freeze();done(true);}else if(no||performance.now()-from>most)done(false);else setTimeout(ask,20);};ask();});
}
