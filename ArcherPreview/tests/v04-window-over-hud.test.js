// User, 2026-12-28: "성녀의 기도서 얻었을때 획득 메시지가 겹쳐서 내용이 안보였음." The quest panel (its own layer, 900) lay over the window of the prayer book (64).
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {parseHTML} from 'linkedom';import postcss from 'postcss';import {NullEngine} from '@babylonjs/core';
import {createPlayHud} from '../src/v03/play-hud.js';import {createPickupNotice} from '../src/v03/pickup-notice.js';import {createRewardHud} from '../src/v03/reward-hud.js';import {createCaveDungeon,CAVE_DUNGEON_CLUES} from '../src/v03/cave-dungeon.js';
import {HUD_GROUPS} from '../src/hud-layout.js';import {setWorldCharacter} from '../src/world-limits.js';import {createWorld} from '../src/world.js';import {useLanguage} from '../src/v03/i18n.js';
const read=path=>readFileSync(new URL('../src/v03/'+path,import.meta.url),'utf8'),sheets=['v03.css','reward-fx.css'].map(name=>postcss.parse(read(name))),rules=[];
for(const sheet of sheets)sheet.walkRules(rule=>{if(rule.parent?.type==='atrule'||!rule.selector.includes('html'))return;let gone=false;rule.walkDecls(d=>{if(d.prop==='display'&&d.value==='none'||d.prop==='visibility'&&d.value==='hidden'||d.prop==='opacity'&&d.value==='0')gone=gone||d.important||d.prop==='opacity';});if(gone)rules.push(rule.selector);});
// Whether the stylesheets take this one, or something it stands in, off the screen now.
const unseen=node=>{for(let at=node;at?.nodeType===1;at=at.parentElement)for(const selector of rules){let on=false;try{on=at.matches(selector);}catch{/* a selector the reader does not know */}if(on)return true;}return false;};
const page=()=>{const {document,window}=parseHTML(`<!doctype html><html data-edition="moonforest-0.4" data-v03-screen="play"><body><main id="app"><canvas id="viewport"></canvas><div class="topbar"><div class="top-actions"></div></div><div id="player-hud"></div><div id="gold-balance"></div><div id="dot-minimap"></div><div id="frame-diagnostics"></div><div id="joystick"></div><div class="action-controls"><button id="attack-button"></button><button id="potion-button"></button></div><div id="toast"></div><div class="v03-party"></div><button class="v03-party-heal"></button><div class="v04-chat"></div><div class="v04-rival"></div><div class="boss-hud"></div></main></body></html>`);window.matchMedia=()=>({matches:false});return {document,window,app:document.getElementById('app')};};

