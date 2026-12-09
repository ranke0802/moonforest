// The cut pieces of Elena's fight (2026-11-30, user: her entrance was plain, the turn a dull fade,
// and Vivian's coming had no weight; the brief asked for hands reaching out of the saint and a
// space torn open). Code-built stand-ins until models come (ASSETS.md: Vivian, the cluster of
// hands); each piece is one mesh or one DOM layer.
//
// - createCinemaFrame(doc): letterbox bars, a title card and a coloured flash. DOM, transform and
//   opacity only; every layer goes back to hidden when its animation ends.
// - createReachingArms(scene): pale arms with hands that grow out of a body, writhe and draw back.
//   Two thin-instance meshes (arms, hands), ARM_COUNT instances each: two draw calls while shown.
//   Since 2026-11-30 the stand-in for the witch's own limbs (elena-limbs.js) until her model is in.
// - createRift(scene): a vertical tear of light (inner lens and a wider glow, one additive mesh with
//   vertex colours, no texture): one draw call while shown.
//
// Lifetime: the witch's cave visit (elena-fight.js prepare on arrival, dispose on leaving). Hidden
// (disabled) outside a cut; materials compile in prepare(), behind the loading picture.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {CreateCylinderVertexData} from '@babylonjs/core/Meshes/Builders/cylinderBuilder.js';
import {CreateBoxVertexData} from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

export const ARM_COUNT=22;

// ── DOM: bars, title, flash ───────────────────────────────────────────────────────────────────
export function createCinemaFrame(doc=globalThis.document){
 if(!doc?.createElement)return {bars(){},title(){},flash(){},get barsOn(){return false;},dispose(){}};
 const root=doc.createElement('div');root.className='v03-cine';root.setAttribute('aria-hidden','true');
 const top=doc.createElement('i'),bottom=doc.createElement('i');top.className='v03-cine-bar is-top';bottom.className='v03-cine-bar is-bottom';
 const card=doc.createElement('div'),kicker=doc.createElement('small'),name=doc.createElement('strong');card.className='v03-cine-title';card.hidden=true;card.append(kicker,name);
 const flash=doc.createElement('i');flash.className='v03-cine-flash';flash.hidden=true;
 root.append(top,bottom,card,flash);root.hidden=true;doc.body?.append(root);
 let on=false,skip=null,finishEnding=null;
 const onEscape=event=>{
  if(event.code!=='Escape'||event.repeat||!finishEnding)return;
  event.preventDefault();event.stopImmediatePropagation();finishEnding();
 };
 function ending(label,finish){
  finishEnding=finish;
  if(!finish){skip?.remove();skip=null;doc.defaultView?.removeEventListener?.('keydown',onEscape,true);return;}
  if(skip)return;
  skip=doc.createElement('button');skip.type='button';skip.className='v03-ending-skip';skip.textContent=label;
  skip.addEventListener('click',event=>{event.stopPropagation();finishEnding?.();});doc.body.append(skip);
  doc.defaultView?.addEventListener?.('keydown',onEscape,true);
 }
 // Bars slide in and out (CSS transition on transform); the root hides once they are out.
 top.addEventListener('transitionend',()=>{if(!on&&card.hidden&&flash.hidden)root.hidden=true;});
 card.addEventListener('animationend',()=>{card.hidden=true;card.classList.remove('is-shown');if(!on&&flash.hidden)root.hidden=true;});
 flash.addEventListener('animationend',()=>{flash.hidden=true;flash.classList.remove('is-shown');if(!on&&card.hidden)root.hidden=true;});
 const restart=node=>{node.classList.remove('is-shown');void node.offsetWidth;node.classList.add('is-shown');};
 return {
  get barsOn(){return on;},
  bars(value){value=!!value;if(value===on)return;on=value;if(on)root.hidden=false;void root.offsetWidth;root.classList.toggle('is-bars',on);},
  title(small,big){kicker.textContent=small??'';name.textContent=big??'';root.hidden=false;card.hidden=false;restart(card);},
  // color: a CSS colour; strength 0..1; ms: the whole flash.
  flash(color='#fff',strength=1,ms=420){root.hidden=false;flash.hidden=false;flash.style.setProperty('--v03-flash',color);flash.style.setProperty('--v03-flash-peak',String(strength));flash.style.setProperty('--v03-flash-ms',ms+'ms');restart(flash);},
  ending,dispose(){ending(null,null);root.remove();},
 };
}

