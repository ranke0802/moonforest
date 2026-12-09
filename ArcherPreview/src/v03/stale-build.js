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
