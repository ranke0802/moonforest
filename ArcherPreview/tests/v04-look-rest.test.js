// While lens and people stand where they stood the parts of the new land are asked less often (look/index.js moved(), rests). Two worlds go through the same three quarters of a minute, one with that rule and one without it:
// which trees and rocks give way, what the last pass is told and what meadow, stones and clearings are given is the same in every picture; what comes from outside while one stands is seen at once, or within three pictures.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {InternalTexture} from '@babylonjs/core/Materials/Textures/internalTexture.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import '../src/babylon-side-effects.js';
import {change,disposeLook,setupLook} from '../src/v03/look/options.js';
import {createLook} from '../src/v03/look/index.js';
import ground from '../src/v03/look/ground-index.js';
import {releaseGroundArt} from '../src/v03/look/ground-art.js';
import {mapTerrainFactory} from '../src/map-terrain-factory.js';
import plains from '../src/generated/great-plains-placements.js';

class Picture{decode(){return Promise.resolve();}}
globalThis.Image=Picture;const nothing=()=>{};globalThis.document??={addEventListener:nothing,removeEventListener:nothing,createElement:()=>({getContext:()=>({drawImage(){},getImageData:(x,y,w,h)=>{const d=new Uint8ClampedArray(w*h*4);for(let i=0;i<d.length;i++)d[i]=(i*7919>>5)&255;return {data:d};}})})};
globalThis.__lookAsset=name=>name;const rocksFile=readFileSync(new URL('../src/v03/look/files/ground-rocks.bin',import.meta.url));
globalThis.fetch=async url=>{if(!/ground-rocks\.bin$/.test(url))throw new TypeError('fetch failed');return {ok:true,arrayBuffer:async()=>rocksFile.buffer.slice(rocksFile.byteOffset,rocksFile.byteOffset+rocksFile.length)};};
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};},terrain=mapTerrainFactory('great-plains',true)(),X=-60,Z=-20;

