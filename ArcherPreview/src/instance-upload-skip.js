import {Mesh} from '@babylonjs/core';

// Babylon packs an instanced mesh's matrices and attributes for every pass and
// sends them to the graphics chip every frame, though houses, fences and trees
// stand where they stood. Here a buffer remembers what it was last given and
// an equal list is not sent again. What is drawn is the same bytes; only the
// sending is left out. Switch: ?instskip=0.
const kept=Symbol('last sent');
const nativeUpdate=Mesh.prototype._updateInstancedBuffers;
export const instanceUploads={sent:0,same:0};
// Instances in the draw under way: what lies behind them in the shared list
// belongs to another pass and is not compared.
let drawn=0;
let on=true;
if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('instskip')==='0')on=false;
export function setInstanceUploadSkip(value){on=!!value;}

function keep(buffer){
 if(!buffer||buffer[kept])return;
 const native=buffer.updateDirectly,last=buffer[kept]={gpu:null,copy:null,count:0};
 buffer.updateDirectly=function(data,offset,vertexCount,useBytes=false){
  // Only whole lists of floats from the start; anything else is sent as ever.
  if(!on||offset!==0||useBytes||!(data instanceof Float32Array)||!this.getBuffer()){last.gpu=null;return native.call(this,data,offset,vertexCount,useBytes);}
  const count=Math.min(data.length,drawn*this.byteStride/4),copy=last.copy;
  // A lost and restored context gives the buffer a new, empty store.
  if(last.gpu===this.getBuffer()&&count<=last.count){
   let i=0;while(i<count&&copy[i]===data[i])i++;
   if(i===count){instanceUploads.same++;return;}
  }
  native.call(this,data,offset,vertexCount,useBytes);instanceUploads.sent++;
  if(!copy||copy.length<count)last.copy=new Float32Array(count);
  const to=last.copy;for(let i=0;i<count;i++)to[i]=data[i];
  last.gpu=this.getBuffer();last.count=count;
 };
}

export function skipSameInstanceUploads(mesh){
 if(!nativeUpdate||mesh._updateInstancedBuffers!==nativeUpdate)return;
 mesh._updateInstancedBuffers=function(subMesh,batch,size,engine,fillMode,effect){
  drawn=(batch.visibleInstances[subMesh._id]?.length??0)+(batch.renderSelf[subMesh._id]?1:0);
  nativeUpdate.call(this,subMesh,batch,size,engine,fillMode,effect);
  keep(batch.parent.instancesBuffer);
  const own=this._userInstancedBuffersStorage;if(!own)return;
  const pass=this._instanceDataStorage.useMonoDataStorageRenderPass?own.vertexBuffers:own.renderPasses?.[engine.currentRenderPassId];
  // world0..3 are four views of the matrix buffer; it is already kept.
  for(const kind in own.strides){const view=pass?.[kind];if(view)keep(view._buffer);}
 };
}
