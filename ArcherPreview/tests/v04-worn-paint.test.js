// The old model's sword and shield (31 December 2026). With the new Rika their paintings are not read in with the model any more; equipment.js asks for them when one of the two is worn. But there are others who carry that sword: her double whom Elena
// meets in chapter 2 had pommel, grip, guard and blade in one flat grey, on the public site too. Whoever shows it asks for its painting before it is seen, and what is worn is there before a cover goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshBuilder,NullEngine,PBRMaterial,Scene,Texture} from '@babylonjs/core';
import {WarriorEquipment} from '../src/equipment.js';
import {GEAR_FILES,POINT,paintGear} from '../src/v03/rika-new/old-skin.js';
import {createPartyFencer} from '../src/v03/party/party-fencer.js';
import {loadWarriorContainer,warriorConfig} from './helpers/warrior-rig.js';
import {newRikaFiles,newRikaStage} from './helpers/new-rika-stage.js';

const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8'),pause=ms=>new Promise(done=>setTimeout(done,ms)),shown=texture=>String(texture?.url??texture?.name??'').split('/').at(-1),is=(texture,slot)=>GEAR_FILES[slot].includes(shown(texture));
// The two pieces with one grey point each, as the bare model has them.
function pieces(scene){const make=(name,label)=>{const mesh=MeshBuilder.CreateBox(name,{},scene),material=new PBRMaterial(label,scene);material.emissiveTexture=new Texture(POINT,scene);mesh.material=material;return mesh;};
 const sword=make('Golden_Oathblade','blade'),shield=make('Bunnyguard_Shield','board');return {sword,shield,container:{meshes:[sword,shield],materials:[sword.material,shield.material],textures:[sword.material.emissiveTexture,shield.material.emissiveTexture]}};}
const stage=t=>{const engine=new NullEngine(),scene=new Scene(engine);t.after(()=>{scene.dispose();engine.dispose();});return scene;};

test('the Rika whom Elena meets in chapter 2 carries the painted sword from her first picture on',async t=>{
 const st=newRikaStage(),{scene}=st,was=globalThis.fetch;t.after(()=>{globalThis.fetch=was;st.release();});await newRikaFiles();let bare=null;
 // Her bones lie packed in the game (files/old-bones.json); the model that is read from them has a grey point for each of the paintings.
 globalThis.fetch=async address=>/old-bones[^/]*\.json/.test(String(address))?{ok:true,text:async()=>read('v03/rika-new/files/old-bones.json')}:{ok:false,status:404};
 const load=async text=>{bare=JSON.parse(String(text).slice(5));const container=await loadWarriorContainer(scene);for(const mesh of container.meshes)if(/^(Golden_Oathblade|Bunnyguard_Shield)$/.test(mesh.name)){mesh.material.emissiveTexture=new Texture(POINT,scene);container.textures.push(mesh.material.emissiveTexture);}return container;};
 const world={scene,mapId:'witch-cave',camera:scene.activeCamera,terrain:{heightAt:()=>0},shadows:{addShadowCaster(){},removeShadowCaster(){}},lighting:{registerMeshes(){}}};
 const she=await createPartyFencer({scene,world,visible:true,base:'http://game.test/assets/',load,fetchJson:async()=>warriorConfig()});t.after(()=>she?.dispose());
 assert.ok(bare?.images.some(image=>image.name==='Golden_Oathblade_Albedo'&&image.uri===POINT),'the model came without the painting');assert.ok(she?.double??she?.asset,'she is there');
 const blade=she.sword;assert.ok(is(blade.material.emissiveTexture,'sword'),'her sword shows '+shown(blade.material.emissiveTexture));
 assert.equal(she.asset.meshes.find(mesh=>/Bunnyguard_Shield$/.test(mesh.name)).isEnabled(),false,'the shield is not on her: nobody asks for its painting');
});

