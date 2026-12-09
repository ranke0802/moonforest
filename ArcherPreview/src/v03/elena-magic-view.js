import {Mesh,ShaderMaterial,VertexData} from '@babylonjs/core';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {bindCaveFogMaterial} from '../cave-fog-binding.js';

const TAU=Math.PI*2;
const vertex=`
precision highp float;
attribute vec3 position;
attribute vec4 color;
uniform mat4 world,worldViewProjection;
uniform float age,style;
varying vec4 tint;
varying vec3 worldPoint;
void main(){
  vec3 p=position;
  if(style==1.0 && p.y>0.05){
    float wave=sin(age*2.1+p.x*6.0+p.z*4.0);
    p.x+=0.045*wave; p.y+=0.1*wave;
  }
  if(style==2.0) p.y*=0.93+0.07*sin(age*8.0+p.x*6.0+p.z*7.0);
  tint=color;worldPoint=(world*vec4(p,1.0)).xyz;
  gl_Position=worldViewProjection*vec4(p,1.0);
}`;
const fragment=`
precision highp float;
varying vec4 tint;
varying vec3 worldPoint;
uniform float opacity;
${CAVE_FOG_GLSL}
void main(){if(caveFogHidesInk(worldPoint)) discard;gl_FragColor=vec4(tint.rgb,tint.a*opacity);}
`;

