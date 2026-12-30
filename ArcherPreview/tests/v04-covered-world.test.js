// Under a painting that fills the screen the world goes on but is not drawn (src/covered-world.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,Animation,DirectionalLight,MeshBuilder,NullEngine,ParticleSystem,Scene,ShadowGenerator,Texture,Vector3} from '@babylonjs/core';
import {parseHTML} from 'linkedom';
import {COVER_EVERY,COVER_LOOK_MS,coverCounts,coversCanvas,createCoveredWorld,pictureLeftOut} from '../src/covered-world.js';
import {installLateClear} from '../src/late-clear.js';
import {setFast} from '../src/fast-switch.js';

const BOX={left:0,top:0,right:780,bottom:360,width:780,height:360};
function page(){
 const {document,window}=parseHTML('<html><body><div id="app"><canvas></canvas><section class="v03-dialogue"><img class="v03-dialogue-portrait"><div class="v03-dialogue-box"></div></section></div></body></html>');
 const layer=document.querySelector('.v03-dialogue'),art=document.querySelector('.v03-dialogue-portrait'),canvas=document.querySelector('canvas');layer.hidden=true;art.hidden=true;
 const look={opacity:'1',box:BOX,ground:'rgb(5, 4, 8)',moving:false};let watched=[],clock=0;
 layer.getBoundingClientRect=()=>look.box;canvas.getBoundingClientRect=()=>BOX;layer.getAnimations=()=>look.moving?[{playState:'running'}]:[{playState:'finished'}];
 // The ground is there only while a painting is up (v03.css :has()).
 const view={performance:{now:()=>clock},getComputedStyle:node=>({display:node.hidden?'none':'block',visibility:'visible',opacity:node===layer?look.opacity:'1',backgroundColor:node===layer&&!art.hidden&&art.classList.contains('is-journal')?look.ground:'rgba(0, 0, 0, 0)',filter:'none',clipPath:'none',maskImage:'none',mixBlendMode:'normal'})};
 class Watcher{constructor(f){this.f=f;watched.push(this)}observe(){this.on=true}disconnect(){this.on=false}}
 return {document,layer,art,canvas,look,view,Watcher,told:()=>{for(const w of watched)if(w.on)w.f([]);},pass:ms=>{clock+=ms;},
  paint(){document.documentElement.dataset.v03Talk='';layer.hidden=false;art.hidden=false;art.classList.add('is-journal','is-in');},talk(){document.documentElement.dataset.v03Talk='';layer.hidden=false;}};
}
function world(){
 const engine=new NullEngine({renderWidth:780,renderHeight:360,textureSize:64,deterministicLockstep:false,lockstepMaxSteps:1}),scene=new Scene(engine);const camera=new ArcRotateCamera('eye',1,1.1,9,new Vector3(0,1,0),scene);
 const light=new DirectionalLight('sun',new Vector3(-1,-2,-1),scene),shadows=new ShadowGenerator(64,light),box=MeshBuilder.CreateBox('box',{},scene);shadows.addShadowCaster(box);
 const step=new Animation('go','position.x',60,Animation.ANIMATIONTYPE_FLOAT,Animation.ANIMATIONLOOPMODE_CYCLE);step.setKeys([{frame:0,value:0},{frame:600,value:10}]);box.animations=[step];scene.useConstantAnimationDeltaTime=true;scene.beginAnimation(box,0,600,true);
 const sparks=new ParticleSystem('sparks',50,scene);sparks.particleTexture=new Texture('data:x',scene);sparks.isReady=()=>true;sparks.emitter=new Vector3(0,1,0);sparks.emitRate=60;sparks.minLifeTime=sparks.maxLifeTime=.4;sparks.minEmitPower=sparks.maxEmitPower=1;sparks.start();
 installLateClear(scene);let drawn=0,wiped=0,shadow=0,seen=0;scene.onAfterDrawPhaseObservable.add(()=>{drawn++;});scene.onAfterRenderObservable.add(()=>{seen+=pictureLeftOut(scene)?1:0;});
 const clear=engine.clear.bind(engine);engine.clear=(...a)=>{if(!engine._currentRenderTarget)wiped++;return clear(...a);};shadows.getShadowMap().onBeforeBindObservable.add(()=>{shadow++;});
 return {engine,scene,camera,light,shadows,box,sparks,count:()=>({drawn,wiped,shadow,seen}),reset(){drawn=wiped=shadow=seen=0;}};
}
const frame=(w,c,p,ms=22)=>{p.pass(ms);w.engine.beginFrame();c.render(w.scene,true);w.engine.endFrame();};
const start=(p,extra={})=>createCoveredWorld({doc:p.document,canvas:p.canvas,view:p.view,Watcher:p.Watcher,...extra});

