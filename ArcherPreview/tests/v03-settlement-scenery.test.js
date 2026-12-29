import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {NullEngine,Scene} from '@babylonjs/core';
import {mapNavigation} from '../src/world.js';
import {plainsPlacements,villagePlacements} from '../src/fixed-layouts.js';
import {VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS} from '../src/village-plains-outskirts.js';
import {villageToPlains,VILLAGE_PLAINS_BOUNDARY} from '../src/village-plains-boundary.js';
import {NPCS} from '../src/v03/data/chapter1.js';
import {ASSET_CATALOG} from '../src/asset-catalog.js';
import {createBasePlacementManifest,validatePlacementDocument} from '../src/placement-document.js';
import {settlementPlacements,villageGate,plainsGateAssets,forestCampAssets,forestGoblinCamp,forestCaveApproach,plainsFords,plainsRuins,villagePolish} from '../src/v03/settlement-scenery.js';
import {buildMidgroundRingGeometry,createMountainBackdrop} from '../src/mountain-backdrop.js';
import {isBackdropReplacedTree} from '../src/village-visibility.js';
import {FOREST_PLACEMENTS,FOREST_ROUTES,FOREST_CLEARINGS,FOREST_RADIUS} from '../src/monster-forest-layout.js';
import {CHAPTER_CAMPS} from '../src/v03/chapter-wildlife.js';
import {PLAINS_TREASURE_ANCHORS} from '../src/great-plains-layout-base.js';
import {VILLAGE_HOMES} from '../src/village-layout-base.js';
import {sceneryManifestFor} from '../src/village-streamed-environment.js';
import {createTownTreasure} from '../src/v03/town-treasure.js';

const town=Object.freeze([...villagePlacements(),...VILLAGE_PLAINS_OUTSKIRTS_PLACEMENTS]);
const plains=plainsPlacements(), town03=settlementPlacements('village',town);
const plains03=settlementPlacements('great-plains',plains);
const navigation=(placements,plains)=>mapNavigation({village:true,plains,gameplayV03:true,placements});

test('the published plains document applies without invalidating any of its saved authoring coordinates',()=>{
  const entry=JSON.parse(readFileSync(new URL('../src/authored-map-index.json',import.meta.url),'utf8')).maps['great-plains'];
  const doc=JSON.parse(readFileSync(new URL('../public/'+entry.path,import.meta.url),'utf8'));
  const base=createBasePlacementManifest('great-plains',{catalog:ASSET_CATALOG,placements:plains03});
  assert.equal(base.baseRevision,doc.baseRevision);
  const checked=validatePlacementDocument(doc,{catalog:ASSET_CATALOG,baseManifest:base});
  assert.equal(checked.instances.length,doc.instances.length);
});

test('bear respawn, fighting shelf and chest do not have a buried rock collider; the cliff barrier remains',()=>{
  const original=navigation(plains,true), current=navigation(plains03,true);
  const spawn={x:-25,z:-16}, clearing={x:-26,z:-19};
  assert.equal(original.free(spawn,.7,106),false);
  assert.ok(current.free(spawn,1.7,106));
  assert.ok(current.segmentClear(spawn,clearing,1.7));
  assert.ok(current.free({x:-30.2,z:-23.7},.34,106));
  for(const suffix of [0,1,2,5]){
    const id='lookout-rock-'+suffix;
    assert.ok(plains.some(p=>p.id===id));
    assert.ok(!plains03.some(p=>p.id===id));
    assert.ok(!current.obstacles.some(o=>o.id===id));
  }
  assert.deepEqual(current.obstacles.filter(o=>o.id.startsWith('plains-cliff-')),original.obstacles.filter(o=>o.id.startsWith('plains-cliff-')));
  assert.ok(plains03.some(p=>p.id==='lookout-rock-4'));
  assert.equal(settlementPlacements('great-plains',plains),plains03);
});

test('the town shows the lookout hill as the plains have it: without the four cliffs taken away there, with the others and its terrain',()=>{
  const copies=town.filter(p=>p.villagePlainsOutskirts&&p.sourcePlacementId?.startsWith('lookout-rock-'));
  assert.equal(copies.length,7);
  const shown=new Set(town03.map(p=>p.sourcePlacementId).filter(Boolean)),gone=copies.map(p=>p.sourcePlacementId).filter(id=>!shown.has(id)).sort();
  assert.deepEqual(gone,['lookout-rock-0','lookout-rock-1','lookout-rock-2','lookout-rock-5']);
  assert.ok(town03.includes(town.find(p=>p.asset==='village-plains-outskirts-ground')));
});

