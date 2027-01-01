// The fight behind the title (user 2026-12-24): Rika with the longsword alone, and Joachim with Elena once chapter 1 is told.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createSwordPilot,SWORD_PILOT} from '../src/v03/attract-pilot.js';
import {createTitleAttractController} from '../src/v03/boot-attract.js';
import {besideFight} from '../src/v03/title-camera.js';
import {createLeverController} from '../src/longsword-review/lever-controller.js';

const seeded=seed=>()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
// A flat field: the pilot's movement and the lever's own step move her, the wolf stands and bites now and then.
function field(seed=7){
 const pilot=createSwordPilot({random:seeded(seed)}),lever=createLeverController({}),player={x:0,z:-7},target={x:0,z:0},did={cuts:[],dodge:0,move:0},actions={move(){did.move++;},dodge(){did.dodge++;}};
 const threat={line:null,remaining:-1,serial:-1};let last=0,t=0;const gaps=[];
 return {pilot,lever,player,target,did,threat,gaps,step(dt=1/60,extra={}){t+=dt;
  pilot.update(dt,{player,target,foe:{radius:.5},cameraAlpha:-Math.PI/2,actions,lever,threat,...extra});
  const m=pilot.movement,s=lever.step(dt,{}),dx=target.x-player.x,dz=target.z-player.z,d=Math.hypot(dx,dz)||1,speed=m.run?4.4:1.9;
  // alpha -90°: forward is +z, right is +x… as main.js has it.
  const a=-Math.PI/2,wx=-Math.cos(a)*m.y+Math.sin(a)*m.x,wz=-Math.sin(a)*m.y-Math.cos(a)*m.x;player.x+=wx*speed*dt;player.z+=wz*speed*dt;
  const ahead=Math.min(s.stepDeltaFwd,Math.max(0,d-1.4));player.x+=dx/d*ahead;player.z+=dz/d*ahead;
  if(s.strikeId!==last){last=s.strikeId;did.cuts.push([+t.toFixed(2),s.fromGuard+'>'+s.toGuard,+d.toFixed(2)]);}gaps.push(d);}};
}
test('Rika comes in, cuts from guard to guard, circles, and never swings at air',()=>{
 for(const seed of [1,7,42]){
  const f=field(seed);for(let i=0;i<60*40;i++)f.step();const cuts=f.did.cuts;
  assert.ok(cuts.length>=18&&cuts.length<90,seed+': '+cuts.length+' cuts in 40 s');assert.ok(new Set(cuts.map(row=>row[1])).size>=6,seed+': varied '+[...new Set(cuts.map(row=>row[1]))]);
  assert.ok(cuts.every(row=>row[2]<SWORD_PILOT.leap+.1),seed+': in reach');
  const pauses=cuts.slice(1).map((row,i)=>row[0]-cuts[i][0]);assert.ok(Math.max(...pauses)<6&&pauses.some(gap=>gap>.8),seed+': a chain, then a breath');
 }
});
test('a bite is met on the side it comes from, or rolled away from; a charge is always rolled away from',()=>{
 let met=0,rolled=0;for(let seed=1;seed<30;seed++){
  const f=field(seed);for(let i=0;i<60*6;i++)f.step();while(f.lever.state.mode==='lever_move')f.step();
  Object.assign(f.threat,{line:'high_left',remaining:.35,serial:9});const before=f.did.dodge;f.step();if(f.did.dodge>before)rolled++;else for(let i=0;i<14;i++){if(f.lever.state.currentGuard==='ochs_left'){met++;break;}f.step();}
 }
 assert.ok(met>=15,'met '+met);assert.ok(rolled>=1,'rolled '+rolled);
 const f=field(3);for(let i=0;i<60*5;i++)f.step();const before=f.did.dodge;f.step(1/60,{targetRam:true});for(let i=0;i<20;i++)f.step(1/60,{targetRam:true});assert.equal(f.did.dodge,before+1,'once per charge');
});
function title({told=false,comes=true,curtain=()=>{},wait=async()=>{},missing=()=>0}={}){
 const calls=[],actor={position:{x:0,y:0,z:0},enabled:true,setEnabled(on){this.enabled=on;}},state={screen:'title',attract:false,attractFade:1,summoning:false};
 const party={ready:false,ally:null,members:[],set(row){this.members=row?.members??[];this.row=row;calls.push(row?'set':'gone');if(!row)this.ready=false;},async prepare(){calls.push('prepare '+actor.enabled);this.ready=comes;},update(){calls.push('party');}};
 const camera={alpha:0,beta:1,radius:10},lever=createLeverController({}),battle={encounters:[],combat:{hp:3,maxHp:9},resetBattle(){},async summon(_p,count){calls.push('wolves '+count);this.encounters=Array.from({length:count},(_,i)=>({active:true,radius:.5,actor:{position:{x:0,y:0,z:3+i}},brain:{hp:1,maxHp:10,mode:'stand'}}));return true;}};
 const controller={maxStamina:100,stamina:4},api={world:{camera,v03Longsword:{lever,reset(){calls.push('lowered');}},villageRenderRecords:[]},getPlayer:()=>actor,getController:()=>controller,longsword:async()=>calls.push('longsword'),dressAgain:()=>{state.dressed=true;}},plain={update(){calls.push('shield pilot');},reset(){}};
 const attract=createTitleAttractController({api,battle,input:{setSuspended(){}},actions:{move(){},dodge(){},attack(){}},pilot:plain,pilotInput:{},state,titleFoe:{kind:'wolf',count:1,hpFloor:.4},titleFoeFadeSeconds:1,titleCamera:{radius:10,beta:1.2,orbit:.1},titleLookAhead:[0],swordPilot:createSwordPilot({random:seeded(5)}),lines:{update:()=>null,reset(){}},party,pair:()=>told,curtain,wait,missing});
 return {attract,calls,actor,state,party,battle,controller,camera,api};
}
test('without chapter 1 told: Rika, one wolf, the longsword, nothing of the pair is asked for',async()=>{
 const f=title();await f.attract.startAttract();assert.deepEqual(f.calls,['longsword','wolves 1']);f.attract.driveAttract(1/60);assert.ok(!f.calls.includes('party')&&!f.calls.includes('shield pilot'));assert.equal(f.controller.stamina,100);assert.equal(f.actor.enabled,true);
 f.attract.stopAttract();assert.ok(f.calls.includes('lowered'));
});
test('no wagon at the title: the story’s own stays on the map after play, and the wolf stood in it; it is back when the title is left',async()=>{
 const f=title(),mesh=on=>({isVisible:on}),shown=mesh(true),other=mesh(false),late=mesh(true),cart=mesh(true),records=new Map([['v03-opening-wagon',{meshes:[shown,other]}],['v04-rika-wagon',{}],['handcart-1',{meshes:[cart]}]]);
 f.api.world.authoredPlacements={records};const begun=f.attract.startAttract();assert.equal(shown.isVisible,false,'from the first frame');await begun;
 records.set('v04-rika-wagon',{meshes:[late]});f.attract.driveAttract(1/60);assert.equal(late.isVisible,false,'loaded only now');assert.equal(cart.isVisible,true);
 f.attract.stopAttract();assert.deepEqual([shown,other,late].map(m=>m.isVisible),[true,false,true]);
});
test('chapter 1 told: nobody stands there until both have come, then the wolf (a second one hid Elena, 2026-12-24); leaving the title gives the warrior back',async()=>{
 const f=title({told:true});await f.attract.startAttract();assert.deepEqual(f.calls,['longsword','set','prepare false','wolves 1']);assert.deepEqual(f.party.row,{members:['joachim','elena'],active:'joachim',swap:false,title:true});assert.equal(f.actor.enabled,true);
 f.attract.driveAttract(1/60);assert.ok(f.calls.includes('party'));f.attract.stopAttract();assert.equal(f.actor.enabled,true);
 const none=title({told:true,comes:false});await none.attract.startAttract();assert.ok(none.calls.includes('gone')&&none.calls.includes('wolves 1'),'their models did not come: Rika');assert.equal(none.actor.enabled,true);
});
test('she who is not dressed while the two stand there (main.js dressHero) is dressed before she takes their place, and only then',async()=>{
 const f=title({told:true});f.api.dressHero=async()=>{f.calls.push('dress');};await f.attract.startAttract();assert.ok(!f.calls.includes('dress'),'they have come: nobody sees her');
 const none=title({told:true,comes:false}),seen=[];none.api.dressHero=async()=>{none.calls.push('dress');await null;await null;seen.push(none.actor.enabled);};await none.attract.startAttract();assert.deepEqual(none.calls.slice(-3),['gone','dress','wolves 1']);assert.deepEqual(seen,[false],'she is shown when it is done');assert.equal(none.actor.enabled,true);
 const left=title({told:true,comes:false});left.api.dressHero=async()=>{left.state.screen='opening';left.attract.stopAttract();};await left.attract.startAttract();assert.ok(!left.calls.some(call=>call.startsWith('wolves')),'left meanwhile: no fight behind the next screen');
});
test('a title that is hers though she is not dressed yet (the record that had told chapter 1 is gone): nobody is on the road until she is',async()=>{
 const f=title(),seen=[];let done=false;f.api.dressHero=()=>done?undefined:(async()=>{f.calls.push('dress');await null;await null;seen.push(f.actor.enabled);done=true;})();await f.attract.startAttract();assert.deepEqual(f.calls,['longsword','dress','wolves 1']);assert.deepEqual(seen,[false]);assert.equal(f.actor.enabled,true);
});
test('when the curtain opens the lens stands where the first plan of that title was made for (main.js turnToTwo): beside the fight',async()=>{
 for(const yaw of [1.163,-2.4,0]){
  const f=title({told:true,wait:()=>new Promise(()=>{})});f.actor.rotation={y:yaw};f.state.revealed=true;f.camera.alpha=-2.73;f.camera.target={x:0,y:1,z:0};await f.attract.startAttract();f.battle.encounters=[];for(let i=0;i<3;i++)f.attract.driveAttract(1/60);
  const off=f.camera.alpha-besideFight(yaw);assert.ok(Math.abs(Math.atan2(Math.sin(off),Math.cos(off)))<.17,yaw+': '+off);
 }
});
test('the world is behind a curtain until the two stand on the road, and the camera has found them by then',async()=>{
 const seen=[],waits=[],wait=ms=>new Promise(go=>waits.push({ms,go})),flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
 const f=title({told:true,curtain:on=>seen.push(on),wait});let come;f.party.prepare=function(){return new Promise(go=>{come=()=>{this.ready=true;go(true);};});};
 const begun=f.attract.startAttract();assert.deepEqual(seen,[true],'drawn in the frame the title is shown');await flush();assert.deepEqual(seen,[true]);
 f.api.world.scene={getEngine:()=>({getAspectRatio:()=>1.78})};f.camera.fov=.65;f.state.revealed=true;f.party.ally={x:-1,z:-2};come();await begun;await flush();assert.deepEqual(seen,[true],'not before the camera is there');
 f.attract.driveAttract(1/60);f.attract.driveAttract(1/60);const {alpha,radius}=f.camera;waits.find(w=>w.ms<1000).go();await flush();assert.deepEqual(seen,[true,false]);
 f.attract.driveAttract(1/60);assert.ok(Math.abs(f.camera.alpha-alpha)<.02&&Math.abs(f.camera.radius-radius)<.2,'no swing of the camera once it is seen');
 waits.find(w=>w.ms>=15000).go();await flush();assert.deepEqual(seen,[true,false],'its longest is over and nothing more happens');
 const none=[],g=title({told:true,comes:false,curtain:on=>none.push(on)});await g.attract.startAttract();assert.equal(none.at(-1),false,'their models did not come: it opens on Rika');
 const without=[];await title({curtain:on=>without.push(on)}).attract.startAttract();assert.deepEqual(without,[]);
 const left=[],h=title({told:true,curtain:on=>left.push(on),wait});h.party.prepare=()=>new Promise(()=>{});void h.attract.startAttract();h.attract.stopAttract();assert.deepEqual(left,[true,false],'left before they came');
});
test('the curtain opens on the two whole: drawn behind it once, and nothing of them waits for a program; nobody is kept before the black for long',async()=>{
 const stage=async missing=>{const seen=[],waits=[],flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve();},f=title({told:true,curtain:on=>seen.push(on),wait:ms=>new Promise(go=>waits.push({ms,go})),missing});f.state.revealed=true;await f.attract.startAttract();
  return {f,seen,async turn(){for(const w of waits.splice(0).filter(w=>w.ms<1000||void waits.push(w)))w.go();await flush();}};};
 let lacks=0;const h=await stage(()=>lacks);for(let i=0;i<4;i++)await h.turn();assert.deepEqual(h.seen,[true],'no picture of them yet');
 h.f.attract.driveAttract(1/60);lacks=3;h.f.attract.driveAttract(1/60);for(let i=0;i<4;i++)await h.turn();assert.deepEqual(h.seen,[true],'three programs to come');lacks=0;await h.turn();assert.deepEqual(h.seen,[true,false]);
 const never=await stage(()=>1);let polls=0;for(;never.seen.length<2&&polls<200;polls++){never.f.attract.driveAttract(1/60);await never.turn();}assert.ok(polls>=30&&polls<80,polls+' times 40 ms');
});
test('left while the two are still on their way: no fight begins behind the next screen, and she is there',async()=>{
 const f=title({told:true});const load=f.party.prepare;f.party.prepare=async function(){await load.call(this);f.state.screen='resume';f.attract.stopAttract();};await f.attract.startAttract();
 assert.ok(!f.calls.some(call=>call.startsWith('wolves')));assert.equal(f.state.attract,false);assert.equal(f.actor.enabled,true);
});
test('the title’s two become the record’s two: the same bodies, but whoever the record plays',async()=>{
 const {createParty}=await import('../src/v03/party/party.js'),{parseHTML}=await import('linkedom'),{document:doc,window}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),line={add(){return this;},remove(){}};
 const actor={position:{x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});}},rotation:{y:0},metadata:{},isEnabled:()=>true,getChildMeshes:()=>[],computeWorldMatrix(){},absoluteScaling:{x:1}},made=[],kept={id:null};
 const api={world:{scene:{isDisposed:false,onBeforeRenderObservable:line},terrain:{heightAt:()=>0},navigation:{segmentClear:()=>true,constrain(){},findFree:p=>p},v03:{}},battle:{encounters:[],combat:{hp:5},playerHp:5,playerMaxHp:5,playerAlive:true},getPlayer:()=>actor,getController:()=>({state:'idle',stamina:100,maxStamina:100}),playerModel:()=>null,forwardYaw:()=>0};
 const party=createParty({api,doc,root:doc.getElementById('app'),played:{get:()=>kept.id,set:id=>{kept.id=id;}},strokes:async()=>null,sword:()=>null,fencer:async()=>null,magic:()=>({update(){},ring(){},pass(){},charge(){},drop(){},reset(){},dispose(){},inspect:()=>null}),bodies:({id})=>{const b={id,ready:false,place:{x:0,y:0,z:0},yaw:0,load:async()=>{b.ready=true;},show(){},play(){},stroke(){},at(){},follow(){},pose(){},attach(){},joint:()=>null,dispose(){b.gone=true;}};made.push(b);return b;}});
 party.set({members:['joachim','elena'],active:'joachim',swap:false,title:true});await party.prepare();party.update(1/30,{playing:true,blocked:false,ready:true});
 const tab=()=>{const event=Object.assign(new window.Event('keydown',{bubbles:true,cancelable:true}),{code:'Tab'});doc.dispatchEvent(event);return event.defaultPrevented;};
 assert.equal(party.active,'joachim');assert.equal(tab(),false,'Tab belongs to the title’s menu');assert.equal(kept.id,null,'nothing is written into the record');
 party.set({members:['elena','joachim']});assert.equal(party.active,'elena');assert.ok(made.every(body=>!body.gone));
 party.set({members:['joachim','elena'],active:'joachim',swap:false,title:true});party.set({members:['joachim','elena']});assert.equal(party.active,'elena','the last one played');party.dispose();
});

