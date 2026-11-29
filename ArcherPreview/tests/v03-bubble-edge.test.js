// U40 (2026-11-29): the driver's bubble, pinned to the left edge while he was off screen, was cut
// in half there and lay on the quest panel. Its size is read once per line; the whole bubble stays
// on screen and slides out from behind the HUD's measured boxes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createPlayHud} from '../src/v03/play-hud.js';

function hud(width=280,height=60){
 const {document}=parseHTML('<html><body></body></html>');
 const h=createPlayHud({doc:document});
 const body=document.querySelector('.v03-bubble-body'),box=document.querySelector('.v03-bubble');
 Object.defineProperty(body,'offsetWidth',{get:()=>width});Object.defineProperty(body,'offsetHeight',{get:()=>height});
 const at=()=>box.style.transform.match(/translate3d\((-?\d+)px, ?(-?\d+)px/).slice(1).map(Number);
 return {h,at};
}

test('a bubble off the left edge stays whole on screen',()=>{
 const {h,at}=hud(280,60);h.setBubble('으아악! 누가 좀!');
 h.moveBubble(-400,200,800,400);
 const [x,y]=at();assert.equal(x,150,'half of 280 plus a 10 px margin');assert.ok(y-9-60>=10,'its top is on screen');
 h.moveBubble(1400,200,800,400);assert.equal(at()[0],650);
});

test('a bubble over a HUD box slides toward the middle; nothing moves when the place is free',()=>{
 const {h,at}=hud(200,50);h.setBubble('살려 주세요!');
 const calls=[];const space={avoid(p){calls.push([p.x,p.y]);if(p.x<-.5){p.x*=.4;p.y*=.4;return true;}return false;}};
 h.moveBubble(-400,120,800,400,space);
 const [x]=at();assert.ok(x>110,'pushed out of the panel: '+x);assert.equal(calls.length,1);
 h.moveBubble(400,200,800,400,space);assert.equal(at()[0],400,'free: where the projection put it');
});
