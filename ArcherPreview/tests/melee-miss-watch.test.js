import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {FreeCamera,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {GLTFFileLoader} from '@babylonjs/loaders/glTF/glTFFileLoader.js';
import {readRuntimeGltf} from './helpers/read-runtime-gltf.js';
import {CharacterAnimator} from '../src/animation.js';
import {BossBattle} from '../src/boss-battle.js';
import {configurePlayerSize} from '../src/player-dimensions.js';
import {PlayerMeleeAim,meleeApproachPoint} from '../src/player-melee-aim.js';
import {PLAYER_STRIKE_AIM_YAW,PlayerStrikeSampler} from '../src/player-strikes.js';
import {createChapterEnemyFactory} from '../src/v03/chapter-enemy-encounter.js';
import {STRIKE_LUNGE,strikeLungeStep,applyStrikeTravel} from '../src/v03/strike-approach.js';
import {setHitScale} from '../src/hit-scale.js';
import {orderPoseNodes,refreshPoseMatrices} from '../src/pose-matrices.js';
import {createMonsterForestTerrain} from '../src/monster-forest-terrain.js';
import {FOREST_RADIUS,forestObstacles} from '../src/monster-forest-layout.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {MeleeMissWatch} from '../src/melee-miss-watch.js';

const base=new URL('../public/assets/',import.meta.url);
const manifest=id=>JSON.parse(readFileSync(new URL(id+'.json',base)));
async function loadRig(scene,url){
  let gltf;
  if(url.pathname.endsWith('.glb')){
    const bytes=readFileSync(url),end=20+bytes.readUInt32LE(12);
    gltf=JSON.parse(bytes.toString('utf8',20,end));
    gltf.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(end+8).toString('base64');
  }else{
    const decoded=await readRuntimeGltf(url);gltf=decoded.gltf;
    for(const b of gltf.buffers)if(b.uri)b.uri='data:application/octet-stream;base64,'+decoded.files.get(b.uri).data.toString('base64');
  }
  delete gltf.extensionsRequired;delete gltf.extensionsUsed;
  const loader=new GLTFFileLoader();loader.skipMaterials=true;
  const asset=await loader.loadAssetContainerAsync(scene,{json:gltf},'');
  for(const group of asset.animationGroups)group.stop();
  return asset;
}

test('MeleeMissWatch classifies sight-blocked, blade-gap, deflected and retains no actor refs',async t=>{
  const terrain=createMonsterForestTerrain();
  const nav=new VillageNavigation(forestObstacles());
  const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
  scene.activeCamera=new FreeCamera('camera',new Vector3(0,2,6),scene);
  const world={scene,mapId:'monster-forest',release:'moonforest-0.3',terrain,navigation:nav,shadows:{addShadowCaster(){},removeShadowCaster(){}},v03:{playing:true}};
  const watch=new MeleeMissWatch({now:()=>1234});
  let currentActionId=null;
  const battle=new BossBattle(world,()=>{},(_pos,_dmg,_heavy,kind)=>{if(kind==='enemy')watch.noteHit(currentActionId);});
  const factory=createChapterEnemyFactory({world,battle,incremental:false,loadModel:loadRig,mountWeapon:()=>({ready:Promise.resolve(true),dispose(){}})});
  t.after(()=>{factory.dispose();battle.hide();scene.dispose();engine.dispose();setHitScale({});});
  setHitScale({playerStrike:1.15,monsterHurt:1.15,playerHurt:1.15});

  const cfg=manifest('warrior-v3-mobile4k'),asset=await loadRig(scene,new URL(cfg.model,base)),player=new TransformNode('player',scene);
  asset.addAllToScene();for(const n of [...asset.meshes,...asset.transformNodes])if(!n.parent)n.parent=player;
  const dimensions=configurePlayerSize(player,cfg,{warrior:true}),animator=new CharacterAnimator(asset.animationGroups,cfg.animations);
  const pose=orderPoseNodes([player,...asset.transformNodes,...asset.meshes]),sword=asset.meshes.find(n=>n.name==='Golden_Oathblade'),aim=new PlayerMeleeAim(asset);
  const foe=(await factory.create({kind:'goblin-shaman',id:'inner-guard-1',x:10,z:-31.3,player})).encounter;

  let serial=0;
  function runCase({px,pz,fx,fz,state='slash',withAim=true,deflectAt=-1}){
    aim.reset();animator.transition('idle',{clipTime:0,actionId:null,blendDuration:0});animator.update(1);
    player.position.set(px,terrain.heightAt(px,pz),pz);
    foe.actor.position.set(fx,terrain.heightAt(fx,fz),fz);
    foe.actor.rotation.y=Math.atan2(px-fx,pz-fz);
    foe.brain.hp=foe.brain.maxHp;foe.brain.engaged=true;foe.brain.returning=false;foe.brain.stagger=0;foe.brain.change('idle','idle');
    foe.gate.reset();
    foe.animator.transition('idle',{clipTime:0,actionId:null,blendDuration:0});foe.animator.update(0.1);
    foe.actor.computeWorldMatrix(true);foe.prepareContactPose(player,{state:'idle'});scene.render();
    const first=meleeApproachPoint(foe,new Vector3());
    const correction=PLAYER_STRIKE_AIM_YAW[state]??0;
    player.rotation.y=Math.atan2(first.x-player.position.x,first.z-player.position.z)+correction;
    const sampler=new PlayerStrikeSampler(),ledger={},actionId=++serial;
    currentActionId=actionId;
    const duration=animator.durations[state],dt=1/60;
    const hpBefore=foe.brain.hp;
    for(let frame=0,time=0;time<=duration;frame++,time+=dt){
      const action={actionId,state,clipTime:time};
      aim.restore();animator.transition(state,action);animator.update(dt);
      if(time===0&&withAim)aim.begin(action,player,foe,true);
      const step=strikeLungeStep(ledger,player,action,STRIKE_LUNGE[state],foe,foe,false,dimensions.ratio,duration,dt,true);
      if(step>0)applyStrikeTravel(player,action,player.rotation.y-correction,step,world,[foe],FOREST_RADIUS,dimensions);
      terrain.place(player.position);
      scene.render();refreshPoseMatrices(pose);
      if(withAim)aim.apply(action,player,dt);
      let sample=sampler.sample(action,sword,null,true,player.rotation.y,0,dimensions);
      if(deflectAt>=0&&frame>=deflectAt&&sample?.contacts?.length){watch.noteDeflect(actionId);sample=null;watch.observe('monster-forest',player,action,sample,[foe],nav,aim,false);break;}
      watch.observe('monster-forest',player,action,sample,[foe],nav,aim,false);
      foe.poseAndContacts(player,action,sample,null);
    }
    // End of swing flushes any missed action.
    watch.observe('monster-forest',player,{state:'idle',actionId:null},null,[foe],nav,aim,false);
    aim.restore();
    return hpBefore-foe.brain.hp;
  }

  // 1) Normal uphill shaman swing near inner-guard hits cleanly -> 0 miss records.
  const dmg1=runCase({px:10,pz:-24.5,fx:10,fz:-22.9,withAim:true});
  assert.ok(dmg1>0,'ordinary uphill shaman swing lands');
  assert.equal(watch.snapshot().length,0,'hitting swing leaves no miss record');

  // 2) Real monster-forest obstacle between player and shaman (inner-guard-1 boulder/trees at (2,-21.3) vs (3.8,-21.3)).
  const dmg2=runCase({px:3.8,pz:-21.3,fx:2,fz:-21.3,withAim:true});
  assert.equal(dmg2,0,'obstacle blocks real encounter hit');
  const recSight=watch.snapshot().at(-1);
  assert.equal(recSight.reason,'sight-blocked');
  assert.equal(recSight.foeKind,'goblin-shaman');
  assert.ok(typeof recSight.blockerId==='string'&&recSight.blockerId.length>0,'records obstacle id');

  // 3) Steep monster-forest hill (35,-40) uphill at 2.2 m: clear sight but 3D blade-gap miss.
  const gx=terrain.heightAt(35.5,-40)-terrain.heightAt(34.5,-40);
  const gz=terrain.heightAt(35,-39.5)-terrain.heightAt(35,-40.5);
  const gl=Math.hypot(gx,gz),ux=gx/gl,uz=gz/gl;
  const dmg3=runCase({px:35-ux*1.1,pz:-40-uz*1.1,fx:35+ux*1.1,fz:-40+uz*1.1,withAim:true});
  assert.equal(dmg3,0,'steep 2.2m uphill swing misses geometrically');
  const recGap=watch.snapshot().at(-1);
  assert.equal(recGap.reason,'blade-gap');
  assert.ok(recGap.minGap>0,'records positive 3D blade gap');
  assert.ok(recGap.dy>1.5,'records uphill elevation delta');
  assert.equal(recGap.aimMatched,true,'records that PlayerMeleeAim tracked this shaman');

  // 4) Stone deflection during the swing records 'deflected'.
  const dmg4=runCase({px:10,pz:-24.5,fx:10,fz:-22.9,withAim:true,deflectAt:24});
  assert.equal(dmg4,0,'deflected swing deals no damage');
  assert.equal(watch.snapshot().at(-1).reason,'deflected');

  // 5) Records contain only plain JSON-serializable scalars/arrays and reset clears them.
  const json=JSON.stringify(watch.snapshot());
  assert.equal(JSON.parse(json).length,3);
  watch.reset();
  assert.equal(watch.snapshot().length,0);
});