test('the picture: heroes right of the menu with their faces to the eye, the beast beyond them and whole in it, nothing white',async()=>{
 for(const told of [false,true])for(const aspect of [1.78,2.16]){
  const f=title({told});f.camera.fov=.65;f.api.world.scene={getEngine:()=>({getAspectRatio:()=>aspect})};f.party.ally={x:-1.2,z:-2.6};await f.attract.startAttract();assert.equal(f.state.dressed,true,'no shield on her arm');f.state.revealed=true;
  const foe=f.battle.encounters[0];let cleared=0;foe.brain.flash=.4;foe.triggerFlash=v=>{cleared++;foe.brain.flash=v;};for(let i=0;i<60*12;i++)f.attract.driveAttract(1/60);assert.equal(cleared,1);
  const at=f.attract.focus,a=f.camera.alpha,half=f.camera.radius*Math.tan(.325)*aspect,across=p=>((p.x-at.x)*Math.sin(a)-(p.z-at.z)*Math.cos(a))/half,why=(told?'pair ':'Rika ')+aspect;
  const hero=across(f.actor.position),beast=across(foe.actor.position);assert.equal(at.weight,1);assert.ok(hero>-.32&&hero<beast,why+' hero '+hero.toFixed(2));assert.ok(beast+3.6/half<1.02,why+' beast '+beast.toFixed(2));if(told)assert.ok(across(f.party.ally)>-.32,why+' Elena '+across(f.party.ally).toFixed(2));
  // The eye is on the beast's side of them: their faces, not their backs.
  const to=foe.actor.position;assert.ok(Math.cos(a)*(to.x-f.actor.position.x)+Math.sin(a)*(to.z-f.actor.position.z)>0,why);f.attract.stopAttract();assert.equal(at.weight,0);
 }
});

