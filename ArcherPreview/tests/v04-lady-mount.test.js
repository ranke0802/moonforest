// User 2026-12-26: "엘레나 치마 말 탔을때 예전에 잘 만들어놨는데 왜 다시 말 뚫고 들어감?", "자연스럽게 치마 말려올라가며 허벅지 보여도 됨". On the way up and down neither the horse nor her
// own legs come through her skirt, seen from forty-eight sides at every other picture; alone and behind Joachim. Leg under the hem may show, as it does in the saddle, and is told apart from leg
// that has cloth in it (helpers/skirt-pierce.js). As it was in e8a80e80: 568 square centimetres of horse and 181 of leg alone, 1080 and 121 behind him. And no longer or shorter than it was.
// The Fallen Saint wears a gown of her own, which hangs on her legs: of her no thigh is seen (helpers/bare-leg.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {RawTexture,TransformNode} from '@babylonjs/core';
import {GLTFLoader} from '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import {createRidingHorse} from '../src/v03/riding-horse.js';
import {loadRideCloth,readRideCloth} from '../src/v03/ride-cloth.js';
import {MOUNT} from '../src/v03/party/party-mount.js';
import {partyStage} from './helpers/party-stage.js';
import {bareLeg} from './helpers/bare-leg.js';
import {skirtPierce} from './helpers/skirt-pierce.js';

