// 2026-12-02 21:53 user: after "끝내기" on the main menu the screen was Korean only and in another typeface.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
const KEYS=['게임을 종료했습니다','다시 시작하면 게임을 다시 불러옵니다.','다시 시작'];

test('the exit screen is written when shown, through the legacy table, in the game font',()=>{
 const main=read('main.js');
 assert.match(main,/const paintExit=\(\)=>\{[^}]*tr\('게임을 종료했습니다'\)[^}]*tr\('다시 시작하면 게임을 다시 불러옵니다\.'\)[^}]*tr\('다시 시작'\)/);
 assert.match(main,/world\.showGameExit=\(\)=>\{world\.gameExited=true;paintExit\(\);exitScreen\.hidden=false;/,'the language chosen by then');
 assert.doesNotMatch(main,/<h1>게임을 종료했습니다<\/h1>/,'no fixed Korean in the markup');
 assert.match(main,/\.story-game-exit\{[^}]*font:16px var\(--v03-font,system-ui\)\}/,'0.2 keeps the system font, 0.3 its own');
});

test('all four translations carry the three sentences',async()=>{
 for(const lang of ['en','ja','vi','zh']){
  const pack=(await import('../src/v03/locales/'+lang+'.js')).default;
  for(const key of KEYS){assert.ok(pack.legacy[key],lang+' '+key);assert.notEqual(pack.legacy[key],key);}
 }
});

test('0.3 dresses the screen in its own tone: tokens, safe areas, one small fade that reduced motion removes',()=>{
 const css=read('v03/v03.css').replace(/\/\*[\s\S]*?\*\//g,'');
 assert.match(css,/html\[data-edition="moonforest-0\.3"\] \.story-game-exit\{[^}]*env\(safe-area-inset-left\)[^}]*color:var\(--v03-text\);font-family:var\(--v03-font\)\}/);
 assert.match(css,/\.story-game-exit h1\{[^}]*color:var\(--v03-gold\)/);
 assert.match(css,/\.story-game-exit button\{[^}]*border:1px solid var\(--mf-line-mid\)[^}]*background:linear-gradient\(160deg,var\(--mf-panel-raised\),var\(--mf-panel\)\)/);
 assert.match(css,/@keyframes v03-exit-in\{from\{opacity:0;transform:translateY\(8px\)\}to\{opacity:1;transform:none\}\}/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{html\[data-edition="moonforest-0\.3"\] \.story-game-exit>div\{animation:none\}\}/);
 // Nothing on the full-screen element that holds a layer or repaints (CLAUDE.md, DOM overlays).
 const whole=css.match(/html\[data-edition="moonforest-0\.3"\] \.story-game-exit\{[^}]*\}/)[0];
 assert.doesNotMatch(whole,/will-change|filter|mix-blend-mode|mask|animation/);
});