// User 2026-12-26: "메뉴에서 요아힘이늑대에게 넘어뜨려진다음 물어뜯기에서 벗어나지 못함."
test('in the wolf’s jaws he presses himself free, throws it back and gets up',async()=>{
 const f=field(5),pressed=[];let t=0;for(let i=0;i<120;i++)f.step();f.pilot.update(0,{player:null,target:null});
 const actions={attack(){pressed.push(t);},move(){},dodge(){}};for(let i=0;i<60;i++){t+=1/60;f.pilot.update(1/60,{player:f.player,target:f.target,captured:true,actions,lever:f.lever});assert.ok(f.pilot.movement.x===0&&f.pilot.movement.y===0);}
 // Five presses within a second and a half free a player (wolf-v02-grab.js).
 assert.ok(pressed.length>=5&&pressed[4]-pressed[0]<1.5,pressed.length+' presses');
 const g=title({told:true});await g.attract.startAttract();const foe=g.battle.encounters[0],did=[];foe.brain.parry=()=>did.push('thrown back');foe.knockVelocity={set(x,_y,z){did.push(Math.hypot(x,z)>3);}};g.controller.rise=()=>did.push('up');
 g.battle.combat.grabOwner={grab:{reset(){did.push('let go');g.controller.captured=false;}}};g.controller.captured=true;for(let i=0;i<60;i++)g.attract.driveAttract(1/60);assert.deepEqual(did,[]);
 g.controller.captured=false;g.attract.driveAttract(1/60);assert.deepEqual(did,['thrown back',true,'up']);
 // And nobody is held there for ever, whatever happens.
 did.length=0;g.controller.captured=true;for(let i=0;i<60*6;i++)g.attract.driveAttract(1/60);assert.equal(did[0],'let go');g.attract.stopAttract();
});

