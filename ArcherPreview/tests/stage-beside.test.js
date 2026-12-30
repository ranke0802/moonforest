// Two releases on one site (scripts/stage-edition-beside.mjs): both pages read the list of content files under one name.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {placeBeside,uniteIndex,uniteSizes} from '../scripts/stage-edition-beside.mjs';

const name=(letter,type='bin')=>letter.repeat(64)+'.'+type,pack=(letter,files,size)=>({url:`bundles/${letter.repeat(64)}.mfp.gz`,bytes:10,unpackedBytes:size,files});
const older={version:1,revision:'0'.repeat(64),files:{[name('a')]:5,[name('b')]:6,[name('c')]:7},bundles:[pack('1',[name('a'),name('b')],11)]};
const newer={version:1,revision:'1'.repeat(64),files:{[name('a')]:5,[name('d')]:8,[name('e')]:9},bundles:[pack('2',[name('d'),name('e')],17)]};

test('the two lists of content files become one that holds every file of both',()=>{
 const both=uniteIndex(older,newer);assert.deepEqual(Object.keys(both.files),['a','b','c','d','e'].map(letter=>name(letter)));
 assert.equal(both.bundles.length,2);assert.equal(both.revision,createHash('sha256').update(JSON.stringify({files:both.files,bundles:both.bundles})).digest('hex'));
 // A file may be in one bundle only: the newer release's stands.
 const shared=uniteIndex(older,{...newer,bundles:[pack('2',[name('a'),name('d')],13)]});assert.deepEqual(shared.bundles.map(one=>one.url[8]),['2']);
 assert.throws(()=>uniteSizes({[name('a')]:5},{[name('a')]:6}),/two sizes/);
});
test('the older site is laid beside the newer: lists united, other differences still stop it',async()=>{
 const root=await mkdtemp(join(tmpdir(),'beside-')),put=async(site,path,body)=>{const file=join(root,site,path);await mkdir(dirname(file),{recursive:true});await writeFile(file,typeof body==='string'?body:JSON.stringify(body));};
 try{
  const assets='ArcherPreviewSite/assets/';
  for(const [site,index,page] of [['old',older,'0.3'],['new',newer,'0.4']]){
   await put(site,assets+'resource-index.json',index);await put(site,assets+'resource-sizes.json',{version:1,files:index.files});await put(site,`ArcherPreviewSite/moonforest-${page}.html`,page);
   for(const file of Object.keys(index.files))await put(site,assets+'content/'+file,file);
  }
  await placeBeside(join(root,'old'),join(root,'new'));
  const read=async path=>JSON.parse(await readFile(join(root,'new',assets+path),'utf8'));
  assert.equal(Object.keys((await read('resource-index.json')).files).length,5);assert.equal(Object.keys((await read('resource-sizes.json')).files).length,5);
  assert.equal(await readFile(join(root,'new',assets+'content/'+name('b')),'utf8'),name('b'));
  // The notices of the newer one stand for both.
  const notices=['NOTICE.txt','AUDIO_CREDITS.txt','audio-credits.html'];for(const file of notices){await put('old','ArcherPreviewSite/'+file,'0.3');await put('new','ArcherPreviewSite/'+file,'0.4');}
  await placeBeside(join(root,'old'),join(root,'new'));for(const file of notices)assert.equal(await readFile(join(root,'new','ArcherPreviewSite',file),'utf8'),'0.4');
  await put('old',assets+'other.json',{a:1});await put('new',assets+'other.json',{a:2});
  await assert.rejects(placeBeside(join(root,'old'),join(root,'new')),/disagree on: .*other\.json/);
 }finally{await rm(root,{recursive:true,force:true});}
});
