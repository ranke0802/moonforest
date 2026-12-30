import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {TURN,footprint,inView,neverDrawn,splitFirstPlan,staysBehind,viewFromAbove} from '../src/first-picture.js';
import {VillageGeometryStreaming} from '../src/village-demand.js';

// What the title's first picture does not show is fetched and built after the menu (2026-12-30): the village behind the lens was a third of all a first visit waited for.
const box=(x,z,width,depth,yaw=0)=>footprint({x,z,yaw},{bounds:[width,1,depth],height:1}),view=(aspect=16/9)=>viewFromAbove({x:0,y:3,z:0},{x:10,y:1,z:0},.65,aspect);

test('in the picture, beside it, behind it: by the footprint of a thing, not by the ball around it',()=>{
 const v=view();assert.ok(v.wide>.53&&v.wide<.65,String(v.wide));
 for(const [name,foot,seen] of [['before the lens',box(20,0,2,2),true],['far beside it',box(5,40,2,2),false],['at the edge',box(20,13,4,4),true],['behind it',box(-6,0,2,2),false],
  // the village as it lies: eighty metres wide, its nearest wall six metres behind the lens; its ball reaches far before the lens
  ['a great thing behind it',box(-50,0,80,80),false],['the same, turned by an eighth: a corner reaches past the lens',box(-50,0,80,80,Math.PI/4),true],['and further back',box(-72,0,80,80,Math.PI/4),false],['a great thing the lens stands in',box(-20,0,80,80),true],['a long wall across the road before it',box(30,0,2,200),true]])assert.equal(inView(foot,v),seen,name);
 // the scale, a length of its own and the front of a model count
 const wall=footprint({x:0,z:0,yaw:0,scale:2,length:30},{bounds:[1,2,4],height:4,frontYawOffset:Math.PI/2});assert.ok(Math.abs(wall.w-(30*.55+.35))<1e-9&&Math.abs(wall.d-(16*.55+.35))<1e-9);assert.ok(Math.abs(wall.ax)<1e-9&&Math.abs(wall.az+1)<1e-9);
});

test('what comes into the picture when the eye goes round her a little is not left behind',()=>{
 const v=view(),behind=box(-60,0,20,20),aside=box(6,14,2,2);assert.ok(staysBehind(behind,v));assert.equal(inView(aside,v),false);assert.equal(staysBehind(aside,v),false);
 // a wide picture sees more to its sides; straight down everything is in it
 let lost=0;for(let a=0;a<6.28;a+=.05){const foot=box(5+30*Math.cos(a),30*Math.sin(a),3,3);if(staysBehind(foot,view(2.4)))assert.ok(staysBehind(foot,view(1.3)));else if(staysBehind(foot,view(1.3)))lost++;}assert.ok(lost>0);
 assert.equal(viewFromAbove({x:0,y:30,z:0},{x:.001,y:1,z:0},.65,2),null);
 // by hand: at every angle up to TURN no corner of it lies between the picture's edges
 for(let a=-TURN;a<=TURN;a+=.05)assert.equal(inView(behind,v,a),false);
});

test('an asset is left behind as a whole or not at all, and the order of the plan stays',()=>{
 const records={village:[{placement:{x:-60,z:0}}],fence:[{placement:{x:20,z:0}},{placement:{x:-60,z:0}}],oak:[{placement:{x:20,z:0}}],rock:[{placement:{x:20,z:0}}],bush:[{placement:{x:20,z:0}}]},config={village:{bounds:[1,1,1],height:20},fence:{bounds:[1,1,1],height:1},oak:{bounds:[1,1,1],height:1,landUnder:true,category:'tree'},rock:{bounds:[1,1,1],height:1,landUnder:true,category:'rock'},bush:{bounds:[1,1,1],height:1,landUnder:true,category:'plant'}};
 const plan=[['village',0],['fence',1],['oak',2],['village',1],['rock',2],['fence',2],['bush',2]].map(([id,level])=>({id,level})),split=splitFirstPlan(plan,{records:id=>records[id],config:id=>config[id],view:view()});
 assert.deepEqual(split.now.map(r=>r.id+r.level),['fence1','rock2','fence2','bush2']);assert.deepEqual(split.later.map(r=>r.id+r.level),['village0','oak2','village1']);
 // without a view only what is never drawn
 assert.deepEqual(splitFirstPlan(plan,{records:id=>records[id],config:id=>config[id],view:null}).later.map(r=>r.id),['oak']);assert.equal(neverDrawn({category:'tree'}),false,'an old land draws its trees');
});

