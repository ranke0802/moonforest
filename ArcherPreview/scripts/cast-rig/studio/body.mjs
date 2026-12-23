// body.mjs : the two models posed as the game poses them (clips, skirt-legs, sleeves, arm-room, cape, braid), without a browser. For numbers, and for
// quick pictures through ../see5.py. The unpacked glb (glbout.py, graft_head.py), not the one in src/v03/models.
//   node body.mjs touch GLB clip:pace[:steps[:once]] "arm bones" "thing bones"   how deep hand and sleeve stand in what is worn (as studio/touch.mjs)
//   node body.mjs cross GLB clip:pace[:once] ...                                 where the legs come through the cloth (as studio/cross.mjs)
//   node body.mjs pose OUT.bin GLB clip:time:pace ...                            the corners of every moment, float32, one after the other (see5.py)
import fs from 'node:fs';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createClothTrail} from '../../../src/v03/cloth-trail.js';

const SIZE={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},KIND={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},FULL={5120:127,5121:255,5122:32767,5123:65535};
const RENAME={joachim:{Listening_Gesture:'Idle_Stand',Idle_Stand:'Stretch'}};
export function read(file){
 const b=fs.readFileSync(file),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n);
 const acc=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],K=KIND[a.componentType],o=(v.byteOffset??0)+(a.byteOffset??0),l=a.count*SIZE[a.type]*K.BYTES_PER_ELEMENT;if(v.byteStride&&v.byteStride!==SIZE[a.type]*K.BYTES_PER_ELEMENT)throw new Error('packed');const r=new K(bin.buffer.slice(bin.byteOffset+o,bin.byteOffset+o+l));return a.normalized?Float32Array.from(r,x=>Math.max(-1,x/FULL[a.componentType])):r;};
 return {j,acc};
}
export function body(file){
 const {j,acc}=read(file),engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;new FreeCamera('c',new Vector3(0,1,3),scene);
 const who=j.meshes[0].name,root=new TransformNode(who,scene);root.rotationQuaternion=new Quaternion();root.scaling.setAll(who==='elena'?1.60/1.65:1);
 const nodes=j.nodes.map(n=>{const t=new TransformNode(n.name??'',scene);t.position.fromArray(n.translation??[0,0,0]);t.rotationQuaternion=Quaternion.FromArray(n.rotation??[0,0,0,1]);t.scaling.fromArray(n.scale??[1,1,1]);return t;});
 j.nodes.forEach((n,i)=>{for(const c of n.children??[])nodes[c].parent=nodes[i];});for(const n of nodes)n.parent??=root;
 const clips=new Map(j.animations.map(a=>[RENAME[who]?.[a.name]??a.name,a.channels.map(c=>{const s=a.samplers[c.sampler];return {node:nodes[c.target.node],turn:c.target.path==='rotation',ti:acc(s.input),v:acc(s.output),k:0};})])),rests=nodes.map(n=>[n.position.clone(),n.rotationQuaternion.clone()]);
 const length=name=>Math.max(...clips.get(name).map(c=>c.ti.at(-1))),qa=new Quaternion(),qb=new Quaternion(),va=new Vector3(),vb=new Vector3();
 function sample(name,time){
  nodes.forEach((n,i)=>{n.position.copyFrom(rests[i][0]);if(!/^cloth_/.test(n.name))n.rotationQuaternion.copyFrom(rests[i][1]);});
  for(const c of clips.get(name)){const {ti,v}=c;let k=0;while(k<ti.length-2&&ti[k+1]<=time)k++;const f=ti.length<2?0:Math.max(0,Math.min(1,(time-ti[k])/(ti[k+1]-ti[k]))),e=Math.min(k+1,ti.length-1);
   if(c.turn){Quaternion.FromArrayToRef(v,k*4,qa);Quaternion.FromArrayToRef(v,e*4,qb);Quaternion.SlerpToRef(qa,qb,f,c.node.rotationQuaternion);}
   else{Vector3.FromArrayToRef(v,k*3,va);Vector3.FromArrayToRef(v,e*3,vb);Vector3.LerpToRef(va,vb,f,c.node.position);}}
 }
 let seed=7;const cloth=createClothTrail(scene,nodes,root,{random:()=>(seed=(seed*16807)%2147483647)/2147483647});
 const joints=j.skins[0].joints.map(i=>nodes[i]),names=joints.map(n=>n.name.replace('mixamorig:','')),ibm=acc(j.skins[0].inverseBindMatrices);
 const prims=j.meshes[0].primitives.map(p=>{const P=acc(p.attributes.POSITION),J=acc(p.attributes.JOINTS_0),W=acc(p.attributes.WEIGHTS_0),I=p.indices==null?null:acc(p.indices),main=[];for(let i=0;i<P.length/3;i++){let b=0,k0=0;for(let k=0;k<4;k++)if(W[i*4+k]>b){b=W[i*4+k];k0=J[i*4+k];}main.push(names[k0]);}return {P,J,W,I,main,out:new Float32Array(P.length)};});
 const M=new Float64Array(joints.length*12);
 function skin(at=root.position){
  root.computeWorldMatrix(true);const order=skin.order??=(()=>{const o=[],go=n=>{o.push(n);for(const c of n.getChildren())go(c);};for(const c of root.getChildren())go(c);return o;})();for(const n of order){n.markAsDirty();n.computeWorldMatrix(true);}
  joints.forEach((n,q)=>{const w=n.getWorldMatrix().m;for(let c=0;c<4;c++)for(let r=0;r<3;r++){let s=0;for(let k=0;k<4;k++)s+=ibm[q*16+c*4+k]*w[k*4+r];M[q*12+c*3+r]=s;}});
  for(const p of prims){const {P,J,W,out}=p;for(let i=0;i<P.length/3;i++){let x=0,y=0,z=0;const a=P[i*3],b=P[i*3+1],c=P[i*3+2];for(let k=0;k<4;k++){const w=W[i*4+k];if(!w)continue;const o=J[i*4+k]*12;x+=w*(a*M[o]+b*M[o+3]+c*M[o+6]+M[o+9]);y+=w*(a*M[o+1]+b*M[o+4]+c*M[o+7]+M[o+10]);z+=w*(a*M[o+2]+b*M[o+5]+c*M[o+8]+M[o+11]);}out[i*3]=x-at.x;out[i*3+1]=y;out[i*3+2]=z-at.z;}}
 }
 // the body as it is `time` into a clip after two seconds and a half of it, going at `pace`; each(t) at every sixtieth
 function play(name,{pace=0,once=false,until=null,each=null}={}){const T=length(name),h=1/60;cloth.rest();for(let t=once?-.5:-2.5,end=until??T-1e-6;t<=end+1e-9;t+=h){sample(name,once?Math.min(T,Math.max(0,t)):((t%T)+T)%T);root.position.set(0,0,t*pace);root.computeWorldMatrix(true);cloth.update(h);if(t>=-1e-9)each?.(Math.max(0,t));}}
 return {who,scene,root,nodes,names,prims,cloth,clips,length,sample,skin,play,node:n=>nodes.find(q=>q.name==='mixamorig:'+n||q.name===n)};
}
// how far a corner of the arm would have to go out through the thing (the studio's own measure)
export function touching(b,{clip,pace=0,a,b:thing,steps=28,min=.004,once=false}){
 const A=new RegExp(a),B=new RegExp(thing),T=b.length(clip),groups=b.prims.map(p=>{const used=[...new Set(p.I)].filter(i=>A.test(p.main[i])),t=[];for(let i=0;i<p.I.length;i+=3)if(B.test(p.main[p.I[i]])||B.test(p.main[p.I[i+1]])||B.test(p.main[p.I[i+2]]))t.push(p.I[i],p.I[i+1],p.I[i+2]);return {p,used,t};}),out=[];let done=0;
 b.play(clip,{pace,once,each(t){if(t<done*T/steps-1e-9)return;done++;b.skin();let worst=0,who='',spot=null,n=0;
  const tri=[],rows=new Map();for(const g of groups)for(const i of g.t)tri.push([g.p.out[i*3],g.p.out[i*3+1],g.p.out[i*3+2]]);
  for(let k=0;k<tri.length;k+=3){const lo=Math.floor(Math.min(tri[k][1],tri[k+1][1],tri[k+2][1])*200),hi=Math.floor(Math.max(tri[k][1],tri[k+1][1],tri[k+2][1])*200);for(let y=lo;y<=hi;y++){let r=rows.get(y);if(!r)rows.set(y,r=[]);r.push(k);}}
  for(const g of groups)for(const i of g.used){const v=[g.p.out[i*3],g.p.out[i*3+1],g.p.out[i*3+2]],r=Math.hypot(v[0],v[2])||1e-6,dx=v[0]/r,dz=v[2]/r;let far=-1;
   for(const k of rows.get(Math.floor(v[1]*200))??[]){const p=tri[k],q=tri[k+1],s=tri[k+2];if(Math.min(p[1],q[1],s[1])>v[1]||Math.max(p[1],q[1],s[1])<v[1])continue;
    const e1x=q[0]-p[0],e1y=q[1]-p[1],e1z=q[2]-p[2],e2x=s[0]-p[0],e2y=s[1]-p[1],e2z=s[2]-p[2],px=-dz*e2y,py=dz*e2x-dx*e2z,pz=dx*e2y,det=e1x*px+e1y*py+e1z*pz;if(Math.abs(det)<1e-12)continue;const tx=v[0]-p[0],ty=v[1]-p[1],tz=v[2]-p[2],u=(tx*px+ty*py+tz*pz)/det;if(u<0||u>1)continue;const qx=ty*e1z-tz*e1y,qy=tz*e1x-tx*e1z,qz=tx*e1y-ty*e1x,w=(dx*qx+dz*qz)/det;if(w<0||u+w>1)continue;const d=(e2x*qx+e2y*qy+e2z*qz)/det;if(d>0)far=Math.max(far,d);}
   if(far>min&&far<.25){n++;if(far>worst){worst=far;who=g.p.main[i];spot=v.map(q=>+q.toFixed(3));}}}
  out.push({t:+t.toFixed(3),cm:+(worst*100).toFixed(1),n,who,spot});}});
 return out;
}
// where a leg's lines leave the cloth (the studio's own measure)
export function crossing(b,{clip,pace=0,once=false,cloth='cloth_sk',steps=24}){
 const B=new RegExp(cloth),T=b.length(clip),out=[],rings=[[0,0],[1,0],[-1,0],[0,1],[0,-1]];let done=0;
 const groups=b.prims.map(p=>{const t=[],R=p.P;for(let i=0;i<p.I.length;i+=3){const [a,q,c]=[p.I[i],p.I[i+1],p.I[i+2]];if(!(B.test(p.main[a])&&B.test(p.main[q])&&B.test(p.main[c])))continue;const at=k=>[R[k*3],R[k*3+1],R[k*3+2]],A=at(a),D=at(q),C=at(c),e=[D[0]-A[0],D[1]-A[1],D[2]-A[2]],f=[C[0]-A[0],C[1]-A[1],C[2]-A[2]],n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],l=Math.hypot(...n)||1,x=(A[0]+D[0]+C[0])/3,z=(A[2]+D[2]+C[2])/3,r=Math.hypot(x,z)||1;if((n[0]*x+n[2]*z)/r/l>.35&&n[1]/l>-.5)t.push(a,q,c);}return {p,t};}); // (not the petticoat that closes it from below)
 b.play(clip,{pace,once,each(t){if(t<done*T/steps-1e-9)return;done++;b.skin();const tri=[];for(const g of groups)for(const i of g.t)tri.push([g.p.out[i*3],g.p.out[i*3+1],g.p.out[i*3+2]]);let worst=0,who='';
  for(const sd of ['Left','Right']){const J=['UpLeg','Leg','Foot','ToeBase'].map(n=>b.node(sd+n).getAbsolutePosition().subtract(b.root.position));
   for(const [part,p,q,r,from] of [['thigh',J[0],J[1],.045,.35],['shin',J[1],J[2],.030,0],['boot',J[2],J[3],.022,0]]){const d=q.subtract(p),L=d.length(),u=Vector3.Cross(d,new Vector3(1,0,0)).normalize(),v=Vector3.Cross(d,u).normalize();
    for(const [ru,rv] of rings){const O=p.add(u.scale(ru*r)).add(v.scale(rv*r));let first=null;
     for(let k=0;k<tri.length;k+=3){const a=tri[k],e=tri[k+1],c=tri[k+2],e1=[e[0]-a[0],e[1]-a[1],e[2]-a[2]],e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],px=d.y*e2[2]-d.z*e2[1],py=d.z*e2[0]-d.x*e2[2],pz=d.x*e2[1]-d.y*e2[0],det=e1[0]*px+e1[1]*py+e1[2]*pz;if(Math.abs(det)<1e-12)continue;const tx=O.x-a[0],ty=O.y-a[1],tz=O.z-a[2],U=(tx*px+ty*py+tz*pz)/det;if(U<0||U>1)continue;const qx=ty*e1[2]-tz*e1[1],qy=tz*e1[0]-tx*e1[2],qz=tx*e1[1]-ty*e1[0],V=(d.x*qx+d.y*qy+d.z*qz)/det;if(V<0||U+V>1)continue;const s=(e2[0]*qx+e2[1]*qy+e2[2]*qz)/det;if(s>from&&s<1&&(first===null||s<first))first=s;}
     if(first!==null&&(1-first)*L>worst){worst=(1-first)*L;who=sd+' '+part;}}}}
  out.push({t:+t.toFixed(3),cm:+(worst*100).toFixed(1),who});}});
 return out;
}
if(import.meta.url==='file://'+process.argv[1]){
 const [what,...A]=process.argv.slice(2);
 if(what==='touch'){const b=body(A[0]),[clip,pace,steps,once]=A[1].split(':'),r=touching(b,{clip,pace:+(pace||0),steps:+(steps||28),once:!!once,a:A[2],b:A[3]});for(const o of r)if(process.env.ALL&&o.cm>0||o.cm>1)console.log(o.t,o.cm+'cm','n'+o.n,o.who,(o.spot??[]).join('/'));console.log(clip,'worst',Math.max(...r.map(o=>o.cm)),'cm, over 1 cm at',r.filter(o=>o.cm>1).length,'of',r.length);}
 else if(what==='cross'){const b=body(A[0]);for(const s of A.slice(1)){const [clip,pace,once]=s.split(':'),r=crossing(b,{clip,pace:+(pace||0),once:!!once,cloth:b.who==='joachim'?'cloth_ts':'cloth_sk'}),bad=r.filter(v=>v.cm>.5),top=r.reduce((m,v)=>v.cm>m.cm?v:m,{cm:0});console.log(s.padEnd(34),'through at',bad.length,'of',r.length,'moments, most',top.cm,'cm',top.who??'','at',top.t??'',bad.slice(0,process.env.ALL?99:5).map(v=>v.t+':'+v.cm+' '+v.who).join(' | '));}}
 else if(what==='pose'){const b=body(A[1]),fd=fs.openSync(A[0],'w');for(const s of A.slice(2)){const [clip,time,pace,once]=s.split(':'),t=+time;b.play(clip,{pace:+(pace||0),once:!!once,until:t});b.skin();for(const p of b.prims)fs.writeSync(fd,p.out);}fs.closeSync(fd);}
 else if(what==='clips'){const b=body(A[0]);console.log([...b.clips.keys()].map(n=>n+' '+b.length(n).toFixed(2)).join('\n'));}
 process.exit(0);
}
