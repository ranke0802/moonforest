// The first words of a first visit (user 2026-12-29): the picker stands on the browser's own language, and the cards that tell of a
// failure speak it, too.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';
const html=readFileSync(new URL('../moonforest-0.4.html',import.meta.url),'utf8'),inline=id=>html.match(new RegExp('<script id="'+id+'">([\\s\\S]*?)</script>'))[1];
function visit(languages,{stored=null}={}){
 const {document,window}=parseHTML(html),store=new Map(stored?[['moonforest:lang:v1',stored]]:[]),watchers=[],heard=new Map(),storage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,String(value)),removeItem:key=>store.delete(key)};
 window.HTMLElement.prototype.focus=function(){};
 const view={document,navigator:{languages,language:languages[0]},localStorage:storage,sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},location:{search:'',href:'https://example.test/moonforest-0.4.html'},setTimeout:()=>0,clearTimeout(){},addEventListener:(key,fn)=>heard.set(key,fn),removeEventListener(){},URL,Date,Promise,performance,
  MutationObserver:class{constructor(fn){watchers.push(fn);}observe(){}}};view.window=view;
 runInNewContext(inline('moonforest-v03-splash'),view);runInNewContext(inline('moonforest-startup-guard'),view);
 return {document,view,store,heard,fail(){document.getElementById('loading').classList.add('error');for(const fn of watchers)fn();},active:()=>document.querySelector('.v03-lang-list .is-active')?.lang};
}
test('the picker stands on the first language of the browser that the game has, on English without one, and keeps nothing',()=>{
 for(const [languages,want] of [[['ko-KR','en'],'ko'],[['en-GB'],'en'],[['fr-FR','ja'],'ja'],[['zh-TW'],'zh-Hans'],[['vi'],'vi'],[['de-DE'],'en'],[[],'en']]){
  const f=visit(languages);assert.equal(f.active(),want,String(languages));assert.equal(f.store.size,0);assert.equal(f.document.querySelectorAll('.v03-lang-list button').length,5);
 }
 const again=visit(['en-US'],{stored:'ja'});assert.equal(again.active(),undefined,'chosen before: no picker');assert.equal(again.document.documentElement.dataset.lang,'ja');assert.equal(again.view.__moonforestSplash.guess,undefined);
});
test('a game that cannot start takes the picker away and goes on in the browser’s language',async()=>{
 const f=visit(['en-US']);let picked=null;f.view.__moonforestSplash.picked.then(id=>{picked=id;});f.fail();await Promise.resolve();await Promise.resolve();
 assert.equal(f.document.querySelector('.v03-lang-pick'),null);assert.equal(picked,'en');assert.equal(f.view.__moonforestSplash.guess,'en');assert.equal(f.store.size,0);
});
test('without the game’s files the card has its few words in the five languages',()=>{
 for(const [tag,title,button] of [['ko','게임 실행 파일을 불러오지 못했습니다','다시 불러오기'],['en','The game files could not be loaded','Reload'],['ja','ゲームファイルを読み込めませんでした','再読み込み'],['vi','Không tải được tệp trò chơi','Tải lại'],['zh','无法加载游戏文件','重新载入']]){
  const f=visit([tag]);f.heard.get('error')({target:{tagName:'SCRIPT'}});assert.equal(f.document.getElementById('loading-title').textContent,title);assert.equal(f.document.getElementById('retry-load').textContent,button);
 }
});
test('the 3D card is said again once the language pack is here',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');assert.match(main,/say\(\);console\.error\(error\);[\s\S]{0,260}startLanguage\(\)\.then\(\(\)=>\{say\(\);translateTree\(document\.getElementById\('loading'\)\);\}\)/);
});
