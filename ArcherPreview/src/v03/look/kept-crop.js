// A strip of the kept land gets only what reaches into it (0.4, 2026-12-30). Off: ?fast-crop=0 (or ?fast=0).
//
// Houses, palisades, fences, stones: whatever stands several times on a map is sent to the graphics chip as one list, the whole list as soon as one of them is seen. A strip (kept-land.js: a third or a half of the picture's width, one in every
// picture as long as the lens rests) needs only those that reach into it. Each strip has lists of its own for that, in buffers of its own: filled once, and as long as the lens and the things stand nothing of them is asked or sent again.
//
// The picture is the same to the last bit: left out is only what lies beside the strip with all of its box (that of the very shape that is drawn, where its matrix puts it), and the others are drawn in the turn they had, so also where two things
// lie equally far off the same one wins. Nor is the turn of the kinds changed to put near ones first: the ink of the houses has no depth of its own, whatever stands behind it has to be there before it.
// What is never left out: whoever says he is to be drawn always, what goes with the lens (sky), and lists of thin instances that do not tell where their rows stand.
//
// Lifetime: with the strips (kept-land.js cutInto(), uncut()), and each list with its mesh: one that is thrown away takes its lists along, and whoever has not been drawn for long loses them. The arrays of corners lie among the mesh's own, so whatever
// makes those invalid (another shape, another list of corners) throws these away as well.
import {Buffer} from '@babylonjs/core/Buffers/buffer.js';
import {RUNS} from '../../ground-squares.js';
import {strip} from './kept-strip.js';

/** Metres that a thing may lie beyond the border and is still drawn (the ink of a house stands up to 28 mm outside it), and points of the picture besides: far more than the chip's own rounding. */
export const BESIDE=.06,POINTS=2;
const {fround}=Math,WORLD=['world0','world1','world2','world3'],IDLE=600,value=new Float32Array(16);
// The address (read here: the lab's page has no fast-switch.js).
export const cropOn=()=>{try{const q=new URLSearchParams(globalThis.location?.search??'');return q.get('fast')!=='0'&&q.get('fast-crop')!=='0';}catch{return true;}};
// Where somebody stands who has stood there for long; when his place was worked out last (a number that only goes up).
const placeOf=one=>one._isWorldMatrixFrozen&&!one._isDirty?one._worldMatrix:one.getWorldMatrix();

const boxes=new WeakMap();
/** The box of the very shape that is drawn, in its own measure: that of its corners, and wider where somebody has said so (what sways in the wind). turn: goes up when it is another one. null: it does not say. */
export function boxOf(mesh){
 const extend=mesh.geometry?.extend,info=mesh.getBoundingInfo?.();if(!extend||!info)return null;let box=boxes.get(mesh);if(box===undefined)boxes.set(mesh,box={turn:0,minimum:{x:NaN,y:0,z:0},maximum:{x:0,y:0,z:0}});
 const {minimum:a,maximum:b}=box,p=extend.minimum,q=extend.maximum,u=info.minimum,v=info.maximum,x=Math.min(p.x,u.x),y=Math.min(p.y,u.y),z=Math.min(p.z,u.z),r=Math.max(q.x,v.x),s=Math.max(q.y,v.y),t=Math.max(q.z,v.z);
 if(a.x!==x||a.y!==y||a.z!==z||b.x!==r||b.y!==s||b.z!==t){a.x=x;a.y=y;a.z=z;b.x=r;b.y=s;b.z=t;box.turn++;}return box;
}

