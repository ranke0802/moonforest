// (copied from the comparison page by sync.sh: do not change here)
// The cloth of the new cape. A net of 41 columns (from her right front edge round behind her to the left one) and 12 rows (neck to hem) is reckoned in small steps (position based): it falls by its weight,
// is never longer than it is cut and never wider; narrower it may be, without pushing back. So what the shoulders do not carry hangs plumb. What it is narrower than it was cut lies in folds: each fold is as
// high as the surplus of cloth there asks (createSheet): they open when she turns and gather where an arm lifts it.
// No Babylon in here: the same file runs in the lab (cape2/lab) against every recorded movement. Nothing is made anew from frame to frame.
const D=Math.PI/180,clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k,sq=Math.sqrt;
export const CLOTH=Object.freeze({
 half:20,rows:12,fine:2,
 // the cut, laid flat: at which column of a side, at which angle from the middle of her front (deg), how far from the neck (m) the hem has a corner; between two corners it runs straight.
 // Front edge, front tip, side tip, tip behind, and the notch in the middle of the back.
 cut:[[0,9,.42],[4,38,.80],[10,93,.73],[16,146,.98],[20,180,.70]],round:.07,
 // how much cloth lies round her at a distance s from the neck, as a share of a flat circle: over the shoulders (to s1), below them; and how wide it stands by itself
 full:[.78,.14,.74],hangs:[.60,.14,.30],
 gravity:9.8,drag:1.45,along:.62,damp:1.5,most:9,calm:2.2,flutter:.50,
 step:1/118,turns:1,air:[.0045,.0070],
 // how much is put right in one go: towards the width it stands in by itself (soft: a tenth of its weight); kinks, across and down (of the fourth order: a round stays round, nothing is drawn towards her);
 // aslant only against being drawn out
 spread:.004,smooth:[.30,.22],shear:.25,tether:1.01,swing:[.14,.035],home:[.16,.84,.72],far:[.012,.17,.62],seam:4,give:.009,lap:[.006,.0035],
 // of her own starts, stops and jumps the cloth takes this share at once (the game has her at full speed in a fifth of a second: all of it would throw the cape over her head); how high it may fly: at most to her
 // shoulders, the hem so much lower (m)
 share:.62,under:.16,
 // of her turns it takes this share at once: of a slow one, of a very quick one, between these speeds (rad/s): she can whirl round in a fifth of a second, all of it would wind the cape round her
 turn:[.25,.90,4,14],
});
// angle (deg from the front, + by her left) and length of each column; tip: 1 where the hem has a corner that hangs down
export function cutOf(spec=CLOTH){const h=spec.half,C=2*h+1,ang=new Float64Array(C),len=new Float64Array(C),tip=new Uint8Array(C),T=spec.cut,o=spec.round;for(let k=0;k<=h;k++){let i=0;while(i<T.length-2&&k>=T[i+1][0])i++;const [k0,a0,l0]=T[i],[k1,a1,l1]=T[i+1],a=mix(a0,a1,(k-k0)/(k1-k0)),A=(a-a0)*D,B=(a1-a)*D,r0=l0+o,r1=l1+o,l=r0*r1*Math.sin(A+B)/(r1*Math.sin(B)+r0*Math.sin(A)+(A+B<1e-6?1:0))-o;// the straight line between two corners, seen from the neck
  ang[C-1-k]=a;ang[k]=-a;len[C-1-k]=len[k]=l;}for(let i=1;i<T.length-1;i++)tip[T[i][0]]=tip[C-1-T[i][0]]=1;return {ang,len,C,tip};}
