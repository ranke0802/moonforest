// Two programs for one piece of scenery (src/solid-scenery.js), the glint that is not worked out (village-toon.js, village-ground.js) and the canvas
// that is wiped where its picture begins (src/late-clear.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {Color3,DirectionalLight,FreeCamera,MeshBuilder,NullEngine,PBRMaterial,RenderTargetTexture,Scene,StandardMaterial,Vector3} from '@babylonjs/core';
import {SOLID_SWITCH,farClipStart,hasSolidProgram,installSolidScenery,needsDots,setSolidScenery} from '../src/solid-scenery.js';
import {applyVillageToon,noGlint} from '../src/village-toon.js';
import {prepareTreeOcclusion,trunkCoverage} from '../src/tree-occlusion.js';
import {prepareMapMaterials,primeMapMaterials} from '../src/map-shader-cache.js';
import {CaveSurfaceShade} from '../src/witch-cave-surfaces.js';
import {installLateClear} from '../src/late-clear.js';

const HOLD=90;
async function yard(t,{prepare=true,choose=true,dress=()=>{},count=3}={}){
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{setSolidScenery(true);scene.dispose();engine.dispose();});
 const camera=new FreeCamera('eye',new Vector3(0,2,-12),scene);camera.setTarget(Vector3.Zero());scene.fogStart=60;scene.fogEnd=80;new DirectionalLight('sun',new Vector3(0,-1,.4),scene);
 const source=MeshBuilder.CreateBox('house',{},scene),material=new PBRMaterial('painted',scene);source.material=material;
 applyVillageToon([source],{direction:Vector3.Up(),shadowsActive:true});prepareTreeOcclusion([source]);dress(material,scene);
 const pieces=Array.from({length:count},(_,i)=>{const p=source.createInstance('placed'+i);p.position.set(i*2-2,0,0);p.instancedBuffers.treeCoverage=1;return p;});source.isVisible=false;
 const chooser=choose?installSolidScenery(scene):null;
 if(prepare){primeMapMaterials([source]);await prepareMapMaterials([source]);}
 const part=source.subMeshes[0],text=()=>part._drawWrapper.effect.defines,solid=()=>/#define MOONFOREST_SOLID\b/.test(text()),draw=(n=1)=>{for(let i=0;i<n;i++)scene.render();};
 return {engine,scene,camera,source,material,pieces,part,chooser,text,solid,draw};
}

test('nothing thinned: the program without dots; one piece thinned: the other one in that very frame, and back only after a while',async t=>{
 const y=await yard(t);assert.equal(hasSolidProgram(y.part),true);
 y.draw();assert.equal(y.solid(),true);
 y.pieces[1].instancedBuffers.treeCoverage=.6;y.draw();assert.equal(y.solid(),false,'the frame that thins it must be able to');
 y.pieces[1].instancedBuffers.treeCoverage=1;y.draw(HOLD-1);assert.equal(y.solid(),false,'walking past a hedge does not switch to and fro');y.draw(2);assert.equal(y.solid(),true);
 // A trunk that stays while its crown goes is written as a number below nought.
 y.pieces[0].instancedBuffers.treeCoverage=trunkCoverage(1,.5);y.draw();assert.equal(y.solid(),false);
});

test('a piece where the distance begins to thin keeps the whole batch on the program with dots',async t=>{
 const y=await yard(t);y.draw();assert.equal(y.solid(),true);assert.equal(farClipStart(y.scene),60);
 y.pieces[2].position.set(0,0,49);y.draw();assert.equal(y.solid(),false,'61 m from the eye, 60 is where it begins');
 y.pieces[2].position.set(0,0,45);y.draw(HOLD+1);assert.equal(y.solid(),true);
 y.pieces[2].position.set(0,0,47.2);y.draw();assert.equal(y.solid(),false,'its far corner counts, not its middle');
 // The remaster's own distance rules over the fog's.
 y.scene.metadata={...y.scene.metadata,v03Remaster:{active:true,farClipStart:20,farClipEnd:40,sunTint:[1,1,1],shadowTint:[1,1,1],groundTint:[1,1,1],groundShadowTint:[1,1,1]}};assert.equal(farClipStart(y.scene),20);
});

