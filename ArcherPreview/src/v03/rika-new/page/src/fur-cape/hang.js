// (copied from the comparison page by sync.sh: do not change here)
// How the cape lies on her at this moment: one sheet, closed at the brooch. Nothing of it is tied to an arm. It lies on chest and collar bones (the yoke); from there everything falls plumb, by its weight.
//  - An arm that hangs is under the cape; when it swings it pushes the hanging cloth away from her (cloth.js), never up.
//  - An arm that works comes out in front of it. One number for each side says so (`out`: 0 the arm hangs inside, 1 it is out). With it only the front of that half moves: its edge runs from the brooch along the collar bone, over
//    the shoulder and falls straight down behind the upper arm; what hung before her is gathered there in deep folds. The shoulder stays covered (the edge crosses a low arm a hand's breadth from the joint, a raised one close
//    to it), her back and her outer side always.
// The falls themselves were worked out beforehand with her arms hanging (base: without the sheath, with it, with a hand on the hilt). All of it is a smooth answer to how she stands now. No Babylon in here; nothing is made anew
// from picture to picture.
const D=Math.PI/180,smooth=(a,b,v)=>{const t=v<=a?0:v>=b?1:(v-a)/(b-a);return t*t*(3-2*t);},mix=(a,b,k)=>a+(b-a)*k,sq=Math.sqrt,clamp=(v,a,b)=>v<a?a:v>b?b:v;
// her own axes: upright she carries the cape by its weight, round the plumb line; rolling, round her own spine. M: the chest's way from its bind pose (12 numbers from k on)
export function axesOf(M,k,l,u,f){const n=(q,out)=>{const x=M[k+q],y=M[k+q+1],z=M[k+q+2],g=1/Math.sqrt(x*x+y*y+z*z);out[0]=x*g;out[1]=y*g;out[2]=z*g;};n(3,u);n(6,f);const up=smooth(.25,.65,u[1]);u[0]*=1-up;u[1]=u[1]*(1-up)+up;u[2]*=1-up;let g=1/Math.sqrt(u[0]*u[0]+u[1]*u[1]+u[2]*u[2]);u[0]*=g;u[1]*=g;u[2]*=g;g=f[0]*u[0]+f[1]*u[1]+f[2]*u[2];f[0]-=u[0]*g;f[1]-=u[1]*g;f[2]-=u[2]*g;
 g=1/Math.sqrt(f[0]*f[0]+f[1]*f[1]+f[2]*f[2]);f[0]*=g;f[1]*=g;f[2]*=g;l[0]=u[1]*f[2]-u[2]*f[1];l[1]=u[2]*f[0]-u[0]*f[2];l[2]=u[0]*f[1]-u[1]*f[0];return up;}
// both arms (right, left: shoulder, elbow, wrist, knuckles) from the middle of the neck line, and her chest's own three ways, all in her upright frame (metres of the model)
export function armsOf(W,arms,M,k,pose,scale){const {left:l,up:u,front:f,at,arm,chest}=pose,m=1/scale;for(let s=0;s<2;s++)for(let q=0;q<4;q++){const o=arms[s][q],e=(s*4+q)*3,x=(W[o]-at[0])*m,y=(W[o+1]-at[1])*m,z=(W[o+2]-at[2])*m;arm[e]=x*l[0]+y*l[1]+z*l[2];arm[e+1]=x*u[0]+y*u[1]+z*u[2];arm[e+2]=x*f[0]+y*f[1]+z*f[2];}
 for(let a=0;a<3;a++){const x=M[k+a*3],y=M[k+a*3+1],z=M[k+a*3+2],g=1/Math.sqrt(x*x+y*y+z*z);chest[a*3]=(x*l[0]+y*l[1]+z*l[2])*g;chest[a*3+1]=(x*u[0]+y*u[1]+z*u[2])*g;chest[a*3+2]=(x*f[0]+y*f[1]+z*f[2])*g;}}
