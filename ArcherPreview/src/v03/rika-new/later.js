// The new Rika put on later than the start (2026-12-30). Whoever has told chapter 1 finds Joachim and Elena on the title, and a record of chapter 2 goes on with them: nobody sees her there. Her files, her body and her programs were a quarter of the
// script's work before the menu. So the start leaves them (main.js loadCharacter) and puts her on when somebody needs her: a new game while the dream is told, a record of chapter 1 behind its picture, a title on which the two do not come
// (boot.js needHero, boot-attract.js). Until then nothing of her is in the picture: her old skin is out of sight as her new body would have put it, her feet leave no prints; sword and sheath stay, they are Joachim's there.
//
//  world.dressHero=dressLater({world,body,isCurrent,wear,finish,paint})   The function is there as long as she is not dressed; null: she is.
//   body: the old model (container)      isCurrent(): is it still the one that is played      wear(): makes world.newRika      finish(): the old skin's pictures where there is no new body, her sheath's paint      paint(): the programs of what is drawn of her
//  dressHero()   puts her on, once: whoever asks meanwhile waits for the same. It never fails: what cannot be had is told on the console and she is seen as she was. Whoever waits does it behind something that covers her.
// Lifetime: the body's. When another one is loaded world.dressHero is made anew.
import {CHAPTERS,chapterProgress} from '../chapter-progress.js';
import {SLOT_COUNT} from '../save-slots.js';

export function dressLater({world,body,isCurrent,wear,finish,paint}){
 const veiled=body.meshes.filter(mesh=>mesh.skeleton&&mesh.isVisible&&mesh.getTotalVertices()>0);
 for(const mesh of veiled){mesh.isVisible=false;(mesh.metadata??={}).wornUnder=true;/* look/trace-steps.js, water-wade.js: these feet are nobody's */}
 // In one step: seen again, and out of sight at once if she has another body (body.js hideOld remembers who was seen). No picture comes in between.
 const unveil=()=>{for(const mesh of veiled)if(!mesh.isDisposed()){mesh.isVisible=true;if(mesh.metadata)delete mesh.metadata.wornUnder;}world.newRika?.rika?.hideOld();};
 let job=null;
 const dress=()=>job??=(async()=>{
  try{
   // (a file that did not come is asked for once more: she would be the old one until the next start)
   for(let tries=2;tries>0&&isCurrent()&&!world.newRika;tries--)await wear();
   if(!isCurrent())return;
   await finish();if(!isCurrent())return;
   unveil();await paint();
  }catch(error){console.warn('[new Rika] later',error);if(isCurrent())unveil();}
  finally{if(world.dressHero===dress)world.dressHero=null;}
 })();
 return dress;
}

/** Whether any record has told chapter 1: the same mark that opens chapter 2 in the chapter list. sets: the quests of each chapter (chapter-progress.js); without them records of 0.3 that say it only by their last quest are not known. */
export function toldIn(save,sets=WITHOUT){for(let slot=1;slot<=SLOT_COUNT;slot++){const journey=save.inspectSlot?.(slot)??(slot===save.slot?save.journey:null);if(journey&&chapterProgress(journey,sets).done.has(1))return true;}return false;}
const WITHOUT=Object.freeze(Object.fromEntries(CHAPTERS.map(row=>[row.id,row.questIds??[]])));
/** Known from the records alone, before the game stands: will somebody else than she be seen first (boot.js heroAway)? For her files only, which come anyway when they are needed. */
export function othersFirst(save){try{return save.intent?save.intent.mode!=='new'&&chapterProgress(save.journey,WITHOUT).id!==1:toldIn(save);}catch{return false;}}