// ring: the neck's line at rest, one place for each column (bind pose, m); held: [index of particle …] kept where `pin` says (all of row 0, and the front edges down to the brooch)
// core: the same solver in WebAssembly (core.js openCape), if there is one: then the numbers lie in its memory and it does the steps
export function createCloth({ring,held,spec=CLOTH,core=null}){
 const {ang,len,C,tip}=cutOf(spec),R=spec.rows,N=C*R;if(core&&(core.C!==C||core.R!==R||core.fine!==spec.fine||spec.turns!==1))core=null;
 const room=(name,n)=>core?core.room(name,n):new Float64Array(n),X=room('X',N*3),O=room('O',N*3),V=room('V',N*3),G=room('G',N*3),B2=new Float64Array(N*3),free=new Uint8Array(N).fill(1),pin=room('pin',held.length*3),pin0=room('pin0',held.length*3);
 for(const i of held)free[i]=0;const lies=i=>free[i]===1||i>C&&i<2*C-1;// (the yoke is led, but her shirt may push it out)
 // ---- threads: down each column; across each row as it was cut (wide) and as it stands by itself (rest)
 const down=new Float64Array(C),wide=new Float64Array(N),flat=new Float64Array(N),rest=new Float64Array(N),slant=new Float64Array(N*2),reach=new Float64Array(N);
 for(let c=0;c<C;c++)down[c]=len[c]/(R-1);
 const share=(T,s)=>T[0]*Math.min(s,T[1])+T[2]*Math.max(0,s-T[1]);
 for(let r=0;r<R;r++)for(let c=0;c<C-1;c++){const w0=Math.hypot(ring[c*3+3]-ring[c*3],ring[c*3+4]-ring[c*3+1],ring[c*3+5]-ring[c*3+2]),s=(len[c]+len[c+1])/2*r/(R-1),da=((ang[c]-ang[c+1]+720)%360)*D;// (two columns of different length: the thread between them runs aslant)
  const k=(down[c+1]-down[c])*r;flat[r*C+c]=w0+da*share(spec.full,s);wide[r*C+c]=Math.hypot(flat[r*C+c],k);rest[r*C+c]=Math.hypot(w0*.96+da*share(spec.hangs,s),k);}
 for(let r=1;r<R;r++)for(let c=0;c<C-1;c++){const w=(flat[(r-1)*C+c]+flat[r*C+c])/2,k=(down[c+1]-down[c])*r;slant[(r*C+c)*2]=Math.hypot(down[c]+k,w)*1.03;slant[(r*C+c)*2+1]=Math.hypot(down[c+1]-k,w)*1.03;}
 for(let r=0;r<R;r++)for(let c=0;c<C;c++)reach[r*C+c]=len[c]*r/(R-1)*spec.tether;
 // ---- which rods come near which patch of the net
 const PC=5,PR=3,BC=Math.ceil(C/PC),BR=Math.ceil(R/PR),LONG=72,box=new Float64Array(BC*BR*6),wide_=new Uint8Array(BC*BR*LONG),many=new Uint8Array(BC*BR);let K0=null,KA=null,KB=null;
 // the air's waves over the columns, once for all; how far each row's flutter has got, and how fast the air passes it
 const W6=new Float64Array(C*6),beat=new Float64Array(R),pace=new Float64Array(R);for(let c=0;c<C;c++){const w=c*6,q=c*.55+Math.sin(c*1.7)*1.3;W6[w]=Math.cos(c*.21);W6[w+1]=Math.sin(c*.21);W6[w+2]=Math.cos(c*.37);W6[w+3]=Math.sin(c*.37);W6[w+4]=Math.cos(q);W6[w+5]=Math.sin(q);}
 let started=false,clock=0,fresh=true,was=0;const faced=[0,1,0];const kv=[0,0,0],mid=(C>>1)*3;// (the middle of the neck behind)
 let phase=0,cold=true,hull=null;function near(K,n){phase=(phase+1)%3;// K: rods now, K0: a frame ago; x y z x y z ra rb slip; hull: the box round each of them, now and a frame ago
  const g=.045;for(let k=0;k<n;k++){const o=k*9,b=k*6,q=Math.max(K[o+6],K[o+7])+g;for(let e=0;e<3;e++){const u=K[o+e],v=K[o+3+e],w=K0[o+e],z=K0[o+3+e],a=u<v?u:v,c=w<z?w:z,d=u>v?u:v,f=w>z?w:z;hull[b+e]=(a<c?a:c)-q;hull[b+3+e]=(d>f?d:f)+q;}}
  for(let br=0;br<BR;br++)for(let bc=0;bc<BC;bc++){if(!cold&&(br*BC+bc)%3!==phase)continue;let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9;const r1=Math.min(R,br*PR+PR+1),c1=Math.min(C,bc*PC+PC+1);for(let r=br*PR;r<r1;r++)for(let c=bc*PC;c<c1;c++){const o=(r*C+c)*3,x=X[o],y=X[o+1],z=X[o+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;}
   const b=br*BC+bc,l=b*LONG,e=b*6;box[e]=x0;box[e+1]=y0;box[e+2]=z0;box[e+3]=x1;box[e+4]=y1;box[e+5]=z1;const list=wide_;let m=0;for(let k=0;k<n&&m<LONG;k++){const h=k*6;if(hull[h+3]<x0||hull[h]>x1||hull[h+4]<y0||hull[h+1]>y1||hull[h+5]<z0||hull[h+2]>z1)continue;list[l+m++]=k;}many[b]=m;}}
 // out of her: X against the rods where they are now (KB), with where they and the cloth were a step ago (KA, O). What lies on a rod is lifted straight off it. What has got deep into one or through it goes to the
 // far side, seen from the middle of her: the cloth always comes to lie OVER an arm, never between arm and body.
 const axis=new Float64Array(7);// from the hips' middle to the neck: place, way, length
 // which way is over each rod: away from the middle of her and, the more an arm is stretched out, up; square to the rod. (A rod in the middle of her has none: there each place of the cloth has its own.)
 let over=null,arms=null,outs=null;const bare1=new Uint8Array(3);function overs(n,u){const B=KB,W=worn;for(let q=0;q<n;q++){const k=q*9,o=q*4,side=arms?arms[q]:0;
  if((side===1||side===2)&&bare1[side]||side===4&&bare1[1]&&bare1[2]||side===5&&bare1[2]){const g=side===5?-1.6:side===4?0:side===2?-.4:.4,f=W.front,l=W.left,w=W.up,dx=B[k+3]-B[k],dy=B[k+4]-B[k+1],dz=B[k+5]-B[k+2],d2=dx*dx+dy*dy+dz*dz+1e-9;let x=-f[0]*.9+w[0]*.12+l[0]*g,y=-f[1]*.9+w[1]*.12+l[1]*g,z=-f[2]*.9+w[2]*.12+l[2]*g;const t=(x*dx+y*dy+z*dz)/d2;x-=dx*t;y-=dy*t;z-=dz*t;const m=1/(sq(x*x+y*y+z*z)+1e-9);over[o]=x*m;over[o+1]=y*m;over[o+2]=z*m;over[o+3]=1;continue;}
  if(outs&&outs[o+3]){over[o]=outs[o];over[o+1]=outs[o+1];over[o+2]=outs[o+2];over[o+3]=outs[o+3];continue;}const dx=B[k+3]-B[k],dy=B[k+4]-B[k+1],dz=B[k+5]-B[k+2],cx=B[k]+dx*.5-axis[0],cy=B[k+1]+dy*.5-axis[1],cz=B[k+2]+dz*.5-axis[2],d2=dx*dx+dy*dy+dz*dz;let g=cx*axis[3]+cy*axis[4]+cz*axis[5];g=g<0?0:g>axis[6]?axis[6]:g;let x=cx-axis[3]*g,y=cy-axis[4]*g,z=cz-axis[5]*g,l=sq(x*x+y*y+z*z);if(l<.09){over[o+3]=0;continue;}x/=l;y/=l;z/=l;if(arms&&arms[q]&&u){const a=x*dx+y*dy+z*dz,g=1.2*a*a/(d2+1e-9);x+=u[0]*g;y+=u[1]*g;z+=u[2]*g;}const w=d2>1e-6?(x*dx+y*dy+z*dz)/d2:0;x-=dx*w;y-=dy*w;z-=dz*w;l=sq(x*x+y*y+z*z);if(l<.12){over[o+3]=0;continue;}over[o]=x/l;over[o+1]=y/l;over[o+2]=z/l;over[o+3]=.8;}}
 // for each body: one over its length squared, and whether it moves so quickly past the rest of her that something could have gone through it in this step (drift: her own way in this step: all of it goes along)
 const drift=new Float64Array(3);let less=null,quick=null;function swift(n){const [d0,d1,d2]=drift;for(let q=0;q<n;q++){const k=q*9,A=KA,B=KB,dx=B[k+3]-B[k],dy=B[k+4]-B[k+1],dz=B[k+5]-B[k+2],r=.35*Math.min(B[k+6],B[k+7]),a0=B[k]-A[k]-d0,a1=B[k+1]-A[k+1]-d1,a2=B[k+2]-A[k+2]-d2,b0=B[k+3]-A[k+3]-d0,b1=B[k+4]-A[k+4]-d1,b2=B[k+5]-A[k+5]-d2,a=a0*a0+a1*a1+a2*a2,b=b0*b0+b1*b1+b2*b2;less[q]=1/(dx*dx+dy*dy+dz*dz+1e-12);quick[q]=a>r*r||b>r*r?1:0;}}
 const next=new Int16Array(N);// for each place of the net the body it is closest to (-1: none near)
 // few: the bodies within a hand's breadth and a half of each place. A third of the net asks all bodies anew in every frame, the rest only these
 const FEW=16,few=new Uint8Array(N*FEW),nfew=new Uint8Array(N);
 function out(rub,round){next.fill(-1);
  const A=KA,B=KB,air0=spec.air[0],air1=spec.air[1],x0=axis[0],y0=axis[1],z0=axis[2],u0=axis[3],u1=axis[4],u2=axis[5],long=axis[6];for(let r=0;r<R;r++){const br=(r/PR|0)*BC,air=air0+(air1-air0)*Math.min(1,r/5);for(let c=0;c<C;c++){const i=r*C+c;if(!lies(i))continue;const b=br+(c/PC|0),first=round&&(cold||b%3===phase),m=first?many[b]:nfew[i];if(first)nfew[i]=0;if(!m)continue;const o=i*3,l=first?b*LONG:i*FEW,list=first?wide_:few;let x=X[o],y=X[o+1],z=X[o+2],room=.034,got=0;const mx=x-O[o]-drift[0],my=y-O[o+1]-drift[1],mz=z-O[o+2]-drift[2],swiftly=mx*mx+my*my+mz*mz>.00012;
   for(let q=0;q<m;q++){const g9=list[l+q],k=g9*9,ax=B[k],ay=B[k+1],az=B[k+2],dx=B[k+3]-ax,dy=B[k+4]-ay,dz=B[k+5]-az,px=x-ax,py=y-ay,pz=z-az;let t=(px*dx+py*dy+pz*dz)*less[g9];t=t<0?0:t>1?1:t;const ex=px-dx*t,ey=py-dy*t,ez=pz-dz*t,e2=ex*ex+ey*ey+ez*ez,rad=B[k+6]+(B[k+7]-B[k+6])*t+air,far=rad+(first?.125:.09);if(e2>far*far)continue;if(first&&got<FEW){few[i*FEW+got++]=list[l+q];nfew[i]=got;}if(e2<(rad+room)*(rad+room)){room=sq(e2)-rad;next[i]=list[l+q];}if(e2>=rad*rad&&!swiftly&&!quick[g9])continue;
    // a step ago, seen from the same rod
    const a0=A[k],a1=A[k+1],a2=A[k+2],b0=A[k+3]-a0,b1=A[k+4]-a1,b2=A[k+5]-a2,s0=O[o]-a0,s1=O[o+1]-a1,s2=O[o+2]-a2;let u=(s0*b0+s1*b1+s2*b2)/(b0*b0+b1*b1+b2*b2+1e-12);u=u<0?0:u>1?1:u;const crossed=(s0-b0*u)*ex+(s1-b1*u)*ey+(s2-b2*u)*ez<0;
    if(!crossed&&e2>=rad*rad)continue;
    const cx=ax+dx*t,cy=ay+dy*t,cz=az+dz*t;let nx=ex,ny=ey,nz=ez;
    // Deep in it or through it: back to the side it was on a step ago. If it was in there already: over it (the rod's own way out, or in the middle of her this place's way out).
    const own=arms?arms[list[l+q]]:0;
    if((own===1||own===2)&&bare1[own]||own===4&&bare1[1]&&bare1[2]||own===5&&bare1[2]){const w4=list[l+q]*4,el=1/(sq(e2)+1e-9),up=(ex*over[w4]+ey*over[w4+1]+ez*over[w4+2])*el;if(crossed||e2<rad*rad*.36||up<-.1){hit[i]=1;const s=up>0?el*.35:0;nx=over[w4]+ex*s;ny=over[w4+1]+ey*s;nz=over[w4+2]+ez*s;}}
    else if(crossed||e2<rad*rad*.36){hit[i]=1;const p0=s0-b0*u,p1=s1-b1*u,p2=s2-b2*u,l0=p0*p0+p1*p1+p2*p2,el=1/(sq(e2)+1e-9);
     if(l0>rad*rad*.5||(own===1||own===2)&&before(cx,cy,cz,own)){const m=1/(sq(l0)+1e-9),s=crossed?0:.35*el;nx=p0*m+ex*s;ny=p1*m+ey*s;nz=p2*m+ez*s;}
     else{const w4=list[l+q]*4;let ox=over[w4],oy=over[w4+1],oz=over[w4+2];if(!over[w4+3]){let g=(x-x0)*u0+(y-y0)*u1+(z-z0)*u2;g=g<0?0:g>long?long:g;ox=x-x0-u0*g;oy=y-y0-u1*g;oz=z-z0-u2*g;const d2=dx*dx+dy*dy+dz*dz,w=d2>1e-6?(ox*dx+oy*dy+oz*dz)/d2:0;ox-=dx*w;oy-=dy*w;oz-=dz*w;const ol=1/(sq(ox*ox+oy*oy+oz*oz)+1e-9);ox*=ol;oy*=ol;oz*=ol;}
      const s=ex*ox+ey*oy+ez*oz>0?el*.35:0;nx=ox+ex*s;ny=oy+ey*s;nz=oz+ez*s;}}
    const l2=1/(sq(nx*nx+ny*ny+nz*nz)+1e-12);nx*=l2;ny*=l2;nz*=l2;let qx=cx+nx*rad,qy=cy+ny*rad,qz=cz+nz*rad;
    // the cloth is taken along by what it lies ON; what merely keeps it from coming in does not hold it
    if(rub>0&&ny>.25){const mx=cx-(a0+b0*t),my=cy-(a1+b1*t),mz=cz-(a2+b2*t);let ux=qx-O[o]-mx,uy=qy-O[o+1]-my,uz=qz-O[o+2]-mz;const un=ux*nx+uy*ny+uz*nz,s=B[k+8]*rub*(ny-.25)*1.33;qx-=(ux-nx*un)*s;qy-=(uy-ny*un)*s;qz-=(uz-nz*un)*s;}
    x=qx;y=qy;z=qz;}
   X[o]=x;X[o+1]=y;X[o+2]=z;}}}
 // the threads between two places: where one cuts the corner of a round body, both ends are lifted until it only touches. (A coarse net laid over an arm would else let the arm look through between its places.)
 // is the place x y z on an arm (side 1 right, 2 left) before the front edge of that side: outside the cape?
 const hit=new Uint8Array(N);// lifted out of something in this step: that gives it no speed
 let worn=null;function before(x,y,z,side){if(!worn)return false;const f=worn.front,l=worn.left,a=worn.at,e=worn.rim,h=(side-1)*2;x-=a[0];y-=a[1];z-=a[2];const F=x*f[0]+y*f[1]+z*f[2],L=(x*l[0]+y*l[1]+z*l[2])*(side===2?1:-1);return L*e[h]-F*e[h+1]<0;}
 function thread(i,j,q){const B=KB,k=q*9,o=i*3,p=j*3,px=X[o],py=X[o+1],pz=X[o+2],ux=X[p]-px,uy=X[p+1]-py,uz=X[p+2]-pz,vx=B[k+3]-B[k],vy=B[k+4]-B[k+1],vz=B[k+5]-B[k+2],wx=px-B[k],wy=py-B[k+1],wz=pz-B[k+2];
  // the two lines pass one another farther off than the body is thick: nothing to do
  const n0=uy*vz-uz*vy,n1=uz*vx-ux*vz,n2=ux*vy-uy*vx,g0=wx*n0+wy*n1+wz*n2,thick=(B[k+6]>B[k+7]?B[k+6]:B[k+7])+spec.air[0]*.8;if(g0*g0>thick*thick*(n0*n0+n1*n1+n2*n2))return;const a=ux*ux+uy*uy+uz*uz+1e-12,c=vx*vx+vy*vy+vz*vz,b=ux*vx+uy*vy+uz*vz,d=ux*wx+uy*wy+uz*wz,e=vx*wx+vy*wy+vz*wz,D=a*c-b*b;
  let s=D>1e-10?(b*e-c*d)/D:.5;s=s<0?0:s>1?1:s;let t=c>1e-8?(b*s+e)/c:0;t=t<0?0:t>1?1:t;s=(b*t-d)/a;if(s<.04||s>.96)return;let x=wx+ux*s-vx*t,y=wy+uy*s-vy*t,z=wz+uz*s-vz*t;const rad=B[k+6]+(B[k+7]-B[k+6])*t+spec.air[0]*.8,l2=x*x+y*y+z*z;if(l2>=rad*rad)return;const l=sq(l2)+1e-9,w4=q*4,V=over[w4+3],own=arms?arms[q]:0,turned=(own===1||own===2)&&bare1[own]||own===4&&bare1[1]&&bare1[2]||own===5&&bare1[2]?-.1:-.3;
  let nx=x/l,ny=y/l,nz=z/l;if(V&&(l<rad*.45||nx*over[w4]+ny*over[w4+1]+nz*over[w4+2]<turned)&&!((own===1||own===2)&&!bare1[own]&&before(B[k]+vx*t,B[k+1]+vy*t,B[k+2]+vz*t,own))){const g=l>=rad*.45?0:.4;nx=nx*g+over[w4];ny=ny*g+over[w4+1];nz=nz*g+over[w4+2];const m=1/(sq(nx*nx+ny*ny+nz*nz)+1e-9);nx*=m;ny*=m;nz*=m;}
  // how far along n until it is clear
  const h=x*nx+y*ny+z*nz,far=sq(Math.max(0,h*h-l2+rad*rad))-h;if(far<=0)return;const fa=lies(i)?1-s:0,fb=lies(j)?s:0,sum=fa*fa+fb*fb;if(sum<.01)return;let g=far/sum;const top=.04/Math.max(fa,fb);if(g>top)g=top;const ga=g*fa,gb=g*fb,h1=ga*.85,h2=gb*.85;X[o]+=nx*ga;X[o+1]+=ny*ga;X[o+2]+=nz*ga;X[p]+=nx*gb;X[p+1]+=ny*gb;X[p+2]+=nz*gb;hit[i]=hit[j]=1;}
 function between(){for(let r=1;r<R;r++)for(let c=0;c<C;c++){const i=r*C+c,k=next[i];if(c<C-1){const m=next[i+1];if(k>=0)thread(i,i+1,k);if(m>=0&&m!==k)thread(i,i+1,m);}if(r<R-1){const m=next[i+C];if(k>=0)thread(i,i+C,k);if(m>=0&&m!==k)thread(i,i+C,m);}}}
 // the meshes themselves against what is thinner than they are (thumb, fingers, wrist, pommel): the four places round the mesh that a round piece looks through are lifted off it together.
 // tips: {n, rod, at (0 … 1 along it), on (is it under the cloth?)}
 function meshes(tips){const B=KB;for(let q=0;q<tips.n;q++){if(!tips.on[q])continue;const k=tips.rod[q]*9,t=tips.at[q],x=B[k]+(B[k+3]-B[k])*t,y=B[k+1]+(B[k+4]-B[k+1])*t,z=B[k+2]+(B[k+5]-B[k+2])*t,rad=B[k+6]+(B[k+7]-B[k+6])*t+spec.air[0],g=rad+.05;
   for(let b=0;b<BC*BR;b++){const e=b*6;if(x+g<box[e]||y+g<box[e+1]||z+g<box[e+2]||x-g>box[e+3]||y-g>box[e+4]||z-g>box[e+5])continue;const br=b/BC|0,bc=b%BC,r1=Math.min(R-1,br*PR+PR),c1=Math.min(C-1,bc*PC+PC);
    for(let r=br*PR;r<r1;r++)for(let c=bc*PC;c<c1;c++){const i=r*C+c,A=i*3,H=A+3,L=A+C*3,E=L+3,mx=(X[A]+X[E])*.5-x,my=(X[A+1]+X[E+1])*.5-y,mz=(X[A+2]+X[E+2])*.5-z;if(mx*mx+my*my+mz*mz>.0130)continue;
     const ux=X[H]-X[A],uy=X[H+1]-X[A+1],uz=X[H+2]-X[A+2],vx=X[L]-X[A],vy=X[L+1]-X[A+1],vz=X[L+2]-X[A+2],px=x-X[A],py=y-X[A+1],pz=z-X[A+2],uu=ux*ux+uy*uy+uz*uz,uv=ux*vx+uy*vy+uz*vz,vv=vx*vx+vy*vy+vz*vz,pu=px*ux+py*uy+pz*uz,pv=px*vx+py*vy+pz*vz,d=uu*vv-uv*uv;if(d<1e-12)continue;
     let u=(pu*vv-pv*uv)/d,v=(pv*uu-pu*uv)/d;if(u<-.08||u>1.08||v<-.08||v>1.08)continue;u=u<0?0:u>1?1:u;v=v<0?0:v>1?1:v;let nx=G[A]+G[H]+G[L]+G[E],ny=G[A+1]+G[H+1]+G[L+1]+G[E+1],nz=G[A+2]+G[H+2]+G[L+2]+G[E+2];const nl=1/(sq(nx*nx+ny*ny+nz*nz)+1e-9);nx*=nl;ny*=nl;nz*=nl;
     const wa=(1-u)*(1-v),wb=u*(1-v),wc=(1-u)*v,wd=u*v,s=(X[A]*wa+X[H]*wb+X[L]*wc+X[E]*wd-x)*nx+(X[A+1]*wa+X[H+1]*wb+X[L+1]*wc+X[E+1]*wd-y)*ny+(X[A+2]*wa+X[H+2]*wb+X[L+2]*wc+X[E+2]*wd-z)*nz;if(s>=rad||s<-.075)continue;
     const fa=free[i]?wa:0,fb=free[i+1]?wb:0,fc=free[i+C]?wc:0,fd=free[i+C+1]?wd:0,sum=fa*fa+fb*fb+fc*fc+fd*fd;if(sum<.02)continue;let m=(rad-s);if(m>.035)m=.035;m/=sum;X[A]+=nx*m*fa;X[A+1]+=ny*m*fa;X[A+2]+=nz*m*fa;X[H]+=nx*m*fb;X[H+1]+=ny*m*fb;X[H+2]+=nz*m*fb;X[L]+=nx*m*fc;X[L+1]+=ny*m*fc;X[L+2]+=nz*m*fc;X[E]+=nx*m*fd;X[E+1]+=ny*m*fd;X[E+2]+=nz*m*fd;}}}}
 // out of her skirt: seen from the middle of her hips the cloth is always farther out than the leather, at every height and all round
 const S0=new Float64Array(84),S1=new Float64Array(84),SR=new Float64Array(24),SY=new Float64Array(24),SF=new Float64Array(12);let hasSkirt=false;
 function skirtAt(S,k){// the strips' outsides at the share k of the way, in the hips' own frame: height and radius
  for(let e=0;e<12;e++)SF[e]=S0[72+e]+(S[72+e]-S0[72+e])*k;for(let a=3;a<12;a+=3){const l=1/sq(SF[a]*SF[a]+SF[a+1]*SF[a+1]+SF[a+2]*SF[a+2]);SF[a]*=l;SF[a+1]*=l;SF[a+2]*=l;}
  for(let q=0;q<24;q++){const o=q*3,x=S0[o]+(S[o]-S0[o])*k-SF[0],y=S0[o+1]+(S[o+1]-S0[o+1])*k-SF[1],z=S0[o+2]+(S[o+2]-S0[o+2])*k-SF[2],a=x*SF[3]+y*SF[4]+z*SF[5],b=x*SF[9]+y*SF[10]+z*SF[11];SR[q]=sq(a*a+b*b);SA[q]=angle(a,b);SY[q]=x*SF[6]+y*SF[7]+z*SF[8];}
  // all round in 32 directions, between where the strips stand
  for(let j=0;j<3;j++){let q=0,a0=SA[j],a1=SA[3+j];while(a1<a0)a1+=TAU;const first=a0;let n=Math.ceil(a0/TAU*32-1e-9);for(let e=0;e<32;e++,n++){const a=n*TAU/32;while(a>a1&&q<7){q++;a0=a1;a1=SA[((q+1)&7)*3+j];while(a1<a0)a1+=TAU;if(q===7)a1=first+TAU;}const t=clamp((a-a0)/(a1-a0+1e-9),0,1),u=q*3+j,v=((q+1)&7)*3+j,o=(((n%32)+32)%32)*3+j;TR[o]=SR[u]+(SR[v]-SR[u])*t+.024*t*(1-t);TY[o]=SY[u]+(SY[v]-SY[u])*t;}}
  topY=-9;lowY=9;wideR=0;for(let e=0;e<96;e+=3){if(TY[e]>topY)topY=TY[e];if(TY[e+2]<lowY)lowY=TY[e+2];for(let j=0;j<3;j++)if(TR[e+j]>wideR)wideR=TR[e+j];TS[e]=(TR[e+1]-TR[e])/(TY[e+1]-TY[e]-1e-9);TS[e+1]=(TR[e+2]-TR[e+1])/(TY[e+2]-TY[e+1]-1e-9);}}
 const TAU=Math.PI*2,SA=new Float64Array(24),TR=new Float64Array(96),TY=new Float64Array(96);let topY=0,lowY=0,wideR=0;
 // how far out the leather is at the height y in one of the 32 directions (TS: how much wider it gets for each metre)
 const TS=new Float64Array(96),strip=(o,y)=>{const y1=TY[o+1];if(y>=y1){const d=y-TY[o];return d<0?TR[o]+d*TS[o]:TR[o];}const y2=TY[o+2];return TR[o+1]+((y>y2?y:y2)-y1)*TS[o+1];};
 const angle=(y,x)=>{const a=Math.abs(x),b=Math.abs(y),m=a>b?a:b,n=a>b?b:a,q=n/(m+1e-12),s=q*q;let r=((-.0464964749*s+.15931422)*s-.327622764)*s*q+q;if(b>a)r=1.5707963268-r;if(x<0)r=3.1415926536-r;return y<0?-r:r;};
 function skirtOut(A,from,to,air){const cx=SF[0],cy=SF[1],cz=SF[2],top=topY+.02,low=lowY-.004;for(let i=from;i<to;i++){const o=i*3,x=A[o]-cx,y=A[o+1]-cy,z=A[o+2]-cz;if(x*x+y*y+z*z>.13)continue;const h=x*SF[6]+y*SF[7]+z*SF[8];if(h>top||h<low)continue;const a=x*SF[3]+y*SF[4]+z*SF[5],b=x*SF[9]+y*SF[10]+z*SF[11],r=sq(a*a+b*b);if(r>wideR+air)continue;const g=(angle(a,b)/TAU*32+32)%32,q=(g|0)*3,f=g-(g|0),n=q===93?0:q+3;if(h<TY[q+2]+(TY[n+2]-TY[q+2])*f-.004)continue;
   const R1=strip(q,h)*(1-f)+strip(n,h)*f+air;if(r>=R1)continue;const d=(R1-r)/(r+1e-6);A[o]+=(SF[3]*a+SF[9]*b)*d;A[o+1]+=(SF[4]*a+SF[10]*b)*d;A[o+2]+=(SF[5]*a+SF[11]*b)*d;}}
 let part=1;// how long a step is against the one all shares below are given for (1/118 s)
 function threads(turn,first){
  // down: the upper end gives a little less
  for(let i=C;i<N;i++){const u=i-C,o=i*3,p=u*3,L=down[i%C],dx=X[o]-X[p],dy=X[o+1]-X[p+1],dz=X[o+2]-X[p+2],d=sq(dx*dx+dy*dy+dz*dz)+1e-9,e=(d-L)/d*(d>L?1:.35),a=free[u],b=free[i],s=a?.42:0,w=b?(a?.58:1):0;if(a){X[p]+=dx*e*s;X[p+1]+=dy*e*s;X[p+2]+=dz*e*s;}if(b){X[o]-=dx*e*w;X[o+1]-=dy*e*w;X[o+2]-=dz*e*w;}}
  // across, from one side and from the other in turn: never wider than cut; softly towards how it stands; never so narrow that two columns could change places
  const soft=spec.spread*part;for(let r=1;r<R;r++)for(let q=0;q<C-1;q++){const c=turn&1?C-2-q:q,i=r*C+c,o=i*3,L=wide[i],H=rest[i],dx=X[o+3]-X[o],dy=X[o+4]-X[o+1],dz=X[o+5]-X[o+2],d=sq(dx*dx+dy*dy+dz*dz)+1e-9,e=(d>L?(d-L)*.5:d<L*.22?(d-L*.22)*.4:d<H?(d-H)*soft:0)/d;if(e===0)continue;const a=free[i],b=free[i+1],s=a?(b?1:2):0,w=b?(a?1:2):0;X[o]+=dx*e*s;X[o+1]+=dy*e*s;X[o+2]+=dz*e*s;X[o+3]-=dx*e*w;X[o+4]-=dy*e*w;X[o+5]-=dz*e*w;}
  if(!first)return;
  // aslant: only against being drawn out
  const sh=spec.shear*.5;for(let r=1;r<R;r++)for(let c=0;c<C-1;c++){const k=(r*C+c)*2;for(let q=0;q<2;q++){const i=(r-1)*C+c+q,j=r*C+c+1-q,o=i*3,p=j*3,L=slant[k+q],dx=X[p]-X[o],dy=X[p+1]-X[o+1],dz=X[p+2]-X[o+2],d2=dx*dx+dy*dy+dz*dz;if(d2<=L*L)continue;const d=sq(d2),e=(d-L)/d*sh;if(free[i]){X[o]+=dx*e;X[o+1]+=dy*e;X[o+2]+=dz*e;}if(free[j]){X[p]-=dx*e;X[p+1]-=dy*e;X[p+2]-=dz*e;}}}
  // no kinks: the bend at a place like the bends beside it
  const k0=spec.smooth[0]*.25*part,k1=spec.smooth[1]*.25*part;for(let r=1;r<R;r++)for(let c=1;c<C-1;c++){const o=(r*C+c)*3;for(let e=0;e<3;e++)B2[o+e]=X[o-3+e]-2*X[o+e]+X[o+3+e];}
  for(let r=1;r<R;r++)for(let c=1;c<C-1;c++){const i=r*C+c;if(!free[i])continue;const o=i*3,l=c>1?-3:0,q=c<C-2?3:0;for(let e=0;e<3;e++)X[o+e]+=(B2[o+e]-(B2[o+l+e]+B2[o+q+e])*.5)*k0;}
  const S=C*3;for(let r=1;r<R-1;r++)for(let c=0;c<C;c++){const o=(r*C+c)*3;for(let e=0;e<3;e++)B2[o+e]=X[o-S+e]-2*X[o+e]+X[o+S+e];}
  for(let r=1;r<R-1;r++)for(let c=0;c<C;c++){const i=r*C+c;if(!free[i])continue;const o=i*3,l=r>1?-S:0,q=r<R-2?S:0;for(let e=0;e<3;e++)X[o+e]+=(B2[o+e]-(B2[o+l+e]+B2[o+q+e])*.5)*k1;}
 }
 // the two front edges are shut below the brooch, her left one a finger's breadth over the right one (k: how much; thrown back they are open; w: which way is left, which ahead)
 function seam(k,w){if(k<=.01)return;const a=-2*spec.lap[0],b=spec.lap[1];for(let r=1;r<=spec.seam;r++){const i=r*C,j=i+C-1,o=i*3,p=j*3;if(!free[i])continue;for(let e=0;e<3;e++){const m=(X[p+e]-X[o+e]-(w?w.left[e]*a+w.front[e]*b:0))*.5*k;X[o+e]+=m;X[p+e]-=m;}}}
 // never farther from the neck than the thread is long
 function tethers(){for(let i=C;i<N;i++){if(!free[i])continue;const o=i*3,p=(i%C)*3,dx=X[o]-X[p],dy=X[o+1]-X[p+1],dz=X[o+2]-X[p+2],d2=dx*dx+dy*dy+dz*dz,L=reach[i];if(d2>L*L){const s=L/sq(d2);X[o]=X[p]+dx*s;X[o+1]=X[p+1]+dy*s;X[o+2]=X[p+2]+dz*s;}}}
 // each column stays in its own direction from her neck (wear.js): what has swung out of it comes back round her, the hem softer than what hangs near the neck. Seen from above, about `up`.
 // (only for the bake)
 function sectors(p,S,k0,k1,shut){const {left:l,front:f,at}=p,half=(C-1)/2;for(let c=0;c<C;c++){const front=Math.max(0,1-Math.min(c,C-1-c)/7)*shut;const q=c*4,a0=S[q],a1=S[q+1],b0=S[q+2],b1=S[q+3],sg=c>half?1:-1;for(let r=2;r<R;r++){const i=r*C+c;if(!free[i])continue;const o=i*3,x=X[o]-at[0],y=X[o+1]-at[1],z=X[o+2]-at[2],F=x*f[0]+y*f[1]+z*f[2],L=x*l[0]+y*l[1]+z*l[2];
    // past the front edge, past the back edge
    if((L*a0-F*a1)*sg>=0&&(L*b0-F*b1)*sg<=0)continue;const d=sq(F*F+L*L);if(d<.03)continue;const nearer=F*a0+L*a1>F*b0+L*b1,tF=(nearer?a0:b0)*d-F,tL=(nearer?a1:b1)*d-L,k=(k0+(k1-k0)*r/(R-1))*(r<=spec.seam+1?1-front:1);X[o]+=(f[0]*tF+l[0]*tL)*k;X[o+1]+=(f[1]*tF+l[1]*tL)*k;X[o+2]+=(f[2]*tF+l[2]*tL)*k;}}}
 // the bake (lab/drape.mjs) leads single places: [index, x, y, z, how much] one after the other
 function lead(L){for(let q=0;q<L.length;q+=5){const o=L[q]*3,k=L[q+4];X[o]+=(L[q+1]-X[o])*k;X[o+1]+=(L[q+2]-X[o+1])*k;X[o+2]+=(L[q+3]-X[o+2])*k;}}
 // Her drape (drapes.js): the shape worked out beforehand for what she is doing now, where the cloth is at home. It is drawn there softly, the hem hardly at all; and farther off than `far` no place of it can get:
 // so it never knots and never stays caught.
 // (open: right, left; a half that is shut keeps close to its drape, an open one swings wide)
 const side=Float64Array.from({length:C},(_,c)=>{const t=clamp((c-C*.36)/(C*.28),0,1);return t*t*(3-2*t);}),pull=[0,1].map(k=>Float64Array.from({length:R},(_,r)=>r?spec.home[0]*Math.pow(spec.home[1+k],r-1):0)),astray=[0,1].map(k=>Float64Array.from({length:R},(_,r)=>spec.far[0]+spec.far[1+k]*Math.pow(r/(R-1),1.6)));
 function home(H,after,open){const a=open?open[0]:1,b=open?open[1]:1;for(let c=0;c<C;c++){const w=a+(b-a)*side[c];for(let r=1;r<R;r++){const i=r*C+c;if(!free[i])continue;const o=i*3,x=H[o]-X[o],y=H[o+1]-X[o+1],z=H[o+2]-X[o+2];if(after){const far=astray[0][r]+(astray[1][r]-astray[0][r])*w,d=x*x+y*y+z*z;if(d<=far*far)continue;const g=1-far/sq(d);X[o]+=x*g;X[o+1]+=y*g;X[o+2]+=z*g;hit[i]=1;}else{const q=pull[0][r]+(pull[1][r]-pull[0][r])*w,k=q*part*(1-.5*q*(part-1));X[o]+=x*k;X[o+1]+=y*k;X[o+2]+=z*k;}}}}
 // the yoke may give a finger's breadth where her shirt pushes, not more
 const led=new Float64Array(C*3);function yoke(){for(let c=1;c<C-1;c++){const o=(C+c)*3,q=c*3,x=X[o]-led[q],y=X[o+1]-led[q+1],z=X[o+2]-led[q+2],d=x*x+y*y+z*z,m=spec.give;if(d<=m*m)continue;const g=m/sq(d);X[o]=led[q]+x*g;X[o+1]=led[q+1]+y*g;X[o+2]=led[q+2]+z*g;}}
 function ceiling(){const top=pin[mid+1];if(axis[4]<.45)return;for(let r=2;r<R;r++){const lim=top+.03-spec.under*(r-2)/(R-3);for(let c=0;c<C;c++){const o=(r*C+c)*3+1;if(X[o]>lim)X[o]=lim;}}}
 function floor(y){for(let o=C*3+1;o<N*3;o+=3)if(X[o]<y)X[o]=y;}
 // the outer way at each place
 function faces(){for(let r=0;r<R;r++){const up=r?r-1:0,dn=r<R-1?r+1:r;for(let c=0;c<C;c++){const l=(r*C+(c?c-1:0))*3,q=(r*C+(c<C-1?c+1:c))*3,u=(up*C+c)*3,d=(dn*C+c)*3,ax=X[q]-X[l],ay=X[q+1]-X[l+1],az=X[q+2]-X[l+2],bx=X[d]-X[u],by=X[d+1]-X[u+1],bz=X[d+2]-X[u+2],x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,k=1/(sq(x*x+y*y+z*z)+1e-12),o=(r*C+c)*3;G[o]=x*k;G[o+1]=y*k;G[o+2]=z*k;}}}
 // rods: 9 numbers each (two ends, two thicknesses, slip), `count` of them; env: {wx,wy,wz (m/s), floor, pose (wear.js), shut}
 function step(dt,rodsNow,count,env){
  if(!started||!(dt>0))return;if(core){core.step(dt,rodsNow,count,env);return;}dt=Math.min(dt,1/15);let n=Math.max(1,Math.ceil(dt/spec.step-.05));if(env.most&&n>env.most)n=env.most;const h=dt/n;part=Math.min(2.2,h*118);
  near(rodsNow,count);faces();const Sn=env.skirt;hasSkirt=!!Sn;if(Sn){S1.set(Sn);if(fresh){S0.set(S1);fresh=false;}}let swing=0;if(env.pose){const f=env.pose.front;if(was>0&&faced[2]){const a=Math.atan2(faced[1]*f[0]-faced[0]*f[2],faced[1]*f[2]+faced[0]*f[0]),v=Math.abs(a)/dt,T=spec.turn,q=clamp((v-T[2])/(T[3]-T[2]),0,1);swing=a*(T[0]+(T[1]-T[0])*q*q*(3-2*q));}faced[0]=f[0];faced[1]=f[2];faced[2]=1;}const len9=count*9,slow=1-Math.exp(-spec.damp*h),mostV=spec.most;
  for(let s=1;s<=n;s++){const k=s/n;clock+=h;
   if(s===1)KA.set(K0);else KA.set(KB);for(let i=0;i<len9;i++)KB[i]=K0[i]+(rodsNow[i]-K0[i])*k;
   if(swing!==0){const a=swing/n,co=Math.cos(a),si=Math.sin(a),cx=pin0[mid]+(pin[mid]-pin0[mid])*(k-.5/n),cz=pin0[mid+2]+(pin[mid+2]-pin0[mid+2])*(k-.5/n);for(let o=C*3;o<N*3;o+=3){const x=X[o]-cx,z=X[o+2]-cz,u=V[o],w=V[o+2];X[o]=cx+x*co+z*si;X[o+2]=cz-x*si+z*co;V[o]=u*co+w*si;V[o+2]=-u*si+w*co;}}
   O.set(X);hit.fill(0);if(hasSkirt)skirtAt(S1,k);
   {const a=mid,x=pin0[a]+(pin[a]-pin0[a])*k,y=pin0[a+1]+(pin[a+1]-pin0[a+1])*k,z=pin0[a+2]+(pin[a+2]-pin0[a+2])*k,f=((C>>2)*3),g=(C-1-(C>>2))*3;axis[0]=hasSkirt?SF[0]:x;axis[1]=hasSkirt?SF[1]:y-.36;axis[2]=hasSkirt?SF[2]:z;const nx=(x+(pin[f]+pin[g])*.5)*.5-axis[0],ny=(y+(pin[f+1]+pin[g+1])*.5)*.5-axis[1],nz=(z+(pin[f+2]+pin[g+2])*.5)*.5-axis[2],l=sq(nx*nx+ny*ny+nz*nz)+1e-9;axis[3]=nx/l;axis[4]=ny/l;axis[5]=nz/l;axis[6]=l;}
   // ---- on their way: weight and air
   if(s===1&&was>0){const g=spec.share,ax=((pin[mid]-pin0[mid])/dt-kv[0])*g,ay=((pin[mid+1]-pin0[mid+1])/dt-kv[1])*g,az=((pin[mid+2]-pin0[mid+2])/dt-kv[2])*g;for(let o=C*3;o<N*3;o+=3){V[o]+=ax;V[o+1]+=ay;V[o+2]+=az;}}
   if(s===1){kv[0]=(pin[mid]-pin0[mid])/dt;kv[1]=(pin[mid+1]-pin0[mid+1])/dt;kv[2]=(pin[mid+2]-pin0[mid+2])/dt;was=1;}
   const wx=env.wx,wy=env.wy??0,wz=env.wz,kx=(pin[mid]-pin0[mid])/dt,ky=(pin[mid+1]-pin0[mid+1])/dt,kz=(pin[mid+2]-pin0[mid+2])/dt;
   for(let r=1;r<R;r++){const low=r/(R-1),light=spec.flutter*low*(.5+.5*low),a1=clock*1.7-r*.33,a2=clock*3.9-r*.62,s1=.55*Math.sin(a1),c1=.55*Math.cos(a1),s2=.35*Math.sin(a2),c2=.35*Math.cos(a2);beat[r]+=h*(6.5+pace[r]*1.9);const s3=Math.sin(beat[r]-r*.95),c3=Math.cos(beat[r]-r*.95);let sum=0;for(let c=0;c<C;c++){const i=r*C+c;if(!free[i])continue;const o=i*3,nx=G[o],ny=G[o+1],nz=G[o+2];
     // the air comes in waves that run down the cloth and round it
     const w=c*6,g=1+s1*W6[w]+c1*W6[w+1]+s2*W6[w+2]-c2*W6[w+3],ux=wx*g-V[o],uy=wy*g-V[o+1],uz=wz*g-V[o+2],un=(ux*nx+uy*ny+uz*nz)*(tip[c]&&r>R-3?.6:1),au=Math.abs(un),sp=sq(ux*ux+uy*uy+uz*uz);
     sum+=sp;const flut=(sp<7?sp:7)*light*(s3*W6[w+4]+c3*W6[w+5]),a=un*spec.drag*(.35+.65*au/(1.6+au))+flut;
     X[o]+=(V[o]-(V[o]-kx)*slow+(nx*a+ux*spec.along)*h)*h;X[o+1]+=(V[o+1]-(V[o+1]-ky)*slow+(ny*a+uy*spec.along-spec.gravity)*h)*h;X[o+2]+=(V[o+2]-(V[o+2]-kz)*slow+(nz*a+uz*spec.along)*h)*h;}pace[r]+=(sum/C-pace[r])*.2;}
   for(let q=0;q<held.length;q++){const o=held[q]*3,p=q*3;for(let e=0;e<3;e++)X[o+e]=pin0[p+e]+(pin[p+e]-pin0[p+e])*k;}for(let e=C*3;e<C*6;e++)led[e-C*3]=X[e];
   for(let e=0;e<3;e++)drift[e]=(pin[mid+e]-pin0[mid+e])/n;swift(count);arms=env.arm??null;worn=env.pose??null;bare1[1]=worn?.open&&worn.open[0]>.5?1:0;bare1[2]=worn?.open&&worn.open[1]>.5?1:0;outs=env.out??null;overs(count,env.pose?.up);
   if(env.sector)sectors(env.pose,env.sector,spec.swing[0],spec.swing[1],env.shut??0);{if(env.home)home(env.home,false,env.pose?.open);if(env.lead)lead(env.lead);}
   for(let t=0;t<spec.turns;t++){threads(t+s,t===0);seam(env.shut??0,env.pose);tethers();out(t===0?1:0,s===1&&t===0);between();if(env.tips)meshes(env.tips);if(hasSkirt&&t===spec.turns-1)skirtOut(X,C*3,N,spec.air[1]);if(env.floor!=null)floor(env.floor);}if(env.home)home(env.home,true,env.pose?.open);ceiling();yoke();
   const inv=1/h;for(let o=C*3;o<N*3;o++)V[o]=(X[o]-O[o])*inv;
   // no part of it faster than cloth is, seen from her neck
   const p=((C>>1))*3,qx=(X[p]-O[p])*inv,qy=(X[p+1]-O[p+1])*inv,qz=(X[p+2]-O[p+2])*inv;for(let i=C;i<N;i++){const o=i*3,x=V[o]-qx,y=V[o+1]-qy,z=V[o+2]-qz,v2=x*x+y*y+z*z,top=hit[i]?spec.calm:mostV;if(v2>top*top){const g=top/sq(v2);V[o]=qx+x*g;V[o+1]=qy+y*g;V[o+2]=qz+z*g;}}
  }
  cold=false;K0.set(rodsNow.subarray(0,len9));pin0.set(pin);if(hasSkirt)S0.set(S1);}
 if(core)core.keep({down,wide,rest,slant,reach,waves:W6,side,pull:[...pull[0],...pull[1]],far:[...astray[0],...astray[1]],free,lies:Uint8Array.from(free,(_,i)=>lies(i)?1:0),tip,held,
  spec:[spec.gravity,spec.drag,spec.along,spec.damp,spec.most,spec.calm,spec.flutter,spec.step,...spec.air,spec.spread,...spec.smooth,spec.shear,spec.seam,spec.give,...spec.lap,spec.share,spec.under,...spec.turn]});
 // hung on her: from where it is held now out over the shoulders, then down, outside of everything; co, si: which way she faces; round: how far out it begins to fall (side, front and back)
 function hang(rodsNow,count,co=1,si=0,round=[.36,.27],turn=null){
  if(!K0||K0.length<count*9){K0=new Float64Array(count*9);KA=new Float64Array(count*9);KB=new Float64Array(count*9);}K0.set(rodsNow.subarray(0,count*9));KA.set(K0);KB.set(K0);pin0.set(pin);if(!over||over.length<count*4){over=new Float64Array(count*4);less=new Float64Array(count);quick=new Uint8Array(count);hull=new Float64Array(count*6);}
  for(let c=0;c<C;c++){const a=(turn?turn[c]:ang[c])*D,sx=Math.sin(a),cz=Math.cos(a),far=1/sq((sx/round[0])**2+(cz/round[1])**2),r0=Math.hypot(ring[c*3],ring[c*3+2]);
   for(let r=0;r<R;r++){const s=len[c]*r/(R-1),flat=Math.min(s,.22),go=(far-r0)*(flat/.22),x=sx*go,z=cz*go,o=(r*C+c)*3;X[o]=pin[c*3]+x*co+z*si;X[o+1]=pin[c*3+1]-flat*.42-Math.max(0,s-.22)*.985;X[o+2]=pin[c*3+2]-x*si+z*co;}}
  for(let q=0;q<held.length;q++)for(let e=0;e<3;e++)X[held[q]*3+e]=pin[q*3+e];
  O.set(X);V.fill(0);faces();started=true;fresh=true;cold=true;was=0;faced[2]=0;core?.begin(rodsNow,count,held.length);}
 // begun from a net given ready (the lab's tests)
 function set(at,rodsNow,count){K0=new Float64Array(Math.max(9,count*9));KA=new Float64Array(K0.length);KB=new Float64Array(K0.length);over=new Float64Array(K0.length);less=new Float64Array(K0.length);quick=new Uint8Array(K0.length);hull=new Float64Array(K0.length);K0.set(rodsNow.subarray(0,count*9));KA.set(K0);KB.set(K0);pin0.set(pin);X.set(at);O.set(X);V.fill(0);faces();started=true;fresh=true;cold=true;was=0;faced[2]=0;core?.begin(rodsNow,count,held.length);}
 return {core,C,R,N,X,V,O,G,pin,held,ang,len,tip,down,wide,flat,rest,step,hang,set,faces,spec,free,many,list:wide_,next,patch:{PC,PR,BC,BR,LONG},get started(){return started;},get rods(){return KB;},get over(){return over;},skirtOut(A,from,to,air){if(hasSkirt)skirtOut(A,from,to,air);},calm(k){for(let i=0;i<V.length;i++)V[i]*=k;}};
}
// ---- what is drawn: between the reckoned places a soft curve through four, held off her once more, and the folds on it
export const FOLDS=Object.freeze({
 // where the hollows between them run (columns), how high each may stand (m), how much of what the surplus asks, how quickly they follow (1/s)
 at:[1.5,5.4,9.1,12.8,16.6,20.2,23.6,27.3,31.1,34.7,38.5],most:.055,share:.95,from:.10,over:.24,follow:11,round:.80});
// of each drawn place, on the flat cut: how far from the edge (m), and where along the edge (m) that is: for the stitches
export function edgeOf(cloth,C2,R2){const {C,R,ang,len}=cloth,F=cloth.spec.fine,at=(u,v)=>{const c=Math.min(C-2,u|0),f=u-c,a=(ang[c]>0&&ang[c+1]<0||ang[c]<0&&ang[c+1]>0?(ang[c]<0?ang[c]*(1-f)+(ang[c+1]-360)*f:ang[c]*(1-f)+(ang[c+1]+360)*f):ang[c]*(1-f)+ang[c+1]*f)*D,s=.07+(len[c]*(1-f)+len[c+1]*f)*v;return [Math.sin(a)*s,Math.cos(a)*s];},line=[],from=[0];
 for(let r=2;r<R2;r++)line.push(at(0,r/(R2-1)));for(let c=1;c<C2;c++)line.push(at(c/F,1));for(let r=R2-2;r>1;r--)line.push(at(C-1,r/(R2-1)));for(let i=1;i<line.length;i++)from.push(from[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));
 const E=new Float32Array(C2*R2),L=new Float32Array(C2*R2);for(let r=0;r<R2;r++)for(let c=0;c<C2;c++){const [x,y]=at(c/F,r/(R2-1));let best=1e9,l=0;for(let i=1;i<line.length;i++){const [ax,ay]=line[i-1],dx=line[i][0]-ax,dy=line[i][1]-ay,t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy+1e-12),0,1),d=Math.hypot(x-ax-dx*t,y-ay-dy*t);if(d<best){best=d;l=from[i-1]+(from[i]-from[i-1])*t;}}E[r*C2+c]=best;L[r*C2+c]=l;}return {E,L};}
