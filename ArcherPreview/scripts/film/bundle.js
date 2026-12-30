window.N18_FILES={"kit":function(){(()=>{const G=globalThis;if(G.F18)return;
const [W,H]=G.F18_SIZE??[1920,1080],DRY=!!G.__clk&&typeof G.__clk.step==='function'&&typeof G.VideoEncoder!=='function';   // DRY: the stand-in page in Node (n18/dry): everything but the pictures
const now0=performance.now.bind(performance),date0=Date.now.bind(Date),timer=(G.F18_TIMER??G.setTimeout).bind(G),R=ms=>new Promise(r=>timer(r,ms));
const Q=()=>G.moonforestQA,V=()=>G.moonforestV03,w=()=>Q().world,P=()=>Q().player,E=()=>Q().engine,S=()=>w().scene,cam=()=>w().camera,$=s=>document.querySelector(s);
const say=[];for(const k of ['error','warn']){const o=console[k];console[k]=(...a)=>{const t=a.map(x=>x?.stack||String(x)).join(' ');if(!/vibrate|GL Driver|GPU stall/.test(t)&&say.length<40)say.push(k+' '+t.slice(0,200));return o.apply(console,a);};}
const T={on:false,t:0,off:0,q:new Map(),id:5e6,raf:null,caf:null,now:null,date:null};
async function clock(){
 if(T.on)return;T.on=true;T.t=performance.now();T.off=Date.now()-T.t;T.now=performance.now;T.date=Date.now;T.raf=G.requestAnimationFrame;T.caf=G.cancelAnimationFrame;
 performance.now=()=>T.t;Date.now=()=>Math.round(T.off+T.t);G.requestAnimationFrame=f=>{T.q.set(++T.id,f);return T.id;};G.cancelAnimationFrame=i=>{if(!T.q.delete(i))T.caf?.call(G,i);};
 for(let i=0;i<300&&!T.q.size;i++){if(DRY)G.__clk.pump();await R(DRY?0:20);}   // the picture that was asked for before
}
const D={on:false,q:new Map(),id:9e6,moved:new Map(),set:null,clear:null};
function timers(on){if(on===D.on)return;D.on=on;if(on){D.set=G.setTimeout;D.clear=G.clearTimeout;G.setTimeout=(f,ms=0,...a)=>{if(typeof f!=='function')return D.set.call(G,f,ms,...a);const id=++D.id;D.q.set(id,[T.t+Math.max(0,+ms||0),f,a]);return id;};G.clearTimeout=i=>{if(D.q.delete(i))return;const m=D.moved.get(i);D.clear.call(G,m??i);};}
 else{G.setTimeout=D.set;const c=D.clear;G.clearTimeout=i=>{const m=D.moved.get(i);if(m!==undefined)D.moved.delete(i);c.call(G,m??i);};for(const [id,[at,f,a]] of D.q)D.moved.set(id,D.set.call(G,f,Math.max(0,at-T.t),...a));D.q.clear();}}
function beat(ms){T.t+=ms;if(D.on&&D.q.size){const due=[...D.q].filter(e=>e[1][0]<=T.t).sort((a,b)=>a[1][0]-b[1][0]);for(const [id,[,f,a]] of due)if(D.q.delete(id))try{f(...a);}catch(e){if(say.length<40)say.push('timer '+String(e.stack||e).slice(0,240));}}
 const q=T.q;T.q=new Map();for(const f of q.values())try{f(T.t);}catch(e){if(say.length<40)say.push('frame '+String(e.stack||e).slice(0,240));}}
const gate=new MessageChannel(),line=[];gate.port1.onmessage=()=>line.shift()?.();const breathe=()=>DRY?new Promise(r=>setImmediate(r)):new Promise(r=>{line.push(r);gate.port2.postMessage(0);});
let steps=0;
async function step(ms=1000/60){const e=E(),id=e.frameId;K.before?.();beat(ms);for(let i=0;i<6&&e.frameId===id;i++)beat(.02);await breathe();if(++steps%10===0)await R(DRY?0:2);}
async function run(n,each){for(let i=0;i<n;i++){each?.(i);await step();}}
const Z={on:false};
function size(){const e=E(),cv=e.getRenderingCanvas();if(!Z.on){Z.on=true;Z.style=document.createElement('style');Z.style.textContent='canvas#viewport{width:'+W+'px!important;height:'+H+'px!important;max-width:none!important;max-height:none!important}dialog.mf-town-shop.is-bench{position:fixed!important;inset:0 auto auto 0!important;margin:0!important;width:'+W+'px!important;height:'+H+'px!important;max-width:none!important;max-height:none!important}';document.head.append(Z.style);
  Z.level=e.getHardwareScalingLevel();Z.set=e.setHardwareScalingLevel;Z.resize=e.resize;Z.max=Object.getOwnPropertyDescriptor(e,'maxFPS');Z.set.call(e,1);e.setHardwareScalingLevel=()=>{};e.resize=()=>{};try{Object.defineProperty(e,'maxFPS',{configurable:true,get:()=>undefined,set(){}});}catch{}}
 if(e.getRenderWidth()!==W||e.getRenderHeight()!==H)e.setSize(W,H,true);return [cv.width,cv.height];}
const L={on:false,p:[0,0,0],t:[0,1,1],fov:.65,far:null,focus:{x:0,y:0,z:0,snap:true,free:true}},LIM=['lowerRadiusLimit','upperRadiusLimit','lowerBetaLimit','upperBetaLimit','minZ','fov'];
function aim(){const c=cam();if(!L.kept){L.kept={};for(const k of LIM)L.kept[k]=c[k];}
 const [px,py,pz]=L.p;let [tx,ty,tz]=L.t,dx=px-tx,dy=py-ty,dz=pz-tz,r=Math.hypot(dx,dy,dz)||1;if(L.far!==null&&r>L.far){const k=L.far/r;dx*=k;dy*=k;dz*=k;tx=px-dx;ty=py-dy;tz=pz-dz;r=L.far;}
 c.lowerRadiusLimit=.2;c.upperRadiusLimit=400;c.lowerBetaLimit=.005;c.upperBetaLimit=3.135;c.minZ=Math.min(L.kept.minZ,.1);c.fov=L.fov;c.alpha=Math.atan2(dz,dx);c.beta=Math.acos(Math.max(-1,Math.min(1,dy/r)));c.radius=r;
 L.focus.x=tx;L.focus.y=ty;L.focus.z=tz;return L.focus;}
function hang(){if(L.hung)return;L.hung=true;for(const v of new Set([V(),w().v03].filter(Boolean))){let o=v,d=null;while(o&&!(d=Object.getOwnPropertyDescriptor(o,'cameraFocus')))o=Object.getPrototypeOf(o);Object.defineProperty(v,'cameraFocus',{configurable:true,get(){return L.on?aim():d?.get?.call(v)??null;}});
  let q=v,m=null;while(q&&!(m=Object.getOwnPropertyDescriptor(q,'pilotMovement')))q=Object.getPrototypeOf(q);Object.defineProperty(v,'pilotMovement',{configurable:true,get(){return K.stick??m?.get?.call(v)??null;}});}}
let signs=null,seen=0;const SIGN=/guide|quest-marker|foot-ring|errand|wisp|trail-light|marker|aim-|crosshair|name-plate|speech/i,KEEP=/^(look|lk)|wood|tree|rail/i;
function bare(){const s=S();if(!signs||s.meshes.length!==seen){seen=s.meshes.length;signs=s.meshes.filter(m=>SIGN.test(m.name)&&!KEEP.test(m.name));}for(const m of signs)if(m.isVisible)K.mask(m);if(K.rules.length&&steps%10===0)K.sweep();if(K.calm&&steps%6===0)K.quiet();for(const m of K.hidden.keys())if(m.isVisible)m.isVisible=false;
 // its dust is no mesh, and the game asks for new grains in every picture: during a shot they are not given
 for(const p of s.particleSystems??[])if(!dust.has(p)&&SIGN.test(p.name)){dust.set(p,p.emitRate);Object.defineProperty(p,'emitRate',{configurable:true,enumerable:true,get:()=>0,set:v=>{dust.set(p,v);}});p.reset?.();}}
const dust=new Map();
function lights(){const y=w().sky?.mesh?.rotation?.y??0,m=w().sky?.material,q=m?._vectors3,t=w().look?.look?.ctx?.light?.sun?.toward;if(!y||!q||!t)return;const c=Math.cos(y),s=Math.sin(y),l=Math.hypot(t.x,t.z)||1;
 for(const n of ['sunDirection','moonDirection']){const d=q[n];if(!d||d.y<-.5)continue;const f=Math.hypot(d.x,d.z);if(f<.02)continue;const X=c*d.x+s*d.z,Z=c*d.z-s*d.x;if((X*t.x+Z*t.z)/l/f>.998)continue;const x=t.x/l*f,z=t.z/l*f,v=d.clone();v.x=c*x-s*z;v.z=s*x+c*z;m.setVector3(n,v);}}
const tip=()=>{const b=w().v03Longsword;const m=b?.holds?b.biomech?.metrics?.tipWorld:null;return m&&Number.isFinite(m.x)?m:null;};function seenAt(x,y,z){const m=S().getTransformMatrix().m,q=x*m[3]+y*m[7]+z*m[11]+m[15];return [(1+(x*m[0]+y*m[4]+z*m[8]+m[12])/q)*W/2,(1-(x*m[1]+y*m[5]+z*m[9]+m[13])/q)*H/2,q];}
const K=G.F18={W,H,R,T,L,DRY,say,hidden:new Map(),rules:[],shots:{},done:{},rec:null,stick:null,before:null,
 clock,beat,step,run,size,hang,seenAt,world:w,me:P,foes:()=>(Q().battle?.encounters??[]).filter(f=>f.active&&f.brain?.hp>0),
 H:(x,z)=>w().terrain?.heightAt?.(x,z)??0,
 look(p,t,fov=.65,far=null){hang();L.p=p;L.t=t;L.fov=fov;L.far=far;L.on=true;},told(){L.on=false;if(L.kept){const c=cam();for(const k of LIM)c[k]=L.kept[k];L.kept=null;}},
 // a point ahead, to her RIGHT and up of somebody who stands at p and looks the way of yaw (0 = +z; as the sets of the told scenes reckon it: stage-director.js spot)
 from(p,yaw,ahead,right,up){const s=Math.sin(yaw),c=Math.cos(yaw);return [p.x+s*ahead+c*right,p.y+up,p.z+c*ahead-s*right];},
 ease:t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},mix:(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),
 // softly after somebody who walks: k a picture (60 a second)
 soft(k=.12,ky=.06){let s=null;return p=>{s=s?[s[0]+(p.x-s[0])*k,s[1]+(p.y-s[1])*ky,s[2]+(p.z-s[2])*k]:[p.x,p.y,p.z];return {x:s[0],y:s[1],z:s[2]};};},
 // after somebody who runs: a place that follows softly, and the way she goes (out of her steps, not out of where she looks). f(p) -> {x,y,z,h:{x,z}}
 chase({k=.16,ky=.10,turn=.05,way=[.79,.61]}={}){let s=null,l=null,hx=way[0],hz=way[1];return p=>{if(l){const x=p.x-l[0],z=p.z-l[1],d=Math.hypot(x,z);if(d>.02&&d<1){hx+=(x/d-hx)*turn;hz+=(z/d-hz)*turn;}}l=[p.x,p.z];s=s?[s[0]+(p.x-s[0])*k,s[1]+(p.y-s[1])*ky,s[2]+(p.z-s[2])*k]:[p.x,p.y,p.z];const n=Math.hypot(hx,hz)||1;return {x:s[0],y:s[1],z:s[2],h:{x:hx/n,z:hz/n}};};},
 yaw:(dx,dz)=>Math.atan2(dx,dz),
 put(x,z,yaw=0){V().debug.teleport(x,z,yaw);const p=P();p.position.set(x,K.H(x,z),z);p.rotation.y=yaw;},
 // the same without the game's teleport: debug.teleport empties the list of beasts (photo, 31 Dec, 0:40: 19 to 0). Whoever needs a beast uses this once it is there
 place(x,z,yaw=null){const p=P();p.position.set(x,K.H(x,z),z);if(yaw!==null)p.rotation.y=yaw;},
 // walks or runs a way of the map, whichever way the lens looks (camera.alpha turns the keys)
 go(dx,dz,share=1){hang();const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;if(L.on)aim();const a=cam().alpha,s=K.stick??={x:0,y:0,run:false};s.y=-(dx*Math.cos(a)+dz*Math.sin(a))*share;s.x=(dx*Math.sin(a)-dz*Math.cos(a))*share;},
 stop(){hang();K.stick={x:0,y:0,run:false};},loose(){K.stick=null;},
 // along places [x,z] one after the other; gives back true at the last one
 way(list,near=1.2){let i=0;return ()=>{const p=P().position;while(i<list.length&&Math.hypot(list[i][0]-p.x,list[i][1]-p.z)<near)i++;if(i>=list.length){K.stop();return true;}K.go(list[i][0]-p.x,list[i][1]-p.z);return false;};},
 key(code,type='keydown'){const e=()=>new KeyboardEvent(type,{code,key:code.startsWith('Key')?code.slice(3).toLowerCase():code,bubbles:true,cancelable:true});if(DRY)G.dispatchEvent(Object.defineProperty(e(),'target',{value:document.body}));else (document.activeElement??document.body).dispatchEvent(e());},
 press(code,hold=3){K.key(code);K.later(hold,()=>K.key(code,'keyup'));},due:[],later(n,f){K.due.push([steps+n,f]);},
 lever:()=>w().v03Longsword?.lever,guard(name,o){const l=K.lever();l.clearStrikeCooldown?.();l.triggerGuard(name,{keepHolding:true,...o});},sheathe(){K.lever()?.releaseToIdle?.();},
 // the sword is put away at once and lies in its sheath (the game itself waits 2.6 s, then 1.1 s): for shots that begin with empty hands
 async away(){K.sheathe();await run(24);w().warriorScabbard?.resetPeaceful?.();await run(30);},
 // the hour and the weather of the shot. The story has hours of its own and sets them again whenever it likes (chapter-stage.js; the light jumped from 20 to 13 o'clock in the middle of a shot): until the shot ends nobody else may set them
 sky(hour,kind='clear'){const r=w().v03Remaster,N=['holdHour','holdWeather','setHour','setAutoWeather'];if(!K.skyKept){K.skyKept={r,f:N.map(n=>r[n])};}const [a,b,c,d]=K.skyKept.f;a?.call(r,true);b?.call(r,true);c.call(r,hour);d.call(r,kind,5,{instant:true});for(const n of N)r[n]=()=>true;},
 skyFree(){const q=K.skyKept;if(!q)return;K.skyKept=null;for(const [i,n] of ['holdHour','holdWeather','setHour','setAutoWeather'].entries())q.r[n]=q.f[i];},
 // the land in another season, at once; lie: how deep snow lies, fall: how thick it falls (0..1). null: as the story has it
 async season(name,lie,fall=0){const l=w().look;if(!l?.tell)return 'no new land';let over=false;const p=l.tell(name?{season:name,...(lie===undefined?{}:{lie}),fall}:null,8000).then(v=>{over=true;return v;});for(let i=0;i<900&&!over;i++){await step();if(i%6===0)await R(8);}await run(40);return await Promise.race([p,R(1)]);},
 parts:()=>w().look?.look?.parts??[],part:n=>K.parts().find(p=>p.name===n)?.part??null,
 // nobody attacks and nobody is seen: also those who come later (the big bears come after the wolves); wake(f): this one all the same
 quiet(){K.calm=true;for(const f of Q().battle?.encounters??[])if(!K.awake.has(f)){if(!f.__q){f.__q=f.update;f.update=()=>{};}f.actor?.setEnabled?.(false);}},wake(f){if(!f)return;K.awake.add(f);if(f.__q){f.update=f.__q;f.__q=null;}f.actor?.setEnabled?.(true);},awake:new Set(),calm:false,
 safe(){const c=Q().battle?.combat;if(c){c.maxHp=Math.max(c.maxHp??0,99999);c.hp=c.maxHp;}},
 // who stands in the way of the picture: root name pattern of the figure. Only what is visible at that moment is taken out, and each part gets back exactly what it had
 // (until 31 Dec, 0:30, everything of her was given back visible, also the old scabbard that the game keeps invisible: a grey sheath beside her). What becomes visible later in the shot goes too.
 // isVisible: no shadow either; layerMask: also in the picture in which the game turns it on again by itself (the marks over the heads)
 mask(m){if(K.hidden.has(m))return;K.hidden.set(m,m.layerMask);m.isVisible=false;m.layerMask=0;},unmask(m){const l=K.hidden.get(m);if(l===undefined)return;K.hidden.delete(m);m.layerMask=l;m.isVisible=true;},
 fits(m,re){let r=m;while(r.parent)r=r.parent;return re.test(r.name)||re.test(m.name);},
 sweep(){let n=0;for(const m of S().meshes)if(m.isVisible&&!K.hidden.has(m)&&K.rules.some(re=>K.fits(m,re))){K.mask(m);n++;}return n;},
 hide(re,on=true){let n=0;if(on){K.rules.push(re);n=K.sweep();}else{K.rules=K.rules.filter(r=>String(r)!==String(re));for(const m of [...K.hidden.keys()])if(K.fits(m,re)){K.unmask(m);n++;}}w().lighting?.staticShadows?.invalidate?.();return n;},
 // every tree stays whole, also one right before the lens or above it (the game takes such a one out of the picture: look/sky-veil.js): for shots that are built with it
 whole(){const v=w().look?.look?.ctx?.veil;if(!v?.trees||K.veil)return;K.veil=[v,v.update];v.trees(v.spots);v.update=()=>{};},
 unready(){const l=S().getActiveMeshes();let n=0;for(let i=0;i<l.length;i++)try{if(!l.data[i].isReady(true))n++;}catch{}return n;},
 async settle(n=40){await run(n);for(let i=0;i<240&&K.unready()>0;i++){beat(.02);await R(DRY?0:25);}await run(8);},
 async talkOver(){for(let i=0;i<60;i++){for(const b of document.querySelectorAll('button'))if(/^\s*(확인|닫기|괜찮아요)\s*$/.test(b.textContent)&&(b.checkVisibility?.()??false))b.click();if(!V().story?.dialogueOpen)return true;$('.v03-dialogue-next')?.click?.();await run(3);}return false;},
 // a told talk goes on by itself: every line stands for `least` seconds or `per` seconds a letter (the longer), or for as long as `hold[its number]` says; then the next. from: the first picture that counts. Call it before each picture
 tell({least=1.5,per=.075,hold={},stop=Infinity,said=null}={}){let line='',at=0,i=-1;return n=>{const t=K.words();if(!t){line='';return i;}if(t!==line){line=t;at=n;i++;said?.(i,t,n);return i;}
  if(i>=stop)return i;const need=(hold[i]??Math.max(least,t.replace(/^[^:]*: /,'').length*per))*60;if(n-at>=need){const b=$('.v03-dialogue-next');b?.click?.();if(K.words()===t)b?.click?.();at=n;}return i;};},
 // the talk is brought to the first line that has `re` in it, quickly and unseen (give back the line it stands at, '' when it is over)
 async until(re,most=2400){for(let i=0;i<most;i++){const t=K.words();if(t&&re.test(t))return t;if(t&&i%4===0){const b=$('.v03-dialogue-next');b?.click?.();}await step();if(i%40===0)await R(DRY?0:4);}return '';},
 // the scene on the stage: 'E27/moon tower'
 scene(){const q=V().director?.inspect?.();return q?.active?q.set+'/'+q.cam:'';},
 words(){const l=$('.v03-dialogue');if(!l||!V().story?.dialogueOpen||l.classList?.contains('is-away'))return '';return (($('.v03-dialogue-who')?.textContent??'')+': '+($('.v03-dialogue .v03-sr-only')?.textContent??'')).trim();},
 // a talk with somebody of the village by script: on through his lines until his choices stand; pick one; buttons of the open shop by their words
 beat4:async(n=6)=>{for(let i=0;i<n;i++){await run(4);await R(DRY?12:25);}},
 async menuOf(re){for(let i=0;i<80;i++){if(document.querySelectorAll('.v03-dialogue-choice').length)return true;if(V().story?.dialogueOpen)$('.v03-dialogue-next')?.click?.();else [...document.querySelectorAll('button')].filter(b=>re.test(b.textContent)&&(DRY||(b.checkVisibility?.()??true))).at(-1)?.click();await K.beat4(2);}return false;},
 async pick(n){const l=[...document.querySelectorAll('.v03-dialogue-choice')],b=typeof n==='number'?l.at(n):l.find(b=>n.test(b.textContent));await K.beat4(5);b?.click();await K.beat4(12);return b?.textContent??null;},
 async boot(){for(let i=0;i<900;i++){if(document.documentElement.dataset.v03Screen==='play'&&document.documentElement.dataset.loading===undefined&&G.moonforestQA?.player)break;const b=[...document.querySelectorAll('button')].find(b=>/^이어하기/.test(b.textContent.trim())&&(b.checkVisibility?.()??false));if(b&&i%20===0)b.click();if(DRY)G.__clk.pump();await R(DRY?0:100);}
  await clock();size();hang();K.before=()=>{for(let i=K.due.length-1;i>=0;i--)if(K.due[i][0]<=steps){const [,f]=K.due.splice(i,1)[0];f();}};S().onBeforeRenderObservable?.add?.(()=>{if(K.rec&&/^(run|setting)/.test(K.rec.state))lights();});await run(30);return JSON.stringify({map:w().mapId,size:[E().getRenderWidth(),E().getRenderHeight()],rika:!!w().newRika,step:V().story?.inspect?.().quest+'/'+V().story?.inspect?.().step,say:say.splice(0)});},
 // the told scene of the step begins when she stands at the step's place (a record without a place puts her at the map's entrance)
 async begin(){for(let i=0;i<30&&!K.words()&&!K.scene();i++)await run(4);if(K.words()||K.scene())return;const a=V().story?.log?.step?.()?.at;if(a&&Number.isFinite(a.x)&&Number.isFinite(a.z)){K.place(a.x,a.z);await run(40);}},
 // a told scene of chapter 2 with its own lens: the talk is brought to the line that has `at` in it (quickly, unseen), then the film begins; hold: seconds each line stands (0 = that first one); stop: at this line nothing more is pressed; hide: who stays out of the picture
 TOLD(name,{at,secs,hold={},stop=Infinity,most=9000,hide=null}){return K.shot(name,{secs,warm:0,told:true,set:async(k,r)=>{k.told();k.loose();await k.begin();const first=await k.until(at,most);if(!first)throw new Error('line not reached: '+at+', stands at '+(k.words()||'-')+', stage '+k.scene()+', step '+V().story?.inspect?.().quest+'/'+V().story?.inspect?.().step);if(hide)k.hide(hide);r.note={first:first.slice(0,60),stage:k.scene()};const tell=k.tell({hold,stop,said:(i,t,n)=>{r.marks['line'+(i+1)]=n;}});return (n,t,warm)=>{k.safe();if(!warm)tell(n);};}});},
 // ---- shots ----
 // def: {secs, who:'rika'|null (her laws), warm:pictures before the first, set:async k=>each}: set() puts everybody in place and gives back each(n,t): what is done before picture n (t seconds) and where the lens is
 shot(name,def){K.shots[name]={secs:4,who:null,warm:24,...def};return name+' ready';},
 list:()=>Object.keys(K.shots).map(n=>n+' '+K.shots[n].secs+' s'+(K.done[n]?' DONE':'')).join(' | '),
 async one(name,{film=true,at=null}={}){
  const d=K.shots[name];if(!d)return 'no such shot: '+name;await clock();size();const r=K.rec={name,n:0,of:Math.round(d.secs*60),state:'setting up',chunks:[],size:0,marks:{},lines:[],cuts:[],low:[],lens:[],blade:[],say:[],real:date0()};
  K.mark=(k,v)=>{r.marks[k]=v??r.n;};let enc=null,fail=null;const pics=[],cv=E().getRenderingCanvas();
  try{
   timers(true);const each=await d.set(K,r);await run(d.warm,i=>{each?.(0,0,true);bare();});await K.settle(0);r.state='run';
   if(film&&!DRY){enc=new VideoEncoder({output:c=>{const b=new Uint8Array(c.byteLength);c.copyTo(b);r.chunks.push(b);r.size+=b.length;},error:e=>{fail='encoder '+e;}});enc.configure({codec:'avc1.640033',width:W,height:H,bitrate:18e6,framerate:60,latencyMode:'quality',avc:{format:'annexb'}});}
   let told='',set='',soft=null,last=null,jerk=0,jerkAt=0,blade=null;const want=at?new Set(at.map(a=>Math.min(r.of-1,Math.round(a*(r.of-1))))):null;
   for(let n=0;n<r.of;n++){
    r.n=n;if(each?.(n,n/60)===false)break;bare();if(E().getRenderWidth()!==W||E().getRenderHeight()!==H){size();r.say.push('size set again at '+n);}
    if(n%6===0)for(let g=0;g<60&&K.unready()>0;g++){beat(.02);await R(DRY?0:16);}
    if('__draws' in G)G.__draws=!!want&&[0,1,2,3].some(k=>want.has(n+k));const e=E(),id=e.frameId;K.before?.();beat(1000/60);for(let i=0;i<6&&e.frameId===id;i++)beat(.02);steps++;
    if(enc){const f=new VideoFrame(cv,{timestamp:Math.round(n*1e6/60),duration:16667});enc.encode(f,{keyFrame:n%60===0});f.close();}
    if(want?.has(n)){const c=document.createElement('canvas');c.width=640;c.height=360;c.getContext('2d')?.drawImage(cv,0,0,640,360);pics.push([c,name+' '+(n/60).toFixed(1)+' s']);}
    // what was in this picture
    const c=cam(),eye=c.globalPosition,p=P().position,say1=K.words();if(say1&&say1!==told){told=say1;r.lines.push([n,say1.slice(0,60)]);}const q=V().director?.inspect?.(),s1=q?.active?q.set+'/'+q.cam:'';if(s1!==set){set=s1;r.cuts.push([n,s1]);}
    if(d.who==='rika'){const dist=Math.hypot(eye.x-p.x,eye.z-p.z),up=eye.y-p.y,rise=Math.asin(Math.max(-1,Math.min(1,(c.target.y-eye.y)/Math.max(.01,c.radius))));if(up<(dist<9?.98:.6)||rise>.06&&dist<9){r.low.push(n);if(r.low.length>3){fail='LOW LENS at '+n+': '+up.toFixed(2)+' m over her feet, '+(rise*57.3).toFixed(0)+' degrees up';break;}}}
    const b=tip();if(b&&blade){const v=Math.hypot(b.x-blade[0],b.y-blade[1],b.z-blade[2])*60,l=r.blade.at(-1);if(v>5){if(l&&n-l[1]<4){l[1]=n;l[2]=Math.max(l[2],+v.toFixed(1));}else r.blade.push([n,n,+v.toFixed(1)]);}}blade=b?[b.x,b.y,b.z]:null;
    const a=seenAt(p.x,p.y+1.2,p.z);if(K.skyKept){const o=w().v03Remaster?.hour;if(n===0)r.hour=o;else if(Math.abs(o-r.hour)>.02&&!r.hourJump){r.hourJump=[n,r.hour,o];r.say.push('THE HOUR JUMPS at '+n+': '+r.hour+' -> '+o);}}if(last){const v=[a[0]-last[0],a[1]-last[1]];if(soft){const j=Math.hypot(v[0]-soft[0],v[1]-soft[1]);if(j>jerk){jerk=j;jerkAt=n;}}soft=v;}last=a;if(n%30===0||n===r.of-1)r.lens.push([n,...L.p.map(v=>+v.toFixed(2)),Math.round(a[0]),Math.round(a[1]),+(seenAt(p.x,p.y,p.z)[1]-seenAt(p.x,p.y+1.64,p.z)[1]).toFixed(0)]);
    if(enc)while(enc.encodeQueueSize>4)await R(3);await breathe();if(n%8===0)await R(DRY?0:2);if(fail)break;
   }
   if(enc){await enc.flush();enc.close();}r.jerk=d.who?[+jerk.toFixed(2),jerkAt]:[0,0];r.state=fail?'STOPPED '+fail:'done';
  }catch(e){r.state='ERR '+String(e.stack||e).slice(0,500);try{enc?.close();}catch{}}
  finally{try{await d.end?.(K,r);}catch(e){r.say.push('end '+e);}timers(false);K.stop();for(const m of [...K.hidden.keys()])K.unmask(m);K.rules=[];if(K.veil){K.veil[0].update=K.veil[1];K.veil=null;}w().lighting?.staticShadows?.invalidate?.();K.skyFree();K.awake.clear();K.calm=false;for(const [p,n] of dust){delete p.emitRate;p.emitRate=n;}dust.clear();}
  r.say.push(...say.splice(0));r.took=Math.round((date0()-r.real)/100)/10;K.done[name]=r;if(film&&!DRY&&r.state==='done')await K.keep(name);r.pics=pics;return r;
 },
 film(name){K.job=K.one(name).catch(e=>{K.rec.state='ERR '+e;});return 'filming '+name;},
 queue(names=Object.keys(K.shots)){K.left=[...names];K.job=(async()=>{while(K.left.length){const n=K.left.shift();await K.one(n);}})().catch(e=>{K.rec.state='ERR '+e;});return 'filming '+names.length+': '+names.join(' ');},
 told13:r=>JSON.stringify({name:r.name,state:r.state,extra:r.extra?true:undefined,n:r.n+1,of:r.of,MB:+(r.size/1048576).toFixed(1),took:r.took,jerk:r.jerk,hour:r.hour,low:r.low.length,marks:r.marks,blade:r.blade,lines:r.lines,cuts:r.cuts,note:r.note,lens:r.lens,say:r.say}),
 async wait(ms=38000){const end=date0()+ms;while(date0()<end&&(K.left?.length||K.rec&&/^(run|setting)/.test(K.rec.state)))await R(200);const r=K.rec;if(!r)return 'nothing filmed yet';return /^(run|setting)/.test(r.state)||K.left?.length?JSON.stringify({now:r.name,n:r.n,of:r.of,state:r.state,left:K.left??[],finished:Object.keys(K.done)}):JSON.stringify(Object.values(K.done).map(r=>JSON.parse(K.told13(r))));},
 // numbers a shot has written down beside the film (the wolf's joints in every second picture, in points of 1920 x 1080): keep the answer as n18/<name>-extra.json
 extra:name=>{const r=K.done[name];return r?.extra?JSON.stringify(r.extra):'nothing extra for '+name;},
 pack(c,name,meta={}){let q=.86,u=c.toDataURL('image/webp',q);while(u.length>240000&&q>.3){q-=.08;u=c.toDataURL('image/webp',q);}let s=JSON.stringify({name,meta:{...meta,q:+q.toFixed(2)},jpg:u});if(s.length<170000)s=s.slice(0,-1)+',"pad":"'+'x'.repeat(170000-s.length)+'"}';return s;},
 async try(name,at=[0,.5,1],cols=3){const r=await K.one(name,{film:false,at});if(typeof r==='string')return r;const c=document.createElement('canvas');c.width=640*cols;c.height=360*Math.ceil(Math.max(1,r.pics.length)/cols);const g=c.getContext('2d');r.pics.forEach(([p,t],i)=>{const x=i%cols*640,y=Math.floor(i/cols)*360;g.drawImage(p,x,y);g.fillStyle='rgba(0,0,0,.6)';g.fillRect(x,y,190,20);g.fillStyle='#ff8';g.font='14px sans-serif';g.fillText(t,x+5,y+15);});delete K.done[name];return DRY?K.told13(r):K.pack(c,'TRY_'+name,JSON.parse(K.told13(r)));},
 async sheet(name,cols=4,rows=3){const r=K.done[name];if(!r?.chunks.length)return 'no film of '+name;const n=cols*rows,c=document.createElement('canvas');c.width=cols*480;c.height=rows*270;const g=c.getContext('2d');g.font='14px sans-serif';const want=new Map(Array.from({length:n},(_,i)=>[Math.round(i*(r.chunks.length-1)/(n-1)),i]));
  const dec=new VideoDecoder({output:f=>{const k=Math.round(f.timestamp*60/1e6),i=want.get(k);if(i!==undefined){const x=i%cols*480,y=Math.floor(i/cols)*270;g.drawImage(f,x,y,480,270);g.fillStyle='rgba(0,0,0,.6)';g.fillRect(x,y,70,18);g.fillStyle='#ff8';g.fillText((k/60).toFixed(2)+' s',x+4,y+14);}f.close();},error:e=>say.push('decoder '+e)});dec.configure({codec:'avc1.640033'});
  for(let i=0;i<r.chunks.length;i++){dec.decode(new EncodedVideoChunk({type:i%60===0?'key':'delta',timestamp:Math.round(i*1e6/60),data:r.chunks[i]}));while(dec.decodeQueueSize>12)await R(3);}await dec.flush();return K.pack(c,'N18_'+name,JSON.parse(K.told13(r)));},
 async keep(name){try{const d=await navigator.storage.getDirectory(),h=await d.getFileHandle('film18-'+name+'.h264',{create:true}),o=await h.createWritable();await o.write(new Blob(K.done[name].chunks));await o.close();}catch(e){K.done[name].say.push('store '+e);}},
 save(name){const r=K.done[name];if(!r?.chunks.length)return 'no film of '+name;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(r.chunks,{type:'application/octet-stream'}));a.download='moonforest-'+name+'.h264';document.body.append(a);a.click();return name+' '+(r.size/1048576).toFixed(1)+' MB';},
 free(){K.told();K.loose();if(Z.on){const e=E();Z.on=false;Z.style.remove();e.setHardwareScalingLevel=Z.set;e.resize=Z.resize;try{delete e.maxFPS;if(Z.max)Object.defineProperty(e,'maxFPS',Z.max);}catch{}e.setHardwareScalingLevel(Z.level);e.resize(true);}
  if(T.on){T.on=false;performance.now=T.now;Date.now=T.date;G.requestAnimationFrame=T.raf;G.cancelAnimationFrame=T.caf;const q=T.q;T.q=new Map();for(const f of q.values())G.requestAnimationFrame(f);}return 'free';},
};
})();typeof F18
},
"c1-enter":function(){F18.EL=ph=>(globalThis.moonforestQA.battle?.encounters??[]).find(f=>f.kind==='elena'&&f.active&&f.brain&&(ph===2?f.phase===2:f.phase!==2));
F18.beside=u=>[-u[1],u[0]];
F18.cutting=()=>{const s=globalThis.moonforestV03.story;return !!(s?.cutActive||s?.dialogueOpen||F18.words());};
F18.fight=async(k,ph=1,most=5200)=>{for(let i=0;i<most/4;i++){const f=k.EL(ph);if(f&&f.brain.hp>0&&!k.cutting()&&!f.storyHold&&f.engaged!==false)return f;
  const one=k.EL(1);if(k.words()){if(i%3===0)document.querySelector('.v03-dialogue-next')?.click?.();}else if(!k.cutting()){if(ph===2&&one?.brain.hp>0&&one.engaged!==false){one.brain.hp=0;}else if(i%30===0&&!(one?.engaged))(i===0?k.put:k.place)(29.5,-22.2,Math.PI);}k.safe();await k.run(4);if(i%6===0)await k.R(k.DRY?0:4);}
 throw new Error('she does not fight (part '+ph+'): '+JSON.stringify([k.words(),k.cutting(),!!k.EL(1),!!k.EL(2)]));};
F18.shot('c1-enter',{secs:14,warm:0,set:async(k,r)=>{k.told();k.put(29.4,-12.8,Math.PI);await k.run(90);k.place(29.5,-22.3,Math.PI);for(let i=0;i<1200&&!k.words();i++){await k.run(1);if(i%8===0)await k.R(k.DRY?0:4);}
 r.note={first:k.words().slice(0,60),stage:k.scene(),rika:[k.me().position.x.toFixed(2),k.me().position.z.toFixed(2)]};const tell=k.tell({hold:{0:9,1:20},stop:1,said:(i,t,n)=>{if(i===1)r.marks.grief=n;}});r.marks.face=186;return (n,t,warm)=>{if(!warm)tell(n);};}});
},
"c2-guard":function(){F18.STAGE1=[29,-25.5];
F18.shot('c2-guard',{secs:5.6,who:'rika',warm:20,set:async(k,r)=>{const f=await k.fight(k,1),b=f.brain,a=f.actor.position,P=k.me(),A=k.STAGE1,ang=.42,gap=7.8;b.hp=b.maxHp;k.sheathe();const place=()=>{a.x=A[0];a.z=A[1];const x=A[0]+Math.sin(ang)*gap,z=A[1]+Math.cos(ang)*gap;P.position.set(x,k.H(x,z),z);P.rotation.y=Math.atan2(A[0]-x,A[1]-z);};k.place(A[0]+Math.sin(ang)*gap,A[1]+Math.cos(ang)*gap,ang+Math.PI);
 b.nextRite=()=>b.spells.find(s=>s.magic==='ray');b.start(b.idle,'idle');b.wait=9;place();k.rayDone=()=>{delete b.nextRite;k.sheathe();};const L=Math.hypot(P.position.x-A[0],P.position.z-A[1]),u=[(A[0]-P.position.x)/L,(A[1]-P.position.z)/L],s=k.beside(u),m=[(P.position.x+A[0])/2,k.H(P.position.x,P.position.z),(P.position.z+A[1])/2];let up=false,hit=false;r.note={spells:b.spells.map(s=>s.magic).join(' '),log:[]};
 return (n,t,warm)=>{k.safe();const q=f.playerReaction;if(q)q.flashRemaining=0;if(warm||n<6){place();b.wait=warm?9:.12;}P.rotation.y=Math.atan2(a.x-P.position.x,a.z-P.position.z);
  if(!warm&&b.mode==='attack'){if(!r.marks.cast)r.marks.cast=n;if(!up&&!b.impacted&&b.castWarningDuration-b.castWarningElapsed<.32){up=true;r.marks.guard=n;k.guard('ochs_left',{defensiveOnly:true});}if(b.impacted&&!hit){hit=true;r.marks.ray=n;}}
  const e=[m[0]+s[0]*6.8-u[0]*.5,m[1]+1.55,m[2]+s[1]*6.8-u[1]*.5];k.look(e,[m[0]-u[0]*.5,m[1]+1.25,m[2]-u[1]*.5],.80);};},end:k=>k.rayDone?.()});
},
"c2-run":function(){F18.shot('c2-run',{secs:5,who:'rika',warm:20,set:async(k,r)=>{const f=await k.fight(k,1),b=f.brain,a=f.actor.position,P=k.me(),A=k.STAGE1,gap=5.4,dir=-1;b.hp=b.maxHp;await k.away();let th=1.15;const at=q=>[A[0]+Math.sin(q)*gap,A[1]+Math.cos(q)*gap];const put=()=>{const [x,z]=at(th);a.x=A[0];a.z=A[1];P.position.set(x,k.H(x,z),z);};k.place(...at(th),0);b.nextRite=()=>b.spells.find(s=>s.magic==='pillars');b.start(b.idle,'idle');b.wait=9;k.rayDone=()=>{delete b.nextRite;};const soft=k.soft(.12,.1);
 return (n,t,warm)=>{k.safe();const q=f.playerReaction;if(q)q.flashRemaining=0;if(warm||n<6){put();b.wait=warm?9:.1;}if(!warm&&b.mode==='attack'&&!r.marks.circles)r.marks.circles=n;if(!warm&&b.impacted&&!r.marks.fall)r.marks.fall=n;
  const p=P.position,dx=p.x-A[0],dz=p.z-A[1],L=Math.hypot(dx,dz)||1,ox=dx/L,oz=dz/L;if(!warm&&n>16)k.go(oz*dir-ox*(L-gap)*.35,-ox*dir-oz*(L-gap)*.35);else k.stop();
  const s=soft(p),e=[s.x+ox*4.4-oz*dir*.9,0,s.z+oz*4.4+ox*dir*.9];e[1]=Math.max(s.y,k.H(e[0],e[2]))+1.75;k.look(e,[s.x-ox*2+oz*dir*.9,s.y+1.2,s.z-oz*2-ox*dir*.9],.84);};},end:k=>k.rayDone?.()});
},
"c3-ray":function(){F18.shot('c3-ray',{secs:8,who:'rika',warm:30,set:async(k,r)=>{const f=await k.fight(k,2),b=f.brain,a=f.actor.position,P=k.me(),gap=8.4,dir=1,A={x:a.x,z:a.z};b.hp=b.maxHp;await k.away();let th=.55;const put=()=>{const x=A.x+Math.sin(th)*gap,z=A.z+Math.cos(th)*gap;P.position.set(x,k.H(x,z),z);P.rotation.y=Math.atan2(A.x-x,A.z-z);};k.place(A.x+Math.sin(th)*gap,A.z+Math.cos(th)*gap,0);b.nextRite=()=>b.spells.find(s=>s.magic==='ray');b.start(b.idle,'idle');b.wait=9;k.rayDone=()=>{delete b.nextRite;k.sheathe();};const soft=k.soft(.14,.1);let stand=0,shot=-1;r.note={spells:b.spells.map(s=>s.magic).join(' ')};
 return (n,t,warm)=>{k.safe();const q=f.playerReaction;if(q)q.flashRemaining=0;a.x=A.x;a.z=A.z;if(warm||n<6){put();b.wait=warm?9:.15;}const c=b.mode==='attack'?(b.raysFired??0):-1;if(!warm&&c!==shot){shot=c;if(c>0&&!r.marks['ray'+c])r.marks['ray'+c]=n;}
  const p=P.position,dx=p.x-A.x,dz=p.z-A.z,L=Math.hypot(dx,dz)||1,ox=dx/L,oz=dz/L,near=b.mode==='attack'&&(b.raysFired>0||b.castWarningElapsed>b.castWarningDuration*.45);
  if(!warm&&near&&c<5&&!stand)k.go(oz*dir-ox*(L-gap)*.3,-ox*dir-oz*(L-gap)*.3);else{k.stop();if(!warm&&c>=5&&!stand){stand=n;r.marks.guard=n;k.guard('ochs_left',{defensiveOnly:true});}P.rotation.y=Math.atan2(A.x-p.x,A.z-p.z);}
  const s=soft(p),w=stand?k.ease((n-stand)/48):0,tx=oz*dir,tz=-ox*dir,out=4.3-1.9*w,ahead=1.0+2.6*w,e=[s.x+ox*out+tx*ahead,0,s.z+oz*out+tz*ahead];e[1]=Math.max(s.y,k.H(e[0],e[2]))+1.55;k.look(e,[s.x-ox*(2.4-1.2*w)+tx*(.9-1.2*w),s.y+1.45-.2*w,s.z-oz*(2.4-1.2*w)+tz*(.9-1.2*w)],.86);};},end:k=>k.rayDone?.()});
},
"c4-flank":function(){F18.shot('c4-flank',{secs:5,who:'rika',warm:30,set:async(k,r)=>{const f=await k.fight(k,2),b=f.brain,a=f.actor.position,P=k.me(),A={x:a.x,z:a.z},Y=1.2,turn=74;b.hp=b.maxHp;await k.away();const pos=(q,d)=>[A.x+Math.sin(Y+q)*d,A.z+Math.cos(Y+q)*d],ro=f.actor.rotation;Object.defineProperty(ro,'y',{configurable:true,get:()=>Y,set:()=>{}});k.rayDone=()=>{delete ro.y;ro.y=Y;k.sheathe();};
 k.place(...pos(1.35,6.9),0);b.start(b.idle,'idle');b.wait=99;const soft=k.soft(.12,.1),SEQ=[[turn+4,'vom_tag','tag'],[turn+46,'alber','cut1'],[turn+110,'ochs_left','cut2'],[turn+160,'pflug_right','cut3']];let hp=b.hp;r.note={hits:[]};
 return (n,t,warm)=>{k.safe();b.wait=99;if(b.mode!=='idle')b.start(b.idle,'idle');a.x=A.x;a.z=A.z;const p=P.position;let dx=p.x-A.x,dz=p.z-A.z,L=Math.hypot(dx,dz)||1;if(L<3.3){p.x=A.x+dx/L*3.3;p.z=A.z+dz/L*3.3;L=3.3;}
  if(warm){const [x,z]=pos(1.35,6.9);p.set(x,k.H(x,z),z);k.stop();}else if(n<turn){const u=Math.min(1,(n+24)/turn),[x,z]=pos(Math.min(Math.PI,1.35+(Math.PI-1.35)*u),6.9-2.2*Math.min(1,(n+14)/turn));k.go(x-p.x,z-p.z);}else{k.stop();P.rotation.y=Math.atan2(A.x-p.x,A.z-p.z);}
  if(!warm)for(const [at,g,m] of SEQ)if(n===at){k.guard(g);r.marks[m]=n;}if(b.hp!==hp){r.note.hits.push([n,Math.round(hp-b.hp)]);hp=b.hp;}
  const s=soft(p),fx=s.x-A.x,fz=s.z-A.z,l=Math.hypot(fx,fz)||1,nx=fx/l,nz=fz/l,e=k.ease((n-16)/72),side=1.4+e*3.6,out=4.2-e,q=[s.x+nx*out+nz*side,0,s.z+nz*out-nx*side];q[1]=Math.max(s.y+2.1,k.H(q[0],q[2])+1.0);k.look(q,[s.x-nx*(1.4+e*.7),s.y+1.7+e*.35,s.z-nz*(1.4+e*.7)],.92);};},end:k=>k.rayDone?.()});
},
"c5-vivian":function(){F18.shot('c5-vivian',{secs:8,warm:0,set:async(k,r)=>{await k.toLine(k,/인과율|causality|엮이/i);document.querySelector('.v03-dialogue-next')?.click?.();document.querySelector('.v03-dialogue-next')?.click?.();for(let i=0;i<200&&k.words();i++){await k.run(1);if(i%20===19)document.querySelector('.v03-dialogue-next')?.click?.();}r.marks.walk=270;return ()=>{k.safe();};}});
},
"c6-suppressor":function(){F18.toLine=async(k,re,most=9000)=>{for(let i=0;i<most/2;i++){const w=k.words();if(w&&re.test(w))return w;if(w&&i%4===0)document.querySelector('.v03-dialogue-next')?.click?.();k.safe();await k.run(2);if(i%10===0)await k.R(k.DRY?0:4);}throw new Error('line not reached: '+re);};
F18.shot('c6-suppressor',{secs:5.4,warm:0,set:async(k,r)=>{if(!/억제기|suppress/i.test(k.words())){const f=k.EL(2)??await k.fight(k,2);if(f.brain.hp>0){await k.away();k.told();f.brain.hp=0;}}
 await k.toLine(k,/천에 싸인|shroud|wrapped in/i);r.note={line:k.words().slice(0,40)};document.querySelector('.v03-dialogue-next')?.click?.();document.querySelector('.v03-dialogue-next')?.click?.();for(let i=0;i<200&&k.words();i++){await k.run(1);if(i%20===19)document.querySelector('.v03-dialogue-next')?.click?.();}let whole=null;
 return (n,t,warm)=>{k.safe();const s=globalThis.moonforestV03.story.suppressor,b=!!(s?.broken??s?.burst??s?.inspect?.()?.broken);if(whole===null)whole=b;if(!warm&&b!==whole&&!r.marks.burst)r.marks.burst=n;};}});
},
"c7-turn":function(){F18.shot('c7-turn',{secs:46,warm:0,set:async(k,r)=>{const f=await k.fight(k,1),A=k.STAGE1??[29,-25.5],P=k.me();k.told();await k.away();f.actor.position.set(A[0],k.H(...A),A[1]);k.place(A[0]+2.6,A[1]+1.3,Math.atan2(-2.6,-1.3));await k.run(20);k.told();f.brain.hp=0;let two=false;
 return (n,t,warm)=>{k.safe();if(!warm&&!two&&k.EL(2)){two=true;r.marks.second=n;}const d=k.world().scene.meshes.find(m=>/domain/i.test(m.name)&&m.isEnabled()&&m.isVisible);if(d&&!r.marks.field){r.marks.field=n;r.note={field:d.name};}};}});
},
"f1-wolf-walk":function(){F18.WOLF=async(k,r,{at,a=0,ahead=30,speed=0,clip,kind='wolf'})=>{const B=()=>globalThis.moonforestQA.battle?.encounters??[];let f=null;
 // the big one (the leader of the pack in the east meadow, 29 37) comes some seconds after somebody is near; her life is kept full meanwhile
 k.place(29,17,0);for(let i=0;i<260&&!(f=B().find(f=>f.kind===kind&&f.radius>1.4&&f.actor&&f.brain?.hp>0));i++){k.safe();await k.run(6);await k.R(k.DRY?20:60);}
 if(!f)throw new Error('the big wolf has not come: '+B().map(f=>f.kind+(f.active?'':' off')).join(' '));k.quiet();k.wake(f);const d=[Math.cos(a),Math.sin(a)],yaw=Math.atan2(d[0],d[1]),go={x:at[0]+d[0]*60,y:0,z:at[1]+d[1]*60},b=f.brain,own=b.update,plan=f.movementPlan;
 const set=()=>{f.actor.position.set(at[0],k.H(at[0],at[1]),at[1]);f.actor.rotation.y=yaw;};set();k.place(at[0]+d[0]*ahead,at[1]+d[1]*ahead,yaw+Math.PI);
 b.update=dt=>{b.flash=Math.max(0,(b.flash??0)-dt);b.startIfChanged?.(clip(b),speed?'move':'idle');b.time=(b.time+dt*(speed?b.balance?.locomotionPlaybackRate??1:1))%(b.durations?.[b.state]??1);return {events:[],speed};};
 f.movementPlan=()=>({target:go,stopDistance:0});k.wolfDone=()=>{b.update=own;delete f.movementPlan;if(plan&&f.movementPlan!==plan)f.movementPlan=plan;k.quiet();};r.note={wolf:f.kind,name:f.displayName,clips:Object.keys(b.durations??{}).slice(0,16)};return {f,d,yaw,set};};
F18.JOINTS=[['pelvis',-1],['spine',0],['chest',1],['neck',2],['head',3],['jaw',4],['ear.L',4],['ear.R',4],['fore.L.scapula',2],['fore.L.upper',8],['fore.L.lower',9],['fore.L.paw',10],['fore.R.scapula',2],['fore.R.upper',12],['fore.R.lower',13],['fore.R.paw',14],['tail_1',0],['tail_2',16],['tail_3',17],['hind.L.upper',0],['hind.L.lower',19],['hind.L.metatarsal',20],['hind.L.paw',21],['hind.R.upper',0],['hind.R.lower',23],['hind.R.metatarsal',24],['hind.R.paw',25]];
F18.LANE={walk:{at:[72.5,-36],a:0},run:{at:[66,-42],a:0},duel:{at:[76,-37],a:0}};   // free lanes with a wood behind (reckoned over the whole map, 30 December)
F18.shot('f1-wolf-walk',{secs:5.6,warm:50,nobody:true,set:async(k,r)=>{k.sky(11);const {f,d,set}=await k.WOLF(k,r,{...k.LANE.walk,speed:.9,clip:()=>'Wolf_Walk_R5'});k.hide(/^(player|rika|v03-story-wagon|v03-wagon-horse)/i);await k.season('spring');set();const side=[-d[1],d[0]],J=k.JOINTS.filter(([n])=>f.nodes?.[n]),ids=J.map(([n])=>n);r.extra={every:2,p:J.map(([n,p])=>[n,p<0?-1:ids.indexOf(k.JOINTS[p][0])]),l:[]};r.note.joints=J.length+' of '+k.JOINTS.length;const at=k.soft(.25,.1);
 return (n,t,warm)=>{if(!warm&&n>0&&(n-1)%2===0)r.extra.l.push(J.map(([q])=>{const v=f.nodes[q].getAbsolutePosition(),s=k.seenAt(v.x,v.y,v.z);return [Math.round(s[0]),Math.round(s[1])];}));const s=at(f.actor.position),e=[s.x+side[0]*8.2+d[0]*.35,0,s.z+side[1]*8.2+d[1]*.35];e[1]=s.y+1.55;k.look(e,[s.x+d[0]*.35,s.y+1.5,s.z+d[1]*.35],.62);};},end:k=>k.wolfDone?.()});
},
"f2-wolf-run":function(){F18.shot('f2-wolf-run',{secs:4.2,warm:40,nobody:true,set:async(k,r)=>{k.sky(11);const {f,d,set}=await k.WOLF(k,r,{...k.LANE.run,ahead:45,speed:4.2,clip:()=>'Wolf_Run_R5'});k.hide(/^(player|rika|v03-story-wagon|v03-wagon-horse)/i);await k.season('spring');set();const side=[-d[1],d[0]],at=k.soft(.3,.08);
 return (n,t)=>{const s=at(f.actor.position),u=t/4.2,o=-.9+.9*u,e=[s.x+side[0]*9.6+d[0]*o,0,s.z+side[1]*9.6+d[1]*o];e[1]=Math.max(s.y,k.H(e[0],e[2])-.2)+1.7;k.look(e,[s.x+d[0]*o,s.y+1.75,s.z+d[1]*o],.70);};},end:k=>k.wolfDone?.()});
},
"f3-back":function(){F18.DUSK={at:[-46,8],f:[.194,.981],Y:.195};
F18.shot('f3-back',{secs:3.4,who:'rika',warm:10,set:async k=>{k.quiet();k.sky(18.4);k.hide(/^(v03-story-wagon|v03-wagon-horse)|treasure|quest-prop/i);const D=k.DUSK,Y=D.Y,f=D.f,r=[-f[1],f[0]];k.put(...D.at,Y);await k.season('spring');await k.away();await k.run(200,()=>{k.me().rotation.y=Y;});const q=k.me().position,p={x:q.x,y:q.y,z:q.z};
 return (n,t)=>{k.me().rotation.y=Y;const g=k.world().heroLife?.living?.gestures;if(g?.state?.act)g.reset();const d=4.6-.25*k.ease(t/3.4),e=[p.x-f[0]*d+r[0]*.95,0,p.z-f[1]*d+r[1]*.95];e[1]=Math.max(p.y,k.H(e[0],e[2]))+1.6;k.look(e,[e[0]+f[0]*10,e[1]+.35,e[2]+f[1]*10],.72);};}});
},
"f4-duel":function(){F18.shot('f4-duel',{secs:4,who:'rika',warm:20,set:async(k,r)=>{k.sky(11);const {f,d,yaw,set}=await k.WOLF(k,r,{...k.LANE.duel,a:(k.LANE.duel.a??0)+Math.PI,speed:0,clip:()=>'Circle_Watch_R5'}),W=k.LANE.duel.at,e0=[-d[0],-d[1]],gap=3.5;await k.season('spring');f.brain.hp=f.brain.maxHp=99999;const Y=yaw+Math.PI;k.place(W[0]+d[0]*gap,W[1]+d[1]*gap,Y);set();k.guard('vom_tag');await k.run(90,()=>{k.me().rotation.y=Y;set();});const q=k.me().position,m=[(q.x+W[0])/2,q.y,(q.z+W[1])/2],side=[-e0[1],e0[0]];k.safe();
 const PLAN=[[14,'alber'],[92,'ochs_left'],[164,'pflug_right']];let hp=f.brain.hp;r.note.hits=[];
 return (n,t,warm)=>{k.me().rotation.y=Y;set();k.safe();if(!warm)for(const [i,[at,g]] of PLAN.entries())if(n===at){k.guard(g);r.marks['cut'+(i+1)]=n;}if(f.brain.hp!==hp){r.note.hits.push([n,Math.round(hp-f.brain.hp)]);hp=f.brain.hp;}const e=[m[0]+side[0]*7.3+e0[0]*1.05,m[1]+1.55,m[2]+side[1]*7.3+e0[1]*1.05];k.look(e,[m[0]+e0[0]*1.05,m[1]+1.25,m[2]+e0[1]*1.05],.74);};},end:k=>{k.sheathe();k.wolfDone?.();}});
},
"f5-goblin":function(){F18.CAMP={at:[1.5,2.5],u:[1,0]};   // where the foe stands, and the way from her to him
F18.FOE=async(k,r,{kind,near,hp=99999})=>{const L=()=>(globalThis.moonforestQA.battle?.encounters??[]);let f=null;k.place(near[0],near[1],0);for(let i=0;i<200&&!(f=L().find(f=>(kind.test?kind.test(f.kind):f.kind===kind)&&f.active&&f.brain?.hp>0));i++){k.safe();await k.run(6);await k.R(k.DRY?15:50);if(k.words())document.querySelector('.v03-dialogue-next')?.click?.();}
 if(!f)throw new Error('no '+kind+' here: '+L().map(f=>f.kind+(f.active?'':' off')).join(' '));k.quiet();k.wake(f);f.brain.maxHp=Math.max(f.brain.maxHp,hp);f.brain.hp=hp;r.note={foe:f.kind,name:f.displayName};return f;};
F18.shot('f5-goblin',{secs:6,who:'rika',warm:20,set:async(k,r)=>{k.sky(11);const f=await k.FOE(k,r,{kind:/^goblin/,near:[k.CAMP.at[0],k.CAMP.at[1]+9]}),b=f.brain,a=f.actor.position,P=k.me(),{at,u}=k.CAMP,gap=2.3;await k.season('spring');const x=at[0]-u[0]*gap,z=at[1]-u[1]*gap,Y=k.yaw(u[0],u[1]);k.place(x,z,Y);k.guard('vom_tag');await k.run(80,()=>{a.x=at[0];a.z=at[1];P.position.x=x;P.position.z=z;P.rotation.y=Y;});
 const s=k.beside(u),m=[(x+at[0])/2,k.H(x,z),(z+at[1])/2];let cut=0,last='';r.note.log=[];
 return (n,t,warm)=>{k.safe();const q=f.playerReaction,w=f.tellState,st=b.mode+'/'+b.state+(w?.windup?'!':'');if(!warm&&st!==last&&r.note.log.length<24){r.note.log.push(n+' '+st+' '+(w?.remaining??0).toFixed?.(2));last=st;}
  if(warm||!cut){a.x=at[0];a.z=at[1];P.position.x=x;P.position.z=z;}P.rotation.y=Math.atan2(a.x-P.position.x,a.z-P.position.z);
  if(!warm&&w?.windup&&!r.marks.windup)r.marks.windup=n;if(!warm&&!cut&&w?.windup&&w.remaining<.40){cut=n;r.marks.cut=n;k.guard('alber');}if(!warm&&cut&&!r.marks.blow&&!w?.windup&&n>cut+4)r.marks.blow=n;
  k.look([m[0]+s[0]*5.4,m[1]+1.5,m[2]+s[1]*5.4],[m[0],m[1]+1.05,m[2]],.74);};},end:k=>{k.sheathe();k.quiet();}});
},
"f6-hob":function(){F18.HOB={at:[8,-33],u:[-1,0]};F18.MEET={center:'zwerch_hub',high_left:'ochs_left',high_right:'ochs_right',low_left:'pflug_left',low_right:'pflug_right'};
F18.shot('f6-hob',{secs:9,who:'rika',warm:20,set:async(k,r)=>{k.sky(11);const f=await k.FOE(k,r,{kind:/^hobgoblin/,near:[k.HOB.at[0],k.HOB.at[1]+10],hp:1500}),b=f.brain,a=f.actor.position,P=k.me(),{at,u}=k.HOB,gap=3.0;await k.season('spring');const x=at[0]-u[0]*gap,z=at[1]-u[1]*gap,Y=k.yaw(u[0],u[1]);k.place(x,z,Y);k.guard('alber');await k.run(80,()=>{a.x=at[0];a.z=at[1];P.position.x=x;P.position.z=z;P.rotation.y=Y;});
 const s=[-k.beside(u)[0],-k.beside(u)[1]],mid=k.soft(.12,.1);let stage=0,mark=0,last='',hp=b.hp;r.note.log=[];r.note.hits=[];
 return (n,t,warm)=>{k.safe();const q=f.playerReaction;if(q)q.flashRemaining=0;const w=f.tellState,line=f.attackLine?.line,st=b.mode+'/'+b.state+(w?.windup?'!':'')+(line||'');if(!warm&&st!==last&&r.note.log.length<30){r.note.log.push(n+' '+st);last=st;}
  if(warm){a.x=at[0];a.z=at[1];P.position.x=x;P.position.z=z;}P.rotation.y=Math.atan2(a.x-P.position.x,a.z-P.position.z);
  if(!warm&&stage===0&&b.mode==='attack'&&w?.windup&&w.remaining>=0&&w.remaining<.10&&line){stage=1;mark=n;r.marks.parry=n;r.note.line=line;k.guard(k.MEET[line]??'zwerch_hub');}
  if(stage===1&&n===mark+32){k.guard('vom_tag');r.marks.tag=n;}if(stage===1&&n===mark+54){b.hp=Math.min(b.hp,60);k.guard('alber');r.marks.cut=n;stage=2;}if(b.hp!==hp){r.note.hits.push([n,Math.round(b.hp)]);hp=b.hp;}
  const m=mid({x:(P.position.x+a.x)/2,y:(P.position.y+a.y)/2,z:(P.position.z+a.z)/2}),v=[a.x-P.position.x,a.z-P.position.z],l=Math.hypot(...v)||1,bk=[-v[0]/l*.7,-v[1]/l*.7],e=[m.x+s[0]*5.9+bk[0],0,m.z+s[1]*5.9+bk[1]];e[1]=Math.max(m.y,k.H(e[0],e[2])-.3)+1.6;k.look(e,[m.x,m.y+1.4,m.z],.80);};},end:k=>{k.sheathe();k.quiet();}});
},
"l1-spring":function(){F18.shot('l1-spring',{secs:3,set:async k=>{k.quiet();k.sky(11);k.put(-52,-26,2.4);k.hide(/^(player|v03-story-wagon|v03-wagon-horse|horse)/i);await k.season('spring');return (n,t)=>k.ROAD.lens(k,t);},end:async k=>{await k.season(null);}});
},
"l2-summer":function(){F18.shot('l2-summer',{secs:3,set:async k=>{k.quiet();k.sky(11);k.put(-52,-26,2.4);k.hide(/^(player|v03-story-wagon|v03-wagon-horse|horse)/i);await k.season('summer');return (n,t)=>k.ROAD.lens(k,t);},end:async k=>{await k.season(null);}});
},
"l3-autumn":function(){F18.shot('l3-autumn',{secs:3,set:async k=>{k.quiet();k.sky(11);k.put(-52,-26,2.4);k.hide(/^(player|v03-story-wagon|v03-wagon-horse|horse)/i);await k.season('autumn');return (n,t)=>k.ROAD.lens(k,t);},end:async k=>{await k.season(null);}});
},
"l4-winter":function(){F18.shot('l4-winter',{secs:3,set:async k=>{k.quiet();k.sky(11);k.put(-52,-26,2.4);k.hide(/^(player|v03-story-wagon|v03-wagon-horse|horse)/i);await k.season('winter',1,0.35);return (n,t)=>k.ROAD.lens(k,t);},end:async k=>{await k.season(null);}});
},
"l5-layers":function(){F18.LAYERS=[['grass',/^look.*(meadow|grass|blade|tuft|stone|rock)/i,54],['flowers',/^look.*(bloom|flower|petal)/i,102],['trees',/^look.*(tree|wood|crown|leaf|leaves|shoot|bark|bush|mote)/i,150],['water',/^look.*(water|bank|splash|mirror|foam)/i,198]];
F18.STREAM={p0:[66.5,2.3,4],p1:[67.3,2.25,5],t:[90,.4,13],fov:.80};
F18.streamLens=(k,u)=>{const S=F18.STREAM,g=a=>[a[0],k.H(a[0],a[2])+a[1],a[2]];k.look(k.mix(g(S.p0),g(S.p1),u),g(S.t),S.fov);};
F18.shot('l5-layers',{secs:6.4,nobody:true,set:async(k,r)=>{k.quiet();k.sky(11);k.put(40,-6,1);k.hide(/^(player|rika|v03-story-wagon|v03-wagon-horse)/i);await k.season('spring');
 const S=k.world().scene,all=S.meshes.filter(m=>/^look/.test(m.name)&&!/ground$|shadow/i.test(m.name)),L=k.LAYERS.map(([name,re])=>[name,all.filter(m=>re.test(m.name))]);r.note={layers:L.map(([n,l])=>n+' '+l.length),left:all.filter(m=>!L.some(([,l])=>l.includes(m))).map(m=>m.name).slice(0,30)};
 const dark=new Set();for(const [,l] of L)for(const m of l)dark.add(m);for(const m of dark)if(m.isVisible)k.mask(m);const fresh=()=>k.world().lighting?.staticShadows?.invalidate?.();fresh();
 return (n,t,warm)=>{if(!warm)for(const [i,[name,,at]] of k.LAYERS.entries())if(n===at){for(const m of L[i][1])k.unmask(m);r.marks[name]=n;fresh();}k.streamLens(k,t/8.4);};}});
},
"l6-snow":function(){F18.shot('l6-snow',{secs:2.4,nobody:true,set:async k=>{k.quiet();k.sky(11);k.put(40,-6,1);k.hide(/^(player|rika|v03-story-wagon|v03-wagon-horse)/i);await k.season('winter',1,.35);return (n,t)=>k.streamLens(k,(t+5.4)/8.4);},end:async k=>{await k.season(null);}});
},
"p1-ride":function(){F18.RIDE={at:[-57,24],a:.35};
F18.shot('p1-ride',{secs:6,nobody:false,warm:50,set:async(k,r)=>{k.quiet();k.sky(10);const A=k.RIDE.at,d=[Math.cos(k.RIDE.a),Math.sin(k.RIDE.a)],Y=k.yaw(d[0],d[1]);k.put(A[0]-d[0]*8,A[1]-d[1]*8,Y);const p=await k.HER(k,{solo:false});k.hide(/^(v03-story-wagon|v03-wagon-horse)/i);await k.season('spring');k.stop();const R=k.world().riding;r.note={owned:R?.owned,phase:[]};
 if(!R?.active){void R.getOn();for(let i=0;i<240&&R.phase!=='mounted';i++){await k.run(4);await k.R(k.DRY?10:20);if(r.note.phase.at(-1)!==R.phase)r.note.phase.push(R.phase);}}if(R.phase!=='mounted')throw new Error('not in the saddle: '+r.note.phase.join(' '));
 const root=R.root?.position??k.me().position;k.me().position.set(A[0]-d[0]*8,k.H(A[0]-d[0]*8,A[1]-d[1]*8),A[1]-d[1]*8);k.me().rotation.y=Y;await k.run(10);const at=k.soft(.22,.08),side=k.beside?.(d)??[-d[1],d[0]];
 return (n,t,warm)=>{k.go(d[0],d[1]);k.stick.run=true;const s=at(k.me().position),u=k.ease((t-2.4)/1.2),D=9.5-2.6*u,o=.6,e=[s.x+side[0]*D+d[0]*o,0,s.z+side[1]*D+d[1]*o];e[1]=Math.max(s.y,k.H(e[0],e[2])-.2)+1.9;k.look(e,[s.x+d[0]*o,s.y+1.55,s.z+d[1]*o],.70);};},end:async k=>{k.stop();const R=k.world().riding;if(R?.phase==='mounted'){void R.getOn();await k.run(160);}}});
},
"p10-oak":function(){F18.OAK={her:[-30.08,-24.54],him:[-31.26,-24.31],eye:[-33.9,-31.2],f:[.194,.981],up:.07};
F18.shot('p10-oak',{secs:4,who:'elena',warm:20,set:async(k,r)=>{k.quiet();k.sky(18.5);const O=k.OAK,Y=k.yaw(O.him[0]-O.her[0],O.him[1]-O.her[1]);k.put(...O.her,Y);await k.HER(k,{solo:false});k.hide(/^(v03-story-wagon|v03-wagon-horse|horse)|treasure|quest-prop/i);await k.season('spring');k.stop();k.whole();r.note={him:k.HIM(k,O.him[0],O.him[1],Y+Math.PI,{x:O.her[0],z:O.her[1]})};await k.run(200,()=>{k.me().rotation.y=Y;});const y=k.H(...O.her)+1.7,f=O.f;
 return (n,t)=>{const u=.25*t/4,e=[O.eye[0]+f[0]*u,y,O.eye[1]+f[1]*u];k.look(e,[e[0]+f[0]*10*Math.cos(O.up),e[1]+10*Math.sin(O.up),e[2]+f[1]*10*Math.cos(O.up)],.84);};}});
},
"p11-hillroad":function(){F18.shot('p11-hillroad',{secs:3.4,who:'rika',warm:60,set:async k=>{k.quiet();k.sky(11);k.hide(/^(v03-story-wagon|v03-wagon-horse)/i);const road=[[-40.3,-7.6],[-36.5,-4.9],[-32.8,-2.1],[-29.1,.7],[-25.5,3.8],[-21.9,7.1],[-18.2,10.7],[-14.5,14]];
 k.put(-44.2,-10.1,k.yaw(.84,.54));await k.season('spring');await k.away();const go=k.way(road,1.6),at=k.chase({k:.12,ky:.08});
 return (n,t)=>{go();const s=at(k.me().position),h=s.h;
  const e=[s.x-h.x*7,0,s.z-h.z*7];e[1]=Math.max(s.y,k.H(e[0],e[2]))+3.1;k.look(e,[s.x+h.x*4,s.y+.9,s.z+h.z*4],.72);};}});
},
"p2-circle":function(){F18.shot('p2-circle',{secs:5,who:'elena',warm:20,set:async(k,r)=>{k.quiet();k.sky(21);const Y=k.yaw(-.84,-.54);k.put(-43.2,-9.5,Y);const p=await k.HER(k);k.hide(/^(v03-story-wagon|v03-wagon-horse|horse)/i);await k.season('spring');k.stop();await k.run(120);const q=k.me().position,c={x:q.x,y:q.y,z:q.z};
 return (n,t,warm)=>{if(!warm&&n===18){r.note={held:p.attackHeld('key',true)};r.marks.held=n;}if(!warm&&n===150){p.attackHeld('key',false);r.marks.grown=n;}const u=k.ease(t/5);k.look(k.from(c,Y,7.6-.5*u,1.1,2.35),k.from(c,Y,0,0,1.12),.66);};},end:k=>{globalThis.moonforestV03.party.attackHeld('key',false);}});
},
"p3-moon":function(){F18.MOON={f:[.194,.981],Y:.195};
F18.HILL={her:[-34.53,-20.83],him:[-33.12,-21.11],eye:[-36.71,-25.50],up:.148,fov:1.05};
F18.HILLEND={her:[-31.31,-16.39],him:[-30.0,-17.0],eye:[-29.62,-24.25],f:[.424,.906],up:.165,fov:1.05};
F18.atMoon=async(k,r,H)=>{k.quiet();k.sky(20);const M=k.MOON;k.put(...H.her,M.Y);await k.HER(k,{solo:false});k.hide(/^(v03-story-wagon|v03-wagon-horse|horse)|treasure|quest-prop/i);await k.season('spring');k.stop();k.whole();r.note={him:k.HIM(k,H.him[0],H.him[1],M.Y,{x:H.him[0]+M.f[0]*20,z:H.him[1]+M.f[1]*20})};await k.run(200,()=>{k.me().rotation.y=M.Y;});
 const y=k.H(...H.her)+1.75,f=H.f??M.f;return s=>{const e=[H.eye[0]+f[0]*s,y,H.eye[1]+f[1]*s];k.me().rotation.y=M.Y;k.look(e,[e[0]+f[0]*10*Math.cos(H.up),e[1]+10*Math.sin(H.up),e[2]+f[1]*10*Math.cos(H.up)],H.fov);};};
F18.shot('p3-moon',{secs:5,who:'elena',warm:20,set:async(k,r)=>{const L=await k.atMoon(k,r,k.HILL);return (n,t)=>L(.3*t/5);}});
F18.shot('p3-end',{secs:15.4,who:'elena',warm:20,set:async(k,r)=>{const L=await k.atMoon(k,r,k.HILLEND);return (n,t)=>L(.35-.8*t/15.4);}});
},
"p4-run":function(){F18.shot('p4-run',{secs:5,who:'rika',warm:70,set:async k=>{k.quiet();k.sky(11);k.hide(/^(v03-story-wagon|v03-wagon-horse)/i);const road=[[-50,-13.6],[-48.3,-12.6],[-44.2,-10.1],[-40.3,-7.6],[-36.5,-4.9],[-32.8,-2.1],[-29.1,.7],[-25.5,3.8],[-21.9,7.1],[-18.2,10.7]];
 k.put(-56.4,-17.4,k.yaw(.86,.5));await k.season('spring');await k.away();const go=k.way(road,1.6),at=k.chase();
 return (n,t)=>{go();const s=at(k.me().position),h=s.h;
  // the lens ahead of her and a little to her right; what it looks at lies to her left, so that she is right of the middle
  const e=[s.x+h.x*4.4+h.z*1.1,0,s.z+h.z*4.4-h.x*1.1];e[1]=Math.max(s.y,k.H(e[0],e[2]))+1.42;k.look(e,[s.x+h.z*-.55,s.y+1.02,s.z+h.x*.55],.66);};}});
},
"p5-walk":function(){F18.HER=async(k,{solo=true}={})=>{const V=globalThis.moonforestV03,p=V.party;for(let i=0;i<200&&!(p?.ready&&p.on);i++){await k.run(4);await k.R(k.DRY?10:30);}if(!p?.on)throw new Error('chapter 2 with the two is not on');for(let i=0;i<40&&p.active!=='elena';i++){p.swap?.();await k.run(20);}
 if(p.active!=='elena')throw new Error('Elena is not the one who is played: '+p.active);await k.talkOver();const r=k.world().riding;if(r?.active||r?.phase==='mounted'){void r.getOn();await k.run(200);}k.solo=solo;if(solo){k.hide(/joachim/i);const c=p.companion;if(c)c.x=k.me().position.x+40;}return p;};
F18.HIM=(k,x,z,yaw,at)=>globalThis.moonforestV03.party.beside({x,z,yaw,at});
F18.ROADWAY=[[-50,-13.6],[-48.3,-12.6],[-44.2,-10.1],[-40.3,-7.6],[-36.5,-4.9],[-32.8,-2.1],[-29.1,.7],[-25.5,3.8],[-21.9,7.1],[-18.2,10.7]];
F18.shot('p5-walk',{secs:5,who:'elena',warm:40,set:async k=>{k.quiet();k.sky(11);k.put(-41.5,-8.6,k.yaw(.82,.57));await k.HER(k);k.hide(/^(v03-story-wagon|v03-wagon-horse|horse)/i);await k.season('spring');const go=k.way(k.ROADWAY.slice(3),1.2),at=k.soft(.10,.06),e=[-32.6,0,3.3];e[1]=k.H(e[0],e[2])+1.45;k.stop();
 return (n,t)=>{go();const s=k.stick;s.x*=.5;s.y*=.5;const p=at(k.me().position);k.look(e,[p.x+.5,p.y+.98,p.z+.35],.62);};}});
},
"p6-evening":function(){F18.ALLEY={L:[-32.6,-2.0],f:[-.80,-.60],d:2.6,s:.66,turn:.35};
F18.shot('p6-evening',{secs:4,who:'elena',warm:20,set:async k=>{k.quiet();k.sky(18.2);const A=k.ALLEY,f=A.f,at=[A.L[0]+f[0]*A.d+f[1]*A.s,A.L[1]+f[1]*A.d-f[0]*A.s],Y=k.yaw(-f[0],-f[1])+A.turn;k.put(...at,Y);await k.HER(k);k.hide(/^(v03-story-wagon|v03-wagon-horse|horse)|treasure|quest-prop/i);await k.season('spring');k.stop();await k.run(160,()=>{k.me().rotation.y=Y;});const y=k.me().position.y,g=k.H(...A.L);
 return (n,t)=>{k.me().rotation.y=Y;const u=.22*k.ease(t/4);k.look([A.L[0]+f[0]*u,g+1.45,A.L[1]+f[1]*u],[A.L[0]+f[0]*A.d,y+1.46,A.L[1]+f[1]*A.d],.66);};}});
},
"p7-road":function(){F18.ROAD={p0:[-43.6,1.75,-9.9],p1:[-41.6,1.75,-8.5],t:[-26,2.6,3.2],fov:.72,seconds:9,
 lens(k,t){const R=F18.ROAD,u=Math.min(1,t/R.seconds),g=(a)=>[a[0],k.H(a[0],a[2])+a[1],a[2]];k.look(k.mix(g(R.p0),g(R.p1),u),g(R.t),R.fov,6);}};
F18.shot(/[?&]look=0/.test(location.search)?'p7-old':'p7-road',{secs:9,nobody:true,set:async k=>{k.quiet();k.sky(11);k.put(-52,-26,2.4);k.hide(/^(player|rika|v03-story-wagon|v03-wagon-horse|horse)/i);await k.season('spring');return (n,t)=>k.ROAD.lens(k,t);}});
},
"p8-draw":function(){F18.shot('p8-draw',{secs:4.6,who:'rika',warm:70,set:async(k,r)=>{k.quiet();k.sky(11);k.hide(/^(v03-story-wagon|v03-wagon-horse)/i);const road=[[-50,-13.6],[-48.3,-12.6],[-44.2,-10.1],[-40.3,-7.6],[-36.5,-4.9],[-32.8,-2.1],[-29.1,.7],[-25.5,3.8],[-21.9,7.1],[-18.2,10.7]];
 k.put(-56.4,-17.4,k.yaw(.86,.5));await k.season('spring');await k.away();const go=k.way(road,1.6),at=k.chase({k:.2,turn:.04});
 return (n,t,warm)=>{go();if(!warm&&n===96){k.guard('vom_tag');r.marks.draw=n;}const s=at(k.me().position),h=s.h;
  // her left is (-h.z, h.x): the side the light comes from on this road
  const e=[s.x+h.x*1.2-h.z*3.55,0,s.z+h.z*1.2+h.x*3.55];e[1]=Math.max(s.y,k.H(e[0],e[2]))+1.42;k.look(e,[s.x+h.x*.62,s.y+.98,s.z+h.z*.62],.82);};},end:k=>k.sheathe()});
},
"p9-elena-run":function(){F18.shot('p9-elena-run',{secs:8,who:'elena',warm:70,set:async(k,r)=>{k.quiet();k.sky(11);k.put(-56.4,-17.4,k.yaw(.86,.5));await k.HER(k);k.hide(/^(v03-story-wagon|v03-wagon-horse|horse)/i);await k.season('spring');const go=k.way(k.ROADWAY,1.6),at=k.chase({k:.2,turn:.05});
 return (n,t,warm)=>{go();const s=at(k.me().position),h=s.h;if(!warm&&n===156)r.marks.side=n;
  if(warm||n<156){const e=[s.x+h.x*4.6+h.z*1.0,0,s.z+h.z*4.6-h.x*1.0];e[1]=Math.max(s.y,k.H(e[0],e[2]))+1.45;k.look(e,[s.x+h.z*-.3,s.y+.92,s.z+h.x*.3],.66);}
  else{const e=[s.x+h.x*.5-h.z*3.6,0,s.z+h.z*.5+h.x*3.6];e[1]=Math.max(s.y,k.H(e[0],e[2]))+1.3;k.look(e,[s.x+h.x*.35,s.y+.86,s.z+h.z*.35],.78);}};}});
},
"s1-prologue":function(){F18.TOLD('s1-prologue',{at:/꽃 한 송이|dried flower/,secs:15,hold:{0:4.4,1:3.4,2:20},stop:2});
},
"s2-rain":function(){F18.TOLD('s2-rain',{at:/둘이 써요|We’ll share|We'll share/,secs:10,hold:{0:2,1:20},stop:1});
},
"s3-winter":function(){F18.TOLD('s3-winter',{at:/^[^:]*: ?…알아|I know/,secs:9,hold:{0:2.4,1:20},stop:1});
},
"s4-tower":function(){F18.TOLD('s4-look',{at:/부탁이에요|I’m asking|I'm asking/,secs:3.2,hold:{0:20},stop:0});
F18.TOLD('s4-tower',{at:/끈이 또|ribbon/,secs:11,hold:{0:4.1,1:2.4,2:20},stop:2});
F18.TOLD('s4-moon',{at:/머리를 기댔다|leaned his head/,secs:11,hold:{0:5.6,1:20},stop:1});
},
"s5-well":function(){F18.TOLD('s5-well',{at:/안 다쳤다는|that I’m not|that I'm not/,secs:14,hold:{0:2.6,1:5.6,2:2.6,3:20},stop:3});
},
"s6-promise":function(){F18.TOLD('s6-promise',{at:/저 길 끝이|end of that road/,secs:17,hold:{0:3.4,1:2.6,2:4.4,3:2.4,4:20},stop:4});
},
"v1-elena":function(){F18.shot('v1-elena',{secs:13,who:'elena',warm:20,set:async(k,r)=>{k.quiet();k.sky(10);const Y=.12;k.put(.9,64.6,Y);await k.HER(k);await k.season('spring');k.stop();await k.run(240);const q=k.me().position,p={x:q.x,y:q.y,z:q.z};
 return (n,t,warm)=>{if(!warm&&n===192)r.marks.closer=n;if(!warm&&n===540)r.marks.right=n;
  if(t<3.2){const u=k.ease(t/3.2);k.look(k.from(p,Y,1.62-.12*u,-.10,1.48),k.from(p,Y,0,-.16,1.40),.50);}
  else if(t<9){const u=k.ease((t-3.2)/5.4);k.look(k.from(p,Y,2.75-1.15*u,-.30+.2*u,1.44+.06*u),k.from(p,Y,0,.42-.22*u,1.24+.18*u),.56);}
  else{const u=k.ease((t-9)/4);k.look(k.from(p,Y,2.35-.1*u,-.35,1.46),k.from(p,Y,0,-.62,1.26),.56);}};}});
},
"v11-pet":function(){F18.PETS={at:[-9.4,40.5],yaw:1.45};
F18.shot('v11-pet',{secs:7,who:'elena',warm:10,set:async(k,r)=>{k.quiet();k.sky(11);const A=k.PETS.at,Y=k.PETS.yaw;k.put(A[0],A[1],Y);await k.HER(k);await k.season('spring');k.stop();let M=null;let d=null;for(let i=0;i<700&&!(d=(M=k.world().chapterResidents?.pets)?.pets?.residents?.find(p=>p.config.id==='adventurer-dog'&&p.visual));i++){await k.run(4);await k.R(k.DRY?8:40);}if(!d)throw new Error('no dog');
 d.mode='home';d.target=null;d.wait=99;d.x=A[0]+Math.sin(Y)*1.5;d.z=A[1]+Math.cos(Y)*1.5;d.yaw=Y+Math.PI;await k.run(40);r.note={begun:M.begin('pet',d),prompt:M.near?.config?.id};const u=[Math.sin(Y),Math.cos(Y)],s=k.beside?.(u)??[-u[1],u[0]],p=k.me().position,m=[p.x+u[0]*.6,p.y,p.z+u[1]*.6];let t0=0;
 return (n,t,warm)=>{if(!warm&&!r.marks.hand&&M.busy===true&&n>70)r.marks.hand=n;k.look([m[0]+s[0]*4.2,m[1]+1.3,m[2]+s[1]*4.2],[m[0],m[1]+.72,m[2]],.62);};}});
},
"v12-animals":function(){F18.shot('v12-animals',{secs:4.4,who:'rika',warm:30,set:async(k,r)=>{k.quiet();k.sky(11);let P=null;for(let i=0;i<700&&!((P=k.world().chapterResidents?.pets)?.bonds&&P.pets?.residents?.some(p=>p.visual));i++){await k.run(4);await k.R(k.DRY?8:40);}if(!P?.bonds)throw new Error('the animals have not come');const B=P.bonds,own=B.follows,want=['adventurer-dog','scarf-cat','courier-bird'];B.follows=id=>want.includes(id);k.petsDone=()=>{B.follows=own;};
 k.put(.2,52.6,Math.PI);await k.season('spring');await k.away();const go=k.way([[.2,49],[.1,44],[0,38],[-.2,32],[-.5,26],[-.8,20],[-1,14]],1.2),slow=()=>{go();const s=k.stick;s.x*=.45;s.y*=.45;};await k.run(540,slow);r.note={pets:P.pets.residents.map(p=>[p.config.id,p.mode,p.x.toFixed(1),p.z.toFixed(1)].join(' ')),her:[k.me().position.x.toFixed(1),k.me().position.z.toFixed(1)]};const at=k.soft(.10,.08);
 return (n,t)=>{slow();const s=at(k.me().position),e=[s.x+1.5,0,s.z+6.3];e[1]=k.H(e[0],e[2])+1.95;k.look(e,[s.x-.1,s.y+.55,s.z+.4],.74);};},end:k=>k.petsDone?.()});
},
"v2-rika":function(){F18.shot('v2-rika',{secs:4,who:'rika',warm:10,set:async k=>{k.quiet();k.sky(10);const Y=.12;k.put(.9,64.6,Y);await k.season('spring');await k.away();await k.run(240,()=>{k.me().rotation.y=Y;});const q=k.me().position,p={x:q.x,y:q.y,z:q.z};
 return (n,t)=>{k.me().rotation.y=Y;const g=k.world().heroLife?.living?.gestures;if(g?.state?.act)g.reset();const u=k.ease(t/4);k.look(k.from(p,Y,2.75-.25*u,-.40,1.52),k.from(p,Y,0,-.36,1.33),.60);};}});
},
"v3-day15":function(){F18.shot('v3-day15',{secs:6.2,nobody:true,set:async k=>{k.quiet();k.sky(11);k.put(-30,-34,0);k.hide(/^(player|rika)/i);await k.season('spring');const p0=[-17.538,14.883,-28.94],t0=[-10.947,10.087,-23.147],l0=Math.hypot(...t0.map((v,i)=>v-p0[i])),far=t0.map((v,i)=>p0[i]+(v-p0[i])/l0*34),p1=[-20.5,19.5,-41],t1=[1.5,.5,6];
 return (n,t)=>{const u=k.ease((t-2.35)/3.6);k.look(k.mix(p0,p1,u),k.mix(far,t1,u),.5679+(.70-.5679)*u);};}});
},
"v4-above":function(){F18.shot('v4-above',{secs:8.6,nobody:true,set:async k=>{k.quiet();k.sky(11);k.put(-30,-34,0);k.hide(/^(player|rika)/i);await k.season('spring');const h=k.H(0,55);
 return (n,t)=>{const u=t/8.6;k.look(k.mix([-3.4,h+17.6,74],[-1.2,h+15.8,70],u),k.mix([0,h+1.2,41],[.4,h+1.2,39],u),.75);};}});
},
"v5-life":function(){F18.shot('v5-life',{secs:17,who:'rika',warm:10,set:async(k,r)=>{k.quiet();k.sky(11);k.hide(/^(v03-story-wagon|v03-wagon-horse)/i);const Y=.35;k.put(-58.6,-9.2,Y);await k.season('spring');await k.away();await k.run(260,()=>{k.me().rotation.y=Y;});const q=k.me().position,p={x:q.x,y:q.y,z:q.z},life=()=>k.world().heroLife?.living?.gestures,PLAN=[[230,'shoulder'],[440,'gauntlet'],[740,'hilt']];r.note={awake:k.world().heroLife?.awake,acts:life()?.acts?.map?.(a=>a.name)};
 return (n,t,warm)=>{k.me().rotation.y=Y;const g=life();if(!warm)for(const [at,what] of PLAN)if(n===at){r.marks[what]=n;r.note[what]=String(g?.start?.(what));}if(!warm&&n<200&&g?.state?.act)g.reset();
  const u=k.ease((t-11.4)/1.2);k.look(k.from(p,Y,2.25+.45*u,1.05+.25*u,1.50-.06*u),k.from(p,Y,0,-.10,1.30-.17*u),.60);};}});
},
"v6-night":function(){F18.shot('v6-night',{secs:4,nobody:true,set:async k=>{k.quiet();k.sky(20);k.put(-30,-34,0);k.hide(/^(player|rika)/i);await k.season('spring');const h=k.H(13,39);
 return (n,t)=>{const u=t/4;k.look(k.mix([13.2,h+1.75,38.4],[13.8,h+1.75,38.9],u),[2.4,h+6.9,53.8],.95);};}});
},
"v7-street":function(){F18.shot('v7-street',{secs:4,nobody:true,set:async k=>{k.quiet();k.sky(16.5);k.put(-30,-34,0);k.hide(/^(player|rika)/i);await k.season('spring');
 return (n,t)=>{const u=t/4,g=a=>[a[0],k.H(a[0],a[2])+a[1],a[2]];k.look(k.mix(g([-1.6,1.75,19.2]),g([-1.5,1.75,16.6]),u),g([3.6,2.3,0]),.78);};}});
},
"v8-gate":function(){F18.shot('v8-gate',{secs:5.4,nobody:true,set:async(k,r)=>{k.quiet();k.sky(11);const h=k.H(-.3,66);k.put(-5.5,63.5,3.1);k.hide(/^(player|rika)/i);await k.season('spring');const v=k.world().chapterResidents,raid=v.raid(),g=v.gate;await k.run(30);
 k.gateDone=()=>{delete raid.running;delete raid.left;};
 return (n,t,warm)=>{if(!warm&&n===12){Object.defineProperty(raid,'running',{configurable:true,get:()=>true});Object.defineProperty(raid,'left',{configurable:true,get:()=>1});}const a=g.amount;if(!warm&&a<1&&r.marks.close===undefined)r.marks.close=n;if(!warm&&a===0&&r.marks.shut===undefined)r.marks.shut=n;
  k.look([-2.9,h+1.65,68.2-.12*t],[-.25,h+3.35,55],.74);};},end:k=>k.gateDone?.()});
},
"v9-forge":function(){F18.shot('v9-forge',{secs:4.4,warm:2,bench:true,set:async(k,r)=>{const Q=s=>document.querySelector(s),D=()=>Q('.mf-town-shop'),B=()=>[...(D()?.querySelectorAll('button')??[])];k.quiet();k.sky(11);k.told();k.put(9.6,4.2,1.2);await k.away();r.note={};
 const shut=async()=>{const d=D();if(d?.open)d.close();if(k.DRY)d?.dispatchEvent?.(new Event('close'));await k.beat4(6);},talk=async()=>r.note.talk=await k.menuOf(/이야기하기|Talk/);
 await talk();r.note.shop=await k.pick(1);const row=D()?.querySelector('[data-item="iron-scrap"]'),more=row?[...row.querySelectorAll('button')].at(-1):null;more?.click();await k.beat4(3);const buy=D()?.querySelector('.mf-shop-act');r.note.buy=[!!row,!!more,buy?.textContent,buy?.disabled];buy?.click();await k.beat4(5);
 await shut();
 await talk();r.note.job=await k.pick(2);r.note.forge=await k.pick(2);await k.beat4(10);const act=D()?.querySelector('.mf-shop-act');r.note.act=[act?.textContent,act?.disabled];act?.click();
 for(let i=0;i<200;i++){await k.beat4(1);if(k.world().scene.meshes.some(m=>m.name==='v03-forge-anvil')&&!Q('.mf-bench')?.classList?.contains?.('is-holding'))break;}
 globalThis.dispatchEvent(new Event('resize'));await k.beat4(4);r.note.bench=[...new Set(k.world().scene.meshes.filter(m=>/^v03-forge/.test(m.name)).map(m=>m.name))].slice(0,30);r.note.class=Q('.mf-bench')?.className;
 const hit=()=>{const a=Q('.mf-bench');a?.dispatchEvent?.(new (globalThis.PointerEvent??Event)('pointerdown',{bubbles:true,cancelable:true,button:0,isPrimary:true,pointerId:1}));};
 return (n,t,warm)=>{if(!warm)for(const [i,at] of [42,96,150].entries())if(n===at){hit();r.marks['blow'+(i+1)]=n;}};},
 end:async k=>{const d=document.querySelector('.mf-town-shop');if(d?.open)d.close();if(k.DRY)d?.dispatchEvent?.(new Event('close'));await k.beat4(4);}});
},
"w1-cuts":function(){F18.shot('w1-cuts',{secs:5,who:'rika',warm:10,set:async(k,r)=>{k.quiet();k.sky(11);k.hide(/^(v03-story-wagon|v03-wagon-horse)/i);const Y=k.yaw(.79,.61);k.put(-39.4,-7.0,Y);await k.season('spring');await k.away();await k.run(60,()=>{k.me().rotation.y=Y;});const at=k.soft(.10,.08);
 return (n,t,warm)=>{k.me().rotation.y=Y;if(!warm)for(let j=0;j<4;j++)if(n===10+j*50){k.press('KeyJ',4);r.marks['cut'+(j+1)]=n;}const s=at(k.me().position);k.look(k.from(s,Y,3.6,-2.7,1.5),k.from(s,Y,.5,.1,.98),.72);};},end:k=>k.sheathe()});
},
"w2-guards":function(){F18.shot('w2-guards',{secs:13.3,who:'rika',warm:10,set:async(k,r)=>{k.quiet();k.sky(11);k.hide(/^(v03-story-wagon|v03-wagon-horse)/i);const Y=.55;k.put(-47.2,-3.4,Y);await k.season('spring');k.guard('vom_tag');await k.run(90,()=>{k.me().rotation.y=Y;});
 const L=['vom_tag','ochs_right','zwerch_right','pflug_right','alber'],p={...k.me().position,x:k.me().position.x,y:k.me().position.y,z:k.me().position.z};
 return (n,t,warm)=>{k.me().rotation.y=Y;if(!warm)for(let j=1;j<5;j++)if(n===154*j){k.guard(L[j]);r.marks[L[j]]=n;}
  const u=k.ease(t/13.3);k.look(k.from(p,Y,3.0-.12*u,1.75,1.42),k.from(p,Y,0,-.62+.05*u,1.02),.62);};},end:k=>k.sheathe()});
},
"w3-scheitel":function(){F18.CUT=(name,a,b,o={})=>F18.shot(name,{secs:o.secs??2.6,who:'rika',warm:10,set:async(k,r)=>{k.quiet();k.sky(11);k.hide(/^(v03-story-wagon|v03-wagon-horse)/i);const Y=o.yaw??.55,[x,z]=o.at??[-47.2,-3.4],leap=o.leap??0;k.put(x,z,Y);await k.season('spring');k.guard(a);await k.run(90,()=>{k.me().rotation.y=Y;});const q=k.me().position,p={x:q.x,y:q.y,z:q.z},c=o.cam??[3.3,2.0,1.46],t0=o.look??[0,-.60,1.02],fov=o.fov??.68,at=k.soft(.16,.16);
  return (n,t,warm)=>{k.me().rotation.y=Y;if(!warm&&n===42){k.guard(b);r.marks.cut=n;}const s=at(k.me().position);k.look(k.from(p,Y,c[0]+leap,c[1],c[2]),k.from(s,Y,...t0),fov);};},end:k=>k.sheathe()});
F18.CUT('w3-scheitel','vom_tag','alber',{leap:3.1});
},
"w4-zorn":function(){F18.CUT('w4-zorn','ochs_right','pflug_left',{leap:.9});
},
"w5-zwerch":function(){F18.CUT('w5-zwerch','zwerch_right','zwerch_left',{leap:1.25});
},
"w6-unter":function(){F18.CUT('w6-unter','pflug_right','ochs_left',{leap:.95});
},
"w7-cut":function(){F18.CUT(/rika=old/.test(location.search)?'w7-old':'w7-new','ochs_right','pflug_left',{leap:.9,cam:[3.9,1.5,1.40],look:[0,0,.98],fov:.62});
},
"w8-cape":function(){F18.shot('w8-cape',{secs:4.8,who:'rika',warm:10,set:async(k,r)=>{k.quiet();k.sky(11);k.hide(/^(v03-story-wagon|v03-wagon-horse)/i);const Y=-1.9;k.put(-47.2,-3.4,Y);await k.season('spring');k.guard('pflug_right');await k.run(100,()=>{k.me().rotation.y=Y;});const q=k.me().position,p={x:q.x,y:q.y,z:q.z};
 return (n,t,warm)=>{k.me().rotation.y=Y;if(!warm&&n===36){k.guard('ochs_right');r.marks.ochs=n;}
  const u=k.ease(t/4.6),a=(34+100*u)/57.3,d=2.65;k.look(k.from(p,Y,Math.cos(a)*d,Math.sin(a)*d,1.62),k.from(p,Y,0,0,1.27),.60);};},end:k=>k.sheathe()});
}};
window.N18_BLOCKS={"blocks": {"A": {"visits": [{"open": {"chapter": 1, "quest": "M11", "step": 0, "character": "warrior-plains", "at": "herbalist"}, "shots": ["p11-hillroad", "f3-back", "p7-road", "l5-layers", "p4-run", "v5-life"]}, {"open": {"chapter": 1, "quest": "M11", "step": 0, "character": "warrior-v3", "at": "herbalist"}, "shots": ["v7-street", "v4-above", "v3-day15", "v12-animals"]}]}, "B": {"visits": [{"open": {"chapter": 2, "quest": "E25", "step": 2, "character": "warrior-plains", "at": "stream"}, "shots": ["p3-moon", "p3-end", "p6-evening", "p10-oak", "p5-walk", "p9-elena-run", "p1-ride", "p2-circle"]}, {"open": {"chapter": 2, "quest": "E25", "step": 0, "character": "warrior-v3", "at": "fever"}, "shots": ["v1-elena", "v11-pet"]}]}, "C": {"visits": [{"open": {"chapter": 1, "quest": "M11", "step": 0, "character": "warrior-plains", "at": "herbalist"}, "shots": ["l1-spring", "l2-summer", "l3-autumn", "l4-winter", "l6-snow"]}, {"open": {"chapter": 1, "quest": "M11", "step": 0, "character": "warrior-plains", "extra": "&look=0", "at": "herbalist"}, "shots": ["p7-old"]}, {"open": {"chapter": 1, "quest": "M11", "step": 0, "character": "warrior-v3", "at": "herbalist"}, "shots": ["v2-rika", "v8-gate", "v6-night", "v9-forge"]}]}, "D": {"visits": [{"open": {"chapter": 2, "quest": "E21", "step": 0, "character": "warrior-plains", "at": "prologue"}, "shots": ["s1-prologue"]}, {"open": {"chapter": 2, "quest": "E25", "step": 4, "character": "warrior-plains", "at": "rain"}, "shots": ["s2-rain"]}, {"open": {"chapter": 2, "quest": "E27", "step": 1, "character": "warrior-v3", "at": "moon"}, "shots": ["s4-look", "s4-tower", "s4-moon"]}, {"open": {"chapter": 2, "quest": "E23", "step": 7, "character": "warrior-v3", "at": "well"}, "shots": ["s5-well"]}, {"open": {"chapter": 2, "quest": "E29", "step": 2, "character": "warrior-v3", "at": "promise"}, "shots": ["s6-promise"]}, {"open": {"chapter": 1, "quest": "M11", "step": 0, "character": "warrior-plains", "at": "herbalist"}, "shots": ["f1-wolf-walk", "f2-wolf-run"]}]}, "E": {"visits": [{"open": {"chapter": 1, "quest": "M11", "step": 0, "character": "warrior-plains", "at": "herbalist"}, "shots": ["w2-guards", "w3-scheitel", "w4-zorn", "w5-zwerch", "w6-unter", "w7-new", "w8-cape", "p8-draw", "f3-back"]}, {"open": {"chapter": 1, "quest": "M11", "step": 0, "character": "warrior-plains", "extra": "&rika=old", "at": "herbalist"}, "shots": ["w7-old"]}, {"open": {"chapter": 2, "quest": "E25", "step": 2, "character": "warrior-plains", "at": "stream"}, "shots": ["p3-moon", "p3-end", "p10-oak", "p1-ride"]}, {"open": {"chapter": 1, "quest": "M11", "step": 0, "character": "warrior-v3", "at": "herbalist"}, "shots": ["v12-animals", "v9-forge"]}, {"open": {"chapter": 2, "quest": "E21", "step": 0, "character": "warrior-plains", "at": "prologue"}, "shots": ["s1-prologue"]}]}, "F": {"visits": [{"open": {"chapter": 1, "quest": "M11", "step": 0, "character": "warrior-plains", "at": "herbalist"}, "shots": ["w1-cuts"]}, {"open": {"chapter": 1, "quest": "M11", "step": 0, "character": "warrior-plains", "at": "herbalist"}, "shots": ["f4-duel"]}, {"open": {"chapter": 1, "quest": "M07", "step": 1, "character": "warrior-v4", "at": "goblins"}, "shots": ["f5-goblin"]}, {"open": {"chapter": 1, "quest": "M07", "step": 3, "character": "warrior-v4", "at": "hobgoblin"}, "shots": ["f6-hob"]}]}, "G": {"visits": [{"open": {"chapter": 1, "quest": "M08", "step": 0, "character": "warrior-v5", "at": "saint"}, "shots": ["c1-enter", "c2-guard", "c2-run", "c7-turn", "c3-ray", "c4-flank"]}, {"open": {"chapter": 2, "quest": "E32", "step": 3, "character": "warrior-v5", "at": "sleepless"}, "shots": ["s3-winter"]}]}, "H": {"visits": [{"open": {"chapter": 1, "quest": "M08", "step": 0, "character": "warrior-v5", "at": "saint"}, "shots": ["c6-suppressor", "c5-vivian"]}]}}, "file": {"w7-new": "w7-cut", "w7-old": "w7-cut", "p7-old": "p7-road", "s4-look": "s4-tower", "s4-moon": "s4-tower", "p3-end": "p3-moon"}, "needs": {"p11-hillroad": [], "f3-back": [], "p7-road": [], "l5-layers": [], "p4-run": [], "v5-life": [], "v7-street": [], "v4-above": [], "v3-day15": [], "v12-animals": [], "p3-moon": ["p5-walk"], "p3-end": ["p5-walk"], "p6-evening": ["p5-walk"], "p10-oak": ["p5-walk"], "p5-walk": [], "p9-elena-run": ["p5-walk"], "p1-ride": ["p5-walk"], "p2-circle": ["p5-walk"], "v1-elena": ["p5-walk"], "v11-pet": ["p5-walk"], "l1-spring": ["p7-road"], "l2-summer": ["p7-road"], "l3-autumn": ["p7-road"], "l4-winter": ["p7-road"], "l6-snow": ["l5-layers"], "p7-old": [], "v2-rika": [], "v8-gate": [], "v6-night": [], "v9-forge": [], "s1-prologue": [], "s2-rain": [], "s4-look": [], "s4-tower": [], "s4-moon": [], "s5-well": [], "s6-promise": [], "f1-wolf-walk": [], "f2-wolf-run": ["f1-wolf-walk"], "w2-guards": [], "w3-scheitel": [], "w4-zorn": ["w3-scheitel"], "w5-zwerch": ["w3-scheitel"], "w6-unter": ["w3-scheitel"], "w7-new": ["w3-scheitel"], "w8-cape": [], "p8-draw": [], "w7-old": ["w3-scheitel"], "w1-cuts": [], "f4-duel": ["f1-wolf-walk"], "f5-goblin": [], "f6-hob": ["f5-goblin"], "c1-enter": [], "c2-guard": ["c1-enter"], "c2-run": ["c1-enter", "c2-guard"], "c7-turn": ["c1-enter"], "c3-ray": ["c1-enter"], "c4-flank": ["c1-enter"], "s3-winter": [], "c6-suppressor": ["c1-enter"], "c5-vivian": ["c1-enter", "c6-suppressor"]}, "black": {}};
(()=>{const G=window;if(G.N18)return;const FILES=G.N18_FILES,BLOCKS=G.N18_BLOCKS,TEST=G.N18_TEST??null;
const okHost=()=>!!TEST||/^[0-9a-f]{8}\.moonforest\.pages\.dev$/.test(location.host);
const P=performance.now.bind(performance),L=localStorage,E8=s=>new TextEncoder().encode(s);
let W=null,tid=0;const ticks=new Map();try{W=new Worker(URL.createObjectURL(new Blob(['onmessage=e=>setTimeout(()=>postMessage(e.data[0]),e.data[1])'],{type:'text/javascript'})));W.onmessage=e=>ticks.get(e.data)?.();W.onerror=()=>{W=null;};}catch{W=null;}
const timer=(f,ms=0,...a)=>{const id=++tid;let over=false,t=0;const go=()=>{if(over)return;over=true;ticks.delete(id);clearTimeout(t);f(...a);};t=setTimeout(go,ms);if(W){ticks.set(id,go);W.postMessage([id,ms]);}return id;};
const R=ms=>new Promise(r=>timer(r,ms));
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;};
const dir=()=>navigator.storage.getDirectory();
const put=async(name,blob)=>{const h=await (await dir()).getFileHandle(name,{create:true}),o=await h.createWritable();await o.write(blob);await o.close();return (await h.getFile()).size;};
const get=async name=>{try{return await (await (await dir()).getFileHandle(name)).getFile();}catch{return null;}};
const drop=async name=>{try{await (await dir()).removeEntry(name);}catch{}};
const names=async()=>{const l=[];for await(const [n,h] of (await dir()).entries())if(h.kind==='file'&&n.startsWith('film18-'))l.push(n);return l.sort();};
const DONE='film18:done',LOG='film18:log',done=()=>JSON.parse(L.getItem(DONE)??'{}'),mark=(n,o)=>{const d=done();if(o)d[n]=o;else delete d[n];L.setItem(DONE,JSON.stringify(d));};
const clockNow=()=>new Date().toLocaleTimeString('en-GB',{timeZone:'Asia/Seoul'});
const show=()=>{const e=document.getElementById('n18log');if(e)e.textContent=L.getItem(LOG)??'';};
const say=t=>{const l=(L.getItem(LOG)??'')+clockNow()+' '+t+'\n';L.setItem(LOG,l.slice(-60000));show();};
const Q={1:['M00','M01','M10','M03','M04','M11','M07','M12','M08','M14','M09','M13'],2:['E21','E22','E23','E24','E25','E26','E27','E28','E29','E30','E31','E32','E33','E34']};
async function record({chapter=1,quest,step=0,at,character}){
 if(!await get('film18-before.json')){const all={};for(const k of Object.keys(L))if(!k.startsWith('film18:'))all[k]=L.getItem(k);await put('film18-before.json',new Blob([JSON.stringify(all)]));}   // what stood here before the film's first visit
 const e='moonforest-0.4'+(chapter===2?'-ch2':'');for(const k of Object.keys(L))if(k.startsWith('moonforest-0.4'))L.removeItem(k);L.setItem('moonforest:lang:v1','ko');
 L.setItem(e+':slots:v1',JSON.stringify({1:{slot:1,used:true,chapter,title:'',titleKey:quest,level:chapter===2?8:12,playSeconds:1500,character}}));L.setItem(e+':last-slot:v1','1');if(chapter===2)L.setItem(e+':slot1:v03-chapters-v1','{"id":2,"done":[1],"places":{}}');
 const n=Q[chapter].indexOf(quest);L.setItem(e+':slot1:'+(chapter===2?'v04-story-chapter-2':'v03-story-v1'),JSON.stringify({v:2,id:quest,quest:n,...(at?{at}:{}),step,count:0,done:chapter===2?Q[2].slice(0,n):[]}));
 for(const k of new Set([e,'moonforest-0.4']))sessionStorage.setItem(k+':intent:v1','{"slot":1,"mode":"load"}');}
const EARLY=function(){const G=globalThis;if(G.__n18early)return;G.__n18early=true;const P=performance.now.bind(performance),T=parent.N18.timer;let s=18;G.__seed=n=>{s=n|0;};
 Math.random=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
 for(const [k,v] of [['hidden',false],['visibilityState','visible']])Object.defineProperty(document,k,{configurable:true,get:()=>v});document.hasFocus=()=>true;
 const c0=G.cancelAnimationFrame.bind(G),ch=new MessageChannel(),q=new Map();let id=1e6,last=0,armed=false;const run=()=>{armed=false;const now=P();last=now;const l=[...q];q.clear();for(const [,cb] of l)try{cb(now);}catch(e){console.error(e);}},arm=()=>{if(armed)return;armed=true;const w=Math.max(0,16-(P()-last));if(w>3)T(run,w);else ch.port2.postMessage(0);};ch.port1.onmessage=run;
 G.requestAnimationFrame=cb=>{const k=++id;q.set(k,cb);arm();return k;};G.cancelAnimationFrame=k=>{if(!q.delete(k))c0(k);};
 G.__faults=[];const note=t=>{if(G.__faults.length<12)G.__faults.push(String(t).slice(0,220));};G.addEventListener('error',e=>note('error '+(e.error?.stack??e.message)));G.addEventListener('unhandledrejection',e=>note('rejected '+(e.reason?.stack??e.reason)));};
let frame=null;
async function away(){const f=frame;frame=null;if(!f)return;try{const w=f.contentWindow;w.moonforestQA?.engine?.getRenderingCanvas?.()?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();}catch{}try{f.src='about:blank';}catch{}await R(400);f.remove();await R(300);}
const stopped=w=>{try{return /게임 실행이 중단/.test(w.document.body?.innerText??'');}catch{return false;}};
async function visit(v,shots){await away();const o=v.open;await record(o);
 const f=frame=document.createElement('iframe');f.style.cssText='position:fixed;left:0;top:0;width:1920px;height:1080px;border:0;transform-origin:0 0;transform:scale('+Math.min(1,innerWidth/1920,innerHeight/1080)+')';
 const t0=P();f.src=(TEST?.game??'/ArcherPreviewSite/moonforest-0.4.html')+'?'+(o.chapter===2?'chapter=2&':'')+'qa=1&audio=0&lang=ko&character='+o.character+(o.extra??'');document.body.append(f);
 let w=null;const quick=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=()=>r();c.port2.postMessage(0);});
 while(P()-t0<30000){try{w=f.contentWindow;if(w&&w.location.href!=='about:blank'&&w.document?.documentElement){w.eval('('+EARLY+')()');break;}}catch(e){if(P()-t0>29000)throw e;}await quick();}
 let pressed=0;for(;;){const s=P()-t0,d=w.document.documentElement?.dataset??{};if(!w.__n18early)w.eval('('+EARLY+')()');if(d.v03Screen==='play'&&d.loading===undefined&&w.moonforestQA?.player&&w.moonforestV03?.story)break;
  if(stopped(w))throw new Error('the game says that it was stopped: '+(w.__faults?.[0]??''));if(s>(TEST?.limit??150000))throw new Error('the game does not come into play: screen '+d.v03Screen+', loading '+d.loading+', '+(w.document.getElementById('loading')?.innerText??'').replace(/\s+/g,' ').slice(0,80)+' '+(w.__faults??[]).join(' | '));
  if(d.v03Screen==='title'&&s-pressed>3000){const b=[...w.document.querySelectorAll('button')].filter(b=>/^이어하기/.test(b.textContent.trim())&&b.checkVisibility()).at(-1);if(b){pressed=s;b.click();}}await R(100);}
 const came=Math.round(P()-t0);w.F18_TIMER=timer;const need=['kit'];for(const n of shots)for(const k of [...(BLOCKS.needs[n]??[]),BLOCKS.file[n]??n])if(!need.includes(k))need.push(k);
 for(const k of need){if(typeof FILES[k]!=='function')throw new Error('no such script: '+k);w.eval('('+FILES[k]+')()');}
 const b=JSON.parse(await w.F18.boot()),asset=[...w.document.scripts].map(s=>s.src.split('/').pop()).find(s=>/moonforestV3/.test(s))??'?';
 say('  game in play after '+(came/1000).toFixed(1)+' s: '+b.map+' '+b.step+', '+b.size.join('x')+', new Rika '+b.rika+', '+asset+(b.say?.length?' · says: '+b.say.join(' | ').slice(0,300):''));w.__asset=asset;return w;}
const CODEC=TEST?.codec??'avc1.640033';
async function decode(chunks,each,want=null){let err=null;const dec=new VideoDecoder({output:f=>{try{each(f,Math.round(f.timestamp*60/1e6));}catch(e){err=String(e);}finally{f.close();}},error:e=>{err=String(e);}});dec.configure({codec:CODEC});
 for(let i=0;i<chunks.length&&!err;i++){if(want&&i>want)break;dec.decode(new EncodedVideoChunk({type:i%60===0?'key':'delta',timestamp:Math.round(i*1e6/60),data:chunks[i]}));while(dec.decodeQueueSize>12&&!err)await R(2);}
 if(!err)await dec.flush().catch(e=>{err=String(e);});try{dec.close();}catch{}return err;}
async function examine(chunks){const n=chunks.length,at=[.08,.5,.92].map(a=>Math.round(a*(n-1))),strip=document.createElement('canvas');strip.width=1440;strip.height=270;const sg=strip.getContext('2d');sg.imageSmoothingQuality='high';
 const c=document.createElement('canvas');c.width=64;c.height=36;const g=c.getContext('2d',{willReadFrequently:true}),N=64*36,Y=[],D=[],D2=[];let a=null,b=null,got=0;
 const err=await decode(chunks,(f,k)=>{g.drawImage(f,0,0,64,36);const p=g.getImageData(0,0,64,36).data,v=new Uint8Array(N);let s=0,x=0,y=0;for(let i=0;i<N;i++){const q=p[i*4]*77+p[i*4+1]*150+p[i*4+2]*29>>8;v[i]=q;s+=q;if(a)x+=Math.abs(q-a[i]);if(b)y+=Math.abs(q-b[i]);}Y[k]=s/N;D[k]=x/N;D2[k]=y/N;b=a;a=v;got++;const i=at.indexOf(k);if(i>=0)sg.drawImage(f,i*480,0,480,270);});
 const med=[...D].slice(1).sort((x,y)=>x-y)[Math.floor((n-1)/2)]??0,high=Math.max(1.2,5*med),black=[],flash=[],jump=[],still=[];let run=0;
 for(let k=0;k<n;k++){if(!(Y[k]>=2.5))black.push(k);if(k>0&&D[k]<.002)run++;else{if(run>=20)still.push([k-run,k-1]);run=0;}if(k>0&&k<n-1&&D[k]>high&&D[k+1]>high&&D2[k+1]<.4*Math.min(D[k],D[k+1])){flash.push(k);D[k+1]=0;}else if(k>0&&D[k]>Math.max(2.5,8*med)&&flash.at(-1)!==k-1)jump.push(k);}
 if(run>=20)still.push([n-run,n-1]);for(let i=still.length-1;i>0;i--)if(still[i][0]-still[i-1][1]<5){still[i-1][1]=still[i][1];still.splice(i,1);}   // a key picture in between is no movement
 return {strip,check:{got,err,light:+(Y.reduce((x,y)=>x+y,0)/Math.max(1,got)).toFixed(1),change:+med.toFixed(2),black:black.length?[black[0],black.at(-1),black.length]:[],still,flash:flash.slice(0,8),jump:jump.slice(0,8)}};}
const blobOf=(c,type='image/webp',q=.9)=>new Promise(r=>c.toBlob(r,type,q));
async function take(w,name,id){const F=w.F18,d=F?.shots?.[name];if(!d)return {name,fault:'the script does not make this shot'};const t=P();w.__seed?.(hash(name));w.__faults.length=0;
 const most=(TEST?.hang??240000)+d.secs*12000,r=await Promise.race([F.one(name),R(most).then(()=>null)]);if(!r||typeof r==='string')return {name,fault:r??'HANGS since '+Math.round(most/1000)+' s: '+(F.rec?.state??'')+' at picture '+(F.rec?.n??'?')};
 const a=JSON.parse(F.told13(r)),n=r.chunks.length,secs=d.secs;a.block=id;a.build=location.host.split('.')[0]+' '+w.__asset;a.filmed=clockNow();if(w.__faults.length)a.faults=[...w.__faults];
 const bad=[],tell=[];if(r.state!=='done')bad.push(r.state.split('\n')[0].slice(0,260));if(r.hourJump)bad.push('the hour jumps at '+r.hourJump.join(' '));
 if(n){if(!r.state.startsWith('done'))await put('film18-'+name+'.h264',new Blob(r.chunks));const x=await examine(r.chunks);a.check=x.check;await put('film18-'+name+'.webp',await blobOf(x.strip));const c=x.check;
  if(c.err)bad.push('cannot be read again: '+c.err);if(n!==r.of&&r.state==='done')(r.n+1<r.of?tell:bad).push(n+' pictures instead of '+r.of);if(c.got!==n)bad.push('only '+c.got+' of '+n+' pictures can be read');if(c.black.length&&!BLOCKS.black?.[name])bad.push('BLACK '+c.black.join('-'));
  if(c.still.length)(c.still.some(([p,q])=>q-p>90)?bad:tell).push('FROZEN '+c.still.map(s=>s.join('-')).join(' '));if(r.size/secs<(TEST?.small??60000))bad.push('very small: '+Math.round(r.size/1024)+' KB');
  if(c.flash.length)tell.push('flash at '+c.flash.join(' '));if(c.jump.length)tell.push('jump at '+c.jump.join(' '));const f=await get('film18-'+name+'.h264');if(!f||f.size!==r.size)bad.push('not whole in the store: '+(f?.size??'nothing')+' of '+r.size);}
 else if(r.state==='done')bad.push('no pictures');
 if(r.low.length)tell.push('low lens '+r.low.length);if(r.say.length)tell.push('says '+r.say.slice(0,3).join(' | ').slice(0,240));if(w.__faults.length)tell.push('page '+w.__faults.slice(0,2).join(' | ').slice(0,240));if(r.jerk?.[0]>12&&!r.cuts.length)tell.push('jerk '+r.jerk.join(' at '));
 if(r.extra)await put('film18-'+name+'-extra.json',new Blob([JSON.stringify(r.extra)]));a.tell=tell;a.bad=bad;await put('film18-'+name+'.json',new Blob([JSON.stringify(a)]));
 r.chunks=[];r.pics=null;return {name,n,secs,MB:+(r.size/1048576).toFixed(1),took:Math.round((P()-t)/100)/10,fault:bad.join(' · '),tell:tell.join(' · '),light:a.check?.light};}
let running=null;
const K=G.N18={timer,R,say,
 async run(id,list=null){const B=BLOCKS.blocks[id];if(!B)return 'no such block: '+id;const t0=P(),fail=[],good=[];let total=0,count=0;for(const v of B.visits)total+=v.shots.length;say('BLOCK '+id+' begins at '+location.host+(list?': '+list.join(' '):''));
  for(const v of B.visits){const before=done();let todo=v.shots.filter(n=>list?list.includes(n):!before[n]?.ok);count+=v.shots.length-todo.length;const second=new Set();let w=null,shut=0;
   while(todo.length){
    if(!w){try{w=await visit(v,todo);}catch(e){say('  THE GAME DID NOT COME ('+(v.open.quest+'/'+v.open.step)+'): '+String(e.message??e).slice(0,300));await away();if(++shut>1){for(const n of todo){fail.push(n);mark(n,{ok:false,why:'game did not come'});}break;}continue;}}
    const n=todo.shift();document.title='film18 '+id+' '+(count+1)+'/'+total+' '+n;let a;try{a=await take(w,n,id);}catch(e){a={name:n,fault:'ERR '+String(e.stack??e).slice(0,300)};}
    const gone=stopped(w);if(gone&&!a.fault)a.tell=(a.tell?a.tell+' · ':'')+'THE GAME STOPPED AFTER IT';
    say('  '+(a.fault?'FAULT ':'good  ')+n+(a.n?' '+a.n+' pictures, '+a.secs+' s, '+a.MB+' MB, took '+a.took+' s, light '+a.light:'')+(a.fault?' · '+a.fault:'')+(a.tell?' · '+a.tell:''));
    if(a.fault){if(!second.has(n)){second.add(n);todo.push(n);say('    once more at the end of this visit, in a fresh game');}else{fail.push(n);count++;mark(n,{ok:false,why:a.fault.slice(0,200)});}await away();w=null;}
    else{good.push(n);count++;mark(n,{ok:true,at:clockNow(),MB:a.MB,secs:a.secs,tell:a.tell||undefined});if(gone){await away();w=null;}}
   }
   await away();}
  say('BLOCK '+id+' ends after '+((P()-t0)/60000).toFixed(1)+' min: '+good.length+' good'+(fail.length?', FAILED: '+fail.join(' '):''));document.title='film18 '+id+' ends: '+good.length+' good'+(fail.length?', '+fail.length+' failed':'');return 'block '+id+' done';},
 block(id,list=null){if(!okHost())return 'NOT HERE: '+location.host+' may hold a player\'s records. Only at a build\'s own address.';if(running)return 'block '+running+' is still running: N18.log()';running=id;K.job=K.run(id,list).catch(async e=>{say('BLOCK '+id+' BROKE OFF: '+String(e.stack??e).slice(0,400));await away();}).finally(()=>{running=null;});return 'block '+id+' has begun; look with N18.log()';},
 again(l){const id=Object.keys(BLOCKS.blocks).find(b=>BLOCKS.blocks[b].visits.some(v=>v.shots.includes(l[0])));for(const n of l)mark(n,null);return K.block(id,l);},
 log:(n=60)=>(running?'RUNNING '+running+' · ':'')+document.title+'\n'+(L.getItem(LOG)??'').trim().split('\n').slice(-n).join('\n'),
 async store(){const l=[];let s=0;for(const n of await names()){const f=await get(n);s+=f.size;l.push(n+' '+(f.size/1048576).toFixed(1));}const e=await navigator.storage.estimate().catch(()=>({}));return l.join(' | ')+'\n'+l.length+' files, '+(s/1048576).toFixed(0)+' MB; room '+Math.round(((e.quota??0)-(e.usage??0))/1048576)+' MB';},
 pack(c,name,meta={}){let q=.86,u=c.toDataURL('image/webp',q);while(u.length>240000&&q>.3){q-=.07;u=c.toDataURL('image/webp',q);}let s=JSON.stringify({name,meta:{...meta,q:+q.toFixed(2)},jpg:u});if(s.length<170000)s=s.slice(0,-1)+',"pad":"'+'x'.repeat(170000-s.length)+'"}';return s;},
 async sheet(id,part=0,per=4){const all=BLOCKS.blocks[id].visits.flatMap(v=>v.shots),l=all.slice(part*per,part*per+per);if(!l.length)return 'no such part; block '+id+' has '+Math.ceil(all.length/per);const c=document.createElement('canvas');c.width=1440;c.height=l.length*292;const g=c.getContext('2d');g.fillStyle='#111';g.fillRect(0,0,c.width,c.height);g.font='15px sans-serif';const rows=[];
  for(const [i,n] of l.entries()){const f=await get('film18-'+n+'.webp'),j=await get('film18-'+n+'.json'),a=j?JSON.parse(await j.text()):null,y=i*292;if(f){const b=await createImageBitmap(f);g.drawImage(b,0,y+22);}g.fillStyle=a&&!a.bad?.length?'#9f9':'#f99';const t=n+'  '+(a?(a.n+' pictures  '+a.MB+' MB  '+[...(a.bad??[]),...(a.tell??[])].join(' · ')):'not filmed');g.fillText(t.slice(0,190),6,y+16);rows.push(t.slice(0,200));}
  return K.pack(c,'N18_'+id+'_'+part,{rows,of:Math.ceil(all.length/per)});},
 async chunksOf(name){const f=await get('film18-'+name+'.h264');if(!f)return null;const b=new Uint8Array(await f.arrayBuffer()),cut=[];   // annexb: a picture begins at its first slice (NAL 1 or 5), with what stands right before it (delimiter, SPS, PPS, SEI)
  let from=0,seen=false;for(let i=0;i+3<b.length;i++){if(b[i]!==0||b[i+1]!==0)continue;const l=b[i+2]===1?3:b[i+2]===0&&b[i+3]===1?4:0;if(!l)continue;const t=b[i+l]&31,first=(b[i+l+1]&128)!==0;if(seen&&((t===1||t===5)&&first||t>=6&&t<=9)){cut.push(b.subarray(from,i));from=i;seen=false;}if(t===1||t===5)seen=true;i+=l;}cut.push(b.subarray(from));return cut;},
 async still(name,at=0,wide=1280){const l=await K.chunksOf(name);if(!l)return 'no film of '+name;const k=Math.min(l.length-1,Math.round(at*60)),c=document.createElement('canvas');c.width=wide;c.height=Math.round(wide*9/16);const g=c.getContext('2d');g.imageSmoothingQuality='high';let hit=false;const e=await decode(l,(f,i)=>{if(i===k){g.drawImage(f,0,0,c.width,c.height);hit=true;}},Math.min(l.length-1,k+16));return hit?K.pack(c,'N18_'+name+'_'+at,{at:k/60,pictures:l.length}):'picture '+k+' not found: '+e;},
 // all files of a block as one: F18P, length of the list (4 bytes), the list (JSON [[name,size],…]), then the files (n18/night/unpack18.py takes it apart)
 async packed(id){const all=BLOCKS.blocks[id].visits.flatMap(v=>v.shots),list=[],parts=[];for(const n of all)for(const x of ['.h264','.json','-extra.json','.webp']){const f=await get('film18-'+n+x);if(f){list.push([n+x,f.size]);parts.push(f);}}const log=new Blob([L.getItem(LOG)??'']);list.push(['night-'+id+'.txt',log.size]);parts.push(log);const h=E8(JSON.stringify(list)),n=new Uint8Array(4);new DataView(n.buffer).setUint32(0,h.length);return {blob:new Blob([E8('F18P'),n,h,...parts],{type:'application/octet-stream'}),list};},
 async save(id){const {blob,list}=await K.packed(id),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='film18-'+id+'.pack';document.body.append(a);a.click();a.remove();timer(()=>URL.revokeObjectURL(a.href),600000);say('SAVED film18-'+id+'.pack '+blob.size+' bytes, '+list.length+' files');return 'film18-'+id+'.pack '+(blob.size/1048576).toFixed(1)+' MB, '+blob.size+' bytes, '+list.length+' files';},
 async forget(id){for(const n of BLOCKS.blocks[id].visits.flatMap(v=>v.shots)){for(const x of ['.h264','.json','-extra.json','.webp'])await drop('film18-'+n+x);mark(n,null);}return 'the files of block '+id+' are out of the store';},
 start(){const q=new URLSearchParams(location.search),b=q.get('block'),l=q.get('only')?.split(',')??null;show();if(b)return K.block(b,l);return 'ready: '+Object.entries(BLOCKS.blocks).map(([k,v])=>k+' '+v.visits.flatMap(x=>x.shots).length).join(', ');}};
})();
