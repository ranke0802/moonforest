// Who stands in the still shadow map and who waits in the moving one (src/static-shadow-cache.js, StillCasters): together they are always all still casters, nobody twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import {StillCasters,setStillCastersWait} from '../src/static-shadow-cache.js';

const random=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647,names=list=>[...list].sort().join();

test('together the two maps hold every still caster once, whatever comes, goes or changes places',()=>{
 for(const seed of [3,9,27,81]){
  const rnd=random(seed),all=Array.from({length:40},(_,i)=>'c'+String(i).padStart(2,'0')),here=new Set(all.slice(0,12)),still=new StillCasters();let map=[],drawings=0,waited=0,most=0;
  for(let frame=0;frame<4000;frame++){
   const quiet=frame%600>400;if(!quiet&&rnd()<.12){const one=all[Math.floor(rnd()*all.length)];if(here.has(one))here.delete(one);else here.add(one);}
   if(!quiet&&rnd()<.01)all.reverse();const wanted=all.filter(c=>here.has(c)),due=!quiet&&rnd()<.03;
   // Babylon tells of the maps twice in a picture: the second question of the same picture changes nothing.
   const drawn=still.sort(wanted,due,frame);if(drawn){map=[...still.drawn];drawings++;}if(due)assert.equal(drawn,true);
   assert.deepEqual(still.drawn,map,'the list is what the map holds');assert.equal(names([...map,...still.waiting]),names(wanted),'frame '+frame);
   assert.equal(still.sort(wanted,false,frame),false);assert.equal(names([...still.drawn,...still.waiting]),names(wanted));
   most=Math.max(most,still.waiting.length);waited=still.waiting.length?waited+1:0;assert.ok(waited<=600,'nobody waits for ever');if(quiet&&frame%600>400+45)assert.equal(still.waiting.length,0,'at rest they stand in the still map');
  }
  assert.ok(most<=12&&most>1,'waiting at most '+most);assert.ok(drawings<700,'drawn '+drawings);
 }
});

test('one that comes waits; one that goes does not; switched off, everybody goes at once',()=>{
 const still=new StillCasters({wait:10,most:3});assert.equal(still.sort(['a','b'],false,0),false,'two newcomers wait');assert.deepEqual(still.waiting,['a','b']);assert.equal(still.sort(['a','b'],true,1),true);assert.deepEqual(still.drawn,['a','b']);
 assert.equal(still.sort(['a','x','b'],false,2),false);assert.deepEqual(still.waiting,['x']);assert.equal(still.sort(['a','x','b'],false,11),false);assert.equal(still.sort(['a','x','b'],false,12),true,'ten pictures later');
 assert.equal(still.sort(['a','b'],false,13),true,'gone');assert.equal(still.sort(['b','a'],false,14),true,'another order');assert.equal(still.sort(['b','a','1','2','3','4'],false,15),true,'more than three');
 setStillCastersWait(false);assert.equal(still.sort(['b','a','1','2','3','4','5'],false,16),true);setStillCastersWait(true);assert.equal(still.forget(),true);assert.equal(still.forget(),false);assert.equal(still.sort([],false,17),false);
});
