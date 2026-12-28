import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {AmbientView} from '../ambient-view.js';
import {applyMonsterToon} from '../monster-toon.js';
import {attachCharacterOutlines,isRuntimeOutline,outlineMaterial} from '../character-outlines.js';
import {inkScreenFadeEnabled} from '../character-ink-shaders.js';
import {PERSON_LOOK,oneLook} from '../npc-look.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {createBossPreparation,preparationCovered} from '../boss-preparation.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {loadOwnedModel} from './owned-model.js';
import {PET_MODELS} from './village-pet-assets.js';
import {closeCracks} from './net-cracks.js';

export const VILLAGE_PETS = Object.freeze([
  {id:'adventurer-dog', origin:[-4.1,13.9], speed:.59, roam:4.2, radius:.22},
  {id:'scarf-cat', origin:[4,6.6], speed:.38, roam:3.3, radius:.15},
  {id:'courier-bird', origin:[1.5,-3.8], speed:.34, roam:2.1, radius:.09},
  {id:'map-mouse', origin:[-4.2,-.2], speed:.22, roam:2.3, radius:.08},
]);
// How far an animal's side stays from the lines of a talk.
const PET_ROOM=.4;
// Half of somebody who stands there, his feet apart.
const BODY_ROOM=.34;
const LOAD_RADIUS=14, HIDE_RADIUS=23, NEAR_PREP_RADIUS=4.5;
const NOTHING=Object.freeze({});
const distance2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

function findPetHome(nav,home,radius){
  if(nav.free(home,radius))return home;
  // A new inn or a stall may cover a former anchor. Keep the pet within
  // its own yard and bound the work even if no adjacent ground is open.
  for(const ring of [.4,1,2]){
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4;
      const next={x:home.x+ring*Math.cos(angle),z:home.z+ring*Math.sin(angle)};
      if(nav.free(next,radius))return next;
    }
  }
  return null;
}

// Endpoints and their swept connection must be walkable. Test a handful of
// local directions only when setting out. No grid searches on the render loop.
export function pickPetStep(nav,origin,at,config,seed) {
  for(let i=0;i<8;i++){
    const angle=(seed+i*.381966)*Math.PI*2;
    const length=config.roam*(.55+.45*Math.abs(Math.sin(i+seed*3)));
    const next={x:origin.x+Math.sin(angle)*length,z:origin.z+Math.cos(angle)*length};
    if(distance2(at,next)<.64||!nav.free(next,config.radius)||!nav.segmentClear(at,next,config.radius))continue;
    return next;
  }
  return null;
}

// Their outer edge alone, in the people's line (user 2026-12-28, over the dog: "강아지, 고양이, 쥐, 새는 내부선 안그려도 될거같은데 너무 지저분해"). The black flecks on the body were no lines but the ink hull,
// seen through cracks of the net. The cracks are filled (net-cracks.js); where a wider one is left, the inside of the body is drawn, and where the body is, the stencil lets no ink through.
function wearOneLine(owner){
  if(!oneLook())return;
  for(const mesh of owner.meshes){
    if(!mesh.material)continue;
    if(!isRuntimeOutline(mesh)){mesh.material.backFaceCulling=false;continue;}
    if(!inkScreenFadeEnabled())continue;
    mesh.material=outlineMaterial(mesh.getScene(),'pet-line');mesh.metadata={...mesh.metadata,outlineTint:new Color3(...PERSON_LOOK.ink)};
  }
}

async function loadVisual(scene,url,id,signal){
  const owner=await loadOwnedModel(scene,url,{signal});
  let root;
  try{
    signal?.throwIfAborted();
    root=new TransformNode('v03-pet-'+id,scene);root.setEnabled(false);
    for(const node of owner.rootNodes)node.parent=root;
    for(const mesh of owner.meshes){mesh.isPickable=false;mesh.receiveShadows=true;}
    const job=createBossPreparation({label:'pet',scene,isCurrent:()=>!signal?.aborted&&!scene.isDisposed});
    for(const group of owner.animationGroups)group.stop();
    if(oneLook())for(const mesh of owner.meshes)if(mesh.getTotalVertices())await job.step('pet-net',()=>closeCracks(mesh));
    await job.step('pet-paint',()=>{
      applyMonsterToon(owner);
      for(const mesh of owner.meshes){
        mesh.metadata={...mesh.metadata,characterStyleOverrideGroup:'wolf',exteriorInkOnly:true};
        if(mesh.material?.metadata?.moonforestMonsterToon)owner.own(mesh.material);
      }
    });
    await job.step('pet-outline',()=>{attachCharacterOutlines(owner,'wolf',{skipBoneProof:true});wearOneLine(owner);});
    await prepareModelShaders(owner,{preparation:job,includeInstanceVariants:false,keepPrograms:false});
    const clips=new Map(owner.animationGroups.map(g=>[g.name,g]));
    let current,sleepClip=null,sleepFrame=0,sleepTime=0;
    return {
      pose(x,y,z,yaw,walking,speed,visible,clock=0){
        root.setEnabled(visible);
        const desired=visible?clips.get(walking?'Walk':'Idle'):null;
        if(current!==desired){
          if(!visible&&current){sleepClip=current;sleepFrame=current.getCurrentFrame();sleepTime=clock;}
          current?.stop();current=desired;
          if(current){
            const rate=walking?speed:1;
            current.start(true,rate);
            const span=current.to-current.from,fps=current.targetedAnimations[0].animation.framePerSecond;
            const phase=current===sleepClip&&span>0?(sleepFrame-current.from+(clock-sleepTime)*fps*rate)%span:0;
            current.goToFrame(current.from+phase);
            sleepClip=null;
          }
        }
        if(visible){root.position.set(x,y,z);root.rotation.y=yaw;}
      },
      dispose(){owner.dispose();root.dispose();}
    };
  }catch(error){owner.dispose();root?.dispose();throw error;}
}

