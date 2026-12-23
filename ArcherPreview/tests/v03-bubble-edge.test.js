// U40 (2026-11-29): the driver's bubble, pinned to the left edge while he was off screen, was cut
// in half there and lay on the quest panel. Its size is read once per line; the whole bubble stays
// on screen and slides out from behind the HUD's measured boxes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {createPlayHud} from '../src/v03/play-hud.js';
import {balloonPaths,seedOf,toneOf} from '../src/v03/speech-balloon.js';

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
 const [x,y]=at();assert.equal(x,156,'half of 280 plus the room its drawing takes');assert.ok(y-9-60>=10,'its top is on screen');
 h.moveBubble(1400,200,800,400);assert.equal(at()[0],644);
});

test('a bubble whose body touches a HUD box slides toward the middle until no corner does',()=>{
 const {h,at}=hud(200,50);h.setBubble('살려 주세요!');
 // a quest panel: x -1..-0.55, y 0.2..0.7 in device coordinates
 const space={covers:(x,y)=>x>-1&&x<-.55&&y>.2&&y<.7};
 h.moveBubble(-400,120,800,400,space);
 const [x,y]=at(),left=(x-100)/800*2-1,top=1-(y-9-50)/400*2,bottom=1-(y-9)/400*2;
 assert.ok(left>=-.55||bottom>=.7||top<=.2,'clear of the panel: '+[x,y]);
 h.moveBubble(400,200,800,400,space);assert.equal(at()[0],400,'free: where the projection put it');
});

test('the tail points to the speaker when the balloon was moved in from the edge, and only a new line redraws it',()=>{
 const {document}=parseHTML('<html><body></body></html>');const h=createPlayHud({doc:document}),body=document.querySelector('.v03-bubble-body');
 Object.defineProperty(body,'offsetWidth',{get:()=>200});Object.defineProperty(body,'offsetHeight',{get:()=>50});
 const ink=document.querySelector('.v03-bubble-ink'),tipOf=()=>Number(ink.getAttribute('d').match(/Q[-\d.]+ [-\d.]+ ([-\d.]+) /)[1]);
 h.setBubble('이쪽이에요!',{who:'제프리'});h.moveBubble(400,200,800,400);assert.equal(tipOf(),100,'under the middle');
 assert.equal(document.querySelector('.v03-bubble-who').textContent,'제프리');assert.equal(body.textContent,'이쪽이에요!');
 const drawn=ink.getAttribute('d');h.moveBubble(410,220,800,400);assert.equal(ink.getAttribute('d'),drawn);
 h.moveBubble(20,200,800,400);assert.equal(tipOf(),16,'toward him on the left, still on the balloon');
 h.setBubble('z z Z',{float:true,who:'군타'});assert.equal(document.querySelector('.v03-bubble-who').hidden,true,'a floating word has no plate');
});

test('a cry or two marks is a shout; a line with one mark is said',()=>{
 for(const line of ['으아악! 누가 좀','종을 울려라!!','뭐?!','Aaah! Help!','うわっ！'])assert.equal(toneOf(line),'shout',line);
 for(const line of ['이쪽이에요!','…응?','This way!','Lối này ạ!',null])assert.equal(toneOf(line),'say',String(line));
 for(const tone of ['say','shout'])for(const [w,h] of [[74,49],[320,130]]){const p=balloonPaths(w,h,{tone,tip:30,seed:seedOf('가')});for(const d of Object.values(p))assert.doesNotMatch(d,/NaN|undefined|Infinity/);assert.deepEqual(p,balloonPaths(w,h,{tone,tip:30,seed:seedOf('가')}));}
});