test('what is remembered of the distances gives the same answer as asking every piece, wherever the eye goes and whatever changes',async t=>{
 const y=await yard(t,{count:40});y.draw();let seed=11,list=[...y.pieces],version=1,asked=0;const random=()=>(seed=seed*16807%2147483647)/2147483647,all=[...y.pieces];
 // As active-mesh-board.js keeps it: one list, and a count that goes up when its members or their places change.
 const own=y.source._getInstanceDataStorage.bind(y.source);y.source._getInstancesRenderList=()=>({visibleInstances:{[y.part._id]:list},renderSelf:{}});y.source._getInstanceDataStorage=()=>({visibleInstances:counted?{seen:list,version}:own().visibleInstances});
 for(const one of all){const get=one.getBoundingInfo.bind(one);one.getBoundingInfo=()=>{asked++;return get();};}
 const eye={_x:0,_y:2,_z:0},truth=start=>list.some(one=>{const s=one.getBoundingInfo().boundingSphere,c=s.centerWorld;return !(Math.hypot(c._x-eye._x,c._y-eye._y,c._z-eye._z)<=start-s.radiusWorld-.25);});
 let counted=true,start=60,yes=0,no=0,spent=0;for(const one of all){one.position.set(random()*70-35,0,random()*70-35);one.computeWorldMatrix(true);}
 for(let i=0;i<6000;i++){
  const jump=random();if(jump<.01){eye._x=random()*60-30;eye._z=random()*60-30;}else{eye._x+=(random()-.5)*.3;eye._z+=(random()-.5)*.3;}
  if(random()<.02){const one=all[Math.floor(random()*all.length)];one.position.x+=random()*8-4;one.computeWorldMatrix(true);version++;}
  if(random()<.02){list.length=0;for(const one of all)if(random()<.8)list.push(one);version++;}
  if(random()<.01)start=[45,52,60,75][Math.floor(random()*4)];if(random()<.01)counted=!counted;
  const before=asked,answer=needsDots(y.part,eye,start);spent+=asked-before;assert.equal(answer,truth(start),'step '+i);answer?yes++:no++;
 }
 assert.ok(yes>600&&no>600,yes+' '+no);assert.ok(spent<6000*40*.25,'and most of the asking is saved: '+spent);
});

test('a part that was not prepared behind the cover is left alone, so nothing is built in play',async t=>{
 const y=await yard(t,{prepare:false});y.draw(3);assert.equal(hasSolidProgram(y.part),false);assert.equal(y.solid(),false);assert.equal(y.chooser.stats.parts,0);
 const none=await yard(t,{choose:false});none.draw(3);assert.equal(hasSolidProgram(none.part),false,'a scene that does not choose gets no second program');assert.equal(none.solid(),false);
});

test('a thousand turns later the engine counts as many users of the two programs as before',async t=>{
 const y=await yard(t);y.draw();const seen=new Set(),programs=()=>Object.keys(y.engine._compiledEffects).length,had=programs();
 const count=()=>Object.values(y.engine._compiledEffects).filter(e=>/MOONFOREST_VILLAGE_TOON/.test(e.defines)).map(e=>e._refCount).join();
 y.pieces[0].instancedBuffers.treeCoverage=.5;y.draw();const dotted=count();y.pieces[0].instancedBuffers.treeCoverage=1;y.draw(HOLD+1);const solid=count();
 for(let i=0;i<60;i++){setSolidScenery(i%2===1);y.draw();seen.add(y.solid());}
 assert.deepEqual([...seen].sort(),[false,true]);assert.equal(count(),solid);assert.equal(programs(),had,'no new program in play');
 y.pieces[0].instancedBuffers.treeCoverage=.5;y.draw();assert.equal(count(),dotted);
});

test('switched off it is the program with dots, in the next picture',async t=>{
 const y=await yard(t);y.draw();assert.equal(y.solid(),true);setSolidScenery(false);y.draw();assert.equal(y.solid(),false);setSolidScenery(true);y.draw();assert.equal(y.solid(),true);
 y.chooser.dispose();const still=y.solid();y.pieces[0].instancedBuffers.treeCoverage=.5;y.draw();assert.equal(y.solid(),still,'gone means gone');
});

