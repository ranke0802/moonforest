// What a foot throws up out of the snow (0.4, 2026-12-30): a low breath of powder that spreads and sinks, and some crumbs; hardly any at a walk, a little cloud and thrown lumps at a run or a landing. Painted like the splash in the water
// (water-splash.js) and made the same way: ONE draw for everybody, none when nothing flies; only the sixteen last steps are handed over, where every piece is now it knows by formula. (Dust on dry earth: trees-motes.js.)
// Lifetime: with the traces of one visit of a map, and only once snow lies there.
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Material} from '@babylonjs/core/Materials/material.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {hash} from './water-shape.js';

export const STEPS=16,CLOUDS=5,CRUMBS=11,LASTS=1.15;
const f1=n=>n.toFixed(1),bare=text=>text.replace(/\/\/[^\n]*/g,'');
const vertex=light=>bare(`precision highp float;precision highp int;
attribute vec3 position;attribute vec4 seed;
uniform mat4 viewProjection;uniform vec4 steps[${STEPS}];uniform vec4 ways[${STEPS}];uniform vec4 clock;
varying vec4 vQ;varying vec3 vDay;varying vec4 vAir;
${light}
void main(){
 int k=int(position.z+.5);vec4 a=steps[k],b=ways[k];float t=clock.x-a.z,s=a.w,j=seed.x;gl_Position=vec4(0.,0.,2.,1.);vQ=vec4(0.);vDay=vec3(0.);vAir=vec4(0.);if(s<=0.||t<0.||t>${LASTS.toFixed(2)})return;
 float turn=fract(a.z*7.31+a.x*3.17);vec3 r=fract(seed.yzw+vec3(turn,turn*1.7,turn*2.3));float v=length(b.xy),run=min(1.,v/3.6);vec2 go=v>.05?b.xy/v:vec2(1.,0.),beside=vec2(-go.y,go.x);
 vec3 w=vec3(a.x,b.z,a.y),p;float R,q,px=clock.w*length(lkEye.xyz-w);
 if(j<${f1(CLOUDS)}){
  // powder: out from under the sole, low, and more to where he came from
  float age=t/(mix(.45,.95,r.y)*(.65+.5*s));if(age>=1.)return;q=(r.x*2.-1.)*3.1416;vec2 o=go*(cos(q)-.35*run)+beside*sin(q);float out_=.05+.05*r.z+(.12+.34*s)*(1.-exp(-age*2.6));
  p=w+vec3(o.x*out_,.012+(.03+.17*s)*(.4+.6*r.z)*sin(age*2.3),o.y*out_);p.xz+=go*min(v,5.)*.085*(1.-exp(-age*3.));R=(.024+.060*s)*(.6+.8*r.y)*(.65+1.25*age);vQ=vec4(position.xy,(1.-age)*sqrt(1.-age)*min(1.,t*18.)*(.20+.45*s),r.x*7.+r.z);
 }else{
  // crumbs: on their arcs, some of them roll on a hand's breadth
  float i=j-${f1(CLOUDS)};if((i+.5)/${f1(CRUMBS)}>.10+.95*s)return;q=(r.x*2.-1.)*mix(3.1416,1.5,run);vec2 o=go*cos(q)+beside*sin(q);float e=mix(.35,1.15,r.y),fast=(.45+1.75*s)*(.45+.8*r.z);vec3 u=vec3(o.x*cos(e),sin(e),o.y*cos(e))*fast;u.xz+=go*min(v,5.)*.28;
  float fly=2.*u.y/9.8,d=min(t,fly);if(t>fly+.30)return;p=w+vec3(o.x*.06+u.x*d,.006+u.y*d-4.9*d*d,o.y*.06+u.z*d);R=max((.0045+.0115*r.y*r.y*r.y)*(.7+.5*s),px*.8);if(t>fly)R*=1.-(t-fly)/.30;vQ=vec4(position.xy,2.,r.x*5.+r.y);
 }
 vec3 to=normalize(lkEye.xyz-p),right=normalize(cross(vec3(0.,1.,0.),to)),up=cross(to,right);p+=right*position.x*R*(vQ.z<1.5?1.25:1.)+up*position.y*R;
 float sunny=lkSunOnGround(w,1.);vDay=lkSun.rgb*(.10+.72*sunny)+lkSky(vec3(0.,1.,0.))*.95;vAir=lkAirOf(p);gl_Position=viewProjection*vec4(p,1.);
}`);
const fragment=light=>bare(`precision highp float;
varying vec4 vQ;varying vec3 vDay;varying vec4 vAir;
${light}
void main(){
 float a,lit,l=length(vQ.xy);
 if(vQ.z<1.5){float n=texture2D(lkTile,vQ.xy*.10+vQ.w).r*.7+texture2D(lkTile,vQ.xy*.23+vQ.w*1.7).r*.3;a=smoothstep(.0,.42,1.-l-(n-.45)*1.1)*vQ.z;lit=.90+.10*smoothstep(-.1,.2,vQ.y+(n-.5)*.6);}
 else{float n=texture2D(lkTile,vQ.xy*.12+vQ.w).r,d=.94-l-(n-.5)*.6;a=smoothstep(0.,.12+fwidth(d),d);lit=.80+.20*smoothstep(-.15,.15,vQ.y*.8+.1);}
 if(a<.01)discard;vec3 c=lkShow(mix(vec3(.735,.745,.765)*lit*vDay,vAir.rgb,vAir.w));gl_FragColor=vec4(c*a,a);
}`);
export function createPuff({scene,light,now}){
 const engine=scene.getEngine(),pieces=CLOUDS+CRUMBS,count=STEPS*pieces*4,place=new Float32Array(count*3),seed=new Float32Array(count*4),index=new Uint16Array(STEPS*pieces*6),steps=new Float32Array(STEPS*4),ways=new Float32Array(STEPS*4);let c=0,q=0,next=0,last=-1e3;
 for(let k=0;k<STEPS;k++)for(let j=0;j<pieces;j++){const r1=hash(k*131+j*17+1),r2=hash(k*37+j*61+2),r3=hash(k*83+j*29+3),o=c;for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]]){place.set([x,y,k],c*3);seed.set([j,r1,r2,r3],c*4);c++;}index.set([o,o+1,o+3,o,o+3,o+2],q);q+=6;}
 const mesh=new Mesh('look-snow-puff',scene);mesh.setVerticesBuffer(new VertexBuffer(engine,place,'position',false,undefined,3));mesh.setVerticesBuffer(new VertexBuffer(engine,seed,'seed',false,undefined,4));mesh.setIndices(index,count);
 mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1,-1,-1),new Vector3(1,1,1)));mesh.doNotSyncBoundingInfo=true;mesh.alwaysSelectAsActiveMesh=true;mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();mesh.metadata={lookTrace:true};
 const material=new ShaderMaterial('look-snow-puff',scene,{vertexSource:vertex(light.glsl),fragmentSource:fragment(light.glsl)},{attributes:['position','seed'],uniforms:['viewProjection','steps','ways','clock',...light.names],samplers:[...light.samplers],needAlphaBlending:true,needAlphaTesting:false});
 material.backFaceCulling=false;material.alphaMode=Constants.ALPHA_PREMULTIPLIED;material.disableDepthWrite=true;material.transparencyMode=Material.MATERIAL_ALPHABLEND;light.wear(material);mesh.material=material;mesh.alphaIndex=-398;mesh.isVisible=false;
 const bound=material.onBindObservable.add(()=>{const e=material.getEffect(),cam=scene.activeCamera;e.setArray4('steps',steps);e.setArray4('ways',ways);e.setFloat4('clock',now(),0,0,2*Math.tan(cam.fov/2)/Math.max(1,engine.getRenderHeight()));});
 return {mesh,triangles:STEPS*pieces*2,get flying(){return now()-last<LASTS;},
  /** a foot at x,y,z (y: the top of the snow), going vx,vz metres a second. strong 0..1.2 */
  kick(x,y,z,vx,vz,strong){const o=next*4;next=(next+1)%STEPS;steps[o]=x;steps[o+1]=z;steps[o+2]=last=now();steps[o+3]=strong;ways[o]=vx;ways[o+1]=vz;ways[o+2]=y;ways[o+3]=0;},
  update(){mesh.isVisible=now()-last<LASTS;},
  dispose(){material.onBindObservable.remove(bound);mesh.dispose();material.dispose();}};
}