test('a painting is given once, belongs to the model, and one that does not come keeps nobody away',async t=>{
 const scene=stage(t),{sword,shield,container}=pieces(scene),config=warriorConfig(),grey=sword.material.emissiveTexture;
 assert.equal(await paintGear({scene,container,config,base:'http://game.test/assets/'}),1);assert.ok(is(sword.material.emissiveTexture,'sword'));assert.equal(shield.material.emissiveTexture.url??shield.material.emissiveTexture.name,POINT);
 assert.ok(container.textures.includes(sword.material.emissiveTexture)&&!container.textures.includes(grey),'it goes with the other pictures of the model');
 const later=pieces(scene),warn=console.warn,said=[];console.warn=(...a)=>said.push(a.join(' '));
 try{assert.equal(await paintGear({scene,container:later.container,config:{...config,resources:[]},base:'http://game.test/assets/'}),0,'another model than was thought');
  // (an engine that draws nothing has every picture at once: here the paintings stay away, with an error or without a word)
  const engine=scene.getEngine(),create=engine.createTexture,away=fails=>{engine.createTexture=function(...a){if(!/\.(ktx2|webp)$/.test(String(a[0])))return create.apply(this,a);const onError=a[6];a[5]=null;const texture=create.apply(this,a);texture.isReady=false;if(fails)setTimeout(()=>onError?.('gone',new Error('gone')));return texture;};};away(true);
  assert.equal(await paintGear({scene,container:later.container,config,base:'http://broken.test/assets/'}),0);assert.match(said.join(),/painting unavailable sword/);
  away(false);const from=performance.now();assert.equal(await paintGear({scene,container:later.container,config,base:'http://silent.test/assets/',longest:60}),0);assert.ok(performance.now()-from<1500,'it is not waited for for ever');
 }finally{console.warn=warn;delete scene.getEngine().createTexture;}
});

test('what is worn is waited for: the painting of the standard sword and of the shield, the shape of another sword; what is not worn is not asked for',async t=>{
 const scene=stage(t),{container,sword,shield}=pieces(scene),asked=[],give={},reader=slot=>(old,put)=>new Promise(done=>{asked.push(slot);give[slot]=()=>{put(new Texture('http://game.test/'+slot+'.ktx2',scene));done(true);};});
 let shape;const own=new PBRMaterial('own',scene),other=MeshBuilder.CreateBox('other',{size:.5},scene);own.albedoTexture=new Texture('http://game.test/own.webp',scene);other.material=own;
 const e=new WarriorEquipment(container,{sword:'original',shield:'original'},{later:{sword:reader('sword'),shield:reader('shield')},loadModel:()=>new Promise(done=>{shape=()=>done({meshes:[other],textures:[],dispose(){}});})}),over=async()=>{let done=false;void e.whole().then(()=>{done=true;});await pause(5);return done;};
 assert.equal(await over(),true,'nothing has been put on yet');assert.deepEqual(asked,[]);
 e.selectTrophy('soldier-sword');assert.equal(await over(),false,'its shape is on the way');shape();assert.equal(await over(),true);assert.deepEqual(asked,[],'it has a painting of its own');assert.equal(sword.isVisible,true);
 e.selectTrophy('original');assert.equal(await over(),false);assert.equal(sword.isVisible,false,'not in grey');give.sword();assert.equal(await over(),true);assert.equal(sword.isVisible,true);
 e.select('shield','original');assert.equal(await over(),false);give.shield();assert.equal(await over(),true);assert.equal(shield.isVisible,true);assert.deepEqual(asked,['sword','shield']);e.dispose();
 const slow=pieces(scene),never=new WarriorEquipment(slow.container,{sword:'original',shield:'original'},{later:{sword:()=>new Promise(()=>{})}}),from=performance.now();never.selectTrophy('original');await never.whole(60);assert.ok(performance.now()-from<1500);never.dispose();
});