/** What lies between two upright lines of the picture: two planes, their inside positive, in metres. whole: below its upper edge, above its lower one and before the lens as well. */
export class Wedge{
 constructor(whole=false){this.whole=whole;this.edge=new Float64Array(whole?20:8);this.seen=new Float64Array(19).fill(NaN);}
 /** m: world to picture (Babylon's sixteen numbers); wide: points across the whole picture; from x0 to x1. True when it is another one than the last time. */
 aim(m,wide,x0,x1){
  const {edge,seen}=this;let same=seen[16]===wide&&seen[17]===x0&&seen[18]===x1;for(let i=0;i<16;i++)if(seen[i]!==m[i]){seen[i]=m[i];same=false;}if(same)return false;seen[16]=wide;seen[17]=x0;seen[18]=x1;
  // (a place is inside when g times (its place across minus k times its depth) is not below nothing: left, right, lower, upper, near)
  for(let o=0,s=0;o<edge.length;o+=4,s++){const c=s<2?0:s<4?1:2,k=s===0?(x0-POINTS)/wide*2-1:s===1?(x1+POINTS)/wide*2-1:s===3?1:-1,g=s===1||s===3?-1:1,x=g*(m[c]-k*m[3]),y=g*(m[4+c]-k*m[7]),z=g*(m[8+c]-k*m[11]),l=1/(Math.sqrt(x*x+y*y+z*z)||1);edge[o]=x*l;edge[o+1]=y*l;edge[o+2]=z*l;edge[o+3]=g*(m[12+c]-k*m[15])*l;}
  return true;
 }
 /** Does a space (x, y, z from and to, six numbers of a list from o on) lie outside altogether? */
 outside(list,at){
  const e=this.edge;for(let o=0;o<e.length;o+=4){const x=e[o],y=e[o+1],z=e[o+2];if(x*list[at+(x>0?3:0)]+y*list[at+(y>0?4:1)]+z*list[at+(z>0?5:2)]+e[o+3]<-BESIDE)return true;}return false;
 }
 /** Does a box (minimum, maximum in its own measure) lie beside it altogether, where these sixteen numbers put it? */
 beside(box,w){
  const e=this.edge,a=box.minimum,b=box.maximum;
  for(let o=0;o<8;o+=4){
   const x=e[o]*w[0]+e[o+1]*w[1]+e[o+2]*w[2],y=e[o]*w[4]+e[o+1]*w[5]+e[o+2]*w[6],z=e[o]*w[8]+e[o+1]*w[9]+e[o+2]*w[10],d=e[o]*w[12]+e[o+1]*w[13]+e[o+2]*w[14]+e[o+3];
   if(d+(x>0?x*b.x:x*a.x)+(y>0?y*b.y:y*a.y)+(z>0?z*b.z:z*a.z)<-BESIDE)return true;
  }
  return false;
 }
 /** The same for a ball. */
 misses(x,y,z,r){const e=this.edge;return e[0]*x+e[1]*y+e[2]*z+e[3]<-r-BESIDE||e[4]*x+e[5]*y+e[6]*z+e[7]<-r-BESIDE;}
}

// Of one kind those that reach into one strip: who they are, and what the chip has of them.
class Crop{
 constructor(mark){this.mark=mark;this.used=0;this.round=-1;this.count=0;this.list=null;this.version=undefined;this.long=-1;this.box=-1;this.at=new Int32Array(8);this.who=new Float64Array(8);this.when=new Float64Array(8);this.fresh=true;
  this.place=null;this.rows=new Map();this.views={};this.keys=new Map();this.holder=null;this.mesh=null;this.watch=null;}
 room(n){if(this.at.length>=n)return;const grown=(was,Kind)=>{const more=new Kind(n*2);more.set(was);return more;};this.at=grown(this.at,Int32Array);this.who=grown(this.who,Float64Array);this.when=grown(this.when,Float64Array);}
 // Numbers in a buffer of their own, as wide as told. True when it is another buffer.
 fill(row,engine,name,width,n,floats){
  let other=false;if(row.buffer===null||row.room<n){row.buffer?.dispose();row.room=Math.max(4,n+(n>>1));const data=new Float32Array(row.room*width);data.set(floats.subarray(0,n*width));row.buffer=new Buffer(engine,data,true,width,false,true);other=true;}
  else row.buffer.updateDirectly(floats.subarray(0,n*width),0,n);
  if(other){if(name===null)for(let i=0;i<4;i++)this.views[WORLD[i]]=row.buffer.createVertexBuffer(WORLD[i],i*4,4);else this.views[name]=row.buffer.createVertexBuffer(name,0,width);}return other;
 }
 // Its arrays of corners lie in the holder's own list of them, under a name of their own for every program.
 forget(engine){const own=this.holder;if(own!==null)for(const key of this.keys.values()){const array=own[key];if(array!==undefined){engine.releaseVertexArrayObject(array);delete own[key];}}}
 bind(engine,effect,geometry,own){
  if(this.holder!==own){this.forget(engine);this.holder=own;}let key=this.keys.get(effect);if(key===undefined){if(this.keys.size>12){this.forget(engine);this.keys.clear();}this.keys.set(effect,key=effect._key+this.mark);}
  let array=own[key];if(array===undefined)array=own[key]=engine.recordVertexArrayObject(geometry.getVertexBuffers(),geometry._indexBuffer,effect,this.views);engine.bindVertexArrayObject(array,geometry._indexBuffer);
 }
 dispose(engine){this.forget(engine);this.keys.clear();this.mesh?.onDisposeObservable.remove(this.watch);this.mesh=this.watch=null;this.holder=null;this.place?.buffer?.dispose();this.place=null;for(const row of this.rows.values())row.buffer?.dispose();this.rows.clear();this.views={};this.list=null;}
}
let numbers=0;

