// Stages the reviewed MoonForest 0.3 build into split Cloudflare Pages + R2 trees:
//   <output>/pages/  — HTML, JS, CSS, manifests, service worker, Cloudflare _headers (<25 MiB per file)
//   <output>/r2/     — immutable assets/content/* and assets/bundles/* payloads (R2 egress = $0)
//   <output>/r2-upload-manifest.json — exact sha256/bytes/Cache-Control list for R2 sync
// Does not modify GitHub Pages deployment or existing build outputs.
import {readFile,writeFile,mkdir,copyFile,lstat} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {RELEASE_V3,RELEASE_V3_MANIFEST,deploymentPath,assertDescriptor} from './release-deployment.mjs';
import {RETIRED_PAGES} from './edition-deployment.mjs';
import {verifySourceProvenance} from './source-provenance.mjs';

export const CLOUDFLARE_PAGES_MAX_FILE_BYTES=25*1024*1024;
const isR2Object=path=>path.startsWith('assets/content/')||path.startsWith('assets/bundles/');

function injectMetaTags(html,{assetBaseUrl=null,funnelUrl=null}={}){
  const tags=[];
  if(assetBaseUrl)tags.push(`<meta name="moonforest-asset-base" content="${assetBaseUrl.replace(/"/g,'&quot;')}">`);
  if(funnelUrl)tags.push(`<meta name="moonforest-funnel" content="${funnelUrl.replace(/"/g,'&quot;')}">`);
  if(!tags.length)return html;
  return html.replace(/<\/head>/i,`${tags.join('\n')}\n</head>`);
}

const PAGES_HEADERS=`# Cloudflare Pages cache & security headers for MoonForest 0.3
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/ArcherPreviewSite/assets/*.js
  Cache-Control: public, max-age=31536000, immutable

/ArcherPreviewSite/assets/*.css
  Cache-Control: public, max-age=31536000, immutable

/ArcherPreviewSite/*.html
  Cache-Control: public, max-age=0, must-revalidate

/ArcherPreviewSite/assets/*.json
  Cache-Control: public, max-age=60, must-revalidate

/ArcherPreviewSite/resource-cache*.js
  Cache-Control: public, max-age=0, must-revalidate
`;

const ROOT_INDEX=`<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MoonForest</title><meta http-equiv="refresh" content="0;url=./ArcherPreviewSite/moonforest-0.3.html"><style>body{background:#000;color:#ece0bc;font:18px system-ui;padding:3rem}a{color:#e6cf8f}</style></head><body><p><a href="./ArcherPreviewSite/moonforest-0.3.html">MoonForest</a></p><script>const url=new URL('./ArcherPreviewSite/moonforest-0.3.html',location.href);url.search=location.search;url.hash=location.hash;location.replace(url.href)</script></body></html>
`;

