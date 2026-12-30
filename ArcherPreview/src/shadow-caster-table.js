import {fastSwitch} from './fast-switch.js';
import {stillness,tellsOfItself} from './active-mesh-board.js';

// Which things throw a shadow into which of the two maps, for the frames in which nothing has changed about the still ones (scene-lighting.js partition). 2026-12-30.
//
// The maps of the shadows have two lists: the still things (their map is drawn once and copied, static-shadow-cache.js) and everything that moves. Both were made anew
// on every frame from all casters of the map: is it an outline (three searches in names), does its sphere touch the box of the light, is it faded, is its program
// ready. For a house the answer is another one only when the box takes its next step (about three metres of walking), when the house is moved, hidden or faded, or
// when the list of the map is another one. Exactly that is looked at here; only what moves is asked on every frame. Same lists, same order
// (tests/v04-shadow-caster-table.test.js). Off: ?fast-casters=0 (or ?fast=0).
let on=fastSwitch('casters',value=>{on=value;});
export const casterTableOn=()=>on;
export function setCasterTable(value){on=!!value;}

// What one of the list is: nothing to do; on the still list; a still one that is hidden; to be asked on every frame.
const OUT=0,STILL=1,HIDDEN=2,ASK=3,SWEEP=32;
// How a caster is answered (ask of the table's owner).
export const NOWHERE=0,STANDS=1,STANDS_HIDDEN=2,MOVES=3;

export class CasterTable{
 // ask(mesh, whether it is an outline): NOWHERE, STANDS, STANDS_HIDDEN or MOVES, by the full rule; outline(mesh); still(mesh): one that this map marked as still.
 // fade: the name of the number that says how much of the shadow is there.
 constructor({ask,outline,still,fade}){
  this.ask=ask;this.outline=outline;this.still=still;this.fade=fade;this.list=null;this.known=[];this.kinds=new Uint8Array(0);this.lined=new Uint8Array(0);this.stood=new Uint8Array(0);this.fades=[];this.asked=[];this.askCount=0;
  this.box=new Float64Array(16).fill(NaN);this.told=-1;this.at=0;this.lists={statics:[],dynamics:[]};this.stats={redone:0,mismatches:0,asked:0};
 }
 // list: the casters of the map; box: the light's box and the two directions of its plane, as numbers. The two lists, by index, trimmed.
 sort(list,box){
  const n=list===null||list===undefined?0:list.length,known=this.known,kinds=this.kinds,own=this.box,fades=this.fades,name=this.fade;
  let same=list===this.list&&n===known.length&&stillness.count===this.told;
  if(same)for(let k=0;k<own.length;k++)if(own[k]!==box[k]){same=false;break;}
  if(same)for(let i=0;i<n;i++){
   if(list[i]!==known[i]){same=false;break;}
   const kind=kinds[i];if((kind===STILL||kind===HIDDEN)&&fades[i]!==null&&!((fades[i][name]??1)>=.999)){same=false;break;}
  }
  if(same&&n>0)same=this.sweep(list,n);
  if(!same)return this.redo(list,n,box);
  const {dynamics}=this.lists,{asked,stood}=this;let moving=0;this.stats.asked=this.askCount;
  for(let k=0;k<this.askCount;k++){
   const i=asked[k],mesh=known[i],answer=this.ask(mesh,false);
   // One that was faded, or not ready to be drawn there, takes its place among the still ones, or leaves it.
   if((answer===STANDS)!==(stood[i]===1))return this.redo(list,n,box);
   if(answer===MOVES)dynamics[moving++]=mesh;
  }
  dynamics.length=moving;return this.lists;
 }
 redo(list,n,box){
  const {known,fades,asked}=this,{statics,dynamics}=this.lists;let still=0,moving=0,count=0;
  if(this.kinds.length<n){this.kinds=new Uint8Array(n+64);this.lined=new Uint8Array(n+64);this.stood=new Uint8Array(n+64);}
  const {kinds,lined,stood}=this;this.list=list;this.told=stillness.count;this.box.set(box);this.stats.redone++;
  for(let i=0;i<n;i++){
   const mesh=known[i]=list[i];fades[i]=null;
   if(!mesh||(lined[i]=this.outline(mesh)?1:0)===1){kinds[i]=OUT;if(!mesh)lined[i]=1;continue;}
   const answer=this.ask(mesh,false),rests=this.still(mesh)&&tellsOfItself(mesh);
   stood[i]=answer===STANDS?1:0;
   if(answer===STANDS)statics[still++]=mesh;else if(answer===MOVES)dynamics[moving++]=mesh;
   if(rests&&answer!==MOVES){kinds[i]=answer===STANDS?STILL:answer===STANDS_HIDDEN?HIDDEN:OUT;fades[i]=mesh.instancedBuffers??null;}
   else{kinds[i]=ASK;asked[count++]=i;}
  }
  known.length=n;fades.length=n;this.askCount=count;statics.length=still;dynamics.length=moving;return this.lists;
 }
 // Some of the list a frame by the full rule: what changed without a word is seen within half a second.
 sweep(list,n){
  for(let k=Math.ceil(n/SWEEP);k>0;k--){
   const i=this.at<n?this.at:0;this.at=i+1;const mesh=list[i];if(!mesh)continue;
   const kind=this.kinds[i],lined=this.outline(mesh);
   if(lined!==(this.lined[i]===1)){this.stats.mismatches++;return false;}
   if(lined||kind===ASK)continue;
   const answer=this.ask(mesh,false);
   if(answer!==(kind===STILL?STANDS:kind===HIDDEN?STANDS_HIDDEN:NOWHERE)){this.stats.mismatches++;return false;}
  }
  return true;
 }
 // The map is another one (SceneLighting.releaseRenderLists), or there are no shadows: nothing of it is held on to.
 release(){this.list=null;this.known.length=this.fades.length=this.asked.length=this.lists.statics.length=this.lists.dynamics.length=0;this.askCount=0;this.box.fill(NaN);}
}
