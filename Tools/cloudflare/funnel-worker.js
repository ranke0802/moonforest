// Cloudflare Worker — Cookie-free 7-step funnel collector for MoonForest 0.3.
// Stores ONLY daily aggregate counters (no IP, no user ID, no cookies, no PII).
// Bind a KV namespace named FUNNEL_KV in wrangler.toml (or read via Analytics Engine).

const ALLOWED_STEPS=new Set(['page_open','js_ready','map_ready','title_seen','play_start','first_parry','boss_clear']);
const ALLOWED_MODES=new Set(['story','duel']);

function corsHeaders(request,env){
  const origin=request.headers.get('Origin')??'';
  const allow=(env.ALLOWED_ORIGINS??'*').split(',').map(s=>s.trim()).filter(Boolean);
  const matched=allow.includes('*')?'*':(allow.includes(origin)?origin:allow[0]??'');
  return {
    'Access-Control-Allow-Origin':matched,
    'Access-Control-Allow-Methods':'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers':'Content-Type',
    'Vary':'Origin',
  };
}

export default {
  async fetch(request,env){
    const headers=corsHeaders(request,env);
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
    const url=new URL(request.url);

    if(request.method==='POST'&&(url.pathname==='/event'||url.pathname==='/')){
      const text=await request.text();
      if(text.length>1024)return new Response('Payload too large',{status:413,headers});
      let data;
      try{data=JSON.parse(text);}catch{return new Response('Bad JSON',{status:400,headers});}
      if(!ALLOWED_STEPS.has(data?.step)||!ALLOWED_MODES.has(data?.mode)){
        return new Response('Invalid event',{status:400,headers});
      }
      const day=new Date().toISOString().slice(0,10);
      if(env.FUNNEL_AE){
        env.FUNNEL_AE.writeDataPoint({
          blobs:[day,data.mode,data.step,String(data.lang??'ko').slice(0,8),String(data.boss??'').slice(0,16),String(data.rank??'').slice(0,4)],
          doubles:[Math.max(0,Math.min(600000,Number(data.elapsedMs)||0))],
          indexes:[`${day}:${data.mode}:${data.step}`],
        });
      }else if(env.FUNNEL_KV){
        const key=`v1:${day}:${data.mode}:${data.step}`;
        const prev=Number(await env.FUNNEL_KV.get(key))||0;
        await env.FUNNEL_KV.put(key,String(prev+1),{expirationTtl:60*60*24*180});
      }
      return new Response(null,{status:204,headers});
    }

    if(request.method==='GET'&&url.pathname==='/summary'){
      const token=env.SUMMARY_TOKEN;
      if(token&&url.searchParams.get('token')!==token)return new Response('Unauthorized',{status:401,headers});
      const day=url.searchParams.get('day')??new Date().toISOString().slice(0,10);
      const out={day,story:{},duel:{}};
      if(env.FUNNEL_KV){
        for(const mode of ALLOWED_MODES)for(const step of ALLOWED_STEPS){
          out[mode][step]=Number(await env.FUNNEL_KV.get(`v1:${day}:${mode}:${step}`))||0;
        }
      }
      return new Response(JSON.stringify(out,null,2),{headers:{...headers,'Content-Type':'application/json;charset=UTF-8'}});
    }

    return new Response('Not found',{status:404,headers});
  },
};
