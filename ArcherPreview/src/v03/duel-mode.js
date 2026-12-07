// MoonForest 0.3 — Instant 1:1 Boss Parry Duel Mode (?mode=duel)
// Launches straight into an open-field boss duel (default: Alpha Wolf) without
// title/prologue/save-slot friction, tracks Ember Parry metrics with zero
// per-frame allocations, computes S+/S/A/B/C rank, and renders a 1200x630
// shareable PNG result card.
import {OPENING_STAGE} from './data/chapter1.js';

export const DUEL_BEST_STORAGE_KEY='moonforest-duel-best-v1';
export const DUEL_STAGE=Object.freeze({...OPENING_STAGE});
export const DUEL_ARENA_RADIUS=48;
export const DUEL_ARENA_ASSETS=Object.freeze([
  'tree-01-round-oak',
  'tree-02-slender-pine',
  'rock-01-mossy-boulder',
  'rock-02-jagged-outcrop',
  'rail-fence',
]);
const DUEL_ARENA_ASSET_SET=new Set(DUEL_ARENA_ASSETS);
export function filterDuelArenaPlacements(placements,arena=DUEL_STAGE){
  if(!Array.isArray(placements)||!placements.length)return placements??[];
  const cx=Number.isFinite(arena?.x)?arena.x:DUEL_STAGE.x;
  const cz=Number.isFinite(arena?.z)?arena.z:DUEL_STAGE.z;
  const radius=Number.isFinite(arena?.radius)&&arena.radius>0?arena.radius:DUEL_ARENA_RADIUS;
  const r2=radius*radius;
  const kept=[];
  for(let i=0;i<placements.length;i++){
    const p=placements[i];
    if(!p||!DUEL_ARENA_ASSET_SET.has(p.asset))continue;
    const dx=p.x-cx,dz=p.z-cz;
    if(dx*dx+dz*dz<=r2)kept.push(p);
  }
  return kept.length?kept:placements;
}
export const DUEL_BOSSES=Object.freeze({
  wolf:Object.freeze({kind:'wolf',name:'우두머리 늑대',en:'ALPHA WOLF',subtitle:'1:1 패링 결투'}),
  bear:Object.freeze({kind:'bear',name:'수호 곰',en:'GUARDIAN BEAR',subtitle:'1:1 패링 결투'}),
});

export function parseDuelOptions(search=''){
  try{
    const params=new URLSearchParams(search??'');
    const enabled=params.get('mode')==='duel';
    const rawBoss=(params.get('boss')??'wolf').toLowerCase();
    const boss=Object.hasOwn(DUEL_BOSSES,rawBoss)?rawBoss:'wolf';
    return {enabled,boss};
  }catch{return {enabled:false,boss:'wolf'};}
}

export function formatDuelTime(seconds){
  const s=Math.max(0,Number.isFinite(seconds)?seconds:0);
  const mins=Math.floor(s/60),rem=s-mins*60;
  const whole=Math.floor(rem),tenth=Math.min(9,Math.floor((rem-whole)*10));
  return `${String(mins).padStart(2,'0')}:${String(whole).padStart(2,'0')}.${tenth}`;
}

export function computeDuelRank({timeSeconds=0,parries=0,ripostes=0,playerHits=0,hpRatio=1,cleared=false}={}){
  const t=Math.max(0,Number.isFinite(timeSeconds)?timeSeconds:0);
  const p=Math.max(0,Math.floor(parries)||0);
  const r=Math.max(0,Math.floor(ripostes)||0);
  const h=Math.max(0,Math.floor(playerHits)||0);
  const hp=Math.max(0,Math.min(1,Number.isFinite(hpRatio)?hpRatio:0));
  const noHit=cleared&&h===0;
  if(!cleared){
    const score=Math.max(0,p*450+r*300-h*120);
    return {rank:'D',title:'패배 · 재도전',score,noHit:false,color:'#c96868'};
  }
  const speedBonus=Math.round(Math.max(0,180-t)*28);
  const hpBonus=Math.round(hp*1000);
  const score=Math.max(500,5000+speedBonus+p*900+r*600+(noHit?2500:0)+hpBonus-h*450);
  if(noHit&&p>=2&&t<=75)return {rank:'S+',title:'달빛의 화신 · PERFECT',score,noHit:true,color:'#ffe48f'};
  if((noHit&&t<=95)||(p>=3&&h<=1&&t<=90))return {rank:'S',title:'달빛 검성',score,noHit,color:'#f0c96d'};
  if(h<=3&&t<=135)return {rank:'A',title:'은빛 수호자',score,noHit,color:'#9cd8c0'};
  if(h<=6)return {rank:'B',title:'달숲의 전사',score,noHit,color:'#8fb7dc'};
  return {rank:'C',title:'생존자',score,noHit,color:'#b8b3a6'};
}