test('the window of the prayer book: nothing of the play stands over it, and all of it is back when it is closed',t=>{
 useLanguage('ko');setWorldCharacter('warrior-v5');const engine=new NullEngine(),world=createWorld(engine,{cave:true,village:true,gameplayV03:true,touchDevice:true});t.after(()=>{world.scene.dispose();engine.dispose();});
 const {document,app}=page(),hud=createPlayHud({doc:document}),pickup=createPickupNotice(app),reward=createRewardHud({doc:document,icon:doc=>doc.createElement('i')}),flashes=[],asked=[];t.after(()=>{pickup.dispose();hud.dispose();reward.dispose();});
 const dungeon=createCaveDungeon({api:{world,playSound(){}},hud:{...hud,flash:text=>flashes.push(text)},t:key=>key,storage:()=>null,doc:document,onModalChange:open=>asked.push(open)});t.after(()=>dungeon.dispose());dungeon.bind('x',true);
 hud.setQuest('타락의 성소','성소의 성녀 만나기 (0/1)');pickup.show({potion:1});const book=CAVE_DUNGEON_CLUES[0];dungeon.update(.016,{mapId:'witch-cave',player:{x:book.x,y:1.4,z:book.z}});assert.equal(book.id,'prayer-book');
 const parts=()=>[...new Set([...HUD_GROUPS.flatMap(group=>[...document.querySelectorAll(group.selector.replace(/\[[^\]]*\]/g,''))]).filter(node=>node.nodeName!=='DIALOG'),...document.querySelectorAll('.v03-quest,.v03-banner,.v03-place,.v03-hint,.v03-tip,.v03-prompt,.v03-caption,.mf-pickup-notice,.v03-boss,.v03-lvup,.v03-dungeon-hud')])];
 assert.ok(parts().length>=18,'the page has the pieces: '+parts().length);assert.equal(unseen(document.querySelector('.v03-quest')),false);assert.equal(unseen(app.querySelector('.mf-pickup-notice')),false);
 assert.equal(dungeon.inspectNear(),true);const box=document.querySelector('.v03-relic-modal');assert.equal(box.hidden,false);assert.deepEqual(asked,[true]);
 for(const node of parts())assert.equal(unseen(node),true,(node.id||node.className)+' over the prayer book');
 for(const node of [box,box.querySelector('.v03-relic-art'),box.querySelector('.v03-relic-desc'),box.querySelector('.v03-relic-close'),document.querySelector('#viewport')])assert.equal(unseen(node),false,node.className);
 assert.deepEqual(flashes,[],'the window says it all');dungeon.closeModal();assert.equal(document.documentElement.hasAttribute('data-v03-window'),false);assert.deepEqual(asked,[true,false]);
 for(const selector of ['.v03-quest','.mf-pickup-notice','#dot-minimap','.action-controls','.v03-party','.v03-dungeon-hud'])assert.equal(unseen(document.querySelector(selector)),false,selector+' is back');
 // The map is left with the window open: no HUD stays away for good.
 dungeon.update(.016,{mapId:'witch-cave',player:{x:book.x,y:1.4,z:book.z}});dungeon.inspectNear();assert.ok(document.documentElement.hasAttribute('data-v03-window'));dungeon.release();assert.equal(document.documentElement.hasAttribute('data-v03-window'),false);
});
test('where there is no such rule its layer is above the HUD’s all the same',()=>{
 const layer=selector=>{let z=0;for(const sheet of sheets)sheet.walkRules(rule=>{if(rule.selector===selector)rule.walkDecls('z-index',d=>{z=Number(d.value);});});return z;};
 assert.ok(layer('.v03-relic-modal')>layer('.v03-hud')&&layer('.v03-relic-modal')>layer('.v03-reward-fx'));assert.ok(layer('.v03-relic-modal')<layer('.v03-dialogue'),'a word is said over it');
});
for(const state of ['data-v03-talk','data-v04-stage','data-v03-cinema'])test(state+': the line at the top, a place’s name, the cave’s count, the rewards and the quest panel are off the picture',()=>{
 const {document,app}=page(),hud=createPlayHud({doc:document}),pickup=createPickupNotice(app);const chip=document.createElement('div');chip.className='v03-dungeon-hud';app.append(chip);document.documentElement.setAttribute(state,'');
 for(const selector of ['.v03-quest','.v03-banner','.v03-place','.v03-hint','.v03-tip','.v03-prompt','.v03-dungeon-hud','#toast','.action-controls','#dot-minimap','#player-hud'])assert.equal(unseen(document.querySelector(selector)),true,selector);
 pickup.dispose();hud.dispose();
});
test('what was said behind a window or a talk is said again after it: the line at the top and the row of a find',t=>{
 const {document,app}=page(),html=document.documentElement;t.mock.timers.enable({apis:['setTimeout','Date']});const hud=createPlayHud({doc:document,now:()=>Date.now()}),pickup=createPickupNotice(app),banner=document.querySelector('.v03-banner'),row=()=>app.querySelectorAll('.acquisition-row').length;
 for(const state of ['data-v03-window','data-v03-talk']){
  html.setAttribute(state,'');hud.watchCover();hud.flash('의뢰 완료');pickup.show({potion:1});t.mock.timers.tick(20000);assert.equal(banner.hidden,true,'it waits');assert.equal(row(),1);
  html.removeAttribute(state);hud.watchCover();t.mock.timers.tick(0);assert.equal(banner.hidden,false);assert.equal(banner.textContent,'의뢰 완료');t.mock.timers.tick(700);assert.equal(row(),1,'still there to be read');t.mock.timers.tick(9000);assert.equal(row(),0);banner.dispatchEvent(new document.defaultView.Event('animationend'));assert.equal(hud.bannerBusy(),false);
 }
 pickup.dispose();hud.dispose();
});
test('on a phone held flat two rows of finds stand below the quest panel, however long it is',()=>{
 let bottom='';sheets[0].walkRules(rule=>{if(rule.selector==='#app[data-hud-input=touch] .mf-pickup-notice'&&rule.parent?.params==='(max-height:500px)')rule.walkDecls('bottom',d=>{bottom=d.value;});});
 const m=/^max\(20px,min\(calc\(max\(10dvh,env\(safe-area-inset-bottom\)\) \+ (\d+)px\),calc\(100dvh - var\(--v03-quest-end,0px\) - (\d+)px\)\)\)$/.exec(bottom);assert.ok(m,bottom);
 // Her phone: 360 px high, the panel of the report ended at 185 (cabd5856). A row is 32 px, five between two.
 for(const [high,end] of [[360,185],[360,130],[412,200],[393,0]]){const at=Math.max(20,Math.min(high*.1+Number(m[1]),high-end-Number(m[2])));assert.ok(high-at-(32*2+5)>=end+6,`${high}: rows from ${high-at-69}, panel to ${end}`);}
});
