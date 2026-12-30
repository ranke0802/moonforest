// While the new Rika is worn, the old one's skin is never drawn: her skeleton works on, sword and shield have pictures of their own. So the four pictures of plate, head, face and hair need neither be
// fetched nor go to the graphics card: 7.9 MB and 22.4 MB of its memory (2048; at 4096 it is 19.7 and 56), and with them the finished head of 0.4 (hero-head.js, 1.3 MB) that would lie on them.
//  spare(config)    what she has to fetch, without them (startup-resources.js, before anything is asked for)
//  bareModel(url)   her glTF with one grey point in place of each: meshes, bones, clips, materials and all their names are what they were
//  clothe(…)        the pictures after all, for the day the new body could not be had and she is seen as she was
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';

// By the picture's own name in the glTF, and what each is called in the three sets of the warrior (2048, 4096, without GPU compression): warrior-v3-mobile2k, -mobile4k, -mobile2k-rgba.
export const UNSEEN=/^(?:armored_knight_|warrior_head_clean|V6_Face_|V6_Hair_)/;
export const UNSEEN_FILES=new Set([
 '3a23ac165a178cddd418acaf158b98404905eefbc4d3d9301056a62d65956bdc.ktx2','5bac21cfa767b8f987cb53025791eadcdb53c3bdc61f4ed30af7e308b01867a2.ktx2','6bc7f711c842fe54faaf9ee32ac75244271d4906cc9fc804cc556b10745111de.ktx2','12aef4669daf8d21044f88a3ccc589658aa9306f547dfdae9f001d23a87b0b3b.ktx2',
 '58a5814d3bd08cf33bb8c9888449066b174e51a7b65d21ee1bbad584804e6e78.ktx2','e259e424d8ae852ea8ba5675814d527cdb0e3cd4dc8cf1e3239190c6fe1f7a7a.ktx2','b7d6956a679db16074dbbcc312b727c05d1fe1e75c3a41bcb8c9a35ea1614056.ktx2',
 '54a7c6d7143231e912d9869585b95944ea3552a8afbb99165117c03ae0ae870b.png','1d06085b255756b8bb19849c5b7146018531d9f8a9227bf95013f597b14aa8b1.png','81f6d4ac82baabd85c9ac4d537005ed4329bdbc910d864ca24b188df11963e6b.webp','6a7657a560d9b6eca305027374695367341e32e78d358ef6e99b1718c0d9e1b9.png',
]);
const POINT='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNoaGj4DwAFhAKAU5N0NgAAAABJRU5ErkJggg==',file=path=>String(path).split('/').at(-1);
export const spare=config=>config?.resources?{...config,resources:config.resources.filter(path=>!UNSEEN_FILES.has(file(path)))}:config;
// gltf: read already. -> how many pictures were taken out; nothing else in it is touched.
export function bareGltf(gltf){
 let taken=0;gltf.images?.forEach((image,i)=>{if(!UNSEEN.test(image.name??''))return;taken++;gltf.images[i]={name:image.name,mimeType:'image/png',uri:POINT};for(const t of gltf.textures??[])for(const [name,e] of Object.entries(t.extensions??{}))if(e?.source===i){t.source=i;delete t.extensions[name];if(!Object.keys(t.extensions).length)delete t.extensions;}});return taken;
}
// What the loader takes in place of the file's name; its pictures' own addresses are kept for clothe(). Null when it is another model than was thought: then she is loaded as ever.
const kept=new WeakMap();
export async function bareModel(url,{fetch:get=globalThis.fetch}={}){
 const response=await get(url);if(!response.ok)return null;const gltf=JSON.parse(await response.text()),was=new Map((gltf.materials??[]).map(m=>{const t=gltf.textures?.[m.pbrMetallicRoughness?.baseColorTexture?.index??m.emissiveTexture?.index],i=t&&(Object.values(t.extensions??{}).find(e=>Number.isInteger(e?.source))?.source??t.source),image=gltf.images?.[i];return [m.name,image&&UNSEEN.test(image.name??'')&&image.uri?new URL(image.uri,url).href:null];}).filter(row=>row[1]));
 if(!bareGltf(gltf))return null;const source={text:'data:'+JSON.stringify(gltf)};kept.set(source,was);return source;
}
// Resolves when the pictures are on her again. Each is asked for once; one that does not come leaves its part grey.
export async function clothe({scene,container,source}){
 const was=kept.get(source);if(!was)return 0;let on=0;
 await Promise.all([...was].map(([name,address])=>new Promise(done=>{
  const material=container.materials.find(m=>m.name===name),old=material?.albedoTexture;if(!old){done();return;}
  const texture=new Texture(address,scene,{invertY:false,samplingMode:Texture.TRILINEAR_SAMPLINGMODE,useSRGBBuffer:old._useSRGBBuffer===true,onLoad:()=>{if(scene.isDisposed||material.albedoTexture!==old){texture.dispose();done();return;}texture.name=old.name;texture.coordinatesIndex=old.coordinatesIndex;texture.wrapU=old.wrapU;texture.wrapV=old.wrapV;texture.anisotropicFilteringLevel=old.anisotropicFilteringLevel;texture.gammaSpace=old.gammaSpace;
   material.albedoTexture=texture;const at=container.textures.indexOf(old);if(at>=0)container.textures[at]=texture;else container.textures.push(texture);old.dispose();on++;done();},onError:()=>{texture.dispose();done();}});
 })));return on;
}