/** One world with the look on it. asked: how often each of two parts was told the time, and how much time in all. */
async function world(still){
 const engine=new NullEngine({renderWidth:900,renderHeight:415,textureSize:256,deterministicLockstep:false,lockstepMaxSteps:1}),scene=new Scene(engine);scene.useRightHandedSystem=true;Object.defineProperty(engine,'webGLVersion',{value:2});
 for(const [make,put,kind] of [['createRawTexture3D','updateRawTexture3D',10],['createRawTexture2DArray','updateRawTexture2DArray',11]]){engine[make]=function(data,w,h,d){const t=new InternalTexture(this,kind);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.depth=d;t.isReady=true;this._internalTexturesCache.push(t);return t;};engine[put]=()=>{};}
 engine.createRawTexture=function(data,w,h){const t=new InternalTexture(this,3);t.width=t.baseWidth=w;t.height=t.baseHeight=h;t.isReady=true;this._internalTexturesCache.push(t);return t;};engine.updateRawTexture=()=>{};
 const camera=new ArcRotateCamera('c',1,1.3,6,new Vector3(X,terrain.heightAt(X,Z)+1.3,Z),scene);camera.fov=.8;scene.activeCamera=camera;
 const weather={active:true,hour:10,sunTint:[1.06,1.03,.94],shadowTint:[.62,.81,.92],groundShadowTint:[.47,.62,.78],skyNight:0,cloudIntensity:0,rainIntensity:0,fogIntensity:0};scene.metadata={v03Remaster:weather};
 const floor=new StandardMaterial('floor',scene),mesh=MeshBuilder.CreateGround('forest-floor',{width:288,height:288,subdivisions:4},scene);mesh.material=floor;
 const near=plains.filter(p=>Math.hypot(p.x-X,p.z-Z)<34&&/^rock-/.test(p.asset)),records=near.map(placement=>{const root=new TransformNode('r-'+placement.id,scene),m=MeshBuilder.CreateBox(placement.asset+'-'+placement.id,{},scene);m.parent=root;return {placement,root,meshes:[m]};});
 const map={mapId:'great-plains',scene,camera,ground:mesh,floorMaterial:floor,placements:plains,villageRenderRecords:records,treeOcclusion:{byRoot:new Map()},terrain,lighting:{key:{direction:new Vector3(.65,-1,-.45),shadowFrustumSize:56},focus:new Vector3(),shadowsActive:true}};
 const at={x:X,y:terrain.heightAt(X,Z),z:Z},people={partner:null,foe:null},asked={calm:0,busy:0,calmTime:0,busyTime:0};
 const parts=[...ground,{name:'calm',create:()=>({calm:true,update(dt){asked.calm++;asked.calmTime+=dt;},dispose(){}})},{name:'busy',create:()=>({calm:false,update(dt){asked.busy++;asked.busyTime+=dt;},dispose(){}})}];
 const look=createLook({scene,engine,camera,map,touch:true,parts,focus:()=>at,partner:()=>people.partner,foe:()=>people.foe});look.still=still;look.mapChanged();const {part}=look.parts[0];await part.ready;
 // twelve trees about her way: some before the lens, some beside it (sky-veil.js: x, y, z, stem, crown, its foot, its top, kind)
 const trees=new Float64Array(12*8);for(let i=0;i<12;i++){const a=i*2.4,r=2.2+i*.75,x=X+Math.cos(a)*r,z=Z+Math.sin(a)*r;trees.set([x,terrain.heightAt(x,z),z,.16,1.5+.1*i,1.2,5.5,i%4===3?1:0],i*8);}look.ctx.veil.trees(trees,12);
 const picture=()=>{look.update(1/60);camera.target.copyFromFloats(at.x,at.y+1.3,at.z);camera.getViewMatrix(true);scene.onBeforeRenderObservable.notifyObservers(scene);};
 return {engine,scene,camera,map,records,weather,at,people,asked,look,part,picture,dispose(){look.dispose();releaseGroundArt(scene);scene.dispose();engine.dispose();}};
}
/** What the picture gets of it. */
function given(w){
 const {veil,rockVeil}=w.look.ctx,n=w.look.final?.numbers,{part}=w,v=part.meadow.material._vectors4;
 return {trees:[...veil.share.subarray(0,12)],rocks:Array.from(rockVeil.share).reduce((a,b)=>a+b,0),stones:part.rocks.stones.ids.map((_,i)=>part.rocks.stones.rows[i*12+10]),laid:[...part.meadow.parts,...part.bloom.parts].map(p=>p.laid),counts:part.rocks.cost().stones,on:[...part.tone.on],clear:part.clear.count,low:part.clear.numbers.slice(0,4),hero:[v.lgHero.x,v.lgHero.y,v.lgHero.z],ramp:part.tone.ramp[4],
  pass:n?[...n.share,...n.turn,...n.going,...n.hero,...n.sunAt,...n.rays]:[]};
}
const off=(a,b)=>{let most=0;for(let i=0;i<Math.max(a.length,b.length);i++)most=Math.max(most,Math.abs((a[i]??1e9)-(b[i]??1e9)));return most;};

