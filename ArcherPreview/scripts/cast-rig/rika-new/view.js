// view.js : a small room to look at her files close, without the game round it: the game's own look (cast-direct.js: toon, ink), its three lights, its loaders. For the making only; the build does not know it.
//   await V.load('new'|'raw'|'elena')   raw: the unpacked model with its pictures as they are painted (?raw=/@fs/…/rika.glb), for comparison
//   V.show(who); V.face(who,name); V.lid(who,0..1); V.say(who,'A'|null); V.cam({yaw,pitch,y,dist,fov,x}); V.draw()
import '../../../src/babylon-side-effects.js';
import '../../../src/gltf-loader-minimal.js';
import {Engine} from '@babylonjs/core/Engines/engine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Color3,Color4} from '@babylonjs/core/Maths/math.color.js';
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight.js';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight.js';
import {DIRECT_CAST,PAINTED_LOOK,castSpec,createDirectCastWorld} from '../../../src/v03/cast-direct.js';
import {createLiving} from '../../../src/v03/living-face.js';
import {loadOwnedModel} from '../../../src/v03/owned-model.js';
import {applyPlayerDetail} from '../../../src/player-detail.js';
import {estimateTextureMemory,textureBytes} from '../../../src/texture-memory.js';
import * as files from '../../../src/v03/rika-new/files.js';
import {wearFace} from '../../../src/v03/rika-new/face.js';
const engine=new Engine(document.getElementById('c'),true,{preserveDrawingBuffer:true,stencil:true}),scene=new Scene(engine),ask=new URLSearchParams(location.search);
scene.useRightHandedSystem=true;scene.clearColor=new Color4(.74,.86,.93,1);scene.imageProcessingConfiguration.exposure=1.15;scene.imageProcessingConfiguration.contrast=1.08;engine.getDeltaTime=()=>0;
const ambient=new HemisphericLight('moon-sky',new Vector3(0,1,.3),scene);ambient.intensity=.60;ambient.diffuse=new Color3(.95,.97,1);ambient.groundColor=new Color3(.42,.44,.42);
const key=new DirectionalLight('moon-key',new Vector3(-.4,-1,-.6),scene);key.intensity=.64;key.diffuse=new Color3(1,.97,.90);
const cam=new FreeCamera('cam',new Vector3(0,1.4,1),scene);cam.minZ=.02;cam.maxZ=60;const cast={};
async function body(who){
 const t0=performance.now();let spec,o={};
 // (the dev server hands out json as script, and this browser refuses it for an import that says json: her net is fetched)
 if(who==='elena'){const own=castSpec('apprentice-elena');spec={...own,head2:{...own.head2,faces:{...own.head2.faces,data:async()=>(await fetch('/src/v03/data/faces-elena.json')).json()}}};}
 else{
  await files.openRikaFiles({ahead:false});await files.decoders();const model=who==='raw'?await loadOwnedModel(scene,new URL(ask.get('raw')??'/@fs/home/claude/rika-new/rika.glb',location.href)):await files.loadModel(scene);
  for(const m of new Set(model.meshes.map(x=>x.material).filter(Boolean)))m.name=m.name.replace(/_/g,'-');if(who==='raw')for(const m of model.meshes)if(m.material?.albedoTexture)m.material.albedoTexture.anisotropicFilteringLevel=8;
  let hi=0;for(const m of model.meshes)if(m.getTotalVertices()){const p=m.getVerticesData('position');for(let i=1;i<p.length;i+=3)hi=Math.max(hi,p[i]);}
  spec={id:'moonforest-rika-new',height:hi,size:1.64/hi,look:PAINTED_LOOK,url:'x'};o={load:async()=>model,initializeDecoders:async()=>{}};
 }
 const world=createDirectCastWorld({scene,lighting:null,shadows:null},spec,o),record=await world.add(who),root=record.encounter.actor;
 if(who!=='elena'){record.living??=createLiving({scene,nodes:record.encounter.asset.transformNodes,root,lids:null});await wearFace({scene,record,root});}
 record.living?.lead();record.sampler.sample([{clipId:'Idle_Stand',time:0,weight:1}],0);root.computeWorldMatrix(true);cast[who]={world,record,root,ms:Math.round(performance.now()-t0)};return cast[who].ms;
}
window.V={scene,engine,cast,files,cam3:cam,
 async load(...list){const out={};for(const who of list)out[who]=await body(who);return out;},
 show(who){for(const k in cast)cast[k].root.setEnabled(k===who);},
 detail(who){applyPlayerDetail({meshes:cast[who].record.encounter.asset.meshes},cam,{v03Sharpen:true});},
 face(who,name='neutral'){const s=cast[who].record.living.lids;s.say(null);s.set(name,{blend:0});s.step(1);s.show(0);},
 lid(who,shut){cast[who].record.living.lids.show(shut);},say(who,v){const s=cast[who].record.living.lids;s.say(v,{blend:0});s.step(1);},look(who,v){const s=cast[who].record.living.lids;s.glance(v,{blend:0});s.step(1);},
 // yaw: 0 from the front, 90: her left side; y: height of the middle of the picture; span: metres from its top to its bottom
 cam({yaw=0,pitch=0,y=1.46,span=.34,dist=2.4,x=0,z=.02}={}){const a=yaw*Math.PI/180,b=pitch*Math.PI/180,to=new Vector3(x,y,z);cam.fov=2*Math.atan(span/2/dist);cam.position.copyFromFloats(to.x+Math.sin(a)*Math.cos(b)*dist,to.y+Math.sin(b)*dist,to.z+Math.cos(a)*Math.cos(b)*dist);cam.setTarget(to);},
 async draw(){for(let i=0;i<60;i++){scene.render();if(scene.isReady())break;await new Promise(r=>setTimeout(r,40));}return true;},
 // many small pictures on one: rows of {who, yaw, …cam}, columns of {name:'smile'|'lid:1'|'say:A'|'look:left'}; size: of one; -> a jpeg as a data: address
 async sheet({rows,cols,size=300,q=.92}){
  const c=document.createElement('canvas');c.width=cols.length*size;c.height=rows.length*size;const g=c.getContext('2d');engine.setSize(size,size);
  for(let r=0;r<rows.length;r++){const {who,...view}=rows[r];V.show(who);V.cam(view);for(let k=0;k<cols.length;k++){const [kind,value]=cols[k].includes(':')?cols[k].split(':'):['face',cols[k]];V.face(who,kind==='face'?value:view.mood??'neutral');V.look(who,null);if(kind==='lid')V.lid(who,+value);if(kind==='say')V.say(who,value);if(kind==='look')V.look(who,value);await V.draw();g.drawImage(engine.getRenderingCanvas(),k*size,r*size,size,size);if(!r){g.font='16px sans-serif';g.fillStyle='#802';g.fillText(cols[k],k*size+6,18);}V.face(who,'neutral');}}
  return c.toDataURL('image/jpeg',q);
 },
 numbers(who){const a=cast[who].record.encounter.asset,seen=new Set(),rows=[];for(const m of a.meshes){const t=m.material?.albedoTexture?.getInternalTexture();if(t&&!seen.has(t)){seen.add(t);rows.push([m.material.name,t.width+'x'+t.height,'format',t.format,Math.round(textureBytes(t))]);}}const f=cast[who].record.living?.lids?.paint?.albedoTexture?.getInternalTexture();if(f)rows.push(['faces',f.width+'x'+f.height,'format',f.format,Math.round(textureBytes(f))]);return {ms:cast[who].ms,pictures:rows,meshes:a.meshes.filter(m=>m.getTotalVertices()).map(m=>[m.name,m.getTotalVertices(),m.getTotalIndices()/3,m.isVisible,m.metadata?.moonforestOutline===true])};},
};
document.documentElement.dataset.ready='1';
