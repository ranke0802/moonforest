// The short way into the shadow maps (src/draw-lane.js, "shadow lane") leaves the graphics chip exactly as Babylon's own way does, whatever happens to a caster.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix,MeshBuilder,MorphTarget,MorphTargetManager,PBRMaterial,RenderTargetTexture,TransformNode,Vector3} from '@babylonjs/core';
import {laneCounts,setDrawLane,setShadowLane} from '../src/draw-lane.js';
import {MOVERS,lowestGround,setShadowSight,watchShadows} from '../src/shadow-sight.js';
import {installStaticShadowCache,setShortShadowCopy} from '../src/static-shadow-cache.js';
import {installVillageShadowFade,setShadowSteps,shadowStep} from '../src/village-shadow-fade.js';
import {compareFrames} from './helpers/gl-ledger.js';
import {createYard} from './helpers/ledger-village.js';
import {changesFor,randomFrom} from './helpers/ledger-changes.js';

const both=value=>{setDrawLane(value);setShadowLane(value);};
// The same picture by Babylon alone, from emptied caches. The still map is due in both or in neither.
const truth=(yard,due)=>{both(false);if(due)yard.gloom.still.due=true;try{return yard.truth();}finally{both(true);}};
const refused=(frame,what)=>{for(const e of frame)for(const k in e)if(k.startsWith('uniform REFUSED'))assert.fail(`${what}: ${k} in ${e.kind} with ${e.program}`);};
// The still map is drawn before anything of the picture is worked out: Babylon itself shows a change there one picture later. So one is drawn first.
const same=(yard,what,due=false)=>{if(due)yard.draw();for(const when of ['',', the frame after']){if(due)yard.gloom.still.due=true;const drawn=yard.frame();refused(drawn,what);assert.deepEqual(compareFrames(truth(yard,due),drawn),[],what+when);}};
const counted=work=>{const a={...laneCounts};work();return {shade:laneCounts.shade-a.shade,plain:laneCounts.plainShade-a.plainShade,looked:laneCounts.lookedShade-a.lookedShade,maps:laneCounts.target-a.target,begun:laneCounts.begun-a.begun,around:laneCounts.around-a.around,lit:laneCounts.litNew-a.litNew,told:laneCounts.told-a.told,listed:laneCounts.listed-a.listed};};
const rest=yard=>{both(true);for(let i=0;i<40;i++){if(i%3===0)yard.gloom.still.due=true;yard.draw();}};
const intoMaps=frame=>frame.filter(e=>e.kind.startsWith('draw')&&!e.target.startsWith('0:'));
const yard=await createYard({gloom:true});
// The casters as scene-lighting.js hands them over (shadow-caster-table.js, movers): where those that rest are, and nobody asked yet whether he stands in the box; the last two on a list of their own.
const handOver=({lighting:{shadows}})=>{
 const movers={list:[],at:new Int32Array(400),ball:new Float64Array(1600),asks:()=>true,more:[]};
 shadows[MOVERS]=()=>{
  const all=shadows.getShadowMap().renderList,{list,more,at,ball}=movers;list.length=more.length=0;
  all.forEach((mesh,i)=>{if(i>=all.length-2){more.push(mesh);return;}const k=list.length;at[k]=k+3;const rests=mesh.isAnInstance&&mesh.isWorldMatrixFrozen,round=rests?mesh.getBoundingInfo().boundingSphere:null;ball.set(rests?[round.centerWorld.x,round.centerWorld.y,round.centerWorld.z,round.radiusWorld]:[0,0,0,-1],4*(k+3));list.push(mesh);});
  return movers;
 };
};

test('both maps of a still picture go the short way, every caster of them',()=>{
 rest(yard);yard.gloom.still.due=true;const n=counted(()=>yard.draw());yard.gloom.still.due=true;const seen=intoMaps(yard.frame());
 assert.equal(n.plain,0,JSON.stringify(laneCounts.whyShade));assert.equal(n.shade,seen.length);assert.ok(seen.length>25,'enough casters: '+seen.length);assert.equal(n.looked,0);assert.equal(n.maps,2,'both maps are prepared the short way, too');assert.equal(n.begun,2,'and the scene keeps the matrices of the camera');assert.equal(n.around,2,'so is the frame of the maps');assert.equal(n.lit,0,'those of the light are kept as well');assert.equal(n.told,0,'no list of instances had to be written down twice');assert.ok(n.listed>15,'instances in lists of the lane: '+n.listed);same(yard,'still',true);same(yard,'still, the moving map alone');
});

