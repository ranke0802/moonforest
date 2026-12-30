// The pages of chapter 2 in the title's gallery (data/chapter2/pages.js, gallery-view.js). The author 2026-12-30, about the paintings that no scene shows any more: "빼고 컷신 스샷으로 대체".
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import STILLS from '../src/v03/data/chapter2/stills.js';
import {PAGES,STILLS_FOLDER,STILL_FILES,stillOf} from '../src/v03/data/chapter2/pages.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {createGallery} from '../src/v03/gallery.js';
import {createTitleScreen} from '../src/v03/title-screen.js';
import {useLanguage,t} from '../src/v03/i18n.js';
import {EDITION_STILL_FILES} from '../scripts/edition-deployment.mjs';
import {HEADERS} from '../scripts/stage-cloudflare-pages.mjs';

// What is said in each picture, in Korean: whoever puts a line into one of these scenes moves its number in pages.js.
const SAID={'c2-prologue':'그래. 도착하면','c2-wagon':'…다음 봄에는','c2-eased':'다행이다.','c2-meet':'풀리면 다시 오세요.','c2-excuse':'아픕니다. 꽤.','c2-excuse-well':'손을 내민','c2-relief':'옆 사람이','c2-stream':'뿌리가','c2-rain':'우리는 그의 망토를','c2-wake':'의자에 앉은 채로',
 'c2-your-back':'다음부터는','c2-moon':'그는 한참을','c2-promise':'…하루는 제가','c2-dart':'…목에','c2-reach':'닿지','c2-farewell':'와 줬네요','c2-door':'일지는','c2-woods':'나는 비비앙이','c2-lab':'자는 거야.','c2-halian':'할리안의 이마에','c2-road':'요아힘과','c2-rika':'엘레나 성녀님?','c2-fear':'빼앗긴다.',
 'c2-fall':'비비앙이 어둠을','c2-table':'그것을 보면서도','c2-hand':'교대하러'};
