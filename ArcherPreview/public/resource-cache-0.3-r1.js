// The frozen content cache continues to serve the shared, SHA-addressed assets.
importScripts('./resource-cache.js');

const moduleDirectory=new URL('./assets/',self.registration.scope);
const editionDocument=new URL('./moonforest-0.3.html',self.registration.scope);
const shellDocument=new URL('./moonforest-shell.html',self.registration.scope);
const hashedModule=/^[^/]+-[A-Za-z0-9_-]{8}\.js$/;
const transient=new Set([502,503,504]);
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
async function fetchModule(event){
 const request=event.request;let first,error;
 try{first=await fetch(request);}catch(cause){error=cause;}
 if(first&&!transient.has(first.status))return first;
 if(request.signal.aborted)throw request.signal.reason;
 // Registration scope is shared by earlier releases. Look up the client only
 // after a transient failure, never on the successful startup path.
 let client;
 try{client=event.clientId&&await self.clients.get(event.clientId);}catch{/* Closing tab. */}
 const page=client&&new URL(client.url);
 const delay=retryDelay(first);
 // Game imports belong to the iframe; the shell also loads a viewport module
 // of its own. Keep the 0.4 shell outside the 0.3 recovery path.
 const eligible=page?.origin===editionDocument.origin&&(page.pathname===editionDocument.pathname||
   (page.pathname===shellDocument.pathname&&page.searchParams.get('game')!=='moonforest-0.4.html'));
 if(!eligible||delay===null){
  if(first)return first;
  throw error;
 }
 await pause(delay,request.signal);
 if(first?.body)void first.body.cancel().catch(()=>{});
 return fetch(request,{cache:'reload'});
}
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||request.headers.has('range')||url.origin!==moduleDirectory.origin||
    !url.pathname.startsWith(moduleDirectory.pathname)||!hashedModule.test(url.pathname.slice(moduleDirectory.pathname.length)))return;
 event.respondWith(fetchModule(event));
});
