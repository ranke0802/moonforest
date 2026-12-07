import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeLoadRecord,analyzePerfRecord,formatReport} from '../../Tools/analyze-perf-record.mjs';

test('analyzeLoadRecord extracts cache.keys, 8-way probes and slowest streaming steps',()=>{
  const rep=analyzeLoadRecord({
    createdAt:'2026-12-07T04:23:33Z',
    summary:{firstVisit:false,totalMs:12340,steps:{download:2100,model:4000}},
    game:{
      gpuTier:'mobile',
      graphics:{renderer:'Adreno 740'},
      downloads:[{cacheHits:144,downloadBytes:0,cacheKeyLists:0,cacheKeyListMs:0,cacheProbeUrls:144,cacheProbeBatches:18,cacheProbeMs:15.1,cacheAdaptiveSeeded:true,concurrency:4}],
      scenery:{streamSteps:{prefetch:{ms:900,maxMs:250,worst:'rock:2'},materials:{ms:300,maxMs:90,worst:'tree:1'}}},
    },
  },'sample-load.json');
  assert.equal(rep.cache.cacheKeyLists,0);
  assert.equal(rep.cache.cacheAdaptiveSeeded,true);
  assert.equal(rep.streamTop[0].step,'prefetch');
  const txt=formatReport(rep);
  assert.ok(txt.includes('cache.keys()=0회'));
  assert.ok(txt.includes('seeded=true'));
});

test('analyzePerfRecord separates covered vs during-play shaders, 150s split, map round-trips and revisit cache',()=>{
  const seconds=[];
  for(let i=0;i<180;i++){
    seconds.push({
      second:i,frames:i<150?60:45,workTotalMs:i<150?360:540,
      maxIntervalMs:i===160?75:16.7,
      sum:{shaderCompileAttemptsBetweenFrames:i===160?2:0},
      probe:{map:i<90?'great-plains':'village',calibrationMs:i<150?3.5:6.5,jsHeapMB:i<90?700:500,retainedTextureSourceMB:i<90?95:60},
    });
  }
  const rep=analyzePerfRecord({
    format:'moonforest-frame-recording',startedAt:'2026-12-07T04:30:00Z',frames:10350,seconds,
    ktxUploads:[{startedAtMs:10000,completedAtMs:10200,covered:true}],
    metadata:{preparedShaders:{rejected:0},meleeMisses:[{gate:'ray'}]},
    endSnapshot:{
      lastFrameError:null,
      graphicsDevice:{renderer:'Adreno 740'},
      animationBindings:{player:{reused:1200},enemies:[{bindings:{eligible:true,reused:40}}]},
      resourceDownloadVisits:[{cacheHits:144,cacheKeyLists:0,cacheKeyListMs:0,cacheProbeUrls:144,cacheProbeBatches:18,cacheProbeMs:15.1,cacheAdaptiveSeeded:true}],
      recentShaderEffects:[
        {observedAtMs:10100,shader:'pbr',owners:['inn-sign']},
        {observedAtMs:55000,shader:'default',owners:['mystery-mesh']},
      ],
      recentDelays:[{step:'after start:map-materials',ms:24.5}],
    },
  },'sample-perf.json');
  assert.equal(rep.split150s.early.fpsMed,60);
  assert.equal(rep.split150s.late.fpsMed,45);
  assert.equal(rep.shadersCoveredCount,1);
  assert.equal(rep.shadersDuringPlay.length,1);
  assert.equal(rep.shadersDuringPlay[0].owners[0],'mystery-mesh');
  assert.equal(rep.meleeMissCount,1);
  assert.equal(rep.revisitCache[0].keyLists,0);
  const txt=formatReport(rep);
  assert.ok(txt.includes('keys=0/0ms'));
  assert.ok(txt.includes('플레이중=1건'));
  assert.ok(txt.includes('mystery-mesh'));
});
