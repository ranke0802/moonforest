// 2026-11-30 (user: "기괴해도 괜찮으니까 비탄의 마녀 엘레나의 팔다리 부분을 잘라 활용"): at Elena's turn the witch's
// own limbs push out of the falling saint. Cut by bone weights from her skinned body, baked, one
// instanced material on her own texture; the stand-in arms play while her model is not in.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {NullEngine,Scene,Mesh,VertexData,Skeleton,Bone,Matrix,StandardMaterial,RawTexture,Constants,FreeCamera,Vector3} from '@babylonjs/core';
import {cutLimbs,limbGroup,limbSourceFromMesh} from '../src/v03/elena-limbs-cut.js';
import {ELENA_LIMBS,createElenaLimbs,createTurnArms,limbSlots} from '../src/v03/elena-limbs.js';
import {ARM_COUNT,armLayout} from '../src/v03/elena-cinema.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {createElenaFight} from '../src/v03/elena-fight.js';
import * as chapter1 from '../src/v03/data/chapter1.js';

const SIDES=6,RINGS=5;
// A small stand-in for her body: a quad grid weighted to the abdomen, and four tubes (three asked
// for, one not) along +x. A tube's first ring is mostly the abdomen's, so the first band straddles;
// its seam column repeats column 0 with another u (a split vertex, as uv seams are).
function witchMesh(scene){
 const positions=[],normals=[],uvs=[],indices=[],joints=[],weights=[];
 const add=(x,y,z,nx,ny,nz,u,v,bone,w=1,other=0,ow=0)=>{positions.push(x,y,z);normals.push(nx,ny,nz);uvs.push(u,v);joints.push(bone,other,0,0);weights.push(w,ow,0,0);return positions.length/3-1;};
 const grid=[];for(let j=0;j<4;j++)for(let i=0;i<4;i++)grid.push(add(0,j*.3,i*.3-.45,1,0,0,i/3,j/3,0));
 for(let j=0;j<3;j++)for(let i=0;i<3;i++){const a=grid[j*4+i];indices.push(a,a+1,a+5,a,a+5,a+4);}
 const limb=(y,z,bone)=>{
  const ring=[];
  for(let r=0;r<RINGS;r++){const row=[];for(let c=0;c<=SIDES;c++){const a=c/SIDES*Math.PI*2,ny=Math.cos(a),nz=Math.sin(a);row.push(r===0?add(0,y+ny*.05,z+nz*.05,0,ny,nz,c/SIDES,0,0,.7,bone,.3):add(r*.1,y+ny*.05,z+nz*.05,0,ny,nz,c/SIDES,r/RINGS,bone));}ring.push(row);}
  const tip=add(RINGS*.1,y,z,1,0,0,.5,1,bone);
  for(let r=0;r<RINGS-1;r++)for(let c=0;c<SIDES;c++){const a=ring[r][c],b=ring[r][c+1],d=ring[r+1][c],e=ring[r+1][c+1];indices.push(a,d,e,a,e,b);}
  for(let c=0;c<SIDES;c++)indices.push(ring[RINGS-1][c],tip,ring[RINGS-1][c+1]);
 };
 limb(.3,-.2,1);limb(.6,.2,2);limb(.1,0,3);limb(.8,0,4);
 const mesh=new Mesh('Elina_Chimera_Skin',scene),data=new VertexData();
 Object.assign(data,{positions,normals,uvs,indices,matricesIndices:joints,matricesWeights:weights});data.applyToMesh(mesh);
 const skeleton=new Skeleton('witch','witch',scene);
 for(const name of ['DEF_Abdomen','DEF_MidHand.R_UpperArm','DEF_OuterHand.L_Forearm','DEF_FrontFoot.R_Thigh','DEF_MidHand.L_UpperArm'])new Bone(name,skeleton,null,Matrix.Identity());
 mesh.skeleton=skeleton;mesh.setEnabled(false);
 const material=new StandardMaterial('witch-paint',scene),texture=new RawTexture(new Uint8Array([200,180,170,255]),1,1,Constants.TEXTUREFORMAT_RGBA,scene,false);
 texture.getInternalTexture().isReady=true; // NullEngine leaves raw textures unready
 material.diffuseTexture=texture;mesh.material=material;
 return {mesh,texture,library:{container:{meshes:[mesh]},disposed:false}};
}
// Per limb tube: one straddling band (SIDES triangles), the rest of the tube, the tip fan.
const LIMB_TRIANGLES=SIDES+(RINGS-2)*2*SIDES+SIDES;
const counts=scene=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.geometries.length,scene.transformNodes.length,scene.onDisposeObservable.observers.length].join('/');
const settle=async(until,n=200)=>{for(let i=0;i<n&&!until();i++)await new Promise(resolve=>setTimeout(resolve,2));};
function world(){
 const engine=new NullEngine(),scene=new Scene(engine);
 caveFogFallback(scene).getInternalTexture().isReady=true; // the scene-lifetime 1×1 cave-fog sampler
 return {engine,scene};
}

