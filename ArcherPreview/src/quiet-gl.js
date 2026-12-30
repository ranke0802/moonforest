import {WebGLPipelineContext} from '@babylonjs/core/Engines/WebGL/webGLPipelineContext.js';
import {fastSwitch} from './fast-switch.js';

// Graphics calls that change nothing are not made.
//
// Every call goes a long way: from the script to the browser's graphics process, there it is checked once more and handed to the driver, on a second core of
// the phone. In a village frame of 1,115 calls (2026-12-30, the whole game counted in Node) about 200 said what was so already:
// - 83 matrices with the very numbers the program had. Babylon knows a matrix by its number of changes; every house, tree and fence has one of its own, all
//   of them alike (the source of a batch stands at nought). Here the sixteen numbers are compared.
// - After every upload of instances or vertices the engine let go of the buffer (44) and before it of the vertex array (18), and bound the next one at once.
//   In WebGL2 a vertex buffer that is bound belongs to no vertex array, so neither is needed: whoever needs another buffer binds it.
// - Small uploads whose numbers lie in the buffer already: a figure sends its ink and fade for each of its parts in every frame, and they hardly ever change.
// - Before a draw without a vertex array (the boxes that ask what is hidden, some particles) all sixteen places for vertex data were turned off, on or not.
// The state of the graphics chip at every draw is the same: tests/v04-quiet-gl.test.js compares all of it, draw by draw, under random changes.
//
// Written against the inside of Babylon 9.31.0. Lifetime: one for the engine. What is remembered lies on the engine's own program and buffer objects, so a
// lost context, which brings new ones, begins anew. Off: ?fast-calls=0 (or ?fast=0).
let on=fastSwitch('calls',setQuietGL);
export function setQuietGL(value){on=!!value;}
export const quietCalls={matrices:0,uploads:0,places:0};
setQuietGL.counts=quietCalls;

const SENT=Symbol('the numbers that were sent last'),LIES=Symbol('the numbers that lie in this buffer');
// Uploads up to so many numbers are compared before they are sent; a longer one costs less to send than to look through.
const SHORT=256,FLAG=16;

const nativeMatrix=WebGLPipelineContext.prototype.setMatrix;
// The engine's note says "this matrix, this many changes" and is emptied whenever the place is written in another way (setMatrices, setArray ...). Only while
// that note is the one that was written here are the numbers here those in the program.
function setMatrix(name,matrix){
 if(!on)return nativeMatrix.call(this,name,matrix);
 const notes=this._valueCache,note=notes[name],flag=matrix.updateFlag;if(note===flag)return;
 let sent=this[SENT];if(sent===undefined)sent=this[SENT]=Object.create(null);
 const m=matrix.asArray();let old=sent[name];
 if(old===undefined)old=sent[name]=new Float64Array(17);
 else if(note===old[FLAG]){let i=0;while(i<16&&old[i]===m[i])i++;if(i===16){notes[name]=old[FLAG]=flag;quietCalls.matrices++;return;}}
 for(let i=0;i<16;i++)old[i]=m[i];
 nativeMatrix.call(this,name,matrix);old[FLAG]=notes[name]===flag?flag:NaN;
}

export function installQuietGL(engine){
 if(engine?.isWebGPU||!(engine?.webGLVersion>1)||!engine._gl||!engine._currentBoundBuffer||typeof engine.updateDynamicVertexBuffer!=='function')return null;
 if(WebGLPipelineContext.prototype.setMatrix===nativeMatrix)WebGLPipelineContext.prototype.setMatrix=setMatrix;
 const upload=engine.updateDynamicVertexBuffer,letGo=engine.unbindAllAttributes,turnOff=engine.disableAttributeByIndex,forget=engine.wipeCaches;let strange=false;

 engine.updateDynamicVertexBuffer=function(buffer,data,offset,length){
  const step=data?.BYTES_PER_ELEMENT,size=data?.byteLength,from=offset??0;
  if(!on||!buffer||this._vaoRecordInProgress||!(step>0)||length%step>0||length>size&&from>0){if(buffer)buffer[LIES]=undefined;return upload.call(this,buffer,data,offset,length);}
  const whole=length===undefined||length>=size&&from===0,count=whole?data.length:length/step;
  let lies=buffer[LIES];
  if(from===0&&count<=SHORT&&data instanceof Float32Array){
   if(lies===undefined)lies=buffer[LIES]={count:0,numbers:new Float32Array(Math.max(16,count))};
   let own=lies.numbers;
   if(lies.count>=count){let i=0;while(i<count&&own[i]===data[i])i++;if(i===count){quietCalls.uploads++;return;}}
   else if(own.length<count){const more=new Float32Array(Math.min(SHORT,count*2));more.set(own);own=lies.numbers=more;}
   for(let i=0;i<count;i++)own[i]=data[i];if(lies.count<count)lies.count=count;
  }else if(lies!==undefined)lies.count=0;
  const gl=this._gl,target=gl.ARRAY_BUFFER;
  if(this._currentBoundBuffer[target]!==buffer){gl.bindBuffer(target,buffer.underlyingResource);this._currentBoundBuffer[target]=buffer;}
  // The part of a longer list without making a view of it.
  if(whole)gl.bufferSubData(target,from,data);else gl.bufferSubData(target,from,data,0,count);
  this._cachedVertexBuffers=null;
 };

 // Which places are on outside of any vertex array. The engine turns them off in its book also while it records a vertex array, whose places are its own:
 // then the book is wrong, and that is why it turned off all of them, on or not. Here the recording leaves the book alone.
 engine.disableAttributeByIndex=function(at){
  if(on&&this._vaoRecordInProgress){this._gl.disableVertexAttribArray(at);this._currentBufferPointers[at].active=false;return;}
  turnOff.call(this,at);
 };
 engine.unbindAllAttributes=function(){
  if(!on||strange||this._vaoRecordInProgress||!this._mustWipeVertexAttributes)return letGo.call(this);
  this._mustWipeVertexAttributes=false;const most=this._caps.maxVertexAttribs,places=this._vertexAttribArraysEnabled,pointers=this._currentBufferPointers;
  for(let i=0;i<most;i++)if(places[i])turnOff.call(this,i);else{if(pointers[i])pointers[i].active=false;quietCalls.places++;}
 };
 // Somebody else used the context: nothing in the books is believed.
 engine.wipeCaches=function(all){strange=!!all;try{forget.call(this,all);}finally{strange=false;}};
 return {counts:quietCalls,dispose(){for(const name of ['updateDynamicVertexBuffer','disableAttributeByIndex','unbindAllAttributes','wipeCaches'])delete engine[name];}};
}