test('title pair skips hidden ally fencer and strokes, and loads them once chapter 2 play begins',async()=>{
 const {createParty}=await import('../src/v03/party/party.js'),{parseHTML}=await import('linkedom'),{document:doc}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),line={add(){return this;},remove(){}};
 const actor={position:{x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});}},rotation:{y:0},metadata:{},isEnabled:()=>true,getChildMeshes:()=>[],computeWorldMatrix(){},absoluteScaling:{x:1}},made=[];
 let fencerCalls=0,strokeCalls=0,programOpts=null;
 const api={world:{scene:{isDisposed:false,onBeforeRenderObservable:line},terrain:{heightAt:()=>0},navigation:{segmentClear:()=>true,constrain(){},findFree:p=>p},v03:{}},battle:{encounters:[],combat:{hp:5},playerHp:5,playerMaxHp:5,playerAlive:true},getPlayer:()=>actor,getController:()=>({state:'idle',stamina:100,maxStamina:100}),playerModel:()=>null,forwardYaw:()=>0};
 const party=createParty({api,doc,root:doc.getElementById('app'),
  strokes:async()=>{strokeCalls++;return null;},
  sword:()=>null,
  fencer:async()=>{fencerCalls++;return null;},
  programs:async(_meshes,opts)=>{programOpts=opts;return 0;},
  magic:()=>({update(){},ring(){},pass(){},charge(){},drop(){},reset(){},dispose(){},inspect:()=>null}),
  bodies:({id})=>{const b={id,ready:false,place:{x:0,y:0,z:0},yaw:0,load:async()=>{b.ready=true;},show(){},play(){},stroke(){},at(){},follow(){},pose(){},attach(){},joint:()=>null,dispose(){b.gone=true;}};made.push(b);return b;}});
 party.set({members:['joachim','elena'],active:'joachim',swap:false,title:true});
 await party.prepare();
 assert.equal(fencerCalls,0,'title does not load hidden ally fencer');
 assert.equal(strokeCalls,0,'title does not load ally stroke table');
 assert.equal(programOpts?.currentShadowOnly,true,'title sword warmup targets active shadow mode only');
 // Transitioning into playable chapter 2 keeps the bodies and now builds the ally blade once.
 party.set({members:['elena','joachim']});
 await party.prepare();
 assert.equal(fencerCalls,1,'chapter 2 play builds ally fencer once');
 assert.equal(strokeCalls,1,'chapter 2 play loads ally strokes once');
 assert.equal(programOpts?.currentShadowOnly,false,'chapter 2 play warms both shadow modes');
 assert.ok(made.every(body=>!body.gone),'existing bodies stay intact');
 party.dispose();
});

