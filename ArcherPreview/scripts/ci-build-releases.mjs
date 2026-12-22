// CI release build (GitHub Actions, Linux): builds the 0.4-only site from the pushed source.
// Since 2026-12-04 (user) 0.1 and 0.2 are no longer published; build-moonforest-edition.mjs builds one release on a
// resource index of its own. Reviewed content that is not in git under public/ (it was only ever kept in the
// published site folder) is restored from ArcherPreviewSite first, hash-checked against the inventories there.
import {readFile,mkdir,copyFile,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {buildMoonforestEdition} from './build-moonforest-edition.mjs';

const project=resolve(import.meta.dirname,'..'),site=resolve(project,'../ArcherPreviewSite');
async function restoreShippedContent(){
 const seen=new Set(),items=[];let restored=0;
 for(const name of ['deployment-files.json','deployment-files-moonforest-0.2.json','deployment-files-moonforest-0.3.json']){
  const inv=JSON.parse(await readFile(resolve(site,name),'utf8'));
  for(const item of [...(inv.files||[]),...(inv.additiveContent||[])])if((item.path.startsWith('assets/content/')||/^assets\/[^/]+\.json$/.test(item.path))&&item.path!=='assets/resource-index.json'&&!seen.has(item.path)){seen.add(item.path);items.push(item);}
 }
 for(const item of items){
  const target=resolve(project,'public',item.path);
  try{await access(target);continue;}catch{/* missing: restore */}
  const bytes=await readFile(resolve(site,item.path));
  const body=item.path.endsWith('.json')?Buffer.from(bytes.toString('utf8').replace(/\r\n/g,'\n')):bytes;
  if(createHash('sha256').update(body).digest('hex')!==item.sha256)throw new Error('Shipped file does not match its inventory: '+item.path);
  await mkdir(dirname(target),{recursive:true});await copyFile(resolve(site,item.path),target);restored++;
 }
 return {listed:items.length,restored};
}
console.log('shipped content',await restoreShippedContent());
console.log('== build 0.4');
const result=await buildMoonforestEdition();
console.log(JSON.stringify({files:result.files,bytes:result.bytes,leftOutFiles:result.leftOutFiles,leftOutBytes:result.leftOutBytes}));
