import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';
import {FUNNEL_STEPS,createFunnelTelemetry,resolveFunnelEndpoint} from '../src/v03/funnel-telemetry.js';
import {resolveAssetBaseUrl,resolveImmutableAssetUrl} from '../src/asset-base-url.js';
import {ResourceDownloads} from '../src/resource-downloads.js';
import {repairCachedResource} from '../src/resource-repair.js';
import {stageCloudflareR2} from '../scripts/stage-cloudflare-r2.mjs';
import funnelWorker from '../../Tools/cloudflare/funnel-worker.js';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

test('funnel telemetry stays silent when unconfigured, rejects non-HTTPS URLs, and fires each of the 7 steps at most once',()=>{
  const {document:doc,window:view}=parseHTML('<!doctype html><html><head></head><body></body></html>');
  assert.equal(resolveFunnelEndpoint({view,doc}),null);
  const beacons=[];
  const silent=createFunnelTelemetry({view,doc,sendBeacon:(u,b)=>{beacons.push([u,b]);return true;}});
  assert.equal(silent.mark('page_open'),true);
  assert.equal(beacons.length,0,'no network call when endpoint is unconfigured');

  // Reject unsafe schemes
  doc.head.innerHTML='<meta name="moonforest-funnel" content="javascript:alert(1)">';
  assert.equal(resolveFunnelEndpoint({view,doc}),null);
  doc.head.innerHTML='<meta name="moonforest-funnel" content="https://funnel.example.test/event">';
  assert.equal(resolveFunnelEndpoint({view,doc}),'https://funnel.example.test/event');

  const sent=[];
  let clock=100;
  const active=createFunnelTelemetry({
    view,doc,mode:'duel',lang:'ko',now:()=>clock,
    sendBeacon:(url,body)=>{sent.push({url,body});return true;},
  });
  for(const step of FUNNEL_STEPS){
    clock+=250;
    assert.equal(active.mark(step,{boss:'wolf',rank:'S+'}),true);
    assert.equal(active.mark(step),false,'duplicate step fires zero extra beacons');
  }
  assert.equal(active.mark('unknown_step'),false);
  assert.equal(sent.length,FUNNEL_STEPS.length);
  assert.equal(active.inspect().count,FUNNEL_STEPS.length);
  assert.equal(active.inspect().enabled,true);
});

test('asset base URL routes only immutable assets/content and assets/bundles to CDN while preserving relative URLs by default',()=>{
  const {document:doc,window:view}=parseHTML('<!doctype html><html><head></head><body></body></html>');
  assert.equal(resolveAssetBaseUrl({view,doc}),null);
  const base='https://moonforest.pages.dev/ArcherPreviewSite/assets/';
  const content='a'.repeat(64)+'.ktx2';
  assert.equal(resolveImmutableAssetUrl('./content/'+content,base,null),`https://moonforest.pages.dev/ArcherPreviewSite/assets/content/${content}`);

  doc.head.innerHTML='<meta name="moonforest-asset-base" content="https://assets.moonforest.example">';
  const cdn=resolveAssetBaseUrl({view,doc});
  assert.equal(cdn,'https://assets.moonforest.example/');
  assert.equal(resolveImmutableAssetUrl('/ArcherPreviewSite/assets/content/'+content,base,cdn),`https://assets.moonforest.example/assets/content/${content}`);
  assert.equal(resolveImmutableAssetUrl('/ArcherPreviewSite/assets/bundles/pack-1.mfp.gz',base,cdn),'https://assets.moonforest.example/assets/bundles/pack-1.mfp.gz');
  assert.equal(resolveImmutableAssetUrl('/ArcherPreviewSite/assets/village.json',base,cdn),'https://moonforest.pages.dev/ArcherPreviewSite/assets/village.json');
  assert.equal(resolveImmutableAssetUrl('../assets/content/'+content,base,cdn),`https://moonforest.pages.dev/ArcherPreviewSite/assets/content/${content}`,'path traversal never reroutes');
});

