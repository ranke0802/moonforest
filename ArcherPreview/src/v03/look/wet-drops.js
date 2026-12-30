// What drips from whoever is wet (0.4, 2026-12-30): a few drops from the hem of a skirt, the ends of cape and hair, the finger tips, a wolf's belly; many as somebody comes out of the water, fewer and fewer until it has run off.
// They fall straight and leave a small ring where they land. ONE draw for everybody, none while nobody drips.
//
// A drop is eight numbers written once, when it lets go; where it is now is worked out in the shader. No particle is kept, moved or freed.
// Where it lets go: at the figure's own joints, by the matrices the skin was bent with in the last picture (as water-wade.js finds the feet), and only where he is wet: who has waded drips from the hem, not from the hair.
// Lifetime: with one visit of a map (figures-index.js).
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Material} from '@babylonjs/core/Materials/material.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {wetAt} from './wet.js';
import {figureAt,figures} from './wet-figures.js';

export const DROPS=36,FALL=9.8,RING=.24;
const NEAR=15,MOST=22;   // metres from the eye; drops a second, all together
// From which joints, how far below them (metres on somebody of 1.7), and how readily.
const PLACES=[[/cloth_(sk|ts)\d+B$/,.185,1.5],[/cloth_cape|cape.*(end|tip|_[3-9])$/i,.20,1],[/cloth_braid|braid.*(end|[3-9])$|hair.*(end|[3-9])$/i,.22,1.2],[/cloth_scarf2|cloth_bag/,.2,.6],[/Hand(Middle|Index)[34]$/,.012,.8],[/(chest|pelvis|^spine)$/i,.24,1.3],[/^(jaw|head)$/i,.10,.7],[/tail_?3$/i,.05,.8]];
const PERSON=[[/(^|:)(Left|Right)Hand$/,.11,1],[/(^|:)Hips$/,.18,1]];
const {min,max,sqrt,sin,floor}=Math,hash=n=>{const v=sin(n*127.1+11.7)*43758.5453;return v-floor(v);};

const bare=text=>text.replace(/\/\/[^\n]*/g,'');
const vertex=light=>bare(`precision highp float;precision highp int;
attribute vec3 position;
uniform mat4 viewProjection;uniform vec4 drops[${DROPS}];uniform vec4 falls[${DROPS}];uniform vec4 clock;
varying vec4 vQ;varying vec3 vDay;varying vec4 vAir;
${light}
void main(){
 int k=int(abs(position.z)-.5);bool ring=position.z<0.;vec4 a=drops[k],b=falls[k];float t=clock.x-a.w,T=sqrt(2.*b.x/${FALL.toFixed(1)});
 gl_Position=vec4(0.,0.,2.,1.);vQ=vec4(0.);vDay=vec3(0.);vAir=vec4(0.);if(b.y<=0.||t<0.||t>T+${RING}||ring!=(t>T))return;
 vec3 p=a.xyz;vec2 q=position.xy;float away=length(lkEye.xyz-p);
 if(!ring){
  // round as it lets go, longer the faster it falls, never finer than the picture can show
  float v=${FALL.toFixed(1)}*t,r=max(b.y,clock.y*away*.62);vec3 side=normalize(cross(vec3(0.,1.,0.),lkEye.xyz-p)+vec3(1e-5));p.y-=.5*v*t;p+=side*q.x*r+vec3(0.,1.,0.)*(q.y*r*(1.15+.55*v)+.45*r*v);vQ=vec4(q,b.z,0.);
 }else{
  float age=(t-T)/${RING},r=(.010+.050*sqrt(age))*(.75+.5*b.z);p.y+=.006-b.x;p.xz+=q*r;vQ=vec4(q,age,1.);if(clock.y*away*4.>r)return;
 }
 float sunny=lkSunOnGround(p,1.);vDay=lkSun.rgb*(.22+.66*sunny)+lkSky(vec3(0.,1.,0.))*.92;vAir=lkAirOf(p);gl_Position=viewProjection*vec4(p,1.);
}`);
const fragment=light=>bare(`precision highp float;
varying vec4 vQ;varying vec3 vDay;varying vec4 vAir;
${light}
void main(){
 float a,white;
 if(vQ.w<.5){vec2 q=vec2(vQ.x*(1.+.55*max(0.,vQ.y)),vQ.y);float d=1.-length(q),e=max(fwidth(d),.05);a=smoothstep(0.,e*1.4,d)*.92;white=.12+.88*smoothstep(-.15,.40,-vQ.x*.7+vQ.y*.5);}
 else{float l=length(vQ.xy),e=fwidth(l)*1.2+.05;a=(1.-smoothstep(.05,.05+e,abs(l-.80)))*(1.-vQ.z)*.55;white=.85;}
 if(a<.01)discard;vec3 c=mix(vec3(.50,.66,.68),vec3(.95,.98,.98),white)*vDay;c=lkShow(mix(c,vAir.rgb,vAir.w));gl_FragColor=vec4(c*a,a);
}`);

