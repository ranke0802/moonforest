// 2026-11-30 (user): chest and monster drops show the real piece when one exists (swords, shields) and
// the item's picture otherwise (a standing card), not a goblin club or a satchel.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Scene,ArcRotateCamera,Vector3,MeshBuilder,StandardMaterial,HemisphericLight,Mesh,Constants} from '@babylonjs/core';
import {outlineMaterial} from '../src/character-outlines.js';
import {caveFogFallback} from '../src/cave-fog-binding.js';
import {createItemDropView} from '../src/item-drop-view.js';
import {createDropLooks,atlasCell,dropItem,dropTier,tierColor,DROP_ATLAS,DROP_SIZE} from '../src/v03/drop-looks.js';
import {TOWN_ITEMS,itemTier} from '../src/v03/town-items.js';
import {LOOT_RARITIES} from '../src/loot-rarity.js';

const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const drop=(id,item)=>({id,mapId:'village',model:'clue-satchel',rewards:{[item]:1},origin:{x:0,y:0,z:0},position:{x:1,y:0,z:0},effectEnabled:false});

test('the card picture is the bag picture: the atlas cells follow the catalog order of the icon sheet',()=>{
 const css=readFileSync(new URL('../src/v03/town-item-icons.css',import.meta.url),'utf8');
 const re=/data-item-icon="([a-z-]+)"\] \{ --mf-item-x: ([\d.]+)%; --mf-item-y: ([\d.]+)%; \}/g;let m,n=0;
 while((m=re.exec(css))){
  const col=Math.round(parseFloat(m[2])/100*(DROP_ATLAS.columns-1)),row=Math.round(parseFloat(m[3])/100*(DROP_ATLAS.rows-1)),cell=atlasCell(m[1]);
  const w=DROP_ATLAS.columns*DROP_ATLAS.cell,h=DROP_ATLAS.rows*DROP_ATLAS.cell;
  assert.ok(cell.u0>col*DROP_ATLAS.cell/w&&cell.u1<(col+1)*DROP_ATLAS.cell/w,m[1]+' u');
  assert.ok(cell.v1<1-row*DROP_ATLAS.cell/h&&cell.v0>1-(row+1)*DROP_ATLAS.cell/h,m[1]+' v (top row is v=1)');
  n++;
 }
 assert.equal(n,Object.keys(TOWN_ITEMS).filter(id=>!TOWN_ITEMS[id].icon).length,'every item has its cell');
 // Quest finds borrow a picture (town-items.js icon): the same cell as the item they name.
 for(const id of Object.keys(TOWN_ITEMS).filter(id=>TOWN_ITEMS[id].icon))assert.deepEqual(atlasCell(id),atlasCell(TOWN_ITEMS[id].icon),id);
 assert.equal(dropItem({rewards:{'wolf-pelt':2,'wolf-fang':1}}),'wolf-pelt');
});

test('what each drop shows: gear is the real piece, potions and the herb keep their models, the rest are pictures',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 try{
  const looks=createDropLooks(scene,{gear:()=>null}),bare=createDropLooks(scene);
  assert.equal(looks.kind(drop('a','wolf-blade')),'gear');assert.equal(looks.kind(drop('b','oak-shield')),'gear');
  assert.equal(looks.kind(drop('c','wolf-pelt')),'card');assert.equal(looks.kind(drop('d','bear-hide')),'card');
  assert.equal(looks.kind(drop('e','potion')),null,'the potion keeps its vial (it showed well before, 2026-11-30 user)');assert.equal(looks.kind(drop('e2','stamina-tonic')),null);assert.equal(looks.kind(drop('f','leather-coat')),'card','armour has no model of its own');
  assert.equal(looks.kind(drop('g','moon-herb')),null,'the herb model is the herb');assert.equal(looks.kind(drop('h','apple')),null,'outside the catalog: the prop model');
  assert.equal(bare.kind(drop('i','wolf-blade')),'card','no equipment: the picture');
 }finally{engine.dispose();}
});

