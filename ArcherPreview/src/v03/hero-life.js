// What Rika does of her own while she stands and nothing is asked of her (user 2026-12-27: "리카도 클로즈업 하려면 생활반응(눈깜빡임. 자연스러운 재스쳐등이
// 있어야 하는데"): she breathes, looks about, puts her weight on the other leg, rolls the shoulder under its plate, looks over her gauntlet, lays a
// hand on the hilt. It is the same living body as Elena's and Joachim's (living-face.js, idle-gestures.js 'rika') on the warrior's own skeleton; her face, her
// model and her pictures stay as they are, and her eyelids are hero-blink.js's (story.js asks `awake` for them).
//  - Laid last over the pose (main.js, after the scabbard stance and her gaze) and taken off first, so nothing of it is ever kept.
//  - Only with the blade in its sheath, on her feet, in peace. The first step, blow or scene melts it away, and then nothing of this runs.
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {createLiving} from './living-face.js';

// Seconds on her feet before anything begins; how long after it has ended the body is still followed (MELT, and the breath fading).
export const HERO_LIFE=Object.freeze({wait:.6,after:.6,ease:3.2});
export function createHeroLife({scene,actor,nodes,forwardYaw=()=>0,random=Math.random}){
 // The way she faces is the actor's less the model's own turn.
 const root=new TransformNode('v03-hero-life-root',scene);root.parent=actor;root.rotation.y=-(forwardYaw()||0);root.getChildMeshes=(...a)=>actor.getChildMeshes(...a);
 let living=null;try{living=createLiving({scene,nodes,root,id:'rika',random});}catch(error){console.warn('[MoonForest 0.4] hero life',error);}
 if(!living){root.dispose();return {living:null,awake:false,lids:0,restore(){},update(){},dispose(){}};} // a body this cannot be done on: asked once, not every frame
 living.lead();
 let still=0,rest=99,share=0,on=false;
 return {
  living,
  // Her eyes are to be seen alive: she stands at ease.
  get awake(){return on&&still>=HERO_LIFE.wait;},
  // How far the lids are lowered over something she looks at.
  get lids(){return living.gestures?.lids??0;},
  restore(){living.undo();},
  // quiet: she stands and nothing is asked of her; looks: nobody has her eyes; talk: somebody speaks with her.
  update(dt,{quiet=false,looks=true,talk=false}={}){
   if(quiet){still+=dt;rest=0;on=true;}else{still=0;rest+=dt;}
   if(!on)return;
   share+=((quiet&&still>=HERO_LIFE.wait?1:0)-share)*(1-Math.exp(-dt*HERO_LIFE.ease*(quiet?1:3)));
   if(!quiet&&rest>HERO_LIFE.after){on=false;share=0;living.rest();return;}
   const calm=quiet&&still>=HERO_LIFE.wait;living.set({look:calm&&looks,breath:share,still:calm,talk});living.update(dt);
  },
  dispose(){living.rest();living.dispose();root.dispose(true);},
 };
}
