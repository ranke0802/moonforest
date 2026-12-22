// Puts the preserved 0.3 site beside 0.4 (2026-12-22, user: "0.3과 비교할 수 있도록 0.3은 유지한다").
//   node stage-edition-beside.mjs <0.3 site folder> <0.4 site folder>
// Both were staged and checked by their own release. Files are content-addressed, so nearly all are the same file;
// only what 0.4 does not have is copied into its folder. A path both have with different bytes stays 0.4's when it
// is one of SHARED (the shell opens either page by name; the notices only grew), and is an error otherwise.
import {readdir,readFile,copyFile,mkdir,stat} from 'node:fs/promises';
import {resolve,relative,dirname,sep} from 'node:path';
import {createHash} from 'node:crypto';

export const SITE_LIMIT=1_000_000_000;
const SHARED=new Set(['index.html','.nojekyll','ArcherPreviewSite/moonforest-shell.html']);
async function files(root){
 const found=[];
 async function walk(directory){for(const entry of await readdir(directory,{withFileTypes:true})){const full=resolve(directory,entry.name);if(entry.isDirectory())await walk(full);else if(entry.isFile())found.push(relative(root,full).split(sep).join('/'));else throw new Error('A site holds only regular files: '+full);}}
 await walk(root);return found;
}
const hash=async path=>createHash('sha256').update(await readFile(path)).digest('hex');
export async function placeBeside(previous,site){
 const present=new Set(await files(site)),copied=[],conflicts=[];let bytes=0;
 for(const path of present)bytes+=(await stat(resolve(site,path))).size;
 for(const path of await files(previous)){
  if(present.has(path)){if(!SHARED.has(path)&&await hash(resolve(previous,path))!==await hash(resolve(site,path)))conflicts.push(path);continue;}
  const target=resolve(site,path);await mkdir(dirname(target),{recursive:true});await copyFile(resolve(previous,path),target);copied.push(path);bytes+=(await stat(target)).size;
 }
 if(conflicts.length)throw new Error('0.3 and 0.4 disagree on: '+conflicts.slice(0,8).join(', '));
 for(const page of ['moonforest-0.3.html','moonforest-0.4.html'])if(!(await stat(resolve(site,'ArcherPreviewSite',page)).catch(()=>null)))throw new Error('The site lacks '+page);
 if(bytes>=SITE_LIMIT)throw new Error('The two versions together exceed the 1 GB site limit: '+bytes);
 return {copied:copied.length,bytes};
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)console.log(JSON.stringify(await placeBeside(resolve(process.argv[2]),resolve(process.argv[3]))));
