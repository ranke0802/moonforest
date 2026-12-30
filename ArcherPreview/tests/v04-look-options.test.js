// The twelve switches of the land's look (src/v03/look/options.js): on by default, kept, by address, and heard.
import test from 'node:test';
import assert from 'node:assert/strict';
import {LOOK_IDS,LOOK_KEY,INDEX,amounts,setupLook,on,amount,chosen,change,changeAll,lookOn,setLook,pace,setPace,stamp,listen,disposeLook,SEASONS,landSeason,chooseSeason} from '../src/v03/look/options.js';
import {LOOK_SEASON} from '../src/v03/look/look-words.js';
import {mountLookSettings} from '../src/v03/look/look-settings.js';
import {LANGUAGES} from '../src/v03/i18n.js';
import {parseHTML} from 'linkedom';
import {setupAccessibility,setAccessibility,disposeAccessibility} from '../src/v03/accessibility.js';

const store=(first={})=>{const map=new Map(Object.entries(first));return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,String(value)),map};};

test('twelve switches, all on, until the player says otherwise; the choice is kept',()=>{
 const kept=store();setupLook({store:kept,search:''});
 assert.equal(LOOK_IDS.length,16);assert.ok(['splash','wet','snow','steps'].every(id=>LOOK_IDS.includes(id)));assert.ok(LOOK_IDS.every(id=>on(id)&&amount(id)===1));assert.ok(lookOn());
 assert.equal(change('mirror',false),false);assert.equal(on('mirror'),false);assert.equal(amounts[INDEX.mirror],0);
 assert.deepEqual(JSON.parse(kept.map.get(LOOK_KEY)).off,['mirror']);
 setupLook({store:kept,search:''});assert.equal(on('mirror'),false);assert.equal(on('grade'),true);
 changeAll(true);assert.ok(LOOK_IDS.every(on));changeAll(false);assert.ok(LOOK_IDS.every(id=>!on(id)));changeAll(true);
 assert.throws(()=>on('bloom'));
 disposeLook();
});

test('the address is stronger than the store and is not stored; a touch of the switch is stronger than the address',()=>{
 const kept=store({[LOOK_KEY]:JSON.stringify({off:['blur']})});
 setupLook({store:kept,search:'?look-blur=1&look-ao=0'});
 assert.equal(on('blur'),true);assert.equal(on('ao'),false);assert.equal(chosen('ao'),true);
 assert.deepEqual(JSON.parse(kept.map.get(LOOK_KEY)).off,['blur']);
 change('ao',true);assert.equal(on('ao'),true);
 setupLook({store:kept,search:'?look=0'});assert.equal(lookOn(),false);assert.ok(LOOK_IDS.every(id=>!on(id)));
 setLook(true);assert.equal(on('ao'),true);
 disposeLook();
});

test('listeners hear a change once, the stamp goes up, "less motion" takes the blur only',()=>{
 setupAccessibility({doc:null,view:null,storage:null});setupLook({store:store(),search:''});
 const heard=[],stop=listen((id,value)=>heard.push([id,value]));
 const before=stamp();change('shafts',false);change('shafts',false);assert.deepEqual(heard,[['shafts',false]]);assert.ok(stamp()>before);
 setAccessibility({motion:'on'});assert.equal(on('blur'),false);assert.equal(chosen('blur'),true);assert.equal(on('grade'),true);
 setAccessibility({motion:'off'});assert.equal(on('blur'),true);assert.deepEqual(heard.slice(1),[['blur',false],['blur',true]]);
 setPace('mirror',2);assert.equal(pace('mirror'),2);setPace('mirror',9);assert.equal(pace('mirror'),3);assert.equal(on('mirror'),true);
 stop();change('shafts',true);assert.equal(heard.length,3);
 disposeLook();disposeAccessibility();
});

test('the season of the land is as the story tells it until the player picks one; kept, heard once, and by address without being kept',()=>{
 const kept=store();setupLook({store:kept,search:''});assert.equal(landSeason(),'auto');const heard=[],stop=listen((id)=>heard.push(id));
 assert.equal(chooseSeason('winter'),'winter');chooseSeason('winter');chooseSeason('monsoon');assert.equal(landSeason(),'winter');assert.deepEqual(heard,['season']);assert.equal(JSON.parse(kept.map.get(LOOK_KEY)).season,'winter');stop();
 change('mirror',false);assert.equal(JSON.parse(kept.map.get(LOOK_KEY)).season,'winter');setupLook({store:kept,search:''});assert.equal(landSeason(),'winter');assert.equal(on('mirror'),false);
 setupLook({store:kept,search:'?look-season=summer'});assert.equal(landSeason(),'summer');change('mirror',true);assert.equal(JSON.parse(kept.map.get(LOOK_KEY)).season,'winter');chooseSeason('auto');assert.equal(landSeason(),'auto');assert.equal(JSON.parse(kept.map.get(LOOK_KEY)).season,undefined);disposeLook();
});
test('the row of the seasons stands in the settings in every language and follows the choice',()=>{
 for(const {id} of LANGUAGES){
  setupLook({store:store(),search:''});const {document,window}=parseHTML('<main></main>');Object.defineProperty(window.HTMLSelectElement.prototype,'value',{configurable:true,get(){return this.getAttribute('data-value')??'auto';},set(v){this.setAttribute('data-value',v);}});const host=document.querySelector('main'),group=mountLookSettings({doc:document,host,language:()=>id}),pick=host.querySelector('[data-look-season]'),[title,names,note]=LOOK_SEASON[id];
  assert.equal(pick.querySelectorAll('option').length,SEASONS.length);assert.equal(names.length,SEASONS.length);assert.ok(new Set(names).size===SEASONS.length);assert.ok(host.textContent.includes(title)&&host.textContent.includes(note));assert.equal(host.querySelectorAll('[data-look]').length,LOOK_IDS.length);
  pick.value='winter';pick.dispatchEvent(new window.Event('change'));assert.equal(landSeason(),'winter');chooseSeason('autumn');assert.equal(pick.value,'autumn');group.dispose();assert.equal(host.children.length,0);disposeLook();
 }
});
