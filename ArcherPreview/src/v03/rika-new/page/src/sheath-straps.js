// (copied from the comparison page by sync.sh: do not change here)
import {writeVertices} from '../../../../vertex-write.js';
import {rikaClothOn,rikaClothStats} from '../../../rika-cloth-fast.js';
// Her sheath hangs from the slanting belt by two flat straps of the belt's own leather: a short one to the loop at its throat, a longer one to the loop below. Each comes out from behind the belt, lies
// over it, goes free to the sheath's upper edge, over it, slantwise through the loop and once round. Laid anew in every frame between two places that move by themselves: the belt goes with the skirt's
// joints, the loops with the sheath. The strap's length stays: straight when the sheath swings away, sagging when it comes back. No simulation; only the sag follows a little late.
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial.js';
const F64=n=>new Float64Array(n);
// Metres of the model. belt: where a strap crosses the slanting belt, as she is bound: place on its middle line, way out, way back along it, the skirt's joints that carry it there (measured: hands/work/
// strapbelt.py). over: 1 leaves the belt over its upper edge, -1 below its lower one. round: the way on the sheath in its anchor's own axes (across: - is its upper edge; along: - is to the point; out: - is
// away from her) until it ends behind; clasp: on which of those pieces the buckle sits.
export const STRAPS=Object.freeze({
 half:.0105,thick:.0009,edge:.0032,belt:.0152,up:.0031,
 flat:[0.0360,0.0095],              // half the sheath's width and depth where they go round it, strap and all
 list:Object.freeze([
  {name:'throat',belt:{p:[0.1387,0.9532,0.0617],n:[0.885,0.155,0.44],l:[0.438,-0.107,-0.892],w:{cloth_sk2A:0.667,cloth_sk1A:0.3,cloth_sk2B:0.033}},over:-1,comes:[-.9,.25,.35],long:.0275,clasp:3,round:[[-.036,-.0571,0],[-.0347,-.0571,-.0037],[-.0295,-.0571,-.0067],[-.0162,-.0571,-.009],[0,-.0571,-.0095],[.0162,-.0571,-.009],[.0295,-.0571,-.0067],[.0347,-.0571,-.0037],[.036,-.0571,0],[.0347,-.0571,.0037],[.0295,-.0571,.0067],[.0144,-.0571,.0092],[-.0036,-.0571,.0095],[-.0216,-.0571,.0085],[-.0317,-.0571,.0059]]},
  {name:'below',belt:{p:[0.1254,0.9524,-.0407],n:[0.725,0.168,-.668],l:[-.681,0.119,-.723],w:{cloth_sk3A:0.558,cloth_sk2A:0.377,cloth_sk3B:0.065}},over:-1,comes:[-.8,.45,.35],long:.1182,clasp:3,round:[[-.0353,-.1688,0],[-.034,-.1688,-.0034],[-.0289,-.1688,-.0062],[-.0159,-.1688,-.0083],[0,-.1688,-.0088],[.0159,-.1688,-.0083],[.0289,-.1688,-.0062],[.034,-.1688,-.0034],[.0353,-.1688,0],[.034,-.1688,.0034],[.0289,-.1688,.0062],[.0141,-.1688,.0084],[-.0035,-.1688,.0088],[-.0212,-.1688,.0078],[-.031,-.1688,.0054]]}]),
 free:5,late:11,air:.0030,most:.012,
 turns:1.15,                   // how far it turns on the belt towards the sheath
 hand:.036,                    // round her left hand on the sheath's mouth a strap keeps this far off
 // the buckle: half its length and width, half the bar's thickness
 buckle:[.0080,.0138,.0016],
 // paint, points of a picture 2048 wide: a run of the belt; a run of the skirt's dashed seam (it bends a little); a spot of the big buckle's brass
 leather:[[1225,664],[1212,790]],width:14.5,seam:[[841,1652],[1034,1655]],bow:-6.5,stitch:4.6,turn:14.1,fine:2700,brass:[1562,1418]});
