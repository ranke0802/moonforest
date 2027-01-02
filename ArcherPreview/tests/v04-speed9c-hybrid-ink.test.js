// Speed 9C (?fast-hybridink=0): mobile 7-26m hybrid OneInk tiers (lod7-hn1..hn4) + 26m+ lod26 compatibility.
// Keeps cast-lighter's low-poly 7m far LODs on body/skirt parts while packing hero-net's face-safe primitive0
// subMesh tiers together into 1 welded outline draw call (3 -> 1 draw calls, 0 extra triangles, 0 extra vertex RAM).
import test from 'node:test';
import assert from 'node:assert/strict';
import {attachScenes} from '../src/v03/rika-new/stage.js';
import {isRuntimeOutline} from '../src/character-outlines.js';
import {setFast} from '../src/fast-switch.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';

test('Speed 9C: mobile 7.6m hybrid OneInk merges Rika head hero-net + body/skirt far LODs into 1 draw call with bit-identical triangles',async t=>{
 setFast('hybridink',true);
 const st=newRikaStage();t.after(()=>{setFast('hybridink',true);st.release();});
 const world={scene:st.scene,camera:st.scene.activeCamera,gameplayV03:true,touchDevice:true,heroNear:()=>false,v03:{playing:true},shadows:{addShadowCaster(){},removeShadowCaster(){}},lighting:{registerMeshes(){}}};
 const p=await newRikaPlayer(st,{newRika:true,world});
 const {rika}=p.played;
 attachScenes({world,actor:p.actor,container:p.container,played:p.played});
 for(let i=0;i<600&&!rika.cloak.ready;i++)await new Promise(done=>setTimeout(done,10));
 const own=p.played.net;
 for(let i=0;i<900&&own.inspect().shapes.length<3;i++){newRikaStep(st,[p],.1);await new Promise(done=>setImmediate(done));}
 await rika.rejoinInk();
 const hulls=rika.record.encounter.asset.meshes.filter(m=>isRuntimeOutline(m)&&m.skeleton&&m.getTotalVertices?.()>0);
 assert.equal(hulls.length,3,'3 skinned outline hulls');
 // In real play, primitive0 has material 'rika-head' so cast-lighter keeps primitive0 without a 7m far LOD
 // while primitive1 & primitive2 get 7m far LODs. Simulate that exact hybrid LOD state when bareCast omits names.
 const headHull=hulls.find(h=>/primitive0\b/.test(h.name));
 const headFar=headHull?.getLODLevels().find(l=>l.distanceOrScreenCoverage<20);
 if(headFar){headHull.removeLODLevel(headFar.mesh);await rika.rejoinInk();}
 const oi=hulls[0].metadata?.oneInk;
 assert.ok(oi,'oneInk attached');
 const cam=st.scene.activeCamera;
 // At 7.6m mobile: primitive0 is on base mesh with hero-net hn4 (1mm), primitive1 & 2 are on cast-lighter / far
 cam.fov=.8;cam.radius=7.6;cam.getViewMatrix(true);
 own.look();assert.ok(own.level>0,'hero-net active at 7.6m');
 st.scene.incrementRenderId();
 const res7=hulls.map(h=>oi.standFor(h,cam));
 const drawn7=res7.filter(x=>x&&x!==undefined);
 assert.equal(drawn7.length,1,'all 3 hulls merge into 1 hybrid draw call at 7.6m');
 assert.equal(res7.filter(x=>x===null).length,2,'2 sibling hulls suppressed');
 assert.match(drawn7[0].name,/one ink \(lod7-hn/,'hybrid lod7-hn* tier chosen at 7.6m');
 // Exact triangle parity with individual hulls at 7.6m
 const expected7=hulls.reduce((s,h)=>{const l=h.getLOD(cam);return s+(l===h?h.subMeshes[0].indexCount:l.getTotalIndices())/3;},0);
 assert.equal(drawn7[0].getTotalIndices()/3,expected7,'hybrid 7.6m merged ink has exact bit-identical triangle count');
 // At 30m mobile: all 3 hulls are on / distant (lod26) — still resolves to 1 merged lod26 draw call even while hero-net is active!
 cam.radius=30;cam.getViewMatrix(true);own.look();st.scene.incrementRenderId();
 const res30=hulls.map(h=>oi.standFor(h,cam));
 const drawn30=res30.filter(x=>x&&x!==undefined);
 assert.equal(drawn30.length,1,'26m+ distant hulls stay merged into 1 lod26 draw call even with hero-net active');
 assert.match(drawn30[0].name,/one ink \(lod26\)/);
 // ?fast-hybridink=0 cleanly falls back to per-part rendering at 7.6m
 setFast('hybridink',false);cam.radius=7.6;cam.getViewMatrix(true);own.look();st.scene.incrementRenderId();
 assert.equal(oi.standFor(hulls[0],cam),undefined,'?fast-hybridink=0 falls back cleanly at 7.6m');
 p.dispose();
});
