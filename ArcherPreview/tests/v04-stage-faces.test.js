// The faces that chapter 2 writes into its scenes (data/chapter2/act*.js: {e:{face}}, {j:{face}}) are on them while the line stands. Until 2026-12-25 the
// director kept two things under one name, `face`: the expression, and which way the head looks (for the lens). Whenever a shot was taken the angle was
// written over the expression, and a body asked for the face "0.42" shows its calm one.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';
import {FACES} from '../src/v03/face-sheet.js';

test('every expression of chapter 2 is on the face while its line stands, through cuts and the wagon ride',async t=>{
 const warn=console.warn;console.warn=()=>{};const restore=useFrameClock();t.after(()=>{restore();console.warn=warn;});
 const probe=createChapter2(),steps=[];
 const has=id=>(probe.content.DIALOGUES[id]??[]).some(line=>line.cue?.e?.face||line.cue?.j?.face);
 for(const quest of probe.quests)for(const step of quest.steps)if(step.type==='scene'&&has(step.scene)&&(probe.content.DIALOGUES[step.scene][0].cue?.set))steps.push([quest.id+'/'+step.id,step.scene]);
 probe.dispose();assert.ok(steps.length>5,'scenes '+steps.length);
 let seen=0;const wrong=[],scenes=new Set();
 for(const [at,scene] of steps){
  const g=createChapter2({at}),shown={},frame=g.frame;
  g.frame=function(dt){for(const body of g.bodies.made)body.record??={living:{set(){},shut(){},face(name){shown[body.id==='joachim'?'j':'e']=name;}}};frame.call(this,dt);};
  let set=null;const want={e:'neutral',j:'neutral'};
  try{
   await play(g,g.step,{onLine(line){
    const now=g.director.inspect();if(!now.active){set=null;return;}
    if(now.set!==set){want.e=want.j='neutral';set=now.set;}
    for(const role of ['e','j'])if(line?.cue?.[role]?.face)want[role]=line.cue[role].face;
    for(const role of ['e','j'])if(now.people.some(one=>one.role===role)&&shown[role]!==undefined){seen++;assert.ok(FACES[want[role]],want[role]);if(shown[role]!==want[role]){wrong.push(`${scene} "${line.text.slice(0,14)}" ${role}: ${shown[role]} for ${want[role]}`);if(want[role]!=='neutral')scenes.add(scene);}}
   }});
  }finally{g.dispose();}
 }
 t.diagnostic(`${steps.length} scenes, ${seen} faces looked at, ${wrong.length} wrong; expressions lost in ${scenes.size} scenes`);
 assert.deepEqual(wrong,[]);
});
