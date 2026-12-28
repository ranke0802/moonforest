// The band round the attack button (user 2026-12-28: "UXUI상 너무 퀄리티가 낮아보임", "ui는 a안으로 가자"): it lies over no
// other button, follows the button, and is written only when something about it changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {BANDS,BAND_GUARDS,BAND_HOLD,bandHead,layBand,roomAlong} from '../src/v03/blade-band.js';
import {createV03LongswordRuntime} from '../src/v03/v03-longsword-runtime.js';
import {HUD_GROUPS,parseHudLayout,defaultHudLayout} from '../src/hud-layout.js';

// Where the game's own style sheets and layouts put the discs (measured in Chromium, css px: middle and radius).
// touch: [attack, guard, dodge, jump, potion]; the last S23 row is where its owner has put them.
const TOUCH={
 'S23, 780x360':[[595.7,201.8,39],[501.3,178.1,34.2],[508.8,264.6,23.6],[570.8,289.9,23.8],[688.9,184.9,22.2]],
 'S23 beside the camera hole':[[570.6,202.9,37.3],[479.6,178.1,34.2],[483.1,268.5,23.6],[546.3,283.6,23.8],[660.6,186.6,22.2]],
 'S23, its owner’s':[[570.3,203,37.3],[473.5,185,28],[483.3,268.7,23.3],[547.2,283.7,21.7],[660.7,186.5,22.3]],
 '640x360':[[488,202.8,36.1],[410.4,178.1,34.2],[414.2,268.7,23.6],[459.1,280.9,23.8],[566.3,186.6,22.2]],
 'upright 360x780':[[321.4,617.1,17.2],[284.9,498.3,22],[277.3,667,17.2],[244.6,680,19.4],[325.7,457.3,17.2]],
};
const near=(a,b)=>Math.abs(a-b)<.02;
const corners=d=>[...d.matchAll(/(-?[\d.]+) (-?[\d.]+)(?= [ALZ]| ?$|$)/g)].map(m=>[m[1]-100,m[2]-100]);
// Points along a piece: both arcs, in radii of the disc.
function reachOf(d,unit){return Math.max(...corners(d).map(p=>Math.hypot(...p)))/unit;}
function clear(kind,discs,round,{shield=false,boxes=[],edge=null}={}){
 const own=discs[round],things=[...discs.filter((_,i)=>i!==round).map(([x,y,r])=>({x:x-own[0],y:y-own[1],r})),...boxes],g=BANDS[kind],line=g.line/2*own[2]/g.unit,band=layBand(kind,own[2],things,3,shield);let gap=Infinity;
 const sweep=(from,to,reach)=>{for(let a=from;a<=to;a+=1)for(const q of things){const x=Math.sin(a*Math.PI/180)*reach*own[2],y=-Math.cos(a*Math.PI/180)*reach*own[2];
  gap=Math.min(gap,(q.r?Math.hypot(x-q.x,y-q.y)-q.r:Math.hypot(Math.max(q.l-x,0,x-q.rt),Math.max(q.t-y,0,y-q.b)))-line);}};
 const half=shield?45:22.5;for(const id in band.pieces){const a=BAND_GUARDS[id],p=band.pieces[id];for(const d of [p.held,p.take,p.beside])sweep(a-half,a+half,reachOf(d,g.unit));}
 sweep(0,360,band.hub);sweep(0,360,band.tip);return {gap,band};
}

