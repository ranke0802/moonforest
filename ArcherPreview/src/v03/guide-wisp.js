// The guide light: one small additive billboard and one bounded particle
// system (light dust). Two draw calls, no shadow, no lighting, no picking.
import {ParticleSystem} from '@babylonjs/core/Particles/particleSystem.js';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder.js';
import {Color3,Color4} from '@babylonjs/core/Maths/math.color.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';

function drawGlow(texture){
 const size=64,ctx=texture.getContext();
 if(!ctx)return;
 const gradient=ctx.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
 // A small bright heart in a wide faint halo (0.4): added over lit grass, a broad bright disc burned out to a white blob.
 gradient.addColorStop(0,'rgba(255,250,232,1)');gradient.addColorStop(.11,'rgba(255,238,188,.86)');gradient.addColorStop(.26,'rgba(255,210,126,.34)');gradient.addColorStop(.58,'rgba(255,190,98,.10)');gradient.addColorStop(1,'rgba(255,180,84,0)');
 ctx.clearRect(0,0,size,size);ctx.fillStyle=gradient;ctx.fillRect(0,0,size,size);texture.update(false);
}
function glowTexture(scene){
 const size=64,texture=new DynamicTexture('v03-guide-glow',{width:size,height:size},scene,false);
 drawGlow(texture);texture.hasAlpha=true;return texture;
}
export function createGuideWisp(scene){
 const texture=glowTexture(scene);
 const engine=scene.getEngine?.();
 const restoreObserver=engine?.onContextRestoredObservable?.add(()=>{drawGlow(texture);})??null;
 const material=new StandardMaterial('v03-guide-core',scene);
 material.disableLighting=true;material.emissiveTexture=texture;material.opacityTexture=texture;material.emissiveColor=new Color3(1,.9,.66);material.diffuseColor=Color3.Black();material.specularColor=Color3.Black();
 material.alphaMode=Constants.ALPHA_ADD;material.backFaceCulling=false;material.fogEnabled=false;material.disableDepthWrite=true;
 const core=MeshBuilder.CreatePlane('v03-guide-core',{size:1},scene);
 // Cave fog tests the moving core's world bounds even when it bypasses frustum culling.
 core.material=material;core.billboardMode=7;core.isPickable=false;core.alwaysSelectAsActiveMesh=true;core.setEnabled(false);core.metadata={moonforestGuide:true};
 const emitter=new Vector3(0,-1000,0);
 const dust=new ParticleSystem('v03-guide-dust',180,scene);
 dust.particleTexture=texture;dust.emitter=emitter;dust.blendMode=ParticleSystem.BLENDMODE_ADD;
 dust.minEmitBox=new Vector3(-.07,-.07,-.07);dust.maxEmitBox=new Vector3(.07,.07,.07);
 dust.color1=new Color4(1,.97,.84,1);dust.color2=new Color4(1,.86,.56,.95);dust.colorDead=new Color4(.96,.74,.36,0);
 dust.minSize=.065;dust.maxSize=.22;dust.minLifeTime=.6;dust.maxLifeTime=1.7;
 dust.direction1=new Vector3(-.4,.45,-.4);dust.direction2=new Vector3(.4,.1,.4);dust.minEmitPower=.12;dust.maxEmitPower=.55;
 dust.gravity=new Vector3(0,-.5,0);dust.minAngularSpeed=-2;dust.maxAngularSpeed=2;dust.emitRate=0;dust.updateSpeed=.016;
 let shown=false,dustRunning=false,stopTimer=null;
 return {
  // strength (0..1): the light coming or going (guide-light-mode.js).
  show(x,y,z,time=0,moving=false,strength=1){
   emitter.set(x,y,z);core.position.set(x,y,z);
   // Soften and shrink near the camera (especially in 1st-person view) so the additive
   // guide light never blows out into a screen-filling white glare orb.
   const cam=scene.activeCamera?.globalPosition??scene.activeCamera?.position;
   let nearFade=1;
   if(cam&&Number.isFinite(cam.x)&&Number.isFinite(cam.y)&&Number.isFinite(cam.z)){
    const dist=Math.hypot(x-cam.x,y-cam.y,z-cam.z);
    const t=Math.max(0,Math.min(1,(dist-0.9)/2.7));
    nearFade=0.34+0.66*(t*t*(3-2*t));
   }
   const nightBoost=1+Math.max(0,Math.min(1,scene.metadata?.v03Remaster?.skyNight??0))*.16;
   const pulse=(moving?.56+Math.sin(time*7.2)*.065:.48+Math.sin(time*3.8)*.04)*nearFade*nightBoost;
   core.scaling.setAll(pulse*(.55+.45*strength));
   core.visibility=nearFade*strength;
   const rate=Math.round((moving?78:42)*nearFade*strength);if(dust.emitRate!==rate)dust.emitRate=rate;
   if(stopTimer){clearTimeout(stopTimer);stopTimer=null;}
   if(!dustRunning){dustRunning=true;dust.start();}
   if(!shown){shown=true;core.setEnabled(true);}
  },
  // Stops emitting; dust already in the air fades on its own.
  // Once the airborne dust has faded the system stops updating altogether.
  hide(){if(!shown)return;shown=false;core.setEnabled(false);dust.emitRate=0;stopTimer=setTimeout(()=>{stopTimer=null;if(!shown&&dustRunning){dustRunning=false;dust.stop();}},2000);},
  get visible(){return shown;},
  // Builds the two shaders (core, dust) ahead of first use. They used to be
  // created in the frame the first fight ended: 25-106 ms frames on a phone
  // at the wolf's defeat (performance records, 2026-11-20).
  warm(){try{void material.forceCompilationAsync(core).catch(()=>{});dust.isReady();}catch{/* compiled on first use instead */}},
  dispose(){if(restoreObserver)engine?.onContextRestoredObservable?.remove(restoreObserver);if(stopTimer)clearTimeout(stopTimer);dust.dispose(false);core.dispose(false,false);material.dispose(false,false);texture.dispose();},
 };
}
