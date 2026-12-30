// The stage studio (development only; nothing of the game imports it): sets, poses and plays of chapter 2 laid into the running game from the files as they are now, without loading it anew.
// /home/claude/story/studio asks for it: (await import('/src/v03/party/stage-studio.js')).fresh()
import {POSES} from './party-poses.js';
import {STAGE_PLAYS} from './stage-plays.js';
const ACTS=['act12','act3','act4a','act4b'];
export async function fresh(){
 const t='?t='+Date.now(),sets=globalThis.moonforestStageSets,out={sets:0,poses:0,plays:0,errors:[]},load=async url=>{try{return await import(/* @vite-ignore */url+t);}catch(error){out.errors.push(url+': '+error.message);return {};}};
 Object.assign(sets,(await load('/src/v03/data/chapter2/stage.js')).STAGE_SETS??{},(await load('/src/v03/data/chapter2/stage-stream.js')).STREAM_SETS??{});
 for(const act of ACTS){
  for(const value of Object.values(await load('/src/v03/data/chapter2/stage-'+act+'.js'))){Object.assign(sets,value);out.sets+=Object.keys(value).length;}
  for(const value of Object.values(await load('/src/v03/party/poses/'+act+'.js'))){Object.assign(POSES,value);out.poses+=Object.keys(value).length;}
 }
 const text=(await import(/* @vite-ignore */'/src/v03/party/stage-plays.js?raw&t='+Date.now())).default;
 for(const [,name,file] of text.matchAll(/['"]([\w-]+)['"]\s*:\s*\(\)\s*=>\s*import\(['"]\.\/plays\/([\w.-]+)['"]\)/g)){STAGE_PLAYS[name]=()=>import(/* @vite-ignore */'/src/v03/party/plays/'+file+'?t='+Date.now());out.plays++;}
 return out;
}