export function formatDuelShareText(summary,shareUrl=''){
  const bossName=DUEL_BOSSES[summary.boss]?.name??'우두머리 늑대';
  const tags=[`[${summary.rank}랭크]`,formatDuelTime(summary.timeSeconds),`🔥패링 ${summary.parries}회`];
  if(summary.ripostes>0)tags.push(`⚡반격일섬 ${summary.ripostes}회`);
  tags.push(summary.noHit?'무피격 NO HIT':`피격 ${summary.playerHits}회`);
  tags.push(`${summary.score.toLocaleString()}점`);
  const base=`🌙 MOONFOREST ${bossName} 1:1 결투 ${tags.join(' | ')}`;
  return shareUrl?`${base}\n도전하기 → ${shareUrl}`:base;
}

export function renderDuelShareCard(canvas,summary){
  if(!canvas?.getContext)return false;
  const ctx=canvas.getContext('2d');
  if(!ctx)return false;
  const W=canvas.width=1200,H=canvas.height=630;
  const boss=DUEL_BOSSES[summary.boss]??DUEL_BOSSES.wolf;

  // Moonlit dark forest backdrop
  const bg=ctx.createLinearGradient(0,0,W,H);
  bg.addColorStop(0,'#0b1512');bg.addColorStop(.55,'#13241e');bg.addColorStop(1,'#09100e');
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);

  // Subtle radial moon halo behind rank emblem
  const halo=ctx.createRadialGradient(930,275,20,930,275,270);
  halo.addColorStop(0,'rgba(240,201,109,0.28)');halo.addColorStop(1,'rgba(240,201,109,0)');
  ctx.fillStyle=halo;ctx.fillRect(620,0,580,580);

  // Double hairline gold frame
  ctx.strokeStyle='rgba(224,195,124,0.55)';ctx.lineWidth=3;
  ctx.strokeRect(28,28,W-56,H-56);
  ctx.strokeStyle='rgba(224,195,124,0.22)';ctx.lineWidth=1;
  ctx.strokeRect(40,40,W-80,H-80);

  // Header brand + mode badge
  ctx.fillStyle='#e0c37c';ctx.font='700 22px system-ui,-apple-system,"Malgun Gothic",sans-serif';
  ctx.fillText('MOONFOREST 0.3  ·  INSTANT PARRY DUEL',68,94);

  // Boss Title
  ctx.fillStyle='#f4f0e4';ctx.font='800 56px system-ui,-apple-system,"Malgun Gothic",sans-serif';
  ctx.fillText(boss.name,68,168);
  ctx.fillStyle='#9eb5a8';ctx.font='600 24px system-ui,-apple-system,"Malgun Gothic",sans-serif';
  ctx.fillText(`${boss.en}  ·  ${summary.title}`,68,210);

  // Stats grid (2x2)
  const cards=[
    ['CLEAR TIME',formatDuelTime(summary.timeSeconds)],
    ['EMBER PARRY',`${summary.parries}회`],
    ['반격 일섬',`${summary.ripostes}회`],
    ['피격 횟수',summary.noHit?'0회 (NO HIT)':`${summary.playerHits}회`],
  ];
  for(let i=0;i<cards.length;i++){
    const col=i%2,row=Math.floor(i/2);
    const x=68+col*305,y=252+row*122;
    ctx.fillStyle='rgba(12,24,20,0.88)';ctx.fillRect(x,y,286,102);
    ctx.strokeStyle='rgba(176,154,100,0.34)';ctx.lineWidth=1.5;ctx.strokeRect(x,y,286,102);
    ctx.fillStyle='#9eb5a8';ctx.font='600 17px system-ui,-apple-system,"Malgun Gothic",sans-serif';
    ctx.fillText(cards[i][0],x+20,y+34);
    ctx.fillStyle=i===3&&summary.noHit?'#ffe48f':'#f6f2e8';
    ctx.font='800 34px system-ui,-apple-system,"Malgun Gothic",sans-serif';
    ctx.fillText(cards[i][1],x+20,y+78);
  }

  // Right-side Rank Emblem Circle
  ctx.save();
  ctx.beginPath();ctx.arc(930,275,142,0,Math.PI*2);
  ctx.fillStyle='rgba(15,29,24,0.92)';ctx.fill();
  ctx.lineWidth=6;ctx.strokeStyle=summary.color;ctx.stroke();
  ctx.beginPath();ctx.arc(930,275,126,0,Math.PI*2);
  ctx.lineWidth=1.5;ctx.strokeStyle='rgba(255,235,175,0.35)';ctx.stroke();
  ctx.fillStyle=summary.color;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='900 118px system-ui,-apple-system,"Malgun Gothic",sans-serif';
  ctx.fillText(summary.rank,930,272);
  ctx.fillStyle='#e9e3d2';ctx.font='700 24px system-ui,-apple-system,"Malgun Gothic",sans-serif';
  ctx.fillText(`${summary.score.toLocaleString()} PTS`,930,456);
  if(summary.isBest){
    ctx.fillStyle='#ffe48f';ctx.font='700 20px system-ui,-apple-system,"Malgun Gothic",sans-serif';
    ctx.fillText('★ NEW PERSONAL BEST',930,492);
  }
  ctx.restore();

  // Footer CTA
  ctx.fillStyle='#8ea598';ctx.font='600 20px system-ui,-apple-system,"Malgun Gothic",sans-serif';
  ctx.fillText('URL 클릭 5초 만에 도전  ·  ?mode=duel',68,566);
  return true;
}

