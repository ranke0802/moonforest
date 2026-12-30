// The new ground put on a running map and taken off again (src/v03/look/ground-part.js): the old ground, meadow, tufts and rocks come back as they were, nothing stays behind, the season turns in place,
// a rock that gives way to the eye gives way here too, and a frame of it makes nothing new worth naming.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {InternalTexture} from '@babylonjs/core/Materials/Textures/internalTexture.js';
import '../src/babylon-side-effects.js';
import {change,disposeLook,setLook,setupLook} from '../src/v03/look/options.js';
import {createLook as putOn} from '../src/v03/look/index.js';
import {releaseGroundArt} from '../src/v03/look/ground-art.js';
import ground from '../src/v03/look/ground-index.js';
import {GREAT_FORM} from '../src/v03/look/ground-stones-grow.js';
import {GREAT_LIST,VEIL_LIST} from '../src/v03/look/ground-stones-place.js';
import {mapTerrainFactory} from '../src/map-terrain-factory.js';
import plains from '../src/generated/great-plains-placements.js';
import village from '../src/generated/village-placements.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS} from '../src/village-plains-outskirts.js';
import {vistaGroundData} from '../src/v03/village-plains-vista.js';

// pictures without a browser
class Picture{decode(){return Promise.resolve();}}
globalThis.Image=Picture;const nothing=()=>{};globalThis.document??={addEventListener:nothing,removeEventListener:nothing,createElement:()=>({getContext:()=>({drawImage(){},getImageData:(x,y,w,h)=>{const d=new Uint8ClampedArray(w*h*4);for(let i=0;i<d.length;i++)d[i]=(i*7919>>5)&255;return {data:d};}})})};
globalThis.__lookAsset=name=>name;
// the great rocks' file is read from the disk (where it is part of the state that is tested), any other address is one that does not answer
let rocksFile=null;try{rocksFile=readFileSync(new URL('../src/v03/look/files/ground-rocks.bin',import.meta.url));}catch{/* a state without them */}
globalThis.fetch=async url=>{if(!rocksFile||!/ground-rocks\.bin$/.test(url))throw new TypeError('fetch failed');return {ok:true,arrayBuffer:async()=>rocksFile.buffer.slice(rocksFile.byteOffset,rocksFile.byteOffset+rocksFile.length)};};
// A frame of the game: the look is told the time, then the camera is moved (main.js), then the picture is drawn, and only there it is asked which of the land is in it.
const drawn=scene=>scene.onBeforeRenderObservable.notifyObservers(scene);
function createLook(given){const look=putOn(given),tell=look.update;look.update=dt=>{tell(dt);drawn(given.scene);};return look;}
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};},terrain=mapTerrainFactory('great-plains',true)();
function world(){
 const engine=new NullEngine({renderWidth:900,renderHeight:415,textureSize:256,deterministicLockstep:false,lockstepMaxSteps:1}),scene=new Scene(engine);scene.useRightHandedSystem=true;Object.defineProperty(engine,'webGLVersion',{value:2});
 for(const [make,put,kind] of [['createRawTexture3D','updateRawTexture3D',10],['createRawTexture2DArray','updateRawTexture2DArray',11]]){engine[make]=function(data,w,h,d){const t=new InternalTexture(this,kind);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.depth=d;t.isReady=true;this._internalTexturesCache.push(t);return t;};engine[put]=()=>{};}
 engine.createRawTexture=function(data,w,h){const t=new InternalTexture(this,3);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.isReady=true;this._internalTexturesCache.push(t);return t;};engine.updateRawTexture=()=>{};
 const camera=new ArcRotateCamera('c',1,1.3,6,new Vector3(-60,terrain.heightAt(-60,-20)+1.3,-20),scene);camera.fov=.8;scene.metadata={v03Remaster:{active:true,hour:10,sunTint:[1.06,1.03,.94],shadowTint:[.62,.81,.92],groundShadowTint:[.47,.62,.78],skyNight:0,cloudIntensity:0,rainIntensity:0,fogIntensity:0}};
 const floor=new StandardMaterial('floor',scene),mesh=MeshBuilder.CreateGround('forest-floor',{width:288,height:288,subdivisions:4},scene);mesh.material=floor;
 const near=plains.filter(p=>Math.hypot(p.x+60,p.z+20)<34&&/^(rock-|grass-tuft|tree-01)/.test(p.asset)),records=near.map(placement=>{const root=new TransformNode('r-'+placement.id,scene),m=MeshBuilder.CreateBox((placement.asset==='grass-tuft'?'village-':'')+placement.asset+'-'+placement.id,{},scene);m.parent=root;return {placement,root,meshes:[m]};});
 const old=MeshBuilder.CreateBox('v03-meadow-grass',{},scene),byRoot=new Map(records.map(r=>[r.root,{coverage:1}]));
 const map={mapId:'great-plains',scene,camera,ground:mesh,floorMaterial:floor,placements:plains,villageRenderRecords:records,treeOcclusion:{byRoot},terrain,lighting:{key:{direction:new Vector3(.65,-1,-.45),shadowFrustumSize:56},focus:new Vector3(),shadowsActive:true}};
 return {engine,scene,camera,map,records,old,floor,byRoot};
}
const count=s=>({meshes:s.meshes.length,materials:s.materials.length,textures:s.textures.length,nodes:s.transformNodes.length,geometries:s.geometries.length});
const seen=w=>w.scene.meshes.map(m=>[m.name,m.isVisible,m.layerMask,m.material?.name]);

