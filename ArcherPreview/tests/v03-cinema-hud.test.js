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

// U27 (2026-11-29) and Astra 0019: the lesson words sat on the wolf ahead of the hero, first at 30%
// of the height, then in the upper middle (PC 2/15, touch 15/15 frames). A PC shows them under the
// hero above the bottom edge; touch, under the quest panel on the left (its end measured by
// play-hud.js). The banner still yields the top edge. Measured in Chrome with the real stylesheets
// against Astra's wolf and driver boxes: no overlap at 1280x720 and 760x350.
test('the lesson line sits under the hero on a PC and under the quest on touch; the banner moves out of its way',()=>{
 const decls=(sel,prop)=>{const out=[];css.walkRules(r=>{if(r.selector===sel)r.walkDecls(prop,d=>out.push({value:d.value,media:r.parent?.type==='atrule'?r.parent.params:''}));});return out;};
 const base=decls('.v03-hint','bottom').find(d=>!d.media);
 assert.match(base.value,/12vh/);
 assert.equal(decls('.v03-hint','top').filter(d=>!d.media).length,0,'nothing pins a PC line to the top');
 const touchTop=decls('.v03-hint','top').find(d=>/coarse/.test(d.media));
 assert.match(touchTop.value,/var\(--v03-quest-end/);
 assert.equal(decls('.v03-hint','left').find(d=>/coarse/.test(d.media))?.value,'max(18px,env(safe-area-inset-left))');
 const banner=decls('.v03-hud:has(.v03-hint:not([hidden])) .v03-banner','top');
 assert.ok(banner.some(d=>!d.media),'on every screen, not only touch');
 // A spoken line on a short PC window rises above the lesson line; the talk prompt follows the line.
 assert.match(decls('.v03-caption','bottom')[0].value,/var\(--v03-caption-bottom\)/);
 assert.match(decls('.v03-hud.has-caption .v03-prompt','bottom')[0].value,/var\(--v03-caption-bottom\)/);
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
 hud.setQuest(null,null);watched[0][0].cb();assert.equal(hud.element.style.getPropertyValue('--v03-quest-end'),'','a hidden panel leaves the CSS fallback');
 hud.dispose();assert.equal(watched.length,0);assert.equal(removed,resize);
});

// U41 (Astra: the hero's last thought in the ambush covered his cape and feet on a PC, his chest on touch).
test('during a shot spoken lines sit at the top edge',()=>{
 let rule=null;css.walkRules(r=>{if(r.selector==='html[data-v03-cinema] .v03-caption')rule=r;});
 assert.ok(rule);const decl=prop=>{let v='';rule.walkDecls(prop,d=>{v=d.value;});return v;};
 assert.equal(decl('top'),'max(14px,env(safe-area-inset-top))');assert.equal(decl('bottom'),'auto');
});
