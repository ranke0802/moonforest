// User, 2026-12-28: "엘레나 기준으로 맞춰줘. 통일감때문에 중요한 부분임." and over the dog: "강아지, 고양이, 쥐, 새는 내부선 안그려도 될거같은데 너무 지저분해".
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NullEngine,Scene,MeshBuilder,PBRMaterial,Constants} from '@babylonjs/core';
import {MeshoptDecoder} from 'meshoptimizer';
import {readGlb} from '../scripts/cast-rig/hero-way.mjs';
import {attachCharacterOutlines,isRuntimeOutline,outlineMaterial} from '../src/character-outlines.js';
import {setInkScreenFade} from '../src/character-ink-shaders.js';
import {PERSON_LOOK,applyNpcLook} from '../src/npc-look.js';
import {DIRECT_CAST,FALLEN_LOOK,PAINTED_LOOK} from '../src/v03/cast-direct.js';
import {CAST_ENTRIES,VIVIAN_CAST} from '../src/v03/cast-catalog.js';
import {CAST_MODELS} from '../src/v03/cast-models.js';
import {withResidentFaceRig} from '../src/v03/resident-face-models.js';
import {ASSET_CATALOG} from '../src/asset-catalog.js';
import {PET_MODELS} from '../src/v03/village-pet-assets.js';
import {crackFill} from '../src/v03/net-cracks.js';

const looks=new Map(Object.entries(DIRECT_CAST).map(([id,spec])=>[id,(spec.robe??spec).look]));looks.set('vivian of chapter 1',VIVIAN_CAST.look);
for(const [who,id] of Object.entries(CAST_MODELS)){const entry=withResidentFaceRig(CAST_ENTRIES.find(row=>row.assetId===id)??ASSET_CATALOG.entries.find(row=>row.assetId===id)),file=JSON.parse(readFileSync(new URL('../public/'+entry.runtime.manifest,import.meta.url),'utf8'));looks.set(who+' (sheet)',file.assets[id].npc.look);}
// The old instructor states his in seated-instructor.js.
looks.set('valtan',{outlinePixels:.4,interior:false,brightness:1.2});
function worn(scene,name,look){
 const root=MeshBuilder.CreateBox(name,{},scene),meshes=['body','head'].map(part=>{const mesh=MeshBuilder.CreateBox(name+part,{},scene);mesh.parent=root;mesh.material=new PBRMaterial(name+(part==='head'?'-head':'')+'-painted-unlit',scene);return mesh;}),asset={meshes};
 attachCharacterOutlines(asset,'scarecrow');applyNpcLook(asset,look,{root,person:true});return {skins:meshes.filter(m=>!isRuntimeOutline(m)),inks:asset.meshes.filter(isRuntimeOutline)};
}
const onScene=(t,run)=>{setInkScreenFade(true);t.after(()=>{setInkScreenFade(false);delete globalThis.moonforestOneLook;});const engine=new NullEngine(),scene=new Scene(engine);try{run(scene);}finally{scene.dispose();engine.dispose();}};
test('everybody of the story has Elena’s shade, line and brightness',t=>onScene(t,scene=>{
 assert.deepEqual({...PERSON_LOOK,ink:[...PERSON_LOOK.ink]},(({toon,pbr,...own})=>({...own,ink:[...own.ink]}))(PAINTED_LOOK),'the measure is the apprentice’s own look');
 assert.ok(looks.size>=18,'people '+looks.size);const line=outlineMaterial(scene,'painted-hero'),her=PAINTED_LOOK.ink;
 for(const [who,look] of looks){
  const {skins,inks}=worn(scene,who,look);assert.equal(inks.length,2,who);
  for(const skin of skins){
   const own=skin.metadata.npcLook;assert.equal(own.painted,true,who+': one step of shade, on the side turned away');assert.ok(!own.plain&&!own.interior,who);
   // 1.1: paint that is darker than hers, brought to where hers is seen. The Fallen Saint's white hair and skin are held down on purpose.
   assert.ok([.875,1.1].includes(own.brightness)||look===FALLEN_LOOK&&own.brightness===.61,who+' brightness '+own.brightness);
  }
  for(const ink of inks){assert.equal(ink.material,line,who+': one ink');assert.deepEqual(ink.metadata.outlineTint.asArray(),[...her],who+': one brown');assert.equal(ink.metadata.outlinePixels,PAINTED_LOOK.outlinePixels,who);}
 }
}));
test('a head is told from its body by the name its paint has in the game',t=>onScene(t,scene=>{
 const gaps=worn(scene,'joachim',DIRECT_CAST.joachim.look).inks.map(ink=>ink.metadata.inkGap);assert.deepEqual(gaps,[undefined,.002],'the finer line on his head alone');
}));
test('?look=old: as they were',t=>onScene(t,scene=>{
 globalThis.moonforestOneLook=false;const {skins,inks}=worn(scene,'driver',DIRECT_CAST.driver.look);assert.equal(skins[0].metadata.npcLook.painted,undefined);assert.equal(skins[0].metadata.npcLook.brightness,1.2);
 assert.deepEqual(inks[0].metadata.outlineTint.asArray(),[.215,.130,.125]);
}));
test('an animal’s line is that same line, and never lies on its body',t=>onScene(t,scene=>{
 const line=outlineMaterial(scene,'pet-line');assert.ok(line.options.defines.includes('#define HERO_LINE'));assert.equal(line.stencil.enabled,true);assert.equal(line.stencil.func,Constants.NOTEQUAL);assert.equal(line.stencil.mask,0);
}));
test('the cracks of their nets are closed from the corners that are there',async()=>{
 await MeshoptDecoder.ready;
 for(const [id,url] of Object.entries(PET_MODELS)){
  const D=readGlb(readFileSync(url)),p=D.gltf.meshes[0].primitives[0],positions=D.accessor(p.attributes.POSITION),indices=D.accessor(p.indices),uvs=D.accessor(p.attributes.TEXCOORD_0),{triangles,copies,open,left}=crackFill({positions,indices,uvs}),total=positions.length/3;
  assert.ok(open>3000&&left<open*.08,id+' open '+open+' left '+left);assert.ok(triangles.length/3<4200,id+' '+triangles.length/3);
  for(const i of triangles)assert.ok(i<total+copies.length);for(const [source,paint] of copies)assert.ok(source<total&&paint>=0&&paint<total);
 }
});
