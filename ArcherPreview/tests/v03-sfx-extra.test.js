// 2026-11-29: the effects the user approved that morning (level-up B, forge strikes/results/fire,
// horse gallop start and ram) ship with 0.3 and are added to the game's audio at run time.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {GameAudio} from '../src/game-audio.js';
import {V03_SOUNDS} from '../src/v03/sfx-extra.js';
import {REWARD_CUES} from '../src/v03/reward-cues.js';
import {FORGE_SOUNDS,forgeSound} from '../src/v03/forge-sound.js';

const fakeContext=()=>({state:'running',currentTime:0,destination:{},decoded:0,sources:[],
 createGain(){return {gain:{value:0,cancelScheduledValues(){},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;}},connect(){},disconnect(){}};},
 createBufferSource(){const s={playbackRate:{value:1},connect(){},disconnect(){},start(){},stop(){this.stopped=true;}};this.sources.push(s);return s;},
 async decodeAudioData(){this.decoded++;return {duration:.2};},async resume(){this.state='running';},async suspend(){this.state='suspended';},async close(){this.state='closed';}});
function audio(){
 const ctx=fakeContext(),fetched=[];
 const a=new GameAudio({contextFactory:()=>ctx,manifestUrl:new URL('https://example.test/audio.json'),fetcher:async url=>{
  if(String(url).endsWith('audio.json'))return {ok:true,json:async()=>({sounds:{slash:'./slash.wav'}})};
  fetched.push(String(url));return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};
 }});
 return {a,ctx,fetched};
}

test('every approved file is in the bundle, small, and named once',()=>{
 const urls=Object.values(V03_SOUNDS).map(e=>e.url);
 assert.equal(new Set(urls).size,urls.length);
 for(const url of urls){const size=statSync(fileURLToPath(url)).size;assert.ok(size>2000&&size<400000,url+' '+size);}
 assert.match(V03_SOUNDS.v03_forge_ambience.url,/\.wav$/,'the fire loops: a wav, not an mp3 (gap at the seam)');
});

test('the game adds 0.3 cues at run time: nothing fetched before the manifest, all once after, settings applied',async()=>{
 const {a,ctx,fetched}=audio();
 assert.equal(a.addSounds({x_one:{url:'https://example.test/one.mp3',volume:.3,priority:3,cooldown:1}}),true);
 assert.equal(fetched.length,0,'waits for the manifest');
 await a.unlock();await a.loading;await a.sfxLoading;
 assert.ok(fetched.includes('https://example.test/one.mp3'));
 assert.equal(a.addSounds({x_one:{url:'https://example.test/one.mp3'}}),false,'added once');
 a.addSounds({x_two:{url:'https://example.test/two.mp3'}});await a.sfxLoading;
 assert.ok(fetched.includes('https://example.test/two.mp3'),'after the manifest: fetched at once');
 assert.equal(a.play('x_one'),true);assert.equal(ctx.sources.at(-1).connect.length>=0,true);
 assert.equal(a.play('x_one'),false,'its own cooldown (1 s)');
 a.dispose();
});

test('a loop plays once per cue, stops on request and with every voice',async()=>{
 const {a,ctx}=audio();a.addSounds({fire:{url:'https://example.test/fire.wav',volume:.2,priority:1}});
 await a.unlock();await a.loading;await a.sfxLoading;
 assert.equal(a.loop('fire'),true);const source=ctx.sources.at(-1);assert.equal(source.loop,true);
 assert.equal(a.loop('fire'),true);assert.equal(ctx.sources.length,1,'a second start does nothing');
 assert.equal(a.stopLoop('fire'),true);assert.equal(source.stopped,true);assert.equal(a.voices.size,0);assert.equal(a.loops.size,0);
 a.loop('fire');a.stopVoices();assert.equal(a.loops.size,0);assert.equal(a.voices.size,0);
 assert.equal(a.loop('missing'),false);
 a.dispose();
});

test('level-up, forge and horse events name the new cues',()=>{
 assert.equal(REWARD_CUES.levelup,'v03_levelup');
 assert.equal(REWARD_CUES['quest:complete'],null,'quest completion waits for the lowered candidate');
 for(const [event,cue] of Object.entries(FORGE_SOUNDS)){assert.ok(cue,event);assert.ok(V03_SOUNDS[cue[0]],event+' → '+cue[0]);}
 const calls=[];forgeSound((cue,o)=>calls.push([cue,o]),'forge:ambience');forgeSound((cue,o)=>calls.push([cue,o]),'forge:ambience:end');
 assert.deepEqual(calls.map(c=>[c[0],!!c[1].loop,!!c[1].stopLoop]),[['v03_forge_ambience',true,false],['v03_forge_ambience',false,true]]);
 const horse=readFileSync(new URL('../src/v03/riding-horse.js',import.meta.url),'utf8');
 assert.match(horse,/play\?\.\('v03_ride_gallop_start'\)/);assert.match(horse,/play\?\.\('v03_ride_ram_impact'/);
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/options\?\.loop\?audio\.loop\(cue,options\):options\?\.stopLoop\?audio\.stopLoop\(cue\)/);
 assert.match(main,/addSounds:entries=>audio\.addSounds\(entries\)/);
});

