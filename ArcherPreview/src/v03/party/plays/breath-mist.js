// Somebody's breath in the cold (plays/act4b-road.js, act4b-vigil.js): small soft clouds before the mouth that open, thin out and are gone. One draw, 12 triangles, only while one of them is in the air; nothing is made
// per frame. createBreath(scene) → {ready, puff(head, yaw, time), update(time), draw(), dispose()}; null where there is nothing to draw on.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';

const CARDS=8,LIVES=1.7,ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
const VS=`precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform vec3 eye;uniform vec4 puffs[${CARDS}];uniform float mists[${CARDS}];varying vec3 vQ;
void main(){int i=int(position.z+.5);vec4 a=puffs[i];vec3 to=normalize(eye-a.xyz),side=normalize(cross(vec3(0.,1.,0.),to)+vec3(1e-5)),up=cross(to,side);vQ=vec3(position.xy,mists[i]);gl_Position=viewProjection*vec4(a.xyz+(side*position.x+up*position.y*.82)*a.w,1.);}`;
const FS=`precision highp float;varying vec3 vQ;void main(){float d=dot(vQ.xy,vQ.xy),k=max(0.,1.-d);k=k*k*(3.-2.*k)*vQ.z;if(k<.004)discard;gl_FragColor=vec4(vec3(.86,.89,.97)*k,k);}`;
export function createBreath(scene,name='v04-breath'){
 if(!scene?.getEngine)return null;
 const spot=new Float32Array(CARDS*4),mist=new Float32Array(CARDS),birth=new Float32Array(CARDS).fill(-9),from=new Float32Array(CARDS*3),goes=new Float32Array(CARDS*3),none=new Vector3(),P=[],I=[];let puffed=0,time=0,gone=false;
 for(let i=0;i<CARDS;i++){for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])P.push(x,y,i);I.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);}
 const air=new ShaderMaterial(name,scene,{vertexSource:VS,fragmentSource:FS},{attributes:['position'],uniforms:['viewProjection','eye','puffs','mists'],needAlphaBlending:true});air.alphaMode=Constants.ALPHA_PREMULTIPLIED;air.disableDepthWrite=true;air.backFaceCulling=false;
 const mesh=new Mesh(name,scene),data=new VertexData();data.positions=P;data.indices=I;data.applyToMesh(mesh);mesh.material=air;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.metadata={scenery:true};mesh.setEnabled(false);
 air.setArray4('puffs',spot);air.setFloats('mists',mist);air.setVector3('eye',none);
 return {
  mesh,ready:air.forceCompilationAsync(mesh).catch(()=>{}),
  /** One breath out of the mouth of a head (its middle, as the director has it), which looks along yaw. */
  puff(head,yaw,now){
   const s=Math.sin(yaw),c=Math.cos(yaw),x=head.x+s*.10,y=head.y-.105,z=head.z+c*.10;
   for(let k=0;k<2;k++){const i=puffed%CARDS;puffed++;birth[i]=now+k*.05;from[i*3]=x;from[i*3+1]=y;from[i*3+2]=z;goes[i*3]=s*(.34+.10*k)+c*(k?.05:-.04);goes[i*3+1]=-.035+.05*k;goes[i*3+2]=c*(.34+.10*k)-s*(k?.05:-.04);}
  },
  update(now){time=now;},
  draw(){
   if(gone)return;let any=false;
   for(let i=0;i<CARDS;i++){
    const t=time-birth[i],k=t/LIVES;if(t<0||k>=1){mist[i]=0;continue;}any=true;const run=(1-Math.exp(-2.6*t))/2.6;
    spot[i*4]=from[i*3]+goes[i*3]*run;spot[i*4+1]=from[i*3+1]+goes[i*3+1]*run+.040*t*t;spot[i*4+2]=from[i*3+2]+goes[i*3+2]*run;spot[i*4+3]=.014+.095*Math.sqrt(t);mist[i]=.44*Math.min(1,k/.10)*(1-ease((k-.2)/.8));
   }
   if(mesh.isEnabled(false)!==any)mesh.setEnabled(any);if(any){air.setArray4('puffs',spot);air.setFloats('mists',mist);const eye=scene.activeCamera?.globalPosition;if(eye)air.setVector3('eye',eye);}
  },
  get seen(){return !gone&&mesh.isEnabled(false);},
  dispose(){if(gone)return;gone=true;mesh.dispose();air.dispose();},
 };
}
