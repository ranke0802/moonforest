// Baltan's two pupils (0.4, user 2026-12-24): data/trainees.js, village-trainees.js, story.js near.
import test from 'node:test';import assert from 'node:assert/strict';import {existsSync,readFileSync,statSync} from 'node:fs';
import {DRILL,SHELTER_DOOR,TRAINEES_1,WASTER} from '../src/v03/data/trainees.js';import {createTrainees} from '../src/v03/village-trainees.js';
import {DIRECT_CAST} from '../src/v03/cast-direct.js';import {NPCS} from '../src/v03/data/chapter1.js';import {elenaJournal} from '../src/v03/data/chapter2.js';
import {mapNavigation} from '../src/world.js';import {villagePlacements} from '../src/fixed-layouts.js';import {setWorldCharacter} from '../src/world-limits.js';import {settlementPlacements} from '../src/v03/settlement-scenery.js';import {VILLAGE_WORKS} from '../src/v03/village-works.js';
const strokes=JSON.parse(readFileSync(new URL('../src/v03/data/party-strokes.json',import.meta.url),'utf8')),flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('two children before two posts, each with a model, words in five languages and cuts that were recorded; they come only when he is near',()=>{
 setWorldCharacter('warrior-v3');const nav=mapNavigation({village:true,gameplayV03:true,placements:settlementPlacements('village',villagePlacements())}),posts=VILLAGE_WORKS.filter(p=>p.asset==='training-dummy');
 for(const npc of TRAINEES_1){
  assert.ok(NPCS.includes(npc));assert.equal(npc.near,34);assert.ok(DIRECT_CAST[npc.visual]);const file=new URL('../src/v03/models/village-'+npc.visual+'.glb',import.meta.url);assert.ok(existsSync(file)&&statSync(file).size<4e6);
  assert.ok(nav.free(npc,.35,60));const post=posts.reduce((a,b)=>flat(a,npc)<flat(b,npc)?a:b),d=flat(post,npc);assert.ok(d>1&&d<1.5,'an arm and a sword from the post');
  assert.ok((Math.sin(npc.yaw)*(post.x-npc.x)+Math.cos(npc.yaw)*(post.z-npc.z))/d>.95,'faces it');assert.ok(DRILL[npc.id].cuts.every(id=>strokes.clips[id]));
  const way=nav.path(npc,SHELTER_DOOR,.34);assert.ok(way.length,'to the door');
  for(const lang of ['ko','en','ja','zh','vi']){const J=elenaJournal(lang),row=J.NPCS.find(n=>n.id===npc.id);assert.ok(J.DIALOGUES[row.idle][0].text.length>5);assert.ok(row.absent.includes('E30/stand')&&row.absent.includes('E24/night'));}
 }
 assert.ok(WASTER.reach<1);
});

function stage(){
 const calls=[],made=[],cast=TRAINEES_1.map(npc=>({npc,x:npc.x,z:npc.z,visual:{yaw:npc.yaw,height:1.3,walking:false,walkTo(x,z){calls.push(['walk',npc.id,x,z]);},layer(fn){this.fn=fn;}}}));let raid=false;
 const api={world:{mapId:'village',scene:{},chapterResidents:{get gate(){return {raid};}},camera:{position:{x:0,y:3,z:0},target:{x:0,y:1,z:9}},terrain:{heightAt:()=>0}}},story={people:cast,dialogueOpen:false};
 const node={parent:null,position:{copyFrom(){}},rotationQuaternion:null,scaling:{setAll(){}},setEnabled(on){this.on=on;}};
 const drill={strokes:{clips:Object.fromEntries(Object.entries(strokes.clips).map(([id,row])=>[id,{id,seconds:(row.frames-1)/strokes.fps}]))}};const seen=new Set();
 const t=createTrainees({api,story,drill:()=>Promise.resolve(drill),dress:async()=>{},shape:()=>{const one={mesh:{...node},gone:false,dispose(){this.gone=true;}};made.push(one);return one;},random:()=>.5,
  makeBody:({root})=>({root,seats:{hand:()=>({node:root,turn:{},place:{},size:1})},draw(what){if(what.stroke)seen.add(what.stroke.id);return what.arms||!!what.stroke;},forget(){}})});
 return {t,cast,calls,made,seen,story,set raid(v){raid=v;},run(s){for(let i=0;i<s*20;i++){t.update(.05,{ready:true,mapId:api.world.mapId});for(const m of cast)m.visual.fn?.(m.visual,{},.05);}},api};
}
test('they practise, rest, and go on while others talk; who is spoken to himself lets his sword sink',async()=>{
 const s=stage();s.run(.1);await Promise.resolve();await Promise.resolve();s.run(30);assert.deepEqual([...s.seen].sort(),['oberhau-left','oberhau-right','scheitelhau']);assert.equal(s.made.length,2);
 // User 2026-12-28: "뒤에 있는 꼬마가 검술 수련 하다 말고 멈춤 … 그냥 자연스럽게 하던 행동 하게 해줘." (Rika spoke with Valtan.)
 s.story.dialogueOpen=s.story.cutActive=true;s.story.talksWith=()=>false;s.seen.clear();s.run(30);assert.deepEqual([...s.seen].sort(),['oberhau-left','oberhau-right','scheitelhau']);
 s.story.talksWith=member=>member.npc.id==='trainee-boy';s.run(.2);const [boy,girl]=[...s.t.rows.values()];assert.ok(!boy.what.arms&&!boy.what.stroke);let cuts=0;for(let i=0;i<20;i++){s.run(1);assert.ok(!boy.what.stroke);if(girl.what.stroke)cuts++;}assert.ok(cuts>3);
 s.story.talksWith=()=>false;s.story.dialogueOpen=s.story.cutActive=false;s.seen.clear();s.run(20);assert.ok(s.seen.size>1);
 // She stands where the wooden sword would go: he waits in his guard. Behind him she is in nobody's way.
 const npc=boy.member.npc,ahead={x:npc.x+Math.sin(npc.yaw)*1,z:npc.z+Math.cos(npc.yaw)*1},behind={x:npc.x-Math.sin(npc.yaw)*.9,z:npc.z-Math.cos(npc.yaw)*.9};let at=ahead;boy.visual.position={x:npc.x,z:npc.z};s.api.getPlayer=()=>({position:at});
 for(let i=0;i<20;i++){s.run(1);assert.ok(!boy.what.stroke);}at=behind;cuts=0;for(let i=0;i<20;i++){s.run(1);if(boy.what.stroke)cuts++;}assert.ok(cuts>3);
 s.t.leave();assert.ok(s.made.every(one=>one.gone&&one.mesh.parent===null));assert.equal(s.t.rows.size,0);
});
test('the bell: they run to the door, are let go there, nobody comes out before it is over',()=>{
 const s=stage();s.run(.2);assert.equal(s.t.away('trainee-boy',s.cast[0]),false);assert.equal(s.t.away('trainee-boy',null),false);
 s.raid=true;s.run(.2);assert.deepEqual(s.calls.map(row=>row[1]),['trainee-boy','trainee-girl']);assert.ok(s.calls.every(row=>row[2]===SHELTER_DOOR.x));s.run(1);assert.equal(s.calls.length,2,'told once');
 assert.equal(s.t.away('trainee-boy',null),true);assert.equal(s.t.away('trainee-boy',s.cast[0]),false,'in sight, on his way');Object.assign(s.cast[0],SHELTER_DOOR);assert.equal(s.t.away('trainee-boy',s.cast[0]),true);assert.equal(s.t.away('youth',null),false);
 s.raid=false;assert.equal(s.t.away('trainee-boy',null),false);
});
