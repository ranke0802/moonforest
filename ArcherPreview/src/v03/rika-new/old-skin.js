// While the new Rika is worn, the old one's skin is never drawn: her skeleton works on, sword and shield have pictures of their own. So the four pictures of plate, head, face and hair need neither be
// fetched nor go to the graphics card: 7.9 MB and 22.4 MB of its memory (2048; at 4096 it is 19.7 and 56), and with them the finished head of 0.4 (hero-head.js, 1.3 MB) that would lie on them.
// The old shield and the standard sword (another 8 MB and 11 of memory) hang on her from the start, but the first is put away until she wears one, and in the second one's place she carries a sword with a picture of its own (equipment.js).
// They are read in when somebody wears them; from the menu on they lie ready in the store (gearFiles, main.js laterFiles).
//  spare(config)    what she has to fetch, without them (startup-resources.js, before anything is asked for)
//  bareModel(url)   her glTF with one grey point in place of each: meshes, bones, clips, materials and all their names are what they were
//  gearPictures(…)  for equipment.js: {sword,shield}, each reads its picture in and gives it, once
//  paintGear(…)     the same for another old model with a new Rika over it, which has no equipment.js to ask for them: her double in chapter 2, the shadow of ink
//  clothe(…)        the pictures after all, for the day the new body could not be had and she is seen as she was
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';

// By the picture's own name in the glTF, and what each is called in the three sets of the warrior (2048, 4096, without GPU compression): warrior-v3-mobile2k, -mobile4k, -mobile2k-rgba.
export const UNSEEN=/^(?:armored_knight_|warrior_head_clean|V6_Face_|V6_Hair_)/;
export const UNSEEN_FILES=new Set([
 '3a23ac165a178cddd418acaf158b98404905eefbc4d3d9301056a62d65956bdc.ktx2','5bac21cfa767b8f987cb53025791eadcdb53c3bdc61f4ed30af7e308b01867a2.ktx2','6bc7f711c842fe54faaf9ee32ac75244271d4906cc9fc804cc556b10745111de.ktx2','12aef4669daf8d21044f88a3ccc589658aa9306f547dfdae9f001d23a87b0b3b.ktx2',
 '58a5814d3bd08cf33bb8c9888449066b174e51a7b65d21ee1bbad584804e6e78.ktx2','e259e424d8ae852ea8ba5675814d527cdb0e3cd4dc8cf1e3239190c6fe1f7a7a.ktx2','b7d6956a679db16074dbbcc312b727c05d1fe1e75c3a41bcb8c9a35ea1614056.ktx2',
 '54a7c6d7143231e912d9869585b95944ea3552a8afbb99165117c03ae0ae870b.png','1d06085b255756b8bb19849c5b7146018531d9f8a9227bf95013f597b14aa8b1.png','81f6d4ac82baabd85c9ac4d537005ed4329bdbc910d864ca24b188df11963e6b.webp','6a7657a560d9b6eca305027374695367341e32e78d358ef6e99b1718c0d9e1b9.png',
]);
// Shield and standard sword by the picture's name, and their files in the sets (GPU compression, and without it).
export const GEAR=Object.freeze({Bunnyguard_Shield_Albedo:'shield',Golden_Oathblade_Albedo:'sword'});
export const GEAR_FILES=Object.freeze({
 shield:Object.freeze(['e6d0b1f637518bfbfa93c724a0bc3a636f933e7ad69d5e5283f0ff72e989f3f5.ktx2','af0bf0a37590b47254b851098399f8d8cd610a058ca3d34b183f6d894423fb8e.webp']),
 sword:Object.freeze(['730e2b6b865a78446a2a77714f9fc6b4caa6de1594d67f6b00533fa7956f3b93.ktx2','6c4b4579900e48e07d7d1c41c6d5f132fc4dfffab0bb5d7038cd544b56c8110d.webp']),
});
export const POINT='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNoaGj4DwAFhAKAU5N0NgAAAABJRU5ErkJggg==',file=path=>String(path).split('/').at(-1);
const GEAR_SET=new Set(Object.values(GEAR_FILES).flat());
// The old glTF as it is needed here lies packed beside this file (scripts/cast-rig/rika-new/bones.mjs): 0.11 MB on the way instead of 1.49. BONES_OF: the models it stands for, all of them the same but for their pictures.
export const BONES_OF=new Set(['17049ee5cb09963090999a8e5271397e4377cc4b9b36d06f72799fa532e34dfe.gltf','a0ab7852ed1e6f3577142f40b48ebef7b7be5839b61b4d4130226b91c6ddb329.gltf','f7876aaa9baa1ebd18929d01dea54d13772b922f8612425cdd24502cb02f1263.gltf']);
const BONES=new URL('./files/old-bones.json',import.meta.url).href;
/** gear: the paths of the pictures of shield and sword, for whoever wears them. */
export const spare=config=>config?.resources?{...config,resources:config.resources.filter(path=>!UNSEEN_FILES.has(file(path))&&!GEAR_SET.has(file(path))&&!BONES_OF.has(file(path))),gear:config.resources.filter(path=>GEAR_SET.has(file(path)))}:config;
// gltf: read already. -> how many pictures were taken out; nothing else in it is touched.
export function bareGltf(gltf){
 let taken=0;gltf.images?.forEach((image,i)=>{if(!UNSEEN.test(image.name??'')&&!GEAR[image.name])return;taken++;gltf.images[i]={name:image.name,mimeType:'image/png',uri:POINT};for(const t of gltf.textures??[])for(const [name,e] of Object.entries(t.extensions??{}))if(e?.source===i){t.source=i;delete t.extensions[name];if(!Object.keys(t.extensions).length)delete t.extensions;}});return taken;
}
// What the loader takes in place of the file's name; where her pictures' own addresses are found is kept for clothe(). Null when it is another model than was thought: then she is loaded as ever.
const kept=new WeakMap();let packed=null;
/** The packed bones on the line before anybody asks for the model. */
export const bonesAhead=(get=globalThis.fetch)=>packed??=Promise.resolve(get(BONES)).then(answer=>answer.ok?answer.text():null).catch(()=>null).then(text=>{if(!text)packed=null;return text;});
const picturesOf=(gltf,url)=>new Map((gltf.materials??[]).map(m=>{const t=gltf.textures?.[m.pbrMetallicRoughness?.baseColorTexture?.index??m.emissiveTexture?.index],i=t&&(Object.values(t.extensions??{}).find(e=>Number.isInteger(e?.source))?.source??t.source),image=gltf.images?.[i];return [m.name,image&&UNSEEN.test(image.name??'')&&image.uri?new URL(image.uri,url).href:null];}).filter(row=>row[1]));
export async function bareModel(url,{fetch:get=globalThis.fetch}={}){
 if(BONES_OF.has(file(url.pathname))){const text=await bonesAhead(get);if(text){const source={text:'data:'+text};kept.set(source,async()=>{const answer=await get(url);return answer.ok?picturesOf(JSON.parse(await answer.text()),url):null;});return source;}}
 const response=await get(url);if(!response.ok)return null;const gltf=JSON.parse(await response.text()),was=picturesOf(gltf,url);
 if(!bareGltf(gltf))return null;const source={text:'data:'+JSON.stringify(gltf)};kept.set(source,async()=>was);return source;
}
// A picture read in to take the place of `old`, with everything that one was told about how it lies.
const readIn=(scene,address,old)=>new Promise((yes,no)=>{
 const texture=new Texture(address,scene,{invertY:false,samplingMode:Texture.TRILINEAR_SAMPLINGMODE,useSRGBBuffer:old._useSRGBBuffer===true,onLoad:()=>{texture.name=old.name;texture.coordinatesIndex=old.coordinatesIndex;texture.wrapU=old.wrapU;texture.wrapV=old.wrapV;texture.anisotropicFilteringLevel=old.anisotropicFilteringLevel;texture.gammaSpace=old.gammaSpace;yes(texture);},onError:(message,error)=>{texture.dispose();no(error??new Error(message??address));}});
});
const inPlace=(container,old,texture)=>{const at=container.textures.indexOf(old);if(at>=0)container.textures[at]=texture;else container.textures.push(texture);old.dispose();};
/** For equipment.js, or null: {sword,shield}: each (old) => its painting, which belongs to the container from then on. base: the address her list lies at. */
export function gearPictures({scene,container,config,base}){
 const out={};for(const slot in GEAR_FILES){const path=config?.gear?.find(p=>GEAR_FILES[slot].includes(file(p)));if(path)out[slot]=async(old,put)=>{const texture=await readIn(scene,new URL(path,base).href,old);if(scene.isDisposed||!put(texture)){texture.dispose();return false;}inPlace(container,old,texture);return true;};}
 return Object.keys(out).length?out:null;
}
/** What a double has in her hands (rika-new/double.js: party-fencer.js, village-doppelganger.js), painted before she is seen. config: the model's list as it lies in assets/, base: where it lies. slots: what can be seen of the two on her (neither double has the shield).
 *  Resolves when it is painted, or cannot be: then it stays grey, and the console says so; after eight seconds it is not waited for any longer. The painting belongs to the container, as her other pictures do.
 *  (30 December 2026: the paintings are no longer read in with the model, and nobody asked for hers: in the last scenes of chapter 2 pommel, grip, guard and blade were one flat grey.) */
