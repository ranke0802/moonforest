// The winter over the stone (chapter 2, c2-sleepless; user 2026-12-30, 17:48: one more winter). The roof of the altar hall is open to the sky (witch-cave-atmosphere.js: fifteen metres round; in the new cave a round hole,
// cave-new/plan.js HOLES): it snows in, slowly, out of the moonlight, and lies thinly under the open sky: most on the two steps and on the upper edge of the stone, less on the floor, where the joints of the paving go
// through it, and the stone is seen through it everywhere. None where she sits and he lies: she wipes it away. No flake before a face, none goes into anybody: it ends on whom it falls.
//
//  const snow=createStoneSnow(scene,{mid,sky,floor,few}); await snow.ready; every frame: snow.over(i,x,z,r,top) whom it falls on; snow.spare(i,head) whose face is seen; snow.update(time); snow.draw(); snow.dispose()
//  mid: {x,y,z}, the middle of the stone on the floor; sky: {x,z,r}: where it comes down from the open; floor(x,z): the height of the ground there; few: on a phone.
// Two draws, 1 500 triangles of flakes (phone 1 000) and 3 000 of what lies; everything moves in the vertex shader, nothing is made per frame.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {ARENA_FLOOR,ARENA_LIGHT} from '../../cave-arena-light.js';

