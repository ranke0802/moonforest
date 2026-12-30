// The pictures of chapter 2 set up by hand in a running page (?qa, nothing of the game asks for this file): used on the lab address, on a real graphics chip.
// await moonforestStage.step('E30/farewell')        the story stands at that step
// await moonforestStage.up({set:'gate',cam:'two'})   that picture, as the story would put it up; the same set again only changes what the cue names
// moonforestStage.words('…')                         words where the game writes them ('' takes them off)
// moonforestStage.sets, .poses, .plays               the tables: lay your own rows over them, then up() again
import {POSES} from './party-poses.js';
import {STAGE_PLAYS} from './stage-plays.js';
import {elenaJournal} from '../data/chapter2.js';
const later=ms=>new Promise(done=>setTimeout(done,ms));
export function createStageLab({story,director,world}){
 const until=async(test,most=60000)=>{const end=Date.now()+most;while(Date.now()<end){let ok=false;try{ok=test();}catch{/* not there yet */}if(ok)return true;await later(100);}return false;};
 const clear=()=>until(()=>!document.querySelector('.v04-fade.is-on'),15000);let line=null;
 return {
  sets:globalThis.moonforestStageSets,poses:POSES,plays:STAGE_PLAYS,get director(){return director();},get story(){return story();},
  steps:()=>elenaJournal('ko').QUESTS.flatMap(quest=>quest.steps.map(step=>quest.id+'/'+step.id)),
  async step(key){
   const [id,at]=key.split('/'),quests=elenaJournal('ko').QUESTS,quest=quests.findIndex(row=>row.id===id),step=quests[quest]?.steps.findIndex(row=>row.id===at);if(quest<0||step<0)return 'no such step';
   const slot=/slot(\d)/.exec(Object.keys(localStorage).find(name=>/^moonforest-0\.4-ch2:slot\d:v04-story-chapter-2$/.test(name))??'slot1')[1];director().light?.();
   localStorage.setItem('moonforest-0.4-ch2:slot'+slot+':v04-story-chapter-2',JSON.stringify({v:2,id,quest,at,step,count:0,done:quests.slice(0,quest).map(row=>row.id)}));story().stop();story().start({fresh:false,key:'v04-story-chapter-2'});await later(700);
   return await until(()=>document.documentElement.dataset.loading===undefined&&document.documentElement.dataset.v03Screen==='play',90000);
  },
  async up(cue,seconds=1.2){const d=director(),same=d.inspect().active&&(!cue.set||cue.set===d.inspect().set);if(same)d.cue(cue,true);else await Promise.race([d.open(cue),later(40000)]);await clear();await later(seconds*1000);return d.inspect();},
  words(text){line??=Object.assign(document.createElement('div'),{style:'position:fixed;left:0;right:0;bottom:7%;text-align:center;font-size:19px;color:#fff;text-shadow:0 2px 6px #000,0 0 14px #000;z-index:900;pointer-events:none'});if(!line.isConnected)document.body.append(line);line.textContent=text;},
  hour(h){world().v03Remaster?.setHour?.(h);},
  // The heads-up display off for a clean picture.
  bare(on=true){document.documentElement.toggleAttribute('data-stage-bare',on);let style=document.querySelector('#stage-bare');if(!style){style=Object.assign(document.createElement('style'),{id:'stage-bare',textContent:'html[data-stage-bare] #app>*:not(canvas):not(#canvas-wrap){}'});document.head.append(style);}},
 };
}
