// The dust the two leaves of the north gate raise when they meet (village-gate.js): low puffs along the sill, out to both sides of
// it, a second and a half long. One mesh, one shader, no texture, nothing allocated while it flies; made when a raid begins.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {reducedMotion} from './accessibility.js';

const LIFE=1.5,PUFFS=22;
// position: the middle of a puff; offset: the corner from it, turned to the eye; way: where it drifts (x along the sill, z off it, how high) and its delay.
const vertexSource=`
precision highp float;attribute vec3 position;attribute vec4 color;attribute vec2 uv;attribute vec3 normal;
uniform mat4 world,view,projection;uniform float age;varying float vAlpha;
void main(void){
 float a=clamp((age-color.w*.18)/(1.-color.w*.18),0.,1.),run=1.-pow(1.-a,2.6);
 vec4 eye=view*world*vec4(position+vec3(normal.x*run,normal.y*run*(1.-.35*a),normal.z*run),1.);
 eye.xy+=uv*(color.x*(.45+.9*run));
 vAlpha=color.y*color.z*smoothstep(0.,.08,a)*(1.-a)*(1.-a);gl_Position=projection*eye;
}`;
const fragmentSource=`
precision mediump float;varying float vAlpha;uniform vec3 tint;
void main(void){gl_FragColor=vec4(tint,vAlpha);}`;

// yaw: which way the sill runs (0: along x); name: whose dust.
export function createGateDust(scene,{x,y,z,half=1.85,yaw=0,name='v04-gate-dust',random=Math.random}){
 const position=[],normal=[],uv=[],color=[],index=[];
 for(let k=0;k<PUFFS;k++){
  const side=k%2?1:-1,px=(random()*2-1)*half,middle=k<4,cx=middle?0:px,size=.42+random()*.36,late=random(),strong=.62+random()*.26,at=position.length/3;
  const way=[(random()-.5)*.7,middle?.9+random()*.9:.18+random()*.4,side*(.5+random()*1.1)];
  for(let c=0;c<9;c++){const a=(c-1)/8*Math.PI*2;position.push(cx,middle?.3+k*.55:.08,side*.12);normal.push(...way);uv.push(c?Math.cos(a):0,c?Math.sin(a)*.72:0);color.push(size,strong,c?0:1,late);if(c)index.push(at,at+c,at+1+c%8);}
 }
 const mesh=new Mesh(name,scene),data=new VertexData();Object.assign(data,{positions:position,normals:normal,uvs:uv,colors:color,indices:index});data.applyToMesh(mesh);
 mesh.position.set(x,y,z);mesh.rotation.y=yaw;mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1.15-half,-.5,-2.6),new Vector3(1.15+half,3.6,2.6)));mesh.isPickable=false;mesh.setEnabled(false);
 const material=new ShaderMaterial(name+'-mat',scene,{vertexSource,fragmentSource},{attributes:['position','color','uv','normal'],uniforms:['world','view','projection','age','tint'],needAlphaBlending:true});
 material.backFaceCulling=false;material.disableDepthWrite=true;material.setFloat('age',0);mesh.material=material;const tint=new Color3(.76,.65,.49);material.setColor3('tint',tint);
 let left=0,ready=false,gone=false;
 prepareModelShaders({meshes:[mesh]},{includeInstanceVariants:false,keepPrograms:false}).then(()=>{ready=!gone;}).catch(()=>{/* the gate shuts without it */});
 return {
  get flying(){return left>0;},
  // light: how bright the hour is, 0..1 (the puffs are unlit).
  raise(light=1){if(!ready||gone||reducedMotion())return;left=LIFE;const l=.28+.72*Math.max(0,Math.min(1,light));tint.set(.76*l,.65*l,.49*l+.05*(1-l));material.setColor3('tint',tint);material.setFloat('age',0);mesh.setEnabled(true);},
  update(dt){if(left<=0)return;left-=dt;if(left<=0){mesh.setEnabled(false);return;}material.setFloat('age',1-left/LIFE);},
  dispose(){if(gone)return;gone=true;left=0;material.dispose();mesh.dispose();},
 };
}