// ── Reaching arms ────────────────────────────────────────────────────────────────────────────
function armData(){
 // Unit arm: from the origin up +y to 1, tapering; the hand is a separate piece at the tip.
 const data=CreateCylinderVertexData({height:1,diameterTop:.075,diameterBottom:.12,tessellation:7});
 data.transform(Matrix.Translation(0,.5,0));return data;
}
function handData(){
 const parts=[],add=(data,m)=>{data.transform(m);parts.push(data);};
 add(CreateBoxVertexData({width:.12,height:.13,depth:.04}),Matrix.Translation(0,.065,0));
 for(let i=0;i<4;i++){
  const finger=CreateCylinderVertexData({height:.11,diameterTop:.018,diameterBottom:.024,tessellation:5});
  const bend=Matrix.RotationX(.35*(i%2?1:.6)).multiply(Matrix.Translation(-.042+i*.028,.18,0));
  add(finger,Matrix.Translation(0,.0,0).multiply(bend));
 }
 const thumb=CreateCylinderVertexData({height:.085,diameterTop:.02,diameterBottom:.026,tessellation:5});
 add(thumb,Matrix.RotationZ(-.75).multiply(Matrix.Translation(.075,.06,.008)));
 const merged=parts[0];for(let i=1;i<parts.length;i++)merged.merge(parts[i]);
 return merged;
}
// A fixed scatter so every play looks the same (and tests can measure it). Shared with the witch's
// limbs (elena-limbs.js), which take the stand-in's place once her model is in.
export function armLayout(count){
 const rows=[];let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
 for(let i=0;i<count;i++){
  const turn=i/count*Math.PI*2+rnd()*.5,height=.25+rnd()*1.2,low=height<.55;
  rows.push({turn,height,ring:.12+rnd()*.16,rise:low?-.15+rnd()*.35:.15+rnd()*.95,length:(low?1.1:.9)+rnd()*1.1,thick:.8+rnd()*.6,delay:rnd()*.55,phase:rnd()*6.28,twist:rnd()*6.28});
 }
 return rows;
}
export function createReachingArms(scene){
 const material=new StandardMaterial('v03-elena-arms',scene);
 material.diffuseColor=Color3.FromHexString('#d9d0cb');material.emissiveColor=Color3.FromHexString('#2a0a12');material.specularColor=Color3.Black();
 const arms=new Mesh('v03-elena-arms',scene),hands=new Mesh('v03-elena-hands',scene);
 armData().applyToMesh(arms);handData().applyToMesh(hands);
 const layout=armLayout(ARM_COUNT),armMatrices=new Float32Array(16*ARM_COUNT),handMatrices=new Float32Array(16*ARM_COUNT);
 for(const mesh of [arms,hands]){mesh.material=material;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.setEnabled(false);}
 arms.thinInstanceSetBuffer('matrix',armMatrices,16,false);hands.thinInstanceSetBuffer('matrix',handMatrices,16,false);
 // Work values reused every frame (no allocation on the frame path).
 const m=new Matrix(),q=new Quaternion(),q2=new Quaternion(),s=new Vector3(),at=new Vector3(),dir=new Vector3(),tip=new Vector3(),up=Vector3.Up(),axis=new Vector3();
 let shown=false;
 return {
  meshes:[arms,hands],material,
  // x,y,z: the body's feet; size: its height scale (1 for the saint); grow 0..1 (each arm starts at
  // its own delay); t: seconds, for the writhing.
  update(x,y,z,size,grow,t){
   const visible=grow>.001;if(visible!==shown){shown=visible;arms.setEnabled(visible);hands.setEnabled(visible);}
   if(!visible)return;
   for(let i=0;i<ARM_COUNT;i++){
    const a=layout[i],k=Math.max(0,Math.min(1,(grow-a.delay*.6)/(1-a.delay*.6))),e=k*k*(3-2*k);
    const turn=a.turn+.18*Math.sin(t*1.7+a.phase),rise=a.rise+.16*Math.sin(t*2.3+a.phase*1.3);
    dir.set(Math.cos(turn)*Math.cos(rise),Math.sin(rise),Math.sin(turn)*Math.cos(rise));
    at.set(x+Math.cos(a.turn)*a.ring*size,y+a.height*size,z+Math.sin(a.turn)*a.ring*size);
    // Rotation taking +y to dir, then a twist about it.
    Vector3.CrossToRef(up,dir,axis);const sin=axis.length(),cos=Vector3.Dot(up,dir);
    if(sin<1e-5)q.copyFromFloats(0,0,0,1);else{axis.scaleInPlace(1/sin);Quaternion.RotationAxisToRef(axis,Math.atan2(sin,cos),q);}
    Quaternion.RotationAxisToRef(dir,a.twist+.4*Math.sin(t*1.3+a.phase),q2);q2.multiplyToRef(q,q);
    const length=Math.max(.001,a.length*size*e),thick=a.thick*size*(.35+.65*e);
    s.set(thick,length,thick);Matrix.ComposeToRef(s,q,at,m);m.copyToArray(armMatrices,16*i);
    tip.copyFrom(dir).scaleInPlace(length).addInPlace(at);
    s.setAll(Math.max(.001,size*e*(.9+.3*a.thick)));Matrix.ComposeToRef(s,q,tip,m);m.copyToArray(handMatrices,16*i);
   }
   arms.thinInstanceBufferUpdated('matrix');hands.thinInstanceBufferUpdated('matrix');
  },
  hide(){if(shown){shown=false;arms.setEnabled(false);hands.setEnabled(false);}},
  // The instanced variant (thin instances are drawn with it; without the option a plain one was built).
  prepare(){return Promise.all([arms,hands].map(mesh=>material.forceCompilationAsync(mesh,{useInstances:true}).catch(()=>{})));},
  dispose(){arms.dispose();hands.dispose();material.dispose();},
 };
}

