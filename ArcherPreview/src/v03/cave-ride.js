// The cave weighed on the device it is opened on: ?preview=cave (cave-preview.js) and nowhere else. On a phone nobody finds his way through menus for this, so the lens goes by itself:
// in each of five rooms it turns once round her as one plays (how many pictures a second, the longest wait between two), and once more while every picture is followed until the chip has
// finished it. That is what one picture costs; the game's own limit of 30, 45 or 60 pictures a second would hide it. At the end two lines in plain words, the same for the other cave if
// that has been weighed too (it is another page: ?cave=old, ?cave=new), and a button that copies them. No beasts meanwhile: they would bite her while she stands. Korean only: it is for the author.
import {textureMemoryTotals} from '../texture-memory.js';
import {CAVE_NEW} from './cave-new/switch.js';
import {REVIEW_PLACES} from './cave-new/review.js';

/** Seconds in every room: after the jump nothing counts, a turn as one plays, a turn in which each picture is followed to its end. In the first room the page has just come in: it gets `first` more to finish that. */
export const RIDE=Object.freeze({first:3.8,settle:1.2,play:6,weigh:5});
const place=(name,x,z,look,more={})=>Object.freeze({name,x,z,look:Object.freeze(look),...more});
/** Five rooms of either cave, as much alike as they are: where one comes in, the great view, the hall below, the laboratory, the altar. (The old one's: the buttons of its review bar.) */
export const PLACES=Object.freeze({
 new:Object.freeze(['입구','달빛 벼랑','마나석 홀','실험실','성소'].map(name=>REVIEW_PLACES.find(p=>p.name===name))),
 old:Object.freeze([place('입구',-42,43,[-34,34]),place('호수',-16.6,21.8,[-22.5,10.1],{radius:9.8,beta:1.16}),place('중앙다리',-12.6,-10.5,[-20,5.1],{radius:9.8,beta:1.16}),
  place('실험실',-35,-13,[-35,-22]),place('성소',29,-19.5,[29,-39.5],{radius:10.5,beta:1.14})]),
});
const NAME={new:'새 동굴',old:'예전 동굴'},KEPT='moonforest-cave-ride-v1';
/** What the address asks: ?ride=1 anywhere, ?ride=0 nowhere; else a phone begins by itself. */
export const ridesByItself=(search,touch)=>{let word=null;try{word=new URLSearchParams(search??'').get('ride');}catch{/* no address */}return word==='1'||word!=='0'&&touch===true;};

const tally=()=>({n:0,sum:0,most:0,all:[]}),add=(t,ms)=>{t.n++;t.sum+=ms;if(ms>t.most)t.most=ms;t.all.push(ms);},mean=t=>t.n?t.sum/t.n:null;
const join=list=>list.reduce((o,t)=>({n:o.n+t.n,sum:o.sum+t.sum,most:Math.max(o.most,t.most),all:o.all.concat(t.all)}),tally());
const near=(t,share)=>{if(!t.n)return null;const all=t.all.slice().sort((a,b)=>a-b);return all[Math.min(all.length-1,Math.ceil(all.length*share)-1)];};
const one=v=>v===null?'-':v.toFixed(1),whole=v=>v===null?'-':String(Math.round(v));
const rate=t=>t.sum>0?1000*t.n/t.sum:null;

/** A ride's numbers in words: two lines to read, the others for whoever gets the copy. */
export function rideWords(kept){
 const name=NAME[kept.cave],gaps=join(kept.rooms.map(r=>r.gaps)),costs=join(kept.rooms.map(r=>r.costs)),sums=join(kept.rooms.map(r=>r.sums)),cost=mean(costs);
 const lines=[
  `${name}: 한 장 평균 ${one(cost)} ms, 가장 무거운 장 ${one(costs.n?costs.most:null)} ms (1초에 ${whole(rate(gaps))}장, 가장 긴 멈춤 ${whole(gaps.n?gaps.most:null)} ms)`,
  `${name}: 그림 메모리 ${kept.memory??'-'} MB, 들어오는 데 ${kept.cameIn===null?'-':(kept.cameIn/1000).toFixed(kept.cameIn<9950?1:0)}초 (${kept.fetched===null?'받은 양은 모름':kept.fetched<.5?'받아 둔 것으로':'새로 받은 것 '+Math.round(kept.fetched)+' MB'})`,
 ];
 const more=[
  `${name}, 방마다 평균 ms / 가장 무거운 장 / 1초에 몇 장: `+kept.rooms.map(r=>`${r.name} ${one(mean(r.costs))}/${one(r.costs.n?r.costs.most:null)}/${whole(rate(r.gaps))}`).join(' · '),
  `${name}, 셈 ${one(mean(sums))} ms + 칩 ${one(cost===null?null:Math.max(0,cost-mean(sums)))} ms, 백 장 중 아흔다섯은 ${one(near(costs,.95))} ms 안 · 그림 ${kept.size} · 화질 단계 ${kept.level.join('→')||'모름'} · 한도 ${kept.limit??'없음'} · ${costs.n?'':'이 기기는 칩의 시간을 알려 주지 않음 · '}${kept.chip} · ${kept.device} · ${kept.at}`,
 ];
 return {lines,more};
}