const LANGS=['ko','en','ja','zh','vi'],folder=new URL('../public/'+STILLS_FOLDER,import.meta.url);
test('the pages are told scenes, each once, in the order of the story, and the line under each picture is said in five languages',()=>{
 assert.ok(PAGES.length>=20&&PAGES.length<=26,'pages '+PAGES.length);assert.equal(new Set(PAGES.map(([id])=>id)).size,PAGES.length);
 for(const lang of LANGS){
  const {QUESTS,DIALOGUES}=elenaJournal(lang),told=QUESTS.flatMap(quest=>quest.steps).filter(step=>step.type==='scene').map(step=>step.scene);
  const at=PAGES.map(([id])=>told.indexOf(id));assert.ok(at.every(i=>i>=0),'not told: '+PAGES[at.indexOf(-1)]);assert.deepEqual(at,[...at].sort((a,b)=>a-b),'the order of the story');
  for(const [id,line] of PAGES){const text=DIALOGUES[id][line]?.text;assert.ok(text?.trim(),`${lang} ${id} ${line}`);if(lang==='ko')assert.ok(text.startsWith(SAID[id]),`${id} ${line} is now: ${text}`);else assert.doesNotMatch(text,/[가-힣]/);}
 }
});
test('a page shows its own picture, until that is there the painting the scene had, and without either it is no page yet',()=>{
 const {PAGES:pages,DIALOGUES}=elenaJournal('ko');for(const id in STILLS)assert.ok(PAGES.some(page=>page[0]===id),id+' has a picture and no page');
 for(const [id,line] of PAGES){
  const page=pages[id],painted=DIALOGUES[id].find(row=>row.illustration)?.illustration;
  if(painted)assert.ok(!STILLS[id]&&page.image===painted,id+' is told with a painting: that is its page');
  if(STILLS[id]){assert.match(page.image,new RegExp(`/assets/chapter2-stills/${id}-${STILLS[id]}\\.webp$`));assert.match(page.small,new RegExp(`/${id}-${STILLS[id]}-s\\.webp$`));}
  else{assert.equal(stillOf(id),null);if(page)assert.ok(existsSync(new URL(page.image)),id+' falls back to '+page.image);}
  if(page)assert.equal(page.words,DIALOGUES[id][line].text);
 }
 // Every scene that had a page when the paintings were taken out (2026-12-30) has one still.
 for(const id of ['c2-wagon','c2-meet','c2-excuse','c2-rain','c2-wake','c2-moon','c2-promise','c2-dart','c2-reach','c2-farewell','c2-door','c2-woods','c2-lab','c2-halian','c2-fear','c2-table','c2-hand'])assert.ok(pages[id],id);
});
// Width and height of a WebP (a plain one, or one with an extended head).
const size=b=>{assert.equal(b.toString('latin1',0,4)+b.toString('latin1',8,12),'RIFFWEBP');const kind=b.toString('latin1',12,16);return kind==='VP8 '?[b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff]:kind==='VP8X'?[b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1]:[kind];};
// A checkout without public/assets (sparse) has nothing to look at; GitHub has it all.
test('every picture is there, 1280 x 720 and a small one, under a name that carries its contents, and nothing else is',{skip:!existsSync(folder)&&!process.env.CI?'no pictures in this checkout':false},()=>{
 if(!STILL_FILES.length)return;
 assert.deepEqual(readdirSync(folder).sort(),[...STILL_FILES].sort());let all=0;
 for(const [id,hash] of Object.entries(STILLS)){
  const large=readFileSync(new URL(`${id}-${hash}.webp`,folder)),small=readFileSync(new URL(`${id}-${hash}-s.webp`,folder));all+=small.length;
  assert.equal(createHash('sha256').update(large).digest('hex').slice(0,8),hash,id+' is not what its name says');assert.deepEqual(size(large),[1280,720],id);assert.deepEqual(size(small),[400,225],id);
  assert.ok(large.length<=150e3,`${id} ${large.length} bytes`);assert.ok(small.length<=30e3,`${id} small ${small.length} bytes`);
 }
 assert.ok(all<500e3,'the grid asks for '+all+' bytes');
});
test('the build puts them on the site, and there they are kept for a year',()=>{
 assert.deepEqual([...EDITION_STILL_FILES],STILL_FILES.map(file=>STILLS_FOLDER+file));assert.equal(STILL_FILES.length,2*Object.keys(STILLS).length);
 assert.match(readFileSync(new URL('../scripts/build-moonforest-edition.mjs',import.meta.url),'utf8'),/\.\.\.EDITION_STILL_FILES/);assert.ok(HEADERS.includes(`/ArcherPreviewSite/${STILLS_FOLDER}*\n`));
});

