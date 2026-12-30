// The files of the land's new look (src/v03/look/files.js) reach the player: every name the code asks for lies there, nothing lies there unasked, the build can find each by its address, and the offline cache keeps them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {LOOK_FILES} from '../src/v03/look/files.js';
import {lookAsset} from '../src/v03/look/index.js';
import {LAYERS} from '../src/v03/look/ground-art.js';
const look=new URL('../src/v03/look/',import.meta.url),names=Object.keys(LOOK_FILES).sort();
test('what the code asks for is there, and nothing else is carried along',()=>{
 assert.deepEqual(readdirSync(new URL('files/',look)).sort(),names);const asked=new Set();
 for(const file of readdirSync(look))if(file.endsWith('.js')&&file!=='files.js')for(const m of readFileSync(new URL(file,look),'utf8').replace(/\/\/[^\n]*/g,'').matchAll(/['"`]([\w-]+\.(?:webp|bin|png|jpg|json))['"`]/g))asked.add(m[1]);
 // (the five paints of the ground are asked for one after the other: ground-art.js LAYERS)
 for(const layer of LAYERS)asked.add('ground-'+layer+'.webp');
 assert.deepEqual([...asked].sort(),names);
});
test('each has an address the build understands, once in the text, and is where it says',()=>{
 const text=readFileSync(new URL('files.js',look),'utf8');let bytes=0;
 for(const name of names){assert.ok(text.includes(`'${name}':new URL('./files/${name}',import.meta.url).href`),name);const at=fileURLToPath(LOOK_FILES[name]);assert.ok(statSync(at).isFile());bytes+=statSync(at).size;assert.equal(lookAsset(name),LOOK_FILES[name]);}
 console.log('files of the look: '+(bytes/1e6).toFixed(2)+' MB');assert.ok(bytes<6e6,'the budget of the way to the player');assert.throws(()=>lookAsset('nothing.webp'));
});
test('the offline cache keeps them under the names the build gives',()=>{
 const worker=readFileSync(new URL('../public/resource-cache-0.4-r1.js',import.meta.url),'utf8'),rule=/const hashedModule=(\/.+\/);/.exec(worker)?.[1];assert.ok(rule);const keeps=new RegExp(rule.slice(1,-1));
 for(const name of names){const [,stem,end]=/^(.+)\.(\w+)$/.exec(name);assert.ok(keeps.test(`${stem}-Ab3_dE-9.${end}`),name);}
});
