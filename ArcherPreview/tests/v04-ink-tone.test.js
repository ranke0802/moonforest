// How strong the drawn line round the figures is: the player's own choice (src/ink-tone.js; user 2026-12-30: "진하기를 조절하고 싶음").
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {NullEngine,Scene} from '@babylonjs/core';
import {INK_TONE_DEFAULT,INK_TONE_KEY,inkStrength,onInkTone,setInkStrength,setupInkTone} from '../src/ink-tone.js';
import {outlineMaterial} from '../src/character-outlines.js';
import {buildNpcInkFragment} from '../src/character-ink-shaders.js';
import {LOOK_INK,LOOK_WORDS} from '../src/v03/look/look-words.js';
import {setupLook} from '../src/v03/look/options.js';
import {mountLookSettings} from '../src/v03/look/look-settings.js';

const shelf=(first={})=>{const kept=new Map(Object.entries(first));return {getItem:key=>kept.get(key)??null,setItem:(key,value)=>{kept.set(key,String(value));},kept};};
test('until an edition asks for it every line is as it was; then a little paler, and what the player chose is kept',()=>{
 assert.equal(inkStrength(),1);const store=shelf();assert.equal(setupInkTone({store}),INK_TONE_DEFAULT);
 const heard=[],stop=onInkTone(value=>heard.push(value));setInkStrength(.4);setInkStrength(7);setInkStrength(-1);setInkStrength(NaN);stop();setInkStrength(.3);
 assert.deepEqual(heard,[.4,1,0]);assert.equal(JSON.parse(store.kept.get(INK_TONE_KEY)).strength,.3);
 assert.equal(setupInkTone({store}),.3);assert.equal(setupInkTone({store:shelf({[INK_TONE_KEY]:'{"strength":"no"'})}),INK_TONE_DEFAULT);
});
test('the hull is laid over what is behind it as soon as its ink is thinner, and is opaque again in full',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);
 for(const kind of [false,true,'painted','painted-hero','enemy','pet']){const material=outlineMaterial(scene,kind);setInkStrength(1);const whole=material.needAlphaBlending();setInkStrength(.5);assert.equal(material.needAlphaBlending(),true,String(kind));setInkStrength(1);assert.equal(material.needAlphaBlending(),whole,String(kind));}
 scene.dispose();engine.dispose();
});
test('all passes that draw ink ask the same number',()=>{
 assert.match(buildNpcInkFragment(),/alpha\*inkStrength/);
 for(const [file,word] of [['src/character-outlines.js',/mesh\.visibility\*inkStrength\(\)/],['src/character-interior-ink.js',/setFloat\('inkStrength',inkStrength\(\)\)/],['src/character-style.js',/style\.outline\?inkStrength\(\):0/],['src/v03/rika-new/page/src/fur-cape/ink.js',/INK_FADE\.hullFloor,inkStrength\(\)/]])assert.match(readFileSync(new URL('../'+file,import.meta.url),'utf8'),word,file);
});
test('its row stands in the settings beside the switches, in five languages, and works at once',()=>{
 const {document,window}=parseHTML('<html><body><div id="host"></div></body></html>'),host=document.querySelector('#host');
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{configurable:true,get(){return this.getAttribute('data-value')??'auto';},set(v){this.setAttribute('data-value',v);}});setupLook({store:shelf(),search:''});setupInkTone({store:shelf()});
 assert.deepEqual(Object.keys(LOOK_INK).sort(),Object.keys(LOOK_WORDS).sort());
 const row=mountLookSettings({doc:document,host,language:()=>'ko'}),slide=host.querySelector('.mf-look-ink input'),out=host.querySelector('.mf-look-ink output');
 assert.equal(host.querySelector('.mf-look-ink span').textContent,'외곽선 진하기');assert.equal(out.textContent,'75%');
 slide.value='20';slide.dispatchEvent(new window.Event('input'));assert.equal(inkStrength(),.2);assert.equal(out.textContent,'20%');row.dispose();
});
