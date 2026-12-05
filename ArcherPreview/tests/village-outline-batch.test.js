// The ink draw path reuses one batch and one list (no allocation per outlined submesh per frame).
import test from 'node:test';
import assert from 'node:assert/strict';
import {outlineBatch,createOutlineBatchScratch,releaseOutlineBatch} from '../src/village-outlines.js';

const inked=x=>({instancedBuffers:{villageInk:{x}}});

test('with a scratch the ink batch names the same instances as without, and is the same object every call',()=>{
 const a=inked(1),b=inked(1),dry=inked(0),unselected=inked(1),parent={};
 const batch={parent,mustReturn:false,renderSelf:{2:true},visibleInstances:{2:[a,dry,unselected,b]},hardwareInstancedRendering:{2:true}};
 const selected=new Set([a,b,dry]),scratch=createOutlineBatchScratch();
 const plain=outlineBatch(batch,2,selected),first=outlineBatch(batch,2,selected,scratch);
 assert.deepEqual([...first.visibleInstances[2]],plain.visibleInstances[2]);
 assert.deepEqual(plain.visibleInstances[2],[a,b]);
 assert.equal(first.renderSelf[2],false);assert.equal(first.parent,parent);assert.equal(first.hardwareInstancedRendering,batch.hardwareInstancedRendering);
 // The source batch is left as it was.
 assert.equal(batch.renderSelf[2],true);assert.deepEqual(batch.visibleInstances[2],[a,dry,unselected,b]);
 const list=first.visibleInstances[2];
 const second=outlineBatch({...batch,visibleInstances:{0:[b]}},0,selected,scratch);
 assert.equal(second,first);assert.equal(second.visibleInstances[0],list);assert.deepEqual([...list],[b]);
});

test('nothing to ink gives null, and a released scratch holds no instance and no field of the source batch',()=>{
 const a=inked(1),parent={},batch={parent,renderSelf:{0:false},visibleInstances:{0:[a]},hardwareInstancedRendering:{0:true}},scratch=createOutlineBatchScratch();
 assert.equal(outlineBatch(batch,0,new Set(),scratch),null);assert.ok(scratch.visible.every(item=>item===undefined));
 assert.equal(outlineBatch({...batch,visibleInstances:{}},0,new Set([a]),scratch),null);
 const out=outlineBatch(batch,0,new Set([a]),scratch);assert.deepEqual([...out.visibleInstances[0]],[a]);
 releaseOutlineBatch(scratch);
 assert.ok(scratch.visible.every(item=>item===undefined),'no instance is held');assert.equal(scratch.visibleInstances[0],undefined);
 for(const key in scratch.batch)assert.equal(scratch.batch[key],undefined,key);
 // and it works again after the release
 assert.deepEqual([...outlineBatch(batch,0,new Set([a]),scratch).visibleInstances[0]],[a]);
});
