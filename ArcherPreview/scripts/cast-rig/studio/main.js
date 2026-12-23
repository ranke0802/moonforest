// Cast studio: the game's own look (cast-direct.js: toon, ink, cloth) on a model file, without the game round it.
import '@repo/src/babylon-side-effects.js';
import {Engine} from '@babylonjs/core/Engines/engine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {Vector3,Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {Color4,Color3} from '@babylonjs/core/Maths/math.color.js';
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight.js';
import {DIRECT_CAST,createDirectCastWorld} from '@repo/src/v03/cast-direct.js';
const canvas=document.getElementById('c'),engine=new Engine(canvas,true,{preserveDrawingBuffer:true,stencil:true}),scene=new Scene(engine);
scene.useRightHandedSystem=true;scene.clearColor=new Color4(.957,.941,.945,1);
let hold=false;const beat=engine.getDeltaTime.bind(engine);engine.getDeltaTime=()=>hold?0:beat();
const cam=new FreeCamera('cam',new Vector3(0,1,8),scene);const sun=new HemisphericLight('h',new Vector3(0,1,0),scene);sun.intensity=1;sun.groundColor=new Color3(.6,.6,.6);
const SPEC={elena:'apprentice-elena',joachim:'joachim',halian:'chief-son'},cast={};
window.studio={
 async load(who,url){cast[who]?.world.remove();const world=createDirectCastWorld({scene,lighting:null,shadows:null},{...DIRECT_CAST[SPEC[who]],url:new URL(url,location.href)});const record=await world.add(who);cast[who]={world,record};record.encounter.actor.setEnabled(false);return Object.keys(record.entry.geometry.clipDurations);},
 async shot(o){
  const {record}=cast[o.who],root=record.encounter.actor;for(const k in cast)cast[k].record.encounter.actor.setEnabled(k===o.who);
  const yaw=(o.yaw??0)*Math.PI/180;root.position.setAll(0);root.rotationQuaternion.copyFromFloats(0,Math.sin(yaw/2),0,Math.cos(yaw/2));
  record.sampler.sample([{clipId:o.clip??'Idle_Stand',time:o.time??0,weight:1}],0);root.computeWorldMatrix(true);
  const d=o.dist??8,H=o.span??1.8,y=o.y??.83;cam.position.copyFromFloats(o.dx??0,y+(o.up??0),d);cam.setTarget(new Vector3(o.dx??0,y,0));cam.fov=2*Math.atan(H/2/d);cam.minZ=.5;cam.maxZ=60;
  // pace: she has been running for two seconds and a half at so many metres a second (the cloth and the plait are where they would be)
  if(o.pace!=null){
   const T=record.entry.geometry.clipDurations[o.clip]??1,end=(o.time??0)+T*Math.ceil(2.5/T)+(o.at??0),h=1/60,go=new Vector3(Math.sin(yaw),0,Math.cos(yaw));hold=true;if(!o.keep)record.cloth?.rest();
   for(let t=o.keep?end-1/(o.fps??30)+h:end-2.5;t<=end+1e-6;t+=h){record.sampler.sample([{clipId:o.clip,time:((t%T)+T)%T,weight:1}],0);root.position.copyFrom(go).scaleInPlace((t-end+(o.at??0))*o.pace);root.computeWorldMatrix(true);record.living?.update(h);record.cloth?.update(h);}
  }else hold=false;
  if(!hold)for(let i=0;i<(o.frames??3);i++){scene.render();record.cloth?.arms?.update(9);record.cloth?.skirt?.rest();record.cloth?.skirt?.update(9);}
  if(o.at){cam.position.addInPlace(root.position);cam.setTarget(new Vector3(o.dx??0,y,0).add(root.position));}
  if(o.eyes!=null){record.living?.lids?.show(o.eyes);}
  for(let i=0;i<100&&!scene.isReady();i++){await new Promise(r=>setTimeout(r,50));scene.render();}
  scene.render();window.studio.ends=record.cloth?.braid?.ends?.();return canvas.toDataURL('image/jpeg',o.q??.93);
 },
 // a film: frames of a clip as it is played, moving at `pace` with the camera beside her
 async film(o){const out=[],n=Math.round((o.seconds??2)*(o.fps??30));for(let i=0;i<n;i++)out.push(await this.shot({...o,time:undefined,at:i/(o.fps??30),keep:i>0,q:.86}));return out;},
 // how deep hands and sleeves of one body stand in what she wears: every moment of a clip, moving at `pace`. Corners that belong to the arm (a) are
 // tested against the triangles of the things (b) with rays, as scripts/check-penetration.js does; the thing's middle is told too.
 async touching(o){
  const {record}=cast[o.who],root=record.encounter.actor,T=record.entry.geometry.clipDurations[o.clip],h=1/60,go=new Vector3(0,0,1),out=[];hold=true;record.cloth?.rest();for(const k in cast)cast[k].record.encounter.actor.setEnabled(k===o.who);root.rotationQuaternion.copyFromFloats(0,0,0,1);
  const mesh=record.encounter.asset.meshes.filter(m=>m.getTotalVertices?.()&&m.skeleton&&!/outline|ink/i.test(m.name)&&!m.metadata?.moonforestOutline).sort((p,q)=>q.getTotalVertices()-p.getTotalVertices());
  const A=new RegExp(o.a),B=new RegExp(o.b);
  const group=mesh.map(m=>{const idx=m.getVerticesData('matricesIndices'),w=m.getVerticesData('matricesWeights'),tri=m.getIndices(),n=idx.length/4,main=new Array(n);for(let i=0;i<n;i++){let b=0,k0=0;for(let k=0;k<4;k++)if(w[i*4+k]>b){b=w[i*4+k];k0=idx[i*4+k];}main[i]=m.skeleton.bones[k0].name.replace('mixamorig:','');}
   const a=[...new Set(tri)].filter(i=>A.test(main[i])),t=[];for(let i=0;i<tri.length;i+=3)if(B.test(main[tri[i]])||B.test(main[tri[i+1]])||B.test(main[tri[i+2]]))t.push(tri[i],tri[i+1],tri[i+2]);return {m,a,t,main};});
  const steps=o.steps??28;let done=0;
  for(let t=-2.5;t<T-1e-6;t+=h){record.sampler.sample([{clipId:o.clip,time:((t%T)+T)%T,weight:1}],0);root.position.copyFrom(go).scaleInPlace(t*(o.pace??0));root.computeWorldMatrix(true);record.cloth?.update(h);
   if(t<done*T/steps-1e-9)continue;done++;const pts=[],tris=[];
   for(const g of group){if(!g.a.length&&!g.t.length)continue;g.m.skeleton.prepare(true);const p=g.m.getPositionData(true,true),W=g.m.computeWorldMatrix(true).m,at=i=>{const x=p[i*3],y=p[i*3+1],z=p[i*3+2];return [x*W[0]+y*W[4]+z*W[8]+W[12]-root.position.x,x*W[1]+y*W[5]+z*W[9]+W[13],x*W[2]+y*W[6]+z*W[10]+W[14]-root.position.z];};for(const i of g.a)pts.push([...at(i),g.main[i]]);for(const i of g.t)tris.push(at(i));}
   // inside: a point with the thing in front of it and behind it, seen along the way out from the body, and deep: how far out it would have to go
   let worst=0,who='',spot=null,count=0;const cx=0,cz=0;
   for(const v of pts){const r=Math.hypot(v[0]-cx,v[2]-cz)||1e-6,dx=(v[0]-cx)/r,dz=(v[2]-cz)/r;let out_=-1,in_=-1;
    for(let k=0;k<tris.length;k+=3){const p=tris[k],q=tris[k+1],s=tris[k+2];if(Math.min(p[1],q[1],s[1])>v[1]||Math.max(p[1],q[1],s[1])<v[1])continue;
     // ray (dx,0,dz) from v against the triangle
     const e1x=q[0]-p[0],e1y=q[1]-p[1],e1z=q[2]-p[2],e2x=s[0]-p[0],e2y=s[1]-p[1],e2z=s[2]-p[2],px=-dz*e2y,py=dz*e2x-dx*e2z,pz=dx*e2y,det=e1x*px+e1y*py+e1z*pz;if(Math.abs(det)<1e-12)continue;const tx=v[0]-p[0],ty=v[1]-p[1],tz=v[2]-p[2],u=(tx*px+ty*py+tz*pz)/det;if(u<0||u>1)continue;const qx=ty*e1z-tz*e1y,qy=tz*e1x-tx*e1z,qz=tx*e1y-ty*e1x,w=(dx*qx+dz*qz)/det;if(w<0||u+w>1)continue;const d=(e2x*qx+e2y*qy+e2z*qz)/det;if(d>0)out_=Math.max(out_,d);else in_=Math.max(in_,-d);}
    if(out_>(o.min??.004)&&out_<.25){count++;if(out_>worst){worst=out_;who=v[3];spot=v.slice(0,3).map(n=>+n.toFixed(3));}}}
   out.push({t:+t.toFixed(3),cm:+(worst*100).toFixed(1),n:count,who,spot});}
  return out;},
 // where the legs come through what is worn: lines along thigh, shin and boot (the bone's own and four round it) against its triangles, every moment of a clip.
 // cm: how much of the line is out of the cloth, from there on.
 async crossing(o){
  const {record}=cast[o.who],root=record.encounter.actor,T=record.entry.geometry.clipDurations[o.clip],h=1/60,go=new Vector3(0,0,1),out=[],B=new RegExp(o.b??'cloth_sk'),once=!!o.once;hold=true;record.cloth?.rest();record.living?.rest();for(const k in cast)cast[k].record.encounter.actor.setEnabled(k===o.who);root.rotationQuaternion.copyFromFloats(0,0,0,1);
  const mesh=record.encounter.asset.meshes.filter(m=>m.getTotalVertices?.()&&m.skeleton&&!/outline|ink/i.test(m.name)&&!m.metadata?.moonforestOutline),nodes=record.encounter.asset.transformNodes??mesh[0].skeleton.bones.map(b=>b.getTransformNode()),node=n=>nodes.find(x=>x.name==='mixamorig:'+n);
  const group=mesh.map(m=>{const idx=m.getVerticesData('matricesIndices'),w=m.getVerticesData('matricesWeights'),tri=m.getIndices(),main=[];for(let i=0;i<idx.length/4;i++){let b=0,k0=0;for(let k=0;k<4;k++)if(w[i*4+k]>b){b=w[i*4+k];k0=idx[i*4+k];}main[i]=m.skeleton.bones[k0].name;}const t=[],R=m.getVerticesData('position');
   // only the outside of the cloth, as it was cut: not what closes it from below, not its lining
   for(let i=0;i<tri.length;i+=3){const [a,b,c]=[tri[i],tri[i+1],tri[i+2]];if(!(B.test(main[a])&&B.test(main[b])&&B.test(main[c])))continue;const p=k=>[R[k*3],R[k*3+1],R[k*3+2]],A=p(a),D=p(b),C=p(c),e=[D[0]-A[0],D[1]-A[1],D[2]-A[2]],f=[C[0]-A[0],C[1]-A[1],C[2]-A[2]],n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],l=Math.hypot(...n)||1,x=(A[0]+D[0]+C[0])/3,z=(A[2]+D[2]+C[2])/3,r=Math.hypot(x,z)||1;if((n[0]*x+n[2]*z)/r/l>.35)t.push(a,b,c);}
   return {m,t};}).filter(g=>g.t.length);
  const steps=o.steps??24;let done=0;const rings=[[0,0],[1,0],[-1,0],[0,1],[0,-1]];
  for(let t=once?-.5:-2.5;t<T-1e-6;t+=h){const at=once?Math.max(0,t):((t%T)+T)%T;record.sampler.sample([{clipId:o.clip,time:at,weight:1}],0);root.position.copyFrom(go).scaleInPlace(t*(o.pace??0));root.computeWorldMatrix(true);record.cloth?.update(h);
   if(t<done*T/steps-1e-9)continue;done++;const tris=[];for(const g of group){g.m.skeleton.prepare(true);const p=g.m.getPositionData(true,true),W=g.m.computeWorldMatrix(true).m;for(const i of g.t){const x=p[i*3],y=p[i*3+1],z=p[i*3+2];tris.push([x*W[0]+y*W[4]+z*W[8]+W[12],x*W[1]+y*W[5]+z*W[9]+W[13],x*W[2]+y*W[6]+z*W[10]+W[14]]);}}
   let worst=0,who='';
   for(const sd of ['Left','Right']){const J=['UpLeg','Leg','Foot','ToeBase'].map(n=>{const q=node(sd+n);q.computeWorldMatrix(true);return q.getAbsolutePosition().clone();});
    for(const [part,p,q,r,from] of [['thigh',J[0],J[1],.045,.35],['shin',J[1],J[2],.030,0],['boot',J[2],J[3],.022,0]]){const d=q.subtract(p),L=d.length(),u=Vector3.Cross(d,new Vector3(1,0,0)).normalize(),v=Vector3.Cross(d,u).normalize();
     for(const [ru,rv] of rings){const O=p.add(u.scale(ru*r)).add(v.scale(rv*r));let first=null;
      for(let k=0;k<tris.length;k+=3){const a=tris[k],b=tris[k+1],c=tris[k+2],e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],px=d.y*e2[2]-d.z*e2[1],py=d.z*e2[0]-d.x*e2[2],pz=d.x*e2[1]-d.y*e2[0],det=e1[0]*px+e1[1]*py+e1[2]*pz;if(Math.abs(det)<1e-12)continue;const tx=O.x-a[0],ty=O.y-a[1],tz=O.z-a[2],U=(tx*px+ty*py+tz*pz)/det;if(U<0||U>1)continue;const qx=ty*e1[2]-tz*e1[1],qy=tz*e1[0]-tx*e1[2],qz=tx*e1[1]-ty*e1[0],V=(d.x*qx+d.y*qy+d.z*qz)/det;if(V<0||U+V>1)continue;const s=(e2[0]*qx+e2[1]*qy+e2[2]*qz)/det;if(s>from&&s<1&&(first===null||s<first))first=s;}
      if(first!==null&&(1-first)*L>worst){worst=(1-first)*L;who=sd+' '+part;}}}}
   out.push({t:+Math.max(0,t).toFixed(3),cm:+(worst*100).toFixed(1),who});}
  return out;},
 scene,engine,cast,Matrix
};
document.documentElement.dataset.ready='1';
