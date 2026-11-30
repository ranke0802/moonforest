import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {MeshoptDecoder} from 'meshoptimizer';
import {packChapterGlb,readChapterGlb} from '../scripts/pack-chapter-glb.mjs';

for(const path of ['chapter-foes/goblin-archer','foe-weapons/goblin-archer-bow']){
  test(path+' packs without changing any animation, image or geometry view',async()=>{
    const original=await readFile(new URL('../src/v03/models/'+path+'.glb',import.meta.url));
    const packed=await packChapterGlb(original),source=readChapterGlb(original),result=readChapterGlb(packed);
    assert.ok(packed.length<original.length);
    assert.ok(result.doc.extensionsRequired.includes('EXT_meshopt_compression'));
    for(const key of ['nodes','meshes','skins','animations','images','textures','accessors','materials'])
      assert.deepEqual(result.doc[key],source.doc[key],key);
    assert.equal(result.doc.bufferViews.length,source.doc.bufferViews.length);
    await MeshoptDecoder.ready;
    for(const [i,view] of result.doc.bufferViews.entries()){
      const ext=view.extensions?.EXT_meshopt_compression,old=source.doc.bufferViews[i];
      const expected=source.bin.subarray(old.byteOffset??0,(old.byteOffset??0)+old.byteLength);
      let data=result.bin.subarray(view.byteOffset??0,(view.byteOffset??0)+view.byteLength);
      if(ext){
        const start=ext.byteOffset??0;
        data=Buffer.alloc(view.byteLength);
        MeshoptDecoder.decodeGltfBuffer(data,ext.count,ext.byteStride,result.bin.subarray(start,start+ext.byteLength),ext.mode,ext.filter);
      }
      assert.ok(data.equals(expected),'view '+i);
    }
  });
}
