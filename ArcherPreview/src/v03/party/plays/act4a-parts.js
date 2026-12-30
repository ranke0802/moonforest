// What the plays of act 4's first half are made of (act4a-door.js, act4a-woods.js, act4a-cave.js): painted solids drawn in code, soft light that lies over things, a head that turns where
// it lies. Everything is the caller's own and goes with dispose().
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {dressProp} from '../../prop-models.js';
import {prepareModelShaders} from '../../../boss-shader-warmup.js';
import {createBossPreparation} from '../../../boss-preparation.js';

export const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v),clamp=(v,lo,hi)=>v<lo?lo:v>hi?hi:v,mix=(a,b,k)=>a+(b-a)*k;
const ready=(scene,mesh,label)=>prepareModelShaders({meshes:[mesh]},{preparation:createBossPreparation({label,scene,isCurrent:()=>!scene.isDisposed&&!mesh.isDisposed()})}).catch(()=>{});

// A place of a set before it is up: [right, ahead, up] in its frame → [x,y,z] of the world (stage-director.js spot).
export const frameOf=(set,height)=>{const s=Math.sin(set.yaw),c=Math.cos(set.yaw);return (r,a,u)=>{const x=set.at.x+c*r+s*a,z=set.at.z-s*r+c*a;return [x,(set.y??height(x,z))+u,z];};};

// ---- solids ----
// Faces with corners of their own, a colour each: {box, rod, quad, blade}; metres. mesh(): one mesh in the look of every prop (prop-models.js dressProp).
export function solids(){
 const positions=[],colors=[],indices=[],a=new Vector3(),b=new Vector3(),n=new Vector3();
 const paint=(hex,k=1)=>{const c=Color3.FromHexString(hex).toLinearSpace();return [c.r*k,c.g*k,c.b*k];};
 const face=(corners,tone)=>{const o=positions.length/3;for(const p of corners){positions.push(p[0],p[1],p[2]);colors.push(tone[0],tone[1],tone[2],1);}for(let i=1;i+1<corners.length;i++)indices.push(o,o+i,o+i+1);};
 const out={
  quad(corners,hex,k){face(corners,paint(hex,k));return out;},
  // about its middle; yaw turns it about the upright, lean: a turn about its own x first.
  box(x,y,z,w,h,d,hex,{yaw=0,lean=0,k=1}={}){
   const s=Math.sin(yaw),c=Math.cos(yaw),u=Math.sin(lean),v=Math.cos(lean),at=(i,j,l)=>{const X=i*w/2,Y=j*h/2,Z=l*d/2,Y2=Y*v-Z*u,Z2=Y*u+Z*v;return [x+X*c+Z2*s,y+Y2,z-X*s+Z2*c];},p=[];for(const i of [-1,1])for(const j of [-1,1])for(const l of [-1,1])p.push(at(i,j,l));
   for(const [q,shade] of [[[2,3,7,6],1.06],[[0,4,5,1],.78],[[1,5,7,3],1],[[0,2,6,4],.94],[[0,1,3,2],.9],[[4,6,7,5],.98]])face(q.map(i=>p[i]),paint(hex,k*shade));return out;},
  // Round, from one point to another, r1 to r2 thick.
  rod(from,to,r1,r2,hex,{sides=7,k=1,cap=true}={}){
   a.set(to[0]-from[0],to[1]-from[1],to[2]-from[2]).normalize();b.set(Math.abs(a.y)>.9?1:0,Math.abs(a.y)>.9?0:1,0);Vector3.CrossToRef(a,b,n);n.normalize();Vector3.CrossToRef(a,n,b);
   const ring=(p,r)=>Array.from({length:sides},(_,i)=>{const t=i/sides*Math.PI*2,x=Math.cos(t)*r,y=Math.sin(t)*r;return [p[0]+n.x*x+b.x*y,p[1]+n.y*x+b.y*y,p[2]+n.z*x+b.z*y];}),A=ring(from,r1),B=ring(to,r2);
   for(let i=0;i<sides;i++){const j=(i+1)%sides;face([A[i],B[i],B[j],A[j]],paint(hex,k*(.9+.12*Math.cos(i/sides*Math.PI*2))));}if(cap){face(B,paint(hex,k*1.08));face(A.reverse(),paint(hex,k*.7));}return out;},
  get triangles(){return indices.length/3;},
  mesh(scene,name,{outline='scarecrow',pixels=.4,brightness=1}={}){
   const mesh=new Mesh(name,scene),data=new VertexData(),normals=[],material=new PBRMaterial(name+'-paint',scene);VertexData.ComputeNormals(positions,indices,normals);
   // seen from either side (backFaceCulling is off): every face looks out of the thing by the way it was drawn; what lies flat looks up
   Object.assign(data,{positions,indices,normals,colors,uvs:new Array(positions.length/3*2).fill(0)});data.applyToMesh(mesh);
   material.albedoColor=Color3.White();material.metallic=0;material.roughness=1;material.backFaceCulling=false;mesh.material=material;mesh.hasVertexAlpha=false;mesh.isPickable=false;mesh.setEnabled(false);
   const materials=new Set([material]),asset={mesh,meshes:[mesh],skeletons:[],transformNodes:[],animationGroups:[],rootNodes:[mesh],own(one){if(one)materials.add(one);}};
   asset.settled=dressProp(scene,asset,{outline,pixels,brightness}).catch(()=>null);
   asset.dispose=()=>{for(const one of asset.meshes.slice())if(!one.isDisposed())one.dispose();for(const one of materials)one.dispose();};return asset;
  },
 };return out;
}