test('fetchCast hands off prefetched GLB bytes once via takeCastBuffer',async()=>{
 const {fetchCast,takeCastBuffer,castSpec,newHeads,newArms}=await import('../src/v03/cast-direct.js');
 const seen=[];
 const bytes=new Uint8Array([1,2,3,4]).buffer;
 fetchCast(['joachim'],{get:async url=>{seen.push(typeof url==='string'?url:url.href);return {ok:true,async arrayBuffer(){return bytes;}};}});
 const spec=castSpec('joachim'),head2=newHeads()?spec?.head2:null,bodyUrl=(newArms()?head2?.sleeves:null)??head2?.url??spec?.url;
 assert.ok(seen.includes(bodyUrl.href),'body GLB requested');
 const handed=takeCastBuffer(bodyUrl);
 assert.ok(handed,'prefetch promise is claimable');
 assert.equal(await handed,bytes,'same ArrayBuffer handed off');
 assert.equal(takeCastBuffer(bodyUrl),null,'one-shot hand-off releases entry');
});

test('prepareSwordPrograms skips unnecessary instanced variants and honors currentShadowOnly',async()=>{
 const {prepareSwordPrograms}=await import('../src/v03/sword-programs.js');
 const seen=[];
 const scene={isDisposed:false,_shadowsEnabled:true,getEngine:()=>({createRenderPassId:()=>7,releaseRenderPassId(){}})};
 const sub={_removeDrawWrapper(){}};
 const mesh={getTotalVertices:()=>12,material:{disableLighting:false},receiveShadows:true,isDisposed:()=>false,subMeshes:[sub],getScene:()=>scene};
 const job={pause:async()=>{},nextFrame:async()=>{},checkpoint(){}};
 await prepareSwordPrograms([mesh],{job,currentShadowOnly:true,ahead:true,read:(_m,_s,{instances})=>{seen.push({shadows:scene._shadowsEnabled,instances});return {ready:true,effect:{id:seen.length}};},keep:()=>true});
 assert.deepEqual(seen,[{shadows:true,instances:false}],'title warms only current shadow non-instanced variant');
 seen.length=0;
 await prepareSwordPrograms([mesh],{job,currentShadowOnly:false,ahead:false,read:(_m,_s,{instances})=>{seen.push({shadows:scene._shadowsEnabled,instances});return {ready:true,effect:{id:seen.length}};},keep:()=>true});
 assert.deepEqual(seen.map(row=>row.instances),[false,false],'no instanced variants');
 assert.deepEqual(seen.map(row=>row.shadows).sort(),[false,true],'both shadow modes when full warmup requested');
});

