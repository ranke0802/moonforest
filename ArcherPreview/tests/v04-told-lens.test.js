// Nothing of the map stands before the people of a told picture of chapter 2, near the lens or before a face (user 2026-12-30: "이런식으로 컷씬 중에 물체에 가리는건 최대한 지양해줘. 진짜 꼭 필요한 경우는
// 검토받고 진행해"): rail, post, gate leaf, well, by their real shapes, through the director's own lens. That lens is not always where a set says: a near face that is askew sends it up to 2.2 m back
// (stage-lens.js standBack), and in the bell tower that was through the rail: a beam was all there was to see. tests/helpers/lens-told.js. A picture that needs it all the same is shown to the user first, then named here.
import test from 'node:test';
import assert from 'node:assert/strict';
import {say} from './helpers/lens-audit.js';
import {told} from './helpers/lens-told.js';

const ALLOWED=new Set([]);
for(const aspect of ['16:9','20:9'])test(aspect+': told sets of chapter 2, line by line: nothing of the map before those the picture is of',async()=>{
 const rows=await told({aspect});assert.ok(rows.length>190,'pictures '+rows.length);assert.deepEqual(rows.filter(r=>r.wrong&&!ALLOWED.has(r.name)).map(say),[]);
});