// ---- her emblem, broken ----
// The crack: across the disc (its middle .0645 over its lowest point), in metres of the model.
export const crack=(x,y)=>{const u=x*.94+(y-.0645)*.34,v=(y-.0645)*.94-x*.34;return u-.004+.0052*(Math.abs(((v*62+.3)%2+2)%2-1)*2-1)+.0022*Math.sin(v*210);};
// One mesh as two, cut where `side` changes its sign; each half its own geometry, the paint the same.
export function halve(asset,side){
 for(const mesh of asset.meshes.slice()){
  const P=mesh.getVerticesData?.('position'),I=mesh.getIndices?.();if(!P||!I)continue;const N=mesh.getVerticesData('normal'),T=mesh.getVerticesData('uv'),halves=[0,1].map(()=>({positions:[],normals:[],uvs:[],indices:[]}));
  const at=i=>({p:[P[i*3],P[i*3+1],P[i*3+2]],n:N?[N[i*3],N[i*3+1],N[i*3+2]]:[0,0,1],t:T?[T[i*2],T[i*2+1]]:[0,0],s:side(P[i*3],P[i*3+1])}),mid=(a,b)=>{const k=a.s/(a.s-b.s),l=(u,v)=>u.map((x,i)=>x+(v[i]-x)*k);return {p:l(a.p,b.p),n:l(a.n,b.n),t:l(a.t,b.t),s:0};};
  const put=(h,ring)=>{const o=h.positions.length/3;for(const v of ring){h.positions.push(...v.p);h.normals.push(...v.n);h.uvs.push(...v.t);}for(let i=1;i+1<ring.length;i++)h.indices.push(o,o+i,o+i+1);};
  for(let i=0;i<I.length;i+=3){const tri=[at(I[i]),at(I[i+1]),at(I[i+2])];for(let h=0;h<2;h++){const inside=v=>h?v.s>=0:v.s<0,ring=[];for(let k=0;k<3;k++){const a=tri[k],b=tri[(k+1)%3];if(inside(a))ring.push(a);if(inside(a)!==inside(b)&&a.s!==b.s)ring.push(mid(a,b));}if(ring.length>2)put(halves[h],ring);}}
  const other=mesh.clone(mesh.name+'-half',mesh.parent);other.makeGeometryUnique();mesh.makeGeometryUnique?.();
  for(const [one,h] of [[mesh,halves[0]],[other,halves[1]]]){const data=new VertexData();Object.assign(data,h);data.applyToMesh(one);}
  asset.meshes.push(other);if(!other.parent&&asset.rootNodes.includes(mesh))asset.rootNodes.push(other);
 }
 return asset;
}

