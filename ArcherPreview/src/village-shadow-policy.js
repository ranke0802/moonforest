const major=new Set(['building','tree','tower','landmark']);
const _pool=[],_active=[],_chosen=new Set();
const _byRank=(a,b)=>a.rank-b.rank;
const _coord=(v,priv,pub)=>v[priv]!==undefined?v[priv]:v[pub];
const _isCaveArch=asset=>typeof asset==='string'&&asset.length>=7&&asset.charCodeAt(0)===99&&asset.startsWith('cave-0')&&(asset.charCodeAt(6)===49||asset.charCodeAt(6)===51||asset.charCodeAt(6)===52);

export function selectVillageShadowCasters(records,player,touch,previous=new Set(),out=null,budget=null){
  const range=budget?.range>0?budget.range:(touch?28:36),limit=budget?.limit>0?budget.limit:(touch?40:72),majorOnly=budget?.majorOnly===true,includeRocks=budget?.includeRocks===true,px=_coord(player,'_x','x'),pz=_coord(player,'_z','z');
  let count=0;
  for(let i=0,len=records.length;i<len;i++){
    const r=records[i];
    if(r.root.isDisposed?.()||!(r.root.isEnabled()||r.cellActive===false)||r.placement.kind==='ground-detail')continue;
    const min=r.min,max=r.max;
    const minX=_coord(min,'_x','x'),maxX=_coord(max,'_x','x'),minZ=_coord(min,'_z','z'),maxZ=_coord(max,'_z','z');
    const ax=minX-px,bx=px-maxX,dx=ax>0?ax:bx>0?bx:(ax!==ax||bx!==bx)?NaN:0;
    const az=minZ-pz,bz=pz-maxZ,dz=az>0?az:bz>0?bz:(az!==az||bz!==bz)?NaN:0;
    const distance=Math.sqrt(dx*dx+dz*dz);
    const retained=previous.has(r);
    if(!(distance<range+(retained?3:0)))continue;
    const important=major.has(r.placement.kind)||(includeRocks&&r.placement.kind==='rock')||_isCaveArch(r.placement.asset);
    if(majorOnly&&!important)continue;
    if(!(important||distance<18+(retained?2:0)))continue;
    let slot=_pool[count];
    if(!slot){slot={r:null,important:false,rank:0};_pool[count]=slot;}
    slot.r=r;slot.important=important;slot.rank=distance-(retained?2:0);
    _active[count++]=slot;
  }
  _active.length=count;
  if(count>1)_active.sort(_byRank);
  // Reserve part of the existing budget for nearby gates, fences, gardens and
  // shrubs. Previously enough trees could starve every small caster forever.
  const result=out??[];
  const majorCap=Math.floor(limit*.6);
  let selected=0;
  _chosen.clear();
  for(let i=0;i<count&&selected<majorCap;i++){
    const slot=_active[i];
    if(slot.important){result[selected++]=slot.r;_chosen.add(slot.r);}
  }
  for(let i=0;i<count&&selected<limit;i++){
    const slot=_active[i];
    if(!_chosen.has(slot.r)){result[selected++]=slot.r;_chosen.add(slot.r);}
  }
  result.length=selected;
  _chosen.clear();
  for(let i=0;i<count;i++){_active[i].r=null;_active[i]=null;}
  _active.length=0;
  return result;
}

// Distance-proportional shadow strength (2026-11-19: shadows popped on and
// off at the selection edge). Big casters fade over the last 8 m of the range,
// small ones over the last 4 m of their 14 m reach; the fade budget moves each
// shadow toward this value, so crossing the edge is a gradual dissolve.
export function villageShadowTarget(r,player,touch,budget=null){
  const range=budget?.range>0?budget.range:(touch?28:36),px=_coord(player,'_x','x'),pz=_coord(player,'_z','z');
  const min=r.min,max=r.max;
  const minX=_coord(min,'_x','x'),maxX=_coord(max,'_x','x'),minZ=_coord(min,'_z','z'),maxZ=_coord(max,'_z','z');
  const ax=minX-px,bx=px-maxX,dx=ax>0?ax:bx>0?bx:(ax!==ax||bx!==bx)?NaN:0;
  const az=minZ-pz,bz=pz-maxZ,dz=az>0?az:bz>0?bz:(az!==az||bz!==bz)?NaN:0;
  const distance=Math.sqrt(dx*dx+dz*dz);
  const important=major.has(r.placement.kind)||(budget?.includeRocks===true&&r.placement.kind==='rock')||_isCaveArch(r.placement.asset);
  const reach=important?range:18,band=important?8:5;
  return Math.max(0,Math.min(1,(reach-distance)/band));
}
