import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {parseDuelOptions,computeDuelRank,formatDuelTime,formatDuelShareText,renderDuelShareCard,createDuelController,filterDuelArenaPlacements,DUEL_ARENA_ASSETS,DUEL_ARENA_RADIUS,DUEL_BEST_STORAGE_KEY,DUEL_STAGE} from '../src/v03/duel-mode.js';
import {setupV03} from '../src/v03/boot.js';
import {sceneryManifestFor} from '../src/village-streamed-environment.js';
import greatPlainsPlacements from '../src/generated/great-plains-placements.js';

test('parseDuelOptions parses ?mode=duel and whitelists boss ids',()=>{
  assert.deepEqual(parseDuelOptions(''),{enabled:false,boss:'wolf'});
  assert.deepEqual(parseDuelOptions('?character=warrior-plains'),{enabled:false,boss:'wolf'});
  assert.deepEqual(parseDuelOptions('?mode=duel'),{enabled:true,boss:'wolf'});
  assert.deepEqual(parseDuelOptions('?mode=duel&boss=bear'),{enabled:true,boss:'bear'});
  assert.deepEqual(parseDuelOptions('?mode=duel&boss=BEAR'),{enabled:true,boss:'bear'});
  assert.deepEqual(parseDuelOptions('?mode=duel&boss=unknown-evil'),{enabled:true,boss:'wolf'});
});

test('computeDuelRank awards S+/S/A/B/C/D tiers and formats time and share text',()=>{
  assert.equal(formatDuelTime(0),'00:00.0');
  assert.equal(formatDuelTime(34.26),'00:34.2');
  assert.equal(formatDuelTime(125.91),'02:05.9');

  const sPlus=computeDuelRank({timeSeconds:42.3,parries:3,ripostes:2,playerHits:0,hpRatio:1,cleared:true});
  assert.equal(sPlus.rank,'S+');assert.equal(sPlus.noHit,true);assert.ok(sPlus.score>10000);

  const sNoHit=computeDuelRank({timeSeconds:82,parries:1,ripostes:0,playerHits:0,hpRatio:1,cleared:true});
  assert.equal(sNoHit.rank,'S');

  const sParry=computeDuelRank({timeSeconds:70,parries:3,ripostes:2,playerHits:1,hpRatio:.8,cleared:true});
  assert.equal(sParry.rank,'S');assert.equal(sParry.noHit,false);

  const rankA=computeDuelRank({timeSeconds:110,parries:1,ripostes:0,playerHits:2,hpRatio:.6,cleared:true});
  assert.equal(rankA.rank,'A');

  const rankB=computeDuelRank({timeSeconds:140,parries:0,ripostes:0,playerHits:5,hpRatio:.4,cleared:true});
  assert.equal(rankB.rank,'B');

  const rankC=computeDuelRank({timeSeconds:210,parries:0,ripostes:0,playerHits:9,hpRatio:.2,cleared:true});
  assert.equal(rankC.rank,'C');

  const defeat=computeDuelRank({timeSeconds:25,parries:1,ripostes:0,playerHits:4,hpRatio:0,cleared:false});
  assert.equal(defeat.rank,'D');assert.equal(defeat.noHit,false);

  const text=formatDuelShareText({boss:'wolf',...sPlus,timeSeconds:42.3,parries:3,ripostes:2,playerHits:0},'https://example.test/?mode=duel');
  assert.match(text,/우두머리 · 늑대/);assert.match(text,/\[S\+랭크\]/);assert.match(text,/무피격 NO HIT/);assert.match(text,/https:\/\/example\.test\/\?mode=duel/);
});

test('renderDuelShareCard draws a 1200x630 canvas card without throwing',()=>{
  const calls=[];
  const fakeCtx=new Proxy({},{
    get:(t,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):(...args)=>{calls.push(k);},
    set:(t,k,v)=>{t[k]=v;return true;}
  });
  const canvas={width:0,height:0,getContext:()=>fakeCtx};
  const ok=renderDuelShareCard(canvas,{boss:'wolf',rank:'S+',title:'달빛의 화신 · PERFECT',score:14200,timeSeconds:38.5,parries:4,ripostes:3,playerHits:0,noHit:true,isBest:true,color:'#ffe48f'});
  assert.equal(ok,true);
  assert.equal(canvas.width,1200);assert.equal(canvas.height,630);
  assert.ok(calls.includes('fillText'));assert.ok(calls.includes('arc'));
});