test('switched off, Babylon draws the maps itself',()=>{setShadowLane(false);const n=counted(()=>yard.draw());setShadowLane(true);assert.equal(n.shade,0);assert.equal(n.plain,0);assert.equal(n.maps,0);});

test('whatever happens to a caster, a paint, the light or the map',()=>{
 const {gloom,crowd,lighting,scene,instances,sources}=yard,{shadows,key}=lighting,[twig,bough]=gloom.leaves,[row,turned,drawn,horse]=gloom.odd,body=crowd[0].meshes[0],leaf=twig.material,spare=new PBRMaterial('spare',scene),keep={};spare.metallic=0;
 const steps={
  'a caster is hidden':()=>{turned.isVisible=false;},'and there again':()=>{turned.isVisible=true;},'switched off':()=>{body.setEnabled(false);},'switched on':()=>{body.setEnabled(true);},
  'half seen: Babylon counts it as clear and leaves it out':()=>{body.visibility=.5;},'whole again':()=>{body.visibility=1;},'clear corners':()=>{body.hasVertexAlpha=true;},'none':()=>{body.hasVertexAlpha=false;},
  'moved':()=>{turned.position.x+=1;crowd[1].root.position.z+=1;},'turned the right way out':()=>{turned.scaling.x=1;},'and back':()=>{turned.scaling.x=-1;},'back in shape':()=>{drawn.scaling.setAll(1);},'out of shape':()=>{drawn.scaling.set(1,3,.5);},
  'a pose':()=>{for(const j of crowd[2].joints)j.rotationQuaternion.x=.1;},'without bones':()=>{keep.bones=body.skeleton;body.skeleton=null;},'with bones':()=>{body.skeleton=keep.bones;},'bones of somebody else':()=>{body.skeleton=crowd[1].skeleton;},'its own again':()=>{body.skeleton=keep.bones;},'fewer bones a corner':()=>{body.numBoneInfluencers=2;},'four again':()=>{body.numBoneInfluencers=4;},
  'bones as plain matrices':()=>{keep.bones.useTextureToStoreBoneMatrices=false;},'in a picture again':()=>{keep.bones.useTextureToStoreBoneMatrices=true;},
  'another paint':()=>{keep.paint=body.material;body.material=spare;},'seen from both sides':()=>{spare.backFaceCulling=false;},'turned about':()=>{spare.sideOrientation=spare.sideOrientation===0?1:0;},'its own paint':()=>{body.material=keep.paint;},
  'leaves cut deeper':()=>{leaf.alphaCutOff=.7;},'another picture of leaves':()=>{keep.leaves=leaf.albedoTexture;leaf.albedoTexture=yard.tex(99);leaf.albedoTexture.hasAlpha=true;},'the picture is moved':()=>{leaf.albedoTexture.uOffset=.25;},'the first picture':()=>{leaf.albedoTexture=keep.leaves;},'not cut at all':()=>{leaf.transparencyMode=0;},'cut again':()=>{leaf.transparencyMode=1;},'as clear things':()=>{leaf.transparencyMode=2;},'cut, for good':()=>{leaf.transparencyMode=1;leaf.alphaCutOff=.4;},
  'a shadow fades':()=>{instances[0].instancedBuffers.villageShadowFade=.4;twig.instancedBuffers={villageShadowFade:.6};},'and comes':()=>{instances[0].instancedBuffers.villageShadowFade=1;twig.instancedBuffers={villageShadowFade:1};},'one bough less':()=>{shadows.removeShadowCaster(bough);},'one more':()=>{shadows.addShadowCaster(bough,false);},
  'the horse fades':()=>{horse.instancedBuffers.villageShadowFade=.5;},'it stands there again':()=>{horse.instancedBuffers.villageShadowFade=1;},'another value for instances':()=>{horse.registerInstancedBuffer('more',1);horse.instancedBuffers.more=1;},
  'one more of the row':()=>{row.thinInstanceAdd(Matrix.Translation(2,.2,-3));},'less of the row':()=>{row.thinInstanceCount=2;},'a new shape':()=>{MeshBuilder.CreateSphere('ball',{diameter:.7,segments:3},scene).geometry.applyToMesh(turned);},'new corners':()=>{const p=turned.getVerticesData('position');turned.setVerticesData('position',p.map(v=>v*1.1));},
  'somebody new':()=>{keep.new=MeshBuilder.CreateBox('new',{size:.5},scene);keep.new.material=spare;keep.new.position.set(0,1,2);shadows.addShadowCaster(keep.new,false);},'gone for good':()=>{shadows.removeShadowCaster(keep.new);keep.new.dispose();},
  'the light turns':()=>{key.direction=new Vector3(-.6,-1,-.3);},'the light moves':()=>{key.position=new Vector3(9,21,13);},'a wider box':()=>{key.shadowFrustumSize=48;key.shadowMaxZ=70;},'the light hangs from something':()=>{keep.post=new TransformNode('post',scene);keep.post.position.set(1,2,0);key.parent=keep.post;},'the post moves':()=>{keep.post.position.x=-2;},'it hangs no more':()=>{key.parent=null;},'a box of a width of its own':()=>{key.shadowFrustumSize=0;key.orthoLeft=key.orthoBottom=-24;},'a fixed one again':()=>{key.shadowFrustumSize=44;},'another bias':()=>{shadows.bias=.003;gloom.still.generator.bias=.002;},'no bias along the normal':()=>{shadows.normalBias=0;},'and with':()=>{shadows.normalBias=.03;},
  'a listener changes the bias for one caster':()=>{keep.ear=shadows.onBeforeShadowMapRenderMeshObservable.add(m=>{shadows.bias=m===drawn?.01:.003;});},'he is gone':()=>{shadows.onBeforeShadowMapRenderMeshObservable.remove(keep.ear);shadows.bias=.003;},
  'another kind of filter':()=>{shadows.usePoissonSampling=true;},'the first again':()=>{shadows.usePercentageCloserFiltering=true;},'a clip plane':()=>{scene.clipPlane={normal:new Vector3(0,1,0),d:-1,asArray:()=>[0,1,0,-1]};},'none again':()=>{scene.clipPlane=null;},'no skeletons':()=>{scene.skeletonsEnabled=false;},'skeletons':()=>{scene.skeletonsEnabled=true;},
  'a right-handed scene, as the game is':()=>{scene.useRightHandedSystem=true;for(let i=0;i<3;i++)yard.draw();},'one turned about in it':()=>{turned.scaling.x=1;},'turned back':()=>{turned.scaling.x=-1;},'and left again':()=>{scene.useRightHandedSystem=false;for(let i=0;i<3;i++)yard.draw();},
  'a larger map':()=>{shadows.mapSize=1024;},'another program for the maps':()=>{keep.custom=shadows.customShaderOptions;shadows.customShaderOptions={...keep.custom,defines:['#define SOMETHING']};},'the usual one':()=>{shadows.customShaderOptions=keep.custom;},'no shadows':()=>{scene.shadowsEnabled=false;},'shadows':()=>{scene.shadowsEnabled=true;},
 };
 let i=0;for(const [what,change] of Object.entries(steps)){change();same(yard,what);if(i++%2===0||/leaves|cut|bias|light|map|filter|program|bound|shape|caster/.test(what))same(yard,what+', with the still map',true);}
 rest(yard);yard.gloom.still.due=true;const n=counted(()=>yard.draw());assert.equal(n.plain,0,JSON.stringify(laneCounts.whyShade));
});

