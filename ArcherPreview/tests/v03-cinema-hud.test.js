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

// U27 (2026-11-29): the lesson words sat at 30% of the height, on the wolf and the driver in
// front of the hero. They stay big and centred, higher up; the banner yields the top edge.
test('the lesson line sits in the upper middle and the banner moves out of its way',()=>{
 const decls=sel=>{const out=[];css.walkRules(r=>{if(r.selector===sel)r.walkDecls('top',d=>out.push({value:d.value,media:r.parent?.type==='atrule'?r.parent.params:''}));});return out;};
 const hint=decls('.v03-hint');
 const base=hint.find(d=>!d.media),touch=hint.find(d=>/coarse/.test(d.media));
 assert.match(base.value,/15vh/);assert.doesNotMatch(base.value,/30%/);
 assert.equal(touch.value,'max(64px,15%)');
 const banner=decls('.v03-hud:has(.v03-hint:not([hidden])) .v03-banner');
 assert.ok(banner.some(d=>!d.media),'on every screen, not only touch');
});

// U29 (2026-11-29): in a fight a tip card on a PC window keeps to the right edge (measured with the
// real stylesheets in Chrome: 900x600 from 504..882 px to 648..882 px; 1280x720 942..1262 px).
test('in a fight the tip card on a PC window is narrower and keeps to the right edge',()=>{
 let rule=null;css.walkRules(r=>{if(r.selector==='html[data-v03-combat] .v03-tip')rule=r;});
 assert.ok(rule);assert.equal(rule.parent.type,'atrule');assert.match(rule.parent.params,/not \(pointer:coarse\)/,'touch keeps its top card');
 let width='';rule.walkDecls('width',d=>{width=d.value;});assert.match(width,/26vw/);
});