test('createDuelController runs duel lifecycle, updates HUD only on changes, persists best, retries in place and cleans up on dispose',async()=>{
  const {document:doc,window:view}=parseHTML('<!doctype html><html><head></head><body><div id="app"></div></body></html>');
  const kv=new Map();
  const storage={getItem:k=>kv.has(k)?kv.get(k):null,setItem:(k,v)=>kv.set(k,String(v))};
  const feelStats={justGuards:2,parryRipostes:1,playerHits:1};
  const combatFeel={inspect:()=>({...feelStats}),reset(){}};
  let summons=0,resets=0;
  const battle={playerHp:100,playerMaxHp:100,async summon(_p,count,kind){summons++;assert.equal(count,1);assert.equal(kind,'wolf');return true;}};
  const api={resetStage(stage){resets++;assert.deepEqual(stage,DUEL_STAGE);},getPlayer:()=>({position:{x:0,y:0,z:0}})};

  const duel=createDuelController({doc,view,root:doc.getElementById('app'),battle,combatFeel,api,boss:'wolf',storage});
  assert.equal(await duel.start(),true);
  assert.equal(duel.phase,'fighting');assert.equal(summons,1);assert.equal(resets,1);

  duel.update(0.016);duel.update(0.016);duel.update(0.08); // 0.112s -> 00:00.1
  assert.equal(doc.querySelector('.v03-duel-time').textContent,'00:00.1');

  feelStats.justGuards+=3;feelStats.parryRipostes+=2;
  duel.noteCombat();
  assert.equal(doc.querySelector('.v03-duel-pill').textContent,'🔥 패링 3');

  // Boss defeated -> S+ rank & personal best written
  duel.update(32.0);
  assert.equal(duel.noteDefeat({kind:'wolf'}),true);
  assert.equal(duel.phase,'victory');
  assert.equal(duel.summary.rank,'S+');
  assert.equal(duel.summary.isBest,true);
  assert.equal(doc.querySelector('.v03-duel-result').hidden,false);
  assert.ok(kv.has(DUEL_BEST_STORAGE_KEY));

  // Instant in-place retry without page reload
  assert.equal(await duel.start(),true);
  assert.equal(duel.phase,'fighting');assert.equal(summons,2);
  assert.equal(doc.querySelector('.v03-duel-result').hidden,true);

  // Player defeat intercepts death screen
  feelStats.playerHits+=4;
  duel.noteCombat();
  assert.equal(duel.interceptDeath(),true);
  assert.equal(duel.phase,'defeat');
  assert.equal(duel.summary.rank,'D');

  duel.dispose();
  assert.equal(doc.querySelector('.v03-duel-hud'),null);
  assert.equal(doc.querySelector('.v03-duel-result'),null);
});

