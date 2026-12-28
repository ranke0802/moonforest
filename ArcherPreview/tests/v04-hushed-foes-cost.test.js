import test from 'node:test';
import assert from 'node:assert/strict';
import {BossBattle} from '../src/boss-battle.js';

// A told picture of chapter 2 holds every beast of the map and puts it out of sight (chapter-stage.js hush).
const foe=(name,fields={})=>{const it={name,active:true,shown:true,posed:0,actor:{isEnabled:()=>it.shown},poseAndContacts(){it.posed++;return 0;},...fields};return it;};
const battle=encounters=>({active:true,actionVersion:0,encounters,grab:{active:false},combat:{grabOwner:null},world:{v03:{holdsPlayer:true}}});
const pass=own=>BossBattle.prototype.poseAndContacts.call(own,{position:{x:0,y:0,z:0},computeWorldMatrix(){}},{state:'idle'},null,null);

test('a beast put away for a picture takes no pose; one held in sight and one at large do',()=>{
 const away=foe('away',{storyHold:()=>{},shown:false}),posing=foe('posing',{storyHold:()=>{}}),free=foe('free'),own=battle([away,posing,free]);
 pass(own);assert.deepEqual([away.posed,posing.posed,free.posed],[0,1,1]);
 // The picture is down: in the very next pass it stands in its pose again.
 away.storyHold=null;away.shown=true;pass(own);assert.equal(away.posed,1);
});
