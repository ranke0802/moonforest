import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {isWorldCharacter} from '../src/map-route.js';

// main.js frame paths reuse objects instead of building them per frame. Each case runs the actual
// main.js source next to the expression it replaced and requires the same values (bit for bit).
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8').replaceAll('\r\n','\n');
const between=(start,end)=>{const a=main.indexOf(start),b=main.indexOf(end,a+start.length);assert.ok(a>=0&&b>a,'main.js anchor: '+start);return main.slice(a,b);};
const random=(seed=7)=>()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;

test('isV2/isVillage keep the isWorldCharacter answer per character value',()=>{
 const api=Function('isWorldCharacter',`let character='archer';${between('const isWarrior = () =>','const isForest=')};return {isV2,isVillage,set(c){character=c;}};`)(isWorldCharacter);
 for(const c of ['archer','warrior-v3','warrior-v2','warrior-plains','warrior','warrior-v5','warrior-v4','warrior-v4','archer','unknown']){
  api.set(c);for(let i=0;i<2;i++){assert.equal(api.isVillage(),isWorldCharacter(c),c);assert.equal(api.isV2(),c==='warrior-v2'||isWorldCharacter(c),c);}
 }
});

test('the run step on scratch vectors moves and turns exactly like clone/new/scale/add',()=>{
 // The step ends where the look after a roll begins (postRollFaceTime, 2026-12: its own matter).
 const block=between('    if (result.moving) {',"    if(result.state==='dodge'){wasDodgeRoll=true;"),scratch=between('const recoilBefore=new Vector3()',';\n')+';let postRollFaceTime=0;';
 // The expression it replaced (2026-12-02), kept here as the reference.
 const reference=`if (result.moving) {const beforeMove=actor.position.clone();const alpha = world.camera.alpha;const forward = new Vector3(-Math.cos(alpha), 0, -Math.sin(alpha));const right = new Vector3(-forward.z, 0, forward.x);
  const direction = forward.scale(movement.y).add(right.scale(movement.x)).normalize();const travelSpeed=world.riding?.active?world.riding.travelSpeed(result.speed):result.speed*(world.v03?.footPace??1);
  actor.position.addInPlace(direction.scale(travelSpeed * (result.movementDt??dt)));constrainPlayerPosition(beforeMove);
  sprintRequested=travelSpeed*(result.movementDt??dt);sprintActual=Math.hypot(actor.position.x-beforeMove.x,actor.position.z-beforeMove.z);
  if ((!attacking || !shotTarget)&&!world.v03?.chainAiming&&result.state!=='chainThrow') faceHeading(Math.atan2(direction.x, direction.z) + (config.forwardYaw || 0), dt);}`;
 const make=(source,declarations='')=>{const actor={position:new Vector3(3,1,-2)},world={camera:{alpha:0},riding:null,v03:null},seen={previous:null,heading:null};
  const step=Function('Vector3','actor','world','config','constrainPlayerPosition','faceHeading',`${declarations};return (result,movement,dt,attacking,shotTarget)=>{let sprintRequested=0,sprintActual=0;${source};return [sprintRequested,sprintActual];};`)(
   Vector3,actor,world,{forwardYaw:.3},previous=>{seen.previous=[previous.x,previous.y,previous.z];if(actor.position.x>4)actor.position.x=4;},heading=>{seen.heading=heading;});
  return {actor,world,seen,step};};
 const now=make(block,scratch),old=make(reference),next=random();
 for(let i=0;i<3000;i++){
  const alpha=next()*12-6,movement={x:next()*2-1,y:i%17===0?0:next()*2-1},result={moving:true,speed:next()*7,movementDt:i%3?undefined:next()/20,state:i%11?'run':'chainThrow'},dt=1/60;
  now.world.camera.alpha=old.world.camera.alpha=alpha;
  const a=now.step(result,{...movement},dt,i%5===0,null),b=old.step(result,{...movement},dt,i%5===0,null);
  assert.deepEqual([a,now.actor.position.asArray(),now.seen],[b,old.actor.position.asArray(),old.seen],'frame '+i);
 }
});

