// How much texture memory the engine holds, worked out from the textures'
// own sizes and formats (2026-11-20). Phones report no memory figures (iOS)
// or frozen ones (Android Chrome), so the diagnostic record carries this
// instead. The compact HUD and recorder share a one-second sample.
// GL compressed formats at 8 bits per pixel: BC7, BC3, ETC2 RGBA8, ASTC 4x4, BC6H.
const ONE=new Set([36492,36493,33779,33778,37496,37497,37808,37840,36494,36495]);
// At 4 bits per pixel: BC1, ETC1, ETC2 RGB8, PVRTC 4bpp.
const HALF=new Set([33776,33777,36196,37492,37493,35840,35842]);

export function textureBytes(texture){
 const width=texture?.width||0,height=texture?.height||0;if(!width||!height)return 0;
 const format=texture.format;
 // Uncompressed: 4 bytes a pixel, float 16, half float 8.
 const perPixel=ONE.has(format)?1:HALF.has(format)?.5:texture.type===1?16:texture.type===2?8:4;
 return width*height*perPixel*(texture.isCube?6:1)*(texture.depth>1?texture.depth:1)*(texture.generateMipMaps?4/3:1);
}

// Source data the engine keeps in JS memory beside the GPU copy (2026-11-24).
// With context-loss handling on (Babylon's default, used by context-recovery.js)
// a texture made from a buffer keeps that buffer (`_buffer`: the KTX2/PNG file
// bytes, or the decoded image) and a raw texture keeps its pixels
// (`_bufferView*`), so a lost context can be rebuilt in place. Views of one
// ArrayBuffer keep all of it alive, so each underlying buffer counts once.
function sourceParts(texture,visit){
 const own=texture?._buffer;if(own)visit(own);
 if(texture?._bufferView)visit(texture._bufferView);
 for(const view of texture?._bufferViewArray??[])if(view)visit(view);
 for(const faces of texture?._bufferViewArrayArray??[])for(const view of faces??[])if(view)visit(view);
}
function sourceBytes(part,seen){
 if(typeof part==='string')return part.length;
 const buffer=part.buffer instanceof ArrayBuffer||(typeof SharedArrayBuffer!=='undefined'&&part.buffer instanceof SharedArrayBuffer)?part.buffer:part instanceof ArrayBuffer?part:null;
 if(buffer){if(seen.has(buffer))return 0;seen.add(buffer);return buffer.byteLength;}
 if(typeof part.size==='number'&&typeof part.arrayBuffer==='function')return part.size; // Blob
 const width=part.naturalWidth||part.width||0,height=part.naturalHeight||part.height||0;
 return width*height*4; // a decoded image or bitmap
}
export function retainedSourceBytes(textures,seen=new Set()){
 let bytes=0,count=0;
 for(const texture of textures??[]){let held=false;sourceParts(texture,part=>{held=true;bytes+=sourceBytes(part,seen);});if(held)count++;}
 return {bytes,count};
}

// A GLB embedded image is passed to Babylon as a TypedArray view into the whole
// GLB ArrayBuffer (geometry + animation tracks + images). Copying only the image
// slice preserves exact bytes for WebGL context-loss rebuild while letting GC
// reclaim the dead GLB container buffer.
export function compactRetainedTextureBuffer(texture){
 const internal=texture?.getInternalTexture?.()??texture;
 const buf=internal?._buffer;
 if(ArrayBuffer.isView(buf)&&buf.byteLength>0&&buf.buffer instanceof ArrayBuffer&&buf.buffer.byteLength>buf.byteLength+4096){
  internal._buffer=buf.slice();
  return true;
 }
 return false;
}

