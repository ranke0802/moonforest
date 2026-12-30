// Rika dressed later than the start (src/v03/rika-new/later.js, 2026-12-30): not while Joachim and Elena stand on the title, always before she is seen.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dressLater,othersFirst,toldIn} from '../src/v03/rika-new/later.js';
import {createSaveSession} from '../src/v03/save-slots.js';
import {tellEarlierChapters} from '../src/v03/chapter-trial.js';
import {openNewGame,chapterProgress} from '../src/v03/chapter-progress.js';

const mesh=(name,{skeleton={},isVisible=true,corners=9,metadata}={})=>({name,skeleton,isVisible,metadata,isDisposed(){return !!this.gone;},getTotalVertices:()=>corners});
function hero({body2=()=>({}),wear=null,finish=async()=>{},paint=async()=>{}}={}){
 const skin=mesh('Body',{metadata:{moonforestPlayerFlash:true}}),line=mesh('Body_Outline',{metadata:undefined}),spare=mesh('Armour',{isVisible:false}),sword=mesh('Golden_Oathblade',{skeleton:null}),empty=mesh('root',{corners:0});
 const body={meshes:[skin,line,spare,sword,empty]},world={newRika:null},log=[],state={current:true};
 const made=()=>({rika:{hideOld(){log.push('hidden by her new body '+skin.isVisible);skin.isVisible=line.isVisible=false;}}});
 world.dressHero=dressLater({world,body,isCurrent:()=>state.current,wear:wear?()=>wear({world,log,made,state}):async()=>{log.push('wear');await null;world.newRika=body2()&&made();},finish:async()=>{log.push('finish '+skin.isVisible);await finish();},paint:async()=>{log.push('paint');await paint();}});
 return {skin,line,spare,sword,empty,body,world,log,state};
}
test('until she is wanted nothing of her is in the picture and her feet leave nothing; sword and sheath stay',()=>{
 const h=hero();assert.deepEqual([h.skin,h.line,h.spare,h.sword,h.empty].map(m=>m.isVisible),[false,false,false,true,true]);
 assert.equal(h.skin.metadata.wornUnder,true);assert.equal(h.skin.metadata.moonforestPlayerFlash,true,'what else is said about her stays');assert.equal(h.line.metadata.wornUnder,true);assert.equal(h.sword.metadata,undefined);assert.equal(typeof h.world.dressHero,'function');assert.deepEqual(h.log,[]);
});
test('she is dressed once, whoever asks waits for the same, and her old skin is not in any picture in between',async()=>{
 const h=hero(),ask=h.world.dressHero,a=ask(),b=ask();assert.equal(a,b);assert.equal(h.world.dressHero,ask,'as long as it goes on somebody may still ask');let seen=false;const watch=setInterval(()=>{seen||=h.skin.isVisible;},0);
 await a;clearInterval(watch);assert.equal(seen,false);assert.deepEqual(h.log,['wear','finish false','hidden by her new body true','paint']);assert.equal(h.skin.isVisible,false);assert.equal(h.world.dressHero,null,'she is dressed');assert.ok(!('wornUnder' in h.skin.metadata)||h.skin.metadata.wornUnder===undefined);
});
test('a file that did not come is asked for once more; without a new body she is seen as she was, with the pictures of her old skin and not before',async()=>{
 let n=0;const again=hero({wear:async({world,log,made})=>{log.push('wear');if(++n===2)world.newRika=made();}});await again.world.dressHero();assert.deepEqual(again.log.slice(0,3),['wear','wear','finish false']);assert.equal(again.skin.isVisible,false);
 let come;const pictures=new Promise(go=>{come=go;}),none=hero({body2:()=>null,finish:()=>pictures}),job=none.world.dressHero();for(let i=0;i<20;i++)await null;assert.equal(none.skin.isVisible,false,'not grey');come();await job;
 assert.deepEqual(none.log,['wear','wear','finish false','paint']);assert.deepEqual([none.skin,none.line,none.spare].map(m=>m.isVisible),[true,true,false]);assert.ok(!none.skin.metadata.wornUnder);
});
test('it never fails: she is there whatever goes wrong; another body meanwhile, and nothing of this one is touched',async t=>{
 t.mock.method(console,'warn',()=>{});
 for(const part of ['finish','paint']){const h=hero({body2:()=>null,[part]:async()=>{throw new Error('no');}});await h.world.dressHero();assert.equal(h.skin.isVisible,true,part);assert.equal(h.world.dressHero,null);}
 const gone=hero({wear:async({state,log})=>{log.push('wear');state.current=false;}}),mine=gone.world.dressHero,job=mine();const next=()=>{};gone.world.dressHero=next;await job;assert.deepEqual(gone.log,['wear']);assert.equal(gone.skin.isVisible,false);assert.equal(gone.world.dressHero,next,'the next one keeps hers');
});
const memory=(rows=new Map())=>({get length(){return rows.size;},key:i=>[...rows.keys()][i]??null,getItem:k=>rows.has(k)?rows.get(k):null,setItem:(k,v)=>{rows.set(k,String(v));},removeItem:k=>{rows.delete(k);}}),E='moonforest-0.4';
test('known from the records alone who is seen first',()=>{
 const local=memory(),session=memory();assert.equal(othersFirst(createSaveSession({local,session,edition:E})),false,'a first visit');
 const first=createSaveSession({local,session,edition:E});first.commit({chapter:1,character:'warrior-plains'});assert.equal(othersFirst(createSaveSession({local,session,edition:E})),false);
 const save=createSaveSession({local,session,edition:E});chapterProgress(first.journey,{1:[{id:'M00',steps:[{}]}]}).markComplete();assert.equal(toldIn(save),true);assert.equal(othersFirst(save),true,'told in another slot: the two are on the title');
 // Straight into a record: chapter 1 of one that has told it is hers again; chapter 2 is not, though chapter 1 was never told there.
 const straight=(slot,mode)=>{const s=createSaveSession({local,session,edition:E});s.request(slot,mode);return othersFirst(createSaveSession({local,session,edition:E}));};
 assert.equal(straight(1,'load'),false);assert.equal(straight(1,'new'),false);
 const other=memory(),there=createSaveSession({local:other,session,edition:E});there.commit({chapter:2,character:'warrior-plains'});openNewGame(there.journey,2);
 assert.equal(toldIn(createSaveSession({local:other,session,edition:E})),false,'a game begun in chapter 2');createSaveSession({local:other,session,edition:E}).request(1,'load');assert.equal(othersFirst(createSaveSession({local:other,session,edition:E})),true);
 tellEarlierChapters(there.journey,2);assert.equal(toldIn(createSaveSession({local:other,session,edition:E})),true);assert.equal(othersFirst({get intent(){throw new Error('no storage');}}),false);
});
test('the game asks for it: the start leaves her, and every place that shows her waits for her',()=>{
 const read=name=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8'),main=read('main.js'),boot=read('v03/boot.js'),attract=read('v03/boot-attract.js'),story=read('v03/story.js');
 assert.match(main,/heroAway===true\)world\.dressHero=dressLater\(/);assert.match(main,/if\(!world\.dressHero\)await paintHer\(/,'none of her programs is asked for');assert.match(main,/dressHero:\(\)=>world\.dressHero\?\.\(\)/);
 const enter=boot.slice(boot.indexOf('async function enterPlay('),boot.indexOf('async function sceneUp('));assert.match(enter,/if\(!party\.on\)await needHero\(true\);/);assert.ok(enter.indexOf('needHero(true)')<enter.indexOf('stage2.prologue'));
 assert.match(boot,/if\(!party\.on&&!state\.busy&&!state\.arriving\)api\.dressHero\?\.\(\);/,'and in play, whatever way led there');assert.match(attract,/if \(!party \|\| !pair\(\)\) \{ await herself\(\); return false; \}/);assert.match(story,/api\.world\?\.dressHero\?null:/,'her lids are made for her new body');
});
