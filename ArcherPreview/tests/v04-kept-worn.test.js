// The kept land and what people wear (src/v03/look/kept-land.js neverLand(), kept-whose.js; 2026-12-30). At rest the land is drawn anew by strips, the oldest two pictures old. The fur and the brooch of Rika's new cape say that they stand still in the middle
// of the map (they are carried to her by the numbers of their shader), so they were taken for land, and her collar lay up to two pictures behind her. Here everything that really hangs on people and beasts is put on them as the game does it,
// and every single mesh of it has to be known as somebody's: her body, both capes with their lines, sheath, straps, sword and shield, her horse with saddle and reins, the wagon's horse, Elena, Joachim with his sword and sheath.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Constants,MeshBuilder} from '@babylonjs/core';
import {neverLand} from '../src/v03/look/kept-land.js';
import {somebodys} from '../src/v03/look/kept-whose.js';
import {chooseCloak,forgetCloak} from '../src/v03/rika-new/cloak.js';
import {createWagonHorse} from '../src/v03/wagon-horse.js';
import {createRidingSaddle} from '../src/v03/riding-saddle.js';
import {createRidingReins} from '../src/v03/riding-reins.js';
import {createPartySword} from '../src/v03/party/party-sword.js';
import {createWarriorScabbard} from '../src/v03/warrior-scabbard.js';
import {readBinaryMapContainer} from '../src/map-container.js';
import {decoders} from './helpers/cast-rig.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';
import {partyStage} from './helpers/party-stage.js';

const SHEATH=new URL('../src/v03/models/props/warrior-scabbard-v2.glb',import.meta.url),pause=ms=>new Promise(done=>setTimeout(done,ms));
// Whatever has a shape, but for the patterns that are only copied from and never shown (the sheath's file).
const drawn=scene=>scene.meshes.filter(m=>m.getTotalVertices()>0&&!(m.name==='Rika_Scabbard'&&!m.isEnabled()));
// Everything in the scene is somebody's: whatever is not known as such would be kept.
function all(t,scene,what,want){
 const list=drawn(scene),lost=list.filter(m=>!neverLand(m)).map(m=>m.name+' < '+(m.parent?.name??'-')),names=list.map(m=>m.name);assert.deepEqual(lost,[],what+': would be kept as land');
 for(const name of want)assert.ok(names.some(n=>name instanceof RegExp?name.test(n):n===name),what+': '+name+' is there ('+[...new Set(names)].join(', ')+')');
 // (those that nothing but their hanging on somebody gives away)
 const still=list.filter(m=>!m.skeleton&&!m.morphTargetManager&&!m.getVertexBuffer('position').isUpdatable()&&somebodys(m));t.diagnostic(`${what}: ${list.length} meshes, ${still.length} of them without bones and with a shape that stays: ${[...new Set(still.map(m=>m.name))].join(', ')}`);return still;
}

