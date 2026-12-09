import {computeRemainingCaveField} from './cave-debris-core.js';
self.onmessage=({data})=>{
 const result=computeRemainingCaveField(data.input,data.collision);
 self.postMessage(result,[result.field.buffer,result.camera.buffer,result.sight.buffer]);
};
