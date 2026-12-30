// bake.mjs [out folder] : grows every shape of the land's trees (src/v03/look/trees-grow.js, own seeds, nothing taken from anywhere) and writes look-r1/trees.bin.
// Run again whenever trees-grow.js or trees-stock.js changes; tests/v04-look-trees.test.js compares the file with what grows today.
import fs from 'node:fs';import zlib from 'node:zlib';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {STOCK,growStock} from '../../src/v03/look/trees-stock.js';import {packLibrary} from '../../src/v03/look/trees-library.js';import {CARD,PATCH} from '../../src/v03/look/trees-grow.js';import {grow} from '../../src/v03/look/trees-grow.js';import {faults} from './widths.mjs';
const H=path.dirname(fileURLToPath(import.meta.url)),out=process.argv[2]??path.join(H,'../../public/assets/look-r1');fs.mkdirSync(out,{recursive:true});
const t0=Date.now(),wrong=[],shapes=STOCK.map(s=>{const g=growStock(s);for(const f of faults(g.grown))wrong.push(g.name+': piece '+f.piece+' at '+f.at.toFixed(2)+' m, '+(f.by*100).toFixed(2)+' cm '+f.what);delete g.grown;return g;});if(wrong.length){console.error('A limb only ever gets thinner. Not baked:\n'+wrong.join('\n'));process.exit(1);}
const bytes=zlib.deflateRawSync(packLibrary(shapes),{level:9});fs.writeFileSync(path.join(out,'trees.bin'),bytes);
const by={};for(const s of shapes){const r=by[s.kind]??={n:0,cards:0,near:0,mid:0};r.n++;r.cards+=s.cards.length/CARD;r.near+=s.wood[0].length/PATCH;r.mid+=s.wood[1].length/PATCH;}
for(const [k,r] of Object.entries(by))console.log(k.padEnd(8),r.n,'shapes, a tree on the average:',Math.round(r.cards/r.n),'bunches, wood patches',Math.round(r.near/r.n)+', of them stem and limbs',Math.round(r.mid/r.n)+' ; triangles',Math.round(r.cards/r.n*2+r.near/r.n*24),'/',Math.round(r.cards/r.n*2+r.near/r.n*12),'/',Math.round(r.cards/r.n*2+r.mid/r.n*12));
console.log('trees.bin',Math.round(bytes.length/1024),'KB',shapes.length,'shapes',Date.now()-t0,'ms');
