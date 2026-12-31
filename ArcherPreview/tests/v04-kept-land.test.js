// The land kept while the lens rests (src/v03/look/kept-land.js): a small village on a stand-in graphics context that writes down everything each draw reads. While the land is
// kept only who moves and what is clear is drawn, each with the very numbers of the usual picture; the land itself is drawn anew, with the same numbers, as soon as anything of it or the lens has changed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {PostProcess,Constants,Matrix,MeshBuilder,ShaderMaterial,StandardMaterial} from '@babylonjs/core';
import {createYard} from './helpers/ledger-village.js';
import {attachTiles} from './helpers/tile-chip.js';
// The short way of drawing (draw-lane.js), as the game has it (main.js).
import {laneCounts,setDrawLane} from '../src/draw-lane.js';
import {createKept,KEPT,keptWay,proven} from '../src/v03/look/kept-land.js';
import {strip} from '../src/v03/look/kept-strip.js';

const DRAWS=/^draw/,words=d=>{const o={...d};delete o.target;return JSON.stringify(o);};
// The draws into one target (the shadow maps have others), as lines that can be compared; the order is that of the picture.
const into=(events,target)=>events.filter(e=>DRAWS.test(e.kind)&&e.target===target).map(words);
const isCopy=line=>/landColour/.test(line),sorted=list=>[...list].sort();
function same(a,b,what){assert.equal(a.length,b.length,what+': as many draws');const x=sorted(a),y=sorted(b);let n=0;for(let i=0;i<x.length;i++)if(x[i]!==y[i])n++;assert.equal(n,0,what+': '+n+' of '+x.length+' draws read other numbers');}
let tiles=null;const yard=await createYard({scenery:7,people:3,frames:50,listen:ledger=>{tiles=attachTiles(null,{ledger,canvas:{width:780,height:360,samples:1}});}}),{scene,engine,camera,ledger,draw}=yard;
const usual=()=>ledger.record(draw),mainOf=events=>events.filter(e=>DRAWS.test(e.kind)).at(-1).target;
let wall=0,wind=0;const kept=createKept({scene,engine,camera,on:false,ground:()=>0,now:()=>wall,gust:()=>wind,proof:false,strips:1}),{counts}=kept,NAMES=['plain','drawn','kept','lens','piece','time'],MORE=[...NAMES,'stride','wall'];
const since=(names=NAMES)=>{const was={...counts};return ()=>Object.fromEntries(names.map(k=>[k,counts[k]-was[k]]));};
// The lens rests, and everything that stands is known (a piece that was first drawn later joins later).
const rest=()=>{let quiet=0;for(let i=0;i<120&&quiet<KEPT.still;i++){const was=counts.piece;draw();quiet=kept.resting&&counts.piece===was?quiet+1:0;}assert.equal(kept.resting,true,'the lens rests');};

test('ordinary everywhere, in strips; the address has the last word',()=>{
 assert.deepEqual(['','3','1','2','0'].map(word=>keptWay(word)),[3,3,1,3,0]);
});

test('off, it changes nothing: the same calls in the same order',()=>{
 const a=usual(),b=usual();assert.deepEqual(b.map(e=>e.kind).join(),a.map(e=>e.kind).join());assert.equal(b.some(e=>isCopy(words(e))),false);
});