export function createSheet(cloth,folds=FOLDS,give=null){// give(n): [places, ways] to write into
 const {C,R,X,flat,down,tip}=cloth,F=cloth.spec.fine,C2=(C-1)*F+1,R2=(R-1)*F+1,n=C2*R2,[P,N]=give?give(n):cloth.core?[cloth.core.room('P',n*3),cloth.core.room('W',n*3)]:[new Float32Array(n*3),new Float32Array(n*3)],high=new Float32Array(C*R),deep=new Float32Array(n),tall=new Float32Array(n),tight=new Float32Array(C*R),half=(C-1)/2,I=[];
 for(let r=0;r<R2-1;r++)for(let c=0;c<C2-1;c++){const a=r*C2+c,b=a+1,d=a+C2,e=d+1;if((r+c)&1)I.push(a,b,d,b,e,d);else I.push(a,e,d,a,b,e);}
 const W=[...Array(F)].map((_,i)=>{const t=i/F,t2=t*t,t3=t2*t;return [(-t+2*t2-t3)/2,(2-5*t2+3*t3)/2,(t+4*t2-3*t3)/2,(t3-t2)/2];});
 // each drawn place on its fold: 0 in the hollow, 1 on the back; the hollows wander a little on their way down
 const back=new Float32Array(n),H=folds.at,rnd=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s);};
 for(let r=0;r<R2;r++)for(let c=0;c<C2;c++){const v=r/(R2-1),u=clamp(c/F+.55*Math.sin(v*3.6+c*.16)*Math.sin(Math.PI*c/(C2-1))*v,0,C-1);let g=-1;for(let i=0;i<H.length-1;i++)if(u>=H[i]&&u<=H[i+1])g=i;if(g<0)continue;const w=(u-H[g])/(H[g+1]-H[g]),skew=.12*(rnd(g+3)-.5),w1=clamp(w+skew*Math.sin(Math.PI*w),0,1);back[r*C2+c]=Math.sin(Math.PI*w1)**folds.round*(.82+.30*rnd(g+1));}
 function lay(){
  for(let r=0;r<R;r++){const row=r*F*C2,low=clamp((r-R*.55)/(R*.35),0,1);/* towards the hem a corner stays a corner */for(let c=0;c<C;c++){const p=(r*C+c)*3,o=(row+c*F)*3;P[o]=X[p];P[o+1]=X[p+1];P[o+2]=X[p+2];if(c===C-1)break;for(let q=1;q<F;q++){const w=W[q],g=o+q*3;for(let e=0;e<3;e++){const b=X[p+e],d=X[p+3+e];let a=c?X[p-3+e]:2*b-d,h=c<C-2?X[p+6+e]:2*d-b;if(low>0){if(tip[c]||c===half)a+=(2*b-d-a)*low;if(tip[c+1]||c+1===half)h+=(2*d-b-h)*low;}P[g+e]=w[0]*a+w[1]*b+w[2]*d+w[3]*h;}}}}
  const S=C2*3*F;for(let r=0;r<R-1;r++)for(let q=1;q<F;q++){const w=W[q],row=r*F*C2*3,z=q*C2*3;for(let i=0;i<C2*3;i++){const o=row+i,b=P[o],d=P[o+S],a=r?P[o-S]:2*b-d,h=r<R-2?P[o+2*S]:2*d-b;P[o+z]=w[0]*a+w[1]*b+w[2]*d+w[3]*h;}}}
 // the two front edges and what is beside them run without corners from the neck to below the breast
 function edges(){const S=C2*3;for(let pass=0;pass<3;pass++)for(let k=0;k<3;k++){const w=.25*(1-k*.3);for(let s=0;s<2;s++){const c=(s?C2-1-k:k)*3;for(let r=1;r<15;r++){const o=r*S+c;for(let e=0;e<3;e++)P[o+e]+=(P[o-S+e]-2*P[o+e]+P[o+S+e])*w;}}}}
 function ways(){for(let r=0;r<R2;r++){const up=(r?r-1:0)*C2,dn=(r<R2-1?r+1:r)*C2,row=r*C2;for(let c=0;c<C2;c++){const l=(row+(c?c-1:0))*3,q=(row+(c<C2-1?c+1:c))*3,u=(up+c)*3,d=(dn+c)*3,ax=P[q]-P[l],ay=P[q+1]-P[l+1],az=P[q+2]-P[l+2],bx=P[d]-P[u],by=P[d+1]-P[u+1],bz=P[d+2]-P[u+2],x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,k=1/(sq(x*x+y*y+z*z)+1e-12),o=(row+c)*3;N[o]=x*k;N[o+1]=y*k;N[o+2]=z*k;}}}
 // the drawn places off her: the same rods as the net's, each place on the side of the rod it is on
 function clear(air){const K=cloth.rods,V=cloth.over,near=cloth.next,q4=[0,0,0,0];for(let r=1;r<R2;r++){const r0=Math.min(R-2,(r/F)|0);for(let c=0;c<C2;c++){const i0=r0*C+Math.min(C-2,(c/F)|0);let n=0;for(let k=0;k<4;k++){const g=near[i0+(k&1)+(k>>1)*C];if(g<0)continue;let old=false;for(let e=0;e<n;e++)if(q4[e]===g)old=true;if(!old)q4[n++]=g;}if(!n)continue;const o=(r*C2+c)*3;let x=P[o],y=P[o+1],z=P[o+2],hit=false;for(let q=0;q<n;q++){const g=q4[q],k=g*9,ax=K[k],ay=K[k+1],az=K[k+2],dx=K[k+3]-ax,dy=K[k+4]-ay,dz=K[k+5]-az,px=x-ax,py=y-ay,pz=z-az;let t=(px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz+1e-12);t=t<0?0:t>1?1:t;const ex=px-dx*t,ey=py-dy*t,ez=pz-dz*t,e2=ex*ex+ey*ey+ez*ez,rad=K[k+6]+(K[k+7]-K[k+6])*t+air;if(e2>=rad*rad)continue;
     const w4=g*4;let nx=ex,ny=ey,nz=ez;if(e2<rad*rad*.42){let ox=N[o],oy=N[o+1],oz=N[o+2];if(V&&V[w4+3]){ox=V[w4];oy=V[w4+1];oz=V[w4+2];}const el=1/(sq(e2)+1e-9),up=(ex*ox+ey*oy+ez*oz)*el,s=up>0?el*.5:0;nx=ox+ex*s;ny=oy+ey*s;nz=oz+ez*s;}const h=rad/(sq(nx*nx+ny*ny+nz*nz)+1e-9);x=ax+dx*t+nx*h;y=ay+dy*t+ny*h;z=az+dz*t+nz*h;hit=true;}if(hit){P[o]=x;P[o+1]=y;P[o+2]=z;}}}}
 // how high the folds stand: from how much narrower the cloth is there than it was cut
 const span=new Float64Array(C*R),lift=new Float64Array(C*R),grown=new Float64Array(C*R);for(let r=0;r<R;r++)for(let c=0;c<C;c++){const a=c<2?0:c-2,b=c>C-3?C-1:c+2,i=r*C+c,h=(down[b]-down[a])*r;let L=0;for(let q=a;q<b;q++)L+=flat[r*C+q];span[i]=L;lift[i]=h*h;grown[i]=clamp((cloth.len[c]*r/(R-1)-folds.from)/folds.over,0,1);}
 function gather(dt){const k=dt>0?1-Math.exp(-dt*folds.follow):1,s0=folds.share*.6366,top=folds.most;for(let r=0;r<R;r++)for(let c=0;c<C;c++){const a=c<2?0:c-2,b=c>C-3?C-1:c+2,p=(r*C+a)*3,q=(r*C+b)*3,i=r*C+c,x=X[q]-X[p],y=X[q+1]-X[p+1],z=X[q+2]-X[p+2],w=x*x+y*y+z*z-lift[i],d=sq(w>1e-6?w:1e-6),L=span[i],one=3.7/(b-a),e=d*one,lam=e>.02?e:.02,m=L*one/lam-1,g=s0*lam*sq(m>0?m:0),want=(g<top?g:top)*grown[i],t=L/(d>.02?d:.02);high[i]+=(want-high[i])*k;tight[i]+=((t<9?t:9)-tight[i])*k;}}
 const core=cloth.core;if(core){core.keep({back,span,lift,grown});core.at.spec.set([folds.follow,folds.share,folds.most],24);}
 function fold(){for(let r=0;r<R2;r++){const v=r/F,r0=Math.min(R-2,v|0),g=v-r0;for(let c=0;c<C2;c++){const i=r*C2+c,b=back[i],u=c/F,c0=Math.min(C-2,u|0),f=u-c0,j=r0*C+c0,h=(high[j]*(1-f)+high[j+1]*f)*(1-g)+(high[j+C]*(1-f)+high[j+C+1]*f)*g;tall[i]=(tight[j]*(1-f)+tight[j+1]*f)*(1-g)+(tight[j+C]*(1-f)+tight[j+C+1]*f)*g;deep[i]=h*(1-b);if(b<=0)continue;const o=i*3,z=h*b;P[o]+=N[o]*z;P[o+1]+=N[o+1]*z;P[o+2]+=N[o+2]*z;}}}
 return {C2,R2,n,P,N,I:Uint16Array.from(I),...edgeOf(cloth,C2,R2),high,deep,tall,back,lay,ways,clear,gather,fold,
  marks:core?.at.marks??null,draw(dt,air=.004){if(core){core.draw(dt,air);return;}lay();edges();ways();clear(air);cloth.skirtOut(P,C2*6,n,air);gather(dt);fold();ways();}};
}
