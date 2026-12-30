// The dots of the talks have no sound engine of their own while the game's runs (src/v03/text-blip.js): one stream to the loudspeaker, not two.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createTextBlip,lendSoundContext,resetTextBlip,settleTextBlip,suspendTextBlip} from '../src/v03/text-blip.js';

const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
function engine(state='running'){
 const c={state,currentTime:0,destination:{},nodes:0,sounding:[],resumes:0,suspends:0,closes:0};
 const node=extra=>{c.nodes++;return {connect(){},disconnect(){},gain:param(),...extra};};
 c.createGain=()=>node();c.createBiquadFilter=()=>node({type:'',frequency:param(),Q:param()});
 c.createOscillator=()=>{const o=node({type:'',frequency:param(),detune:param(),start(){},stop(){}});c.sounding.push(o);return o;};
 c.resume=()=>{c.resumes++;c.state='running';return Promise.resolve();};c.suspend=()=>{c.suspends++;c.state='suspended';return Promise.resolve();};c.close=()=>{c.closes++;c.state='closed';return Promise.resolve();};
 return c;
}
const end=c=>{for(const o of c.sounding.splice(0))o.onended();};
function stage({game=null}={}){
 resetTextBlip();const own=[],listeners=new Map(),view={addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:k=>listeners.delete(k)};const s={game,own,listeners,view};
 lendSoundContext(()=>s.game);
 s.blip=createTextBlip({view,contextFactory:()=>{const c=engine();own.push(c);return c;},random:()=>.5,isEnabled:()=>true});
 s.say=at=>{for(const c of [...own,s.game])if(c)c.currentTime=at;return s.blip.play('엘레나');};
 return s;
}
test.afterEach(()=>resetTextBlip());

test('while the game\'s engine runs the dots sound in it, and none of their own is opened',()=>{
 const game=engine(),s=stage({game});
 assert.equal(s.blip.prime(),true);assert.equal(s.say(1),true);assert.equal(s.own.length,0);assert.equal(game.sounding.length,1);
 end(game);assert.equal(s.say(2),true);assert.equal(game.nodes,2+2*2,'a volume and a filter once, two nodes a dot');
 // The page is not painting: the game puts its own engine to rest itself, from here nobody touches it.
 suspendTextBlip();assert.equal(game.suspends,0);assert.equal(game.state,'running');
});

test('the first touch comes before the game\'s engine runs: one of their own then, given up as soon as the game\'s runs',()=>{
 const s=stage({game:engine('suspended')});s.listeners.get('pointerdown')();assert.equal(s.own.length,1);
 settleTextBlip();assert.equal(s.own[0].closes,0,'not yet');
 assert.equal(s.say(1),true);assert.equal(s.own[0].sounding.length,1,'they sound as they always did');
 s.game.state='running';settleTextBlip();assert.equal(s.own[0].closes,0,'not in the middle of a dot');
 end(s.own[0]);settleTextBlip();assert.equal(s.own[0].closes,1);assert.equal(s.game.resumes,0);
 assert.equal(s.say(2),true);assert.equal(s.game.sounding.length,1);assert.equal(s.own.length,1);
});

test('the game silences its engine: it is not woken for a dot, the dots open one of their own again',()=>{
 const game=engine(),s=stage({game});s.say(1);end(game);game.state='suspended';
 assert.equal(s.say(2),true);assert.equal(game.resumes,0);assert.equal(game.state,'suspended');assert.equal(s.own.length,1);assert.equal(s.own[0].sounding.length,1);
 end(s.own[0]);game.state='running';settleTextBlip();assert.equal(s.own[0].closes,1);assert.equal(s.say(3),true);assert.equal(game.sounding.length,1);
 // A new engine of the game (the old one was closed): the dots go with it.
 end(game);game.state='closed';s.game=engine();assert.equal(s.say(4),true);assert.equal(s.game.sounding.length,1);assert.equal(s.own.length,1);
});

test('nobody lends one (0.3, ?fast-dots=0): as before',()=>{
 resetTextBlip();const own=[],blip=createTextBlip({view:{},contextFactory:()=>{const c=engine();own.push(c);return c;},isEnabled:()=>true});
 assert.equal(blip.play('a'),true);settleTextBlip();assert.equal(own.length,1);assert.equal(own[0].closes,0);suspendTextBlip();assert.equal(own[0].suspends,1);
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/if\(versionRoute\.edition==='moonforest-0\.4'\)lendSoundContext\(\(\)=>audio\.context\);/);
});