test('a lost and restored graphics context',async()=>{
 const own=await createYard({gloom:true});rest(own);same(own,'before',true);await own.lose();own.gloom.still.due=true;const seen=own.frame();same(own,'after',true);assert.ok(intoMaps(seen).length>25);
 assert.ok(!JSON.stringify(seen).includes('DEAD'),'something from before the loss is still used');rest(own);own.gloom.still.due=true;const n=counted(()=>own.draw());assert.equal(n.plain,0,JSON.stringify(laneCounts.whyShade));own.scene.dispose();
});

// Forms in a picture, as every phone with WebGL2 keeps them, and in corners of their own.
for(const picture of [true,false])test('people whose faces move are drawn by one program, each with his own forms at work'+(picture?'':', the forms in the corners'),async()=>{
 const own=await createYard({gloom:true}),{scene,crowd}=own,form=(mesh,i,by)=>{const t=new MorphTarget('form'+i,0,scene);t.setPositions(Float32Array.from(mesh.getVerticesData('position'),(v,k)=>v*(k%3===i?by:1)));return t;};
 const faces=crowd.slice(0,3).map((c,n)=>{const mesh=c.meshes[0],all=new MorphTargetManager(scene);all.useTextureToStoreTargets=picture;for(let i=0;i<3;i++)all.addTarget(form(mesh,i,1.1+n*.1));mesh.morphTargetManager=all;return all;});
 // One form each, another one for each of them: the same words of the program, other numbers.
 faces.forEach((all,n)=>{all.getTarget(n).influence=.3+n*.2;});for(let i=0;i<40;i++){own.draw();await new Promise(go=>setTimeout(go,3));}rest(own);
 const bodies=crowd.slice(0,3).map(c=>c.meshes[0]),programs=new Set(bodies.map(m=>m.subMeshes[0].effect));assert.equal(programs.size,1,'one program for the three');assert.equal(faces[0].isUsingTextureForTargets,picture);same(own,'one form each',true);
 own.gloom.still.due=true;const n=counted(()=>own.draw());assert.equal(n.plain,0,JSON.stringify(laneCounts.whyShade));
 faces[0].getTarget(0).influence=.9;same(own,'a stronger one',true);faces[1].getTarget(1).influence=0;faces[1].getTarget(2).influence=.4;same(own,'another one',true);faces[2].getTarget(0).influence=.2;same(own,'one more',true);
 bodies[0].morphTargetManager=null;same(own,'a face at rest',true);bodies[0].morphTargetManager=faces[1];same(own,'the forms of another',true);own.scene.dispose();own.engine.dispose();
});

