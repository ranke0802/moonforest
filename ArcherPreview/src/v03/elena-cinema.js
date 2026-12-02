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

// ── The rift ─────────────────────────────────────────────────────────────────────────────────
function riftData(){
 const rows=26,positions=[],colors=[],indices=[];
 let seed=11;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
 // Two lenses: the tear itself (width 1) and its glow (width 3.2, dimmer). Columns: edge, mid, core, mid, edge.
 const lens=(width,core,mid,depth)=>{
  const base=positions.length/3,offsets=[];for(let r=0;r<=rows;r++)offsets.push((rnd()-.5)*.16);
  for(let r=0;r<=rows;r++){
   const v=r/rows,profile=Math.pow(Math.sin(Math.PI*v),.75),cx=offsets[r]*(1-Math.abs(v-.5)),w=width*.5*profile;
   for(const [u,c] of [[-1,0],[-.45,mid],[0,core],[.45,mid],[1,0]]){
    positions.push(cx+u*w,v,depth);
    const rgb=c===0?[0,0,0]:c===core?[.95*c,.86*c,1*c]:[.55*c,.3*c,1*c];colors.push(...rgb,1);
   }
  }
  for(let r=0;r<rows;r++)for(let c=0;c<4;c++){const a=base+r*5+c,b=a+5;indices.push(a,b,a+1,a+1,b,b+1);}
 };
 lens(3.2,.32,.2,.01);lens(1,1,.7,0);
 const data=new VertexData();data.positions=positions;data.colors=colors;data.indices=indices;
 data.normals=new Array(positions.length).fill(0).map((_,i)=>i%3===2?1:0);
 return data;
}
export function createRift(scene){
 const material=new StandardMaterial('v03-elena-rift',scene);
 material.disableLighting=true;material.diffuseColor=Color3.Black();material.specularColor=Color3.Black();material.emissiveColor=Color3.White();
 material.alphaMode=1;material.alpha=.999;material.disableDepthWrite=true;material.backFaceCulling=false;
 const mesh=new Mesh('v03-elena-rift',scene);riftData().applyToMesh(mesh);mesh.useVertexColors=true;mesh.hasVertexAlpha=false;
 mesh.material=material;mesh.isPickable=false;mesh.setEnabled(false);mesh.billboardMode=Mesh.BILLBOARDMODE_Y;
 let shown=false;
 return {
  mesh,material,
  // open 0..1 (height grows first, then the width); glow multiplies its light; height in metres.
  set(x,y,z,open,{height=2.8,glow=1}={}){
   const visible=open>.001;if(visible!==shown){shown=visible;mesh.setEnabled(visible);}
   if(!visible)return;
   const tall=Math.min(1,open*1.6),wide=Math.max(.02,Math.min(1,(open-.25)/.75));
   mesh.position.set(x,y,z);mesh.scaling.set(.55*wide,height*tall,1);
   material.emissiveColor.set(glow,glow*.92,glow);
  },
  hide(){if(shown){shown=false;mesh.setEnabled(false);}},
  prepare(){return material.forceCompilationAsync(mesh).catch(()=>{});},
  dispose(){mesh.dispose();material.dispose();},
 };
}
