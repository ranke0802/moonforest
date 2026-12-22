// Joachim's swordsmanship when he is not the one being played (0.4, chapter 2). The warrior's skeleton is loaded once
// more without paint or skin, stood where he stands and posed by the duel's own longsword biomechanics from his
// controller's state (party-duelist.js); his body then takes that pose exactly as it takes hers when he is played
// (party-body.js follow), and the blade in his hands is where the pose holds it. Nothing of this skeleton is drawn.
//
// Lifetime: with the party of one map visit. Runs only while he fights.
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {CharacterAnimator} from '../../animation.js';
import {configurePlayerSize} from '../../player-dimensions.js';
import {createLongswordBiomechanics} from '../../longsword-review/longsword-biomechanics.js';
import {SWORD_COMBAT_LENGTH_SCALE} from '../warrior-scabbard.js';
import {createSwordTrailV03} from '../sword-trail-v03.js';

const short=name=>String(name??'').replace(/^.* /,'');
export async function createPartyFencer({scene,home=null,base,isCurrent=()=>true,load=LoadAssetContainerAsync,fetchJson=url=>fetch(url).then(response=>{if(!response.ok)throw new Error('fencer '+response.status);return response.json();})}){
 const config=await fetchJson(new URL('warrior-v3-mobile2k.json',base));
 const container=await load(new URL(config.model,base).href,scene,{pluginOptions:{gltf:{skipMaterials:true}}});
 const drop=()=>{try{container.dispose();}catch{/* gone with the scene */}};
 if(scene.isDisposed||!isCurrent()){drop();return null;}
 container.addAllToScene();for(const group of container.animationGroups)group.stop();
 const root=new TransformNode('v03-party-fencer',scene);
 for(const node of new Set([...container.meshes,...container.transformNodes]))if(!node.parent)node.parent=root;
 configurePlayerSize(root,config,{warrior:true});
 // Only joints are needed: the skin is let go, the sword stays as a place in the hand.
 for(const mesh of [...container.meshes]){mesh.isVisible=false;mesh.isPickable=false;mesh.layerMask=0;mesh.receiveShadows=false;}
 for(const mesh of container.meshes.filter(row=>row.skeleton)){for(const child of [...mesh.getChildren()])child.parent=mesh.parent;mesh.skeleton=null;mesh.geometry?.dispose?.();}
 const names={idle:config.animations.idle};
 const animator=new CharacterAnimator(container.animationGroups,names,{bindingCacheSize:1,prewarmBindings:true});animator.transition('idle',{clipTime:0,loop:true});animator.update(0);
 const nodes=[...container.transformNodes,...container.meshes],find=name=>nodes.find(node=>short(node.name)===name)??null,sword=find('Golden_Oathblade');
 // Where the blade sits in the hand: her own sword's place in combat, on this skeleton's joint.
 const parent=home?find(short(home.parent?.name)):null;
 const bio=createLongswordBiomechanics({scene,actor:root,nodes,manageShield:true,applyInitialScale:false,...(parent?{swordHomeOverride:{parent,pos:home.pos,rot:home.rot,scale:home.scale}}:{})});
 bio.setSwordScale(SWORD_COMBAT_LENGTH_SCALE);
 let trail=null;try{trail=createSwordTrailV03(scene,{enabled:true});}catch{trail=null;}
 const blade=[[0,0,0],[0,0,0]],previous=[[0,0,0],[0,0,0]],sample={contacts:[{blade,previous}]},put=(row,p)=>{row[0]=p.x;row[1]=p.y;row[2]=p.z;};
 const asset={skeletons:container.skeletons,transformNodes:container.transformNodes,meshes:container.meshes};let clock=0,disposed=false,shown=false;
 return {
  asset,root,sword,metrics:bio.metrics,config,get disposed(){return disposed;},
  // state: the controller's snapshot; at {x,y,z}; aim: the point he faces; walk: footwork.
  pose(dt,{state,x,y,z,yaw,aim,walk}){
   if(disposed)return;bio.restore();root.position.set(x,y,z);root.rotation.y=yaw;
   animator.transition('idle',{loop:true,timeScale:.7,blendDuration:.12});animator.update(dt);root.computeWorldMatrix(true);
   bio.apply({leverState:state,floorY:y,targetWorldPos:aim,walk,bindPull:null});shown=true;
  },
  // The blade's path through the air, as in the duel; ember for the heavy ones.
  trail(dt,state){
   clock+=dt;if(!trail)return;const tr=state?.transition;
   if(state?.mode==='lever_move'&&(tr?.isStrike||state.activeCut)){
    const m=bio.metrics;put(blade[0],m.guardWorld);put(blade[1],m.tipWorld);put(previous[0],m.prevGuardWorld);put(previous[1],m.prevTipWorld);
    trail.update(sample,'longsword',clock,'original',0,(tr.powerTier??1)>=3?'ember':'slash');
   }else trail.update(null,'idle',clock);
  },
  rest(){if(!shown)return;shown=false;bio.restore();trail?.update(null,'idle',clock+=1);},
  dispose(){if(disposed)return;disposed=true;trail?.dispose?.();animator.dispose?.();bio.dispose?.();drop();root.dispose(false,false);},
 };
}
