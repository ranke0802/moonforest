// What the new Rika needs of the old one, packed for the way to the player (2026-12-30): node scripts/cast-rig/rika-new/bones.mjs
//   src/v03/rika-new/files/old-bones.json                        the old Rika's glTF with one grey point in place of each of her pictures (old-skin.js bareGltf): skeleton, clips, meshes and all names are what they were.
//                                                               As it lies in assets/content a server sends its 1.49 MB as they are (it knows no such kind of file); as .json it goes out packed, 0.11 MB.
//   src/v03/models/props/warrior-scabbard-v2-bare.glb           the old scabbard without its picture (2.77 of 2.80 MB): she hangs a slim one of her own there (sheath.js), but fit, belt and anchor are still read from this one
// Both are made from the files that the old Rika wears; tests/v04-first-load.test.js makes them again and compares.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {POINT,bareGltf} from '../../../src/v03/rika-new/old-skin.js';

const root=resolve(import.meta.dirname,'../../..'),assets=resolve(root,'public/assets');
export const BONES=resolve(root,'src/v03/rika-new/files/old-bones.json'),SCABBARD=resolve(root,'src/v03/models/props/warrior-scabbard-v2-bare.glb');
/** the glTF of the set everybody has (the others differ in their pictures' names alone, and those are gone here) */
export async function bones(set='warrior-v3-mobile2k'){
 const config=JSON.parse(await readFile(resolve(assets,set+'.json'),'utf8')),gltf=JSON.parse(await readFile(resolve(assets,config.model),'utf8'));
 bareGltf(gltf);
 // nothing in it is packed as a picture any more
 for(const list of ['extensionsUsed','extensionsRequired'])if(gltf[list])gltf[list]=gltf[list].filter(name=>!/basisu|webp/.test(name));
 return JSON.stringify(gltf);
}
export async function scabbard(){
 const b=await readFile(resolve(root,'src/v03/models/props/warrior-scabbard-v2.glb')),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n).toString('utf8')),bin=b.subarray(28+n);
 const view=g.images[0].bufferView,kept=g.bufferViews.filter((v,i)=>i!==view),parts=[];let at=0;
 for(const v of kept){parts.push(bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength));v.byteOffset=at;at+=v.byteLength;const pad=(4-at%4)%4;if(pad){parts.push(Buffer.alloc(pad));at+=pad;}}
 for(const a of g.accessors)if(a.bufferView>view)a.bufferView--;
 g.bufferViews=kept;g.buffers=[{byteLength:at}];g.images=[{name:g.images[0].name,mimeType:'image/png',uri:POINT}];g.textures=[{sampler:g.textures[0].sampler,source:0}];delete g.extensionsUsed;delete g.extensionsRequired;
 let text=JSON.stringify(g);while(Buffer.byteLength(text)%4)text+=' ';const json=Buffer.from(text),body=Buffer.concat(parts),head=Buffer.alloc(12),h1=Buffer.alloc(8),h2=Buffer.alloc(8);
 head.write('glTF',0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+body.length,8);h1.writeUInt32LE(json.length,0);h1.write('JSON',4);h2.writeUInt32LE(body.length,0);h2.write('BIN\0',4);
 return Buffer.concat([head,h1,json,h2,body]);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){await mkdir(resolve(BONES,'..'),{recursive:true});await writeFile(BONES,await bones());await writeFile(SCABBARD,await scabbard());console.log('written',BONES,SCABBARD);}
