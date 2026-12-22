// The omen of the Witch of Grief (0.4, user 2026-12-22: "그렇게 할거면 늑대보다는 비탄의 마녀 엘레나를 그렇게 묘사하는게 맞지
// 않나?"). Before anything attacks, the world gives her away: crows break out of the trees, the sound goes out of the air,
// and between two trunks stands something pale with too many arms, looking. Look again and nobody is there. No line of
// the story mentions it. The same signs come back at the mouth of her cave (elena-fight.js), so the player who was
// uneasy on the first road learns there whose eyes those were.
//
// One mesh for the flock (thin instances, wings beaten in the vertex shader), one card for the figure (her own model
// painted once: omen/grief.webp), two points of violet light for a beast she has touched. Nothing is drawn or updated
// between omens; buffers are made once. prepare() builds the programs behind the loading cover.
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex.js';

// Her picture, when it is there (src/v03/omen/grief.webp; the bundler looks, so a missing file is never asked for by the
// page). Without it the signs are the crows and the hush alone: stand() says no, and nothing is drawn in her place.
let FIGURE_URL=null;try{FIGURE_URL=import.meta.glob('./omen/grief.webp',{eager:true,query:'?url',import:'default'})['./omen/grief.webp']??null;}catch{/* no bundler here (tests) */}
export const OMEN=Object.freeze({crows:26,seconds:4.2,figure:Object.freeze({height:4.4,ratio:.8,in:.28,out:.05})});
const TAU=Math.PI*2;
// How long the loading cover waits for her picture (the opening is held by prepare()).
const PICTURE_MS=6000;
const crowVertex=`precision highp float;
attribute vec3 position;attribute vec3 normal;
uniform mat4 viewProjection;uniform float uTime;
varying float vShade;
#include<instancesDeclaration>
void main(){
 #include<instancesVertex>
 // normal.x: how far out on the wing; normal.y: shade; the beat differs from bird to bird.
 float own=fract(finalWorld[3].x*.37+finalWorld[3].z*.21),beat=sin(uTime*(15.+own*7.)+own*31.);
 vec3 p=position;p.y+=abs(normal.x)*(beat*.62+.12);p.x*=1.-abs(normal.x)*.18*abs(beat);
 vShade=normal.y+abs(normal.x)*.10*beat;
 gl_Position=viewProjection*(finalWorld*vec4(p,1.));
}`;
const crowFragment=`precision highp float;
varying float vShade;uniform vec3 uInk;uniform float uFade;
void main(){gl_FragColor=vec4(uInk+vec3(.10,.09,.15)*vShade,uFade);}`;
const cardVertex=`precision highp float;
attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 vUv;
void main(){vUv=uv;gl_Position=worldViewProjection*vec4(position,1.);}`;
const cardFragment=`precision highp float;
varying vec2 vUv;uniform float uFade;
#ifdef FIGURE
uniform sampler2D uPaint;uniform vec3 uAir;uniform float uMist;
#endif
void main(){
#ifndef FIGURE
 float d=length(vUv*2.-1.),core=1.-smoothstep(.10,.30,d),halo=pow(max(0.,1.-d),2.6);float a=(core+halo*.7)*uFade;gl_FragColor=vec4(mix(vec3(.62,.22,.95),vec3(1.,.86,1.),core)*a,a*.35);
#else
 vec4 paint=texture2D(uPaint,vUv);float a=paint.a*uFade;if(a<.01)discard;
 // Seen through the air between: the feet lost in it first.
 float mist=clamp(uMist+(1.-smoothstep(0.,.30,vUv.y))*.55,0.,1.);
 gl_FragColor=vec4(mix(paint.rgb,uAir,mist)*a,a);
#endif
}`;

function crowData(){
 // A body of two folded leaves, a wedge tail and a wing of two pieces on each side.
 const positions=[],normals=[],indices=[];
 const tri=(a,b,c,wings,shade)=>{const base=positions.length/3;for(const [i,p] of [a,b,c].entries()){positions.push(...p);normals.push(wings[i],shade,0);}indices.push(base,base+1,base+2);};
 for(const s of [-1,1]){
  tri([0,.03,.24],[s*.06,0,0],[0,-.03,-.10],[0,0,0],.2);tri([0,.05,0],[s*.05,0,-.05],[0,0,-.30],[0,0,0],.5);tri([0,0,-.24],[s*.07,0,-.42],[0,.01,-.40],[0,0,0],0);
  tri([s*.03,.02,.09],[s*.34,.03,.13],[s*.05,.02,-.10],[0,.55,0],.35);tri([s*.34,.03,.13],[s*.30,.02,-.13],[s*.05,.02,-.10],[.55,.5,0],.15);tri([s*.34,.03,.13],[s*.66,.02,-.02],[s*.30,.02,-.13],[.55,1,.5],0);
 }
 const data=new VertexData();data.positions=positions;data.normals=normals;data.indices=indices;return data;
}
function cardData(){const data=new VertexData();data.positions=[-.5,0,0,.5,0,0,.5,1,0,-.5,1,0];data.uvs=[0,0,1,0,1,1,0,1];data.indices=[0,1,2,0,2,3];return data;}

