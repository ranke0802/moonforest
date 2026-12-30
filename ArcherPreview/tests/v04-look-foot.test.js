// A tree or a rock that gives way to the eye takes the dark earth at its foot along (0.4, 2026-12-30): alone in the grass beside the cherry road it looked like the place of a fire, up to five of them in one picture from above.
// Which ones they are is told to the ground as four numbers each: where, how far, how much of it is gone (look/ground-cover.js createGroundTone, lgGone in ground-glsl.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGroundTone} from '../src/v03/look/ground-cover.js';
import {GONE,GROUND_BODY,GROUND_DEFINITIONS} from '../src/v03/look/ground-glsl.js';
import {allBack,goesAway} from '../src/v03/look/away.js';

const options={amounts:new Float32Array(16).fill(1),INDEX:{noise:0,normal:1,rough:2,ao:3,scatter:4}},scene={metadata:null};
// what sky-veil.js gives: eight numbers a tree (x,y,z, stem, crown, foot, top, kind), which of them have given way, and how much of each is left
const veil=rows=>{const v={spots:new Float32Array(rows.flat()),share:new Float32Array(rows.length).fill(1),list:new Int16Array(rows.length),count:0,changed:0,set(i,s){v.share[i]=s;v.count=0;rows.forEach((_,k)=>{if(v.share[k]<1)v.list[v.count++]=k;});v.changed++;}};return v;};
const read=tone=>{const out=[];for(let i=0;i<GONE&&tone.gone[i*4+3]>0;i++)out.push([...tone.gone.slice(i*4,i*4+4)].map(v=>Math.round(v*100)/100));return out;};
const tree=(x,z)=>[x,0,z,.4,3,2,7,2],rock=(x,z)=>[x,0,z,0,1.5,0,2,5];

test('the feet of what has given way, and only those; whole again they are gone from the list',()=>{
 const trees=veil([tree(1,2),tree(5,5),tree(-4,0)]),rocks=veil([rock(2,-3)]),tone=createGroundTone({scene,options,season:'spring',map:null,veil:trees,rockVeil:rocks,focus:()=>({x:0,y:0,z:0})});
 assert.deepEqual(read(tone),[]);trees.set(1,.5);rocks.set(0,0);tone.update(.016);assert.deepEqual(read(tone),[[2,-3,3.9,1],[5,5,2.8,.5]],'nearest first');
 trees.set(1,0);tone.update(.016);assert.deepEqual(read(tone).map(r=>r[3]),[1,1]);trees.set(1,1);rocks.set(0,1);tone.update(.016);assert.deepEqual(read(tone),[]);
});
test('more of them than there is room for: the nearest count',()=>{
 const n=GONE+6,trees=veil(Array.from({length:n},(_,i)=>tree(n-i,0))),tone=createGroundTone({scene,options,season:'spring',map:null,veil:trees,focus:()=>({x:0,y:0,z:0})});
 for(let i=0;i<n;i++)trees.set(i,0);tone.update(.016);assert.deepEqual(read(tone).map(r=>r[0]),Array.from({length:GONE},(_,i)=>i+1));
});
test('a map without such a list, as in a lab: nothing is gone. And the ground asks for the list only where there is something in it',()=>{
 const tone=createGroundTone({scene,options,season:'autumn',map:null});tone.update(.016);assert.deepEqual(read(tone),[]);
 assert.ok(GROUND_DEFINITIONS.includes(`uniform highp vec4 lgGone[${GONE}]`));assert.match(GROUND_BODY,/if\(lgGone\[0\]\.w>0\.\)for\(/);
});
test('a wagon of the story leaves no dark board in the grass where it has stood; the wagons that belong to a place do',async()=>{
 const {feetOf}=await import('../src/v03/look/ground-site.js'),names=readFileSync(new URL('../src/v03/wagon-model.js',import.meta.url),'utf8').match(/STORY_WAGONS=Object\.freeze\(\[([^\]]+)\]/)[1].match(/'([^']+)'/g).map(s=>s.slice(1,-1)),of=id=>{const discs=[],boxes=[];feetOf({id,asset:'covered-wagon',kind:'prop',x:0,z:0,yaw:0,scale:1},discs,boxes);return discs.length+boxes.length;};
 assert.ok(names.length>=3);assert.deepEqual(names.map(of),names.map(()=>0));assert.equal(of('caravan'),2);
});
// The stack of wood by the road is put away while the Witch of Grief stands there and the wolf runs (c2-road): its dark foot stayed, a hole in the bright meadow in the middle of the picture (main and the photographer, 2026-12-31).
test('what a told picture puts away takes its foot along, beside the trees that give way; with the picture it is back',t=>{
 t.after(allBack);const trees=veil([tree(1,2)]),tone=createGroundTone({scene,options,season:'spring',map:null,veil:trees,focus:()=>({x:0,y:0,z:0})});trees.set(0,.5);goesAway(-77,-20,1.05);tone.update(.016);
 assert.deepEqual(read(tone),[[1,2,2.8,.5],[-77,-20,3.45,1]]);const turned=tone.goneTurned;tone.update(.016);assert.equal(tone.goneTurned,turned,'said once');allBack();tone.update(.016);assert.deepEqual(read(tone),[[1,2,2.8,.5]]);
 // more than it has room for: the first of them, and no fault
 for(let i=0;i<9;i++)goesAway(i,0,1);tone.update(.016);assert.equal(read(tone).length,7);
});
