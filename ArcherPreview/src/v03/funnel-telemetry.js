// MoonForest 0.3 — Cookie-free, zero-PII 7-step funnel telemetry.
// Fires at most once per step per page lifetime (O(1) bitmask guard after fire)
// and stays completely silent (zero network requests) unless an explicit HTTPS
// endpoint is configured via window.__MOONFOREST_FUNNEL_URL__ or
// <meta name="moonforest-funnel" content="https://...">.

export const FUNNEL_STEPS=Object.freeze([
  'page_open',
  'js_ready',
  'map_ready',
  'title_seen',
  'play_start',
  'first_parry',
  'boss_clear',
]);
const STEP_BIT=Object.freeze(Object.fromEntries(FUNNEL_STEPS.map((s,i)=>[s,1<<i])));

export function resolveFunnelEndpoint({view=globalThis.window,doc=globalThis.document}={}){
  const raw=view?.__MOONFOREST_FUNNEL_URL__
    ??doc?.querySelector?.('meta[name="moonforest-funnel"]')?.getAttribute?.('content')
    ??'';
  const trimmed=String(raw??'').trim();
  if(!trimmed)return null;
  try{
    const parsed=new URL(trimmed);
    const local=parsed.hostname==='localhost'||parsed.hostname==='127.0.0.1';
    if(parsed.protocol!=='https:'&&!(local&&parsed.protocol==='http:'))return null;
    return parsed.href;
  }catch{return null;}
}

function makeEphemeralRunId(){
  try{
    if(globalThis.crypto?.getRandomValues){
      const bytes=new Uint8Array(6);
      globalThis.crypto.getRandomValues(bytes);
      let out='';for(let i=0;i<bytes.length;i++)out+=bytes[i].toString(16).padStart(2,'0');
      return out;
    }
  }catch{}
  return Math.floor(Math.random()*0xffffffffffff).toString(16).padStart(12,'0');
}

export function createFunnelTelemetry({
  view=globalThis.window,
  doc=globalThis.document,
  mode='story',
  lang='ko',
  endpoint=undefined,
  now=()=>performance?.now?.()??Date.now(),
  sendBeacon=undefined,
  fetchImpl=undefined,
  debug=undefined,
}={}){
  const target=endpoint===undefined?resolveFunnelEndpoint({view,doc}):endpoint;
  const search=view?.location?.search??'';
  const logMode=debug===undefined?/(?:^|[?&])funnel=log(?:&|$)/.test(search):!!debug;
  const startAt=now();
  const runId=makeEphemeralRunId();
  const cleanMode=mode==='duel'?'duel':'story';
  let currentLang=String(lang||'ko').slice(0,8);
  let mask=0;
  const reached=[];

  const beacon=sendBeacon??(typeof view?.navigator?.sendBeacon==='function'?view.navigator.sendBeacon.bind(view.navigator):null);
  const fetcher=fetchImpl??(typeof view?.fetch==='function'?view.fetch.bind(view):(typeof globalThis.fetch==='function'?globalThis.fetch.bind(globalThis):null));

  function transmit(payload){
    if(logMode)try{console.info('[MoonForest funnel]',payload);}catch{}
    if(!target)return false;
    const body=JSON.stringify(payload);
    try{
      if(beacon){
        const ok=beacon(target,typeof Blob==='function'?new Blob([body],{type:'text/plain;charset=UTF-8'}):body);
        if(ok)return true;
      }
      if(fetcher){
        void Promise.resolve(fetcher(target,{method:'POST',body,headers:{'Content-Type':'text/plain;charset=UTF-8'},keepalive:true,mode:'cors',credentials:'omit'})).catch(()=>{});
        return true;
      }
    }catch{}
    return false;
  }

  function mark(step,extra=null){
    const bit=STEP_BIT[step];
    if(!bit||(mask&bit))return false;
    mask|=bit;
    const elapsedMs=Math.max(0,Math.round(now()-startAt));
    const entry={step,mode:cleanMode,lang:currentLang,elapsedMs,run:runId};
    if(extra&&typeof extra==='object'){
      if(typeof extra.boss==='string')entry.boss=extra.boss.slice(0,16);
      if(typeof extra.rank==='string')entry.rank=extra.rank.slice(0,4);
    }
    reached.push(entry);
    transmit(entry);
    return true;
  }

  return {
    get endpoint(){return target;},
    get runId(){return runId;},
    setLang(next){if(next)currentLang=String(next).slice(0,8);},
    mark,
    has(step){const bit=STEP_BIT[step];return !!(bit&&(mask&bit));},
    inspect(){return {enabled:!!target,mode:cleanMode,steps:reached.map(r=>r.step),count:reached.length};},
  };
}
