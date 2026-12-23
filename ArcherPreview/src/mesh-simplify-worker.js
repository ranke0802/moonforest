// One shape in, one index list per request out (mesh-simplify.js fewerTriangles). The page ends the worker.
import {simplifierCoreReady,simplifyShape} from './mesh-simplify-core.js';

self.onmessage=async({data})=>{
 try{await simplifierCoreReady();const lists=data.wants.map(want=>simplifyShape(data.shape,want));self.postMessage({id:data.id,lists},lists.filter(Boolean).map(list=>list.buffer));}
 catch(error){self.postMessage({id:data.id,error:String(error?.message??error)});}
};
