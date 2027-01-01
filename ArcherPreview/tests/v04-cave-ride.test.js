// The cave weighed on the device it is opened on (?preview=cave, src/v03/cave-ride.js): it goes through five rooms by itself, counts what it says it counts, tells it in two lines, and leaves nothing behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {NullEngine,Scene,ArcRotateCamera,Vector3} from '@babylonjs/core';
globalThis.MOONFOREST_CAVE='new';
const {createCaveRide,ridesByItself,PLACES,RIDE}=await import('../src/v03/cave-ride.js');
const {CaveNavigation}=await import('../src/witch-cave-navigation.js'),{caveObstacles}=await import('../src/cave-layout.js'),november=await import('../src/witch-cave-layout.js'),{caveClearance}=await import('../src/witch-cave-terrain.js');

test('a phone begins by itself, a PC only when it is asked; the address can say yes or no to both',()=>{
 assert.equal(ridesByItself('?preview=cave&cave=new',true),true);assert.equal(ridesByItself('?preview=cave&cave=new',false),false);assert.equal(ridesByItself('?preview=cave&ride=1',false),true);assert.equal(ridesByItself('?preview=cave&ride=0',true),false);
});
test('five rooms of each cave, and she can stand in every one of them; about a minute',()=>{
 const nav=new CaveNavigation(caveObstacles());// (the navigation of this page knows only the new rock: the old one is asked by itself)
 const old=november.caveObstacles(),apart=(o,p)=>{const dx=p.x-o.x,dz=p.z-o.z;if(o.shape!=='box')return Math.hypot(dx,dz)-o.radius;const c=Math.cos(o.yaw??0),s=Math.sin(o.yaw??0);return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-o.halfWidth),Math.max(0,Math.abs(dx*s+dz*c)-o.halfDepth));};
 for(const cave of ['new','old']){assert.equal(PLACES[cave].length,5);for(const p of PLACES[cave])assert.ok(p&&(cave==='new'?nav.free(p,.289,74):caveClearance(p.x,p.z)>.289&&old.every(o=>apart(o,p)>.289)),`${cave} ${p?.name}: ${caveClearance(p.x,p.z).toFixed(2)}`);}
 const long=RIDE.first+5*(RIDE.settle+RIDE.play+RIDE.weigh);assert.ok(long>=50&&long<=70,long+' s');
});

