import test from 'node:test';
import assert from 'node:assert/strict';
import {isRuntimeOutline} from '../src/character-outlines.js';
import {attachScenes} from '../src/v03/rika-new/stage.js';
import {joinInks} from '../src/v03/one-ink.js';
import {setFast} from '../src/fast-switch.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';

test('Speed 7: OneInk packs hero-net outline subMesh tiers into 1 welded draw call across LOD0 and 1mm-6mm tiers, and falls back when disabled', async t => {
 const st=newRikaStage();t.after(()=>{setFast('heronetoneink',true);st.release();});
 const p=await newRikaPlayer(st,{newRika:true});
 const world={scene:st.scene,heroNear:()=>false,v03:{playing:true}};
 attachScenes({world,actor:p.actor,container:p.container,played:p.played});
 for(let i=0;i<600&&!p.played.rika.cloak.ready;i++)await new Promise(done=>setTimeout(done,10));
 newRikaStep(st,[p],1/60);
 const net=p.played.small(0);
 await net.settled;
 const hulls=p.played.rika.record.encounter.asset.meshes.filter(m=>isRuntimeOutline(m)&&m.skeleton&&m.getTotalVertices?.()>0);
 assert.equal(hulls.length,3,'Rika has 3 skinned outline shells');
 for(const h of hulls)assert.ok(h.metadata?.heroNetInk?.starts?.length>=4,'heroNetInk metadata populated');
 const joined=joinInks(st.scene,hulls);
 t.after(()=>{joined.dispose();net.dispose();});
 assert.equal(joined.made.length,1,'all 3 Rika outline shells merge into 1 OneInk group');
 const oi=joined.made[0];
 assert.ok(oi.vertsAfter<oi.vertsBefore*0.80,`UV seam welding cuts >=20% vertices: ${oi.vertsBefore} -> ${oi.vertsAfter}`);
 assert.ok(oi.tiers.length>=5,`expected LOD0 + 4 hero-net tiers, got ${oi.tiers.length}`);

 const cam=st.scene.activeCamera;
 const pickAt=(lvl)=>{
  net.hold(lvl);net.look();st.scene.incrementRenderId();
  const out=hulls.map(h=>oi.standFor(h,cam));
  const drawn=out.filter(x=>x&&x!==undefined);
  const suppressed=out.filter(x=>x===null);
  return {drawn,suppressed,tris:drawn[0]?drawn[0].getTotalIndices()/3:0};
 };
 const r0=pickAt(0),r1=pickAt(1),r2=pickAt(2),r4=pickAt(4);
 assert.equal(r0.drawn.length,1);assert.equal(r0.suppressed.length,2);
 assert.equal(r4.drawn.length,1);assert.equal(r4.suppressed.length,2);
 assert.equal(r1.drawn.length,1);assert.equal(r1.suppressed.length,2);
 assert.equal(r2.drawn.length,1);assert.equal(r2.suppressed.length,2);
 // 1mm tier (4, inkError=1.0mm) matches 2mm tier (1, inkError=1.0mm) and cuts >55% vs LOD0 (0); 3mm (2, inkError=1.5mm) is smaller still.
 assert.ok(r4.tris<r0.tris*0.45,`1mm merged ink tris ${r4.tris} vs LOD0 ${r0.tris}`);
 assert.equal(r1.tris,r4.tris,`2mm (${r1.tris}) and 1mm (${r4.tris}) share 1.0mm inkError`);
 assert.ok(r2.tris<r4.tris,`3mm merged ink tris ${r2.tris} < 1mm ${r4.tris}`);
 // Exact triangle count matches sum of individual subMesh indexCounts.
 net.hold(4);net.look();
 const expectedSum=hulls.reduce((s,h)=>s+h.subMeshes[0].indexCount/3,0);
 assert.equal(r4.tris,expectedSum,'merged 1mm tier has bit-identical triangle count');
 // Toggle switch off (?fast-heronetoneink=0): falls back to per-part rendering at level 4.
 setFast('heronetoneink',false);st.scene.incrementRenderId();
 assert.equal(oi.standFor(hulls[0],cam),undefined,'falls back cleanly when ?fast-heronetoneink=0');
 net.hold(null);
 p.dispose();
});
