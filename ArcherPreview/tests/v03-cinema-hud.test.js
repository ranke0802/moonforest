// 2026-11-29 (checklist U26): the health, quest, buttons, minimap and the fps meter covered the
// opening scene. While it plays (html[data-v03-cinema], story.js) the HUD steps back as in a talk.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import postcss from 'postcss';

const css=postcss.parse(readFileSync(new URL('../src/v03/v03.css',import.meta.url),'utf8'));

test('everything a talk hides is hidden during the opening scene too, and the top bar with it',()=>{
 let talk=null,cinema=null;
 css.walkRules(r=>{if(!talk&&r.selector.includes('html[data-v03-talk] #app .action-controls'))talk=r;if(!cinema&&r.selector.startsWith('html[data-v03-cinema]'))cinema=r;});
 assert.ok(talk&&cinema);
 assert.doesNotMatch(talk.selector,/data-v03-cinema/,'a talk keeps the top bar (menu); the scene has its own rule');
 const targets=talk.selector.split(',').map(s=>s.trim().replace('html[data-v03-talk] ','').replace('#app ','').replace(/^#app>/,''));
 for(const target of targets)assert.ok(cinema.selector.includes(target.replace(/^#app /,'')),target);
 assert.match(cinema.selector,/\.topbar/,'Astra 0016: the fullscreen button and menu go during the scene');
 assert.doesNotMatch(cinema.selector,/v03-caption/,'the captions stay');
 const text=cinema.toString();
 assert.match(text,/visibility:hidden!important/,'hidden buttons cannot take keyboard focus');
 assert.match(text,/opacity:0!important/);assert.match(text,/pointer-events:none!important/);
});

// U27 (2026-11-29) moved the lesson line off the wolf; 2026-11-30 the user put it back in the dead
// centre on every device (asked with U27 in view), the 0.2 way, and passing guides use it too.
test('the guide line sits in the dead centre on every device; the banner moves out of its way',()=>{
 const decls=(sel,prop)=>{const out=[];css.walkRules(r=>{if(r.selector===sel)r.walkDecls(prop,d=>out.push({value:d.value,media:r.parent?.type==='atrule'?r.parent.params:''}));});return out;};
 assert.equal(decls('.v03-hint','top').find(d=>!d.media)?.value,'50%');
 assert.equal(decls('.v03-hint','left').find(d=>!d.media)?.value,'50%');
 assert.equal(decls('.v03-hint','transform').find(d=>!d.media)?.value,'translate(-50%,-50%)');
 for(const prop of ['top','left','bottom','transform'])assert.equal(decls('.v03-hint',prop).filter(d=>d.media).length,0,'no screen moves it: '+prop);
 assert.equal(decls('.v03-hint-what','white-space').find(d=>!d.media)?.value,'pre');
 const banner=decls('.v03-hud:has(.v03-hint:not([hidden])) .v03-banner','top');
 assert.ok(banner.some(d=>!d.media),'on every screen, not only touch');
 assert.match(decls('.v03-caption','bottom')[0].value,/var\(--v03-caption-bottom\)/);
});

// U29 (2026-11-29): in a fight a tip card on a PC window keeps to the right edge (measured with the
// real stylesheets in Chrome: 900x600 from 504..882 px to 648..882 px; 1280x720 942..1262 px).
test('in a fight the tip card on a PC window is narrower and keeps to the right edge',()=>{
 let rule=null;css.walkRules(r=>{if(r.selector==='html[data-v03-combat] .v03-tip')rule=r;});
 assert.ok(rule);assert.equal(rule.parent.type,'atrule');assert.match(rule.parent.params,/not \(pointer:coarse\)/,'touch keeps its top card');
 let width='';rule.walkDecls('width',d=>{width=d.value;});assert.match(width,/26vw/);
});

// 0019: play-hud keeps --v03-quest-end on the HUD where the quest panel ends, read only when the
// panel changes size or the window does, and lets go of both watchers on dispose.
test('the HUD tracks where the quest panel ends without reading layout every frame',async()=>{
 const {parseHTML}=await import('linkedom');const {createPlayHud}=await import('../src/v03/play-hud.js');
 const {document}=parseHTML('<html><body></body></html>');
 const watched=[];let resize=null,removed=null;
 // The page's window as play-hud sees it (doc.defaultView), with a ResizeObserver and resize events to drive.
 const view={performance:globalThis.performance,matchMedia:()=>({matches:false})};
 view.ResizeObserver=class{constructor(cb){this.cb=cb;}observe(node){watched.push([this,node]);}disconnect(){watched.length=0;}};
 view.addEventListener=(type,fn)=>{if(type==='resize')resize=fn;};view.removeEventListener=(type,fn)=>{if(type==='resize')removed=fn;};
 Object.defineProperty(document,'defaultView',{configurable:true,get:()=>view});
 const hud=createPlayHud({doc:document});
 const quest=document.querySelector('.v03-quest');let bottom=131.4,reads=0;
 quest.getBoundingClientRect=()=>{reads++;return {bottom,height:40};};
 assert.equal(watched.length,1);assert.equal(watched[0][1],quest);
 hud.setQuest('늑대와 마차','늑대를 물리치기 (0/1)');for(let i=0;i<30;i++)hud.setHint('이동','W A S D');
 assert.equal(reads,0,'no layout read from frame calls');
 watched[0][0].cb();assert.equal(hud.element.style.getPropertyValue('--v03-quest-end'),'131px');
 bottom=98;resize();assert.equal(hud.element.style.getPropertyValue('--v03-quest-end'),'98px');
 // 2026-11-30: also on <html>, where the PC reward notices in #app read it.
 assert.equal(document.documentElement.style.getPropertyValue('--v03-quest-end'),'98px');
 hud.setQuest(null,null);watched[0][0].cb();assert.equal(hud.element.style.getPropertyValue('--v03-quest-end'),'','a hidden panel leaves the CSS fallback');
 bottom=120;watched[0][0].cb();hud.dispose();assert.equal(watched.length,0);assert.equal(removed,resize);
 assert.equal(document.documentElement.style.getPropertyValue('--v03-quest-end'),'','released with the HUD');
});

// U41 (Astra: the hero's last thought in the ambush covered his cape and feet on a PC, his chest on touch).
// 2026-12-02 (user): not at the top either, where it pushed the driver's bubble down: the bottom edge.
test('during a shot spoken lines sit at the bottom edge',()=>{
 let rule=null;css.walkRules(r=>{if(r.selector==='html[data-v03-cinema] .v03-caption')rule=r;});
 assert.ok(rule);const decl=prop=>{let v='';rule.walkDecls(prop,d=>{v=d.value;});return v;};
 assert.equal(decl('top'),'auto');assert.equal(decl('bottom'),'max(10px,env(safe-area-inset-bottom))');
});

// 2026-12-25, seen while the book of pictures was taken: "말을 얻었습니다" lay across the chief's chest while he spoke.
test('a notice and a guide line are off the picture during a talk, and stand again when it is over if nobody could read them',async()=>{
 const hidden=[];css.walkRules(r=>{if(/data-v03-talk/.test(r.selector)&&/#toast|\.v03-hint/.test(r.selector))r.walkDecls('opacity',d=>hidden.push(d.value.replace(/!.*/,'')));});assert.ok(hidden.length>=2&&hidden.every(v=>v==='0'));
 const {parseHTML}=await import('linkedom');const {document:doc}=parseHTML('<html><body><div id="toast" hidden></div></body></html>'),node=doc.getElementById('toast'),data=doc.documentElement.dataset;
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),source=main.slice(main.indexOf('function toast('),main.indexOf('function updateSummonControls('));
 let next=null;const step=()=>{const [fn,ms]=next;next=null;fn();return ms;},toast=new Function('$','setTimeout','clearTimeout','staminaNoticeAnchor','tr','document','let toastTimer;'+source+';return toast;')(()=>node,(fn,ms)=>{next=[fn,ms];return 1;},()=>{},null,v=>v,doc);
 toast('하나');assert.equal(node.hidden,false);step();assert.equal(node.hidden,true,'without a talk it goes after its time');
 toast('둘');data.v03Talk='';step();step();assert.equal(node.hidden,false);delete data.v03Talk;step();assert.equal(node.hidden,false,'now it can be read');assert.equal(next[1],3000);step();assert.equal(node.hidden,true);assert.equal(next,null);
});