/** For one strip. */
export class Crops{
 constructor(engine){this.engine=engine;this.wedge=new Wedge();this.round=0;this.turn=0;this.fills=new Map();this.inks=new Map();this.thins=new Map();this.mark='|'+(++numbers);this.left=0;}
 /** Before the strip is drawn. */
 aim(m,wide,x0,x1){this.round++;this.left=0;if(this.wedge.aim(m,wide,x0,x1))this.turn++;if(this.round%IDLE===0)this.sweep();}
 // Whoever was not drawn for long has gone from the map, or is far away.
 sweep(){for(const map of [this.fills,this.inks,this.thins])for(const [mesh,crop] of map)if(this.round-crop.used>=IDLE){crop.dispose(this.engine);map.delete(mesh);}}
 crop(map,mesh){
  let crop=map.get(mesh);if(crop===undefined){map.set(mesh,crop=new Crop(this.mark+(map===this.inks?'i':'f')));crop.mesh=mesh;crop.watch=mesh.onDisposeObservable.add(()=>{crop.dispose(this.engine);map.delete(mesh);});}
  crop.used=this.round;return crop;
 }
 // Who of this list (and, with self, the thing itself, which is then the first) reaches into the strip.
 choose(crop,mesh,list,self,version){
  const box=boxOf(mesh),long=(list?list.length:0)+(self?1:0);if(box===null)return -1;
  if(crop.round===this.turn&&version!==undefined&&crop.version===version&&crop.list===list&&crop.long===long&&crop.box===box.turn&&!self)return crop.count;
  crop.room(long);const {at,who,when}=crop,{wedge}=this;let n=0,same=true;
  for(let i=0;i<long;i++){const k=self?i-1:i,one=k<0?mesh:list[k],place=placeOf(one);if(wedge.beside(box,place.m))continue;const id=one.uniqueId,flag=place.updateFlag;at[n]=k;if(who[n]!==id||when[n]!==flag){who[n]=id;when[n]=flag;same=false;}n++;}
  if(!same||n>crop.count)crop.fresh=true;crop.count=n;crop.round=this.turn;crop.version=version;crop.list=list;crop.long=long;crop.box=box.turn;return n;
 }
 /** Is there anything of this mesh between the two lines? list: its instances that are seen, or null; version: the number that goes up with every change of it, if there is one; self: whether the mesh itself is drawn. */
 has(mesh,list,version,self){
  if(!list||!list.length){const box=boxOf(mesh);return !self||box===null||!this.wedge.beside(box,placeOf(mesh).m);}
  const n=this.choose(this.crop(this.fills,mesh),mesh,list,self,version);if(n>=0)this.left+=list.length+(self?1:0)-n;return n!==0;
 }
 /** What draw-lane.js asks while the strip is drawn: of this list only those that reach into it, bound and ready. Gives how many, or -1: as ever. ink: it is a choice out of the list, drawn over it (village-outlines.js). */
 bind(mesh,list,version,self,effect,ink){
  const store=mesh._userInstancedBuffersStorage,own=store?.vertexArrayObjects,geometry=mesh._geometry;if(!own||!geometry||!geometry._indexBuffer)return -1;
  const crop=this.crop(ink?this.inks:this.fills,mesh),n=this.choose(crop,mesh,list,self,version);if(n<=0)return n;
  const {engine}=this,{at}=crop,who=k=>k<0?mesh:list[k];let other=false;
  if(crop.fresh||crop.place===null){
   const row=crop.place??={buffer:null,room:0,data:new Float32Array(0)};if(row.data.length<n*16)row.data=new Float32Array((n+4)*16);for(let i=0;i<n;i++)row.data.set(placeOf(who(at[i])).m,i*16);
   other=crop.fill(row,engine,null,16,n,row.data);
  }
  // Its own values (how far it has faded, its ink), those that this program reads.
  const kinds=mesh.instancedBuffers,used=effect._attributesNames;
  for(const name in kinds)if(used.includes(name)){
   const width=store.strides[name];let row=crop.rows.get(name);if(row===undefined)crop.rows.set(name,row={buffer:null,room:0,data:new Float32Array(0)});let changed=crop.fresh||row.buffer===null;if(row.data.length<n*width){row.data=new Float32Array((n+4)*width);changed=true;}
   const {data}=row;for(let i=0,o=0;i<n;i++){const v=who(at[i]).instancedBuffers[name];if(typeof v==='number')value[0]=v;else if(v?.toArray)v.toArray(value,0);else if(v?.copyToArray)v.copyToArray(value,0);else value[0]=fround(v??0);for(let j=0;j<width;j++,o++)if(data[o]!==value[j]){data[o]=value[j];changed=true;}}
   if(changed&&crop.fill(row,engine,name,width,n,data))other=true;
  }
  // (values that this program does not read are written down anew when another one asks for them)
  if(crop.fresh){crop.fresh=false;for(const [name,row] of crop.rows)if(!used.includes(name)){row.buffer?.dispose();crop.rows.delete(name);delete crop.views[name];other=true;}}
  if(other)crop.forget(engine);crop.bind(engine,effect,geometry,own);return n;
 }
 /** Of a list of thin instances those rows that reach into the strip, bound and ready. names: their values, four numbers each; beside(i,wedge): does row i lie beside it? pieces: how many rows there are. */
 rows(mesh,names,beside,pieces){
  const {engine}=this,geometry=mesh._geometry,own=geometry?._vertexArrayObjects,store=mesh._userThinInstanceBuffersStorage?.data,effect=engine._currentEffect,sent=mesh._landSent;if(!own||!store||!effect||!geometry._indexBuffer)return -1;
  const crop=this.crop(this.thins,mesh);
  if(crop.round!==this.turn||sent===undefined||crop.version!==sent||crop.long!==pieces){
   crop.room(pieces);const {at,who}=crop;let n=0;for(let i=0;i<pieces;i++)if(!beside(i,this.wedge)){if(who[n]!==i){who[n]=i;crop.fresh=true;}at[n++]=i;}if(n!==crop.count)crop.fresh=true;
   const again=crop.fresh||crop.version!==sent;let other=false;crop.count=n;crop.round=this.turn;crop.version=sent;crop.long=pieces;crop.fresh=false;
   if(n>0&&again)for(const name of names){
    const from=store[name];let row=crop.rows.get(name),changed=false;if(row===undefined)crop.rows.set(name,row={buffer:null,room:0,data:new Float32Array(0)});if(row.data.length<n*4){row.data=new Float32Array((n+8)*4);changed=true;}
    const {data}=row;for(let i=0,o=0;i<n;i++)for(let j=0,q=at[i]*4;j<4;j++,o++,q++)if(data[o]!==from[q]){data[o]=from[q];changed=true;}if((changed||row.buffer===null)&&crop.fill(row,engine,name,4,n,data))other=true;
   }
   if(other)crop.forget(engine);
  }
  if(crop.count>0)crop.bind(engine,effect,geometry,own);return crop.count;
 }
 dispose(){for(const map of [this.fills,this.inks,this.thins]){for(const crop of map.values())crop.dispose(this.engine);map.clear();}}
}