// All geometry is uploaded during hidden preparation. One draw per visible spell,
// including all fingers of all hands; only transforms and shader uniforms animate.
function geometry(){
  const positions=[],colors=[],indices=[];
  function vertex(x,y,z,rgba){positions.push(x,y,z);colors.push(...rgba);return positions.length/3-1;}
  function tube(a,b,ra,rb,c,d=c,sides=7){
    const axis=b.map((v,i)=>v-a[i]),n=Math.hypot(...axis);
    const [x,y,z]=axis.map(v=>v/n),h=Math.hypot(x,z);
    const u=h?[z/h,0,-x/h]:[1,0,0],v=[y*u[2],z*u[0]-x*u[2],-y*u[0]];
    const base=positions.length/3;
    for(const [p,r,col] of [[a,ra,c],[b,rb,d]])for(let i=0;i<sides;i++){
      const angle=i*TAU/sides,cos=r*Math.cos(angle),sin=r*Math.sin(angle);
      vertex(p[0]+u[0]*cos+v[0]*sin,p[1]+u[1]*cos+v[1]*sin,p[2]+u[2]*cos+v[2]*sin,col);
    }
    for(let i=0;i<sides;i++){const k=base+i,j=base+(i+1)%sides;indices.push(k,j,k+sides,j,j+sides,k+sides);}
  }
  function haze(x,y,z,r,h,angle,center,edge){
    const k=vertex(x,y,z,center),dx=Math.cos(angle)*r,dz=Math.sin(angle)*r;
    for(let i=0;i<=12;i++){const a=TAU*i/12,c=Math.cos(a);vertex(x+dx*c,y+h*Math.sin(a),z+dz*c,edge);if(i)indices.push(k,k+i,k+i+1);}
  }
  function seal(color){
    const base=positions.length/3;
    for(let i=0;i<=48;i++){
      const a=i*TAU/48,x=Math.cos(a),z=Math.sin(a);
      vertex(x,.045,z,color);vertex(x*.94,.045,z*.94,color);
      if(i){const j=base+2*i;indices.push(j-2,j-1,j,j,j-1,j+1);}
    }
  }
  function apply(mesh){const data=new VertexData();Object.assign(data,{positions,colors,indices});data.applyToMesh(mesh);}
  return {tube,haze,seal,apply};
}
function ray(g){
  g.tube([0,0,0],[0,0,1],.24,.18,[.65,.12,1,.38]);
  g.tube([0,0,0],[0,0,1],.105,.075,[1,.39,.98,.98],[.88,.66,1,.94]);
  g.tube([0,0,0],[0,0,1],.047,.033,[1,1,.97,1]);
}
function cloud(g){
  g.seal([.48,.96,.14,.8]);
  for(let i=0;i<28;i++){
    const a=i*2.4,r=.69*Math.sqrt((i+.5)/28),x=r*Math.cos(a),z=r*Math.sin(a);
    const color=i%3?[.23,.59,.12,.67]:[.67,.85,.23,.74];
    for(const tilt of [a,a+1.57])g.haze(x,.35+.29*Math.sin(i*2.1),z,.33,.46,tilt,color,[.25,.52,.12,0]);
  }
}
function grasp(g){
  g.seal([.9,.18,.48,.92]);
  const arm=[.18,.055,.22,1],knuckle=[.56,.22,.52,1],tip=[1,.57,.71,.97];
  for(let i=0;i<17;i++){
    const a=i*2.4,r=.82*Math.sqrt((i+.6)/17),x=Math.cos(a)*r,z=Math.sin(a)*r;
    const h=.77+.28*Math.sin(i*1.8),p=(side,y,forward)=>[x+Math.cos(a)*forward-Math.sin(a)*side,y*h,z+Math.sin(a)*forward+Math.cos(a)*side];
    g.tube(p(0,-.12,.04),p(0,.49,.015),.073,.055,arm,knuckle);
    g.tube(p(0,.46,.015),p(0,.70,-.008),.06,.09,knuckle);
    for(let f=0;f<5;f++){
      const s=(f-2)*.037,y=f===0?.70:.78+.12*Math.sin((f-1)*.9);
      const mid=p(s*1.38,y+.13,-.034),end=p(s*1.15,y+.12,-.10);
      g.tube(p(s,.64,-.008),mid,.023,.017,knuckle,tip,5);
      g.tube(mid,end,.017,.004,tip,tip,5);
    }
  }
}
function rift(g){
  g.seal([.77,.43,.98,.94]);
  for(let i=0;i<16;i++){const a=i*TAU/16,x=.84*Math.cos(a),z=.84*Math.sin(a);g.tube([x,.01,z],[x*.9,.6+(i%3)*.18,z*.9],.028,.003,[.55,.18,.91,.95],[.98,.61,1,.1]);}
}
function castAura(g){
  // Floor ritual seal + twin floating hand-level arcane orbs + rising energy wisps during cast windup.
  g.seal([.86,.34,1,.88]);
  for(const side of [-1,1]){
    const ox=side*.52,oy=1.18,oz=.22;
    g.haze(ox,oy,oz,.22,.22,0,[1,.78,1,.92],[.68,.18,1,0]);
    g.haze(ox,oy,oz,.22,.22,1.57,[1,.78,1,.92],[.68,.18,1,0]);
  }
  for(let i=0;i<10;i++){
    const a=i*TAU/10,r=.76,x=Math.cos(a)*r,z=Math.sin(a)*r;
    g.tube([x,.04,z],[x*.82,1.25+(i%3)*.22,z*.82],.022,.004,[.62,.16,.96,.72],[1,.74,1,.05],5);
  }
}
export function createMagicView(scene,witch){
  const material=new ShaderMaterial('elena-spell-light',scene,{vertexSource:vertex,fragmentSource:fragment},{
    attributes:['position','color'],uniforms:['world','worldViewProjection','age','style','opacity','caveFogRect','caveFogActive','caveFogOrigin'],samplers:['caveFogMap'],needAlphaBlending:true});
  material.backFaceCulling=false;material.disableDepthWrite=true;
  bindCaveFogMaterial(scene,material);
  material.onBindObservable.add(mesh=>{
    const effect=material._activeEffect;if(!effect)return;bindCaveFogMaterial(scene,material,effect);
    effect.setFloat('age',mesh.age);effect.setFloat('style',mesh.style);effect.setFloat('opacity',mesh.opacity);
  });
  const meshes=[];
  function make(name,shape,style){
    const mesh=new Mesh('elena-'+name,scene),data=geometry();shape(data);data.apply(mesh);
    mesh.material=material;mesh.isPickable=false;mesh.setEnabled(false);mesh.metadata={moonforestWarmMaterial:true};
    mesh.style=style;mesh.age=0;mesh.opacity=1;meshes.push(mesh);return mesh;
  }
  return {ray:make('death-ray',ray,0),poison:make('poison-vapour',cloud,1),castAura:make('cast-aura',castAura,1),
    hands:witch?make('infernal-hands',grasp,2):null,summon:witch?make('summon-rift',rift,0):null,meshes,
    dispose(){for(const mesh of meshes)mesh.dispose();material.dispose();}};
}