test('every cover waits for it: the load, a record that is opened, Joachim with the copy in his hand, the shadow of ink',async()=>{
 const main=read('main.js'),put=main.indexOf('townServices?.putOn?.();'),finish=main.indexOf('const finish=()=>Promise.all([');assert.ok(put>main.indexOf('equipment = new WarriorEquipment(')&&put<finish&&finish-put<80,'what the record has is put on before anybody waits');
 assert.match(main.slice(finish,finish+200),/equipment\?\.whole\?\.\(\)/);assert.match(main,/wornReady:\(\)=>equipment\?\.whole\?\.\(\)/);
 const boot=read('v03/boot.js'),enter=boot.slice(boot.indexOf('async function enterPlay('),boot.indexOf('function warmFoes(')<boot.indexOf('async function enterPlay(')?boot.indexOf('async function sceneUp('):undefined),shown=enter.indexOf("screen('play')"),waits=enter.indexOf('await api.wornReady?.();'),goes=enter.indexOf('covered=false;release?.();');assert.ok(shown>0&&waits>shown&&goes>waits);
 const ink=read('v03/village-doppelganger.js');assert.ok(ink.indexOf('anew.paintGear({')>ink.indexOf('await anew.bare(modelUrl)')&&ink.indexOf('await painted;')<ink.indexOf('await ink.prepare('));
 // Whoever makes a model from the packed bones is in this list: a third one has to ask for its painting too.
 const makers=['main.js','v03/village-doppelganger.js','v03/party/party-fencer.js'];const {readdirSync}=await import('node:fs'),all=(folder='')=>readdirSync(new URL('../src/'+folder,import.meta.url),{withFileTypes:true}).flatMap(f=>f.isDirectory()?all(folder+f.name+'/'):f.name.endsWith('.js')?[folder+f.name]:[]);
 assert.deepEqual(all().filter(name=>!/^v03\/rika-new\//.test(name)&&/\.bare\(|bareModel\(/.test(read(name))).sort(),makers.sort());
});

// A party of the two without models. sword: what stands for the copy of the blade (party-sword.js).
async function two({wornReady,sword=()=>null}){
 const {createParty}=await import('../src/v03/party/party.js'),{parseHTML}=await import('linkedom'),{document:doc}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),drawn=[],line={add(f){drawn.push(f);return f;},remove(){}};
 const home={},actor={position:{x:0,y:0,z:0,set(){}},rotation:{y:0},metadata:{},isEnabled:()=>true,getChildMeshes:()=>[],getDescendants:()=>[],computeWorldMatrix(){},absoluteScaling:{x:1}};
 const api={wornReady,world:{warriorScabbard:{swordHomeInfo:home},scene:{isDisposed:false,onBeforeRenderObservable:line},terrain:{heightAt:()=>0},navigation:{segmentClear:()=>true,constrain(){},findFree:p=>p},v03:{}},battle:{encounters:[],combat:{hp:5},playerHp:5,playerMaxHp:5,playerAlive:true},getPlayer:()=>actor,getController:()=>({state:'idle',stamina:100,maxStamina:100}),playerModel:()=>null,forwardYaw:()=>0};
 const party=createParty({api,doc,root:doc.getElementById('app'),strokes:async()=>null,sword,fencer:async()=>null,programs:async()=>{},magic:()=>({update(){},ring(){},pass(){},charge(){},drop(){},reset(){},dispose(){},inspect:()=>null}),bodies:({id})=>({id,ready:false,place:{x:0,y:0,z:0},yaw:0,async load(){this.ready=true;},show(){},play(){},stroke(){},at(){},follow(){},pose(){},attach(){},joint:()=>null,dispose(){}})});
 return {party,draw:()=>{for(const f of drawn)f();}};
}
test('Joachim is not ready before the sword he carries is',async()=>{
 let come;const worn=new Promise(done=>{come=done;}),{party}=await two({wornReady:()=>worn});
 party.set({members:['joachim','elena'],active:'joachim',swap:false,title:true});let ready=false;const job=party.prepare().then(()=>{ready=true;});await pause(20);assert.equal(ready,false,'the curtain of the title would open on a grey blade');come();await job;assert.equal(ready,true);party.dispose();
});
test('another sword is worn since his copy was made: he gets a new one when shape and painting are there',async()=>{
 const made=[];let come=null;const {party,draw}=await two({wornReady:()=>come?new Promise(done=>{const was=come;come=()=>{was?.();done();};}):Promise.resolve(),sword:()=>{const one={stale:false,gone:false,put(){},show(){},saddle(){},lay(){},follow(){},edge(){},dispose(){this.gone=true;}};made.push(one);return one;}});
 party.set({members:['elena','joachim'],active:'elena'});await party.prepare();party.update(1/30,{playing:true,blocked:false,ready:true});draw();assert.equal(made.length,1);for(let i=0;i<5;i++){draw();await pause(1);}assert.equal(made.length,1,'one copy while the sword is the same');
 come=()=>{};made[0].stale=true;draw();draw();await pause(5);assert.equal(made.length,1,'not before it is there');come();await pause(5);assert.equal(made.length,2);assert.equal(made[0].gone,true);draw();await pause(5);assert.equal(made.length,2);party.dispose();
});