// (6: a frozen paint whose depth is drawn first; 2, 12: instances turned inside out, thrown away, and their source in the picture; 13: forms of a face.)
for(const seed of [1,2,6,12,13])test('everything changed at random, seed '+seed,async()=>{
 const own=await createYard({gloom:true}),random=randomFrom(seed+40);if(seed!==2)handOver(own);const changes=changesFor(own,random,both),{shadows}=own.lighting,pick=a=>a[Math.floor(random()*a.length)],casters=()=>shadows.getShadowMap().renderList;
 Object.assign(changes,{'caster leaves':()=>{const m=pick(casters());if(m)shadows.removeShadowCaster(m);},'caster comes':()=>{const m=pick([...own.instances,...own.crowd.flatMap(c=>c.meshes),...own.gloom.odd]);if(!m.isDisposed()&&!casters().includes(m))shadows.addShadowCaster(m,false);},'cut-off':()=>{own.gloom.leaves[0].material.alphaCutOff=random();},'fade of a shadow':()=>{const m=pick(own.instances);if(m.instancedBuffers)m.instancedBuffers.villageShadowFade=random();},'shadow lane off a while':()=>{setShadowLane(false);own.draw();setShadowLane(true);},'clear shadows':()=>{shadows.transparencyShadow=random()<.5;shadows.enableSoftTransparentShadow=random()<.5;}});
 const names=Object.keys(changes),done=[];both(true);let draws=0;
 for(let i=0;i<30;i++){
  for(let k=0;k<1+Math.floor(random()*3);k++){const name=pick(names);done.push(name);changes[name]();if(random()<.5)own.draw();}
  const due=random()<.4,what=`round ${i} after ${done.slice(-6).join(' < ')}`;same(own,what,due);draws+=intoMaps(own.frame()).length;if(i%5===4)await new Promise(r=>setTimeout(r,3));
 }
 assert.ok(draws>150,'enough was drawn: '+draws);own.scene.dispose();own.engine.dispose();
});

