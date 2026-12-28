// Nothing hangs over the whole picture while the one who is played stands in the open (user 2026-12-28, on the plains' village road).
// The real models at their real places: what the lens sees is counted with sight lines over the frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import '@babylonjs/core/Meshes/instancedMesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {LENS_NEAR,LENS_RAYS,lensDepth,lensRayEnd,readLens} from '../src/crown-share.js';
import {TreeOcclusion,NEAR_LENS_ASSETS,prepareTreeOcclusion,viewRole} from '../src/tree-occlusion.js';
import {TreeViewSurface} from '../src/tree-view-surface.js';
import {givesWay} from '../src/village-streamed-environment.js';
import {createVillageTransform} from '../src/village-transform.js';
import {createGreatPlainsV03Terrain} from '../src/great-plains-terrain.js';
import {prepareFixedLayouts,plainsPlacements,villagePlacements} from '../src/fixed-layouts.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';

const assets=name=>JSON.parse(readFileSync(new URL('../public/assets/'+name+'.json',import.meta.url))).assets;
const PLAINS=assets('great-plains'),VILLAGE=assets('village'),WIDE=1.92,BODY={headHeight:1.35,chestHeight:.77};
const TYPES={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
async function model(asset,scene){
 const config=PLAINS[asset]??VILLAGE[asset],read=await readRuntimeGltf(new URL('../public/assets/'+config.lods.find(l=>l.level===0).model,import.meta.url)),gltf=read.gltf??read,positions=[],indices=[];
 const values=index=>{const a=gltf.accessors[index],view=gltf.bufferViews[a.bufferView],Type=TYPES[a.componentType],n=a.type==='VEC3'?3:1,stride=view.byteStride??n*Type.BYTES_PER_ELEMENT,bytes=read.files.get(gltf.buffers[view.buffer].uri).data,out=[];
  for(let k=0;k<a.count;k++){const at=bytes.byteOffset+(view.byteOffset??0)+(a.byteOffset??0)+k*stride;out.push(...new Type(bytes.buffer.slice(at,at+n*Type.BYTES_PER_ELEMENT)));}return out;};
 for(const {primitives} of gltf.meshes)for(const p of primitives){const base=positions.length/3;positions.push(...values(p.attributes.POSITION));indices.push(...values(p.indices).map(i=>i+base));}
 const mesh=new Mesh(asset,scene),data=new VertexData();data.positions=positions;data.indices=indices;data.applyToMesh(mesh);prepareTreeOcclusion([mesh]);return mesh;
}
async function stage(t,placements,world={}){
 const engine=new NullEngine({renderWidth:1920,renderHeight:1000}),scene=new Scene(engine);scene.useRightHandedSystem=true;t.after(()=>{scene.dispose();engine.dispose();});
 world={scene,terrain:{heightAt:()=>0},gameplayV03:true,mapId:'great-plains',plains:true,...world};
 const models=new Map(),surfaces=new Map(),rows=[];
 for(const p of placements){
  const config=PLAINS[p.asset]??VILLAGE[p.asset];if(!models.has(p.asset)){models.set(p.asset,await model(p.asset,scene));surfaces.set(p.asset,new TreeViewSurface(models.get(p.asset)));}
  const {root,facing}=createVillageTransform(world,p,config),mesh=models.get(p.asset).createInstance(p.id);mesh.parent=facing;mesh.computeWorldMatrix(true);root.metadata=viewRole(world,p.kind,config.category,p.asset);
  rows.push({root,mesh,placement:p,config,surface:surfaces.get(p.asset),inverse:mesh.getWorldMatrix().clone().invert(),box:mesh.getBoundingInfo().boundingBox});
 }
 const camera=new ArcRotateCamera('eye',0,1,5,Vector3.Zero(),scene);camera.fov=.65;camera.minZ=.05;camera.lowerRadiusLimit=null;scene.activeCamera=camera;
 const occlusion=new TreeOcclusion(rows.filter(row=>givesWay(world,row.placement,row.config)).map(row=>row.root),{crownCoverage:0,viewCoverage:0});
 const s={world,scene,rows,camera,occlusion,player:new Vector3(),lens:null,
  look(x,z,alpha,beta,radius,lift=1.35){const y=world.terrain.heightAt(x,z);s.player.set(x,y,z);camera.alpha=alpha;camera.beta=beta;camera.radius=radius;camera.setTarget(new Vector3(x,y+lift,z),false,false,true);camera.computeWorldMatrix(true);camera.getViewMatrix(true);s.lens=readLens(camera,WIDE,{});return s;},
  // The eye itself at a place, looking at another one, her at a third.
  eye(from,to,her){camera.setTarget(Vector3.FromArray(to),false,false,true);camera.setPosition(Vector3.FromArray(from));camera.computeWorldMatrix(true);camera.getViewMatrix(true);s.player.copyFrom(Vector3.FromArray(her));s.lens=readLens(camera,WIDE,{});return s;},
  run(seconds=1,lens=s.lens,whole=false){for(let i=0;i<Math.round(seconds*20);i++)occlusion.update(camera.globalPosition,s.player,.05,BODY,whole,lens);return s;},
  coverage:id=>rows.find(row=>row.placement.id===id).mesh.instancedBuffers.treeCoverage,
  // The share of the picture under scenery nearer than she is.
  covered(all=false){
   const {m,side,tan,aspect}=s.lens,e=camera.globalPosition,far=camera.radius,from=new Vector3(),to=new Vector3(),a=new Vector3(),b=new Vector3();let hits=0;
   for(let i=0;i<11;i++)for(let j=0;j<7;j++){
    const u=((i+.5)/11*2-1)*tan*aspect,v=((j+.5)/7*2-1)*tan;to.set(e.x+(m[0]*u+m[1]*v+m[2]*side)*far,e.y+(m[4]*u+m[5]*v+m[6]*side)*far,e.z+(m[8]*u+m[9]*v+m[10]*side)*far);from.copyFrom(e);
    if(rows.some(row=>(all||row.mesh.instancedBuffers.treeCoverage>0)&&row.surface.intersects(Vector3.TransformCoordinatesToRef(from,row.inverse,a),Vector3.TransformCoordinatesToRef(to,row.inverse,b))))hits++;
   }
   return hits/77;
  }};
 return s;
}
const single=(asset,scale=1,more={})=>({id:asset,asset,kind:asset.startsWith('tree')||asset.startsWith('forest-01')?'tree':asset==='bush'?'shrub':asset.startsWith('rock')?'rock':'prop',x:0,z:0,yaw:0,scale,...more});

await prepareFixedLayouts(['great-plains','village']);
const plains=settlementPlacements('great-plains',plainsPlacements());
test('on the road out of the village the trees about its gate no longer hang over the whole picture',async t=>{
 const near=plains.filter(p=>PLAINS[p.asset]&&['tree','rock','shrub'].includes(p.kind)&&Math.hypot(p.x+98,p.z+38)<30),s=await stage(t,near,{terrain:createGreatPlainsV03Terrain()});
 assert.ok(near.some(p=>p.background&&p.kind==='tree'));
 for(const [x,z,alpha,beta,radius] of [[-91.3,-34.2,2.94,1.39,13.2],[-95.7,-34.7,2.89,1.22,8.8],[-95.2,-37.5,4.15,1.41,13.6]]){
  s.look(x,z,alpha,beta,radius);const before=s.covered(true);assert.ok(before>.9,`the place still shows what the user saw: ${before}`);
  s.run();const after=s.covered();assert.ok(after<.12,`${x},${z}: ${after.toFixed(2)} of the picture is still covered`);
 }
});
test('the view stays clear on the whole road, and what goes is before the lens or before her',async t=>{
 const near=plains.filter(p=>PLAINS[p.asset]&&['tree','shrub'].includes(p.kind)&&Math.hypot(p.x+95,p.z+38)<34),s=await stage(t,near,{terrain:createGreatPlainsV03Terrain()});let worst=0,gone=0,seen=0;
 for(let step=0;step<=10;step++)for(let turn=0;turn<12;turn++){
  s.look(-97+step*1.6,-35.5+step*.6,turn*Math.PI/6,1.3,12);s.occlusion.checkIn=0;s.run(.6);worst=Math.max(worst,s.covered());
  for(const row of s.rows){const tree=s.occlusion.byRoot.get(row.root);if(!tree)continue;seen++;if(tree.target===1)continue;gone++;
   const e=s.camera.globalPosition,p=row.placement,reach=Math.max(...['x','z'].map(k=>row.box.maximumWorld[k]-row.box.minimumWorld[k]))/2;
   assert.ok(Math.hypot(p.x-e.x,p.z-e.z)<s.camera.radius+reach+3,p.id+' stands far from the view and is gone');}
 }
 assert.ok(worst<.6,`worst ${worst.toFixed(2)}`);assert.ok(gone/seen<.05,`${gone} of ${seen} gone`);
});
test('which scenery gives way: every tree of the plains and all that reach the lens in the village, no backdrop, no cave wall',()=>{
 const world={gameplayV03:true,mapId:'great-plains',plains:true};
 for(const p of plains)if(PLAINS[p.asset]?.category==='tree')assert.ok(givesWay(world,p,PLAINS[p.asset]),p.id);
 assert.equal(givesWay(world,plains.find(p=>p.asset==='village-approach')??{background:true,kind:'landmark'},{category:'background'}),false);
 const village={gameplayV03:true,mapId:'village'};for(const p of settlementPlacements('village',villagePlacements()))if(p.kind==='tree'&&Math.hypot(p.x,p.z)<68)assert.ok(givesWay(village,p,VILLAGE[p.asset]),p.id);
 assert.equal(givesWay(village,{kind:'building',x:0,z:-60},{category:'building'}),false);
 // 0.2 keeps its own rule.
 assert.equal(givesWay({plains:true},{kind:'tree',background:true,x:0,z:0},{category:'tree'}),false);assert.equal(givesWay({},{kind:'tree',x:0,z:-60},{category:'tree'}),false);
 for(const kind of ['building','tower','wall','landmark'])assert.equal(viewRole(world,kind,'building','house-01-cottage').viewNear,undefined);
 assert.equal(viewRole(world,'wall','defense','palisade').viewNear,undefined);assert.deepEqual(viewRole({gameplayV03:true,cave:true},'rock','rock','cave-01-eroded-wall'),{});
 assert.equal(viewRole(world,'shrub','plant','bush').viewNear,'only');assert.deepEqual(viewRole(world,'tree','tree','tree-01-round-oak'),{viewCrown:true,viewNear:true});assert.ok(NEAR_LENS_ASSETS.has('rail-fence'));
});
test('a bush at the lens is gone, within a fifth of a second; between her and a lens farther off it stays',async t=>{
 const s=await stage(t,[single('bush')]),id='bush';
 // In it, and right before it; she stands behind neither: past it to one side.
 for(const from of [[0,.7,.3],[0,.9,1.6]]){s.eye(from,[0,.6,-1],[2.5,0,-3]).run(.6);assert.equal(s.coverage(id),0,from.join());s.eye([0,3,9],[0,1,20],[0,0,20]).run(1);assert.equal(s.coverage(id),1);}
 s.eye([0,.9,1.6],[0,.6,-1],[2.5,0,-3]);s.occlusion.checkIn=0;s.run(.2);assert.equal(s.coverage(id),0);
 s.eye([0,1.2,5],[0,.8,-4],[0,0,-4]).run();assert.equal(s.coverage(id),1);
});
test('leaves right before the lens go though the middle of their tree is beside or behind it; behind the lens or a few steps off nothing goes',async t=>{
 const s=await stage(t,[single('tree-02-slender-pine')]),id='tree-02-slender-pine',row=s.rows[0],y=5.2;
 // Find the outermost needles at this height on one side, and put the eye just outside the box of the crown there.
 const edge=row.box.maximumWorld.x+.35;
 s.eye([edge,y,0],[edge-3,y-.6,.4],[edge-9,0,1.2]);
 let hit=0;const end=new Vector3(),a=new Vector3(),b=new Vector3();for(let i=0;i<LENS_RAYS;i++){lensRayEnd(s.lens,s.camera.globalPosition,i,1.5,end);if(row.surface.intersects(Vector3.TransformCoordinatesToRef(s.camera.globalPosition,row.inverse,a),Vector3.TransformCoordinatesToRef(end,row.inverse,b)))hit++;assert.ok(Math.abs(lensDepth(s.lens,end.x,end.y,end.z)-1.5)<1e-6);}
 s.run();assert.equal(s.coverage(id),0,hit+' sight lines');
 s.eye([edge+.4,y,0],[edge+6,y-3,0],[edge+8,0,0]).run();assert.equal(s.coverage(id),1,'behind the lens');
 s.eye([edge+3,3,9],[edge+3,1,-2],[edge+3,0,-2]).run();assert.equal(s.coverage(id),1,'beside the way of the eye');
});
test('nothing flickers: an eye that trembles at the border changes the tree once at most',async t=>{
 for(const asset of ['tree-01-round-oak','tree-02-slender-pine','bush','rock-02-jagged-outcrop']){
  const s=await stage(t,[single(asset)]),tree=s.occlusion.trees[0],h=asset==='bush'?.8:asset.startsWith('rock')?1.5:4.2;let crossed=0;
  for(let d=0;d<12;d+=.25){
   // She is to one side, so that nothing but the lens decides.
   let changes=0,last=null;for(let i=0;i<24;i++){const at=d+Math.sin(i*2.4)*.12;s.eye([at,h,.3],[at-4,h-.5,.3],[at-9,0,7]);s.occlusion.checkIn=0;s.run(.05);if(last!==null&&tree.target!==last)changes++;last=tree.target;}
   assert.ok(changes<=1,`${asset} at ${d}: ${changes} changes`);if(changes)crossed++;
  }
  s.eye([14,h,.3],[20,1,.3],[20,0,.3]).run();assert.equal(tree.coverage,1,asset+' comes back');
 }
});
test('a told picture keeps its scenery, and her own eye does not dissolve what she walks up to',async t=>{
 const s=await stage(t,[single('bush')]);s.eye([0,.9,1.6],[0,.6,-1],[2.5,0,-3]).run(.6);assert.equal(s.coverage('bush'),0);
 s.run(.1,s.lens,true);assert.equal(s.coverage('bush'),1);
 s.eye([0,.9,1.6],[0,.6,-1],[0,0,1.6]).run(.6);assert.equal(s.coverage('bush'),1);
 assert.ok(LENS_NEAR.keep<LENS_NEAR.hits&&LENS_NEAR.slack>0);
});
test('both kinds of scenery get their role and the lens',()=>{
 const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8'),streamed=read('village-streamed-environment.js'),authored=read('authored-placement-runtime.js');
 assert.match(streamed,/viewRole\(world,placement\.kind/);assert.match(streamed,/blocksPlayerView&&!\(world\.cave&&caveStructuralRecord\(r,asset\)\)&&givesWay\(/);assert.match(authored,/viewRole\(this\.world/);assert.match(authored,/treeOcclusion\.update\([^;]*readLens\(/);
});