// ---- light ----
const additive=(scene,name)=>{const paint=new StandardMaterial(name,scene);paint.disableLighting=true;paint.emissiveColor=Color3.White();paint.specularColor=Color3.Black();paint.alpha=.999;paint.alphaMode=Constants.ALPHA_ADD;paint.disableDepthWrite=true;paint.backFaceCulling=false;paint.fogEnabled=false;return paint;};
// Loose soft squares, all in one draw: a lamp behind a pane, a flame over a hand, the light a hand gives. Written anew each frame (send()), never made anew.
// over: drawn on whatever stands before it as well (light that lies on hands and cloth; cut by them it has edges).
export function softLights(scene,name,count,{over=false}={}){
 const positions=new Float32Array(count*12),colors=new Float32Array(count*16),uvs=new Float32Array(count*8),indices=[];for(let q=0;q<count;q++){uvs.set([0,0,1,0,1,1,0,1],q*8);indices.push(q*4,q*4+1,q*4+2,q*4,q*4+2,q*4+3);for(let i=0;i<4;i++)colors[q*16+i*4+3]=1;}
 const S=32,dots=new Uint8Array(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const d=Math.hypot(x-(S-1)/2,y-(S-1)/2)/(S/2-.5),v=d>=1?0:Math.round(255*(1-d*d)**2*(1-d*.35));dots.set([v,v,v,255],(y*S+x)*4);}
 const texture=RawTexture.CreateRGBATexture(dots,S,S,scene,false,false,Constants.TEXTURE_BILINEAR_SAMPLINGMODE),paint=additive(scene,name),mesh=new Mesh(name,scene),data=new VertexData();Object.assign(data,{positions,colors,uvs,indices});data.applyToMesh(mesh,true);
 paint.diffuseTexture=texture;if(over)paint.depthFunction=Constants.ALWAYS;mesh.material=paint;mesh.isPickable=false;mesh.hasVertexAlpha=false;mesh.alwaysSelectAsActiveMesh=true;mesh.metadata={scenery:true};mesh.setEnabled(false);
 const put=(q,x,y,z,ux,uy,uz,vx,vy,vz,tint,k)=>{for(let i=0;i<4;i++){const a=i===0||i===3?-1:1,b=i<2?-1:1,n=q*12+i*3,c=q*16+i*4;positions[n]=x+ux*a+vx*b;positions[n+1]=y+uy*a+vy*b;positions[n+2]=z+uz*a+vz*b;colors[c]=tint[0]*k;colors[c+1]=tint[1]*k;colors[c+2]=tint[2]*k;}};
 return {mesh,settled:ready(scene,mesh,name),
  // Toward the lens; wide, high: halves of its sides.
  spot(q,x,y,z,wide,high,tint,k){const view=scene.activeCamera?.getViewMatrix?.().m;if(!view)return;put(q,x,y,z,view[0]*wide,view[4]*wide,view[8]*wide,view[1]*high,view[5]*high,view[9]*high,tint,k);},
  // Flat on the ground (long: toward yaw).
  pool(q,x,y,z,yaw,wide,long,tint,k){const s=Math.sin(yaw),c=Math.cos(yaw);put(q,x,y,z,c*wide,0,-s*wide,s*long,0,c*long,tint,k);},
  // Upright, facing yaw.
  sheet(q,x,y,z,yaw,wide,high,tint,k){const s=Math.sin(yaw),c=Math.cos(yaw);put(q,x,y,z,c*wide,0,-s*wide,0,high,0,tint,k);},
  send(){mesh.updateVerticesData(VertexBuffer.PositionKind,positions,false,false);mesh.updateVerticesData(VertexBuffer.ColorKind,colors,false,false);},
  show(on){mesh.setEnabled(on);},dispose(){mesh.dispose();paint.dispose();texture.dispose();}};
}
// Light with a shape of its own that lies still: panes of a window on the boards, on the wall. panes: [[corner,corner,corner,corner] …], soft: how much of each pane its edge takes (0..1).
export function shapedLight(scene,name,panes,tint,{soft=.16}={}){
 const positions=[],colors=[],indices=[];
 for(const [A,B,C,D] of panes){const o=positions.length/3,steps=[0,soft,1-soft,1];for(let j=0;j<4;j++)for(let i=0;i<4;i++){const u=steps[i],v=steps[j],k=i>0&&i<3&&j>0&&j<3?1:0;for(let c=0;c<3;c++)positions.push(mix(mix(A[c],B[c],u),mix(D[c],C[c],u),v));colors.push(tint[0]*k,tint[1]*k,tint[2]*k,1);}
  for(let j=0;j<3;j++)for(let i=0;i<3;i++){const a=o+j*4+i;indices.push(a,a+1,a+5,a,a+5,a+4);}}
 const mesh=new Mesh(name,scene),paint=additive(scene,name),data=new VertexData();Object.assign(data,{positions,colors,indices});data.applyToMesh(mesh);mesh.material=paint;mesh.isPickable=false;mesh.hasVertexAlpha=false;mesh.metadata={scenery:true};mesh.setEnabled(false);
 return {mesh,settled:ready(scene,mesh,name),level(k){paint.emissiveColor.setAll(k);},show(on){mesh.setEnabled(on);},dispose(){mesh.dispose();paint.dispose();}};
}

