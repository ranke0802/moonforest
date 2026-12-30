// The witch cave's west gate (2026-12-08, user: "서쪽길을 창살로"). Iron bars close the west route
// (entry -> refuge -> laboratory, witch-cave-layout.js CAVE_ROUTES[0]) at its narrowest bend, so the
// first way in is the east route. A hand winch on the refuge side opens them, and from then on the west
// route is the short way back to the entrance. The gate stays open in the save once opened, and is open
// whenever the cave is cleared (the caller's `cleared`).
//
// Models: the cave's own iron gate leaf (two, a double gate) and hand winch, instanced from the map's
// loaded scenery source (world.villagePrepared), so nothing new is downloaded and the cave's lighting,
// fog and LOD apply. Until a source is there, block stand-ins (placeholder-actor.js) take their place.
// Collision: one box over the navigation, like the story wagon (story.js wagonCollision): the map's
// navigation is wrapped, never edited, and only weakly held.
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {instantiateStaticMap} from '../static-map-instances.js';
import {createPropVisual} from './placeholder-actor.js';
import {syncCaveNavLayer,releaseCaveNavLayer} from './cave-nav-layers.js';
import {CAVE_NEW} from './cave-new/switch.js';
import {GATE} from './cave-new/places.js';

// yaw: the outer side looks along (sin, cos): 0 in the old cave, whose bars run along the world's x. The new cave bars its back stair with them (the winch at its foot).
const OLD_GATE=Object.freeze({
 map:'witch-cave',yaw:0,
 // The bars run across the corridor (local x = world x); the entrance side is +z.
 x:-34.85,z:32,halfWidth:2.6,halfDepth:.2,
 leaf:Object.freeze({asset:'cave-09-iron-gate-leaf',scale:.9,width:2.25,open:1.45,seconds:1.6}),
 // On the refuge side, along the west wall (its long axis along z).
 winch:Object.freeze({asset:'cave-10-hand-winch',x:-35.9,z:29.2,yaw:Math.PI/2,scale:1,halfWidth:1.07,halfDepth:.55}),
 // Where E works (from the winch's middle), and where the bars are felt from outside.
 reach:2.1,feel:2.4,
});
export const CAVE_GATE=CAVE_NEW?Object.freeze({...OLD_GATE,x:GATE.x,z:GATE.z,yaw:GATE.yaw,halfWidth:GATE.halfWidth,leaf:Object.freeze({...OLD_GATE.leaf,scale:1.12,width:2.72}),winch:Object.freeze({...OLD_GATE.winch,...GATE.winch})}):OLD_GATE;
const HINGES=[-1,1];

