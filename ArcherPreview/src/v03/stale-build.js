// A deploy while the game is open (2026-12-02: the smith's and the herbalist's shops stopped opening).
// A release replaces every hashed file on the server, so a page started on the previous release gets
// 404 for the first lazy import it has not made yet (town-shop: its name changed with forge-bench).
// The page cannot load the new chunk itself; boot.js saves and reloads into the same record.
//
// Only when the server's page names another main module than the running one: a chunk that fails
// on a phone without signal must not reload the page into an offline error (the caller answers
// with a toast and listens again).
//
// Lifetime: two listeners on the game window, removed by dispose(); no timer. The page check
// reads one HTML response (a few KB) and keeps nothing.
const STALE_MESSAGE=/Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|Loading (?:CSS )?chunk/i;
const MAIN_MODULE=/\/assets\/((?:main|moonforestV3)-[A-Za-z0-9_-]+\.js)(?:[?#]|$)/;

export function isStaleBuildError(error){
 const message=typeof error==='string'?error:error?.message;
 return typeof message==='string'&&STALE_MESSAGE.test(message);
}

// The file name of the running main module ('main-Kn_oOA68.js'), null in development.
export function runningMainModule(doc){
 for(const script of doc?.scripts??doc?.querySelectorAll?.('script[src]')??[]){
  const match=MAIN_MODULE.exec(script.src??'');
  if(match)return match[1];
 }
 return null;
}

// true when the page at `href` (fetched past every cache) no longer names `main`.
export async function newBuildOut({fetch,href,main}){
 if(!main||typeof fetch!=='function')return false;
 try{
  const response=await fetch(href,{cache:'reload',credentials:'same-origin'});
  if(!response?.ok)return false;
  const html=await response.text();
  return (html.includes('/assets/moonforestV3-')||html.includes('/assets/main-'))&&!html.includes(main);
 }catch{return false;}
}

// Non-blocking release check for the title screen's manual update button (iOS & Android PWA + desktop).
// Uses a cache-busting query + no-store + short timeout so GitHub Pages' 10-minute HTTP cache is bypassed
// only for this tiny HTML check, while the default 10-minute natural refresh stays untouched.
// Returns the newer main module filename (e.g. 'moonforestV3-DS4CaGJL.js'), or null when up-to-date/offline.
export async function checkNewBuild({fetch,href,main,timeoutMs=3000,now=()=>Date.now()}={}){
 if(!main||typeof fetch!=='function'||!href)return null;
 let targetHref=href;
 try{
  const url=new URL(href);
  url.searchParams.delete('rev');
  url.searchParams.delete('_v');
  url.searchParams.set('_chk',String(now()));
  targetHref=url.href;
 }catch{return null;}
 const controller=typeof AbortController==='function'?new AbortController():null;
 const timer=controller&&timeoutMs>0?setTimeout(()=>controller.abort(),timeoutMs):null;
 try{
  const response=await fetch(targetHref,{cache:'no-store',credentials:'same-origin',...(controller?{signal:controller.signal}:{})});
  if(!response?.ok)return null;
  const html=await response.text();
  const match=/\/assets\/((?:main|moonforestV3)-[A-Za-z0-9_-]+\.js)(?:[?#"'&\s]|$)/.exec(html);
  const latest=match?.[1]??null;
  return latest&&latest!==main?latest:null;
 }catch{return null;}
 finally{if(timer!==null)clearTimeout(timer);}
}

// Build a cache-bypassing URL on the same page so clicking "Apply update" immediately loads the
// newest release on both iOS standalone PWA and Android shell iframe without losing fullscreen.
export function buildUpdateUrl(href,nextMain){
 if(!href||!nextMain)return null;
 try{
  const url=new URL(href);
  const tag=String(nextMain).replace(/\.js$/,'').replace(/^(?:moonforestV3|main)-/,'')||String(Date.now());
  url.searchParams.delete('rev');
  url.searchParams.delete('_chk');
  url.searchParams.set('_v',tag);
  return url.href;
 }catch{return null;}
}

// recover(error): called once for the first failed lazy import; rearm() listens again after
// the caller found no new build.
export function watchStaleBuild({view,recover}){
 let fired=false;
 const fire=error=>{if(fired)return;fired=true;try{recover(error);}catch{/* the page stays as it is */}};
 const onPreload=event=>fire(event?.payload??null);
 const onRejection=event=>{if(isStaleBuildError(event?.reason))fire(event.reason);};
 view?.addEventListener?.('vite:preloadError',onPreload);
 view?.addEventListener?.('unhandledrejection',onRejection);
 return {
  get fired(){return fired;},
  rearm(){fired=false;},
  dispose(){view?.removeEventListener?.('vite:preloadError',onPreload);view?.removeEventListener?.('unhandledrejection',onRejection);},
 };
}
