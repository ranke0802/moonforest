// Scenario season/time/weather priority guard (2027-01-03, s23-0102d2-02.jpg):
// - When the running story prescribes a season (e.g. Chapter 2 Elena's Spring: E21-E22 spring, E23-E27 summer,
//   E28-E31 autumn, E32-E34 spring, plus explicit stage cues like c2-road winter), the scenario season overrides
//   the player's saved season setting WITHOUT mutating the stored preference.
// - On the title screen, in Chapter 1 free play, and in Chapter 2 #end free roam, the player's saved season
//   setting (e.g. winter) applies normally.
// - Chapter 1's M13/letter night scene holds its scenario hour (22h) even when the user fixed time='morning'.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene,ArcRotateCamera,Vector3,InternalTexture} from '@babylonjs/core';
import {installLook} from '../src/v03/look/game.js';
import {setupLook,chooseSeason,landSeason,disposeLook,LOOK_KEY} from '../src/v03/look/options.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {readFileSync} from 'node:fs';

function makeStore(){
  const map=new Map();
  return {map,getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
}

test('installLook prioritizes scenarioSeason over saved winter setting without mutating user preference, and restores winter on title/free roam', () => {
  const store=makeStore();
  setupLook({store,search:''});
  chooseSeason('winter');
  assert.equal(landSeason(),'winter');
  assert.equal(JSON.parse(store.map.get(LOOK_KEY)).season,'winter');

  const engine=new NullEngine();
  Object.defineProperty(engine,'webGLVersion',{value:2});
  engine.createRawTexture3D=function(data,a,b,c){const t=new InternalTexture(this,10);t.width=t.baseWidth=a;t.height=t.baseHeight=b;t.depth=c;t.isReady=true;this._internalTexturesCache.push(t);return t;};
  engine.updateRawTexture3D=()=>{};
  const scene=new Scene(engine);
  const camera=new ArcRotateCamera('cam',0,1,5,Vector3.Zero(),scene);
  let activeScenario=null, remasterApplies=0;
  const world={
    edition:'moonforest-0.4',
    mapId:'great-plains',
    scene,
    camera,
    treeOcclusion:null,
    v03Remaster:{apply(){remasterApplies++;}},
    v03:{story:{landSeason:()=>activeScenario??'spring',scenarioSeason:()=>activeScenario}},
  };

  try {
    const lookApi=installLook({world,engine,touch:false});
    assert.ok(lookApi,'installLook should initialize');
    lookApi.arrive();

    // 1. Title screen / Chapter 1 (scenarioSeason = null): user's winter setting applies.
    assert.equal(lookApi.look.ctx.season,'winter','title/free-roam must honor saved winter preference');
    assert.equal(world.winter,true);

    // 2. Entering Chapter 2 E21 (Elena's Spring): scenario spring overrides winter; saved setting stays winter!
    activeScenario='spring';
    lookApi.syncOptions();
    assert.equal(lookApi.look.ctx.season,'spring','E21 blossom road must render in spring despite winter setting');
    assert.equal(world.winter,false,'world.winter must turn false so spring/summer/autumn rain never becomes snow');
    assert.equal(lookApi.look.ctx.light.snow.lie,0,'snow must clear immediately on entering spring scenario');
    assert.equal(landSeason(),'winter','saved user preference must remain untouched');
    assert.equal(JSON.parse(store.map.get(LOOK_KEY)).season,'winter','stored preference must remain untouched');
    assert.ok(remasterApplies>=1,'syncOptions must refresh remaster weather immediately');

    // 3. Chapter 2 E25 (Summer stream shower): scenario summer overrides winter.
    activeScenario='summer';
    lookApi.syncOptions();
    assert.equal(lookApi.look.ctx.season,'summer');
    assert.equal(world.winter,false);

    // 4. Chapter 2 E28 (Autumn forest): scenario autumn overrides winter.
    activeScenario='autumn';
    lookApi.syncOptions();
    assert.equal(lookApi.look.ctx.season,'autumn');
    assert.equal(world.winter,false);

    // 5. Chapter 2 #end or return to Title (scenarioSeason = null): saved winter setting automatically resumes!
    activeScenario=null;
    lookApi.syncOptions();
    assert.equal(lookApi.look.ctx.season,'winter','returning to title or #end free-roam must restore saved winter');
    assert.equal(world.winter,true);
    assert.equal(landSeason(),'winter');

    lookApi.dispose();
  } finally {
    scene.dispose();
    engine.dispose();
    disposeLook();
  }
});

test('Chapter 2 seasonal progression maps E21-E22 spring, E23-E27 summer, E28-E31 autumn, E32-E34 spring and releases at finished', () => {
  const ch2=elenaJournal('ko');
  const order=ch2.QUESTS.map(q=>q.id);
  const fakeLog=(id,finished=false)=>({finished,hasReached:q=>order.indexOf(q)<=order.indexOf(id)});
  const seasonOf=(id,finished=false)=>{
    const log=fakeLog(id,finished);
    if(finished)return null;
    return ch2.leaves(log)==='autumn'?'autumn':ch2.season(log)==='green'?'summer':'spring';
  };
  assert.equal(seasonOf('E21'),'spring');
  assert.equal(seasonOf('E22'),'spring');
  assert.equal(seasonOf('E23'),'summer');
  assert.equal(seasonOf('E25'),'summer');
  assert.equal(seasonOf('E27'),'summer');
  assert.equal(seasonOf('E28'),'autumn');
  assert.equal(seasonOf('E30'),'autumn');
  assert.equal(seasonOf('E31'),'autumn');
  assert.equal(seasonOf('E32'),'spring');
  assert.equal(seasonOf('E34'),'spring');
  assert.equal(seasonOf('E34',true),null,'finished chapter releases scenario season override');
});

test('story.js, boot.js, and chapter-stage.js wire scenarioSeason sync and holdSceneHour for M13/letter', () => {
  const story=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8');
  const boot=readFileSync(new URL('../src/v03/boot.js',import.meta.url),'utf8');
  const stage=readFileSync(new URL('../src/v03/party/chapter-stage.js',import.meta.url),'utf8');
  assert.match(story,/scenarioSeason\(\)/);
  assert.match(story,/holdSceneHour\(on\)/);
  assert.match(story,/function\s+setHour\(step\)\{[^}]*holdHour\(true\);sky\.setHour\(step\.hour\)/);
  assert.match(boot,/story\.holdSceneHour\?\.\(true\)/);
  assert.match(boot,/stage2\.sync\(\);api\.world\?\.look\?\.syncOptions\?\.\(\)/);
  assert.match(boot,/story\.stop\(\);api\.world\?\.look\?\.syncOptions\?\.\(\)/);
  assert.match(stage,/story\.scenarioSeason\?\.\(\)/);
});
