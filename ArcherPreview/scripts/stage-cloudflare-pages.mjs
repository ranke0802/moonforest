// The 0.4 site once more, for Cloudflare Pages (moonforest.pages.dev): the very files that go to GitHub Pages
// (stage-edition-pages.mjs, before 0.3 is laid beside them), with what that host needs besides.
//   _headers  files named by their content are kept by the browser for a year; pages and lists are asked for again
//   404.html  without it Cloudflare answers a missing file with the front page and "200", and the game reads that as a model
// The addresses in the share preview name this host. 0.3 stays on GitHub Pages: its pages go by their ".html" names,
// which Cloudflare leaves out of the address.
// Usage: node scripts/stage-cloudflare-pages.mjs <the staged 0.4 site> <output>
import {cp,readdir,readFile,rm,stat,writeFile} from 'node:fs/promises';
import {join,relative,resolve,sep} from 'node:path';

export const FILE_LIMIT=25*1024*1024,FILES_LIMIT=20_000;
export const GITHUB_SITE='https://ranke0802.github.io/moonforest/',CLOUDFLARE_SITE='https://moonforest.pages.dev/';
const YEAR='  Cache-Control: public, max-age=31536000, immutable\n';
// One rule at most matches a path: two values of one header would be joined.
export const HEADERS=['assets/content/*','assets/bundles/*','assets/chapter2-stills/*','assets/*.js','assets/*.css','assets/*.woff2'].map(path=>`/ArcherPreviewSite/${path}\n${YEAR}`).join('\n');
export const MISSING='<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MoonForest</title><style>body{background:#000;color:#ece0bc;font:18px system-ui;padding:3rem}a{color:#e6cf8f}</style></head><body><p><a href="/">MoonForest</a></p></body></html>\n';

async function list(root){
 const found=[];
 async function walk(directory){for(const entry of await readdir(directory,{withFileTypes:true})){const full=join(directory,entry.name);if(entry.isDirectory())await walk(full);else found.push(relative(root,full).split(sep).join('/'));}}
 await walk(root);return found;
}
// A script or stylesheet straight under assets/ whose name does not carry its content must not be kept for a year.
const hashed=/-[A-Za-z0-9_-]{8}\.(?:js|css|woff2)$/;
export async function stageCloudflare(site,output){
 const from=resolve(site),to=resolve(output);
 await rm(to,{recursive:true,force:true});await cp(from,to,{recursive:true});await rm(join(to,'.nojekyll'),{force:true});
 const paths=await list(to),heavy=[],plain=[];let bytes=0;
 for(const path of paths){
  const size=(await stat(join(to,path))).size;bytes+=size;if(size>FILE_LIMIT)heavy.push(path+' '+size);
  if(/^ArcherPreviewSite\/assets\/[^/]+\.(?:js|css|woff2)$/.test(path)&&!hashed.test(path))plain.push(path);
  if(path.endsWith('.html')){const page=await readFile(join(to,path),'utf8');if(page.includes(GITHUB_SITE))await writeFile(join(to,path),page.replaceAll(GITHUB_SITE,CLOUDFLARE_SITE));}
 }
 if(heavy.length)throw new Error('Over 25 MiB, which Cloudflare Pages does not take: '+heavy.join(', '));
 if(plain.length)throw new Error('Named without their content, yet kept for a year: '+plain.join(', '));
 if(paths.length+2>FILES_LIMIT)throw new Error('More files than Cloudflare Pages takes: '+paths.length);
 await writeFile(join(to,'_headers'),HEADERS);await writeFile(join(to,'404.html'),MISSING);
 return {files:paths.length+2,bytes};
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)console.log(JSON.stringify(await stageCloudflare(process.argv[2],process.argv[3])));
