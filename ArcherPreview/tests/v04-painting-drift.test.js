// A painting that fills the screen while the story is told (dialogue.js, v03.css .is-journal) drifts very slowly.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {createDialogue,driftOf} from '../src/v03/dialogue.js';
import {setTypewriterEnabled} from '../src/v03/typewriter.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';

const css=readFileSync(new URL('../src/v03/v03.css',import.meta.url),'utf8'),a11y=readFileSync(new URL('../src/v03/accessibility.css',import.meta.url),'utf8');
const rules=[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([,selector])=>/\.v03-dialogue-portrait\.is-journal/.test(selector)&&!/:has\(/.test(selector));
test('only the transform moves, slowly, and never past the picture’s edge',()=>{
 const names=['in','out','right','left'].map(name=>'v03-paint-'+name);
 for(const name of names){
  const body=new RegExp('@keyframes '+name+'\\{(.+)\\}\\n').exec(css)?.[1];assert.ok(body,name);assert.ok(css.includes(name),name+' is used');
  const ends=[...body.matchAll(/\{([^}]*)\}/g)].map(match=>match[1]);assert.equal(ends.length,2);
  for(const end of ends){
   assert.deepEqual(end.split(';').filter(Boolean).map(row=>row.split(':')[0].trim()),['transform'],name);
   const [,x,y,scale]=/translate\((-?[\d.]+)%?,(-?[\d.]+)%?\) scale\(([\d.]+)\)/.exec(end).map(Number),reach=(scale-1)/2*100;
   assert.ok(Math.abs(x)<=reach&&Math.abs(y)<=reach,`${name}: ${end} keeps the screen covered`);assert.ok(scale<1.1);
  }
 }
 const seconds=Number(/v03-paint-in (\d+)s/.exec(css)[1]);assert.ok(seconds>=25,seconds+' s one way');
 for(const [,selector,body] of rules){assert.doesNotMatch(body,/will-change|mix-blend-mode|backdrop-filter/,selector);assert.doesNotMatch(body,/filter:(?!none)/,selector);}
});
test('who asked for less motion sees the painting still',()=>{
 assert.match(css,/@media \(prefers-reduced-motion:reduce\)\{\.v03-dialogue-portrait\.is-journal\.is-in\{animation:none!important\}\}/);
 assert.match(a11y,/html\[data-mf-motion\] \.v03-dialogue-portrait\.is-journal\.is-in\{animation:none!important\}/);
});
test('the drift goes on while lines are said over one painting, starts anew with the next, and ends with it',t=>{
 setTypewriterEnabled(false);const {document,window}=parseHTML('<html><body></body></html>'),dialogue=createDialogue({doc:document,portraitFor:()=>'face.webp',later:fn=>{fn();return ()=>{};}});t.after(()=>dialogue.dispose());
 const art=document.querySelector('.v03-dialogue-portrait'),next=()=>document.querySelector('.v03-dialogue-next').dispatchEvent(new window.Event('click',{bubbles:true}));
 let entered=0;const add=art.classList.add.bind(art.classList);art.classList.add=(...names)=>{if(names.includes('is-in'))entered++;add(...names);};
 void dialogue.play([{who:'',text:'1',illustration:'a/one.webp'},{who:'x',text:'2',illustration:'a/one.webp'},{who:'x',text:'3',illustration:'a/two.webp'},{who:'x',text:'4'}]);
 assert.equal(art.dataset.drift,String(driftOf('a/one.webp')));assert.equal(entered,1);next();assert.equal(entered,1,'the same picture is not begun again');
 next();assert.equal(entered,2);assert.equal(art.dataset.drift,String(driftOf('a/two.webp')));assert.ok(art.classList.contains('is-journal'));
 next();assert.equal(art.classList.contains('is-journal'),false,'a face does not drift');next();assert.equal(art.hidden,true,'nothing is left to move');
});
// User 2026-12-30: "일단 2장에서 사이사이에 원화 들어가는거 다 빼자", "그 요아힘이 가시 박혔다고 온 씬 하나만 살리자", "그거랑 비맞을 때 같이 망토 쓰는거도 살리자".
test('two paintings are left between the scenes of chapter 2, the thorn and the rain, and they do not go the same way',()=>{
 const arts=[...new Set(Object.values(elenaJournal('ko').DIALOGUES).flat().map(line=>line.illustration).filter(Boolean))];
 assert.equal(arts.length,2,arts.join(' '));assert.ok(arts.some(url=>/excuse/.test(url))&&arts.some(url=>/rain-tree/.test(url)),arts.join(' '));assert.equal(new Set(arts.map(driftOf)).size,2);
});
