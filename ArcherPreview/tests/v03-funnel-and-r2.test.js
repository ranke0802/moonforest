import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {parseHTML} from 'linkedom';
import {FUNNEL_STEPS,createFunnelTelemetry,resolveFunnelEndpoint} from '../src/v03/funnel-telemetry.js';
import {resolveAssetBaseUrl,resolveImmutableAssetUrl} from '../src/asset-base-url.js';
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
    assert.equal(res.pagesFiles,3);
    assert.equal(res.r2Files,2);
    const html=await readFile(join(out,'pages/ArcherPreviewSite/moonforest-0.3.html'),'utf8');
    assert.ok(html.includes('name="moonforest-asset-base" content="https://assets.moonforest.example/"'));
    assert.ok(html.includes('name="moonforest-funnel" content="https://funnel.moonforest.example/event"'));
    assert.equal(await readFile(join(out,'r2/assets/content/'+ktx),'utf8'),'KTX2DATA');
    assert.equal(await readFile(join(out,'r2/assets/'+bundle),'utf8'),'BUNDLEBYTES');
    const headers=await readFile(join(out,'pages/_headers'),'utf8');
    assert.ok(headers.includes('immutable'));
    const up=JSON.parse(await readFile(join(out,'r2-upload-manifest.json'),'utf8'));
    assert.equal(up.r2.objects.length,2);
  }finally{await rm(root,{recursive:true,force:true});}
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
