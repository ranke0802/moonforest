// (copied from the comparison page by sync.sh: do not change here)
// The cloth over her shoulders. Six small joints a side (shoulder cap, deltoid, sleeve, armpit, the folds before and behind it) lie in the shirt's skin and go where the shirt lies on a body: solved
// beforehand from soft volumes on her bones (scripts: body.py, solve.py, table.py), kept as a small table over the way of the upper arm and its roll. Read once a frame from the finished arm, after
// the limits. All in the chest's frame of the bind pose, mirrored for the right side: x outwards, y up, z ahead; origin: the chest joint. No allocation after createShoulderSkin().
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {TABLE} from './shoulder-table.js';
const NAMES={cap:'half_arm',delt:'delt',sleeve:'sleeve',pit:'pit',front:'axfront',rear:'axrear'},SHARE={cap:.5,delt:.75,sleeve:1,pit:.35,front:.35,rear:.35},PART=.45,PI=Math.PI;
// An upper arm that lies across her chest: the back of the shoulder is the outermost of her then, and the loose sleeve hangs from it. The solved table drew it straight in to the armpit, and where the cape's edge
// lies over it a white corner stood out (author's phone, 12-30). Here sleeve, armpit and rear fold are let down and out: the outline stays as wide as the shoulder for four centimetres more and only then goes in (metres, x outwards, y up, z ahead), from the first to the second share across
export const ROUND=Object.freeze({sleeve:[.004,-.018,0],rear:[.030,-.010,0],pit:[.026,-.006,.004],from:.05,to:.30});
export const HELPERS=/^(delt|sleeve|pit|axfront|axrear)[LR]$/;
export function createShoulderSkin({rig,table=TABLE}){
 const J=n=>rig.joint(n),chest=J('Spine2');if(!J('deltL')||!table)return null;
 const inv=q=>Quaternion.Inverse(q),V=()=>new Vector3(),Q=()=>new Quaternion(),back=inv(chest.restQ),n=table.centres.length,H=table.helpers,C=Float64Array.from(table.centres.flat()),K=n+5,W=table.weights.map(r=>Float64Array.from(r)),two=2*table.sigma**2;
 const ref=new Vector3(...table.ref),from=(j,g)=>new Vector3((j.restP.x-chest.restP.x)*g,j.restP.y-chest.restP.y,j.restP.z-chest.restP.z);
 const sides=['Left','Right'].map((s,i)=>{const g=i?-1:1,a=J(s+'Arm'),e=J(s+'ForeArm').restP.subtract(a.restP).normalize(),first=Q();e.x*=g;Quaternion.FromUnitVectorsToRef(e,ref,first);
  return {g,a,e,first,un:inv(a.restQ),S0:from(a,g),roll:0,was:0,most:9,seen:false,list:H.map((h,k)=>{const j=J(NAMES[h]+(i?'R':'L'));return j?{h,k:k*6,j,share:SHARE[h],about:h==='cap'||h==='sleeve',at:from(j,g),own:h==='cap',P:V(),R:Q()}:null;}).filter(Boolean)};});
 const q=Q(),t=Q(),r=Q(),b=Q(),s=Q(),d=V(),v=V(),w=V(),F=new Float64Array(K),Y=new Float64Array(H.length*6),mirror=(x,g)=>{if(g<0){x.y=-x.y;x.z=-x.z;}return x;};
 const soft=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
 // a share of the swing: smooth for every way of the arm, nothing in the bind pose
 function part(o,share,out){const k=Math.min(1,4*share*(1-share))*(1-(d.x*o.e.x+d.y*o.e.y+d.z*o.e.z))*.5;v.copyFromFloats(o.e.x*(1-share)+d.x*share+ref.x*k,o.e.y*(1-share)+d.y*share+ref.y*k,o.e.z*(1-share)+d.z*share+ref.z*k).normalize();Quaternion.FromUnitVectorsToRef(ref,v,t);t.multiplyToRef(o.first,out);}
 // the arm's turn told as way (d), swing (s) and roll
 function read(o,q){o.e.rotateByQuaternionToRef(q,d);part(o,1,s);Quaternion.InverseToRef(s,r);q.multiplyToRef(r,b);let a=2*Math.atan2(b.x*d.x+b.y*d.y+b.z*d.z,b.w);while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a;}
 function lay(o,S,roll){
  const x=d.x,y=d.y,z=d.z,u=1.9*Math.tanh(roll/1.9)*table.roll;for(let c=0,m=0;c<n;c++,m+=4){const A=x-C[m],B=y-C[m+1],D=z-C[m+2],E=u-C[m+3];F[c]=Math.exp(-(A*A+B*B+D*D+E*E)/two);}
  F[n]=1;F[n+1]=x;F[n+2]=y;F[n+3]=z;F[n+4]=u;Y.fill(0);for(let c=0;c<K;c++){const f=F[c];if(f>1e-5||f<-1e-5){const row=W[c];for(let m=0;m<Y.length;m++)Y[m]+=f*row[m];}}
  const over=soft(ROUND.from,ROUND.to,-x)*soft(.2,.6,z);
  for(const h of o.list){const m=h.k;// where it begins: a share of the swing about the joint; then what the table says
   if(h.h==='sleeve'){Quaternion.RotationAxisToRef(d,roll*PART,r);r.multiplyToRef(s,h.R);}else part(o,h.share,h.R);
   h.P.copyFrom(S);if(!h.about){h.at.subtractToRef(o.S0,w);w.rotateByQuaternionToRef(h.R,w);h.P.addInPlace(w);}h.P.x+=Y[m+3];h.P.y+=Y[m+4];h.P.z+=Y[m+5];{const r=ROUND[h.h];if(r&&over>0){h.P.x+=r[0]*over;h.P.y+=r[1]*over;h.P.z+=r[2]*over;}}
   const l=Math.sqrt(Y[m]*Y[m]+Y[m+1]*Y[m+1]+Y[m+2]*Y[m+2]);if(l>1e-6){const k=Math.sin(l/2)/l;r.copyFromFloats(Y[m]*k,Y[m+1]*k,Y[m+2]*k,Math.cos(l/2));r.multiplyToRef(h.R,b);h.R.copyFrom(b);}}
 }
 return {sides,rest(){for(const o of sides)o.seen=false;},
  // S: the arm's socket (scapula.js); collar: the collar bone's turn, the chest standing as bound; dt: how fast the roll may change its way of counting
  update(i,S,collar,dt){
   const o=sides[i];collar.multiplyToRef(o.a.node.rotationQuaternion,q);q.multiplyToRef(o.un,b);mirror(q.copyFrom(b),o.g).normalize();let a=read(o,q);
   // half way round there are two ways to say the same roll: it stays with the one it had until the other is clearly nearer, and goes there quickly but not at once. Always counted from where it was when the last
   // picture was drawn: the hands on the hilt may turn the arm once more in the same picture (dt null), by however much
   if(!o.seen){o.roll=o.was=a;o.seen=true;}
   else{if(dt!=null){o.was=o.roll;o.most=dt>0?22*dt:9;}while(a-o.was>PI)a-=2*PI;while(a-o.was<-PI)a+=2*PI;if(a>3.9)a-=2*PI;else if(a<-3.9)a+=2*PI;const by=a-o.was,m=o.most;o.roll=o.was+(by>m?m:by<-m?-m:by);}
   lay(o,S,o.roll);
   for(const h of o.list){const {j}=h;// onto its node: under the chest, the cap under the collar bone
    mirror(b.copyFrom(h.R),o.g).multiplyToRef(j.restQ,r);v.copyFrom(h.P);v.x*=o.g;
    if(h.own){Quaternion.InverseToRef(collar,t);t.multiplyToRef(r,j.node.rotationQuaternion);v.x-=S.x*o.g;v.y-=S.y;v.z-=S.z;v.rotateByQuaternionToRef(t,j.node.position);w.copyFrom(o.a.offset).scaleInPlace(o.a.above);j.node.position.addInPlace(w);}
    else{back.multiplyToRef(r,j.node.rotationQuaternion);v.rotateByQuaternionToRef(back,j.node.position);}
    j.node.position.scaleInPlace(1/j.above);j.node.rotationQuaternion.normalize();j.node.markAsDirty();}
  },
  // for what is laid on her shirt once (the cape): from the bind pose to an arm let down by this angle, one matrix for each of these joints
  still(i,angle){const o=sides[i],out=new Map();Quaternion.RotationAxisToRef(new Vector3(0,0,1),-angle,q);const a=read(o,q);lay(o,o.S0,a);
   for(const h of o.list){const R=mirror(h.R.clone(),o.g),p=h.P.clone();p.x*=o.g;p.addInPlace(chest.restP);const m=new Matrix();Matrix.FromQuaternionToRef(R,m);out.set(h.j.name,Matrix.Translation(-h.j.restP.x,-h.j.restP.y,-h.j.restP.z).multiply(m).multiply(Matrix.Translation(p.x,p.y,p.z)));}return out;}};
}
