// The twelve switches of the land's look (src/v03/look/options.js): on by default, kept, by address, and heard.
import test from 'node:test';
import assert from 'node:assert/strict';
import {LOOK_IDS,LOOK_KEY,INDEX,amounts,setupLook,on,amount,chosen,change,changeAll,lookOn,setLook,pace,setPace,stamp,listen,disposeLook} from '../src/v03/look/options.js';
import {setupAccessibility,setAccessibility,disposeAccessibility} from '../src/v03/accessibility.js';

const store=(first={})=>{const map=new Map(Object.entries(first));return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,String(value)),map};};

test('twelve switches, all on, until the player says otherwise; the choice is kept',()=>{
 const kept=store();setupLook({store:kept,search:''});
 assert.equal(LOOK_IDS.length,14);assert.ok(LOOK_IDS.includes('splash')&&LOOK_IDS.includes('wet'));assert.ok(LOOK_IDS.every(id=>on(id)&&amount(id)===1));assert.ok(lookOn());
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
