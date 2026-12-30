// Reads the nets of figures beside the picture (wet-body.js): one order in, one answer out. Whoever asked ends the worker (wet-figures.js).
import {readBodyNow} from './wet-body.js';

self.onmessage=({data})=>{
 try{const read=readBodyNow(data.order);self.postMessage({id:data.id,read},[...read.mask,...read.run].map(list=>list.buffer));}
 catch(error){self.postMessage({id:data.id,error:String(error?.message??error)});}
};
