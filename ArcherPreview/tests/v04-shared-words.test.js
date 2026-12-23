// The parts of the shared game a player of 0.4 meets speak the player's language (2026-12-23): the HUD editor, the
// loading and failure screens, fullscreen, the roads between areas, the settings and the labels of the play screen.
// They keep their Korean as the key (i18n.js tr()), so a word that has no translation simply stayed Korean, unseen.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {LANGUAGES,tr,useLanguage} from '../src/v03/i18n.js';
import {HUD_GROUPS} from '../src/hud-layout.js';

const KOREAN=/[가-힣]/,read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const others=LANGUAGES.filter(row=>row.id!=='ko').map(row=>row.id);
// Every Korean text a module writes: plain literals, and the text nodes and labels of its templates. Words put together
// at run time are given whole.
function words(source,joined=[]){
 const {document}=parseHTML('<html><body></body></html>'),out=new Set(joined);
 const code=source.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[;{},\s])\/\/[^\n]*/g,'$1');
 for(const match of code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)){
  const text=(match[1]??match[2]??match[3]).replace(/\\n/g,'\n').replace(/\\(.)/g,'$1');if(!KOREAN.test(text))continue;
  if(!text.includes('<')){if(!text.includes('${'))out.add(text);continue;}
  const box=document.createElement('div');box.innerHTML=text.replace(/\$\{[^{}]*\}/g,'');
  const walk=document.createTreeWalker(box,4);for(let node=walk.nextNode();node;node=walk.nextNode())if(!node.nodeValue.includes('${'))out.add(node.nodeValue);
  for(const node of box.querySelectorAll('[title],[aria-label],[placeholder]'))for(const name of ['title','aria-label','placeholder'])if(node.getAttribute(name))out.add(node.getAttribute(name));
 }
 return [...out].filter(text=>KOREAN.test(text));
}
const stayedKorean=async list=>{
 const left=[];
 try{for(const id of others){await useLanguage(id);for(const text of list)if(KOREAN.test(tr(text)))left.push(id+' · '+text.trim());}}finally{await useLanguage('ko');}
 return left;
};
test('the HUD editor: every item of its list and everything it says',async()=>{
 assert.deepEqual(await stayedKorean(HUD_GROUPS.map(group=>group.label)),[]);
 const saved=['배치를 적용했습니다. 브라우저 저장은 사용할 수 없습니다. ','배치를 저장했습니다. '],after='JSON 다운로드를 요청했습니다. 시작되지 않으면 파일 링크를 눌러 주세요.';
 const list=words(read('../src/hud-layout.js'),saved.map(text=>text+after)).filter(text=>!saved.includes(text)&&text!==after&&!text.includes("['x'"));
 assert.ok(list.length>50);assert.deepEqual(await stayedKorean(list),[]);
});
test('loading, a failure and the way out of it, fullscreen and the roads',async()=>{
 const main=read('../src/main.js'),fail=[...main.matchAll(/loadingView\.fail\([^\n]*/g)].map(match=>match[0]).join('\n');assert.ok(fail.includes('맵 이동 다시 시도'));
 for(const [name,source] of [['main.js fail()',fail],['loading-view.js',read('../src/loading-view.js')],['fullscreen.js',read('../src/fullscreen.js')],['map-travel.js',read('../src/map-travel.js')],['map-route.js',read('../src/map-route.js')]]){
  const list=words(source).filter(text=>text!=='게임 실행 오류: '&&!text.endsWith('눌러 주세요. '));assert.ok(list.length,name);assert.deepEqual(await stayedKorean(list),[],name);
 }
 assert.deepEqual(await stayedKorean(['다시 불러오기를 눌러 주세요. Failed to fetch','게임 실행 오류: Failed to fetch','월광이 안전한 석판으로 되돌렸습니다','불러오는 중 (1.2/3.4MB)','화면 준비하는 중 (1/3)']),[]);
});
test('the settings, except the names of the developers’ own numbers',async()=>{
 for(const name of ['weather-settings','camera-zoom','render-scale-settings','movement-speed-settings','quality-restore-settings','character-style-settings']){
  const list=words(read(`../src/${name}.js`));assert.ok(list.length,name);assert.deepEqual(await stayedKorean(list),[],name);
 }
 // Its section titles and notes; the two long paragraphs on how to compare a boss's cost stay with the developers.
 const list=words(read('../src/settings-panel.js')).filter(text=>!/진단을 켜고 3초|기본 계측으로|근거리 LOD|궁수, 기존 전사|최대 2배까지|상단 화질을|화면 · 카메라에서 화질을/.test(text));
 assert.ok(list.length>25);assert.deepEqual(await stayedKorean(list),[]);
});
test('what is read aloud or shown on hover on the play screen',async()=>{
 const {document}=parseHTML(read('../moonforest-0.4.html')),list=[];
 for(const node of document.querySelectorAll('#viewport,#gold-balance,#dot-minimap,#dot-minimap [aria-label],.topbar .brand,.top-actions [aria-label],.action-controls,.action-controls [aria-label],.action-controls [title],#loading [aria-label],#death-dialog [aria-label]'))
  for(const name of ['title','aria-label'])if(KOREAN.test(node.getAttribute(name)??''))list.push(node.getAttribute(name));
 assert.ok(list.length>10);assert.deepEqual(await stayedKorean([...list,...words(read('../src/player-health-bar.js'))]),[]);
});