// Astra 0017 (2026-11-29): a joined URL string is not bundled (12 files missing from the release);
// sounds added during the first load waited for another gesture; the fire could start late.
test('each sound URL is a literal the bundler can see',()=>{
 const src=readFileSync(new URL('../src/v03/sfx-extra.js',import.meta.url),'utf8');
 // audio/horse: the wagon horse's scream reuses the riding horse's approved whinny (2026-12-03).
 const literal=src.match(/new URL\('\.\/audio\/(sfx|horse)\/[a-z-]+\.(mp3|wav)',import\.meta\.url\)/g)??[];
 assert.equal(literal.length,Object.keys(V03_SOUNDS).length);
 assert.doesNotMatch(src,/new URL\([^)]*\+/,'no joined strings inside new URL()');
});

test('sounds added while the first load runs are read when it ends, without another gesture',async()=>{
 const ctx=fakeContext(),fetched=[];let release;
 const a=new GameAudio({contextFactory:()=>ctx,manifestUrl:new URL('https://example.test/audio.json'),fetcher:async url=>{
  if(String(url).endsWith('audio.json'))return {ok:true,json:async()=>({sounds:{slash:'./slash.wav'}})};
  fetched.push(String(url));if(String(url).endsWith('slash.wav'))await new Promise(r=>{release=r;});
  return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};
 }});
 const unlocking=a.unlock();await new Promise(r=>setTimeout(r,5));
 a.addSounds({late:{url:'https://example.test/late.mp3'}});
 assert.ok(!fetched.includes('https://example.test/late.mp3'),'the running queue was fixed');
 release();await unlocking;await a.loading;for(let i=0;i<5&&a.sfxLoading;i++)await a.sfxLoading;
 assert.ok(fetched.includes('https://example.test/late.mp3'),'read as soon as the first run ended');
 assert.ok(a.buffers.has('late'));
 a.dispose();
});

test('a loop asked for before its sound is decoded starts when it arrives, unless stopped first',async()=>{
 const ctx=fakeContext();let release;
 const a=new GameAudio({contextFactory:()=>ctx,manifestUrl:new URL('https://example.test/audio.json'),fetcher:async url=>{
  if(String(url).endsWith('audio.json'))return {ok:true,json:async()=>({sounds:{}})};
  await new Promise(r=>{release=r;});return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};
 }});
 a.addSounds({fire:{url:'https://example.test/fire.wav'}});
 const unlocking=a.unlock();await new Promise(r=>setTimeout(r,5));
 assert.equal(a.loop('fire'),false,'not decoded yet');
 release();await unlocking;await a.loading;await a.sfxLoading;
 assert.equal(a.loops.size,1,'the bench is open: the fire starts on arrival');assert.equal(ctx.sources.at(-1).loop,true);
 a.stopLoop('fire');assert.equal(a.loops.size,0);
 a.dispose();
 const ctx2=fakeContext();let release2;
 const b=new GameAudio({contextFactory:()=>ctx2,manifestUrl:new URL('https://example.test/audio.json'),fetcher:async url=>{
  if(String(url).endsWith('audio.json'))return {ok:true,json:async()=>({sounds:{}})};
  await new Promise(r=>{release2=r;});return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};
 }});
 b.addSounds({fire:{url:'https://example.test/fire.wav'}});
 const u2=b.unlock();await new Promise(r=>setTimeout(r,5));
 b.loop('fire');assert.equal(b.stopLoop('fire'),true,'closed before it arrived');
 release2();await u2;await b.loading;await b.sfxLoading;
 assert.equal(b.loops.size,0,'a closed bench stays quiet');assert.equal(ctx2.sources.length,0);
 b.dispose();
});

// Astra 0018 (2026-11-29): the forge's fire was asked for while the open shop held the output paused;
// the voice failed and nothing started once the output resumed. Trade chimes were silent the same way.
async function decoded(){
 const ctx=fakeContext();let resolveResume=null;
 ctx.resume=function(){return new Promise(r=>{resolveResume=()=>{this.state='running';r();};});};
 const a=new GameAudio({contextFactory:()=>ctx,manifestUrl:new URL('https://example.test/audio.json'),fetcher:async url=>{
  if(String(url).endsWith('audio.json'))return {ok:true,json:async()=>({sounds:{}})};
  return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};
 }});
 a.addSounds({fire:{url:'https://example.test/fire.wav'}});
 ctx.state='suspended';const u=a.unlock();resolveResume?.();await u;await a.loading;await a.sfxLoading;
 assert.ok(a.buffers.has('fire'));
 return {a,ctx,resume:()=>resolveResume?.()};
}