// How many, how far round the stone and from how high they are seen, metres; half their size; metres a second down. near: a few right before the lens, large and soft, metres before it and half their size.
export const FALLS=Object.freeze({many:760,few:500,round:6.0,high:9.0,size:Object.freeze([.0090,.0185]),down:Object.freeze([.38,.64]),near:4,before:Object.freeze([.75,1.35]),soft:Object.freeze([.014,.024])});
// The stone and its steps (cave-15-resurrection-altar at 1.25, measured on its triangles): half its length and breadth and its height; radius and height of the upper and the lower step.
export const STONE=Object.freeze({half:Object.freeze([2.08,1.06]),top:2.13,steps:Object.freeze([Object.freeze([2.98,.675]),Object.freeze([3.34,.345])])});
export const FACES=3,BODIES=4;
// The colour of snow under this moon, as it is shown.
const MOON=Object.freeze([.70,.79,.96]),WARM=Object.freeze([1,.64,.34]),n2=v=>v.toFixed(2),n4=v=>v.toFixed(4),of=row=>'vec3('+row.map(n2).join(',')+')';
const VS=`precision highp float;attribute vec3 position;attribute vec4 seed;uniform mat4 viewProjection;uniform mat4 view;uniform vec3 eye;uniform vec4 mid;uniform vec4 how;uniform vec3 sky;uniform vec4 lamp;uniform vec4 bodies[${BODIES}];uniform vec4 faces[${FACES}];varying vec4 vC;varying vec3 vQ;
void main(){
 // mid.w: seconds; how: how far round, how high, a pixel at one metre, the picture's breadth by its height; sky: from where to where the roof is open; position.z: 1 for the few right before the lens
 float t=mid.w,own=seed.z*6.2832,down=mix(${n2(FALLS.down[0])},${n2(FALLS.down[1])},seed.y),a,d,size;vec3 p,way;
 if(position.z>.5){
  vec3 right=vec3(view[0][0],view[1][0],view[2][0]),up=vec3(view[0][1],view[1][1],view[2][1]),ahead=-vec3(view[0][2],view[1][2],view[2][2]);
  float far=mix(${n2(FALLS.before[0])},${n2(FALLS.before[1])},seed.z),high=far*.42,y=mod(seed.y*7.+1.-t*down*.55/high,2.)-1.;
  p=eye+ahead*far+up*y*high+right*((seed.x*2.-1.)*high*how.w*.92+sin(t*.31+own)*.05);a=.20*(1.-smoothstep(.75,1.,abs(y)));size=mix(${n4(FALLS.soft[0])},${n4(FALLS.soft[1])},seed.w);d=far;way=normalize(p-eye);
 }else{
  float y=how.y-mod(t*down+seed.x*how.y*7.3,how.y),r=sqrt(seed.w)*how.x;
  vec2 q=vec2(cos(own),sin(own))*r+vec2(sin(t*(.45+seed.x*.5)+own*3.),cos(t*(.38+seed.y*.5)+own*5.))*(.09+.10*seed.x);
  // what it falls on: the floor, a step, the stone, somebody
  float out_=length(q),low=out_<${n2(STONE.steps[0][0])}?${n4(STONE.steps[0][1])}:out_<${n2(STONE.steps[1][0])}?${n4(STONE.steps[1][1])}:0.;if(abs(q.x)<${n2(STONE.half[0])}&&abs(q.y)<${n2(STONE.half[1])})low=${n2(STONE.top)};
  for(int i=0;i<${BODIES};i++)if(bodies[i].z>0.&&distance(q+mid.xz,bodies[i].xy)<bodies[i].z)low=max(low,bodies[i].w-mid.y);
  p=vec3(mid.x+q.x,mid.y+y,mid.z+q.y);vec3 to=p-eye;d=length(to);way=to/max(d,1e-3);
  a=.86*smoothstep(.0,.22,y-low)*(1.-smoothstep(how.y-1.6,how.y,y))*(1.-smoothstep(how.x*.80,how.x,out_))*(1.-smoothstep(sky.z*.80,sky.z,distance(p.xz,sky.xy)))*smoothstep(.7,1.4,d);
  size=max(mix(${n4(FALLS.size[0])},${n4(FALLS.size[1])},seed.w*seed.y),d*how.z*.85);
 }
 for(int i=0;i<${FACES};i++)if(faces[i].w>0.){vec3 f=faces[i].xyz-eye;float s=dot(f,way);if(s>d-.10)a*=smoothstep(faces[i].w,faces[i].w*1.5,length(f-way*s)-(position.z>.5?.06:0.));}
 if(a<.01){gl_Position=vec4(2.,2.,2.,1.);vC=vec4(0.);vQ=vec3(0.);return;}
 vec3 side=normalize(cross(vec3(0.,1.,0.),way)+vec3(1e-5)),up2=cross(way,side);
 // it turns as it falls and catches the moon; as it comes by the lamp it is warm for a moment
 vec3 l=p-lamp.xyz;float glint=.70+.30*abs(cos(t*(1.1+seed.x*1.6)+own)),warm=lamp.w/(1.+3.2*dot(l,l)),k=clamp(warm*1.15,0.,1.);
 vC=vec4(mix(${of(MOON)}*glint,${of(WARM)}*1.05,k),a);vQ=vec3(position.xy,position.z);gl_Position=viewProjection*vec4(p+(side*position.x+up2*position.y)*size,1.);
}`;
const FS=`precision highp float;varying vec4 vC;varying vec3 vQ;void main(){float r=dot(vQ.xy,vQ.xy);if(r>1.)discard;float a=vC.a*(1.-smoothstep(vQ.z>.5?.0:.12,1.,r));gl_FragColor=vec4(min(vC.rgb,vec3(1.))*a,a);}`;
const LIES=`precision highp float;attribute vec3 position;attribute float edge;uniform mat4 viewProjection;varying vec3 vP;varying float vE;void main(){vP=position;vE=edge;gl_Position=viewProjection*vec4(position,1.);}`;
// Thin: grains and crumbs, the stone between them everywhere; less in the joints of the paving (cave-arena-light.js), more where a step or an edge has held it.
const LAID=`precision highp float;varying vec3 vP;varying float vE;uniform vec3 eye;uniform vec3 sky;uniform vec3 mid;
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float mist(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
void main(){
 vec2 p=vP.xz-vec2(20.,-50.);mat2 turn=mat2(.80,.60,-.60,.80);vec2 b=turn*p,c=turn*b;float far=length(vP-eye),fine=1.-smoothstep(5.,13.,far);
 // how much has come to lie here: under the open sky, in soft drifts a stride across
 float open_=1.-smoothstep(sky.z*.86,sky.z,distance(vP.xz,sky.xy)+(mist(p*.7)-.5)*1.6),drift=mist(p*.75)*.55+mist(b*1.9+7.)*.45,much=vE*open_*(.30+.95*smoothstep(.30,.72,drift));
 float ground=1.-smoothstep(.05,.12,vP.y-mid.y);
 if(ground>.5){vec2 q=vP.xz-vec2(${n4(ARENA_LIGHT.x)},${n4(ARENA_LIGHT.z)});float o=length(q),f=fract(atan(q.y,q.x)*${n4(ARENA_FLOOR.joints/(2*Math.PI))}),s=min(f,1.-f)*o*${n4(2*Math.PI/ARENA_FLOOR.joints)},j=max((1.-smoothstep(.05,.17,s))*step(${n2(ARENA_FLOOR.inner)},o)*step(o,${n2(ARENA_FLOOR.edge)}),1.-smoothstep(.07,.20,abs(o-${n2(ARENA_FLOOR.edge)})));much*=1.-.80*j;}
 // grains: where much lies they close up, where little does they lie singly
 float grains=mist(c*9.)*.34+mist(b*23.+3.)*.36+mix(.5,mist(c*57.),fine)*.30,a=smoothstep(.70-much*.58,.88-much*.50,grains)*smoothstep(.02,.16,much);if(a<.02)discard;
 float light=clamp(.42+.45*much+(mist(b*23.+3.4)-mist(b*23.+3.))*.9,0.,1.),flash=step(.9950,hash(floor(p*150.)))*fine*.30;
 vec3 col=mix(vec3(.250,.320,.490),vec3(.570,.650,.810),light)+flash;a*=.40+.42*min(1.,much);gl_FragColor=vec4(col*a,a);
}`;
/** The rings it lies on, from the stone's foot outward: [radius, height over the floor, how much 0..1]; null height: the ground's own. */
export const RINGS=Object.freeze([Object.freeze([[1.40,.665,0],[1.75,.672,.60],[2.20,.680,.95],[2.72,.690,1],[2.92,.690,.75],[2.97,.690,0]]),Object.freeze([[3.03,.350,.55],[3.14,.350,1],[3.27,.350,.80],[3.33,.350,0]]),Object.freeze([[3.40,null,.55],[3.62,null,.80],[4.10,null,.66],[4.80,null,.60],[5.50,null,.52],[6.20,null,.36],[6.90,null,.18],[7.60,null,0]])]);
/** The stone's upper edge, from its flat top outward over the bevel: [metres in from its outline, height over the floor, how much]. */
export const RIM=Object.freeze([[.40,2.052,0],[.27,2.048,.62],[.12,2.004,.95],[.03,1.968,.60],[.0,1.950,0]]);
const AROUND=72;
export function createStoneSnow(scene,{mid,sky=null,floor=()=>mid.y,few=false}){
 if(!scene?.getEngine)return null;const engine=scene.getEngine(),n=(few?FALLS.few:FALLS.many)+FALLS.near;let h=20261230,gone=false;const chance=()=>{h=Math.imul(h^h>>>15,2246822519)+0x6d2b79f5|0;return ((h^h>>>13)>>>0)/4294967296;};
 // ---- what falls
 const P=new Float32Array(n*12),S=new Float32Array(n*16),I=new Uint16Array(n*6);for(let k=0;k<n;k++){const s=[chance(),chance(),chance(),chance()],near=k<FALLS.near?1:0;if(near)s[0]=(k+.3+.4*s[0])/FALLS.near;for(let c=0;c<4;c++){P.set([c===0||c===3?-1:1,c<2?-1:1,near],(k*4+c)*3);S.set(s,(k*4+c)*4);}I.set([0,1,2,0,2,3].map(v=>v+k*4),k*6);}
 const falls=new Mesh('v04-stone-snow',scene);falls.setVerticesBuffer(new VertexBuffer(engine,P,'position',false,undefined,3));falls.setVerticesBuffer(new VertexBuffer(engine,S,'seed',false,undefined,4));falls.setIndices(I);
 const air=new ShaderMaterial('v04-stone-snow',scene,{vertexSource:VS,fragmentSource:FS},{attributes:['position','seed'],uniforms:['viewProjection','view','eye','mid','how','sky','lamp','bodies','faces'],needAlphaBlending:true});
 // ---- what lies
 const LP=[],LE=[],LI=[],strip=(rows,m,shut)=>{const at=LP.length/3;for(const row of rows)for(const [x,y,z,e] of row){LP.push(x,y,z);LE.push(e);}for(let i=0;i<rows.length-(shut?0:1);i++)for(let k=0;k<m-1;k++){const a=at+i*m+k,b=at+((i+1)%rows.length)*m+k;LI.push(a,b,a+1,a+1,b,b+1);}};
 for(const ring of RINGS)strip(Array.from({length:AROUND},(_,i)=>ring.map(([r,y,e])=>{
  const a=i/AROUND*Math.PI*2,u=Math.sin(a)*r,v=Math.cos(a)*r,x=mid.x+u,z=mid.z+v,under=Math.abs(u)<STONE.half[0]+.20&&Math.abs(v)<STONE.half[1]+.20;
  // (under the overhang of the stone there is none, nor on the foot of the rock, where the ground goes up)
  const rough=y===null?Math.max(...[[0,0],[.45,0],[-.45,0],[0,.45],[0,-.45]].map(([p,q])=>Math.abs(floor(x+p,z+q)-mid.y))):0;return [x,y===null?floor(x,z)+.012:mid.y+y,z,under?0:e*Math.max(0,Math.min(1,1-(rough-.05)/.20))];})),ring.length,true);
 {const [L,B]=STONE.half,step=.16,round=[];for(let x=-L;x<L;x+=step)round.push([x,B,0,-1]);for(let z=B;z>-B;z-=step)round.push([L,z,-1,0]);for(let x=L;x>-L;x-=step)round.push([x,-B,0,1]);for(let z=-B;z<B;z+=step)round.push([-L,z,1,0]);
  strip(round.map(([x,z,ix,iz])=>RIM.map(([way,y,e])=>[mid.x+Math.max(-L+way,Math.min(L-way,x+ix*way)),mid.y+y+.010,mid.z+Math.max(-B+way,Math.min(B-way,z+iz*way)),e])),RIM.length,true);}
 const lies=new Mesh('v04-stone-snow-lies',scene),data=new VertexData();data.positions=LP;data.indices=LI;data.applyToMesh(lies);lies.setVerticesBuffer(new VertexBuffer(engine,new Float32Array(LE),'edge',false,undefined,1));
 const laid=new ShaderMaterial('v04-stone-snow-lies',scene,{vertexSource:LIES,fragmentSource:LAID},{attributes:['position','edge'],uniforms:['viewProjection','eye','sky','mid'],needAlphaBlending:true});laid.zOffset=-2;
 for(const [mesh,material] of [[falls,air],[lies,laid]]){material.alphaMode=Constants.ALPHA_PREMULTIPLIED;material.disableDepthWrite=true;material.backFaceCulling=false;mesh.material=material;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;mesh.metadata={scenery:true,moonforestEffect:true,caveNoShadow:true,villageNoOutline:true};mesh.setEnabled(false);}
 lies.alphaIndex=10;falls.alphaIndex=9000;
 const at=new Vector4(mid.x,mid.y,mid.z,0),how=new Vector4(FALLS.round,FALLS.high,0,1.78),lamp=new Vector4(0,0,0,0),none=new Vector3(),open=new Vector3(sky?.x??mid.x,sky?.z??mid.z,sky?.r??50),bodies=new Float32Array(BODIES*4),faces=new Float32Array(FACES*4);
 air.setVector4('mid',at);air.setVector4('how',how);air.setVector4('lamp',lamp);air.setVector3('sky',open);air.setArray4('bodies',bodies);air.setArray4('faces',faces);air.setVector3('eye',none);laid.setVector3('eye',none);laid.setVector3('sky',open);laid.setVector3('mid',new Vector3(mid.x,mid.y,mid.z));
 return {
  meshes:[falls,lies],ready:Promise.all([air.forceCompilationAsync(falls),laid.forceCompilationAsync(lies)]).catch(()=>{}),
  show(on){if(!gone)for(const mesh of [falls,lies])mesh.setEnabled(on);},
  /** Somebody it falls on: his place, how far round it he is, the height of his crown (0: nobody). */
  over(i,x=0,z=0,r=0,top=0){const o=i*4;bodies[o]=x;bodies[o+1]=z;bodies[o+2]=r;bodies[o+3]=top;},
  /** A face that stays free; null: none. */
  spare(i,head=null,r=.20){const o=i*4;faces[o]=head?.x??0;faces[o+1]=head?.y??0;faces[o+2]=head?.z??0;faces[o+3]=head?r:0;},
  light(x,y,z,power){lamp.copyFromFloats(x,y,z,power);},
  update(time){at.w=time+40;},
  draw(){if(gone)return;const camera=scene.activeCamera,eye=camera?.globalPosition;if(!eye)return;how.z=2*Math.tan(camera.fov/2)/Math.max(1,engine.getRenderHeight());how.w=engine.getAspectRatio(camera)||1.78;air.setVector3('eye',eye);laid.setVector3('eye',eye);air.setArray4('bodies',bodies);air.setArray4('faces',faces);},
  dispose(){if(gone)return;gone=true;falls.dispose();lies.dispose();air.dispose();laid.dispose();},
 };
}
