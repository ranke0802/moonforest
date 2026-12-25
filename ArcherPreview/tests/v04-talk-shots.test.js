// Chapter 1's talks told as chapter 2's scenes (user 2026-12-24): the camera on whoever speaks, a caption, no painting of the speaker.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {createTalkShots,crowd,singleEye,TALK,walls} from '../src/v03/talk-shots.js';
import {LENS,askew} from '../src/v03/party/stage-lens.js';
import {createDialogue} from '../src/v03/dialogue.js';
import {setTypewriterEnabled} from '../src/v03/typewriter.js';

const VIEW={radius:11.37,alpha:-1.234,beta:1.02,lowerRadiusLimit:4,upperRadiusLimit:22,upperBetaLimit:1.45,minZ:.2};
function place({wall=()=>false,others=[],from=2.4,reduced=false,riding=false,hero='나'}={}){
 const camera={...VIEW},player={position:{x:0,y:0,z:0},rotation:{y:0}},member={npc:{id:'chief',name:'촌장'},visual:{position:{x:0,y:0,z:from},height:1.7}};
 // wall(x,z): whether ground is built over; a way is clear when no step of it is.
 const segmentClear=(a,b)=>{for(let i=0;i<=20;i++){const k=i/20;if(wall(a.x+(b.x-a.x)*k,a.z+(b.z-a.z)*k))return false;}return true;};
 const api={world:{camera,riding:{active:riding},terrain:{heightAt:()=>0,place(){}},navigation:{segmentClear,free:p=>!wall(p.x,p.z)}},getPlayer:()=>player,forwardYaw:()=>0};
 const shots=createTalkShots({api,people:()=>others,heroName:()=>hero,reduced:()=>reduced}),eye=()=>{const f=shots.cameraFocus,o=camera.radius*Math.sin(camera.beta);return {x:f.x+Math.cos(camera.alpha)*o,y:f.y+camera.radius*Math.cos(camera.beta),z:f.z+Math.sin(camera.alpha)*o};};
 return {api,camera,player,member,shots,eye,same(){for(const key of Object.keys(VIEW))assert.equal(camera[key],VIEW[key],key);assert.equal(shots.cameraFocus,null);}};
}
const side=(p,g)=>Math.sign(p.x-(g.player.position.x)); // the line between them runs along z here

