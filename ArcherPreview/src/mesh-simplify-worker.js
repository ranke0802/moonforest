// One shape in, one index list per request out (mesh-simplify.js fewerTriangles, lighterNets). The page ends the worker.
import {simplifierCoreReady,simplifyAsked} from './mesh-simplify-core.js';

self.onmessage=async({data})=>{
 try{await simplifierCoreReady();const lists=data.wants.map(want=>simplifyAsked(data.shape,want));self.postMessage({id:data.id,lists},lists.filter(Boolean).map(list=>list.buffer));}
 catch(error){self.postMessage({id:data.id,error:String(error?.message??error)});}
};