const DT=1/30,drawn=mesh=>mesh.getTotalVertices?.()&&mesh.isEnabled()&&!/silhouette|outline/i.test(mesh.name)&&!mesh.metadata?.moonforestOutline;
for(const [members,dark] of [[['elena'],false],[['elena','joachim'],false],[['elena'],true]])test((dark?'the Fallen Saint':members.length>1?'behind him':'alone')+': on and off the horse nothing comes through her skirt',async t=>{
 t.mock.method(globalThis,'fetch',async url=>{const name=String(url);if(/wagon-horse-rig/.test(name))return new Response(readFileSync(new URL('../src/v03/models/wagon-horse-rig.glb',import.meta.url)));if(name.startsWith('file:'))return new Response(readFileSync(new URL(name)));throw new Error('no '+name);});
 t.mock.method(GLTFLoader.prototype,'_loadTextureAsync',function(_c,_t,assign){const image=RawTexture.CreateRGBATexture(new Uint8Array([75,46,33,255]),1,1,this.babylonScene,false,false);image.getInternalTexture().isReady=true;assign(image);return Promise.resolve(image);});
 assert.ok(await loadRideCloth());const s=await partyStage(t,{battle:{combatCount:0,encounters:[]}}),{engine,scene,party}=s,actor=s.hero.root;party.set({members,active:members.at(-1),dark});await party.prepare();
 // Her skirt on the horse is written into the vertex buffer alone (ride-cloth.js): a NullEngine keeps no such thing.
 const laid=new Map();engine.updateDynamicVertexBuffer=(buffer,data)=>{for(const mesh of scene.meshes)if(mesh.getVertexBuffer?.('position')?.getBuffer()===buffer){if(!laid.has(mesh)){const read=mesh.getVerticesData.bind(mesh);mesh.getVerticesData=(kind,...more)=>kind==='position'?laid.get(mesh):read(kind,...more);}laid.set(mesh,data);}};
 engine.getDeltaTime=()=>1000*DT;scene.useConstantAnimationDeltaTime=true;if(!actor.metadata?.saddleOffset){const lift=new TransformNode('saddle offset',scene);for(const child of actor.getChildren())child.parent=lift;lift.parent=actor;actor.metadata={...actor.metadata,saddleOffset:lift};}
 const {document}=parseHTML('<html><head></head><body><main id="app"><div class="top-actions"></div><button id="attack-button"></button></main></body></html>'),ride=s.world.riding=createRidingHorse({world:s.world,root:document.querySelector('main'),storage:{getItem:()=>'1',setItem(){},removeItem(){}},player:()=>actor,partner:()=>party.mountCrew(),ridingAllowed:()=>true,tell(){},forwardYaw:()=>0});t.after(()=>ride.dispose());
 // In the game's own order: the horse, then the two on it (main.js, boot.js).
 const frame=()=>{s.hero.animator.update(DT);ride.afterMove({state:'idle',loop:true},0,DT);party.update(DT,{playing:true,blocked:false,ready:true});scene.render();engine.endFrame?.();},body=party.body('elena'),asset=body.record.encounter.asset,bare=dark?bareLeg(asset):null,press=()=>document.querySelector('.v03-ride-toggle').onclick(),node=name=>{const n=body.rig.joint(name).node;n.computeWorldMatrix(true);return n.absolutePosition;},most={horse:0,leg:0,bare:0,knee:-9},tags={};let frames=0,pierce=null;
 if(!dark){const file=readFileSync(new URL('../src/v03/models/ride-skirt.bin',import.meta.url)),{total,index}=readRideCloth(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));pierce=skirtPierce({mesh:asset.meshes.find(mesh=>mesh.getTotalVertices?.()===total&&!/silhouette|outline/i.test(mesh.name)),skirt:index,joint:name=>body.rig.joint(name).node});}
 const note=(what,value,tag)=>{if(value>most[what]){most[what]=value;tags[what]=tag;}};
 const look=tag=>{const centre=node('Hips'),horse=ride.root.getChildMeshes().filter(drawn),others=[...asset.meshes,...members.length>1?party.body('joachim').record.encounter.asset.meshes:[]].filter(drawn);frames++;note('knee',Math.max(node('LeftLeg').y,node('RightLeg').y)-centre.y,tag);
  if(dark){const now=bare([...horse,...others],centre);note('bare',now.most,tag+' from '+now.side);return now;}
  const now=pierce({horse:horse.filter(mesh=>mesh.name==='wagon_horse'),saddle:horse.filter(mesh=>/riding-saddle/.test(mesh.name)),others,centre});note('horse',now.horse,tag+' from '+now.at.horse);note('leg',now.leg,tag+' from '+now.at.leg);return now;};
 ride.updateAvailability();for(let i=0;i<10;i++)frame();await press();for(let i=0;i<900&&ride.phase!=='mounting';i++){frame();await new Promise(resolve=>setImmediate(resolve));}
 let k=0,up=0;while(ride.phase==='mounting'&&up<200){frame();up++;if(k++%2===0)look('up '+(up*DT).toFixed(2));}for(let i=0;i<10;i++)frame();const seated=look('seated');
 await press();let down=0;while(ride.phase==='dismounting'&&down<200){frame();down++;if(k++%2===0)look('down '+(down*DT).toFixed(2));}
 t.diagnostic(`${frames} pictures, up ${(up*DT).toFixed(2)} s, down ${(down*DT).toFixed(2)} s, most `+JSON.stringify(most)+JSON.stringify(tags));
 assert.ok(frames>30);if(members.length<2){assert.ok(Math.abs(up*DT-MOUNT.up)<.1,'up '+up*DT);assert.ok(Math.abs(down*DT-MOUNT.down)<.25,'down '+down*DT);}
 // The leg goes round low, bent: no knee at her waist as when it was swung over the croup.
 assert.ok(most.knee<.12,`a knee ${most.knee.toFixed(2)} m over her hips, ${tags.knee}`);
 if(dark){assert.ok(most.bare<2,`${most.bare.toFixed(0)} cm2 of thigh, ${tags.bare}`);return;}
 assert.ok(seated.horse<3&&seated.leg<3,`in the saddle: ${seated.horse.toFixed(0)} cm2 of horse, ${seated.leg.toFixed(0)} of leg`);
 // What is left is the edge of cloth between her and the horse's flank, seen along it.
 assert.ok(most.horse<(members.length>1?15:65),`${most.horse.toFixed(0)} cm2 of horse through the skirt, ${tags.horse}`);assert.ok(most.leg<15,`${most.leg.toFixed(0)} cm2 of leg through the skirt, ${tags.leg}`);
});