test('both gate towers, stockades and the connected inn wing are solid while the entrance road and innkeeper remain accessible',()=>{
  const nav=navigation(town03,false);
  const approach=VILLAGE_PLAINS_BOUNDARY.villageSamples.filter(([,z])=>z>=44&&z<=76);
  for(const [x,z] of approach)assert.ok(nav.free({x,z},.7,90),'gate road '+x+','+z);
  for(const p of villageGate.filter(p=>['palisade','spikes'].includes(p.asset)))assert.equal(nav.free(p,.34,90),false,p.id);
  const inn=town03.find(p=>p.id==='v03-moonlight-inn-guest-wing'), host=NPCS.find(p=>p.id==='innkeeper');
  assert.ok(town03.some(p=>p.id==='home-18'&&p.asset==='house-03-workshop'));
  assert.equal(inn.asset,'house-02-tall-home');
  assert.equal(nav.free(inn,.34,80),false);
  assert.ok(Math.hypot(inn.x-host.x,inn.z-host.z)<6);
  assert.ok(nav.segmentClear({x:0,z:10.6},host,.45));
  assert.ok(nav.segmentClear(host,{x:-6,z:11.45},.45));
  assert.equal(settlementPlacements('village',town),town03);
});

test('plains versions of the entrance use the corresponding village poses and reuse only the existing far mesh and texture',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../public/assets/village-works.json',import.meta.url),'utf8'));
  for(const source of villageGate){
    const vista=plains03.find(p=>p.id==='vista-'+source.id);
    const {x,z}=villageToPlains(source);
    assert.equal(vista.x,x);assert.equal(vista.z,z);
    assert.equal(vista.yaw,source.yaw+VILLAGE_PLAINS_BOUNDARY.yaw);
    assert.equal(vista.scale,source.scale);assert.ok(vista.background);
    const original=manifest.assets[source.asset].lods.find(level=>level.level===2);
    const config=plainsGateAssets[source.asset];
    for(const level of [config.mobileNear,...config.lods]){
      assert.equal(level.model,original.model);assert.deepEqual(level.resources,original.resources);
      assert.ok(level.textureSize<=512);
    }
  }
  assert.deepEqual([...new Set(villageGate.map(p=>p.asset))].sort(),['bell-tower','gate-leaf','gatehouse','palisade','spikes']);
  assert.equal(settlementPlacements('witch-cave',plains),plains);
});