test('two worlds, one of which is asked less while nothing moves: the same trees, rocks, blades and numbers in every picture',async t=>{
 setupLook({store:store(),search:''});const lean=await world(true),full=await world(false),both=[lean,full];t.after(()=>{for(const w of both)w.dispose();disposeLook();});
 // [pictures, what happens in each of them, pictures after which what came from outside must be seen]
 const walk=(w,k)=>{w.at.x+=.09*Math.cos(k*.02);w.at.z+=.09*Math.sin(k*.02);w.at.y=terrain.heightAt(w.at.x,w.at.z);},stand=()=>{};
 const SCRIPT=[
  ['she walks',60,walk],['she stands',150,stand],['the lens goes round her',70,w=>{w.camera.alpha+=.035;}],['she stands again',160,stand],['the lens comes near',30,w=>{w.camera.radius-=.06;}],['she stands and looks',160,stand],
  ['somebody talks to her',90,(w,k)=>{if(k===0)w.people.partner={x:w.at.x+2.1,z:w.at.z+.4};}],['he goes',90,(w,k)=>{if(k===0)w.people.partner=null;}],['a foe walks up',90,(w,k)=>{w.people.foe={x:w.at.x+7-k*.05,y:w.at.y,z:w.at.z-3,tall:1.2};}],['he stands there',120,stand],['he is gone',90,(w,k)=>{if(k===0)w.people.foe=null;}],
  ['a blow is announced on the ground',50,w=>w.part.clear.ask(w.at.x+1.5,w.at.z,1.2,.1)],['it is over',90,stand],
  ['she goes one step',4,(w)=>{w.at.x+=.05;}],['and stands',120,stand],
  ['a switch is turned',30,(w,k)=>{if(k===0&&w===full)change('normal',false);}],['and back',60,(w,k)=>{if(k===0&&w===full)change('normal',true);}],
  ['it begins to rain',60,(w,k)=>{w.weather.rainIntensity=Math.min(1,k/40);}],['it rains',120,stand],
 ];
 let rested=0,pictures=0;const late=[];
 for(const [name,length,act] of SCRIPT)for(let k=0;k<length;k++){
  for(const w of both)act(w,k);for(const w of both)w.picture();pictures++;if(lean.look.rest>12)rested++;const a=given(lean),b=given(full),where=`${name}, picture ${k}`;
  assert.equal(off(a.trees,b.trees),0,where+': trees that give way');assert.equal(a.rocks,b.rocks,where+': rocks that give way');assert.deepEqual(a.laid,b.laid,where+': squares of the meadow');assert.deepEqual(a.counts,b.counts,where+': stones');assert.deepEqual(a.on,b.on,where+': switches');
  assert.ok(off(a.hero,b.hero)<=.0201,where+': who presses the grass aside');assert.ok(off(a.pass,b.pass)<.004,where+': the last pass '+off(a.pass,b.pass));assert.ok(off(a.stones,b.stones)<1e-6,where+': the glaze of the rocks');assert.equal(a.clear,b.clear,where+': clearings');
  if(off(a.low,b.low)>1e-6)late.push(where);
 }
 assert.deepEqual(late,[],'the grass bends down before a blow as fast as ever');
 assert.equal(full.look.rest,0);assert.ok(rested>pictures*.5,rested+' of '+pictures);assert.equal(full.asked.calm,full.asked.busy);
 // who has nothing under way is asked in every fourth picture while nothing moves, and is told the whole time all the same; who has, in every one
 assert.equal(lean.asked.busy,full.asked.busy);const saved=full.asked.calm-lean.asked.calm;assert.ok(saved>rested*.72&&saved<rested*.77,`${saved} of ${rested}`);assert.ok(Math.abs(lean.asked.calmTime-full.asked.calmTime)<.051);
 t.diagnostic(`${pictures} pictures, in ${rested} of them nothing moved; a calm part was asked ${lean.asked.calm} times instead of ${full.asked.calm}`);
});

test('what comes from outside while one stands there is seen: a rock that goes, the domain, a phone that is turned',async t=>{
 setupLook({store:store(),search:''});const w=await world(true);t.after(()=>{w.dispose();disposeLook();});const {look,part,map,picture}=w;for(let i=0;i<60;i++)picture();assert.ok(look.rest>12&&part.calm,'nothing is under way');
 const rows=part.rocks.stones.rows,ids=part.rocks.stones.ids,rock=w.records.find(r=>ids.includes(r.placement.id)),row=ids.indexOf(rock.placement.id)*12+10;assert.equal(rows[row],1);
 rock.destructionHidden=true;let n=0;while(rows[row]!==0&&n<60){picture();n++;}assert.ok(n<=34,`a rock that is struck away is gone after ${n} pictures (asked twice a second, as before)`);
 const grown=()=>w.scene.meshes.filter(m=>/^look-(meadow|stones|flowers)/.test(m.name)&&m.isEnabled(false)).length,standing=grown();assert.ok(standing>3);
 for(let i=0;i<30;i++)picture();map.elenaDomainActive=true;picture();assert.equal(grown(),0,'no grass in her domain, from the first picture on');map.elenaDomainActive=false;picture();assert.equal(grown(),standing);
 for(let i=0;i<30;i++)picture();assert.ok(look.rest>12);const h=part.meadow.law.full;w.engine._renderHeight=900;w.engine.setSize?.(415,900,true);if(w.engine.getRenderHeight()!==415){picture();assert.notEqual(part.meadow.law.full,h,'held upright the blades reach as far as they should in that very picture');}
 for(let i=0;i<30;i++)picture();look.mapChanged();assert.equal(look.rest,0,'another map: asked anew');
});
