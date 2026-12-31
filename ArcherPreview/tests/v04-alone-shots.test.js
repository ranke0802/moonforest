// What she says to herself has two shots (user 2026-12-25: chapter 1 told as chapter 2 is): over her shoulder at what she sees, and her own face.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createTalkShots,TALK} from '../src/v03/talk-shots.js';
import {LENS,askew} from '../src/v03/party/stage-lens.js';
import {parseHTML} from 'linkedom';
import {createDialogue} from '../src/v03/dialogue.js';
import {setTypewriterEnabled} from '../src/v03/typewriter.js';
import * as one from '../src/v03/data/chapter1.js';

const VIEW={radius:11.37,alpha:-1.234,beta:1.02,lowerRadiusLimit:4,upperRadiusLimit:22,upperBetaLimit:1.45,minZ:.2};
function place({wall=()=>false,people=[],height=()=>0,reduced=true,riding=false}={}){
 const camera={...VIEW},player={position:{x:0,y:0,z:0},rotation:{y:0}};
 const segmentClear=(a,b)=>{for(let i=0;i<=20;i++){const k=i/20;if(wall(a.x+(b.x-a.x)*k,a.z+(b.z-a.z)*k))return false;}return true;};
 const api={world:{camera,riding:{active:riding},terrain:{heightAt:height},navigation:{segmentClear,free:()=>true}},getPlayer:()=>player,forwardYaw:()=>0};
 const shots=createTalkShots({api,people:()=>people,reduced:()=>reduced}),eye=()=>{const f=shots.cameraFocus,o=camera.radius*Math.sin(camera.beta);return {x:f.x+Math.cos(camera.alpha)*o,y:f.y+camera.radius*Math.cos(camera.beta),z:f.z+Math.sin(camera.alpha)*o};};
 return {api,camera,player,shots,eye,same(){for(const key of Object.keys(VIEW))assert.equal(camera[key],VIEW[key],key);assert.equal(shots.cameraFocus,null);}};
}
const LINES=[{who:'나',text:'a',shot:'over'},{who:'나',text:'b',shot:'hero'}];