test('cards and pieces in the drop view: real shape on the ground, picture facing the camera, nothing left after leaving',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine),camera=new ArcRotateCamera('c',0,1,10,Vector3.Zero(),scene);
 caveFogFallback(scene).getInternalTexture().isReady=true;new HemisphericLight('light',Vector3.Up(),scene);
 const world={scene,camera,lighting:{direction:Vector3.Up(),shadowsActive:false,registerMeshes(){}},prefetchResources:async()=>{}};
 let pieces=0,disposedPieces=0,release=null;
 const gear=()=>{pieces++;const source=MeshBuilder.CreateBox('blade-source',{height:1.4,width:.12,depth:.03},scene),geometry=source.geometry.copy('piece');source.dispose();
  const material=new StandardMaterial('piece',scene);
  const ink=new StandardMaterial('piece-ink',scene);
  const piece={geometry,material,sideOrientation:null,metadata:{characterStyleGroup:'player'},ink:{material:ink,sideOrientation:null,metadata:{characterStyleGroup:'player',outlineWidth:.004}},dispose(){disposedPieces++;if(!geometry.isDisposed())geometry.dispose();material.dispose();ink.dispose();}};
  return release?new Promise(resolve=>{const go=release;release=()=>{resolve(piece);go?.();};}):Promise.resolve(piece);};
 const count=()=>[scene.meshes.length,scene.materials.length,scene.textures.length,scene.geometries.length,scene.transformNodes.length,scene.onDisposeObservable.observers.length].join('/');
 // The exterior-only ink is one shared scene material (character-outlines.js), made before the count.
 const exteriorInk=outlineMaterial(scene,'pet');
 const before=count();
 try{
  for(let round=0;round<4;round++){
   const looks=createDropLooks(scene,{gear});
   const view=createItemDropView(world,{baseUrl:new URL('https://test/assets/quest-props.json'),readManifest:async()=>({assets:{}}),loadContainer:async()=>{throw Error('no prop model in this test');},looks});
   const drops=[drop('chest:card','wolf-pelt'),drop('chest:blade','wolf-blade'),drop('chest:blade2','wolf-blade')];
   view.sync(drops,.1);
   const card=scene.getMeshByName('v03-drop-card-chest:card');
   assert.ok(card,'a card shows at once');assert.equal(card.billboardMode,Mesh.BILLBOARDMODE_Y);assert.equal(card.material.name,'v03-drop-card');
   // The picture's own shader: the picture inside its alpha, the grade colour just outside it (no tile, no ground ring).
   assert.equal(card.material.getClassName(),'ShaderMaterial');assert.ok(card.isVerticesDataPresent('cell')&&card.isVerticesDataPresent('color'),'its cell and grade colour ride on the quad');
   assert.deepEqual(Array.from(card.getVerticesData('color').slice(0,3)).map(v=>Math.round(v*255)),tierColor(itemTier('wolf-pelt')).map(v=>Math.round(v*255)));
   assert.equal(scene.meshes.filter(m=>/v03-drop-(frame|ring)/.test(m.name)).length,0);
   // 2026-11-30 (user, cave): pictures reach their cell's edges, so the quad reaches past the cell by the
   // outline and the shader reads the atlas outside the cell as empty (the ring is not cut off).
   if(round===0){
    const uv=card.getVerticesData('uv'),cell=card.getVerticesData('cell'),at=atlasCell('wolf-pelt'),pos=card.getVerticesData('position');
    assert.deepEqual(Array.from(cell.slice(0,4)).map(v=>+v.toFixed(5)),[at.u0,at.v0,at.u1,at.v1].map(v=>+v.toFixed(5)));
    assert.ok(uv[0]<at.u0&&uv[1]<at.v0&&uv[4]>at.u1&&uv[5]>at.v1,'the quad samples past the cell');
    assert.ok(pos[3]-pos[0]>DROP_SIZE.card,'and is wider than the picture');
    assert.match(readFileSync(new URL('../src/v03/drop-looks.js',import.meta.url),'utf8'),/texture2D\(atlas,p\)\.a\*inCell\(p\)/);
   }
   assert.equal(scene.getTransformNodeByName('v03-drop-float-chest:card'),null,'the float waits for the landing');
   assert.equal(scene.getMeshByName('v03-drop-piece-chest:blade'),null,'the piece waits for its shape');
   for(let i=0;i<20&&!looks.inspect().pieces.length;i++)await tick();await tick();
   for(let i=0;i<60;i++)view.sync(drops,.1);
   // Landed: each drop rises onto its float and bobs; models turn.
   const float=scene.getTransformNodeByName('v03-drop-float-chest:card'),bladeFloat=scene.getTransformNodeByName('v03-drop-float-chest:blade');
   assert.ok(float&&card.parent===float,'the picture rides its float');assert.ok(float.position.y>.1,'off the ground: '+float.position.y.toFixed(3));
   const y=float.position.y,turn=bladeFloat.rotation.y;view.sync(drops,.25);assert.notEqual(float.position.y,y,'it bobs');assert.ok(bladeFloat.rotation.y>turn,'the blade turns');
   // The blade's ink hull in its grade colour, a few pixels wide.
   const ink=scene.getMeshByName('v03-drop-piece-ink-chest:blade');
   assert.deepEqual(ink.metadata.outlineTint.asArray().map(v=>Math.round(v*255)),tierColor(itemTier('wolf-blade')).map(v=>Math.round(v*255)));assert.equal(ink.metadata.characterStyleGroup,'drop');assert.ok(ink.metadata.outlinePixels>=2);
   // 2026-12-02: only outside the piece. The piece marks its pixels (stencil), the hull skips them and draws after it.
   assert.equal(ink.material,exteriorInk);assert.ok(ink.material.stencil.enabled&&ink.material.stencil.func===Constants.NOTEQUAL);
   const surface=scene.getMeshByName('v03-drop-piece-chest:blade').material;
   assert.ok(surface.stencil.enabled&&surface.stencil.func===Constants.ALWAYS&&surface.stencil.funcRef===ink.material.stencil.funcRef);
   assert.equal(surface.backFaceCulling,false,'the thin piece draws both faces');assert.ok(ink.visibility<1,'the hull draws in the pass after the piece');
   const blade=scene.getMeshByName('v03-drop-piece-chest:blade'),other=scene.getMeshByName('v03-drop-piece-chest:blade2');
   assert.ok(blade&&other,'both blades show');assert.equal(blade.geometry,other.geometry,'one shape for the kind');assert.equal(pieces,round+1,'one shape load per kind and visit');
   blade.computeWorldMatrix(true);blade.refreshBoundingInfo();
   const box=blade.getBoundingInfo().boundingBox,size=box.extendSizeWorld.scale(2);
   assert.ok(Math.abs(Math.max(size.x,size.z)-DROP_SIZE.sword)<.05,'the blade is laid at its drop length: '+size.x.toFixed(3)+','+size.z.toFixed(3));
   assert.ok(size.y<.1,'lying flat');
   // Picked up: the drop goes, the shape stays for the next drop of that kind.
   view.sync([drops[1]],.1);assert.equal(scene.getMeshByName('v03-drop-piece-chest:blade2'),null);assert.equal(blade.geometry.isDisposed(),false);
   view.clear();assert.equal(disposedPieces,round+1,'leaving the map disposes the piece');
   view.dispose();
  }
  await tick();// Babylon drops a removed observer on the next tick.
  assert.equal(count(),before,'four rounds leave the scene as it was (meshes/materials/textures/geometries/nodes/observers)');
  // A piece that arrives after the map was left is disposed at once.
  release=()=>{};const looks=createDropLooks(scene,{gear});const view=createItemDropView(world,{readManifest:async()=>({assets:{}}),loadContainer:async()=>null,looks});
  view.sync([drop('chest:late','wolf-blade')],.1);await tick();view.clear();const was=disposedPieces;release();for(let i=0;i<5;i++)await tick();
  assert.equal(disposedPieces,was+1,'the late piece goes at once');view.dispose();await tick();
  assert.equal(count(),before);
 }finally{scene.dispose();engine.dispose();}
});

