// The user's rule (2026-12-22): "앞으로 UI 추가할 때는 HUD 목록에도 넣어줘". Whatever stands at a fixed place on the play
// screen can be moved in the HUD editor, or is named here with the reason why there is nothing to move.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {HUD_GROUPS} from '../src/hud-layout.js';
import {HUD_SELECTORS} from '../src/v03/hud-occupancy.js';

const root=new URL('../src/v03/',import.meta.url);
const files=(dir=root)=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(new URL(entry.name+'/',dir)):/\.(js|css)$/.test(entry.name)?[new URL(entry.name,dir)]:[]);
const NOT_MOVED={
 '#loading .v03-loadtip':'loading screen','#loading .v03-lore':'loading screen','.v03-download-line':'loading screen','.v03-tap-begin':'before the dream','[data-v03-layer]':'title, panels and talk fill the screen',
 '#v03-hud-tooltip':'stands at the button it explains','.mf-potion-choices':'opens at the potion button',
 '.v03-blink':'whole screen','.v03-cine':'whole screen','.v03-turn-veil':'whole screen','.v03-wake-veil':'whole screen','.v04-fade':'whole screen','.v04-numb':'whole screen','.v03-reward-fx':'whole screen','.v03-relic-modal':'a window over the paused cave',
 '.v03-hud':'the layer the quest panel, tip and prompt stand in','.v03-duel-hud':'?mode=duel has a page of its own','.v03-duel-result':'?mode=duel has a page of its own',
 '.mf-character-menu':'a window over the paused world','.mf-town-shop.is-bench':'a window over the paused world',
 '.v03-ending-skip':'only in the last scene of the cave, where the HUD is away',
};
// Same element, another name in the list.
const ALIAS={'.v03-ls-pad':'.v03-ls-pad:not(.is-touch-ring)','.v03-dop-hud':'#v03-doppelganger-hud','.v03-ls-wrestle-btn':'#v03-ls-wrestle'};
test('every fixed part of the play screen is in the HUD editor’s list or has a reason not to be',()=>{
 const found=new Set();
 for(const file of files())for(const match of readFileSync(file,'utf8').matchAll(/(?:^|[}\n`])\s*([#.[][^{}`;@]*)\{[^{}]*position:fixed/g))for(const selector of match[1].split(',').map(text=>text.trim()))found.add(selector);
 assert.ok(found.size>20,'the reader works');
 const listed=new Set(HUD_GROUPS.flatMap(group=>group.selector.split(',').map(text=>text.trim())));
 assert.deepEqual([...found].filter(selector=>!NOT_MOVED[selector]&&!listed.has(ALIAS[selector]??selector)),[]);
 for(const selector of ['.v03-tip','.v03-prompt','.v03-dungeon-hud','.v03-party','.v03-party-heal'])assert.ok(listed.has(selector),selector);
});
test('a part that is hidden while the editor is open can still be seen there',()=>{
 const css=readFileSync(new URL('../src/hud-layout.css',import.meta.url),'utf8');
 for(const name of ['v03-tip','v03-prompt','v03-dungeon-hud','v03-party','v03-party-heal','v04-beat','v04-scene-skip','v04-chat','v04-rival','v03-dop-hud','v03-ls-wrestle-btn','v03-ls-pad'])assert.match(css,new RegExp('\\.'+name+'(?:,[^{]*)?\\)?\\[data-hud-edit-reveal\\]'),name);
});
test('the guide light keeps clear of the companions and the cave’s line; nothing invisible turns it away',()=>{
 for(const selector of ['.v03-party','.v03-party-heal','#v03-ls-wrestle','.v03-dungeon-hud','.v04-scene-skip'])assert.ok(HUD_SELECTORS.includes(selector),selector);
 // These two are only faded out, so they keep a box on the screen when there is nothing to see.
 for(const selector of ['.v04-chat','.v04-rival'])assert.ok(!HUD_SELECTORS.includes(selector),selector);
});
// User, 2026-12-23 (a 846-wide and a 2530-wide window): the faces and the healing button kept their pixel size while everything round them grew.
test('chapter 2’s pieces grow and shrink with the rest of the screen, their viewport units divided by the same factor',()=>{
 const css=readFileSync(new URL('v03.css',root),'utf8'),zoomed=css.slice(css.indexOf('html[data-v03-zoom] :is(.v03-quest'),css.indexOf('{zoom:var(--v03-ui,1)}'));
 for(const name of ['.v03-party','.v03-party-heal','.v03-ls-wrestle-btn','.v04-beat','.v04-scene-skip','.v04-chat','.v04-rival','.v03-dungeon-hud'])assert.ok(zoomed.includes(name),name);
 for(const file of ['party/party-hud.js','party/party-chat.js','party/party-rival.js','party/stage-director.js']){
  const text=readFileSync(new URL(file,root),'utf8');
  for(const rule of text.match(/\.(?:v03-party(?:-heal)?|v04-(?:beat|chat|rival))\{[^}]*\}/g)??[])assert.doesNotMatch(rule,/\d(?:vw|vh|vmin|vmax)(?! \/ var\(--v03-ui,1\))/,file+': '+rule.slice(0,80));
 }
});
test('the faces stand below the minimap at every height of the window',()=>{
 const css=readFileSync(new URL('party/party-hud.js',root),'utf8'),map=readFileSync(new URL('../hud-raster-v1.css',root),'utf8');
 assert.match(css,/\.v03-party\{--map-end:[^;]*124px \+ clamp\(96px,calc\(11vw \/ var\(--v03-ui,1\)\),140px\)\);[^}]*top:max\(calc\(50% - 80px\),var\(--map-end\)\)/);
 assert.match(map,/#dot-minimap\{top:calc\(env\(safe-area-inset-top\) \+ 83px\)[^}]*width:clamp\(96px,calc\(11vw \/ var\(--v03-ui,1\)\),140px\)/); // the box it is reckoned from
});
