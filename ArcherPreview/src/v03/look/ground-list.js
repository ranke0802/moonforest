// A list of small things that the graphics chip draws, in a picture of whole numbers (new look of the land, 2026-12-30): four blades of grass, one flower (ground-pick.js, ground-bloom.js). One number says which; the vertex program reads it and knows
// the rest. So anything from the first to the last of them can be chosen by itself, and still it is one draw: a mesh is a piece of so many places of the list, drawn once for every piece that has something in it.
//
// While one strip of the kept land is drawn (kept-strip.js), only the pieces that reach into it are sent: the list stands in the order of the strips then, those that lie in the first strip alone, in the first and the second, in all, in the second
// alone, in the second and the third, in the third (trees-draw.js Rows has the same).
// Lifetime: with whoever made it; dispose() of the meshes and of the picture is his.
import {Buffer} from '@babylonjs/core/Buffers/buffer.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import {RUNS} from '../../ground-squares.js';
import {strip} from './kept-strip.js';
import {groundLayOn,groundLayStats} from './ground-lay-fast.js';

/** places in a row of the picture, and a place that is nothing */
export const ROW=1024,NOTHING=0xffffffff;
const PLACE=Uint8Array.from([2,0,3,1,5,2,4,2]),SECTIONS=6;let spare=new Uint32Array(0);const first=new Int32Array(SECTIONS+1),run=new Int32Array(4);
export class List{
 /** numbers: the whole picture, side: in which strips each lies (one bit for each); row, rows: which rows of it are this list's; piece: places in a piece */
 constructor(numbers,side,row,rows,piece){this.numbers=numbers;this.at=row*ROW;this.room=rows*ROW;this.side=side.subarray(this.at,this.at+this.room);this.row=row;this.piece=piece;this.n=0;this.pieces=0;this.cut=0;this.begins=new Int32Array(SECTIONS+1);}
 /** Closes the list: its last piece is filled up with nothing. cut: for how many strips it is put in order (0: none). */
 close(cut=0){
  const {numbers,at,piece,begins,side,n}=this;this.cut=0;
  if(cut){
   if(spare.length<n)spare=new Uint32Array(this.room);first.fill(0);for(let i=0;i<n;i++)first[PLACE[side[i]]+1]++;
   // (every part of the order begins with a piece of its own)
   begins[0]=0;for(let k=0;k<SECTIONS;k++)begins[k+1]=begins[k]+Math.ceil(first[k+1]/piece);
   if(begins[SECTIONS]*piece<=this.room){
    for(let i=0;i<n;i++)spare[i]=numbers[at+i];numbers.fill(NOTHING,at,at+begins[SECTIONS]*piece);for(let k=0;k<SECTIONS;k++)first[k]=begins[k]*piece;for(let i=0;i<n;i++)numbers[at+first[PLACE[side[i]]]++]=spare[i];this.cut=cut;this.pieces=begins[SECTIONS];return;
   }
  }
  this.pieces=Math.ceil(n/piece);numbers.fill(NOTHING,at+n,at+this.pieces*piece);
 }
 /** From which pieces strip `one` of `many` is drawn: out: from, how many, and a second run. */
 runs(one,many,out){
  const b=this.begins;out[0]=0;out[1]=this.pieces;out[2]=out[3]=0;if(this.cut!==many||one>=many)return out;
  if(one===0)out[1]=b[3];else if(one===1){out[0]=b[1];out[1]=b[5]-b[1];}else{out[0]=b[2];out[1]=b[3]-b[2];out[2]=b[4];out[3]=b[6]-b[4];if(b[4]-b[3]<2){out[1]=b[6]-b[2];out[2]=out[3]=0;}}
  return out;
 }
}
/** Lists one under the other in one picture. rooms: rows of each, pieces: places in a piece of each. */
export function makeLists(rooms,pieces){const rows=rooms.reduce((s,r)=>s+r,0),numbers=new Uint32Array(rows*ROW).fill(NOTHING),side=new Uint8Array(rows*ROW);let row=0;return {rows,numbers,lists:rooms.map((r,k)=>{const list=new List(numbers,side,row,r,pieces[k]);row+=r;return list;})};}
export function listPicture(scene,{numbers,rows},name){const t=new RawTexture(numbers,ROW,rows,Constants.TEXTUREFORMAT_RED_INTEGER,scene,false,false,Texture.NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_UNSIGNED_INTEGER);t.name=name;t.wrapU=t.wrapV=Texture.CLAMP_ADDRESSMODE;return t;}
/** The mesh of a list. corners: numbers for every corner of one piece, as `kinds` [[name, how many]] tell; index: its triangles. tell(many): somebody draws the land in so many strips. aFrom in the program: the place where the piece begins. */
export function listMesh({scene,engine,name,list,kinds,corners,index,material,tell}){
 const each=kinds.reduce((s,k)=>s+k[1],0),mesh=new Mesh(name,scene),buffer=new Buffer(engine,corners,false,each),room=list.room/list.piece,still=new Float32Array(room*16),begins=new Float32Array(room);
 for(let k=0;k<room;k++){still[k*16]=still[k*16+5]=still[k*16+10]=still[k*16+15]=1;begins[k]=list.at+k*list.piece;}
 let at=0;for(const [kind,size] of kinds){mesh.setVerticesBuffer(buffer.createVertexBuffer(kind,at,size,each));at+=size;}mesh.setIndices(index,corners.length/each);mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;mesh.freezeWorldMatrix();
 mesh.thinInstanceSetBuffer('matrix',still,16,true);mesh.thinInstanceSetBuffer('aFrom',begins,1,true);mesh.thinInstanceCount=0;mesh.setEnabled(false);
 // What the lane (draw-lane.js) and Babylon do instead of one draw of all pieces.
 const native=mesh._draw,part={mesh,buffer,list,triangles:index.length/3,sent:0};
 const begin=from=>{const gl=engine._gl,own=mesh.getVertexBuffer('aFrom').getBuffer(),place=engine._currentEffect.getAttributeLocationByName('aFrom');gl.bindBuffer(gl.ARRAY_BUFFER,own.underlyingResource);engine._currentBoundBuffer[gl.ARRAY_BUFFER]=own;if(place>=0)gl.vertexAttribPointer(place,1,gl.FLOAT,false,4,from*4);};
 const draw=(sub,pieces)=>{
  run[0]=0;run[1]=pieces;run[2]=run[3]=0;if((strip.from!==0||strip.to!==1)&&pieces===list.pieces){const many=Math.round(1/(strip.to-strip.from));tell(many);if(typeof engine._gl?.vertexAttribPointer==='function')list.runs(Math.round(strip.from*many),many,run);}
  let sent=0,moved=false;for(let i=0;i<4;i+=2){const n=run[i+1];if(n<=0)continue;if(run[i]>0||moved){begin(run[i]);moved=true;}engine.drawElementsType(0,sub.indexStart,sub.indexCount,n);sent+=n;}if(moved)begin(0);part.sent=sent;return sub.indexCount*sent;
 };
 mesh[RUNS]={draw};mesh._draw=function(sub,mode,many){if(mode!==0||!many||strip.from===0&&strip.to===1)return native.call(this,sub,mode,many);this._internalMeshDataInfo._onBeforeDrawObservable?.notifyObservers(this);draw(sub,many);return this;};
 /** The list is closed: as many pieces as it has, and its rows into the picture. */
 let prevRows=-1,prevRes=null,prevCopy=null;
 part.send=picture=>{
  const n=list.pieces,rows=Math.ceil(n*list.piece/ROW);
  mesh.thinInstanceCount=n;if(mesh.isEnabled(false)!==n>0)mesh.setEnabled(n>0);
  if(!n||!picture._texture||!engine._gl)return;
  const view=views[rows]??=list.numbers.subarray(list.at,list.at+rows*ROW);
  const res=picture._texture._hardwareTexture?.underlyingResource??null;
  if(groundLayOn()&&res&&res===prevRes&&prevRows===rows&&prevCopy&&prevCopy.length>=view.length){
   let i=0;const len=view.length;while(i<len&&prevCopy[i]===view[i])i++;
   if(i===len){groundLayStats.texSkips++;return;}
  }
  engine.updateTextureData(picture._texture,view,0,list.row,ROW,rows);
  if(groundLayOn()){
   groundLayStats.texUploads++;
   if(res){if(!prevCopy||prevCopy.length<view.length)prevCopy=new Uint32Array(view.length);prevCopy.set(view);prevRows=rows;prevRes=res;}
   else{prevRows=-1;prevRes=null;}
  }else{
   prevRows=-1;prevRes=null;
  }
 };const views=[];   // (one for every number of rows, made when it is first needed)
 return part;
}
/** For how many strips of the kept land the lists are put in order: told at every draw of one; when nobody draws strips any more, near ones first again. changed(): they have to be made anew. */
export function stripCount(changed,wait=40){let cut=0,idle=0;return {get cut(){return cut;},tell(many){idle=0;const to=many>1&&many<4?many:0;if(cut!==to){cut=to;changed();}},step(){if(cut!==0&&++idle>wait){cut=0;changed();}}};}
