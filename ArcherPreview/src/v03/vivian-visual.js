import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {applyMonsterToon} from '../monster-toon.js';
import {applyNpcLook} from '../npc-look.js';
import {attachCharacterOutlinesAsync} from '../character-outlines.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {prepareNpcInteriorInk} from '../character-interior-ink.js';
import {createBossPreparation} from '../boss-preparation.js';
import {initializeVillageMeshopt} from '../village-meshopt.js';
import {initializeVillageKtx2} from '../village-ktx2.js';
import {loadOwnedModel} from './owned-model.js';
import {createActorVisual} from './placeholder-actor.js';
import {VIVIAN_CAST} from './cast-catalog.js';
import {createCastLife} from './cast-life.js';

const initialize=()=>Promise.all([initializeVillageMeshopt(),initializeVillageKtx2()]);
export function createVivianVisual(world,{load=loadOwnedModel,initializeDecoders=initialize}={}){
  const scene=world.scene,root=new TransformNode('v03-actor-elena-fall-vivian',scene);
  root.setEnabled(false);
  let fallback=null,disposed=false,asset=null,life=null,current=null,requested='Idle_4',ready=false,visible=false,alpha=1;
  const groups=new Map(),job=createBossPreparation({label:'vivian',scene,isCurrent:()=>!disposed&&!scene.isDisposed});
  function applyVisibility(){
    const list=asset?.meshes??fallback?.meshes??[];
    for(let i=0;i<list.length;i++)list[i].visibility=alpha;
    if(life?.lids)life.lids.mesh.visibility=alpha;
  }
  function setVisibility(value){
    alpha=value>=.999?1:Math.max(0,Math.min(1,value));
    applyVisibility();
  }
  function play(name,speed=1){
    requested=name;
    const group=groups.get(name);
    if(!ready||!group||!root.isEnabled())return;
    if(current===group){group.speedRatio=speed;return;}
    // prepare() leaves Idle_4 started and paused on its first frame (the pose the programs are built in).
    // AnimationGroup.start() returns at once for a started group, paused or not, so it is stopped first:
    // asked for as the first clip (a model that settles after she has walked in), she stood on that frame.
    current?.stop();if(group.isStarted)group.stop();current=group;group.speedRatio=speed;group.start(name!=='Hand_on_Hip_Gesture');
  }
  function dispose(){
    if(disposed)return;disposed=true;job.cancel();groups.clear();current=null;life?.dispose();life=null;
    asset?.dispose();asset=null;fallback?.dispose();root.dispose();
  }
  async function prepare(){
    try{
      await initializeDecoders();job.check();
      const model=await load(scene,VIVIAN_CAST.url,{signal:job.signal});
      if(disposed||scene.isDisposed){model.dispose();return;}
      asset=model;
      root.setEnabled(false);
      for(const node of model.rootNodes)node.parent=root;
      for(const group of model.animationGroups){group.stop();groups.set(group.name,group);}
      const idle=groups.get('Idle_4');idle?.start(true);idle?.goToFrame(idle.from);idle?.pause();
      await job.step('vivian-toon',()=>{
        for(const mesh of model.meshes){mesh.isPickable=false;mesh.receiveShadows=true;}
        applyMonsterToon(model);
        for(const mesh of model.meshes){
          if(mesh.material){
            model.own(mesh.material);
            if(mesh.material.transparencyMode===0){mesh.material.transparencyMode=null;mesh.material.forceDepthWrite=true;}
          }
          if(mesh.getTotalVertices?.())mesh.metadata={...mesh.metadata,moonforestAlphaWarm:true};
        }
        world.lighting?.registerMeshes?.(model.meshes);
      });
      await attachCharacterOutlinesAsync(model,'scarecrow',job);
      await job.step('vivian-npc-ink',()=>applyNpcLook(model,VIVIAN_CAST.look,{root,referenceHeight:VIVIAN_CAST.height,baseScale:1}));
      await prepareModelShaders(model,{preparation:job,includeInstanceVariants:false});
      await prepareNpcInteriorInk(model,job);job.check();
      // She blinks and breathes; where she looks is the scene's (elena-fight.js).
      life=await createCastLife({scene,key:'vivian',asset:model,root,alive:()=>!disposed&&asset===model});life?.set({look:false});job.check();
      ready=true;
      root.setEnabled(visible);
      applyVisibility();
      if(visible)play(requested);
    }catch(error){
      if(disposed)return;
      job.cancel();groups.clear();life?.dispose();life=null;asset?.dispose();asset=null;
      fallback=createActorVisual(scene,'vivian',{id:'vivian-load-fallback'});fallback.root.parent=root;
      root.setEnabled(visible);applyVisibility();
      console.warn('[MoonForest] Vivian model unavailable',error);
    }
  }
  const settled=prepare();
  return {root,settled,place(x,y,z,yaw){root.position.set(x,y,z);root.rotation.y=yaw;},
    show(on){
      visible=!!on;
      if(!ready&&!fallback){root.setEnabled(false);return;}
      root.setEnabled(visible);
      if(visible){applyVisibility();play(requested);}else{current?.stop();current=null;}
    },
    setVisibility,play,dispose};
}
