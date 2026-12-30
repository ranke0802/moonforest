// While the lens rests the groups of the village are asked less often whether a house hides them (village-occlusion.js, ?fast-askless=0): one that was seen twice in a row after a second and a half instead of three tenths of one,
// and between two turns nothing is gone through. What is hidden is hidden as soon as before and shown again as soon as before, and with the first movement of the lens everything is there, as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import {FreeCamera,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {setFast} from '../src/fast-switch.js';
import {VillageOcclusion} from '../src/village-occlusion.js';

const turn=()=>new Promise(resolve=>setImmediate(resolve));
/** hides(i): does something stand before group i now? Answers come one picture late, as on a graphics chip. */
async function village(t,{count=9,hides}){
 const engine=new NullEngine({renderWidth:800,renderHeight:400}),scene=new Scene(engine);t.after(()=>{engine.dispose();});engine.getCaps().supportOcclusionQuery=true;
 const camera=new FreeCamera('camera',new Vector3(18,14,-42),scene);camera.setTarget(new Vector3(18,1,18));const look=()=>{camera.getViewMatrix(true);scene.setTransformMatrix(camera.getViewMatrix(),camera.getProjectionMatrix());};look();
 const records=Array.from({length:count},(_,i)=>{const x=6+12*(i%3),z=6+12*Math.floor(i/3);return {placement:{id:'p'+i,kind:'prop',x,z},min:new Vector3(x-1,0,z-1),max:new Vector3(x+1,2,z+1),root:new TransformNode('r'+i,scene),cellActive:true,fogVisible:true,occluded:false};});
 const world={scene,camera,mapId:'village',edition:'moonforest-0.4',gameplayV03:true},stats={},occlusion=new VillageOcclusion(world,records,stats),order=new Map(occlusion.groups.map((g,i)=>[g,i]));let active=null,now=null,polls=0;
 const renderer=scene.getBoundingBoxRenderer();engine.createQuery=()=>({});engine.beginOcclusionQuery=(_,q)=>{active=q;return true;};engine.endOcclusionQuery=()=>{active=null;};engine.deleteQuery=()=>{};
 engine.isQueryResultAvailable=q=>{polls++;return q.at<now.frame;};engine.getQueryResult=q=>q.seen?1:0;
 const render=renderer.renderOcclusionBoundingBox.bind(renderer);renderer.renderOcclusionBoundingBox=mesh=>{if(active){const i=order.get(occlusion.groups.find(g=>g.proxy===mesh));active.at=now.frame;active.seen=!hides(i,now.ms);}return render(mesh);};
 for(const g of occlusion.groups)for(let k=0;k<100;k++){renderer.renderOcclusionBoundingBox(g.proxy);await turn();if(renderer._colorShaderForOcclusionQuery?.isReady(g.proxy,undefined,g.proxy.subMeshes[0]))break;}
 const hidden=()=>occlusion.groups.map(g=>g.items[0].occluded);
 return {occlusion,camera,look,stats,hidden,groups:occlusion.groups.length,get polls(){return polls;},picture(frame,ms){now={frame,ms};occlusion.beforeRender();occlusion.afterRender();return hidden();}};
}
const PICTURE=1000/60;

test('at rest half the questions (three of nine hidden) and the same answer at the same time: what a house hides goes, and comes back when it can be seen again',async t=>{
 const clock={now:0};t.mock.method(performance,'now',()=>clock.now);t.after(()=>setFast('askless',true));
 // groups 2 and 5 stand behind a house, 7 is hidden for a while by a wagon that then drives off, 3 only from the sixth second on
 const hides=(i,ms)=>i===2||i===5||i===7&&ms<4000||i===3&&ms>6000,less=await village(t,{hides}),before=await village(t,{hides});assert.equal(less.groups,9);
 const seen={less:[],before:[]},counts={};let frame=0,late=0;
 const run=(ms,each=()=>{})=>{for(const to=clock.now+ms;clock.now<to;clock.now+=PICTURE,frame++){each();setFast('askless',true);const a=less.picture(frame,clock.now);setFast('askless',false);const b=before.picture(frame,clock.now);for(let i=0;i<9;i++)if(a[i]!==b[i])late++;seen.less.push(a);seen.before.push(b);}};
 run(3900);assert.deepEqual(seen.less.at(-1),[false,false,true,false,false,true,false,true,false]);
 const first=(list,i,want)=>list.findIndex(row=>row[i]===want);for(const i of [2,5,7])assert.ok(Math.abs(first(seen.less,i,true)-first(seen.before,i,true))<=6,`group ${i} goes as soon as before`);
 seen.less.length=seen.before.length=0;run(1000);assert.equal(seen.less.at(-1)[7],false,'the wagon has gone: it is there again');assert.ok(first(seen.less,7,false)*PICTURE<460,'within four tenths of a second, as before: '+first(seen.less,7,false));
 seen.less.length=seen.before.length=0;run(5000);assert.equal(seen.less.at(-1)[3],true,'and what comes to stand behind something goes in the end, only later: that costs its drawing and nothing else');
 // how often each asks once everything is known
 for(const [name,one] of [['less',less],['before',before]])counts[name]=[one.stats.occlusionQueries,one.polls];const from=structuredClone(counts);run(6000);for(const [name,one] of [['less',less],['before',before]])counts[name]=[(one.stats.occlusionQueries-from[name][0])/6,(one.polls-from[name][1])/6];
 assert.ok(counts.less[0]<counts.before[0]*.55,`questions a second: ${counts.before[0]} -> ${counts.less[0]}`);t.diagnostic(`boxes drawn a second at rest: ${counts.before[0].toFixed(1)} -> ${counts.less[0].toFixed(1)}; looked for an answer ${counts.before[1].toFixed(0)} -> ${counts.less[1].toFixed(0)} times a second; pictures in which one of nine groups was not the same: ${(late/9/frame*100).toFixed(1)} %`);
 // the first movement: everything is there, in that very picture
 less.camera.position.x+=.3;less.look();setFast('askless',true);assert.deepEqual(less.picture(++frame,clock.now),Array(9).fill(false));
});

test('between two turns nothing is gone through; an answer on its way is looked for in every picture',async t=>{
 const clock={now:0};t.mock.method(performance,'now',()=>clock.now);setFast('askless',true);const v=await village(t,{hides:i=>i===4});let frame=0,looks=0;
 for(;clock.now<4000;clock.now+=PICTURE)v.picture(frame++,clock.now);
 const groups=v.occlusion.groups;let idle=0,pictures=0;v.occlusion.groups=new Proxy(groups,{get(list,key){if(key===Symbol.iterator||key==='some')looks++;return Reflect.get(list,key);}});
 for(;clock.now<8000;clock.now+=PICTURE){const pending=groups.some(g=>g.pending);v.occlusion.view.set(v.camera.getTransformationMatrix().m);looks=0;v.occlusion.afterRender();pictures++;if(!looks){idle++;assert.ok(!pending);}v.picture(frame++,clock.now);}
 assert.ok(idle>pictures*.6,`${idle} of ${pictures} pictures`);
});
