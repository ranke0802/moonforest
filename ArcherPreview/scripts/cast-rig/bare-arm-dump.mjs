// The numbers bare_arm.py reads: node scripts/cast-rig/bare-arm-dump.mjs <joachim.glb> <folder>
import {readFileSync,writeFileSync} from 'node:fs';
import {MeshoptDecoder} from 'meshoptimizer';
import {readGlb} from './hero-way.mjs';
const [file,out]=process.argv.slice(2);await MeshoptDecoder.ready;const glb=readGlb(readFileSync(file)),J=glb.gltf,p=J.meshes[0].primitives[1];
for(const [key,index] of Object.entries({...p.attributes,INDEX:p.indices})){const v=glb.accessor(index);writeFileSync(`${out}/j1_${key}.bin`,Buffer.from(v.buffer,v.byteOffset,v.byteLength));}
const skin=J.skins[0];writeFileSync(out+'/jibm.json',JSON.stringify({names:skin.joints.map(j=>J.nodes[j].name),m:Array.from(glb.accessor(skin.inverseBindMatrices))}));