// Created per playable village visit, disposed on title / travel. The pending
// import owns late disposal, even when it finishes in another scene.
export function createVillagePets(world,{models=PET_MODELS,load=loadVisual,view=new AmbientView()}={}){
  let disposed=false,pending=false,still=false,talking=false,clock=0,nearSleepers=false,playerX=0,playerZ=0;const player={x:0,z:0};
  const visit=new AbortController();
  const residents=VILLAGE_PETS.filter(s=>models[s.id]).map((config,i)=>{
    const home={x:config.origin[0],z:config.origin[1]};
    return {config,home,x:home.x,z:home.z,y:world.terrain?.heightAt?.(home.x,home.z)??0,yaw:i*1.4,wait:1.2+i*.85,serial:i,
      target:null,visual:null,nextCheck:0,lastUpdate:0,hidden:true,walking:false,retryAt:0,anchored:false};
  });
  const keepsOut=(x,z,room)=>world.v03?.story?.keepsOut?.(x,z,room)===true;
  // Seconds it sits before it sets out again.
  const restOf=p=>2.5+(p.serial*.618034%1)*5.5;
  const nearer=(b,p,x,z,room)=>{const d=(b.x-x)**2+(b.z-z)**2;return d<room*room&&d<(b.x-p.x)**2+(b.z-p.z)**2;};
  // One more step would bring it into somebody who stands or walks there: the player, the villagers, another animal.
  function underfoot(p,x,z){
    const room=BODY_ROOM+p.config.radius;player.x=playerX;player.z=playerZ;if(nearer(player,p,x,z,room))return true;
    const cast=world.v03?.story?.people;if(cast)for(let i=0;i<cast.length;i++){const one=cast[i];if(one.npc?.clue===true)continue;const at=one.visual?.position??one;if(nearer(at,p,x,z,room))return true;}
    for(const other of residents)if(other!==p&&other.visual&&nearer(other,p,x,z,p.config.radius+other.config.radius+.06))return true;
    return false;
  }
  function tickPet(p,elapsed){
    // A told picture is up: it sits where it is, and walks into no shot of it.
    if(still){p.target=null;p.wait=Math.max(p.wait,.5);return false;}
    if(!p.target){
      p.wait-=elapsed;
      if(p.wait<=0){
        p.target=pickPetStep(world.navigation,p.home,p,p.config,(++p.serial*.618034)%1);
        if(!p.target)p.wait=2;
      }
    }
    let walking=false;
    if(p.target){
      const dx=p.target.x-p.x,dz=p.target.z-p.z,d=Math.hypot(dx,dz);
      // A step that ends a hair before the place is the end of the way too. Until 2026-12-28 that hair (under a millimetre) was never walked and no
      // other way was chosen: one of the cat's ways in six ended so at 60 frames a second, and it stood there for the rest of the visit.
      if(d<=.004){p.target=null;p.wait=restOf(p);return false;}
      const desired=Math.atan2(dx,dz),diff=wrap(desired-p.yaw);
      p.yaw+=Math.sign(diff)*Math.min(Math.abs(diff),4.8*elapsed);
      if(Math.abs(wrap(desired-p.yaw))<.25){
        const step=Math.min(d,p.config.speed*elapsed),x=p.x+dx/d*step,z=p.z+dz/d*step,room=PET_ROOM+p.config.radius;
        // Two talk there, or their picture is taken from there (talk-room.js): it stops short of it and thinks of something else.
        // Nor into anybody's feet.
        if(keepsOut(x,z,room)&&!keepsOut(p.x,p.z,room)||underfoot(p,x,z)){p.target=null;p.wait=.8+(p.serial%3)*.5;}
        else{
          p.x=x;p.z=z;walking=step>0;
          if(step>=d){p.target=null;p.wait=restOf(p);}
        }
      }
    }else if(!talking){
      const pdx=playerX-p.x,pdz=playerZ-p.z,pd2=pdx*pdx+pdz*pdz;
      if(pd2>.04&&pd2<=12.25){
        const diff=wrap(Math.atan2(pdx,pdz)-p.yaw);
        p.yaw+=Math.sign(diff)*Math.min(Math.abs(diff),3.2*elapsed);
      }
    }
    return walking;
  }
  function advance(p,hidden){
    const elapsed=Math.max(0,clock-p.lastUpdate),wasHidden=p.hidden,previousYaw=p.yaw;
    p.lastUpdate=clock;p.nextCheck=clock+1;p.hidden=hidden;
    const walking=elapsed>0?tickPet(p,elapsed):p.walking;
    if(walking&&elapsed>0)p.y=world.terrain?.heightAt?.(p.x,p.z)??0;
    if(hidden){
      if(!wasHidden)p.visual.pose(p.x,p.y,p.z,p.yaw,false,1,false,clock);
    }else if(wasHidden||walking||p.walking||previousYaw!==p.yaw){
      p.visual.pose(p.x,p.y,p.z,p.yaw,walking,1,true,clock);
    }
    p.walking=walking;
  }
  // Camera input/follow can rotate the actual camera after the gameplay tick.
  // Wake a newly revealed pet before mesh selection, even on a fast turn.
  const draw=world.scene?.onBeforeRenderObservable;
  const observer=draw?.add(()=>{
    if(!nearSleepers||disposed)return;
    const camera=view.camera,viewId=view.viewId,projId=view.projId,valid=view.valid;
    view.prepare(world,false);
    if(valid&&view.valid&&camera===view.camera&&viewId===view.viewId&&projId===view.projId)return;
    for(const p of residents){
      if(p.hidden&&p.visual&&(p.x-playerX)**2+(p.z-playerZ)**2<=HIDE_RADIUS**2&&!view.hidden(p.x,p.y+.5,p.z,1.3))advance(p,false);
    }
  });
  // One pet's model, hidden at its home. One at a time (pending).
  function bring(p){
    if(!p.anchored){
      const free=findPetHome(world.navigation,p.home,p.config.radius);
      if(!free){p.retryAt=clock+5;return null;}
      p.home={x:free.x,z:free.z};p.x=free.x;p.z=free.z;p.anchored=true;
    }
    pending=true;
    return Promise.resolve().then(()=>disposed?null:load(world.scene,models[p.config.id],p.config.id,visit.signal)).then(visual=>{
      if(!visual)return;
      if(disposed){visual.dispose();return;}
      p.visual=visual;p.lastUpdate=clock;p.nextCheck=0;
      p.y=world.terrain?.heightAt?.(p.x,p.z)??0;
      visual.pose(p.x,p.y,p.z,p.yaw,false,1,false);
    }).catch(error=>{
      p.retryAt=clock+15;
      if(!disposed)console.warn('[MoonForest] village pet loading failed',p.config.id,error);
    }).finally(()=>{pending=false;});
  }
  return {
    // told: a told scene has the screen (stage-director.js): they stay where they are, alive.
    update(dt,player,{told=false}=NOTHING){
      if(disposed||!player||!residents.length||!world.navigation)return;
      still=told;talking=world.v03?.story?.chatting===true;
      clock+=Math.max(0,Math.min(.25,dt));
      nearSleepers=false;playerX=player.x;playerZ=player.z;
      let viewReady=false;
      let candidate=null,best=LOAD_RADIUS**2;
      for(const p of residents){
        const d2=distance2(p,player);
        // Pets only receive shadows. No offscreen pet can cast one into view.
        if(!viewReady && (p.visual ? d2<=HIDE_RADIUS**2 : !pending&&d2<best&&clock>=p.retryAt)){
          view.prepare(world,false);viewReady=true;
        }
        if(!p.visual){
          if(d2<best&&!pending&&clock>=p.retryAt&&(d2<NEAR_PREP_RADIUS**2||!view.hidden(p.x,p.y+.5,p.z,1.3))){
            candidate=p;best=d2;
          }
          continue;
        }
        const hidden=d2>HIDE_RADIUS**2||view.hidden(p.x,p.y+.5,p.z,1.3);
        if(hidden&&d2<=HIDE_RADIUS**2)nearSleepers=true;
        if(hidden&&p.hidden&&clock<p.nextCheck)continue;
        // One-second offscreen steps preserve activity. On a turn, the same
        // clock advances the actor before its first visible pose is presented.
        advance(p,hidden);
      }
      if(candidate)bring(candidate);
    },
    // Behind the arrival picture (chapter-resident-visits.js awaits this inside the arrival): every pet is loaded,
    // painted, outlined and its programs made there, one after another. Until 2026-12-05 a pet was loaded when the
    // hero first came within 14 m of it, in play (S23 records: outline up to 243 ms, programs 26-54 ms a pet).
    // Not behind a cover (a visit entered from the frame loop) the pets keep loading by distance as before.
    async prepare(){
      if(!preparationCovered())return;
      for(const p of residents){
        if(disposed||!world.navigation)return;
        if(p.visual||pending||clock<p.retryAt)continue;
        await bring(p);
      }
    },
    dispose(){
      if(disposed)return;
      disposed=true;visit.abort();if(observer)draw.remove(observer);
      for(const p of residents){p.visual?.dispose();p.visual=null;}
    }
  };
}