test('0.3 outdoor vista ring keeps north gate >=120m clear, encloses forest trees, and exposes uImageProc',t=>{
  const villageRing=buildMidgroundRingGeometry('village');
  let maxNorthZ=-Infinity,minFwdDist=Infinity;
  for(let i=0;i<villageRing.positions.length;i+=6){
    const x=villageRing.positions[i],z=villageRing.positions[i+2];
    if(z>maxNorthZ)maxNorthZ=z;
    const dx=x,dz=z-79.5,d=Math.hypot(dx,dz),deg=Math.atan2(dz,dx)*(180/Math.PI);
    if(deg>=30&&deg<=150)minFwdDist=Math.min(minFwdDist,d);
  }
  assert.ok(maxNorthZ>=214&&maxNorthZ<=216,`village north opening should reach ~215m (got ${maxNorthZ.toFixed(1)})`);
  assert.ok(minFwdDist>=120,`village north-gate forward cone must stay >=120m from z=79.5 (got ${minFwdDist.toFixed(1)}m)`);
  // Village->Great Plains north corridor opens midground forest ring alpha cleanly (no forest wall across plains).
  const northIdx=16*4;// segment 16/64 = +90 deg (+Z)
  const eastIdx=0;// segment 0/64 = 0 deg (+X)
  assert.equal(villageRing.uvs2[northIdx],0,'village north Great Plains vista must fade 2D forest ring to 0');
  assert.equal(villageRing.uvs2[eastIdx],1,'village east flank keeps midground forest ring opaque');
  // Arc-length U keeps native 4:1 aspect ratio without horizontal taffy stretching across all 3 outdoor modes.
  for(const mode of ['village','great-plains','monster-forest']){
    const ring=buildMidgroundRingGeometry(mode);
    const totalU=ring.uvs[ring.uvs.length-2];
    assert.ok(Math.abs(totalU-Math.round(totalU))<1e-6,`${mode} ring must wrap seamlessly to integer tiles (got ${totalU})`);
    for(let i=0;i<64;i++){
      const p0=i*6,p1=(i+1)*6,u0=i*4,u1=(i+1)*4;
      const ds=Math.hypot(ring.positions[p1]-ring.positions[p0],ring.positions[p1+2]-ring.positions[p0+2]);
      const avgH=0.5*((ring.positions[p0+4]-ring.positions[p0+1])+(ring.positions[p1+4]-ring.positions[p1+1]));
      const du=ring.uvs[u1]-ring.uvs[u0];
      const renderedAspect=(ds/du)/avgH;
      assert.ok(renderedAspect>=3.4&&renderedAspect<=4.6,`${mode} seg ${i} aspect ${renderedAspect.toFixed(2)} must stay close to native 4:1`);
    }
  }

  const forestRing=buildMidgroundRingGeometry('monster-forest');
  let minForestR=Infinity;
  for(let i=0;i<forestRing.positions.length;i+=6)minForestR=Math.min(minForestR,Math.hypot(forestRing.positions[i],forestRing.positions[i+2]));
  assert.ok(minForestR>=83.9,`monster-forest midground ring baseR must be >=84 (got ${minForestR.toFixed(1)})`);
  const forest03=settlementPlacements('monster-forest',FOREST_PLACEMENTS);
  const maxForestTreeR=Math.max(...forest03.filter(p=>p.kind==='tree').map(p=>Math.hypot(p.x,p.z)));
  assert.ok(maxForestTreeR<=70,`0.3 outer forest trees must clamp to r<=70 (got ${maxForestTreeR.toFixed(2)})`);

  const engine=new NullEngine(),scene=new Scene(engine);
  t.after(()=>{scene.dispose();engine.dispose();});
  const sky=createMountainBackdrop(scene,{natural:true});
  assert.match(sky.material._shaderPath.fragmentSource,/\buImageProc\b/);
  const mid=sky.metadata.midgroundRing;
  assert.match(mid.material._shaderPath.fragmentSource,/\buImageProc\b/);
  assert.match(mid.material._shaderPath.fragmentSource,/vec3\(0\.12,\s*0\.16,\s*0\.10\)/);

  // Lookout oak at z=137.7 stays 3D from village, and so does every tree the plains draw themselves (2026-12-29); past their rim the ring does.
  const w03v={gameplayV03:true,mapId:'village'},w03p={gameplayV03:true,mapId:'great-plains'};
  assert.equal(isBackdropReplacedTree(w03v,{kind:'tree',x:13.7,z:137.7,villagePlainsOutskirts:true}),false);
  assert.equal(isBackdropReplacedTree(w03v,{kind:'tree',x:2.2,z:159.0,villagePlainsOutskirts:true}),false);
  assert.equal(isBackdropReplacedTree(w03v,{kind:'tree',x:5.2,z:290.0,villagePlainsOutskirts:true}),true);
  assert.equal(isBackdropReplacedTree(w03p,{kind:'tree',id:'forest-east-84',asset:'tree-01-round-oak',x:112,z:-28}),true);
  assert.equal(isBackdropReplacedTree(w03p,{kind:'tree',id:'forest-north-6',asset:'forest-01-sickly-oak',x:114,z:-77}),false);
});