test('grades: gear by its stat, the rest by price, in the loot palette',()=>{
 assert.equal(itemTier('field-sword'),1);assert.equal(itemTier('violet-blade'),2);assert.equal(itemTier('wolf-blade'),3);assert.equal(itemTier('war-blade'),4);assert.equal(itemTier('alpha-fang-blade'),5);
 assert.equal(itemTier('field-shield'),1);assert.equal(itemTier('silver-shield'),3);assert.equal(itemTier('guard-armor'),3);
 assert.equal(itemTier('wolf-pelt'),1);assert.equal(itemTier('rune-shard'),2);assert.equal(itemTier('bear-hide'),3);assert.equal(itemTier('alpha-wolf-fang'),4);assert.equal(itemTier('potion'),1);
 for(const id of Object.keys(TOWN_ITEMS))assert.ok(itemTier(id)>=1&&itemTier(id)<=5,id);
 assert.equal(dropTier({rewards:{'war-blade':1}}),4);assert.equal(dropTier({rewards:{apple:1}}),1);
 assert.deepEqual(tierColor(3).map(v=>Math.round(v*255)),[0x68,0x9e,0xdf],LOOT_RARITIES[2].color);
});

test('a shield drop stands on its rim before and after the float is attached',async()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 const gear=async()=>{
  const source=MeshBuilder.CreateBox('shield-source',{width:.51,height:.62,depth:.08},scene);
  const geometry=source.geometry.copy('shield-field');source.dispose();
  return {geometry,material:null,dispose(){geometry.dispose();}};
 };
 const looks=createDropLooks(scene,{gear});
 try{
  for(const id of ['chest:guard','wolf:guard']){
   const item=drop(id,'oak-shield'),root=new Mesh(id,scene);
   looks.ready(item);await tick();assert.ok(looks.ready(item));
   const [shield]=looks.attach(item,root);
   for(let stage=0;stage<2;stage++){
    shield.computeWorldMatrix(true);
    const b=shield.getBoundingInfo().boundingBox;
    assert.ok(b.maximumWorld.y-b.minimumWorld.y>=DROP_SIZE.shield-.001);
    assert.ok(b.minimumWorld.y>=-.001);
    if(!stage){looks.decorate(item,root);looks.update(.1);}
   }
   root.dispose();
  }
 }finally{looks.clear();scene.dispose();engine.dispose();}
});