test('on every phone the band keeps clear of the guard, the dodge, the jump and the potion, round either button',()=>{
 for(const [name,discs] of Object.entries(TOUCH))for(const round of [0,1])for(const shield of round?[false]:[false,true]){
  const {gap,band}=clear('touch',discs,round,{shield});assert.ok(gap>1.5,`${name}, round ${round?'the guard':'the sword'}: ${gap.toFixed(1)} px`);
  for(const id in band.pieces)assert.ok(band.pieces[id].reach>=BANDS.touch.t1+.05,`${name}: ${id} can still be seen`);
 }
});
test('where there is room the red piece reaches as far out as was agreed: 176 px on a screen of 2340',()=>{
 const {band}=clear('touch',TOUCH['S23, its owner’s'],0);assert.ok(near(band.pieces.ochs_right.reach,1.571));assert.ok(Math.abs(1.571*37.33*3-176)<1);
 for(const id of ['ochs_left','ochs_right','pflug_left','pflug_right'])assert.ok(band.pieces[id].reach>1.5,id);
});
test('with the mouse it keeps clear of the key letter, the W A S D guide, the guard and the edge of the window',()=>{
 // Middle of the sword's disc 57 px over the edge at 1920x1080; the letter begins 45 px to its right, the guide ends 57 px to its left.
 for(const [name,r,wall,key,guide,guard] of [['1920x1080',23.52,57,[45,72],[-180,-57],[117,30]],['1000x600',17.25,38,[33,54],[-118,-36],[85.8,22]],['1280x720',15.68,38,[30,48],[-120,-38],[78,20]]]){
  const boxes=[{l:key[0],rt:key[1],t:-13,b:13},{l:guide[0],rt:guide[1],t:-45,b:27},{l:-9e3,rt:9e3,t:wall,b:9e3}],{gap,band}=clear('pc',[[0,0,r],[guard[0],0,guard[1]]],0,{boxes});
  assert.ok(gap>1.5,`${name}: ${gap.toFixed(1)}`);assert.ok(band.pieces.ochs_left.reach>1.9&&band.pieces.ochs_right.reach>1.6,name);
 }
});
test('a button laid on top of the sword leaves the quiet band; a ray meets a round button and a box where they are',()=>{
 const band=layBand('touch',40,[{x:30,y:0,r:30}]);assert.ok(near(band.pieces.zwerch_right.reach,BANDS.touch.t1));assert.ok(near(band.pieces.zwerch_left.reach,1.571));
 assert.ok(near(roomAlong(90,[{x:100,y:0,r:30}]),70));assert.equal(roomAlong(270,[{x:100,y:0,r:30}]),Infinity);assert.ok(near(roomAlong(180,[{l:-5,rt:5,t:40,b:60}],3),37));assert.equal(roomAlong(0,[{l:-5,rt:5,t:40,b:60}]),Infinity);
 assert.equal(bandHead(null,{x:1,y:0}),'');assert.match(BAND_HOLD,/^M /);
});