test('a loop asked for while the output is paused starts once the output runs again',async()=>{
 const {a,ctx,resume}=await decoded();
 a.setSuspended(true);ctx.state='suspended';
 assert.equal(a.loop('fire'),false,'paused: remembered, not started');assert.equal(ctx.sources.length,0);
 a.setSuspended(false);assert.equal(a.loops.size,0,'the resume has not settled yet');
 resume();await a.resumePending;await Promise.resolve();
 assert.equal(a.loops.size,1,'started once the output runs');assert.equal(ctx.sources.at(-1).loop,true);
 a.dispose();
});

test('closed before the resume settles, or paused again: it never sounds late',async()=>{
 const {a,ctx,resume}=await decoded();
 a.setSuspended(true);ctx.state='suspended';a.loop('fire');a.setSuspended(false);
 a.stopLoop('fire');resume();await a.resumePending;await Promise.resolve();
 assert.equal(a.loops.size,0,'the bench closed first');assert.equal(ctx.sources.length,0);
 a.setSuspended(true);ctx.state='suspended';a.loop('fire');
 a.setSuspended(true);   // hidden page: the wish goes with the voices
 assert.equal(a.loopWanted.size,0);
 a.dispose();
});

// Until 2026-12-16 main.js asked townServices.shopAudible; since then an open shop is simply not one of the windows that
// stop the sound. The words changed, what the player hears did not: so main.js's own lines are run here, not read.
test('the open shop keeps the sound (trade chimes, the fire)',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 const states=/const summonOpen=\$\('#summon-dialog'\)\.open,[^\n]*?blocked===true;/.exec(main)?.[0],silent=/audio\.setSuspended\((hiddenPause\|\|optionDialogOpen\|\|[^\n]*)\);/.exec(main)?.[1];
 assert.ok(states&&silent,'the lines of syncPlayback() that decide it');
 const NAMES=['$','hudLayout','uiTest','world','motionSpeedControls','townServices','characterMenuOpening','characterMenu','minimapTravel','playsHidden','document','deathScreen','frameLoop','mapTransition','contextRecovery'];
 const decide=new Function(...NAMES,states+'return {paused:!!paused,silent:!!('+silent+')};');
 const shut={isOpen:()=>false};
 const play=({dialogs=[],shop=false,forging=false,menu=false,hidden=false}={})=>decide(id=>({open:dialogs.includes(id)}),shut,shut,{authoredInteractions:shut,gameExited:false,toolLease:null},{isOpen:()=>dialogs.includes('#motion-speed-dialog')},
  {get open(){return shop||forging;}},false,{open:menu},shut,()=>false,{hidden},shut,{failed:false,loadingFailed:false},{failed:false},{blocked:false});
 assert.deepEqual(play(),{paused:false,silent:false});
 assert.deepEqual(play({shop:true}),{paused:true,silent:false},'a purchase is heard while the world waits');
 assert.deepEqual(play({forging:true}),{paused:true,silent:false},'so are the bench and its fire');
 assert.deepEqual(play({menu:true}),{paused:true,silent:false},'and the bag');
 assert.deepEqual(play({dialogs:['#motion-speed-dialog']}),{paused:true,silent:true},'settings are quiet');
 assert.deepEqual(play({shop:true,hidden:true}),{paused:true,silent:true},'a page out of sight is quiet, shop or not');
 // The shop counts as open for all of it: the counter and the bench are one dialog.
 assert.match(readFileSync(new URL('../src/v03/town-services.js',import.meta.url),'utf8'),/get open\(\)\{return !!shop\?\.open;\}/);
});

// 0.4 (approved 2026-12-23): every new cue is played by somebody, and nobody asks for a cue that is not there.
test('the dark set of 0.4: each cue has its place, each place its cue',()=>{
 const read=name=>readFileSync(new URL('../src/v03/'+name,import.meta.url),'utf8'),users=['boot.js','v03-longsword-runtime.js','combat-feel.js','attack-cue-fx.js','party/party.js','party/party-magic.js','party/party-rival.js','party/chapter-stage.js'].map(read).join('\n');
 const known=Object.keys(V03_SOUNDS).filter(key=>key.startsWith('v04_')),used=new Set(users.match(/v04_[a-z_]+/g));
 for(const key of used)assert.ok(V03_SOUNDS[key],key+' is asked for');
 // Elena's own five and the change of hands are wired with her magic (party.js).
 for(const key of known)if(!/light|dark_bolt|heal|party_swap/.test(key))assert.ok(used.has(key),key+' is heard');
 const act=read('data/chapter2/act4.js');for(const cue of ['shatter','bargain','heart'])assert.match(act,new RegExp('\\{sound:"'+cue+'"\\}'));
});
