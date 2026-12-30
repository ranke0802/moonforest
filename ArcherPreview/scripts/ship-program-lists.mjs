// node scripts/ship-program-lists.mjs <record.json> [place …]
// Takes the lists of shader programs out of a record and puts them into the game: for the first visit of other phones like the one that
// wrote them (src/program-lists.js). The record is a performance record saved in a page opened with ?programlist=1.
// They are read and packed anew here, so a broken or foreign record stops the script and never reaches the game.
import {readFile,writeFile,mkdir,readdir,unlink} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
import {packPrograms,readPrograms,programHash} from '../src/program-lists.js';

const folder=resolve(import.meta.dirname,'../src/generated/programs'),index=resolve(import.meta.dirname,'../src/generated/shipped-programs.js');
export function packedLists(value,depth=0){
 if(!value||typeof value!=='object'||depth>6)return null;
 if(value.packed&&typeof value.packed==='object')return value.packed;
 for(const key of Object.keys(value)){const found=packedLists(value[key],depth+1);if(found)return found;}
 return null;
}
/** One list as the game reads it: every program once, texts that begin as programs do, the least the browser has to unpack. */
export function repack(base64){
 const book=readPrograms(JSON.parse(gunzipSync(Buffer.from(base64,'base64')).toString('utf8')));if(!book||!book.length)throw new Error('This is not a list of programs');
 const rows=[],seen=new Set();
 for(let i=0;i<book.length;i++){const [v,f]=book.pair(i),key=programHash(v,f);if(!v.startsWith('#version 300 es')||!f.startsWith('#version 300 es')||/<\/?script/i.test(v+f))throw new Error('A text of the list is no shader');if(!seen.has(key)){seen.add(key);rows.push([v,f,key,0]);}}
 const work=packPrograms(rows);let step;do step=work.next();while(!step.done);
 return {programs:rows.length,bytes:gzipSync(JSON.stringify(step.value),{level:9})};
}
export const indexSource=places=>`// Written by scripts/ship-program-lists.mjs: which shader programs a place needs on the phone they were written down on, for the first visit
// of others like it (src/program-lists.js). place -> file. An old list costs nothing but itself: texts that differ are not used.
export const SHIPPED_PROGRAMS=Object.freeze({
${places.map(place=>` ${JSON.stringify(place)}:new URL('./programs/${place.replace(':','-')}.bin',import.meta.url).href,\n`).join('')}});
`;
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [file,...only]=process.argv.slice(2);if(!file)throw new Error('Which record?');
 const lists=packedLists(JSON.parse(await readFile(file,'utf8')));if(!lists)throw new Error('No lists in this record: it has to be saved in a page opened with ?programlist=1');
 const places=Object.keys(lists).filter(place=>/^(start|start:[a-z0-9-]+|map:[a-z-]+)$/.test(place)&&(!only.length||only.includes(place))).sort();
 await mkdir(folder,{recursive:true});for(const name of await readdir(folder))if(name.endsWith('.bin'))await unlink(resolve(folder,name));
 for(const place of places){const {programs,bytes}=repack(lists[place]);await writeFile(resolve(folder,place.replace(':','-')+'.bin'),bytes);console.log(place,programs,'programs',bytes.length,'bytes');}
 await writeFile(index,indexSource(places));
}