// ── The rift (multi-layer rotating vortex shader + floating shards + floor glow + light pillar) ─
const RIFT_VS=`precision highp float;
attribute vec3 position;attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 vUv;
void main(){vUv=uv;gl_Position=worldViewProjection*vec4(position,1.0);}`;
const RIFT_FS=`precision highp float;
varying vec2 vUv;
uniform float riftTime,riftOpen,riftGlow;
void main(){
 vec2 p=(vUv-0.5)*2.0;
 float vy=p.y;
 float zigzag=0.065*sin(vy*11.0+riftTime*3.4)+0.032*cos(vy*23.0-riftTime*5.2);
 float tear=pow(max(0.0,1.0-vy*vy),0.68);
 float x=(p.x-zigzag)/max(0.04,tear);
 float d=length(vec2(x*1.35,vy*0.88));
 float angle=atan(vy,x*1.1+1e-5);
 float swirl=0.5+0.5*sin(angle*4.0-d*9.0+riftTime*5.4);
 float swirl2=0.5+0.5*cos(angle*6.0+d*13.0-riftTime*3.9);
 float core=1.0-smoothstep(0.0,0.46,d);
 float rim=smoothstep(0.28,0.62,d)*(1.0-smoothstep(0.62,0.96,d));
 float outer=1.0-smoothstep(0.55,1.08,d);
 vec3 abyss=vec3(0.04,0.01,0.10);
 vec3 violet=vec3(0.54,0.22,0.98);
 vec3 edge=vec3(0.97,0.91,1.00);
 vec3 col=mix(abyss,violet,swirl*0.65+swirl2*0.35);
 col=mix(col,edge,rim*(0.75+0.25*swirl2));
 col+=violet*outer*0.42;
 float alpha=clamp((core*0.95+rim*1.15+outer*0.38)*smoothstep(0.0,0.18,riftOpen),0.0,1.0);
 if(alpha<0.015)discard;
 gl_FragColor=vec4(col*riftGlow,alpha);
}`;
const RIFT_FX_VS=`precision highp float;
attribute vec3 position;attribute vec4 color;
uniform mat4 worldViewProjection;
uniform float riftTime,riftStyle;
varying vec4 vCol;
void main(){
 vec3 p=position;
 if(riftStyle>0.5&&riftStyle<1.5){
  float ang=riftTime*1.35+p.y*2.4;
  float c=cos(ang),s=sin(ang);
  p.xz=mat2(c,-s,s,c)*p.xz;
  p.y+=0.08*sin(riftTime*2.8+p.x*5.0+p.z*5.0);
 }else if(riftStyle>1.5){
  float ang=riftTime*0.95;
  float c=cos(ang),s=sin(ang);
  p.xz=mat2(c,-s,s,c)*p.xz;
 }
 vCol=color;
 gl_Position=worldViewProjection*vec4(p,1.0);
}`;
const RIFT_FX_FS=`precision highp float;
varying vec4 vCol;
uniform float riftGlow,riftAlpha;
void main(){
 float a=vCol.a*riftAlpha;
 if(a<0.01)discard;
 gl_FragColor=vec4(vCol.rgb*riftGlow,a);
}`;
function riftPlaneData(){
 const data=new VertexData();
 data.positions=[-.95,0,0,.95,0,0,.95,1,0,-.95,1,0];
 data.uvs=[0,0,1,0,1,1,0,1];
 data.normals=[0,0,1,0,0,1,0,0,1,0,0,1];
 data.indices=[0,1,2,0,2,3];
 return data;
}
function shardData(){
 const positions=[],colors=[],indices=[];
 let seed=17;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
 for(let i=0;i<14;i++){
  const a=i/14*Math.PI*2+rnd()*.35,rad=.48+rnd()*.45,y=.12+rnd()*.78,sz=.045+rnd()*.045;
  const cx=Math.cos(a)*rad,cz=Math.sin(a)*rad,base=positions.length/3;
  const col=i%2?[.95,.86,1,.92]:[.62,.28,1,.88];
  const pts=[[cx,y+sz*1.6,cz],[cx+sz,y,cz],[cx,y,cz+sz],[cx-sz,y,cz],[cx,y,cz-sz],[cx,y-sz*1.6,cz]];
  for(const p of pts){positions.push(...p);colors.push(...col);}
  for(let s=0;s<4;s++){const b=base+1+s,c=base+1+(s+1)%4;indices.push(base,b,c,base+5,c,b);}
 }
 const data=new VertexData();data.positions=positions;data.colors=colors;data.indices=indices;return data;
}
function groundDiscData(){
 const positions=[],colors=[],indices=[],segs=32;
 positions.push(0,.04,0);colors.push(.55,.22,.98,.55);
 for(let i=0;i<=segs;i++){
  const a=i/segs*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
  positions.push(c*.55,.04,s*.55);colors.push(.78,.48,1,.42);
  positions.push(c*1.15,.04,s*1.15);colors.push(.42,.12,.85,0);
 }
 for(let i=0;i<segs;i++){
  const a=1+i*2,b=a+2;
  indices.push(0,a,b,a,a+1,b,b,a+1,b+1);
 }
 const data=new VertexData();data.positions=positions;data.colors=colors;data.indices=indices;return data;
}
function pillarData(){
 const positions=[],colors=[],indices=[],segs=20;
 for(let i=0;i<=segs;i++){
  const a=i/segs*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
  positions.push(c*.72,0,s*.72);colors.push(.72,.38,1,.65);
  positions.push(c*.92,.55,s*.92);colors.push(.94,.78,1,.42);
  positions.push(c*1.15,1,s*1.15);colors.push(.55,.22,1,0);
 }
 for(let i=0;i<segs;i++){
  const a=i*3,b=a+3;
  indices.push(a,b,a+1,a+1,b,b+1,a+1,b+1,a+2,a+2,b+1,b+2);
 }
 const data=new VertexData();data.positions=positions;data.colors=colors;data.indices=indices;return data;
}
export function createRift(scene){
 const material=new ShaderMaterial('v03-elena-rift',scene,{vertexSource:RIFT_VS,fragmentSource:RIFT_FS},{
  attributes:['position','uv'],uniforms:['worldViewProjection','riftTime','riftOpen','riftGlow'],needAlphaBlending:true});
 material.backFaceCulling=false;material.disableDepthWrite=true;material.alphaMode=2;
 material.setFloat('riftTime',0);material.setFloat('riftOpen',0);material.setFloat('riftGlow',1);
 const fxMat=new ShaderMaterial('v03-elena-rift-fx',scene,{vertexSource:RIFT_FX_VS,fragmentSource:RIFT_FX_FS},{
  attributes:['position','color'],uniforms:['worldViewProjection','riftTime','riftStyle','riftGlow','riftAlpha'],needAlphaBlending:true});
 fxMat.backFaceCulling=false;fxMat.disableDepthWrite=true;fxMat.alphaMode=1;
 fxMat.setFloat('riftTime',0);fxMat.setFloat('riftStyle',0);fxMat.setFloat('riftGlow',1);fxMat.setFloat('riftAlpha',1);
 fxMat.onBindObservable.add(mesh=>{
  const e=fxMat.getEffect();if(!e)return;
  e.setFloat('riftTime',mesh._riftTime??0);e.setFloat('riftStyle',mesh._riftStyle??0);
  e.setFloat('riftGlow',mesh._riftGlow??1);e.setFloat('riftAlpha',mesh._riftAlpha??1);
 });
 const mesh=new Mesh('v03-elena-rift',scene);riftPlaneData().applyToMesh(mesh);
 mesh.material=material;mesh.isPickable=false;mesh.setEnabled(false);mesh.billboardMode=Mesh.BILLBOARDMODE_Y;
 const shards=new Mesh('v03-elena-rift-shards',scene);shardData().applyToMesh(shards);
 shards.material=fxMat;shards.isPickable=false;shards.setEnabled(false);shards._riftStyle=1;
 const groundGlow=new Mesh('v03-elena-rift-ground',scene);groundDiscData().applyToMesh(groundGlow);
 groundGlow.material=fxMat;groundGlow.isPickable=false;groundGlow.setEnabled(false);groundGlow._riftStyle=2;
 const pillar=new Mesh('v03-elena-rift-pillar',scene);pillarData().applyToMesh(pillar);
 pillar.material=fxMat;pillar.isPickable=false;pillar.setEnabled(false);pillar._riftStyle=2;
 let shown=false,pillarShown=false,clock=0;
 return {
  mesh,material,meshes:[mesh,shards,groundGlow,pillar],
  // open 0..1 (height tears first, then width opens into a rotating amethyst vortex); height in metres.
  set(x,y,z,open,{height=2.8,glow=1,time=null}={}){
   const visible=open>.001;
   if(visible!==shown){shown=visible;mesh.setEnabled(visible);shards.setEnabled(visible);groundGlow.setEnabled(visible);}
   if(!visible)return;
   clock=Number.isFinite(time)?time:clock+.016;
   const tall=Math.min(1,open*1.65),wide=Math.max(.04,Math.min(1,(open-.2)/.8));
   mesh.position.set(x,y,z);mesh.scaling.set(.78*wide,height*tall,1);
   material.setFloat('riftTime',clock);material.setFloat('riftOpen',open);material.setFloat('riftGlow',glow);
   shards.position.set(x,y,z);shards.scaling.set(.85+.35*wide,height*tall,.85+.35*wide);
   shards._riftTime=clock;shards._riftGlow=glow;shards._riftAlpha=Math.min(1,open*1.3);
   groundGlow.position.set(x,y,z);groundGlow.scaling.set(1.15*wide+.3,1,1.15*wide+.3);
   groundGlow._riftTime=clock;groundGlow._riftGlow=glow;groundGlow._riftAlpha=Math.min(1,open*1.2);
  },
  // Vertical amethyst light pillar / transmutation aura for Joachim's arrival, Elena's turn, and departure dissolve.
  setPillar(x,y,z,strength,{height=2.4,radius=1.1,glow=1.15,time=null}={}){
   const visible=strength>.01;
   if(visible!==pillarShown){pillarShown=visible;pillar.setEnabled(visible);}
   if(!visible)return;
   const t=Number.isFinite(time)?time:clock;
   pillar.position.set(x,y,z);pillar.scaling.set(radius,height,radius);
   pillar._riftTime=t;pillar._riftGlow=glow;pillar._riftAlpha=Math.min(1,strength);
  },
  hide(){
   if(shown){shown=false;mesh.setEnabled(false);shards.setEnabled(false);groundGlow.setEnabled(false);}
   if(pillarShown){pillarShown=false;pillar.setEnabled(false);}
  },
  prepare(){return Promise.all([material.forceCompilationAsync(mesh).catch(()=>{}),fxMat.forceCompilationAsync(shards).catch(()=>{})]);},
  dispose(){mesh.dispose();shards.dispose();groundGlow.dispose();pillar.dispose();material.dispose();fxMat.dispose();},
 };
}
