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
import {prepareModelShaders} from '../boss-shader-warmup.js';

export const ARM_COUNT=22;

// ── DOM: bars, title, flash ───────────────────────────────────────────────────────────────────
export function createCinemaFrame(doc=globalThis.document){
 if(!doc?.createElement)return {bars(){},title(){},flash(){},shade(){},wipe(){},ending(){},get barsOn(){return false;},dispose(){}};
 const root=doc.createElement('div');root.className='v03-cine';root.setAttribute('aria-hidden','true');
 const top=doc.createElement('i'),bottom=doc.createElement('i');top.className='v03-cine-bar is-top';bottom.className='v03-cine-bar is-bottom';
 const card=doc.createElement('div'),kicker=doc.createElement('small'),name=doc.createElement('strong');card.className='v03-cine-title';card.hidden=true;card.append(kicker,name);
 const flash=doc.createElement('i');flash.className='v03-cine-flash';flash.hidden=true;
 // The black a cut breathes through, and a band of moonlight that crosses the picture (0.4, Elena's turn).
 const black=doc.createElement('i'),moon=doc.createElement('i');black.className='v03-cine-shade';black.hidden=true;moon.className='v03-cine-wipe';moon.hidden=true;let shade=0;
 root.append(black,moon,top,bottom,card,flash);root.hidden=true;doc.body?.append(root);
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
 top.addEventListener('transitionend',()=>{if(!on&&card.hidden&&flash.hidden&&!shade)root.hidden=true;});
 card.addEventListener('animationend',()=>{card.hidden=true;card.classList.remove('is-shown');if(!on&&flash.hidden)root.hidden=true;});
 flash.addEventListener('animationend',()=>{flash.hidden=true;flash.classList.remove('is-shown');if(!on&&card.hidden)root.hidden=true;});
 moon.addEventListener('animationend',()=>{moon.hidden=true;moon.classList.remove('is-shown');});
 const restart=node=>{node.classList.remove('is-shown');void node.offsetWidth;node.classList.add('is-shown');};
 return {
  get barsOn(){return on;},
  bars(value){value=!!value;if(value===on)return;on=value;if(on)root.hidden=false;void root.offsetWidth;root.classList.toggle('is-bars',on);},
  title(small,big){kicker.textContent=small??'';name.textContent=big??'';root.hidden=false;card.hidden=false;restart(card);},
  // color: a CSS colour; strength 0..1; ms: the whole flash.
  flash(color='#fff',strength=1,ms=420){root.hidden=false;flash.hidden=false;flash.style.setProperty('--v03-flash',color);flash.style.setProperty('--v03-flash-peak',String(strength));flash.style.setProperty('--v03-flash-ms',ms+'ms');restart(flash);},
  // 0..1, written only when it changes; out of the page at 0.
  shade(v){v=v<=.004?0:v>=.996?1:Math.round(v*50)/50;if(v===shade)return;if(!shade)root.hidden=black.hidden=false;shade=v;black.style.opacity=String(v);if(!v)black.hidden=true;},
  wipe(){root.hidden=moon.hidden=false;restart(moon);},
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

// ── The rift (ethereal painterly dimensional tear + soft floating starlight motes + mist veil + transmutation seal) ─
const RIFT_VS=`precision highp float;
attribute vec3 position;attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 vUv;
void main(){vUv=uv;gl_Position=worldViewProjection*vec4(position,1.0);}`;
const RIFT_FS=`precision highp float;
varying vec2 vUv;
uniform float riftTime,riftOpen,riftGlow;
float rHash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float rNoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
 return mix(mix(rHash(i),rHash(i+vec2(1.,0.)),u.x),mix(rHash(i+vec2(0.,1.)),rHash(i+vec2(1.,1.)),u.x),u.y);}
float rFbm(vec2 p){return rNoise(p)*.62+rNoise(p*2.15+vec2(7.3,-4.1))*.38;}
void main(){
 vec2 p=(vUv-0.5)*2.0;
 float vy=p.y;
 float wave=0.038*sin(vy*4.2-riftTime*2.1)+0.018*cos(vy*8.6+riftTime*3.0);
 // Smooth almond-shaped dimensional aperture that opens organically from a hairline slit.
 float aperture=pow(max(0.0,1.0-vy*vy),0.58);
 float x=(p.x-wave)/max(0.035,aperture);
 float d=length(vec2(x*1.28,vy*0.92));
 float ang=atan(vy,x*1.1+1e-5);
 float neb=rFbm(vec2(ang*1.8-riftTime*0.55,d*3.4-riftTime*0.85));
 float wispy=rFbm(vec2(p.x*3.2+riftTime*0.45,vy*4.4-riftTime*1.1));
 float core=1.0-smoothstep(0.0,0.48,d);
 float innerRim=smoothstep(0.32,0.58,d)*(1.0-smoothstep(0.58,0.88,d));
 float halo=1.0-smoothstep(0.45,1.05,d);
 vec3 abyss=vec3(0.025,0.012,0.075);
 vec3 nebula=vec3(0.40,0.18,0.84);
 vec3 lilac=vec3(0.76,0.60,1.00);
 vec3 moonRim=vec3(0.94,0.90,1.00);
 vec3 col=mix(abyss,nebula,neb*0.72);
 col=mix(col,lilac,smoothstep(0.42,0.82,wispy)*0.45*(1.0-core*0.55));
 col=mix(col,moonRim,innerRim*(0.55+0.45*wispy));
 col+=nebula*halo*0.48;
 float edgeFade=smoothstep(1.04,0.62,d)*smoothstep(1.0,0.78,abs(vy));
 float openFade=smoothstep(0.0,0.22,riftOpen);
 float alpha=clamp((core*0.92+innerRim*0.85+halo*0.46)*edgeFade*openFade,0.0,1.0);
 if(alpha<0.01)discard;
 gl_FragColor=vec4(col*riftGlow,alpha);
}`;
// Soft GPU starlight motes orbiting the rift/cocoon (zero sharp polygon edges!).
const RIFT_MOTE_VS=`precision highp float;
attribute vec3 position;attribute vec2 uv;attribute vec4 color;
uniform mat4 world,view,viewProjection;
uniform float riftTime,riftHeight,riftRadius;
varying vec2 vUv;varying vec4 vCol;
void main(){
 // position.xyz encodes seed (angle, normHeight, radiusFrac); uv encodes quad corner (-1..1)
 float seed=position.x*6.28318;
 float ang=seed+riftTime*(0.65+0.45*position.z);
 float rad=(0.38+0.62*position.z)*riftRadius;
 float y=fract(position.y+riftTime*(0.09+0.07*position.z))*riftHeight;
 float taper=0.55+0.45*sin(clamp(y/max(riftHeight,0.1),0.0,1.0)*3.14159);
 vec3 center=(world*vec4(cos(ang)*rad*taper,y,sin(ang)*rad*taper,1.0)).xyz;
 vec3 right=vec3(view[0][0],view[1][0],view[2][0]);
 vec3 up=vec3(view[0][1],view[1][1],view[2][1]);
 float twinkle=0.72+0.28*sin(riftTime*3.6+seed*3.0);
 // A grain that drifts before the lens stays a grain: beside Vivian's face one was a white ball (2026-12-29).
 float near=clamp(-(view*vec4(center,1.0)).z/5.0,0.12,1.0);
 float sz=(0.045+0.055*position.z)*twinkle*near;
 vec3 wp=center+(right*(uv.x*2.0-1.0)+up*(uv.y*2.0-1.0))*sz;
 vUv=uv;vCol=vec4(color.rgb,color.a*twinkle*smoothstep(0.0,0.14,y/max(riftHeight,0.1))*smoothstep(1.0,0.80,y/max(riftHeight,0.1)));
 gl_Position=viewProjection*vec4(wp,1.0);
}`;
const RIFT_MOTE_FS=`precision highp float;
varying vec2 vUv;varying vec4 vCol;
uniform float riftGlow,riftAlpha;
void main(){
 vec2 d=vUv*2.0-1.0;float r2=dot(d,d);if(r2>1.0)discard;
 float spark=exp(-r2*10.0)+exp(-r2*2.8)*0.45;
 float a=spark*vCol.a*riftAlpha;
 if(a<0.01)discard;
 gl_FragColor=vec4(vCol.rgb*riftGlow*1.15,clamp(a,0.0,1.0));
}`;
// Smooth mist veil, floor ripple pool, and transmutation arcane seal (1 shader, 0 hard edges).
// vFace: how squarely a side of the shaft looks at the eye. Light has no edge: where it turns away it is gone (user 2026-12-28, of what
// looks thrown together: the shaft was a cut-off cone of flat violet).
const RIFT_VEIL_VS=`precision highp float;
attribute vec3 position;attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 vUv;varying float vFace;
void main(){vUv=uv;gl_Position=worldViewProjection*vec4(position,1.0);
 vec4 n=worldViewProjection*vec4(normalize(vec3(position.x,0.0,position.z)+1e-5),0.0);vFace=abs(n.w)/max(1e-4,sqrt(n.w*n.w+n.x*n.x*.36));}`;
const RIFT_VEIL_FS=`precision highp float;
varying vec2 vUv;varying float vFace;
uniform float riftTime,riftStyle,riftGlow,riftAlpha;
uniform vec3 riftColorA,riftColorB;
float vHash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float vNoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
 return mix(mix(vHash(i),vHash(i+vec2(1.,0.)),u.x),mix(vHash(i+vec2(0.,1.)),vHash(i+vec2(1.,1.)),u.x),u.y);}
void main(){
 if(riftStyle<0.5){
  // Floor mist ripple pool / arcane transmutation seal
  vec2 p=vUv*2.0-1.0;float r=length(p);if(r>1.0)discard;
  float ang=atan(p.y,p.x);
  float mist=vNoise(p*3.4+vec2(riftTime*0.35,-riftTime*0.28));
  // Swells that run out over the stone, broken and uneven.
  vec2 way=vec2(cos(ang),sin(ang));float bend=(vNoise(way*2.3+riftTime*.25)-.5)*.24,torn=smoothstep(.30,.72,vNoise(way*4.1-riftTime*.5));
  float outerRing=exp(-pow((r+bend-(.40+.45*fract(riftTime*.55)))*13.0,2.0))*torn*(1.-fract(riftTime*.55));
  float innerRing=exp(-pow((r+bend*.8-(.40+.45*fract(riftTime*.55+.5)))*13.0,2.0))*torn*(1.-fract(riftTime*.55+.5));
  float pool=smoothstep(1.0,0.08,r)*(0.45+0.55*mist);
  float a=(pool*0.42+outerRing*0.58+innerRing*0.44)*riftAlpha;
  if(a<0.008)discard;
  vec3 col=mix(riftColorA,riftColorB,clamp(outerRing+innerRing+pool*0.35,0.0,1.0));
  gl_FragColor=vec4(col*riftGlow,clamp(a,0.0,1.0));
 }else{
  // Silky rising moonlight / sorrow transmutation veil cylinder
  float y=vUv.y;
  float reach=.55+.45*vNoise(vec2(vUv.x*9.0,riftTime*.5)),band=smoothstep(0.0,0.10,y)*pow(max(0.,1.-y/reach),1.35);
  float strandA=vNoise(vec2(vUv.x*8.0+riftTime*0.65,y*3.2-riftTime*1.35));
  float strandB=vNoise(vec2(vUv.x*14.0-riftTime*0.95,y*5.5-riftTime*2.0));
  float silk=smoothstep(0.28,0.84,strandA*0.65+strandB*0.35);
  float swirl=0.65+0.35*sin(vUv.x*18.849-y*7.0+riftTime*3.6);
  float fine=vNoise(vec2(vUv.x*46.0+strandA*1.5,y*2.2-riftTime*2.6)),thread=smoothstep(.62,.95,fine);
  float a=band*(0.07+0.80*silk*swirl+.55*thread)*smoothstep(.05,.85,vFace)*riftAlpha;
  if(a<0.008)discard;
  vec3 col=mix(riftColorA,riftColorB,clamp(silk*0.55+thread*.6+0.35*(1.0-y)*(1.0-y),0.,1.));
  gl_FragColor=vec4(col*riftGlow,clamp(a,0.0,1.0));
 }
}`;
function riftPlaneData(){
 const data=new VertexData();
 data.positions=[-.95,0,0,.95,0,0,.95,1,0,-.95,1,0];
 data.uvs=[0,0,1,0,1,1,0,1];
 data.normals=[0,0,1,0,0,1,0,0,1,0,0,1];
 data.indices=[0,1,2,0,2,3];
 return data;
}
function moteData(){
 const positions=[],uvs=[],colors=[],indices=[],count=30;
 let seed=17;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
 for(let i=0;i<count;i++){
  const a=i/count+rnd()*0.06,y=rnd(),r=rnd();
  const base=i*4;
  const col=i%3===0?[0.96,0.92,1.0,0.90]:i%3===1?[0.74,0.52,1.0,0.85]:[0.54,0.34,0.98,0.78];
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
   positions.push(a,y,r);uvs.push(u,v);colors.push(...col);
  }
  indices.push(base,base+1,base+2,base,base+2,base+3);
 }
 const data=new VertexData();data.positions=positions;data.uvs=uvs;data.colors=colors;data.indices=indices;return data;
}
function groundDiscData(){
 const data=new VertexData();
 data.positions=[-1.2,.04,-1.2,1.2,.04,-1.2,1.2,.04,1.2,-1.2,.04,1.2];
 data.uvs=[0,0,1,0,1,1,0,1];
 data.indices=[0,1,2,0,2,3];
 return data;
}
function pillarData(){
 const positions=[],uvs=[],indices=[],segs=24;
 for(let i=0;i<=segs;i++){
  const u=i/segs,a=u*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
  positions.push(c*.76,0,s*.76);uvs.push(u,0);
  positions.push(c*.92,.55,s*.92);uvs.push(u,.55);
  positions.push(c*1.18,1,s*1.18);uvs.push(u,1);
 }
 for(let i=0;i<segs;i++){
  const a=i*3,b=a+3;
  indices.push(a,b,a+1,a+1,b,b+1,a+1,b+1,a+2,a+2,b+1,b+2);
 }
 const data=new VertexData();data.positions=positions;data.uvs=uvs;data.indices=indices;return data;
}
export function createRift(scene){
 const material=new ShaderMaterial('v03-elena-rift',scene,{vertexSource:RIFT_VS,fragmentSource:RIFT_FS},{
  attributes:['position','uv'],uniforms:['worldViewProjection','riftTime','riftOpen','riftGlow'],needAlphaBlending:true});
 material.backFaceCulling=false;material.disableDepthWrite=true;material.alphaMode=2;
 material.setFloat('riftTime',0);material.setFloat('riftOpen',0);material.setFloat('riftGlow',1);
 const moteMat=new ShaderMaterial('v03-elena-rift-motes',scene,{vertexSource:RIFT_MOTE_VS,fragmentSource:RIFT_MOTE_FS},{
  attributes:['position','uv','color'],uniforms:['world','view','viewProjection','riftTime','riftHeight','riftRadius','riftGlow','riftAlpha'],needAlphaBlending:true});
 moteMat.backFaceCulling=false;moteMat.disableDepthWrite=true;moteMat.alphaMode=1;
 moteMat.setFloat('riftTime',0);moteMat.setFloat('riftHeight',2.8);moteMat.setFloat('riftRadius',1.0);moteMat.setFloat('riftGlow',1);moteMat.setFloat('riftAlpha',1);
 const veilMat=new ShaderMaterial('v03-elena-rift-fx',scene,{vertexSource:RIFT_VEIL_VS,fragmentSource:RIFT_VEIL_FS},{
  attributes:['position','uv'],uniforms:['worldViewProjection','riftTime','riftStyle','riftGlow','riftAlpha','riftColorA','riftColorB'],needAlphaBlending:true});
 veilMat.backFaceCulling=false;veilMat.disableDepthWrite=true;veilMat.alphaMode=1;
 const defaultColA=new Color3(.48,.22,.92),defaultColB=new Color3(.92,.82,1.0);
 const deepColA=new Color3(.26,.08,.62),deepColB=new Color3(.62,.36,1.0); // the suppressor's own: mana, not moonlight
 const turnColA=new Color3(.64,.10,.42),turnColB=new Color3(.98,.64,1.0);
 veilMat.setFloat('riftTime',0);veilMat.setFloat('riftStyle',0);veilMat.setFloat('riftGlow',1);veilMat.setFloat('riftAlpha',1);
 veilMat.setColor3('riftColorA',defaultColA);veilMat.setColor3('riftColorB',defaultColB);
 veilMat.onBindObservable.add(mesh=>{
  const e=veilMat.getEffect();if(!e)return;
  e.setFloat('riftTime',mesh._riftTime??0);e.setFloat('riftStyle',mesh._riftStyle??0);
  e.setFloat('riftGlow',mesh._riftGlow??1);e.setFloat('riftAlpha',mesh._riftAlpha??1);
  e.setColor3('riftColorA',mesh._riftColA??defaultColA);e.setColor3('riftColorB',mesh._riftColB??defaultColB);
 });
 const mesh=new Mesh('v03-elena-rift',scene);riftPlaneData().applyToMesh(mesh);
 mesh.material=material;mesh.isPickable=false;mesh.applyFog=false;mesh.setEnabled(false);mesh.billboardMode=Mesh.BILLBOARDMODE_Y;
 const shards=new Mesh('v03-elena-rift-shards',scene);moteData().applyToMesh(shards);
 shards.material=moteMat;shards.isPickable=false;shards.applyFog=false;shards.alwaysSelectAsActiveMesh=true;shards.setEnabled(false);
 const groundGlow=new Mesh('v03-elena-rift-ground',scene);groundDiscData().applyToMesh(groundGlow);
 groundGlow.material=veilMat;groundGlow.isPickable=false;groundGlow.applyFog=false;groundGlow.setEnabled(false);groundGlow._riftStyle=0;
 const pillar=new Mesh('v03-elena-rift-pillar',scene);pillarData().applyToMesh(pillar);
 pillar.material=veilMat;pillar.isPickable=false;pillar.applyFog=false;pillar.setEnabled(false);pillar._riftStyle=1;
 let shown=false,pillarShown=false,sealShown=false,clock=0;
 return {
  mesh,material,meshes:[mesh,shards,groundGlow,pillar],
  // open 0..1 (height tears first, then width opens into a smooth cosmic amethyst aperture); height in metres.
  set(x,y,z,open,{height=2.8,glow=1,time=null}={}){
   const visible=open>.001;
   if(visible!==shown){shown=visible;mesh.setEnabled(visible);shards.setEnabled(visible);if(!sealShown)groundGlow.setEnabled(visible);}
   if(!visible)return;
   clock=Number.isFinite(time)?time:clock+.016;
   const tall=Math.min(1,open*1.55),wide=Math.max(.04,Math.min(1,(open-.18)/.82));
   mesh.position.set(x,y,z);mesh.scaling.set(.82*wide,height*tall,1);
   material.setFloat('riftTime',clock);material.setFloat('riftOpen',open);material.setFloat('riftGlow',glow);
   shards.position.set(x,y,z);shards.scaling.setAll(1);
   moteMat.setFloat('riftTime',clock);moteMat.setFloat('riftHeight',height*tall);moteMat.setFloat('riftRadius',.75+.45*wide);
   moteMat.setFloat('riftGlow',glow);moteMat.setFloat('riftAlpha',Math.min(1,open*1.25));
   if(!sealShown){
    groundGlow.position.set(x,y,z);groundGlow.scaling.set(1.2*wide+.4,1,1.2*wide+.4);
    groundGlow._riftTime=clock;groundGlow._riftGlow=glow*.95;groundGlow._riftAlpha=Math.min(1,open*1.15);
    groundGlow._riftColA=defaultColA;groundGlow._riftColB=defaultColB;
   }
  },
  // Vertical amethyst/crimson veil & transmutation aura for Elena's turn, Joachim's shroud, and departure dissolve.
  setPillar(x,y,z,strength,{height=2.4,radius=1.1,glow=1.15,time=null,crimson=false,deep=false,seal=false,motes=false}={}){
   const visible=strength>.01;
   if(visible!==pillarShown){pillarShown=visible;pillar.setEnabled(visible);}
   const wantSeal=visible&&seal;
   if(wantSeal!==sealShown){
    sealShown=wantSeal;
    groundGlow.setEnabled(wantSeal||shown);
   }
   // motes: the grains of light alone, without anything on the floor (what is left of the witch as she comes apart).
   if(!shown){const wantMotes=visible&&(seal||motes);if(shards.isEnabled()!==wantMotes)shards.setEnabled(wantMotes);}
   if(!visible)return;
   const t=Number.isFinite(time)?time:clock;
   const colA=crimson?turnColA:deep?deepColA:defaultColA,colB=crimson?turnColB:deep?deepColB:defaultColB;
   pillar.position.set(x,y,z);pillar.scaling.set(radius,height,radius);
   pillar._riftTime=t;pillar._riftGlow=glow;pillar._riftAlpha=Math.min(1,strength);
   pillar._riftColA=colA;pillar._riftColB=colB;
   if(wantSeal){
    groundGlow.position.set(x,y,z);groundGlow.scaling.set(radius*1.65,1,radius*1.65);
    groundGlow._riftTime=t;groundGlow._riftGlow=glow*1.15;groundGlow._riftAlpha=Math.min(1,strength*1.1);
    groundGlow._riftColA=colA;groundGlow._riftColB=colB;
   }
   if(seal||motes){
    if(!shown){
     shards.position.set(x,y,z);shards.scaling.setAll(1);
     moteMat.setFloat('riftTime',t*1.35);moteMat.setFloat('riftHeight',height);moteMat.setFloat('riftRadius',radius*1.15);
     moteMat.setFloat('riftGlow',glow*1.2);moteMat.setFloat('riftAlpha',Math.min(1,strength));
    }
   }
  },
  hide(){
   if(!shown)shards.setEnabled(false);
   if(shown){shown=false;mesh.setEnabled(false);shards.setEnabled(false);groundGlow.setEnabled(false);}
   if(pillarShown){pillarShown=false;pillar.setEnabled(false);}
   if(sealShown){sealShown=false;groundGlow.setEnabled(false);shards.setEnabled(false);}
  },
  prepare(){
   const all=[mesh,shards,groundGlow,pillar];
   return prepareModelShaders({meshes:all},{includeInstanceVariants:false,keepPrograms:true}).catch(()=>
    Promise.all([material.forceCompilationAsync(mesh),moteMat.forceCompilationAsync(shards),veilMat.forceCompilationAsync(groundGlow),veilMat.forceCompilationAsync(pillar)]).catch(()=>{}));
  },
  dispose(){mesh.dispose();shards.dispose();groundGlow.dispose();pillar.dispose();material.dispose();moteMat.dispose();veilMat.dispose();},
 };
}

// ── The long shadow of somebody who stands before the tear ─────────────────────────────────────
// Laid flat on the stone and drawn out from her feet: a head, shoulders, a wide hem, its edge soft (alpha of the corners, no texture). One mesh, one draw while shown.
const FIGURE=[[0,.20],[.10,.36],[.30,.33],[.55,.25],[.70,.27],[.78,.22],[.82,.10],[.87,.13],[.94,.12],[1,.02]];// [share of its length, half its width]
export function createLongShadow(scene){
 const data=new VertexData(),positions=[],colors=[],indices=[],SOFT=[[-1.45,0],[-.72,1],[0,1],[.72,1],[1.45,0]],rows=30;
 for(let i=0;i<=rows;i++){
  const t=i/rows;let k=0;while(k+2<FIGURE.length&&t>FIGURE[k+1][0])k++;const [a,w0]=FIGURE[k],[b,w1]=FIGURE[k+1],u=Math.max(0,Math.min(1,(t-a)/(b-a))),w=w0+(w1-w0)*u*u*(3-2*u),fade=(1-.55*t)*Math.min(1,(1-t)*9);
  for(const [side,dark] of SOFT){positions.push(side*w,0,t);colors.push(0,0,0,dark*fade);}
 }
 for(let i=0;i<rows;i++)for(let j=0;j<4;j++){const a=i*5+j;indices.push(a,a+1,a+5,a+1,a+6,a+5);}
 data.positions=positions;data.colors=colors;data.indices=indices;
 const mesh=new Mesh('v03-elena-long-shadow',scene),material=new StandardMaterial('v03-elena-long-shadow',scene);data.applyToMesh(mesh);
 material.disableLighting=true;material.diffuseColor=material.specularColor=Color3.Black();material.emissiveColor=Color3.FromHexString('#0a0416');material.backFaceCulling=false;material.disableDepthWrite=true;material.zOffset=-2;
 mesh.material=material;mesh.hasVertexAlpha=true;mesh.isPickable=false;mesh.applyFog=false;mesh.setEnabled(false);let shown=false;
 return {mesh,
  // From her feet, `long` metres toward yaw; dark: 0..1.
  set(x,y,z,yaw,long,dark){const on=dark>.01&&long>.05;if(on!==shown){shown=on;mesh.setEnabled(on);}if(!on)return;mesh.position.set(x,y+.014,z);mesh.rotation.y=yaw;mesh.scaling.set(1+.10*long,1,long);mesh.visibility=dark;},
  hide(){if(shown){shown=false;mesh.setEnabled(false);}},
  prepare(){return material.forceCompilationAsync(mesh).catch(()=>{});},dispose(){mesh.dispose();material.dispose();},
 };
}