test('the text of the two programs differs only by the dots, and the cave says itself where it cuts',async t=>{
 const {VillageToonShade}=await import('../src/village-toon.js');const y=await yard(t);
 const code=[...y.material.pluginManager._plugins].map(p=>Object.values(p.getCustomCode('fragment')??{}).join('\n')).join('\n');
 // Every `discard` of the scenery stands inside a part that is left out with the switch.
 let inside=0;for(const line of code.split('\n')){if(/^\s*#ifndef MOONFOREST_SOLID/.test(line))inside++;else if(inside&&/^\s*#if/.test(line))inside++;else if(inside&&/^\s*#endif/.test(line))inside--;if(/\bdiscard\b/.test(line))assert.ok(inside>0,line);}
 assert.ok(VillageToonShade);
 const rock=new PBRMaterial('rock',y.scene),shade=new CaveSurfaceShade(rock,{openVista:true}),centre=(x,z)=>({_x:x,_z:z});
 assert.equal(shade.cuts(centre(-35,-18),2),false,'no laboratory: nothing is cut');
 y.scene.metadata={...y.scene.metadata,caveLaboratoryGeometry:{enabled:true,bounds:{minX:-48,maxX:-23,minZ:-30,maxZ:-7}}};assert.equal(shade.cuts(centre(-35,-18),2),false,'not this rock');
 rock.metadata={caveLegacyLaboratoryClip:true};assert.equal(shade.cuts(centre(-35,-18),2),true);assert.equal(shade.cuts(centre(-21,-18),1),false);assert.equal(shade.cuts(centre(-21,-18),3),true,'reaches in');
 assert.equal(new CaveSurfaceShade(new PBRMaterial('old',y.scene),{openVista:false}).cuts(centre(90,90),1),true,'the view of 0.2 cuts everywhere');
});

test('a piece of the cave that is cut keeps its dots, the others lose them',async t=>{
 const y=await yard(t,{dress:(material,scene)=>{material.metadata={...material.metadata,caveLegacyLaboratoryClip:true};new CaveSurfaceShade(material,{openVista:true});scene.metadata={...scene.metadata,caveLaboratoryGeometry:{enabled:true,bounds:{minX:20,maxX:30,minZ:-5,maxZ:5}}};}});
 y.draw();assert.equal(y.solid(),true);y.pieces[2].position.set(19.5,0,0);y.camera.position.set(6,2,-24);y.camera.setTarget(new Vector3(8,0,0));y.draw();assert.equal(y.solid(),false);
});

test('the figures: hero and villagers have a program without the first-person cut, foes keep it, and who becomes a foe gets it back',async t=>{
 const {applyCharacterSurfaceStyle,NEAR_CUT}=await import('../src/character-style.js');
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});const camera=new FreeCamera('eye',new Vector3(0,1.6,-3),scene);camera.setTarget(new Vector3(0,1,0));new DirectionalLight('sun',new Vector3(0,-1,.4),scene);
 const made=['player','npc','drop','boss','mourning'].map((group,i)=>{const mesh=MeshBuilder.CreateBox(group,{},scene);mesh.position.x=i-2;mesh.material=new PBRMaterial(group,scene);applyCharacterSurfaceStyle({meshes:[mesh]},group);return mesh;});
 await scene.whenReadyAsync();scene.render();const cut=mesh=>new RegExp('#define '+NEAR_CUT+'\\b').test(mesh.subMeshes[0].effect.defines);
 assert.deepEqual(made.map(cut),[false,false,false,true,true]);
 const source=made[0].subMeshes[0].effect._fragmentSourceCode||'';if(source)assert.doesNotMatch(source.replace(/#ifdef MOONFOREST_NEAR_CUT[\s\S]*?#endif/g,''),/coverage < threshold/);
 // A villager who turns: first person, and close.
 made[1].metadata.characterStyleGroup='boss';scene.render();assert.equal(cut(made[1]),false,'nothing asks for it yet');
 camera.metadata={...camera.metadata,moonforestFirstPerson:true};scene.render();scene.render();for(let i=0;i<20&&!cut(made[1]);i++){await new Promise(r=>setTimeout(r,5));scene.render();}
 assert.equal(cut(made[1]),true);assert.equal(cut(made[0]),false);
});

test('no glint: only where the material has none at all, and the floor only with a black one',()=>{
 assert.equal(noGlint({specularIntensity:0,environmentIntensity:0}),true);assert.equal(noGlint({specularIntensity:.1,environmentIntensity:0}),false);assert.equal(noGlint({specularIntensity:0,environmentIntensity:.2}),false);assert.equal(noGlint(null),false);
});

test('the scenery\'s program says so, a material that glints does not',async t=>{
 const y=await yard(t);y.draw();assert.match(y.text(),/#define MOONFOREST_NO_GLINT\b/);
 const code=y.material.pluginManager.getPlugin('MoonforestVillageToon').getCustomCode('fragment');assert.match(Object.values(code).join('\n'),/#if defined\(MOONFOREST_NO_GLINT\)[^\n]*\n\s*finalSpecularScaled = vec3\(0\.0\);/);
 assert.equal(new StandardMaterial('x',y.scene).specularColor.equals(Color3.White()),true);
});

// ---- the canvas is wiped after the shadows
function canvasOrder(scene,engine,work=()=>scene.render()){
 const log=[],clear=engine.clear,bind=engine.bindFramebuffer,back=engine.restoreDefaultFramebuffer,draw=engine.drawElementsType;
 engine.clear=function(color,back_,depth,stencil){log.push((engine._currentRenderTarget?'other':'canvas')+' wiped'+(back_&&color?' colour':'')+(depth?' depth':'')+(stencil?' stencil':'')+(engine.depthCullingState.depthMask===false?' BUT DEPTH IS LOCKED':''));return clear.apply(this,arguments);};
 engine.drawElementsType=function(){log.push((engine._currentRenderTarget?'other':'canvas')+' drawn');return draw.apply(this,arguments);};
 try{work();}finally{engine.clear=clear;engine.drawElementsType=draw;engine.bindFramebuffer=bind;engine.restoreDefaultFramebuffer=back;}
 return log.filter((x,i)=>x!==log[i-1]);
}
async function room(t){
 const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});new FreeCamera('eye',new Vector3(0,2,-12),scene).setTarget(Vector3.Zero());
 const box=MeshBuilder.CreateBox('box',{},scene);box.material=new StandardMaterial('m',scene);const map=new RenderTargetTexture('shadow',64,scene);map.renderList=[box];scene.activeCamera.customRenderTargets.push(map);
 await scene.whenReadyAsync();scene.render();
 return {engine,scene,box,map};
}
test('the shadow map first, then the canvas is wiped once, colour, depth and stencil, then drawn',async t=>{
 const {engine,scene,map}=await room(t);
 const before=canvasOrder(scene,engine);assert.equal(before[0],'canvas wiped colour depth stencil');assert.ok(before.indexOf('other wiped colour depth stencil')>0&&before.at(-1)==='canvas drawn','as the engine does it: '+before);
 const late=installLateClear(scene);map.onAfterRenderObservable.add(()=>engine.setDepthWrite(false));
 const after=canvasOrder(scene,engine);assert.deepEqual(after,['other wiped colour depth stencil','other drawn','canvas wiped colour depth stencil','canvas drawn']);assert.equal(late.stats.late,1);
 late.dispose();assert.deepEqual(canvasOrder(scene,engine),before);
});

test('without a shadow pass it is still wiped before the first draw; into a picture of its own the engine\'s order stays',async t=>{
 const {engine,scene}=await room(t);scene.activeCamera.customRenderTargets.length=0;installLateClear(scene);scene.render();
 assert.deepEqual(canvasOrder(scene,engine),['canvas wiped colour depth stencil','canvas drawn']);
 const own=new RenderTargetTexture('own',64,scene);scene.activeCamera.outputRenderTarget=own;const log=canvasOrder(scene,engine);assert.equal(log.at(-1),'other drawn');assert.ok(log.includes('other wiped colour depth stencil'));
 // Two cameras: each keeps the engine's own way.
 scene.activeCamera.outputRenderTarget=null;const second=new FreeCamera('second',new Vector3(0,3,-9),scene);scene.activeCameras=[scene.activeCamera,second];
 const two=canvasOrder(scene,engine);assert.equal(two[0],'canvas wiped colour depth stencil');assert.equal(two.filter(x=>x==='canvas drawn').length,2);
});
