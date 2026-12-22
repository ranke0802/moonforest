// Readability and touch targets on 0.3 (2026-11-26, audit "화면·조작", DESIGN.md:
// text 13 px and targets 44 px on phones; since 2026-12-22 nothing under 13 px). CSS-text checks:
// the 0.3 stylesheets keep every font at 13 px or more, the touch block keeps the
// 13 px / 44 px minimums, the shared sheets are overridden only under the 0.3
// edition, and the settings dialog uses the 0.3 tokens.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {releaseRoute} from '../src/release-route.js';

const read=path=>fs.readFileSync(new URL(`../src/${path}`,import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
const V03=read('v03/v03.css'),MENU=read('v03/character-menu.css'),SHOP=read('v03/town-shop.css'),CARD=read('v03/equipment-card.css'),BENCH=read('v03/forge-bench.css');
const EDITION='html[data-edition="moonforest-0.4"]';
// Every rule with its selector and the media query it sits in ('' at top level).
function rules(text){
 const out=[];let depth=0,media=[''],start=0;
 for(let i=0;i<text.length;i++){
  if(text[i]==='{'){const head=text.slice(start,i).trim();if(head.startsWith('@')){media.push(head);start=i+1;depth++;continue;}
   const end=text.indexOf('}',i);out.push({media:media.at(-1),selector:head,body:text.slice(i+1,end)});i=end;start=i+1;continue;}
  if(text[i]==='}'){media.pop();start=i+1;depth--;}
 }
 return out;
}
// The smallest size a font declaration can reach: px, rem (16 px root) or the clamp()/max()/calc() floor.
function floorPx(value){
 const clamp=/(?:clamp|max|calc)\(\s*([\d.]+)(px|rem)/.exec(value);if(clamp)return +clamp[1]*(clamp[2]==='rem'?16:1);
 const size=/(?:^|\s)([\d.]+)(px|rem)\b/.exec(value);return size?+size[1]*(size[2]==='rem'?16:1):null;
}
function fonts(text){
 const out=[];
 for(const rule of rules(text))for(const [,prop,value] of rule.body.matchAll(/(?:^|;)\s*(font-size|font)\s*:([^;]+)/g)){const px=floorPx(value.trim());if(px!==null)out.push({...rule,prop,value:value.trim(),px});}
 return out;
}

const OWN=['v03','character-menu','town-shop','equipment-card','forge-bench','alchemy-bench','save-transfer','reward-fx','accessibility','riding-horse'];
test('no 0.4 stylesheet sets a font under 13 px',()=>{
 const small=[];
 // font-size:0 hides a button's own words behind its picture.
 for(const name of OWN)for(const f of fonts(read(`v03/${name}.css`)))if(f.px<13&&f.px!==0)small.push(`${name}.css: ${f.selector.slice(0,70)} → ${f.prop}:${f.value}`);
 assert.deepEqual(small,[]);
 // A <small> with no size of its own would be 5/6 of its parent; the floor must not outrank a rule that sizes one.
 assert.match(V03,/:where\(html\[data-edition="moonforest-0\.4"\]\) :where\(small\)\{font-size:max\(13px,/);
});

test('styles written by the 0.4 page and its scripts keep the same floor',()=>{
 const dir=new URL('../src/v03/',import.meta.url),small=[];
 // Measuring tools, not the player's screen: the bench table and the ?preview= bar.
 const TOOLS=/(^|\/)(bench|cave-preview)\.js$/;
 const files=fs.readdirSync(dir,{recursive:true}).map(String).filter(name=>name.endsWith('.js')&&!TOOLS.test(name)).map(name=>[name,fs.readFileSync(new URL(name.replaceAll('\\','/'),dir),'utf8')]);
 files.push(['moonforest-0.4.html',fs.readFileSync(new URL('../moonforest-0.4.html',import.meta.url),'utf8')]);
 for(const [name,text] of files)for(const [all,px] of text.matchAll(/(?<![\w-])font(?:-size|Size)?['"]?\s*[:=]\s*['"]?(?:(?:normal|bold|\d{3})\s+)*(?:(?:clamp|max)\()?([\d.]+)px/g))if(+px<13&&+px!==0)small.push(`${name}: ${all}`);
 assert.deepEqual(small,[]);
});

// The shared sheets still carry 0.1/0.2 sizes of 6–12 px. Each such text is either raised under the edition in
// v03.css or never on a 0.4 screen; a new small rule there has to be put in one of the two lists.
test('every small text of the shared stylesheets is raised or absent on 0.4',()=>{
 const RAISED=['.boss-hud','.player-hud','#player-hud','#player-health','.gold-drop-label','#stream-loading','.map-travel','#map-travel','#cave-inspect','#potion-count','#potion-status','#dot-minimap>strong','.minimap-travel-dialog','.minimap-region-grid small','.minimap-travel-status',
  '.hud-layout-panel','.v03-ls-wrestle-btn>kbd','#death-hint','.boss-acquisition-item','.keyboard-hint','.gold-balance','#gold-balance','[data-hud-sprite]>kbd'];
 const ABSENT=[
  [/\.(brand|commercial-top|tool-switch|run-button|joystick-hint)\b/,'hidden by the raster HUD'],
  [/^\.dot-minimap (small|strong)$|minimap-travel-launch span/,'the small line is hidden and the strong one is #dot-minimap>strong'],
  [/\.(action-button|small-action|attack-button|shield-action|dodge-action|potion-action)\b|#attack-button span|action-controls\[data-character=/,'the raster HUD draws a picture over the words'],
  [/#chapter-dialog|\.chapter-|\.uit-|#ui-test/,'the 0.2 journal, bag and quest strip (chapter-quest.js is not loaded)'],
  [/boss-spawn-row|summon|goblin|boss-kind|boss-count|boss-catalog|boss-selection-help/,'the summon panel, a developer tool'],
  [/diagnostic|live-fps|commercial-fps/,'the performance meter, a developer tool'],
  [/help-dialog|help-note/,'replaced by the 0.3 guide'],
  [/equipment-(panel|options)/,'hidden on 0.4'],
  [/loading-card|text-button/,'the loading card has its own sizes in the page'],
  [/^\.toast$|#app>\.toast$/,'#toast is drawn at 17 px and more (hud-layout.css)'],
  [/\.(game-settings|motion-speed-dialog|motion-speed-toggle|build-tag|eyebrow|status-pill|character-info|character-caption|character-select|quality-select|target-status|scene-footer|camera-hint|camera-zoom-options|style-control|attack-speed-control|attack-speed-slider|player-combat-status)\b|#camera-zoom-status|#speed-label|^kbd$/,'inside the settings dialog, raised as one (next test)'],
 ];
 const own=rules(V03).filter(r=>r.selector.includes(EDITION)||r.selector.includes('html[data-v03-vital]')||r.selector.includes('html[data-edition]'));
 for(const name of RAISED){
  const id=name.replace(/^\.(map-travel|gold-balance|player-hud)$/,'#$1').replace('.minimap-region-grid small','#minimap-travel-dialog small').replace(/^\.minimap-travel-dialog$/,'#minimap-travel-dialog').replace('.keyboard-hint','.keyboard-hint kbd');
  assert.ok(own.some(r=>r.selector.includes(id)&&fonts(`${r.selector}{${r.body}}`).some(f=>f.px>=13)),`${name} is raised to 13 px on 0.4`);
 }
 const loose=[];
 for(const sheet of ['styles','dot-minimap','mobile-ui','mobile-viewport','commercial-ui','hud-raster-v1','hud-layout','cave-story','chapter-quest'])
  for(const f of fonts(read(`${sheet}.css`)))if(f.px<13&&f.px!==0)for(const one of f.selector.split(/,(?![^()]*\))/)){
   const sel=one.trim();if(RAISED.some(name=>sel.includes(name))||ABSENT.some(([re])=>re.test(sel)))continue;loose.push(`${sheet}.css: ${sel} → ${f.value}`);
  }
 assert.deepEqual(loose,[]);
});

test('every kind of text in the settings dialog is 13 px',()=>{
 const S=`${EDITION} #motion-speed-dialog.game-settings`,own=rules(V03).filter(r=>r.selector.startsWith(S)&&r.media==='');
 assert.ok(own.some(r=>r.selector===S&&/font-size:13px/.test(r.body)),'the dialog itself');
 for(const name of ['small','p','label','summary','a','.status-pill span','button:not(.icon-button)','.build-tag','.eyebrow','kbd','select','output','input','.scene-footer','.camera-hint','.target-status','#camera-zoom-status','#fullscreen-button','.player-combat-status'])
  assert.ok(own.some(r=>r.selector.includes(name)&&/font-size:13px/.test(r.body)),name);
});

test('phones read 13 px in the play HUD, menus and settings',()=>{
 const touch=rules(V03).filter(r=>r.media.includes('pointer:coarse'));
 const size=name=>touch.filter(r=>r.selector.includes(name)).map(r=>floorPx(/font-size:([^;]+)/.exec(r.body)?.[1]??'')).filter(v=>v!==null);
 for(const name of ['.v03-quest-kicker','.v03-errand-title','.v03-errand-step','.v03-prompt-action','.v03-tip-text','#player-health','#gold-balance','.mf-weapon-condition','#dot-minimap>strong','.v03-title-kicker','.v03-title-sub','.v03-slot-detail','#motion-speed-description']){
  assert.ok(size(name).length,`${name} has a touch size`);assert.ok(Math.min(...size(name))>=13,`${name} ≥ 13 px on touch`);
 }
});

test('pressed things are 44 px on phones',()=>{
 const touch=rules(V03).filter(r=>r.media.includes('pointer:coarse'));
 const has=(list,name,re)=>list.some(r=>r.selector.includes(name)&&re.test(r.body));
 for(const name of ['.v03-menu-item','.v03-panel-back','.v03-panel-accept','.settings-section>summary','#close-motion-speed'])assert.ok(has(touch,name,/min-height:44px/),name);
 // 2026-12-02: the potion choices are a strip of square buttons at least 46 px wide (no modal list).
 assert.match(V03,/\.mf-potion-choices button\{[^}]*width:clamp\(46px[^}]*aspect-ratio:1/);
 assert.match(V03,/\.v03-language-row select\{[^}]*min-height:44px/);
 assert.match(MENU,/\.mf-character-menu nav button,\.mf-menu-filters button,\.mf-character-menu select,\.mf-menu-item button\{min-height:44px/);
 assert.match(MENU,/\.mf-menu-filters button\{min-width:44px\}/);
 const menuTouch=rules(MENU).filter(r=>r.media.includes('pointer:coarse'));
 for(const name of ['.mf-menu-potion-slots button','.mf-skill-training button','.mf-skill-invest','button.mf-skill-node'])assert.ok(has(menuTouch,name,/min-height:44px/),name);
 const shopTouch=rules(SHOP).filter(r=>r.media.includes('pointer:coarse'));
 assert.ok(has(shopTouch,'.mf-town-shop button',/min-height:2\.75rem/),'shop buttons 2.75rem (44 px)');
});

test('the bag detail labels and the forge cells read at the body size',()=>{
 assert.match(MENU,/\.mf-menu-item \.mf-equipment-card small,\.mf-menu-item \.mf-menu-quantity\{[^}]*font-size:inherit/);
 // The forge is the bench since 2026-11-27 (forge-bench.css); the old gauge view's rules are gone.
 const sizes=(selector,media='')=>rules(BENCH).filter(r=>r.media===media&&r.selector.split(',').includes(selector)).map(r=>/font-size:([^;}]+)/.exec(r.body)?.[1]).filter(Boolean);
 const body=+/([\d.]+)rem/.exec(sizes('.mf-bench .mf-forge-item dl')[0])[1];
 const cells=sizes('.mf-bench-legend li').map(v=>+/([\d.]+)rem/.exec(v)[1]);
 assert.ok(cells.length&&cells.every(v=>v>=body),`forge cells ${cells} ≥ the card's ${body}rem`);
 // On touch screens both read at the same 13 px floor.
 assert.ok(rules(BENCH).some(r=>r.media.includes('pointer:coarse')&&/\.mf-bench-legend li/.test(r.selector)&&/\.mf-bench \.mf-forge-item dl/.test(r.selector)&&/font-size:max\(13px/.test(r.body)));
 // On short landscape screens the card and the cells share the left column beside the bench.
 const short=rules(BENCH).filter(r=>r.media.includes('max-height:500px'));
 assert.ok(short.some(r=>r.selector==='.mf-bench'&&/grid-template-areas:"side focus" "legend focus" "legend foot"/.test(r.body)));
 assert.equal(/\.mf-forge-(gauge|legend|track|rail)\b/.test(SHOP),false,'no old gauge rules left in town-shop.css');
});

test('shared stylesheets are overridden only under the 0.3 edition',()=>{
 // The edition attribute is written by main.js from releaseRoute(): 0.3 (and its
 // 0.4 world entry) only, never the 0.2 entry.
 assert.equal(releaseRoute('http://127.0.0.1:4173/moonforest-0.2.html').edition,null);
 assert.equal(releaseRoute('http://127.0.0.1:4173/moonforest-0.4.html').edition,'moonforest-0.4');
 const shared=['#dot-minimap','#potion-count','.keyboard-hint strong','#motion-speed-dialog'];
 const loose=rules(V03).filter(r=>shared.some(name=>r.selector.includes(name))&&!/html\[data-v03-talk\]|html\[data-v03-zoom\]|html\[data-v03-cinema\]/.test(r.selector))
  .flatMap(r=>r.selector.split(/,(?![^()]*\))/)).filter(sel=>shared.some(name=>sel.includes(name))&&!sel.trim().startsWith(EDITION));
 assert.deepEqual(loose,[]);
 for(const name of ['#dot-minimap>strong','#potion-count','.keyboard-hint strong'])
  assert.ok(fonts(V03).some(f=>f.selector.startsWith(EDITION)&&f.selector.includes(name)&&f.px>=13),name);
});

test('the settings dialog is drawn with the 0.3 tokens',()=>{
 const S=`${EDITION} #motion-speed-dialog.game-settings`;
 const own=rules(V03).filter(r=>r.selector.startsWith(S));
 const body=sel=>own.find(r=>r.selector===S+sel)?.body??'';
 assert.match(body(''),/background:var\(--mf-panel\)/);assert.match(body(''),/border:1px solid var\(--mf-line-mid\)/);
 assert.match(body(''),/border-radius:var\(--mf-radius-lg\)/);assert.match(body(''),/font-family:var\(--v03-font\)/);
 assert.match(own.map(r=>r.selector+'{'+r.body).join('\n'),/:is\(select,button,input[^{]*\{[^}]*background:var\(--mf-panel-raised\)[^}]*border-radius:var\(--mf-radius\)/);
 assert.ok(own.some(r=>/accent-color:var\(--mf-gold-hi\)/.test(r.body)),'sliders and boxes take the gold accent');
 assert.ok(own.some(r=>/:focus-visible/.test(r.selector)&&/outline:2px solid var\(--mf-focus\)/.test(r.body)),'one focus ring');
 for(const r of own)assert.doesNotMatch(r.body,/#(131b2b|111a2c|171e31|252b42|726286)/i,'no 0.1/0.2 navy');
});

// U56 (2026-11-29): the settings showed the 0.2 sword picker (plain sword +5) while the bag's field sword is +3.
test('0.3 settings do not show the 0.2 equipment picker; the bag is where gear is worn',()=>{
 assert.ok(rules(V03).some(r=>r.selector===`${EDITION} #equipment-panel`&&/display:none/.test(r.body)));
});

// 2026-12-11 (user): title screen must never vertically scroll and always stays ONE vertical column
// (never 2 columns), scaling head/menu spacing fluidly so all 6 entries fit every aspect ratio.
test('title screen prevents vertical scroll and keeps all 6 entries in 1 fluid column across heights',()=>{
 const innerRules=rules(V03).filter(r=>r.selector==='.v03-title-inner');
 assert.ok(innerRules.some(r=>r.media===''&&/box-sizing:border-box/.test(r.body)&&/overflow:hidden/.test(r.body)),'.v03-title-inner uses border-box and overflow:hidden');
 for(const r of innerRules)assert.doesNotMatch(r.body,/overflow-y\s*:\s*auto/i,'title must never enable vertical scroll');
 const menuRules=rules(V03).filter(r=>r.selector==='.v03-menu');
 assert.ok(menuRules.length>=2,'base and short-screen .v03-menu rules exist');
 for(const r of menuRules){
  assert.doesNotMatch(r.body,/display\s*:\s*grid|grid-template-columns/i,'title menu never switches to 2-column grid');
 }
 assert.ok(menuRules.some(r=>r.media.includes('max-height:540px')&&/flex-direction:column/.test(r.body)),'short screens keep single-column flex menu');
 assert.ok(rules(V03).some(r=>r.media.includes('max-height:540px')&&r.selector==='.v03-menu-item'&&/min-height:clamp\(/.test(r.body)),'short screens scale item rhythm fluidly');
 // Title-to-menu separation must stay visibly larger than item-to-item spacing.
 const shortInner=innerRules.find(r=>r.media.includes('max-height:540px'));
 assert.ok(shortInner&&/gap:clamp\(18px/.test(shortInner.body),'title head keeps generous separation above the menu on short screens');
});

// 2026-12-09 (user S23): touch tip card sits higher (+14px, not +48px) so it clears the quest card below.
test('touch tip card clears the left quest card top edge',()=>{
 const touchTip=rules(V03).filter(r=>r.media.includes('pointer:coarse')&&r.selector==='.v03-tip');
 assert.ok(touchTip.some(r=>/top:calc\(max\(6px,env\(safe-area-inset-top\)\) \+ 14px\)/.test(r.body)),'touch .v03-tip sits at +14px above quest card');
});

// 2026-12-22 (user): the dark band along the bottom belongs to scenes and talk, not to play.
test('in play nothing darkens the bottom of the picture; scenes and talk keep their band',()=>{
 const play=rules(V03).filter(r=>/#app(\.cave-map)?>\.vignette$/.test(r.selector));
 assert.equal(play.length,2,'outdoors and the cave (its shared rule is stronger)');
 for(const r of play){
  assert.match(r.selector,/^html\[data-edition="moonforest-0\.4"\]\[data-v03-screen=play\]:not\(\[data-v03-cinema\],\[data-v04-stage\]\) #app/);
  const down=/linear-gradient\(180deg,([^)]*\)[^)]*)\)/.exec(r.body)[1];assert.match(down,/transparent \d+%$/,'the vertical shade ends clear: '+down);
 }
 assert.match(read('styles.css'),/\.vignette\{[^}]*rgba\(6,10,20,\.8\)/,'the shared shade is unchanged for the other pages');
 assert.ok(rules(V03).some(r=>r.selector==='.v03-dialogue'&&/linear-gradient\(0deg,#0{6}/.test(r.body)),'a talk has its own band');
});
