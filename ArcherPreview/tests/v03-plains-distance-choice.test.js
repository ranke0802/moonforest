// U58 (2026-11-29): the plains view distance is three named steps in 0.3, not fifteen percentages.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {PLAINS_VIEW_DISTANCE_KEY,PLAINS_VIEW_DISTANCE_STEPS,PLAINS_VIEW_DISTANCE_DEFAULT,setupPlainsViewDistanceControl} from '../src/plains-view-distance.js';
import {PLAINS_VIEW_CHOICES,simplifyPlainsDistance} from '../src/v03/plains-distance-choice.js';
import {setPack,t} from '../src/v03/i18n.js';
import ko from '../src/v03/locales/ko.js';
import en from '../src/v03/locales/en.js';

function settings(saved){
 const {document}=parseHTML('<html><body><select id="plains-view-distance-select"></select></body></html>');
 const select=document.getElementById('plains-view-distance-select');
 // Linkedom's select has no value setter: model the browser's (the option with that value is chosen).
 Object.defineProperty(select,'value',{configurable:true,get:()=>[...select.options].find(o=>o.hasAttribute('selected'))?.getAttribute('value')??'',
  set:v=>{for(const o of select.options)if(o.getAttribute('value')===String(v))o.setAttribute('selected','');else o.removeAttribute('selected');}});
 // As settings-panel.js builds it for 0.2 and 0.3.
 for(const value of PLAINS_VIEW_DISTANCE_STEPS){const option=document.createElement('option');option.setAttribute('value',String(value));option.textContent=Math.round(value*100)+'%';select.append(option);}
 const values=new Map(saved===undefined?[]:[[PLAINS_VIEW_DISTANCE_KEY,saved]]),applied=[];
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v))};
 const control=setupPlainsViewDistanceControl({select,storage,onChange:value=>applied.push(value)});
 applied.length=0;
 return {select,control,applied,stored:()=>values.get(PLAINS_VIEW_DISTANCE_KEY)};
}

test('every named step is one the shared control accepts, and the far one is the default',()=>{
 for(const [value] of PLAINS_VIEW_CHOICES)assert.ok(PLAINS_VIEW_DISTANCE_STEPS.includes(value),String(value));
 assert.equal(PLAINS_VIEW_CHOICES.at(-1)[0],PLAINS_VIEW_DISTANCE_DEFAULT);
});

test('the select shows three named steps in the player\'s language; the default stays as it is',()=>{
 setPack('en',en);
 const s=settings();
 simplifyPlainsDistance(s.select,t);
 assert.deepEqual([...s.select.options].map(o=>o.textContent),[t('settings.viewNear'),t('settings.viewMid'),t('settings.viewFar')]);
 assert.equal(s.select.value,String(PLAINS_VIEW_DISTANCE_DEFAULT));
 assert.deepEqual(s.applied,[],'nothing changes for a player on the default');
 simplifyPlainsDistance(s.select,t);
 assert.equal(s.select.options.length,3,'a second call leaves the select alone');
 setPack('ko',ko);
});

test('a saved step between them moves to the nearest and is saved and applied once',()=>{
 setPack('ko',ko);
 const s=settings('1.3');
 assert.equal(s.control.value,1.3);
 simplifyPlainsDistance(s.select,t);
 assert.equal(s.select.value,'1.6');
 assert.equal(s.control.value,1.6);assert.equal(s.stored(),'1.6');assert.deepEqual(s.applied,[1.6]);
 // Choosing a named step goes through the shared control as before.
 s.select.value='2';s.select.dispatchEvent(new s.select.ownerDocument.defaultView.Event('change'));
 assert.equal(s.control.value,2);assert.equal(s.stored(),'2');
});
