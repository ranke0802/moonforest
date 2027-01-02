// The new Rika's files (public/assets/rika-r1/, made by scripts/cast-rig/rika-new/make.sh) and the one place that knows their addresses.
// Only what the switch asks for is ever fetched: nobody imports this module while she is off (flag.js), and the module itself fetches nothing before openRikaFiles().
//
// Names and helpers are those of the page she comes from (its files.js and model.js), so that its modules run here unchanged: has, text, dataUrl, bytes, forget, loadModel, picture.
// Words (measures, motions, nets) and small packed numbers (how the cape hangs) are read once and kept; model and pictures are read by the game's own loaders (owned-model.js, KTX2 and meshopt decoders) and belong to whoever loads them.
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {loadOwnedModel} from '../owned-model.js';
import {PREFETCH_TTL_MS,fetchCastBytes,prefetchedCast} from '../cast-buffers.js';
import {initializeVillageMeshopt} from '../../village-meshopt.js';
import {initializeVillageKtx2} from '../../village-ktx2.js';
import LIST from './files-list.js';

const texts=new Map(),raws=new Map(),gone=new Set();let opened=null,loader=null;
const base=()=>new URL((import.meta.env?.BASE_URL??'./')+LIST.folder,globalThis.location?.href??'http://localhost/');
export const REVISION=LIST.revision,META=LIST.meta;
export const has=name=>!gone.has(name)&&(!!LIST.files[name]||texts.has(name));
export const url=name=>LIST.files[name]?new URL(LIST.files[name].file,base()):null;
// (the page's own word for it: there it is the picture itself, here its address)
export const dataUrl=name=>has(name)?url(name)?.href??'':'';
export const text=name=>{const s=texts.get(name);if(s===undefined)throw new Error('rika-new: '+name+' has not been opened');return s;};
export const bytes=name=>raws.get(name)??new TextEncoder().encode(text(name));
export function forget(name){texts.delete(name);raws.delete(name);gone.add(name);}
// What she weighs to download, for a loading bar: all of it, or the names given.
export const weight=(names=Object.keys(LIST.files))=>names.reduce((sum,name)=>sum+(LIST.files[name]?.bytes??0),0);

// Every word and number of hers, together; the model and her faces are only asked for, so that they are on their way meanwhile (the browser's own store has them when they are wanted). Once for all
// bodies of hers; what did not come is asked for again at the next call.
export function openRikaFiles({signal,fetch:get=globalThis.fetch,ahead=true}={}){
 return opened??=(async()=>{
  try{
   if(ahead){
    if(has('rika.glb')){
     const glbUrl=url('rika.glb'),key=glbUrl?.href;
     if(key&&!prefetchedCast.has(key)){
      const entry={promise:null,timer:null};
      entry.promise=Promise.resolve(fetchCastBytes(glbUrl,{get,priority:'high'})).catch(()=>null).then(buf=>{if(!buf&&prefetchedCast.get(key)===entry){prefetchedCast.delete(key);if(entry.timer)clearTimeout(entry.timer);}return buf;});
      entry.timer=setTimeout(()=>{if(prefetchedCast.get(key)===entry)prefetchedCast.delete(key);},PREFETCH_TTL_MS);
      entry.timer.unref?.();
      prefetchedCast.set(key,entry);
     }
    }
    if(has('sheath.glb')){
     const sUrl=url('sheath.glb'),sKey=sUrl?.href;
     if(sKey&&!prefetchedCast.has(sKey)){
      const sEntry={promise:null,timer:null};
      sEntry.promise=Promise.resolve(fetchCastBytes(sUrl,{get,priority:'high'})).catch(()=>null).then(buf=>{if(!buf&&prefetchedCast.get(sKey)===sEntry){prefetchedCast.delete(sKey);if(sEntry.timer)clearTimeout(sEntry.timer);}return buf;});
      sEntry.timer=setTimeout(()=>{if(prefetchedCast.get(sKey)===sEntry)prefetchedCast.delete(sKey);},PREFETCH_TTL_MS);
      sEntry.timer.unref?.();
      prefetchedCast.set(sKey,sEntry);
     }
    }
    if(has('faces.ktx2'))void Promise.resolve(get(url('faces.ktx2'),{priority:'high'})).then(r=>r?.arrayBuffer?.()).catch(()=>{});
   }
   await Promise.all(Object.entries(LIST.files).filter(([name,file])=>file.text&&!texts.has(name)||file.raw&&!raws.has(name)).map(async([name,file])=>{const r=await get(url(name),{signal});if(!r.ok)throw new Error('rika-new: '+name+' '+r.status);if(file.raw)raws.set(name,new Uint8Array(await r.arrayBuffer()));else texts.set(name,await r.text());}));
   texts.set('rika.json',JSON.stringify(LIST.meta));
  }catch(error){opened=null;throw error;}
 })();
}
export const decoders=()=>Promise.all([initializeVillageMeshopt(),initializeVillageKtx2()]);
/** Tests without a graphics card: (scene,name) -> a model in the form of loadOwnedModel(). null: the game's own again. */
export const setModelLoader=fn=>{loader=fn;};
// {meshes, transformNodes, skeletons, animationGroups, rootNodes, own(), dispose()}: the caller's from here on, pictures with it.
export async function loadModel(scene,name='rika.glb',{signal}={}){
 if(loader)return loader(scene,name);
 await decoders();const model=await loadOwnedModel(scene,url(name),{signal}),most=Math.min(8,scene.getEngine?.().getCaps?.()?.maxAnisotropy??8);
 for(const paint of new Set(model.meshes.map(mesh=>mesh.material?.albedoTexture).filter(Boolean)))paint.anisotropicFilteringLevel=most; // as her old pictures have it (player-detail.js)
 return model;
}
const wrap=v=>v===33071?Texture.CLAMP_ADDRESSMODE:v===33648?Texture.MIRROR_ADDRESSMODE:Texture.WRAP_ADDRESSMODE;
// One picture, the caller's. Its decoder is there by then: a body of hers is loaded before anything that hangs on it.
export function picture(scene,address,{srgb=true,wrapS=10497,wrapT=10497,name='paint',aniso=8,alpha=false}={}){
 let texture;const ready=new Promise((yes,no)=>{texture=new Texture(address,scene,{noMipmap:false,invertY:false,samplingMode:Texture.TRILINEAR_SAMPLINGMODE,useSRGBBuffer:srgb,gammaSpace:true,onLoad:()=>yes(texture),onError:(message,error)=>no(error??new Error(message??'rika-new: '+name))});});
 ready.catch(()=>{});texture.name=name;texture.wrapU=wrap(wrapS);texture.wrapV=wrap(wrapT);texture.anisotropicFilteringLevel=aniso;texture.hasAlpha=alpha;return {texture,ready};
}
