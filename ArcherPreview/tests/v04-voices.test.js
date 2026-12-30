// User 2026-12-25: "npc 클로즈업 퀄리티 너무 낮고 생활반응 없음". A mouth moved for as long as the letters were being written, under a second for a line of
// twenty-six, and Elena's and Joachim's never: nobody told them that the words were theirs.
import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {speakingMs,typingMs} from '../src/v03/typewriter.js';
import {createPartyChat} from '../src/v03/party/party-chat.js';
import {createParty} from '../src/v03/party/party.js';

test('a line is spoken for as long as it takes to say it, in every language',()=>{
 const line='발탄 아저씨가 발부터 보래요. 검은 그다음이래요.',ms=speakingMs(line);assert.ok(ms>2800&&ms<4200,'ko '+ms);assert.ok(ms>typingMs(line)*3);
 const en=speakingMs('Master Valtan says to watch the feet first. The sword comes after.');assert.ok(en>2800&&en<4500,'en '+en);
 assert.ok(speakingMs('バルタンおじさんが、まず足を見ろって。')>1800);assert.equal(speakingMs(''),0);for(const quiet of ['……','…?','(차갑다. 누가 있어.)','(It is cold.)','（冷たい。）'])assert.equal(speakingMs(quiet),0,quiet);assert.ok(speakingMs('(웃으며) 어서 와.')>300);assert.ok(speakingMs('가'.repeat(400))<=9000);
});
test('whoever says a line on the way is named to the mouths, and nobody when the talk is over or broken off',()=>{
 const {document:doc}=parseHTML('<html><head></head><body></body></html>'),said=[],chat=createPartyChat({doc,onSay:(who,text)=>said.push([who,text??null])});
 chat.play('a',[{who:'엘레나',text:'하나',seconds:1},{who:'요아힘',text:'둘',seconds:1,pause:.1}]);chat.update(1.1);chat.update(.2);assert.deepEqual(said,[['엘레나','하나'],['요아힘','둘']]);
 chat.update(1.1);assert.deepEqual(said.at(-1),[null,null]);
 chat.play('b',[{who:'요아힘',text:'셋',seconds:9}]);chat.stop();assert.deepEqual(said.slice(-2),[['요아힘','셋'],[null,null]]);chat.dispose();
});
test('Elena and Joachim speak their own lines; while one does the other is silent',async()=>{
 const {document:doc}=parseHTML('<html><head></head><body><div id="app"></div></body></html>'),line={add:fn=>fn,remove(){}},node=()=>({position:{x:0,y:0,z:0},rotation:{y:0},metadata:{},isEnabled:()=>true,getChildMeshes:()=>[],computeWorldMatrix(){},absoluteScaling:{x:1}}),actor=node(),spoken={};
 const api={world:{scene:{isDisposed:false,onBeforeRenderObservable:line},terrain:{heightAt:()=>0}},battle:{encounters:[],combat:{hp:5},playerHp:5,playerMaxHp:5},getPlayer:()=>actor,getController:()=>({state:'idle'}),playerModel:()=>null};
 const party=createParty({api,doc,root:doc.getElementById('app'),strokes:async()=>null,sword:()=>null,fencer:async()=>null,magic:()=>({update(){},ring(){},pass(){},reset(){},dispose(){},inspect:()=>null}),
  bodies:({id})=>({id,ready:true,record:{living:{speak:s=>{spoken[id]=s;}}},load:async()=>{},show(){},play(){},at(){},follow(){},pose(){},dispose(){}})});
 party.set({members:['elena','joachim']});await party.prepare();const ids=Object.keys(spoken);void ids;
 party.speak('엘레나',2);const [one,other]=[spoken.elena??spoken['apprentice-elena'],spoken.joachim];assert.equal(one,2);assert.equal(other,0);
 party.speak('요아힘',3);assert.equal(spoken.joachim,3);assert.equal(spoken.elena??spoken['apprentice-elena'],0);party.speak(null,0);assert.equal(spoken.joachim,0);
 const heard=[];party.rival={speak:s=>heard.push(s)};party.speak('리카',2);party.speak('엘레나',1);party.rival=null;party.speak('리카',2);assert.deepEqual(heard,[2,0],'the Rika of chapter 2 speaks her own lines');party.dispose();
});
test('Rika speaks aloud what she says in chapter 1; the one Elena meets in chapter 2 has the same mouth',()=>{
 const story=readFileSync(new URL('../src/v03/story.js',import.meta.url),'utf8'),rival=readFileSync(new URL('../src/v03/party/party-rival.js',import.meta.url),'utf8'),fencer=readFileSync(new URL('../src/v03/party/party-fencer.js',import.meta.url),'utf8');
 assert.match(story,/lids\.made\?\.speak\(who==='나'\?seconds:0,text(?:,who==='나'\?mood:null)?\)/);assert.match(rival,/speak\(seconds=0,text=null\)\{fencer\?\.speak\?\.\(seconds,text\);\}/);assert.match(fencer,/speak\(seconds=0,text=null\)\{blink\?\.speak\(seconds,text\);\}/);
});