export function createCaveRide({doc,view,api,jump,cameIn=null,isNew=CAVE_NEW,places=PLACES[isNew?'new':'old'],seconds=RIDE,now=()=>performance.now(),onEnd=null}){
 const cave=isNew?'new':'old',scene=api.world.scene,engine=scene.getEngine(),rooms=places.map(p=>({name:p.name,gaps:tally(),costs:tally(),sums:tally()}));
 let on=false,at=-1,phase=null,since=0,turned=0,seen=null,began=null,last=null,drew=false,skip=0,memory=0,ends=[],passed=0,first=true,channel=null,level=[],eyes=[],bar=null,card=null,lock=null;
 const store=()=>{try{return view?.sessionStorage??null;}catch{return null;}};
 const read=()=>{try{const all=JSON.parse(store()?.getItem(KEPT)??'{}');return all&&typeof all==='object'?all:{};}catch{return {};}};

 // The chip works on after the game has said what is to be drawn. A fence set behind the picture is passed when the picture is done; it is looked for between two tasks and never waited
 // for in one (a call that waits holds some chips up for half a second). A picture's time runs from its beginning, or from the end of the one before it if the chip was still busy with that.
 function follow(room,own){
  const gl=engine._gl;let fence=null;if(!gl?.fenceSync||ends.length>7)return;try{fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();}catch{/* none */}if(!fence)return;
  ends.push({fence,from:began,own,room,counts:!first});first=false;if(ends.length===1)channel?.port2.postMessage(0);
 }
 function look(){
  const gl=engine._gl;
  while(ends.length){
   const p=ends[0],t=now(),lost=!on||gl.isContextLost?.()===true||t-p.from>3000;if(!lost&&gl.getSyncParameter(p.fence,gl.SYNC_STATUS)!==gl.SIGNALED){channel?.port2.postMessage(0);return;}
   ends.shift();gl.deleteSync(p.fence);if(!lost&&p.counts&&!doc?.hidden){add(p.room.costs,t-Math.max(p.from,passed));add(p.room.sums,p.own);}passed=t;
  }
 }
 function begin(){began=now();drew=false;}
 function end(){
  if(!on||!drew||began===null)return;const own=now()-began,gap=last===null?null:began-last;last=began;
  if(doc?.hidden||gap>3000){skip=3;first=true;}if(skip>0){skip--;return;}
  if(phase==='play'){if(gap!==null)add(rooms[at].gaps,gap);}else if(phase==='weigh')follow(rooms[at],own);
 }
 function enter(next){phase=next;since=now();turned=0;first=true;skip=next==='settle'?0:2;}
 function room(k){
  if(k>=places.length){finish();return;}
  at=k;jump(places[k]);enter('settle');say();
 }
 function gauge(){const m=textureMemoryTotals(engine)?.megabytes;if(m>memory)memory=m;const l=api.vitals?.()?.level;if(Number.isFinite(l)&&l!==level.at(-1))level.push(l);}

 function start(){
  if(on||!places.length)return false;on=true;if(typeof MessageChannel==='function'){channel=new MessageChannel();channel.port1.onmessage=look;}
  api.world.chapterResidents?.rest?.(true);api.input?.setSuspended?.(true);if(doc?.documentElement)doc.documentElement.dataset.v03Cinema='';
  eyes=[[engine.onBeginFrameObservable,begin],[scene.onAfterRenderObservable,()=>{drew=true;}],[engine.onEndFrameObservable,end]].map(([what,fn])=>{const o=what.add(fn);return ()=>what.remove(o);});
  try{view?.navigator?.wakeLock?.request?.('screen').then(l=>{if(on)lock=l;else void l.release();},()=>{});}catch{/* the screen may go dark: said on the bar */}
  gauge();room(0);return true;
 }
 function update(){
  if(!on)return;
  // (The game may have stood still meanwhile, behind a window or because the phone was turned: that is not the ride's time.)
  const at0=now();if(seen!==null&&at0-seen>700)since+=at0-seen-700;seen=at0;
  const t=(at0-since)/1000,long=seconds[phase]+(phase==='settle'&&at===0?seconds.first??0:0),camera=api.world.camera;
  // Once round, whatever the pictures cost: by the clock, not by the pictures.
  if(phase!=='settle'&&camera){const share=Math.min(1,t/long);camera.alpha+=(share-turned)*Math.PI*2;turned=share;}
  if(t<long)return;
  if(phase==='settle')enter('play');else if(phase==='play')enter('weigh');else{gauge();room(at+1);}
 }
 function stop(){
  if(!on)return;on=false;phase=null;for(const close of eyes)close();eyes=[];look();channel?.port1.close();channel=null;void lock?.release?.();lock=null;bar?.remove();bar=null;
  api.world.chapterResidents?.rest?.(false);api.input?.setSuspended?.(false);if(doc?.documentElement)delete doc.documentElement.dataset.v03Cinema;
 }
 function finish(){
  let fetched=null;try{const all=view.performance.getEntriesByType('resource');if(all.length)fetched=all.reduce((sum,e)=>sum+(e.transferSize||0),0)/1048576;}catch{/* not told */}
  const kept={cave,rooms,cameIn,fetched,memory:memory||null,level,size:engine.getRenderWidth()+'x'+engine.getRenderHeight(),limit:Number.isFinite(engine.maxFPS)?engine.maxFPS:null,
   chip:engine.getGlInfo?.()?.renderer||'칩 이름 없음',device:/\(([^)]*)\)/.exec(view?.navigator?.userAgent??'')?.[1]??'',at:new Date().toLocaleString('ko-KR')};
  stop();const words=rideWords(kept),all=read();all[cave]=words;try{store()?.setItem(KEPT,JSON.stringify(all));}catch{/* the other page will show only its own */}
  show({[cave]:words,...all});onEnd?.(words);
 }

 // ----- what one sees
 const make=(tag,css,text)=>{const el=doc.createElement(tag);el.style.cssText=css;if(text!==undefined)el.textContent=text;return el;};
 const FONT='font:600 15px/1.5 var(--v03-font,system-ui,sans-serif);color:#f3ecff;word-break:keep-all;',BUTTON=FONT+'flex:none;white-space:nowrap;min-height:46px;padding:10px 18px;border-radius:999px;border:1px solid rgba(255,255,255,.28);background:rgba(116,74,184,.5);cursor:pointer;touch-action:manipulation;';
 function say(){
  if(!doc?.createElement)return;
  if(!bar){
   bar=make('aside','position:fixed;left:0;right:0;margin:0 auto;width:fit-content;max-width:94vw;box-sizing:border-box;bottom:max(14px,calc(env(safe-area-inset-bottom) + 8px));z-index:870;display:flex;align-items:center;gap:12px;padding:8px 10px 8px 18px;border-radius:32px;background:rgba(14,12,24,.84);border:1px solid rgba(196,170,255,.38);'+FONT);
   const text=make('span',''),quit=make('button',BUTTON,'그만');quit.type='button';quit.addEventListener('click',()=>{stop();onEnd?.(null);});bar.append(text,quit);doc.body.append(bar);
  }
  bar.firstChild.textContent=`${NAME[cave]} 재는 중: ${places[at].name} (${at+1}/${places.length}). 만지지 않으셔도 됩니다. 화면이 어두워지면 살짝 건드려 주세요.`;
 }
 function show(all){
  if(!doc?.createElement)return;card?.remove();
  const order=['new','old'].filter(k=>all[k]?.lines),missing=cave==='new'?'old':'new',text=order.flatMap(k=>all[k].lines).join('\n')+'\n'+order.flatMap(k=>all[k].more).join('\n');
  card=make('aside','position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:870;box-sizing:border-box;width:min(640px,94vw);max-height:92vh;overflow:auto;padding:18px 20px;border-radius:18px;background:rgba(14,12,24,.94);border:1px solid rgba(196,170,255,.45);box-shadow:0 10px 40px rgba(0,0,0,.6);'+FONT);
  card.append(make('div','font-size:18px;margin-bottom:8px;',order.length>1?'두 동굴을 다 쟀습니다':NAME[cave]+'을 다 쟀습니다'));
  for(const k of order)for(const line of all[k].lines)card.append(make('p','margin:0 0 8px;user-select:text;-webkit-user-select:text;',line));
  card.append(make('p','margin:0 0 12px;font-weight:400;font-size:13px;opacity:.75;','몬스터 없이, 다섯 방을 두 바퀴씩 돌며 잰 값입니다. 복사하면 방마다 잰 값도 함께 담깁니다.'));
  const row=make('div','display:flex;flex-wrap:wrap;gap:10px;'),button=(label,fn)=>{const b=make('button',BUTTON,label);b.type='button';b.addEventListener('click',()=>fn(b));row.append(b);return b;};
  button('숫자 복사',b=>{
   const byHand=()=>{let box=card.querySelector('textarea');if(!box){box=make('textarea','width:100%;height:96px;margin-top:12px;box-sizing:border-box;font:13px/1.4 system-ui,sans-serif;');box.readOnly=true;card.append(box);}box.value=text;box.focus?.();box.select?.();box.setSelectionRange?.(0,text.length);b.style.whiteSpace='normal';b.textContent='아래 글을 길게 눌러 복사해 주세요';};
   try{const done=view.navigator.clipboard.writeText(text);done.then(()=>{b.textContent='복사했습니다';},byHand);}catch{byHand();}
  });
  if(!all[missing])button(NAME[missing]+'도 재기 (1분)',()=>{const url=new URL(view.location.href);url.searchParams.set('cave',missing);url.searchParams.set('preview','cave');url.searchParams.set('ride','1');url.searchParams.delete('character');view.location.replace(url.href);});
  button('둘러보기',()=>{card?.remove();card=null;});
  card.append(row);doc.body.append(card);
 }
 return {start,update,stop,get on(){return on;},get card(){return card;},dispose(){stop();card?.remove();card=null;},inspect:()=>({on,at,phase,rooms:rooms.map(r=>({name:r.name,gaps:r.gaps.n,costs:r.costs.n}))})};
}