test('the battle change test matches joining the six values, with null, NaN and string values',()=>{
 const snippet=between('boss=new BossBattle(world,encounter=>{','\n    updateSummonControls(encounter);').slice('boss=new BossBattle(world,encounter=>{'.length);
 const actual=Function(`let healthSnapshot;return encounter=>{${snippet}\nreturn true;};`)();
 let joined;const reference=e=>{const s=[e.loading,e.active,e.encounters.length,e.livingCount,e.playerHp,e.lastHit].join('|');if(s===joined)return false;joined=s;return true;};
 const next=random(11),pick=list=>list[Math.floor(next()*list.length)],e={loading:false,active:true,encounters:[1],livingCount:1,playerHp:400,lastHit:null};
 for(let i=0;i<20000;i++){
  if(next()<.35){const key=pick(['loading','active','encounters','livingCount','playerHp','lastHit']);
   e[key]=key==='lastHit'?pick([null,undefined,'','BLOCK','a|b','곰 1 · 강공격']):key==='encounters'?Array(Math.floor(next()*3)).fill(0):key==='loading'||key==='active'?pick([true,false]):pick([0,-0,1,2.5,NaN,400,undefined,null]);}
  assert.equal(actual(e)===true,reference(e),'update '+i);
 }
});

test('the health bars receive the same values from the reused objects, and the player node is not kept',()=>{
 const source=between('function updateHealthBars()','\nfunction syncCaveFog');
 const reference=`function updateHealthBars() {
  bossHealthBars.update(world.scene,world.v03?.story?.sceneActive?[]:boss.encounters,screenProjection,{playerPosition:actor?.position});
  const nearGiant=ready&&isV2()&&world.cave&&boss.playerHp>0&&boss.encounters.some(enemy=>enemy.active&&enemy.phase===2&&enemy.brain.hp>0&&enemy.renderVisible!==false&&enemy.fogVisible!==false&&Vector3.DistanceSquared(actor.position,enemy.actor.position)<=6.5*6.5);
  const markerClear=nearGiant&&cavePlayerMarkerClear(world.terrain,world.camera.globalPosition,actor.position);
  playerHealthBar.update(world.scene,{visible:ready&&isV2(),actor,head:playerHead,hp:boss.playerHp,maxHp:boss.playerMaxHp,stamina:controller?.stamina??100,maxStamina:controller?.maxStamina??100,marker:{enabled:nearGiant&&!world.firstPerson?.active,clearToPlayer:markerClear,groundY:actor?world.terrain.heightAt(actor.position.x,actor.position.z):0}},screenProjection);
 }`;
 const make=body=>{const calls=[],kept=[];const env={Vector3,ready:true,isV2:()=>true,actor:{position:new Vector3(29,6,-23)},playerHead:{id:'head'},controller:{stamina:73,maxStamina:100},screenProjection:{},
   world:{cave:true,scene:{},camera:{globalPosition:new Vector3(29,12,-15)},terrain:{heightAt:(x,z)=>x*.1+z},firstPerson:null,v03:null},
   boss:{playerHp:442,playerMaxHp:500,encounters:[{active:true,phase:2,brain:{hp:1590},actor:{position:new Vector3(29,6,-25)}},{active:true,phase:1,brain:{hp:9},actor:{position:new Vector3(29,6,-24)}}]},
   bossHealthBars:{update(scene,list,projection,{playerPosition}={}){calls.push(['boss',list.length,list===env.boss.encounters,playerPosition]);}},
   playerHealthBar:{update(scene,state,projection){const {visible,actor,head,hp,maxHp,stamina,maxStamina,marker}=state;kept.push(state);calls.push(['player',visible,actor,head,hp,maxHp,stamina,maxStamina,{...marker}]);}},
   cavePlayerMarkerClear:()=>env.clear,clear:true};
  const update=Function('env',`with(env){${body};return updateHealthBars;}`)(env);return {env,calls,kept,update};};
 const now=make(source),old=make(reference),next=random(5);
 for(let i=0;i<4000;i++){
  const s={ready:next()<.9,cave:next()<.7?true:next()<.5?false:undefined,hp:next()<.15?0:442,giantHp:next()<.2?0:1590,fog:next()<.2?false:undefined,z:-25-next()*4,first:next()<.2?{active:next()<.5}:null,scene:next()<.1,clear:next()<.7,actor:next()<.05,stamina:next()<.1?undefined:Math.round(next()*100)};
  // Startup redraws run without an actor only while not ready (as in main.js).
  for(const f of [now,old]){const e=f.env;e.ready=s.ready;e.world.cave=s.cave;e.boss.playerHp=s.hp;e.boss.encounters[0].brain.hp=s.giantHp;e.boss.encounters[0].fogVisible=s.fog;e.boss.encounters[0].actor.position.z=s.z;e.world.firstPerson=s.first;e.world.v03=s.scene?{story:{sceneActive:true}}:null;e.clear=s.clear;e.actor=s.actor&&!s.ready?undefined:e.actor??{position:new Vector3(29,6,-23)};e.controller.stamina=s.stamina;}
  now.update();old.update();
 }
 assert.deepEqual(now.calls,old.calls);
 assert.ok(now.kept.every(state=>state.actor===null&&state.head===null),'the reused state lets go of the player node after the call');
});