// ground(x,z): floor height; hush(seconds): the sound falls away; say(name,options): a sound of the game.
export function createOmen({scene,ground=()=>0,hush=()=>{},say=()=>{},random=Math.random,figureUrl=FIGURE_URL}){
 const mesh=(name,data,material)=>{const m=new Mesh(name,scene);data.applyToMesh(m);m.material=material;m.isPickable=false;m.receiveShadows=false;m.alwaysSelectAsActiveMesh=true;m.setEnabled(false);return m;};
 const feathers=new ShaderMaterial('omen-crows',scene,{vertexSource:crowVertex,fragmentSource:crowFragment},{attributes:['position','normal'],uniforms:['world','viewProjection','uTime','uInk','uFade'],needAlphaBlending:true});
 feathers.backFaceCulling=false;feathers.setFloat('uTime',0);feathers.setFloat('uFade',1);feathers.setVector3('uInk',new Vector3(.055,.05,.085));
 // Her card needs her picture (a lost download leaves her out: the engine would put its checkerboard there); the eyes and
 // the crows need nothing.
 let lost=false;const paint=figureUrl?new Texture(figureUrl,scene,{noMipmap:false,invertY:true,samplingMode:Texture.TRILINEAR_SAMPLINGMODE,onError:()=>{lost=true;}}):null;if(paint)paint.wrapU=paint.wrapV=Texture.CLAMP_ADDRESSMODE;
 const card=(name,picture)=>{const m=new ShaderMaterial(name,scene,{vertexSource:cardVertex,fragmentSource:cardFragment},{attributes:['position','uv'],uniforms:['worldViewProjection','uFade',...(picture?['uAir','uMist']:[])],samplers:picture?['uPaint']:[],defines:picture?['#define FIGURE']:[],needAlphaBlending:true});m.backFaceCulling=false;m.disableDepthWrite=true;m.alphaMode=Constants.ALPHA_PREMULTIPLIED;m.setFloat('uFade',0);if(picture){m.setTexture('uPaint',picture);m.setFloat('uMist',.3);m.setVector3('uAir',new Vector3(.62,.66,.74));}return m;};
 const figurePaint=paint?card('omen-card-figure',paint):null,eyePaint=card('omen-card-eye',null),flock=mesh('omen-crows',crowData(),feathers),figure=paint?mesh('omen-figure',cardData(),figurePaint):null,eyes=[mesh('omen-eye-0',cardData(),eyePaint),mesh('omen-eye-1',cardData(),eyePaint)],nodes=[flock,figure,...eyes].filter(Boolean);
 for(const eye of eyes)eye.setPivotPoint?.(new Vector3(0,.5,0));
 const matrices=new Float32Array(16*OMEN.crows);flock.thinInstanceSetBuffer('matrix',matrices,16,false);
 const birds=Array.from({length:OMEN.crows},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,wait:0,size:1,roll:0,turn:0}));
 const m=new Matrix(),q=new Quaternion(),at=new Vector3(),size=new Vector3(),lead=new Vector3();
 let time=0,flying=0,seen=0,seenFor=0,gone=true,beast=null,beastFor=0,disposed=false;
 const camera=()=>scene.activeCamera?.globalPosition??scene.activeCamera?.position??null;
 function face(node){const eye=camera();if(eye)node.rotation.y=Math.atan2(node.position.x-eye.x,node.position.z-eye.z);}
 return {
  meshes:nodes,get active(){return flying>0||!gone||!!beast;},get figureShown(){return !gone;},
  async prepare(){await feathers.forceCompilationAsync(flock,{useInstances:true});if(figure)await Promise.race([figurePaint.forceCompilationAsync(figure),new Promise(resolve=>setTimeout(resolve,PICTURE_MS))]);await eyePaint.forceCompilationAsync(eyes[0]);},
  // Crows out of the trees around (x,z), away over `toward` (a point), all at once and a few late.
  crows({x,z,height=3.2,spread=5,toward,quiet=2.6}){
   if(disposed)return;const dx=toward.x-x,dz=toward.z-z,d=Math.hypot(dx,dz)||1;flying=OMEN.seconds;
   birds.forEach((bird,i)=>{
    const a=random()*TAU,r=Math.sqrt(random())*spread,late=i>OMEN.crows*.7;bird.x=x+Math.cos(a)*r;bird.z=z+Math.sin(a)*r;bird.y=ground(bird.x,bird.z)+height*(.55+random()*.8);
    const speed=6.2+random()*3.4,drift=(random()-.5)*4.2;bird.vx=dx/d*speed-dz/d*drift;bird.vz=dz/d*speed+dx/d*drift;bird.vy=2.6+random()*2.6;bird.wait=late?.35+random()*.55:random()*.22;bird.size=.85+random()*.55;bird.turn=(random()-.5)*.9;bird.roll=0;
   });
   hush(quiet);flock.setEnabled(true);
  },
  // She stands at (x,z) for `seconds`, then is not there. mist: 0..1, how much of the air lies between. False when she
  // cannot be seen (no picture, or not loaded yet).
  stand({x,z,height=OMEN.figure.height,seconds=1.1,mist=.34,air=null}){
   if(disposed||!figure||lost||!paint.isReady())return false;figure.position.set(x,ground(x,z)-.12,z);figure.scaling.set(height*OMEN.figure.ratio,height,1);face(figure);
   figurePaint.setFloat('uMist',mist);if(air)figurePaint.setVector3('uAir',air);seen=0;seenFor=seconds;gone=false;figure.setEnabled(true);return true;
  },
  vanish(){if(!gone){gone=true;figure?.setEnabled(false);}},
  // Violet eyes in a beast's head: two points kept on `node` (its head joint), offsets in that joint's own space.
  taint(node,offsets,{seconds=4,size:reach=.16}={}){if(disposed||!node)return;beast={node,offsets,reach};beastFor=seconds;for(const eye of eyes)eye.setEnabled(true);},
  update(dt){
   if(disposed)return;time=(time+dt)%600;
   if(flying>0){
    flying-=dt;feathers.setFloat('uTime',time);feathers.setFloat('uFade',Math.min(1,Math.max(0,flying/.7)));
    birds.forEach((bird,i)=>{
     if((bird.wait-=dt)>0){matrices.fill(0,i*16,i*16+16);return;}
     const turn=bird.turn*dt,c=Math.cos(turn),s=Math.sin(turn),vx=bird.vx*c-bird.vz*s;bird.vz=bird.vx*s+bird.vz*c;bird.vx=vx;bird.vy+=(1.1-bird.vy)*Math.min(1,dt*.9);
     bird.x+=bird.vx*dt;bird.y+=bird.vy*dt;bird.z+=bird.vz*dt;lead.set(bird.vx,bird.vy*.6,bird.vz).normalize();
     Quaternion.FromEulerAnglesToRef(-Math.asin(Math.max(-1,Math.min(1,lead.y))),Math.atan2(lead.x,lead.z),bird.turn*.5,q);at.set(bird.x,bird.y,bird.z);size.setAll(bird.size);Matrix.ComposeToRef(size,q,at,m);m.copyToArray(matrices,i*16);
    });
    flock.thinInstanceBufferUpdated('matrix');if(flying<=0)flock.setEnabled(false);
   }
   if(!gone){
    seen+=dt;face(figure);const into=Math.min(1,seen/OMEN.figure.in);figurePaint.setFloat('uFade',into*into*(3-2*into)*Math.min(1,Math.max(0,(seenFor-seen)/OMEN.figure.out)));
    if(seen>=seenFor){gone=true;figure.setEnabled(false);}
   }
   if(beast){
    beastFor-=dt;const dead=beastFor<=0||beast.node.isDisposed?.();eyePaint.setFloat('uFade',Math.min(1,Math.max(0,beastFor*2.4)));
    eyes.forEach((eye,i)=>{if(dead){eye.setEnabled(false);return;}Vector3.TransformCoordinatesToRef(beast.offsets[i],beast.node.getWorldMatrix(),eye.position);eye.position.y-=beast.reach*.5;eye.scaling.setAll(beast.reach);face(eye);});
    if(dead)beast=null;
   }
  },
  clear(){flying=0;gone=true;beast=null;for(const node of nodes)node.setEnabled(false);},
  dispose(){if(disposed)return;disposed=true;for(const node of nodes)node.dispose(false,false);feathers.dispose(false,false);figurePaint?.dispose(false,false);eyePaint.dispose(false,false);paint?.dispose();},
 };
}
