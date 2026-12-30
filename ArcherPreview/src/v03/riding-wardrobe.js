import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {validHorseCoat} from './horse-coat.js';
import {WAGON_HORSE} from './wagon-horse.js';
import {createRidingSaddle,placeRidingSaddle} from './riding-saddle.js';

const COLOR_KEY='v03:stable:coat';
// The coat a called horse comes in until the player picks one (user 2026-12-23): white for Rika, a red one for the two of
// chapter 2. A picked one is kept, and each chapter keeps its own (save-slots.js). The red was #db3e00 until 2026-12-30, near to
// orange in the new land; the author left the choice within the reds to us (the same red in the stable: character-mount-page.js). #a62e1a was a toy's
// red in the sun (seen by main on the film's first pictures, 2026-12-31): now the red brown of a real one.
export const FIRST_COAT=Object.freeze({warrior:'#ffffff',party:'#8f3a22'});
const OLD_REDS=Object.freeze(['#db3e00','#a62e1a']);
// 2026-11-27: the held run (×1.35 the riding pace) and the charge (attack input)
// are separate; the charge is at least 1.45× the full run (riding-horse.js travelSpeed).
export const RIDING_STATS=Object.freeze({speedMultiplier:1.5,runMultiplier:1.25,gallopSpeed:15,gallopOverRun:1.45,gallopSeconds:2.4});

export function createRidingWardrobe({world,storage,owned,fieldHorse,canBorrow=()=>true,makeHorse}){
  let picked=null,session=null;
  const coat=()=>picked??(storage?.chapter>1?FIRST_COAT.party:FIRST_COAT.warrior);
  function reload(){
    closePreview();
    try{picked=validHorseCoat(storage.getItem(COLOR_KEY));if(OLD_REDS.includes(picked))picked=FIRST_COAT.party;}catch{picked=null;}
  }
  function closePreview(only=session){
    if(!only||session!==only)return;
    session=null;
    if(only.borrowed)only.horse.setCoat?.(coat());
    else only.horse.dispose();
  }
  function setCoat(value){
    const next=validHorseCoat(value);
    if(!owned()||!next)return false;
    try{storage.setItem(COLOR_KEY,next);}catch{return false;}
    picked=next;
    const field=fieldHorse();field?.setCoat?.(next);
    if(session?.horse&&session.horse!==field)session.horse.setCoat?.(next);
    return true;
  }
  function preview(){
    if(!owned()||!world.scene||world.scene.isDisposed)return Promise.resolve(null);
    if(session)return session.ready;
    const field=fieldHorse(),borrowed=!!field?.root&&canBorrow();
    // While mounted the portrait draws the same skinned body and saddle.
    // On foot the inventory owns just one temporary horse, without a shadow caster.
    const horse=borrowed?field:makeHorse({scene:world.scene,wagon:{x:0,z:0},mounted:true,heightAt:()=>0});
    const entry=session={horse,borrowed};
    entry.ready=Promise.resolve(horse.ready).then(root=>{
      if(session!==entry)return null;
      if(!root||world.scene.isDisposed){closePreview(entry);return null;}
      if(!borrowed){
        horse.place(0,0,0);root.computeWorldMatrix(true);
        const saddle=createRidingSaddle(root);
        placeRidingSaddle(horse,saddle,new Vector3(),new Matrix());
      }
      horse.setCoat(coat());
      const meshes=root.getChildMeshes(false,m=>m.name!=='v03-riding-reins'&&m.name!=='v03-riding-gallop-trail'&&m.isEnabled());
      return {actor:root,meshes,height:WAGON_HORSE.height,width:borrowed&&horse.clip==='Horse_Gallop'?3.55:2.55,
        setCoat(value){const next=validHorseCoat(value);if(next&&session===entry)horse.setCoat(next);},
        dispose:()=>closePreview(entry)};
    }).catch(()=>{closePreview(entry);return null;});
    return entry.ready;
  }
  return {get owned(){return owned();},get coat(){return coat();},stats:RIDING_STATS,reload,setCoat,preview,closePreview};
}
