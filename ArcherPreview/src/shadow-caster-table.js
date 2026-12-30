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

// What one of the list is: nothing to do; on the still list; a still one that is hidden; to be asked on every frame; a still one whose shadow comes or goes: it is among those that
// move until its strength is written anew (fadeWord, village-shadow-fade.js), and none is there at all at a strength of nought; one that can never be still.
const OUT=0,STILL=1,HIDDEN=2,ASK=3,FADES=4,MOVER=5,SWEEP=32;
// How a caster is answered (ask of the table's owner).
export const NOWHERE=0,STANDS=1,STANDS_HIDDEN=2,MOVES=3;

export class CasterTable{
 // ask(mesh, whether it is an outline): NOWHERE, STANDS, STANDS_HIDDEN or MOVES, by the full rule; outline(mesh); still(mesh): one that this map marked as still.
 // fade: the name of the number that says how much of the shadow is there; word: {count} that goes up whenever one of these is written.
 constructor({ask,outline,still,fade,word}){
  this.ask=ask;this.outline=outline;this.still=still;this.fade=fade;this.word=word;this.heard=-1;this.names=[];this.list=null;this.known=[];this.kinds=new Uint8Array(0);this.lined=new Uint8Array(0);this.stood=new Uint8Array(0);this.none=new Uint8Array(0);this.fades=[];this.asked=[];this.askCount=0;this.doubtful=0;this.fading=0;
  this.box=new Float64Array(16).fill(NaN);this.told=-1;this.at=0;this.stats={redone:0,mismatches:0,asked:0};
  // Those that move by the full rule are worked out when somebody asks for them. Who draws the map takes `movers` instead, looks who can be seen at all, and asks the others there.
  const table=this,moving=[];this.moving=moving;this.settled=false;this.lists={statics:[],get dynamics(){if(!table.settled)table.settle();return moving;}};
  // ball: where the still ones among them are (the sphere of the n-th of `known`, radius below nought: to be asked); at: which of `known` each of the list is.
  this.movers={list:[],at:new Int32Array(0),ball:new Float64Array(0),asks:mesh=>this.ask(mesh,false)===MOVES};
 }
 // list: the casters of the map; box: the light's box and the two directions of its plane, as numbers. The two lists, by index, trimmed.
 sort(list,box){
  const n=list===null||list===undefined?0:list.length,known=this.known,kinds=this.kinds,own=this.box,fades=this.fades,name=this.fade;
  let same=list===this.list&&n===known.length&&stillness.count===this.told,faded=false;
  if(same)for(let k=0;k<own.length;k++)if(own[k]!==box[k]){same=false;break;}
  if(same)for(let i=0;i<n;i++)if(list[i]!==known[i]){same=false;break;}
  if(same&&this.heard!==this.word.count){
   this.heard=this.word.count;faded=true;
   for(let i=0;i<n;i++){
    const kind=kinds[i];if(kind!==STILL&&kind!==HIDDEN&&kind!==FADES||fades[i]===null)continue;
    const value=fades[i][name]??1;if(value>=.999!==(kind!==FADES)){same=false;break;}if(kind===FADES)this.none[i]=value<=0?1:0;
   }
  }
  if(same&&n>0)same=this.sweep(list,n);
  if(!same)return this.redo(list,n,box);
  // One that was not ready to be drawn there takes its place among the still ones, or leaves it.
  const {asked,stood}=this;for(let k=0;k<this.doubtful;k++){const i=asked[k];if(this.ask(known[i],false)===STANDS!==(stood[i]===1))return this.redo(list,n,box);}
  if(faded)this.gather();this.stats.asked=this.askCount-this.fading;this.settled=false;return this.lists;
 }
 // Everything that is not among the still ones, in the order of the list.
 gather(){
  const {known,kinds,stood,none}=this,{list,at}=this.movers,n=known.length;let m=0;
  for(let i=0;i<n;i++){const kind=kinds[i];if(kind<ASK||kind===ASK&&stood[i]===1||kind===FADES&&none[i]===1)continue;at[m]=i;list[m++]=known[i];}
  list.length=m;
 }
 // Where a still thing is, as long as nothing is said of it.
 place(i,mesh){
  const ball=this.movers.ball,k=4*i;if(mesh.alwaysSelectAsActiveMesh||mesh.hasThinInstances||mesh.skeleton){ball[k+3]=-1;return;}
  const round=mesh.getBoundingInfo().boundingSphere,c=round.centerWorld;ball[k]=c._x;ball[k+1]=c._y;ball[k+2]=c._z;ball[k+3]=round.radiusWorld;
 }
 settle(){
  const {known,kinds,none,moving}=this;let m=0;this.settled=true;
  for(let i=0;i<known.length;i++){const kind=kinds[i];if(kind<ASK)continue;if(kind===FADES?none[i]===0:this.ask(known[i],false)===MOVES)moving[m++]=known[i];}moving.length=m;
 }
 redo(list,n,box){
  const {known,fades,asked}=this,{statics}=this.lists;let still=0,count=0,fading=0,movers=0;
  if(this.kinds.length<n){this.kinds=new Uint8Array(n+64);this.lined=new Uint8Array(n+64);this.stood=new Uint8Array(n+64);this.none=new Uint8Array(n+64);this.movers.at=new Int32Array(n+64);this.movers.ball=new Float64Array(4*n+256);known.length=0;}
  const {kinds,lined,stood,none,names,fade}=this,{ball}=this.movers;this.list=list;this.told=stillness.count;this.heard=this.word.count;this.box.set(box);this.stats.redone++;
  for(let i=0;i<n;i++){
   const mesh=list[i];fades[i]=null;
   if(!mesh){known[i]=mesh;kinds[i]=OUT;lined[i]=1;continue;}
   // Whether it is an outline stands in its name: searched for once (and again by the sweep).
   if(mesh!==known[i]||names[i]!==mesh.name){known[i]=mesh;names[i]=mesh.name;lined[i]=this.outline(mesh)?1:0;}
   if(lined[i]===1){kinds[i]=OUT;continue;}
   if(!this.still(mesh)){kinds[i]=MOVER;ball[4*i+3]=-1;movers++;continue;}
   const answer=this.ask(mesh,false),rests=tellsOfItself(mesh),own=mesh.instancedBuffers??null,value=own===null?1:own[fade]??1;stood[i]=answer===STANDS?1:0;if(answer===STANDS)statics[still++]=mesh;
   if(rests&&answer!==MOVES){kinds[i]=answer===STANDS?STILL:answer===STANDS_HIDDEN?HIDDEN:OUT;fades[i]=own;}
   else if(rests&&value<.999){kinds[i]=FADES;fades[i]=own;fading++;none[i]=value<=0?1:0;this.place(i,mesh);}
   else{kinds[i]=ASK;ball[4*i+3]=-1;asked[count++]=i;}
  }
  known.length=names.length=n;fades.length=n;asked.length=this.doubtful=count;this.askCount=count+fading+movers;this.fading=fading;statics.length=still;this.settled=false;this.gather();return this.lists;
 }
 // Some of the list a frame by the full rule: what changed without a word is seen within half a second.
 sweep(list,n){
  for(let k=Math.ceil(n/SWEEP);k>0;k--){
   const i=this.at<n?this.at:0;this.at=i+1;const mesh=list[i];if(!mesh)continue;
   const kind=this.kinds[i],lined=this.outline(mesh);
   if(lined!==(this.lined[i]===1)){this.stats.mismatches++;this.names[i]=null;return false;}
   if(lined||kind===ASK)continue;if(kind===MOVER){if(this.still(mesh))return false;continue;}
   const answer=this.ask(mesh,false);
   if(answer!==(kind===STILL?STANDS:kind===HIDDEN?STANDS_HIDDEN:kind===FADES?MOVES:NOWHERE)){this.stats.mismatches++;return false;}
  }
  return true;
 }
 // The map is another one (SceneLighting.releaseRenderLists), or there are no shadows: nothing of it is held on to.
 release(){this.list=null;this.known.length=this.names.length=this.fades.length=this.asked.length=this.lists.statics.length=this.moving.length=this.movers.list.length=0;this.askCount=this.doubtful=this.fading=0;this.settled=true;this.box.fill(NaN);}
}