test('only what lies over the whole canvas, whole and still, covers it',()=>{
 const p=page(),yes=()=>coversCanvas(p.layer,p.canvas,p.view.getComputedStyle);p.paint();assert.equal(yes(),true);
 for(const [key,value] of [['opacity','0.99'],['ground','rgba(5, 4, 8, 0.9)'],['moving',true],['box',{...BOX,right:700}]]){const was=p.look[key];p.look[key]=value;assert.equal(yes(),false,key);p.look[key]=was;}
 p.art.classList.remove('is-journal');assert.equal(yes(),false,'a face beside the words covers nothing');p.art.classList.add('is-journal');
 const styled=extra=>coversCanvas(p.layer,p.canvas,node=>({...p.view.getComputedStyle(node),...(node===p.layer?extra:{})}));
 assert.equal(styled({maskImage:'linear-gradient(#000,#0000)'}),false);assert.equal(styled({mixBlendMode:'screen'}),false);assert.equal(styled({visibility:'hidden'}),false);assert.equal(coversCanvas(p.layer,p.canvas,node=>({...p.view.getComputedStyle(node),...(node.id==='app'?{opacity:'.5'}:{})})),false,'its parent is half gone');
});

test('the world goes on and is not drawn; one frame of eight is; it is back at once',()=>{
 const p=page(),w=world(),order=[],c=start(p,{redraw:draw=>{order.push('before');draw();order.push('after');}});for(let i=0;i<5;i++)frame(w,c,p);assert.equal(w.count().drawn,5);
 p.talk();for(let i=0;i<5;i++)frame(w,c,p);assert.equal(w.count().drawn,10,'a talk in the world is seen');assert.equal(c.covered,false);
 p.paint();p.told();w.reset();const x=w.box.position.x;for(let i=0;i<COVER_EVERY*4;i++)frame(w,c,p);
 assert.equal(c.covered,true);assert.deepEqual(w.count(),{drawn:4,wiped:4,shadow:4,seen:COVER_EVERY*4-4},'an unseen frame touches neither the canvas nor the shadow map, and what was left out is not made up for');assert.ok(w.box.position.x>x,'he walks on');
 // A line changes while the painting stays: nothing is drawn for it.
 frame(w,c,p);frame(w,c,p);p.layer.classList.add('is-written');w.reset();p.told();assert.equal(w.count().drawn,0);assert.equal(c.covered,true);
 // The guard has put the camera back after the frame; the picture that is owed is the one with the guard's camera.
 const guard=w.camera.radius;w.camera.radius=30;let from=null;const look=w.scene.onBeforeDrawPhaseObservable.add(()=>{from=w.camera.radius;});
 p.art.hidden=true;p.told();assert.equal(w.count().drawn,1,'drawn at once');assert.equal(w.count().shadow,1);assert.equal(from,guard);assert.equal(w.camera.radius,30);assert.deepEqual(order,['before','after']);assert.equal(c.covered,false);w.scene.onBeforeDrawPhaseObservable.remove(look);w.camera.radius=guard;
 w.reset();for(let i=0;i<4;i++)frame(w,c,p);assert.equal(w.count().drawn,4);p.told();assert.equal(w.count().drawn,4,'nothing is owed any more');w.scene.dispose();w.engine.dispose();
});

test('places, clips and sparks are the same as in a world that was drawn all the time',()=>{
 const run=covered=>{let seed=9;const random=Math.random;Math.random=()=>(seed=seed*16807%2147483647)/2147483647;
  try{const p=page(),w=world(),c=start(p),list=[];p.paint();if(!covered)p.art.classList.remove('is-journal');for(let i=0;i<60;i++){frame(w,c,p);list.push([w.box.position.x,w.box.getAbsolutePosition().x,w.sparks.particles.length,...w.sparks.particles.slice(0,6).flatMap(one=>[one.age,one.position.y])]);}
   const drawn=w.count().drawn;w.scene.dispose();w.engine.dispose();return {list,drawn};}finally{Math.random=random;}};
 const a=run(true),b=run(false);assert.ok(a.drawn<20&&b.drawn===60,a.drawn+' '+b.drawn);assert.deepEqual(a.list,b.list);assert.ok(a.list.at(-1)[2]>5,'there were sparks');
});

test('a painting that comes up softly is waited for, one that begins to go is not believed',()=>{
 const p=page(),w=world(),c=start(p);p.paint();p.look.opacity='.3';p.look.moving=true;for(let i=0;i<20;i++)frame(w,c,p);assert.equal(w.count().drawn,20);p.look.opacity='1';p.look.moving=false;
 for(let i=0;i<2+COVER_LOOK_MS/22+COVER_EVERY;i++)frame(w,c,p);assert.equal(c.covered,true);
 frame(w,c,p);w.reset();p.look.moving=true;p.told();assert.equal(c.covered,false);assert.equal(w.count().drawn,1);w.scene.dispose();w.engine.dispose();
});

test('another window of talk, the switch, and the end',()=>{
 const p=page(),w=world(),c=start(p);p.paint();for(let i=0;i<20;i++)frame(w,c,p);assert.equal(c.covered,true);frame(w,c,p);
 try{setFast('cover',false);w.reset();for(let i=0;i<9;i++)frame(w,c,p);assert.equal(w.count().drawn,9);}finally{setFast('cover',true);}
 const other=p.layer.cloneNode(true);p.layer.remove();p.document.querySelector('#app').append(other);w.reset();frame(w,c,p);assert.equal(c.covered,false,'the old window is gone');assert.equal(w.count().drawn>=1,true);
 c.dispose();w.reset();for(let i=0;i<9;i++)frame(w,c,p);assert.equal(w.count().drawn,9);assert.ok(coverCounts.leftOut>0);w.scene.dispose();w.engine.dispose();
});
