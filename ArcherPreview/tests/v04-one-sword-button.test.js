// User, 2026-12-28: "레슬링, 방어용 검술 없애달랬는데 아직있음." (and before: "칼 하나로 막기 다하는거임. 레슬링도 없애자.") Nothing of either is left where a player
// could meet it: buttons, keys, lessons, tips, the guide, the HUD list, the bout with Baltan's double, chapter 2; in five languages.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,readdirSync} from 'node:fs';import {parseHTML} from 'linkedom';
import {HUD_GROUPS} from '../src/hud-layout.js';import * as chapter1 from '../src/v03/data/chapter1.js';import {elenaJournal} from '../src/v03/data/chapter2.js';import {guideRows} from '../src/v03/controls-guide.js';import {setPack} from '../src/v03/i18n.js';import {createDuelRival} from '../src/longsword-review/duel-rival.js';
const LANGS=['ko','en','ja','zh','vi'],pack=async lang=>(await import('../src/v03/locales/'+lang+'.js')).default;
const strings=(value,path='',out=[])=>{if(typeof value==='string')out.push([path,value]);else if(Array.isArray(value))value.forEach((row,i)=>strings(row,path+'['+i+']',out));else if(value&&typeof value==='object')for(const key in value)strings(value[key],path+'.'+key,out);return out;};
// The grapple, and a button of its own for the blade's guard.
const GRAPPLE=/레슬링|메치기|몸싸움|들이받|wrestl|grappl|レスリング|組みに|組み合|投げた|摔投|摔跤|扭打|肩撞|vật ngã|vật lộn|lao vào vật/i,OWN_BUTTON=/막기 버튼|guard button|防御ボタン|格挡按钮|nút đỡ/i;
const files=(dir)=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(new URL(entry.name+'/',dir)):entry.name.endsWith('.js')?[new URL(entry.name,dir)]:[]);

for(const lang of LANGS)test(`no word of a grapple or of a guard button (${lang})`,async()=>{
 const words=[...strings(await pack(lang),lang),...strings(elenaJournal(lang),'chapter2')];if(lang==='ko')words.push(...strings(chapter1,'chapter1'));assert.ok(words.length>1500);
 assert.deepEqual(words.filter(([,text])=>GRAPPLE.test(text)||OWN_BUTTON.test(text)),[]);
});
test('whoever holds the sword in both hands is never told of F: the lessons and tips of the long sword, his page of chapter 2',async()=>{
 for(const lang of LANGS){
  const story=(await pack(lang)).story,row=(set,own)=>({...own,...(story?.[set]?.[own.id]??{})}),spring=elenaJournal(lang),shield=new Set(chapter1.COMBAT_HINTS.filter(hint=>hint.style==='shield').map(hint=>hint.id));
  const said=[...chapter1.COMBAT_HINTS.filter(hint=>!shield.has(hint.id)).map(hint=>row('hints',hint)),...chapter1.LESSONS.map(lesson=>row('lessons',lesson)),...chapter1.TIPS.map(tip=>row('tips',tip)),...(spring.LESSONS??[]).filter(lesson=>lesson.who==='joachim')];assert.ok(said.length>20);
  for(const one of said){assert.doesNotMatch([one.keys,one.touch].join(' '),/(?:^|[^A-Za-z])F(?:$|[^A-Za-z0-9])/,lang+' '+one.id+': '+one.keys);assert.notEqual(one.target,'#v03-ls-wrestle');if(!shield.has(one.id))assert.notEqual(one.target,'#guard-button',one.id);}
 }
});
test('the guide names F only for what still has it: a shield, her light, the horse',async()=>{
 for(const lang of LANGS){
  setPack(lang,await pack(lang));const rows=guideRows({hint:id=>chapter1.COMBAT_HINTS.find(row=>row.id===id),tip:id=>chapter1.TIPS.find(row=>row.id===id)});
  const f=rows.filter(([,row])=>/(?:^|[^A-Za-z])F(?:$|[^A-Za-z0-9])/.test(row.keys)).map(([name])=>name);assert.ok(f.length<=5,lang+': '+f);for(const [name] of rows)assert.doesNotMatch(name,GRAPPLE);
 }
 setPack('ko',null);
});
test('no button of it on the page, none in the HUD list, nobody asks for it',()=>{
 const {document}=parseHTML(readFileSync(new URL('../moonforest-0.4.html',import.meta.url),'utf8'));
 for(const button of document.querySelectorAll('button'))assert.doesNotMatch([button.id,button.className,button.title,button.getAttribute('aria-label'),button.textContent].join(' '),/wrestle|레슬링|몸싸움|검 막기/i,button.id);
 for(const group of HUD_GROUPS)assert.doesNotMatch(group.id+group.selector+group.label,/wrestle|레슬링|몸싸움|검 막기/);
 for(const file of [new URL('../src/main.js',import.meta.url),new URL('../src/input.js',import.meta.url),...files(new URL('../src/v03/',import.meta.url))]){const text=readFileSync(file,'utf8');assert.doesNotMatch(text,/v03-ls-wrestle|beginWrestleThrow|inflictWrestleThrow|wrestleBurst|pressDefence/,file.pathname);}
 const rival=createDuelRival({maxHp:500});assert.deepEqual(Object.keys(rival).filter(key=>/wrestl/i.test(key)),[],'nor does his double');
});