test('the cut: limbs by bone weight, framed shoulder-to-tip, the source left as it was',()=>{
 const {engine,scene}=world(),{mesh}=witchMesh(scene);
 assert.equal(limbGroup('DEF_MidHand.R_UpperArm'),'MidHand.R');assert.equal(limbGroup('DEF_FrontFoot.R_Thigh'),'FrontFoot.R');assert.equal(limbGroup('DEF_Abdomen'),null);
 const kinds=['position','normal','uv','matricesIndices','matricesWeights'],before=kinds.map(k=>Array.from(mesh.getVerticesData(k))),indices=Array.from(mesh.getIndices());
 const source=limbSourceFromMesh(mesh);assert.ok(source);
 const out=cutLimbs(source,ELENA_LIMBS.types.map(t=>t.group));
 assert.equal(out.pieces.length,3);
 for(const piece of out.pieces){
  assert.equal(piece.triangles,LIMB_TRIANGLES,piece.group);assert.equal(piece.straddle,SIDES,'the first band straddles the body');
  // The shoulder rim: two edges per side once the seam's split vertices are welded.
  assert.equal(piece.rimEdges,2*SIDES,piece.group+' rim');assert.equal(piece.rimVertices,2*SIDES);
  assert.ok(Math.abs(piece.length-.45)<1e-6,'rim centre (x .05) to tip (x .5)');
  let tip=0;for(let i=1;i<piece.vertices;i++)if(piece.positions[i*3+1]>piece.positions[tip*3+1])tip=i;
  assert.ok(Math.abs(piece.positions[tip*3+1]-1)<1e-6,'the tip at +Y 1');assert.ok(Math.hypot(piece.positions[tip*3],piece.positions[tip*3+2])<1e-6,'on the axis');
  for(let i=0;i<piece.vertices;i++)assert.ok(Math.abs(Math.hypot(piece.positions[i*3],piece.positions[i*3+2])-(i===tip?0:.05/.45))<1e-5,'the tube about the axis, shoulder rim centred');
  assert.ok(Math.abs(piece.low+.05/.45)<1e-6,'the body-side ring sits just behind the origin');
  for(let i=0;i<piece.vertices;i++)assert.ok(Math.abs(Math.hypot(piece.normals[i*3],piece.normals[i*3+1],piece.normals[i*3+2])-1)<1e-5,'normals turned, not scaled');
  assert.ok(piece.indices.every(i=>i<piece.vertices));
 }
 assert.deepEqual(kinds.map(k=>Array.from(mesh.getVerticesData(k))),before,'her vertex data untouched');assert.deepEqual(Array.from(mesh.getIndices()),indices,'her triangles untouched (no hole in her body)');
 assert.equal(mesh.skeleton.bones.length,5);assert.equal(cutLimbs(source,['RearHand.L']).pieces[0],null,'no such limb: no piece');
 scene.dispose();engine.dispose();
});

test('the layout: 22 limbs as the stand-in, the foot on the low rows',()=>{
 const layout=armLayout(ARM_COUNT),slots=limbSlots(layout);
 assert.equal(ELENA_LIMBS.types.reduce((n,t)=>n+t.count,0),ARM_COUNT);
 const per=ELENA_LIMBS.types.map((_,i)=>slots.filter(s=>s.type===i).map(s=>s.index).sort((a,b)=>a-b));
 per.forEach((list,i)=>assert.deepEqual(list,[...Array(ELENA_LIMBS.types[i].count).keys()],ELENA_LIMBS.types[i].group));
 const foot=ELENA_LIMBS.types.findIndex(t=>t.low);
 for(let i=0;i<layout.length;i++)if(layout[i].height<.55)assert.equal(slots[i].type,foot,'a low row gets the foot');
});

