// The night Joachim falls (E30): "끝이 안 보여요!" (user 2026-12-26). Five foes at a time is what a phone carries, so the rest of them are
// torches in the dark up the north road, coming down it and never arriving, and throats further off. One additive mesh of a few quads in one
// draw call: no light, no shadow, nothing to walk into or to strike. Map-scoped: made for the steps that name it (step.horde), gone after them.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';

// near, far: metres up the road (z) between which they come; wide: to either side of it; pace: metres a second; high: of the flame over
// the ground; size: of its glow. fade: metres over which one appears far off and is lost again before the gate's own ground.
export const HORDE=Object.freeze({count:22,near:71,far:108,wide:13,pace:.55,high:[1.7,2.3],size:[1.1,1.7],fade:7,rise:2.5,voice:[1.1,2.8]});
// Where each of them is after t seconds (tests). seed: 0..1, its own.
export function hordeAt(i,t,out,spec=HORDE){
 const a=Math.sin(i*12.9898)*43758.5453,b=Math.sin(i*78.233)*12543.123,r=a-Math.floor(a),q=b-Math.floor(b),length=spec.far-spec.near,along=((i+.5)/spec.count*length+t*spec.pace*(.8+.4*r))%length;
 out.z=spec.far-along;out.x=(q*2-1)*spec.wide+Math.sin(t*.6+i)*.35;out.high=spec.high[0]+(spec.high[1]-spec.high[0])*r+Math.sin(t*5.1+i*2.3)*.05;
 out.size=(spec.size[0]+(spec.size[1]-spec.size[0])*q)*(1+Math.sin(t*9+i*1.7)*.08+Math.sin(t*23+i)*.05);
 out.shine=Math.max(0,Math.min(1,along/spec.fade,(length-along)/spec.fade));return out;
}
function paint(texture){
 const size=64,ctx=texture.getContext();if(!ctx)return;const g=ctx.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
 g.addColorStop(0,'rgba(255,214,140,1)');g.addColorStop(.12,'rgba(255,140,48,.9)');g.addColorStop(.4,'rgba(226,72,18,.3)');g.addColorStop(1,'rgba(200,60,16,0)');
 ctx.clearRect(0,0,size,size);ctx.fillStyle=g;ctx.fillRect(0,0,size,size);texture.update(false);
}
export function createHordeLights({scene,ground=()=>0,sound=()=>{},random=Math.random}){
 const texture=new DynamicTexture('v04-horde-glow',{width:64,height:64},scene,false);paint(texture);texture.hasAlpha=true;
 const engine=scene.getEngine?.(),restored=engine?.onContextRestoredObservable?.add(()=>paint(texture))??null;
 const material=new StandardMaterial('v04-horde-light',scene);material.disableLighting=true; /* its colour is the picture alone: a colour added to it burns white */material.emissiveTexture=texture;material.opacityTexture=texture;material.emissiveColor=Color3.Black();
 material.diffuseColor=Color3.Black();material.specularColor=Color3.Black();material.alphaMode=Constants.ALPHA_ADD;material.backFaceCulling=false;material.fogEnabled=false;material.disableDepthWrite=true;
 const mesh=new Mesh('v04-horde-lights',scene),data=new VertexData();data.positions=[-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0];data.uvs=[0,0,1,0,1,1,0,1];data.indices=[0,1,2,0,2,3];data.applyToMesh(mesh);
 mesh.material=material;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.receiveShadows=false;mesh.metadata={scenery:true};
 const matrices=new Float32Array(HORDE.count*16),heights=new Float32Array(HORDE.count),at={x:0,z:0,high:0,size:0,shine:0},from={x:0,y:0,z:0};
 mesh.thinInstanceSetBuffer('matrix',matrices,16,false);
 let time=0,looked=0,voice=.8,strength=0,disposed=false;
 function update(dt){
  if(disposed)return;time+=dt;strength=Math.min(1,strength+dt/HORDE.rise);
  const camera=scene.activeCamera,eye=camera?.globalPosition??camera?.position;
  // The ground under one of them a frame: they are slow, and it is a look into the height field.
  hordeAt(looked,time,at);const y=ground(at.x,at.z);heights[looked]=Number.isFinite(y)?y:heights[looked];if(looked<HORDE.count-1||time>.5)looked=(looked+1)%HORDE.count;
  for(let i=0;i<HORDE.count;i++){
   hordeAt(i,time,at);const o=i*16,s=at.size*at.shine*strength,yaw=eye?Math.atan2(at.x-eye.x,at.z-eye.z):0,c=Math.cos(yaw)*s,n=Math.sin(yaw)*s;
   matrices[o]=c;matrices[o+2]=-n;matrices[o+5]=s;matrices[o+8]=n;matrices[o+10]=c;matrices[o+12]=at.x;matrices[o+13]=heights[i]+at.high;matrices[o+14]=at.z;matrices[o+15]=1;
  }
  mesh.thinInstanceBufferUpdated('matrix');
  if((voice-=dt)<=0){voice=HORDE.voice[0]+random()*(HORDE.voice[1]-HORDE.voice[0]);from.x=(random()*2-1)*HORDE.wide;from.y=1.4;from.z=HORDE.near+4+random()*14;sound('goblin_attack',{position:from,volume:.55,rate:.74+random()*.2});}
 }
 for(let i=0;i<HORDE.count;i++){hordeAt(i,0,at);const y=ground(at.x,at.z);heights[i]=Number.isFinite(y)?y:0;}
 return {mesh,update,get strength(){return strength;},
  dispose(){if(disposed)return;disposed=true;if(restored)engine.onContextRestoredObservable.remove(restored);mesh.dispose();material.dispose();texture.dispose();}};
}