function readBest(storage,boss){
  if(!storage?.getItem)return null;
  try{
    const parsed=JSON.parse(storage.getItem(DUEL_BEST_STORAGE_KEY)||'{}');
    const row=parsed?.[boss];
    if(row&&Number.isFinite(row.score)&&Number.isFinite(row.timeSeconds))return row;
  }catch{}
  return null;
}

function writeBest(storage,boss,summary){
  if(!storage?.setItem)return;
  try{
    let all={};
    try{all=JSON.parse(storage.getItem(DUEL_BEST_STORAGE_KEY)||'{}')||{};}catch{all={};}
    if(!all||typeof all!=='object'||Array.isArray(all))all={};
    all[boss]={rank:summary.rank,score:summary.score,timeSeconds:Math.round(summary.timeSeconds*10)/10,parries:summary.parries,noHit:summary.noHit};
    storage.setItem(DUEL_BEST_STORAGE_KEY,JSON.stringify(all));
  }catch{}
}

const DUEL_CSS=`
.v03-duel-hud{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:45;display:flex;align-items:center;gap:12px;padding:8px 16px;border-radius:999px;background:rgba(11,21,18,.84);border:1px solid rgba(224,195,124,.5);color:#f3eee0;font:600 13px/1.2 system-ui,-apple-system,'Malgun Gothic',sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45);pointer-events:auto;white-space:nowrap}
.v03-duel-hud[hidden]{display:none}
.v03-duel-boss{color:#e0c37c;font-weight:700}
.v03-duel-time{font-variant-numeric:tabular-nums;font-size:15px;font-weight:800;min-width:62px;text-align:center}
.v03-duel-pill{padding:3px 9px;border-radius:999px;background:rgba(224,195,124,.14);border:1px solid rgba(224,195,124,.32);font-size:12px}
.v03-duel-pill.is-nohit{color:#ffe48f;border-color:rgba(255,228,143,.55)}
.v03-duel-btn{border:1px solid rgba(224,195,124,.42);border-radius:999px;background:rgba(29,48,39,.9);color:#f3eee0;padding:4px 10px;font:600 12px/1.2 inherit;cursor:pointer}
.v03-duel-btn:hover{background:#345646;border-color:#e0c37c}
.v03-duel-result{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(6,12,10,.82);backdrop-filter:blur(6px)}
.v03-duel-result[hidden]{display:none}
.v03-duel-card{width:min(540px,100%);max-height:calc(100dvh - 36px);overflow:auto;background:#12201b;border:1px solid rgba(224,195,124,.55);border-radius:14px;padding:22px;color:#f3eee0;font:14px/1.5 system-ui,-apple-system,'Malgun Gothic',sans-serif;box-shadow:0 18px 60px rgba(0,0,0,.65)}
.v03-duel-head{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:14px}
.v03-duel-rank{width:76px;height:76px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:900;border:3px solid #e0c37c;background:#0b1512;flex:none}
.v03-duel-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin:14px 0}
.v03-duel-stat{background:#0c1714;border:1px solid rgba(224,195,124,.22);border-radius:9px;padding:10px 12px}
.v03-duel-stat span{display:block;font-size:11px;color:#9eb5a8}
.v03-duel-stat b{font-size:19px;font-variant-numeric:tabular-nums}
.v03-duel-preview{width:100%;height:auto;border-radius:8px;border:1px solid rgba(224,195,124,.28);margin:10px 0 14px;display:block}
.v03-duel-actions{display:flex;gap:8px;flex-wrap:wrap}
.v03-duel-actions button{flex:1 1 140px;padding:10px 12px;border-radius:8px;border:1px solid rgba(224,195,124,.42);background:#1f342a;color:#f3eee0;font:600 13px/1.2 inherit;cursor:pointer}
.v03-duel-actions button.primary{background:#e0c37c;color:#142119;border-color:#e0c37c;font-weight:800}
.v03-duel-msg{font-size:12px;color:#e0c37c;min-height:18px;margin-top:8px}
@media(max-width:640px){.v03-duel-hud{gap:7px;padding:6px 10px;font-size:12px;max-width:calc(100vw - 16px)}.v03-duel-boss{display:none}}
`;