test('four times on and off: the land is as it was, and nothing of the new one is left',async()=>{
 setupLook({store:store(),search:''});const w=world(),{engine,scene,camera,map,records,old,floor}=w,bare=count(scene),was=seen(w);
 for(let i=0;i<4;i++){
  const look=createLook({scene,engine,camera,map,touch:true,parts:ground,focus:()=>({x:-60,y:terrain.heightAt(-60,-20),z:-20})});look.mapChanged();const part=look.parts[0].part;look.update(.016);assert.equal(map.ground.material,floor,'until everything is there the old ground stays');
  await part.ready;for(let k=0;k<4;k++)look.update(.016);assert.equal(map.ground.material.name,'look-ground');assert.ok(['look-meadow','look-flowers','look-stones'].every(n=>scene.getMaterialByName(n).uniqueId<map.ground.material.uniqueId),'grass and stones are drawn before the ground they hide');assert.equal(old.isVisible,false);assert.equal(map.lookMeadow,true);
  const rocks=records.filter(r=>r.placement.asset.startsWith('rock-')),tufts=records.filter(r=>r.placement.asset==='grass-tuft'),trees=records.filter(r=>r.placement.asset.startsWith('tree'));assert.ok(rocks.length>3);assert.ok(rocks.every(r=>r.meshes[0].layerMask===0&&r.meshes[0].isVisible),'old rocks still throw their shadow, but are not drawn');assert.ok(tufts.every(r=>!r.meshes[0].isVisible));assert.ok(trees.every(r=>r.meshes[0].isVisible&&r.meshes[0].layerMask!==0),'trees are somebody else\'s');
  const cost=part.cost();assert.ok(cost.draws>=5&&cost.draws<=9,JSON.stringify(cost));assert.ok(cost.grass.triangles<145000&&cost.triangles<175000&&cost.triangles>20000,JSON.stringify(cost));assert.ok(cost.textureMB<16);
  look.dispose();assert.deepEqual(seen(w),was);releaseGroundArt(scene);assert.deepEqual(count(scene),bare,'round '+i);assert.equal(map.lookMeadow,false);assert.equal(map.lookClear,undefined);
 }
 await new Promise(r=>setTimeout(r,10));disposeLook();scene.dispose();engine.dispose();
});
test('taken off while it is still being worked out: nothing comes later',async()=>{
 setupLook({store:store(),search:''});const w=world(),{engine,scene,camera,map}=w,bare=count(scene);for(const wait of [5,60,400,700,900,1100]){const look=createLook({scene,engine,camera,map,touch:true,parts:ground});look.mapChanged();const {ready}=look.parts[0].part;await new Promise(r=>setTimeout(r,wait));look.dispose();await ready;await new Promise(r=>setTimeout(r,60));releaseGroundArt(scene);assert.deepEqual(count(scene),bare,'after '+wait+' ms');}disposeLook();engine.dispose();
});
test('the whole look off and on, the season, a rock before the eye, a phone that gets warm',async()=>{
 setupLook({store:store(),search:''});const w=world(),{engine,scene,camera,map,records,floor}=w,at={x:-60,y:terrain.heightAt(-60,-20),z:-20};let season='summer';const look=createLook({scene,engine,camera,map,touch:true,parts:ground,season:()=>season,focus:()=>at});look.mapChanged();const {part}=look.parts[0];await part.ready;for(let k=0;k<4;k++)look.update(.016);const worn=count(scene);
 setLook(false);assert.equal(map.ground.material,floor);assert.equal(map.lookMeadow,false);assert.ok(scene.meshes.filter(m=>m.name.startsWith('look-meadow')||m.name.startsWith('look-stones')||m.name.startsWith('look-flowers')).every(m=>!m.isEnabled(false)));assert.ok(records.every(r=>r.meshes[0].layerMask!==0&&r.meshes[0].isVisible));look.update(.016);assert.deepEqual(count(scene),worn);
 setLook(true);look.update(.016);assert.equal(map.ground.material.name,'look-ground');assert.ok(scene.getMeshByName('look-meadow-0').isEnabled(false));assert.equal(part.rocks.parts.length,await part.art.rocks?8:4,'stones, and great rocks if their file has come');
 // a told scene cuts to another place after the look was told the time: its first picture has the meadow of that place
 {const [x,y,z]=camera.position.asArray(),target=camera.target.clone(),near=(X,Z)=>{const {list}=part.meadow.parts[0],{half}=part.site;let d=1e9;for(let i=0;i<list.pieces*list.piece;i++){const w=list.numbers[list.at+i];if(w!==0xffffffff)d=Math.min(d,Math.hypot((w&255)*2+1-half-X,(w>>>8&255)*2+1-half-Z));}return d;};assert.ok(near(x,z)<8);
 const h=terrain.heightAt(-14,34);camera.setTarget(new Vector3(-14,h+1.2,34));camera.setPosition(new Vector3(-18,h+2,31));assert.ok(near(-18,31)>20);drawn(scene);assert.ok(near(-18,31)<8,'the squares of the place that is shown: '+near(-18,31));camera.setTarget(target);camera.setPosition(new Vector3(x,y,z));look.update(.016);}
 const before=part.tone.ramp.slice(),turf=before[4];season='autumn';look.turn();for(let i=0;i<4;i++)look.update(.4);assert.ok(part.tone.ramp[4]>turf,'on its way');for(let i=0;i<6;i++)look.update(.4);const list=part.meadow.material._vectors4Arrays?.lgRamp??null;if(list)assert.ok(Math.abs(list[4]-part.tone.ramp[4])<1e-6,'the meadow has the new colours');assert.deepEqual(count(scene),worn,'nothing is built for it');
 const veil=look.ctx.rockVeil,ids=part.rocks.stones.ids,rock=records.find(r=>r.placement.asset.startsWith('rock-')&&part.rocks.stones.rows[ids.indexOf(r.placement.id)*12+5]>1),row=ids.indexOf(rock.placement.id)*12+10;assert.ok(veil.share.length>=100,'the rule knows the rocks');
 // the eye just behind the rock, the hero before it: it becomes a glaze within a quarter of a second, and comes back
 const {x,z}=rock.placement,y=part.rocks.stones.rows[row-9],eye=camera.globalPosition.clone();at.x=x+3.4;at.y=y;at.z=z;camera.setPosition(new Vector3(x-3.6,y+.9,z));camera.setTarget(new Vector3(x+3.4,y+1.0,z));camera.getViewMatrix(true);for(let i=0;i<30;i++)look.update(.03);
 assert.ok(part.rocks.stones.rows[row]<.3,'a rock before her: '+part.rocks.stones.rows[row]);assert.equal(part.rocks.parts[part.rocks.stones.rows[row-3]>=GREAT_FORM?GREAT_LIST+VEIL_LIST:VEIL_LIST].isEnabled(false),true);at.x=-60;at.y=terrain.heightAt(-60,-20);at.z=-20;camera.setTarget(new Vector3(-60,at.y+1.3,-20));camera.setPosition(eye);camera.getViewMatrix(true);for(let i=0;i<40;i++)look.update(.03);assert.equal(part.rocks.stones.rows[row],1);
 rock.destructionHidden=true;look.update(.6);look.update(.6);assert.equal(part.rocks.stones.rows[row],0);rock.destructionHidden=false;look.update(.6);look.update(.6);assert.equal(part.rocks.stones.rows[row],1);
 const full=part.meadow.cost().triangles;look.ctx.options.setPace('ao',3);look.update(.016);const first=part.meadow.cost().triangles;assert.ok(first>full*.93,'it is drawn in slowly');for(let i=0;i<60;i++)look.update(.03);const lean=part.meadow.cost().triangles;assert.ok(lean<full*.72&&lean>full*.25,`${full} → ${lean}`);look.ctx.options.setPace('ao',0);for(let i=0;i<60;i++)look.update(.03);assert.equal(part.meadow.cost().triangles,full);
 for(const id of ['noise','normal','rough','ao','scatter']){change(id,false);look.update(.016);}assert.deepEqual([...part.tone.on],[0,0,0,0]);for(const id of ['noise','normal','rough','ao','scatter'])change(id,true);look.update(.016);assert.deepEqual([...part.tone.on],[1,1,1,1]);
 const grown=()=>scene.meshes.filter(m=>/^look-(meadow|stones|flowers)/.test(m.name)&&m.isEnabled(false)).length,standing=grown();assert.ok(standing>3);map.elenaDomainActive=true;look.update(.016);assert.equal(grown(),0,'no grass in the domain');look.update(.3);assert.equal(grown(),0);map.elenaDomainActive=false;look.update(.016);assert.equal(grown(),standing);
 look.dispose();disposeLook();engine.dispose();
});
test('a frame of it is cheap, walking and turning',async()=>{
 setupLook({store:store(),search:''});const {engine,scene,camera,map}=world(),at={x:-60,y:0,z:-20},look=createLook({scene,engine,camera,map,touch:true,parts:ground,focus:()=>at});look.mapChanged();const {part}=look.parts[0];await part.ready;
 const walk=()=>{at.x+=.10;if(at.x>60)at.x=-60;at.y=terrain.heightAt(at.x,at.z);camera.target.copyFromFloats(at.x,at.y+1.3,at.z);camera.alpha+=.006;camera.getViewMatrix(true);};for(let i=0;i<4000;i++){walk();part.update(.016);drawn(scene);}
 let best=1e9;for(let r=0;r<10;r++){const t=performance.now();for(let i=0;i<120;i++){walk();part.update(.016);drawn(scene);}best=Math.min(best,(performance.now()-t)/120);}console.log('the ground\'s update, running: '+best.toFixed(3)+' ms');assert.ok(best<.6,best+' ms');
 if(globalThis.gc){const made=fn=>{let best=1e9;for(let r=0;r<4;r++){gc();const a=process.memoryUsage().heapUsed;for(let i=0;i<1500;i++)fn();best=Math.min(best,(process.memoryUsage().heapUsed-a)/1500);}return best;},bare=Math.max(0,made(walk)),all=made(()=>{walk();part.update(.016);drawn(scene);});console.log(`made in a frame: ${(all-bare).toFixed(0)} bytes (the walk itself ${bare.toFixed(0)})`);assert.ok(all-bare<1200);}
 look.dispose();disposeLook();engine.dispose();
});
test('a painted ground that does not come: the old land after all, and nothing of the new one is left',async()=>{
 setupLook({store:store(),search:''});const w=world(),{engine,scene,camera,map,floor}=w,bare=count(scene),was=seen(w),decode=Picture.prototype.decode,warn=console.warn;let asked=0,woken=0;map.oldGround=async()=>{asked++;};map.oldMeadow=()=>{woken++;};
 try{
  releaseGroundArt(scene);Picture.prototype.decode=()=>Promise.reject(new Error('offline'));console.warn=()=>{};const look=createLook({scene,engine,camera,map,touch:true,parts:ground});look.mapChanged();const part=look.parts[0].part;await part.ready;
  assert.equal(asked,1);assert.equal(woken,1);assert.equal(map.ground.material,floor);look.update(.016);look.update(.016);assert.deepEqual(part.cost().shown,false);look.dispose();assert.deepEqual(seen(w),was);releaseGroundArt(scene);assert.deepEqual(count(scene),bare);
 }finally{Picture.prototype.decode=decode;console.warn=warn;disposeLook();scene.dispose();engine.dispose();}
});
test('something is moved by hand while one stands there: the land is laid once more round it',async()=>{
 setupLook({store:store(),search:''});const w=world(),{engine,scene,camera,map}=w,look=createLook({scene,engine,camera,map,touch:true,parts:ground,focus:()=>({x:-60,y:0,z:-20})});look.mapChanged();const {part}=look.parts[0],first=part.ready;await first;look.update(.016);const whole=count(scene),id=part.rocks.stones.ids[3],row=()=>{const i=part.rocks.stones.ids.indexOf(id)*12,r=part.rocks.stones.rows;return [r[i],r[i+1],r[i+2]];},before=row();
 map.placementOverlay={instances:[{instanceId:id,sourceInstanceId:id,assetId:'rock-01-mossy-boulder',transform:{position:[before[0]+4,1.5,before[2]-3],rotation:[0,0,0,1],scale:1.2},attachment:{offset:-.025}}],removedBaseIds:[]};
 look.update(.016);assert.notEqual(part.ready,first);await part.ready;look.update(.016);const after=row();assert.ok(Math.abs(after[0]-before[0]-4)<1e-3&&Math.abs(after[1]-1.475)<1e-3&&Math.abs(after[2]-before[2]+3)<1e-3,after.join(' '));assert.equal(map.ground.material.name,'look-ground');assert.deepEqual(count(scene),whole,'laid again, not laid twice');
 const again=part.ready;for(let i=0;i<5;i++)look.update(.016);assert.equal(part.ready,again,'once');look.dispose();disposeLook();scene.dispose();engine.dispose();
});
test('the plains before the village\'s gate wear the new ground and its meadow when one arrives, or as soon as they are there',async()=>{
 const net=readFileSync(new URL('../src/v03/art/village-plains-vista-ground.bin',import.meta.url));await vistaGroundData(async()=>net.buffer.slice(net.byteOffset,net.byteOffset+net.length));
 for(const early of [true,false]){
  setupLook({store:store(),search:''});const w=world(),{engine,scene,camera,map}=w,bare=count(scene),land=mapTerrainFactory('village',true)();Object.assign(map,{mapId:'village',terrain:land,placements:settlementPlacements('village',[...village,...VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS]),villageRenderRecords:[]});
  camera.setTarget(new Vector3(.5,land.heightAt(.5,66)+1.3,66));camera.alpha=-Math.PI/2;camera.radius=5;camera.beta=1.36;let copy=null;const plain=new StandardMaterial('plain',scene),piece=()=>{const mesh=MeshBuilder.CreateGround('village-plains-outskirts-ground',{width:128,height:64,subdivisions:2},scene);mesh.position.z=111;mesh.material=plain;mesh.metadata={villageOutskirtsGround:true};if(early)return mesh;
   // as the village's models come (static-map-instances.js): an instance without a mark, its source out of the scene's list
   copy=mesh.createInstance('village-plains-outskirts-root-ground');copy.position.copyFrom(mesh.position);scene.removeMesh(mesh);return mesh;};
  let mesh=early?piece():null;const look=createLook({scene,engine,camera,map,touch:true,parts:ground,focus:()=>({x:.5,y:0,z:66})});look.mapChanged();const {part}=look.parts[0];await part.ready;
  if(!early){assert.equal(part.vista,null);look.update(.016);mesh=piece();for(let i=0;i<400&&!part.vista?.shown;i++){look.update(.016);await new Promise(r=>setTimeout(r,4));}}
  assert.ok(part.vista?.shown,early?'it is there when the arrival is over':'it came by itself');assert.equal(mesh.material.name,'look-ground-vista');for(let i=0;i<3;i++)look.update(.016);const {beyond}=part.cost();assert.ok(beyond.triangles>8000&&beyond.draws<=3,JSON.stringify(beyond));
  setLook(false);assert.equal(mesh.material,plain);assert.ok(scene.meshes.filter(m=>m.name.startsWith('look-meadow-beyond-')).every(m=>!m.isEnabled(false)));setLook(true);assert.equal(mesh.material.name,'look-ground-vista');
  // the piece goes (the village's models are taken down before the map): nothing holds it
  copy?.dispose();mesh.dispose();plain.dispose();for(let i=0;i<14;i++)look.update(.016);assert.equal(part.vista,null);look.dispose();releaseGroundArt(scene);assert.deepEqual(count(scene),bare);disposeLook();scene.dispose();engine.dispose();
 }
});