export async function stageCloudflareR2(repository,output,{assetBaseUrl=null,funnelUrl=null,verifyProvenance=null}={}){
  const root=resolve(repository),project=resolve(root,'ArcherPreview');
  const dist=resolve(project,'dist/moonforest-0.3'),publicRoot=resolve(project,'public'),dest=resolve(output);
  const pagesRoot=resolve(dest,'pages'),r2Root=resolve(dest,'r2');
  const manifestBytes=await readFile(resolve(dist,RELEASE_V3_MANIFEST));
  const manifest=JSON.parse(manifestBytes);
  if(manifest.version!==3||manifest.release!==RELEASE_V3||manifest.standalone!==true||!Array.isArray(manifest.files)){
    throw new Error('The 0.3-only inventory is missing: run the release build first');
  }
  if(manifest.sourceProvenance&&verifyProvenance)await verifyProvenance(root,manifest.sourceProvenance);

  const seen=new Set();
  const r2Objects=[];
  let pagesFiles=0,pagesBytes=0,r2Bytes=0;

  for(const item of manifest.files){
    if(seen.has(item.path))throw new Error('Duplicate deployment path: '+item.path);
    seen.add(item.path);
    if(RETIRED_PAGES.includes(item.path))throw new Error('A retired page is in the deployment: '+item.path);
    let source=deploymentPath(dist,item.path);
    try{if(!(await lstat(source)).isFile())throw new Error('Deployment requires regular files');}
    catch(error){
      if(error.code!=='ENOENT')throw error;
      source=deploymentPath(publicRoot,item.path);
      if(!(await lstat(source)).isFile())throw new Error('Deployment requires regular files');
    }
    const bytes=await readFile(source);
    assertDescriptor(bytes,item);

    if(isR2Object(item.path)){
      const target=deploymentPath(r2Root,item.path);
      await mkdir(dirname(target),{recursive:true});
      await copyFile(source,target);
      r2Objects.push({key:item.path,bytes:bytes.length,sha256:item.sha256,cacheControl:'public, max-age=31536000, immutable'});
      r2Bytes+=bytes.length;
    }else{
      if(bytes.length>CLOUDFLARE_PAGES_MAX_FILE_BYTES){
        throw new Error(`Pages file exceeds Cloudflare 25 MiB limit: ${item.path} (${bytes.length} bytes)`);
      }
      const target=deploymentPath(resolve(pagesRoot,'ArcherPreviewSite'),item.path);
      await mkdir(dirname(target),{recursive:true});
      if((item.path==='moonforest-0.3.html'||item.path==='moonforest-shell.html')&&(assetBaseUrl||funnelUrl)){
        const patched=injectMetaTags(bytes.toString('utf8'),{assetBaseUrl,funnelUrl});
        await writeFile(target,patched,'utf8');
        pagesBytes+=Buffer.byteLength(patched,'utf8');
      }else if(item.path==='resource-cache.js'&&assetBaseUrl){
        const normalizedBase=assetBaseUrl.endsWith('/')?assetBaseUrl:assetBaseUrl+'/';
        const raw=bytes.toString('utf8');
        if(!raw.includes("const ASSET_BASE_URL = '';"))throw new Error('resource-cache.js is missing the ASSET_BASE_URL placeholder');
        const patched=raw.replace("const ASSET_BASE_URL = '';",`const ASSET_BASE_URL = ${JSON.stringify(normalizedBase)};`);
        await writeFile(target,patched,'utf8');
        pagesBytes+=Buffer.byteLength(patched,'utf8');
      }else{
        await copyFile(source,target);
        pagesBytes+=bytes.length;
      }
      pagesFiles++;
    }
  }

  await mkdir(resolve(pagesRoot,'ArcherPreviewSite'),{recursive:true});
  await writeFile(resolve(pagesRoot,'ArcherPreviewSite',RELEASE_V3_MANIFEST),manifestBytes);
  await writeFile(resolve(pagesRoot,'index.html'),ROOT_INDEX,'utf8');
  await writeFile(resolve(pagesRoot,'_headers'),PAGES_HEADERS,'utf8');
  if(assetBaseUrl){
    const base=assetBaseUrl.replace(/\/+$/,'');
    const redirects=[
      '# Fallback redirect to Cloudflare R2 before Service Worker activates or when SW is unavailable',
      `/ArcherPreviewSite/assets/content/* ${base}/assets/content/:splat 302`,
      `/ArcherPreviewSite/assets/bundles/* ${base}/assets/bundles/:splat 302`,
      '',
    ].join('\n');
    await writeFile(resolve(pagesRoot,'_redirects'),redirects,'utf8');
  }
  const uploadManifest={
    version:1,
    release:manifest.release,
    resourceRevision:manifest.resourceRevision,
    assetBaseUrl,
    funnelUrl,
    pages:{files:pagesFiles,bytes:pagesBytes},
    r2:{files:r2Objects.length,bytes:r2Bytes,objects:r2Objects},
  };
  await writeFile(resolve(dest,'r2-upload-manifest.json'),JSON.stringify(uploadManifest,null,2)+'\n','utf8');
  return {pagesFiles,pagesBytes,r2Files:r2Objects.length,r2Bytes,release:manifest.release,resourceRevision:manifest.resourceRevision};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  const out=args.find(a=>!a.startsWith('--'))??'_cf_site';
  const flag=name=>args.find(a=>a.startsWith(`--${name}=`))?.slice(name.length+3)??null;
  const result=await stageCloudflareR2(resolve(import.meta.dirname,'../..'),resolve(out),{
    assetBaseUrl:flag('asset-base')??process.env.MOONFOREST_ASSET_BASE_URL??null,
    funnelUrl:flag('funnel-url')??process.env.MOONFOREST_FUNNEL_URL??null,
    verifyProvenance:verifySourceProvenance,
  });
  console.log(JSON.stringify(result));
}