test('stageCloudflareR2 splits pages (<25 MiB) and r2 immutable objects and injects meta tags',async()=>{
  const root=await mkdtemp(join(tmpdir(),'mf-cf-r2-'));
  try{
    const dist=join(root,'ArcherPreview/dist/moonforest-0.3');
    const pub=join(root,'ArcherPreview/public');
    const put=async(base,rel,body)=>{
      const full=join(base,rel);await mkdir(dirname(full),{recursive:true});await writeFile(full,body);
      return {path:rel,bytes:Buffer.byteLength(body),sha256:sha(Buffer.from(body))};
    };
    const ktx='a'.repeat(64)+'.ktx2',bundle='bundles/pack-01.mfp.gz';
    const files=[
      await put(dist,'moonforest-0.3.html','<!doctype html><html><head><title>0.3</title></head><body></body></html>'),
      await put(dist,'moonforest-shell.html','<!doctype html><html><head><title>shell</title></head><body></body></html>'),
      await put(dist,'assets/main.js','console.log(1);'),
      await put(pub,'resource-cache.js',await readFile(new URL('../public/resource-cache.js',import.meta.url))),
      await put(pub,'assets/content/'+ktx,'KTX2DATA'),
      await put(pub,'assets/'+bundle,'BUNDLEBYTES'),
    ];
    const manifest={version:3,release:'moonforest-0.3',standalone:true,resourceRevision:'1'.repeat(64),bytes:files.reduce((s,f)=>s+f.bytes,0),files};
    await writeFile(join(dist,'deployment-files-moonforest-0.3.json'),JSON.stringify(manifest));

    const out=join(root,'_cf');
    const res=await stageCloudflareR2(root,out,{
      assetBaseUrl:'https://assets.moonforest.example/',
      funnelUrl:'https://funnel.moonforest.example/event',
    });
    assert.equal(res.pagesFiles,4);
    assert.equal(res.r2Files,2);
    const html=await readFile(join(out,'pages/ArcherPreviewSite/moonforest-0.3.html'),'utf8');
    assert.ok(html.includes('name="moonforest-asset-base" content="https://assets.moonforest.example/"'));
    assert.ok(html.includes('name="moonforest-funnel" content="https://funnel.moonforest.example/event"'));
    const sw=await readFile(join(out,'pages/ArcherPreviewSite/resource-cache.js'),'utf8');
    assert.ok(sw.includes('const ASSET_BASE_URL = "https://assets.moonforest.example/";'));
    const redirects=await readFile(join(out,'pages/_redirects'),'utf8');
    assert.ok(redirects.includes('/ArcherPreviewSite/assets/content/* https://assets.moonforest.example/assets/content/:splat 302'));
    assert.ok(redirects.includes('/ArcherPreviewSite/assets/bundles/* https://assets.moonforest.example/assets/bundles/:splat 302'));
    assert.equal(await readFile(join(out,'r2/assets/content/'+ktx),'utf8'),'KTX2DATA');
    assert.equal(await readFile(join(out,'r2/assets/'+bundle),'utf8'),'BUNDLEBYTES');
    const headers=await readFile(join(out,'pages/_headers'),'utf8');
    assert.ok(headers.includes('immutable'));
    assert.ok(headers.includes('/ArcherPreviewSite/resource-cache*.js'));
    const up=JSON.parse(await readFile(join(out,'r2-upload-manifest.json'),'utf8'));
    assert.equal(up.r2.objects.length,2);

    // Execute staged service worker: logical Pages URL fetches from R2 and caches under Pages key.
    const cacheMap=new Map();
    const caches={async open(){return {
      async match(k){return cacheMap.get(typeof k==='string'?k:k.url);},
      async put(k,v){cacheMap.set(typeof k==='string'?k:k.url,v);},
    };}};
    const listeners={};
    const fetched=[];
    vm.runInNewContext(sw,{
      URL,Response,Request,Headers,caches,
      self:{registration:{scope:'https://moonforest.pages.dev/ArcherPreviewSite/'},clients:{matchAll:async()=>[],claim(){}},skipWaiting(){},addEventListener(t,fn){listeners[t]=fn;}},
      fetch:async(u)=>{fetched.push(String(u));return new Response('R2BYTES',{status:200});},
    });
    const logical=`https://moonforest.pages.dev/ArcherPreviewSite/assets/content/${ktx}`;
    const dispatch=async()=>{
      let p=null;
      listeners.fetch({request:new Request(logical),respondWith(r){p=r;},waitUntil(){}});
      return await p;
    };
    const first=await dispatch();
    assert.equal(await first.text(),'R2BYTES');
    assert.deepEqual(fetched,[`https://assets.moonforest.example/assets/content/${ktx}`]);
    assert.ok(cacheMap.has(logical),'CacheStorage key must stay on Pages origin');
    const second=await dispatch();
    assert.equal(await second.text(),'R2BYTES');
    assert.equal(fetched.length,1,'second request must hit CacheStorage without fetching R2');
  }finally{await rm(root,{recursive:true,force:true});}
});