test('a caster is left out of the moving map only if no point that is seen lies in its shadow; the picture itself is drawn the same',async()=>{
 const own=await createYard({gloom:true});handOver(own);const {scene,camera,lighting,instances,crowd,gloom}=own,{shadows,key}=lighting,random=randomFrom(77),drawn=new Set(),{key:sun}=lighting;both(true);
 watchShadows(shadows,()=>-.02);shadows.onBeforeShadowMapRenderMeshObservable.add(mesh=>drawn.add(mesh));rest(own);
 const casters=[...crowd.flatMap(c=>c.meshes),gloom.odd[1],gloom.odd[2],gloom.leaves[0]];let left=0,kept=0,asked=0;
 const a=new Vector3(),b=new Vector3(),to=new Vector3();
 for(let round=0;round<220;round++){
  camera.alpha=random()*6.283;camera.beta=.5+random()*1.05;camera.radius=2+random()*14;camera.target.set(random()*12-6,random()*2,random()*12-6);camera.maxZ=40+random()*120;
  sun.direction=new Vector3(random()*2-1,-.35-random(),random()*2-1);for(const c of crowd)c.root.position.set(random()*50-25,0,random()*50-25);for(const m of [gloom.odd[1],gloom.odd[2]])m.position.set(random()*50-25,.5,random()*50-25);
  setShadowSight(true);drawn.clear();const n=laneCounts.unseen;own.draw();const out=casters.filter(m=>!drawn.has(m)),light=sun.direction.clone().normalize();kept+=casters.length-out.length;left+=out.length;
  // The whole ground that is seen, and what stands up to two metres over it: every 26th of a side of the picture.
  const w=780,h=360,back=scene.getTransformMatrix().clone().invert();
  for(let i=0;i<=30;i++)for(let k=0;k<=30;k++)for(const y of [0,2]){
   const sx=i/15-1,sy=k/15-1;Vector3.TransformCoordinatesFromFloatsToRef(sx,sy,-1,back,a);Vector3.TransformCoordinatesFromFloatsToRef(sx,sy,1,back,b);b.subtractToRef(a,to);const t=(y-a.y)/to.y;if(!(t>=0&&t<=1))continue;asked++;
   const x=a.x+to.x*t,z=a.z+to.z*t;
   for(const m of out){const ball=m.getBoundingInfo().boundingSphere,c=ball.centerWorld,dx=c.x-x,dy=c.y-y,dz=c.z-z,s=-(dx*light.x+dy*light.y+dz*light.z);if(s<0)continue;const ex=dx+light.x*s,ey=dy+light.y*s,ez=dz+light.z*s;assert.ok(Math.sqrt(ex*ex+ey*ey+ez*ez)>ball.radiusWorld,`${m.name} would darken ${x.toFixed(1)} ${y} ${z.toFixed(1)}, round ${round}`);}
  }
  // The picture: the same draws with and without.
  if(round%20===0){const seen=f=>f.filter(e=>e.target.startsWith('0:'));const with_=seen(own.frame());setShadowSight(false);own.draw();assert.deepEqual(compareFrames(seen(own.frame()),with_),[],'round '+round);}
 }
 assert.ok(left>300,'left out: '+left);assert.ok(kept>300,'drawn: '+kept);assert.ok(asked>1e5);
 // A mirror looks at the world, too: then everybody is drawn. And a map that serves several pictures.
 setShadowSight(true);const count=()=>{const n=laneCounts.unseen;own.draw();return laneCounts.unseen-n;};camera.target.set(200,0,200);own.draw();assert.ok(count()>5);
 const mirror=new RenderTargetTexture('mirror',64,scene,false);mirror.renderList=[own.floor];scene.customRenderTargets.push(mirror);assert.equal(count(),0,'a mirror');mirror.renderList.length=0;assert.ok(count()>5,'it rests');scene.customRenderTargets.length=0;
 shadows.getShadowMap().refreshRate=2;own.draw();own.draw();assert.equal(count()+count(),0,'one map for several pictures');shadows.getShadowMap().refreshRate=1;own.draw();setShadowSight(false);assert.equal(count(),0,'switched off');setShadowSight(true);own.scene.dispose();
});

