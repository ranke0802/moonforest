// The site on Cloudflare Pages (scripts/stage-cloudflare-pages.mjs, user 2026-12-29).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {mkdtemp,mkdir,readFile,rm,truncate,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {FILE_LIMIT,HEADERS,stageCloudflare} from '../scripts/stage-cloudflare-pages.mjs';
import {releaseRoute} from '../src/release-route.js';

const source=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
test('the same files, with this host in the share preview, its headers and a page for what is missing',async()=>{
 const root=await mkdtemp(join(tmpdir(),'cloudflare-')),site=join(root,'site'),out=join(root,'out'),put=async(path,body)=>{const file=join(site,path);await mkdir(dirname(file),{recursive:true});await writeFile(file,body);};
 try{
  await put('index.html','<meta content="https://ranke0802.github.io/moonforest/ArcherPreviewSite/v03/share-0.4.jpg">');await put('.nojekyll','');
  await put('ArcherPreviewSite/assets/main-Kn_oOA68.js','1');await put('ArcherPreviewSite/assets/content/'+'a'.repeat(64)+'.glb','2');
  assert.equal((await stageCloudflare(site,out)).files,5);
  assert.equal(await readFile(join(out,'index.html'),'utf8'),'<meta content="https://moonforest.pages.dev/ArcherPreviewSite/v03/share-0.4.jpg">');
  assert.equal(await readFile(join(out,'_headers'),'utf8'),HEADERS);assert.match(await readFile(join(out,'404.html'),'utf8'),/MoonForest/);
  await assert.rejects(readFile(join(out,'.nojekyll')));assert.match(await readFile(join(site,'index.html'),'utf8'),/github\.io/,'the site for GitHub stays as it is');
  await put('ArcherPreviewSite/assets/plain.js','3');await assert.rejects(stageCloudflare(site,out),/kept for a year: ArcherPreviewSite\/assets\/plain\.js/);
  await rm(join(site,'ArcherPreviewSite/assets/plain.js'));await put('ArcherPreviewSite/big.glb','');await truncate(join(site,'ArcherPreviewSite/big.glb'),FILE_LIMIT+1);
  await assert.rejects(stageCloudflare(site,out),/25 MiB.*big\.glb/);
 }finally{await rm(root,{recursive:true,force:true});}
});
test('a page served without ".html" has its full name back before anything reads it',async()=>{
 for(const [file,name] of [['moonforest-0.4.html','moonforest-0.4'],['moonforest-shell.html','moonforest-shell']]){
  const page=await source(file),scripts=[...page.matchAll(/<script(?: id="([^"]+)")?[^>]*>([\s\S]*?)<\/script>/g)];assert.equal(scripts[0][1],'moonforest-address',file+': first of all');
  const run=href=>{const location=new URL(href);let now=href;vm.runInNewContext(scripts[0][2],{location,history:{state:null,replaceState(_,__,to){now=new URL(to,href).href;}}});return now;};
  const at='https://moonforest.pages.dev/ArcherPreviewSite/'+name;
  assert.equal(run(at+'?chapter=2#a'),at+'.html?chapter=2#a');assert.equal(run(at+'.html?chapter=2'),at+'.html?chapter=2');
  if(name==='moonforest-0.4'){assert.equal(releaseRoute(at).edition,null,'why it is needed');assert.equal(releaseRoute(run(at)).edition,'moonforest-0.4');}
 }
 assert.match(await source('public/resource-cache-0.4-r1.js'),/named=page=>page\.pathname\.replace/);
});