export function createCaveGate({api,hud,t,storage,touch=false}){
 const G=CAVE_GATE,turnC=Math.cos(G.yaw),turnS=Math.sin(G.yaw);
 // A place by the gate: across (its own x) and out (its own z), in the world.
 const gateX=(across,out)=>G.x+across*turnC+out*turnS,gateZ=(across,out)=>G.z-across*turnS+out*turnC,acrossOf=p=>(p.x-G.x)*turnC-(p.z-G.z)*turnS,outOf=p=>(p.x-G.x)*turnS+(p.z-G.z)*turnC;
 let key='v03-cave-gate-v1',opened=false,cleared=false;
 let visit=null;// {ground,root,leaves:[{hinge,side,model}],winch,winchModel,swing,blockState}
 let near=false,toldAt=-Infinity,clock=0,promptLang=null,prompt=null;
 // A visit whose scene could not take the gate (a test stage, a scene torn down) is not retried every frame.
 let failedGround=null;
 const world=()=>api.world;
 function load(){opened=false;try{opened=storage()?.getItem(key)==='1';}catch{/* closed */}}
 function save(){try{storage()?.setItem(key,'1');}catch{/* open for this visit */}}
 const isOpen=()=>opened||cleared;

 // ----- visuals -----
 function sourceFor(asset){return world()?.villagePrepared?.assets?.get(asset)?.source??null;}
 function dressNode(parent,asset,placeholder,scale,name){
  const scene=world().scene,source=sourceFor(asset);
  if(source){
   const holder=new TransformNode(name,scene);holder.parent=parent;holder.scaling.setAll(scale);
   const made=instantiateStaticMap(source,part=>name+'-'+part);
   for(const node of made.rootNodes)node.parent=holder;
   for(const mesh of holder.getChildMeshes()){mesh.isPickable=false;}
   return {node:holder,model:true};
  }
  const prop=createPropVisual(scene,placeholder,{name});prop.mesh.parent=parent;prop.mesh.scaling.setAll(scale);
  return {node:prop.mesh,model:false,prop};
 }
 function build(){
  const w=world(),scene=w?.scene;if(!scene||typeof scene.getUniqueId!=='function'||!w.terrain)return null;
  const root=new TransformNode('v03-cave-gate',scene),heightAt=(x,z)=>w.terrain.heightAt(x,z);
  try{return dress(root,heightAt);}catch(error){root.dispose(false,false);throw error;}
 }
 function dress(root,heightAt){
  const scene=root.getScene();
  const leaves=HINGES.map(side=>{
   const hx=gateX(side*G.leaf.width,0),hz=gateZ(side*G.leaf.width,0),hinge=new TransformNode('v03-cave-gate-hinge'+side,scene);hinge.parent=root;
   hinge.position.set(hx,Math.min(heightAt(hx,hz),heightAt(G.x,G.z))-.03,hz);
   const at=new TransformNode('v03-cave-gate-leaf'+side,scene);at.parent=hinge;at.position.x=-side*G.leaf.width/2;
   return {side,hinge,at,dress:dressNode(at,G.leaf.asset,'cave-gate-leaf',G.leaf.scale,'v03-cave-gate-leaf-model'+side)};
  });
  const winch=new TransformNode('v03-cave-gate-winch',scene);winch.parent=root;
  winch.position.set(G.winch.x,heightAt(G.winch.x,G.winch.z)-.025,G.winch.z);winch.rotation.y=G.winch.yaw;
  const winchDress=G.winch.grown?{node:winch,model:true}:dressNode(winch,G.winch.asset,'cave-winch',G.winch.scale,'v03-cave-gate-winch-model');
  return {ground:world().ground,root,leaves,winch,winchDress,swing:isOpen()?1:0,moving:false};
 }
 // A leaf that was a stand-in becomes the model once the map has loaded it.
 function upgrade(){
  if(!visit)return;
  const swap=(holder,dress,asset,placeholder,scale,name)=>{
   if(dress.model||!sourceFor(asset))return dress;
   dress.prop?.dispose();return dressNode(holder,asset,placeholder,scale,name);
  };
  for(const leaf of visit.leaves)leaf.dress=swap(leaf.at,leaf.dress,G.leaf.asset,'cave-gate-leaf',G.leaf.scale,'v03-cave-gate-leaf-model'+leaf.side);
  visit.winchDress=swap(visit.winch,visit.winchDress,G.winch.asset,'cave-winch',G.winch.scale,'v03-cave-gate-winch-model');
 }
 function pose(){
  // Each leaf swings about its wall hinge toward the entrance (+z): the left leaf's +x, the right
  // leaf's -x turn to +z (rotation.y maps local x to (cos, -sin)).
  const k=visit.swing,ease=k*k*(3-2*k);
  for(const leaf of visit.leaves)leaf.hinge.rotation.y=G.yaw+(leaf.side<0?-G.leaf.open*ease:G.leaf.open*ease);
  if(visit.winch)visit.winch.rotation.y=G.winch.yaw+(visit.moving?Math.sin(k*Math.PI*6)*.08:0);
 }
 function release(){
  if(visit){try{visit.root.dispose(false,false);}catch{/* scene gone */}for(const leaf of visit.leaves)leaf.dress.prop?.dispose();visit.winchDress.prop?.dispose();}
  visit=null;near=false;toldAt=-Infinity;clock=0;setNear(false);
  releaseCaveNavLayer(world(),'v03-cave-gate');
 }

 // ----- collision -----
 const GATE_COLLIDER_IDS=Object.freeze(['v03-cave-gate-bars','v03-cave-gate-winch','v03-cave-gate-leaf-open','v03-cave-gate-leaf-open-e']);
 const box=(id,x,z,yaw,halfWidth,halfDepth)=>({id,shape:'box',x,z,yaw,halfWidth,halfDepth,radius:Math.hypot(halfWidth,halfDepth),height:3,source:'v03-cave-gate'});
 function blocks(open){
  const list=[box('v03-cave-gate-winch',G.winch.x,G.winch.z,G.winch.yaw,G.winch.halfWidth,G.winch.halfDepth)];
  // Open, both leaves stand along the walls in the wider hall: thin boxes where they are drawn.
  if(open){
   list.push(box('v03-cave-gate-leaf-open',gateX(-G.leaf.width,G.leaf.width/2),gateZ(-G.leaf.width,G.leaf.width/2),G.yaw,.12,G.leaf.width/2));
   list.push(box('v03-cave-gate-leaf-open-e',gateX(G.leaf.width,G.leaf.width/2),gateZ(G.leaf.width,G.leaf.width/2),G.yaw,.12,G.leaf.width/2));
  }else list.push(box('v03-cave-gate-bars',G.x,G.z,G.yaw,G.halfWidth,G.halfDepth));
  return list;
 }
 function collide(state){
  const w=world();if(!w?.navigation||!visit)return;
  try{
   // Compose cleanly through the shared cave navigation layer manager so cave-gate
   // and cave-dungeon never overwrite each other per frame, while stripping any prior
   // gate colliders across external wrappers (e.g. destruction-world).
   syncCaveNavLayer(w,'v03-cave-gate',{key:state,obstacles:blocks(state==='open'),removedIds:GATE_COLLIDER_IDS});
   visit.blockState=state;
  }catch(error){console.warn('[MoonForest 0.4] cave gate collision skipped',error);visit.blockState=state;}
 }

 // ----- the prompt -----
 function setNear(on){
  if(on===near&&(!on||promptLang===t('caveGate.winch')))return;near=on;
  promptLang=on?t('caveGate.winch'):null;
  prompt=on?{key:touch?null:'E',name:t('caveGate.winch'),action:t('caveGate.turn'),mark:null,label:t('caveGate.turn'),act:'push'}:null;
 }

 return {
  // key: the record's own key (story start); fresh: a new game.
  bind(recordKey,fresh=false){key=(recordKey?recordKey+':cave-gate':'v03-cave-gate-v1')+(CAVE_NEW?':new':'')/* the bars of the new cave hang elsewhere: whoever had opened the old ones has not turned this winch */;if(fresh){opened=false;try{storage()?.removeItem(key);}catch{/* optional */}}else load();if(visit){visit.swing=isOpen()?1:0;visit.moving=false;visit.blockState=null;pose();}},
  get near(){return near;},
  get prompt(){return prompt;},
  get open(){return isOpen();},
  // mapId: the current map; player: the warrior's position or null; free: nothing else holds E.
  update(dt,{mapId,player,cleared:done=false,free=true}){
   cleared=done===true;
   const w=world();
   if(mapId!==G.map||!w?.scene){if(visit)release();return;}
   if(visit&&visit.ground!==w.ground)release();
   if(!visit){
    if(failedGround===w.ground)return;
    try{visit=build();}catch(error){visit=null;failedGround=w.ground;console.warn('[MoonForest 0.4] cave gate skipped',error);}
    if(!visit)return;pose();
   }
   upgrade();
   if(isOpen()&&!visit.moving&&visit.swing<1){visit.swing=1;pose();}
   if(visit.moving){
    visit.swing=Math.min(1,visit.swing+dt/G.leaf.seconds);
    if(visit.swing>=1){visit.moving=false;api.playSound?.('land',{position:{x:G.x,y:0,z:G.z},volume:.8,rate:.55});}
    pose();
   }
   collide(visit.swing>=.6||isOpen()&&!visit.moving?'open':'closed');
   clock+=Math.max(0,dt||0);
   if(!player){setNear(false);return;}
   const closed=!isOpen()&&!visit.moving;
   setNear(closed&&free&&outOf(player)<0&&Math.hypot(player.x-G.winch.x,player.z-G.winch.z)<=G.reach);
   // From the entrance side, repeat at most every 12 s: the bars are shut and open from within.
   if(closed&&clock-toldAt>=12&&outOf(player)>0&&Math.abs(acrossOf(player))<G.halfWidth&&outOf(player)<G.feel){toldAt=clock;hud.guide?.(t('caveGate.locked'),{seconds:3.4});}
  },
  // E at the winch: the bars swing open and stay open.
  turn(){
   if(!near||!visit||isOpen())return false;
   opened=true;save();visit.moving=true;setNear(false);
   api.playSound?.('block',{position:{x:G.winch.x,y:0,z:G.winch.z},volume:.9,rate:.7});
   hud.guide?.(t('caveGate.opened'),{seconds:3});
   return true;
  },
  release,
  dispose(){release();},
 };
}
