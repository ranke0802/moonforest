// Cast studio: the game's own look (cast-direct.js: toon, ink, cloth) on a model file, without the game round it.
import '@repo/src/babylon-side-effects.js';
import {Engine} from '@babylonjs/core/Engines/engine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector3,Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {Color4,Color3} from '@babylonjs/core/Maths/math.color.js';
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight.js';
import {DIRECT_CAST,createDirectCastWorld} from '@repo/src/v03/cast-direct.js';
const canvas=document.getElementById('c'),engine=new Engine(canvas,true,{preserveDrawingBuffer:true,stencil:true}),scene=new Scene(engine);
scene.useRightHandedSystem=true;scene.clearColor=new Color4(.957,.941,.945,1);
let hold=false;const beat=engine.getDeltaTime.bind(engine);engine.getDeltaTime=()=>hold?0:beat();
const cam=new FreeCamera('cam',new Vector3(0,1,8),scene);const sun=new HemisphericLight('h',new Vector3(0,1,0),scene);sun.intensity=1;sun.groundColor=new Color3(.6,.6,.6);
const SPEC={elena:'apprentice-elena',joachim:'joachim',halian:'chief-son'},cast={};
window.studio={
 async load(who,url){cast[who]?.world.remove();const world=createDirectCastWorld({scene,lighting:null,shadows:null},{...DIRECT_CAST[SPEC[who]],url:new URL(url,location.href)});const record=await world.add(who);cast[who]={world,record};record.encounter.actor.setEnabled(false);return Object.keys(record.entry.geometry.clipDurations);},
 async shot(o){
  const {record}=cast[o.who],root=record.encounter.actor;for(const k in cast)cast[k].record.encounter.actor.setEnabled(k===o.who);
  const yaw=(o.yaw??0)*Math.PI/180;root.position.setAll(0);root.rotationQuaternion.copyFromFloats(0,Math.sin(yaw/2),0,Math.cos(yaw/2));
  record.sampler.sample([{clipId:o.clip??'Idle_Stand',time:o.time??0,weight:1}],0);root.computeWorldMatrix(true);
  const d=o.dist??8,H=o.span??1.8,y=o.y??.83;cam.position.copyFromFloats(o.dx??0,y+(o.up??0),d);cam.setTarget(new Vector3(o.dx??0,y,0));cam.fov=2*Math.atan(H/2/d);cam.minZ=.5;cam.maxZ=60;
  // pace: she has been running for two seconds and a half at so many metres a second (the cloth and the plait are where they would be)
  if(o.pace!=null){
   const T=record.entry.geometry.clipDurations[o.clip]??1,end=(o.time??0)+T*Math.ceil(2.5/T)+(o.at??0),h=1/60,go=new Vector3(Math.sin(yaw),0,Math.cos(yaw));hold=true;if(!o.keep)record.cloth?.rest();
   for(let t=o.keep?end-1/(o.fps??30)+h:end-2.5;t<=end+1e-6;t+=h){record.sampler.sample([{clipId:o.clip,time:((t%T)+T)%T,weight:1}],0);root.position.copyFrom(go).scaleInPlace((t-end+(o.at??0))*o.pace);root.computeWorldMatrix(true);record.cloth?.update(h);}
  }else hold=false;
  if(!hold)for(let i=0;i<(o.frames??3);i++){scene.render();record.cloth?.arms?.update(9);record.cloth?.skirt?.rest();record.cloth?.skirt?.update(9);}
  if(o.at){cam.position.addInPlace(root.position);cam.setTarget(new Vector3(o.dx??0,y,0).add(root.position));}
  for(let i=0;i<100&&!scene.isReady();i++){await new Promise(r=>setTimeout(r,50));scene.render();}
  scene.render();window.studio.ends=record.cloth?.braid?.ends?.();return canvas.toDataURL('image/jpeg',o.q??.93);
 },
 // a film: frames of a clip as it is played, moving at `pace` with the camera beside her
 async film(o){const out=[],n=Math.round((o.seconds??2)*(o.fps??30));for(let i=0;i<n;i++)out.push(await this.shot({...o,time:undefined,at:i/(o.fps??30),keep:i>0,q:.86}));return out;},
 scene,engine,cast,Matrix
};
document.documentElement.dataset.ready='1';