export const HANG=Object.freeze({
 first:2,// the first row that is not held at her neck
 grid:.045,steps:18,// the falls are read every so many metres from there on
 // both hands on the hilt: so near to each other (m); an arm by itself is out when its hand comes so near to her middle (m, right on and off, left on and off: it reaches for the hilt), raised so high (m from the neck) or held so far ahead, the right one when it has the sword; in between it stays as it was
 grip:[.27,.36],over:[.17,.195,.05,.10],raised:[-.10,-.02],ahead:[.27,.35],pace:21,// (how quickly the edge goes: 1/s, no corner in it)
 cross:[.100,.030],// how far from the shoulder joint the edge crosses an arm that hangs below 45 degrees, and one that is level or higher
 bare:[.09,.14],// an arm that lies across her chest draws its shoulder out from under the edge: so much farther behind the joint the edge goes over then, right and left (m; it cut the round shoulder at its outermost point: a white corner beside the lining). More on the right: the gathered edge crumples
 round:.046,// how far from the bone of the upper arm the cloth lies there (sleeve and all)
 rise:.04,// a shoulder that comes up lifts the yoke by at most so much
 fan:1.7,// what is gathered behind the arm: so many degrees from one column to the next
 wide:[.216,.194],// sleek streamlined drape behind moving/raised arms without billowing wide wings
 beyond:.014,// so much farther out than the arm itself does the edge hang (m), between these angles from her front (deg)
 edge:[60,92],behind:16,// (and so many degrees behind an elbow that hangs beside her)
 // What is gathered behind an arm is heavy wool, not a board. From the edge to the long point behind (column 16) it is parted anew: the edge itself is rolled in, two or three soft rolls lie behind it, wider and deeper the lower they
 // hang, and what is near the edge goes down in a slow bend. Right and left are not alike.
 // turn, out: how far back (deg) and how far out (m) the edge goes, at five heights from the shoulder down to the hem (at the point nothing of it); deep: how much of the rolls stands there; roll: for each column its share of the way from
 // the edge to the point at the hem, and how far out it lies (m); point: so much higher hangs the point behind on that side (m: on her left it looked out below the corner like a rag beside the sheath)
 fall:[
  {turn:[0,2,1,2,8],out:[0,.005,.001,-.010,-.016],deep:[0,.45,.90,.90,.85],roll:[[.20,-.020],[.07,-.012],[0,.006],[.05,.020],[.15,.018],[.25,.004],[.33,-.002],[.41,.012],[.50,.018],[.58,.008],[.64,-.001],[.70,.006],[.76,.009],[.82,.004],[.88,0],[.94,0]],point:0},
  {turn:[0,-2,-1,2,8],out:[0,.001,.006,.001,-.016],deep:[0,.35,.80,.90,.90],roll:[[.18,-.016],[.04,-.008],[0,.012],[.10,.022],[.20,.012],[.28,-.003],[.36,.008],[.46,.016],[.54,.010],[.60,-.001],[.66,.005],[.72,.008],[.78,.003],[.83,0],[.89,.003],[.94,.001]],point:0}],
 tall:.36,// from the shoulder to the short A-line elbow hem (m)
 // Flat, level horizontal hem across front, sides and back (0mm lift at corners)
 hem:[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
 late:[.05,.8],stays:.4,// once out an arm stays so for that long at least (s)
 leap:1.35,// jumping and rolling too: so quickly does her neck rise or fall then (m/s)
 run:[2.0,2.8],// running both her arms work: the front halves lie back over her shoulders (m/s: off below the first, on above the second)
});
export function createHang(names,base,C,R,down,spec=HANG){
 const I=n=>names.indexOf(n),chest=I('Spine2')*12,arms=['Right','Left'].map(s=>[I(s+'Arm')*12+9,I(s+'ForeArm')*12+9,I(s+'Hand')*12+9,I(s+'HandMiddle1')*12+9]),h=(C-1)/2,F=spec.first,K=spec.steps,V=base.length,n1=h+1;
 // ---- the falls: base[v][side][column from the front edge][step], outwards, up, ahead; from the last row on straight down
 // Reshape the baked drapes into the approved short elbow-length A-line cape (2027-01-02, rika-design-0102.jpg):
 //  - Snug along the shoulder slope below the white fur collar (never puffed out at the shoulders)
 //  - Straight, monotonically widening A-line trapezoid/triangle all the way down to the widest point at the hem
 //    (NO elbow bulge / jar pinching; ratio shoulder : waist : hem ≈ 1.00 : 1.33 : 1.60)
 //  - Crisp, level horizontal hem across front, left, right and back (hem Y variance < 1cm)
 //  - Gentle draped vertical pleats centered on the back panel; asymmetric front opening (wider on Rika's right).
 const HEM_Y=-.354;
 const aLineRadius=(drop,d,s,v)=>{
  // Straight cone slope from collar/shoulder edge (drop=0.04m, r=0.144m) strictly widening to hem (drop=0.354m, r=0.246m)
  // Matches rika-design-0102.jpg back silhouette ratio (shoulder : waist : hem ≈ 1.00 : 1.33 : 1.60, widest strictly at hem).
  // For the left-hand-on-hilt pose (s=1 && v>=1), widen linearly along the outer left sleeve columns all the way to the hem
  // so the bent left elbow sits smoothly inside the straight A-line without lifting or tearing the hem.
  const t=clamp((drop-.040)/.314,0,1);
  let r=drop<=.040?mix(.106,.126,clamp(drop/.040,0,1)):mix(.126,.222,t);
  if(s===1&&v>=1){
   // Straight linear cone clearance for the left-hand-on-hilt elbow so the left hem stays dead-flat and straight-sided
   const armCol=smooth(4,8,d)*(1-smooth(12,16,d));
   r+=armCol*.038*smooth(.02,.96,t);
  }
  return r;
 };
 const G=new Float64Array(V*2*n1*K*3),az=new Float64Array(V*2*n1),hem=new Float64Array(V*2*n1),arcTot=new Float64Array(V*2*n1);
 for(let v=0;v<V;v++)for(let s=0;s<2;s++)for(let d=0;d<=h;d++){
  const c=s?C-1-d:d,sg=s?1:-1,P=[];
  // Asymmetric column azimuth around neck/torso (deg from front +Z, positive outward to that side)
  // s=0 (Rika's right, viewer left): covers right chest wider (~13 deg -> 180 deg)
  // s=1 (Rika's left, viewer right): opens smoothly toward her left from the center moon clasp (~42 deg -> 180 deg)
  const frontDeg=s===0?13:42;
  const colT=d/h;
  const baseDeg=mix(frontDeg,180,Math.pow(colT,.96));
  // Crisp flat horizontal hem across front, sides and back; subtle 4mm soft center-back drape only
  const hemY=HEM_Y-smooth(15,20,d)*.004;
  for(let r=F;r<R;r++){
   const o=((r-F)*C+c)*3,S=base[v].shape;
   const ox=S[o]*sg,oy=S[o+1],oz=S[o+2];
   const rf=(r-F)/(R-1-F); // 0 at row F (below fur collar) .. 1 at hem
   const startY=r===F?Math.min(-.016,oy):P[0][1];
   // Smoothly march from the baked yoke anchor (r=F) to the exact level horizontal hemY
   const targetY=mix(startY,hemY,rf);
   const drop=Math.max(0,-targetY);
   const coneR=aLineRadius(drop,d,s,v);
   // At the top (r=F), blend from baked yoke position into the asymmetric A-line azimuth so collar stays locked to clasp
   const openBlend=smooth(0,.34,rf);
   const bakeDeg=Math.atan2(Math.max(0,ox),oz)/D;
   const deg=mix(bakeDeg,baseDeg,openBlend);
   const rad=deg*D;
   // Monotonically widening A-line elliptical cross-section (snug shoulders, widest strictly at hem)
   const zScale=mix(.74,.80,smooth(.04,.34,drop));
   const xScale=mix(.92,1.02,smooth(.04,.34,drop));
   let tx=Math.sin(rad)*coneR*xScale;
   let tz=Math.cos(rad)*coneR*zScale;
   // Keep chest clearance on front columns so cape never clips Rika's white blouse
   if(tz>0&&drop<.22){
    const bustClear=.032*smooth(.02,.10,drop)*(1-smooth(.16,.26,drop))*smooth(70,10,deg);
    tz+=bustClear;
   }
   // Gentle vertical draped pleats centered on back panel (affecting depth tz only, never rippling hem height!)
   if(d>=13&&rf>.20){
    const backW=smooth(13,17,d)*smooth(.20,.92,rf);
    const wave=(Math.cos((d-h)*.78)*.0105+Math.cos((d-h)*1.55)*.0035)*backW;
    tz-=wave;
   }
   const blend=smooth(0,.20,rf);
   const px=mix(Math.min(ox,coneR),tx,blend);
   const py=targetY;
   const pz=mix(oz,tz,blend);
   P.push([px,py,pz]);
  }
  hem[(v*2+s)*n1+d]=P[P.length-1][1];
  const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1],P[i][2]-P[i-1][2]));
  arcTot[(v*2+s)*n1+d]=L[L.length-1];
  // Extend past hem strictly along the straight A-line tangent (never dropping vertically inward!)
  const pLast=P[P.length-1],pPrev=P[P.length-2];
  const td=Math.hypot(pLast[0]-pPrev[0],pLast[1]-pPrev[1],pLast[2]-pPrev[2])+1e-9;
  const txE=(pLast[0]-pPrev[0])/td,tyE=(pLast[1]-pPrev[1])/td,tzE=(pLast[2]-pPrev[2])/td;
  for(let k=0;k<K;k++){const g=k*spec.grid,o=(((v*2+s)*n1+d)*K+k)*3;let i=1;while(i<P.length-1&&L[i]<g)i++;const t=(g-L[i-1])/(L[i]-L[i-1]+1e-9),a=P[i-1],b=P[i];if(t<=1)for(let e=0;e<3;e++)G[o+e]=a[e]+(b[e]-a[e])*t;else{const x=g-L[L.length-1];G[o]=b[0]+txE*x;G[o+1]=b[1]+tyE*x;G[o+2]=b[2]+tzE*x;}}
  const a7=P[Math.min(P.length-1,5)];az[(v*2+s)*n1+d]=Math.atan2(a7[0],a7[2])/D;
 }
 for(let i=0;i<az.length;i++)if(i%n1){if(az[i]<az[i-1]+.5)az[i]=az[i-1]+.5;}
 // Precompute constant per-k/per-d weights and exact 2-pass smoothed tail (k=10..K-1) + cumulative segment lengths
 // for the arms-hanging fast path (go===0): mathematically identical to running the full 18-step smooth + sqrt loop.
 const CQ=new Float64Array(K);for(let k=0;k<K;k++)CQ[k]=1-smooth(1,8,k);
 const WD=new Float64Array(n1);for(let d=0;d<=h;d++)WD[d]=smooth(3,9,d)*(1-smooth(13,18,d));
 const G2=new Float64Array(V*2*n1*K*3),G2_CUM=new Float64Array(V*2*n1*K);
 {const tmp=new Float64Array(K*3);
  for(let v=0;v<V;v++)for(let s=0;s<2;s++)for(let d=0;d<=h;d++){
   const base0=((v*2+s)*n1+d)*K*3;tmp.set(G.subarray(base0,base0+K*3));
   for(let pass=0;pass<2;pass++){let a=tmp[0],b_=tmp[1],c_=tmp[2];for(let k=1;k<K-1;k++){const o=k*3,x=tmp[o],y=tmp[o+1],z=tmp[o+2];tmp[o]=x*.5+(a+tmp[o+3])*.25;tmp[o+1]=y*.5+(b_+tmp[o+4])*.25;tmp[o+2]=z*.5+(c_+tmp[o+5])*.25;a=x;b_=y;c_=z;}}
   G2.set(tmp,base0);
   const cum0=((v*2+s)*n1+d)*K;G2_CUM[cum0+10]=0;
   for(let k=11;k<K;k++){const o=k*3;G2_CUM[cum0+k]=G2_CUM[cum0+k-1]+sq((tmp[o]-tmp[o-3])**2+(tmp[o+1]-tmp[o-2])**2+(tmp[o+2]-tmp[o-1])**2);}
  }
 }
 const u=new Float64Array(3),l=new Float64Array(3),f=new Float64Array(3),o_=new Float64Array(3),pose={up:u,left:l,front:f,at:o_,upright:1,share:[null,null],high:new Float64Array(2),out:new Float64Array(2),/* where along each arm (0 shoulder, 1 elbow, 2 wrist, 3 knuckles) it comes out of the cape: 4 not at all */cut:new Float64Array([4,4]),follow:new Float64Array([1,1]),/* does this arm press against the cloth from within? */press:new Float64Array([1,1]),limb:new Float64Array(12),wrist:new Float64Array(6),arm:new Float64Array(24),chest:new Float64Array(9),shut:1,sheath:true,hilt:0};
 let known=false,step=0,speed=0,runs=0,leaps=0,wasX=0,wasY=0,wasZ=0;const swing=new Float64Array(6),stays=new Float64Array(2),pace=new Float64Array(2),on=new Uint8Array(2),low=new Float64Array(6);
 const tie=new Float64Array(C*R),sideU=new Float64Array(C*R),sideF=new Float64Array(C*R),Q=new Float64Array(9),B0=base.map(b=>Float64Array.from(b.chest)),A0=base.map(b=>Float64Array.from(b.arms));// (the last fall: her left hand on the hilt)
 const Y=new Float64Array((K+2)*3),T=new Float64Array(K+2),way=new Float64Array(24*3),wl=new Float64Array(24),ring=new Float64Array(n1*3),ringA=new Float64Array(n1),near=new Float64Array(n1*3);let nw=0;const put=(x,y,z)=>{const i=nw*3;way[i]=x;way[i+1]=y;way[i+2]=z;wl[nw]=nw?wl[nw-1]+sq((x-way[i-3])**2+(y-way[i-2])**2+(z-way[i-1])**2):0;nw++;};
 // the bends and rolls of what is gathered at every so many metres below the shoulder: for each side how deep, for each column how far back (deg) and out (m) by the bend; own: how far each place has its folds from here (cloth.js: the
 // drawn sheet lays none of its own there)
 const FJ=20,FG=spec.tall/16,deeps=new Float64Array(2*FJ),bend=new Float64Array(2*17*FJ*2),own=new Float64Array(C*R);tie.own=own;{const at=(L,t)=>{const x=clamp(t,0,1)*(L.length-1),i=Math.min(L.length-2,x|0),f=x-i,a=L[i],b=L[i+1],m0=i?(b-L[i-1])/2:0,m1=i<L.length-2?(L[i+2]-a)/2:(b-a)*.5,f2=f*f,f3=f2*f;return a*(2*f3-3*f2+1)+m0*(f3-2*f2+f)+b*(3*f2-2*f3)+m1*(f3-f2);};
  for(let s=0;s<2;s++){const q=spec.fall[s];for(let j=0;j<FJ;j++){deeps[s*FJ+j]=at(q.deep,j/16);for(let d=0;d<16;d++){const o=((s*17+d)*FJ+j)*2;bend[o]=at(q.turn,j/16)*(1-smooth(2,11,d));bend[o+1]=at(q.out,j/16)*(1-smooth(4,13,d));}}}}
 // a place on the ring, j columns from the front; m: a share of the way out from her neck line to it
 const onRing=(j,m)=>{const i=j|0,f_=j-i,a=i*3,b=(i<h?i+1:i)*3,x=ring[a]+(ring[b]-ring[a])*f_,y=ring[a+1]+(ring[b+1]-ring[a+1])*f_,z=ring[a+2]+(ring[b+2]-ring[a+2])*f_;put(x*(.52+.48*m),y+(1-m)*.008*smooth(2,7,j),z*(.60+.40*m)+(1-m)*.001);};
 return {pose,tie,sideU,sideF,rest(){known=false;},
  // W: joints in the world (12 numbers each), M: bind -> world, neck: middle of the neck line; sheath: is one at her side? armed: has she the sword in her right hand?
  read(dt,W,M,neck,sheath=true,scale=1,armed=false){pose.upright=axesOf(M,chest,l,u,f);o_[0]=neck[0];o_[1]=neck[1];o_[2]=neck[2];armsOf(W,arms,M,chest,pose,scale);pose.sheath=sheath;const first=!known||!(dt>0),A=pose.arm;step=first?0:dt;
   {const v=first?0:sq((neck[0]-wasX)**2+(neck[2]-wasZ)**2)/dt;speed=first?0:speed+(Math.min(v,9)-speed)*(1-Math.exp(-dt/.12));const up=first?0:Math.abs(neck[1]-wasY)/dt;leaps=first?0:leaps+(Math.min(up,6)-leaps)*(1-Math.exp(-dt/.04));wasX=neck[0];wasY=neck[1];wasZ=neck[2];}const apart=sq((A[6]-A[18])**2+(A[7]-A[19])**2+(A[8]-A[20])**2),{out}=pose;runs=smooth(spec.run[0],spec.run[1],speed)*smooth(spec.grip[0],spec.grip[1],apart);/* (a step into a cut is quick too: running, her hands are apart) */
   for(let s=0;s<2;s++){const a=arms[s],g=s*12,q=s*3;for(let e=0;e<3;e++){pose.limb[s*6+e]=W[a[0]+e];pose.limb[s*6+3+e]=W[a[1]+e];pose.wrist[q+e]=W[a[2]+e];
      // (a hand that only swings by is not out: where it has been, taken together over a sixth of a second)
      const v=A[g+6+e];low[q+e]=first?v:low[q+e]+(v-low[q+e])*(1-Math.exp(-dt/.16));}
    const y=low[q+1],z=low[q+2],x=A[g+6]*(s?1:-1);if(armed&&!s||x<spec.over[s*2]||armed&&apart<spec.grip[0]&&z>.085/* (not the hand that holds the sheath while the sword goes in) */||y>spec.raised[1]||z>spec.ahead[1]||speed>spec.run[1]||leaps>spec.leap||pose.upright<.6){on[s]=1;stays[s]=first?0:spec.stays;}else if(first||(stays[s]-=dt)<=0&&x>spec.over[s*2+1]&&apart>spec.grip[1]&&y<spec.raised[0]&&z<spec.ahead[0]&&speed<spec.run[0])on[s]=0;
    // there without a corner in its way, at any rate of pictures (a spring that does not swing over)
    if(first){out[s]=on[s];pace[s]=0;}else{const w=spec.pace,x=out[s]-on[s],e=Math.exp(-w*dt),b=pace[s]+w*x;out[s]=clamp(on[s]+(x+b*dt)*e,0,1);pace[s]=(pace[s]-w*b*dt)*e;}
    // the upper arm as the cape's edge knows it: a moment late, and running not at all with every step
    {const k=first?1:1-Math.exp(-dt/(spec.late[0]+(spec.late[1]-spec.late[0])*runs));for(let e=0;e<3;e++)swing[q+e]+=((A[g+3+e]-A[g+e])*(e||s?1:-1)-swing[q+e])*k;}
    pose.high[s]=0;}
   pose.hilt=sheath?1:0;known=true;pose.shut=1-smooth(.05,.45,Math.max(out[0],out[1]));return pose;},
  // H: where every place of the net is at home now (world); pin: where the held places are
  mix(_,p,scale,held,pin,H){const A=p.arm,Zc=p.chest;tie.fill(0);
   for(let s=0;s<2;s++){const sg=s?1:-1,g=s*12,v0=s&&p.sheath?1:0,vB=2,go=p.out[s],hb=s?p.hilt*(1-go):1/* (her right half: the fall over a hanging arm; the left one as it lies over the sheath) */,o0=(v0*2+s)*n1,oB=(vB*2+s)*n1;
    // her chest, from how it stood there to how it stands now
    const b=B0[hb>.5?vB:v0],a0=A0[hb>.5?vB:v0];for(let i=0;i<3;i++)for(let j=0;j<3;j++)Q[i*3+j]=b[i]*Zc[j]+b[3+i]*Zc[3+j]+b[6+i]*Zc[6+j];
    const ax=A[g]*sg,ay=A[g+1],az_=A[g+2],ex=swing[s*3],ey=swing[s*3+1],ez=swing[s*3+2],len=sq(ex*ex+ey*ey+ez*ez)+1e-9;
    // how far the shoulder has come from where it was then: the yoke goes with it, but not far
    let mx,my,mz;{const x=a0[g],y=a0[g+1],z=a0[g+2];mx=ax-(x*Q[0]+y*Q[3]+z*Q[6])*sg;my=ay-(x*Q[1]+y*Q[4]+z*Q[7]);mz=az_-(x*Q[2]+y*Q[5]+z*Q[8]);const m=sq(mx*mx+my*my+mz*mz)+1e-9,k=m/(1+m/spec.rise)/m;mx*=k;my*=k;mz*=k;}
    // the upper arm as the cloth meets it: never inwards, never backwards; one that hangs leans outwards a little
    let ux=ex/len,uy=ey/len,uz=ez/len;const elev=Math.asin(clamp(uy,-1,1))/D,rawUp=(A[g+4]-ay)/len,sag=uy<0?-uy:0;{const w=.05,m=.30*sag*sag,x=ux-m;ux=m+(x+sq(x*x+w*w))*.5;uz=(uz+sq(uz*uz+w*w))*.5;const q=1/sq(ux*ux+uy*uy+uz*uz);ux*=q;uy*=q;uz*=q;}
    const up_=smooth(-45,0,elev),tx=mix(spec.cross[0],spec.cross[1],up_)-spec.bare[s]*smooth(.05,.35,-ex/len)*up_;
    let hl=0,nx=0,nz=0,px=0,py=0,pz=0,r0=spec.round,cx=0,cy=0,cz=0,edge=0,leave=3;
    {const level=1-smooth(-.47,-.07,rawUp),back=smooth(100,118,Math.atan2(A[g+3]*sg,A[g+5])/D)*level;p.press[s]=Math.max((1-go)*level,back);/* (what of it presses from within has the cloth over it: it comes out on the forearm) */p.cut[s]=mix(4,mix(Math.max(.02,tx/len-.02),1.3,back),go);}/* (an arm held level or higher is above what hangs) */
    if(go>.001){
     hl=1/sq(ux*ux+uz*uz+1e-6);nx=uz*hl;nz=-ux*hl;px=-ux*uy;py=1-uy*uy;pz=-uz*uy;{const q=1/sq(px*px+py*py+pz*pz+1e-6);px*=q;py*=q;pz*=q;}
     cx=ax+ux*tx;cy=ay+uy*tx;cz=az_+uz*tx;edge=clamp(Math.atan2(cx+nx*(r0+spec.beyond),cz+nz*(r0+spec.beyond))/D,spec.edge[0],spec.edge[1]);
     // an arm that hangs low beside her: the edge falls behind its elbow
     {const k=runs,rx=(A[g+3]*sg-ax)*(1-k)+ex*k,ry=(A[g+4]-ay)*(1-k)+ey*k,rz=(A[g+5]-az_)*(1-k)+ez*k;for(let q=0;q<2;q++){const vx=q?rx:ex,vy=q?ry:ey,vz=q?rz:ez,X=ax+vx,Z=az_+vz,a=Math.min(spec.edge[1]+14,Math.atan2(X,Z)/D+spec.behind),w=(1-smooth(-.80,-.42,vy/len))*smooth(.15,.21,sq(X*X+Z*Z));if(a>edge)edge+=(a-edge)*w;}}
     // the ring on which the yoke's lower edge lies (row `first` of the fall), and the one nearer to her neck
     for(let d=0;d<=h;d++){const o=((o0+d)*K)*3,oq=((oB+d)*K)*3,q=d*3,x=(G[o]+(G[oq]-G[o])*hb)*sg,y=G[o+1]+(G[oq+1]-G[o+1])*hb,z=G[o+2]+(G[oq+2]-G[o+2])*hb,w=WD[d];ring[q]=(x*Q[0]+y*Q[3]+z*Q[6])*sg+mx*w;ring[q+1]=x*Q[1]+y*Q[4]+z*Q[7]+my*w;ring[q+2]=x*Q[2]+y*Q[5]+z*Q[8]+mz*w;ringA[d]=Math.atan2(ring[q],ring[q+2])/D;}
     const c1x=cx+px*r0,c1y=cy+py*r0,c1z=cz+pz*r0;{const a=Math.atan2(c1x,c1z)/D;while(leave<10&&ringA[leave+1]<a)leave++;leave=leave>=10?10:leave+clamp((a-ringA[leave])/(ringA[leave+1]-ringA[leave]+1e-6),0,1);}
    }
    const last=s?h:h-1,exactStatic=go===0&&(hb===0||hb===1),Q0=Q[0],Q1=Q[1],Q2=Q[2],Q3=Q[3],Q4=Q[4],Q5=Q[5],Q6=Q[6],Q7=Q[7],Q8=Q[8],l0=l[0],l1=l[1],l2=l[2],u0=u[0],u1=u[1],u2=u[2],f0=f[0],f1=f[1],f2=f[2],ox=o_[0],oy=o_[1],oz=o_[2],sgScale=sg*scale;
    for(let d=0;d<=last;d++){const c=s?C-1-d:d,dn=(arcTot[o0+d]+(arcTot[oB+d]-arcTot[o0+d])*hb)/(R-1-F),wd=WD[d],mxw=mx*wd,myw=my*wd,mzw=mz*wd;
     if(exactStatic){
      const oSrc=(hb===1?oB:o0)+d,base0=oSrc*K*3,cum0=oSrc*K,dnS=arcTot[oSrc]/(R-1-F);
      for(let k=0;k<8;k++){const o=k*3,o1=base0+o,X0=G[o1],Y0=G[o1+1],Z0=G[o1+2],cq=CQ[k],x_=X0*sg;
       Y[o]=X0+((x_*Q0+Y0*Q3+Z0*Q6)*sg+mxw-X0)*cq;Y[o+1]=Y0+(x_*Q1+Y0*Q4+Z0*Q7+myw-Y0)*cq;Y[o+2]=Z0+(x_*Q2+Y0*Q5+Z0*Q8+mzw-Z0)*cq;}
      for(let k=8;k<12;k++){const o=k*3,o1=base0+o;Y[o]=G[o1];Y[o+1]=G[o1+1];Y[o+2]=G[o1+2];}
      // Pass 0 on k=1..10, Pass 1 on k=1..9, exact precomputed G2 on k=10..17
      {let a=Y[0],b_=Y[1],c_=Y[2];for(let k=1;k<=10;k++){const o=k*3,x=Y[o],y=Y[o+1],z=Y[o+2];Y[o]=x*.5+(a+Y[o+3])*.25;Y[o+1]=y*.5+(b_+Y[o+4])*.25;Y[o+2]=z*.5+(c_+Y[o+5])*.25;a=x;b_=y;c_=z;}}
      {let a=Y[0],b_=Y[1],c_=Y[2];for(let k=1;k<=9;k++){const o=k*3,x=Y[o],y=Y[o+1],z=Y[o+2];Y[o]=x*.5+(a+Y[o+3])*.25;Y[o+1]=y*.5+(b_+Y[o+4])*.25;Y[o+2]=z*.5+(c_+Y[o+5])*.25;a=x;b_=y;c_=z;}}
      for(let o=30;o<K*3;o++)Y[o]=G2[base0+o];
      T[0]=0;for(let k=1;k<=10;k++){const o=k*3,dx=Y[o]-Y[o-3],dy=Y[o+1]-Y[o-2],dz=Y[o+2]-Y[o-1];T[k]=T[k-1]+sq(dx*dx+dy*dy+dz*dz);}
      const t10=T[10];for(let k=11;k<K;k++)T[k]=t10+G2_CUM[cum0+k];
      // Exact arc-length targeting the level hem height (hem[oSrc]) so front, sides and back share one crisp horizontal hem!
      let hk=K-1;while(hk>1&&Y[hk*3+1]<hem[oSrc])hk--;
      const yA=Y[hk*3+1],yB=hk<K-1?Y[(hk+1)*3+1]:yA-1e-6;
      const fracH=hk<K-1?clamp((yA-hem[oSrc])/(yA-yB+1e-9),0,1):0;
      const hemArc=T[hk]+(hk<K-1?(T[hk+1]-T[hk])*fracH:0);
      const stepArc=hemArc>1e-4?hemArc/(R-1-F):dnS;
      let i=1;for(let r=F;r<R;r++){const z=(r-F)*stepArc,e=r*C+c,j=e*3;while(i<K-1&&T[i]<z)i++;const m=(z-T[i-1])/(T[i]-T[i-1]+1e-9),a=(i-1)*3,x=(Y[a]+(Y[a+3]-Y[a])*m)*sgScale,y=(Y[a+1]+(Y[a+4]-Y[a+1])*m)*scale,q_=(Y[a+2]+(Y[a+5]-Y[a+2])*m)*scale;
       H[j]=ox+l0*x+u0*y+f0*q_;H[j+1]=oy+l1*x+u1*y+f1*q_;H[j+2]=oz+l2*x+u2*y+f2*q_;tie[e]=1-smooth(.08,.18,z);own[e]=0;}
      continue;
     }
     // the fall as it is with her arm under it
     for(let k=0;k<K;k++){const o=k*3,o1=((o0+d)*K+k)*3,o2=((oB+d)*K+k)*3;let X=G[o1]+(G[o2]-G[o1])*hb,Y_=G[o1+1]+(G[o2+1]-G[o1+1])*hb,Z_=G[o1+2]+(G[o2+2]-G[o1+2])*hb;
      const cq=CQ[k];if(cq>0){const x_=X*sg,a=x_*Q0+Y_*Q3+Z_*Q6,b_=x_*Q1+Y_*Q4+Z_*Q7,c_=x_*Q2+Y_*Q5+Z_*Q8;X+=(a*sg+mxw-X)*cq;Y_+=(b_+myw-Y_)*cq;Z_+=(c_+mzw-Z_)*cq;}Y[o]=X;Y[o+1]=Y_;Y[o+2]=Z_;}
     let free=.10,long=1,mine=0;
     if(go>.001){// where this column hangs when the arm is out: as before, but not before the edge
      const th0=az[o0+d]+(az[oB+d]-az[o0+d])*hb,e1=edge+spec.fan*d,x=th0-e1,th=e1+(x+sq(x*x+36))*.5,w=smooth(0,12,th-th0-1.2),co=Math.cos(th*D),si=Math.sin(th*D),wide=1/sq((si/spec.wide[0])**2+(co/spec.wide[1])**2);
      // its shoulder's end is where it falls from: no arm is under it any more
      for(let k=2;k<K;k++){const o=k*3,r=sq(Y[o]*Y[o]+Y[o+2]*Y[o+2])+1e-6,s_=Y[o]/r,c_=Y[o+2]/r,m=1/sq((s_/spec.wide[0])**2+(c_/spec.wide[1])**2);if(r>m){const q=(r-(r-m)*go*(1-w)*smooth(1,4,k))/r;Y[o]*=q;Y[o+2]*=q;}}
      if(w>0){// from the brooch along the collar bone, over the shoulder, straight down behind the arm
       const t=d<9?d/9:1,m0=mix(1,.62,up_),m=m0-(m0-.35)*(d<leave?d/leave:1);nw=0;
       if(d<leave){onRing(d,d?m:1);for(let j=Math.ceil(d+.35);j<leave-.3;j++)onRing(j,m);onRing(leave,m);}else onRing(d,m);
       const a_=tx*(1-t),bx=ax+ux*a_,by=ay+uy*a_,bz=az_+uz*a_,inn=.030*t;let y1=Math.min(by+py*r0,ay+my*0+.075);put(bx+px*r0-inn,y1,bz+pz*r0);{const z=.7071*r0;put(bx+(px+nx)*z-inn*.6,Math.min(by+py*z,ay+.060),bz+(pz+nz)*z);}
       const fx=si*wide,fz=co*wide,y3=Math.min(by+py*r0*.12,ay+.02)-.015;put(mix(bx+nx*r0,fx,.55),y3,mix(bz+nz*r0,fz,.55));free=wl[nw-1];put(fx,y3-.075,fz);put(fx,y3-1.0,fz);
       let i=1;for(let k=0;k<K;k++){const z=k*spec.grid;while(i<nw-1&&wl[i]<z)i++;const m=(z-wl[i-1])/(wl[i]-wl[i-1]+1e-9),a=(i-1)*3,o=k*3,Y1=way[a+1]+(way[a+4]-way[a+1])*m,X1=way[a]+(way[a+3]-way[a])*m,Z1=way[a+2]+(way[a+5]-way[a+2])*m,g_=w*go;
        // (round her, not through her)
        if(g_>=.999){Y[o]=X1;Y[o+1]=Y1;Y[o+2]=Z1;}else{const X0=Y[o],Z0=Y[o+2],r_0=sq(X0*X0+Z0*Z0),r_1=sq(X1*X1+Z1*Z1),w0=Math.atan2(X0,Z0),w1=Math.atan2(X1,Z1),a=w0+(w1-w0)*g_,r=r_0+(r_1-r_0)*g_;Y[o]=Math.sin(a)*r;Y[o+1]+=(Y1-Y[o+1])*g_;Y[o+2]=Math.cos(a)*r;}}
       mine=w*go;free=mix(.10,free,mine);}
      // from the shoulder down: gentle gathered folds behind an active arm (subtle on short A-line cape, never crinkled wings)
      if(d<16){const S=spec.fall[s].roll[d],at16=az[o0+16]+(az[oB+16]-az[o0+16])*hb,wide_=at16-edge,to=edge+wide_*S[0]-(th0+(th-th0)*w),deep_=clamp(45/wide_,.6,1.1)*S[1]*.28,y0=ay-.03,b0=(s*17+d)*FJ;for(let k=3;k<K;k++){const o=k*3,x=(y0-Y[o+1])/FG;if(x<=0)continue;const j=x<FJ-1.001?x|0:FJ-2,f_=x-j<1?x-j:1,e=(b0+j)*2,q=deeps[s*FJ+j]+(deeps[s*FJ+j+1]-deeps[s*FJ+j])*f_,da=(to*q+bend[e]+(bend[e+2]-bend[e])*f_)*D*go*.55,dr=(deep_*q+(bend[e+1]+(bend[e+3]-bend[e+1])*f_)*.35)*go,X0=Y[o],Z0=Y[o+2],r=sq(X0*X0+Z0*Z0)+1e-6,m=(r+dr)/r,ca=Math.cos(da)*m,sa=Math.sin(da)*m;Y[o]=X0*ca+Z0*sa;Y[o+2]=Z0*ca-X0*sa;}mine=Math.max(mine,go*(1-smooth(12,16,d)));}}
     // without corners, and reaching the exact level hem height (even when an arm is out in front!)
     for(let pass=0,all=go>0?3:2;pass<all;pass++){let a=Y[0],b_=Y[1],c_=Y[2];for(let k=1;k<K-1;k++){const o=k*3,x=Y[o],y=Y[o+1],z=Y[o+2];Y[o]=x*.5+(a+Y[o+3])*.25;Y[o+1]=y*.5+(b_+Y[o+4])*.25;Y[o+2]=z*.5+(c_+Y[o+5])*.25;a=x;b_=y;c_=z;}}
     T[0]=0;for(let k=1;k<K;k++){const o=k*3;T[k]=T[k-1]+sq((Y[o]-Y[o-3])**2+(Y[o+1]-Y[o-2])**2+(Y[o+2]-Y[o-1])**2);}
     const targetHemY=hem[o0+d]+(hem[oB+d]-hem[o0+d])*hb;
     let hk=K-1;while(hk>1&&Y[hk*3+1]<targetHemY)hk--;
     const yA=Y[hk*3+1],yB=hk<K-1?Y[(hk+1)*3+1]:yA-1e-6;
     const fracH=hk<K-1?clamp((yA-targetHemY)/(yA-yB+1e-9),0,1):0;
     const hemArc=T[hk]+(hk<K-1?(T[hk+1]-T[hk])*fracH:0);
     const stepArc=hemArc>1e-4?hemArc/(R-1-F):dn;
     let i=1;for(let r=F;r<R;r++){const z=(r-F)*stepArc,e=r*C+c,j=e*3;while(i<K-1&&T[i]<z)i++;const m=(z-T[i-1])/(T[i]-T[i-1]+1e-9),a=(i-1)*3,x=(Y[a]+(Y[a+3]-Y[a])*m)*sg*scale,y=(Y[a+1]+(Y[a+4]-Y[a+1])*m)*scale,q_=(Y[a+2]+(Y[a+5]-Y[a+2])*m)*scale;
      H[j]=o_[0]+l[0]*x+u[0]*y+f[0]*q_;H[j+1]=o_[1]+l[1]*x+u[1]*y+f[1]*q_;H[j+2]=o_[2]+l[2]*x+u[2]*y+f[2]*q_;own[e]=mine*(1-(tie[e]=1-smooth(free-.02,free+.08,z)));}}}
   for(let q=0;q<held.length;q++){const o=held[q]*3,e=q*3;H[o]=pin[e];H[o+1]=pin[e+1];H[o+2]=pin[e+2];}return H;}};
}