test('over her shoulder she and what she sees are both in the picture; then her face, from the front and level',()=>{
 for(const at of [{x:0,z:12},{x:9,z:-4},{x:-3,z:1.5}]){
  const g=place();assert.equal(g.shots.alone(at,LINES),true);assert.equal(g.shots.shot,'over');
  const d=Math.hypot(at.x,at.z),ux=at.x/d,uz=at.z/d,e=g.eye(),f=g.shots.cameraFocus;
  assert.ok(Math.abs(Math.sin(g.player.rotation.y)-ux)<1e-6&&Math.abs(Math.cos(g.player.rotation.y)-uz)<1e-6,'she looks at it');
  assert.ok(e.x*ux+e.z*uz<-.9,'behind her');assert.ok(e.y>1.45&&e.y<1.7,'level with her head');
  const l=Math.hypot(f.x-e.x,f.z-e.z),vx=(f.x-e.x)/l,vz=(f.z-e.z)/l,off=Math.acos(Math.min(1,((at.x-e.x)*vx+(at.z-e.z)*vz)/Math.hypot(at.x-e.x,at.z-e.z)));assert.ok(off<.02,'what she sees is in the middle');
  const hers=Math.acos(((-e.x)*vx+(-e.z)*vz)/Math.hypot(e.x,e.z));assert.ok(hers>.12&&hers<.62,'she is beside the middle, inside the edge: '+hers.toFixed(2));
  g.shots.line('나',1,2,'hero');assert.equal(g.shots.shot,'hero');const h=g.eye(),face=Math.atan2(ux,uz),turn=Math.atan2(Math.sin(Math.atan2(h.x,h.z)-face),Math.cos(Math.atan2(h.x,h.z)-face));
  assert.ok(Math.abs(turn)<=LENS.front);assert.equal(askew({role:null,head:{x:0,y:1.58,z:0},face},h,TALK.fov),false);assert.ok(Math.hypot(h.x,h.z)>=1.35,'to the shoulders, no nearer');
  g.shots.end();g.same();
 }
});
// 2026-12-28: her face is reckoned lower than her head's top is (story.js RIKA_FACE); what is seen over her shoulder still goes over the hair.
test('where her face is and where her head ends are two heights: over the shoulder by the one, her own shot by the other',()=>{
 const eyeOf=options=>{const camera={...VIEW},player={position:{x:0,y:0,z:0},rotation:{y:0}},shots=createTalkShots({api:{world:{camera,riding:{active:false},terrain:{heightAt:()=>0},navigation:{segmentClear:()=>true,free:()=>true}},getPlayer:()=>player,forwardYaw:()=>0},reduced:()=>true,...options}),y=()=>shots.cameraFocus.y+camera.radius*Math.cos(camera.beta);
  assert.equal(shots.alone({x:0,z:12},LINES),true);const over=y();shots.line('나',1,2,'hero');assert.equal(shots.shot,'hero');const hero=y(),mark=shots.cameraFocus.y;shots.end();return {over,hero,mark};};
 const both=eyeOf({heroHeight:()=>1.7}),two=eyeOf({heroHeight:()=>1.5,heroTop:()=>1.7}),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' '+b);
 near(two.over,both.over);near(both.hero-two.hero,.2);near(both.mark-two.mark,.2);
 // Whoever is played in chapter 2 has one height for both.
 const elena=eyeOf({heroHeight:()=>1.6});near(both.over-elena.over,.1);near(both.hero-elena.hero,.1);
});
test('what she sees may walk: the picture goes with it, nothing is held after the talk',()=>{
 const g=place(),bear={x:0,z:10};g.shots.alone(bear,LINES);const alpha=g.camera.alpha,e=g.eye();bear.x=4;for(let i=0;i<120;i++)g.shots.update(1/30);
 assert.ok(Math.abs(g.camera.alpha-alpha)>.2);const f=g.shots.cameraFocus,now=g.eye();assert.ok(Math.hypot(now.x-e.x,now.z-e.z)<.01,'the eye stands');
 assert.ok(Math.abs(Math.atan2(f.x-now.x,f.z-now.z)-Math.atan2(bear.x-now.x,bear.z-now.z))<.02);g.shots.end();g.same();assert.equal(g.shots.inspect(),null);
});
test('no clean place, in the saddle, or no shot asked for: the play’s own view, and she is not turned',()=>{
 const shut=place({wall:(x,z)=>Math.hypot(x,z)>.5}),saddle=place({riding:true}),plain=place();
 assert.equal(shut.shots.alone({x:5,z:5},LINES),false);assert.equal(saddle.shots.alone({x:5,z:5},LINES),false);assert.equal(plain.shots.alone({x:5,z:5},[{who:'나',text:'a'}]),false);
 for(const g of [shut,saddle,plain]){g.shots.line('나',0,1,'over');g.shots.update(.1);assert.equal(g.player.rotation.y,0);g.same();}
 // Open on one side only; somebody in the way; a hill before the lens.
 for(const s of [1,-1]){const g=place({wall:x=>x*s>.3});assert.equal(g.shots.alone({x:0,z:9},LINES),true);assert.ok(g.eye().x*s<.31);g.shots.end();}
 const foe=place();assert.equal(foe.shots.alone({x:0,z:9},LINES,[{x:.5,z:-1.3},{x:-.5,z:-1.3}]),foe.shots.active);if(foe.shots.active){const e=foe.eye();for(const x of [.5,-.5])assert.ok(Math.hypot(e.x-x,e.z+1.3)>.5);}
 // A foe she speaks of is not said to be there behind a rock; a place far off may have one before it.
 const rock=(x,z)=>Math.hypot(x,z-6)<1.4,bear={x:0,z:12};assert.equal(place({wall:rock}).shots.alone(bear,LINES,[bear]),false);assert.equal(place({wall:rock}).shots.alone(bear,LINES),true);assert.equal(place().shots.alone(bear,LINES,[bear]),true);
 assert.equal(place({height:(x,z)=>z>3&&z<6?4:0}).shots.alone({x:0,z:9},LINES),false,'the ground hides it');
});
test('a narrow place for one of the two shots does not cost the other',()=>{
 // Trees behind her a metre and a half apart: her face has all the room, the way over her shoulder little.
 const g=place({wall:(x,z)=>z<.4&&Math.abs(x)>1.25});assert.equal(g.shots.alone({x:0,z:9},[{who:'나',text:'a',shot:'hero'},{who:'나',text:'b',shot:'over'}]),true);g.shots.line('나',1,2,'over');assert.equal(g.shots.shot,'over');g.shots.end();g.same();
});
test('chapter 1: every thought asks for its shots, and the closing letter uses the live 3D five-shot stage with no 2D painting',()=>{
 for(const id of ['village-return','forest-home','cave-wait','forest-camp','bear-start','hobgoblin-start','clue-poison','clue-sword','clue-armor','clue-cave'])for(const line of one.DIALOGUES[id])assert.match(line.shot,/^(over|hero)$/,id);
 const letter=one.DIALOGUES['home-letter'];assert.equal(letter.length,5);assert.equal(letter[0].cue?.set,'letter');
 assert.equal(letter.every(line=>!line.illustration),true,'no 2D painting in home-letter');
 assert.equal(new Set(letter.map(line=>line.cue?.cam)).size,5,'five distinct 3D shots');
});
test('a crop may ask for the foot of the painting (what lies on the table); the next picture has the usual part again',t=>{
 setTypewriterEnabled(false);t.after(()=>setTypewriterEnabled(true));const {document,window}=parseHTML('<html><body></body></html>'),dialogue=createDialogue({doc:document,portraitFor:()=>null,faces:false,later:fn=>{fn();return ()=>{};}});t.after(()=>dialogue.dispose());
 const art=document.querySelector('.v03-dialogue-portrait'),next=()=>document.querySelector('.v03-dialogue-next').dispatchEvent(new window.Event('click',{bubbles:true}));
 void dialogue.play([{who:'',text:'a',illustration:'p.webp',crop:[40,86,2.2,100]},{who:'',text:'b',illustration:'p.webp',crop:[51,38,2]},{who:'',text:'c',illustration:'p.webp',crop:[80,91,2.9,100]},{who:'',text:'d',illustration:'p.webp'}]);
 const seen=[];for(let i=0;i<4;i++){seen.push(art.style.objectPosition??'');next();}assert.deepEqual(seen,['50% 100%','','50% 100%','']);
});