const RINGS=(s,o)=>4+s.free+o.round.length,WIDE=12;
// on the belt: how high (of half its width), how far out more; round a place of the strap: which edge (1: the outermost), which side; the buckle's eight places
const ON=[-1.03,-.003,-.86,0,.45,.0007,1,.0016],ROUND=[-1,-.7,-1,-.7,-.7,.7,.7,1,.7,1,1,-1],KIND=[0,1,0,1,1,1,1,0,1,0,2,2],FRAME=[-1,-1,-1,0,-1,1,0,1,1,1,1,0,1,-1,0,-1];
// ---- the shape alone: no scene, no allocation while it runs. positions and normals of both straps and their buckles, in the space of what it is given
export function createStrapShape(spec=STRAPS){
 const list=spec.list,rings=list.map(o=>RINGS(spec,o)),BV=32,first=[],total=rings.reduce((n,r,i)=>{first[i]=n;return n+r*WIDE+BV;},0),P=new Float32Array(total*3),N=new Float32Array(total*3),UV=new Float32Array(total*2),C=new Float32Array(total*4).fill(1),I=[];
 const c=F64(64*3),state=list.map(()=>({sag:null,far:0,painted:false}));
 // Round it at each place: the seam's edge (0,1 for the piece before, 2,3 for the piece after: each piece has its own run of stitches), the middle (4,5), the other seam (6,7 and 8,9), behind (10,11).
 // faces: three on the outer side, one behind, two narrow ones
 rings.forEach((R,k)=>{const o=first[k],face=(a,b,c,d)=>{for(let r=0;r<R-1;r++){const i=o+r*WIDE;I.push(i+a,i+b,i+WIDE+c,i+b,i+WIDE+d,i+WIDE+c);}};face(2,3,0,1);face(4,5,4,5);face(8,9,6,7);face(9,10,7,10);face(10,11,10,11);face(11,2,11,0);
  // the ends
  for(const [r,f] of [[0,0],[R-1,1]]){const i=o+r*WIDE,T=[[2,11,9],[11,10,9]];for(const [x,y,z] of T)I.push(...(f?[i+x,i+z,i+y]:[i+x,i+y,i+z]));}
  // the buckle: a frame of four bars, four corners round each of its eight places
  const b=o+R*WIDE;for(let i=0;i<8;i++){const x=b+i*4,y=b+((i+1)%8)*4;for(let j=0;j<4;j++){const j1=(j+1)%4;I.push(x+j,y+j,x+j1,x+j1,y+j,y+j1);}}});
 // paint along the strap by its own length at rest
 function paint(k,lengths){const R=rings[k],o=first[k],sz=2048,all=lengths[R-1]||1,[a,b]=spec.leather,[e,f]=spec.seam,lx=b[0]-a[0],ly=b[1]-a[1],ll=Math.hypot(lx,ly),sx=f[0]-e[0],sy=f[1]-e[1],sl=Math.hypot(sx,sy),set=(i,x,y,d=1)=>{UV[i*2]=x/sz;UV[i*2+1]=y/sz;const g=i*4;C[g]=C[g+1]=C[g+2]=d;},st=spec.stitch;
  // a place on the seam, so many points from its beginning, so far beside it
  const seam=(i,at,by,d)=>{const w=at/sl,h=4*w*(1-w)*spec.bow+by;set(i,e[0]+sx*w-sy/sl*h,e[1]+sy*w+sx/sl*h,d);};let run=2;
  for(let r=0;r<R;r++){const v=.03+.94*lengths[r]/all,bx=a[0]+lx*v,by=a[1]+ly*v,cx=-ly/ll,cy=lx/ll,i=o+r*WIDE,wd=spec.width*(1-spec.edge/spec.half);set(i+4,bx-cx*wd,by-cy*wd);set(i+5,bx+cx*wd,by+cy*wd);set(i+10,bx+cx*wd,by+cy*wd,.60);set(i+11,bx-cx*wd,by-cy*wd,.60);
   if(r<R-1){let len=(lengths[r+1]-lengths[r])*spec.fine;len=Math.min(len,sl-spec.turn-4);while(run+len>sl-2)run-=spec.turn;const q=i+WIDE;seam(i+2,run,-st,.84);seam(i+3,run,st);seam(i+8,run,-st);seam(i+9,run,st,.84);run+=len;seam(q,run,-st,.84);seam(q+1,run,st);seam(q+6,run,-st);seam(q+7,run,st,.84);}}
  const b0=o+R*WIDE;for(let i=0;i<8;i++)for(let j=0;j<4;j++){const g=b0+i*4+j;UV[g*2]=spec.brass[0]/sz;UV[g*2+1]=spec.brass[1]/sz;const l=j===0?1.12:j===2?.6:.86;C[g*4]=l*.95;C[g*4+1]=l*.98;C[g*4+2]=l*.70;}}
 return {positions:P,normals:N,uvs:UV,colors:C,indices:I,total,rings,first,state,list,
  // b: the belt's place (p), way out (n), way along (l) there; m: the sheath's anchor, sixteen numbers in rows of four (its axes, its place); down: the way down; dt; outside(x,y,z)->metres off the skirt or null
  // hand: her left hand's middle, or null
  lay(k,b,m,down,dt,outside=null,hand=null){
   const o=list[k],R=rings[k],f=spec.free,g=o.over,A=b.p,out=b.n,al=b.l,st=state[k],w=spec.belt,ox=out[0],oy=out[1],oz=out[2];
   // across the belt, upwards
   let ux=al[1]*oz-al[2]*oy,uy=al[2]*ox-al[0]*oz,uz=al[0]*oy-al[1]*ox;if(uy<0){ux=-ux;uy=-uy;uz=-uz;}
   // the round, where the sheath has it
   for(let i=0,e=(4+f)*3,Q=o.round;i<Q.length;i++,e+=3){const p=Q[i],x=p[0],y=p[1],z=p[2];c[e]=m[0]*x+m[4]*y+m[8]*z+m[12];c[e+1]=m[1]*x+m[5]*y+m[9]*z+m[13];c[e+2]=m[2]*x+m[6]*y+m[10]*z+m[14];}
   const E=(4+f)*3,x1=c[E],y1=c[E+1],z1=c[E+2];
   // on the belt it turns to where it has to go
   {const x=x1-A[0],y=y1-A[1],z=z1-A[2],e=(x*al[0]+y*al[1]+z*al[2])/(Math.sqrt(x*x+y*y+z*z)||1)*spec.turns*g;ux+=al[0]*e;uy+=al[1]*e;uz+=al[2]*e;}
   for(let i=0;i<4;i++){const h=ON[i*2]*(i===3?w+.0012:w)*g,d=i?spec.up+ON[i*2+1]:ON[1];c[i*3]=A[0]+ux*h+ox*d;c[i*3+1]=A[1]+uy*h+oy*d;c[i*3+2]=A[2]+uz*h+oz*d;}
   const x0=c[9],y0=c[10],z0=c[11],far=Math.sqrt((x1-x0)**2+(y1-y0)**2+(z1-z0)**2);
   // as long as it was cut: what is too much of it hangs
   const want=Math.min(spec.most,Math.sqrt(.375*far*Math.max(0,o.long-far)));st.sag=st.sag===null||!(dt>0)?want:st.sag+(want-st.sag)*(1-Math.exp(-dt*spec.late));const sag=Math.min(st.sag,want*1.6+.002),h=far*.33;
   // leaving the belt it still follows its face; at the sheath it comes over the edge from her side
   const ax=(ux*g*.55+ox*.85)*h,ay=(uy*g*.55+oy*.85)*h,az=(uz*g*.55+oz*.85)*h,K=o.comes,ex=(m[0]*K[0]+m[4]*K[1]+m[8]*K[2])*h,ey=(m[1]*K[0]+m[5]*K[1]+m[9]*K[2])*h,ez=(m[2]*K[0]+m[6]*K[1]+m[10]*K[2])*h;
   for(let j=1;j<=f;j++){const v=j/(f+1),a=1-v,b0=a*a*a,b1=3*a*a*v,b2=3*a*v*v,b3=v*v*v,d=4*v*a*sag;let x=(b0+b1)*x0+b1*ax+b2*ex+(b2+b3)*x1+down[0]*d,y=(b0+b1)*y0+b1*ay+b2*ey+(b2+b3)*y1+down[1]*d,z=(b0+b1)*z0+b1*az+b2*ez+(b2+b3)*z1+down[2]*d;
    if(hand){// her hand there: along the sheath away from it
     const u=x-hand[0],q=y-hand[1],r=z-hand[2],l=Math.sqrt(u*u+q*q+r*r);if(l<spec.hand){const e=(spec.hand-l)*4*v*a;x-=m[4]*e;y-=m[5]*e;z-=m[6]*e;}}
    if(outside){const e=outside(x,y,z);if(e!==null&&e<spec.air){const l=spec.air-e;x+=ox*l;y+=oy*l;z+=oz*l;}}
    const i=(3+j)*3;c[i]=x;c[i+1]=y;c[i+2]=z;}
   // along it, and which side is outside: from the belt's way out over up to the sheath's own
   const H=spec.half,T=spec.thick,Ew=H-spec.edge,X0=m[0],X1=m[1],X2=m[2],Z0=m[8],Z1=m[9],Z2=m[10];
   for(let r=0,z=0,i0=first[k]*3;r<R;r++,z+=3,i0+=WIDE*3){const p=r?z-3:0,e=r<R-1?z+3:z;let x=c[e]-c[p],y=c[e+1]-c[p+1],t=c[e+2]-c[p+2],l=1/(Math.sqrt(x*x+y*y+t*t)||1),nx,ny,nz;x*=l;y*=l;t*=l;
    if(r<3){nx=ox;ny=oy;nz=oz;}else if(r===3){nx=ox;ny=oy;nz=oz;}
    else if(r<4+f){const v=(r-3)/(f+1),a=1-v;nx=-(X0*.45+Z0*.9)*v+ox*a;ny=-(X1*.45+Z1*.9)*v+oy*a;nz=-(X2*.45+Z2*.9)*v+oz*a;}
    else{const u=o.round[r-4-f],a=u[0]/spec.flat[0],b1=u[2]/spec.flat[1],a3=a*a*a,b3=b1*b1*b1;nx=X0*a3+Z0*b3;ny=X1*a3+Z1*b3;nz=X2*a3+Z2*b3;}
    // square to the way, then the width across both
    const d=nx*x+ny*y+nz*t;nx-=x*d;ny-=y*d;nz-=t*d;l=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);nx*=l;ny*=l;nz*=l;const sx=y*nz-t*ny,sy=t*nx-x*nz,sz=x*ny-y*nx,X=c[z],Y=c[z+1],Z=c[z+2];
    for(let j=0;j<WIDE;j++){const q=ROUND[j],a=q<0?-1:1,s=q===1||q===-1?H:Ew,kind=KIND[j],h1=kind===0?T*.55:kind===1?T:-T,na=a*(kind===1?.0995:.622),nb=kind===0?.783:kind===1?.995:-.783,i=i0+j*3;
     P[i]=X+sx*a*s+nx*h1;P[i+1]=Y+sy*a*s+ny*h1;P[i+2]=Z+sz*a*s+nz*h1;N[i]=sx*na+nx*nb;N[i+1]=sy*na+ny*nb;N[i+2]=sz*na+nz*nb;}
    if(r===4+f+o.clasp){const bl=spec.buckle[0],bw=spec.buckle[1],bt=spec.buckle[2],lift=T+bt*.7;let q=(first[k]+R*WIDE)*3;
     for(let i=0;i<8;i++){const ea=FRAME[i*2],eb=FRAME[i*2+1],ol=ea&&eb?.70710678:1,la=ea*bl,lb=eb*bw,px=X+x*la+sx*lb+nx*lift,py=Y+y*la+sy*lb+ny*lift,pz=Z+t*la+sz*lb+nz*lift,wx=(x*ea+sx*eb)*ol,wy=(y*ea+sy*eb)*ol,wz=(t*ea+sz*eb)*ol;
      for(let j=0;j<4;j++,q+=3){const cn=j===0?1:j===2?-1:0,cw=j===1?1:j===3?-1:0,a=nx*cn+wx*cw,b1=ny*cn+wy*cw,c1=nz*cn+wz*cw;P[q]=px+a*bt;P[q+1]=py+b1*bt;P[q+2]=pz+c1*bt;N[q]=a;N[q+1]=b1;N[q+2]=c1;}}}}
   if(!st.painted){st.painted=true;const L=[0];for(let r=1;r<R;r++)L[r]=L[r-1]+Math.hypot(c[r*3]-c[r*3-3],c[r*3+1]-c[r*3-2],c[r*3+2]-c[r*3-1]);paint(k,L);}
   st.far=far;return far;
  },
  rest(){for(const st of state)st.sag=null;}};
}
// ---- in the scene: one mesh with its line of ink, her body's own paint and picture. It hangs under the old harness (shown and hidden with it), of which nothing else is drawn.
const short=n=>n.replace(/^.*mixamorig:/,''),turned=(M,v,o)=>{const m=M.m,x=v[0],y=v[1],z=v[2];o[0]=m[0]*x+m[4]*y+m[8]*z;o[1]=m[1]*x+m[5]*y+m[9]*z;o[2]=m[2]*x+m[6]*y+m[10]*z;},moved=(M,v,o)=>{turned(M,v,o);const m=M.m;o[0]+=m[12];o[1]+=m[13];o[2]+=m[14];},unit=v=>{const l=1/(Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2])||1);v[0]*=l;v[1]*=l;v[2]*=l;};
export function createSheathStraps({scene,rika,anchor,harness,cloth=()=>null,spec=STRAPS}){
 const meshes=rika.record.encounter.asset.meshes,body=meshes.find(m=>m.skeleton&&m.getTotalVertices()&&m.metadata?.moonforestOutline!==true&&/body/i.test(m.material?.name??'')),own=meshes.find(m=>m.metadata?.moonforestOutline===true&&m.material);if(!body)return null;
 const bones=body.skeleton.bones,root=rika.root,shape=createStrapShape(spec),names=[...new Set(spec.list.flatMap(o=>Object.keys(o.belt.w)))],J=names.map(n=>{const b=bones.find(x=>short(x.name)===n);return b?{node:b.getTransformNode()??rika.joint(n),inv:b.getAbsoluteInverseBindMatrix().clone(),M:new Matrix()}:null;});if(J.some(x=>!x))return null;
 const ties=spec.list.map(o=>({b:o.belt,w:Object.entries(o.belt.w).map(([n,w])=>[J[names.indexOf(n)],w]),p:F64(3),n:F64(3),l:F64(3)})),hand=[rika.joint('LeftHand'),rika.joint('LeftHandMiddle1')],back=new Matrix(),there=new Matrix(),m=F64(16),q=F64(3),down=F64(3),held=F64(3),at=new Vector3();let taken=null,mesh=null,ink=null,scale=1,lies=null;
 const lastIn=F64(16+3+3+ties.length*9).fill(NaN);let strapAcc=0;
 // Of the game's harness nothing is drawn: it only carries the straps. (Its tongue closed the slit of the old sheath; this one is shut.)
 function empty(H){const had=H.getIndices(),seen=new Set(taken?.seen??[]);for(const c of [H,...H.getChildMeshes(true)])if(c!==mesh&&c.isVisible)seen.add(c);H.setIndices([]);for(const c of seen)c.isVisible=false;taken=()=>{taken=null;if(H.isDisposed())return;H.setIndices(had);for(const c of seen)if(!c.isDisposed())c.isVisible=true;};taken.seen=seen;}
 function build(under){
  mesh=new Mesh('rika-sheath-straps',scene);const d=new VertexData();Object.assign(d,{positions:shape.positions,normals:shape.normals,uvs:shape.uvs,colors:shape.colors,indices:shape.indices});d.applyToMesh(mesh,true);mesh.parent=under;mesh.material=body.material;mesh.useVertexColors=true;mesh.hasVertexAlpha=false;mesh.isPickable=false;mesh.receiveShadows=false;mesh.alwaysSelectAsActiveMesh=true;mesh.renderingGroupId=body.renderingGroupId;mesh.layerMask=body.layerMask;
  mesh.metadata={characterStyleGroup:body.metadata?.characterStyleGroup??'npc',npcLook:body.metadata?.npcLook,npcCharacterStyle:body.metadata?.npcCharacterStyle};
  if(own){ink=new Mesh('rika-sheath-straps-ink',scene);mesh.geometry.applyToMesh(ink);ink.parent=mesh;ink.material=own.material;ink.isPickable=false;ink.receiveShadows=false;ink.alwaysSelectAsActiveMesh=true;ink.renderingGroupId=own.renderingGroupId;ink.alphaIndex=own.alphaIndex;ink.metadata={...own.metadata,characterInkRegistered:false};}}
 // the skirt's outside, asked in the straps' own space
 const outside=(x,y,z)=>{q[0]=x;q[1]=y;q[2]=z;moved(there,q,q);at.copyFromFloats(q[0],q[1],q[2]);return lies.outside(at,scale);};
 const line=n=>{if(n.parent)line(n.parent);n.computeWorldMatrix(true);};
 return {get mesh(){return mesh;},shape,spec,rest(){shape.rest();lastIn[0]=NaN;strapAcc=0;},show(on){if(mesh)mesh.setEnabled(on);},dispose(){ink?.dispose(true,false);mesh?.dispose(true,false);mesh=ink=null;taken?.();},
  // last of all that moves her: skirt, sheath and hand stand where they will be drawn
  update(dt){
   const A=anchor(),H=harness();if(!A||!H)return;if(!mesh||mesh.isDisposed()||mesh.parent!==H){mesh?.dispose();build(H);lastIn[0]=NaN;strapAcc=0;}if(H.getTotalIndices()>0)empty(H);if(!H.isEnabled())return;
   // everything in the harness's own space, but in metres of the model
   root.computeWorldMatrix(true);line(A);line(H);const h=H.getWorldMatrix(),k=scale=rika.scale??1,s=k/Math.hypot(h.m[0],h.m[1],h.m[2]);mesh.scaling.setAll(s);Matrix.ScalingToRef(s,s,s,there);there.multiplyToRef(h,there);there.invertToRef(back);
   for(const j of J){line(j.node);j.inv.multiplyToRef(j.node.getWorldMatrix(),j.M);j.M.multiplyToRef(back,j.M);}
   const a=A.getWorldMatrix().m;for(let i=0;i<3;i++){q[0]=a[i*4];q[1]=a[i*4+1];q[2]=a[i*4+2];turned(back,q,q);unit(q);m[i*4]=q[0];m[i*4+1]=q[1];m[i*4+2]=q[2];}q[0]=a[12];q[1]=a[13];q[2]=a[14];moved(back,q,q);m[12]=q[0];m[13]=q[1];m[14]=q[2];
   down[0]=0;down[1]=-1;down[2]=0;turned(back,down,down);unit(down);const g0=hand[0].getAbsolutePosition(),g1=hand[1].getAbsolutePosition();held[0]=g0.x*.4+g1.x*.6;held[1]=g0.y*.4+g1.y*.6;held[2]=g0.z*.4+g1.z*.6;moved(back,held,held);lies=cloth();const ask=lies?.outside?outside:null;
   for(let i=0;i<ties.length;i++){const t=ties[i],{p,n,l,b}=t;p[0]=p[1]=p[2]=n[0]=n[1]=n[2]=l[0]=l[1]=l[2]=0;for(const [j,w] of t.w){moved(j.M,b.p,q);p[0]+=q[0]*w;p[1]+=q[1]*w;p[2]+=q[2]*w;turned(j.M,b.n,q);n[0]+=q[0]*w;n[1]+=q[1]*w;n[2]+=q[2]*w;turned(j.M,b.l,q);l[0]+=q[0]*w;l[1]+=q[1]*w;l[2]+=q[2]*w;}unit(n);unit(l);}
   // Skip strap rebuild + 15.4KB vertex upload when harness-local sheath/belt/hand inputs are within 0.5mm and sag has settled.
   if(rikaClothOn()&&mesh.metadata.painted&&dt>0&&lastIn[0]===lastIn[0]){
    let diff=0,at_=0;
    for(let i=0;i<16;i++){const d=Math.abs(m[i]-lastIn[at_++]);if(d>diff)diff=d;}
    for(let i=0;i<3;i++){const d=Math.abs(down[i]-lastIn[at_++]);if(d>diff)diff=d;}
    for(let i=0;i<3;i++){const d=Math.abs(held[i]-lastIn[at_++]);if(d>diff)diff=d;}
    for(let i=0;i<ties.length;i++){const t=ties[i];for(let c=0;c<3;c++){const d1=Math.abs(t.p[c]-lastIn[at_++]),d2=Math.abs(t.n[c]-lastIn[at_++]),d3=Math.abs(t.l[c]-lastIn[at_++]);if(d1>diff)diff=d1;if(d2>diff)diff=d2;if(d3>diff)diff=d3;}}
    let settled=true;
    for(let i=0;i<ties.length;i++){const st=shape.state[i],o=shape.list[i],want=Math.min(spec.most,Math.sqrt(.375*st.far*Math.max(0,o.long-st.far)));if(st.sag===null||Math.abs(st.sag-want)>.00025){settled=false;break;}}
    // Only skip when strap anchors are sub-pixel frozen (<0.3mm); live idle breathing updates at full frame rate.
    if(diff<.0003&&settled&&strapAcc+dt<.05){strapAcc+=dt;rikaClothStats.strapSkips++;return;}
   }
   const stepDt=dt>0?Math.min(.1,dt+strapAcc):dt;strapAcc=0;rikaClothStats.strapSteps++;
   {let at_=0;for(let i=0;i<16;i++)lastIn[at_++]=m[i];for(let i=0;i<3;i++)lastIn[at_++]=down[i];for(let i=0;i<3;i++)lastIn[at_++]=held[i];for(let i=0;i<ties.length;i++){const t=ties[i];for(let c=0;c<3;c++){lastIn[at_++]=t.p[c];lastIn[at_++]=t.n[c];lastIn[at_++]=t.l[c];}}}
   for(let i=0;i<ties.length;i++)shape.lay(i,ties[i],m,down,stepDt,ask,held);
   if(!mesh.metadata.painted){mesh.metadata.painted=true;mesh.updateVerticesData('uv',shape.uvs);mesh.updateVerticesData('color',shape.colors);}writeVertices(mesh,'position',shape.positions);writeVertices(mesh,'normal',shape.normals);}};
}
