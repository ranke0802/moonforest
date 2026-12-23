// The first road with the story's own wagon on it (story.js carriage and opening scene), its wagon and horse as boxes: what
// is where and what plays can be read, nothing is drawn. Used by v04-scene-skip and v04-wagon-ride.
import {MeshBuilder,SceneLoader,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';

// Every wagon and horse asked for in this test is a box. fail(kind): the model that does not load.
export function boxModels(t,{fail=()=>false}={}){
 t.mock.method(globalThis,'fetch',async url=>{const path=String(url.pathname??url),kind=path.includes('wagon-horse')?1:/wagon/.test(path)?0:null;if(kind===null)return new Promise(()=>{});return new Response(Uint8Array.of(kind));});
 t.mock.method(SceneLoader,'ImportMeshAsync',async(_filter,_base,bytes,scene)=>{
  // The opening hands the bytes over, a later visit the file's name (owned-model.js).
  const kind=(typeof bytes==='string'?bytes.includes('horse'):bytes[0])?'horse':'wagon';if(fail(kind))throw new Error('offline '+kind);
  return {meshes:[MeshBuilder.CreateBox('imported '+kind,{},scene)],animationGroups:[],transformNodes:[],skeletons:[]};
 });
}
// A villager without a model: where he was put, what he holds, what is laid over his clip.
export function standIn(_scene,key,{id}){
 const v={id,key,position:null,yaw:0,disposed:false,height:1.75,holding:null,over:null,settled:Promise.resolve(),ensureModel:async()=>true,
  place(x,y,z,yaw){v.position={x,y,z};v.yaw=yaw;},roam(){},talk(){},hold(name){v.holding=name;},overlay(fn){v.over=fn;},dispose(){v.disposed=true;}};
 return v;
}
export const wolfOf=()=>{
 const brain={hp:100,maxHp:100,state:'Circle_Watch_R5',time:0,serial:1,mode:'idle',balance:{runSpeed:4.2},gait:null};
 return {active:true,kind:'wolf',brain,actor:{position:new Vector3(-60,0,-10),rotation:new Vector3(0,0,0),computeWorldMatrix(){}},animator:{durations:{},transition(){},update(){}},config:{animations:{}},asset:{transformNodes:[]}};
};