test('boot starts pair prefetch behind the logo and keeps startEnded deferred during early curtain timeout',async()=>{
 const {readFileSync}=await import('node:fs');
 const boot=readFileSync(new URL('../src/v03/boot.js',import.meta.url),'utf8');
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(boot,/watchBootPairFetch\(\)/,'boot observes loading phase before splash ends');
 assert.match(boot,/state\.pairPrimed=true;fetchPair\(\);party\.set\(\{members:\['joachim','elena'\],active:'joachim',swap:false,title:true\}\);void party\.prepare\(\);/,'boot primes pair behind logo once world is ready');
 assert.match(boot,/if\(!on\)\{uncoverTitle\(\);if\(state\.pair\|\|!state\.summoning\)twoStand\(\);\}/,'early curtain timeout does not unleash startEnded while pair is still summoning');
 assert.match(main,/releaseLoadCover\?\.\(\);if\(preparationCovered\(\)\)programQueueFor\(engine\)\?\.flush\(\);/,'program queue flushes when title cover remains active after load cover lifts');
 assert.match(main,/bare:!!bare&&world\.v03\?\.heroAway!==true/,'chapter 2 start skips bare scabbard double-load');
});

test('behindVeil staging prepares pair, longsword and wolf in parallel with zero black curtain and clean single-file failure fallback',async()=>{
 const seen=[];
 const f=title({told:true,curtain:on=>seen.push(on)});
 await f.attract.startAttract({behindVeil:true});
 assert.deepEqual(seen,[],'never draws a black curtain behind a visible menu');
 assert.equal(f.state.pair,true);
 assert.equal(f.state.attract,true);
 assert.equal(f.state.attractFade,1,'wolf is fully opaque at reveal');
 assert.equal(f.actor.enabled,true);
 assert.ok(f.calls.includes('wolves 1')&&f.calls.includes('longsword'));
 // Single cast failure (e.g. joachim.glb 500): falls back to Rika cleanly with zero hang or curtain.
 const brokenPair=[],g=title({told:true,comes:false,curtain:on=>brokenPair.push(on)});
 let dressed=0;g.api.dressHero=async()=>{dressed++;};
 await g.attract.startAttract({behindVeil:true});
 assert.deepEqual(brokenPair,[]);
 assert.equal(dressed,1,'falls back to Rika when pair fails');
 assert.equal(g.state.pair,false);
 assert.equal(g.state.attract,true);
 assert.equal(g.actor.enabled,true);
 // Single wolf failure (e.g. alpha-wolf 500): reveals hero/pair cleanly without trapping loading.
 const brokenWolf=[],h=title({told:true,curtain:on=>brokenWolf.push(on)});
 h.battle.summon=async()=>{throw new Error('500 alpha-wolf');};
 await h.attract.startAttract({behindVeil:true});
 assert.deepEqual(brokenWolf,[]);
 assert.equal(h.state.pair,true);
 assert.equal(h.state.attract,true);
 assert.equal(h.actor.enabled,true);
});