export function paintGear({scene,container,config,base,slots=['sword'],longest=8000}){
 const read=gearPictures({scene,container,config:spare(config),base}),name=slot=>slot==='sword'?'Golden_Oathblade':'Bunnyguard_Shield';
 const all=Promise.all(slots.map(async slot=>{
  const mesh=container.meshes.find(m=>m.name===name(slot)||m.name.endsWith(' '+name(slot))),old=mesh?.material?.emissiveTexture;if(!old||!read?.[slot])return false;
  try{return await read[slot](old,texture=>{if(mesh.isDisposed())return false;for(const m of new Set([mesh.material,...container.materials]))if(m?.emissiveTexture===old)m.emissiveTexture=texture;return true;});}
  catch(error){console.warn('[new Rika] painting unavailable',slot,error);return false;}
 })).then(rows=>rows.filter(Boolean).length);
 return Promise.race([all,new Promise(done=>{setTimeout(done,longest,0)?.unref?.();})]);
}
// Resolves when the pictures are on her again. Each is asked for once; one that does not come leaves its part grey.
export async function clothe({scene,container,source}){
 const was=await kept.get(source)?.();if(!was)return 0;let on=0;
 await Promise.all([...was].map(async([name,address])=>{
  const material=container.materials.find(m=>m.name===name),old=material?.albedoTexture;if(!old)return;
  try{const texture=await readIn(scene,address,old);if(scene.isDisposed||material.albedoTexture!==old){texture.dispose();return;}material.albedoTexture=texture;inPlace(container,old,texture);on++;}catch{/* grey */}
 }));return on;
}