test('ResourceDownloads and repairCachedResource fetch from R2 without preflight headers while keying CacheStorage on Pages origin',async()=>{
  const base='https://moonforest.pages.dev/ArcherPreviewSite/assets/';
  const cdn='https://pub-test.r2.dev/';
  const packedA=Buffer.from('PACKED-MESH-PAYLOAD-A-'.repeat(16));
  const packedB=Buffer.from('PACKED-MESH-PAYLOAD-B-'.repeat(16));
  const nameA=`${sha(packedA)}.bin`;
  const nameB=`${sha(packedB)}.bin`;
  const looseBytes=Buffer.from('LOOSE-TEXTURE-PAYLOAD');
  const looseName=`${sha(looseBytes)}.ktx2`;
  const combined=Buffer.concat([packedA,packedB]);
  const gzipped=gzipSync(combined);
  const packUrl=`bundles/${sha(gzipped)}.mfp.gz`;

  const makeCache=()=>{
    const map=new Map();
    const cache={
      map,
      async match(k){const hit=map.get(typeof k==='string'?k:k.url);return hit?hit.clone():undefined;},
      async put(k,v){const buf=Buffer.from(await v.arrayBuffer());map.set(typeof k==='string'?k:k.url,new Response(buf,{status:v.status,headers:v.headers}));},
      async keys(q){
        if(!q)return [...map.keys()].map(u=>({url:u}));
        const key=typeof q==='string'?q:q.url;
        return map.has(key)?[{url:key}]:[];
      },
    };
    return {cache,storage:{async open(){return cache;}}};
  };

  const {cache,storage}=makeCache();
  const requests=[];
  const fetcher=async(url,init={})=>{
    requests.push({url:String(url),headers:init.headers?{...init.headers}:null});
    if(String(url).endsWith(packUrl))return new Response(gzipped,{status:200});
    if(String(url).endsWith(looseName))return new Response(looseBytes,{status:200});
    return new Response('missing',{status:404});
  };
  const index={
    version:1,
    revision:'a'.repeat(64),
    files:{[nameA]:packedA.length,[nameB]:packedB.length,[looseName]:looseBytes.length},
    bundles:[{url:packUrl,bytes:gzipped.length,unpackedBytes:combined.length,files:[nameA,nameB]}],
  };
  const downloads=new ResourceDownloads(index.files,base,{cacheStorage:storage,fetcher,index,assetBase:cdn});
  await downloads.prepare([`./content/${nameA}`,`./content/${nameB}`,`./content/${looseName}`]);

  assert.equal(requests.length,2);
  assert.equal(requests[0].url,`https://pub-test.r2.dev/assets/${packUrl}`);
  assert.equal(requests[1].url,`https://pub-test.r2.dev/assets/content/${looseName}`);
  assert.equal(requests[1].headers,null,'cross-origin R2 fetch must omit custom headers to avoid CORS preflight');
  const logicalA=`${base}content/${nameA}`;
  const logicalB=`${base}content/${nameB}`;
  const looseLogical=`${base}content/${looseName}`;
  assert.ok(cache.map.has(logicalA),'bundle member A cached under Pages logical key');
  assert.ok(cache.map.has(logicalB),'bundle member B cached under Pages logical key');
  assert.ok(cache.map.has(looseLogical),'loose file cached under Pages logical key');
  assert.equal(await (await cache.match(logicalA)).text(),packedA.toString('utf8'));
  assert.equal(await (await cache.match(logicalB)).text(),packedB.toString('utf8'));
  assert.equal(await (await cache.match(looseLogical)).text(),'LOOSE-TEXTURE-PAYLOAD');

  // Corrupt the cached entry and verify repairCachedResource fetches clean bytes from R2 without custom headers.
  await cache.put(looseLogical,new Response('CORRUPTED',{status:200}));
  const repairCalls=[];
  const repaired=await repairCachedResource(looseLogical,{
    expectedSize:looseBytes.length,
    cacheStorage:storage,
    assetBase:cdn,
    fetcher:async(url,init={})=>{
      repairCalls.push({url:String(url),headers:init.headers?{...init.headers}:null});
      return new Response(looseBytes,{status:200});
    },
  });
  assert.equal(repaired.status,'repaired');
  assert.equal(repairCalls.length,1);
  assert.equal(repairCalls[0].url,`https://pub-test.r2.dev/assets/content/${looseName}`);
  assert.equal(repairCalls[0].headers,null,'cross-origin R2 repair must omit custom headers');
  assert.equal(await (await cache.match(looseLogical)).text(),'LOOSE-TEXTURE-PAYLOAD');

  // Default (GitHub Pages / assetBase=null) preserves Pages origin and X-Moonforest-Cache-Writer header.
  const {storage:ghStorage}=makeCache();
  const ghRequests=[];
  const ghDownloads=new ResourceDownloads({[looseName]:looseBytes.length},base,{
    cacheStorage:ghStorage,assetBase:null,
    fetcher:async(url,init={})=>{ghRequests.push({url:String(url),headers:init.headers??null});return new Response(looseBytes,{status:200});},
  });
  await ghDownloads.prepare([`./content/${looseName}`]);
  assert.equal(ghRequests[0].url,looseLogical);
  assert.equal(ghRequests[0].headers?.['X-Moonforest-Cache-Writer'],'page');
});

