// The mana suppressor under the forest (0.4, user 2026-12-24: "비비앙이 그냥 퇴장하는게 아니라 마력억제기를 부수고 가도록 … 마녀의 동굴이
// 던전화 되도록. 2장에도 반영"). Vivian's own work: three arms of bronze that hold a mana stone down, beside the altar where she keeps
// watch over it, and a small one at the mouth of the cave. She breaks it as she leaves with Elena, in both chapters the same moment
// (elena-fight.js; data/chapter2 c2-fall); from then on both stand broken, and what sleeps in the cave wakes again and again (cave-depths.js).
//
// Two models of one prop (prop-models.js), never both shown: `whole` until it breaks, `broken` after. The one that is not needed is
// not loaded: a cave where it has long been broken has no use for the whole one.
// Lifetime: the visit to the cave (update() builds and drops with the map; release() on leaving the game).
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {loadPropModel} from './prop-models.js';
import {createRift} from './elena-cinema.js';
import {syncCaveNavLayer,releaseCaveNavLayer} from './cave-nav-layers.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {newer} from './cave-new/switch.js';
import {SMALL_SUPPRESSOR} from './cave-new/places.js';

// great: right of the altar, inside the ring of columns. small: at the mouth of the cave, off the way in and clear of the way out
// (within 3 m of -46/47 a step takes you to the forest: it stood there for an evening, seen in play 2026-12-24); its front to
// the open floor in the south, not to the crates beside it (the light that shows the way ended inside them, 2026-12-25). yaw: its front to the room.
export const SUPPRESSORS=Object.freeze({
 map:'witch-cave',
 great:Object.freeze({x:37.7,z:-38.6,yaw:-.69,scale:1,radius:1.45}),
 small:Object.freeze({...newer({x:-46.4,z:40.2,yaw:2.6},SMALL_SUPPRESSOR),scale:.42,radius:.68}),
});
const LAYER='v04-suppressor';
// What the way finder is told, once for all: nothing of it is made anew in a frame.
const STANDS=Object.freeze({key:'stands',obstacles:Object.freeze([SUPPRESSORS.great,SUPPRESSORS.small].map((at,i)=>Object.freeze({id:LAYER+'-'+i,shape:'circle',x:at.x,z:at.z,radius:at.radius,height:at.scale*3,source:LAYER}))),removedIds:Object.freeze([LAYER+'-0',LAYER+'-1'])});
export function createSuppressor({api,load=loadPropModel,rift=createRift}={}){
 // visit: {ground, root, state, models:{whole,broken}, holders:[{at,node}], light, burst}
 let visit=null,failed=null,clock=0;const beam={height:1.9,radius:.5,glow:1,time:0,seal:false,deep:true};// one set of numbers for the light, filled anew each frame
 const world=()=>api.world,ground=(x,z)=>world()?.terrain?.heightAt?.(x,z)??0;
 function release(){
  const v=visit;visit=null;releaseCaveNavLayer(world(),LAYER);if(!v)return;v.gone=true;v.controller.abort();
  for(const key of ['whole','broken'])v.models[key]?.dispose();v.light?.dispose();try{v.root.dispose(false,false);}catch{/* scene gone */}
 }
 function build(){
  const scene=world()?.scene;if(!scene||typeof scene.getUniqueId!=='function'||!world().terrain)return null;
  const root=new TransformNode('v04-suppressors',scene),v={ground:world().ground,scene,root,state:null,want:null,models:{},jobs:{},sets:{},light:null,burst:null,gone:false,controller:new AbortController(),settled:null};
  return v;
 }
 // A model comes once and stands twice: the small one is made of instances of it.
 function fetchModel(v,key){
  return v.jobs[key]??=load(v.scene,'suppressor-'+key,{signal:v.controller.signal}).then(model=>{
   if(v.gone){model.dispose();return false;}
   v.models[key]=model;const set=new TransformNode('v04-suppressor-'+key,v.scene);set.parent=v.root;v.sets[key]=set;
   for(const at of [SUPPRESSORS.great,SUPPRESSORS.small]){
    const holder=new TransformNode('v04-suppressor-'+key+(at===SUPPRESSORS.small?'-small':''),v.scene);holder.parent=set;holder.position.set(at.x,ground(at.x,at.z)-.04,at.z);holder.rotation.y=at.yaw;holder.scaling.setAll(at.scale);
    if(at===SUPPRESSORS.great)for(const node of model.rootNodes)node.parent=holder;
    else for(const mesh of model.meshes)if(mesh.getTotalVertices?.()&&mesh.createInstance){const one=mesh.createInstance(mesh.name+'-small');one.parent=holder;one.isPickable=false;if(mesh.parent!==holder){one.position.copyFrom(mesh.position);if(mesh.rotationQuaternion)one.rotationQuaternion=mesh.rotationQuaternion.clone();else one.rotation.copyFrom(mesh.rotation);one.scaling.copyFrom(mesh.scaling);}}
   }
   for(const mesh of set.getChildMeshes()){mesh.isPickable=false;mesh.metadata={...mesh.metadata,caveNoShadow:true};mesh.computeWorldMatrix(true);mesh.freezeWorldMatrix();}
   set.setEnabled(false);show(v);return true;
  }).catch(error=>{if(error?.name!=='AbortError')console.warn('[MoonForest 0.4] suppressor '+key,error);return false;});
 }
 // (What is not here yet is not left as a hole: the whole one stands until its pieces have come.)
 function show(v){const key=v.state==='broken'&&!v.sets.broken?'whole':v.state;for(const one of ['whole','broken'])v.sets[one]?.setEnabled(one===key);}
 function light(height,radius,glow,time,seal){beam.height=height;beam.radius=radius;beam.glow=glow;beam.time=time;beam.seal=seal;return beam;}
 function lightOf(v){return v.light??=rift(v.scene);}
 return {
  get state(){return visit?.state??null;},get at(){return SUPPRESSORS.great;},
  // Behind the arrival cover: what stands there now, and (soon) what it turns into in this visit.
  prepare({broken=false,soon=false,hidden=false}={}){
   if(hidden)return null;
   if(world()?.mapId!==SUPPRESSORS.map)return null;visit??=build();const v=visit;if(!v)return null;v.state=broken?'broken':'whole';
   const lit=lightOf(v),work=[fetchModel(v,v.state)];if(soon&&!broken)work.push(fetchModel(v,'broken'));
   if(lit)work.push(Promise.resolve(prepareModelShaders({meshes:lit.meshes},{includeInstanceVariants:false,keepPrograms:true})).catch(()=>{}));
   return v.settled=Promise.all(work);
  },
  // The moment itself: the light first, then the crack; what stood whole lies broken under the flash.
  burst({sound=()=>{},flash=()=>{}}={}){const v=visit;if(!v||v.state==='broken'||v.burst)return false;void fetchModel(v,'broken');v.burst={t:0,done:false,sound,flash};sound('gather');return true;},
  get bursting(){return !!visit?.burst;},
  // 0..1: how much of its light shows while it stands whole.
  stir(v){if(visit)visit.stirred=v;},
  update(dt,{mapId,broken=false,hidden=false,soon=false}){
   const w=world();if(mapId!==SUPPRESSORS.map||!w?.scene){if(visit)release();return;}
   if(visit&&visit.ground!==w.ground)release();
   if(!visit){if(failed===w.ground)return;try{visit=build();}catch(error){failed=w.ground;console.warn('[MoonForest 0.4] suppressor skipped',error);}if(!visit)return;}
   const v=visit,G=SUPPRESSORS.great;clock+=dt;
   if(hidden){if(v.state!==null){v.state=null;v.burst=null;show(v);v.light?.setPillar?.(G.x,0,G.z,0);releaseCaveNavLayer(w,LAYER);}return;}
   if(!v.burst){const want=broken||v.broke?'broken':'whole';if(v.state!==want||!v.jobs[want]){v.state=want;void fetchModel(v,want);show(v);}}
   // A game taken up inside the cave has no arrival cover: its pieces come quietly, after the whole one, well before they are needed.
   if(soon&&v.sets.whole&&!v.jobs.broken)void fetchModel(v,'broken');
   try{syncCaveNavLayer(w,LAYER,STANDS);}catch{/* no navigation here */}
   const y=ground(G.x,G.z);
   if(v.burst||v.state==='broken')lightOf(v);
   if(v.burst){
    const b=v.burst;b.t+=dt;const gather=Math.min(1,b.t/.9);
    if(!b.done){v.light?.setPillar?.(G.x,y+.9,G.z,.25+.75*gather*gather,light(1.6+1.2*gather,.55+.35*gather,1.05+gather*.5,clock*1.6,false));
     if(b.t>=.9){b.done=v.broke=true;v.state='broken';show(v);b.flash();b.sound('break');}}
    else{const k=Math.max(0,1-(b.t-.9)/2.6);v.light?.setPillar?.(G.x,y+.6,G.z,Math.max(.3,k),light(3.4+2.2*k,.75+.85*k,1+.65*k,clock,k>.15));if(k<=0)v.burst=null;}
   }else if(v.state==='whole'&&v.stirred>.01){
    // It answers her heart (elena-omen.js).
    lightOf(v)?.setPillar?.(G.x,y+.5,G.z,.85*v.stirred,light(2.6+.8*v.stirred,.5+.2*v.stirred,.9+.5*v.stirred,clock,true));
   }else if(v.state==='broken'){const beat=.5+.5*Math.sin(clock*1.3);v.light?.setPillar?.(G.x,y+1.0,G.z,.2+.1*beat,light(1.9,.5,.75+.25*beat,clock*.6,false));}
   else v.light?.setPillar?.(G.x,y,G.z,0);
  },
  inspect:()=>visit?{state:visit.state,loaded:Object.keys(visit.models),bursting:!!visit.burst}:null,
  release,dispose:release,
 };
}
