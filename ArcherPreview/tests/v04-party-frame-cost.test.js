// What the two of chapter 2 ask of a frame: the row of pictures lays the page out once for a newcomer, a recorded cut
// writes joints and makes no lists, two on one horse are seated without building every parent again for each joint, and a
// map that is left holds on to neither of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {setFlagsFromString} from 'node:v8';
import {runInNewContext} from 'node:vm';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core';
import {readStrokes} from '../src/v03/party/party-strokes.js';
import {createPartyMagic} from '../src/v03/party/party-magic.js';
import {bareStage,partyStage,strokeData} from './helpers/party-stage.js';

const WAITS={playing:false,blocked:false,ready:true};

test('a newcomer lights up once, when play goes on, however long the scene before it is',async t=>{
 const {document,party,frame}=await partyStage(t);let laid=0;
 Object.defineProperty(document.defaultView.HTMLElement.prototype,'offsetWidth',{configurable:true,get(){laid++;return 0;}});
 party.set({members:['elena'],active:'elena',soon:['joachim']});assert.equal(await party.prepare(),true);frame();
 party.set({members:['elena','joachim'],active:'elena'});
 for(let i=0;i<120;i++)frame(WAITS);
 assert.equal(laid,0,'the page was laid out while nobody could see the pictures');
 frame();const button=document.querySelector('.v03-party [data-member=joachim]');assert.ok(button.classList.contains('is-new'));assert.equal(laid,1);
 for(let i=0;i<60;i++)frame();assert.equal(laid,1);assert.equal(document.querySelector('.v03-party').hidden,false);
});

test('a recorded cut: the recorded turns on whichever body, and no list made for it',t=>{
 const data=strokeData(),strokes=readStrokes(data),names=[...data.joints,...Object.keys(data.still??{})];
 const body=()=>{const rows=new Map(names.map(name=>[name,{node:{rotationQuaternion:new Quaternion(),position:new Vector3(),markAsDirty(){}}}]));return {joint:name=>rows.get(name)??null};};
 const first=body(),second=body(),cut=strokes.cuts[0],row=data.clips[cut.id],raw=new Int16Array(Uint8Array.from(atob(row.q),c=>c.charCodeAt(0)).buffer);
 for(const one of [first,second]){cut.write(one,.1);strokes.guard(one,.1);}
 // Lists made (map) and walked by an iterator, which is a list's own object each time.
 const {map}=Array.prototype,walk=Array.prototype[Symbol.iterator];let made=0;
 Array.prototype.map=function(...args){made++;return map.apply(this,args);};Array.prototype[Symbol.iterator]=function(){made++;return walk.call(this);};
 try{for(let i=0;i<40;i++){cut.write(i%2?first:second,i/40*cut.seconds);strokes.guard(first,i/30);}}finally{Array.prototype.map=map;Array.prototype[Symbol.iterator]=walk;}
 assert.equal(made,0,`${made} lists and list walks in 80 poses`);
 // Between two recorded frames, both bodies alike.
 const time=(3+.4)/data.fps,q=(frame,k)=>new Quaternion(...[0,1,2,3].map(c=>raw[(frame*data.joints.length+k)*4+c]/32767));cut.write(first,time);cut.write(second,time);
 for(const one of [first,second])for(let k=0;k<data.joints.length;k++){const want=Quaternion.Slerp(q(3,k),q(4,k),time*data.fps-3),got=one.joint(data.joints[k]).node.rotationQuaternion;for(const c of ['x','y','z','w'])assert.ok(Math.abs(want[c]-got[c])<1e-9,data.joints[k]);}
 if(row.hips){const f=time*data.fps-3,p=first.joint('Hips').node.position;['x','y','z'].forEach((axis,c)=>assert.ok(Math.abs(p[axis]-(row.hips[9+c]+(row.hips[12+c]-row.hips[9+c])*f))<1e-9,axis));}
});

test('two on one horse: seated where they sat, with one walk up the joints each',async t=>{
 const {party,frame,world}=await partyStage(t);party.set({members:['elena','joachim'],active:'elena'});assert.equal(await party.prepare(),true);
 world.riding={active:true};for(let i=0;i<30;i++)frame();assert.equal(party.inspect().pillion,true);
 let built=0;const compose=Matrix.ComposeToRef;Matrix.ComposeToRef=(...args)=>{built++;return compose(...args);};t.after(()=>{Matrix.ComposeToRef=compose;});
 // Breath and cloth are asked for by the party, on the finished pose: counted apart.
 const two=['elena','joachim'].map(id=>party.body(id)),live=two.map(body=>body.live);for(const body of two)body.live=()=>{};
 for(let i=0;i<20;i++)frame();
 // 21 today; 49 while each joint on the way built all its parents again.
 assert.ok(built/20<=24,`${built/20} world matrices in a frame`);
 // Breath and the head: once up the spine. The cloth has its own count (v04-cloth-trail).
 const posed=built;two.forEach((body,i)=>{body.live=live[i];body.record.cloth.update=()=>{};});for(let i=0;i<20;i++)frame();Matrix.ComposeToRef=compose;
 assert.ok((built-posed*2)/40<=20,`${(built-posed*2)/40} world matrices a body for breath and look`);
 const at=id=>{const hips=party.body(id).rig.joint('Hips').node;hips.computeWorldMatrix(true);return hips.absolutePosition.asArray();},near=(got,want)=>got.forEach((value,i)=>assert.ok(Math.abs(value-want[i])<1e-5,got.join()));
 near(at('joachim'),[.004703,.856236,-.004318]);near(at('elena'),[.004703,.826236,-.374318]);
});

test('her light keeps its one program between two visits',async t=>{
 const {scene}=bareStage(t),asked=[];
 const visit=async()=>{const magic=createPartyMagic({scene,prepare:async(asset,options)=>{asked.push(options.keepPrograms);}});await magic.preparation;magic.dispose();};
 await visit();await visit();assert.deepEqual(asked,[true,true]);
});

test('the map is left while he lies there: neither he nor the foe struck last is held',async t=>{
 setFlagsFromString('--expose_gc');const gc=runInNewContext('gc'),settled=async()=>{for(let i=0;i<4;i++){await new Promise(resolve=>setTimeout(resolve,0));gc();}};
 const {party,frame,battle,scene}=await partyStage(t);
 const seen=await (async()=>{
  // First beside her in a fight, then gone: he lies where he fell.
  party.set({members:['elena','joachim'],active:'elena'});assert.equal(await party.prepare(),true);
  const foe={...battle.encounters[0]};battle.encounters=[foe];for(let i=0;i<600;i++)frame();assert.equal(party.inspect().fencing,true);
  party.set({members:['elena'],active:'elena',ghost:'joachim',ghostAt:{x:1,z:1,yaw:0}});for(let i=0;i<5;i++)frame();
  const body=party.body('joachim');assert.equal(body.shown,true);return {body:new WeakRef(body),foe:new WeakRef(foe)};
 })();
 battle.encounters=[];party.leave();party.set(null);scene.onBeforeRenderObservable.notifyObservers(scene);await settled();
 assert.equal(seen.body.deref(),undefined,'his body');assert.equal(seen.foe.deref(),undefined,'the foe');
});
