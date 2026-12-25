// floor-last.mjs MODEL.glb [OUT.glb] : the triangles that close the skirt from within (a floor at the hem, a disc at the thighs) at the end of the index list again.
// ride-cloth.js leaves out the last `floor` indices while she is on the horse; whoever packs the body anew (elena-arm, 2026-12-26) may shuffle them: then parts of her sleeves
// went missing in the saddle and the floor stood across the horse. Which triangles they are is read off apprentice-elena.glb, the model ride-skirt.bin was made for.
import {readFileSync,writeFileSync} from 'node:fs';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
import {readGlb,rewriteGlb} from '../hero-way.mjs';
import {readRideCloth} from '../../../src/v03/ride-cloth.js';
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const at=name=>new URL('../../../src/v03/models/'+name,import.meta.url),bin=readFileSync(at('ride-skirt.bin')),data=readRideCloth(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength));
const key=(t,i)=>[t[i],t[i+1],t[i+2]].sort((a,b)=>a-b).join();
export function floorOf(){const glb=readGlb(readFileSync(at('apprentice-elena.glb'))),t=glb.accessor(glb.gltf.meshes[0].primitives[1].indices),out=new Set();for(let i=t.length-data.floor;i<t.length;i+=3)out.add(key(t,i));return out;}
/** How many of the last `floor` indices of a model are not the floor's. */
export function strayFloor(file,floor=floorOf()){const glb=readGlb(readFileSync(file)),t=glb.accessor(glb.gltf.meshes[0].primitives[1].indices);let stray=0;for(let i=t.length-data.floor;i<t.length;i+=3)if(!floor.has(key(t,i)))stray+=3;return stray;}
if(process.argv[1]?.endsWith('floor-last.mjs')){
 const [from,to=from]=process.argv.slice(2),floor=floorOf(),glb=readGlb(readFileSync(from)),body=glb.gltf.meshes[0].primitives[1],t=glb.accessor(body.indices),first=[],last=[];
 for(let i=0;i<t.length;i+=3)(floor.has(key(t,i))?last:first).push(t[i],t[i+1],t[i+2]);
 if(last.length!==data.floor)throw new Error(`floor: ${last.length} of ${data.floor} indices found`);
 const n=glb.accessor(body.attributes.POSITION).length/3,geometry=new Map([['0/1',{indices:Uint32Array.from([...first,...last]),order:Uint32Array.from({length:n},(_,i)=>i),used:n}]]),out=rewriteGlb(glb,{geometry});writeFileSync(to,out);
 console.log('floor last:',strayFloor(to,floor)===0,'bytes',readFileSync(to).length);
}
