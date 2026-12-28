import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {HUD_GROUPS,HUD_LAYOUT_KEY,defaultHudLayout,parseHudLayout,resolveHudBox,setupHudLayout,POTION_SLOTS_HUD_SELECTOR} from '../src/hud-layout.js';

const store=()=>{const values=new Map();return {values,getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};};
function fixture(storage=store(),options={}){
 const {document,window}=parseHTML('<html><body><main id="app"><section class="top-actions"></section><section id="player-hud"></section><output id="gold-balance"></output><div class="chapter-stack"></div><aside id="dot-minimap"></aside><aside id="frame-diagnostics"></aside><button id="guard-button"></button><button id="potion-button"></button><button id="dodge-button"></button><button id="attack-button"></button><dialog id="motion-speed-dialog"><div><div id="camera-follow-options"></div></div></dialog></main></body></html>');
 const root=document.querySelector('#app'),frame={left:0,top:0,width:1000,height:600};let paused=0,resets=0,ready=true,lastMessage='',frameCalls=0;
 const create=document.createElement.bind(document);document.createElement=tag=>{const node=create(tag);if(tag==='dialog')modal(node);return node;};
 function modal(node){Object.defineProperty(node,'open',{get:()=>node.hasAttribute('open')});node.showModal=()=>node.setAttribute('open','');node.close=()=>{node.removeAttribute('open');node.dispatchEvent(new window.Event('close'));};}
 modal(document.querySelector('#motion-speed-dialog'));
 const extra=document.createElement('div');extra.innerHTML='<section id="boss-hud"></section><div id="joystick"></div><button id="map-travel"></button><div class="chapter-story"></div><div class="chapter-context"></div>';root.append(extra);
 for(const id of ['chapter-dialog','summon-dialog','minimap-travel-dialog','help-dialog','diagnostic-detail-dialog','boss-pattern-dialog','character-style-dialog']){const node=document.createElement('dialog');node.id=id;root.append(node);}
 const top=root.querySelector('.top-actions');for(const id of ['fps','bag','journal','summon','fullscreen','settings']){const child=document.createElement('button');child.dataset.topAction=id;top.append(child);}
 const geometry=new Map();HUD_GROUPS.forEach((g,i)=>{const node=root.querySelector(g.selector),combat=i>=6;if(!node)return;geometry.set(node,{x:combat?800+(i%2)*90:20+i*75,y:combat?400+Math.floor((i-6)/2)*90:20+i*50,width:combat?80:100,height:combat?80:40});node.getBoundingClientRect=()=>{const b=geometry.get(node),s=Number(node.style.scale||1),[dx,dy]=String(node.style.translate||'0 0').split(' ').map(parseFloat);const width=b.width*s,height=b.height*s,left=b.x+(dx||0)+(b.width-width)/2,top=b.y+(dy||0)+(b.height-height)/2;return {left,top,width,height,right:left+width,bottom:top+height};};});
 root.getBoundingClientRect=()=>({...frame,right:frame.left+frame.width,bottom:frame.top+frame.height});
 const queue=new Map();window.requestAnimationFrame=fn=>{frameCalls++;queue.set(frameCalls,fn);return frameCalls;};window.cancelAnimationFrame=id=>queue.delete(id);
 let resize;window.ResizeObserver=class{constructor(fn){resize=fn;}observe(){}disconnect(){}};
 // Linkedom has no browser select setter or pointer capture. These adapters
 // model their contracts; this is a DOM/lifecycle test, not browser rendering.
 const selectPrototype=Object.getPrototypeOf(create('select'));Object.defineProperty(selectPrototype,'value',{configurable:true,get(){return this.getAttribute('data-test-value')??this.querySelector('option')?.value;},set(v){this.setAttribute('data-test-value',v);}});
 const ui=setupHudLayout({root,storage,...options,getReady:()=>ready,resetInput:()=>resets++,onPauseChange:()=>paused++,onClose:v=>lastMessage=v});
 const dialog=document.querySelector('#hud-layout-dialog');dialog.setPointerCapture=()=>{};dialog.releasePointerCapture=()=>{};
 const event=(node,type,props={})=>{const e=new window.Event(type,{bubbles:true,cancelable:true});Object.assign(e,props);node.dispatchEvent(e);return e;};
 const choose=id=>{const select=dialog.querySelector('select');select.value=id;event(select,'change');};
 const set=(key,value)=>{const n=dialog.querySelector(`[data-hud-field="${key}"]`);n.value=String(value);event(n,'input');};
 const command=name=>event(dialog.querySelector(`[data-hud-command="${name}"]`),'click');
 return {ui,root,dialog,storage,geometry,frame,event,choose,set,command,setReady:v=>ready=v,flush(){for(const [id,fn]of [...queue]){queue.delete(id);fn();}},resize:()=>resize(),stats:()=>({paused,resets,lastMessage,frameCalls})};
}
test('layout documents strictly validate numbers, schema and movable combat controls',()=>{
 const data={version:1,items:defaultHudLayout()};data.items.attack.x=.8;data.items.attack.y=-.7;assert.deepEqual(parseHudLayout(data).attack,{x:.8,y:-.7,scale:1});
 for(const change of [v=>v.version=2,v=>delete v.items.gold,v=>v.items.health.x=NaN,v=>v.items.attack.scale=9,v=>v.items.gold.fake=1,v=>v.items.health.x='1',v=>v.items.foo={}]){const v=structuredClone(data);change(v);assert.throws(()=>parseHudLayout(v));}
});
test('the saved potion transform follows the touch button or desktop bar without adding the offset twice',()=>{
 const storage=store(),items=defaultHudLayout();items.potion={x:-.18,y:0,scale:1.2};
 storage.setItem(HUD_LAYOUT_KEY,JSON.stringify({version:1,items}));
 const f=fixture(storage,{selectors:{potion:POTION_SLOTS_HUD_SELECTOR}}),button=f.root.querySelector('#potion-button');
 f.frame.width=1280;f.frame.height=720;f.resize();f.flush();
 const bar=f.root.ownerDocument.createElement('div');bar.className='mf-potion-bar';f.root.append(bar);
 bar.getBoundingClientRect=()=>({left:400,top:300,width:170,height:42});
 const touchOffset=button.style.translate;assert.ok(touchOffset);
 f.root.setAttribute('data-potion-slots','');
 for(let i=0;i<2;i++){
  f.root.dataset.hudInput='pc';f.ui.refresh();f.flush();f.flush();
  assert.equal(button.style.translate,'');assert.equal(bar.style.translate,(items.potion.x*f.frame.width)+'px 0px');assert.equal(bar.style.scale,'1.2');
  f.root.dataset.hudInput='touch';f.ui.refresh();f.flush();f.flush();
  assert.equal(bar.style.translate,'');assert.equal(button.style.translate,touchOffset);
 }
 f.ui.dispose();
});
test('viewport resolver preserves neutral authored placement and clips moved groups inside screen',()=>{
 const g=HUD_GROUPS[0],b={x:20,y:20,width:200,height:40},v={width:1000,height:600};assert.deepEqual(resolveHudBox(g,{x:0,y:0,scale:1},b,v),{x:0,y:0,scale:1});
 for(const [x,y]of [[-1,-1],[1,1]]){const r=resolveHudBox(g,{x,y,scale:1.4},b,v);assert.ok(b.x+b.width/2+r.x*v.width-b.width*r.scale/2>=7.999);assert.ok(b.y+b.height/2+r.y*v.height-b.height*r.scale/2>=7.999);assert.ok(b.x+b.width/2+r.x*v.width+b.width*r.scale/2<=992.001);}
 const attack=HUD_GROUPS.find(g=>g.id==='attack'),a=resolveHudBox(attack,{x:1,y:1,scale:.85},{x:300,y:300,width:48,height:48},v);assert.ok(a.x>0);assert.ok(a.y>0);assert.ok(a.scale*48>=44);
});
test('every HUD group and inner component accepts and restores up to 500 percent',()=>{
 const layout={version:1,items:defaultHudLayout()};
 for(const group of HUD_GROUPS)layout.items[group.id].scale=5;
 const component='component:chapterDialog:bag:0:button:item:apple:';layout.items[component]={x:0,y:0,scale:5};
 const parsed=parseHudLayout(layout);assert.equal(parsed.attack.scale,5);assert.equal(parsed[component].scale,5);
 layout.items.attack.scale=5.01;assert.throws(()=>parseHudLayout(layout));layout.items.attack.scale=5;layout.items[component].scale=5.01;assert.throws(()=>parseHudLayout(layout));
 const f=fixture();f.frame.width=1280;f.frame.height=720;f.resize();f.flush();f.ui.open();f.choose('attack');f.set('scale',500);f.command('save');
 assert.equal(f.ui.inspect().items.attack.scale,5);assert.equal(Number(f.root.querySelector('#attack-button').style.scale),5);
 const next=fixture(f.storage);assert.equal(next.ui.inspect().items.attack.scale,5);next.ui.dispose();f.ui.dispose();
 const box=resolveHudBox(HUD_GROUPS[0],{x:0,y:0,scale:5},{x:0,y:0,width:500,height:100},{width:1000,height:600});assert.equal(box.scale,5,'oversized elements retain the requested scale');
});
test('popup position and size are saved with HUD layout',()=>{
 const f=fixture();f.ui.open();f.choose('chapterDialog');f.set('x',10);f.set('scale',110);f.command('save');
 const saved=JSON.parse(f.storage.getItem(HUD_LAYOUT_KEY));assert.equal(saved.items.chapterDialog.x,.1);assert.equal(saved.items.chapterDialog.scale,1.1);
 f.ui.dispose();const next=fixture(f.storage);assert.equal(next.ui.inspect().items.chapterDialog.scale,1.1);next.ui.dispose();
});
test('a closed popup has an inert draggable preview and saves its placement',()=>{
 const f=fixture(),source=f.root.querySelector('#chapter-dialog'),clone=source.cloneNode.bind(source);
 source.getBoundingClientRect=()=>({left:0,top:0,right:0,bottom:0,width:0,height:0});
 source.cloneNode=(deep)=>{const copy=clone(deep);copy.getBoundingClientRect=()=>({left:250,top:150,right:450,bottom:350,width:200,height:200});return copy;};
 f.ui.open();f.choose('chapterDialog');const preview=f.dialog.querySelector('#hud-layout-preview #chapter-dialog');assert.ok(preview);assert.ok(preview.hasAttribute('inert'));assert.ok(preview.hasAttribute('open'));
 f.event(f.dialog,'pointerdown',{pointerId:4,pointerType:'mouse',button:0,clientX:350,clientY:250});
 f.event(f.dialog,'pointermove',{pointerId:4,pointerType:'mouse',clientX:400,clientY:280});
 f.event(f.dialog,'pointerup',{pointerId:4,pointerType:'mouse'});f.command('save');
 const saved=JSON.parse(f.storage.getItem(HUD_LAYOUT_KEY));assert.equal(saved.items.chapterDialog.x,.05);assert.equal(saved.items.chapterDialog.y,.05);assert.equal(source.hasAttribute('open'),false);f.ui.dispose();
});
test('a popup component is editable in the preview and never applied to a different screen or item',()=>{
 const f=fixture(),source=f.root.querySelector('#chapter-dialog');source.dataset.screen='bag';source.innerHTML='<section><button data-chapter="item" data-id="apple">사과</button></section>';const clone=source.cloneNode.bind(source);
 source.getBoundingClientRect=()=>({left:0,top:0,right:0,bottom:0,width:0,height:0});
 source.cloneNode=deep=>{const copy=clone(deep);copy.getBoundingClientRect=()=>({left:200,top:100,right:600,bottom:500,width:400,height:400});copy.querySelector('button').getBoundingClientRect=()=>({left:300,top:200,right:360,bottom:260,width:60,height:60});return copy;};
 f.ui.open();f.choose('chapterDialog');f.dialog.querySelector('[data-hud-components]').checked=true;
 f.event(f.dialog,'pointerdown',{pointerId:7,pointerType:'mouse',button:0,clientX:330,clientY:230});f.event(f.dialog,'pointermove',{pointerId:7,pointerType:'mouse',clientX:380,clientY:260});f.event(f.dialog,'pointerup',{pointerId:7,pointerType:'mouse'});f.command('save');
 const saved=JSON.parse(f.storage.getItem(HUD_LAYOUT_KEY)),key=Object.keys(saved.items).find(k=>k.startsWith('component:chapterDialog:bag:'));assert.ok(key);assert.equal(saved.items[key].x,.05);assert.equal(saved.items[key].y,.05);assert.equal(source.querySelector('button').style.translate,'50px 30px');
 source.querySelector('button').dataset.id='different';source.querySelector('button').style.translate='';f.ui.refresh();f.flush();assert.equal(source.querySelector('button').style.translate,'');f.ui.dispose();
});
test('neutral layout scales with the viewport without scheduling continuous frame work',()=>{
 const f=fixture();assert.equal(Number(f.root.querySelector('#player-hud').style.scale),.8);assert.equal(f.stats().frameCalls,0);f.resize();f.resize();assert.equal(f.stats().frameCalls,1);f.flush();assert.equal(f.stats().frameCalls,1);f.ui.dispose();
});
// 2026-12-23: the settings dialog shows the frame rate; its text changed twice a second and each time, with the dialog closed,
// every group was put back, measured and placed again.
test('what changes in a closed dialog measures nothing; in an open one it does',async()=>{
 const f=fixture(),settings=f.root.querySelector('#motion-speed-dialog'),status=settings.ownerDocument.createElement('output');settings.append(status);
 const says=async text=>{status.replaceChildren(status.ownerDocument.createTextNode(text));await new Promise(resolve=>setTimeout(resolve,5));return f.stats().frameCalls;};
 assert.equal(await says('60 FPS'),0);assert.equal(await says('59 FPS'),0);
 settings.setAttribute('open','');assert.equal(await says('58 FPS'),1);f.flush();
 settings.removeAttribute('open');assert.equal(await says('57 FPS'),1);f.ui.dispose();
});
// 0.4 (2026-12-22): on phones and small windows the groups are drawn at 0.8 and their 13 px words came out at 9-10 px.
test('a group drawn smaller tells its words by how much, only when asked, and forgets it at full size',()=>{
 const text=(f,id='#player-hud')=>f.root.querySelector(id).style.getPropertyValue('--hud-text')||'';
 const plain=fixture();assert.equal(Number(plain.root.querySelector('#player-hud').style.scale),.8);assert.equal(text(plain),'','0.2 is left alone');plain.ui.dispose();
 const f=fixture(store(),{readableText:true}),scale=()=>Number(f.root.querySelector('#player-hud').style.scale||1);
 assert.equal(scale(),.8);assert.equal(text(f),'1.250');assert.ok(Math.abs(13*Number(text(f))*scale()-13)<.02,'13 px on the screen');
 assert.equal(text(f,'#motion-speed-dialog'),'','a window that is not scaled keeps its size');
 f.ui.open();f.choose('health');f.set('scale',90);f.command('save');assert.ok(Math.abs(13*Number(text(f))*scale()-13)<.02,'also with the player\'s own size');
 f.frame.width=1600;f.frame.height=900;f.resize();f.flush();assert.ok(scale()>1);assert.equal(text(f),'','a larger group needs no help');
 f.frame.width=1000;f.frame.height=600;f.resize();f.flush();assert.notEqual(text(f),'');f.ui.dispose();assert.equal(text(f),'');
});
test('edited scale remains proportional across fullscreen viewport changes and reset restores the default',()=>{
 const f=fixture();f.frame.width=1280;f.frame.height=720;f.resize();f.flush();f.ui.open();f.choose('health');f.set('scale',120);f.command('save');
 const node=f.root.querySelector('#player-hud');assert.equal(Number(node.style.scale),1.2);
 f.frame.width=1152;f.frame.height=648;f.resize();f.flush();assert.ok(Math.abs(Number(node.style.scale)-1.08)<1e-9);assert.equal(f.ui.inspect().items.health.scale,1.2);
 f.ui.open();f.command('reset-all');f.command('save');assert.equal(f.ui.inspect().items.health.scale,1);assert.ok(Math.abs(Number(node.style.scale)-.9)<1e-9);f.ui.dispose();
});
test('save, reload and cancel use independent game storage and reset held input at editor boundaries',()=>{
 const saved=store(),f=fixture(saved);f.setReady(false);assert.equal(f.ui.open(),false);f.setReady(true);assert.equal(f.ui.open(),true);assert.equal(f.ui.isOpen(),true);f.choose('health');f.set('x',10);f.set('scale',120);f.command('save');assert.equal(f.ui.isOpen(),false);assert.equal(f.stats().resets,2);assert.equal(f.stats().paused,2);assert.ok(saved.getItem(HUD_LAYOUT_KEY));assert.equal(saved.getItem('moonforest-ui-proposal-layout-v1'),undefined);
 const r=fixture(saved);assert.equal(r.ui.inspect().items.health.x,.1);r.ui.open();r.choose('health');r.set('x',-30);r.command('cancel');assert.equal(r.ui.inspect().items.health.x,.1);f.ui.dispose();r.ui.dispose();
});
test('combat buttons can move and reset independently',()=>{
 const f=fixture();f.ui.open();for(const id of ['shield','potion','dodge','attack']){f.choose(id);f.set('scale',115);f.set('x',10);assert.equal(f.dialog.querySelector('[data-hud-field="x"]').disabled,false);}f.command('save');assert.equal(f.ui.inspect().items.attack.x,.1);f.ui.open();f.command('reset-all');f.command('save');assert.deepEqual(f.ui.inspect().items,defaultHudLayout());f.ui.dispose();
});
test('drag events in editing top layer move HUD without invoking the underlying combat button',()=>{
 const f=fixture();let attack=0;f.root.querySelector('#attack-button').addEventListener('pointerdown',()=>attack++);f.ui.open();f.event(f.dialog,'pointerdown',{button:0,pointerId:1,clientX:60,clientY:40});f.event(f.dialog,'pointermove',{pointerId:1,clientX:160,clientY:100});f.event(f.dialog,'pointercancel',{pointerId:1});f.command('save');assert.equal(f.ui.inspect().items.health.x,.1);assert.equal(f.ui.inspect().items.health.y,.1);assert.equal(attack,0);f.ui.dispose();
});
test('directly pointing at another visible UI selects and moves that item',()=>{
 const f=fixture(),node=f.root.querySelector('#dot-minimap'),box=f.geometry.get(node);f.ui.open();
 const x=box.x+box.width/2,y=box.y+box.height/2;
 f.event(f.dialog,'pointerdown',{button:0,pointerId:7,pointerType:'mouse',clientX:x,clientY:y});
 f.event(f.dialog,'pointermove',{pointerId:7,pointerType:'mouse',clientX:x+100,clientY:y+30});f.event(f.dialog,'pointerup',{pointerId:7});f.command('save');
 assert.equal(f.ui.inspect().items.map.x,.1);assert.equal(f.ui.inspect().items.map.y,.05);assert.equal(f.ui.inspect().items.health.x,0);f.ui.dispose();
});
test('mouse corner drag and touch pinch resize the selected HUD group',()=>{
 const f=fixture();f.ui.open();
 f.event(f.dialog,'pointerdown',{button:0,pointerId:1,pointerType:'mouse',clientX:20,clientY:60});
 f.event(f.dialog,'pointermove',{pointerId:1,pointerType:'mouse',clientX:2,clientY:68});f.event(f.dialog,'pointerup',{pointerId:1});
 f.command('save');assert.ok(f.ui.inspect().items.health.scale>1);f.ui.open();f.command('reset-all');
 f.event(f.dialog,'pointerdown',{button:0,pointerId:2,pointerType:'touch',clientX:40,clientY:40});
 f.event(f.dialog,'pointerdown',{button:0,pointerId:3,pointerType:'touch',clientX:80,clientY:40});
 f.event(f.dialog,'pointermove',{pointerId:3,pointerType:'touch',clientX:96,clientY:40});f.event(f.dialog,'pointerup',{pointerId:3});
 f.command('save');assert.equal(f.ui.inspect().items.health.scale,1.4);f.ui.dispose();
});
test('invalid import is non-destructive; valid import restores all groups and exports editable data',()=>{
 const f=fixture();f.ui.open();const area=f.dialog.querySelector('textarea');area.value='{"version":99}';f.command('import');assert.match(f.dialog.querySelector('#hud-layout-status').textContent,/올바른/);const items=defaultHudLayout();items.map.x=-.2;area.value=JSON.stringify({version:1,items});f.command('import');area.select=()=>{};f.command('export');assert.equal(JSON.parse(area.value).items.map.x,-.2);f.command('save');assert.equal(f.ui.inspect().items.map.x,-.2);f.ui.dispose();
});
test('layout download emits a JSON file with the current edited positions',async t=>{
 const f=fixture(),create=URL.createObjectURL,revoke=URL.revokeObjectURL,anchor=f.root.ownerDocument.defaultView.HTMLAnchorElement.prototype.click;let captured,name;
 URL.createObjectURL=blob=>{captured=blob;return 'blob:hud-test';};URL.revokeObjectURL=()=>{};f.root.ownerDocument.defaultView.HTMLAnchorElement.prototype.click=function(){name=this.download;};
 t.after(()=>{URL.createObjectURL=create;URL.revokeObjectURL=revoke;f.root.ownerDocument.defaultView.HTMLAnchorElement.prototype.click=anchor;f.ui.dispose();});
 f.ui.open();f.choose('attack');f.set('x',10);f.command('download');assert.equal(name,'moonforest-hud-layout.json');assert.equal(JSON.parse(await captured.text()).items.attack.x,.1);
});
test('unavailable storage keeps usable session settings and reports lack of persistence',()=>{
 const f=fixture({getItem(){throw Error('blocked');},setItem(){throw Error('quota');}});f.ui.open();f.choose('gold');f.set('x',10);f.command('save');assert.equal(f.ui.inspect().items.gold.x,.1);assert.match(f.stats().lastMessage,/이번 접속/);const copy=f.ui.inspect();copy.items.gold.x=0;assert.equal(f.ui.inspect().items.gold.x,.1);f.ui.dispose();
});
test('native close and Escape cancellation discard drafts and release pause',()=>{
 for(const mode of ['cancel','close']){const f=fixture();f.ui.open();f.choose('map');f.set('x',10);if(mode==='cancel')f.event(f.dialog,'cancel');else f.dialog.close();assert.equal(f.ui.isOpen(),false);assert.equal(f.ui.inspect().items.map.x,0);assert.equal(f.stats().paused,2);f.ui.dispose();}
});
test('a CSS-zoomed panel keeps the editor in step: offsets divided by its zoom, no second responsive scale',()=>{
 // 0.3 on a 1920x1080 window zooms the HUD panels 1.5x (v03/ui-scale.js).
 const f=fixture();f.frame.width=1920;f.frame.height=1080;const hud=f.root.querySelector('#player-hud'),plain=f.root.querySelector('#frame-diagnostics');
 Object.defineProperty(hud,'currentCSSZoom',{configurable:true,value:1.5});f.resize();f.flush();
 assert.equal(hud.style.scale,'','the zoom already enlarges it; the responsive scale sees a 1280x720 window');assert.equal(Number(plain.style.scale),1.2,'an unzoomed group keeps its responsive scale');
 f.ui.open();f.choose('health');f.set('x',10);f.set('scale',120);f.command('save');
 assert.equal(hud.style.translate.split(' ')[0],'128px','10% of 1920px on screen is 128px inside a 1.5x zoom');assert.equal(Number(hud.style.scale),1.2);
 assert.equal(f.ui.inspect().items.health.x,.1);f.ui.dispose();
});
test('where the sword\'s guard button was put the left-hand button stands now, and re-editing after save never clones combat buttons to top-left',()=>{
 const legacy={version:1,items:defaultHudLayout()};
 legacy.items.shield={x:0,y:0,scale:1};legacy.items.wrestle={x:-.15,y:-.13,scale:1.5};delete legacy.items.heal;
 const parsed=parseHudLayout(legacy);
 assert.deepEqual(parsed.shield,{x:-.15,y:-.13,scale:1.5});assert.deepEqual(parsed.heal,parsed.shield);assert.equal('wrestle' in parsed,false,'gone since 2026-12-28');
 const storage=store();
 storage.setItem(HUD_LAYOUT_KEY,JSON.stringify(legacy));
 const f=fixture(storage);
 const heal=f.root.ownerDocument.createElement('button');
 heal.className='v03-party-heal';heal.hidden=true;
 heal.getBoundingClientRect=()=>heal.hasAttribute('data-hud-edit-reveal')?{left:720,top:340,right:800,bottom:420,width:80,height:80}:{left:0,top:0,right:0,bottom:0,width:0,height:0};
 f.root.append(heal);f.ui.rebind();
 // First edit session: check componentChoice (simulating user editing diagnostics sub-items), move attack, save.
 f.ui.open();
 f.dialog.querySelector('[data-hud-components]').checked=true;
 f.choose('attack');
 assert.equal(f.dialog.querySelector('#hud-layout-preview').children.length,0,'combat button never cloned into top-left preview');
 f.set('x',-12);f.set('y',-18);f.command('save');
 assert.equal(f.dialog.querySelector('[data-hud-components]').checked,false,'component checkbox resets after save');
 assert.equal(f.ui.inspect().items.attack.x,-.12);
 // Second edit session: re-open, select shield & heal, drag/edit & save cleanly with zero preview ghost clones.
 f.ui.open();
 assert.equal(f.dialog.querySelector('#hud-layout-preview').children.length,0,'re-open starts with empty preview');
 f.choose('shield');
 assert.equal(f.dialog.querySelector('#hud-layout-preview').children.length,0,'shield never cloned into preview on re-edit');
 f.choose('heal');
 assert.equal(heal.hasAttribute('data-hud-edit-reveal'),true,'hidden healing button reveals in-place for editing');
 f.set('x',-20);f.set('scale',140);f.command('save');
 assert.equal(heal.hasAttribute('data-hud-edit-reveal'),false,'in-place reveal clears on save');
 assert.equal(f.ui.inspect().items.heal.x,-.2);assert.equal(f.ui.inspect().items.heal.scale,1.4);
 f.ui.dispose();
});
test('a button made after the last rebind finds the shield\'s place by itself (Elena\'s healing light lay over the attack button)',async()=>{
 const f=fixture(),heal=f.root.ownerDocument.createElement('button');f.flush();heal.className='v03-party-heal';heal.getBoundingClientRect=()=>({left:720,top:340,right:800,bottom:420,width:80,height:80});
 f.root.append(heal);for(let i=0;i<4;i++)await new Promise(resolve=>setTimeout(resolve,0));f.flush();
 assert.ok(heal.style.translate,'placed like the shield');assert.equal(heal.style.scale!=='',true);assert.ok(f.ui.inspect().items.heal);
 // What is no piece of the HUD measures nothing.
 const before=f.stats().frameCalls,toast=f.root.ownerDocument.createElement('p');f.root.append(toast);for(let i=0;i<4;i++)await new Promise(resolve=>setTimeout(resolve,0));assert.equal(f.stats().frameCalls,before);f.ui.dispose();
});

test('who moved the attack and the dodge without a shield to move finds the left-hand skill halfway between them; the list begins with what is under the thumb',()=>{
 const raw=defaultHudLayout(),items=JSON.parse(JSON.stringify(raw));delete items.heal;
 assert.deepEqual(parseHudLayout({version:1,items}).heal,{x:0,y:0,scale:1});
 items.attack={x:.03,y:-.02,scale:1.2};items.dodge={x:.01,y:0,scale:1};
 const beside=parseHudLayout({version:1,items});assert.deepEqual(beside.heal,{x:.02,y:-.01,scale:1.1});
 items.shield={x:-.1,y:0,scale:1};assert.deepEqual(parseHudLayout({version:1,items}).heal,{x:-.1,y:0,scale:1});
 items.heal={x:.2,y:.1,scale:1};assert.deepEqual(parseHudLayout({version:1,items}).heal,{x:.2,y:.1,scale:1});
 const f=fixture();assert.equal(f.dialog.querySelector('#hud-layout-selection option').value,'attack');
});