export function createDuelController({doc,view,root,battle,combatFeel,api,boss='wolf',storage=null,onExitToStory=null}={}){
  const spec=DUEL_BOSSES[boss]??DUEL_BOSSES.wolf;
  let phase='idle',elapsed=0,lastTenth=-1,lastParries=-1,lastHits=-1;
  let baseJustGuards=0,baseRipostes=0,basePlayerHits=0,disposed=false,generation=0;
  let lastSummary=null;

  const style=doc.createElement('style');
  style.textContent=DUEL_CSS;
  (doc.head??doc.documentElement).append(style);

  const hud=doc.createElement('div');
  hud.className='v03-duel-hud';hud.hidden=true;hud.setAttribute('role','status');
  const bossEl=doc.createElement('span');bossEl.className='v03-duel-boss';bossEl.textContent=spec.name;
  const timeEl=doc.createElement('span');timeEl.className='v03-duel-time';timeEl.textContent='00:00.0';
  const parryEl=doc.createElement('span');parryEl.className='v03-duel-pill';parryEl.textContent='🔥 패링 0';
  const hitEl=doc.createElement('span');hitEl.className='v03-duel-pill is-nohit';hitEl.textContent='NO HIT';
  const retryHudBtn=doc.createElement('button');retryHudBtn.type='button';retryHudBtn.className='v03-duel-btn';retryHudBtn.dataset.ui='';retryHudBtn.textContent='↺ 재도전';
  const storyHudBtn=doc.createElement('button');storyHudBtn.type='button';storyHudBtn.className='v03-duel-btn';storyHudBtn.dataset.ui='';storyHudBtn.textContent='본편 →';
  hud.append(bossEl,timeEl,parryEl,hitEl,retryHudBtn,storyHudBtn);

  const overlay=doc.createElement('div');
  overlay.className='v03-duel-result';overlay.hidden=true;overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
  const card=doc.createElement('div');card.className='v03-duel-card';
  const head=doc.createElement('div');head.className='v03-duel-head';
  const headText=doc.createElement('div');
  const heading=doc.createElement('h2');heading.style.margin='0 0 4px';
  const sub=doc.createElement('div');sub.style.color='#9eb5a8';
  headText.append(heading,sub);
  const rankBadge=doc.createElement('div');rankBadge.className='v03-duel-rank';
  head.append(headText,rankBadge);

  const grid=doc.createElement('div');grid.className='v03-duel-grid';
  const makeStat=label=>{const box=doc.createElement('div');box.className='v03-duel-stat';const s=doc.createElement('span');s.textContent=label;const b=doc.createElement('b');box.append(s,b);grid.append(box);return b;};
  const statTime=makeStat('클리어 타임'),statParry=makeStat('Ember Parry'),statRiposte=makeStat('반격 일섬'),statHits=makeStat('피격 / 점수');

  const previewCanvas=doc.createElement('canvas');previewCanvas.className='v03-duel-preview';
  const actions=doc.createElement('div');actions.className='v03-duel-actions';
  const btnRetry=doc.createElement('button');btnRetry.type='button';btnRetry.className='primary';btnRetry.textContent='↺ 즉시 재도전 (R)';
  const btnSavePng=doc.createElement('button');btnSavePng.type='button';btnSavePng.textContent='📸 카드 PNG 저장';
  const btnShare=doc.createElement('button');btnShare.type='button';btnShare.textContent='📋 기록·링크 복사';
  const btnStory=doc.createElement('button');btnStory.type='button';btnStory.textContent='⚔ 본편 시작';
  actions.append(btnRetry,btnSavePng,btnShare,btnStory);
  const msgEl=doc.createElement('div');msgEl.className='v03-duel-msg';

  card.append(head,grid,previewCanvas,actions,msgEl);
  overlay.append(card);
  const mount=doc.body??root??doc.documentElement;
  mount.append(hud,overlay);

  function snapshotFeel(){
    const f=combatFeel?.inspect?.();
    return {justGuards:f?.justGuards??0,parryRipostes:f?.parryRipostes??0,playerHits:f?.playerHits??0};
  }
  function currentCounts(){
    const f=snapshotFeel();
    return {
      parries:Math.max(0,f.justGuards-baseJustGuards),
      ripostes:Math.max(0,f.parryRipostes-baseRipostes),
      playerHits:Math.max(0,f.playerHits-basePlayerHits),
    };
  }
  function syncHudCounters(force=false){
    const c=currentCounts();
    if(force||c.parries!==lastParries){lastParries=c.parries;parryEl.textContent=`🔥 패링 ${c.parries}`;}
    if(force||c.playerHits!==lastHits){
      lastHits=c.playerHits;
      hitEl.textContent=c.playerHits===0?'NO HIT':`피격 ${c.playerHits}`;
      hitEl.classList.toggle('is-nohit',c.playerHits===0);
    }
  }
  function shareUrl(){
    try{const u=new URL(view?.location?.href??'');u.searchParams.set('mode','duel');if(spec.kind!=='wolf')u.searchParams.set('boss',spec.kind);return u.href;}
    catch{return '';}
  }
  function exitToStory(){
    if(onExitToStory){onExitToStory();return;}
    try{const u=new URL(view.location.href);u.searchParams.delete('mode');u.searchParams.delete('boss');view.location.href=u.href;}catch{}
  }

  async function start(){
    if(disposed)return false;
    const token=++generation;
    phase='starting';overlay.hidden=true;msgEl.textContent='';
    api?.resetStage?.(DUEL_STAGE);
    combatFeel?.reset?.();
    const base=snapshotFeel();
    baseJustGuards=base.justGuards;baseRipostes=base.parryRipostes;basePlayerHits=base.playerHits;
    elapsed=0;lastTenth=-1;lastParries=-1;lastHits=-1;lastSummary=null;
    if(battle?.summonPending)await battle.summonPending.catch(()=>{});
    if(disposed||token!==generation)return false;
    const player=api?.getPlayer?.();
    if(!player||!battle?.summon)return false;
    const ok=await battle.summon(player,1,spec.kind);
    if(disposed||token!==generation||!ok)return false;
    phase='fighting';hud.hidden=false;timeEl.textContent='00:00.0';syncHudCounters(true);
    return true;
  }

  function finish(cleared){
    if(disposed||phase!=='fighting')return null;
    phase=cleared?'victory':'defeat';
    const c=currentCounts();
    const hpRatio=battle?.playerMaxHp>0?(battle.playerHp/battle.playerMaxHp):0;
    const ranked=computeDuelRank({timeSeconds:elapsed,parries:c.parries,ripostes:c.ripostes,playerHits:c.playerHits,hpRatio,cleared});
    const prevBest=readBest(storage,spec.kind);
    const isBest=cleared&&(!prevBest||ranked.score>prevBest.score);
    const summary={boss:spec.kind,cleared,timeSeconds:elapsed,parries:c.parries,ripostes:c.ripostes,playerHits:c.playerHits,hpRatio,isBest,...ranked};
    if(isBest)writeBest(storage,spec.kind,summary);
    lastSummary=summary;

    heading.textContent=cleared?`${spec.name} 격파!`:`${spec.name}에게 쓰러졌습니다`;
    sub.textContent=`${summary.title}${isBest?' · ★ 최고 기록 갱신':''}`;
    rankBadge.textContent=summary.rank;
    rankBadge.style.borderColor=summary.color;
    rankBadge.style.color=summary.color;
    statTime.textContent=formatDuelTime(summary.timeSeconds);
    statParry.textContent=`${summary.parries}회`;
    statRiposte.textContent=`${summary.ripostes}회`;
    statHits.textContent=`${summary.noHit?'무피격':summary.playerHits+'회'} · ${summary.score.toLocaleString()}점`;
    btnSavePng.hidden=!cleared;
    previewCanvas.hidden=!cleared;
    if(cleared)renderDuelShareCard(previewCanvas,summary);
    overlay.hidden=false;
    return summary;
  }

  retryHudBtn.addEventListener('click',()=>{void start();});
  btnRetry.addEventListener('click',()=>{void start();});
  storyHudBtn.addEventListener('click',exitToStory);
  btnStory.addEventListener('click',exitToStory);
  btnSavePng.addEventListener('click',()=>{
    if(!lastSummary)return;
    try{
      const url=previewCanvas.toDataURL('image/png');
      const a=doc.createElement('a');
      a.href=url;a.download=`moonforest-duel-${lastSummary.boss}-${lastSummary.rank}-${Math.round(lastSummary.timeSeconds)}s.png`;
      a.click();msgEl.textContent='기록 카드 PNG가 저장되었습니다.';
    }catch{msgEl.textContent='이미지 저장을 지원하지 않는 환경입니다.';}
  });
  btnShare.addEventListener('click',async()=>{
    if(!lastSummary)return;
    const text=formatDuelShareText(lastSummary,shareUrl());
    try{
      if(view?.navigator?.share){await view.navigator.share({title:'MOONFOREST 1:1 결투',text});msgEl.textContent='공유창을 열었습니다.';return;}
      if(view?.navigator?.clipboard?.writeText){await view.navigator.clipboard.writeText(text);msgEl.textContent='기록과 도전 링크를 클립보드에 복사했습니다!';return;}
    }catch{}
    msgEl.textContent=text;
  });

  const onKey=event=>{
    if(disposed||event.repeat)return;
    if((event.key==='r'||event.key==='R')&&(phase==='victory'||phase==='defeat')){event.preventDefault();void start();}
  };
  view?.addEventListener?.('keydown',onKey);

  return {
    boss:spec.kind,
    get phase(){return phase;},
    get active(){return phase==='fighting'||phase==='starting'||phase==='victory'||phase==='defeat';},
    get summary(){return lastSummary;},
    start,
    noteCombat(){if(phase==='fighting')syncHudCounters();},
    noteDefeat(event){
      if(phase!=='fighting')return false;
      if(event?.kind&&event.kind!==spec.kind)return false;
      finish(true);return true;
    },
    interceptDeath(){
      if(phase!=='fighting')return false;
      finish(false);return true;
    },
    update(dt){
      if(disposed||phase!=='fighting'||!(dt>0))return;
      elapsed+=dt;
      const tenth=Math.floor(elapsed*10);
      if(tenth!==lastTenth){lastTenth=tenth;timeEl.textContent=formatDuelTime(elapsed);}
    },
    inspect(){return {boss:spec.kind,phase,elapsed:Math.round(elapsed*10)/10,summary:lastSummary};},
    dispose(){
      if(disposed)return;disposed=true;generation++;
      view?.removeEventListener?.('keydown',onKey);
      hud.remove();overlay.remove();style.remove();
    },
  };
}
