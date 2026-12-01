import {remainingCaveField} from './cave-debris-field.js';
self.onmessage=({data})=>{
 const result=remainingCaveField(data);
 self.postMessage(result,[result.field.buffer,result.camera.buffer,result.sight.buffer]);
};