test('her texture, the cave sight mask, three draws, no new program when they show',async()=>{
 const {engine,scene}=world(),{texture,library}=witchMesh(scene);
 const bound=[];scene.metadata={caveFogRuntime:{disposed:false,bind(material){bound.push(material.name);}}};
 const camera=new FreeCamera('eye',new Vector3(0,1.4,-6),scene);camera.setTarget(new Vector3(0,1,0));
 const texturesBefore=scene.textures.length,programs=()=>Object.keys(engine._compiledEffects).length,limbPrograms=()=>Object.keys(engine._compiledEffects).filter(key=>key.includes('limbCut'));
 const arms=createTurnArms(scene),beforePrepare=programs();
 await arms.prepare();
 const afterPrepare=programs();
 assert.equal(limbPrograms().length,1,'compiled on arrival');assert.ok(/#define THIN_INSTANCES/.test(limbPrograms()[0])&&/#define INSTANCESCOLOR/.test(limbPrograms()[0]),'the thin-instance variant');
 assert.equal(afterPrepare-beforePrepare,1,'the limbs alone (2026-12-02: the stand-in is not made)');assert.deepEqual(bound,['v03-elena-limbs'],'the cave sight mask is bound');
 assert.equal(arms.limbs.ready,false);arms.update(0,0,0,1,.5,1);assert.equal(arms.kind,null,'not in yet: nothing grows');assert.ok(arms.limbs.meshes.every(m=>!m.isEnabled()));arms.hide();
 assert.equal(arms.feed(library),true);assert.equal(arms.feed(library),false,'once');
 await settle(()=>arms.limbs.ready);assert.equal(arms.limbs.ready,true);
 assert.equal(arms.limbs.material.getActiveTextures().includes(texture),true,'her own texture');assert.equal(scene.textures.length,texturesBefore,'no texture made');
 assert.ok(arms.limbs.stats.limbs.every(l=>l.triangles===LIMB_TRIANGLES));assert.ok(arms.limbs.stats.steps>=6,'cut in named steps');
 let draws=0;const draw=engine.drawElementsType.bind(engine);engine.drawElementsType=(...args)=>{draws++;return draw(...args);};
 for(let i=0;i<6;i++){arms.update(0,0,0,1,.2+i*.16,i*.1);draws=0;scene.render();}
 assert.equal(arms.kind,'limbs');assert.equal(draws,3,'one draw per limb');assert.equal(programs(),afterPrepare,'no program built as they appear');assert.equal(limbPrograms().length,1);
 assert.ok(arms.limbs.meshes.every(m=>m.isEnabled()&&m.thinInstanceCount===ELENA_LIMBS.types.find(t=>m.name.endsWith(t.group)).count));
 assert.equal(arms.arms,undefined,'no stand-in');assert.equal(scene.getMeshByName('v03-elena-arms'),null);
 // Pushed out, not stretched: every limb scaled the same on its three axes.
 const matrix=arms.limbs.meshes[0].thinInstanceGetWorldMatrices()[0];
 const sx=Math.hypot(matrix.m[0],matrix.m[1],matrix.m[2]),sy=Math.hypot(matrix.m[4],matrix.m[5],matrix.m[6]),sz=Math.hypot(matrix.m[8],matrix.m[9],matrix.m[10]);
 assert.ok(sx>0&&Math.abs(sx-sy)<1e-5&&Math.abs(sy-sz)<1e-5,'uniform scale');
 arms.update(0,0,0,1,0,1);assert.equal(arms.kind,null);assert.ok(arms.limbs.meshes.every(m=>!m.isEnabled()),'drawn back in: hidden');
 arms.dispose();assert.ok(texture.getInternalTexture()&&scene.textures.includes(texture),'her texture is hers: not disposed');
 scene.dispose();engine.dispose();
});

test('no model, a model without limbs or a library gone: nothing grows, no error',async()=>{
 const {engine,scene}=world();
 const arms=createTurnArms(scene);await arms.prepare();
 assert.equal(arms.feed(null),false);assert.equal(arms.feed({container:null}),false);
 const bare=new Mesh('bare',scene);assert.equal(arms.feed({container:{meshes:[bare]}}),false);assert.equal(arms.limbs.state,'failed');
 arms.update(1,0,1,1,.6,0);assert.equal(arms.kind,null);assert.ok(arms.limbs.meshes.every(m=>!m.isEnabled()));arms.dispose();
 // The library dropped mid-cut: the job stops, nothing shows.
 const {library}=witchMesh(scene),late=createTurnArms(scene);late.feed(library);library.disposed=true;
 await settle(()=>late.limbs.state!=='cutting');assert.equal(late.limbs.state,'failed');late.update(0,0,0,1,.5,0);assert.equal(late.kind,null);late.dispose();
 scene.dispose();engine.dispose();
});

test('made, cut and let go four times: nothing left behind',async()=>{
 const {engine,scene}=world(),{library}=witchMesh(scene),before=counts(scene),refs=[];
 for(let round=0;round<4;round++){
  const arms=createTurnArms(scene);await arms.prepare();arms.feed(library);await settle(()=>arms.limbs.ready);
  assert.equal(arms.limbs.ready,true);arms.update(0,0,0,1,1,0);refs.push(new WeakRef(arms.limbs.meshes[0]),new WeakRef(arms.limbs.material));
  arms.dispose();
 }
 assert.equal(counts(scene),before,'meshes/materials/textures/geometries/nodes/observers');
 // Dispose while still cutting: the job lets go too.
 const early=createTurnArms(scene);early.feed(library);early.dispose();await settle(()=>false,20);assert.equal(counts(scene),before);
 if(globalThis.gc){await new Promise(resolve=>setTimeout(resolve,10));globalThis.gc();assert.equal(refs.filter(r=>r.deref()).length,0,'collected');}
 scene.dispose();engine.dispose();
});

// The fight: her model is fed while phase 1 runs; the turn then shows her limbs, three draws.
// 2026-12-24: the turn no longer grows them (the witch's own body crawls out: elena-turn-cut.js); they are the hands that
// break out of the floor (지옥의 손아귀), cut in phase one all the same.
test('her limbs are cut in phase one and stay out of the turn',async()=>{
 const {document}=parseHTML('<html><body></body></html>');
 const {engine,scene}=world(),{library,texture}=witchMesh(scene);
 const foe=(phase,hp)=>({kind:'elena',phase,active:true,engaged:true,risesAgain:phase===1,onTransform:phase===1?()=>{}:undefined,brain:{hp,maxHp:hp,idle:'idle'},actor:{position:{x:0,y:0,z:0}},animator:{transition(){},update(){}}});
 const saint=foe(1,1200),battle={encounters:[saint],combat:{invulnerable:0},residentPhase:1,mourningModels:library};
 const camera={radius:6,upperRadiusLimit:6,alpha:0,beta:1.2,target:{x:0,y:1,z:0}};
 const fight=createElenaFight({api:{battle,world:{camera,scene},input:{setSuspended(){}}},doc:document,line:(id,i)=>id+':'+i,say(){},introduced:()=>true});
 const step=chapter1.QUESTS.find(q=>q.id==='M08').steps[0],player={position:{x:0,y:0,z:5}};
 await fight.prepare('witch-cave');
 const frame=()=>fight.update(.1,{mapId:'witch-cave',step,player});
 frame();assert.equal(fight.stage,1);
 const limbs=scene.getMeshByName('v03-elena-limbs-MidHand.R');assert.ok(limbs);
 // Phase 1 frames feed her library; the cut runs in its steps between them.
 const painted=()=>scene.getMaterialByName('v03-elena-limbs').getActiveTextures().includes(texture);
 for(let i=0;i<200&&!painted();i++){frame();await new Promise(resolve=>setTimeout(resolve,2));}
 assert.ok(painted()&&limbs.getTotalVertices()>3,'cut and painted before the turn');await new Promise(resolve=>setTimeout(resolve,30));
 saint.brain.hp=0;frame();assert.equal(fight.cutActive,true);
 for(let i=0;i<12;i++)frame();
 const shown=scene.meshes.filter(m=>m.isEnabled()&&/^v03-elena-(limbs|arms|hands)/.test(m.name)).map(m=>m.name).sort();
 assert.deepEqual(shown,[]);assert.ok(fight.limbs?.ready,'ready for the hands out of the floor');
 fight.update(.1,{mapId:'monster-forest',step,player});assert.equal(scene.getMeshByName('v03-elena-limbs-MidHand.R'),null,'gone with the cave');
 scene.dispose();engine.dispose();
});
