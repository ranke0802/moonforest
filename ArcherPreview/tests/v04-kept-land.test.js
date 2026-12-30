// The land kept while the lens rests (src/v03/look/kept-land.js, a trial: ?reuse=1): a small village on a stand-in graphics context that writes down everything each draw reads. While the land is
// kept only who moves and what is clear is drawn, each with the very numbers of the usual picture; the land itself is drawn anew, with the same numbers, as soon as anything of it or the lens has changed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {PostProcess,Constants,MeshBuilder} from '@babylonjs/core';
import {createYard} from './helpers/ledger-village.js';
// The short way of drawing (draw-lane.js), as the game has it (main.js).
import {laneCounts,setDrawLane} from '../src/draw-lane.js';
import {createKept,KEPT} from '../src/v03/look/kept-land.js';

const DRAWS=/^draw/,words=d=>{const o={...d};delete o.target;return JSON.stringify(o);};
// The draws into one target (the shadow maps have others), as lines that can be compared; the order is that of the picture.
const into=(events,target)=>events.filter(e=>DRAWS.test(e.kind)&&e.target===target).map(words);
const isCopy=line=>/landColour/.test(line),sorted=list=>[...list].sort();
function same(a,b,what){assert.equal(a.length,b.length,what+': as many draws');const x=sorted(a),y=sorted(b);let n=0;for(let i=0;i<x.length;i++)if(x[i]!==y[i])n++;assert.equal(n,0,what+': '+n+' of '+x.length+' draws read other numbers');}
const yard=await createYard({scenery:7,people:3,frames:50}),{scene,engine,camera,ledger,draw}=yard;
const usual=()=>ledger.record(draw),mainOf=events=>events.filter(e=>DRAWS.test(e.kind)).at(-1).target;
const kept=createKept({scene,engine,camera,on:false,ground:()=>0}),{counts}=kept,NAMES=['plain','drawn','kept','lens','piece','time'];
const since=()=>{const was={...counts};return ()=>Object.fromEntries(NAMES.map(k=>[k,counts[k]-was[k]]));};
// The lens rests, and everything that stands is known (a piece that was first drawn later joins later).
const rest=()=>{let quiet=0;for(let i=0;i<120&&quiet<KEPT.still;i++){const was=counts.piece;draw();quiet=kept.resting&&counts.piece===was?quiet+1:0;}assert.equal(kept.resting,true,'the lens rests');};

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

test('it works in the picture of a last pass as well, without a target of its own',()=>{
 kept.on=false;const pass=new PostProcess('last','pass',null,null,1,camera,Constants.TEXTURE_BILINEAR_SAMPLINGMODE,engine,false,null,Constants.TEXTURETYPE_UNSIGNED_BYTE);pass.samples=4;for(let i=0;i<4;i++)draw();
 const plain=usual(),main=plain.filter(e=>DRAWS.test(e.kind)).at(-2).target;kept.on=true;rest();kept.update(KEPT.every);const events=usual(),draws=events.filter(e=>DRAWS.test(e.kind)&&e.target===main).map(words);
 assert.equal(draws.filter(isCopy).length,1);same(draws.filter(w=>!isCopy(w)),into(plain,main),'into the same picture');const at=draws.findIndex(isCopy);assert.ok(at>=6,'the land first ('+at+'), then the copy, then the rest');
 assert.equal(kept.pictures.colour.getInternalTexture().width,engine.getRenderWidth());kept.on=false;camera.detachPostProcess(pass);pass.dispose(camera);draw();
});

test('a lost picture, another size, another map: made anew; thrown away, nothing is left behind',async()=>{
 kept.on=true;rest();const first=kept.pictures.colour;await yard.lose();rest();assert.notEqual(kept.pictures.colour,first);assert.equal(usual().some(e=>/DEAD/.test(JSON.stringify(e))),false,'nothing of before the loss is used');
 const before=kept.pictures.colour;kept.mapChanged();assert.equal(kept.pictures.colour,null);assert.equal(kept.resting,false);rest();assert.notEqual(kept.pictures.colour,before);
 const textures=scene.textures.length,watching=scene.onBeforeDrawPhaseObservable.observers.length;kept.dispose();draw();assert.equal(scene.textures.length,textures);
 assert.equal(scene.onBeforeDrawPhaseObservable.observers.filter(o=>!o._willBeUnregistered).length,watching-1);kept.dispose();
});