// What draw-lane.js and Babylon do instead of one draw of the whole list: draw(part,pieces) gives how many places of the list of corners went to the chip.
function drawnBy(mesh,takes,draw){
 const native=mesh._draw;mesh[RUNS]={draw};mesh._draw=function(part,mode,many){if(mode!==0||!takes(many))return native.call(this,part,mode,many);this._internalMeshDataInfo._onBeforeDrawObservable?.notifyObservers(this);draw(part,many|0);return this;};
}
/** A list of thin instances whose rows tell where they stand (stones, rocks): a strip gets only those that reach into it. */
export function rowsByStrip(mesh,names,beside){
 const engine=mesh.getEngine();drawnBy(mesh,many=>!!many&&strip.crops!==null,(part,pieces)=>{
  const n=strip.crops===null?-1:strip.crops.rows(mesh,names,beside,pieces),many=n<0?pieces:n;if(many>0)engine.drawElementsType(0,part.indexStart,part.indexCount,many);return part.indexCount*many;
 });
}
/** A body that lies in stretches one after the other in its list of corners (the bank of the stream): marks: where in the list each begins, rooms: the space each takes (x, y, z from and to). Only those are drawn that are seen, by whoever looks, and in a strip only
 *  those that reach into it; between two of them a gap of one is drawn along. */
export function stretchesSeen(mesh,marks,rooms){
 const scene=mesh.getScene(),engine=scene.getEngine(),sight=new Wedge(true),{length}=marks,from=new Int32Array(length),to=new Int32Array(length);let runs=0,first=-1,last=-1;
 drawnBy(mesh,many=>!many,(part,pieces)=>{
  const wide=engine.getRenderWidth(),a=part.indexStart,b=a+part.indexCount;
  if(sight.aim(scene.getTransformMatrix().m,wide,strip.from*wide,strip.to*wide)||first!==a||last!==b){
   first=a;last=b;runs=0;let gap=0;for(let i=0;i<length-1;i++){const p=Math.max(a,marks[i]),q=Math.min(b,marks[i+1]);if(q<=p)continue;if(sight.outside(rooms,i*6)){gap++;continue;}if(runs>0&&gap<2)to[runs-1]=q;else{from[runs]=p;to[runs++]=q;}gap=0;}
  }
  let sum=0;for(let i=0;i<runs;i++){engine.drawElementsType(0,from[i],to[i]-from[i],pieces);sum+=to[i]-from[i];}return sum;
 });
 return {get runs(){return runs;}};
}