test('the still map is laid under the moving one by the same draw, whether the helper of the engine does it or its own two triangles',async()=>{
 const own=await createYard({gloom:true}),{scene,lighting,instances,crowd}=own,statics=instances.filter((_,i)=>i%2===0),dynamics=[...crowd.flatMap(c=>c.meshes),...instances.filter((_,i)=>i%2===1)];own.gloom.still.due=false;
 Object.assign(lighting,{scene,gameplayV03:true,touchDevice:true,shadowCasterLists:()=>({statics,dynamics})});const map=lighting.shadows.getShadowMap();map.getCustomRenderList=()=>dynamics;
 const state=lighting.staticShadows=installStaticShadowCache(lighting,{decorate:installVillageShadowFade});assert.ok(state,'the still map is there');
 const compare=what=>{setShortShadowCopy(true);const short=own.frame(),n=state.copies;setShortShadowCopy(false);both(false);const long=own.truth();both(true);assert.equal(state.copies,n+1);refused(short,what);assert.deepEqual(compareFrames(long,short),[],what);assert.ok(intoMaps(short).length>8);};
 for(let i=0;i<60;i++){own.draw();await new Promise(go=>setTimeout(go,2));}const before=state.copies;own.draw();assert.equal(state.copies,before+1,'copied in every picture');assert.ok(state.renders>0);
 compare('at rest');lighting.key.position.x+=1;own.draw();compare('after the light has moved');statics.pop();own.draw();compare('one caster less');crowd[0].root.position.x+=1;compare('somebody walks');
 await own.lose();for(let i=0;i<30;i++){own.draw();await new Promise(go=>setTimeout(go,2));}assert.ok(!JSON.stringify(own.frame()).includes('DEAD'));compare('after a lost context');setShortShadowCopy(true);state.dispose();own.scene.dispose();
});

test('all strengths between two points of the pattern give the same shadow: a strength may be written down by sixteenths',()=>{
 // The program (village-shadow-fade.js), for the sixteen points of its pattern: is this point of the shadow there?
 const mod=(x,y)=>x-y*Math.floor(x/y),two=(x,y)=>2*mod(x+y,2)+mod(y,2),there=(strength,x,y)=>!(strength<.999&&strength<(4*two(mod(x,2),mod(y,2))+two(Math.floor(x/2),Math.floor(y/2))+.5)/16);
 const random=randomFrom(5),pattern=v=>{let bits=0;for(let x=0;x<4;x++)for(let y=0;y<4;y++)if(there(v,x,y))bits|=1<<(4*x+y);return bits;},seen=new Set();
 for(let i=0;i<40000;i++){const v=i<65?i/64:i<98?(i-65)/32:random();const step=shadowStep(v);assert.equal(pattern(step),pattern(v),'strength '+v);if(v<.999)seen.add(step);}
 assert.equal(seen.size,17);assert.equal(shadowStep(1),1);assert.equal(shadowStep(.97),1);assert.equal(shadowStep(.02),0);assert.equal(pattern(0),0,'nothing at all');assert.equal(pattern(.97),0xffff);
 setShadowSteps(false);assert.equal(shadowStep(.33),.33);setShadowSteps(true);
});

test('the lowest ground is looked for again when the box of the light has moved',()=>{
 let asked=0;const lighting={focus:{_x:0,_y:0,_z:0},key:{shadowFrustumSize:56}},low=lowestGround(lighting,(x,z)=>{asked++;return Math.abs(x-21)<1&&Math.abs(z)<1?-4:x*.01;});
 assert.equal(low(),-7);assert.equal(low(),-7);assert.equal(asked,81);lighting.focus._x=300;assert.ok(Math.abs(low()-(3-.42-3))<1e-9);assert.equal(asked,162);
});
