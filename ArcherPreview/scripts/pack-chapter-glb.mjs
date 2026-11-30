import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {basename,dirname,resolve} from 'node:path';
import {compressMeshopt} from './meshopt-lossless.js';

export function readChapterGlb(bytes){
  assert.equal(bytes.readUInt32LE(0),0x46546c67);
  assert.equal(bytes.readUInt32LE(4),2);
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  assert.equal(bytes.readUInt32LE(16),0x4e4f534a);
  const end=20+bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,end));
  assert.equal(bytes.readUInt32LE(end+4),0x004e4942);
  assert.equal(end+8+bytes.readUInt32LE(end),bytes.length);
  assert.equal(doc.buffers[0].uri,undefined);
  return {doc,bin:bytes.subarray(end+8)};
}

export async function packChapterGlb(bytes){
  const {doc,bin}=readChapterGlb(bytes);
  assert.equal(doc.buffers.length,1);
  const result=await compressMeshopt(doc,new Map([[undefined,{data:bin}]]));
  if(!result.stats.encodedViews)return bytes;
  const buffer=result.gltf.buffers[0],payload=result.files.get(buffer.uri).data;
  delete buffer.uri;
  const json=Buffer.from(JSON.stringify(result.gltf));
  const aligned=n=>Math.ceil(n/4)*4;
  const end=20+aligned(json.length),packed=Buffer.alloc(end+8+aligned(payload.length));
  bytes.copy(packed,0,0,20);
  packed.writeUInt32LE(packed.length,8);
  packed.writeUInt32LE(aligned(json.length),12);
  json.copy(packed,20);
  packed.fill(0x20,20+json.length,end);
  packed.writeUInt32LE(aligned(payload.length),end);
  packed.writeUInt32LE(0x004e4942,end+4);
  payload.copy(packed,end+8);
  return packed.length<bytes.length?packed:bytes;
}

// The first shipment covers the forest archer and bow. Leave the authoring GLBs
// available to tools and the 0.2 build. Vite inventories the packed bytes normally.
export function packedForestArcher(project){
  const src=resolve(project,'src/v03');
  const models=new Map([
    [resolve(src,'chapter-monster-models.js'),'./models/chapter-foes/goblin-archer.glb'],
    [resolve(src,'foe-weapons.js'),'./models/foe-weapons/goblin-archer-bow.glb'],
  ]);
  return {
    name:'pack-forest-archer',enforce:'pre',
    async transform(code,id){
      const path=resolve(id),model=models.get(path);
      if(!model)return null;
      const file=resolve(dirname(path),model);
      this.addWatchFile(file);
      const source=await packChapterGlb(await readFile(file));
      const ref=this.emitFile({type:'asset',name:basename(model),source});
      const urls=/new URL\(\s*(['"])([^'"]+\.glb)\1\s*,\s*import\.meta\.url\s*\)/g;
      const transformed=code.replace(urls,(original,quote,url)=>
        url===model?'new URL(import.meta.ROLLUP_FILE_URL_'+ref+',import.meta.url)':original);
      if(transformed===code)this.error('Missing model URL in '+path);
      return {code:transformed,map:null};
    },
  };
}
