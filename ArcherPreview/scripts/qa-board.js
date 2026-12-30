// In the page of qa-pictures.mjs, for jobs with "board":true (put in before the game's first line): window.G. Boards of small pictures of one moment, taken by a camera of one's own, and a clock that gives each picture of the
// game at most `step` ms, so that a slow machine shows the same movements as a fast one. (After the tools of the new Rika's makers, 2026-12-30.)
//  await G.play()                       the story lets go of the screen, the player stands free;   G.stick={x,y,run} walks (null: stands);   G.press('KeyJ'), G.kd/G.kd(code,'keyup')   keys
//  await G.go(1.2)                      1.2 seconds of the game without drawing them;   await G.till(()=>…,20)   until something is so
//  G.board(5,2,300,430)                 a board of 5 x 2 cells;   await G.one(x,y,'words',{around,up,far,high,fov,at,yaw})   one of them, now: around 0 from her front, 90 from her left; metres
//  G.show()                             the board over the page, for the photograph; the next G.board takes it off
(()=>{if(window.G)return;const rp=performance.now.bind(performance),rd=Date.now.bind(Date),raf=window.requestAnimationFrame.bind(window),st=window.setTimeout.bind(window),off=rd()-rp();let base=rp(),last=base,room=1e9;
 // step 0 (while the game loads): the machine's own time
 const C=window.__clk={step:0,frames:0,real:rp};const now=()=>{const r=rp();let d=r-last;last=r;if(C.step)d=Math.min(d,room);if(d>0){base+=d;room-=d;}return base;};
 performance.now=now;Date.now=()=>Math.round(off+now());
 // the first thing of every picture: the clock gets the next one's time (at least a sixtieth of a second)
 const tick=()=>{now();if(C.step){const used=C.step-room;if(room<1e8&&used<16)base+=16-used;room=C.step;}C.frames++;raf(tick);};raf(tick);window.requestAnimationFrame=f=>raf(()=>{try{f(base);}catch(e){console.error('raf '+(e.stack||e.message));}});
 const R=window.R=ms=>new Promise(r=>st(r,ms)),F=window.F=async n=>{const a=C.frames;while(C.frames-a<n)await R(4);};
 const G=window.G={err:[],get w(){return moonforestQA.world;},get v(){return moonforestV03;},get a(){return moonforestQA.player;},get rika(){return moonforestQA.world.newRika;},
  blind(on){const s=G.w.scene;if(on&&!G.r0){G.r0=s._renderForCamera;s._renderForCamera=()=>{};}else if(!on&&G.r0){delete s._renderForCamera;if(s._renderForCamera!==G.r0)s._renderForCamera=G.r0;G.r0=null;}},
  async go(seconds,each){G.blind(true);const n=Math.max(1,Math.round(seconds*1000/C.step));for(let i=0;i<n;i++){each?.(i/n,i);await F(1);}},
  async till(f,seconds=20){G.blind(true);const n=Math.round(seconds*1000/C.step);let i=0;for(;i<n;i++){let ok=false;try{ok=f();}catch{/* not there yet */}if(ok)break;await F(1);}return i<n;},
  // real seconds until something is so (loading)
  async wait(f,seconds=150){const end=rp()+seconds*1000;while(rp()<end){let ok=false;try{ok=f();}catch{/* not there yet */}if(ok)return true;await R(150);}return false;},
  kd(c,t='keydown'){(document.activeElement??document.body).dispatchEvent(new KeyboardEvent(t,{code:c,key:c.startsWith('Key')?c.slice(3).toLowerCase():c,bubbles:true,cancelable:true}));},press(c){G.kd(c);G.kd(c,'keyup');},
  stick:null,tp(x,z,yaw=0){G.v.debug.teleport(x,z,yaw);},
  hour(h,kind='clear'){const R=G.w.v03Remaster;R.holdHour(true);R.holdWeather?.(true);R.setHour(h);R.setAutoWeather(kind,5,{instant:true});},
  talk(){const l=document.querySelector('.v03-dialogue');return l&&!l.hidden?(l.querySelector('.v03-dialogue-who')?.textContent??'')+': '+(l.querySelector('.v03-sr-only')?.textContent??l.querySelector('.v03-dialogue-text')?.textContent??'').slice(0,60):null;},next(){document.querySelector('.v03-dialogue-next')?.click();},
  async play({hour=10}={}){C.step=33;const ok=await G.wait(()=>G.v.screen==='play'&&document.documentElement.dataset.loading===undefined&&G.a);Object.defineProperty(G.v,'pilotMovement',{configurable:true,get:()=>G.stick});for(const b of document.querySelectorAll('button'))if(/^\s*(확인|닫기|괜찮아요)\s*$/.test(b.textContent)&&b.checkVisibility())b.click();for(let i=0;i<24&&G.talk();i++){G.next();await F(2);}if(hour!==null)G.hour(hour);await G.go(.8);await G.wait(()=>!G.rika||G.rika.rika.cloak?.ready!==false,20);await G.go(.6);return ok;},
  unready(){const l=G.w.scene.getActiveMeshes();let n=0;for(let i=0;i<l.length;i++)try{if(!l.data[i].isReady(true))n++;}catch{/* it says no */}return n;},
  async look({around=25,up=6,far=3.4,high=.86,fov=.5,at=null,yaw=null}={}){
   const s=G.w.scene,c=G.w.camera,a=at??G.a.position,turn=yaw??G.a.rotation.y,keys=['alpha','beta','radius','fov','minZ','lowerRadiusLimit','upperRadiusLimit','lowerBetaLimit','upperBetaLimit','lowerAlphaLimit','upperAlphaLimit'],o=keys.map(k=>c[k]),t=c.target.clone(),ox=c.targetScreenOffset.x,oy=c.targetScreenOffset.y,e=moonforestQA.engine,was=!!G.r0,own=G.own;G.blind(false);
   if(!own){c.lowerRadiusLimit=c.upperRadiusLimit=c.lowerAlphaLimit=c.upperAlphaLimit=null;c.lowerBetaLimit=.001;c.upperBetaLimit=3.14;c.target.copyFromFloats(a.x,a.y+high,a.z);c.alpha=Math.PI/2-(turn+around*Math.PI/180);c.beta=Math.PI/2-up*Math.PI/180;c.radius=far;c.fov=fov;c.targetScreenOffset.x=c.targetScreenOffset.y=0;c.minZ=Math.min(c.minZ,.1);}
   if(G.cell&&(e.getRenderWidth()!==G.cell.cw||e.getRenderHeight()!==G.cell.ch))e.setSize(G.cell.cw,G.cell.ch,true);
   try{for(let n=0;n<60;n++){c.getViewMatrix(true);c.getProjectionMatrix(true);e.beginFrame();s.render(false,true);e.endFrame();G.snap();if(!G.unready())break;await R(60);}}finally{if(!own){keys.forEach((k,i)=>c[k]=o[i]);c.target.copyFrom(t);c.targetScreenOffset.x=ox;c.targetScreenOffset.y=oy;}c.getProjectionMatrix(true);G.blind(was);}
  },
  snap(){const src=moonforestQA.engine.getRenderingCanvas(),k=G.kept??=document.createElement('canvas');k.width=src.width;k.height=src.height;k.getContext('2d').drawImage(src,0,0);},
  board(cols,rows,cw=300,ch=430){G.sheet?.remove();const s=G.sheet=document.createElement('canvas');s.width=cols*cw;s.height=rows*ch;s.style.cssText='position:fixed;left:0;top:0;width:100vw;height:100vh;object-fit:contain;object-position:0 0;background:#222;z-index:2147483647';G.g=s.getContext('2d');G.g.fillStyle='#222';G.g.fillRect(0,0,s.width,s.height);G.cell={cw,ch};},
  put(x,y,text){const {cw,ch}=G.cell,src=G.kept,k=Math.min(src.width/cw,src.height/ch),W=cw*k,H=ch*k;G.g.drawImage(src,(src.width-W)/2,(src.height-H)/2,W,H,x*cw,y*ch,cw,ch);if(text){G.g.font='13px sans-serif';G.g.fillStyle='rgba(0,0,0,.55)';G.g.fillRect(x*cw,y*ch,cw,17);G.g.fillStyle='#ff8';G.g.fillText(text,x*cw+4,y*ch+13);}},
  async one(x,y,text,view){await G.look(view);G.put(x,y,text);},
  show(){document.body.append(G.sheet);return [G.sheet.width,G.sheet.height];},
  guard(name){const l=G.w.v03Longsword.lever;l.clearStrikeCooldown?.();l.triggerGuard(name,{keepHolding:true});},loose(){G.w.v03Longsword.lever.releaseToIdle();},
  state(){const r=G.rika;return {worn:!!r,shown:r?.rika.shown,plain:r?.rika.plain,told:r&&{state:r.told.state,guard:r.told.guard,ring:r.told.ring,sheath:r.told.inSheath,rollT:r.told.rollT},cloak:r?.rika.cloak?.worn,ready:r?.rika.cloak?.ready,at:G.a.position.asArray().map(v=>+v.toFixed(2)),meshes:r?.meshes.length,map:G.w.mapId};},
  // milliseconds of what she costs before a picture (her drawer is the last one who is asked), over n frames without drawing
  async cost(n=60){const own=G.w.scene.onBeforeRenderObservable.observers.at(-1);if(!own)return null;let sum=0,most=0,k=0;const f=own.callback;own.callback=(...x)=>{const t=rp();f(...x);const d=rp()-t;sum+=d;if(d>most)most=d;k++;};G.blind(true);try{await F(n);}finally{own.callback=f;}return {ms:+(sum/k).toFixed(2),most:+most.toFixed(2),frames:k};},
 };
})();
