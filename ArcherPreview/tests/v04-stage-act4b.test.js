// Chapter 2, act 4, second half, told by the models since 2026-12-30 (c2-sleepless, c2-road, c2-fall, c2-hand): on the real bodies, put up by the real director.
//  her hand lies in his on the floor of the cave, and both of hers round his in the last scene: they touch, and no hand is in a hand;
//  two fingers of his glove stir by themselves, nothing else of it moves, and it is given back as it was;
//  the winter goes before one's eyes: once, forward, and the land is told so.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {Vector3} from '@babylonjs/core';
import {createDirectCastWorld} from '../src/v03/cast-direct.js';
import {createPartyBody} from '../src/v03/party/party-body.js';
import {createStageDirector} from '../src/v03/party/stage-director.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {STIRS,WAKES,firstBreath,stirring} from '../src/v03/party/plays/act4b-hand.js';
import {THAW,middle} from '../src/v03/party/plays/act4b-road.js';
import {laidShape,sheetOver} from '../src/v03/party/plays/act4b-laid-shape.js';
import makeWolf from '../src/v03/party/plays/act4b-wolves.js';
import {bareCast} from './helpers/cast-rig.js';
import {bareStage} from './helpers/party-stage.js';
import {passTime,useFrameClock} from './helpers/chapter2-fixture.js';