test('0.3 great-plains opens shallow river fords, adds SE stone ruins, and restores exploration chests',()=>{
  const nav03=navigation(plains03,true);
  const nav02=mapNavigation({village:true,plains:true,gameplayV03:false,placements:plains});
  assert.equal(nav02.segmentClear({x:72,z:11.5},{x:83,z:17.5},.35),false,'0.2 keeps full stream collision');
  assert.equal(nav03.segmentClear({x:72,z:11.5},{x:83,z:17.5},.35),true,'0.3 mid-east ford allows wading');
  assert.equal(nav03.segmentClear({x:75,z:-1.5},{x:88,z:-1.5},.35),true,'0.3 central-east ford allows wading');
  assert.ok(plainsFords.every(p=>plains03.includes(p)));
  assert.ok(plainsRuins.every(p=>plains03.includes(p)));
  assert.ok(nav03.free({x:13.2,z:-73.5},.5,106),'SE ruins interior is walkable');
  assert.equal(nav03.free({x:13.8,z:-75.6},.35,106),false,'SE ruin altar has solid collision');

  const {document}=parseHTML('<main></main>');
  let loadedRows=[];
  const world={mapId:'great-plains',plains:true,v03:{playing:true},scene:{isDisposed:false},navigation:nav03};
  const props={stats:{modelFailures:0},release(){},dispose(){},animate(){},load(rows){loadedRows=rows;return Promise.resolve(true);},update(){},isReady:()=>true};
  const treasure=createTownTreasure({root:document.querySelector('main'),world,props,economy:{state:{opened:[],drops:[]}},player:()=>({x:-30,z:-23}),canInteract:()=>true,sound(){}});
  try{
    treasure.tick(.1);
    const ids=new Set(loadedRows.map(r=>r.id));
    for(const anchor of PLAINS_TREASURE_ANCHORS)assert.ok(ids.has(anchor.id),`missing 0.3 plains exploration chest ${anchor.id}`);
  }finally{treasure.dispose();}
});

test('0.3 monster-forest realizes the goblin camp and cave approach continuity and village frames the sealed south gate without blocking routes or saves',()=>{
  const forest03=settlementPlacements('monster-forest',FOREST_PLACEMENTS);
  assert.ok(forestGoblinCamp.every(p=>forest03.includes(p)));
  assert.ok(forestCaveApproach.every(p=>forest03.includes(p)),'forest cave approach sanctuary columns/lanterns/fungi present in 0.3');
  const forestManifest=JSON.parse(readFileSync(new URL('../public/assets/monster-forest.json',import.meta.url),'utf8'));
  const merged=sceneryManifestFor({gameplayV03:true,forest:true,mapId:'monster-forest'},forestManifest);
  for(const id of Object.keys(forestCampAssets))assert.ok(merged.assets[id],'merged forest manifest provides '+id);
  for(const p of forest03)assert.ok(merged.assets[p.asset],'forest placement asset missing: '+p.asset);
  const fNav=mapNavigation({village:true,forest:true,gameplayV03:true,placements:forest03});
  for(const route of FOREST_ROUTES)for(let i=0;i<route.samples.length;i++){
    const [x,z]=route.samples[i];assert.ok(fNav.free({x,z},.7,FOREST_RADIUS),'forest route blocked at '+x+','+z);
    if(i){const [px,pz]=route.samples[i-1];assert.ok(fNav.segmentClear({x:px,z:pz},{x,z},.7));}
  }
  for(const c of FOREST_CLEARINGS)assert.ok(fNav.free(c,.7,FOREST_RADIUS));
  for(const g of CHAPTER_CAMPS['monster-forest'])assert.ok(fNav.free(g,.7,FOREST_RADIUS),'goblin blocked '+g.id);

  assert.ok(villagePolish.every(p=>town03.includes(p)));
  const vNav=navigation(town03,false);
  assert.ok(vNav.segmentClear({x:0,z:-4},{x:0,z:-39},.7),'south road remains clear up to sealed gate');
  assert.ok(vNav.segmentClear({x:4,z:0},{x:35,z:0},.7),'east road stays clear');
  assert.ok(vNav.segmentClear({x:-4,z:0},{x:-35,z:0},.7),'west road stays clear');
  for(const npc of NPCS.filter(n=>n.map==='village'))assert.ok(vNav.free(npc,.55,90),'village NPC blocked: '+npc.id);
  for(const home of VILLAGE_HOMES){
    const front=home.colliderFootprint[1]*home.scale*.5+.7;
    assert.ok(vNav.free({x:home.x+Math.sin(home.yaw)*front,z:home.z+Math.cos(home.yaw)*front},.32,48),'door blocked '+home.id);
  }
  const vEntry=JSON.parse(readFileSync(new URL('../src/authored-map-index.json',import.meta.url),'utf8')).maps.village;
  const vDoc=JSON.parse(readFileSync(new URL('../public/'+vEntry.path,import.meta.url),'utf8'));
  const vBase=createBasePlacementManifest('village',{catalog:ASSET_CATALOG,placements:town03});
  assert.equal(vBase.baseRevision,vDoc.baseRevision,'village.r24.json stays compatible');
});
