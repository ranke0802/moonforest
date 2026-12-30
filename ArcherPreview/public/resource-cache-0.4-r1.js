// The frozen content cache continues to serve the shared, SHA-addressed assets.
// A separate cache-first store holds for immutable content-hashed Vite assets
// (JS chunks, CSS, PNG/WebP UI art, WOFF2 fonts, MP3/SVG) so revisits skip server
// round-trips and 5.6 MB of UI/font redownloads while keeping moonforest-resources-v1
// untouched and preserving r2 transient retry recovery.
importScripts('./resource-cache.js');

const MODULE_CACHE='moonforest-modules-0.4-v1';
const MODULE_CACHE_MAX=600;
const moduleDirectory=new URL('./assets/',self.registration.scope);
const editionDocument=new URL('./moonforest-0.4.html',self.registration.scope);
const shellDocument=new URL('./moonforest-shell.html',self.registration.scope);
const hashedModule=/^[^/]+-[A-Za-z0-9_-]{8}\.(?:js|css|png|webp|woff2|mp3|wav|svg|bin)$/;
const transient=new Set([502,503,504]);
// A client keeps the address it was opened at, and Cloudflare Pages opens these pages without ".html".
const named=page=>page.pathname.replace(/\/(moonforest-(?:0\.4|shell))$/,'/$1.html');
let moduleWrites=0;
async function trimModuleCache(target){
 try{
  const keys=await target.keys();
  if(keys.length>MODULE_CACHE_MAX){
   for(const old of keys.slice(0,keys.length-MODULE_CACHE_MAX))await target.delete(old);
  }
 }catch{/* ignore trim errors */}
}
function retryDelay(response){
 const value=response?.headers.get('Retry-After');
 if(!value)return 160;
 const milliseconds=/^\d+$/.test(value)?Number(value)*1000:Date.parse(value)-Date.now();
 if(!Number.isFinite(milliseconds))return 160;
 // Surface the server's response instead of retrying earlier than it permits.
 return milliseconds>1500?null:Math.max(0,milliseconds);
}
function pause(ms,signal){
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(signal.reason);return;}
  const abort=()=>{clearTimeout(timer);reject(signal.reason);};
  const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},ms);
  signal.addEventListener('abort',abort,{once:true});
 });
}
async function storeModule(cache,href,response){
 try{
  const target=cache??await caches.open(MODULE_CACHE);
  await target.put(href,response);
  if(++moduleWrites%8===0||moduleWrites===1)await trimModuleCache(target);
 }catch{/* Storage denied or full: keep serving from network without breaking startup. */}
}
async function fetchModule(event){
 const request=event.request,cacheKey=new URL(request.url);
 cacheKey.search='';cacheKey.hash='';
 const bypassCache=request.cache==='reload'||request.headers.get('X-Moonforest-Cache-Repair')==='1';
 let cache=null;
 if(typeof caches!=='undefined'&&!bypassCache){
  try{
   cache=await caches.open(MODULE_CACHE);
   const hit=await cache.match(cacheKey.href,{ignoreVary:true});
   if(hit)return hit;
  }catch{cache=null;}
 }
 const saveIfOk=response=>{
  if(response&&response.status===200&&typeof caches!=='undefined'){
   const work=storeModule(cache,cacheKey.href,response.clone());
   event.waitUntil?.(work);
  }
  return response;
 };
 let first,error;
 try{first=await fetch(request);}catch(cause){error=cause;}
 if(first&&!transient.has(first.status))return saveIfOk(first);
 if(request.signal.aborted)throw request.signal.reason;
 // Registration scope is shared by earlier releases. Look up the client only
 // after a transient failure, never on the successful startup path.
 let client;
 try{client=event.clientId&&await self.clients.get(event.clientId);}catch{/* Closing tab. */}
 const page=client&&new URL(client.url);
 const delay=retryDelay(first);
 // Game imports belong to the iframe; the shell also loads a viewport module of its own.
 const eligible=page?.origin===editionDocument.origin&&(named(page)===editionDocument.pathname||named(page)===shellDocument.pathname);
 if(!eligible||delay===null){
  if(first)return first;
  throw error;
 }
 await pause(delay,request.signal);
 if(first?.body)void first.body.cancel().catch(()=>{});
 return saveIfOk(await fetch(request,{cache:'reload'}));
}
self.addEventListener('activate',event=>{
 if(typeof caches==='undefined')return;
 event.waitUntil(caches.open(MODULE_CACHE).then(trimModuleCache).catch(()=>{}));
});
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||request.headers.has('range')||url.origin!==moduleDirectory.origin||
    !url.pathname.startsWith(moduleDirectory.pathname)||!hashedModule.test(url.pathname.slice(moduleDirectory.pathname.length)))return;
 event.respondWith(fetchModule(event));
});