test('storyboard events may start under exactly the old toolState() conditions',()=>{
 const actual=Function('ready','loadingAsset','mapTransition','frameLoop','controller','boss','world','document',`${between('  const storyboardCanStart=()=>{','\n  };')}\n  };return storyboardCanStart();`);
 const reference=(ready,loadingAsset,mapTransition,frameLoop,controller,boss,world,document)=>{
  const state={ready:ready&&!loadingAsset&&!mapTransition?.busy,loading:loadingAsset||mapTransition?.busy,dead:controller?.dead||boss.playerHp<=0,hidden:document.hidden,settings:!!document.querySelector('dialog[open]'),failed:frameLoop?.failed===true||mapTransition?.failed===true||frameLoop?.loadingFailed===true};
  const linear=world.developmentStoryboardLive?.inspect?.();
  return state.ready&&!state.hidden&&!state.settings&&!state.failed&&(!state.dead||world.storyboardDeathPlayback)&&!world.toolLease?.active&&!world.storyboardOpening?.blocksGame&&!world.developmentStoryboardEditor?.isVisible?.()&&(!linear||!['preparing','scene'].includes(linear.status));
 };
 const next=random(3),chance=p=>next()<p;
 for(let i=0;i<20000;i++){
  const status=['waiting','preparing','scene','complete'][Math.floor(next()*4)],visible=chance(.5),open=chance(.1);
  const args=[chance(.85),chance(.1),chance(.1)?undefined:{busy:chance(.1),failed:chance(.1)},chance(.1)?undefined:{failed:chance(.1),loadingFailed:chance(.1)},chance(.1)?undefined:{dead:chance(.2)},{playerHp:chance(.2)?0:50},
   {storyboardDeathPlayback:chance(.3)?true:undefined,toolLease:chance(.2)?{active:chance(.5)}:undefined,storyboardOpening:chance(.2)?{blocksGame:chance(.5)}:null,developmentStoryboardEditor:chance(.2)?{isVisible:()=>visible}:null,developmentStoryboardLive:chance(.3)?{inspect:()=>({status})}:null},
   {hidden:chance(.1),querySelector:()=>open?{}:null}];
  assert.equal(!!actual(...args),!!reference(...args),'case '+i);
 }
});

test('camera follow options carry the same values as the per-call literals',()=>{
 const source=between('function syncCameraFocus(','\nfunction render(dt)');
 const make=()=>{const calls=[];const env={actor:{isDisposed:()=>false,position:new Vector3(1,0,1)},Vector3,boss:null,playerHead:null,isVillage:()=>false,villageOverview:false,elenaReview:null,jumpPose:null,input:{panOffset:{x:.5,y:0,z:-.25}},
  cameraPitch:{follow(target,dt,{snap=false,exact=false}={}){calls.push(['pitch',target.asArray(),dt,snap,exact]);}},
  world:{firstPerson:null,v03:null,camera:{radius:8},riding:null,caveCamera:{follow(target,dt,{stable=false,exact=false}={}){calls.push(['cave',target.asArray(),dt,stable,exact]);}}},
  cameraFollow:{settings:{followMotion:false},focus:()=>new Vector3(2,3,4)}};
  return {env,calls,sync:Function('env',`with(env){${source};return syncCameraFocus;}`)(env)};};
 const f=make(),expected=[];
 const cases=[[0,undefined,null,false,null],[.016,{snap:true},null,true,null],[.02,{},{x:1,y:2,z:3,snap:true},false,null],[.02,{snap:false},{x:1,y:2,z:3},true,null],[.01,undefined,null,false,[9,8,7]]];
 for(const [dt,options,scripted,motion,eye] of cases){
  f.env.world.v03=scripted?{cameraFocus:scripted}:null;f.env.cameraFollow.settings.followMotion=motion;f.env.world.firstPerson=eye?{update:()=>new Vector3(...eye),limitPitch(){}}:null;
  f.sync(dt,options);
  if(eye){expected.push(['pitch',eye,dt,true,true]);continue;}
  const target=scripted?[scripted.x+.5,scripted.y,scripted.z-.25]:[2.5,3,3.75];
  expected.push(['pitch',target,dt,(options?.snap??false)||scripted?.snap===true,!!scripted],['cave',target,dt,!motion,!!scripted]);
 }
 assert.deepEqual(f.calls,expected);
});