// ---- a head that turns on what it lies on ----
// The poses of those who lie have no look (party-poses.js): neck and head are turned about their own length after the pose, and back again before the next one is laid on.
// turn(node pair, radians): once a frame, in a play's draw(); undo() first thing in update().
export function lyingHead(){
 const axis=new Vector3(),by=new Quaternion(),world=new Quaternion(),up=new Quaternion(),rows=[0,1].map(()=>({node:null,had:new Quaternion(),wrote:new Quaternion()}));
 return {
  turn(neck,head,angle){
   if(!neck?.rotationQuaternion||!head?.rotationQuaternion)return;neck.computeWorldMatrix(true);head.computeWorldMatrix(true);head.absolutePosition.subtractToRef(neck.absolutePosition,axis);if(axis.lengthSquared()<1e-8)return;axis.normalize();
   for(let i=0;i<2;i++){const node=i?head:neck,row=rows[i];row.node=node;row.had.copyFrom(node.rotationQuaternion);Quaternion.RotationAxisToRef(axis,angle*(i?.62:.38),by);node.computeWorldMatrix(true);by.multiplyToRef(node.absoluteRotationQuaternion,world);node.parent.absoluteRotationQuaternion.conjugateToRef(up);up.multiplyToRef(world,node.rotationQuaternion);node.markAsDirty();node.computeWorldMatrix(true);row.wrote.copyFrom(node.rotationQuaternion);}
  },
  undo(){for(const row of rows){if(row.node?.rotationQuaternion?.equals(row.wrote)){row.node.rotationQuaternion.copyFrom(row.had);row.node.markAsDirty();}row.node=null;}},
 };
}

// ---- hands ----
// How a hand lies: its wrist (at), the way of its fingers, where its thumb is, and what its palm looks at. read(rig, 'Left' | 'Right') says whether there is one. Nothing is made per call.
export function handOf(){
 const out={at:null,fingers:new Vector3(),thumb:new Vector3(),palm:new Vector3(),read(rig,side){
  const hand=rig?.find('mixamorig:'+side+'Hand'),finger=rig?.find('mixamorig:'+side+'HandMiddle1'),root=rig?.find('mixamorig:'+side+'HandThumb1');if(!hand||!finger)return false;
  hand.computeWorldMatrix(true);finger.computeWorldMatrix(true);out.at=hand.absolutePosition;finger.absolutePosition.subtractToRef(out.at,out.fingers);out.fingers.normalize();
  if(root){root.computeWorldMatrix(true);root.absolutePosition.subtractToRef(out.at,out.thumb);}else out.thumb.set(-out.fingers.z,0,out.fingers.x);
  square(out.thumb,out.fingers);if(side==='Right')Vector3.CrossToRef(out.thumb,out.fingers,out.palm);else Vector3.CrossToRef(out.fingers,out.thumb,out.palm);return true;
 }};return out;
}
// A hand turned at its wrist, after pose and reach, so that its fingers go that way and its thumb lies there (directions of the world). k: how much of it (0..1).
export function handTurner(){
 const hand=handOf(),f=new Vector3(),t=new Vector3(),n=new Vector3(),had=new Quaternion(),by=new Quaternion(),up=new Quaternion(),none=new Quaternion();
 return (rig,side,fingers,thumb,k=1)=>{
  const node=rig?.find('mixamorig:'+side+'Hand');if(!node?.rotationQuaternion||!node.parent||!hand.read(rig,side))return false;
  Vector3.CrossToRef(hand.fingers,hand.thumb,n);Quaternion.RotationQuaternionFromAxisToRef(hand.fingers,hand.thumb,n,had);had.conjugateInPlace();
  f.copyFrom(fingers);f.normalize();t.copyFrom(thumb);square(t,f);Vector3.CrossToRef(f,t,n);Quaternion.RotationQuaternionFromAxisToRef(f,t,n,by);by.multiplyToRef(had,by);if(k<1)Quaternion.SlerpToRef(none,by,k,by);
  by.multiplyToRef(node.absoluteRotationQuaternion,by);node.parent.absoluteRotationQuaternion.conjugateToRef(up);up.multiplyToRef(by,node.rotationQuaternion);node.markAsDirty();node.computeWorldMatrix(true);return true;
 };
}
// What of `v` is square to `by` (of length one), of length one.
function square(v,by){const k=Vector3.Dot(v,by);v.x-=by.x*k;v.y-=by.y*k;v.z-=by.z*k;return v.normalize();}