const SKIP=/outline|ink|silhouette|lids|face-sheet/i,cues=id=>elenaJournal('ko').DIALOGUES[id].map(line=>line.cue).filter(Boolean);
async function put(t,{map='witch-cave',look=null,hours=[]}={}){
 const warn=console.warn;console.warn=(...a)=>{if(!/fetch failed|not implemented|dark behind/.test(a.map(String).join(' ')))warn(...a);};
 const {scene}=bareStage(t),{document}=parseHTML('<html><head></head><body><main id="app"></main></body></html>'),camera=scene.activeCamera,world={scene,camera,mapId:map,terrain:{heightAt:()=>0},shadows:null,lighting:null,look,v03Remaster:{setHour:h=>hours.push(h)}},bodies=new Map();let act=null;
 for(const [name,id,height] of [['elena','fallen-elena',1.6],['joachim','joachim',1.8]]){const body=createPartyBody({world,id,height,makeWorld:(w,s)=>createDirectCastWorld(w,s,bareCast)});await body.load();bodies.set(name,body);}
 const others=new Map(),member=id=>{if(!others.has(id)){const visual={height:1.75,position:null,settled:Promise.resolve(),place(x,y,z,yaw){visual.position={x,y,z,yaw};},roam(){},talk(){},gesture(){}};others.set(id,{npc:{id},visual});}return others.get(id);},restore=useFrameClock();
 const director=createStageDirector({doc:document,member,sky:cue=>{if(cue.hour!=null)hours.push(cue.hour);},api:{world,input:{setSuspended(){}},getPlayer:()=>({position:new Vector3(),rotation:{y:0}}),forwardYaw:()=>0},party:{on:true,active:'elena',body:name=>bodies.get(name)??null,stage:value=>{act=value;}}});
 t.after(()=>{restore();director.dispose();for(const body of bodies.values())body.dispose();console.warn=warn;});
 const frame=async(dt=1/30)=>{passTime(dt*1000);director.update(dt);const f=director.cameraFocus;if(f){camera.target.set(f.x,f.y,f.z);camera.getViewMatrix(true);}act?.draw(dt,bodies);for(const body of bodies.values())body.live(dt);await new Promise(resolve=>setImmediate(resolve));};
 return {director,bodies,scene,frame,async frames(n){for(let i=0;i<n;i++)await frame();},async open(cue){let up=false;void director.open(cue).then(()=>{up=true;});for(let i=0;i<900&&!up;i++)await frame();assert.ok(up);}};
}
// One hand's skin in the world: its corners and its faces.
const hand=(body,side)=>flesh(body,new RegExp(side+'Hand|hand_.*'+side[0]+'$'));
function flesh(body,re){
 const pts=[],tris=[];
 for(const mesh of body.record.encounter.asset.meshes){
  if(!mesh.getTotalVertices?.()||!mesh.isEnabled()||SKIP.test(mesh.name)||!mesh.skeleton)continue;const P=mesh.getVerticesData('position'),I=mesh.getIndices(),J=mesh.getVerticesData('matricesIndices'),W=mesh.getVerticesData('matricesWeights'),at=new Map();
  for(let i=0;i<P.length/3;i++){let k=0;for(let q=1;q<4;q++)if(W[i*4+q]>W[i*4+k])k=q;if(re.test(mesh.skeleton.bones[J[i*4+k]].name))at.set(i,null);}if(!at.size)continue;
  mesh.skeleton.prepare(true);const B=mesh.skeleton.getTransformMatrices(mesh),m=mesh.computeWorldMatrix(true).m;
  for(const i of at.keys()){let x=0,y=0,z=0;for(let q=0;q<4;q++){const w=W[i*4+q];if(!w)continue;const o=J[i*4+q]*16,a=P[i*3],b=P[i*3+1],c=P[i*3+2];x+=w*(a*B[o]+b*B[o+4]+c*B[o+8]+B[o+12]);y+=w*(a*B[o+1]+b*B[o+5]+c*B[o+9]+B[o+13]);z+=w*(a*B[o+2]+b*B[o+6]+c*B[o+10]+B[o+14]);}const p=[x*m[0]+y*m[4]+z*m[8]+m[12],x*m[1]+y*m[5]+z*m[9]+m[13],x*m[2]+y*m[6]+z*m[10]+m[14]];at.set(i,p);pts.push(p);}
  for(let k=0;k<I.length;k+=3)if(at.has(I[k])&&at.has(I[k+1])&&at.has(I[k+2]))tris.push([at.get(I[k]),at.get(I[k+1]),at.get(I[k+2])]);
 }
 return {pts,tris};
}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// How far a point is from a skin, below 0 in it: Ericson's nearest point of a triangle, and which side it is on by how much of all directions the skin takes up seen from there (the winding number: more than half of them
// is inside). By the way of the nearest face alone a point beside the edge between two fingers was 24 mm "in" the hand, and so was one beside the open end at the wrist.
function skin({tris}){
 const T=tris.map(t=>{const m=[0,1,2].map(i=>(t[0][i]+t[1][i]+t[2][i])/3);return {t,m,r:Math.max(...t.map(p=>Math.hypot(...sub(p,m))))};});
 const inside=p=>{let sum=0;for(const {t} of T){const a=sub(t[0],p),b=sub(t[1],p),c=sub(t[2],p),la=Math.hypot(...a),lb=Math.hypot(...b),lc=Math.hypot(...c);sum+=2*Math.atan2(dot(a,cross(b,c)),la*lb*lc+dot(a,b)*lc+dot(b,c)*la+dot(c,a)*lb);}return Math.abs(sum)>2*Math.PI;};
 return (p,most=.03)=>{let best=most*most,hit=false;for(const o of T){const far=Math.hypot(...sub(p,o.m))-o.r;if(far>0&&far*far>best)continue;const [a,b,c]=o.t,ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);let v=0,w=0;
  if(!(d1<=0&&d2<=0)){const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)v=1;else{const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)v=d1/(d1-d3);else{const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)w=1;else{const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)w=d2/(d2-d6);else{const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0){w=(d4-d3)/((d4-d3)+(d5-d6));v=1-w;}else{const k=1/(va+vb+vc);v=vb*k;w=vc*k;}}}}}}
  const e=sub(p,[0,1,2].map(i=>a[i]+ab[i]*v+ac[i]*w)),d=dot(e,e);if(d<best){best=d;hit=true;}}return hit?(inside(p)?-1:1)*Math.sqrt(best):most;};
}
function touch(a,b){const A=skin(a),B=skin(b);let deep=0,near=0;for(const p of a.pts){const d=B(p);deep=Math.max(deep,-d);if(d<.006)near++;}for(const p of b.pts)deep=Math.max(deep,-A(p));return {deep,near};}