test('Rika with either cape, her sheath, its straps, sword and shield; her horse with saddle and reins; the horse before the wagon',async t=>{
 forgetCloak();const st=newRikaStage(),{scene}=st;t.after(()=>{forgetCloak();st.release();});const p=await newRikaPlayer(st,{newRika:true});
 for(const [id,want] of [['fur',['rika-fur-cape','rika-cape-fur','rika-cape-hare','rika-cape-chain','rika-cape-ink','rika-cape-fur-ink','rika-cape-hare-ink','rika-cape-chain-ink','rika-cape-edge-ink']],['purple',[/cape|cloak/i]]]){
  chooseCloak(id);for(let i=0;i<600&&!(p.played.rika.cloak.ready&&p.played.rika.cloak.worn===id);i++){newRikaStep(st,[p]);await pause(10);}assert.equal(p.played.rika.cloak.worn,id);for(let i=0;i<20;i++)newRikaStep(st,[p]);
  all(t,scene,'Rika in the '+id+' cape',[...want,'rika-sheath','Golden_Oathblade','Bunnyguard_Shield',/strap/i,/skirt-lining/,/skirt-panel/]);
 }
 // the cape says of itself that it lies still in the middle of the map
 chooseCloak('fur');for(let i=0;i<600&&!(p.played.rika.cloak.ready&&p.played.rika.cloak.worn==='fur');i++){newRikaStep(st,[p]);await pause(10);}const fur=scene.getMeshByName('rika-cape-fur'),told=()=>fur.computeWorldMatrix(true).m.slice(12,15).join();const before=told(),ring=[...p.played.rika.cloak.cape.made.trim.ring.slice(0,3)];p.move.y=1;for(let i=0;i<40;i++)newRikaStep(st,[p]);p.move.y=0;
 const now=p.played.rika.cloak.cape.made.trim.ring;assert.equal(told(),before,'its node has not gone');assert.ok(Math.hypot(now[0]-ring[0],now[2]-ring[2])>1,'but she has, and her fur with her');
 await decoders();const file=readFileSync(new URL('../src/v03/models/wagon-horse-rig.glb',import.meta.url));t.mock.method(globalThis,'fetch',async()=>new Response(file));t.mock.method(console,'warn',()=>{});
 const horse=createWagonHorse({scene,wagon:{x:0,z:0,yaw:0,exact:true},mounted:true});assert.ok(await horse.ready);const saddle=createRidingSaddle(horse.root);const reins=createRidingReins(horse.root,p.actor,saddle.material);assert.ok(reins,'reins');
 const other=createWagonHorse({scene,wagon:{x:4,z:0,yaw:0},signal:new AbortController().signal});assert.ok(await other.ready);all(t,scene,'Rika and two horses',['wagon_horse','v03-riding-saddle','v03-riding-reins','v03-wagon-reins','harness']);
 // whatever anybody hangs on them later, without saying whose it is
 const flask=MeshBuilder.CreateBox('flask',{size:.1},scene);assert.equal(neverLand(flask),false,'nobody\'s yet');for(const at of [p.played.rika.joint('Hips'),p.sword,p.actor,saddle,horse.root]){flask.parent=at;assert.equal(neverLand(flask),true,at.name);}flask.dispose();
 other.dispose?.();horse.dispose?.();p.dispose();
});

test('Elena and Joachim with what they carry: his sword at his hip, in his hand and laid down beside him, sheath and straps',async t=>{
 let sword=null;const stage=await partyStage(t,{options:{sword:made=>sword=createPartySword(made)}}),{scene,party,frame,battle,hero,world}=stage;battle.encounters=[];battle.combatCount=0;
 const scabbard=world.warriorScabbard=createWarriorScabbard({scene,actor:hero.root,nodes:hero.nodes,sword:hero.nodes.find(n=>n.name==='Golden_Oathblade'),initialMode:'noncombat',loadModel:()=>readBinaryMapContainer(scene,readFileSync(SHEATH),'',{skipMaterials:true,fileName:'s.glb'})});assert.ok(await scabbard.ready);
 
 // (main.js loadCharacter() marks all that is hers before anybody copies it: applyCharacterSurfaceStyle)
 const blade=hero.nodes.find(n=>n.name==='Golden_Oathblade');blade.metadata={...blade.metadata,characterStyleGroup:'player'};
 party.set({members:['elena','joachim'],active:'elena'});assert.equal(await party.prepare(),true);for(let i=0;i<30;i++)frame();assert.ok(sword?.blade,'he has a sword of his own');
 const belongs=what=>all(t,scene,'the two of chapter 2, '+what,['party-blade',/^party-(scabbard|belt)/,/tripo_/]);belongs('at his hip');sword.put('hand');for(let i=0;i<5;i++)frame();belongs('in his hand');sword.lay({x:1,y:0,z:1,yaw:.4});belongs('laid beside him');
});

test('painted as people are and nobody\'s: the inn\'s sign and the cherry trees are land; the houses\' ink goes with the houses',t=>{
 const st=newRikaStage(),{scene}=st;t.after(()=>st.release());const sign=MeshBuilder.CreateBox('inn-sign',{size:1},scene);sign.metadata={characterStyleGroup:'npc'};assert.equal(neverLand(sign),false);
 const cart=MeshBuilder.CreateBox('cart',{size:1},scene);assert.equal(neverLand(cart),false);cart.metadata={characterStyleGroup:'boss'};assert.equal(neverLand(cart),true);
 // (what has the houses' ink is land with them: were it not, nothing could be kept while it is in the picture)
 cart.material={stencil:{enabled:true,funcRef:4,func:Constants.ALWAYS},getClassName:()=>'PBRMaterial'};assert.equal(neverLand(cart),false);cart.material=null;
});