test('Cloudflare funnel worker validates events, increments daily KV counts, and serves summary',async()=>{
  const kvStore=new Map();
  const env={
    ALLOWED_ORIGINS:'https://moonforest.pages.dev',
    SUMMARY_TOKEN:'secret-1',
    FUNNEL_KV:{
      async get(k){return kvStore.get(k)??null;},
      async put(k,v){kvStore.set(k,v);},
    },
  };
  const bad=await funnelWorker.fetch(new Request('https://funnel.test/event',{method:'POST',body:JSON.stringify({step:'evil',mode:'story'})}),env);
  assert.equal(bad.status,400);

  const ok=await funnelWorker.fetch(new Request('https://funnel.test/event',{method:'POST',headers:{Origin:'https://moonforest.pages.dev'},body:JSON.stringify({step:'first_parry',mode:'duel',elapsedMs:4200})}),env);
  assert.equal(ok.status,204);

  const unauth=await funnelWorker.fetch(new Request('https://funnel.test/summary'),env);
  assert.equal(unauth.status,401);

  const today=new Date().toISOString().slice(0,10);
  const sumRes=await funnelWorker.fetch(new Request(`https://funnel.test/summary?token=secret-1&day=${today}`),env);
  assert.equal(sumRes.status,200);
  const sum=await sumRes.json();
  assert.equal(sum.duel.first_parry,1);
  assert.equal(sum.story.first_parry,0);
});
