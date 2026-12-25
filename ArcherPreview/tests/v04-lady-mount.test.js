// User 2026-12-26: "치마 속이나 맨다리가 드러나는 것은 이 게임에서 허용하지 않는다". The iron hangs higher than Elena's hips: stepping into it put a knee through her skirt, and the
// leg swung over the croup was bare to the hip (352 square centimetres of thigh on the way up, 215 on the way down). The real horse, saddle, bodies and cloth; alone and behind
// Joachim; up and down; from thirty sides at every other picture. And no longer or shorter than it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {RawTexture,TransformNode} from '@babylonjs/core';
import {GLTFLoader} from '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import {createRidingHorse} from '../src/v03/riding-horse.js';
import {loadRideCloth} from '../src/v03/ride-cloth.js';
import {MOUNT} from '../src/v03/party/party-mount.js';
import {partyStage} from './helpers/party-stage.js';
import {bareLeg} from './helpers/bare-leg.js';

const DT=1/30;
for(const [members,dark] of [[['elena'],false],[['elena','joachim'],false],[['elena'],true]])test((dark?'the Fallen Saint':members.length>1?'behind him':'alone')+': on and off the horse nothing of her thighs is seen from any side',async t=>{
 t.mock.method(globalThis,'fetch',async url=>{const name=String(url);if(/wagon-horse-rig/.test(name))return new Response(readFileSync(new URL('../src/v03/models/wagon-horse-rig.glb',import.meta.url)));if(name.startsWith('file:'))return new Response(readFileSync(new URL(name)));throw new Error('no '+name);});
 t.mock.method(GLTFLoader.prototype,'_loadTextureAsync',function(_c,_t,assign){const image=RawTexture.CreateRGBATexture(new Uint8Array([75,46,33,255]),1,1,this.babylonScene,false,false);image.getInternalTexture().isReady=true;assign(image);return Promise.resolve(image);});
 assert.ok(await loadRideCloth());const s=await partyStage(t,{battle:{combatCount:0,encounters:[]}}),{engine,scene,party}=s,actor=s.hero.root;party.set({members,active:members.at(-1),dark});await party.prepare();
 // Her skirt on the horse is written into the vertex buffer alone (ride-cloth.js): a NullEngine keeps no such thing.
 const laid=new Map();engine.updateDynamicVertexBuffer=(buffer,data)=>{for(const mesh of scene.meshes)if(mesh.getVertexBuffer?.('position')?.getBuffer()===buffer){if(!laid.has(mesh)){const read=mesh.getVerticesData.bind(mesh);mesh.getVerticesData=(kind,...more)=>kind==='position'?laid.get(mesh):read(kind,...more);}laid.set(mesh,data);}};
 engine.getDeltaTime=()=>1000*DT;scene.useConstantAnimationDeltaTime=true;if(!actor.metadata?.saddleOffset){const lift=new TransformNode('saddle offset',scene);for(const child of actor.getChildren())child.parent=lift;lift.parent=actor;actor.metadata={...actor.metadata,saddleOffset:lift};}
 const {document}=parseHTML('<html><head></head><body><main id="app"><div class="top-actions"></div><button id="attack-button"></button></main></body></html>'),ride=s.world.riding=createRidingHorse({world:s.world,root:document.querySelector('main'),storage:{getItem:()=>'1',setItem(){},removeItem(){}},player:()=>actor,partner:()=>party.mountCrew(),ridingAllowed:()=>true,tell(){},forwardYaw:()=>0});t.after(()=>ride.dispose());
 // In the game's own order: the horse, then the two on it (main.js, boot.js).
 const frame=()=>{s.hero.animator.update(DT);ride.afterMove({state:'idle',loop:true},0,DT);party.update(DT,{playing:true,blocked:false,ready:true});scene.render();engine.endFrame?.();},body=party.body('elena'),seen=bareLeg(body.record.encounter.asset),press=()=>document.querySelector('.v03-ride-toggle').onclick(),hips=body.rig.joint('Hips').node;let worst={most:0},frames=0;
 const look=tag=>{hips.computeWorldMatrix(true);const others=[...ride.root.getChildMeshes(),...body.record.encounter.asset.meshes,...members.length>1?party.body('joachim').record.encounter.asset.meshes:[]],now=seen(others,hips.absolutePosition);frames++;if(now.most>worst.most)worst={...now,tag};};
 ride.updateAvailability();for(let i=0;i<10;i++)frame();await press();for(let i=0;i<900&&ride.phase!=='mounting';i++){frame();await new Promise(resolve=>setImmediate(resolve));}
 let k=0,up=0;while(ride.phase==='mounting'&&up<200){frame();up++;if(k++%2===0)look('up '+(up*DT).toFixed(2));}for(let i=0;i<10;i++)frame();look('seated');
 await press();let down=0;while(ride.phase==='dismounting'&&down<200){frame();down++;if(k++%2===0)look('down '+(down*DT).toFixed(2));}
 t.diagnostic(`${frames} pictures from ${30} sides, up ${(up*DT).toFixed(2)} s, down ${(down*DT).toFixed(2)} s, most ${worst.most.toFixed(1)} cm2 ${worst.tag??''} ${worst.side??''}`);
 assert.ok(frames>30);assert.ok(worst.most<2,`${worst.most.toFixed(0)} cm2 of thigh, ${worst.tag}, from ${worst.side}`);if(members.length<2){assert.ok(Math.abs(up*DT-MOUNT.up)<.1,'up '+up*DT);assert.ok(Math.abs(down*DT-MOUNT.down)<.25,'down '+down*DT);}
});
