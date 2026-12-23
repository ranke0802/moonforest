import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {setupCameraTurn,setCameraTurn,cameraTurn,followTurn,mountCameraTurnSettings,CAMERA_TURN_KEY,FOLLOW_TURN} from '../src/v03/camera-turn.js';

// 2026-12-03 (user): the camera as it is stays the default; an option turns it with the way the warrior runs.
const memory=()=>{const map=new Map();return {getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),map};};

test('fixed by default; follow turns the camera with the sideways part of the move only',()=>{
 const store=memory();assert.equal(setupCameraTurn({store}),'fixed');
 const camera={alpha:1};
 assert.equal(followTurn(camera,1,0,.016),false);assert.equal(camera.alpha,1,'fixed never turns it');
 setCameraTurn('follow');assert.equal(store.getItem(CAMERA_TURN_KEY),'follow');assert.equal(setupCameraTurn({store}),'follow','kept for the next visit');
 assert.equal(followTurn(camera,0,1,.016),false,'straight on: no turn');
 assert.equal(followTurn(camera,.05,1,.016),false,'a stick barely off centre: no turn');
 followTurn(camera,1,0,.5);assert.ok(Math.abs(camera.alpha-(1+FOLLOW_TURN.rate*.1))<1e-9,'right turns alpha up (the view swings right), a long frame counts 0.1 s');
 const before=camera.alpha;followTurn(camera,-1,-1,.05);assert.ok(Math.abs(camera.alpha-(before-FOLLOW_TURN.rate*FOLLOW_TURN.back*.05))<1e-9,'left while backing up: slower, the other way');
 assert.equal(setCameraTurn('spin'),'fixed','an unknown value is the default');
});

test('the settings row writes the choice in every language and main.js turns only on a free camera',()=>{
 const {document}=parseHTML('<div class="settings-sections"><details class="settings-section"><div class="settings-display-options"></div></details></div>');
 setupCameraTurn({store:memory()});
 const host=document.querySelector('.settings-sections'),row=mountCameraTurnSettings({doc:document,host,t:key=>key});
 const select=host.querySelector('[data-camera-turn]');assert.equal(select.value,'fixed');
 Object.defineProperty(select,'value',{value:'follow',configurable:true});select.dispatchEvent(new document.defaultView.Event('change'));assert.equal(cameraTurn(),'follow');
 assert.equal(mountCameraTurnSettings({doc:document,host,t:key=>key}),null,'one row');row.dispose();assert.equal(host.querySelector('[data-camera-turn]'),null);
 for(const lang of ['ko','en','ja','vi','zh']){const src=readFileSync(new URL(`../src/v03/locales/${lang}.js`,import.meta.url),'utf8');for(const key of ['settings.cameraTurn','settings.cameraTurnFixed','settings.cameraTurnFollow','settings.cameraTurnNote'])assert.ok(src.includes(`'${key}':`),lang+' '+key);}
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/if\(world\.gameplayV03&&[^;{}]*?!input\.cameraPointers\?\.size&&input\.mousePointer==null&&!world\.v03\?\.cameraFocus\)followTurn\(world\.camera,movement\.x,movement\.y,/);
});