function page(t,{kept={},deny=false}={}){
 const {document}=parseHTML('<!doctype html><html><head></head><body></body></html>'),engine=new NullEngine(),scene=new Scene(engine),camera=new ArcRotateCamera('c',0,1.2,9.5,Vector3.Zero(),scene);t.after(()=>{scene.dispose();engine.dispose();});
 let clock=5000;const saved=new Map(Object.entries(kept)),copied=[],jumps=[],rests=[],held=[],alive=new Set();
 // a chip that is done some milliseconds after it was asked
 const gl={SYNC_GPU_COMMANDS_COMPLETE:1,SYNC_STATUS:2,SIGNALED:3,chip:5,flush(){},isContextLost:()=>false,fenceSync(){const f={at:clock+gl.chip};alive.add(f);return f;},getSyncParameter:f=>clock>=f.at?3:0,deleteSync:f=>alive.delete(f)};engine._gl=gl;
 const view={location:{href:'https://x.test/moonforest-0.4.html?preview=cave&cave=new',search:'?preview=cave&cave=new',replace(href){view.went=href;}},sessionStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},
  performance:{getEntriesByType:()=>[{transferSize:20*1048576},{transferSize:3.4*1048576}]},navigator:{userAgent:'Mozilla/5.0 (Linux; Android 16; SM-S911N) x',clipboard:{writeText:async text=>{if(deny)throw new Error('no');copied.push(text);}}}};
 const api={world:{scene,camera,chapterResidents:{rest:on=>rests.push(on)}},input:{setSuspended:on=>held.push(on)},vitals:()=>({level:1})},ride=createCaveRide({doc:document,view,api,jump:p=>jumps.push(p.name),cameIn:14200,now:()=>clock});
 const watched=()=>[engine.onBeginFrameObservable,scene.onAfterRenderObservable,engine.onEndFrameObservable].map(o=>o.observers.length);
 // One picture: the page's own work, then the chip's; the next begins `every` ms after this one.
 const picture=async({work=4,every=20}={})=>{const from=clock;engine.onBeginFrameObservable.notifyObservers(engine);ride.update();scene.onAfterRenderObservable.notifyObservers(scene);clock=from+work;engine.onEndFrameObservable.notifyObservers(engine);clock=from+work+gl.chip;await new Promise(r=>setImmediate(r));clock=Math.max(clock,from+every);};
 return {document,engine,camera,view,ride,gl,saved,copied,jumps,rests,held,alive,watched,picture,text:()=>[...document.querySelectorAll('aside p')].map(p=>p.textContent),button:label=>[...document.querySelectorAll('aside button')].find(b=>b.textContent.startsWith(label)),press(label){const b=this.button(label);assert.ok(b,'a button '+label);b.dispatchEvent(new document.defaultView.Event('click'));}};
}
test('it turns twice round in every room, counts pictures a second in the first turn and what a picture costs in the second, and says so in two lines',async t=>{
 const p=page(t),before=p.watched(),alpha=p.camera.alpha;assert.equal(p.ride.start(),true);assert.equal(p.document.documentElement.dataset.v03Cinema,'');assert.match(p.document.querySelector('aside').textContent,/입구 \(1\/5\)/);
 let heavy=0,late=0,still=0,n=0;while(p.ride.on&&n<4000){n++;const s=p.ride.inspect(),odd={};
  if(s.at===2&&s.phase==='weigh'&&s.rooms[2].costs===20&&!heavy++)p.gl.chip=27;else p.gl.chip=5;// one picture of the third room costs 31 ms
  if(s.at===1&&s.phase==='play'&&s.rooms[1].gaps===30&&!late++)odd.every=84;// and once in the second room nothing came for 84 ms
  if(s.at===3&&s.phase==='play'&&s.rooms[3].gaps===30&&!still++)odd.every=20000;await p.picture(odd);}// and in the fourth the phone was turned: the game stood still for twenty seconds
 assert.deepEqual(p.jumps,PLACES.new.map(x=>x.name));assert.ok(Math.abs(p.camera.alpha-alpha-10*2*Math.PI)<1e-6,'ten turns');assert.deepEqual([heavy>0,late>0,still>0],[true,true,true]);
 const [speed,memory]=p.text();assert.match(speed,/^새 동굴: 한 장 평균 9\.\d ms, 가장 무거운 장 31\.0 ms \(1초에 (49|50)장, 가장 긴 멈춤 84 ms\)$/);assert.match(memory,/^새 동굴: 그림 메모리 .+ MB, 들어오는 데 14초 \(새로 받은 것 23 MB\)$/);
 for(const r of p.ride.inspect().rooms)assert.ok(r.gaps>250&&r.costs>200,JSON.stringify(r));
 // nothing of it stays: no observer, no fence, the game has its sticks and its beasts back
 // Babylon 9 Observable.remove() defers array splice to setTimeout(..., 0); verify zero active observers
 // immediately and zero retained observers once the deferred unregister timer completes.
 assert.deepEqual([p.engine.onBeginFrameObservable,p.camera.getScene().onAfterRenderObservable,p.engine.onEndFrameObservable].map(o=>o.observers.filter(x=>!x._willBeUnregistered).length),before);
 await new Promise(r=>setTimeout(r,0));
 assert.deepEqual(p.watched(),before);assert.equal(p.alive.size,0);assert.equal('v03Cinema' in p.document.documentElement.dataset,false);assert.deepEqual(p.rests,[true,false]);assert.deepEqual(p.held,[true,false]);
 p.press('숫자 복사');await new Promise(r=>setImmediate(r));assert.equal(p.copied.length,1);assert.ok(p.copied[0].startsWith(speed+'\n'+memory+'\n'));for(const name of p.jumps)assert.ok(p.copied[0].includes(name));assert.match(p.copied[0],/SM-S911N/);assert.ok(p.button('복사했습니다'));
 p.press('예전 동굴도 재기');const went=new URL(p.view.went);assert.deepEqual(['preview','cave','ride'].map(k=>went.searchParams.get(k)),['cave','old','1']);
 p.press('둘러보기');assert.equal(p.document.querySelectorAll('aside').length,0);
});
test('the second cave: the card holds the lines of both, and where copying is not allowed the words stand there to be marked',async t=>{
 const first=page(t);first.ride.start();let n=0;while(first.ride.on&&n++<4000)await first.picture();
 const p=page(t,{kept:Object.fromEntries(first.saved),deny:true});const old=createCaveRide({doc:p.document,view:p.view,api:{world:{scene:p.camera.getScene(),camera:p.camera}},jump(){},isNew:false,now:()=>0});assert.equal(old.on,false);
 const both=JSON.parse(first.saved.get('moonforest-cave-ride-v1'));assert.deepEqual(Object.keys(both),['new']);both.old={lines:['예전 동굴: a','예전 동굴: b'],more:['c','d']};p.saved.set('moonforest-cave-ride-v1',JSON.stringify(both));
 p.ride.start();n=0;while(p.ride.on&&n++<4000)await p.picture();assert.deepEqual(p.text().slice(0,4).map(x=>x.slice(0,5)),['새 동굴:','새 동굴:','예전 동굴','예전 동굴']);assert.equal(p.button('예전 동굴도 재기'),undefined);
 p.press('숫자 복사');await new Promise(r=>setImmediate(r));const box=p.document.querySelector('textarea');assert.ok(box);assert.equal(p.copied.length,0);assert.ok(p.button('아래 글을'));
});
test('whoever stops it has the game back at once; a page nobody looks at counts nothing; a device without fences still tells the pictures a second',async t=>{
 const p=page(t);p.ride.start();for(let i=0;i<120;i++)await p.picture();p.press('그만');assert.equal(p.ride.on,false);assert.deepEqual(p.rests,[true,false]);assert.equal(p.document.querySelectorAll('aside').length,0);assert.equal(p.saved.size,0);
 const q=page(t);let dark=false;Object.defineProperty(q.document,'hidden',{get:()=>dark});q.gl.fenceSync=undefined;q.ride.start();let n=0;while(q.ride.on&&n++<4000){const s=q.ride.inspect();dark=s.at===0&&s.phase==='play'&&s.rooms[0].gaps>=40&&s.rooms[0].gaps<41&&n<400;await q.picture(dark?{every:900}:{});}
 const [speed]=q.text();assert.match(speed,/한 장 평균 - ms, 가장 무거운 장 - ms \(1초에 (49|50)장, 가장 긴 멈춤 20 ms\)/);q.press('숫자 복사');await new Promise(r=>setImmediate(r));assert.match(q.copied[0],/칩의 시간을 알려 주지 않음/);
});
test('in the preview: on a phone it begins by itself and the bar of buttons makes room for it; on a PC the bar has one button for it, and nothing happens until it is pressed',async t=>{
 const {createCavePreviewController}=await import('../src/v03/cave-preview.js'),{createWitchCaveTerrain}=await import('../src/cave-terrain.js'),terrain=createWitchCaveTerrain();
 for(const touchDevice of [true,false]){
  const p=page(t),scene=p.camera.getScene(),player={position:new Vector3(37,14,45.6),rotation:{y:0},isDisposed:()=>false},stages=[],world={scene,camera:p.camera,mapId:'witch-cave',cave:true,gameplayV03:true,edition:'moonforest-0.4',touchDevice,terrain,ground:{},navigation:new CaveNavigation(caveObstacles()),caveAtmosphere:{shut:{set(){}}},chapterResidents:{rest(){},quiet:()=>false},trackOwned(){}};
  const api={world,resetStage:s=>{stages.push(s);player.position.set(s.x,terrain.heightAt(s.x,s.z),s.z);},getPlayer:()=>player,playSound(){},input:{setSuspended(){}},vitals:()=>({level:0})},view={...p.view,performance:{...p.view.performance,now:()=>14200}};
  const preview=createCavePreviewController({doc:p.document,view,root:null,battle:{encounters:[],activateResident:async()=>{}},api,mode:'cave'});t.after(()=>preview.dispose());
  assert.equal(await preview.start(),true);const bar=p.document.querySelector('.v03-preview-bar'),riding=()=>[...p.document.querySelectorAll('aside')].some(a=>/재는 중/.test(a.textContent)),some=async()=>{for(let i=0;i<30;i++){preview.update(1/60);await new Promise(r=>setImmediate(r));}};
  await some();assert.equal(riding(),touchDevice);assert.equal(bar.hidden,touchDevice);const button=[...bar.querySelectorAll('button')].find(b=>b.textContent==='재기 (1분)');assert.ok(button);
  if(!touchDevice){button.dispatchEvent(new p.document.defaultView.Event('click'));await some();assert.equal(riding(),true);assert.equal(bar.hidden,true);}
  assert.deepEqual([stages.at(-1).x,stages.at(-1).z],[PLACES.new[0].x,PLACES.new[0].z]);p.press('그만');await some();assert.equal(riding(),false);assert.equal(bar.hidden,false);
 }
});
test('nothing of it is loaded before it is asked for, and only the preview asks',()=>{
 const src=new URL('../src/',import.meta.url),read=name=>readFileSync(new URL(name,src),'utf8');assert.match(read('v03/cave-preview.js'),/await import\('\.\/cave-ride\.js'\)/);for(const name of ['main.js','v03/boot.js'])assert.doesNotMatch(read(name),/cave-ride/);
});