test('setupV03 with ?mode=duel skips title/opening, keeps saves untouched, summons boss and cleans up on dispose',async()=>{
  const {document:doc,window:view}=parseHTML('<!doctype html><html><head></head><body><div id="app"></div></body></html>');
  Object.defineProperty(view,'location',{value:new URL('https://example.test/moonforest-0.3.html?mode=duel'),configurable:true});
  const touches=[];
  const save={slot:1,intent:null,meta:()=>({used:false,playSeconds:0}),index:()=>[{used:false},{used:false},{used:false}],touch:m=>touches.push(m),commit:m=>touches.push(m),request:()=>true};
  const summoned=[];
  const battle={active:false,combatCount:0,encounters:[],playerHp:100,playerMaxHp:100,combat:{},shareModelKinds(){},async summon(_p,count,kind){summoned.push({count,kind});return true;},resetBattle(){},hide(){}};
  let stageResets=0;
  const v03=setupV03({
    root:doc.getElementById('app'),save,battle,
    input:{setSuspended(){}},actions:{},
    world:{mapId:'great-plains',gameplayV03:true,scene:{isDisposed:false}},
    getState:()=>({ready:true,failed:false,mapId:'great-plains',character:'warrior-plains',pending:0}),
    getPlayer:()=>({position:{x:0,y:0,z:0},rotation:{y:0}}),
    getController:()=>({state:'idle'}),
    resetStage(){stageResets++;},
    wait:()=>Promise.resolve(),
    a11yStorage:{getItem:()=>null,setItem(){}},
    languageStorage:{getItem:()=>'ko',setItem(){}},
  });
  assert.equal(v03.screen,'duel');
  assert.equal(v03.blocksProgress,true);
  assert.equal(v03.allows('heavy'),true);
  // Wait for language ready microtasks, then step one frame
  await new Promise(r=>setTimeout(r,20));
  v03.update(0.016);
  await new Promise(r=>setTimeout(r,20));
  assert.equal(v03.screen,'play');
  assert.equal(stageResets,1);
  assert.deepEqual(summoned,[{count:1,kind:'wolf'}]);
  assert.ok(battle.combat.justGuard?.window>0,'duel mode activates justGuard window');
  assert.equal(typeof battle.combat.onJustGuard,'function','duel mode binds onJustGuard');
  assert.equal(touches.length,0,'duel mode must never touch chapter save slots');
  assert.equal(v03.blocksProgress,true,'blocksProgress stays true during duel');
  battle.combat.onJustGuard({kind:'wolf',actor:{position:{x:1,y:0,z:1}}});
  v03.update(0.6);
  assert.equal(v03.timeScale,1,'justGuard slow motion unwinds during duel');
  v03.update(1.5);
  v03.defeat({kind:'wolf'});
  assert.equal(v03.inspect().duel.phase,'victory');
  v03.dispose();
  assert.equal(doc.querySelector('.v03-duel-hud'),null);
});

test('duel arena filter cuts great-plains placements down to 5 local assets (<5 MiB) and skips gate vista assets',()=>{
  const gp=JSON.parse(readFileSync(new URL('../public/assets/great-plains.json',import.meta.url),'utf8'));
  const sizes=JSON.parse(readFileSync(new URL('../public/assets/resource-sizes.json',import.meta.url),'utf8')).files;
  const kept=filterDuelArenaPlacements(greatPlainsPlacements,{x:DUEL_STAGE.x,z:DUEL_STAGE.z,radius:DUEL_ARENA_RADIUS});
  assert.ok(kept.length>20&&kept.length<greatPlainsPlacements.length/5,`expected compact arena, got ${kept.length} / ${greatPlainsPlacements.length}`);
  const assetIds=new Set(kept.map(p=>p.asset));
  for(const id of assetIds)assert.ok(DUEL_ARENA_ASSETS.includes(id),`unexpected duel asset ${id}`);
  assert.equal(assetIds.has('village-approach'),false);
  const resSet=new Set();
  for(const id of assetIds)for(const lod of gp.assets[id]?.lods??[])for(const r of lod.resources??[])resSet.add(r.split('/').pop());
  const arenaBytes=[...resSet].reduce((s,n)=>s+(sizes[n]??0),0);
  assert.ok(arenaBytes<5*1048576,`expected duel scenery <5 MiB, got ${(arenaBytes/1048576).toFixed(2)} MiB`);
  // sceneryManifestFor skips plainsGateAssets only in duelArena mode; normal great-plains keeps them.
  const base={assets:{'rock-01-mossy-boulder':{}}};
  const normalPlains=sceneryManifestFor({gameplayV03:true,plains:true,mapId:'great-plains'},base);
  const duelPlains=sceneryManifestFor({gameplayV03:true,plains:true,mapId:'great-plains',duelArena:{x:DUEL_STAGE.x,z:DUEL_STAGE.z,radius:DUEL_ARENA_RADIUS}},base);
  assert.ok(Object.keys(normalPlains.assets).length>Object.keys(base.assets).length);
  assert.strictEqual(duelPlains,base);
});