test('each speaker has their own shot, both from one side of the line, close enough for a face and never a tight one',()=>{
 const g=place();assert.equal(g.shots.begin(g.member),true);const d=Math.hypot(g.player.position.x-0,g.player.position.z-2.4);
 assert.ok(d>=TALK.gap[0]-1e-6&&d<=TALK.gap[1]+1e-6,'talking distance '+d);assert.ok(Math.abs(g.player.rotation.y)<1e-6,'she faces him');
 g.shots.line('촌장',0,3);const them=g.eye(),r1=g.camera.radius;assert.equal(g.shots.shot,'them');assert.ok(them.z<g.player.position.z+.3,'from behind her shoulder');assert.ok(r1>1.5&&r1<2.7,'medium: '+r1);assert.ok(g.shots.cameraFocus.y>1.05&&g.shots.cameraFocus.y<1.4);
 g.shots.line('나',1,3);const her=g.eye();assert.equal(g.shots.shot,'hero');assert.ok(her.z>g.player.position.z+1,'from his side');assert.equal(side(her,g),side(them,g),'180 degrees');
 g.shots.line('촌장',2,3);assert.equal(g.shots.shot,'them');g.shots.end();g.same();
});
// User, 2026-12-24: "클로즈업 45도 측면이 문제": near by a face is seen from before it (20 degrees at most) and about level with it.
test('a near face is seen from before it, not at a slant, nor from above',()=>{
 for(const from of [1.2,1.5,2.4])for(const others of [[],[{x:.62,z:.35}],[{x:.62,z:.35},{x:-.62,z:.35}]]){
  const g=place({from,others});if(!g.shots.begin(g.member))continue;
  for(const [who,at,to] of [['촌장',{x:0,z:from},g.player.position],['나',g.player.position,{x:0,z:from}]]){
   g.shots.line(who,1,3);if(g.shots.shot!==(who==='나'?'hero':'them'))continue;const e=g.eye(),a=Math.atan2(e.x-at.x,e.z-at.z)-Math.atan2(to.x-at.x,to.z-at.z),off=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))*180/Math.PI,far=Math.hypot(e.x-at.x,e.z-at.z);
   assert.ok(off<=LENS.front*180/Math.PI+.01,who+' from '+off.toFixed(0)+' degrees aside');assert.equal(askew({role:null,head:{x:at.x,y:1.58,z:at.z},face:Math.atan2(to.x-at.x,to.z-at.z)},e,.65),false,'the rule of chapter 2’s scenes');assert.ok(Math.atan2(e.y-1.58,far)*180/Math.PI<10,'level');
  }
 }
});
test('a cut where the speaker changes, a slow push inside a shot, and none with reduced motion',()=>{
 for(const reduced of [false,true]){
  const g=place({reduced});g.shots.begin(g.member);g.shots.line('촌장',0,3);const alpha=g.camera.alpha,r=g.camera.radius;for(let i=0;i<60;i++)g.shots.update(1/30);
  assert.equal(g.camera.alpha,alpha);if(reduced)assert.equal(g.camera.radius,r);else assert.ok(g.camera.radius<r&&g.camera.radius>r*.94);
  const now=g.camera.radius;g.shots.line('촌장',1,3);assert.equal(g.camera.radius,now,'the same speaker keeps the shot');g.shots.end();g.same();
 }
});
test('a longer talk begins with both; what the chapter calls the one who is played is her own shot',()=>{
 const g=place({hero:'엘레나'});g.shots.begin(g.member);g.shots.line('촌장',0,6);assert.equal(g.shots.shot,'two');assert.ok(Math.abs(g.eye().x)>1.8,'from beside');
 g.shots.line('엘레나',1,6);assert.equal(g.shots.shot,'hero');g.shots.line('제프리',2,6);assert.equal(g.shots.shot,'hero','a voice from beside: the picture stays');g.shots.line('촌장',3,6);assert.equal(g.shots.shot,'them');g.shots.end();g.same();
});
test('never through a wall or another person: the other side, or the play’s own view',()=>{
 for(const s of [1,-1]){
  const g=place({wall:(x,z)=>x*s>.3});assert.equal(g.shots.begin(g.member),true);g.shots.line('촌장',0,2);assert.ok(g.eye().x*s<0,'the open side');g.shots.end();g.same();
  const busy=place({others:[{x:.62*s,z:.35},{x:.5*s,z:.9}]});assert.equal(busy.shots.begin(busy.member),true);busy.shots.line('촌장',0,2);const e=busy.eye();assert.ok(Math.hypot(e.x-.62*s,e.z-.35)>=TALK.near-.06);busy.shots.end();
 }
 // A lane as wide as they are: nothing is moved, not even her.
 const shut=place({wall:x=>Math.abs(x)>.25});assert.equal(shut.shots.begin(shut.member),false);shut.shots.line('촌장',0,2);shut.shots.update(.1);assert.deepEqual(shut.player.position,{x:0,y:0,z:0});shut.same();
 const saddle=place({riding:true});assert.equal(saddle.shots.begin(saddle.member),false);saddle.same();
});
test('the camera comes back number for number however the talk ends, and never onto another map',()=>{
 const g=place();g.shots.begin(g.member);g.shots.line('나',0,1);g.shots.update(.5);g.shots.end();g.same();g.shots.end();g.same();
 // Again in the same visit (after a shop), then the map is gone under it.
 assert.equal(g.shots.begin(g.member),true);const other={...VIEW,radius:7,alpha:2};g.api.world={...g.api.world,camera:other};g.shots.update(.1);assert.equal(g.shots.active,false);g.shots.end();assert.equal(other.radius,7);assert.equal(other.alpha,2);
 const h=place();h.shots.begin(h.member);h.api.world={...h.api.world,camera:other};h.shots.end();assert.equal(other.radius,7);
});
test('no painting of a speaker beside the words or the choices; a painting of the story stays, the buttons stay',async t=>{
 setTypewriterEnabled(false);t.after(()=>setTypewriterEnabled(true));const {document,window}=parseHTML('<html><body></body></html>'),told=[],dialogue=createDialogue({doc:document,portraitFor:()=>'face.webp',faceFor:()=>'saint.webp',faces:false,onLine:(index,line,total)=>told.push([line.who,index,total]),later:fn=>{fn();return ()=>{};}});t.after(()=>dialogue.dispose());
 const art=document.querySelector('.v03-dialogue-portrait'),click=selector=>document.querySelector(selector).dispatchEvent(new window.Event('click',{bubbles:true}));
 const run=dialogue.play([{who:'촌장',text:'하나'},{who:'나',text:'둘',illustration:'page.webp'},{who:'나',text:'셋',face:'saint'}]);assert.equal(art.hidden,true);click('.v03-dialogue-next');assert.equal(art.hidden,false);assert.match(art.getAttribute('src'),/page/);click('.v03-dialogue-next');assert.equal(art.hidden,true);click('.v03-dialogue-next');await run;
 assert.deepEqual(told,[['촌장',0,3],['나',1,3],['나',2,3]]);
 const pick=dialogue.choose([{id:'a',label:'대화하기'},{id:'leave',label:'그만두기'}],{who:'촌장',line:'왔나.'});assert.equal(art.hidden,true);assert.equal(document.querySelectorAll('.v03-dialogue-choice').length,2);dialogue.cancel();assert.equal(await pick,null);
});
test('one look for every talk: the caption’s rules are shared, not copied',()=>{
 const stage=readFileSync(new URL('../src/v03/party/stage-director.js',import.meta.url),'utf8'),css=readFileSync(new URL('../src/v03/v03.css',import.meta.url),'utf8');
 for(const part of ['.v03-dialogue-portrait:not(.is-journal){display:none','.v03-dialogue-box{min-height:0','.v03-dialogue-text{min-height:0'])assert.equal(stage.split(part).length,2,part);
 assert.match(stage,/html:is\(\[data-v04-stage\],\[data-v03-talk\]\) \.v03-dialogue-box\{/);assert.match(css,/html:is\(\[data-v04-stage\],\[data-v03-talk\]\) \.v03-dialogue,/);
});
test('somebody who sits is talked to from where his face is',()=>{
 const g=place();g.member.visual.seated=true;g.member.npc.yaw=Math.PI/2;assert.equal(g.shots.begin(g.member),true);
 const p=g.player.position,off=Math.atan2(p.x,p.z-2.4)-Math.PI/2;assert.ok(Math.abs(Math.atan2(Math.sin(off),Math.cos(off)))<=TALK.turn+1e-6);g.shots.end();g.same();
});
// 2026-12-24, E25: "말이 한 필 있습니다… 둘이 타도 됩니다" was said over the innkeeper's face.
test('who is with her and has words of his own is put beside her and seen from the front, and is free again after the talk',()=>{
 const camera={...VIEW},player={position:{x:0,y:0,z:0},rotation:{y:0}},member={npc:{id:'chief',name:'촌장'},visual:{position:{x:0,y:0,z:1.6},height:1.7}},put=[];
 const api={world:{camera,riding:{active:false},terrain:{heightAt:()=>0,place(){}},navigation:{segmentClear:()=>true,free:()=>true}},getPlayer:()=>player,forwardYaw:()=>0};
 const he={id:'joachim',x:-.5,z:-.8},make=()=>createTalkShots({api,people:()=>[he],heroName:()=>'엘레나',third:()=>({id:'joachim',name:'요아힘',height:1.8}),stand:spot=>{put.push(spot);return true;},reduced:()=>true});
 let shots=make();shots.begin(member,['촌장','엘레나','촌장']);// 2026-12-25: silent, he stood right behind the one who spoke. Now at her other shoulder, out of that picture, until the talk is over.
 assert.equal(put.length,1);{const q=put[0],f=shots.cameraFocus,r=camera.radius*Math.sin(camera.beta),e={x:f.x+Math.cos(camera.alpha)*r,z:f.z+Math.sin(camera.alpha)*r};assert.equal(shots.shot,'them');assert.ok(q.z<player.position.z+.05&&Math.hypot(q.x-player.position.x,q.z-player.position.z)>.7);assert.equal(crowd(e,member.visual.position,[q]),0,'not in the picture');assert.equal(crowd(e,member.visual.position,[{x:.05,z:2.6}]),1,'as he had been');}
 shots.line('요아힘',1,3);assert.notEqual(shots.shot,'guest');shots.end();assert.equal(put.at(-1),null);put.length=0;
 shots=make();assert.ok(shots.begin(member,['촌장','요아힘','엘레나']));const spot=put[0];assert.ok(spot);
 for(const one of [player.position,member.visual.position])assert.ok(Math.hypot(one.x-spot.x,one.z-spot.z)>.7);
 shots.line('요아힘',1,3);assert.equal(shots.shot,'guest');const f=shots.cameraFocus,r=camera.radius*Math.sin(camera.beta),e={x:f.x+Math.cos(camera.alpha)*r,z:f.z+Math.sin(camera.alpha)*r};
 const off=Math.atan2(e.x-spot.x,e.z-spot.z)-spot.yaw;assert.ok(Math.abs(Math.atan2(Math.sin(off),Math.cos(off)))<=LENS.front+.01,'from the front');
 for(const one of [player.position,member.visual.position])assert.ok(Math.hypot(one.x-e.x,one.z-e.z)>=TALK.near-1e-6,'nobody in the lens');
 shots.line('엘레나',2,3);assert.equal(shots.shot,'hero');shots.line('요아힘',1,3);shots.line('촌장',2,3);assert.equal(shots.shot,'them');
 shots.end();assert.equal(put.at(-1),null);for(const key of Object.keys(VIEW))assert.equal(camera[key],VIEW[key],key);
});
test('of two sides the one with fewer people behind the speaker is taken',()=>{
 const camera={...VIEW},player={position:{x:0,y:0,z:0},rotation:{y:0}},member={npc:{id:'youth',name:'제프리'},visual:{position:{x:0,y:0,z:1.6},height:1.7}};
 const api={world:{camera,riding:{active:false},terrain:{heightAt:()=>0,place(){}},navigation:{segmentClear:()=>true,free:()=>true}},getPlayer:()=>player,forwardYaw:()=>0};
 const eye=people=>{const shots=createTalkShots({api,people:()=>people,reduced:()=>true});shots.begin(member);const f=shots.cameraFocus,r=camera.radius*Math.sin(camera.beta),e={x:f.x+Math.cos(camera.alpha)*r,z:f.z+Math.sin(camera.alpha)*r};shots.end();return e;};
 const empty=eye([]),behind={x:member.visual.position.x+(member.visual.position.x-empty.x)*1.3,z:member.visual.position.z+(member.visual.position.z-empty.z)*1.3};assert.equal(crowd(empty,member.visual.position,[behind]),1);
 const other=eye([behind]);assert.equal(crowd(other,member.visual.position,[behind]),0,'the other side');assert.ok(Math.sign(other.x)!==Math.sign(empty.x));
});

// 2026-12-25, seen on a picture of the game: at the village gate a pillar right before the lens lay over half of Rika's picture.
test('the lens keeps away from a post beside the view: another place of the same shot, or the other side of the line',()=>{
 const hers={x:0,z:0},his={x:0,z:1.6},open=singleEye(his,hers,{x:1,z:0},{clear:()=>true}),clearOf=post=>(a,b)=>{for(let i=0;i<=40;i++){const k=i/40;if(Math.hypot(a.x+(b.x-a.x)*k-post.x,a.z+(b.z-a.z)*k-post.z)<post.r)return false;}return true;};
 assert.equal(walls(open,his,()=>true),0);
 // A post half a metre in front of the first place, off the line to his face.
 const yaw=Math.atan2(his.x-open.x,his.z-open.z)+.45,post={x:open.x+Math.sin(yaw)*.7,z:open.z+Math.cos(yaw)*.7,r:.16},clear=clearOf(post);
 assert.ok(walls(open,his,clear)>0);const eye=singleEye(his,hers,{x:1,z:0},{clear});assert.ok(eye&&walls(eye,his,clear)<walls(open,his,clear),'fewer walls beside the view');
 // Everything built over beside the view: still a picture, from the first place.
 const alley=(a,b)=>Math.abs(b.x-a.x)<1.2&&Math.abs(b.z-a.z)>1.3;assert.ok(singleEye(his,hers,{x:1,z:0},{clear:alley})!==undefined);
});