test('the stream leaves them alone until the menu stands, and then takes them first of all',async()=>{
 const loaded=new Set(),asked=[],scene={onAfterRenderObservable:{add:f=>f,remove(){}}},stats={};
 const stream=new VillageGeometryStreaming({scene},[],async r=>{asked.push(r.id);loaded.add(r.id);},r=>loaded.has(r.id),stats);stream.demand={job:null,get:()=>[{id:'village',level:0},{id:'cart',level:1},{id:'oak',level:2}]};stream.active=true;
 const go=async t=>{stream.update(t);await stream.pending;};stream.keepBack(['village','oak']);for(let t=1;t<8;t++)await go(t*250);assert.deepEqual(asked,['cart']);assert.equal(stats.geometryPending,0,'nobody waits for what is left behind');
 stream.letGo();await go(2001);await go(2300);await go(2600);assert.deepEqual(asked,['cart','village','oak']);stream.letGo();stream.keepBack([]);assert.equal(stream.back,null);stream.dispose();
 // the retries of an asset that is left behind wait as well
 const slow=new VillageGeometryStreaming({scene},[],async r=>{asked.push('again '+r.id);},()=>false,{},{retryTimeouts:true,now:()=>5000});slow.demand={job:null,get:()=>[{id:'village',level:0}]};slow.active=true;slow.retryAt.set('village:0',1);slow.keepBack(['village']);slow.update(5000);assert.equal(slow.pending,null);slow.letGo();slow.update(5001);assert.ok(slow.pending);await slow.pending;slow.dispose();
});

const base=new URL('../public/assets/',import.meta.url),read=name=>JSON.parse(readFileSync(new URL(name,base)));
test('the real plains: the village, its gate and the old trees come after the menu; what the page fetches ahead holds nothing of them',async t=>{
 const old={location:globalThis.location,fetch:globalThis.fetch};globalThis.location={href:'https://first.test/game/?character=warrior-plains',pathname:'/game/moonforest-0.4.html',search:''};globalThis.fetch=async url=>new Response(readFileSync(new URL(new URL(url).pathname.split('/').at(-1),base)));t.after(()=>Object.assign(globalThis,old));
 const {createWorld}=await import('../src/world.js'),{prepareVillageStart}=await import('../src/village-streamed-environment.js'),{prepareFixedLayouts}=await import('../src/fixed-layouts.js');await prepareFixedLayouts(['great-plains']);
 const ahead=read('../../src/generated/start-content.json'),bundles=new Map(existsSync(new URL('resource-index.json',base))?read('resource-index.json').bundles?.map(b=>[b.url,b.files])??[]:[]),held=new Set([ahead.all,ahead.desktop,ahead.touch].flat().flatMap(path=>path.startsWith('content/')?[path.slice(8)]:bundles.get(path)??[]));
 for(const touch of [true,false]){
  const engine=new NullEngine({renderWidth:touch?780:1280,renderHeight:touch?360:720}),world=createWorld(engine,{plains:true,village:true,touchDevice:touch,gameplayV03:true});t.after(()=>engine.dispose());world.edition='moonforest-0.4';world.look??={};
  // where the lens stands when the first plan is made (main.js placeFirstCamera; read off a start, 2026-12-30)
  const camera=world.camera,look=()=>{camera.setTarget(new Vector3(-87,world.terrain.heightAt(-87,-32)+1.47,-32));camera.radius=13.08;camera.beta=1.25;camera.alpha=-2.7367;camera.getViewMatrix();camera.getProjectionMatrix();};look();
  const whole=await prepareVillageStart(world);assert.deepEqual([whole.later,whole.laterResources],[[],[]],'a journey and a visit straight into play leave nothing behind');for(const record of whole.records)record.root.dispose();
  world.villagePrepared=null;world.firstPicture=true;look();const first=await prepareVillageStart(world),later=first.later.map(r=>r.id);
  for(const id of ['village-approach','tree-01-round-oak','forest-03-fallen-log'])assert.ok(later.includes(id),id+' waits');for(const id of ['rail-fence','waypost','handcart','rock-01-mossy-boulder','bush'])assert.ok(!later.includes(id)&&first.plan.some(r=>r.id===id),id+' is there with the menu');
  assert.deepEqual([...first.plan,...first.later].map(r=>r.id+r.level).sort(),whole.plan.map(r=>r.id+r.level).sort(),'nothing is lost');assert.deepEqual([...new Set([...first.resources,...first.laterResources])].sort(),[...whole.resources].sort());assert.ok(!first.laterResources.some(path=>first.resources.includes(path)));
  // (the trees the author has placed by hand need their models with the map: authored-placement-runtime.js)
  const byHand=/tree-0[12]|forest-01/,own=new Set(first.later.filter(r=>!byHand.test(r.id)).flatMap(r=>first.assets.get(r.id).levels.find(l=>l.level===r.level).resources).map(path=>path.split('/').at(-1)));assert.deepEqual([...own].filter(name=>held.has(name)),[],'src/generated/start-content.json: node scripts/start-content.mjs');
  const missing=first.resources.map(path=>path.split('/').at(-1)).filter(name=>!held.has(name));t.diagnostic(`${touch?'phone':'computer'}: ${first.plan.length} models before the menu, ${first.later.length} after it; of ${first.resources.length} files ${missing.length} not fetched ahead`);
 }
});