function stand(input){
 const {document}=parseHTML(`<html><head></head><body><div id="app" data-hud-input="${input}"><div class="action-controls"><button id="attack-button" type="button"></button><button id="jump-button" type="button"></button></div></div></body></html>`),win=document.defaultView;
 let place=[742,302,84],reads=0;const attack=document.getElementById('attack-button');attack.getBoundingClientRect=()=>{reads++;const [x,y,d]=place;return {left:x-d/2,top:y-d/2,right:x+d/2,bottom:y+d/2,width:d,height:d};};
 document.getElementById('jump-button').getBoundingClientRect=()=>({left:0,top:0,right:0,bottom:0,width:0,height:0});
 const threat={foe:null,line:null,remaining:-1,serial:0},look={style:'longsword'},rt=createV03LongswordRuntime({doc:document,root:document.getElementById('app'),canvas:null,getWorld:()=>null,getPlayer:()=>null,getAnimator:()=>null,getController:()=>null,getCamera:()=>null,getBattle:()=>({combatCount:0}),getScabbard:()=>null,getMoveInput:()=>({x:0,y:0}),isEligible:()=>true,getDoppelganger:()=>null,getThreat:()=>threat,getStyle:()=>look.style});
 const pad=document.getElementById('v03-ls-pad'),run=n=>{for(let i=0;i<n;i++)rt.stepBeforeAnim(1/60,{x:0,y:0});};run(2);
 return {document,win,pad,rt,threat,look,run,attack,css:document.getElementById('v03-longsword-style').textContent,move(...to){place=to;},get reads(){return reads;}};
}
test('with nothing going on the page is neither read nor written',()=>{
 for(const input of ['touch','pc']){const r=stand(input);Object.assign(r.threat,{line:'high_left',remaining:9,serial:1});r.run(3);const before=r.reads;let writes=0;
  for(const node of [r.pad,...r.pad.querySelectorAll('*')]){const own=node.setAttribute.bind(node);node.setAttribute=(...args)=>{writes++;own(...args);};}
  r.run(60);assert.equal(r.reads,before,input+' reads');assert.equal(writes,0,input+' writes');r.rt.dispose();}
});
test('a new window and a moved or enlarged button take the band along, with the mouse and on touch',()=>{
 for(const input of ['touch','pc']){const r=stand(input);Object.assign(r.threat,{line:'high_left',remaining:9,serial:1});r.run(2);const wide=parseFloat(r.pad.style.width);assert.equal(r.pad.style.left,'742.0px');
  r.move(300,200,168);r.win.dispatchEvent(new r.win.Event('resize'));r.run(2);assert.equal(r.pad.style.left,'300.0px');assert.equal(r.pad.style.top,'200.0px');assert.ok(Math.abs(parseFloat(r.pad.style.width)/wide-2)<.01,'as large as its button');r.rt.dispose();}
});
test('a blow makes it brighter, never larger; no more nodes than the ring had',()=>{
 const r=stand('pc');assert.doesNotMatch(r.css,/\.v03-ls-pad[^{}]*(?:has-threat|is-threat|is-lever-open)[^{}]*\{[^}]*(?:scale|width:\d|height:\d)/);assert.match(r.css,/\.v03-ls-pad\.has-threat\{opacity:1\}/);
 assert.ok(r.pad.querySelectorAll('svg *').length<=15);
 assert.match(r.css,/\.v03-ls-pad\{[^}]*pointer-events:none/);assert.match(r.css,/not\(\.is-touch-ring\) \.ls-lever-svg>\.ls-hub-center-guide\{pointer-events:all\}/,'the mouse still takes hold of it');
 r.rt.dispose();
});
test('the thumb is judged by its way from the middle of the button, whatever the band looks like: 33 px, as with the ring',()=>{
 for(const size of [84,168]){const r=stand('touch');r.move(742,302,size);r.run(2);r.attack.setPointerCapture=()=>{};
  const fire=(type,dx,dy)=>{const e=new r.win.Event(type,{bubbles:true,cancelable:true});Object.assign(e,{pointerType:'touch',pointerId:4,button:0,clientX:742+dx,clientY:302+dy});r.attack.dispatchEvent(e);};
  fire('pointerdown',0,0);r.run(2);fire('pointermove',-32,0);r.run(12);assert.equal(r.rt.state.currentGuard,'zwerch_hub');fire('pointermove',-34,0);r.run(12);assert.equal(r.rt.state.currentGuard,'zwerch_left');
  fire('pointermove',-27,0);r.run(30);assert.equal(r.rt.state.currentGuard,'zwerch_left');r.rt.dispose();}
});
test('sword and shield: four wide pieces; taking the shield off brings the eight back',()=>{
 const r=stand('touch'),wide=()=>r.pad.querySelector('.ls-wedge:not(.is-guard)').getAttribute('d');Object.assign(r.threat,{line:'high_left',remaining:9,serial:1});r.run(2);const eight=wide();
 r.look.style='shield';r.rt.lever.triggerGuard('vom_tag',{keepHolding:true});r.run(2);r.win.dispatchEvent(new r.win.Event('resize'));r.rt.invalidateAnchor();assert.ok(r.pad.classList.contains('is-heavy-set'));r.rt.dispose();assert.ok(eight.startsWith('M '));
 const span=d=>{const [a,b]=corners(d);return Math.abs(Math.atan2(a[0],-a[1])-Math.atan2(b[0],-b[1]))*180/Math.PI;};
 assert.ok(span(layBand('touch',40,[],3,true).pieces.vom_tag.quiet)>80);assert.ok(span(layBand('touch',40,[],3).pieces.vom_tag.quiet)<45);
});
test('a HUD layout saved while the ring had a place of its own is still read, and the entry is dropped',()=>{
 const items={...defaultHudLayout(),ring:{x:-.3,y:-.2,scale:2.2},'component:ring:default:0.3:path:::':{x:.1,y:0,scale:1}},read=parseHudLayout({version:1,items});
 assert.equal(read.ring,undefined);assert.equal(Object.keys(read).some(id=>id.includes('ring:')),false);assert.deepEqual(read.attack,defaultHudLayout().attack);assert.equal(HUD_GROUPS.some(group=>group.id==='ring'),false);
 assert.throws(()=>parseHudLayout({version:1,items:{...defaultHudLayout(),nothing:{x:0,y:0,scale:1}}}));
});