test('c2-fall: he is laid beside her out of the dark, her hand goes into his and lies in it, palm on palm; both lie there, nobody stands',async t=>{
 const s=await put(t),all=cues('c2-fall'),n=all.findIndex(cue=>cue.set==='laidBeside');assert.ok(n>0);const {before,...line}=all[n],{seconds,fade,...cue}=before,hold=seconds-.6;/* the dark before it is light */assert.deepEqual(line,{set:'laidBeside',cam:'held'});assert.ok(fade&&hold>=2.3,'her hand is there when the lens comes near');assert.equal(cue.cam,'brought');await s.open(cue);
 const e=s.director.person('e'),j=s.director.person('j'),one=()=>touch(hand(e.body,'Right'),hand(j.body,'Left'));let first=null;
 for(let f=0;f<Math.round(hold*30);f++){await s.frame();if(f===12)first=one();if(f>4)for(const who of [e,j])assert.ok(who.head.y<.5,'lies: '+who.head.y);}
 assert.equal(first.near,0,'not yet');s.director.cue({cam:line.cam});
 for(const wait of [2,40,90]){await s.frames(wait);const {deep,near}=one();assert.ok(near>=60,near+' corners of her hand lie on his');assert.ok(deep<=.006,'no hand in a hand: '+(deep*1000).toFixed(1)+' mm');}
 const low=Math.min(...hand(j.body,'Left').pts.map(p=>p[1]));assert.ok(low>-.004&&low<.012,'the back of his hand on the stone: '+low);
});
test('c2-fall: he lies under his sheet with her ribbon across: nothing of him comes through it, his left hand is out of it, it lies on nothing of hers; it goes with the scene',async t=>{
 const s=await put(t),{before:{seconds,fade,...cue}}=cues('c2-fall').find(one=>one.before?.set==='laidBeside');
 // as it is told: he lies on the stone, and out of the dark he lies beside her (opened by itself, this set has nobody's old mark: the sheet stayed on the stone, and only the running game showed it)
 await s.open({set:'altarFall',cam:'low',e:{pose:'fallenReach'}});await s.frames(10);const stone={...s.director.person('j')};s.director.line({cue});for(let i=0;i<900&&s.director.inspect().set!=='laidBeside';i++)await s.frame();assert.equal(s.director.inspect().set,'laidBeside');await s.frames(6);
 const e=s.director.person('e'),j=s.director.person('j'),cloth=()=>s.scene.getMeshByName('v04-told-shroud'),mesh=cloth();assert.ok(mesh?.isEnabled(),'he is under it when the picture opens');assert.ok(Math.hypot(stone.x-j.x,stone.z-j.z)>1,'he lay somewhere else before');assert.deepEqual([mesh.position.x,mesh.position.y,mesh.position.z,mesh.rotation.y].map(v=>+v.toFixed(4)),[j.x,j.y,j.z,j.yaw].map(v=>+v.toFixed(4)),'where he lies now');
 const shape=laidShape(),over=sheetOver(shape),m=mesh.computeWorldMatrix(true).clone().invert().m,his=p=>[p[0]*m[0]+p[1]*m[4]+p[2]*m[8]+m[12],p[0]*m[1]+p[1]*m[5]+p[2]*m[9]+m[13],p[0]*m[2]+p[1]*m[6]+p[2]*m[10]+m[14]];
 assert.deepEqual(Array.from(mesh.getVerticesData('position')).slice(0,60).map(v=>+v.toFixed(5)),shape.positions.slice(0,60).map(v=>+v.toFixed(5)));
 // every corner of him and the middle of every face: under it, or beyond its hem
 const all=flesh(j.body,/./),pts=[...all.pts,...all.tris.map(([a,b,c])=>[0,1,2].map(i=>(a[i]+b[i]+c[i])/3))].map(his);let under=0,out=0,through=0,worst=0;for(const [l,u,f] of pts){const top=over(l,f);if(top===null){out++;continue;}under++;if(u>top+.0005){through++;worst=Math.max(worst,u-top);}}
 assert.ok(under>out*5,`${under} under it, ${out} beyond it`);assert.ok(through<=under*.001,`${through} come through it, the worst ${(worst*1000).toFixed(1)} mm`);
 const glove=hand(j.body,'Left').pts.map(his),free=glove.filter(([l,,f])=>over(l,f)===null).length;assert.ok(free>glove.length*.97,`his hand is out of it: ${free} of ${glove.length}`);
 // hers: wherever something of her is over it, it is over it
 for(const frames of [1,60]){await s.frames(frames);let in_=0,deep=0;for(const [l,u,f] of flesh(e.body,/./).pts.map(his)){const top=over(l,f);if(top!==null&&u<top-.002&&u>-.01){in_++;deep=Math.max(deep,top-u);}}assert.equal(in_,0,`the sheet lies in her: ${in_} corners, ${(deep*1000).toFixed(0)} mm`);}
 s.director.end();assert.equal(cloth(),null,'gone with the scene');
});
// The grey wolf of the plains as the game builds him, without its fight.
async function greyWolf(t){
 const {NullEngine,Scene,FreeCamera,TransformNode}=await import('@babylonjs/core'),{GLTFFileLoader}=await import('@babylonjs/loaders/glTF/glTFFileLoader.js');await import('@babylonjs/loaders/glTF/2.0/glTFLoader.js');await import('@babylonjs/loaders/glTF/2.0/Extensions/index.js');
 const {readRuntimeGltf}=await import('./helpers/read-runtime-gltf.js'),{WolfAnimator}=await import('../src/wolf-animation.js'),{readFileSync}=await import('node:fs'),engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;new FreeCamera('camera',new Vector3(0,5,-10),scene);
 const base=new URL('../public/assets/',import.meta.url),config=JSON.parse(readFileSync(new URL('gray-wolf.json',base))),read=await readRuntimeGltf(new URL(config.model,base)),gltf=structuredClone(read.gltf);for(const key of ['extensionsUsed','extensionsRequired'])gltf[key]=(gltf[key]??[]).filter(x=>x!=='EXT_meshopt_compression'&&x!=='KHR_texture_basisu');
 for(const buffer of gltf.buffers)if(buffer.uri)buffer.uri='data:application/octet-stream;base64,'+read.files.get(buffer.uri).data.toString('base64');const loader=new GLTFFileLoader();loader.skipMaterials=true;const asset=await loader.loadAssetContainerAsync(scene,{json:gltf},'');asset.addAllToScene();
 const actor=new TransformNode('wolf',scene),carrier=new TransformNode('carrier',scene);carrier.parent=actor;for(const node of [...asset.meshes,...asset.transformNodes])if(!node.parent)node.parent=carrier;actor.scaling.setAll(config.scale);t.after(()=>{loader.dispose();scene.dispose();engine.dispose();});
 return {actor,carrier,asset,config,animator:new WolfAnimator(asset,config)};
}
test('c2-road, its last line: one wolf, past her and over the grass to the wagon; his paws stay where they stand, he springs, and lands before the horse',async t=>{
 const encounter=await greyWolf(t),asked=[],heard=[],cues=[],gone=[],yaw=-2.078,at={x:40,z:-12},horse={x:at.x+Math.sin(yaw)*3.9,z:at.z+Math.cos(yaw)*3.9},e={x:horse.x+Math.cos(yaw)*16.4+Math.sin(yaw)*8.9,z:horse.z-Math.sin(yaw)*16.4+Math.cos(yaw)*8.9};
 const play=makeWolf({api:{world:{mapId:'great-plains',authoredMonsters:{guest:kind=>{asked.push(kind);return {encounter,async prepareVisible(){},async dispose(){gone.push(kind);}};}}}},people:new Map([['e',e]]),set:{at,yaw},height:()=>0,horse:name=>heard.push(name),cue:cue=>cues.push(cue)});
 await play.prepare();for(let i=0;i<20;i++)await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(asked,['gray-wolf.r1'],'one');play.open();play.act('wolves');
 const paws=['fore.L.paw','fore.R.paw','hind.L.paw','hind.R.paw'].map(name=>encounter.asset.transformNodes.find(node=>node.name===name)),pelvis=encounter.asset.transformNodes.find(node=>node.name==='pelvis'),dt=1/60,seen=[];
 for(let f=0;f<270;f++){play.update(dt);encounter.actor.computeWorldMatrix(true);for(const node of encounter.asset.transformNodes)node.computeWorldMatrix(true);seen.push({p:pelvis.getAbsolutePosition().clone(),paws:paws.map(node=>node.getAbsolutePosition().clone())});}
 let quick=0,back=0,slip=[],high=0;const l=Math.hypot(horse.x-e.x,horse.z-e.z),far=p=>((p.x-e.x)*(horse.x-e.x)+(p.z-e.z)*(horse.z-e.z))/l;
 for(let f=1;f<seen.length;f++){const a=seen[f-1],b=seen[f],d=Math.hypot(b.p.x-a.p.x,b.p.z-a.p.z);quick=Math.max(quick,d/dt);if(f<seen.length-60)back=Math.max(back,far(a.p)-far(b.p));if(f<150)high=Math.max(high,b.p.y);for(let k=0;k<4;k++)if(a.paws[k].y<.10&&b.paws[k].y<.10&&f>8)slip.push(Math.hypot(b.paws[k].x-a.paws[k].x,b.paws[k].z-a.paws[k].z)/dt);}
 slip.sort((a,b)=>a-b);assert.ok(quick<9.5,'nowhere does he jump on: '+quick.toFixed(1)+' m/s');assert.ok(back<.03,'nor back: '+back);assert.ok(slip.length>60&&slip[slip.length>>1]<.9,`what stands stays: ${slip[slip.length>>1].toFixed(2)} m/s of 6, ${slip.length}`);
 const up=Math.max(...seen.map(s=>s.p.y));assert.ok(up>high+.12,'he springs: '+up.toFixed(2)+' over '+high.toFixed(2));const end=seen.at(-1).p,left=Math.hypot(end.x-horse.x,end.z-horse.z);assert.ok(left>1.7&&left<3.2,'he lands before the horse, not in it: '+left.toFixed(2));
 // on her right, where the lens has the open meadow (stage-director.js `near`: 1.25 m behind her, half a metre to her right): seen from half a second on, never behind her hood, clear of the trunk beside her and of the hand cart
 {const ax=(horse.x-e.x)/l,az=(horse.z-e.z)/l,mine=p=>[(p.x-e.x)*ax+(p.z-e.z)*az,(p.x-e.x)*az-(p.z-e.z)*ax],wide=Math.tan(.4)*16/9,at=i=>{const [u,v]=mine(seen[i].p);return (-.5-v)/(u+1.25)/wide;};
  const first=seen.findIndex((s,i)=>mine(s.p)[0]>-.6&&Math.abs(at(i))<1);assert.ok(first>0&&first*dt<.75,'he is in the picture after '+(first*dt).toFixed(2)+' s');for(let i=first;i<seen.length;i++)assert.ok(at(i)>-.2,'and nothing of her is before him: '+at(i).toFixed(2));
  for(const [name,u,v,r] of [['the trunk',-.8,-1.6,.5],['the hand cart',4.5,1.3,1.6]])for(const s of seen){const [a,b]=mine(s.p);assert.ok(Math.hypot(a-u,b-v)>r+.28,name+' is in his way');}}
 assert.deepEqual(heard,['Horse_Nervous','Horse_Rear','Horse_Nervous']);assert.deepEqual(cues,[{cam:'eface',e:{face:'worried'}}]);play.close();assert.deepEqual(gone,['gray-wolf.r1'],'given back');
});
test('c2-hand: his hand between both of hers; two of his fingers stir, nothing else of the glove moves; his glove is given back; his last word is said in the dark',async t=>{
 const s=await put(t),rows=elenaJournal('ko').DIALOGUES['c2-hand'];assert.equal(rows.at(-1).cue.black,1);assert.ok(rows.every(row=>!row.illustration));
 const mesh=s.bodies.get('joachim').record.encounter.asset.meshes.filter(m=>m.skeleton&&!SKIP.test(m.name)&&m.getTotalVertices()).at(-1),weights=()=>Array.from(mesh.getVerticesData('matricesWeights')),had=weights();/* before the scene: the play hangs his fingers on their bones in the dark before its first picture */await s.open(rows[0].cue);
 const e=s.director.person('e'),j=s.director.person('j');await s.frames(40);assert.notDeepEqual(weights(),had,'two of his fingers hang on their own bones');
 const his=()=>hand(j.body,'Left(Fore)?Arm|Left')/* his left arm down to the glove, not his leg */,held=side=>touch(hand(e.body,side),his());for(const side of ['Left','Right']){const {deep,near}=held(side);assert.ok(near>=50,side+' touches: '+near);assert.ok(deep<=.006,side+' is not in his: '+(deep*1000).toFixed(1)+' mm');}
 assert.ok(touch(hand(e.body,'Left'),hand(e.body,'Right')).deep<=.004,'nor in each other');
 // where his glove would be on the hand's bone alone, and where it is
 const still=his().pts;s.director.line({cue:rows[1].cue});await s.frames(3);const calm=his().pts;assert.equal(calm.length,still.length);assert.ok(Math.max(...calm.map((p,i)=>Math.hypot(...sub(p,still[i]))))<.0012,'nothing of it has moved by being hung on its bones');
 await s.frames(Math.round((STIRS[0].at+STIRS[0].up+.15)*30));const bent=his().pts,moved=bent.map((p,i)=>Math.hypot(...sub(p,calm[i]))),most=Math.max(...moved),share=moved.filter(d=>d>.002).length/moved.length;
 assert.ok(most>.006&&most<.030,'a finger stirs: '+(most*1000).toFixed(1)+' mm');assert.ok(share>.03&&share<.45,'only those two: '+share.toFixed(2));for(const side of ['Left','Right'])assert.ok(held(side).deep<=.008,side+' while they stir: '+(held(side).deep*1000).toFixed(1)+' mm');
 let last=0,jump=0;for(let v=0;v<6;v+=1/60){const b=stirring(v);jump=Math.max(jump,Math.abs(b-last));last=b;}assert.ok(jump<.03&&last===0,'it goes by itself and comes to rest');
 s.director.line({cue:rows[2].cue});await s.frames(20);assert.equal(firstBreath(0),0);assert.ok(firstBreath(WAKES.breath.at+WAKES.breath.up)>.01);await s.frames(200);
 s.director.end();assert.deepEqual(weights(),had,'his glove as it was');
});
test('c2-road: she walks up the hill in the snow, says his word, and the winter goes before one’s eyes, once and forward; then she walks on',async t=>{
 const told=[],hours=[],laid=[],look={look:{turn(){},parts:[{name:'traces',part:{lay(points){const row={points,clear(){row.gone=true;}};laid.push(row);return row;},frame(){}}}]},async tell(words){told.push(words);return true;}};
 const s=await put(t,{map:'great-plains',look,hours}),all=cues('c2-road'),{hold,then,...first}=all[0];assert.deepEqual([first.season,then],['winter','beside']);await s.open(first);
 const e=s.director.person('e');assert.equal(told.at(-1).season,'winter');assert.ok(told.at(-1).lie>.8);await s.frames(30);assert.equal(laid.length,1);assert.ok(laid[0].points.length>10,'her steps lie behind her');
 let x=e.x,z=e.z,gone=0,quick=0;const go=async n=>{for(let i=0;i<n;i++){await s.frame();const d=Math.hypot(e.x-x,e.z-z);gone+=d;quick=Math.max(quick,d*30);x=e.x;z=e.z;}};
 await go(80);assert.ok(gone>1.5&&quick<1,'she walks: '+gone);s.director.cue({cam:then});await go(90);const stood=gone;await go(20);assert.ok(gone-stood<1e-6,'and stands');
 s.director.line({cue:all[1]});await go(150);assert.ok(gone-stood<1e-6);const from=hours.length;s.director.line({cue:all[2]});assert.equal(all[2].act,'spring');assert.equal(s.director.covered,false,'in the open');await go(Math.round(THAW.lasts*30)+10);
 assert.deepEqual([told.at(-1).season,told.at(-1).lie,told.at(-1).slow],['spring',0,true]);assert.equal(told.length,2,'once');assert.equal(laid[0].gone,true,'no steps in the grass');
 const ran=hours.slice(from);assert.ok(ran.length>20&&ran.length<60);for(let i=1;i<ran.length;i++)assert.ok(ran[i]>=ran[i-1]&&ran[i]-ran[i-1]<.2,'the sun goes forward: '+ran[i-1]+' '+ran[i]);assert.equal(+ran.at(-1).toFixed(3),THAW.hours[1]);
 const then2=gone;await go(60);assert.ok(gone-then2>.8,'she walks on: '+(gone-then2));assert.ok(Math.abs(middle(0))<.1);s.director.end();assert.equal(told.at(-1),null,'the land has its own season back');
});