// Linkedom has neither activeElement nor focus.
function screen(){
 const {document,window}=parseHTML('<html><body></body></html>');let focused=null;window.HTMLElement.prototype.focus=function(){focused=this;};
 Object.defineProperty(document,'activeElement',{configurable:true,get:()=>focused&&document.contains(focused)?focused:document.body});
 const title=createTitleScreen({doc:document,wait:async()=>{}});title.show();
 return {document,title,press:(key,code=key)=>{const event=new window.Event('keydown',{bubbles:true,cancelable:true});Object.assign(event,{key,code});document.dispatchEvent(event);return event;},click:node=>node.dispatchEvent(new window.Event('click',{bubbles:true}))};
}
const page=(label,n,more)=>({label,image:`large-${n}.webp`,small:`small-${n}.webp`,words:`words ${n}`,...more});
test('the grid asks for small pictures only; a press opens one large with its words, the arrows go on, Escape goes back one step at a time',async()=>{
 const {document,title,press,click}=screen();
 const done=title.showGallery({sections:[{id:'scenes',label:'S',total:5,entries:[page('A',0),{label:'no picture'},page('B',1),page('C',2,{small:undefined})]},{id:'bestiary',label:'M',total:9,entries:[{label:'wolf'}]},{id:'titles',label:'T',note:'none'}]});
 const cells=[...document.querySelectorAll('[data-category=scenes] .v03-gallery-page')],view=()=>document.querySelector('.v03-gallery-view'),panel=document.querySelector('.v03-panel');
 assert.deepEqual([...document.querySelectorAll('img')].map(img=>img.src),['small-0.webp','small-1.webp','large-2.webp'],'a page without a small picture shows its painting');assert.ok([...document.querySelectorAll('img')].every(img=>img.loading==='lazy'||img.getAttribute('loading')==='lazy'));
 assert.equal(document.querySelectorAll('[data-category=scenes] li').length,4);assert.equal(document.querySelector('[data-category=scenes] small').textContent,'4 / 5');assert.equal(document.querySelectorAll('[data-category=bestiary] button').length,0);
 assert.equal(cells[0].getAttribute('aria-label'),'A. words 0');click(cells[1]);
 const shown=()=>[view().querySelector('.v03-gallery-large').src,view().querySelector('strong').textContent,view().querySelector('span').textContent,view().querySelector('small').textContent];
 assert.deepEqual(shown(),['large-1.webp','B','words 1','2 / 3']);const [before,leave,next]=view().querySelectorAll('button');assert.equal(before.getAttribute('aria-label'),t('gallery.before'));assert.equal(next.getAttribute('aria-label'),t('gallery.next'));assert.equal(leave.textContent,t('panel.back'));assert.equal(document.activeElement,leave);
 press('ArrowRight');assert.deepEqual(shown(),['large-2.webp','C','words 2','3 / 3']);assert.ok(next.disabled&&!before.disabled);press('d','KeyD');assert.equal(shown()[3],'3 / 3','nothing after the last');
 press('ArrowLeft');press('ArrowLeft');assert.equal(shown()[3],'1 / 3');assert.ok(before.disabled);press('Tab');assert.equal(document.activeElement,next,'Tab stays with the buttons of the picture');
 assert.ok(press('Escape').defaultPrevented);assert.equal(view(),null);assert.equal(panel.hidden,false,'the gallery is still open');assert.equal(document.activeElement,cells[0],'where the last picture was');
 press('ArrowRight');assert.equal(document.activeElement,cells[1]);click(cells[1]);click(view().querySelector('.v03-gallery-leave'));assert.equal(view(),null);
 press('Escape');assert.equal(panel.hidden,true);assert.equal(await done,null);
 // Another panel afterwards has its keys to itself.
 const pick=title.chooseSlot({mode:'new',index:[{slot:1,used:false},{slot:2,used:false}],bootSlot:1});press('ArrowDown');assert.equal(document.activeElement.dataset.slot,'2');title.closePanel();await pick;title.dispose();
});
test('all that is found, in five languages: every page of the chapter stands under its quest’s name with the words of the scene',async()=>{
 const chapter=await import('../src/v03/data/chapter1.js'),found={getItem:key=>key.startsWith('v03-gallery-v1:')?'1':null,setItem(){}},gallery=createGallery({slot:1,journey:found,index:()=>[{slot:1,used:true}],inspectSlot:()=>found});
 for(const lang of LANGS){
  await useLanguage(lang);const journal=elenaJournal(lang),{document,title}=screen(),done=title.showGallery({sections:gallery.sections({QUESTS:[]},journal)}),cells=[...document.querySelectorAll('[data-category=scenes] .v03-gallery-page')].slice(6),pages=PAGES.filter(([id])=>journal.PAGES[id]);
  assert.equal(cells.length,pages.length,lang);pages.forEach(([id],i)=>{const quest=journal.QUESTS.find(row=>row.steps.some(step=>step.scene===id));assert.equal(cells[i].textContent,quest.title,id);assert.equal(cells[i].getAttribute('aria-label'),`${quest.title}. ${journal.PAGES[id].words}`);});
  title.closePanel();await done;title.dispose();
 }
 await useLanguage('ko');assert.ok(chapter.QUESTS.length);
 const words=await Promise.all(LANGS.map(async lang=>(await import(`../src/v03/locales/${lang}.js`)).default.ui));for(const key of ['gallery.before','gallery.next'])assert.equal(new Set(words.map(ui=>ui[key])).size,5,key);
});
