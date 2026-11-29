// 2026-11-29 (checklist U26): the health, quest, buttons, minimap and the fps meter covered the
// opening scene. While it plays (html[data-v03-cinema], story.js) the HUD steps back as in a talk.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import postcss from 'postcss';

const css=postcss.parse(readFileSync(new URL('../src/v03/v03.css',import.meta.url),'utf8'));

test('everything a talk hides is hidden during the opening scene too',()=>{
 let rule=null;css.walkRules(r=>{if(!rule&&r.selector.includes('html[data-v03-talk] #app .action-controls'))rule=r;});
 assert.ok(rule);
 const selectors=rule.selector.split(',').map(s=>s.trim());
 const talk=selectors.filter(s=>s.startsWith('html[data-v03-talk]'));
 assert.ok(talk.length>=10);
 for(const s of talk)assert.ok(selectors.includes(s.replace('html[data-v03-talk]','html[data-v03-cinema]')),s);
 assert.match(rule.toString(),/opacity:0!important/);assert.match(rule.toString(),/pointer-events:none!important/);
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
