// Who throws a shadow into which map: from the table that asks only what moves (src/shadow-caster-table.js), against the two loops over all casters
// (scene-lighting.js), in the same instant, while things walk, fade, are hidden, moved, taken away and the box of the light goes along.
import test from 'node:test';
import assert from 'node:assert/strict';
import {FreeCamera,Mesh,MeshBuilder,NullEngine,Scene,StandardMaterial,Vector3} from '@babylonjs/core';
import {VillageActiveCandidates} from '../src/village-active-candidates.js';
import {setActiveMeshBoard} from '../src/active-mesh-board.js';
import {installShadowCasterCulling} from '../src/scene-lighting.js';
import {setCasterTable} from '../src/shadow-caster-table.js';
import {markStaticShadowCaster} from '../src/static-shadow-cache.js';
import {setShadowFade} from '../src/village-shadow-fade.js';
import {MOVERS} from '../src/shadow-sight.js';

const random=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;
function place(){
 const engine=new NullEngine({renderWidth:800,renderHeight:400});engine.getCaps().instancedArrays=true;const scene=new Scene(engine),camera=new FreeCamera('eye',new Vector3(0,30,-60),scene);camera.setTarget(Vector3.Zero());scene.activeCamera=camera;
 const rnd=random(5),candidates=new VillageActiveCandidates(scene,{holdLod:true,guard:'events',view:true}),paint=new StandardMaterial('paint',scene),line=new StandardMaterial('Outline paint',scene),map={renderList:[]},unready=new Set();
 const sources=[0,1,2].map(k=>{const mesh=MeshBuilder.CreateBox('house'+k,{size:2+k},scene);mesh.material=paint;mesh.position.y=-400;mesh.registerInstancedBuffer('villageShadowFade',1);return mesh;}),still=[],walkers=[];
 const stand=(name,x,z)=>{const one=sources[Math.floor(rnd()*3)].createInstance(name);one.position.set(x,0,z);one.instancedBuffers.villageShadowFade=1;one.computeWorldMatrix(true);one.freezeWorldMatrix();candidates.add(one);markStaticShadowCaster(one);still.push(one);map.renderList.push(one);return one;};
 for(let i=0;i<160;i++){stand('stand'+i,(rnd()-.5)*140,(rnd()-.5)*140);
  if(i%8===0){const man=MeshBuilder.CreateBox('man'+i,{size:1},scene);man.material=paint;man.position.set((rnd()-.5)*60,0,(rnd()-.5)*60);if(i%16===0)man.skeleton={bones:[],prepare(){}};walkers.push(man);map.renderList.push(man);const ink=MeshBuilder.CreateBox('man'+i+'_Outline',{size:1},scene);ink.material=line;map.renderList.push(ink);}}
 // Marked as still, but no still thing of the map's list: it is asked on every frame.
 const shade=new Mesh('shade',scene);MeshBuilder.CreateBox('b',{size:1},scene).geometry.applyToMesh(shade);markStaticShadowCaster(shade);map.renderList.splice(7,0,shade);
 const lighting={scene,gameplayV03:true,key:{direction:new Vector3(.65,-1,-.45),shadowFrustumSize:56},focus:Vector3.Zero(),staticShadows:{active:true,levels:0,readyFor:mesh=>!unready.has(mesh)}};
 const shadows={getShadowMap:()=>map};installShadowCasterCulling(shadows,lighting);
 return {shadows,engine,scene,camera,candidates,lighting,map,still,walkers,unready,rnd,stand,shade,frame(){scene._frameId++;scene._renderId++;engine.currentRenderPassId=camera.renderPassId;scene.updateTransformMatrix(true);scene._evaluateActiveMeshes();},dispose(){setActiveMeshBoard(true);setCasterTable(true);candidates.dispose();for(const man of walkers)man.skeleton=null;scene.dispose();engine.dispose();}};
}
const names=list=>list.map(mesh=>mesh.name);
test('the same casters in the same order as from the whole list, whatever happens to them',t=>{
 const stage=place();t.after(stage.dispose);const {lighting,map,still,walkers,unready,rnd,stand,shade,shadows}=stage;let frames=0,most=0,moved=0,resting=0;
 for(let i=0;i<1500;i++){
  for(const man of walkers){man.position.x+=(rnd()-.5)*.6;man.position.z+=(rnd()-.5)*.6;man.computeWorldMatrix(true);}
  const one=still[Math.floor(rnd()*still.length)],calm=i%3!==0;
  if(!calm)switch(i/3%12){
   case 0:one.setEnabled(!one.isEnabled(false));break;
   case 1:one.isVisible=!one.isVisible;break;
   case 2:setShadowFade(one,rnd()<.5?.001+rnd()*.999:1);break;
   case 3:unready.has(one)?unready.delete(one):null;break;
   case 4:{const more=stand('more'+i,(rnd()-.5)*80,(rnd()-.5)*80);unready.add(more);break;}
   case 5:unready.clear();break;
   case 6:one.unfreezeWorldMatrix();one.position.x+=5;one.computeWorldMatrix(true);one.freezeWorldMatrix();break;
   case 7:lighting.focus.set((rnd()-.5)*60,0,(rnd()-.5)*60);break;
   case 8:lighting.key.shadowFrustumSize=rnd()<.5?56:40;break;
   case 9:{const at=map.renderList.indexOf(one);if(at>=0)map.renderList.splice(at,1);else map.renderList.push(one);break;}
   case 10:map.renderList=map.renderList.slice().reverse();break;
   case 11:shade.setEnabled(!shade.isEnabled(false));break;
  }
  stage.frame();
  setCasterTable(true);const got=lighting.shadowCasterLists();
  // Who draws the map gets those that may move, before anybody asks whether they stand in the box of the light, and of those that rest the round space they fill.
  const movers=shadows[MOVERS](),own=movers.list.filter((mesh,k)=>{const b=4*movers.at[k],r=movers.ball[b+3];if(r<0)return movers.asks(mesh);resting++;const ball=mesh.getBoundingInfo().boundingSphere,c=ball.centerWorld;assert.deepEqual([...movers.ball.slice(b,b+4)],[c.x,c.y,c.z,ball.radiusWorld]);return true;});
  const a=[names(got.statics),names(got.dynamics)];assert.deepEqual(names(own),a[1],'handed over, frame '+i);setCasterTable(false);assert.equal(shadows[MOVERS](),null);const full=lighting.shadowCasterLists();
  assert.deepEqual(a,[names(full.statics),names(full.dynamics)],`frame ${i} step ${i/3%12}`);frames++;most=Math.max(most,full.statics.length);moved+=full.dynamics.length;
 }
 const {stats}=lighting.casterTable;assert.equal(stats.mismatches,0,'every change was heard');assert.ok(most>30&&moved>5000&&resting>2000,`${most} ${moved} ${resting}`);assert.ok(stats.redone<frames*.45,`${stats.redone} of ${frames} frames asked everybody`);
});
test('a shadow of no strength is in neither map, one that is coming is among those that move, a whole one stands still',t=>{
 const stage=place();t.after(stage.dispose);const {lighting,still,shadows}=stage;setCasterTable(true);stage.frame();lighting.shadowCasterLists();const one=lighting.shadowCasterLists().statics[3];
 const where=()=>{stage.frame();const {statics,dynamics}=lighting.shadowCasterLists();return [statics.includes(one),dynamics.includes(one),shadows[MOVERS]().list.includes(one)];};
 assert.deepEqual(where(),[true,false,false]);setShadowFade(one,.5);assert.deepEqual(where(),[false,true,true]);setShadowFade(one,0);assert.deepEqual(where(),[false,false,false]);setShadowFade(one,.0625);assert.deepEqual(where(),[false,true,true]);setShadowFade(one,1);assert.deepEqual(where(),[true,false,false]);assert.ok(still.includes(one));
});
test('a quiet place asks only what moves, and a map that is left is let go of',t=>{
 const stage=place();t.after(stage.dispose);const {lighting,walkers}=stage;setCasterTable(true);
 for(let i=0;i<4;i++){stage.frame();lighting.shadowCasterLists();}const {stats}=lighting.casterTable,before=stats.redone;
 for(let i=0;i<60;i++){walkers[0].position.x+=.1;stage.frame();lighting.shadowCasterLists();}
 assert.equal(stats.redone,before);assert.equal(stats.asked,walkers.length+1);assert.deepEqual(names(lighting.casterTable.lists.all).length>0,true);
 lighting.casterTable.release();assert.equal(lighting.casterTable.known.length+lighting.casterTable.lists.statics.length+lighting.casterTable.lists.dynamics.length,0);
});