const CONTENT_ADDRESSED_URL=/(?:^|\/)content\/[0-9a-f]{64}\.(ktx2|png|webp|jpe?g)(?:[?#].*)?$/i;
const BASE64_DATA_URI=/^data:[^/]*;base64,/i;
const NOOP_REBUILD_PROXY=Object.freeze({_swapAndDie(){}});

// External glTF images are handed to Babylon with a synthetic `data:<rootUrl><uri>`
// prefix so the buffer is uploaded directly; recover the real content-addressed URL
// when present while ignoring inline base64 payloads and dynamic textures.
export function extractContentAddressedUrl(texture,fallbackUrl){
 const internal=texture?.getInternalTexture?.()??texture;
 for(const candidate of [fallbackUrl,internal?._originalUrl,internal?.url]){
  if(typeof candidate!=='string'||!candidate||BASE64_DATA_URI.test(candidate))continue;
  const cleaned=candidate.startsWith('data:')?candidate.slice(5):candidate;
  const match=cleaned.match(CONTENT_ADDRESSED_URL);
  if(!match)continue;
  return {url:cleaned,extension:'.'+match[1].toLowerCase()};
 }
 return null;
}

// Reclaim the CPU-side `_buffer` copy of external content-addressed textures once
// uploaded to the GPU, installing `onRebuildCallback` so WebGL context recovery
// reloads them from Cache Storage / HTTP cache without keeping tens of MiB pinned
// in JS memory.
export function releaseRetainedUrlTextureBuffer(texture,{url,minBytes=65536}={}){
 const internal=texture?.getInternalTexture?.()??texture;
 if(!internal||internal.onRebuildCallback||!internal._buffer)return false;
 const extracted=extractContentAddressedUrl(texture,url);
 if(!extracted)return false;
 if(retainedSourceBytes([internal]).bytes<minBytes)return false;
 const detach=()=>{
  if(!internal._buffer||internal.onRebuildCallback)return;
  internal.onRebuildCallback=tex=>{
   const engine=tex._engine;
   const result={proxy:null,isReady:true,isAsync:true};
   result.proxy=new Promise(resolve=>{
    let settled=false,proxy=null;
    const done=temp=>{
     if(settled)return;settled=true;
     const target=temp||proxy;
     if(target)target._buffer=null;
     result.isReady=!!target;
     resolve(target||NOOP_REBUILD_PROXY);
    };
    const fail=(message,error)=>{
     if(settled)return;settled=true;
     console.warn('[MoonForest] texture context rebuild failed',extracted.url,error||message);
     result.isReady=false;
     resolve(proxy||NOOP_REBUILD_PROXY);
    };
    try{
     proxy=engine.createTexture(
      extracted.url,
      !tex.generateMipMaps,
      tex.invertY,
      null,
      tex.samplingMode,
      done,
      fail,
      null,
      undefined,
      tex.format,
      tex._extension||extracted.extension,
      undefined,
      undefined,
      undefined,
      tex._useSRGBBuffer
     );
     if(!settled&&proxy?.isReady)done(proxy);
    }catch(error){fail(error?.message,error);}
   });
   return result;
  };
  internal._buffer=null;
 };
 if(internal.isReady){detach();return true;}
 if(internal.onLoadedObservable?.addOnce){internal.onLoadedObservable.addOnce(detach);return true;}
 if(texture?.onLoadObservable?.addOnce){texture.onLoadObservable.addOnce(detach);return true;}
 return false;
}

// Per-second totals for the recorder: the same sum without the per-texture rows.
export function textureMemoryTotals(engine){
 const cache=engine?.getLoadedTexturesCache?.();if(!cache)return null;
 let bytes=0,plain=0,count=0;
 for(const texture of cache){const size=textureBytes(texture);if(!size)continue;count++;bytes+=size;if(!(ONE.has(texture.format)||HALF.has(texture.format)))plain+=size;}
 const retained=retainedSourceBytes(cache);
 return {count,megabytes:Math.round(bytes/1048576),uncompressedMegabytes:Math.round(plain/1048576),retainedSourceMegabytes:Math.round(retained.bytes/1048576),retainedSources:retained.count};
}

export function estimateTextureMemory(engine,{largest=8}={}){
 const cache=engine?.getLoadedTexturesCache?.();if(!cache)return null;
 let bytes=0,plain=0,retainedBytes=0;const rows=[],seen=new Set();
 for(const texture of cache){
  const size=textureBytes(texture);if(!size)continue;
  const compressed=ONE.has(texture.format)||HALF.has(texture.format);
  bytes+=size;if(!compressed)plain+=size;
  const kept=retainedSourceBytes([texture],seen).bytes;retainedBytes+=kept;
  rows.push({name:String(texture.url||texture.label||'').split('/').pop().slice(-48),width:texture.width,height:texture.height,megabytes:Math.round(size/104857.6)/10,compressed,retainedSourceMegabytes:Math.round(kept/104857.6)/10});
 }
 rows.sort((a,b)=>b.megabytes-a.megabytes);
 const largestRetained=rows.filter(r=>r.retainedSourceMegabytes>0).sort((a,b)=>b.retainedSourceMegabytes-a.retainedSourceMegabytes).slice(0,largest);
 return {count:rows.length,megabytes:Math.round(bytes/1048576),uncompressedMegabytes:Math.round(plain/1048576),retainedSourceMegabytes:Math.round(retainedBytes/1048576),largest:rows.slice(0,largest),largestRetained};
}

// Share one traversal between the HUD, detail panel and recording. The peak is
// the largest sampled estimate on this page, across travel and context recovery.
export function createTextureMemoryMeter(now = () => performance.now()) {
  let previousEngine, nextSample = 0, latest = null, peak = 0;
  return engine => {
    const time = now();
    if (engine === previousEngine && time < nextSample) return latest;
    previousEngine = engine;
    nextSample = time + 1000;
    const totals = textureMemoryTotals(engine);
    if (totals) peak = Math.max(peak, totals.megabytes);
    latest = totals ? { ...totals, peakMiB: peak } : null;
    return latest;
  };
}

export function compactPerformanceText(fps, hz, sample) {
  const parts = [`${fps} fps`];
  if (hz > 0) parts.push(`${hz}Hz`);
  if (sample) parts.push(`${sample.megabytes}/${sample.peakMiB}MiB`);
  return parts.join(' ');
}
