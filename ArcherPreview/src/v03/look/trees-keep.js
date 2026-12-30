// The stock of trees that every map of the new land wears (trees-draw.js TreeStock): shapes, painted cells and far pictures are fetched, unpacked and put on the chip once, at the first arrival, and handed from map to map after that:
// on the way from the plains to the village and back nothing is fetched or unpacked again.
// Lifetime: one stock for a scene. It stays when a map is left. dropStock() frees it: when the look is taken off for good, or when a map comes that wears none of it (the cave). If the scene goes, it goes with it.
import {TreeStock,howBare} from './trees-draw.js';
import {createPace,loadBytes,loadCells,readLibrary} from './trees-library.js';
import {farCopy,farLayout,loadFar} from './trees-far.js';
let kept=null;
// how: how bare the trees stand (trees-draw.js howBare). In autumn only the cherries do: their pictures are taken out of the winter page and laid into the other one.
async function farOf(ctx,layout,shapes,how,pace){
 const far=await loadFar(ctx,layout,how===2?'far-winter.webp':'far.webp',pace);if(how!==1)return far;
 const bare=await loadFar(ctx,layout,'far-winter.webp',pace);shapes.forEach((s,i)=>{if(s.kind==='cherry')farCopy(layout,i,bare,far);});return far;
}
/** The stock, or the promise of it; the same for everybody who asks while it is being made. pace: work in slices (trees-library.js createPace). */
export function takeStock(ctx,pace=async()=>{}){
 if(kept&&kept.scene===ctx.scene&&!ctx.scene.isDisposed)return kept.promise;
 dropStock();const own=kept={scene:ctx.scene,stock:null,dead:false,promise:null,observer:null};
 own.promise=(async()=>{
  const [bytes,cells]=await Promise.all([loadBytes(ctx,'trees.bin'),loadCells(ctx,'leaves.webp',pace)]);if(own.dead)return null;pace.fresh?.();
  const library=await readLibrary(bytes,pace);if(own.dead)return null;
  // without its far pictures every tree is drawn whole at any distance: dearer, but the same trees
  // (winter has pictures of its own; the others come when the season turns)
  const layout=farLayout(library.shapes),bare=howBare(ctx.season),far=await farOf(ctx,layout,library.shapes,bare,pace).catch(error=>{console.warn('[MoonForest look] trees: no far pictures',error);return null;});
  if(own.dead||ctx.scene.isDisposed)return null;own.stock=new TreeStock({scene:ctx.scene,library,cells,far,bare,ask:bare=>farOf(ctx,layout,library.shapes,bare,createPace())});return own.stock;
 })();
 // what could not be fetched may be asked for again at the next arrival
 own.promise.catch(()=>{if(kept===own)kept=null;});
 own.observer=ctx.scene.onDisposeObservable?.addOnce?.(()=>{if(kept===own)dropStock();})??null;
 return own.promise;
}
/** While the map's own files are still on their way (index.js ahead(), the first load): the stock is fetched, unpacked and put on the chip beside them. Whoever plants takes it over as it is by then. */
export function aheadStock(ctx){
 // the page of far pictures is unpacked last, when the shapes are read; on the line it is now (the browser's own store has it by then)
 if(!globalThis.__lookBytes)void fetch(ctx.asset(howBare(ctx.season)===2?'far-winter.webp':'far.webp')).then(answer=>answer.arrayBuffer()).catch(()=>{});
 return {done:takeStock(ctx,createPace())};
}
export function dropStock(){const own=kept;kept=null;if(!own)return;own.dead=true;own.stock?.dispose();if(own.observer&&!own.scene.isDisposed)own.scene.onDisposeObservable.remove(own.observer);}
export const stockBytes=()=>kept?.stock?.bytes??0;