for(const lane of [true,false])test('the land goes into a picture of its own with the numbers of the usual one, and who moves comes after it'+(lane?'':', drawn by the engine alone'),()=>{
 kept.on=false;setDrawLane(lane);draw();draw();const plain=usual(),main=mainOf(plain),all=into(plain,main);kept.on=true;rest();
 // one more that is due: the told time is over
 kept.update(KEPT.every);const n=since(),events=usual();assert.deepEqual(n(),{plain:0,drawn:1,kept:0,lens:0,piece:0,time:1});
 const back=into(events,main),own=events.find(e=>e.kind==='blitFramebuffer'),copy=back.filter(isCopy);assert.ok(own,'colour and depth are handed over');assert.equal(copy.length,1);assert.equal(isCopy(back[0]),true,'the land lies first');
 const land=events.filter(e=>DRAWS.test(e.kind)).map(e=>[e.target,words(e)]).filter(([t])=>t!==main&&!plain.some(e=>e.target===t)).map(([,w])=>w);
 assert.ok(land.length>=6,'land: '+land.length);same([...land,...back.filter(w=>!isCopy(w))],all,'land and the rest together');
 // nothing with bones, nothing clear lies in it
 assert.equal(land.some(w=>/boneSampler|"uniform mBones/.test(w)),false);assert.ok(back.some(w=>/boneSampler|mBones/.test(w)),'people are drawn after it');
 assert.ok(events.findIndex(e=>e.kind==='blitFramebuffer')<events.findIndex(e=>e.kind==='invalidateFramebuffer'),'the samples are let go after they were handed over');
 const by=laneCounts.lane;draw();if(lane)assert.ok(laneCounts.lane>by,'people go by the short way');setDrawLane(true);
});

test('between two of them only who moves and what is clear is drawn, and everybody is chosen again afterwards',()=>{
 kept.on=false;const plain=usual(),main=mainOf(plain),all=into(plain,main);kept.on=true;rest();draw();
 const n=since(),events=usual();assert.deepEqual(n(),{plain:0,drawn:0,kept:1,lens:0,piece:0,time:0});assert.equal(events.some(e=>e.kind==='blitFramebuffer'),false);
 const back=into(events,main);assert.equal(isCopy(back[0]),true);assert.ok(back.length-1<=all.length-6,'fewer draws: '+(back.length-1)+' of '+all.length);const had=new Set(all);for(const w of back.slice(1))assert.ok(had.has(w),'a draw of the usual picture');
 kept.on=false;same(into(usual(),main),all,'the next usual picture');
});

test('twenty times a second at sixty pictures: one of three',()=>{
 kept.on=true;rest();kept.update(KEPT.every);draw();const n=since();for(let i=0;i<30;i++){kept.update(1/60);draw();}const r=n();assert.equal(r.drawn,10);assert.equal(r.kept,20);assert.equal(r.plain,0);
 // at forty-five every second one
 kept.update(KEPT.every);draw();const m=since();for(let i=0;i<20;i++){kept.update(1/45);draw();}assert.equal(m().drawn,10);
 // no time told (a menu lies over the game): nothing has changed, and the land is not drawn at all
 const k=since();for(let i=0;i<20;i++)draw();assert.deepEqual(k(),{plain:0,drawn:0,kept:20,lens:0,piece:0,time:0});
});

test('a piece that moves, goes or is painted over is right in the very same picture',()=>{
 rest();const main=mainOf(usual()),one=yard.instances[0];
 const check=(what,change)=>{
  change();const n=since(),events=usual(),r=n();assert.equal(r.drawn,1,what+': drawn anew '+JSON.stringify(r));assert.ok(r.piece>=1,what);
  const got=events.filter(e=>DRAWS.test(e.kind)).map(e=>[e.target,words(e)]).filter(([,w])=>!isCopy(w));kept.on=false;const plain=usual(),want=into(plain,main);kept.on=true;
  same(got.filter(([t])=>t===main||!plain.some(e=>e.target===t)).map(([,w])=>w),want,what);rest();
 };
 check('gone',()=>one.setEnabled(false));check('back',()=>one.setEnabled(true));
 const box=MeshBuilder.CreateBox('cart',{size:.5},scene);box.material=yard.floor.material;box.position.set(1,.3,1);for(let i=0;i<KEPT.still+3;i++)draw();rest();
 check('moved',()=>{box.position.x+=.4;});check('half seen',()=>{box.visibility=.999;});box.dispose();
});

test('what is seen for the first time is land at once; while a house or a cart moves, whose ink asks where others of their kind are, everything is drawn as ever',()=>{
 rest();const paint=yard.sources[0].material.clone('cart paint');assert.equal(paint.stencil.enabled&&paint.stencil.funcRef,4,'marked as the scenery is (village-toon.js)');
 const cart=MeshBuilder.CreateBox('cart',{size:.5},scene);cart.material=paint;cart.position.set(1,.3,1);for(let i=0;i<4;i++)draw();rest();cart.setEnabled(false);draw();rest();
 // a thing nobody has seen yet
 const other=MeshBuilder.CreateBox('other cart',{size:.5},scene);other.material=paint;other.position.set(-1,.3,1);let n=since();const events=usual(),r=n(),main=events.filter(e=>DRAWS.test(e.kind)).at(-1).target;assert.equal(r.drawn,1);assert.equal(kept.resting,true);
 kept.on=false;const plain=usual(),mine=into(plain,main).filter(w=>!into(events,main).includes(w));kept.on=true;assert.ok(mine.length>=6);const own=events.filter(e=>DRAWS.test(e.kind)&&e.target!==main).map(words);for(const w of mine)assert.ok(own.includes(w),'in the picture of the land');rest();
 n=since();for(let i=0;i<5;i++){other.position.x+=.05;draw();}assert.equal(n().plain,5,'while it rolls');rest();cart.dispose();other.dispose();draw();rest();
});

test('a drift is allowed for as long as nothing stands more than half a point beside its place; a step ends it at once',()=>{
 rest();kept.update(KEPT.every);draw();const target=camera.target.clone(),n=since();
 // 1.5 cm a second towards her, as the lens of a talk does
 for(let i=0;i<30;i++){camera.radius-=.015/60;kept.update(1/60);draw();}let r=n();assert.equal(r.plain,0,JSON.stringify(r));assert.ok(r.kept>=14,JSON.stringify(r));assert.equal(kept.resting,true);
 // 40 cm to the side: from this picture on as ever
 camera.target.x+=.4;const m=since(),events=usual();r=m();assert.deepEqual([r.plain,r.drawn,r.kept],[1,0,0]);assert.equal(events.some(e=>isCopy(words(e))),false);
 // she walks on: never kept
 const k=since();for(let i=0;i<20;i++){camera.target.x+=.09;kept.update(1/60);draw();}assert.equal(k().plain,20);
 // and stands: kept again after some pictures, not in the first
 const q=since();draw();assert.equal(q().plain,1);rest();camera.target.copyFrom(target);draw();rest();
});

// Who of these is drawn into the main picture (true) or into that of the land.
const inMain=(events,main,part)=>events.some(e=>DRAWS.test(e.kind)&&e.target===main&&part.test(words(e)));

test('an instance that nobody tells of, and a flock that is sent to the chip in every picture: seen at once, then drawn like people, and land again when they stand',()=>{
 kept.on=true;rest();const one=yard.instances[1],go=()=>{one.unfreezeWorldMatrix();one.position.x+=.05;one.freezeWorldMatrix();};
 let n=since();go();draw();assert.deepEqual([n().drawn,n().piece],[1,1],'moved once');rest();
 const parts=counts.parts;for(let i=0;i<KEPT.stir+2;i++){go();draw();}assert.ok(counts.parts<parts,'its kind is no longer land: '+counts.parts+' of '+parts);
 // (its kind has the ink of the scenery: while it moves everything is drawn as ever)
 n=since();for(let i=0;i<5;i++){go();draw();}assert.equal(n().plain,5);rest();assert.equal(counts.parts,parts,'land again');
 const flock=MeshBuilder.CreateBox('flock',{size:.2},scene),rows=new Float32Array(32);flock.material=yard.floor.material;for(let k=0;k<2;k++)Matrix.Translation(k,2,0).copyToArray(rows,k*16);flock.thinInstanceSetBuffer('matrix',rows,16,false);draw();rest();
 const fly=()=>{rows[12]+=.03;flock.thinInstanceBufferUpdated('matrix');};n=since();fly();draw();assert.deepEqual([n().drawn,n().piece],[1,1],'one stroke of the wings');rest();
 const all=counts.parts;n=since();for(let i=0;i<KEPT.stir;i++){fly();kept.update(1/60);draw();}assert.equal(n().drawn,KEPT.stir,'until then the land is new in every picture');assert.equal(counts.parts,all-1);
 // from now on it flies in every picture and the land rests
 n=since();for(let i=0;i<30;i++){fly();kept.update(1/60);draw();}let r=n();assert.ok(r.kept>=19&&r.plain===0,JSON.stringify(r));for(let i=0;i<KEPT.still+KEPT.stir;i++)draw();assert.equal(counts.parts,all,'it has sat down');flock.dispose();draw();rest();
});

test('the shadow of somebody who walks or runs by follows with the land; a gallop ends it, and it comes back when he stands',()=>{
 kept.on=true;rest();kept.update(KEPT.every);draw();const {root}=yard.crowd[0],home=root.position.clone(),far=camera.globalPosition.subtract(home).length();
 const step=metres=>{root.position.x+=metres;kept.update(1/60);draw();};
 // a walk, and a run
 for(const speed of [1.2,6]){let n=since(MORE);for(let i=0;i<30;i++)step(speed/60*(i<15?1:-1));const r=n();assert.deepEqual([r.plain,r.kept],[0,20],speed+' m/s '+JSON.stringify(r));root.position.copyFrom(home);draw();rest();}
 // a gallop (and at least six points of the picture): as ever after four
 const fast=Math.max(15/60,7*far/(180*camera.getProjectionMatrix().m[5]));let n=since(MORE);for(let i=0;i<20;i++)step(fast*(i%10<5?1:-1));let r=n();assert.ok(r.plain>=15&&r.drawn<=4,JSON.stringify(r));assert.equal(kept.resting,false);
 // he stands: kept again
 for(let i=0;i<KEPT.calm+1;i++)draw();assert.equal(kept.resting,true);root.position.copyFrom(home);draw();rest();
 // set down somewhere else by the story: right in that very picture
 n=since(MORE);root.position.z+=3;draw();r=n();assert.deepEqual([r.drawn,r.stride],[1,1]);root.position.copyFrom(home);draw();rest();
});

test('a slow phone keeps every second one, a storm too, and under a menu the land is looked at four times a second on the wall',()=>{
 kept.on=true;rest();kept.update(KEPT.every);draw();let n=since(MORE);for(let i=0;i<20;i++){kept.update(1/18);draw();}assert.deepEqual([n().drawn,n().kept],[10,10],'at eighteen pictures a second');
 wind=.8;kept.update(KEPT.every);draw();draw();n=since(MORE);for(let i=0;i<20;i++){kept.update(1/60);draw();}assert.deepEqual([n().drawn,n().kept],[10,10],'in a storm');wind=0;
 // no time is told, but a quarter of a second has gone by
 draw();n=since(MORE);for(let i=0;i<12;i++){wall+=.05;draw();}assert.deepEqual([n().drawn,n().kept,n().wall],[2,10,2]);
});

test('whoever stands far off is no hindrance, only one behind the ring of the painted wood is; cloth that says it lies in the middle of the map is not asked',()=>{
 kept.on=true;draw();rest();const wood=MeshBuilder.CreateCylinder('wood',{diameter:110,height:9,tessellation:32,sideOrientation:2},scene),paint=new StandardMaterial('wood paint',scene);paint.alpha=.9;paint.disableDepthWrite=true;wood.material=paint;wood.alphaIndex=KEPT.behind;wood.freezeWorldMatrix();
 const {root}=yard.crowd[1],home=root.position.clone(),ahead=camera.target.subtract(camera.globalPosition).normalize();ahead.y=0;ahead.normalize();const stand=far=>{root.position.set(ahead.x*far,0,ahead.z*far);for(let i=0;i<3;i++)draw();};
 draw();rest();stand(44);for(let i=0;i<12;i++)draw();assert.equal(kept.resting,true,'44 m from the middle, some 60 from the lens');let n=since();draw();assert.equal(n().kept,1);
 stand(54);for(let i=0;i<12;i++)draw();assert.equal(kept.resting,false,'behind the wood');n=since();draw();assert.equal(n().plain,1);
 root.position.copyFrom(home);draw();rest();
 const cape=MeshBuilder.CreateGround('cape',{width:1,height:1,updatable:true},scene);cape.material=yard.floor.material;cape.alwaysSelectAsActiveMesh=true;cape.position.set(0,1,0);draw();rest();n=since();draw();assert.equal(n().kept,1);cape.dispose();wood.dispose();draw();rest();
});

test('the chip is asked first, nobody waits for its answer, and one that does not hand depth over draws as ever',async()=>{
 kept.on=false;const good=new Uint8Array(16*16*4);for(let i=0;i<256;i++){good[i*4+(i%16<8?1:2)]=255;good[i*4+3]=255;}
 assert.equal(proven(good),true);const flat=good.slice();for(let i=0;i<256;i++){flat[i*4+1]=0;flat[i*4+2]=255;}assert.equal(proven(flat),false,'what lies behind is seen');assert.equal(proven(new Uint8Array(1024)),false,'nothing came');
 // (the stand-in keeps what it has once been asked for: put in before anybody asks)
 const gl=engine._gl;let answer=good,done=false;gl.getBufferSubData=(_,__,to)=>to.set(answer);gl.clientWaitSync=()=>done?0x911A:0x911B;const warn=console.warn;console.warn=()=>{};
 try{
  const a=createKept({scene,engine,camera,on:true,ground:()=>0});assert.equal(a.able,null);await new Promise(r=>setTimeout(r,30));for(let i=0;i<20;i++)draw();assert.equal(a.resting,false);
  for(let i=0;i<8;i++){a.update(1/60);draw();}assert.equal(a.able,null,'the chip has not answered yet');assert.equal(a.resting,false);done=true;a.update(1/60);assert.equal(a.able,true);for(let i=0;i<20;i++)draw();assert.equal(a.resting,true);a.dispose();
  answer=flat;const b=createKept({scene,engine,camera,on:true,ground:()=>0});await new Promise(r=>setTimeout(r,30));for(let i=0;i<4;i++)b.update(1/60);assert.equal(b.able,false);const events=usual();for(let i=0;i<20;i++)draw();assert.equal(b.resting,false);assert.equal(events.some(e=>isCopy(words(e))),false);b.dispose();
 }finally{console.warn=warn;done=true;}
 // after the trial everything is drawn with the same numbers as before
 draw();const x=usual(),main=mainOf(x);same(into(usual(),main),into(x,main),'after the trial');
});

test('in strips every picture draws one third of the land in a target of its own, side by side and without a gap, with the numbers of the usual one; what has nothing in it is left out; everybody is chosen again afterwards',()=>{
 // (here every kind is sent whole, so that draws can be compared; that a strip gets only whoever reaches into it: v04-kept-crop.test.js)
 kept.crop=false;kept.on=false;kept.strips=3;const COUNTS=[...NAMES,'strip','straight'],plain=usual(),main=mainOf(plain),all=into(plain,main);kept.on=true;const n0=since(COUNTS);for(let i=0;i<KEPT.calm+4;i++)draw();
 // coming to rest: three pictures, each with one strip more, and what is not there yet drawn straight: none of them is dearer than the usual one by more than the corners
 assert.deepEqual([n0().strip,n0().straight],[3,2]);rest();
 const free=w=>w.replace(/"(scissor|viewport)":"[^"]*",?/g,''),usualOnes=new Set(all.map(free)),drawnIn=[],places=[],n=since(COUNTS);
 for(let i=0;i<9;i++){
  kept.update(1/60);const events=usual(),over=events.filter(e=>e.kind==='blitFramebuffer'),own=events.filter(e=>DRAWS.test(e.kind)&&e.target!==main&&!plain.some(q=>q.target===e.target)),back=into(events,main),copies=back.filter(isCopy);assert.equal(over.length,1);
  const wide=+JSON.stringify(over[0]).match(/"0,0,(\d+),/)[1];places.push([Math.abs(own[0].viewport.split(',')[0]),wide]);for(const e of own){assert.equal(e.viewport,own[0].viewport);assert.match(e.viewport,/^-?\d+,0,780,360$/,'as large as the whole picture');assert.ok(usualOnes.has(free(words(e))),'a draw of the usual picture');}
  assert.equal(copies.length,3);assert.deepEqual(copies.map(c=>JSON.parse(c).viewport),['0,0,260,360','260,0,260,360','520,0,260,360'],'three put down, side by side');assert.ok(back.slice(0,3).every(isCopy));for(const w of back.slice(3))assert.ok(all.includes(w),'who moves: as ever');
  (drawnIn[i%3]??=new Set());for(const e of own)drawnIn[i%3].add(free(words(e)));
 }
 assert.deepEqual(n(),{plain:0,drawn:0,kept:0,lens:0,piece:0,time:0,strip:9,straight:0});assert.deepEqual(places.slice(0,3).sort((x,y)=>x[0]-y[0]),[[0,260],[260,260],[520,260]]);assert.deepEqual(places.slice(3,6),places.slice(0,3));
 // together they are all of it, and none of them is
 const land=new Set(drawnIn.flatMap(q=>[...q]));assert.equal(land.size,counts.parts);assert.ok(drawnIn.some(q=>q.size<land.size),'somewhere something is left out: '+drawnIn.map(q=>q.size)+' of '+land.size);
 // whoever sends his own list of shapes is told which part of the picture's width is being drawn: the strip while it goes into its picture, else all of it
 const told=[],hear=yard.floor.onBeforeBindObservable.add(()=>{told.push([strip.from,strip.to]);});for(let i=0;i<3;i++){kept.update(1/60);draw();}yard.floor.onBeforeBindObservable.remove(hear);
 assert.deepEqual(told.map(q=>q.map(v=>Math.round(v*780))).sort((x,y)=>x[0]-y[0]),[[0,260],[260,520],[520,780]]);assert.deepEqual([strip.from,strip.to],[0,1]);
 // no time told: nothing is drawn anew
 let k=since(COUNTS);for(let i=0;i<6;i++)draw();assert.deepEqual([k().kept,k().strip,k().drawn],[6,0,0]);
 // something gone: right in the same picture: one strip by its own picture, the two others straight
 k=since(COUNTS);const one=yard.instances[2];one.setEnabled(false);kept.update(1/60);const events=usual();assert.deepEqual([k().strip,k().straight,k().piece],[1,1,1]);kept.on=false;const gone=into(usual(),main);kept.on=true;
 const got=new Set(events.filter(e=>DRAWS.test(e.kind)&&!isCopy(words(e))).map(e=>free(words(e))));for(const w of gone)assert.ok(got.has(free(w)),'every draw of the usual picture is there');assert.equal(into(events,main).filter(isCopy).length,1,'only the new strip is put down');
 one.setEnabled(true);for(let i=0;i<KEPT.calm+6;i++)draw();rest();for(let i=0;i<5;i++){kept.update(1/60);draw();}kept.on=false;same(into(usual(),main),all,'the next usual picture');kept.crop=true;
});

test('halves in a storm, with a lens that drifts and on a slow phone; a faster drift ends it, and no strip lies more than half a point beside its place',()=>{
 kept.on=true;rest();const go=(count,dt=1/60,each=()=>{})=>{const n=since([...NAMES,'strip']);for(let i=0;i<count;i++){each(i);kept.update(dt);draw();}return n();};
 let r=go(12);assert.equal(kept.parts,3);assert.equal(r.strip,12);wind=.8;r=go(12);assert.equal(kept.parts,2);assert.deepEqual([r.strip,r.kept,r.plain],[12,0,0]);wind=0;go(12);assert.equal(kept.parts,3);
 r=go(24,1/30);assert.equal(kept.parts,2,'at thirty pictures a second');assert.ok(r.strip>=23,JSON.stringify(r));go(40);assert.equal(kept.parts,3);
 // at a hundred and twenty a second: one strip in every second picture
 r=go(24,1/120);assert.deepEqual([r.strip,r.kept],[12,12]);go(6);
 // the lens of a talk: some hundredths of a point in a picture (the nearest things nearly twice that); then a quarter; then much more: as ever
 const slow=q=>()=>{camera.target.x+=q*2*Math.tan(camera.fov/2)*3/360;},home=camera.target.clone();
 r=go(20,1/60,slow(.05));assert.equal(r.plain,0);assert.equal(kept.parts,3);r=go(40,1/60,slow(.25));assert.equal(r.plain,0,JSON.stringify(r));assert.equal(kept.parts,2);assert.ok(r.strip===40&&r.drawn===0,JSON.stringify(r));
 r=go(20,1/60,slow(1.4));assert.ok(r.plain>=15,JSON.stringify(r));camera.target.copyFrom(home);draw();kept.strips=1;rest();assert.equal(kept.parts,1);
});

test('on the way (a trial, ?reuse=2): one strip is drawn anew in every picture, the others carried; what is not known is drawn as ever under the stencil, people with their own numbers',()=>{
 kept.on=true;kept.strips=3;kept.walking=true;const isCarry=line=>/landWay/.test(line),COUNTS=[...NAMES,'strip','straight','carried'],home=camera.target.clone(),free=w=>w.replace(/"stencil":"[^"]*",?/,''),of=w=>JSON.parse(w);
 for(let i=0;i<20;i++){kept.update(1/60);draw();}assert.equal(kept.resting,true);
 const go=()=>{camera.target.x+=.1;kept.update(1/60);},n=since(COUNTS);for(let i=0;i<12;i++){go();draw();}assert.deepEqual([n().carried,n().strip,n().plain,n().drawn,n().straight],[12,12,0,0,0],'from the first step on');assert.equal(kept.resting,false);
 go();const events=usual(),plain=kept.asEver(usual),main=mainOf(plain),all=into(plain,main),got=into(events,main),laid=got.filter(w=>isCopy(w));
 // three strips lie first: the one that has just been drawn as it is, the two others carried, each in its place; all of them mark what is known
 assert.equal(laid.length,3);assert.ok(got.slice(0,3).every(isCopy));assert.equal(laid.filter(isCarry).length,2);assert.deepEqual(laid.map(w=>of(w).viewport),['0,0,260,360','260,0,260,360','520,0,260,360']);for(const w of laid)assert.match(of(w).stencil,/128/);
 assert.equal(events.filter(e=>e.kind==='blitFramebuffer').length,1,'one strip is handed over');
 // then the land with its own numbers where no mark is, then the others as ever
 const rest_=got.slice(3);same(rest_.map(free),all.map(free),'the rest');const open=rest_.filter(w=>/128/.test(of(w).stencil)),changed=rest_.filter(w=>!all.includes(w));assert.ok(open.length>=1);assert.deepEqual([...changed].sort(),[...open].sort());assert.equal(open.some(w=>/boneSampler|"uniform mBones/.test(w)),false);
 for(const w of laid.filter(isCarry))assert.equal(+of(w)['uniform landCount'],3,'three people are left out');
 // houses mark their own dots (4), now only where nothing is known (128) either; nobody of the land draws over what is known, and people have their own rules
 const rules=[...new Set(open.map(w=>of(w).stencil))];assert.ok(rules.length>=2,rules.join(' | '));assert.equal(rest_.filter(w=>!/boneSampler|mBones/.test(w)&&/scenery|villageShadow|treeCoverage/.test(w)&&of(w).stencil!=='off'&&!/128/.test(of(w).stencil)).length,0);
 // everybody is chosen again; a cut: one strip, and the rest as ever, in that very picture; a stand: kept again, without a whole one
 camera.target.x+=30;const m=since(COUNTS);const cut=into(usual(),main);assert.deepEqual([m().carried,m().strip],[1,1]);assert.equal(cut.filter(isCopy).length,1);assert.equal(cut.some(isCarry),false);
 camera.target.copyFrom(home);for(let i=0;i<30;i++){kept.update(1/60);draw();}assert.equal(kept.resting,true);const q=since(COUNTS);for(let i=0;i<9;i++){kept.update(1/60);draw();}assert.deepEqual([q().strip,q().carried,q().straight,q().plain],[9,0,0,0]);
 kept.walking=false;kept.strips=1;draw();rest();
});

// A thing painted by a shader of its own: `at` puts it somewhere else than its matrix says.
const painted=(name,paint=name,metadata=null)=>{
 const mesh=MeshBuilder.CreateBox(name,{size:.3},scene),m=new ShaderMaterial(paint,scene,{vertexSource:'precision highp float;attribute vec3 position;uniform mat4 world;uniform mat4 viewProjection;uniform vec3 at;void main(){gl_Position=viewProjection*(world*vec4(position+at,1.));}',fragmentSource:'precision highp float;void main(){gl_FragColor=vec4(1.);}'},{attributes:['position'],uniforms:['world','viewProjection','at']});
 mesh.material=m;mesh.metadata=metadata;mesh.alwaysSelectAsActiveMesh=true;m.setVector3('at',{x:0,y:1,z:0,asArray:()=>[0,1,0]});return mesh;
};

test('what is moved by the numbers of its own shader is never land, although its matrix stands still (the fur and the brooch of her cape); the grass and the hull of a thing that is nobody\'s are',()=>{
 kept.on=true;kept.strips=1;rest();const before=counts.parts,fur=painted('fur','fur',{characterStyleGroup:'player'}),card=painted('card'),grass=painted('look-meadow-9','look-meadow'),hull=painted('hull','ink',{moonforestOutline:true});draw();rest();
 assert.equal(counts.parts,before+2,'grass and hull');
 // the picture in which the land is not drawn at all: who is drawn anew, and with which numbers
 const at=of=>{let n=0;const add=mesh=>{const o=mesh.onBeforeDrawObservable.add(()=>n++);return ()=>{mesh.onBeforeDrawObservable.remove(o);return n;};};return add(of);};
 kept.update(KEPT.every);draw();const heard=[fur,card,grass,hull].map(at),n=since();draw();assert.deepEqual([n().kept,n().drawn],[1,0]);assert.deepEqual(heard.map(f=>f()),[1,1,0,0]);
 for(const mesh of [fur,card,grass,hull]){mesh.material.dispose();mesh.dispose();}draw();rest();
});

// (kept-whose.js; the real things of real people: v04-kept-worn.test.js)
test('whatever is somebody\'s is never land, however still it stands: by his mark, his bones, a joint above it, or on the node that carries him; what is nobody\'s is, also when it is painted as people are (the inn\'s sign)',()=>{
 kept.on=true;kept.strips=1;rest();const before=counts.parts,{root,joints}=yard.crowd[0],paint=new StandardMaterial('worn paint',scene),made=[],thing=(name,parent=null,metadata=null)=>{const m=MeshBuilder.CreateBox(name,{size:.2},scene);m.material=paint;m.parent=parent;m.metadata=metadata;m.alwaysSelectAsActiveMesh=true;if(!parent)m.position.set(0,1,0);made.push(m);return m;};
 const sword=thing('sword',joints[7]),saddle=thing('saddle',root),cape=thing('cape',null,{characterStyleGroup:'player'}),buckle=thing('buckle',cape),stone=thing('stone',null,{characterStyleGroup:'npc'}),moss=thing('moss',stone);
 const calls=made.map(()=>0);made.forEach((m,i)=>m.onBeforeDrawObservable.add(()=>calls[i]++));const drawn=()=>{calls.fill(0);const n=since();draw();return [n().kept,n().drawn,...calls];};
 draw();rest();assert.equal(counts.parts,before+2,'stone and moss');kept.update(KEPT.every);draw();assert.deepEqual(drawn(),[1,0,1,1,1,1,0,0],'the land is not drawn, and all that is his is');
 // taken up: his in that very picture, and he may stand as still as he likes; put down again: land after a while, not before
 stone.parent=joints[9];assert.deepEqual(drawn().slice(1),[1,1,1,1,1,1,1],'the land without it');rest();kept.update(KEPT.every);draw();assert.deepEqual(drawn(),[1,0,1,1,1,1,1,1]);
 stone.parent=null;stone.position.set(1,1,0);for(let i=0;i<4;i++)draw();assert.deepEqual(drawn(),[1,0,1,1,1,1,1,1]);for(let i=0;i<KEPT.still+2;i++)draw();rest();kept.update(KEPT.every);draw();assert.deepEqual(drawn(),[1,0,1,1,1,1,0,0]);
 // marked after it was seen: from then on
 stone.metadata={characterStyleGroup:'boss'};draw();rest();kept.update(KEPT.every);draw();assert.deepEqual(drawn(),[1,0,1,1,1,1,1,1]);
 for(const m of made.reverse())m.dispose();paint.dispose();draw();rest();
});

test('her collar lies where she is: she shifts while the lens rests, and every picture has it once, with the numbers of that very picture and in no strip',()=>{
 kept.on=true;kept.strips=3;for(let i=0;i<KEPT.calm+6;i++){kept.update(1/60);draw();}const fur=painted('collar','collar',{characterStyleGroup:'player'}),brooch=painted('brooch');draw();rest();let x=0;const main=mainOf(usual());
 for(let i=0;i<12;i++){
  x+=.01;for(const m of [fur,brooch])m.material.setVector3('at',{x,y:1,z:0,asArray:()=>[x,1,0]});kept.update(1/60);const n=since([...NAMES,'strip']),events=usual().filter(e=>DRAWS.test(e.kind)&&/uniform at"/.test(words(e)));
  assert.deepEqual([n().strip,n().plain],[1,0],'the lens rests');assert.equal(events.length,2);for(const e of events){assert.equal(e.target,main,'in the picture itself');assert.ok(Math.abs(parseFloat(String(JSON.parse(words(e))['uniform at']).split(',')[0].replace(/[^-\d.e]/g,''))-x)<1e-5,'where she is now: '+JSON.parse(words(e))['uniform at']+' for '+x);}
 }
 for(const m of [fur,brooch]){m.material.dispose();m.dispose();}draw();kept.strips=1;draw();rest();
});

test('on the way: what becomes land is drawn over it as ever until every strip has it; a list of the land may be sent anew in every picture, a flock may not',()=>{
 kept.on=true;kept.strips=3;kept.walking=true;const home=camera.target.clone(),step=(before=null)=>{before?.();camera.target.x+=.05;kept.update(1/60);};
 const cart=MeshBuilder.CreateBox('late',{size:.5},scene);cart.material=new StandardMaterial('late paint',scene);cart.alwaysSelectAsActiveMesh=true;cart.position.set(0,1,0);let calls=0;const heard=cart.onBeforeDrawObservable.add(()=>calls++);
 for(let i=0;i<8;i++){step(()=>{cart.position.y+=.01;});draw();}
 // it moves: nobody keeps it, it is drawn once a picture
 calls=0;step(()=>{cart.position.y+=.01;});draw();assert.equal(calls,1);
 // it stands: still people until it has stood for a while; then it is land. In the first pictures it is in the strip that is drawn now, in the gaps of the others, and once more as ever; as soon as all three have it only the strip and the gaps
 const seen_=[];for(let i=0;i<KEPT.still+6;i++){calls=0;step();draw();seen_.push(calls);}
 const first=seen_.findIndex(n=>n>1);assert.ok(first>=KEPT.still-2,'land after '+first+' pictures: '+seen_.join());const most=Math.max(...seen_);
 assert.equal(seen_[first],most);assert.equal(seen_[first+1],most,'the second strip does not have it yet');assert.ok(seen_.slice(first+2).every(n=>n<most),seen_.join());
 cart.onBeforeDrawObservable.remove(heard);cart.material.dispose();cart.dispose();
 // sent in every picture: grass stays land, a flock is none from the first stroke on
 const rows=()=>{const r=new Float32Array(32);for(let k=0;k<2;k++)Matrix.Translation(k,2,0).copyToArray(r,k*16);return r;},list=(name,r=rows())=>{const m=MeshBuilder.CreateBox(name,{size:.2},scene);m.material=yard.floor.material;m.thinInstanceSetBuffer('matrix',r,16,false);return m;},leaves=list('look-trees-leaves'),flock=list('flock');
 // (land is drawn into the strip and once more where the others are open; who flies once)
 const told=new Map([[leaves,0],[flock,0]]);for(const m of told.keys()){m.alwaysSelectAsActiveMesh=true;m.onBeforeDrawObservable.add(()=>told.set(m,told.get(m)+1));}
 const drawn=before=>{for(const m of told.keys())told.set(m,0);step(before);draw();return [told.get(leaves),told.get(flock)];};for(let i=0;i<4;i++)drawn();assert.deepEqual(drawn(),[2,2]);
 for(let i=0;i<KEPT.stir*2;i++)assert.equal(drawn(()=>leaves.thinInstanceBufferUpdated('matrix'))[0],2,'grass is land however often it is chosen anew: '+i);
 assert.deepEqual(drawn(()=>flock.thinInstanceBufferUpdated('matrix')),[2,1],'the flock flies: from the first stroke on');leaves.dispose();flock.dispose();
 camera.target.copyFrom(home);kept.walking=false;kept.strips=1;draw();rest();
});

test('it works in the picture of a last pass as well, without a target of its own',()=>{
 kept.on=false;const pass=new PostProcess('last','pass',null,null,1,camera,Constants.TEXTURE_BILINEAR_SAMPLINGMODE,engine,false,null,Constants.TEXTURETYPE_UNSIGNED_BYTE);pass.samples=4;for(let i=0;i<4;i++)draw();
 const plain=usual(),main=plain.filter(e=>DRAWS.test(e.kind)).at(-2).target;kept.on=true;rest();kept.update(KEPT.every);const events=usual(),draws=events.filter(e=>DRAWS.test(e.kind)&&e.target===main).map(words);
 assert.equal(draws.filter(isCopy).length,1);same(draws.filter(w=>!isCopy(w)),into(plain,main),'into the same picture');const at=draws.findIndex(isCopy);assert.ok(at>=6,'the land first ('+at+'), then the copy, then the rest');
 assert.equal(kept.pictures.colour.getInternalTexture().width,engine.getRenderWidth());
 // What a chip that draws in small tiles puts into memory and fetches out of it (tile-chip.js), bytes a dot of the picture, without the shadow maps: the land drawn as a whole costs 72 more, a strip a third of that, and the picture itself, wiped before the
 // strip is drawn, is not put away for it.
 const bytes=()=>tiles.picture(draw).filter(v=>v.width!==512).reduce((n,v)=>n+v.fetched+v.stored,0)/(780*360);
 kept.on=false;draw();const usually=bytes();kept.on=true;rest();kept.update(KEPT.every);const fresh=bytes(),putDown=bytes();assert.equal(Math.round(fresh-usually),72);assert.equal(Math.round(putDown-usually),0);
 kept.strips=3;for(let i=0;i<KEPT.calm+6;i++){kept.update(1/60);draw();}kept.update(1/60);assert.equal(Math.round(bytes()-usually),24);kept.strips=1;rest();
 kept.on=false;camera.detachPostProcess(pass);pass.dispose(camera);draw();
});

test('strips: another map, another size, another number of samples, a lost picture: cut anew, and as much is let go as was made',async()=>{
 const calls=yard.ledger.calls,made=kind=>(calls['create'+kind]??0)-(calls['delete'+kind]??0),all=()=>['Texture','Framebuffer','Renderbuffer','Buffer'].map(made),run=(n=14)=>{for(let i=0;i<n;i++){kept.update(1/60);draw();}};
 kept.on=true;kept.strips=3;run();assert.equal(kept.parts,3);const first=kept.pictures.tiles[0].colour,held=all();
 for(let i=0;i<4;i++){kept.mapChanged();assert.equal(kept.pictures.tiles.length,0);run();}assert.notEqual(kept.pictures.tiles[0].colour,first);assert.deepEqual(all(),held,'four maps later as much as before');
 // a storm cuts it in halves, and it is cut in thirds again
 wind=.8;run();assert.equal(kept.parts,2);wind=0;run();assert.equal(kept.parts,3);assert.deepEqual(all(),held);
 // (the stand-in's canvas has one size only; the engine is told another)
 engine._framebufferDimensionsObject={framebufferWidth:390,framebufferHeight:180};run();assert.deepEqual(kept.pictures.tiles.map(t=>[t.x,t.w]),[[0,132],[132,128],[260,130]]);engine._framebufferDimensionsObject=null;run();assert.deepEqual(kept.pictures.tiles.map(t=>[t.x,t.w]),[[0,260],[260,260],[520,260]]);assert.deepEqual(all(),held,'another size and back');
 await yard.lose();run();assert.equal(kept.resting,true);assert.equal(usual().some(e=>/DEAD/.test(JSON.stringify(e))),false,'nothing of before the loss is used');
 kept.strips=1;draw();rest();
});

test('prove falls back to split/keep/f32 handOver ways when combined blit fails, keeps trial targets alive until fence signals, and matches uneven strip widths to piece bounds',async()=>{
 const fresh=await createYard({scenery:4,people:2,frames:10});
 const calls=fresh.ledger.calls,made=kind=>(calls['create'+kind]??0)-(calls['delete'+kind]??0),all=()=>['Texture','Framebuffer','Renderbuffer','Buffer'].map(made);
 const good=new Uint8Array(16*16*4);for(let i=0;i<256;i++){good[i*4+(i%16<8?1:2)]=255;good[i*4+3]=255;}
 const gl=fresh.engine._gl,warn=console.warn;console.warn=()=>{};
 let answer=new Uint8Array(5*1024),done=false;
 gl.getBufferSubData=(_,__,to)=>to.set(answer);gl.clientWaitSync=()=>done?0x911A:0x911B;
 await new Promise(r=>setTimeout(r,30));for(let i=0;i<3;i++)fresh.draw();
 try{
  // Slot 1 ('split') passes while slot 0 ('one') is blank: chip picks split handOver and frees all trial resources only after fence signals
  answer=new Uint8Array(5*1024);answer.set(good,1024);
  const before=all();
  const s=createKept({scene:fresh.scene,engine:fresh.engine,camera:fresh.camera,on:true,ground:()=>0,strips:3,crop:false});
  const afterCreate=all();
  await new Promise(r=>setTimeout(r,30));
  s.update(1/60);assert.equal(s.able,null);
  assert.ok(made('Framebuffer')>afterCreate[1],'trial framebuffers stay alive while PBO readback is in flight');
  done=true;s.update(1/60);
  assert.equal(s.able,true);assert.equal(s.way,'split');assert.equal(s.why,'split');
  assert.deepEqual(all(),afterCreate,'all trial resources freed once fence signals');
  // Running in split mode on an uneven S23-like width (583): all strip textures match piece.many width (196), depth anisotropy is 1, and handOver splits colour/depth blits
  fresh.engine._framebufferDimensionsObject={framebufferWidth:583,framebufferHeight:360};
  for(let i=0;i<KEPT.calm+4;i++){s.update(1/60);fresh.draw();}
  assert.equal(s.resting,true);
  assert.deepEqual(s.pictures.tiles.map(t=>[t.x,t.w,t.texW]),[[0,196,196],[196,192,196],[388,195,196]]);
  for(const t of s.pictures.tiles)assert.equal(t.depth.anisotropicFilteringLevel,1);
  s.update(1/60);
  const blits=fresh.ledger.record(fresh.draw).filter(e=>e.kind==='blitFramebuffer');
  assert.equal(blits.length,2,'split way separates colour and depth blits');
  assert.ok(blits.every(b=>/"0,0,196,360\b/.test(JSON.stringify(b))),'every blit covers full 196x360 attachment bounds');
  fresh.engine._framebufferDimensionsObject=null;s.dispose();
  assert.deepEqual(all(),before,'no leaks after split strips dispose');
  // Slot 4 ('f32') passes: uses DEPTH32F_STENCIL8 and keeps running
  answer=new Uint8Array(5*1024);answer.set(good,4*1024);
  const f=createKept({scene:fresh.scene,engine:fresh.engine,camera:fresh.camera,on:true,ground:()=>0,strips:3,crop:false});
  await new Promise(r=>setTimeout(r,30));f.update(1/60);f.update(1/60);
  assert.equal(f.able,true);assert.equal(f.way,'f32');
  for(let i=0;i<KEPT.calm+4;i++){f.update(1/60);fresh.draw();}
  assert.equal(f.resting,true);f.dispose();
  assert.deepEqual(all(),before,'no leaks after f32 dispose');
 }finally{console.warn=warn;fresh.engine._framebufferDimensionsObject=null;fresh.scene.dispose();fresh.engine.dispose();}
});

test('a lost picture, another size, another map: made anew; thrown away, nothing is left behind',async()=>{
 kept.on=true;rest();const first=kept.pictures.colour;await yard.lose();rest();assert.notEqual(kept.pictures.colour,first);assert.equal(usual().some(e=>/DEAD/.test(JSON.stringify(e))),false,'nothing of before the loss is used');
 const before=kept.pictures.colour;kept.mapChanged();assert.equal(kept.pictures.colour,null);assert.equal(kept.resting,false);rest();assert.notEqual(kept.pictures.colour,before);
 const textures=scene.textures.length,watching=scene.onBeforeDrawPhaseObservable.observers.length;kept.dispose();draw();assert.equal(scene.textures.length,textures);
 assert.equal(scene.onBeforeDrawPhaseObservable.observers.filter(o=>!o._willBeUnregistered).length,watching-1);kept.dispose();
});
