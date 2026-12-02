import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {authoredMapPath,authoredMapFile} from '../src/authored-map-path.js';

test('an authored map is published at its 0.1 path or beside it by revision',()=>{
 assert.equal(authoredMapPath('great-plains','authored/maps/great-plains.json'),true);
 assert.equal(authoredMapPath('great-plains',authoredMapFile('great-plains',220)),true);
 assert.equal(authoredMapFile('village',4),'authored/maps/village.r4.json');
 for(const path of ['authored/maps/village.json','authored/maps/great-plains.r0.json','authored/maps/great-plains.r22a.json','authored/maps/../maps/great-plains.json','/authored/maps/great-plains.json','authored/maps/great-plainsXr2.json',null])
  assert.equal(authoredMapPath('great-plains',path),false,String(path));
 assert.equal(authoredMapPath('great.plains','authored/maps/greatXplains.json'),false);
});

// 2026-12-02: the release build stops when a 0.2/0.3 file would change a file 0.1 shipped (authored/maps/great-plains.json).
test('registered authored maps never change a file 0.1 shipped',()=>{
 const baseline=new Map(JSON.parse(readFileSync(new URL('../../ArcherPreviewSite/deployment-files.json',import.meta.url),'utf8')).files.map(item=>[item.path,item]));
 const index=JSON.parse(readFileSync(new URL('../src/authored-map-index.json',import.meta.url),'utf8'));
 for(const [mapId,entry] of Object.entries(index.maps)){
  assert.equal(authoredMapPath(mapId,entry.path),true,mapId);
  const bytes=readFileSync(new URL('../public/'+entry.path,import.meta.url)),sha256=createHash('sha256').update(bytes).digest('hex');
  assert.equal(sha256,entry.sha256,mapId);
  const shipped=baseline.get(entry.path);
  if(shipped)assert.equal(shipped.sha256,sha256,entry.path+' is 0.1\'s file');
 }
 for(const [path,item] of baseline)if(path.startsWith('authored/maps/')){
  const bytes=readFileSync(new URL('../public/'+path,import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),item.sha256,path+' keeps 0.1\'s bytes');
 }
});
