// The stock of trees that every map of the new land wears (trees-draw.js TreeStock): shapes, painted cells and far pictures are fetched, unpacked and put on the chip once, at the first arrival, and handed from map to map after that:
// on the way from the plains to the village and back nothing is fetched or unpacked again.
// Lifetime: one stock for a scene. It stays when a map is left. dropStock() frees it: when the look is taken off for good, or when a map comes that wears none of it (the cave). If the scene goes, it goes with it.
import {TreeStock} from './trees-draw.js';
import {loadBytes,loadCells,readLibrary} from './trees-library.js';
import {farLayout,loadFar} from './trees-far.js';
let kept=null;
/** The stock, or the promise of it; the same for everybody who asks while it is being made. pace: work in slices (trees-library.js createPace). */
export function takeStock(ctx,pace=async()=>{}){
 if(kept&&kept.scene===ctx.scene&&!ctx.scene.isDisposed)return kept.promise;
 dropStock();const own=kept={scene:ctx.scene,stock:null,dead:false,promise:null,observer:null};
 own.promise=(async()=>{
  const [bytes,cells]=await Promise.all([loadBytes(ctx,'trees.bin'),loadCells(ctx,'leaves.webp',pace)]);if(own.dead)return null;pace.fresh?.();
  const library=await readLibrary(bytes,pace);if(own.dead)return null;
  // without its far pictures every tree is drawn whole at any distance: dearer, but the same trees
  const far=await loadFar(ctx,farLayout(library.shapes),'far.webp',pace).catch(error=>{console.warn('[MoonForest look] trees: no far pictures',error);return null;});
  if(own.dead||ctx.scene.isDisposed)return null;own.stock=new TreeStock({scene:ctx.scene,library,cells,far});return own.stock;
 })();
 // what could not be fetched may be asked for again at the next arrival
 own.promise.catch(()=>{if(kept===own)kept=null;});
 own.observer=ctx.scene.onDisposeObservable?.addOnce?.(()=>{if(kept===own)dropStock();})??null;
 return own.promise;
}
export function dropStock(){const own=kept;kept=null;if(!own)return;own.dead=true;own.stock?.dispose();if(own.observer&&!own.scene.isDisposed)own.scene.onDisposeObservable.remove(own.observer);}
export const stockBytes=()=>kept?.stock?.bytes??0;