const inverse=new Matrix();
/** The places somebody drips from: [joint, x,y,z in the pose he was built in, how far below, how readily, way, h] each, in one row of numbers; read once. */
export function dripsOf(f,skeleton){
 const rows=[],size=f.tall/1.7,take=(list)=>{for(const bone of skeleton.bones)for(const [name,low,often] of list)if(name.test(bone.name)){
  bone.getAbsoluteInverseBindMatrix().invertToRef(inverse);const m=inverse.m,h=(m[13]-f.floor)*f.unit-low*size;rows.push(bone.getIndex?.()??skeleton.bones.indexOf(bone),m[12],m[13],m[14],low*size,often,min(1,max(0,1-h/f.tall)),h);break;}};
 take(PLACES);if(rows.length<16)take(PERSON);return Float32Array.from(rows);
}
export function createDrops({scene,light,map}){
 const engine=scene.getEngine(),rows=new Float32Array(DROPS*4),falls=new Float32Array(DROPS*4),place=new Float32Array(DROPS*8*3),index=new Uint16Array(DROPS*12);
 for(let k=0;k<DROPS;k++)for(let r=0;r<2;r++){const c=(k*2+r)*4;[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([x,y],i)=>place.set([x,y,(k+1)*(r?-1:1)],(c+i)*3));index.set([c,c+1,c+2,c,c+2,c+3],(k*2+r)*6);}
 const mesh=new Mesh('look-wet-drops',scene);mesh.setVerticesBuffer(new VertexBuffer(engine,place,'position',false,undefined,3));mesh.setIndices(index,DROPS*8);
 mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1e3,-1e2,-1e3),new Vector3(1e3,1e2,1e3)));mesh.doNotSyncBoundingInfo=true;mesh.alwaysSelectAsActiveMesh=true;mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();mesh.metadata={lookPart:'wet'};
 const material=new ShaderMaterial('look-wet-drops',scene,{vertexSource:vertex(light.glsl),fragmentSource:fragment(light.glsl)},{attributes:['position'],uniforms:['viewProjection','drops','falls','clock',...light.names],samplers:[...light.samplers],needAlphaBlending:true,needAlphaTesting:false});
 material.backFaceCulling=false;material.alphaMode=Constants.ALPHA_PREMULTIPLIED;material.disableDepthWrite=true;material.transparencyMode=Material.MATERIAL_ALPHABLEND;light.wear(material);
 mesh.material=material;mesh.alphaIndex=-398;mesh.isVisible=false;
 let clock=0,next=0,last=-9,number=1,wanted=true,disposed=false,due=0;
 const bound=material.onBindObservable.add(()=>{const e=material.getEffect(),cam=scene.activeCamera;e.setArray4('drops',rows);e.setArray4('falls',falls);e.setFloat4('clock',clock,2*Math.tan(cam.fov/2)/max(1,engine.getRenderHeight()),0,0);});
 const spot={way:0,h:0,up:0,tongue:.5,patch:.6,thread:.5,spot:0,hair:0};
 function drop(f){
  const skeleton=f.of.deref(),m=skeleton?._transformMatrices,w=f.mesh?.worldMatrixFromCache.m;if(!m||!w)return false;
  const list=f.drip??=dripsOf(f,skeleton),n=list.length>>3;if(!n)return false;
  let o=-1;for(let tries=0;tries<4;tries++){const i=floor(hash(number++)*n)*8;spot.way=list[i+6];spot.h=list[i+7];if(hash(number++)*1.5<list[i+5]&&wetAt(f.state,spot)>.35){o=i;break;}}if(o<0)return false;
  const b=list[o]*16,x=list[o+1],y=list[o+2],z=list[o+3],X=x*m[b]+y*m[b+4]+z*m[b+8]+m[b+12],Y=x*m[b+1]+y*m[b+5]+z*m[b+9]+m[b+13],Z=x*m[b+2]+y*m[b+6]+z*m[b+10]+m[b+14];
  const px=X*w[0]+Y*w[4]+Z*w[8]+w[12]+(hash(number++)-.5)*.10,py=X*w[1]+Y*w[5]+Z*w[9]+w[13]-list[o+4],pz=X*w[2]+Y*w[6]+Z*w[10]+w[14]+(hash(number++)-.5)*.10;
  const land=max(map.terrain?.heightAt?.(px,pz)??f.y,f.level),fall=py-land;if(!(fall>.07&&fall<6))return false;
  const k=next*4;next=(next+1)%DROPS;rows[k]=px;rows[k+1]=py;rows[k+2]=pz;rows[k+3]=clock;falls[k]=fall;falls[k+1]=.0050+.0034*hash(number++);falls[k+2]=hash(number++);last=clock+sqrt(2*fall/FALL)+RING;return true;
 }
 return {
  mesh,material,triangles:DROPS*4,get visible(){return mesh.isVisible;},ready:Promise.resolve(material.forceCompilationAsync?.(mesh)).catch(()=>{}),
  show(on){wanted=on;if(!on)mesh.isVisible=false;},
  update(dt,share=1){
   if(disposed||!(dt>0))return;clock+=dt;if(clock>4096){for(let i=3;i<rows.length;i+=4)rows[i]-=4096;last-=4096;clock-=4096;}
   if(wanted&&share>0){
    const eye=scene.activeCamera?.globalPosition;let many=0;
    if(eye)for(let i=0;i<figures();i++){const f=figureAt(i),s=f.state;if(!(s.fresh>.05)||!(s.rain>.12||s.line>.05))continue;const dx=f.x-eye.x,dz=f.z-eye.z;if(dx*dx+dz*dz>NEAR*NEAR)continue;many+=f.dripping=(1.2+7*s.fresh*s.fresh)*(f.cover<.5&&s.rain>.2?.55:1);}else for(let i=0;i<figures();i++)figureAt(i).dripping=0;
    if(many>0){due+=dt*min(MOST,many);while(due>=1){due--;let at=hash(number++)*many;for(let i=0;i<figures();i++){const f=figureAt(i);if(!(f.state.fresh>.05))continue;at-=f.dripping||0;if(at<=0){drop(f);break;}}}}else due=0;
   }
   mesh.isVisible=wanted&&share>0&&clock<last;
  },
  dispose(){if(disposed)return;disposed=true;material.onBindObservable.remove(bound);mesh.dispose();material.dispose();},
 };
}
