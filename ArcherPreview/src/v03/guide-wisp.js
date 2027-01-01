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
 const size=128,half=size/2,ctx=texture.getContext();
 if(!ctx)return;
 ctx.clearRect(0,0,size,size);
 // Deep warm amber-gold spirit light with distinct colour gradient (never a flat white ball at night or over snow).
 const halo=ctx.createRadialGradient(half,half,0,half,half,half);
 halo.addColorStop(0,'rgba(255,222,126,.96)');
 halo.addColorStop(.11,'rgba(255,194,74,.90)');
 halo.addColorStop(.26,'rgba(244,152,36,.62)');
 halo.addColorStop(.50,'rgba(218,116,20,.24)');
 halo.addColorStop(.78,'rgba(186,92,14,.06)');
 halo.addColorStop(1,'rgba(170,80,10,0)');
 ctx.fillStyle=halo;ctx.fillRect(0,0,size,size);
 // Delicate 4-point warm gold star flare so the wisp reads as a lantern-spirit spark even against pitch-dark winter night.
 if(typeof ctx.save==='function'&&typeof ctx.translate==='function'&&typeof ctx.scale==='function'){
  const drawRay=(sx,sy)=>{
   ctx.save();ctx.translate(half,half);ctx.scale(sx,sy);
   const r=ctx.createRadialGradient(0,0,0,0,0,half*.85);
   r.addColorStop(0,'rgba(255,236,164,.72)');
   r.addColorStop(.28,'rgba(255,190,68,.38)');
   r.addColorStop(1,'rgba(235,140,26,0)');
   ctx.fillStyle=r;ctx.fillRect(-half,-half,size,size);ctx.restore();
  };
  drawRay(1,.13);drawRay(.13,1);
 }
 texture.update(false);
}
function glowTexture(scene){
 const size=128,texture=new DynamicTexture('v03-guide-glow',{width:size,height:size},scene,false);
 drawGlow(texture);texture.hasAlpha=true;return texture;
}
export function createGuideWisp(scene){
 const texture=glowTexture(scene);
 const engine=scene.getEngine?.();
 const restoreObserver=engine?.onContextRestoredObservable?.add(()=>{drawGlow(texture);})??null;
 const material=new StandardMaterial('v03-guide-core',scene);
 // IMPORTANT: Babylon StandardMaterial ADDS emissiveColor + emissiveTexture (default.fragment.fx: emissiveColor += texture).
 // Keep emissiveColor at Black so the rich golden-amber gradient in emissiveTexture never sums above 1.0 and clips to a white ball!
 material.disableLighting=true;material.emissiveTexture=texture;material.opacityTexture=texture;material.emissiveColor=Color3.Black();material.diffuseColor=Color3.Black();material.specularColor=Color3.Black();
 material.alphaMode=Constants.ALPHA_COMBINE;material.backFaceCulling=false;material.fogEnabled=false;material.disableDepthWrite=true;
 const core=MeshBuilder.CreatePlane('v03-guide-core',{size:1},scene);
 // Cave fog tests the moving core's world bounds even when it bypasses frustum culling.
 core.material=material;core.billboardMode=7;core.isPickable=false;core.alwaysSelectAsActiveMesh=true;core.setEnabled(false);core.metadata={moonforestGuide:true};
 const emitter=new Vector3(0,-1000,0);
 const dust=new ParticleSystem('v03-guide-dust',96,scene);
 dust.particleTexture=texture;dust.emitter=emitter;dust.blendMode=ParticleSystem.BLENDMODE_STANDARD;
 dust.minEmitBox=new Vector3(-.08,-.08,-.08);dust.maxEmitBox=new Vector3(.08,.08,.08);
 dust.color1=new Color4(1,.82,.38,.78);dust.color2=new Color4(.94,.62,.18,.52);dust.colorDead=new Color4(.84,.46,.10,0);
 dust.minSize=.024;dust.maxSize=.068;dust.minLifeTime=.45;dust.maxLifeTime=1.05;
 dust.direction1=new Vector3(-.36,.38,-.36);dust.direction2=new Vector3(.36,.08,.36);dust.minEmitPower=.12;dust.maxEmitPower=.42;
 dust.gravity=new Vector3(0,-.32,0);dust.minAngularSpeed=-2;dust.maxAngularSpeed=2;dust.emitRate=0;dust.updateSpeed=.016;
 let shown=false,dustRunning=false,stopTimer=null,lastBox=1;
 return {
  // strength (0..1): the light coming or going (guide-light-mode.js).
  show(x,y,z,time=0,moving=false,strength=1){
   emitter.set(x,y,z);core.position.set(x,y,z);
   // Scale proportionally when keepOnScreen() pulls the wisp close to the camera so its
   // screen footprint stays a small, clear golden orb instead of ballooning across the view.
   const cam=scene.activeCamera?.globalPosition??scene.activeCamera?.position;
   let distScale=1,nearFade=1;
   if(cam&&Number.isFinite(cam.x)&&Number.isFinite(cam.y)&&Number.isFinite(cam.z)){
    const dist=Math.hypot(x-cam.x,y-cam.y,z-cam.z);
    distScale=Math.max(.26,Math.min(1,dist/6.2));
    const t=Math.max(0,Math.min(1,(dist-0.8)/2.2));
    nearFade=.68+.32*(t*t*(3-2*t));
   }
   const nightT=Math.max(0,Math.min(1,scene.metadata?.v03Remaster?.skyNight??0));
   const nightScale=1-nightT*.08;
   const pulse=(moving?.37+Math.sin(time*7.2)*.032:.33+Math.sin(time*3.8)*.022)*distScale*nightScale;
   core.scaling.setAll(pulse*(.65+.35*strength));
   core.visibility=(.94-nightT*.06)*nearFade*strength;
   if(Math.abs(distScale-lastBox)>.04){
    lastBox=distScale;
    const b=.085*distScale;
    dust.minEmitBox.set(-b,-b,-b);dust.maxEmitBox.set(b,b,b);
    dust.minSize=.026*distScale;dust.maxSize=.076*distScale;
   }
   const rate=Math.round((moving?22:12)*(.6+.4*distScale)*strength);if(dust.emitRate!==rate)dust.emitRate=rate;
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
